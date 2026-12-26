// Fit Check vision — everything runs in the browser, free, no account.
//  cutout(): background removal (IMG.LY model, vendored in /vendor/bgremove)
//  tag():    what kind of piece + style (CLIP, via transformers.js; model downloads once from Hugging Face, then cached)
//  brand():  reads a logo or a tag photo (Tesseract OCR, vendored)
//  readColors() lives in colors.js
import { KINDS, KIND_LIST, STYLES, STYLE_CLIP } from './taxonomy.js';
import { readColors } from './colors.js';

const base = new URL('../', import.meta.url).href;

export async function loadImage(file, max = 1600) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(async () => {
    const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); return img;
  });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}
const toBlob = (c, type = 'image/webp', q = 0.86) => new Promise((r) => c.toBlob((b) => r(b), type, q));

// ---------- background removal ----------
let bg = null;
async function bgLib() { return bg || (bg = import(base + 'vendor/bgremove/bgremove.mjs')); }
export async function cutout(canvas, onProgress) {
  const { removeBackground } = await bgLib();
  const src = await toBlob(canvas, 'image/png');
  const out = await removeBackground(src, {
    publicPath: base + 'vendor/bgremove/data/', model: 'small', device: 'cpu', output: { format: 'image/png', quality: 1 },
    progress: (key, cur, total) => onProgress && onProgress(key.includes('fetch') ? 'Getting the cutout tool ready' : 'Cutting out', total ? cur / total : 0),
  });
  const img = await createImageBitmap(out);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  return trim(c);
}
// Crop to the garment with a little air around it.
export function trim(c, pad = 0.06) {
  const x = c.getContext('2d', { willReadFrequently: true }); const { width: W, height: H } = c;
  const d = x.getImageData(0, 0, W, H).data;
  // row/column projections ignore stray specks the cutout leaves behind
  const rows = new Uint32Array(H), cols = new Uint32Array(W); let on = 0;
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (d[(y * W + xx) * 4 + 3] > 100) { rows[y]++; cols[xx]++; on++; }
  if (on < W * H * 0.01) return { canvas: c, empty: true, cover: on / (W * H) };
  const span = (arr, min) => { let a = 0, b = arr.length - 1; while (a < b && arr[a] < min) a++; while (b > a && arr[b] < min) b--; return [a, b]; };
  let [y0, y1] = span(rows, Math.max(2, W * 0.02)), [x0, x1] = span(cols, Math.max(2, H * 0.02));
  const p = Math.round(Math.max(x1 - x0, y1 - y0) * pad);
  x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(W, x1 + p); y1 = Math.min(H, y1 + p);
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return { canvas: o, empty: false, cover: on / (W * H) };
}
// Rough type from the cutout's outline, used when the smart tagger can't load.
export function guessByMask(c) {
  const W = 64, H = Math.max(8, Math.round(64 * c.height / c.width));
  const t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data; const A = (xx, y) => d[(y * W + xx) * 4 + 3] > 100;
  const a = c.width / c.height;
  const rowW = (y) => { let n = 0; for (let xx = 0; xx < W; xx++) if (A(xx, y)) n++; return n / W; };
  // a gap down the middle in the lower part = two legs
  let gap = 0; for (let y = Math.round(H * 0.62); y < Math.round(H * 0.95); y++) { let hole = true; for (let xx = Math.round(W * 0.46); xx <= Math.round(W * 0.54); xx++) if (A(xx, y)) hole = false; if (hole) gap++; }
  const legs = gap > H * 0.12;
  const top = rowW(Math.round(H * 0.22)), mid = rowW(Math.round(H * 0.6));
  if (a > 1.35) return 'sneakers';
  if (legs) return a > 0.78 ? 'shorts' : 'jeans';
  if (a < 0.55) return 'jeans';
  if (top > mid * 1.25) return a < 0.8 ? 'long sleeve' : 'tee';
  return 'tee';
}
export async function encode(canvas) {
  const fit = (m) => { const s = Math.min(1, m / Math.max(canvas.width, canvas.height)); const c = document.createElement('canvas'); c.width = Math.round(canvas.width * s); c.height = Math.round(canvas.height * s); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); return c; };
  return { full: await toBlob(fit(1100), 'image/webp', 0.88), thumb: await toBlob(fit(420), 'image/webp', 0.82), w: canvas.width, h: canvas.height };
}

// ---------- tagging (CLIP zero-shot) ----------
let clip = null, clipFailed = false;
async function clipPipe(onProgress) {
  if (clipFailed) return null;
  if (!clip) clip = (async () => {
    const T = await import(base + 'vendor/transformers/transformers.min.js');
    T.env.backends.onnx.wasm.wasmPaths = base + 'vendor/transformers/';
    T.env.allowLocalModels = false;
    return T.pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
      dtype: 'q8', progress_callback: (p) => { if (p.status === 'progress' && onProgress) onProgress('Getting the tagger ready (first time only)', (p.progress || 0) / 100); },
    });
  })().catch((e) => { clipFailed = true; clip = null; console.warn('tagger unavailable', e); return null; });
  return clip;
}
export const taggerReady = () => !!clip && !clipFailed;

function flatOnWhite(canvas) {
  const c = document.createElement('canvas'); const s = 224 / Math.max(canvas.width, canvas.height);
  c.width = c.height = 224; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 224, 224);
  x.drawImage(canvas, (224 - canvas.width * s) / 2, (224 - canvas.height * s) / 2, canvas.width * s, canvas.height * s);
  return c.toDataURL('image/jpeg', 0.9);
}

// Returns { kind, kindScore, styles:[..], alts:[kinds] }
export async function tag(canvas, onProgress) {
  const shape = canvas.width / canvas.height;
  const pipe = await clipPipe(onProgress);
  if (!pipe) return { kind: guessByMask(canvas), kindScore: 0, styles: [], alts: [], offline: true };
  const img = flatOnWhite(canvas);
  const labels = KIND_LIST.map((k) => KINDS[k].clip);
  const r = await pipe(img, labels, { hypothesis_template: 'a product photo of {}' });
  const ranked = r.map((x) => ({ kind: KIND_LIST[labels.indexOf(x.label)], score: x.score }));
  const st = await pipe(img, STYLES.map((s) => STYLE_CLIP[s]), { hypothesis_template: 'a photo of {}' });
  const styles = st.filter((x, i) => i < 2 && x.score > 0.18).map((x) => STYLES[Object.values(STYLE_CLIP).indexOf(x.label)]);
  return { kind: ranked[0].kind, kindScore: ranked[0].score, alts: ranked.slice(1, 5).map((x) => x.kind), styles };
}

// ---------- brand (OCR on a logo or tag) ----------
export const BRANDS = ['Nike', 'Jordan', 'Adidas', 'Under Armour', 'Puma', 'New Balance', 'Converse', 'Vans', 'Reebok', 'Asics', 'Hoka', 'On', 'Brooks', 'Fila', 'Champion',
  'Polo Ralph Lauren', 'Ralph Lauren', 'Lacoste', 'Tommy Hilfiger', 'Calvin Klein', "Levi's", 'Wrangler', 'Dickies', 'Carhartt', 'Gap', 'Old Navy', 'Banana Republic', 'J.Crew',
  'H&M', 'Zara', 'Uniqlo', 'American Eagle', 'Abercrombie', 'Hollister', 'Aeropostale', 'Express', 'Guess', 'Diesel', 'Hugo Boss', 'Boss', 'Brooks Brothers', 'Vineyard Vines',
  'Southern Tide', 'Peter Millar', 'Johnnie-O', 'Nautica', 'Columbia', 'The North Face', 'Patagonia', "Arc'teryx", 'Canada Goose', 'Moncler', 'Stone Island', 'Timberland',
  'Dr. Martens', 'Lululemon', 'Vuori', 'Alo', 'Gymshark', 'Essentials', 'Fear of God', 'Supreme', 'Stussy', 'Kith', 'Bape', 'Off-White', 'Palm Angels', 'Represent', 'Rhude',
  'Gucci', 'Louis Vuitton', 'Burberry', 'Prada', 'Balenciaga', 'Amiri', 'Hanes', 'Fruit of the Loom', 'Gildan', 'Goodfellow', 'Amazon Essentials', 'Kirkland', 'Cotopaxi', 'Rhone', 'Tecovas', 'Oakley', 'Ray-Ban', 'Casio', 'Fossil', 'Apple', 'Garmin', 'Seiko', 'Timex'];
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9&]/g, '');
function lev(a, b) { const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
export function matchBrand(text) {
  const words = String(text || '').split(/\s+/).map(norm).filter((w) => w.length >= 2);
  const joined = norm(text || '');
  let best = null, bs = 0;
  for (const b of BRANDS) {
    const nb = norm(b); if (nb.length < 3) continue;
    let sc = 0;
    if (joined.includes(nb)) sc = 3 + nb.length / 10;
    else for (const w of words) if (nb.length >= 5 && Math.abs(w.length - nb.length) <= 1 && lev(w, nb) <= 1) sc = Math.max(sc, 2);
    if (sc > bs) { bs = sc; best = b; }
  }
  return best;
}
let ocr = null;
async function ocrWorker() {
  return ocr || (ocr = (async () => {
    const T = await import(base + 'vendor/tesseract/tesseract.esm.min.js');
    const createWorker = T.createWorker || T.default?.createWorker;
    return createWorker('eng', 1, { workerPath: base + 'vendor/tesseract/worker.min.js', corePath: base + 'vendor/tesseract/core/', langPath: base + 'vendor/tesseract/lang/', gzip: true, workerBlobURL: false });
  })().catch((e) => { ocr = null; throw e; }));
}
// Adaptive threshold: keeps strokes that are darker (or, with light=true, lighter) than their
// surroundings, as black on white, so logos on any color background read.
function prep(canvas, light) {
  const s = Math.min(1, 1400 / Math.max(canvas.width, canvas.height));
  const W = Math.round(canvas.width * s), H = Math.round(canvas.height * s);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); x.drawImage(canvas, 0, 0, W, H);
  const im = x.getImageData(0, 0, W, H); const d = im.data; const g = new Float32Array(W * H);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let xx = 0; xx < W; xx++) { row += g[y * W + xx]; I[(y + 1) * (W + 1) + xx + 1] = I[y * (W + 1) + xx + 1] + row; } }
  const r = Math.max(8, Math.round(Math.min(W, H) / 16));
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    const x0 = Math.max(0, xx - r), x1 = Math.min(W, xx + r), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r);
    const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    const v = g[y * W + xx]; const ink = light ? v > m + 22 : v < m - 22;
    g[y * W + xx] = ink ? 1 : 0;
  }
  // drop blobs that are frames, edges or specks: letters are mid-sized
  const lab = new Int32Array(W * H).fill(-1); const st = [];
  for (let i = 0; i < W * H; i++) {
    if (!g[i] || lab[i] >= 0) continue;
    let x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0; const px = []; st.push(i); lab[i] = i;
    while (st.length) {
      const q = st.pop(); px.push(q); n++; const qx = q % W, qy = (q / W) | 0;
      if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
      for (const nb of [q - 1, q + 1, q - W, q + W]) if (nb >= 0 && nb < W * H && g[nb] && lab[nb] < 0 && Math.abs((nb % W) - qx) <= 1) { lab[nb] = i; st.push(nb); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const keep = n >= 12 && bw < W * 0.4 && bh < H * 0.4 && !(x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1) && !(n / (bw * bh) > 0.95 && bw * bh > W * H * 0.01);
    if (!keep) for (const q of px) g[q] = 0;
  }
  for (let j = 0, k = 0; j < W * H; j++, k += 4) d[k] = d[k + 1] = d[k + 2] = g[j] ? 0 : 255;
  x.putImageData(im, 0, 0); return c;
}
export async function brand(canvas) {
  try {
    const w = await ocrWorker(); let text = '';
    for (const inv of [false, true]) {
      const { data } = await w.recognize(prep(canvas, inv));
      text += ' ' + (data.text || '');
      const b = matchBrand(data.text);
      if (b) return { brand: b, text: text.trim().slice(0, 120) };
    }
    return { brand: null, text: text.trim().slice(0, 120) };
  } catch (e) { console.warn('ocr', e); return { brand: null, text: '' }; }
}


// ---------- optional: Gemini tagging (Avy's own free Google AI Studio key, kept on this device only) ----------
export const geminiKey = () => localStorage.getItem('fitcheck.geminiKey') || '';
export const setGeminiKey = (k) => k ? localStorage.setItem('fitcheck.geminiKey', k.trim()) : localStorage.removeItem('fitcheck.geminiKey');
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
export async function geminiTag(canvas) {
  const key = geminiKey(); if (!key) return null;
  const c = document.createElement('canvas'); const sc = Math.min(1, 768 / Math.max(canvas.width, canvas.height));
  c.width = Math.round(canvas.width * sc); c.height = Math.round(canvas.height * sc);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0, c.width, c.height);
  const b64 = c.toDataURL('image/jpeg', 0.85).split(',')[1];
  const { PALETTE } = await import('./colors.js');
  const prompt = `You are tagging one piece of clothing for a closet app. Reply with JSON only:
{"kind": one of ${JSON.stringify(KIND_LIST)},
 "colors": up to 3 of ${JSON.stringify(PALETTE.map((p) => p[0]))} (main color first),
 "pattern": "solid" | "two-tone" | "pattern",
 "brand": brand name if a logo or label is clearly visible, else "",
 "styles": up to 2 of ${JSON.stringify(STYLES)},
 "formality": 1-5 (1 athletic, 2 casual, 3 smart casual, 4 business casual, 5 formal),
 "warmth": 0-5,
 "name": short name like "Navy Nike hoodie"}`;
  const body = { contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } };
  for (const m of GEMINI_MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
      if (r.status === 404) continue;
      if (!r.ok) { console.warn('gemini', m, r.status); if (r.status === 400 || r.status === 403) return { error: 'key' }; continue; }
      const j = await r.json();
      const txt = j.candidates?.[0]?.content?.parts?.map((q) => q.text || '').join('') || '';
      const o = JSON.parse(txt.replace(/^```json|```$/g, '').trim());
      if (!KIND_LIST.includes(o.kind)) continue;
      const pal = PALETTE.map((p) => p[0]);
      return { kind: o.kind, colors: (o.colors || []).filter((c2) => pal.includes(c2)).slice(0, 3), pattern: ['solid', 'two-tone', 'pattern'].includes(o.pattern) ? o.pattern : null,
        brand: typeof o.brand === 'string' ? o.brand.slice(0, 40) : '', styles: (o.styles || []).filter((x2) => STYLES.includes(x2)).slice(0, 2),
        formality: Math.min(5, Math.max(1, +o.formality || 0)) || null, warmth: Number.isFinite(+o.warmth) ? Math.min(5, Math.max(0, +o.warmth)) : null, name: typeof o.name === 'string' ? o.name.slice(0, 60) : '', model: m };
    } catch (e) { console.warn('gemini', m, e); }
  }
  return null;
}

// ---------- the whole pipeline for one piece ----------
// shots: { front: File, back?: File, tag?: File }. Returns a draft piece + blobs.
export async function analyze(shots, onStep = () => {}) {
  onStep('Loading photo', 0);
  const front = await loadImage(shots.front);
  let cut, cutOk = true;
  try { cut = await cutout(front, onStep); if (cut.empty) throw new Error('nothing left'); }
  catch (e) { console.warn('cutout failed', e); cutOk = false; cut = { canvas: front }; }
  onStep('Reading colors', 0.7);
  const col = readColors(cut.canvas);
  onStep('Figuring out what it is', 0.75);
  const g = await geminiTag(cut.canvas).catch(() => null);
  const gem = g && !g.error ? g : null;
  const t = gem ? { kind: gem.kind, styles: gem.styles, alts: [] } : await tag(cut.canvas, onStep).catch(() => ({ kind: cutOk ? guessByMask(cut.canvas) : 'tee', styles: [], alts: [], offline: true }));
  if (t.offline && !cutOk) t.kind = 'tee';
  if (gem && gem.colors.length) { col.colors = gem.colors; }
  if (gem && gem.pattern) col.pattern = gem.pattern;
  let br = { brand: gem?.brand || null };
  if (!br.brand) {
    onStep('Looking for a brand', 0.9);
    if (shots.tag) br = await brand(await loadImage(shots.tag, 1400));
    if (!br.brand) br = await brand(cut.canvas);
  }
  const enc = await encode(cut.canvas);
  let back = null;
  if (shots.back) {
    try { const bc = await loadImage(shots.back); const bcut = await cutout(bc).catch(() => ({ canvas: bc })); back = await encode(bcut.canvas); } catch {}
  }
  const k = { ...(KINDS[t.kind] || KINDS.tee) };
  if (gem && gem.formality) k.formality = gem.formality;
  if (gem && gem.warmth != null) k.warmth = gem.warmth;
  const colorWord = col.colors[0] === 'light denim' ? 'light wash' : col.colors[0];
  return {
    piece: { kind: t.kind, slot: k.slot, warmth: k.warmth, formality: k.formality, wash_after: k.wash, colors: col.colors, hex: col.hex, pattern: col.pattern,
      styles: t.styles || [], brand: br.brand || '', name: `${cap(colorWord)} ${br.brand ? br.brand + ' ' : ''}${k.label.toLowerCase()}`.replace(/\s+/g, ' ').trim(),
      alts: t.alts || [], tagged: !t.offline, cutout: cutOk, via: gem ? 'gemini' : t.offline ? 'outline' : 'clip', keyProblem: !!(g && g.error) },
    blobs: enc, back,
  };
}
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

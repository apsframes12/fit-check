// Fit Check — color names, reading a garment's colors, and what goes together.

export const PALETTE = [
  ['black', '#141414'], ['charcoal', '#3a3b3e'], ['grey', '#8b8d91'], ['light grey', '#c9cacc'], ['white', '#f4f4f1'],
  ['cream', '#ece3cf'], ['beige', '#d6c3a1'], ['khaki', '#b9a47a'], ['tan', '#b48a5a'], ['brown', '#6e4a2f'],
  ['navy', '#1f2a44'], ['denim', '#41608a'], ['light denim', '#8aa6c8'], ['blue', '#2f6fd6'], ['sky blue', '#8cc3ea'],
  ['teal', '#1f7f7c'], ['green', '#2f8a4a'], ['olive', '#6b6b3a'], ['forest', '#24452f'], ['sage', '#9fb08f'],
  ['yellow', '#e9c43b'], ['mustard', '#c4962c'], ['orange', '#e2702c'], ['rust', '#a64b2a'], ['red', '#c8312f'],
  ['burgundy', '#6b1f2a'], ['pink', '#e7a1b5'], ['purple', '#6a4a9a'], ['lavender', '#b8a7d9'],
];
export const NEUTRALS = new Set(['black', 'charcoal', 'grey', 'light grey', 'white', 'cream', 'beige', 'khaki', 'tan', 'brown', 'navy', 'denim', 'light denim', 'olive']);
export const hexOf = name => (PALETTE.find(p => p[0] === name) || [, '#888'])[1];

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }

// sRGB -> CIELAB (D65)
export function lab([r, g, b]) {
  const f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  x = t(x); y = t(y); z = t(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const PAL_LAB = PALETTE.map(([n, h]) => [n, lab(hexToRgb(h))]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function nameOf(hexOrRgb) {
  const L = lab(typeof hexOrRgb === 'string' ? hexToRgb(hexOrRgb) : hexOrRgb);
  let best = PAL_LAB[0], bd = 1e9;
  for (const p of PAL_LAB) { const d = dist(L, p[1]); if (d < bd) { bd = d; best = p; } }
  return best[0];
}

// Read the main colors of a garment from a canvas whose background is transparent
// (or near white, when background removal was skipped).
export function readColors(canvas) {
  const W = 96, H = Math.max(1, Math.round(canvas.height / canvas.width * 96));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, px = [];
  let opaque = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) opaque++;
  const hasAlpha = opaque < (d.length / 4) * 0.97;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    if (!hasAlpha) { // no cutout: skip pixels near the border colour later via centre weighting
      const p = i / 4, px_ = p % W, py = (p / W) | 0;
      if (px_ < W * .15 || px_ > W * .85 || py < H * .1 || py > H * .9) continue;
    }
    px.push(lab([d[i], d[i + 1], d[i + 2]]));
  }
  if (!px.length) return { colors: ['grey'], hex: '#8b8d91', pattern: 'solid' };
  // k-means, k=4
  let cent = [px[0], px[(px.length / 3) | 0], px[(px.length * 2 / 3) | 0], px[px.length - 1]].map(p => p.slice());
  let asg = new Array(px.length).fill(0);
  for (let it = 0; it < 10; it++) {
    const sum = cent.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => { let b = 0, bd = 1e9; cent.forEach((c2, j) => { const dd = dist(p, c2); if (dd < bd) { bd = dd; b = j; } }); asg[i] = b; const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    cent = sum.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cent[j]);
  }
  const counts = cent.map((_, j) => asg.filter(a => a === j).length);
  const order = counts.map((n, j) => [n, j]).sort((a, b) => b[0] - a[0]);
  const names = [];
  for (const [n, j] of order) {
    if (n / px.length < 0.12) continue;
    const nm = nearestName(cent[j]);
    if (!names.includes(nm)) names.push(nm);
  }
  const main = cent[order[0][1]];
  // pattern: spread of colours that are far apart and each sizeable
  const big = order.filter(([n]) => n / px.length > 0.18).map(([, j]) => cent[j]);
  let spread = 0; for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) spread = Math.max(spread, dist(big[i], big[j]));
  const pattern = big.length >= 2 && spread > 35 ? (big.length >= 3 ? 'pattern' : 'two-tone') : 'solid';
  return { colors: names.slice(0, 3).length ? names.slice(0, 3) : ['grey'], hex: labToHex(main), pattern };
}
function nearestName(L) { let best = PAL_LAB[0], bd = 1e9; for (const p of PAL_LAB) { const d = dist(L, p[1]); if (d < bd) { bd = d; best = p; } } return best[0]; }
function labToHex([L, a, b]) {
  let y = (L + 16) / 116, x = a / 500 + y, z = y - b / 200;
  const f = v => v ** 3 > 0.008856 ? v ** 3 : (v - 16 / 116) / 7.787;
  x = f(x) * 0.95047; y = f(y); z = f(z) * 1.08883;
  let R = x * 3.2406 + y * -1.5372 + z * -0.4986, G = x * -0.9689 + y * 1.8758 + z * 0.0415, B = x * 0.0557 + y * -0.2040 + z * 1.0570;
  const g = c => 255 * Math.min(1, Math.max(0, c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c));
  return rgbToHex(g(R), g(G), g(B));
}

function hue(name) { const [L, a, b] = lab(hexToRgb(hexOf(name))); return (Math.atan2(b, a) * 180 / Math.PI + 360) % 360; }
function light(name) { return lab(hexToRgb(hexOf(name)))[0]; }
const hueGap = (a, b) => { const d = Math.abs(hue(a) - hue(b)) % 360; return d > 180 ? 360 - d : d; };

// Score how well a set of garments' main colours work together. 0 is neutral, positive is good.
export function harmony(items) {
  let s = 0; const notes = [];
  const main = items.map(i => (i.colors && i.colors[0]) || 'grey');
  const bold = [...new Set(main.filter(c => !NEUTRALS.has(c)))];
  if (bold.length === 0) s += 0.6;
  else if (bold.length === 1) s += 1.0; // one pop of colour on neutrals
  else if (bold.length === 2) {
    const g = hueGap(bold[0], bold[1]);
    if (g < 35) s += 0.4; else if (g > 140) s += 0.2; else { s -= 1.2; notes.push('colours fight'); }
  } else s -= 2;
  const top = items.find(i => i.slot === 'top'), bot = items.find(i => i.slot === 'bottom');
  if (top && bot) {
    const tc = top.colors?.[0], bc = bot.colors?.[0];
    if (tc && bc) {
      const lg = Math.abs(light(tc) - light(bc));
      if (lg > 25) s += 0.4; // some contrast between top and bottom
      if (tc === bc && tc !== 'black' && tc !== 'white') s -= 0.5;
      if (tc === 'black' && bc === 'navy' || tc === 'navy' && bc === 'black') s -= 0.6;
    }
  }
  const denim = items.filter(i => /denim/.test(i.colors?.[0] || '') && (i.kind === 'jeans' || i.kind === 'denim jacket'));
  if (denim.length > 1) s -= 0.5;
  const patterned = items.filter(i => i.pattern && i.pattern !== 'solid' && i.slot !== 'shoes' && i.slot !== 'accessory');
  if (patterned.length > 1) { s -= 1; notes.push('two patterns'); }
  return { score: s, notes };
}

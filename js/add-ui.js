// Adding clothes fast: a rapid camera (snap, snap, snap) or a multi-pick from photos.
// Every photo is processed on the phone: background cut out, type + colors + brand guessed.
import { S, refresh } from './app.js';
import * as D from './data.js';
import { KINDS, SLOTS, SLOT_LABEL, kindsFor } from './taxonomy.js';
import { hexOf } from './colors.js';
import { I, esc, sheet, closeSheet, $, $$ } from './ui.js';
import { toast, uid } from '../kit/hideaway.js';

const Q = []; // jobs
let running = false, reviewEl = null;

export function openAdd() {
  const sh = sheet(`<div class="kicker">Build your closet</div><h2 class="title" style="margin:6px 0 4px">Add clothes</h2>
    <p class="muted" style="margin:0 0 16px">The front is enough. Lay it flat on a plain floor or bed, or hang it on a door.</p>
    <div class="add-opts">
      <button class="add-opt" data-cam><span class="ao-ic">${I.camera}</span><span><b>Rapid camera</b><small>Snap piece after piece without leaving the camera</small></span>${I.chevron}</button>
      <button class="add-opt" data-lib><span class="ao-ic">${I.photos}</span><span><b>Pick from photos</b><small>Fastest for a whole closet: shoot everything first, then pick them all</small></span>${I.chevron}</button>
    </div>
    <div class="tips"><p>${I.flip}<span><b>Back photo</b> only if the back has a design or print.</span></p>
      <p>${I.tag}<span><b>Tag photo</b> is optional. It reads the brand when there's no logo on the front.</span></p></div>
    ${Q.length ? `<button class="btn" data-rev style="margin-top:14px">Back to review (${Q.length})</button>` : ''}`);
  sh.querySelector('[data-cam]').onclick = () => { closeSheet(); camera(); };
  sh.querySelector('[data-lib]').onclick = () => pickFiles();
  const r = sh.querySelector('[data-rev]'); if (r) r.onclick = () => { closeSheet(); review(); };
}

function pickFiles(capture = false, attachTo = null, which = 'front') {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  if (capture) inp.capture = 'environment'; else if (!attachTo) inp.multiple = true;
  inp.onchange = () => {
    const files = [...inp.files]; if (!files.length) return;
    if (attachTo) attach(attachTo, which, files[0]);
    else { files.forEach((f) => addJob(f)); closeSheet(); review(); }
  };
  inp.click();
}

function addJob(file) { const j = { id: uid(), shots: { front: file }, status: 'waiting', step: 'Waiting', progress: 0 }; Q.push(j); pump(); return j; }
function attach(j, which, file) {
  j.shots[which] = file;
  if (j.status === 'ready' || j.status === 'failed') { j.status = 'waiting'; j.redo = which; }
  pump(); paint();
}

async function pump() {
  if (running) return; running = true;
  const V = await import('./vision.js');
  try {
    let j;
    while ((j = Q.find((x) => x.status === 'waiting'))) {
      j.status = 'working'; paint(j);
      try {
        if (j.redo && j.draft) {
          if (j.redo === 'back') { const c = await V.loadImage(j.shots.back); let cut; try { cut = (await V.cutout(c)).canvas; } catch { cut = c; } j.back = await V.encode(cut); }
          if (j.redo === 'tag') { j.step = 'Reading the tag'; paint(j); const b = await V.brand(await V.loadImage(j.shots.tag, 1400)); if (b.brand) { j.draft.brand = b.brand; if (!j.nameEdited) j.draft.name = rename(j.draft); } else j.tagMiss = true; }
          j.redo = null;
        } else {
          const r = await V.analyze(j.shots, (step, pr) => { j.step = step; j.progress = pr; paint(j); });
          j.draft = r.piece; j.blobs = r.blobs; j.back = r.back;
          j.preview = URL.createObjectURL(r.blobs.thumb);
        }
        j.status = 'ready';
      } catch (e) { console.error(e); j.status = 'failed'; j.error = e.message; }
      paint(j);
    }
  } finally { running = false; }
}
const rename = (d) => { const k = KINDS[d.kind] || KINDS.tee; const c = d.colors?.[0] === 'light denim' ? 'light wash' : (d.colors?.[0] || ''); return `${c ? c[0].toUpperCase() + c.slice(1) + ' ' : ''}${d.brand ? d.brand + ' ' : ''}${k.label.toLowerCase()}`.trim(); };

// ---------- rapid camera ----------
async function camera() {
  const cam = document.createElement('div'); cam.className = 'cam';
  cam.innerHTML = `<video playsinline muted autoplay></video><div class="cam-guide"><i></i></div><div class="cam-flash"></div>
    <div class="cam-top"><button class="icon-btn glass" data-x>${I.x}</button><span class="cam-count glass"><b class="num" data-n>0</b> pieces</span><span style="width:40px"></span></div>
    <div class="cam-hint" data-hint>Fill the frame with one piece</div>
    <div class="cam-bot">
      <div class="seg glass cam-mode" data-mode><button class="on" data-m="front">New piece</button><button data-m="back">Back</button><button data-m="tag">Tag</button></div>
      <div class="cam-row"><div class="cam-last" data-last></div><button class="shutter" data-shoot aria-label="Take photo"><i></i></button><button class="btn sm glass" data-done>Review</button></div>
    </div>`;
  document.body.appendChild(cam); document.body.classList.add('no-scroll');
  const video = cam.querySelector('video'); let stream = null, mode = 'front';
  const close = () => { stream && stream.getTracks().forEach((t) => t.stop()); cam.remove(); document.body.classList.remove('no-scroll'); };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    video.srcObject = stream; await video.play().catch(() => {});
  } catch (e) {
    close(); toast('Camera blocked, using the phone camera instead');
    return pickFiles(true);
  }
  const count = () => { cam.querySelector('[data-n]').textContent = Q.filter((j) => !j.saved).length; };
  const setMode = (m) => { mode = m; cam.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === m)); cam.querySelector('[data-hint]').textContent = m === 'front' ? 'Fill the frame with one piece' : m === 'back' ? 'Flip it over: back of the last piece' : 'Get close on the tag or label'; };
  cam.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { if (b.dataset.m !== 'front' && !Q.length) return toast('Snap the front first'); setMode(b.dataset.m); });
  cam.querySelector('[data-x]').onclick = () => { close(); if (Q.length) review(); };
  cam.querySelector('[data-done]').onclick = () => { close(); review(); };
  cam.querySelector('[data-shoot]').onclick = async () => {
    const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
    if (!c.width) return;
    c.getContext('2d').drawImage(video, 0, 0);
    cam.querySelector('.cam-flash').classList.remove('go'); void cam.offsetWidth; cam.querySelector('.cam-flash').classList.add('go');
    navigator.vibrate && navigator.vibrate(12);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
    const file = new File([blob], `piece-${Date.now()}.jpg`, { type: 'image/jpeg' });
    if (mode === 'front') addJob(file);
    else { const last = Q[Q.length - 1]; attach(last, mode, file); setMode('front'); }
    const th = cam.querySelector('[data-last]'); th.innerHTML = `<img src="${URL.createObjectURL(blob)}">`;
    count();
  };
  count();
}

// ---------- review ----------
function review() {
  if (!reviewEl) {
    reviewEl = document.createElement('div'); reviewEl.className = 'review';
    document.body.appendChild(reviewEl); document.body.classList.add('no-scroll');
  }
  paint();
}
const kindOptions = (sel) => SLOTS.map((s) => `<optgroup label="${SLOT_LABEL[s]}">${kindsFor(s).map((k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${KINDS[k].label}</option>`).join('')}</optgroup>`).join('');

function card(j) {
  const d = j.draft;
  const busy = j.status === 'working' || j.status === 'waiting';
  return `<div class="rcard ${j.status}" data-j="${j.id}">
    <div class="rimg">${j.preview ? `<img src="${j.preview}">` : `<img class="raw" src="${j.raw || (j.raw = URL.createObjectURL(j.shots.front))}">`}
      ${busy ? `<div class="rbusy"><span class="ring" style="--p:${Math.round((j.progress || 0) * 100)}"></span><small>${esc(j.status === 'waiting' ? 'In line' : j.step || 'Working')}</small></div>` : ''}
      ${j.status === 'failed' ? `<div class="rbusy bad"><small>Couldn't read this one</small></div>` : ''}
      <button class="rx" data-rm title="Skip">${I.x}</button>
      ${d && !d.cutout ? '<span class="rflag">Background kept</span>' : d && d.keyProblem ? '<span class="rflag">Gemini key refused</span>' : ''}
    </div>
    ${d ? `<input class="rname" data-name value="${esc(d.name)}">
      <div class="rrow"><select class="input sm" data-kind>${kindOptions(d.kind)}</select></div>
      <div class="rrow meta"><span class="dots">${(d.colors || []).map((c) => `<i style="background:${hexOf(c)}" title="${c}"></i>`).join('')}</span>
        <input class="rbrand" data-brand placeholder="Brand" value="${esc(d.brand || '')}"></div>
      ${d.alts?.length ? `<div class="ralts">${d.alts.slice(0, 3).map((k) => `<button class="chip tiny" data-alt="${k}">${KINDS[k]?.label}?</button>`).join('')}</div>` : ''}` : `<div class="rph"></div>`}
    <div class="rrow add"><button class="chip tiny ${j.shots.back ? 'on' : ''}" data-back>${I.flip}${j.shots.back ? 'Back added' : 'Back'}</button><button class="chip tiny ${j.shots.tag ? 'on' : ''}" data-tag>${I.tag}${j.shots.tag ? (j.tagMiss ? 'No brand found' : 'Tag read') : 'Tag'}</button></div>
  </div>`;
}

function paint(only) {
  if (!reviewEl) return;
  if (only && reviewEl.querySelector(`[data-j="${only.id}"]`)) {
    const old = reviewEl.querySelector(`[data-j="${only.id}"]`);
    const focused = old.contains(document.activeElement);
    if (!focused) { old.outerHTML = card(only); wire(reviewEl.querySelector(`[data-j="${only.id}"]`), only); }
    header(); return;
  }
  const live = Q.filter((j) => !j.saved);
  reviewEl.innerHTML = `<div class="rv-top"><button class="icon-btn" data-close>${I.back}</button><div class="rv-h"></div><button class="btn primary" data-saveall></button></div>
    <p class="rv-sub muted">Check the name and type, fix anything off, then save. You can change colors, warmth and more later in the closet.</p>
    <div class="rgrid">${live.map(card).join('')}</div>
    <div class="rv-more"><button class="btn" data-more>${I.camera}Snap more</button><button class="btn ghost" data-morelib>${I.photos}Add from photos</button></div>`;
  reviewEl.querySelector('[data-close]').onclick = closeReview;
  reviewEl.querySelector('[data-saveall]').onclick = saveAll;
  reviewEl.querySelector('[data-more]').onclick = () => camera();
  reviewEl.querySelector('[data-morelib]').onclick = () => pickFiles();
  live.forEach((j) => wire(reviewEl.querySelector(`[data-j="${j.id}"]`), j));
  header();
}
function header() {
  const live = Q.filter((j) => !j.saved); const ready = live.filter((j) => j.status === 'ready').length; const busy = live.filter((j) => j.status === 'working' || j.status === 'waiting').length;
  reviewEl.querySelector('.rv-h').innerHTML = `<b>${live.length} ${live.length === 1 ? 'piece' : 'pieces'}</b><small>${busy ? `${busy} still processing` : 'All set'}</small>`;
  const b = reviewEl.querySelector('[data-saveall]'); b.textContent = ready ? `Save ${ready}` : 'Save'; b.disabled = !ready;
}
function wire(el, j) {
  if (!el) return;
  el.querySelector('[data-rm]').onclick = () => { j.saved = true; j.skipped = true; el.remove(); header(); };
  const n = el.querySelector('[data-name]'); if (n) n.oninput = () => { j.draft.name = n.value; j.nameEdited = true; };
  const k = el.querySelector('[data-kind]'); if (k) k.onchange = () => setKind(j, k.value, el);
  const br = el.querySelector('[data-brand]'); if (br) br.oninput = () => { j.draft.brand = br.value.trim(); if (!j.nameEdited) { j.draft.name = rename(j.draft); el.querySelector('[data-name]').value = j.draft.name; } };
  el.querySelectorAll('[data-alt]').forEach((b) => b.onclick = () => setKind(j, b.dataset.alt, el));
  el.querySelector('[data-back]').onclick = () => pickFiles(true, j, 'back');
  el.querySelector('[data-tag]').onclick = () => pickFiles(true, j, 'tag');
}
function setKind(j, kind, el) {
  const k = KINDS[kind]; Object.assign(j.draft, { kind, slot: k.slot, warmth: k.warmth, formality: k.formality, wash_after: k.wash });
  j.draft.alts = (j.draft.alts || []).filter((x) => x !== kind);
  if (!j.nameEdited) j.draft.name = rename(j.draft);
  el.outerHTML = card(j); wire(reviewEl.querySelector(`[data-j="${j.id}"]`), j);
}
async function saveAll() {
  const ready = Q.filter((j) => !j.saved && j.status === 'ready');
  let n = 0;
  for (const j of ready) {
    const { alts, tagged, cutout, via, keyProblem, ...piece } = j.draft;
    const rec = await D.savePiece({ ...piece, auto_tagged: !!tagged });
    await D.setPhoto(rec.id, j.blobs.full, j.blobs.thumb, { photo_w: j.blobs.w, photo_h: j.blobs.h });
    if (j.back) { await D.photos.put(`${rec.id}:back`, j.back.full); const cur = await D.store.get(D.C.pieces, rec.id); await D.store.put(D.C.pieces, { ...cur, has_back: true }); }
    j.saved = true; n++;
  }
  toast(`${n} piece${n === 1 ? '' : 's'} added to your closet`);
  const left = Q.filter((j) => !j.saved);
  if (!left.length) { Q.length = 0; closeReview(); }
  else paint();
  await refresh();
}
function closeReview() {
  if (Q.some((j) => !j.saved && j.status !== 'failed') && !confirm('Leave review? Pieces you haven\u2019t saved stay here until you close the app.')) return;
  reviewEl && reviewEl.remove(); reviewEl = null; document.body.classList.remove('no-scroll');
}

// Closet grid + piece editor.
import { S, refresh, pieceImg } from './app.js';
import * as D from './data.js';
import { KINDS, KIND_LIST, SLOTS, SLOT_LABEL, STYLES, FORMALITY_LABEL, WARMTH_LABEL, kindsFor } from './taxonomy.js';
import { PALETTE, hexOf } from './colors.js';
import { I, esc, sheet, closeSheet, $, $$, cap, relDay } from './ui.js';
import { toast } from '../kit/hideaway.js';

let F = { slot: 'all', q: '', sort: 'recent', show: 'all' };
const FILTERS = [['all', 'All'], ['top', 'Tops'], ['mid', 'Layers'], ['layer', 'Outerwear'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'], ['accessory', 'Extras']];

export async function renderCloset() {
  const el = $('#app');
  const live = S.pieces.filter((p) => !p.archived);
  const n = live.length, inH = live.filter((p) => p.state === 'hamper').length;
  let list = live.filter((p) => F.slot === 'all' || p.slot === F.slot);
  if (F.show === 'clean') list = list.filter((p) => p.state === 'clean');
  if (F.q) { const q = F.q.toLowerCase(); list = list.filter((p) => `${p.name} ${p.kind} ${p.brand || ''} ${(p.colors || []).join(' ')} ${(p.styles || []).join(' ')}`.toLowerCase().includes(q)); }
  const sorters = { recent: (a, b) => (b.created_at || 0) - (a.created_at || 0), worn: (a, b) => (b.times_worn || 0) - (a.times_worn || 0), color: (a, b) => PALETTE.findIndex((x) => x[0] === a.colors?.[0]) - PALETTE.findIndex((x) => x[0] === b.colors?.[0]) };
  list.sort(sorters[F.sort]);
  const tiles = await Promise.all(list.map(async (p) => `<button class="ptile ${p.state !== 'clean' ? 'st-' + p.state : ''}" data-id="${p.id}">
      <span class="pimg">${await pieceImg(p)}</span>
      ${p.state === 'hamper' ? '<span class="badge">Hamper</span>' : p.state === 'away' ? '<span class="badge">Away</span>' : p.needs_photo ? '<span class="badge warn">Needs photo</span>' : ''}
      ${p.favorite ? `<span class="fav">${I.star}</span>` : ''}
      <span class="pname">${esc(p.name)}</span>
      <span class="pmeta">${(p.colors || []).slice(0, 3).map((c) => `<i style="background:${hexOf(c)}"></i>`).join('')}<span class="num">${p.times_worn ? p.times_worn + '×' : 'new'}</span></span>
    </button>`));
  el.innerHTML = `<section class="closet pad">
    <header class="s-head"><div><div class="kicker">The closet</div><h1 class="display">${n ? `<span class="num big">${n}</span> pieces` : 'Empty <i>for now.</i>'}</h1>
      ${n ? `<p class="muted">${n - inH} clean, ${inH} in the hamper</p>` : ''}</div>
      <button class="btn primary hide-sm" data-add3>${I.camera}Add clothes</button></header>
    ${n ? `<div class="toolbar">
      <label class="search">${I.search}<input class="input" placeholder="Search: navy, hoodie, Nike…" value="${esc(F.q)}" data-q></label>
      <div class="seg" data-sort>${[['recent', 'New'], ['worn', 'Most worn'], ['color', 'Color']].map(([k, l]) => `<button class="${F.sort === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
    </div>
    <div class="chips scroll">${FILTERS.map(([k, l]) => `<button class="chip ${F.slot === k ? 'on' : ''}" data-f="${k}">${l}<span class="num faint">${k === 'all' ? n : live.filter((p) => p.slot === k).length}</span></button>`).join('')}
      <button class="chip ${F.show === 'clean' ? 'on' : ''}" data-clean>Clean only</button></div>
    <div class="pgrid">${tiles.join('') || '<p class="faint pad-y">Nothing matches.</p>'}</div>` : `<div class="empty card slim"><p class="muted">Add your first pieces and they show up here, cut out and tagged.</p><div class="row"><button class="btn primary" data-add3>${I.camera}Add clothes</button></div></div>`}
  </section>`;
  $$('[data-add3]').forEach((b) => b.onclick = () => import('./add-ui.js').then((m) => m.openAdd()));
  $$('[data-f]').forEach((b) => b.onclick = () => { F.slot = b.dataset.f; renderCloset(); });
  $$('[data-sort] button').forEach((b) => b.onclick = () => { F.sort = b.dataset.k; renderCloset(); });
  const c = $('[data-clean]'); if (c) c.onclick = () => { F.show = F.show === 'clean' ? 'all' : 'clean'; renderCloset(); };
  const q = $('[data-q]'); if (q) { q.oninput = () => { F.q = q.value; clearTimeout(q._t); q._t = setTimeout(async () => { await renderCloset(); const nq = $('[data-q]'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); }, 250); }; }
  $$('.ptile').forEach((t) => t.onclick = () => openPiece(t.dataset.id));
}

const groupedKinds = () => SLOTS.map((s) => `<optgroup label="${SLOT_LABEL[s]}">${kindsFor(s).map((k) => `<option value="${k}">${KINDS[k].label}</option>`).join('')}</optgroup>`).join('');

export async function openPiece(id) {
  const p = S.pieces.find((x) => x.id === id); if (!p) return;
  const back = await D.photoUrl(p, 'back').catch(() => null);
  const img = await pieceImg(p, 'big');
  const sh = sheet(`<div class="piece-sheet">
    <div class="ps-img">${img}${back ? `<button class="icon-btn sm flipb" data-flip title="Back">${I.flip}</button>` : ''}</div>
    <input class="ps-name" value="${esc(p.name)}" data-name aria-label="Name">
    <p class="faint ps-stat">${p.times_worn ? `Worn ${p.times_worn}× · last ${relDay(p.last_worn)}` : 'Not worn yet'}${p.brand ? ` · ${esc(p.brand)}` : ''}</p>
    <div class="seg full" data-state>${[['clean', 'Clean'], ['hamper', 'In hamper'], ['away', 'Away']].map(([k, l]) => `<button class="${p.state === k ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="grid2">
      <label class="field"><span>Type</span><select class="input" data-kind>${groupedKinds()}</select></label>
      <label class="field"><span>Brand</span><input class="input" data-brand value="${esc(p.brand || '')}" placeholder="Optional"></label>
    </div>
    <div class="field"><span>Colors <small class="faint">tap up to 3, first is main</small></span><div class="swatches" data-colors>${PALETTE.map(([n, h]) => `<button title="${n}" class="sw ${p.colors?.includes(n) ? 'on' : ''}" data-c="${n}" style="--c:${h}">${p.colors?.[0] === n ? '<b>1</b>' : ''}</button>`).join('')}</div></div>
    <div class="field"><span>How dressy <b class="val" data-fv>${FORMALITY_LABEL[p.formality]}</b></span><input type="range" min="1" max="5" step="1" value="${p.formality}" data-form class="range"></div>
    <div class="field"><span>How warm <b class="val" data-wv>${WARMTH_LABEL[p.warmth]}</b></span><input type="range" min="0" max="5" step="1" value="${p.warmth}" data-warm class="range"></div>
    <div class="field"><span>Style</span><div class="chips wrap" data-styles>${STYLES.map((s) => `<button class="chip ${p.styles?.includes(s) ? 'on' : ''}" data-s="${s}">${cap(s)}</button>`).join('')}</div></div>
    <div class="field"><span>Wash after</span><div class="stepper"><button class="icon-btn sm" data-wm>−</button><b class="num" data-wa>${p.wash_after === 0 ? 'Never' : p.wash_after + ' wear' + (p.wash_after > 1 ? 's' : '')}</b><button class="icon-btn sm" data-wp>+</button>
      ${p.wash_after > 0 ? `<span class="faint">${p.wears || 0} of ${p.wash_after} so far</span>` : ''}</div></div>
    <div class="row wrapr">
      <button class="btn ${p.favorite ? 'on-fav' : ''}" data-fav>${I.star}${p.favorite ? 'Favorite' : 'Mark favorite'}</button>
      <button class="btn" data-photo>${I.camera}${p.photo ? 'New photo' : 'Add photo'}</button>
      <button class="btn" data-backp>${I.flip}${back ? 'New back' : 'Add back'}</button>
      <button class="btn ghost danger" data-del>${I.trash}Remove</button>
    </div>
  </div>`);
  const kindSel = sh.querySelector('[data-kind]'); kindSel.value = p.kind;
  const save = async (patch, quiet = true) => {
    Object.assign(p, patch); await D.savePiece(p); if (!quiet) toast('Saved');
  };
  sh.querySelector('[data-name]').onchange = (e) => save({ name: e.target.value.trim() || p.name });
  sh.querySelector('[data-brand]').onchange = (e) => save({ brand: e.target.value.trim() });
  kindSel.onchange = () => { const k = KINDS[kindSel.value]; save({ kind: kindSel.value, slot: k.slot, formality: k.formality, warmth: k.warmth, wash_after: k.wash }); refreshSheet(id); };
  sh.querySelectorAll('[data-state] button').forEach((b) => b.onclick = () => { save({ state: b.dataset.k, wears: b.dataset.k === 'clean' ? 0 : p.wears }); sh.querySelectorAll('[data-state] button').forEach((x) => x.classList.toggle('on', x === b)); });
  sh.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
    let cs = [...(p.colors || [])]; const c = b.dataset.c;
    cs = cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c].slice(-3);
    save({ colors: cs, hex: cs[0] ? hexOf(cs[0]) : p.hex }); sh.querySelectorAll('[data-c]').forEach((x) => { x.classList.toggle('on', cs.includes(x.dataset.c)); x.innerHTML = cs[0] === x.dataset.c ? '<b>1</b>' : ''; });
  });
  const fr = sh.querySelector('[data-form]'); fr.oninput = () => { sh.querySelector('[data-fv]').textContent = FORMALITY_LABEL[fr.value]; }; fr.onchange = () => save({ formality: +fr.value });
  const wr = sh.querySelector('[data-warm]'); wr.oninput = () => { sh.querySelector('[data-wv]').textContent = WARMTH_LABEL[wr.value]; }; wr.onchange = () => save({ warmth: +wr.value });
  sh.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { b.classList.toggle('on'); save({ styles: $$('[data-s].on', sh).map((x) => x.dataset.s) }); });
  const wa = (d) => { const v = Math.max(0, Math.min(20, (p.wash_after || 0) + d)); save({ wash_after: v }); sh.querySelector('[data-wa]').textContent = v === 0 ? 'Never' : v + ' wear' + (v > 1 ? 's' : ''); };
  sh.querySelector('[data-wm]').onclick = () => wa(-1); sh.querySelector('[data-wp]').onclick = () => wa(1);
  sh.querySelector('[data-fav]').onclick = async (e) => { await save({ favorite: !p.favorite }); e.currentTarget.classList.toggle('on-fav', p.favorite); e.currentTarget.innerHTML = `${I.star}${p.favorite ? 'Favorite' : 'Mark favorite'}`; };
  const fl = sh.querySelector('[data-flip]'); if (fl) fl.onclick = async () => { const im = sh.querySelector('.ps-img .cut'); const front = await D.photoUrl(p, 'thumb'); im.src = im.src === back ? (await D.photoUrl(p, 'full')) : back; };
  sh.querySelector('[data-photo]').onclick = () => pickPhoto(p, 'front');
  sh.querySelector('[data-backp]').onclick = () => pickPhoto(p, 'back');
  sh.querySelector('[data-del]').onclick = async () => {
    if (!confirm(`Remove ${p.name} from your closet?`)) return;
    await D.deletePiece(p.id); closeSheet(); toast('Removed'); await refresh();
  };
  // full-res image
  const big = await D.photoUrl(p, 'full'); if (big) { const im = sh.querySelector('.ps-img img'); if (im) im.src = big; }
}
async function refreshSheet(id) { await refresh({ keep: true }); }

function pickPhoto(p, which) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    toast(which === 'back' ? 'Cutting out the back…' : 'Cutting out…', 6000);
    const V = await import('./vision.js');
    const c = await V.loadImage(f);
    let cut; try { cut = (await V.cutout(c)).canvas; } catch { cut = c; }
    const enc = await V.encode(cut);
    if (which === 'back') { await D.photos.put(`${p.id}:back`, enc.full); D.forgetUrl(p.id); await D.savePiece({ ...p, has_back: true, photo: Math.random().toString(36).slice(2, 10) }); }
    else { await D.setPhoto(p.id, enc.full, enc.thumb, { needs_photo: false, photo_w: enc.w, photo_h: enc.h }); }
    toast('Photo saved'); closeSheet(); await refresh({ keep: true }); openPiece(p.id);
  };
  inp.click();
}

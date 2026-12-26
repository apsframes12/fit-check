// Fit Check data: everything lives on this device in the shared Hideaway store
// (IndexedDB), and backs up to Avy's own Google Drive when he connects it.
//   closet.pieces    one record per piece of clothing
//   closet.wears     one record per day worn { id: 'YYYY-MM-DD', day, items:[ids], context }
//   closet.feedback  swaps / shuffles / loves, for learning taste
//   closet.daily     today's pick { id: 'YYYY-MM-DD', outfit:[ids], names:[..], why:[..] } (the Claude inbox and other apps read this)
//   closet.profile   { id: 'me', prefs, learned }
// Photos are blobs in their own local database, and copied to Drive's hidden app folder.
import { store, sync, uid } from '../kit/store.js';
import { ymd, sod, addDays } from '../kit/time.js';
import { KINDS } from './taxonomy.js';
import * as A from '../kit/closet-actions.js';

export const C = { pieces: 'closet.pieces', wears: 'closet.wears', feedback: 'closet.feedback', daily: 'closet.daily', profile: 'closet.profile' };
export { store, sync, uid };

// ---------- photos ----------
let pdb = null;
const popen = () => pdb || (pdb = new Promise((res, rej) => {
  const r = indexedDB.open('fitcheck-photos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('p');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const preq = async (mode, fn) => { const d = await popen(); return new Promise((res, rej) => { const t = d.transaction('p', mode); const q = fn(t.objectStore('p')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
export const photos = {
  get: (k) => preq('readonly', (s) => s.get(k)),
  put: (k, blob) => preq('readwrite', (s) => s.put(blob, k)),
  del: (k) => preq('readwrite', (s) => s.delete(k)),
  keys: () => preq('readonly', (s) => s.getAllKeys()),
};
const urls = new Map();
// Object URL for a piece's photo: local first, else pulled back from Drive.
export async function photoUrl(p, which = 'thumb') {
  if (!p || !p.photo) return null;
  const k = `${p.id}:${which}`;
  if (urls.has(k)) return urls.get(k);
  let b = await photos.get(k).catch(() => null);
  if (!b && p.photo_drive && p.photo_drive[which] && sync.ready()) {
    try { b = await sync.getBlob(p.photo_drive[which]); await photos.put(k, b); } catch { b = null; }
  }
  if (!b && which === 'thumb') return photoUrl(p, 'full');
  if (!b) return null;
  const u = URL.createObjectURL(b); urls.set(k, u); return u;
}
export function forgetUrl(id) { for (const k of [...urls.keys()]) if (k.startsWith(id + ':')) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } }

// Push local photos that Drive doesn't have yet (runs after each sync when connected).
let backing = false;
export async function backupPhotos(onProgress) {
  if (backing || !sync.ready()) return 0;
  backing = true; let n = 0;
  try {
    const list = (await store.all(C.pieces)).filter((p) => p.photo && !(p.photo_drive && p.photo_drive.full && p.photo_drive.v === p.photo));
    for (const p of list) {
      const full = await photos.get(`${p.id}:full`), thumb = await photos.get(`${p.id}:thumb`), back = await photos.get(`${p.id}:back`);
      if (!full) continue;
      const pd = { v: p.photo };
      pd.full = await sync.putBlob(`closet-${p.id}-full.webp`, full, p.photo_drive?.full);
      if (thumb) pd.thumb = await sync.putBlob(`closet-${p.id}-thumb.webp`, thumb, p.photo_drive?.thumb);
      if (back) pd.back = await sync.putBlob(`closet-${p.id}-back.webp`, back, p.photo_drive?.back);
      const cur = await store.get(C.pieces, p.id); if (cur) await store.put(C.pieces, { ...cur, photo_drive: pd });
      n++; onProgress && onProgress(n, list.length);
    }
  } finally { backing = false; }
  return n;
}

// ---------- pieces ----------
export const allPieces = () => store.all(C.pieces);
export async function savePiece(p) {
  const k = KINDS[p.kind] || KINDS.tee;
  const row = { state: 'clean', wears: 0, times_worn: 0, last_worn: null, favorite: false, archived: false, styles: [], colors: [], pattern: 'solid',
    slot: k.slot, warmth: k.warmth, formality: k.formality, wash_after: k.wash, created_at: Date.now(), ...p };
  row.slot = (KINDS[row.kind] || k).slot;
  return store.put(C.pieces, row);
}
export async function setPhoto(id, full, thumb, meta = {}) {
  await photos.put(`${id}:full`, full); if (thumb) await photos.put(`${id}:thumb`, thumb);
  forgetUrl(id);
  const cur = await store.get(C.pieces, id);
  return store.put(C.pieces, { ...cur, photo: uid().slice(0, 8), ...meta });
}
export async function deletePiece(id) {
  await store.del(C.pieces, id); await photos.del(`${id}:full`).catch(() => {}); await photos.del(`${id}:thumb`).catch(() => {}); forgetUrl(id);
}

// ---------- profile ----------
export const DEFAULT_PREFS = {
  styles: [], colors_love: [], colors_avoid: [], shorts_above: 72, runs: 0, likes_caps: false, likes_chains: false, likes_shorts: true,
  repeat_days: 14, last_laundry: null, never: [], home: null, school_days: [1, 2, 3, 4, 5],
};
export async function profile() {
  const p = await store.get(C.profile, 'me');
  return { id: 'me', prefs: { ...DEFAULT_PREFS, ...(p?.prefs || {}) }, learned: p?.learned || { item: {}, pair: {}, style: {}, color: {} } };
}
export async function saveProfile(pr) { return store.put(C.profile, pr); }

// ---------- wearing + laundry ----------
export const today = () => ymd(new Date());
export async function history(days = 45) {
  const from = ymd(addDays(sod(new Date()), -days));
  return (await store.all(C.wears)).filter((w) => w.day >= from).sort((a, b) => b.day.localeCompare(a.day));
}

// Wearing + laundry live in kit/closet-actions.js so the Claude inbox and Docket do exactly the same thing.
export const wear = (ids, day = today(), context = {}) => A.wear(store, ids, day, context);
export const unwear = (day) => A.unwear(store, day);
export const laundryDone = (ids = null) => A.laundryDone(store, ids);
export const toHamper = (ids) => A.toHamper(store, ids);
// Laundry lives on Docket (see kit/closet-actions.js). "Laundry done" logs it there too.
export const logLaundry = (day = today()) => A.logLaundry(store, day);
export const laundryDays = () => A.laundryDays(store);
export const washDays = () => A.washDays(store);
export const setWashDays = (days) => A.setLaundrySchedule(store, days);
export async function syncLaundry() { await A.ensureLaundrySchedule(store); return A.syncLaundry(store); }
// Next expected wash night. If he did laundry in the last few days (back from a trip), the next usual night is skipped.
export async function nextWash(lastLaundry) {
  const days = await washDays(); const t = sod(new Date());
  const done = new Set(await laundryDays());
  for (let i = 0; i <= 14; i++) {
    const d = addDays(t, i); if (!days.includes(d.getDay())) continue;
    if (done.has(ymd(d))) continue;
    if (lastLaundry) { const gap = Math.round((d - new Date(lastLaundry + 'T00:00')) / 864e5); if (gap < 4) continue; }
    return { i, d };
  }
  return null;
}
// A usual wash night that went by without being checked off (only asked, never assumed).
export async function missedWash() {
  const days = await washDays(); const done = new Set(await laundryDays()); const t = sod(new Date());
  for (let i = 1; i <= 6; i++) { const d = addDays(t, -i); if (days.includes(d.getDay())) return done.has(ymd(d)) ? null : { d, key: ymd(d) }; }
  return null;
}

// ---------- learning taste ----------
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
export async function learn(kind, { items = [], out = null, inn = null, pieces = [] } = {}) {
  const pr = await profile(); const L = pr.learned; L.item ||= {}; L.pair ||= {}; L.style ||= {}; L.color ||= {};
  const by = Object.fromEntries(pieces.map((p) => [p.id, p]));
  const bump = (o, k, v) => { o[k] = Math.max(-8, Math.min(12, (o[k] || 0) + v)); };
  if (kind === 'wear') {
    for (const id of items) { bump(L.item, id, 1); for (const s of by[id]?.styles || []) bump(L.style, s, 0.3); const c = by[id]?.colors?.[0]; if (c) bump(L.color, c, 0.2); }
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) bump(L.pair, pk(items[i], items[j]), 0.6);
  } else if (kind === 'swap') {
    if (out) bump(L.item, out, -0.5);
    if (inn) { bump(L.item, inn, 0.4); for (const id of items) if (id !== inn && id !== out) bump(L.pair, pk(inn, id), 0.3); }
  } else if (kind === 'shuffle') {
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) bump(L.pair, pk(items[i], items[j]), -0.2);
  } else if (kind === 'love') {
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) bump(L.pair, pk(items[i], items[j]), 1.2);
  }
  await saveProfile(pr);
  await store.put(C.feedback, { kind, items, out, inn, at: Date.now() });
}

// ---------- Docket (same device store) ----------
export async function docketDay(day) {
  const { expand } = await import('../kit/time.js');
  const items = await store.all('docket.items').catch(() => []);
  const cats = await store.all('docket.categories').catch(() => []);
  const catBy = Object.fromEntries(cats.map((c) => [c.id, c]));
  return expand(items, sod(day), addDays(sod(day), 1)).map((o) => {
    const c = catBy[o.it.category_id] || null;
    return { id: o.it.id, title: o.it.title, kind: o.it.kind, start: o.it.all_day ? null : o.start, end: o.it.all_day ? null : o.end,
      all_day: !!o.it.all_day, category: c?.name || o.it.category || '', dress_item: o.it.dress || '', dress: o.it.dress || c?.dress || '', location: o.it.location || '', done: o.done };
  }).filter((e) => !['task', 'assignment', 'note'].includes(e.kind) || e.dress);
}

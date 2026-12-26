// Fit Check actions for the Hideaway (Jarvis and other apps copy this file into their kit).
// Self-contained: needs only the shared store passed in.
//   closet.today                         -> { ok, items:[names], why:[..] }  today's picked outfit
//   closet.wore          {items?:[names]} -> logs what you wore (no items = today's pick); pieces go to the hamper when due
//   closet.laundry_done  {items?:[names]} -> hamper back to clean (no items = everything)
//   closet.laundry       {items:[names]|'all', state:'clean'|'dirty'}
//   closet.to_hamper     {items:[names]}
//   closet.add_item      {name, kind?, colors?:[..]} -> adds a piece with no photo yet ("I bought white Air Force 1s")
//   closet.find          {text}          -> matching pieces
const P = 'closet.pieces', W = 'closet.wears', D = 'closet.daily', PR = 'closet.profile';
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayKey = () => ymd(new Date());

const SLOT = { tee: 'top', 'graphic tee': 'top', tank: 'top', 'athletic top': 'top', 'long sleeve': 'top', polo: 'top', 'button-up': 'top', 'dress shirt': 'top', henley: 'top', jersey: 'top',
  hoodie: 'mid', crewneck: 'mid', sweater: 'mid', 'quarter-zip': 'mid', cardigan: 'mid', overshirt: 'mid',
  jacket: 'layer', 'denim jacket': 'layer', 'varsity jacket': 'layer', fleece: 'layer', puffer: 'layer', vest: 'layer', 'rain jacket': 'layer', coat: 'layer', blazer: 'layer',
  jeans: 'bottom', chinos: 'bottom', 'dress pants': 'bottom', cargos: 'bottom', joggers: 'bottom', sweatpants: 'bottom', shorts: 'bottom', 'athletic shorts': 'bottom',
  sneakers: 'shoes', 'running shoes': 'shoes', boots: 'shoes', loafers: 'shoes', 'dress shoes': 'shoes', slides: 'shoes',
  cap: 'accessory', beanie: 'accessory', watch: 'accessory', belt: 'accessory', tie: 'accessory', chain: 'accessory', sunglasses: 'accessory', bag: 'accessory' };
const WASH = { top: 1, mid: 3, layer: 10, bottom: 3, shoes: 0, accessory: 0 };
export function guessKind(text) {
  const t = ` ${String(text || '').toLowerCase()} `;
  const alias = [['t-shirt', 'tee'], ['tshirt', 'tee'], [' tee ', 'tee'], ['air force', 'sneakers'], ['af1', 'sneakers'], ['jordans', 'sneakers'], ['dunks', 'sneakers'], ['shoes', 'sneakers'],
    ['quarter zip', 'quarter-zip'], ['1/4 zip', 'quarter-zip'], ['button down', 'button-up'], ['button up', 'button-up'], ['sweats', 'sweatpants'], ['trousers', 'dress pants'], ['suit jacket', 'blazer'], ['backpack', 'bag'], ['hat', 'cap']];
  for (const k of Object.keys(SLOT).sort((a, b) => b.length - a.length)) if (t.includes(' ' + k + ' ') || t.includes(' ' + k + 's ')) return k;
  for (const [a, k] of alias) if (t.includes(a)) return k;
  return null;
}

// Pieces that match what someone says ("my navy hoodie", "grey joggers").
export async function find(store, text) {
  const words = String(text || '').toLowerCase().replace(/^(my|the|a|an)\s+/, '').split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const all = (await store.all(P)).filter((p) => !p.archived);
  const hay = (p) => `${p.name} ${p.kind} ${(p.colors || []).join(' ')} ${p.brand || ''}`.toLowerCase();
  const exact = all.filter((p) => p.name.toLowerCase() === words.join(' '));
  if (exact.length) return exact;
  return all.filter((p) => words.every((w) => hay(p).includes(w) || hay(p).includes(w.replace(/s$/, ''))))
    .sort((a, b) => (b.times_worn || 0) - (a.times_worn || 0)).slice(0, 5);
}
async function resolve(store, names) {
  const ids = [], missing = [];
  for (const n of names || []) { const hit = (await find(store, n))[0]; hit ? ids.push(hit.id) : missing.push(n); }
  return { ids, missing };
}

export async function wear(store, itemIds, day = todayKey(), context = {}) {
  if (await store.get(W, day)) await unwear(store, day);
  const pieces = await store.all(P); const upd = [];
  for (const p of pieces) if (itemIds.includes(p.id)) {
    const wears = p.wash_after > 0 ? (p.wears || 0) + 1 : 0;
    upd.push({ ...p, times_worn: (p.times_worn || 0) + 1, last_worn: !p.last_worn || p.last_worn < day ? day : p.last_worn, wears,
      state: p.wash_after > 0 && wears >= p.wash_after ? 'hamper' : p.state });
  }
  await store.putMany(P, upd);
  await store.put(W, { id: day, day, items: itemIds, context, at: Date.now() });
  return upd;
}
export async function unwear(store, day) {
  const w = await store.get(W, day); if (!w) return;
  await store.del(W, day);
  const rest = await store.all(W); const upd = [];
  for (const p of await store.all(P)) if (w.items.includes(p.id)) {
    const wears = Math.max(0, (p.wears || 0) - (p.wash_after > 0 ? 1 : 0));
    const last = rest.filter((x) => x.items.includes(p.id)).map((x) => x.day).sort().pop() || null;
    upd.push({ ...p, times_worn: Math.max(0, (p.times_worn || 0) - 1), wears, last_worn: last, state: p.state === 'hamper' && wears < p.wash_after ? 'clean' : p.state });
  }
  await store.putMany(P, upd);
}
export async function laundryDone(store, ids = null, day = todayKey()) {
  const upd = (await store.all(P)).filter((p) => ids ? ids.includes(p.id) : (p.state === 'hamper' || (p.wears || 0) > 0)).map((p) => ({ ...p, state: 'clean', wears: 0 }));
  await store.putMany(P, upd);
  const pr = (await store.get(PR, 'me')) || { id: 'me', prefs: {}, learned: {} };
  await store.put(PR, { ...pr, prefs: { ...(pr.prefs || {}), last_laundry: day } });
  return upd.length;
}
export async function toHamper(store, ids) {
  const upd = (await store.all(P)).filter((p) => ids.includes(p.id)).map((p) => ({ ...p, state: 'hamper' }));
  await store.putMany(P, upd); return upd.length;
}
export async function today(store) {
  const d = await store.get(D, todayKey());
  return d ? { ok: true, items: d.names, why: d.why || [], notes: d.notes || [] } : { ok: false, message: 'No outfit picked yet today. Open Fit Check to get one.' };
}

export async function apply(store, a) {
  const verb = a.type.split('.')[1]; const p = a.payload || {};
  const names = Array.isArray(p.items) ? p.items : [];
  const { ids, missing } = await resolve(store, names);
  const by = async (list) => (await store.all(P)).filter((x) => list.includes(x.id)).map((x) => x.name);
  switch (verb) {
    case 'today': return today(store);
    case 'find': return { ok: true, items: (await find(store, p.text || names.join(' '))).map((x) => ({ id: x.id, name: x.name, state: x.state })) };
    case 'wore': {
      let list = ids;
      if (!names.length) { const d = await store.get(D, todayKey()); if (!d) return { ok: false, message: 'No outfit picked today. Say which pieces you wore.' }; list = d.outfit; }
      if (!list.length) return { ok: false, missing };
      await wear(store, list, p.date || todayKey(), { said: a.said || null, source: a.source || 'jarvis' });
      return { ok: true, logged: await by(list), missing };
    }
    case 'laundry_done': return { ok: true, cleaned: await laundryDone(store, names.length ? ids : null), missing };
    case 'laundry':
      if ((p.state || 'clean') === 'clean') return { ok: true, cleaned: await laundryDone(store, names.length ? ids : null), missing };
      if (p.items === 'all') { const all = (await store.all(P)).filter((x) => x.wash_after > 0).map((x) => x.id); return { ok: true, moved: await toHamper(store, all) }; }
      return { ok: ids.length > 0, moved: await toHamper(store, ids), missing };
    case 'to_hamper': return { ok: ids.length > 0, moved: await by(ids), count: await toHamper(store, ids), missing };
    case 'add_item': {
      const kind = SLOT[p.kind] ? p.kind : guessKind(p.name) || 'tee';
      const slot = SLOT[kind];
      const rec = await store.put(P, { name: p.name || 'New piece', kind, slot, colors: Array.isArray(p.colors) ? p.colors : [], styles: [], pattern: 'solid',
        warmth: slot === 'layer' ? 3 : slot === 'mid' ? 3 : slot === 'bottom' ? 2 : 1, formality: 2, wash_after: WASH[slot], wears: 0, times_worn: 0,
        state: 'clean', needs_photo: true, notes: 'Added by voice. Add a photo in Fit Check.', created_at: Date.now() });
      return { ok: true, id: rec.id, name: rec.name, message: 'Added. Snap a photo of it in Fit Check when you can.' };
    }
  }
  throw new Error('Fit Check does not know ' + a.type);
}

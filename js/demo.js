// Demo closet (?demo): an in-memory store, so nothing touches the real closet.
import { KINDS } from './taxonomy.js';
import { hexOf } from './colors.js';
import { ymd, addDays, sod } from '../kit/time.js';

export function install(store) {
  const mem = new Map(); const subs = new Set();
  const key = (c, id) => c + '\u0000' + id;
  let n = 0; const id = () => 'd' + (++n);
  Object.assign(store, {
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    async all(col) { return [...mem.entries()].filter(([k]) => k.startsWith(col + '\u0000')).map(([, v]) => v); },
    async get(col, i) { return mem.get(key(col, i)) || null; },
    async put(col, o) { return (await this.putMany(col, [o]))[0]; },
    async putMany(col, list) { const out = list.map((o) => ({ ...o, id: o.id || id(), updated_at: Date.now() })); out.forEach((o) => mem.set(key(col, o.id), o)); subs.forEach((f) => f(new Set([col]), false)); return out; },
    async del(col, i) { mem.delete(key(col, i)); subs.forEach((f) => f(new Set([col]), false)); },
    async meta() { return null; }, async wipe() { mem.clear(); },
  });
  const today = sod(new Date());
  const day = (k) => ymd(addDays(today, k));
  const P = (name, kind, colors, styles = [], extra = {}) => {
    const k = KINDS[kind];
    mem.set(key('closet.pieces', 'p' + n), { id: 'p' + n++, name, kind, slot: k.slot, warmth: k.warmth, formality: k.formality, wash_after: k.wash, colors, hex: hexOf(colors[0]), styles, pattern: 'solid', state: 'clean', wears: 0, times_worn: 0, last_worn: null, created_at: Date.now() - n * 864e5, ...extra });
  };
  P('White Nike tee', 'tee', ['white'], ['clean'], { brand: 'Nike', times_worn: 9, last_worn: day(-6) });
  P('Black essentials tee', 'tee', ['black'], ['streetwear', 'clean'], { brand: 'Essentials', times_worn: 7, last_worn: day(-3) });
  P('Heather grey tee', 'tee', ['grey'], ['clean'], { times_worn: 4 });
  P('Navy polo', 'polo', ['navy'], ['preppy'], { brand: 'Polo Ralph Lauren', times_worn: 3, last_worn: day(-9) });
  P('Light blue oxford', 'button-up', ['sky blue'], ['classic', 'preppy'], { times_worn: 2 });
  P('White dress shirt', 'dress shirt', ['white'], ['classic'], { state: 'hamper', wears: 1, times_worn: 2, last_worn: day(-2) });
  P('Forest long sleeve', 'long sleeve', ['forest'], ['clean'], { times_worn: 1 });
  P('Grey hoodie', 'hoodie', ['grey'], ['streetwear'], { times_worn: 12, wears: 2, last_worn: day(-1) });
  P('Cream quarter-zip', 'quarter-zip', ['cream'], ['old money', 'preppy'], { favorite: true, times_worn: 5 });
  P('Navy crewneck', 'crewneck', ['navy'], ['clean'], { times_worn: 3 });
  P('Black puffer', 'puffer', ['black'], ['streetwear'], { brand: 'The North Face', times_worn: 6 });
  P('Denim jacket', 'denim jacket', ['denim'], ['vintage'], { times_worn: 2 });
  P('Navy blazer', 'blazer', ['navy'], ['classic'], { times_worn: 1 });
  P('Light wash jeans', 'jeans', ['light denim'], ['clean'], { times_worn: 8, wears: 2, last_worn: day(-1) });
  P('Black jeans', 'jeans', ['black'], ['streetwear'], { times_worn: 6 });
  P('Khaki chinos', 'chinos', ['khaki'], ['preppy', 'classic'], { times_worn: 4 });
  P('Charcoal dress pants', 'dress pants', ['charcoal'], ['classic'], { times_worn: 1 });
  P('Black joggers', 'joggers', ['black'], ['athletic'], { state: 'hamper', wears: 2, times_worn: 9 });
  P('Olive shorts', 'shorts', ['olive'], ['clean'], { times_worn: 3 });
  P('White Air Force 1s', 'sneakers', ['white'], ['streetwear', 'clean'], { brand: 'Nike', times_worn: 30 });
  P('Grey New Balance 990s', 'sneakers', ['grey'], ['clean'], { brand: 'New Balance', times_worn: 11 });
  P('Brown loafers', 'loafers', ['brown'], ['preppy', 'old money'], { times_worn: 2 });
  P('Black dress shoes', 'dress shoes', ['black'], ['classic'], { times_worn: 1 });
  P('Silver watch', 'watch', ['grey'], [], { times_worn: 14 });
  P('Black belt', 'belt', ['black'], []);
  P('Navy tie', 'tie', ['navy'], []);
  P('Black beanie', 'beanie', ['black'], []);
  P('Black backpack', 'bag', ['black'], []);
  mem.set(key('closet.profile', 'me'), { id: 'me', prefs: { styles: ['clean', 'streetwear'], shorts_above: 72, last_laundry: ymd(addDays(today, -12)) }, learned: { item: {}, pair: {}, style: { clean: 2, streetwear: 1.4 }, color: { black: 1, white: 1.2, navy: .6 } } });
  const at = (k, h, m = 0) => { const d = addDays(today, k); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const ev = (title, k, h, m, dur, extra = {}) => mem.set(key('docket.items', 'e' + n), { id: 'e' + n++, kind: 'event', title, start_at: at(k, h, m), end_at: new Date(+new Date(at(k, h, m)) + dur * 6e4).toISOString(), ...extra });
  ev('Legacy client call', 0, 14, 0, 45); ev('Karate', 0, 18, 0, 75, { dress: 'athletic' }); ev('DECA District competition', 3, 8, 0, 480);
}

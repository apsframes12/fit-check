// Docket's public contract. Any Hideaway app can import this (Jarvis does) to add things to
// Docket or read a day. Collections: 'docket.items', 'docket.categories'.
import { sod, addDays, ymd, fromYmd, atTime, expand } from './time.js';

export const DEFAULT_CATEGORIES = [
  { id: 'cat-school',   name: 'School',   color: '#6f8cff', icon: 'book',   sort: 10, keywords: ['class', 'homework', 'hw', 'essay', 'project', 'quiz', 'test', 'exam', 'ap', 'chem', 'chemistry', 'bio', 'biology', 'english', 'history', 'math', 'calc', 'calculus', 'physics', 'spanish', 'lab', 'worksheet', 'reading', 'study', 'period', 'school'] },
  { id: 'cat-karate',   name: 'Karate',   color: '#ff5a5f', icon: 'fist',   sort: 20, dress: 'athletic', keywords: ['karate', 'dojo', 'belt', 'sparring', 'kata', 'sensei', 'gi'] },
  { id: 'cat-tabla',    name: 'Tabla',    color: '#f5a524', icon: 'drum',   sort: 30, keywords: ['tabla', 'riyaz', 'guruji', 'music'] },
  { id: 'cat-deca',     name: 'DECA',     color: '#2dd4bf', icon: 'trophy', sort: 40, dress: 'business', keywords: ['deca', 'seor', 'districts', 'icdc', 'chapter', 'roleplay'] },
  { id: 'cat-clubs',    name: 'Clubs',    color: '#a78bfa', icon: 'people', sort: 50, keywords: ['club', 'nhs', 'debate', 'congress', 'congressional', 'council', 'photography', 'officer', 'meeting'] },
  { id: 'cat-work',     name: 'Work',     color: '#c8ff3d', icon: 'brief',  sort: 60, dress: 'smart', keywords: ['legacy', 'athlete', 'malloy', 'portal', 'client', 'nil', 'agency', 'recruit', 'work'] },
  { id: 'cat-family',   name: 'Family',   color: '#f472b6', icon: 'home',   sort: 70, keywords: ['mom', 'dad', 'brother', 'family', 'dinner', 'temple', 'birthday', 'grandma', 'grandpa', 'aunt', 'uncle', 'cousin'] },
  { id: 'cat-fitness',  name: 'Fitness',  color: '#fb923c', icon: 'bolt',   sort: 80, dress: 'athletic', keywords: ['gym', 'workout', 'lift', 'run', 'training', 'soccer', 'practice'] },
  { id: 'cat-personal', name: 'Personal', color: '#94a3b8', icon: 'dot',    sort: 90, keywords: [] },
];

export async function categories(store) {
  let cats = await store.all('docket.categories');
  const have = new Set((await store.all('docket.categories', { withDeleted: true })).map((c) => c.id));
  const missing = DEFAULT_CATEGORIES.filter((c) => !have.has(c.id));
  if (missing.length && !(await store.meta('docket.seeded'))) {
    await store.putMany('docket.categories', missing);
    await store.meta('docket.seeded', true);
    cats = await store.all('docket.categories');
  }
  return cats.sort((a, b) => (a.sort ?? 100) - (b.sort ?? 100));
}

export function guessCategory(text, cats, name) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  if (name) { const c = cats.find((x) => x.name.toLowerCase() === String(name).toLowerCase()); if (c) return c.id; }
  let best = null, at = Infinity;
  for (const c of cats) {
    if (c.archived) continue;
    for (const k of c.keywords || []) {
      const m = t.match(new RegExp(`[^a-z0-9]${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^a-z0-9]`));
      if (m && m.index < at) { at = m.index; best = c.id; }
    }
  }
  return best || (cats.find((c) => c.id === 'cat-personal') || cats[cats.length - 1] || {}).id || null;
}

const DEFAULT_REMIND = { test: [4320, 1440], assignment: [1440, 180], event: [30], reminder: [0], task: [] };

// Find by id or by words in the title: upcoming first, then nearest.
async function find(store, p) {
  const items = (await store.all('docket.items')).filter((i) => i.kind !== 'note' || p.notes);
  if (p.id) return items.find((i) => i.id === p.id) || null;
  if (!p.match) return null;
  const m = String(p.match).toLowerCase();
  const now = Date.now();
  const hits = items.filter((i) => i.title.toLowerCase().includes(m));
  hits.sort((a, b) => {
    const da = a.start_at ? new Date(a.start_at) - now : 9e15, db = b.start_at ? new Date(b.start_at) - now : 9e15;
    return ((da < 0) - (db < 0)) || (Math.abs(da) - Math.abs(db));
  });
  return hits[0] || null;
}

export async function apply(store, a) {
  const t = a.type, p = a.payload || {};
  const cats = await categories(store);
  if (['docket.add_item', 'docket.add_task', 'docket.add_test', 'docket.add_event', 'docket.add_reminder', 'docket.add_assignment'].includes(t)) {
    if (!p.title) throw new Error('A title is needed');
    if (p.id) { const had = (await store.all('docket.items', { withDeleted: true })).find((i) => i.id === String(p.id).slice(0, 80)); if (had) return { id: had.id, title: had.title, kind: had.kind, start_at: had.start_at, existed: true }; }
    const kind = p.kind || { 'docket.add_task': 'task', 'docket.add_test': 'test', 'docket.add_reminder': 'reminder', 'docket.add_assignment': 'assignment' }[t] || 'event';
    let start = p.start_at ? new Date(p.start_at) : null, end = p.end_at ? new Date(p.end_at) : null;
    if (!start && p.date) start = atTime(fromYmd(p.date), p.time || ((kind === 'test' || kind === 'assignment') ? '08:00' : '00:00'));
    if (!end && p.date && p.end_time) end = atTime(fromYmd(p.date), p.end_time);
    const allDay = p.all_day ?? (!!p.date && !p.time && !p.start_at && !['test', 'assignment'].includes(kind));
    const it = await store.put('docket.items', {
      ...(p.id ? { id: String(p.id).slice(0, 80) } : {}), kind, title: String(p.title).slice(0, 300), notes: p.notes || '',
      category_id: guessCategory([p.title, p.course, p.notes].join(' '), cats, p.category),
      start_at: start ? start.toISOString() : null, end_at: end ? end.toISOString() : null, all_day: allDay,
      done: false, priority: p.priority ?? (kind === 'test' ? 2 : 0), location: p.location || '', url: p.url || '',
      course: p.course || '', dress: p.dress || null, remind: p.remind || DEFAULT_REMIND[kind] || [],
      recur: p.recur || null, recur_skip: [], recur_done: [], checklist: [], source: ['jarvis', 'claude'].includes(a.source) ? a.source : (p.source || 'manual'),
      created_at: Date.now(),
    });
    return { id: it.id, title: it.title, kind: it.kind, start_at: it.start_at };
  }
  if (t === 'docket.add_note') {
    const it = p.match || p.id ? await find(store, p) : null;
    if (!it) {
      const n = await store.put('docket.items', { kind: 'note', title: p.title || String(p.note || '').slice(0, 60), notes: p.note || '', category_id: guessCategory(p.note, cats), start_at: null, created_at: Date.now(), source: ['jarvis', 'claude'].includes(a.source) ? a.source : 'manual', remind: [], checklist: [] });
      return { id: n.id, title: n.title };
    }
    it.notes = [it.notes, p.note].filter(Boolean).join('\n');
    await store.put('docket.items', it);
    return { id: it.id, title: it.title };
  }
  if (t === 'docket.complete' || t === 'docket.move' || t === 'docket.delete') {
    const it = await find(store, p);
    if (!it) throw new Error('No matching item in Docket');
    if (t === 'docket.delete') { await store.del('docket.items', it.id); return { id: it.id, title: it.title, deleted: true }; }
    if (t === 'docket.complete') {
      if (it.recur) it.recur_done = [...new Set([...(it.recur_done || []), p.date || ymd(new Date())])];
      else { it.done = true; it.done_at = Date.now(); }
    } else {
      const old = it.start_at ? new Date(it.start_at) : null;
      const s = p.start_at ? new Date(p.start_at) : atTime(fromYmd(p.date), p.time || (old ? `${old.getHours()}:${old.getMinutes()}` : '09:00'));
      if (it.end_at && old) it.end_at = new Date(+s + (new Date(it.end_at) - old)).toISOString();
      it.start_at = s.toISOString();
    }
    await store.put('docket.items', it);
    return { id: it.id, title: it.title, done: !!it.done, start_at: it.start_at };
  }
  if (t === 'docket.day') return day(store, p.date);
  throw new Error('Docket does not know ' + t);
}

// One day of Docket, for Fit Check, Jarvis and the morning view.
// -> { date:'YYYY-MM-DD', items:[{ id, kind, title, all_day, start:'HH:MM'|null, end, category, color, dress, location, course, done, notes }] }
export async function day(store, date) {
  const d = date ? fromYmd(date) : sod(new Date());
  const cats = await categories(store);
  const byId = Object.fromEntries(cats.map((c) => [c.id, c]));
  const hh = (x) => x ? `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}` : null;
  const occs = expand(await store.all('docket.items'), d, addDays(d, 1));
  return {
    date: ymd(d),
    items: occs.map((o) => {
      const c = byId[o.it.category_id] || {};
      return { id: o.it.id, kind: o.it.kind, title: o.it.title, all_day: !!o.it.all_day, start: o.it.all_day ? null : hh(o.start), end: o.it.all_day ? null : hh(o.end),
        category: c.name || null, color: c.color || null, dress: o.it.dress || c.dress || null, location: o.it.location || '', course: o.it.course || '', done: o.done, notes: (o.it.notes || '').slice(0, 280) };
    }),
  };
}

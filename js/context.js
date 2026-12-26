// Fit Check — turn today's schedule into a dress code.
// Each activity type: f = [lowest, highest] formality the outfit should land in,
// change: true when it's something you change into (karate gi, gym) so it only
// adds a packing note unless it's the whole day.

export const ACTIVITIES = {
  school:   { label: 'School',        f: [2, 3], icon: 'book' },
  work:     { label: 'Legacy work',   f: [3, 4], icon: 'brief' },
  meeting:  { label: 'Meeting',       f: [3, 4], icon: 'brief' },
  deca:     { label: 'DECA',          f: [3, 4], icon: 'brief' },
  compete:  { label: 'Competition',   f: [5, 5], icon: 'tie', note: 'Business formal: suit, tie and dress shoes' },
  interview:{ label: 'Interview',     f: [4, 5], icon: 'tie' },
  karate:   { label: 'Karate',        f: [1, 2], icon: 'karate', change: true, note: 'Pack your gi and belt' },
  gym:      { label: 'Workout',       f: [1, 1], icon: 'gym', change: true, note: 'Pack gym clothes and a water bottle' },
  practice: { label: 'Practice',      f: [1, 1], icon: 'gym', change: true, note: 'Pack practice gear' },
  tabla:    { label: 'Tabla',         f: [2, 3], icon: 'music', note: 'Wear something easy to sit cross-legged in' },
  game:     { label: 'Game',          f: [2, 2], icon: 'ball' },
  shoot:    { label: 'Photo shoot',   f: [2, 3], icon: 'camera', note: 'Comfortable shoes, you\'ll be moving' },
  family:   { label: 'Family',        f: [3, 4], icon: 'home' },
  temple:   { label: 'Temple',        f: [3, 4], icon: 'home' },
  dinner:   { label: 'Dinner out',    f: [3, 4], icon: 'dinner' },
  party:    { label: 'Party',         f: [2, 3], icon: 'party' },
  formal:   { label: 'Formal event',  f: [5, 5], icon: 'tie' },
  chill:    { label: 'Chill day',     f: [1, 2], icon: 'sofa' },
  travel:   { label: 'Travel',        f: [2, 2], icon: 'plane', note: 'Layers you can take off on the plane' },
  // from a Docket "dress" setting
  'dress:casual':   { label: 'Casual',          f: [2, 2], icon: 'shirt' },
  'dress:smart':    { label: 'Smart casual',    f: [3, 3], icon: 'shirt' },
  'dress:business': { label: 'Business casual', f: [4, 4], icon: 'brief' },
  'dress:formal':   { label: 'Formal',          f: [5, 5], icon: 'tie', note: 'Suit, tie and dress shoes' },
  'dress:athletic': { label: 'Athletic',        f: [1, 1], icon: 'gym', change: true, note: 'Pack athletic clothes' },
  'dress:uniform':  { label: 'Uniform',         f: [2, 3], icon: 'shirt', note: 'Wear or pack your uniform' },
};
const DRESS = ['casual', 'smart', 'business', 'formal', 'athletic', 'uniform'];

const RULES = [
  [/\b(deca (state|district|icdc|area|comp|competition)|icdc|districts?|state comp|competition|tournament|congress(ional)? debate)\b/i, 'compete'],
  [/\binterview\b/i, 'interview'],
  [/\b(gala|wedding|banquet|formal|prom|homecoming dance|hoco)\b/i, 'formal'],
  [/\bdeca\b/i, 'deca'],
  [/\b(karate|dojo|sparring|kata)\b/i, 'karate'],
  [/\b(gym|lift|workout|work out|run|training|conditioning)\b/i, 'gym'],
  [/\b(practice|scrimmage)\b/i, 'practice'],
  [/\btabla\b/i, 'tabla'],
  [/\b(legacy|athletex|client|agency|recruit|malloy|portal)\b/i, 'work'],
  [/\b(meeting|call|zoom|pitch)\b/i, 'meeting'],
  [/\b(game|match|tailgate)\b/i, 'game'],
  [/\b(shoot|photos?|filming|film)\b/i, 'shoot'],
  [/\b(temple|mandir|puja|pooja|church|diwali)\b/i, 'temple'],
  [/\b(dinner|restaurant|brunch)\b/i, 'dinner'],
  [/\b(party|hangout|birthday)\b/i, 'party'],
  [/\b(flight|airport|road trip|travel)\b/i, 'travel'],
  [/\b(family|grandparents?|cousins?|aunt|uncle)\b/i, 'family'],
  [/\b(school|class|test|quiz|exam|period|richland|club|tutoring)\b/i, 'school'],
];

// Docket items carry an optional dress hint: set on the item itself (wins), or from its category (used
// only when the title doesn't already say what it is).
export function classify(ev) {
  if (ev.activity && ACTIVITIES[ev.activity]) return ev.activity;
  const text = [ev.title, ev.category, ev.calendar, ev.tags && ev.tags.join(' ')].filter(Boolean).join(' ');
  let kw = null; for (const [re, a] of RULES) if (re.test(text)) { kw = a; break; }
  const di = DRESS.includes(ev.dress_item) ? ev.dress_item : null;
  if (di && !(kw && di === 'athletic' && ACTIVITIES[kw].change)) return 'dress:' + di;
  if (kw) return kw;
  const d = ev.dress_item || ev.dress;
  if (d && DRESS.includes(d)) return 'dress:' + d;
  return null;
}

// events: [{ title, start, end, activity? }] (start/end Date or ISO)
// day: Date. Returns { activities, fmin, fmax, notes, window:[startHour,endHour], allChange }
export function dressCode(events, day, overrides) {
  const dow = day.getDay(), weekend = dow === 0 || dow === 6;
  let list = (overrides && overrides.length) ? overrides.map(a => ({ activity: a, title: ACTIVITIES[a]?.label }))
    : events.map(e => ({ ...e, activity: classify(e) })).filter(e => e.activity);
  const fromCalendar = !(overrides && overrides.length);
  if (!list.length) list = weekend || isBreak(day) ? [{ activity: 'chill', title: 'Nothing on the calendar' }] : [{ activity: 'school', title: 'School day', assumed: true }];
  const acts = list.map(e => e.activity);
  const main = list.filter(e => !ACTIVITIES[e.activity].change);
  const anchor = main.length ? main : list;
  let fmin = Math.max(...anchor.map(e => ACTIVITIES[e.activity].f[0]));
  let fmax = Math.max(...anchor.map(e => ACTIVITIES[e.activity].f[1]));
  if (fmin > fmax) fmin = fmax;
  const notes = [];
  for (const a of new Set(acts)) { const n = ACTIVITIES[a].note; if (n && (ACTIVITIES[a].change ? main.length : true)) notes.push(n); }
  if (main.length && list.length > main.length) {
    // something sporty later: don't wear the dressiest shoes
  }
  // hours out of the house, for the weather window
  const times = list.filter(e => e.start).map(e => [new Date(e.start), new Date(e.end || e.start)]);
  let window = weekend ? [10, 20] : [7, 17];
  if (times.length) {
    const s = Math.min(...times.map(t => t[0].getHours())), e = Math.max(...times.map(t => t[1].getHours() + (t[1].getMinutes() ? 1 : 0)));
    window = [Math.min(window[0], Math.max(6, s - 1)), Math.max(e, weekend ? s + 3 : window[1])];
  }
  return { list, activities: [...new Set(acts)], fmin, fmax, notes, window, fromCalendar, allChange: !main.length };
}

// Rough school-break check for Prosper ISD style calendars: late Dec to ~Jan 5, and summer.
export function isBreak(d) {
  const m = d.getMonth(), day = d.getDate();
  return (m === 11 && day >= 20) || (m === 0 && day <= 5) || m === 6 || (m === 5 && day >= 1) || (m === 7 && day < 12);
}

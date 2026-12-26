// Fit Check — the stylist. Builds full outfits from clean clothes for the day's
// weather and dress code, scored on fit-for-the-day, colour, style, what you've
// liked before, and what you've worn lately.
import { KINDS, STYLE_CLASH } from './taxonomy.js';
import { harmony, NEUTRALS } from './colors.js';
import { ACTIVITIES } from './context.js';

const DAY = 864e5;
const daysSince = (d, now) => d ? Math.floor((now - new Date(d)) / DAY) : 999;

// How much warmth the outfit should add, from the coldest "feels like" while out.
export function warmthNeed(w, prefs) {
  const lo = w.feelsLo, hi = w.feelsHi;
  const runsCold = (prefs.runs || 0); // -1 runs hot, +1 runs cold
  const t = lo + runsCold * -4;
  let need; // total warmth points beyond the base top
  if (t >= 75) need = 0; else if (t >= 66) need = 0.5; else if (t >= 58) need = 2; else if (t >= 48) need = 3; else if (t >= 38) need = 5; else if (t >= 28) need = 7; else need = 8;
  const shorts = hi >= (prefs.shorts_above ?? 72) && lo >= (prefs.shorts_above ?? 72) - 14;
  const swing = hi - lo >= 18; // cold morning, warm afternoon: a layer you can take off
  return { need, shorts, swing, hot: hi >= 86, rain: w.rain >= 45, cold: t < 42, freezing: t < 32, sunny: w.sunny };
}

function fits(item, code) {
  const f = item.formality;
  return f >= code.fmin - 1 && f <= code.fmax + 1;
}
function fitScore(item, code) {
  const f = item.formality;
  if (f < code.fmin) return -1.6 * (code.fmin - f);
  if (f > code.fmax) return -0.9 * (f - code.fmax);
  return 0.6;
}

export function eligible(items, code, wn, now) {
  const by = { top: [], mid: [], layer: [], bottom: [], shoes: [], accessory: [] };
  for (const it of items) {
    if (it.archived || it.state === 'hamper' || it.state === 'away' || !by[it.slot]) continue;
    if (it.slot !== 'accessory' && !fits(it, code)) continue;
    if (it.slot === 'bottom') {
      const short = /shorts/.test(it.kind);
      if (short && (!wn.shorts || code.fmin >= 4)) continue;
    }
    if (it.slot === 'top' && it.kind === 'tank' && code.fmin >= 2) continue;
    if (it.slot === 'shoes' && it.kind === 'slides' && code.fmin >= 2) continue;
    by[it.slot].push(it);
  }
  return by;
}

function itemScore(it, ctx) {
  const { code, wn, prefs, learned, now, recent } = ctx;
  // a coat comes off indoors, so its dressiness matters less on a cold day
  let s = fitScore(it, code) * (it.slot === 'layer' && it.kind !== 'blazer' && wn.need >= 3 ? 0.3 : 1);
  if (it.slot === 'layer' && it.warmth >= 4 && wn.need >= 5) s += 0.6;
  // learned taste
  s += 0.9 * Math.tanh((learned.item?.[it.id] || 0) / 3);
  for (const st of it.styles || []) s += 0.25 * Math.tanh((learned.style?.[st] || 0) / 4) + (prefs.styles?.includes(st) ? 0.35 : 0);
  for (const c of it.colors || []) { if (prefs.colors_love?.includes(c)) s += 0.35; if (prefs.colors_avoid?.includes(c)) s -= 0.9; }
  if (it.favorite) s += 0.5;
  // freshness: wore it a day or two ago
  const d = daysSince(it.last_worn, now);
  const restDays = it.slot === 'shoes' || it.slot === 'accessory' ? 0 : it.slot === 'bottom' ? 1 : it.slot === 'top' ? 5 : 2;
  if (d < restDays) s -= (it.slot === 'top' ? 1.4 : 0.7) * (restDays - d) / restDays;
  // rotate things you haven't touched in a while (but never worn = unknown, small nudge)
  if (d >= 14 && d < 999) s += 0.25;
  // weather extras
  if (wn.rain && it.kind === 'rain jacket') s += 1.2;
  if (wn.rain && /suede/i.test(it.notes || '')) s -= 1;
  if (it.slot === 'bottom' && /shorts/.test(it.kind) && wn.shorts) s += 0.6 + (prefs.likes_shorts ? 0.4 : 0);
  if (ctx.today?.has(it.id)) s -= 3; // already in a shown outfit this session: keep options different
  return s;
}

function pairScore(a, b, learned) {
  const k = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
  return 0.6 * Math.tanh((learned.pair?.[k] || 0) / 2);
}

function styleCoherence(items) {
  const st = items.filter(i => i.slot !== 'accessory').map(i => i.styles || []);
  let s = 0;
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    if (st[i].some(x => st[j].includes(x))) s += 0.15;
    for (const [x, y] of STYLE_CLASH) if ((st[i].includes(x) && st[j].includes(y)) || (st[i].includes(y) && st[j].includes(x))) s -= 0.6;
  }
  return s;
}

// Warmth from the layers vs what the day needs
function warmthScore(outfit, wn) {
  const extra = outfit.filter(i => i.slot === 'mid' || i.slot === 'layer').reduce((a, i) => a + i.warmth, 0)
    + Math.max(0, (outfit.find(i => i.slot === 'top')?.warmth || 1) - 1) + Math.max(0, (outfit.find(i => i.slot === 'bottom')?.warmth || 2) - 2) * 0.5;
  const gap = extra - wn.need;
  const bot = outfit.find(i => i.slot === 'bottom');
  const hot = wn.hot && bot && bot.warmth >= 3 ? -0.7 : 0;
  if (gap < 0) return 0.9 * gap + hot; // too cold is worse
  return -0.45 * Math.max(0, gap - (wn.swing ? 2 : 1)) + hot;
}

function rulesScore(o, code, prefs) {
  let s = 0; const top = o.find(i => i.slot === 'top'), bot = o.find(i => i.slot === 'bottom'), sh = o.find(i => i.slot === 'shoes'), lay = o.find(i => i.slot === 'layer'), mid = o.find(i => i.slot === 'mid');
  if (code.fmin >= 5) { if (!lay || lay.kind !== 'blazer') s -= 2; if (sh && sh.formality < 4) s -= 2; if (bot && bot.kind !== 'dress pants') s -= 1.5; if (top && top.formality < 4) s -= 1.5; }
  if (lay?.kind === 'blazer' && bot && bot.formality <= 2 && !(bot.kind === 'jeans' && code.fmax >= 3)) s -= 1.2;
  if (sh?.kind === 'dress shoes' && bot && bot.formality <= 2) s -= 1.5;
  if (bot && /shorts|sweatpants/.test(bot.kind) && (mid?.kind === 'sweater' || top?.kind === 'button-up' && code.fmin >= 3)) s -= 0.8;
  if (sh?.kind === 'running shoes' && code.fmin >= 3) s -= 1;
  if (mid && lay && mid.kind === 'hoodie' && lay.kind === 'coat') s -= 0.4;
  if (lay?.kind === 'blazer' && mid && !['sweater', 'cardigan'].includes(mid.kind)) s -= 2.2;
  if (lay?.kind === 'blazer' && code.fmin < 4) s -= 0.8;
  if (top?.kind === 'polo' && mid?.kind === 'hoodie') s -= 0.6;
  // dark shoes with dark pants for formal: brown shoes + black pants
  if (code.fmin >= 4 && sh && bot && sh.colors?.[0] === 'brown' && bot.colors?.[0] === 'black') s -= 0.8;
  for (const r of prefs.never || []) { // [colorOrKindA, colorOrKindB]
    const hit = x => o.some(i => i.kind === x || i.colors?.[0] === x || i.id === x);
    if (hit(r[0]) && hit(r[1])) s -= 2.5;
  }
  return s;
}

function repeatPenalty(o, ctx) {
  const ids = o.filter(i => i.slot !== 'accessory' && i.slot !== 'shoes').map(i => i.id).sort().join(',');
  let s = 0;
  for (const h of ctx.recent) {
    const d = daysSince(h.worn_on, ctx.now);
    const hid = (h.item_ids || []).filter(id => ctx.byId[id] && !['accessory', 'shoes'].includes(ctx.byId[id].slot)).sort().join(',');
    if (hid === ids && d < (ctx.prefs.repeat_days || 14)) s -= 3 * (1 - d / (ctx.prefs.repeat_days || 14));
    // same top + bottom pair recently
    const t = o.find(i => i.slot === 'top')?.id, b = o.find(i => i.slot === 'bottom')?.id;
    if (t && b && h.item_ids?.includes(t) && h.item_ids?.includes(b) && d < 7) s -= 0.8;
  }
  return s;
}

function pickAccessories(o, by, ctx) {
  const { code, wn } = ctx; const out = []; const used = new Set();
  const add = k => { const c = by.accessory.filter(a => a.kind === k && !used.has(a.acc)).sort((a, b) => ctx.iscore(b) - ctx.iscore(a))[0]; if (c) { out.push(c); used.add(KINDS[k].acc); } };
  if (wn.cold) add('beanie');
  if (code.fmin >= 5) add('tie');
  const bot = o.find(i => i.slot === 'bottom');
  if (bot && /jeans|chinos|dress pants/.test(bot.kind) && code.fmin >= 3) add('belt');
  if (code.fmin >= 3) add('watch');
  if (!wn.cold && wn.sunny && code.fmax <= 3 && !used.has('head')) { if (ctx.prefs.likes_caps) add('cap'); add('sunglasses'); }
  if (code.activities?.includes('school') || code.activities?.includes('karate') || code.activities?.includes('gym')) add('bag');
  if (code.fmax <= 3 && !used.has('wrist')) add('watch');
  if (code.fmax <= 3 && ctx.prefs.likes_chains) add('chain');
  return out.slice(0, 3);
}

function score(o, ctx) {
  let s = 0;
  for (const it of o) s += ctx.iscore(it);
  for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) s += pairScore(o[i], o[j], ctx.learned);
  const h = harmony(o); s += 1.3 * h.score;
  s += styleCoherence(o) + warmthScore(o, ctx.wn) + rulesScore(o, ctx.code, ctx.prefs) + repeatPenalty(o, ctx);
  return s;
}

// Main entry. items: closet items; returns { outfits:[{items, score, why}], missing:[slots], wn }
export function buildOutfits({ items, weather, code, prefs = {}, learned = {}, history = [], now = new Date(), count = 3, exclude = [] }) {
  const wn = warmthNeed(weather, prefs);
  const by = eligible(items, code, wn, now);
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  const recent = history.filter(h => daysSince(h.worn_on, now) < 30);
  const ctx = { code, wn, prefs, learned, now, recent, byId, today: new Set(exclude) };
  const cache = new Map(); ctx.iscore = it => { if (!cache.has(it.id)) cache.set(it.id, itemScore(it, ctx)); return cache.get(it.id); };
  const missing = ['top', 'bottom', 'shoes'].filter(s => !by[s].length);
  if (missing.length) return { outfits: [], missing, wn, by };

  const top = n => arr => arr.slice().sort((a, b) => ctx.iscore(b) - ctx.iscore(a)).slice(0, n);
  const tops = top(14)(by.top), bots = top(10)(by.bottom), shoes = top(6)(by.shoes);
  const mids = [null, ...top(6)(by.mid)], lays = [null, ...top(6)(by.layer)];
  const needLayer = wn.need > 0 || code.fmin >= 5;
  const cands = [];
  for (const t of tops) for (const b of bots) for (const sh of shoes) {
    const base = [t, b, sh];
    let best = null, bs = -1e9;
    for (const m of mids) for (const l of lays) {
      if (!needLayer && (m || l)) { if (!(wn.swing && !m && l && l.warmth <= 2) && !(prefs.layers_anyway && (m || l))) continue; }
      if (wn.need <= 0.5 && m && l) continue;
      const o = [l, m, ...base].filter(Boolean);
      const sc = score(o, ctx);
      if (sc > bs) { bs = sc; best = o; }
    }
    cands.push({ items: best, score: bs });
  }
  cands.sort((a, b) => b.score - a.score);
  // diverse top picks: no shared top, at most one shared bottom
  const outfits = [];
  for (const c of cands) {
    if (outfits.length >= count) break;
    if (outfits.length && c.score < outfits[0].score - 4.5) break;
    const t = c.items.find(i => i.slot === 'top').id, b = c.items.find(i => i.slot === 'bottom').id;
    if (outfits.some(o => o.items.find(i => i.slot === 'top').id === t)) continue;
    if (outfits.filter(o => o.items.find(i => i.slot === 'bottom').id === b).length >= 1 && by.bottom.length > 2) continue;
    const acc = pickAccessories(c.items, by, ctx);
    const full = [...c.items, ...acc];
    outfits.push({ items: full, score: c.score, why: explain(full, ctx, weather) });
  }
  return { outfits, missing: [], wn, by, ctx };
}

// Ranked alternatives for one slot, with the rest of the outfit held still.
export function alternatives(outfit, slot, { items, weather, code, prefs = {}, learned = {}, history = [], now = new Date() }) {
  const wn = warmthNeed(weather, prefs);
  const by = eligible(items, code, wn, now);
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  const ctx = { code, wn, prefs, learned, now, recent: history.filter(h => daysSince(h.worn_on, now) < 30), byId };
  const cache = new Map(); ctx.iscore = it => { if (!cache.has(it.id)) cache.set(it.id, itemScore(it, ctx)); return cache.get(it.id); };
  const rest = outfit.filter(i => i.slot !== slot && i.slot !== 'accessory');
  const opts = (by[slot] || []).map(it => ({ it, s: score([...rest, it], ctx) }));
  if (slot === 'mid' || slot === 'layer') opts.push({ it: null, s: score(rest, ctx) });
  return opts.sort((a, b) => b.s - a.s).map(o => o.it);
}

export function explain(o, ctx, w) {
  const bits = [];
  const { wn, code } = ctx;
  const lay = o.find(i => i.slot === 'layer'), mid = o.find(i => i.slot === 'mid'), bot = o.find(i => i.slot === 'bottom');
  const t = `${Math.round(w.feelsLo)}°`;
  const layerW = o.filter(i => i.slot === 'mid' || i.slot === 'layer').reduce((a, i) => a + i.warmth, 0);
  const ln = x => (KINDS[x.kind]?.label || 'layer').toLowerCase();
  if (wn.need >= 2 && layerW < wn.need - 1.5) bits.push(`Feels like ${t} at the coldest, so grab a coat on the way out`);
  else if (wn.need >= 5) bits.push(`Feels like ${t} at the coldest, so you're layered up`);
  else if (wn.need >= 2) bits.push(`Feels like ${t} while you're out, so the ${ln(mid || lay || o[0])} keeps you warm`);
  else if (wn.swing && (mid || lay)) bits.push(`Cool start, warm afternoon: the ${ln(lay || mid)} comes off later`);
  else if (bot && /shorts/.test(bot.kind)) bits.push(`${Math.round(w.feelsHi)}° today, shorts weather`);
  else if (wn.hot) bits.push(`${Math.round(w.feelsHi)}° today, keep it light`);
  if (wn.rain) bits.push(lay?.kind === 'rain jacket' ? 'Rain likely, rain jacket on' : 'Rain likely, bring an umbrella');
  const acts = code.list.filter(e => !e.assumed && !ACTIVITIES[e.activity]?.change).map(e => e.title).slice(0, 2);
  if (code.fmin >= 5) bits.push('Dressed formal for ' + (acts[0] || 'today'));
  else if (code.fmin >= 3 && acts.length) bits.push(`Sharp enough for ${acts.join(' and ')}`);
  const main = o.filter(i => i.slot !== 'accessory' && i.slot !== 'shoes');
  const pop = main.find(i => i.colors?.[0] && !NEUTRALS.has(i.colors[0]));
  if (pop && harmony(o).score >= 1) bits.push(`The ${pop.colors[0]} ${(KINDS[pop.kind]?.label || 'piece').toLowerCase()} is the one pop of color`);
  else if (!pop && main.length >= 3 && new Set(main.map(i => i.colors?.[0])).size >= 2) bits.push('All neutrals, so nothing fights');
  return bits.slice(0, 3);
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

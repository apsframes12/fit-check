// Fit Check — app shell and the Today screen.
import { HIDEAWAY, store, sync, google, unlock, lockNow, drainInbox, setting, toast, switcherHTML } from '../kit/hideaway.js';
import { ymd, sod, addDays, fmtTime, WDL, MO } from '../kit/time.js';
import { apply as closetApply } from '../kit/closet-actions.js';
import { inbox } from '../kit/inbox.js';
import * as D from './data.js';
import { KINDS, SLOT_LABEL } from './taxonomy.js';
import { dressCode, ACTIVITIES } from './context.js';
import { buildOutfits, alternatives } from './engine.js';
import { I, esc, sheet, closeSheet, $, $$, silhouette, SIL_DEFS, cap } from './ui.js';

export const S = { pieces: [], prefs: {}, learned: {}, history: [], wx: null, events: [], code: null, outfits: [], idx: 0, worn: null, tab: 'today', demo: /[?&]demo/.test(location.search) };
const app = () => $('#app');

// ---------- boot ----------
async function boot() {
  document.body.insertAdjacentHTML('afterbegin', SIL_DEFS);
  if (S.demo) { (await import('./demo.js')).install(store); }
  else {
    const back = await google.handleRedirect().catch(() => null);
    await unlock({ title: 'Fit Check', icon: 'icons/icon-192.png', onReset: () => store.wipe() });
    if (back && back.ok) toast('Google Drive connected');
    if (google.renewIfNeeded('drive')) return;
    sync.auto(['closet', 'docket']);
    sync.onState((st) => { renderSync(st); if (st.status === 'idle') D.backupPhotos().catch(() => {}); });
    drainInbox('closet', closetApply).catch(() => {});
    inbox.onState((st) => { if (st.status === 'idle' && st.last && st.last.length) { toast('From Claude: ' + st.last[st.last.length - 1], 3600); st.last = []; refresh(); } });
    inbox.auto();
    D.syncLaundry().then((n) => n && toast(`Laundry logged: ${n} piece${n > 1 ? 's' : ''} back in the closet`)).catch(() => {});
  }
  shell();
  store.on((cols, remote) => {
    if (remote && cols.has('docket.items') && !S.demo) D.syncLaundry().catch(() => {});
    if ([...cols].some((c) => c.startsWith('closet.') || c.startsWith('docket.'))) refresh({ keep: true });
  });
  addEventListener('hashchange', () => go(location.hash.slice(1) || 'today', false));
  await refresh();
  go(location.hash.slice(1) || 'today', false);
  if ('serviceWorker' in navigator && !S.demo) navigator.serviceWorker.register('sw.js').catch(() => {});
}

const TABS = [['today', 'Today', I.today], ['closet', 'Closet', I.closet], ['laundry', 'Laundry', I.laundry], ['style', 'Style', I.style]];
function shell() {
  document.body.insertAdjacentHTML('beforeend', `
  <div class="frame">
    <aside class="side">
      <div class="brand"><img src="icons/icon-192.png" alt=""><div><b>Fit Check</b><small>The Hideaway</small></div></div>
      <nav class="nav">${TABS.map(([id, l, ic]) => `<a href="#${id}" data-tab="${id}">${ic}<span>${l}</span></a>`).join('')}</nav>
      <button class="btn primary add-side" data-add>${I.plus}Add clothes</button>
      <div class="side-foot"><span class="sync" data-sync></span><button class="icon-btn" data-menu title="Menu">${I.grid}</button></div>
    </aside>
    <header class="topbar">
      <div class="brand"><img src="icons/icon-192.png" alt=""><b>Fit Check</b></div>
      <div class="tb-r"><span class="sync" data-sync></span><button class="icon-btn" data-menu title="Menu">${I.grid}</button></div>
    </header>
    <main id="app"></main>
    <nav class="tabbar">${TABS.slice(0, 2).map(([id, l, ic]) => `<a href="#${id}" data-tab="${id}">${ic}<span>${l}</span></a>`).join('')}
      <button class="fab" data-add aria-label="Add clothes">${I.plus}</button>
      ${TABS.slice(2).map(([id, l, ic]) => `<a href="#${id}" data-tab="${id}">${ic}<span>${l}</span></a>`).join('')}</nav>
  </div>`);
  $$('[data-add]').forEach((b) => b.onclick = () => import('./add-ui.js').then((m) => m.openAdd()));
  $$('[data-menu]').forEach((b) => b.onclick = menu);
  if (S.demo) $('main').insertAdjacentHTML('beforebegin', `<div class="demo-flag">Demo closet. Nothing here is saved. <a href="./">Open my closet</a></div>`);
}
function renderSync(st) {
  const t = { off: '', syncing: 'Syncing', idle: 'Backed up', offline: 'Offline', 'needs-auth': 'Reconnect Drive', error: 'Backup paused' }[st.status] || '';
  $$('[data-sync]').forEach((e) => { e.textContent = t; e.className = 'sync s-' + st.status; e.onclick = st.status === 'needs-auth' ? () => google.connect('drive') : null; });
}
function menu() {
  sheet(`<div class="kicker">The Hideaway</div><h2 class="title" style="margin:6px 0 16px">Your apps</h2>${switcherHTML('fitcheck')}
    <div class="menu-row"><button class="btn ghost" data-lock>${I.lock}Lock</button><a class="btn ghost" href="?demo">See the demo closet</a></div>`);
  $('[data-lock]').onclick = () => lockNow();
}

export function go(tab, push = true) {
  if (!TABS.some((t) => t[0] === tab)) tab = 'today';
  S.tab = tab; if (push) location.hash = tab;
  $$('[data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  render();
  window.scrollTo(0, 0);
}
export async function render() {
  const m = { today: renderToday, closet: () => import('./closet-ui.js').then((x) => x.renderCloset()), laundry: () => import('./laundry-ui.js').then((x) => x.renderLaundry()), style: () => import('./style-ui.js').then((x) => x.renderStyle()) }[S.tab];
  await m();
}

// ---------- data refresh ----------
let refreshing = null;
export async function refresh({ keep = false } = {}) {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const [pieces, pr, hist] = await Promise.all([D.allPieces(), D.profile(), D.history(45)]);
    S.pieces = pieces; S.prefs = pr.prefs; S.learned = pr.learned; S.history = hist;
    S.worn = hist.find((h) => h.day === D.today()) || null;
    if (!S.wx) S.wx = await getWeather().catch(() => null);
    S.events = await D.docketDay(new Date()).catch(() => []);
    plan(keep);
    if (S.tab) render();
  })().finally(() => { refreshing = null; });
  return refreshing;
}

// ---------- weather (Open-Meteo, free) ----------
async function getWeather() {
  const home = S.prefs.home || (await setting('home').catch(() => null)) || HIDEAWAY.home;
  const k = `fc.wx.${home.lat},${home.lon}`;
  try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < 15 * 60e3) return c.v; } catch {}
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${home.lat}&longitude=${home.lon}&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m,uv_index&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=8`;
  const v = await fetch(u).then((r) => { if (!r.ok) throw new Error('weather'); return r.json(); });
  v.place = home.name || 'Prosper, TX';
  try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); } catch {}
  return v;
}
// The day's weather while out of the house.
export function dayWeather(day, win = [7, 17]) {
  const v = S.wx;
  if (!v || !v.hourly) { const m = day.getMonth(); const base = [48, 52, 60, 68, 76, 84, 88, 88, 82, 70, 58, 50][m]; return { feelsLo: base - 8, feelsHi: base + 6, rain: 0, sunny: true, code: 1, offline: true, hi: base + 6, lo: base - 8 }; }
  const key = ymd(day); const H = v.hourly;
  const idx = H.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(key)).map(([t, i]) => ({ h: +t.slice(11, 13), i }));
  const inWin = idx.filter((x) => x.h >= win[0] && x.h <= win[1]);
  const use = inWin.length ? inWin : idx;
  const at = use.map((x) => H.apparent_temperature[x.i]), tt = use.map((x) => H.temperature_2m[x.i]);
  const rain = Math.max(0, ...use.map((x) => H.precipitation_probability[x.i] || 0));
  const codes = use.map((x) => H.weather_code[x.i]); const mid = codes[Math.floor(codes.length / 2)] ?? 1;
  const uv = Math.max(0, ...use.map((x) => H.uv_index?.[x.i] || 0));
  return { feelsLo: Math.min(...at), feelsHi: Math.max(...at), lo: Math.min(...tt), hi: Math.max(...tt), rain, code: mid, sunny: mid <= 2 && uv >= 3, wind: Math.max(...use.map((x) => H.wind_speed_10m[x.i] || 0)) };
}
const WXW = (c) => c === 0 ? 'Clear' : c <= 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Storms';
const wxIcon = (c) => c >= 51 ? I.rain : c >= 3 ? I.cloud : I.sun;

// ---------- planning ----------
function overrides() { try { const o = JSON.parse(localStorage.getItem('fc.day.' + D.today()) || 'null'); return o; } catch { return null; } }
export function setOverrides(list) { list && list.length ? localStorage.setItem('fc.day.' + D.today(), JSON.stringify(list)) : localStorage.removeItem('fc.day.' + D.today()); }

function plan(keep) {
  const now = new Date();
  S.code = dressCode(S.events, now, overrides());
  S.w = dayWeather(now, S.code.window);
  if (keep && S.outfits.length && S.outfits.every((o) => o.items.every((i) => S.pieces.find((p) => p.id === i.id)))) {
    S.outfits = S.outfits.map((o) => ({ ...o, items: o.items.map((i) => S.pieces.find((p) => p.id === i.id)) }));
    return;
  }
  const r = buildOutfits({ items: S.pieces, weather: S.w, code: S.code, prefs: S.prefs, learned: S.learned, history: S.history, now, count: 3 });
  S.result = r; S.outfits = r.outfits.map((o) => ({ ...o })); S.idx = 0;
  // if today's outfit was already logged, show that first
  if (S.worn) {
    const items = S.worn.items.map((id) => S.pieces.find((p) => p.id === id)).filter(Boolean);
    if (items.length) S.outfits.unshift({ items, why: ['What you logged for today'], worn: true });
  }
  saveDaily();
}
let dailyT = null;
function saveDaily() {
  if (S.demo) return;
  clearTimeout(dailyT);
  dailyT = setTimeout(async () => {
    const o = S.outfits[S.idx]; if (!o) return;
    const rec = { id: D.today(), outfit: o.items.map((i) => i.id), names: o.items.map((i) => i.name), why: o.why || [], notes: S.code?.notes || [], at: Date.now() };
    const cur = await store.get(D.C.daily, rec.id);
    if (!cur || cur.outfit.join() !== rec.outfit.join()) store.put(D.C.daily, rec);
  }, 600);
}

// ---------- Today ----------
function headline(code, w, r) {
  if (!S.pieces.length) return 'Let\u2019s build your <i>closet.</i>';
  if (code.fmin >= 5) return 'Suit <i>up.</i>';
  if (w.feelsLo < 34) return 'Bundle <i>up.</i>';
  if (w.rain >= 55) return 'Rain <i>ready.</i>';
  if (w.feelsLo < 52) return 'Layer <i>up.</i>';
  if (w.feelsHi >= 88) return 'Keep it <i>light.</i>';
  if (code.fmin >= 3) return 'Dress <i>sharp.</i>';
  if (code.activities.includes('chill')) return 'Easy <i>day.</i>';
  return 'Today\u2019s <i>fit.</i>';
}
const ORDER = ['layer', 'mid', 'top', 'bottom', 'shoes', 'accessory'];

export async function pieceImg(p, cls = '') {
  const u = await D.photoUrl(p).catch(() => null);
  return u ? `<img class="cut ${cls}" src="${u}" alt="${esc(p.name)}" draggable="false">` : `<div class="cut sil-wrap ${cls}">${silhouette(p.slot, p.hex || '#6b6e75', p.kind)}</div>`;
}

async function renderToday() {
  const el = app(); const now = new Date(); const code = S.code; const w = S.w;
  if (!code) { el.innerHTML = '<div class="pad"><div class="skeleton"></div></div>'; return; }
  const dayLine = `${WDL[now.getDay()]} · ${MO[now.getMonth()]} ${now.getDate()}`;
  const wxLine = w.offline ? `<span class="faint">Weather offline, using typical ${MO[now.getMonth()]} temps</span>`
    : `${wxIcon(w.code)}<span class="num">${Math.round(w.lo)}°<span class="arrow">→</span>${Math.round(w.hi)}°</span><span class="dot"></span><span>${WXW(w.code)}</span>${w.rain >= 20 ? `<span class="dot"></span><span class="num">${Math.round(w.rain)}% rain</span>` : ''}${Math.abs(w.feelsLo - w.lo) >= 4 ? `<span class="dot"></span><span>feels ${Math.round(w.feelsLo)}°</span>` : ''}`;
  const chips = code.list.map((e) => {
    const a = ACTIVITIES[e.activity];
    const t = e.start ? fmtTime(new Date(e.start), true) : '';
    return `<span class="chip day${e.assumed ? ' assumed' : ''}">${t ? `<span class="num">${t}</span>` : ''}${esc(e.title && !e.assumed ? e.title : a.label)}</span>`;
  }).join('');
  let body = '';
  if (!S.pieces.length) body = emptyToday();
  else if (S.result && S.result.missing && S.result.missing.length && !S.outfits.length) body = missingToday(S.result.missing);
  else body = await boardHTML();
  el.innerHTML = `<section class="today pad">
    <header class="t-head">
      <div class="kicker">${dayLine}${S.wx?.place ? ` · ${esc(S.wx.place)}` : ''}</div>
      <h1 class="display">${headline(code, w)}</h1>
      <div class="wx">${wxLine}</div>
    </header>
    <div class="daystrip"><span class="kicker">Your day</span><div class="chips">${chips}<button class="chip edit" data-editday>${S.code.fromCalendar ? 'Change' : 'Edit day'}</button></div></div>
    ${body}
    <div id="ahead"></div>
  </section>`;
  $('[data-editday]').onclick = editDay;
  wireBoard();
  ahead().then((h) => { const a = $('#ahead'); if (a) a.innerHTML = h; });
}

function emptyToday() {
  return `<div class="empty card">
    <div class="empty-art">${silhouette('layer', '#2a2d33')}${silhouette('top', '#ff8a5b')}${silhouette('bottom', '#3a3e46')}</div>
    <h2 class="title">Photograph your closet once.<br>Get dressed in ten seconds every day after.</h2>
    <ol class="steps">
      <li><b>Snap each piece</b> laid flat or on a hanger. The front is enough. Fit Check cuts out the background and tags it.</li>
      <li><b>Wear it, log it.</b> Tap “Wearing this” and it tracks the laundry for you.</li>
      <li><b>Every morning</b> it reads the weather and your Docket and hands you a full outfit.</li>
    </ol>
    <div class="row"><button class="btn primary" data-add2>${I.camera}Start adding clothes</button><a class="btn ghost" href="?demo">See a demo closet</a></div>
  </div>`;
}
function missingToday(missing) {
  const need = missing.map((s) => SLOT_LABEL[s].toLowerCase() + (s === 'shoes' ? '' : 's')).join(' and ');
  return `<div class="empty card slim"><h2 class="title">Almost there.</h2><p class="muted">Add some ${need} (or move some out of the hamper) and Fit Check can build full outfits.</p>
    <div class="row"><button class="btn primary" data-add2>${I.camera}Add clothes</button></div></div>`;
}

async function boardHTML() {
  const o = S.outfits[S.idx]; if (!o) return '';
  const by = (slot) => o.items.filter((i) => i.slot === slot);
  const tile = async (p, area) => `<button class="tile a-${area}" data-piece="${p.id}" data-slot="${p.slot}">${await pieceImg(p)}<span class="cap"><b>${esc(p.name)}</b></span></button>`;
  const cells = [];
  const outer = by('layer')[0], mid = by('mid')[0];
  if (outer) cells.push(await tile(outer, 'outer'));
  if (mid) cells.push(await tile(mid, outer ? 'mid' : 'outer'));
  for (const p of by('top')) cells.push(await tile(p, 'top'));
  for (const p of by('bottom')) cells.push(await tile(p, 'bottom'));
  for (const p of by('shoes')) cells.push(await tile(p, 'shoes'));
  const acc = [];
  for (const p of by('accessory')) acc.push(`<button class="acc" data-piece="${p.id}" data-slot="accessory">${await pieceImg(p)}<span>${esc(KINDS[p.kind]?.label || p.name)}</span></button>`);
  const layout = outer && mid ? 'l3' : (outer || mid) ? 'l2' : 'l1';
  const addLayer = !outer && !mid && (S.result?.wn?.need > 0 || S.result?.by?.mid?.length || S.result?.by?.layer?.length);
  const n = S.outfits.length;
  return `<div class="board card ${layout}${o.worn ? ' worn' : ''}">
      <div class="board-top"><span class="kicker">${o.worn ? 'Logged for today' : `Outfit ${S.idx + 1} of ${n}`}</span>
        <div class="pager">${S.outfits.map((_, i) => `<i class="${i === S.idx ? 'on' : ''}" data-go="${i}"></i>`).join('')}</div></div>
      <div class="lay">${cells.join('')}</div>
      ${acc.length ? `<div class="accs">${acc.join('')}</div>` : ''}
      <div class="tray" hidden></div>
      ${o.worn ? `<div class="stamp">${I.check}Wearing</div>` : ''}
    </div>
    <div class="why">${(o.why || []).map((l) => `<p>${esc(l)}</p>`).join('')}
      ${(S.code.notes || []).map((n) => `<p class="note">${I.bag}${esc(n)}</p>`).join('')}
      ${addLayer && !o.worn ? `<p class="hint">Tap any piece to swap it.</p>` : `<p class="hint">Tap any piece to swap it.</p>`}</div>
    <div class="actions">
      ${o.worn ? `<button class="btn" data-unwear>${I.undo}Undo</button>` : `<button class="btn primary big" data-wear>${I.check}Wearing this</button>`}
      <button class="icon-btn lg" data-shuffle title="Another outfit">${I.shuffle}</button>
      <button class="icon-btn lg" data-love title="Love this combo">${I.heart}</button>
    </div>`;
}

function wireBoard() {
  $$('[data-add2]').forEach((b) => b.onclick = () => import('./add-ui.js').then((m) => m.openAdd()));
  const board = $('.board'); if (!board) return;
  $$('[data-go]').forEach((d) => d.onclick = () => { S.idx = +d.dataset.go; saveDaily(); renderToday(); });
  $$('.board [data-piece]').forEach((t) => t.onclick = () => openTray(t.dataset.slot, t.dataset.piece));
  const wb = $('[data-wear]'); if (wb) wb.onclick = wearIt;
  const ub = $('[data-unwear]'); if (ub) ub.onclick = async () => { if (!S.demo) await D.unwear(D.today()); else await D.unwear(D.today()); toast('Undone'); S.outfits = S.outfits.filter((o) => !o.worn); await refresh(); };
  $('[data-shuffle]').onclick = shuffle;
  $('[data-love]').onclick = async (e) => { const o = S.outfits[S.idx]; e.currentTarget.classList.add('on'); await D.learn('love', { items: o.items.map((i) => i.id), pieces: S.pieces }); toast('Noted. More like this.'); };
  // swipe between outfits
  let x0 = null; board.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  board.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) { S.idx = (S.idx + (dx < 0 ? 1 : -1) + S.outfits.length) % S.outfits.length; saveDaily(); renderToday(); } });
}

async function shuffle() {
  const o = S.outfits[S.idx];
  if (S.idx < S.outfits.length - 1) { S.idx++; }
  else {
    await D.learn('shuffle', { items: o.items.map((i) => i.id), pieces: S.pieces });
    const shown = S.outfits.flatMap((x) => x.items.filter((i) => i.slot === 'top').map((i) => i.id));
    const r = buildOutfits({ items: S.pieces, weather: S.w, code: S.code, prefs: S.prefs, learned: S.learned, history: S.history, count: 3, exclude: shown });
    if (r.outfits.length) { S.outfits = r.outfits; S.idx = 0; } else { S.idx = 0; toast('That\u2019s every combo for today. Starting over.'); }
  }
  saveDaily(); renderToday();
}

async function openTray(slot, pieceId) {
  const o = S.outfits[S.idx]; if (o.worn) return;
  const tray = $('.tray'); const board = $('.board');
  $$('.board [data-piece]').forEach((t) => t.classList.toggle('sel', t.dataset.piece === pieceId));
  let opts;
  if (slot === 'accessory') {
    const cur = S.pieces.find((p) => p.id === pieceId); const acc = KINDS[cur.kind]?.acc;
    opts = S.pieces.filter((p) => p.slot === 'accessory' && p.state !== 'hamper' && !p.archived && KINDS[p.kind]?.acc === acc);
    opts = [...opts.filter((p) => p.id !== pieceId), null];
  } else {
    opts = alternatives(o.items, slot, { items: S.pieces, weather: S.w, code: S.code, prefs: S.prefs, learned: S.learned, history: S.history }).filter((p) => !p || p.id !== pieceId);
  }
  // also allow adding a layer when none is shown
  const html = await Promise.all(opts.slice(0, 14).map(async (p) => p ? `<button class="opt" data-pick="${p.id}">${await pieceImg(p)}<span>${esc(p.name)}</span></button>` : `<button class="opt none" data-pick=""><span class="nil">${I.x}</span><span>None</span></button>`));
  tray.innerHTML = `<div class="tray-h"><span class="kicker">Swap ${esc(SLOT_LABEL[slot].toLowerCase())}</span><button class="icon-btn sm" data-trayclose>${I.x}</button></div>
    <div class="opts">${html.join('') || '<p class="faint">Nothing else clean fits today.</p>'}</div>`;
  tray.hidden = false; board.classList.add('swapping');
  tray.querySelector('[data-trayclose]').onclick = () => { tray.hidden = true; board.classList.remove('swapping'); $$('.board .sel').forEach((t) => t.classList.remove('sel')); };
  tray.querySelectorAll('[data-pick]').forEach((b) => b.onclick = async () => {
    const id = b.dataset.pick; const inn = id ? S.pieces.find((p) => p.id === id) : null;
    const items = o.items.filter((i) => i.id !== pieceId); if (inn) items.push(inn);
    items.sort((a, b) => ORDER.indexOf(a.slot) - ORDER.indexOf(b.slot));
    S.outfits[S.idx] = { ...o, items, why: o.why, edited: true };
    D.learn('swap', { items: items.map((i) => i.id), out: pieceId, inn: id || null, pieces: S.pieces });
    saveDaily(); renderToday();
  });
}

async function wearIt() {
  const o = S.outfits[S.idx];
  const ids = o.items.map((i) => i.id);
  const upd = await D.wear(ids, D.today(), { weather: { lo: S.w.feelsLo, hi: S.w.feelsHi, rain: S.w.rain }, activities: S.code.activities });
  await D.learn('wear', { items: ids, pieces: S.pieces });
  const toH = upd.filter((p) => p.state === 'hamper').map((p) => p.name);
  toast(toH.length ? `Logged. ${toH.length === 1 ? toH[0] + ' goes' : toH.length + ' pieces go'} in the hamper tonight.` : 'Logged. Looking good.', 3200);
  S.outfits = []; await refresh();
}

function editDay() {
  const cur = overrides() || S.code.activities.filter((a) => a !== 'chill' || !S.code.list[0]?.assumed);
  const keys = ['school', 'work', 'meeting', 'deca', 'compete', 'karate', 'tabla', 'gym', 'game', 'shoot', 'family', 'temple', 'dinner', 'party', 'formal', 'travel', 'chill'];
  const sh = sheet(`<div class="kicker">Today</div><h2 class="title" style="margin:6px 0 4px">What\u2019s on?</h2>
    <p class="muted" style="margin:0 0 14px">${S.code.fromCalendar ? 'This comes from Docket. Change it just for today here.' : 'Nothing in Docket for today, so pick what you\u2019re doing.'}</p>
    <div class="chips wrap">${keys.map((k) => `<button class="chip ${cur.includes(k) ? 'on' : ''}" data-a="${k}">${ACTIVITIES[k].label}</button>`).join('')}</div>
    <div class="row" style="margin-top:18px"><button class="btn primary" data-save>Rebuild my outfit</button>${overrides() ? '<button class="btn ghost" data-reset>Use Docket again</button>' : ''}</div>`);
  sh.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => b.classList.toggle('on'));
  sh.querySelector('[data-save]').onclick = async () => { setOverrides($$('[data-a].on', sh).map((b) => b.dataset.a)); closeSheet(); S.outfits = []; await refresh(); };
  const r = sh.querySelector('[data-reset]'); if (r) r.onclick = async () => { setOverrides(null); closeSheet(); S.outfits = []; await refresh(); };
}

// Look ahead a week in Docket for dressy days and check the right pieces are clean.
async function ahead() {
  if (!S.pieces.length) return '';
  const out = [];
  const clean = S.pieces.filter((p) => !p.archived && p.state !== 'hamper');
  const has = (fn) => clean.some(fn), hamper = (fn) => S.pieces.filter((p) => p.state === 'hamper' && fn(p));
  for (let i = 1; i <= 7; i++) {
    const d = addDays(sod(new Date()), i);
    const evs = await D.docketDay(d).catch(() => []);
    if (!evs.length) continue;
    const c = dressCode(evs, d);
    if (c.fmin < 4) continue;
    const name = (c.list.find((e) => !e.assumed)?.title) || 'a dressy day';
    const when = i === 1 ? 'tomorrow' : WDL[d.getDay()];
    const needs = c.fmin >= 5
      ? [['blazer', (p) => p.kind === 'blazer'], ['dress shirt', (p) => ['dress shirt', 'button-up'].includes(p.kind)], ['dress pants', (p) => p.kind === 'dress pants'], ['dress shoes', (p) => ['dress shoes', 'loafers'].includes(p.kind)], ['tie', (p) => p.kind === 'tie']]
      : [['collared shirt', (p) => ['button-up', 'polo', 'dress shirt'].includes(p.kind)], ['chinos or dress pants', (p) => ['chinos', 'dress pants'].includes(p.kind)]];
    for (const [label, fn] of needs) {
      if (has(fn)) continue;
      const inH = hamper(fn);
      out.push(inH.length ? `<p>${I.alert}<span><b>${esc(cap(name))} ${when}:</b> your ${esc(inH[0].name.toLowerCase())} is in the hamper. Wash it before then.</span></p>`
        : `<p>${I.info}<span><b>${esc(cap(name))} ${when}:</b> there\u2019s no ${label} in your closet yet.</span></p>`);
    }
  }
  // running low
  const nextWash = await D.nextWash(S.prefs.last_laundry).catch(() => null);
  const tops = clean.filter((p) => p.slot === 'top').length;
  if (nextWash && nextWash.i > 0 && tops < nextWash.i) out.push(`<p>${I.laundry}<span><b>${tops} clean top${tops === 1 ? '' : 's'} left</b> and wash day is ${nextWash.i === 1 ? 'tomorrow' : WDL[nextWash.d.getDay()]}. You might want a load sooner.</span></p>`);
  return out.length ? `<div class="ahead card"><div class="kicker">Heads up</div>${out.join('')}</div>` : '';
}

boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre class="crash">Fit Check hit a problem: ${esc(e.message || e)}</pre>`); });

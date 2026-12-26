// Style: taste settings, what Fit Check has learned, backup.
import { S, refresh, pieceImg } from './app.js';
import * as D from './data.js';
import { STYLES, KINDS } from './taxonomy.js';
import { PALETTE, hexOf } from './colors.js';
import { I, esc, $, $$, cap, relDay } from './ui.js';
import { toast, google, sync, store } from '../kit/hideaway.js';
import { inbox } from '../kit/inbox.js';
import { geminiKey, setGeminiKey } from './vision.js';

function inboxLine() {
  const st = inbox.state;
  if (!inbox.canRead()) return `<p class="small">To pick up what you tell Claude (like “I did laundry today”), Drive needs one more permission. <button class="linkbtn" data-reconn>Reconnect Google Drive</button></p>`;
  const t = { nofile: 'waiting for Claude\u2019s first note', idle: 'on', checking: 'checking', error: 'paused', waiting: 'waiting to reconnect' }[st.status] || 'on';
  return `<p class="small">Notes from Claude: <b>${t}</b>${st.applied ? ` · ${st.applied} applied this session` : ''}</p>`;
}
export async function renderStyle() {
  const el = $('#app'); const P = S.prefs; const L = S.learned || {};
  const live = S.pieces.filter((p) => !p.archived);
  const most = live.filter((p) => p.times_worn).sort((a, b) => b.times_worn - a.times_worn).slice(0, 4);
  const asleep = live.filter((p) => p.slot !== 'accessory' && (!p.last_worn ? Date.now() - (p.created_at || 0) > 21 * 864e5 : (Date.now() - new Date(p.last_worn)) > 30 * 864e5)).slice(0, 6);
  const topStyles = Object.entries(L.style || {}).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  const topColors = Object.entries(L.color || {}).filter(([, v]) => v > 0.3).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
  const tile = async (p, sub) => `<div class="mini">${await pieceImg(p)}<b>${esc(p.name)}</b><small class="faint">${sub}</small></div>`;
  const colorState = (c) => P.colors_love?.includes(c) ? 'love' : P.colors_avoid?.includes(c) ? 'avoid' : '';
  const g = google.clientId(), conn = google.connected('drive'), st = sync.state;
  el.innerHTML = `<section class="style pad">
    <header class="s-head"><div><div class="kicker">Your style</div><h1 class="display">Teach it your <i>taste.</i></h1>
      <p class="muted">It also learns from what you wear, swap and skip.</p></div></header>
    ${(topStyles.length || topColors.length || most.length) ? `<div class="block card learned"><div class="kicker">What it's picked up</div>
      ${topStyles.length || topColors.length ? `<p class="lead">You lean <b>${topStyles.map(cap).join(', ') || 'easygoing'}</b>${topColors.length ? `, mostly in ${topColors.map((c) => `<span class="cdot" style="--c:${hexOf(c)}"></span>${c}`).join(', ')}` : ''}.</p>` : ''}
      ${most.length ? `<div class="kicker sub">Most worn</div><div class="minis">${(await Promise.all(most.map((p) => tile(p, p.times_worn + '× worn')))).join('')}</div>` : ''}
      ${asleep.length ? `<div class="kicker sub">Haven't worn in a while</div><div class="minis">${(await Promise.all(asleep.map((p) => tile(p, p.last_worn ? relDay(p.last_worn) : 'never')))).join('')}</div>` : ''}
    </div>` : ''}
    <div class="block card">
      <div class="field"><span>Styles you like</span><div class="chips wrap">${STYLES.map((s) => `<button class="chip ${P.styles?.includes(s) ? 'on' : ''}" data-st="${s}">${cap(s)}</button>`).join('')}</div></div>
      <div class="field"><span>Colors <small class="faint">tap once to love, twice to avoid</small></span><div class="swatches pref">${PALETTE.map(([n, h]) => `<button class="sw ${colorState(n)}" data-c="${n}" style="--c:${h}" title="${n}"><b>${colorState(n) === 'love' ? '♥' : colorState(n) === 'avoid' ? '×' : ''}</b></button>`).join('')}</div></div>
      <div class="field"><span>Shorts when it's at least <b class="val num" data-sv>${P.shorts_above}°</b></span><input type="range" class="range" min="55" max="90" step="1" value="${P.shorts_above}" data-shorts></div>
      <div class="field"><span>You usually run</span><div class="seg" data-runs>${[[-1, 'Hot'], [0, 'Normal'], [1, 'Cold']].map(([v, l]) => `<button class="${P.runs === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="field"><span>Don't repeat a full outfit within</span><div class="seg" data-rep>${[7, 14, 21, 30].map((v) => `<button class="${P.repeat_days === v ? 'on' : ''}" data-v="${v}">${v} days</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" data-pref="likes_caps" ${P.likes_caps ? 'checked' : ''}><span class="sw"></span><span><b>Suggest caps</b><small>On sunny, casual days</small></span></label>
      <label class="toggle"><input type="checkbox" data-pref="likes_chains" ${P.likes_chains ? 'checked' : ''}><span class="sw"></span><span><b>Suggest a chain</b><small>On casual days</small></span></label>
    </div>
    <div class="block card">
      <div class="kicker">Smart tagging</div>
      ${geminiKey() ? `<p class="small"><b>Gemini is on.</b> New photos get their type, colors, brand and dressiness from your own free Gemini key, saved on this device only.</p>
        <div class="row"><button class="btn ghost" data-gemoff>Remove key</button></div>`
      : `<p class="muted small">Fit Check tags photos on your phone for free. For sharper tags (type, brand, how dressy), paste a free Gemini key from Google AI Studio. Make a new project there just for Fit Check so it has its own free limit. The key stays on this device.</p>
        <div class="row"><input class="input" placeholder="Gemini API key" data-gem autocomplete="off"><button class="btn" data-gemsave>Save</button></div>`}
    </div>
    <div class="block card">
      <div class="kicker">Backup</div>
      <p class="muted small">Your closet lives on this device. Google Drive keeps a private copy (a hidden app folder only the Hideaway apps can see) and keeps your phone and laptop in step.</p>
      ${!g ? `<p class="small">Google is set up once for all your Hideaway apps (steps in Docket, Settings). Paste the client ID here or in any Hideaway app, or send it to Claude to build into every app.</p>
        <div class="row"><input class="input" placeholder="Google client ID" data-cid><button class="btn" data-savecid>Save</button></div>`
      : conn ? `<p class="small"><b>Connected</b>${google.email('drive') ? ` as ${esc(google.email('drive'))}` : ''} · ${st.status === 'idle' ? 'backed up' : esc(st.status)}</p>
        ${inboxLine()}
        <div class="row"><button class="btn" data-backup>${I.cloudup}Back up photos now</button><button class="btn ghost" data-disc>Disconnect</button></div>`
      : `<p class="small muted">One sign-in covers every Hideaway app: connecting here, in Docket or in Stack connects the others on this browser too.</p><div class="row"><button class="btn primary" data-conn>${I.cloudup}Connect Google Drive</button></div>`}
      <div class="row" style="margin-top:10px"><button class="btn ghost" data-export>Download closet data</button></div>
    </div>
  </section>`;
  const save = async (fn) => { const pr = await D.profile(); fn(pr.prefs); await D.saveProfile(pr); S.prefs = pr.prefs; };
  $$('[data-st]').forEach((b) => b.onclick = () => { b.classList.toggle('on'); save((p) => { p.styles = $$('[data-st].on').map((x) => x.dataset.st); }); });
  $$('[data-c]').forEach((b) => b.onclick = () => save((p) => {
    const c = b.dataset.c; p.colors_love ||= []; p.colors_avoid ||= [];
    if (p.colors_love.includes(c)) { p.colors_love = p.colors_love.filter((x) => x !== c); p.colors_avoid.push(c); b.className = 'sw avoid'; b.innerHTML = '<b>×</b>'; }
    else if (p.colors_avoid.includes(c)) { p.colors_avoid = p.colors_avoid.filter((x) => x !== c); b.className = 'sw'; b.innerHTML = '<b></b>'; }
    else { p.colors_love.push(c); b.className = 'sw love'; b.innerHTML = '<b>♥</b>'; }
  }));
  const sr = $('[data-shorts]'); sr.oninput = () => { $('[data-sv]').textContent = sr.value + '°'; }; sr.onchange = () => save((p) => { p.shorts_above = +sr.value; });
  $$('[data-runs] button').forEach((b) => b.onclick = () => { $$('[data-runs] button').forEach((x) => x.classList.toggle('on', x === b)); save((p) => { p.runs = +b.dataset.v; }); });
  $$('[data-rep] button').forEach((b) => b.onclick = () => { $$('[data-rep] button').forEach((x) => x.classList.toggle('on', x === b)); save((p) => { p.repeat_days = +b.dataset.v; }); });
  $$('[data-pref]').forEach((c) => c.onchange = () => save((p) => { p[c.dataset.pref] = c.checked; }));
  const sc = $('[data-savecid]'); if (sc) sc.onclick = () => { const v = $('[data-cid]').value.trim(); if (!/\.apps\.googleusercontent\.com$/.test(v)) return toast('That doesn\u2019t look like a Google client ID'); google.setClientId(v); renderStyle(); };
  const cn = $('[data-conn]'); if (cn) cn.onclick = () => google.connect('drive', { account: true });
  const gs = $('[data-gemsave]'); if (gs) gs.onclick = () => { const v = $('[data-gem]').value.trim(); if (v.length < 20) return toast('That key looks too short'); setGeminiKey(v); toast('Gemini key saved on this device'); renderStyle(); };
  const go = $('[data-gemoff]'); if (go) go.onclick = () => { setGeminiKey(''); renderStyle(); };
  const rc = $('[data-reconn]'); if (rc) rc.onclick = () => google.connect('drive');
  const dc = $('[data-disc]'); if (dc) dc.onclick = () => { google.disconnect('drive'); renderStyle(); };
  const bu = $('[data-backup]'); if (bu) bu.onclick = async () => { toast('Backing up…'); await sync.now(); const n = await D.backupPhotos(); toast(n ? `${n} photo${n === 1 ? '' : 's'} backed up` : 'Everything is already backed up'); };
  $('[data-export]').onclick = async () => {
    const out = {}; for (const [k, c] of Object.entries(D.C)) out[k] = await store.all(c);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'fit-check', at: new Date().toISOString(), ...out }, null, 1)], { type: 'application/json' }));
    a.download = `fit-check-${D.today()}.json`; a.click();
  };
}

// Laundry: hamper, wash days, running-low warnings.
import { S, refresh, pieceImg } from './app.js';
import * as D from './data.js';
import { WDL, WD } from '../kit/time.js';
import { I, esc, $, $$, relDay } from './ui.js';
import { toast } from '../kit/hideaway.js';

export async function renderLaundry() {
  const el = $('#app'); const P = S.prefs;
  const live = S.pieces.filter((p) => !p.archived);
  const hamper = live.filter((p) => p.state === 'hamper');
  const rotating = live.filter((p) => p.state === 'clean' && p.wash_after > 0 && (p.wears || 0) > 0).sort((a, b) => (b.wears / b.wash_after) - (a.wears / a.wash_after));
  const [next, wdays, missed] = await Promise.all([D.nextWash(P.last_laundry), D.washDays(), D.missedWash()]);
  const clean = (slot) => live.filter((p) => p.slot === slot && p.state === 'clean').length;
  const lows = [];
  if (next) {
    const days = Math.max(1, next.i);
    if (clean('top') < days) lows.push(`${clean('top')} clean top${clean('top') === 1 ? '' : 's'} for ${days} day${days === 1 ? '' : 's'} until wash day`);
    if (clean('bottom') < Math.ceil(days / 3)) lows.push(`${clean('bottom')} clean bottom${clean('bottom') === 1 ? '' : 's'} left`);
  }
  const ham = await Promise.all(hamper.map(async (p) => `<button class="htile" data-id="${p.id}" title="Mark clean">${await pieceImg(p)}<span>${esc(p.name)}</span><i class="ok">${I.check}</i></button>`));
  const rot = await Promise.all(rotating.slice(0, 18).map(async (p) => `<div class="rot">${await pieceImg(p)}<div><b>${esc(p.name)}</b><span class="pips">${Array.from({ length: p.wash_after }, (_, i) => `<i class="${i < p.wears ? 'on' : ''}"></i>`).join('')}</span><small class="faint">${p.wash_after - p.wears} more wear${p.wash_after - p.wears === 1 ? '' : 's'} before the hamper</small></div></div>`));
  el.innerHTML = `<section class="laundry pad">
    <header class="s-head"><div><div class="kicker">Laundry</div>
      <h1 class="display">${hamper.length ? `<span class="num big">${hamper.length}</span> in the <i>hamper.</i>` : 'Hamper\u2019s <i>empty.</i>'}</h1>
      <p class="muted">${next ? `Next laundry: <b>${next.i === 0 ? 'tonight' : next.i === 1 ? 'tomorrow night' : WDL[next.d.getDay()] + ' night'}</b>` : 'No wash night set'}${P.last_laundry ? ` · last load ${relDay(P.last_laundry)}` : ''}</p></div>
      ${hamper.length ? `<button class="btn primary big" data-done>${I.check}Laundry done</button>` : ''}</header>
    ${missed && hamper.length ? `<div class="ahead card ask"><p>${I.info}<span><b>Did you do laundry ${WDL[missed.d.getDay()]} night?</b> It's your usual night, but it isn't checked off, so the hamper stays full until you say so.</span></p>
      <div class="row"><button class="btn primary sm" data-missed="${missed.key}">${I.check}Yes, ${WDL[missed.d.getDay()]} night</button></div></div>` : ''}
    ${lows.length ? `<div class="ahead card warnc"><div class="kicker">Running low</div>${lows.map((l) => `<p>${I.alert}<span>${esc(l)}</span></p>`).join('')}</div>` : ''}
    ${hamper.length ? `<div class="block"><div class="kicker">In the hamper <span class="faint">· tap one that's already clean</span></div><div class="hgrid">${ham.join('')}</div></div>` : ''}
    ${rot.length ? `<div class="block"><div class="kicker">Worn, still clean enough</div><div class="rotlist">${rot.join('')}</div></div>` : ''}
    <div class="block card settings">
      <div class="kicker">Your wash rhythm</div>
      <div class="field"><span>Usual wash night <small class="faint">on Docket as a repeating Laundry task</small></span><div class="days">${WD.map((d, i) => `<button class="day ${wdays.includes(i) ? 'on' : ''}" data-d="${i}">${d[0]}<small>${d}</small></button>`).join('')}</div></div>
      <p class="claude-line">${I.zap}<span>Any day you do laundry, tell Claude <b>“I did laundry today.”</b> It's checked off on Docket and the hamper empties here. Other days count too, like after a trip. You can also check off Laundry in Docket.</span></p>
      <p class="faint small">Each piece goes to the hamper after its own number of wears (tees after 1, jeans after 4, hoodies after 3). Change it on any piece in the closet.</p>
    </div>
  </section>`;
  const done = $('[data-done]'); if (done) done.onclick = async () => { const n = await D.logLaundry(); toast(`${n} piece${n === 1 ? '' : 's'} back in the closet`); await refresh(); };
  const ms = $('[data-missed]'); if (ms) ms.onclick = async () => { const n = await D.logLaundry(ms.dataset.missed); toast(`Logged. ${n} piece${n === 1 ? '' : 's'} back in the closet`); await refresh(); };
  $$('.htile').forEach((t) => t.onclick = async () => { await D.laundryDone([t.dataset.id]); toast('Back in the closet'); await refresh(); });
  $$('[data-d]').forEach((b) => b.onclick = async () => {
    const i = +b.dataset.d; const on = new Set(wdays);
    if (on.has(i)) on.delete(i); else on.add(i);
    if (!on.size) return toast('Keep at least one usual night');
    await D.setWashDays([...on]); await refresh();
  });
}

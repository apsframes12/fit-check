// Small UI helpers: icons, garment silhouettes, sheets.
import { esc } from '../kit/hideaway.js';
export { esc };

const S = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const I = {
  today: S('<path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/><circle cx="12" cy="12" r="4"/>'),
  closet: S('<path d="M12 6.5a2 2 0 1 0-2-2"/><path d="M12 6.5v1.2L3.6 13.6a1.4 1.4 0 0 0 .8 2.5h15.2a1.4 1.4 0 0 0 .8-2.5L12 7.7"/>'),
  laundry: S('<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="13" r="4.5"/><path d="M7.5 6.5h.01M10 6.5h.01"/><path d="M9.6 13.6c1.2-.9 2.3.9 4.8 0"/>'),
  style: S('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  camera: S('<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.4-2h5.8l1.4 2h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z"/><circle cx="12" cy="12.5" r="3.5"/>'),
  photos: S('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/>'),
  shuffle: S('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  heart: S('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>'),
  check: S('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  x: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  menu: S('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  search: S('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  undo: S('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  rain: S('<path d="M7 15a4.5 4.5 0 1 1 1.3-8.8A6 6 0 0 1 19.5 10 3.5 3.5 0 0 1 18 16.9"/><path d="M9 18l-1 2M13 18l-1 2M17 18l-1 2"/>'),
  sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  cloud: S('<path d="M7 18a4.5 4.5 0 1 1 1.3-8.8A6 6 0 0 1 19.5 13 3.5 3.5 0 0 1 18 19.9H7"/>'),
  bag: S('<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  info: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  alert: S('<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4M12 17h.01"/>'),
  star: S('<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4-3.9 5.6-.8L12 3.8Z"/>'),
  trash: S('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  lock: S('<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  grid: S('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  cloudup: S('<path d="M7 18a4.5 4.5 0 1 1 1.3-8.8A6 6 0 0 1 19.5 13 3.5 3.5 0 0 1 18 19.9"/><path d="M12 13v7M9 15.5l3-3 3 3"/>'),
  tag: S('<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7.4 7.4a1 1 0 0 1 0 1.4l-8.1 8.1a1 1 0 0 1-1.4 0l-7.4-7.4a1 1 0 0 1-.3-.7Z"/><circle cx="8" cy="8" r="1.4"/>'),
  flip: S('<path d="M12 3v18M7 7 3 12l4 5M17 7l4 5-4 5"/>'),
  chevron: S('<path d="m9 6 6 6-6 6"/>'),
  back: S('<path d="m15 6-6 6 6 6"/>'),
  zap: S('<path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z"/>'),
};

// Flat silhouettes used when a piece has no photo (and in the demo). Filled with the piece colour.
const SIL = {
  top: 'M34 10 L46 6 Q50 14 60 14 Q70 14 74 6 L86 10 L108 26 L98 44 L86 38 L86 108 L34 108 L34 38 L22 44 L12 26 Z',
  mid: 'M34 12 L46 6 Q60 20 74 6 L86 12 L108 30 L104 98 L92 98 L88 46 L88 110 L32 110 L32 46 L28 98 L16 98 L12 30 Z M48 6 Q60 -2 72 6',
  layer: 'M32 8 L50 4 L60 20 L70 4 L88 8 L110 26 L106 112 L92 112 L90 50 L90 114 L30 114 L30 50 L28 112 L14 112 L10 26 Z',
  bottom: 'M34 6 L86 6 L92 112 L68 112 L60 40 L52 112 L28 112 Z',
  shoes: 'M8 74 Q10 54 26 52 L46 50 Q56 62 74 64 L104 70 Q114 74 112 86 L112 92 L8 92 Z',
  accessory: 'M60 24 A30 30 0 1 1 59.9 24 Z M60 38 A16 16 0 1 0 60.1 38 Z',
};
export function silhouette(slot, hex = '#6b6e75', kind = '') {
  let d = SIL[slot] || SIL.top; let vb = '0 0 120 120';
  if (slot === 'bottom' && /shorts/.test(kind)) d = 'M30 14 L90 14 L96 74 L66 76 L60 42 L54 76 L24 74 Z';
  if (slot === 'top' && /tank/.test(kind)) d = 'M42 8 Q50 24 60 24 Q70 24 78 8 L88 12 L86 40 L88 110 L32 110 L34 40 L32 12 Z';
  return `<svg class="sil" viewBox="${vb}"><path d="${d}" fill="${hex}" fill-rule="evenodd" stroke="rgba(255,255,255,.10)" stroke-width="1.2"/><path d="${d}" fill="url(#silshade)" fill-rule="evenodd"/></svg>`;
}
export const SIL_DEFS = `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="silshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs></svg>`;

// ----- sheets -----
let open = null;
export function sheet(html, { onClose, cls = '' } = {}) {
  closeSheet(true);
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const sh = document.createElement('div'); sh.className = 'sheet ' + cls; sh.setAttribute('role', 'dialog');
  sh.innerHTML = `<div class="grab"></div>${html}`;
  document.body.append(scrim, sh);
  requestAnimationFrame(() => { scrim.classList.add('show'); sh.classList.add('show'); });
  scrim.onclick = () => closeSheet();
  sh.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => closeSheet());
  open = { scrim, sh, onClose };
  return sh;
}
export function closeSheet(instant = false) {
  if (!open) return;
  const { scrim, sh, onClose } = open; open = null;
  scrim.classList.remove('show'); sh.classList.remove('show');
  setTimeout(() => { scrim.remove(); sh.remove(); }, instant ? 0 : 320);
  onClose && onClose();
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : '';
export function relDay(ymdStr) {
  if (!ymdStr) return 'never';
  const [y, m, d] = ymdStr.split('-').map(Number); const t = new Date(y, m - 1, d); const n = new Date(); n.setHours(0, 0, 0, 0);
  const diff = Math.round((n - t) / 864e5);
  if (diff === 0) return 'today'; if (diff === 1) return 'yesterday'; if (diff < 7) return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getDay()];
  if (diff < 60) return `${diff} days ago`;
  return `${Math.round(diff / 30)} months ago`;
}

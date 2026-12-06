'use strict';
/* ============ utils ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function rng(seed) {
  let s = 0; for (const c of String(seed)) s = (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* stable option order per question (seeded), so the right answer isn't always in the same position */
function permute(opts, ans, seed) { const idx = shuffle(opts.map((_, i) => i), rng('opt:' + seed)); return { opts: idx.map(i => opts[i]), ans: idx.indexOf(ans) }; }
const stripHtml = h => { const d = document.createElement('div'); d.innerHTML = String(h || '').replace(/<(br|\/p|\/li)\s*\/?>/gi, '\n'); return (d.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); };
const wordCount = t => (String(t || '').trim().match(/[A-Za-z0-9’'-]+/g) || []).length;
const plural = (n, w) => `${n} ${w}`;

/* ============ dates (always local time) ============ */
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dkey(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const WD = ['日', '一', '二', '三', '四', '五', '六'];
const fmtMD = s => { const d = parseD(s); return `${d.getMonth() + 1}月${d.getDate()}日`; };
const fmtYMD = s => { const d = parseD(s); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
const fmtWD = s => '周' + WD[parseD(s).getDay()];
const fmtTime = sec => { sec = Math.max(0, Math.floor(sec || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
const DEBUG_DATE = (() => { const m = /[?&]today=(\d{4}-\d{2}-\d{2})/.exec(location.search); return m ? m[1] : null; })();
const today = () => DEBUG_DATE || dkey();

/* ============ state ============ */
const KEY = 'ed.v1';
const clone = o => JSON.parse(JSON.stringify(o));
function defaultState() {
  return {
    v: 1, created: today(), lastSeen: today(),
    settings: {
      route: 'auto', exams: clone(EXAMS_DEFAULT), light: clone(LIGHT_DEFAULT), newPerDay: 8,
      remind: { on: false, time: '20:30' }, commute: '08:10', voice: '', rate: 0.95, haptics: true,
      autoSpeak: true, guardianKey: '', uiHints: {},
    },
    days: {}, srs: {}, myWords: [], mistakes: {}, seen: {}, essays: [], drafts: {}, mocks: [], placement: [],
    pod: { pos: {}, done: {}, last: null, subs: [], speed: 1 }, readDone: {},
    stats: { ans: 0, ok: 0, sk: {} }, xp: 0, freezes: 0,
  };
}
function migrate(s) {
  const d = defaultState();
  for (const k of Object.keys(d)) if (s[k] === undefined) s[k] = d[k];
  for (const k of Object.keys(d.settings)) if (s.settings[k] === undefined) s.settings[k] = d.settings[k];
  for (const k of Object.keys(d.pod)) if (s.pod[k] === undefined) s.pod[k] = d.pod[k];
  return s;
}
function loadState() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { console.warn('state load', e); }
  return defaultState();
}
let S = loadState();
let saveTimer = null;
function save(now) {
  clearTimeout(saveTimer);
  const f = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('save', e); } syncReminder(); };
  if (now) f(); else saveTimer = setTimeout(f, 300);
}
window.addEventListener('pagehide', () => save(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
function day(d = today()) { return S.days[d] || (S.days[d] = { t: {}, sec: 0, words: 0 }); }

/* ============ IndexedDB (reminder state for the service worker + recordings) ============ */
const IDB = {
  p: null,
  open() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('no idb'));
    if (!this.p) this.p = new Promise((res, rej) => {
      const r = indexedDB.open('english-daily', 1);
      r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); if (!db.objectStoreNames.contains('rec')) db.createObjectStore('rec', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return this.p;
  },
  async tx(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => { const t = db.transaction(store, mode); const st = t.objectStore(store); const out = fn(st); t.oncomplete = () => res(out ? out.result : undefined); t.onerror = () => rej(t.error); });
  },
  put(store, val, key) { return this.tx(store, 'readwrite', st => key === undefined ? st.put(val) : st.put(val, key)); },
  get(store, key) { return this.tx(store, 'readonly', st => st.get(key)); },
  all(store) { return this.tx(store, 'readonly', st => st.getAll()); },
  del(store, key) { return this.tx(store, 'readwrite', st => st.delete(key)); },
};
function syncReminder() {
  const r = S.settings.remind;
  const e = Engine.nextExam();
  IDB.put('kv', { on: !!r.on && !(typeof Widget !== 'undefined' && Widget.linked()), time: r.time, lastDone: Engine.lastDoneDay(), streak: Engine.streak().n, freezes: S.freezes, exam: e ? { name: e.name, date: e.date } : null, updated: Date.now() }, 'reminder').catch(() => {});
}

/* ============ icons (SF-Symbols-like line icons, 24px grid) ============ */
const ICONS = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  calendar: '<rect x="3.5" y="4.5" width="17" height="16" rx="3.5"/><path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17"/><path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" stroke-width="2.6"/>',
  books: '<path d="M4 4.5h4.5v15H4zM10.5 4.5H15v15h-4.5z"/><path d="m16.6 5.6 3.9-1 3 14.4-3.9 1z" transform="translate(-2 .4)"/>',
  person: '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.5 20.2c.9-3.9 4-5.9 7.5-5.9s6.6 2 7.5 5.9"/>',
  headphones: '<path d="M3.5 17v-4.5a8.5 8.5 0 0 1 17 0V17"/><rect x="3.5" y="13.5" width="4.5" height="7" rx="2"/><rect x="16" y="13.5" width="4.5" height="7" rx="2"/>',
  book: '<path d="M12 6.5C10.3 5 7.9 4.3 3.5 4.5v14c4.4-.2 6.8.5 8.5 2 1.7-1.5 4.1-2.2 8.5-2v-14c-4.4-.2-6.8.5-8.5 2z"/><path d="M12 6.5v14"/>',
  pencil: '<path d="M15.5 4.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/><path d="M13.5 6.5l3 3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  cards: '<rect x="3.5" y="7" width="13" height="13.5" rx="2.5"/><path d="M8 3.5h10a2.5 2.5 0 0 1 2.5 2.5v10"/>',
  waveform: '<path d="M3 12h1.5M7 8.5v7M10.5 5v14M14 8v8M17.5 10v4M21 12h0"/>',
  swap: '<path d="M7 4.5 3.5 8 7 11.5M3.5 8h13M17 12.5l3.5 3.5-3.5 3.5M20.5 16h-13"/>',
  textformat: '<path d="M4 18.5 9 5.5l5 13M5.8 14h6.4"/><path d="M15.5 13.5c.6-1 1.6-1.5 2.7-1.5 1.6 0 2.8.9 2.8 2.6v3.9M21 16.3c-.9-.5-1.7-.7-2.6-.7-1.5 0-2.9.6-2.9 1.6 0 1.1 1 1.6 2 1.6 1.2 0 2.4-.6 3.5-1.6"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r=".6" fill="currentColor"/><circle cx="4.8" cy="12" r=".6" fill="currentColor"/><circle cx="4.8" cy="17.5" r=".6" fill="currentColor"/>',
  brackets: '<path d="M8 4H5.5v16H8M16 4h2.5v16H16"/><path d="M10 12h4"/>',
  puzzle: '<path d="M10 3.5h-4.5a2 2 0 0 0-2 2V10h1.3a2 2 0 1 1 0 4H3.5v4.5a2 2 0 0 0 2 2H10v-1.3a2 2 0 1 1 4 0v1.3h4.5a2 2 0 0 0 2-2V14h-1.3a2 2 0 1 1 0-4h1.3V5.5a2 2 0 0 0-2-2H14v1.3a2 2 0 1 1-4 0z"/>',
  refresh: '<path d="M20 11.5a8 8 0 1 0-2.4 5.9"/><path d="M20.5 4.5v6h-6"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  gauge: '<path d="M4.2 17.5a8.5 8.5 0 1 1 15.6 0"/><path d="m12 14 4.2-4.2"/><circle cx="12" cy="14" r="1.3" fill="currentColor"/>',
  seal: '<path d="M12 2.8l2.1 1.6 2.6-.2.9 2.5 2.3 1.2-.4 2.6 1.4 2.2-1.6 2 .2 2.6-2.5.9-1.2 2.3-2.6-.4L12 21.2l-2-1.6-2.6.2-.9-2.5-2.3-1.2.4-2.6L3.2 12l1.6-2-.2-2.6 2.5-.9 1.2-2.3 2.6.4z"/><path d="m8.7 12.2 2.2 2.2 4.4-4.6"/>',
  chart: '<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  flame: '<path d="M12 21.5c-4 0-7-2.8-7-6.6 0-3.2 2.1-5.3 3.6-6.9.5 1.6 1.4 2.6 2.4 3C10.4 7.5 11.6 4.6 14 2.5c.4 3.1 1.9 5 3.4 6.8 1 1.3 1.6 2.8 1.6 4.9 0 4.2-3 7.3-7 7.3z" fill="currentColor" stroke="none"/>',
  flameO: '<path d="M12 21.5c-4 0-7-2.8-7-6.6 0-3.2 2.1-5.3 3.6-6.9.5 1.6 1.4 2.6 2.4 3C10.4 7.5 11.6 4.6 14 2.5c.4 3.1 1.9 5 3.4 6.8 1 1.3 1.6 2.8 1.6 4.9 0 4.2-3 7.3-7 7.3z"/>',
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5"/>',
  play: '<path d="M7.5 4.8v14.4c0 .8.9 1.3 1.6.9l11.3-7.2c.6-.4.6-1.4 0-1.8L9.1 3.9c-.7-.4-1.6.1-1.6.9z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.3" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.3" fill="currentColor" stroke="none"/>',
  back15: '<path d="M4.5 12.5A7.5 7.5 0 1 0 7 6.9"/><path d="M7.6 3.2 6.6 7.2l4 1" /><text x="12" y="15.6" text-anchor="middle" font-size="6.8" font-weight="700" fill="currentColor" stroke="none" font-family="InterVar,Roboto,sans-serif">15</text>',
  fwd30: '<path d="M19.5 12.5A7.5 7.5 0 1 1 17 6.9"/><path d="M16.4 3.2l1 4-4 1"/><text x="12" y="15.6" text-anchor="middle" font-size="6.8" font-weight="700" fill="currentColor" stroke="none" font-family="InterVar,Roboto,sans-serif">30</text>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevL: '<path d="m15 18.5-6.5-6.5L15 5.5"/>',
  chevR: '<path d="m9 5.5 6.5 6.5L9 18.5"/>',
  chevD: '<path d="m5.5 9 6.5 6.5L18.5 9"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkC: '<circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="none"/><path d="m7.8 12.3 2.8 2.8 5.6-5.8" stroke="#fff" stroke-width="2.2"/>',
  xC: '<circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="none"/><path d="M9 9l6 6M15 9l-6 6" stroke="#fff" stroke-width="2.2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1h-.2a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5v-.2a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  bell: '<path d="M6 9.5a6 6 0 0 1 12 0c0 5.5 2.5 7.5 2.5 7.5h-17S6 15 6 9.5z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.3 6.2a8.5 8.5 0 0 1 0 11.6"/>',
  turtle: '<path d="M4.5 15.5c0-4 3.3-7.5 7.5-7.5s7.5 3.5 7.5 7.5z"/><path d="M19.5 13.5h1.3a1.7 1.7 0 0 0 0-3.4h-1.6M7 15.5v2.5M17 15.5v2.5"/>',
  star: '<path d="m12 3.2 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.8z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 6.5h16M9.5 6.5V4.5h5v2M18 6.5l-.9 12.6a2 2 0 0 1-2 1.9H8.9a2 2 0 0 1-2-1.9L6 6.5M10 11v6M14 11v6"/>',
  down: '<path d="M12 3.5v12M7 10.5l5 5 5-5M4.5 20.5h15"/>',
  up: '<path d="M12 20.5v-12M7 13.5l5-5 5 5M4.5 3.5h15"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  ext: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M17.5 13.5v4.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2H11"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>',
  news: '<rect x="3.5" y="4.5" width="14" height="15" rx="2"/><path d="M17.5 8.5h3v9a2 2 0 0 1-4 0M7 8.5h7M7 12h7M7 15.5h4.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.7-4.7"/>',
  sparkles: '<path d="M10 3.5l1.6 4.4L16 9.5l-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6z"/><path d="M18 14l.8 2.2 2.2.8-2.2.8L18 20l-.8-2.2-2.2-.8 2.2-.8z"/>',
  bulb: '<path d="M9 17.5h6M10 21h4"/><path d="M12 3a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.6v1.1h6v-1.1c0-.6.3-1.2.8-1.6A6.5 6.5 0 0 0 12 3z"/>',
  repeat: '<path d="M16.5 3.5l3 3-3 3"/><path d="M4.5 11.5v-1a4 4 0 0 1 4-4h11M7.5 20.5l-3-3 3-3"/><path d="M19.5 12.5v1a4 4 0 0 1-4 4h-11"/>',
  gauge2: '<path d="M12 21a8.5 8.5 0 1 1 8.5-8.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8h.01" stroke-width="2.4"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.5 18.5h3"/>',
  quote: '<path d="M9.5 7H6a1.5 1.5 0 0 0-1.5 1.5V12A1.5 1.5 0 0 0 6 13.5h2.5V15c0 1.4-.8 2.3-2.5 2.6M19 7h-3.5a1.5 1.5 0 0 0-1.5 1.5V12a1.5 1.5 0 0 0 1.5 1.5H18V15c0 1.4-.8 2.3-2.5 2.6"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"/>',
  trophy: '<path d="M8 20.5h8M12 16.5v4M7 3.5h10v5.5a5 5 0 0 1-10 0z"/><path d="M17 5.5h3v1.5a3.5 3.5 0 0 1-3.2 3.5M7 5.5H4v1.5a3.5 3.5 0 0 0 3.2 3.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  speed: '<path d="M5 18a8.5 8.5 0 1 1 14 0"/><path d="M12 13.5l3.5-4"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ============ feedback ============ */
function toast(msg, ic) {
  const t = $('#toast');
  t.innerHTML = (ic ? icon(ic) : '') + `<span>${esc(msg)}</span>`;
  t.classList.add('on'); clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), 2300);
}
const buzz = p => { if (S.settings.haptics && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ignore */ } };

/* ============ navigation: tab roots + pushed pages + sheets, wired to the Android back button ============ */
const NAV = { tab: 'today', stack: [], pendingTab: null };
const TABS = {}; // filled in screens.js
const SHEETS = [];
const GLOBAL_ACTS = {};

function topPage() { return NAV.stack[NAV.stack.length - 1] || TABS[NAV.tab]; }
function render(anim) {
  const page = topPage(); if (!page) return;
  const pushed = NAV.stack.length > 0;
  document.body.classList.toggle('immersive', !!(pushed && page.immersive));
  const view = $('#view');
  if (view.__page && view.__page.unmount) try { view.__page.unmount(); } catch (e) { console.warn(e); }
  const el = document.createElement('div');
  el.className = 'screen' + (pushed ? (page.immersive ? ' act' : ' pushed') : '') + (anim ? ' ' + anim : '');
  let html = '';
  try { html = page.render(); } catch (e) { console.error(e); html = `<div class="empty">${icon('info')}<br>页面出错了：${esc(e.message)}</div>`; }
  if (pushed && !page.immersive) html = navbarHTML(page) + html;
  el.innerHTML = html;
  view.replaceChildren(el); view.__page = page; page.el = el;
  hydrateIcons(el);
  if (page.mount) try { page.mount(el); } catch (e) { console.error(e); }
  if (pushed && !page.immersive) watchLargeTitle(el);
  window.scrollTo(0, page.scrollY || 0);
  updateTabbar();
}
function rerender(toTop) { const p = topPage(); if (p) { p.scrollY = toTop ? 0 : window.scrollY; render(); } }
function navbarHTML(page) {
  const prev = NAV.stack.length > 1 ? NAV.stack[NAV.stack.length - 2] : TABS[NAV.tab];
  const backLabel = esc((prev && (prev.short || prev.title)) || '返回');
  return `<header class="navbar"><button class="nb-back" data-act="back">${icon('chevL')}<span>${backLabel}</span></button><div class="nb-title">${esc(page.title || '')}</div><div class="nb-right">${page.navRight || ''}</div></header>`;
}
function watchLargeTitle(el) {
  const nb = $('.navbar', el), lt = $('.lt', el);
  if (!nb) return;
  if (!lt) { nb.classList.add('solid'); return; }
  const io = new IntersectionObserver(([e]) => nb.classList.toggle('solid', !e.isIntersecting), { rootMargin: '-50px 0px 0px 0px' });
  io.observe(lt);
}
function push(page) {
  const cur = topPage(); if (cur) cur.scrollY = window.scrollY;
  page.scrollY = 0;
  NAV.stack.push(page);
  history.pushState({ d: NAV.stack.length }, '');
  render('enter');
}
function replaceTop(page) {
  const old = NAV.stack.pop(); if (old && old.destroy) try { old.destroy(); } catch (e) { console.warn(e); }
  page.scrollY = 0; NAV.stack.push(page); render('fade');
}
function back() { history.back(); }
function popTo(depth) { const n = NAV.stack.length - depth; if (n > 0) history.go(-n); }
window.addEventListener('popstate', ev => {
  if (SHEETS.length) { closeSheetNow(); return; }
  const d = (ev.state && ev.state.d) || 0;
  let changed = false;
  while (NAV.stack.length > d) { const p = NAV.stack.pop(); changed = true; if (p.destroy) try { p.destroy(); } catch (e) { console.warn(e); } }
  if (NAV.pendingTab) { NAV.tab = NAV.pendingTab; NAV.pendingTab = null; TABS[NAV.tab].scrollY = 0; render('fade'); return; }
  if (changed) render('back');
});
function setTab(t) {
  if (!TABS[t]) return;
  if (NAV.stack.length) { NAV.pendingTab = t; history.go(-NAV.stack.length); return; }
  if (NAV.tab === t) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  TABS[NAV.tab].scrollY = window.scrollY;
  NAV.tab = t; render('fade');
}
function updateTabbar() {
  $$('#tabbar .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === NAV.tab));
}
function hydrateIcons(root) { $$('[data-icon]', root).forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); }); }

/* sheets */
function openSheet({ title = '', html = '', mount, onClose, acts, cls = '' }) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-bg"></div><div class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grabber"></div>${title ? `<div class="sheet-h"><h2>${esc(title)}</h2><button class="nb-close" data-act="sheet-close" aria-label="关闭">${icon('x')}</button></div>` : ''}<div class="sheet-body">${html}</div></div>`;
  $('#sheets').appendChild(wrap);
  const s = { wrap, onClose, acts: acts || {}, body: $('.sheet-body', wrap) };
  SHEETS.push(s);
  history.pushState({ d: NAV.stack.length, sheet: SHEETS.length }, '');
  $('.sheet-bg', wrap).addEventListener('click', closeSheet);
  dragToClose(s);
  hydrateIcons(wrap);
  if (mount) mount(s.body, s);
  return s;
}
function closeSheet() { if (SHEETS.length) history.back(); }
function closeSheetNow() {
  const s = SHEETS.pop(); if (!s) return;
  s.wrap.classList.add('closing'); $('.sheet', s.wrap).classList.add('closing');
  setTimeout(() => s.wrap.remove(), 240);
  if (s.onClose) try { s.onClose(); } catch (e) { console.warn(e); }
}
function dragToClose(s) {
  const sheet = $('.sheet', s.wrap); let y0 = null, dy = 0;
  sheet.addEventListener('touchstart', e => { if (sheet.scrollTop > 0) return; const t = e.target.closest('.grabber,.sheet-h'); if (!t) return; y0 = e.touches[0].clientY; dy = 0; sheet.style.transition = 'none'; }, { passive: true });
  sheet.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sheet.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sheet.addEventListener('touchend', () => { if (y0 === null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 90) closeSheet(); });
}

/* event delegation: sheet acts → page acts → global acts */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const name = el.dataset.act;
  const inSheet = el.closest('.sheet-wrap');
  let fn = null;
  if (inSheet) { const s = SHEETS.find(x => x.wrap === inSheet); fn = s && s.acts[name]; }
  if (!fn) { const p = topPage(); fn = p && p.acts && p.acts[name]; }
  if (!fn) fn = GLOBAL_ACTS[name];
  if (fn) { ev.preventDefault(); try { fn(el, ev); } catch (e) { console.error(e); toast('出错了：' + e.message, 'info'); } }
});
GLOBAL_ACTS.back = () => back();
GLOBAL_ACTS['sheet-close'] = () => closeSheet();
GLOBAL_ACTS.ext = el => { const u = el.dataset.url; if (u) window.open(u, '_blank', 'noopener'); };

/* ============ text to speech (Android: Google TTS voices) ============ */
const TTS = {
  voices: [],
  init() {
    if (!('speechSynthesis' in window)) return;
    const load = () => { this.voices = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang)); };
    load(); speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', load) : (speechSynthesis.onvoiceschanged = load);
  },
  ok() { return 'speechSynthesis' in window; },
  pickVoice() {
    const vs = this.voices; if (!vs.length) return null;
    return vs.find(v => v.voiceURI === S.settings.voice) || vs.find(v => /en[-_]GB/i.test(v.lang) && /google|natural|neural/i.test(v.name)) || vs.find(v => /en[-_]GB/i.test(v.lang)) || vs.find(v => /en[-_]US/i.test(v.lang)) || vs[0];
  },
  speak(text, opt = {}) {
    if (!this.ok()) { toast('这个浏览器不支持朗读'); return null; }
    if (typeof Player !== 'undefined' && Player.playing()) Player.pause();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = opt.voice || this.pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = opt.rate || S.settings.rate || 0.95; u.pitch = opt.pitch || 1;
    if (opt.onend) { u.onend = opt.onend; u.onerror = opt.onend; }
    speechSynthesis.speak(u);
    return u;
  },
  stop() { try { if (this.ok()) speechSynthesis.cancel(); } catch (e) { /* ignore */ } },
};

/* ============ answer checking ============ */
function norm(s) {
  return String(s || '').toLowerCase()
    .replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"')
    .replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not')
    .replace(/n't\b/g, ' not').replace(/'re\b/g, ' are').replace(/'m\b/g, ' am').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will')
    .replace(/\bcan not\b/g, 'cannot')
    .replace(/[.,!?;:"()]/g, ' ').replace(/\s+/g, ' ').trim();
}
const accepts = (user, answers) => { const u = norm(user); return !!u && answers.some(a => norm(a) === u); };
function wordDiff(expected, typed) {
  const tok = s => String(s).replace(/[‘’]/g, "'").split(/\s+/).filter(Boolean);
  const clean = w => w.toLowerCase().replace(/[^a-z0-9']/g, '');
  const E = tok(expected), T = tok(typed);
  const e = E.map(clean), t = T.map(clean);
  const n = e.length, m = t.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = e[i] === t[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0, hit = 0;
  while (i < n && j < m) {
    if (e[i] === t[j]) { out.push(`<span class="ok">${esc(E[i])}</span>`); hit++; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { out.push(`<span class="miss">${esc(E[i])}</span>`); i++; }
    else { out.push(`<span class="extra">${esc(T[j])}</span>`); j++; }
  }
  while (i < n) out.push(`<span class="miss">${esc(E[i++])}</span>`);
  while (j < m) out.push(`<span class="extra">${esc(T[j++])}</span>`);
  return { html: out.join(' '), score: n ? hit / n : 0 };
}

/* ============ small UI builders ============ */
function ringsSVG(vals) {
  const R = [57, 42, 27], W = 13.5, C = ['var(--r1)', 'var(--r2)', 'var(--r3)'];
  let s = '<svg viewBox="0 0 132 132" aria-hidden="true">';
  R.forEach((r, i) => {
    const c = 2 * Math.PI * r, v = clamp(vals[i] || 0, 0, 1);
    s += `<circle cx="66" cy="66" r="${r}" stroke="${C[i]}" stroke-opacity=".18" stroke-width="${W}"/>`;
    s += `<circle class="rp" cx="66" cy="66" r="${r}" stroke="${C[i]}" stroke-width="${W}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${c.toFixed(2)}" data-off="${(c * (1 - v)).toFixed(2)}"${v <= 0 ? ' stroke-opacity="0"' : ''}/>`;
  });
  return s + '</svg>';
}
function animateRings(el) { requestAnimationFrame(() => requestAnimationFrame(() => $$('.rp', el).forEach(c => { c.style.strokeDashoffset = c.dataset.off; }))); }
const row = ({ ic, color, t1, t2, val, act, data = '', chev = true, tag = 'button', cls = '' }) =>
  `<${tag} class="row${ic ? ' ic' : ''} ${cls}" ${act ? `data-act="${act}"` : ''} ${data}>${ic ? `<span class="ico c-${color || 'blue'}">${icon(ic)}</span>` : ''}<span class="tx"><span class="t1">${t1}</span>${t2 ? `<span class="t2">${t2}</span>` : ''}</span>${val !== undefined && val !== '' ? `<span class="val">${val}</span>` : ''}${chev ? `<span class="chev">${icon('chevR')}</span>` : ''}</${tag}>`;
const group = rows => `<div class="group">${rows.join('')}</div>`;
const sec = (title, body, extra = '') => `<section class="sec">${title ? `<div class="sh"><h2>${title}</h2>${extra}</div>` : ''}${body}</section>`;
const largeTitle = (t, eyebrow = '', right = '') => `<div class="hdr"><div>${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1 class="lt">${t}</h1></div>${right}</div>`;

/* time tracking for activities (counts only while the page is visible, capped) */
function startClock() {
  let last = Date.now(), total = 0, alive = true;
  const tick = () => { if (!alive) return; const now = Date.now(); if (!document.hidden) total += Math.min(now - last, 60000); last = now; };
  const iv = setInterval(tick, 5000);
  const vis = () => { last = Date.now(); };
  document.addEventListener('visibilitychange', vis);
  return { stop() { if (!alive) return Math.round(total / 1000); tick(); alive = false; clearInterval(iv); document.removeEventListener('visibilitychange', vis); const sec = Math.round(total / 1000); addStudySeconds(Math.min(sec, 45 * 60)); return sec; }, peek() { tick(); return Math.round(total / 1000); } };
}
function addStudySeconds(sec) { if (sec > 0) { day().sec += sec; save(); } }

/* building blocks: navigation, sheets, springs, icons, small components */
import { h, html, render, useState, useReducer, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from './lib/preact.js';
import { S, subscribe, track } from './store.js';
import { clip, play, speak, stopClip, player } from './audio.js';
import { load, peek } from './content.js';
import { clamp, clock, webUrl } from './util.js';
export { h, html, render, useState, useReducer, useEffect, useLayoutEffect, useRef, useMemo, useCallback };

/* ---------- hooks ---------- */
export const useRedraw = () => useReducer(x => x + 1, 0)[1];
export function useStore() { const f = useRedraw(); useEffect(() => subscribe(f), []); return S; }
export function usePlayer() { const f = useRedraw(); useEffect(() => player.on(f), []); return player; }
export function useClip() { const f = useRedraw(); useEffect(() => { clip.subs.add(f); return () => clip.subs.delete(f); }, []); return clip.on; }
/* data files: [data, error, retry] */
export function useData(...names) {
  const f = useRedraw(), [err, setErr] = useState(null), key = names.join();
  const go = useCallback(() => { setErr(null); Promise.all(names.map(load)).then(f, setErr); }, [key]);
  useEffect(() => { if (names.some(n => !peek(n))) go(); }, [key]);
  return [names.every(n => peek(n)) ? names.map(peek) : null, err, go];
}
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const buzz = p => { if (S.settings.haptics && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* unsupported */ } };

/* study time per strand: counts only while the screen is on and you did something in the last minute; audio counts itself */
let strand = null, touched = Date.now(); export const touch = () => { touched = Date.now(); };       // speaking counts too, even with your hands still
export function useStrand(k) { useEffect(() => { const old = strand; strand = k; return () => { strand = old; }; }, [k]); }
if (typeof window !== 'undefined') {
  for (const e of ['pointerdown', 'keydown', 'scroll', 'pointermove']) addEventListener(e, touch, { passive: true, capture: true });
  setInterval(() => { if (strand && !document.hidden && Date.now() - touched < 6e4 && !player.playing) track(strand, 1); }, 1000);
}

/* the screen stays on while you read along, look at questions or speak without touching it */
export function useAwake(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return; let lock = null, live = true;
    const get = () => { if (live && !document.hidden) navigator.wakeLock.request('screen').then(l => { if (live) lock = l; else l.release(); }).catch(() => {}); };
    get(); document.addEventListener('visibilitychange', get);
    return () => { live = false; document.removeEventListener('visibilitychange', get); if (lock) lock.release().catch(() => {}); };
  }, [!!on]);
}

/* ---------- spring: starts from the current value, keeps velocity, can be caught at any moment ---------- */
export function spring(from, to, { v = 0, response = 0.34, damping = 1, step, done } = {}) {
  let x = from, id, last = 0; const w = 2 * Math.PI / response, me = { get x() { return x; }, get v() { return v; }, stop() { cancelAnimationFrame(id); } };
  if (reduced()) { x = to; step(to); if (done) done(); return me; }
  const tick = t => {
    const dt = last ? Math.min(0.032, (t - last) / 1000) : 0.008; last = t;
    for (let i = 0; i < 4; i++) { const a = -w * w * (x - to) - 2 * damping * w * v; v += a * dt / 4; x += v * dt / 4; }
    if (Math.abs(x - to) < 0.4 && Math.abs(v) < 12) { x = to; step(to); if (done) done(); return; }
    step(x); id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick); return me;
}
/* pointer velocity over the last 80 ms */
export function tracker() { let p = []; return { add(x) { const t = performance.now(); p.push([t, x]); while (p.length > 2 && t - p[0][0] > 80) p.shift(); }, get v() { if (p.length < 2) return 0; const a = p[0], b = p[p.length - 1], dt = b[0] - a[0]; return dt > 0 && performance.now() - b[0] < 90 ? (b[1] - a[1]) / dt * 1000 : 0; } }; }
export const project = v => v / 1000 * 0.998 / (1 - 0.998) * 0.4;

/* ---------- navigation: the address is the screen, so Android's back button just works ---------- */
const parse = () => { const [p, q] = (location.hash.replace(/^#/, '') || '/').split('?'); return { path: p || '/', q: Object.fromEntries(new URLSearchParams(q || '')) }; };
export const nav = { path: '/', q: {}, i: 0, dir: '', key: 0, scroll: {}, subs: new Set() };
const sheets = []; let drawSheets = () => {}, opener = null;
const emit = () => nav.subs.forEach(f => f());
export function startNav() {
  history.scrollRestoration = 'manual'; nav.i = (history.state && history.state.i) || 0; Object.assign(nav, parse()); history.replaceState({ i: nav.i }, '');
  addEventListener('popstate', e => {
    const i = (e.state && e.state.i) || 0; if (homing) { homing = false; if (parse().path !== '/') history.replaceState({ i }, '', '#/'); }
    if (sheets.length && i < nav.i) { nav.i = i; const s = sheets.pop(); s.out(); if (s.onClose) s.onClose(); if (s.then) s.then(); return; }
    nav.scroll[nav.i] = scrollY; nav.dir = i < nav.i ? 'back' : 'fwd'; nav.i = i; Object.assign(nav, parse()); nav.key++; stopClip(); emit();
  });
  addEventListener('hashchange', () => { const p = parse(); if (p.path !== nav.path || JSON.stringify(p.q) !== JSON.stringify(nav.q)) { Object.assign(nav, p, { dir: 'fwd', key: nav.key + 1 }); emit(); } });
}
export function go(to, { replace = false } = {}) {
  nav.scroll[nav.i] = scrollY; if (!replace) { nav.i++; delete nav.scroll[nav.i]; } history[replace ? 'replaceState' : 'pushState']({ i: nav.i }, '', '#' + to);
  Object.assign(nav, parse(), { dir: replace ? '' : 'fwd', key: nav.key + 1 }); stopClip(); emit();
}
/* straight back to today, however deep you are */
let homing = false;
export function home() { if (nav.path === '/') return; if (nav.i > 0) { homing = true; history.go(-nav.i); } else go('/', { replace: true }); }
export function back() { if (nav.i > 0) history.back(); else go('/', { replace: true }); }
/* tabs: going back from any tab leads to 今天 */
export function tab(to) { if (nav.path === to) { scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); return; } if (to === '/') { nav.i > 0 ? back() : go('/', { replace: true }); return; } go(to, { replace: nav.path !== '/' }); }

/* ---------- screens ---------- */
const THEME = { field: ['#a3c1ad', '#153129'], page: ['#ffffff', '#000000'], wash: ['#eff4f1', '#0f1613'] };
export const dark = () => S.settings.theme === 'dark' || (S.settings.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
let tone = 'page';
export function paint(t = tone) { tone = t; const d = dark(); document.documentElement.dataset.theme = d ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = THEME[t][d ? 1 : 0]; }
let screens = 0;
export function Screen({ tone: t = 'page', cls = '', children }) {
  const ref = useRef(), last = useRef();
  /* when the button you pressed goes away (answer shown, next question), a keyboard or screen reader stays in the content */
  useLayoutEffect(() => { const f = e => { last.current = e.target; }; ref.current.addEventListener('focusin', f); }, []);
  useEffect(() => { const e = last.current; if (!e || (e.isConnected && !e.disabled) || sheets.length || document.activeElement !== document.body) return; last.current = null; const m = ref.current.querySelector('main'); if (m) { if (!m.hasAttribute('tabindex')) m.tabIndex = -1; m.focus({ preventScroll: true }); } });
  useLayoutEffect(() => { paint(t); document.body.style.background = t === 'wash' || (t === 'field' && cls === 'session') ? `var(--${t})` : ''; scrollTo(0, nav.dir === 'back' ? nav.scroll[nav.i] || 0 : 0); const el = ref.current.querySelector('h1'); if ((nav.key || screens++) && el) { el.tabIndex = -1; el.focus({ preventScroll: true }); } }, []);
  return html`<div ref=${ref} class=${`screen ${nav.dir} t-${t} ${cls}`}>${children}</div>`;
}
/* a page inside a tab: back button, title that moves into the bar when you scroll */
export function Page({ title, en, sub, right, tone: t, children, cls = '' }) {
  const [up, setUp] = useState(false);
  useEffect(() => { const f = () => setUp(scrollY > 54); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return html`<${Screen} tone=${t}><header class="bar"><div><button class="ib" onClick=${back} aria-label="返回"><${I} n="back" /></button><div class=${`t ${up ? 'on' : ''} ${en ? 'en' : ''}`} aria-hidden="true">${title}</div>${right || html`<span style="width:48px"></span>`}</div></header>
    <main class=${`wrap with-tabs ${cls}`}><div class="head" style="padding-top:2px"><h1 class=${en ? 'en' : ''}>${title}</h1>${sub && html`<p>${sub}</p>`}</div>${children}</main></${Screen}>`;
}
/* full-screen activity: close, progress line, content, action */
export function Session({ at = 0, label = '', h, right, foot, tone: t = 'page', children, body, onClose = back, scroller }) {
  return html`<${Screen} tone=${t} cls="session"><header class="bar" style="position:relative"><div><button class="ib" onClick=${onClose} aria-label="关闭"><${I} n="close" /></button>
    <div class="pl" role="progressbar" aria-label=${label || '进度'} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(at * 100)}><i style=${`width:${clamp(at, 0, 1) * 100}%`}></i><u style=${`left:calc(9px + (100% - 18px) * ${clamp(at, 0, 1)})`}></u></div>${right || html`<span style="width:8px"></span>`}</div></header>
    <main class="body" ref=${scroller} tabindex="0">${h && html`<h1 class="sr">${h}</h1>`}<div class="wrap" style=${body || ''}>${children}</div></main>${foot && html`<footer class="foot"><div class="wrap">${foot}</div></footer>`}</${Screen}>`;
}
export const Loading = ({ err, retry, what = '内容' }) => err ? html`<div class="empty"><h2>${what}没有加载出来</h2><p class="quiet">${navigator.onLine ? '可能是网络不稳定。' : '手机现在没有网络。'}</p><button class="btn soft" style="margin-top:18px" onClick=${retry}>重新加载</button></div>` : html`<div class="loading" role="status">正在加载${what}</div>`;

/* ---------- sheets: drag down to close ---------- */
export function sheet(view, { title = '', onClose } = {}) {
  if (!sheets.length) opener = document.activeElement;
  sheets.push({ view, title, onClose, id: Math.random(), out() {} }); nav.i++; history.pushState({ i: nav.i, sheet: 1 }, '', location.href); shown = [...shown, sheets[sheets.length - 1]]; drawSheets(); stopClip(); lift();
}
export function closeSheet(then) { const s = sheets[sheets.length - 1]; if (!s) { if (then) then(); return; } if (then) s.then = then; history.back(); }
export const sheetOpen = () => sheets.length > 0;
let shown = [];
function Sheet({ s }) {
  const el = useRef(), shade = useRef(), m = useRef({ y: 0, a: null });
  const put = y => { m.current.y = y; const H = el.current ? el.current.offsetHeight : 1; if (!el.current) return; el.current.style.transform = `translateY(${y}px)`; shade.current.style.opacity = clamp(1 - y / H, 0, 1); };
  const run = (to, o = {}) => { if (m.current.a) m.current.a.stop(); m.current.a = spring(m.current.y, to, { step: put, ...o }); };
  useLayoutEffect(() => {
    put(el.current.offsetHeight); run(0, { response: 0.36 }); el.current.focus({ preventScroll: true });
    s.out = () => { run(el.current ? el.current.offsetHeight + 20 : 0, { v: m.current.v || 0, response: 0.3, done: () => { shown = shown.filter(x => x !== s); drawSheets(); if (!shown.length && opener && opener.isConnected) { document.getElementById('app').inert = false; opener.focus({ preventScroll: true }); } } }); };
  }, []);
  const down = e => { if (e.target.closest('button')) return; const t = tracker(), y0 = e.clientY - m.current.y; if (m.current.a) m.current.a.stop(); const g = e.currentTarget; g.setPointerCapture(e.pointerId); t.add(e.clientY);
    const move = x => { t.add(x.clientY); const y = x.clientY - y0; put(y < 0 ? y * 0.2 : y); };
    const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); const v = t.v, H = el.current.offsetHeight; if (m.current.y + project(v) > H * 0.5) { m.current.v = v; closeSheet(); } else run(0, { v, damping: 0.86, response: 0.32 }); };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); };
  return html`<div><div class="shade" ref=${shade} onClick=${() => closeSheet()}></div><div class="sheet" ref=${el} role="dialog" aria-modal="true" aria-label=${s.title || '详情'} tabindex="-1"><div class="grab" onPointerDown=${down}>${s.title && html`<h2>${s.title}</h2>`}</div><div class="in">${typeof s.view === 'function' ? html`<${s.view} close=${closeSheet} />` : s.view}</div></div></div>`;
}
export function Sheets() {
  const f = useRedraw(); drawSheets = f; useStore();
  useEffect(() => { const k = e => { if (e.key === 'Escape' && sheets.length) closeSheet(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useLayoutEffect(() => { const a = document.getElementById('app'); if (a) a.inert = sheets.length > 0; document.documentElement.style.overflow = sheets.length ? 'hidden' : ''; });
  return shown.map(s => html`<${Sheet} key=${s.id} s=${s} />`);
}

/* ---------- toast ---------- */
/* a message never covers the buttons of a sheet: while one is open it appears at the top */
const lift = () => document.getElementById('toast').classList.toggle('up', sheets.length > 0);
let toastTimer = null;
export function toast(msg, action, fn, ms = 0) {
  const t = document.getElementById('toast'); t.textContent = ''; const s = document.createElement('span'); s.textContent = msg; t.append(s);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { t.classList.remove('on'); fn(); }; t.append(b); }
  const foot = document.querySelector('.session .foot'); t.style.bottom = foot ? foot.offsetHeight + 8 + 'px' : ''; lift(); t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms || (action ? 6000 : 2600));
}
clip.offline = () => toast('没有网络，这段音频还没下载');

/* ---------- icons: one 24 px grid, 2 px line ---------- */
const P = {
  close: 'M6 6l12 12M18 6 6 18', back: 'M15 5l-7 7 7 7', go: 'M9 5l7 7-7 7', down: 'M6 9l6 6 6-6', check: 'M5 12.500l4.500 4.500L19 7.500', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  play: '<path class="f" d="M7.500 5.200v13.600a1 1 0 0 0 1.530.850l10.900-6.800a1 1 0 0 0 0-1.700L9.030 4.350a1 1 0 0 0-1.530.850z"/>', pause: '<path class="f" d="M7 4.500h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM14 4.500h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"/>', stop: '<rect class="f" x="6" y="6" width="12" height="12" rx="2.500"/>',
  b10: '<path d="M5.200 8A8.500 8.500 0 1 1 3.500 13M5 3.500V8h4.500"/><path d="M10 10.500v5M13 12v2a1.500 1.500 0 0 0 3 0v-2a1.500 1.500 0 0 0-3 0z" stroke-width="1.700"/>', f10: '<path d="M18.800 8a8.500 8.500 0 1 0 1.700 5M19 3.500V8h-4.500"/><path d="M8.500 10.500v5M11.500 12v2a1.500 1.500 0 0 0 3 0v-2a1.500 1.500 0 0 0-3 0z" stroke-width="1.700"/>',
  prev: '<path d="M18 6v12l-9-6z" class="f"/><path d="M6 6v12"/>', next: '<path d="M6 6v12l9-6z" class="f"/><path d="M18 6v12"/>', repeat: 'M4 11V9.500A3.500 3.500 0 0 1 7.500 6H19M16 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M8 21l-3-3 3-3',
  sound: '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z" fill="currentColor"/><path class="w" d="M15.500 9a4.200 4.200 0 0 1 0 6"/><path class="w" d="M18 6.300a8 8 0 0 1 0 11.400"/>', phones: '<path d="M4 17v-4a8 8 0 0 1 16 0v4"/><rect x="3.500" y="14" width="4.500" height="6.500" rx="2"/><rect x="16" y="14" width="4.500" height="6.500" rx="2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v2.700M12 18.500v2.700M21.200 12h-2.700M5.500 12H2.800M18.500 5.500l-1.900 1.900M7.400 16.600l-1.900 1.900M18.500 18.500l-1.900-1.900M7.400 7.400 5.500 5.500"/>',
  search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m20 20-4.800-4.800"/>', bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 21h4', cal: '<rect x="4" y="5.500" width="16" height="15" rx="3"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.200 2"/>', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14', ul: 'M12 16V5M7 9l5-5 5 5M5 20h14', trash: 'M5 7h14M10 4h4M7 7l.8 12a1.500 1.500 0 0 0 1.500 1.400h5.400a1.500 1.500 0 0 0 1.500-1.400L17 7M10 11v5.500M14 11v5.500',
  copy: '<rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2.500"/><path d="M15.500 8.500V6A2 2 0 0 0 13.500 4H6a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2.500"/>', pen: 'M4.500 19.500l1-4.200L16.200 4.600a1.700 1.700 0 0 1 2.400 0l.8.8a1.700 1.700 0 0 1 0 2.400L8.700 18.500zM14.500 6.500l3 3', book: 'M12 6.500C10 5 7.500 4.300 3.500 4.500v14.500c4-.2 6.500.5 8.500 2 2-1.500 4.500-2.200 8.500-2V4.500c-4-.2-6.500.5-8.500 2zM12 6.500V21', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3', ext: 'M10 5H6.500A2.500 2.500 0 0 0 4 7.500v10A2.500 2.500 0 0 0 6.500 20h10a2.500 2.500 0 0 0 2.500-2.500V14M14 4h6v6M20 4l-9 9', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.500v.1"/>', reload: 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4v5h-5',
  widget: '<rect x="3.500" y="3.500" width="17" height="10" rx="3"/><path d="M5 18.500h3M10.500 18.500h3M16 18.500h3"/>', ice: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>', eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>', chart: 'M4 19 9.500 12.500l4 3.500L20.500 7.500M15.500 7.500h5v5',
  bus: '<rect x="5" y="3.500" width="14" height="14.500" rx="3"/><path d="M5 11.500h14M8 18v2.500M16 18v2.500"/><path d="M8.700 14.800h.01M15.300 14.800h.01" stroke-width="2.400"/>',
  line: '<path d="M8 3v18"/><circle cx="8" cy="7.500" r="3.200" fill="var(--page)"/><circle cx="8" cy="16.500" r="3.200" fill="currentColor"/><path d="M15 7.500h6M15 16.500h4.500"/>', talk: 'M20.500 11.500a7.500 7.500 0 0 1-7.500 7.500H4.500l1.900-2.900A7.500 7.500 0 1 1 20.500 11.500z', layers: 'M12 3.500 3.500 8l8.500 4.500L20.500 8zM3.500 12.500 12 17l8.500-4.500M3.500 16.800 12 21.300l8.500-4.500', list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.1M4.500 12h.1M4.500 18h.1', zh: '<path d="M4 6h10M9 3.500V6M12 6c-1 4-3.500 7-7.500 9M6 9c1.500 2.500 3.500 4.500 6.500 5.700"/><path d="m12.500 20.500 4-10 4 10M13.900 17.300h5.200"/>',
};
export const I = ({ n, c = '' }) => html`<svg class=${`i ${c}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: P[n].startsWith('<') ? P[n] : `<path d="${P[n]}"/>` }}></svg>`;

/* ---------- components ---------- */
export const Btn = ({ kind = '', icon, children, ...p }) => html`<button class=${`btn ${kind}`} ...${p}>${icon && html`<${I} n=${icon} />`}${children}</button>`;
export function Row({ a, b, v, icon, en, to, onClick, href, go: arrow = true, dim, right, ...p }) {
  const body = html`${icon && html`<${I} n=${icon} c="lead" />`}<span class="tx"><span class=${`a ${en ? 'en' : ''}`} style="display:block">${a}</span>${b && html`<span class="b" style="display:block">${b}</span>`}</span>${v != null && html`<span class="v">${v}</span>`}${right}`;
  if (href) return html`<a class=${`row ${dim ? 'dim' : ''}`} href=${webUrl(href)} target="_blank" rel="noopener" ...${p}>${body}<${I} n="ext" c="go" /></a>`;
  if (to || onClick) return html`<button class=${`row ${dim ? 'dim' : ''}`} onClick=${onClick || (() => go(to))} ...${p}>${body}${arrow && html`<${I} n="go" c="go" />`}</button>`;
  return html`<div class=${`row ${dim ? 'dim' : ''}`} ...${p}>${body}</div>`;
}
export const Switch = ({ a, b, on, set, icon }) => html`<label class="row">${icon && html`<${I} n=${icon} c="lead" />`}<span class="tx"><span class="a" style="display:block">${a}</span>${b && html`<span class="b" style="display:block">${b}</span>`}</span><input type="checkbox" class="sr" checked=${on} onChange=${e => set(e.currentTarget.checked)} role="switch" /><span class="switch" aria-hidden="true"></span></label>`;
export const Seg = ({ of, at, set, label }) => html`<div class="seg" role="group" aria-label=${label}>${of.map(([k, n]) => html`<button class=${k === at ? 'on' : ''} aria-pressed=${k === at} onClick=${() => { if (k !== at) { buzz(6); set(k); } }}>${n}</button>`)}</div>`;
/* English with its phrases marked */
export const Marked = ({ text, spans }) => { const out = []; let i = 0; for (const [a, b] of (spans || []).slice().sort((x, y) => x[0] - y[0])) { if (a > i) out.push(text.slice(i, a)); out.push(html`<mark>${text.slice(a, b)}</mark>`); i = b; } out.push(text.slice(i)); return out; };
/* a phrase taken out of its sentence: first letters stay as a hint */
export const Blanked = ({ text, spans, hint = true }) => { const out = []; let i = 0; for (const [a, b] of (spans || []).slice().sort((x, y) => x[0] - y[0])) { if (a > i) out.push(text.slice(i, a)); out.push(html`<span class="blank" aria-label="空">${text.slice(a, b).split(/(\s+)/).map(w => /^\s*$/.test(w) ? w : (hint ? w[0] : '') + '\u2009·'.repeat(Math.max(1, Math.min(9, w.length - (hint ? 1 : 0)))))}</span>`); i = b; } out.push(text.slice(i)); return out; };
export const Bold = ({ t }) => String(t).split(/\*\*(.+?)\*\*/).map((x, i) => i % 2 ? html`<b>${x}</b>` : x);
/* play a recorded clip, or the phone's voice when there is none */
export const say = (ref, text, rate) => ref ? play(ref, { rate }) : speak(text);
export function Sound({ clip: c, text, label = '听', auto, icon = 'sound' }) { const on = useClip(), k = c ? c.join(':') : 'say:' + text; useEffect(() => { if (auto) say(c, text); }, [k]); return html`<button class=${`sound ${on === k ? 'on' : ''}`} onClick=${e => { e.stopPropagation(); on === k ? stopClip() : say(c, text); }}><${I} n=${icon} />${label}</button>`; }
/* the seek line; marks = station positions in seconds */
export function Seek({ stations = [] }) {
  const p = usePlayer(), ref = useRef(), [drag, setDrag] = useState(null), d = p.dur || 1, t = drag ?? p.time, at = e => { const r = ref.current.getBoundingClientRect(); return clamp((e.clientX - r.left - 12) / (r.width - 24), 0, 1) * d; }, pos = x => `calc(12px + (100% - 24px) * ${clamp(x / d, 0, 1)})`;
  const down = e => { ref.current.setPointerCapture(e.pointerId); setDrag(at(e)); }, move = e => { if (drag != null) setDrag(at(e)); }, up = () => { if (drag != null) { p.seek(drag); setDrag(null); } };
  const key = e => { const s = { ArrowLeft: -5, ArrowRight: 5, PageDown: -30, PageUp: 30 }[e.key]; if (s) { e.preventDefault(); p.skip(s); } };
  return html`<div class="seek" ref=${ref} role="slider" tabindex="0" aria-label="播放位置" aria-valuemin="0" aria-valuemax=${Math.round(d)} aria-valuenow=${Math.round(t)} aria-valuetext=${clock(t)} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${() => setDrag(null)} onKeyDown=${key}><i style=${`width:${pos(t)}`}></i>${stations.map(s => html`<s style=${`left:${pos(s)}`}></s>`)}<b style=${`left:${pos(t)}`}></b></div><div class="times"><span>${clock(t)}</span><span>${clock(d)}</span></div>`;
}
export const Keys = ({ prev, next }) => { const p = usePlayer(); return html`<div class="keys">${prev ? html`<button class="ib" onClick=${prev} aria-label="上一段"><${I} n="prev" /></button>` : html`<button class="ib" onClick=${() => p.skip(-10)} aria-label="后退 10 秒"><${I} n="b10" /></button>`}<button class="bigplay" onClick=${() => { buzz(8); p.toggle(); }} aria-label=${p.playing ? '暂停' : '播放'}><${I} n=${p.playing ? 'pause' : 'play'} /></button>${next ? html`<button class="ib" onClick=${next} aria-label="下一段"><${I} n="next" /></button>` : html`<button class="ib" onClick=${() => p.skip(10)} aria-label="前进 10 秒"><${I} n="f10" /></button>`}</div>`; };
export const SPEEDS = [0.75, 0.85, 1, 1.15, 1.3];
export const Speed = () => { const p = usePlayer(), r = p.rate; return html`<button class="tag num" onClick=${() => { buzz(6); p.setRate(SPEEDS[(SPEEDS.indexOf(r) + 1) % SPEEDS.length] || 1); }} aria-label=${`播放速度 ${r} 倍`}>${r}×</button>`; };
/* a stop that is finished returns to the line */
export const plural = (n, u) => `${n} ${u}`;
export const saveFile = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
export const copyText = t => navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(() => true, () => false) : Promise.resolve(false);

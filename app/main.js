import { html, render, useEffect, useRef, useRedraw, usePlayer, nav, startNav, go, tab, Sheets, I, paint, toast, buzz, Page, Loading, sheetOpen } from './ui.js';
import { S, save, set, coverMissedDays, streak } from './store.js';
import { today } from './dates.js';
import { plan, ahead } from './route.js';
import { player, prefetch } from './audio.js';
import * as content from './content.js';
import { widget, schedule, periodic, mirror } from './remind.js';
import { Today } from './screens/today.js';
import { Recall } from './screens/recall.js';
import { Listen, Study, Shadow, Again, Say, StoryPage } from './screens/episode.js';
import { Mix, Mistakes, Part, Uoe, Cloze, Grammar, GrammarList, Dictation } from './screens/practice.js';
import { Ears, Arrive } from './screens/ears.js';
import { Write, WritingList, Essays, Speak, Oral, Retell, SpeakingList, Says, Tapes } from './screens/output.js';
import { Read, ReadingList, News, Papers, Article } from './screens/reading.js';
import { Lis, ListeningList } from './screens/listening.js';
import { Placement, Mock, Tests, Choose, ExamDay, Guide } from './screens/exam.js';
import { Pods, Pod, Play, Real } from './screens/pods.js';
import { Lib, Deck, Search, Links } from './screens/library.js';
import { Me } from './screens/progress.js';
import { Settings, Remind, Widget, Install, Method, About } from './screens/settings.js';

/* path → screen. Screens in SOLO take the whole display: no tab bar, no mini player */
const SOLO = { '/recall': Recall, '/listen/:n': Listen, '/study/:n': Study, '/shadow/:n': Shadow, '/again/:n': Again, '/say/:n': Say, '/mix': Mix, '/mistakes': Mistakes, '/part/:kind': Part, '/cloze/:id': Cloze, '/grammar/:id': Grammar, '/dictation': Dictation, '/ears': Ears, '/arrive': Arrive, '/write/:pid': Write, '/speak/:part': Speak, '/oral': Oral, '/retell': Retell, '/read/:id': Read, '/lis/:id': Lis, '/article/:src': Article, '/placement': Placement, '/mock/:id': Mock, '/choose': Choose, '/examday': ExamDay, '/play': Play };
const PAGES = { '/': Today, '/lib': Lib, '/me': Me, '/story': StoryPage, '/grammar': GrammarList, '/uoe/:kind': Uoe, '/deck/:id': Deck, '/search': Search, '/links': Links, '/writing': WritingList, '/essays': Essays, '/speaking': SpeakingList, '/says': Says, '/tapes': Tapes, '/texts': ReadingList, '/listening': ListeningList, '/papers': Papers, '/news/:src': News, '/tests': Tests, '/guide': Guide, '/pods': Pods, '/pod/:id': Pod, '/real': Real, '/settings': Settings, '/settings/remind': Remind, '/settings/widget': Widget, '/settings/install': Install, '/settings/method': Method, '/settings/about': About };
const ROUTES = [...Object.entries(SOLO).map(([p, C]) => [p, C, true]), ...Object.entries(PAGES).map(([p, C]) => [p, C, false])], MINE = /^\/(me|settings|essays|says|tapes|tests)/;
/* pages that belong to today's line */
const NOW = ['/', '/real', '/papers'];
const TABS = [['/', 'line', '今天'], ['/lib', 'book', '教材'], ['/me', 'chart', '进度']];
function match(path) { for (const [p, C, solo] of ROUTES) { const a = p.split('/'), b = path.split('/'); if (a.length !== b.length) continue; const o = {}; if (a.every((x, i) => x[0] === ':' ? (o[x.slice(1)] = decodeURIComponent(b[i]), true) : x === b[i])) return [C, o, solo]; } return null; }

function Mini() {
  const p = usePlayer(), i = p.item; if (!i) return null;
  return html`<div class="mini"><button class="open" onClick=${() => go(i.link || '/')} aria-label=${`打开播放器：${i.title}`}><div class="a en">${i.title}</div><div class="b">${i.sub}</div></button><button class="ib" onClick=${() => { buzz(6); p.toggle(); }} aria-label=${p.playing ? '暂停' : '播放'}><${I} n=${p.playing ? 'pause' : 'play'} /></button><button class="ib" onClick=${() => p.stop()} aria-label="关掉播放器"><${I} n="close" /></button><i style=${`width:${p.time / (p.dur || 1) * 100}%`}></i></div>`;
}
const NoPage = () => html`<${Page} title="没有这个页面"><p class="quiet">链接可能是旧版本的。</p><button class="btn" style="margin-top:20px" onClick=${() => go('/', { replace: true })}>回到今天</button></${Page}>`;
function App() {
  const f = useRedraw(), seen = useRef(); seen.current = nav.key; usePlayer();
  useEffect(() => { nav.subs.add(f); if (nav.key !== seen.current) f(); return () => nav.subs.delete(f); }, []);   // a first screen may already have sent you elsewhere
  const [C, o, full] = match(nav.path) || [NoPage, {}, false], mini = player.item && !full;
  document.body.classList.toggle('mini-on', !!mini);
  return html`<${C} key=${nav.key} ...${o} q=${nav.q} />${mini && html`<${Mini} />`}${!full && html`<nav class="tabs" aria-label="主导航">${TABS.map(([p, i, n]) => { const on = p === '/' ? NOW.includes(nav.path) : p === '/me' ? MINE.test(nav.path) : !NOW.includes(nav.path) && !MINE.test(nav.path); return html`<button class=${on ? 'on' : ''} aria-current=${on ? 'page' : undefined} onClick=${() => { buzz(6); tab(p); }}><${I} n=${i} />${n}</button>`; })}</nav>`}`;
}

export async function start() {
  const q = new URLSearchParams(location.search), to = q.get('go'), missing = q.has('missing'), wv = +q.get('w') || 0;
  if (to || q.has('source')) { for (const k of ['go', 'source', 'missing', 'w']) q.delete(k); const s = q.toString(); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash); }
  startNav(); paint('field');
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paint());
  const app = document.getElementById('app');
  try { await content.boot(); } catch (e) { render(html`<div class="wrap" style="padding-top:30vh"><${Loading} err=${e} what="教材" retry=${() => location.reload()} /></div>`, app); return; }
  const used = coverMissedDays(); app.textContent = ''; render(html`<${App} />`, app); render(html`<${Sheets} />`, document.getElementById('sheets'));
  if (used.length) setTimeout(() => toast(`保护卡帮你补上了 ${used.length} 天`), 900);
  if (missing) widget.unlink(); if (wv && S.settings.widget.v !== wv) { S.settings.widget.v = wv; save(); }
  const line = !streak().done && !['exam', 'check', 'mock'].includes(plan().type) ? '?stop=ears' : '';
  const where = { podcasts: '/pods', words: '/recall?stop=recall', listen: `/listen/${S.story.ep}`, library: '/lib', ears: '/ears' + line, widget: '/settings/widget' + (missing ? '?missing=1' : '') }[to]; if (where) go(where);
  let day = today(); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (today() !== day) { day = today(); coverMissedDays(); if (!sheetOpen()) set(); } schedule(); });
  schedule(); mirror(); if (S.settings.remind.on) periodic(true);
  offline(); setTimeout(() => prefetch(soon()).catch(() => {}), 6000); addEventListener('online', () => prefetch(soon()).catch(() => {}));
  if (navigator.storage && navigator.storage.persist && matchMedia('(display-mode: standalone)').matches) navigator.storage.persist().catch(() => {});
}
/* sound for today and tomorrow */
const soon = () => ['cue', 'says', ...ahead(2).flatMap(x => { const e = Math.min(x.ep, 32), n = k => 's' + String(k).padStart(2, '0'); return [n(e), 'c-story' + (Math.floor((e - 1) / 8) + 1), ...(x.re ? [n(x.re)] : []), ...(x.lis ? ['l-cue', 'l-' + x.lis] : [])]; })];
/* works without a network; a new version waits until you accept it or reopen the app */
function offline() {
  if (!('serviceWorker' in navigator) || !/^https?:/.test(location.protocol)) return; let ask = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (ask) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ready = w => { if (navigator.serviceWorker.controller) toast('有新版本', '更新', () => { ask = true; save(true); w.postMessage({ type: 'SKIP_WAITING' }); }, 12000); };
    if (reg.waiting) ready(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); });
    let at = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 3 * 3600e3) { at = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
}
start();

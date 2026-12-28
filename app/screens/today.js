import { html, useEffect, useLayoutEffect, useRef, useRedraw, useStore, Screen, I, Btn, Row, go, back, home, sheet, buzz, reduced } from '../ui.js';
import { S, set, streak } from '../store.js';
import { today, diffDays, WD } from '../dates.js';
import { plan, stops, link, complete, enough, setMode, length, light, nextExam, weekView, weakest, ahead } from '../route.js';
import { episode } from '../content.js';
import { dueCount } from '../mix.js';
import { widget, willRemind } from '../remind.js';
import { sum } from '../util.js';
import { suggest, ready, SHOWS } from '../podcasts.js';
import { stats } from '../cards.js';

/* finishing a stop: mark it, go back to the line, let the marker travel to the next station */
let arrived = null;
export function finish(id, extra = {}) {
  if (!id || !stops().some(s => s.id === id)) { back(); return; }
  const from = stops().findIndex(s => !s.done), r = complete(id, extra); arrived = { id, from, finished: r.finished, freeze: r.freeze, road: r.road }; buzz(10);
  home();
}
export const nextStop = () => { const p = plan(), s = stops().find(x => !x.done); return s ? { ...s, to: link(s, p) } : null; };

const VERB = { recall: '开始复习', study: '开始精听', say: '开口说一句', mix: '做练习', grammar: '学语法', read: '开始阅读', lis: '做听力题', cloze: '做完形', article: '挑一篇文章', real: '挑一集播客或文章', retell: '开始复述', dict: '开始听写', write: '开始写作', speak: '练口语', placement: '开始水平测试', mock: '开始模考', timed: '开始写作', oral: '开始口语模拟', choose: '选考试路线', exam: '看考试日清单', ears: '开始播放', arrive: '确认短语' };
const PART = { 1: '路上', 2: '坐下来' }, mins = l => sum(l, x => x.mins);

function Line({ list, p }) {
  const ref = useRef(), train = useRef(), cur = list.findIndex(s => !s.done);
  useLayoutEffect(() => {
    const el = ref.current, rows = [...el.querySelectorAll('.stop')], y = i => rows[i].offsetTop, at = cur < 0 ? rows.length - 1 : cur, a = arrived, t = train.current; arrived = null;
    t.style.transform = `translateY(${y(at)}px)`; t.hidden = cur < 0 && !a; if (!a) return;
    const done = () => { if (cur < 0) { t.hidden = true; } buzz(14); if (a.finished) setTimeout(() => sheet(Arrived, { title: '今天到站了', onClose: () => widget.auto() }), 380); else if (a.road) setTimeout(() => sheet(Halfway, { title: '路上这段走完了' }), 380); };
    const from = a.from < 0 ? at : a.from; if (from === at || reduced()) { if (a.finished || a.road) done(); return; }
    const o = { duration: 420 + 420 * Math.min(2, at - from), easing: 'cubic-bezier(.55,0,.15,1)', delay: 260, fill: 'backwards' };
    for (let i = from; i < at; i++) { const f = rows[i].querySelector('.rail i'); if (f) f.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], o); }
    const g = t.animate([{ transform: `translateY(${y(from)}px)` }, { transform: `translateY(${y(at)}px)` }], o); g.onfinish = done;
  }, [list.map(s => s.id + s.done).join()]);
  /* the marker stays on its station when the text gets another size */
  useEffect(() => { const el = ref.current, o = new ResizeObserver(() => { const rows = el.querySelectorAll('.stop'), r = rows[cur < 0 ? rows.length - 1 : cur]; if (r) train.current.style.transform = `translateY(${r.offsetTop}px)`; }); o.observe(el); return () => o.disconnect(); }, [cur]);
  const Stop = (x, i) => html`<li key=${x.id}><button class=${`stop ${x.done ? 'done' : ''} ${x.part === 1 && list[i + 1] && list[i + 1].part === 2 ? 'last' : ''}`} onClick=${() => go(link(x, p))} aria-current=${i === cur ? 'step' : undefined}><span class="rail" aria-hidden="true"><i></i></span><span class="dot">${x.done && html`<${I} n="check" />`}</span>
      <span><span class="name" style="display:block">${x.name}</span>${(x.en || x.desc) && html`<span class=${`d ${x.en ? 'en' : ''}`} style="display:block">${x.en || x.desc}</span>`}</span><span class="min">${x.done ? html`<span class="sr">已完成</span>` : x.mins ? `${x.mins} 分钟` : ''}</span></button></li>`;
  const leg = n => list.map((x, i) => [x, i]).filter(([x]) => x.part === n), two = list.some(x => x.part === 2);
  return html`<div class="route" ref=${ref}><span class="train" ref=${train} aria-hidden="true"></span>${(two ? [1, 2] : [0]).map(n => { const l = leg(n), left = l.filter(([x]) => !x.done).map(([x]) => x); return html`${n > 0 && html`<h2 class=${`leg ${n === 2 ? 'walk' : ''} ${n === 2 && cur >= l[0][1] || cur < 0 ? 'done' : ''}`}><span>${PART[n]}</span>${left.length > 0 && html`<span class="min">${mins(left)} 分钟</span>`}</h2>`}<ol>${l.map(([x, i]) => Stop(x, i))}</ol>`; })}</div>`;
}

export function Today() {
  useStore(); const p = plan(), list = stops(), left = list.filter(s => !s.done), done = !left.length, s = streak(), rec = S.days[today()] || {}, lw = light(), ex = nextExam(), n = ex ? diffDays(today(), ex.date) : null, m = mins(left), next = left[0], tom = ahead(2)[1];
  useEffect(() => { const h = S.settings.hints, seen = () => set(x => { x.settings.hints.v2 = x.settings.hints.v2 || today(); x.settings.hints.v21 = today(); }); if (!h.v2) sheet(Welcome, { title: '每天一条线', onClose: seen }); else if (!h.v21) sheet(Longer, { title: '现在每天 30 分钟', onClose: seen }); }, []);
  const f = useRedraw(); useEffect(() => { if (!SHOWS.length) ready().then(f, () => {}); }, []);
  const lead = done ? '今天到站了' : p.type === 'exam' ? `今天考 ${list[0].name}` : left.length === list.length ? `今天 ${list.length} 站，${m} 分钟` : `还有 ${left.length} 站，${m} 分钟`;
  const sub = done ? `学了 ${Math.max(1, Math.round((rec.sec || 0) / 60))} 分钟，已连续 ${s.n} 天。明天：${tom.names.slice(1, 2)[0] || tom.names[0]}，${tom.mins} 分钟。`
    : [p.type === 'light' ? `${lw ? lw.label : '明天考试'}，今天不学新的` : p.type === 'mock' ? '考前模考，今天比平时长' : s.n ? `已连续 ${s.n} 天` : '走完这条线，就是第 1 天', n > 0 && `离 ${ex.name} 还有 ${n} 天`].filter(Boolean).join('。') + '。';
  const act = next && (next.kind === 'listen' || next.kind === 'shadow' || next.kind === 'again' ? next.name : VERB[next.kind]);
  return html`<${Screen} tone="field"><main><div class="field"><div class="wrap"><button class="ib gear" onClick=${() => go('/settings')} aria-label="设置"><${I} n="gear" /></button><h1 class="h1">${lead}</h1><p class="sub">${sub}</p>
      <${Line} list=${list} p=${p} />
      <div class="stack">${next ? html`<${Btn} onClick=${() => { buzz(8); go(link(next, p)); }}>${act}</${Btn}>` : widget.stale() ? html`<${Btn} icon="widget" onClick=${() => widget.sync(false)}>更新桌面小组件</${Btn}>` : html`<${Btn} onClick=${() => go(extraIdeas()[0].to)}>再学一点</${Btn}>`}
        ${!done && !['exam', 'check', 'mock'].includes(p.type) ? (p.mode === 'full' ? html`<div class=${left[0].part === 2 ? '' : 'pair'}>${left[0].part !== 2 && html`<button class="btn plain" onClick=${() => { setMode('ears'); go('/ears?stop=ears'); }}><${I} n="phones" />只用耳朵听</button>`}<button class="btn plain" onClick=${() => sheet(Shorter, { title: '今天走多远？' })}><${I} n="clock" />时间不够</button></div>` : html`<button class="btn plain" onClick=${() => { buzz(8); setMode('full'); }}><${I} n="line" />换回完整线路</button>`)
          : done && p.mode === 'road' && html`<button class="btn plain" onClick=${() => { buzz(8); setMode('full'); }}><${I} n="line" />把坐下来那段也走完</button>`}</div></div></div>
    <div class="wrap with-tabs">
      <section style="margin-top:26px"><h2 class="sr">这一周</h2><div class="week">${weekView().map(d => html`<div class=${`${d.today ? 'now' : ''} ${d.done ? 'ok' : d.frozen ? 'iced' : d.part ? 'part' : ''}`}>${WD[d.wd]}<i role="img" aria-label=${d.done ? '已完成' : d.frozen ? '用了保护卡' : d.today ? '今天' : d.future ? '还没到' : '没学'}></i></div>`)}</div></section>
      <section><h2>还想多学一点</h2><div class="rows">${extraIdeas().map(x => html`<${Row} ...${x} />`)}</div></section>
    </div></main></${Screen}>`;
}
export function extraIdeas() {
  const out = [], w = weakest(), n = dueCount(), pod = suggest(plan().lv), ep = Math.max(1, S.story.ep - 1);
  out.push({ out: { icon: 'mic', a: '说和写', b: '最近练得最少，从一道口语题开始', to: '/speak/1' }, in: { icon: 'phones', a: '听播客', b: '最近听和读比较少', to: '/pods' }, lang: { icon: 'layers', a: '学新短语', b: '最近语言点学得比较少', to: '/recall?more=1' }, flu: { icon: 'repeat', a: `重听第 ${ep} 集`, b: '听熟的材料最能提高语速', to: `/again/${ep}` } }[w]);
  if (n) out.push({ icon: 'undo', a: `做错过的题`, b: `${n} 道该再试一次了`, to: '/mistakes' });
  if (pod) out.push({ icon: 'phones', a: html`<span class="en">${pod.ep.t}</span>`, b: `${pod.show.name}，${Math.round(pod.ep.dur / 60) || '?'} 分钟`, to: `/pod/${pod.show.id}` }); else if (w !== 'in') out.push({ icon: 'phones', a: '听一集播客', b: 'BBC、NPR、TED，直接在这里播放', to: '/pods' });
  return out.slice(0, 3);
}
const names = l => l.map(s => s.name).join('、');
function Shorter({ close }) {
  const p = plan(), list = stops(), rest = list.filter(s => s.part === 2), road = rest.length > 0 && list.every(s => s.done || s.part === 2), pick = (m, to) => close(() => { setMode(m); if (to) go(to); });
  return html`<p class="quiet">${road ? '路上这段已经走完，今天算一天，连续天数照样加一。' : '短线也算一天，连续天数照样加一。'}</p><div class="rows" style="margin-top:14px">
    <${Row} icon="line" a=${road ? '继续走完' : '完整线路'} b=${road ? names(rest.filter(s => !s.done)) : `${list.length} 站`} v=${`${mins(list.filter(s => !s.done))} 分钟`} onClick=${() => close()} />
    ${road ? html`<${Row} icon="check" a="今天就到这里" b=${`${names(rest.filter(s => !s.done))}留到下次`} onClick=${() => close(() => { if (enough()) sheet(Arrived, { title: '今天到站了', onClose: () => widget.auto() }); })} />`
      : html`${rest.length > 0 && html`<${Row} icon="bus" a="只走路上这段" b=${`${names(rest)}今天不做`} v=${`${length('road')} 分钟`} onClick=${() => pick('road')} />`}
    <${Row} icon="clock" a="短线" b=${p.type === 'new' || p.hear === 'listen' ? (p.half ? '复习，再精听上次那集' : '复习，再听新的一集') : p.type === 'second' ? '复习，再跟读' : '复习，再听一遍旧的'} v=${`${length('ten')} 分钟`} onClick=${() => pick('ten')} />
    <${Row} icon="layers" a="只复习" b="只看到期的短语" v=${`${length('five')} 分钟`} onClick=${() => pick('five', '/recall?stop=recall')} />`}</div>`;
}
/* the way there is done; the ten minutes that need a table are left */
function Halfway({ close }) {
  const left = stops().filter(s => !s.done), next = nextStop(), r = S.settings.remind;
  return html`<p>还剩${names(left)}，约 ${mins(left)} 分钟。这一段要${left.some(s => s.kind === 'write') ? '打字' : left.some(s => ['shadow', 'say', 'speak'].includes(s.kind)) ? '开口' : '看屏幕'}，坐下来再做。</p><p class="quiet" style="margin-top:8px">今天要是没空，路上这段也算一天。${willRemind() ? `没做完的话，${r.time} 会提醒你。` : ''}</p>
    <div class="stack" style="margin-top:22px"><${Btn} onClick=${() => close(() => go(next.to))}>现在接着做</${Btn}><button class="btn plain" onClick=${() => close(() => widget.auto())}>晚点再做</button></div>`;
}
function Arrived({ close }) {
  const s = streak(), r = S.days[today()], st = stats(), tom = ahead(2)[1], hop = x => close(() => go(x));
  return html`<div class="facts" style="margin:6px 0 22px"><div><div class="v">${s.n} 天</div><div class="k">连续学习</div></div><div><div class="v">${Math.max(1, Math.round(r.sec / 60))} 分钟</div><div class="k">今天学了</div></div><div><div class="v">${st.solid} 个</div><div class="k">短语已经记牢</div></div><div><div class="v">${r.fresh || 0} 个</div><div class="k">今天新学的短语</div></div></div>
    ${s.n % 7 === 0 && html`<p class="note good" style="margin-bottom:14px">连续 ${s.n} 天。你有 ${S.freezes} 张保护卡，漏掉一天时会自动用掉一张。</p>`}
    <p class="quiet" style="margin-bottom:18px">明天${tom.type === 'new' ? html`听第 ${tom.ep} 集 <span class="en">${episode(tom.ep) ? episode(tom.ep).t : ''}</span>` : `：${tom.names.filter(x => x !== '复习' && x !== '练习').join('、') || tom.names[0]}`}，一共 ${tom.mins} 分钟。</p>
    <div class="stack"><${Btn} onClick=${() => close()}>好</${Btn}><button class="btn plain" onClick=${() => hop(extraIdeas()[0].to)}>再学一点</button></div>`;
}
const Point = ({ n, a, b }) => html`<li class="show" style="grid-template-columns:28px 1fr"><${I} n=${n} c="lead" /><div><h3>${a}</h3><p class="quiet">${b}</p></div></li>`;
function Welcome({ close }) {
  const old = Object.values(S.days).filter(d => d.done).length, n = Object.keys(S.cards).length;
  return html`<ul class="stack" style="gap:18px;margin:8px 0 24px">
    <${Point} n="line" a="每天大约 30 分钟" b="路上 20 分钟，坐下来 10 分钟。打开就知道下一步。" />
    <${Point} n="phones" a="一部为你写的广播剧" b="32 集，从 B2 到 C1，短语都在剧情里。" />
    <${Point} n="layers" a="快忘的时候才复习" b="每个短语什么时候再看，App 会算好。" /></ul>
    ${(old > 0 || n > 0) && html`<p class="note good" style="margin-bottom:16px">以前的记录都在：${[old && `${old} 天`, n && `${n} 个词和错题`].filter(Boolean).join('，')}。</p>`}
    <div class="stack"><${Btn} onClick=${() => close()}>看看今天的线路</${Btn}>${!S.placement.length && html`<button class="btn plain" onClick=${() => close(() => go('/placement'))}>先测一下水平，10 分钟</button>`}</div>`;
}
/* shown once to people who knew the 20-minute plan */
function Longer({ close }) {
  return html`<p class="quiet">以前每天大约 17 分钟。多出来的时间，主要用来写、说和做考试题。</p><ul class="stack" style="gap:18px;margin:18px 0 24px">
    <${Point} n="bus" a="路上，20 分钟" b="复习、听、读、做题，单手就能完成。" />
    <${Point} n="pen" a="坐下来，10 分钟" b="周一周四写作，一篇分两次写完。周二周三周五开口说。" />
    <${Point} n="book" a="新的教材" b="21 套考试听力，14 篇阅读，每道写作题都有范文。" />
    <${Point} n="clock" a="忙的时候照样能缩短" b="点「时间不够」。只走完路上这段，也算一天。" /></ul><${Btn} onClick=${() => close()}>看看今天的线路</${Btn}>`;
}

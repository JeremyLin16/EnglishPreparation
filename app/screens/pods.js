/* podcasts, played inside the app */
import { html, useState, useEffect, useRedraw, useStore, usePlayer, Page, Session, Loading, I, Btn, Row, Seek, Keys, Speed, go, back, toast } from '../ui.js';
import { S, save } from '../store.js';
import { today, md } from '../dates.js';
import { plan, kinds } from '../route.js';
import { player } from '../audio.js';
import { load } from '../content.js';
import { stripHtml, clock } from '../util.js';
import * as P from '../podcasts.js';
import { finish } from './today.js';
import { onWord } from './words.js';

const useShows = () => { const f = useRedraw(); useEffect(() => { P.ready().then(f, f); }, []); return P.shows(); };
const Art = ({ p, size = '' }) => { const c = P.cached(p.id), u = p.art || (c && c.art); const [bad, setBad] = useState(false); return u && !bad ? html`<img class=${`art ${size}`} src=${u.replace('600x600', size === 'xl' ? '600x600' : size ? '300x300' : '160x160')} alt="" loading="lazy" onError=${() => setBad(true)} />` : html`<span class=${`art ${size} noart`} aria-hidden="true">${(p.name || '?').replace(/^The /, '')[0]}</span>`; };
const mins = s => s ? `${Math.max(1, Math.round(s / 60))} 分钟` : '';
const start = (p, e, stop) => { player.load(P.playerItem(p, e, { link: '/play' + (stop ? '?stop=' + stop : ''), onEnd: () => { S.pod.done[e.id] = today(); save(); } })); S.pod.last = { pid: p.id, ep: e, at: Date.now() }; save(); go('/play' + (stop ? '?stop=' + stop : '')); };

export function Pods({ q }) {
  useStore(); const l = useShows(), last = S.pod.last, lp = last && P.show(last.pid), [term, setTerm] = useState(''), [found, setFound] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const seek = async () => { if (!term.trim()) return; setBusy(true); setErr(''); try { setFound(await P.search(term.trim())); } catch (e) { setErr(navigator.onLine ? '搜索没有结果回来，再试一次。' : '没有网络，搜不了。'); } setBusy(false); };
  const Show = ({ p }) => html`<button class="row" onClick=${() => { if (p.custom && !P.show(p.id)) P.SHOWS_TEMP[p.id] = p; go(`/pod/${p.id}${q.stop ? '?stop=' + q.stop : ''}`); }}><span class="show" style="flex:1"><${Art} p=${p} /><span><span class="a en" style="display:block;font-weight:600">${p.name}</span><span class="b" style="display:block">${[p.lv, p.accent, p.len].filter(Boolean).join('，') || p.by}</span></span></span><${I} n="go" c="go" /></button>`;
  return html`<${Page} title="播客" sub="直接在这里听，锁屏和后台都能播。">
    ${lp && !S.pod.done[last.ep.id] && html`<section><h2>接着听</h2><button class="row" onClick=${() => start(lp, last.ep, q.stop)}><span class="show" style="flex:1"><${Art} p=${lp} /><span><span class="a en" style="display:block;font-weight:600">${last.ep.t}</span><span class="b" style="display:block">${lp.name}，听到 ${clock(S.pod.pos['pod:' + last.ep.id] || S.pod.pos[last.ep.id] || 0)}</span></span></span><${I} n="play" c="go" /></button></section>`}
    <section><h2>适合你的节目</h2><div class="rows">${l.filter(p => !p.custom).map(p => Show({ p }))}</div></section>
    ${S.pod.subs.length > 0 && html`<section><h2>我加的节目</h2><div class="rows">${S.pod.subs.map(p => Show({ p }))}</div></section>`}
    <section><h2>找别的节目</h2><form onSubmit=${e => { e.preventDefault(); seek(); }} style="display:grid;grid-template-columns:1fr auto;gap:10px"><input class="field-in" type="search" enterkeyhint="search" value=${term} onInput=${e => setTerm(e.currentTarget.value)} placeholder="节目名，英文" aria-label="搜索播客" /><button class="btn" style="width:auto;padding:0 20px" disabled=${busy}>${busy ? '正在搜' : '搜索'}</button></form>${err && html`<p class="bad" style="margin-top:10px">${err}</p>`}${found && (found.length ? html`<div class="rows" style="margin-top:8px">${found.map(p => Show({ p }))}</div>` : html`<p class="quiet" style="margin-top:12px">没有找到。换个英文关键词试试。</p>`)}</section></${Page}>`;
}
export function Pod({ id, q }) {
  useStore(); useShows(); const f = useRedraw(), p = P.show(id) || P.SHOWS_TEMP[id], [err, setErr] = useState(null), d = P.cached(id), sub = p && p.custom && P.show(id);
  const get = force => { if (!p) return; setErr(null); P.episodes(id, force).then(f, setErr); }; useEffect(() => { get(false); }, [!!p]);
  if (!p) return html`<${Page} title="播客"><${Loading} what="节目" /></${Page}>`;
  return html`<${Page} title=${p.name} en right=${html`<button class="ib" onClick=${() => get(true)} aria-label="刷新节目"><${I} n="reload" /></button>`}><div class="show" style="grid-template-columns:96px 1fr;gap:16px;margin-top:16px"><${Art} p=${p} size="lg" /><div><p class="quiet">${p.by}</p><p style="margin-top:2px">${[p.lv, p.accent, p.len].filter(Boolean).join('，')}</p></div></div>${p.desc && html`<p style="margin-top:14px">${p.desc}</p>`}${p.tip && html`<p class="note" style="margin-top:14px">${p.tip}</p>`}
    ${p.custom && html`<button class=${`btn ${sub ? 'plain' : 'soft'}`} style="margin-top:14px" onClick=${() => { sub ? P.unsubscribe(id) : P.subscribe(p); P.SHOWS_TEMP[id] = p; f(); toast(sub ? '已移除' : '已加到我的节目'); }}>${sub ? '从我的节目移除' : '加到我的节目'}</button>`}${p.web && html`<${Row} a="节目官网" b=${id === '6me' ? '有每一集的文字稿' : ''} href=${p.web} />`}
    <section><h2>最近的节目</h2>${!d ? html`<${Loading} err=${err} retry=${() => get(true)} what="节目列表" />` : html`<div class="rows">${d.eps.slice(0, 40).map(e => { const pos = S.pod.pos['pod:' + e.id] || S.pod.pos[e.id], done = S.pod.done[e.id]; return html`<button class=${`row ${done ? 'dim' : ''}`} onClick=${() => start(p, e, q.stop)}><span class="tx"><span class="a en" style="display:block">${e.t}</span><span class="b" style="display:block">${[e.d && md(e.d), mins(e.dur), done ? '听过' : pos > 20 ? `听到 ${clock(pos)}` : ''].filter(Boolean).join('，')}</span></span><${I} n=${done ? 'check' : 'play'} c="go" /></button>`; })}</div>`}</section></${Page}>`;
}
export function Play({ q }) {
  const p = usePlayer(), it = p.item, f = useRedraw(); useEffect(() => { load('dict').catch(() => {}); if (!player.item || player.item.kind !== 'podcast') { const l = S.pod.last, s = l && P.show(l.pid); if (s) { player.load(P.playerItem(s, l.ep, { link: '/play', onEnd: () => { S.pod.done[l.ep.id] = today(); save(); } }), false); f(); } else back(); } }, []);
  if (!it || it.kind !== 'podcast') return null; const e = it.ep || {}, ok = S.pod.done[e.id] || P.heardEnough(e), text = stripHtml(e.desc || '');
  const done = () => { S.pod.done[e.id] = today(); save(); if (q.stop) finish(q.stop, { txt: `听了 ${e.t}`, about: e.t }); else { back(); toast('标记为听过'); } }, later = q.stop && kinds(plan()).includes('retell');
  return html`<${Session} at=${p.time / (p.dur || 1)} label="播放进度" right=${html`<${Speed} />`} foot=${html`<div class=${later ? '' : 'pair'}>${!later && html`<button class="btn soft" onClick=${() => { player.pause(); go(`/retell?t=${encodeURIComponent(e.t || '')}`); }}><${I} n="mic" />说说内容</button>`}<button class="btn" onClick=${done}>${ok ? '听完了' : later ? '听够了，下一站复述' : '标记听完'}</button></div>`}>
    <div style="padding-top:10px;display:grid;justify-items:center;text-align:center">${it.art ? html`<img class="art xl" src=${it.art} alt="" />` : ''}<h1 class="en" style="font-size:1.375rem;font-weight:600;line-height:1.3;margin-top:18px">${it.title}</h1><p class="quiet" style="margin-top:4px">${it.sub}${e.d ? `，${md(e.d)}` : ''}</p></div>
    <div style="margin-top:14px"><${Seek} /><${Keys} />${p.error && html`<p class="bad" style="text-align:center;margin-top:12px" role="alert">${p.error}</p>`}</div>
    ${text && html`<h2 style="margin-top:28px;font-size:1.0625rem">这一集</h2><div class="prose en" style="font-size:1.0625rem;margin-top:6px" onClick=${onWord()}>${text.split(/\n+/).slice(0, 14).map(x => html`<p>${x}</p>`)}</div>`}</${Session}>`;
}
/* Sunday: something real, your choice */
export function Real({ q }) {
  useStore(); useShows(); const f = useRedraw(), lv = plan().lv, st = q.stop ? '?stop=' + q.stop : ''; const ids = lv === 'C1' ? ['witness', 'shortwave', 'inquiry'] : ['6me', 'leftn', 'witness'];
  useEffect(() => { P.ready().then(() => Promise.all(ids.map(id => P.episodes(id).then(f, () => {})))); }, []);
  const picks = ids.map(id => { const p = P.show(id), c = P.cached(id), l = c ? c.eps.filter(x => !S.pod.done[x.id]) : [], e = l.find(x => x.dur > 0 && x.dur <= 960) || l[0]; return p && e ? [p, e] : null; }).filter(Boolean);      // about as long as the stop
  return html`<${Page} title="今天听点真的" sub="真实的英语比教材快，也更乱。挑一个感兴趣的，听懂大意就算完成。"><section><h2>听一集播客</h2>${picks.length ? html`<div class="rows">${picks.map(([p, e]) => html`<button class="row" onClick=${() => start(p, e, q.stop)}><span class="show" style="flex:1"><${Art} p=${p} /><span><span class="a en" style="display:block;font-weight:600;line-height:1.35">${e.t}</span><span class="b" style="display:block">${p.name}，${mins(e.dur)}</span></span></span><${I} n="play" c="go" /></button>`)}</div>` : html`<p class="quiet">${navigator.onLine ? '正在找最新的节目。' : '没有网络，暂时拿不到节目。可以重听一集剧。'}</p>`}<div class="rows"><${Row} icon="phones" a="看全部节目" to=${'/pods' + st} /></div></section>
    <section><h2>或者读一篇文章</h2><div class="rows"><${Row} icon="book" a="维基百科，每日精选" to=${'/news/wiki' + st} /><${Row} icon="book" a="The Guardian，最新文章" to=${'/news/guardian' + st} /></div></section>${!navigator.onLine && html`<section><${Btn} kind="soft" onClick=${() => go(`/again/${Math.max(1, S.story.ep - 1)}${st}`)}>重听一集剧</${Btn}></section>`}</${Page}>`;
}


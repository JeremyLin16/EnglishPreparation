/* ears only: one track for the whole ride, put together on the phone, playable with the screen off; then a short check on arrival */
import { html, useState, useEffect, usePlayer, useStore, useRedraw, Session, I, Btn, Seek, Keys, Speed, buzz, go, back, nav, toast } from '../ui.js';
import { S, day, save, set } from '../store.js';
import { today } from '../dates.js';
import { clock } from '../util.js';
import { build, PARTS, HINTS } from '../ears.js';
import { card, episode } from '../content.js';
import { complete, plan } from '../route.js';
import { grade } from '../cards.js';
import { player } from '../audio.js';
import { finish } from './today.js';

const ID = () => 'ears:' + today();
const rec = () => { const r = day(); return r.ears = r.ears || { miss: {} }; };
let making = null;                                                // one build at a time, kept if you leave the screen
function make(q) {
  if (making && making.id === ID()) return making.job;
  const job = build({}).then(l => {
    const r = rec(); Object.assign(r, { asked: l.asked, fresh: l.fresh, ep: l.ep, old: l.old }); if (Math.abs((r.dur || 0) - l.dur) > 1) { r.pos = 0; r.dur = l.dur; } save();
    return { id: ID(), kind: 'ears', title: '今天的耳朵课', sub: `第 ${l.ep} 集，${episode(l.ep).t}`, src: URL.createObjectURL(l.blob), revoke: true, marks: l.marks, dur: l.dur, strand: 'in', from: r.pos || 0, link: '/ears' + (q.stop ? '?stop=' + q.stop : ''), stop: q.stop, onSkip: skip, onTick: tick, onEnd: end };
  }); making = { id: ID(), job }; job.catch(() => { making = null; }); return job;
}
/* lock screen: "previous" replays the phrase and marks it as forgotten, "next" jumps to the next one */
function skip(d) {
  const m = player.item.marks, i = player.mark(); if (i < 0) return; let k = i; while (k > 0 && !m[k].head && m[k].kind !== 'cue') k--;
  if (d < 0) { const x = m[k]; if (x.kind === 'recall') { rec().miss[x.id] = 1; save(); toast('已记下，到站后帮你标出来'); } if (x.kind !== 'recall' && player.time - x.t < 1.2 && k > 0) { k--; while (k > 0 && !m[k].head) k--; } player.seek(m[k].t); }
  else { let j = i + 1; while (j < m.length && !m[j].head && m[j].kind !== 'cue') j++; if (j < m.length) player.seek(m[j].t); }
}
/* the lock screen shows the phrase you are on: Chinese while you think, English when it is said */
let shown = '';
function tick(t) {
  const it = player.item, m = it.marks[player.mark()]; if (!m) return; const r = rec(); if (Math.abs((r.pos || 0) - t) > 5) r.pos = Math.floor(t); if (m.kind === 'gap') return;
  const c = m.id ? card(m.id) : null, want = m.kind === 'recall' ? (m.step === 'zh' || m.step === 'think' ? c.zh : c.term) : m.kind === 'phrase' ? c.term : PARTS[m.part] || '今天的耳朵课', sub = m.kind === 'recall' ? (m.step === 'think' ? '用英语说出来' : PARTS[m.part]) : m.kind === 'phrase' ? c.zh : m.kind === 'ask' ? (m.step === 'you' ? '轮到你，说 20 秒' : episode(m.ep).out.zh) : m.kind === 'sent' ? c.term : episode(m.ep || rec().ep || 1).t;
  if (shown !== want + sub) { shown = want + sub; it.title = want; it.sub = sub; player.meta(); }
  it.strand = m.kind === 'recall' || m.kind === 'phrase' ? 'lang' : m.kind === 'ask' ? 'out' : ['shadow', 'sent', 'again', 'review_ep'].includes(m.part) ? 'flu' : 'in';
}
function end() { const it = player.item, r = rec(); r.pos = 0; for (const n of [r.ep, ...(r.old || [])]) if (S.story.done[n]) S.story.done[n].r = today(); complete('ears', { txt: `听了 ${Math.round(it.dur / 60)} 分钟` }); save(true); if (nav.path === '/ears') { player.stop(); go('/arrive?stop=arrive', { replace: true }); } else toast('耳朵课听完了，还差一步：标出没想起来的短语'); }

const Now = ({ m }) => {
  const c = m.id && card(m.id), open = m.step !== 'zh' && m.step !== 'think', e = m.ep && episode(m.ep);
  if (m.kind === 'recall') return html`<p style="font-size:1.75rem;font-weight:650;line-height:1.35">${c.zh}</p><p class="en" style=${`font-size:1.625rem;line-height:1.35;margin-top:10px;transition:opacity .25s;opacity:${open ? 1 : 0}`} aria-hidden=${!open}>${c.term}</p>${m.step === 'think' && html`<p class="sub" style="margin-top:4px">用英语说出来</p>`}${m.step === 'ex' && html`<p class="en fadein" style="margin-top:8px;font-size:1.125rem;line-height:1.5">${c.ex}</p>`}`;
  if (m.kind === 'phrase') return html`<p class="en" style="font-size:1.75rem;font-weight:600;line-height:1.3">${c.term}</p><p style="font-size:1.25rem;margin-top:8px">${c.zh}</p>${m.step === 'ex' && html`<p class="en fadein" style="margin-top:8px;font-size:1.125rem;line-height:1.5">${c.ex}</p>`}`;
  if (m.kind === 'shadow') return html`<p class="en" style="font-size:1.4375rem;line-height:1.42">${e.lines[m.line][1]}</p><p class="sub" style="margin-top:10px">${m.step === 'you' ? '轮到你，跟着说' : '先听'}</p>`;
  if (m.kind === 'sent') return html`<p class="en" style="font-size:1.4375rem;line-height:1.42">${c.ex}</p><p class="sub" style="margin-top:10px">${m.step === 'you' ? '轮到你，跟着说' : '先听'}</p>`;
  if (m.kind === 'ask') return html`<p class="en" style="font-size:1.4375rem;line-height:1.42">${m.step === 'model' ? e.out.m : e.out.q}</p><p class="sub" style="margin-top:10px">${m.step === 'you' ? '轮到你，说 20 秒，什么都可以说' : m.step === 'model' ? e.out.mzh : e.out.zh}</p>`;
  if (m.kind === 'line') return html`<p class="en" style="font-size:1.75rem;font-weight:600;line-height:1.3">${e.t}</p><p style="margin-top:8px;font-size:1.125rem;line-height:1.5">${m.part === 'listen' ? e.g[1] : '这次试着跟上每一句。'}</p>`;
  return html`<p style="font-size:1.75rem;font-weight:650;line-height:1.35">${HINTS[m.part] || ''}</p>`;
};
export function Ears({ q }) {
  const p = usePlayer(), f = useRedraw(), [err, setErr] = useState(null), on = p.is(ID()), it = on ? p.item : null;
  const start = () => { setErr(null); if (player.is(ID())) return; make(q).then(x => { if (nav.path !== '/ears') return; player.load({ ...x }, S.settings.autoplay !== false); f(); }, setErr); };
  useEffect(start, []); const off = q.stop && plan().mode !== 'ears'; useEffect(() => { if (off) { plan().mode = 'ears'; save(); } }, []);
  if (!on) return html`<${Session} tone="field" label="进度"><div class="fill" style="justify-content:center">${err ? html`<h1 style="font-size:1.5rem">耳朵课没有做好</h1><p class="sub" style="margin:6px 0 20px">${navigator.onLine ? '有一段音频没下载下来，再试一次。' : '手机没有网络，而这几段音频还没下载过。连上 Wi-Fi 后，App 会自动存好全部音频。'}</p><${Btn} onClick=${start}>再试一次</${Btn}>` : html`<h1 style="font-size:1.5rem">正在拼接今天的课</h1><p class="sub" style="margin-top:6px">复习、听力、跟读和说一说，合成一段音频。</p>`}</div></${Session}>`;
  let now = Math.max(0, p.mark()); while (now > 0 && it.marks[now].kind === 'gap') now--;      // a short silence keeps what was there
  const m = it.marks[now], parts = []; it.marks.forEach((x, i) => { if (x.kind === 'cue') { const ep = (x.part === 'review_ep' || x.part === 'ask') && (it.marks.slice(i).find(y => y.ep) || {}).ep; parts.push({ k: x.part, t: x.t, i, name: ep ? (x.part === 'ask' ? `说一说，第 ${ep} 集的问题` : `重听第 ${ep} 集`) : x.part === 'listen' ? `听第 ${rec().ep} 集` : PARTS[x.part] }); } }); parts.forEach((x, i) => { x.end = i + 1 < parts.length ? parts[i + 1].t : it.dur; });
  const at = parts.findIndex(x => p.time < x.end), late = p.time > it.dur * 0.6, miss = m.kind === 'recall' && rec().miss[m.id];
  const stop = () => { player.pause(); if (late) { end(); } else { rec().pos = Math.floor(p.time); save(); back(); toast('停在这里了，下次接着听'); } };
  return html`<${Session} tone="field" at=${p.time / (it.dur || 1)} label="播放进度" right=${html`<${Speed} />`} foot=${html`<${Btn} kind="plain" onClick=${stop}>${late ? '到站了，去确认短语' : '先停在这里'}</${Btn}>`}>
    <div class="fill" style="padding-top:10px"><h1 class="sub" style="font-size:1.0625rem;font-weight:600">${(parts[at] || {}).name || '准备开始'}</h1><div style="flex:1;display:grid;align-content:center;padding:18px 0;min-height:190px" aria-live="off"><div key=${m.part + (m.id || m.line || m.ep || '')}><${Now} m=${m} /></div></div>
      ${m.kind === 'recall' && html`<div style="display:flex;justify-content:center;padding-bottom:8px"><button class="btn plain" style="width:auto" onClick=${() => { const r = rec(); if (miss) delete r.miss[m.id]; else r.miss[m.id] = 1; buzz(8); save(); f(); }}><${I} n=${miss ? 'undo' : 'close'} />${miss ? '已记下没想起来，撤销' : '没想起来'}</button></div>`}
      <${Seek} stations=${parts.slice(1).map(x => x.t)} /><${Keys} prev=${() => skip(-1)} next=${() => skip(1)} />${p.error && html`<p class="sub" style="text-align:center;margin-top:10px" role="alert">${p.error}</p>`}
      <ol class="map onfield" style="margin-top:26px">${parts.filter(x => x.k !== 'end').map((x, i) => html`<li class=${i < at ? 'past' : i === at ? 'cur' : ''}><span class="dot"></span><button style="text-align:left" onClick=${() => { p.seek(x.t); p.play(); }}><span class="a">${x.name}</span></button><span class="v num">${clock(x.t)}</span></li>`)}</ol>
      <p class="sub small" style="margin-top:18px">锁屏后照常播放。锁屏上的「上一首」会重播这个短语，并记下没想起来。</p></div></${Session}>`;
}

/* arrival: everything counts as remembered unless you tap it */
export function Arrive({ q }) {
  useStore(); const r = rec(), old = r.asked || [], neu = (r.fresh || []).filter(id => !S.cards[id]), all = [...old, ...neu], bad = all.filter(id => r.miss[id]).length;
  const flip = id => { buzz(8); if (r.miss[id]) delete r.miss[id]; else r.miss[id] = 1; set(); };
  const done = () => { if (!r.graded) { for (const id of old) grade(id, r.miss[id] ? 1 : 3); for (const id of neu) grade(id, r.miss[id] ? 1 : 3); r.graded = today(); save(true); } finish(q.stop || 'arrive', { txt: `${all.length} 个短语，${bad} 个没想起来` }); };
  const Item = ({ id }) => { const c = card(id), x = r.miss[id]; return c && html`<button class="row" aria-pressed=${!!x} onClick=${() => flip(id)}><span class="tx"><span class="a en" style="display:block">${c.term}</span><span class="b" style="display:block">${c.zh}</span></span>${x ? html`<span class="v miss">没想起来<${I} n="close" /></span>` : html`<${I} n="check" c="ok" />`}</button>`; };
  if (!all.length || r.graded) return html`<${Session} at=${1} foot=${html`<${Btn} onClick=${() => finish(q.stop || 'arrive', {})}>完成</${Btn}>`}><div class="empty"><h1>${r.graded ? '今天已经确认过了' : '没有要确认的短语'}</h1><p class="quiet">听完耳朵课，这里会列出刚才复习过的短语。</p></div></${Session}>`;
  return html`<${Session} at=${0.9} label="进度" foot=${html`<${Btn} onClick=${done}>${bad ? `${bad} 个没想起来，完成` : '都想起来了，完成'}</${Btn}>`}><div style="padding-top:12px"><h1 style="font-size:1.625rem">哪些没想起来？</h1><p class="quiet" style="margin-top:4px">点一下标出来，明天再复习。其他的会隔更久。</p>
    ${old.length > 0 && html`<h2 style="font-size:1.0625rem;margin:22px 0 8px">复习的</h2><div class="rows">${old.map(id => Item({ id }))}</div>`}${neu.length > 0 && html`<h2 style="font-size:1.0625rem;margin:22px 0 8px">今天新学的</h2><div class="rows">${neu.map(id => Item({ id }))}</div>`}</div></${Session}>`;
}


/* the drama: first listening, study with the script, shadowing, speaking, and the list of episodes */
import { html, useState, useEffect, useRef, useRedraw, useStore, useStrand, usePlayer, useAwake, Session, Page, I, Btn, Row, Sound, Seek, Keys, Speed, Marked, Blanked, buzz, go, back, sheet } from '../ui.js';
import { S, save, answered } from '../store.js';
import { today } from '../dates.js';
import { episode, episodeCards, card, C, FRAME } from '../content.js';
import { heardEpisode } from '../route.js';
import { grade } from '../cards.js';
import { player, play, stopClip } from '../audio.js';
import { shadowLines } from '../ears.js';
import { align, shuffle, rng, uid, wordCount, plain, accepts } from '../util.js';
import { canHear, canRecord, listen, record, MIC_HELP } from '../speech.js';
import { finish } from './today.js';
import { phraseSheet } from './recall.js';
import { wordAt } from './words.js';
import { askClaude, speakingPrompt } from './claude.js';

export const T0 = f => (f + 1.4) * FRAME;                       // when a line starts in the finished file (the encoder adds ~2 frames)
const clipOf = (e, i) => ['s' + e.id, e.lines[i][3], e.lines[i][4]];
export const epItem = (e, o = {}) => ({ id: 'ep:' + e.n + (o.tag || ''), kind: 'episode', n: e.n, title: e.t, sub: `第 ${e.n} 集`, pack: 's' + e.id, dur: e.dur, strand: 'in', from: 0, link: `/study/${e.n}`, ...o });
const lineAt = (e, t) => { let k = 0; for (let i = 0; i < e.lines.length; i++) if (T0(e.lines[i][3]) <= t + 0.08) k = i; else break; return k; };
const who = (e, k) => e.sp[k] || '';
const EpHead = ({ e, sub }) => html`<h1 class="en" style="font-size:1.75rem;font-weight:600;line-height:1.25">${e.t}</h1><p class="quiet" style="margin-top:4px">第 ${e.n} 集，${e.zh}${sub ? `。${sub}` : ''}</p>`;

/* ---------- first listening: one question to listen for, no text, then a few questions ---------- */
export function Listen({ n, q }) {
  const e = episode(+n), p = usePlayer(), [stage, setStage] = useState('hear'), heard = useRef(false); useStrand('in');
  useEffect(() => { if (e) player.load(epItem(e, { from: S.story.pos[e.n] || 0, link: `/listen/${e.n}${q.stop ? '?stop=' + q.stop : ''}`, onEnd: () => { heard.current = true; setStage('ask'); } }), false); }, []);
  if (!e) return null;
  if (stage === 'ask') return html`<${Questions} e=${e} onDone=${(ok, of) => { S.story.score[e.n] = [ok, of]; if (!q.stop) heardEpisode(e.n, 0); player.stop(); finish(q.stop, { txt: `答对 ${ok} 题，共 ${of} 题` }); }} again=${() => { setStage('hear'); player.seek(0); player.play(); }} />`;
  const match = e.kind === 'match', gap = e.kind === 'gap';
  return html`<${Session} at=${p.time / (p.dur || 1)} label="播放进度" right=${html`<${Speed} />`} foot=${html`<${Btn} kind="soft" onClick=${() => { player.pause(); setStage('ask'); }}>${p.time > e.dur * 0.6 ? '听完了，回答问题' : '跳到问题'}</${Btn}>`}>
    <div class="fill" style="padding-top:18px"><${EpHead} e=${e} />
      <div style="margin:auto 0;padding:26px 0"><p class="quiet" style="font-weight:600">听的时候留意</p><p class="en" style="font-size:1.4375rem;line-height:1.45;margin-top:6px">${e.g[0]}</p><p class="quiet" style="margin-top:6px">${e.g[1]}</p>
        ${(match || gap) && html`<p class="note" style="margin-top:20px">${match ? `这一集有 ${e.q.length} 个人说话。听完后，给每个人选出最合适的一项，像考试 Part 3 一样。` : '听完后要填空，像考试 Part 2 一样。留意数字和名词。'}</p>`}</div>
      <div style="padding-bottom:8px"><${Seek} /><${Keys} />${p.error && p.is('ep:' + e.n) && html`<p class="bad" style="text-align:center;margin-top:12px" role="alert">${p.error}</p>`}</div></div></${Session}>`;
}
const Evidence = ({ e, i }) => i == null ? null : html`<div style="margin-top:10px"><p class="en" style="font-size:1.125rem;line-height:1.5">${e.lines[i][1]}</p><p class="quiet small">${e.lines[i][2]}</p><div style="margin-top:8px"><${Sound} clip=${clipOf(e, i)} label="听这句" /></div></div>`;
function Questions({ e, onDone, again }) {
  if (e.kind === 'match') return html`<${Match} e=${e} onDone=${onDone} again=${again} />`;
  const [i, setI] = useState(0), [v, setV] = useState(null), [txt, setTxt] = useState(''), ok = useRef(0), q = e.q[i], gap = q.k === 'gap', opts = useRef({});
  if (!gap && !opts.current[i]) opts.current[i] = shuffle(q.o.map((t, k) => ({ t, ok: k === q.a })), rng(e.id + 'q' + i));
  const right = v != null && (gap ? accepts(v, q.a) : opts.current[i][v].ok), check = x => { setV(x); const r = gap ? accepts(x, q.a) : opts.current[i][x].ok; if (r) ok.current++; answered('ls', r); buzz(r ? 10 : [8, 40, 8]); };
  const next = () => { stopClip(); if (i + 1 < e.q.length) { setI(i + 1); setV(null); setTxt(''); } else onDone(ok.current, e.q.length); };
  return html`<${Session} h="听懂了吗" at=${(i + (v != null ? 1 : 0)) / e.q.length} label="题目进度" foot=${v != null ? html`<${Btn} onClick=${next}>${i + 1 < e.q.length ? '下一题' : '完成'}</${Btn}>` : gap ? html`<${Btn} disabled=${!txt.trim()} onClick=${() => check(txt)}>检查</${Btn}>` : html`<${Btn} kind="plain" icon="repeat" onClick=${again}>再听一遍</${Btn}>`}>
    <div class="q" key=${i} style="padding-top:18px"><p class="stem en">${gap ? q.q.split('___').map((x, k) => html`${k ? html`<span class="blank" style="min-width:4.5em">${v != null ? q.a[0] : '\u00a0'}</span>` : ''}${x}`) : q.q}</p>
      ${gap ? html`<input class="field-in typed" value=${txt} onInput=${x => setTxt(x.currentTarget.value)} onKeyDown=${x => { if (x.key === 'Enter' && txt.trim() && v == null) check(txt); }} disabled=${v != null} placeholder="填一两个词" aria-label="答案" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" />`
        : html`<div class="opts">${opts.current[i].map((o, k) => html`<button class=${`opt en ${v == null ? '' : o.ok ? 'yes' : k === v ? 'no' : 'off'}`} disabled=${v != null} onClick=${() => check(k)}><span>${o.t}</span>${v != null && (o.ok ? html`<${I} n="check" />` : k === v && html`<${I} n="close" />`)}</button>`)}</div>`}
      ${v != null && html`<div class=${`answer ${right ? '' : 'no'}`} role="status"><p class="r">${right ? '对了' : gap ? html`应该填 <span class="en">${q.a[0]}</span>` : '不对，原句在这里'}</p><${Evidence} e=${e} i=${q.i} /></div>`}</div></${Session}>`;
}
function Match({ e, onDone, again }) {
  const f = useRedraw(), all = useRef(shuffle([...e.q.map(x => x.a), ...e.extra], rng(e.id + 'm'))).current, pick = useRef({}).current, [done, setDone] = useState(false), n = Object.keys(pick).length;
  const choose = i => sheet(({ close }) => html`<div class="opts" style="padding-top:6px">${all.map(t => { const used = Object.keys(pick).find(k => pick[k] === t); return html`<button class=${`opt en ${pick[i] === t ? 'sel' : used != null ? 'off' : ''}`} onClick=${() => { if (used != null) delete pick[used]; pick[i] = t; f(); close(); }}>${t}</button>`; })}</div>`, { title: e.q[i].q.replace('Speaker', '第') + ' 个人' });
  const sc = e.q.filter((q, i) => pick[i] === q.a).length;
  return html`<${Session} at=${n / e.q.length} label="题目进度" foot=${done ? html`<${Btn} onClick=${() => onDone(sc, e.q.length)}>完成</${Btn}>` : html`<div class="pair"><button class="btn soft" onClick=${again}>再听一遍</button><button class="btn" disabled=${n < e.q.length} onClick=${() => { setDone(true); e.q.forEach((q, i) => answered('ls', pick[i] === q.a)); }}>检查</button></div>`}>
    <h1 style="font-size:1.5rem;padding-top:14px">每个人为什么坐这班车？</h1><p class="quiet" style="margin:4px 0 14px">点一行选答案。有三个选项用不上。</p>
    <div class="rows">${e.q.map((q, i) => html`<div style="padding:12px 0"><button class="row" style="border:0;padding:0" disabled=${done} onClick=${() => choose(i)}><span class="tx"><span class="b" style="display:block">第 ${i + 1} 个人</span><span class=${`a en ${done ? (pick[i] === q.a ? '' : 'bad') : ''}`} style="display:block">${pick[i] || '选一项'}</span>${done && pick[i] !== q.a && html`<span class="a en" style="display:block">${q.a}</span>`}</span>${done ? html`<${I} n=${pick[i] === q.a ? 'check' : 'close'} />` : html`<${I} n="go" c="go" />`}</button></div>`)}</div></${Session}>`;
}

/* ---------- study: script and sound together, then hear the eight phrases in place ---------- */
export function Study({ n, q }) {
  const e = episode(+n), p = usePlayer(), box = useRef(), [zh, setZh] = useState(false), [part, setPart] = useState(q.line != null ? 'free' : 'read'), hold = useRef(0); useStrand('lang'); useAwake(p.playing);
  const ids = e ? episodeCards(e.n) : [], marks = {}; ids.forEach(id => { const c = card(id); (marks[c.ep[1]] = marks[c.ep[1]] || []).push(...c.spans); });
  useEffect(() => { if (e) player.load(epItem(e, { tag: ':study', link: `/study/${e.n}` }), false).then(() => { if (q.line != null) player.seek(T0(e.lines[+q.line][3])); }); }, []);
  const cur = e ? lineAt(e, p.time) : 0, mine = p.is(`ep:${e && e.n}:study`);
  useEffect(() => { const b = box.current; if (!b || Date.now() - hold.current < 3500) return; const el = b.querySelectorAll('.ln')[cur]; if (el) b.scrollTo({ top: el.offsetTop - b.clientHeight * 0.3, behavior: p.time < 1 ? 'auto' : 'smooth' }); }, [cur, part]);
  if (!e) return null;
  if (part === 'phrases') return html`<${Phrases} e=${e} ids=${ids} onDone=${ok => { player.stop(); if (!q.stop) heardEpisode(e.n, 1); finish(q.stop, { txt: `收下 ${ids.length} 个短语，${ok} 个一听就听出来了` }); }} />`;
  const jump = i => { hold.current = 0; player.seek(T0(e.lines[i][3])); player.play(); };
  return html`<${Session} at=${p.time / (p.dur || 1)} label="播放进度" scroller=${box} right=${html`<button class=${`tag ${zh ? 'on' : ''}`} aria-pressed=${zh} onClick=${() => setZh(!zh)}>中文</button><${Speed} />`}
    foot=${html`<div style="display:grid;grid-template-columns:auto auto 1fr;gap:8px;align-items:center"><button class="ib" onClick=${() => jump(Math.max(0, cur - (p.time - T0(e.lines[cur][3]) < 1.2 ? 1 : 0)))} aria-label="上一句"><${I} n="prev" /></button><button class="ib" style="background:var(--line);color:var(--on-line);width:54px;height:54px" onClick=${() => { buzz(8); hold.current = 0; p.toggle(); }} aria-label=${mine && p.playing ? '暂停' : '播放'}><${I} n=${mine && p.playing ? 'pause' : 'play'} /></button>${part === 'free' ? html`<${Btn} kind="soft" onClick=${() => { player.stop(); back(); }}>完成</${Btn}>` : html`<${Btn} onClick=${() => { player.pause(); setPart('phrases'); }}>听出 8 个短语</${Btn}>`}</div>`}>
    <div style="padding-top:10px"><${EpHead} e=${e} /></div>
    <div class="lines en" onPointerDown=${() => { hold.current = Date.now(); }}>${e.lines.map((l, i) => html`<div role="button" tabindex="0" class=${`ln ${i === cur ? 'on' : ''}`} onClick=${ev => { if (String(getSelection()).trim()) return; jump(i); }} onKeyDown=${ev => { if (ev.key === 'Enter') jump(i); }} onContextMenu=${ev => { const w = wordAt(ev); if (w) { ev.preventDefault(); player.pause(); buzz(12); w.open({ ex: l[1], exzh: l[2], clip: clipOf(e, i), ep: [e.n, i] }); } }}>${(i === 0 || e.lines[i - 1][0] !== l[0]) && Object.keys(e.sp).length > 1 && html`<span class="who">${who(e, l[0])}</span>`}<${Marked} text=${l[1]} spans=${marks[i]} />${zh && html`<span class="zh">${l[2]}</span>`}</div>`)}
      <p class="quiet" style="font:400 .9375rem/1.6 var(--sans);margin-top:28px">点一句，从那里播放。长按一个词，看中文意思。${e.note ? ' ' + e.note : ''}</p></div></${Session}>`;
}
/* hearing a phrase inside running speech is harder than reading it: listen, guess, then look */
function Phrases({ e, ids, onDone }) {
  const [i, setI] = useState(0), [open, setOpen] = useState(false), ok = useRef(0), c = card(ids[i]), clip = c.audio.ex;
  useEffect(() => { play(clip); }, [i]);
  const judge = g => { if (g > 1) ok.current++; if (!S.cards[c.id]) grade(c.id, g); buzz(g > 1 ? 10 : [8, 40, 8]); if (i + 1 < ids.length) { setOpen(false); setI(i + 1); } else { stopClip(); onDone(ok.current); } };
  return html`<${Session} h="听出 8 个短语" at=${(i + (open ? 0.5 : 0)) / ids.length} label="短语进度" tone="wash" foot=${open ? html`<div class="judge"><button class="btn soft" onClick=${() => judge(1)}>没听出来<small>明天再复习</small></button><button class="btn" onClick=${() => judge(3)}>听出来了<small>两三天后复习</small></button></div>` : html`<${Btn} style="min-height:62px" onClick=${() => { setOpen(true); buzz(6); }}>看答案</${Btn}>`}>
    <div class="fill" style="padding-top:14px" key=${i}><p class="quiet">听原句，缺的是哪几个词？</p>
      <div style="margin:auto 0;padding:20px 0"><p class="en" style="font-size:1.625rem;line-height:1.45">${open ? html`<${Marked} text=${c.ex} spans=${c.spans} />` : html`<${Blanked} text=${c.ex} spans=${c.spans} hint=${false} />`}</p><p class="quiet" style="margin-top:12px">${c.exzh}</p>
        <div class="tags" style="margin-top:22px"><${Sound} clip=${clip} label="原句" />${open && html`<${Sound} clip=${c.audio.term} label="短语" />`}</div>
        ${open && html`<div class="under fadein" style="border-top:1px solid var(--hair);margin-top:24px;padding-top:16px"><p class="en" style="font-size:1.375rem;font-weight:600">${c.term}</p><p>${c.zh}</p></div>`}</div></div></${Session}>`;
}

/* ---------- shadowing: hear a line, say it back in the gap; the text fades out on the second round ---------- */
export function Shadow({ n, q }) {
  const e = episode(+n), list = useRef(e ? shadowLines(e, 10) : []).current, [i, setI] = useState(0), [st, setSt] = useState('idle'), [text, setText] = useState(true), [rec, setRec] = useState(null), [auto, setAuto] = useState(false), job = useRef(0), mic = useRef(null), [err, setErr] = useState(''), done = useRef(new Set()).current; useStrand('flu'); useAwake(auto || st === 'hear' || st === 'tape');
  const l = e && e.lines[list[i]], clip = l && clipOf(e, list[i]), dur = clip ? clip[2] * FRAME : 0, last = i === list.length - 1;
  const stop = () => { job.current++; stopClip(); if (mic.current) { mic.current.stop(); mic.current = null; } };
  const run = async (k, keep) => {
    stop(); const me = job.current; setRec(null); setErr(''); const c = clipOf(e, list[k]), d = c[2] * FRAME; setSt('play'); const ok = await play(c); if (me !== job.current) return; if (!ok) { setSt('idle'); return; }
    setSt('you'); buzz(10); const wait = Math.max(1.8, d * 1.25 + 0.6) * 1000; await new Promise(r => setTimeout(r, wait)); if (me !== job.current) return; done.add(k); setSt('done');
    if (keep) { await new Promise(r => setTimeout(r, 350)); if (me !== job.current) return; if (k + 1 < list.length) { setI(k + 1); run(k + 1, true); } else { setAuto(false); } }
  };
  useEffect(() => stop, []);
  const check = () => { stop(); const me = job.current; setErr(''); setRec({ live: '' }); setSt('hear'); const h = listen({ onText: t => me === job.current && setRec({ live: t }) }); mic.current = h; h.done.then(r => { if (mic.current === h) mic.current = null; if (me !== job.current) return; done.add(i); setSt('done'); if (r.error) { setErr(MIC_HELP[r.error] || '没有听清，再试一次。'); setRec(null); } else if (!r.text) { setErr('没有听到声音，再试一次。'); setRec(null); } else { const a = align(l[1], r.text); setRec(a); buzz(a.score > 0.8 ? 10 : [8, 40, 8]); } }); };
  const tape = async () => { stop(); setErr(''); setRec(null); try { const r = await record(); mic.current = r; setSt('tape'); r.done.then(async x => { mic.current = null; done.add(i); setSt('done'); setRec({ url: x.url }); if (await play(clip)) play(x.url); }); } catch (x) { setErr(MIC_HELP['not-allowed']); } };
  if (!e) return null;
  const end = () => { stop(); if (!q.stop) heardEpisode(e.n, 2); finish(q.stop, { txt: `跟读了 ${done.size} 句，又听了一遍` }); };
  if (st === 'whole') return html`<${Whole} e=${e} onDone=${end} />`;
  const move = d => { stop(); setSt('idle'); setAuto(false); setRec(null); setErr(''); setI(Math.max(0, Math.min(list.length - 1, i + d))); };
  return html`<${Session} h=${`跟读第 ${e.n} 集`} at=${(i + (done.has(i) ? 1 : 0)) / list.length} label="跟读进度" right=${html`<button class=${`tag ${text ? '' : 'on'}`} aria-pressed=${!text} onClick=${() => setText(!text)}>${text ? '遮住文字' : '显示文字'}</button>`}
    foot=${html`<div style="display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center"><button class="ib" onClick=${() => move(-1)} disabled=${i === 0} aria-label="上一句"><${I} n="prev" /></button>${done.has(i) && !auto ? (last ? html`<${Btn} onClick=${() => { stop(); setSt('whole'); }}>不看文字，再听整集</${Btn}>` : html`<${Btn} onClick=${() => { setI(i + 1); run(i + 1, false); }}>下一句</${Btn}>`) : html`<${Btn} onClick=${() => { if (auto) { stop(); setAuto(false); setSt('idle'); } else run(i, false); }}>${auto ? '停下' : st === 'idle' ? '听一句，跟着说' : '再来一次'}</${Btn}>`}<button class="ib" onClick=${() => move(1)} disabled=${last} aria-label="下一句"><${I} n="next" /></button></div>`}>
    <div class="fill" style="padding-top:14px"><p class="quiet">${who(e, l[0])}，第 ${i + 1} 句，共 ${list.length} 句</p>
      <div style="margin:auto 0;padding:16px 0">${rec && rec.words ? html`<p class="en heard" style="font-size:1.625rem;line-height:1.45">${rec.words.map(w => html`<span class=${w.ok ? '' : 'miss'}>${w.w}</span> `)}</p>` : html`<p class="en" style=${`font-size:1.625rem;line-height:1.45;${text ? '' : 'filter:blur(9px);opacity:.5;user-select:none'}`} aria-hidden=${!text}>${l[1]}</p>`}<p class="quiet" style="margin-top:12px">${l[2]}</p>
        ${rec && rec.words && html`<p style="margin-top:16px;font-weight:600">${rec.score > 0.95 ? '每个词都听清了。' : rec.score > 0.75 ? '大部分都清楚，红色的词再练一下。' : '红色的词没有听出来，放慢一点再试。'}</p>`}${rec && rec.live != null && html`<p class="en" style="margin-top:16px;font-size:1.1875rem">${rec.live || '正在听……'}</p>`}${err && html`<p class="bad" style="margin-top:16px" role="alert">${err}</p>`}</div>
      <div style="display:grid;justify-items:center;gap:12px;padding-bottom:12px"><${Gap} st=${st} dur=${Math.max(1.8, dur * 1.25 + 0.6)} k=${i} tap=${() => run(i, auto)} /><p style="font-weight:600;min-height:1.6em" role="status">${{ idle: '', play: '听', you: '轮到你', done: '', hear: '说吧，说完会自动停', tape: '正在录音，说完点停止' }[st]}</p>
        <div class="tags" style="justify-content:center">${st === 'tape' ? html`<button class="tag on" onClick=${() => mic.current && mic.current.stop()}><${I} n="stop" />停止</button>` : html`<button class=${`tag ${auto ? 'on' : ''}`} onClick=${() => { if (auto) { stop(); setAuto(false); setSt('idle'); } else { setAuto(true); run(i, true); } }}><${I} n="repeat" />自动连播</button>${canHear() && html`<button class="tag" onClick=${check}><${I} n="mic" />检查发音</button>`}${canRecord() && html`<button class="tag" onClick=${tape}><${I} n="sound" />录音对比</button>`}`}</div></div></div></${Session}>`;
}
const Gap = ({ st, dur, k, tap }) => html`<button class="ring" disabled=${st === 'hear' || st === 'tape'} onClick=${tap} aria-label="听这一句" style=${st === 'you' ? 'background:var(--line);color:var(--on-line)' : ''}>${st === 'you' && html`<svg key=${k} viewBox="0 0 88 88" style="position:absolute;inset:0" aria-hidden="true"><circle cx="44" cy="44" r="41" fill="none" stroke="var(--now)" stroke-width="6" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-90 44 44)"><animate attributeName="stroke-dashoffset" from="1" to="0" dur=${dur + 's'} fill="freeze" /></circle></svg>`}<${I} n=${st === 'you' || st === 'hear' || st === 'tape' ? 'mic' : st === 'play' ? 'sound' : st === 'done' ? 'check' : 'sound'} /></button>`;
function Whole({ e, onDone, title = '再听一遍，不看文字' }) {
  const p = usePlayer(); useEffect(() => { player.load(epItem(e, { tag: ':again', strand: 'flu', link: `/again/${e.n}`, onEnd: onDone })); }, []);
  return html`<${Session} at=${p.time / (p.dur || 1)} label="播放进度" right=${html`<${Speed} />`} foot=${html`<${Btn} kind="soft" onClick=${() => { player.stop(); onDone(); }}>${p.time > e.dur * 0.8 ? '完成' : '听够了，完成'}</${Btn}>`}><div class="fill" style="padding-top:18px"><${EpHead} e=${e} /><div style="margin:auto 0;padding:20px 0"><p style="font-size:1.25rem;font-weight:650">${title}</p><p class="quiet" style="margin-top:6px">第一次没听清的地方，这次应该清楚了。跟得上就把速度调快一点。</p></div><div style="padding-bottom:8px"><${Seek} /><${Keys} />${p.error && html`<p class="bad" style="text-align:center;margin-top:12px" role="alert">${p.error}</p>`}</div></div></${Session}>`;
}
export function Again({ n, q }) { const e = episode(+n); useStrand('flu'); return e && html`<${Whole} e=${e} title="听熟一点" onDone=${() => { const d = S.story.done[e.n] || (S.story.done[e.n] = {}); d.r = today(); finish(q.stop, { txt: '又听了一遍', about: e.t }); }} />`; }

/* ---------- say: answer one question with yesterday's phrases ---------- */
export function Say({ n, q }) {
  const e = episode(+n), [st, setSt] = useState('ask'), [text, setText] = useState(''), [sec, setSec] = useState(0), mic = useRef(null), t0 = useRef(0), [err, setErr] = useState(''), [typing, setTyping] = useState(!canHear()); useStrand('out');
  useEffect(() => { if (st !== 'rec') return; t0.current = Date.now(); const id = setInterval(() => setSec((Date.now() - t0.current) / 1000), 250); return () => clearInterval(id); }, [st]); useEffect(() => () => { if (mic.current) mic.current.stop(); }, []);
  if (!e) return null; const o = e.out, ph = o.use.map(k => card(episodeCards(e.n)[k])), used = c => plain(text).includes(plain(c.term).split(' ').filter(w => !/^(someone|something|somebody|oneself|do|to|a|the)$/.test(w))[0] || plain(c.term));
  const start = () => { stopClip(); setErr(''); setText(''); setSt('rec'); const h = listen({ long: true, onText: setText }); mic.current = h; h.done.then(r => { mic.current = null; if (r.error) { setErr(MIC_HELP[r.error] || '语音识别出错了，可以改成打字。'); setSt('ask'); } else { setText(r.text); setSt('back'); } }); };
  const keep = () => { if (text.trim()) { S.says = [{ id: uid(), at: today(), ep: e.n, q: o.q, text: text.trim(), sec: Math.round(sec) }, ...S.says].slice(0, 200); save(); } };
  const doneTxt = typing ? `写了 ${wordCount(text)} 个词` : `说了 ${Math.round(sec)} 秒，${wordCount(text)} 个词`;
  return html`<${Session} at=${st === 'back' ? 1 : st === 'rec' ? 0.5 : 0} label="进度" foot=${st === 'back' ? html`<div class="stack"><${Btn} onClick=${() => { keep(); finish(q.stop, { txt: text.trim() ? doneTxt : '看了示范回答' }); }}>完成</${Btn}><div class="pair"><button class="btn plain" onClick=${() => { setSt('ask'); setText(''); setSec(0); }}>再说一次</button><button class="btn plain" disabled=${!text.trim()} onClick=${() => askClaude(speakingPrompt(o.q, text, e.lv))}>让 Claude 批改</button></div></div>`
      : st === 'rec' ? html`<${Btn} onClick=${() => mic.current && mic.current.stop()} icon="stop">说完了</${Btn}>` : typing ? html`<${Btn} disabled=${wordCount(text) < 5} onClick=${() => setSt('back')}>写完了</${Btn}>` : html`<${Btn} icon="mic" onClick=${start}>开始说</${Btn}>`}>
    <div style="padding-top:14px"><h1 class="en" style="font-size:1.625rem;font-weight:550;line-height:1.4">${o.q}</h1><p class="quiet" style="margin-top:6px">${o.zh}</p><div style="margin-top:12px"><${Sound} clip=${o.qa} label="听问题" /></div>
      <h2 style="margin-top:28px;font-size:1.0625rem">试着用上</h2><div class="rows" style="margin-top:8px">${ph.map(c => html`<${Row} en a=${c.term} b=${c.zh} right=${st === 'back' && text && html`<${I} n=${used(c) ? 'check' : 'minus'} />`} onClick=${() => phraseSheet(c.id)} go=${st !== 'back'} />`)}</div>
      ${err && html`<p class="bad" style="margin-top:16px" role="alert">${err}</p>`}
      ${st === 'ask' && !typing && html`<p class="quiet" style="margin-top:20px">先想 10 秒，再说三四句。说错没关系，说出来就有用。</p><button class="link" onClick=${() => setTyping(true)}>现在不方便说话，改成打字</button>`}
      ${st === 'ask' && typing && html`<textarea class="field-in en" style="margin-top:20px;min-height:160px" placeholder="写三四句" value=${text} onInput=${x => setText(x.currentTarget.value)} aria-label="你的回答"></textarea>`}
      ${st === 'rec' && html`<div style="margin-top:24px"><p style="display:flex;align-items:center;gap:9px;font-weight:600"><span class="meter"></span>${Math.floor(sec)} 秒</p><p class="en" style="font-size:1.25rem;line-height:1.5;margin-top:10px" aria-live="polite">${text || html`<span class="quiet">开始说吧</span>`}</p></div>`}
      ${st === 'back' && html`${text && html`<h2 style="margin-top:28px;font-size:1.0625rem">你说的</h2><p class="en" style="font-size:1.1875rem;line-height:1.55;margin-top:6px">${text}</p>`}<h2 style="margin-top:28px;font-size:1.0625rem">可以这样说</h2><p class="en" style="font-size:1.25rem;line-height:1.55;margin-top:6px">${o.m}</p><p class="quiet" style="margin-top:6px">${o.mzh}</p><div style="margin:12px 0 8px"><${Sound} clip=${o.ma} label="听示范" /></div>`}</div></${Session}>`;
}

/* ---------- all episodes ---------- */
export function StoryPage() {
  useStore(); const cur = S.story.ep; const Item = ({ e }) => { return html`<li class=${e.n < cur ? 'past' : ''} id=${'e' + e.n}><span class="dot"></span><button onClick=${() => epSheet(e.n)} style="display:block;width:100%"><span class="a en" style="display:block;font-size:1.125rem;font-weight:550">${e.t}</span><span class="b" style="display:block">第 ${e.n} 集，${e.zh}</span></button><span class="v">${e.lv === 'C1' ? 'C1 ' : ''}${Math.floor(e.dur / 60)}:${String(Math.round(e.dur % 60)).padStart(2, '0')}</span></li>`; };
  return html`<${Page} title="The 8:10 to Cambridge" en sub=${`一部 32 集的广播剧，讲一台落在火车上的录音机。${cur > 1 ? `你听到第 ${Math.min(cur, 32)} 集。` : ''}`}><ol class="map" style="margin-top:26px">${C.story.map(e => Item({ e }))}</ol></${Page}>`;
}
export function epSheet(n) {
  const e = episode(n); sheet(({ close }) => { const to = x => close(() => go(x)), sc = S.story.score[n]; return html`<p class="quiet">${e.zh}，${e.lv}，${Math.floor(e.dur / 60)} 分 ${Math.round(e.dur % 60)} 秒${sc ? `。理解题答对 ${sc[0]} / ${sc[1]}` : ''}</p><p class="en" style="font-size:1.1875rem;line-height:1.5;margin-top:12px">${e.g[0]}</p><div class="rows" style="margin-top:16px"><${Row} icon="phones" a="听，然后答题" onClick=${() => to(`/listen/${n}`)} /><${Row} icon="list" a="精听，对照文字稿" onClick=${() => to(`/study/${n}`)} /><${Row} icon="talk" a="跟读" onClick=${() => to(`/shadow/${n}`)} /><${Row} icon="mic" a="说一句" b=${html`<span class="en">${e.out.q}</span>`} onClick=${() => to(`/say/${n}`)} /><${Row} icon="layers" a="8 个短语" onClick=${() => to(`/deck/s${e.id}`)} /></div>`; }, { title: html`<span class="en">${e.t}</span>` });
}

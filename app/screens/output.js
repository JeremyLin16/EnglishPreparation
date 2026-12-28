/* producing English: one text a week in two sittings, with instant checks; speaking with every answer said twice; and the way back from feedback to review cards */
import { html, useState, useEffect, useRef, useRedraw, useStore, useData, useStrand, useAwake, touch, Session, Page, Loading, I, Btn, Row, Sound, Seg, buzz, go, toast, sheet, copyText, useClip } from '../ui.js';
import { S, set, save, day, IDB } from '../store.js';
import { C } from '../content.js';
import { today, md } from '../dates.js';
import { plan, level, week } from '../route.js';
import { GENRES } from '../plan.js';
import { play, stopClip } from '../audio.js';
import { canHear, canRecord, listen, record, MIC_HELP } from '../speech.js';
import { uid, wordCount, words, plain, clock, shuffle, rng } from '../util.js';
import { askClaude, writingPrompt, speakingPrompt, pasteFixes } from './claude.js';
import { finish } from './today.js';

export const TARGET = { B2: [140, 190], C1: [220, 260] };
const draft = id => { const d = S.drafts[id]; return { text: '', sec: 0, out: '', ...(typeof d === 'string' ? { text: d } : d) }; };

/* ---------- checks the app can do by itself, before anyone reads the text ---------- */
const LINK = ['however', 'therefore', 'although', 'even though', 'moreover', 'furthermore', 'in addition', 'what is more', 'on the other hand', 'whereas', 'while', 'despite', 'in spite of', 'as a result', 'consequently', 'for instance', 'for example', 'such as', 'to sum up', 'in conclusion', 'all things considered', 'on balance', 'nevertheless', 'firstly', 'secondly', 'finally', 'besides', 'in contrast', 'since', 'unless', 'as long as', 'not only'];
const PLAIN = new Set('about after again also and another any are because been before being but can could did does each even every for from get gets getting give goes going good had has have having her here him his how into its just like made make makes many more most much must new not now off one only other our out over own people really same she should some such take than that the their them then there these they thing things think this those through time too two use very want was way well were what when where which who will with would you your'.split(' '));
export function inspect(text, p) {
  const n = wordCount(text), [lo, hi] = TARGET[p.lv], paras = text.split(/\n\s*\n|\n/).filter(x => wordCount(x) > 5).length, t = ' ' + plain(text) + ' ', out = [], formal = ['essay', 'report', 'proposal', 'letter'].includes(p.g);
  out.push(n < lo ? [0, `${n} 词，还差 ${lo - n} 词`, `考试要求 ${lo} 到 ${hi} 词。写少了，内容分上不去。`] : n > hi + 25 ? [0, `${n} 词，多了 ${n - hi} 词`, `考试要求 ${lo} 到 ${hi} 词。删掉重复的意思。`] : [1, `${n} 词，在要求范围内`]);
  out.push(paras >= (p.g === 'essay' ? 4 : 3) ? [1, `分了 ${paras} 段`] : [0, `只分了 ${paras} 段`, p.g === 'essay' ? 'Essay 一般四段：开头、两个主体段、结论。' : '至少分三段，每段讲一件事。']);
  const used = LINK.filter(x => t.includes(' ' + x + ' ')); out.push(used.length >= 4 ? [1, `用了 ${used.length} 种连接词`, used.slice(0, 6).join(', ')] : [0, `只用了 ${used.length} 种连接词`, '试试 however, as a result, even though, in addition。']);
  if (formal) { const c = [...new Set((text.match(/\b(?:\w+n[’']t|(?:i|you|we|they|he|she|it|that|there)[’'](?:m|re|ve|ll|d|s))\b/gi) || []).map(x => x.toLowerCase()))]; out.push(c.length ? [0, '正式文体不用缩写', c.slice(0, 5).join(', ')] : [1, '没有缩写，语气正式']); }
  const f = {}; for (const w of words(text)) { const k = w.toLowerCase(); if (k.length > 3 && !PLAIN.has(k)) f[k] = (f[k] || 0) + 1; } const task = new Set(words(p.task).map(x => x.toLowerCase())), rep = Object.entries(f).filter(([k, v]) => v >= Math.max(5, n / 40) && !task.has(k)).map(([k, v]) => `${k} ${v} 次`); if (rep.length) out.push([0, '有些词重复太多', rep.slice(0, 4).join('，')]);
  const mine = [...C.cards.values()].filter(c => S.cards[c.id] && /\s/.test(c.term) && !/\b(someone|something|somebody|oneself|sb|sth|doing|do)\b|\(|\//.test(c.term) && t.includes(' ' + plain(c.term) + ' ')).map(c => c.term); if (mine.length) out.push([1, `用上了 ${mine.length} 个学过的短语`, mine.slice(0, 5).join(', ')]);
  return out;
}

/* ---------- writing ---------- */
function choose(W, pid) {
  if (pid !== 'week' && pid !== 'timed') return W.prompts.find(x => x.id === pid); const p = plan(), g = pid === 'timed' ? 'essay' : p.genre, lv = p.lv, all = W.prompts.filter(x => x.lv === lv && x.g === g), list = all.length ? all : W.prompts.filter(x => x.lv === lv), used = new Set(S.essays.map(e => e.pid || e.prompt));
  return list.find(x => S.drafts[x.id] && !S.drafts[x.id].essay) || list.find(x => !used.has(x.id)) || list[Math.max(0, week()) % list.length];
}
/* the text of the week: planned and half written the first time, finished and checked the second time. S.text remembers it in between;
   a text that was finished early is improved the second time. Opening a finished stop again shows the same text */
export function Write({ pid, q }) {
  const [d, err, retry] = useData('writing'), pr = useRef(null), [stage, setStage] = useState(''), [text, setText] = useState(null), [out, setOut] = useState(''), [sec, setSec] = useState(0), base = useRef({ sec: 0, out: false, again: false }).current, box = useRef(), saved = useRef(null), timed = pid === 'timed' || q.timed, weekly = pid === 'week'; useStrand('out');
  if (d && !pr.current) { const t = weekly && ((day().stops || {}).write || (plan().write === 2 && S.text)) || {}; pr.current = t.pid && d[0].prompts.find(x => x.id === t.pid) || choose(d[0], pid); saved.current = t.essay && S.essays.find(x => x.id === t.essay) || null; base.again = !!saved.current && plan().write === 2; }
  const p = pr.current, now = stage || (saved.current ? 'check' : 'write'), first = weekly && plan().write !== 2, lim = timed && p ? (p.lv === 'C1' ? 45 : 40) * 60 : 0;
  useEffect(() => { if (p && text == null) { const w = draft(p.id), e = saved.current, x = e && w.essay !== e.id ? { text: e.text, sec: e.sec || 0, out: '' } : w; setText(x.text); setOut(x.out); setSec(x.sec); base.sec = x.sec; base.out = first && !e || !!x.out; } }, [!!p]);
  useEffect(() => { if (now !== 'write' || !p) return; const id = setInterval(() => { if (!document.hidden) setSec(s => s + 1); }, 1000); return () => clearInterval(id); }, [now, !!p]);
  const keep = useRef(); keep.current = () => { if (p && text != null && now === 'write') { if (text.trim() || out.trim()) S.drafts[p.id] = { text, sec, ...(out.trim() ? { out } : {}), ...(saved.current ? { essay: saved.current.id } : {}) }; else delete S.drafts[p.id]; save(); } };
  useEffect(() => { const id = setTimeout(() => keep.current(), 600); return () => clearTimeout(id); }, [text, out]); useEffect(() => () => keep.current(), []);
  useEffect(() => { const t = box.current; if (t) { t.style.height = 'auto'; t.style.height = Math.max(240, t.scrollHeight + 4) + 'px'; } }, [text, now]);
  if (!d) return html`<${Session}><${Loading} err=${err} retry=${retry} what="题目" /></${Session}>`; if (!p) return html`<${Session}><div class="empty"><h1>没有这道题</h1></div></${Session}>`;
  const g = d[0].genres[p.g], n = wordCount(text || ''), [lo, hi] = TARGET[p.lv], left = lim ? lim - sec : 0, pause = first && n < lo && !saved.current, half = Math.round(lo / 20) * 10;
  const put = t => { const el = box.current, s = el ? el.selectionStart : text.length, a = text.slice(0, s), b = text.slice(el ? el.selectionEnd : s), x = t.replace(/[,…]+$/, m => m.includes(',') ? ',' : '').replace(/…/g, '...'), ins = (a && !/\s$/.test(a) ? ' ' : '') + x + ' '; setText(a + ins + b); setTimeout(() => { if (box.current) { box.current.focus(); box.current.selectionStart = box.current.selectionEnd = (a + ins).length; } }, 350); };
  const submit = () => { saved.current = saved.current || { id: uid(), pid: p.id, at: today(), g: p.g, lv: p.lv, title: p.title, sec }; Object.assign(saved.current, { text: text.trim(), words: n, sec }); base.again = false; set(s => { if (!s.essays.includes(saved.current)) s.essays.unshift(saved.current); delete s.drafts[p.id]; }); setStage('check'); };
  /* what the second sitting finds: the draft, or the text you handed in */
  const end = e => { if (weekly && q.stop) S.text = first ? { pid: p.id, lv: p.lv, at: today(), ...(e ? { essay: e.id } : {}) } : null; finish(q.stop, { txt: e ? `写了 ${e.words || wordCount(e.text)} 个词` : `写了 ${n} 个词，下次写完`, ...(weekly ? { pid: p.id, ...(e ? { essay: e.id } : {}) } : {}) }); };
  if (now === 'check') return html`<${Review} p=${p} e=${saved.current} model=${d[0].models[p.id]} again=${base.again} onEdit=${() => setStage('write')} onDone=${() => end(saved.current)} />`;
  return html`<${Session} at=${n / lo} label="词数进度" right=${html`<span class=${`tag num ${lim && left < 300 ? 'on' : ''}`} role="timer">${lim ? (left >= 0 ? clock(left) : '超时 ' + clock(-left)) : clock(sec - base.sec)}</span>`} foot=${html`<div style="display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center"><p class="num" style="font-weight:600;min-width:5.5em">${n} 词<span class="quiet small" style="display:block;font-weight:400">${pause ? `今天写到 ${half} 左右` : `要求 ${lo} 到 ${hi}`}</span></p>${pause ? html`<${Btn} disabled=${n < 20} onClick=${() => { keep.current(); end(null); }}>今天先写到这</${Btn}>` : html`<${Btn} disabled=${n < 20} onClick=${submit}>写完了</${Btn}>`}</div>`}>
    <div style="padding-top:10px"><p class="quiet small">${p.lv} 写作 Part ${p.part}，${GENRES[p.g]}${weekly && q.stop ? `，${first ? '第 1 次，共 2 次' : '第 2 次，共 2 次'}` : ''}</p><h1 style="font-size:1.5rem">${p.title}</h1>
      <div class="en" style="margin-top:12px;font-size:1.125rem;line-height:1.55">${p.task.split('\n').filter(Boolean).map(x => html`<p style="margin-top:8px">${x}</p>`)}${p.notes && p.notes.length > 0 && html`<ul style="margin-top:10px;display:grid;gap:4px">${p.notes.map(x => html`<li style="padding-left:18px;position:relative"><span style="position:absolute;left:2px;top:.72em;width:6px;height:6px;border-radius:50%;background:var(--now);border:1.5px solid var(--line)"></span>${x}</li>`)}</ul>`}</div>
      <div class="tags" style="margin-top:16px"><button class="tag" onClick=${() => sheet(() => html`<ol class="stack" style="gap:12px;padding-top:4px">${g.structure.map(x => html`<li>${x}</li>`)}</ol>`, { title: `${GENRES[p.g]}的结构` })}><${I} n="list" />结构</button><button class="tag" onClick=${() => sheet(({ close }) => html`<p class="quiet">点一句，插到光标处。</p><div class="rows" style="margin-top:10px">${g.phrases.map(x => html`<${Row} en a=${x} go=${false} onClick=${() => close(() => put(x))} />`)}</div>`, { title: '可以用的句型' })}><${I} n="plus" />句型</button></div>
      ${base.out && html`<label class="lab" for="outline">提纲${first ? '，每段一句话，中文英文都行' : ''}</label><textarea id="outline" class="field-in" style="min-height:112px;field-sizing:content" value=${out} onInput=${e => setOut(e.currentTarget.value)}></textarea>`}
      <label class="lab" for="essay">正文</label><textarea id="essay" ref=${box} class="field-in en" style="font-size:1.1875rem;line-height:1.65" placeholder=${pause ? '先写前半篇' : '从这里开始写'} value=${text || ''} onInput=${e => setText(e.currentTarget.value)} spellcheck=${!lim} autocapitalize="sentences"></textarea></div></${Session}>`;
}
/* `again`: the text was finished last time, so today it gets better instead of longer */
export function Review({ p, e, model, onEdit, onDone, again }) {
  const [show, setShow] = useState(false), list = inspect(e.text, p);
  return html`<${Session} at=${1} label="进度" foot=${again ? html`<div class="pair"><button class="btn soft" onClick=${onDone}>不改了</button><button class="btn" onClick=${onEdit}>改一遍</button></div>` : html`<${Btn} onClick=${onDone}>完成</${Btn}>`}><div style="padding-top:12px"><h1 style="font-size:1.625rem">${again ? '这篇已经写完，今天改好它' : '先看看这几点'}</h1>${again && html`<p class="quiet" style="margin-top:4px">对照下面几点和范文，挑两三处改。改过的句子记得最牢。</p>`}<div class="rows" style="margin-top:12px">${list.map(([ok, a, b]) => html`<div class="row"><${I} n=${ok ? 'check' : 'info'} c="lead" /><span class="tx"><span class="a" style="display:block">${a}</span>${b && html`<span class=${`b ${/[a-z]/i.test(b) && !/[\u4e00-\u9fff]/.test(b) ? 'en' : ''}`} style="display:block">${b}</span>`}</span></div>`)}</div>
    ${onEdit && !again && html`<button class="link" onClick=${onEdit}>回去改一改</button>`}
    <h2 style="margin-top:26px">再让 Claude 当考官</h2><p class="quiet" style="margin-top:4px">按剑桥的四项标准打分、改错。把它的回复粘贴回来，错误会变成复习卡。</p><div class="stack" style="margin-top:14px"><button class="btn soft" onClick=${() => askClaude(writingPrompt(p, e.text, p.lv))}><${I} n="ext" />发给 Claude 批改</button><button class="btn soft" onClick=${() => pasteFixes('essay:' + e.id)}><${I} n="copy" />粘贴批改结果</button></div>
    ${model && html`<h2 style="margin-top:30px">范文</h2>${show ? html`<div class="prose en" style="margin-top:8px">${model.split(/\n+/).map(x => html`<p>${x}</p>`)}</div>` : html`<p class="quiet" style="margin-top:4px">写完再看效果最好：找出它做到了、而你没做到的一件事。</p><button class="btn soft" style="margin-top:12px" onClick=${() => setShow(true)}>看范文</button>`}`}
    <h2 style="margin-top:30px">你写的</h2><div class="prose en" style="margin:8px 0 10px">${e.text.split(/\n+/).map(x => html`<p>${x}</p>`)}</div></div></${Session}>`;
}
export function WritingList() {
  const [d, err, retry] = useData('writing'), [lv, setLv] = useState(level()); useStore(); const done = new Set(S.essays.map(e => e.pid || e.prompt));
  return html`<${Page} title="写作" sub="B2 写 140 到 190 词，C1 写 220 到 260 词。">${!d ? html`<${Loading} err=${err} retry=${retry} />` : html`<div style="margin-top:18px"><${Seg} label="级别" of=${[['B2', 'B2'], ['C1', 'C1']]} at=${lv} set=${setLv} /></div>
    ${S.essays.length > 0 && html`<section><div class="rows"><${Row} icon="pen" a="我写过的" v=${`${S.essays.length} 篇`} to="/essays" /></div></section>`}
    ${Object.keys(GENRES).map(g => { const l = d[0].prompts.filter(p => p.g === g && p.lv === lv); return l.length > 0 && html`<section><h2>${GENRES[g]}<span class="en quiet" style="font-weight:400;font-size:1rem"> ${d[0].genres[g].en}</span></h2><div class="rows">${l.map(p => html`<${Row} a=${p.title} b=${p.g === 'essay' ? '必写题' : '选写题'} v=${S.drafts[p.id] ? '草稿' : done.has(p.id) ? '写过' : ''} to=${`/write/${p.id}`} />`)}</div></section>`; })}`}</${Page}>`;
}
export function Essays() {
  useStore(); const [d] = useData('writing');
  const open = e => sheet(({ close }) => { const p = (d && d[0].prompts.find(x => x.id === (e.pid || e.prompt))) || { g: e.g || 'essay', lv: e.lv || 'B2', task: e.title || '', notes: [] }; return html`<p class="quiet">${md(e.at)}，${e.words || wordCount(e.text)} 词</p><div class="prose en" style="margin-top:12px">${e.text.split(/\n+/).map(x => html`<p>${x}</p>`)}</div><div class="stack" style="margin-top:20px"><${Btn} icon="ext" onClick=${() => askClaude(writingPrompt(p, e.text, p.lv))}>发给 Claude 批改</${Btn}><button class="btn soft" onClick=${() => close(() => pasteFixes('essay:' + e.id))}>粘贴批改结果</button><div class="pair"><button class="btn plain" onClick=${() => copyText(e.text).then(ok => toast(ok ? '已复制' : '复制不了，长按文字选择'))}>复制</button><button class="btn plain" onClick=${() => { const i = S.essays.indexOf(e); close(); set(s => s.essays.splice(i, 1)); toast('已删除', '撤销', () => set(s => s.essays.splice(i, 0, e))); }}>删除</button></div></div>`; }, { title: e.title || GENRES[e.g] || '作文' });
  return html`<${Page} title="我写过的">${S.essays.length ? html`<div class="rows" style="margin-top:18px">${S.essays.map(e => html`<${Row} a=${e.title || '作文'} b=${`${GENRES[e.g] || ''}，${e.words || wordCount(e.text)} 词`} v=${md(e.at)} onClick=${() => open(e)} />`)}</div>` : html`<div class="empty"><h2>还没有作文</h2><p class="quiet">每周写一篇，写完会存在这里。</p><button class="btn soft" style="margin-top:16px" onClick=${() => go('/writing')}>挑一道题</button></div>`}</${Page}>`;
}

/* ---------- speaking ---------- */
export function useMic(max = 0) {
  const f = useRedraw(), r = useRef({ on: false, sec: 0, text: '', url: '', blob: null, err: '' }).current, h = useRef(null), id = useRef(0), stop = () => { if (h.current) h.current.stop(); };
  useEffect(() => () => { clearInterval(id.current); stop(); }, []);
  const clear = () => { Object.assign(r, { on: false, sec: 0, text: '', url: '', blob: null, err: '' }); f(); };
  const start = async mode => {
    stopClip(); Object.assign(r, { on: true, sec: 0, text: '', url: '', blob: null, err: '' }); f(); buzz(10); const t0 = Date.now(); clearInterval(id.current); id.current = setInterval(() => { r.sec = (Date.now() - t0) / 1000; touch(); if (max && r.sec >= max) stop(); f(); }, 250);
    const end = () => { clearInterval(id.current); r.on = false; h.current = null; buzz(10); f(); };
    if (mode === 'time') { await new Promise(res => { h.current = { stop: res }; }); end(); return; }
    if (mode === 'tape') { try { h.current = await record(); } catch (e) { r.err = MIC_HELP['not-allowed']; end(); return; } const x = await h.current.done; r.url = x.url; r.blob = x.blob; r.sec = x.sec; end(); return; }
    h.current = listen({ long: true, onText: t => { r.text = t; f(); } }); const x = await h.current.done; if (x.error) r.err = MIC_HELP[x.error] || '语音识别出错了，换成录音试试。'; else r.text = x.text; end();
  };
  return { ...r, start, stop, clear };
}
const DO = { 1: '像聊天一样回答，每题说两三句，给一个理由或例子。', 2: '说满一分钟。先比较两张图，再回答问题。考试给照片，这里用一句话描述画面。', 3: '两分钟，尽量谈到每个选项。一个人练的时候，把两个人的话都说出来。', 4: '说出看法，加上理由和例子。每题说半分钟左右。' };
/* the questions of one part. Ten minutes at the table hold more of them than the exam does (`exam`: the real number). New ones come first,
   then the ones you answered longest ago; a set that belongs to today stays the same when you come back to it */
export function speakingSet(D, part, lv, seed, exam) {
  const g = rng('sp' + seed + part), t = today(), rank = k => { const at = S.seen['sp:' + k]; return !at ? '1' : at === t && seed === t ? '0' : '2' + at; };
  const pick = (p, n) => shuffle(D[p].map((x, i) => ({ x, k: `${p}:${i}` })).filter(o => !o.x.lv || o.x.lv === lv), g).sort((a, b) => rank(a.k).localeCompare(rank(b.k))).slice(0, n);
  const talk = n => pick('p4', n).map(({ x, k }) => ({ part: 4, q: x, k, sec: 35 }));
  if (part === 1) return pick('p1', exam ? 4 : 6).map(({ x, k }) => ({ part, q: x, k, sec: 25 }));
  if (part === 2) return pick('p2', exam ? 1 : 2).flatMap(({ x, k }) => [{ part, q: x.q, k, pics: [x.a, x.b, x.c].filter(Boolean), sec: 60 }, { part, q: x.f, sec: 25, tip: '考试时，这个问题问的是对方讲完图片后的你，回答 20 到 30 秒。' }]);
  if (part === 3) return pick('p3', 1).flatMap(({ x, k }) => [{ part, q: x.q, k, opts: x.opts, sec: 120 }, { part, q: x.dec, sec: 60, tip: '一分钟内做出决定，并说明理由。' }]).concat(exam ? [] : talk(2));
  return talk(exam ? 3 : 6);
}
/* words a minute, when there is enough speech to measure */
const pace1 = t => t.text && t.sec >= 8 && wordCount(t.text) >= 5 ? Math.round(wordCount(t.text) / t.sec * 60) : 0;
/* `rounds`: the same answer again in less time. The words are already there, so the second time is faster and has fewer gaps; that is how fluency grows */
function Speaking({ items, phrases, title, q, lv, rounds = [1] }) {
  const [i, setI] = useState(0), [k, setK] = useState(0), log = useRef([]), takes = useRef([]), x = items[i], aim = r => Math.round(x.sec * rounds[r] / 5) * 5, goal = x ? aim(k) : 0, mic = useMic(goal * 2.5), modes = [canHear() && ['text', '转成文字'], canRecord() && ['tape', '录音']].filter(Boolean), [mode, setMode] = useState(modes.some(m => m[0] === S.settings.voice) ? S.settings.voice : modes.length ? modes[0][0] : 'time'); useStrand(k ? 'flu' : 'out'); useAwake(mic.on);
  const said = !mic.on && mic.sec > 1, over = i >= items.length, more = k + 1 < rounds.length, take = () => ({ goal, sec: mic.sec, text: mic.text.trim(), url: mic.url, blob: mic.blob });
  const again = () => { takes.current.push(take()); mic.clear(); setK(k + 1); };
  const next = () => { const all = [...takes.current, take()], z = all[all.length - 1], id = uid(), sec = Math.round(z.sec); takes.current = []; log.current.push({ ...x, takes: all }); if (x.k) S.seen['sp:' + x.k] = today(); if (z.text) S.says = [{ id, at: today(), part: x.part, q: x.q, text: z.text, sec }, ...S.says].slice(0, 200); if (z.blob) IDB.put('rec', { id, at: Date.now(), kind: 'speaking', part: x.part, q: x.q, blob: z.blob, sec }).catch(() => {}); save(); mic.clear(); setK(0); setI(i + 1); };
  if (over) {
    const all = log.current.map(a => ({ ...a, z: a.takes[a.takes.length - 1] })), tot = all.reduce((t, a) => t + a.takes.reduce((n, y) => n + y.sec, 0), 0), txt = all.filter(a => a.z.text), up = all.filter(a => a.takes.length > 1 && pace1(a.takes[0]) && pace1(a.z)).map(a => pace1(a.z) / pace1(a.takes[0])), gain = up.length ? Math.round((up.reduce((a, b) => a + b, 0) / up.length - 1) * 100) : 0;
    return html`<${Session} at=${1} label="进度" foot=${html`<${Btn} onClick=${() => finish(q.stop, { txt: `说了 ${tot >= 60 ? Math.floor(tot / 60) + ' 分 ' : ''}${Math.round(tot % 60)} 秒` })}>完成</${Btn}>`}><div style="padding-top:12px"><h1 style="font-size:1.625rem">说了 ${clock(tot)}</h1><p class="quiet" style="margin-top:4px">${gain > 2 ? `最后一遍的语速平均快了 ${gain}%。` : ''}${txt.length ? '回头看看自己说的话，有没有一句可以说得更好？' : '听一遍自己的录音，找出一处停顿最长的地方，再说一次。'}</p>
      <div class="rows" style="margin-top:16px">${all.map(a => html`<div style="padding:14px 0"><p class="quiet small">${[a.part ? `Part ${a.part}` : '', ...a.takes.map((y, n) => `${a.takes.length > 1 ? `第 ${n + 1} 遍 ` : '说了 '}${clock(y.sec)}${pace1(y) ? `，每分钟 ${pace1(y)} 词` : ''}`)].filter(Boolean).join('；')}</p><p class="en" style="font-weight:600;line-height:1.45">${a.q}</p>${a.z.text && html`<p class="en" style="margin-top:6px;line-height:1.55">${a.z.text}</p>`}${a.z.url && html`<div class="tags" style="margin-top:8px">${a.takes.filter(y => y.url).map((y, n, l) => html`<${Tape} url=${y.url} label=${l.length > 1 ? `听第 ${n + 1} 遍` : undefined} />`)}</div>`}</div>`)}</div>
      ${txt.length > 0 && html`<div class="stack" style="margin-top:18px"><button class="btn soft" onClick=${() => askClaude(speakingPrompt(txt.map((a, n) => `${n + 1}. ${a.q}`).join('\n'), txt.map((a, n) => `${n + 1}. ${a.z.text}`).join('\n'), lv))}><${I} n="ext" />发给 Claude 批改</button><button class="btn soft" onClick=${() => pasteFixes('speaking')}><${I} n="copy" />粘贴批改结果</button></div>`}</div></${Session}>`;
  }
  const ph = shuffle(phrases[x.part] || [], rng(x.q)).slice(0, 4), late = mic.on && mic.sec > goal, last = i + 1 >= items.length, before = takes.current[k - 1], p0 = before && pace1(before), p1 = said && pace1({ sec: mic.sec, text: mic.text }), step = (k + (mic.on ? Math.min(1, mic.sec / goal) : said ? 1 : 0)) / rounds.length;
  return html`<${Session} at=${(i + step) / items.length} label="口语进度" right=${html`<span class="tag num" role="timer">${clock(mic.sec)} / ${clock(goal)}</span>`}
    foot=${mic.on ? html`<${Btn} icon="stop" onClick=${mic.stop}>${late ? '时间到了，说完就停' : '说完了'}</${Btn}>` : said ? (more ? html`<div class="pair" style="grid-template-columns:auto 1fr"><button class="btn soft" onClick=${next}>${last ? '看总结' : '下一题'}</button><button class="btn" onClick=${again}>再说一遍，${aim(k + 1)} 秒</button></div>` : html`<${Btn} onClick=${next}>${last ? '看总结' : '下一题'}</${Btn}>`) : html`<${Btn} icon="mic" onClick=${() => mic.start(mode)}>${mode === 'time' ? '开始计时' : '开始说'}</${Btn}>`}>
    <div class="q" key=${i} style="padding-top:12px"><div><p class="quiet small">${title}${x.part ? `，Part ${x.part}` : ''}${rounds.length > 1 ? `，第 ${k + 1} 遍，共 ${rounds.length} 遍` : ''}</p><h1 class="en" style="font-size:1.4375rem;font-weight:550;line-height:1.42;margin-top:4px">${x.q}</h1>${!k && html`<div style=${`margin-top:10px${mic.on ? ';visibility:hidden' : ''}`}><${Sound} text=${x.q} label="听问题" /></div>`}</div>
      ${x.pics && html`<div class="stack">${x.pics.map((t, n) => html`<div class="note" style="display:grid;grid-template-columns:auto 1fr;gap:12px"><b>图 ${n + 1}</b><span class="en">${t}</span></div>`)}</div>`}${x.opts && html`<div class="tags">${x.opts.map(o => html`<span class="tag en" style="white-space:normal;font-weight:450;font-size:1.0625rem">${o}</span>`)}</div>`}
      ${mic.on || mic.text ? html`<div>${mic.on && html`<p style="display:flex;align-items:center;gap:9px;font-weight:600"><span class="meter"></span>${mode === 'text' ? '正在听' : mode === 'tape' ? '正在录音' : '计时中'}</p>`}${mode === 'text' && html`<p class="en" style="font-size:1.1875rem;line-height:1.55;margin-top:8px" aria-live="polite">${mic.text || html`<span class="quiet">开始说吧</span>`}</p>`}</div>` : !said && html`<p class="quiet">${k ? `同样的内容再说一遍，用 ${goal} 秒说完。不用念得更快，少停顿就行。` : x.tip || DO[x.part]}</p>`}
      ${said && html`<div><p style="font-weight:600" role="status">说了 ${Math.round(mic.sec)} 秒${p1 ? `，每分钟 ${p1} 词` : ''}。${p0 && p1 ? `上一遍 ${p0} 词。` : before && !p1 ? `上一遍 ${Math.round(before.sec)} 秒。` : ''}</p><div class="tags" style="margin-top:10px">${mic.url && html`<${Tape} url=${mic.url} />`}<button class="tag" onClick=${mic.clear}><${I} n="undo" />这遍重来</button></div></div>`}${mic.err && html`<p class="bad" role="alert">${mic.err}</p>`}
      ${ph.length > 0 && html`<div><h2 style="font-size:1.0625rem">可以用的句子</h2><ul class="en" style="margin-top:6px;display:grid;gap:5px;font-size:1.125rem">${ph.map(t => html`<li>${t}</li>`)}</ul></div>`}
      ${!mic.on && !said && modes.length > 1 && html`<${Seg} label="怎么练" of=${modes} at=${mode} set=${m => { setMode(m); S.settings.voice = m; save(); }} />`}</div></${Session}>`;
}
export function Tape({ url, label = '听自己的录音' }) { const on = useClip() === url; return html`<button class=${`sound ${on ? 'on' : ''}`} onClick=${() => on ? stopClip() : play(url)}><${I} n=${on ? 'stop' : 'play'} />${label}</button>`; }
const useSet = (part, q, exam) => { const [d, err, retry] = useData('speaking'), r = useRef(null), lv = q.lv || level(); if (d && !r.current) r.current = part.flatMap(n => speakingSet(d[0], n, lv, q.stop ? today() : Date.now(), exam)); return [d, r.current, lv, html`<${Session}><${Loading} err=${err} retry=${retry} what="题目" /></${Session}>`]; };
export function Speak({ part, q }) { const [d, items, lv, wait] = useSet([Math.min(4, Math.max(1, +part || 1))], q); return d ? html`<${Speaking} items=${items} phrases=${d[0].phrases} title=${`${lv} 口语`} lv=${lv} q=${q} rounds=${[1, 0.75]} />` : wait; }
export function Oral({ q }) { const [d, items, lv, wait] = useSet([1, 2, 3, 4], q, true); return d ? html`<${Speaking} items=${items} phrases=${d[0].phrases} title=${`${lv} 口语模拟`} lv=${lv} q=${q} />` : wait; }

/* after listening or reading: tell it three times, 60, 45 and 30 seconds; retelling turns input into output */
const TELL = ['The main idea was that…', 'What surprised me was…', 'According to the speaker,…', 'It made me think about…', 'I’m not sure I agree that…', 'To sum up,…'];
export function Retell({ q }) {
  const about = q.t || ((day().stops || {}).real || {}).about, items = useRef([{ part: 0, q: about ? `Tell a friend what “${about}” was about, and what you think of it.` : 'Tell a friend about the last thing you listened to or read, and what you think of it.', sec: 60, tip: '不用背原话。先说主题，再说一个让你印象深的细节，最后说你的看法。' }]).current;
  return html`<${Speaking} items=${items} phrases=${{ 0: TELL }} title="复述" lv=${level()} q=${q} rounds=${[1, 0.75, 0.5]} />`;
}

const PARTNER = lv => `You are my speaking partner and examiner for the ${lv === 'C1' ? 'C1 Advanced' : 'B2 First'} Speaking test. Let's practise by voice. Rules:
- First ask me two short Part 1 questions, one at a time, and wait for my answer each time.
- Then give me a Part 3 task (one question and five options) and discuss it with me as the other candidate. Keep each of your turns under 30 words and always end with a question.
- After about two minutes, ask me to decide, then ask two Part 4 questions.
- At the end, tell me in Chinese my three most important mistakes with corrections, and one thing I did well.
Start now with the first question.`;
export function SpeakingList() {
  const [lv, setLv] = useState(level()); useStore();
  return html`<${Page} title="口语" sub="每道题说两遍，第二遍时间短一点，说起来会更顺。"><div style="margin-top:18px"><${Seg} label="级别" of=${[['B2', 'B2'], ['C1', 'C1']]} at=${lv} set=${setLv} /></div>
    <section><div class="rows"><${Row} a="Part 1，个人问答" b="六个生活话题的小问题" v="8 分钟" to=${`/speak/1?lv=${lv}`} /><${Row} a="Part 2，比较图片" b="两组图片，每组连续说一分钟" v="8 分钟" to=${`/speak/2?lv=${lv}`} /><${Row} a="Part 3，一起讨论" b="围绕五个选项讨论，再做决定" v="9 分钟" to=${`/speak/3?lv=${lv}`} /><${Row} a="Part 4，延伸问题" b="六个问题，说出看法和理由" v="8 分钟" to=${`/speak/4?lv=${lv}`} /><${Row} icon="clock" a="四个部分连着练" b="和考试一样的顺序，每题只说一遍" v="12 分钟" to=${`/oral?lv=${lv}`} /></div></section>
    <section><h2>找个人对练</h2><p class="quiet" style="margin-bottom:8px">考试是两个人一组。没有搭档的时候，用 Claude 的语音模式练。</p><div class="rows"><${Row} icon="talk" a="让 Claude 当搭档" b="复制开场白，打开 Claude，再点语音" onClick=${() => askClaude(PARTNER(lv))} /></div></section>
    <section><h2>说过的</h2><div class="rows"><${Row} icon="list" a="文字记录" v=${`${S.says.length} 段`} to="/says" /><${Row} icon="mic" a="录音" to="/tapes" /></div></section></${Page}>`;
}
export function Says() {
  useStore(); const del = x => { const i = S.says.indexOf(x); set(s => s.says.splice(i, 1)); toast('已删除', '撤销', () => set(s => s.says.splice(i, 0, x))); };
  return html`<${Page} title="说过的话">${S.says.length ? html`<div class="rows" style="margin-top:18px">${S.says.map(x => html`<${Row} en a=${x.q} b=${`${md(x.at)}，${x.sec ? clock(x.sec) + '，' : ''}${wordCount(x.text)} 个词`} onClick=${() => sheet(({ close }) => html`<p class="en" style="font-weight:600;line-height:1.45">${x.q}</p><p class="en" style="margin-top:12px;font-size:1.125rem;line-height:1.6">${x.text}</p><div class="stack" style="margin-top:20px"><${Btn} icon="ext" onClick=${() => askClaude(speakingPrompt(x.q, x.text, level()))}>发给 Claude 批改</${Btn}><button class="btn soft" onClick=${() => close(() => pasteFixes('say:' + x.id))}>粘贴批改结果</button><button class="btn plain" onClick=${() => close(() => del(x))}>删除</button></div>`, { title: md(x.at) })} />`)}</div>` : html`<div class="empty"><h2>还没有记录</h2><p class="quiet">用「转成文字」练口语，你说的话会存在这里，可以拿去让 Claude 批改。</p></div>`}</${Page}>`;
}
export function Tapes() {
  const [l, setL] = useState(null), get = () => IDB.all('rec').then(x => setL(x.sort((a, b) => b.at - a.at)), () => setL([])); useEffect(() => { get(); }, []);
  return html`<${Page} title="录音" sub="只存在这台手机上。隔几周再听，能听出进步。">${l && (l.length ? html`<div class="rows" style="margin-top:18px">${l.map(x => html`<div style="padding:14px 0"><p class="en" style="line-height:1.45">${x.q || x.title || '录音'}</p><p class="quiet small" style="margin:2px 0 8px">${new Date(x.at).getMonth() + 1} 月 ${new Date(x.at).getDate()} 日${x.sec ? '，' + clock(x.sec) : ''}</p><div class="tags"><${TapeOf} x=${x} /><button class="sound" onClick=${() => IDB.del('rec', x.id).then(get)}><${I} n="trash" />删除</button></div></div>`)}</div>` : html`<div class="empty"><h2>还没有录音</h2><p class="quiet">练口语时选「录音」，就会存在这里。</p></div>`)}</${Page}>`;
}
function TapeOf({ x }) { const u = useRef(null); useEffect(() => () => { if (u.current) URL.revokeObjectURL(u.current); }, []); if (!u.current) u.current = URL.createObjectURL(x.blob); return html`<${Tape} url=${u.current} label="播放" />`; }

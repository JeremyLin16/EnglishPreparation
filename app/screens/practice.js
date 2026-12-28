/* short questions with instant feedback: mixed practice, grammar topics, single parts, old mistakes, dictation */
import { html, useState, useEffect, useRef, useRedraw, useStrand, useStore, useData, Session, Page, Loading, I, Btn, Row, Seg, Bold, buzz, back, go, toast, useClip } from '../ui.js';
import { S, set, save, answered, pace } from '../store.js';
import { today } from '../dates.js';
import { plan, taught, level } from '../route.js';
import * as mix from '../mix.js';
import { question, right, answerText, answer } from '../mix.js';
import { C } from '../content.js';
import { words, plain, rng, shuffle } from '../util.js';
import { play } from '../audio.js';
import { finish } from './today.js';
import { Paper } from './exam.js';
import { onWord } from './words.js';

/* the three question files, shared by every screen below */
export function useBanks() { const [d, err, retry] = useData('uoe', 'grammar', 'tests'); if (d && !mix.B.uoe) Object.assign(mix.B, { uoe: d[0], grammar: d[1], tests: d[2] }); return [!!d, err, retry]; }
const Stem = ({ q, v, open }) => String(q.stem).split(/_{3,}/).map((x, i) => html`${i ? html`<span class="blank" style=${`min-width:${open ? 'auto' : '3.5em'};color:var(--ink)`}>${open ? answerText(q) : v && q.type === 'type' ? v : '\u00a0'}</span>` : ''}${x}`);

export function Quiz({ keys, onDone, title }) {
  const [i, setI] = useState(0), [v, setV] = useState(null), [txt, setTxt] = useState(''), log = useRef([]), inp = useRef(), took = useRef({ sec: 0, at: Date.now() }).current, q = question(keys[i]), open = v != null, ok = open && right(q, v); useStrand('lang');
  useEffect(() => { if (q.type === 'type' && inp.current && matchMedia('(pointer: fine)').matches) inp.current.focus(); }, [i]);
  const check = x => { if (open) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); setV(x); const r = right(q, x); log.current.push([q.key, r]); answer(q, r); buzz(r ? 10 : [8, 40, 8]); };
  const next = () => { took.sec += Math.min(120, (Date.now() - took.at) / 1000); took.at = Date.now(); if (i + 1 < keys.length) { setI(i + 1); setV(null); setTxt(''); } else { pace('q', took.sec, keys.length); onDone(log.current.filter(x => x[1]).length, keys.length, log.current); } };
  return html`<${Session} h="练习" at=${(i + (open ? 1 : 0)) / keys.length} label="题目进度" foot=${open ? html`<${Btn} onClick=${next}>${i + 1 < keys.length ? '下一题' : '完成'}</${Btn}>` : q.type === 'type' ? html`<div class="pair" style="grid-template-columns:auto 1fr"><button class="btn soft" onClick=${() => check('')}>不会</button><button class="btn" disabled=${!txt.trim()} onClick=${() => check(txt)}>检查</button></div>` : null}>
    <div class="q" key=${i} style="padding-top:12px"><p class="quiet small">${title || q.from}${q.instr ? `，${q.instr}` : ''}</p>
      ${q.first && html`<p class="first en">${q.first}</p>`}${q.word && html`<p class="word">${q.word}</p>`}${q.root && html`<p class="word">${q.root}</p>`}
      <p class="stem en" onClick=${open ? onWord() : undefined}><${Stem} q=${q} v=${txt} open=${open} /></p>
      ${q.type === 'pick' ? html`<div class="opts">${q.opts.map((o, k) => html`<button class=${`opt en ${!open ? '' : k === q.ans ? 'yes' : k === v ? 'no' : 'off'}`} disabled=${open} onClick=${() => check(k)}><span>${o}</span>${open && k === q.ans ? html`<${I} n="check" />` : open && k === v ? html`<${I} n="close" />` : ''}</button>`)}</div>`
        : html`<input ref=${inp} class="field-in typed" value=${txt} disabled=${open} onInput=${e => setTxt(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && txt.trim()) { e.preventDefault(); check(txt); } }} placeholder="你的答案" aria-label="你的答案" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" />`}
      ${open && html`<div class=${`answer ${ok ? '' : 'no'}`} role="status"><p class="r">${ok ? html`<${I} n="check" />对了` : html`正确答案`}</p>${!ok && html`<p class="en">${q.ans instanceof Array ? q.ans.slice(0, 3).join(' / ') : answerText(q)}</p>`}${q.note && html`<p><${Bold} t=${q.note} /></p>`}${!ok && html`<p class="quiet small">明天会再考你一次。</p>`}</div>`}</div></${Session}>`;
}
const Wait = ({ err, retry }) => html`<${Session}><${Loading} err=${err} retry=${retry} what="题目" /></${Session}>`;
const Nothing = ({ h, p }) => html`<${Session} at=${1} foot=${html`<${Btn} onClick=${back}>返回</${Btn}>`}><div class="empty"><h1>${h}</h1><p class="quiet">${p}</p></div></${Session}>`;
const leave = q => (ok, of) => { save(true); if (q.stop) finish(q.stop, { txt: `${of} 题对了 ${ok} 题` }); else { back(); toast(`${of} 题对了 ${ok} 题`); } };

export function Mix({ q }) { const [ok, err, retry] = useBanks(), keys = useRef(null); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; const p = plan(); if (!keys.current) keys.current = mix.pick(q.n ? +q.n : 6, { lv: p.lv, now: p.gid, taught: taught(), seed: q.stop ? today() : Date.now(), only: q.only || '' }); return html`<${Quiz} keys=${keys.current} onDone=${leave(q)} />`; }
export function Mistakes({ q }) { const [ok, err, retry] = useBanks(), keys = useRef(null); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; if (!keys.current) keys.current = (q.all ? mix.allMistakes() : mix.dueQuestions()).slice(0, 12); return keys.current.length ? html`<${Quiz} keys=${keys.current} onDone=${leave(q)} />` : html`<${Nothing} h="没有要重做的错题" p="答错的题会自动排到这里，隔几天再考你。" />`; }
export function Part({ kind, q }) { const [ok, err, retry] = useBanks(), keys = useRef(null); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; if (!keys.current) keys.current = mix.partSet(kind, q.lv || level(), 8); return html`<${Quiz} keys=${keys.current} onDone=${leave(q)} />`; }

/* ---------- one part of Use of English: how it works, single sentences, whole texts ---------- */
const HOW = {
  mcc: ['每个空给四个意思相近的词，只有一个放得进去。考搭配、短语动词和近义词的区别。', ['先不看选项，把全文读一遍。', '看空的前后：后面的介词、宾语常常能排除两个。', '拿不准就想完整的短语，不要只想单词的意思。']],
  oc: ['每个空填一个词，没有选项。考介词、连词、代词、助动词和固定结构。', ['先判断缺的是哪一类词。', '注意整个句子，答案可能靠半句以外的词决定。', '只能填一个词，don’t 这样的缩写算两个。']],
  wf: ['把给出的词变成合适的形式。考词性、前缀后缀和单复数。', ['先定词性：冠词后面多半是名词，修饰动词用副词。', '再看意思要不要否定，比如 un-、in-、-less。', '最后检查拼写和单复数。']],
  kwt: ['用给出的关键词改写句子，意思不变。考语法和搭配的灵活运用，每题 2 分。', ['关键词一个字母都不能改。', 'B2 填 2 到 5 个词，C1 填 3 到 6 个词，缩写算两个词。', '原句里的每个信息都要保留。写对一半也有 1 分。']],
};
export function Uoe({ kind }) {
  const [ok, err, retry] = useBanks(), [lv, setLv] = useState(level()); useStore(); const s = mix.SKILLS[kind], acc = mix.accuracy(kind); if (!s) return html`<${Page} title="没有这个题型" />`;
  const l = ok ? mix.B.uoe.texts.filter(t => t.type === kind && t.lv === lv) : [];
  return html`<${Page} title=${s.name} sub=${`Use of English ${s.part}。${acc != null ? `最近答对 ${Math.round(acc * 100)}%。` : ''}`}><p style="margin-top:18px">${HOW[kind][0]}</p><ol class="steps" style="margin-top:14px">${HOW[kind][1].map(t => html`<li>${t}</li>`)}</ol>
    <div style="margin-top:22px"><${Seg} label="级别" of=${[['B2', 'B2'], ['C1', 'C1']]} at=${lv} set=${setLv} /><${Btn} style="margin-top:14px" onClick=${() => go(`/part/${kind}?lv=${lv}`)}>做 8 道单句</${Btn}></div>
    ${!ok ? html`<${Loading} err=${err} retry=${retry} />` : l.length > 0 && html`<section><h2>整篇，和考试一样</h2><div class="rows">${l.map(t => { const r = S.readDone[t.id]; return html`<${Row} en a=${t.t} b=${html`<span style="font-family:var(--sans)">${t.zh}，8 个空</span>`} v=${r ? `${r.ok}/${r.of}` : ''} to=${`/cloze/${t.id}`} />`; })}</div></section>`}</${Page}>`;
}
export function Cloze({ id, q }) {
  const [ok, err, retry] = useBanks(), f = useRedraw(), a = useRef({}).current, [ck, setCk] = useState(false), box = useRef(); useStrand('lang'); useEffect(() => { if (ck && box.current) box.current.scrollTop = 0; }, [ck]);
  if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; const t = mix.text(id); if (!t) return html`<${Nothing} h="没有这篇完形" p="回到教材里重新选一篇。" />`;
  const n = t.gaps.filter((_, i) => String(a[i] ?? '').trim() !== '').length, qs = t.gaps.map((_, i) => question(`t:${id}:${i}`)), good = i => t.type === 'mcc' ? a[i] === t.gaps[i][1] : right(qs[i], a[i] || ''), sc = ck ? qs.filter((_, i) => good(i)).length : 0;
  const check = () => { qs.forEach((x, i) => answer(x, good(i))); set(s => { s.readDone[id] = { at: today(), ok: qs.filter((_, i) => good(i)).length, of: 8 }; }, true); setCk(true); buzz(12); };
  return html`<${Session} at=${ck ? 1 : n / 8} label="答题进度" scroller=${box} right=${ck && html`<span class="tag num">${sc} / 8</span>`} foot=${ck ? html`<${Btn} onClick=${() => leave(q)(sc, 8)}>完成</${Btn}>` : html`<${Btn} disabled=${!n} onClick=${check}>${n && n < 8 ? `还有 ${8 - n} 个空，先检查` : '检查答案'}</${Btn}>`}><div style="padding:12px 0 18px" onClick=${ck ? onWord() : undefined}><p class="quiet small">${t.lv} ${mix.SKILLS[t.type].name}，${t.instr}</p><h1 class="en" style="font-size:1.5rem;font-weight:600;margin:2px 0 12px">${t.t}</h1>
    <${Paper} p=${t} lv=${t.lv} ans=${Object.fromEntries(Object.entries(a).map(([k, v]) => [t.p + ':' + k, v]))} ck=${ck} put=${(i, v) => { a[i] = v; f(); }} />
    ${ck && html`<section><h2>为什么</h2><ol class="why">${t.why.map((w, i) => html`<li class=${good(i) ? '' : 'no'}><b class="en">${mix.gapAnswer(t, i)}</b><span>${w}</span></li>`)}</ol>${sc < 8 && html`<p class="quiet small" style="margin-top:16px">错的空过几天会以单句题再考你。</p>`}</section>`}</div></${Session}>`;
}

/* ---------- grammar ---------- */
const Line = ({ t }) => { const two = /^(✗.+?)\s*→\s*(✓.+)$/.exec(t); if (two) return html`<${Line} t=${two[1]} /><${Line} t=${two[2]} />`; const bad = /^✗/.test(t), good = /^✓/.test(t); return html`<p class=${good || bad ? 'en' : 'quiet'} style=${`display:grid;grid-template-columns:${good || bad ? '24px 1fr' : '1fr'};gap:8px;margin-top:9px;${good || bad ? 'font-size:1.125rem;line-height:1.5' : ''}`}>${(good || bad) && html`<${I} n=${bad ? 'close' : 'check'} c=${bad ? 'bad' : ''} />`}<span><${Bold} t=${t.replace(/^[✓✗]\s*/, '')} /></span></p>`; };
export function Grammar({ id, q }) {
  const [ok, err, retry] = useBanks(), [quiz, setQuiz] = useState(null); useStrand('lang'); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; const g = mix.topic(id); if (!g) return html`<${Nothing} h="没有这个语法点" p="回到教材里重新选一个。" />`;
  if (quiz) return html`<${Quiz} keys=${quiz} title=${g.t} onDone=${(a, b) => { set(s => { s.grammarDone[id] = { at: today(), ok: a, of: b }; }); leave(q)(a, b); }} />`;
  return html`<${Session} at=${0} label="进度" foot=${html`<${Btn} onClick=${() => setQuiz(mix.topicSet(id, 8))}>做 8 道练习</${Btn}>`}><div style="padding:14px 0 20px" onClick=${onWord()}><h1 class="h1" style="font-size:1.75rem">${g.t}</h1><p class="en quiet" style="font-size:1.0625rem;margin-top:4px">${g.en}</p>
    ${g.pts.map(p => html`<section style="margin-top:30px"><h2 style="font-size:1.1875rem"><${Bold} t=${p[0]} /></h2>${p.slice(1).map((t, k) => k === 0 && !/^[✓✗]/.test(t) ? html`<p style="margin-top:6px"><${Bold} t=${t} /></p>` : html`<${Line} t=${t} />`)}</section>`)}${g.tip && html`<p class="note" style="margin-top:30px"><${Bold} t=${g.tip} /></p>`}</div></${Session}>`;
}
export function GrammarList() {
  const [ok, err, retry] = useBanks(); useStore(); const now = plan().gid;
  return html`<${Page} title="语法" sub="34 个考点，每个配 8 道练习。每周三学一个新的。">${!ok ? html`<${Loading} err=${err} retry=${retry} />` : ['B1', 'B2', 'C1'].map(lv => { const l = mix.B.grammar.filter(g => g.lv === lv); return html`<section><h2>${{ B1: '先补基础', B2: 'B2 考点', C1: 'C1 考点' }[lv]}</h2><div class="rows">${l.map(g => { const d = S.grammarDone[g.id]; return html`<${Row} a=${g.t} b=${html`<span class="en">${g.en}</span>`} v=${g.id === now ? '本周' : d ? `${d.ok}/${d.of}` : ''} to=${`/grammar/${g.id}`} />`; })}</div></section>`; })}</${Page}>`;
}

/* ---------- dictation: one missing word per line, from episodes you already know ---------- */
const COMMON = new Set('about after again always another anything around because before being between could doing during every everything first found going great having heard never nobody nothing other people person please quite really right said should since something somebody sometimes still than thank that their them then there these they thing things think this those though thought through today together until very wanted were what when where which while with without would your yours yourself'.split(' '));
export function Dictation({ q }) {
  const f = useRedraw(), r = useRef(null), [v, setV] = useState(''), inp = useRef(); useStrand('in');
  if (!r.current) { const top = Math.max(2, S.story.ep - 1), eps = C.story.slice(0, Math.min(top, 32)), g = rng('dict' + today() + (q.stop ? '' : Date.now())), all = eps.flatMap(e => e.lines.map((l, i) => [e, i])).filter(([e, i]) => { const n = words(e.lines[i][1]).length; return n >= 6 && n <= 16; });
    r.current = { i: 0, ok: 0, open: false, list: shuffle(all, g).map(([e, i]) => { const w = words(e.lines[i][1]).filter((x, k) => k > 0 && x.length >= 5 && !COMMON.has(x.toLowerCase()) && !/^[A-Z]/.test(x) && !/’/.test(x)); return w.length ? { e, i, w: shuffle(w, g)[0] } : null; }).filter(Boolean).slice(0, 8) }; }
  const s = r.current, x = s.list[s.i], l = x.e.lines[x.i], clip = ['s' + x.e.id, l[3], l[4]], good = s.open && plain(v) === plain(x.w), at = l[1].indexOf(x.w);
  const check = () => { if (s.open) return; s.open = true; const ok = plain(v) === plain(x.w); if (ok) s.ok++; answered('ls', ok); buzz(ok ? 10 : [8, 40, 8]); if (inp.current) inp.current.blur(); f(); }, next = () => { if (s.i + 1 < s.list.length) { s.i++; s.open = false; setV(''); f(); } else leave(q)(s.ok, s.list.length); };
  return html`<${Session} h="听写" at=${(s.i + (s.open ? 1 : 0)) / s.list.length} label="听写进度" foot=${s.open ? html`<${Btn} onClick=${next}>${s.i + 1 < s.list.length ? '下一句' : '完成'}</${Btn}>` : html`<div class="pair" style="grid-template-columns:auto 1fr"><button class="btn soft" onClick=${check}>听不出来</button><button class="btn" disabled=${!v.trim()} onClick=${check}>检查</button></div>`}>
    <div class="q" key=${s.i} style="padding-top:14px"><p class="quiet small">听写，来自第 ${x.e.n} 集。听句子，写出缺的词。</p><div style="display:flex;justify-content:center;padding:18px 0"><${Big} clip=${clip} /></div>
      <p class="stem en">${l[1].slice(0, at)}<span class="blank" style=${`min-width:4em;color:var(--ink)`}>${s.open ? x.w : v || '\u00a0'}</span>${l[1].slice(at + x.w.length)}</p>
      <input ref=${inp} class="field-in typed" value=${v} disabled=${s.open} onInput=${e => setV(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && v.trim()) check(); }} placeholder="一个词" aria-label="缺的词" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" />
      ${s.open && html`<div class=${`answer ${good ? '' : 'no'}`} role="status"><p class="r">${good ? html`<${I} n="check" />对了` : html`是 <span class="en">${x.w}</span>`}</p><p class="quiet">${l[2]}</p></div>`}</div></${Session}>`;
}
function Big({ clip }) { const on = useClip() === clip.join(':'); useEffect(() => { play(clip); }, []); return html`<button class="bigplay" onClick=${() => play(clip)} aria-label="播放句子"><${I} n=${on ? 'sound' : 'play'} /></button>`; }

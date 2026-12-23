/* short questions with instant feedback: mixed practice, grammar topics, single parts, old mistakes, dictation */
import { html, useState, useEffect, useRef, useRedraw, useStrand, useStore, useData, Session, Page, Loading, I, Btn, Row, Bold, buzz, back, toast, useClip } from '../ui.js';
import { S, set, save, answered } from '../store.js';
import { today } from '../dates.js';
import { plan, taught, level, week } from '../route.js';
import * as mix from '../mix.js';
import { question, right, answerText, answer } from '../mix.js';
import { C } from '../content.js';
import { words, plain, rng, shuffle } from '../util.js';
import { play } from '../audio.js';
import { finish } from './today.js';
import { onWord } from './words.js';

/* the three question files, shared by every screen below */
export function useBanks() { const [d, err, retry] = useData('uoe', 'grammar', 'tests'); if (d && !mix.B.uoe) Object.assign(mix.B, { uoe: d[0], grammar: d[1], tests: d[2] }); return [!!d, err, retry]; }
const Stem = ({ q, v, open }) => String(q.stem).split(/_{3,}/).map((x, i) => html`${i ? html`<span class="blank" style=${`min-width:${open ? 'auto' : '3.5em'};color:var(--ink)`}>${open ? answerText(q) : v && q.type === 'type' ? v : '\u00a0'}</span>` : ''}${x}`);

export function Quiz({ keys, onDone, title }) {
  const [i, setI] = useState(0), [v, setV] = useState(null), [txt, setTxt] = useState(''), log = useRef([]), inp = useRef(), q = question(keys[i]), open = v != null, ok = open && right(q, v); useStrand('lang');
  useEffect(() => { if (q.type === 'type' && inp.current && matchMedia('(pointer: fine)').matches) inp.current.focus(); }, [i]);
  const check = x => { if (open) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); setV(x); const r = right(q, x); log.current.push([q.key, r]); answer(q, r); buzz(r ? 10 : [8, 40, 8]); };
  const next = () => { if (i + 1 < keys.length) { setI(i + 1); setV(null); setTxt(''); } else onDone(log.current.filter(x => x[1]).length, keys.length, log.current); };
  return html`<${Session} at=${(i + (open ? 1 : 0)) / keys.length} label="题目进度" foot=${open ? html`<${Btn} onClick=${next}>${i + 1 < keys.length ? '下一题' : '完成'}</${Btn}>` : q.type === 'type' ? html`<div class="pair" style="grid-template-columns:auto 1fr"><button class="btn soft" onClick=${() => check('')}>不会</button><button class="btn" disabled=${!txt.trim()} onClick=${() => check(txt)}>检查</button></div>` : null}>
    <div class="q" key=${i} style="padding-top:12px"><p class="quiet small">${title || q.from}${q.instr ? `，${q.instr}` : ''}</p>
      ${q.first && html`<p class="first en">${q.first}</p>`}${q.word && html`<p class="word">${q.word}</p>`}${q.root && html`<p class="word">${q.root}</p>`}
      <p class="stem en" onClick=${open ? onWord() : undefined}><${Stem} q=${q} v=${txt} open=${open} /></p>
      ${q.type === 'pick' ? html`<div class="opts">${q.opts.map((o, k) => html`<button class=${`opt en ${!open ? '' : k === q.ans ? 'yes' : k === v ? 'no' : 'off'}`} disabled=${open} onClick=${() => check(k)}><span>${o}</span>${open && k === q.ans ? html`<${I} n="check" />` : open && k === v ? html`<${I} n="close" />` : ''}</button>`)}</div>`
        : html`<input ref=${inp} class="field-in typed" value=${txt} disabled=${open} onInput=${e => setTxt(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && txt.trim()) { e.preventDefault(); check(txt); } }} placeholder="你的答案" aria-label="你的答案" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" />`}
      ${open && html`<div class=${`answer ${ok ? '' : 'no'}`} role="status"><p class="r">${ok ? html`<${I} n="check" />对了` : html`正确答案`}</p>${!ok && html`<p class="en">${q.ans instanceof Array ? q.ans.slice(0, 3).join(' / ') : answerText(q)}</p>`}${q.note && html`<p><${Bold} t=${q.note} /></p>`}${!ok && html`<p class="quiet small">明天会再考你一次。</p>`}</div>`}</div></${Session}>`;
}
const Wait = ({ err, retry }) => html`<${Session}><${Loading} err=${err} retry=${retry} what="题目" /></${Session}>`;
const Nothing = ({ h, p }) => html`<${Session} at=${1} foot=${html`<${Btn} onClick=${back}>返回</${Btn}>`}><div class="empty"><h2>${h}</h2><p class="quiet">${p}</p></div></${Session}>`;
const leave = q => (ok, of) => { save(true); if (q.stop) finish(q.stop, { txt: `${of} 题对了 ${ok} 题` }); else { back(); toast(`${of} 题对了 ${ok} 题`); } };

export function Mix({ q }) { const [ok, err, retry] = useBanks(), keys = useRef(null); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; const p = plan(); if (!keys.current) keys.current = mix.pick(q.n ? +q.n : 6, { lv: p.lv, now: p.gid, taught: taught(), seed: q.stop ? today() : Date.now() }); return html`<${Quiz} keys=${keys.current} onDone=${leave(q)} />`; }
export function Mistakes({ q }) { const [ok, err, retry] = useBanks(), keys = useRef(null); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; if (!keys.current) keys.current = (q.all ? mix.allMistakes() : mix.dueQuestions()).slice(0, 12); return keys.current.length ? html`<${Quiz} keys=${keys.current} onDone=${leave(q)} />` : html`<${Nothing} h="没有要重做的错题" p="答错的题会自动排到这里，隔几天再考你。" />`; }
export function Part({ kind, q }) { const [ok, err, retry] = useBanks(), keys = useRef(null); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; if (!keys.current) keys.current = mix.partSet(kind, q.lv || level(), 8); return html`<${Quiz} keys=${keys.current} onDone=${leave(q)} />`; }

/* ---------- grammar ---------- */
const Line = ({ t }) => { const two = /^(✗.+?)\s*→\s*(✓.+)$/.exec(t); if (two) return html`<${Line} t=${two[1]} /><${Line} t=${two[2]} />`; const bad = /^✗/.test(t), good = /^✓/.test(t); return html`<p class=${good || bad ? 'en' : 'quiet'} style=${`display:grid;grid-template-columns:${good || bad ? '24px 1fr' : '1fr'};gap:8px;margin-top:9px;${good || bad ? 'font-size:1.125rem;line-height:1.5' : ''}`}>${(good || bad) && html`<${I} n=${bad ? 'close' : 'check'} c=${bad ? 'bad' : ''} />`}<span><${Bold} t=${t.replace(/^[✓✗]\s*/, '')} /></span></p>`; };
export function Grammar({ id, q }) {
  const [ok, err, retry] = useBanks(), [quiz, setQuiz] = useState(null); useStrand('lang'); if (!ok) return html`<${Wait} err=${err} retry=${retry} />`; const g = mix.topic(id); if (!g) return html`<${Nothing} h="没有这个语法点" p="回到教材里重新选一个。" />`;
  if (quiz) return html`<${Quiz} keys=${quiz} title=${g.t} onDone=${(a, b) => { set(s => { s.grammarDone[id] = { at: today(), ok: a, of: b }; }); leave(q)(a, b); }} />`;
  return html`<${Session} at=${0} label="进度" foot=${html`<${Btn} onClick=${() => setQuiz(mix.topicSet(id, 8))}>做 8 道练习</${Btn}>`}><div style="padding:14px 0 20px" onClick=${onWord()}><h1 class="h1" style="font-size:1.75rem">${g.t}</h1><p class="en quiet" style="font-size:1.0625rem;margin-top:4px">${g.en}</p>
    ${g.pts.map(p => html`<section style="margin-top:30px"><h2 style="font-size:1.1875rem"><${Bold} t=${p[0]} /></h2>${p.slice(1).map((t, k) => k === 0 && !/^[✓✗]/.test(t) ? html`<p style="margin-top:6px"><${Bold} t=${t} /></p>` : html`<${Line} t=${t} />`)}</section>`)}${g.tip && html`<p class="note" style="margin-top:30px"><${Bold} t=${g.tip} /></p>`}</div></${Session}>`;
}
export function GrammarList() {
  const [ok, err, retry] = useBanks(); useStore(); const now = plan().gid, w = week();
  return html`<${Page} title="语法" sub="34 个考点，每个配 8 道练习。每周三学一个新的。">${!ok ? html`<${Loading} err=${err} retry=${retry} />` : ['B1', 'B2', 'C1'].map(lv => { const l = mix.B.grammar.filter(g => g.lv === lv); return html`<section><h2>${{ B1: '先补基础', B2: 'B2 考点', C1: 'C1 考点' }[lv]}</h2><div class="rows">${l.map(g => { const d = S.grammarDone[g.id]; return html`<${Row} a=${g.t} b=${html`<span class="en">${g.en}</span>`} v=${g.id === now ? '本周' : d ? `${d.ok}/${d.of}` : ''} to=${`/grammar/${g.id}`} />`; })}</div></section>`; })}${w < 0 && ''}</${Page}>`;
}

/* ---------- dictation: one missing word per line, from episodes you already know ---------- */
const COMMON = new Set('about after again always another anything around because before being between could doing during every everything first found going great having heard never nobody nothing other people person please quite really right said should since something somebody sometimes still than thank that their them then there these they thing things think this those though thought through today together until very wanted were what when where which while with without would your yours yourself'.split(' '));
export function Dictation({ q }) {
  const f = useRedraw(), r = useRef(null), [v, setV] = useState(''), inp = useRef(); useStrand('in');
  if (!r.current) { const top = Math.max(2, S.story.ep - 1), eps = C.story.slice(0, Math.min(top, 32)), g = rng('dict' + today() + (q.stop ? '' : Date.now())), all = eps.flatMap(e => e.lines.map((l, i) => [e, i])).filter(([e, i]) => { const n = words(e.lines[i][1]).length; return n >= 6 && n <= 16; });
    r.current = { i: 0, ok: 0, open: false, list: shuffle(all, g).map(([e, i]) => { const w = words(e.lines[i][1]).filter((x, k) => k > 0 && x.length >= 5 && !COMMON.has(x.toLowerCase()) && !/^[A-Z]/.test(x) && !/’/.test(x)); return w.length ? { e, i, w: shuffle(w, g)[0] } : null; }).filter(Boolean).slice(0, 8) }; }
  const s = r.current, x = s.list[s.i], l = x.e.lines[x.i], clip = ['s' + x.e.id, l[3], l[4]], good = s.open && plain(v) === plain(x.w), at = l[1].indexOf(x.w);
  const check = () => { if (s.open) return; s.open = true; const ok = plain(v) === plain(x.w); if (ok) s.ok++; answered('ls', ok); buzz(ok ? 10 : [8, 40, 8]); if (inp.current) inp.current.blur(); f(); }, next = () => { if (s.i + 1 < s.list.length) { s.i++; s.open = false; setV(''); f(); } else leave(q)(s.ok, s.list.length); };
  return html`<${Session} at=${(s.i + (s.open ? 1 : 0)) / s.list.length} label="听写进度" foot=${s.open ? html`<${Btn} onClick=${next}>${s.i + 1 < s.list.length ? '下一句' : '完成'}</${Btn}>` : html`<div class="pair" style="grid-template-columns:auto 1fr"><button class="btn soft" onClick=${check}>听不出来</button><button class="btn" disabled=${!v.trim()} onClick=${check}>检查</button></div>`}>
    <div class="q" key=${s.i} style="padding-top:14px"><p class="quiet small">听写，来自第 ${x.e.n} 集。听句子，写出缺的词。</p><div style="display:flex;justify-content:center;padding:18px 0"><${Big} clip=${clip} /></div>
      <p class="stem en">${l[1].slice(0, at)}<span class="blank" style=${`min-width:4em;color:var(--ink)`}>${s.open ? x.w : v || '\u00a0'}</span>${l[1].slice(at + x.w.length)}</p>
      <input ref=${inp} class="field-in typed" value=${v} disabled=${s.open} onInput=${e => setV(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && v.trim()) check(); }} placeholder="一个词" aria-label="缺的词" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" />
      ${s.open && html`<div class=${`answer ${good ? '' : 'no'}`} role="status"><p class="r">${good ? html`<${I} n="check" />对了` : html`是 <span class="en">${x.w}</span>`}</p><p class="quiet">${l[2]}</p></div>`}</div></${Session}>`;
}
function Big({ clip }) { const on = useClip() === clip.join(':'); useEffect(() => { play(clip); }, []); return html`<button class="bigplay" onClick=${() => play(clip)} aria-label="播放句子"><${I} n=${on ? 'sound' : 'play'} /></button>`; }

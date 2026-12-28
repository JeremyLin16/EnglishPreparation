/* questions from every bank in one shape, and the choice of what to practise next.
   Kinds are mixed on purpose: having to notice WHICH rule applies is what the exam tests. */
import { S, save, answered } from './store.js';
import { today, addDays, diffDays } from './dates.js';
import { next, interval, fuzz, AGAIN, GOOD } from './fsrs.js';
import { rng, shuffle, permute, accepts, uniq } from './util.js';
import { load } from './content.js';

export const B = { uoe: null, grammar: null, tests: null };
export async function banks() { const [u, g, t] = await Promise.all([load('uoe'), load('grammar'), load('tests')]); B.uoe = u; B.grammar = g; B.tests = t; return B; }

/* skills shown in 进度; `part` is the exam part it belongs to */
export const SKILLS = {
  mcc: { name: '多选完形', part: 'Part 1' }, oc: { name: '开放完形', part: 'Part 2' }, wf: { name: '构词', part: 'Part 3' }, kwt: { name: '句型转换', part: 'Part 4' },
  gr: { name: '语法', part: '' }, rd: { name: '阅读理解', part: 'Reading' }, ls: { name: '听力理解', part: 'Listening' },
};
const INSTR = { mcc: '选出最合适的词', oc: '填一个词', wf: '填所给单词的正确形式', kwt: (lv) => `用关键词完成第二句，填 ${lv === 'C1' ? '3 到 6' : '2 到 5'} 个词，意思不变`, mcq: '选出正确的一项', gap: '填上正确的形式' };
const ans = s => String(s).split('|');
const choice = (key, stem, opts, a, o) => { const p = permute(opts, a, key); return { key, type: 'pick', stem, opts: p.opts, ans: p.ans, ...o }; };

export const text = id => (B.uoe && B.uoe.texts || []).find(t => t.id === id) || null;
/* first accepted answer for a gap of a whole text */
export const gapAnswer = (t, i) => t.type === 'mcc' ? t.gaps[i][0][t.gaps[i][1]] : ans(t.type === 'wf' ? t.gaps[i][1] : t.gaps[i])[0];
/* the sentence around one gap, with the other gaps filled in */
export function sentence(t, i) {
  const cap = (s, at, whole) => at === 0 || /[.!?][”"]?\s*[“"]?$/.test(whole.slice(0, at)) || /\n[“"]?$/.test(whole.slice(0, at)) ? s[0].toUpperCase() + s.slice(1) : s;
  const l = t.text.replace(/\[(\d)\]/g, (m, n, at, whole) => +n - 1 === i ? '___' : cap(gapAnswer(t, +n - 1), at, whole)).split(/\n+|(?<=[.!?][”"]?)\s+(?=[“"A-Z0-9_])/);
  return l.find(x => x.includes('___')) || '';
}
export const topic = id => (B.grammar || []).find(g => g.id === id) || null;
export function question(key) {
  const [k, a, b] = key.split(':');
  if (k === 'g') {
    const g = topic(a), x = g && g.ex[+b]; if (!x) return null; const o = { skill: 'gr', lv: g.lv, topic: g.id, from: g.t, note: x[x.length - 1] };
    if (x[0] === 'mcq') return choice(key, x[1], x[2], x[3], { ...o, instr: x[1].includes('___') ? INSTR.mcq : '', note: x[4] || '' });
    return { key, type: 'type', stem: x[1], ans: ans(x[2]), ...o, instr: INSTR.gap, note: x[3] || '' };
  }
  if (k === 't') {                                                // a gap from a whole text, asked again as a single sentence
    const t = B.uoe && (B.uoe.texts || []).find(x => x.id === a), i = +b, g = t && t.gaps[i]; if (!g) return null; const o = { skill: t.type, lv: t.lv, from: `${SKILLS[t.type].name} ${SKILLS[t.type].part}`, note: t.why[i] }, stem = sentence(t, i);
    return t.type === 'mcc' ? choice(key, stem, g[0], g[1], { ...o, instr: INSTR.mcc }) : { key, type: 'type', stem, ans: ans(t.type === 'wf' ? g[1] : g), ...(t.type === 'wf' ? { root: g[0] } : {}), ...o, instr: INSTR[t.type] };
  }
  if (k === 'pl') { const x = B.tests && B.tests.placement[+a]; return x ? choice(key, x[1], x[2], x[3], { skill: 'gr', lv: x[0], from: '水平测试', instr: INSTR.mcq, note: '' }) : null; }
  const x = B.uoe && B.uoe[k] && B.uoe[k][+a]; if (!x) return null; const o = { skill: k, lv: x[0], from: `${SKILLS[k].name} ${SKILLS[k].part}` };
  if (k === 'mcc') return choice(key, x[1], x[2], x[3], { ...o, instr: INSTR.mcc, note: x[4] || '' });
  if (k === 'oc') return { key, type: 'type', stem: x[1], ans: ans(x[2]), ...o, instr: INSTR.oc, note: x[3] || '' };
  if (k === 'wf') return { key, type: 'type', stem: x[1], root: x[2], ans: ans(x[3]), ...o, instr: INSTR.wf, note: x[4] || '' };
  if (k === 'kwt') return { key, type: 'type', first: x[1], word: x[2], stem: x[3], ans: ans(x[4]), ...o, instr: INSTR.kwt(x[0]), note: x[5] || '' };
  return null;
}
export const right = (q, v) => q.type === 'pick' ? v === q.ans : accepts(v, q.ans);
export const answerText = q => q.type === 'pick' ? q.opts[q.ans] : q.ans[0];
/* the stem with the answer in it, ready to be read aloud or shown */
export const filled = q => String(q.stem).replace(/_{3,}/, answerText(q)).replace(/\s*\([^)]*\/?[^)]*\)(?=\s|[.,?!])/, '');

/* wrong answers return on the same schedule as phrases, and leave when they are solid */
export const dueQuestions = (d = today()) => Object.keys(S.cards).filter(id => id.startsWith('q:') && S.cards[id].due <= d).sort((a, b) => S.cards[a].due.localeCompare(S.cards[b].due)).map(id => id.slice(2)).filter(k => question(k));
/* how many are waiting; works before the question files are loaded */
export const dueCount = (d = today()) => Object.keys(S.cards).filter(id => id.startsWith('q:') && S.cards[id].due <= d).length;
export const mistakeCount = () => Object.keys(S.cards).filter(id => id.startsWith('q:')).length;
export const allMistakes = () => Object.keys(S.cards).filter(id => id.startsWith('q:')).map(id => id.slice(2)).filter(k => question(k));
export function answer(q, ok) {
  const t = today(), id = 'q:' + q.key, m = S.cards[id]; answered(q.skill, ok); S.seen[q.key] = t;
  if (!m && ok) { save(); return; }
  const days = m ? diffDays(m.last, t) : 0, n = next(m ? { s: m.s, d: m.d } : null, ok ? GOOD : AGAIN, days);
  if (ok && n.s > 30) delete S.cards[id];
  else S.cards[id] = { s: +n.s.toFixed(4), d: +n.d.toFixed(4), last: t, reps: (m ? m.reps : 0) + 1, laps: (m ? m.laps : 0) + (ok ? 0 : 1), add: m ? m.add : t, due: addDays(t, Math.max(1, fuzz(interval(n.s), id + (m ? m.reps : 0)))) };
  save();
}

export const accuracy = k => { const s = S.skill[k]; if (!s || !s.a) return null; const r = s.r && s.r.length >= 8 ? s.r : null; return r ? r.reduce((a, b) => a + b, 0) / r.length : s.o / s.a; };
/* single sentences, and the gaps of whole texts you did more than three weeks ago */
const old = id => { const r = S.readDone[id]; return !!(r && r.at && diffDays(r.at, today()) > 21); };
const pool = (kind, lv) => (B.uoe[kind] || []).map((x, i) => [x[0], `${kind}:${i}`]).concat(B.uoe.texts.filter(t => t.type === kind && old(t.id)).flatMap(t => t.gaps.map((_, i) => [t.lv, `t:${t.id}:${i}`]))).filter(x => x[0] === lv).map(x => x[1]);
const topicKeys = ids => ids.flatMap(id => { const g = topic(id); return g ? g.ex.map((_, i) => `g:${id}:${i}`) : []; });
/* never seen first, then the ones seen longest ago */
const order = (keys, r) => shuffle(keys, r).sort((a, b) => (S.seen[a] ? String(S.seen[a]) : '').localeCompare(S.seen[b] ? String(S.seen[b]) : ''));
/* no two neighbours of the same kind when it can be avoided */
export function spread(keys) {
  const left = keys.slice(), out = [], many = k => left.filter(x => kindOf(x) === kindOf(k)).length;
  while (left.length) { const last = out.length ? kindOf(out[out.length - 1]) : '', fit = left.filter(k => kindOf(k) !== last), top = Math.max(...left.map(many)), k = fit.find(x => many(x) === top && top > left.length / 2) || fit[0] || left[0]; out.push(left.splice(left.indexOf(k), 1)[0]); }
  return out;
}

/* n questions: due mistakes, this week's grammar, an older grammar topic, and Use of English with the weakest part first */
const kindOf = k => k.startsWith('g:') ? k.split(':').slice(0, 2).join(':') : k.startsWith('t:') ? (text(k.split(':')[1]) || {}).type : k.split(':')[0];
export function pick(n, { lv = 'B2', now = null, taught = [], seed = today(), only = '' } = {}) {
  const r = rng('mix:' + seed), out = [], used = {}, add = k => { if (!k || out.includes(k) || out.length >= n) return; out.push(k); used[kindOf(k)] = (used[kindOf(k)] || 0) + 1; };
  const wrong = dueQuestions(), half = Math.ceil(n / 2); for (const max of [1, 2, 9]) wrong.forEach(k => { if (out.length < half && (used[kindOf(k)] || 0) < max) add(k); });
  const past = shuffle(taught.filter(x => x !== now), r); if (only === 'g') { const l = past.map(k => order(topicKeys([k]), r)); for (let i = 0; out.length < n && i < 8; i++) l.forEach(x => add(x[i])); return spread(out); }
  const uoe = shuffle(['mcc', 'oc', 'wf', 'kwt'], r).sort((a, b) => (accuracy(a) ?? 0.5) - (accuracy(b) ?? 0.5));
  const lists = [now || past[0], uoe[0], uoe[1], past[now ? 0 : 1], uoe[2], uoe[3], past[2]].filter(Boolean).map(k => /^g\d/.test(k) ? { k: 'g:' + k, l: order(topicKeys([k]), r) } : { k, l: order(pool(k, lv), r) });
  while (out.length < n) { const next = lists.filter(x => x.l.length).sort((a, b) => (used[a.k] || 0) - (used[b.k] || 0))[0]; if (!next) break; add(next.l.shift()); }
  return spread(uniq(out));
}
export function topicSet(id, n = 8) { return order(topicKeys([id]), rng(id + today())).slice(0, n); }
export function partSet(kind, lv, n = 8) { return order(pool(kind, lv), rng(kind + Date.now())).slice(0, n); }

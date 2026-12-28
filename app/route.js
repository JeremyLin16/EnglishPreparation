/* today's route: about 30 minutes a day. A weekday has two parts, so it fits around a commute:
     on the way (about 20 minutes, silent, one hand)   review, listen, read, questions
     at a table (about 10 minutes)                     write or speak aloud: producing English is what turns knowing into using
   The weekly rhythm keeps four strands going (input, output, deliberate study, fluency) and spreads every episode over two days:
     Mon Thu  new episode      listen for the gist → study the script → questions        | write one text a week, half on each day
     Tue Fri  same episode     an exam text, a listening paper or a real article → questions   | shadow it → say something with its phrases
     Wed      grammar          one topic → an old episode → questions                    | one speaking part of the exam, every answer twice
     Sat      exam task        a reading paper or all four speaking parts → dictation → an old episode → questions
     Sun      real English     a podcast or an article of your choice → tell it three times → an old episode → questions
   Once the drama is over (in May), Monday and Thursday bring a podcast or an article instead, Tuesday and Friday shadow an old episode.
   The number of mixed questions is what fills a day up to 30 minutes. The very first day always starts the drama. Light weeks bring nothing new;
   the test week and the Saturdays before an exam have one long paper instead. */
import { S, save, set, day, reward, dayOk } from './store.js';
import { today, addDays, diffDays, weekday, monday, md } from './dates.js';
import { PLAN_START, PHASES, WEEK_GRAMMAR, WRITING_ROTATION, GENRES, READ, LIS, CLOZE, MOCKS } from './plan.js';
import { C, episode, episodeCards } from './content.js';
import { due, freshCount, load } from './cards.js';
import { clamp, sum } from './util.js';

export const DAY = 30;                        // minutes
export const week = (d = today()) => Math.floor(diffDays(PLAN_START, d) / 7) + 1;
export const phase = (d = today()) => PHASES.find(p => d >= p.from && d <= p.to) || (d < PHASES[0].from ? PHASES[0] : PHASES[PHASES.length - 1]);
export const light = (d = today()) => S.settings.light.find(r => r.from && r.to && d >= r.from && d <= r.to) || null;
export const exams = () => S.settings.exams.filter(e => e.on && e.date).sort((a, b) => a.date.localeCompare(b.date));
export const nextExam = (d = today()) => exams().find(e => e.date >= d) || null;
export function level(d = today()) {
  const r = S.settings.route, p = phase(d).id;
  if (r === 'b2') return 'B2'; if (r === 'c1') return ['p0', 'p1', 'cp'].includes(p) ? 'B2' : 'C1';
  const b2 = S.settings.exams.find(e => e.level === 'B2' && e.on && e.date); if (b2) return d > b2.date ? 'C1' : 'B2';
  return ['p3', 'p4', 'p5'].includes(p) ? 'C1' : 'B2';
}
export const grammarId = (d = today()) => WEEK_GRAMMAR[week(d)] || null;
export const taught = (d = today()) => { const w = week(d), ids = Object.entries(WEEK_GRAMMAR).filter(([k]) => +k <= w).map(x => x[1]); return ids.length ? ids : ['g01']; };
const turn = (list, d) => list[(Math.max(1, week(d)) - 1) % list.length];
export const genre = (d = today()) => turn(WRITING_ROTATION[level(d)], d);
export const speakingPart = (d = today()) => (Math.max(1, week(d)) - 1) % 4 + 1;

/* where you are: in the drama (episode, stage 0 = not heard yet, 1 = heard once, which episodes were heard), in the exam texts and in this week's piece of writing */
const place = () => ({ ep: S.story.ep, stage: S.story.stage, half: S.story.half, done: { ...S.story.done }, read: { ...S.readDone }, text: S.text });
/* the next exam text: a new one, or else the one you did longest ago */
const readAt = r => (r && r.at) || '', nextText = (list, read) => list.find(id => !read[id]) || list.slice().sort((a, b) => readAt(read[a]).localeCompare(readAt(read[b])))[0];
const heardAt = r => (r && (r.r || r.b || r.a)) || '';
/* an exam text to read when a real article cannot be loaded */
export const spareText = (lv = level()) => nextText(READ[lv], S.readDone);
/* what kind of day it is; `at` = where you are in the drama (so future days can be simulated for the widget) */
export function dayType(d = today(), at = S.story) {
  const ex = exams(); if (ex.some(e => e.date === d)) return 'exam';
  if (light(d) || ex.some(e => e.date === addDays(d, 1))) return 'light';            // nothing new on the day before an exam
  const p = phase(d).id, wd = weekday(d);
  if (p === 'cp') return 'check';
  if (at.ep === 1 && at.stage === 0) return 'new';
  if (p === 'p5') return 'keep';
  if (wd === 0) return 'real'; if (wd === 3) return 'grammar'; if (wd === 6) return paper(d) ? 'mock' : 'task';
  if (at.ep > C.story.length) return wd === 1 || wd === 4 ? 'pod' : 'back';
  return at.stage === 1 ? 'second' : 'new';
}
/* the Saturdays before an exam: papers you have not done yet four and three weeks before it, an essay against the clock two weeks before it */
function paper(d) {
  const e = exams().find(x => x.date > d), w = e ? Math.ceil(diffDays(d, e.date) / 7) : 0; if (w === 2) return 'timed'; if (w !== 3 && w !== 4) return null;
  const left = MOCKS[e.level].filter(id => !S.mocks.some(m => m.mid === id)); return (w === 3 ? left[left.length - 1] : left.length > 1 && left[0]) || null;
}
const CHECK = { 1: ['recall', 'placement', 'mix'], 2: ['recall', 'read', 'dict', 'mix'], 3: ['mock'], 4: ['recall', 'oral', 'mix'], 5: ['timed'], 6: ['recall', 'lis', 'mix'], 0: ['recall', 'real', 'retell', 'choose'] };
/* Tuesday and Friday: four kinds of text in turn, so that two weeks bring one of each */
const MAIN = ['read', 'lis', 'article', 'cloze'], main = d => MAIN[(week(d) * 2 + (weekday(d) > 3 ? 1 : 0) + 4) % 4];
/* what to hear again: the episode you met last, else the one you have not heard for longest */
const heard = at => Object.keys(at.done).map(Number).filter(n => n <= C.story.length).sort((a, b) => heardAt(at.done[a]).localeCompare(heardAt(at.done[b])) || a - b);
const replay = at => at.stage === 1 ? at.ep : heard(at)[0] || 1;
/* light weeks: listen twice to the first few episodes, later only replay */
const easy = at => at.stage === 0 && at.ep <= C.story.length && heard(at).length < 4 ? { ep: at.ep, hear: 'listen' } : { ep: replay(at), hear: 'again' };
/* the stops of a day, in one or two parts */
const LINES = {
  new: () => [['recall', 'listen', 'study', 'mix'], ['write']], pod: () => [['recall', 'real', 'mix'], ['write']],
  second: d => [['recall', main(d), 'mix'], ['shadow', 'say']], back: d => LINES.second(d), grammar: () => [['recall', 'grammar', 'again', 'mix'], ['speak']],
  task: d => [['recall', week(d) % 2 ? 'read' : 'oral', 'dict', 'again', 'mix']], real: () => [['recall', 'real', 'retell', 'again', 'mix']], keep: () => LINES.real(),
  light: (d, p) => [['recall', p.hear, 'real', 'mix']], check: d => [CHECK[weekday(d)]], mock: (d, p) => [[p.mock === 'timed' ? 'timed' : 'mock']], exam: () => [['exam']],
};
/* where each stop leads */
export function link(s, p) {
  const to = { recall: '/recall', listen: `/listen/${p.ep}`, study: `/study/${p.ep}`, shadow: `/shadow/${p.ep}`, again: `/again/${p.re || p.ep}`, say: `/say/${p.ep}`, mix: `/mix?n=${p.n || 6}`,
    grammar: p.gid ? `/grammar/${p.gid}` : '/mix?n=10&only=g', read: `/read/${p.read}`, lis: `/lis/${p.lis}`, cloze: `/cloze/${p.cloze}`, article: '/papers', real: '/real', retell: '/retell', dict: '/dictation', write: '/write/week', speak: `/speak/${p.part}`,
    placement: '/placement', mock: `/mock/${p.mock}`, timed: '/write/timed', oral: '/oral', choose: '/choose', exam: '/examday', ears: '/ears', arrive: '/arrive' }[s.kind];
  return `${to}${to.includes('?') ? '&' : '?'}stop=${s.id}`;
}
export const NAMES = { recall: '复习', listen: '听', study: '精听', shadow: '跟读', say: '说一句', mix: '练习', grammar: '语法', read: '阅读', lis: '听力题', cloze: '完形', article: '读文章', real: '真实材料', retell: '复述', dict: '听写', write: '写作', speak: '口语', again: '重听', placement: '水平测试', mock: '模考', timed: '限时写作', oral: '口语模拟', choose: '选路线', exam: '考试日', ears: '只用耳朵听', arrive: '到站确认' };

function makePlan(d, at = place()) {
  const type = dayType(d, at), lv = level(d), waiting = due(d).length, l = type === 'light' ? easy(at) : null, ep = l ? l.ep : type === 'back' ? replay(at) : at.ep;
  /* episode days bring 8 new phrases of their own, so only a few more are added, and only when little is waiting */
  const fresh = ['exam', 'light', 'mock'].includes(type) ? 0 : type === 'new' ? (waiting < 8 ? Math.min(5, load().fresh) : 0) : freshCount(waiting);
  const p = { type, ep, lv, gid: grammarId(d), genre: genre(d), part: speakingPart(d), waiting: Math.min(waiting, load().cap), fresh, mode: 'full', ...(l ? { hear: l.hear } : type === 'new' ? { half: at.half === ep } : { re: replay(at) }) };
  if (type === 'mock') p.mock = paper(d); if (type === 'check') p.mock = nextText(MOCKS[lv], Object.fromEntries(S.mocks.map(m => [m.mid, { at: m.date }])));
  let line = LINES[type](d, p).map(x => x.filter(k => k !== 'recall' || p.waiting || p.fresh)); if (weekday(d) % 6 === 0) line = [line.flat()];     // the weekend is one piece
  const has = k => line.some(x => x.includes(k));
  if (has('read')) p.read = nextText(READ[lv], at.read); if (has('lis')) p.lis = nextText(LIS[lv], at.read); if (has('cloze')) p.cloze = nextText(CLOZE[lv], at.read);
  if (has('write')) p.write = at.text && at.text.at < d && at.text.lv === lv && diffDays(at.text.at, d) <= 21 ? 2 : 1;
  p.line = line;
  if (has('mix')) p.n = clamp(Math.round((DAY - sum(line.flat().filter(k => k !== 'mix'), k => stop(k, p, d).mins)) * 60 / S.pace.q), 4, type === 'light' ? 12 : 15);
  return p;
}
/* today's plan is fixed the first time it is needed, so finishing a stop does not reshuffle the rest */
export function plan(d = today()) {
  if (d !== today()) return makePlan(d);
  const r = day(d); if (!r.plan) { r.plan = makePlan(d); r.stops = r.stops || {}; save(); }
  return r.plan;
}
/* which stops a shorter day keeps. The ears-only lesson replaces the way there; one thing that needs eyes or hands is left for the table */
const TABLE = { new: 'write', pod: 'write', grammar: 'grammar', second: p => p.line[0].find(k => MAIN.includes(k)), back: p => TABLE.second(p), task: p => p.line[0].find(k => k === 'read' || k === 'oral') };
export function parts(p) {
  const table = TABLE[p.type] || 'real';
  return p.mode === 'ears' ? [['ears', 'arrive'], [typeof table === 'string' ? table : table(p) || 'real']] : p.mode === 'five' ? [['recall']] : p.mode === 'road' ? [p.line[0]]
    : p.mode === 'ten' ? [['recall', p.type === 'new' && p.half ? 'study' : p.type === 'new' || p.hear === 'listen' ? 'listen' : p.type === 'second' ? 'shadow' : 'again']] : p.line;
}
export const kinds = p => parts(p).flat();
/* a listening paper: everything twice, time to look at the questions, and a look at the answers */
export const paperMinutes = id => { const b = C.sizes['l-' + id]; return b ? Math.round((b / 5000 * 2 + 110) / 60 + 1.5) : 10; };
/* how long the ears-only lesson really is today; ears.js knows */
let estimate = () => S.settings.ears; export const setEstimate = f => { estimate = f; }, earsMinutes = () => estimate();
function stop(kind, p, d) {
  const n = kind === 'again' && p.re || p.ep, e = episode(n), s = { id: kind, kind, name: NAMES[kind], desc: '', mins: 5 };
  switch (kind) {
    case 'recall': {
      s.mins = clamp(Math.round((p.waiting * S.pace.card + p.fresh * S.pace.fresh) / 60), 1, 14);
      s.desc = !p.waiting && !p.fresh ? '今天没有到期的短语' : [p.waiting && `${p.waiting} 个短语到期`, p.fresh && `${p.fresh} 个新的`].filter(Boolean).join('，'); break;
    }
    case 'listen': s.name = `听第 ${p.ep} 集`; s.en = e.t; s.mins = Math.round(e.dur / 60) + 2; break;
    case 'study': s.desc = '对照文字稿，收下 8 个短语'; s.mins = Math.round(e.dur / 60) + 4; break;
    case 'shadow': s.name = `跟读第 ${p.ep} 集`; s.en = e.t; s.mins = Math.round(e.dur / 60) + 4; break;
    case 'again': s.name = `重听第 ${n} 集`; s.en = e.t; s.mins = Math.round(e.dur / 60) + 1; break;
    case 'say': s.desc = '用这一集的短语回答一个问题'; s.mins = 3; break;
    case 'mix': s.desc = `语法和 Use of English 混合 ${p.n || 6} 题`; s.mins = Math.max(2, Math.round((p.n || 6) * S.pace.q / 60)); break;
    case 'grammar': s.desc = p.gid ? '一个考点，讲解加 8 道题' : '学过的语法点，混在一起练 10 题'; s.mins = 8; break;
    case 'read': s.desc = '一篇考试风格的阅读'; s.mins = /^r(0|10$)/.test(p.read) ? 8 : 11; break;
    case 'lis': s.desc = '考试题，每段放两遍'; s.mins = paperMinutes(p.lis); break;
    case 'cloze': s.desc = '一篇文章，8 个空，和考试一样'; s.mins = 7; break;
    case 'article': s.desc = '挑一篇今天的英文文章读完'; s.mins = 10; break;
    case 'dict': s.desc = '听 8 句，写出缺的词'; s.mins = 5; break;
    case 'write': s.desc = p.write === 2 ? '写完上次那篇，再对照范文改' : `${GENRES[p.genre]}，先列提纲，写前半篇`; s.mins = 10; break;
    case 'speak': s.desc = `口语 Part ${p.part}，每题说两遍`; s.mins = 10; break;
    case 'real': s.desc = '选一集播客，或者读一篇文章'; s.mins = { light: 15, pod: 10 }[p.type] || 12; break;
    case 'retell': s.desc = '把刚才的内容讲三遍，一遍比一遍快'; s.mins = 4; break;
    case 'placement': s.desc = '30 题，看看这几个月进步了多少'; s.mins = 15; break;
    case 'mock': s.mins = p.lv === 'C1' ? 50 : 45; s.desc = `Reading and Use of English，限时 ${s.mins} 分钟`; break;
    case 'timed': s.mins = p.lv === 'C1' ? 45 : 40; s.desc = `${s.mins} 分钟写一篇 essay`; break;
    case 'oral': s.desc = '口语四个部分连着练'; s.mins = 12; break;
    case 'choose': s.desc = '根据这周的结果决定考哪个'; s.mins = 3; break;
    case 'exam': { const x = exams().find(y => y.date === d); s.name = x ? x.name : '考试日'; s.desc = '带好证件，提前 30 分钟到。你准备好了。'; s.mins = 0; break; }
    case 'ears': s.desc = '复习、听、跟读，全程不用看屏幕'; s.mins = estimate(); break;
    case 'arrive': s.desc = '标出没想起来的短语'; s.mins = 1; break;
  }
  return s;
}
/* `part`: 1 on the way, 2 at a table, 0 when the day is one piece */
export function stops(d = today()) {
  const p = plan(d), rec = (S.days[d] && S.days[d].stops) || {}, two = parts(p);
  return two.flatMap((l, i) => l.map(k => { const s = stop(k, p, d); s.part = two.length > 1 ? i + 1 : 0; s.done = !!rec[k]; if (s.done && rec[k].txt) { s.desc = rec[k].txt; delete s.en; } return s; }));
}
export const current = (d = today()) => stops(d).find(s => !s.done) || null;
export const setMode = m => set(() => { plan().mode = m; });
/* how long today would be in another mode */
export const length = mode => { const p = { ...plan(), mode }; return sum(parts(p).flat(), k => stop(k, p, today()).mins); };

/* finish a stop; returns what changed so the screen can celebrate once. `road` = the part on the way is finished and something is left for later */
export function complete(id, extra = {}) {
  const d = today(), r = day(d), p = plan(d); r.stops = r.stops || {};
  const first = !r.stops[id]; r.stops[id] = Object.assign({ at: Date.now() }, r.stops[id], extra);
  if (first) move(S.story, p, r.stops, d);
  let finished = false, freeze = false, road = false; const list = stops(d), left = list.filter(s => !s.done);
  if (!r.road && left.length && left.every(s => s.part === 2)) r.road = road = true;
  if (!left.length) { if (!r.done) { r.done = true; finished = true; freeze = reward(d); } if (p.mode !== 'full') r.short = p.mode; else delete r.short; }
  set(null, true); return { first, finished, freeze, road };
}
/* stop for today after the part on the way: it counts as a (shorter) day */
export function enough() { const r = day(); plan().mode = 'road'; if (!r.done && stops().every(s => s.done)) { r.done = true; r.short = 'road'; reward(); } set(null, true); return r.done; }
/* what the stops you finished do to your place in the drama: an episode is new on one day and shadowed or heard again on the next.
   On ten-minute days listening and the script take a day each. `at` is changed in place */
function move(at, p, got, d) {
  const ears = got.ears && got.arrive, first = p.type === 'new' || p.hear === 'listen', re = p.re || p.ep;
  if (got.again && at.done[re]) at.done[re] = { ...at.done[re], r: d }; if (got.shadow && p.type === 'back' && at.done[p.ep]) at.done[p.ep] = { ...at.done[p.ep], r: d };
  if (p.ep !== at.ep) return;
  if (at.stage === 0 && first) {
    if (ears || (p.hear ? got.listen : got.study && (got.listen || p.half))) { at.stage = 1; at.done[p.ep] = { a: d }; } else if (got.listen) at.half = p.ep;
  } else if (at.stage === 1 && !first && (ears || got.shadow || got.again && re === p.ep)) { at.done[p.ep] = { ...at.done[p.ep], b: d }; at.stage = 0; at.ep++; }
}
/* studying an episode from the library also moves the drama forward */
export function heardEpisode(n, stage) { const st = S.story; if (n !== st.ep) return; if (stage === 1 && st.stage === 0) { st.stage = 1; st.done[n] = { a: today() }; } else if (stage === 2 && st.stage === 1) { st.done[n] = Object.assign(st.done[n] || {}, { b: today() }); st.stage = 0; st.ep++; } save(); }

/* the next days, for the week view and the home-screen widget: what would happen if you did everything */
export function ahead(n = 14) {
  const at = place(), out = [], t = today();
  for (let i = 0; i < n; i++) {
    const d = addDays(t, i), p = i === 0 ? plan(t) : makePlan(d, at), ks = kinds(p), st = ks.map(k => stop(k, { ...p, ep: Math.min(p.ep, C.story.length) }, d));
    out.push({ d, type: p.type, ep: p.ep, re: p.re, lis: p.lis, names: st.map(s => s.name), mins: sum(st, s => s.mins) });
    if (i > 0 || !(S.days[t] && S.days[t].done)) move(at, p, Object.fromEntries(ks.map(k => [k, 1])), d);
    for (const k of ks) if (p[k] && MAIN.includes(k)) at.read[p[k]] = { at: d }; if (ks.includes('write')) at.text = p.write === 1 ? { at: d, lv: p.lv } : null;
  }
  return out;
}
/* Mon..Sun of the current week */
export function weekView(d = today()) { const m = monday(d), t = today(); return Array.from({ length: 7 }, (_, i) => { const x = addDays(m, i), r = S.days[x]; return { d: x, wd: (i + 1) % 7, today: x === t, done: !!(r && r.done), frozen: !!(r && r.frozen), part: !!(r && !r.done && r.stops && Object.keys(r.stops).length), sec: r ? r.sec || 0 : 0, light: !!light(x), future: x > t }; }); }

/* four strands over the last 7 days (Nation, 2007). A course where you meet people gives each a quarter; this one has you alone with a phone and an exam
   ahead, so study gets about half. `AIM` is what the line itself adds up to over a normal week, in per cent */
export const STRANDS = { in: '听和读', out: '说和写', lang: '短语和语法', flu: '跟读和重听' };
export function strands(days = 7) { const t = today(), o = { in: 0, out: 0, lang: 0, flu: 0 }; for (let i = 0; i < days; i++) { const r = S.days[addDays(t, -i)]; if (r && r.strands) for (const k in o) o[k] += r.strands[k] || 0; } return o; }
export const AIM = { in: 22, out: 19, lang: 48, flu: 11 };
export function weakest() { const s = strands(), tot = Object.values(s).reduce((a, b) => a + b, 0); if (tot < 600) return 'out'; return Object.keys(s).sort((a, b) => s[a] / AIM[a] - s[b] / AIM[b])[0]; }
export const hours = () => Object.values(S.days).reduce((a, r) => a + (r.sec || 0), 0) / 3600;
export { episodeCards, dayOk, md };

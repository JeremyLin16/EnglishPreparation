/* today's route: a short line of stops. The weekly rhythm keeps four strands in balance
   (input, output, deliberate study, fluency) and spreads every episode over two days:
     Mon Thu  new episode      listen for the gist → study the script → mixed practice
     Tue Fri  same episode     shadow it → say something with its phrases → mixed practice
     Wed      grammar          one topic, then old and new topics mixed
     Fri      from week 6, a whole exam text takes the place of the mixed questions
     Sat      exam task        writing, reading, speaking, listening in turn
     Sun      real English     a podcast or an article of your choice
   The very first day always starts the drama. Light weeks keep only a review and one listen. */
import { S, save, set, day, streak, dayOk } from './store.js';
import { today, addDays, diffDays, weekday, monday, md } from './dates.js';
import { PLAN_START, PHASES, WEEK_GRAMMAR, WRITING_ROTATION, TASK_ROTATION, CLOZE } from './plan.js';
import { C, episode, episodeCards } from './content.js';
import { due, freshCount, load } from './cards.js';
import { clamp } from './util.js';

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
export const task = (d = today()) => turn(TASK_ROTATION, d);
export const speakingPart = (d = today()) => ((Math.max(1, week(d)) - 1) >> 2) % 4 + 1;

export const nextCloze = (lv = level()) => CLOZE[lv].find(id => !S.readDone[id]) || null;

/* where you are in the drama: episode, stage (0 = not heard yet, 1 = heard once) and which episodes were heard */
const place = () => ({ ep: S.story.ep, stage: S.story.stage, half: S.story.half, done: { ...S.story.done } });
const heardAt = r => (r && (r.r || r.b || r.a)) || '';
/* what kind of day it is; `at` = where you are in the drama (so future days can be simulated for the widget) */
export function dayType(d = today(), at = S.story) {
  if (exams().some(e => e.date === d)) return 'exam';
  if (light(d)) return 'light';
  const p = phase(d).id, wd = weekday(d);
  if (p === 'cp') return 'check';
  if (at.ep === 1 && at.stage === 0) return 'new';
  if (wd === 0) return 'real'; if (wd === 3) return 'grammar'; if (wd === 6) return 'task';
  if (at.ep > C.story.length) return 'pod';
  return at.stage === 1 ? 'second' : 'new';
}
const CHECK = { 1: ['recall', 'placement'], 2: ['recall', 'mix'], 3: ['recall', 'mock'], 4: ['recall', 'mix'], 5: ['recall', 'timed'], 6: ['recall', 'oral'], 0: ['recall', 'choose'] };
/* what to hear again: the episode you met last, else the one you have not heard for longest */
const heard = at => Object.keys(at.done).map(Number).filter(n => n <= C.story.length).sort((a, b) => heardAt(at.done[a]).localeCompare(heardAt(at.done[b])) || a - b);
const replay = at => at.stage === 1 ? at.ep : heard(at)[0] || 1;
/* light weeks: listen twice to the first few episodes, later only replay */
const easy = at => at.stage === 0 && at.ep <= C.story.length && heard(at).length < 4 ? { ep: at.ep, hear: 'listen' } : { ep: replay(at), hear: 'again' };
const LINES = {
  new: ['recall', 'listen', 'study', 'mix'], second: ['recall', 'shadow', 'say', 'mix'], grammar: ['recall', 'grammar', 'mix'], task: ['recall', 'task'],
  real: ['recall', 'real'], pod: ['recall', 'real', 'mix'], light: ['recall', 'again'], exam: ['exam'],
};
/* where each stop leads */
export function link(s, p) {
  const q = `?stop=${s.id}`;
  return { recall: '/recall', listen: `/listen/${p.ep}`, study: `/study/${p.ep}`, shadow: `/shadow/${p.ep}`, again: `/again/${p.re || p.ep}`, say: `/say/${p.ep}`, mix: '/mix', cloze: `/cloze/${p.cloze}`, grammar: p.gid ? `/grammar/${p.gid}` : '/mix', real: '/real', placement: '/placement', mock: `/mock/${p.lv === 'C1' ? 'mc1a' : 'mb2a'}`, timed: '/write/timed', oral: '/oral', choose: '/choose', exam: '/examday', ears: '/ears', arrive: '/arrive',
    task: { writing: '/write/week', reading: '/read/week', speaking: `/speak/${p.part}`, listening: '/dictation' }[p.task] }[s.kind] + q;
}
export const NAMES = { recall: '复习', listen: '听', study: '精听', shadow: '跟读', say: '说一句', mix: '练习', cloze: '完形', grammar: '语法', task: '考试任务', real: '真实材料', again: '重听', placement: '水平测试', mock: '模考', timed: '限时写作', oral: '口语模拟', choose: '选路线', exam: '考试日', ears: '只用耳朵听', arrive: '到站确认' };
const TASKS = { writing: '写作', reading: '阅读', speaking: '口语', listening: '听力' };

function makePlan(d, at = place()) {
  const type = dayType(d, at), waiting = due(d).length, l = type === 'light' ? easy(at) : null, ep = l ? l.ep : at.ep;
  /* episode days bring 8 new phrases of their own, so only a few more are added, and only when little is waiting */
  const fresh = type === 'exam' || type === 'light' ? 0 : type === 'new' ? (waiting < 8 ? Math.min(5, load().fresh) : 0) : freshCount(waiting);
  return { type, ep, gid: grammarId(d), task: task(d), genre: genre(d), part: speakingPart(d), lv: level(d), cloze: weekday(d) === 5 && week(d) >= 6 ? nextCloze(level(d)) : null, waiting: Math.min(waiting, load().cap), fresh, mode: 'full', ...(l ? { hear: l.hear } : type === 'new' ? { half: at.half === ep } : { re: replay(at) }) };
}
/* today's plan is fixed the first time it is needed, so finishing a stop does not reshuffle the rest */
export function plan(d = today()) {
  if (d !== today()) return makePlan(d);
  const r = day(d); if (!r.plan) { r.plan = makePlan(d); r.stops = r.stops || {}; save(); }
  return r.plan;
}
export function kinds(p, d) {
  if (p.mode === 'ears') return ['ears', 'arrive'];
  if (p.mode === 'five') return ['recall'];
  if (p.mode === 'ten') return ['recall', p.type === 'new' && p.half ? 'study' : p.type === 'new' || p.hear === 'listen' ? 'listen' : p.type === 'second' ? 'shadow' : 'again'];
  let k = p.type === 'check' ? CHECK[weekday(d)] : p.hear === 'listen' ? ['recall', 'listen'] : LINES[p.type]; if (p.cloze && p.type !== 'check') k = k.map(x => x === 'mix' ? 'cloze' : x);
  return p.waiting || p.fresh ? k : k.filter(x => x !== 'recall');
}
/* how long the ears-only lesson really is today; ears.js knows */
let estimate = () => S.settings.ears; export const setEstimate = f => { estimate = f; }, earsMinutes = () => estimate();
function stop(kind, p, d) {
  const n = kind === 'again' && p.re || p.ep, e = episode(n), s = { id: kind, kind, name: NAMES[kind], desc: '', mins: 5 };
  switch (kind) {
    case 'recall': {
      s.mins = clamp(Math.round((p.waiting * 9 + p.fresh * 24) / 60), 1, 12);
      s.desc = !p.waiting && !p.fresh ? '今天没有到期的短语' : [p.waiting && `${p.waiting} 个短语到期`, p.fresh && `${p.fresh} 个新的`].filter(Boolean).join('，'); break;
    }
    case 'listen': s.name = `听第 ${p.ep} 集`; s.en = e.t; s.mins = Math.round(e.dur / 60) + 2; break;
    case 'study': s.desc = `对照文字稿，收下 8 个短语`; s.mins = Math.round(e.dur / 60) + 4; break;
    case 'shadow': s.name = `跟读第 ${p.ep} 集`; s.en = e.t; s.mins = Math.round(e.dur / 60) + 4; break;
    case 'again': s.name = `重听第 ${n} 集`; s.en = e.t; s.mins = Math.round(e.dur / 60) + 1; break;
    case 'say': s.desc = '用昨天的短语回答一个问题'; s.mins = 3; break;
    case 'mix': s.desc = '语法和 Use of English 混合 6 题'; s.mins = 4; break;
    case 'cloze': s.desc = '一篇文章，8 个空，和考试一样'; s.mins = 6; break;
    case 'grammar': s.desc = p.gid ? '' : '学过的语法点，混在一起练'; s.gid = p.gid; s.mins = 7; break;
    case 'task': s.name = TASKS[p.task] + '任务'; s.task = p.task; s.mins = { writing: 15, reading: 12, speaking: 10, listening: 8 }[p.task]; s.desc = { writing: '按考试要求写一篇', reading: '一篇考试风格的阅读', speaking: `口语 Part ${p.part}，录音练习`, listening: '考试风格的听力题' }[p.task]; break;
    case 'real': s.desc = '选一集播客，或者读一篇文章'; s.mins = 10; break;
    case 'placement': s.desc = '30 题，看看这几个月进步了多少'; s.mins = 15; break;
    case 'mock': s.desc = 'Reading and Use of English，限时 45 分钟'; s.mins = 45; break;
    case 'timed': s.desc = '40 分钟写一篇 essay'; s.mins = 40; break;
    case 'oral': s.desc = '口语四个部分连着练'; s.mins = 12; break;
    case 'choose': s.desc = '根据这周的结果决定考哪个'; s.mins = 3; break;
    case 'exam': { const x = exams().find(y => y.date === d); s.name = x ? x.name : '考试日'; s.desc = '带好证件，提前 30 分钟到。你准备好了。'; s.mins = 0; break; }
    case 'ears': s.desc = '复习、听、跟读，全程不用看屏幕'; s.mins = estimate(); break;
    case 'arrive': s.desc = '标出没想起来的短语'; s.mins = 1; break;
  }
  return s;
}
export function stops(d = today()) {
  const p = plan(d), rec = (S.days[d] && S.days[d].stops) || {};
  return kinds(p, d).map(k => { const s = stop(k, p, d); s.done = !!rec[k]; if (s.done && rec[k].txt) { s.desc = rec[k].txt; delete s.en; } return s; });
}
export const current = (d = today()) => stops(d).find(s => !s.done) || null;
export const setMode = m => set(() => { plan().mode = m; });

/* finish a stop; returns what changed so the screen can celebrate once */
export function complete(id, extra = {}) {
  const d = today(), r = day(d), p = plan(d); r.stops = r.stops || {};
  const first = !r.stops[id]; r.stops[id] = Object.assign({ at: Date.now() }, r.stops[id], extra);
  if (first) move(S.story, p, r.stops, d);
  let finished = false, freeze = false;
  if (!r.done && stops(d).every(s => s.done)) {
    r.done = true; finished = true; if (p.mode !== 'full') r.short = p.mode;
    const n = streak().n; if (n > 0 && n % 7 === 0 && S.freezes < 2) { S.freezes++; freeze = true; }
  }
  set(null, true); return { first, finished, freeze };
}
/* what the stops you finished do to your place in the drama: an episode is new on one day and shadowed or heard again on the next.
   On ten-minute days listening and the script take a day each. `at` is changed in place */
function move(at, p, got, d) {
  const ears = got.ears && got.arrive, first = p.type === 'new' || p.hear === 'listen', re = p.re || p.ep;
  if (got.again && at.done[re]) at.done[re] = { ...at.done[re], r: d };
  if (p.ep !== at.ep) return;
  if (at.stage === 0 && first) {
    if (ears || (p.hear ? got.listen : got.study && (got.listen || p.half))) { at.stage = 1; at.done[p.ep] = { a: d }; } else if (got.listen) at.half = p.ep;
  } else if (at.stage === 1 && !first && (ears || got.shadow || got.again && re === p.ep)) { at.done[p.ep] = { ...at.done[p.ep], b: d }; at.stage = 0; at.ep++; }
}
/* studying an episode from the library also moves the drama forward */
export function heardEpisode(n, stage) { const st = S.story; if (n !== st.ep) return; if (stage === 1 && st.stage === 0) { st.stage = 1; st.done[n] = { a: today() }; } else if (stage === 2 && st.stage === 1) { st.done[n] = Object.assign(st.done[n] || {}, { b: today() }); st.stage = 0; st.ep++; } save(); }

/* the next days, for the week view and the home-screen widget */
export function ahead(n = 14) {
  const at = place(), out = [], t = today();
  for (let i = 0; i < n; i++) {
    const d = addDays(t, i), p = i === 0 ? plan(t) : makePlan(d, at);
    const ks = kinds(p, d), st = ks.map(k => stop(k, { ...p, ep: Math.min(p.ep, C.story.length) }, d));
    out.push({ d, type: p.type, ep: p.ep, names: st.map(s => s.name), mins: st.reduce((a, s) => a + s.mins, 0) });
    if (i > 0 || !(S.days[t] && S.days[t].done)) move(at, p, Object.fromEntries(ks.map(k => [k, 1])), d);
  }
  return out;
}
/* Mon..Sun of the current week */
export function weekView(d = today()) { const m = monday(d), t = today(); return Array.from({ length: 7 }, (_, i) => { const x = addDays(m, i), r = S.days[x]; return { d: x, wd: (i + 1) % 7, today: x === t, done: !!(r && r.done), frozen: !!(r && r.frozen), part: !!(r && !r.done && r.stops && Object.keys(r.stops).length), sec: r ? r.sec || 0 : 0, light: !!light(x), future: x > t }; }); }

/* four strands over the last 7 days; a balanced course gives each about a quarter of the time (Nation, 2007) */
export const STRANDS = { in: '听和读', out: '说和写', lang: '短语和语法', flu: '跟读和重听' };
export function strands(days = 7) { const t = today(), o = { in: 0, out: 0, lang: 0, flu: 0 }; for (let i = 0; i < days; i++) { const r = S.days[addDays(t, -i)]; if (r && r.strands) for (const k in o) o[k] += r.strands[k] || 0; } return o; }
export function weakest() { const s = strands(), tot = Object.values(s).reduce((a, b) => a + b, 0); if (tot < 600) return 'out'; return Object.keys(s).sort((a, b) => s[a] - s[b])[0]; }
export const hours = () => Object.values(S.days).reduce((a, r) => a + (r.sec || 0), 0) / 3600;
export { episodeCards, dayOk, md };

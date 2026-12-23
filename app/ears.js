/* the ears-only lesson: one MP3 made on the phone for today, playable with the screen off.
     due phrases (Chinese → think → English) · the episode and its phrases · a few new phrases · a question to answer aloud ·
     sentences to repeat · older episodes · today's new phrases once more
   New phrases come back twice inside the ride, at growing distances: remembering again is what makes them stick. */
import { S } from './store.js';
import { today } from './dates.js';
import { C, card, episode, episodeCards, FRAME } from './content.js';
import { due, fresh } from './cards.js';
import { plan, phase, setEstimate } from './route.js';
import { compose } from './audio.js';
import { rng, shuffle } from './util.js';

const sec = c => c[2] * FRAME, words = t => t.split(/\s+/).length;
/* time to think: longer phrases take longer to say aloud */
const think = c => Math.min(5, 1.8 + sec(c.audio.term) * 1.3);
const audible = id => { const c = card(id); return !!(c && c.audio && c.audio.term && c.audio.zh); };
const last = r => (r && (r.r || r.b || r.a)) || '';

/* which lesson: a new episode, the same episode again, older ones, or a light day */
export const lesson = p => p.type === 'light' ? (p.hear === 'listen' ? 'first' : 'light') : p.type === 'new' ? 'new' : p.ep <= C.story.length && (p.type === 'second' || S.story.stage === 1 && p.ep === S.story.ep) ? 'second' : 'mixed';

export function script({ minutes = 0, p = plan() } = {}) {
  const kind = lesson(p), easy = kind === 'light' || kind === 'first', budget = 60 * (minutes || (easy ? Math.min(10, S.settings.ears) : S.settings.ears));
  const heard = Object.keys(S.story.done).map(Number).filter(m => m <= C.story.length && m !== p.ep).sort((a, b) => last(S.story.done[a]).localeCompare(last(S.story.done[b])) || a - b);
  const n = kind === 'mixed' ? heard[0] || 1 : Math.min(p.ep, C.story.length), e = episode(n), story = kind === 'new' ? episodeCards(n).filter(id => !S.cards[id]) : [];
  const asked = due().filter(id => audible(id) && card(id).audio.ex).slice(0, Math.round(budget / 40)), deck = easy ? [] : fresh(60, { level: p.lv, phase: phase().id }).filter(id => audible(id) && card(id).audio.ex && !story.includes(id)).slice(0, p.fresh);
  const topics = [...(kind === 'second' ? [n] : []), ...shuffle(heard, rng('ask:' + today()))], sent = [...deck, ...asked].map(card).filter(c => !c.ep && words(c.ex) >= 4 && words(c.ex) <= 16).slice(0, 12), most = Math.round(budget / 270);

  const make = (lines, extra) => {
    const parts = [], old = []; let t = 0; const add = (o, x) => { parts.push({ ...o, ...x }); t += o.gap || sec(o.clip); }, cue = k => { add({ clip: C.cues[k] }, { kind: 'cue', part: k }); gap(0.8, { kind: 'gap' }); }, gap = (s, x) => add({ gap: s }, x);
    const test = (part, ids, full) => { if (!ids.length) return; cue(part); for (const id of ids) { const c = card(id), x = { kind: 'recall', part, id }; add({ clip: c.audio.zh }, { ...x, step: 'zh', head: true }); gap(think(c), { ...x, step: 'think' }); add({ clip: c.audio.term }, { ...x, step: 'en' }); gap(0.7, { ...x, step: 'en' }); if (full) { add({ clip: c.audio.ex }, { ...x, step: 'ex' }); gap(1, { ...x, step: 'ex' }); } } };
    const teach = (part, ids, ep) => { if (!ids.length) return; cue(part); for (const id of ids) { const c = card(id), x = { kind: 'phrase', part, id, ...(ep ? { ep } : {}) }; add({ clip: c.audio.term }, { ...x, step: 'en', head: true }); gap(0.5, x); add({ clip: c.audio.zh }, { ...x, step: 'zh' }); gap(0.5, x); add({ clip: c.audio.ex }, { ...x, step: 'ex' }); gap(1, x); } };
    const whole = (part, m) => { const y = episode(m); cue(part); y.lines.forEach((l, i) => { const end = i + 1 < y.lines.length ? y.lines[i + 1][3] : Math.min(y.frames, l[3] + l[4] + 10); add({ clip: ['s' + y.id, l[3], end - l[3]] }, { kind: 'line', part, ep: m, line: i, head: i % 6 === 0 }); }); gap(1.2, { kind: 'gap' }); };
    const say = (c, x) => { add({ clip: c }, { ...x, step: 'say', head: true }); gap(Math.max(1.6, sec(c) * 1.25 + 0.5), { ...x, step: 'you' }); };
    const shadow = k => { cue('shadow'); for (const i of shadowLines(e, k)) say(['s' + e.id, e.lines[i][3], e.lines[i][4]], { kind: 'shadow', part: 'shadow', ep: n, line: i }); };
    const answer = m => { if (!m) return; const o = episode(m).out, x = { kind: 'ask', part: 'ask', ep: m }; cue('ask'); add({ clip: o.qa }, { ...x, step: 'q', head: true }); gap(20, { ...x, step: 'you' }); add({ clip: o.ma }, { ...x, step: 'model' }); gap(1.2, { ...x, step: 'model' }); };

    test('recall', asked, true);
    if (kind === 'new') { whole('listen', n); teach('phrases', episodeCards(n), n); shadow(lines); whole('again', n); test('quiz', episodeCards(n)); }
    else if (kind === 'second') { shadow(lines + 4); whole('again', n); }
    else if (kind === 'mixed') { whole(heard.length ? 'review_ep' : 'listen', n); shadow(lines); }
    else { whole(kind === 'first' ? 'listen' : 'again', n); shadow(lines); if (kind === 'first') whole('again', n); }
    teach('fresh', deck);
    if (kind !== 'new' && !easy || extra) answer(topics[0]); if (extra && !easy && kind !== 'new') answer(topics[1]);
    if (extra && sent.length) { cue('sent'); sent.forEach(c => say(c.audio.ex, { kind: 'sent', part: 'sent', id: c.id })); }
    /* fill the rest of the ride with earlier episodes: listening again to what you know builds speed */
    const final = [...deck, ...(kind === 'new' ? episodeCards(n) : [])], tail = 9 + final.reduce((a, id) => a + think(card(id)) + 3.4, 0);
    for (const m of heard) { if (m === n) continue; if (old.length >= most || t + episode(m).dur + tail > budget + 20) break; whole('review_ep', m); old.push(m); }
    test('last', final); cue('end');
    return { parts, asked, fresh: [...story, ...deck], ep: n, old, dur: t, kind };
  };
  /* the first weeks have few old episodes to replay, so there is room for more speaking */
  let best = make(8, false); if (best.dur < budget - 60) { const x = make(8, true); if (x.dur <= budget + 30) best = x; }
  for (const k of [12, 16, 20, 26]) { if (best.dur > budget - 45) break; const x = make(k, true); if (x.dur > budget + 30) break; best = x; }
  return best;
}
setEstimate(() => Math.round(script().dur / 60));
export async function build(o) { const s = script(o), c = await compose(s.parts); return { ...s, ...c }; }
/* lines worth imitating: the ones that carry the phrases first, then neighbours, in story order, none too long to hold in mind */
export function shadowLines(e, n = 10) {
  const ok = i => { const w = words(e.lines[i][1]); return w >= 4 && w <= 18; }, key = episodeCards(e.n).map(id => card(id).ep[1]).filter(ok), out = [...new Set(key)];
  for (let i = 0; out.length < n && i < e.lines.length; i++) if (ok(i) && !out.includes(i) && e.lines[i][0] !== 'A') out.push(i);
  return out.slice(0, n).sort((a, b) => a - b);
}
/* shown while the voice introduces a part */
export const HINTS = { recall: '听到中文，用英语说出来，再听答案。', phrases: '剧里的 8 个短语：英文，中文，再听一句例句。', shadow: '听一句，跟着说一句。', again: '再听一遍，这次应该清楚多了。', review_ep: '以前听过的，听熟了反应更快。', listen: '新的一集，先听大意。', quiz: '刚才的短语，现在换你说。', fresh: '几个新短语：英文，中文，再听一句例句。', ask: '听完问题，用 20 秒说出你的回答，再听示范。', sent: '听一句例句，跟着说一句。', last: '今天的新短语，最后再考一遍。', end: '今天的耳朵课听完了。' };
export const PARTS = { recall: '复习短语', listen: '听新的一集', phrases: '这一集的短语', shadow: '跟读', again: '再听一遍', review_ep: '重听以前的', quiz: '考考你', fresh: '新短语', ask: '说一说', sent: '跟读例句', last: '再考一遍', end: '到站' };

/* the ears-only lesson: one MP3 made on the phone for today, playable with the screen off.
   recall (Chinese → think → English) · new episode · its phrases · shadowing with gaps · the episode again · older episodes */
import { S } from './store.js';
import { C, card, episode, episodeCards, FRAME } from './content.js';
import { due } from './cards.js';
import { plan } from './route.js';
import { compose } from './audio.js';

const sec = c => c[2] * FRAME;
/* time to think: longer phrases take longer to say aloud */
const think = c => Math.min(5, 1.8 + sec(c.audio.term) * 1.3);

export function script({ minutes = S.settings.ears || 18, p = plan(), extra = [] } = {}) {
  const parts = [], asked = [], add = (o, x) => parts.push({ ...o, ...x }), cue = k => add({ clip: C.cues[k] }, { kind: 'cue', part: k }), gap = (s, x) => add({ gap: s }, x);
  const len = () => parts.reduce((a, q) => a + (q.gap || sec(q.clip)), 0), budget = minutes * 60;
  const ids = due().filter(id => { const c = card(id); return c && c.audio && c.audio.term && c.audio.zh && S.cards[id]; }).slice(0, Math.round(minutes * 1.1));
  if (ids.length) {
    cue('recall'); gap(0.8, { kind: 'gap' });
    for (const id of ids) { const c = card(id), x = { kind: 'recall', part: 'recall', id }; asked.push(id); add({ clip: c.audio.zh }, { ...x, step: 'zh', head: true }); gap(think(c), { ...x, step: 'think' }); add({ clip: c.audio.term }, { ...x, step: 'en' }); gap(0.7, { ...x, step: 'en' }); add({ clip: c.audio.ex }, { ...x, step: 'ex' }); gap(1.0, { ...x, step: 'ex' }); }
  }
  const n = Math.min(p.ep, C.story.length), e = episode(n), again = S.story.stage === 1 && p.type === 'second' || p.type === 'light';
  const whole = (k, m) => { const q = episode(m), first = q.lines[0], last = q.lines[q.lines.length - 1]; cue(k); gap(0.8, { kind: 'gap' }); q.lines.forEach((l, i) => { const end = i + 1 < q.lines.length ? q.lines[i + 1][3] : Math.min(q.frames, l[3] + l[4] + 10); add({ clip: ['s' + q.id, l[3], end - l[3]] }, { kind: 'line', part: k, ep: m, line: i, head: i % 6 === 0 }); }); gap(1.2, { kind: 'gap' }); return [first, last]; };
  const phrases = () => { cue('phrases'); gap(0.8, { kind: 'gap' }); for (const id of episodeCards(n)) { const c = card(id), x = { kind: 'phrase', part: 'phrases', id, ep: n }; add({ clip: c.audio.term }, { ...x, step: 'en', head: true }); gap(0.5, x); add({ clip: c.audio.zh }, { ...x, step: 'zh' }); gap(0.5, x); add({ clip: c.audio.ex }, { ...x, step: 'ex' }); gap(1.0, x); } };
  const shadow = k => { cue('shadow'); gap(0.8, { kind: 'gap' }); for (const i of shadowLines(e, k)) { const l = e.lines[i], c = ['s' + e.id, l[3], l[4]], x = { kind: 'shadow', part: 'shadow', ep: n, line: i }; add({ clip: c }, { ...x, step: 'say', head: true }); gap(Math.max(1.6, sec(c) * 1.25 + 0.5), { ...x, step: 'you' }); } };
  if (again) { shadow(12); whole('again', n); } else { whole('listen', n); phrases(); shadow(8); whole('again', n); }
  /* fill the rest of the ride with earlier episodes: repeated listening builds fluency */
  const heard = extra.length ? extra : Object.keys(S.story.done).map(Number).filter(m => m !== n && m < n).sort((a, b) => ((S.story.done[a] || {}).r || (S.story.done[a] || {}).b || '').localeCompare((S.story.done[b] || {}).r || (S.story.done[b] || {}).b || ''));
  const old = []; for (const m of heard) { if (len() + episode(m).dur > budget) break; whole('review_ep', m); old.push(m); }
  cue('end'); gap(0.6, { kind: 'gap' });
  return { parts, asked, fresh: again ? [] : episodeCards(n), ep: n, old, dur: len() };
}
export async function build(o) { const s = script(o), c = await compose(s.parts); return { ...s, ...c }; }
/* lines worth imitating: the ones that carry the phrases first, then neighbours, in story order, none too long to hold in mind */
export function shadowLines(e, n = 10) {
  const ok = i => { const w = e.lines[i][1].split(/\s+/).length; return w >= 4 && w <= 18; }, key = episodeCards(e.n).map(id => card(id).ep[1]).filter(ok), out = [...new Set(key)];
  for (let i = 0; out.length < n && i < e.lines.length; i++) if (ok(i) && !out.includes(i) && e.lines[i][0] !== 'A') out.push(i);
  return out.slice(0, n).sort((a, b) => a - b);
}
/* shown while the voice introduces a part */
export const HINTS = { recall: '听到中文，用英语说出来，再听答案。', phrases: '剧里的 8 个短语：英文，中文，再听一句例句。', shadow: '听一句，跟着说一句。', again: '再听一遍，这次应该清楚多了。', review_ep: '以前听过的，听熟了反应更快。', listen: '新的一集，先听大意。', end: '今天的耳朵课听完了。' };
export const PARTS = { recall: '复习短语', listen: '听新的一集', phrases: '这一集的短语', shadow: '跟读', again: '再听一遍', review_ep: '重听以前的', end: '到站' };

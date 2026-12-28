/* what to review today, and how */
import { S, save, day, track } from './store.js';
import { today, addDays, diffDays } from './dates.js';
import { next, interval, fuzz, recall, AGAIN, HARD, GOOD, EASY } from './fsrs.js';
import { C, DECKS, card, episodeCards, textCards } from './content.js';
import { rng, shuffle, clamp } from './util.js';

/* effort per day: how many new phrases, and the most reviews a session may hold (a backlog is spread over several days) */
export const LOADS = { light: { name: '轻松', fresh: 5, cap: 30 }, std: { name: '标准', fresh: 9, cap: 55 }, more: { name: '加量', fresh: 13, cap: 80 } };
export const load = () => LOADS[S.settings.load] || LOADS.std;
export const KEEP = 0.9;                       // plan reviews for a 90% chance of remembering
const isQuiz = id => id.startsWith('q:');

export function due(d = today()) {
  const r = rng('due:' + d), ids = Object.keys(S.cards).filter(id => !isQuiz(id) && S.cards[id].due <= d && card(id));
  return shuffle(ids, r).sort((a, b) => S.cards[a].due.localeCompare(S.cards[b].due));
}
/* new cards: your own phrases and corrections first, then phrases from episodes you have studied and from texts you have read or heard, then the decks in turn */
export function fresh(n, { level = 'B2', phase = 'p1' } = {}) {
  const out = [], take = id => { if (out.length < n && !S.cards[id] && !out.includes(id)) out.push(id); };
  S.fixes.forEach(f => take('fix:' + f.id)); S.mine.forEach(m => take('my:' + m.id));
  for (let e = 1; e < S.story.ep; e++) episodeCards(e).forEach(take);
  textCards().forEach(take);
  const late = ['p2', 'p3', 'p4', 'p5'].includes(phase);
  const decks = DECKS.filter(k => !k.list && !k.text && (!k.lv || k.lv === level) && (!k.from || late)).map(k => [...C.cards.values()].filter(c => c.deck === k.id && !S.cards[c.id] && (level === 'C1' || c.lv !== 'C1')).map(c => c.id));
  for (let i = 0; out.length < n && decks.some(k => i < k.length); i++) decks.forEach(k => { if (k[i]) take(k[i]); });
  if (out.length < n && C.lists) for (const k of level === 'C1' ? ['c1x', 'b2x'] : ['b2x']) { const l = C.lists.find(x => x.id === k); for (let i = 0; l && i < l.items.length && out.length < n; i++) take(`${k}:${i}`); }
  return out;
}
/* new phrases shrink when many reviews are waiting, so the session stays under ten minutes */
export const freshCount = (waiting, want = load().fresh) => clamp(Math.floor((load().cap - waiting) / 2.5), 0, want);

export function state(id) { return S.cards[id] || null; }
export function grade(id, g) {
  const t = today(), m = S.cards[id], days = m ? diffDays(m.last, t) : 0, n = next(m ? { s: m.s, d: m.d } : null, g, days);
  if (m && days >= 1) { const r = day(); r.rv = r.rv || [0, 0]; r.rv[0]++; if (g > AGAIN) r.rv[1]++; }
  if (!m) { const r = day(); r.fresh = (r.fresh || 0) + 1; }
  const reps = (m ? m.reps : 0) + 1;
  S.cards[id] = { s: +n.s.toFixed(4), d: +n.d.toFixed(4), last: t, reps, laps: (m ? m.laps : 0) + (g === AGAIN && m && days >= 1 ? 1 : 0), add: m ? m.add : t, due: g === AGAIN ? t : addDays(t, fuzz(interval(n.s, KEEP), id + reps)) };
  save(); return S.cards[id];
}
/* what each button would do, shown under it */
export function preview(id) {
  const t = today(), m = S.cards[id], days = m ? diffDays(m.last, t) : 0;
  return [AGAIN, HARD, GOOD, EASY].map(g => g === AGAIN ? 0 : fuzz(interval(next(m ? { s: m.s, d: m.d } : null, g, days).s, KEEP), id + ((m ? m.reps : 0) + 1)));
}
export const span = n => n < 1 ? '再来一次' : n < 30 ? `${n} 天` : n < 345 ? `${Math.round(n / 30)} 个月` : '1 年';

/* easy recognition first, real production later: that is what the exam (and conversation) asks for */
export function mode(id) {
  const c = card(id), m = S.cards[id]; if (!c) return null;
  if (c.kind === 'fix') return 'fix';
  if (!m) return 'new';
  if (c.kind === 'form') return 'form';
  if (c.kind === 'word' || !c.ex) return m.s < 6 ? 'word' : 'say';
  if (m.s < 3.5) return 'gap';
  if (c.audio && c.audio.ex && rng('mode:' + id + m.reps)() < 0.3) return 'hear';
  return 'say';
}
export function stats() {
  const ids = Object.keys(S.cards).filter(id => !isQuiz(id) && card(id)), t = today();
  const solid = ids.filter(id => S.cards[id].s >= 21).length;
  let n = 0, ok = 0; for (let i = 0; i < 30; i++) { const r = S.days[addDays(t, -i)]; if (r && r.rv) { n += r.rv[0]; ok += r.rv[1]; } }
  const exp = ids.length ? ids.reduce((a, id) => a + recall(diffDays(S.cards[id].last, t), S.cards[id].s), 0) : 0;
  return { all: ids.length, solid, due: due().length, kept: n >= 20 ? ok / n : null, reviews: n, now: Math.round(exp) };
}
export function forecast(n = 7) { const t = today(), out = new Array(n).fill(0); for (const [id, m] of Object.entries(S.cards)) { if (isQuiz(id)) continue; const k = Math.max(0, diffDays(t, m.due)); if (k < n) out[k]++; } return out; }

let seq = 0;
export function addMine({ term, zh = '', ex = '', exzh = '', pos = '', clip = null, ep = null }) {
  term = String(term || '').trim(); if (!term) return null;
  const dup = S.mine.find(m => m.term.toLowerCase() === term.toLowerCase()); if (dup) return { dup: true, id: 'my:' + dup.id };
  const m = { id: Date.now().toString(36) + (seq++), term, zh, ex, exzh, pos, clip, ep, at: today() }; S.mine.push(m); save(); return { id: 'my:' + m.id };
}
export function removeMine(id) { S.mine = S.mine.filter(m => 'my:' + m.id !== id); delete S.cards[id]; save(); }
export { track };

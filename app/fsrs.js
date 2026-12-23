/* FSRS-6 spaced repetition (default parameters), the algorithm Anki uses.
   Two numbers describe a memory: s = stability (days until recall drops to 90%) and d = difficulty (1-10).
   Formulas: https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm · checked against ts-fsrs in tests/ */
import { clamp, rng } from './util.js';
export const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
const DECAY = -W[20], FACTOR = Math.exp(Math.log(0.9) / DECAY) - 1, S_MIN = 0.001, S_MAX = 36500;
export const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;

export const recall = (days, s) => Math.pow(1 + FACTOR * Math.max(0, days) / s, DECAY);
export const interval = (s, keep = 0.9, max = 365) => clamp(Math.round(s * (Math.pow(keep, 1 / DECAY) - 1) / FACTOR), 1, max);

const d0 = g => W[4] - Math.exp((g - 1) * W[5]) + 1;
const nextD = (d, g) => clamp(W[7] * d0(EASY) + (1 - W[7]) * (d + -W[6] * (g - 3) * (10 - d) / 9), 1, 10);

/* m = {s, d} or null for a new card; days = whole days since the last review */
export function next(m, g, days) {
  if (!m) return { s: Math.max(W[g - 1], 0.1), d: clamp(d0(g), 1, 10) };
  const { s, d } = m; let n;
  if (days < 1) { const inc = Math.pow(s, -W[19]) * Math.exp(W[17] * (g - 3 + W[18])); n = s * (g >= HARD ? Math.max(inc, 1) : inc); }
  else {
    const r = recall(days, s);
    if (g === AGAIN) n = Math.min(s / Math.exp(W[17] * W[18]), W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]));
    else n = s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (g === HARD ? W[15] : 1) * (g === EASY ? W[16] : 1));
  }
  return { s: clamp(n, S_MIN, S_MAX), d: nextD(d, g) };
}
/* spread cards that were learned together over neighbouring days, always the same way for the same card */
export function fuzz(ivl, seed) {
  if (ivl < 3) return ivl;
  const span = Math.max(1, Math.round(ivl < 7 ? ivl * 0.15 : ivl < 20 ? 1 + ivl * 0.1 : 2 + ivl * 0.05));
  return ivl - span + Math.floor(rng('fz:' + seed)() * (2 * span + 1));
}

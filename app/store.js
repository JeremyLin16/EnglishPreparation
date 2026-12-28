/* one plain object, saved to localStorage; the first run of version 2 converts version 1 data and leaves the original untouched */
import { clamp, clone } from './util.js';
import { today, addDays, diffDays } from './dates.js';
import { LIGHT_DEFAULT, EXAMS_DEFAULT } from './plan.js';

const KEY = 'ed.v2', OLD = 'ed.v1', COPY = 'ed.v2.copy';
const mem = new Map();
const box = typeof localStorage !== 'undefined' ? localStorage : { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };

export function fresh() {
  return {
    v: 2, created: today(), lastSeen: today(),
    settings: { route: 'auto', exams: clone(EXAMS_DEFAULT), light: clone(LIGHT_DEFAULT), load: 'std', remind: { on: false, time: '20:30' }, commute: '08:10', speed: 1, ears: 18, theme: 'auto', haptics: true, autoplay: true, guardianKey: '', hints: {}, widget: { linked: false, at: 0 } },
    days: {},        // per day: done, frozen, plan, stops, sec, strands
    cards: {},       // FSRS memory per card id: s, d, due, last, reps, laps, add
    mine: [],        // phrases you saved yourself
    fixes: [],       // corrections of your own mistakes
    story: { ep: 1, stage: 0, done: {}, pos: {}, score: {} },
    says: [],        // spoken / written answers to the daily question
    essays: [], drafts: {}, mocks: [], placement: [], readDone: {}, grammarDone: {},
    pod: { pos: {}, done: {}, heard: {}, last: null, subs: [] },
    seen: {},        // quiz items: last time answered
    skill: {},       // answers per exam skill: { a, o, r: [last 30 results] }
    freezes: 0,
    text: null,      // the piece of writing you are in the middle of: { pid, lv, at, essay }
    pace: { card: 9, fresh: 24, q: 40 },   // seconds you need for a review, a new phrase, a question; learned from use
    plan30: today(),
  };
}

/* version 1 → 2 */
export function convert(o) {
  const n = fresh(), t = today(); delete n.plan30;
  n.created = o.created || n.created; n.lastSeen = o.lastSeen || n.lastSeen; n.freezes = o.freezes || 0;
  const a = o.settings || {}, b = n.settings;
  for (const k of ['route', 'exams', 'light', 'commute', 'haptics', 'guardianKey', 'widget']) if (a[k] !== undefined) b[k] = clone(a[k]);
  b.exams = b.exams.map(({ id, name, level, date, on }) => ({ id, name, level, date, on }));
  if (a.remind) b.remind = { on: !!a.remind.on, time: a.remind.time || '20:30' };
  if (a.newPerDay) b.load = a.newPerDay <= 5 ? 'light' : a.newPerDay >= 12 ? 'more' : 'std';
  if (a.autoSpeak !== undefined) b.autoplay = a.autoSpeak;
  if (o.pod) { n.pod = Object.assign(n.pod, clone(o.pod)); if (o.pod.speed) b.speed = o.pod.speed; }
  for (const [d, r] of Object.entries(o.days || {})) {
    const x = n.days[d] = { sec: Math.round(r.sec || 0), strands: { lang: 0, in: 0, out: 0, flu: 0 }, old: Object.keys(r.t || {}) };
    if (r.done) x.done = true; if (r.frozen) x.frozen = true;
    x.strands.in = Math.round(r.listen || 0); x.strands.lang = Math.max(0, x.sec - x.strands.in);
  }
  /* SM-2 → FSRS: an interval of n days means recall was expected to be about 90% after n days, which is what stability means */
  for (const [id, r] of Object.entries(o.srs || {})) {
    const ease = r.ease || 2.5, ivl = r.ivl || 0;
    n.cards[id] = { s: Math.max(ivl, 0.4), d: clamp(+(10 - (ease - 1.3) / 1.7 * 8).toFixed(3), 1, 10), due: r.due || t, last: r.last || t, reps: Math.max(1, r.reps || 0), laps: r.lapses || 0, add: r.added || t };
  }
  for (const m of o.myWords || []) n.mine.push({ id: m.id, term: m.w, zh: m.zh || '', ex: m.ex || '', exzh: '', pos: m.pos || '', at: m.at || t });
  /* wrong answers become spaced questions, spread over the next days */
  Object.keys(o.mistakes || {}).forEach((k, i) => { n.cards['q:' + k] = { s: 0.5, d: 7, due: addDays(t, Math.floor(i / 4)), last: (o.mistakes[k] || {}).at || t, reps: 1, laps: 1, add: t }; });
  for (const k of ['essays', 'drafts', 'mocks', 'placement', 'readDone', 'seen']) if (o[k]) n[k] = clone(o[k]);
  for (const [k, v] of Object.entries((o.stats && o.stats.sk) || {})) n.skill[k] = { a: v.a || 0, o: v.o || 0, r: [] };
  n.from1 = t;
  return to30(n);
}
/* 2.1 made every day a line of about 30 minutes. The first run ends the Christmas break that 2.0 had planned, and draws today's line again
   unless today is finished; a finished day keeps the line it had */
function to30(s) {
  if (s.plan30) return s; const t = today(), l = s.settings.light, x = l.find(r => r.from === '2026-12-24' && r.to === '2027-01-01'), r = s.days[t]; s.plan30 = t;
  if (x && t <= x.from) l.splice(l.indexOf(x), 1); else if (x && t <= x.to) x.to = addDays(t, -1);
  if (r && r.plan && r.stops && r.stops.task) { r.stops[{ writing: 'write', reading: 'read', speaking: 'speak', listening: 'dict' }[r.plan.task]] = r.stops.task; delete r.stops.task; }
  if (r && r.plan) { if (r.done) Object.assign(r.plan, { line: [Object.keys(r.stops || {})], mode: 'full' }); else delete r.plan; }
  return s;
}
function fill(s) {        // add fields that newer versions introduce
  const d = fresh();
  for (const k of Object.keys(d)) if (s[k] === undefined && k !== 'plan30') s[k] = d[k];
  for (const k of Object.keys(d.settings)) if (s.settings[k] === undefined) s.settings[k] = d.settings[k];
  for (const g of ['story', 'pod', 'pace']) for (const k of Object.keys(d[g])) if (s[g][k] === undefined) s[g][k] = d[g][k];
  return to30(s);
}
/* before an update changes your records, and when they cannot be read, a copy of them is put aside */
const aside = r => { try { box.setItem(COPY, r); } catch (e) { /* storage is full */ } };
function load() {
  const r = box.getItem(KEY); if (r) try { const s = JSON.parse(r); if (!s.plan30) aside(r); return fill(s); } catch (e) { aside(r); console.warn('state', e); }
  try { const r = box.getItem(OLD); if (r) { const s = convert(JSON.parse(r)); box.setItem(KEY, JSON.stringify(s)); return s; } } catch (e) { console.warn('convert', e); }
  return fresh();
}
export let S = load();
const subs = new Set();
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
const after = [];
export const onSave = f => after.push(f);
let timer = null;
export function save(now) {
  clearTimeout(timer);
  const f = () => { try { box.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('save', e); } after.forEach(g => { try { g(); } catch (e) { console.warn(e); } }); };
  if (now) f(); else timer = setTimeout(f, 250);
}
/* change state, save it, redraw */
export function set(fn, now) { if (fn) fn(S); save(now); subs.forEach(f => f()); }
export function replaceState(o) { S = o.v === 2 ? fill(o) : convert(o); save(true); subs.forEach(f => f()); }
export function reset() { S = fresh(); for (const k of [COPY, OLD]) box.removeItem(k); save(true); subs.forEach(f => f()); }
export const day = (d = today()) => S.days[d] || (S.days[d] = { sec: 0, strands: { lang: 0, in: 0, out: 0, flu: 0 }, stops: {} });

if (typeof window !== 'undefined') {
  addEventListener('pagehide', () => save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });
}

/* ---------- streak: missing one day does not undo a habit, so one freeze per 7 days (at most 2) covers a gap automatically ---------- */
export const dayOk = d => { const r = S.days[d]; return !!(r && (r.done || r.frozen)); };
const run = d => { let n = 0; while (dayOk(d) && n < 4000) { n++; d = addDays(d, -1); } return n; };      // days in a row up to and including d
export function streak() { const t = today(), done = !!(S.days[t] && S.days[t].done); return { n: run(done ? t : addDays(t, -1)), done }; }
/* every seventh day in a row earns a freeze */
export function reward(d = today()) { const n = run(d); if (n > 0 && n % 7 === 0 && S.freezes < 2) { S.freezes++; return true; } return false; }
export function bestStreak() { let best = 0, cur = 0, prev = null; for (const k of Object.keys(S.days).filter(dayOk).sort()) { cur = prev && diffDays(prev, k) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = k; } return best; }
export const lastDone = () => Object.keys(S.days).filter(k => S.days[k].done).sort().pop() || null;
/* called when a new day starts. A day whose first part was finished counts, even if the ten minutes at the table never happened */
export function coverMissedDays() {
  const t = today(), used = [];
  for (let x = S.lastSeen || t; x < t; x = addDays(x, 1)) { const r = S.days[x]; if (r && r.road && !r.done) { r.done = true; r.short = 'road'; reward(x); } if (dayOk(x)) continue; if (S.freezes > 0 && dayOk(addDays(x, -1))) { day(x).frozen = true; S.freezes--; used.push(x); } }
  S.lastSeen = t; save(); return used;
}
/* seconds studied, by strand: in = listening and reading, out = speaking and writing, lang = phrases and grammar, flu = shadowing and re-listening */
export function track(strand, sec) { if (!(sec > 0)) return; const r = day(); r.strands = r.strands || { lang: 0, in: 0, out: 0, flu: 0 }; r.sec = (r.sec || 0) + sec; r.strands[strand] = (r.strands[strand] || 0) + sec; }
/* how fast you really are, so that 30 minutes are 30 minutes; one slow day moves the estimate only a little */
export function pace(kind, sec, n) { if (!(n > 2) || !(sec > 0)) return; const [lo, hi] = { card: [4, 25], fresh: [10, 60], q: [15, 90] }[kind], w = Math.min(0.3, n / 40); S.pace[kind] = +(S.pace[kind] * (1 - w) + clamp(sec / n, lo, hi) * w).toFixed(1); }
export function answered(skill, ok) { const k = S.skill[skill] || (S.skill[skill] = { a: 0, o: 0, r: [] }); k.a++; if (ok) k.o++; k.r = (k.r || []).concat(ok ? 1 : 0).slice(-30); }

/* ---------- IndexedDB: recordings, and a copy of the reminder settings for the service worker ---------- */
export const IDB = {
  p: null,
  open() {
    if (typeof indexedDB === 'undefined') return Promise.reject(new Error('no idb'));
    return this.p || (this.p = new Promise((res, rej) => { const r = indexedDB.open('english-daily', 1); r.onupgradeneeded = () => { const db = r.result; for (const [s, o] of [['kv'], ['rec', { keyPath: 'id' }]]) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, o); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  },
  async tx(store, mode, f) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction(store, mode), out = f(t.objectStore(store)); t.oncomplete = () => res(out ? out.result : undefined); t.onerror = () => rej(t.error); }); },
  put(s, v, k) { return this.tx(s, 'readwrite', st => k === undefined ? st.put(v) : st.put(v, k)); },
  get(s, k) { return this.tx(s, 'readonly', st => st.get(k)); }, all(s) { return this.tx(s, 'readonly', st => st.getAll()); }, del(s, k) { return this.tx(s, 'readwrite', st => st.delete(k)); },
};

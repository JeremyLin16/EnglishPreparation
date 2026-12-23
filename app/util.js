/* small helpers shared everywhere */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const pad = n => String(n).padStart(2, '0');
export const clone = o => JSON.parse(JSON.stringify(o));
export const sum = (a, f = x => x) => a.reduce((t, x) => t + f(x), 0);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const uniq = a => [...new Set(a)];

/* deterministic random numbers, so a question keeps its option order and a day keeps its plan */
export function rng(seed) {
  let s = 0; for (const c of String(seed)) s = (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(a, r = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function permute(opts, ans, seed) { const ix = shuffle(opts.map((_, i) => i), rng('opt:' + seed)); return { opts: ix.map(i => opts[i]), ans: ix.indexOf(ans) }; }

export const words = t => String(t || '').match(/[A-Za-z0-9]+(?:[’'-][A-Za-z0-9]+)*/g) || [];
export const wordCount = t => words(t).length;
export const clock = sec => { sec = Math.max(0, Math.floor(sec || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`; };
export const minutes = sec => Math.max(1, Math.round(sec / 60));

/* answers: ignore case, spacing, curly quotes, final punctuation; accept common contractions both ways */
const CONTR = [["n't", ' not'], ["'re", ' are'], ["'ve", ' have'], ["'ll", ' will'], ["'m", ' am'], ["i'd", 'i would'], ["he'd", 'he would'], ["she'd", 'she would'], ["they'd", 'they would'], ["we'd", 'we would'], ["you'd", 'you would']];
export function plain(s) {
  let t = String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"“”]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/\bcan't\b/g, 'cannot').replace(/\bcan not\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not');
  for (const [a, b] of CONTR) t = t.split(a).join(b);
  return t.replace(/\s+/g, ' ').trim();
}
export const accepts = (val, answers) => answers.some(a => plain(a) === plain(val));

/* align what was said with the target; contractions are expanded first, so "couldn't" = "could not" */
export function align(target, said) {
  const src = words(target), A = [], own = [], b = plain(words(said).join(' ')).split(' ').filter(Boolean);
  src.forEach((w, i) => plain(w).split(' ').forEach(x => { A.push(x); own.push(i); }));
  const n = A.length, m = b.length, d = Array.from({ length: n + 1 }, (_, i) => { const r = new Array(m + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === b[j - 1] ? 0 : 1));
  const miss = new Array(src.length).fill(false); let i = n, j = m;
  while (i > 0) {
    if (j > 0 && A[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j--; }
    else if (j > 0 && d[i][j] === d[i][j - 1] + 1) j--;
    else { miss[own[i - 1]] = true; if (j > 0 && d[i][j] === d[i - 1][j - 1] + 1) j--; i--; }
  }
  return { words: src.map((w, k) => ({ w, ok: !miss[k] })), score: src.length ? miss.filter(x => !x).length / src.length : 0 };
}
/* plain text out of someone else's HTML. DOMParser builds an inert page: no script runs, no picture loads. Captions and
   "related" boxes go, so an article reads as one text */
export function stripHtml(h) {
  const b = new DOMParser().parseFromString(String(h || '').replace(/<(br|\/p|\/li|\/h\d)\s*\/?>/gi, '\n'), 'text/html').body;
  for (const e of b.querySelectorAll('script, style, figure, aside')) e.remove(); return b.textContent.replace(/\n{3,}/g, '\n\n').trim();
}
export const webUrl = u => /^https?:\/\//i.test(u || '') ? u : null;

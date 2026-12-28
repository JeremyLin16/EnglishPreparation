/* content/legacy/*.js + content/banks/*  →  data/*.json (question banks and reading, writing, speaking material) */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), L = path.join(ROOT, 'content/legacy'), OUT = path.join(ROOT, 'data');
const ctx = {}; vm.createContext(ctx);
let src = ''; for (const f of ['grammar', 'uoe', 'wordlist', 'vocab', 'reading', 'writing', 'speaking', 'tests', 'listening']) src += fs.readFileSync(`${L}/${f}.js`, 'utf8') + '\n';
vm.runInContext(src + ';globalThis.D = { GRAMMAR, UOE, VOCAB, READINGS, GENRES, WRITING, SPEAKING, PLACEMENT, MOCKS, PODCASTS };', ctx);
const D = JSON.parse(JSON.stringify(ctx.D));
const put = (f, o) => { const s = JSON.stringify(o); fs.writeFileSync(`${OUT}/${f}.json`, s); console.log(f.padEnd(10), (s.length / 1024).toFixed(0) + ' KB'); };
fs.mkdirSync(OUT, { recursive: true });
/* ---------- banks written for version 2, in plain text files that are easy to read and correct ---------- */
const bank = f => { const p = path.join(ROOT, 'content/banks', f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#')) : []; };
const bad = []; const check = (ok, ...m) => { if (!ok) bad.push(m.join(' ')); };
const cut = (l, n) => { const f = l.split(' | ').map(x => x.trim()); check(f.length === n, 'expected', n, 'fields:', l.slice(0, 80)); return f; };
const rand = key => { let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const mixed = (l, key) => { const r = rand(key), o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const forms = x => x.split('/').map(y => y.trim()).join('|');
/* words as Cambridge counts them: a contraction is two words */
const count = s => s.replace(/(\w)[’'](s|re|ve|ll|d|m|t)\b/g, '$1 $2').split(/\s+/).filter(Boolean).length;

/* single questions are appended, so the position-based keys of version 1 stay valid */
{ let k = ''; const stems = new Set(Object.values(D.UOE).flat().map(x => x[1]));
  for (const l of bank('singles.txt')) {
    if (l.startsWith('== ')) { k = l.slice(3).trim(); continue; }
    const f = cut(l, { mcc: 4, oc: 4, wf: 5, kwt: 6 }[k]), at = k === 'kwt' ? f[3] : f[1]; check(/^(B2|C1)$/.test(f[0]), 'level', l.slice(0, 60)); check((at.match(/___/g) || []).length === 1, 'one gap', l.slice(0, 60)); check(!stems.has(f[1]) || k === 'kwt', 'repeated', f[1]);
    if (k === 'mcc') { const o = f[2].split(', '); check(o.length === 4 && new Set(o).size === 4, 'four options', l.slice(0, 60)); D.UOE.mcc.push([f[0], f[1], o, 0, f[3]]); }
    if (k === 'oc') { check(forms(f[2]).split('|').every(x => !/\s/.test(x)), 'one word', l); D.UOE.oc.push([f[0], f[1], forms(f[2]), f[3]]); }
    if (k === 'wf') { check(!forms(f[3]).split('|').includes(f[2].toLowerCase()), 'unchanged root', l); D.UOE.wf.push([f[0], f[1], f[2], forms(f[3]), f[4]]); }
    if (k === 'kwt') { const [lo, hi] = f[0] === 'C1' ? [3, 6] : [2, 5]; for (const x of forms(f[4]).split('|')) { check(count(x) >= lo && count(x) <= hi, count(x), 'words:', x); check(new RegExp(`\\b${f[2]}\\b`, 'i').test(x), 'key word', f[2], 'missing in:', x); } D.UOE.kwt.push([f[0], f[1], f[2], f[3], forms(f[4]), f[5]]); }
  } }
/* whole texts: the shape is the one of a part in the timed papers */
const texts = []; { let t = null; const P = { mcc: [1, 'Multiple-choice cloze', '每个空选出最合适的词。'], oc: [2, 'Open cloze', '每个空填一个词。'], wf: [3, 'Word formation', '把空后面的大写单词变成合适的形式。'] };
  for (const l of bank('cloze.txt')) {
    if (l.startsWith('== ')) { const [id, lv, type, title, zh] = cut(l.slice(3), 5); t = { id, lv, p: P[type][0], type, title: P[type][1], instr: P[type][2], t: title, zh, text: [], gaps: [], why: [] }; texts.push(t); continue; }
    const m = /^(\d): (.+)$/.exec(l); if (!m) { t.text.push(l); continue; }
    const [a, why] = cut(m[2], 2); check(+m[1] === t.gaps.length + 1, t.id, 'gap order', l); t.why.push(why);
    if (t.type === 'mcc') { const o = a.split(', '), x = mixed(o, t.id + m[1]); check(o.length === 4 && new Set(o).size === 4, t.id, 'four options', a); t.gaps.push([x, x.indexOf(o[0])]); }
    else if (t.type === 'oc') { check(forms(a).split('|').every(x => !/\s/.test(x)), t.id, 'one word', a); t.gaps.push(forms(a)); }
    else { const [root, x] = a.split(' = '); check(!!x, t.id, 'root', a); t.gaps.push([root, forms(x)]); }
  }
  for (const t of texts) { t.text = t.text.join('\n'); const n = [...t.text.matchAll(/\[(\d)\]/g)].map(m => +m[1]); check(n.join() === '1,2,3,4,5,6,7,8' && t.gaps.length === 8, t.id, 'gaps', n.join(), t.gaps.length); } }
/* reading tasks: gapped texts, multiple matching, cross-text matching */
const tasks = []; { let t = null, sec = null;
  for (const l of bank('reading.txt')) {
    if (l.startsWith('== ')) { const [id, lv, part, kind, title, zh] = cut(l.slice(3), 6); if (kind === 'mcq') { t = { id, kind, t: title, zh, lv, src: '', tip: '', text: [], qs: [] }; D.READINGS.push(t); continue; } t = { id, lv, part: +part, kind: kind === 'cross' ? 'match' : kind, t: title, zh, ...(kind === 'cross' ? { cross: true } : {}), ...(kind === 'gapped' ? { text: [], opts: [], ans: [], why: [] } : { intro: '', ask: '', texts: [], qs: [], ans: [], why: [] }) }; sec = null; tasks.push(t); continue; }
    if (t.kind === 'mcq') {
      const m = /^(src|tip): (.+)$/.exec(l); if (m) { t[m[1]] = m[2]; continue; } if (!l.startsWith('? ')) { t.text.push(l); continue; }
      const f = cut(l.slice(2), 6), o = f.slice(1, 5), a = o.findIndex(x => x.startsWith('*')); check(o.filter(x => x.startsWith('*')).length === 1, t.id, 'one right option', f[0]); t.qs.push([f[0], o.map(x => x.replace(/^\*/, '')), a, f[5]]); continue;
    }
    if (t.kind === 'gapped') { const m = /^([\dx])> (.+)$/.exec(l); if (!m) { t.text.push(l); continue; } const [a, why] = cut(m[2], 2); if (m[1] === 'x') { t.opts.push(a); t.not = why; } else { check(+m[1] === t.opts.length + 1, t.id, 'order', l.slice(0, 40)); t.ans.push(t.opts.length); t.opts.push(a); t.why.push(why); } continue; }
    const i = /^(intro|ask): (.+)$/.exec(l); if (i) { t[i[1]] = i[2]; continue; }
    if (l.startsWith('@ ')) { sec = { h: l.slice(2), p: [] }; t.texts.push(sec); continue; }
    if (l.startsWith('q ')) { const [k, q, why] = cut(l.slice(2), 3), x = 'ABCDEF'.indexOf(k); check(x >= 0 && x < t.texts.length, t.id, 'letter', l.slice(0, 40)); t.ans.push(x); t.qs.push(q); t.why.push(why); continue; }
    sec.p.push(l);
  }
  for (const t of D.READINGS.filter(x => x.kind)) { delete t.kind; check(t.qs.length === 6 && t.src && t.tip, t.id, t.qs.length, 'questions'); check(new Set(t.qs.map(q => q[2])).size > 2, t.id, 'answers always in the same place'); t.text = t.text.join('\n'); }
  for (const t of tasks) {
    if (t.kind === 'gapped') { const n = [...t.text.join('\n').matchAll(/\[(\d)\]/g)].map(m => +m[1]); check(n.join() === '1,2,3,4,5,6' && t.opts.length === 7 && t.not, t.id, 'gaps', n.join(), t.opts.length); }
    else { t.texts.forEach(x => { x.p = x.p.join('\n'); }); check(t.qs.length === (t.cross ? 4 : 10) && t.texts.length === 4, t.id, t.qs.length, 'questions', t.texts.length, 'texts'); }
  } }
/* every writing task has a model answer of the length the exam asks for */
for (const p of D.WRITING.prompts) {
  const m = D.WRITING.models[p.id], n = (m || '').split(/\s+/).filter(x => /\w/.test(x)).length, [lo, hi] = p.lv === 'B2' ? [140, 190] : [220, 260];
  check(m && n >= lo && n <= hi, p.id, 'model answer:', n, 'words'); check(p.part === 2 ? !p.notes.length : p.notes.length === 3, p.id, 'notes');
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
put('grammar', D.GRAMMAR); put('uoe', { ...D.UOE, texts }); put('reading', { passages: D.READINGS, tasks });
put('writing', { genres: D.GENRES, prompts: D.WRITING.prompts, models: D.WRITING.models }); put('speaking', D.SPEAKING); put('tests', { placement: D.PLACEMENT, mocks: D.MOCKS });
put('podcasts', D.PODCASTS);
put('lists', D.VOCAB.filter(d => d.items.length > 1000).map(d => ({ id: d.id, name: d.id === 'b2x' ? 'B2 扩展词表' : 'C1 扩展词表', items: d.items.map(x => [x[0], x[1], x[2]]) })));

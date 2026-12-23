/* content/legacy/*.js + content/banks/*  →  data/*.json (question banks and reading, writing, speaking material) */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), L = path.join(ROOT, 'content/legacy'), OUT = path.join(ROOT, 'data');
const ctx = {}; vm.createContext(ctx);
let src = ''; for (const f of ['grammar', 'uoe', 'wordlist', 'vocab', 'reading', 'writing', 'speaking', 'tests', 'listening']) src += fs.readFileSync(`${L}/${f}.js`, 'utf8') + '\n';
vm.runInContext(src + ';globalThis.D = { GRAMMAR, UOE, VOCAB, READINGS, GENRES, WRITING, SPEAKING, PLACEMENT, MOCKS, PODCASTS };', ctx);
const D = JSON.parse(JSON.stringify(ctx.D));
const put = (f, o) => { const s = JSON.stringify(o); fs.writeFileSync(`${OUT}/${f}.json`, s); console.log(f.padEnd(10), (s.length / 1024).toFixed(0) + ' KB'); };
fs.mkdirSync(OUT, { recursive: true });
/* extra banks written for version 2 are appended, so the position-based keys of version 1 stay valid */
const bank = f => { const p = path.join(ROOT, 'content/banks', f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
const more = bank('uoe.json'); if (more) for (const k of Object.keys(more)) D.UOE[k] = (D.UOE[k] || []).concat(more[k]);
const texts = bank('uoe-texts.json') || [], tasks = bank('reading-tasks.json') || [];
put('grammar', D.GRAMMAR); put('uoe', { ...D.UOE, texts }); put('reading', { passages: D.READINGS, tasks });
put('writing', { genres: D.GENRES, prompts: D.WRITING.prompts, models: D.WRITING.models }); put('speaking', D.SPEAKING); put('tests', { placement: D.PLACEMENT, mocks: D.MOCKS });
put('podcasts', D.PODCASTS);
put('lists', D.VOCAB.filter(d => d.items.length > 1000).map(d => ({ id: d.id, name: d.id === 'b2x' ? 'B2 扩展词表' : 'C1 扩展词表', items: d.items.map(x => [x[0], x[1], x[2]]) })));

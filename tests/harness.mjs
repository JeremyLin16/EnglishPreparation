/* What the end-to-end tests stand on: a server that behaves like GitHub Pages (subfolder, ten-minute HTTP cache),
   phone-sized pages, and robots that finish each kind of activity. The tests themselves are in e2e.mjs.
   Podcasts, articles, the microphone and speech recognition are replaced by small stand-ins; everything else is real. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import crypto from 'node:crypto'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = '/EnglishPreparation/', only = process.argv[2];
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f + '.json'), 'utf8')), DATA = { uoe: J('uoe'), grammar: J('grammar'), tests: J('tests'), reading: J('reading'), story: J('story'), listening: J('listening') };

/* ---------- a static server that behaves like GitHub Pages ---------- */
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json', png: 'image/png', woff2: 'font/woff2', mp3: 'audio/mpeg', apk: 'application/vnd.android.package-archive' };
export function serve(root) {
  const s = { root, hits: [], over: {} }, srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'); if (!u.pathname.startsWith(BASE)) { r.writeHead(404).end(); return; } let p = decodeURIComponent(u.pathname.slice(BASE.length)) || 'index.html'; s.hits.push(p + u.search);
    let b; try { b = s.over[p] ? Buffer.from(s.over[p]) : fs.readFileSync(path.join(s.root, p)); } catch (e) { r.writeHead(404).end('not found'); return; }
    const tag = '"' + crypto.createHash('md5').update(b).digest('hex') + '"', h = { 'content-type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600', etag: tag, 'accept-ranges': 'bytes' };
    if (q.headers['if-none-match'] === tag) { r.writeHead(304, h).end(); return; }
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || ''); if (m) { const a = m[1] ? +m[1] : b.length - +m[2], z = m[1] && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': z - a + 1 }).end(b.subarray(a, z + 1)); return; }
    r.writeHead(200, { ...h, 'content-length': b.length }).end(b);
  }); return new Promise(ok => srv.listen(0, '127.0.0.1', () => { s.url = `http://127.0.0.1:${srv.address().port}${BASE}`; s.close = () => { srv.closeAllConnections(); srv.close(); }; ok(s); }));
}

/* ---------- pages ---------- */
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), site = await serve(ROOT);
export const HINTS = { v2: '2026-12-23', v21: '2026-12-28' }; const seen2 = { v: 2, settings: { hints: HINTS } };
export async function open({ state = seen2, v1, date = '2027-02-05', to = '/', dark = false, width = 412, height = 915, sw = false, android = false, url = site.url, motion = 'reduce', voice = true, search = '', evil = false } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme: dark ? 'dark' : 'light', reducedMotion: motion, serviceWorkers: sw ? 'allow' : 'block', permissions: ['microphone', 'clipboard-read', 'clipboard-write'], timezoneId: 'Europe/Madrid', locale: 'zh-CN', ...(android ? { userAgent: 'Mozilla/5.0 (Linux; Android 15; 25053PC47G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' } : {}) });
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|Service Worker registration blocked/.test(m.text())) errs.push('console: ' + m.text()); });
  await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => { const f = STAND_IN.find(([x]) => x.test(r.request().url())); f ? r.fulfill(f[1](r.request(), evil ? EVIL : '')) : r.abort('internetdisconnected'); });
  await c.addInitScript(([s, old, voice]) => {
    if (s && !localStorage.getItem('ed.v2')) localStorage.setItem('ed.v2', JSON.stringify(s)); if (old && !localStorage.getItem('ed.v1')) localStorage.setItem('ed.v1', JSON.stringify(old));
    if (voice) { class R extends EventTarget { start() { this.t = setTimeout(() => { const res = Object.assign([{ transcript: window.__say || 'I think it depends on the person and the time they have got', confidence: .9 }], { isFinal: true }); this.onresult && this.onresult({ resultIndex: 0, results: [res] }); this.t2 = setTimeout(() => this.onend && this.onend(), 200); }, 700); this.onstart && this.onstart(); } stop() { clearTimeout(this.t2); setTimeout(() => this.onend && this.onend(), 30); } abort() { this.stop(); } } window.SpeechRecognition = window.webkitSpeechRecognition = R; } else { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; }
  }, [state, v1, voice]);
  p.errs = errs; p.path = () => p.evaluate(() => location.hash.slice(1)); p.S = f => p.evaluate(`import('${BASE}app/store.js').then(m => (${f})(m.S, m))`); p.mod = (m, f) => p.evaluate(`import('${BASE}app/${m}.js').then(${f})`);
  p.see = (t, o) => p.getByText(t, { exact: false, ...o }).last().waitFor(); p.tap = async (t, o) => { const l = typeof t === 'string' || t instanceof RegExp ? p.locator('button:visible, a:visible, [role=button]:visible').filter({ hasText: t }).last() : t; await l.click(o); };
  p.foot = async () => { await p.locator('.foot .btn:visible:not([disabled])').last().click(); }; p.text = s => p.locator(s).first().innerText();
  p.day = async (d, t = '/') => { await p.goto(url + `?today=${d}#${t}`); await p.reload(); await p.waitForSelector('#app h1, #app .bar'); };
  await p.goto(url + `?today=${date}${search}#${to}`); await p.waitForSelector('#app h1, #app .bar, #app .empty'); return p;
}
export { site, browser, DATA, ROOT, BASE, assert };
/* what a hostile feed could put into its text; only for pages opened with `evil` */
const EVIL = '<img src="https://evil.example.com/a.png" onerror="window.pwned=1"><svg onload="window.pwned=2"></svg><script>window.pwned=3</script>';
const mp3 = fs.readFileSync(path.join(ROOT, 'audio/s01.mp3'));
const STAND_IN = [
  [/itunes\.apple\.com\/lookup/, (q, evil) => { const id = new URL(q.url()).searchParams.get('id'), cb = new URL(q.url()).searchParams.get('callback'), b = JSON.stringify({ resultCount: 3, results: [{ wrapperType: 'track', kind: 'podcast', collectionId: +id, collectionName: 'Show ' + id }, ...[1, 2].map(n => ({ wrapperType: 'podcastEpisode', kind: 'podcast-episode', trackId: +id * 10 + n, trackName: `Episode ${n} of ${id}`, description: 'How we choose what to eat, and why it matters.\nA second paragraph.' + (id === '1291980917' ? evil : ''), releaseDate: `2027-01-0${n}T06:00:00Z`, trackTimeMillis: 380000, episodeUrl: `https://cdn.example.com/${id}-${n}.mp3` }))] }); return { status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: cb ? `${cb}(${b})` : b }; }],
  [/cdn\.example\.com\/.*mp3/, () => ({ status: 200, contentType: 'audio/mpeg', headers: { 'accept-ranges': 'bytes' }, body: mp3 })],
  [/content\.guardianapis\.com/, (q, bad) => { const evil = /section=travel/.test(q.url()) ? bad : ''; return { status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ response: { status: 'ok', results: [1, 2, 3].map(n => ({ id: 'a' + n, webTitle: `Story ${n}`, webPublicationDate: '2027-01-01T00:00:00Z', webUrl: n === 3 && evil ? 'javascript:window.pwned=4' : 'https://www.theguardian.com/a' + n, fields: { trailText: 'A short <b>summary</b>.' + evil, wordcount: '640', body: `<figure>${evil}<figcaption>A caption. Photograph: Somebody</figcaption></figure><p>The first paragraph has several words in it. It goes on for a while.</p><p>The second paragraph is about strangers on a train.</p>`.repeat(9) } })) } }) }; }],
  [/wikipedia\.org\/api\/rest_v1/, () => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ tfa: { title: 'Night_train', titles: { normalized: 'Night train' }, description: 'Overnight rail service', extract: 'A night train runs overnight. '.repeat(12) } }) })],
  [/wikipedia\.org\/w\/api\.php/, () => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ query: { pages: { 1: { extract: 'A night train is a train that runs overnight and carries sleeping passengers.\nHistory\nThe first night trains ran in the nineteenth century, when journeys were long and slow.'.repeat(4) } } } }) })],
];
const tests = []; export const test = (name, f, slow) => tests[slow ? 'unshift' : 'push']([name, f]);          // slow ones start first
export const clean = p => assert.deepEqual(p.errs, [], 'errors on the page: ' + p.errs.join(' | '));

/* ---------- robots: each one finishes a stop the way a person would ---------- */
/* speak until the clock has passed one second */
export const talk = async p => { await p.waitForFunction(() => /^0:0[1-9]/.test(document.querySelector('[role=timer]').textContent)); await p.waitForTimeout(300); };
export const BOT = {
  async recall(p) { for (let i = 0; i < 120; i++) { if (!/^\/recall/.test(await p.path())) return; const b = p.locator('.foot .btn:visible').last(), n = (await p.locator('.foot').innerText().catch(() => '')).trim(); if (!n) { await p.waitForTimeout(60); continue; } if (/没想起来/.test(n) && i % 9 === 4) await p.tap('没想起来'); else await b.click().catch(() => {}); await p.waitForTimeout(30); } throw new Error('review never ended'); },
  async listen(p) { await p.tap(/跳到问题|回答问题/); for (let i = 0; i < 12; i++) { if (!/^\/listen/.test(await p.path())) return; if (await p.locator('.rows .row:visible:not([disabled])').count() && await p.getByText('每个人为什么坐这班车').count()) { const n = await p.locator('.rows .row').count(); for (let k = 0; k < n; k++) { await p.locator('.rows .row').nth(k).click(); await p.locator('#sheets .opt').nth(k).click(); await p.locator('#sheets .opt').first().waitFor({ state: 'detached' }); } await p.tap('检查'); await p.tap('完成'); return; } if (await p.locator('.opts .opt').count()) await p.locator('.opts .opt').first().click(); else { await p.locator('input.typed').fill('something'); await p.tap('检查'); } await p.locator('.answer').waitFor(); await p.foot(); await p.waitForTimeout(40); } },
  async study(p) { await p.tap('听出 8 个短语'); for (let i = 0; i < 8; i++) { await p.tap('看答案'); await p.tap(i % 4 === 1 ? '没听出来' : '听出来了'); await p.waitForTimeout(40); } },
  async shadow(p) { for (let i = 0; i < 12; i++) { const n = p.locator('.foot [aria-label=下一句]'); if (await n.isDisabled()) break; await n.click(); } await p.tap('听一句，跟着说'); await p.locator('.foot').getByText('不看文字，再听整集').waitFor({ timeout: 40000 }); await p.foot(); await p.tap('听够了，完成'); },
  async again(p) { await p.see('听熟一点'); await p.foot(); },
  async say(p) { await p.tap('开始说'); await p.see('it depends on the person'); await p.tap('说完了'); await p.see('可以这样说'); await p.tap('完成'); },
  async quiz(p, answer = 'wrong') { await p.locator('.stem').waitFor(); for (let i = 0; i < 40; i++) { if (!await p.locator('.session .stem').count()) return; if (await p.locator('.opts .opt').count()) await p.locator('.opts .opt').nth(i % 3).click(); else { await p.locator('input.typed').fill(answer); await p.tap('检查'); } await p.locator('.answer').waitFor(); const last = /完成/.test(await p.locator('.foot').innerText()); await p.foot(); if (last) return; await p.locator('.answer').waitFor({ state: 'detached' }); } },
  async mix(p) { await this.quiz(p); }, async grammar(p) { await p.tap('做 8 道练习'); await this.quiz(p); },
  async cloze(p) { const id = (await p.path()).match(/cloze\/(\w+)/)[1], t = DATA.uoe.texts.find(x => x.id === id); await p.locator('.pick, .gapin').first().waitFor(); for (let i = 0; i < 8; i++) { const g = t.gaps[i]; if (t.type === 'mcc') { await p.locator('.pick').nth(i).click(); await p.locator('#sheets .opt').nth(i === 7 ? (g[1] + 1) % 4 : g[1]).click(); await p.locator('#sheets .opt').first().waitFor({ state: 'detached' }); } else await p.locator('.gapin').nth(i).fill(i === 7 ? 'zzz' : (Array.isArray(g) ? g[1] : g).split('|')[0]); } await p.tap('检查答案'); await p.see('7 / 8'); await p.see('为什么'); await p.tap('完成'); },
  async dictation(p) { for (let i = 0; i < 8; i++) { await p.locator('input.typed').fill('word'); await p.tap('检查'); await p.locator('.answer').waitFor(); await p.foot(); await p.waitForTimeout(40); } },
  /* the text of the week: an outline and half the text the first time, the rest and the check the second time */
  async write(p) {
    const t = p.locator('#essay'), more = 'Although many people disagree, I believe that it is a good idea because it helps everybody in the long run. '; await t.waitFor(); const first = await p.getByText('第 1 次，共 2 次').count(), old = await t.inputValue();
    if (first) { await p.locator('#outline').fill('开头：同意\n理由一\n理由二\n结论'); await t.fill('I am writing to give you my opinion about this question. ' + more.repeat(3)); await p.tap('今天先写到这'); return; }
    if (await p.getByText('第 2 次，共 2 次').count()) assert.match(old, /I am writing to give you my opinion/, 'the first half is still there'); await t.fill((old || 'I am writing to give you my opinion about this question. ') + more.repeat(9)); await p.tap('写完了'); await p.see('先看看这几点'); await p.tap('完成'); },
  async read(p) { const id = (await p.path()).match(/read\/(\w+)/)[1]; await p.locator('.session .body').waitFor(); await readTask(p, id); },
  /* every answer is given again as long as the screen offers it */
  async speaking(p) { let takes = 0; for (let i = 0; i < 30; i++) { await p.locator('.foot .btn').first().waitFor(); if (!/开始说|开始计时/.test(await p.locator('.foot').innerText())) break; await p.tap(/开始说|开始计时/); await talk(p); await p.tap(/说完了|说完就停/); takes++; await p.locator('.foot').getByText(/下一题|看总结|再说一遍/).first().waitFor(); await p.foot(); await p.waitForTimeout(40); } await p.see(/说了 \d/); await p.tap('完成'); return takes; },
  /* a listening paper: every answer right except the last one, then a look at the script */
  async lis(p, all = false) {
    const id = (await p.path()).match(/lis\/(\w+)/)[1], x = DATA.listening.papers.find(y => y.id === id), Q = x.parts.flatMap((y, i) => y.q.map(z => ({ ...z, p: i }))), of = Q.length, sheet = p.locator('#sheets .opt'); await p.tap('开始'); await p.waitForFunction(b => import(b + 'app/audio.js').then(m => m.player.playing && m.player.time > .3), BASE); await p.tap('直接听录音');
    for (let i = 0; i < of; i++) {
      const z = Q[i], bad = !all && i === of - 1;
      if (x.kind === 'mc') await p.locator('.opts').nth(i).locator('.opt').nth(bad ? (z.a + 1) % z.o.length : z.a).click();
      else if (x.kind === 'gap') await p.locator('.gapin').nth(i).fill(bad ? 'zzz' : z.a[0]);
      else { const O = x['opts' + (z.task || '')], used = Q.filter(y => y.task === z.task).map(y => y.a); await p.locator('.gapbox').nth(i).click(); await sheet.nth(bad ? O.findIndex((_, k) => !used.includes(k)) : z.a).click(); await sheet.first().waitFor({ state: 'detached' }); }
    }
    await p.tap('检查答案'); await p.see(`${of} 题对了 ${of - !all} 题`); assert.equal(await p.locator('.answer').count(), of, 'a reason for every question'); await p.locator('.answer .sound').first().click(); await p.tap('文字稿'); assert.equal(await p.locator('.lines .sn').count(), x.parts.flatMap(y => y.lines).flatMap(l => l[1]).length); assert.ok(await p.locator('.lines mark').count() >= Math.min(of, 5)); await p.tap('完成');
  },
  async placement(p) { for (let i = 1; i <= DATA.tests.placement.length; i++) { await p.see(`第 ${i} 题，共`); await p.locator('.opts .opt').nth(i % 3).click(); } await p.see('你的语言知识大约在'); await p.tap('完成'); },
  async choose(p) { await p.see('选考试路线'); await p.tap('就按这个走'); },
  /* an article of the day */
  async papers(p) { await p.locator('.rows .row', { hasText: 'Story' }).first().click(); await p.see('strangers on a train'); await p.tap('读完了'); },
  async mock(p) { await p.tap(/开始计时|继续/); for (let i = 0; i < 12; i++) { if (await p.locator('.gapin').count()) await p.locator('.gapin').first().fill('of'); const t = await p.locator('.foot .btn:visible').last().innerText(); await p.locator('.foot .btn:visible').last().click(); if (/交卷/.test(t)) break; await p.waitForTimeout(40); } await p.tap('交卷，看结果'); await p.see('最该补的是'); await p.tap('完成'); },
  /* something real: a podcast one time, an article the next */
  async real(p) { this.turn = !this.turn; if (this.turn) { await p.locator('.rows .row', { hasText: 'Episode' }).first().click(); await p.waitForFunction(b => import(b + 'app/audio.js').then(m => m.player.playing && m.player.time > .3), BASE); await p.tap(/听够了，下一站复述|标记听完|听完了/); } else { await p.tap('The Guardian'); await p.tap('Story 2'); await p.see('strangers on a train'); await p.tap('读完了'); } },
};
export async function readTask(p, id) {
  const l = [...DATA.reading.passages, ...DATA.reading.tasks], title = (await p.locator('.session .body h1').first().innerText()).trim(), x = l.find(y => y.id === id) || l.find(y => y.t === title); assert.ok(x, id + ' ' + title);
  if (x.kind === 'gapped') { const n = x.ans.length; for (let i = 0; i < n; i++) { await p.locator('.gapbox').nth(i).click(); const want = x.opts[x.ans[i]].slice(0, 30); await p.locator('#sheets .opt').filter({ hasText: want }).click(); await p.locator('#sheets .opt').first().waitFor({ state: 'detached' }); } }
  else { await p.tap(/题目/).catch(() => {}); if (x.kind === 'match') { const l = p.locator('.letters'); for (let i = 0; i < x.qs.length; i++) await l.nth(i).locator('button').nth(x.ans[i]).click(); } else { for (let i = 0; i < x.qs.length; i++) await p.locator('.opts').nth(i).getByText(x.qs[i][1][x.qs[i][2]], { exact: true }).click(); } }
  await p.tap(/检查/); await p.waitForTimeout(80); await p.foot();
}
export const kindOf = path_ => { const [, a, b] = path_.split('?')[0].split('/'); return { recall: 'recall', listen: 'listen', study: 'study', shadow: 'shadow', again: 'again', say: 'say', mix: 'mix', cloze: 'cloze', grammar: 'grammar', dictation: 'dictation', write: 'write', read: 'read', speak: 'speaking', oral: 'speaking', retell: 'speaking', lis: 'lis', papers: 'papers', mock: 'mock', real: 'real', ears: 'ears' }[a] || a; };

/* ---------- run, four at a time ---------- */
export async function run() {
  const [k, m] = (process.env.PART || '1/1').split('/').map(Number), list = tests.filter(([n]) => !only || n.includes(only)).filter((_, i) => i % m === k - 1); let bad = 0; const q = list.slice(), t0 = Date.now();
  await Promise.all([...Array(+process.env.JOBS || 4)].map(async () => { while (q.length) { const [n, f] = q.shift(), t = Date.now(), open0 = []; const o = async a => { const p = await open(a); open0.push(p); return p; }; try { await f(o); console.log(`ok    ${n} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; console.log(`FAIL  ${n}\n      ${String(e.message).split('\n').slice(0, 7).join('\n      ')}\n      ${(e.stack || '').split('\n').filter(l => /e2e/.test(l)).slice(0, 3).join('\n      ')}`); for (const p of open0) { console.log('      at', await p.path().catch(() => '?'), p.errs.join(' | ')); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, n.replace(/\W+/g, '-').slice(0, 40) + '.png') }).catch(() => {}); } } for (const p of open0) await p.context().close().catch(() => {}); } }));
  await browser.close(); site.close(); console.log(bad ? `${bad} OF ${list.length} FAILED` : `ALL ${list.length} END-TO-END TESTS PASSED`, `in ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(bad ? 1 : 0);
}

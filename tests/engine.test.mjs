/* node tests/engine.test.mjs - FSRS against the reference library, card flow, daily route, v1 conversion */
import fs from 'node:fs'; import assert from 'node:assert/strict'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), A = f => import(pathToFileURL(path.join(ROOT, 'app', f)));
const dates = await A('dates.js'); dates.setToday('2026-12-23');
const plan_ = await A('plan.js'), F = await A('fsrs.js'), store = await A('store.js'), content = await A('content.js'), cards = await A('cards.js'), route = await A('route.js'), util = await A('util.js');
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f + '.json'), 'utf8'));
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 6).join('\n    ')); process.exitCode = 1; } };
content.init(J('story'), J('cards'));

const ref = process.env.TS_FSRS && await import(pathToFileURL(process.env.TS_FSRS));
if (ref) ok('FSRS matches ts-fsrs over 4000 random histories', () => {
  const alg = new ref.FSRSAlgorithm({ enable_fuzz: false, request_retention: 0.9, maximum_interval: 365 }), r = util.rng('fsrs'); let worst = 0;
  for (let k = 0; k < 4000; k++) { let a = null, b = null; for (let i = 0; i < 8; i++) { const g = 1 + Math.floor(r() * 4), t = i ? Math.floor(r() * 40) : 0; a = F.next(a, g, t); b = alg.next_state(b, t, g); const e = Math.abs(a.s - b.stability) / Math.max(1, b.stability) + Math.abs(a.d - b.difficulty); worst = Math.max(worst, e); assert.ok(e < 1e-3, `step ${i} g${g} t${t}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`); assert.equal(F.interval(a.s), alg.next_interval(b.stability, 0)); } }
  console.log('  largest relative difference', worst.toExponential(2));
}); else console.log('  (TS_FSRS not set: reference comparison skipped)');
ok('recall is 90% at t = s', () => assert.ok(Math.abs(F.recall(12, 12) - 0.9) < 1e-9));
ok('fuzz is stable and small', () => { assert.equal(F.fuzz(20, 'a'), F.fuzz(20, 'a')); for (let i = 0; i < 200; i++) assert.ok(Math.abs(F.fuzz(20, i) - 20) <= 3); assert.equal(F.fuzz(1, 'x'), 1); });

ok('all 1036 cards load, each phrase is located in its example', () => { assert.equal(content.C.cards.size, 1036); for (const c of content.C.cards.values()) { assert.ok(c.spans.length, c.id); for (const [a, b] of c.spans) assert.ok(b > a && b <= c.ex.length, c.id); assert.ok(c.exzh && c.zh, c.id); } });
ok('a new card is learned, forgotten, relearned', () => {
  const id = 'topic:0'; assert.equal(cards.mode(id), 'new'); const p = cards.preview(id); assert.ok(p[1] <= p[2] && p[2] <= p[3], p.join());
  cards.grade(id, 3); assert.ok(store.S.cards[id].due > '2026-12-23'); assert.equal(cards.mode(id), 'gap');
  dates.setToday(store.S.cards[id].due); assert.ok(cards.due().includes(id)); cards.grade(id, 1); assert.equal(store.S.cards[id].due, dates.today()); assert.equal(store.S.cards[id].laps, 1); assert.ok(cards.due().includes(id));
  cards.grade(id, 3); assert.ok(!cards.due().includes(id)); dates.setToday('2026-12-23');
});
ok('intervals grow with successful reviews', () => { const id = 'topic:1'; let last = 0; for (let i = 0; i < 6; i++) { cards.grade(id, 3); const iv = dates.diffDays(dates.today(), store.S.cards[id].due); assert.ok(iv >= last || iv > 340, `${iv} < ${last}`); last = iv; dates.setToday(store.S.cards[id].due); } assert.ok(last > 60, 'after six reviews: ' + last); dates.setToday('2026-12-23'); });
ok('new phrases stop when the backlog is full', () => { assert.equal(cards.freshCount(0), 9); assert.equal(cards.freshCount(45), 4); assert.equal(cards.freshCount(60), 0); });
ok('phrases of a text wait until you have done it, then they come before the decks', () => { const x = content.phrasesOf('lb1a'); assert.ok(x.length >= 6, x.length); assert.ok(!cards.fresh(400).some(id => x.includes(id))); store.S.readDone.lb1a = { at: '2026-12-22', ok: 5, of: 8 }; assert.deepEqual(cards.fresh(5), x.slice(0, 5)); delete store.S.readDone.lb1a; });
ok('new cards: decks take turns, no C1 cards at B2, no duplicates', () => { const f = cards.fresh(40); assert.equal(new Set(f).size, 40); assert.ok(f.every(id => content.card(id).lv !== 'C1')); assert.ok(new Set(f.map(id => id.split(':')[0])).size >= 4); });

/* what the screens do when a stop is finished */
const act = (s, extra) => { const d = dates.today(), p = route.plan(); if (['read', 'lis', 'cloze'].includes(s.kind)) store.S.readDone[p[s.kind]] = { at: d, ok: 5, of: 8 }; if (s.kind === 'write') store.S.text = p.write === 1 ? { pid: 'w', lv: p.lv, at: d } : null; if (s.kind === 'mock') store.S.mocks.push({ mid: p.mock, date: d }); return route.complete(s.id, extra); };
const total = l => l.reduce((a, s) => a + s.mins, 0);
/* a month of study */
store.reset(); dates.setToday('2027-02-01');
ok('a full week follows the rhythm and moves the drama on', () => {
  const seen = [], line = []; for (let i = 0; i < 7; i++) {
    const st = route.stops(), mins = total(st), road = st.filter(s => s.part === 1); seen.push(route.plan().type); line.push(st.map(s => ['read', 'lis', 'article', 'cloze'].includes(s.id) && i < 5 ? 'text' : s.id).join(' ')); assert.ok(mins >= 28 && mins <= 32, `${dates.today()} ${mins} min`);
    if (i < 5) { assert.ok(total(road) >= 18 && total(road) <= 24, `${dates.today()} on the way ${total(road)}`); assert.deepEqual(st.map(s => s.part), [...road.map(() => 1), ...st.filter(s => s.part === 2).map(() => 2)]); } else assert.ok(st.every(s => s.part === 0));
    st.forEach((s, k) => { const r = act(s); assert.equal(r.finished, k === st.length - 1); assert.equal(r.road, i < 5 && k === road.length - 1, `${dates.today()} ${s.id}`); }); dates.setToday(dates.addDays(dates.today(), 1)); }
  assert.deepEqual(line, ['recall listen study mix write', 'recall text mix shadow say', 'recall grammar again mix speak', 'recall listen study mix write', 'recall text mix shadow say', 'recall read dict again mix', 'recall real retell again mix']);
  assert.deepEqual(seen, ['new', 'second', 'grammar', 'new', 'second', 'task', 'real']); assert.equal(store.S.story.ep, 3); assert.equal(store.S.story.stage, 0); assert.equal(store.streak().n, 7); assert.equal(store.S.freezes, 1);
});
ok('two weeks bring one exam text, one listening paper, one article and one whole cloze', () => { const got = route.ahead(28).filter(x => x.type === 'second').map(x => x.names[1]); assert.equal(got.length, 8); for (const k of [0, 4]) assert.deepEqual(got.slice(k, k + 4).sort(), ['完形', '听力题', '读文章', '阅读'].sort(), got.join()); });
ok('a missed day is covered by a freeze, two are not', () => { store.S.lastSeen = '2027-02-08'; dates.setToday('2027-02-09'); assert.deepEqual(store.coverMissedDays(), ['2027-02-08']); assert.equal(store.streak().n, 8); dates.setToday('2027-02-11'); store.coverMissedDays(); assert.equal(store.streak().n, 0); });
ok('skipping Monday does not skip an episode', () => { dates.setToday('2027-02-16'); assert.equal(route.plan().type, 'new'); assert.equal(route.plan().ep, 3); });
ok('short and ears-only days count and still move the drama', () => {
  dates.setToday('2027-02-18'); route.setMode('ears'); assert.deepEqual(route.stops().map(s => s.id), ['ears', 'arrive', 'write']); route.complete('ears'); assert.equal(route.complete('arrive').road, true); assert.equal(store.S.story.stage, 1); assert.equal(route.complete('write').finished, true);
  dates.setToday('2027-02-19'); route.setMode('five'); assert.equal(route.complete('recall').finished, true); assert.equal(store.S.days['2027-02-19'].short, 'five'); assert.equal(store.S.story.stage, 1);
});
ok('light weeks, checkpoint week, exam day', () => { dates.setToday('2027-01-12'); assert.deepEqual(route.stops().map(s => s.id), ['again', 'real', 'mix']); delete store.S.days['2027-01-12']; store.S.cards['topic:0'] = { s: 2, d: 5, due: '2027-01-12', last: '2027-01-10', reps: 1, laps: 0, add: '2027-01-10' }; assert.deepEqual(route.stops().map(s => s.id), ['recall', 'again', 'real', 'mix']); assert.equal(route.plan().fresh, 0); assert.ok(total(route.stops()) >= 23 && total(route.stops()) <= 32); dates.setToday('2027-03-24'); assert.equal(route.stops().pop().id, 'mock'); dates.setToday('2027-07-29'); assert.deepEqual(route.stops().map(s => s.id), ['exam']); assert.equal(route.level('2027-07-30'), 'C1'); });
ok('widget forecast covers 14 days', () => { dates.setToday('2027-02-22'); const a = route.ahead(14); assert.equal(a.length, 14); assert.ok(a.every(x => x.names.length && x.mins >= 0)); });
ok('every day of the year has a route', () => { store.reset(); for (let d = '2026-12-23'; d <= '2027-12-31'; d = dates.addDays(d, 1)) { dates.setToday(d); const s = route.stops(); assert.ok(s.length, d); assert.ok(s.every(x => x.name && (x.desc || x.en || x.kind === 'grammar')), d + JSON.stringify(s)); } });

/* the drama moves on whatever kind of day you choose */
const ears = await A('ears.js');
const live = (from, n, mode, each = () => {}) => { store.reset(); const out = []; for (let i = 0; i < n; i++) { const d = dates.addDays(from, i); dates.setToday(d); if (mode !== 'full') route.setMode(typeof mode === 'function' ? mode(i) : mode); each(d, i); const st = route.stops(); out.push({ d, type: route.plan().type, st }); st.forEach(s => route.complete(s.id)); } return out; };
const story = () => [store.S.story.ep, store.S.story.stage];
ok('the first day starts the drama, whatever the weekday', () => { for (let i = 0; i < 7; i++) { const d = dates.addDays('2027-02-01', i); store.reset(); dates.setToday(d); assert.equal(route.plan().type, 'new', d); assert.equal(route.plan().ep, 1); } store.reset(); dates.setToday('2027-01-13'); assert.deepEqual([route.plan().type, route.plan().hear], ['light', 'listen']); store.reset(); dates.setToday('2026-12-24'); assert.equal(route.plan().type, 'new', 'no Christmas break any more'); });
ok('ten-minute days: listen, then the script, then shadowing; never an unheard episode "again"', () => {
  const log = live('2027-02-01', 28, 'ten'), names = log.map(x => x.st.filter(s => s.id !== 'recall').map(s => s.name).join()); const got = new Set();
  log.forEach((x, i) => { const n = +(names[i].match(/\d+/) || [0])[0]; if (/重听/.test(names[i])) assert.ok(got.has(n), x.d + ' ' + names[i]); if (/听第/.test(names[i])) got.add(n); assert.ok(x.st.length <= 2); });
  assert.deepEqual(names.slice(0, 5), ['听第 1 集', '精听', '重听第 1 集', '听第 2 集', '精听']); assert.ok(story()[0] >= 6, 'after four weeks: episode ' + story());
});
ok('ears-only every day moves two episodes a week', () => { const log = live('2027-02-01', 14, 'ears'); assert.deepEqual(log.slice(0, 7).map(x => x.type), ['new', 'second', 'grammar', 'new', 'second', 'task', 'real']); assert.deepEqual(story(), [5, 0]); });
ok('an episode heard once is finished by an ears-only grammar day', () => { live('2027-02-01', 3, i => i === 1 ? 'five' : 'ears'); assert.deepEqual(story(), [2, 0]); assert.equal(route.dayType('2027-02-04'), 'new'); });
ok('review-only days leave the drama where it is', () => { live('2027-02-01', 7, 'five'); assert.deepEqual(story(), [1, 0]); });
ok('light weeks move slowly and never play one episode more than twice', () => { const n = {}; live('2026-12-24', 14, 'full', () => { const e = route.plan().ep; n[e] = (n[e] || 0) + 1; }); assert.ok(Object.keys(n).length >= 4, JSON.stringify(n)); store.reset(); const m = {}; live('2027-01-11', 14, 'full', () => { const e = route.plan().ep; m[e] = (m[e] || 0) + 1; }); assert.ok(Object.values(m).every(x => x <= 4), JSON.stringify(m)); });
ok('the forecast on the widget is what really happens', () => { for (const [from, mode] of [['2026-12-23', 'full'], ['2027-01-20', 'full'], ['2027-02-01', 'ten'], ['2027-02-03', 'full'], ['2027-03-10', 'ears'], ['2027-07-20', 'full']]) {
  store.reset(); dates.setToday(from); if (mode !== 'full') route.setMode(mode); const show = x => `${x.type}${x.ep} ${x.names.join('、')} ${x.mins}`, said = route.ahead(14).map(show), real = []; for (let i = 0; i < 14; i++) { dates.setToday(dates.addDays(from, i)); const p = route.plan(), st = route.stops(); real.push(show({ type: p.type, ep: p.ep, names: st.map(s => s.name), mins: total(st) })); st.forEach(s => act(s)); } assert.deepEqual(real, said, from + ' ' + mode); } });
ok('ears-only lesson: real length, right kind, nothing repeated', () => {
  store.reset(); const mins = []; for (let i = 0, d = '2027-02-01'; i < 42; i++, d = dates.addDays(d, 1)) {
    dates.setToday(d); route.setMode('ears'); const s = ears.script(), p = route.plan(); mins.push(s.dur / 60); assert.equal(s.kind, { new: 'new', second: 'second', grammar: 'mixed', task: 'mixed', real: 'mixed' }[p.type], d); assert.ok(s.dur / 60 < 19.5, d + ' ' + s.dur / 60); assert.equal(route.earsMinutes(), Math.round(s.dur / 60)); assert.equal(new Set([s.ep, ...s.old]).size, 1 + s.old.length); assert.equal(new Set([...s.asked, ...s.fresh]).size, s.asked.length + s.fresh.length);
    s.asked.forEach((id, k) => cards.grade(id, k % 8 ? 3 : 1)); s.fresh.forEach(id => store.S.cards[id] || cards.grade(id, 3)); route.stops().forEach(x => route.complete(x.id)); [s.ep, ...s.old].forEach(m => { store.S.story.done[m].r = d; }); }
  assert.ok(mins[0] > 9, 'first day ' + mins[0]); assert.ok(mins.slice(10).every(x => x > 14), 'from the second week: ' + mins.slice(10).map(x => x.toFixed(1)).join(' '));
});

ok('version 1 data converts without losing anything', () => {
  dates.setToday('2026-12-23');
  const v1 = { v: 1, created: '2026-12-05', lastSeen: '2026-12-22', freezes: 1, settings: { route: 'c1', exams: [{ id: 'b2', name: 'B2 First', level: 'B2', date: '2027-07-29', on: true, note: 'x' }], light: [], newPerDay: 12, remind: { on: true, time: '21:15' }, commute: '07:55', voice: '', rate: 0.95, haptics: false, autoSpeak: false, guardianKey: 'k', uiHints: {}, widget: { linked: true, at: 5 } },
    days: { '2026-12-20': { t: { words: { at: 1 } }, sec: 1300, words: 9, listen: 500, done: true }, '2026-12-21': { t: {}, sec: 0, words: 0, frozen: true }, '2026-12-22': { t: { words: {} }, sec: 1200, words: 12, done: true } },
    srs: { 'topic:3': { ivl: 12, ease: 2.5, reps: 4, lapses: 1, added: '2026-12-07', due: '2026-12-25', last: '2026-12-13' }, 'b2x:7': { ivl: 1, ease: 2.36, reps: 1, lapses: 0, added: '2026-12-22', due: '2026-12-23', last: '2026-12-22' }, 'my:abc': { ivl: 0, ease: 2.3, reps: 0, lapses: 0, added: '2026-12-22', due: '2026-12-22', last: '2026-12-22' } },
    myWords: [{ id: 'abc', w: 'commute', zh: '通勤', ex: 'I commute by train.', pos: 'v.', at: '2026-12-22' }], mistakes: { 'kwt:3': { n: 1, ok: 0, at: '2026-12-20' }, 'g:g01:2': { n: 2, ok: 0, at: '2026-12-21' } }, seen: { 'kwt:3': 1 }, essays: [{ id: 'e1', text: 'hi' }], drafts: { x: 'y' }, mocks: [{ id: 'm' }], placement: [{ at: '2026-12-05', score: 20 }], readDone: { r01: 1 },
    pod: { pos: { a: 10 }, done: { b: '2026-12-10' }, last: null, subs: [{ id: 'it1' }], speed: 1.1, heard: { b: 200 } }, stats: { ans: 10, ok: 6, sk: { uoe: { a: 10, o: 6 } } }, xp: 120 };
  store.replaceState(v1); const s = store.S; assert.equal(s.v, 2); assert.equal(store.streak().n, 3); assert.equal(s.freezes, 1);
  assert.equal(s.cards['topic:3'].s, 12); assert.equal(s.cards['topic:3'].due, '2026-12-25'); assert.equal(s.cards['topic:3'].laps, 1); assert.ok(s.cards['topic:3'].d >= 1 && s.cards['topic:3'].d <= 10);
  assert.equal(s.mine[0].term, 'commute'); assert.ok(content.card('my:abc')); assert.ok(s.cards['q:kwt:3'] && s.cards['q:g:g01:2']); assert.equal(s.essays.length, 1); assert.equal(s.mocks.length, 1); assert.equal(s.placement.length, 1); assert.equal(s.pod.subs.length, 1); assert.equal(s.pod.done.b, '2026-12-10');
  assert.equal(s.settings.route, 'c1'); assert.equal(s.settings.remind.time, '21:15'); assert.equal(s.settings.load, 'more'); assert.equal(s.settings.speed, 1.1); assert.equal(s.settings.haptics, false); assert.equal(s.settings.widget.linked, true); assert.equal(s.settings.guardianKey, 'k'); assert.equal(s.skill.uoe.a, 10); assert.equal(s.days['2026-12-20'].sec, 1300); assert.ok(route.stops().length);
});
/* from the 20-minute plan to the 30-minute plan */
ok('the first start of 2.1 ends the Christmas break and draws a new line, but keeps what you did today', () => {
  const old = (plan, stops = {}, done) => ({ v: 2, created: '2026-12-05', lastSeen: '2026-12-28', settings: { exams: store.S.settings.exams, light: [{ from: '2026-12-24', to: '2027-01-01', label: '圣诞' }, { from: '2027-01-11', to: '2027-01-24', label: '期末周（1 月）' }], load: 'std', hints: { v2: '2026-12-23' } }, days: { '2026-12-28': { sec: 300, strands: {}, plan, stops, ...(done ? { done } : {}) } }, cards: {}, story: { ep: 2, stage: 1, done: { 1: { a: '2026-12-23' } } }, readDone: {}, essays: [], drafts: {}, seen: {}, mine: [], fixes: [], skill: {}, freezes: 1 });
  dates.setToday('2026-12-28'); store.replaceState(old({ type: 'light', ep: 2, mode: 'full', hear: 'again' })); assert.deepEqual(store.S.settings.light.map(x => x.to), ['2026-12-27', '2027-01-24']); assert.equal(route.plan().type, 'second'); assert.ok(total(route.stops()) >= 28); assert.equal(store.S.plan30, '2026-12-28'); assert.equal(store.S.pace.q, 40);
  store.replaceState(old({ type: 'task', task: 'writing', ep: 2, mode: 'full' }, { recall: { at: 1 }, task: { at: 2 } })); assert.ok(store.S.days['2026-12-28'].stops.write && !store.S.days['2026-12-28'].stops.task);
  store.replaceState(old({ type: 'light', ep: 2, mode: 'full' }, { recall: { at: 1 }, again: { at: 2 } }, true)); assert.deepEqual(route.stops().map(s => [s.id, s.done]), [['recall', true], ['again', true]]); assert.equal(store.streak().done, true);
  const own = old({ type: 'light', ep: 2, mode: 'full' }); own.settings.light[0] = { from: '2026-12-20', to: '2027-01-06', label: '我的假期' }; store.replaceState(own); assert.equal(store.S.settings.light[0].to, '2027-01-06', 'a break you set yourself stays'); assert.equal(route.plan().type, 'light');
});
ok('one text a week, in two sittings', () => {
  store.reset(); const got = []; for (let d = '2027-02-01'; d < '2027-03-15'; d = dates.addDays(d, 1)) { dates.setToday(d); if (d === '2027-02-08') continue; const st = route.stops(), w = st.find(s => s.kind === 'write'); if (w) { assert.equal(route.plan().type, 'new'); got.push([dates.weekday(d), route.plan().write]); } st.forEach(s => act(s)); }
  assert.deepEqual(got.slice(0, 2), [[1, 1], [4, 2]]); assert.ok(got.length >= 10, got.length); assert.ok(got.every((x, i) => x[1] === i % 2 + 1), 'first and second sitting take turns, also after a missed Monday: ' + JSON.stringify(got)); store.S.text = { pid: 'w', lv: 'B2', at: '2027-07-22' }; dates.setToday('2027-08-05'); delete store.S.days['2027-08-05']; assert.equal(route.plan().write, 1, 'a B2 draft is not finished once you study for C1');
});
ok('the part on the way is enough for the day; the rest can be left out', () => {
  store.reset(); dates.setToday('2027-02-02'); store.S.lastSeen = '2027-02-02'; let r; for (const s of route.stops().filter(x => x.part === 1)) r = act(s); assert.equal(r.road, true); assert.equal(store.S.days['2027-02-02'].done, undefined); assert.equal(store.streak().n, 0);
  dates.setToday('2027-02-03'); assert.deepEqual(store.coverMissedDays(), []); assert.equal(store.S.days['2027-02-02'].short, 'road'); assert.equal(store.streak().n, 1);
  route.stops().filter(x => x.part === 1).forEach(s => act(s)); assert.equal(route.enough(), true); assert.equal(store.streak().done, true); assert.equal(route.stops().length, 4); route.setMode('full'); assert.equal(route.stops().filter(s => !s.done).length, 1); act(route.stops().find(s => !s.done)); assert.equal(store.S.days['2027-02-03'].short, undefined);
});
ok('shorter versions of a day are really shorter', () => { for (const d of ['2027-02-01', '2027-02-02', '2027-02-03']) { store.reset(); dates.setToday(d); for (let i = 0; i < 20; i++) store.S.cards['topic:' + i] = { s: 2, d: 5, due: d, last: '2027-01-30', reps: 1, laps: 0, add: '2027-01-30' }; const m = ['full', 'road', 'ten', 'five'].map(route.length); assert.ok(m[0] > m[1] && m[1] > m[2] && m[2] > m[3] && m[2] <= 13 && m[1] >= 17 && m[1] <= 24, d + ' ' + m); } });
ok('the line follows how fast you really are', () => {
  store.reset(); dates.setToday('2027-02-03'); const n = route.plan().n; for (let i = 0; i < 40; i++) store.pace('q', 80 * 10, 10); assert.ok(store.S.pace.q > 75 && store.S.pace.q <= 80, store.S.pace.q); delete store.S.days['2027-02-03']; assert.ok(route.plan().n < n, `${route.plan().n} < ${n}`); assert.ok(total(route.stops()) <= 33); store.pace('q', 5, 2); store.pace('q', 0, 10); assert.ok(store.S.pace.q > 75, 'too few answers say nothing');
});
ok('a whole year: about 30 minutes every day, new exam texts until the exam', () => {
  store.reset(); const mins = [], again = {}, kinds = {}; for (let d = '2026-12-28'; d <= '2027-12-31'; d = dates.addDays(d, 1)) {
    dates.setToday(d); const p = route.plan(), st = route.stops(), m = total(st); if (p.type !== 'exam') mins.push(m); if (!['exam', 'mock', 'check'].includes(p.type)) assert.ok(m >= 20 && m <= 33, `${d} ${p.type} ${m} min`); else assert.ok(m <= 50, d);
    for (const s of st) { const id = p[s.kind]; if (['read', 'lis', 'cloze'].includes(s.kind)) { kinds[s.kind] = (kinds[s.kind] || 0) + 1; if (store.S.readDone[id]) again[s.kind + p.lv] = (again[s.kind + p.lv] || 0) + 1; }
      if (s.kind === 'recall') { cards.due().slice(0, p.waiting).forEach(id => cards.grade(id, 3)); cards.fresh(p.fresh, { level: p.lv, phase: route.phase().id }).forEach(id => cards.grade(id, 3)); } if (s.kind === 'study') content.episodeCards(p.ep).forEach(id => store.S.cards[id] || cards.grade(id, 3)); act(s); } }
  const avg = mins.reduce((a, b) => a + b, 0) / mins.length; assert.ok(avg > 29 && avg < 32, 'average ' + avg.toFixed(1)); assert.ok(!again.lisB2 && !again.lisC1 && !again.readC1 && (again.readB2 || 0) <= 5 && (again.clozeB2 || 0) <= 2, JSON.stringify(again)); assert.ok(kinds.lis >= 20 && kinds.read >= 35 && kinds.cloze >= 18, JSON.stringify(kinds)); assert.equal(store.S.story.ep, 33); assert.ok(Object.keys(store.S.cards).length > 1000);
});
ok('the texts of the plan exist, at the right level, with every question answered by the recording', () => {
  const P = plan_, L = J('listening'), R = J('reading'), T = J('tests'), all = [...R.passages, ...R.tasks]; for (const lv of ['B2', 'C1']) { assert.deepEqual([...P.LIS[lv]].sort(), L.papers.filter(x => x.lv === lv).map(x => x.id).sort()); for (const id of P.READ[lv]) assert.equal((all.find(x => x.id === id) || {}).lv, lv, id); for (const id of P.MOCKS[lv]) assert.ok(T.mocks.find(x => x.id === id), id); }
  const want = { 'B2:1': 8, 'B2:2': 10, 'B2:3': 5, 'B2:4': 7, 'C1:1': 6, 'C1:2': 8, 'C1:3': 6, 'C1:4': 10 }, size = id => content.C.sizes['l-' + id] / 120;
  for (const x of L.papers) { const q = x.parts.flatMap(p => p.q); assert.equal(q.length, want[`${x.lv}:${x.part}`], x.id); const min = route.paperMinutes(x.id); assert.ok(min >= 7 && min <= 14, x.id + ' ' + min);
    for (const p of x.parts) { for (const c of [p.a, p.c].filter(Boolean)) assert.ok(c[0] >= 0 && c[0] + c[1] <= size(x.id) + 1, x.id); let last = -1; for (const [, l] of p.lines) for (const [t, f, n] of l) { assert.ok(t && f > last && n > 0 && f + n <= size(x.id) + 1, `${x.id} ${t}`); last = f; } for (const z of p.q) { const l = p.lines[z.s[0]][1]; assert.ok(l[z.s[1]] && l[z.s[2]], x.id); if (x.kind === 'gap') { const said = l.slice(z.s[1], z.s[2] + 1).map(y => y[0]).join(' ').toLowerCase().replace(/[’‘]/g, "'"); assert.ok(z.a.some(a => said.includes(a.toLowerCase().replace(/[’‘]/g, "'"))), `${x.id}: ${z.a[0]} in "${said}"`); } else assert.ok((z.o || x['opts' + (z.task || '')])[z.a], x.id); } } }
});
ok('answers: contractions, quotes, case', () => { assert.ok(util.accepts('Haven’t seen', ["have not seen"])); assert.ok(util.accepts(' didn\'t  used to.', ['did not used to'])); assert.ok(!util.accepts('has seen', ['have seen'])); });
ok('shadowing alignment marks the missed word', () => { const a = util.align("I couldn't make out what she was saying.", 'I could not make what she was saying'); assert.deepEqual(a.words.filter(w => !w.ok).map(w => w.w), ['out']); assert.ok(a.score > 0.8); assert.equal(util.align('Tickets, please.', 'tickets please').score, 1); assert.equal(util.align('one two three', '').score, 0); });
console.log(process.exitCode ? 'SOME TESTS FAILED' : `ALL ${n} ENGINE TESTS PASSED`);

/* ---------- mixed practice and the ears-only lesson ---------- */
{
  const mix = await A('mix.js'), ears = await A('ears.js'), PLAN = await A('plan.js'); Object.assign(mix.B, { uoe: J('uoe'), grammar: J('grammar'), tests: J('tests') }); let m = 0;
  const ok2 = (name, f) => { const b = process.exitCode; ok(name, f); if (process.exitCode === b) m++; };
  store.reset(); dates.setToday('2027-02-10');
  ok2('every question in every bank can be shown and answered', () => {
    const keys = [...['mcc', 'oc', 'wf', 'kwt'].flatMap(k => mix.B.uoe[k].map((_, i) => `${k}:${i}`)), ...mix.B.grammar.flatMap(g => g.ex.map((_, i) => `g:${g.id}:${i}`)), ...mix.B.tests.placement.map((_, i) => `pl:${i}`)];
    for (const k of keys) { const q = mix.question(k); assert.ok(q && q.stem && q.skill, k); if (q.type === 'pick') { assert.ok(q.opts[q.ans] != null, k); assert.equal(new Set(q.opts).size, q.opts.length, k); assert.ok(mix.right(q, q.ans)); } else { assert.ok(q.stem.includes('___'), k); assert.ok(mix.right(q, q.ans[0]), k); } } assert.ok(keys.length >= 500, keys.length);
  });
  ok2('whole texts: every gap becomes a sensible single sentence, and Friday texts exist', () => {
    const plan_ = PLAN.CLOZE, all = mix.B.uoe.texts; assert.equal(all.length, 21); for (const lv of ['B2', 'C1']) assert.deepEqual([...plan_[lv]].sort(), all.filter(t => t.lv === lv).map(t => t.id).sort());
    for (const t of all) t.gaps.forEach((g, i) => { const q = mix.question(`t:${t.id}:${i}`); assert.ok(q, t.id + i); assert.equal((q.stem.match(/___/g) || []).length, 1, t.id + i + ' ' + q.stem); assert.ok(!/\[\d\]/.test(q.stem) && q.stem.split(/\s+/).length > 3, q.stem); assert.ok(/^[“"A-Z0-9_]/.test(q.stem) && /[.?!][”"]?$/.test(q.stem), t.id + i + ' ' + q.stem); assert.ok(q.note, t.id); if (q.type === 'pick') assert.equal(q.opts[q.ans], g[0][g[1]]); });
  });
  ok2('whole texts come every other week, always the next unread one at the right level', () => {
    store.reset(); let n = 0; const seen = []; for (let d = '2027-01-25'; d < '2027-07-29'; d = dates.addDays(d, 1)) { dates.setToday(d); const l = route.stops(), s = l.find(x => x.kind === 'cloze'); l.filter(x => x !== s).forEach(x => act(x)); if (!s) continue; assert.ok([2, 5].includes(dates.weekday(d)), d); const id = store.S.days[d].plan.cloze; assert.ok(!seen.includes(id), id); seen.push(id); assert.ok(s.link === undefined || s.link); assert.equal(route.link(s, store.S.days[d].plan), `/cloze/${id}?stop=cloze`); act(s); n++; } assert.ok(n >= 9 && n <= 12, 'B2 texts used: ' + n); let c1; for (let d = '2027-08-02'; !c1; d = dates.addDays(d, 1)) { dates.setToday(d); c1 = route.plan().cloze; route.stops().forEach(s => act(s)); } assert.ok(PLAN.CLOZE.C1.includes(c1)); store.reset(); dates.setToday('2027-02-10');
  });
  ok2('reading tasks: answers point at existing options, one spare sentence', () => { for (const t of J('reading').tasks) { assert.ok(t.t && t.why.length === t.ans.length, t.id); if (t.kind === 'gapped') { assert.equal(t.opts.length, t.ans.length + 1); assert.equal(new Set(t.ans).size, t.ans.length); } else { assert.equal(t.qs.length, t.ans.length); t.ans.forEach(a => assert.ok(t.texts[a])); assert.equal(new Set(t.ans).size, 4, t.id + ' uses every text'); } } });
  ok2('a mix has six different questions of at least four kinds, never two of a kind in a row', () => {
    for (let d = 0; d < 60; d++) { const day = dates.addDays('2027-02-10', d); dates.setToday(day); const k = mix.pick(6, { lv: route.level(day), now: route.grammarId(day), taught: route.taught(day) }); assert.equal(new Set(k).size, 6, day); const kind = x => x.startsWith('g:') ? x.split(':').slice(0, 2).join(':') : x.split(':')[0]; assert.ok(new Set(k.map(kind)).size >= 4, day + k); for (let i = 1; i < 6; i++) assert.notEqual(kind(k[i]), kind(k[i - 1]), day + k); k.forEach(x => mix.answer(mix.question(x), Math.random() > 0.3)); }
  });
  ok2('a wrong answer comes back and leaves once it is solid', () => { store.reset(); dates.setToday('2027-02-10'); const q = mix.question('kwt:3'); mix.answer(q, false); assert.deepEqual(mix.dueQuestions('2027-02-11'), ['kwt:3']); let n = 0; while (store.S.cards['q:kwt:3'] && n < 12) { dates.setToday(store.S.cards['q:kwt:3'].due); assert.ok(mix.dueQuestions().includes('kwt:3')); mix.answer(q, true); n++; } assert.ok(n >= 3 && n <= 9, 'reviews until solid: ' + n); });
  ok2('the ears-only lesson has every part and a sensible length', () => {
    store.reset(); dates.setToday('2027-02-22'); for (let i = 0; i < 20; i++) cards.grade('topic:' + i, 3); dates.setToday('2027-03-01'); store.S.story.ep = 5; for (let e = 1; e < 5; e++) store.S.story.done[e] = { a: '2027-02-0' + e, b: '2027-02-0' + (e + 1) };
    const s = ears.script({ minutes: 18 }); const kinds = [...new Set(s.parts.map(p => p.part).filter(Boolean))]; for (const k of ['recall', 'listen', 'phrases', 'shadow', 'again', 'end']) assert.ok(kinds.includes(k), k); assert.ok(s.asked.length >= 8, s.asked.length); assert.equal(s.fresh.length, 8); assert.ok(s.parts.every(p => p.gap > 0 || (p.clip && p.clip[2] > 0 && p.clip[1] >= 0)));
  });
  ok2('shadowing picks 8 to 12 speakable lines in every episode', () => { for (const e of content.C.story) { const l = ears.shadowLines(e, 10); assert.ok(l.length >= 8, e.id + ' ' + l.length); assert.ok(l.every((x, i) => !i || x > l[i - 1])); } });
  console.log(process.exitCode ? 'SOME TESTS FAILED' : `+ ${m} PRACTICE TESTS PASSED`);
}

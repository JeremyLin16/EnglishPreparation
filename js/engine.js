'use strict';
/* ============ plan engine: what to do today ============ */
const TASK_META = {
  words: { t: '单词', ic: 'cards', c: 'indigo', m: 5 },
  listen: { t: '听力', ic: 'headphones', c: 'purple', m: 8 },
  kwt: { t: '句型转换', ic: 'swap', c: 'blue', m: 6, sub: 'Use of English Part 4 · 5 题' },
  wf: { t: '构词', ic: 'textformat', c: 'blue', m: 5, sub: 'Use of English Part 3 · 6 题' },
  mcc: { t: '多选完形', ic: 'list', c: 'blue', m: 5, sub: 'Use of English Part 1 · 6 题' },
  oc: { t: '开放完形', ic: 'brackets', c: 'blue', m: 5, sub: 'Use of English Part 2 · 6 题' },
  grammar: { t: '语法', ic: 'puzzle', c: 'teal', m: 8 },
  greview: { t: '语法回顾', ic: 'refresh', c: 'teal', m: 5 },
  dictation: { t: '听写', ic: 'waveform', c: 'orange', m: 5, sub: '4 句 · 听一句写一句' },
  reading: { t: '阅读', ic: 'book', c: 'green', m: 8 },
  speaking: { t: '口语', ic: 'mic', c: 'red', m: 6 },
  writing: { t: '写作', ic: 'pencil', c: 'orange', m: 8 },
  mistakes: { t: '错题本', ic: 'target', c: 'pink', m: 6 },
  placement: { t: '水平测试', ic: 'gauge', c: 'green', m: 15, sub: '30 题 · 估算你现在的 CEFR 等级' },
  mock: { t: '迷你模考', ic: 'seal', c: 'indigo', m: 40, sub: 'Reading & Use of English · 限时 45 分钟' },
  mocklog: { t: '记录成绩 · 选路线', ic: 'chart', c: 'gray', m: 3, sub: '根据测评结果决定先 B2 还是直接 C1' },
  exam: { t: '考试日', ic: 'trophy', c: 'orange', m: 0, sub: '带好证件，提前 30 分钟到场。你准备好了！' },
};
const SPEAK_PART_NAMES = { 1: '问答 Interview · 4 个问题', 2: '图片比较 Long turn · 1 分钟', 3: '合作讨论 Collaborative · 2 分钟', 4: '延伸讨论 Discussion · 3 个问题' };

const Engine = {
  week(d = today()) { return Math.floor(diffDays(PLAN_START, d) / 7) + 1; },
  weekStart(w) { return addDays(PLAN_START, (w - 1) * 7); },
  phase(d = today()) { return PHASES.find(p => d >= p.from && d <= p.to) || (d < PHASES[0].from ? PHASES[0] : PHASES[PHASES.length - 1]); },
  light(d = today()) { return S.settings.light.find(r => r.from && r.to && d >= r.from && d <= r.to) || null; },
  exams() { return S.settings.exams.filter(e => e.on && e.date).sort((a, b) => a.date.localeCompare(b.date)); },
  nextExam(d = today()) { return this.exams().find(e => e.date >= d) || null; },
  examOn(d) { return this.exams().find(e => e.date === d) || null; },
  level(d = today()) {
    const route = S.settings.route, ph = this.phase(d).id;
    if (route === 'b2') return 'B2';
    if (route === 'c1') return ['p0', 'p1', 'cp'].includes(ph) ? 'B2' : 'C1';
    const b2 = S.settings.exams.find(e => e.level === 'B2' && e.on && e.date);
    if (b2) return d > b2.date ? 'C1' : 'B2';
    return ['p3', 'p4', 'p5'].includes(ph) ? 'C1' : 'B2';
  },
  grammarTopic(d = today()) { const id = WEEK_GRAMMAR[this.week(d)]; return id ? GRAMMAR.find(g => g.id === id) || null : null; },
  pastTopics(d = today()) { const w = this.week(d); return Object.entries(WEEK_GRAMMAR).filter(([k]) => +k < w).map(([, id]) => GRAMMAR.find(g => g.id === id)).filter(Boolean); },
  genre(d = today()) { const rot = WRITING_ROTATION[this.level(d)]; return rot[(Math.max(1, this.week(d)) - 1) % rot.length]; },
  speakingPart(d = today()) { const ph = this.phase(d).id; const rot = (ph === 'p0' || ph === 'p1') ? SPEAKING_ROTATION.early : SPEAKING_ROTATION.full; return rot[(Math.max(1, this.week(d)) - 1) % rot.length]; },
  podcastId(d, slot) { const map = PODCAST_SLOTS[this.phase(d).id] || PODCAST_SLOTS.p1; return slot === 'light' ? map.mon : (map[slot] || '6me'); },
  template(d = today()) {
    if (this.examOn(d)) return ['exam'];
    if (this.light(d)) return LIGHT_TEMPLATE;
    const ph = this.phase(d).id, wd = parseD(d).getDay();
    if (ph === 'p0') return ['placement', 'words', 'listen:mon'];
    if (ph === 'cp') return CHECKPOINT_TEMPLATE[wd];
    return DAY_TEMPLATE[wd];
  },
  tasks(d = today()) { return this.template(d).map(k => this.task(d, k)); },
  task(d, k) {
    const [kind, arg] = k.split(':');
    const m = TASK_META[kind] || { t: k, ic: 'star', c: 'gray', m: 5 };
    const t = { id: k, kind, arg, d, title: m.t, sub: m.sub || '', mins: m.m, ic: m.ic, color: m.c };
    const lv = this.level(d);
    switch (kind) {
      case 'words': {
        const p = Words.plan(d);
        t.sub = p.due + p.new ? `${p.due} 个复习 · ${p.new} 个新词` : '今天没有到期的词，点开直接完成';
        t.mins = clamp(Math.round((p.due * 8 + p.new * 22) / 60), 2, 12); break;
      }
      case 'listen': {
        const id = this.podcastId(d, arg), p = PODCASTS.find(x => x.id === id) || PODCASTS[0];
        t.pid = p.id; t.title = '听力'; t.sub = `${p.name} · ${p.len}`; t.mins = p.mins; break;
      }
      case 'grammar': {
        const g = this.grammarTopic(d);
        if (g) { t.title = '语法：' + g.t; t.sub = g.en + ' · 讲解 + 6 题'; t.gid = g.id; }
        else { t.title = '语法复习'; t.sub = '之前学过的语法点 · 混合 6 题'; }
        break;
      }
      case 'greview': { const g = this.grammarTopic(d); t.sub = g ? `本周：${g.t} + 语法错题` : '学过的语法点混合练习'; break; }
      case 'reading': { const r = Reading.pick(d); t.rid = r ? r.id : 'wiki'; t.sub = r ? `${r.t} · ${r.lv}` : 'Wikipedia 今日特色文章 · C1'; break; }
      case 'speaking': {
        if (arg === 'mock') { t.title = '口语模拟'; t.sub = 'Part 1–4 连续练 · 约 12 分钟'; t.mins = 12; t.part = 0; }
        else { t.part = this.speakingPart(d); t.title = `口语 Part ${t.part}`; t.sub = SPEAK_PART_NAMES[t.part]; }
        break;
      }
      case 'writing': {
        const g = this.genre(d); t.genre = g;
        if (arg === 'timed') { t.title = '限时写作'; t.sub = `${lv} essay · 40 分钟 · ${lv === 'B2' ? '140–190' : '220–260'} 词`; t.mins = 40; t.genre = 'essay'; }
        else { t.title = '写作：' + (GENRES[g] ? GENRES[g].name : g); t.sub = `${lv} · 审题 → 提纲 → 写一段`; }
        break;
      }
      case 'mistakes': { const n = Mistakes.list().length; t.sub = n ? `${n} 道错题待复习（抽 8 道）` : '还没有错题 · 做一组综合复习'; break; }
      case 'kwt': case 'wf': case 'mcc': case 'oc': t.sub = t.sub.replace('Use of English', lv === 'C1' ? 'C1 · UoE' : 'B2 · UoE'); break;
    }
    t.done = !!(S.days[d] && S.days[d].t[k]);
    return t;
  },
  complete(taskId, extra = {}) {
    const d = today(), rec = day(d);
    let fresh = false;
    if (!rec.t[taskId]) { rec.t[taskId] = Object.assign({ at: Date.now() }, extra); S.xp += 10 + (extra.perfect ? 5 : 0); fresh = true; }
    const all = this.tasks(d);
    let dayFinished = false, freeze = false;
    if (!rec.done && all.every(x => rec.t[x.id])) {
      rec.done = true; dayFinished = true;
      const s = this.streak();
      if (s.n > 0 && s.n % 7 === 0 && S.freezes < 2) { S.freezes++; freeze = true; }
    }
    save(true);
    return { fresh, dayFinished, freeze };
  },
  isTaskDone(taskId, d = today()) { return !!(S.days[d] && S.days[d].t[taskId]); },
  dayOk(d) { const r = S.days[d]; return !!(r && (r.done || r.frozen)); },
  streak() {
    const t = today(), todayDone = !!(S.days[t] && S.days[t].done);
    let n = 0, d = todayDone ? t : addDays(t, -1);
    while (this.dayOk(d) && n < 4000) { n++; d = addDays(d, -1); }
    return { n, todayDone };
  },
  best() {
    const ks = Object.keys(S.days).filter(k => this.dayOk(k)).sort();
    let best = 0, cur = 0, prev = null;
    for (const k of ks) { cur = prev && diffDays(prev, k) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = k; }
    return best;
  },
  lastDoneDay() { const ks = Object.keys(S.days).filter(k => S.days[k].done).sort(); return ks[ks.length - 1] || null; },
  /* Duolingo-style streak protection: one freeze per 7-day streak (max 2), used automatically for a missed day. */
  processMissedDays() {
    const t = today(); const from = S.lastSeen || t; const used = [];
    for (let x = from; x < t; x = addDays(x, 1)) {
      if (this.dayOk(x)) continue;
      if (S.freezes > 0 && this.dayOk(addDays(x, -1))) { day(x).frozen = true; S.freezes--; used.push(x); }
    }
    S.lastSeen = t; save();
    return used;
  },
  progress(d = today()) {
    const ts = this.tasks(d), rec = S.days[d] || { t: {}, sec: 0, words: 0 };
    const done = ts.filter(x => rec.t[x.id]).length;
    const wp = Words.plan(d), wTarget = Math.max(1, wp.due + wp.new);
    const wordsDone = rec.t.words ? 1 : clamp((rec.words || 0) / wTarget, 0, 1);
    const goal = this.light(d) ? 10 : 20;
    return { done, total: ts.length, rings: [done / Math.max(1, ts.length), ts.some(x => x.kind === 'words') ? wordsDone : done / Math.max(1, ts.length), (rec.sec || 0) / 60 / goal], mins: Math.round((rec.sec || 0) / 60), goal, words: rec.words || 0, wTarget };
  },
};

/* ============ words: spaced repetition (SM-2 style) ============ */
const Words = {
  map: null,
  build() {
    this.map = new Map();
    for (const dk of VOCAB) dk.items.forEach((x, i) => this.map.set(`${dk.id}:${i}`, { id: `${dk.id}:${i}`, deck: dk.id, deckName: dk.name, w: x[0], pos: x[1], zh: x[2], ex: x[3] || '' }));
    for (const m of S.myWords) this.map.set('my:' + m.id, { id: 'my:' + m.id, deck: 'my', deckName: '我的单词', w: m.w, pos: m.pos || '', zh: m.zh || '', ex: m.ex || '' });
  },
  card(id) { if (!this.map) this.build(); return this.map.get(id) || null; },
  unlockedDecks(d = today()) {
    const order = ['p0', 'p1', 'cp', 'p2', 'p3', 'p4', 'p5'], pi = order.indexOf(Engine.phase(d).id), lv = Engine.level(d);
    return VOCAB.filter(dk => dk.from === 'start' || (dk.from === 'p2' && pi >= 3) || (dk.from === 'c1' && (lv === 'C1' || pi >= 4)));
  },
  dueList(d = today()) {
    if (!this.map) this.build();
    return Object.entries(S.srs).filter(([id, r]) => r.due <= d && this.map.has(id)).sort((a, b) => a[1].due.localeCompare(b[1].due) || a[1].ivl - b[1].ivl).map(([id]) => id);
  },
  newList(d = today(), n = 8) {
    if (!this.map) this.build();
    const out = [];
    const mine = S.myWords.map(m => 'my:' + m.id).filter(id => !S.srs[id]);
    while (out.length < n && mine.length) out.push(mine.shift());
    const decks = this.unlockedDecks(d), ptr = decks.map(() => 0);
    let guard = 0;
    while (out.length < n && guard++ < 5000) {
      let progressed = false;
      for (let k = 0; k < decks.length && out.length < n; k++) {
        const items = decks[k].items;
        while (ptr[k] < items.length && S.srs[`${decks[k].id}:${ptr[k]}`]) ptr[k]++;
        if (ptr[k] < items.length) { out.push(`${decks[k].id}:${ptr[k]}`); ptr[k]++; progressed = true; }
      }
      if (!progressed) break;
    }
    return out;
  },
  plan(d = today()) {
    if (d !== today()) { const due = this.dueList(d).length; return { due: Math.min(due, 60), new: Engine.light(d) ? 0 : S.settings.newPerDay }; }
    const rec = day(d);
    if (!rec.wplan) {
      const light = Engine.light(d);
      rec.wplan = { due: Math.min(this.dueList(d).length, 60), new: light ? 0 : Math.min(S.settings.newPerDay, this.newList(d, S.settings.newPerDay).length) };
    }
    return rec.wplan;
  },
  ivlFor(r, q) {
    r = r || { ivl: 0, ease: 2.5, reps: 0 };
    if (q === 0) return 0;
    if (r.reps === 0) return q === 3 ? 4 : 1;
    if (r.reps === 1) return q === 1 ? 2 : q === 2 ? 3 : 6;
    return Math.min(365, Math.max(r.ivl + 1, Math.round(r.ivl * (q === 1 ? 1.2 : q === 2 ? r.ease : r.ease * 1.35))));
  },
  grade(id, q) {
    const d = today();
    const r = S.srs[id] || { ivl: 0, ease: 2.5, reps: 0, lapses: 0, added: d };
    if (q === 0) { if (r.reps > 0) r.lapses++; r.reps = 0; r.ivl = 0; r.ease = Math.max(1.3, r.ease - 0.2); r.due = d; }
    else { r.ivl = this.ivlFor(r, q); r.ease = clamp(r.ease + (q === 1 ? -0.15 : q === 3 ? 0.12 : 0), 1.3, 3); r.reps++; r.due = addDays(d, r.ivl); }
    r.last = d; S.srs[id] = r;
    day(d).words = (day(d).words || 0) + 1;
    save();
  },
  label(n) { return n === 0 ? '<1分' : n < 30 ? `${n}天` : n < 365 ? `${Math.round(n / 30)}个月` : '1年'; },
  stats() {
    const ids = Object.keys(S.srs).filter(id => this.card(id));
    const mature = ids.filter(id => S.srs[id].ivl >= 21).length;
    return { learned: ids.length, mature, due: this.dueList().length, total: this.map ? this.map.size : 0 };
  },
  addMine(w, zh = '', ex = '', pos = '') {
    w = String(w).trim(); if (!w) return null;
    if (S.myWords.some(m => m.w.toLowerCase() === w.toLowerCase())) { toast('已经在「我的单词」里了', 'info'); return null; }
    const m = { id: Date.now().toString(36), w, zh, ex, pos, at: today() };
    S.myWords.push(m); this.build(); save();
    toast(`已加入：${w}`, 'checkC');
    return m;
  },
};

/* ============ mistakes notebook (错题本) ============ */
const Mistakes = {
  add(key) { if (!key || key.startsWith('pl:')) return; const m = S.mistakes[key] || { n: 0, ok: 0 }; m.n++; m.ok = 0; m.at = today(); S.mistakes[key] = m; save(); },
  right(key) { const m = S.mistakes[key]; if (!m) return; m.ok++; if (m.ok >= 2) delete S.mistakes[key]; save(); },
  list() { return Object.entries(S.mistakes).filter(([k]) => Items.get(k)).sort((a, b) => a[1].at.localeCompare(b[1].at)).map(([k]) => k); },
};

/* ============ item registry: every practice question has a stable key ============ */
const Items = {
  get(key) {
    const it = this.raw(key);
    if (it && it.type === 'choice') { const p = permute(it.opts, it.ans, key); it.opts = p.opts; it.ans = p.ans; }
    return it;
  },
  raw(key) {
    const [type, a, b] = String(key).split(':');
    try {
      switch (type) {
        case 'kwt': { const x = UOE.kwt[+a]; return x && { key, type: 'typed', part: 'Part 4 · 句型转换', lv: x[0], s1: x[1], kw: x[2], q: x[3], ans: x[4].split('|'), ex: x[5] || '' }; }
        case 'wf': { const x = UOE.wf[+a]; return x && { key, type: 'typed', part: 'Part 3 · 构词', lv: x[0], q: x[1], stem: x[2], ans: x[3].split('|'), ex: x[4] || '' }; }
        case 'mcc': { const x = UOE.mcc[+a]; return x && { key, type: 'choice', part: 'Part 1 · 多选完形', lv: x[0], q: x[1], opts: x[2], ans: x[3], ex: x[4] || '' }; }
        case 'oc': { const x = UOE.oc[+a]; return x && { key, type: 'typed', part: 'Part 2 · 开放完形', lv: x[0], q: x[1], ans: x[2].split('|'), ex: x[3] || '' }; }
        case 'g': {
          const g = GRAMMAR.find(t => t.id === a), x = g && g.ex[+b]; if (!x) return null;
          return x[0] === 'mcq' ? { key, type: 'choice', part: '语法 · ' + g.t, lv: g.lv, q: x[1], opts: x[2], ans: x[3], ex: x[4] || '' }
            : { key, type: 'typed', part: '语法 · ' + g.t, lv: g.lv, q: x[1], ans: x[2].split('|'), ex: x[3] || '' };
        }
        case 'pl': { const x = PLACEMENT[+a]; return x && { key, type: 'choice', part: '水平测试', lv: x[0], q: x[1], opts: x[2], ans: x[3], ex: '' }; }
      }
    } catch (e) { console.warn('item', key, e); }
    return null;
  },
  keys(type, lv) {
    const bank = UOE[type] || [];
    const keys = bank.map((x, i) => ({ k: `${type}:${i}`, lv: x[0] }));
    if (!lv) return keys.map(x => x.k);
    const main = keys.filter(x => x.lv === lv).map(x => x.k);
    return main.length ? main : keys.map(x => x.k);
  },
  pick(type, lv, n) {
    const ks = this.keys(type, lv);
    const fresh = shuffle(ks.filter(k => !S.seen[k]));
    const old = ks.filter(k => S.seen[k]).sort((a, b) => S.seen[a] - S.seen[b]);
    return fresh.concat(old).slice(0, n);
  },
  grammarKeys(gid) { const g = GRAMMAR.find(t => t.id === gid); return g ? g.ex.map((_, i) => `g:${gid}:${i}`) : []; },
};

/* ============ reading picker ============ */
const Reading = {
  pick(d = today()) {
    const rec = d === today() ? day(d) : { pk: {} };
    rec.pk = rec.pk || {};
    if (rec.pk.r) return READINGS.find(x => x.id === rec.pk.r) || null;
    const lv = Engine.level(d);
    const pool = READINGS.filter(r => r.lv === lv).concat(READINGS.filter(r => r.lv !== lv));
    const r = pool.find(x => !S.readDone[x.id]) || null;
    if (d === today()) { rec.pk.r = r ? r.id : 'wiki'; save(); }
    return r;
  },
};

/* stats helpers */
function recordAnswer(skill, ok) {
  S.stats.ans++; if (ok) S.stats.ok++;
  const s = S.stats.sk[skill] || (S.stats.sk[skill] = { a: 0, o: 0 });
  s.a++; if (ok) s.o++;
}

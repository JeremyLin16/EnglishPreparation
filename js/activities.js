'use strict';
/* ============ shared pieces ============ */
let PENDING_CELEBRATE = null;
const actTop = (frac, cnt, close = 'act-close') => `<div class="act-top"><button class="nb-close" data-act="${close}" aria-label="关闭">${icon('x')}</button><div class="prog"><i style="width:${Math.round(clamp(frac, 0, 1) * 100)}%"></i></div><span class="cnt">${cnt}</span></div>`;
const LETTERS = 'ABCDEFGH';
function hiWord(ex, w) {
  if (!ex) return '';
  const base = w.replace(/\(.*?\)/g, '').trim(), first = base.split(/\s+/)[0];
  const stem = first.length > 4 ? first.slice(0, first.length - (/(e|y)$/.test(first) ? 1 : 0)) : first;
  const re = base.includes(' ') ? new RegExp('(' + base.split(/\s+/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\w*\\s+(?:\\w+\\s+)?') + '\\w*)', 'i') : new RegExp('\\b(' + stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*)', 'i');
  const m = re.exec(ex);
  if (!m) return { html: esc(ex), hit: null };
  return { html: esc(ex.slice(0, m.index)) + '<b>' + esc(m[1]) + '</b>' + esc(ex.slice(m.index + m[1].length)), hit: m };
}
function blankWord(ex, w) {
  const r = hiWord(ex, w); if (!r.hit) return esc(ex);
  const m = r.hit, word = m[1];
  return esc(ex.slice(0, m.index)) + `<b>${esc(word[0])}${'_'.repeat(Math.max(3, Math.min(10, word.length - 1)))}</b>` + esc(ex.slice(m.index + word.length));
}
function emptyAct(title, msg, btn = '返回') {
  return `${actTop(1, '')}<div class="empty"><div class="ei">${icon('sparkles')}</div><h2 class="qtitle">${esc(title)}</h2><p>${esc(msg)}</p></div><div class="dock"><div class="btns"><button class="btn" data-act="act-close">${btn}</button></div></div>`;
}
GLOBAL_ACTS['act-close'] = () => back();

function celebrateDay(r) {
  const s = Engine.streak();
  openSheet({
    html: `<div class="done-hero"><div class="big" style="color:var(--orange);background:color-mix(in srgb,var(--orange) 16%,transparent)">${icon('flame')}</div>
      <h1>今天的目标完成了</h1><p>连续学习 <b>${s.n}</b> 天${r && r.freeze ? '<br>坚持满 7 天，获得 1 张连胜保护卡' : ''}</p></div>
      <div class="btns"><button class="btn" data-act="sheet-close">好的</button><button class="btn tint" data-act="cele-more">还想多学一点</button></div>`,
    onClose: () => Widget.auto(),   // runs after the sheet is gone; still inside Chrome's 5 s tap window
    acts: { 'cele-more': () => { closeSheet(); setTimeout(() => setTab('library'), 350); } },
  });
}

function DonePage({ title = '完成了', sub = '', okN = null, total = 0, secs = 0, r = null, res = [], extra = '' }) {
  const wrong = res.filter(x => !x.ok).map(x => ({ x, it: Items.get(x.key) })).filter(o => o.it);
  return {
    title, immersive: true,
    render() {
      const pct = okN != null && total ? Math.round((okN / total) * 100) : null;
      return `<div class="done-hero"><div class="big">${icon('check')}</div><h1>${esc(title)}</h1><p>${sub || (r && r.dayFinished ? '今天的任务全部完成！' : r && r.fresh ? '这项任务已打勾' : '')}</p></div>
        <div class="stats3">
          <div class="stat"><b>${pct != null ? pct + '%' : '✓'}</b><span>${pct != null ? `正确 ${okN}/${total}` : '完成'}</span></div>
          <div class="stat"><b>${fmtTime(secs)}</b><span>用时</span></div>
          <div class="stat"><b>${r && r.fresh ? '+' + (10 + (okN === total && total ? 5 : 0)) : '—'}</b><span>XP</span></div>
        </div>
        ${extra}
        ${wrong.length ? `<section class="sec mt24"><div class="sh"><h2>回顾错题</h2><span class="sub">已加入错题本</span></div>${group(wrong.map(({ x, it }) => `<div class="row"><span class="tx"><span class="t1" style="font-size:15.5px">${esc((it.s1 ? it.s1 + ' → ' : '') + it.q)}</span><span class="t2">你的答案：${esc(x.user || '—')} · 正确：<b class="t-green">${esc(it.type === 'choice' ? it.opts[it.ans] : it.ans[0])}</b>${it.ex ? '<br>' + esc(it.ex) : ''}</span></span></div>`))}</section>` : ''}
        <div class="dock"><div class="btns"><button class="btn" data-act="done-close">完成</button></div></div>`;
    },
    acts: { 'done-close': () => { if (r && r.dayFinished) PENDING_CELEBRATE = r; back(); } },
  };
}

/* ============ task dispatcher (Today → activity) ============ */
function openTask(t) {
  const lv = Engine.level();
  switch (t.kind) {
    case 'words': return push(WordsSession({ taskId: t.id }));
    case 'listen': return push(ListenPage({ taskId: t.id, pid: t.pid }));
    case 'kwt': case 'wf': case 'mcc': case 'oc':
      return push(Quiz({ title: TASK_META[t.kind].t, keys: Items.pick(t.kind, lv, t.kind === 'kwt' ? 5 : 6), taskId: t.id, skill: 'uoe' }));
    case 'grammar': {
      const g = GRAMMAR.find(x => x.id === t.gid);
      return g ? push(GrammarLesson({ g, taskId: t.id })) : push(Quiz({ title: '语法复习', keys: grammarMix(6), taskId: t.id, skill: 'grammar' }));
    }
    case 'greview': return push(Quiz({ title: '语法回顾', keys: grammarWeekReview(), taskId: t.id, skill: 'grammar' }));
    case 'dictation': return push(Dictation({ taskId: t.id, n: 4 }));
    case 'reading': return t.rid === 'wiki' ? push(WikiReader({ taskId: t.id })) : push(ReadingPage({ r: READINGS.find(x => x.id === t.rid), taskId: t.id }));
    case 'speaking': return push(Speaking({ part: t.part, taskId: t.id }));
    case 'writing': return push(Writing({ genre: t.genre, timed: t.arg === 'timed', taskId: t.id }));
    case 'mistakes': { const ks = Mistakes.list().slice(0, 8); return push(Quiz({ title: '错题本', keys: ks.length ? ks : uoeMix(8, lv), taskId: t.id, review: true, skill: 'uoe' })); }
    case 'placement': return push(Placement({ taskId: t.id }));
    case 'mock': return push(MockIntro({ taskId: t.id }));
    case 'mocklog': return push(MockLogPage({ taskId: t.id }));
    case 'exam': return openSheet({ title: '考试日', html: examDayHTML(), acts: { 'exam-done': () => { Engine.complete(t.id); closeSheet(); setTimeout(rerender, 300); } } });
  }
}
function grammarMix(n) { const ts = Engine.pastTopics(); const pool = (ts.length ? ts : GRAMMAR.slice(0, 4)).flatMap(g => Items.grammarKeys(g.id)); return shuffle(pool).slice(0, n); }
function grammarWeekReview() {
  const g = Engine.grammarTopic(); const ks = [];
  if (g) ks.push(...Items.grammarKeys(g.id).slice(6));
  ks.push(...Mistakes.list().filter(k => k.startsWith('g:')).slice(0, 3));
  ks.push(...grammarMix(8));
  return [...new Set(ks)].slice(0, 6);
}
function uoeMix(n, lv) { return shuffle(['kwt', 'wf', 'mcc', 'oc'].flatMap(t => Items.pick(t, lv, 3))).slice(0, n); }
function examDayHTML() {
  return `<div class="task-box"><div class="tb-h">考前清单</div><ul>
    <li>带上报名时用的身份证件（护照 / NIE）和确认信</li><li>提前 30 分钟到考点；纸笔考带 HB 铅笔和橡皮</li>
    <li>写作先列提纲，留 5 分钟检查时态和拼写</li><li>口语：没听清就说 “Sorry, could you repeat that?”，这不扣分</li>
    <li>每部分结束就别再想它，专心下一部分</li></ul></div>
    <div class="btns"><button class="btn green" data-act="exam-done">${icon('check')} 我考完了</button></div>`;
}

/* ============ quiz engine (Use of English, grammar, mistakes, placement) ============ */
const INSTR = {
  kwt: '用关键词完成第二句，使意思和第一句相同。填 2–5 个词，关键词不能变形。',
  wf: '把右边的大写单词变成合适的形式填进空格。',
  oc: '每个空格只填一个单词。',
  mcc: '选出最适合填进空格的一项。',
  gc: '选出正确的答案。', gt: '填空：注意括号里的提示。', pl: '选出正确的答案。',
};
function Quiz({ title, keys, taskId = null, skill = 'uoe', review = false, placement = false, onFinish = null }) {
  const items = keys.map(k => Items.get(k)).filter(Boolean);
  const st = { i: 0, checked: false, ok: null, val: '', choice: null, res: [] };
  const clock = startClock();
  const kind = it => it.key.split(':')[0];
  const page = {
    title, immersive: true,
    render() {
      if (!items.length) return emptyAct(title, '暂时没有题目，先去做别的吧。');
      const it = items[st.i], k = kind(it);
      const instr = k === 'g' ? (it.type === 'choice' ? INSTR.gc : INSTR.gt) : INSTR[k];
      const gapState = st.checked ? (st.ok ? 'ok' : 'bad') : '';
      const gapText = it.type === 'choice' ? (st.choice != null ? it.opts[st.choice] : ' ') : (st.val || ' ');
      const fill = q => { const parts = String(q).split(/_{3,}/); return parts.length > 1 ? esc(parts[0]) + `<span class="gap ${gapState}" id="gapv">${esc(gapText)}</span>` + esc(parts.slice(1).join('___')) : esc(q); };
      let box = '';
      if (k === 'kwt') box = `<div class="s1">${esc(it.s1)}</div><span class="key">${esc(it.kw)}</span><div>${fill(it.q)}</div>`;
      else if (k === 'wf') box = `<div>${fill(it.q)} <span class="stem">${esc(it.stem)}</span></div>`;
      else box = `<div>${fill(it.q)}</div>`;
      let ans = '';
      if (it.type === 'choice') {
        ans = `<div class="opts">${it.opts.map((o, i) => {
          let c = ''; if (st.checked) { if (i === it.ans) c = 'ok'; else if (i === st.choice) c = 'bad'; }
          return `<button class="opt ${c}" data-act="q-opt" data-i="${i}" ${st.checked ? 'disabled' : ''}><span class="ol">${LETTERS[i]}</span><span>${esc(o)}</span></button>`;
        }).join('')}</div>`;
      } else {
        ans = `<div class="answer"><input id="q-in" class="field" placeholder="${k === 'kwt' ? '2–5 个词' : '输入答案'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" ${st.checked ? 'disabled' : ''}></div>`;
      }
      let fb = '';
      if (st.checked && !placement) {
        const right = it.type === 'choice' ? it.opts[it.ans] : it.ans[0];
        const alts = it.type === 'typed' && it.ans.length > 1 ? `（也可以：${it.ans.slice(1).map(esc).join(' / ')}）` : '';
        fb = `<div class="fb ${st.ok ? 'ok' : 'bad'}"><div class="fbh">${icon(st.ok ? 'checkC' : 'xC')} ${st.ok ? '正确' : '不对'}</div>
          ${st.ok ? '' : `<div>答案：<span class="ans">${esc(right)}</span>${alts}</div>`}${it.ex ? `<div class="mt8">${esc(it.ex)}</div>` : ''}
          ${!st.ok && k === 'kwt' ? `<button class="btn sm tint mt12" data-act="q-self">我的答案其实也对</button>` : ''}</div>`;
      }
      const last = st.i === items.length - 1;
      const btn = it.type === 'choice' && !st.checked ? '' : `<button class="btn ${st.checked ? '' : ''}" data-act="q-main" id="q-main" ${!st.checked && !st.val.trim() ? 'disabled' : ''}>${!st.checked ? '检查' : last ? '完成' : '继续'}</button>`;
      return `${actTop((st.i + (st.checked ? 1 : 0)) / items.length, `${st.i + 1}/${items.length}`)}
        <div class="kicker">${esc(it.part)}${it.lv ? ' · ' + esc(it.lv) : ''}</div>
        <h1 class="qtitle">${esc(instr)}</h1>
        <div class="qbox">${box}</div>${ans}${fb}
        <div style="height:110px"></div><div class="dock"><div class="btns">${btn}</div></div>`;
    },
    mount(el) {
      const inp = $('#q-in', el); if (!inp) return;
      inp.value = st.val;
      inp.addEventListener('input', () => { st.val = inp.value; const g = $('#gapv', el); if (g) g.textContent = inp.value || ' '; const b = $('#q-main', el); if (b) b.disabled = !inp.value.trim(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (st.val.trim()) page.acts['q-main'](); } });
      if (!st.checked) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 80);
    },
    acts: {
      'act-close': () => { clock.stop(); back(); },
      'q-opt': el => { if (st.checked) return; const it = items[st.i]; st.choice = +el.dataset.i; check(it.ans === st.choice, it.opts[st.choice]); },
      'q-main': () => {
        const it = items[st.i];
        if (!st.checked) { if (it.type === 'typed') check(accepts(st.val, it.ans), st.val); return; }
        next();
      },
      'q-self': () => {
        const r = st.res[st.res.length - 1]; if (!r || r.ok) return;
        r.ok = true; st.ok = true; const m = S.mistakes[r.key]; if (m && m.n <= 1) delete S.mistakes[r.key]; else if (m) m.n--;
        S.stats.ok++; const sk = S.stats.sk[skill]; if (sk) sk.o++; save(); rerender();
      },
    },
    destroy() { clock.stop(); },
  };
  function check(ok, user) {
    const it = items[st.i];
    st.checked = true; st.ok = ok;
    st.res.push({ key: it.key, ok, user });
    S.seen[it.key] = Date.now();
    if (!placement) {
      recordAnswer(skill, ok);
      if (!ok) Mistakes.add(it.key); else if (review) Mistakes.right(it.key);
    }
    buzz(ok ? 12 : [30, 50, 30]);
    save();
    if (placement) { setTimeout(next, 450); }
    rerender();
  }
  function next() {
    if (st.i < items.length - 1) { st.i++; st.checked = false; st.ok = null; st.val = ''; st.choice = null; rerender(true); return; }
    const secs = clock.stop();
    const okN = st.res.filter(x => x.ok).length;
    if (onFinish) return onFinish({ okN, total: items.length, secs, res: st.res });
    const r = taskId ? Engine.complete(taskId, { score: okN / items.length, perfect: okN === items.length }) : null;
    replaceTop(DonePage({ title: okN === items.length ? '全对！' : '完成了', okN, total: items.length, secs, r, res: st.res }));
  }
  return page;
}
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ============ words: flashcards with spaced repetition ============ */
function WordsSession({ taskId = null, extraNew = 0, title = '单词' }) {
  const d = today(), rec = day(d);
  if (!Words.map) Words.build();
  const p = Words.plan(d);
  const newLeft = taskId ? Math.max(0, p.new - (rec.newDone || 0)) : extraNew;
  let queue = [...new Set(Words.dueList(d).slice(0, 80).concat(Words.newList(d, newLeft)))];
  const st = { show: false, n: 0, okN: 0 };
  const clock = startClock();
  const page = {
    title, immersive: true,
    render() {
      if (!queue.length && st.n === 0) {
        return `${actTop(1, '')}<div class="empty"><div class="ei">${icon('checkC')}</div><h2 class="qtitle">今天没有要复习的单词</h2><p>${taskId ? '这项直接算完成。想多学可以去「资源 → 单词」加新词。' : '可以在设置里调整每天的新词数。'}</p></div>
          <div class="dock"><div class="btns"><button class="btn" data-act="w-finish">完成</button></div></div>`;
      }
      const id = queue[0], c = Words.card(id), r = S.srs[id];
      const isNew = !r, recall = r && r.ivl >= 7;
      const prog = st.n / (st.n + queue.length);
      const tag = isNew ? '新词' : recall ? '回想英文' : '复习';
      let front;
      if (recall) front = `<span class="tag">${tag}</span><div class="zh">${esc(c.zh)}</div><div class="ex">${blankWord(c.ex, c.w)}</div>`;
      else front = `<span class="tag">${tag}</span><div class="w">${esc(c.w)}</div><div class="pos">${esc(c.pos)}</div><div class="ex">${hiWord(c.ex, c.w).html || ''}</div>`;
      let back = '';
      if (st.show) {
        back = recall ? `<div class="w" style="font-size:30px">${esc(c.w)}</div><div class="pos">${esc(c.pos)}</div>`
          : `<div class="zh">${esc(c.zh)}</div>`;
      }
      const btns = st.show
        ? `<div class="rate">${[['忘了', 0], ['模糊', 1], ['记得', 2], ['简单', 3]].map(([l, q]) => `<button class="r${q}" data-act="w-rate" data-q="${q}">${l}<small>${Words.label(Words.ivlFor(r, q))}</small></button>`).join('')}</div>`
        : `<div class="btns"><button class="btn" data-act="w-show">显示${recall ? '英文' : '释义'}</button></div>`;
      return `${actTop(prog, `${queue.length}`)}
        <div class="kicker">${esc(c.deckName)}</div>
        <div class="fc">${front}${back ? '<div style="height:1px;background:var(--sep);margin:6px 0"></div>' + back : ''}
          <button class="chip spk" data-act="w-speak">${icon('speaker')} 发音</button></div>
        <div style="height:120px"></div><div class="dock">${btns}</div>`;
    },
    acts: {
      'act-close': () => { clock.stop(); back(); },
      'w-show': () => { st.show = true; const c = Words.card(queue[0]); const r = S.srs[queue[0]]; if (r && r.ivl >= 7 && S.settings.autoSpeak) TTS.speak(c.w); rerender(); },
      'w-speak': () => { const c = Words.card(queue[0]); if (c) TTS.speak(c.w + '. ' + (c.ex || ''), { rate: 0.92 }); },
      'w-rate': el => {
        const q = +el.dataset.q, id = queue.shift(), wasNew = !S.srs[id];
        Words.grade(id, q); st.n++; if (q > 0) st.okN++;
        if (wasNew) rec.newDone = (rec.newDone || 0) + 1;
        if (q === 0) queue.splice(Math.min(queue.length, 3), 0, id);
        st.show = false; buzz(8);
        if (!queue.length) return finish();
        const nc = Words.card(queue[0]), nr = S.srs[queue[0]];
        if (S.settings.autoSpeak && !(nr && nr.ivl >= 7)) TTS.speak(nc.w);
        rerender(true);
      },
      'w-finish': () => finish(),
    },
    mount() { if (st.n === 0 && queue.length && S.settings.autoSpeak && !st.spoke) { st.spoke = true; /* first word is spoken on first tap (needs a user gesture) */ } },
    destroy() { clock.stop(); },
  };
  function finish() {
    const secs = clock.stop();
    const r = taskId ? Engine.complete(taskId) : null;
    save();
    replaceTop(DonePage({ title: '单词完成', sub: `复习了 ${st.n} 次 · 学会的词越来越多`, secs, r, extra: `<div class="card mt16"><h3>词库进度</h3><p>已学 ${Words.stats().learned} 个 · 牢固 ${Words.stats().mature} 个（间隔 ≥ 21 天）</p></div>` }));
  }
  return page;
}

/* ============ listening task: today's podcast episode ============ */
function ListenPage({ taskId = null, pid }) {
  const st = { pid: pid || '6me', loading: false, started: false, err: null, data: null, ep: null, steps: {} };
  let off = null;
  const rec = day();
  const fromCache = () => { st.data = Podcasts.cached(st.pid); if (st.data) { const pk = rec.pk && rec.pk.ep; st.ep = (pk && st.data.eps.find(e => e.id === pk)) || Podcasts.next(st.pid); } };
  fromCache(); st.loading = !st.data;
  const load = async (force) => {
    st.loading = true; st.err = null;
    try { st.data = await Podcasts.load(st.pid, force); } catch (e) { st.err = e.message || String(e); }
    st.loading = false;
    if (st.data) { const pk = rec.pk && rec.pk.ep; st.ep = (pk && st.data.eps.find(e => e.id === pk)) || Podcasts.next(st.pid); }
    if (topPage() === page) rerender();
  };
  const p = () => Podcasts.get(st.pid) || PODCASTS[0];
  const page = {
    title: '听力', short: '听力',
    render() {
      const show = p(), ep = st.ep, done = taskId && Engine.isTaskDone(taskId);
      const art = (st.data && st.data.show.art) || '';
      const heard = ep ? Player.heard(ep.id) : 0, dur = ep ? (ep.dur || 1) : 1;
      const isCur = ep && Player.ep && Player.ep.id === ep.id;
      const lv = Engine.level();
      const steps = [
        ['第一遍：不暂停，抓主旨', '听完能用一句话说出这集讲什么'],
        ['第二遍：记下 3 个新表达', '写在下面，加入「我的单词」'],
        [lv === 'C1' ? '复述：用 2–3 句英文总结（可以小声说）' : '跟读：用 A-B 循环跟读 30 秒', lv === 'C1' ? '练 C1 口语 Part 4 的展开能力' : '打开播放器 → A-B 跟读，模仿语调和连读'],
      ];
      return `${largeTitle('听力', taskId ? '今日任务 · ' + esc(show.len) : esc(show.by))}
        ${done ? `<div class="banner green"><span class="bi">${icon('checkC')}</span><div><b>今日听力已完成。</b>还想听可以继续，听的时间都会算进今天。</div></div>` : ''}
        <div class="show-head">${art ? `<img src="${esc(art)}" alt="">` : `<div class="ico c-purple" style="width:96px;height:96px;border-radius:14px;display:grid;place-items:center;color:#fff;font-size:40px">${icon('headphones')}</div>`}
          <div><h1>${esc(show.name)}</h1><p><span class="lvl">${esc(show.lv)}</span>${esc(show.accent || '')} · ${esc(show.len)}</p><p>${esc(show.desc)}</p></div></div>
        ${st.loading && !ep ? '<div class="spin"></div>' : ''}
        ${st.err && !ep ? `<div class="banner orange"><span class="bi">${icon('info')}</span><div><b>节目列表加载失败。</b>${esc(st.err)}。检查网络后重试，或者先去 BBC 网站听。<div class="chips mt8"><button class="chip" data-act="lp-retry">${icon('refresh')} 重试</button><button class="chip" data-act="ext" data-url="${esc(show.web || 'https://www.bbc.co.uk/learningenglish')}">${icon('ext')} 打开网站</button></div></div></div>` : ''}
        ${ep ? `<div class="card">
            <div class="small">${ep.d ? fmtYMD(ep.d) : ''}${ep.dur ? ' · ' + Math.round(ep.dur / 60) + ' 分钟' : ''}${S.pod.done[ep.id] ? ' · 已听完' : ''}</div>
            <h3 style="font-size:19px;margin:4px 0 6px">${esc(ep.t)}</h3>
            <p style="display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden">${esc(stripHtml(ep.desc))}</p>
            <div class="prog mt12" id="lp-prog"><i style="width:${Math.round(clamp(heard / dur, 0, 1) * 100)}%"></i></div>
            <div class="btns two">
              <button class="btn" data-act="lp-play" id="lp-play">${icon(isCur && Player.playing() ? 'pause' : 'play')} <span>${isCur && Player.playing() ? '暂停' : isCur ? '继续播放' : '播放'}</span></button>
              <button class="btn gray" data-act="player-open" ${isCur ? '' : 'disabled'}>${icon('waveform')} 播放器</button>
            </div>
            <p class="small mt8">锁屏或切到别的 App 也会继续播放。听满 70% 自动打勾。</p>
          </div>` : ''}
        ${sec('三步精听', group(steps.map((s, i) => `<button class="row" data-act="lp-step" data-i="${i}"><span class="ico ${st.steps[i] ? 'c-green' : 'c-gray'}" style="border-radius:50%">${icon(st.steps[i] ? 'check' : 'plus')}</span><span class="tx"><span class="t1">${s[0]}</span><span class="t2">${s[1]}</span></span></button>`)))}
        ${sec('记下新表达', `<div class="card"><div style="display:flex;gap:8px"><input id="lp-new" class="field" placeholder="例如：a piece of cake" autocomplete="off" autocapitalize="off"><button class="btn sm" data-act="lp-add" style="height:46px">加入</button></div><p class="small mt8">会出现在「单词」复习里。</p></div>`)}
        ${st.data ? sec('更多单集', group(st.data.eps.filter(e => !ep || e.id !== ep.id).slice(0, 8).map(e => epRow(e)))) : ''}
        ${sec('换个节目', `<div class="chips">${Podcasts.all().map(x => `<button class="chip ${x.id === st.pid ? 'on' : ''}" data-act="lp-show" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`)}
        ${taskId && !done ? `<p class="center mt16"><button class="link small" style="color:var(--blue)" data-act="lp-manual">在别处听完了？手动打勾</button></p>` : ''}`;
    },
    mount(el) {
      if (!st.started) { st.started = true; load(); }
      off = Player.on(() => {
        const ep = st.ep; if (!ep) return;
        const b = $('#lp-play', el), pr = $('#lp-prog i', el);
        const isCur = Player.ep && Player.ep.id === ep.id;
        if (b) b.innerHTML = `${icon(isCur && Player.playing() ? 'pause' : 'play')} <span>${isCur && Player.playing() ? '暂停' : isCur ? '继续播放' : '播放'}</span>`;
        if (pr) pr.style.width = Math.round(clamp(Player.heard(ep.id) / (ep.dur || Player.a.duration || 1), 0, 1) * 100) + '%';
      });
    },
    unmount() { if (off) off(); },
    acts: {
      'lp-play': () => { const ep = st.ep; if (!ep) return; if (Player.ep && Player.ep.id === ep.id) { Player.toggle(); return; } Player.load(ep, { name: p().name, art: (st.data && st.data.show.art) || '' }); rec.pk = rec.pk || {}; rec.pk.ep = ep.id; save(); setTimeout(rerender, 60); },
      'lp-ep': el => { const e = st.data.eps.find(x => x.id === el.dataset.id); if (!e) return; st.ep = e; rec.pk = rec.pk || {}; rec.pk.ep = e.id; save(); Player.load(e, { name: p().name, art: st.data.show.art }); rerender(true); },
      'lp-step': el => { const i = +el.dataset.i; st.steps[i] = !st.steps[i]; buzz(6); rerender(); },
      'lp-add': () => { const v = $('#lp-new').value.trim(); if (v) { Words.addMine(v, '', st.ep ? `From: ${st.ep.t}` : ''); $('#lp-new').value = ''; } },
      'lp-show': el => { st.pid = el.dataset.id; st.ep = null; st.data = null; if (rec.pk) delete rec.pk.ep; fromCache(); st.loading = !st.data; load(); rerender(); },
      'lp-retry': () => { load(true); rerender(); },
      'lp-manual': () => { const r = Engine.complete(taskId); toast('已打勾', 'checkC'); if (r.dayFinished) PENDING_CELEBRATE = r; rerender(); },
    },
  };
  return page;
}
function epRow(e, act = 'lp-ep') {
  const played = S.pod.done[e.id];
  return `<button class="ep ${played ? 'played' : ''}" data-act="${act}" data-id="${esc(e.id)}"><span class="tx" style="flex:1;min-width:0"><span class="ed">${e.d ? fmtMD(e.d) : ''}${e.dur ? ' · ' + Math.round(e.dur / 60) + ' 分钟' : ''}${played ? ' · 已听' : ''}</span><div class="et">${esc(e.t)}</div><div class="es">${esc(stripHtml(e.desc))}</div></span><span class="pb">${icon('play')}</span></button>`;
}

/* ============ grammar lesson ============ */
function GrammarLesson({ g, taskId = null }) {
  return {
    title: g.t, short: '语法',
    render() {
      return `${largeTitle(esc(g.t), esc(g.en) + ' · ' + esc(g.lv))}
        ${g.pts.map(pt => `<div class="card"><h3>${esc(pt[0])}</h3>${pt.slice(1).map(x => `<p class="mt8" style="color:var(--label)">${fmtEx(x)}</p>`).join('')}</div>`).join('')}
        ${g.tip ? `<div class="banner mt16"><span class="bi">${icon('bulb')}</span><div>${esc(g.tip)}</div></div>` : ''}
        <div class="btns"><button class="btn" data-act="gl-start">开始练习 · ${Math.min(6, g.ex.length)} 题</button></div>`;
    },
    acts: { 'gl-start': () => replaceTop(Quiz({ title: g.t, keys: Items.grammarKeys(g.id).slice(0, 6), taskId, skill: 'grammar' })) },
  };
}
const fmtEx = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^([✓✗])/, m => `<b class="${m === '✓' ? 't-green' : 't-red'}">${m}</b>`);

/* ============ reading: passages, tap any word to look it up ============ */
function tappable(text) {
  return String(text).split(/\n+/).filter(s => s.trim()).map(par => {
    let out = '', last = 0, m; const re = /[A-Za-z][A-Za-z’'-]*[A-Za-z]|[A-Za-z]/g;
    while ((m = re.exec(par))) { out += esc(par.slice(last, m.index)) + `<span class="w">${esc(m[0])}</span>`; last = m.index + m[0].length; }
    return '<p>' + out + esc(par.slice(last)) + '</p>';
  }).join('');
}
function bindDefine(el) {
  $$('.prose', el).forEach(pr => pr.addEventListener('click', e => {
    const w = e.target.closest('.w'); if (!w) return;
    $$('.w.sel', el).forEach(x => x.classList.remove('sel')); w.classList.add('sel');
    const para = w.closest('p') ? w.closest('p').textContent : '';
    const sent = (para.match(/[^.!?]*[.!?]+/g) || [para]).find(s => s.includes(w.textContent)) || '';
    defineWord(w.textContent.replace(/[’']s$/, ''), sent.trim());
  }));
}
async function defineWord(word, context = '') {
  const w = word.toLowerCase();
  const s = openSheet({ title: '', html: `<div class="def-w">${esc(word)}</div><div class="spin"></div>` });
  let entry = null, zh = '';
  const zhP = fetchWithTimeout(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(w)}&langpair=en|zh-CN`, 8000).then(r => r.json()).then(j => { const t = j && j.responseData && j.responseData.translatedText; if (t && !/MYMEMORY|INVALID/i.test(t)) zh = t; }).catch(() => {});
  try { const j = await (await fetchWithTimeout('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w), 9000)).json(); entry = Array.isArray(j) ? j[0] : null; } catch (e) { /* not found or offline */ }
  await zhP;
  if (!s.wrap.isConnected) return;
  const ph = entry && (entry.phonetic || ((entry.phonetics || []).find(p => p.text) || {}).text) || '';
  const meanings = entry ? (entry.meanings || []).slice(0, 3) : [];
  const firstDef = meanings[0] && meanings[0].definitions[0] ? meanings[0].definitions[0].definition : '';
  s.body.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div><div class="def-w">${esc(word)}</div>${ph ? `<div class="def-ph">${esc(ph)}</div>` : ''}</div><button class="hdr-btn" data-act="d-say" aria-label="发音">${icon('speaker')}</button></div>
    ${zh ? `<div class="zh-gloss">${esc(zh)}</div>` : ''}
    ${meanings.map(m => `<div class="def-m"><b>${esc(m.partOfSpeech)}</b><ol>${m.definitions.slice(0, 2).map(d => `<li>${esc(d.definition)}${d.example ? `<div class="dx">${esc(d.example)}</div>` : ''}</li>`).join('')}</ol></div>`).join('')}
    ${!entry ? `<p class="muted mt12">词典里没找到这个词（可能是专有名词或变形）。</p>` : ''}
    ${context ? `<div class="task-box mt16"><div class="tb-h">原句</div>${esc(context)}</div>` : ''}
    <div class="btns two"><button class="btn" data-act="d-add">${icon('plus')} 加入单词本</button><button class="btn gray" data-act="ext" data-url="https://dictionary.cambridge.org/dictionary/english-chinese-simplified/${encodeURIComponent(w)}">${icon('ext')} 剑桥词典</button></div>`;
  s.acts['d-say'] = () => TTS.speak(word, { rate: 0.85 });
  s.acts['d-add'] = () => { Words.addMine(word, zh || firstDef, context, meanings[0] ? meanings[0].partOfSpeech : ''); closeSheet(); };
}

function ReadingPage({ r, taskId = null }) {
  if (!r) return WikiReader({ taskId });
  r = Object.assign({}, r, { qs: r.qs.map((q, i) => { const p = permute(q[1], q[2], r.id + ':' + i); return [q[0], p.opts, p.ans, q[3]]; }) });
  const st = { ans: {} };
  const clock = startClock();
  const words = wordCount(r.text);
  const page = {
    title: r.t, short: '阅读',
    render() {
      const allDone = r.qs.every((_, i) => st.ans[i] != null);
      const okN = r.qs.filter((q, i) => st.ans[i] === q[2]).length;
      return `${largeTitle(esc(r.t), `阅读 · ${esc(r.lv)}`)}
        <div class="meta"><span>${words} 词</span><span>约 ${Math.max(2, Math.round(words / 160))} 分钟</span><span>${esc(r.src || '')}</span></div>
        <div class="banner"><span class="bi">${icon('bulb')}</span><div>${esc(r.tip || '先快速读一遍抓大意，再看题回原文找证据。不认识的词点一下就能查。')}</div></div>
        <article class="prose">${tappable(r.text)}</article>
        <div class="sh mt24"><h2>阅读理解</h2><span class="sub">${r.qs.length} 题</span></div>
        ${r.qs.map((q, i) => {
          const a = st.ans[i];
          return `<div class="card"><h3 style="font-weight:600">${i + 1}. ${esc(q[0])}</h3><div class="opts" style="margin-top:12px">${q[1].map((o, j) => {
            let c = ''; if (a != null) { if (j === q[2]) c = 'ok'; else if (j === a) c = 'bad'; }
            return `<button class="opt ${c}" data-act="rd-ans" data-q="${i}" data-o="${j}" ${a != null ? 'disabled' : ''} style="box-shadow:none;background:var(--bg3)"><span class="ol">${LETTERS[j]}</span><span>${esc(o)}</span></button>`;
          }).join('')}</div>${a != null && q[3] ? `<div class="fb ${a === q[2] ? 'ok' : 'bad'}">${esc(q[3])}</div>` : ''}</div>`;
        }).join('')}
        ${allDone ? `<div class="btns"><button class="btn" data-act="rd-done">完成阅读 · ${okN}/${r.qs.length}</button></div>` : ''}`;
    },
    mount(el) { bindDefine(el); },
    acts: {
      'rd-ans': el => { const i = +el.dataset.q, j = +el.dataset.o; if (st.ans[i] != null) return; st.ans[i] = j; const ok = j === r.qs[i][2]; recordAnswer('reading', ok); buzz(ok ? 12 : [30, 50, 30]); save(); rerender(); },
      'rd-done': () => {
        const secs = clock.stop(); const okN = r.qs.filter((q, i) => st.ans[i] === q[2]).length;
        S.readDone[r.id] = today(); const res = taskId ? Engine.complete(taskId, { score: okN / r.qs.length }) : null; save();
        replaceTop(DonePage({ title: '阅读完成', okN, total: r.qs.length, secs, r: res }));
      },
    },
    destroy() { clock.stop(); },
  };
  return page;
}

function ArticleView({ title, eyebrow, meta = '', img = '', paras = [], credit = '', url = '', taskId = null, more = null }) {
  const st = { sum: '' };
  const clock = startClock();
  const page = {
    title, short: '文章',
    render() {
      return `${largeTitle(esc(title), esc(eyebrow))}
        ${meta ? `<div class="meta">${meta}</div>` : ''}${img ? `<img class="hero-img" src="${esc(img)}" alt="" loading="lazy">` : ''}
        <article class="prose">${tappable(paras.join('\n'))}</article>
        ${more ? `<div class="btns"><button class="btn tint" data-act="ar-more">${esc(more.label)}</button></div>` : ''}
        <p class="small mt16">${credit}${url ? ` · <a href="${esc(url)}" target="_blank" rel="noopener">原文</a>` : ''}</p>
        ${sec('读后一句话', `<div class="card"><p>用 1–2 句英文总结这篇文章（写不出完整句子也没关系）。</p><textarea id="ar-sum" class="field mt12" style="min-height:90px" placeholder="This article is about…">${esc(st.sum)}</textarea>
          <div class="btns"><button class="btn" data-act="ar-done">${taskId ? '完成今日阅读' : '读完了'}</button></div></div>`)}`;
    },
    mount(el) { bindDefine(el); const t = $('#ar-sum', el); if (t) t.addEventListener('input', () => { st.sum = t.value; }); },
    acts: {
      'ar-more': async el => { el.disabled = true; el.textContent = '加载中…'; try { const extra = await more.load(); paras = paras.concat(extra); more = null; } catch (e) { toast('加载失败', 'info'); } rerender(); },
      'ar-done': () => { const secs = clock.stop(); const r = taskId ? Engine.complete(taskId) : null; if (st.sum.trim()) { S.essays.push({ id: Date.now().toString(36), kind: 'summary', title, text: st.sum.trim(), words: wordCount(st.sum), at: today() }); save(); } replaceTop(DonePage({ title: '阅读完成', secs, r, sub: st.sum.trim() ? '总结已保存到「我的写作」' : '' })); },
    },
    destroy() { clock.stop(); },
  };
  return page;
}

function WikiReader({ taskId = null }) {
  const d = parseD(today());
  const page = {
    title: 'Wikipedia', short: '阅读', st: { loading: true, err: null },
    render() {
      return `${largeTitle('今日特色文章', 'Wikipedia · C1 阅读')}${this.st.err ? `<div class="banner orange"><span class="bi">${icon('info')}</span><div>加载失败：${esc(this.st.err)}<div class="chips mt8"><button class="chip" data-act="wk-retry">${icon('refresh')} 重试</button></div></div></div>` : '<div class="spin"></div>'}`;
    },
    mount() { if (!this.started) { this.started = true; this.load(); } },
    acts: { 'wk-retry': () => { page.st.err = null; page.load(); rerender(); } },
    async load() {
      try {
        const j = await (await fetchWithTimeout(`https://en.wikipedia.org/api/rest_v1/feed/featured/${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`, 12000)).json();
        const a = j.tfa || (j.mostread && j.mostread.articles && j.mostread.articles[0]);
        if (!a) throw new Error('今天没有特色文章');
        const title = (a.titles && a.titles.normalized) || a.title || 'Article';
        const url = a.content_urls && a.content_urls.mobile ? a.content_urls.mobile.page : '';
        replaceTop(ArticleView({
          title, eyebrow: 'Wikipedia · 今日特色文章', meta: `<span>${esc(a.description || '')}</span>`, img: a.thumbnail ? a.thumbnail.source : '',
          paras: String(a.extract || '').split(/\n+/), credit: '内容来自 Wikipedia（CC BY-SA 4.0）', url, taskId,
          more: { label: '继续读全文', load: async () => {
            const r = await (await fetchWithTimeout(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=plain&redirects=1&format=json&origin=*&titles=${encodeURIComponent(title)}`, 12000)).json();
            const pg = Object.values((r.query && r.query.pages) || {})[0]; const full = String((pg && pg.extract) || '').split(/\n+/).filter(x => x.trim());
            let n = 0; const out = [];
            for (const p of full.slice(1)) { if (/^(See also|References|Notes|External links|Further reading|Bibliography|Sources)$/i.test(p.trim())) break; n += wordCount(p); out.push(p); if (n > 1100) break; }
            return out;
          } },
        }));
      } catch (e) { this.st.err = e.message || String(e); if (topPage() === page) rerender(); }
    },
  };
  return page;
}

/* ============ dictation (text-to-speech) ============ */
function Dictation({ taskId = null, n = 4 }) {
  if (!Words.map) Words.build();
  const ok = c => c && c.ex && wordCount(c.ex) >= 6 && wordCount(c.ex) <= 20;
  let pool = Object.keys(S.srs).map(id => Words.card(id)).filter(ok);
  if (pool.length < n * 2) pool = pool.concat([...Words.map.values()].filter(c => ok(c) && Words.unlockedDecks().some(dk => dk.id === c.deck)));
  const items = shuffle([...new Map(pool.map(c => [c.ex, c])).values()]).slice(0, n);
  const st = { i: 0, val: '', checked: false, res: [], diff: null };
  const clock = startClock();
  const page = {
    title: '听写', immersive: true,
    render() {
      if (!TTS.ok()) return emptyAct('听写', '这个浏览器不支持朗读，换 Chrome 试试。');
      const c = items[st.i];
      return `${actTop((st.i + (st.checked ? 1 : 0)) / items.length, `${st.i + 1}/${items.length}`)}
        <div class="kicker">听写 Dictation</div><h1 class="qtitle">听句子，把它完整写下来</h1><p class="qhelp">可以重复听。标点和大小写不算分。</p>
        <div class="btns two"><button class="btn" data-act="dc-play">${icon('speaker')} 播放</button><button class="btn tint" data-act="dc-slow">${icon('turtle')} 慢速</button></div>
        <textarea id="dc-in" class="field mt16" style="min-height:110px" placeholder="在这里输入你听到的句子…" autocapitalize="sentences" autocorrect="off" spellcheck="false" ${st.checked ? 'disabled' : ''}>${esc(st.val)}</textarea>
        ${st.checked ? `<div class="fb ${st.diff.score >= 0.85 ? 'ok' : 'bad'}"><div class="fbh">${icon(st.diff.score >= 0.85 ? 'checkC' : 'xC')} ${Math.round(st.diff.score * 100)}%</div><div class="diff">${st.diff.html}</div><div class="small mt8">绿色 = 写对 · 红色下划线 = 漏写/写错 · 灰色划线 = 多写的词</div><div class="mt8">本句重点词：<b>${esc(c.w)}</b> ${esc(c.zh)}</div></div>` : ''}
        <div style="height:110px"></div><div class="dock"><div class="btns"><button class="btn" data-act="dc-main" id="dc-main" ${!st.checked && !st.val.trim() ? 'disabled' : ''}>${!st.checked ? '检查' : st.i === items.length - 1 ? '完成' : '下一句'}</button></div></div>`;
    },
    mount(el) { const t = $('#dc-in', el); if (t) t.addEventListener('input', () => { st.val = t.value; const b = $('#dc-main', el); if (b && !st.checked) b.disabled = !t.value.trim(); }); },
    acts: {
      'act-close': () => { TTS.stop(); clock.stop(); back(); },
      'dc-play': () => TTS.speak(items[st.i].ex, { rate: 0.92 }),
      'dc-slow': () => TTS.speak(items[st.i].ex, { rate: 0.68 }),
      'dc-main': () => {
        if (!st.checked) { st.diff = wordDiff(items[st.i].ex, st.val); st.checked = true; st.res.push(st.diff.score); recordAnswer('listening', st.diff.score >= 0.85); buzz(st.diff.score >= 0.85 ? 12 : [30, 50, 30]); save(); rerender(); return; }
        if (st.i < items.length - 1) { st.i++; st.val = ''; st.checked = false; st.diff = null; rerender(true); setTimeout(() => TTS.speak(items[st.i].ex, { rate: 0.92 }), 250); return; }
        const secs = clock.stop(); const avg = st.res.reduce((a, b) => a + b, 0) / st.res.length;
        const r = taskId ? Engine.complete(taskId, { score: avg, perfect: avg > 0.97 }) : null;
        replaceTop(DonePage({ title: '听写完成', sub: `平均准确率 ${Math.round(avg * 100)}%`, secs, r }));
      },
    },
    destroy() { TTS.stop(); clock.stop(); },
  };
  return page;
}

/* ============ writing ============ */
function pickPrompt(genre, lv) {
  const pool = WRITING.prompts.filter(p => p.g === genre && p.lv === lv);
  const list = pool.length ? pool : WRITING.prompts.filter(p => p.lv === lv);
  const used = new Set(S.essays.map(e => e.pid));
  return list.find(p => !used.has(p.id)) || list[Math.floor(Math.random() * list.length)];
}
function promptText(p) { return p.task + (p.notes && p.notes.length ? '\n' + p.notes.map(n => '• ' + n).join('\n') : ''); }
function claudeWritingPrompt(text, p, lv) {
  const exam = lv === 'C1' ? 'C1 Advanced' : 'B2 First';
  const g = GENRES[p.g] || { en: p.g };
  return `You are an experienced Cambridge English examiner. Please assess my ${exam} Writing answer (${g.en}) with the official assessment scale: Content, Communicative Achievement, Organisation and Language (0–5 each).

1. Give a band for each criterion with a one-sentence reason, plus an estimated total out of 20.
2. List my 5 most important language mistakes: quote → correction → short explanation.
3. Suggest 5 upgrades (${lv === 'C1' ? 'C1/C2' : 'B2+/C1'} vocabulary or structures) that would fit naturally in this answer.
4. Rewrite my weakest paragraph at a higher level.
Explain in Chinese, but keep quotes and corrections in English.

TASK:
${promptText(p)}

MY ANSWER (${wordCount(text)} words):
${text}`;
}
function askClaude(prompt) {
  const go = () => window.open(prompt.length < 6000 ? 'https://claude.ai/new?q=' + encodeURIComponent(prompt) : 'https://claude.ai/new', '_blank', 'noopener');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(prompt).then(() => toast('提示词已复制，正在打开 Claude', 'copy'), () => {}).finally(go);
  else go();
}
function Writing({ genre = 'essay', timed = false, taskId = null, pid = null }) {
  const lv = Engine.level();
  const p = (pid && WRITING.prompts.find(x => x.id === pid)) || pickPrompt(genre, lv) || WRITING.prompts[0];
  const g = GENRES[p.g];
  const target = p.lv === 'C1' ? [220, 260] : [140, 190];
  const minDaily = 50;
  const st = { text: S.drafts[p.id] || '', guide: !timed, t0: Date.now() };
  const clock = startClock();
  let iv = null;
  const page = {
    title: '写作', immersive: true,
    render() {
      const n = wordCount(st.text);
      const goal = timed ? target[0] : minDaily;
      return `<div class="act-top"><button class="nb-close" data-act="act-close" aria-label="关闭">${icon('x')}</button><div style="flex:1;font-weight:650;font-size:16px">${esc(g.name)} · ${esc(p.lv)}</div><span class="cnt" id="wr-time">${timed ? '40:00' : '0:00'}</span></div>
        <div class="kicker">${timed ? '限时写作 · 40 分钟' : taskId ? '今日写作 · 约 8 分钟' : '写作练习'}</div>
        <div class="task-box"><div class="tb-h">Part ${p.part} · ${esc(g.en)} · ${target[0]}–${target[1]} 词</div>${esc(p.task).replace(/\n/g, '<br>')}${p.notes && p.notes.length ? `<ul>${p.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
        <button class="row mt12" style="border-radius:14px" data-act="wr-guide"><span class="ico c-orange">${icon('bulb')}</span><span class="tx"><span class="t1">结构和常用表达</span><span class="t2">${st.guide ? '点表达插入到光标处' : '展开看结构'}</span></span><span class="chev">${icon(st.guide ? 'chevD' : 'chevR')}</span></button>
        ${st.guide ? `<div class="card mt8"><h3>结构</h3>${g.structure.map(s => `<p class="mt8" style="color:var(--label)">${esc(s)}</p>`).join('')}<h3 class="mt16">常用表达</h3><div class="ph mt8">${g.phrases.map(x => `<button data-act="wr-ins" data-t="${esc(x)}">${esc(x)}</button>`).join('')}</div>${taskId && !timed ? `<p class="small mt12">今天只要：读题 → 在下面写 4 行提纲 → 写出开头段或一个主体段（50 词以上）。整篇留到周末超额学习。</p>` : ''}</div>` : ''}
        <textarea id="wr-text" class="field mt16" style="min-height:${timed ? 320 : 220}px" placeholder="${taskId && !timed ? '提纲：\n1. Intro – \n2. Point 1 – \n3. Point 2 – \n4. Conclusion – \n\n然后写一段…' : 'Start writing…'}" autocapitalize="sentences" spellcheck="true">${esc(st.text)}</textarea>
        <div class="wc"><span id="wr-n" class="${n >= goal ? 'good' : ''}">${n} 词</span><span>${timed ? `目标 ${target[0]}–${target[1]}` : `今日至少 ${minDaily} 词 · 整篇 ${target[0]}–${target[1]}`}</span></div>
        <div class="btns two"><button class="btn gray" data-act="wr-model" ${WRITING.models[p.id] ? '' : 'disabled'}>${icon('book')} 范文</button><button class="btn gray" data-act="wr-claude" ${n < 30 ? 'disabled' : ''}>${icon('sparkles')} Claude 批改</button></div>
        <div style="height:110px"></div><div class="dock"><div class="btns"><button class="btn" data-act="wr-done" id="wr-done" ${n < (timed ? 100 : minDaily) ? 'disabled' : ''}>完成并保存</button></div></div>`;
    },
    mount(el) {
      const t = $('#wr-text', el);
      t.addEventListener('input', () => {
        st.text = t.value; S.drafts[p.id] = st.text; save();
        const n = wordCount(st.text), goal = timed ? target[0] : minDaily;
        const ne = $('#wr-n', el); ne.textContent = n + ' 词'; ne.className = n > target[1] + 20 ? 'warn' : n >= goal ? 'good' : '';
        $('#wr-done', el).disabled = n < (timed ? 100 : minDaily);
        const c = $('[data-act="wr-claude"]', el); if (c) c.disabled = n < 30;
      });
      clearInterval(iv);
      const tick = () => { const s = Math.floor((Date.now() - st.t0) / 1000); const e = $('#wr-time'); if (e) e.textContent = timed ? (s > 2400 ? '+' + fmtTime(s - 2400) : fmtTime(2400 - s)) : fmtTime(s); };
      tick(); iv = setInterval(tick, 1000);
    },
    unmount() { clearInterval(iv); },
    acts: {
      'act-close': () => { clock.stop(); back(); },
      'wr-guide': () => { st.guide = !st.guide; rerender(); },
      'wr-ins': el => { const t = $('#wr-text'); const ins = el.dataset.t.replace(/…$/, '') + ' '; const a = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, a) + ins + t.value.slice(t.selectionEnd ?? a); t.focus(); t.selectionStart = t.selectionEnd = a + ins.length; t.dispatchEvent(new Event('input')); },
      'wr-model': () => openSheet({ title: '参考范文', html: `<div class="task-box"><div class="tb-h">${esc(g.en)} · ${esc(p.lv)} · ${wordCount(WRITING.models[p.id])} 词</div><div class="prose" style="font-size:16.5px">${WRITING.models[p.id].split('\n').filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}</div></div><p class="small mt12">先自己写再看范文。注意它怎么分段、用了哪些连接词。</p>` }),
      'wr-claude': () => askClaude(claudeWritingPrompt(st.text, p, p.lv)),
      'wr-done': () => {
        const secs = clock.stop();
        S.essays.push({ id: Date.now().toString(36), pid: p.id, g: p.g, lv: p.lv, text: st.text, words: wordCount(st.text), at: today(), secs, timed });
        delete S.drafts[p.id];
        const r = taskId ? Engine.complete(taskId) : null; save();
        const essay = S.essays[S.essays.length - 1];
        replaceTop(DonePage({ title: '写作已保存', sub: `${essay.words} 词 · 在「我的 → 我的写作」可以随时查看`, secs, r,
          extra: `<div class="card mt16"><h3>想要批改？</h3><p>Claude 会按 Cambridge 四项评分标准打分，列出错误并给出升级表达。</p><div class="btns"><button class="btn tint" data-act="ask-claude-essay" data-id="${essay.id}">${icon('sparkles')} 让 Claude 批改</button><button class="btn gray" data-act="ext" data-url="https://writeandimprove.com/">${icon('ext')} Write & Improve（剑桥官方，免费）</button></div></div>` }));
      },
    },
    destroy() { clock.stop(); clearInterval(iv); },
  };
  return page;
}
GLOBAL_ACTS['ask-claude-essay'] = el => { const e = S.essays.find(x => x.id === el.dataset.id); if (!e) return; const p = WRITING.prompts.find(x => x.id === e.pid); if (p) askClaude(claudeWritingPrompt(e.text, p, e.lv)); else askClaude(`Please correct my English text and explain the main mistakes in Chinese:\n\n${e.text}`); };

/* ============ speaking: prompts + recorder + live transcript ============ */
function Speaking({ part = 1, taskId = null }) {
  const lv = Engine.level();
  const parts = part === 0 ? [1, 2, 3, 4] : [part];
  const r = Math.random;
  const content = {
    1: { qs: shuffle(SPEAKING.p1, r).slice(0, 4), secs: 100 },
    2: { set: pick(SPEAKING.p2.filter(x => x.lv === lv).length ? SPEAKING.p2.filter(x => x.lv === lv) : SPEAKING.p2), secs: 60 },
    3: { set: pick(SPEAKING.p3.filter(x => x.lv === lv).length ? SPEAKING.p3.filter(x => x.lv === lv) : SPEAKING.p3), secs: 120 },
    4: { qs: shuffle(SPEAKING.p4.filter(x => !x.lv || x.lv === lv).map(x => x.q || x), r).slice(0, 3), secs: 120 },
  };
  const st = { pi: 0, phase: 'intro', qi: 0, tr: '', interim: '', url: null, blob: null, secs: 0, useRec: true, useSR: !!(window.SpeechRecognition || window.webkitSpeechRecognition), srFail: false, results: [] };
  let mr = null, stream = null, chunks = [], recog = null, iv = null, t0 = 0;
  const clock = startClock();
  const P = () => parts[st.pi];
  const tips = { 1: '每个问题答 2–3 句：直接回答 + 理由 + 例子。别只说 Yes/No。', 2: '比较两张图的异同（不是描述！），再回答上面的问题。用 whereas, while, both… 。', 3: '把 5 个提示都聊到：每个说优点/缺点，最后 1 分钟做决定。一个人练时就自问自答。', 4: '给观点 + 原因 + 例子；可以先用 “That’s an interesting question…” 争取思考时间。' };
  const taskHTML = () => {
    const p = P(), c = content[p];
    if (p === 1 || p === 4) return `<div class="task-box"><div class="tb-h">问题 ${st.qi + 1}/${c.qs.length}</div><div style="font-size:19px;font-weight:600">${esc(c.qs[st.qi])}</div></div>`;
    if (p === 2) { const s = c.set; const cols = ['var(--blue)', 'var(--orange)', 'var(--green)']; return `<div class="task-box"><div class="tb-h">Examiner</div>${esc(s.q)}</div><div class="photos">${[s.a, s.b].concat(s.c ? [s.c] : []).map((x, i) => `<div class="photo" style="background:${cols[i]}"><span>PHOTO ${'ABC'[i]}</span>${esc(x)}</div>`).join('')}</div>${s.f ? `<p class="small">之后考官会问搭档：${esc(s.f)}</p>` : ''}`; }
    const s = c.set; return `<div class="mind"><div class="center">${esc(s.q)}</div><div class="spokes">${s.opts.map(o => `<div>${esc(o)}</div>`).join('')}</div></div><div class="task-box"><div class="tb-h">最后 1 分钟</div>${esc(s.dec)}</div>`;
  };
  const stats = () => {
    const words = wordCount(st.tr), mins = Math.max(st.secs, 1) / 60;
    const fill = (st.tr.toLowerCase().match(/\b(um+|uh+|er+|erm|like|you know|i mean|sort of|kind of)\b/g) || []).length;
    return { words, wpm: Math.round(words / mins), fill };
  };
  const page = {
    title: '口语', immersive: true,
    render() {
      const p = P();
      const top = actTop((st.pi + (st.phase === 'review' ? 1 : 0)) / parts.length, parts.length > 1 ? `${st.pi + 1}/${parts.length}` : '');
      const head = `<div class="kicker">口语 Speaking · Part ${p} · ${esc(lv === 'C1' ? 'C1 Advanced' : 'B2 First')}</div><h1 class="qtitle">${esc(SPEAK_PART_NAMES[p])}</h1>`;
      if (st.phase === 'intro') {
        return `${top}${head}<p class="qhelp">${esc(tips[p])}</p>${taskHTML()}
          ${sec('常用表达', `<div class="ph">${(SPEAKING.phrases[p] || []).map(x => `<button>${esc(x)}</button>`).join('')}</div>`)}
          ${group([`<label class="row"><span class="tx"><span class="t1">录音</span><span class="t2">说完可以回听自己</span></span><input type="checkbox" class="switch" data-k="useRec" ${st.useRec ? 'checked' : ''}></label>`,
            `<label class="row ${(window.SpeechRecognition || window.webkitSpeechRecognition) ? '' : 'dis'}"><span class="tx"><span class="t1">实时转文字</span><span class="t2">看到自己说了什么，方便发给 Claude 点评</span></span><input type="checkbox" class="switch" data-k="useSR" ${st.useSR ? 'checked' : ''} ${(window.SpeechRecognition || window.webkitSpeechRecognition) ? '' : 'disabled'}></label>`])}
          <div style="height:110px"></div><div class="dock"><div class="btns"><button class="btn" data-act="sp-start">${icon('mic')} 开始说（${Math.round(content[p].secs / 60 * 10) / 10} 分钟）</button></div></div>`;
      }
      if (st.phase === 'talk') {
        const c = content[p], multi = p === 1 || p === 4;
        return `${top}${head}${taskHTML()}
          <div class="timer mt16" id="sp-timer">${fmtTime(Math.max(0, c.secs - st.secs))}</div>
          <button class="mic rec" data-act="sp-stop" aria-label="停止">${icon('stop')}</button>
          <p class="center small">点红色按钮结束</p>
          ${st.useSR && !st.srFail ? `<div class="transcript mt12" id="sp-tr">${esc(st.tr)}<span class="interim">${esc(st.interim)}</span></div>` : ''}
          <div style="height:110px"></div>${multi && st.qi < c.qs.length - 1 ? `<div class="dock"><div class="btns"><button class="btn tint" data-act="sp-nextq">下一个问题</button></div></div>` : ''}`;
      }
      const s = stats();
      return `${top}${head}
        ${st.url ? `<audio controls src="${st.url}" style="width:100%;margin:8px 0 4px"></audio>` : `<p class="muted">${st.useRec ? '没有录到音频（可能没给麦克风权限）。' : '没有开启录音。'}</p>`}
        <div class="stats3"><div class="stat"><b>${fmtTime(st.secs)}</b><span>时长</span></div><div class="stat"><b>${st.tr ? s.wpm : '—'}</b><span>词 / 分钟</span></div><div class="stat"><b>${st.tr ? s.fill : '—'}</b><span>填充词</span></div></div>
        ${st.tr ? `<div class="sh mt24"><h2>你说的话</h2><span class="sub">${s.words} 词</span></div><div class="transcript">${esc(st.tr)}</div>` : ''}
        ${sec('自查', group(['有没有回答到问题本身？', '有没有用连接词把观点串起来？', '有没有用到本周学的词或语法？', p === 2 ? '是在比较，而不是逐个描述图片？' : '有没有给理由和例子？'].map(x => `<div class="row"><span class="tx"><span class="t1" style="font-size:15.5px">${esc(x)}</span></span></div>`)))}
        <div class="btns two"><button class="btn gray" data-act="sp-redo">${icon('refresh')} 重来</button><button class="btn gray" data-act="sp-claude" ${st.tr ? '' : 'disabled'}>${icon('sparkles')} Claude 点评</button></div>
        <div style="height:110px"></div><div class="dock"><div class="btns"><button class="btn" data-act="sp-next">${st.pi < parts.length - 1 ? '下一部分' : '完成'}</button></div></div>`;
    },
    mount(el) { $$('.switch[data-k]', el).forEach(sw => sw.addEventListener('change', () => { st[sw.dataset.k] = sw.checked; })); },
    acts: {
      'act-close': () => { stopAll(); clock.stop(); back(); },
      'sp-start': () => startTalk(),
      'sp-stop': () => stopTalk(),
      'sp-nextq': () => { st.qi++; buzz(8); rerender(); },
      'sp-redo': () => { if (st.url) URL.revokeObjectURL(st.url); Object.assign(st, { phase: 'intro', qi: 0, tr: '', interim: '', url: null, blob: null, secs: 0, srFail: false }); rerender(true); },
      'sp-claude': () => {
        const p = P(), c = content[p];
        const task = p === 1 || p === 4 ? c.qs.join('\n') : p === 2 ? `${c.set.q}\nPhoto A: ${c.set.a}\nPhoto B: ${c.set.b}${c.set.c ? '\nPhoto C: ' + c.set.c : ''}` : `${c.set.q}\nPrompts: ${c.set.opts.join('; ')}\nDecision: ${c.set.dec}`;
        askClaude(`You are a Cambridge English Speaking examiner. Below is an automatic speech-recognition transcript of my answer to ${lv === 'C1' ? 'C1 Advanced' : 'B2 First'} Speaking Part ${p} (I practised alone; ignore obvious recognition errors and missing punctuation).\n\nPlease: 1) rate Grammatical Resource, Lexical Resource and Discourse Management (0–5) with one reason each; 2) correct my 5 most important mistakes; 3) give 5 more natural or more advanced phrases I could have used; 4) write a model answer at ${lv} level of similar length. Explain in Chinese, keep corrections in English.\n\nTASK:\n${task}\n\nMY ANSWER (${fmtTime(st.secs)}):\n${st.tr}`);
      },
      'sp-next': () => {
        st.results.push({ part: P(), secs: st.secs, words: wordCount(st.tr) });
        saveRecording();
        if (st.pi < parts.length - 1) { st.pi++; Object.assign(st, { phase: 'intro', qi: 0, tr: '', interim: '', url: null, blob: null, secs: 0, srFail: false }); rerender(true); return; }
        const secs = clock.stop(); const res = taskId ? Engine.complete(taskId) : null;
        replaceTop(DonePage({ title: '口语练习完成', sub: `说了 ${fmtTime(st.results.reduce((a, b) => a + b.secs, 0))}`, secs, r: res, extra: `<p class="small center mt16">录音保存在「我的 → 我的录音」，最近 20 条。</p>` }));
      },
    },
    destroy() { stopAll(); clock.stop(); },
  };
  async function startTalk() {
    st.phase = 'talk'; st.secs = 0; st.tr = ''; st.interim = ''; chunks = [];
    if (st.useRec && navigator.mediaDevices && window.MediaRecorder) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        mr = new MediaRecorder(stream);
        mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = () => { st.blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); st.url = URL.createObjectURL(st.blob); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (st.phase === 'review' && topPage() === page) rerender(); };
        mr.start(1000);
      } catch (e) { toast('无法使用麦克风：' + (e.message || e.name), 'info'); }
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (st.useSR && SR) {
      try {
        recog = new SR(); recog.lang = 'en-GB'; recog.continuous = true; recog.interimResults = true;
        recog.onresult = e => { let inter = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) st.tr += x[0].transcript.trim() + ' '; else inter += x[0].transcript; } st.interim = inter; const el = $('#sp-tr'); if (el) el.innerHTML = esc(st.tr) + `<span class="interim">${esc(inter)}</span>`; };
        recog.onerror = e => { if (e.error === 'audio-capture' || e.error === 'not-allowed' || e.error === 'service-not-allowed') { st.srFail = true; const el = $('#sp-tr'); if (el) el.remove(); toast('转文字不可用，只录音', 'info'); } };
        recog.onend = () => { if (st.phase === 'talk' && !st.srFail) { try { recog.start(); } catch (e) { /* already started */ } } };
        recog.start();
      } catch (e) { st.srFail = true; }
    }
    t0 = Date.now(); clearInterval(iv);
    iv = setInterval(() => {
      st.secs = Math.round((Date.now() - t0) / 1000);
      const left = content[P()].secs - st.secs, el = $('#sp-timer');
      if (el) { el.textContent = left >= 0 ? fmtTime(left) : '+' + fmtTime(-left); el.style.color = left < 0 ? 'var(--red)' : ''; }
      if (left === 0) buzz([40, 60, 40]);
      if (left < -20) stopTalk();
    }, 500);
    rerender(true);
  }
  function stopAll() {
    clearInterval(iv);
    if (recog) { try { recog.onend = null; recog.stop(); } catch (e) { /* ignore */ } recog = null; }
    if (mr && mr.state !== 'inactive') { try { mr.stop(); } catch (e) { /* ignore */ } } else if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }
  function stopTalk() { st.secs = Math.round((Date.now() - t0) / 1000); st.phase = 'review'; stopAll(); addStudySeconds(0); buzz(10); rerender(true); }
  function saveRecording() {
    if (!st.blob && !st.tr) return;
    const rec = { id: Date.now(), at: today(), part: P(), lv, secs: st.secs, tr: st.tr, blob: st.blob || null };
    IDB.put('rec', rec).then(() => IDB.all('rec')).then(all => { all.sort((a, b) => b.id - a.id).slice(20).forEach(x => IDB.del('rec', x.id)); }).catch(() => {});
  }
  return page;
}

/* ============ placement test ============ */
function Placement({ taskId = null }) {
  const keys = PLACEMENT.map((_, i) => `pl:${i}`);
  return Quiz({
    title: '水平测试', keys, placement: true, skill: 'placement',
    onFinish: ({ okN, total, secs }) => {
      const band = okN <= 8 ? 'A2' : okN <= 15 ? 'B1' : okN <= 21 ? 'B2' : okN <= 26 ? 'B2+' : 'C1';
      S.placement.push({ at: today(), score: okN, total, level: band }); save();
      const r = taskId ? Engine.complete(taskId) : null;
      const rec = { A2: '先把基础打牢：按计划走，B2 First 可以考虑 11 月或 12 月场，C1 放到 2028。', B1: '标准路线：先 B2 First（7 月 29 日），暑假后冲 C1 Advanced（11 月）。', B2: '你已经接近 B2：先 B2 再 C1 很稳；3 月测评如果模考 ≥ 170，可以直接改冲 C1。', 'B2+': '起点不错：可以考虑直接冲 C1 Advanced（160–179 分也会拿到 B2 证书）。', C1: '你已经在 C1 门口：建议直接备考 C1 Advanced，专攻写作和 Use of English。' }[band];
      replaceTop(DonePage({ title: `大约 ${band}`, sub: `答对 ${okN}/${total} · 这只是粗略估计`, secs, r,
        extra: `<div class="card mt16"><h3>建议</h3><p>${esc(rec)}</p></div><div class="card"><h3>想要更准？</h3><p>做一次剑桥官方的免费测试（约 20 分钟）。</p><div class="btns"><button class="btn tint" data-act="ext" data-url="https://www.cambridgeenglish.org/test-your-english/general-english/">${icon('ext')} Cambridge Test your English</button></div></div>` }));
    },
  });
}

/* ============ mini mock (Reading & Use of English) ============ */
function MockIntro({ taskId = null }) {
  return {
    title: '迷你模考', short: '模考',
    render() {
      const lv = Engine.level();
      return `${largeTitle('迷你模考', 'Reading & Use of English')}
        <div class="banner"><span class="bi">${icon('clock')}</span><div>找一个安静的 45 分钟，一次做完。做完会估算一个剑桥分数（仅供参考），并记进「模考记录」。</div></div>
        ${MOCKS.map(m => `<div class="card"><h3>${esc(m.name)}</h3><p>${m.parts.map(x => 'Part ' + x.p).join(' · ')} · ${m.mins} 分钟${S.mocks.some(x => x.mid === m.id) ? ' · 做过' : ''}</p><div class="btns"><button class="btn ${m.lv === lv ? '' : 'tint'}" data-act="mk-go" data-id="${m.id}">开始 ${esc(m.lv)} 模考</button></div></div>`).join('')}
        ${sec('完整模考（官方免费样题）', group([
          row({ ic: 'ext', color: 'gray', t1: 'B2 First 官方样题', t2: '含听力音频和答案', act: 'ext', data: 'data-url="https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/preparation/"' }),
          row({ ic: 'ext', color: 'gray', t1: 'C1 Advanced 官方样题', t2: '含听力音频和答案', act: 'ext', data: 'data-url="https://www.cambridgeenglish.org/exams-and-tests/qualifications/advanced/preparation/"' }),
        ]))}`;
    },
    acts: { 'mk-go': el => push(MockTest({ m: MOCKS.find(x => x.id === el.dataset.id), taskId })) },
  };
}
const SCALE = { B2: [[0, 120], [40, 140], [60, 160], [80, 180], [100, 190]], C1: [[0, 140], [40, 160], [60, 180], [80, 200], [100, 210]] };
function toScale(pct, lv) { const pts = SCALE[lv]; for (let i = 1; i < pts.length; i++) if (pct <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return Math.round(y0 + (y1 - y0) * (pct - x0) / (x1 - x0)); } return pts[pts.length - 1][1]; }
function shuffleMock(m) {
  return Object.assign({}, m, { parts: m.parts.map((pt, pi) => {
    const key = gi => `${m.id}:${pi}:${gi}`;
    if (pt.type === 'mcc') return Object.assign({}, pt, { gaps: pt.gaps.map((g, gi) => { const p = permute(g[0], g[1], key(gi)); return [p.opts, p.ans]; }) });
    if (pt.type === 'rc') return Object.assign({}, pt, { qs: pt.qs.map((q, gi) => { const p = permute(q[1], q[2], key(gi)); return [q[0], p.opts, p.ans]; }) });
    return pt;
  }) });
}
function MockTest({ m, taskId = null }) {
  m = shuffleMock(m);
  const st = { ans: {}, done: false, t0: Date.now(), score: null };
  const clock = startClock();
  let iv = null;
  const gapId = (pi, gi) => `${pi}-${gi}`;
  const page = {
    title: m.name, immersive: true,
    render() {
      const body = m.parts.map((pt, pi) => {
        const head = `<div class="sh mt24"><h2>Part ${pt.p}</h2><span class="sub">${esc(pt.title)}</span></div><p class="qhelp">${esc(pt.instr)}</p>`;
        if (pt.type === 'kwt') return head + pt.items.map((x, gi) => { const v = st.ans[gapId(pi, gi)] || '', ok = st.done ? accepts(v, x[3].split('|')) : null; return `<div class="qbox mt12"><div class="s1">${gi + 1}. ${esc(x[0])}</div><span class="key">${esc(x[1])}</span><div>${esc(x[2]).replace(/_{3,}/, '<b>______</b>')}</div><input class="field mt8" data-g="${gapId(pi, gi)}" value="${esc(v)}" ${st.done ? 'disabled' : ''} autocomplete="off" autocapitalize="off" spellcheck="false">${st.done ? `<div class="small mt8 ${ok ? 't-green' : 't-red'}">${ok ? '正确' : '答案：' + esc(x[3].split('|')[0])}</div>` : ''}</div>`; }).join('');
        if (pt.type === 'rc') return head + `<div class="card"><h3>${esc(pt.heading || '')}</h3><div class="prose" style="font-size:16.5px">${pt.text.split('\n').filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}</div></div>` + pt.qs.map((q, gi) => { const k = gapId(pi, gi), a = st.ans[k]; return `<div class="card"><h3 style="font-weight:600">${gi + 1}. ${esc(q[0])}</h3><div class="opts" style="margin-top:10px">${q[1].map((o, j) => { let c = ''; if (st.done) { if (j === q[2]) c = 'ok'; else if (j === +a) c = 'bad'; } else if (a != null && +a === j) c = 'ok'; return `<button class="opt ${c}" data-act="mk-opt" data-k="${k}" data-o="${j}" ${st.done ? 'disabled' : ''} style="box-shadow:none;background:var(--bg3)"><span class="ol">${LETTERS[j]}</span><span>${esc(o)}</span></button>`; }).join('')}</div></div>`; }).join('');
        let gi = 0;
        const text = esc(pt.text).replace(/\[(\d+)\]/g, () => {
          const i = gi++, k = gapId(pi, i), v = st.ans[k] || '', g = pt.gaps[i];
          if (pt.type === 'mcc') {
            const ok = st.done ? +v === g[1] && v !== '' : null;
            return `<select data-g="${k}" ${st.done ? 'disabled' : ''} style="font-size:16px;border-radius:8px;border:0;background:${st.done ? (ok ? 'color-mix(in srgb,var(--green) 20%,transparent)' : 'color-mix(in srgb,var(--red) 16%,transparent)') : 'var(--fill)'};padding:3px 6px;max-width:44vw"><option value="">(${i + 1}) …</option>${g[0].map((o, j) => `<option value="${j}" ${v !== '' && +v === j ? 'selected' : ''}>${LETTERS[j]} ${esc(o)}</option>`).join('')}</select>${st.done && !ok ? `<b class="t-green small"> ${esc(g[0][g[1]])}</b>` : ''}`;
          }
          const answers = (pt.type === 'wf' ? g[1] : g).split('|'), ok = st.done ? accepts(v, answers) : null;
          return `<input data-g="${k}" value="${esc(v)}" placeholder="(${i + 1})" ${st.done ? 'disabled' : ''} autocomplete="off" autocapitalize="off" spellcheck="false" style="width:${pt.type === 'wf' ? 128 : 96}px;font-size:16px;border:0;border-bottom:2px solid ${st.done ? (ok ? 'var(--green)' : 'var(--red)') : 'var(--blue)'};background:transparent;text-align:center;padding:1px 2px">${pt.type === 'wf' ? `<span class="stem">${esc(g[0])}</span>` : ''}${st.done && !ok ? `<b class="t-green small"> ${esc(answers[0])}</b>` : ''}`;
        });
        return head + `<div class="card"><div class="prose" style="font-size:16.5px;line-height:2.1">${text.split('\n').filter(Boolean).map((x, i) => i === 0 && !x.includes('<') ? `<h3 style="margin:0 0 6px;font-size:18px;line-height:1.4">${x}</h3>` : `<p>${x}</p>`).join('')}</div></div>`;
      }).join('');
      const res = st.done ? `<div class="card mt16" style="text-align:center"><div class="small">估算剑桥分数（仅供参考）</div><div style="font-size:48px;font-weight:800;letter-spacing:-.03em">${st.score.scale}</div><p>${st.score.okN}/${st.score.total} · ${st.score.pct}% · ${esc(m.lv === 'B2' ? 'B2 First 及格线 160，C1 证书 180' : 'C1 Advanced 及格线 180，160–179 拿 B2 证书')}</p><div class="mt12">${st.score.parts.map(x => `<div class="skill"><span>Part ${x.p}</span><div class="prog"><i style="width:${x.pct}%;background:${x.pct >= 60 ? 'var(--green)' : 'var(--orange)'}"></i></div><b>${x.ok}/${x.n}</b></div>`).join('')}</div></div>` : '';
      return `<div class="act-top"><button class="nb-close" data-act="act-close" aria-label="关闭">${icon('x')}</button><div style="flex:1;font-weight:650;font-size:16px">${esc(m.name)}</div><span class="cnt" id="mk-time">${fmtTime(m.mins * 60)}</span></div>
        ${res}${body}
        <div style="height:110px"></div><div class="dock"><div class="btns"><button class="btn" data-act="${st.done ? 'mk-close' : 'mk-submit'}">${st.done ? '完成' : '交卷'}</button></div></div>`;
    },
    mount(el) {
      $$('[data-g]', el).forEach(inp => { const ev = inp.tagName === 'SELECT' ? 'change' : 'input'; inp.addEventListener(ev, () => { st.ans[inp.dataset.g] = inp.value; }); });
      clearInterval(iv);
      const tick = () => { const s = Math.floor((Date.now() - st.t0) / 1000), left = m.mins * 60 - s, e = $('#mk-time'); if (e && !st.done) { e.textContent = left >= 0 ? fmtTime(left) : '+' + fmtTime(-left); e.style.color = left < 0 ? 'var(--red)' : ''; } };
      tick(); iv = setInterval(tick, 1000);
    },
    unmount() { clearInterval(iv); },
    acts: {
      'act-close': () => { clock.stop(); back(); },
      'mk-opt': el => { st.ans[el.dataset.k] = el.dataset.o; rerender(); },
      'mk-submit': () => {
        let okN = 0, total = 0; const parts = [];
        m.parts.forEach((pt, pi) => {
          let ok = 0, n = 0;
          const list = pt.type === 'kwt' ? pt.items : pt.type === 'rc' ? pt.qs : pt.gaps;
          list.forEach((g, gi) => {
            const v = st.ans[gapId(pi, gi)]; n++;
            let good = false;
            if (pt.type === 'mcc') good = v != null && v !== '' && +v === g[1];
            else if (pt.type === 'rc') good = v != null && +v === g[2];
            else if (pt.type === 'kwt') good = accepts(v, g[3].split('|'));
            else if (pt.type === 'wf') good = accepts(v, g[1].split('|'));
            else good = accepts(v, g.split('|'));
            if (good) ok++;
          });
          const w = pt.type === 'kwt' ? 2 : 1;
          okN += ok * w; total += n * w; parts.push({ p: pt.p, ok, n, pct: Math.round(ok / n * 100) });
        });
        const pct = Math.round(okN / total * 100);
        st.score = { okN, total, pct, scale: toScale(pct, m.lv), parts }; st.done = true;
        S.mocks.push({ id: Date.now().toString(36), mid: m.id, date: today(), name: m.name, lv: m.lv, ruoe: st.score.scale, overall: st.score.scale, auto: true, weak: parts.slice().sort((a, b) => a.pct - b.pct)[0] ? 'Part ' + parts.slice().sort((a, b) => a.pct - b.pct)[0].p : '' });
        recordAnswer('mock', pct >= 60); save();
        rerender(true);
      },
      'mk-close': () => { const secs = clock.stop(); const r = taskId ? Engine.complete(taskId, { score: st.score.pct / 100 }) : null; replaceTop(DonePage({ title: '模考完成', sub: `估算 ${st.score.scale} 分 · 已记入模考记录`, secs, r })); },
    },
    destroy() { clock.stop(); clearInterval(iv); },
  };
  return page;
}

/* ============ mock log + route decision (from the Excel's 模拟测试记录) ============ */
function MockLogPage({ taskId = null }) {
  const page = {
    title: '模考记录', short: '记录',
    render() {
      const list = S.mocks.slice().sort((a, b) => b.date.localeCompare(a.date));
      const last = list[0];
      let advice = '';
      if (last) {
        const sc = last.overall;
        advice = last.lv === 'C1' ? (sc >= 180 ? '已经在 C1 及格线以上，保持节奏。' : sc >= 170 ? '离 C1 只差一点：重点练写作和 Use of English。' : '先确保 B2（160+），C1 Advanced 160–179 分也会发 B2 证书。')
          : (sc >= 173 ? '建议「直接冲 C1」：B2 已经稳了。' : sc >= 160 ? '建议「先 B2 再 C1」：7 月拿 B2 保底。' : '建议「稳拿 B2」：先把 B2 First 考下来。');
      }
      return `${largeTitle('模考记录', '每次模考都记一笔')}
        ${last ? `<div class="card"><div class="small">最近一次 · ${fmtYMD(last.date)}</div><div class="bigprog"><b>${last.overall}</b><span class="muted">${esc(last.name)}</span></div><p>${esc(advice)}</p></div>` : `<div class="empty"><div class="ei">${icon('chart')}</div>还没有记录。做完迷你模考会自动记一笔，官方样题的成绩可以手动添加。</div>`}
        ${list.length > 1 ? sec('趋势', `<div class="card">${trendSVG(list.slice().reverse())}</div>`) : ''}
        ${sec('路线', group(Object.entries(ROUTES).map(([k, v]) => `<button class="row" data-act="ml-route" data-k="${k}"><span class="tx"><span class="t1">${esc(v.name)}</span><span class="t2">${esc(v.desc)}</span></span>${S.settings.route === k ? `<span class="t-blue" style="font-size:22px">${icon('check')}</span>` : ''}</button>`)))}
        ${sec('全部记录', list.length ? group(list.map(x => `<div class="row"><span class="tx"><span class="t1">${esc(x.name)}</span><span class="t2">${fmtYMD(x.date)}${x.weak ? ' · 最弱：' + esc(x.weak) : ''}${['read', 'ruoe', 'write', 'listen', 'speak'].filter(k => x[k]).length > 1 ? ' · ' + ['ruoe', 'write', 'listen', 'speak'].filter(k => x[k]).map(k => ({ ruoe: 'R&UoE', write: 'W', listen: 'L', speak: 'S' }[k] + ' ' + x[k])).join(' / ') : ''}</span></span><span class="val">${x.overall}</span><button class="nb-icon" style="color:var(--red)" data-act="ml-del" data-id="${x.id}" aria-label="删除">${icon('trash')}</button></div>`)) : '', '<button class="link" data-act="ml-add">添加</button>')}
        <div class="btns"><button class="btn tint" data-act="ml-add">${icon('plus')} 添加官方样题成绩</button>${taskId && !Engine.isTaskDone(taskId) ? '<button class="btn" data-act="ml-done">完成</button>' : ''}</div>`;
    },
    acts: {
      'ml-route': el => { S.settings.route = el.dataset.k; if (el.dataset.k === 'c1') { const b2 = S.settings.exams.find(e => e.level === 'B2'); if (b2) b2.on = false; } if (el.dataset.k === 'b2') { const c1 = S.settings.exams.find(e => e.level === 'C1'); if (c1) c1.on = false; } if (el.dataset.k === 'auto') S.settings.exams.forEach(e => { e.on = true; }); save(); toast('路线已更新：' + ROUTES[el.dataset.k].name, 'checkC'); rerender(); },
      'ml-del': el => { S.mocks = S.mocks.filter(x => x.id !== el.dataset.id); save(); rerender(); },
      'ml-add': () => addMockSheet(() => rerender()),
      'ml-done': () => { Engine.complete(taskId); toast('已完成', 'checkC'); back(); },
    },
  };
  return page;
}
function addMockSheet(after) {
  const f = (k, l, ph) => `<label class="row"><span class="tx"><span class="t1">${l}</span></span><input data-k="${k}" type="number" inputmode="numeric" min="80" max="230" placeholder="${ph}" style="width:96px;background:var(--fill);border:0;border-radius:8px;padding:8px;font-size:16px;text-align:right"></label>`;
  openSheet({
    title: '添加模考成绩',
    html: `<div class="group"><label class="row"><span class="tx"><span class="t1">日期</span></span><input data-k="date" type="date" value="${today()}"></label>
      <label class="row"><span class="tx"><span class="t1">考试</span></span><select data-k="lv"><option value="B2">B2 First</option><option value="C1">C1 Advanced</option></select></label>
      <label class="row"><span class="tx"><span class="t1">哪套题</span></span><input data-k="name" placeholder="官方样题 1" style="width:150px;background:var(--fill);border:0;border-radius:8px;padding:8px;font-size:16px"></label></div>
      <p class="foot">填剑桥分数（B2: 140–190，C1: 160–210）。只填做了的部分。</p>
      <div class="group mt12">${f('ruoe', 'Reading & Use of English', '170')}${f('write', 'Writing', '')}${f('listen', 'Listening', '')}${f('speak', 'Speaking', '')}</div>
      <div class="group mt12"><label class="row"><span class="tx"><span class="t1">最弱的地方</span></span><input data-k="weak" placeholder="例如 Part 4" style="width:150px;background:var(--fill);border:0;border-radius:8px;padding:8px;font-size:16px"></label></div>
      <div class="btns"><button class="btn" data-act="ms-save">保存</button></div>`,
    acts: {
      'ms-save': (el) => {
        const body = el.closest('.sheet-body'), v = k => { const x = $(`[data-k="${k}"]`, body); return x ? x.value.trim() : ''; };
        const nums = ['ruoe', 'write', 'listen', 'speak'].map(k => +v(k)).filter(n => n > 0);
        if (!nums.length) { toast('至少填一个分数'); return; }
        S.mocks.push({ id: Date.now().toString(36), date: v('date') || today(), lv: v('lv'), name: v('name') || (v('lv') === 'C1' ? 'C1 Advanced 模考' : 'B2 First 模考'), ruoe: +v('ruoe') || null, write: +v('write') || null, listen: +v('listen') || null, speak: +v('speak') || null, overall: Math.round(nums.reduce((a, b) => a + b, 0) / nums.length), weak: v('weak') });
        save(); closeSheet(); setTimeout(after, 260);
      },
    },
  });
}
function trendSVG(list) {
  const W = 320, H = 120, pad = 22, ys = list.map(x => x.overall), lo = Math.min(...ys, 150) - 5, hi = Math.max(...ys, 190) + 5;
  const X = i => pad + (W - 2 * pad) * (list.length === 1 ? 0.5 : i / (list.length - 1)), Y = v => H - pad - (H - 2 * pad) * (v - lo) / (hi - lo);
  const line = list.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x.overall).toFixed(1)}`).join('');
  const ref = v => `<line x1="${pad}" x2="${W - pad}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--sep)" stroke-dasharray="3 4"/><text x="${W - pad}" y="${Y(v) - 4}" text-anchor="end" font-size="10" fill="var(--label2)">${v}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="模考分数趋势">${ref(160)}${ref(180)}<path d="${line}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>${list.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.overall)}" r="4" fill="var(--blue)"/>`).join('')}</svg>`;
}

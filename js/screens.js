'use strict';
/* ============ TODAY ============ */
TABS.today = {
  title: '今天', short: '今天',
  render() {
    const d = today(), ph = Engine.phase(d), w = Engine.week(d), pr = Engine.progress(d), sk = Engine.streak();
    const ex = Engine.nextExam(d), light = Engine.light(d), tasks = Engine.tasks(d), allDone = tasks.every(t => t.done);
    const eyebrow = `${fmtMD(d)} ${fmtWD(d)} · ${w >= 1 ? '第 ' + w + ' 周 · ' + ph.name : ph.name}`;
    const mon = addDays(d, -((parseD(d).getDay() + 6) % 7));
    const week = Array.from({ length: 7 }, (_, i) => { const x = addDays(mon, i), r = S.days[x]; const cls = r && r.done ? 'done' : r && r.frozen ? 'frozen' : r && Object.keys(r.t || {}).length ? 'part' : ''; return `<div class="wd ${cls} ${x === d ? 'today' : ''}"><span>${WD[parseD(x).getDay()]}</span><span class="dot">${r && r.frozen ? icon('snow') : icon('check')}</span></div>`; }).join('');
    const banners = [];
    if (ph.id === 'p0') banners.push(['blue', 'sparkles', `<b>欢迎！</b>今天先做水平测试、背第一组单词、听一集播客。明天（周一）正式开始第 1 周。`]);
    if (light) banners.push(['teal', 'moon', `<b>${esc(light.label)} · 轻量模式</b>：每天 10 分钟复习单词 + 听一集，保住连胜就好。`]);
    if (ph.id === 'cp') banners.push(['orange', 'seal', `<b>阶段测评周。</b>这周的结果决定路线：先 B2 再 C1，还是直接冲 C1。`]);
    MILESTONES.filter(m => /报名/.test(m.title)).forEach(m => { const n = diffDays(d, m.date); if (n >= 0 && n <= 21) banners.push(['orange', 'calendar', `<b>${esc(m.title)}</b>：还有 ${n} 天。${esc(m.sub)}`]); });
    if (Widget.stale()) banners.push(['orange', 'flame', `<b>今天完成了！</b>桌面小组件还不知道。<button class="link" data-act="wg-auto" style="color:var(--blue);font-weight:600">更新小组件 ›</button>`]);
    else if (Widget.android() && isStandalone() && !Widget.linked() && !S.settings.uiHints.widget) banners.push(['orange', 'flame', `<b>把连胜放到手机桌面</b>，没学时准时提醒你。<button class="link" data-act="go-widget" style="color:var(--blue);font-weight:600">桌面小组件 ›</button>`]);
    if (!isStandalone() && !S.settings.uiHints.install) banners.push(['blue', 'phone', `<b>装到手机桌面</b>，息屏也能继续听。<button class="link" data-act="go-install" style="color:var(--blue);font-weight:600">怎么装 ›</button>`]);
    const focus = [];
    const g = Engine.grammarTopic(d);
    if (!light && ph.id !== 'p0') {
      focus.push(row({ ic: 'puzzle', color: 'teal', t1: g ? g.t : '语法复习', t2: g ? g.en : '混合复习学过的语法点', act: 'focus-grammar', val: '语法' }));
      focus.push(row({ ic: 'pencil', color: 'orange', t1: GENRES[Engine.genre(d)].name, t2: '本周写作文体 · ' + Engine.level(d), act: 'focus-writing', val: '写作' }));
      focus.push(row({ ic: 'mic', color: 'red', t1: 'Part ' + Engine.speakingPart(d), t2: SPEAK_PART_NAMES[Engine.speakingPart(d)], act: 'focus-speaking', val: '口语' }));
    }
    return `${largeTitle('今天', eyebrow, `<button class="hdr-btn" data-act="go-remind" aria-label="提醒设置">${icon('bell')}</button>`)}
      <div class="card">
        <div class="hero"><div class="rings">${ringsSVG(pr.rings)}</div>
          <div class="ringleg">
            <div class="rl"><span class="rk" style="color:var(--r1)">今日任务</span><span class="rv">${pr.done}<small>/${pr.total}</small></span></div>
            <div class="rl"><span class="rk" style="color:var(--r2)">单词</span><span class="rv">${Engine.isTaskDone('words') ? '完成' : `${pr.words}<small>/${pr.wTarget}</small>`}</span></div>
            <div class="rl"><span class="rk" style="color:var(--r3)">学习</span><span class="rv">${pr.mins}<small>/${pr.goal} 分钟</small></span></div>
          </div></div>
        <div class="pills">
          <span class="pill fire">${icon('flame')} ${sk.n ? `连续 ${sk.n} 天` : '开始连胜'}</span>
          ${S.freezes ? `<span class="pill" style="color:var(--cyan)">${icon('snow')} 保护卡 ×${S.freezes}</span>` : ''}
          ${ex ? `<span class="pill exam">${icon('trophy')} ${esc(ex.name)} · ${diffDays(d, ex.date) === 0 ? '今天' : diffDays(d, ex.date) + ' 天'}</span>` : ''}
        </div>
        <div class="week">${week}</div>
      </div>
      <div style="height:18px"></div>
      ${banners.map(([c, ic, h]) => `<div class="banner ${c}"><span class="bi">${icon(ic)}</span><div>${h}</div></div>`).join('')}
      ${sec(allDone ? '今日任务 · 已完成' : '今日任务', `<div class="group">${tasks.map(t => `<button class="task ${t.done ? 'done' : ''}" data-act="task" data-id="${esc(t.id)}"><span class="ico c-${t.color}">${icon(t.ic)}</span><span class="tx"><div class="t1">${esc(t.title)}</div><div class="t2">${esc(t.sub)}</div></span>${t.done ? `<span class="ok">${icon('check')}</span>` : `<span class="mins">${t.mins ? t.mins + ' 分钟' : ''}</span>`}</button>`).join('')}</div>`, `<span class="sub">约 ${tasks.reduce((a, t) => a + (t.mins || 0), 0)} 分钟</span>`)}
      ${allDone ? `<div class="banner green"><span class="bi">${icon('checkC')}</span><div><b>今天的目标完成了！</b>连续 ${sk.n} 天。想多学的话，下面随便挑。</div></div>` : ''}
      ${sec('还想多学？', group([
        row({ ic: 'cards', color: 'indigo', t1: '再学 10 个新词', t2: `已学 ${Words.stats().learned} 个`, act: 'x-words' }),
        row({ ic: 'headphones', color: 'purple', t1: Player.ep ? '继续听：' + esc(Player.ep.t) : '再听一集播客', t2: Player.ep ? esc((Player.show && Player.show.name) || '') : '6 Minute English、TED、Short Wave…', act: 'x-listen' }),
        row({ ic: 'globe', color: 'green', t1: '今日维基百科文章', t2: 'C1 阅读 · 点词查释义', act: 'x-wiki' }),
        row({ ic: 'swap', color: 'blue', t1: 'Use of English 练习', t2: '四种题型随便练', act: 'x-uoe' }),
        row({ ic: 'pencil', color: 'orange', t1: '写一整篇作文', t2: `${GENRES[Engine.genre(d)].name} · 写完让 Claude 批改`, act: 'x-write' }),
      ]))}
      ${focus.length ? sec('本周重点', group(focus)) : ''}`;
  },
  mount(el) {
    animateRings(el);
    if (PENDING_CELEBRATE) { const r = PENDING_CELEBRATE; PENDING_CELEBRATE = null; setTimeout(() => celebrateDay(r), 420); }
  },
  acts: {
    task: el => { const t = Engine.tasks().find(x => x.id === el.dataset.id); if (t) openTask(t); },
    'go-remind': () => push(ReminderPage()),
    'go-install': () => push(InstallPage()),
    'go-widget': () => push(WidgetPage()),
    'wg-auto': () => { Widget.sync(false); setTimeout(rerender, 600); },
    'x-words': () => push(WordsSession({ extraNew: 10, title: '多学 10 个' })),
    'x-listen': () => { if (Player.ep) openPlayer(); else push(PodcastsHub()); },
    'x-wiki': () => push(WikiReader({})),
    'x-uoe': () => push(UoEHub()),
    'x-write': () => push(Writing({ genre: Engine.genre(), timed: false })),
    'focus-grammar': () => { const g = Engine.grammarTopic(); push(g ? GrammarLesson({ g }) : GrammarHub()); },
    'focus-writing': () => push(WritingHub()),
    'focus-speaking': () => push(Speaking({ part: Engine.speakingPart() })),
  },
};
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

/* ============ PLAN ============ */
TABS.plan = {
  title: '计划', short: '计划', examTab: null,
  render() {
    const d = today(), ph = Engine.phase(d), w = Math.max(0, Engine.week(d)), total = Engine.week(PHASES[PHASES.length - 1].to);
    const exams = Engine.exams(), lv = Engine.level(d);
    const et = this.examTab || (lv === 'C1' ? 'C1' : 'B2'), info = EXAM_INFO[et];
    const dayRows = [1, 2, 3, 4, 5, 6, 0].map(wd => `<tr><td>周${WD[wd]}</td><td>${DAY_TEMPLATE[wd].map(k => { const [kind, arg] = k.split(':'); return kind === 'listen' ? '听力（' + (PODCASTS.find(p => p.id === (PODCAST_SLOTS[ph.id] || PODCAST_SLOTS.p1)[arg]) || PODCASTS[0]).name + '）' : TASK_META[kind].t; }).join(' · ')}</td><td>${DAY_TEMPLATE[wd].reduce((a, k) => a + (TASK_META[k.split(':')[0]].m || 0), 0)}′</td></tr>`).join('');
    const nextW = (k) => { const dd = addDays(d, 7 * k); const g = Engine.grammarTopic(dd); return `<div class="card"><div class="small">${k ? '下周' : '本周'} · 第 ${Engine.week(dd)} 周 · ${fmtMD(addDays(dd, -((parseD(dd).getDay() + 6) % 7)))} 起</div>
      <table class="tbl mt8"><tr><td>语法</td><td style="text-align:left;white-space:normal;color:var(--label)">${g ? esc(g.t) : '复习'}</td><td></td></tr><tr><td>写作</td><td style="text-align:left;color:var(--label)">${esc(GENRES[Engine.genre(dd)].name)}</td><td></td></tr><tr><td>口语</td><td style="text-align:left;color:var(--label)">Part ${Engine.speakingPart(dd)}</td><td></td></tr><tr><td>等级</td><td style="text-align:left;color:var(--label)">${Engine.level(dd)}${Engine.light(dd) ? ' · 有轻量日' : ''}</td><td></td></tr></table></div>`; };
    return `${largeTitle('计划', '2026 年 12 月 → 2027 年 12 月')}
      <div class="card"><h3>目标：2027 年底前拿下 Cambridge B2，冲 C1</h3><p>${esc(ROUTES[S.settings.route].name)} · ${esc(ROUTES[S.settings.route].desc)}</p>
        <div class="bigprog"><b>${w}</b><span class="muted">/ ${total} 周 · ${Math.round(w / total * 100)}%</span></div><div class="prog"><i style="width:${Math.round(w / total * 100)}%"></i></div>
        <div class="group mt16" style="box-shadow:none;background:var(--bg3)">${exams.map(e => `<div class="row" style="background:transparent"><span class="ico c-${e.level === 'C1' ? 'indigo' : 'blue'}">${icon('trophy')}</span><span class="tx"><span class="t1">${esc(e.name)}</span><span class="t2">${fmtYMD(e.date)} · ${esc(e.note || '')}</span></span><span class="val">${diffDays(d, e.date) >= 0 ? diffDays(d, e.date) + ' 天' : '已考'}</span></div>`).join('') || '<div class="row"><span class="tx"><span class="t1">还没有设置考试日期</span></span></div>'}</div>
        <div class="btns"><button class="btn tint" data-act="go-exams">调整考试日期和路线</button></div></div>
      ${sec('现在：' + esc(ph.name), `<div class="card"><p style="color:var(--label)">${esc(ph.goal)}</p><ul style="margin:10px 0 0;padding-left:20px;color:var(--label2);font-size:15px">${ph.focus.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>`, `<span class="sub">${fmtMD(ph.from)} – ${fmtMD(ph.to)}</span>`)}
      ${sec('每周主题', nextW(0) + nextW(1))}
      ${sec('每天 20 分钟', `<div class="card"><table class="tbl">${dayRows}</table><p class="small mt8">单词每天都有（约 5 分钟），另外两项按星期轮换。期末周和节假日自动变成 10 分钟的轻量模式。</p></div>`)}
      ${sec('为什么这样安排', group([row({ ic: 'bulb', color: 'yellow', t1: '8 个有研究支持的学习方法', t2: '间隔重复、主动回忆、交错练习、影子跟读……', act: 'go-methods' })]))}
      ${sec('阶段', `<div class="tl">${PHASES.map(p => { const cls = d > p.to ? 'past' : d >= p.from ? 'now' : ''; return `<div class="tl-i ${cls}"><div class="d">${fmtMD(p.from)} – ${fmtMD(p.to)}</div><div class="n">${esc(p.name)} <span class="small">${esc(p.en)}</span></div><div class="g">${esc(p.goal)}</div></div>`; }).join('')}</div>`)}
      ${sec('关键日期', group(MILESTONES.map(m => { const n = diffDays(d, m.date); return `<div class="row"><span class="ico ${n < 0 ? 'c-green' : 'c-gray'}">${icon(n < 0 ? 'check' : 'calendar')}</span><span class="tx"><span class="t1">${esc(m.title)}</span><span class="t2">${fmtYMD(m.date)} · ${esc(m.sub)}</span></span><span class="val">${n < 0 ? '' : n === 0 ? '今天' : n + ' 天'}</span></div>`; })))}
      ${sec('考试介绍', `<div class="seg" style="margin-bottom:12px"><button class="${et === 'B2' ? 'on' : ''}" data-act="ex-tab" data-k="B2">B2 First</button><button class="${et === 'C1' ? 'on' : ''}" data-act="ex-tab" data-k="C1">C1 Advanced</button></div>
        ${info.papers.map(p => `<div class="card"><h3>${esc(p.name)}</h3><p>${esc(p.time)} · ${esc(p.detail)}</p><table class="tbl mt8">${p.parts.map(x => `<tr><td>${esc(x[0])}</td><td style="text-align:left;white-space:normal;color:var(--label)">${esc(x[1])}</td><td>${esc(x[2])}</td></tr>`).join('')}</table></div>`).join('')}
        <div class="card"><h3>分数 · Cambridge English Scale ${esc(info.scale)}</h3><table class="tbl mt8">${info.grades.map(g => `<tr><td>${esc(g[0])}</td><td style="text-align:left;color:var(--label)">${esc(g[1])}</td><td>${esc(g[2])}</td></tr>`).join('')}</table><p class="small mt8">四项技能（阅读、Use of English、写作、听力、口语）各占 20%。成绩：机考约 2–3 周，纸笔约 4–6 周。</p></div>`)}
      <p class="small center">考试日期来自剑桥 2027 年纸笔考时间表；机考场次由考点决定，报名前请向巴塞罗那的考点确认。</p>`;
  },
  acts: { 'go-exams': () => push(ExamSettings()), 'go-methods': () => push(MethodsPage()), 'ex-tab': el => { TABS.plan.examTab = el.dataset.k; rerender(); } },
};

/* ============ LIBRARY ============ */
const LIB = [
  ['podcasts', 'headphones', 'purple', '播客', 'BBC · TED · NPR'],
  ['words', 'cards', 'indigo', '单词', '间隔重复'],
  ['grammar', 'puzzle', 'teal', '语法', '34 个专题'],
  ['uoe', 'swap', 'blue', 'Use of English', 'Part 1–4'],
  ['reading', 'book', 'green', '阅读', '真题风格 + 维基'],
  ['dictation', 'waveform', 'orange', '听写', '朗读 · 对比'],
  ['writing', 'pencil', 'orange', '写作', '五种文体'],
  ['speaking', 'mic', 'red', '口语', '录音 · 转文字'],
  ['mock', 'seal', 'indigo', '模考', '限时 · 估分'],
  ['placement', 'gauge', 'green', '水平测试', '30 题'],
];
TABS.library = {
  title: '资源', short: '资源',
  render() {
    return `${largeTitle('资源', '完成任务后，想学多少学多少')}
      ${Player.ep ? `<button class="card" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;margin-bottom:22px" data-act="player-open"><img src="${esc(Player.ep.art || (Player.show && Player.show.art) || 'icons/icon-192.png')}" alt="" style="width:56px;height:56px;border-radius:10px;object-fit:cover"><span class="tx" style="flex:1;min-width:0"><span class="small">继续收听</span><div style="font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(Player.ep.t)}</div><span class="small">${esc((Player.show && Player.show.name) || '')}</span></span><span class="t-blue" style="font-size:28px">${icon('play')}</span></button>` : ''}
      ${sec('播客', `<div class="covers">${Podcasts.all().map(p => { const art = Podcasts.art(p.id) || p.art; return `<button class="cover" data-act="lib-show" data-id="${esc(p.id)}">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : `<div class="ph-art c-purple">${icon('headphones')}</div>`}<div class="cn">${esc(p.name)}</div><div class="cb">${esc(p.lv || p.by || '')}</div></button>`; }).join('')}</div>`, '<button class="link" data-act="lib-go" data-k="podcasts">全部</button>')}
      ${sec('练习', `<div class="grid2">${LIB.filter(x => x[0] !== 'podcasts').map(([k, ic, c, t, s]) => `<button class="tile" data-act="lib-go" data-k="${k}"><span class="ico c-${c}">${icon(ic)}</span><span class="tt">${esc(t)}</span><span class="ts">${esc(s)}</span></button>`).join('')}</div>`)}
      ${sec('外部资源', group(LINKS.slice(0, 5).map(l => row({ ic: 'ext', color: 'gray', t1: esc(l[0]), t2: esc(l[1]), act: 'ext', data: `data-url="${esc(l[2])}"` })).concat([row({ ic: 'link', color: 'blue', t1: '全部链接', t2: '官方样题、词典、语言交换…', act: 'lib-go', data: 'data-k="links"' })])))}`;
  },
  mount(el) { Podcasts.all().forEach(p => { if (!Podcasts.cached(p.id)) Podcasts.load(p.id).then(() => { if (topPage() === TABS.library) { const img = $(`.cover[data-id="${p.id}"]`, el); if (img && Podcasts.art(p.id)) img.firstElementChild.outerHTML = `<img src="${esc(Podcasts.art(p.id))}" alt="">`; } }).catch(() => {}); }); },
  acts: {
    'lib-show': el => push(ShowPage(el.dataset.id)),
    'lib-go': el => {
      const k = el.dataset.k;
      const map = { podcasts: PodcastsHub, words: WordsHub, grammar: GrammarHub, uoe: UoEHub, reading: ReadingHub, writing: WritingHub, speaking: SpeakingHub, links: LinksPage, mock: () => MockIntro({}), placement: () => Placement({}), dictation: () => Dictation({ n: 8 }) };
      if (map[k]) push(map[k]());
    },
  },
};
const LINKS = [
  ['Cambridge · B2 First 备考', '官方样题、听力音频、评分标准', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/preparation/'],
  ['Cambridge · C1 Advanced 备考', '官方样题、听力音频、评分标准', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/advanced/preparation/'],
  ['Write & Improve', '剑桥官方免费写作批改', 'https://writeandimprove.com/'],
  ['Cambridge Test your English', '免费水平测试', 'https://www.cambridgeenglish.org/test-your-english/general-english/'],
  ['BBC Learning English', '6 Minute English 文字稿和练习', 'https://www.bbc.co.uk/learningenglish'],
  ['British Council LearnEnglish', 'B1–C1 语法讲解和练习', 'https://learnenglish.britishcouncil.org/free-resources/grammar'],
  ['Cambridge Dictionary', '英汉双解、发音', 'https://dictionary.cambridge.org/dictionary/english-chinese-simplified/'],
  ['YouGlish', '看真人在视频里怎么读这个词', 'https://youglish.com/'],
  ['Tandem', '语言交换：你教中文/西语，对方陪你练英语', 'https://www.tandem.net/'],
  ['Cambridge 考试日期', '2027 年纸笔考时间表', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/exam-dates/'],
  ['找考点', '在 Barcelona 附近找授权考点', 'https://www.cambridgeenglish.org/find-a-centre/find-an-exam-centre/'],
];
function LinksPage() { return { title: '外部资源', short: '链接', render() { return `${largeTitle('外部资源')}${group(LINKS.map(l => row({ ic: 'ext', color: 'gray', t1: esc(l[0]), t2: esc(l[1]), act: 'ext', data: `data-url="${esc(l[2])}"` })))}`; } }; }

function PodcastsHub() {
  const st = { q: '', results: null, busy: false };
  return {
    title: '播客', short: '播客',
    render() {
      return `${largeTitle('播客', '点开就听 · 息屏继续')}
        ${group(Podcasts.all().map(p => { const art = Podcasts.art(p.id) || p.art; return `<button class="row ic" data-act="lib-show" data-id="${esc(p.id)}">${art ? `<img src="${esc(art)}" alt="" style="width:48px;height:48px;border-radius:9px;object-fit:cover;flex:none">` : `<span class="ico c-purple" style="width:48px;height:48px;border-radius:9px">${icon('headphones')}</span>`}<span class="tx"><span class="t1">${esc(p.name)}</span><span class="t2">${p.lv ? `<span class="lvl">${esc(p.lv)}</span>` : ''}${esc(p.len || p.by || '')}${p.custom ? ' · 我的订阅' : ''}</span></span><span class="chev">${icon('chevR')}</span></button>`; }))}
        ${sec('搜索更多播客', `<div class="card"><div style="display:flex;gap:8px"><input id="pc-q" class="field" placeholder="例如 Luke's English Podcast" value="${esc(st.q)}" enterkeyhint="search"><button class="btn sm" style="height:46px" data-act="pc-search">${icon('search')}</button></div>${st.busy ? '<div class="spin"></div>' : ''}${st.results ? (st.results.length ? `<div class="group mt12" style="box-shadow:none">${st.results.map((r, i) => `<div class="row"><img src="${esc(r.art)}" alt="" style="width:44px;height:44px;border-radius:8px;object-fit:cover;flex:none"><span class="tx"><span class="t1" style="font-size:15.5px">${esc(r.name)}</span><span class="t2">${esc(r.by)}</span></span><button class="btn sm tint" data-act="pc-sub" data-i="${i}">${S.pod.subs.some(x => x.itunes === r.itunes) ? '已订阅' : '订阅'}</button></div>`).join('')}</div>` : '<p class="muted mt12">没找到。</p>') : ''}</div>`)}`;
    },
    mount(el) { const q = $('#pc-q', el); if (q) { q.addEventListener('input', () => { st.q = q.value; }); q.addEventListener('keydown', e => { if (e.key === 'Enter') this.acts['pc-search'](); }); } },
    acts: {
      'lib-show': el => push(ShowPage(el.dataset.id)),
      'pc-search': async () => { if (!st.q.trim()) return; st.busy = true; rerender(); try { st.results = await Podcasts.search(st.q.trim()); } catch (e) { toast('搜索失败：' + e.message, 'info'); st.results = []; } st.busy = false; rerender(); },
      'pc-sub': el => { const r = st.results[+el.dataset.i]; if (!r || S.pod.subs.some(x => x.itunes === r.itunes)) return; S.pod.subs.push(r); save(); toast('已订阅：' + r.name, 'checkC'); rerender(); },
    },
  };
}
function ShowPage(id) {
  const p = Podcasts.get(id) || PODCASTS[0];
  const st = { data: Podcasts.cached(p.id), err: null, started: false, n: 20 };
  const page = {
    title: p.name, short: '播客',
    render() {
      const art = (st.data && st.data.show.art) || p.art || '';
      return `<div class="show-head" style="margin-top:6px">${art ? `<img src="${esc(art)}" alt="">` : `<span class="ico c-purple" style="width:96px;height:96px;border-radius:14px;display:grid;place-items:center;color:#fff;font-size:40px">${icon('headphones')}</span>`}<div><h1 class="lt" style="font-size:24px">${esc(p.name)}</h1><p>${esc(p.by || '')}</p><p>${p.lv ? `<span class="lvl">${esc(p.lv)}</span>` : ''}${esc(p.len || '')}</p></div></div>
        ${p.desc ? `<p class="muted">${esc(p.desc)}</p>` : ''}${p.tip ? `<div class="banner mt12"><span class="bi">${icon('bulb')}</span><div>${esc(p.tip)}</div></div>` : ''}
        ${!st.data && !st.err ? '<div class="spin"></div>' : ''}${st.err && !st.data ? `<div class="banner orange"><span class="bi">${icon('info')}</span><div>加载失败：${esc(st.err)} <button class="link" style="color:var(--blue)" data-act="sp-retry">重试</button></div></div>` : ''}
        ${st.data ? sec('单集', group(st.data.eps.slice(0, st.n).map(e => epRow(e, 'sh-play')))) : ''}
        ${st.data && st.data.eps.length > st.n ? `<div class="btns"><button class="btn gray" data-act="sh-more">显示更多</button></div>` : ''}
        ${p.custom ? `<div class="btns"><button class="btn red" data-act="sh-unsub">取消订阅</button></div>` : ''}`;
    },
    mount() { if (!st.started) { st.started = true; Podcasts.load(p.id).then(d => { st.data = d; }).catch(e => { st.err = e.message; }).finally(() => { if (topPage() === page) rerender(); }); } },
    acts: {
      'sh-play': el => { const e = st.data.eps.find(x => x.id === el.dataset.id); if (e) { Player.load(e, { name: p.name, art: st.data.show.art }); toast('开始播放', 'headphones'); } },
      'sh-more': () => { st.n += 20; rerender(); },
      'sp-retry': () => { st.err = null; st.started = false; rerender(); },
      'sh-unsub': () => { S.pod.subs = S.pod.subs.filter(x => x.id !== p.id); save(); back(); },
    },
  };
  return page;
}

function WordsHub() {
  return {
    title: '单词', short: '单词',
    render() {
      const s = Words.stats(), due = Words.dueList().length, unlocked = Words.unlockedDecks().map(d => d.id);
      return `${largeTitle('单词', '间隔重复：记得越牢，间隔越长')}
        <div class="stats3"><div class="stat"><b>${s.learned}</b><span>已学</span></div><div class="stat"><b>${s.mature}</b><span>牢固</span></div><div class="stat"><b>${due}</b><span>今天到期</span></div></div>
        <div class="btns two"><button class="btn" data-act="wh-review" ${due ? '' : 'disabled'}>复习到期 ${due}</button><button class="btn tint" data-act="wh-new">学 10 个新词</button></div>
        ${sec('词库', group(VOCAB.map(dk => { const n = dk.items.filter((_, i) => S.srs[`${dk.id}:${i}`]).length; return row({ ic: unlocked.includes(dk.id) ? 'cards' : 'clock', color: unlocked.includes(dk.id) ? 'indigo' : 'gray', t1: esc(dk.name), t2: `${esc(dk.desc)} · ${unlocked.includes(dk.id) ? '已开放' : '之后开放'}`, val: `${n}/${dk.items.length}`, act: 'wh-deck', data: `data-id="${dk.id}"` }); }).concat([row({ ic: 'star', color: 'orange', t1: '我的单词', t2: '阅读、听力里加进来的词', val: S.myWords.length, act: 'wh-mine' })])))}
        <p class="foot">新词按计划从已开放的词库里轮流出：B2 话题词、短语动词、搭配先开放；词形变化和学术词从第二阶段开始；C1 词库在切换到 C1 后开放。</p>`;
    },
    acts: {
      'wh-review': () => push(WordsSession({ extraNew: 0, title: '复习' })),
      'wh-new': () => push(WordsSession({ extraNew: 10, title: '新词' })),
      'wh-deck': el => push(DeckPage(el.dataset.id)),
      'wh-mine': () => push(MyWordsPage()),
    },
  };
}
function DeckPage(id) {
  const dk = VOCAB.find(x => x.id === id); const st = { q: '' };
  return {
    title: dk.name, short: '词库',
    render() {
      const q = st.q.toLowerCase();
      const items = dk.items.map((x, i) => ({ x, i })).filter(({ x }) => !q || x[0].toLowerCase().includes(q) || x[2].includes(q));
      return `${largeTitle(esc(dk.name), esc(dk.desc))}<input id="dk-q" class="field" placeholder="搜索" value="${esc(st.q)}" style="margin-bottom:14px">
        ${group(items.slice(0, 200).map(({ x, i }) => { const r = S.srs[`${dk.id}:${i}`]; return `<button class="row" data-act="dk-say" data-w="${esc(x[0])}"><span class="tx"><span class="t1">${esc(x[0])} <span class="small">${esc(x[1])}</span></span><span class="t2">${esc(x[2])}${x[3] ? ' · ' + esc(x[3]) : ''}</span></span><span class="val small">${r ? (r.ivl >= 21 ? '牢固' : '学习中') : ''}</span></button>`; }))}`;
    },
    mount(el) { const q = $('#dk-q', el); q.addEventListener('input', () => { st.q = q.value; const pos = q.selectionStart; rerender(); const n = $('#dk-q'); n.focus(); n.setSelectionRange(pos, pos); }); },
    acts: { 'dk-say': el => TTS.speak(el.dataset.w, { rate: 0.85 }) },
  };
}
function MyWordsPage() {
  return {
    title: '我的单词', short: '我的单词',
    render() {
      return `${largeTitle('我的单词', `${S.myWords.length} 个 · 会进入每天的复习`)}
        <div class="card"><div style="display:grid;gap:8px"><input id="mw-w" class="field" placeholder="单词或短语" autocapitalize="off"><input id="mw-z" class="field" placeholder="中文意思（可选）"><input id="mw-e" class="field" placeholder="例句（可选）"></div><div class="btns"><button class="btn" data-act="mw-add">${icon('plus')} 添加</button></div></div>
        <div style="height:18px"></div>
        ${S.myWords.length ? group(S.myWords.slice().reverse().map(m => `<div class="row"><span class="tx"><span class="t1">${esc(m.w)}</span><span class="t2">${esc(m.zh || '')}${m.ex ? ' · ' + esc(m.ex) : ''}</span></span><button class="nb-icon" data-act="mw-say" data-w="${esc(m.w)}" aria-label="发音">${icon('speaker')}</button><button class="nb-icon" style="color:var(--red)" data-act="mw-del" data-id="${m.id}" aria-label="删除">${icon('trash')}</button></div>`)) : `<div class="empty"><div class="ei">${icon('star')}</div>阅读时点单词、听播客时记下的表达，都会出现在这里。</div>`}`;
    },
    acts: {
      'mw-add': () => { const w = $('#mw-w').value.trim(); if (!w) return; Words.addMine(w, $('#mw-z').value.trim(), $('#mw-e').value.trim()); rerender(); },
      'mw-say': el => TTS.speak(el.dataset.w, { rate: 0.85 }),
      'mw-del': el => { S.myWords = S.myWords.filter(m => m.id !== el.dataset.id); delete S.srs['my:' + el.dataset.id]; Words.build(); save(); rerender(); },
    },
  };
}
function GrammarHub() {
  return {
    title: '语法', short: '语法',
    render() {
      const cur = Engine.grammarTopic(), weekOf = {}; Object.entries(WEEK_GRAMMAR).forEach(([w, id]) => { weekOf[id] = +w; });
      const groups = [['B1–B2 核心', g => ['B1', 'B2'].includes(g.lv) && !['g13', 'g14', 'g15', 'g16', 'g17', 'g18', 'g19', 'g20', 'g21', 'g22'].includes(g.id)], ['B2 → B2+', g => ['g13', 'g14', 'g15', 'g16', 'g17', 'g18', 'g19', 'g20', 'g21', 'g22'].includes(g.id)], ['C1', g => g.lv === 'C1']];
      return `${largeTitle('语法', '每个专题：讲解 + 练习')}
        ${groups.map(([t, f]) => sec(t, group(GRAMMAR.filter(f).map(g => row({ ic: 'puzzle', color: cur && cur.id === g.id ? 'teal' : 'gray', t1: esc(g.t), t2: esc(g.en) + (weekOf[g.id] ? ` · 第 ${weekOf[g.id]} 周` : ''), act: 'gh-open', data: `data-id="${g.id}"`, val: cur && cur.id === g.id ? '本周' : '' }))))).join('')}`;
    },
    acts: { 'gh-open': el => push(GrammarLesson({ g: GRAMMAR.find(x => x.id === el.dataset.id) })) },
  };
}
function UoEHub() {
  const st = { lv: Engine.level() };
  return {
    title: 'Use of English', short: 'UoE',
    render() {
      const parts = [['mcc', 'Part 1 · 多选完形', '词汇搭配、短语动词、连接词'], ['oc', 'Part 2 · 开放完形', '介词、冠词、助动词、连接词'], ['wf', 'Part 3 · 构词', '前缀、后缀、词性变化'], ['kwt', 'Part 4 · 句型转换', '同义改写，2–5 个词']];
      return `${largeTitle('Use of English', 'Reading & Use of English 的前四部分')}
        <div class="seg" style="margin-bottom:16px"><button class="${st.lv === 'B2' ? 'on' : ''}" data-act="uo-lv" data-k="B2">B2 First</button><button class="${st.lv === 'C1' ? 'on' : ''}" data-act="uo-lv" data-k="C1">C1 Advanced</button></div>
        ${group(parts.map(([k, t, s]) => row({ ic: TASK_META[k].ic, color: 'blue', t1: t, t2: `${s} · 题库 ${Items.keys(k, st.lv).length} 题`, act: 'uo-go', data: `data-k="${k}"` })))}
        <div class="btns"><button class="btn tint" data-act="uo-mix">${icon('refresh')} 混合 12 题</button></div>
        <p class="foot">做错的题会自动进错题本，周日复习。</p>`;
    },
    acts: {
      'uo-lv': el => { st.lv = el.dataset.k; rerender(); },
      'uo-go': el => push(Quiz({ title: TASK_META[el.dataset.k].t, keys: Items.pick(el.dataset.k, st.lv, 10) })),
      'uo-mix': () => push(Quiz({ title: '混合练习', keys: uoeMix(12, st.lv) })),
    },
  };
}
function ReadingHub() {
  const GSEC = [['technology', '科技'], ['science', '科学'], ['education', '教育'], ['environment', '环境'], ['society', '社会'], ['culture', '文化']];
  return {
    title: '阅读', short: '阅读',
    render() {
      return `${largeTitle('阅读', '点任意单词查释义、加入单词本')}
        ${sec('每日更新', group([
          row({ ic: 'globe', color: 'green', t1: 'Wikipedia 今日特色文章', t2: 'C1 · 每天一篇', act: 'rh-wiki' }),
          row({ ic: 'news', color: 'blue', t1: 'The Guardian 卫报', t2: '最新文章，App 内阅读', act: 'rh-guardian' }),
        ]))}
        ${sec('考试风格短文', group(READINGS.map(r => row({ ic: S.readDone[r.id] ? 'check' : 'book', color: S.readDone[r.id] ? 'green' : 'gray', t1: esc(r.t), t2: `${esc(r.lv)} · ${wordCount(r.text)} 词 · ${r.qs.length} 题`, act: 'rh-open', data: `data-id="${r.id}"` }))))}`;
    },
    acts: {
      'rh-wiki': () => push(WikiReader({})),
      'rh-open': el => push(ReadingPage({ r: READINGS.find(x => x.id === el.dataset.id) })),
      'rh-guardian': () => push(GuardianList(GSEC)),
    },
  };
}
function GuardianList(secs) {
  const st = { sec: secs[0][0], items: null, err: null, busy: false };
  const load = async () => {
    st.busy = true; st.err = null;
    try {
      const key = S.settings.guardianKey || 'test';
      const j = await (await fetchWithTimeout(`https://content.guardianapis.com/search?section=${st.sec}&order-by=newest&page-size=15&show-fields=trailText,thumbnail,wordcount,body&api-key=${encodeURIComponent(key)}`, 12000)).json();
      st.items = (j.response && j.response.results) || [];
    } catch (e) { st.err = e.message; }
    st.busy = false; if (topPage() === page) rerender();
  };
  const page = {
    title: 'The Guardian', short: '卫报',
    render() {
      return `${largeTitle('The Guardian', '英式英语 · C1 阅读')}
        <div class="chips scroll" style="margin-bottom:14px">${secs.map(([k, t]) => `<button class="chip ${st.sec === k ? 'on' : ''}" data-act="gd-sec" data-k="${k}">${t}</button>`).join('')}</div>
        ${st.busy ? '<div class="spin"></div>' : ''}${st.err ? `<div class="banner orange"><span class="bi">${icon('info')}</span><div>加载失败：${esc(st.err)}。可以在「我的 → 设置 → 阅读来源」填入自己的免费 Guardian API key。</div></div>` : ''}
        ${st.items ? group(st.items.map((a, i) => `<button class="row" data-act="gd-open" data-i="${i}">${a.fields && a.fields.thumbnail ? `<img src="${esc(a.fields.thumbnail)}" alt="" style="width:72px;height:48px;border-radius:8px;object-fit:cover;flex:none" loading="lazy">` : ''}<span class="tx"><span class="t1" style="font-size:15.5px;font-weight:600">${esc(a.webTitle)}</span><span class="t2">${a.fields && a.fields.wordcount ? a.fields.wordcount + ' 词 · ' : ''}${esc((a.webPublicationDate || '').slice(0, 10))}</span></span></button>`)) : ''}
        <p class="foot">文章来自 Guardian Open Platform，仅供个人学习。</p>`;
    },
    mount() { if (!st.items && !st.busy && !st.err) load(); },
    acts: {
      'gd-sec': el => { st.sec = el.dataset.k; st.items = null; load(); rerender(); },
      'gd-open': el => {
        const a = st.items[+el.dataset.i], html = (a.fields && a.fields.body) || '';
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const paras = $$('p', doc).map(p => p.textContent.trim()).filter(Boolean);
        push(ArticleView({ title: a.webTitle, eyebrow: 'The Guardian · ' + (a.sectionName || ''), meta: `<span>${esc(stripHtml((a.fields && a.fields.trailText) || ''))}</span>`, img: a.fields && a.fields.thumbnail, paras: paras.length ? paras : [stripHtml(html)], credit: '© Guardian News & Media', url: a.webUrl }));
      },
    },
  };
  return page;
}
function WritingHub() {
  const st = { lv: Engine.level() };
  return {
    title: '写作', short: '写作',
    render() {
      const gs = WRITING_ROTATION[st.lv].filter((g, i, a) => a.indexOf(g) === i);
      return `${largeTitle('写作', '写完可以让 Claude 按剑桥标准批改')}
        <div class="seg" style="margin-bottom:16px"><button class="${st.lv === 'B2' ? 'on' : ''}" data-act="wh-lv" data-k="B2">B2 First</button><button class="${st.lv === 'C1' ? 'on' : ''}" data-act="wh-lv" data-k="C1">C1 Advanced</button></div>
        ${gs.map(g => sec(esc(GENRES[g].name), group(WRITING.prompts.filter(p => p.g === g && p.lv === st.lv).map(p => row({ ic: 'pencil', color: S.essays.some(e => e.pid === p.id) ? 'green' : 'orange', t1: esc(p.title), t2: `Part ${p.part}${WRITING.models[p.id] ? ' · 有范文' : ''}${S.essays.some(e => e.pid === p.id) ? ' · 写过' : ''}`, act: 'wh-open', data: `data-id="${p.id}"` }))))).join('')}
        ${group([row({ ic: 'list', color: 'gray', t1: '我的写作', t2: `${S.essays.length} 篇`, act: 'wh-mine' }), row({ ic: 'ext', color: 'gray', t1: 'Write & Improve', t2: '剑桥官方免费批改', act: 'ext', data: 'data-url="https://writeandimprove.com/"' })])}`;
    },
    acts: {
      'wh-lv': el => { st.lv = el.dataset.k; rerender(); },
      'wh-open': el => push(Writing({ pid: el.dataset.id })),
      'wh-mine': () => push(EssaysPage()),
    },
  };
}
function EssaysPage() {
  return {
    title: '我的写作', short: '写作',
    render() {
      const list = S.essays.slice().reverse();
      return `${largeTitle('我的写作', `${list.length} 篇`)}${list.length ? list.map(e => { const p = WRITING.prompts.find(x => x.id === e.pid); return `<div class="card"><div class="small">${fmtYMD(e.at)} · ${e.words} 词${e.timed ? ' · 限时' : ''}</div><h3 class="mt8">${esc(p ? p.title : e.title || '总结')}</h3><p style="white-space:pre-wrap;color:var(--label);display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden">${esc(e.text)}</p><div class="chips mt12"><button class="chip" data-act="ask-claude-essay" data-id="${e.id}">${icon('sparkles')} Claude 批改</button><button class="chip" data-act="es-copy" data-id="${e.id}">${icon('copy')} 复制</button><button class="chip" data-act="es-del" data-id="${e.id}" style="color:var(--red)">${icon('trash')}</button></div></div>`; }).join('') : `<div class="empty"><div class="ei">${icon('pencil')}</div>还没有作文。</div>`}`;
    },
    acts: {
      'es-copy': el => { const e = S.essays.find(x => x.id === el.dataset.id); if (e && navigator.clipboard) navigator.clipboard.writeText(e.text).then(() => toast('已复制', 'copy')); },
      'es-del': el => { S.essays = S.essays.filter(x => x.id !== el.dataset.id); save(); rerender(); },
    },
  };
}
function SpeakingHub() {
  return {
    title: '口语', short: '口语',
    render() {
      return `${largeTitle('口语', '对着手机说，回听自己 · 转文字给 Claude 点评')}
        ${group([1, 2, 3, 4].map(p => row({ ic: 'mic', color: 'red', t1: 'Part ' + p, t2: SPEAK_PART_NAMES[p], act: 'sh-part', data: `data-p="${p}"` })))}
        <div class="btns"><button class="btn tint" data-act="sh-part" data-p="0">完整模拟 Part 1–4</button></div>
        ${sec('', group([row({ ic: 'waveform', color: 'gray', t1: '我的录音', t2: '最近 20 条', act: 'sh-recs' }), row({ ic: 'ext', color: 'gray', t1: 'Tandem 语言交换', t2: '找真人练口语', act: 'ext', data: 'data-url="https://www.tandem.net/"' })]))}
        <p class="foot">考试是两人一组。一个人练时，Part 3 就把五个提示都自问自答一遍。</p>`;
    },
    acts: { 'sh-part': el => push(Speaking({ part: +el.dataset.p })), 'sh-recs': () => push(RecordingsPage()) },
  };
}
function RecordingsPage() {
  const st = { list: null, urls: [] };
  const page = {
    title: '我的录音', short: '录音',
    render() {
      if (!st.list) return `${largeTitle('我的录音')}<div class="spin"></div>`;
      st.urls.forEach(u => URL.revokeObjectURL(u)); st.urls = [];
      return `${largeTitle('我的录音', `${st.list.length} 条`)}${st.list.length ? st.list.map(r => { const u = r.blob ? URL.createObjectURL(r.blob) : ''; if (u) st.urls.push(u); return `<div class="card"><div class="small">${fmtYMD(r.at)} · Part ${r.part} · ${fmtTime(r.secs)}</div>${u ? `<audio controls src="${u}" style="width:100%;margin-top:8px"></audio>` : ''}${r.tr ? `<p class="mt8" style="color:var(--label)">${esc(r.tr)}</p>` : ''}<div class="chips mt8"><button class="chip" data-act="rc-del" data-id="${r.id}" style="color:var(--red)">${icon('trash')} 删除</button></div></div>`; }).join('') : `<div class="empty"><div class="ei">${icon('mic')}</div>还没有录音。</div>`}`;
    },
    mount() { if (!st.list) IDB.all('rec').then(l => { st.list = l.sort((a, b) => b.id - a.id); }).catch(() => { st.list = []; }).finally(() => { if (topPage() === page) rerender(); }); },
    acts: { 'rc-del': el => { IDB.del('rec', +el.dataset.id).then(() => { st.list = st.list.filter(r => r.id !== +el.dataset.id); rerender(); }); } },
    destroy() { st.urls.forEach(u => URL.revokeObjectURL(u)); },
  };
  return page;
}

/* ============ ME ============ */
TABS.me = {
  title: '我的', short: '我的',
  render() {
    const d = today(), sk = Engine.streak(), best = Engine.best();
    const daysStudied = Object.values(S.days).filter(x => x.done).length;
    const totalMin = Math.round(Object.values(S.days).reduce((a, x) => a + (x.sec || 0), 0) / 60);
    const pl = S.placement[S.placement.length - 1];
    const mon = addDays(d, -((parseD(d).getDay() + 6) % 7));
    const wk = Array.from({ length: 7 }, (_, i) => { const x = addDays(mon, i); return { x, m: Math.round(((S.days[x] && S.days[x].sec) || 0) / 60) }; });
    const mx = Math.max(20, ...wk.map(z => z.m));
    const weeks = 20, cells = [];
    for (let k = 0; k < weeks; k++) { const ws = addDays(mon, -7 * k); for (let i = 0; i < 7; i++) { const x = addDays(ws, i), r = S.days[x]; let c = ''; if (x > d) c = 'style="visibility:hidden"'; else if (r && r.frozen) c = 'class="fz"'; else if (r && r.done) c = `class="${(r.sec || 0) > 1800 ? 'l3' : 'l2'}"`; else if (r && Object.keys(r.t || {}).length) c = 'class="l1"'; cells.push(`<i ${c} title="${x}"></i>`); } }
    const skills = [['uoe', 'Use of English'], ['grammar', '语法'], ['reading', '阅读'], ['listening', '听写']].map(([k, n]) => { const s = S.stats.sk[k]; const p = s && s.a ? Math.round(s.o / s.a * 100) : null; return `<div class="skill"><span>${n}</span><div class="prog"><i style="width:${p || 0}%;background:${p == null ? 'transparent' : p >= 70 ? 'var(--green)' : p >= 50 ? 'var(--orange)' : 'var(--red)'}"></i></div><b>${p == null ? '—' : p + '%'}</b></div>`; }).join('');
    const sw = (k, t1, t2) => `<label class="row"><span class="tx"><span class="t1">${t1}</span>${t2 ? `<span class="t2">${t2}</span>` : ''}</span><input type="checkbox" class="switch" data-set="${k}" ${S.settings[k] ? 'checked' : ''}></label>`;
    return `${largeTitle('我的')}
      <div class="card"><div style="display:flex;align-items:center;gap:14px"><span style="font-size:46px;color:var(--orange);line-height:1">${icon('flame')}</span><div><div style="font-size:30px;font-weight:800;letter-spacing:-.03em;line-height:1.1">${sk.n} 天</div><div class="muted">当前连胜 · 最长 ${best} 天${S.freezes ? ' · 保护卡 ×' + S.freezes : ''}</div></div></div>
        <div class="stats3"><div class="stat"><b>${daysStudied}</b><span>完成天数</span></div><div class="stat"><b>${totalMin}</b><span>总分钟</span></div><div class="stat"><b>${pl ? pl.level : '—'}</b><span>测试等级</span></div></div></div>
      ${sec('本周', `<div class="card"><div class="bars">${wk.map(z => `<div class="b ${z.x === d ? 'today' : ''}"><i style="height:${Math.max(3, z.m / mx * 92)}px"></i><span>${WD[parseD(z.x).getDay()]}</span></div>`).join('')}</div><p class="small mt8">每天的学习分钟（听播客 + 练习时间）。目标 20 分钟。</p></div>`)}
      ${sec('最近 20 周', `<div class="card"><div class="heat">${cells.join('')}</div><p class="small mt8">绿色 = 完成当天任务，浅绿 = 做了一部分，蓝色 = 用了保护卡。</p></div>`)}
      ${sec('正确率', `<div class="card">${skills}<p class="small mt8">共答 ${S.stats.ans} 题，答对 ${S.stats.ok} 题 · XP ${S.xp}</p></div>`)}
      ${sec('记录', group([
        row({ ic: 'target', color: 'pink', t1: '错题本', val: Mistakes.list().length, act: 'me-mist' }),
        row({ ic: 'star', color: 'orange', t1: '我的单词', val: S.myWords.length, act: 'me-words' }),
        row({ ic: 'pencil', color: 'orange', t1: '我的写作', val: S.essays.length, act: 'me-essays' }),
        row({ ic: 'waveform', color: 'red', t1: '我的录音', act: 'me-recs' }),
        row({ ic: 'chart', color: 'blue', t1: '模考记录', val: S.mocks.length, act: 'me-mocks' }),
        row({ ic: 'gauge', color: 'green', t1: '水平测试', t2: pl ? `最近：${fmtYMD(pl.at)} · ${pl.score}/${pl.total} · ${pl.level}` : '还没做', act: 'me-place' }),
      ]))}
      ${sec('设置', group([
        row({ ic: 'trophy', color: 'indigo', t1: '考试日期与路线', t2: Engine.exams().map(e => e.name + ' ' + fmtMD(e.date)).join(' · ') || '未设置', act: 'me-exams' }),
        row({ ic: 'bell', color: 'red', t1: '学习提醒', t2: S.settings.remind.on ? '每天 ' + S.settings.remind.time : '关闭', act: 'me-remind' }),
        row({ ic: 'moon', color: 'teal', t1: '轻量周（期末 / 假期）', t2: `${S.settings.light.length} 段`, act: 'me-light' }),
        `<div class="row"><span class="tx"><span class="t1">每天新词</span></span><div class="seg" style="width:180px">${[5, 8, 12, 15].map(n => `<button class="${S.settings.newPerDay === n ? 'on' : ''}" data-act="me-new" data-n="${n}">${n}</button>`).join('')}</div></div>`,
        row({ ic: 'speaker', color: 'blue', t1: '朗读声音', t2: (TTS.pickVoice() || {}).name || '系统默认', act: 'me-voice' }),
        sw('autoSpeak', '自动读出单词'), sw('haptics', '震动反馈'),
        row({ ic: 'news', color: 'gray', t1: '阅读来源', t2: S.settings.guardianKey ? 'Guardian：自己的 key' : 'Guardian：测试 key', act: 'me-sources' }),
      ]))}
      ${sec('', group([
        row({ ic: 'flame', color: 'orange', t1: '桌面小组件', t2: Widget.linked() ? '已连接 · 提醒由小组件负责' : 'Android 桌面小组件 + 准时提醒', act: 'me-widget' }),
        row({ ic: 'phone', color: 'green', t1: '安装到手机 & 后台播放', t2: isStandalone() ? '已安装' : 'POCO F7 / Chrome 操作步骤', act: 'me-install' }),
        row({ ic: 'down', color: 'gray', t1: '备份与恢复', t2: '导出 / 导入学习记录', act: 'me-data' }),
        row({ ic: 'info', color: 'gray', t1: '关于', act: 'me-about' }),
      ]))}`;
  },
  mount(el) { $$('.switch[data-set]', el).forEach(s => s.addEventListener('change', () => { S.settings[s.dataset.set] = s.checked; save(); buzz(8); })); },
  acts: {
    'me-mist': () => push(MistakesPage()), 'me-words': () => push(MyWordsPage()), 'me-essays': () => push(EssaysPage()), 'me-recs': () => push(RecordingsPage()),
    'me-mocks': () => push(MockLogPage({})), 'me-place': () => push(Placement({})), 'me-exams': () => push(ExamSettings()), 'me-remind': () => push(ReminderPage()),
    'me-light': () => push(LightPage()), 'me-voice': () => push(VoicePage()), 'me-install': () => push(InstallPage()), 'me-widget': () => push(WidgetPage()), 'me-data': () => push(DataPage()),
    'me-about': () => push(AboutPage()), 'me-sources': () => push(SourcesPage()),
    'me-new': el => { S.settings.newPerDay = +el.dataset.n; const r = S.days[today()]; if (r && r.wplan && !r.t.words) delete r.wplan; save(); rerender(); },
  },
};
function MistakesPage() {
  return {
    title: '错题本', short: '错题本',
    render() {
      const ks = Mistakes.list();
      return `${largeTitle('错题本', `${ks.length} 道 · 复习时连对两次就移出`)}
        ${ks.length ? `<div class="btns" style="margin:0 0 16px"><button class="btn" data-act="mi-go">复习 ${Math.min(10, ks.length)} 道</button></div>` + group(ks.slice(0, 60).map(k => { const it = Items.get(k), m = S.mistakes[k]; return `<div class="row"><span class="tx"><span class="t1" style="font-size:15.5px">${esc((it.s1 ? it.s1 + ' → ' : '') + it.q)}</span><span class="t2">${esc(it.part)} · 错 ${m.n} 次 · 答案：${esc(it.type === 'choice' ? it.opts[it.ans] : it.ans[0])}</span></span></div>`; })) : `<div class="empty"><div class="ei">${icon('checkC')}</div>错题本是空的。</div>`}`;
    },
    acts: { 'mi-go': () => push(Quiz({ title: '错题本', keys: Mistakes.list().slice(0, 10), review: true })) },
  };
}
function ExamSettings() {
  return {
    title: '考试与路线', short: '考试',
    render() {
      return `${largeTitle('考试与路线')}
        ${sec('路线', group(Object.entries(ROUTES).map(([k, v]) => `<button class="row" data-act="es-route" data-k="${k}"><span class="tx"><span class="t1">${esc(v.name)}</span><span class="t2">${esc(v.desc)}</span></span>${S.settings.route === k ? `<span class="t-blue" style="font-size:22px">${icon('check')}</span>` : ''}</button>`)))}
        ${sec('考试日期', group(S.settings.exams.map((e, i) => `<div class="row"><span class="tx"><span class="t1">${esc(e.name)}</span><span class="t2">${esc(e.note || '')}</span></span><input type="date" data-i="${i}" data-f="date" value="${esc(e.date)}"><input type="checkbox" class="switch" data-i="${i}" data-f="on" ${e.on ? 'checked' : ''}></div>`)))}
        <p class="foot">纸笔考 2027 年参考日期 · B2 First：5/15、5/29、6/8、6/19、7/29、10/9、11/6、11/23、12/11；C1 Advanced：6/5、6/9、6/19、6/26、7/3、7/30、11/13、11/24、11/27。机考场次更多，以考点为准。报名后把这里改成你的真实日期。</p>`;
    },
    mount(el) {
      $$('[data-f]', el).forEach(inp => inp.addEventListener('change', () => { const e = S.settings.exams[+inp.dataset.i]; if (inp.dataset.f === 'on') e.on = inp.checked; else e.date = inp.value; save(); toast('已保存', 'checkC'); }));
    },
    acts: { 'es-route': el => { S.settings.route = el.dataset.k; save(); rerender(); } },
  };
}
function LightPage() {
  return {
    title: '轻量周', short: '轻量周',
    render() {
      return `${largeTitle('轻量周', '期末、假期：每天 10 分钟保持连胜')}
        ${S.settings.light.map((r, i) => `<div class="group" style="margin-bottom:12px"><label class="row"><span class="tx"><span class="t1">名称</span></span><input data-i="${i}" data-f="label" value="${esc(r.label)}" style="width:170px;background:var(--fill);border:0;border-radius:8px;padding:6px 10px;font-size:16px"></label><label class="row"><span class="tx"><span class="t1">开始</span></span><input type="date" data-i="${i}" data-f="from" value="${esc(r.from)}"></label><label class="row"><span class="tx"><span class="t1">结束</span></span><input type="date" data-i="${i}" data-f="to" value="${esc(r.to)}"></label><button class="row" data-act="lt-del" data-i="${i}"><span class="tx"><span class="t1 t-red">删除这一段</span></span></button></div>`).join('')}
        <div class="btns"><button class="btn tint" data-act="lt-add">${icon('plus')} 添加一段</button></div>
        <p class="foot">默认按你 Excel 里的 FIB 期末周设置（1/11–1/24、6/14–6/27）。拿到正式考试日程后改一下。</p>`;
    },
    mount(el) { $$('[data-f]', el).forEach(inp => inp.addEventListener('change', () => { S.settings.light[+inp.dataset.i][inp.dataset.f] = inp.value; save(); })); },
    acts: {
      'lt-add': () => { S.settings.light.push({ from: today(), to: addDays(today(), 6), label: '轻量周' }); save(); rerender(); },
      'lt-del': el => { S.settings.light.splice(+el.dataset.i, 1); save(); rerender(); },
    },
  };
}
function VoicePage() {
  return {
    title: '朗读声音', short: '声音',
    render() {
      const vs = TTS.voices, cur = TTS.pickVoice();
      return `${largeTitle('朗读声音', '用于单词发音和听写')}
        ${vs.length ? group(vs.map(v => `<button class="row" data-act="vc-pick" data-uri="${esc(v.voiceURI)}"><span class="tx"><span class="t1">${esc(v.name)}</span><span class="t2">${esc(v.lang)}${v.localService ? ' · 离线' : ''}</span></span>${cur && cur.voiceURI === v.voiceURI ? `<span class="t-blue" style="font-size:22px">${icon('check')}</span>` : ''}</button>`)) : '<div class="empty">没有找到英语语音。在系统设置 → 文字转语音里安装 Google 语音服务的英语（英国）语音包。</div>'}
        ${sec('语速', `<div class="card"><input type="range" id="vc-rate" min="0.6" max="1.2" step="0.05" value="${S.settings.rate}" style="width:100%"><div class="wc"><span>慢</span><span id="vc-rv">${S.settings.rate}×</span><span>快</span></div><div class="btns"><button class="btn tint" data-act="vc-test">${icon('speaker')} 试听</button></div></div>`)}`;
    },
    mount(el) { const r = $('#vc-rate', el); r.addEventListener('input', () => { S.settings.rate = +r.value; $('#vc-rv', el).textContent = r.value + '×'; save(); }); },
    acts: { 'vc-pick': el => { S.settings.voice = el.dataset.uri; save(); TTS.speak('This is how I sound.'); rerender(); }, 'vc-test': () => TTS.speak('Practice makes perfect. Twenty minutes a day is all it takes.') },
  };
}
function SourcesPage() {
  return {
    title: '阅读来源', short: '来源',
    render() {
      return `${largeTitle('阅读来源')}<div class="card"><h3>Guardian API key</h3><p>不填也能用（公共测试 key，有频率限制）。想稳定使用，可以在 open-platform.theguardian.com 免费申请一个 developer key。</p><input id="gk" class="field mt12" placeholder="粘贴你的 key" value="${esc(S.settings.guardianKey)}" autocomplete="off" autocapitalize="off"><div class="btns two"><button class="btn" data-act="gk-save">保存</button><button class="btn gray" data-act="ext" data-url="https://open-platform.theguardian.com/access/">${icon('ext')} 申请</button></div></div>`;
    },
    acts: { 'gk-save': () => { S.settings.guardianKey = $('#gk').value.trim(); save(); toast('已保存', 'checkC'); } },
  };
}

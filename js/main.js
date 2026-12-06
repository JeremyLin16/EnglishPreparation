'use strict';
/* ============ English Daily · boot, reminders, install guide, backup, about ============ */
const APP_VERSION = '1.0.0';
const APP_URL = () => location.origin + location.pathname.replace(/index\.html$/, '');
let INSTALL_EVT = null;
let SW_RELOAD = false;

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL_EVT = e; });
window.addEventListener('appinstalled', () => { INSTALL_EVT = null; S.settings.uiHints.install = true; save(); toast('已安装到桌面', 'checkC'); });

function toastAction(msg, label, act, ms = 9000) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span><button data-act="${act}" style="color:var(--blue);font-weight:700;margin-left:6px">${esc(label)}</button>`;
  t.classList.add('on'); clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
const download = (name, text, type = 'application/json') => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};
const steps = list => `<ol class="steps">${list.map(x => `<li>${x}</li>`).join('')}</ol>`;

/* ============ reminders ============ */
const Reminder = {
  timer: null,
  perm() { return 'Notification' in window ? Notification.permission : 'unsupported'; },
  async ask() {
    if (!('Notification' in window)) return 'unsupported';
    try { return await Notification.requestPermission(); } catch (e) { return Notification.permission; }
  },
  /* Chrome only grants periodic background sync to installed apps, and decides itself how often it runs (≈ daily). */
  async periodic(on) {
    try {
      if (!('serviceWorker' in navigator)) return 'unsupported';
      const reg = await navigator.serviceWorker.ready;
      if (!('periodicSync' in reg)) return 'unsupported';
      if (!on) { await reg.periodicSync.unregister('daily-reminder'); return 'off'; }
      const p = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null);
      if (p && p.state !== 'granted') return 'denied';
      await reg.periodicSync.register('daily-reminder', { minInterval: 4 * 3600 * 1000 });
      return 'ok';
    } catch (e) { return 'error'; }
  },
  /* While the app is still alive in the background (e.g. a podcast is playing), fire right on time. */
  schedule() {
    clearTimeout(this.timer);
    const r = S.settings.remind; if (!r.on || this.perm() !== 'granted' || Widget.linked()) return;
    const [h, m] = r.time.split(':').map(Number), now = new Date();
    let at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0) - now;
    if (at <= 0) at += 864e5;
    this.timer = setTimeout(() => { this.fire(false); this.schedule(); }, Math.min(at, 2 ** 31 - 1));
  },
  message() {
    const s = Engine.streak().n, e = Engine.nextExam(), days = e ? diffDays(today(), e.date) : null;
    const pool = s > 0
      ? [[`🔥 ${s} 天连胜，今天还没打卡`, '今天的 20 分钟还没做，做完 3 项就能保住连胜。'], [`别让 ${s} 天的连胜断掉`, '今天的 20 分钟还没做。先听一集播客？'], ['单词们在等你 👀', `今天有词要复习，再不复习就要忘了。连胜：${s} 天`]]
      : [['今天的 20 分钟英语', '通勤路上听一集播客 + 背几个单词，就完成啦。'], ['重新开始只需要 5 分钟', '今天先完成单词，明天就是 2 天连胜。']];
    if (days != null && days <= 120) pool.push([`离 ${e.name} 还有 ${days} 天`, '今天的任务还没完成，20 分钟就够。']);
    const [title, body] = pool[Math.floor(Math.random() * pool.length)];
    return { title, body };
  },
  async fire(test) {
    const t = today();
    if (!test && (Engine.dayOk(t) || document.visibilityState === 'visible')) return;
    const { title, body } = test ? { title: '这是一条测试提醒', body: '每天到点、而且当天还没学的话，就会收到这样的通知。' } : this.message();
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'daily-reminder', renotify: true, data: { url: './?go=today' } };
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
      if (!test) IDB.put('kv', t, 'notified').catch(() => {});
      return true;
    } catch (e) { console.warn('notify', e); return false; }
  },
};

/* calendar events: the most reliable reminder on Android, and the calendar widget doubles as a home-screen widget */
function calTimes(time, mins) {
  const [h, m] = time.split(':').map(Number), d = parseD(today());
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m), b = new Date(a.getTime() + mins * 60000);
  const f = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  return [f(a), f(b)];
}
const CAL_EVENTS = {
  daily: () => ({ title: 'English Daily · 20 分钟', time: S.settings.remind.time, mins: 20, rrule: 'RRULE:FREQ=DAILY', desc: `今天的英语任务：单词 + 两项练习。打开 App：${APP_URL()}` }),
  commute: () => ({ title: '通勤听力 · English Daily', time: S.settings.commute, mins: 20, rrule: 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', desc: `戴上耳机，在 App 里播放今天的播客：${APP_URL()}?go=listen` }),
};
function googleCalURL(ev) {
  const [a, b] = calTimes(ev.time, ev.mins);
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.title) + '&dates=' + a + '/' + b + '&details=' + encodeURIComponent(ev.desc) + '&recur=' + encodeURIComponent(ev.rrule);
}
function icsText(evs) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const fold = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
  const body = evs.map((ev, i) => {
    const [a] = calTimes(ev.time, ev.mins);
    return ['BEGIN:VEVENT', `UID:english-daily-${i}-${Date.now()}@local`, `DTSTAMP:${stamp}`, `DTSTART:${a}`, `DURATION:PT${ev.mins}M`, ev.rrule, `SUMMARY:${fold(ev.title)}`, `DESCRIPTION:${fold(ev.desc)}`, `URL:${APP_URL()}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${fold(ev.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  }).join('\r\n');
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//English Daily//CN\r\nCALSCALE:GREGORIAN\r\n${body}\r\nEND:VCALENDAR\r\n`;
}

function ReminderPage() {
  const st = { sync: null };
  const page = {
    title: '学习提醒', short: '提醒',
    render() {
      const r = S.settings.remind, perm = Reminder.perm();
      const permTxt = { granted: ['已允许', ''], denied: ['已拒绝', '在系统设置 → 应用管理 → English Daily → 通知管理里打开'], default: ['未设置', '打开每日提醒时会询问'], unsupported: ['不支持', '请用 Chrome 打开'] }[perm];
      const syncTxt = { ok: ['已开启', 'App 没打开时，系统大约每天唤醒一次检查'], denied: ['未开启', '先把 App 安装到桌面，才能在后台检查'], unsupported: ['不支持', '这个浏览器不支持后台检查'], error: ['失败', '稍后再试一次'], off: ['关闭', ''] }[st.sync] || (r.on ? ['检查中…', ''] : ['关闭', '']);
      return `${largeTitle('学习提醒', '像 Duolingo 一样，没学就提醒你')}
        ${sec('', group([
          `<label class="row"><span class="ico c-red">${icon('bell')}</span><span class="tx"><span class="t1">每日提醒</span><span class="t2">到点还没完成今天的任务，就发一条通知</span></span><input type="checkbox" class="switch" id="rm-on" ${r.on ? 'checked' : ''}></label>`,
          `<label class="row"><span class="ico c-orange">${icon('clock')}</span><span class="tx"><span class="t1">提醒时间</span></span><input type="time" id="rm-time" value="${esc(r.time)}" style="font-size:17px;background:var(--fill);border:0;border-radius:8px;padding:6px 8px;color:var(--label)"></label>`,
          `<label class="row"><span class="ico c-purple">${icon('headphones')}</span><span class="tx"><span class="t1">通勤出发时间</span><span class="t2">用于下面的「通勤听力」日历提醒</span></span><input type="time" id="rm-commute" value="${esc(S.settings.commute)}" style="font-size:17px;background:var(--fill);border:0;border-radius:8px;padding:6px 8px;color:var(--label)"></label>`,
        ]))}
        ${Widget.android() ? sec('', group([row({ ic: 'flame', color: 'orange', t1: Widget.linked() ? '提醒由「English Daily 小组件」负责' : '想要准时提醒？装桌面小组件', t2: Widget.linked() ? '改了开关或时间后，点这里同步到小组件' : '原生 App 的闹钟比网页通知准时得多', act: Widget.linked() ? 'rm-wsync' : 'rm-widget' })])) : ''}
        ${sec('状态', group([
          row({ ic: 'info', color: perm === 'granted' ? 'green' : 'gray', t1: '通知权限', t2: esc(permTxt[1]), val: esc(permTxt[0]), chev: false, tag: 'div' }),
          row({ ic: 'refresh', color: st.sync === 'ok' ? 'green' : 'gray', t1: '后台检查', t2: esc(syncTxt[1]), val: esc(syncTxt[0]), chev: false, tag: 'div' }),
          row({ ic: 'bell', color: 'blue', t1: '发一条测试通知', act: 'rm-test' }),
        ]) + `<p class="foot">网页 App 的通知受 Android 和 Chrome 限制：App 在后台（比如正在播放播客）时会准时提醒；完全关掉时，系统大约每天唤醒一次检查，时间不一定准。想要每天准点提醒，建议再加一个日历提醒 ↓</p>`)}
        ${sec('最可靠：加到日历', group([
          row({ ic: 'calendar', color: 'red', t1: '每日学习提醒 → Google 日历', t2: `每天 ${esc(r.time)} · 20 分钟 · 打开日历 App 保存`, act: 'rm-gcal', data: 'data-k="daily"' }),
          row({ ic: 'calendar', color: 'purple', t1: '通勤听力提醒 → Google 日历', t2: `工作日 ${esc(S.settings.commute)} · 20 分钟`, act: 'rm-gcal', data: 'data-k="commute"' }),
          row({ ic: 'down', color: 'gray', t1: '下载 .ics 文件', t2: '小米日历等其他日历 App：打开文件即可导入两个提醒', act: 'rm-ics' }),
        ]) + `<p class="foot">小技巧：日历提醒可以和小组件 App 一起用。</p>`)}`;
    },
    mount(el) {
      $('#rm-on', el).addEventListener('change', async e => {
        if (e.target.checked && !Widget.linked()) {
          const p = await Reminder.ask();
          if (p !== 'granted') { e.target.checked = false; toast(p === 'denied' ? '通知被拒绝了：在系统设置里允许通知' : '这个浏览器不能发通知'); return; }
        }
        S.settings.remind.on = e.target.checked; save(true);
        st.sync = await Reminder.periodic(e.target.checked); Reminder.schedule();
        toast(e.target.checked ? `每天 ${S.settings.remind.time} 提醒你` : '已关闭提醒', e.target.checked ? 'checkC' : null);
        rerender();
      });
      $('#rm-time', el).addEventListener('change', e => { if (!e.target.value) return; S.settings.remind.time = e.target.value; save(true); Reminder.schedule(); rerender(); });
      $('#rm-commute', el).addEventListener('change', e => { if (!e.target.value) return; S.settings.commute = e.target.value; save(); rerender(); });
      if (S.settings.remind.on && st.sync === null) Reminder.periodic(true).then(x => { st.sync = x; if (topPage() === page) rerender(); });
    },
    acts: {
      'rm-widget': () => push(WidgetPage()),
      'rm-wsync': () => Widget.sync(false),
      'rm-test': async () => {
        const p = await Reminder.ask();
        if (p !== 'granted') { toast(p === 'denied' ? '通知被拒绝了：在系统设置里允许通知' : '这个浏览器不能发通知'); return; }
        toast(await Reminder.fire(true) ? '已发送，看看通知栏' : '发送失败', 'bell');
      },
      'rm-gcal': el => window.open(googleCalURL(CAL_EVENTS[el.dataset.k]()), '_blank', 'noopener'),
      'rm-ics': () => { download('english-daily-reminders.ics', icsText([CAL_EVENTS.daily(), CAL_EVENTS.commute()]), 'text/calendar'); toast('已下载，用日历 App 打开', 'down'); },
    },
  };
  return page;
}

/* ============ install guide (POCO F7 · HyperOS · Chrome) ============ */
function InstallPage() {
  return {
    title: '安装到手机', short: '安装',
    render() {
      const inst = isStandalone();
      return `${largeTitle('安装到手机', 'POCO F7 · HyperOS · Chrome')}
        ${inst ? `<div class="banner green"><span class="bi">${icon('checkC')}</span><div><b>已经安装好了。</b>记得做下面第 2 步，后台播放和提醒才稳定。</div></div>` : ''}
        ${!inst && INSTALL_EVT ? `<div class="btns" style="margin:0 0 18px"><button class="btn" data-act="in-install">${icon('down')} 立即安装到桌面</button></div>` : ''}
        ${sec('1 · 安装', `<div class="card">${steps([
          '用 <b>Chrome</b> 打开这个网址（小米自带浏览器不一定能「安装」）。',
          '点右上角 <b>⋮</b> → <b>添加到主屏幕</b>（或「安装应用」）→ <b>安装</b>。',
          '桌面上出现 English Daily 图标，以后从这里打开：全屏、没有地址栏。',
          '长按图标，可以直接进「今日任务 / 播客 / 单词」。',
        ])}</div>`)}
        ${sec('2 · 让后台播放不被系统杀掉', `<div class="card">${steps([
          '打开 <b>设置 → 应用设置 → 应用管理</b>，找到 <b>English Daily</b>。',
          '<b>省电策略</b> 选「<b>无限制</b>」，并打开「<b>自启动</b>」。',
          '对 <b>Chrome</b> 也做一遍同样的设置（安装后的 App 由 Chrome 运行）。',
          '打开多任务界面，按住 English Daily 的卡片 → <b>锁定</b>。一键清理时就不会被关掉。',
          '播放时锁屏，在锁屏和通知栏就能暂停 / 快进。',
        ])}</div><p class="foot">HyperOS 的菜单名称可能因版本略有不同，找「省电策略」「电池」「自启动」相关的选项即可。</p>`)}
        ${sec('3 · 允许通知', `<div class="card">${steps([
          '在「我的 → 学习提醒」里打开每日提醒，弹窗时点「允许」。',
          '如果之前拒绝了：设置 → 应用设置 → 应用管理 → English Daily → 通知管理 → 打开。',
        ])}</div>`)}
        ${sec('4 · 桌面小组件', `<div class="card"><p>网页 App 自己不能放桌面小组件，所以另外做了一个很小的「English Daily 小组件」App（约 ${Widget.APK_KB} KB）：桌面上显示连胜、今天的任务和考试倒计时，没学时准时提醒你。</p><div class="btns"><button class="btn tint" data-act="in-widget">${icon('flame')} 设置桌面小组件</button></div></div>`)}
        ${!S.settings.uiHints.install ? `<div class="btns"><button class="btn gray" data-act="in-hide">首页不再显示安装提示</button></div>` : ''}`;
    },
    acts: {
      'in-widget': () => push(WidgetPage()),
      'in-install': async () => {
        if (!INSTALL_EVT) { toast('用 Chrome 菜单里的「添加到主屏幕」'); return; }
        INSTALL_EVT.prompt();
        try { const r = await INSTALL_EVT.userChoice; if (r && r.outcome === 'accepted') { S.settings.uiHints.install = true; save(); } } catch (e) { /* ignore */ }
        INSTALL_EVT = null; rerender();
      },
      'in-hide': () => { S.settings.uiHints.install = true; save(); toast('好的，不再提示', 'checkC'); rerender(); },
    },
  };
}

/* ============ backup & restore ============ */
function DataPage() {
  const st = { est: null, persisted: null };
  const page = {
    title: '备份与恢复', short: '备份',
    render() {
      const nDays = Object.values(S.days).filter(x => x.done).length, nWords = Object.keys(S.srs).length;
      const mb = n => (n / 1048576).toFixed(1) + ' MB';
      return `${largeTitle('备份与恢复', '数据只保存在这台手机上')}
        <div class="banner orange"><span class="bi">${icon('info')}</span><div>学习记录存在这台手机的 Chrome 里，没有云端账号。<b>换手机或清除 Chrome 数据之前，先导出备份。</b></div></div>
        ${group([
          row({ ic: 'flame', color: 'orange', t1: '完成的天数', val: nDays, chev: false, tag: 'div' }),
          row({ ic: 'cards', color: 'indigo', t1: '学过的单词', val: nWords, chev: false, tag: 'div' }),
          row({ ic: 'pencil', color: 'orange', t1: '保存的写作', val: S.essays.length, chev: false, tag: 'div' }),
          row({ ic: 'gauge', color: 'gray', t1: '已用空间', val: st.est ? mb(st.est.usage || 0) : '…', chev: false, tag: 'div' }),
          row({ ic: 'seal', color: st.persisted ? 'green' : 'gray', t1: '防止系统自动清理', t2: st.persisted ? '已开启' : '空间不足时浏览器可能清理数据', val: st.persisted ? '' : '开启', act: st.persisted ? '' : 'dt-persist', chev: !st.persisted, tag: st.persisted ? 'div' : 'button' }),
        ])}
        ${sec('备份', group([
          row({ ic: 'down', color: 'blue', t1: '导出备份文件', t2: '.json 文件，保存到「下载」', act: 'dt-export' }),
          row({ ic: 'copy', color: 'blue', t1: '复制备份到剪贴板', t2: '可以粘贴到笔记或发给自己', act: 'dt-copy' }),
        ]) + '<p class="foot">录音文件不包含在备份里。</p>')}
        ${sec('恢复', group([
          `<label class="row ic"><span class="ico c-green">${icon('up')}</span><span class="tx"><span class="t1">从备份文件恢复</span><span class="t2">会覆盖这台手机上现在的记录</span></span><input type="file" id="dt-file" accept=".json,application/json" hidden><span class="chev">${icon('chevR')}</span></label>`,
        ]))}
        ${sec('', group([row({ ic: 'trash', color: 'red', t1: '<span class="t-red">清空所有学习记录</span>', act: 'dt-reset', chev: false })]))}`;
    },
    mount(el) {
      $('#dt-file', el).addEventListener('change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const raw = JSON.parse(rd.result), s = raw && raw.state ? raw.state : raw;
            if (!s || typeof s !== 'object' || !s.settings || !s.days) throw new Error('不是 English Daily 的备份文件');
            const n = Object.values(s.days).filter(x => x && x.done).length;
            if (!confirm(`恢复这个备份？（${n} 天学习记录）\n这台手机上现在的记录会被覆盖。`)) return;
            localStorage.setItem(KEY, JSON.stringify(migrate(s)));
            S = loadState(); location.reload();
          } catch (err) { toast('恢复失败：' + err.message, 'info'); }
        };
        rd.readAsText(f);
      });
      if (st.est === null && navigator.storage && navigator.storage.estimate) {
        Promise.all([navigator.storage.estimate(), navigator.storage.persisted ? navigator.storage.persisted() : false])
          .then(([e, p]) => { st.est = e; st.persisted = p; if (topPage() === page) rerender(); }).catch(() => {});
      }
    },
    acts: {
      'dt-export': () => { save(true); download(`english-daily-${today()}.json`, JSON.stringify({ app: 'english-daily', version: APP_VERSION, at: new Date().toISOString(), state: S })); toast('备份已下载', 'down'); },
      'dt-copy': () => { save(true); const t = JSON.stringify({ app: 'english-daily', version: APP_VERSION, at: new Date().toISOString(), state: S }); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('已复制', 'copy'), () => toast('复制失败，请用导出')); },
      'dt-persist': async () => { const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; st.persisted = ok; toast(ok ? '已开启' : '浏览器暂时没同意（安装到桌面后更容易通过）', ok ? 'checkC' : 'info'); rerender(); },
      'dt-reset': () => {
        if (!confirm('确定清空所有学习记录？此操作不能撤销。')) return;
        if (!confirm('真的要清空吗？建议先导出备份。')) return;
        localStorage.removeItem(KEY); location.reload();
      },
    },
  };
  return page;
}

/* ============ study methods (what the app does and why) ============ */
const METHODS = [
  ['cards', 'indigo', '间隔重复 Spaced repetition', '单词按遗忘曲线安排复习：答对了间隔变长（1 天 → 3 天 → 1 周…），答错了马上回来。每天只花 5 分钟，记住的词却比集中背多得多。', '单词'],
  ['target', 'pink', '主动回忆 Active recall', '先在脑子里想答案，再看正确答案。「想」的过程本身就是记忆。单词卡、错题本、听写都是这个原理。', '单词 · 错题本'],
  ['swap', 'blue', '交错练习 Interleaving', 'Use of English 的四种题型按星期轮换，语法也会混合复习。比连续做同一种题更难，但考试时更会「认题型」。', 'UoE · 语法回顾'],
  ['headphones', 'purple', '可理解输入 Comprehensible input', '每天听略高于自己水平的真实英语（i+1）。先 6 Minute English，再过渡到 BBC 新闻英语、Witness History、Short Wave。', '听力'],
  ['waveform', 'orange', '精听 + 跟读 Shadowing', '听写让你发现「听不出来」的地方；跟读（边听边小声跟着说）同时练听力、发音和语调。', '听写 · 播放器'],
  ['pencil', 'orange', '输出 + 反馈 Output & feedback', '写作和口语每周都有。写完用 Claude 按剑桥四项标准打分、改错、给升级表达，这是最快的进步方式。', '写作 · 口语'],
  ['flame', 'red', '习惯 + 最小行动 Tiny habits', '把学习绑在「上车」这个固定动作上；连胜和保护卡让你不想断。期末周自动变轻量模式，10 分钟也算。', '今天 · 连胜'],
  ['chart', 'green', '以考促学 Test-driven', '3 月阶段测评、暑期和秋季模考，用分数决定路线（先 B2 还是直接 C1），哪部分弱就补哪部分。', '模考 · 计划'],
];
function MethodsPage() {
  return {
    title: '学习方法', short: '方法',
    render() {
      return `${largeTitle('学习方法', '这个 App 里用到的、有研究支持的方法')}
        ${METHODS.map(([ic, c, t, d, where]) => `<div class="card"><div style="display:flex;gap:12px;align-items:center;margin-bottom:8px"><span class="ico c-${c}" style="flex:none">${icon(ic)}</span><h3 style="margin:0">${esc(t)}</h3></div><p>${esc(d)}</p><p class="small mt8">在哪里：${esc(where)}</p></div>`).join('')}
        <p class="foot mt16">一句话：每天少量、主动地练，常常复习，经常输出并拿到反馈。</p>`;
    },
  };
}

/* ============ about ============ */
function AboutPage() {
  const credit = (t, d, url) => row({ ic: 'ext', color: 'gray', t1: esc(t), t2: esc(d), act: 'ext', data: `data-url="${esc(url)}"` });
  return {
    title: '关于', short: '关于',
    render() {
      return `<div class="done-hero" style="padding-top:8px"><img src="icons/icon-192.png" width="84" height="84" alt="" style="border-radius:20px;box-shadow:var(--shadow)"><h1>English Daily</h1><p>版本 ${APP_VERSION} · 每天 20 分钟，2027 年拿下 B2 / C1</p></div>
        ${group([row({ ic: 'bulb', color: 'yellow', t1: '这个 App 用到的学习方法', act: 'ab-methods' })])}
        ${sec('隐私', `<div class="card"><p>没有账号，没有服务器。所有学习记录只存在这台手机的浏览器里。只有在用到相应功能时，App 才会联网访问下面列出的服务；点「Claude 批改」时，会把你写的内容发送到 claude.ai。</p></div>`)}
        ${sec('内容与来源', group([
          credit('播客', 'BBC Learning English、BBC World Service、NPR、TED、All Ears English · 通过 Apple Podcasts 公开目录获取节目，音频由各自官方服务器播放，版权归原作者', 'https://podcasts.apple.com/'),
          credit('ECDICT 英汉词典', '扩展词库来源 · MIT License', 'https://github.com/skywind3000/ECDICT'),
          credit('Wikipedia', '每日精选文章 · CC BY-SA 4.0', 'https://en.wikipedia.org/'),
          credit('The Guardian Open Platform', '新闻阅读', 'https://open-platform.theguardian.com/'),
          credit('Free Dictionary API', '英文释义和音标', 'https://dictionaryapi.dev/'),
          credit('MyMemory', '中文释义', 'https://mymemory.translated.net/'),
          credit('Inter 字体', 'SIL Open Font License 1.1', 'https://rsms.me/inter/'),
        ]))}
        <p class="foot">练习题、阅读文章、写作题和范文都是为本 App 原创的，仿照剑桥考试格式，不是官方材料。Cambridge English、B2 First 和 C1 Advanced 是 Cambridge University Press & Assessment 的商标，本 App 与其没有关联。</p>`;
    },
    acts: { 'ab-methods': () => push(MethodsPage()) },
  };
}

/* ============ service worker + updates ============ */
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (SW_RELOAD) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ready = w => { if (!navigator.serviceWorker.controller) return; GLOBAL_ACTS['sw-update'] = () => { SW_RELOAD = true; w.postMessage({ type: 'SKIP_WAITING' }); }; toastAction('有新版本', '更新', 'sw-update'); };
    if (reg.waiting) ready(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') ready(w); }); });
    let lastCheck = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastCheck > 3 * 3600e3) { lastCheck = Date.now(); reg.update().catch(() => {}); } });
    if (S.settings.remind.on) Reminder.periodic(true);
  }).catch(e => console.warn('sw', e));
}

/* ============ boot ============ */
(function boot() {
  TTS.init();
  Words.build();
  Player.init();
  const used = Engine.processMissedDays();
  hydrateIcons(document);
  document.addEventListener('error', e => { const im = e.target; if (im && im.tagName === 'IMG' && !im.dataset.fb) { im.dataset.fb = '1'; im.src = 'icons/icon-192.png'; } }, true);
  $('#tabbar').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { buzz(6); setTab(b.dataset.tab); } });

  const q = new URLSearchParams(location.search), go = q.get('go'), missing = q.has('missing');
  if (go || q.has('source')) { q.delete('go'); q.delete('source'); q.delete('missing'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); }
  history.replaceState({ d: 0 }, '');
  render();
  if (go === 'podcasts') push(PodcastsHub());
  else if (go === 'library') setTab('library');
  else if (go === 'widget') { if (missing) Widget.unlink(); push(WidgetPage({ missing })); }
  else if (go === 'words' || go === 'listen') {
    const t = Engine.tasks().find(x => x.kind === (go === 'words' ? 'words' : 'listen'));
    if (t && !t.done) openTask(t); else push(go === 'words' ? WordsHub() : PodcastsHub());
  }
  if (used.length) setTimeout(() => toast(`连胜保护卡帮你保住了 ${used.length} 天`, 'snow'), 700);

  let lastDay = today();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (today() !== lastDay) { lastDay = today(); Engine.processMissedDays(); if (!NAV.stack.length && !SHEETS.length) rerender(); }
    Reminder.schedule();
  });
  Reminder.schedule();
  registerSW();
  if (navigator.storage && navigator.storage.persist && isStandalone()) navigator.storage.persist().catch(() => {});
})();

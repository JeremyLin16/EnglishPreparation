'use strict';
/* ============ Android home-screen widget (the「English Daily 小组件」companion APK) ============
   A web app cannot put a widget on the Android home screen, so a tiny native app does it. That app cannot read this
   app's storage, so we hand it a compact snapshot through an intent:// link (englishdaily://sync?d=<json>).
   Chrome only follows such links on a tap, so we sync when you tap「连接 / 同步」and when you close the
   「今天的目标完成了」sheet. Once connected, the companion also takes over the daily reminder (it can schedule exact
   alarms, which a web app cannot), and this app stops sending its own so you never get two. */
const Widget = {
  PKG: 'app.englishdaily.companion',
  APK: 'downloads/english-daily-widget.apk',
  APK_KB: 96,
  android() { return /Android/i.test(navigator.userAgent); },
  st() { if (!S.settings.widget) S.settings.widget = { linked: false, at: 0 }; return S.settings.widget; },
  linked() { return !!this.st().linked; },
  /* what the widget shows for the next 14 days, so it stays right even if you don't open this app for a while */
  payload(ask) {
    const t = today(), s = Engine.streak(), days = {};
    for (let i = 0; i < 14; i++) {
      const d = addDays(t, i), ts = Engine.tasks(d);
      days[d] = { t: ts.map(x => x.title), m: ts.reduce((a, x) => a + (x.mins || 0), 0) };
    }
    return {
      v: 1, u: new URL('./', location.href).href,
      sd: s.todayDone ? t : s.n > 0 ? addDays(t, -1) : null, s: s.n, fz: S.freezes || 0, b: Engine.best(),
      r: { on: !!S.settings.remind.on, t: S.settings.remind.time },
      ex: Engine.exams().map(e => ({ n: e.name, d: e.date })),
      days, ask: ask ? 1 : 0,
    };
  },
  url(ask) {
    const d = encodeURIComponent(JSON.stringify(this.payload(ask)));
    const fallback = encodeURIComponent(new URL('./?go=widget&missing=1', location.href).href);
    return `intent://sync?d=${d}#Intent;scheme=englishdaily;package=${this.PKG};S.browser_fallback_url=${fallback};end`;
  },
  go(url) { location.href = url; },
  sync(ask) {
    if (!this.android()) { toast('桌面小组件只支持 Android 手机'); return false; }
    const w = this.st();
    if (!w.linked) S.settings.remind.on = true;   // the companion's reminder is the point of connecting
    w.linked = true; w.at = Date.now(); w.day = Engine.streak().todayDone ? today() : (w.day || null); save(true);
    syncReminder(); Reminder.schedule();
    this.go(this.url(ask));
    return true;
  },
  /* called from a tap (e.g. closing the day-complete sheet) */
  auto() { if (this.linked() && this.android()) this.sync(false); },
  /* finished today but the widget has not heard about it yet (e.g. the app was closed before tapping 好的) */
  stale() { return this.linked() && this.android() && Engine.streak().todayDone && this.st().day !== today(); },
  unlink() { const w = this.st(); w.linked = false; save(true); syncReminder(); Reminder.schedule(); },
};

/* live preview of the widget, same layout as the Android one */
function widgetPreview() {
  const s = Engine.streak(), ts = Engine.tasks(), e = Engine.nextExam();
  const mins = ts.reduce((a, x) => a + (x.mins || 0), 0), days = e ? diffDays(today(), e.date) : null;
  return `<div class="wg">
    <div class="wg-top"><span>ENGLISH DAILY</span>${e ? `<b>${esc(e.name)} · ${days} 天</b>` : ''}</div>
    <div class="wg-mid"><span class="wg-n">🔥 ${s.n}</span><span class="wg-u">天</span>${s.todayDone ? '<span class="wg-ok">今天完成 ✓</span>' : `<span class="wg-todo">今天还没学${s.n ? ' · 别断了连胜' : ''}</span>`}</div>
    <div class="wg-tasks">${esc(ts.map(x => x.title).join(' · '))} · 约 ${mins} 分钟</div>
    <div class="wg-btns"><span class="wg-b1">${s.todayDone ? '＋ 再学一点' : '▶&nbsp; 开始 20 分钟'}</span><span class="wg-b2">🎧 播客</span></div>
  </div>`;
}

function WidgetPage({ missing = false } = {}) {
  if (!S.settings.uiHints.widget) { S.settings.uiHints.widget = true; save(); }
  const page = {
    title: '桌面小组件', short: '小组件',
    render() {
      const w = Widget.st(), linked = Widget.linked(), android = Widget.android();
      return `${largeTitle('桌面小组件', '像 Duolingo 一样放在手机桌面')}
        ${missing ? `<div class="card" style="border:1.5px solid var(--orange)"><h3>没有找到小组件 App</h3><p>先按下面的步骤下载安装「English Daily 小组件」，再点「连接」。</p></div>` : ''}
        <div class="wg-wrap">${widgetPreview()}</div>
        <p class="small center" style="margin-top:8px">实际效果。可以缩小成 2×2，只显示连胜。</p>
        ${sec('状态', group([
          row({ ic: 'flame', color: linked ? 'orange' : 'gray', t1: linked ? '已连接' : '还没连接', t2: linked ? `上次同步：${new Date(w.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : android ? '装好小组件 App 后点下面的「连接」' : '需要 Android 手机', chev: false, tag: 'div' }),
          row({ ic: 'bell', color: 'red', t1: '每日提醒', t2: linked ? `由小组件 App 负责 · 每天 ${esc(S.settings.remind.time)}，没学才提醒；有连胜时 2 小时后再提醒一次` : '连接后由小组件 App 负责，更准时', chev: false, tag: 'div' }),
        ]))}
        <div class="btns two"><button class="btn" data-act="wg-sync" ${android ? '' : 'disabled'}>${icon('refresh')} ${linked ? '同步到小组件' : '连接小组件'}</button><a class="btn gray" href="${Widget.APK}" download="english-daily-widget.apk">${icon('down')} 下载 APK</a></div>
        ${sec('安装（只需一次）', `<div class="card">${steps([
          `点上面的 <b>下载 APK</b>（约 ${Widget.APK_KB} KB），下载完成后点通知栏里的文件。`,
          '第一次会提示 Chrome <b>不允许安装未知应用</b>：点「设置」，打开「允许来自此来源的应用」，返回后点 <b>安装</b>。HyperOS 可能再显示一次安全提示，选「继续安装」。',
          '回到这里点 <b>连接小组件</b>：会打开小组件 App，点「允许」通知，再点「直接添加到桌面」。也可以长按桌面空白处 → 小部件 → English Daily。',
          '想让提醒准时又看得到：设置 → 应用设置 → 应用管理 →「English Daily 小组件」→ 打开 <b>自启动</b>，省电策略选 <b>无限制</b>；通知管理里打开 <b>悬浮通知</b> 和 <b>锁屏通知</b>（小米默认关闭）。',
        ])}</div>`)}
        ${sec('怎么用', `<div class="card"><p>每天完成任务、在「今天的目标完成了」里点 <b>好的</b>，小组件就会自动更新：屏幕会闪一下切到小组件 App 再回来，这是正常的。改了提醒时间或考试日期，回到这里点一次「同步到小组件」。</p><p class="small mt8">小组件不联网，也不需要账号。点它会直接打开这个 App。</p></div>`)}
        ${linked ? `<div class="btns"><button class="btn gray" data-act="wg-unlink">断开小组件（恢复 App 自己的提醒）</button></div>` : ''}`;
    },
    acts: {
      'wg-sync': () => { if (Widget.sync(!Widget.linked() || missing)) { missing = false; setTimeout(() => { if (topPage() === page) rerender(); }, 600); } },
      'wg-unlink': () => { Widget.unlink(); toast('已断开：提醒改回由 App 负责'); rerender(); },
    },
  };
  return page;
}

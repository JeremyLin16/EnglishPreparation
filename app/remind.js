/* reminders (notification, calendar) and the Android home-screen widget */
import { S, save, onSave, IDB, streak, bestStreak, lastDone } from './store.js';
import { today, addDays, diffDays, parseD } from './dates.js';
import { pad } from './util.js';
import { exams, nextExam, ahead, plan, stops } from './route.js';

export const appURL = () => location.origin + location.pathname.replace(/index\.html$/, '');

/* ---------- widget: a small native app; it cannot read this app's data, so it gets a snapshot through an intent link.
   Chrome only follows such a link right after a tap. Once connected it also takes over the daily reminder, because it
   can set exact alarms and a web app cannot. ---------- */
export const widget = {
  APK: 'downloads/english-daily-widget.apk', NOW: 3,           // the version in downloads/; the app tells its own when it opens this page
  old() { return this.linked() && (S.settings.widget.v || 0) < this.NOW; },
  android: () => /Android/i.test(navigator.userAgent), linked: () => !!S.settings.widget.linked,
  payload(ask) {
    const t = today(), s = streak(), days = {}; for (const x of ahead(14)) days[x.d] = { t: x.names, m: x.mins };
    return { v: 1, u: new URL('./', location.href).href, sd: s.done ? t : s.n > 0 ? addDays(t, -1) : null, s: s.n, fz: S.freezes || 0, b: bestStreak(), r: { on: !!S.settings.remind.on, t: S.settings.remind.time }, ex: exams().map(e => ({ n: e.name, d: e.date })), days, ask: ask ? 1 : 0 };
  },
  url(ask) { return `intent://sync?d=${encodeURIComponent(JSON.stringify(this.payload(ask)))}#Intent;scheme=englishdaily;package=app.englishdaily.companion;S.browser_fallback_url=${encodeURIComponent(new URL('./?go=widget&missing=1', location.href).href)};end`; },
  open(u) { location.href = u; },
  sync(ask) { if (!this.android()) return false; const w = S.settings.widget; if (!w.linked) S.settings.remind.on = true; w.linked = true; w.at = Date.now(); w.day = streak().done ? today() : w.day || null; save(true); schedule(); this.open(this.url(ask)); return true; },
  auto() { if (this.linked() && this.android()) return this.sync(false); return false; },
  stale() { return this.linked() && this.android() && streak().done && S.settings.widget.day !== today(); },
  unlink() { S.settings.widget.linked = false; save(true); schedule(); },
};

/* ---------- notifications from this app (best effort: Chrome decides when it wakes an installed web app) ---------- */
export const permission = () => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
export async function askPermission() { if (typeof Notification === 'undefined') return 'unsupported'; try { return await Notification.requestPermission(); } catch (e) { return Notification.permission; } }
export async function periodic(on) {
  try {
    const reg = await navigator.serviceWorker.ready; if (!('periodicSync' in reg)) return 'unsupported';
    if (!on) { await reg.periodicSync.unregister('daily-reminder'); return 'off'; }
    const p = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null); if (p && p.state !== 'granted') return 'denied';
    await reg.periodicSync.register('daily-reminder', { minInterval: 4 * 3600e3 }); return 'ok';
  } catch (e) { return 'error'; }
}
export function message() {
  const s = streak().n, e = nextExam(), left = e ? diffDays(today(), e.date) : null, next = stops().find(x => !x.done), mins = next ? next.mins : 5;
  const body = next ? `先做第一站：${next.name}，约 ${mins} 分钟。` : '今天的线路还没走完。';
  if (left != null && left <= 60 && left > 0) return { title: `离 ${e.name} 还有 ${left} 天`, body };
  return s > 0 ? { title: `连续 ${s} 天了，今天还没学`, body } : { title: '今天还没学英语', body };
}
export async function notify(test) {
  const t = today(); if (!test && (streak().done || document.visibilityState === 'visible')) return false;
  const { title, body } = test ? { title: '这是一条测试提醒', body: '到了设定的时间，当天还没学，就会收到这样的通知。' } : message();
  try { const reg = await navigator.serviceWorker.getRegistration(), o = { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'daily-reminder', renotify: true, data: { url: './?go=today' } }; if (reg) await reg.showNotification(title, o); else new Notification(title, o); if (!test) IDB.put('kv', t, 'notified').catch(() => {}); return true; } catch (e) { return false; }
}
let timer = null;
export function schedule() {          // while the app is alive in the background, fire exactly on time
  clearTimeout(timer); const r = S.settings.remind; if (!r.on || permission() !== 'granted' || widget.linked()) return;
  const [h, m] = r.time.split(':').map(Number), now = new Date(); let ms = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m) - now; if (ms <= 0) ms += 864e5;
  timer = setTimeout(() => { notify(false); schedule(); }, ms);
}
/* the service worker reads this copy when Chrome wakes it */
let last = '';
export function mirror() { const r = S.settings.remind, e = nextExam(), o = { on: !!r.on && !widget.linked(), time: r.time, lastDone: lastDone(), streak: streak().n, exam: e ? { name: e.name, date: e.date } : null }, k = JSON.stringify(o); if (k === last) return; last = k; IDB.put('kv', { ...o, updated: Date.now() }, 'reminder').catch(() => {}); }
onSave(mirror);

/* ---------- calendar: the most reliable reminder on any phone ---------- */
const stamp = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
export const EVENTS = {
  commute: () => ({ title: 'English Daily，通勤 20 分钟', time: S.settings.commute, mins: 20, rule: 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', desc: `戴上耳机，打开今天的线路：${appURL()}` }),
  daily: () => ({ title: 'English Daily，今天学了吗', time: S.settings.remind.time, mins: 15, rule: 'RRULE:FREQ=DAILY', desc: `还没学的话，走完今天的线路：${appURL()}` }),
};
const times = ev => { const [h, m] = ev.time.split(':').map(Number), d = parseD(today()), a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m); return [stamp(a), stamp(new Date(a.getTime() + ev.mins * 6e4))]; };
export const googleURL = ev => { const [a, b] = times(ev); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ev.title)}&dates=${a}/${b}&details=${encodeURIComponent(ev.desc)}&recur=${encodeURIComponent(ev.rule)}`; };
export function ics(evs) {
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), f = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//English Daily//CN', 'CALSCALE:GREGORIAN', ...evs.flatMap((ev, i) => ['BEGIN:VEVENT', `UID:english-daily-${i}-${Date.now()}@local`, `DTSTAMP:${now}`, `DTSTART:${times(ev)[0]}`, `DURATION:PT${ev.mins}M`, ev.rule, `SUMMARY:${f(ev.title)}`, `DESCRIPTION:${f(ev.desc)}`, `URL:${appURL()}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${f(ev.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}
export { plan };

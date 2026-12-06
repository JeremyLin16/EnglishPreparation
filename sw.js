/* English Daily service worker: offline app shell + best-effort daily reminder.
   When you change any file, bump VERSION so phones download the new version. */
const VERSION = 'ed-2026-12-06-2';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'fonts/inter-latin-var.woff2',
  'icons/icon-96.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png', 'icons/badge-96.png', 'icons/apple-touch-icon.png',
  'js/data/plan.js', 'js/data/listening.js', 'js/data/grammar.js', 'js/data/uoe.js', 'js/data/wordlist.js', 'js/data/vocab.js',
  'js/data/reading.js', 'js/data/writing.js', 'js/data/speaking.js', 'js/data/tests.js',
  'js/core.js', 'js/engine.js', 'js/player.js', 'js/activities.js', 'js/screens.js', 'js/widget.js', 'js/main.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k.startsWith('ed-')) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

/* Same-origin files come from the cache (works offline). Podcasts, artwork and APIs go straight to the network;
   audio is never cached because episodes are large and streamed with range requests. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html').then(r => r || fetch(req)).catch(() => fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});

/* ---------- reminder (Chrome wakes installed apps roughly daily via periodic background sync) ---------- */
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('english-daily', 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); if (!db.objectStoreNames.contains('rec')) db.createObjectStore('rec', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function kv(key, val) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction('kv', val === undefined ? 'readonly' : 'readwrite'), st = t.objectStore('kv');
    const q = val === undefined ? st.get(key) : st.put(val, key);
    t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error);
  });
}
async function remind() {
  const r = await kv('reminder');
  if (!r || !r.on) return;
  const now = new Date(), t = dkey(now);
  if (r.lastDone === t) return;
  const [h, m] = String(r.time || '20:30').split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  if ((await kv('notified')) === t) return;
  const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (wins.some(c => c.visibilityState === 'visible')) return;
  const y = dkey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const s = r.lastDone === y ? r.streak || 0 : 0;
  const days = r.exam && r.exam.date ? Math.round((new Date(r.exam.date + 'T00:00') - new Date(t + 'T00:00')) / 864e5) : null;
  const pool = s > 0
    ? [[`🔥 ${s} 天连胜，今天还没打卡`, '今天的 20 分钟还没做，做完 3 项就能保住连胜。'], [`别让 ${s} 天的连胜断掉`, '今天的 20 分钟还没做。先听一集播客？']]
    : [['今天的 20 分钟英语', '通勤路上听一集播客 + 背几个单词，就完成啦。'], ['单词们在等你 👀', '今天有词要复习，再不复习就要忘了。']];
  if (days != null && days >= 0 && days <= 120) pool.push([`离 ${r.exam.name} 还有 ${days} 天`, '今天的任务还没完成，20 分钟就够。']);
  const [title, body] = pool[Math.floor(Math.random() * pool.length)];
  await self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'daily-reminder', renotify: true, data: { url: './?go=today' } });
  await kv('notified', t);
}
self.addEventListener('periodicsync', e => { if (e.tag === 'daily-reminder') e.waitUntil(remind().catch(() => {})); });

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of wins) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  })());
});

'use strict';
/* ============ network helpers ============ */
function jsonp(url, timeout = 12000) {
  return new Promise((resolve, reject) => {
    const cb = '__ed' + Math.random().toString(36).slice(2);
    const s = document.createElement('script');
    let done = false;
    const end = () => { done = true; clearTimeout(timer); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); };
    const timer = setTimeout(() => { if (!done) { end(); reject(new Error('timeout')); } }, timeout);
    window[cb] = data => { if (!done) { end(); resolve(data); } };
    s.onerror = () => { if (!done) { end(); reject(new Error('network')); } };
    s.src = url + (url.includes('?') ? '&' : '?') + 'callback=' + cb;
    document.head.appendChild(s);
  });
}
async function fetchWithTimeout(url, ms = 12000, opts = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal }, opts)); if (!r.ok) throw new Error('HTTP ' + r.status); return r; } finally { clearTimeout(t); }
}
async function fetchText(url) {
  const tries = [url, 'https://corsproxy.io/?url=' + encodeURIComponent(url), 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url)];
  let last;
  for (const u of tries) { try { return await (await fetchWithTimeout(u, 12000)).text(); } catch (e) { last = e; } }
  throw last || new Error('fetch failed');
}
const fixUrl = u => u ? String(u).trim().replace(/^http:\/\//i, 'https://').replace('/proto/http/', '/proto/https/') : '';
const parseDur = s => { s = String(s || '').trim(); if (!s) return 0; if (/^\d+$/.test(s)) return +s; return s.split(':').reduce((a, x) => a * 60 + (+x || 0), 0); };
const toISO = s => { const d = new Date(s); return isNaN(d) ? '' : dkey(d); };

/* ============ podcasts: iTunes Lookup (JSONP, no CORS needed) → RSS fallback → cache ============ */
const Podcasts = {
  mem: {},
  get(id) { return PODCASTS.find(p => p.id === id) || S.pod.subs.find(p => p.id === id) || null; },
  all() { return PODCASTS.concat(S.pod.subs); },
  cached(id) {
    if (this.mem[id]) return this.mem[id];
    try { const c = JSON.parse(localStorage.getItem('ed.pod.' + id) || 'null'); if (c) this.mem[id] = c; return c; } catch (e) { return null; }
  },
  async load(id, force = false) {
    const c = this.cached(id);
    if (c && !force && Date.now() - c.at < 6 * 3600e3) return c;
    const p = this.get(id); if (!p) throw new Error('unknown show');
    let data = null, err = null;
    try { data = await this.fromItunes(p); } catch (e) { err = e; }
    if (!data && p.rss) { try { data = await this.fromRss(p.rss); } catch (e) { err = e; } }
    if (!data) { if (c) return c; throw err || new Error('load failed'); }
    data.at = Date.now(); this.mem[id] = data;
    try { localStorage.setItem('ed.pod.' + id, JSON.stringify(data)); } catch (e) { /* quota */ }
    return data;
  },
  async fromItunes(p) {
    let cid = p.itunes;
    if (!cid && p.term) {
      const r = await jsonp(`https://itunes.apple.com/search?media=podcast&entity=podcast&limit=5&term=${encodeURIComponent(p.term)}`);
      const hit = (r.results || []).find(x => !p.by || (x.artistName || '').includes(p.by.split(' ')[0])) || (r.results || [])[0];
      if (!hit) throw new Error('not found'); cid = hit.collectionId;
    }
    const r = await jsonp(`https://itunes.apple.com/lookup?id=${cid}&media=podcast&entity=podcastEpisode&limit=60`);
    const res = r.results || [];
    const show = res.find(x => x.wrapperType === 'track' || x.kind === 'podcast') || {};
    const eps = res.filter(x => x.wrapperType === 'podcastEpisode' || x.kind === 'podcast-episode').map(x => ({
      id: String(x.trackId || x.episodeGuid || x.episodeUrl), t: x.trackName || '', d: String(x.releaseDate || '').slice(0, 10),
      dur: Math.round((x.trackTimeMillis || 0) / 1000), url: fixUrl(x.episodeUrl), desc: String(x.description || x.shortDescription || '').slice(0, 1600),
      art: x.artworkUrl600 || x.artworkUrl160 || '',
    })).filter(e => e.url && !/\.(mp4|m4v|mov)(\?|$)/i.test(e.url));
    if (!eps.length) throw new Error('no episodes');
    eps.sort((a, b) => b.d.localeCompare(a.d));
    return { show: { name: show.collectionName || p.name, art: show.artworkUrl600 || eps[0].art || '' }, eps };
  },
  async fromRss(url) {
    const xml = new DOMParser().parseFromString(await fetchText(url), 'text/xml');
    const ch = xml.querySelector('channel'); if (!ch) throw new Error('bad feed');
    const itImg = el => { const n = el.getElementsByTagName('itunes:image')[0]; return n ? n.getAttribute('href') : ''; };
    const art = itImg(ch) || (ch.querySelector('image > url') || {}).textContent || '';
    const eps = [...xml.querySelectorAll('item')].slice(0, 60).map(it => {
      const enc = it.querySelector('enclosure'), q = s => (it.querySelector(s) || {}).textContent || '';
      const dur = (it.getElementsByTagName('itunes:duration')[0] || {}).textContent || '';
      return { id: q('guid') || (enc && enc.getAttribute('url')), t: q('title'), d: toISO(q('pubDate')), dur: parseDur(dur), url: fixUrl(enc && enc.getAttribute('url')), desc: q('description').slice(0, 1600), art: itImg(it) || art };
    }).filter(e => e.url && (!e.url.match(/\.(mp4|m4v)(\?|$)/i)));
    if (!eps.length) throw new Error('empty feed');
    return { show: { name: (ch.querySelector('title') || {}).textContent || '', art }, eps };
  },
  async search(term) {
    const r = await jsonp(`https://itunes.apple.com/search?media=podcast&entity=podcast&limit=15&term=${encodeURIComponent(term)}`);
    return (r.results || []).map(x => ({ id: 'it' + x.collectionId, itunes: x.collectionId, name: x.collectionName, by: x.artistName, art: x.artworkUrl600 || x.artworkUrl100 || '', rss: x.feedUrl || '', lv: '', len: '', mins: 15, desc: x.primaryGenreName || '', custom: true }));
  },
  next(id) { const c = this.cached(id); if (!c) return null; return c.eps.find(e => !S.pod.done[e.id]) || c.eps[0]; },
  art(id) { const c = this.cached(id); return (c && c.show.art) || ''; },
};

/* ============ global audio player: background playback + lock-screen controls (Media Session) ============ */
const Player = {
  a: null, ep: null, show: null, lastT: 0, ab: null, saveAt: 0, uiAt: 0, listeners: new Set(),
  init() {
    const a = this.a = $('#audio');
    a.addEventListener('timeupdate', () => this.onTime());
    a.addEventListener('play', () => { this.lastT = a.currentTime; this.sync(); });
    a.addEventListener('pause', () => { this.sync(); this.savePos(); });
    a.addEventListener('ended', () => { this.checkDone(true); this.sync(); });
    a.addEventListener('loadedmetadata', () => {
      const pos = this.ep && S.pod.pos[this.ep.id];
      if (pos && a.duration && pos < a.duration - 8) a.currentTime = pos;
      if (this.ep && !this.ep.dur && isFinite(a.duration)) this.ep.dur = Math.round(a.duration);
      this.sync();
    });
    a.addEventListener('error', () => { if (a.getAttribute('src')) toast('音频加载失败，请检查网络', 'info'); this.sync(); });
    a.playbackRate = S.pod.speed || 1;
    if ('mediaSession' in navigator) {
      const h = (k, f) => { try { navigator.mediaSession.setActionHandler(k, f); } catch (e) { /* unsupported */ } };
      h('play', () => this.play()); h('pause', () => this.pause());
      h('seekbackward', d => this.seek(-((d && d.seekOffset) || 15))); h('seekforward', d => this.seek((d && d.seekOffset) || 30));
      h('seekto', d => { if (d && typeof d.seekTime === 'number') { a.currentTime = d.seekTime; this.posState(); } });
      h('previoustrack', () => this.seek(-15)); h('nexttrack', () => this.seek(30));
    }
    if (S.pod.last && S.pod.last.ep && S.pod.last.ep.url) { this.ep = S.pod.last.ep; this.show = S.pod.last.show; a.preload = 'none'; a.src = this.ep.url; }
    this.sync();
  },
  load(ep, show, autoplay = true) {
    TTS.stop();
    if (this.ep && this.ep.id === ep.id && this.a.getAttribute('src')) { if (autoplay) this.play(); return; }
    this.savePos();
    this.ep = ep; this.show = show; this.ab = null;
    S.pod.last = { ep, show }; save();
    this.a.preload = 'auto'; this.a.src = ep.url; this.a.playbackRate = S.pod.speed || 1;
    this.lastT = 0;
    this.meta();
    if (autoplay) this.play();
    this.sync();
  },
  meta() {
    if (!('mediaSession' in navigator) || !this.ep) return;
    const art = this.ep.art || (this.show && this.show.art) || '';
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: this.ep.t, artist: (this.show && this.show.name) || '', album: 'English Daily',
        artwork: art ? [{ src: art, sizes: '600x600', type: 'image/jpeg' }] : [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    } catch (e) { /* ignore */ }
  },
  play() { if (!this.ep) return; this.meta(); const p = this.a.play(); if (p && p.catch) p.catch(e => { if (e.name !== 'AbortError') toast('无法播放：' + (e.message || e.name), 'info'); }); },
  pause() { this.a.pause(); },
  toggle() { this.playing() ? this.pause() : this.play(); buzz(8); },
  seek(dt) { const a = this.a; if (!isFinite(a.duration)) { a.currentTime = Math.max(0, a.currentTime + dt); return; } a.currentTime = clamp(a.currentTime + dt, 0, a.duration - 0.5); this.lastT = a.currentTime; this.posState(); },
  setSpeed(r) { S.pod.speed = r; this.a.playbackRate = r; save(); this.posState(); this.emit(); },
  playing() { return !!(this.a && this.ep && !this.a.paused && !this.a.ended); },
  heard(id) { return (S.pod.heard && S.pod.heard[id]) || 0; },
  onTime() {
    const a = this.a, t = a.currentTime, dt = t - this.lastT; this.lastT = t;
    if (!a.paused && dt > 0 && dt < 4 && this.ep) {
      S.pod.heard = S.pod.heard || {};
      S.pod.heard[this.ep.id] = (S.pod.heard[this.ep.id] || 0) + dt;
      const wall = dt / (a.playbackRate || 1);
      const rec = day(); rec.sec += wall; rec.listen = (rec.listen || 0) + wall;
      this.checkDone(false);
    }
    if (this.ab && this.ab.b != null && t >= this.ab.b) { a.currentTime = this.ab.a; this.lastT = this.ab.a; }
    const now = Date.now();
    if (now - this.saveAt > 5000) { this.saveAt = now; this.savePos(); }
    if (now - this.uiAt > 400) { this.uiAt = now; this.syncBar(); this.emit(); }
  },
  checkDone(ended) {
    const ep = this.ep; if (!ep || S.pod.done[ep.id]) return;
    const dur = ep.dur || (isFinite(this.a.duration) ? this.a.duration : 0); if (!dur) return;
    const h = this.heard(ep.id);
    if (h >= dur * 0.7 || (ended && h >= dur * 0.4)) {
      S.pod.done[ep.id] = today(); save();
      onEpisodeFinished(ep);
    }
  },
  savePos() { if (!this.ep || !this.a) return; const t = this.a.currentTime; if (t > 3) S.pod.pos[this.ep.id] = Math.floor(t); if (S.pod.last) S.pod.last.at = Date.now(); save(); },
  posState() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    const a = this.a; if (!isFinite(a.duration) || !a.duration) return;
    try { navigator.mediaSession.setPositionState({ duration: a.duration, playbackRate: a.playbackRate || 1, position: Math.min(a.currentTime, a.duration) }); } catch (e) { /* ignore */ }
  },
  sync() {
    const mini = $('#mini');
    if (!this.ep) { mini.hidden = true; return; }
    mini.hidden = false;
    $('#mini-title').textContent = this.ep.t;
    $('#mini-sub').textContent = (this.show && this.show.name) || '';
    const art = this.ep.art || (this.show && this.show.art) || 'icons/icon-192.png';
    const img = $('#mini-art'); if (img.getAttribute('src') !== art) img.src = art;
    $('#mini-play').innerHTML = icon(this.playing() ? 'pause' : 'play');
    $('#mini-fwd').innerHTML = icon('fwd30');
    if ('mediaSession' in navigator) try { navigator.mediaSession.playbackState = this.playing() ? 'playing' : 'paused'; } catch (e) { /* ignore */ }
    this.syncBar(); this.posState(); this.emit();
  },
  syncBar() { const a = this.a, bar = $('#mini-bar'); if (bar) bar.style.width = (a.duration ? (a.currentTime / a.duration) * 100 : 0) + '%'; },
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { this.listeners.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } }); },
  stop() { this.savePos(); this.a.pause(); this.a.removeAttribute('src'); this.a.load(); this.ep = null; S.pod.last = null; save(); this.sync(); },
};

function onEpisodeFinished(ep) {
  const t = Engine.tasks().find(x => x.kind === 'listen');
  if (t && !t.done) { const r = Engine.complete(t.id); toast('今日听力完成', 'checkC'); buzz([12, 40, 12]); if (r.dayFinished) setTimeout(() => celebrateDay(r), 900); }
  else toast('这一集听完了', 'checkC');
  if (NAV.stack.length === 0 && NAV.tab === 'today') rerender();
}

/* full-screen player sheet */
function openPlayer() {
  if (!Player.ep) return;
  const speeds = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
  const html = () => {
    const ep = Player.ep, a = Player.a, playing = Player.playing();
    const art = ep.art || (Player.show && Player.show.art) || 'icons/icon-512.png';
    const dur = isFinite(a.duration) ? a.duration : (ep.dur || 0), p = dur ? (a.currentTime / dur) * 100 : 0;
    const ab = Player.ab;
    return `<div class="player ${playing ? '' : 'paused'}">
      <img class="art" src="${esc(art)}" alt="">
      <div class="ttl">${esc(ep.t)}</div><div class="show">${esc((Player.show && Player.show.name) || '')}</div>
      <div class="scrub"><input type="range" id="pl-scrub" min="0" max="${Math.max(1, Math.round(dur))}" step="1" value="${Math.round(a.currentTime)}" style="--p:${p}%" aria-label="进度">
        <div class="tm"><span id="pl-cur">${fmtTime(a.currentTime)}</span><span id="pl-left">-${fmtTime(Math.max(0, dur - a.currentTime))}</span></div></div>
      <div class="pctl">
        <button class="skip" data-act="pl-back" aria-label="后退 15 秒">${icon('back15')}</button>
        <button class="pp" data-act="pl-toggle" aria-label="播放 / 暂停">${icon(playing ? 'pause' : 'play')}</button>
        <button class="skip" data-act="pl-fwd" aria-label="前进 30 秒">${icon('fwd30')}</button>
      </div>
      <div class="pextra">
        <button class="chip" data-act="pl-speed">${icon('speed')} ${(S.pod.speed || 1)}×</button>
        <button class="chip ${ab ? 'on' : ''}" data-act="pl-ab">${icon('repeat')} ${!ab ? 'A-B 跟读' : ab.b == null ? '设 B 点' : '取消循环'}</button>
        <button class="chip" data-act="pl-replay">${icon('back15')} 重听 5 秒</button>
      </div>
      ${ep.desc ? `<div class="ep-desc">${esc(stripHtml(ep.desc))}</div>` : ''}
      <div class="btns"><button class="btn gray" data-act="pl-stop">${icon('stop')} 停止并关闭播放器</button></div>
    </div>`;
  };
  let off = null;
  openSheet({
    title: '正在播放', html: html(),
    mount(body) {
      const bind = () => {
        const r = $('#pl-scrub', body); if (!r) return;
        r.addEventListener('input', () => { const dur = +r.max; r.style.setProperty('--p', (r.value / dur) * 100 + '%'); $('#pl-cur', body).textContent = fmtTime(+r.value); });
        r.addEventListener('change', () => { Player.a.currentTime = +r.value; Player.lastT = +r.value; Player.posState(); });
      };
      bind();
      let lastPlaying = Player.playing();
      off = Player.on(() => {
        const r = $('#pl-scrub', body); const a = Player.a;
        if (Player.playing() !== lastPlaying) { lastPlaying = Player.playing(); body.innerHTML = html(); bind(); return; }
        if (r && document.activeElement !== r) { const dur = isFinite(a.duration) ? a.duration : 0; if (dur) { r.max = Math.round(dur); r.value = Math.round(a.currentTime); r.style.setProperty('--p', (a.currentTime / dur) * 100 + '%'); $('#pl-cur', body).textContent = fmtTime(a.currentTime); $('#pl-left', body).textContent = '-' + fmtTime(dur - a.currentTime); } }
      });
    },
    onClose() { if (off) off(); },
    acts: {
      'pl-toggle': () => Player.toggle(),
      'pl-back': () => Player.seek(-15), 'pl-fwd': () => Player.seek(30), 'pl-replay': () => Player.seek(-5),
      'pl-speed': (el) => { const i = speeds.indexOf(S.pod.speed || 1); Player.setSpeed(speeds[(i + 1) % speeds.length]); el.innerHTML = icon('speed') + ` ${S.pod.speed}×`; },
      'pl-ab': (el) => {
        const t = Player.a.currentTime;
        if (!Player.ab) { Player.ab = { a: t, b: null }; toast('已设 A 点，播放到句尾再点一次', 'repeat'); }
        else if (Player.ab.b == null) { if (t - Player.ab.a < 1.5) { toast('B 点要在 A 点之后'); return; } Player.ab.b = t; Player.a.currentTime = Player.ab.a; toast('开始循环跟读', 'repeat'); }
        else { Player.ab = null; toast('已取消循环'); }
        el.classList.toggle('on', !!Player.ab);
        el.innerHTML = icon('repeat') + ' ' + (!Player.ab ? 'A-B 跟读' : Player.ab.b == null ? '设 B 点' : '取消循环');
      },
      'pl-stop': () => { Player.stop(); closeSheet(); },
    },
  });
}
GLOBAL_ACTS['player-open'] = () => openPlayer();
GLOBAL_ACTS['player-toggle'] = () => Player.toggle();
GLOBAL_ACTS['player-fwd'] = () => Player.seek(30);

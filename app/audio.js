/* Sound. The course audio is constant-bitrate MP3 where every frame is 120 bytes = 24 ms, so a clip is a byte range
   and a whole lesson can be put together on the phone by joining clips. That track is an ordinary MP3 file for the
   system: it keeps playing with the screen off and shows up on the lock screen. */
import { S, save, track, subscribe } from './store.js';
import { C, FRAME } from './content.js';
import { clamp } from './util.js';

const FB = 120, STORE = 'english-audio-1', url = p => `audio/${p}.mp3${C.vers[p] ? '?v=' + C.vers[p] : ''}`;   // the version changes with the sound, so an old copy is never cut with new positions
const mem = new Map();                                            // whole packs, most recent last
const keep = (p, b) => { mem.delete(p); mem.set(p, b); while (mem.size > 4) mem.delete(mem.keys().next().value); return b; };
const box = () => typeof caches === 'undefined' ? Promise.reject(new Error('no cache')) : caches.open(STORE);

async function whole(p) {
  if (mem.has(p)) return keep(p, mem.get(p));
  try { const r = await (await box()).match(url(p)); if (r) return keep(p, new Uint8Array(await r.arrayBuffer())); } catch (e) { /* private mode */ }
  return null;
}
export async function frames([p, from, n]) {
  const all = await whole(p); if (all) return all.subarray(from * FB, (from + n) * FB);
  const r = await fetch(url(p), { headers: { Range: `bytes=${from * FB}-${(from + n) * FB - 1}` } });
  if (r.status === 206) return new Uint8Array(await r.arrayBuffer());
  if (!r.ok) throw new Error('audio ' + r.status);
  return keep(p, new Uint8Array(await r.arrayBuffer())).subarray(from * FB, (from + n) * FB);
}
/* ---------- downloads for offline use ---------- */
export async function has(p) { try { return !!(await (await box()).match(url(p))); } catch (e) { return false; } }
export async function saved() { try { const have = new Set((await (await box()).keys()).map(r => r.url)); return new Set(packs().filter(p => have.has(new URL(url(p), location.href).href))); } catch (e) { return new Set(); } }
export async function download(p) { const c = await box(); if (await c.match(url(p))) return false; const r = await fetch(url(p)); if (!r.ok || r.status === 206) throw new Error('audio ' + r.status); await c.put(url(p), r); return true; }
/* drop copies of files that have been replaced since */
async function tidy() { try { const c = await box(), now = new Set(packs().map(p => new URL(url(p), location.href).href)); for (const r of await c.keys()) if (!now.has(r.url)) await c.delete(r); } catch (e) { /* private mode */ } }
export const dl = { busy: false, done: 0, total: 0, error: '', stop: false, view: null };
export async function downloadAll(list) {
  if (dl.busy || !list.length) return; const tick = () => dl.view && dl.view(); Object.assign(dl, { busy: true, done: 0, total: list.length, error: '', stop: false }); tick(); await tidy();
  const q = list.slice(); const run = async () => { while (q.length && !dl.stop) { const p = q.shift(); try { await download(p); } catch (e) { dl.error = navigator.onLine ? '有文件没下载成功' : '没有网络'; dl.stop = true; break; } dl.done++; tick(); } };
  await Promise.all([run(), run()]); dl.busy = false; tick();
}
/* on Wi-Fi everything is stored once (about 30 MB); on mobile data only what the next two days need */
export async function prefetch(soon) {
  if (S.settings.offline === false || !navigator.onLine || dl.busy) return; const c = navigator.connection; if (!c || c.saveData) return;
  const free = c.type ? c.type === 'wifi' || c.type === 'ethernet' : c.effectiveType === '4g' && !/Android/i.test(navigator.userAgent), have = await saved(), need = p => !have.has(p) && C.sizes[p];
  await downloadAll([...new Set(free ? [...soon, ...packs()] : soon)].filter(need));
}
export async function removeAudio() { try { await caches.delete(STORE); } catch (e) { /* none */ } mem.clear(); }
export const packs = () => Object.keys(C.sizes);
export const megabytes = list => list.reduce((a, p) => a + (C.sizes[p] || 0), 0) / 1e6;

/* ---------- joining clips ---------- */
let hush = null;
export async function silence(sec) {
  hush = hush || (await frames([C.quiet[0], C.quiet[1], 1])).slice(); const n = Math.max(1, Math.round(sec / FRAME)), b = new Uint8Array(n * FB);
  for (let i = 0; i < n; i++) b.set(hush, i * FB); return b;
}
/* parts: [{ clip: [pack, frame, n] } | { gap: seconds }], each with an optional label; returns one MP3 and the time of every part */
export async function compose(parts) {
  const need = [...new Set(parts.filter(p => p.clip).map(p => p.clip[0]))]; await Promise.all(need.map(async p => { if (await whole(p)) return; try { await download(p); if (await whole(p)) return; } catch (e) { /* no storage: keep it in memory */ } const r = await fetch(url(p)); if (!r.ok) throw new Error('audio ' + r.status); mem.set(p, new Uint8Array(await r.arrayBuffer())); }));
  const bufs = [], marks = []; let n = 0;
  for (const p of parts) { const b = p.gap ? await silence(p.gap) : await frames(p.clip); bufs.push(b); marks.push({ ...p, t: n * FRAME, d: b.length / FB * FRAME }); n += b.length / FB; }
  while (mem.size > 4) mem.delete(mem.keys().next().value);
  return { blob: new Blob(bufs, { type: 'audio/mpeg' }), marks, dur: n * FRAME };
}

/* ---------- short clips ---------- */
const clipURLs = new Map();
async function clipURL(ref) {
  const k = ref.join(':'); if (clipURLs.has(k)) return clipURLs.get(k);
  const u = URL.createObjectURL(new Blob([await frames(ref)], { type: 'audio/mpeg' })); clipURLs.set(k, u);
  if (clipURLs.size > 80) { const [o, v] = clipURLs.entries().next().value; URL.revokeObjectURL(v); clipURLs.delete(o); } return u;
}
const small = typeof Audio !== 'undefined' ? new Audio() : null; let turn = 0;
export const clip = { on: null, subs: new Set() };                // `on` = key of the clip being played
const tell = k => { clip.on = k; clip.subs.forEach(f => f()); };
export function stopClip() { turn++; if (small && !small.paused) small.pause(); if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); if (clip.on) tell(null); }
/* play a clip (or a recording's URL); resolves true when it reaches the end, false if something else interrupted it */
export async function play(ref, { rate = 1, key } = {}) {
  if (!ref || !small) return false; stopClip(); player.pause(); const me = ++turn, k = key || (Array.isArray(ref) ? ref.join(':') : ref); tell(k);
  try {
    const src = Array.isArray(ref) ? await clipURL(ref) : ref; if (me !== turn) return false;
    small.src = src; small.playbackRate = rate; small.preservesPitch = true;
    return await new Promise(res => {
      const end = ok => { small.onended = small.onerror = small.onpause = null; if (me === turn) tell(null); res(ok); };
      small.onended = () => end(true); small.onerror = () => end(false); small.onpause = () => { if (!small.ended) end(false); };
      small.play().catch(() => end(false));
    });
  } catch (e) { if (me === turn) tell(null); if (typeof navigator !== 'undefined' && !navigator.onLine) clip.offline && clip.offline(); return false; }
}
/* the phone's own voice, for words that have no recording */
export function speak(text, rate = 0.95) {
  if (typeof speechSynthesis === 'undefined' || !text) return Promise.resolve(false); stopClip(); player.pause(); const me = ++turn; tell('say:' + text);
  return new Promise(res => {
    const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices(); u.lang = 'en-GB'; u.rate = rate;
    u.voice = v.find(x => /en[-_]GB/i.test(x.lang) && /google|natural|online/i.test(x.name)) || v.find(x => /en[-_]GB/i.test(x.lang)) || v.find(x => /^en/i.test(x.lang)) || null;
    const end = () => { if (me === turn) tell(null); res(true); }; u.onend = end; u.onerror = end; speechSynthesis.speak(u);
  });
}
if (typeof speechSynthesis !== 'undefined') { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }

/* ---------- the long player: episodes, the ears-only track, podcasts ---------- */
const big = typeof document !== 'undefined' ? document.getElementById('audio') || document.body.appendChild(Object.assign(document.createElement('audio'), { id: 'audio' })) : null;
export const player = {
  item: null, subs: new Set(), last: 0, at: 0, error: '', loop: null,
  on(f) { this.subs.add(f); return () => this.subs.delete(f); }, emit() { this.subs.forEach(f => f()); },
  get time() { return big ? big.currentTime : 0; }, get dur() { const d = big && big.duration; return isFinite(d) && d > 0 ? d : (this.item && this.item.dur) || 0; },
  get playing() { return !!(big && this.item && !big.paused && !big.ended); },
  is(id) { return !!(this.item && this.item.id === id); },
  /* item: { id, kind, title, sub, src, dur, art, strand, marks, from, onEnd, onTick, keepPos } */
  async load(item, autoplay = true) {
    stopClip(); if (this.is(item.id) && big.getAttribute('src')) { Object.assign(this.item, { onEnd: item.onEnd, onTick: item.onTick }); if (autoplay) this.play(); return; }
    this.leave(); this.item = item; this.error = ''; this.last = 0; this.loop = null; this.emit();
    let src = item.src;
    if (item.pack) { const b = await whole(item.pack); if (!this.is(item.id)) return; src = b ? (this.blob = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }))) : url(item.pack); }
    big.src = src; big.playbackRate = this.rate; big.preservesPitch = true;
    if (item.from > 1) { const go = () => { big.removeEventListener('loadedmetadata', go); if (item.from < this.dur - 5) { big.currentTime = item.from; this.last = item.from; } }; big.addEventListener('loadedmetadata', go); }
    this.meta(); if (autoplay) this.play(); this.emit();
  },
  get rate() { return S.settings.speed || 1; },
  setRate(r) { S.settings.speed = r; save(); if (big) big.playbackRate = r; this.pos(); this.emit(); },
  play() { if (!this.item) return; stopClip(); this.meta(); const p = big.play(); if (p) p.catch(e => { if (e.name === 'AbortError') return; this.error = e.name === 'NotAllowedError' ? '点一下播放按钮开始' : navigator.onLine ? '音频打不开，稍后再试' : '没有网络，这段音频还没下载'; this.emit(); }); },
  pause() { if (big && !big.paused) big.pause(); },
  toggle() { this.playing ? this.pause() : this.play(); },
  seek(t) { if (!big) return; big.currentTime = clamp(t, 0, Math.max(0, this.dur - 0.2)); this.last = big.currentTime; this.pos(); this.emit(); },
  skip(d) { this.seek(this.time + d); },
  mark() { const m = this.item && this.item.marks; if (!m) return -1; const t = this.time + 0.05; let i = m.findIndex(x => t < x.t + x.d); return i < 0 ? m.length - 1 : i; },
  leave() { if (this.item) this.keep(); if (this.blob) { URL.revokeObjectURL(this.blob); this.blob = null; } if (this.item && this.item.revoke) URL.revokeObjectURL(this.item.src); },
  stop() { this.leave(); this.item = null; if (big) { big.pause(); big.removeAttribute('src'); big.load(); } if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; this.emit(); },
  keep() { const i = this.item; if (!i || !big) return; if (i.kind === 'podcast') { if (big.currentTime > 3) S.pod.pos[i.id] = Math.floor(big.currentTime); if (S.pod.last) S.pod.last.at = Date.now(); } else if (i.kind === 'episode') S.story.pos[i.n] = big.ended ? 0 : Math.floor(big.currentTime); save(); },
  meta() {
    if (!('mediaSession' in navigator) || !this.item || typeof MediaMetadata === 'undefined') return; const i = this.item;
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: i.title, artist: i.sub || 'English Daily', album: 'English Daily', artwork: i.art ? [{ src: i.art, sizes: '600x600' }] : [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) { /* old browser */ }
    const jump = i.marks && i.onSkip;
    const h = { play: () => this.play(), pause: () => this.pause(), seekbackward: d => this.skip(-((d && d.seekOffset) || 10)), seekforward: d => this.skip((d && d.seekOffset) || 10), seekto: d => { if (d && d.seekTime != null) this.seek(d.seekTime); }, previoustrack: () => jump ? i.onSkip(-1) : this.skip(-10), nexttrack: () => jump ? i.onSkip(1) : this.skip(30) };
    for (const k in h) try { navigator.mediaSession.setActionHandler(k, h[k]); } catch (e) { /* unsupported */ }
  },
  pos() { if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState || !this.dur) return; try { navigator.mediaSession.setPositionState({ duration: this.dur, playbackRate: big.playbackRate || 1, position: Math.min(this.time, this.dur) }); } catch (e) { /* out of range while seeking */ } },
};
if (big) {
  big.preload = 'auto';
  big.addEventListener('timeupdate', () => {
    const p = player, i = p.item, t = big.currentTime, dt = t - p.last; p.last = t; if (!i) return;
    if (!big.paused && dt > 0 && dt < 4) { track(i.strand || 'in', dt / (big.playbackRate || 1)); if (i.kind === 'podcast') S.pod.heard[i.id] = (S.pod.heard[i.id] || 0) + dt; }
    if (p.loop && t >= p.loop[1]) { p.seek(p.loop[0]); return; }
    if (i.onTick) i.onTick(t); if (Date.now() - p.at > 5000) { p.at = Date.now(); p.keep(); } p.emit();
  });
  for (const e of ['play', 'pause', 'loadedmetadata', 'seeked', 'waiting', 'playing']) big.addEventListener(e, () => { if (e === 'play') { player.last = big.currentTime; player.error = ''; } if (e === 'pause') player.keep(); if ('mediaSession' in navigator && player.item) navigator.mediaSession.playbackState = player.playing ? 'playing' : 'paused'; player.pos(); player.emit(); });
  big.addEventListener('ended', () => { const i = player.item; player.keep(); player.emit(); if (i && i.onEnd) i.onEnd(); });
  big.addEventListener('error', () => { if (!big.getAttribute('src')) return; player.error = navigator.onLine ? '音频打不开，稍后再试' : '没有网络，这段音频还没下载'; player.emit(); });
}
export { subscribe };

/* podcasts play inside the app. Episodes come from Apple's public directory (JSONP, so no CORS problem), with the show's RSS feed as fallback */
import { S, save } from './store.js';
import { dkey } from './dates.js';
import { load } from './content.js';

export let SHOWS = [];
export const SHOWS_TEMP = {};                                     // found by search, not yet added
export const ready = () => load('podcasts').then(x => { SHOWS = x; return x; });
export const shows = () => SHOWS.concat(S.pod.subs);
export const show = id => shows().find(p => p.id === id) || null;

function jsonp(url, timeout = 12000) {
  return new Promise((resolve, reject) => {
    const cb = '__ed' + Math.random().toString(36).slice(2), s = document.createElement('script'); let over = false;
    const end = () => { over = true; clearTimeout(timer); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); };
    const timer = setTimeout(() => { if (!over) { end(); reject(new Error('timeout')); } }, timeout);
    window[cb] = d => { if (!over) { end(); resolve(d); } }; s.onerror = () => { if (!over) { end(); reject(new Error('network')); } };
    s.src = `${url}${url.includes('?') ? '&' : '?'}callback=${cb}`; document.head.appendChild(s);
  });
}
async function text(url) {
  let last; for (const u of [url, 'https://corsproxy.io/?url=' + encodeURIComponent(url), 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url)]) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } catch (e) { last = e; } finally { clearTimeout(t); }
  } throw last;
}
const https = u => u ? String(u).trim().replace(/^http:\/\//i, 'https://').replace('/proto/http/', '/proto/https/') : '';
const secs = s => { s = String(s || '').trim(); return !s ? 0 : /^\d+$/.test(s) ? +s : s.split(':').reduce((a, x) => a * 60 + (+x || 0), 0); };
const video = u => /\.(mp4|m4v|mov)(\?|$)/i.test(u);

async function fromApple(p) {
  const r = (await jsonp(`https://itunes.apple.com/lookup?id=${p.itunes}&media=podcast&entity=podcastEpisode&limit=60`)).results || [];
  const head = r.find(x => x.wrapperType === 'track' || x.kind === 'podcast') || {};
  const eps = r.filter(x => x.wrapperType === 'podcastEpisode' || x.kind === 'podcast-episode').map(x => ({ id: String(x.trackId || x.episodeGuid || x.episodeUrl), t: x.trackName || '', d: String(x.releaseDate || '').slice(0, 10), dur: Math.round((x.trackTimeMillis || 0) / 1000), url: https(x.episodeUrl), desc: String(x.description || x.shortDescription || '').slice(0, 1600), art: x.artworkUrl600 || x.artworkUrl160 || '' })).filter(e => e.url && !video(e.url));
  if (!eps.length) throw new Error('empty'); eps.sort((a, b) => b.d.localeCompare(a.d));
  return { art: head.artworkUrl600 || eps[0].art || '', eps };
}
async function fromFeed(url) {
  const x = new DOMParser().parseFromString(await text(url), 'text/xml'), ch = x.querySelector('channel'); if (!ch) throw new Error('feed');
  const img = el => { const n = el.getElementsByTagName('itunes:image')[0]; return n ? n.getAttribute('href') : ''; }, art = img(ch) || (ch.querySelector('image > url') || {}).textContent || '';
  const eps = [...x.querySelectorAll('item')].slice(0, 60).map(it => { const enc = it.querySelector('enclosure'), q = s => (it.querySelector(s) || {}).textContent || '', d = new Date(q('pubDate')); return { id: q('guid') || (enc && enc.getAttribute('url')), t: q('title'), d: isNaN(d) ? '' : dkey(d), dur: secs((it.getElementsByTagName('itunes:duration')[0] || {}).textContent), url: https(enc && enc.getAttribute('url')), desc: q('description').slice(0, 1600), art: img(it) || art }; }).filter(e => e.url && !video(e.url));
  if (!eps.length) throw new Error('empty'); return { art, eps };
}
const mem = {};
export function cached(id) { if (mem[id]) return mem[id]; try { const c = JSON.parse(localStorage.getItem('ed.pod.' + id) || 'null'); if (c) mem[id] = { art: c.art || (c.show && c.show.art) || '', eps: c.eps, at: c.at }; return mem[id] || null; } catch (e) { return null; } }
export async function episodes(id, force) {
  const c = cached(id); if (c && !force && Date.now() - c.at < 6 * 3600e3) return c; const p = show(id) || SHOWS_TEMP[id]; if (!p) throw new Error('unknown show');
  let d = null, err; try { d = await fromApple(p); } catch (e) { err = e; } if (!d && p.rss) try { d = await fromFeed(p.rss); } catch (e) { err = e; }
  if (!d) { if (c) return c; throw err; } d.at = Date.now(); mem[id] = d; try { localStorage.setItem('ed.pod.' + id, JSON.stringify(d)); } catch (e) { /* storage full: keep it in memory */ } return d;
}
export async function search(term) { const r = await jsonp(`https://itunes.apple.com/search?media=podcast&entity=podcast&limit=15&term=${encodeURIComponent(term)}`); return (r.results || []).map(x => ({ id: 'it' + x.collectionId, itunes: x.collectionId, name: x.collectionName, by: x.artistName, art: x.artworkUrl600 || x.artworkUrl100 || '', rss: x.feedUrl || '', lv: '', len: '', desc: x.primaryGenreName || '', custom: true })); }
export function subscribe(p) { if (!show(p.id)) S.pod.subs.push(p); save(); }
export function unsubscribe(id) { S.pod.subs = S.pod.subs.filter(p => p.id !== id); save(); }
/* one episode to suggest: the one you started, else the newest you have not heard from a show at your level */
export function suggest(lv = 'B2') { const order = lv === 'C1' ? ['witness', 'shortwave', 'ted', 'leftn', '6me'] : ['6me', 'leftn', 'lec', 'witness']; for (const id of order) { const sh = show(id), c = sh && cached(id), e = c && c.eps.find(x => !S.pod.done[x.id]); if (e) return { show: sh, ep: e }; } return null; }
export const playerItem = (p, e, extra = {}) => ({ id: 'pod:' + e.id, kind: 'podcast', pid: e.id, title: e.t, sub: p.name, src: e.url, dur: e.dur, art: e.art || p.art || (cached(p.id) || {}).art || '', strand: 'in', from: S.pod.pos['pod:' + e.id] || S.pod.pos[e.id] || 0, show: { id: p.id, name: p.name }, ep: e, ...extra });
export const heardEnough = e => { const h = S.pod.heard['pod:' + e.id] || S.pod.heard[e.id] || 0; return !!e.dur && h >= e.dur * 0.7; };

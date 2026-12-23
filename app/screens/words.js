/* look a word up, keep it with the sentence you met it in */
import { html, useState, useEffect, sheet, Btn, Sound, toast } from '../ui.js';
import { C, load, peek } from '../content.js';
import { addMine } from '../cards.js';
import { words } from '../util.js';

const RULES = [[/'s$/, ''], [/ies$/, 'y'], [/es$/, ''], [/s$/, ''], [/ied$/, 'y'], [/ed$/, ''], [/d$/, ''], [/ing$/, ''], [/ing$/, 'e'], [/er$/, ''], [/r$/, ''], [/est$/, ''], [/st$/, ''], [/ier$/, 'y'], [/iest$/, 'y']];
export function lookup(raw) {
  const d = peek('dict'); if (!d) return null; const w = String(raw).toLowerCase().replace(/’/g, "'"), hit = x => d.w[x] ? { w: x, ipa: d.w[x][0], zh: d.w[x][1] } : null;
  if (hit(w)) return hit(w); if (d.f[w]) return hit(d.f[w]);
  for (const [a, b] of RULES) if (a.test(w)) { const x = w.replace(a, b), y = x.replace(/([bdgklmnprt])\1$/, '$1'); if (hit(x) || hit(y)) return hit(x) || hit(y); }
  if (w.includes('-')) { const p = w.split('-').map(lookup).filter(Boolean); if (p.length) return { w, ipa: '', zh: p.map(x => `${x.w} ${x.zh}`).join('；') }; } return null;
}
/* the word under a tap or a long press */
export function wordAt(ev) {
  const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(ev.clientX, ev.clientY) : null; let node = r && r.startContainer, at = r && r.startOffset;
  if (!r && document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(ev.clientX, ev.clientY); node = p && p.offsetNode; at = p && p.offset; }
  if (!node || node.nodeType !== 3) return null; const t = node.data, ok = c => /[A-Za-z’'-]/.test(c || ''); let a = at, b = at; if (!ok(t[a]) && ok(t[a - 1])) a--; if (!ok(t[a])) return null;
  b = a; while (ok(t[a - 1])) a--; while (ok(t[b])) b++; const w = t.slice(a, b).replace(/^['’-]+|['’-]+$/g, ''); if (!/[A-Za-z]{2}/.test(w)) return null;
  const m = document.createRange(); m.setStart(node, a); m.setEnd(node, b); const q = m.getBoundingClientRect(); if (ev.clientX < q.left - 14 || ev.clientX > q.right + 14 || ev.clientY < q.top - 10 || ev.clientY > q.bottom + 10) return null;
  const el = node.parentElement.closest('p, .ln, li') || node.parentElement; return { word: w, open: (ctx = {}) => wordSheet(w, { ex: sentence(el.textContent, w), ...ctx }) };
}
const sentence = (t, w) => { const s = String(t).match(/[^.!?]+[.!?]+["”’']?|[^.!?]+$/g) || [t]; return (s.find(x => words(x).some(y => y.toLowerCase() === w.toLowerCase())) || s[0]).trim(); };
export const onWord = ctx => ev => { if (ev.target.closest('button,a,input,textarea') || String(getSelection()).trim()) return; const w = wordAt(ev); if (w) w.open(ctx); };

export function wordSheet(w, ctx = {}) {
  sheet(({ close }) => {
    const [ready, setReady] = useState(!!peek('dict')), [more, setMore] = useState(null), [state, setState] = useState(''); useEffect(() => { if (!ready) load('dict').then(() => setReady(true), () => setReady(true)); }, []);
    const d = lookup(w), base = d ? d.w : w.toLowerCase(), known = [...C.cards.values()].filter(c => !c.deck.endsWith('x') && words(c.term).some(x => x.toLowerCase() === base)).slice(0, 3);
    const online = async () => { setState('load'); try { const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(base)}`); if (!r.ok) throw 0; const j = await r.json(); setMore(j[0].meanings.slice(0, 3).map(m => ({ p: m.partOfSpeech, d: m.definitions.slice(0, 2) }))); setState(''); } catch (e) { setState(navigator.onLine ? '词典里没有这个词。' : '没有网络，查不了英文释义。'); } };
    const add = () => { const r = addMine({ term: base, zh: d ? d.zh : '', ex: ctx.ex || '', exzh: ctx.exzh || '', clip: ctx.clip || null, ep: ctx.ep || null }); close(); toast(r.dup ? '短语本里已经有了' : '已加入短语本，下次复习会出现'); };
    return html`<div style="display:flex;align-items:center;gap:12px">${d && d.ipa && html`<span class="quiet">/${d.ipa}/</span>`}<${Sound} text=${base} label="发音" /></div><p style="font-size:1.25rem;font-weight:600;margin-top:12px;line-height:1.5">${d ? d.zh : ready ? '离线词典里没有这个词。' : '正在查'}</p>
      ${ctx.ex && html`<p class="en quiet" style="margin-top:12px;font-size:1.125rem;line-height:1.5">${ctx.ex}</p>`}
      ${more && html`<div style="margin-top:16px">${more.map(m => html`<p class="quiet small" style="margin-top:10px">${m.p}</p>${m.d.map(x => html`<p class="en" style="line-height:1.5">${x.definition}</p>${x.example && html`<p class="en quiet" style="line-height:1.5">${x.example}</p>`}`)}`)}</div>`}
      ${known.length > 0 && html`<div class="rows" style="margin-top:18px">${known.map(c => html`<div class="row"><span class="tx"><span class="a en" style="display:block">${c.term}</span><span class="b" style="display:block">${c.zh}</span></span></div>`)}</div>`}
      <div class="stack" style="margin-top:20px"><${Btn} icon="plus" onClick=${add}>加入短语本</${Btn}>${!more && html`<button class="btn plain" disabled=${state === 'load'} onClick=${online}>${state === 'load' ? '正在查英文释义' : '看英文释义'}</button>`}${state && state !== 'load' && html`<p class="quiet" style="text-align:center">${state}</p>`}</div>`;
  }, { title: html`<span class="en">${w}</span>` });
}

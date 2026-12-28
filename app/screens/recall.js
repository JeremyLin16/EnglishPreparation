/* review: think first, then look. Swipe right = remembered, left = not. */
import { html, useEffect, useLayoutEffect, useRef, useRedraw, useStore, useStrand, Session, I, Btn, Row, Sound, Marked, Blanked, say, spring, tracker, project, buzz, toast, back, go, sheet, reduced } from '../ui.js';
import { S, save, day, pace } from '../store.js';
import { plan, phase } from '../route.js';
import { today, md } from '../dates.js';
import { C, card, phrasesOf } from '../content.js';
import { due, fresh, grade, preview, mode, span, load, removeMine } from '../cards.js';
import { clone } from '../util.js';
import { finish } from './today.js';

function begin(q) {
  const p = plan(); let old = [], add = [];
  if (q.stop) { old = due().slice(0, p.waiting || 0); add = fresh(p.mode === 'five' && !old.length ? 5 : p.fresh, { level: p.lv, phase: phase().id }); }
  else if (q.deck) { const inDeck = id => { const c = card(id); return c && c.deck === q.deck; }; old = due().filter(inDeck); const all = q.deck === 'my' ? S.mine.map(m => 'my:' + m.id) : q.deck === 'fix' ? S.fixes.map(f => 'fix:' + f.id) : [...C.cards.values()].filter(c => c.deck === q.deck).map(c => c.id); add = all.filter(id => !S.cards[id]).slice(0, Math.max(0, 10 - Math.floor(old.length / 3))); }
  else { old = due().slice(0, load().cap); add = fresh(old.length > 12 ? 4 : 8, { level: p.lv, phase: phase().id }); }
  const list = []; old = old.slice(); add = add.slice(); while (old.length || add.length) { list.push(...old.splice(0, 3).map(id => ({ id }))); if (add.length) list.push({ id: add.shift() }); }
  return { list, total: list.length, ok: 0, n: 0, over: new Set(), undo: null, key: 0, open: false, t0: Date.now(), isNew: new Set(list.map(x => x.id).filter(id => !S.cards[id])), took: { card: [0, new Set()], fresh: [0, new Set()] } };
}
const modeOf = it => { const c = card(it.id); return !it.shown || S.cards[it.id] ? mode(it.id) : c.kind === 'word' || !c.ex ? 'word' : c.kind === 'form' ? 'form' : c.kind === 'fix' ? 'fix' : 'gap'; };

export function Recall({ q }) {
  useStrand('lang'); const f = useRedraw(), ref = useRef(null), fly = useRef(null); if (!ref.current) ref.current = begin(q);
  const s = ref.current, it = s.list[0], c = it && card(it.id), m = it && modeOf(it), intro = m === 'new';
  /* how long phrases really take you, so that the minutes on the line are honest. A break does not count */
  const timed = () => { const t = s.took[s.isNew.has(it.id) ? 'fresh' : 'card'], now = Date.now(); t[0] += Math.min(60, (now - s.t0) / 1000); t[1].add(it.id); s.t0 = now; };
  const end = () => { for (const k in s.took) pace(k, s.took[k][0], s.took[k][1].size); save(true); if (q.stop) finish(q.stop, { txt: s.total ? `${s.total} 个短语，${s.ok} 个一次就想起来了` : '没有到期的短语' }); else { back(); if (s.n) toast(`复习了 ${s.over.size} 个短语`); } };
  const step = () => { s.open = false; s.key++; if (!s.list.length) end(); else f(); };
  const keepUndo = () => { s.undo = { id: it.id, mem: S.cards[it.id] ? clone(S.cards[it.id]) : null, list: s.list.slice(), ok: s.ok, n: s.n, over: new Set(s.over), rv: day().rv ? day().rv.slice() : null, fresh: day().fresh || 0 }; };
  const judge = g => {
    keepUndo(); timed(); s.list.shift(); grade(it.id, g); if (!it.again) { s.n++; if (g > 1) s.ok++; }
    if (g === 1) s.list.splice(Math.min(4, s.list.length), 0, { id: it.id, shown: true, again: true }); else s.over.add(it.id); step();
  };
  const met = known => { keepUndo(); timed(); s.list.shift(); if (known) { grade(it.id, 4); s.n++; s.ok++; s.over.add(it.id); } else s.list.splice(Math.min(4, s.list.length), 0, { id: it.id, shown: true }); step(); };
  const undo = () => { const u = s.undo; if (!u) return; if (u.mem) S.cards[u.id] = u.mem; else delete S.cards[u.id]; const d = day(); if (u.rv) d.rv = u.rv; else delete d.rv; d.fresh = u.fresh; Object.assign(s, { list: u.list, ok: u.ok, n: u.n, over: u.over, undo: null, open: true }); s.key++; save(); f(); };
  const show = () => { if (s.open || intro) return; s.open = true; buzz(6); f(); if (S.settings.autoplay) say(c.audio && c.audio.ex, c.kind === 'fix' ? c.term : c.ex || c.term); };
  const leave = (dir, fn) => { if (fly.current) fly.current(dir, fn); else fn(); };
  useEffect(() => { if (!it) { if (q.stop) finish(q.stop, { txt: '没有到期的短语' }); return; } if (!S.settings.autoplay) return; let live = true; if (intro) say(c.audio && c.audio.term, c.term).then(ok => ok && live && c.ex && say(c.audio && c.audio.ex, c.ex)); else if (m === 'hear') say(c.audio.ex); return () => { live = false; }; }, [s.key]);
  useEffect(() => { const k = e => { if (e.target.closest && e.target.closest('input,textarea,button')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); intro ? leave(1, () => met(false)) : show(); } else if (s.open && (e.key === 'ArrowRight' || e.key === '2')) leave(1, () => judge(3)); else if (s.open && (e.key === 'ArrowLeft' || e.key === '1')) leave(-1, () => judge(1)); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  if (!it) return html`<${Session} at=${1}><div class="empty"><h1>现在没有要复习的</h1><p class="quiet">到期的短语都看过了，明天再来。</p></div></${Session}>`;
  const p = s.open ? preview(it.id) : null;
  return html`<${Session} h="复习" tone="wash" at=${s.total ? s.over.size / s.total : 0} label="复习进度" body="height:100%" right=${html`<button class="ib" onClick=${undo} disabled=${!s.undo} aria-label="撤销上一个"><${I} n="undo" /></button>`}
    foot=${intro ? html`<div class="judge"><button class="btn soft" onClick=${() => leave(1, () => met(true))}>早就会了<small>${span(preview(it.id)[3])}后再看</small></button><button class="btn" onClick=${() => leave(1, () => met(false))}>记一下<small>等会儿考你</small></button></div>`
      : s.open ? html`<div class="judge"><button class="btn soft" onClick=${() => leave(-1, () => judge(1))}>没想起来<small>等会儿再来一次</small></button><button class="btn" onClick=${() => leave(1, () => judge(3))}>想起来了<small>${span(p[2])}后再看</small></button></div>` : html`<${Btn} style="min-height:62px" onClick=${show}>看答案</${Btn}>`}>
    <div class="deck">${s.list.length > 1 && html`<div class="card next" aria-hidden="true"></div>`}<${Card} key=${s.key} c=${c} m=${m} open=${s.open || intro} intro=${intro} fly=${fly} onTap=${show} onYes=${() => intro ? met(false) : judge(3)} onNo=${() => intro ? met(false) : judge(1)} /></div></${Session}>`;
}

function Card({ c, m, open, intro, fly, onTap, onYes, onNo }) {
  const el = useRef(), st = useRef({ x: 0, a: null, moved: false, gone: false }).current;
  const put = x => { st.x = x; const e = el.current; if (!e) return; e.style.transform = `translateX(${x}px) rotate(${x / 26}deg)`; const y = e.querySelector('.verdict.y'), n = e.querySelector('.verdict.n'); if (y) { y.style.opacity = Math.min(1, Math.max(0, x - 24) / 70); n.style.opacity = Math.min(1, Math.max(0, -x - 24) / 70); } };
  const out = (dir, v, fn) => { if (st.gone) return; st.gone = true; if (st.a) st.a.stop(); const w = innerWidth + 90; let sent = false; const ok = () => { if (!sent) { sent = true; fn(); } }; if (reduced()) { ok(); return; } st.a = spring(st.x, dir * w, { v, response: 0.3, step: x => { put(x); if (Math.abs(x) > w * 0.72) ok(); }, done: ok }); };
  useLayoutEffect(() => { const e = el.current; if (e.animate && !reduced()) e.animate([{ transform: 'translateY(12px) scale(.955)', opacity: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.22,.8,.24,1)' }); fly.current = (dir, fn) => { buzz(dir > 0 ? 10 : [8, 40, 8]); out(dir, dir * 900, fn); }; return () => { if (st.a) st.a.stop(); }; }, []);
  const down = e => {
    if (e.button || st.gone || e.target.closest('button,input')) return; const x0 = e.clientX, y0 = e.clientY, t = tracker(), g = el.current, base = st.x; let on = false; st.moved = false; if (st.a) st.a.stop(); t.add(x0);
    const move = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; t.add(ev.clientX); if (!on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.2) return; if (!open) return; on = true; st.moved = true; g.setPointerCapture(ev.pointerId); } put(base + dx); };
    const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); if (!on) { if (st.x) put(0); return; } const v = t.v, end = st.x + project(v); if (Math.abs(end) > 130 && Math.sign(end) === Math.sign(st.x)) { buzz(end > 0 ? 10 : [8, 40, 8]); out(Math.sign(end), v, end > 0 ? onYes : onNo); } else st.a = spring(st.x, 0, { v, damping: 0.8, response: 0.34, step: put }); };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  };
  return html`<div class="card" ref=${el} onPointerDown=${down} onClick=${e => { if (!st.moved && !e.target.closest('button')) onTap(); }}>${!intro && html`<span class="verdict y" aria-hidden="true">想起来了</span><span class="verdict n" aria-hidden="true">没想起来</span>`}<${Face} c=${c} m=${m} open=${open} /></div>`;
}

const Voice = ({ c, x = 'ex', label }) => html`<${Sound} clip=${c.audio && c.audio[x]} text=${x === 'ex' ? c.ex : c.term} label=${label} />`;
const Under = ({ c, term = true }) => html`<div class="under fadein">${term && html`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b class="en" style="font-size:1.25rem">${c.term}</b>${c.audio && c.audio.term && html`<${Voice} c=${c} x="term" label="短语" />`}</div>`}<p>${c.pos && html`<span class="quiet">${c.pos} </span>`}${c.zh}</p></div>`;
/* what is on the card, by mode; `open` = the answer is visible */
export function Face({ c, m, open }) {
  const ex = html`<p class="en big">${open ? html`<${Marked} text=${c.ex} spans=${c.spans} />` : html`<${Blanked} text=${c.ex} spans=${c.spans} />`}</p>`;
  if (m === 'new') return html`<p class="cue">${c.ep ? `来自第 ${c.ep[0]} 集` : '新短语'}</p><div class="mid"><div><p class=${`en term`}>${c.term}</p><p class="zh" style="margin-top:8px">${c.zh}</p>${c.pos && html`<p class="cue">${c.pos}</p>`}</div>${c.kind === 'fix' && html`<p class="cue">你写过：<span class="en">${c.bad}</span></p>`}${c.ex && c.kind !== 'fix' && html`<div>${ex}<p class="quiet" style="margin-top:8px">${c.exzh}</p></div>`}</div><div class="tags"><${Voice} c=${c} x="term" label=${c.kind === 'word' ? '发音' : '短语'} />${c.ex && c.kind !== 'fix' && html`<${Voice} c=${c} label="例句" />`}</div>`;
  if (m === 'fix') return html`<p class="cue">你写过这句话，哪里要改？</p><div class="mid"><p class="en big" style=${open ? 'color:var(--text2);text-decoration:line-through;text-decoration-thickness:1.5px;font-size:1.25rem' : ''}>${c.bad}</p>${open && html`<p class="en big fadein">${c.term}</p>`}</div>${open && html`<div class="under fadein"><p>${c.zh || '记住正确的说法。'}</p></div>`}`;
  if (m === 'word') return html`<p class="cue">是什么意思？</p><div class="mid"><p class="en term">${c.term}</p>${open && html`<div class="fadein"><p class="zh">${c.zh}</p><p class="cue">${c.pos}</p></div>`}</div><div class="tags"><${Voice} c=${c} x="term" label="发音" /></div>`;
  if (m === 'form') return html`<p class="cue">填上正确的形式</p><div class="mid">${ex}<p class="quiet">${c.exzh}</p></div>${html`<div class="under"><p><b class="en" style="font-size:1.1875rem">${c.term}</b> ${c.zh.split(' · ')[0]}</p>${open && html`<p class="en quiet fadein" style="font-size:1.0625rem">${c.zh.split(' · ').slice(1).join(', ')}</p>`}</div>`}`;
  if (m === 'hear') return html`<p class="cue">听一听，这句话是什么意思？</p><div class="mid">${open ? html`<div class="fadein">${ex}<p class="quiet" style="margin-top:10px">${c.exzh}</p></div>` : html`<button class="bigplay" style="margin:0 auto" aria-label="再听一遍" onClick=${e => { e.stopPropagation(); say(c.audio.ex); }}><${I} n="sound" /></button>`}</div>${open ? html`<${Under} c=${c} />` : ''}`;
  if (m === 'gap') return html`<p class="cue">${c.zh}</p><div class="mid">${ex}<p class="quiet">${c.exzh}</p></div>${open ? html`<div class="under fadein"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b class="en" style="font-size:1.25rem">${c.term}</b><${Voice} c=${c} label="再听一遍" /></div></div>` : ''}`;
  return html`<p class="cue">用英语怎么说？说出声来</p><div class="mid"><div><p class="zh">${c.zh}</p>${c.exzh && !open && html`<p class="quiet" style="margin-top:12px;font-size:1.125rem">${c.exzh}</p>`}</div>${open && html`<div class="fadein"><p class="en term">${c.term}</p>${c.ex && html`<div style="margin-top:14px">${ex}</div>`}</div>`}</div>${open && html`<div class="tags fadein"><${Voice} c=${c} label="听例句" /></div>`}`;
}

/* the phrases of a text or a recording you have just finished */
export function NewPhrases({ from }) {
  useStore(); const l = phrasesOf(from).map(card), k = l.filter(c => S.cards[c.id]).length; if (!l.length) return null;
  return html`<section style="margin-top:36px"><h2 style="font-size:1.1875rem">里面的 ${l.length} 个短语</h2><p class="quiet" style="margin-top:4px">${k === l.length ? '都已经在复习里了。' : '接下来几天会出现在复习里。点一个，看例句。'}</p><div class="rows" style="margin-top:6px">${l.map(c => html`<${Row} en a=${c.term} b=${c.zh} onClick=${() => phraseSheet(c.id)} />`)}</div></section>`;
}
/* everything about one phrase, from any list */
export function phraseSheet(id) {
  const c = card(id); if (!c) return; sheet(({ close }) => {
    const m = S.cards[id], mine = id.startsWith('my:');
    return html`${c.kind === 'fix' ? html`<p class="quiet">你写过：<span class="en">${c.bad}</span></p>` : ''}<p class="zh" style="font-size:1.25rem;font-weight:650">${c.zh}</p>${c.pos && html`<p class="quiet">${c.pos}</p>`}${c.ex && c.kind !== 'fix' && html`<p class="en" style="font-size:1.375rem;line-height:1.5;margin-top:18px"><${Marked} text=${c.ex} spans=${c.spans} /></p><p class="quiet" style="margin-top:6px">${c.exzh}</p>`}
      <div class="tags" style="margin-top:16px"><${Voice} c=${c} x="term" label="短语" />${c.ex && html`<${Voice} c=${c} label="例句" />`}</div>
      <p class="quiet small" style="margin:18px 0">${m ? `复习过 ${m.reps} 次，下次${m.due <= today() ? '今天' : ` ${md(m.due)}`}。${m.s >= 21 ? '已经记牢。' : ''}` : '还没开始学。'}</p>
      <div class="stack">${c.ep && html`<button class="btn soft" onClick=${() => close(() => go(`/study/${c.ep[0]}?line=${c.ep[1]}`))}>去第 ${c.ep[0]} 集听原句</button>`}${!m && html`<button class="btn" onClick=${() => { grade(id, 3); close(); toast('加进复习了'); }}>加进复习</button>`}${mine && html`<button class="btn danger" onClick=${() => { removeMine(id); close(); toast('已删除'); }}>从短语本删除</button>`}</div>`;
  }, { title: html`<span class="en">${c.term}</span>` });
}

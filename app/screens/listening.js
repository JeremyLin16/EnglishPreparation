/* exam listening: read the questions, hear everything twice, then see why, hear the exact sentence again and study the script */
import { html, useState, useEffect, useRef, useRedraw, useStore, useData, useStrand, usePlayer, useAwake, Session, Page, Loading, I, Btn, Row, Sound, Seg, Speed, buzz, back, sheet, toast } from '../ui.js';
import { S, set, save, answered } from '../store.js';
import { today } from '../dates.js';
import { level, paperMinutes } from '../route.js';
import { LIS, EXAM_INFO } from '../plan.js';
import { C, load } from '../content.js';
import { compose, player, stopClip } from '../audio.js';
import { accepts, clock } from '../util.js';
import { finish } from './today.js';
import { T0 } from './episode.js';
import { wordAt } from './words.js';
import { NewPhrases } from './recall.js';

const PART = (lv, n) => EXAM_INFO[lv].papers[2][2][n - 1][1], nameOf = x => `${x.lv} 听力 Part ${x.part}，${PART(x.lv, x.part)}`, pack = x => 'l-' + x.id, L = 'ABCDEFGH';
const HOW = {
  'B2:1': '八段录音，每段一道题，选 A、B 或 C。', 'B2:2': '听一个人讲话，把十个句子补完整。每空写一到三个词，写你听到的原词。', 'B2:3': '五个人各说一段，给每个人选一项。有三项用不上。', 'B2:4': '听一段采访，回答七道题。题目的顺序和录音一样。',
  'C1:1': '三段对话，每段两道题，选 A、B 或 C。', 'C1:2': '听一个人讲话，把八个句子补完整。每空写一到三个词，写你听到的原词。', 'C1:3': '听一段采访，回答六道题。题目的顺序和录音一样。', 'C1:4': '五个人各说一段，每个人要选两项，任务一和任务二各一项。',
};
/* the recording as in the exam: what it is about, time to look at the questions, then everything twice. Short extracts are repeated one by one */
function recording(x, cues) {
  const out = [], add = (r, o) => out.push({ clip: [pack(x), ...r], ...o }), cue = k => out.push({ clip: cues[k], kind: 'say' }), gap = (sec, o) => out.push({ gap: sec, kind: 'gap', ...o });
  add(x.r, { kind: 'say' }); gap(0.8);
  if (x.kind === 'mc' && x.parts.length > 1) x.parts.forEach((p, i) => { add(p.c, { kind: 'say', p: i }); gap(x.lv === 'C1' ? 15 : 7, { kind: 'look', p: i }); for (const n of [1, 2]) { add(p.a, { kind: 'play', p: i, n }); gap(n === 1 ? 2 : 3, { p: i }); } });
  else { cue('read'); gap({ gap: 45, match: 40, mc: 60 }[x.kind], { kind: 'look' }); for (const n of [1, 2]) { if (n === 2) { cue('again'); gap(1.5); } x.parts.forEach((p, i) => { if (p.c) { add(p.c, { kind: 'say', p: i, n }); gap(0.6, { p: i }); } add(p.a, { kind: 'play', p: i, n }); gap(2.5, { p: i }); }); } }
  cue('end'); return out;
}
/* the sentence that proves an answer, as text and as one clip */
const proof = (x, p, s) => { const l = p.lines[s[0]][1].slice(s[1], s[2] + 1), a = l[0], b = l[l.length - 1]; return { text: l.map(y => y[0]).join(' '), clip: [pack(x), a[1], b[1] + b[2] - a[1]] }; };

export function Lis({ id, q }) {
  const [d, err, retry] = useData('listening'), p = usePlayer(), f = useRedraw(), box = useRef(), x = d && d[0].papers.find(y => y.id === id), key = 'lis:' + id, kept = S.drafts[key] || {}, a = useRef(kept.a || {}).current, [ck, setCk] = useState(false), [view, setView] = useState('q'), [fail, setFail] = useState(null), [ready, setReady] = useState(false), [on, setOn] = useState(false), hold = useRef(0), over = useRef(false); useStrand('in'); useAwake(p.playing);
  const make = () => { setFail(null); compose(recording(x, d[0].cues)).then(t => { if (over.current) return; player.load({ id: key, kind: 'lis', title: x.t, sub: nameOf(x), src: URL.createObjectURL(t.blob), revoke: true, marks: t.marks, dur: t.dur, strand: 'in', from: kept.t || 0, link: `/lis/${id}${q.stop ? '?stop=' + q.stop : ''}`, onTick: s => { if (Math.abs((kept.t || 0) - s) > 5) keep(s); }, onEnd: () => { keep(0); buzz(12); f(); } }, false); setReady(true); }, setFail); };
  const keep = t => { if (over.current) return; kept.a = a; kept.t = Math.floor(t); if (Object.keys(a).length || kept.t > 20) S.drafts[key] = kept; save(); };
  useEffect(() => { if (x) make(); load('dict').catch(() => {}); }, [!!x]); useEffect(() => () => { if (player.is(key)) { keep(player.time); player.stop(); } if (player.is(key + ':script')) player.stop(); over.current = true; }, []);
  const mine = p.is(key), marks = mine ? p.item.marks : [], now = mine ? marks[Math.max(0, p.mark())] : null, part = now ? now.p : null, begun = mine && (p.playing || on), ended = mine && p.time > p.dur - 0.6 && begun;
  /* the extract you are hearing stays on screen, unless you are scrolling yourself */
  useEffect(() => { const b = box.current; if (!b || ck || part == null || !p.playing || Date.now() - hold.current < 4000 || document.activeElement && document.activeElement.tagName === 'INPUT') return; const el = b.querySelector(`[data-part="${part}"]`); if (el) b.scrollTo({ top: el.offsetTop - 14, behavior: 'smooth' }); }, [part, ck]);
  useEffect(() => { if (box.current) box.current.scrollTop = 0; }, [ck, view]);
  if (!d) return html`<${Session}><${Loading} err=${err} retry=${retry} what="题目" /></${Session}>`; if (!x) return html`<${Session}><div class="empty"><h1>没有这套听力</h1></div></${Session}>`;
  const Q = x.parts.flatMap((y, i) => y.q.map((z, k) => ({ ...z, p: i, k: `${i}:${k}` }))), of = Q.length, n = Q.filter(z => String(a[z.k] ?? '').trim() !== '').length, good = z => x.kind === 'gap' ? accepts(a[z.k] || '', z.a) : a[z.k] === z.a, sc = ck ? Q.filter(good).length : 0;
  const put = (k, v) => { a[k] = v; if (x.kind !== 'gap') buzz(6); f(); }, skip = () => { const t = marks.find(m => m.kind === 'play' && m.t > p.time); if (t) { p.seek(t.t); p.play(); } };
  const check = () => { over.current = true; player.stop(); Q.forEach(z => answered('ls', good(z))); set(s => { s.readDone[id] = { at: today(), ok: Q.filter(good).length, of }; delete s.drafts[key]; }, true); setCk(true); buzz(12); };
  const leave = () => { player.stop(); if (q.stop) finish(q.stop, { txt: `${of} 题对了 ${sc} 题` }); else { back(); toast(`${of} 题对了 ${sc} 题`); } };
  if (ck) return html`<${Session} at=${view === 't' ? p.time / (p.dur || 1) : 1} label=${view === 't' ? '播放进度' : '进度'} scroller=${box} right=${view === 't' ? html`<${Speed} />` : html`<span class="tag num">${sc} / ${of}</span>`} foot=${html`<div class="stack"><${Seg} label="答案或文字稿" of=${[['q', '答案'], ['t', '文字稿']]} at=${view} set=${v => { player.pause(); stopClip(); setView(v); }} />${view === 't' ? html`<${ScriptKeys} x=${x} onDone=${leave} />` : html`<${Btn} onClick=${leave}>完成</${Btn}>`}</div>`}>
    ${view === 't' ? html`<${Script} x=${x} Q=${Q} box=${box} />` : html`<div style="padding:12px 0 18px"><p class="quiet small">${nameOf(x)}</p><h1 style="font-size:1.625rem">${of} 题对了 ${sc} 题</h1><p class="quiet" style="margin-top:4px">${sc === of ? '全对。文字稿里还能挑几句听熟。' : '先看错的题：读理由，再点「听这句」，听听原话是怎么说的。'}</p>
      <${Items} x=${x} Q=${Q} a=${a} ck=${true} good=${good} /><${NewPhrases} from=${id} /></div>`}</${Session}>`;
  const say = !mine ? (fail ? '录音没有准备好' : '正在准备录音') : ended ? '录音放完了' : !begun ? `一共 ${Math.round(p.dur / 60)} 分钟，每段放两遍` : now.kind === 'look' ? `先看题，还有 ${Math.max(1, Math.ceil(now.t + now.d - p.time))} 秒` : now.kind === 'say' || now.n == null ? (part != null && x.parts.length > 1 ? `第 ${part + 1} ${x.kind === 'match' ? '个人' : '段'}` : '说明') : `${x.parts.length > 1 ? `第 ${part + 1} ${x.kind === 'match' ? '个人' : '段'}，` : ''}第 ${now.n} 遍`, early = begun && !ended && n < of && (now.kind === 'look' || p.time < (marks.find(m => m.kind !== 'say' && m.kind !== 'gap') || { t: 0 }).t);
  return html`<${Session} at=${mine ? p.time / (p.dur || 1) : 0} label="播放进度" scroller=${box} right=${html`<${Speed} />`} foot=${html`<div><p class="hearing"><span>${say}</span><span class="num">${mine && begun ? `${clock(p.time)} / ${clock(p.dur)}` : ''}</span></p>${p.error && mine && html`<p class="bad small" role="alert">${p.error}</p>`}
      <div class=${begun ? 'ctl' : ''}>${begun && html`<button class="ib" onClick=${() => p.skip(-10)} aria-label="后退 10 秒"><${I} n="b10" /></button><button class="ib go" onClick=${() => { buzz(8); p.toggle(); }} aria-label=${p.playing ? '暂停' : '播放'}><${I} n=${p.playing ? 'pause' : 'play'} /></button>`}${fail ? html`<${Btn} onClick=${make}>再试一次</${Btn}>` : !begun && n < of ? html`<${Btn} disabled=${!ready || !mine} onClick=${() => { buzz(8); setOn(true); p.play(); }}>${kept.t > 5 ? '接着听' : '开始'}</${Btn}>` : early ? html`<${Btn} kind="soft" onClick=${skip}>直接听录音</${Btn}>` : html`<${Btn} kind=${ended || n === of ? '' : 'soft'} disabled=${!n} onClick=${check}>${n && n < of ? `还有 ${of - n} 题，先检查` : '检查答案'}</${Btn}>`}</div></div>`}>
    <div style="padding:12px 0 26px" onPointerDown=${() => { hold.current = Date.now(); }}><p class="quiet small">${nameOf(x)}</p><h1 class="en" style="font-size:1.625rem;font-weight:600;line-height:1.28">${x.t}</h1>${x.intro && html`<p class="en" style="margin-top:10px;font-size:1.125rem;line-height:1.5">${x.intro}</p>`}<p class="quiet" style="margin-top:8px">${HOW[`${x.lv}:${x.part}`]}</p>${fail && html`<p class="note warn" style="margin-top:14px">${navigator.onLine ? '录音没有下载下来，再试一次。' : '手机没有网络，这段录音还没下载过。连上 Wi-Fi 后，App 会自动存好全部录音。'}</p>`}
      ${x.kind === 'match' && [['opts', ''], ['opts1', '任务一'], ['opts2', '任务二']].filter(([k]) => x[k]).map(([k, t]) => html`<section style="margin-top:20px">${t && html`<h2 style="font-size:1.0625rem">${t}</h2>`}<ol class="abc en">${x[k].map(o => html`<li>${o}</li>`)}</ol></section>`)}
      <${Items} x=${x} Q=${Q} a=${a} put=${put} part=${begun && !ended ? part : null} good=${good} /></div></${Session}>`;
}

/* the questions of a paper, one block per extract; after checking every question shows the reason and the words it hangs on */
function Items({ x, Q, a, put, part, ck, good }) {
  const Why = ({ z }) => { const e = proof(x, x.parts[z.p], z.s); return html`<div class=${`answer ${good(z) ? '' : 'no'}`}>${x.kind === 'mc' ? html`<p class="sr">${good(z) ? '对了' : `不对，应该选 ${L[z.a]}`}</p>` : html`<p class="r">${good(z) ? html`<${I} n="check" />对了` : x.kind === 'gap' ? html`<span>应该填 <span class="en">${z.a[0]}</span></span>` : html`<span>应该选 ${L[z.a]}</span>`}</p>`}<p>${z.why}</p><p class="en">${e.text}</p><div style="margin-top:8px"><${Sound} clip=${e.clip} label="听这句" /></div></div>`; };
  const choose = z => { const O = x['opts' + (z.task || '')], same = Q.filter(y => y.task === z.task); sheet(({ close }) => html`<div class="opts" style="padding-top:4px">${O.map((t, k) => { const u = same.find(y => a[y.k] === k); return html`<button class=${`opt en ${a[z.k] === k ? 'sel' : u ? 'off' : ''}`} onClick=${() => { if (u) delete a[u.k]; put(z.k, k); close(); }}><b>${L[k]}</b><span>${t}</span>${u && u !== z && html`<span class="quiet small" style="font-family:var(--sans);margin-left:auto;white-space:nowrap">第 ${u.p + 1} 个人</span>`}</button>`; })}</div>`, { title: `第 ${z.p + 1} 个人${z.task ? `，任务${'一二'[z.task - 1]}` : ''}` }); };
  let no = 0;
  return x.parts.map((y, i) => { const many = x.parts.length > 1, L1 = Q.filter(z => z.p === i); return html`<section class="lpart" data-part=${i} style=${many ? '' : 'margin-top:22px'}>${many && html`<h2 class="lh">${i === part && html`<span class="here" aria-hidden="true"></span>`}第 ${i + 1} ${x.kind === 'match' ? '个人' : '段'}${i === part ? html`<span class="quiet" style="font-weight:400">，正在放</span>` : ''}</h2>`}${many && x.kind === 'mc' && html`<p class="en quiet" style="margin-top:4px;line-height:1.5">${y.ctx}</p>`}
    ${L1.map(z => { no++; const O = x['opts' + (z.task || '')], v = a[z.k];
      if (x.kind === 'mc') return html`<div class="q" style="margin-top:${many && L1.length < 2 ? 12 : 26}px;gap:12px"><p class="stem en" style="font-size:1.25rem">${no}. ${z.q}</p><div class="opts" role="group" aria-label=${`第 ${no} 题`}>${z.o.map((t, k) => html`<button class=${`opt en ${ck ? (k === z.a ? 'yes' : k === v ? 'no' : 'off') : v === k ? 'sel' : ''}`} disabled=${ck} aria-pressed=${v === k} onClick=${() => put(z.k, k)}><b>${L[k]}</b><span>${t}</span>${ck && (k === z.a ? html`<${I} n="check" />` : k === v && html`<${I} n="close" />`)}</button>`)}</div>${ck && html`${Why({ z })}`}</div>`;
      if (x.kind === 'gap') { const [l, r] = z.q.split('___'); return html`<div class="gapline"><p class="en"><b>${no}. </b>${l}<input class=${`gapin ${ck ? (good(z) ? 'yes' : 'no') : ''}`} value=${v || ''} disabled=${ck} aria-label=${`第 ${no} 空`} onInput=${e => put(z.k, e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter') { const all = [...document.querySelectorAll('.gapin')], nx = all[all.indexOf(e.currentTarget) + 1]; nx ? nx.focus() : e.currentTarget.blur(); } }} autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint=${no < Q.length ? 'next' : 'done'} />${r}</p>${ck && html`${Why({ z })}`}</div>`; }
      return html`<div>${ck ? html`<div class="row" style="padding:8px 0;min-height:44px"><span class="tx">${z.task && html`<span class="b" style="display:block">任务${'一二'[z.task - 1]}</span>`}<span class=${`a en ${good(z) ? '' : 'bad'}`} style="display:block">${v == null ? '没有选' : `${L[v]}. ${O[v]}`}</span>${!good(z) && html`<span class="a en" style="display:block">${L[z.a]}. ${O[z.a]}</span>`}</span></div>${Why({ z })}` : html`<button class=${`gapbox en ${v != null ? 'set' : ''}`} onClick=${() => choose(z)}><b>${v == null ? '?' : L[v]}</b><span>${v == null ? (z.task ? `任务${'一二'[z.task - 1]}，选一项` : '选一项') : O[v]}</span></button>`}</div>`; })}</section>`; });
}

/* the script: tap a sentence to hear it, the sentences that hold an answer are marked */
const flat = x => x.parts.flatMap((p, i) => p.lines.flatMap(([who, l], j) => l.map(([t, f, n], k) => ({ i, j, k, who, t, f, n }))));
const at = (L1, t) => { let k = 0; for (let i = 0; i < L1.length; i++) if (T0(L1[i].f) <= t + 0.08) k = i; else break; return k; };
const start = (x, t, play) => { const s = flat(x), id = `lis:${x.id}:script`; player.load({ id, kind: 'lis', title: x.t, sub: nameOf(x), pack: pack(x), dur: C.sizes[pack(x)] / 5000, strand: 'flu', from: t ?? T0(s[0].f), link: '/lis/' + x.id }, play); if (t != null) player.seek(t); };
const speakers = (x, p) => { const c = [...new Set(p.lines.map(l => l[0]))], g = k => k[0] === 'F' ? 'Woman' : 'Man', twin = c.length > 1 && c.every(k => g(k) === g(c[0])); return c.length > 1 ? k => (x.who || {})[k] || g(k) + (twin ? ` ${c.indexOf(k) + 1}` : '') : () => ''; };
function Script({ x, Q, box }) {
  const p = usePlayer(), hold = useRef(0), S1 = useRef(flat(x)).current, mine = p.is(`lis:${x.id}:script`), cur = mine ? at(S1, p.time) : 0, proofs = {}; Q.forEach((z, i) => { for (let k = z.s[1]; k <= z.s[2]; k++) proofs[`${z.p}:${z.s[0]}:${k}`] = (proofs[`${z.p}:${z.s[0]}:${k}`] || []).concat(i + 1); });
  useEffect(() => { start(x, null, false); }, []);
  useEffect(() => { const b = box.current; if (!b || !mine || p.time < 0.5 || Date.now() - hold.current < 3500) return; const el = b.querySelector('.sn.on'); if (el) b.scrollTo({ top: el.offsetTop - b.clientHeight * 0.3, behavior: 'smooth' }); }, [cur]);
  const jump = s => { hold.current = 0; player.seek(T0(s.f)); player.play(); }; let i = -1;
  return html`<div class="lines en" style="padding:12px 0 40vh" onPointerDown=${() => { hold.current = Date.now(); }}><h1 class="en" style="font-size:1.625rem;font-weight:600;line-height:1.28;margin-bottom:8px">${x.t}</h1><p class="quiet" style="font:400 .9375rem/1.6 var(--sans)">点一句，从那里播放。长按一个词，看中文意思。有数字的句子藏着那道题的答案。</p>
    ${x.parts.map((y, k) => { const who = speakers(x, y); return html`<section style="margin-top:22px">${x.parts.length > 1 && html`<h2 style="font:650 1rem/1.5 var(--sans)">第 ${k + 1} ${x.kind === 'match' ? '个人' : '段'}</h2>`}${y.lines.map(([w, l]) => html`<div class="ln para">${who(w) && html`<span class="who">${who(w)}</span>`}${l.map(() => { i++; const s = S1[i], n = proofs[`${s.i}:${s.j}:${s.k}`]; return html`<span role="button" tabindex="0" class=${`sn ${S1[cur] === s ? 'on' : ''}`} onClick=${() => { if (!String(getSelection()).trim()) jump(s); }} onKeyDown=${e => { if (e.key === 'Enter') jump(s); }} onContextMenu=${e => { const wd = wordAt(e); if (wd) { e.preventDefault(); player.pause(); buzz(12); wd.open({ ex: s.t, clip: [pack(x), s.f, s.n] }); } }}>${n ? html`<mark>${s.t}</mark><sup>${n.join(' ')}</sup>` : s.t}</span> `; })}</div>`)}</section>`; })}</div>`;
}
function ScriptKeys({ x, onDone }) {
  const p = usePlayer(), S1 = useRef(flat(x)).current, mine = p.is(`lis:${x.id}:script`), cur = at(S1, p.time);
  return html`<div class="ctl"><button class="ib" onClick=${() => { const k = Math.max(0, cur - (p.time - T0(S1[cur].f) < 1.2 ? 1 : 0)); player.seek(T0(S1[k].f)); player.play(); }} aria-label="上一句"><${I} n="prev" /></button><button class="ib go" onClick=${() => { buzz(8); if (!mine) start(x, null, true); else p.toggle(); }} aria-label=${mine && p.playing ? '暂停' : '播放'}><${I} n=${mine && p.playing ? 'pause' : 'play'} /></button><${Btn} onClick=${onDone}>完成</${Btn}></div>`;
}

export function ListeningList() {
  const [d, err, retry] = useData('listening'), [lv, setLv] = useState(level()); useStore();
  return html`<${Page} title="听力题" sub="和考试一样的四种题，每段放两遍。答完可以对着文字稿逐句听。">${!d ? html`<${Loading} err=${err} retry=${retry} what="题目" />` : html`<div style="margin-top:18px"><${Seg} label="级别" of=${[['B2', 'B2'], ['C1', 'C1']]} at=${lv} set=${setLv} /></div>
    ${[1, 2, 3, 4].map(n => html`<section><h2>Part ${n}，${PART(lv, n)}</h2><div class="rows">${LIS[lv].map(id => d[0].papers.find(x => x.id === id)).filter(x => x && x.part === n).map(x => { const r = S.readDone[x.id]; return html`<${Row} en a=${x.t} b=${html`<span style="font-family:var(--sans)">${x.zh}，${paperMinutes(x.id)} 分钟</span>`} v=${S.drafts['lis:' + x.id] ? '做到一半' : r ? `${r.ok}/${r.of}` : ''} to=${`/lis/${x.id}`} />`; })}</div></section>`)}`}</${Page}>`;
}

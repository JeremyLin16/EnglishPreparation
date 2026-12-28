/* reading: exam-style texts with questions, and real articles; any word can be tapped */
import { html, useState, useEffect, useRef, useRedraw, useStore, useData, useStrand, Session, Page, Loading, Btn, Row, Bold, Seg, buzz, go, back, sheet, toast } from '../ui.js';
import { S, set, answered } from '../store.js';
import { today, addDays, diffDays } from '../dates.js';
import { level, spareText } from '../route.js';
import { PLAN_START } from '../plan.js';
import { shuffle, rng, wordCount, stripHtml, webUrl } from '../util.js';
import { load } from '../content.js';
import { finish } from './today.js';
import { onWord } from './words.js';
import { NewPhrases } from './recall.js';

const PARTS = { 'B2:5': '长文选择', 'B2:6': '句子还原', 'B2:7': '多项匹配', 'C1:5': '长文选择', 'C1:6': '四篇观点对照', 'C1:7': '段落还原', 'C1:8': '多项匹配' };
const kindOf = x => x.kind || 'mcq', name = x => `${x.lv} 阅读 Part ${x.part || 5}，${PARTS[`${x.lv}:${x.part || 5}`]}`;
const all = R => [...R.passages.map(p => ({ ...p, part: 5 })), ...(R.tasks || [])];
const Prose = ({ t, ctx }) => html`<div class="prose en" onClick=${onWord(ctx)}>${t.split(/\n+/).map(x => html`<p>${x}</p>`)}</div>`;

export function Read({ id, q }) {
  const [d, err, retry] = useData('reading'), it = useRef(null); useStrand('in'); useEffect(() => { load('dict').catch(() => {}); }, []);
  if (!d) return html`<${Session}><${Loading} err=${err} retry=${retry} what="文章" /></${Session}>`; if (!it.current) it.current = all(d[0]).find(x => x.id === id);
  const x = it.current; if (!x) return html`<${Session}><div class="empty"><h1>没有这篇文章</h1></div></${Session}>`;
  const done = (ok, of) => { set(s => { s.readDone[x.id] = { at: today(), ok, of }; }, true); finish(q.stop, { txt: `${of} 题对了 ${ok} 题` }); if (!q.stop) toast(`${of} 题对了 ${ok} 题`); };
  return html`<${{ mcq: Choice, gapped: Gapped, match: Match, cross: Match }[kindOf(x)]} x=${x} onDone=${done} />`;
}
/* text and questions side by side is impossible on a phone, so a switch at thumb height keeps both one tap away */
function Two({ x, n, of, checked, sc, onCheck, onDone, text, qs }) {
  const [v, setV] = useState('t'), box = useRef(), at = useRef({ t: 0, q: 0 }); const flip = k => { at.current[v] = box.current.scrollTop; setV(k); }; useEffect(() => { box.current.scrollTop = at.current[v]; }, [v]);
  return html`<${Session} at=${checked ? 1 : n / of} label="答题进度" scroller=${box} right=${checked && html`<span class="tag num">${sc} / ${of}</span>`} foot=${html`<div class="stack" style="gap:10px"><${Seg} label="文章或题目" of=${[['t', '文章'], ['q', `题目 ${n}/${of}`]]} at=${v} set=${flip} />${checked ? html`<${Btn} onClick=${onDone}>完成</${Btn}>` : v === 'q' && html`<${Btn} disabled=${n < of} onClick=${onCheck}>检查答案</${Btn}>`}</div>`}><div style="padding:12px 0 16px">${v === 't' ? text : qs}</div></${Session}>`;
}
const Head = ({ x, note }) => html`<p class="quiet small">${name(x)}</p><h1 class="en" style="font-size:1.625rem;font-weight:600;line-height:1.28;margin-bottom:14px">${x.t}</h1>${note && html`<p class="note" style="margin-bottom:16px">${note}</p>`}`;

function Choice({ x, onDone }) {
  const f = useRedraw(), pick = useRef({}).current, [ck, setCk] = useState(false), perm = useRef(x.qs.map((q, i) => shuffle(q[1].map((t, k) => k), rng(x.id + i)))).current, sc = x.qs.filter((q, i) => pick[i] === q[2]).length;
  return html`<${Two} x=${x} n=${Object.keys(pick).length} of=${x.qs.length} checked=${ck} sc=${sc} onCheck=${() => { setCk(true); buzz(12); x.qs.forEach((q, i) => answered('rd', pick[i] === q[2])); }} onDone=${() => onDone(sc, x.qs.length)}
    text=${html`<${Head} x=${x} note=${x.tip} /><${Prose} t=${x.text} /><p class="quiet small" style="margin-top:22px">点一个词看中文意思，还能加入短语本。${x.src ? ` 来源：${x.src}` : ''}</p>`}
    qs=${html`${x.qs.map((q, i) => html`<section class="q" style=${i ? 'margin-top:30px' : ''}><p class="stem en" style="font-size:1.25rem">${i + 1}. ${q[0]}</p><div class="opts">${perm[i].map(k => html`<button class=${`opt en ${ck ? (k === q[2] ? 'yes' : k === pick[i] ? 'no' : 'off') : pick[i] === k ? 'sel' : ''}`} disabled=${ck} onClick=${() => { pick[i] = k; buzz(6); f(); }}><span>${q[1][k]}</span></button>`)}</div>${ck && q[3] && html`<div class=${`answer ${pick[i] === q[2] ? '' : 'no'}`}><p><${Bold} t=${q[3]} /></p></div>`}</section>`)}${ck && html`<${NewPhrases} from=${x.id} />`}`} />`;
}
function Gapped({ x, onDone }) {
  const f = useRedraw(), pick = useRef({}).current, [ck, setCk] = useState(false), n = Object.keys(pick).length, of = x.ans.length, sc = x.ans.filter((a, i) => pick[i] === a).length, order = useRef(shuffle(x.opts.map((_, i) => i), rng(x.id))).current;
  const choose = i => ck ? sheet(() => html`<p class="en" style="font-size:1.1875rem;line-height:1.55">${x.opts[x.ans[i]]}</p>${pick[i] !== x.ans[i] && pick[i] != null && html`<p class="quiet" style="margin-top:12px">你选的是</p><p class="en" style="line-height:1.5">${x.opts[pick[i]]}</p>`}<p class="note" style="margin-top:16px">${x.why[i]}</p>`, { title: `第 ${i + 1} 空` }) : sheet(({ close }) => html`<div class="opts" style="padding-top:4px">${order.map(k => { const u = Object.keys(pick).find(g => pick[g] === k); return html`<button class=${`opt en ${pick[i] === k ? 'sel' : u != null ? 'off' : ''}`} onClick=${() => { if (u != null) delete pick[u]; pick[i] = k; f(); close(); }}><span>${x.opts[k]}</span>${u != null && u != i && html`<span class="quiet small" style="font-family:var(--sans)">第 ${+u + 1} 空</span>`}</button>`; })}</div>`, { title: `第 ${i + 1} 空填哪一${x.part === 7 ? '段' : '句'}？` });
  const Gap = ({ i }) => { const p = pick[i], ok = p === x.ans[i]; return html`<button class=${`gapbox en ${ck ? (ok ? 'yes' : 'no') : p != null ? 'set' : ''}`} onClick=${e => { e.stopPropagation(); choose(i); }}><b>${i + 1}</b><span>${p != null ? x.opts[p] : x.part === 7 ? '选一段' : '选一句'}</span></button>`; };
  return html`<${Session} at=${ck ? 1 : n / of} label="答题进度" right=${ck && html`<span class="tag num">${sc} / ${of}</span>`} foot=${ck ? html`<${Btn} onClick=${() => onDone(sc, of)}>完成</${Btn}>` : html`<${Btn} disabled=${n < of} onClick=${() => { setCk(true); buzz(12); x.ans.forEach((a, i) => answered('rd', pick[i] === a)); }}>${n < of ? `还有 ${of - n} 个空` : '检查答案'}</${Btn}>`}>
    <div style="padding:12px 0 16px"><${Head} x=${x} note=${`${of} 个空，${x.opts.length} 个选项，有一个用不上。看空前后的代词、连接词和时间。`} /><div class="prose en" onClick=${onWord()}>${x.text.map(p => html`<p>${p.split(/\[(\d)\]/).map((s, k) => k % 2 ? Gap({ i: +s - 1 }) : s)}</p>`)}</div>${ck && html`<p class="quiet" style="margin-top:20px">点任意一个空，看正确答案和理由。</p>${x.not && html`<section style="margin-top:24px"><h2 style="font-size:1.0625rem">多出来的一${x.part === 7 ? '段' : '句'}</h2><p class="en" style="margin-top:6px;line-height:1.55">${x.opts[x.opts.length - 1]}</p><p class="quiet" style="margin-top:6px">${x.not}</p></section>`}<${NewPhrases} from=${x.id} />`}</div></${Session}>`;
}
function Match({ x, onDone }) {
  const f = useRedraw(), pick = useRef({}).current, [ck, setCk] = useState(false), sc = x.ans.filter((a, i) => pick[i] === a).length, L = 'ABCDEF';
  return html`<${Two} x=${x} n=${Object.keys(pick).length} of=${x.qs.length} checked=${ck} sc=${sc} onCheck=${() => { setCk(true); buzz(12); x.ans.forEach((a, i) => answered('rd', pick[i] === a)); }} onDone=${() => onDone(sc, x.qs.length)}
    text=${html`<${Head} x=${x} note=${x.intro} />${x.texts.map((t, i) => html`<section style="margin-top:22px"><h2 class="en" style="font-size:1.1875rem">${L[i]}. ${t.h}</h2><${Prose} t=${t.p} /></section>`)}`}
    qs=${html`<p class="quiet" style="margin-bottom:6px">${x.ask}</p>${x.qs.map((q, i) => html`<div style="padding:16px 0;border-bottom:1px solid var(--hair)"><p class="en" style="font-size:1.125rem;line-height:1.5">${i + 1}. ${q}</p><div class="letters" role="group" aria-label=${`第 ${i + 1} 题`}>${x.texts.map((t, k) => html`<button class=${ck ? (k === x.ans[i] ? 'yes' : k === pick[i] ? 'no' : '') : pick[i] === k ? 'on' : ''} disabled=${ck} aria-pressed=${pick[i] === k} aria-label=${`${L[k]}，${t.h}`} onClick=${() => { pick[i] = k; buzz(6); f(); }}>${L[k]}</button>`)}</div>${ck && x.why && x.why[i] && html`<p class="quiet" style="margin-top:8px">${x.why[i]}</p>`}</div>`)}${ck && html`<${NewPhrases} from=${x.id} />`}`} />`;
}

export function ReadingList() {
  const [d, err, retry] = useData('reading'), [lv, setLv] = useState(level()); useStore();
  return html`<${Page} title="阅读" sub="点任何一个词，都能看意思、听发音、加入短语本。">${!d ? html`<${Loading} err=${err} retry=${retry} />` : html`
    <section><h2>真实文章</h2><div class="rows"><${Row} icon="book" a="维基百科，每日精选" b="人物、科学和历史，难度接近 C1" to="/news/wiki" /><${Row} icon="book" a="The Guardian，最新文章" b="英国报纸，观点和专题" to="/news/guardian" /></div></section>
    <section><h2>考试题型</h2><${Seg} label="级别" of=${[['B2', 'B2'], ['C1', 'C1']]} at=${lv} set=${setLv} />${[5, 6, 7, 8].map(n => { const l = all(d[0]).filter(x => x.lv === lv && x.part === n); return l.length > 0 && html`<h3 class="quiet" style="margin:20px 0 2px;font-size:.9375rem">Part ${n}，${PARTS[`${lv}:${n}`]}</h3><div class="rows">${l.map(x => { const r = S.readDone[x.id]; return html`<${Row} en a=${x.t} b=${html`<span style="font-family:var(--sans)">${wordCount(x.text ? [].concat(x.text).join(' ') : x.texts.map(t => t.p).join(' '))} 词，${x.kind ? x.ans.length : x.qs.length} 题</span>`} v=${r ? (r.of ? `${r.ok}/${r.of}` : '读过') : ''} to=${`/read/${x.id}`} />`; })}</div>`; })}</section>`}</${Page}>`;
}

/* ---------- real articles, read inside the app ---------- */
const get = async (u, ms = 12000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
const cache = {}, fetched = (src, sec = '') => cache[src + sec] ? Promise.resolve(cache[src + sec]) : SRC[src].list(sec).then(x => (cache[src + sec] = x)), minutes = n => Math.max(1, Math.round(n / 120));      // a newspaper text in a second language, with a few words looked up
const SRC = {
  wiki: { name: '维基百科', sub: '每天的精选条目和热门条目', async list() {
    const out = [], seen = new Set(); for (let i = 0; i < 2; i++) { const [y, m, d] = addDays(today(), -i).split('-'); try { const j = await get(`https://en.wikipedia.org/api/rest_v1/feed/featured/${y}/${m}/${d}`); for (const p of [j.tfa, ...(i ? [] : ((j.mostread || {}).articles || []).slice(0, 12))].filter(Boolean)) { const t = p.titles ? p.titles.normalized : p.title; if (!seen.has(t) && (p.extract || '').length > 200) { seen.add(t); out.push({ t, sum: p.description || p.extract.slice(0, 90), q: p.title, url: p.content_urls ? p.content_urls.mobile.page : '' }); } } } catch (e) { if (!out.length && i) throw e; } } return out; },
    async open(a) { const j = await get(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=plain&redirects=1&format=json&origin=*&titles=${encodeURIComponent(a.q)}`), p = Object.values(j.query.pages)[0]; return (p.extract || '').split(/\n+/).filter(x => wordCount(x) > 8 || !/[.!?]$/.test(x)).slice(0, 26).join('\n'); }, lic: 'Wikipedia，CC BY-SA 4.0' },
  guardian: { name: 'The Guardian', sub: '长文、观点和生活', secs: [['commentisfree', '观点'], ['science', '科学'], ['education', '教育'], ['technology', '科技'], ['environment', '环境'], ['culture', '文化'], ['travel', '旅行'], ['lifeandstyle', '生活']],
    async list(sec) { const j = await get(`https://content.guardianapis.com/search?section=${sec}&order-by=newest&page-size=15&show-fields=trailText,wordcount,body&api-key=${encodeURIComponent(S.settings.guardianKey || 'test')}`); return j.response.results.map(r => ({ t: r.webTitle, sum: stripHtml(r.fields.trailText || ''), n: +r.fields.wordcount || 0, body: stripHtml(r.fields.body || ''), url: r.webUrl })).filter(a => a.body.length > 600); },
    async open(a) { return a.body; }, lic: 'The Guardian Open Platform' },
};
export function News({ src, q }) {
  const s = SRC[src], [sec, setSec] = useState(s && s.secs ? s.secs[0][0] : ''), key = src + sec, [l, setL] = useState(cache[key] || null), [err, setErr] = useState(null);
  const go1 = () => { setErr(null); if (!cache[key]) setL(null); fetched(src, sec).then(setL, setErr); }; useEffect(() => { if (s) go1(); }, [key]);
  if (!s) return html`<${Page} title="没有这个来源" sub="回到文章列表重新选。" />`; return html`<${Page} title=${s.name} en=${/^[A-Z]/i.test(s.name)} sub=${s.sub}>${s.secs && html`<div class="tags scroll-x" style="margin-top:16px">${s.secs.map(([k, n]) => html`<button class=${`tag ${k === sec ? 'on' : ''}`} aria-pressed=${k === sec} onClick=${() => setSec(k)}>${n}</button>`)}</div>`}
    ${!l ? html`<${Loading} err=${err} retry=${go1} what="文章" />` : html`<div class="rows" style="margin-top:14px">${l.map((a, i) => html`<${Row} en a=${a.t} b=${html`<span style="font-family:var(--serif)">${a.sum}</span>`} v=${a.n ? `${minutes(a.n)} 分钟` : ''} onClick=${() => go(`/article/${src}?i=${i}&s=${sec}${q.stop ? '&stop=' + q.stop : ''}`)} />`)}</div>`}</${Page}>`;
}
/* the article of the day: a few real texts that fit into ten minutes, from other sections every time */
export function Papers({ q }) {
  const [l, setL] = useState(null), [err, setErr] = useState(null), st = q.stop ? '?stop=' + q.stop : '', spare = spareText();
  const pull = async () => {
    setErr(null); setL(null); const secs = SRC.guardian.secs, n = Math.max(0, diffDays(PLAN_START, today())), mine = [0, 3, 5].map(k => secs[(n + k) % secs.length]);
    const [w, ...g] = await Promise.all([fetched('wiki'), ...mine.map(s => fetched('guardian', s[0]))].map(x => x.catch(() => []))), fresh = a => !S.seen['art:' + a.url];
    const rows = g.map((x, k) => x.map((a, i) => ({ a, i, src: 'guardian', s: mine[k][0], b: `The Guardian，${mine[k][1]}` })).filter(o => o.a.n >= 450 && o.a.n <= 1200 && fresh(o.a)).slice(0, 2)), wiki = w.slice(0, 1).filter(fresh).map(a => ({ a, i: 0, src: 'wiki', s: '', b: `维基百科今日精选，${a.sum}` }));
    const out = [...rows.map(x => x[0]), ...wiki, ...rows.map(x => x[1])].filter(Boolean); out.length ? setL(out) : setErr(1);
  };
  useEffect(() => { pull(); }, []);
  return html`<${Page} title="读一篇文章" sub="真实的英文，没有为学习者改写过。挑一篇，看懂大意就算完成。">${l ? html`<div class="rows" style="margin-top:18px">${l.map(o => html`<${Row} en a=${o.a.t} b=${html`<span style="font-family:var(--sans)">${o.b}</span>`} v=${o.a.n ? `${minutes(o.a.n)} 分钟` : ''} onClick=${() => go(`/article/${o.src}?i=${o.i}&s=${o.s}${q.stop ? '&stop=' + q.stop : ''}`)} />`)}</div>` : err ? html`<div class="empty"><h2>文章没有加载出来</h2><p class="quiet">${navigator.onLine ? '网站现在打不开。' : '手机没有网络。'}可以改读一篇考试文章，一样算完成。</p><div class="stack" style="margin-top:18px"><${Btn} onClick=${() => go(`/read/${spare}${st}`)}>读考试文章</${Btn}><button class="btn plain" onClick=${pull}>再试一次</button></div></div>` : html`<${Loading} what="文章" />`}
    <section><h2>自己找</h2><div class="rows"><${Row} icon="book" a="The Guardian，最新文章" b="按主题挑，有观点、科学、旅行" to=${'/news/guardian' + st} /><${Row} icon="book" a="维基百科，每日精选" b="人物、科学和历史，难度接近 C1" to=${'/news/wiki' + st} /></div></section></${Page}>`;
}
export function Article({ src, q }) {
  const s = SRC[src], a = (cache[src + (q.s || '')] || [])[+q.i], [t, setT] = useState(null), [err, setErr] = useState(null), box = useRef(), [at, setAt] = useState(0), [whole, setWhole] = useState(!q.stop); useStrand('in');
  const open = () => { setErr(null); if (a) s.open(a).then(setT, setErr); }; useEffect(() => { if (!a) { back(); return; } open(); load('dict').catch(() => {}); }, []); useEffect(() => { const b = box.current; if (!b) return; const f = () => setAt(b.scrollTop / Math.max(1, b.scrollHeight - b.clientHeight)); b.addEventListener('scroll', f, { passive: true }); return () => b.removeEventListener('scroll', f); }, [t]);
  if (!a) return null; const heads = x => wordCount(x) < 9 && !/[.!?”"]$/.test(x);
  /* on the line a long text stops after about ten minutes; the rest is one tap away */
  const ps = t ? t.split(/\n+/) : [], cut = (() => { if (whole || wordCount(t) <= 1200) return ps.length; let n = 0, k = 0; while (k < ps.length && n < 900) n += wordCount(ps[k++]); while (k > 1 && heads(ps[k - 1])) k--; return k; })(), rest = ps.slice(cut).reduce((n, x) => n + wordCount(x), 0);
  return html`<${Session} at=${at} label="阅读进度" scroller=${box} foot=${t && html`<${Btn} onClick=${() => { S.seen['art:' + a.url] = today(); finish(q.stop, { txt: `读了 ${a.t}`, about: a.t }); }}>读完了</${Btn}>`}><div style="padding:12px 0 20px"><h1 class="en" style="font-size:1.75rem;font-weight:600;line-height:1.25">${a.t}</h1><p class="quiet small" style="margin:8px 0 18px">${s.lic}。点一个词看意思。</p>${!t ? html`<${Loading} err=${err} retry=${open} what="文章" />` : html`<div class="prose en" onClick=${onWord()}>${ps.slice(0, cut).map(x => heads(x) ? html`<h2 class="en" style="font-size:1.25rem;margin:1.3em 0 .4em">${x}</h2>` : html`<p>${x}</p>`)}</div>${rest > 0 && html`<button class="btn soft" style="margin-top:18px" onClick=${() => setWhole(true)}>接着读剩下的 ${rest} 词</button>`}${webUrl(a.url) && html`<a class="link" href=${a.url} target="_blank" rel="noopener">在网页上看原文</a>`}`}</div></${Session}>`;
}


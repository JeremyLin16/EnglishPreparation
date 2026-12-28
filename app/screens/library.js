/* 教材: everything you can study beyond today's line */
import { html, useState, useEffect, useRef, useRedraw, useStore, Page, Screen, Loading, I, Btn, Row, go, sheet, toast } from '../ui.js';
import { S } from '../store.js';
import { C, DECKS, card, load, peek, addLists, episode } from '../content.js';
import { addMine } from '../cards.js';
import { dueCount, mistakeCount } from '../mix.js';
import { phraseSheet } from './recall.js';
import { epSheet } from './episode.js';
import { lookup, wordSheet } from './words.js';
import { pasteFixes } from './claude.js';

const known = ids => ids.filter(id => S.cards[id]).length;
const deckIds = id => id === 'my' ? S.mine.map(m => 'my:' + m.id) : id === 'fix' ? S.fixes.map(f => 'fix:' + f.id) : id === 'story' ? [...C.cards.values()].filter(c => c.ep).map(c => c.id) : [...C.cards.values()].filter(c => c.deck === id).map(c => c.id);
const NAME = { my: '我的短语', fix: '改错卡', story: '剧里的短语' };
const deckOf = id => DECKS.find(d => d.id === id) || (/^s\d\d$/.test(id) ? { id, name: episode(+id.slice(1)) ? episode(+id.slice(1)).t : '', en: true, desc: `第 ${+id.slice(1)} 集的 8 个短语` } : { id, name: NAME[id] || id, desc: { my: '你自己存的词和短语，会优先安排复习。', fix: '你写错过、说错过的句子。看到错句，想出怎么改。', story: '32 集剧里的 256 个短语。学到哪一集，就解锁哪一集。' }[id] || '' });

export function Lib() {
  useStore(); const st = S.story, all = st.ep > 32, n = (all ? 32 : st.ep - 1) / 32, ids = deckIds('story'), mist = dueCount();
  return html`<${Screen}><main class="wrap with-tabs"><div class="head"><h1>教材</h1></div>
    <button class="field-in searchbox" onClick=${() => go('/search')}><${I} n="search" />搜短语、单词，中英文都行</button>
    <section style="margin-top:30px"><button style="display:block;width:100%;text-align:left" onClick=${() => go('/story')}><h2 class="en" style="font-size:1.625rem;font-weight:600;line-height:1.25">The 8:10 to Cambridge</h2><p class="quiet" style="margin-top:4px">32 集广播剧，从 B2 到 C1。${all ? '你已经听完了全剧。' : `你听到第 ${st.ep} 集。`}</p><div class="pl" style="margin:16px 0 4px;pointer-events:none" aria-hidden="true"><i style=${`width:${n * 100}%`}></i><u style=${`left:calc(9px + (100% - 18px) * ${n})`}></u></div></button>
      <div class="pair" style="margin-top:14px"><button class="btn" onClick=${() => epSheet(all ? 1 : st.ep)}>${all ? '重听第 1 集' : `第 ${st.ep} 集`}</button><button class="btn soft" onClick=${() => go('/story')}>全部剧集</button></div></section>
    <section><h2>短语</h2><div class="rows"><${Row} a="剧里的短语" b=${`已经学到第 ${Math.max(0, st.ep - 1)} 集`} v=${`${known(ids)}/${ids.length}`} to="/deck/story" />${DECKS.map(d => { const l = d.list ? null : deckIds(d.id); return html`<${Row} a=${d.name} b=${d.desc} v=${l ? `${known(l)}/${l.length}` : ''} to=${`/deck/${d.id}`} />`; })}<${Row} a="我的短语" b="点单词存下来的，或者自己加" v=${S.mine.length || ''} to="/deck/my" /><${Row} a="改错卡" b="把自己的错误变成复习卡" v=${S.fixes.length || ''} to="/deck/fix" /></div></section>
    <section><h2>练习</h2><div class="rows"><${Row} a="语法" b="34 个考点，每个配 8 道题" to="/grammar" /><${Row} a="多选完形" b="四个近义词里挑对的" to="/uoe/mcc" /><${Row} a="开放完形" b="介词、连词、代词、助动词" to="/uoe/oc" /><${Row} a="构词" b="把词变成对的词性" to="/uoe/wf" /><${Row} a="句型转换" b="换个说法，意思不变" to="/uoe/kwt" /><${Row} a="听写" b="从听过的剧集里挑句子" to="/dictation" /><${Row} a="错题" b=${mist ? `${mist} 道该重做了` : '答错的题会回到这里'} v=${mistakeCount() || ''} to="/mistakes?all=1" /></div></section>
    <section><h2>听、读、写、说</h2><div class="rows"><${Row} icon="sound" a="听力题" b="21 套，和考试一样放两遍" to="/listening" /><${Row} icon="phones" a="播客" b="BBC、NPR、TED，直接播放" to="/pods" /><${Row} icon="book" a="阅读" b="考试题型，维基百科，The Guardian" to="/texts" /><${Row} icon="pen" a="写作" b="42 道题，结构、句型和范文" to="/writing" /><${Row} icon="mic" a="口语" b="四个部分，录音或转成文字" to="/speaking" /></div></section>
    <section><h2>考试</h2><div class="rows"><${Row} icon="clock" a="测试和模考" b="水平测试，四套缩短版试卷" to="/tests" /><${Row} icon="info" a="考试说明" b="题型、时间和分数线" to="/guide" /><${Row} icon="ext" a="外部网站" b="官方样题、写作批改、语言交换" to="/links" /></div></section></main></${Screen}>`;
}

const Item = ({ id }) => { const c = card(id), m = S.cards[id]; return c && html`<${Row} en a=${c.term} b=${c.zh} v=${m ? (m.s >= 21 ? '记牢' : '在学') : ''} onClick=${() => phraseSheet(id)} />`; };
export function Deck({ id }) {
  useStore(); const f = useRedraw(), d = deckOf(id), [n, setN] = useState(60), [err, setErr] = useState(null), need = d.list && !C.lists;
  const get = () => { setErr(null); load('lists').then(x => { if (!C.lists) addLists(x); f(); }, setErr); }; useEffect(() => { if (need) get(); }, [id]);
  const ids = need ? [] : deckIds(id), k = known(ids); let topic = null;
  const add = () => sheet(({ close }) => { const [v, setV] = useState({ term: '', zh: '', ex: '' }), up = key => e => setV({ ...v, [key]: e.currentTarget.value }); return html`<label class="lab" for="nt">英文</label><input id="nt" class="field-in en" value=${v.term} onInput=${up('term')} onBlur=${() => { if (!v.zh && v.term && peek('dict')) { const x = lookup(v.term); if (x) setV({ ...v, zh: x.zh }); } }} autocapitalize="off" /><label class="lab" for="nz">中文</label><input id="nz" class="field-in" value=${v.zh} onInput=${up('zh')} /><label class="lab" for="ne">例句，最好是你看到它的那句</label><textarea id="ne" class="field-in en" rows="3" value=${v.ex} onInput=${up('ex')}></textarea><${Btn} style="margin-top:20px" disabled=${!v.term.trim() || !v.zh.trim()} onClick=${() => { const r = addMine(v); close(); toast(r.dup ? '已经有了' : '已加入，下次复习会出现'); }}>保存</${Btn}>`; }, { title: '加一个短语' });
  useEffect(() => { if (id === 'my') load('dict').catch(() => {}); }, []);
  return html`<${Page} title=${d.name} en=${d.en} sub=${d.desc} right=${id === 'my' ? html`<button class="ib" onClick=${add} aria-label="加一个短语"><${I} n="plus" /></button>` : undefined}>
    ${need ? html`<${Loading} err=${err} retry=${get} what="词表" />` : ids.length ? html`<div style="margin-top:20px"><${Btn} onClick=${() => go(`/recall?deck=${id}`)}>${k < ids.length ? '学这一组' : '复习这一组'}</${Btn}></div><p class="quiet" style="margin-top:14px">共 ${ids.length} 个，学过 ${k} 个。</p><div class="rows" style="margin-top:6px">${ids.slice(0, n).map(x => { const c = card(x), h = id === 'story' ? c.ep && `第 ${c.ep[0]} 集` : c && c.topic; const head = h && h !== topic; if (head) topic = h; return html`${head && html`<h3 class="quiet" style="margin:22px 0 4px;font-size:.9375rem">${h}</h3>`}<${Item} id=${x} />`; })}</div>${n < ids.length && html`<button class="btn soft" style="margin-top:16px" onClick=${() => setN(n + 100)}>再显示 ${Math.min(100, ids.length - n)} 个</button>`}`
      : html`<div class="empty"><h2>${id === 'fix' ? '还没有改错卡' : '还没有短语'}</h2><p class="quiet">${id === 'fix' ? '写作文或练口语后，让 Claude 批改，再把它的回复粘贴进来。' : '读文章、看文字稿时点一个词，就能存到这里。'}</p><${Btn} kind="soft" style="margin-top:16px" onClick=${id === 'fix' ? () => pasteFixes() : add}>${id === 'fix' ? '粘贴批改结果' : '自己加一个'}</${Btn}></div>`}
    ${id === 'fix' && ids.length > 0 && html`<button class="btn soft" style="margin-top:16px" onClick=${() => pasteFixes()}><${I} n="copy" />粘贴批改结果</button>`}</${Page}>`;
}
export function Search() {
  const [t, setT] = useState(''), f = useRedraw(), inp = useRef(); useStore(); useEffect(() => { load('dict').then(f, () => {}); if (!C.lists) load('lists').then(x => { if (!C.lists) addLists(x); f(); }, () => {}); setTimeout(() => inp.current && inp.current.focus(), 60); }, []);
  const q = t.trim().toLowerCase(), zh = /[\u4e00-\u9fff]/.test(q), D = peek('dict'); let hits = [], words = [];
  if (q.length > (zh ? 0 : 1)) { const l = [...C.cards.values()], score = c => { const a = c.term.toLowerCase(); return zh ? (c.zh.startsWith(q) ? 0 : c.zh.includes(q) ? 1 : 9) : a === q ? 0 : a.startsWith(q) ? 1 : (' ' + a).includes(' ' + q) ? 2 : c.ex && (' ' + c.ex.toLowerCase()).includes(' ' + q) ? 3 : 9; }; hits = l.map(c => [score(c), c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || !!S.cards[b[1].id] - !!S.cards[a[1].id]).map(x => x[1]).filter((c, i, l) => l.findIndex(y => y.term.toLowerCase() === c.term.toLowerCase()) === i).slice(0, 30);
    if (D) words = zh ? Object.entries(D.w).filter(([, v]) => v[1].includes(q)).sort((a, b) => a[1][1].length - b[1][1].length).slice(0, 15).map(([w, v]) => ({ w, zh: v[1] })) : (lookup(q) ? [lookup(q)] : []).concat(q.length > 2 ? Object.keys(D.w).filter(w => w.startsWith(q) && w !== (lookup(q) || {}).w).slice(0, 8).map(w => ({ w, zh: D.w[w][1] })) : []); }
  return html`<${Page} title="搜索"><input ref=${inp} class="field-in" type="search" style="margin-top:16px" value=${t} onInput=${e => setT(e.currentTarget.value)} placeholder="英文或中文" aria-label="搜索" autocapitalize="off" autocomplete="off" spellcheck="false" />
    ${hits.length > 0 && html`<section><h2>短语</h2><div class="rows">${hits.map(c => html`<${Row} en a=${c.term} b=${c.zh} v=${c.ep ? `第 ${c.ep[0]} 集` : ''} onClick=${() => phraseSheet(c.id)} />`)}</div></section>`}
    ${words.length > 0 && html`<section><h2>词典</h2><div class="rows">${words.map(w => html`<${Row} en a=${w.w} b=${w.zh} onClick=${() => wordSheet(w.w)} />`)}</div></section>`}
    ${q.length > 1 && !hits.length && !words.length && html`<div class="empty"><h2>没有找到</h2><p class="quiet">检查一下拼写，或者换个说法。</p></div>`}</${Page}>`;
}
const LINKS = [
  ['官方备考', [['B2 First 样题和听力音频', 'Cambridge English', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/preparation/'], ['C1 Advanced 样题和听力音频', 'Cambridge English', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/advanced/preparation/'], ['Write & Improve', '剑桥的免费写作批改', 'https://writeandimprove.com/'], ['Test your English', '剑桥的免费水平测试', 'https://www.cambridgeenglish.org/test-your-english/general-english/']]],
  ['继续学', [['BBC Learning English', '6 Minute English 的文字稿和练习', 'https://www.bbc.co.uk/learningenglish'], ['LearnEnglish', 'British Council 的语法讲解和练习', 'https://learnenglish.britishcouncil.org/free-resources/grammar'], ['Cambridge Dictionary', '英汉双解，有发音', 'https://dictionary.cambridge.org/dictionary/english-chinese-simplified/'], ['YouGlish', '看真人在视频里怎么说一个词', 'https://youglish.com/'], ['Tandem', '语言交换：你教中文，对方陪你练英语', 'https://www.tandem.net/']]],
  ['报名', [['考试日期', 'Cambridge English', 'https://www.cambridgeenglish.org/exams-and-tests/qualifications/exam-dates/'], ['找考点', '按城市查授权考点和考试场次', 'https://www.cambridgeenglish.org/find-a-centre/find-an-exam-centre/']]],
];
export function Links() { return html`<${Page} title="外部网站" sub="这些要在浏览器里打开。">${LINKS.map(([t, l]) => html`<section><h2>${t}</h2><div class="rows">${l.map(([a, b, u]) => html`<${Row} a=${a} b=${b} href=${u} />`)}</div></section>`)}</${Page}>`; }

/* study material. story + cards are loaded at start (the route needs them); everything else on demand */
import { S } from './store.js';
const cache = {}, ready = {};
export const load = name => cache[name] || (cache[name] = fetch(`data/${name}.json`).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); }).then(x => (ready[name] = x), e => { delete cache[name]; throw e; }));
export const peek = name => ready[name];                 // already loaded? then screens can draw at once
export const FRAME = 0.024;                       // one MP3 frame = 24 ms = 120 bytes
export const C = { story: [], cards: new Map(), cues: {}, quiet: ['cue', 20], sizes: {}, vers: {}, lists: null };

export const DECKS = [
  { id: 'x', name: '文章和听力里的短语', desc: '做完一篇阅读或听力，它的短语就会进复习', text: true },
  { id: 'topic', name: '话题词汇', desc: '教育、工作、环境、科技、健康、旅行、媒体、金钱、人际' },
  { id: 'phrasal', name: '短语动词', desc: 'B2 高频，Use of English 常考' },
  { id: 'colloc', name: '固定搭配', desc: 'make、do、take，形容词加名词，副词加形容词' },
  { id: 'fn', name: '表达功能', desc: '表态、让步、比较图片、争取时间、邮件和提案，口语写作都能用' },
  { id: 'wfam', name: '词形变化', desc: '构词题专用，一次记住一家子', from: 'p2' },
  { id: 'acad', name: '写作用语', desc: 'essay、report、proposal 常用表达', from: 'p2' },
  { id: 'c1', name: 'C1 进阶', desc: '高级词汇和习语', lv: 'C1' },
  { id: 'b2x', name: 'B2 扩展词表', desc: '按常用程度排序，没有例句', list: true },
  { id: 'c1x', name: 'C1 扩展词表', desc: '按常用程度排序，没有例句', lv: 'C1', list: true },
];
const KIND = id => id.split(':')[0];
function expand(o) {
  const deck = KIND(o.i), ep = /^s\d\d$/.test(deck);
  return { id: o.i, deck, kind: deck === 'wfam' ? 'form' : 'phrase', term: o.t, pos: o.p || '', zh: o.z, ex: o.x, exzh: o.y, lv: o.l, spans: o.s, audio: o.a ? { term: o.a[0], ex: o.a[1], zh: o.a[2] } : null, topic: o.o || '', ep: ep ? o.e : null, from: o.f || null };
}
export function init(story, cards) {
  C.story = story.map((e, i) => ({ ...e, n: i + 1, dur: e.frames * FRAME }));
  C.cards = new Map(cards.cards.map(o => [o.i, expand(o)])); C.cues = cards.cues; C.quiet = cards.quiet; C.sizes = cards.sizes || {}; C.vers = cards.vers || {};
}
export function addLists(lists) {
  C.lists = lists;
  for (const l of lists) l.items.forEach((x, i) => { const id = `${l.id}:${i}`; C.cards.set(id, { id, deck: l.id, kind: 'word', term: x[0], pos: x[1], zh: x[2], ex: '', exzh: '', lv: l.id === 'c1x' ? 'C1' : 'B2', spans: [], audio: null, topic: '', ep: null }); });
}
export async function boot() {
  const [story, cards] = await Promise.all([load('story'), load('cards')]); init(story, cards);
  if (Object.keys(S.cards).some(id => id.startsWith('b2x:') || id.startsWith('c1x:'))) addLists(await load('lists'));
}
export const episode = n => C.story[n - 1] || null;
export const episodeCards = n => Array.from({ length: 8 }, (_, i) => `s${String(n).padStart(2, '0')}:${i}`).filter(id => C.cards.has(id));

/* phrases of the texts you have done, oldest text first: they are new cards for the next days */
export const phrasesOf = id => [...C.cards.values()].filter(c => c.from === id).map(c => c.id);
export function textCards() { const at = id => (S.readDone[id] && S.readDone[id].at) || ''; return [...C.cards.values()].filter(c => c.from && S.readDone[c.from]).sort((a, b) => at(a.from).localeCompare(at(b.from))).map(c => c.id); }

/* any card id → card */
export function card(id) {
  const c = C.cards.get(id); if (c) return c;
  if (id.startsWith('my:')) { const m = S.mine.find(x => x.id === id.slice(3)); return m ? { id, deck: 'my', kind: m.ex ? 'phrase' : 'word', term: m.term, pos: m.pos || '', zh: m.zh, ex: m.ex, exzh: m.exzh || '', lv: '', spans: m.spans || find(m.term, m.ex), audio: m.clip ? { term: null, ex: m.clip, zh: null } : null, topic: '', ep: m.ep || null } : null; }
  if (id.startsWith('fix:')) { const f = S.fixes.find(x => x.id === id.slice(4)); return f ? { id, deck: 'fix', kind: 'fix', term: f.good, bad: f.bad, zh: f.why, ex: f.good, exzh: '', lv: '', spans: [], audio: null } : null; }
  return null;
}
export function find(term, ex) { const i = String(ex || '').toLowerCase().indexOf(String(term).toLowerCase()); return i < 0 ? [] : [[i, i + term.length]]; }

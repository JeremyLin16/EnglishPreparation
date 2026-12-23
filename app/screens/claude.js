/* feedback loop: Claude marks your writing or speaking, and the corrections come back as review cards */
import { html, useState, sheet, Btn, toast, copyText } from '../ui.js';
import { S, set } from '../store.js';
import { today } from '../dates.js';
import { uid } from '../util.js';

const TAIL = `\n\nFinally, add a section that starts with the line === CARDS === and list the 3 to 6 corrections that will help me most, one per line, in exactly this format (no bullets, no bold):\nmy original sentence => the corrected sentence | 一句中文说明`;
export const writingPrompt = (p, text, lv) => `You are a Cambridge English writing examiner. This is my answer to a ${lv === 'C1' ? 'C1 Advanced' : 'B2 First'} Writing task (${p.g}). Please:
1. Give a band from 0 to 5 for each criterion: Content, Communicative Achievement, Organisation, Language. One sentence of evidence for each.
2. List my mistakes in order of importance, with the correction and a short explanation in Chinese.
3. Show me two or three sentences of mine rewritten at a ${lv === 'C1' ? 'C1+' : 'C1'} level.
4. Tell me the one thing to work on next.

TASK
${p.task}${p.notes && p.notes.length ? '\n' + p.notes.map(n => '- ' + n).join('\n') : ''}

MY ANSWER
${text}${TAIL}`;
export const speakingPrompt = (q, text, lv) => `You are a Cambridge English speaking examiner. Below is an automatic transcript of my spoken answer (${lv === 'C1' ? 'C1 Advanced' : 'B2 First'} level; I practised alone, and the transcript has no punctuation and may contain recognition errors). Please:
1. Comment briefly on Grammar and Vocabulary, and on how well I developed the answer. Do not judge pronunciation.
2. Correct my mistakes, with a short explanation in Chinese for each.
3. Write an improved version of my answer that I could really say, about the same length.

QUESTION
${q}

MY ANSWER
${text}${TAIL}`;
export async function askClaude(prompt) {
  const ok = await copyText(prompt); toast(ok ? '提示词已复制，正在打开 Claude' : '正在打开 Claude'); if (!S.settings.hints.fix) set(s => { s.settings.hints.fix = 1; });
  window.open(prompt.length < 6000 ? 'https://claude.ai/new?q=' + encodeURIComponent(prompt) : 'https://claude.ai/new', '_blank', 'noopener');
}
/* "wrong => right | why", one per line; numbering, bullets and quotes are ignored */
export function parseFixes(t) {
  const out = []; for (const l of String(t || '').split(/\n+/)) { const m = /^[\s>*•\-\d.)`"“]*(.+?)["”`]?\s*(?:=>|→|⇒|->)\s*["“`]?(.+?)["”`]?\s*(?:\||｜)\s*(.+?)[`\s]*$/.exec(l); if (m && /[a-z]/i.test(m[1]) && /[a-z]/i.test(m[2]) && m[1].trim() !== m[2].trim() && !/^my original sentence$/i.test(m[1].trim())) out.push({ bad: m[1].trim(), good: m[2].trim(), why: m[3].trim() }); }
  return out;
}
export function pasteFixes(source = '') {
  sheet(({ close }) => {
    const [t, setT] = useState(''), list = parseFixes(t).filter(f => !S.fixes.some(x => x.good === f.good));
    const paste = async () => { try { setT(await navigator.clipboard.readText()); } catch (e) { toast('浏览器不让直接读剪贴板，长按输入框粘贴'); } };
    return html`<p class="quiet">把 Claude 的回复整段粘贴进来，App 会挑出最后的改错，做成复习卡。</p><textarea class="field-in" style="min-height:130px;margin-top:14px" placeholder="粘贴到这里" value=${t} onInput=${e => setT(e.currentTarget.value)} aria-label="Claude 的回复"></textarea>
      ${t && !list.length && html`<p class="bad" style="margin-top:12px">没有找到改错。每一行应该是：错误的句子 => 正确的句子 | 说明</p>`}
      ${list.length > 0 && html`<div class="rows" style="margin-top:14px">${list.map(f => html`<div style="padding:12px 0"><p class="en quiet" style="text-decoration:line-through">${f.bad}</p><p class="en" style="font-size:1.125rem">${f.good}</p><p class="small quiet">${f.why}</p></div>`)}</div>`}
      <div class="stack" style="margin-top:18px">${list.length ? html`<${Btn} onClick=${() => { set(s => { list.forEach(f => s.fixes.push({ id: uid(), ...f, at: today(), from: source })); }); close(); toast(`加了 ${list.length} 张改错卡`); }}>加入 ${list.length} 张改错卡</${Btn}>` : html`<${Btn} onClick=${paste}>从剪贴板粘贴</${Btn}>`}</div>`;
  }, { title: '把改错变成复习卡' });
}

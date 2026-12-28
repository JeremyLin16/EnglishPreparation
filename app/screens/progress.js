/* 进度: the whole year on one line, then what the numbers say */
import { html, useState, useStore, Screen, I, Row, go } from '../ui.js';
import { S, streak, bestStreak } from '../store.js';
import { today, addDays, diffDays, parseD, dkey, md, WD } from '../dates.js';
import { STATIONS, ROUTES } from '../plan.js';
import { week, phase, strands, STRANDS, AIM, weakest, hours } from '../route.js';
import { stats, forecast } from '../cards.js';
import { SKILLS } from '../mix.js';
import { sum } from '../util.js';

function Year() {
  const t = today(), ex = Object.fromEntries(S.settings.exams.map(e => [e.id, e])), on = s => !s.exam || (ex[s.exam] && ex[s.exam].on && ex[s.exam].date);
  const list = STATIONS.filter(on).map(s => s.big ? { ...s, date: ex[s.exam].date, name: ex[s.exam].name } : s).sort((a, b) => a.date.localeCompare(b.date)), k = list.reduce((a, s, i) => s.date <= t ? i : a, -1), w = week(), ph = phase();
  return html`<ol class="map" style="margin-top:22px">${list.map((s, i) => { const past = i < k, cur = i === k && i + 1 < list.length, f = cur ? diffDays(s.date, t) / diffDays(s.date, list[i + 1].date) : 0, days = i + 1 < list.length ? diffDays(s.date, list[i + 1].date) : 0, gap = cur ? 128 : Math.min(64, 26 + days * 0.25);
    return html`<li class=${`${past ? 'past' : ''} ${cur ? 'half' : ''} ${s.big ? 'big' : ''} ${i <= k ? 'gone' : ''}`} style=${`padding-bottom:${i + 1 < list.length ? gap : 0}px;--p:calc(46px + ${f} * (100% - 84px))`}><span class="dot"></span><div><div class="a">${s.name}</div><div class="b">${s.note}</div></div><span class="v">${md(s.date)}</span>${cur && html`<span class="here" style=${`top:calc(58px + ${f} * (100% - 84px))`}><span>你在这里，第 ${w} 周，${ph.name}</span></span>`}</li>`; })}</ol><p class="quiet" style="margin-top:22px">${ph.goal}</p>`;
}
/* one measure, one colour, value written at the end of each bar; `aim` draws a small mark where the bar should end */
const Bars = ({ rows }) => { const max = Math.max(1, ...rows.flatMap(r => [r.n, r.aim || 0])); return html`<div class="bars">${rows.map(r => html`<div class="barrow"><span>${r.a}${r.b && html`<span class="quiet small">，${r.b}</span>`}</span><span class="v">${r.v}</span><div class="track"><i style=${`width:${(r.of ? r.n / r.of : r.n / max) * 100}%`}></i>${r.aim && html`<u style=${`left:${r.aim / max * 100}%`}></u>`}</div></div>`)}</div>`; };
function Columns({ data }) { const max = Math.max(1, ...data.map(d => d.n)); return html`<div class="cols" role="img" aria-label=${'接下来七天要复习的短语：' + data.map(d => `${d.l} ${d.n} 个`).join('，')}>${data.map(d => html`<div class=${d.n ? '' : 'zero'}><span>${d.n || ''}</span><i style=${`height:${d.n ? Math.max(4, d.n / max * 84) : 2}px`}></i><span>${d.l}</span></div>`)}</div>`; }
function Calendar() {
  const [m, setM] = useState(0), t = parseD(today()), a = new Date(t.getFullYear(), t.getMonth() + m, 1), n = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate(), lead = (a.getDay() + 6) % 7, days = Array.from({ length: n }, (_, i) => dkey(new Date(a.getFullYear(), a.getMonth(), i + 1))), ex = S.settings.exams.filter(e => e.on).map(e => e.date), cnt = days.filter(d => S.days[d] && S.days[d].done).length;
  return html`<div style="display:flex;align-items:center;justify-content:space-between"><h2 style="margin:0">${a.getFullYear()} 年 ${a.getMonth() + 1} 月</h2><span style="display:flex;margin-right:-12px"><button class="ib" onClick=${() => setM(m - 1)} aria-label="上个月"><${I} n="back" /></button><button class="ib" disabled=${m >= 0} onClick=${() => setM(m + 1)} aria-label="下个月"><${I} n="go" /></button></span></div>
    <div class="cal" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 0].map(d => html`<div>${WD[d]}</div>`)}</div><div class="cal">${Array.from({ length: lead }, () => html`<div></div>`)}${days.map((d, i) => { const r = S.days[d] || {}, c = r.done ? 'ok' : r.frozen ? 'iced' : ''; return html`<div class=${`${c} ${d === today() ? 'now' : ''} ${ex.includes(d) ? 'exam' : ''}`} aria-label=${`${i + 1} 日${r.done ? '，已完成' : r.frozen ? '，用了保护卡' : ''}${ex.includes(d) ? '，考试' : ''}`}><span>${i + 1}</span></div>`; })}</div><p class="quiet small" style="margin-top:10px">这个月学了 ${cnt} 天。${days.some(d => (S.days[d] || {}).frozen) ? '空心圈是保护卡补上的。' : ''}</p>`;
}
export function Me() {
  useStore(); const s = streak(), st = stats(), wk = strands(7), tot = sum(Object.values(wk)), low = weakest(), h = hours(), fc = forecast(7), t = today(), last = S.mocks.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const sk = Object.entries(S.skill).filter(([k, v]) => SKILLS[k] && v.a >= 6).map(([k, v]) => { const r = v.r && v.r.length >= 6 ? v.r : null, o = r ? sum(r) : v.o, a = r ? r.length : v.a; return { a: SKILLS[k].name, b: SKILLS[k].part, n: o / a, of: 1, v: `${Math.round(o / a * 100)}%` }; }).sort((x, y) => x.n - y.n);
  const min = x => x < 60 ? (x > 0 ? '1 分钟' : '0') : `${Math.round(x / 60)} 分钟`;
  return html`<${Screen}><main class="wrap with-tabs"><div class="head" style="display:flex;justify-content:space-between;align-items:flex-start"><h1>进度</h1><button class="ib" style="margin-right:-12px" onClick=${() => go('/settings')} aria-label="设置"><${I} n="gear" /></button></div>
    <p class="quiet">${ROUTES[S.settings.route].name}。连续 ${s.n} 天，最长 ${bestStreak()} 天。${S.freezes ? `有 ${S.freezes} 张保护卡。` : ''}</p><${Year} />
    <section><h2>最近 7 天</h2>${tot < 60 ? html`<p class="quiet">学过之后，这里会显示时间花在了哪里。</p>` : html`<p class="quiet" style="margin-bottom:16px">一共 ${Math.round(tot / 60)} 分钟。竖线是线路本身的比例，${wk[low] < tot * AIM[low] / 100 * 0.6 ? `「${STRANDS[low]}」偏少。` : '你走得差不多。'}</p><${Bars} rows=${['in', 'out', 'lang', 'flu'].map(k => ({ a: STRANDS[k], n: wk[k], aim: tot * AIM[k] / 100, v: min(wk[k]) }))} />`}</section>
    <section><h2>记住了多少</h2>${!st.all ? html`<p class="quiet">还没有学过的短语。从「今天」开始第一站。</p>` : html`<div class="facts"><div><div class="v">${st.solid}</div><div class="k">记牢了，三周后还记得</div></div><div><div class="v">${st.all - st.solid}</div><div class="k">正在学</div></div>${st.kept != null && html`<div><div class="v">${Math.round(st.kept * 100)}%</div><div class="k">复习时想得起来，目标是 90%</div></div>`}<div><div class="v">${st.now}</div><div class="k">今天考你，估计能答出的</div></div></div><h3 style="margin:26px 0 12px">接下来七天要复习的</h3><${Columns} data=${fc.map((n, i) => ({ n, l: i === 0 ? '今天' : i === 1 ? '明天' : '周' + WD[parseD(addDays(t, i)).getDay()] }))} />`}</section>
    <section><h2>题型正确率</h2>${sk.length ? html`<p class="quiet" style="margin-bottom:16px">每种题型最近 30 题，从低到高排。</p><${Bars} rows=${sk} />` : html`<p class="quiet">每种题型做满 6 题后显示。</p>`}</section>
    <section><h2>学了多久</h2><p><b style="font-size:1.75rem">${h < 1 ? Math.round(h * 60) : h.toFixed(h < 20 ? 1 : 0)}</b> ${h < 1 ? '分钟' : '小时'}</p><p class="quiet" style="margin-top:6px">剑桥估计，每升一级大约要 200 小时的指导学习。每天 30 分钟，一年大约 180 小时。剩下的，靠上课、看剧和跟人聊天。</p></section>
    <section><${Calendar} /></section>
    <section><h2>记录</h2><div class="rows"><${Row} icon="chart" a="测试和模考成绩" b=${last ? `最近一次 ${last.overall || last.ruoe} 分` : ''} to="/tests" /><${Row} icon="pen" a="作文" v=${S.essays.length || ''} to="/essays" /><${Row} icon="talk" a="说过的话" v=${S.says.length || ''} to="/says" /><${Row} icon="mic" a="录音" to="/tapes" /></div></section></main></${Screen}>`;
}


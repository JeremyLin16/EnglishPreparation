/* settings, the widget guide, backup, sources */
import { html, useState, useEffect, useRef, useRedraw, useStore, Page, I, Btn, Row, Switch, Seg, go, sheet, toast, saveFile, paint } from '../ui.js';
import { S, set, save, replaceState, reset } from '../store.js';
import { today, md, dkey } from '../dates.js';
import { ROUTES } from '../plan.js';
import { LOADS } from '../cards.js';
import { dl, downloadAll, packs, saved, megabytes, removeAudio } from '../audio.js';
import { widget, permission, askPermission, periodic, notify, schedule, googleURL, ics, EVENTS } from '../remind.js';
import { VERSION } from '../version.js';

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const row = (v, setV, i) => k => e => { const n = v.slice(); n[i] = { ...n[i], [k]: typeof e === 'boolean' ? e : e.currentTarget.value }; setV(n); };
function ExamDates({ close }) {
  const [v, setV] = useState(S.settings.exams.map(x => ({ ...x })));
  const keep = () => close(() => { set(s => { s.settings.exams = v; const b = v.find(x => x.id === 'b2').on, c = v.find(x => x.id === 'c1').on; if (b !== c) s.settings.route = b ? 'b2' : 'c1'; else if (b) s.settings.route = 'auto'; }); toast('已保存'); });
  return html`<p class="quiet">日期以你的考点为准，报名成功后来这里改。</p>${v.map((e, i) => { const up = row(v, setV, i); return html`<div style="margin-top:14px"><${Switch} a=${e.name} on=${e.on} set=${up('on')} />${e.on && html`<input type="date" class="field-in" style="margin-top:4px" aria-label=${e.name + ' 日期'} value=${e.date} onInput=${up('date')} />`}</div>`; })}<${Btn} style="margin-top:22px" onClick=${keep}>保存</${Btn}>`;
}
function LightWeeks({ close }) {
  const [v, setV] = useState(S.settings.light.map(x => ({ ...x })));
  const keep = () => close(() => { set(s => { s.settings.light = v.filter(r => r.from && r.to && r.from <= r.to); }); toast('已保存，明天的线路会按新的来'); });
  return html`<p class="quiet">期末周和假期走轻松线：不学新的，只复习、重听、听点喜欢的，大约 25 分钟。太忙就点「时间不够」，只复习也算一天。</p>${v.map((r, i) => { const up = row(v, setV, i); return html`<div style="margin-top:20px;display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center"><input class="field-in" value=${r.label} onInput=${up('label')} aria-label="名称" placeholder="名称" /><button class="ib" aria-label=${`删除 ${r.label}`} onClick=${() => setV(v.filter((_, k) => k !== i))}><${I} n="trash" /></button><div class="pair" style="grid-column:1/-1"><input type="date" class="field-in" value=${r.from} onInput=${up('from')} aria-label="从哪天" /><input type="date" class="field-in" value=${r.to} onInput=${up('to')} aria-label="到哪天" /></div></div>`; })}
    <div class="stack" style="margin-top:22px"><button class="btn soft" onClick=${() => setV([...v, { from: today(), to: today(), label: '' }])}><${I} n="plus" />加一段</button><${Btn} onClick=${keep}>保存</${Btn}></div>`;
}
const editExams = () => sheet(ExamDates, { title: '考试日期' }), editLight = () => sheet(LightWeeks, { title: '轻松周' });

export function Settings() {
  useStore(); const s = S.settings, ex = s.exams.filter(e => e.on && e.date), up = (k, v) => set(x => { x.settings[k] = v; });
  return html`<${Page} title="设置">
    <section><h2>计划</h2><div class="rows"><${Row} a="考试路线" b=${ROUTES[s.route].name} to="/choose" /><${Row} a="考试日期" b=${ex.map(e => `${e.name} ${md(e.date)}`).join('，') || '还没有'} onClick=${editExams} /><${Row} a="轻松周" b=${s.light.filter(r => r.to >= today()).map(r => r.label).filter(Boolean).join('，') || '没有安排'} onClick=${editLight} /></div>
      <h3 class="lab">每天学多少新短语</h3><${Seg} label="每天学多少新短语" of=${Object.entries(LOADS).map(([k, x]) => [k, `${x.name} ${x.fresh} 个`])} at=${s.load} set=${v => up('load', v)} />
      <h3 class="lab">「只用耳朵听」多长</h3><${Seg} label="耳朵课时长" of=${[[12, '12 分钟'], [18, '18 分钟'], [25, '25 分钟']]} at=${s.ears} set=${v => up('ears', v)} /></section>
    <section><h2>提醒</h2><div class="rows"><${Row} icon="bell" a="每天提醒" b=${s.remind.on ? `${s.remind.time}，当天没学完才提醒${widget.linked() ? '，由小组件负责' : ''}` : '没有打开'} to="/settings/remind" /><${Row} icon="widget" a="桌面小组件" b=${widget.linked() ? '已连接' : '连续天数和今天的线路，放在桌面上'} to="/settings/widget" /></div></section>
    <section><h2>声音和显示</h2><div class="rows"><${Switch} a="自动播放" b="翻开卡片时，自动读例句" on=${s.autoplay} set=${v => up('autoplay', v)} /><${Switch} a="振动" b="答题和到站时轻轻震一下" on=${s.haptics} set=${v => up('haptics', v)} /></div><h3 class="lab">外观</h3><${Seg} label="外观" of=${[['auto', '跟随系统'], ['light', '浅色'], ['dark', '深色']]} at=${s.theme} set=${v => { up('theme', v); paint(); }} /></section>
    <section><h2>离线音频</h2><${Offline} /></section>
    <section><h2>记录</h2><div class="rows"><${Row} icon="dl" a="备份" b="存成一个文件，换手机时用" onClick=${backup} /><${Row} icon="ul" a="恢复" b="从备份文件读回来，旧版本的备份也可以" onClick=${restore} /><${Row} icon="trash" a="从头开始" b="清空这台手机上的学习记录" onClick=${wipe} /></div></section>
    <section><h2>关于</h2><div class="rows">${!standalone() && html`<${Row} icon="plus" a="放到手机桌面" b="像 App 一样打开，不带地址栏" to="/settings/install" />`}<${Row} a="这个 App 怎么教" b="用了哪些方法，证据有多强" to="/settings/method" /><${Row} a="教材和来源" to="/settings/about" v=${VERSION} /></div></section></${Page}>`;
}
/* ---------- offline audio ---------- */
export function Offline() {
  const f = useRedraw(), [have, setHave] = useState(null), all = packs(), get = () => saved().then(x => setHave(all.filter(p => x.has(p)))); useEffect(() => { get(); }, []); useEffect(() => { dl.view = () => { f(); if (!dl.busy) get(); }; return () => { dl.view = null; }; }, []);
  if (!have) return null; const left = all.filter(p => !have.includes(p)), mb = Math.round(megabytes(left)), start = () => downloadAll(left);
  return html`<p class="quiet">${dl.busy ? `正在下载，${dl.done} / ${dl.total}。` : !left.length ? `全部音频都在手机里了，${Math.round(megabytes(all))} MB，地铁里没信号也能听。` : have.length ? `已经存了 ${have.length} 个文件，还差 ${left.length} 个，约 ${mb} MB。` : `全部音频约 ${mb} MB。下载后，没有信号也能听。`}${dl.error ? ` ${dl.error}，已下载的会保留。` : ''}</p>
    ${dl.busy && html`<div class="barrow" style="margin-top:12px"><div class="track"><i style=${`width:${dl.done / (dl.total || 1) * 100}%`}></i></div></div>`}<div style="margin-top:14px">${dl.busy ? html`<button class="btn soft" onClick=${() => { dl.stop = true; }}>停止下载</button>` : left.length ? html`<button class="btn soft" onClick=${start}><${I} n="dl" />下载 ${mb} MB</button>` : html`<button class="btn plain danger" onClick=${() => sheet(({ close }) => html`<p>会腾出 ${Math.round(megabytes(all))} MB。之后每次播放都要联网。</p><div class="stack" style="margin-top:20px"><button class="btn danger" onClick=${() => close(() => removeAudio().then(() => { S.settings.offline = false; save(); get(); }))}>删除音频</button><button class="btn plain" onClick=${() => close()}>留着</button></div>`, { title: '删除离线音频？' })}>删除离线音频</button>`}</div>
    <div class="rows" style="margin-top:6px"><${Switch} a="连上 Wi-Fi 时自动下载" on=${S.settings.offline !== false} set=${v => { set(s => { s.settings.offline = v; }); if (v && left.length) start(); f(); }} /></div>`;
}
/* ---------- backup ---------- */
function backup() { const n = `english-daily-${today()}.json`, t = JSON.stringify(S); saveFile(n, t); toast('已存到下载文件夹'); }
function restore() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  i.onchange = async () => { try { const o = JSON.parse(await i.files[0].text()), x = o.v === 2 ? o : o.data && o.data.days ? o.data : o; if (!x || typeof x.days !== 'object' || !x.settings) throw 0; const n = Object.values(x.days).filter(d => d.done).length; sheet(({ close }) => html`<p>备份里有 ${n} 天的记录。恢复后，这台手机上现在的记录会被替换。</p><div class="stack" style="margin-top:20px"><${Btn} onClick=${() => close(() => { replaceState(x); paint(); toast('已恢复'); })}>用备份替换</${Btn}><button class="btn plain" onClick=${() => close()}>取消</button></div>`, { title: '恢复这个备份？' }); } catch (e) { toast('这不是 English Daily 的备份文件'); } }; i.click();
}
const wipe = () => sheet(({ close }) => html`<p>连续天数、短语记忆、作文和成绩都会清空，找不回来。先存一份备份更安全。</p><div class="stack" style="margin-top:20px"><button class="btn soft" onClick=${backup}><${I} n="dl" />先备份</button><button class="btn danger" onClick=${() => close(() => { reset(); paint(); go('/', { replace: true }); toast('已清空'); })}>清空全部记录</button></div>`, { title: '从头开始？' });

/* ---------- reminders ---------- */
export function Remind() {
  useStore(); const s = S.settings, f = useRedraw(), p = permission(), up = async on => { if (on && !widget.linked()) { const r = await askPermission(); if (r !== 'granted') { toast(r === 'denied' ? '通知被浏览器拦住了，要去系统设置里打开' : '没有打开通知'); if (r !== 'unsupported') { f(); return; } } } set(x => { x.settings.remind.on = on; }); schedule(); periodic(on); if (widget.linked()) toast(on ? '提醒开了，更新一下小组件' : '提醒关了，更新一下小组件', '更新', () => widget.sync(false)); };
  const cal = which => sheet(({ close }) => { const ev = EVENTS[which](); return html`<p class="quiet">${which === 'commute' ? `周一到周五 ${ev.time}，出门时提醒你打开 App。` : `每天 ${ev.time} 提醒一次。日历不知道你学没学，学过了也会响。`}</p><div class="stack" style="margin-top:18px"><button class="btn" onClick=${() => { window.open(googleURL(ev), '_blank', 'noopener'); close(); }}><${I} n="ext" />加到 Google 日历</button><button class="btn soft" onClick=${() => { saveFile('english-daily.ics', ics([ev]), 'text/calendar'); close(); }}><${I} n="dl" />存成日历文件，用别的日历打开</button></div>`; }, { title: ev0[which] }); const ev0 = { commute: '通勤提醒', daily: '每日提醒' };
  return html`<${Page} title="提醒" sub="只在当天还没学完的时候打扰你。"><section><div class="rows"><${Switch} icon="bell" a="每天提醒" b=${widget.linked() ? '由桌面小组件负责，时间最准' : p === 'denied' ? '通知被拦住了，去系统设置里允许' : p === 'unsupported' ? '这个浏览器不支持通知，用日历代替' : ''} on=${s.remind.on} set=${up} /></div>${s.remind.on && html`<label class="lab" for="rt">几点</label><input id="rt" type="time" class="field-in" value=${s.remind.time} onChange=${e => { if (e.currentTarget.value) { set(x => { x.settings.remind.time = e.currentTarget.value; }); schedule(); if (widget.linked()) toast('时间改了，更新一下小组件', '更新', () => widget.sync(false)); } }} />`}
      ${s.remind.on && !widget.linked() && p === 'granted' && html`<button class="btn soft" style="margin-top:14px" onClick=${() => notify(true)}>发一条试试</button>`}${!widget.linked() && html`<p class="note" style="margin-top:18px">网页通知由 Chrome 决定什么时候送达，可能晚几个小时。想准点，用桌面小组件或者日历。</p>`}</section>
    <section><h2>更准的办法</h2><div class="rows">${widget.android() && html`<${Row} icon="widget" a="桌面小组件" b=${widget.linked() ? '已连接' : '用系统闹钟，准点提醒'} to="/settings/widget" />`}<${Row} icon="cal" a="日历里的通勤提醒" b=${`工作日 ${s.commute}`} onClick=${() => cal('commute')} /><${Row} icon="cal" a="日历里的每日提醒" b=${`每天 ${s.remind.time}`} onClick=${() => cal('daily')} /></div><label class="lab" for="ct">早上几点出门</label><input id="ct" type="time" class="field-in" value=${s.commute} onChange=${e => { if (e.currentTarget.value) set(x => { x.settings.commute = e.currentTarget.value; }); }} /></section></${Page}>`;
}
/* ---------- widget ---------- */
export function Widget({ q }) {
  useStore(); const on = widget.linked(), w = S.settings.widget, an = widget.android(), at = w.at ? new Date(w.at) : null;
  return html`<${Page} title="桌面小组件" sub="连续天数、今天的线路和考试倒计时，放在手机桌面上。没学完的话，到点提醒你。">
    ${q.missing && html`<p class="note warn" style="margin-top:16px">手机上还没有小组件 App。先做第 1 步，再回来点「连接」。</p>`}${!an && html`<p class="note" style="margin-top:16px">小组件只支持 Android。请在手机上打开这一页。</p>`}
    ${widget.old() && an && html`<div class="note" style="margin-top:16px"><p>小组件 App 有 2.1 版。走完路上那段，它会显示还剩几站，晚上提醒你做完。下载后直接安装，不用卸载旧的，也不用重新连接。</p><a class="btn soft" style="margin-top:12px" href=${widget.APK} download="english-daily-widget.apk"><${I} n="dl" />下载 2.1 版</a></div>`}
    <div style="margin-top:20px" class="stack">${on ? html`<p class="note good">已连接${at ? `，上次更新 ${md(dkey(at))} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : ''}。</p><${Btn} icon="reload" onClick=${() => widget.sync(false)}>更新小组件</${Btn}><button class="btn plain" onClick=${() => { widget.unlink(); toast('已断开，改由网页通知提醒'); }}>断开连接</button>` : html`<a class="btn" href=${widget.APK} download="english-daily-widget.apk"><${I} n="dl" />下载小组件 App</a><button class="btn soft" disabled=${!an} onClick=${() => widget.sync(true)}><${I} n="widget" />装好了，连接</button>`}</div>
    <section><h2>怎么装</h2><ol class="steps"><li>下载上面的 APK，在通知栏或文件管理器里点开。</li><li>第一次会提示 Chrome 不能安装未知应用。点「设置」，打开「允许来自此来源的应用」，返回后点「安装」。HyperOS 可能再问一次，选「继续安装」。</li><li>回到这里点「连接」。小组件 App 会打开，允许通知，再点「直接添加到桌面」。</li><li>想让提醒准点：系统设置里找到「English Daily 小组件」，打开「自启动」，省电策略选「无限制」，再打开悬浮通知和锁屏通知。</li></ol></section>
    <section><h2>怎么更新</h2><p>每天走完线路，关掉「今天到站了」时，小组件会自动更新，屏幕会闪一下，这是正常的。小组件不联网，也不需要账号，点它会打开这个 App。</p></section></${Page}>`;
}
let prompt = null; if (typeof window !== 'undefined') addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
export function Install() {
  const f = useRedraw(); return html`<${Page} title="放到手机桌面" sub="从桌面打开，全屏，没信号也能学。">${prompt ? html`<${Btn} style="margin-top:20px" icon="plus" onClick=${async () => { prompt.prompt(); await prompt.userChoice; prompt = null; f(); }}>安装</${Btn}>` : ''}<section><h2>Android，Chrome</h2><ol class="steps"><li>点右上角的三个点。</li><li>选「添加到主屏幕」，再点「安装」。</li><li>如果小米提示「桌面快捷方式」权限，在系统设置的应用管理里找到 Chrome，允许它。</li></ol></section><section><h2>想在锁屏后一直播放</h2><p>系统设置里找到 Chrome，省电策略选「无限制」。小米默认会在锁屏后关掉后台应用。</p></section></${Page}>`;
}

/* ---------- how it teaches ---------- */
const METHOD = [
  ['快忘的时候复习', '强', '隔开几天再回忆，比一次看很多遍记得牢。App 用 FSRS 算出每个短语什么时候大约只剩 90% 的把握，就在那天考你。', [['间隔效应的元分析，Kim 和 Webb 2022', 'https://ir.lib.uwo.ca/etd/8600/'], ['FSRS 和其他算法的公开对比', 'https://github.com/open-spaced-repetition/srs-benchmark']]],
  ['先回忆，再看答案', '强', '「用英语怎么说」比「这是什么意思」难，但考试和聊天要的就是前一种。所以短语熟一点以后，App 只给中文。', [['测试效应，Roediger 和 Karpicke 2006', 'https://doi.org/10.1111/j.1467-9280.2006.01693.x']]],
  ['学短语，不学孤立的词', '强', '会用多少固定搭配，和英语水平高度相关。App 里的短语都带着一整句话和它的声音。', [['搭配知识和水平的关系', 'https://www.cambridge.org/core/product/66E56E465A7FDE3C1D506B3AF5F76253']]],
  ['四件事都要练', '共识', '听读、说写、专门学语言、把会的练熟。少了哪一块，水平都会卡住。有老师带的课可以各占四分之一。你一个人学，还要考试，所以短语、语法和考试题占将近一半。「进度」里能看到你的比例。', [['Paul Nation 的四条线，2007', 'https://doi.org/10.2167/illt039.0']]],
  ['跟读', '中等', '听一句，马上跟着说。对听辨和语调有帮助，对词汇和语法帮助不大。', [['跟读研究综述，Hamada 2019', 'https://journals.sagepub.com/doi/10.1177/0033688218771380']]],
  ['同样的话再说一遍', '中等', '口语题每道说两遍，复述讲三遍，时间一遍比一遍短。词已经在嘴边了，第二遍停顿更少，说得更顺。', [['重复练习和口语流利度，de Jong 和 Perfetti 2011', 'https://doi.org/10.1111/j.1467-9922.2010.00620.x']]],
  ['混着练', '有争议', '不同语法点混在一起做，当时更难，长期可能更牢。有的研究重复出来了，有的没有，所以每天只占几分钟。', [['语法交错练习，Nakata 和 Suzuki 2019', 'https://eric.ed.gov/?id=EJ1225042']]],
  ['写了要有人改', '强', '一篇分两次写：先列提纲写一半，几天后写完，再对照范文改。App 做基本检查，深入的批改交给 Claude 或老师，错句会变成复习卡。', [['书面批改的效果，元分析，Kang 和 Han 2015', 'https://doi.org/10.1111/modl.12189'], ['自动反馈对二语写作的影响，元分析', 'https://econpapers.repec.org/RePEc:asi:ijells:v:14:y:2025:i:1:p:17-30:id:5328']]],
  ['固定时间，固定场景', '强', '习惯平均要 66 天养成，漏一天不影响。所以 20 分钟放在通勤路上，另外 10 分钟最好也固定一个时间，比如晚饭后。漏掉的一天有保护卡。', [['习惯养成研究，UCL 2009', 'https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit']]],
];
export const Method = () => html`<${Page} title="这个 App 怎么教" sub="方法来自研究，证据强弱也写清楚。">${METHOD.map(([t, e, d, l]) => html`<section><h2>${t}</h2><p>${d}</p><p class="quiet" style="margin-top:6px">证据：${e}</p>${l.map(([n, u]) => html`<a class="link" style="display:inline-block" href=${u} target="_blank" rel="noopener">${n}</a>`)}</section>`)}<section><h2>没有魔法</h2><p>剑桥估计，每升一级大约要 200 小时的指导学习。每天 30 分钟，一年大约 180 小时。它能带你稳步往前走，但真正过 C1，还要靠上课、看剧、聊天这些 App 外面的英语。</p><a class="link" href="https://support.cambridgeenglish.org/hc/en-gb/articles/202838506-Guided-learning-hours" target="_blank" rel="noopener">剑桥的指导学时说明</a></section></${Page}>`;
export const About = () => html`<${Page} title="教材和来源" sub=${`版本 ${VERSION}`}><section><h2>为这个 App 写的</h2><p>广播剧、例句、练习题、听力题、阅读、写作题和范文都是原创的，按剑桥考试的格式编写，不是官方题。声音由语音合成软件 Kokoro 生成，不是真人录音。</p></section>
  <section><h2>用到的开放资源</h2><div class="rows">${[['Kokoro', '语音合成，Apache 2.0', 'https://huggingface.co/hexgrad/Kokoro-82M'], ['ECDICT', '离线英汉词典，MIT', 'https://github.com/skywind3000/ECDICT'], ['CEFR-J 和 Octanove 词表', '用来核对短语难度，Octanove 部分为 CC BY-SA 4.0', 'https://github.com/openlanguageprofiles/olp-en-cefrj'], ['FSRS', '复习算法', 'https://github.com/open-spaced-repetition'], ['Literata', '英文字体，SIL OFL 1.1', 'https://github.com/googlefonts/literata'], ['Preact 和 htm', '界面库，MIT 和 Apache 2.0', 'https://github.com/developit/htm']].map(([a, b, u]) => html`<${Row} a=${a} b=${b} href=${u} />`)}</div></section>
  <section><h2>联网时用到的服务</h2><div class="rows">${[['Apple Podcasts 目录', '找播客节目，声音由各家服务器播放，版权归原作者', 'https://podcasts.apple.com/'], ['Wikipedia', '每日精选文章，CC BY-SA 4.0', 'https://en.wikipedia.org/'], ['The Guardian Open Platform', '新闻和专题文章', 'https://open-platform.theguardian.com/'], ['Free Dictionary API', '英文释义', 'https://dictionaryapi.dev/']].map(([a, b, u]) => html`<${Row} a=${a} b=${b} href=${u} />`)}</div><${Guardian} /></section>
  <section><h2>隐私</h2><p>没有账号，没有服务器，学习记录只存在这台手机上。只有用到上面的服务时才会联网。点「发给 Claude 批改」会把你写的文字带到 claude.ai。</p></section><section><p class="quiet small">Cambridge English、B2 First 和 C1 Advanced 是 Cambridge University Press & Assessment 的商标，这个 App 和剑桥没有关系。</p></section></${Page}>`;
const Guardian = () => { const r = useRef(); return html`<details style="margin-top:14px"><summary class="link">The Guardian 总是打不开？</summary><p class="quiet" style="margin:6px 0 10px">默认用公共测试 key，大家共用，有时会超限。免费申请一个自己的 key，填在这里就稳定了。</p><input ref=${r} class="field-in" value=${S.settings.guardianKey} aria-label="Guardian API key" placeholder="你的 key" autocapitalize="off" autocomplete="off" /><div class="pair" style="margin-top:10px"><a class="btn plain" href="https://open-platform.theguardian.com/access/" target="_blank" rel="noopener">去申请</a><button class="btn soft" onClick=${() => { S.settings.guardianKey = r.current.value.trim(); save(); toast('已保存'); }}>保存</button></div></details>`; };


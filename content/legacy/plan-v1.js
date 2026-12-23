/* English Daily — study plan (Dec 2026 → Dec 2027)
   Week 1 starts Monday 7 Dec 2026. Dates are local (Europe/Madrid). */

const PLAN_START = '2026-12-07';

const PHASES = [
  { id: 'p0', name: '启动', en: 'Kick-off', from: '2026-12-05', to: '2026-12-06', color: 'gray',
    goal: '做水平测试，熟悉 App，听第一集播客。',
    focus: ['水平测试（约 15 分钟）', '设置提醒和考试日期', '听一集 6 Minute English'] },
  { id: 'p1', name: '打基础', en: 'Foundation', from: '2026-12-07', to: '2027-03-21', color: 'blue',
    goal: 'B1+ → B2：核心时态与句型、B2 话题词汇和短语动词、每天听力的习惯，Use of English 四种题型入门。',
    focus: ['语法：时态、情态、条件句、被动、从句、非谓语', '词汇：B2 话题词 + 短语动词 + 搭配', '听力：6 Minute English 精听 + 跟读', '写作：B2 essay 的四段结构', '口语：Part 1 / Part 2'] },
  { id: 'cp', name: '阶段测评', en: 'Checkpoint', from: '2027-03-22', to: '2027-03-28', color: 'orange',
    goal: '做一套迷你模考 + 水平复测，用结果决定路线。',
    focus: ['迷你模考：Reading & Use of English', '限时写一篇 essay', '口语自测录音', '在「我的 → 模考记录」里记下成绩'] },
  { id: 'p2', name: '考试技能', en: 'Exam skills', from: '2027-03-29', to: '2027-06-27', color: 'green',
    goal: '所有题型逐个击破：阅读 Part 5–7、写作四种文体、口语四个部分；5 月底前报名 B2 First。6 月期末两周轻量。',
    focus: ['Use of English 按考试格式练', '写作：essay / article / email / review / report 轮换', '口语：Part 1–4 轮换', '听力：BBC 新闻英语 + Witness History'] },
  { id: 'p3', name: '暑期强化', en: 'Summer intensive', from: '2027-06-28', to: '2027-08-29', color: 'pink',
    goal: '暑期课程 + 每周末一套模考；7 月 29 日考 B2 First，考完切换到 C1 材料。',
    focus: ['每天 20 分钟照常，周末做模考', '7/29 B2 First（纸笔，周四）', '考后：C1 语法与 C1 写作文体', '听力升级：Short Wave / TED'] },
  { id: 'p4', name: 'C1 冲刺', en: 'C1 sprint', from: '2027-08-30', to: '2027-11-13', color: 'indigo',
    goal: 'C1 Advanced 题型、proposal / report / review 写作、每周模考与错题本；11 月 13 日考试。',
    focus: ['C1 Use of English（Part 1–4）', 'C1 写作：essay + proposal / report / review / letter', '每周一套模考，错题本清零', '9 月底前报名 C1 Advanced'] },
  { id: 'p5', name: '收尾', en: 'Wrap-up', from: '2027-11-14', to: '2027-12-31', color: 'teal',
    goal: '等成绩、保持每天 10–20 分钟。如果需要，11–12 月还有机考场次可以补考。',
    focus: ['保持连胜', '如需补考：B2 First 11/23、12/11 纸笔场，或考点机考', '规划 2028'] },
];

/* Weeks where the daily load drops to ~10 minutes (keep the streak, nothing new). Editable in Settings. */
const LIGHT_DEFAULT = [
  { from: '2026-12-24', to: '2027-01-01', label: '圣诞 / 新年' },
  { from: '2027-01-11', to: '2027-01-24', label: 'FIB 期末（1 月）' },
  { from: '2027-06-14', to: '2027-06-27', label: 'FIB 期末（6 月）' },
];

/* Default targets — paper-based dates from Cambridge's 2027 timetable. Change them after you book. */
const EXAMS_DEFAULT = [
  { id: 'b2', name: 'B2 First', level: 'B2', date: '2027-07-29', on: true, note: '纸笔考 · 周四 · 6 月期末之后' },
  { id: 'c1', name: 'C1 Advanced', level: 'C1', date: '2027-11-13', on: true, note: '纸笔考 · 周六 · 12 月前出成绩' },
];

const MILESTONES = [
  { date: '2026-12-05', title: '水平测试', sub: '记下起点' },
  { date: '2027-03-22', title: '阶段测评', sub: '迷你模考 + 决定路线' },
  { date: '2027-05-28', title: '报名 B2 First', sub: '纸笔考通常提前 5–8 周截止，以考点为准' },
  { date: '2027-07-29', title: 'B2 First', sub: '考试日（可改）' },
  { date: '2027-09-24', title: '报名 C1 Advanced', sub: '以考点截止日为准' },
  { date: '2027-11-13', title: 'C1 Advanced', sub: '考试日（可改）' },
];

/* Grammar topic per plan week (ids in grammar.js). Weeks not listed → mixed review. */
const WEEK_GRAMMAR = {
  1: 'g01', 2: 'g02', 3: 'g03', 5: 'g04', 8: 'g05', 9: 'g06', 10: 'g07', 11: 'g08', 12: 'g09', 13: 'g10',
  14: 'g11', 15: 'g12', 17: 'g13', 18: 'g14', 19: 'g15', 20: 'g16', 21: 'g17', 22: 'g18', 23: 'g19',
  24: 'g20', 25: 'g21', 26: 'g22', 30: 'g23', 31: 'g24', 32: 'g25', 33: 'g26', 35: 'g27', 36: 'g28',
  37: 'g29', 38: 'g30', 39: 'g31', 40: 'g32', 41: 'g33', 42: 'g34',
};

const WRITING_ROTATION = {
  B2: ['essay', 'email', 'essay', 'article', 'essay', 'review', 'essay', 'report'],
  C1: ['essay', 'proposal', 'essay', 'report', 'essay', 'review', 'essay', 'letter'],
};

/* Speaking part per week: foundation alternates Part 1 / Part 2, later all four parts rotate. */
const SPEAKING_ROTATION = { early: [1, 2], full: [1, 2, 3, 4] };

/* Which podcast the Mon / Thu / Sun listening slots use in each phase (ids in listening.js). */
const PODCAST_SLOTS = {
  p0: { mon: '6me', thu: 'lec', sun: '6me' },
  p1: { mon: '6me', thu: 'lec', sun: '6me' },
  cp: { mon: '6me', thu: 'leftn', sun: 'witness' },
  p2: { mon: 'leftn', thu: '6me', sun: 'witness' },
  p3: { mon: 'shortwave', thu: 'ted', sun: 'witness' },
  p4: { mon: 'ted', thu: 'shortwave', sun: 'witness' },
  p5: { mon: 'witness', thu: 'ted', sun: '6me' },
};

/* Daily core: Words every day + two blocks that rotate by weekday (0 = Sunday). ≈ 20 min. */
const DAY_TEMPLATE = {
  1: ['words', 'listen:mon', 'kwt'],
  2: ['words', 'grammar', 'dictation'],
  3: ['words', 'reading', 'wf'],
  4: ['words', 'listen:thu', 'mcc'],
  5: ['words', 'speaking', 'oc'],
  6: ['words', 'writing', 'greview'],
  0: ['words', 'mistakes', 'listen:sun'],
};
const LIGHT_TEMPLATE = ['words', 'listen:light'];

/* Checkpoint week (27 Mar 2027) has its own schedule. */
const CHECKPOINT_TEMPLATE = {
  1: ['words', 'placement'],
  2: ['words', 'listen:mon'],
  3: ['words', 'mock'],
  4: ['words', 'listen:thu', 'kwt'],
  5: ['words', 'writing:timed'],
  6: ['words', 'speaking:mock'],
  0: ['words', 'mocklog', 'listen:sun'],
};

/* Exam formats (Cambridge English Qualifications, current format). */
const EXAM_INFO = {
  B2: {
    name: 'B2 First', scale: '140–190',
    grades: [['180–190', 'Grade A', '拿到 C1 证书'], ['173–179', 'Grade B', 'B2'], ['160–172', 'Grade C', 'B2'], ['140–159', '—', 'B1 证书']],
    papers: [
      { name: 'Reading & Use of English', time: '1 小时 15 分', detail: '7 部分 · 52 题', parts: [
        ['Part 1', '多选完形 Multiple-choice cloze', '8 题'], ['Part 2', '开放完形 Open cloze', '8 题'],
        ['Part 3', '构词 Word formation', '8 题'], ['Part 4', '句型转换 Key word transformations', '6 题'],
        ['Part 5', '阅读多选 Multiple choice', '6 题'], ['Part 6', '段落填空 Gapped text', '6 题'], ['Part 7', '多项匹配 Multiple matching', '10 题']] },
      { name: 'Writing', time: '1 小时 20 分', detail: '2 篇 · 每篇 140–190 词', parts: [
        ['Part 1', '议论文 Essay（必写）', '140–190 词'], ['Part 2', '三选一：article / email·letter / report / review', '140–190 词']] },
      { name: 'Listening', time: '约 40 分', detail: '4 部分 · 30 题', parts: [
        ['Part 1', '短对话多选', '8 题'], ['Part 2', '句子填空', '10 题'], ['Part 3', '多项匹配', '5 题'], ['Part 4', '访谈多选', '7 题']] },
      { name: 'Speaking', time: '14 分钟（两人一组）', detail: '4 部分', parts: [
        ['Part 1', '问答 Interview', '2 分钟'], ['Part 2', '图片比较 Long turn', '每人 1 分钟'],
        ['Part 3', '合作讨论 Collaborative task', '3 分钟'], ['Part 4', '延伸讨论 Discussion', '4 分钟']] },
    ],
  },
  C1: {
    name: 'C1 Advanced', scale: '160–210',
    grades: [['200–210', 'Grade A', '拿到 C2 证书'], ['193–199', 'Grade B', 'C1'], ['180–192', 'Grade C', 'C1'], ['160–179', '—', 'B2 证书']],
    papers: [
      { name: 'Reading & Use of English', time: '1 小时 30 分', detail: '8 部分 · 56 题', parts: [
        ['Part 1', '多选完形', '8 题'], ['Part 2', '开放完形', '8 题'], ['Part 3', '构词', '8 题'], ['Part 4', '句型转换', '6 题'],
        ['Part 5', '阅读多选', '6 题'], ['Part 6', '跨文本匹配 Cross-text matching', '4 题'], ['Part 7', '段落填空', '6 题'], ['Part 8', '多项匹配', '10 题']] },
      { name: 'Writing', time: '1 小时 30 分', detail: '2 篇 · 每篇 220–260 词', parts: [
        ['Part 1', '议论文 Essay（必写，基于两段材料）', '220–260 词'], ['Part 2', '三选一：letter·email / proposal / report / review', '220–260 词']] },
      { name: 'Listening', time: '约 40 分', detail: '4 部分 · 30 题', parts: [
        ['Part 1', '三段短对话多选', '6 题'], ['Part 2', '句子填空', '8 题'], ['Part 3', '访谈多选', '6 题'], ['Part 4', '双任务多项匹配', '10 题']] },
      { name: 'Speaking', time: '15 分钟（两人一组）', detail: '4 部分', parts: [
        ['Part 1', '问答', '2 分钟'], ['Part 2', '三选二图片 Long turn', '每人 1 分钟'], ['Part 3', '合作讨论', '3 分钟'], ['Part 4', '延伸讨论', '5 分钟']] },
    ],
  },
};

const ROUTES = {
  auto: { name: '先 B2 再 C1（推荐）', desc: '7 月 29 日考 B2 First 拿保底，暑假后冲 11 月的 C1 Advanced。适合测评分数在 B1+/B2 之间。' },
  c1: { name: '直接冲 C1', desc: '跳过 B2 First，第二阶段起就用 C1 材料。C1 Advanced 考 160–179 分也会发 B2 证书，一次考试两个机会。适合阶段测评已经稳定在 B2（模考 ≥ 170）。' },
  b2: { name: '稳拿 B2', desc: '只准备 B2 First，可以考 7 月或 11/23、12/11 场。适合起点在 B1 左右。' },
};

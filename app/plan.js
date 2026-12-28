/* the year: phases, exams, milestones, weekly rhythm. Dates are local (Europe/Madrid). */
export const PLAN_START = '2026-12-07';
export const PHASES = [
  { id: 'p0', name: '准备', from: '2026-12-05', to: '2026-12-06', goal: '做水平测试，熟悉 App。' },
  { id: 'p1', name: '打基础', from: '2026-12-07', to: '2027-03-21', goal: '每天听懂一点，把 B2 短语和核心语法练熟。' },
  { id: 'cp', name: '阶段测评', from: '2027-03-22', to: '2027-03-28', goal: '用一周测出真实水平，决定考试路线。' },
  { id: 'p2', name: '练考试', from: '2027-03-29', to: '2027-06-27', goal: 'B2 First 的每种题型都练到能过线。5 月底前报名。' },
  { id: 'p3', name: '暑期强化', from: '2027-06-28', to: '2027-08-29', goal: '考前两三周的周六做限时练习，7 月 29 日考 B2，考完换成 C1 材料。' },
  { id: 'p4', name: '冲 C1', from: '2027-08-30', to: '2027-11-13', goal: 'C1 题型和正式写作，考前一个月周六做模考。9 月底前报名。' },
  { id: 'p5', name: '收尾', from: '2027-11-14', to: '2027-12-31', goal: '等成绩。每天听真实的英语，再用自己的话讲出来。' },
];
/* weeks with nothing new: only reviews, episodes you know and real English */
export const LIGHT_DEFAULT = [
  { from: '2027-01-11', to: '2027-01-24', label: '期末周（1 月）' },
  { from: '2027-06-14', to: '2027-06-27', label: '期末周（6 月）' },
];
export const EXAMS_DEFAULT = [
  { id: 'b2', name: 'B2 First', level: 'B2', date: '2027-07-29', on: true },
  { id: 'c1', name: 'C1 Advanced', level: 'C1', date: '2027-11-13', on: true },
];
export const STATIONS = [
  { date: '2026-12-07', name: '出发', note: '第 1 周' },
  { date: '2027-03-22', name: '阶段测评', note: '迷你模考，选路线' },
  { date: '2027-05-28', name: '报名 B2 First', note: '截止日以考点为准', exam: 'b2' },
  { date: '2027-07-29', name: 'B2 First', note: '纸笔考', exam: 'b2', big: true },
  { date: '2027-09-24', name: '报名 C1 Advanced', note: '截止日以考点为准', exam: 'c1' },
  { date: '2027-11-13', name: 'C1 Advanced', note: '纸笔考', exam: 'c1', big: true },
];
export const ROUTES = {
  auto: { name: '先 B2，再 C1', desc: '7 月 29 日考 B2 First 拿到证书，11 月冲 C1 Advanced。推荐。' },
  c1: { name: '直接考 C1', desc: '跳过 B2 First。C1 Advanced 考 160 到 179 分也会发 B2 证书。适合模考稳定在 173 分以上。' },
  b2: { name: '只考 B2', desc: '全部时间用在 B2 First 上。适合起点在 B1 左右。' },
};
/* grammar topic per plan week; weeks without one are mixed review */
export const WEEK_GRAMMAR = { 1: 'g01', 2: 'g02', 3: 'g03', 5: 'g04', 8: 'g05', 9: 'g06', 10: 'g07', 11: 'g08', 12: 'g09', 13: 'g10', 14: 'g11', 15: 'g12', 17: 'g13', 18: 'g14', 19: 'g15', 20: 'g16', 21: 'g17', 22: 'g18', 23: 'g19', 24: 'g20', 25: 'g21', 26: 'g22', 30: 'g23', 31: 'g24', 32: 'g25', 33: 'g26', 35: 'g27', 36: 'g28', 37: 'g29', 38: 'g30', 39: 'g31', 40: 'g32', 41: 'g33', 42: 'g34' };
/* exam texts in the order they are used. A week brings one reading paper; every other week a listening paper on Friday, in between a whole
   cloze text (data/reading.json, data/listening.json and data/uoe.json hold the texts) */
export const READ = { B2: ['r01', 'rm1', 'r02', 'rg1', 'r03', 'rm2', 'r11', 'rg2', 'r04', 'rm3', 'r12', 'rg3', 'r05', 'rm4', 'r13', 'rg4', 'r06', 'rm5', 'r14', 'rg5', 'rm6', 'rg6'], C1: ['r07', 'rc1', 'rp1', 'rl1', 'r08', 'r15', 'rp2', 'rl2', 'r09', 'rc2', 'rp3', 'rl3', 'r16', 'r10'] };
export const LIS = { B2: ['lb1a', 'lb3a', 'lb2a', 'lb4a', 'lb1b', 'lb3b', 'lb2b', 'lb4b', 'lb1c', 'lb3c', 'lb2c', 'lb4c', 'lb2d'], C1: ['lc1a', 'lc2a', 'lc3a', 'lc4a', 'lc1b', 'lc2b', 'lc3b', 'lc4b'] };
export const CLOZE = { B2: ['t01', 't05', 't09', 't02', 't06', 't10', 't03', 't07', 't11', 't04', 't08', 't12'], C1: ['t13', 't16', 't19', 't14', 't17', 't20', 't15', 't18', 't21'] };
export const MOCKS = { B2: ['mb2a', 'mb2b'], C1: ['mc1a', 'mc1b'] };
/* one text a week, written in two sittings */
export const WRITING_ROTATION = { B2: ['essay', 'email', 'essay', 'article', 'essay', 'review', 'essay', 'report'], C1: ['essay', 'proposal', 'essay', 'report', 'essay', 'review', 'essay', 'letter'] };
export const GENRES = { essay: '议论文', email: '邮件', article: '文章', review: '评论', report: '报告', proposal: '提案', letter: '正式信' };
/* exam papers with marks per part, used for the exam guide and the skill bars */
export const EXAM_INFO = {
  B2: { name: 'B2 First', pass: 160, grades: [['180 到 190', '发 C1 证书'], ['160 到 179', '通过，发 B2 证书'], ['140 到 159', '发 B1 证书']],
    papers: [
      ['Reading and Use of English', '1 小时 15 分钟', [['Part 1', '多选完形', '8 题'], ['Part 2', '开放完形', '8 题'], ['Part 3', '构词', '8 题'], ['Part 4', '句型转换', '6 题'], ['Part 5', '长文选择', '6 题'], ['Part 6', '段落句子还原', '6 题'], ['Part 7', '多项匹配', '10 题']]],
      ['Writing', '1 小时 20 分钟', [['Part 1', 'Essay，必写', '140 到 190 词'], ['Part 2', '三选一：article、email、report、review', '140 到 190 词']]],
      ['Listening', '约 40 分钟', [['Part 1', '八段短录音选择', '8 题'], ['Part 2', '讲座填空', '10 题'], ['Part 3', '五人匹配', '5 题'], ['Part 4', '访谈选择', '7 题']]],
      ['Speaking', '14 分钟，两人一组', [['Part 1', '个人问答', '2 分钟'], ['Part 2', '比较两张图片', '每人 1 分钟'], ['Part 3', '一起讨论', '3 分钟'], ['Part 4', '延伸讨论', '4 分钟']]],
    ] },
  C1: { name: 'C1 Advanced', pass: 180, grades: [['200 到 210', '发 C2 证书'], ['180 到 199', '通过，发 C1 证书'], ['160 到 179', '发 B2 证书']],
    papers: [
      ['Reading and Use of English', '1 小时 30 分钟', [['Part 1', '多选完形', '8 题'], ['Part 2', '开放完形', '8 题'], ['Part 3', '构词', '8 题'], ['Part 4', '句型转换', '6 题'], ['Part 5', '长文选择', '6 题'], ['Part 6', '四篇观点对照', '4 题'], ['Part 7', '段落还原', '6 题'], ['Part 8', '多项匹配', '10 题']]],
      ['Writing', '1 小时 30 分钟', [['Part 1', 'Essay，必写，根据两段材料', '220 到 260 词'], ['Part 2', '三选一：letter、proposal、report、review', '220 到 260 词']]],
      ['Listening', '约 40 分钟', [['Part 1', '三段短对话选择', '6 题'], ['Part 2', '讲座填空', '8 题'], ['Part 3', '访谈选择', '6 题'], ['Part 4', '五人双重匹配', '10 题']]],
      ['Speaking', '15 分钟，两人一组', [['Part 1', '个人问答', '2 分钟'], ['Part 2', '三选二比较图片', '每人 1 分钟'], ['Part 3', '一起讨论', '4 分钟'], ['Part 4', '延伸讨论', '5 分钟']]],
    ] },
};

/* calendar days as 'yyyy-mm-dd', always in local time */
import { pad } from './util.js';
export const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dkey(d); };
export const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
export const weekday = s => parseD(s).getDay();                       // 0 = Sunday
export const monday = s => addDays(s, -((weekday(s) + 6) % 7));
export const WD = ['日', '一', '二', '三', '四', '五', '六'];
export const md = s => { const d = parseD(s); return `${d.getMonth() + 1}月${d.getDate()}日`; };
export const ymd = s => { const d = parseD(s); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
const debug = typeof location !== 'undefined' ? (/[?&]today=(\d{4}-\d{2}-\d{2})/.exec(location.search) || [])[1] : null;   // ?today=2027-03-24 previews a day
let fixed = debug || null;
export const today = () => fixed || dkey();
export const setToday = d => { fixed = d; };                          // tests

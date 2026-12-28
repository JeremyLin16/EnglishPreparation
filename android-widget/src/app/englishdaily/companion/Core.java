package app.englishdaily.companion;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/**
 * Pure logic (no Android APIs except org.json): dates, the synced payload, what the widget shows, reminder texts.
 * Kept free of Context so it can be unit-tested on a plain JVM.
 */
final class Core {
    private Core() {}

    static final String DEFAULT_URL = "https://jeremylin16.github.io/EnglishPreparation/";
    static final String DEFAULT_TIME = "20:30";

    /* ---------------- dates as yyyy-mm-dd (local calendar days, DST-safe arithmetic) ---------------- */

    static String today() { return key(Calendar.getInstance()); }

    static String key(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static boolean isDate(String k) { return k != null && k.matches("\\d{4}-\\d{2}-\\d{2}"); }

    /** Days since 1970-01-01 for a civil date (proleptic Gregorian). */
    static long epochDay(String k) {
        long y = Long.parseLong(k.substring(0, 4));
        long m = Long.parseLong(k.substring(5, 7));
        long d = Long.parseLong(k.substring(8, 10));
        y -= m <= 2 ? 1 : 0;
        long era = (y >= 0 ? y : y - 399) / 400;
        long yoe = y - era * 400;
        long doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
        long doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
        return era * 146097 + doe - 719468;
    }

    static String fromEpochDay(long z) {
        z += 719468;
        long era = (z >= 0 ? z : z - 146096) / 146097;
        long doe = z - era * 146097;
        long yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        long y = yoe + era * 400;
        long doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        long mp = (5 * doy + 2) / 153;
        long d = doy - (153 * mp + 2) / 5 + 1;
        long m = mp + (mp < 10 ? 3 : -9);
        y += m <= 2 ? 1 : 0;
        return String.format(Locale.US, "%04d-%02d-%02d", y, m, d);
    }

    static int diffDays(String from, String to) { return (int) (epochDay(to) - epochDay(from)); }

    static String addDays(String k, int n) { return fromEpochDay(epochDay(k) + n); }

    /** "20:30" -> {20, 30}; falls back to the default reminder time. */
    static int[] hm(String t) {
        try {
            String[] p = t.trim().split(":");
            int h = Integer.parseInt(p[0]), m = Integer.parseInt(p[1]);
            if (h >= 0 && h < 24 && m >= 0 && m < 60) return new int[]{h, m};
        } catch (RuntimeException ignored) { /* fall through */ }
        return new int[]{20, 30};
    }

    /** Next wall-clock time h:m strictly after now (millis). */
    static long nextAt(int h, int m, long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, h);
        c.set(Calendar.MINUTE, m);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= now) c.add(Calendar.DAY_OF_MONTH, 1);
        return c.getTimeInMillis();
    }

    /** Second, Duolingo-style nudge: 2 hours after the main reminder, no later than 23:30. Null if there is no room. */
    static int[] lateAt(int h, int m) {
        int main = h * 60 + m, late = Math.min(main + 120, 23 * 60 + 30);
        if (late - main < 30) return null;
        return new int[]{late / 60, late % 60};
    }

    static String[] lateReminder(View v, int minutesToMidnight) {
        int h = Math.max(1, Math.round(minutesToMidnight / 60f));
        return new String[]{"连续 " + v.streak + " 天，今天还差一步", "离午夜还有约 " + h + " 小时。只复习 5 分钟，也算走完今天。"};
    }

    /* ---------------- payload sent by the web app ---------------- */

    /**
     * Compact JSON from the web app (see app/remind.js there):
     * {v, u: app url, sd: last day counted in the streak (today if done) or null, s: streak, fz: freezes, b: best,
     *  hd: a day whose first part is done and whose second part is still open: it counts, but something is left,
     *  r: {on, t: "20:30"}, ex: [{n, d}], days: {"yyyy-mm-dd": {t: ["复习","听第 3 集",...], m: 30, l: 1 if only what is left}}, ask: 1 on manual connect}
     */
    static final class Payload {
        String url = DEFAULT_URL;
        String streakDate, halfDate;
        int streak, freezes, best;
        boolean remindOn = true;
        String remindTime = DEFAULT_TIME;
        final List<String[]> exams = new ArrayList<String[]>();
        JSONObject days = new JSONObject();
        boolean ask;

        static Payload parse(String json) throws JSONException {
            JSONObject o = new JSONObject(json);
            Payload p = new Payload();
            String u = o.optString("u", "");
            if (u.startsWith("https://")) p.url = u.endsWith("/") ? u : u + "/";
            String sd = o.isNull("sd") ? null : o.optString("sd", null);
            p.streakDate = isDate(sd) ? sd : null;
            String hd = o.isNull("hd") ? null : o.optString("hd", null);
            p.halfDate = isDate(hd) ? hd : null;
            p.streak = Math.max(0, o.optInt("s", 0));
            p.freezes = Math.max(0, o.optInt("fz", 0));
            p.best = Math.max(0, o.optInt("b", 0));
            JSONObject r = o.optJSONObject("r");
            if (r != null) {
                p.remindOn = r.optBoolean("on", true);
                int[] t = hm(r.optString("t", DEFAULT_TIME));
                p.remindTime = String.format(Locale.US, "%02d:%02d", t[0], t[1]);
            }
            JSONArray ex = o.optJSONArray("ex");
            if (ex != null) for (int i = 0; i < ex.length(); i++) {
                JSONObject e = ex.optJSONObject(i);
                if (e != null && isDate(e.optString("d")) && e.optString("n").length() > 0) p.exams.add(new String[]{e.optString("n"), e.optString("d")});
            }
            JSONObject days = o.optJSONObject("days");
            if (days != null) p.days = days;
            p.ask = o.optInt("ask", 0) == 1;
            return p;
        }
    }

    /* ---------------- what the widget / app / notification show ---------------- */

    static final class View {
        boolean linked;
        boolean done;          // today's line is finished
        boolean half;          // the part on the way is done, the part at a table is not: the day already counts
        boolean left;          // some stops are done, the list holds the others
        boolean examDay;       // the exam is today
        int streak;            // streak as it stands today
        boolean atRisk;        // streak > 0 and today does not count yet
        final List<String> stops = new ArrayList<String>();   // today's stops, empty if unknown
        int mins;
        String examName;
        int examDays = -1;
        String lead;           // "今天 5 站，30 分钟"
        String sub;            // "已连续 12 天，离 B2 First 还有 218 天"
        String leadShort;      // the same for the 2x2 widget: "今天 5 站"
        String subShort;       // "30 分钟"
        String streakLine;     // "已连续 12 天", or null
        String examShort;      // "离 B2 还有 218 天", or null

        String stopNames() { StringBuilder b = new StringBuilder(); for (String x : stops) b.append(b.length() > 0 ? "、" : "").append(x); return b.toString(); }
    }

    /** Under a station there is room for about five characters. */
    static String shortName(String s) { return s.replaceAll("^(跟读|重听)第 \\d+ 集$", "$1"); }

    /** Streak today, using the same rules as the web app (missed days are covered by freezes one by one). */
    static int[] streakNow(Payload p, String today, String manualDone) {
        boolean manual = today.equals(manualDone);
        String last = p == null ? null : p.streakDate;
        int streak = p == null ? 0 : p.streak;
        if (p != null && p.halfDate != null && diffDays(p.halfDate, today) > 0) { last = p.halfDate; streak++; }   // that day is over, and it counts
        if (last == null) return new int[]{manual ? 1 : 0, manual ? 1 : 0};
        int gap = diffDays(last, today);
        if (gap <= 0) return new int[]{streak, 1};
        boolean alive = gap - 1 <= p.freezes;   // gap-1 days missed between the streak date and today
        int base = alive ? streak : 0;
        if (manual) return new int[]{base + 1, 1};
        return new int[]{base, 0};
    }

    static View view(Payload p, String today, String manualDone) {
        View v = new View();
        v.linked = p != null;
        int[] s = streakNow(p, today, manualDone);
        v.streak = s[0];
        v.done = s[1] == 1;
        v.half = p != null && !v.done && today.equals(p.halfDate);
        v.atRisk = !v.done && !v.half && v.streak > 0;
        if (p != null) {
            JSONObject d = p.days.optJSONObject(today);
            if (d != null) {
                JSONArray t = d.optJSONArray("t");
                if (t != null) for (int i = 0; i < t.length(); i++) if (t.optString(i).length() > 0) v.stops.add(t.optString(i));
                v.mins = Math.max(0, d.optInt("m", 0));
                v.left = !v.done && d.optInt("l", 0) == 1;
            }
            for (String[] e : p.exams) {
                int n = diffDays(today, e[1]);
                if (n >= 0 && (v.examName == null || n < v.examDays)) { v.examName = e[0]; v.examDays = n; }
            }
        }
        words(v);
        return v;
    }

    /** The sentences, in the wording of the web app's Today screen. */
    private static void words(View v) {
        int n = v.stops.size();
        v.examDay = v.examDays == 0;
        String exam = v.examName == null || v.examDay ? null : "离 " + v.examName + " 还有 " + v.examDays + " 天";
        v.streakLine = v.streak > 0 ? "已连续 " + v.streak + " 天" : null;
        v.sub = v.streakLine == null ? (exam != null ? exam : "走完这条线，就是第 1 天") : exam != null ? v.streakLine + "，" + exam : v.streakLine;
        if (v.examName != null) v.examShort = v.examDay ? "今天考试" : "离 " + (v.examName.contains("C1") ? "C1" : v.examName.contains("B2") ? "B2" : v.examName) + " 还有 " + v.examDays + " 天";
        if (!v.linked && !v.done) {
            v.lead = v.leadShort = "还没连接";
            v.sub = "打开 English Daily，在设置里连接桌面小组件";
            v.subShort = "点这里打开 English Daily";
        } else if (v.examDay && !v.done) {
            v.lead = "今天考 " + v.examName;
            v.leadShort = "今天考试";
            v.sub = v.subShort = "带好证件，提前 30 分钟到。";
        } else if (v.done) {
            v.lead = v.leadShort = "今天到站了";
            v.subShort = "明天见";
        } else if (n > 0) {
            v.leadShort = (v.left ? "还有 " : "今天 ") + n + " 站";
            v.subShort = v.mins > 0 ? v.mins + " 分钟" : v.stopNames();
            v.lead = v.leadShort + (v.mins > 0 ? "，" + v.mins + " 分钟" : "");
        } else {                                   // more than two weeks without opening the web app
            v.lead = v.leadShort = "今天还没学";
            v.subShort = "大约 30 分钟";
        }
    }

    /** Duolingo-style reminder text; picks a variant per day so it does not repeat word for word. */
    static String[] reminder(View v, String today) {
        int pick = (int) (epochDay(today) % 3);
        String about = v.mins > 0 ? "，约 " + v.mins + " 分钟" : "";
        if (v.half && !v.stops.isEmpty()) return new String[]{v.mins > 0 ? "今天还剩 " + v.mins + " 分钟" : "今天还剩一段", "还有" + v.stopNames() + "。没空的话，路上那段已经算一天了。"};
        if (v.left && !v.stops.isEmpty()) return new String[]{"今天的线路走到一半了", "还有 " + v.stops.size() + " 站：" + v.stopNames() + about + "。"};
        String line = v.stops.isEmpty() || v.examDay ? "只复习 5 分钟也算一天，现在开始来得及。" : "今天 " + v.stops.size() + " 站：" + v.stopNames() + about + "。";
        if (v.examName != null && v.examDays > 0 && v.examDays <= 60 && pick == 0) return new String[]{"离 " + v.examName + " 还有 " + v.examDays + " 天", line};
        if (v.streak > 0) return pick == 1 ? new String[]{"已经连续 " + v.streak + " 天了", "今天还没学。不想看屏幕的话，只用耳朵听也算。"} : new String[]{"连续 " + v.streak + " 天了，今天还没学", line};
        return pick == 1 ? new String[]{"有短语该复习了", "隔得越久，忘得越多。只复习 5 分钟，也算走完今天。"} : new String[]{"今天还没学英语", line};
    }
}

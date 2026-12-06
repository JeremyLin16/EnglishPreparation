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
        return new String[]{"⏰ " + v.streak + " 天连胜快断了", "今天还没打卡，离午夜还有约 " + h + " 小时。现在做完今天的任务就能保住连胜。"};
    }

    /* ---------------- payload sent by the web app ---------------- */

    /**
     * Compact JSON from the web app (see js/widget.js there):
     * {v, u: app url, sd: last day counted in the streak (today if done) or null, s: streak, fz: freezes, b: best,
     *  r: {on, t: "20:30"}, ex: [{n, d}], days: {"yyyy-mm-dd": {t: ["单词","听力",...], m: 17}}, ask: 1 on manual connect}
     */
    static final class Payload {
        String url = DEFAULT_URL;
        String streakDate;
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
        boolean done;          // today's core tasks are done
        int streak;            // streak as it stands today
        boolean atRisk;        // streak > 0 and not done yet today
        String tasks;          // "单词 · 听力 · 句型转换 · 约 17 分钟", or null if unknown
        String examLine;       // "B2 First · 234 天" / "今天考 B2 First，加油！" / null
        String examShort;      // "B2 · 234 天" / null
        int examDays = -1;
        String examName;
    }

    /** Streak today, using the same rules as the web app (missed days are covered by freezes one by one). */
    static int[] streakNow(Payload p, String today, String manualDone) {
        boolean manual = today.equals(manualDone);
        if (p == null || p.streakDate == null) return new int[]{manual ? 1 : 0, manual ? 1 : 0};
        int gap = diffDays(p.streakDate, today);
        if (gap <= 0) return new int[]{p.streak, 1};
        boolean alive = gap - 1 <= p.freezes;   // gap-1 days missed between the streak date and today
        int base = alive ? p.streak : 0;
        if (manual) return new int[]{base + 1, 1};
        return new int[]{base, 0};
    }

    static View view(Payload p, String today, String manualDone) {
        View v = new View();
        v.linked = p != null;
        int[] s = streakNow(p, today, manualDone);
        v.streak = s[0];
        v.done = s[1] == 1;
        v.atRisk = !v.done && v.streak > 0;
        if (p != null) {
            JSONObject d = p.days.optJSONObject(today);
            if (d != null) {
                JSONArray t = d.optJSONArray("t");
                StringBuilder b = new StringBuilder();
                if (t != null) for (int i = 0; i < t.length(); i++) {
                    if (b.length() > 0) b.append(" · ");
                    b.append(t.optString(i));
                }
                int m = d.optInt("m", 0);
                if (m > 0) b.append(b.length() > 0 ? " · " : "").append("约 ").append(m).append(" 分钟");
                if (b.length() > 0) v.tasks = b.toString();
            }
            String[] next = null;
            for (String[] e : p.exams) {
                if (diffDays(today, e[1]) >= 0 && (next == null || e[1].compareTo(next[1]) < 0)) next = e;
            }
            if (next != null) {
                v.examName = next[0];
                v.examDays = diffDays(today, next[1]);
                v.examLine = v.examDays == 0 ? "今天考 " + next[0] + "，加油！" : next[0] + " · " + v.examDays + " 天";
                String shortName = next[0].contains("C1") ? "C1" : next[0].contains("B2") ? "B2" : next[0];
                v.examShort = v.examDays == 0 ? "今天考试！" : shortName + " · " + v.examDays + " 天";
            }
        }
        return v;
    }

    /** Duolingo-style reminder text; picks a variant per day so it does not repeat word for word. */
    static String[] reminder(View v, String today) {
        int pick = (int) (epochDay(today) % 3);
        String tasks = v.tasks != null ? v.tasks : null;
        if (v.examName != null && v.examDays > 0 && v.examDays <= 60 && pick == 0) {
            return new String[]{"离 " + v.examName + " 还有 " + v.examDays + " 天", "今天的任务还没完成，20 分钟就够。"};
        }
        if (v.streak > 0) {
            if (pick == 1) return new String[]{"别让 " + v.streak + " 天的连胜断掉", "今天还没打卡。先听一集播客？"};
            return new String[]{"🔥 " + v.streak + " 天连胜，今天还没打卡", "今天的 20 分钟还没做" + (tasks != null ? "：" + tasks : "") + "。现在开始？"};
        }
        if (pick == 1) return new String[]{"单词们在等你 👀", "今天有词要复习，再不复习就要忘了。"};
        return new String[]{"今天的 20 分钟英语", (tasks != null ? tasks + "。" : "") + "通勤路上就能做完。"};
    }
}

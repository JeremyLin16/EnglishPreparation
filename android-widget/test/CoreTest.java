package app.englishdaily.companion;

import java.util.Calendar;

/**
 * Plain-JVM tests for Core (run with the android-all jar on the classpath for org.json):
 *   javac -cp $ANDROID_ALL -d /tmp/t ../src/app/englishdaily/companion/Core.java CoreTest.java && java -cp /tmp/t:$ANDROID_ALL app.englishdaily.companion.CoreTest
 */
public final class CoreTest {
    private static int run, failed;

    private static void eq(String name, Object want, Object got) {
        run++;
        if (want == null ? got != null : !want.equals(got)) {
            failed++;
            System.out.println("FAIL " + name + ": want <" + want + "> got <" + got + ">");
        }
    }

    private static void ok(String name, boolean cond) { eq(name, true, cond); }

    private static Core.Payload payload(String json) {
        try { return Core.Payload.parse(json); } catch (Exception e) { throw new RuntimeException(e); }
    }

    public static void main(String[] args) {
        dates();
        streaks();
        views();
        reminders();
        parsing();
        times();
        late();
        System.out.println(failed == 0 ? "ALL " + run + " CHECKS PASSED" : failed + " OF " + run + " CHECKS FAILED");
        if (failed > 0) System.exit(1);
    }

    static void dates() {
        eq("epoch 1970", 0L, Core.epochDay("1970-01-01"));
        eq("leap day", "2028-02-29", Core.addDays("2028-02-28", 1));
        eq("not leap", "2027-03-01", Core.addDays("2027-02-28", 1));
        eq("year end", 1, Core.diffDays("2026-12-31", "2027-01-01"));
        eq("dst spring (Europe)", 1, Core.diffDays("2027-03-27", "2027-03-28"));
        eq("dst autumn (Europe)", 1, Core.diffDays("2027-10-30", "2027-10-31"));
        eq("to B2 exam", 234, Core.diffDays("2026-12-07", "2027-07-29"));
        boolean round = true;
        for (long z = Core.epochDay("2024-01-01"); z < Core.epochDay("2032-12-31"); z++) round &= Core.epochDay(Core.fromEpochDay(z)) == z;
        ok("round trip 2024-2032", round);
        Calendar c = Calendar.getInstance();
        c.set(2027, Calendar.JANUARY, 5);
        eq("key()", "2027-01-05", Core.key(c));
    }

    static void streaks() {
        String t = "2027-01-10";
        int[] s = Core.streakNow(null, t, null);
        eq("unlinked streak", 0, s[0]); eq("unlinked done", 0, s[1]);
        s = Core.streakNow(null, t, t);
        eq("unlinked manual", 1, s[0]); eq("unlinked manual done", 1, s[1]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-10\",\"s\":5}"), t, null);
        eq("done today streak", 5, s[0]); eq("done today flag", 1, s[1]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-09\",\"s\":5}"), t, null);
        eq("yesterday keeps streak", 5, s[0]); eq("yesterday not done", 0, s[1]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-08\",\"s\":5,\"fz\":0}"), t, null);
        eq("missed 1 no freeze", 0, s[0]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-08\",\"s\":5,\"fz\":1}"), t, null);
        eq("missed 1 one freeze", 5, s[0]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-07\",\"s\":5,\"fz\":1}"), t, null);
        eq("missed 2 one freeze", 0, s[0]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-07\",\"s\":5,\"fz\":2}"), t, null);
        eq("missed 2 two freezes", 5, s[0]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-09\",\"s\":5}"), t, t);
        eq("manual after yesterday", 6, s[0]); eq("manual done", 1, s[1]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-01\",\"s\":5}"), t, t);
        eq("manual after broken streak", 1, s[0]);
        s = Core.streakNow(payload("{\"sd\":\"2027-01-11\",\"s\":5}"), t, null);
        eq("clock moved back", 5, s[0]);
    }

    static void views() {
        String json = "{\"u\":\"https://x.github.io/EnglishPreparation/\",\"sd\":\"2026-12-06\",\"s\":2,\"fz\":0,"
                + "\"ex\":[{\"n\":\"C1 Advanced\",\"d\":\"2027-11-13\"},{\"n\":\"B2 First\",\"d\":\"2027-07-29\"}],"
                + "\"days\":{\"2026-12-07\":{\"t\":[\"复习\",\"听第 3 集\",\"精听\"],\"m\":17}}}";
        Core.Payload p = payload(json);
        Core.View v = Core.view(p, "2026-12-07", null);
        ok("linked", v.linked);
        eq("streak", 2, v.streak);
        ok("at risk", v.atRisk);
        ok("not done", !v.done);
        eq("stops", "复习、听第 3 集、精听", v.stopNames());
        eq("lead", "今天 3 站，17 分钟", v.lead);
        eq("lead, 2x2", "今天 3 站", v.leadShort); eq("sub, 2x2", "17 分钟", v.subShort);
        eq("sub names the nearer exam", "已连续 2 天，离 B2 First 还有 234 天", v.sub);
        eq("exam short", "离 B2 还有 234 天", v.examShort);
        v = Core.view(p, "2026-12-07", "2026-12-07");
        eq("done", "今天到站了", v.lead); eq("done counts today", "已连续 3 天", v.streakLine);
        v = Core.view(p, "2026-12-08", null);
        ok("no schedule for the day", v.stops.isEmpty());
        eq("lead without a schedule", "今天的 20 分钟", v.lead); eq("no streak", null, v.streakLine); eq("sub without a streak", "离 B2 First 还有 233 天", v.sub);
        eq("streak broken after a missed day", 0, v.streak);
        v = Core.view(p, "2027-07-29", null);
        eq("exam day", "今天考 B2 First", v.lead); ok("exam day flag", v.examDay);
        v = Core.view(p, "2027-08-01", null);
        eq("after B2 shows C1", "离 C1 Advanced 还有 104 天", v.sub);
        eq("C1 short", "离 C1 还有 104 天", v.examShort);
        v = Core.view(p, "2027-12-01", null);
        eq("no exams left", null, v.examShort); eq("sub without exam", "走完这条线，就是第 1 天", v.sub);
        v = Core.view(null, "2026-12-07", null);
        ok("unlinked view", !v.linked && v.stops.isEmpty() && v.examShort == null); eq("unlinked lead", "还没连接", v.lead);
        eq("short name", "跟读", Core.shortName("跟读第 12 集")); eq("short name keeps the rest", "听第 12 集", Core.shortName("听第 12 集"));
    }

    static void reminders() {
        Core.Payload p = payload("{\"sd\":\"2026-12-06\",\"s\":4,\"ex\":[{\"n\":\"B2 First\",\"d\":\"2027-07-29\"}],\"days\":{\"2026-12-07\":{\"t\":[\"复习\",\"精听\"],\"m\":13}}}");
        boolean allNonEmpty = true, streakMentioned = false;
        for (int i = 0; i < 6; i++) {
            String day = Core.addDays("2026-12-07", i);
            Core.View v = Core.view(p, day, null);
            String[] r = Core.reminder(v, day);
            allNonEmpty &= r[0].length() > 0 && r[1].length() > 0;
            if (v.streak > 0 && (r[0].contains("连续 4 天"))) streakMentioned = true;
        }
        ok("reminder texts non-empty", allNonEmpty);
        ok("streak reminder used", streakMentioned);
        Core.Payload near = payload("{\"sd\":\"2027-07-01\",\"s\":1,\"ex\":[{\"n\":\"B2 First\",\"d\":\"2027-07-29\"}]}");
        String nearDay = null;
        for (int i = 0; i < 3 && nearDay == null; i++) { String d = Core.addDays("2027-07-01", i); if (Core.epochDay(d) % 3 == 0) nearDay = d; }
        String[] r = Core.reminder(Core.view(near, nearDay, null), nearDay);
        ok("exam countdown reminder", r[0].startsWith("离 B2 First 还有"));
    }

    static void parsing() {
        Core.Payload p = payload("{}");
        eq("default url", Core.DEFAULT_URL, p.url);
        ok("default remind on", p.remindOn);
        eq("default time", "20:30", p.remindTime);
        p = payload("{\"u\":\"https://a.github.io/App\",\"r\":{\"on\":false,\"t\":\"8:05\"},\"sd\":\"bad\",\"ask\":1}");
        eq("url gets trailing slash", "https://a.github.io/App/", p.url);
        ok("remind off", !p.remindOn);
        eq("time normalised", "08:05", p.remindTime);
        eq("bad date ignored", null, p.streakDate);
        ok("ask flag", p.ask);
        p = payload("{\"u\":\"http://evil.example/\",\"r\":{\"t\":\"99:99\"},\"sd\":null}");
        eq("non-https url ignored", Core.DEFAULT_URL, p.url);
        eq("bad time falls back", "20:30", p.remindTime);
        boolean threw = false;
        try { Core.Payload.parse("{bad"); } catch (Exception e) { threw = true; }
        ok("bad json throws", threw);
    }

    static void late() {
        eq("late after 20:30", "22:30", fmt(Core.lateAt(20, 30)));
        eq("late capped", "23:30", fmt(Core.lateAt(22, 0)));
        eq("late too close", null, fmt(Core.lateAt(23, 10)));
        eq("late morning", "10:00", fmt(Core.lateAt(8, 0)));
        Core.View v = Core.view(payload("{\"sd\":\"2027-01-09\",\"s\":6}"), "2027-01-10", null);
        String[] t = Core.lateReminder(v, 90);
        eq("late title", "连续 6 天，今天还差一步", t[0]);
        ok("late body hours", t[1].contains("约 2 小时"));
    }

    private static String fmt(int[] hm) { return hm == null ? null : String.format("%02d:%02d", hm[0], hm[1]); }

    static void times() {
        Calendar c = Calendar.getInstance();
        c.set(2027, Calendar.MARCH, 10, 20, 29, 0);
        c.set(Calendar.MILLISECOND, 0);
        long now = c.getTimeInMillis();
        eq("later today", 60_000L, Core.nextAt(20, 30, now) - now);
        c.set(Calendar.MINUTE, 30);
        now = c.getTimeInMillis();
        long next = Core.nextAt(20, 30, now);
        Calendar n = Calendar.getInstance();
        n.setTimeInMillis(next);
        eq("exactly now -> tomorrow", 11, n.get(Calendar.DAY_OF_MONTH));
        eq("hm parse", 7, Core.hm("07:45")[0]);
    }
}

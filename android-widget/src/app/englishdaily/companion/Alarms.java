package app.englishdaily.companion;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Daily reminder at the user's time, a 1-hour snooze, and a just-after-midnight widget refresh. */
final class Alarms {
    private Alarms() {}

    static void scheduleAll(Context c) {
        scheduleReminder(c);
        scheduleMidnight(c);
    }

    static void scheduleReminder(Context c) {
        PendingIntent pi = AlarmReceiver.pending(c, AlarmReceiver.ACTION_REMIND, 0);
        PendingIntent late = AlarmReceiver.pending(c, AlarmReceiver.ACTION_LATE, 0);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (!Store.remindOn(c)) { am.cancel(pi); am.cancel(late); return; }
        int[] t = Core.hm(Store.remindTime(c));
        long now = System.currentTimeMillis();
        set(c, Core.nextAt(t[0], t[1], now), pi, true);
        int[] l = Core.lateAt(t[0], t[1]);
        if (l != null) set(c, Core.nextAt(l[0], l[1], now), late, true); else am.cancel(late);
    }

    /** One more reminder later today only: a snooze that would land after midnight is dropped when it fires. */
    static void snooze(Context c, int minutes) {
        Intent extra = new Intent().putExtra("day", Core.today());
        set(c, System.currentTimeMillis() + minutes * 60_000L, AlarmReceiver.pending(c, AlarmReceiver.ACTION_REMIND, 1, extra), true);
    }

    /** Exact, so the widget flips to「今天还没学」right after midnight instead of whenever Doze lets it. */
    static void scheduleMidnight(Context c) {
        long at = Core.nextAt(0, 0, System.currentTimeMillis()) + 5_000L;
        set(c, at, AlarmReceiver.pending(c, AlarmReceiver.ACTION_MIDNIGHT, 0), true);
    }

    static boolean canExact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    private static void set(Context c, long at, PendingIntent pi, boolean exact) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        try {
            if (exact && canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }
}

package app.englishdaily.companion;

import android.content.Context;
import android.content.SharedPreferences;

/** The last state synced from the web app, plus a manual "done today" mark from the notification. */
final class Store {
    private Store() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("english_daily", Context.MODE_PRIVATE); }

    static Core.Payload payload(Context c) {
        String json = prefs(c).getString("payload", null);
        if (json == null) return null;
        try { return Core.Payload.parse(json); } catch (Exception e) { return null; }
    }

    static void save(Context c, String json) {
        prefs(c).edit().putString("payload", json).putLong("syncedAt", System.currentTimeMillis()).remove("manualDone").apply();
    }

    static long syncedAt(Context c) { return prefs(c).getLong("syncedAt", 0); }

    static String manualDone(Context c) { return prefs(c).getString("manualDone", null); }

    static void setManualDone(Context c, String day) { prefs(c).edit().putString("manualDone", day).apply(); }

    static Core.View view(Context c) { return Core.view(payload(c), Core.today(), manualDone(c)); }

    static boolean remindOn(Context c) { Core.Payload p = payload(c); return p == null || p.remindOn; }

    static String remindTime(Context c) { Core.Payload p = payload(c); return p == null ? Core.DEFAULT_TIME : p.remindTime; }
}

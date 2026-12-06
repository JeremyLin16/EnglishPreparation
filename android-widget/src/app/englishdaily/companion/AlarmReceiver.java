package app.englishdaily.companion;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Handles the reminder alarm, the midnight refresh, and the two notification buttons. */
public class AlarmReceiver extends BroadcastReceiver {
    static final String ACTION_REMIND = "app.englishdaily.companion.REMIND";
    static final String ACTION_MIDNIGHT = "app.englishdaily.companion.MIDNIGHT";
    static final String ACTION_DONE = "app.englishdaily.companion.DONE";
    static final String ACTION_SNOOZE = "app.englishdaily.companion.SNOOZE";

    static final String ACTION_LATE = "app.englishdaily.companion.LATE";

    static PendingIntent pending(Context c, String action, int variant) { return pending(c, action, variant, null); }

    static PendingIntent pending(Context c, String action, int variant, Intent extras) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(action).putExtra("variant", variant);
        if (extras != null && extras.getExtras() != null) i.putExtras(extras.getExtras());
        int code = action.hashCode() * 31 + variant;
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent.getAction();
        if (a == null) return;
        switch (a) {
            case ACTION_REMIND: {
                boolean snoozed = intent.getIntExtra("variant", 0) == 1;
                Core.View v = Store.view(c);
                boolean sameDay = !snoozed || Core.today().equals(intent.getStringExtra("day"));
                if (!v.done && Store.remindOn(c) && sameDay) Notify.showReminder(c, v);
                if (!snoozed) Alarms.scheduleReminder(c);   // the daily one re-arms itself
                WidgetProvider.refreshAll(c);
                break;
            }
            case ACTION_LATE: {
                Core.View v = Store.view(c);
                if (v.atRisk && Store.remindOn(c)) {
                    java.util.Calendar now = java.util.Calendar.getInstance();
                    int left = 24 * 60 - (now.get(java.util.Calendar.HOUR_OF_DAY) * 60 + now.get(java.util.Calendar.MINUTE));
                    String[] t = Core.lateReminder(v, left);
                    Notify.show(c, t[0], t[1]);
                }
                Alarms.scheduleReminder(c);
                break;
            }
            case ACTION_MIDNIGHT:
                Notify.cancel(c);              // yesterday's reminder is stale now
                WidgetProvider.refreshAll(c);
                Alarms.scheduleAll(c);
                break;
            case ACTION_DONE:
                Store.setManualDone(c, Core.today());
                Notify.cancel(c);
                WidgetProvider.refreshAll(c);
                break;
            case ACTION_SNOOZE:
                Notify.cancel(c);
                Alarms.snooze(c, 60);
                break;
            default:
                break;
        }
    }
}

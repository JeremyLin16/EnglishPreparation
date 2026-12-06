package app.englishdaily.companion;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Re-arms alarms after a reboot, an app update, a clock or time-zone change. */
public class SystemReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Alarms.scheduleAll(c);
        WidgetProvider.refreshAll(c);
    }
}

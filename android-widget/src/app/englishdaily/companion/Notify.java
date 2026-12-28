package app.englishdaily.companion;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.os.Build;

/** The daily notification for a line that is not finished yet. */
final class Notify {
    private Notify() {}

    static final String CHANNEL = "daily";
    static final int ID = 1001;

    static void ensureChannel(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "每日学习提醒", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("当天没学完英语时提醒你");
        nm.createNotificationChannel(ch);
    }

    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        return c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static void cancel(Context c) { c.getSystemService(NotificationManager.class).cancel(ID); }

    /** Shows the reminder for today. Returns false if notifications are blocked. */
    static boolean showReminder(Context c, Core.View v) {
        String[] text = Core.reminder(v, Core.today());
        return show(c, text[0], text[1]);
    }

    static boolean show(Context c, String title, String body) {
        if (!allowed(c)) return false;
        ensureChannel(c);
        Icon icon = Icon.createWithResource(c, R.drawable.ic_stat);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(c.getColor(R.color.line))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setCategory(Notification.CATEGORY_REMINDER)
                .setContentIntent(LaunchActivity.pending(c, "today"))
                .addAction(new Notification.Action.Builder(icon, "今天已经学过", AlarmReceiver.pending(c, AlarmReceiver.ACTION_DONE, 0)).build())
                .addAction(new Notification.Action.Builder(icon, "1 小时后提醒", AlarmReceiver.pending(c, AlarmReceiver.ACTION_SNOOZE, 0)).build())
                .build();
        c.getSystemService(NotificationManager.class).notify(ID, n);
        return true;
    }

}

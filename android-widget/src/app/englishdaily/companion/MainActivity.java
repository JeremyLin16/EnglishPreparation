package app.englishdaily.companion;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.format.DateUtils;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

/** Companion screen: status, open the web app, add the widget, reminder permission and HyperOS tips. */
public class MainActivity extends Activity {
    static final String EXTRA_CONNECTED = "connected";
    private static final int REQ_NOTIF = 7;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.activity_main);
        Notify.ensureChannel(this);
        Alarms.scheduleAll(this);

        click(R.id.open, new Runnable() { public void run() { LaunchActivity.open(MainActivity.this, "today"); } });
        click(R.id.pin, new Runnable() { public void run() { pinWidget(); } });
        click(R.id.notif, new Runnable() { public void run() { askNotifications(); } });
        click(R.id.test, new Runnable() { public void run() { testNotification(); } });
        click(R.id.settings, new Runnable() { public void run() {
            open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } });
        click(R.id.exact, new Runnable() { public void run() {
            if (Build.VERSION.SDK_INT >= 31) open(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
        } });

        if (getIntent().getBooleanExtra(EXTRA_CONNECTED, false)) onConnected();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent.getBooleanExtra(EXTRA_CONNECTED, false)) onConnected();
    }

    @Override
    protected void onResume() {
        super.onResume();
        Alarms.scheduleAll(this);
        WidgetProvider.refreshAll(this);
        bind();
    }

    private void onConnected() {
        Toast.makeText(this, "已连接 English Daily ✓", Toast.LENGTH_SHORT).show();
        if (!Notify.allowed(this)) askNotifications();
    }

    private void bind() {
        Core.View v = Store.view(this);
        long at = Store.syncedAt(this);
        text(R.id.streak, "🔥 " + v.streak);
        if (!v.linked) {
            text(R.id.status, "还没连接");
            text(R.id.sync, "在 English Daily →「我的」→「桌面小组件」点「连接」");
        } else {
            text(R.id.status, v.done ? "今天完成了 ✓" : v.atRisk ? "今天还没学 · 别断了连胜" : "今天还没学");
            text(R.id.sync, "上次同步：" + DateUtils.getRelativeTimeSpanString(at, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS));
        }
        text(R.id.tasks, v.tasks != null ? "今天：" + v.tasks : "");
        findViewById(R.id.tasks).setVisibility(v.tasks != null ? View.VISIBLE : View.GONE);
        text(R.id.exam, v.examLine != null ? v.examLine : "");
        findViewById(R.id.exam).setVisibility(v.examLine != null ? View.VISIBLE : View.GONE);

        boolean on = Store.remindOn(this);
        int[] t = Core.hm(Store.remindTime(this)), late = Core.lateAt(t[0], t[1]);
        text(R.id.remind, on ? "每天 " + Store.remindTime(this) + "，今天还没学就提醒你" + (late != null ? String.format(java.util.Locale.US, "；有连胜时 %02d:%02d 再提醒一次", late[0], late[1]) : "") : "提醒已关闭（在 English Daily 里打开）");
        boolean allowed = Notify.allowed(this);
        Button notif = findViewById(R.id.notif);
        notif.setText(allowed ? "通知：已允许 ✓" : "允许通知");
        notif.setEnabled(!allowed);
        findViewById(R.id.exact).setVisibility(Alarms.canExact(this) ? View.GONE : View.VISIBLE);
        findViewById(R.id.pin).setVisibility(WidgetProvider.ids(this).length == 0 ? View.VISIBLE : View.GONE);
    }

    private void pinWidget() {
        AppWidgetManager m = getSystemService(AppWidgetManager.class);
        if (m != null && m.isRequestPinAppWidgetSupported()) {
            m.requestPinAppWidget(new ComponentName(this, WidgetProvider.class), null, null);
        } else {
            Toast.makeText(this, "这个桌面不支持一键添加：请长按桌面空白处 → 小部件 → English Daily", Toast.LENGTH_LONG).show();
        }
    }

    private void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        } else if (!Notify.allowed(this)) {
            open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        bind();
    }

    private void testNotification() {
        Core.View v = Store.view(this);
        String[] t = Core.reminder(v, Core.today());
        if (!Notify.show(this, t[0], t[1])) {
            Toast.makeText(this, "通知被关闭了，先点「允许通知」", Toast.LENGTH_SHORT).show();
            askNotifications();
        }
    }

    private void open(Intent i) {
        try { startActivity(i); } catch (ActivityNotFoundException e) {
            try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
            catch (ActivityNotFoundException ignored) { /* nothing else to try */ }
        }
    }

    private void click(int id, final Runnable r) {
        findViewById(id).setOnClickListener(new View.OnClickListener() { public void onClick(View view) { r.run(); } });
    }

    private void text(int id, CharSequence s) { ((TextView) findViewById(id)).setText(s); }
}

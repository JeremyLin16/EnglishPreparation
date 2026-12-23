package app.englishdaily.companion;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Receives the web app's state via englishdaily://sync?d=<json> (sent from an intent:// link when you finish the
 * day or tap "连接" or "更新小组件"). Saves it, refreshes the widget and alarms, then gets out of the way.
 */
public class SyncActivity extends Activity {

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        boolean ok = false, ask = false;
        Uri u = getIntent().getData();
        String d = u != null ? u.getQueryParameter("d") : null;
        if (d != null) {
            try {
                Core.Payload p = Core.Payload.parse(d);
                Store.save(this, d);
                ok = true;
                ask = p.ask;
            } catch (Exception ignored) { /* bad payload: keep the old state */ }
        }
        WidgetProvider.refreshAll(this);
        Alarms.scheduleAll(this);
        if (ok && Store.view(this).done) Notify.cancel(this);
        if (ok && ask) {
            // first connection: show the companion screen (notification permission, add the widget)
            startActivity(new Intent(this, MainActivity.class).putExtra(MainActivity.EXTRA_CONNECTED, true)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP));
        } else {
            Toast.makeText(this, ok ? "桌面小组件更新了" : "没有更新成功。在 English Daily 的设置里点「更新小组件」再试一次", Toast.LENGTH_SHORT).show();
        }
        finish();
        overridePendingTransition(0, 0);
    }
}

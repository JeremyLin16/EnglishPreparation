package app.englishdaily.companion;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import java.util.HashMap;
import java.util.Map;

/** Home-screen widget: 4x2 (streak, status, tasks, exam, actions) that shrinks to a 2x2 streak tile. */
public class WidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) render(c, m, id);
        Alarms.scheduleAll(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) {
        render(c, m, id);
    }

    @Override
    public void onEnabled(Context c) { Alarms.scheduleAll(c); }

    static int[] ids(Context c) {
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, WidgetProvider.class));
    }

    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : ids(c)) render(c, m, id);
    }

    static void render(Context c, AppWidgetManager m, int id) {
        Core.View v = Store.view(c);
        RemoteViews small = small(c, v), medium = medium(c, v);
        if (Build.VERSION.SDK_INT >= 31) {
            Map<SizeF, RemoteViews> map = new HashMap<SizeF, RemoteViews>();
            map.put(new SizeF(100f, 100f), small);
            map.put(new SizeF(220f, 100f), medium);
            m.updateAppWidget(id, new RemoteViews(map));
        } else {
            Bundle o = m.getAppWidgetOptions(id);
            int w = o == null ? 250 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
            m.updateAppWidget(id, w > 0 && w < 200 ? small : medium);
        }
    }

    static RemoteViews medium(Context c, Core.View v) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget_medium);
        r.setTextViewText(R.id.streak, "🔥 " + v.streak);
        r.setViewVisibility(R.id.status_done, v.done ? View.VISIBLE : View.GONE);
        r.setViewVisibility(R.id.status_todo, v.done ? View.GONE : View.VISIBLE);
        r.setTextViewText(R.id.status_todo, v.atRisk ? "今天还没学 · 别断了连胜" : "今天还没学");
        String tasks;
        if (!v.linked) tasks = "打开 English Daily →「我的」→「桌面小组件」点「连接」";
        else if (v.done) tasks = "做得好！明天继续。" + (v.tasks != null ? "今天：" + v.tasks : "");
        else tasks = v.tasks != null ? v.tasks : "打开 App 看今天的任务";
        r.setTextViewText(R.id.tasks, tasks);
        r.setViewVisibility(R.id.exam, v.examLine != null ? View.VISIBLE : View.GONE);
        if (v.examLine != null) r.setTextViewText(R.id.exam, v.examLine);
        r.setTextViewText(R.id.btn_start, v.done ? "＋ 再学一点" : "▶  开始今天的 20 分钟");
        r.setOnClickPendingIntent(R.id.root, LaunchActivity.pending(c, "today"));
        r.setOnClickPendingIntent(R.id.btn_start, LaunchActivity.pending(c, v.done ? "library" : "today"));
        r.setOnClickPendingIntent(R.id.btn_listen, LaunchActivity.pending(c, "listen"));
        return r;
    }

    static RemoteViews small(Context c, Core.View v) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget_small);
        r.setTextViewText(R.id.streak, String.valueOf(v.streak));
        r.setViewVisibility(R.id.status_done, v.done ? View.VISIBLE : View.GONE);
        r.setViewVisibility(R.id.status_todo, v.done ? View.GONE : View.VISIBLE);
        r.setViewVisibility(R.id.exam, v.examShort != null ? View.VISIBLE : View.GONE);
        if (v.examShort != null) r.setTextViewText(R.id.exam, v.examShort);
        r.setOnClickPendingIntent(R.id.root, LaunchActivity.pending(c, "today"));
        return r;
    }
}

package app.englishdaily.companion;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.util.HashMap;
import java.util.Map;

/** Home-screen widget: 4x2 (what is waiting today, the line with its stops, two actions) that shrinks to 2x2. */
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
        RemoteViews small = small(c, v), medium = medium(c, v, FULL);
        if (Build.VERSION.SDK_INT >= 31) {
            Map<SizeF, RemoteViews> map = new HashMap<SizeF, RemoteViews>();
            map.put(new SizeF(100f, 100f), small);
            map.put(new SizeF(220f, 100f), medium(c, v, DOTS));
            map.put(new SizeF(220f, 134f), medium(c, v, NAMES));
            map.put(new SizeF(220f, 158f), medium);
            map.put(new SizeF(270f, 196f), medium(c, v, TALL));
            m.updateAppWidget(id, new RemoteViews(map));
        } else {
            Bundle o = m.getAppWidgetOptions(id);
            int w = o == null ? 250 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
            m.updateAppWidget(id, w > 0 && w < 200 ? small : medium);
        }
    }

    private static final int[] CELL = {R.id.s1, R.id.s2, R.id.s3, R.id.s4, R.id.s5};
    private static final int[] DOT = {R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5};
    private static final int[] LINK = {R.id.l1, R.id.l2, R.id.l3, R.id.l4};
    private static final int[] NAME = {R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5};

    /** The line: one dot per stop. Yellow is the next one; a finished day is solid. The 2x2 layout has dots only. */
    private static void line(RemoteViews r, Core.View v, boolean cells, boolean names) {
        int n = v.examDay ? 0 : Math.min(v.stops.size(), CELL.length);
        r.setViewVisibility(R.id.stops, n > 0 ? View.VISIBLE : View.GONE);
        for (int i = 0; i < CELL.length; i++) {
            if (cells) r.setViewVisibility(CELL[i], i < n ? View.VISIBLE : View.GONE);
            else r.setViewVisibility(DOT[i], i < n ? View.VISIBLE : View.GONE);
            if (i < LINK.length) r.setViewVisibility(LINK[i], i < n - 1 ? View.VISIBLE : cells ? View.INVISIBLE : View.GONE);
            if (i >= n) continue;
            r.setImageViewResource(DOT[i], v.done ? R.drawable.dot_past : i == 0 ? R.drawable.dot_now : R.drawable.dot_next);
            if (i < LINK.length) r.setInt(LINK[i], "setBackgroundResource", v.done ? R.color.line : R.color.rest);
            if (!cells) continue;
            r.setViewVisibility(NAME[i], names ? View.VISIBLE : View.GONE);
            r.setTextViewText(NAME[i], Core.shortName(v.stops.get(i)));
        }
    }

    /** Launchers give a 4x2 widget anything from 110 to 240 dp of height, so there are four versions. */
    static final int DOTS = 0, NAMES = 1, FULL = 2, TALL = 3;

    static RemoteViews medium(Context c, Core.View v, int size) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget_medium);
        r.setTextViewText(R.id.lead, v.lead);
        r.setTextViewText(R.id.sub, v.sub);
        r.setViewVisibility(R.id.sub, size < FULL && !v.stops.isEmpty() && !v.examDay ? View.GONE : View.VISIBLE);
        line(r, v, true, size > DOTS);
        if (size == TALL && Build.VERSION.SDK_INT >= 31) {
            int dp = Math.round(c.getResources().getDisplayMetrics().density);
            r.setTextViewTextSize(R.id.lead, TypedValue.COMPLEX_UNIT_SP, 23);
            r.setTextViewTextSize(R.id.sub, TypedValue.COMPLEX_UNIT_SP, 14);
            for (int id : NAME) r.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, 13.5f);
            r.setViewPadding(R.id.root, 18 * dp, 17 * dp, 18 * dp, 16 * dp);
            r.setViewPadding(R.id.stops, 0, 10 * dp, 0, 0);
            r.setViewLayoutHeight(R.id.actions, 44, TypedValue.COMPLEX_UNIT_DIP);
        }
        r.setTextViewText(R.id.btn_start, !v.linked ? "打开 English Daily" : v.done ? "再学一点" : v.examDay ? "看考试清单" : "开始");
        r.setViewVisibility(R.id.btn_listen, v.linked ? View.VISIBLE : View.GONE);
        r.setTextViewText(R.id.btn_listen, v.done || v.examDay ? "听播客" : "只用耳朵听");
        r.setOnClickPendingIntent(R.id.root, LaunchActivity.pending(c, "today"));
        r.setOnClickPendingIntent(R.id.btn_start, LaunchActivity.pending(c, v.done ? "library" : "today"));
        r.setOnClickPendingIntent(R.id.btn_listen, LaunchActivity.pending(c, v.done || v.examDay ? "podcasts" : "ears"));
        return r;
    }

    static RemoteViews small(Context c, Core.View v) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget_small);
        r.setTextViewText(R.id.lead, v.leadShort);
        r.setTextViewText(R.id.sub, v.subShort);
        line(r, v, false, false);
        r.setViewVisibility(R.id.streak, v.streakLine != null ? View.VISIBLE : View.GONE);
        if (v.streakLine != null) r.setTextViewText(R.id.streak, v.streakLine);
        r.setViewVisibility(R.id.exam, v.examShort != null && !v.examDay ? View.VISIBLE : View.GONE);
        if (v.examShort != null) r.setTextViewText(R.id.exam, v.examShort);
        r.setOnClickPendingIntent(R.id.root, LaunchActivity.pending(c, "today"));
        return r;
    }
}

package app.englishdaily.companion;

import android.app.*; import android.appwidget.*; import android.content.*; import android.net.Uri; import android.os.Build; import android.view.View; import android.widget.*; import android.content.pm.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
import java.util.*; import static org.junit.Assert.*; import static org.robolectric.Shadows.shadowOf;

/** the whole companion in a real Android 15 (and 8) framework: sync, widget, alarms, notifications, links */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, qualifiers = "zh-rCN-w412dp-h915dp-xhdpi")
public class FlowTest {
    Context c; NotificationManager nm; AlarmManager am;
    @Before public void up() { c = RuntimeEnvironment.getApplication(); nm = c.getSystemService(NotificationManager.class); am = c.getSystemService(AlarmManager.class); if (Build.VERSION.SDK_INT >= 33) shadowOf((Application) c).grantPermissions(android.Manifest.permission.POST_NOTIFICATIONS); if (Build.VERSION.SDK_INT >= 31) ShadowAlarmManager.setCanScheduleExactAlarms(true); }
    static String at(long t) { Calendar x = Calendar.getInstance(); x.setTimeInMillis(t); return String.format(Locale.US, "%02d:%02d", x.get(Calendar.HOUR_OF_DAY), x.get(Calendar.MINUTE)); }
    List<String> alarms() { List<String> l = new ArrayList<>(); for (ShadowAlarmManager.ScheduledAlarm a : shadowOf(am).getScheduledAlarms()) l.add(at(a.triggerAtTime)); Collections.sort(l); return l; }
    void send(String action) { new AlarmReceiver().onReceive(c, new Intent(c, AlarmReceiver.class).setAction(action)); }
    Notification note() { Notification[] n = shadowOf(nm).getAllNotifications().toArray(new Notification[0]); return n.length == 0 ? null : n[0]; }
    View medium() { return WidgetProvider.medium(c, Store.view(c), WidgetProvider.FULL).apply(c, new FrameLayout(c)); }
    static String s(Notification n, String k) { return String.valueOf(n.extras.getCharSequence(k)); }

    @Test public void syncDrawsTheWidgetAndSetsTheAlarms() {
        ShadowAppWidgetManager w = shadowOf(AppWidgetManager.getInstance(c)); int id = w.createWidget(WidgetProvider.class, R.layout.widget_medium);
        assertEquals("还没连接", ((TextView) w.getViewFor(id).findViewById(R.id.lead)).getText().toString());
        RenderTest.sync(RenderTest.payload(Core.today(), false, 12)); View v = w.getViewFor(id);
        assertEquals("今天 5 站", ((TextView) v.findViewById(R.id.lead)).getText().toString()); v = medium(); assertEquals("今天 5 站，30 分钟", ((TextView) v.findViewById(R.id.lead)).getText().toString()); assertEquals("听第 3 集", ((TextView) v.findViewById(R.id.t2)).getText().toString()); assertEquals(View.VISIBLE, v.findViewById(R.id.s5).getVisibility()); assertEquals("写作", ((TextView) v.findViewById(R.id.t5)).getText().toString());
        assertTrue("20:30 in " + alarms(), alarms().contains("20:30")); assertTrue("22:30 in " + alarms(), alarms().contains("22:30")); assertTrue("midnight in " + alarms(), alarms().stream().anyMatch(x -> x.startsWith("00:0")));
        RenderTest.sync(RenderTest.payload(Core.today(), true, 13)); v = w.getViewFor(id); assertEquals("今天到站了", ((TextView) v.findViewById(R.id.lead)).getText().toString()); v = medium(); assertEquals("听播客", ((TextView) v.findViewById(R.id.btn_listen)).getText().toString());
        v.findViewById(R.id.btn_listen).performClick(); Intent i = shadowOf((Application) c).getNextStartedActivity(); assertNotNull("the button starts something", i); assertEquals("podcasts", i.getData().getHost());
    }
    @Test public void reminderOnlyWhenNothingIsDone() {
        RenderTest.sync(RenderTest.payload(Core.today(), false, 12)); send(AlarmReceiver.ACTION_REMIND); Notification n = note(); assertNotNull(n); System.out.println("  " + Build.VERSION.SDK_INT + ": " + s(n, "android.title") + " | " + s(n, "android.text")); assertEquals(2, n.actions.length);
        send(AlarmReceiver.ACTION_SNOOZE); assertNull(note()); Calendar in = Calendar.getInstance(); in.add(Calendar.MINUTE, 60); assertTrue(alarms() + " has " + at(in.getTimeInMillis()), alarms().contains(at(in.getTimeInMillis())) || Core.today().compareTo(Core.key(in)) != 0);
        send(AlarmReceiver.ACTION_LATE); n = note(); assertNotNull(n); System.out.println("  " + Build.VERSION.SDK_INT + ": " + s(n, "android.title") + " | " + s(n, "android.text"));
        send(AlarmReceiver.ACTION_DONE); assertNull(note()); assertTrue(Store.view(c).done); assertEquals(13, Store.view(c).streak); send(AlarmReceiver.ACTION_REMIND); assertNull("no reminder after studying", note()); send(AlarmReceiver.ACTION_LATE); assertNull(note());
    }
    @Test public void theTenMinutesAtATableAreRememberedGently() {
        RenderTest.sync(RenderTest.half(Core.today(), 12)); View v = medium(); assertEquals("还有 1 站，10 分钟", ((TextView) v.findViewById(R.id.lead)).getText().toString()); assertEquals("写作", ((TextView) v.findViewById(R.id.t1)).getText().toString()); assertEquals(View.GONE, v.findViewById(R.id.s2).getVisibility()); assertEquals(12, Store.view(c).streak);
        send(AlarmReceiver.ACTION_REMIND); Notification n = note(); assertNotNull(n); System.out.println("  " + Build.VERSION.SDK_INT + ": " + s(n, "android.title") + " | " + s(n, "android.text")); assertEquals("今天还剩 10 分钟", s(n, "android.title")); assertTrue(s(n, "android.text").contains("写作"));
        Notify.cancel(c); send(AlarmReceiver.ACTION_LATE); assertNull("the day counts already, so no second reminder", note());
        RenderTest.sync(RenderTest.half(Core.addDays(Core.today(), -1), 12)); assertEquals("yesterday counted", 13, Store.view(c).streak);
    }
    @Test public void linksOpenTheWebApp() {
        RenderTest.sync(RenderTest.payload(Core.today(), false, 0)); shadowOf((Application) c).clearNextStartedActivities();
        for (String go : new String[]{"today", "ears", "podcasts", "library"}) { Robolectric.buildActivity(LaunchActivity.class, new Intent().setData(Uri.parse("englishdaily-open://" + go))).create(); Intent i = shadowOf((Application) c).getNextStartedActivity(); assertEquals(Intent.ACTION_VIEW, i.getAction()); assertEquals("https://jeremylin16.github.io/EnglishPreparation/?go=" + go + "&w=4", i.getDataString()); }
    }
    @Test public void firstConnectionOpensTheSettings() {
        Activity a = Robolectric.buildActivity(SyncActivity.class, new Intent(Intent.ACTION_VIEW, Uri.parse("englishdaily://sync?d=" + Uri.encode(RenderTest.payload(Core.today(), false, 3).replace("\"ask\":0", "\"ask\":1"))))).create().get(); Intent i = shadowOf(a).getNextStartedActivity(); assertNotNull(i); assertEquals(MainActivity.class.getName(), i.getComponent().getClassName()); assertTrue(a.isFinishing());
        MainActivity m = Robolectric.buildActivity(MainActivity.class, i).setup().get(); assertEquals("今天 5 站，30 分钟", ((TextView) m.findViewById(R.id.lead)).getText().toString()); m.findViewById(R.id.test).performClick(); assertNotNull(note()); m.findViewById(R.id.pin).performClick(); m.findViewById(R.id.settings).performClick(); assertNotNull(shadowOf(m).getNextStartedActivity());
    }
    @Test public void restartSetsTheAlarmsAgain() { RenderTest.sync(RenderTest.payload(Core.today(), false, 12)); for (ShadowAlarmManager.ScheduledAlarm a : new ArrayList<>(shadowOf(am).getScheduledAlarms())) am.cancel(a.operation); assertTrue(alarms().isEmpty()); new SystemReceiver().onReceive(c, new Intent(Intent.ACTION_BOOT_COMPLETED)); assertTrue(alarms().contains("20:30")); }
    @Test public void rubbishIsIgnored() { RenderTest.sync(RenderTest.payload(Core.today(), false, 5)); RenderTest.sync("{not json"); RenderTest.sync(""); assertEquals(5, Store.view(c).streak); Robolectric.buildActivity(SyncActivity.class, new Intent(Intent.ACTION_VIEW, Uri.parse("englishdaily://sync"))).create(); assertEquals(5, Store.view(c).streak); }
}

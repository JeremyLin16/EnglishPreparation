package app.englishdaily.companion;

import android.app.Activity; import android.content.Context; import android.content.Intent; import android.graphics.*; import android.net.Uri; import android.view.View; import android.widget.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
import java.io.*;

@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35)
public class RenderTest {
    static final String OUT = System.getProperty("shots");
    static final String DAYS = "\"days\":{\"%s\":{\"t\":[\"复习\",\"听第 3 集\",\"精听\",\"练习\",\"写作\"],\"m\":30}}";
    /** the part on the way is done, ten minutes at a table are left */
    static String half(String today, int streak) { return payload(today, false, streak).replaceAll("\\{\"t\":.*?\\}", "{\"t\":[\"写作\"],\"m\":10,\"l\":1}").replace("\"fz\"", "\"hd\":\"" + today + "\",\"fz\""); }
    static String payload(String today, boolean done, int streak) { return "{\"v\":1,\"u\":\"https://jeremylin16.github.io/EnglishPreparation/\",\"sd\":" + (streak == 0 ? "null" : "\"" + (done ? today : Core.addDays(today, -1)) + "\"") + ",\"s\":" + streak + ",\"fz\":1,\"b\":12,\"r\":{\"on\":true,\"t\":\"20:30\"},\"ex\":[{\"n\":\"B2 First\",\"d\":\"" + Core.addDays(today, 218) + "\"}]," + String.format(DAYS, today) + ",\"ask\":0}"; }
    static void sync(String json) { Robolectric.buildActivity(SyncActivity.class, new Intent(Intent.ACTION_VIEW, Uri.parse("englishdaily://sync?d=" + Uri.encode(json)))).setup(); }
    static void shot(Context c, View v, int w, int h, String name) throws Exception {
        float d = c.getResources().getDisplayMetrics().density; int W = Math.round(w * d), H = h > 0 ? Math.round(h * d) : 0;
        v.measure(View.MeasureSpec.makeMeasureSpec(W, View.MeasureSpec.EXACTLY), h > 0 ? View.MeasureSpec.makeMeasureSpec(H, View.MeasureSpec.EXACTLY) : View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)); v.layout(0, 0, v.getMeasuredWidth(), v.getMeasuredHeight());
        Bitmap b = Bitmap.createBitmap(v.getMeasuredWidth(), v.getMeasuredHeight(), Bitmap.Config.ARGB_8888); v.draw(new Canvas(b)); try (OutputStream o = new FileOutputStream(OUT + "/" + name + ".png")) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }
    void all(String mode) throws Exception {
        Context c = RuntimeEnvironment.getApplication(); String t = Core.today(); String[] names = {"none", "todo", "done"};
        for (int i = 0; i < 3; i++) { if (i > 0) sync(payload(t, i == 2, 12)); Core.View v = Store.view(c); FrameLayout p = new FrameLayout(c);
            shot(c, WidgetProvider.medium(c, v, WidgetProvider.TALL).apply(c, p), 372, 206, mode + "_tall_" + names[i]); shot(c, WidgetProvider.medium(c, v, WidgetProvider.FULL).apply(c, p), 344, 158, mode + "_medium_" + names[i]); shot(c, WidgetProvider.medium(c, v, WidgetProvider.NAMES).apply(c, p), 344, 134, mode + "_names_" + names[i]); shot(c, WidgetProvider.medium(c, v, WidgetProvider.DOTS).apply(c, p), 330, 112, mode + "_low_" + names[i]); shot(c, WidgetProvider.small(c, v).apply(c, p), 160, 158, mode + "_small_" + names[i]);
            Activity a = Robolectric.buildActivity(MainActivity.class).setup().get(); View body = ((ScrollView) a.findViewById(R.id.scroll)).getChildAt(0); shot(c, body, 412, 0, mode + "_app_" + names[i]); }
    }
    @Test @Config(qualifiers = "zh-rCN-w412dp-h915dp-notnight-xhdpi") public void light() throws Exception { all("light"); }
    @Test @Config(qualifiers = "zh-rCN-w412dp-h915dp-night-xhdpi") public void dark() throws Exception { all("dark"); }
}

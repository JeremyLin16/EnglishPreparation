package app.englishdaily.companion;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

import java.util.List;

/** Opens the English Daily web app (preferring the installed Chrome WebAPK) at ?go=today|ears|podcasts|library. */
public class LaunchActivity extends Activity {

    static PendingIntent pending(Context c, String go) {
        Intent i = new Intent(c, LaunchActivity.class)
                .setData(Uri.parse("englishdaily-open://" + go))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        return PendingIntent.getActivity(c, go.hashCode(), i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static Uri appUri(Context c, String go) {
        Core.Payload p = Store.payload(c);
        String base = p != null ? p.url : Core.DEFAULT_URL;
        return Uri.parse(base).buildUpon().appendQueryParameter("go", go).appendQueryParameter("w", String.valueOf(version(c))).build();
    }

    /** Sent along so that the web app can tell when there is a newer companion to download. */
    static int version(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (PackageManager.NameNotFoundException e) { return 0; }
    }

    /** The WebAPK Chrome minted when the web app was installed (package org.chromium.webapk.*), if any. */
    static String webApk(Context c, Uri uri) {
        Intent probe = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
        List<ResolveInfo> all = c.getPackageManager().queryIntentActivities(probe, PackageManager.MATCH_ALL);
        for (ResolveInfo r : all) {
            String pkg = r.activityInfo != null ? r.activityInfo.packageName : null;
            if (pkg != null && pkg.startsWith("org.chromium.webapk")) return pkg;
        }
        return null;
    }

    static void open(Context c, String go) {
        Uri uri = appUri(c, go);
        Intent i = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        String pkg = webApk(c, uri);
        if (pkg != null) i.setPackage(pkg);
        try {
            c.startActivity(i);
        } catch (ActivityNotFoundException e) {
            try {
                c.startActivity(i.setPackage(null));
            } catch (ActivityNotFoundException e2) {
                Toast.makeText(c, "没有找到浏览器", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri d = getIntent().getData();
        String go = d != null && d.getHost() != null ? d.getHost() : "today";
        open(this, go);
        finish();
    }
}

package pt.lusorae.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Looper;
import android.view.View;
import android.widget.TextView;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {24, 36, 37})
public class StartupTest {
    @Before public void reset() {
        RuntimeEnvironment.getApplication().getSharedPreferences(LusoraeLauncherActivity.PREFS,
                Context.MODE_PRIVATE).edit().clear().commit();
    }

    @Test public void coldStartWithoutBrowserStaysVisibleAndRetryWorks() {
        try (org.robolectric.android.controller.ActivityController<LusoraeLauncherActivity> controller = Robolectric.buildActivity(LusoraeLauncherActivity.class,
                new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER))) {
            LusoraeLauncherActivity activity = controller.setup().get();
            assertFalse(activity.isFinishing());
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
            assertTrue(activity.findViewById(R.id.retry).performClick());
            assertFalse(activity.isFinishing());
            assertTrue(activity.findViewById(R.id.browser).performClick());
            Intent chooser = shadowOf(activity).getNextStartedActivity();
            assertEquals(Intent.ACTION_CHOOSER, chooser.getAction());
            Intent page = chooser.getParcelableExtra(Intent.EXTRA_INTENT);
            assertEquals("https://lusorae.pt/", page.getDataString());
            assertEquals(activity.getComponentName(),
                    chooser.getParcelableArrayExtra(Intent.EXTRA_EXCLUDE_COMPONENTS)[0]);
        }
    }

    @Test public void callbackNeverPersistsRawBrowserData() {
        try (org.robolectric.android.controller.ActivityController<LusoraeLauncherActivity> controller = Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            LusoraeLauncherActivity.QualityCallback callback = new LusoraeLauncherActivity.QualityCallback(activity);
            Bundle message = new Bundle();
            message.putString("crash_reason", "Page unavailable offline: https://example.invalid/private");
            assertTrue(callback.extraCallbackWithResult("quality_enforcement.crash",message)
                    .getBoolean("success"));
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals("QUALITY_OFFLINE",activity.getSharedPreferences(LusoraeLauncherActivity.PREFS,
                    Context.MODE_PRIVATE).getString("failure",null));
            assertEquals(activity.getString(R.string.start_recovery_quality_offline),
                    ((TextView)activity.findViewById(R.id.message)).getText().toString());
            assertFalse(activity.isFinishing());
        }
    }

    @Test public void onlyCanonicalLinksCanChangeDestination() {
        String good = "https://lusorae.pt/publicacao/42?abc=5#texto";
        assertEquals(good,LusoraeLauncherActivity.destination(new Intent(Intent.ACTION_VIEW,
                Uri.parse(good))).toString());
        for (String bad : new String[]{"http://lusorae.pt/", "https://lusorae.pt:8443/path",
                "https://lusorae.pt@other.invalid/", "content://lusorae.pt/", "https://lusorae.pt.evil/",
                "https://other.invalid@lusorae.pt/", "https://lusorae.pt\\@other.invalid/"}) {
            assertEquals(LusoraeLauncherActivity.ENTRY,LusoraeLauncherActivity.destination(
                    new Intent(Intent.ACTION_VIEW,Uri.parse(bad))).toString());
        }
        assertEquals(LusoraeLauncherActivity.ENTRY,LusoraeLauncherActivity.destination(
                new Intent(Intent.ACTION_MAIN,Uri.parse(good))).toString());
    }
}

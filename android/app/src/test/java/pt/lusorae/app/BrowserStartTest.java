package pt.lusorae.app;

import android.content.ComponentName;
import android.content.Context;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.customtabs.TrustedWebUtils;
import org.robolectric.util.ReflectionHelpers;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Looper;
import android.os.Bundle;
import android.view.View;

import com.google.androidbrowserhelper.trusted.TwaProviderPicker;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import java.util.concurrent.TimeUnit;
import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {24, 36, 37}, shadows = BrowserStartTest.Picker.class)
public class BrowserStartTest {
    @Implements(value = TwaProviderPicker.class, isInAndroidSdk = false)
    public static class Picker {
        static int mode;
        @Implementation public static TwaProviderPicker.Action pickProvider(PackageManager pm) {
            if (mode < 0) throw new IllegalStateException("simulated provider unavailable");
            return new TwaProviderPicker.Action(mode, "test.browser");
        }
    }

    @Implements(value = CustomTabsClient.class, isInAndroidSdk = false)
    public static class BrowserService {
        static CustomTabsServiceConnection pending;
        static CustomTabsCallback callback;
        static boolean refuseSession;
        static boolean refuseBinding;
        static final ComponentName NAME = new ComponentName("test.browser", "BrowserService");
        @Implementation public static boolean bindCustomTabsService(Context ctx, String pkg,
                                                                    CustomTabsServiceConnection connection) {
            assertEquals(NAME.getPackageName(), pkg);
            ReflectionHelpers.setField(connection, "mApplicationContext", ctx.getApplicationContext());
            pending = connection;
            return !refuseBinding;
        }

        @Implementation public CustomTabsSession newSession(CustomTabsCallback callback) {
            assertTrue(callback instanceof LusoraeLauncherActivity.QualityCallback);
            BrowserService.callback = callback;
            if (refuseSession) return null;
            return CustomTabsSession.createMockSessionForTesting(NAME);
        }

        static void connect() {
            // Android 7 checks the Binder descriptor even when the remote has no local implementation.
            android.os.Binder remote = new android.os.Binder();
            remote.attachInterface(null, "android.support.customtabs.ICustomTabsService");
            pending.onServiceConnected(NAME, remote);
        }
    }

    @Test @Config(shadows = BrowserService.class)
    public void connectedBrowserGetsOneTrustedLaunchWithVerifiedTarget() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            BrowserService.connect();
            shadowOf(Looper.getMainLooper()).idleFor(5, TimeUnit.SECONDS);
            Intent sent = shadowOf(activity).getNextStartedActivity();
            assertEquals("test.browser", sent.getPackage());
            assertEquals(LusoraeLauncherActivity.ENTRY, sent.getDataString());
            assertTrue(sent.getBooleanExtra(TrustedWebUtils.EXTRA_LAUNCH_AS_TRUSTED_WEB_ACTIVITY, false));
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test @Config(shadows = BrowserService.class)
    public void lateConnectionDoesNotLaunchTwice() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            shadowOf(Looper.getMainLooper()).idleFor(4, TimeUnit.SECONDS);
            Intent tab = shadowOf(activity).getNextStartedActivity();
            assertEquals("test.browser", tab.getPackage());
            assertFalse(tab.getBooleanExtra(TrustedWebUtils.EXTRA_LAUNCH_AS_TRUSTED_WEB_ACTIVITY, false));
            BrowserService.connect();
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    private static void assertNormalTab(LusoraeLauncherActivity activity) {
        Intent tab = shadowOf(activity).getNextStartedActivity();
        assertNotNull(tab);
        assertEquals("test.browser", tab.getPackage());
        assertEquals(LusoraeLauncherActivity.ENTRY, tab.getDataString());
        assertFalse(tab.getBooleanExtra(TrustedWebUtils.EXTRA_LAUNCH_AS_TRUSTED_WEB_ACTIVITY, false));
    }

    @Test @Config(shadows = BrowserService.class)
    public void refusedBindingImmediatelyFallsBackAndDisconnects() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        BrowserService.refuseBinding = true;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            assertNormalTab(activity);
            assertNull(ReflectionHelpers.getField(activity, "connection"));
            BrowserService.connect();
            shadowOf(Looper.getMainLooper()).idleFor(5, TimeUnit.SECONDS);
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test @Config(sdk = {36, 37}, shadows = BrowserService.class)
    public void nullBindingFallsBackWithoutWaitingForTimeout() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            BrowserService.pending.onNullBinding(BrowserService.NAME);
            // No advancement to the 3.5s timeout.
            assertNormalTab(activity);
            assertNull(ReflectionHelpers.getField(activity, "connection"));
            BrowserService.connect();
            shadowOf(Looper.getMainLooper()).idleFor(5, TimeUnit.SECONDS);
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test @Config(sdk = {36, 37}, shadows = BrowserService.class)
    public void bindingDiedDoesNotLaunchOldOrBackgroundAttempt() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            CustomTabsServiceConnection old = BrowserService.pending;
            controller.pause();
            old.onBindingDied(BrowserService.NAME);
            assertNull(shadowOf(activity).getNextStartedActivity());
            controller.resume();
            assertNotSame(old, BrowserService.pending);
            old.onBindingDied(BrowserService.NAME);
            assertNull(shadowOf(activity).getNextStartedActivity());
            BrowserService.pending.onBindingDied(BrowserService.NAME);
            assertNormalTab(activity);
            assertNull(ReflectionHelpers.getField(activity, "connection"));
            shadowOf(Looper.getMainLooper()).idleFor(5, TimeUnit.SECONDS);
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    private static void reportFailure(CustomTabsCallback callback) {
        Bundle args = new Bundle();
        args.putString(LaunchRecoveryPolicy.QUALITY_REASON_KEY, "Page unavailable offline: https://example.invalid/private");
        assertTrue(callback.extraCallbackWithResult(LaunchRecoveryPolicy.QUALITY_CALLBACK, args)
                .getBoolean(LaunchRecoveryPolicy.QUALITY_ACK_KEY));
    }

    @Test @Config(shadows = BrowserService.class)
    public void lateQualityCallbackCannotPoisonExplicitRetry() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            BrowserService.connect();
            assertNotNull(shadowOf(activity).getNextStartedActivity());
            CustomTabsCallback old = BrowserService.callback;
            reportFailure(old);
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
            // Queue an old-session error, then retry before the main thread processes it.
            reportFailure(old);
            activity.findViewById(R.id.retry).performClick();
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(View.GONE, activity.findViewById(R.id.recovery).getVisibility());
            assertNull(activity.getSharedPreferences(LusoraeLauncherActivity.PREFS,
                    Context.MODE_PRIVATE).getString(LusoraeLauncherActivity.FAILURE_KEY, null));
            BrowserService.connect();
            assertNotNull(shadowOf(activity).getNextStartedActivity());
            assertNotSame(old, BrowserService.callback);
            reportFailure(BrowserService.callback);
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
        }
    }

    @Test @Config(shadows = BrowserService.class)
    public void currentQualityFailureWhilePausedRecoversOnResume() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            BrowserService.connect();
            assertNotNull(shadowOf(activity).getNextStartedActivity());
            CustomTabsCallback callback = BrowserService.callback;
            controller.pause();
            // The browser is still the active attempt, but its owner is in the background.
            shadowOf(Looper.getMainLooper()).idleFor(2, TimeUnit.SECONDS);
            reportFailure(callback);
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(View.GONE, activity.findViewById(R.id.recovery).getVisibility());
            assertEquals(LaunchRecoveryPolicy.Failure.QUALITY_OFFLINE.name(),
                    activity.getSharedPreferences(LusoraeLauncherActivity.PREFS, Context.MODE_PRIVATE)
                            .getString(LusoraeLauncherActivity.FAILURE_KEY, null));
            controller.resume();
            assertFalse(activity.isFinishing());
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test @Config(shadows = BrowserService.class)
    public void currentQualityFailureAfterDestructionRecoversInRecreatedActivity() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        Bundle state = new Bundle();
        CustomTabsCallback callback;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            BrowserService.connect();
            assertNotNull(shadowOf(activity).getNextStartedActivity());
            callback = BrowserService.callback;
            controller.pause();
            activity.onSaveInstanceState(state);
        }
        // Model a configuration recreation, not process death: the callback
        // belongs to the same browser attempt but the old Activity is destroyed.
        shadowOf(Looper.getMainLooper()).idleFor(2, TimeUnit.SECONDS);
        reportFailure(callback);
        shadowOf(Looper.getMainLooper()).idle();
        try (ActivityController<LusoraeLauncherActivity> restored =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = restored.create(state).start().resume().visible().get();
            assertFalse(activity.isFinishing());
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
            assertEquals(LaunchRecoveryPolicy.Failure.QUALITY_OFFLINE.name(),
                    activity.getSharedPreferences(LusoraeLauncherActivity.PREFS, Context.MODE_PRIVATE)
                            .getString(LusoraeLauncherActivity.FAILURE_KEY, null));
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test @Config(shadows = BrowserService.class)
    public void qualityCallbackFromRefusedSessionCannotPoisonNormalTab() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        BrowserService.refuseSession = true;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            BrowserService.connect();
            Intent tab = shadowOf(activity).getNextStartedActivity();
            assertNotNull(tab);
            assertFalse(tab.getBooleanExtra(TrustedWebUtils.EXTRA_LAUNCH_AS_TRUSTED_WEB_ACTIVITY, false));
            reportFailure(BrowserService.callback);
            shadowOf(Looper.getMainLooper()).idle();
            assertEquals(View.GONE, activity.findViewById(R.id.recovery).getVisibility());
            assertNull(activity.getSharedPreferences(LusoraeLauncherActivity.PREFS,
                    Context.MODE_PRIVATE).getString(LusoraeLauncherActivity.FAILURE_KEY, null));
        }
    }

    @Before public void reset() {
        BrowserService.refuseSession = false;
        BrowserService.refuseBinding = false;
        RuntimeEnvironment.getApplication().getSharedPreferences(LusoraeLauncherActivity.PREFS,
                Context.MODE_PRIVATE).edit().clear().commit();
    }

    @Test public void customTabIsScopedAndDoesNotRelaunchOnBack() {
        Picker.mode = TwaProviderPicker.LaunchMode.CUSTOM_TAB;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            Intent sent = shadowOf(activity).getNextStartedActivity();
            assertEquals("test.browser", sent.getPackage());
            assertEquals(Uri.parse(LusoraeLauncherActivity.ENTRY), sent.getData());
            controller.pause().resume();
            assertNull(shadowOf(activity).getNextStartedActivity());
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
        }
    }

    private static Bundle stateAfterLaunchingBrowser() {
        Picker.mode = TwaProviderPicker.LaunchMode.CUSTOM_TAB;
        // Move away from the zero sentinel while remaining well inside the early-return window.
        shadowOf(Looper.getMainLooper()).idleFor(100, TimeUnit.MILLISECONDS);
        Bundle state = new Bundle();
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            assertNormalTab(activity);
            controller.pause();
            activity.onSaveInstanceState(state);
        }
        return state;
    }

    @Test public void recreatedLauncherRecoversFromImmediateBrowserReturn() {
        Bundle state = stateAfterLaunchingBrowser();
        try (ActivityController<LusoraeLauncherActivity> restored =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = restored.create(state).start().resume().visible().get();
            assertFalse(activity.isFinishing());
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
            assertEquals(LaunchRecoveryPolicy.Failure.EARLY_RETURN.name(),
                    activity.getSharedPreferences(LusoraeLauncherActivity.PREFS, Context.MODE_PRIVATE)
                            .getString(LusoraeLauncherActivity.FAILURE_KEY, null));
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test public void recreatedLauncherFinishesAfterNormalBrowserReturn() {
        Bundle state = stateAfterLaunchingBrowser();
        shadowOf(Looper.getMainLooper()).idleFor(2, TimeUnit.SECONDS);
        try (ActivityController<LusoraeLauncherActivity> restored =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = restored.create(state).start().resume().get();
            assertTrue(activity.isFinishing());
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test public void restoredLegacyOrFutureLaunchTimeDoesNotProduceFalseRecovery() {
        // Old saved instances contain only sent. A device reboot can also invalidate
        // elapsedRealtime values saved before restoration.
        for (Long sentAt : new Long[]{null, android.os.SystemClock.elapsedRealtime() + 60_000L}) {
            Bundle state = new Bundle();
            state.putBoolean("sent", true);
            if (sentAt != null) state.putLong("sent_at", sentAt);
            try (ActivityController<LusoraeLauncherActivity> restored =
                         Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
                LusoraeLauncherActivity activity = restored.create(state).start().resume().get();
                assertTrue(activity.isFinishing());
                assertNull(shadowOf(activity).getNextStartedActivity());
            }
        }
    }

    @Test public void missingSessionFallsBackOnlyOnce() {
        Picker.mode = TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            shadowOf(Looper.getMainLooper()).idleFor(5, TimeUnit.SECONDS);
            Intent sent = shadowOf(activity).getNextStartedActivity();
            assertEquals("test.browser", sent.getPackage());
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }

    @Test public void providerExceptionRecoversAndAllowsExplicitRetry() {
        Picker.mode = -1;
        try (ActivityController<LusoraeLauncherActivity> controller =
                     Robolectric.buildActivity(LusoraeLauncherActivity.class)) {
            LusoraeLauncherActivity activity = controller.setup().get();
            assertEquals(View.VISIBLE, activity.findViewById(R.id.recovery).getVisibility());
            Picker.mode = TwaProviderPicker.LaunchMode.CUSTOM_TAB;
            activity.findViewById(R.id.retry).performClick();
            assertEquals("test.browser",shadowOf(activity).getNextStartedActivity().getPackage());
            assertNull(shadowOf(activity).getNextStartedActivity());
        }
    }
}

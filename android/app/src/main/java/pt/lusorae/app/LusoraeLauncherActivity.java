package pt.lusorae.app;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import com.google.androidbrowserhelper.trusted.TwaProviderPicker;

import java.lang.ref.WeakReference;

import pt.lusorae.app.LaunchRecoveryPolicy.Failure;

/** A real window before browser IPC. Neither launch nor recovery needs file sharing. */
public final class LusoraeLauncherActivity extends Activity {
    static final String ENTRY = "https://lusorae.pt/entrar";
    static final String PREFS = "lusorae_start_recovery_v1";
    static final String FAILURE_KEY = "failure";
    private static final String SENT = "sent";
    private static final String SENT_AT = "sent_at";
    // Generations are shared across Activity instances in this process and are accessed
    // only on the main thread. A retry or a normal-tab fallback supersedes an old TWA.
    private static long latestAttempt;
    private long attempt;
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean foreground;
    private boolean sent;
    private long sentAt;
    private boolean pausedAfterSend;
    private boolean waiting;
    private Failure failure;
    private Connection connection;
    private Uri destination;
    private String browser;
    private final Runnable timeout = () -> {
        if (waiting && active()) openTab();
    };

    static Uri destination(Intent source) {
        Uri data = source.getData();
        // Reparse the encoded value. Never forward another app's extras, selector or grants.
        if (Intent.ACTION_VIEW.equals(source.getAction()) && data != null) {
            Uri parsed = Uri.parse(data.toString());
            if ("https".equals(parsed.getScheme()) && "lusorae.pt".equals(parsed.getEncodedAuthority())
                    && !parsed.toString().contains("\\")) return parsed;
        }
        return Uri.parse(ENTRY);
    }

    @Override protected void onCreate(@Nullable Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.start);
        destination = destination(getIntent());
        sent = state != null && state.getBoolean(SENT);
        sentAt = sent ? state.getLong(SENT_AT, 0) : 0;
        pausedAfterSend = sent;
        findViewById(R.id.retry).setOnClickListener(v -> {
            if (active() && failure != null) {
                remember(this, null);
                failure = null;
                start();
            }
        });
        findViewById(R.id.browser).setOnClickListener(v -> {
            if (!active() || failure == null) return;
            // Do not leak deep links, their query or fragments to a user-selected app.
            Intent page = new Intent(Intent.ACTION_VIEW, Uri.parse("https://lusorae.pt/"))
                    .addCategory(Intent.CATEGORY_BROWSABLE);
            Intent chooser = Intent.createChooser(page, getString(R.string.start_recovery_browser));
            chooser.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[]{getComponentName()});
            try {
                startActivity(chooser);
            } catch (RuntimeException unavailable) {
                recover(Failure.NO_BROWSER);
            }
        });
    }

    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        Failure previous = Failure.fromCode(getSharedPreferences(PREFS, MODE_PRIVATE)
                .getString(FAILURE_KEY, null));
        if (previous != null) recover(previous);
        else if (sent && pausedAfterSend) {
            // A browser which rejected the launch can immediately return without any callback.
            // A restored monotonic timestamp can be missing or stale (for example after reboot).
            long now = SystemClock.elapsedRealtime();
            if (sentAt > 0 && sentAt <= now && now - sentAt < 1200) {
                recover(Failure.EARLY_RETURN);
            } else finish();
        }
        else if (!sent && !waiting && failure == null) start();
    }

    @Override protected void onPause() {
        foreground = false;
        if (sent) pausedAfterSend = true;
        if (waiting) disconnect();
        super.onPause();
    }

    @Override protected void onSaveInstanceState(@NonNull Bundle out) {
        out.putBoolean(SENT, sent);
        if (sent) out.putLong(SENT_AT, sentAt);
        super.onSaveInstanceState(out);
    }

    @Override protected void onDestroy() {
        disconnect();
        super.onDestroy();
    }

    private boolean active() {
        return foreground && !isFinishing() && !isDestroyed() && !sent;
    }

    private void start() {
        if (!active() || waiting) return;
        attempt = ++latestAttempt;
        findViewById(R.id.recovery).setVisibility(View.GONE);
        findViewById(R.id.progress).setVisibility(View.VISIBLE);
        ((TextView) findViewById(R.id.title)).setText(R.string.start_loading);
        browser = null;
        TwaProviderPicker.Action choice;
        try {
            choice = TwaProviderPicker.pickProvider(getPackageManager());
        } catch (RuntimeException providerError) {
            recover(Failure.PROVIDER);
            return;
        }
        browser = choice.provider;
        if (browser == null || browser.isEmpty() || browser.equals(getPackageName())) {
            recover(Failure.NO_BROWSER);
            return;
        }
        if (choice.launchMode != TwaProviderPicker.LaunchMode.TRUSTED_WEB_ACTIVITY) {
            openTab();
            return;
        }
        waiting = true;
        connection = new Connection();
        main.postDelayed(timeout, 3500);
        Connection pending = connection;
        // Android requires unbind even when bindService returns false. Track the
        // request, not the result; an implementation may also throw after registration.
        pending.bindingRequested = true;
        try {
            boolean bound = CustomTabsClient.bindCustomTabsService(this, browser, pending);
            if (!bound && pending == connection) openTab();
        } catch (RuntimeException bindFailed) {
            if (pending == connection) openTab();
        }
    }

    private final class Connection extends CustomTabsServiceConnection {
        boolean bindingRequested;
        @Override public void onCustomTabsServiceConnected(@NonNull ComponentName name,
                                                            @NonNull CustomTabsClient client) {
            if (this != connection || !waiting || !active()) return;
            // Some providers can disappear during binding. Never dereference a missing
            // component or grant a TWA session to an unidentified browser.
            if (name == null || client == null) {
                openTab();
                return;
            }
            if (!browser.equals(name.getPackageName())) {
                recover(Failure.LAUNCH_REJECTED);
                return;
            }
            main.removeCallbacks(timeout);
            waiting = false;
            try {
                CustomTabsSession session = client.newSession(new QualityCallback(LusoraeLauncherActivity.this));
                if (session != null) {
                    new TrustedWebActivityIntentBuilder(destination).build(session)
                            .launchTrustedWebActivity(LusoraeLauncherActivity.this);
                    sentAt = SystemClock.elapsedRealtime();
                    sent = true;
                    return;
                }
            } catch (RuntimeException providerError) {
                // A failed browser operation gets a single normal, package-scoped tab.
            }
            openTab();
        }
        @Override public void onServiceDisconnected(ComponentName name) {
            if (connection == this && active() && waiting) openTab();
        }
        @Override public void onBindingDied(@NonNull ComponentName name) {
            terminalBindingFailure();
        }
        @Override public void onNullBinding(@NonNull ComponentName name) {
            terminalBindingFailure();
        }
        private void terminalBindingFailure() {
            // Neither terminal callback will reconnect this binding. No reason
            // to wait for the timeout, or to open anything from an old/background attempt.
            if (connection != this) return;
            if (active() && waiting) openTab();
            else disconnect();
        }
    }

    private void disconnect() {
        main.removeCallbacks(timeout);
        waiting = false;
        Connection old = connection;
        connection = null;
        if (old != null && old.bindingRequested) {
            try {
                unbindService(old);
            } catch (IllegalArgumentException alreadyUnbound) {
                // The system removed this registration before component teardown.
            }
        }
    }

    private void openTab() {
        if (!active()) return;
        // A quality callback belongs to the superseded TWA, never the normal tab.
        if (attempt == latestAttempt) ++latestAttempt;
        disconnect();
        try {
            CustomTabsIntent tab = new CustomTabsIntent.Builder().setShowTitle(true).build();
            tab.intent.setPackage(browser);
            tab.launchUrl(this, destination);
            sentAt = SystemClock.elapsedRealtime();
            sent = true;
        } catch (RuntimeException launchError) {
            recover(Failure.LAUNCH_REJECTED);
        }
    }

    private static void remember(Context context, @Nullable Failure reason) {
        context.getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                .putString(FAILURE_KEY, reason == null ? null : reason.name()).apply();
    }

    private void recover(Failure reason) {
        if (isFinishing() || isDestroyed()) return;
        disconnect();
        sent = pausedAfterSend = false;
        sentAt = 0;
        failure = reason;
        remember(this, reason);
        int message;
        switch (reason) {
            case QUALITY: message = R.string.start_recovery_quality; break;
            case QUALITY_DAL: message = R.string.start_recovery_quality_dal; break;
            case QUALITY_OFFLINE: message = R.string.start_recovery_quality_offline; break;
            case QUALITY_HTTP: message = R.string.start_recovery_quality_http; break;
            case NO_BROWSER: message = R.string.start_recovery_no_browser; break;
            default: message = R.string.start_recovery_rejected;
        }
        ((TextView) findViewById(R.id.title)).setText(R.string.start_recovery_title);
        ((TextView) findViewById(R.id.message)).setText(message);
        ((TextView) findViewById(R.id.code)).setText(getString(R.string.start_code, reason.name()));
        findViewById(R.id.progress).setVisibility(View.GONE);
        findViewById(R.id.recovery).setVisibility(View.VISIBLE);
    }

    static final class QualityCallback extends CustomTabsCallback {
        private final Context app;
        private final long attempt;
        private final WeakReference<LusoraeLauncherActivity> owner;

        QualityCallback(LusoraeLauncherActivity activity) {
            app = activity.getApplicationContext();
            attempt = activity.attempt;
            owner = new WeakReference<>(activity);
        }

        @Nullable @Override public Bundle extraCallbackWithResult(@NonNull String name,
                                                                  @Nullable Bundle args) {
            if (!LaunchRecoveryPolicy.QUALITY_CALLBACK.equals(name)) return Bundle.EMPTY;
            Failure failure = LaunchRecoveryPolicy.classifyQualityFailure(name,
                    args == null ? null : args.getString(LaunchRecoveryPolicy.QUALITY_REASON_KEY));
            Failure reason = failure == null ? Failure.QUALITY : failure;
            new Handler(Looper.getMainLooper()).post(() -> {
                // Check here, not on Binder delivery: a retry may be started while
                // this callback is queued. A genuine failure from the latest TWA
                // can still be recorded during pause or recreation.
                if (attempt != latestAttempt) return;
                LusoraeLauncherActivity activity = owner.get();
                if (activity != null && activity.foreground && !activity.isDestroyed()
                        && !activity.isFinishing()) activity.recover(reason);
                else remember(app, reason);
            });
            Bundle result = new Bundle();
            result.putBoolean(LaunchRecoveryPolicy.QUALITY_ACK_KEY, true);
            return result;
        }
    }
}

package pt.lusorae.app;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.browser.customtabs.CustomTabsCallback;

import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.QualityEnforcer;

import java.lang.ref.WeakReference;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Preserve Browser Helper's TWA, DAL and provider selection. Replace the deliberate
 * host crash on a documented provider quality callback with a visible failure state.
 * This is not a workaround for Google Play installation protection.
 */
public final class LusoraeLauncherActivity extends LauncherActivity {
    private static final String PREFS = "lusorae_start_recovery_v1";
    private static final String FAILURE_KEY = "failure";
    private static final String ENTRY = "https://lusorae.pt/entrar";

    private final LaunchRecoveryPolicy attempt = new LaunchRecoveryPolicy();
    private AlertDialog recoveryDialog;
    private boolean resumed;

    @Override
    protected boolean shouldLaunchImmediately() {
        return false;
    }

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Browser Helper may have finished this instance itself (task restoration).
        if (isFinishing() || isDestroyed()) return;
        LaunchRecoveryPolicy.Failure pending = LaunchRecoveryPolicy.Failure.fromCode(
                preferences(this).getString(FAILURE_KEY, null));
        if (pending == null) {
            launchOnce();
        } else {
            showRecovery(pending);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
    }

    @Override
    protected void onPause() {
        resumed = false;
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (recoveryDialog != null) {
            recoveryDialog.dismiss();
            recoveryDialog = null;
        }
        super.onDestroy();
    }

    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return new RecoveryQualityCallback(this);
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    private static void rememberFailure(Context context, LaunchRecoveryPolicy.Failure failure) {
        preferences(context).edit().putString(FAILURE_KEY, failure.name()).apply();
    }

    private void launchOnce() {
        if (isFinishing() || isDestroyed() || !attempt.beginAttempt()) return;
        preferences(this).edit().remove(FAILURE_KEY).apply();
        try {
            // No custom TWA construction, browser token, origin or fallback override.
            super.launchTwa();
        } catch (ActivityNotFoundException unavailable) {
            endFailedAttempt(LaunchRecoveryPolicy.Failure.NO_BROWSER);
        } catch (SecurityException rejected) {
            // Do not retry a rejected launch automatically or change security settings.
            endFailedAttempt(LaunchRecoveryPolicy.Failure.LAUNCH_REJECTED);
        }
    }

    private void endFailedAttempt(LaunchRecoveryPolicy.Failure failure) {
        rememberFailure(this, failure);
        // super.launchTwa() can have started an asynchronous service bind before
        // a synchronous post-launch operation throws. Finish this attempt so
        // Browser Helper's onDestroy releases it, rather than retrying in place.
        Toast.makeText(getApplicationContext(), R.string.start_recovery_next, Toast.LENGTH_LONG).show();
        finish();
    }

    private void showRecovery(LaunchRecoveryPolicy.Failure failure) {
        if (isFinishing() || isDestroyed() ||
                (recoveryDialog != null && recoveryDialog.isShowing())) return;
        final boolean canRetry = attempt.canRetry();
        int message;
        switch (failure) {
            case QUALITY: message = R.string.start_recovery_quality; break;
            case QUALITY_DAL: message = R.string.start_recovery_quality_dal; break;
            case QUALITY_OFFLINE: message = R.string.start_recovery_quality_offline; break;
            case QUALITY_HTTP: message = R.string.start_recovery_quality_http; break;
            case NO_BROWSER: message = R.string.start_recovery_no_browser; break;
            default: message = R.string.start_recovery_rejected;
        }
        AlertDialog.Builder builder = new AlertDialog.Builder(this)
                .setTitle(R.string.start_recovery_title)
                .setMessage(message)
                .setPositiveButton(canRetry ? R.string.start_recovery_retry : R.string.start_recovery_close,
                        (dialog, which) -> {
                            recoveryDialog = null;
                            if (canRetry) launchOnce();
                            else finish(); // never start a second TWA in this Activity
                        })
                .setNeutralButton(R.string.start_recovery_browser, (dialog, which) -> {
                    recoveryDialog = null;
                    openExternalBrowser(failure);
                })
                .setOnCancelListener(dialog -> finish());
        if (canRetry) builder.setNegativeButton(R.string.start_recovery_close, (dialog, which) -> finish());
        try {
            recoveryDialog = builder.show();
        } catch (WindowManager.BadTokenException gone) {
            // The Activity window can already be invalid during browser hand-off.
            // Failure remains saved for the next deliberate launch.
            Toast.makeText(getApplicationContext(), R.string.start_recovery_next, Toast.LENGTH_LONG).show();
        }
    }

    private void openExternalBrowser(LaunchRecoveryPolicy.Failure failure) {
        Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(ENTRY))
                .addCategory(Intent.CATEGORY_BROWSABLE);
        // The user explicitly chooses an external handler for the canonical HTTPS page.
        // Exclude the verified app-link handler itself, so this cannot loop back into TWA.
        Intent chooser = Intent.createChooser(browser, getString(R.string.start_recovery_browser));
        chooser.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS,
                new ComponentName[]{new ComponentName(this, LusoraeLauncherActivity.class)});
        try {
            startActivity(chooser);
            finish();
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(this, R.string.start_recovery_browser_unavailable, Toast.LENGTH_LONG).show();
            showRecovery(failure);
        }
    }

    /**
     * Android Browser Helper 2.8.0 QualityEnforcer intentionally posts a RuntimeException
     * for this exact provider callback. Follow its acknowledgement contract, but surface
     * the failure instead. The provider still enforces DAL and may close its own activity.
     * Classify only known prefixes; never save, display or transmit the provider's raw message.
     */
    private static final class RecoveryQualityCallback extends QualityEnforcer {
        private final Context app;
        private final WeakReference<LusoraeLauncherActivity> activity;
        private final AtomicBoolean reported = new AtomicBoolean();

        RecoveryQualityCallback(LusoraeLauncherActivity owner) {
            app = owner.getApplicationContext();
            activity = new WeakReference<>(owner);
        }

        @Nullable
        @Override
        public Bundle extraCallbackWithResult(@NonNull String callbackName, @Nullable Bundle args) {
            LaunchRecoveryPolicy.Failure failure = LaunchRecoveryPolicy.classifyQualityFailure(callbackName,
                    args == null ? null : args.getString(LaunchRecoveryPolicy.QUALITY_REASON_KEY));
            if (failure == null) return super.extraCallbackWithResult(callbackName, args);

            if (reported.compareAndSet(false, true)) {
                new Handler(Looper.getMainLooper()).post(() -> {
                    rememberFailure(app, failure);
                    LusoraeLauncherActivity owner = activity.get();
                    if (owner != null && owner.resumed && !owner.isFinishing() && !owner.isDestroyed()) {
                        owner.showRecovery(failure);
                    } else {
                        // LauncherActivity often finishes before this callback arrives.
                        // Never start an Activity from the background; the next user launch
                        // presents recovery even when Android limits background toasts.
                        Toast.makeText(app, R.string.start_recovery_next, Toast.LENGTH_LONG).show();
                    }
                });
            }
            Bundle result = new Bundle();
            result.putBoolean(LaunchRecoveryPolicy.QUALITY_ACK_KEY, true);
            return result;
        }
    }
}

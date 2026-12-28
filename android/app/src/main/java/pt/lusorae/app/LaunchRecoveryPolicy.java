package pt.lusorae.app;

/** Bounded, local-only startup recovery state. No browser data is retained. */
final class LaunchRecoveryPolicy {
    static final String QUALITY_CALLBACK = "quality_enforcement.crash";
    static final String QUALITY_REASON_KEY = "crash_reason";
    static final String QUALITY_ACK_KEY = "success";

    enum Failure {
        QUALITY, NO_BROWSER, LAUNCH_REJECTED;

        static Failure fromCode(String code) {
            for (Failure value : values()) if (value.name().equals(code)) return value;
            return null;
        }
    }

    private boolean attempted;

    static boolean isQualityFailure(String name, boolean reasonPresent) {
        return QUALITY_CALLBACK.equals(name) && reasonPresent;
    }

    boolean canRetry() {
        return !attempted;
    }

    boolean beginAttempt() {
        if (attempted) return false;
        attempted = true;
        return true;
    }
}

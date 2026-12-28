package pt.lusorae.app;

/** Bounded, local-only startup recovery state. No browser data is retained. */
final class LaunchRecoveryPolicy {
    static final String QUALITY_CALLBACK = "quality_enforcement.crash";
    static final String QUALITY_REASON_KEY = "crash_reason";
    static final String QUALITY_ACK_KEY = "success";

    enum Failure {
        QUALITY, QUALITY_DAL, QUALITY_OFFLINE, QUALITY_HTTP, NO_BROWSER, LAUNCH_REJECTED;

        static Failure fromCode(String code) {
            for (Failure value : values()) if (value.name().equals(code)) return value;
            return null;
        }
    }

    private boolean attempted;

    static boolean isQualityFailure(String name, boolean reasonPresent) {
        return QUALITY_CALLBACK.equals(name) && reasonPresent;
    }

    // The browser's message is untrusted and may contain a private URL. Only classify
    // known Chromium prefixes; never return, display, persist or send the message.
    static Failure classifyQualityFailure(String name, String reason) {
        if (!isQualityFailure(name, reason != null)) return null;
        if (reason.startsWith("Digital asset links verification failed on ")) return Failure.QUALITY_DAL;
        if (reason.startsWith("Page unavailable offline: ")) return Failure.QUALITY_OFFLINE;
        if (reason.startsWith("404 on ") || (reason.length() >= 7 && reason.charAt(0) == '5'
                && reason.charAt(1) >= '0' && reason.charAt(1) <= '9'
                && reason.charAt(2) >= '0' && reason.charAt(2) <= '9'
                && reason.startsWith(" on ", 3))) return Failure.QUALITY_HTTP;
        return Failure.QUALITY;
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

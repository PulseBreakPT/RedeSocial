package pt.lusorae.app;

/** Fast deterministic JVM tests for the policy used by the real Android activity. */
public final class LaunchRecoveryPolicyTest {
    private static void require(boolean value) {
        if (!value) throw new AssertionError("Startup recovery policy regression");
    }

    public static void main(String[] args) {
        require(LaunchRecoveryPolicy.isQualityFailure("quality_enforcement.crash", true));
        require(!LaunchRecoveryPolicy.isQualityFailure("quality_enforcement.crash", false));
        require(!LaunchRecoveryPolicy.isQualityFailure("quality_enforcement.success", true));
        require(!LaunchRecoveryPolicy.isQualityFailure(null, true));
        require(!LaunchRecoveryPolicy.isQualityFailure("quality_enforcement.crash.extra", true));
        require(LaunchRecoveryPolicy.Failure.fromCode("QUALITY") == LaunchRecoveryPolicy.Failure.QUALITY);
        require(LaunchRecoveryPolicy.Failure.fromCode("NO_BROWSER") == LaunchRecoveryPolicy.Failure.NO_BROWSER);
        require(LaunchRecoveryPolicy.Failure.fromCode("LAUNCH_REJECTED") == LaunchRecoveryPolicy.Failure.LAUNCH_REJECTED);
        require(LaunchRecoveryPolicy.Failure.fromCode("raw private message") == null);
        require(LaunchRecoveryPolicy.Failure.fromCode(null) == null);
        String cb = "quality_enforcement.crash";
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, "Digital asset links verification failed on https://example.invalid/private") == LaunchRecoveryPolicy.Failure.QUALITY_DAL);
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, "Page unavailable offline: https://example.invalid/private") == LaunchRecoveryPolicy.Failure.QUALITY_OFFLINE);
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, "404 on https://example.invalid/private") == LaunchRecoveryPolicy.Failure.QUALITY_HTTP);
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, "503 on https://example.invalid/private") == LaunchRecoveryPolicy.Failure.QUALITY_HTTP);
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, "401 on https://example.invalid/private") == LaunchRecoveryPolicy.Failure.QUALITY);
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, "unknown private message") == LaunchRecoveryPolicy.Failure.QUALITY);
        require(LaunchRecoveryPolicy.classifyQualityFailure(cb, null) == null);
        require(LaunchRecoveryPolicy.classifyQualityFailure("other", "404 on https://example.invalid/private") == null);
        LaunchRecoveryPolicy first = new LaunchRecoveryPolicy();
        require(first.canRetry());
        require(first.beginAttempt());
        require(!first.canRetry());
        require(!first.beginAttempt());
        // A new explicit Activity launch starts a new bounded attempt.
        LaunchRecoveryPolicy fresh = new LaunchRecoveryPolicy();
        require(fresh.beginAttempt());
        System.out.println("Startup recovery policy: 23 assertions passed.");
    }
}

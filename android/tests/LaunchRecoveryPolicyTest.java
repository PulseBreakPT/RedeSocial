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
        LaunchRecoveryPolicy first = new LaunchRecoveryPolicy();
        require(first.canRetry());
        require(first.beginAttempt());
        require(!first.canRetry());
        require(!first.beginAttempt());
        // A new explicit Activity launch starts a new bounded attempt.
        LaunchRecoveryPolicy fresh = new LaunchRecoveryPolicy();
        require(fresh.beginAttempt());
        System.out.println("Startup recovery policy: 15 assertions passed.");
    }
}

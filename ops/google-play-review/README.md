# Isolated Lusorae Google Play review workspace

**Candidate, not installed or submitted.** This is a reversible preparation for an explicitly selected synthetic test workspace on the existing VPS, not a release, exemption from Google policy, or live deployment. Never use real accounts, records, production secrets, database copies or privileged production access.

## Scope

The Android TWA still opens https://lusorae.pt/entrar. Neither production server entry point nor browser code is changed by this proposal. A separate service imports the same application, authentication, authorization, terms, 18+ restrictions, rate limits, moderation and deletion logic. It has independent data, files, OTP/TOTP keys, persistent fixtures and an explicitly documented role-restricted test workflow. A fixed manually selected HTTP Basic identity selects the synthetic workspace. Do not select by Google identity/IP/device/reviewer detection, cookies, client-supplied headers, query strings or user-agent. Disclose the test workspace and limitations in Play Console.

Fixtures: ensaio.principal (ordinary), ensaio.parceiro (ordinary counterpart), ensaio.apagavel (ordinary disposable), and ensaio.equipa (synthetic administrator). All are adults with non-routable RFC 2606 example.invalid contacts. Provisioning registers, confirms the synthetic contact and enables actual staff MFA using normal HTTP operations. It never writes privilege directly, never emails, and never enables first-admin bootstrap. Passwords and keys are generated separately on the VPS and never appear in source, shell arguments, terminal output, Git, screenshots or chat. The helper delivers current codes for only these four fixtures, behind independent test-only Basic authentication and a separate private gateway token. No passwords, raw TOTP seed, recovery codes, actual contact details or production tokens are returned. The helper must never be installed in production main.

The selected synthetic workspace has real app behavior except explicitly simulated contact transport and unavailable external delivery/weather integrations. Server outbound networking is blocked by a dedicated systemd network namespace. The normal public STUN URL is provided to test browsers (no server-side TURN). The application must accurately explain which integrations cannot be validated in this workspace; do not claim remote push, weather, TURN, actual email or full Android access verified unless separately proven. Use only a clean Android/browser profile with no real Lusorae session. Same origin does not isolate a reused browser profile's service-worker/cache/IndexedDB; never switch between real and review credentials in a shared profile. If browser-profile isolation is insufficient, use a distinct approved review origin and a matching tested Android candidate, not an undocumented special reviewer path.

Sources: [Google credentials](https://support.google.com/googleplay/android-developer/answer/15748846), [prepare for review](https://support.google.com/googleplay/android-developer/answer/9859455), [transparent behavior](https://support.google.com/googleplay/android-developer/answer/17006354), [NGINX Basic auth](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html), [NGINX map](https://nginx.org/en/docs/http/ngx_http_map_module.html), [NGINX proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_pass), [systemd execution environment](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html), [systemd resource controls](https://www.freedesktop.org/software/systemd/man/latest/systemd.resource-control.html). No official acceptance implied.

## Before installation (operator gates)

1. Verify exact deployed release SHA, CI green, current service path/user/port, TLS proxy locations including root, all API/media/assets/WebSocket paths, and actual Basic auth file path. Do not print existing passwords, environment variables, personal records or full configuration containing secrets. Verify backup/rollback checkpoint and sufficient memory/disk. Suggested initial resource headroom: >=1 GiB available memory, >=8 GiB disk free, no existing resource pressure. No additional services, purchases or firewall inbound rules.
2. Build the **same release** from a trusted checkout, as a dedicated build user (not root), with lockfile and ordinary project checks. If this candidate is not yet merged or main is not deployed, obtain independent approval for the exact release before activation. Do not silently use newer frontend code. Provisioned service code/artefacts should be root-owned read-only and distinct from production artefacts. A staged source directory may be used for testing before merge; do not alter active production deployment.
3. Check getent passwd lusorae-review, getent group www-data, command -v node, and the two private fixed paths. If no dedicated review account exists, create one with no login and no sudo using "useradd --system --no-create-home --shell /usr/sbin/nologin lusorae-review". Existing unexpected account/path, unknown occupied port or socket, or reused data => stop and investigate. Do not delete/replace.
4. Verify PrivateNetwork=yes and supplementary proxy group on Ubuntu; set exact numeric group GID in **both** unit files (33 is the normal Ubuntu www-data GID but verify). Extend InaccessiblePaths for actual production private dirs, even if not in templates. Verify credentials and logs inaccessible to reviewer service. Do not relax isolation to resolve an operational failure.

## Prepare immutable review release and secrets

In the approved build checkout, perform the ordinary production build and compile the extra server entry point from the same commit:

    npm run check
    npm run build:server
    ./node_modules/.bin/esbuild server/reviewMain.ts --bundle --platform=node --format=esm --packages=external --outfile=dist-server/review.mjs

Record SHA and compare the build's web artefacts with the actual deployed release; differences require explicit alignment and validation, never silently serving different code. Install root-owned copies of dist, dist-server/review.mjs, lockfile, package metadata and verified runtime node_modules to NEW /opt/lusorae-review/release (do not symlink production release, share writable files, or copy data). The worker must not be able to modify those files. If using a build cache, prepare runtime dependencies before root installation; no npm install as root and no network-dependent install by service.

One-time root command creates fixed paths only if they did not already exist. It will refuse prior contents; inspect partial failures without overwriting/delete:

    umask 077
    node ops/google-play-review/create-secrets.mjs

Private operator directory: /root/lusorae-review-private (0700), containing gateway password and Nginx helper header include. Dedicated service state: /var/lib/lusorae-review (0700), containing fixture-secrets.json (0600, service-owned), independent application SQLite/media state. Root can recover fixture values directly using an owner-controlled private credential interface; **do not cat these into a log or message**. Create a private off-server recovery arrangement only if owner requests one. Never store these credentials in a repository or public file.

Install reviewed units from this directory. The provision unit is an explicit one-off; never enable it at boot or retry blindly. Commands below affect only synthetic service:

    install -m 0644 ops/google-play-review/lusorae-review.service /etc/systemd/system/
    install -m 0644 ops/google-play-review/lusorae-review-provision.service /etc/systemd/system/
    systemd-analyze verify /etc/systemd/system/lusorae-review.service /etc/systemd/system/lusorae-review-provision.service
    systemctl daemon-reload
    systemctl start lusorae-review-provision.service
    systemctl status lusorae-review-provision.service --no-pager
    systemctl start lusorae-review.service
    systemctl is-active lusorae-review.service

Confirm success messages only; no secrets should be printed. Check namespace of running service (network namespace must differ from host PID 1; host ss -lnt must not show ports 8878/8879). Confirm /run/lusorae-review/app.sock and helper.sock are actual Unix sockets mode 0660 with service owner + proxy group, no symlinks. Validate root state owner, service permissions, memory/cpu and health. Raw traffic uses AF_UNIX sockets into private loopback; service cannot reach production loopback ports even if an app regression introduced outbound requests. No real network access inside its private namespace. Keep both services independent.

Before proxy edits, test actual local origin through socket (no credentials/real data):

    curl --silent --show-error --unix-socket /run/lusorae-review/app.sock -H 'Host: lusorae.pt' -H 'X-Forwarded-Proto: https' -o /dev/null -w '%{http_code}\n' http://localhost/entrar
    curl --silent --show-error --unix-socket /run/lusorae-review/app.sock -X POST -H 'Host: lusorae.pt' -H 'X-Forwarded-Proto: https' -H 'Origin: https://lusorae.pt' -H 'Content-Type: application/json' --data '{}' -o /dev/null -w '%{http_code}\n' http://localhost/api/rpc/getMe
    curl --silent --show-error --unix-socket /run/lusorae-review/helper.sock -o /dev/null -w '%{http_code}\n' http://localhost/__lusorae_review/codes

Expect 200/401/403. No real app access yet.

## Nginx integration (manual, after inspection, atomic/reversible)

Never replace the whole Nginx config from this template. Preserve TLS, firewall, auth gates, all existing identities, legal documents, public showcase behavior, DAL, headers, upload and rate limits, proxy timeout, WebSocket upgrade, origin and trusted-header protection, host redirects and logs. Back up exact affected files to the root private change directory before editing; no changes to DNS or public traffic.

- Install reviewed HTTP-context map review-upstream.conf (normally /etc/nginx/conf.d). Ensure default target is the **actual current production upstream**; template 127.0.0.1:8787 is only a candidate, not evidence. Review target is named upstream on a Unix socket, with exactly one endpoint and no fallback. In *existing gated locations only*, replace production-specific proxy_pass upstream with "proxy_pass http://$lusorae_workspace_backend;" (no URI suffix; preserve original request path). Every one of these locations MUST retain actual Basic authentication (no auth_basic off, no satisfy any, no whitelist bypass). Never use remote_user map as authorization; nginx must verify password first. Continue clearing Authorization, forged routing headers, and X-Lusorae-Review-Helper before main/review app upstream; preserve correct X-Forwarded-Proto https, Host and authenticated app cookies. No proxy cache or cross-workspace request fallback. Audit each separate API/media/WS/static route before enabling. Existing anonymous root showcase may remain public, but authenticated navigation to "/" must route consistently through selected workspace. Do not replace root or legal/DAL handling with a broad exception.
- Add a dedicated gateway identity **lusorae-review-fixture** to existing protected Basic auth password file only after checking no duplicate username, independent private backup and permissions. Do NOT overwrite previous test/owner passwords. Use "htpasswd -B -i <verified-existing-file> lusorae-review-fixture < /root/lusorae-review-private/gateway-password" (no password output or command-line password). The separate review-only file must contain this identity and no other account: use "htpasswd -B -i -c <new-private-file> lusorae-review-fixture < /root/lusorae-review-private/gateway-password", install at /etc/nginx/lusorae-review-only.htpasswd root:www-data 0640, and verify only expected username, no hashes or secrets in output. Gateway password is separate from all fixture application passwords.
- Install helper header include from existing private generated file, root 0600:
  "install -o root -g root -m 0600 /root/lusorae-review-private/helper-header.conf /etc/nginx/lusorae-review-helper-token.conf".
  Include review-helper-location.conf as HTTPS server fragment. Exact helper location requires separate valid Basic identity and forwards to helper socket; nginx supplies token, never trusts incoming header. Other paths within reserved helper prefix return 404. Preserve server-wide security headers. Do not publish/link helper in production app, robots, sitemap or public docs. No fallback to a real service.
- Validate nginx -t and inspect specific directives without dumping secrets; then one controlled reload. Verify normal site health immediately, existing anonymous protections and legal pages/DAL unchanged, no extra open ports. If unexpected behavior, rollback before attempting additional changes. Do not publish to any Play track.

## Acceptance matrix

Run from a clean authorized browser on actual HTTPS and actual candidate Android when available. Only operator's test profile, never a real person's data.

- Anonymous /entrar and API/media/private paths stay gated; invalid review password and spoofed X-Forwarded-User, X-Review or helper token do not pass. Anonymous legal/DAL/root behavior unaffected. Valid ordinary gate cannot read helper, and only explicitly selected valid review gate reaches synthetic data. Review backend stopped => failure, never production fallback; restore it afterwards. Nginx root/API/media/assets/WS all route consistently. Confirm TLS, headers, secure cookies, rate limits and there are no secret-bearing logs.
- With valid review gateway and no app session, real app sign-in opens; private RPCs reject. Main and companion fixtures can sign in repeatedly, cannot administer, and can test synthetic social content, reporting, blocking and messages. Duplicate or forged cross-workspace app sessions fail. Staff fixture uses normal MFA screen and current code from protected helper; verify ordinary/test staff passwords distinct and staff can see only synthetic test accounts, then logout/relogin in fresh session (wait until new 30s TOTP period; never accept reused code). Do not grant production permissions.
- Disposable fixture can delete itself, cannot delete main fixture or any other workspace account; test account absence persists on restart. Do not recreate it automatically while reviewers are testing. If necessary, owner can explicitly restore a disposable fixture by normal registration/contact flow using its existing reserved contact and review-only helper, after verifying previous deletion. Keep primary fixtures stable; if fixture password/MFA changes or loses readiness, stop claiming access works and recover explicitly.
- Use only a dedicated clean browser/device profile. No prior real cookies, IndexedDB, keys, passkeys, service worker session. Verify actual signed AAB installed and TWA launch at lusorae.pt shows gateway and real login, same release/build fingerprint; no device/profile-sensitive reviewer detection. Test full intended consumer and staff functions, including media, notifications, legal/deletion flow, and truthful limitations. This candidate does not include Android signing, export classification or real device tests.
- Observe resource headroom, service/nginx status, no external email or outbound connections, no actual data/third-party content. If service is saturated or real site regresses, stop synthetic service/remove route. Maintain credential availability through review period; no repeated unnecessary retries. Submit no declaration until actual end-to-end validation succeeds.

Google instructions only after validation, in English, with private supplied synthetic login details:

> The app launches at https://lusorae.pt/entrar. Use the dedicated HTTP gateway credentials to enter an explicitly isolated synthetic workspace that runs the same application release and safety controls. Then use the main test account; the separate companion account permits social/report/block testing, and the disposable account is for testing deletion. Staff tools are role-restricted: the separate synthetic staff account uses the app's normal MFA flow, with the current test code available at https://lusorae.pt/__lusorae_review/codes after gateway authentication. This workspace has no real user data; synthetic contact codes are collected locally and no actual mails are sent. External service limitations are [state precisely, based on testing]. Do not use personal information. No account has access to real administration.

## Rollback

Do not erase evidence or production data. Restore affected Nginx files to exact verified pre-change revision, removing only the added fixture identity/locations and map (do not clobber concurrent legitimate edits); nginx -t, reload, verify original routes and owner access. Stop/disable only lusorae-review.service, preserve isolated state in place for independent investigation. No real service restart or database restore needed. If synthetic workspace must be replaced, obtain current scope and preserve evidence; do not auto-delete state or copy production data.

## Local validation

npm test -- server/reviewWorkspace.test.ts exercises production-mode real HTTP app auth and separate SQLite/media directories under a modeled gateway, independent cookies and passwords, observable helper restrictions, repeated normal and staff login, staff MFA replay protection, fixture roles and deletion/restart. Synthetic contact codes never leave process. Unix socket bridge test runs on standard Linux CI (CI=true) or explicit LUSORAE_TEST_UNIX_SOCKET=1; the cloud sandbox denied bind(AF_UNIX) with EPERM, so it is skipped there and must be validated on the VPS. No Nginx daemon/systemd process, external site, actual Android device, or reviewer acceptance has been proven by local tests. Actual release/operations and Google review remain separate.

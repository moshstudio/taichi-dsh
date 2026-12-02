# Desktop rollout and diagnostic integration

Packaged Desktop initializes this service after acquiring the single-instance lock, before creating webContents or starting Harness. Development builds do not send production diagnostics. Electron `net.fetch` uses the app's network/proxy configuration; requests begin after app readiness.

## Update contract

`GET https://taichi-gateway.moshangwangluo.com/v1/updates/check` sends installationId, currentVersion and platform (`mac`, `mac-intel`, or `windows`). There is no channel/architecture field. The backend derives release type from SemVer. A successful policy returns `feedUrl`: any trusted HTTPS generic-feed directory (pathname ends with `/`, no credentials/query/hash). That URL may be the gateway archive, or an external host such as OSS, GitHub, or Cloudflare. The version index at `/updates/versions.json` uses the same rule for each entry's `archiveUrl`. A configured `TAICHI_GATEWAY_URL`, or a healthy local gateway, replaces only the policy/index host. Release publication writes rollout rules with `CRASH_ADMIN_TOKEN`, which must equal the gateway's `DESKTOP_RELEASE_TOKEN`, at `/lundan/api/releases`. Cohort `sha256-installation-v1` keeps an installation in the same percentage bucket until the seed changes. `manual=true` skips only that percentage.

Automatic checks and the normal manual check obey the same decision. No matching rule means **no update**, not full rollout. An unavailable/malformed policy fails the check without falling back to the public latest feed. A selected version pins the generic provider to the policy `feedUrl`; mismatched metadata cannot enter the available/download UI. Downloads still require user acceptance. Explicit version-history installs use that release's `archiveUrl` from the index, with the same HTTPS feed validation and downgrade bypass.

## Diagnostic contract

`POST https://taichi-gateway.moshangwangluo.com/v1/crash` sends an event UUID, installation UUID, version, combined platform, failure kind/time/message and at most the last 100 log lines. A configured `TAICHI_GATEWAY_URL`, or a healthy local gateway, replaces this host for the same path. No administrator credential or Harness session token is included intentionally. Common credential patterns and user home paths are redacted before local persistence; arbitrary secrets/business text cannot be exhaustively identified by pattern matching. The gateway stores accepted reports for admin review under `/lundan`.

The installation ID is a random UUID at `<userData>/desktop-service/installation.json`. Queue and session marker live alongside it. Maximum pending reports: 50 (oldest evicted); each report requires explicit approval in a native confirmation dialog (default/cancel: do not send). The dialog explains the destination, fields and one-time upload choice. Refusal or dialog failure discards the pending copy without a request. Consent applies to that report only, including reports recovered on startup. Each report is removed from the queue before confirmation and its single upload attempt, with a 5-second timeout. Failed or interrupted uploads are discarded, without retries or periodic polling. Reports captured before networking is available (including fatal crashes) get their first attempt at the next startup. Long lines are capped at 2000 characters, file reads at 1 MiB; truncation or missing files are marked.

Harness launch attempts report startup-failure before readiness or harness-crash after readiness. Reporting awaits the actual log-stream write callback. Renderer/GPU loss is persisted synchronously before recovery can exit the app. Main JavaScript fatal exceptions use uncaughtExceptionMonitor and preserve the default crash behavior. A queued fatal event and the next unclean-start marker reuse the same event ID for deduplication.

Normal will-quit, intentional GPU relaunch, and in-app update install clear the session marker. A leftover session marker is **not** reported as unclean-exit: overwrite installs, forced termination, and first-launch logs that never reached readiness used to look like crashes and opened the consent dialog. Already-queued unclean-exit reports are discarded on flush without asking or uploading. Proven failures (startup-failure, harness-crash, renderer-crash, gpu-crash, main-crash) still require consent. If the app never reaches initialization again, there is no guarantee of delivery. Initialization/reporting failure does not prevent application startup.

This does not yet track installer/download errors or correlate upgrade attempts with installation success. Real packaged macOS/Windows crash and upgrade acceptance remains separate from unit/build/CI validation.

## Unsigned update boundary

Windows in-app updates use the generic feed with code-signature verification disabled. A matching sha512 in `latest.yml` is required; a corrupted package must fail before install. Integrity is HTTPS plus that feed sha512, whether the feed is on the gateway or an external host. macOS does not call `downloadUpdate` or `quitAndInstall` for a user-accepted update or a history install. It opens `{feedUrl}taichi-dsh-mac-<arch>.dmg` only when `feedUrl` (policy or index `archiveUrl`) passes the trusted HTTPS feed check. Recovery rollback still uses the existing installer path and is not part of this unsigned user flow.

Packaged acceptance, not covered by unit tests:

1. Unsigned Windows: automatic check, card, consent, download, restart-install. A feed whose sha512 does not match the bytes fails.
2. Skipping one version hides it; a manual check can offer it again.
3. Packaged macOS: a selected version opens the DMG link and never shows in-app download progress or restart-install.
4. An unpackaged development build does not check automatically.

# Craftly integrations and operation

No live bank payment or remote notification was sent during verification. On 2026-10-02 the owner supplied a Gemini key and confirmed Free Tier and eligibility; a generic Arabic generation probe succeeded with Gemini 3.1 Flash-Lite. Credentials belong in the deployed server environment or native build environment as specified below, never in the repository or chat.

## Maps

Current product mode is **device location and written addresses only**, at the owner's request. Booking screens no longer expose maps, pin selection or directions. Foreground coordinates and reported accuracy are shown after an explicit permission request; services/permission failures retain manual addressing. Map components below are retained for a future integration and are not mounted by the current booking flow.

Foreground location is requested by explicit tap only. iOS uses Apple Maps. Android uses Google Maps; `GOOGLE_MAPS_ANDROID_API_KEY` is read by `app.config.js` and passed to the native maps plugin. Restrict it to the verified Android package and signing SHA-1 for each build. Rebuild after configuration. The key is embedded in the native binary by design, so restrictions are mandatory. An unconfigured signed Android build retains the written-address/GPS option instead of instantiating an unusable map.

The web uses locally bundled Leaflet and OpenStreetMap tiles with visible attribution. Tile servers receive the viewport/IP; no account ID or written address is included. The public tile service is best-effort, requires compliance with its [usage policy](https://operations.osmfoundation.org/policies/tiles/), and is not an unlimited production SLA. Adopt a suitable tile service before volume warrants it. `npm run assets:map-css` regenerates the licensed stylesheet when upgrading Leaflet. The map starts at Ramallah for display only; that point is never silently saved.

## Payments

The owner has no merchant account or approved commission/refund policy. `payment-gateway.ts` deliberately returns unavailable. Payment intents/events/refunds and independently tested event/refund rules are a foundation; there is no bank checkout, webhook verification, refund execution, receipt or settlement adapter yet. Activation requires the merchant contract, official sandbox specification, approved collection policy and tests of duplicate/out-of-order events, mismatched values, failed checkout, refund and reconciliation. Do not treat enabling a variable as payment implementation.

## Assistant

The assistant has a question-and-answer chat with a session-only thread and a bounded ten-message context. Local Arabic/English guide answers are explicitly labelled and work before Gemini is configured. External mode requires `GEMINI_ENABLED=true`, `GEMINI_REGION_CONFIRMED=true` and server-only `GEMINI_API_KEY`. The only accepted model is `gemini-3.1-flash-lite`; leave `GEMINI_MODEL` unset or use that value. Quota exhaustion returns HTTP 429 without retries or a paid fallback.

Create an API key in [Google AI Studio](https://aistudio.google.com/api-keys) using a **Free Tier project with billing disabled**. The model name cannot enforce the project's billing tier: verify it in AI Studio and do not upgrade/link billing. Keep the key in `.env` locally and server environment settings when deployed, never in `EXPO_PUBLIC_*` or app code. Restart Metro after environment changes. Google’s [pricing](https://ai.google.dev/gemini-api/docs/pricing) lists free input/output for this model, with limited quotas and free-tier data use for product improvement. The UI discloses this before external chat.

Verify actual regional/account eligibility and age requirements against [supported regions](https://ai.google.dev/gemini-api/docs/available-regions); Palestine was not listed when checked on 2026-10-02. Do not enable `GEMINI_REGION_CONFIRMED` merely because a server is in another country. The owner explicitly confirmed eligibility and Free Tier on 2026-10-02; local flags are now enabled with the supplied key. Restart the development server to load these private variables. Deployment requires its own server configuration. No conversations are stored on the server. Basic phone/email/token redaction is not a guarantee that user-authored personal data is fully removed.

The server applies a 20-request hourly account limit and a configurable global hourly request limit, a 12-second timeout, bounded text/output and guide fallback. Request limits are not a currency-denominated spending cap; configure the provider's budget controls and measure tokens/quality before activation. The model has no tools capable of paying, booking, cancelling or approving repairs. Current price/status always comes from existing authorized APIs. Evaluate false claims and unsafe advice before enabling the model; system prompts and mocked transport tests alone do not establish model quality.

## Notifications and reminders

Configure Expo project ownership, APNs/FCM credentials and a signed physical-device build. The profile allows explicit device opt-in. `PUSH_ENABLED=false` is the default. Set a server-only `OPERATIONS_CRON_SECRET` of at least 32 characters, and optional `EXPO_PUSH_ACCESS_TOKEN` according to Expo push security setup.

On the deployed host schedule an authenticated POST to `/api/internal/push` every five minutes, with the secret as its Bearer header. The worker queues deduplicated reminders for confirmed appointments within an hour, dispatches committed inbox events, and checks Expo receipts after 15 minutes. It carries generic text only. Tapping opens the current account inbox; authorized inbox entries link to customer details or the provider dashboard. Outbox leases recover crashed workers and retry transient failures with backoff. Delivery is at-least-once and not guaranteed; mixed device failures do not resend successful recipients and need operational review. Missing receipts remain awaiting review. Verify delivery, permission denial, token replacement and background/tap behavior on real devices before activating.

This scheduler has not been provisioned on a production host. In-app notifications work independently of push delivery. Stop external sends by setting `PUSH_ENABLED=false`; the worker can still maintain inbox reminders when scheduled.

## Backups

`npm run db:backup` saves a private consistent snapshot and empty-database restore SQL under ignored `.work/backups`. Backups contain personal data. Do not put them in Git, public artifacts or unprotected file sharing.

Set `BACKUP_ENCRYPTION_KEY` to a randomly generated base64-encoded 32-byte key in the scheduler's private environment. Keep a recoverable copy in a separate secrets store, not beside the backup. `npm run db:backup:encrypted` creates AES-256-GCM `.enc` files and removes only the two plaintext snapshots created by that run after both encrypted files have been written. Existing snapshots are preserved. Partial failure may leave private plaintext locally; inspect it securely.

Provision the production scheduler to run this job daily, copy only `.enc` files to a private backup destination, apply approved retention, and alert on nonzero exit. Prefer managed database point-in-time recovery in addition. Neither the production scheduler nor external backup destination is currently configured.

Use `node --env-file=.env scripts/decrypt-backup.cjs path/to/before-craftly-....sql.enc` to prepare restoration. It writes into ignored `.work/restored`, refuses overwrites and never executes SQL. Rehearse on an empty disposable database, verify counts and representative private JSON records, then arrange controlled recovery. Encrypted backup tests reject tampering and a wrong key.

## Release checks

`npm run launch:check` reports presence of required configuration without printing values and currently exits nonzero because merchant/device/operational gates remain unresolved. Configuration flags do not prove working contracts or live delivery. See `EXECUTION-STATUS-AR.md` and `RELEASE.md` before release.

# Craftly implementation status

## Delivered

Craftly branding, blue design tokens, local optimized service photography, responsive Arabic/English catalog, and removal of the home-page tutorial. First-use teaching is persisted per account; updated legal consent skips the already-completed teaching steps. Policies identify Ahmad Alshakarneh.

Booking now stays in one three-step journey with provider, date/details and review. Authoritative server prices, strict Palestine scheduling, database interval exclusions, stale-response protection and atomic transitions protect bookings. Customer/provider/admin authorization and bounded input validation are enforced on APIs. Support and notifications are in-app.

Automotive includes pickup/repair/return, mobile diagnostics and battery assistance. Vehicle requests record collection/return details and progress. Customer quotation approval is mandatory before repair; declining permits return without repair. Delivery is required before completion. No automotive providers were invented or assigned automatically.

Native Apple sign-in and web Apple OAuth are implemented. Account deletion explicitly requires confirmation, blocks while work is underway, revokes linked Apple authorization before deleting the identity, cancels unfulfilled bookings, removes personal data and prevents stale-session recreation. Partial external failures can be retried safely. Apple integration has mocked cryptographic/revocation tests; live Apple configuration and device verification remain pending.

## Validation and database

TypeScript, zero-warning ESLint and 26 tests pass. Real isolated PostgreSQL tests use production commands and migrations for overlap, ownership, pricing, rollback, quotation consent/decline, delivery, rescheduling/revision checks, private locations/coverage, provider pauses/settings, quotas, reminder deduplication, mocked assistant/push transport, account deletion including new private extensions, retry behavior and backup encryption/tamper rejection. No real account was deleted or real external payment, push or Gemini request submitted during verification.

The experimental connected database was backed up, restored locally and upgraded within the authorized trial implementation. Baseline 0000–0004 and migrations 0005–0009 are recorded with checksums. Original bookings were preserved; fresh pre/post-0009 backups restored successfully with 12 bookings, 8 categories and 24 services. Private backups live under ignored .work/backups, not in source control. Applied SQL files must not be edited. Encrypted backup tools are implemented; production scheduling and an external protected destination are not provisioned.

The final Android/iOS/web export passed, including Hermes bytecode, 28 static routes and 36 API routes. JavaScript export is not a signed native binary or device acceptance test. Browser inspection covered the existing catalog and the newly updated public privacy document. The latest protected flow requires acceptance of legal version 2026-10-02.2; the agent did not accept terms, bypass that gate, submit a booking, or delete an account. New authenticated screen visual acceptance therefore remains pending. Client-boundary and unauthenticated endpoint checks are recorded after the final export below.

The client-boundary scan passed for web and Android/iOS assets, checking both configured secret values and server-only markers without disclosure. Thirteen unauthenticated smoke checks passed with HTTP 401 across account/inbox/support, addresses/assistant/favorites, admin/provider settings, private booking location/payment/reschedule, device registration and the internal worker. The first cold development-server run timed out during concurrent API compilation; after compilation the complete check passed. This is an access smoke test, not a load test or proof of authenticated role isolation beyond the isolated database tests.

The final dependency audit reports 21 findings: 15 moderate, 6 high, no critical. The high chain includes node-forge's new [RSA verification advisory](https://github.com/advisories/GHSA-86w9-cpqp-85rv) in Expo tooling dependencies. No patched node-forge release was listed by the advisory at review time; npm proposes incompatible major changes/downgrades rather than a verified compatible repair. No forced downgrade was applied. Reassess and resolve before commercial launch; a successful export is not a clean security audit. Previously tracked credentials require rotation independently of removing .env from Git.

## Report execution additions

Provider dashboard and enrollment are simplified, approved-provider work settings are editable, and accepted booking price snapshots stay intact. Private GPS/pin locations, maps, saved addresses, coverage checks, rescheduling and favorites are implemented. A server-only Gemini adapter and notification outbox/receipt/reminder worker exist but are disabled pending eligibility, credentials and signed-device verification. Local help and the inbox work independently. Administrative operation counts expose no customer rows or secrets. Payment tables and rules exist; merchant checkout/webhooks/refunds/receipts/settlement are not implemented without actual bank specifications. See [Arabic execution status](EXECUTION-STATUS-AR.md) for remaining technical and operational work and [integration setup](INTEGRATIONS.md) for credentials, scheduling and restoration.

## Maintenance

Domain modules hold business rules; feature modules hold screen state; server actions authenticate and execute commands; migrations enforce database invariants. Comments explain responsibilities and concurrency rather than repeating each line. Client state is account-scoped. Tests run without production secrets.

See RELEASE.md for remaining publication work and ASSETS.md for generated visual sources.

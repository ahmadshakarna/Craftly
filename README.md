# Craftly

Home and vehicle service marketplace for Palestine. Customers browse services, choose approved providers, reserve appointments, follow booking status, review completed work, and submit support requests. Providers apply with prices and weekly availability; administrators review applications and resolve support requests.

The currency is ILS (integer agorot in storage), with appointments interpreted in Asia/Hebron. Appointments currently last **60 minutes**. Location/maps, saved addresses, provider work settings, favorites and rescheduling are implemented. A remote push worker and Gemini adapter are implemented but disabled pending verified configuration. Electronic payment has a schema/domain foundation; a merchant gateway adapter is not implemented. Local help and the in-app inbox work independently of these integrations.

## Local setup

Use Node.js 22 and npm. Install the lockfile with `npm ci`, copy `.env.example` to `.env`, and fill in your own Clerk and Neon configuration. Never commit populated environment files.

```sh
npm ci
npm run check
npm run web
```

Configure Clerk phone sign-in, Google OAuth and the iOS Apple provider as applicable. Phone OTP currently signs in existing phone accounts; Google can create an account through Clerk. Verify redirects on real accounts. Administrator access uses **server-managed Clerk private metadata**: `{ "role": "admin" }`. Client metadata cannot grant that role.

The project remains on Expo SDK 55 with compatible patch updates. The requested SDK 57 documentation was read; a major SDK migration requires native regression testing. React and React DOM 19.2.3 satisfy the installed Clerk peer requirement, so those two patch versions are excluded from Expo's 19.2.0 dependency validation.

## Android emulator development

Start an emulator in Android Studio, then run `npm run android` from the project folder. This builds and installs the development client with the current native dependencies.

After adding native packages or changing native plugins, stop Metro and run:

```sh
npx expo prebuild --platform android --no-install
npm run android
```

For subsequent JavaScript-only changes, use `npx expo start --dev-client --lan` and press `a`. `expo start` alone cannot update the installed native binary. Missing `ExpoPushTokenManager`, `ExpoLocation`, or `RNMapsAirModule` means that binary needs rebuilding; route export and Clerk errors can follow from those failed imports.

On Windows, `--localhost` can bind only to IPv6 while the Android emulator connects over IPv4. Use `--lan`; if the emulator cannot reach the LAN address, its host-computer address is `10.0.2.2` with the same Metro port. Stop unused Metro servers to avoid opening a stale port.

If the emulator shows a black app surface while Metro loads successfully and the accessibility tree contains the page, try Software graphics in Android Studio's Device Manager and a Cold Boot. Pixel_7 on this Windows machine was verified with `hw.gpu.mode=swiftshader`; changing tabs did not resolve the issue. Keep AVD data and avoid Wipe Data. Check an actual screenshot as well as logs before treating startup as verified.

## Architecture

| Directory                                | Responsibility                                                  |
| ---------------------------------------- | --------------------------------------------------------------- |
| src/app                                  | Expo Router screens and API boundaries                          |
| src/features                             | Authentication, onboarding, compact booking, vehicle progress, account deletion and support   |
| src/domain                               | Testable booking rules, state transitions and parsing           |
| src/lib/server                           | Authentication, authorization, database commands and validation |
| src/store                                | Client state with stale-request protection                      |
| src/locales                              | Arabic and English dictionaries                                 |
| src/config, src/theme, src/components/ui | Market defaults and reusable UI                                 |
| drizzle, tests, scripts                  | Versioned migrations, regression tests and tools                |

Keep server modules out of client imports. Identity and prices come from authenticated server context and database records. Comments explain responsibility, concurrency and business rules; maintain them with behavior changes.

## Database setup and migration

`npm run db:migrate` supports an **empty database or one already managed by this runner**. Each migration runs in an atomic Neon HTTP transaction and is recorded with a checksum. Existing databases without its ledger are refused: do not mark migrations applied until the schema has been compared against a staging copy.

Before upgrading an existing database, take a restorable backup, rehearse against staging, check duplicate/overlapping active bookings and invalid prices/statuses/hours, and review the migration baseline. Migration 0005 adds exclusion constraints, checks, indexes and audit events; 0006 adds inbox/support tables and triggers. Incompatible legacy data is rejected rather than deleted.

Do not replace this workflow with `drizzle-kit push`: some rules and triggers are SQL-only. Seed and bulk provider-approval scripts are explicit development utilities, not production maintenance routines. Legacy grocery APIs return HTTP 410.

## Verification

`npm run check` runs TypeScript, ESLint with zero warnings, and Node tests. Database tests use isolated PGlite with actual migrations and production commands, without connecting to Neon. CI runs the same checks without production secrets.

```sh
npm run check
npx expo install --check
npx expo export --platform all
npm run verify:client
```

Passing these checks does not verify Clerk deliveries, production Neon setup, native device behavior, load capacity or store readiness. See docs/IMPLEMENTATION.md for verified work and release dependencies.

## Deployment and operation

Web output is `server`: deploy both client assets and API functions. Keep DATABASE_URL and CLERK_SECRET_KEY in the server environment. Native clients need the real deployed API origin in the Expo Router plugin. Review the existing origin, app identifiers, icons and store branding before release.

Optional EXPO_PUBLIC_SENTRY_DSN enables redacted JavaScript reporting in production. Native crashes and source-map uploads need additional build/account setup. Never use a Sentry authentication token as a public variable. Support is reviewed in-app by administrators; no external email is sent.

Rotate previously tracked secrets independently of removing .env from Git. Configure backups and rehearse restores. Establish cancellation/refund, privacy, service safety and support policies. Complete staging flows for customer/provider/admin accounts and Android/iOS device testing before publishing.

## Craftly release additions

The brand, photo catalog, first-login guide, bilingual legal consent, streamlined booking, automotive quotation/return workflow, Apple sign-in and account deletion are implemented. The report execution adds the simpler provider dashboard/enrollment, work settings, private location/maps, saved addresses, favorites, appointment rescheduling, optional push/reminders and the assistant. Experimental database migrations through 0009 were applied after backup/restore rehearsal. See [Arabic execution status](docs/EXECUTION-STATUS-AR.md), [integration setup](docs/INTEGRATIONS.md), [release checklist](docs/RELEASE.md), [implementation status](docs/IMPLEMENTATION.md) and [asset sources](docs/ASSETS.md). Live payment, missing business details, actual integration credentials, verified store identities, private uploads, production hosting and signed-device acceptance remain publication gates.

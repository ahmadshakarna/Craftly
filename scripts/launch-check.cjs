/** Configuration checks only. Passing these checks does not certify contracts, device behavior or store approval. */
const fs = require("node:fs");
const app = require("../app.json").expo;
const present = (name) => Boolean(process.env[name]?.trim());
const checks = [
  [
    "Production Clerk publishable key",
    process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_"),
  ],
  ["Database connection configured", present("DATABASE_URL")],
  ["iOS bundle identifier recorded", Boolean(app.ios?.bundleIdentifier)],
  ["Android maps key configured", present("GOOGLE_MAPS_ANDROID_API_KEY")],
  [
    "Apple authorization revocation configured",
    [
      "APPLE_TEAM_ID",
      "APPLE_KEY_ID",
      "APPLE_PRIVATE_KEY",
      "APPLE_NATIVE_CLIENT_ID",
    ].every(present),
  ],
  [
    "Push worker enabled with a scheduler credential",
    process.env.PUSH_ENABLED === "true" &&
      (process.env.OPERATIONS_CRON_SECRET?.length ?? 0) >= 32,
  ],
  ["Encrypted backup key configured", present("BACKUP_ENCRYPTION_KEY")],
  ["Client export present", fs.existsSync("dist/client")],
];
for (const [label, ready] of checks)
  console.log(`${ready ? "CONFIGURED" : "PENDING"}: ${label}`);
console.log(
  "PENDING: Payment gateway adapter, merchant contract, refund/settlement policies and sandbox acceptance.",
);
console.log(
  "PENDING: Operator support contacts, production ownership, secret rotation and signed-device acceptance.",
);
console.log(
  process.env.GEMINI_ENABLED === "true"
    ? "REVIEW: Confirm Gemini eligibility, consent, privacy, billing and language evaluation before use."
    : "DISABLED: Gemini; local help remains available.",
);
console.log(
  "Read docs/EXECUTION-STATUS-AR.md and docs/RELEASE.md for the full release gates.",
);
// Mandatory operational gates are unresolved; a deploy pipeline must not treat this run as approval.
process.exitCode = 1;

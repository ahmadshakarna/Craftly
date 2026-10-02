const fs = require("node:fs");
const path = require("node:path");

/** Inspect generated client assets without printing secret values or sending them elsewhere. */
const root = path.resolve("dist/client");
if (!fs.existsSync(root))
  throw new Error("Build the web export before verifying client assets");
const secrets = [
  "CLERK_SECRET_KEY",
  "DATABASE_URL",
  "APPLE_PRIVATE_KEY",
  "GEMINI_API_KEY",
  "OPERATIONS_CRON_SECRET",
  "EXPO_PUSH_ACCESS_TOKEN",
]
  .map((name) => process.env[name])
  .filter((value) => value && value.length > 8);
function inspect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) inspect(file);
    else if (/\.(js|json|html|map|hbc)$/.test(file)) {
      const contents = fs.readFileSync(file, "utf8");
      if (secrets.some((secret) => contents.includes(secret)))
        throw new Error("A server secret was found in a client asset");
      if (
        [
          "@neondatabase/serverless",
          "CLERK_SECRET_KEY",
          "DATABASE_URL",
          "APPLE_PRIVATE_KEY",
          "GEMINI_API_KEY",
          "OPERATIONS_CRON_SECRET",
          "EXPO_PUSH_ACCESS_TOKEN",
          "BACKUP_ENCRYPTION_KEY",
        ].some((marker) => contents.includes(marker))
      )
        throw new Error("A server-only dependency was found in a client asset");
    }
  }
}
inspect(root);
const nativeRoot = path.resolve("dist/_expo/static/js");
if (fs.existsSync(nativeRoot)) inspect(nativeRoot);
console.log(
  `Client boundary check passed (${secrets.length} configured server secrets checked without disclosure).`,
);

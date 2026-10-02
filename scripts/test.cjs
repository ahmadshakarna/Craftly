/** Compile isolated TypeScript modules, then run Node's tests without loading production secrets. */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const output = path.join(root, ".work", "test");
const files = [
  "src/config/market.ts",
  "src/lib/server/reschedule-actions.ts",
  "src/lib/server/reminder-actions.ts",
  "src/domain/payment.ts",
  "src/features/assistant/knowledge.ts",
  "src/lib/server/assistant-actions.ts",
  "src/lib/server/push-actions.ts",
  "src/domain/location.ts",
  "src/features/providers/dashboard-model.ts",
  "src/lib/server/launch-operations.ts",
  "src/config/brand.ts",
  "src/domain/vehicle-job.ts",
  "src/lib/server/vehicle-actions.ts",
  "src/lib/server/account-actions.ts",
  "src/lib/server/account-deletion-data.ts",
  "src/lib/server/account-deletion.ts",
  "src/lib/server/apple-revocation.ts",
  "src/domain/booking-rules.ts",
  "src/domain/booking-status.ts",
  "src/domain/provider-input.ts",
  "src/domain/local-digits.ts",
  "src/lib/server/http.ts",
  "src/lib/api-client.ts",
  "src/locales/en.ts",
  "src/locales/ar.ts",
  "src/lib/server/provider-edits.ts",
  "src/lib/server/customer-operations.ts",
  "src/lib/server/db/schema.ts",
  "src/lib/server/booking-actions.ts",
  "src/lib/server/provider-dashboard-actions.ts",
];
for (const file of files) {
  const target = path.join(output, file.replace(/\.ts$/, ".js"));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const result = ts.transpileModule(
    fs.readFileSync(path.join(root, file), "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
      fileName: file,
    },
  );
  fs.writeFileSync(target, result.outputText);
}
const tests = fs
  .readdirSync(path.join(root, "tests"))
  .filter((file) => file.endsWith(".test.cjs"))
  .map((file) => path.join(root, "tests", file));
const result = spawnSync(process.execPath, ["--test", ...tests], {
  cwd: root,
  stdio: "inherit",
});
process.exit(result.status ?? 1);

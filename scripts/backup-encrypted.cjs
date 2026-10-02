/** Deployment scheduler entry point. Export only encrypted artifacts; keep the key outside the backup destination. */
const fs = require("node:fs"),
  path = require("node:path"),
  { spawnSync } = require("node:child_process");
const { encryptBackup } = require("./backup-crypto.cjs");
try {
  const key = Buffer.from(process.env.BACKUP_ENCRYPTION_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("Missing backup key");
  const directory = path.resolve(__dirname, "../.work/backups");
  fs.mkdirSync(directory, { recursive: true });
  const before = new Set(fs.readdirSync(directory));
  const result = spawnSync(
    process.execPath,
    [path.join(__dirname, "backup.cjs")],
    { stdio: "pipe", cwd: path.resolve(__dirname, ".."), env: process.env },
  );
  if (result.status !== 0) throw new Error("Backup failed");
  const files = fs
    .readdirSync(directory)
    .filter(
      (name) =>
        !before.has(name) && /^before-craftly-[\dTZ-]+\.(json|sql)$/.test(name),
    );
  if (files.length !== 2) throw new Error("Backup inventory mismatch");
  // Exact newly-created files only; existing private snapshots are never removed.
  for (const name of files) {
    const source = path.join(directory, name);
    fs.writeFileSync(
      `${source}.enc`,
      encryptBackup(fs.readFileSync(source), key),
      { flag: "wx" },
    );
  }
  for (const name of files) fs.unlinkSync(path.join(directory, name));
  console.log(
    "Created two encrypted private backup files under .work/backups. Copy .enc files only to your protected backup destination.",
  );
} catch {
  console.error(
    "Encrypted backup failed. Inspect privately; no secret or data was written to the log.",
  );
  process.exitCode = 1;
}

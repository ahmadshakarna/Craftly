/** Restore preparation only: writes plaintext into ignored .work/restored and never executes SQL. */
const fs = require("node:fs"),
  path = require("node:path");
const { decryptBackup } = require("./backup-crypto.cjs");
try {
  const source = path.resolve(process.argv[2] ?? "");
  const name = path.basename(source);
  if (!/^before-craftly-[\dTZ-]+\.(sql|json)\.enc$/.test(name))
    throw new Error("Select an encrypted Craftly snapshot");
  const key = Buffer.from(process.env.BACKUP_ENCRYPTION_KEY ?? "", "base64");
  const plain = decryptBackup(fs.readFileSync(source), key);
  const directory = path.resolve(__dirname, "../.work/restored");
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, name.slice(0, -4)), plain, {
    flag: "wx",
  });
  console.log(
    "Decrypted into ignored .work/restored. Restore SQL only into an empty disposable database and verify it before recovery.",
  );
} catch {
  console.error(
    "Backup decryption failed. Existing files were not overwritten; inspect the key and backup privately.",
  );
  process.exitCode = 1;
}

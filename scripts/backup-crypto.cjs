const {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} = require("node:crypto");
const magic = Buffer.from("CRAFTLY-BACKUP-1\n");
/** Authenticated encryption detects corrupt backups and the wrong restoration key. */
function encryptBackup(bytes, key) {
  if (!Buffer.isBuffer(key) || key.length !== 32)
    throw new Error("A 32-byte backup key is required");
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, nonce);
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([magic, nonce, cipher.getAuthTag(), encrypted]);
}
function decryptBackup(bytes, key) {
  if (
    !Buffer.isBuffer(key) ||
    key.length !== 32 ||
    !bytes.subarray(0, magic.length).equals(magic)
  )
    throw new Error("Invalid backup");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    bytes.subarray(magic.length, magic.length + 12),
  );
  decipher.setAuthTag(bytes.subarray(magic.length + 12, magic.length + 28));
  return Buffer.concat([
    decipher.update(bytes.subarray(magic.length + 28)),
    decipher.final(),
  ]);
}
module.exports = { encryptBackup, decryptBackup };

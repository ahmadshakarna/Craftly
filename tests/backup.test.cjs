const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { randomBytes } = require("node:crypto");
const {
  encryptBackup,
  decryptBackup,
} = require("../scripts/backup-crypto.cjs");
test("encrypted backups round-trip UTF-8 and reject alteration or a different key", () => {
  const key = randomBytes(32),
    plain = Buffer.from("عنوان خاص\nSELECT 'private';"),
    encrypted = encryptBackup(plain, key);
  assert.ok(!encrypted.includes(plain));
  assert.deepEqual(decryptBackup(encrypted, key), plain);
  assert.throws(() => decryptBackup(encrypted, randomBytes(32)));
  const tampered = Buffer.from(encrypted);
  tampered[tampered.length - 1] ^= 1;
  assert.throws(() => decryptBackup(tampered, key));
  assert.throws(() => encryptBackup(plain, Buffer.alloc(8)));
});

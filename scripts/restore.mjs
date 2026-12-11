// Restore an encrypted (or legacy plaintext) SQLite snapshot.
// Requires NUVORA_BACKUP_PASSPHRASE for .db.enc files.
import fs from "node:fs";
import path from "node:path";
import { scryptSync, createDecipheriv } from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const backupDir = path.join(root, "backups");
const dbPath = process.env.NUVORA_DB_PATH || path.join(root, "data", "nuvora.db");
const name = process.argv[2];

if (!name || (!/^nuvora-[\w-]+\.db(\.enc)?$/.test(name))) {
  console.error("Usage: node scripts/restore.mjs nuvora-<timestamp>.db[.enc]");
  process.exit(1);
}
const source = path.join(backupDir, name);
if (!fs.existsSync(source)) {
  console.error("Backup tidak ditemukan:", source);
  process.exit(1);
}

let payload;
if (name.endsWith(".enc")) {
  const passphrase = process.env.NUVORA_BACKUP_PASSPHRASE;
  if (!passphrase) {
    console.error("NUVORA_BACKUP_PASSPHRASE wajib diisi untuk membaca backup terenkripsi.");
    process.exit(1);
  }
  const buf = fs.readFileSync(source);
  if (buf.subarray(0, 7).toString("ascii") !== "NUVORA1") {
    console.error("Format backup tidak dikenal.");
    process.exit(1);
  }
  const salt = buf.subarray(7, 23);
  const iv = buf.subarray(23, 35);
  const tag = buf.subarray(35, 51);
  const body = buf.subarray(51);
  const key = scryptSync(passphrase, salt, 32);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  try {
    payload = Buffer.concat([decipher.update(body), decipher.final()]);
  } catch {
    console.error("Dekripsi gagal: passphrase salah atau file rusak.");
    process.exit(1);
  }
} else {
  payload = fs.readFileSync(source);
}

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
for (const suffix of ["", "-wal", "-shm"]) {
  const p = `${dbPath}${suffix}`;
  if (fs.existsSync(p)) fs.unlinkSync(p);
}
fs.writeFileSync(dbPath, payload);
console.log(`Database dipulihkan dari ${name}.`);

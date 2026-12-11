// Consistent, encrypted SQLite backup using better-sqlite3's online backup API.
// Requires NUVORA_BACKUP_PASSPHRASE. Keeps the 7 most recent snapshots.
import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync, createCipheriv } from "node:crypto";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const dbPath = process.env.NUVORA_DB_PATH || path.join(root, "data", "nuvora.db");
const backupDir = path.join(root, "backups");
const passphrase = process.env.NUVORA_BACKUP_PASSPHRASE;

if (!passphrase) {
  console.error("NUVORA_BACKUP_PASSPHRASE wajib diisi untuk cadangan terenkripsi.");
  process.exit(1);
}
if (!fs.existsSync(dbPath)) {
  console.error("Database tidak ditemukan:", dbPath);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const plainPath = path.join(backupDir, `.nuvora-${stamp}.tmp`);
const target = path.join(backupDir, `nuvora-${stamp}.db.enc`);

const db = new Database(dbPath, { readonly: true });
try {
  await db.backup(plainPath);
} finally {
  db.close();
}

const salt = randomBytes(16);
const iv = randomBytes(12);
const key = scryptSync(passphrase, salt, 32);
const cipher = createCipheriv("aes-256-gcm", key, iv);
const plain = fs.readFileSync(plainPath);
const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
const tag = cipher.getAuthTag();
const magic = Buffer.from("NUVORA1", "ascii");
fs.writeFileSync(target, Buffer.concat([magic, salt, iv, tag, encrypted]));
fs.unlinkSync(plainPath);

const files = fs
  .readdirSync(backupDir)
  .filter((f) => /^nuvora-.*\.db\.enc$/.test(f))
  .map((f) => ({ name: f, time: fs.statSync(path.join(backupDir, f)).mtimeMs }))
  .sort((a, b) => b.time - a.time);
for (const old of files.slice(7)) fs.unlinkSync(path.join(backupDir, old.name));

console.log(`Backup terenkripsi: ${path.relative(root, target)} (${files.length} tersimpan, maks 7).`);

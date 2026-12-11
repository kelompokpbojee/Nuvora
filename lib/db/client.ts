import "server-only";

import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

/**
 * Local SQLite ledger.
 *
 * This is intentionally isolated behind a repository layer (`store.ts`) so the
 * same domain logic can later run on Supabase/PostgreSQL without UI changes.
 * Migrations are idempotent (`CREATE TABLE IF NOT EXISTS`) and applied at boot.
 */

const DB_PATH =
  process.env.NUVORA_DB_PATH ||
  path.join(process.cwd(), "data", "nuvora.db");

function findMigration(): string {
  const candidates = [
    path.join(process.cwd(), "src", "lib", "db", "migrations", "0001_init.sql"),
    path.join(
      process.cwd(),
      "nuvora",
      "src",
      "lib",
      "db",
      "migrations",
      "0001_init.sql",
    ),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    "Migration NUVORA tidak ditemukan. Pastikan src/lib/db/migrations/0001_init.sql ada.",
  );
}

let instance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (instance) return instance;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.exec(fs.readFileSync(findMigration(), "utf8"));
  const stage3 = findMigration().replace("0001_init.sql", "0002_stage3.sql");
  if (fs.existsSync(stage3)) db.exec(fs.readFileSync(stage3, "utf8"));
  const stage4 = findMigration().replace("0001_init.sql", "0004_stage4.sql");
  if (fs.existsSync(stage4)) db.exec(fs.readFileSync(stage4, "utf8"));
  // Idempotent column addition (hot reload re-applies migrations).
  const columns = db.prepare("PRAGMA table_info(transactions)").all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === "version")) {
    db.exec("ALTER TABLE transactions ADD COLUMN version INTEGER NOT NULL DEFAULT 1");
  }
  const stage5 = findMigration().replace("0001_init.sql", "0006_stage5.sql");
  if (fs.existsSync(stage5)) db.exec(fs.readFileSync(stage5, "utf8"));

  const prefColumns = db.prepare("PRAGMA table_info(notification_preferences)").all() as Array<{ name: string }>;
  const newPrefColumns: Record<string, string> = {
    unusual_expense: "INTEGER NOT NULL DEFAULT 1",
    saving_reminder: "INTEGER NOT NULL DEFAULT 1",
    sync_status: "INTEGER NOT NULL DEFAULT 1",
    frequency: "TEXT NOT NULL DEFAULT 'harian'",
    quiet_start: "TEXT",
    quiet_end: "TEXT",
  };
  for (const [name, definition] of Object.entries(newPrefColumns)) {
    if (!prefColumns.some((c) => c.name === name)) {
      db.exec(`ALTER TABLE notification_preferences ADD COLUMN ${name} ${definition}`);
    }
  }

  instance = db;
  return db;
}

/** Run a write inside an IMMEDIATE transaction (serialized writers). */
export function withTransaction<T>(fn: () => T): T {
  const db = getDb();
  return db.transaction(fn).immediate();
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function newId(prefix = ""): string {
  return prefix + globalThis.crypto.randomUUID();
}

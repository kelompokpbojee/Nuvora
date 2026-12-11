import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const dbPath = path.join(root, "data", "nuvora.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.exec("CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY, amount INTEGER NOT NULL)");
db.prepare("INSERT OR REPLACE INTO transactions (id, amount) VALUES ('t1', 1000), ('t2', 2000)").run();
console.log("DB uji siap:", db.prepare("SELECT count(*) c FROM transactions").get().c);
db.close();

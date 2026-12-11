// Read-only check of Supabase schema readiness. Does not print secrets.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  fs.readFileSync(path.join(here, "..", ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const checks = [
  ["migration.sql: transactions", "transactions", "id"],
  ["migration-stage4.sql: kolom version", "transactions", "version"],
  ["migration-stage3.sql: category_rules", "category_rules", "id"],
  ["migration-stage3.sql: import_batches", "import_batches", "id"],
  ["migration-stage4.sql: sync_operations", "sync_operations", "id"],
  ["migration-stage5.sql: ai_usage", "ai_usage", "user_id"],
  ["migration-stage5.sql: preferensi unusual_expense", "notification_preferences", "unusual_expense"],
];

for (const [label, table, column] of checks) {
  const { error } = await admin.from(table).select(column).limit(1);
  console.log(`${error ? "MISSING" : "OK     "}  ${label}${error ? ` -> ${error.message}` : ""}`);
}

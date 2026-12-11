// Generates src/lib/db/store.ts: an async, typed dispatcher selecting between
// SQLite and Supabase repository implementations at runtime.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const dir = path.join(root, "src", "lib", "db");
const sources = [
  { file: "sqlite-store.ts", impl: "sqlite", supabase: "supabase" },
  { file: "sqlite-stage3-store.ts", impl: "sqliteStage3", supabase: "supabaseStage3" },
  { file: "sqlite-stage4-store.ts", impl: "sqliteStage4", supabase: "supabaseStage4" },
  { file: "sqlite-stage5-store.ts", impl: "sqliteStage5", supabase: "supabaseStage5" },
];

const header = `import "server-only";

import * as sqlite from "./sqlite-store";
import * as supabase from "./supabase-store";
import * as sqliteStage3 from "./sqlite-stage3-store";
import * as supabaseStage3 from "./supabase-stage3-store";
import * as sqliteStage4 from "./sqlite-stage4-store";
import * as supabaseStage4 from "./supabase-stage4-store";
import * as sqliteStage5 from "./sqlite-stage5-store";
import * as supabaseStage5 from "./supabase-stage5-store";
import { isSupabase } from "./driver";

/** Repository dispatcher. All calls are async; the driver is chosen at runtime. */
const sqliteImpl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabase as any)
  : (sqlite as any);
const stage3Impl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabaseStage3 as any)
  : (sqliteStage3 as any);
const stage4Impl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabaseStage4 as any)
  : (sqliteStage4 as any);
const stage5Impl: Record<string, (...args: any[]) => any> = isSupabase()
  ? (supabaseStage5 as any)
  : (sqliteStage5 as any);
`;

const wrappers = [];
for (const source of sources) {
  const text = fs.readFileSync(path.join(dir, source.file), "utf8");
  const names = [...text.matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
  const stage = source.file.match(/stage(\d)/)?.[1];
  const impl = stage === "3" ? "stage3Impl" : stage === "4" ? "stage4Impl" : stage === "5" ? "stage5Impl" : "sqliteImpl";
  const base = stage === "3" ? "sqliteStage3" : stage === "4" ? "sqliteStage4" : stage === "5" ? "sqliteStage5" : "sqlite";
  for (const name of names) {
    wrappers.push(
      `export const ${name} = async (\n` +
        `  ...args: Parameters<typeof ${base}.${name}>\n` +
        `): Promise<Awaited<ReturnType<typeof ${base}.${name}>>> =>\n` +
        `  ${impl}.${name}(...args);\n`,
    );
  }
  console.log(`${source.file}: ${names.length} wrappers`);
}

const footer = `
export { SYSTEM_CATEGORIES } from "./sqlite-store";
export type { TxFilters, NewTransaction } from "./sqlite-store";
export type {
  CategoryRule, NewCategoryRule, ImportBatch, ImportRowRecord,
  RecurringTransaction, NewRecurring, ExecutionLog, Frequency,
} from "./sqlite-stage3-store";
export type { SyncOperation } from "./sqlite-stage4-store";
export type {
  SavingsGoal, SavingsContribution, NotificationPreferences, AiUsage,
} from "./sqlite-stage5-store";
`;

fs.writeFileSync(path.join(dir, "store.ts"), header + "\n" + wrappers.join("\n") + footer);

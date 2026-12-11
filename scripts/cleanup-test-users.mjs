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

const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
if (error) throw error;
const targets = data.users.filter((u) =>
  u.email === "demo@nuvora.id" ||
  /^(ui-|reg-|e2e-|e2es-|e2es2-)[\w-]+@nuvora\.id$/.test(u.email ?? ""),
);
for (const user of targets) {
  await admin.auth.admin.deleteUser(user.id);
}
console.log(`Dihapus ${targets.length} user uji.`);

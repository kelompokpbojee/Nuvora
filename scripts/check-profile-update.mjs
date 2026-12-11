import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  fs.readFileSync(path.join(here, "..", ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);
const base = "http://localhost:3000";
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const email = `prof-${Date.now()}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true,
  user_metadata: { full_name: "Nama Lama" },
});
if (created.error) throw created.error;
const userId = created.data.user.id;
function cookiesFrom(res) {
  const out = [];
  for (const line of res.headers.getSetCookie?.() ?? []) {
    for (const m of line.matchAll(/([^;,=\s]+)=([^;]*)/g)) if (m[1].startsWith("sb-")) out.push(`${m[1]}=${m[2]}`);
  }
  return out.join("; ");
}
async function api(method, p, body, cookie) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}${p}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, json, cookie: cookiesFrom(res) };
}
let pass = 0, fail = 0;
const check = (n, ok, d = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}${ok ? "" : "  " + d}`); ok ? pass++ : fail++; };

let r = await api("POST", "/api/auth/login", { email, password: "Rahasia123" });
const cookie = r.cookie;
await api("POST", "/api/auth/onboarding", { goal: null }, cookie);
r = await api("PATCH", "/api/profile", {
  displayName: "Nama Baru", financialGoal: "Dana darurat 6 bulan",
}, cookie);
check("PATCH profil", r.status === 200, JSON.stringify(r.json));
check("nama tersimpan", r.json?.preferences?.displayName === "Nama Baru", JSON.stringify(r.json));
check("tujuan tersimpan", r.json?.preferences?.financialGoal === "Dana darurat 6 bulan", JSON.stringify(r.json));
r = await api("GET", "/api/profile", undefined, cookie);
check("GET konsisten", r.json?.user?.fullName === "Nama Baru" && r.json?.user?.financialGoal === "Dana darurat 6 bulan", JSON.stringify(r.json?.user));
r = await api("PATCH", "/api/profile", { financialGoal: null }, cookie);
check("tujuan bisa dihapus", r.json?.preferences?.financialGoal === null, JSON.stringify(r.json));

await admin.auth.admin.deleteUser(userId);
console.log(`TOTAL: ${pass} lulus, ${fail} gagal`);
if (fail) process.exit(1);

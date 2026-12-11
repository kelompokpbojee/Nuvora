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
const email = `filter-${Date.now()}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true,
  user_metadata: { full_name: "Cek Filter" },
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
r = await api("POST", "/api/accounts", { name: "Akun A", type: "cash", openingBalance: "0", institution: null, note: null }, cookie);
console.log("account", r.status, JSON.stringify(r.json).slice(0, 200));
const acc = r.json?.account?.id;
for (const [amount, desc, date] of [
  ["100000", "Kecil", "2026-10-01"], ["300000", "Sedang", "2026-10-02"], ["200000", "Besar", "2026-10-03"],
]) {
  const made = await api("POST", "/api/transactions", {
    type: "expense", amount, description: desc, accountId: acc, categoryId: null,
    occurredAt: `${date}T12:00:00+07:00`, paymentMethod: null, note: null, status: "completed",
  }, cookie);
  console.log("create", desc, made.status, JSON.stringify(made.json).slice(0, 160));
}
r = await api("GET", "/api/transactions?sort=amount_desc", undefined, cookie);
check("sort nominal terbesar", r.json?.transactions?.[0]?.description === "Sedang", JSON.stringify(r.json?.transactions?.map((t) => t.description)));
r = await api("GET", "/api/transactions?sort=amount_asc", undefined, cookie);
check("sort nominal terkecil", r.json?.transactions?.[0]?.description === "Kecil", JSON.stringify(r.json?.transactions?.map((t) => t.description)));
r = await api("GET", "/api/transactions?sort=oldest", undefined, cookie);
check("sort terlama", r.json?.transactions?.[0]?.description === "Kecil", JSON.stringify(r.json?.transactions?.map((t) => t.description)));
r = await api("GET", "/api/transactions?from=2026-10-02&to=2026-10-03", undefined, cookie);
check("filter tanggal", r.json?.transactions?.length === 2, JSON.stringify(r.json?.transactions?.length));
r = await api("GET", `/api/transactions?accountId=${acc}`, undefined, cookie);
check("filter akun", r.json?.transactions?.length === 3, JSON.stringify(r.json?.transactions?.length));
r = await api("GET", "/api/transactions?limit=2&offset=2", undefined, cookie);
check("pagination offset", r.json?.transactions?.length === 1, JSON.stringify(r.json?.transactions?.length));
await admin.auth.admin.deleteUser(userId);
console.log(`TOTAL: ${pass} lulus, ${fail} gagal`);
if (fail) process.exit(1);

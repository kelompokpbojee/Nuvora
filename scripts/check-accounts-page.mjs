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
const email = `acc-${Date.now()}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true, user_metadata: { full_name: "Cek Akun" },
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
r = await api("POST", "/api/accounts", { name: "Dompet Aktif", type: "cash", openingBalance: "1000000", institution: null, note: null }, cookie);
const active = r.json?.account?.id;
r = await api("POST", "/api/accounts", { name: "Dompet Arsip", type: "bank", openingBalance: "500000", institution: null, note: null }, cookie);
const archivedId = r.json?.account?.id;
await api("POST", "/api/accounts", { name: "Dompet Tujuan", type: "ewallet", openingBalance: "0", institution: null, note: null }, cookie);
await api("POST", "/api/transactions", {
  type: "expense", amount: "50000", description: "Di dompet aktif", accountId: active,
  categoryId: null, occurredAt: "2026-10-01T12:00:00+07:00", paymentMethod: null, note: null, status: "completed",
}, cookie);
await api("POST", "/api/transactions", {
  type: "expense", amount: "70000", description: "Di dompet lain", accountId: archivedId,
  categoryId: null, occurredAt: "2026-10-02T12:00:00+07:00", paymentMethod: null, note: null, status: "completed",
}, cookie);
await api("POST", "/api/transfers", {
  fromAccountId: active, toAccountId: archivedId, amount: "100000",
  description: "Pindah dana", occurredAt: "2026-10-03T12:00:00+07:00",
}, cookie);
await api("DELETE", `/api/accounts/${archivedId}`, undefined, cookie);

r = await api("GET", "/api/accounts", undefined, cookie);
check("daftar aktif", (r.json?.accounts ?? []).length === 2, JSON.stringify(r.json?.accounts?.map((a) => a.name)));
check("daftar arsip", (r.json?.archived ?? []).some((a) => a.id === archivedId), JSON.stringify(r.json?.archived));
r = await api("GET", "/api/transfers", undefined, cookie);
check("transfer tercatat", (r.json?.transfers ?? []).length === 1, JSON.stringify(r.json?.transfers));
r = await api("GET", `/api/transactions?accountId=${active}`, undefined, cookie);
check("filter akun di transaksi", (r.json?.transactions ?? []).length === 1 && r.json.transactions[0].description === "Di dompet aktif", JSON.stringify(r.json?.transactions));

await admin.auth.admin.deleteUser(userId);
console.log(`TOTAL: ${pass} lulus, ${fail} gagal`);
if (fail) process.exit(1);

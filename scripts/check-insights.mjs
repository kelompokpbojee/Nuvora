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
const email = `ins-${Date.now()}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true, user_metadata: { full_name: "Cek Insights" },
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
r = await api("POST", "/api/accounts", { name: "Akun Insights", type: "cash", openingBalance: "0", institution: null, note: null }, cookie);
const acc = r.json?.account?.id;
for (const [amount, date] of [["100000", "2026-11-02"], ["150000", "2026-11-09"], ["120000", "2026-11-16"], ["900000", "2026-11-23"]]) {
  await api("POST", "/api/transactions", {
    type: "expense", amount, description: "Belanja", accountId: acc, categoryId: null,
    occurredAt: `${date}T12:00:00+07:00`, paymentMethod: null, note: null, status: "completed",
  }, cookie);
}
await api("POST", "/api/recurring", {
  type: "expense", amount: "500000", description: "Sewa", accountId: acc,
  categoryId: null, frequency: "monthly", startDate: "2026-12-20", endDate: null,
}, cookie);
const now = new Date();
await api("POST", "/api/budgets", {
  name: "Makan", amount: "1000000", period: "monthly",
  startDate: `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-01`,
  endDate: `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-28`,
  categoryId: null, alert50: true, alert80: true, alert100: true,
}, cookie);

r = await api("GET", "/api/insights", undefined, cookie);
const d = r.json;
check("endpoint 200", r.status === 200, JSON.stringify(d).slice(0, 200));
check("hasData", d?.hasData === true, JSON.stringify(d?.hasData));
check("tren mingguan 7 titik", d?.weekly?.length === 7, JSON.stringify(d?.weekly?.length));
check("pengeluaran tidak biasa terdeteksi", (d?.unusual ?? []).length >= 1, JSON.stringify(d?.unusual));
check("ringkasan berulang", d?.recurring?.count === 1 && d?.recurring?.monthlyTotal === 500000, JSON.stringify(d?.recurring));
check("ringkasan anggaran", d?.budget?.count === 1, JSON.stringify(d?.budget));
check("saran penghematan", (d?.savings ?? []).length >= 1, JSON.stringify(d?.savings));

await admin.auth.admin.deleteUser(userId);
console.log(`TOTAL: ${pass} lulus, ${fail} gagal`);
if (fail) process.exit(1);

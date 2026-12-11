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
const email = `hist-${Date.now()}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true, user_metadata: { full_name: "Cek Historis" },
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
r = await api("POST", "/api/accounts", { name: "Akun Historis", type: "cash", openingBalance: "0", institution: null, note: null }, cookie);
const acc = r.json?.account?.id;
r = await api("POST", "/api/budgets", {
  name: "Anggaran Lama", amount: "1000000", period: "monthly",
  startDate: "2026-09-01", endDate: "2026-09-30", categoryId: null,
  alert50: true, alert80: true, alert100: true,
}, cookie);
const budgetId = r.json?.budget?.id;
check("anggaran dibuat", r.status === 201, JSON.stringify(r.json));
await api("POST", "/api/transactions", {
  type: "expense", amount: "600000", description: "Belanja September", accountId: acc,
  categoryId: null, occurredAt: "2026-09-10T12:00:00+07:00",
  paymentMethod: null, note: null, status: "completed",
}, cookie);
r = await api("DELETE", `/api/budgets/${budgetId}`, undefined, cookie);
check("anggaran diarsipkan", r.status === 200, JSON.stringify(r.json));

r = await api("GET", "/api/budgets", undefined, cookie);
check("daftar aktif tidak memuat arsip", (r.json?.budgets ?? []).every((b) => b.id !== budgetId), JSON.stringify(r.json));
check("endpoint mengembalikan arsip", (r.json?.archived ?? []).some((b) => b.id === budgetId), JSON.stringify(r.json?.archived));

r = await api("GET", "/api/budgets/history", undefined, cookie);
const h = r.json?.history?.[0];
check("historis tersedia", r.status === 200 && !!h, JSON.stringify(r.json));
check("historis terpakai 600.000", h?.spent === 600000, JSON.stringify(h));
check("historis persentase 60", h?.usedPercent === 60, JSON.stringify(h?.usedPercent));

await admin.auth.admin.deleteUser(userId);
console.log(`TOTAL: ${pass} lulus, ${fail} gagal`);
if (fail) process.exit(1);

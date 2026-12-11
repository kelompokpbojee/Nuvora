// Creates a demo Supabase user with sample data for visual review.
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
const email = "demo@nuvora.id";
const password = "Rahasia123";

const list = await admin.auth.admin.listUsers({ perPage: 1000 });
for (const u of list.data.users.filter((u) => u.email === email)) {
  await admin.auth.admin.deleteUser(u.id);
}
const created = await admin.auth.admin.createUser({
  email, password, email_confirm: true, user_metadata: { full_name: "Demo NUVORA" },
});
if (created.error) throw created.error;

function cookiesFrom(res) {
  const out = [];
  for (const line of res.headers.getSetCookie?.() ?? []) {
    for (const m of line.matchAll(/([^;,=\s]+)=([^;]*)/g)) {
      if (m[1].startsWith("sb-")) out.push(`${m[1]}=${m[2]}`);
    }
  }
  return out.join("; ");
}
async function api(method, p, body, cookie) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}${p}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, json, cookie: cookiesFrom(res) };
}

let r = await api("POST", "/api/auth/login", { email, password });
const cookie = r.cookie;
await api("POST", "/api/auth/onboarding", { goal: null }, cookie);
r = await api("POST", "/api/accounts", {
  name: "Dompet Utama", type: "cash", openingBalance: "5000000", institution: null, note: null,
}, cookie);
const acc = r.json?.account?.id;
const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
await api("POST", "/api/transactions", {
  type: "income", amount: "3000000", description: "Gaji bulanan", accountId: acc,
  categoryId: null, occurredAt: new Date().toISOString(),
  paymentMethod: null, note: null, status: "completed",
}, cookie);
await api("POST", "/api/transactions", {
  type: "expense", amount: "450000", description: "Belanja mingguan", accountId: acc,
  categoryId: null, occurredAt: new Date().toISOString(),
  paymentMethod: "QRIS", note: null, status: "completed",
}, cookie);
await api("POST", "/api/recurring", {
  type: "expense", amount: "1200000", description: "Sewa kontrakan", accountId: acc,
  categoryId: null, frequency: "monthly", startDate: soon, endDate: null,
}, cookie);
await api("POST", "/api/goals", {
  name: "Dana darurat", targetAmount: "10000000",
  targetDate: new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10),
}, cookie);
await api("POST", "/api/notifications/generate", undefined, cookie);
console.log(JSON.stringify({ email, password }));

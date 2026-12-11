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
const email = `dash-${Date.now()}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true,
  user_metadata: { full_name: "Cek Dasbor" },
});
if (created.error) throw created.error;
const userId = created.data.user.id;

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

let r = await api("POST", "/api/auth/login", { email, password: "Rahasia123" });
const cookie = r.cookie;
console.log("login:", r.status);
await api("POST", "/api/auth/onboarding", { goal: null }, cookie);
r = await api("POST", "/api/accounts", {
  name: "Dompet", type: "cash", openingBalance: "1000000", institution: null, note: null,
}, cookie);
const acc = r.json?.account?.id;
const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
await api("POST", "/api/recurring", {
  type: "expense", amount: "100000", description: "Sewa", accountId: acc,
  categoryId: null, frequency: "monthly", startDate: soon, endDate: null,
}, cookie);
await api("POST", "/api/goals", {
  name: "Dana darurat", targetAmount: "1000000",
  targetDate: new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10),
}, cookie);
r = await api("POST", "/api/notifications/generate", undefined, cookie);
console.log("notifikasi dibuat:", r.json?.created);

r = await api("GET", "/api/dashboard", undefined, cookie);
const d = r.json;
console.log("dashboard:", r.status);
console.log("upcoming:", JSON.stringify(d?.upcoming));
console.log("alerts:", JSON.stringify(d?.alerts));
const ok = Array.isArray(d?.upcoming) && d.upcoming.some((u) => u.kind === "recurring")
  && Array.isArray(d?.alerts) && d.alerts.length > 0;
console.log(ok ? "CEK DASBOR LULUS" : "CEK DASBOR GAGAL");
await admin.auth.admin.deleteUser(userId);
if (!ok) process.exit(1);

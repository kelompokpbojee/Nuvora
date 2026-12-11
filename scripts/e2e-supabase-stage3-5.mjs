// Supabase verification for Stage 3-5 features (no signup emails).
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
const base = "http://localhost:3000";
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
let pass = 0, fail = 0;
function check(name, ok, detail = "") {
  if (ok) { console.log(`  PASS  ${name}`); pass++; }
  else { console.log(`  FAIL  ${name}  ${detail}`); fail++; }
}
function cookiesFrom(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  const parts = [];
  for (const line of raw) {
    for (const m of line.matchAll(/([^;,=\s]+)=([^;]*)/g)) {
      if (m[1].startsWith("sb-")) parts.push(`${m[1]}=${m[2]}`);
    }
  }
  return parts.join("; ");
}
async function api(method, p, body, cookie) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}${p}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json, cookie: cookiesFrom(res), headers: res.headers };
}

const stamp = Date.now();
const email = `s35-${stamp}@nuvora.id`;
const created = await admin.auth.admin.createUser({
  email, password: "Rahasia123", email_confirm: true,
  user_metadata: { full_name: "E2E Stage 3-5" },
});
check("user uji dibuat", !created.error, created.error?.message ?? "");
const userId = created.data.user.id;
let r = await api("POST", "/api/auth/login", { email, password: "Rahasia123" });
const cookie = r.cookie;
check("login", r.status === 200, JSON.stringify(r.json));
await api("POST", "/api/auth/onboarding", { goal: null }, cookie);

r = await api("POST", "/api/accounts", {
  name: "Dompet S35", type: "cash", openingBalance: "1000000",
  institution: null, note: null,
}, cookie);
const acc = r.json?.account?.id;
check("buat akun", r.status === 201 && !!acc, JSON.stringify(r.json));

r = await api("GET", "/api/categories", undefined, cookie);
const food = r.json?.categories?.find((c) => c.name === "Makanan & Minuman")?.id;
check("kategori bawaan (trigger signup)", !!food, JSON.stringify(r.json).slice(0, 200));

console.log("\n== Tahap 3 ==");
r = await api("POST", "/api/rules", {
  name: "Kopi", matchType: "contains", pattern: "kopi", categoryId: food, priority: 10,
}, cookie);
check("aturan dibuat", r.status === 201, JSON.stringify(r.json));
r = await api("POST", "/api/transactions", {
  type: "expense", amount: "25000", description: "Kopi pagi", accountId: acc,
  categoryId: null, occurredAt: "2026-10-01T12:00:00+07:00",
  paymentMethod: null, note: null, status: "completed",
}, cookie);
check("kategori otomatis dari aturan", r.json?.transaction?.categoryId === food, JSON.stringify(r.json));

const start = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
r = await api("POST", "/api/recurring", {
  type: "expense", amount: "50000", description: "Sewa", accountId: acc,
  categoryId: null, frequency: "daily", startDate: start, endDate: null,
}, cookie);
check("jadwal berulang dibuat", r.status === 201, JSON.stringify(r.json));
const rec = r.json?.recurring?.id;
r = await api("POST", "/api/recurring/execute", undefined, cookie);
check("eksekusi berulang", r.json?.processed >= 3, JSON.stringify(r.json));
r = await api("POST", "/api/recurring/execute", undefined, cookie);
check("tidak ada duplikat eksekusi", r.json?.processed === 0, JSON.stringify(r.json));

const csv = "tanggal,deskripsi,nominal,jenis\n2026-09-01,Belanja impor,150000,pengeluaran";
r = await api("POST", "/api/imports", {
  consent: true, filename: "contoh.csv", csv, defaultAccountId: acc,
}, cookie);
check("pratinjau CSV", r.json?.preview?.length === 1, JSON.stringify(r.json));
const batchId = r.json?.batch?.id;
r = await api("POST", `/api/imports/${batchId}/commit`, { rows: r.json?.preview ?? [] }, cookie);
check("commit impor", r.json?.imported === 1, JSON.stringify(r.json));

console.log("\n== Tahap 4 ==");
r = await api("GET", "/api/health");
check("health supabase", r.json?.driver === "supabase", JSON.stringify(r.json));
r = await api("POST", "/api/sync", {
  operations: [{
    kind: "transaction.create", clientId: `sync-${stamp}`,
    payload: {
      type: "expense", amount: "30000", description: "Sinkron", accountId: acc,
      categoryId: null, occurredAt: "2026-09-02T12:00:00+07:00",
      paymentMethod: null, note: null, status: "completed",
    },
  }],
}, cookie);
check("sinkronisasi", r.json?.results?.[0]?.status === "synced", JSON.stringify(r.json));
r = await api("POST", "/api/sync", {
  operations: [{
    kind: "transaction.create", clientId: `sync-${stamp}`,
    payload: {
      type: "expense", amount: "30000", description: "Sinkron", accountId: acc,
      categoryId: null, occurredAt: "2026-09-02T12:00:00+07:00",
      paymentMethod: null, note: null, status: "completed",
    },
  }],
}, cookie);
check("idempotensi sinkronisasi", r.json?.results?.[0]?.status === "cached", JSON.stringify(r.json));

console.log("\n== Tahap 5 ==");
r = await api("POST", "/api/goals", {
  name: "Dana darurat", targetAmount: "1000000", targetDate: null,
}, cookie);
const goal = r.json?.goal?.id;
check("target dibuat", r.status === 201 && !!goal, JSON.stringify(r.json));
r = await api("POST", `/api/goals/${goal}/contributions`, {
  amount: "200000", note: null, kind: "verified_transfer",
}, cookie);
check("kontribusi dicatat", r.status === 201, JSON.stringify(r.json));
r = await api("GET", "/api/goals", undefined, cookie);
check("progres target", r.json?.goals?.[0]?.progress?.saved === 200000, JSON.stringify(r.json));

r = await api("PATCH", "/api/notifications/preferences", { budgetAlerts: true }, cookie);
check("preferensi notifikasi", r.status === 200, JSON.stringify(r.json));
r = await api("POST", "/api/notifications/generate", undefined, cookie);
check("generate notifikasi", r.status === 200, JSON.stringify(r.json));

r = await api("POST", "/api/ai/query", { question: "Berapa pengeluaran saya bulan ini?" }, cookie);
check("AI fallback", r.json?.source === "fallback" && !!r.json?.answer, JSON.stringify(r.json));
r = await api("GET", "/api/ai/status", undefined, cookie);
check("status AI", r.status === 200, JSON.stringify(r.json));

console.log("\n== Tahap 6 ==");
r = await fetch(`${base}/api/reports?kind=monthly&format=csv`, { headers: { Cookie: cookie } });
const csvText = await r.text();
check("laporan CSV", r.status === 200 && csvText.includes("Mata uang: IDR"), csvText.slice(0, 120));
r = await fetch(`${base}/api/reports?kind=monthly&format=pdf`, { headers: { Cookie: cookie } });
const pdf = Buffer.from(await r.arrayBuffer());
check("laporan PDF", r.status === 200 && pdf.toString("latin1").startsWith("%PDF"), `status=${r.status}`);

await admin.auth.admin.deleteUser(userId);
console.log("User uji dihapus dari Supabase.");
console.log(`\nTOTAL: ${pass} lulus, ${fail} gagal`);
if (fail > 0) process.exit(1);

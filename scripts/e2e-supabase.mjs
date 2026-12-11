// NUVORA — Supabase-mode E2E without signup emails.
// Creates test users via the service-role Admin API (local test only), then
// verifies all financial flows through the real HTTP API with RLS enabled.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const here = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(here, "..", ".env.local");
const env = Object.fromEntries(
  fs.readFileSync(envPath, "utf8")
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

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) {
    console.log(`  PASS  ${name}`);
    pass++;
  } else {
    console.log(`  FAIL  ${name}  ${detail}`);
    fail++;
  }
}

function cookiesFrom(response) {
  const raw = response.headers.getSetCookie?.() ?? [];
  const parts = [];
  for (const line of raw) {
    for (const m of line.matchAll(/([^;,=\s]+)=([^;]*)/g)) {
      if (m[1].startsWith("sb-")) parts.push(`${m[1]}=${m[2]}`);
    }
  }
  return parts.join("; ");
}

async function api(method, urlPath, body, cookie, idem) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  if (idem) headers["Idempotency-Key"] = idem;
  const res = await fetch(`${base}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json, cookie: cookiesFrom(res) };
}

const stamp = Date.now();
const email = `e2es-${stamp}@nuvora.id`;
const password = "Rahasia123";

console.log("\n== 0. Buat user uji via Admin API ==");
const { data, error } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { full_name: "E2E Supabase" },
});
check("user dibuat & terkonfirmasi", !error && !!data.user, error?.message ?? "");
const userId = data.user?.id;

console.log("\n== 1. Login lewat aplikasi ==");
let r = await api("POST", "/api/auth/login", { email, password });
const cookie = r.cookie;
check("login 200", r.status === 200, JSON.stringify(r.json));
check("cookie Supabase diterima", cookie.includes("sb-"), cookie.slice(0, 60));

r = await api("POST", "/api/auth/onboarding", { goal: "tracking" }, cookie);
check("onboarding", r.status === 200, JSON.stringify(r.json));

console.log("\n== 2. Akun ==");
r = await api("POST", "/api/accounts", {
  name: "Dompet Utama", type: "cash", openingBalance: "2000000",
  institution: null, note: null,
}, cookie);
const acc1 = r.json?.account?.id;
check("buat akun 1", r.status === 201 && !!acc1, JSON.stringify(r.json));

r = await api("POST", "/api/accounts", {
  name: "Rekening Bank", type: "bank", openingBalance: "0",
  institution: "BCA", note: null,
}, cookie);
const acc2 = r.json?.account?.id;
check("buat akun 2", r.status === 201 && !!acc2, JSON.stringify(r.json));

r = await api("GET", "/api/accounts", undefined, cookie);
check("daftar 2 akun", r.json?.accounts?.length === 2, JSON.stringify(r.json));

console.log("\n== 3. Transaksi ==");
r = await api("POST", "/api/transactions", {
  type: "income", amount: "3000000", description: "Gaji bulanan",
  accountId: acc1, categoryId: null, occurredAt: "2026-06-10T12:00:00+07:00",
  paymentMethod: "Transfer", note: null, status: "completed",
}, cookie);
check("catat pemasukan 3jt", r.status === 201, JSON.stringify(r.json));

r = await api("POST", "/api/transactions", {
  type: "expense", amount: "1500000", description: "Belanja bulanan",
  accountId: acc1, categoryId: null, occurredAt: "2026-06-11T12:00:00+07:00",
  paymentMethod: "QRIS", note: null, status: "completed",
}, cookie);
const txExpense = r.json?.transaction?.id;
check("catat pengeluaran 1,5jt", r.status === 201, JSON.stringify(r.json));

r = await api("POST", "/api/transactions", {
  type: "expense", amount: "999999", description: "Transaksi pending",
  accountId: acc1, categoryId: null, occurredAt: "2026-06-12T12:00:00+07:00",
  paymentMethod: null, note: null, status: "pending",
}, cookie);
check("transaksi pending diterima", r.status === 201, JSON.stringify(r.json));

console.log("\n== 4. Dasbor: saldo eksak ==");
r = await api("GET", "/api/dashboard?year=2026&month=6", undefined, cookie);
const d = r.json;
check("total saldo = 3.500.000", d?.summary?.totalBalance === 3500000, `actual=${d?.summary?.totalBalance}`);
check("pemasukan = 3.000.000", d?.summary?.totalIncome === 3000000, `actual=${d?.summary?.totalIncome}`);
check("pengeluaran = 1.500.000", d?.summary?.totalExpense === 1500000, `actual=${d?.summary?.totalExpense}`);
check("arus kas bersih = 1.500.000", d?.summary?.netCashFlow === 1500000, `actual=${d?.summary?.netCashFlow}`);
check("pending tidak dihitung", d?.summary?.transactionCount === 2, `actual=${d?.summary?.transactionCount}`);

console.log("\n== 5. Transfer internal (RPC) ==");
r = await api("POST", "/api/transfers", {
  fromAccountId: acc1, toAccountId: acc2, amount: "500000",
  description: "Pindah ke bank", occurredAt: "2026-06-13T12:00:00+07:00",
}, cookie);
check("transfer berhasil", r.status === 201, JSON.stringify(r.json));

r = await api("GET", "/api/dashboard?year=2026&month=6", undefined, cookie);
check("total saldo tidak berubah", r.json?.summary?.totalBalance === 3500000, `actual=${r.json?.summary?.totalBalance}`);
const b1 = r.json?.accounts?.find((a) => a.id === acc1)?.balance;
const b2 = r.json?.accounts?.find((a) => a.id === acc2)?.balance;
check("saldo sumber -500rb", b1 === 3000000, `actual=${b1}`);
check("saldo tujuan +500rb", b2 === 500000, `actual=${b2}`);

console.log("\n== 6. Refund sebagian (RPC) ==");
r = await api("POST", "/api/refunds", {
  originalTxId: txExpense, amount: "500000", reason: "Barang cacat",
}, cookie);
check("refund 500rb berhasil", r.status === 201, JSON.stringify(r.json));

r = await api("POST", "/api/refunds", {
  originalTxId: txExpense, amount: "1200000", reason: "Refund berlebih",
}, cookie);
check("refund berlebih ditolak", r.status === 409, `status=${r.status} ${JSON.stringify(r.json)}`);

r = await api("GET", "/api/dashboard?year=2026&month=6", undefined, cookie);
check("pengeluaran efektif = 1.000.000", r.json?.summary?.totalExpense === 1000000, `actual=${r.json?.summary?.totalExpense}`);
check("saldo kembali 4.000.000", r.json?.summary?.totalBalance === 4000000, `actual=${r.json?.summary?.totalBalance}`);

console.log("\n== 7. Anggaran ==");
r = await api("POST", "/api/budgets", {
  name: "Belanja Juni", amount: "2000000", period: "monthly",
  startDate: "2026-06-01", endDate: "2026-06-30", categoryId: null,
  alert50: true, alert80: true, alert100: true,
}, cookie);
const budgetId = r.json?.budget?.id;
check("anggaran dibuat", r.status === 201, JSON.stringify(r.json));

r = await api("GET", "/api/dashboard?year=2026&month=6", undefined, cookie);
const bp = r.json?.budgets?.find((b) => b.budget.id === budgetId);
check("terpakai = 1.000.000 setelah refund", bp?.spent === 1000000, `actual=${bp?.spent}`);
check("sisa = 1.000.000", bp?.remaining === 1000000, `actual=${bp?.remaining}`);

console.log("\n== 8. Rekonsiliasi (RPC) ==");
r = await api("POST", "/api/reconciliations", {
  accountId: acc1, externalBalance: "3900000", note: "Cek saldo bank",
  adjustmentReason: "Selisih mutasi",
}, cookie);
check("rekonsiliasi berhasil", r.status === 201, JSON.stringify(r.json));
check("selisih = +400.000", r.json?.reconciliation?.difference === 400000, JSON.stringify(r.json?.reconciliation));

console.log("\n== 9. Idempotensi & duplikat ==");
const idem = `idem-e2es-${stamp}`;
const bodyIdem = {
  type: "expense", amount: "25000", description: "Kopi pagi", accountId: acc1,
  categoryId: null, occurredAt: "2026-06-14T12:00:00+07:00",
  paymentMethod: null, note: null, status: "completed",
};
const i1 = await api("POST", "/api/transactions", bodyIdem, cookie, idem);
const i2 = await api("POST", "/api/transactions", bodyIdem, cookie, idem);
check("idempotensi: tidak ada duplikat", !!i1.json?.transaction?.id && i1.json.transaction.id === i2.json?.transaction?.id,
  `id1=${i1.json?.transaction?.id} id2=${i2.json?.transaction?.id}`);
r = await api("POST", "/api/transactions", bodyIdem, cookie, `idem-lain-${stamp}`);
check("deteksi duplikat menolak", r.status === 409, `status=${r.status} ${JSON.stringify(r.json)}`);

console.log("\n== 10. Isolasi RLS antar pengguna ==");
const email2 = `e2es2-${stamp}@nuvora.id`;
const created2 = await admin.auth.admin.createUser({
  email: email2, password, email_confirm: true,
  user_metadata: { full_name: "User Dua" },
});
check("user kedua dibuat", !created2.error, created2.error?.message ?? "");
const login2 = await api("POST", "/api/auth/login", { email: email2, password });
const cookie2 = login2.cookie;
check("user kedua login", login2.status === 200, JSON.stringify(login2.json));
r = await api("GET", "/api/transactions?limit=200", undefined, cookie2);
check("user kedua tidak melihat transaksi user pertama", r.json?.transactions?.length === 0, JSON.stringify(r.json));
r = await api("GET", `/api/transactions/${txExpense}`, undefined, cookie2);
check("akses lintas user ditolak 404", r.status === 404, `status=${r.status}`);

console.log("\n== 11. Ekspor data ==");
r = await api("GET", "/api/export", undefined, cookie);
check("ekspor data berhasil", r.status === 200 && JSON.stringify(r.json).includes("transactions"), `status=${r.status}`);

// Bersihkan user uji (FK ON DELETE CASCADE menghapus data terkait).
await admin.auth.admin.deleteUser(userId);
if (created2.data?.user?.id) await admin.auth.admin.deleteUser(created2.data.user.id);
console.log("User uji dihapus dari Supabase.");

console.log("\n========================================");
console.log(`TOTAL: ${pass} lulus, ${fail} gagal`);
console.log("========================================");
if (fail > 0) process.exit(1);

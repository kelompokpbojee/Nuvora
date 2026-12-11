"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/Button";
import { Field, Input } from "@/components/Field";
import { ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";

export function LoginForm() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal masuk. Silakan coba lagi.");
        return;
      }
      toast("Selamat datang kembali!");
      router.push(data.user.onboarded ? "/" : "/onboarding");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Periksa jaringanmu dan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-navy">Masuk ke NUVORA</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Kelola uangmu dengan lebih tenang.
      </p>
      {error && <div className="mt-5"><ErrorState message={error} compact /></div>}
      <form onSubmit={submit} className="mt-7 space-y-4">
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            placeholder="nama@email.com"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </Field>
        <Field label="Kata sandi">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Minimal 8 karakter"
              className="pr-12"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-secondary transition hover:text-ink"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="text-right">
          <button
            type="button"
            title="Pemulihan kata sandi belum tersedia"
            onClick={() => toast("Pemulihan kata sandi memerlukan integrasi email.", "info")}
            className="text-xs font-semibold text-ink-secondary underline decoration-dotted underline-offset-4 hover:text-ink"
          >
            Lupa kata sandi?
            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-ink-secondary no-underline">
              Integrasi Diperlukan
            </span>
          </button>
        </div>
        <Button type="submit" fullWidth loading={loading}>
          Masuk
        </Button>
      </form>

      <div className="mt-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
        <span className="h-px flex-1 bg-slate-200" /> atau masuk dengan{" "}
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {["Google", "Apple"].map((provider) => (
          <button
            key={provider}
            type="button"
            disabled
            title={`${provider} belum tersedia`}
            className="flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-ink-secondary opacity-60"
          >
            {provider}
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-ink-secondary">Segera Hadir</span>
          </button>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-ink-secondary">
        Belum punya akun?{" "}
        <Link href="/register" className="font-semibold text-emerald hover:underline">
          Daftar gratis
        </Link>
      </p>
      <div className="mt-8 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs text-ink-secondary">
        PIN dan autentikasi biometrik tersedia setelah integrasi dikonfigurasi.
      </div>
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal mendaftar. Silakan coba lagi.");
        return;
      }
      toast("Akun berhasil dibuat. Selamat datang di NUVORA!");
      router.push("/onboarding");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Periksa jaringanmu dan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-navy">Mulai dari sini</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Gratis, tanpa kartu kredit. Uangmu, kendalimu.
      </p>
      {error && <div className="mt-5"><ErrorState message={error} compact /></div>}
      <form onSubmit={submit} className="mt-7 space-y-4">
        <Field label="Nama lengkap">
          <Input
            autoComplete="name"
            required
            placeholder="Nama kamu"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
          />
        </Field>
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            placeholder="nama@email.com"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
        </Field>
        <Field label="Kata sandi" hint="Minimal 8 karakter, mengandung huruf dan angka.">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              placeholder="Buat kata sandi"
              className="pr-12"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-secondary transition hover:text-ink"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" fullWidth loading={loading}>
          Buat akun
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-secondary">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-emerald hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}

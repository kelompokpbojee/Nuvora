"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Clock3 } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";

export function DeleteAccountPage() {
  const router = useRouter();
  const toast = useToast();
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduled, setScheduled] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/account-deletion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm }),
    });
    const body = await res.json();
    if (res.ok) {
      setScheduled(body.scheduledAt);
      toast("Permintaan penghapusan diajukan.");
    } else {
      setError(body.error ?? "Gagal mengajukan permintaan.");
    }
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/privacy" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke privasi</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Hapus akun</h1>
      </div>

      {scheduled ? (
        <section className="nv-card p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/10 text-warning"><Clock3 className="h-6 w-6" /></span>
          <h2 className="mt-4 text-lg font-bold text-navy">Permintaan diterima</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Akunmu dijadwalkan untuk dihapus pada{" "}
            <strong className="text-ink">{new Date(scheduled).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })}</strong>.
            Selama masa tunggu 30 hari, kamu dapat membatalkan permintaan dengan menghubungi dukungan.
          </p>
          <Button variant="secondary" className="mt-6" onClick={() => router.push("/")}>Kembali ke beranda</Button>
        </section>
      ) : (
        <>
          <section className="flex gap-3 rounded-xl border border-danger/20 bg-danger/5 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div className="text-sm text-ink">
              <p className="font-bold">Tindakan ini bersifat permanen setelah masa tunggu.</p>
              <p className="mt-1 text-ink-secondary">
                Seluruh data keuangan, akun, transaksi, dan catatan akan dihapus dari sistem aktif. Cadangan mengikuti kebijakan retensi yang ditetapkan. Permintaan memerlukan konfirmasi eksplisit dan masa tunggu 30 hari.
              </p>
            </div>
          </section>

          {error && <ErrorState message={error} />}

          <form onSubmit={submit} className="nv-card space-y-5 p-6">
            <div>
              <label className="nv-label" htmlFor="confirm">Ketik HAPUS untuk mengonfirmasi</label>
              <input id="confirm" className="nv-input" required placeholder="HAPUS" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <Button type="submit" variant="danger" fullWidth loading={loading} disabled={confirm !== "HAPUS"}>
              Ajukan penghapusan akun
            </Button>
          </form>
        </>
      )}
    </div>
  );
}

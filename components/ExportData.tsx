"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, FileJson, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";

export function ExportDataPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/export");
      if (!res.ok) throw new Error("Gagal menyiapkan data.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nuvora-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("Data pribadimu berhasil diunduh.");
    } catch {
      setError("Gagal menyiapkan data. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/privacy" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke privasi</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Ekspor Data</h1>
        <p className="mt-1 text-sm text-ink-secondary">Unduh salinan data pribadi dan catatan keuanganmu.</p>
      </div>

      {error && <ErrorState message={error} />}

      <section className="nv-card p-6">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-light text-emerald"><FileJson className="h-6 w-6" /></span>
        <h2 className="mt-4 text-lg font-bold text-navy">Data pribadi (JSON)</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          Berisi profil, akun, kategori, transaksi, transfer, pengembalian dana, anggaran, rekonsiliasi, dan jejak audit. File dihasilkan langsung dari database dan tidak disimpan permanen di server.
        </p>
        <Button className="mt-6" onClick={download} loading={loading} icon={loading ? undefined : <Download className="h-4 w-4" />}>
          Unduh data saya
        </Button>
      </section>

      <section className="flex items-start gap-3 rounded-xl border border-navy/10 bg-navy/5 p-4 text-xs leading-relaxed text-ink-secondary">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy" />
        Sesuai dengan prinsip hak akses subjek data pada UU No. 27 Tahun 2022. Ekspor CSV/PDF untuk laporan keuangan tersedia pada tahap lanjutan.
      </section>
    </div>
  );
}

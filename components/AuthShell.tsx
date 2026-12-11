import { Logo } from "@/components/Logo";

const points = [
  "Catat pengeluaran dalam beberapa detik.",
  "Semua akun dan dompet dalam satu tempat.",
  "Anggaran yang benar-benar kamu ikuti.",
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh">
      <section className="flex w-full flex-col px-5 py-8 sm:px-10 lg:w-[46%] lg:px-16">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-center text-[11px] text-ink-secondary">
          Uangmu, Kendalimu. · NUVORA v1.0
        </p>
      </section>

      <section className="relative hidden flex-1 overflow-hidden bg-navy lg:flex lg:flex-col lg:justify-between lg:p-16">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-emerald/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[28rem] w-[28rem] rounded-full bg-mint/5 blur-3xl" />
        <div className="relative">
          <span className="nv-chip bg-mint/15 text-mint">Keuangan pribadi</span>
          <h2 className="mt-6 max-w-md text-4xl font-extrabold leading-tight tracking-tight text-white">
            Uangmu, lebih terarah.
          </h2>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-mint/80">
            Berhenti menebak ke mana uangmu pergi. Mulai memahami, mengendalikan,
            dan meningkatkan kondisi keuanganmu — satu catatan pada satu waktu.
          </p>
          <ul className="mt-10 space-y-4">
            {points.map((point) => (
              <li key={point} className="flex items-center gap-3 text-sm text-white/90">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald/20">
                  <svg viewBox="0 0 20 20" className="h-4 w-4 text-mint" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="m5 10 3.5 3.5L15 7" /></svg>
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-mint/50">
          Data keuanganmu tetap milikmu. Privasi dan keamanan adalah prioritas.
        </p>
      </section>
    </main>
  );
}

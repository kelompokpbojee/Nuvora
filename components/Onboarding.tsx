"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";

const goals = [
  { id: "tracking", label: "Tahu ke mana uangku pergi", icon: "🧭" },
  { id: "budget", label: "Lebih disiplin beranggaran", icon: "🎯" },
  { id: "saving", label: "Menabung lebih konsisten", icon: "🏦" },
  { id: "debt", label: "Lebih ringan mengelola tagihan", icon: "🧾" },
];

export function OnboardingFlow({ name }: { name: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function finish(goal: string | null) {
    setSaving(true);
    try {
      const res = await fetch("/api/auth/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan");
      toast("Siap! Yuk mulai catat keuanganmu.");
      router.push("/");
      router.refresh();
    } catch {
      toast("Gagal menyimpan. Silakan coba lagi.", "error");
      setSaving(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-white">
      <div className="flex items-center justify-between px-6 py-6">
        <span className="text-lg font-extrabold tracking-tight text-navy">NUVORA</span>
        <button
          type="button"
          onClick={() => finish(null)}
          className="text-sm font-semibold text-ink-secondary hover:text-ink"
        >
          Lewati
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-6 pb-16">
        <div className="mb-8 flex gap-1.5" aria-hidden="true">
          {[0, 1].map((i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-emerald" : "bg-slate-200"}`}
            />
          ))}
        </div>

        {step === 0 ? (
          <div className="animate-fade-up">
            <span className="text-4xl" aria-hidden="true">👋</span>
            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-navy">
              Halo{name ? `, ${name}` : ""}.<br />Uangmu, lebih terarah.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              NUVORA membantu kamu memahami ke mana uang pergi, mengendalikan
              pengeluaran, dan membangun kebiasaan keuangan yang lebih sehat.
              Semua dimulai dari satu catatan sederhana.
            </p>
            <Button fullWidth className="mt-8" onClick={() => setStep(1)}>
              Lanjut
            </Button>
          </div>
        ) : (
          <div className="animate-fade-up">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-navy">
              Apa yang ingin kamu capai?
            </h1>
            <p className="mt-3 text-sm text-ink-secondary">
              Opsional — ini membantu kami menampilkan wawasan yang relevan.
              Kamu bisa mengubahnya kapan saja.
            </p>
            <div className="mt-7 space-y-3">
              {goals.map((goal) => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setSelected(goal.id)}
                  className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
                    selected === goal.id
                      ? "border-emerald bg-emerald-light/50 ring-2 ring-emerald/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                  aria-pressed={selected === goal.id}
                >
                  <span className="text-2xl" aria-hidden="true">{goal.icon}</span>
                  <span className="flex-1 text-sm font-semibold text-ink">{goal.label}</span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                      selected === goal.id ? "border-emerald bg-emerald" : "border-slate-300"
                    }`}
                  >
                    {selected === goal.id && (
                      <svg viewBox="0 0 20 20" className="h-3 w-3 text-white" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m5 10 3 3 7-7" /></svg>
                    )}
                  </span>
                </button>
              ))}
            </div>
            <Button
              fullWidth
              className="mt-8"
              loading={saving}
              onClick={() => finish(selected)}
            >
              {selected ? "Selesaikan" : "Lewati & mulai"}
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}

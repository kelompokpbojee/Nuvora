"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  House,
  LogOut,
  ReceiptText,
  Target,
  UserRound,
  Wallet,
} from "lucide-react";
import clsx from "clsx";

const items = [
  { href: "/", label: "Beranda", icon: House },
  { href: "/transactions", label: "Transaksi", icon: ReceiptText },
  { href: "/budgets", label: "Anggaran", icon: Target },
  { href: "/insights", label: "Wawasan", icon: BarChart3 },
  { href: "/profile", label: "Profil", icon: UserRound },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      aria-label="Navigasi utama"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={clsx(
                  "flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-semibold transition",
                  active ? "text-emerald" : "text-ink-secondary hover:text-ink",
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon className={clsx("h-5 w-5", active && "stroke-[2.5]")} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav({ userName }: { userName: string | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-100 bg-white md:flex">
      <div className="flex h-20 items-center border-b border-slate-100 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-mint" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 17.5 9 12l3.5 3.5L20 7" /><path d="M15 7h5v5" /></svg>
          </span>
          <span className="text-lg font-extrabold tracking-tight text-navy">NUVORA</span>
        </Link>
      </div>
      <nav className="flex-1 space-y-1 p-4" aria-label="Navigasi utama">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                active ? "bg-emerald-light text-emerald-dark" : "text-ink-secondary hover:bg-slate-50 hover:text-ink",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          );
        })}
        <div className="my-4 border-t border-slate-100" />
        <Link
          href="/accounts"
          className={clsx(
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
            pathname.startsWith("/accounts") ? "bg-emerald-light text-emerald-dark" : "text-ink-secondary hover:bg-slate-50 hover:text-ink",
          )}
        >
          <Wallet className="h-5 w-5" />
          Akun & Dompet
        </Link>
      </nav>
      <div className="border-t border-slate-100 p-4">
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-mint">
            {(userName ?? "N").slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-ink">{userName ?? "Pengguna"}</span>
            <span className="block text-[10px] text-ink-secondary">Akun pribadi</span>
          </span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-secondary transition hover:bg-danger/5 hover:text-danger"
        >
          <LogOut className="h-5 w-5" />
          Keluar
        </button>
      </div>
    </aside>
  );
}

import { redirect } from "next/navigation";
import { BottomNav, SideNav } from "@/components/Nav";
import { SyncBanner } from "@/components/SyncCenter";
import { getCurrentUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.onboarded) redirect("/onboarding");

  return (
    <div className="flex min-h-dvh bg-canvas">
      <SideNav userName={user.fullName ?? user.email.split("@")[0]} />
      <div className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:px-8 md:pb-12">
          <SyncBanner />
          {children}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}

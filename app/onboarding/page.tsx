import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/Onboarding";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Memulai" };

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.onboarded) redirect("/");
  return <OnboardingFlow name={user.fullName} />;
}

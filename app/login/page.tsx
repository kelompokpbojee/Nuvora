import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Masuk" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <AuthShell>
      <LoginForm />
    </AuthShell>
  );
}

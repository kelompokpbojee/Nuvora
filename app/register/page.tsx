import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { RegisterForm } from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Daftar" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}

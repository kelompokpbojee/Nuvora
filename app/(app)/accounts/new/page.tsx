import { AccountForm } from "@/components/Accounts";

export const metadata = { title: "Tambah Akun" };

export default function NewAccountRoute() {
  return <AccountForm mode="new" />;
}

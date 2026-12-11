import { TransactionForm } from "@/components/Transactions";

export const metadata = { title: "Tambah Pemasukan" };

export default function NewIncomeRoute() {
  return <TransactionForm type="income" />;
}

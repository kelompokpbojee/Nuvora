import { TransactionForm } from "@/components/Transactions";

export const metadata = { title: "Tambah Pengeluaran" };

export default function NewExpenseRoute() {
  return <TransactionForm type="expense" />;
}

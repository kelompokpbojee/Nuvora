import { TransactionEdit } from "@/components/TransactionEdit";

export const metadata = { title: "Edit Transaksi" };

export default async function EditTransactionRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TransactionEdit id={id} />;
}

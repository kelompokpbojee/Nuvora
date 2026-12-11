import { TransactionDetail } from "@/components/Transactions";

export const metadata = { title: "Detail Transaksi" };

export default async function TransactionDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TransactionDetail id={id} />;
}

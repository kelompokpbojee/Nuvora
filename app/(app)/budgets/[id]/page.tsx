import { BudgetDetail } from "@/components/BudgetDetail";

export const metadata = { title: "Detail Anggaran" };

export default async function BudgetDetailRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BudgetDetail id={id} />;
}

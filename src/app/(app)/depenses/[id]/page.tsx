import { ExpenseDetailScreen } from "@/features/expenses/components/ExpenseDetailScreen";

export default async function DepensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ExpenseDetailScreen id={id} />;
}

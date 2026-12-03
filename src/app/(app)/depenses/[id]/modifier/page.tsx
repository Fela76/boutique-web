import { ExpenseFormScreen } from "@/features/expenses/components/ExpenseFormScreen";

export default async function ModifierDepensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ExpenseFormScreen id={id} />;
}

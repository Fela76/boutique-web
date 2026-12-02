import { InventoryScreen } from "@/features/stock/components/InventoryScreen";

export default async function InventairePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InventoryScreen id={id} />;
}

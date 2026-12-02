import { MovementDetailScreen } from "@/features/stock/components/MovementDetailScreen";

export default async function MouvementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MovementDetailScreen id={id} />;
}

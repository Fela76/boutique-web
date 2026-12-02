import { PurchaseDetailScreen } from "@/features/purchases/components/PurchaseDetailScreen";

export default async function AchatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PurchaseDetailScreen id={id} />;
}

import { SaleDetailScreen } from "@/features/sales/components/SaleDetailScreen";

export default async function VentePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SaleDetailScreen id={id} />;
}

import { SupplierDetailScreen } from "@/features/suppliers/components/SupplierDetailScreen";

export default async function FournisseurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SupplierDetailScreen id={id} />;
}

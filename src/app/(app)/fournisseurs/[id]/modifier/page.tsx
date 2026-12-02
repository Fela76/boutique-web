import { SupplierFormScreen } from "@/features/suppliers/components/SupplierFormScreen";

export default async function ModifierFournisseurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SupplierFormScreen id={id} />;
}

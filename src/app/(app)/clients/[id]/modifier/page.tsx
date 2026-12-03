import { CustomerFormScreen } from "@/features/customers/components/CustomerFormScreen";

export default async function ModifierClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerFormScreen id={id} />;
}

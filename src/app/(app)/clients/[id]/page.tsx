import { CustomerDetailScreen } from "@/features/customers/components/CustomerDetailScreen";

export default async function ClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerDetailScreen id={id} />;
}

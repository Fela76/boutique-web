import { ReceptionScreen } from "@/features/purchases/components/ReceptionScreen";

export default async function ReceptionnerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReceptionScreen id={id} />;
}

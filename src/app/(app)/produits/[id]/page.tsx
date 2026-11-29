import { ProductDetailScreen } from "@/features/products/components/ProductDetailScreen";

export default async function ProduitPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetailScreen id={id} />;
}

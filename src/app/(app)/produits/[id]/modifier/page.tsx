import { Suspense } from "react";
import { ProductFormScreen } from "@/features/products/components/ProductFormScreen";

/** `Suspense` : l'écran lit les paramètres de l'URL. */
export default async function ModifierProduitPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense>
      <ProductFormScreen id={id} />
    </Suspense>
  );
}

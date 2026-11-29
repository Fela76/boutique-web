import { Suspense } from "react";
import { ProductFormScreen } from "@/features/products/components/ProductFormScreen";

/** `Suspense` : l'écran lit les paramètres de l'URL. */
export default function NouveauProduitPage() {
  return (
    <Suspense>
      <ProductFormScreen />
    </Suspense>
  );
}

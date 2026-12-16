import { Suspense } from "react";
import { ProductDetailFromQuery } from "@/features/products/components/ProductDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ProduitFichePage() {
  return (
    <Suspense>
      <ProductDetailFromQuery />
    </Suspense>
  );
}

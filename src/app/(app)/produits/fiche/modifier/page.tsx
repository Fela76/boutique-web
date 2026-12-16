import { Suspense } from "react";
import { ProductEditFromQuery } from "@/features/products/components/ProductEditFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ModifierPage() {
  return (
    <Suspense>
      <ProductEditFromQuery />
    </Suspense>
  );
}

import { Suspense } from "react";
import { ProductsScreen } from "@/features/products/components/ProductsScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function ProduitsPage() {
  return (
    <Suspense>
      <ProductsScreen />
    </Suspense>
  );
}

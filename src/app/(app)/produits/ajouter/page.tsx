import { Suspense } from "react";
import { QuickAddFromQuery } from "@/features/products/components/QuickAddFromQuery";

/** `Suspense` : l'écran lit les paramètres de l'URL (nom et code déjà connus). */
export default function AjouterProduitPage() {
  return (
    <Suspense>
      <QuickAddFromQuery />
    </Suspense>
  );
}

import { Suspense } from "react";
import { InventoryFromQuery } from "@/features/stock/components/InventoryFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function InventaireFichePage() {
  return (
    <Suspense>
      <InventoryFromQuery />
    </Suspense>
  );
}

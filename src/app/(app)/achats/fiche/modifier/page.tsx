import { Suspense } from "react";
import { PurchaseEditFromQuery } from "@/features/purchases/components/PurchaseEditFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function AchatModifierPage() {
  return (
    <Suspense>
      <PurchaseEditFromQuery />
    </Suspense>
  );
}

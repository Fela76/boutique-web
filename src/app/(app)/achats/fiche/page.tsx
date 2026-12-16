import { Suspense } from "react";
import { PurchaseDetailFromQuery } from "@/features/purchases/components/PurchaseDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function AchatFichePage() {
  return (
    <Suspense>
      <PurchaseDetailFromQuery />
    </Suspense>
  );
}

import { Suspense } from "react";
import { PurchaseFormScreen } from "@/features/purchases/components/PurchaseFormScreen";

/** `Suspense` : l'écran lit le préremplissage (« À commander ») dans l'URL (nuqs). */
export default function NouvelAchatPage() {
  return (
    <Suspense>
      <PurchaseFormScreen />
    </Suspense>
  );
}

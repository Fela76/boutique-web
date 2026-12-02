import { Suspense } from "react";
import { PurchasesScreen } from "@/features/purchases/components/PurchasesScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function AchatsPage() {
  return (
    <Suspense>
      <PurchasesScreen />
    </Suspense>
  );
}

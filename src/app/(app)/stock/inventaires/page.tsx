import { Suspense } from "react";
import { InventoriesScreen } from "@/features/stock/components/InventoriesScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function InventairesPage() {
  return (
    <Suspense>
      <InventoriesScreen />
    </Suspense>
  );
}

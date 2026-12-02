import { Suspense } from "react";
import { MovementsScreen } from "@/features/stock/components/MovementsScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function MouvementsPage() {
  return (
    <Suspense>
      <MovementsScreen />
    </Suspense>
  );
}

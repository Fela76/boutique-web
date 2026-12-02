import { Suspense } from "react";
import { ReorderScreen } from "@/features/stock/components/ReorderScreen";

/** `Suspense` : l'écran lit la recherche dans l'URL (nuqs). */
export default function ACommanderPage() {
  return (
    <Suspense>
      <ReorderScreen />
    </Suspense>
  );
}

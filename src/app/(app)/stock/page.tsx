import { Suspense } from "react";
import { StockScreen } from "@/features/stock/components/StockScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function StockPage() {
  return (
    <Suspense>
      <StockScreen />
    </Suspense>
  );
}

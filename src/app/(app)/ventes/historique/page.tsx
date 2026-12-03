import { Suspense } from "react";
import { SalesHistoryScreen } from "@/features/sales/components/SalesHistoryScreen";

/** `Suspense` : l'écran lit la période, la recherche et les filtres dans l'URL (nuqs). */
export default function HistoriqueVentesPage() {
  return (
    <Suspense>
      <SalesHistoryScreen />
    </Suspense>
  );
}

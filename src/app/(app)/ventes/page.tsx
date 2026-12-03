import { Suspense } from "react";
import { SalesTodayScreen } from "@/features/sales/components/SalesTodayScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function VentesPage() {
  return (
    <Suspense>
      <SalesTodayScreen />
    </Suspense>
  );
}

import { Suspense } from "react";
import { ReportsScreen } from "@/features/reports/components/ReportsScreen";

/** `Suspense` : l'écran lit le rapport et la période dans l'URL (nuqs). */
export default function RapportsPage() {
  return (
    <Suspense>
      <ReportsScreen />
    </Suspense>
  );
}

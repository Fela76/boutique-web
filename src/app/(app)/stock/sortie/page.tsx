import { Suspense } from "react";
import { ExitScreen } from "@/features/stock/components/ExitScreen";

/** `Suspense` : l'écran lit le produit annoncé dans l'URL (nuqs). */
export default function SortiePage() {
  return (
    <Suspense>
      <ExitScreen />
    </Suspense>
  );
}

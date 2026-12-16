import { Suspense } from "react";
import { MovementDetailFromQuery } from "@/features/stock/components/MovementDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function MouvementFichePage() {
  return (
    <Suspense>
      <MovementDetailFromQuery />
    </Suspense>
  );
}

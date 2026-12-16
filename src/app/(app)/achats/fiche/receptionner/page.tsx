import { Suspense } from "react";
import { ReceptionFromQuery } from "@/features/purchases/components/ReceptionFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ReceptionPage() {
  return (
    <Suspense>
      <ReceptionFromQuery />
    </Suspense>
  );
}

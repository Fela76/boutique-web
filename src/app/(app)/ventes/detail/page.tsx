import { Suspense } from "react";
import { SaleDetailFromQuery } from "@/features/sales/components/SaleDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function VenteDetailPage() {
  return (
    <Suspense>
      <SaleDetailFromQuery />
    </Suspense>
  );
}

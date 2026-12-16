import { Suspense } from "react";
import { SupplierEditFromQuery } from "@/features/suppliers/components/SupplierEditFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ModifierPage() {
  return (
    <Suspense>
      <SupplierEditFromQuery />
    </Suspense>
  );
}

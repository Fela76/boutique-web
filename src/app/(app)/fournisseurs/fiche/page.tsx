import { Suspense } from "react";
import { SupplierDetailFromQuery } from "@/features/suppliers/components/SupplierDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function FournisseurFichePage() {
  return (
    <Suspense>
      <SupplierDetailFromQuery />
    </Suspense>
  );
}

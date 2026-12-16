import { Suspense } from "react";
import { CustomerDetailFromQuery } from "@/features/customers/components/CustomerDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ClientFichePage() {
  return (
    <Suspense>
      <CustomerDetailFromQuery />
    </Suspense>
  );
}

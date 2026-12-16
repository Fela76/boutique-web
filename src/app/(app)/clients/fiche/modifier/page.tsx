import { Suspense } from "react";
import { CustomerEditFromQuery } from "@/features/customers/components/CustomerEditFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ModifierPage() {
  return (
    <Suspense>
      <CustomerEditFromQuery />
    </Suspense>
  );
}

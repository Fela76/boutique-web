import { Suspense } from "react";
import { ExpenseEditFromQuery } from "@/features/expenses/components/ExpenseEditFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function ModifierDepenseFichePage() {
  return (
    <Suspense>
      <ExpenseEditFromQuery />
    </Suspense>
  );
}

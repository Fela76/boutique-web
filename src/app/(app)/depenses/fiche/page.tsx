import { Suspense } from "react";
import { ExpenseDetailFromQuery } from "@/features/expenses/components/ExpenseDetailFromQuery";

/** Page statique, gardée hors ligne. `Suspense` : l'identifiant est lu dans l'adresse. */
export default function DepenseFichePage() {
  return (
    <Suspense>
      <ExpenseDetailFromQuery />
    </Suspense>
  );
}

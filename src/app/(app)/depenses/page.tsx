import { Suspense } from "react";
import { ExpensesScreen } from "@/features/expenses/components/ExpensesScreen";

/** `Suspense` : l'écran lit la période, la recherche et les filtres dans l'URL (nuqs). */
export default function DepensesPage() {
  return (
    <Suspense>
      <ExpensesScreen />
    </Suspense>
  );
}

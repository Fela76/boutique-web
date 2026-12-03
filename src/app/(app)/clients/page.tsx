import { Suspense } from "react";
import { CustomersScreen } from "@/features/customers/components/CustomersScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function ClientsPage() {
  return (
    <Suspense>
      <CustomersScreen />
    </Suspense>
  );
}

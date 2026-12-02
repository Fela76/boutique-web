import { Suspense } from "react";
import { SuppliersScreen } from "@/features/suppliers/components/SuppliersScreen";

/** `Suspense` : l'écran lit la recherche et les filtres dans l'URL (nuqs). */
export default function FournisseursPage() {
  return (
    <Suspense>
      <SuppliersScreen />
    </Suspense>
  );
}

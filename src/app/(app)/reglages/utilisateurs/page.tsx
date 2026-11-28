import { Suspense } from "react";
import { UsersScreen } from "@/features/users/components/UsersScreen";

/** `Suspense` : l'écran lit la page courante dans l'URL (nuqs). */
export default function UtilisateursPage() {
  return (
    <Suspense>
      <UsersScreen />
    </Suspense>
  );
}

import { Suspense } from "react";
import { SyncScreen } from "@/features/sync/components/SyncScreen";

/** `Suspense` : l'écran lit un paramètre de l'adresse (déconnexion bloquée). */
export default function SynchronisationPage() {
  return (
    <Suspense>
      <SyncScreen />
    </Suspense>
  );
}

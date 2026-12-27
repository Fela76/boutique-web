import type { ReactNode } from "react";
import { CenteredScreen } from "@/components/shared/CenteredScreen";

/**
 * Écrans de sécurité (mot de passe provisoire) : hors du cadre de l'application, comme la connexion.
 * Ni menu, ni barre du haut ou du bas, ni bouton Scanner : l'API refuse tout le reste tant que le
 * mot de passe n'est pas changé, et ces éléments lanceraient des requêtes refusées.
 */
export default function SecuriteLayout({ children }: { children: ReactNode }) {
  return <CenteredScreen>{children}</CenteredScreen>;
}

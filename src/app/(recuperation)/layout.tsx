import type { ReactNode } from "react";
import { CenteredScreen } from "@/components/shared/CenteredScreen";

/** Récupération du mot de passe : pages publiques, sans session ni menu. */
export default function RecuperationLayout({ children }: { children: ReactNode }) {
  return <CenteredScreen>{children}</CenteredScreen>;
}

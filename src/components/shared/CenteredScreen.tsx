import type { ReactNode } from "react";

/**
 * Écran centré hors du cadre de l'application (ni menu, ni barre du haut ou du bas) : changement
 * du mot de passe provisoire, mot de passe oublié, nouveau mot de passe.
 */
export function CenteredScreen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 md:px-0">
        {children}
      </main>
    </div>
  );
}

import type { ReactNode } from "react";

/**
 * Écrans de sécurité (mot de passe provisoire) : hors du cadre de l'application, comme la connexion.
 * Ni menu, ni barre du haut ou du bas, ni bouton Scanner : l'API refuse tout le reste tant que le
 * mot de passe n'est pas changé, et ces éléments lanceraient des requêtes refusées.
 */
export default function SecuriteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 md:px-0">
        {children}
      </main>
    </div>
  );
}

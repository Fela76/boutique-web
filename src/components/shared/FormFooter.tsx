import type { ReactNode } from "react";

/**
 * Barre d'action du bas d'un formulaire, comme dans le design : le bouton principal reste
 * collé en bas de l'écran du téléphone (la barre de navigation est masquée sur les formulaires).
 * Sur tablette et ordinateur, c'est un simple bouton à la suite du formulaire.
 */
export function FormFooter({
  children,
  summary,
}: {
  children: ReactNode;
  /** Ligne de totaux au-dessus du bouton (par exemple « Total de l'achat »). */
  summary?: ReactNode;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:static md:border-0 md:bg-transparent md:p-0">
      {summary !== undefined ? <div className="mb-3 md:mb-4">{summary}</div> : null}
      {children}
    </div>
  );
}

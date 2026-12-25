import type { ReactNode } from "react";

/**
 * Barre d'action du bas d'un formulaire, comme dans le design : le bouton principal reste
 * collé en bas de l'écran du téléphone (la barre de navigation est masquée sur les formulaires).
 * Sur tablette et ordinateur, c'est une barre collée en bas de la page, bouton rangé à droite.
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
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:sticky md:-mx-10 md:px-10 md:pb-4 md:pt-3">
      {summary !== undefined ? <div className="mb-3 md:mb-4">{summary}</div> : null}
      {/* Tablette et ordinateur : le bouton garde sa largeur naturelle et se range à droite. */}
      <div className="md:flex md:justify-end md:[&_button]:w-auto md:[&_button]:min-w-56">
        {children}
      </div>
    </div>
  );
}

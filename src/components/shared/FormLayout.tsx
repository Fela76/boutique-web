import type { ReactNode } from "react";
import { FormFooter } from "./FormFooter";
import { FormSection } from "./FormSection";

/**
 * Corps d'un formulaire de fiche. En page : les champs dans une carte et le bouton
 * collé en bas de l'écran. En fenêtre : les champs à nu et le bouton collé en bas
 * de la fenêtre.
 */
export function FormLayout({
  inModal,
  children,
  footer,
}: {
  inModal: boolean;
  children: ReactNode;
  footer: ReactNode;
}) {
  if (!inModal) {
    return (
      <>
        <FormSection>{children}</FormSection>
        <FormFooter>{footer}</FormFooter>
      </>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-4">{children}</div>
      <div className="sticky -bottom-2 -mx-5 border-t border-border bg-card px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {footer}
      </div>
    </>
  );
}

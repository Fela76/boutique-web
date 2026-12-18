import { ChevronLeft, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BackLink } from "./BackLink";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Si présent, une flèche retour mène à cette page. */
  backHref?: string;
  /** Formulaire : une croix qui ferme l'écran, à la place de la flèche retour. */
  closeHref?: string;
  /** Bouton d'action à droite (par exemple le bouton rond « + »). */
  action?: ReactNode;
}

/** En-tête d'écran du design : flèche retour, titre, sous-titre gris, action à droite. */
export function ScreenHeader({
  title,
  subtitle,
  backHref,
  closeHref,
  action,
}: ScreenHeaderProps) {
  const t = useTranslations("navigation");
  return (
    <header className="animate-screen mb-4 flex items-center gap-3 xl:mb-5 xl:border-b xl:border-border xl:pb-5">
      {backHref !== undefined || closeHref !== undefined ? (
        <BackLink
          href={closeHref ?? backHref ?? "/"}
          className={cn(
            "press flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card",
            // « Plus » n'existe que sur téléphone : ailleurs, le menu est déjà là.
            closeHref === undefined && backHref === "/plus" && "md:hidden",
          )}
        >
          {closeHref !== undefined ? (
            <X className="size-5" aria-hidden />
          ) : (
            <ChevronLeft className="size-6" aria-hidden />
          )}
          <span className="sr-only">
            {closeHref !== undefined ? t("fermer") : t("retour")}
          </span>
        </BackLink>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1
          className={cn(
            "truncate font-bold leading-tight xl:text-[26px] xl:font-extrabold xl:tracking-[-0.025em]",
            backHref === undefined && closeHref === undefined
              ? "text-[26px]"
              : "text-[22px]",
          )}
        >
          {title}
        </h1>
        {subtitle !== undefined ? (
          <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </header>
  );
}

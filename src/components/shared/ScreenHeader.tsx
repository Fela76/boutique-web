import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Si présent, une flèche retour mène à cette page. */
  backHref?: string;
  /** Bouton d'action à droite (par exemple le bouton rond « + »). */
  action?: ReactNode;
}

/** En-tête d'écran du design : flèche retour, titre, sous-titre gris, action à droite. */
export function ScreenHeader({ title, subtitle, backHref, action }: ScreenHeaderProps) {
  const t = useTranslations("navigation");
  return (
    <header className="mb-4 flex items-center gap-3">
      {backHref !== undefined ? (
        <Link
          href={backHref}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden />
          <span className="sr-only">{t("retour")}</span>
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] font-bold leading-tight">{title}</h1>
        {subtitle !== undefined ? (
          <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </header>
  );
}

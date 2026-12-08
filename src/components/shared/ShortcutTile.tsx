import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ShortcutTileProps {
  href: string;
  icon: LucideIcon;
  label: string;
  /** Couleurs de la pastille de l'icône. */
  tone?: string;
  /** Petit nombre posé sur l'icône (rien à zéro). */
  count?: number;
  /** Ce que veut dire le nombre, pour les lecteurs d'écran. */
  countLabel?: string;
}

/**
 * Raccourci d'un écran : icône au-dessus, nom seul dessous. Le nom a toute la
 * largeur de la tuile, il ne se coupe pas et ne déborde pas.
 */
export function ShortcutTile({
  href,
  icon: Icon,
  label,
  tone = "bg-muted text-primary",
  count,
  countLabel,
}: ShortcutTileProps) {
  return (
    <Link href={href} className="press block min-w-0">
      <Card className="flex h-full flex-col items-center justify-center gap-2 rounded-[18px] px-2 py-3 text-center">
        <span
          className={cn(
            "relative flex size-11 shrink-0 items-center justify-center rounded-[14px]",
            tone,
          )}
        >
          <Icon className="size-5" aria-hidden />
          {count !== undefined && count > 0 ? (
            <span
              aria-hidden
              className="absolute -right-2 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-primary px-1 text-[11px] font-bold tabular-nums text-primary-foreground"
            >
              {count}
            </span>
          ) : null}
        </span>
        <span className="max-w-full text-sm font-bold leading-tight">{label}</span>
        {countLabel !== undefined ? <span className="sr-only">{countLabel}</span> : null}
      </Card>
    </Link>
  );
}

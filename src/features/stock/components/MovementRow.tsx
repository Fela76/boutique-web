import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Movement } from "../api/schemas";
import { formatSignedQuantity, quantityTone } from "../lib/movement-display";

const TONE_CLASSES = {
  success: { icon: "bg-success-muted text-success", text: "text-success" },
  danger: { icon: "bg-destructive-muted text-destructive", text: "text-destructive" },
  neutral: { icon: "bg-muted text-foreground", text: "text-foreground" },
} as const;

/** Ligne de la liste Mouvements : produit, type, qui et quand, quantité signée. */
export function MovementRow({ movement }: { movement: Movement }) {
  const t = useTranslations("stock.mouvements");
  const tone = TONE_CLASSES[quantityTone(movement.type, movement.quantite)];
  const Icon = movement.quantite > 0 ? ArrowDownLeft : ArrowUpRight;
  const details = [
    formatDateTime(movement.occurredAt),
    movement.utilisateur.nom,
    movement.motif === null ? null : t(`motif.${movement.motif}`),
  ].filter((part): part is string => part !== null);

  return (
    <Link
      href={`/stock/mouvements/${movement.id}`}
      className="flex min-h-16 items-center gap-3 py-3"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-[14px]",
          tone.icon,
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{movement.produit.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {t(`type.${movement.type}`)}
          {movement.annuleParId !== null ? ` · ${t("annule")}` : ""}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {details.join(" · ")}
        </span>
      </span>
      <span className={cn("shrink-0 text-base font-bold tabular-nums", tone.text)}>
        {formatSignedQuantity(movement.quantite)}
      </span>
    </Link>
  );
}

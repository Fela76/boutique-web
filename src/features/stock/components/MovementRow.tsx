import { movementHref } from "@/lib/routes";
import {
  ArrowDownToLine,
  ClipboardList,
  PackagePlus,
  Pencil,
  ShoppingBag,
  Truck,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { PendingMark } from "@/components/shared/PendingMark";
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

/** Une icône par type de mouvement, comme dans le design. */
const TYPE_ICONS: Record<Movement["type"], LucideIcon> = {
  VENTE: ShoppingBag,
  ANNULATION_VENTE: Undo2,
  RECEPTION: Truck,
  ENTREE: PackagePlus,
  SORTIE: ArrowDownToLine,
  CORRECTION: Pencil,
  INVENTAIRE: ClipboardList,
  ANNULATION_MOUVEMENT: Undo2,
};

/** Ligne de la liste Mouvements : produit, type, qui et quand, quantité signée. */
export function MovementRow({ movement }: { movement: Movement }) {
  const t = useTranslations("stock.mouvements");
  const tone = TONE_CLASSES[quantityTone(movement.type, movement.quantite)];
  const Icon = TYPE_ICONS[movement.type];
  const what = [
    t(`type.${movement.type}`),
    movement.motif === null ? null : t(`motif.${movement.motif}`),
    movement.annuleParId !== null ? t("annule") : null,
  ].filter((part): part is string => part !== null);
  const details = [
    formatDateTime(movement.occurredAt),
    movement.utilisateur.nom,
    movement.precision,
  ].filter((part): part is string => part !== null && part !== "");

  return (
    <Link
      href={movementHref(movement.id)}
      className="flex min-h-16 items-center gap-3 py-3"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-field",
          tone.icon,
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{movement.produit.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {what.join(" · ")}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {details.join(" · ")}
        </span>
        {movement.enAttente === true ? <PendingMark /> : null}
      </span>
      <span className={cn("shrink-0 text-base font-bold tabular-nums", tone.text)}>
        {formatSignedQuantity(movement.quantite)}
      </span>
    </Link>
  );
}

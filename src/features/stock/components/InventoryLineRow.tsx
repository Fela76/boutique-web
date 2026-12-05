"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { parseQuantityInput, sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatGNF, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { InventoryLine } from "../api/inventory-schemas";
import { formatSignedQuantity, pluralizeUnit } from "../lib/movement-display";

/** « −4 · −4 000 GNF », ou « Aucun écart » : l'écart en unités et en GNF. */
function gapLabel(line: InventoryLine, none: string): string {
  if (line.ecart === 0) return none;
  return `${formatSignedQuantity(line.ecart)} · ${formatGNF(line.valeurEcart)}`;
}

const toText = (value: number): string => String(value).replace(".", ",");

/**
 * Une ligne de la session : le produit, le stock attendu, l'écart. Tant que la
 * session est ouverte, la quantité comptée se corrige sur place (enregistrée en
 * quittant le champ) et la ligne se retire ; ensuite elle ne fait que s'afficher.
 */
export function InventoryLineRow({
  line,
  editable,
  onCount,
  onRemove,
}: {
  line: InventoryLine;
  editable: boolean;
  onCount: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}) {
  const t = useTranslations("stock.inventaires.ligne");
  const [text, setText] = useState(toText(line.quantiteComptee));

  function commit(): void {
    const value = parseQuantityInput(text);
    if (value === null) {
      setText(toText(line.quantiteComptee));
    } else if (value !== line.quantiteComptee) {
      onCount(line.productId, value);
    }
  }

  return (
    <li className="flex min-h-16 items-center gap-2.5 rounded-card border border-border bg-card p-3 shadow-card">
      <CategoryTile
        categoryId={line.categorie?.id ?? null}
        categoryName={line.categorie?.nom ?? null}
        imageUrl={line.imageUrl ?? null}
        className="size-11 rounded-[14px]"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{line.nom}</span>
        <span className="block truncate text-sm text-muted-foreground tabular-nums">
          {t("stock", {
            quantite: formatQuantity(line.quantiteTheorique),
            unite: pluralizeUnit(line.unite, line.quantiteTheorique),
          })}
        </span>
        <span
          className={cn(
            "block truncate text-sm font-semibold tabular-nums",
            line.ecart > 0 && "text-success",
            line.ecart < 0 && "text-destructive",
            line.ecart === 0 && "text-muted-foreground",
          )}
        >
          {gapLabel(line, t("aucunEcart"))}
        </span>
      </span>
      {editable ? (
        <>
          <input
            aria-label={t("compte", { nom: line.nom })}
            inputMode="decimal"
            value={text}
            onChange={(event) =>
              setText(sanitizeQuantityInput(event.target.value, line.decimale))
            }
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className="min-h-11 w-[68px] rounded-[14px] border border-border bg-background px-3 text-center text-base font-semibold tabular-nums"
          />
          <button
            type="button"
            onClick={() => onRemove(line.productId)}
            className="press flex -mr-1.5 -ml-1 size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">{t("retirer", { nom: line.nom })}</span>
          </button>
        </>
      ) : (
        <span className="shrink-0 text-base font-bold tabular-nums">
          {formatQuantity(line.quantiteComptee)}
        </span>
      )}
    </li>
  );
}

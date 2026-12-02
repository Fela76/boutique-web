"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { parseQuantityInput, sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatGNF, formatQuantity } from "@/lib/format";
import { lineAmount, type CartLine } from "../lib/cart";

/** Le panier : une ligne par article, quantité modifiable (décimale seulement pour kg, litre…). */
export function CartList({
  lines,
  onQuantity,
  onRemove,
}: {
  lines: readonly CartLine[];
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
}) {
  const t = useTranslations("vente");
  if (lines.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("panierVide")}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {lines.map((line) => (
        <li key={line.key} className="rounded-xl border bg-card p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-medium">{line.nom}</p>
              <p className="text-xs text-muted-foreground">
                {line.libelle} · {formatGNF(line.prixUnitaire)}
              </p>
            </div>
            <button
              type="button"
              aria-label={t("retirer", { nom: line.nom })}
              onClick={() => onRemove(line.key)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <QuantityField line={line} onQuantity={onQuantity} />
            <p className="font-semibold">{formatGNF(safeAmount(line))}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function safeAmount(line: CartLine): number {
  return line.quantiteSaisie > 0 ? lineAmount(line) : 0;
}

/** Garde le texte tapé (« 1, » en cours de frappe) et ne prévient le panier que d'une quantité valide. */
function QuantityField({
  line,
  onQuantity,
}: {
  line: CartLine;
  onQuantity: (key: string, quantity: number) => void;
}) {
  const t = useTranslations("vente");
  const [text, setText] = useState(formatQuantity(line.quantiteSaisie));
  const [seen, setSeen] = useState(line.quantiteSaisie);
  // Le même article ajouté une 2e fois change la quantité depuis l'extérieur.
  if (seen !== line.quantiteSaisie) {
    setSeen(line.quantiteSaisie);
    if (parseQuantityInput(text) !== line.quantiteSaisie) {
      setText(formatQuantity(line.quantiteSaisie));
    }
  }
  return (
    <Input
      inputMode={line.decimal ? "decimal" : "numeric"}
      aria-label={t("quantite", { nom: line.nom })}
      value={text}
      onChange={(event) => {
        const next = sanitizeQuantityInput(event.target.value, line.decimal);
        setText(next);
        const parsed = parseQuantityInput(next);
        if (parsed !== null && parsed > 0) {
          setSeen(parsed);
          onQuantity(line.key, parsed);
        }
      }}
      className="h-11 w-28 text-center"
    />
  );
}

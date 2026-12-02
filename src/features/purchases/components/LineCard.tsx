"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatGNF, formatQuantity } from "@/lib/format";
import { summarizeLine, type LineDraft, type LineError } from "../lib/purchase-draft";

/** Garde les chiffres d'un montant, avec ou sans espaces. */
const digitsOnly = (text: string): string => text.replace(/[^\d\s]/g, "");

/**
 * Une ligne de l'achat, saisie dans un conditionnement : « 10 cartons de 24 à
 * 252 000 » donne « = 240 pièces · 10 500 / pièce » et le total de la ligne.
 */
export function LineCard({
  line,
  error,
  onChange,
  onRemove,
}: {
  line: LineDraft;
  error: LineError | null;
  onChange: (next: LineDraft) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("achats.formulaire.ligne");
  const summary = summarizeLine(line);
  const wholeOnly = line.packagingId !== null || !line.product.unite.decimale;
  const unit = line.product.unite.nom;
  const idPrefix = `line-${line.key}`;

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 truncate font-bold">{line.product.nom}</h3>
        <button
          type="button"
          onClick={onRemove}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted"
        >
          <X className="size-5" aria-hidden />
          <span className="sr-only">{t("retirer", { nom: line.product.nom })}</span>
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-cond`}>{t("conditionnement")}</Label>
        <select
          id={`${idPrefix}-cond`}
          value={line.packagingId ?? ""}
          onChange={(event) =>
            onChange({
              ...line,
              packagingId: event.target.value === "" ? null : event.target.value,
            })
          }
          className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-base"
        >
          <option value="">{t("uniteDeBase", { unite: unit })}</option>
          {line.packagings.map((packaging) => (
            <option key={packaging.id} value={packaging.id}>
              {packaging.nom} ({formatQuantity(packaging.quantiteBase)})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-nb`}>{t("quantite")}</Label>
          <Input
            id={`${idPrefix}-nb`}
            inputMode="decimal"
            placeholder="0"
            value={line.nb}
            aria-invalid={error === "quantite" || error === "entier"}
            onChange={(event) =>
              onChange({
                ...line,
                nb: sanitizeQuantityInput(event.target.value, !wholeOnly),
              })
            }
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-cout`}>
            {line.packagingId === null ? t("prixUnite") : t("prixConditionnement")}
          </Label>
          <Input
            id={`${idPrefix}-cout`}
            inputMode="numeric"
            placeholder="0"
            value={line.cout}
            aria-invalid={error === "cout"}
            onChange={(event) =>
              onChange({ ...line, cout: digitsOnly(event.target.value) })
            }
          />
        </div>
      </div>

      {error !== null ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`erreurs.${error}`)}
        </p>
      ) : null}
      {summary !== null ? (
        <p className="rounded-md bg-muted p-3 text-sm font-semibold tabular-nums">
          {t("resume", {
            quantite: formatQuantity(summary.quantite),
            unite: unit,
            parUnite: formatGNF(summary.coutUnitaire),
            total: formatGNF(summary.coutTotal),
          })}
        </p>
      ) : null}
    </Card>
  );
}

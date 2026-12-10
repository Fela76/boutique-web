"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatGNF, formatQuantity } from "@/lib/format";
import { inSentence, plural } from "@/lib/text/plural";
import {
  summarizeLine,
  withPackaging,
  type LineDraft,
  type LineError,
} from "../lib/purchase-draft";

/** Garde les chiffres d'un montant, avec ou sans espaces. */
const digitsOnly = (text: string): string => text.replace(/[^\d\s]/g, "");

/** Une ligne du résumé : ce que c'est à gauche, le chiffre à droite. */
function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-bold">{value}</dd>
    </div>
  );
}

/**
 * Une ligne de l'achat, saisie dans un conditionnement : « 10 cartons de 24 à
 * 252 000 » donne 240 pièces en stock, 10 500 la pièce et le total de la ligne.
 */
export function LineCard({
  line,
  arrived,
  error,
  onChange,
  onRemove,
}: {
  line: LineDraft;
  /** La marchandise est là : on peut noter sa date de péremption. */
  arrived: boolean;
  error: LineError | null;
  onChange: (next: LineDraft) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("achats.formulaire.ligne");
  const summary = summarizeLine(line);
  const wholeOnly = line.packagingId !== null || !line.product.unite.decimale;
  const unit = line.product.unite.nom;
  const idPrefix = `line-${line.key}`;
  const bought = inSentence(
    line.packagings.find((p) => p.id === line.packagingId)?.nom ?? unit,
  );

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
            onChange(
              withPackaging(line, event.target.value === "" ? null : event.target.value),
            )
          }
          className="min-h-11 w-full rounded-field bg-muted px-3 text-base"
        >
          <option value="">{t("uniteDeBase", { unite: inSentence(unit) })}</option>
          {line.packagings.map((packaging) => (
            <option key={packaging.id} value={packaging.id}>
              {t("optionConditionnement", {
                nom: inSentence(packaging.nom),
                quantite: formatQuantity(packaging.quantiteBase),
                unites: plural(inSentence(unit)),
              })}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-nb`}>
            {t("quantite", { noms: plural(bought) })}
          </Label>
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
          <Label htmlFor={`${idPrefix}-cout`}>{t("prix", { nom: bought })}</Label>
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

      {arrived ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-peremption`}>{t("peremption")}</Label>
          <Input
            id={`${idPrefix}-peremption`}
            type="date"
            value={line.datePeremption}
            onChange={(event) =>
              onChange({ ...line, datePeremption: event.target.value })
            }
          />
        </div>
      ) : null}

      {error !== null ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`erreurs.${error}`)}
        </p>
      ) : null}
      {summary !== null ? (
        <dl className="flex flex-col gap-1.5 rounded-card bg-muted p-3 text-sm tabular-nums">
          <SummaryRow
            label={t("resumeStock")}
            value={t("resumeQuantite", {
              quantite: formatQuantity(summary.quantite),
              unites: summary.quantite > 1 ? plural(inSentence(unit)) : inSentence(unit),
            })}
          />
          <SummaryRow
            label={t("resumeUnite", { unite: inSentence(unit) })}
            value={formatGNF(summary.coutUnitaire)}
          />
          <SummaryRow label={t("resumeTotal")} value={formatGNF(summary.coutTotal)} />
        </dl>
      ) : null}
    </Card>
  );
}

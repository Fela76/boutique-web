"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormError } from "@/components/shared/FormError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unitPriceFromPackaging } from "@/lib/domain/packaging";
import { formatGNF } from "@/lib/format";
import { inSentence, plural } from "@/lib/text/plural";
import { parseAmount, parseQuantity } from "../lib/amounts";
import { newDraft, type PackagingDraft, type PackagingErrors } from "../lib/form-model";

interface PackagingEditorProps {
  drafts: readonly PackagingDraft[];
  onChange: (drafts: PackagingDraft[]) => void;
  errors: Readonly<Record<string, PackagingErrors>>;
  /** Nom de l'unité de base, pour « soit 2 417 GNF / pièce ». */
  unitName: string;
}

/** Conditionnements d'un produit : Carton = 24, Pack = 6… avec prix de gros facultatif (PRD-08, PRD-09). */
export function PackagingEditor({
  drafts,
  onChange,
  errors,
  unitName,
}: PackagingEditorProps) {
  const t = useTranslations("produits.conditionnements");

  function update(key: string, patch: Partial<PackagingDraft>): void {
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card">
      <div>
        <h3 className="text-base font-bold">{t("titre")}</h3>
        <p className="text-sm text-muted-foreground">{t("aide")}</p>
      </div>
      {drafts.map((draft) => {
        const rowErrors = errors[draft.key] ?? {};
        // Les libellés reprennent le nom saisi : « Prix de vente d’1 carton ».
        const nom = inSentence(draft.nom) || t("nomParDefaut");
        const unites = plural(inSentence(unitName) || t("uniteParDefaut"));
        return (
          <fieldset
            key={draft.key}
            className="flex flex-col gap-3 rounded-card border border-border bg-card p-3"
          >
            <legend className="sr-only">
              {draft.nom.trim() === "" ? t("titre") : draft.nom}
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t("nom")} id={`nom-${draft.key}`}>
                <Input
                  id={`nom-${draft.key}`}
                  value={draft.nom}
                  placeholder={t("nomExemple")}
                  aria-invalid={rowErrors.nom === true || rowErrors.doublon === true}
                  onChange={(event) => update(draft.key, { nom: event.target.value })}
                />
              </Field>
              <Field label={t("quantite", { unites, nom })} id={`quantite-${draft.key}`}>
                <Input
                  id={`quantite-${draft.key}`}
                  inputMode="numeric"
                  value={draft.quantiteBase}
                  aria-invalid={rowErrors.quantite === true}
                  onChange={(event) =>
                    update(draft.key, { quantiteBase: event.target.value })
                  }
                />
              </Field>
              <Field label={t("prix", { nom })} id={`prix-${draft.key}`}>
                <Input
                  id={`prix-${draft.key}`}
                  inputMode="numeric"
                  value={draft.prixVente}
                  placeholder={t("prixPlaceholder")}
                  aria-invalid={rowErrors.prix === true}
                  onChange={(event) =>
                    update(draft.key, { prixVente: event.target.value })
                  }
                />
              </Field>
              <Field label={t("prixMin", { nom })} id={`prix-min-${draft.key}`}>
                <Input
                  id={`prix-min-${draft.key}`}
                  inputMode="numeric"
                  value={draft.prixMin}
                  placeholder={t("prixPlaceholder")}
                  aria-invalid={rowErrors.minimum !== undefined}
                  onChange={(event) => update(draft.key, { prixMin: event.target.value })}
                />
              </Field>
              <Field label={t("code", { nom })} id={`code-${draft.key}`}>
                <Input
                  id={`code-${draft.key}`}
                  value={draft.codeBarres}
                  onChange={(event) =>
                    update(draft.key, { codeBarres: event.target.value })
                  }
                />
              </Field>
            </div>
            <FormError
              message={
                rowErrors.nom === true
                  ? t("erreurs.nom")
                  : rowErrors.doublon === true
                    ? t("erreurs.doublon")
                    : rowErrors.quantite === true
                      ? t("erreurs.quantite")
                      : rowErrors.prix === true || rowErrors.minimum === "montant"
                        ? t("erreurs.prix")
                        : rowErrors.minimum === "minimum"
                          ? t("erreurs.minimum")
                          : null
              }
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                {perUnit(draft, unitName, t)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  onChange(drafts.filter((other) => other.key !== draft.key))
                }
              >
                <Trash2 className="size-5" aria-hidden />
                <span className="sr-only">
                  {t("retirer", { nom: draft.nom.trim() || t("titre") })}
                </span>
              </Button>
            </div>
          </fieldset>
        );
      })}
      <Button
        type="button"
        variant="outline"
        className="rounded-full"
        onClick={() => onChange([...drafts, newDraft()])}
      >
        <Plus className="size-4" aria-hidden />
        {t("ajouter")}
      </Button>
    </section>
  );
}

function Field({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

/** « soit 2 417 GNF / pièce », seulement quand la quantité et le prix de gros sont valides. */
function perUnit(
  draft: PackagingDraft,
  unitName: string,
  t: ReturnType<typeof useTranslations>,
): string | null {
  const quantity = parseQuantity(draft.quantiteBase);
  const price = parseAmount(draft.prixVente);
  if (
    quantity === null ||
    price === null ||
    !Number.isInteger(quantity) ||
    quantity <= 1
  ) {
    return null;
  }
  return t("soit", {
    prix: formatGNF(unitPriceFromPackaging(price, quantity)),
    unite: unitName,
  });
}

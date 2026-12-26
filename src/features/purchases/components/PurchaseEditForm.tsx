"use client";

import { Plus } from "lucide-react";
import { validationSummary } from "@/lib/validation";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { formatGNF } from "@/lib/format";
import { purchaseHref } from "@/lib/routes";
import { useSupplierChoices, useUpdatePurchase } from "../api/queries";
import type { PurchaseDetail } from "../api/schemas";
import {
  newLine,
  toPayload,
  totalOf,
  validateLine,
  type FormValues,
  type LineDraft,
  type LineError,
} from "../lib/purchase-draft";
import { LineCard } from "./LineCard";
import { ProductSheet } from "./ProductSheet";

/** Corriger un achat pas encore reçu : fournisseur, produits, quantités, prix, date, notes. */
export function PurchaseEditForm({
  purchase,
  initialLines,
}: {
  purchase: PurchaseDetail;
  initialLines: LineDraft[];
}) {
  const t = useTranslations("achats.formulaire");
  const tm = useTranslations("achats.modifier");
  const router = useRouter();
  const suppliers = useSupplierChoices();
  const update = useUpdatePurchase(purchase.id);
  const [values, setValues] = useState<FormValues>({
    date: purchase.date,
    supplierId: purchase.fournisseur?.id ?? null,
    fournisseurLibre: purchase.fournisseurLibre ?? "",
    notes: "",
    paiement: "RIEN",
    paye: "",
    moyen: "ESPECES",
    arrive: false,
    frais: "",
  });
  const [lines, setLines] = useState<LineDraft[]>(initialLines);
  const [errors, setErrors] = useState<Record<string, LineError | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const total = totalOf(lines);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]): void =>
    setValues((current) => ({ ...current, [key]: value }));

  function submit(event: FormEvent): void {
    event.preventDefault();
    setFormError(null);
    if (lines.length === 0) {
      setFormError(t("erreurs.aucuneLigne"));
      return;
    }
    const found = Object.fromEntries(lines.map((line) => [line.key, validateLine(line)]));
    setErrors(found);
    if (Object.values(found).some((error) => error !== null)) return;
    update.mutate(toPayload(values, lines), {
      onSuccess: () => router.replace(purchaseHref(purchase.id)),
      onError: (failure) =>
        setFormError(
          isApiError(failure) && failure.status === 409
            ? failure.message
            : isApiError(failure) && failure.code === "NETWORK"
              ? tm("horsLigne")
              : (validationSummary(failure) ?? t("erreurs.generale")),
        ),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <FormSection>
        <SearchSelect
          label={t("fournisseur")}
          placeholder={t("fournisseurNonPrecise")}
          clearLabel={t("fournisseurRetirer")}
          options={(suppliers.data ?? []).map((s) => ({ id: s.id, label: s.nom }))}
          value={values.supplierId}
          onChange={(id) => set("supplierId", id)}
        />
        {values.supplierId === null ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-libre">{t("nomLibre")}</Label>
            <Input
              kind="commercialName"
              id="edit-libre"
              value={values.fournisseurLibre}
              maxLength={120}
              onChange={(event) => set("fournisseurLibre", event.target.value)}
            />
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-date">{t("date")}</Label>
          <Input
            id="edit-date"
            type="date"
            value={values.date}
            onChange={(event) => set("date", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-notes">{t("notes")}</Label>
          <Input
            kind="text"
            id="edit-notes"
            value={values.notes}
            maxLength={500}
            placeholder={purchase.notes ?? ""}
            onChange={(event) => set("notes", event.target.value)}
          />
        </div>
      </FormSection>

      <section className="flex flex-col gap-3" aria-label={t("produits")}>
        <h2 className="text-base font-bold">{t("produits")}</h2>
        <Button
          type="button"
          variant="outline"
          className="rounded-full border-dashed"
          onClick={() => setSheetOpen(true)}
        >
          <Plus className="size-4" aria-hidden />
          {t("ajouterProduit")}
        </Button>
        {lines.map((line) => (
          <LineCard
            key={line.key}
            line={line}
            arrived={false}
            error={errors[line.key] ?? null}
            onChange={(next) =>
              setLines((current) => current.map((l) => (l.key === line.key ? next : l)))
            }
            onRemove={() =>
              setLines((current) => current.filter((l) => l.key !== line.key))
            }
          />
        ))}
      </section>

      <p className="text-sm text-muted-foreground">
        {tm("dejaPaye", { montant: formatGNF(purchase.paye) })}
      </p>
      <FormError message={formError} />
      <div className="h-16 md:hidden" aria-hidden />
      <FormFooter
        summary={
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted-foreground">{t("total")}</span>
            <span className="text-xl font-extrabold tabular-nums">
              {formatGNF(total)}
            </span>
          </div>
        }
      >
        <Button type="submit" size="lg" className="w-full" disabled={update.isPending}>
          {update.isPending ? t("enCours") : tm("enregistrer")}
        </Button>
      </FormFooter>

      <ProductSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onAdd={(product, packagings) => {
          setLines((current) => [newLine(product, packagings), ...current]);
          setSheetOpen(false);
        }}
      />
    </form>
  );
}

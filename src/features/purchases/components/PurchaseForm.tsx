"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { formatGNF } from "@/lib/format";
import { remainingToPay } from "@/lib/domain/purchase-plan";
import { useCreatePurchase, useSupplierChoices } from "../api/queries";
import { PAYMENT_METHODS } from "../api/schemas";
import {
  newLine,
  parseAmountInput,
  toPayload,
  totalOf,
  untrackableDebt,
  validateLine,
  type FormValues,
  type LineDraft,
  type LineError,
} from "../lib/purchase-draft";
import { LineCard } from "./LineCard";
import { ProductSheet } from "./ProductSheet";

const today = (): string => new Date().toISOString().slice(0, 10);

/**
 * Nouvel achat (ACH-01, ACH-02, ACH-05) : le fournisseur (fiche, nom libre ou rien),
 * les lignes saisies en conditionnements, ce qui est payé maintenant. Un achat non
 * soldé sans fiche fournisseur est accepté avec un avertissement (RG-23).
 */
export function PurchaseForm({
  initialLines = [],
  initialSupplierId = null,
}: {
  initialLines?: LineDraft[];
  initialSupplierId?: string | null;
}) {
  const t = useTranslations("achats.formulaire");
  const tMoyen = useTranslations("achats.detail.moyen");
  const router = useRouter();
  const suppliers = useSupplierChoices();
  const create = useCreatePurchase();
  const [values, setValues] = useState<FormValues>({
    date: today(),
    supplierId: initialSupplierId,
    fournisseurLibre: "",
    notes: "",
    paye: "",
    moyen: "ESPECES",
  });
  const [lines, setLines] = useState<LineDraft[]>(initialLines);
  const [errors, setErrors] = useState<Record<string, LineError | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const total = totalOf(lines);
  const paid = parseAmountInput(values.paye) ?? 0;
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]): void =>
    setValues((current) => ({ ...current, [key]: value }));

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "PAYMENT_EXCEEDS_DEBT") return t("erreurs.paiementTrop");
      if (failure.code === "DECIMAL_NOT_ALLOWED") return t("erreurs.entier");
    }
    return t("erreurs.generale");
  }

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
    if (paid > total) {
      setFormError(t("erreurs.paiementTrop"));
      return;
    }
    create.mutate(toPayload(values, lines), {
      onSuccess: (purchase) => router.push(`/achats/${purchase.id}`),
      onError: (failure) => setFormError(messageFor(failure)),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <FormSection>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="purchase-date">{t("date")}</Label>
          <Input
            id="purchase-date"
            type="date"
            value={values.date}
            onChange={(event) => set("date", event.target.value)}
          />
        </div>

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
            <Label htmlFor="purchase-libre">{t("nomLibre")}</Label>
            <Input
              id="purchase-libre"
              value={values.fournisseurLibre}
              maxLength={120}
              placeholder={t("nomLibreExemple")}
              onChange={(event) => set("fournisseurLibre", event.target.value)}
            />
          </div>
        ) : null}
      </FormSection>

      <section className="flex flex-col gap-3" aria-label={t("produits")}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-extrabold">{t("produits")}</h2>
          {lines.length > 0 ? (
            <span className="text-sm text-muted-foreground">
              {t("nombreProduits", { count: lines.length })}
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          className="rounded-full border-dashed"
          onClick={() => setSheetOpen(true)}
        >
          <Plus className="size-4" aria-hidden />
          {t("ajouterProduit")}
        </Button>
        {lines.length === 0 ? (
          <p className="rounded-card bg-muted p-4 text-center text-sm text-muted-foreground">
            {t("aucunProduit")}
          </p>
        ) : null}
        {lines.map((line) => (
          <LineCard
            key={line.key}
            line={line}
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

      {lines.length > 0 ? (
        <Card className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="purchase-paye">{t("paye")}</Label>
            <Input
              id="purchase-paye"
              inputMode="numeric"
              placeholder="0"
              value={values.paye}
              onChange={(event) =>
                set("paye", event.target.value.replace(/[^\d\s]/g, ""))
              }
            />
          </div>
          {paid > 0 ? (
            <ChoiceChips
              label={t("moyen")}
              options={PAYMENT_METHODS.map((value) => ({ value, label: tMoyen(value) }))}
              value={values.moyen}
              onChange={(value) => set("moyen", value)}
            />
          ) : null}
          {untrackableDebt(values.supplierId, total, paid) ? (
            <p
              role="status"
              className="rounded-[18px] bg-warning-muted p-3 text-sm text-warning"
            >
              {t("avertissementNonSuivi")}
            </p>
          ) : null}
        </Card>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="purchase-notes">{t("notes")}</Label>
        <Input
          id="purchase-notes"
          value={values.notes}
          maxLength={500}
          onChange={(event) => set("notes", event.target.value)}
        />
      </div>

      <FormError message={formError} />
      {lines.length > 0 ? <div className="h-16 md:hidden" aria-hidden /> : null}
      <FormFooter
        summary={
          lines.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-muted-foreground">{t("total")}</span>
                <span className="text-xl font-extrabold tabular-nums">
                  {formatGNF(total)}
                </span>
              </div>
              {paid > 0 ? (
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{t("resteDu")}</span>
                  <span className="font-bold tabular-nums">
                    {formatGNF(remainingToPay(total, paid))}
                  </span>
                </div>
              ) : null}
            </div>
          ) : undefined
        }
      >
        <Button type="submit" size="lg" className="w-full" disabled={create.isPending}>
          {create.isPending ? t("enCours") : t("enregistrer")}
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

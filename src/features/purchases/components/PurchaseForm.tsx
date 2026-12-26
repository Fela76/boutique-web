"use client";

import { purchaseHref } from "@/lib/routes";
import { validationSummary } from "@/lib/validation";
import { Plus, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import {
  PurchaseSheet,
  usePrintSheet,
  type SheetGroup,
} from "@/components/shared/PurchaseSheet";
import { MoreOptions } from "@/components/shared/MoreOptions";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { formatGNF, formatQuantity } from "@/lib/format";
import { parseQuantityInput } from "@/lib/domain/quantity-input";
import { inSentence, plural } from "@/lib/text/plural";
import { remainingToPay } from "@/lib/domain/purchase-plan";
import { useCreatePurchase, useSupplierChoices } from "../api/queries";
import {
  newLine,
  paidAmount,
  summarizeLine,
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
import { PurchaseSettlement } from "./PurchaseSettlement";

const today = (): string => new Date().toISOString().slice(0, 10);

/** « 2 cartons » : la quantité saisie avec son conditionnement, ou l'unité de base. */
function quantityText(line: LineDraft): string {
  const count = parseQuantityInput(line.nb);
  if (count === null || count <= 0) return "";
  const name = inSentence(
    line.packagings.find((p) => p.id === line.packagingId)?.nom ?? line.product.unite.nom,
  );
  return `${formatQuantity(count)} ${count > 1 ? plural(name) : name}`;
}

/**
 * Nouvel achat (ACH-01, ACH-02, ACH-03, ACH-05) sur une seule page : à qui, quoi,
 * est-ce arrivé, est-ce payé. Venu de « À commander », c'est une commande : rien n'est
 * encore arrivé ni payé. Un reste à payer sans fiche fournisseur est accepté avec un
 * avertissement (RG-23).
 */
export function PurchaseForm({
  initialLines = [],
  initialSupplierId = null,
}: {
  initialLines?: LineDraft[];
  initialSupplierId?: string | null;
}) {
  const t = useTranslations("achats.formulaire");
  const router = useRouter();
  const suppliers = useSupplierChoices();
  const create = useCreatePurchase();
  const isOrder = initialLines.length > 0;
  const [values, setValues] = useState<FormValues>({
    date: today(),
    supplierId: initialSupplierId,
    fournisseurLibre: "",
    notes: "",
    paiement: isOrder ? "RIEN" : "TOUT",
    paye: "",
    moyen: "ESPECES",
    arrive: !isOrder,
    frais: "",
  });
  const [lines, setLines] = useState<LineDraft[]>(initialLines);
  const [errors, setErrors] = useState<Record<string, LineError | null>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const printing = usePrintSheet();
  const tFeuille = useTranslations("feuilleAchat");

  const total = totalOf(lines);
  const paid = paidAmount(values, total);
  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]): void =>
    setValues((current) => ({ ...current, [key]: value }));

  const supplierName =
    suppliers.data?.find((s) => s.id === values.supplierId)?.nom ??
    (values.fournisseurLibre.trim() === "" ? null : values.fournisseurLibre.trim());
  const sheet: SheetGroup = {
    key: "achat",
    fournisseur: supplierName,
    lignes: lines.map((line) => ({
      key: line.key,
      nom: line.product.nom,
      stock: `${formatQuantity(line.product.stock)} ${line.product.unite.nom}`,
      quantite: quantityText(line),
      cout: summarizeLine(line)?.coutTotal ?? null,
    })),
  };

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "PAYMENT_EXCEEDS_DEBT") return t("erreurs.paiementTrop");
      if (failure.code === "DECIMAL_NOT_ALLOWED") return t("erreurs.entier");
    }
    return validationSummary(failure) ?? t("erreurs.generale");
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
    if (values.paiement === "PARTIE" && paid === 0) {
      setFormError(t("erreurs.montantPaye"));
      return;
    }
    const supplier = suppliers.data?.find((s) => s.id === values.supplierId);
    const context = {
      lines,
      supplier: supplier === undefined ? null : { id: supplier.id, nom: supplier.nom },
    };
    create.mutate(
      { payload: toPayload(values, lines), context },
      {
        onSuccess: (purchase) => router.push(purchaseHref(purchase.id)),
        onError: (failure) => setFormError(messageFor(failure)),
      },
    );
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
            <Label htmlFor="purchase-libre">{t("nomLibre")}</Label>
            <Input
              kind="commercialName"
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
          <h2 className="text-base font-bold">{t("produits")}</h2>
          {lines.length > 0 ? (
            <span className="text-sm text-muted-foreground">
              {t("nombreProduits", { count: lines.length })}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:[&>*:only-child]:col-span-2">
          <Button
            type="button"
            variant="outline"
            className="rounded-full border-dashed"
            onClick={() => setSheetOpen(true)}
          >
            <Plus className="size-4" aria-hidden />
            {t("ajouterProduit")}
          </Button>
          {lines.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => printing.print()}
            >
              <Printer className="size-4" aria-hidden />
              {tFeuille("imprimer")}
            </Button>
          ) : null}
        </div>
        {lines.length === 0 ? (
          <p className="rounded-card bg-muted p-4 text-center text-sm text-muted-foreground">
            {t("aucunProduit")}
          </p>
        ) : (
          <>
            <PurchaseSheet
              groups={[sheet]}
              only={printing.only}
              active={printing.active}
            />
          </>
        )}
        {lines.map((line) => (
          <LineCard
            key={line.key}
            line={line}
            arrived={values.arrive}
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
        <PurchaseSettlement
          values={values}
          set={set}
          untrackable={untrackableDebt(values.supplierId, total, paid)}
        />
      ) : null}

      <MoreOptions>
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="purchase-notes">{t("notes")}</Label>
            <Input
              kind="text"
              id="purchase-notes"
              value={values.notes}
              maxLength={500}
              onChange={(event) => set("notes", event.target.value)}
            />
          </div>
        </FormSection>
      </MoreOptions>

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
              {paid < total ? (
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

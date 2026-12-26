"use client";

import { useTranslations } from "next-intl";
import { validationSummary } from "@/lib/validation";
import { useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import {
  parseQuantityInput,
  sanitizeQuantityInput,
  valueAtCost,
} from "@/lib/domain/quantity-input";
import { formatGNF, formatQuantity } from "@/lib/format";
import {
  CORRECTION_REASONS,
  useCorrectStock,
  type CorrectionReason,
  type CorrectionResult,
} from "../api/useCorrectStock";
import type { Product } from "../api/schemas";
import { pluralize } from "../lib/stock-display";

/** « +2 » ou « −4 » avec la virgule française (le vrai signe moins). */
function signed(value: number): string {
  const text = formatQuantity(Math.abs(value));
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text;
}

/**
 * « Corriger le stock » (STK-02) : on saisit la quantité comptée, l'application
 * calcule l'écart. La correction est un mouvement : l'ancien chiffre reste visible.
 */
export function CorrectionSheet({
  product,
  open,
  onClose,
  onCorrected,
}: {
  product: Product;
  open: boolean;
  onClose: () => void;
  onCorrected: (result: CorrectionResult) => void;
}) {
  const t = useTranslations("produits.correction");
  const tMotif = useTranslations("stock.mouvements.motif");
  const correct = useCorrectStock();
  const [counted, setCounted] = useState("");
  const [reason, setReason] = useState<CorrectionReason | null>(null);
  const [precision, setPrecision] = useState("");
  const [error, setError] = useState<string | null>(null);

  const amount = parseQuantityInput(counted);
  const gap = amount === null ? null : Math.round((amount - product.stock) * 1000) / 1000;
  const cost =
    product.coutRevient !== undefined && product.coutRevient > 0
      ? product.coutRevient
      : product.prixAchat;
  const unit = pluralize(product.unite.nom, product.stock);

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "REASON_INVALID") return t("erreurs.precision");
      if (failure.code === "DECIMAL_NOT_ALLOWED") return t("erreurs.entier");
    }
    return validationSummary(failure) ?? t("erreurs.generale");
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (amount === null) {
      setError(t("erreurs.compte"));
      return;
    }
    if (reason === null) {
      setError(t("erreurs.motif"));
      return;
    }
    const note = precision.trim();
    if (reason === "AUTRE" && note === "") {
      setError(t("erreurs.precision"));
      return;
    }
    setError(null);
    correct.mutate(
      {
        productId: product.id,
        quantiteComptee: amount,
        motif: reason,
        ...(note !== "" ? { precision: note } : {}),
      },
      {
        onSuccess: (result) => {
          setCounted("");
          setReason(null);
          setPrecision("");
          onCorrected(result);
        },
        onError: (failure) => setError(messageFor(failure)),
      },
    );
  }

  return (
    <FullScreenSheet
      open={open}
      title={t("titre")}
      onClose={onClose}
      footer={
        <Button
          type="submit"
          form="correction-form"
          size="lg"
          className="w-full"
          disabled={correct.isPending}
        >
          {correct.isPending ? t("enCours") : t("enregistrer")}
        </Button>
      }
    >
      <form
        id="correction-form"
        onSubmit={submit}
        className="flex flex-col gap-5"
        noValidate
      >
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("stockActuel", {
            nom: product.nom,
            stock: formatQuantity(product.stock),
            unite: unit,
          })}
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="correction-counted">{t("compte")}</Label>
          <Input
            id="correction-counted"
            kind="quantity"
            placeholder="0"
            className="h-14 bg-muted text-[22px] font-bold"
            value={counted}
            onChange={(event) =>
              setCounted(
                sanitizeQuantityInput(event.target.value, product.unite.decimale),
              )
            }
          />
        </div>
        {gap !== null ? (
          <p className="rounded-field bg-muted p-3 text-sm font-semibold tabular-nums">
            {t("ecart", { ecart: signed(gap) })}
            {cost !== undefined && gap !== 0
              ? ` · ${formatGNF(valueAtCost(Math.abs(gap), cost))}`
              : ""}
          </p>
        ) : null}
        <ChoiceChips
          label={t("motif")}
          options={CORRECTION_REASONS.map((value) => ({ value, label: tMotif(value) }))}
          value={reason}
          onChange={setReason}
        />
        <p className="-mt-2 text-sm text-muted-foreground">{t("historique")}</p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="correction-precision">{t("precision")}</Label>
          <Input
            kind="text"
            id="correction-precision"
            maxLength={200}
            placeholder={t("precisionExemple")}
            value={precision}
            onChange={(event) => setPrecision(event.target.value)}
          />
        </div>
        <FormError message={error} />
      </form>
    </FullScreenSheet>
  );
}

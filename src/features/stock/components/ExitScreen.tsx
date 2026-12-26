"use client";

import { movementHref } from "@/lib/routes";
import { validationSummary } from "@/lib/validation";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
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
import { useCreateExit, useProductChoice } from "../api/queries";
import { EXIT_REASONS, type ExitReason, type ProductChoice } from "../api/schemas";
import { pluralizeUnit } from "../lib/movement-display";
import { ProductPicker } from "./ProductPicker";

/** Coût unitaire connu de l'admin : le coût de revient, à défaut le prix d'achat. */
function unitCost(product: ProductChoice): number | null {
  if (product.coutRevient !== undefined && product.coutRevient > 0) {
    return product.coutRevient;
  }
  return product.prixAchat ?? null;
}

/**
 * Sortie hors vente (STK-05) : produit, quantité, motif neutre (RG-24), précision
 * pour « Autre ». La perte estimée s'affiche au coût de revient.
 */
export function ExitScreen() {
  const t = useTranslations("stock.sortie");
  const tMotif = useTranslations("stock.mouvements.motif");
  const router = useRouter();
  const [params] = useQueryStates({ produit: parseAsString });
  const preset = useProductChoice(params.produit);
  const exit = useCreateExit();
  const [picked, setPicked] = useState<ProductChoice | null>(null);
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState<ExitReason | null>(null);
  const [precision, setPrecision] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const product = picked ?? preset.data ?? null;
  const amount = parseQuantityInput(quantity);
  const cost = product === null ? null : unitCost(product);
  const loss =
    amount !== null && amount > 0 && cost !== null ? valueAtCost(amount, cost) : null;

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "REASON_INVALID") return t("erreurs.precision");
      if (failure.code === "DECIMAL_NOT_ALLOWED") return t("erreurs.entier");
      if (failure.status === 404) return t("erreurs.introuvable");
    }
    return validationSummary(failure) ?? t("erreurs.generale");
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    setSubmitted(true);
    if (product === null || amount === null || amount <= 0) {
      setError(t("erreurs.produitQuantite"));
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
    exit.mutate(
      {
        product,
        payload: {
          productId: product.id,
          quantite: amount,
          motif: reason,
          ...(note !== "" ? { precision: note } : {}),
        },
      },
      {
        onSuccess: (movement) => router.push(movementHref(movement.id)),
        onError: (failure) => setError(messageFor(failure)),
      },
    );
  }

  return (
    <>
      <ScreenHeader title={t("titre")} closeHref="/stock/mouvements" />
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <ProductPicker
          value={product}
          onChange={(choice) => {
            setPicked(choice);
            setQuantity((current) =>
              sanitizeQuantityInput(current, choice.unite.decimale),
            );
          }}
          invalid={submitted && product === null}
        />
        <div className="flex items-end gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor="exit-quantity">
              {product === null
                ? t("quantite")
                : t("quantiteUnite", { unite: product.unite.nom })}
            </Label>
            <Input
              id="exit-quantity"
              kind="quantity"
              placeholder="0"
              value={quantity}
              aria-invalid={submitted && (amount === null || amount <= 0)}
              onChange={(event) =>
                setQuantity(
                  sanitizeQuantityInput(
                    event.target.value,
                    product?.unite.decimale ?? false,
                  ),
                )
              }
            />
          </div>
          {product !== null ? (
            <p className="pb-3 text-sm text-muted-foreground tabular-nums">
              {t("stock", {
                stock: formatQuantity(product.stock),
                unite: pluralizeUnit(product.unite.nom, product.stock),
              })}
            </p>
          ) : null}
        </div>
        <ChoiceChips
          label={t("motif")}
          options={EXIT_REASONS.map((value) => ({ value, label: tMotif(value) }))}
          value={reason}
          onChange={setReason}
          invalid={submitted}
        />
        {reason === "AUTRE" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="exit-precision">{t("precision")}</Label>
            <Input
              kind="text"
              id="exit-precision"
              maxLength={200}
              placeholder={t("precisionExemple")}
              value={precision}
              aria-invalid={submitted && precision.trim() === ""}
              onChange={(event) => setPrecision(event.target.value)}
            />
          </div>
        ) : null}
        {loss !== null ? (
          <p className="rounded-card bg-muted p-3 text-sm font-semibold">
            {t("perteEstimee", { montant: formatGNF(loss) })}
          </p>
        ) : null}
        <FormError message={error} />
        <FormFooter>
          <Button type="submit" size="lg" className="w-full" disabled={exit.isPending}>
            {exit.isPending ? t("enCours") : t("enregistrer")}
          </Button>
        </FormFooter>
      </form>
    </>
  );
}

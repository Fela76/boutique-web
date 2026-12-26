"use client";

import { useTranslations } from "next-intl";
import { validationSummary } from "@/lib/validation";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { MoreOptions } from "@/components/shared/MoreOptions";
import { QuantityField } from "@/components/shared/QuantityField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatQuantity } from "@/lib/format";
import { useQuickAddStock } from "@/lib/quick-add/mutations";
import type { QuickAddResult } from "@/lib/quick-add/schemas";
import { inSentence, plural } from "@/lib/text/plural";
import type { Packaging, Product } from "../api/schemas";
import { parseAmount, parseQuantity } from "../lib/amounts";
import { SupplierField } from "./SupplierField";

const BASE = "base";

/**
 * « Ajouter du stock » : de la marchandise est arrivée, on dit combien. Un carton connu se compte en
 * cartons, l'application fait le calcul. Le prix payé est facultatif et réservé au patron.
 */
export function AddStockSheet({
  product,
  packagings,
  open,
  onClose,
  onAdded,
}: {
  product: Product;
  packagings: readonly Packaging[];
  open: boolean;
  onClose: () => void;
  onAdded: (result: QuickAddResult) => void;
}) {
  const t = useTranslations("produits.ajouterStock");
  const tErreurs = useTranslations("erreurs");
  const user = useCurrentUser().data;
  const add = useQuickAddStock();
  const seesCost = can(user, "products.read-cost");
  const [quantity, setQuantity] = useState("");
  const [basis, setBasis] = useState(BASE);
  const [price, setPrice] = useState("");
  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unit = inSentence(product.unite.nom);
  const packaging = packagings.find((candidate) => candidate.id === basis);
  const amount = parseQuantity(quantity);
  const inBase =
    amount === null
      ? null
      : Math.round(amount * (packaging?.quantiteBase ?? 1) * 1000) / 1000;
  const decimal = product.unite.decimale && packaging === undefined;
  const options = [
    { value: BASE, label: product.unite.nom },
    ...packagings.map((p) => ({ value: p.id, label: p.nom })),
  ];

  async function submit(): Promise<void> {
    setError(null);
    if (amount === null || amount <= 0) return setError(t("erreurQuantite"));
    if (!decimal && !Number.isInteger(amount)) return setError(t("erreurEntier"));
    const cost = price.trim() === "" ? null : parseAmount(price);
    if (price.trim() !== "" && cost === null) return setError(t("erreurMontant"));
    try {
      const result = await add.mutateAsync({
        quantiteBase: inBase ?? 0,
        payload: {
          productId: product.id,
          quantite: amount,
          ...(packaging === undefined ? {} : { packagingId: packaging.id }),
          ...(seesCost && cost !== null ? { prixUnitaire: cost } : {}),
          ...(seesCost && supplierId !== null ? { supplierId } : {}),
        },
      });
      setQuantity("");
      setPrice("");
      onAdded(result);
    } catch (failure) {
      setError(
        validationSummary(failure) ??
          (isApiError(failure) ? failure.message : tErreurs("generique")),
      );
    }
  }

  return (
    <FullScreenSheet
      open={open}
      title={t("titre", { nom: product.nom })}
      onClose={onClose}
      footer={
        <Button
          type="button"
          className="flex-1"
          disabled={add.isPending}
          onClick={() => void submit()}
        >
          {add.isPending ? t("enCours") : t("valider")}
        </Button>
      }
    >
      <div className="flex flex-col gap-3.5">
        <QuantityField
          id="stock-quantite"
          label={t("combien")}
          value={quantity}
          onChange={setQuantity}
          decimal={decimal}
          lessLabel={t("moins")}
          moreLabel={t("plus")}
        />
        {packagings.length > 0 ? (
          <ChoiceChips
            label={t("arriveEn")}
            options={options}
            value={basis}
            onChange={setBasis}
          />
        ) : null}
        {packaging !== undefined && inBase !== null && inBase > 0 ? (
          <p role="status" className="rounded-field bg-muted p-3 text-sm font-semibold">
            {t("entrent", {
              quantite: formatQuantity(inBase),
              unite: inBase > 1 ? plural(unit) : unit,
            })}
          </p>
        ) : null}
        {seesCost ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="stock-prix">
              {t("prix", {
                unite: packaging === undefined ? unit : inSentence(packaging.nom),
              })}
            </Label>
            <Input
              id="stock-prix"
              kind="amount"
              placeholder={t("prixPlaceholder")}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">{t("prixAide")}</p>
          </div>
        ) : null}
        {seesCost && can(user, "suppliers.manage") ? (
          <MoreOptions>
            <SupplierField value={supplierId} onChange={setSupplierId} />
          </MoreOptions>
        ) : null}
        <FormError message={error} />
      </div>
    </FullScreenSheet>
  );
}

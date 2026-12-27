"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useTranslations } from "next-intl";
import {
  cleanValue,
  useFieldMessage,
  validationSummary,
  verdictOf,
} from "@/lib/validation";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { NameSuggestInput } from "@/components/shared/NameSuggestInput";
import { QuantityField } from "@/components/shared/QuantityField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { parseQuantityInput } from "@/lib/domain/quantity-input";
import { inUnitOrder } from "@/lib/domain/unit-order";
import { getDb, type LocalUnit } from "@/lib/offline/db";
import { useQuickCreateProduct } from "@/lib/quick-add/mutations";
import { categoryIdFor, type NameSuggestion } from "@/lib/suggestions/search";

/** Ce qu'on sait déjà du produit manquant : le texte cherché, ou le code scanné. */
export interface ProductSeed {
  nom: string;
  codeBarres: string;
}

/**
 * Un produit manque pendant une vente : on le crée ici, sans quitter la vente ni vider le panier.
 * Trois questions seulement : le nom, combien il en reste, comment on le vend. Le patron peut aussi
 * donner un prix ; un vendeur n'en donne pas (le patron le complétera).
 */
export function CreateProductSheet({
  seed,
  units,
  onClose,
  onCreated,
}: {
  seed: ProductSeed;
  units: readonly LocalUnit[];
  onClose: () => void;
  /** Le produit est créé : la vente le met au panier. */
  onCreated: (productId: string) => void;
}) {
  const t = useTranslations("vente.creer");
  const fieldText = useFieldMessage();
  const tErreurs = useTranslations("erreurs");
  const user = useCurrentUser().data;
  const create = useQuickCreateProduct();
  const patron = can(user, "products.write");
  // Les unités dans l’ordre du profil de la boutique (sans ordre : comme avant).
  const active = inUnitOrder(units.filter((unit) => unit.actif)).slice(0, 5);
  // Les catégories de l’appareil : une suggestion y retrouve la sienne, sans Internet.
  const categories = useLiveQuery(() => getDb().categories.toArray(), []);
  const piece = active.find((unit) => /^pi[eè]ce/i.test(unit.nom)) ?? active[0];
  const [nom, setNom] = useState(seed.nom);
  const [quantity, setQuantity] = useState("");
  const [unitId, setUnitId] = useState(piece?.id ?? "");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unit = active.find((candidate) => candidate.id === unitId);
  const chosenCategory = categories?.find((category) => category.id === categoryId);

  function pickSuggestion(suggestion: NameSuggestion): void {
    setNom(suggestion.nom);
    setCategoryId(categoryIdFor(suggestion.categorie, categories ?? []));
  }

  async function submit(): Promise<void> {
    setError(null);
    const amount = parseQuantityInput(quantity);
    const cost = price.trim() === "" ? null : Number(price.replace(/\s/g, ""));
    const nameVerdict = verdictOf({ type: "commercial" }, nom);
    if (nameVerdict !== null) return setError(fieldText.message(nameVerdict));
    if (unit === undefined) return setError(t("erreurUnite"));
    if (amount === null || (!unit.decimale && !Number.isInteger(amount)))
      return setError(t("erreurQuantite"));
    if (cost !== null && !Number.isInteger(cost)) return setError(t("erreurPrix"));
    try {
      const result = await create.mutateAsync({
        nom: cleanValue({ type: "commercial" }, nom),
        unitId: unit.id,
        quantite: amount,
        ...(patron ? { prixVente: cost } : {}),
        ...(categoryId === null ? {} : { categoryId }),
        ...(seed.codeBarres === "" ? {} : { codeBarres: seed.codeBarres }),
        // Dans la vente, la caisse décide : un produit au même nom n'arrête pas le vendeur.
        ignorerDoublon: true,
      });
      onCreated(result.productId);
    } catch (failure) {
      setError(
        validationSummary(failure) ??
          (isApiError(failure) ? failure.message : tErreurs("generique")),
      );
    }
  }

  return (
    <FullScreenSheet
      open
      title={t("titre")}
      onClose={onClose}
      footer={
        <Button
          type="button"
          className="flex-1"
          disabled={create.isPending}
          onClick={() => void submit()}
        >
          {create.isPending ? t("enCours") : t("valider")}
        </Button>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="creer-nom">{t("nom")}</Label>
          <NameSuggestInput
            id="creer-nom"
            value={nom}
            onChange={setNom}
            onPick={pickSuggestion}
          />
          {chosenCategory === undefined ? null : (
            <p className="text-sm text-muted-foreground">
              {t("categorie", { nom: chosenCategory.nom })}
            </p>
          )}
        </div>
        {seed.codeBarres !== "" ? (
          <p className="text-sm text-muted-foreground">
            {t("code", { code: seed.codeBarres })}
          </p>
        ) : null}
        <QuantityField
          id="creer-quantite"
          label={t("combien")}
          value={quantity}
          onChange={setQuantity}
          decimal={unit?.decimale ?? false}
          lessLabel={t("moins")}
          moreLabel={t("plus")}
        />
        <ChoiceChips
          label={t("venduPar")}
          options={active.map((candidate) => ({
            value: candidate.id,
            label: candidate.nom,
          }))}
          value={unitId === "" ? null : unitId}
          onChange={setUnitId}
        />
        {patron ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="creer-prix">{t("prix")}</Label>
            <Input
              id="creer-prix"
              kind="amount"
              placeholder={t("prixPlaceholder")}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </div>
        ) : null}
        <FormError message={error} />
      </div>
    </FullScreenSheet>
  );
}

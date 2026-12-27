"use client";

import { useTranslations } from "next-intl";
import { isMessageCode, useFieldMessage, validationSummary } from "@/lib/validation";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { MoreOptions } from "@/components/shared/MoreOptions";
import { QuantityField } from "@/components/shared/QuantityField";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { NameSuggestInput } from "@/components/shared/NameSuggestInput";
import { Input } from "@/components/ui/input";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useQuickCreateProduct } from "@/lib/quick-add/mutations";
import { productHref } from "@/lib/routes";
import { categoryIdFor, type NameSuggestion } from "@/lib/suggestions/search";
import { useSuggestionsEnabled } from "@/lib/suggestions/use-name-suggestions";
import { useCategories, useUnits } from "../api/queries";
import {
  EMPTY_QUICK,
  toQuickPayload,
  validateQuick,
  type QuickErrors,
  type QuickValues,
} from "../lib/quick-add-model";
import { CategoryField } from "./CategoryField";
import { FormField } from "./FormField";
import { ProductImageField } from "./ProductImageField";
import { QuickAddDone, type AddedProduct } from "./QuickAddDone";
import { UnitChoice } from "./UnitChoice";

/** Un produit au même nom existe déjà : on propose d'y ajouter du stock plutôt que d'en créer un second. */
interface Duplicate {
  productId: string;
  nom: string;
}

/**
 * « Ajouter un produit » : la photo, le nom, combien il y en a. Le reste (prix, catégorie, code-barres)
 * est facultatif et se complète plus tard. « Plusieurs produits à la suite » vide l'écran après chaque
 * ajout, pour ranger les rayons sans quitter l'écran.
 */
export function QuickAddScreen({
  initialName = "",
  initialCode = "",
}: {
  initialName?: string;
  initialCode?: string;
}) {
  const t = useTranslations("produits.ajoutProduit");
  const tErreurs = useTranslations("erreurs");
  const fieldText = useFieldMessage();
  const router = useRouter();
  const toast = useToast();
  const user = useCurrentUser().data;
  const units = useUnits();
  const categories = useCategories();
  const suggestionsOn = useSuggestionsEnabled();
  const create = useQuickCreateProduct();
  const patron = can(user, "products.write");
  const seesCost = can(user, "products.read-cost");

  const [typed, setValues] = useState<QuickValues>({
    ...EMPTY_QUICK,
    nom: initialName,
    codeBarres: initialCode,
  });
  const [errors, setErrors] = useState<QuickErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null);
  const [series, setSeries] = useState(false);
  const [added, setAdded] = useState<AddedProduct[]>([]);
  const [finished, setFinished] = useState(false);
  const [fieldKey, setFieldKey] = useState(0);

  const pieceId = units.data?.find((unit) => unit.code === "PIECE" && unit.actif)?.id;
  // Le cas courant est préchoisi : on vend à la pièce.
  const values: QuickValues = {
    ...typed,
    unitId: typed.unitId === "" ? (pieceId ?? "") : typed.unitId,
  };

  const unit = units.data?.find((candidate) => candidate.id === values.unitId);
  const chosenCategory = categories.data?.find((c) => c.id === values.categoryId);

  function set<K extends keyof QuickValues>(key: K, value: QuickValues[K]): void {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  /** Une suggestion touchée : le nom, et la catégorie si elle existe et est active dans la boutique. */
  function pickSuggestion(suggestion: NameSuggestion): void {
    const categoryId = categoryIdFor(suggestion.categorie, categories.data ?? []);
    setValues((current) => ({
      ...current,
      nom: suggestion.nom,
      categoryId: categoryId ?? current.categoryId,
    }));
    setErrors((current) => ({ ...current, nom: undefined }));
  }

  async function submit(ignoreDuplicate: boolean): Promise<void> {
    setFormError(null);
    setDuplicate(null);
    const found = validateQuick(values, unit?.decimale ?? false);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const payload = {
      ...toQuickPayload(values, { sellPrice: patron, cost: seesCost }),
      ...(ignoreDuplicate ? { ignorerDoublon: true } : {}),
    };
    try {
      const result = await create.mutateAsync(payload);
      const item: AddedProduct = {
        productId: result.productId,
        nom: result.nom === "" ? payload.nom : result.nom,
        quantite: payload.quantite,
        unite: result.unite === "" ? (unit?.nom ?? "") : result.unite,
        enAttente: result.enAttente === true,
      };
      setAdded((current) => [...current, item]);
      // Une série n'a pas d'écran de fin à chaque produit : un message suffit.
      if (series) toast.show(t("ajoute", { nom: item.nom }));
      reset();
      setFinished(!series);
    } catch (error) {
      showError(error);
    }
  }

  function reset(): void {
    setValues({ ...EMPTY_QUICK, unitId: values.unitId });
    setFieldKey((key) => key + 1);
  }

  function showError(error: unknown): void {
    if (isApiError(error) && error.code === "PRODUCT_NAME_EXISTS") {
      const id = error.details?.productId;
      setDuplicate({
        productId: typeof id === "string" ? id : "",
        nom: values.nom.trim(),
      });
    } else if (isApiError(error) && error.code === "BARCODE_ALREADY_USED") {
      setFormError(error.message);
    } else {
      setFormError(validationSummary(error) ?? tErreurs("generique"));
    }
  }

  const tField = (code: string | undefined): string | null =>
    code === undefined
      ? null
      : isMessageCode(code)
        ? fieldText.message(code)
        : t(`erreurs.${code}`);

  if (finished) {
    return (
      <>
        <ScreenHeader title={t("titre")} closeHref="/produits" />
        <QuickAddDone
          added={added}
          canSell={can(user, "sales.create")}
          onAnother={() => {
            setAdded([]);
            setFinished(false);
          }}
        />
      </>
    );
  }

  return (
    <>
      <ScreenHeader title={t("titre")} closeHref="/produits" />
      <form
        key={fieldKey}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit(false);
        }}
        className="flex flex-col gap-3.5 pb-24"
      >
        <FormError message={formError} />
        {duplicate !== null ? (
          <FormSection>
            <p role="alert" className="font-semibold">
              {t("doublon.titre", { nom: duplicate.nom })}
            </p>
            <p className="text-sm text-muted-foreground">{t("doublon.aide")}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              {duplicate.productId !== "" ? (
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() =>
                    router.push(`${productHref(duplicate.productId)}&ajouterStock=1`)
                  }
                >
                  {t("doublon.stock")}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => void submit(true)}
              >
                {t("doublon.creer")}
              </Button>
            </div>
          </FormSection>
        ) : null}

        <FormSection>
          <ProductImageField
            value={values.imageUrl}
            onChange={(url) => set("imageUrl", url)}
          />
          <FormField label={t("nom")} id="quick-nom" error={tField(errors.nom)}>
            <NameSuggestInput
              id="quick-nom"
              placeholder={t("nomExemple")}
              value={values.nom}
              invalid={errors.nom !== undefined}
              onChange={(nom) => set("nom", nom)}
              onPick={pickSuggestion}
            />
            {suggestionsOn && chosenCategory !== undefined ? (
              <p className="text-sm text-muted-foreground">
                {t("categorieChoisie", { nom: chosenCategory.nom })}
              </p>
            ) : null}
          </FormField>
        </FormSection>

        <FormSection>
          <QuantityField
            id="quick-quantite"
            label={t("combien")}
            hint={t("combienAide")}
            value={values.quantite}
            onChange={(value) => set("quantite", value)}
            decimal={unit?.decimale ?? false}
            error={tField(errors.quantite)}
            lessLabel={t("moins")}
            moreLabel={t("plus")}
          />
          <UnitChoice
            value={values.unitId}
            onChange={(id) => set("unitId", id)}
            error={tField(errors.unitId)}
          />
          {patron ? (
            <FormField
              label={t("prixVente")}
              id="quick-prix"
              hint={t("prixVenteAide")}
              error={tField(errors.prixVente)}
            >
              <Input
                id="quick-prix"
                kind="amount"
                placeholder={t("montantPlaceholder")}
                value={values.prixVente}
                onChange={(event) => set("prixVente", event.target.value)}
              />
            </FormField>
          ) : null}
        </FormSection>

        <MoreOptions>
          <FormSection>
            <CategoryField
              value={values.categoryId}
              onChange={(id) => set("categoryId", id)}
            />
            <FormField label={t("codeBarres")} id="quick-code" error={null}>
              <Input
                kind="barcode"
                id="quick-code"
                autoComplete="off"
                className="font-mono tracking-wider"
                value={values.codeBarres}
                onChange={(event) => set("codeBarres", event.target.value)}
              />
            </FormField>
            <FormField
              label={t("avertir")}
              id="quick-seuil"
              hint={t("avertirAide")}
              error={tField(errors.seuilAlerte)}
            >
              <Input
                id="quick-seuil"
                kind="quantity"
                placeholder={t("seuilPlaceholder")}
                value={values.seuilAlerte}
                onChange={(event) => set("seuilAlerte", event.target.value)}
              />
            </FormField>
            {seesCost ? (
              <FormField
                label={t("prixAchat")}
                id="quick-achat"
                hint={t("prixAchatAide")}
                error={tField(errors.prixAchat)}
              >
                <Input
                  id="quick-achat"
                  inputMode="numeric"
                  placeholder={t("montantPlaceholder")}
                  value={values.prixAchat}
                  onChange={(event) => set("prixAchat", event.target.value)}
                />
              </FormField>
            ) : null}
          </FormSection>
        </MoreOptions>

        <label className="flex min-h-11 items-start gap-3 rounded-card border border-border bg-card p-3">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-primary"
            checked={series}
            onChange={(event) => setSeries(event.target.checked)}
          />
          <span className="flex flex-col">
            <span className="font-medium">{t("suite")}</span>
            <span className="text-xs text-muted-foreground">{t("suiteAide")}</span>
          </span>
        </label>

        <FormFooter>
          <div className="flex items-center gap-2">
            {added.length > 0 ? (
              <Button type="button" variant="outline" onClick={() => setFinished(true)}>
                {t("terminer", { count: added.length })}
              </Button>
            ) : null}
            <Button
              type="submit"
              className="flex-1"
              disabled={create.isPending || units.isPending}
            >
              {create.isPending ? t("enCours") : t("ajouter")}
            </Button>
          </div>
        </FormFooter>
      </form>
    </>
  );
}

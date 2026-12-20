"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { MoreOptions } from "@/components/shared/MoreOptions";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isApiError } from "@/lib/api/errors";
import { inSentence, plural } from "@/lib/text/plural";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import type { Packaging, Product } from "../api/schemas";
import {
  useCreateProduct,
  useCreateUnit,
  useGenerateInternalCode,
  useReplacePackagings,
  useUnits,
  useUpdateProduct,
} from "../api/queries";
import {
  draftsFromPackagings,
  EMPTY_VALUES,
  purchaseBases,
  rebasePrice,
  toCreatePayload,
  toPackagingPayloads,
  toUnitPrice,
  toUpdatePayload,
  validatePackagings,
  validateProduct,
  valuesFromProduct,
  type PackagingDraft,
  type PackagingErrors,
  type ProductFormValues,
} from "../lib/form-model";
import { TARIFF_KEYS, type TariffErrors } from "../lib/tariffs";
import { BarcodeSection } from "./BarcodeSection";
import { CategoryField } from "./CategoryField";
import { FormField } from "./FormField";
import { MarginWarning } from "./MinPriceField";
import { PackagingEditor } from "./PackagingEditor";
import { TariffGrid } from "./TariffGrid";
import { ProductImageField } from "./ProductImageField";
import { PurchasePriceField } from "./PurchasePriceField";
import { SupplierField } from "./SupplierField";
import { productEditHref, productHref } from "@/lib/routes";

interface ProductFormProps {
  /** Absent : création. Présent : modification. */
  product?: Product;
  packagings?: readonly Packaging[];
  /** Message à montrer en haut (conditionnements non enregistrés après la création). */
  notice?: string | null;
  /** Création : code-barres déjà lu (par le scanner) à mettre dans le champ. */
  initialCode?: string;
}

/** Nouveau produit / Modifier le produit (PRD-01, PRD-06, PRD-08, PRD-09). */
export function ProductForm({
  product,
  packagings = [],
  notice = null,
  initialCode = "",
}: ProductFormProps) {
  const t = useTranslations("produits.formulaire");
  const tErreurs = useTranslations("erreurs");
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const isEdit = product !== undefined;
  const form = useForm<ProductFormValues>({
    defaultValues:
      product === undefined
        ? { ...EMPTY_VALUES, codeBarres: initialCode }
        : valuesFromProduct(product),
  });
  const [drafts, setDrafts] = useState<PackagingDraft[]>(() =>
    draftsFromPackagings(packagings),
  );
  const [packagingErrors, setPackagingErrors] = useState<Record<string, PackagingErrors>>(
    {},
  );
  const [formError, setFormError] = useState<string | null>(notice);
  const [saving, setSaving] = useState(false);
  const [wantInternalCode, setWantInternalCode] = useState(false);
  /** Le carton pour lequel le prix d’achat est saisi ; `""` : l’unité. */
  const [basis, setBasis] = useState("");
  const generateCode = useGenerateInternalCode();

  const units = useUnits();
  const createUnit = useCreateUnit();
  const canManageSuppliers = can(user, "suppliers.manage");
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const replacePackagings = useReplacePackagings();

  const unitId = useWatch({ control: form.control, name: "unitId" });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const supplierId = useWatch({ control: form.control, name: "supplierId" });
  const tariffs = useWatch({
    control: form.control,
    name: ["prixMin", "prixMinGros", "prixVente", "prixGros"],
  });
  const tariffValues = {
    prixMin: tariffs[0],
    prixMinGros: tariffs[1],
    prixVente: tariffs[2],
    prixGros: tariffs[3],
  };
  const prixAchat = useWatch({ control: form.control, name: "prixAchat" });
  const codeBarres = useWatch({ control: form.control, name: "codeBarres" });
  const imageUrl = useWatch({ control: form.control, name: "imageUrl" });
  const unit = units.data?.find((candidate) => candidate.id === unitId);
  const unitName = product?.unite.nom ?? unit?.nom ?? "";
  const bases = purchaseBases(drafts);
  const perBasis = bases.find((candidate) => candidate.key === basis)?.quantite ?? 1;
  const defaultUnitId = units.data?.find((u) => u.code === "PIECE" && u.actif)?.id;

  // Le cas courant est préchoisi : on vend à la pièce.
  useEffect(() => {
    if (!isEdit && defaultUnitId !== undefined && form.getValues("unitId") === "") {
      form.setValue("unitId", defaultUnitId);
    }
  }, [isEdit, defaultUnitId, form]);

  const showPurchasePrice =
    !isEdit || product.prixAchat !== undefined || can(user, "products.read-cost");

  function changeBasis(key: string): void {
    const next = bases.find((candidate) => candidate.key === key)?.quantite ?? 1;
    const typed = form.getValues("prixAchat");
    form.setValue("prixAchat", rebasePrice(typed, product?.prixAchat, perBasis, next));
    setBasis(key);
  }

  const tariffErrors: TariffErrors = {};
  for (const key of TARIFF_KEYS) {
    const code = form.formState.errors[key]?.message;
    if (code === "montant" || code === "minimumTropHaut") tariffErrors[key] = code;
  }

  function fieldMessage(name: keyof ProductFormValues): string | null {
    const error = form.formState.errors[name];
    if (error === undefined) return null;
    return error.type === "server"
      ? (error.message ?? null)
      : t(`erreurs.${error.message ?? "nom"}`);
  }

  /** Les erreurs de l'API qui ont un champ (code-barres, décimales) s'affichent sur ce champ. */
  function showApiError(error: unknown): void {
    if (isApiError(error) && error.code === "NAME_ALREADY_USED") {
      setFormError(error.message);
    } else if (isApiError(error) && error.code === "BARCODE_ALREADY_USED") {
      form.setError("codeBarres", { type: "server", message: error.message });
    } else if (isApiError(error) && error.code === "DECIMAL_NOT_ALLOWED") {
      form.setError("seuilAlerte", { type: "server", message: error.message });
    } else {
      setFormError(tErreurs("generique"));
    }
  }

  const onSubmit = form.handleSubmit(async (typed) => {
    setFormError(null);
    const submitted = { ...typed, prixAchat: toUnitPrice(typed.prixAchat, perBasis) };
    const errors = validateProduct(submitted, unit?.decimale ?? product?.unite.decimale);
    const rowErrors = validatePackagings(drafts);
    for (const [name, code] of Object.entries(errors)) {
      form.setError(name as keyof ProductFormValues, {
        type: "validation",
        message: code,
      });
    }
    setPackagingErrors(rowErrors);
    if (Object.keys(errors).length > 0 || Object.keys(rowErrors).length > 0) return;

    setSaving(true);
    let productId = product?.id;
    let queued = false;
    try {
      if (product === undefined) {
        const created = await createProduct.mutateAsync(toCreatePayload(submitted));
        productId = created.id;
        queued = created.enAttente === true;
      } else {
        await updateProduct.mutateAsync({
          id: product.id,
          payload: toUpdatePayload(submitted),
        });
      }
    } catch (error) {
      setSaving(false);
      showApiError(error);
      return;
    }
    if (productId === undefined) return;
    try {
      if (drafts.length > 0 || isEdit) {
        await replacePackagings.mutateAsync({
          id: productId,
          packagings: toPackagingPayloads(drafts),
        });
      }
    } catch (error) {
      setSaving(false);
      const message = isApiError(error) ? error.message : tErreurs("generique");
      setFormError(t("erreurs.conditionnements", { message }));
      // Le produit existe : on passe en modification pour réessayer les conditionnements.
      if (!isEdit)
        router.replace(`${productEditHref(productId)}&conditionnements=erreur`);
      return;
    }
    // PRD-03 : un produit sans code-barres reçoit un code interne, s'il l'a demandé.
    // Le code vient du serveur : sans Internet, il se demandera plus tard depuis la fiche.
    if (!isEdit && !queued && wantInternalCode && submitted.codeBarres.trim() === "") {
      try {
        await generateCode.mutateAsync(productId);
      } catch {
        setSaving(false);
        router.replace(`${productEditHref(productId)}&codeInterne=erreur`);
        return;
      }
    }
    router.replace(productHref(productId));
  });

  /** Modification : le serveur donne le code tout de suite, et le champ le montre. */
  async function generateInternalCode(): Promise<void> {
    if (product === undefined) return;
    try {
      const updated = await generateCode.mutateAsync(product.id);
      form.setValue("codeBarres", updated.codeBarres ?? "", { shouldDirty: false });
    } catch {
      setFormError(tErreurs("generique"));
    }
  }

  async function toggleActive(): Promise<void> {
    if (product === undefined) return;
    try {
      await updateProduct.mutateAsync({
        id: product.id,
        payload: { actif: !product.actif },
      });
      router.replace(productHref(product.id));
    } catch (error) {
      showApiError(error);
    }
  }

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-3.5"
    >
      <FormError message={formError} />
      <FormSection>
        <FormField label={t("nom")} id="nom" error={fieldMessage("nom")}>
          <Input
            id="nom"
            autoComplete="off"
            placeholder={t("nomExemple")}
            aria-invalid={form.formState.errors.nom !== undefined}
            {...form.register("nom")}
          />
        </FormField>

        <ProductImageField
          value={imageUrl}
          onChange={(url) => form.setValue("imageUrl", url, { shouldDirty: true })}
        />

        <CategoryField
          value={categoryId}
          onChange={(id) => form.setValue("categoryId", id, { shouldDirty: true })}
        />
      </FormSection>

      <FormSection>
        {isEdit ? (
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{t("unite")}</span>
            <p className="min-h-11 rounded-field bg-muted px-3 py-2.5">
              {product.unite.nom}
            </p>
            <p className="text-xs text-muted-foreground">{t("uniteFixe")}</p>
          </div>
        ) : (
          <div>
            <SearchSelect
              label={t("unite")}
              placeholder={t("unitePlaceholder")}
              options={(units.data ?? [])
                .filter((u) => u.actif)
                .map((u) => ({ id: u.id, label: u.nom }))}
              value={unitId === "" ? null : unitId}
              onChange={(id) => form.setValue("unitId", id ?? "", { shouldDirty: true })}
              onCreate={async (nom) => {
                const created = await createUnit.mutateAsync(nom);
                return { id: created.id, label: created.nom };
              }}
              invalid={form.formState.errors.unitId !== undefined}
            />
            <FormError message={fieldMessage("unitId")} />
          </div>
        )}

        <TariffGrid
          idPrefix="piece"
          unitLabel={inSentence(unitName) || t("uniteParDefaut")}
          values={tariffValues}
          onChange={(patch) => {
            for (const [name, value] of Object.entries(patch)) {
              if (
                name === "prixMin" ||
                name === "prixMinGros" ||
                name === "prixVente" ||
                name === "prixGros"
              ) {
                form.setValue(name, value, { shouldDirty: true });
                form.clearErrors(name);
              }
            }
          }}
          errors={tariffErrors}
        />
        <MarginWarning
          prices={Object.values(tariffValues)}
          prixAchat={toUnitPrice(prixAchat, perBasis)}
        />

        <FormField
          label={t("seuil", {
            unites: unitName === "" ? "" : plural(inSentence(unitName)),
          })}
          id="seuilAlerte"
          error={fieldMessage("seuilAlerte")}
        >
          <Input
            id="seuilAlerte"
            inputMode="decimal"
            placeholder={t("seuilPlaceholder")}
            aria-invalid={form.formState.errors.seuilAlerte !== undefined}
            {...form.register("seuilAlerte")}
          />
        </FormField>
      </FormSection>

      <PackagingEditor
        drafts={drafts}
        onChange={setDrafts}
        errors={packagingErrors}
        unitName={unitName}
      />

      <BarcodeSection
        input={form.register("codeBarres")}
        error={fieldMessage("codeBarres")}
        onDetect={(code) => form.setValue("codeBarres", code, { shouldDirty: true })}
        generate={
          isEdit
            ? {
                mode: "maintenant",
                visible: product.codeBarres === null && codeBarres.trim() === "",
                pending: generateCode.isPending,
                onClick: () => void generateInternalCode(),
              }
            : {
                mode: "apres",
                checked: wantInternalCode && codeBarres.trim() === "",
                disabled: codeBarres.trim() !== "",
                onChange: setWantInternalCode,
              }
        }
      />

      <MoreOptions
        hint={t("optionsAide")}
        defaultOpen={isEdit || notice !== null}
        forceOpen={
          form.formState.errors.prixAchat !== undefined ||
          form.formState.errors.datePeremption !== undefined
        }
      >
        {showPurchasePrice ? (
          <FormSection>
            <PurchasePriceField
              unitName={unitName}
              bases={bases}
              basis={basis}
              onBasisChange={changeBasis}
              error={fieldMessage("prixAchat")}
              input={form.register("prixAchat")}
            />
          </FormSection>
        ) : null}

        {isEdit ? (
          <FormSection>
            <FormField
              label={t("peremption")}
              id="datePeremption"
              error={fieldMessage("datePeremption")}
            >
              <Input
                id="datePeremption"
                type="date"
                {...form.register("datePeremption")}
              />
            </FormField>
            {canManageSuppliers ? (
              <SupplierField
                value={supplierId}
                onChange={(id) => form.setValue("supplierId", id, { shouldDirty: true })}
              />
            ) : null}
          </FormSection>
        ) : null}
      </MoreOptions>

      <FormFooter>
        <Button type="submit" size="lg" className="w-full" disabled={saving}>
          {saving ? t("enregistrement") : t("enregistrer")}
        </Button>
      </FormFooter>
      {isEdit ? (
        <Button
          type="button"
          variant={product.actif ? "destructive" : "outline"}
          onClick={() => void toggleActive()}
        >
          {product.actif ? t("desactiver") : t("reactiver")}
        </Button>
      ) : null}
    </form>
  );
}

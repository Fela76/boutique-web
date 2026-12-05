"use client";

import { ScanLine, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import type { Packaging, Product } from "../api/schemas";
import {
  useCategories,
  useCreateCategory,
  useCreateSupplierChoice,
  useSupplierChoices,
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
  sellsBelowPurchase,
  toCreatePayload,
  toPackagingPayloads,
  toUpdatePayload,
  validatePackagings,
  validateProduct,
  valuesFromProduct,
  type PackagingDraft,
  type PackagingErrors,
  type ProductFormValues,
} from "../lib/form-model";
import { PackagingEditor } from "./PackagingEditor";
import { ProductImageField } from "./ProductImageField";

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
  const [scanning, setScanning] = useState(false);
  const generateCode = useGenerateInternalCode();

  const units = useUnits();
  const categories = useCategories();
  const createUnit = useCreateUnit();
  const createCategory = useCreateCategory();
  const canManageSuppliers = can(user, "suppliers.manage");
  const suppliers = useSupplierChoices(canManageSuppliers);
  const createSupplier = useCreateSupplierChoice();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const replacePackagings = useReplacePackagings();

  const unitId = useWatch({ control: form.control, name: "unitId" });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const supplierId = useWatch({ control: form.control, name: "supplierId" });
  const prixVente = useWatch({ control: form.control, name: "prixVente" });
  const prixAchat = useWatch({ control: form.control, name: "prixAchat" });
  const codeBarres = useWatch({ control: form.control, name: "codeBarres" });
  const imageUrl = useWatch({ control: form.control, name: "imageUrl" });
  const unit = units.data?.find((candidate) => candidate.id === unitId);
  const unitName = product?.unite.nom ?? unit?.nom ?? "";
  const showPurchasePrice =
    !isEdit || product.prixAchat !== undefined || can(user, "products.read-cost");

  function fieldMessage(name: keyof ProductFormValues): string | null {
    const error = form.formState.errors[name];
    if (error === undefined) return null;
    return error.type === "server"
      ? (error.message ?? null)
      : t(`erreurs.${error.message ?? "nom"}`);
  }

  /** Les erreurs de l'API qui ont un champ (code-barres, décimales) s'affichent sur ce champ. */
  function showApiError(error: unknown): void {
    if (isApiError(error) && error.code === "BARCODE_ALREADY_USED") {
      form.setError("codeBarres", { type: "server", message: error.message });
    } else if (isApiError(error) && error.code === "DECIMAL_NOT_ALLOWED") {
      form.setError("seuilAlerte", { type: "server", message: error.message });
    } else {
      setFormError(tErreurs("generique"));
    }
  }

  const onSubmit = form.handleSubmit(async (submitted) => {
    setFormError(null);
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
    try {
      if (product === undefined) {
        productId = (await createProduct.mutateAsync(toCreatePayload(submitted))).id;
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
        router.replace(`/produits/${productId}/modifier?conditionnements=erreur`);
      return;
    }
    // PRD-03 : un produit sans code-barres reçoit un code interne, s'il l'a demandé.
    if (!isEdit && wantInternalCode && submitted.codeBarres.trim() === "") {
      try {
        await generateCode.mutateAsync(productId);
      } catch {
        setSaving(false);
        router.replace(`/produits/${productId}/modifier?codeInterne=erreur`);
        return;
      }
    }
    router.replace(`/produits/${productId}`);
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
      router.replace(`/produits/${product.id}`);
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
        <Field label={t("nom")} id="nom" error={fieldMessage("nom")}>
          <Input
            id="nom"
            autoComplete="off"
            placeholder={t("nomExemple")}
            aria-invalid={form.formState.errors.nom !== undefined}
            {...form.register("nom")}
          />
        </Field>

        <ProductImageField
          value={imageUrl}
          onChange={(url) => form.setValue("imageUrl", url, { shouldDirty: true })}
        />

        {isEdit ? (
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{t("unite")}</span>
            <p className="min-h-11 rounded-[14px] bg-muted px-3 py-2.5">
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

        <SearchSelect
          label={t("categorie")}
          placeholder={t("categoriePlaceholder")}
          clearLabel={t("categorieRetirer")}
          options={(categories.data ?? [])
            .filter((c) => c.actif || c.id === categoryId)
            .map((c) => ({ id: c.id, label: c.nom }))}
          value={categoryId}
          onChange={(id) => form.setValue("categoryId", id, { shouldDirty: true })}
          onCreate={async (nom) => {
            const created = await createCategory.mutateAsync(nom);
            return { id: created.id, label: created.nom };
          }}
        />

        {canManageSuppliers ? (
          <SearchSelect
            label={t("fournisseur")}
            placeholder={t("fournisseurPlaceholder")}
            clearLabel={t("fournisseurRetirer")}
            options={(suppliers.data ?? [])
              .filter((s) => s.actif || s.id === supplierId)
              .map((s) => ({ id: s.id, label: s.nom }))}
            value={supplierId}
            onChange={(id) => form.setValue("supplierId", id, { shouldDirty: true })}
            onCreate={async (nom) => {
              const created = await createSupplier.mutateAsync(nom);
              return { id: created.id, label: created.nom };
            }}
          />
        ) : null}
      </FormSection>

      <FormSection>
        <div className="grid grid-cols-2 gap-3.5">
          <Field label={t("prixVente")} id="prixVente" error={fieldMessage("prixVente")}>
            <Input
              id="prixVente"
              inputMode="numeric"
              placeholder={t("montantPlaceholder")}
              aria-invalid={form.formState.errors.prixVente !== undefined}
              {...form.register("prixVente")}
            />
          </Field>
          {showPurchasePrice ? (
            <Field
              label={t("prixAchat")}
              id="prixAchat"
              error={fieldMessage("prixAchat")}
            >
              <Input
                id="prixAchat"
                inputMode="numeric"
                placeholder={t("montantPlaceholder")}
                aria-invalid={form.formState.errors.prixAchat !== undefined}
                {...form.register("prixAchat")}
              />
            </Field>
          ) : null}
        </div>
        {sellsBelowPurchase({ prixVente, prixAchat }) ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-[18px] bg-warning-muted p-3 text-sm text-warning"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("avertissementMarge")}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3.5">
          <Field label={t("seuil")} id="seuilAlerte" error={fieldMessage("seuilAlerte")}>
            <Input
              id="seuilAlerte"
              inputMode="decimal"
              placeholder={t("seuilPlaceholder")}
              aria-invalid={form.formState.errors.seuilAlerte !== undefined}
              {...form.register("seuilAlerte")}
            />
          </Field>
          <Field
            label={t("peremption")}
            id="datePeremption"
            error={fieldMessage("datePeremption")}
          >
            <Input id="datePeremption" type="date" {...form.register("datePeremption")} />
          </Field>
        </div>
      </FormSection>

      <PackagingEditor
        drafts={drafts}
        onChange={setDrafts}
        errors={packagingErrors}
        unitName={unitName}
      />

      <FormSection>
        <Field
          label={t("codeBarres")}
          id="codeBarres"
          error={fieldMessage("codeBarres")}
          hint={t("codeBarresAide")}
        >
          <Input
            id="codeBarres"
            autoComplete="off"
            placeholder={t("codeBarresPlaceholder")}
            className="font-mono tracking-wider"
            aria-invalid={form.formState.errors.codeBarres !== undefined}
            {...form.register("codeBarres")}
          />
        </Field>
        {scanning ? (
          <CameraScanner
            onDetect={(code) => {
              setScanning(false);
              form.setValue("codeBarres", code, { shouldDirty: true });
            }}
          />
        ) : null}
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            className="min-h-12"
            onClick={() => setScanning((open) => !open)}
          >
            <ScanLine className="size-[18px]" aria-hidden />
            {scanning ? t("scannerFermer") : t("scanner")}
          </Button>
          {isEdit ? (
            product.codeBarres === null && codeBarres.trim() === "" ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-12"
                disabled={generateCode.isPending}
                onClick={() => void generateInternalCode()}
              >
                {t("genererCode")}
              </Button>
            ) : (
              <span />
            )
          ) : (
            <label
              className={cn(
                "press flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-card px-3 text-center text-sm font-semibold has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:disabled]:opacity-50",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={wantInternalCode && codeBarres.trim() === ""}
                disabled={codeBarres.trim() !== ""}
                onChange={(event) => setWantInternalCode(event.target.checked)}
              />
              {t("genererCodeApres")}
            </label>
          )}
        </div>
      </FormSection>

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

function Field({
  label,
  id,
  error,
  hint,
  children,
}: {
  label: string;
  id: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint !== undefined && !error ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <FormError message={error ?? null} />
    </div>
  );
}

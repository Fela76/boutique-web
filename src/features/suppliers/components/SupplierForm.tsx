"use client";

import { supplierHref } from "@/lib/routes";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { FormError } from "@/components/shared/FormError";
import { FormLayout } from "@/components/shared/FormLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFieldErrorMap, useFieldMessage } from "@/lib/validation";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useCreateSupplier, usePhoneMatches, useUpdateSupplier } from "../api/queries";
import type { Supplier } from "../api/schemas";
import {
  EMPTY_VALUES,
  toPayload,
  validateSupplier,
  valuesFromSupplier,
  type SupplierErrors,
  type SupplierFormValues,
} from "../lib/supplier-form";

function Field({
  label,
  id,
  error,
  children,
}: {
  label: string;
  id: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <FormError message={error ?? null} />
    </div>
  );
}

/**
 * Formulaire d'une fiche fournisseur (FRN-01) : le nom est le seul champ obligatoire.
 * Un numéro de téléphone déjà utilisé par une autre fiche est signalé, jamais refusé.
 */
export function SupplierForm({
  supplier,
  onDone,
}: {
  supplier?: Supplier;
  /** Formulaire ouvert en fenêtre : on reste sur la liste au lieu d'ouvrir la fiche. */
  onDone?: (saved: Supplier) => void;
}) {
  const t = useTranslations("fournisseurs.formulaire");
  const fieldText = useFieldMessage();
  const router = useRouter();
  const create = useCreateSupplier();
  const update = useUpdateSupplier();
  const [values, setValues] = useState<SupplierFormValues>(
    supplier === undefined ? EMPTY_VALUES : valuesFromSupplier(supplier),
  );
  const [errors, setErrors] = useState<SupplierErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const phone = useDebouncedValue(values.telephone, 400);
  const matches = usePhoneMatches(phone);
  const duplicate = (matches.data ?? []).find((other) => other.id !== supplier?.id);
  const saving = create.isPending || update.isPending;

  const set =
    (field: keyof SupplierFormValues) =>
    (event: { target: { value: string } }): void =>
      setValues((current) => ({ ...current, [field]: event.target.value }));

  function submit(event: FormEvent): void {
    event.preventDefault();
    const found = validateSupplier(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    const payload = toPayload(values);
    const options = {
      onSuccess: (saved: Supplier) =>
        onDone === undefined ? router.push(supplierHref(saved.id)) : onDone(saved),
      onError: (error: Error) => {
        const fromApi = apiFieldErrorMap(error);
        setErrors(fromApi);
        setFormError(
          Object.keys(fromApi).length > 0
            ? null
            : (fieldText.summary(error) ?? t("erreurs.generale")),
        );
      },
    };
    if (supplier === undefined) {
      create.mutate(payload, options);
    } else {
      update.mutate({ id: supplier.id, payload }, options);
    }
  }

  const message = (field: keyof SupplierErrors): string | null => {
    const code = errors[field];
    return code === undefined ? null : fieldText.message(code);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FormLayout
        inModal={onDone !== undefined}
        footer={
          <div className="flex flex-col gap-2">
            <FormError message={formError} />
            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              {saving
                ? t("enCours")
                : supplier === undefined
                  ? t("creer")
                  : t("enregistrer")}
            </Button>
          </div>
        }
      >
        <Field label={t("nom")} id="supplier-nom" error={message("nom")}>
          <Input
            id="supplier-nom"
            kind="commercialName"
            placeholder={t("exNom")}
            autoFocus={supplier === undefined}
            value={values.nom}
            aria-invalid={errors.nom !== undefined}
            onChange={set("nom")}
          />
        </Field>
        <Field label={t("contact")} id="supplier-contact" error={message("contact")}>
          <Input
            id="supplier-contact"
            kind="commercialName"
            aria-invalid={errors.contact !== undefined}
            placeholder={t("exContact")}
            value={values.contact}
            onChange={set("contact")}
          />
        </Field>
        <Field
          label={t("telephone")}
          id="supplier-telephone"
          error={message("telephone")}
        >
          <Input
            id="supplier-telephone"
            placeholder={t("exTelephone")}
            kind="phone"
            aria-invalid={errors.telephone !== undefined}
            value={values.telephone}
            onChange={set("telephone")}
          />
          {duplicate !== undefined ? (
            <p
              role="status"
              className="rounded-card bg-warning-muted p-3 text-sm text-warning"
            >
              {t("doublonTelephone", { nom: duplicate.nom })}
            </p>
          ) : null}
        </Field>
        <Field label={t("quartier")} id="supplier-quartier" error={message("quartier")}>
          <Input
            id="supplier-quartier"
            kind="text"
            placeholder={t("exQuartier")}
            value={values.quartier}
            maxLength={120}
            onChange={set("quartier")}
          />
        </Field>
        <Field label={t("adresse")} id="supplier-adresse" error={message("adresse")}>
          <Input
            id="supplier-adresse"
            kind="text"
            placeholder={t("exAdresse")}
            value={values.adresse}
            maxLength={500}
            onChange={set("adresse")}
          />
        </Field>
        <Field label={t("email")} id="supplier-email" error={message("email")}>
          <Input
            id="supplier-email"
            placeholder={t("exEmail")}
            kind="email"
            value={values.email}
            aria-invalid={errors.email !== undefined}
            onChange={set("email")}
          />
        </Field>
      </FormLayout>
    </form>
  );
}

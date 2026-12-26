"use client";

import { customerHref } from "@/lib/routes";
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
import { useCreateCustomer, usePhoneMatches, useUpdateCustomer } from "../api/queries";
import type { Customer } from "../api/schemas";
import {
  EMPTY_VALUES,
  toPayload,
  validateCustomer,
  valuesFromCustomer,
  type CustomerErrors,
  type CustomerFormValues,
} from "../lib/customer-form";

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
 * Formulaire d'une fiche client (FRN-01) : le nom est le seul champ obligatoire.
 * Un numéro de téléphone déjà utilisé par une autre fiche est signalé, jamais refusé.
 */
export function CustomerForm({
  customer,
  onDone,
}: {
  customer?: Customer;
  /** Formulaire ouvert en fenêtre : on reste sur la liste au lieu d'ouvrir la fiche. */
  onDone?: (saved: Customer) => void;
}) {
  const t = useTranslations("clients.formulaire");
  const fieldText = useFieldMessage();
  const router = useRouter();
  const create = useCreateCustomer();
  const update = useUpdateCustomer();
  const [values, setValues] = useState<CustomerFormValues>(
    customer === undefined ? EMPTY_VALUES : valuesFromCustomer(customer),
  );
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const phone = useDebouncedValue(values.telephone, 400);
  const matches = usePhoneMatches(phone);
  const duplicate = (matches.data ?? []).find((other) => other.id !== customer?.id);
  const saving = create.isPending || update.isPending;

  const set =
    (field: keyof CustomerFormValues) =>
    (event: { target: { value: string } }): void =>
      setValues((current) => ({ ...current, [field]: event.target.value }));

  function submit(event: FormEvent): void {
    event.preventDefault();
    const found = validateCustomer(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    const payload = toPayload(values);
    const options = {
      onSuccess: (saved: Customer) =>
        onDone === undefined ? router.push(customerHref(saved.id)) : onDone(saved),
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
    if (customer === undefined) {
      create.mutate(payload, options);
    } else {
      update.mutate({ id: customer.id, payload }, options);
    }
  }

  const message = (field: keyof CustomerErrors): string | null => {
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
                : customer === undefined
                  ? t("creer")
                  : t("enregistrer")}
            </Button>
          </div>
        }
      >
        <Field label={t("nom")} id="customer-nom" error={message("nom")}>
          <Input
            id="customer-nom"
            kind="commercialName"
            autoFocus={customer === undefined}
            value={values.nom}
            aria-invalid={errors.nom !== undefined}
            onChange={set("nom")}
          />
        </Field>
        <Field
          label={t("telephone")}
          id="customer-telephone"
          error={message("telephone")}
        >
          <Input
            id="customer-telephone"
            kind="phone"
            value={values.telephone}
            aria-invalid={errors.telephone !== undefined}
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
        <Field label={t("quartier")} id="customer-quartier" error={message("quartier")}>
          <Input
            id="customer-quartier"
            kind="text"
            value={values.quartier}
            maxLength={120}
            onChange={set("quartier")}
          />
        </Field>
        <Field label={t("adresse")} id="customer-adresse" error={message("adresse")}>
          <Input
            id="customer-adresse"
            kind="text"
            value={values.adresse}
            maxLength={500}
            onChange={set("adresse")}
          />
        </Field>
        <Field
          label={t("observations")}
          id="customer-observations"
          error={message("observations")}
        >
          <Input
            id="customer-observations"
            kind="text"
            value={values.observations}
            maxLength={500}
            onChange={set("observations")}
          />
        </Field>
      </FormLayout>
    </form>
  );
}

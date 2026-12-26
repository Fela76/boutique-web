"use client";

import { ActionRow } from "@/components/shared/ActionRow";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { apiFieldErrors, useFieldMessage } from "@/lib/validation";
import {
  categoryFormSchema,
  type Category,
  type CategoryForm as Form,
} from "../api/schemas";
import { useCreateCategory, useUpdateCategory } from "../api/useCategories";

interface CategoryFormProps {
  /** Absente : création. Présente : renommage, désactivation ou réactivation. */
  category?: Category;
  onDone: () => void;
}

/** Contenu de la feuille « Nouvelle catégorie » / « Modifier la catégorie » (CAT-01). */
export function CategoryForm({ category, onDone }: CategoryFormProps) {
  const t = useTranslations("categories");
  const tErreurs = useTranslations("erreurs");
  const fieldText = useFieldMessage();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const form = useForm<Form>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { nom: category?.nom ?? "" },
  });

  const pending = create.isPending || update.isPending;
  const error = create.error ?? update.error;

  function onError(failure: Error): void {
    // Le code d'erreur désigne le champ fautif (docs/error-codes.md de l'API).
    if (isApiError(failure) && failure.code === "NAME_ALREADY_USED") {
      form.setError("nom", { type: "server", message: failure.message });
      return;
    }
    const placed = apiFieldErrors(failure).find((entry) => entry.field === "nom");
    if (placed !== undefined) {
      form.setError("nom", { type: "custom", message: placed.code });
    }
  }

  const onSubmit = form.handleSubmit((values) => {
    if (category === undefined) {
      create.mutate(values, { onSuccess: onDone, onError });
    } else {
      update.mutate(
        { id: category.id, changes: { nom: values.nom } },
        { onSuccess: onDone, onError },
      );
    }
  });

  function toggleActive(current: Category): void {
    update.mutate(
      { id: current.id, changes: { actif: !current.actif } },
      { onSuccess: onDone, onError },
    );
  }

  // Nom vide : texte du projet. Nom déjà pris : message de l'API (il cite le doublon).
  const nomField = form.formState.errors.nom;
  const generic =
    error !== null &&
    !(isApiError(error) && error.code === "NAME_ALREADY_USED") &&
    apiFieldErrors(error).length === 0
      ? tErreurs("generique")
      : null;
  const message =
    nomField === undefined
      ? generic
      : nomField.type === "server"
        ? (nomField.message ?? null)
        : fieldText.message(nomField.message);

  return (
    <div className="flex flex-col gap-4">
      <form
        id="category-form"
        onSubmit={(e) => void onSubmit(e)}
        noValidate
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nom">{t("nom")}</Label>
          <Input
            id="nom"
            kind="commercialName"
            maxLength={60}
            autoFocus
            aria-invalid={form.formState.errors.nom !== undefined}
            {...form.register("nom")}
          />
        </div>
        <FormError message={message} />
        <Button type="submit" size="lg" disabled={pending}>
          {t("enregistrer")}
        </Button>
      </form>
      {category !== undefined ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          {category.produits > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("noteProduits", { count: category.produits })}
            </p>
          ) : null}
          <ActionRow layout="split">
            <Button
              type="button"
              variant={category.actif ? "destructive" : "outline"}
              disabled={pending}
              onClick={() => toggleActive(category)}
            >
              {category.actif ? t("desactiver") : t("reactiver")}
            </Button>
            <DeleteRecord
              kind="category"
              id={category.id}
              name={category.nom}
              backHref="/produits/categories"
            />
          </ActionRow>
        </div>
      ) : null}
    </div>
  );
}

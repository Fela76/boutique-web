"use client";

import { AddButton } from "@/components/shared/AddButton";
import { Tag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import {
  useCreateExpenseCategory,
  useExpenseCategories,
  useUpdateExpenseCategory,
} from "../api/queries";
import { cleanValue, useFieldMessage, verdictOf, type FieldRule } from "@/lib/validation";
import type { ExpenseCategory } from "../api/schemas";

/** `"new"` : création ; une catégorie : modification ; `null` : feuille fermée. */
type Editing = ExpenseCategory | "new" | null;

/** Catégories de dépenses : liste, création, renommage, désactivation (jamais de suppression). */
export function ExpenseCategoriesScreen() {
  const t = useTranslations("depenses.categories");
  const categories = useExpenseCategories();
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/depenses"
        action={<AddButton onClick={() => setEditing("new")} label={t("ajouter")} />}
      />
      {categories.isPending ? null : categories.isError ? (
        <p role="alert" className="text-destructive">
          {t("erreurChargement")}
        </p>
      ) : categories.data.length === 0 ? (
        <Card>
          <p className="text-muted-foreground">{t("aucune")}</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {categories.data.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => setEditing(category)}
                className={cn(
                  "flex min-h-16 w-full items-center gap-3 rounded-card border border-border bg-card p-3 text-left shadow-card press",
                  !category.actif && "opacity-60",
                )}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-field bg-muted text-primary">
                  <Tag className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{category.nom}</span>
                  <span className="block text-sm text-muted-foreground">
                    {t("depenses", { count: category.depenses })}
                  </span>
                </span>
                <StatusBadge tone={category.actif ? "success" : "neutral"}>
                  {category.actif ? t("active") : t("desactivee")}
                </StatusBadge>
              </button>
            </li>
          ))}
        </ul>
      )}
      <FullScreenSheet
        open={editing !== null}
        title={editing === "new" || editing === null ? t("nouvelle") : t("modifier")}
        onClose={() => setEditing(null)}
      >
        {editing === null ? null : (
          <CategoryForm
            key={editing === "new" ? "new" : editing.id}
            {...(editing === "new" ? {} : { category: editing })}
            onDone={() => setEditing(null)}
          />
        )}
      </FullScreenSheet>
    </>
  );
}

/** Mêmes règles que l'API : nom commercial, 60 caractères au plus. */
const NAME_RULE: FieldRule = { type: "commercial" };

function CategoryForm({
  category,
  onDone,
}: {
  category?: ExpenseCategory;
  onDone: () => void;
}) {
  const t = useTranslations("depenses.categories");
  const create = useCreateExpenseCategory();
  const update = useUpdateExpenseCategory();
  const fieldText = useFieldMessage();
  const [nom, setNom] = useState(category?.nom ?? "");
  const [error, setError] = useState<string | null>(null);
  const pending = create.isPending || update.isPending;

  const onError = (failure: Error): void =>
    setError(
      isApiError(failure) && failure.code === "NAME_ALREADY_USED"
        ? failure.message
        : (fieldText.summary(failure) ?? t("erreurs.generale")),
    );

  function submit(event: FormEvent): void {
    event.preventDefault();
    const verdict = verdictOf(NAME_RULE, nom);
    if (verdict !== null) {
      setError(fieldText.message(verdict));
      return;
    }
    setError(null);
    const clean = cleanValue(NAME_RULE, nom);
    if (category === undefined)
      create.mutate({ nom: clean }, { onSuccess: onDone, onError });
    else
      update.mutate(
        { id: category.id, changes: { nom: clean } },
        { onSuccess: onDone, onError },
      );
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="categorie-depense-nom">{t("nom")}</Label>
          <Input
            id="categorie-depense-nom"
            autoFocus
            kind="commercialName"
            maxLength={60}
            className="h-11"
            value={nom}
            onChange={(event) => setNom(event.target.value)}
          />
        </div>
        <FormError message={error} />
        <Button type="submit" size="lg" disabled={pending}>
          {t("enregistrer")}
        </Button>
      </form>
      {category !== undefined ? (
        <div className="flex flex-col gap-2 border-t border-border pt-4">
          {category.depenses > 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("note", { count: category.depenses })}
            </p>
          ) : null}
          <Button
            type="button"
            variant={category.actif ? "destructive" : "outline"}
            disabled={pending}
            onClick={() =>
              update.mutate(
                { id: category.id, changes: { actif: !category.actif } },
                { onSuccess: onDone, onError },
              )
            }
          >
            {category.actif ? t("desactiver") : t("reactiver")}
          </Button>
          <DeleteRecord
            kind="expenseCategory"
            id={category.id}
            name={category.nom}
            backHref="/depenses"
          />
        </div>
      ) : null}
    </div>
  );
}

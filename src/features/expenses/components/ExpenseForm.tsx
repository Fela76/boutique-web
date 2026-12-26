"use client";

import { expenseHref } from "@/lib/routes";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { FormSection } from "@/components/shared/FormSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { guardValue, isMessageCode, useFieldMessage } from "@/lib/validation";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useCreateExpense, useExpenseCategories, useUpdateExpense } from "../api/queries";
import { METHODS, type Expense } from "../api/schemas";
import {
  emptyValues,
  toPayload,
  validateExpense,
  valuesFromExpense,
  type ExpenseErrors,
  type ExpenseFormValues,
} from "../lib/expense-form";

/** Formulaire d'une dépense (DEP-01) : catégorie, montant, moyen, date, description facultative. */
export function ExpenseForm({ expense }: { expense?: Expense }) {
  const t = useTranslations("depenses.formulaire");
  const tPay = useTranslations("paiement");
  const router = useRouter();
  const fieldText = useFieldMessage();
  const categories = useExpenseCategories();
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const [values, setValues] = useState<ExpenseFormValues>(() =>
    expense === undefined ? emptyValues() : valuesFromExpense(expense),
  );
  const [errors, setErrors] = useState<ExpenseErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const saving = create.isPending || update.isPending;

  const options = (categories.data ?? [])
    // Une catégorie désactivée reste visible sur une dépense qui l'a déjà.
    .filter((c) => c.actif || c.id === expense?.categoryId)
    .map((c) => ({ id: c.id, label: c.nom }));

  function submit(event: FormEvent): void {
    event.preventDefault();
    const found = validateExpense(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;
    const payload = toPayload(values);
    const onError = (failure: Error): void =>
      setFormError(
        isApiError(failure) && failure.code === "EXPENSE_CANCELLED"
          ? t("erreurs.annulee")
          : (fieldText.summary(failure) ?? t("erreurs.generale")),
      );
    if (expense === undefined) {
      create.mutate(payload, {
        onSuccess: (result) => {
          if ("queued" in result) setQueued(true);
          else router.push(expenseHref(result.expense.id));
        },
        onError,
      });
    } else {
      update.mutate(
        { id: expense.id, payload },
        { onSuccess: () => router.push(expenseHref(expense.id)), onError },
      );
    }
  }

  const message = (field: keyof ExpenseErrors): string | null => {
    const code = errors[field];
    if (code === undefined) return null;
    return isMessageCode(code) ? fieldText.message(code) : t(`erreurs.${code}`);
  };

  if (queued) {
    return (
      <div className="flex flex-col gap-4">
        <p
          role="status"
          className="rounded-card bg-success-muted p-3 font-semibold text-success"
        >
          {t("enAttente")}
        </p>
        <Button size="lg" onClick={() => router.push("/depenses")}>
          {t("retour")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FormSection>
        <div className="flex flex-col gap-1.5">
          <ChoiceChips
            label={t("categorie")}
            hideLabel
            options={options.map((o) => ({ value: o.id, label: o.label }))}
            value={values.categoryId}
            onChange={(categoryId) => setValues({ ...values, categoryId })}
            invalid={errors.categoryId !== undefined}
          />
          <FormError message={message("categoryId")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="depense-montant" className="sr-only">
            {t("montant")}
          </Label>
          <span className="flex items-baseline gap-2 border-b-2 border-primary">
            <input
              id="depense-montant"
              inputMode="numeric"
              placeholder={t("montantPlaceholder")}
              className="min-h-14 min-w-0 flex-1 bg-transparent text-[28px] font-extrabold tabular-nums outline-none placeholder:text-muted-foreground"
              value={values.montant}
              aria-invalid={errors.montant !== undefined}
              onChange={(event) =>
                setValues({
                  ...values,
                  montant: guardValue("amount", event.target.value),
                })
              }
            />
            <span aria-hidden className="text-sm font-medium text-muted-foreground">
              GNF
            </span>
          </span>
          <FormError message={message("montant")} />
        </div>
        <ChoiceChips
          label={t("moyen")}
          options={METHODS.map((value) => ({ value, label: tPay(`moyens.${value}`) }))}
          value={values.moyen}
          onChange={(moyen) => setValues({ ...values, moyen })}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="depense-date">{t("date")}</Label>
          <Input
            id="depense-date"
            type="date"
            className="h-11"
            value={values.date}
            aria-invalid={errors.date !== undefined}
            onChange={(event) => setValues({ ...values, date: event.target.value })}
          />
          <FormError message={message("date")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="depense-description" className="sr-only">
            {t("description")}
          </Label>
          <Input
            id="depense-description"
            variant="soft"
            className="h-12"
            placeholder={t("descriptionPlaceholder")}
            kind="text"
            maxLength={500}
            aria-invalid={errors.description !== undefined}
            value={values.description}
            onChange={(event) =>
              setValues({ ...values, description: event.target.value })
            }
          />
          <FormError message={message("description")} />
        </div>
      </FormSection>
      <FormError message={formError} />
      <FormFooter>
        <Button type="submit" size="lg" className="w-full" disabled={saving}>
          {saving ? t("enCours") : expense === undefined ? t("creer") : t("enregistrer")}
        </Button>
      </FormFooter>
    </form>
  );
}

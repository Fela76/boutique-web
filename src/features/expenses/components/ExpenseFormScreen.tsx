"use client";

import { expenseHref } from "@/lib/routes";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { isApiError } from "@/lib/api/errors";
import { useExpense } from "../api/queries";
import { ExpenseForm } from "./ExpenseForm";

/** « Nouvelle dépense » (sans `id`) ou « Modifier la dépense » (avec `id`). */
export function ExpenseFormScreen({ id }: { id?: string }) {
  const t = useTranslations("depenses.formulaire");
  const expense = useExpense(id);
  const header = (
    <ScreenHeader
      title={id === undefined ? t("titreNouveau") : t("titreModifier")}
      closeHref={id === undefined ? "/depenses" : expenseHref(id)}
    />
  );

  if (id === undefined) {
    return (
      <>
        {header}
        <ExpenseForm />
      </>
    );
  }
  if (expense.isError) {
    const notFound = isApiError(expense.error) && expense.error.status === 404;
    return (
      <>
        {header}
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreurChargement")}
        </p>
      </>
    );
  }
  if (expense.isPending) {
    return (
      <>
        {header}
        <div
          role="status"
          aria-label={t("chargement")}
          className="h-48 animate-pulse rounded-card bg-muted"
        />
      </>
    );
  }
  if (expense.data.annulation !== null) {
    return (
      <>
        {header}
        <p role="alert" className="text-destructive">
          {t("erreurs.annulee")}
        </p>
      </>
    );
  }
  return (
    <>
      {header}
      <ExpenseForm expense={expense.data} />
    </>
  );
}

import { parsePaymentAmount } from "@/components/shared/PaymentSheet";
import type { Expense, ExpensePayload, Method } from "../api/schemas";
import { today } from "./period";

/** Tout est du texte : c'est ce que tape l'utilisateur. */
export interface ExpenseFormValues {
  categoryId: string | null;
  montant: string;
  moyen: Method;
  date: string;
  description: string;
}

export function emptyValues(now: Date = new Date()): ExpenseFormValues {
  return {
    categoryId: null,
    montant: "",
    moyen: "ESPECES",
    date: today(now),
    description: "",
  };
}

export function valuesFromExpense(expense: Expense): ExpenseFormValues {
  return {
    categoryId: expense.categoryId,
    montant: String(expense.montant),
    moyen: expense.moyen,
    date: expense.date,
    description: expense.description ?? "",
  };
}

export type ExpenseFieldError = "categorie" | "montant" | "date";
export type ExpenseErrors = Partial<Record<keyof ExpenseFormValues, ExpenseFieldError>>;

/** Une catégorie, un montant entier positif et une date sont obligatoires ; la description ne l'est pas. */
export function validateExpense(values: ExpenseFormValues): ExpenseErrors {
  const errors: ExpenseErrors = {};
  if (values.categoryId === null) errors.categoryId = "categorie";
  const amount = parsePaymentAmount(values.montant);
  if (amount === null || amount <= 0) errors.montant = "montant";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) errors.date = "date";
  return errors;
}

/** Le corps envoyé à l'API ; une description vidée part en `null` (à la modification, cela l'efface). */
export function toPayload(values: ExpenseFormValues): ExpensePayload {
  return {
    categoryId: values.categoryId ?? "",
    montant: parsePaymentAmount(values.montant) ?? 0,
    moyen: values.moyen,
    date: values.date,
    description: values.description.trim() === "" ? null : values.description.trim(),
  };
}

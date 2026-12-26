"use client";

import { ActionRow } from "@/components/shared/ActionRow";
import { Pencil } from "lucide-react";
import Link from "next/link";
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
import { formatDate, formatDateTime, formatGNF } from "@/lib/format";
import { expenseEditHref } from "@/lib/routes";
import { useCancelExpense, useExpense } from "../api/queries";
import { cleanValue, useFieldMessage, verdictOf, type FieldRule } from "@/lib/validation";
import type { Expense } from "../api/schemas";

/** Fiche d'une dépense : le détail, modifier, et annuler avec un motif (elle ne s'efface jamais). */
export function ExpenseDetailScreen({ id }: { id: string }) {
  const t = useTranslations("depenses.fiche");
  const expense = useExpense(id);

  if (expense.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (expense.isError) {
    const notFound = isApiError(expense.error) && expense.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/depenses" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return <Fiche expense={expense.data} />;
}

/** Le motif d'annulation : un texte court de 3 à 200 caractères (règle de l'API). */
const REASON_RULE: FieldRule = { type: "short" };

function Fiche({ expense }: { expense: Expense }) {
  const t = useTranslations("depenses.fiche");
  const tPay = useTranslations("paiement");
  const [cancelling, setCancelling] = useState(false);
  const cancelled = expense.annulation !== null;

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/depenses"
        action={
          cancelled ? undefined : (
            <Link
              href={expenseEditHref(expense.id)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Pencil className="size-5" aria-hidden />
              <span className="sr-only">{t("modifier")}</span>
            </Link>
          )
        }
      />
      <div className="flex flex-col gap-4 md:max-w-[560px]">
        {expense.annulation !== null ? (
          <p
            role="status"
            className="rounded-card bg-destructive-muted p-3 text-sm text-destructive"
          >
            <span className="font-semibold">{t("annulee")}</span>{" "}
            {t("annulation", {
              date: formatDateTime(expense.annulation.le),
              par: expense.annulation.par,
              motif: expense.annulation.motif,
            })}
          </p>
        ) : null}
        <Card className="flex flex-col gap-2 p-5">
          <p className="text-sm text-muted-foreground">{expense.categorie}</p>
          <p
            className={`text-3xl font-extrabold tabular-nums ${cancelled ? "line-through" : ""}`}
          >
            {formatGNF(expense.montant)}
          </p>
          <dl className="mt-2 flex flex-col gap-1 text-sm">
            <Row label={t("date")} value={formatDate(expense.date)} />
            <Row label={t("moyen")} value={tPay(`moyens.${expense.moyen}`)} />
            <Row label={t("creePar")} value={expense.creePar} />
            {expense.description !== null ? (
              <Row label={t("description")} value={expense.description} />
            ) : null}
          </dl>
        </Card>
        {cancelled ? <StatusBadge tone="danger">{t("annulee")}</StatusBadge> : null}
        <ActionRow layout="split">
          {cancelled ? null : (
            <Button
              type="button"
              variant="outline"
              className="h-12 text-destructive"
              onClick={() => setCancelling(true)}
            >
              {t("annuler")}
            </Button>
          )}
          <DeleteRecord
            kind="expense"
            id={expense.id}
            name={expense.categorie}
            backHref="/depenses"
          />
        </ActionRow>
        <p className="text-center text-xs text-muted-foreground">{t("jamaisSupprime")}</p>
      </div>
      <CancelSheet
        id={expense.id}
        open={cancelling}
        onClose={() => setCancelling(false)}
      />
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function CancelSheet({
  id,
  open,
  onClose,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("depenses.annulation");
  const cancel = useCancelExpense(id);
  const fieldText = useFieldMessage();
  const [motif, setMotif] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent): void {
    event.preventDefault();
    const verdict = verdictOf(REASON_RULE, motif);
    if (verdict !== null) {
      setError(fieldText.message(verdict));
      return;
    }
    setError(null);
    cancel.mutate(
      { motif: cleanValue(REASON_RULE, motif) },
      {
        onSuccess: onClose,
        onError: (failure) =>
          setError(
            isApiError(failure) && failure.code === "EXPENSE_CANCELLED"
              ? t("erreurs.deja")
              : (fieldText.summary(failure) ?? t("erreurs.generale")),
          ),
      },
    );
  }

  return (
    <FullScreenSheet open={open} title={t("titre")} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <p className="text-sm text-muted-foreground">{t("explication")}</p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="motif-depense">{t("motif")}</Label>
          <Input
            id="motif-depense"
            className="h-11"
            kind="text"
            maxLength={200}
            value={motif}
            aria-invalid={error !== null}
            onChange={(event) => setMotif(event.target.value)}
          />
        </div>
        <FormError message={error} />
        <Button type="submit" size="lg" variant="destructive" disabled={cancel.isPending}>
          {cancel.isPending ? t("enCours") : t("valider")}
        </Button>
      </form>
    </FullScreenSheet>
  );
}

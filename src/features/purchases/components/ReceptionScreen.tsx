"use client";

import { purchaseHref } from "@/lib/routes";
import { validationSummary } from "@/lib/validation";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FormFooter } from "@/components/shared/FormFooter";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatDate, formatQuantity } from "@/lib/format";
import { inSentence, plural } from "@/lib/text/plural";
import { usePurchase, useReceive } from "../api/queries";
import type { PurchaseDetail, PurchaseLine } from "../api/schemas";
import {
  completeDraft,
  EMPTY_DRAFT,
  factorOf,
  packagingFactor,
  remainingOf,
  toReceptionPayload,
  validateReceptionLine,
  type ReceptionDraft,
  type ReceptionLineError,
} from "../lib/reception-draft";

function LineCard({
  line,
  draft,
  error,
  onChange,
}: {
  line: PurchaseLine;
  draft: ReceptionDraft;
  error: ReceptionLineError | null;
  onChange: (next: ReceptionDraft) => void;
}) {
  const t = useTranslations("achats.receptionEcran");
  const remaining = remainingOf(line);
  const factor = factorOf(line, draft);
  const unit = inSentence(line.unite);
  const cond = inSentence(line.conditionnement ?? "");
  const noms = plural(factor > 1 ? cond : unit);
  const id = `reception-${line.id}`;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="min-w-0">
        <h3 className="truncate font-bold">{line.nom}</h3>
        <p className="text-sm text-muted-foreground tabular-nums">
          {factor > 1
            ? t("resteCond", {
                nb: formatQuantity(remaining / factor),
                noms,
                quantite: formatQuantity(remaining),
                unites: plural(unit),
              })
            : t("reste", { quantite: formatQuantity(remaining), unite: plural(unit) })}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-q`}>{t("recu", { noms })}</Label>
        <div className="flex items-center gap-2">
          <Input
            id={`${id}-q`}
            kind="quantity"
            placeholder="0"
            className="min-w-0 flex-1 font-semibold"
            value={draft.quantite}
            aria-invalid={error !== null}
            onChange={(event) =>
              onChange({
                ...draft,
                quantite: sanitizeQuantityInput(event.target.value, true),
              })
            }
          />
          <Button
            type="button"
            variant="outline"
            className="shrink-0 rounded-full text-success"
            onClick={() => onChange(completeDraft(line, draft))}
          >
            {t("complete")}
          </Button>
        </div>
        {packagingFactor(line) > 1 ? (
          <Button
            type="button"
            variant="ghost"
            className="self-start px-0 text-sm"
            onClick={() =>
              onChange({ ...draft, quantite: "", enUnite: draft.enUnite !== true })
            }
          >
            {t("compterEn", { noms: plural(factor > 1 ? unit : cond) })}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-d`}>{t("peremption")}</Label>
        <Input
          id={`${id}-d`}
          type="date"
          value={draft.datePeremption}
          onChange={(event) => onChange({ ...draft, datePeremption: event.target.value })}
        />
      </div>
      {error !== null ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`erreurs.${error}`)}
        </p>
      ) : null}
    </Card>
  );
}

/**
 * Réceptionner un achat (ACH-03, ACH-06) : pour chaque ligne, la quantité arrivée
 * (« Ligne complète » en un geste), une péremption facultative, et les frais de cette
 * arrivée. Le stock n'augmente que de ce qui est reçu.
 */
export function ReceptionScreen({ id }: { id: string }) {
  const t = useTranslations("achats.receptionEcran");
  const purchase = usePurchase(id);
  const header = <ScreenHeader title={t("titre")} closeHref={purchaseHref(id)} />;

  if (purchase.isPending) {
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
  if (purchase.isError) {
    const notFound = isApiError(purchase.error) && purchase.error.status === 404;
    return (
      <>
        {header}
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={[purchase.data.numero, formatDate(purchase.data.date)]
          .filter((part) => part !== "")
          .join(" · ")}
        closeHref={purchaseHref(id)}
      />
      <ReceptionForm purchase={purchase.data} />
    </>
  );
}

function ReceptionForm({ purchase }: { purchase: PurchaseDetail }) {
  const t = useTranslations("achats.receptionEcran");
  const router = useRouter();
  const receive = useReceive(purchase.id);
  const [drafts, setDrafts] = useState<Record<string, ReceptionDraft>>({});
  const [errors, setErrors] = useState<Record<string, ReceptionLineError | null>>({});
  const [values, setValues] = useState({ date: "", frais: "" });
  const [formError, setFormError] = useState<string | null>(null);

  const pending = purchase.lignes.filter((line) => remainingOf(line) > 0);
  if (pending.length === 0) {
    return <p className="py-6 text-center text-muted-foreground">{t("tout")}</p>;
  }

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "RECEPTION_EXCEEDS_ORDERED") {
        const left = failure.details?.restant;
        // Refus venu de la synchronisation : le serveur donne la quantité dans sa phrase.
        if (typeof left !== "number") return failure.message;
        return t("erreurs.depasseApi", { restant: formatQuantity(left) });
      }
      if (failure.code === "DECIMAL_NOT_ALLOWED") return t("erreurs.entier");
    }
    return validationSummary(failure) ?? t("erreurs.generale");
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    setFormError(null);
    const found = Object.fromEntries(
      pending.map((line) => [
        line.id,
        validateReceptionLine(line, drafts[line.id] ?? EMPTY_DRAFT, true),
      ]),
    );
    setErrors(found);
    if (Object.values(found).some((error) => error !== null)) return;
    const payload = toReceptionPayload(values, pending, drafts);
    if (payload.lignes.length === 0) {
      setFormError(t("erreurs.aucune"));
      return;
    }
    receive.mutate(payload, {
      onSuccess: () => router.push(purchaseHref(purchase.id)),
      onError: (failure) => setFormError(messageFor(failure)),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {pending.map((line) => (
        <LineCard
          key={line.id}
          line={line}
          draft={drafts[line.id] ?? EMPTY_DRAFT}
          error={errors[line.id] ?? null}
          onChange={(next) => setDrafts((current) => ({ ...current, [line.id]: next }))}
        />
      ))}
      <Card className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reception-date">{t("date")}</Label>
          <Input
            id="reception-date"
            type="date"
            value={values.date}
            onChange={(event) => setValues((v) => ({ ...v, date: event.target.value }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reception-frais">{t("frais")}</Label>
          <Input
            id="reception-frais"
            kind="amount"
            placeholder="0"
            value={values.frais}
            onChange={(event) =>
              setValues((v) => ({
                ...v,
                frais: event.target.value.replace(/[^\d\s]/g, ""),
              }))
            }
          />
          <p className="text-xs text-muted-foreground">{t("fraisAide")}</p>
        </div>
      </Card>
      <FormError message={formError} />
      <FormFooter>
        <Button type="submit" size="lg" className="w-full" disabled={receive.isPending}>
          {receive.isPending ? t("enCours") : t("enregistrer")}
        </Button>
      </FormFooter>
    </form>
  );
}

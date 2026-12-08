"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useQuery } from "@tanstack/react-query";
import { Check, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import * as z from "zod";
import { Modal } from "@/components/shared/Modal";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDateTime, formatGNF } from "@/lib/format";
import { getDb, type OperationStatus, type OutboxOperation } from "@/lib/offline/db";
import { discardRejected } from "@/lib/offline/offline-ops";
import { getSyncRuntime } from "@/lib/offline/sync-runtime";
import { useSyncState } from "@/lib/offline/use-sync-runtime";
import { isStale } from "../lib/stale";

const TONES: Record<OperationStatus, StatusTone> = {
  pending: "neutral",
  sending: "neutral",
  error: "warning",
  rejected: "danger",
};

const summarySchema = z.object({ aVerifier: z.number() });

/**
 * Écran Synchronisation : l'état du moteur, les opérations qui attendent ou que le serveur a refusées
 * (avec leur motif : une vente n'est jamais perdue en silence), « Réessayer », et les ventes à vérifier.
 */
export function SyncScreen() {
  const t = useTranslations("synchro");
  const state = useSyncState();
  const blockedLogout = useSearchParams().get("deconnexion") === "bloquee";
  const user = useCurrentUser().data;
  const operations = useLiveQuery(() => getDb().outbox.orderBy("seq").toArray(), [], []);
  const canCheck = can(user, "anomalies.manage");
  const toCheck = useQuery({
    queryKey: keys.anomalies.summary(),
    queryFn: () => api.get("/anomalies/summary", summarySchema),
    enabled: canCheck,
  });
  const [toDiscard, setToDiscard] = useState<OutboxOperation | null>(null);
  const rejected = operations.filter((op) => op.status === "rejected");
  // Seules celles qui attendent le réseau : une opération refusée n'attend plus Internet.
  const oldest =
    operations
      .filter((op) => op.status !== "rejected")
      .map((op) => op.occurredAt)
      .sort()[0] ?? null;
  const failed = operations.filter(
    (op) => op.status === "error" || op.status === "rejected",
  );
  // « Tout est à jour » seulement quand la file est vraiment vide.
  const upToDate = state.phase === "idle" && operations.length === 0;
  // Un refus se dit toujours, même si le réseau est coupé entre-temps.
  const headline =
    rejected.length > 0 && state.phase !== "syncing"
      ? t("phase.refus", { count: rejected.length })
      : state.phase === "idle" && !upToDate
        ? t("phase.attente")
        : t(`phase.${state.phase}`);

  async function discard(op: OutboxOperation): Promise<void> {
    await discardRejected(getDb(), { opId: op.opId, motif: t("supprimer.motifVente") });
    setToDiscard(null);
    await getSyncRuntime().syncNow();
  }

  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/plus" />
      <div className="flex flex-col gap-4">
        {blockedLogout ? (
          <p
            role="alert"
            className="rounded-[18px] bg-warning-muted p-3 text-sm text-warning"
          >
            {rejected.length > 0 ? t("deconnexionRefus") : t("deconnexionBloquee")}
          </p>
        ) : null}
        {oldest !== null && isStale(oldest, new Date()) ? (
          <p
            role="alert"
            className="rounded-[18px] bg-warning-muted p-3 text-sm text-warning"
          >
            {t("alerte24h")}
          </p>
        ) : null}
        {rejected.length > 0 && !blockedLogout ? (
          <p className="rounded-[18px] bg-warning-muted p-3 text-sm text-warning">
            {t("alerteRefus")}
          </p>
        ) : null}

        <section className="hero-surface rounded-card p-5 shadow-card">
          <div className="relative flex flex-col gap-3">
            <span
              aria-hidden
              className="flex size-[52px] items-center justify-center rounded-full bg-white/15"
            >
              {upToDate ? (
                <Check className="size-6" />
              ) : state.phase === "syncing" ? (
                <RefreshCw className="size-6 animate-spin" />
              ) : (
                <TriangleAlert className="size-6" />
              )}
            </span>
            <div>
              <p className="text-[22px] font-bold leading-tight text-white">{headline}</p>
              <p className="text-sm">
                {state.lastSyncAt === null
                  ? t("jamais")
                  : t("derniere", { date: formatDateTime(state.lastSyncAt) })}
              </p>
            </div>
            {state.lastError !== null && state.phase !== "idle" ? (
              <p className="text-sm font-semibold">{state.lastError}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="press min-h-11 rounded-full bg-white/15 px-5 text-sm font-bold text-white disabled:opacity-50"
                disabled={state.phase === "syncing"}
                onClick={() => void getSyncRuntime().syncNow()}
              >
                {t("synchroniser")}
              </button>
              {failed.length > 0 ? (
                <button
                  type="button"
                  className="press min-h-11 rounded-full border border-white/40 px-5 text-sm font-bold text-white"
                  onClick={() => void getSyncRuntime().retry()}
                >
                  {t("reessayer")}
                </button>
              ) : null}
            </div>
          </div>
        </section>

        <section aria-labelledby="file-titre" className="flex flex-col gap-2">
          <h2 id="file-titre" className="text-base font-bold">
            {t("file.titre", { count: operations.length })}
          </h2>
          {operations.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("file.vide")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
              {operations.map((op) => (
                <OperationRow key={op.opId} op={op} onDiscard={setToDiscard} />
              ))}
            </ul>
          )}
        </section>

        {canCheck ? (
          <Link
            href="/ventes/a-verifier"
            className="flex min-h-14 items-center justify-between rounded-card border border-border bg-card p-4 shadow-card press"
          >
            <span className="font-semibold">{t("aVerifier")}</span>
            <StatusBadge
              tone={(toCheck.data?.aVerifier ?? 0) > 0 ? "warning" : "success"}
            >
              {toCheck.data?.aVerifier ?? 0}
            </StatusBadge>
          </Link>
        ) : null}
      </div>
      <Modal
        open={toDiscard !== null}
        title={t("supprimer.titre")}
        onClose={() => setToDiscard(null)}
        actions={
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              if (toDiscard !== null) void discard(toDiscard);
            }}
          >
            {t("supprimer.confirmer")}
          </Button>
        }
      >
        <p className="text-sm">{t("supprimer.message")}</p>
      </Modal>
    </>
  );
}

function OperationRow({
  op,
  onDiscard,
}: {
  op: OutboxOperation;
  onDiscard: (op: OutboxOperation) => void;
}) {
  const t = useTranslations("synchro");
  const sale = useLiveQuery(
    () => (op.type === "sale.create" ? getDb().sales.get(op.entityId) : undefined),
    [op.type, op.entityId],
    undefined,
  );
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-semibold">
            {t(`types.${op.type.replace(".", "_")}`)}
          </span>
          {sale !== undefined ? (
            <span className="block text-sm">
              {t("venteResume", { n: sale.lignes.length, total: formatGNF(sale.total) })}
            </span>
          ) : null}
          <span className="block text-sm text-muted-foreground">
            {formatDateTime(op.occurredAt)}
          </span>
          {op.lastError !== null ? (
            <span className="block break-words text-sm text-destructive">
              {op.lastError}
            </span>
          ) : null}
        </span>
        <StatusBadge tone={TONES[op.status]}>{t(`statut.${op.status}`)}</StatusBadge>
      </div>
      {op.status === "rejected" ? (
        <button
          type="button"
          onClick={() => onDiscard(op)}
          className="press min-h-11 text-sm font-semibold text-destructive"
        >
          {t("supprimer.bouton")}
        </button>
      ) : null}
    </li>
  );
}

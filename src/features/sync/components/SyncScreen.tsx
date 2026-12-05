"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useQuery } from "@tanstack/react-query";
import { Check, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import * as z from "zod";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge, type StatusTone } from "@/components/shared/StatusBadge";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDateTime } from "@/lib/format";
import { getDb, type OperationStatus, type OutboxOperation } from "@/lib/offline/db";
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
  const oldest = operations.map((op) => op.occurredAt).sort()[0] ?? null;
  const failed = operations.filter(
    (op) => op.status === "error" || op.status === "rejected",
  );

  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/plus" />
      <div className="flex flex-col gap-4">
        {blockedLogout ? (
          <p
            role="alert"
            className="rounded-[18px] bg-warning-muted p-3 text-sm text-warning"
          >
            {t("deconnexionBloquee")}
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

        <section className="hero-surface rounded-card p-5 shadow-card">
          <div className="relative flex flex-col gap-3">
            <span
              aria-hidden
              className="flex size-[52px] items-center justify-center rounded-full bg-white/15"
            >
              {state.phase === "idle" && failed.length === 0 ? (
                <Check className="size-6" />
              ) : state.phase === "syncing" ? (
                <RefreshCw className="size-6 animate-spin" />
              ) : (
                <TriangleAlert className="size-6" />
              )}
            </span>
            <div>
              <p className="text-[22px] font-bold leading-tight text-white">
                {t(`phase.${state.phase}`)}
              </p>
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

        <section aria-labelledby="file-titre" className="flex flex-col gap-2">
          <h2 id="file-titre" className="text-base font-bold">
            {t("file.titre", { count: operations.length })}
          </h2>
          {operations.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("file.vide")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
              {operations.map((op) => (
                <OperationRow key={op.opId} op={op} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function OperationRow({ op }: { op: OutboxOperation }) {
  const t = useTranslations("synchro");
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <span className="min-w-0">
        <span className="block font-semibold">
          {t(`types.${op.type.replace(".", "_")}`)}
        </span>
        <span className="block text-sm text-muted-foreground">
          {formatDateTime(op.occurredAt)}
        </span>
        {op.lastError !== null ? (
          <span className="block text-sm text-destructive">{op.lastError}</span>
        ) : null}
      </span>
      <StatusBadge tone={TONES[op.status]}>{t(`statut.${op.status}`)}</StatusBadge>
    </li>
  );
}

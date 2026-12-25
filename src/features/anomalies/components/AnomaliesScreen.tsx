"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import { useAnomalies } from "../api/queries";
import type { Anomaly } from "../api/schemas";
import { ResolveSheet } from "./ResolveSheet";
import { saleHref } from "@/lib/routes";

type Tab = "aVerifier" | "traitees";

/**
 * Ventes « à vérifier » (OFF-03) : une vente qui a rendu le stock négatif reste valable,
 * mais l'admin voit pourquoi et choisit : l'accepter, recompter un produit ou l'annuler.
 */
export function AnomaliesScreen() {
  const t = useTranslations("anomalies");
  const [tab, setTab] = useState<Tab>("aVerifier");
  const [chosen, setChosen] = useState<Anomaly | null>(null);
  const anomalies = useAnomalies(tab === "traitees");
  const items = anomalies.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <ScreenHeader title={t("titre")} subtitle={t("sousTitre")} backHref="/plus" />
      <div className="mb-4">
        <ChoiceChips
          label={t("onglets.titre")}
          options={[
            { value: "aVerifier", label: t("onglets.aVerifier") },
            { value: "traitees", label: t("onglets.traitees") },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {anomalies.isPending ? (
        <div
          role="status"
          aria-label={t("chargement")}
          className="h-32 animate-pulse rounded-card bg-muted"
        />
      ) : anomalies.isError ? (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-destructive">
            {t("erreur")}
          </p>
          <Button variant="outline" onClick={() => void anomalies.refetch()}>
            {t("reessayer")}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground">
          {tab === "aVerifier" ? t("rienAVerifier") : t("rienTraite")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3 md:grid md:grid-cols-2 md:items-start">
          {items.map((anomaly) => (
            <li key={anomaly.id}>
              <AnomalyCard anomaly={anomaly} onChoose={() => setChosen(anomaly)} />
            </li>
          ))}
        </ul>
      )}
      {anomalies.hasNextPage ? (
        <Button
          variant="outline"
          className="mt-4 w-full"
          disabled={anomalies.isFetchingNextPage}
          onClick={() => void anomalies.fetchNextPage()}
        >
          {t("voirPlus")}
        </Button>
      ) : null}
      <ResolveSheet anomaly={chosen} onClose={() => setChosen(null)} />
    </>
  );
}

function AnomalyCard({ anomaly, onChoose }: { anomaly: Anomaly; onChoose: () => void }) {
  const t = useTranslations("anomalies");
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {anomaly.vente !== null ? (
            <Link href={saleHref(anomaly.vente.id)} className="font-semibold underline">
              {anomaly.vente.numero}
            </Link>
          ) : (
            <span className="font-semibold">{t(`types.${anomaly.type}`)}</span>
          )}
          <p className="text-sm text-muted-foreground">
            {formatDateTime(anomaly.createdAt)}
            {anomaly.vente !== null
              ? ` · ${anomaly.vente.vendeur} · ${formatGNF(anomaly.vente.total)}`
              : ""}
          </p>
        </div>
        {anomaly.resolu ? (
          <StatusBadge tone="success">{t("traitee")}</StatusBadge>
        ) : (
          <StatusBadge tone="warning">{t("aVerifier")}</StatusBadge>
        )}
      </div>
      <p className="text-sm">{anomaly.message}</p>
      {anomaly.vente?.statut === "ANNULEE" ? (
        <StatusBadge tone="danger">{t("venteAnnulee")}</StatusBadge>
      ) : null}
      {anomaly.produits.length > 0 ? (
        <ul className="text-sm text-muted-foreground">
          {anomaly.produits.map((product) => (
            <li key={product.productId}>
              {t("stockProduit", {
                nom: product.nom,
                stock: formatQuantity(product.stock),
              })}
            </li>
          ))}
        </ul>
      ) : null}
      {anomaly.resolu ? null : (
        <Button className="h-11 md:self-end md:px-8" onClick={onChoose}>
          {t("traiter")}
        </Button>
      )}
    </Card>
  );
}

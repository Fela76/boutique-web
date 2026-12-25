"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { ActionRow } from "@/components/shared/ActionRow";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDateTime, formatGNF, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMovement } from "../api/queries";
import type { Movement } from "../api/schemas";
import {
  formatSignedQuantity,
  knownRef,
  linkedHref,
  pluralizeUnit,
  quantityTone,
} from "../lib/movement-display";
import { ReverseSheet } from "./ReverseSheet";
import { movementHref, productHref } from "@/lib/routes";

const TONE_TEXT = {
  success: "text-success",
  danger: "text-destructive",
  neutral: "text-foreground",
} as const;

/** Détail d'un mouvement (STK-07) : avant, après, valeur, auteur, motif, lien vers l'opération. */
export function MovementDetailScreen({ id }: { id: string }) {
  const t = useTranslations("stock.mouvements.detail");
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const movement = useMovement(id);
  const [reverseOpen, setReverseOpen] = useState(false);

  if (movement.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (movement.isError) {
    const notFound = isApiError(movement.error) && movement.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/stock/mouvements" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }

  const data = movement.data;
  const canReverse = data.annulable && can(user, "stock.reverse");
  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={formatDateTime(data.occurredAt)}
        backHref="/stock/mouvements"
      />
      <div className="flex flex-col gap-4">
        <SummaryCard movement={data} />
        <DetailsCard movement={data} />
        <Links movement={data} />
        <p className="text-center text-xs text-muted-foreground">{t("jamaisSupprime")}</p>
        {canReverse ? (
          <ActionRow>
            <Button
              type="button"
              variant="destructive"
              size="lg"
              onClick={() => setReverseOpen(true)}
            >
              {t("annuler")}
            </Button>
          </ActionRow>
        ) : null}
      </div>
      <ReverseSheet
        movement={data}
        open={reverseOpen}
        onClose={() => setReverseOpen(false)}
        onReversed={(inverse) => {
          setReverseOpen(false);
          router.push(movementHref(inverse.id));
        }}
      />
    </>
  );
}

function SummaryCard({ movement }: { movement: Movement }) {
  const t = useTranslations("stock.mouvements");
  const tone = TONE_TEXT[quantityTone(movement.type, movement.quantite)];
  return (
    <Card className="flex flex-col gap-3 p-5">
      <StatusBadge>{t(`type.${movement.type}`)}</StatusBadge>
      <p className="flex items-baseline gap-2">
        <span className={cn("text-3xl font-extrabold tabular-nums", tone)}>
          {formatSignedQuantity(movement.quantite)}
        </span>
        <span className="text-muted-foreground">
          {pluralizeUnit(movement.produit.unite, movement.quantite)}
        </span>
      </p>
      <Link
        href={productHref(movement.produit.id)}
        className="flex min-h-11 items-center justify-between font-semibold"
      >
        {movement.produit.nom}
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function DetailsCard({ movement }: { movement: Movement }) {
  const t = useTranslations("stock.mouvements.detail");
  const tMotif = useTranslations("stock.mouvements.motif");
  const tRef = useTranslations("stock.mouvements.ref");
  const ref = knownRef(movement.refType);
  const href = linkedHref(movement.refType, movement.refId);
  const author = [movement.utilisateur.nom, movement.appareil?.nom]
    .filter((part): part is string => part !== undefined)
    .join(" · ");

  return (
    <Card className="px-5">
      <dl className="divide-y divide-border">
        <Row label={t("stockAvant")}>{formatQuantity(movement.stockAvant)}</Row>
        <Row label={t("stockApres")}>{formatQuantity(movement.stockApres)}</Row>
        <Row label={t("valeur")}>{formatGNF(movement.valeur)}</Row>
        <Row label={t("date")}>{formatDateTime(movement.occurredAt)}</Row>
        <Row label={t("utilisateur")}>{author}</Row>
        {movement.motif !== null ? (
          <Row label={t("motif")}>{tMotif(movement.motif)}</Row>
        ) : null}
        {movement.precision !== null ? (
          <Row label={t("precision")}>{movement.precision}</Row>
        ) : null}
        {ref !== null && href === null ? (
          <Row label={t("operation")}>{tRef(ref)}</Row>
        ) : null}
      </dl>
    </Card>
  );
}

/** Mouvement annulé par un autre, ou mouvement inverse : chacun mène à l'autre. */
function Links({ movement }: { movement: Movement }) {
  const t = useTranslations("stock.mouvements.detail");
  const links = [
    movement.annuleParId === null
      ? null
      : { href: movementHref(movement.annuleParId), text: t("annuleParLui") },
    movement.annuleMouvementId === null
      ? null
      : { href: movementHref(movement.annuleMouvementId), text: t("inverseDe") },
  ].filter((link): link is { href: string; text: string } => link !== null);

  return (
    <>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="flex min-h-11 items-center justify-between gap-3 rounded-card bg-warning-muted p-4 text-sm font-semibold text-warning"
        >
          {link.text}
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ))}
    </>
  );
}

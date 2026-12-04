"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDateTime } from "@/lib/format";
import { getDb, type LocalSale } from "@/lib/offline/db";
import { cancelSaleLocally } from "@/lib/offline/offline-ops";
import { useCancelSale, useSale } from "../api/queries";
import type { Sale } from "../api/schemas";
import { useToast } from "@/components/shared/Toast";
import { ReceiptView } from "./ReceiptView";

const MIN_REASON = 3;

/** Une vente du serveur, dans la forme que le reçu sait afficher. */
function toReceiptSale(sale: Sale): LocalSale {
  return {
    id: sale.id,
    userId: "",
    occurredAt: sale.occurredAt,
    customerId: sale.client?.id ?? null,
    customerNom: sale.client?.nom ?? null,
    lignes: sale.lignes.map((line) => ({
      productId: line.productId,
      packagingId: null,
      nom: line.nom,
      libelle: line.libelle,
      quantiteSaisie: line.quantiteSaisie,
      quantite: line.quantite,
      prixUnitaire: line.prixUnitaire,
      totalLigne: line.totalLigne,
    })),
    paiements: sale.paiements,
    sousTotal: sale.sousTotal,
    remise: sale.remise,
    total: sale.total,
    montantRegle: sale.montantRegle,
    monnaieRendue: sale.monnaieRendue,
    resteDu: sale.resteDu,
  };
}

/**
 * Détail d'une vente : le reçu à réimprimer ou partager, et « Annuler la vente » pour l'admin
 * (VTE-11, RG-11). Une vente pas encore envoyée au serveur se lit depuis l'appareil.
 */
export function SaleDetailScreen({ id }: { id: string }) {
  const t = useTranslations("ventesJour.detail");
  const sale = useSale(id);
  const local = useLiveQuery(() => getDb().sales.get(id), [id], undefined);

  if (sale.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (sale.isError) {
    // Pas (encore) sur le serveur, ou hors ligne : la vente de cet appareil, si elle y est.
    if (local !== undefined) {
      return <LocalDetail sale={local} />;
    }
    const notFound = isApiError(sale.error) && sale.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/ventes" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return <Detail sale={sale.data} />;
}

function Detail({ sale }: { sale: Sale }) {
  const t = useTranslations("ventesJour.detail");
  const user = useCurrentUser().data;
  const [cancelling, setCancelling] = useState(false);
  const cancelled = sale.statut === "ANNULEE";

  return (
    <>
      <ScreenHeader
        title={sale.numero}
        subtitle={`${formatDateTime(sale.occurredAt)} · ${sale.vendeur}`}
        backHref="/ventes"
      />
      {cancelled && sale.annulation !== null ? (
        <p
          role="status"
          className="mb-4 mx-auto max-w-sm rounded-[18px] bg-destructive-muted p-3 text-sm text-destructive"
        >
          <span className="font-semibold">{t("annulee")}</span>{" "}
          {t("annulation", {
            date: formatDateTime(sale.annulation.le),
            par: sale.annulation.par,
            motif: sale.annulation.motif,
          })}
        </p>
      ) : null}
      <ReceiptView
        sale={toReceiptSale(sale)}
        seller={sale.vendeur}
        numero={sale.numero}
      />
      {!cancelled && can(user, "sales.cancel") ? (
        <Button
          type="button"
          variant="outline"
          className="mx-auto mt-4 w-full max-w-sm border-destructive text-destructive"
          onClick={() => setCancelling(true)}
        >
          {t("annuler")}
        </Button>
      ) : null}
      <CancelSheet
        id={sale.id}
        numero={sale.numero}
        open={cancelling}
        onClose={() => setCancelling(false)}
      />
    </>
  );
}

function CancelSheet({
  id,
  numero,
  open,
  onClose,
  local = false,
}: {
  id: string;
  numero: string;
  open: boolean;
  onClose: () => void;
  /** Vente présente seulement sur cet appareil : l'annulation est faite ici et part plus tard (SYN-11). */
  local?: boolean;
}) {
  const t = useTranslations("ventesJour.annulation");
  const cancel = useCancelSale(id);
  const toast = useToast();
  const user = useCurrentUser().data;
  const [localPending, setLocalPending] = useState(false);
  const [motif, setMotif] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (motif.trim().length < MIN_REASON) {
      setError(t("erreurs.motif"));
      return;
    }
    setError(null);
    if (local && user !== undefined) {
      setLocalPending(true);
      void cancelSaleLocally(getDb(), {
        saleId: id,
        motif: motif.trim(),
        actor: { userId: user.id, deviceId: user.deviceId },
      }).then((outcome) => {
        setLocalPending(false);
        if (outcome === "cancelled") onClose();
        else
          setError(
            outcome === "alreadyCancelled" ? t("erreurs.deja") : t("erreurs.generale"),
          );
      });
      return;
    }
    cancel.mutate(
      { motif: motif.trim() },
      {
        onSuccess: () => {
          toast.show(t("reussi"));
          onClose();
        },
        onError: (failure) =>
          setError(
            isApiError(failure) && failure.code === "SALE_ALREADY_CANCELLED"
              ? t("erreurs.deja")
              : t("erreurs.generale"),
          ),
      },
    );
  }

  return (
    <FullScreenSheet open={open} title={t("titre", { numero })} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <p className="text-sm text-muted-foreground">{t("explication")}</p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="motif-annulation">{t("motif")}</Label>
          <Input
            id="motif-annulation"
            value={motif}
            maxLength={250}
            onChange={(event) => setMotif(event.target.value)}
            aria-invalid={error !== null}
          />
        </div>
        <FormError message={error} />
        <Button
          type="submit"
          size="lg"
          variant="destructive"
          disabled={cancel.isPending || localPending}
        >
          {cancel.isPending || localPending ? t("enCours") : t("valider")}
        </Button>
      </form>
    </FullScreenSheet>
  );
}

/** Une vente qui n'est (encore) que sur cet appareil : reçu provisoire, et annulation par l'admin même sans réseau. */
function LocalDetail({ sale }: { sale: LocalSale }) {
  const t = useTranslations("ventesJour.detail");
  const user = useCurrentUser().data;
  const [cancelling, setCancelling] = useState(false);
  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/ventes" />
      <p className="mb-3">
        <StatusBadge tone="warning">{t("enAttente")}</StatusBadge>
      </p>
      {sale.annulee !== undefined ? (
        <p
          role="status"
          className="mb-4 mx-auto max-w-sm rounded-[18px] bg-destructive-muted p-3 text-sm text-destructive"
        >
          <span className="font-semibold">{t("annulee")}</span>{" "}
          {t("annulationLocale", {
            date: formatDateTime(sale.annulee.le),
            motif: sale.annulee.motif,
          })}
        </p>
      ) : null}
      <ReceiptView sale={sale} seller={null} />
      {sale.annulee === undefined && can(user, "sales.cancel") ? (
        <Button
          type="button"
          variant="outline"
          className="mx-auto mt-4 w-full max-w-sm border-destructive text-destructive"
          onClick={() => setCancelling(true)}
        >
          {t("annuler")}
        </Button>
      ) : null}
      <CancelSheet
        id={sale.id}
        numero={sale.id.slice(0, 8).toUpperCase()}
        open={cancelling}
        onClose={() => setCancelling(false)}
        local
      />
    </>
  );
}

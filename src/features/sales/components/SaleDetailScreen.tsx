"use client";

import { ActionRow } from "@/components/shared/ActionRow";
import {
  cleanValue,
  useFieldMessage,
  validationSummary,
  verdictOf,
} from "@/lib/validation";
import { useLiveQuery } from "dexie-react-hooks";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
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
import { cartFromSale } from "../lib/correction";
import { useCart } from "../lib/cart-context";
import { SaleDetailView } from "./SaleDetailView";

/** « Annuler la vente » : la pilule rose du design. */
const CANCEL_CLASS =
  "press mt-1 flex min-h-12 w-full items-center justify-center rounded-full bg-destructive-muted text-base font-bold text-destructive";

/** « Mouvements de stock liés » : où retrouver ce que la vente a sorti du stock. */
function LinkedMovements() {
  const t = useTranslations("ventesJour.detail");
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-base font-bold">{t("mouvementsLies")}</h2>
      <p className="rounded-card border border-border bg-card p-3.5 text-sm text-muted-foreground shadow-card">
        {t("mouvementsLiesNote")}
      </p>
    </section>
  );
}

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
      tarif: line.tarif ?? null,
    })),
    paiements: sale.paiements,
    sousTotal: sale.sousTotal,
    remise: sale.remise,
    total: sale.total,
    montantRegle: sale.montantRegle,
    monnaieRendue: sale.monnaieRendue,
    resteDu: sale.resteDu,
    ...(sale.rembourse !== undefined ? { rembourse: sale.rembourse } : {}),
    ...(sale.resteActuel !== undefined ? { resteActuel: sale.resteActuel } : {}),
    ...(sale.remboursements !== undefined ? { remboursements: sale.remboursements } : {}),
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
    // Sans réseau, inutile de faire attendre : la vente est déjà sur l'appareil.
    if (local !== undefined && !navigator.onLine) return <LocalDetail sale={local} />;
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
  const [correcting, setCorrecting] = useState(false);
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
          className="mb-4 mx-auto max-w-sm rounded-card bg-destructive-muted p-3 text-sm text-destructive"
        >
          <span className="font-semibold">{t("annulee")}</span>{" "}
          {t("annulation", {
            date: formatDateTime(sale.annulation.le),
            par: sale.annulation.par,
            motif: sale.annulation.motif,
          })}
        </p>
      ) : null}
      <div className="flex flex-col gap-3.5">
        <SaleDetailView
          sale={toReceiptSale(sale)}
          seller={sale.vendeur}
          numero={sale.numero}
          status={cancelled ? "annulee" : "synchronisee"}
        />
        <LinkedMovements />
        {!cancelled && can(user, "sales.cancel") ? (
          <ActionRow layout="split">
            <button
              type="button"
              className="press flex min-h-12 w-full items-center justify-center rounded-full border border-border-strong bg-card text-base font-bold"
              onClick={() => setCorrecting(true)}
            >
              {t("corriger")}
            </button>
            <button
              type="button"
              className={CANCEL_CLASS}
              onClick={() => setCancelling(true)}
            >
              {t("annuler")}
            </button>
          </ActionRow>
        ) : null}
      </div>
      <CancelSheet
        id={sale.id}
        numero={sale.numero}
        open={cancelling}
        onClose={() => setCancelling(false)}
      />
      <CancelSheet
        id={sale.id}
        numero={sale.numero}
        open={correcting}
        onClose={() => setCorrecting(false)}
        correction={sale}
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
  correction,
}: {
  id: string;
  numero: string;
  open: boolean;
  onClose: () => void;
  /** Vente présente seulement sur cet appareil : l'annulation est faite ici et part plus tard (SYN-11). */
  local?: boolean;
  /** Corriger : la vente est annulée, puis ses articles reviennent dans le panier. */
  correction?: Sale;
}) {
  const t = useTranslations(
    correction === undefined ? "ventesJour.annulation" : "ventesJour.correction",
  );
  const router = useRouter();
  const { setLines } = useCart();
  const cancel = useCancelSale(id);
  const fieldText = useFieldMessage();
  const toast = useToast();
  const user = useCurrentUser().data;
  const [localPending, setLocalPending] = useState(false);
  const [motif, setMotif] = useState(correction === undefined ? "" : t("motifParDefaut"));
  const [error, setError] = useState<string | null>(null);

  async function refill(sale: Sale): Promise<void> {
    const { lines, missing } = await cartFromSale(getDb(), sale.lignes);
    setLines(lines);
    toast.show(missing > 0 ? t("articlesManquants", { count: missing }) : t("reussi"));
    onClose();
    router.push("/vente");
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    const verdict = verdictOf({ type: "short" }, motif);
    if (verdict !== null) {
      setError(fieldText.message(verdict));
      return;
    }
    setError(null);
    if (local && user !== undefined) {
      setLocalPending(true);
      void cancelSaleLocally(getDb(), {
        saleId: id,
        motif: cleanValue({ type: "short" }, motif),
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
      { motif: cleanValue({ type: "short" }, motif) },
      {
        onSuccess: () => {
          if (correction !== undefined) {
            void refill(correction);
            return;
          }
          toast.show(t("reussi"));
          onClose();
        },
        onError: (failure) =>
          setError(
            isApiError(failure) && failure.code === "SALE_ALREADY_CANCELLED"
              ? t("erreurs.deja")
              : (validationSummary(failure) ?? t("erreurs.generale")),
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
            kind="text"
            id="motif-annulation"
            value={motif}
            maxLength={200}
            placeholder={t("exemple")}
            onChange={(event) => setMotif(event.target.value)}
            aria-invalid={error !== null}
          />
        </div>
        <FormError message={error} />
        <Button
          type="submit"
          size="lg"
          variant="destructive"
          className="bg-destructive-muted text-destructive hover:bg-destructive-muted/80"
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
      <p className="mb-3 rounded-field bg-warning-muted p-3 text-sm font-semibold text-warning">
        {t("enAttente")}
      </p>
      {sale.annulee !== undefined ? (
        <p
          role="status"
          className="mb-4 mx-auto max-w-sm rounded-card bg-destructive-muted p-3 text-sm text-destructive"
        >
          <span className="font-semibold">{t("annulee")}</span>{" "}
          {t("annulationLocale", {
            date: formatDateTime(sale.annulee.le),
            motif: sale.annulee.motif,
          })}
        </p>
      ) : null}
      <div className="flex flex-col gap-3.5">
        <SaleDetailView
          sale={sale}
          seller={null}
          numero={sale.numero ?? null}
          status={sale.annulee === undefined ? "enAttente" : "annulee"}
        />
        {sale.annulee === undefined && can(user, "sales.cancel") ? (
          <ActionRow>
            <button
              type="button"
              className={CANCEL_CLASS}
              onClick={() => setCancelling(true)}
            >
              {t("annuler")}
            </button>
          </ActionRow>
        ) : null}
      </div>
      <CancelSheet
        id={sale.id}
        numero={sale.numero ?? sale.id.slice(0, 8).toUpperCase()}
        open={cancelling}
        onClose={() => setCancelling(false)}
        local
      />
    </>
  );
}

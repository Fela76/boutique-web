"use client";

import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { FormError } from "@/components/shared/FormError";
import { parsePaymentAmount, type PaymentMethod } from "@/components/shared/PaymentSheet";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF } from "@/lib/format";
import { getDb } from "@/lib/offline/db";
import {
  cartBlock,
  cartSubtotal,
  maxDiscountAboveCost,
  maxDiscountAboveMinimums,
} from "../lib/cart";
import { useCart } from "../lib/cart-context";
import { useAcceptedPayments } from "@/lib/offline/use-shop-settings";
import { viewCheckout, type CheckoutState } from "../lib/checkout-model";
import { CreditSection } from "./CreditSection";
import { recordSale, SaleRefusedError } from "../lib/record-sale";
import { AmountField, MethodCards, QuickCash, SplitRows } from "./CheckoutParts";

const INITIAL: CheckoutState = {
  remiseText: "",
  rows: [{ moyen: "ESPECES", texte: null }],
  especesText: "",
};

function errorKey(error: unknown): string {
  if (error instanceof SaleRefusedError) {
    return {
      empty: "erreurs.vide",
      customerRequired: "erreurs.client",
      invalid: "erreurs.invalide",
    }[error.reason];
  }
  return "erreurs.generale";
}

/**
 * « Encaisser », en écran complet : montant à payer, remise, moyen de paiement
 * (partagé si besoin), monnaie, client pour le crédit. La vente s'écrit
 * hors ligne, puis on revient sur Vendre.
 */
export function CheckoutScreen() {
  const wide = useMediaQuery("(min-width: 768px)");
  const t = useTranslations("vente");
  const tm = useTranslations("paiement");
  const router = useRouter();
  const user = useCurrentUser().data;
  const cart = useCart();
  const accepted = useAcceptedPayments();
  const [state, setState] = useState<CheckoutState>(INITIAL);
  /** Le vendeur a tapé un montant d'espèces : il ne suit plus le total tout seul. */
  const [cashTyped, setCashTyped] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const customers = useLiveQuery(
    () => getDb().customers.orderBy("nom").toArray(),
    [],
    [],
  );

  // Un moyen désactivé dans les réglages ne se propose plus : la première ligne prend le premier moyen actif.
  useEffect(() => {
    const firstRow = state.rows[0];
    const fallback = accepted[0];
    if (
      firstRow === undefined ||
      fallback === undefined ||
      accepted.includes(firstRow.moyen)
    ) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- corrige la ligne quand la liste des moyens actifs change
    setState((current) => ({
      ...current,
      rows: current.rows.map((row, i) =>
        i === 0 ? { moyen: fallback, texte: null } : row,
      ),
    }));
  }, [accepted, state.rows]);

  // Après la vente on revient sur Vendre : la page est préparée d'avance.
  useEffect(() => {
    router.prefetch("/vente");
  }, [router]);

  // Panier vide (accès direct, vente déjà enregistrée) ou prix à revoir : retour à Vendre.
  const empty =
    cart.lines.length === 0 ||
    (user !== undefined && cartBlock(cart.lines, user.role === "ADMIN") !== null);
  useEffect(() => {
    if (empty && !pending) router.replace("/vente");
  }, [empty, pending, router]);

  if (user === undefined || empty) return null;

  const discountPct = user.role === "ADMIN" ? 100 : 0;
  const isAdmin = user.role === "ADMIN";
  const roomAboveMinimums = maxDiscountAboveMinimums(cart.lines);
  const discountLimit = isAdmin ? Number.POSITIVE_INFINITY : roomAboveMinimums;
  const baseView = viewCheckout(
    cart.lines,
    state,
    discountPct > 0,
    discountPct,
    discountLimit,
  );
  // Espèces seules, rien tapé : le montant donné est le total (il suit la remise). Le vendeur
  // le change en tapant ; un moins-que-le-total part à crédit, comme avant.
  const autoCash =
    !cashTyped && state.rows.length === 1 && state.rows[0]?.moyen === "ESPECES";
  const cashText = autoCash
    ? baseView.total > 0
      ? String(baseView.total)
      : ""
    : state.especesText;
  const view = autoCash
    ? viewCheckout(
        cart.lines,
        { ...state, especesText: cashText },
        discountPct > 0,
        discountPct,
        discountLimit,
      )
    : baseView;
  const typedDiscount = parsePaymentAmount(state.remiseText) ?? 0;
  const discountWarning = !isAdmin
    ? typedDiscount > roomAboveMinimums
      ? t("prix.remiseLimitee", { montant: formatGNF(roomAboveMinimums) })
      : null
    : view.remise === 0
      ? null
      : view.remise > maxDiscountAboveCost(cart.lines)
        ? t("prix.remisePerte")
        : view.remise > roomAboveMinimums
          ? t("prix.remiseSousMinimum")
          : null;
  const subtotal = cartSubtotal(cart.lines);
  const customer = customers.find((c) => c.id === customerId) ?? null;
  const first = state.rows[0]?.moyen ?? "ESPECES";
  const hasCash = state.rows.some((row) => row.moyen === "ESPECES");
  const credit = view.totals?.estACredit === true;
  const needsCustomer = credit && customer === null;
  /** Espèces seules : il faut dire combien le client a donné (bouton « Exact » possible). */
  const missingAmount = hasCash && state.rows.length === 1 && cashText.trim() === "";

  /** Montant donné en espèces : s'il est sous le total, le reste part à crédit. */
  function setCash(especesText: string): void {
    setCashTyped(true);
    if (state.rows.length > 1) {
      setState({ ...state, especesText });
      return;
    }
    const given = parsePaymentAmount(especesText);
    const partial = given !== null && given > 0 && given < view.total;
    setState({
      ...state,
      especesText,
      rows: [{ moyen: "ESPECES", texte: partial ? especesText : null }],
    });
  }

  function setMethod(moyen: PaymentMethod): void {
    const rows = state.rows.map((row, i) => (i === 0 ? { moyen, texte: null } : row));
    const keepCash = rows.some((row) => row.moyen === "ESPECES");
    // Revenir à Espèces repart du total : le montant tapé avant ne reste pas.
    if (moyen === "ESPECES" && state.rows[0]?.moyen !== "ESPECES") setCashTyped(false);
    setState({ ...state, rows, especesText: keepCash ? state.especesText : "" });
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (user === undefined) return;
    if (state.rows.some((row) => !accepted.includes(row.moyen))) {
      setError(t("erreurs.moyen"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const sale = await recordSale(getDb(), {
        userId: user.id,
        deviceId: user.deviceId,
        deviceCode: user.deviceCode ?? null,
        customer: customer === null ? null : { id: customer.id, nom: customer.nom },
        lignes: cart.lines,
        remise: view.remise,
        paiements: state.rows.map((row, i) => ({
          moyen: row.moyen,
          montant: view.montants[i] ?? 0,
        })),
        ...(view.especesDonnees !== undefined
          ? { especesDonnees: view.especesDonnees }
          : {}),
      });
      cart.setLines([]);
      cart.setDone(sale);
      cart.bumpVersion();
      router.replace("/vente");
    } catch (caught) {
      setError(errorKey(caught));
      setPending(false);
    }
  }

  const label = pending
    ? t("paiement.enCours")
    : missingAmount
      ? t("paiement.saisirMontant")
      : isAdmin && discountWarning !== null
        ? t("prix.quandMeme")
        : credit
          ? t("paiement.validerCredit")
          : t("paiement.valider");
  const card =
    "flex flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card";

  const monnaieNode = (
    <>
      {view.totals === null ? (
        <FormError message={t("paiement.depasse")} />
      ) : view.totals.monnaieRendue > 0 ? (
        <p
          role="status"
          className="flex items-center justify-between gap-3 rounded-card bg-success-muted p-4 text-success"
        >
          <span className="font-semibold">{t("paiement.monnaieTitre")}</span>
          <span className="text-2xl font-extrabold tabular-nums">
            {formatGNF(view.totals.monnaieRendue)}
          </span>
        </p>
      ) : null}
    </>
  );
  const errorNode = <>{error !== null ? <FormError message={t(error)} /> : null}</>;
  const buttonsNode = (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 bg-gradient-to-t from-background from-70% to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 md:static md:flex-col-reverse md:bg-none md:p-0">
        <Button
          type="button"
          variant="outline"
          className="max-md:hidden md:w-full"
          onClick={() => router.push("/vente")}
        >
          {t("paiement.annuler")}
        </Button>
        <Button
          type="submit"
          size="lg"
          className="max-md:w-full md:w-full disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
          disabled={pending || view.totals === null || missingAmount}
        >
          {label}
        </Button>
      </div>
    </>
  );

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="animate-screen mx-auto flex max-w-[640px] flex-col gap-4 pb-32 md:grid md:max-w-[980px] md:grid-cols-[minmax(230px,330px)_minmax(0,1fr)] md:items-start md:gap-x-6 md:pb-8"
    >
      <header className="flex items-center gap-3 md:col-span-2">
        <button
          type="button"
          onClick={() => router.push("/vente")}
          className="press flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card"
        >
          <ChevronLeft className="size-6" aria-hidden />
          <span className="sr-only">{t("paiement.retour")}</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[22px] font-bold xl:text-[26px] xl:font-extrabold">
          {t("paiement.titre")}
        </h1>
        <ConnectionIndicator />
      </header>

      {/* Tablette et ordinateur : le total, la remise et le bouton à gauche ; le moyen de paiement et les montants à droite. */}
      <div className="flex flex-col gap-4 max-md:contents md:sticky md:top-4">
        <section className="hero-surface rounded-card p-5 shadow-card">
          <div className="relative flex flex-col gap-1">
            <p className="text-sm font-semibold">{t("paiement.total")}</p>
            <p
              data-testid="checkout-total"
              className="text-[40px] font-extrabold leading-tight tabular-nums tracking-[-0.02em] text-white"
            >
              {formatGNF(view.total).replace(/\sGNF$/, "")}{" "}
              <span className="text-lg font-bold text-sidebar-foreground">GNF</span>
            </p>
            <p className="mt-1 border-t border-white/20 pt-2 text-sm">
              {t("paiement.sousTotal", { montant: formatGNF(subtotal) })}
              {view.remise > 0 ? (
                <>
                  {" · "}
                  {t("paiement.remiseLigne", { montant: formatGNF(view.remise) })}
                </>
              ) : null}
            </p>
          </div>
        </section>

        {discountPct > 0 ? (
          <section className={card}>
            <AmountField
              label={
                user.role === "ADMIN"
                  ? t("paiement.remise")
                  : t("paiement.remiseMax", { pct: discountPct })
              }
              value={state.remiseText}
              onChange={(remiseText) => setState({ ...state, remiseText })}
            />
            {discountWarning !== null ? (
              <p role="alert" className="text-sm font-semibold text-destructive">
                {discountWarning}
              </p>
            ) : null}
          </section>
        ) : null}

        {wide ? (
          <>
            {monnaieNode}
            {errorNode}
            {buttonsNode}
          </>
        ) : null}
      </div>
      <div className="flex flex-col gap-4 max-md:contents md:min-w-0">
        <section className="flex flex-col gap-3" aria-labelledby="moyen-titre">
          <h2 id="moyen-titre" className="text-base font-bold">
            {t("paiement.moyenTitre")}
          </h2>
          <MethodCards value={first} methods={accepted} onChange={setMethod} />
        </section>

        {!hasCash && state.rows.length === 1 ? (
          <section className={card}>
            <AmountField
              label={t("paiement.recuSur", { moyen: tm(`moyens.${first}`) })}
              value={state.rows[0]?.texte ?? ""}
              placeholder={String(view.total)}
              onChange={(texte) =>
                setState({
                  ...state,
                  rows: [{ moyen: first, texte: texte === "" ? null : texte }],
                })
              }
            />
          </section>
        ) : null}

        {hasCash ? (
          <section className={card}>
            <AmountField
              big
              label={t("paiement.especesDonnees")}
              value={cashText}
              onChange={setCash}
            />
            <QuickCash exact={view.total} onPick={(amount) => setCash(String(amount))} />
          </section>
        ) : null}

        <SplitRows
          state={state}
          methods={accepted}
          montants={view.montants}
          onChange={setState}
        />

        {wide ? null : monnaieNode}
        <CreditSection
          credit={credit && view.totals !== null}
          resteDu={view.totals?.resteDu ?? 0}
          regle={view.totals?.montantRegle ?? 0}
          customers={customers}
          customerId={customerId}
          needsCustomer={needsCustomer}
          user={user}
          onCustomer={setCustomerId}
        />

        {wide ? null : errorNode}
      </div>
      {wide ? null : buttonsNode}
    </form>
  );
}

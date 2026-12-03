"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { PAYMENT_METHODS } from "@/components/shared/PaymentSheet";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGNF } from "@/lib/format";
import { getDb, type LocalSale } from "@/lib/offline/db";
import type { CartLine } from "../lib/cart";
import { MAX_PAYMENTS, viewCheckout, type CheckoutState } from "../lib/checkout-model";
import { createLocalCustomer } from "../lib/local-customer";
import { recordSale, SaleRefusedError } from "../lib/record-sale";

interface CheckoutSheetProps {
  open: boolean;
  lines: readonly CartLine[];
  user: { id: string; deviceId: string | null };
  /** Seul l'admin saisit une remise : le plafond du vendeur est contrôlé par le serveur (RG-04). */
  /** Plafond de remise en % : 100 pour l'admin, celui de la boutique pour un vendeur, 0 : pas de remise (RG-04). */
  discountPct: number;
  onClose: () => void;
  onDone: (sale: LocalSale) => void;
}

const INITIAL: CheckoutState = {
  remiseText: "",
  rows: [{ moyen: "ESPECES", texte: null }],
  especesText: "",
};

/** « Encaisser » : paiement (partagé si besoin), monnaie, client pour le crédit. */
export function CheckoutSheet(props: CheckoutSheetProps) {
  const t = useTranslations("vente");
  return (
    <FullScreenSheet
      open={props.open}
      title={t("paiement.titre")}
      onClose={props.onClose}
    >
      {props.open ? <CheckoutBody {...props} /> : null}
    </FullScreenSheet>
  );
}

function CheckoutBody({ lines, user, discountPct, onDone }: CheckoutSheetProps) {
  const t = useTranslations("vente");
  const [state, setState] = useState<CheckoutState>(INITIAL);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const customers = useLiveQuery(
    () => getDb().customers.orderBy("nom").toArray(),
    [],
    [],
  );
  const view = viewCheckout(lines, state, discountPct > 0, discountPct);
  const customer = customers.find((c) => c.id === customerId) ?? null;

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const sale = await recordSale(getDb(), {
        userId: user.id,
        deviceId: user.deviceId,
        customer: customer === null ? null : { id: customer.id, nom: customer.nom },
        lignes: lines,
        remise: view.remise,
        paiements: state.rows.map((row, i) => ({
          moyen: row.moyen,
          montant: view.montants[i] ?? 0,
        })),
        ...(view.especesDonnees !== undefined
          ? { especesDonnees: view.especesDonnees }
          : {}),
      });
      onDone(sale);
    } catch (caught) {
      setError(errorKey(caught));
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5">
      <p className="text-center">
        <span className="block text-sm text-muted-foreground">{t("paiement.total")}</span>
        <span className="text-3xl font-bold">{formatGNF(view.total)}</span>
      </p>

      {discountPct > 0 ? (
        <MoneyField
          label={t("paiement.remise")}
          value={state.remiseText}
          onChange={(remiseText) => setState({ ...state, remiseText })}
        />
      ) : null}

      <PaymentRows state={state} view={view.montants} onChange={setState} />

      <MoneyField
        label={t("paiement.especesDonnees")}
        value={state.especesText}
        onChange={(especesText) => setState({ ...state, especesText })}
      />
      {view.totals !== null && view.totals.monnaieRendue > 0 ? (
        <p role="status" className="text-lg font-semibold">
          {t("paiement.monnaie", { montant: formatGNF(view.totals.monnaieRendue) })}
        </p>
      ) : null}

      <SearchSelect
        label={t("paiement.client")}
        placeholder={t("paiement.clientPlaceholder")}
        clearLabel={t("paiement.clientAucun")}
        options={customers.map((c) => ({ id: c.id, label: c.nom }))}
        value={customerId}
        onChange={setCustomerId}
        onCreate={async (nom) => {
          const created = await createLocalCustomer(getDb(), {
            nom,
            userId: user.id,
            deviceId: user.deviceId,
          });
          return { id: created.id, label: created.nom };
        }}
      />
      {view.totals !== null && view.totals.estACredit ? (
        <p role="status" className="text-sm">
          {t("paiement.resteDu", { montant: formatGNF(view.totals.resteDu) })}
          {customer === null ? ` — ${t("paiement.clientCredit")}` : ""}
        </p>
      ) : null}

      {error !== null ? <FormError message={t(error)} /> : null}
      <Button type="submit" className="h-12" disabled={pending || view.totals === null}>
        {pending ? t("paiement.enCours") : t("paiement.valider")}
      </Button>
    </form>
  );
}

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

function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>
        {label}
        <Input
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-1.5 h-11"
        />
      </Label>
    </div>
  );
}

function PaymentRows({
  state,
  view,
  onChange,
}: {
  state: CheckoutState;
  /** Montant réellement retenu pour chaque ligne. */
  view: readonly number[];
  onChange: (state: CheckoutState) => void;
}) {
  const t = useTranslations("vente");
  const tt = useTranslations("paiement");
  const options = PAYMENT_METHODS.map((value) => ({
    value,
    label: tt(`moyens.${value}`),
  }));
  const update = (index: number, patch: Partial<CheckoutState["rows"][number]>) =>
    onChange({
      ...state,
      rows: state.rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    });

  return (
    <div className="flex flex-col gap-4">
      {state.rows.map((row, index) => (
        <div key={index} className="flex flex-col gap-2 rounded-xl border p-3">
          <ChoiceChips
            label={t("paiement.moyen", { n: index + 1 })}
            options={options}
            value={row.moyen}
            onChange={(moyen) => update(index, { moyen })}
          />
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <MoneyField
                label={t("paiement.montant", { n: index + 1 })}
                value={
                  row.texte ?? (view[index] === undefined ? "" : String(view[index]))
                }
                onChange={(texte) => update(index, { texte })}
              />
            </div>
            {index > 0 ? (
              <button
                type="button"
                aria-label={t("paiement.retirer", { n: index + 1 })}
                onClick={() =>
                  onChange({ ...state, rows: state.rows.filter((_, i) => i !== index) })
                }
                className="flex size-11 items-center justify-center rounded-full bg-muted"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
      ))}
      {state.rows.length < MAX_PAYMENTS ? (
        <Button
          type="button"
          variant="outline"
          className="h-11 gap-2"
          onClick={() =>
            onChange({
              ...state,
              rows: [...state.rows, { moyen: "ORANGE_MONEY", texte: "" }],
            })
          }
        >
          <Plus className="size-4" aria-hidden />
          {t("paiement.ajouter")}
        </Button>
      ) : null}
    </div>
  );
}

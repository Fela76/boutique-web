"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatGNF } from "@/lib/format";
import { cleanValue, useFieldMessage, verdictOf } from "@/lib/validation";
import { getDb, type LocalCustomer } from "@/lib/offline/db";
import { cn } from "@/lib/utils";
import { createLocalCustomer } from "../lib/local-customer";

/** Nombre de clients proposés d'un geste ; les autres se cherchent dans la liste. */
const QUICK_CUSTOMERS = 5;

const digits = (text: string): string => text.replace(/\D/g, "");

interface CreditSectionProps {
  /** Une partie de la vente reste à payer : un client est alors obligatoire. */
  credit: boolean;
  resteDu: number;
  regle: number;
  customers: readonly LocalCustomer[];
  customerId: string | null;
  needsCustomer: boolean;
  user: { id: string; deviceId: string | null };
  onCustomer: (id: string | null) => void;
}

/**
 * Le client de la vente : facultatif au comptant, obligatoire à crédit. À crédit, la carte
 * rappelle le reste à crédit, propose « Nouveau client » et les premiers clients d'un geste.
 */
export function CreditSection({
  credit,
  resteDu,
  regle,
  customers,
  customerId,
  needsCustomer,
  user,
  onCustomer,
}: CreditSectionProps) {
  const t = useTranslations("vente.paiement");
  const [creating, setCreating] = useState(false);

  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-card border bg-card p-4",
        credit ? "border-destructive/40" : "border-border",
      )}
    >
      {credit ? (
        <p role="status" className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">{t("creditTitre")}</span>
            <span className="block text-sm text-muted-foreground tabular-nums">
              {t("regle", { montant: formatGNF(regle) })}
            </span>
          </span>
          <span className="text-xl font-extrabold tabular-nums text-destructive">
            {formatGNF(resteDu)}
          </span>
        </p>
      ) : null}
      {credit ? (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="press flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-primary px-4 text-sm font-bold text-primary"
          >
            <Plus className="size-4" aria-hidden />
            {t("nouveauClient")}
          </button>
          {customers.slice(0, QUICK_CUSTOMERS).map((customer) => (
            <button
              key={customer.id}
              type="button"
              aria-pressed={customer.id === customerId}
              onClick={() => onCustomer(customer.id)}
              className={cn(
                "press min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold",
                customer.id === customerId
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-strong bg-card",
              )}
            >
              {customer.nom}
            </button>
          ))}
        </div>
      ) : null}
      <SearchSelect
        label={t("client")}
        placeholder={t("clientPlaceholder")}
        clearLabel={t("clientAucun")}
        options={customers.map((c) => ({ id: c.id, label: c.nom }))}
        value={customerId}
        onChange={onCustomer}
        invalid={needsCustomer}
        onCreate={async (nom) => {
          const created = await createLocalCustomer(getDb(), {
            nom,
            userId: user.id,
            deviceId: user.deviceId,
          });
          return { id: created.id, label: created.nom };
        }}
      />
      {needsCustomer ? (
        <p role="status" className="text-sm font-semibold text-destructive">
          {t("clientCredit")}
        </p>
      ) : null}
      <NewCustomerSheet
        open={creating}
        customers={customers}
        user={user}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          onCustomer(id);
          setCreating(false);
        }}
      />
    </section>
  );
}

function NewCustomerSheet({
  open,
  customers,
  user,
  onClose,
  onCreated,
}: {
  open: boolean;
  customers: readonly LocalCustomer[];
  user: { id: string; deviceId: string | null };
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const t = useTranslations("vente.paiement");
  const fieldText = useFieldMessage();
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const phone = digits(telephone);
  const duplicate =
    phone === ""
      ? null
      : (customers.find((c) => c.telephone !== null && digits(c.telephone) === phone) ??
        null);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    // Cette fenêtre est dans le formulaire de l'encaissement : sans ceci, « Créer le client »
    // validerait aussi la vente (qui s'annulait, panier vidé).
    event.stopPropagation();
    const nameVerdict = verdictOf({ type: "commercial" }, nom);
    const phoneVerdict = verdictOf({ type: "phone", optional: true }, telephone);
    if (nameVerdict !== null || phoneVerdict !== null) {
      setError(fieldText.message(nameVerdict ?? phoneVerdict ?? undefined));
      return;
    }
    if (duplicate !== null) return;
    setSaving(true);
    const created = await createLocalCustomer(getDb(), {
      nom: cleanValue({ type: "commercial" }, nom),
      telephone: cleanValue({ type: "phone" }, telephone) || null,
      userId: user.id,
      deviceId: user.deviceId,
    });
    setSaving(false);
    setNom("");
    setTelephone("");
    setError(null);
    onCreated(created.id);
  }

  return (
    <FullScreenSheet open={open} title={t("nouveauClient")} onClose={onClose}>
      <form
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
        noValidate
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nouveau-client-nom">{t("clientNom")}</Label>
          <Input
            kind="commercialName"
            id="nouveau-client-nom"
            value={nom}
            placeholder={t("clientNomExemple")}
            onChange={(event) => setNom(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nouveau-client-tel">{t("clientTelephone")}</Label>
          <Input
            kind="phone"
            id="nouveau-client-tel"
            value={telephone}
            placeholder={t("clientTelephoneExemple")}
            onChange={(event) => setTelephone(event.target.value)}
          />
        </div>
        {duplicate !== null ? (
          <p
            role="alert"
            className="rounded-field bg-warning-muted p-3 text-sm font-semibold"
          >
            {t("clientDoublon", { nom: duplicate.nom })}
          </p>
        ) : null}
        <FormError message={error} />
        <Button type="submit" size="lg" disabled={saving || duplicate !== null}>
          {t("clientCreer")}
        </Button>
      </form>
    </FullScreenSheet>
  );
}

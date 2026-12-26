"use client";

import { useRouter } from "next/navigation";
import { validationSummary } from "@/lib/validation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { ActionRow } from "@/components/shared/ActionRow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isApiError } from "@/lib/api/errors";
import { formatDate, formatGNF } from "@/lib/format";
import { useKeyboardScanner } from "@/lib/scan/use-keyboard-scanner";
import {
  findProductByBarcode,
  useAbandonInventory,
  useInventory,
  useRemoveCount,
  useSetCount,
  useValidateInventory,
} from "../api/inventory-queries";
import type { InventoryDetail } from "../api/inventory-schemas";
import type { ProductChoice } from "../api/schemas";
import { AddCountCard } from "./AddCountCard";
import { ConfirmSheet } from "./ConfirmSheet";
import { InventoryLineRow } from "./InventoryLineRow";
import { ScanCountSheet } from "./ScanCountSheet";

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="relative min-w-0">
      <p className="text-xs">{label}</p>
      <p className="whitespace-nowrap text-lg font-extrabold text-sidebar-active tabular-nums">
        {value}
      </p>
    </div>
  );
}

/**
 * Session d'inventaire (STK-06) : on ajoute les produits par recherche ou scan, on
 * saisit les quantités comptées, l'application montre chaque écart en unités et en
 * GNF. Valider crée un mouvement « Inventaire » par écart et ajuste le stock ; une
 * session validée ne se modifie plus.
 */
export function InventoryScreen({ id }: { id: string }) {
  const t = useTranslations("stock.inventaires");
  const inventory = useInventory(id);

  if (inventory.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (inventory.isError) {
    const notFound = isApiError(inventory.error) && inventory.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/stock/inventaires" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }
  return <Session inventory={inventory.data} />;
}

function Session({ inventory }: { inventory: InventoryDetail }) {
  const t = useTranslations("stock.inventaires");
  const router = useRouter();
  const setCount = useSetCount(inventory.id);
  const removeCount = useRemoveCount(inventory.id);
  const validate = useValidateInventory(inventory.id);
  const abandon = useAbandonInventory(inventory.id);
  const [pending, setPending] = useState<ProductChoice | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [confirm, setConfirm] = useState<"validate" | "abandon" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = inventory.statut === "EN_COURS";
  const empty = inventory.lignes.length === 0;

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "INVENTORY_CLOSED") return t("erreurs.termine");
      if (failure.code === "DECIMAL_NOT_ALLOWED") return t("erreurs.entier");
    }
    return validationSummary(failure) ?? t("erreurs.generale");
  }

  function save(productId: string, quantity: number): void {
    setError(null);
    setCount.mutate(
      { productId, quantiteComptee: quantity },
      {
        onSuccess: () => setPending(null),
        onError: (failure) => setError(messageFor(failure)),
      },
    );
  }

  /** Un code lu (lecteur USB ou caméra) : le produit est prêt à compter. */
  function onFound(product: ProductChoice): void {
    setScanOpen(false);
    setError(null);
    setPending(product);
  }

  useKeyboardScanner(
    (code) => {
      void findProductByBarcode(code)
        .then((product) => {
          if (product === null) setError(t("scan.introuvable", { code }));
          else onFound(product);
        })
        .catch(() => setError(t("scan.erreur")));
    },
    open && !scanOpen && confirm === null,
  );

  return (
    <>
      <ScreenHeader
        title={inventory.numero || t("sansNumero")}
        subtitle={`${formatDate(inventory.createdAt)} · ${inventory.creePar}`}
        backHref="/stock/inventaires"
      />
      <div className="flex flex-col gap-4">
        <Card className="hero-surface flex justify-between gap-3 border-0 bg-transparent p-4">
          <Figure label={t("compte")} value={String(inventory.produits)} />
          <Figure label={t("ecarts")} value={String(inventory.nbEcarts)} />
          <Figure label={t("valeur")} value={formatGNF(inventory.totalEcart)} />
        </Card>

        {inventory.note !== null ? (
          <p className="text-sm text-muted-foreground">{inventory.note}</p>
        ) : null}

        {open ? (
          <AddCountCard
            product={pending}
            onProductChange={setPending}
            onScan={() => setScanOpen(true)}
            onAdd={(product, quantity) => save(product.id, quantity)}
            pending={setCount.isPending}
          />
        ) : null}

        <FormError message={error} />

        {empty ? (
          <p className="py-4 text-center text-muted-foreground">
            {open ? t("vide") : t("videTermine")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {inventory.lignes.map((line) => (
              <InventoryLineRow
                // Recréée quand le serveur renvoie un autre chiffre : la saisie reprend la valeur enregistrée.
                key={`${line.productId}-${line.quantiteComptee}`}
                line={line}
                editable={open}
                onCount={save}
                onRemove={(productId) => {
                  setError(null);
                  removeCount.mutate(productId, {
                    onError: (failure) => setError(messageFor(failure)),
                  });
                }}
              />
            ))}
          </ul>
        )}

        {open ? (
          <ActionRow>
            <Button
              type="button"
              disabled={empty}
              onClick={() => {
                setError(null);
                setConfirm("validate");
              }}
            >
              {t("valider")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setError(null);
                setConfirm("abandon");
              }}
            >
              {t("abandonner")}
            </Button>
          </ActionRow>
        ) : inventory.statut === "VALIDE" ? (
          <p
            role="status"
            className="rounded-card bg-success-muted p-3 text-sm font-semibold text-success"
          >
            {t("valide")}
          </p>
        ) : (
          <p role="status" className="rounded-card bg-muted p-3 text-sm font-semibold">
            {t("abandonne")}
          </p>
        )}
      </div>

      <ScanCountSheet
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onFound={onFound}
      />
      <ConfirmSheet
        open={confirm === "validate"}
        title={t("confirmation.validerTitre")}
        message={t("confirmation.validerMessage", {
          ecarts: inventory.nbEcarts,
          valeur: formatGNF(inventory.totalEcart),
        })}
        confirmLabel={t("confirmation.validerBouton")}
        pending={validate.isPending}
        error={error}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          validate.mutate(undefined, {
            onSuccess: () => setConfirm(null),
            onError: (failure) => setError(messageFor(failure)),
          })
        }
      />
      <ConfirmSheet
        open={confirm === "abandon"}
        title={t("confirmation.abandonnerTitre")}
        message={t("confirmation.abandonnerMessage")}
        confirmLabel={t("confirmation.abandonnerBouton")}
        destructive
        pending={abandon.isPending}
        error={error}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          abandon.mutate(undefined, {
            onSuccess: () => {
              setConfirm(null);
              router.push("/stock/inventaires");
            },
            onError: (failure) => setError(messageFor(failure)),
          })
        }
      />
    </>
  );
}

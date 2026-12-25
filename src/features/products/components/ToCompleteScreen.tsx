"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { FormSection } from "@/components/shared/FormSection";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keys } from "@/lib/api/query-keys";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatQuantity } from "@/lib/format";
import {
  useDefaultThreshold,
  useMarkSeen,
  useToComplete,
  useUpdateDefaultThreshold,
  type ToCompleteReason,
} from "@/lib/quick-add/queries";
import type { ToCompleteItem } from "@/lib/quick-add/schemas";
import { productEditHref } from "@/lib/routes";
import { useUpdateProduct } from "../api/queries";
import { parseAmount, parseQuantity } from "../lib/amounts";
import { pluralize } from "../lib/stock-display";

const ALL = "TOUS";
const REASONS: readonly ToCompleteReason[] = [
  "SANS_PRIX_ACHAT",
  "SANS_SEUIL",
  "AJOUT_PAR_VENDEUR",
  "ARRIVAGE_A_VERIFIER",
];

/**
 * « À compléter » (patron) : les produits ajoutés vite, qu'il reste à finir : le prix d'achat, le seuil,
 * ou simplement à vérifier quand c'est un vendeur qui les a ajoutés. Chaque produit se complète sur place.
 */
export function ToCompleteScreen() {
  const t = useTranslations("produits.aCompleter");
  const [filter, setFilter] = useState<string>(ALL);
  const list = useToComplete(filter === ALL ? undefined : (filter as ToCompleteReason));
  const items = list.data?.items ?? [];
  return (
    <>
      <ScreenHeader title={t("titre")} backHref="/produits" subtitle={t("aide")} />
      <div className="flex flex-col gap-3.5">
        <DefaultThresholdCard />
        <ChoiceChips
          label={t("filtre")}
          scroll
          options={[
            { value: ALL, label: t("tous") },
            ...REASONS.map((reason) => ({
              value: reason,
              label: t(`raisons.${reason}`),
            })),
          ]}
          value={filter}
          onChange={setFilter}
        />
        {list.isPending ? (
          <div
            role="status"
            aria-label={t("chargement")}
            className="h-32 animate-pulse rounded-card bg-muted"
          />
        ) : list.isError ? (
          <p role="alert" className="text-destructive">
            {t("erreur")}
          </p>
        ) : items.length === 0 ? (
          <p className="rounded-card border border-border bg-card p-4 text-muted-foreground shadow-card">
            {t("rien")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.id}>
                <ToCompleteRow item={item} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/** Le seuil proposé aux produits ajoutés sans seuil : un seul réglage, ici, à côté de la liste. */
function DefaultThresholdCard() {
  const t = useTranslations("produits.aCompleter.seuil");
  const user = useCurrentUser().data;
  const current = useDefaultThreshold();
  const update = useUpdateDefaultThreshold();
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!can(user, "boutique.write") || current.data === undefined) return null;
  const shown = typed ?? String(current.data).replace(".", ",");

  async function save(): Promise<void> {
    const value = parseQuantity(shown);
    if (value === null) return setError(t("erreur"));
    setError(null);
    try {
      await update.mutateAsync(value);
      setTyped(null);
    } catch {
      setError(t("echec"));
    }
  }

  return (
    <FormSection title={t("titre")} hint={t("aide")}>
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor="seuil-defaut">{t("label")}</Label>
          <Input
            id="seuil-defaut"
            inputMode="decimal"
            value={shown}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={typed === null || update.isPending}
          onClick={() => void save()}
        >
          {t("enregistrer")}
        </Button>
      </div>
      <FormError message={error} />
    </FormSection>
  );
}

function ToCompleteRow({ item }: { item: ToCompleteItem }) {
  const t = useTranslations("produits.aCompleter");
  const queryClient = useQueryClient();
  const seen = useMarkSeen();
  const update = useUpdateProduct();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [threshold, setThreshold] = useState(
    item.seuilAlerte > 0 ? String(item.seuilAlerte).replace(".", ",") : "",
  );
  const [error, setError] = useState<string | null>(null);
  const missingPrice = item.raisons.includes("SANS_PRIX_ACHAT");

  async function save(): Promise<void> {
    const cost = price.trim() === "" ? null : parseAmount(price);
    const limit = threshold.trim() === "" ? null : parseQuantity(threshold);
    if (
      (price.trim() !== "" && cost === null) ||
      (threshold.trim() !== "" && limit === null)
    )
      return setError(t("erreurChiffres"));
    setError(null);
    try {
      await update.mutateAsync({
        id: item.id,
        payload: {
          ...(cost === null ? {} : { prixAchat: cost }),
          ...(limit === null ? {} : { seuilAlerte: limit }),
        },
      });
      await queryClient.invalidateQueries({ queryKey: keys.quickAdd.all });
      setOpen(false);
    } catch {
      setError(t("echec"));
    }
  }

  return (
    <article className="flex flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card">
      <div className="flex items-center gap-3">
        <CategoryTile
          categoryId={null}
          categoryName={null}
          imageUrl={item.imageUrl}
          className="size-12 shrink-0 rounded-field"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{item.nom}</h3>
          <p className="text-sm text-muted-foreground">
            {t("stock", {
              quantite: formatQuantity(item.stock),
              unite: pluralize(item.unite, item.stock),
            })}
            {item.ajoutePar === null
              ? ""
              : ` · ${t("ajoutePar", { nom: item.ajoutePar })}`}
          </p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {item.raisons.map((reason) => (
          <li
            key={reason}
            className="rounded-full bg-warning-muted px-2.5 py-1 text-xs font-semibold text-warning"
          >
            {t(`raisons.${reason}`)}
          </li>
        ))}
      </ul>
      {open ? (
        <div className="flex flex-col gap-3">
          {missingPrice ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`achat-${item.id}`}>{t("prixAchat")}</Label>
              <Input
                id={`achat-${item.id}`}
                inputMode="numeric"
                placeholder={t("montantPlaceholder")}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`seuil-${item.id}`}>{t("avertir")}</Label>
            <Input
              id={`seuil-${item.id}`}
              inputMode="decimal"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
            />
          </div>
          <FormError message={error} />
          <div className="flex gap-2">
            <Button
              type="button"
              className="flex-1"
              disabled={update.isPending}
              onClick={() => void save()}
            >
              {t("enregistrer")}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("annuler")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="md" onClick={() => setOpen(true)}>
            {t("completer")}
          </Button>
          <Button
            type="button"
            size="md"
            variant="outline"
            disabled={seen.isPending}
            onClick={() => seen.mutate(item.id)}
          >
            {t("cestBon")}
          </Button>
          <Link
            href={productEditHref(item.id)}
            className="press inline-flex min-h-11 items-center px-3 text-sm font-semibold text-primary"
          >
            {t("fiche")}
          </Link>
        </div>
      )}
    </article>
  );
}

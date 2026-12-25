"use client";

import { productEditHref } from "@/lib/routes";
import { ChevronRight, Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { packagingTariffLine, ProductTariffs } from "./ProductTariffs";
import { useState } from "react";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatDate, formatGNF, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isApiError } from "@/lib/api/errors";
import type { Packaging, Product, StockState } from "../api/schemas";
import { usePackagings, useProduct } from "../api/queries";
import { describeStockInPackagings, pluralize } from "../lib/stock-display";
import { AddStockSheet } from "./AddStockSheet";
import { CorrectionSheet } from "./CorrectionSheet";
import { ProductCodeActions } from "./ProductCodeActions";
import { STOCK_TONES } from "./ProductRow";

/** Boutons de la fiche (même gabarit que `Button`) : deux par ligne. */
const ACTION =
  "press inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-base font-bold";

const BAR_TONES: Record<StockState, string> = {
  NORMAL: "bg-success",
  FAIBLE: "bg-warning",
  EPUISE: "bg-destructive",
  NEGATIF: "bg-destructive",
};

/** Fiche produit : prix, conditionnements, coûts (admin), stock, péremption, code-barres. */
export function ProductDetailScreen({
  id,
  openStock = false,
}: {
  id: string;
  /** Arrive depuis « Ajouter un produit » : la fenêtre « Ajouter du stock » s'ouvre tout de suite. */
  openStock?: boolean;
}) {
  const t = useTranslations("produits.fiche");
  const tCorrection = useTranslations("produits.correction");
  const { data: user } = useCurrentUser();
  const product = useProduct(id);
  const packagings = usePackagings(id);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrected, setCorrected] = useState<string | null>(null);
  const [stockOpen, setStockOpen] = useState(openStock);
  const tAjout = useTranslations("produits.ajouterStock");

  if (product.isPending) {
    return (
      <div
        role="status"
        aria-label={t("chargement")}
        className="h-48 animate-pulse rounded-card bg-muted"
      />
    );
  }
  if (product.isError) {
    const notFound = isApiError(product.error) && product.error.status === 404;
    return (
      <>
        <ScreenHeader title={t("titre")} backHref="/produits" />
        <p role="alert" className="text-destructive">
          {notFound ? t("introuvable") : t("erreur")}
        </p>
      </>
    );
  }

  const data = product.data;
  const list = packagings.data ?? [];
  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/produits"
        action={
          can(user, "products.write") ? (
            <Link
              href={productEditHref(data.id)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Pencil className="size-5" aria-hidden />
              <span className="sr-only">{t("modifier")}</span>
            </Link>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-start md:gap-6">
        <PriceCard product={data} packagings={list} />
        <div className="flex flex-col gap-4">
          {corrected !== null ? (
            <p
              role="status"
              className="rounded-card bg-success-muted p-3 text-sm font-semibold text-success"
            >
              {corrected}
            </p>
          ) : null}
          <StockCard
            product={data}
            packagings={list}
            showMovements={can(user, "stock.read")}
          />
          <div className="grid grid-cols-2 gap-2.5">
            {can(user, "stock.quick-add") ? (
              <Button
                type="button"
                className="col-span-2"
                onClick={() => setStockOpen(true)}
              >
                {t("ajouterStock")}
              </Button>
            ) : null}
            {can(user, "stock.adjust") ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCorrectionOpen(true)}
              >
                {t("corriger")}
              </Button>
            ) : null}
            {can(user, "stock.adjust") ? (
              <Link
                href="/stock/sortie"
                className={cn(ACTION, "border border-border-strong bg-card")}
              >
                {t("sortie")}
              </Link>
            ) : null}
            {can(user, "products.write") ? (
              <ProductCodeActions product={data} packagings={list} />
            ) : null}
            <Link
              href={`/vente?ajouter=${data.id}`}
              className={cn(ACTION, "col-span-2 bg-primary text-primary-foreground")}
            >
              {t("auPanier")}
            </Link>
          </div>
          <DeleteRecord
            kind="product"
            id={data.id}
            name={data.nom}
            backHref="/produits"
          />
        </div>
      </div>
      <AddStockSheet
        product={data}
        packagings={list}
        open={stockOpen}
        onClose={() => setStockOpen(false)}
        onAdded={(result) => {
          setStockOpen(false);
          setCorrected(
            result.enAttente === true ? tAjout("enAttente") : tAjout("ajoute"),
          );
        }}
      />
      <CorrectionSheet
        product={data}
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        onCorrected={(result) => {
          setCorrectionOpen(false);
          setCorrected(
            result.mouvement === null
              ? tCorrection("aucunEcart")
              : tCorrection("corrige"),
          );
        }}
      />
    </>
  );
}

function PriceCard({
  product,
  packagings,
}: {
  product: Product;
  packagings: readonly Packaging[];
}) {
  const t = useTranslations("produits.fiche");
  const unit = product.unite.nom;
  const cost =
    product.coutRevient !== undefined && product.coutRevient > 0
      ? product.coutRevient
      : product.prixAchat;
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-center gap-4">
        <CategoryTile
          categoryId={product.categorie?.id ?? null}
          categoryName={product.categorie?.nom ?? null}
          imageUrl={product.imageUrl ?? null}
          className="size-16 rounded-card"
          iconClassName="size-7"
        />
        <div className="min-w-0">
          <h2 className="text-xl font-bold leading-tight">{product.nom}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {product.categorie?.nom ?? t("sansCategorie")} ·{" "}
            {t("venduEn", { unite: unit })}
          </p>
          {!product.actif ? (
            <StatusBadge tone="neutral">{t("desactive")}</StatusBadge>
          ) : null}
        </div>
      </div>

      <ProductTariffs prices={product} unit={unit} />

      {packagings.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {t("conditionnements")}
          </h3>
          {packagings.map((packaging) => (
            <div
              key={packaging.id}
              className="flex items-center gap-3 rounded-field bg-muted px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {packaging.nom} ({formatQuantity(packaging.quantiteBase)})
                </p>
                <p className="text-xs text-muted-foreground">
                  {packagingTariffLine(packaging, t)}
                </p>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {cost !== undefined ? (
        <dl className="flex flex-col gap-1.5 text-sm">
          {product.prixAchat !== undefined ? (
            <Line label={t("prixAchat")} value={formatGNF(product.prixAchat)} />
          ) : null}
          {product.coutRevient !== undefined ? (
            <Line label={t("coutRevient")} value={formatGNF(product.coutRevient)} />
          ) : null}
        </dl>
      ) : null}
    </Card>
  );
}

function Line({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold tabular-nums", className)}>{value}</dd>
    </div>
  );
}

function StockCard({
  product,
  packagings,
  showMovements,
}: {
  product: Product;
  packagings: readonly Packaging[];
  showMovements: boolean;
}) {
  const t = useTranslations("produits.fiche");
  const tEtat = useTranslations("produits.etat");
  const equivalent = describeStockInPackagings(
    product.stock,
    product.unite.nom,
    packagings,
  );
  const fill = Math.max(
    4,
    Math.min(100, (product.stock / Math.max(1, product.seuilAlerte * 3)) * 100),
  );

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm text-muted-foreground">{t("stock")}</h3>
        <StatusBadge tone={STOCK_TONES[product.etatStock]}>
          {tEtat(product.etatStock)}
        </StatusBadge>
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-3xl font-extrabold tabular-nums">
          {formatQuantity(product.stock)} {pluralize(product.unite.nom, product.stock)}
        </span>
        {equivalent !== null ? (
          <span className="text-sm text-muted-foreground">
            {t("equivaut", { detail: equivalent })}
          </span>
        ) : null}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={cn("h-full rounded-full", BAR_TONES[product.etatStock])}
          style={{ width: `${fill}%` }}
        />
      </div>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{t("seuil", { seuil: formatQuantity(product.seuilAlerte) })}</span>
        {product.datePeremption !== null ? (
          <span className="font-semibold text-foreground">
            {t("peremption", { date: formatDate(product.datePeremption) })}
          </span>
        ) : null}
      </div>
      {product.codeBarres !== null ? (
        <p className="border-t border-border pt-3 text-sm">
          <span className="text-muted-foreground">{t("codeBarres")} : </span>
          <span className="font-mono">{product.codeBarres}</span>
          {product.codeInterne ? (
            <span className="ml-2 text-xs text-muted-foreground">
              ({t("codeInterne")})
            </span>
          ) : null}
        </p>
      ) : null}
      {showMovements ? (
        <Link
          href={`/stock/mouvements?produit=${product.id}`}
          className="flex min-h-11 items-center justify-between border-t border-border pt-3 text-sm font-semibold"
        >
          {t("voirMouvements")}
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}
    </Card>
  );
}

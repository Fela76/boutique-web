"use client";

import { Check, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF } from "@/lib/format";
import type { CatalogEntry } from "@/lib/offline/catalog-index";
import {
  getDb,
  type LocalPackaging,
  type LocalSale,
  type LocalUnit,
} from "@/lib/offline/db";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import { can } from "@/lib/auth/permissions";
import { useCatalog } from "../api/useCatalog";
import { CreateProductSheet, type ProductSeed } from "./CreateProductSheet";
import {
  addToCart,
  cartSubtotal,
  newCartLine,
  removeLine,
  cartBlock,
  setPrice,
  setCartTarif,
  setLineTarif,
  setQuantity,
} from "../lib/cart";
import { useCart } from "../lib/cart-context";
import { CartList } from "./CartList";
import { PriceSheet } from "./PriceSheet";
import { TarifToggle } from "./TarifToggle";
import { ProductPicker } from "./ProductPicker";
import { QuickAdd } from "./QuickAdd";
import { ReceiptView } from "./ReceiptView";

/** Largeur de la colonne du panier, fixe à droite dès la tablette (seul le calcul change). */
const CART_WIDTH = "[--cart-w:clamp(280px,calc((100vw-var(--side-w,92px))*0.34),380px)]";

/** Écran « Vendre » : chercher ou scanner, remplir le panier, encaisser. Tout marche sans réseau. */
export function SellScreen() {
  const t = useTranslations("vente");
  const user = useCurrentUser().data;
  const router = useRouter();
  const wide = useMediaQuery("(min-width: 768px)");
  const { lines, setLines, tarif, setTarif, done, setDone, version, bumpVersion } =
    useCart();
  const [editing, setEditing] = useState<string | null>(null);
  const closePrice = useCallback(() => setEditing(null), []);
  const isAdmin = user?.role === "ADMIN";
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState<ProductSeed | null>(null);
  const [units, setUnits] = useState<LocalUnit[]>([]);
  const index = useCatalog(version);

  // Dès qu'il y a un article, « Encaisser » est préparé : l'écran s'ouvre sans attendre.
  const hasLines = lines.length > 0;
  useEffect(() => {
    if (hasLines) router.prefetch("/vente/encaisser");
  }, [hasLines, router]);

  const inCart = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of lines) {
      map.set(line.productId, (map.get(line.productId) ?? 0) + line.quantiteSaisie);
    }
    return map;
  }, [lines]);

  function choose(entry: CatalogEntry, packaging: LocalPackaging | null) {
    const unit = index?.unit(entry.product.unitId) ?? null;
    setLines((current) =>
      addToCart(current, newCartLine(entry.product, unit, packaging, tarif)),
    );
    setSearch("");
  }

  /** Les unités viennent de la copie de l'appareil : la création marche sans réseau. */
  async function openCreate(seed: ProductSeed): Promise<void> {
    setUnits(await getDb().units.toArray());
    setCreating(seed);
  }

  /** Le produit vient d'être créé : il entre dans la copie de l'appareil, puis au panier. */
  async function addCreated(productId: string): Promise<void> {
    setCreating(null);
    const fresh = await loadCatalogIndex();
    const entry = fresh?.findById(productId) ?? null;
    bumpVersion();
    if (entry !== null) {
      const unit = fresh?.unit(entry.product.unitId) ?? null;
      setLines((current) =>
        addToCart(current, newCartLine(entry.product, unit, null, tarif)),
      );
      setSearch("");
    }
  }

  // « Au panier » depuis la fiche produit : /vente?ajouter=<id> ajoute le produit, puis nettoie l'adresse.
  useEffect(() => {
    if (index === null || index === undefined) return;
    const id = new URLSearchParams(window.location.search).get("ajouter");
    if (id === null) return;
    const entry = index.findById(id);
    router.replace("/vente");
    // Hors du rendu : l'ajout met à jour le panier, pas l'effet lui-même.
    if (entry !== null) queueMicrotask(() => choose(entry, null));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, quand le catalogue est prêt
  }, [index]);

  function categoryOf(productId: string): {
    id: string | null;
    nom: string | null;
    imageUrl: string | null;
  } {
    const entry = index?.findById(productId) ?? null;
    const id = entry?.product.categoryId ?? null;
    return {
      id,
      nom: id === null ? null : (index?.category(id)?.nom ?? null),
      imageUrl: entry?.product.imageUrl ?? null,
    };
  }

  if (done !== null) {
    return (
      <SaleDone
        sale={done}
        seller={user?.nom ?? null}
        onNew={() => {
          setDone(null);
          setLines([]);
          bumpVersion();
        }}
      />
    );
  }

  const count = lines.length;
  const total = formatGNF(cartSubtotal(lines));
  const searching = search.trim() !== "";
  const cart = (
    <CartList
      boxed={!wide}
      lines={lines}
      onQuantity={(key, quantity) => setLines((c) => setQuantity(c, key, quantity))}
      onRemove={(key) => setLines((c) => removeLine(c, key))}
      onEditPrice={setEditing}
      onToggleTarif={(key, next) => setLines((c) => setLineTarif(c, key, next))}
      categoryOf={categoryOf}
      packagingsOf={(productId) => index?.findById(productId)?.packagings ?? []}
      onAddPackaging={(productId, packaging) => {
        const entry = index?.findById(productId) ?? null;
        if (entry !== null) choose(entry, packaging);
      }}
    />
  );
  const cartTitle = (
    <div className="flex items-center justify-between gap-3 md:max-xl:gap-1.5">
      <h2 id="panier-titre" className="text-base font-bold">
        {t("panier")}
      </h2>
      <TarifToggle
        value={tarif}
        onChange={(next) => {
          setTarif(next);
          setLines((c) => setCartTarif(c, next));
        }}
      />
      {count > 0 ? (
        <button
          type="button"
          onClick={() => setLines([])}
          className="press min-h-11 shrink-0 px-1 text-sm font-semibold text-destructive"
        >
          {t("vider")}
        </button>
      ) : null}
    </div>
  );
  const payButton = (
    <Button
      className="w-full justify-between gap-3 pr-2 max-md:w-auto max-md:min-w-[150px]"
      disabled={count === 0}
      onClick={() => {
        // Un article sans prix, ou sous son minimum : on ouvre son prix au lieu d'encaisser.
        const blocked = lines.find((l) => cartBlock([l], isAdmin) !== null);
        if (blocked !== undefined) setEditing(blocked.key);
        else router.push("/vente/encaisser");
      }}
    >
      {t("encaisser")}
      <span
        aria-hidden
        className="flex size-9 items-center justify-center rounded-full bg-white/20"
      >
        <ChevronRight className="size-5" />
      </span>
    </Button>
  );

  return (
    <div className={CART_WIDTH}>
      {creating === null ? null : (
        <CreateProductSheet
          seed={creating}
          units={units}
          onClose={() => setCreating(null)}
          onCreated={(productId) => void addCreated(productId)}
        />
      )}
      {(() => {
        const line = lines.find((l) => l.key === editing);
        return line === undefined ? null : (
          <PriceSheet
            key={line.key}
            line={line}
            isAdmin={isAdmin}
            onSave={(price) => setLines((c) => setPrice(c, line.key, price))}
            onClose={closePrice}
          />
        );
      })()}
      <div className="animate-screen flex flex-col gap-4 md:pb-24 md:pr-[calc(var(--cart-w)+16px)]">
        {/* Téléphone : l'en-tête reste en haut. Dès qu'un article est au panier, il laisse la place au total et à « Encaisser ». */}
        <div className="max-md:sticky max-md:top-0 max-md:z-30 max-md:-mx-4 max-md:-mt-4 max-md:bg-background max-md:px-4 max-md:pb-2 max-md:pt-[max(1rem,env(safe-area-inset-top))]">
          {!wide && count > 0 ? (
            <div className="flex min-h-[58px] items-center gap-3 rounded-card border border-border bg-card py-1 pl-4 pr-1 shadow-card">
              <h1 className="sr-only">{t("titre")}</h1>
              <p className="min-w-0 flex-1">
                <span className="block text-xs text-muted-foreground">
                  {t("articles", { n: count })}
                </span>
                <span
                  data-testid="cart-total"
                  className="block whitespace-nowrap text-xl font-extrabold leading-tight tabular-nums tracking-[-0.02em]"
                >
                  {total}
                </span>
              </p>
              {payButton}
            </div>
          ) : (
            <div className="flex min-h-[58px] flex-col justify-center [&>header]:mb-0">
              <ScreenHeader
                title={t("titre")}
                subtitle={user?.nom}
                action={wide ? undefined : <ConnectionIndicator />}
              />
            </div>
          )}
        </div>
        <ProductPicker
          index={index}
          search={search}
          onSearchChange={setSearch}
          onChoose={choose}
          {...(can(user, "products.quick-create")
            ? { onCreate: (seed: ProductSeed) => void openCreate(seed) }
            : {})}
        />
        {!wide ? (
          <section aria-labelledby="panier-titre" className="flex flex-col gap-2.5">
            {cartTitle}
            {cart}
          </section>
        ) : null}
        {index !== null && index !== undefined && !searching ? (
          <QuickAdd index={index} inCart={inCart} onChoose={choose} />
        ) : null}
      </div>

      {wide ? (
        <aside
          aria-labelledby="panier-titre"
          className="fixed bottom-0 right-0 top-16 z-20 flex w-[var(--cart-w)] flex-col border-l border-border bg-card"
        >
          <div className="px-5 pb-2 pt-5">{cartTitle}</div>
          <div className="flex-1 overflow-y-auto px-4 pb-4">{cart}</div>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {t("articles", { n: count })}
              </span>
              <span
                data-testid="cart-total"
                className="text-[26px] font-extrabold tabular-nums tracking-[-0.02em]"
              >
                {total}
              </span>
            </p>
            {payButton}
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function SaleDone({
  sale,
  seller,
  onNew,
}: {
  sale: LocalSale;
  seller: string | null;
  onNew: () => void;
}) {
  const t = useTranslations("vente.fait");
  return (
    // Tablette et ordinateur : le reçu à gauche, la confirmation et « Nouvelle vente » à droite.
    <div className="animate-screen mx-auto flex max-w-[480px] flex-col gap-4 pb-8 md:grid md:max-w-[900px] md:grid-cols-[minmax(320px,420px)_1fr] md:grid-rows-[auto_auto_1fr] md:items-start md:gap-x-10 md:pt-4">
      <div className="flex flex-col items-center gap-2.5 pt-2 text-center md:col-start-2 md:row-start-1 md:pt-0">
        <span className="flex size-[72px] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card">
          <Check className="size-9" aria-hidden />
        </span>
        <h1 className="text-2xl font-bold tracking-[-0.02em]">{t("titre")}</h1>
        <p className="rounded-full bg-warning-muted px-3 py-1.5 text-sm font-semibold text-foreground">
          {t("enAttente")}
        </p>
      </div>
      <div className="md:col-start-1 md:row-span-3 md:row-start-1">
        <ReceiptView sale={sale} seller={seller} numero={sale.numero ?? null} />
      </div>
      <Button size="lg" className="md:col-start-2 md:row-start-2" onClick={onNew}>
        {t("nouvelle")}
      </Button>
    </div>
  );
}

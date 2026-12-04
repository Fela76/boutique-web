"use client";

import { CheckCircle2, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ConnectionIndicator } from "@/components/shared/ConnectionIndicator";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF } from "@/lib/format";
import type { CatalogEntry } from "@/lib/offline/catalog-index";
import type { LocalPackaging, LocalSale } from "@/lib/offline/db";
import { useShopSettings } from "@/lib/offline/use-shop-settings";
import { useCatalog } from "../api/useCatalog";
import {
  addToCart,
  cartSubtotal,
  newCartLine,
  removeLine,
  setQuantity,
  type CartLine,
} from "../lib/cart";
import { CartList } from "./CartList";
import { CheckoutSheet } from "./CheckoutSheet";
import { ProductPicker } from "./ProductPicker";
import { QuickAdd } from "./QuickAdd";
import { ReceiptView } from "./ReceiptView";

/** Largeur de la colonne du panier, fixe à droite dès la tablette (seul le calcul change). */
const CART_WIDTH =
  "[--cart-w:clamp(280px,calc((100vw-92px)*0.34),380px)] xl:[--cart-w:clamp(280px,calc((100vw-236px)*0.34),380px)]";

/** Écran « Vendre » : chercher ou scanner, remplir le panier, encaisser. Tout marche sans réseau. */
export function SellScreen() {
  const t = useTranslations("vente");
  const user = useCurrentUser().data;
  const shop = useShopSettings();
  const wide = useMediaQuery("(min-width: 768px)");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [search, setSearch] = useState("");
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<LocalSale | null>(null);
  // Change après chaque vente : le catalogue (et son stock) est relu.
  const [version, setVersion] = useState(0);
  const index = useCatalog(version);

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
      addToCart(current, newCartLine(entry.product, unit, packaging)),
    );
    setSearch("");
  }

  function categoryOf(productId: string): { id: string | null; nom: string | null } {
    const entry = index?.findById(productId) ?? null;
    const id = entry?.product.categoryId ?? null;
    return { id, nom: id === null ? null : (index?.category(id)?.nom ?? null) };
  }

  if (done !== null) {
    return (
      <SaleDone
        sale={done}
        seller={user?.nom ?? null}
        onNew={() => {
          setDone(null);
          setLines([]);
          setVersion((v) => v + 1);
        }}
      />
    );
  }

  const count = lines.length;
  const total = formatGNF(cartSubtotal(lines));
  const searching = search.trim() !== "";
  const cart = (
    <CartList
      lines={lines}
      onQuantity={(key, quantity) => setLines((c) => setQuantity(c, key, quantity))}
      onRemove={(key) => setLines((c) => removeLine(c, key))}
      categoryOf={categoryOf}
      packagingsOf={(productId) => index?.findById(productId)?.packagings ?? []}
      onAddPackaging={(productId, packaging) => {
        const entry = index?.findById(productId) ?? null;
        if (entry !== null) choose(entry, packaging);
      }}
    />
  );
  const cartTitle = (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id="panier-titre" className="text-lg font-bold">
        {t("panier")}
      </h2>
      {count > 0 ? (
        <button
          type="button"
          onClick={() => setLines([])}
          className="press min-h-11 px-1 text-sm font-semibold text-destructive"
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
      onClick={() => setPaying(true)}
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
      <div className="animate-screen flex flex-col gap-4 pb-44 md:pb-24 md:pr-[calc(var(--cart-w)+16px)]">
        <ScreenHeader
          title={t("titre")}
          subtitle={user?.nom}
          action={<ConnectionIndicator />}
        />
        <ProductPicker
          index={index}
          search={search}
          onSearchChange={setSearch}
          onChoose={choose}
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
          className="fixed inset-y-0 right-0 z-20 flex w-[var(--cart-w)] flex-col border-l border-border bg-card"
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
      ) : (
        <div className="fixed inset-x-4 bottom-[7.5rem] z-10 flex items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-5 pr-1.5 shadow-card">
          <p className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">
              {t("articles", { n: count })}
            </span>
            <span
              data-testid="cart-total"
              className="whitespace-nowrap text-xl font-extrabold tabular-nums tracking-[-0.02em]"
            >
              {total}
            </span>
          </p>
          {payButton}
        </div>
      )}

      {user !== undefined ? (
        <CheckoutSheet
          open={paying}
          lines={lines}
          user={{ id: user.id, deviceId: user.deviceId }}
          discountPct={user.role === "ADMIN" ? 100 : (shop?.plafondRemisePct ?? 0)}
          onClose={() => setPaying(false)}
          onDone={(sale) => {
            setPaying(false);
            setDone(sale);
          }}
        />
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
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <CheckCircle2 className="size-14 text-primary" aria-hidden />
      <h1 className="text-2xl font-bold">{t("titre")}</h1>
      <p className="text-lg">{t("total", { montant: formatGNF(sale.total) })}</p>
      {sale.monnaieRendue > 0 ? (
        <p className="text-xl font-semibold">
          {t("monnaie", { montant: formatGNF(sale.monnaieRendue) })}
        </p>
      ) : null}
      {sale.resteDu > 0 ? (
        <p>{t("resteDu", { montant: formatGNF(sale.resteDu) })}</p>
      ) : null}
      <p className="text-sm text-muted-foreground">{t("enAttente")}</p>
      <div className="w-full max-w-sm text-left">
        <ReceiptView sale={sale} seller={seller} />
      </div>
      <Button className="px-8" onClick={onNew}>
        {t("nouvelle")}
      </Button>
    </div>
  );
}

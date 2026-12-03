"use client";

import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { formatGNF } from "@/lib/format";
import type { CatalogEntry } from "@/lib/offline/catalog-index";
import type { LocalPackaging, LocalSale } from "@/lib/offline/db";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import { useShopSettings } from "@/lib/offline/use-shop-settings";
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
import { ReceiptView } from "./ReceiptView";

/** Écran « Vendre » : chercher ou scanner, remplir le panier, encaisser. Tout marche sans réseau. */
export function SellScreen() {
  const t = useTranslations("vente");
  const user = useCurrentUser().data;
  const shop = useShopSettings();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<LocalSale | null>(null);
  // Change après chaque vente : le catalogue (et son stock) est relu.
  const [version, setVersion] = useState(0);

  async function choose(entry: CatalogEntry, packaging: LocalPackaging | null) {
    const index = await loadCatalogIndex();
    const unit = index?.unit(entry.product.unitId) ?? null;
    setLines((current) =>
      addToCart(current, newCartLine(entry.product, unit, packaging)),
    );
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
  return (
    <div className="flex flex-col gap-5 pb-28">
      <ScreenHeader title={t("titre")} subtitle={t("sousTitre")} />
      <ProductPicker version={version} onChoose={(e, p) => void choose(e, p)} />

      <section aria-labelledby="panier-titre" className="flex flex-col gap-3">
        <h2 id="panier-titre" className="text-lg font-semibold">
          {t("panier")}
        </h2>
        <CartList
          lines={lines}
          onQuantity={(key, quantity) => setLines((c) => setQuantity(c, key, quantity))}
          onRemove={(key) => setLines((c) => removeLine(c, key))}
        />
      </section>

      <div className="fixed inset-x-0 bottom-16 z-10 border-t bg-background p-3 lg:bottom-0 lg:left-64">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <p>
            <span className="block text-xs text-muted-foreground">
              {t("articles", { n: count })}
            </span>
            <span className="text-xl font-bold">
              {t("total")} {formatGNF(cartSubtotal(lines))}
            </span>
          </p>
          <Button
            className="h-12 px-8"
            disabled={count === 0}
            onClick={() => setPaying(true)}
          >
            {t("encaisser")}
          </Button>
        </div>
      </div>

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
      <Button className="h-12 px-8" onClick={onNew}>
        {t("nouvelle")}
      </Button>
    </div>
  );
}

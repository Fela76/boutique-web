import { useTranslations } from "next-intl";
import { formatGNF } from "@/lib/format";

interface TariffPrices {
  prixMin: number | null;
  prixMinGros?: number | null;
}

/** Les prix de la pièce en tableau : Détail et Gros, minimum. */
export function ProductTariffs({ prices, unit }: { prices: TariffPrices; unit: string }) {
  const t = useTranslations("produits.fiche.tarifs");
  const grosMin = prices.prixMinGros ?? null;
  const cell = (value: number | null, sameAsDetail = false) =>
    value === null ? (
      <span className="text-muted-foreground">
        {sameAsDetail ? t("commeLeDetail") : t("aucun")}
      </span>
    ) : (
      <span className="font-bold tabular-nums">{formatGNF(value)}</span>
    );
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-muted-foreground">
        {t("titre", { unite: unit })}
      </h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th scope="col" className="sr-only">
              {t("prix")}
            </th>
            <th scope="col" className="w-1/3 py-1 font-semibold">
              {t("detail")}
            </th>
            <th scope="col" className="w-1/3 py-1 font-semibold">
              {t("gros")}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-border">
            <th
              scope="row"
              className="py-2 pr-2 text-left font-normal text-muted-foreground"
            >
              {t("minimum")}
            </th>
            <td className="py-2">{cell(prices.prixMin)}</td>
            <td className="py-2">{cell(grosMin, true)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** « Détail min. 110 000 · Gros min. 95 000 » : une ligne par conditionnement. */
export function packagingTariffLine(
  prices: TariffPrices,
  t: ReturnType<typeof useTranslations>,
): string {
  const parts = [
    prices.prixMin === null
      ? t("sansMinimumPropre")
      : t("minDetailCourt", { prix: formatGNF(prices.prixMin) }),
  ];
  if ((prices.prixMinGros ?? null) !== null) {
    parts.push(t("minGrosCourt", { prix: formatGNF(prices.prixMinGros ?? 0) }));
  }
  return parts.join(" · ");
}

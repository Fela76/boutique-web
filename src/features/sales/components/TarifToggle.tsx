"use client";

import { useTranslations } from "next-intl";
import type { Tarif } from "@/lib/domain/sale-price";
import { cn } from "@/lib/utils";

const TARIFS: readonly Tarif[] = ["DETAIL", "GROS"];

/**
 * Le tarif du panier : Détail ou Gros. Il s'applique aux articles ajoutés et à ceux dont le tarif
 * n'a pas été choisi un à un. Le prix, lui, reste celui qu'on négocie.
 */
export function TarifToggle({
  value,
  onChange,
}: {
  value: Tarif;
  onChange: (tarif: Tarif) => void;
}) {
  const t = useTranslations("vente.tarif");
  return (
    <div
      role="radiogroup"
      aria-label={t("titre")}
      className="flex rounded-full bg-muted p-0.5"
    >
      {TARIFS.map((tarif) => (
        <button
          key={tarif}
          type="button"
          role="radio"
          aria-checked={value === tarif}
          onClick={() => onChange(tarif)}
          className={cn(
            "press min-h-9 min-w-[4.5rem] rounded-full px-3 text-sm font-bold transition-colors md:max-xl:min-w-14 md:max-xl:px-2.5",
            value === tarif
              ? "bg-primary text-primary-foreground shadow-card"
              : "text-muted-foreground",
          )}
        >
          {t(tarif)}
        </button>
      ))}
    </div>
  );
}

"use client";

import { ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPhone } from "@/lib/format";
import type { Boutique } from "../api/schemas";

/** Carte de la boutique du design : logo (pointillés si absent), nom, adresse · téléphone. */
export function ShopCard({ boutique }: { boutique: Boutique }) {
  const t = useTranslations("reglages");
  const details = [
    boutique.adresse,
    boutique.telephone === null ? null : formatPhone(boutique.telephone),
  ]
    .filter((part): part is string => part !== null && part !== "")
    .join(" · ");
  return (
    <section className="flex items-center gap-3.5 rounded-card border border-border bg-card p-3.5 shadow-card">
      {boutique.logoUrl !== null && boutique.logoUrl !== "" ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo servi par l'API, taille inconnue
        <img
          src={boutique.logoUrl}
          alt=""
          className="size-14 shrink-0 rounded-[14px] object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="flex size-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[14px] border border-dashed border-border-strong text-[11px] text-subtle"
        >
          <ImageIcon className="size-4" />
          {t("logo")}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-base font-bold">{boutique.nom}</h2>
        {details !== "" ? (
          <p className="truncate text-[13px] text-muted-foreground">{details}</p>
        ) : null}
      </div>
    </section>
  );
}

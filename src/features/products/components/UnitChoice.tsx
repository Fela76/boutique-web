"use client";

import { useTranslations } from "next-intl";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormError } from "@/components/shared/FormError";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { inUnitOrder } from "@/lib/domain/unit-order";
import { useCreateUnit, useUnits } from "../api/queries";

/** Les unités montrées en puces avant « Autre » : les plus courantes d'abord. */
const CHIP_COUNT = 4;

/** « Vendu par » : la pièce d'abord, quelques unités courantes en puces, le reste dans « Autre ». */
export function UnitChoice({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (unitId: string) => void;
  error: string | null;
}) {
  const t = useTranslations("produits.ajoutProduit");
  const units = useUnits();
  const createUnit = useCreateUnit();
  const active = (units.data ?? []).filter((unit) => unit.actif);
  // L’ordre du profil de la boutique d’abord (sans ordre : celui de l’API), puis la pièce en tête.
  const sorted = inUnitOrder(active).sort(
    (a, b) => Number(b.code === "PIECE") - Number(a.code === "PIECE"),
  );
  const chips = sorted.slice(0, CHIP_COUNT);
  const chosen = sorted.find((unit) => unit.id === value);
  // Une unité choisie dans « Autre » reste visible comme puce.
  const shown =
    chosen !== undefined && !chips.includes(chosen) ? [...chips, chosen] : chips;

  return (
    <div className="flex flex-col gap-2">
      <ChoiceChips
        label={t("venduPar")}
        options={shown.map((unit) => ({ value: unit.id, label: unit.nom }))}
        value={value === "" ? null : value}
        onChange={onChange}
        invalid={error !== null}
      />
      <p className="text-xs text-muted-foreground">{t("venduParAide")}</p>
      <SearchSelect
        label={t("autreUnite")}
        placeholder={t("autreUnitePlaceholder")}
        options={sorted.map((unit) => ({ id: unit.id, label: unit.nom }))}
        value={chosen === undefined || chips.includes(chosen) ? null : value}
        onChange={(id) => onChange(id ?? value)}
        onCreate={async (nom) => {
          const created = await createUnit.mutateAsync(nom);
          return { id: created.id, label: created.nom };
        }}
        invalid={error !== null}
      />
      <FormError message={error} />
    </div>
  );
}

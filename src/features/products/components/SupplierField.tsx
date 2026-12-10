"use client";

import { useTranslations } from "next-intl";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { useCreateSupplierChoice, useSupplierChoices } from "../api/queries";

/** Le fournisseur habituel : rempli par les achats, corrigeable ici. */
export function SupplierField({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const t = useTranslations("produits.formulaire");
  const suppliers = useSupplierChoices(true);
  const create = useCreateSupplierChoice();

  return (
    <SearchSelect
      label={t("fournisseur")}
      placeholder={t("fournisseurPlaceholder")}
      clearLabel={t("fournisseurRetirer")}
      options={(suppliers.data ?? [])
        .filter((s) => s.actif || s.id === value)
        .map((s) => ({ id: s.id, label: s.nom }))}
      value={value}
      onChange={onChange}
      onCreate={async (nom) => {
        const created = await create.mutateAsync(nom);
        return { id: created.id, label: created.nom };
      }}
    />
  );
}

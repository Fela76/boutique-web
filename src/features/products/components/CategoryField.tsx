"use client";

import { useTranslations } from "next-intl";
import { SearchSelect } from "@/components/shared/SearchSelect";
import { useCategories, useCreateCategory } from "../api/queries";

/** La catégorie du produit, créable sur place. */
export function CategoryField({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const t = useTranslations("produits.formulaire");
  const categories = useCategories();
  const create = useCreateCategory();

  return (
    <SearchSelect
      label={t("categorie")}
      placeholder={t("categoriePlaceholder")}
      clearLabel={t("categorieRetirer")}
      options={(categories.data ?? [])
        .filter((c) => c.actif || c.id === value)
        .map((c) => ({ id: c.id, label: c.nom }))}
      value={value}
      onChange={onChange}
      onCreate={async (nom) => {
        const created = await create.mutateAsync(nom);
        return { id: created.id, label: created.nom };
      }}
    />
  );
}

"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Card } from "@/components/ui/card";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";
import type { Category } from "../api/schemas";
import { useCategories } from "../api/useCategories";
import { CategoryForm } from "./CategoryForm";

/** `"new"` : création ; une catégorie : modification ; `null` : feuille fermée. */
type Editing = Category | "new" | null;

/** Écran Catégories (CAT-01) : liste, création, renommage, désactivation. */
export function CategoriesScreen() {
  const t = useTranslations("categories");
  const { data: user } = useCurrentUser();
  const { data: categories, isPending, isError } = useCategories();
  const [editing, setEditing] = useState<Editing>(null);
  const canWrite = can(user, "categories.write");

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        subtitle={t("sousTitre")}
        backHref="/plus"
        action={
          canWrite ? (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Plus className="size-5" aria-hidden />
              <span className="sr-only">{t("ajouter")}</span>
            </button>
          ) : undefined
        }
      />
      {isPending ? null : isError || categories === undefined ? (
        <p role="alert" className="text-destructive">
          {t("erreurChargement")}
        </p>
      ) : categories.length === 0 ? (
        <Card>
          <p className="text-muted-foreground">{t("aucune")}</p>
        </Card>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-card px-3 shadow-card">
          {categories.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                disabled={!canWrite}
                onClick={() => setEditing(category)}
                className={cn(
                  "press flex min-h-16 w-full items-center gap-3 py-2.5 text-left",
                  !category.actif && "opacity-60",
                )}
              >
                <CategoryTile
                  categoryId={category.id}
                  categoryName={category.nom}
                  className="size-11 rounded-[14px]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{category.nom}</span>
                  <span className="block text-[13px] text-muted-foreground">
                    {t("produits", { count: category.produits })}
                  </span>
                </span>
                <span
                  className={cn(
                    "text-[13px] font-semibold",
                    category.actif ? "text-success" : "text-muted-foreground",
                  )}
                >
                  {category.actif ? t("active") : t("desactivee")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <FullScreenSheet
        open={editing !== null}
        title={editing === "new" || editing === null ? t("nouvelle") : t("modifier")}
        onClose={() => setEditing(null)}
      >
        {/* La clé remet le formulaire à zéro à chaque ouverture. */}
        {editing === null ? null : (
          <CategoryForm
            key={editing === "new" ? "new" : editing.id}
            {...(editing === "new" ? {} : { category: editing })}
            onDone={() => setEditing(null)}
          />
        )}
      </FullScreenSheet>
    </>
  );
}

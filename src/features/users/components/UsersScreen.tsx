"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUsers } from "../api/useUsers";
import type { User } from "../api/schemas";

const initials = (name: string): string => name.trim().slice(0, 2).toUpperCase();

/** Gestion des comptes (CPT-03) : la liste, la recherche, et « + » vers l'ajout. */
export function UsersScreen() {
  const t = useTranslations("utilisateurs");
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const { data, isPending, isError, refetch } = useUsers(1);

  const needle = q.trim().toLowerCase();
  const items = (data?.items ?? [])
    .filter(
      (user) =>
        needle === "" ||
        user.nom.toLowerCase().includes(needle) ||
        user.identifiant.toLowerCase().includes(needle),
    )
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  return (
    <>
      <ScreenHeader
        title={t("titre")}
        backHref="/reglages"
        action={
          <Link
            href="/reglages/utilisateurs/nouveau"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden />
            <span className="sr-only">{t("ajouterTitre")}</span>
          </Link>
        }
      />
      <FilterableList
        items={items}
        total={items.length}
        status={isPending ? "loading" : isError ? "error" : "ready"}
        getKey={(user) => user.id}
        renderItem={(user) => <UserRow user={user} />}
        searchValue={q}
        onSearchChange={(value) => void setQ(value === "" ? null : value)}
        searchPlaceholder={t("rechercher")}
        filterGroups={[]}
        filterValues={{}}
        onFiltersChange={() => undefined}
        sortValue="nom"
        sortOptions={[{ value: "nom", label: t("tri.nom") }]}
        onSortChange={() => undefined}
        onClear={() => void setQ(null)}
        hasMore={false}
        loadingMore={false}
        onLoadMore={() => undefined}
        onRetry={() => void refetch()}
        emptyMessage={t("aucun")}
      />
    </>
  );
}

function UserRow({ user }: { user: User }) {
  const t = useTranslations("utilisateurs");
  return (
    <div
      className={cn("flex min-h-16 items-center gap-3 py-3", !user.actif && "opacity-60")}
    >
      <span
        aria-hidden
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-primary"
      >
        {initials(user.nom)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{user.nom}</span>
        <span className="block truncate text-sm text-muted-foreground">
          {formatPhone(user.identifiant)} ·{" "}
          <span className={user.actif ? "font-semibold text-success" : ""}>
            {user.actif ? t("actif") : t("inactif")}
          </span>
        </span>
      </span>
      <StatusBadge>{t(`roles.${user.role}`)}</StatusBadge>
    </div>
  );
}

"use client";

import { AddButton } from "@/components/shared/AddButton";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { FilterableList } from "@/components/shared/list/FilterableList";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUsers } from "../api/useUsers";
import type { User } from "../api/schemas";
import { UserSheet } from "./UserSheet";

const initials = (name: string): string => name.trim().slice(0, 2).toUpperCase();

/** Gestion des comptes (CPT-03) : la liste, la recherche, et « + » vers l'ajout. */
export function UsersScreen() {
  const t = useTranslations("utilisateurs");
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const { data, isPending, isError, refetch } = useUsers(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = (data?.items ?? []).find((user) => user.id === openId);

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
          <AddButton
            href="/reglages/utilisateurs/nouveau"
            label={t("ajouterTitre")}
            tabletLabel={t("ajouterCourt")}
          />
        }
      />
      <FilterableList
        items={items}
        total={items.length}
        status={isPending ? "loading" : isError ? "error" : "ready"}
        getKey={(user) => user.id}
        renderItem={(user) => <UserRow user={user} onOpen={() => setOpenId(user.id)} />}
        searchValue={q}
        onSearchChange={(value) => void setQ(value === "" ? null : value)}
        searchPlaceholder={t("rechercher")}
        filterGroups={[]}
        filterValues={{}}
        onFiltersChange={() => undefined}
        onClear={() => void setQ(null)}
        hasMore={false}
        loadingMore={false}
        onLoadMore={() => undefined}
        onRetry={() => void refetch()}
        emptyMessage={t("aucun")}
      />
      {opened !== undefined ? (
        <UserSheet key={opened.id} user={opened} onClose={() => setOpenId(null)} />
      ) : null}
    </>
  );
}

function UserRow({ user, onOpen }: { user: User; onOpen: () => void }) {
  const t = useTranslations("utilisateurs");
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "press flex min-h-16 w-full items-center gap-3 py-3 text-left",
        !user.actif && "opacity-60",
      )}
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
    </button>
  );
}

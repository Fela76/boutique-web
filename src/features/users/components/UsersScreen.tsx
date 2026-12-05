"use client";

import { useTranslations } from "next-intl";
import { parseAsInteger, useQueryState } from "nuqs";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Card, CardTitle } from "@/components/ui/card";
import { formatPhone } from "@/lib/format";
import { useUsers } from "../api/useUsers";
import { CreateUserForm } from "./CreateUserForm";

/** Gestion des comptes (CPT-03). La page courante vit dans l'URL (nuqs). */
export function UsersScreen() {
  const t = useTranslations("utilisateurs");
  const [page] = useQueryState("page", parseAsInteger.withDefault(1));
  const { data, isPending } = useUsers(page);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardTitle>{t("ajouter")}</CardTitle>
        <div className="mt-3">
          <CreateUserForm />
        </div>
      </Card>
      <Card>
        <CardTitle>{t("titre")}</CardTitle>
        {isPending ? null : data === undefined || data.items.length === 0 ? (
          <p className="mt-2 text-muted-foreground">{t("aucun")}</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-border">
            {data.items.map((user) => (
              <li key={user.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">{user.nom}</span>
                  <span className="block break-all text-sm text-muted-foreground">
                    {formatPhone(user.identifiant)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1 text-sm">
                  <span className="font-semibold">{t(`roles.${user.role}`)}</span>
                  <StatusBadge tone={user.actif ? "success" : "neutral"}>
                    {user.actif ? t("actif") : t("inactif")}
                  </StatusBadge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

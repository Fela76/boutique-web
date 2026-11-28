"use client";

import { useTranslations } from "next-intl";
import { parseAsInteger, useQueryState } from "nuqs";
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
          <table className="mt-3 w-full text-left">
            <thead className="text-sm text-muted-foreground">
              <tr>
                <th className="py-2">{t("nom")}</th>
                <th>{t("identifiant")}</th>
                <th>{t("role")}</th>
                <th>{t("statut")}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((user) => (
                <tr key={user.id} className="border-t border-border">
                  <td className="py-2">{user.nom}</td>
                  <td>{formatPhone(user.identifiant)}</td>
                  <td>{t(`roles.${user.role}`)}</td>
                  <td>{user.actif ? t("actif") : t("inactif")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

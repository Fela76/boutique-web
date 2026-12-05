"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ScreenHeader } from "@/components/shared/ScreenHeader";
import { Card } from "@/components/ui/card";
import { CreateUserForm } from "./CreateUserForm";

/** « Ajouter un utilisateur » : le formulaire seul ; au succès, retour à la liste. */
export function NewUserScreen() {
  const t = useTranslations("utilisateurs");
  const router = useRouter();
  return (
    <>
      <ScreenHeader title={t("ajouterTitre")} closeHref="/reglages/utilisateurs" />
      <Card className="p-4">
        <CreateUserForm onCreated={() => router.push("/reglages/utilisateurs")} />
      </Card>
    </>
  );
}

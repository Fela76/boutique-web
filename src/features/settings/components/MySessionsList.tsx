"use client";

import { Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Modal } from "@/components/shared/Modal";
import { FormSection } from "@/components/shared/FormSection";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { useMySessions, useSignOutOthers } from "../api/queries";

/** Mes appareils connectés : le mien est marqué « Cet appareil ». */
export function MySessionsList() {
  const t = useTranslations("reglages.profil.appareils");
  const sessions = useMySessions();
  const signOut = useSignOutOthers();
  const [asking, setAsking] = useState(false);
  const others = (sessions.data ?? []).filter((session) => !session.courant).length;
  return (
    <FormSection title={t("titre")}>
      {sessions.data === undefined || sessions.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("aucun")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {sessions.data.map((session) => (
            <li key={session.id} className="flex min-h-14 items-center gap-3 py-2">
              <Smartphone className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {session.appareil ?? t("navigateur")}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {t("vu", { quand: formatDateTime(session.dernierUsageAt) })}
                </span>
              </span>
              {session.courant ? (
                <StatusBadge tone="success">{t("courant")}</StatusBadge>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {others > 0 ? (
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          onClick={() => setAsking(true)}
        >
          {t("deconnecterAutres", { count: others })}
        </Button>
      ) : null}
      <Modal
        open={asking}
        title={t("deconnecterTitre")}
        onClose={() => setAsking(false)}
        actions={
          <Button
            type="button"
            size="md"
            variant="destructive"
            disabled={signOut.isPending}
            onClick={() =>
              signOut.mutate(undefined, { onSuccess: () => setAsking(false) })
            }
          >
            {t("deconnecterConfirmer")}
          </Button>
        }
      >
        <p>{t("deconnecterTexte")}</p>
        {signOut.isError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {t("deconnecterErreur")}
          </p>
        ) : null}
      </Modal>
    </FormSection>
  );
}

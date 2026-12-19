"use client";

import { UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  currentDeadline,
  signOutDisabled,
  subscribeAccountDisabled,
} from "@/lib/auth/account-disabled";

/**
 * Message d'information quand l'administrateur désactive le compte pendant la session :
 * il reste affiché, compte les secondes, puis la déconnexion a lieu.
 */
export function AccountDisabledBanner() {
  const t = useTranslations("compteDesactive");
  const [deadline, setDeadline] = useState<number | null>(currentDeadline());
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => subscribeAccountDisabled(setDeadline), []);

  useEffect(() => {
    if (deadline === null) return;
    const tick = (): void => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (left === 0) void signOutDisabled();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  if (deadline === null || seconds === null) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-3 top-3 z-[80] mx-auto flex max-w-md items-start gap-3 rounded-card border border-border bg-card p-4 shadow-modal"
    >
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-muted text-warning"
      >
        <UserX className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="font-bold">{t("titre")}</p>
        <p className="text-sm text-muted-foreground">
          {t("texte", { secondes: seconds })}
        </p>
      </div>
    </div>
  );
}

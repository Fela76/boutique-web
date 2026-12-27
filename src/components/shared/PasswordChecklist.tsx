"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Les trois règles d'un nouveau mot de passe, qui passent au vert à mesure qu'on tape. */
export function PasswordChecklist({ next, confirm }: { next: string; confirm: string }) {
  const t = useTranslations("motDePasse");
  const checks = [
    { key: "regleLongueur", ok: next.length >= 8 },
    { key: "regleLettreChiffre", ok: /\p{L}/u.test(next) && /\p{Nd}/u.test(next) },
    { key: "regleIdentiques", ok: next.length > 0 && next === confirm },
  ] as const;
  return (
    <ul className="flex flex-col gap-1.5">
      {checks.map(({ key, ok }) => (
        <li
          key={key}
          className={cn(
            "flex items-center gap-2 text-sm",
            ok ? "font-semibold text-success" : "text-muted-foreground",
          )}
        >
          <Check className="size-4" aria-hidden />
          {t(key)}
        </li>
      ))}
    </ul>
  );
}

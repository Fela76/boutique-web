"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "@/lib/theme/use-theme";
import type { ThemePreference } from "@/lib/theme/theme";
import { cn } from "@/lib/utils";

const CHOICES: readonly ThemePreference[] = ["light", "dark", "system"];

/** Trois choix : clair, sombre, ou celui du système. Le choix reste sur l'appareil. */
export function ThemeChoice() {
  const t = useTranslations("reglages.theme");
  const { preference, setPreference } = useTheme();

  return (
    <div role="group" aria-label={t("groupe")} className="mt-3 grid grid-cols-3 gap-2">
      {CHOICES.map((choice) => (
        <button
          key={choice}
          type="button"
          aria-pressed={preference === choice}
          onClick={() => setPreference(choice)}
          className={cn(
            "min-h-11 rounded-full border px-3 text-sm font-semibold",
            preference === choice
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border-strong bg-card hover:bg-muted",
          )}
        >
          {t(choice)}
        </button>
      ))}
    </div>
  );
}

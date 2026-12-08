"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "@/lib/theme/use-theme";
import { cn } from "@/lib/utils";

/** « Mode sombre » : une ligne avec interrupteur. Le choix reste sur l'appareil. */
export function ThemeSwitchRow() {
  const t = useTranslations("reglages.theme");
  const { resolved, setPreference } = useTheme();
  const dark = resolved === "dark";
  return (
    <div className="flex min-h-[68px] items-center gap-3 rounded-card border border-border bg-card p-3.5 shadow-card">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-muted text-muted-foreground"
      >
        {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{t("titre")}</span>
        <span className="block text-[13px] text-muted-foreground">
          {dark ? t("sombreActif") : t("clairActif")}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={dark}
        aria-label={t("titre")}
        onClick={() => setPreference(dark ? "light" : "dark")}
        className="flex min-h-11 shrink-0 items-center"
      >
        <span
          className={cn(
            "flex h-7 w-12 items-center rounded-full p-0.5 transition-colors",
            dark ? "bg-primary" : "bg-border-strong",
          )}
        >
          <span
            className={cn(
              "size-6 rounded-full bg-background shadow-card transition-transform",
              dark && "translate-x-5",
            )}
          />
        </span>
      </button>
    </div>
  );
}

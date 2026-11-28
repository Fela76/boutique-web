"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme/use-theme";

/** Bouton clair / sombre : bascule vers l'autre thème et garde le choix. */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("theme");
  const { resolved, setPreference } = useTheme();
  const toDark = resolved === "light";

  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      onClick={() => setPreference(toDark ? "dark" : "light")}
    >
      {toDark ? (
        <Moon className="size-5" aria-hidden />
      ) : (
        <Sun className="size-5" aria-hidden />
      )}
      <span className="sr-only">{toDark ? t("passerSombre") : t("passerClair")}</span>
    </Button>
  );
}

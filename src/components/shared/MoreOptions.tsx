"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Les champs qu'on remplit rarement, repliés pour garder le formulaire court. Le
 * contenu reste monté : ce qui y est saisi est conservé quand on le replie.
 */
export function MoreOptions({
  children,
  defaultOpen = false,
  forceOpen = false,
  hint,
  label,
}: {
  children: ReactNode;
  /** Ce qu'on trouve à l'intérieur, dit sous le bouton. */
  hint?: string;
  /** Le texte du bouton ; par défaut « Plus d'options ». */
  label?: string;
  defaultOpen?: boolean;
  /** Une erreur se trouve à l'intérieur : on ne la cache pas. */
  forceOpen?: boolean;
}) {
  const t = useTranslations("commun");
  const [open, setOpen] = useState(defaultOpen);
  const shown = open || forceOpen;

  return (
    <div className="flex flex-col gap-3.5">
      <Button
        type="button"
        variant="outline"
        className="min-h-12 rounded-full"
        aria-expanded={shown}
        onClick={() => setOpen(!shown)}
      >
        {label ?? t("plusOptions")}
        <ChevronDown className={cn("size-4", shown && "rotate-180")} aria-hidden />
      </Button>
      {hint !== undefined && !shown ? (
        <p className="-mt-2 text-center text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <div hidden={!shown}>
        <div className="flex flex-col gap-3.5">{children}</div>
      </div>
    </div>
  );
}

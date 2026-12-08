"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Champ de mot de passe avec un bouton « œil » pour relire la saisie. Il est
 * masqué au départ ; la saisie visible n'est ni corrigée ni mise en majuscule.
 */
export function PasswordInput({
  className,
  icon,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }) {
  const t = useTranslations("motDePasseVisible");
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <span className="relative block w-full">
      {icon !== undefined ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted-foreground"
        >
          {icon}
        </span>
      ) : null}
      <input
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={cn(className, icon !== undefined && "pl-12", "pr-13")}
        {...props}
        type={visible ? "text" : "password"}
      />
      <button
        type="button"
        // Le champ garde le curseur : le clavier du téléphone reste ouvert.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((shown) => !shown)}
        className="absolute inset-y-0 right-1 my-auto flex size-11 items-center justify-center rounded-field text-muted-foreground"
      >
        <Icon className="size-5" aria-hidden />
        <span className="sr-only">{visible ? t("masquer") : t("afficher")}</span>
      </button>
    </span>
  );
}

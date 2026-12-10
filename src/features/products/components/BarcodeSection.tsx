"use client";

import { ScanLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { FormSection } from "@/components/shared/FormSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { FormField } from "./FormField";

/** Le code-barres : saisi, lu par la caméra, ou créé par l'application (PRD-03). */
export function BarcodeSection({
  input,
  error,
  onDetect,
  generate,
}: {
  input: ComponentProps<typeof Input>;
  error: string | null;
  onDetect: (code: string) => void;
  /** Création : case à cocher. Modification : bouton, seulement sans code. */
  generate:
    | {
        mode: "apres";
        checked: boolean;
        disabled: boolean;
        onChange: (v: boolean) => void;
      }
    | { mode: "maintenant"; visible: boolean; pending: boolean; onClick: () => void };
}) {
  const t = useTranslations("produits.formulaire");
  const [scanning, setScanning] = useState(false);

  return (
    <FormSection>
      <FormField
        label={t("codeBarres")}
        id="codeBarres"
        error={error}
        hint={t("codeBarresAide")}
      >
        <Input
          id="codeBarres"
          autoComplete="off"
          placeholder={t("codeBarresPlaceholder")}
          className="font-mono tracking-wider"
          aria-invalid={error !== null}
          {...input}
        />
      </FormField>
      {scanning ? (
        <CameraScanner
          onDetect={(code) => {
            setScanning(false);
            onDetect(code);
          }}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="outline"
          className="min-h-12"
          onClick={() => setScanning((open) => !open)}
        >
          <ScanLine className="size-[18px]" aria-hidden />
          {scanning ? t("scannerFermer") : t("scanner")}
        </Button>
        {generate.mode === "maintenant" ? (
          generate.visible ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-12"
              disabled={generate.pending}
              onClick={generate.onClick}
            >
              {t("genererCode")}
            </Button>
          ) : (
            <span />
          )
        ) : (
          <label
            className={cn(
              "press flex min-h-12 cursor-pointer items-center justify-center rounded-full border border-border-strong bg-card px-3 text-center text-sm font-semibold has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:disabled]:opacity-50",
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={generate.checked}
              disabled={generate.disabled}
              onChange={(event) => generate.onChange(event.target.checked)}
            />
            {t("genererCodeApres")}
          </label>
        )}
      </div>
    </FormSection>
  );
}

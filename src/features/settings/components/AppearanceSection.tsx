"use client";

import { useTranslations } from "next-intl";
import { ChoiceChips } from "@/components/shared/ChoiceChips";
import { FormSection } from "@/components/shared/FormSection";
import type { TextSize } from "@/lib/theme/text-size";
import type { ThemePreference } from "@/lib/theme/theme";
import { useTextSize } from "@/lib/theme/use-text-size";
import { useTheme } from "@/lib/theme/use-theme";
import { SectionFrame } from "./SectionFrame";

/** Apparence (tous) : thème et taille du texte. Le choix s'applique tout de suite, sur cet appareil. */
export function AppearanceSection() {
  const t = useTranslations("reglages");
  const { preference, setPreference } = useTheme();
  const { size, setSize } = useTextSize();
  return (
    <SectionFrame section="apparence" title={t("sections.apparence")}>
      <FormSection hint={t("apparence.immediat")}>
        <ChoiceChips<ThemePreference>
          label={t("apparence.theme.titre")}
          options={[
            { value: "light", label: t("apparence.theme.clair") },
            { value: "dark", label: t("apparence.theme.sombre") },
            { value: "system", label: t("apparence.theme.systeme") },
          ]}
          value={preference}
          onChange={setPreference}
        />
        <ChoiceChips<TextSize>
          label={t("apparence.texte.titre")}
          options={[
            { value: "normal", label: t("apparence.texte.normal") },
            { value: "large", label: t("apparence.texte.grand") },
          ]}
          value={size}
          onChange={setSize}
        />
        <p className="text-sm text-muted-foreground">{t("apparence.texte.aide")}</p>
        <p className="rounded-field bg-muted p-3">{t("apparence.texte.exemple")}</p>
      </FormSection>
    </SectionFrame>
  );
}

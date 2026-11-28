import { useTranslations } from "next-intl";
import { Card, CardTitle } from "@/components/ui/card";

/** Écran prévu mais pas encore construit : indique son étape du plan. */
export function ComingSoon({ etape }: { etape: number }) {
  const t = useTranslations("aVenir");
  return (
    <Card>
      <CardTitle>{t("titre")}</CardTitle>
      <p className="mt-2 text-muted-foreground">{t("texte", { etape })}</p>
    </Card>
  );
}

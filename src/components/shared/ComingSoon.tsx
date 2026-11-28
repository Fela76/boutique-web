import { useTranslations } from "next-intl";
import { Card, CardTitle } from "@/components/ui/card";

/**
 * Écran prévu mais pas encore construit. Avec `etape`, indique son étape du
 * plan ; sans, reste générique (liens de menu dont l'écran n'existe pas encore).
 */
export function ComingSoon({ etape }: { etape?: number }) {
  const t = useTranslations("aVenir");
  return (
    <Card>
      <CardTitle>{t("titre")}</CardTitle>
      <p className="mt-2 text-muted-foreground">
        {etape === undefined ? t("texteGenerique") : t("texte", { etape })}
      </p>
    </Card>
  );
}

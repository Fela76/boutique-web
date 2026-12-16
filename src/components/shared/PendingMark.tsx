import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";

/** « Pas encore envoyé » : fait sur cet appareil, partira au retour d'Internet. */
export function PendingMark() {
  const t = useTranslations("connexionReseau");
  return (
    <span className="mt-0.5 flex w-fit items-center gap-1 text-xs font-medium text-warning">
      <Clock aria-hidden className="size-3.5" />
      {t("pasEncoreEnvoye")}
    </span>
  );
}

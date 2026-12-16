import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** « Hors ligne — chiffres de 14:05 » : dit d'où viennent les chiffres affichés. */
export function OfflineFigures({
  receivedAt,
  className,
}: {
  receivedAt: string | null;
  className?: string;
}) {
  const t = useTranslations("accueil");
  return (
    <p
      role="status"
      className={cn(
        "flex w-fit items-center gap-2 rounded-full bg-warning-muted px-3 py-1.5 text-sm font-semibold text-warning",
        className,
      )}
    >
      <CloudOff className="size-4 shrink-0" aria-hidden />
      {receivedAt === null
        ? t("horsLigneAppareil")
        : t("horsLigneChiffres", { heure: formatTime(receivedAt) })}
    </p>
  );
}

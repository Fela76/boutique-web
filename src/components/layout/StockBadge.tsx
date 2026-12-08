import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Pastille « produits à commander » du menu ; rien quand il n'y a rien à faire. */
export function StockBadge({ count, className }: { count: number; className?: string }) {
  const t = useTranslations("navigation");
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-bold tabular-nums text-background",
        className,
      )}
    >
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{t("aCommander", { count })}</span>
    </span>
  );
}

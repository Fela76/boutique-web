import { useTranslations } from "next-intl";
import type { SessionUser } from "@/lib/auth/session-user";

/** Initiales pour l'avatar : « Fodé Camara » → « FC ». */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word !== "")
    .slice(0, 2)
    .map((word) => word.slice(0, 1).toUpperCase())
    .join("");
}

/** Qui est connecté : avatar, nom et rôle au centre, en tête des réglages. */
export function ProfileHeader({ user }: { user: SessionUser }) {
  const t = useTranslations("utilisateurs.roles");
  return (
    <div className="flex flex-col items-center gap-2 pb-2 text-center">
      <span
        aria-hidden
        className="flex size-20 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground"
      >
        {initials(user.nom)}
      </span>
      <p className="max-w-full break-words text-xl font-bold leading-tight">{user.nom}</p>
      <p className="rounded-full bg-muted px-3 py-0.5 text-xs font-semibold text-muted-foreground">
        {t(user.role)}
      </p>
    </div>
  );
}

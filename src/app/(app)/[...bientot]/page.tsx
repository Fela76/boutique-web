import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { PENDING_HREFS } from "@/config/navigation";

/**
 * Écran du menu pas encore construit : « Bientôt disponible » au lieu d'une
 * erreur 404. Seuls les liens du menu sont acceptés ; toute autre adresse
 * reste une vraie 404. Chaque tâche de la feuille de route crée sa propre
 * page, qui prend alors la place de celle-ci.
 */
export default async function BientotPage({
  params,
}: {
  params: Promise<{ bientot: string[] }>;
}) {
  const { bientot } = await params;
  if (!PENDING_HREFS.includes(`/${bientot.join("/")}`)) {
    notFound();
  }
  return <ComingSoon />;
}

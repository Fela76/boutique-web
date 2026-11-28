"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";

/** Ferme la session côté serveur, puis renvoie vers la connexion. */
export function useLogout(): () => Promise<void> {
  const router = useRouter();
  return async () => {
    await api.postNoContent("/logout").catch(() => undefined);
    router.replace("/connexion");
  };
}

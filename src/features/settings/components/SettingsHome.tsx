"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { SECTIONS } from "../lib/sections";

const WIDE = "(min-width: 768px)";

/**
 * `/reglages` : sur téléphone la liste (déjà dans la coque) suffit ; sur tablette et ordinateur
 * la colonne de droite ne doit pas rester vide, on ouvre la première section.
 */
export function SettingsHome() {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia(WIDE).matches) {
      router.replace(SECTIONS[0]?.href ?? "/reglages/profil");
    }
  }, [router]);
  return null;
}

import type { MetadataRoute } from "next";
import { APP_NAME, APP_SHORT_NAME } from "@/lib/app-info";

/**
 * Manifeste PWA : l'application s'installe sur l'écran d'accueil.
 * Le service worker (`public/sw.js`) la fait démarrer sans réseau.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT_NAME,
    description: "Ventes, stock et clients, même sans Internet.",
    id: "/accueil",
    scope: "/",
    start_url: "/accueil",
    display: "standalone",
    background_color: "#fcfbf8",
    theme_color: "#262a4f",
    lang: "fr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

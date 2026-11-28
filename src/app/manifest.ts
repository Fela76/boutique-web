import type { MetadataRoute } from "next";

/**
 * Manifeste PWA : l'application s'installe sur l'écran d'accueil.
 * Le Service Worker (Serwist), qui la fait démarrer sans réseau, arrive à
 * l'étape 4 du plan.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ma boutique",
    short_name: "Boutique",
    description: "Ventes, stock et clients, même sans Internet.",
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

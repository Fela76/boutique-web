import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./security-headers";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Les pages statiques de `(app)`, lues dans les dossiers au moment du build : le service
 * worker les garde toutes pour le hors ligne. Une nouvelle page s'ajoute donc toute seule.
 */
function staticRoutes(dir: string, base = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isFile()) return entry.name === "page.tsx" && base !== "" ? [base] : [];
    if (entry.name.startsWith("[")) return [];
    return staticRoutes(join(dir, entry.name), `${base}/${entry.name}`);
  });
}

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Image Docker légère. Le serveur Node reste indispensable : le proxy
  // `app/api/[...chemin]` garde les jetons hors du navigateur (ADR-0001).
  output: "standalone",
  // Une erreur de type ne doit jamais atteindre la production.
  typescript: { ignoreBuildErrors: false },
  // `BACKEND_URL` n'est volontairement pas exposée ici : sans préfixe
  // NEXT_PUBLIC_, elle reste côté serveur et n'entre pas dans le bundle.
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.npm_package_version ?? "0.0.0",
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()),
    NEXT_PUBLIC_OFFLINE_ROUTES: staticRoutes(
      join(import.meta.dirname, "src", "app", "(app)"),
    ).join(","),
  },
  turbopack: { root: import.meta.dirname },
  images: { remotePatterns: [] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(process.env.NODE_ENV !== "production"),
      },
      {
        // Le lien de réinitialisation porte un secret : aucune adresse transmise, rien gardé en cache.
        source: "/reinitialiser-mot-de-passe",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      {
        // Le navigateur doit toujours revoir sw.js : c’est lui qui annonce les mises à jour.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default withNextIntl(config);

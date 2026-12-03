import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const config: NextConfig = {
  reactStrictMode: true,
  // Image Docker légère. Le serveur Node reste indispensable : le proxy
  // `app/api/[...chemin]` garde les jetons hors du navigateur (ADR-0001).
  output: "standalone",
  // Une erreur de type ne doit jamais atteindre la production.
  typescript: { ignoreBuildErrors: false },
  // `BACKEND_URL` n'est volontairement pas exposée ici : sans préfixe
  // NEXT_PUBLIC_, elle reste côté serveur et n'entre pas dans le bundle.
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.npm_package_version ?? "0.0.0",
  },
  turbopack: { root: import.meta.dirname },
  images: { remotePatterns: [] },
  async headers() {
    return [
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

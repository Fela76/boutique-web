// @ts-check
import { readdirSync } from "node:fs";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";

/**
 * Une zone par feature : `features/x` ne peut rien importer de `features/`
 * sauf de lui-même. Un motif glob (`features/*`) ne couvre que les dossiers,
 * pas les fichiers qu'ils contiennent : d'où cette liste générée.
 */
const FEATURES = readdirSync("./src/features", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const featureZones = FEATURES.map((feature) => ({
  target: `./src/features/${feature}`,
  from: "./src/features",
  except: [`./${feature}`],
  message:
    "Un feature n'importe jamais depuis un autre feature. Remonter le code partagé dans components/shared/ ou lib/.",
}));

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "coverage/**",
      "next-env.d.ts",
      // Généré par `pnpm api:types` : ne pas le modifier à la main.
      "src/lib/api/generated.ts",
      // Prototype Claude Design et son moteur : référence visuelle, pas du code du projet.
      "docs/design/**",
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: ["**/*.{ts,tsx}"],
    settings: {
      "import/resolver": { typescript: { project: "./tsconfig.json" } },
    },
    rules: {
      // Typage strict : en erreur.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
      // Même seuil que l'API et SmartSMS. Pas de limite par fonction : un
      // composant React est une fonction, et son JSX fausse le compteur.
      "max-lines": ["warn", { max: 400, skipBlankLines: true, skipComments: true }],
      "max-depth": ["warn", 4],
      // Un feature n'importe jamais depuis un autre feature (règle SmartSMS).
      "import/no-restricted-paths": ["error", { zones: featureZones }],
      // Les appels réseau passent par lib/api/client.ts (ou le proxy côté serveur).
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "axios",
              message: "Utiliser lib/api/client.ts.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.spec.{ts,tsx}"],
    rules: { "max-lines": "off" },
  },
);

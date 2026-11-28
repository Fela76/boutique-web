import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    // Règle reprise de SmartSMS : un écran (`.spec.tsx`) tourne avec le DOM,
    // un module de logique (`.spec.ts`) sans — c'est bien plus rapide.
    projects: [
      {
        extends: true,
        test: { name: "dom", environment: "jsdom", include: ["src/**/*.spec.tsx"] },
      },
      {
        extends: true,
        test: { name: "node", environment: "node", include: ["src/**/*.spec.ts"] },
      },
    ],
  },
});

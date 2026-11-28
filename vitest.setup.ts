import "@testing-library/jest-dom/vitest";

// jsdom n'a pas `matchMedia` (présent dans tous les navigateurs) : le thème
// clair / sombre s'en sert. Par défaut, le système est en mode clair ; un test
// peut le remplacer avec `vi.stubGlobal("matchMedia", …)`.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
}

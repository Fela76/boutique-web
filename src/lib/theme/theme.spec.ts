import { describe, expect, it } from "vitest";
import {
  parsePreference,
  resolveTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

describe("parsePreference", () => {
  it("garde un choix valide", () => {
    expect(parsePreference("light")).toBe("light");
    expect(parsePreference("dark")).toBe("dark");
  });

  it("retombe sur le système si rien n'est choisi ou si la valeur est inconnue", () => {
    expect(parsePreference(null)).toBe("system");
    expect(parsePreference("system")).toBe("system");
    expect(parsePreference("violet")).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("suit le système quand aucun choix n'est fait", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("un choix explicite l'emporte sur le système", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("THEME_INIT_SCRIPT", () => {
  function run(stored: string | null, systemDark: boolean): boolean {
    const classes = new Set<string>();
    const fakeDocument = {
      documentElement: {
        classList: {
          toggle: (name: string, force: boolean) => {
            if (force) classes.add(name);
            else classes.delete(name);
          },
        },
      },
    };
    const fakeStorage = { getItem: () => stored };
    const fakeMatchMedia = () => ({ matches: systemDark });
    new Function("document", "localStorage", "matchMedia", THEME_INIT_SCRIPT)(
      fakeDocument,
      fakeStorage,
      fakeMatchMedia,
    );
    return classes.has("dark");
  }

  it("utilise la même clé que l'application", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
  });

  it("pose la classe sombre selon le choix puis le système", () => {
    expect(run("dark", false)).toBe(true);
    expect(run("light", true)).toBe(false);
    expect(run(null, true)).toBe(true);
    expect(run(null, false)).toBe(false);
  });

  it("ne plante pas si le stockage est bloqué", () => {
    const blocked = {
      getItem: () => {
        throw new Error("bloqué");
      },
    };
    expect(() =>
      new Function("document", "localStorage", "matchMedia", THEME_INIT_SCRIPT)(
        {},
        blocked,
        () => ({ matches: false }),
      ),
    ).not.toThrow();
  });
});

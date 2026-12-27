import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { ACCESS_COOKIE } from "@/lib/auth/cookies";
import { proxy } from "./proxy";

function visit(path: string, withSession: boolean) {
  return proxy(
    new NextRequest(`http://localhost:3011${path}`, {
      headers: withSession ? { cookie: `${ACCESS_COOKIE}=x` } : {},
    }),
  );
}
const location = (res: Response): string | null => res.headers.get("location");

describe("proxy.ts — garde de navigation", () => {
  it.each(["/mot-de-passe-oublie", "/reinitialiser-mot-de-passe"])(
    "%s est publique : jamais renvoyée vers /connexion, avec ou sans session",
    (path) => {
      expect(location(visit(path, false))).toBeNull();
      expect(location(visit(path, true))).toBeNull();
    },
  );

  it("une page de l'application sans session mène à /connexion", () => {
    expect(location(visit("/accueil", false))).toContain("/connexion");
  });

  it("la connexion avec session mène à l'accueil", () => {
    expect(location(visit("/connexion", true))).toContain("/accueil");
  });

  it("le fragment du lien n'arrive jamais jusqu'ici et ne change rien", () => {
    expect(location(visit("/reinitialiser-mot-de-passe?x=1", false))).toBeNull();
  });
});

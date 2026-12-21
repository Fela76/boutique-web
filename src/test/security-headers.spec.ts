import { describe, expect, it } from "vitest";
import { securityHeaders } from "../../security-headers";

const value = (key: string, dev = false) =>
  securityHeaders(dev).find((h) => h.key === key)?.value ?? "";

describe("en-têtes de protection", () => {
  it("interdit d'afficher l'application dans une autre page", () => {
    expect(value("X-Frame-Options")).toBe("DENY");
    expect(value("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });

  it("garde la caméra pour le scan, et n'autorise `eval` qu'en développement", () => {
    expect(value("Permissions-Policy")).toContain("camera=(self)");
    expect(value("Content-Security-Policy")).not.toContain("'unsafe-eval'");
    expect(value("Content-Security-Policy", true)).toContain("'unsafe-eval'");
  });
});

import { describe, expect, it } from "vitest";
import { inSentence, plural } from "./plural";

describe("plural", () => {
  it("accorde les mots courants et laisse les abréviations", () => {
    expect(plural("carton")).toBe("cartons");
    expect(plural("seau")).toBe("seaux");
    expect(plural("kg")).toBe("kg");
    expect(plural("colis")).toBe("colis");
  });

  it("met le nom en minuscules pour une phrase", () => {
    expect(inSentence(" Carton ")).toBe("carton");
  });
});

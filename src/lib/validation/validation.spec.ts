import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import fr from "../../../messages/fr.json";
import {
  applyApiFieldErrors,
  apiFieldErrors,
  checkAmount,
  checkBarcode,
  checkBusinessDate,
  checkExpiryDate,
  checkFilterDate,
  checkIdentifiant,
  checkNewPassword,
  checkPercent,
  checkQuantity,
  cleanText,
  field,
  hasValidGs1Checksum,
  isMessageCode,
  MessageCode,
  normalizeIdentifiant,
  parsePhone,
  sanitizeAmountInput,
  sanitizeBarcodeInput,
  sanitizePercentInput,
  sanitizePhoneInput,
  sanitizeQuantityText,
} from ".";

const NOW = new Date("2026-12-26T10:00:00Z");

function codeOf(
  schema: {
    safeParse: (v: unknown) => {
      success: boolean;
      error?: { issues: { message: string }[] };
    };
  },
  value: unknown,
): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error?.issues[0]?.message ?? "?");
}

describe("nettoyage", () => {
  it("retire invisibles, contrôles et espaces en trop", () => {
    expect(cleanText("  Jus\u200B   d'orange\t\n ")).toBe("Jus d'orange");
    expect(cleanText("a\n\n\n\nb", true)).toBe("a\n\nb");
  });
});

describe("téléphone", () => {
  it.each([
    ["622 00 00 01", "+224622000001"],
    ["+224 622 00 00 01", "+224622000001"],
    ["00224622000001", "+224622000001"],
    ["224622000001", "+224622000001"],
    ["+221 77 123 45 67", "+221771234567"],
    ["(622) 00-00-01", "+224622000001"],
  ])("accepte %s", (raw, expected) => {
    expect(parsePhone(raw)?.e164).toBe(expected);
  });
  it.each([
    "12345",
    "522000001",
    "abc",
    "+224 522000001",
    "",
    "6220000011",
    "+0123456789",
  ])("refuse %s", (raw) => {
    expect(parsePhone(raw)).toBeNull();
  });
  it("nettoie le collage", () => {
    expect(sanitizePhoneInput("Tél : +224 622-00-00-01")).toBe("+224 622-00-00-01");
    expect(sanitizePhoneInput("6+22")).toBe("622");
  });
});

describe("montants et nombres", () => {
  it("nettoie un collage de montant", () => {
    expect(sanitizeAmountInput("12 000 GNF")).toBe("12000");
    expect(sanitizeAmountInput("12.000 F")).toBe("12000");
    expect(sanitizeAmountInput("0005")).toBe("5");
    expect(sanitizeAmountInput("9".repeat(20))).toBe("999999999999");
  });
  it("juge les montants", () => {
    expect(checkAmount(0)).toBe(MessageCode.amountMin);
    expect(checkAmount(0, 0)).toBeNull();
    expect(checkAmount(1.5)).toBe(MessageCode.amountInvalid);
    expect(checkAmount(1_000_000_000_001)).toBe(MessageCode.amountMax);
  });
  it("juge les quantités et pourcentages", () => {
    expect(checkQuantity(2.5)).toBeNull();
    expect(checkQuantity(0.0001)).toBe(MessageCode.quantityDecimals);
    expect(checkQuantity(0)).toBe(MessageCode.quantityMin);
    expect(checkQuantity(0, "zero")).toBeNull();
    expect(checkQuantity(1_000_001)).toBe(MessageCode.quantityMax);
    expect(checkPercent(100)).toBeNull();
    expect(checkPercent(100.5)).toBe(MessageCode.percentInvalid);
    expect(checkPercent(1.234)).toBe(MessageCode.percentInvalid);
  });
  it("guide la frappe", () => {
    expect(sanitizeQuantityText("2.5555", true)).toBe("2,555");
    expect(sanitizeQuantityText("2,5", false)).toBe("25");
    expect(sanitizePercentInput("12.345")).toBe("12,34");
    expect(sanitizePercentInput("150")).toBe("15");
  });
});

describe("code-barres", () => {
  it("vérifie la clé GS1", () => {
    expect(hasValidGs1Checksum("6001234567899")).toBe(true);
    expect(checkBarcode("6001234567899")).toBe("ok");
    expect(checkBarcode("6001234567890")).toBe("checksum");
    expect(checkBarcode("CODE-777")).toBe("ok");
    expect(checkBarcode("ab")).toBe("invalid");
    expect(checkBarcode("12 34")).toBe("invalid");
  });
  it("nettoie le collage", () => {
    expect(sanitizeBarcodeInput("600 123 456 7899")).toBe("6001234567899");
  });
});

describe("identifiant et mot de passe", () => {
  it("normalise", () => {
    expect(normalizeIdentifiant("Fatou.Diallo")).toBe("fatou.diallo");
    expect(normalizeIdentifiant("+224 622 00 00 01")).toBe("622000001");
  });
  it("juge", () => {
    expect(checkIdentifiant("fa")).toBe(MessageCode.identifiantInvalid);
    expect(checkIdentifiant("fatou diallo")).toBe(MessageCode.identifiantInvalid);
    expect(checkIdentifiant("fatou_d")).toBeNull();
    expect(checkIdentifiant("+221771234567")).toBeNull();
  });
  it("juge un nouveau mot de passe", () => {
    expect(checkNewPassword("abc123")).toBe(MessageCode.passwordTooShort);
    expect(checkNewPassword("        ")).toBe(MessageCode.passwordOnlySpaces);
    expect(checkNewPassword("abcdefgh")).toBe(MessageCode.passwordWeak);
    expect(checkNewPassword("12345678")).toBe(MessageCode.passwordWeak);
    expect(checkNewPassword("fatou1234", "FATOU1234")).toBe(
      MessageCode.passwordSameAsLogin,
    );
    expect(checkNewPassword("boutik2026")).toBeNull();
  });
});

describe("dates", () => {
  it("juge", () => {
    expect(checkBusinessDate("2026-02-31", NOW)).toBe(MessageCode.dateInvalid);
    expect(checkBusinessDate("2019-12-31", NOW)).toBe(MessageCode.dateTooOld);
    expect(checkBusinessDate("2026-12-27", NOW)).toBeNull();
    expect(checkBusinessDate("2026-12-28", NOW)).toBe(MessageCode.dateFuture);
    expect(checkFilterDate("2026-12-31")).toBeNull();
    expect(checkFilterDate("2101-01-01")).toBe(MessageCode.dateRange);
    expect(checkExpiryDate("2030-01-01", NOW)).toBeNull();
    expect(checkExpiryDate("2040-01-01", NOW)).toBe(MessageCode.dateRange);
  });
});

describe("briques zod", () => {
  it("nom de personne", () => {
    expect(field.personName().parse("  N'Zérékoré  Camara ")).toBe("N'Zérékoré Camara");
    expect(codeOf(field.personName(), "A")).toBe(MessageCode.textTooShort);
    expect(codeOf(field.personName(), "Fatou3")).toBe(MessageCode.nameInvalidChar);
    expect(codeOf(field.personName(), "")).toBe(MessageCode.textRequired);
  });
  it("nom commercial", () => {
    expect(field.commercialName().parse("Lait 1,5 L (UHT)")).toBe("Lait 1,5 L (UHT)");
    expect(codeOf(field.commercialName(), "=SUM(A1)")).toBe(MessageCode.nameFormula);
    expect(codeOf(field.commercialName(), "12345")).toBe(MessageCode.nameNoLetter);
    expect(codeOf(field.commercialName(), "Riz <b>")).toBe(MessageCode.nameInvalidChar);
  });
  it("téléphone, e-mail, RCCM", () => {
    expect(field.phone().parse("622 00 00 01")).toBe("+224622000001");
    expect(field.phone().parse("")).toBe("");
    expect(codeOf(field.phone(false), "")).toBe(MessageCode.textRequired);
    expect(codeOf(field.phone(), "123")).toBe(MessageCode.phoneInvalid);
    expect(field.email().parse(" Fatou@Mail.COM ")).toBe("fatou@mail.com");
    expect(codeOf(field.email(), "pas-un-mail")).toBe(MessageCode.emailInvalid);
    expect(field.legalId().parse("gn.tcc/2020/b/1234")).toBe("GN.TCC/2020/B/1234");
    expect(codeOf(field.legalId(), "ab")).toBe(MessageCode.legalIdInvalid);
  });
  it("montant, quantité, pourcentage", () => {
    expect(field.amount().parse("12000")).toBe(12000);
    expect(codeOf(field.amount(), "")).toBe(MessageCode.textRequired);
    expect(codeOf(field.amount(), "0")).toBe(MessageCode.amountMin);
    expect(field.quantity().parse("2,5")).toBe(2.5);
    expect(codeOf(field.quantity(), "2,5555")).toBe(MessageCode.quantityDecimals);
    expect(field.percent().parse("12,5")).toBe(12.5);
    expect(codeOf(field.percent(), "101")).toBe(MessageCode.percentInvalid);
  });
  it("mots de passe", () => {
    expect(codeOf(field.newPassword(), "court1")).toBe(MessageCode.passwordTooShort);
    expect(field.newPassword().parse(" boutik2026 ")).toBe(" boutik2026 ");
    expect(field.loginPassword().parse("123456")).toBe("123456");
    expect(codeOf(field.loginPassword(), "")).toBe(MessageCode.textRequired);
  });
  it("identifiant, code-barres, dates", () => {
    expect(field.identifiant().parse("Fatou.D")).toBe("fatou.d");
    expect(codeOf(field.identifiant(), "")).toBe(MessageCode.identifiantInvalid);
    expect(codeOf(field.barcode(), "6001234567890")).toBe(MessageCode.barcodeChecksum);
    expect(field.barcode().parse("")).toBe("");
    expect(codeOf(field.dateField("business"), "2019-01-01")).toBe(
      MessageCode.dateTooOld,
    );
    expect(field.dateField("filter", true).parse("")).toBe("");
  });
});

describe("erreurs de l'API", () => {
  const error = new ApiError({
    status: 400,
    message: "Saisie refusée",
    code: "VALIDATION_ERROR",
    details: {
      fields: [
        { field: "telephone", code: "phone.invalid" },
        { field: "nom", code: "name.no-letter" },
        { field: "x", code: "code.inconnu" },
      ],
    },
  });
  it("lit les champs connus", () => {
    expect(apiFieldErrors(error)).toEqual([
      { field: "telephone", code: "phone.invalid" },
      { field: "nom", code: "name.no-letter" },
    ]);
    expect(apiFieldErrors(new Error("x"))).toEqual([]);
  });
  it("les pose sous les bons champs", () => {
    const placed: Record<string, string> = {};
    const found = applyApiFieldErrors(
      error,
      (name, e) => (placed[name] = e.message),
      ["nom", "phone"],
      {
        telephone: "phone",
      },
    );
    expect(found).toBe(true);
    expect(placed).toEqual({ phone: "phone.invalid", nom: "name.no-letter" });
  });
  it("rend false si aucun champ ne correspond", () => {
    expect(applyApiFieldErrors(error, () => undefined, ["autre"])).toBe(false);
  });
});

describe("textes français", () => {
  it("chaque code du catalogue a son texte", () => {
    const codes = fr.saisie.codes as Record<string, Record<string, string>>;
    for (const code of Object.values(MessageCode)) {
      const [group, ...rest] = code.split(".");
      const text = codes[group ?? ""]?.[rest.join(".")];
      expect(text, code).toBeTypeOf("string");
    }
    expect(isMessageCode("phone.invalid")).toBe(true);
    expect(isMessageCode("n'importe quoi")).toBe(false);
  });
});

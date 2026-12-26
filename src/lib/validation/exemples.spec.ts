import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  barcodeCode,
  checkAmount,
  checkBarcode,
  checkBusinessDate,
  checkEmail,
  checkExpiryDate,
  checkFilterDate,
  checkIdentifiant,
  checkLegalId,
  checkNewPassword,
  checkPercent,
  checkQuantity,
  checkText,
  cleanText,
  isOrderedPeriod,
  normalizeIdentifiant,
  parsePhone,
  TEXT_RULES,
  type TextRule,
} from ".";

/**
 * Rejoue `docs/reference/regles-saisie.exemples.json`, le fichier d'exemples COMMUN au web et à
 * l'API (copie identique dans boutique-api, rejouée par son propre test). Même verdict des deux
 * côtés = les règles sont les mêmes.
 */
interface Example {
  rule: string;
  input?: unknown;
  from?: string;
  to?: string;
  min?: number | string;
  identifiant?: string;
  valid: boolean;
  code?: string;
  normalized?: unknown;
}

const file = JSON.parse(
  readFileSync(join(process.cwd(), "docs/reference/regles-saisie.exemples.json"), "utf8"),
) as { now: string; cases: Example[] };
const NOW = new Date(file.now);

interface Verdict {
  code: string | null;
  normalized?: unknown;
}

function text(input: unknown): string {
  return typeof input === "string" ? input : "";
}

function textVerdict(input: unknown, rule: TextRule, multiline = false): Verdict {
  const cleaned = cleanText(text(input), multiline);
  return { code: checkText(cleaned, rule), normalized: cleaned };
}

function verdictOf(example: Example): Verdict {
  const input = example.input;
  switch (example.rule) {
    case "phone": {
      const parsed = parsePhone(cleanText(text(input)));
      return { code: parsed === null ? "phone.invalid" : null, normalized: parsed?.e164 };
    }
    case "identifiant": {
      const normalized = normalizeIdentifiant(cleanText(text(input)));
      return { code: checkIdentifiant(normalized), normalized };
    }
    case "password":
      return { code: checkNewPassword(text(input), example.identifiant) };
    case "amount":
      return { code: checkAmount(Number(input), example.min === 0 ? 0 : 1) };
    case "quantity":
      return {
        code: checkQuantity(Number(input), example.min === "zero" ? "zero" : "positive"),
      };
    case "percent":
      return { code: checkPercent(Number(input)) };
    case "barcode":
      return { code: barcodeCode(checkBarcode(cleanText(text(input)))) };
    case "personName":
      return textVerdict(input, TEXT_RULES.personName);
    case "commercialName":
      return textVerdict(input, TEXT_RULES.commercialName);
    case "shortText":
      return textVerdict(input, TEXT_RULES.shortText);
    case "longText":
      return textVerdict(input, TEXT_RULES.longText, true);
    case "email": {
      const cleaned = cleanText(text(input)).toLowerCase();
      return {
        code: cleaned === "" ? "text.required" : checkEmail(cleaned),
        normalized: cleaned,
      };
    }
    case "legalId": {
      const cleaned = cleanText(text(input)).toUpperCase();
      return { code: checkLegalId(cleaned), normalized: cleaned };
    }
    case "businessDate":
      return { code: checkBusinessDate(text(input), NOW) };
    case "filterDate":
      return { code: checkFilterDate(text(input)) };
    case "expiryDate":
      return { code: checkExpiryDate(text(input), NOW) };
    case "period":
      return {
        code: isOrderedPeriod(text(example.from), text(example.to)) ? null : "date.range",
      };
    default:
      throw new Error(`règle inconnue : ${example.rule}`);
  }
}

describe("exemples communs des règles de saisie", () => {
  it("le fichier est lu", () => {
    expect(file.cases.length).toBeGreaterThan(150);
  });

  it.each(file.cases.map((example, index) => [index, example] as const))(
    "cas %i",
    (_index, example) => {
      const verdict = verdictOf(example);
      const label = JSON.stringify(example.input ?? [example.from, example.to]);
      if (example.valid) {
        expect({ label, code: verdict.code }).toEqual({ label, code: null });
        if (example.normalized !== undefined) {
          expect({ label, normalized: verdict.normalized }).toEqual({
            label,
            normalized: example.normalized,
          });
        }
      } else if (example.rule === "period") {
        expect({ label, code: verdict.code === null }).toEqual({ label, code: false });
      } else {
        expect({ label, code: verdict.code }).toEqual({ label, code: example.code });
      }
    },
  );
});

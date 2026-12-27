/**
 * Briques zod des formulaires. Chaque brique nettoie la saisie puis applique la règle du catalogue ;
 * un refus porte le CODE de message (« phone.invalid »), que l'écran traduit avec `fieldMessage`.
 * Les valeurs sont celles d'un champ texte : les nombres arrivent en texte (« 12 000 »).
 */
import * as z from "zod";
import {
  barcodeCode,
  checkAmount,
  checkBarcode,
  checkCode,
  checkEmail,
  checkIdentifiant,
  checkLegalId,
  checkNewPassword,
  checkPercent,
  checkQuantity,
  checkText,
  normalizeIdentifiant,
  TEXT_RULES,
  type TextRule,
} from "./checks";
import { checkBusinessDate, checkExpiryDate, checkFilterDate } from "./dates";
import { parsePhone } from "./phone";
import { parseAmountInput } from "./input";
import { LIMITS, MessageCode, type MessageCodeValue } from "./rules";
import { cleanText } from "./sanitize";

function refuse(ctx: z.RefinementCtx, code: MessageCodeValue | null): void {
  if (code !== null) {
    ctx.addIssue({ code: "custom", message: code });
  }
}

function textField(rule: TextRule, optional: boolean) {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => cleanText(value, rule.multiline === true))
    .superRefine((value, ctx) => {
      if (value === "" && optional) return;
      refuse(ctx, checkText(value, rule));
    });
}

/** Nom de personne (client, fournisseur, utilisateur) : 2 à 80, lettres. */
export const personName = () => textField(TEXT_RULES.personName, false);
/** Nom commercial (produit, catégorie, boutique) : 2 à 120. */
export const commercialName = (max: number = TEXT_RULES.commercialName.max) =>
  textField({ ...TEXT_RULES.commercialName, max }, false);
export const unitName = () => textField(TEXT_RULES.unitName, false);
export const shortText = (optional = false) => textField(TEXT_RULES.shortText, optional);
export const longText = () => textField(TEXT_RULES.longText, true);
export const reference = () => textField(TEXT_RULES.reference, true);

/** Téléphone : vide permis si `optional` ; sinon forme enregistrée « +224… ». */
export function phone(optional = true) {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => cleanText(value))
    .superRefine((value, ctx) => {
      if (value === "") {
        if (!optional) refuse(ctx, MessageCode.textRequired);
        return;
      }
      if (parsePhone(value) === null) refuse(ctx, MessageCode.phoneInvalid);
    })
    .transform((value) => parsePhone(value)?.e164 ?? value);
}

/** Identifiant de connexion : 3 à 32 caractères `a-z0-9._-`, ou un téléphone. */
export function identifiant() {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => normalizeIdentifiant(cleanText(value)))
    .superRefine((value, ctx) => {
      refuse(ctx, checkIdentifiant(value));
    });
}

/** Nouveau mot de passe (jamais nettoyé ni coupé). */
export function newPassword() {
  return z.string({ error: MessageCode.textType }).superRefine((value, ctx) => {
    refuse(ctx, checkNewPassword(value));
  });
}

/** Mot de passe de connexion : 1 à 128 seulement (un ancien mot de passe doit passer). */
export function loginPassword() {
  return z
    .string({ error: MessageCode.textType })
    .min(LIMITS.loginPassword.min, MessageCode.textRequired)
    .max(LIMITS.loginPassword.max, MessageCode.passwordTooLong);
}

/** Montant en GNF saisi en texte → entier. `min` : 1 (prix) ou 0 (remise, reste). */
export function amount(min: 0 | 1 = 1) {
  return z
    .string({ error: MessageCode.textType })
    .superRefine((value, ctx) => {
      const number = parseAmountInput(value);
      refuse(ctx, number === null ? MessageCode.textRequired : checkAmount(number, min));
    })
    .transform((value) => parseAmountInput(value) ?? 0);
}

function decimalOf(value: string): number | null {
  const text = value.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
}

/** Quantité saisie en texte (« 2,5 ») → nombre. */
export function quantity(min: "positive" | "zero" = "positive") {
  return z
    .string({ error: MessageCode.textType })
    .superRefine((value, ctx) => {
      const number = decimalOf(value);
      if (value.trim() === "") return refuse(ctx, MessageCode.textRequired);
      refuse(
        ctx,
        number === null ? MessageCode.quantityInvalid : checkQuantity(number, min),
      );
    })
    .transform((value) => decimalOf(value) ?? 0);
}

export function percent() {
  return z
    .string({ error: MessageCode.textType })
    .superRefine((value, ctx) => {
      const number = decimalOf(value);
      if (value.trim() === "") return refuse(ctx, MessageCode.textRequired);
      refuse(ctx, number === null ? MessageCode.percentInvalid : checkPercent(number));
    })
    .transform((value) => decimalOf(value) ?? 0);
}

/** Code-barres : vide permis si `optional`. */
export function barcode(optional = true) {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => cleanText(value))
    .superRefine((value, ctx) => {
      if (value === "") {
        if (!optional) refuse(ctx, MessageCode.textRequired);
        return;
      }
      refuse(ctx, barcodeCode(checkBarcode(value)));
    });
}

export function email(optional = true) {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => cleanText(value).toLowerCase())
    .superRefine((value, ctx) => {
      if (value === "") {
        if (!optional) refuse(ctx, MessageCode.textRequired);
        return;
      }
      refuse(ctx, checkEmail(value));
    });
}

/** RCCM / NIF : vide permis, majuscules. */
export function legalId() {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => cleanText(value).toUpperCase())
    .superRefine((value, ctx) => {
      if (value !== "") refuse(ctx, checkLegalId(value));
    });
}

type DateKind = "business" | "expiry" | "filter";

/** Date « AAAA-MM-JJ » (champ de date du navigateur) ; vide permis si `optional`. */
export function dateField(kind: DateKind, optional = false) {
  return z.string({ error: MessageCode.textType }).superRefine((value, ctx) => {
    if (value === "") {
      if (!optional) refuse(ctx, MessageCode.textRequired);
      return;
    }
    const verdict =
      kind === "business"
        ? checkBusinessDate(value)
        : kind === "expiry"
          ? checkExpiryDate(value)
          : checkFilterDate(value);
    refuse(ctx, verdict);
  });
}

/** Texte libre facultatif (slogan, adresse, observations…) de `max` caractères au plus. */
export function freeText(max: number, multiline = false) {
  return textField({ kind: "free", min: 0, max, allowEmpty: true, multiline }, true);
}

/**
 * Un champ qu'on n'a pas touché passe tel quel, même s'il ne respecte pas les règles d'aujourd'hui
 * (fiche ancienne) : on ne bloque jamais un enregistrement à cause d'une donnée que l'utilisateur
 * n'a pas modifiée. Un champ modifié suit `schema`.
 */
export function orUnchanged(initial: string, schema: z.ZodType<string, string>) {
  return z
    .string({ error: MessageCode.textType })
    .superRefine((value, ctx) => {
      if (value === initial) return;
      const result = schema.safeParse(value);
      if (!result.success) {
        for (const issue of result.error.issues) {
          ctx.addIssue({ code: "custom", message: issue.message });
        }
      }
    })
    .transform((value) => {
      if (value === initial) return value;
      const result = schema.safeParse(value);
      return result.success ? result.data : value;
    });
}

/** Code à 6 chiffres reçu par e-mail (les espaces collés avec le code sont retirés). */
export function code() {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => value.replace(/\s+/g, ""))
    .superRefine((value, ctx) => {
      refuse(ctx, checkCode(value));
    });
}

/** « Mot de passe oublié » : un identifiant OU un e-mail, 3 à 120 caractères, sous la forme enregistrée. */
export function recoveryLookup() {
  return z
    .string({ error: MessageCode.textType })
    .transform((value) => normalizeIdentifiant(cleanText(value)))
    .superRefine((value, ctx) => {
      if (value.length < 3) refuse(ctx, MessageCode.textTooShort);
      else if (value.length > LIMITS.email.max) refuse(ctx, MessageCode.textTooLong);
    });
}

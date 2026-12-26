import {
  cleanValue,
  validateForm,
  valueOrNull,
  type FieldRule,
  type MessageCodeValue,
} from "@/lib/validation";
import type { Supplier, SupplierPayload } from "../api/schemas";

/** Tout est du texte : c'est ce que tape l'utilisateur. */
export interface SupplierFormValues {
  nom: string;
  contact: string;
  telephone: string;
  quartier: string;
  adresse: string;
  email: string;
}

export const EMPTY_VALUES: SupplierFormValues = {
  nom: "",
  contact: "",
  telephone: "",
  quartier: "",
  adresse: "",
  email: "",
};

export function valuesFromSupplier(supplier: Supplier): SupplierFormValues {
  return {
    nom: supplier.nom,
    contact: supplier.contact ?? "",
    telephone: supplier.telephone ?? "",
    quartier: supplier.quartier ?? "",
    adresse: supplier.adresse ?? "",
    email: supplier.email ?? "",
  };
}

export type SupplierErrors = Partial<Record<keyof SupplierFormValues, MessageCodeValue>>;

/** Mêmes règles que l'API (`supplier.dto.ts`) : quartier 120, adresse 500, e-mail 120. */
const RULES: Record<keyof SupplierFormValues, FieldRule> = {
  nom: { type: "commercial" },
  contact: { type: "commercial", optional: true },
  telephone: { type: "phone", optional: true },
  quartier: { type: "text", max: 120 },
  adresse: { type: "text", max: 500 },
  email: { type: "email", optional: true },
};

/** Le nom de l'entreprise est le seul champ obligatoire ; un e-mail ou un téléphone donné doit être valide. */
export function validateSupplier(values: SupplierFormValues): SupplierErrors {
  return validateForm(values, RULES);
}

/** Les champs vides partent en `null` : à la modification, cela efface la valeur. */
export function toPayload(values: SupplierFormValues): SupplierPayload {
  return {
    nom: cleanValue(RULES.nom, values.nom),
    contact: valueOrNull(RULES.contact, values.contact),
    telephone: valueOrNull(RULES.telephone, values.telephone),
    quartier: valueOrNull(RULES.quartier, values.quartier),
    adresse: valueOrNull(RULES.adresse, values.adresse),
    email: valueOrNull(RULES.email, values.email),
  };
}

/** Les chiffres d'un numéro, pour chercher un doublon quel que soit le format saisi. */
export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** À partir de 6 chiffres, un numéro vaut la peine d'être comparé aux autres fiches. */
export const MIN_PHONE_DIGITS = 6;

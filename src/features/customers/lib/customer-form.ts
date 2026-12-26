import {
  cleanValue,
  validateForm,
  valueOrNull,
  type FieldRule,
  type MessageCodeValue,
} from "@/lib/validation";
import type { Customer, CustomerPayload } from "../api/schemas";

/** Tout est du texte : c'est ce que tape l'utilisateur. */
export interface CustomerFormValues {
  nom: string;
  telephone: string;
  quartier: string;
  adresse: string;
  observations: string;
}

export const EMPTY_VALUES: CustomerFormValues = {
  nom: "",
  telephone: "",
  quartier: "",
  adresse: "",
  observations: "",
};

export function valuesFromCustomer(customer: Customer): CustomerFormValues {
  return {
    nom: customer.nom,
    telephone: customer.telephone ?? "",
    quartier: customer.quartier ?? "",
    adresse: customer.adresse ?? "",
    observations: customer.observations ?? "",
  };
}

export type CustomerErrors = Partial<Record<keyof CustomerFormValues, MessageCodeValue>>;

/** Mêmes règles que l'API (`customer.dto.ts`) : quartier 120, adresse et observations 500. */
const RULES: Record<keyof CustomerFormValues, FieldRule> = {
  nom: { type: "commercial" },
  telephone: { type: "phone", optional: true },
  quartier: { type: "text", max: 120 },
  adresse: { type: "text", max: 500 },
  observations: { type: "text", max: 500 },
};

/** Le nom est le seul champ obligatoire ; le téléphone, s'il est rempli, doit être valide. */
export function validateCustomer(values: CustomerFormValues): CustomerErrors {
  return validateForm(values, RULES);
}

/** Les champs vides partent en `null` : à la modification, cela efface la valeur. */
export function toPayload(values: CustomerFormValues): CustomerPayload {
  return {
    nom: cleanValue(RULES.nom, values.nom),
    telephone: valueOrNull(RULES.telephone, values.telephone),
    quartier: valueOrNull(RULES.quartier, values.quartier),
    adresse: valueOrNull(RULES.adresse, values.adresse),
    observations: valueOrNull(RULES.observations, values.observations),
  };
}

/** Les chiffres d'un numéro, pour chercher un doublon quel que soit le format saisi. */
export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** À partir de 6 chiffres, un numéro vaut la peine d'être comparé aux autres fiches. */
export const MIN_PHONE_DIGITS = 6;

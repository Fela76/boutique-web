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

export type CustomerErrors = Partial<Record<keyof CustomerFormValues, "nom">>;

/** Le nom est le seul champ obligatoire. */
export function validateCustomer(values: CustomerFormValues): CustomerErrors {
  return values.nom.trim().length < 2 ? { nom: "nom" } : {};
}

/** Les champs vides partent en `null` : à la modification, cela efface la valeur. */
export function toPayload(values: CustomerFormValues): CustomerPayload {
  const orNull = (text: string): string | null =>
    text.trim() === "" ? null : text.trim();
  return {
    nom: values.nom.trim(),
    telephone: orNull(values.telephone),
    quartier: orNull(values.quartier),
    adresse: orNull(values.adresse),
    observations: orNull(values.observations),
  };
}

/** Les chiffres d'un numéro, pour chercher un doublon quel que soit le format saisi. */
export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** À partir de 6 chiffres, un numéro vaut la peine d'être comparé aux autres fiches. */
export const MIN_PHONE_DIGITS = 6;

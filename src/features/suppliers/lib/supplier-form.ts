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

/** Le code de l'erreur est aussi la clé du texte : `fournisseurs.formulaire.erreurs.<code>`. */
export type SupplierFieldError = "nom" | "email";
export type SupplierErrors = Partial<
  Record<keyof SupplierFormValues, SupplierFieldError>
>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Le nom de l'entreprise est le seul champ obligatoire ; un e-mail, s'il est donné, doit en être un. */
export function validateSupplier(values: SupplierFormValues): SupplierErrors {
  const errors: SupplierErrors = {};
  if (values.nom.trim().length < 2) errors.nom = "nom";
  const email = values.email.trim();
  if (email !== "" && !EMAIL.test(email)) errors.email = "email";
  return errors;
}

/** Les champs vides partent en `null` : à la modification, cela efface la valeur. */
export function toPayload(values: SupplierFormValues): SupplierPayload {
  const orNull = (text: string): string | null =>
    text.trim() === "" ? null : text.trim();
  return {
    nom: values.nom.trim(),
    contact: orNull(values.contact),
    telephone: orNull(values.telephone),
    quartier: orNull(values.quartier),
    adresse: orNull(values.adresse),
    email: orNull(values.email),
  };
}

/** Les chiffres d'un numéro, pour chercher un doublon quel que soit le format saisi. */
export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** À partir de 6 chiffres, un numéro vaut la peine d'être comparé aux autres fiches. */
export const MIN_PHONE_DIGITS = 6;

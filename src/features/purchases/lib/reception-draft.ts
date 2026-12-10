import { parseQuantityInput } from "@/lib/domain/quantity-input";
import type { PurchaseLine } from "../api/schemas";

/** Ce qui reste à recevoir sur une ligne, en unité de base (3 décimales au plus). */
export function remainingOf(
  line: Pick<PurchaseLine, "quantite" | "quantiteRecue">,
): number {
  return (
    Math.max(
      0,
      Math.round(line.quantite * 1000) - Math.round(line.quantiteRecue * 1000),
    ) / 1000
  );
}

/** Une ligne de la réception en cours de saisie : tout est du texte. */
export interface ReceptionDraft {
  /** Quantité reçue maintenant : en cartons (comme à l’achat) ou en unités, voir `factorOf`. */
  quantite: string;
  /** Le commerçant préfère compter à l’unité (carton ouvert, abîmé…). */
  enUnite?: boolean;
  /** AAAA-MM-JJ, facultatif. */
  datePeremption: string;
}

export const EMPTY_DRAFT: ReceptionDraft = { quantite: "", datePeremption: "" };

type CountedLine = Pick<PurchaseLine, "quantite" | "quantiteRecue"> &
  Partial<Pick<PurchaseLine, "conditionnement" | "quantiteBaseParCond">>;

/** Unités par carton quand le reste est un nombre entier de cartons ; sinon 1. */
export function packagingFactor(line: CountedLine): number {
  const per = line.quantiteBaseParCond ?? 1;
  if (line.conditionnement === null || line.conditionnement === undefined || per <= 1) {
    return 1;
  }
  return Number.isInteger(remainingOf(line) / per) ? per : 1;
}

/** Combien vaut « 1 » tapé dans cette ligne, en unité de base. */
export function factorOf(line: CountedLine, draft: ReceptionDraft | undefined): number {
  return draft?.enUnite === true ? 1 : packagingFactor(line);
}

/** « Tout est arrivé » : tout ce qui reste, en un geste. */
export function completeDraft(
  line: CountedLine,
  current: ReceptionDraft,
): ReceptionDraft {
  const count = remainingOf(line) / factorOf(line, current);
  return { ...current, quantite: String(count).replace(".", ",") };
}

/** Le code de l'erreur est aussi la clé du texte : `achats.reception.erreurs.<code>`. */
export type ReceptionLineError = "quantite" | "depasse";

/** Une ligne vide n'est pas reçue cette fois-ci ; une ligne remplie doit rester dans ce qui reste. */
export function validateReceptionLine(
  line: CountedLine,
  draft: ReceptionDraft,
  decimale: boolean,
): ReceptionLineError | null {
  if (draft.quantite.trim() === "") return null;
  const value = parseQuantityInput(draft.quantite);
  if (value === null || value <= 0) return "quantite";
  const factor = factorOf(line, draft);
  if ((!decimale || factor > 1) && !Number.isInteger(value)) return "quantite";
  return Math.round(value * factor * 1000) > Math.round(remainingOf(line) * 1000)
    ? "depasse"
    : null;
}

export interface ReceptionValues {
  /** AAAA-MM-JJ ; vide : aujourd'hui. */
  date: string;
  /** Frais, GNF ; vide : zéro. */
  frais: string;
}

export interface ReceptionPayload {
  date?: string;
  frais?: number;
  lignes: { purchaseItemId: string; quantite: number; datePeremption?: string }[];
}

/** Les lignes remplies seulement : on ne reçoit que ce qui est arrivé. */
export function toReceptionPayload(
  values: ReceptionValues,
  lines: readonly (CountedLine & { id: string })[],
  drafts: Readonly<Record<string, ReceptionDraft>>,
): ReceptionPayload {
  const frais = Number(values.frais.replace(/\s/g, ""));
  return {
    ...(values.date !== "" ? { date: values.date } : {}),
    ...(values.frais.trim() !== "" && Number.isInteger(frais) ? { frais } : {}),
    lignes: lines.flatMap((line) => {
      const draft = drafts[line.id];
      const quantite = draft === undefined ? null : parseQuantityInput(draft.quantite);
      if (draft === undefined || quantite === null || quantite <= 0) return [];
      return [
        {
          purchaseItemId: line.id,
          quantite: quantite * factorOf(line, draft),
          ...(draft.datePeremption !== ""
            ? { datePeremption: draft.datePeremption }
            : {}),
        },
      ];
    }),
  };
}

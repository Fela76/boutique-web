import { movementHref } from "@/lib/routes";
import { formatQuantity } from "@/lib/format";
import type { MovementType } from "../api/schemas";

/** « +24 » ou « −3 » (vrai signe moins), avec la virgule française. */
export function formatSignedQuantity(value: number): string {
  const text = formatQuantity(Math.abs(value));
  if (value > 0) return `+${text}`;
  if (value < 0) return `−${text}`;
  return text;
}

/** « 2 pièces » : l'unité s'accorde sauf pour les abréviations (kg, l…). */
export function pluralizeUnit(unit: string, quantity: number): string {
  const lower = unit.toLowerCase();
  if (/^(kg|g|mg|l|dl|cl|ml|m|cm|mm)$/.test(lower)) return lower;
  return Math.abs(quantity) > 1 && !/[sxz]$/.test(lower) ? `${lower}s` : lower;
}

/** Couleur du chiffre : vert pour une entrée, rouge pour une perte, neutre pour une vente. */
export function quantityTone(
  type: MovementType,
  quantity: number,
): "success" | "danger" | "neutral" {
  if (quantity > 0) return "success";
  if (type === "SORTIE" || type === "CORRECTION" || type === "INVENTAIRE") {
    return "danger";
  }
  return "neutral";
}

/** Où mène l'opération liée : seul le mouvement d'origine a un écran pour l'instant. */
export function linkedHref(refType: string | null, refId: string | null): string | null {
  if (refType === "stock_movement" && refId !== null) {
    return movementHref(refId);
  }
  return null;
}

const KNOWN_REFS = ["stock_movement", "sale", "purchase", "inventory"] as const;
export type KnownRef = (typeof KNOWN_REFS)[number];

export function knownRef(refType: string | null): KnownRef | null {
  return KNOWN_REFS.find((ref) => ref === refType) ?? null;
}

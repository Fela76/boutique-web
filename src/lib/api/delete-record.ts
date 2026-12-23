import { api } from "@/lib/api/client";
import { getDb } from "@/lib/offline/db";
import { resetCatalogIndex } from "@/lib/offline/local-catalog";

/** Les fiches que l'administrateur peut supprimer (quand elles n'ont aucun historique). */
export type DeletableKind =
  | "category"
  | "customer"
  | "supplier"
  | "product"
  | "expense"
  | "expenseCategory"
  | "purchase"
  | "user"
  | "device";

const PATHS: Record<DeletableKind, string> = {
  category: "categories",
  customer: "customers",
  supplier: "suppliers",
  product: "products",
  expense: "expenses",
  expenseCategory: "expense-categories",
  purchase: "purchases",
  user: "users",
  device: "devices",
};

/** Retire aussi la fiche de la copie de l'appareil, sans attendre la prochaine synchronisation. */
async function forgetLocally(kind: DeletableKind, id: string): Promise<void> {
  const db = getDb();
  if (kind === "product") {
    await Promise.all([
      db.products.delete(id),
      db.stock.delete(id),
      db.packagings.where("productId").equals(id).delete(),
    ]);
  } else if (kind === "category") {
    await db.categories.delete(id);
  } else if (kind === "customer") {
    await db.customers.delete(id);
  } else {
    return;
  }
  resetCatalogIndex();
}

/** `DELETE /…/:id` : suppression définitive, refusée par le serveur si la fiche a un historique. */
export async function deleteRecord(kind: DeletableKind, id: string): Promise<void> {
  await api.delete(`/${PATHS[kind]}/${id}`);
  await forgetLocally(kind, id).catch(() => undefined);
}

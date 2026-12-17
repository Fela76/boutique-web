import { serverOrCopy } from "@/lib/api/slow-network";
import { getDb, type LocalProduct } from "./db";

/**
 * Les produits de l'appareil, sous la forme que demandent les écrans « Sortie de stock » et
 * « Nouvel achat » : de quoi choisir un produit et ses conditionnements sans réseau.
 */
const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

async function toChoice(product: LocalProduct) {
  const db = getDb();
  const [unit, stock] = await Promise.all([
    db.units.get(product.unitId),
    db.stock.get(product.id),
  ]);
  return {
    id: product.id,
    nom: product.nom,
    unite: {
      id: product.unitId,
      nom: unit?.nom ?? "",
      decimale: unit?.decimale ?? false,
    },
    stock: stock?.quantite ?? 0,
    ...(product.prixAchat !== undefined ? { prixAchat: product.prixAchat } : {}),
    ...(product.coutRevient !== undefined ? { coutRevient: product.coutRevient } : {}),
  };
}
export type LocalChoice = Awaited<ReturnType<typeof toChoice>>;

export async function localChoices(
  search: string,
  limit: number,
): Promise<LocalChoice[] | null> {
  const db = getDb();
  if ((await db.products.count()) === 0) return null;
  const text = plain(search.trim());
  const found = (await db.products.toArray())
    .filter((p) => p.actif && plain(p.nom).includes(text))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .slice(0, limit);
  return Promise.all(found.map(toChoice));
}

export async function localChoice(id: string): Promise<LocalChoice | null> {
  const product = await getDb().products.get(id);
  return product === undefined ? null : toChoice(product);
}

/** Le produit qui porte ce code-barres, ou dont un conditionnement le porte. */
export async function findLocalBarcode(code: string): Promise<LocalChoice | null> {
  const db = getDb();
  const direct = await db.products
    .where("codeBarres")
    .equals(code)
    .filter((p) => p.actif)
    .first();
  if (direct !== undefined) return toChoice(direct);
  const packaging = (await db.packagings.toArray()).find(
    (p) => p.actif && p.codeBarres === code,
  );
  return packaging === undefined ? null : localChoice(packaging.productId);
}

export async function localPackagings(productId: string) {
  const rows = await getDb().packagings.where("productId").equals(productId).toArray();
  return rows
    .filter((p) => p.actif)
    .map((p) => ({ id: p.id, nom: p.nom, quantiteBase: p.quantiteBase }));
}

/** Le serveur d'abord ; s'il est injoignable ou muet, la copie de l'appareil. */
export function fromServerOrDevice<T>(
  fromServer: () => Promise<T>,
  fromDevice: () => Promise<T | null>,
): Promise<T> {
  return serverOrCopy(
    async () => ({ value: await fromServer() }),
    async () => {
      try {
        const value = await fromDevice();
        return value === null ? null : { value };
      } catch {
        return null;
      }
    },
  ).then((answer) => answer.value);
}

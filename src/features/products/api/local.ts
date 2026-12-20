import type { Page } from "@/lib/api/client";
import { unitPriceFromPackaging } from "@/lib/domain/packaging";
import type { CatalogEntry, CatalogIndex } from "@/lib/offline/catalog-index";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import type { ProductsApiQuery } from "../lib/list-query";
import type { Packaging, Product } from "./schemas";

/**
 * La copie du catalogue qui est sur l'appareil, présentée comme les réponses de
 * l'API : les écrans ne savent pas d'où viennent leurs données. Ce que la copie
 * ne garde pas (date de péremption, historique, produits désactivés) est absent
 * hors ligne ; il revient dès que le réseau revient.
 */

const PAGE_SIZE = 20;

function toProduct(entry: CatalogEntry, index: CatalogIndex): Product {
  const { product } = entry;
  const unit = index.unit(product.unitId);
  const category =
    product.categoryId === null ? null : index.category(product.categoryId);
  return {
    id: product.id,
    nom: product.nom,
    unite: {
      id: product.unitId,
      nom: unit?.nom ?? "",
      decimale: unit?.decimale ?? false,
    },
    categorie: category === null ? null : { id: category.id, nom: category.nom },
    fournisseurId: product.supplierId,
    prixVente: product.prixVente,
    prixMin: product.prixMin ?? null,
    prixGros: product.prixGros ?? null,
    prixMinGros: product.prixMinGros ?? null,
    // Les coûts ne sont copiés que pour qui y a droit : absents sinon, jamais à zéro.
    ...(product.prixAchat !== undefined ? { prixAchat: product.prixAchat } : {}),
    ...(product.coutRevient !== undefined ? { coutRevient: product.coutRevient } : {}),
    seuilAlerte: product.seuilAlerte,
    datePeremption: null,
    codeBarres: product.codeBarres,
    imageUrl: product.imageUrl ?? null,
    codeInterne: false,
    actif: product.actif,
    stock: entry.stock,
    etatStock: entry.state,
    createdAt: entry.product.createdAt ?? "",
  };
}

/** Une page de la liste des produits, filtrée et triée comme l'API le ferait. `null` : pas de copie. */
export async function localProductsPage(
  query: ProductsApiQuery,
  page: number,
): Promise<Page<Product> | null> {
  const index = await loadCatalogIndex();
  if (index === null) return null;

  // Seuls les produits actifs sont copiés : la liste des désactivés est vide hors ligne.
  const result =
    query.actif === false
      ? { items: [], total: 0 }
      : index.query({
          ...(query.search !== undefined ? { search: query.search } : {}),
          ...(query.categoryId !== undefined ? { categoryId: query.categoryId } : {}),
          ...(query.etatStock !== undefined
            ? { stockState: query.etatStock as Product["etatStock"] }
            : {}),
          sortBy:
            query.sortBy === "prixVente" || query.sortBy === "createdAt"
              ? query.sortBy
              : "nom",
          sortOrder: query.sortOrder === "desc" ? "desc" : "asc",
          skip: (page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
        });
  return {
    items: result.items.map((entry) => toProduct(entry, index)),
    meta: {
      page,
      limit: PAGE_SIZE,
      total: result.total,
      totalPages: Math.max(1, Math.ceil(result.total / PAGE_SIZE)),
    },
  };
}

export async function localProduct(id: string): Promise<Product | null> {
  const index = await loadCatalogIndex();
  const entry = index?.findById(id) ?? null;
  return index === null || entry === null ? null : toProduct(entry, index);
}

export async function localPackagings(id: string): Promise<Packaging[] | null> {
  const entry = (await loadCatalogIndex())?.findById(id) ?? null;
  if (entry === null) return null;
  return entry.packagings.map((packaging) => ({
    id: packaging.id,
    nom: packaging.nom,
    quantiteBase: packaging.quantiteBase,
    prixVente: packaging.prixVente,
    prixMin: packaging.prixMin ?? null,
    prixGros: packaging.prixGros ?? null,
    prixMinGros: packaging.prixMinGros ?? null,
    prixParUnite:
      packaging.prixVente === null
        ? null
        : unitPriceFromPackaging(packaging.prixVente, packaging.quantiteBase),
    codeBarres: packaging.codeBarres,
  }));
}

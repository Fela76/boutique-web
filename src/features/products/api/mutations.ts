"use client";

import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import {
  assertBarcodeFree,
  assertNameFree,
  saveOrQueue,
  updateOperation,
} from "@/lib/offline/save-or-queue";
import { localProduct } from "./local";
import {
  categorySchema,
  packagingListSchema,
  productSchema,
  supplierChoiceSchema,
  unitSchema,
  type Category,
  type Packaging,
  type PackagingPayload,
  type Product,
  type ProductPayload,
  type SupplierChoice,
  type Unit,
} from "./schemas";

/**
 * Créations et modifications depuis la fiche produit. Sans Internet, elles sont gardées sur
 * l'appareil et partent au retour du réseau (voir `lib/offline/save-or-queue.ts`).
 */
const TIMEOUT = { timeoutMs: 15_000 };

function emptyProduct(id: string, payload: ProductPayload): Product {
  return {
    id,
    nom: payload.nom ?? "",
    unite: { id: payload.unitId ?? "", nom: "", decimale: false },
    categorie: null,
    fournisseurId: payload.supplierId ?? null,
    prixVente: payload.prixVente ?? null,
    prixMin: payload.prixMin ?? null,
    prixGros: payload.prixGros ?? null,
    prixMinGros: payload.prixMinGros ?? null,
    seuilAlerte: payload.seuilAlerte ?? 0,
    datePeremption: payload.datePeremption ?? null,
    codeBarres: payload.codeBarres ?? null,
    imageUrl: payload.imageUrl ?? null,
    codeInterne: false,
    actif: true,
    stock: 0,
    etatStock: "EPUISE",
    createdAt: new Date().toISOString(),
    enAttente: true,
  };
}

export function useCreateProduct(): UseMutationResult<Product, Error, ProductPayload> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (payload: ProductPayload) => {
      const id = crypto.randomUUID();
      return saveOrQueue({
        author: user,
        direct: () => api.post("/products", { ...payload, id }, productSchema, TIMEOUT),
        check: () => assertBarcodeFree(payload.codeBarres),
        operation: () => ({ type: "product.create", entityId: id, payload }),
        local: () => emptyProduct(id, payload),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.products.all }),
  });
}

/** La fiche telle que l'écran la montrait, avec les noms de champs de la modification. */
function asPayload(product: Product | null | undefined): ProductPayload | undefined {
  if (product === null || product === undefined) return undefined;
  return {
    nom: product.nom,
    categoryId: product.categorie?.id ?? null,
    supplierId: product.fournisseurId,
    prixVente: product.prixVente,
    prixMin: product.prixMin,
    prixGros: product.prixGros,
    prixMinGros: product.prixMinGros,
    ...(product.prixAchat === undefined ? {} : { prixAchat: product.prixAchat }),
    seuilAlerte: product.seuilAlerte,
    datePeremption: product.datePeremption,
    codeBarres: product.codeBarres,
    imageUrl: product.imageUrl ?? null,
    actif: product.actif,
  };
}

export function useUpdateProduct(): UseMutationResult<
  Product,
  Error,
  { id: string; payload: ProductPayload }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: ProductPayload }) => {
      const before =
        queryClient.getQueryData<Product>(keys.products.detail(id)) ??
        (await localProduct(id).catch(() => null));
      return saveOrQueue({
        author: user,
        direct: () => api.patch(`/products/${id}`, payload, productSchema, TIMEOUT),
        check: () => assertBarcodeFree(payload.codeBarres, id),
        operation: () =>
          updateOperation("product.update", id, payload, asPayload(before)),
        local: () => ({
          ...(before ?? emptyProduct(id, payload)),
          ...(payload.nom === undefined ? {} : { nom: payload.nom }),
          enAttente: true,
        }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.products.all }),
  });
}

/** `PUT /products/:id/packagings` : la liste complète ; ce qui manque est désactivé. */
export function useReplacePackagings(): UseMutationResult<
  Packaging[],
  Error,
  { id: string; packagings: PackagingPayload[] }
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: ({ id, packagings }: { id: string; packagings: PackagingPayload[] }) => {
      // Une ligne nouvelle reçoit son identifiant ici : une vente sans Internet peut la citer.
      const lines = packagings.map((line) =>
        line.id === undefined ? { ...line, nouvelId: crypto.randomUUID() } : line,
      );
      return saveOrQueue<Packaging[]>({
        author: user,
        direct: () =>
          api.put(
            `/products/${id}/packagings`,
            { conditionnements: lines },
            packagingListSchema,
            TIMEOUT,
          ),
        operation: () => ({
          type: "product.packagings",
          entityId: id,
          payload: { conditionnements: lines },
        }),
        local: () => [],
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.products.all }),
  });
}

/** « + Créer » depuis le formulaire : l'unité créée se compte en entiers (les unités au poids existent déjà). */
export function useCreateUnit(): UseMutationResult<Unit, Error, string> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (nom: string) => {
      const id = crypto.randomUUID();
      return saveOrQueue<Unit>({
        author: user,
        direct: () => api.post("/units", { id, nom }, unitSchema, TIMEOUT),
        check: () => assertNameFree("units", nom),
        operation: () => ({ type: "unit.create", entityId: id, payload: { nom } }),
        local: () => ({ id, code: "", nom, decimale: false, actif: true }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.units.all }),
  });
}

export function useCreateCategory(): UseMutationResult<Category, Error, string> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (nom: string) => {
      const id = crypto.randomUUID();
      return saveOrQueue<Category>({
        author: user,
        direct: () => api.post("/categories", { id, nom }, categorySchema, TIMEOUT),
        check: () => assertNameFree("categories", nom),
        operation: () => ({ type: "category.create", entityId: id, payload: { nom } }),
        local: () => ({ id, nom, actif: true, produits: 0 }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.categories.all }),
  });
}

/** « + Créer » depuis le formulaire produit : une fiche avec le seul nom (FRN-01). */
export function useCreateSupplierChoice(): UseMutationResult<
  SupplierChoice,
  Error,
  string
> {
  const queryClient = useQueryClient();
  const user = useCurrentUser().data;
  return useMutation({
    mutationFn: (nom: string) => {
      const id = crypto.randomUUID();
      return saveOrQueue<SupplierChoice>({
        author: user,
        direct: () => api.post("/suppliers", { id, nom }, supplierChoiceSchema, TIMEOUT),
        operation: () => ({ type: "supplier.create", entityId: id, payload: { nom } }),
        local: () => ({ id, nom }) as SupplierChoice,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.suppliers.all }),
  });
}

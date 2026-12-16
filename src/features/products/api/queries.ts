"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { api, type Page } from "@/lib/api/client";
import { serverOrCopy } from "@/lib/api/slow-network";
import { keys } from "@/lib/api/query-keys";
import type { ProductsApiQuery } from "../lib/list-query";
import { localPackagings, localProduct, localProductsPage } from "./local";
import {
  categoryListSchema,
  importReportSchema,
  packagingListSchema,
  productSchema,
  supplierChoiceSchema,
  unitListSchema,
  type Category,
  type ImportReport,
  type Packaging,
  type Product,
  type SupplierChoice,
  type Unit,
} from "./schemas";

const PAGE_SIZE = 20;

/**
 * Lit sur le serveur ; si le serveur est injoignable (pas de réseau), lit la copie
 * de l'appareil. Une vraie erreur du serveur (404, 403…) n'est jamais masquée.
 * `networkMode: "always"` : sans cela, TanStack Query ne lance même pas la
 * requête hors ligne, et la copie locale ne servirait à rien.
 */
/** `GET /products` : pages de 20, la suivante s'ajoute avec « Voir plus ». */
export function useProducts(
  query: ProductsApiQuery,
): UseInfiniteQueryResult<InfiniteData<Page<Product>>> {
  return useInfiniteQuery({
    queryKey: keys.products.list(query),
    initialPageParam: 1,
    networkMode: "always",
    queryFn: ({ pageParam }) =>
      serverOrCopy(
        () =>
          api.getPage("/products", productSchema, {
            ...query,
            page: pageParam,
            limit: PAGE_SIZE,
          }),
        () => localProductsPage(query, pageParam),
      ),
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
  });
}

export function useProduct(id: string | undefined): UseQueryResult<Product> {
  return useQuery({
    queryKey: keys.products.detail(id ?? ""),
    networkMode: "always",
    queryFn: () =>
      serverOrCopy(
        () => api.get(`/products/${id ?? ""}`, productSchema),
        () => localProduct(id ?? ""),
      ),
    enabled: id !== undefined,
  });
}

export function usePackagings(id: string | undefined): UseQueryResult<Packaging[]> {
  return useQuery({
    queryKey: keys.products.packagings(id ?? ""),
    networkMode: "always",
    queryFn: () =>
      serverOrCopy(
        () => api.get(`/products/${id ?? ""}/packagings`, packagingListSchema),
        () => localPackagings(id ?? ""),
      ),
    enabled: id !== undefined,
  });
}

export {
  useCreateProduct,
  useReplacePackagings,
  useUpdateProduct,
  useCreateUnit,
  useCreateCategory,
  useCreateSupplierChoice,
} from "./mutations";

// ── Listes de choix du formulaire ───────────────────────────────────────────

export function useUnits(): UseQueryResult<Unit[]> {
  return useQuery({
    queryKey: keys.units.list(),
    queryFn: () => api.get("/units", unitListSchema),
  });
}

export function useCategories(): UseQueryResult<Category[]> {
  return useQuery({
    queryKey: keys.categories.list(),
    queryFn: () => api.get("/categories", categoryListSchema),
  });
}

/** `POST /products/:id/internal-code` : un code EAN-13 interne pour un produit sans code-barres (PRD-03). */
export function useGenerateInternalCode(): UseMutationResult<Product, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/products/${id}/internal-code`, {}, productSchema),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.products.all }),
  });
}

/**
 * `POST /products/import` : le fichier (CSV ou Excel). Avec `simulation`, le
 * serveur contrôle le fichier sans rien enregistrer et renvoie le même rapport.
 */
export function useImportProducts(): UseMutationResult<
  ImportReport,
  Error,
  { file: File; simulation: boolean }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, simulation }: { file: File; simulation: boolean }) => {
      const form = new FormData();
      form.append("fichier", file);
      return api.postForm("/products/import", form, importReportSchema, { simulation });
    },
    onSuccess: (report) =>
      report.simulation
        ? undefined
        : queryClient.invalidateQueries({ queryKey: keys.products.all }),
  });
}

/** Les fournisseurs pour la liste déroulante du formulaire (admin : `suppliers.manage`). */
export function useSupplierChoices(enabled: boolean): UseQueryResult<SupplierChoice[]> {
  return useQuery({
    queryKey: keys.suppliers.choices(),
    queryFn: async () =>
      (
        await api.getPage("/suppliers", supplierChoiceSchema, {
          sortBy: "nom",
          sortOrder: "asc",
          page: 1,
          limit: 100,
        })
      ).items,
    enabled,
  });
}

"use client";

import { useSearchParams } from "next/navigation";
import { ProductDetailScreen } from "./ProductDetailScreen";

/** La fiche du produit dont l'identifiant est dans l'adresse (`?id=`). */
export function ProductDetailFromQuery() {
  const params = useSearchParams();
  return (
    <ProductDetailScreen
      id={params.get("id") ?? ""}
      openStock={params.get("ajouterStock") === "1"}
    />
  );
}

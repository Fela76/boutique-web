"use client";

import { useSearchParams } from "next/navigation";
import { ProductDetailScreen } from "./ProductDetailScreen";

/** La fiche du produit dont l'identifiant est dans l'adresse (`?id=`). */
export function ProductDetailFromQuery() {
  return <ProductDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

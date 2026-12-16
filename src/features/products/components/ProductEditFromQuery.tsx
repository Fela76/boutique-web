"use client";

import { useSearchParams } from "next/navigation";
import { ProductFormScreen } from "./ProductFormScreen";

/** La modification de la fiche dont l'identifiant est dans l'adresse (`?id=`). */
export function ProductEditFromQuery() {
  return <ProductFormScreen id={useSearchParams().get("id") ?? ""} />;
}

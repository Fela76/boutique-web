"use client";

import { useSearchParams } from "next/navigation";
import { SupplierDetailScreen } from "./SupplierDetailScreen";

/** L'écran de l'élément dont l'identifiant est dans l'adresse (`?id=`). */
export function SupplierDetailFromQuery() {
  return <SupplierDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

"use client";

import { useSearchParams } from "next/navigation";
import { SupplierFormScreen } from "./SupplierFormScreen";

/** La modification de la fiche dont l'identifiant est dans l'adresse (`?id=`). */
export function SupplierEditFromQuery() {
  return <SupplierFormScreen id={useSearchParams().get("id") ?? ""} />;
}

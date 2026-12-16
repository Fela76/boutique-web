"use client";

import { useSearchParams } from "next/navigation";
import { CustomerFormScreen } from "./CustomerFormScreen";

/** La modification de la fiche dont l'identifiant est dans l'adresse (`?id=`). */
export function CustomerEditFromQuery() {
  return <CustomerFormScreen id={useSearchParams().get("id") ?? ""} />;
}

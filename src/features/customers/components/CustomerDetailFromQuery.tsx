"use client";

import { useSearchParams } from "next/navigation";
import { CustomerDetailScreen } from "./CustomerDetailScreen";

/** L'écran de l'élément dont l'identifiant est dans l'adresse (`?id=`). */
export function CustomerDetailFromQuery() {
  return <CustomerDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

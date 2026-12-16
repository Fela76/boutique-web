"use client";

import { useSearchParams } from "next/navigation";
import { PurchaseDetailScreen } from "./PurchaseDetailScreen";

/** L'écran de l'élément dont l'identifiant est dans l'adresse (`?id=`). */
export function PurchaseDetailFromQuery() {
  return <PurchaseDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

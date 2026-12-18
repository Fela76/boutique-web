"use client";

import { useSearchParams } from "next/navigation";
import { PurchaseEditScreen } from "./PurchaseEditScreen";

/** La correction de l'achat dont l'identifiant est dans l'adresse (`?id=`). */
export function PurchaseEditFromQuery() {
  return <PurchaseEditScreen id={useSearchParams().get("id") ?? ""} />;
}

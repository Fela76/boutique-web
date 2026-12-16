"use client";

import { useSearchParams } from "next/navigation";
import { SaleDetailScreen } from "./SaleDetailScreen";

/** Le détail de la vente dont l'identifiant est dans l'adresse (`?id=`). */
export function SaleDetailFromQuery() {
  return <SaleDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

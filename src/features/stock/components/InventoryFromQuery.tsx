"use client";

import { useSearchParams } from "next/navigation";
import { InventoryScreen } from "./InventoryScreen";

/** L'écran de l'élément dont l'identifiant est dans l'adresse (`?id=`). */
export function InventoryFromQuery() {
  return <InventoryScreen id={useSearchParams().get("id") ?? ""} />;
}

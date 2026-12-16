"use client";

import { useSearchParams } from "next/navigation";
import { MovementDetailScreen } from "./MovementDetailScreen";

/** L'écran de l'élément dont l'identifiant est dans l'adresse (`?id=`). */
export function MovementDetailFromQuery() {
  return <MovementDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

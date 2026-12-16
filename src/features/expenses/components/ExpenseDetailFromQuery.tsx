"use client";

import { useSearchParams } from "next/navigation";
import { ExpenseDetailScreen } from "./ExpenseDetailScreen";

/** L'écran de l'élément dont l'identifiant est dans l'adresse (`?id=`). */
export function ExpenseDetailFromQuery() {
  return <ExpenseDetailScreen id={useSearchParams().get("id") ?? ""} />;
}

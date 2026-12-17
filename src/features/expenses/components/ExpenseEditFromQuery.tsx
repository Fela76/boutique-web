"use client";

import { useSearchParams } from "next/navigation";
import { ExpenseFormScreen } from "./ExpenseFormScreen";

/** Modifier la dépense dont l'identifiant est dans l'adresse (`?id=`). */
export function ExpenseEditFromQuery() {
  return <ExpenseFormScreen id={useSearchParams().get("id") ?? ""} />;
}

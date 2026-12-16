"use client";

import { useSearchParams } from "next/navigation";
import { ReceptionScreen } from "./ReceptionScreen";

/** La réception de l'achat dont l'identifiant est dans l'adresse (`?id=`). */
export function ReceptionFromQuery() {
  return <ReceptionScreen id={useSearchParams().get("id") ?? ""} />;
}

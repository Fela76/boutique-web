"use client";

import { useSearchParams } from "next/navigation";
import { QuickAddScreen } from "./QuickAddScreen";

/** Un code scanné ou un nom cherché peut arriver déjà rempli (`?codeBarres=…&nom=…`). */
export function QuickAddFromQuery() {
  const params = useSearchParams();
  return (
    <QuickAddScreen
      initialName={params.get("nom") ?? ""}
      initialCode={params.get("codeBarres") ?? ""}
    />
  );
}

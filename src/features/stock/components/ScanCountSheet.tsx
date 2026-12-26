"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { findProductByBarcode } from "../api/inventory-queries";
import type { ProductChoice } from "../api/schemas";

/** Scanner un article avec la caméra, ou taper son code : le produit rejoint la session. */
export function ScanCountSheet({
  open,
  onClose,
  onFound,
}: {
  open: boolean;
  onClose: () => void;
  onFound: (product: ProductChoice) => void;
}) {
  const t = useTranslations("stock.inventaires.scan");
  return (
    <FullScreenSheet open={open} title={t("titre")} onClose={onClose}>
      {open ? <Body onFound={onFound} /> : null}
    </FullScreenSheet>
  );
}

function Body({ onFound }: { onFound: (product: ProductChoice) => void }) {
  const t = useTranslations("stock.inventaires.scan");
  // Changer la clé rouvre la caméra : pour scanner un autre code après un échec.
  const [attempt, setAttempt] = useState(0);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  async function handle(code: string): Promise<void> {
    setSearching(true);
    setError(null);
    try {
      const product = await findProductByBarcode(code);
      if (product === null) {
        setError(t("introuvable", { code: code.trim() }));
        setAttempt((n) => n + 1);
      } else {
        onFound(product);
      }
    } catch {
      setError(t("erreur"));
      setAttempt((n) => n + 1);
    } finally {
      setSearching(false);
    }
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (typed.trim() !== "") void handle(typed);
  }

  return (
    <div className="flex flex-col gap-5">
      <CameraScanner key={attempt} onDetect={(code) => void handle(code)} />
      {searching ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("recherche")}
        </p>
      ) : null}
      <FormError message={error} />
      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="inventory-scan-code" className="text-sm font-medium">
          {t("saisir")}
        </label>
        <div className="flex gap-2">
          <Input
            kind="barcode"
            id="inventory-scan-code"
            inputMode="numeric"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <Button type="submit" variant="outline" disabled={searching}>
            <Search className="size-4" aria-hidden />
            {t("chercher")}
          </Button>
        </div>
      </form>
    </div>
  );
}

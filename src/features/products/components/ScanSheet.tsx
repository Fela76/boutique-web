"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useProductScan } from "../api/useProductScan";
import { scanMessageKey, type LookupResult } from "../lib/scan-lookup";
import { productHref } from "@/lib/routes";

interface ScanSheetProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Scanner un produit avec la caméra, ou en tapant son code : la fiche s'ouvre
 * (celle du produit, même si c'est le code de son carton). Marche sans réseau
 * grâce à la copie du catalogue.
 */
export function ScanSheet({ open, onClose }: ScanSheetProps) {
  const t = useTranslations("scan");
  return (
    <FullScreenSheet open={open} title={t("titre")} onClose={onClose}>
      {open ? <ScanBody onClose={onClose} /> : null}
    </FullScreenSheet>
  );
}

function ScanBody({ onClose }: { onClose: () => void }) {
  const t = useTranslations("scan");
  const router = useRouter();
  const user = useCurrentUser().data;
  const { lookup } = useProductScan();
  // Changer la clé rouvre la caméra : pour scanner un autre code après un échec.
  const [attempt, setAttempt] = useState(0);
  const [searching, setSearching] = useState(false);
  const [failure, setFailure] = useState<Exclude<LookupResult, { kind: "found" }> | null>(
    null,
  );
  const [typed, setTyped] = useState("");

  async function handle(code: string): Promise<void> {
    setSearching(true);
    setFailure(null);
    const result = await lookup(code);
    setSearching(false);
    if (result.kind === "found") {
      onClose();
      router.push(productHref(result.productId));
    } else {
      setFailure(result);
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
      <p className="rounded-field bg-muted px-3 py-2.5 text-sm text-muted-foreground">
        {t("lecteur")}
      </p>
      {failure !== null ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-card border-[1.5px] border-destructive/40 bg-destructive-muted p-3.5"
        >
          <p className="text-[17px] font-bold text-destructive">
            {failure.kind === "error" ? t("erreurTitre") : t("introuvableTitre")}
          </p>
          <p className="font-mono text-sm text-muted-foreground">{failure.code}</p>
          <p className="text-sm">{t(scanMessageKey(failure), { code: failure.code })}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="px-2 text-sm"
              onClick={() => {
                onClose();
                router.push("/produits");
              }}
            >
              {t("chercherNom")}
            </Button>
            {failure.kind === "notFound" && can(user, "products.write") ? (
              <Button
                type="button"
                variant="outline"
                className="px-2 text-sm"
                onClick={() => {
                  onClose();
                  router.push(
                    `/produits/nouveau?codeBarres=${encodeURIComponent(failure.code)}`,
                  );
                }}
              >
                {t("creer")}
              </Button>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFailure(null);
              setAttempt((value) => value + 1);
            }}
          >
            {t("scannerEncore")}
          </Button>
        </div>
      ) : null}

      <form onSubmit={submit} className="flex flex-col gap-2 border-t border-border pt-4">
        <label htmlFor="code-manuel" className="text-sm font-medium">
          {t("manuel")}
        </label>
        <div className="flex gap-2">
          <Input
            kind="barcode"
            id="code-manuel"
            inputMode="numeric"
            autoComplete="off"
            placeholder={t("codePlaceholder")}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <Button type="submit" disabled={typed.trim() === "" || searching}>
            <Search className="size-4" aria-hidden />
            {t("chercher")}
          </Button>
        </div>
      </form>
    </div>
  );
}

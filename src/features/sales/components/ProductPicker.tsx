"use client";

import { ScanLine, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatGNF, formatQuantity } from "@/lib/format";
import type { CatalogEntry, CatalogIndex } from "@/lib/offline/catalog-index";
import { loadCatalogIndex } from "@/lib/offline/local-catalog";
import type { LocalPackaging } from "@/lib/offline/db";

type Choose = (entry: CatalogEntry, packaging: LocalPackaging | null) => void;

const RESULTS = 12;

/** Le catalogue de l'appareil : `undefined` en cours de lecture, `null` s'il n'a jamais été copié. */
function useCatalog(version: number): CatalogIndex | null | undefined {
  const [index, setIndex] = useState<CatalogIndex | null | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void loadCatalogIndex().then((loaded) => {
      if (!cancelled) setIndex(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [version]);
  return index;
}

/**
 * Chercher un article par son nom ou son code (clavier, scanner USB ou caméra) et
 * l'ajouter au panier. Tout vient de la copie du catalogue : marche sans réseau.
 */
export function ProductPicker({
  version,
  onChoose,
}: {
  /** Change après chaque vente : le stock affiché est relu. */
  version: number;
  onChoose: Choose;
}) {
  const t = useTranslations("vente");
  const index = useCatalog(version);
  const [search, setSearch] = useState("");
  const [camera, setCamera] = useState(false);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);

  function pickByCode(code: string): boolean {
    const match = index?.findByBarcode(code) ?? null;
    if (match === null) return false;
    const entry = index?.findById(match.product.id) ?? null;
    if (entry === null) return false;
    onChoose(entry, match.packaging);
    return true;
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    const code = search.trim();
    if (code === "") return;
    // Un scanner USB tape le code puis Entrée : un code connu s'ajoute tout de suite.
    if (pickByCode(code)) {
      setSearch("");
      setUnknownCode(null);
    }
  }

  function detected(code: string): void {
    setCamera(false);
    setUnknownCode(pickByCode(code) ? null : code);
  }

  if (index === null) {
    return (
      <p role="alert" className="rounded-xl bg-muted p-4 text-sm">
        {t("sansCatalogue")}
      </p>
    );
  }

  const results =
    index === undefined
      ? []
      : index.query({ search, take: RESULTS, sortBy: "nom" }).items;

  return (
    <section className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex gap-2" role="search">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("rechercher")}
            aria-label={t("rechercher")}
            className="h-11 pl-9"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11 min-w-11 gap-2"
          aria-label={t("scanner")}
          onClick={() => setCamera((open) => !open)}
        >
          {camera ? <X className="size-4" /> : <ScanLine className="size-4" />}
          <span className="hidden sm:inline">{t("scanner")}</span>
        </Button>
      </form>

      {camera ? <CameraScanner onDetect={detected} /> : null}
      {unknownCode !== null ? (
        <p role="alert" className="text-sm text-destructive">
          {t("codeInconnu", { code: unknownCode })}
        </p>
      ) : null}

      {results.length === 0 && index !== undefined ? (
        <p className="text-sm text-muted-foreground">{t("aucunProduit")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {results.map((entry) => (
            <ResultRow key={entry.product.id} entry={entry} onChoose={onChoose} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ResultRow({ entry, onChoose }: { entry: CatalogEntry; onChoose: Choose }) {
  const t = useTranslations("vente");
  const { product } = entry;
  return (
    <li className="rounded-xl border bg-card p-3">
      <button
        type="button"
        aria-label={t("ajouter", { nom: product.nom })}
        onClick={() => onChoose(entry, null)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{product.nom}</span>
          <span className="block text-xs text-muted-foreground">
            {t("stock", { quantite: formatQuantity(entry.stock) })}
          </span>
        </span>
        <span className="shrink-0 font-semibold">{formatGNF(product.prixVente)}</span>
      </button>
      {entry.packagings.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {entry.packagings.map((packaging) => (
            <button
              key={packaging.id}
              type="button"
              aria-label={t("ajouterConditionnement", {
                nom: product.nom,
                conditionnement: `${packaging.nom} de ${packaging.quantiteBase}`,
              })}
              onClick={() => onChoose(entry, packaging)}
              className="min-h-11 rounded-full border px-4 text-sm"
            >
              + {packaging.nom} ({packaging.quantiteBase})
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

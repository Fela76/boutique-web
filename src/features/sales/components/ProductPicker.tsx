"use client";

import { PackagePlus, Plus, ScanLine, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { CameraScanner } from "@/components/shared/CameraScanner";
import { CategoryTile } from "@/components/shared/CategoryTile";
import { formatGNF, formatQuantity } from "@/lib/format";
import type { CatalogEntry, CatalogIndex } from "@/lib/offline/catalog-index";
import type { LocalPackaging } from "@/lib/offline/db";
import { cn } from "@/lib/utils";

export type Choose = (entry: CatalogEntry, packaging: LocalPackaging | null) => void;

const RESULTS = 12;

/** Un code-barres : uniquement des chiffres, au moins 6 (un nom de produit n'en a pas). */
function looksLikeBarcode(value: string): boolean {
  return /^\d{6,}$/.test(value);
}

function categoryNameOf(index: CatalogIndex, entry: CatalogEntry): string | null {
  return entry.product.categoryId === null
    ? null
    : (index.category(entry.product.categoryId)?.nom ?? null);
}

/**
 * Chercher un article par son nom ou son code (clavier, scanner USB ou caméra) et
 * l'ajouter au panier. Tout vient de la copie du catalogue : marche sans réseau.
 * Les résultats s'affichent dans une carte sous la barre de recherche.
 */
export function ProductPicker({
  index,
  search,
  onSearchChange,
  onChoose,
  onCreate,
}: {
  index: CatalogIndex | null | undefined;
  search: string;
  onSearchChange: (value: string) => void;
  onChoose: Choose;
  /** Donné à qui peut créer un produit : « Créer ce produit » apparaît quand rien n'est trouvé. */
  onCreate?: (seed: { nom: string; codeBarres: string }) => void;
}) {
  const t = useTranslations("vente");
  const setSearch = onSearchChange;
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
    } else if (looksLikeBarcode(code)) {
      // Code inconnu tapé par un scanner USB : même chemin que la caméra.
      setSearch("");
      setUnknownCode(code);
    }
  }

  function detected(code: string): void {
    setCamera(false);
    setUnknownCode(pickByCode(code) ? null : code);
  }

  if (index === null) {
    return (
      <p role="alert" className="rounded-card bg-muted p-4 text-sm">
        {t("sansCatalogue")}
      </p>
    );
  }

  const searching = search.trim() !== "";
  const results =
    index === undefined || !searching
      ? []
      : index.query({ search, take: RESULTS, sortBy: "nom" }).items;

  return (
    <section className="flex flex-col gap-2">
      <form onSubmit={submit} className="flex items-center gap-2.5" role="search">
        <label className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-field border border-border bg-card px-4 shadow-card">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            maxLength={100}
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("rechercher")}
            aria-label={t("rechercher")}
            className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:text-subtle"
          />
        </label>
        <button
          type="button"
          aria-label={camera ? t("fermerScanner") : t("scanner")}
          onClick={() => setCamera((open) => !open)}
          className="press flex size-[52px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card"
        >
          {camera ? (
            <X className="size-5" aria-hidden />
          ) : (
            <ScanLine className="size-5" aria-hidden />
          )}
        </button>
      </form>

      {camera ? <CameraScanner onDetect={detected} /> : null}
      {unknownCode !== null ? (
        <div className="flex flex-col items-start gap-1">
          <p role="alert" className="text-sm font-medium text-destructive">
            {t("codeInconnu", { code: unknownCode })}
          </p>
          {onCreate === undefined ? null : (
            <CreateActions
              cancelLabel={t("creer.annuler")}
              onCancel={() => setUnknownCode(null)}
            >
              <CreateButton
                label={t("creer.bouton")}
                onClick={() => onCreate({ nom: "", codeBarres: unknownCode })}
              />
            </CreateActions>
          )}
        </div>
      ) : null}

      {searching && index !== undefined ? (
        results.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-card border border-border bg-card p-4 shadow-card">
            <p className="text-base text-muted-foreground">{t("aucunProduit")}</p>
            {onCreate === undefined ? null : (
              <CreateActions
                cancelLabel={t("creer.annuler")}
                onCancel={() => setSearch("")}
              >
                <CreateButton
                  label={
                    looksLikeBarcode(search.trim())
                      ? t("creer.bouton")
                      : t("creer.boutonNom", { nom: search.trim() })
                  }
                  onClick={() =>
                    onCreate(
                      looksLikeBarcode(search.trim())
                        ? { nom: "", codeBarres: search.trim() }
                        : { nom: search.trim(), codeBarres: "" },
                    )
                  }
                />
              </CreateActions>
            )}
          </div>
        ) : (
          <ul className="rounded-card border border-border bg-card px-4 py-1 shadow-card">
            {results.map((entry) => (
              <ResultRow
                key={entry.product.id}
                entry={entry}
                categoryName={categoryNameOf(index, entry)}
                onChoose={onChoose}
              />
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}

/** « Créer … » et, à côté, une croix pour renoncer et revenir à la recherche. */
function CreateActions({
  children,
  onCancel,
  cancelLabel,
}: {
  children: ReactNode;
  onCancel: () => void;
  cancelLabel: string;
}) {
  return (
    <div className="flex items-center gap-2">
      {children}
      <button
        type="button"
        onClick={onCancel}
        aria-label={cancelLabel}
        className="press flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card text-muted-foreground"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}

function CreateButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-sm font-bold text-accent-foreground"
    >
      <PackagePlus className="size-4" aria-hidden />
      {label}
    </button>
  );
}

function ResultRow({
  entry,
  categoryName,
  onChoose,
}: {
  entry: CatalogEntry;
  categoryName: string | null;
  onChoose: Choose;
}) {
  const t = useTranslations("vente");
  const { product } = entry;
  return (
    <li className="border-b border-border py-2.5 last:border-b-0">
      <button
        type="button"
        aria-label={t("ajouter", { nom: product.nom })}
        onClick={() => onChoose(entry, null)}
        className="press flex min-h-11 w-full items-center gap-3 text-left"
      >
        <CategoryTile
          categoryId={product.categoryId}
          categoryName={categoryName}
          imageUrl={product.imageUrl ?? null}
          className="size-[42px] rounded-field"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold">{product.nom}</span>
          <span className="block text-sm text-muted-foreground">
            {product.prixMin == null
              ? t("prix.aLaVente")
              : t("prix.min", { montant: formatGNF(product.prixMin) })}{" "}
            · {t("stock", { quantite: formatQuantity(entry.stock) })}
          </span>
        </span>
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
        >
          <Plus className="size-4" />
        </span>
      </button>
      {entry.packagings.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap gap-2 pl-[54px]">
          {entry.packagings.map((packaging) => (
            <button
              key={packaging.id}
              type="button"
              aria-label={t("ajouterConditionnement", {
                nom: product.nom,
                conditionnement: `${packaging.nom} de ${packaging.quantiteBase}`,
              })}
              onClick={() => onChoose(entry, packaging)}
              className={cn(
                "press relative min-h-8 rounded-full border border-border-strong px-3 text-sm font-semibold",
                // Zone tactile de 44 px sans agrandir la pastille.
                "before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-['']",
              )}
            >
              + {packaging.nom} ({packaging.quantiteBase})
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

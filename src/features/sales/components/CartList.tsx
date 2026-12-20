"use client";

import { Minus, Pencil, Plus, ScanLine, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { CategoryTile } from "@/components/shared/CategoryTile";
import type { Tarif } from "@/lib/domain/sale-price";
import { parseQuantityInput, sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatGNF, formatQuantity } from "@/lib/format";
import type { LocalPackaging } from "@/lib/offline/db";
import { cn } from "@/lib/utils";
import { lineAmount, type CartLine } from "../lib/cart";

interface CartListProps {
  lines: readonly CartLine[];
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  /** Ouvre la négociation du prix d'une ligne. */
  onEditPrice: (key: string) => void;
  /** Change le tarif (détail ↔ gros) de cette ligne seulement. */
  onToggleTarif: (key: string, tarif: Tarif) => void;
  /** Catégorie du produit d'une ligne, pour la couleur de sa pastille. */
  categoryOf: (productId: string) => {
    id: string | null;
    nom: string | null;
    imageUrl: string | null;
  };
  /** Conditionnements vendables d'un produit (carton, sac…). */
  packagingsOf: (productId: string) => readonly LocalPackaging[];
  onAddPackaging: (productId: string, packaging: LocalPackaging) => void;
  /** Téléphone : le panier défile dans sa boîte, la liste des produits reste juste dessous. */
  boxed?: boolean;
}

/**
 * Le panier : une ligne par article, avec − / quantité / +. La quantité reste
 * modifiable au clavier (décimale seulement pour kg, litre…). Quand il n'en
 * reste qu'un, « − » devient la poubelle : la ligne s'enlève.
 */
export function CartList(props: CartListProps) {
  const t = useTranslations("vente");
  const listRef = useRef<HTMLUListElement>(null);
  const previous = useRef(new Map<string, number>());

  // L'article qu'on vient d'ajouter se montre dans la boîte, sans faire bouger la page.
  useEffect(() => {
    const index = props.lines.findIndex(
      (line) => line.quantiteSaisie > (previous.current.get(line.key) ?? 0),
    );
    previous.current = new Map(props.lines.map((l) => [l.key, l.quantiteSaisie]));
    const list = listRef.current;
    const row = list?.children[index];
    if (!list || !row) return;
    const box = list.getBoundingClientRect();
    const target = row.getBoundingClientRect();
    if (target.bottom > box.bottom) list.scrollTop += target.bottom - box.bottom;
    else if (target.top < box.top) list.scrollTop -= box.top - target.top;
  }, [props.lines]);

  if (props.lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-card border-[1.5px] border-dashed border-disabled px-5 py-6 text-center">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center rounded-card bg-card text-foreground"
        >
          <ScanLine className="size-5" />
        </span>
        <p className="text-base font-semibold">{t("panierVide")}</p>
        <p className="text-sm text-muted-foreground">{t("panierVideAide")}</p>
      </div>
    );
  }
  return (
    <ul
      ref={listRef}
      className={cn(
        "rounded-card border border-border bg-card px-4 py-1 shadow-card",
        props.boxed && "max-h-[min(17rem,34dvh)] overflow-y-auto",
      )}
    >
      {props.lines.map((line) => (
        <CartRow key={line.key} line={line} {...props} />
      ))}
    </ul>
  );
}

function CartRow({
  line,
  onQuantity,
  onRemove,
  categoryOf,
  packagingsOf,
  onAddPackaging,
  onEditPrice,
  onToggleTarif,
}: CartListProps & { line: CartLine }) {
  const t = useTranslations("vente");
  const category = categoryOf(line.productId);
  const others = packagingsOf(line.productId).filter(
    (packaging) => packaging.id !== line.packagingId,
  );
  const lastOne = line.quantiteSaisie <= 1;

  return (
    <li className="flex items-start gap-2.5 border-b border-border py-2.5 last:border-b-0">
      <CategoryTile
        categoryId={category.id}
        categoryName={category.nom}
        imageUrl={category.imageUrl}
        className="size-[42px] shrink-0 rounded-field"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold leading-tight">{line.nom}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEditPrice(line.key)}
            aria-label={t("prix.modifier", { nom: line.nom })}
            className={cn(
              "press relative flex min-h-8 max-w-full items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold",
              "before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']",
              line.prixUnitaire === null
                ? "bg-destructive/10 text-destructive"
                : "bg-muted text-foreground",
            )}
          >
            <span className="truncate">
              {line.prixUnitaire === null
                ? t("prix.mettre")
                : `${formatGNF(line.prixUnitaire)} / ${line.libelle}`}
            </span>
            <Pencil className="size-3.5 shrink-0" aria-hidden />
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onToggleTarif(line.key, line.tarif === "GROS" ? "DETAIL" : "GROS")
            }
            aria-label={t("tarif.changerLigne", {
              nom: line.nom,
              tarif: t(`tarif.${line.tarif}`),
            })}
            className={cn(
              "press relative min-h-8 rounded-full border px-2.5 text-xs font-bold",
              "before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']",
              line.tarif === "GROS"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border-strong text-muted-foreground",
            )}
          >
            {t(`tarif.${line.tarif}`)}
          </button>
          {others.map((packaging) => (
            <button
              key={packaging.id}
              type="button"
              aria-label={t("ajouterConditionnement", {
                nom: line.nom,
                conditionnement: `${packaging.nom} de ${packaging.quantiteBase}`,
              })}
              onClick={() => onAddPackaging(line.productId, packaging)}
              className={cn(
                "press relative min-h-8 rounded-full border border-border-strong px-2.5 text-xs font-semibold",
                "before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']",
              )}
            >
              {packaging.nom} ×{packaging.quantiteBase}
            </button>
          ))}
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p className="whitespace-nowrap text-base font-extrabold tabular-nums">
            {formatGNF(safeAmount(line))}
          </p>
          <div className="ml-auto flex items-center rounded-full bg-muted p-0.5">
            <button
              type="button"
              aria-label={
                lastOne
                  ? t("retirer", { nom: line.nom })
                  : t("diminuer", { nom: line.nom })
              }
              onClick={() =>
                lastOne
                  ? onRemove(line.key)
                  : onQuantity(line.key, Math.max(1, line.quantiteSaisie - 1))
              }
              className="press flex size-11 items-center justify-center rounded-full bg-card"
            >
              {lastOne ? (
                <Trash2 className="size-4 text-destructive" aria-hidden />
              ) : (
                <Minus className="size-4" aria-hidden />
              )}
            </button>
            <QuantityField line={line} onQuantity={onQuantity} />
            <button
              type="button"
              aria-label={t("augmenter", { nom: line.nom })}
              onClick={() => onQuantity(line.key, line.quantiteSaisie + 1)}
              className="press flex size-11 items-center justify-center rounded-full bg-card"
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

function safeAmount(line: CartLine): number {
  return line.quantiteSaisie > 0 ? lineAmount(line) : 0;
}

/** Garde le texte tapé (« 1, » en cours de frappe) et ne prévient le panier que d'une quantité valide. */
function QuantityField({
  line,
  onQuantity,
}: {
  line: CartLine;
  onQuantity: (key: string, quantity: number) => void;
}) {
  const t = useTranslations("vente");
  const [text, setText] = useState(formatQuantity(line.quantiteSaisie));
  const [seen, setSeen] = useState(line.quantiteSaisie);
  // Le même article ajouté une 2e fois, ou « + » / « − », change la quantité depuis l'extérieur.
  if (seen !== line.quantiteSaisie) {
    setSeen(line.quantiteSaisie);
    if (parseQuantityInput(text) !== line.quantiteSaisie) {
      setText(formatQuantity(line.quantiteSaisie));
    }
  }
  return (
    <input
      inputMode={line.decimal ? "decimal" : "numeric"}
      aria-label={t("quantite", { nom: line.nom })}
      value={text}
      onChange={(event) => {
        const next = sanitizeQuantityInput(event.target.value, line.decimal);
        setText(next);
        const parsed = parseQuantityInput(next);
        if (parsed !== null && parsed > 0) {
          setSeen(parsed);
          onQuantity(line.key, parsed);
        }
      }}
      className="h-11 w-10 bg-transparent text-center text-base font-bold tabular-nums outline-none"
    />
  );
}

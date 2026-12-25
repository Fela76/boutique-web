"use client";

import { useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { useBoutiqueBrand } from "@/lib/brand/boutique-brand";
import { formatDate, formatGNF } from "@/lib/format";

export interface SheetLine {
  key: string;
  nom: string;
  /** Stock actuel, déjà écrit (« 3 pièces ») ; `null` quand on ne le connaît pas. */
  stock: string | null;
  /** Quantité à acheter, déjà écrite (« 2 cartons ») ; vide si pas encore saisie. */
  quantite: string;
  /** Coût estimé de la ligne en GNF ; `null` : prix inconnu. */
  cout: number | null;
}

export interface SheetGroup {
  key: string;
  /** `null` : pas de fournisseur, la ligne « Fournisseur » n'est alors pas écrite. */
  fournisseur: string | null;
  lignes: SheetLine[];
}

const subscribeNothing = () => () => undefined;

/**
 * Imprimer la feuille entière, ou un seul fournisseur. `afterprint` remet tout en place :
 * il se déclenche aussi sur téléphone, où `window.print()` rend la main tout de suite.
 */
export function usePrintSheet(): {
  active: boolean;
  only: string | null;
  print: (key?: string) => void;
} {
  const [request, setRequest] = useState<{ only: string | null } | null>(null);
  return {
    active: request !== null,
    only: request?.only ?? null,
    print: (key) => {
      flushSync(() => setRequest({ only: key ?? null }));
      window.addEventListener("afterprint", () => setRequest(null), { once: true });
      window.print();
    },
  };
}

function totalOf(lines: readonly SheetLine[]): { total: number; unknown: boolean } {
  return {
    total: lines.reduce((sum, line) => sum + (line.cout ?? 0), 0),
    unknown: lines.some((line) => line.cout === null),
  };
}

/**
 * La liste « à acheter » sur papier A4 : une page par fournisseur, une case à cocher par
 * produit, une colonne « Prix payé » à remplir au stylo, et le total estimé. Absente de
 * l'écran ; elle est posée à la racine de la page pour que seule elle sorte à l'impression.
 */
export function PurchaseSheet({
  groups,
  only = null,
  active,
}: {
  groups: readonly SheetGroup[];
  only?: string | null;
  /** Posée dans la page seulement le temps de l'impression : l'écran ne la double pas. */
  active: boolean;
}) {
  const t = useTranslations("feuilleAchat");
  const brand = useBoutiqueBrand();
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  if (!mounted || !active) return null;

  const shown = groups.filter((group) => only === null || group.key === only);
  const all = totalOf(shown.flatMap((group) => group.lignes));
  const showStock = shown.some((group) => group.lignes.some((l) => l.stock !== null));

  return createPortal(
    <div id="feuille-achat" className="hidden print:block">
      {shown.map((group, index) => {
        const sum = totalOf(group.lignes);
        return (
          <section
            key={group.key}
            className={index > 0 ? "feuille-page" : undefined}
            aria-label={group.fournisseur ?? t("titre")}
          >
            <header className="feuille-entete">
              <h1>{brand?.nom ?? t("titre")}</h1>
              <p>
                {brand === null ? null : `${t("titre")} · `}
                {formatDate(new Date().toISOString())}
              </p>
              {group.fournisseur === null ? null : (
                <p className="feuille-fournisseur">
                  {t("fournisseur", { nom: group.fournisseur })}
                </p>
              )}
            </header>
            <table>
              <thead>
                <tr>
                  <th className="feuille-case" aria-label={t("coche")} />
                  <th>{t("produit")}</th>
                  {showStock ? <th>{t("stock")}</th> : null}
                  <th>{t("aAcheter")}</th>
                  <th className="feuille-nombre">{t("coutEstime")}</th>
                  <th className="feuille-paye">{t("prixPaye")}</th>
                </tr>
              </thead>
              <tbody>
                {group.lignes.map((line) => (
                  <tr key={line.key}>
                    <td className="feuille-case">
                      <span className="feuille-carre" />
                    </td>
                    <td>{line.nom}</td>
                    {showStock ? <td>{line.stock ?? ""}</td> : null}
                    <td>{line.quantite}</td>
                    <td className="feuille-nombre">
                      {line.cout === null ? "—" : formatGNF(line.cout)}
                    </td>
                    <td className="feuille-paye" />
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="feuille-total">
              {t("totalEstime", { montant: formatGNF(sum.total) })}
            </p>
            {sum.unknown ? (
              <p className="feuille-note">{t("totalSansInconnus")}</p>
            ) : null}
          </section>
        );
      })}
      {shown.length > 1 ? (
        <p className="feuille-total feuille-general">
          {t("totalGeneral", { montant: formatGNF(all.total) })}
        </p>
      ) : null}
    </div>,
    document.body,
  );
}

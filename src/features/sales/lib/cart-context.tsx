"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { Tarif } from "@/lib/domain/sale-price";
import type { LocalSale } from "@/lib/offline/db";
import type { CartLine } from "./cart";

interface CartContextValue {
  lines: CartLine[];
  setLines: Dispatch<SetStateAction<CartLine[]>>;
  /** Le tarif des articles qu'on ajoute : détail ou gros. */
  tarif: Tarif;
  setTarif: (tarif: Tarif) => void;
  /** Dernière vente enregistrée, affichée sur Vendre jusqu'à « Nouvelle vente ». */
  done: LocalSale | null;
  setDone: (sale: LocalSale | null) => void;
  /** Change après chaque vente : le catalogue (et son stock) est relu. */
  version: number;
  bumpVersion: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

/**
 * Le panier vit au-dessus des écrans : il survit au passage de Vendre à
 * l'écran Encaisser (une page à part) et au retour.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [tarif, setTarif] = useState<Tarif>("DETAIL");
  const [done, setDone] = useState<LocalSale | null>(null);
  const [version, setVersion] = useState(0);
  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      setLines,
      tarif,
      setTarif,
      done,
      setDone,
      version,
      bumpVersion: () => setVersion((v) => v + 1),
    }),
    [lines, tarif, done, version],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (value === null) throw new Error("useCart doit être utilisé dans un CartProvider.");
  return value;
}

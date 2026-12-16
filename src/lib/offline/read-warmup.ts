"use client";

import { useEffect } from "react";
import { api } from "@/lib/api/client";
import { can, type PermissionKey } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session-user";
import { claimReads } from "./read-cache";
import { useOnlineStatus } from "./use-online-status";

type Query = Record<string, string | number | boolean>;
interface Read {
  path: string;
  query?: Query;
  permission: PermissionKey;
}

const DAY_MS = 86_400_000;
const day = (date: Date): string => date.toISOString().slice(0, 10);

/** Les périodes proposées par les écrans Rapports, Dépenses et Historique (jours entiers, UTC). */
function periods(now: Date): { from: string; to: string }[] {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const today = day(now);
  return [
    {
      from: day(new Date(Date.UTC(year, month, 1))),
      to: day(new Date(Date.UTC(year, month + 1, 0))),
    },
    { from: today, to: today },
    { from: day(new Date(now.getTime() - 6 * DAY_MS)), to: today },
    { from: `${year}-01-01`, to: `${year}-12-31` },
  ];
}

/**
 * Ce que chaque écran demande en s'ouvrant, avec ses réglages de départ. À tenir à jour quand
 * un écran change sa première requête ; `e2e/hors-ligne.mjs` le vérifie.
 */
export function screenReads(now: Date): Read[] {
  const first = { page: 1, limit: 20 };
  const byDebt = { actif: true, sortBy: "dette", sortOrder: "desc", ...first };
  const reads: Read[] = [
    {
      path: "/stock",
      query: { sortBy: "stock", sortOrder: "asc", ...first },
      permission: "stock.read",
    },
    { path: "/stock/summary", permission: "stock.read" },
    { path: "/stock/reorder", permission: "stock.read" },
    {
      path: "/stock/movements",
      query: { sortOrder: "desc", ...first },
      permission: "stock.read",
    },
    {
      path: "/inventories",
      query: { sortOrder: "desc", ...first },
      permission: "inventories.manage",
    },
    { path: "/categories", permission: "products.read" },
    { path: "/units", permission: "products.read" },
    { path: "/purchases", query: first, permission: "purchases.manage" },
    { path: "/suppliers", query: byDebt, permission: "suppliers.manage" },
    { path: "/suppliers/summary", permission: "suppliers.manage" },
    { path: "/customers", query: byDebt, permission: "customers.read" },
    { path: "/customers/summary", permission: "customers.read" },
    { path: "/expense-categories", permission: "expenses.manage" },
    { path: "/users", query: first, permission: "users.manage" },
    { path: "/users", query: { page: 1, limit: 100 }, permission: "users.manage" },
    { path: "/users", query: { limit: 100 }, permission: "users.manage" },
    { path: "/boutique", permission: "boutique.read" },
    { path: "/reports/debts", permission: "reports.read" },
  ];
  for (const { from, to } of periods(now)) {
    const period = { from, to };
    const instants = { from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` };
    const sort = { sortBy: "date", sortOrder: "desc" };
    reads.push(
      { path: "/reports/sales", query: period, permission: "reports.read" },
      { path: "/reports/stock", query: period, permission: "reports.read" },
      { path: "/reports/expenses", query: period, permission: "reports.read" },
      {
        path: "/reports/top-products",
        query: { ...period, par: "quantite", limit: 10 },
        permission: "reports.read",
      },
      {
        path: "/reports/top-products",
        query: { ...period, par: "montant", limit: 10 },
        permission: "reports.read",
      },
      {
        path: "/expenses",
        query: { ...period, ...sort, ...first },
        permission: "expenses.manage",
      },
      {
        path: "/expenses/summary",
        query: { ...period, ...sort },
        permission: "expenses.manage",
      },
      {
        path: "/sales",
        query: { ...instants, ...sort, ...first },
        permission: "sales.read-all",
      },
      {
        path: "/sales/summary",
        query: { ...instants, ...sort },
        permission: "sales.read-all",
      },
    );
  }
  return reads;
}

const EVERY_MS = 10 * 60 * 1000;
let lastRun: { owner: string; at: number } | null = null;

async function warm(user: SessionUser): Promise<void> {
  await claimReads(user.id);
  if (lastRun?.owner === user.id && Date.now() - lastRun.at < EVERY_MS) return;
  lastRun = { owner: user.id, at: Date.now() };
  for (const read of screenReads(new Date())) {
    if (!can(user, read.permission)) continue;
    if (!navigator.onLine) {
      lastRun = null;
      return;
    }
    // Le client HTTP garde lui-même la réponse ; une adresse en échec n'arrête pas les autres.
    await api.prefetch(read.path, read.query);
  }
  document.documentElement.dataset.donnees = "pretes";
}

/**
 * Avec Internet, copie sur l'appareil les données des écrans de gestion, même jamais ouverts,
 * puis les rafraîchit toutes les 10 minutes.
 */
export function useReadWarmup(user: SessionUser | undefined): void {
  const online = useOnlineStatus();
  useEffect(() => {
    if (user === undefined || user.mustChangePassword || !online) return;
    const run = () => void warm(user).catch(() => undefined);
    run();
    const timer = window.setInterval(run, EVERY_MS);
    return () => window.clearInterval(timer);
  }, [user, online]);
}

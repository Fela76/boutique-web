"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import {
  debtsReportSchema,
  expensesReportSchema,
  pricesReportSchema,
  salesReportSchema,
  stockReportSchema,
  topProductsSchema,
  type DebtsReport,
  type ExpensesReport,
  type PeriodQuery,
  type PricesReport,
  type SalesReport,
  type StockReport,
  type TopProducts,
} from "./schemas";

export function useSalesReport(period: PeriodQuery): UseQueryResult<SalesReport> {
  return useQuery({
    queryKey: keys.reports.sales(period),
    queryFn: () => api.get("/reports/sales", salesReportSchema, period),
  });
}

export function useTopProducts(
  period: PeriodQuery,
  par: "quantite" | "montant",
): UseQueryResult<TopProducts> {
  return useQuery({
    queryKey: keys.reports.top({ ...period, par }),
    queryFn: () =>
      api.get("/reports/top-products", topProductsSchema, { ...period, par, limit: 10 }),
  });
}

export function usePricesReport(period: PeriodQuery): UseQueryResult<PricesReport> {
  return useQuery({
    queryKey: keys.reports.prices(period),
    queryFn: () => api.get("/reports/prices", pricesReportSchema, period),
  });
}

export function useStockReport(period: PeriodQuery): UseQueryResult<StockReport> {
  return useQuery({
    queryKey: keys.reports.stock(period),
    queryFn: () => api.get("/reports/stock", stockReportSchema, period),
  });
}

export function useExpensesReport(period: PeriodQuery): UseQueryResult<ExpensesReport> {
  return useQuery({
    queryKey: keys.reports.expenses(period),
    queryFn: () => api.get("/reports/expenses", expensesReportSchema, period),
  });
}

export function useDebtsReport(): UseQueryResult<DebtsReport> {
  return useQuery({
    queryKey: keys.reports.debts(),
    queryFn: () => api.get("/reports/debts", debtsReportSchema),
  });
}

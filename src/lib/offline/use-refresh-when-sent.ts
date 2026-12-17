"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { keys } from "@/lib/api/query-keys";
import { usePendingOperations } from "./use-pending-operations";

/** Quand des opérations en attente viennent de partir, les écrans concernés se relisent. */
export function useRefreshWhenSent(): void {
  const queryClient = useQueryClient();
  const pending = usePendingOperations();
  const before = useRef(pending);
  useEffect(() => {
    if (pending < before.current) {
      void queryClient.invalidateQueries({ queryKey: keys.customers.all });
      void queryClient.invalidateQueries({ queryKey: keys.expenses.all });
      void queryClient.invalidateQueries({ queryKey: keys.purchases.all });
      void queryClient.invalidateQueries({ queryKey: keys.suppliers.all });
      void queryClient.invalidateQueries({ queryKey: keys.stock.all });
      void queryClient.invalidateQueries({ queryKey: keys.products.all });
      void queryClient.invalidateQueries({ queryKey: keys.inventories.all });
      void queryClient.invalidateQueries({ queryKey: keys.anomalies.all });
      void queryClient.invalidateQueries({ queryKey: keys.boutique.settings() });
    }
    before.current = pending;
  }, [pending, queryClient]);
}

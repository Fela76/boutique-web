import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { CartProvider } from "@/features/sales/lib/cart-context";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <CartProvider>
      <AppShell>{children}</AppShell>
    </CartProvider>
  );
}

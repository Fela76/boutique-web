import type { components } from "@/lib/api/generated";

/**
 * Permissions connues du web. La liste doit rester identique au catalogue de
 * l'API : le type ci-dessous échoue à la compilation si `pnpm api:types`
 * fait apparaître ou disparaître une permission.
 */
export const PERMISSION_KEYS = [
  "boutique.read",
  "boutique.write",
  "users.manage",
  "devices.manage",
  "units.read",
  "units.write",
  "categories.read",
  "categories.write",
  "products.read",
  "products.read-cost",
  "products.write",
  "stock.read",
  "stock.quick-add",
  "products.quick-create",
  "stock.adjust",
  "stock.reverse",
  "inventories.manage",
  "sales.create",
  "sales.read-own",
  "sales.read-all",
  "sales.cancel",
  "sales.export",
  "customers.create",
  "customers.read",
  "customers.payments",
  "suppliers.manage",
  "purchases.manage",
  "expenses.manage",
  "reports.read",
  "reports.read-own",
  "sync.push",
  "anomalies.manage",
  "records.delete",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

type ApiPermission = components["schemas"]["SessionUserDto"]["permissions"][number];
type SameKeys<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
/** Garde de compilation : la liste locale doit égaler celle de l'API. */
export const PERMISSIONS_IN_SYNC: SameKeys<PermissionKey, ApiPermission> = true;

export function can(
  user: { permissions: readonly PermissionKey[] } | null | undefined,
  permission: PermissionKey,
): boolean {
  return user?.permissions.includes(permission) ?? false;
}

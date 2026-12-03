import type { BoutiqueDb, LocalCustomer } from "@/lib/offline/db";
import { enqueue } from "@/lib/offline/outbox";

/**
 * Crée un client pendant une vente (CLI-01), sans réseau : le client est écrit sur
 * l'appareil et son envoi à l'API est mis en file, dans la même transaction.
 * L'API signale un éventuel doublon de téléphone quand elle reçoit la création.
 */
export async function createLocalCustomer(
  db: BoutiqueDb,
  input: { nom: string; userId: string; deviceId: string | null },
): Promise<LocalCustomer> {
  const customer: LocalCustomer = {
    id: crypto.randomUUID(),
    nom: input.nom.trim(),
    telephone: null,
  };
  await db.transaction("rw", [db.customers, db.outbox], async () => {
    await db.customers.add(customer);
    await enqueue(db, {
      type: "customer.create",
      entityId: customer.id,
      userId: input.userId,
      deviceId: input.deviceId ?? "navigateur",
      payload: { id: customer.id, nom: customer.nom },
    });
  });
  return customer;
}

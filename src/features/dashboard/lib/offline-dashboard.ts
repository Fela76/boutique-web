import type { BoutiqueDb, LocalSale } from "@/lib/offline/db";
import { dashboardSchema, type Dashboard } from "../api/schemas";

const KEY = "dashboard.dernier";

/** Les chiffres du jour, avec `horsLigne` quand ils viennent de l'appareil. */
export type DayDashboard = Dashboard & {
  /** `recuA` : quand le serveur a donné ces chiffres ; `null` s'il n'en a pas donné aujourd'hui. */
  horsLigne?: { recuA: string | null };
};

interface Snapshot {
  userId: string;
  receivedAt: string;
  data: Dashboard;
}

/** Garde la dernière réponse du serveur sur l'appareil. */
export async function saveDashboard(
  db: BoutiqueDb,
  userId: string,
  data: Dashboard,
  now: Date = new Date(),
): Promise<void> {
  const snapshot: Snapshot = { userId, receivedAt: now.toISOString(), data };
  await db.meta.put({ key: KEY, value: JSON.stringify(snapshot) });
}

async function readToday(
  db: BoutiqueDb,
  userId: string,
  today: string,
): Promise<Snapshot | null> {
  const raw = (await db.meta.get(KEY))?.value;
  if (raw === undefined) return null;
  const snapshot = JSON.parse(raw) as Snapshot;
  const parsed = dashboardSchema.safeParse(snapshot.data);
  return parsed.success && snapshot.userId === userId && parsed.data.date === today
    ? snapshot
    : null;
}

const firstMethod = (sale: LocalSale) => sale.paiements[0]?.moyen ?? null;

/**
 * Les chiffres du jour sans réseau : les derniers reçus du serveur, plus les ventes de
 * cet appareil qu'ils ne comptent pas encore (en file d'envoi, ou faites après).
 * Le bénéfice reste celui du serveur : lui seul connaît les coûts du moment.
 */
export async function loadOfflineDashboard(
  db: BoutiqueDb,
  userId: string,
  now: Date = new Date(),
): Promise<DayDashboard> {
  // Conakry est à UTC+0 : le jour UTC est le jour de la boutique.
  const today = now.toISOString().slice(0, 10);
  const snapshot = await readToday(db, userId, today);
  const waiting = new Set(
    (await db.outbox.filter((op) => op.type === "sale.create").toArray()).map(
      (op) => op.entityId,
    ),
  );
  const extra = (await db.sales.where("occurredAt").aboveOrEqual(today).toArray())
    .filter(
      (sale) =>
        sale.annulee === undefined &&
        (waiting.has(sale.id) ||
          snapshot === null ||
          sale.occurredAt > snapshot.receivedAt),
    )
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const base: Dashboard = snapshot?.data ?? {
    date: today,
    ventes: { nombre: 0, total: 0, credit: 0 },
    encaisse: 0,
    remboursements: 0,
    beneficeEstime: 0,
    depenses: 0,
    aSurveiller: { stockFaible: 0, epuises: 0, bientotPerimes: 0, ventesAVerifier: 0 },
    dernieresVentes: [],
  };
  const sum = (pick: (sale: LocalSale) => number) =>
    extra.reduce((total, sale) => total + pick(sale), 0);
  const local = extra.map((sale) => ({
    id: sale.id,
    numero: sale.numero ?? "",
    statut: "VALIDEE" as const,
    total: sale.total,
    occurredAt: sale.occurredAt,
    clientNom: sale.customerNom,
    moyen: firstMethod(sale),
  }));
  const localIds = new Set(local.map((sale) => sale.id));

  return {
    ...base,
    ventes: {
      nombre: base.ventes.nombre + extra.length,
      total: base.ventes.total + sum((sale) => sale.total),
      credit: base.ventes.credit + sum((sale) => sale.resteDu),
    },
    encaisse: base.encaisse + sum((sale) => sale.montantRegle),
    dernieresVentes: [
      ...local,
      ...base.dernieresVentes.filter((sale) => !localIds.has(sale.id)),
    ].slice(0, 5),
    horsLigne: { recuA: snapshot?.receivedAt ?? null },
  };
}

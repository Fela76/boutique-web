/**
 * Test de bout en bout du mode hors ligne, sur un build de production.
 *
 *   pnpm build && node e2e/hors-ligne.mjs
 *
 * Autonome : une fausse API répond à la place de boutique-api (aucune base touchée).
 * La coupure est réelle : le navigateur passe hors ligne ET le serveur Next est arrêté.
 * Playwright est pris dans le projet s'il y est, sinon dans le dossier `PLAYWRIGHT_DIR`
 * (le dossier du paquet `playwright`).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = process.env.PLAYWRIGHT_DIR;
const specifier = dir ? pathToFileURL(join(dir, "index.mjs")).href : "playwright";
const { chromium } = await import(specifier);

const API_PORT = 3987;
const WEB_PORT = 3988;
const BASE = `http://localhost:${WEB_PORT}`;
const PRODUIT = "Savon de test";

const user = {
  id: "u-test",
  nom: "Test Admin",
  role: "ADMIN",
  boutiqueId: "b-test",
  deviceId: null,
  mustChangePassword: false,
  permissions: [
    "products.read",
    "products.read-cost",
    "products.write",
    "sales.create",
    "sales.read-own",
    "sales.read-all",
    "sales.cancel",
    "stock.read",
    "stock.adjust",
    "reports.read",
    "sync.push",
    "customers.read",
    "boutique.read",
    "anomalies.manage",
    "categories.write",
    "purchases.manage",
    "suppliers.manage",
    "inventories.manage",
    "expenses.manage",
    "users.manage",
  ],
};
const unite = { id: "un-1", nom: "pièce", decimale: false, actif: true };
const produit = {
  id: "p-test",
  nom: PRODUIT,
  categoryId: null,
  unitId: "un-1",
  supplierId: null,
  prixVente: 5000,
  seuilAlerte: 2,
  codeBarres: null,
  imageUrl: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  actif: true,
};
const ok = (data, meta = {}) => [200, { success: true, data, meta }];
const page = (items) =>
  ok(items, { page: 1, limit: 20, total: items.length, totalPages: 1 });
const personne = (id, nom, dette) => ({
  id,
  nom,
  telephone: null,
  quartier: null,
  adresse: null,
  observations: null,
  contact: null,
  email: null,
  actif: true,
  dette,
  ventes: 0,
  achats: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
});
// 24 clients qui doivent plus que Mamadou : il n'est jamais sur la première page de 20.
const clients = [
  ...Array.from({ length: 24 }, (_, i) =>
    personne(`cl-${i}`, `Client ${i}`, 500_000 - i),
  ),
  personne("cl-mamadou", "Mamadou Bâ", 90_000),
];
const fournisseurs = [personne("fo-1", "Grossiste de Madina", 40_000)];
const annuaire = (rows) => (query) => {
  if (query.get("actif") === "false")
    return ok([], { page: 1, limit: 20, total: 0, totalPages: 0 });
  const limit = Number(query.get("limit") ?? 20);
  const page = Number(query.get("page") ?? 1);
  return ok(rows.slice((page - 1) * limit, page * limit), {
    page,
    limit,
    total: rows.length,
    totalPages: Math.ceil(rows.length / limit),
  });
};
const routes = {
  "POST /api/v1/auth/login": () =>
    ok({
      accessToken: "acces",
      accessTokenExpiresIn: 3600,
      refreshToken: "renouvellement",
      refreshTokenExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      user,
    }),
  "GET /api/v1/auth/me": () => ok(user),
  "GET /api/v1/sync/pull": () =>
    ok({
      cursor: "1",
      hasMore: false,
      boutique: {
        nom: "Boutique test",
        adresse: null,
        telephone: null,
        plafondRemisePct: 0,
      },
      produits: [produit],
      conditionnements: [],
      categories: [],
      unites: [unite],
      clients: [],
      stocks: [{ productId: produit.id, quantite: 40 }],
    }),
  "GET /api/v1/reports/dashboard": () =>
    ok({
      date: new Date().toISOString().slice(0, 10),
      ventes: { nombre: 3, total: 90000, credit: 0 },
      encaisse: 90000,
      remboursements: 0,
      beneficeEstime: 20000,
      depenses: 0,
      aSurveiller: { stockFaible: 0, epuises: 0, bientotPerimes: 0, ventesAVerifier: 0 },
      dernieresVentes: [],
    }),
  "GET /api/v1/products": () => page([]),
  "GET /api/v1/sales": () => page([]),
  "GET /api/v1/sales/summary": () =>
    ok({ nombre: 0, total: 0, encaisse: 0, credit: 0, remises: 0 }),
  "GET /api/v1/categories": () =>
    ok([{ id: "c-1", nom: "Boissons de test", actif: true, produits: 0 }]),
  "GET /api/v1/users": () =>
    page([
      {
        id: "u-2",
        nom: "Vendeur de test",
        identifiant: "vendeur",
        role: "VENDEUR",
        actif: true,
        doitChangerMdp: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]),
  "GET /api/v1/stock": () => page([]),
  "GET /api/v1/stock/summary": () =>
    ok({
      valeurTotale: 777000,
      produits: 1,
      etats: { normal: 1, faible: 0, epuise: 0, negatif: 0 },
      bientotPerimes: 0,
      aCommander: 0,
      parCategorie: [],
    }),
  "GET /api/v1/stock/reorder": () => ok({ produits: 0, total: 0, groupes: [] }),
  "GET /api/v1/stock/movements": () => page([]),
  "GET /api/v1/inventories": () => page([]),
  "GET /api/v1/suppliers": annuaire(fournisseurs),
  "GET /api/v1/suppliers/summary": () => ok({ totalDette: 0, avecDette: 0 }),
  "GET /api/v1/purchases": () => page([]),
  "GET /api/v1/customers": annuaire(clients),
  "GET /api/v1/customers/summary": () => ok({ totalDette: 0, avecDette: 0 }),
  "GET /api/v1/expenses": () => page([]),
  "GET /api/v1/expenses/summary": () => ok({ total: 0, nombre: 0, parCategorie: [] }),
  "GET /api/v1/expense-categories": () => ok([]),
  "GET /api/v1/devices": () => ok([]),
  "GET /api/v1/reports/sales": () =>
    ok({
      from: "2026-01-01",
      to: "2026-01-31",
      nombre: 4,
      total: 123000,
      encaisse: 123000,
      credit: 0,
      remises: 0,
      marge: 10000,
      parMoyen: [],
      parVendeur: [],
      parJour: [],
    }),
  "GET /api/v1/reports/top-products": () => ok({ par: "quantite", produits: [] }),
  "GET /api/v1/reports/stock": () =>
    ok({
      valeur: 777000,
      produits: 1,
      pertes: [],
      totalPertes: 0,
      jours: 30,
      dorment: [],
    }),
  "GET /api/v1/reports/expenses": () => ok({ total: 0, nombre: 0, parCategorie: [] }),
  "GET /api/v1/reports/debts": () => ok({ totalDette: 0, avecDette: 0, clients: [] }),
  "GET /api/v1/units": () => ok([unite]),
  "GET /api/v1/boutique": () =>
    ok({ nom: "Boutique test", adresse: null, telephone: null }),
  "GET /api/v1/anomalies/summary": () => ok({ aVerifier: 0 }),
};
/** `true` : l'API reçoit les appels et ne répond jamais (crédit épuisé, 2G). */
let muette = false;
const api = createServer((req, res) => {
  if (muette) return;
  const { pathname: path, searchParams } = new URL(req.url, "http://x");
  const [status, body] = routes[`${req.method} ${path}`]?.(searchParams) ?? [
    404,
    { success: false, error: { statusCode: 404, message: "non simulé" } },
  ];
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
});
await new Promise((resolve) => api.listen(API_PORT, resolve));

let web = spawn(
  process.execPath,
  [join("node_modules", "next", "dist", "bin", "next"), "start", "-p", String(WEB_PORT)],
  {
    env: { ...process.env, BACKEND_URL: `http://127.0.0.1:${API_PORT}` },
    stdio: "ignore",
  },
);
async function stopServers() {
  if (web !== null && web.exitCode === null) {
    const gone = new Promise((resolve) => web.once("exit", resolve));
    web.kill();
    await gone;
  }
  web = null;
  api.closeAllConnections();
  api.close();
}

let browser;
let failures = 0;
const check = async (label, action) => {
  try {
    await action();
    console.log(`  ✓ ${label}`);
  } catch (error) {
    failures += 1;
    console.log(`  ✗ ${label}\n      ${String(error.message ?? error).split("\n")[0]}`);
  }
};
const see = (locator) => locator.first().waitFor({ state: "visible", timeout: 10_000 });

try {
  for (let i = 0; ; i += 1) {
    if (
      await fetch(`${BASE}/connexion`).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    if (i > 60)
      throw new Error("Le serveur Next ne démarre pas : as-tu lancé `pnpm build` ?");
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await context.newPage();
  const open = async (path) => {
    await p.goto(`${BASE}${path}`, { timeout: 15_000 });
  };

  console.log("\nEn ligne");
  await check("/sw.js est servi sans session", async () => {
    const response = await fetch(`${BASE}/sw.js`, { redirect: "manual" });
    if (response.status !== 200) throw new Error(`statut ${response.status}`);
  });
  await p.goto(`${BASE}/connexion`);
  await p.fill("#identifiant", "test");
  await p.fill("#motDePasse", "mot-de-passe-de-test");
  await p.getByRole("button", { name: /connecter|entrer|connexion/i }).click();
  await p.waitForURL(`${BASE}/accueil`, { timeout: 20_000 });
  await check("connexion, puis service worker actif sans recharger", async () => {
    await p.waitForFunction(
      async () => (await navigator.serviceWorker.getRegistration())?.active != null,
      null,
      { timeout: 15_000, polling: 300 },
    );
  });
  // Laisse le temps au préchauffage (le code d'avant n'en a pas : on continue quand même).
  await p
    .waitForFunction(() => document.documentElement.dataset.horsLigne === "pret", null, {
      timeout: 40_000,
    })
    .catch(() => console.log("    (pas de signal « préchauffage terminé »)"));
  await see(p.getByText(/90\s000/)).catch(() => undefined);
  await p
    .waitForFunction(() => document.documentElement.dataset.donnees === "pretes", null, {
      timeout: 150_000,
    })
    .catch(() => console.log("    (pas de signal « données gardées »)"));

  console.log("\nRéseau très faible (le serveur ne répond pas)");
  muette = true;
  await check("le stock s'affiche quand même, en moins de 20 s", async () => {
    const debut = Date.now();
    await open("/stock");
    await p
      .getByText(/777\s000/)
      .first()
      .waitFor({ state: "visible", timeout: 25_000 });
    if (Date.now() - debut > 20_000) throw new Error(`${Date.now() - debut} ms`);
  });
  muette = false;
  api.closeAllConnections();
  await open("/accueil");

  // Seule navigation en ligne : aller sur Vendre et remplir le panier.
  await p.locator('a[href="/vente"]').filter({ visible: true }).first().click();
  await p
    .getByRole("button", { name: new RegExp(PRODUIT) })
    .first()
    .click();

  console.log("\nRéseau coupé");
  await context.setOffline(true);
  await check("la coupure affiche un message, avec l'heure des données", async () => {
    await see(p.getByText(/Hors ligne — données de \d{2}:\d{2}/));
  });
  await check("le message disparaît tout seul", async () => {
    await p
      .getByText(/Hors ligne — données de/)
      .waitFor({ state: "detached", timeout: 8_000 });
  });
  await context.setOffline(false);
  await check("le retour du réseau affiche « de retour en ligne »", async () => {
    await see(p.getByText("Vous êtes de retour en ligne"));
  });
  await context.setOffline(true);
  await stopServers();

  await check("« Encaisser » ouvre l'écran d'encaissement", async () => {
    await p.getByRole("button", { name: "Encaisser" }).click();
    await see(p.getByTestId("checkout-total"));
  });
  await check("une vente se valide", async () => {
    await p.getByRole("button", { name: "Exact" }).click({ timeout: 5_000 });
    await p.getByRole("button", { name: "Valider la vente" }).click({ timeout: 5_000 });
    await see(p.getByRole("button", { name: "Nouvelle vente" }));
  });
  await check("/synchronisation s'ouvre", async () => {
    await open("/synchronisation");
    await see(p.getByRole("heading", { name: "Synchronisation" }));
  });
  await check("/produits s'ouvre, avec le catalogue de l'appareil", async () => {
    await open("/produits");
    await see(p.getByText(PRODUIT));
  });
  await check("la fiche produit s'ouvre", async () => {
    await p
      .getByRole("link", { name: new RegExp(PRODUIT) })
      .first()
      .click({ timeout: 5_000 });
    await see(p.getByRole("heading", { name: PRODUIT }));
  });
  await check("la fiche produit résiste à un rechargement", async () => {
    await p.reload({ timeout: 15_000 });
    await see(p.getByRole("heading", { name: PRODUIT }));
  });
  await check("/ventes s'ouvre, avec la vente en attente", async () => {
    await open("/ventes");
    await see(p.getByText("En attente d'envoi"));
  });
  await check("le reçu de la vente faite hors ligne s'ouvre", async () => {
    await p
      .locator('ul[aria-label="En attente d\'envoi"] a')
      .first()
      .click({ timeout: 5_000 });
    await see(p.getByText("le reçu est provisoire"));
  });
  await check("le reçu résiste à un rechargement", async () => {
    await p.reload({ timeout: 15_000 });
    await see(p.getByText("le reçu est provisoire"));
  });
  await check("l'accueil montre les chiffres gardés, avec leur heure", async () => {
    await open("/accueil");
    await see(p.getByText(/95\s000/));
    if (await p.getByText("Impossible de charger").count())
      throw new Error("message d'erreur affiché");
  });
  // Les écrans de gestion, jamais ouverts en ligne : leurs données ont été gardées.
  const ecrans = [
    ["/stock", /777\s000/],
    ["/stock/a-commander", null],
    ["/stock/inventaires", null],
    ["/stock/mouvements", null],
    ["/produits/categories", /Boissons de test/],
    ["/achats", null],
    ["/fournisseurs", null],
    ["/clients", null],
    ["/depenses", null],
    ["/ventes/historique", null],
    ["/rapports", /123\s000/],
    ["/reglages/utilisateurs", /Vendeur de test/],
  ];
  for (const [path, attendu] of ecrans) {
    await check(`${path} (jamais visitée) montre ses données`, async () => {
      await open(path);
      await see(p.locator("main"));
      if (attendu !== null) await see(p.getByText(attendu));
      await p.waitForTimeout(1500);
      if (await p.getByText(/Hors ligne —/).count())
        throw new Error("bandeau « Hors ligne » affiché dans la page");
      if (await p.getByText(/Impossible de charger/).count())
        throw new Error("« Impossible de charger » affiché");
    });
  }
  await check("chercher « mamadou » trouve un client jamais affiché", async () => {
    await open("/clients");
    await p.getByRole("searchbox").fill("mamadou");
    await see(p.getByText("Mamadou Bâ"));
  });
  await check("sa fiche, jamais ouverte, s'ouvre", async () => {
    await p.getByRole("link", { name: /Mamadou/ }).click({ timeout: 5_000 });
    await see(p.getByRole("heading", { name: "Mamadou Bâ" }));
    await see(p.getByText(/90\s000/));
  });
  await check(
    "encaisser 30 000 de sa dette : il reste 60 000, pas encore envoyé",
    async () => {
      await p
        .getByRole("button", { name: /Rembours|Encaisser/ })
        .first()
        .click({ timeout: 5_000 });
      await p.fill("#payment-amount", "30000");
      await p.getByRole("button", { name: "Enregistrer le remboursement" }).click();
      await see(p.getByText(/60\s000/));
      await see(p.getByText("Pas encore envoyé"));
    },
  );
  await check("après avoir rechargé la page, c'est toujours 60 000", async () => {
    await p.reload({ timeout: 15_000 });
    await see(p.getByText(/60\s000/));
    await see(p.getByText("Pas encore envoyé"));
  });
  await check("dans la liste, sa dette est à jour avec l'horloge", async () => {
    await open("/clients?q=mamadou");
    await see(p.getByText(/60\s000/));
    await see(p.getByText("Pas encore envoyé"));
  });
  await check("une ancienne adresse de fiche client s'ouvre aussi", async () => {
    await open("/clients/cl-mamadou");
    await see(p.getByRole("heading", { name: "Mamadou Bâ" }));
  });
  await check("la fiche d'un fournisseur jamais ouverte s'ouvre", async () => {
    await open("/fournisseurs");
    await p.getByRole("link", { name: /Grossiste de Madina/ }).click({ timeout: 10_000 });
    await see(p.getByRole("heading", { name: "Grossiste de Madina" }));
  });
  for (const path of ["/plus", "/reglages"]) {
    await check(`${path} (jamais visitée) s'ouvre`, async () => {
      await open(path);
      await see(p.locator("main"));
    });
  }
  await check("une page impossible à garder dit « besoin d'Internet »", async () => {
    await open("/clients/inconnu-123/modifier");
    await see(p.getByText(/besoin d.Internet/));
  });
} catch (error) {
  failures += 1;
  console.error(`\nArrêt du test : ${error.stack ?? error}`);
} finally {
  await browser?.close();
  await stopServers();
}

console.log(failures === 0 ? "\nTout passe." : `\n${failures} vérification(s) en échec.`);
process.exit(failures === 0 ? 0 : 1);

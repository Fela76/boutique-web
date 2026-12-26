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
/** Photo servie à part (jamais dans le pull) : un vrai PNG de 1 pixel. */
const PHOTO_URL = "/api/products/00000000-0000-4000-8000-000000000001/image?v=t1";
const PHOTO_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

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
    "stock.reverse",
    "boutique.write",
  ],
};
const unite = { id: "un-1", nom: "pièce", decimale: false, actif: true };
const produit = {
  id: "p-test",
  nom: PRODUIT,
  categoryId: null,
  unitId: "un-1",
  supplierId: null,
  prixVente: null,
  prixMin: 5000,
  seuilAlerte: 2,
  codeBarres: null,
  imageUrl: PHOTO_URL,
  createdAt: "2026-01-01T00:00:00.000Z",
  actif: true,
};
const depense = (id, description, montant) => ({
  id,
  categoryId: "ec-1",
  categorie: "Transport",
  montant,
  moyen: "ESPECES",
  date: new Date().toISOString().slice(0, 10),
  description,
  creePar: "Test Admin",
  annulation: null,
  createdAt: new Date().toISOString(),
});
const depenses = [
  depense("e-1", "Taxi Madina", 50_000),
  depense("e-2", "Essence", 20_000),
];
const mouvement = {
  id: "m-1",
  type: "SORTIE",
  quantite: -3,
  stockAvant: 43,
  stockApres: 40,
  coutUnitaire: 2000,
  valeur: 6000,
  motif: "PRODUIT_ENDOMMAGE",
  precision: "Carton mouillé",
  refType: null,
  refId: null,
  annuleMouvementId: null,
  annuleParId: null,
  annulable: true,
  produit: { id: "p-test", nom: PRODUIT, unite: "pièce", decimale: false },
  utilisateur: { id: "u-test", nom: "Test Admin" },
  appareil: null,
  occurredAt: new Date().toISOString(),
};
const anomalie = {
  id: "a-1",
  type: "STOCK_NEGATIF",
  message: "Cette vente a fait passer le stock sous zéro.",
  entityType: "sale",
  entityId: "v-1",
  resolu: false,
  resoluLe: null,
  createdAt: new Date().toISOString(),
  vente: null,
  produits: [],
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
  "GET /api/v1/stock/movements": () => page([mouvement]),
  "GET /api/v1/inventories": () => page([]),
  "GET /api/v1/suppliers": annuaire(fournisseurs),
  "GET /api/v1/suppliers/summary": () => ok({ totalDette: 0, avecDette: 0 }),
  "GET /api/v1/purchases": () => page([]),
  "GET /api/v1/customers": annuaire(clients),
  "GET /api/v1/customers/summary": () => ok({ totalDette: 0, avecDette: 0 }),
  "GET /api/v1/expenses": () => page(depenses),
  "GET /api/v1/expenses/summary": () =>
    ok({
      total: 70_000,
      nombre: 2,
      parCategorie: [
        { categoryId: "ec-1", categorie: "Transport", total: 70_000, nombre: 2 },
      ],
    }),
  "GET /api/v1/expense-categories": () =>
    ok([{ id: "ec-1", nom: "Transport", actif: true, depenses: 2 }]),
  "GET /api/v1/anomalies": () => page([anomalie]),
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
  "GET /api/v1/units": () => ok([{ ...unite, code: "PIECE" }]),
  "GET /api/v1/boutique": () =>
    ok({
      id: "b-test",
      nom: "Boutique test",
      adresse: null,
      telephone: null,
      logoUrl: null,
      plafondRemisePct: 5,
    }),
  "GET /api/v1/anomalies/summary": () => ok({ aVerifier: 1 }),
};
/** `true` : l'API reçoit les appels et ne répond jamais (crédit épuisé, 2G). */
let muette = false;
const api = createServer((req, res) => {
  if (muette) return;
  const { pathname: path, searchParams } = new URL(req.url, "http://x");
  if (/^\/api\/v1\/products\/[^/]+\/image$/.test(path)) {
    res
      .writeHead(200, {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=31536000, immutable",
      })
      .end(PHOTO_PNG);
    return;
  }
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
    console.log(
      `  ✗ ${label}\n      ${String(error.message ?? error)
        .split("\n")
        .slice(0, 8)
        .join("\n      ")}`,
    );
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

  await check("le prix se donne à la vente, sans réseau", async () => {
    await p.getByRole("button", { name: `Changer le prix de ${PRODUIT}` }).click();
    const feuille = p.getByRole("dialog");
    await feuille.getByLabel(/^Prix de vente/).fill("5000");
    await feuille.getByRole("button", { name: "Appliquer ce prix" }).click();
    await feuille.waitFor({ state: "detached", timeout: 5_000 });
  });
  await check(
    "« Encaisser » s'ouvre en moins de 500 ms, même sous le message « Hors ligne »",
    async () => {
      // Le message est ré-annoncé : il passe par-dessus la barre du haut, et ne doit rien bloquer.
      await context.setOffline(false);
      await context.setOffline(true);
      await see(p.getByRole("status").getByText(/Hors ligne/));
      const debut = Date.now();
      await p.getByRole("button", { name: "Encaisser" }).click({ timeout: 500 });
      await see(p.getByTestId("checkout-total"));
      const duree = Date.now() - debut;
      if (duree > 500) throw new Error(`${duree} ms (limite : 500 ms)`);
    },
  );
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
  await check(
    "la photo du produit s'affiche, sans réseau (gardée par l'appareil)",
    async () => {
      await p.waitForFunction(
        () =>
          [...document.images].some(
            (img) => img.src.includes("/api/products/") && img.naturalWidth > 0,
          ),
        null,
        { timeout: 5_000 },
      );
    },
  );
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
  console.log("\nStock et achats, réseau coupé");
  const bouton = (name) =>
    p.getByRole("button", { name }).filter({ visible: true }).first();
  const cliquer = (locator) => locator.click({ timeout: 10_000 });
  await check("une sortie de stock s'enregistre", async () => {
    await open("/stock/sortie");
    await cliquer(bouton(/Choisir un produit|Produit/));
    await cliquer(
      p.getByRole("dialog").getByRole("button", { name: new RegExp(PRODUIT) }),
    );
    await p.fill("#exit-quantity", "3");
    await cliquer(p.getByRole("radio", { name: "Produit endommagé" }));
    await cliquer(bouton("Enregistrer la sortie"));
    await p.waitForURL(/\/stock\/mouvements\/fiche\?id=/, { timeout: 15_000 });
    await see(p.getByText(PRODUIT));
  });
  await check("elle est dans les mouvements, pas encore envoyée", async () => {
    await open("/stock/mouvements");
    await see(p.getByText(PRODUIT));
    await see(p.getByText("Pas encore envoyé"));
  });
  let achat = "";
  await check("un nouvel achat chez un fournisseur s'enregistre et s'ouvre", async () => {
    await open("/achats/nouveau");
    await cliquer(bouton(/Chez qui avez-vous acheté/));
    await cliquer(bouton("Grossiste de Madina"));
    await cliquer(bouton("Ajouter un produit"));
    await cliquer(
      p.getByRole("dialog").getByRole("button", { name: new RegExp(PRODUIT) }),
    );
    await p.getByLabel(/Combien de pièces/).fill("10");
    await p.getByLabel(/Prix payé pour 1 pièce/).fill("2000");
    await cliquer(p.getByRole("radio", { name: "Pas encore" }));
    await cliquer(p.getByRole("radio", { name: "Rien" }));
    await cliquer(bouton("Enregistrer l'achat"));
    await p.waitForURL(/\/achats\/fiche\?id=/, { timeout: 15_000 });
    achat = p.url();
    await see(p.getByText("Pas encore envoyé"));
    await see(p.getByText(/20\s000/));
  });
  await check("il est en tête de la liste des achats", async () => {
    await open("/achats");
    await see(p.getByText("Grossiste de Madina"));
    await see(p.getByText("Pas encore envoyé"));
  });
  await check("payer 5 000 sur cet achat : il reste 15 000", async () => {
    await p.goto(achat, { timeout: 15_000 });
    await cliquer(bouton("Payer"));
    await p.getByRole("dialog").getByLabel("Montant").fill("5000");
    await cliquer(bouton("Enregistrer le paiement"));
    await see(p.getByText(/15\s000/));
  });
  await check("réceptionner la marchandise : plus rien à recevoir", async () => {
    await cliquer(p.getByRole("link", { name: "J'ai reçu" }));
    await cliquer(bouton("Tout est arrivé"));
    await cliquer(bouton("Valider l'arrivée"));
    await p.waitForURL(/\/achats\/fiche\?id=/, { timeout: 15_000 });
    await p
      .getByRole("link", { name: "J'ai reçu" })
      .waitFor({ state: "detached", timeout: 10_000 });
  });
  await check("le fournisseur : 40 000 + 15 000 = 55 000", async () => {
    await open("/fournisseurs/fiche?id=fo-1");
    await see(p.getByText(/55\s000/));
  });
  await check("payer 25 000 au fournisseur : il reste 30 000", async () => {
    await cliquer(bouton("Payer"));
    await p.getByRole("dialog").getByLabel("Montant").fill("25000");
    await cliquer(bouton("Enregistrer le paiement"));
    await see(p.getByText(/30\s000/));
  });

  console.log("\nProduits et contacts, réseau coupé");
  const enregistrer = () => cliquer(bouton(/^(Enregistrer|Créer)/));
  // Sur la fiche d'un client ou d'un fournisseur, « Modifier » ouvre une fenêtre (un bouton) ;
  // ailleurs c'est un lien vers l'écran de modification.
  const modifier = () =>
    cliquer(
      p
        .getByRole("link", { name: "Modifier" })
        .or(p.getByRole("button", { name: "Modifier" }))
        .filter({ visible: true })
        .first(),
    );
  await check("un nouveau produit s'enregistre et sa fiche s'ouvre", async () => {
    await open("/produits/nouveau");
    await p.locator("#nom").fill("Riz parfumé");
    await p.locator("#piece-prixMin").fill("12000");
    await enregistrer();
    await p.waitForURL(/\/produits\/fiche\?id=/, { timeout: 15_000 });
    await see(p.getByRole("heading", { name: "Riz parfumé" }));
    await see(p.getByText(/12\s000/));
  });
  await check("changer son prix : 13 500", async () => {
    await modifier();
    await p.waitForURL(/\/produits\/fiche\/modifier\?id=/, { timeout: 15_000 });
    await p.locator("#piece-prixMin").fill("13500");
    await enregistrer();
    await p.waitForURL(/\/produits\/fiche\?id=/, { timeout: 15_000 });
    await see(p.getByText(/13\s500/));
  });
  await check("il est dans la liste des produits, au nouveau prix", async () => {
    await open("/produits");
    await see(p.getByText("Riz parfumé"));
    await see(p.getByText(/13\s500/));
  });
  await check("il peut être vendu tout de suite", async () => {
    await open("/vente");
    await p
      .getByRole("button", { name: /Riz parfumé/ })
      .first()
      .waitFor({ state: "visible", timeout: 10_000 });
  });
  await check("un produit existant change de prix sans réseau", async () => {
    await open("/produits/fiche/modifier?id=p-test");
    await p.locator("#piece-prixMin").fill("6000");
    await enregistrer();
    await p.waitForURL(/\/produits\/fiche\?id=p-test/, { timeout: 15_000 });
    await see(p.getByText(/6\s000/));
  });
  await check("une nouvelle catégorie s'ajoute", async () => {
    await open("/produits/categories");
    await cliquer(bouton(/Ajouter une catégorie|Nouvelle catégorie/));
    await p.getByRole("dialog").getByLabel("Nom de la catégorie").fill("Épices");
    await cliquer(p.getByRole("dialog").getByRole("button", { name: "Enregistrer" }));
    await see(p.getByText("Épices"));
  });
  await check("un nouveau client s'enregistre", async () => {
    await open("/clients/nouveau");
    await p.fill("#customer-nom", "Kadiatou Sow");
    await enregistrer();
    await p.waitForURL((url) => !url.pathname.endsWith("/nouveau"), { timeout: 15_000 });
    await open("/clients?q=kadiatou");
    await see(p.getByText("Kadiatou Sow"));
  });
  await check("sa fiche s'ouvre, et on change son quartier", async () => {
    await cliquer(p.getByRole("link", { name: /Kadiatou Sow/ }));
    await see(p.getByRole("heading", { name: "Kadiatou Sow" }));
    await modifier();
    await p.waitForSelector("#customer-quartier", { timeout: 15_000 });
    await p.fill("#customer-quartier", "Ratoma");
    await enregistrer();
    await see(p.getByText("Ratoma"));
  });
  await check("un nouveau fournisseur s'enregistre", async () => {
    await open("/fournisseurs/nouveau");
    await p.fill("#supplier-nom", "Diallo et frères");
    await enregistrer();
    await p.waitForURL((url) => !url.pathname.endsWith("/nouveau"), { timeout: 15_000 });
    await open("/fournisseurs");
    await see(p.getByText("Diallo et frères"));
  });
  await check("sa fiche s'ouvre, et on change son quartier", async () => {
    await cliquer(p.getByRole("link", { name: /Diallo et frères/ }));
    await see(p.getByRole("heading", { name: "Diallo et frères" }));
    await modifier();
    await p.waitForSelector("#supplier-quartier", { timeout: 15_000 });
    await p.fill("#supplier-quartier", "Madina");
    await enregistrer();
    await see(p.getByText("Madina", { exact: true }));
  });

  console.log("\nLe reste, réseau coupé");
  await check("modifier une dépense : 65 000", async () => {
    await open("/depenses/fiche?id=e-1");
    await modifier();
    await p.waitForURL(/\/depenses\/fiche\/modifier\?id=e-1/, { timeout: 15_000 });
    await p.fill("#depense-montant", "65000");
    await cliquer(bouton("Enregistrer"));
    await p.waitForURL((url) => !url.pathname.endsWith("/modifier"), { timeout: 15_000 });
    await open("/depenses/fiche?id=e-1");
    await see(p.getByText(/65\s000/));
  });
  await check("annuler une dépense : elle est marquée annulée", async () => {
    await open("/depenses/fiche?id=e-2");
    await cliquer(bouton("Annuler la dépense"));
    await p.fill("#motif-depense", "Saisie deux fois");
    await cliquer(bouton("Annuler cette dépense"));
    await see(p.getByText(/Saisie deux fois/));
  });
  await check("annuler un mouvement de stock", async () => {
    await open("/stock/mouvements/fiche?id=m-1");
    await cliquer(bouton("Annuler ce mouvement"));
    await p.fill("#reverse-motif", "Erreur de saisie");
    await cliquer(bouton("Créer le mouvement inverse"));
    await bouton("Annuler ce mouvement").waitFor({ state: "detached", timeout: 10_000 });
  });
  await check("commencer un inventaire et compter un produit", async () => {
    await open("/stock/inventaires");
    await cliquer(bouton("Nouvel inventaire"));
    await p.waitForURL(/\/stock\/inventaires\/fiche\?id=/, { timeout: 15_000 });
    await cliquer(bouton(/Choisir un produit|Produit/));
    await cliquer(
      p.getByRole("dialog").getByRole("button", { name: new RegExp(PRODUIT) }),
    );
    await p.fill("#count-quantity", "30");
    await cliquer(bouton("Ajouter"));
    await see(p.getByLabel(`Quantité comptée de ${PRODUIT}`));
  });
  await check("après un rechargement, le comptage est toujours là", async () => {
    await p.reload({ timeout: 15_000 });
    await see(p.getByLabel(`Quantité comptée de ${PRODUIT}`));
  });
  await check("le valider : stock ajusté, en attente d'envoi", async () => {
    await cliquer(bouton("Valider l'inventaire"));
    await cliquer(bouton("Valider et ajuster le stock"));
    await see(p.getByText("Inventaire validé · stock ajusté."));
    await open("/stock/inventaires");
    await see(p.getByText(/Inventaire sur ce téléphone/));
  });
  await check("traiter une vente « À vérifier »", async () => {
    await open("/ventes/a-verifier");
    await cliquer(bouton(/Traiter/));
    await cliquer(bouton("Marquer comme vérifiée"));
    await p
      .getByText("Cette vente a fait passer le stock sous zéro.")
      .first()
      .waitFor({ state: "detached", timeout: 10_000 });
  });
  for (const path of ["/plus", "/reglages"]) {
    await check(`${path} (jamais visitée) s'ouvre`, async () => {
      await open(path);
      await see(p.locator("main"));
    });
  }
  await check("une page impossible à garder dit « besoin d'Internet »", async () => {
    await open("/depenses/inconnu-123/historique");
    await see(p.getByText(/besoin d.Internet/));
  });

  console.log("\nInternet revient");
  await check("tout part, dans l'ordre où ça a été fait", async () => {
    const envoyes = [];
    await context.route("**/api/sync/**", (route) => {
      let data;
      if (route.request().url().includes("/push")) {
        const { operations } = route.request().postDataJSON();
        envoyes.push(...operations);
        data = {
          resultats: operations.map((op) => ({
            opId: op.opId,
            statut: "APPLIQUEE",
            erreur: null,
            code: null,
          })),
        };
      } else {
        data = routes["GET /api/v1/sync/pull"]()[1].data;
      }
      return route.fulfill({ json: { success: true, data, meta: {} } });
    });
    // Une page de l'application : c'est elle qui fait tourner l'envoi.
    await open("/synchronisation");
    await context.setOffline(false);
    const attendu = [
      "stock.exit",
      "purchase.create",
      "purchase.payment",
      "purchase.receive",
      "supplier.payment",
      "product.create",
      "product.update",
      "product.update",
      "category.create",
      "customer.create",
      "customer.update",
      "supplier.create",
      "supplier.update",
      "expense.update",
      "expense.cancel",
      "stock.reverse",
      "inventory.record",
      "anomaly.resolve",
    ];
    const recu = () =>
      envoyes.map((op) => op.type).filter((type) => attendu.includes(type));
    for (let i = 0; recu().length < attendu.length && i < 90; i += 1) {
      if (i === 5) await p.evaluate(() => window.dispatchEvent(new Event("online")));
      await p.waitForTimeout(1_000);
    }
    if (recu().join() !== attendu.join()) throw new Error(`reçu : ${recu().join()}`);
    if (envoyes.some((op) => "local" in op))
      throw new Error("`local` est parti au serveur");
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

/**
 * Ajout rapide, de bout en bout, sur un build de production, avec la vraie API et la base PostgreSQL
 * de TEST (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/ajout-rapide.mjs
 *
 * Patron : ajouter un produit (mesure « photo → en stock »), le vendre, ajouter du stock, compléter.
 * Vendeur : aucun champ de prix, produit « à compléter », création pendant une vente (mesure « code
 * inconnu → créé → vendu »), puis création sans Internet qui part au retour du réseau.
 * Aucun débordement horizontal à 390, 820 et 1440 px, en clair et en sombre.
 * Captures dans SHOTS_DIR (facultatif).
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const WEB_DIR = process.cwd();
const API_DIR = resolve(process.env.API_DIR ?? join(WEB_DIR, "..", "boutique-api"));
const API_ENTRY = process.env.API_ENTRY ?? join(API_DIR, ".e2e-dist", "main.js");
const DB =
  process.env.TEST_DB ?? "postgresql://boutique:boutique@localhost:5433/boutique_test";
if (!DB.includes("boutique_test"))
  throw new Error("Seule la base de TEST peut être vidée.");
const API_PORT = 3977;
const WEB_PORT = 3978;
const BASE = `http://localhost:${WEB_PORT}`;
import { mkdirSync } from "node:fs";
const SHOTS = process.env.SHOTS_DIR;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ADMIN_PWD = "admin-pass-2026";
const VENDEUR_PWD = "vendeur-pass-2026";

process.env.DATABASE_URL = DB;
process.env.DIRECT_URL = DB;
const apiRequire = createRequire(join(API_DIR, "package.json"));
const { PrismaClient } = apiRequire("@prisma/client");
const bcrypt = apiRequire("bcrypt");
const prisma = new PrismaClient({ datasourceUrl: DB });
const dir = process.env.PLAYWRIGHT_DIR;
const { chromium } = await import(
  dir ? pathToFileURL(join(dir, "index.mjs")).href : "playwright"
);

async function seed() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "boutiques" CASCADE');
  const boutique = await prisma.boutique.create({
    data: { nom: "Essai ajout rapide", email: "essai@example.com" },
  });
  const hash = (pwd) => bcrypt.hash(pwd, 4);
  await prisma.user.createMany({
    data: [
      {
        boutiqueId: boutique.id,
        nom: "Patron",
        identifiant: "622000111",
        passwordHash: await hash(ADMIN_PWD),
        role: "ADMIN",
      },
      {
        boutiqueId: boutique.id,
        nom: "Mamadou",
        identifiant: "622000333",
        passwordHash: await hash(VENDEUR_PWD),
        role: "VENDEUR",
      },
    ],
  });
  await prisma.unit.createMany({
    data: [
      {
        id: "00000000-0000-4000-8000-0000000000a1",
        boutiqueId: boutique.id,
        code: "PIECE",
        nom: "pièce",
      },
      {
        id: "00000000-0000-4000-8000-0000000000a2",
        boutiqueId: boutique.id,
        code: "KG",
        nom: "kilo",
        decimale: true,
      },
    ],
  });
  await prisma.product.create({
    data: {
      id: "00000000-0000-4000-8000-00000000d001",
      boutiqueId: boutique.id,
      unitId: "00000000-0000-4000-8000-0000000000a1",
      nom: "Eau",
      prixVente: 1000n,
      coutRevient: 400n,
    },
  });
}

const procs = [];
function start(command, args, options) {
  const proc = spawn(command, args, options);
  procs.push(proc);
}
async function stopAll() {
  for (const proc of procs) {
    if (proc.exitCode !== null || proc.signalCode !== null) continue;
    const gone = new Promise((done) => proc.once("exit", done));
    proc.kill();
    await gone;
  }
}
async function waitFor(url, label) {
  for (let i = 0; i < 80; i += 1) {
    if (
      await fetch(url).then(
        (r) => r.status < 500,
        () => false,
      )
    )
      return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${label} ne démarre pas`);
}

let failures = 0;
let lastPage = null;
async function step(label, action) {
  try {
    await action();
    console.log(`  ✓ ${label}`);
  } catch (error) {
    failures += 1;
    if (lastPage !== null) {
      const text = await lastPage
        .evaluate(() => document.body.innerText.slice(0, 300))
        .catch(() => "");
      console.log(`      [page] ${lastPage.url()} :: ${text.replace(/\s+/g, " ")}`);
    }
    console.log(
      `  ✗ ${label}\n      ${String(error.message ?? error)
        .split("\n")
        .slice(0, 5)
        .join("\n      ")}`,
    );
    throw error;
  }
}
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

/** L'API limite la connexion à 5 par minute et par adresse : on espace les essais. */
const loginTimes = [];
async function waitForLoginSlot() {
  const now = Date.now();
  while (loginTimes.length > 0 && now - loginTimes[0] > 61_000) loginTimes.shift();
  if (loginTimes.length >= 5) {
    await new Promise((done) => setTimeout(done, 61_000 - (now - loginTimes[0])));
    loginTimes.shift();
  }
  loginTimes.push(Date.now());
}

async function login(page, identifiant, motDePasse) {
  await page.goto(`${BASE}/connexion`);
  await page.fill("#identifiant", identifiant);
  await page.fill("#motDePasse", motDePasse);
  await page.getByRole("button", { name: /connecter|entrer|connexion/i }).click();
}

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = async (page, name) => {
  if (SHOTS) await page.waitForTimeout(800);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};
const stockOf = async (nom) => {
  const p = await prisma.product.findFirst({ where: { nom } });
  if (p === null) return null;
  const row = await prisma.productStock.findUnique({ where: { productId: p.id } });
  return row === null ? 0 : Number(row.quantite.toString());
};

async function open(browser, width, scheme, identifiant, motDePasse) {
  const height = width < 768 ? 800 : 900;
  const ctx = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
  });
  const page = await ctx.newPage();
  lastPage = page;
  await waitForLoginSlot();
  await login(page, identifiant, motDePasse);
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20_000 });
  return { ctx, page };
}

/** Patron : ajouter, vendre, ajouter du stock, compléter. Mesure « photo → en stock ». */
async function patron(browser) {
  const { ctx, page } = await open(browser, 390, "light", "622000111", ADMIN_PWD);
  await step("patron : « Ajouter un produit » est dans Produits", async () => {
    await page.goto(`${BASE}/produits`);
    await page.getByRole("link", { name: /Ajouter un produit vite/ }).click();
    await page.waitForURL(/\/produits\/ajouter/);
    await page.getByLabel(/Nom du produit/).waitFor();
  });
  await step(
    "patron : photo → en stock en moins de 60 s, avec prix de vente",
    async () => {
      const t0 = Date.now();
      await page
        .setInputFiles('input[type="file"] >> nth=0', {
          name: "photo.png",
          mimeType: "image/png",
          buffer: makeTinyPng(),
        })
        .catch(() => undefined);
      await page.getByLabel(/Nom du produit/).fill("Jus de mangue");
      await page.getByLabel(/Combien j'en ai/).fill("12");
      await page.getByLabel(/Prix de vente/).fill("5000");
      await shot(page, "ajouter-produit-patron");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page
        .getByRole("heading", { name: /« Jus de mangue » est ajouté/ })
        .waitFor({ timeout: 15_000 });
      const seconds = (Date.now() - t0) / 1000;
      console.log(
        `      ⏱ photo → en stock : ${seconds.toFixed(1)} s (hors prise de vue)`,
      );
      check(seconds < 60, "trop long");
      check((await stockOf("Jus de mangue")) === 12, "stock attendu 12");
      await shot(page, "produit-ajoute");
    },
  );
  await step("patron : « Vendre maintenant » met le produit au panier", async () => {
    await page.getByRole("link", { name: "Vendre maintenant" }).click();
    await page.waitForURL(/\/vente/);
    await page.getByText("Jus de mangue").first().waitFor({ timeout: 15_000 });
  });
  await step("patron : un produit au même nom propose d'ajouter du stock", async () => {
    await page.goto(`${BASE}/produits/ajouter`);
    await page.getByRole("radio", { name: "pièce" }).waitFor();
    await page.getByLabel(/Nom du produit/).fill("jus de mangue");
    await page.getByLabel(/Combien j'en ai/).fill("1");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.getByText(/existe déjà/).waitFor();
    await page.getByRole("button", { name: "Ajouter du stock à ce produit" }).click();
    await page.getByLabel(/Combien en est-il arrivé/).waitFor({ timeout: 15_000 });
  });
  await step(
    "patron : « Ajouter du stock » avec le prix payé crée un achat arrivé et payé",
    async () => {
      await page.getByLabel(/Combien en est-il arrivé/).fill("10");
      await page.getByLabel(/Prix payé/).fill("3000");
      await shot(page, "ajouter-stock");
      await page.getByRole("button", { name: "Ajouter au stock" }).click();
      await page.getByText("Le stock est ajouté.").waitFor({ timeout: 15_000 });
      check((await stockOf("Jus de mangue")) === 22, "stock attendu 22");
      const achats = await prisma.purchase.count({ where: { origine: "AJOUT_RAPIDE" } });
      check(achats === 1, "un achat « ajout rapide » attendu");
    },
  );
  await step("patron : plusieurs produits à la suite, avec résumé", async () => {
    await page.goto(`${BASE}/produits/ajouter`);
    await page.getByRole("radio", { name: "pièce" }).waitFor();
    await page.getByLabel("Plusieurs produits à la suite").check();
    for (const nom of ["Savon vert", "Savon bleu"]) {
      await page.getByLabel(/Nom du produit/).fill(nom);
      await page.getByLabel(/Combien j'en ai/).fill("5");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page.getByLabel(/Nom du produit/).waitFor();
      await page.waitForFunction(
        () => document.querySelector("#quick-nom")?.value === "",
      );
    }
    await page.getByRole("button", { name: /Terminer \(2\)/ }).click();
    await page.getByRole("heading", { name: /2 produits ajoutés/ }).waitFor();
  });
  await step(
    "patron : « À compléter » liste les produits sans prix d'achat, puis les complète",
    async () => {
      await page.goto(`${BASE}/produits/a-completer`);
      await page.getByText("Savon vert").waitFor({ timeout: 15_000 });
      await shot(page, "a-completer");
      const row = page.locator("article", { hasText: "Savon vert" });
      await row.getByRole("button", { name: "Compléter" }).click();
      await row.getByLabel(/Prix d'achat/).fill("800");
      await row.getByLabel(/M'avertir quand il reste/).fill("3");
      await row.getByRole("button", { name: "Enregistrer" }).click();
      await page.getByText("Savon vert").waitFor({ state: "detached", timeout: 15_000 });
      await page.getByText("Savon bleu").waitFor();
    },
  );
  await step("patron : l'Accueil montre la ligne « À compléter »", async () => {
    await page.goto(`${BASE}/accueil`);
    await page.getByText("Produits à compléter").first().waitFor({ timeout: 15_000 });
  });
  await ctx.close();
}

function makeTinyPng() {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
    "base64",
  );
}

/** Vendeur : aucun prix, produit à compléter, création pendant une vente, puis sans Internet. */
async function vendeur(browser) {
  const { ctx, page } = await open(browser, 390, "light", "622000333", VENDEUR_PWD);
  await step("vendeur : l'écran n'a aucun champ de prix", async () => {
    await page.goto(`${BASE}/produits/ajouter`);
    await page.getByRole("radio", { name: "pièce" }).waitFor();
    check(
      (await page.getByLabel(/Prix de vente/).count()) === 0,
      "prix de vente visible",
    );
    await page.getByRole("button", { name: /Plus d'options/ }).click();
    check((await page.getByLabel(/Prix d'achat/).count()) === 0, "prix d'achat visible");
    await shot(page, "ajouter-produit-vendeur");
  });
  await step(
    "vendeur : ajoute un produit ; il est à compléter, sans prix d'achat",
    async () => {
      await page.getByLabel(/Nom du produit/).fill("Biscuit sucré");
      await page.getByLabel(/Combien j'en ai/).fill("20");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page
        .getByRole("heading", { name: /« Biscuit sucré » est ajouté/ })
        .waitFor({ timeout: 15_000 });
      const p = await prisma.product.findFirstOrThrow({
        where: { nom: "Biscuit sucré" },
      });
      check(
        p.aCompleter === true && p.coutConnu === false && p.prixAchat === 0n,
        "drapeaux attendus",
      );
      const entrees = await prisma.stockMovement.count({
        where: { productId: p.id, type: "ENTREE", motif: "STOCK_DE_DEPART" },
      });
      check(entrees === 1, "un stock de départ attendu");
    },
  );
  await step("vendeur : code inconnu → créé → vendu en moins de 60 s", async () => {
    await page.goto(`${BASE}/vente`);
    const t0 = Date.now();
    const search = page.getByRole("search").getByRole("textbox");
    await search.fill("Thé vert menthe");
    await page.getByRole("button", { name: /Créer « Thé vert menthe »/ }).click();
    await page.getByLabel(/Combien il en reste/).fill("6");
    await shot(page, "creer-pendant-vente");
    await page.getByRole("button", { name: "Ajouter et mettre au panier" }).click();
    await page
      .getByRole("button", { name: "Ajouter et mettre au panier" })
      .waitFor({ state: "detached", timeout: 15_000 });
    await page
      .getByRole("region", { name: /Panier/ })
      .getByText("Thé vert menthe")
      .waitFor({ timeout: 15_000 });
    console.log(
      `      ⏱ créé et mis au panier : ${((Date.now() - t0) / 1000).toFixed(1)} s`,
    );
    check((await stockOf("Thé vert menthe")) === 6, "stock attendu 6");
  });
  await step(
    "vendeur : sans Internet, crée un produit ; il part au retour du réseau",
    async () => {
      await page.goto(`${BASE}/vente`);
      await page.waitForLoadState("networkidle");
      await ctx.setOffline(true);
      const search = page.getByRole("search").getByRole("textbox");
      await search.fill("Sucre hors ligne");
      await page.getByRole("button", { name: /Créer « Sucre hors ligne »/ }).click();
      await page.getByLabel(/Combien il en reste/).fill("4");
      await page.getByRole("button", { name: "Ajouter et mettre au panier" }).click();
      await page.waitForTimeout(3000);
      const t1 = Date.now();
      await page
        .getByRole("button", { name: "Ajouter et mettre au panier" })
        .waitFor({ state: "detached", timeout: 60_000 });
      console.log(
        `      ⏱ hors ligne, fenêtre fermée après ${((Date.now() - t1) / 1000 + 3).toFixed(1)} s`,
      );
      await page
        .getByRole("region", { name: /Panier/ })
        .getByText("Sucre hors ligne")
        .waitFor({ timeout: 15_000 });
      check(
        (await stockOf("Sucre hors ligne")) === null,
        "ne doit pas être encore sur le serveur",
      );
      await ctx.setOffline(false);
      await page.reload();
      for (let i = 0; i < 60 && (await stockOf("Sucre hors ligne")) === null; i += 1) {
        await new Promise((r) => setTimeout(r, 1000));
      }
      check(
        (await stockOf("Sucre hors ligne")) === 4,
        "le produit n'est pas arrivé au serveur",
      );
      const doublons = await prisma.product.count({ where: { nom: "Sucre hors ligne" } });
      check(doublons === 1, "doublon");
    },
  );
  await step("vendeur : n'a pas accès à « À compléter »", async () => {
    await page.goto(`${BASE}/produits/a-completer`);
    await page.waitForTimeout(1500);
    check(
      (await page.getByRole("button", { name: "Compléter" }).count()) === 0,
      "liste visible",
    );
  });
  await ctx.close();
}

/** Aucun débordement horizontal, en clair et en sombre, aux trois largeurs. */
async function largeurs(browser, identifiant, motDePasse, urls) {
  for (const width of [390, 820, 1440]) {
    for (const scheme of ["light", "dark"]) {
      const { ctx, page } = await open(browser, width, scheme, identifiant, motDePasse);
      for (const url of urls) {
        await page.goto(`${BASE}${url}`);
        await page.waitForLoadState("networkidle");
        check(await noOverflow(page), `débordement sur ${url} à ${width} px (${scheme})`);
      }
      if (identifiant === "622000111" && width === 1440 && scheme === "dark")
        await shot(page, "bureau-sombre");
      await ctx.close();
    }
  }
}

async function run(browser) {
  await seed();
  await patron(browser);
  await vendeur(browser);
  await step("patron : pas de débordement à 390 / 820 / 1440 px, clair et sombre", () =>
    largeurs(browser, "622000111", ADMIN_PWD, [
      "/produits",
      "/produits/ajouter",
      "/produits/a-completer",
      "/vente",
    ]),
  );
  await step("vendeur : pas de débordement à 390 / 820 / 1440 px, clair et sombre", () =>
    largeurs(browser, "622000333", VENDEUR_PWD, [
      "/produits",
      "/produits/ajouter",
      "/vente",
    ]),
  );
}

try {
  await seed();
  start(process.execPath, [API_ENTRY], {
    cwd: process.env.API_CWD ?? API_DIR,
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(API_PORT),
      DATABASE_URL: DB,
      DIRECT_URL: DB,
      JWT_ACCESS_SECRET: "e2e-secret-e2e-secret-e2e-secret",
      WEB_ORIGIN: BASE,
      THROTTLE_LIMIT: "100000",
      SENTRY_DSN: "",
      SWAGGER_ENABLED: "false",
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  start(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(WEB_PORT)],
    {
      cwd: WEB_DIR,
      env: {
        ...process.env,
        NODE_ENV: "production",
        BACKEND_URL: `http://127.0.0.1:${API_PORT}`,
      },
      stdio: "ignore",
    },
  );
  await waitFor(`http://127.0.0.1:${API_PORT}/api/health`, "l'API");
  await waitFor(`${BASE}/connexion`, "le web");
  const browser = await chromium.launch();
  await run(browser);
  await browser.close();
} finally {
  await stopAll();
  await prisma.$disconnect();
}
console.log(failures === 0 ? "\nTout passe." : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);

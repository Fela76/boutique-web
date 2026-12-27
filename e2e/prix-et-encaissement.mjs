/**
 * Prix au panier et encaissement en espèces, plus les suggestions sur « Nouveau produit »
 * (boutique électronique), de bout en bout sur un build de production, avec la vraie API et la base
 * de TEST (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/prix-et-encaissement.mjs
 */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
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

/** Les deux boutiques : « électronique » (patron + vendeur) et « générale » (patron). */
const UNITES = [
  ["PIECE", "pièce", false],
  ["PAIRE", "paire", false],
  ["LOT", "lot", false],
  ["BOITE", "boîte", false],
  ["PAQUET", "paquet", false],
  ["CARTON", "carton", false],
  ["METRE", "mètre", true],
];
const CATEGORIES = ["Accessoires téléphone", "Audio", "Éclairage", "Divers"];

async function seed() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "boutiques" CASCADE');
  const hash = (pwd) => bcrypt.hash(pwd, 4);
  const electro = await prisma.boutique.create({
    data: { nom: "Essai électronique", profil: "ELECTRONIQUE", seuilParDefaut: 2 },
  });
  const general = await prisma.boutique.create({
    data: { nom: "Essai général", profil: "GENERAL" },
  });
  await prisma.user.createMany({
    data: [
      {
        boutiqueId: electro.id,
        nom: "Patron",
        identifiant: "622000111",
        passwordHash: await hash(ADMIN_PWD),
        role: "ADMIN",
      },
      {
        boutiqueId: electro.id,
        nom: "Mamadou",
        identifiant: "622000333",
        passwordHash: await hash(VENDEUR_PWD),
        role: "VENDEUR",
      },
      {
        boutiqueId: general.id,
        nom: "Patronne",
        identifiant: "622000222",
        passwordHash: await hash(ADMIN_PWD),
        role: "ADMIN",
      },
    ],
  });
  for (const shop of [electro, general]) {
    await prisma.unit.createMany({
      data: UNITES.map(([code, nom, decimale], index) => ({
        id: randomUUID(),
        boutiqueId: shop.id,
        code,
        nom,
        decimale,
        ordre: shop === electro ? index + 1 : 0,
      })),
    });
    await prisma.category.createMany({
      data: CATEGORIES.map((nom) => ({ id: randomUUID(), boutiqueId: shop.id, nom })),
    });
    // Un produit d’essai : sans lui, le catalogue de l’appareil n’est jamais « copié ».
    const piece = await prisma.unit.findFirstOrThrow({
      where: { boutiqueId: shop.id, code: "PIECE" },
    });
    await prisma.product.create({
      data: {
        id: randomUUID(),
        boutiqueId: shop.id,
        unitId: piece.id,
        nom: "Piles d’essai",
        prixVente: 2000n,
        coutRevient: 1000n,
      },
    });
    if (shop === electro) {
      // Comme « Nouveau produit » : aucun prix de vente, seulement des minimums (pièce et carton).
      const casque = await prisma.product.create({
        data: {
          id: randomUUID(),
          boutiqueId: shop.id,
          unitId: piece.id,
          nom: "Casque Bluetooth",
          prixMin: 80000n,
          prixMinGros: 75000n,
        },
      });
      await prisma.productPackaging.create({
        data: {
          id: randomUUID(),
          boutiqueId: shop.id,
          productId: casque.id,
          nom: "carton",
          quantiteBase: 12,
          prixMin: 1000000n,
          prixMinGros: 900000n,
        },
      });
    }
  }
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
    if (lastPage !== null && SHOTS)
      await lastPage
        .screenshot({ path: join(SHOTS, "echec.png") })
        .catch(() => undefined);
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

async function open(browser, width, scheme, identifiant, motDePasse) {
  const height = width < 768 ? 800 : 900;
  const ctx = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
  });
  const page = await ctx.newPage();
  lastPage = page;
  if (process.env.DEBUG_E2E) {
    page.on("response", (r) => {
      if (r.status() >= 400) console.log(`      [http ${r.status()}] ${r.url()}`);
    });
    page.on("console", (m) => {
      if (m.type() === "error") console.log(`      [console] ${m.text().slice(0, 200)}`);
    });
  }
  await waitForLoginSlot();
  await login(page, identifiant, motDePasse);
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20_000 });
  return { ctx, page };
}

const digits = (text) => text.replace(/\D/g, "");
const bodyText = (page) =>
  page.evaluate(() => document.body.innerText.replace(/\s/g, ""));

/** Patron « électronique » : nouveau produit avec suggestion, prix au panier, encaissement en un geste. */
async function parcours(browser, width) {
  const { ctx, page } = await open(browser, width, "light", "622000111", ADMIN_PWD);
  const label = `${width} px`;
  // Un nom et un prix par largeur : le second passage ne retombe pas sur « existe déjà ».
  const rapide = `Rallonge ${width} rapide`;
  const inconnu = `Zxqv ${width} inconnu`;
  const prix = width === 1440 ? 8000 : 9000;
  const prixTexte = `${prix}GNF`;

  await step(
    `${label} : « Nouveau produit » propose les noms et remplit la catégorie`,
    async () => {
      await page.goto(`${BASE}/produits/nouveau`);
      const nom = page.getByLabel(/Nom du produit/);
      await nom.waitFor();
      await nom.fill("char");
      await page.getByRole("option", { name: /Chargeur Samsung 25 W/ }).click();
      check((await nom.inputValue()) === "Chargeur Samsung 25 W", "nom non rempli");
      await page.getByText("Accessoires téléphone").first().waitFor({ timeout: 10_000 });
      check(await noOverflow(page), "débordement sur Nouveau produit");
      await shot(page, `nouveau-produit-${width}`);
    },
  );

  await step(
    `${label} : ajout rapide avec un prix, « Vendre maintenant » : le prix est au panier`,
    async () => {
      await page.goto(`${BASE}/produits/ajouter`);
      await page.getByLabel(/Nom du produit/).fill(rapide);
      await page.getByLabel(/Combien j'en ai/).fill("4");
      await page.locator("#quick-prix").fill("12000");
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page.getByRole("link", { name: "Vendre maintenant" }).click();
      await page.waitForURL(/\/vente/);
      await page.getByText(rapide).first().waitFor({ timeout: 15_000 });
      const text = await bodyText(page);
      check(text.includes("12000GNF"), "le prix 12 000 n'est pas au panier");
      check(
        (await page.getByRole("button", { name: /Mettre le prix/ }).count()) === 0,
        "« Mettre le prix » est encore là",
      );
      await shot(page, `panier-prix-rapide-${width}`);
    },
  );

  await step(
    `${label} : page Vendre, produit inconnu créé avec un prix : prix au panier et dans la fenêtre`,
    async () => {
      await page.goto(`${BASE}/vente`);
      await page.getByPlaceholder("Nom ou code-barres").fill(inconnu);
      await page
        .getByRole("button", { name: new RegExp(`Créer « ${inconnu} »`) })
        .click();
      await page.getByLabel(/Combien il en reste/).fill("2");
      await page.locator("#creer-prix").fill(String(prix));
      await page.getByRole("button", { name: "Ajouter et mettre au panier" }).click();
      // La ligne du panier n'existe qu'une fois la fenêtre refermée.
      const changer = page.getByRole("button", {
        name: new RegExp(`Changer le prix de ${inconnu}`),
      });
      await changer.waitFor({ timeout: 15_000 });
      check((await bodyText(page)).includes(prixTexte), "le prix n'est pas au panier");
      await changer.click();
      const dialog = page.getByRole("dialog");
      const champ = dialog.getByLabel(/^Prix de vente/);
      check(
        digits(await champ.inputValue()) === String(prix),
        "la fenêtre de prix est vide",
      );
      await dialog.getByRole("button", { name: "Fermer la fenêtre" }).click();
    },
  );

  await step(
    `${label} : Encaisser en espèces : le montant est déjà là, un clic valide`,
    async () => {
      await page.getByRole("button", { name: "Encaisser" }).click();
      await page.getByRole("heading", { name: "Encaisser" }).waitFor();
      const champ = page.getByLabel("Montant donné par le client (GNF)");
      check(
        digits(await champ.inputValue()) === String(prix),
        "montant espèces non prérempli",
      );
      const valider = page.getByRole("button", { name: /^Valider/ });
      check(await valider.isEnabled(), "« Valider la vente » est grisé");
      check(await noOverflow(page), "débordement sur Encaisser");
      await shot(page, `encaisser-${width}`);
      await valider.click();
      await page.getByText("Vente enregistrée").waitFor({ timeout: 15_000 });
      // La vente part au serveur peu après : on attend qu'elle soit arrivée.
      let total = null;
      for (let i = 0; i < 100 && total === null; i += 1) {
        const vente = await prisma.sale.findFirst({ where: { total: BigInt(prix) } });
        total = vente === null ? null : Number(vente.total);
        if (total === null) await page.waitForTimeout(500);
      }
      check(total === prix, "la vente n'est pas arrivée en base");
    },
  );

  await step(
    `${label} : produit avec minimums seulement : le minimum est au panier, le gros le baisse`,
    async () => {
      await page.goto(`${BASE}/vente`);
      await page.getByPlaceholder("Nom ou code-barres").fill("Casque");
      await page
        .getByRole("button", { name: "Ajouter Casque Bluetooth", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Ajouter Casque Bluetooth en carton de 12" })
        .click();
      const changer = page
        .getByRole("button", { name: /Changer le prix de Casque Bluetooth/ })
        .first();
      await changer.waitFor({ timeout: 15_000 });
      await page.waitForFunction(() =>
        document.body.innerText.replace(/\s/g, "").includes("1000000GNF"),
      );
      const detail = await bodyText(page);
      check(
        detail.includes("80000GNF"),
        "le minimum détail de la pièce n'est pas au panier",
      );
      check(
        detail.includes("1000000GNF"),
        "le minimum détail du carton n'est pas au panier",
      );
      check(
        (await page.getByRole("button", { name: /Mettre le prix/ }).count()) === 0,
        "« Mettre le prix » est encore là",
      );
      await page.getByRole("radio", { name: "Gros" }).click();
      await page.waitForFunction(() =>
        document.body.innerText.replace(/\s/g, "").includes("75000GNF"),
      );
      check(
        (await bodyText(page)).includes("900000GNF"),
        "le minimum gros du carton n'est pas au panier",
      );
      await page
        .getByRole("button", { name: /Changer le prix de Casque Bluetooth/ })
        .last()
        .click();
      const champ = page.getByRole("dialog").getByLabel(/^Prix de vente/);
      check(
        digits(await champ.inputValue()) === "75000",
        "la fenêtre n'est pas à 75 000",
      );
      await shot(page, `panier-minimum-${width}`);
    },
  );
  await step(
    `${label} : Nouveau produit, puis « Au panier » depuis la fiche, sans recharger`,
    async () => {
      const nom = `Écouteurs ${width} fiche`;
      await page.goto(`${BASE}/produits/nouveau`);
      await page.getByLabel(/Nom du produit/).fill(nom);
      await page.getByRole("button", { name: /Vendu par/ }).click();
      await page
        .getByRole("dialog", { name: "Vendu par" })
        .getByRole("button", { name: "pièce" })
        .click();
      const options = page.getByRole("button", { name: "Plus d'options" });
      if ((await options.count()) > 0) await options.click();
      await page.getByLabel(/Minimum détail d'1 pièce/).fill("20000");
      await page.getByRole("button", { name: "Enregistrer" }).click();
      await page.waitForURL(/\/produits\/fiche/, { timeout: 15_000 });
      // Navigation dans l'application, sans recharger la fenêtre.
      await page.getByRole("link", { name: "Au panier" }).click();
      await page.waitForURL(/\/vente/, { timeout: 15_000 });
      await page
        .getByRole("button", { name: new RegExp(`Changer le prix de ${nom}`) })
        .waitFor({ timeout: 15_000 });
      check(
        (await bodyText(page)).includes("20000GNF"),
        "le minimum 20 000 n'est pas au panier",
      );
      await shot(page, `fiche-au-panier-${width}`);
    },
  );
  await ctx.close();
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
  await parcours(browser, 1440);
  await parcours(browser, 390);
  await browser.close();
} finally {
  await stopAll();
  await prisma.$disconnect();
}
console.log(failures === 0 ? "\nTout passe." : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);

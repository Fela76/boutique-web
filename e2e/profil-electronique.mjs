/**
 * Profil de boutique « électronique et électroménager » (ADR 0013), de bout en bout, sur un build de
 * production, avec la vraie API et la base PostgreSQL de TEST (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/profil-electronique.mjs
 *
 * Boutique électronique : taper « char », choisir « Chargeur Samsung 25 W », catégorie remplie, ajouter,
 * vendre (390 et 1440 px) ; même parcours sans Internet ; puces « Vendu par » dans l’ordre du profil.
 * Boutique générale : aucune suggestion. Captures dans SHOTS_DIR (facultatif).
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
  }
}

const productOf = (nom) =>
  prisma.product.findFirst({ where: { nom }, include: { category: true } });
const stockOf = async (nom) => {
  const p = await productOf(nom);
  if (p === null) return null;
  const row = await prisma.productStock.findUnique({ where: { productId: p.id } });
  return row === null ? 0 : Number(row.quantite.toString());
};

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

/** Patron « électronique » : taper, choisir, ajouter, vendre ; à 390 et à 1440 px. */
async function electronique(browser, width, nom, categorie) {
  const { ctx, page } = await open(browser, width, "light", "622000111", ADMIN_PWD);
  const label = `${width} px`;
  await step(
    `${label} : les puces « Vendu par » suivent l'ordre du profil, pièce choisie`,
    async () => {
      await page.goto(`${BASE}/produits/ajouter`);
      await page.getByRole("radio", { name: "pièce" }).waitFor();
      const noms = await page
        .getByRole("radio")
        .evaluateAll((els) =>
          els.map((el) => el.getAttribute("aria-label") ?? el.textContent?.trim()),
        );
      check(
        JSON.stringify(noms.slice(0, 4)) ===
          JSON.stringify(["pièce", "paire", "lot", "boîte"]),
        `ordre des puces : ${noms}`,
      );
      check(
        await page.getByRole("radio", { name: "pièce" }).isChecked(),
        "pièce non choisie",
      );
    },
  );
  await step(`${label} : « char » propose des noms, sans déborder`, async () => {
    await page.getByLabel(/Nom du produit/).fill("char");
    await page.getByRole("listbox").waitFor();
    const count = await page.getByRole("option").count();
    check(count >= 1 && count <= 6, `${count} suggestions`);
    const hauteurs = await page
      .getByRole("option")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    check(
      hauteurs.every((h) => h >= 44),
      `zones trop petites : ${hauteurs}`,
    );
    check(await noOverflow(page), "débordement avec la liste ouverte");
    await shot(page, `suggestions-${width}`);
  });
  await step(
    `${label} : « ${nom} » remplit le nom et la catégorie, puis ajoute`,
    async () => {
      await page.getByLabel(/Nom du produit/).fill(nom.slice(0, 8));
      await page
        .getByRole("option", { name: new RegExp(nom.replace(/[()]/g, "\\$&")) })
        .click();
      check(
        (await page.getByLabel(/Nom du produit/).inputValue()) === nom,
        "nom non rempli",
      );
      await page.getByText(`Catégorie : ${categorie}`).waitFor();
      await page.getByLabel(/Combien j'en ai/).fill("3");
      await shot(page, `suggestion-choisie-${width}`);
      await page.getByRole("button", { name: "Ajouter", exact: true }).click();
      await page
        .getByRole("heading", { name: new RegExp(`« ${nom} » est ajouté`) })
        .waitFor({ timeout: 15_000 });
      const p = await productOf(nom);
      check(
        p !== null && p.category?.nom === categorie,
        `catégorie enregistrée : ${p?.category?.nom}`,
      );
      check((await stockOf(nom)) === 3, "stock attendu 3");
    },
  );
  await step(`${label} : puis vendre`, async () => {
    await page.getByRole("link", { name: "Vendre maintenant" }).click();
    await page.waitForURL(/\/vente/);
    await page.getByText(nom).first().waitFor({ timeout: 15_000 });
    await shot(page, `vente-${width}`);
  });
  await ctx.close();
}

/** Tablette (820 px), mode sombre : la liste reste lisible et ne déborde pas. */
async function tabletteSombre(browser) {
  const { ctx, page } = await open(browser, 820, "dark", "622000111", ADMIN_PWD);
  await step(
    "820 px, sombre : la liste de suggestions s’affiche sans déborder",
    async () => {
      await page.goto(`${BASE}/produits/ajouter`);
      await page.getByRole("radio", { name: "pièce" }).waitFor();
      // Le profil arrive avec la première copie des réglages sur l’appareil neuf : on attend qu’il soit là.
      await page.waitForFunction(
        () =>
          new Promise((done) => {
            const open = indexedDB.open("boutique");
            open.onerror = () => done(false);
            open.onsuccess = () => {
              const db = open.result;
              if (!db.objectStoreNames.contains("meta")) return done(false);
              const get = db.transaction("meta").objectStore("meta").getAll();
              get.onsuccess = () =>
                done(JSON.stringify(get.result).includes("ELECTRONIQUE"));
              get.onerror = () => done(false);
            };
          }),
        null,
        { timeout: 30_000, polling: 500 },
      );
      await page.getByLabel(/Nom du produit/).fill("ampoule");
      await page.getByRole("listbox").waitFor();
      check(await noOverflow(page), "débordement avec la liste ouverte");
      const fond = await page
        .getByRole("listbox")
        .evaluate((el) => getComputedStyle(el).backgroundColor);
      check(fond !== "rgb(255, 255, 255)", `fond blanc en mode sombre : ${fond}`);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Escape");
      check(
        (await page.getByRole("listbox").count()) === 0,
        "Échap n’a pas fermé la liste",
      );
      // Taper autre chose rouvre la liste.
      await page.getByLabel(/Nom du produit/).fill("ampoul");
      await page.getByRole("listbox").waitFor();
      await shot(page, "suggestions-820-sombre");
    },
  );
  await ctx.close();
}

/** Même parcours sans Internet, depuis l'écran de vente (la feuille « Créer ce produit »). */
async function horsLigne(browser) {
  const { ctx, page } = await open(browser, 390, "light", "622000333", VENDEUR_PWD);
  await step(
    "hors ligne : « Enceinte Bluetooth » suggérée, catégorie Audio, produit créé au retour du réseau",
    async () => {
      await page.goto(`${BASE}/vente`);
      await page.waitForLoadState("networkidle");
      // Comme le scénario hors-ligne : on coupe le réseau seulement quand l’appareil a tout gardé.
      await page.waitForFunction(
        async () => (await navigator.serviceWorker.getRegistration())?.active != null,
        null,
        { timeout: 20_000, polling: 300 },
      );
      await page
        .waitForFunction(
          () => document.documentElement.dataset.horsLigne === "pret",
          null,
          { timeout: 40_000 },
        )
        .catch(() => console.log("    (pas de signal « préchauffage terminé »)"));
      await page
        .waitForFunction(
          () => document.documentElement.dataset.donnees === "pretes",
          null,
          { timeout: 90_000 },
        )
        .catch(() => console.log("    (pas de signal « données gardées »)"));
      // La copie vient d’être écrite sur l’appareil : on rouvre l’écran pour qu’il la lise.
      await page.reload();
      await page.getByRole("search").getByRole("textbox").waitFor({ timeout: 30_000 });
      await ctx.setOffline(true);
      const search = page.getByRole("search").getByRole("textbox");
      await search.fill("Enceinte");
      await page.getByRole("button", { name: /Créer « Enceinte »/ }).click();
      const nom = page.getByLabel(/Nom du produit/);
      await nom.fill("enceinte blue");
      await page.getByRole("option", { name: /Enceinte Bluetooth/ }).click();
      await page.getByText("Catégorie : Audio").waitFor({ timeout: 10_000 });
      await page.getByLabel(/Combien il en reste/).fill("2");
      await page.getByRole("button", { name: "Ajouter et mettre au panier" }).click();
      await page
        .getByRole("button", { name: "Ajouter et mettre au panier" })
        .waitFor({ state: "detached", timeout: 60_000 });
      await page
        .getByRole("region", { name: /Panier/ })
        .getByText("Enceinte Bluetooth")
        .waitFor({ timeout: 15_000 });
      check(
        (await productOf("Enceinte Bluetooth")) === null,
        "ne doit pas être encore sur le serveur",
      );
      await ctx.setOffline(false);
      await page.reload();
      for (
        let i = 0;
        i < 60 && (await productOf("Enceinte Bluetooth")) === null;
        i += 1
      ) {
        await new Promise((r) => setTimeout(r, 1000));
      }
      const p = await productOf("Enceinte Bluetooth");
      check(
        p !== null && p.category?.nom === "Audio",
        `produit/catégorie arrivés : ${p?.category?.nom}`,
      );
      check((await stockOf("Enceinte Bluetooth")) === 2, "stock attendu 2");
    },
  );
  await ctx.close();
}

/** Boutique générale : aucune suggestion, comme avant. */
async function generale(browser) {
  const { ctx, page } = await open(browser, 390, "light", "622000222", ADMIN_PWD);
  await step("boutique générale : aucune suggestion, unités par nom", async () => {
    await page.goto(`${BASE}/produits/ajouter`);
    await page.getByRole("radio", { name: "pièce" }).waitFor();
    await page.getByLabel(/Nom du produit/).fill("chargeur sams");
    await page.waitForTimeout(1200);
    check(
      (await page.getByRole("listbox").count()) === 0,
      "une liste de suggestions est apparue",
    );
    check(
      (await page.getByRole("combobox").count()) === 0,
      "le champ est devenu un combobox",
    );
    const noms = await page
      .getByRole("radio")
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute("aria-label") ?? el.textContent?.trim()),
      );
    check(noms[0] === "pièce", `pièce attendue en premier : ${noms}`);
    await shot(page, "generale-sans-suggestion");
  });
  await ctx.close();
}

async function run(browser) {
  await seed();
  if (process.env.ONLY === "tablette") return tabletteSombre(browser);
  await electronique(browser, 390, "Chargeur Samsung 25 W", "Accessoires téléphone");
  await electronique(browser, 1440, "Ampoule LED 9 W", "Éclairage");
  await tabletteSombre(browser);
  await horsLigne(browser);
  await generale(browser);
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

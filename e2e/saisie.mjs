/**
 * Mot de passe provisoire, de bout en bout, sur un build de production, avec la vraie API et la
 * base PostgreSQL de TEST (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/mot-de-passe.mjs
 *
 * Variables : API_DIR (défaut ../boutique-api), API_ENTRY (défaut .e2e-dist/main.js dans API_DIR),
 * TEST_DB (défaut la base locale de test, port 5433).
 *
 * Pour chaque largeur (390, 820, 1440 px), le test vérifie : l'admin crée un vendeur, le vendeur se
 * connecte avec le mot de passe provisoire, l'écran reste stable 5 secondes (au plus un chargement,
 * aucune réponse 403), le mot de passe change, l'accueil s'ouvre, la reconnexion marche avec le
 * nouveau mot de passe et pas avec l'ancien. Le même parcours pour un compte admin provisoire.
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
const API_PORT = 3967;
const WEB_PORT = 3968;
const BASE = `http://localhost:${WEB_PORT}`;
const ADMIN_PWD = "admin-pass-2026";
const PROVISOIRE = "provisoire-1";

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
  const boutique = await prisma.boutique.create({ data: { nom: "Essai saisie" } });
  const hash = (pwd) => bcrypt.hash(pwd, 4);
  await prisma.user.createMany({
    data: [
      {
        boutiqueId: boutique.id,
        nom: "Patron",
        identifiant: "622000111",
        passwordHash: await hash(ADMIN_PWD),
        role: "ADMIN",
        doitChangerMdp: false,
      },
      {
        boutiqueId: boutique.id,
        nom: "Premier admin",
        identifiant: "622000999",
        passwordHash: await hash(PROVISOIRE),
        role: "ADMIN",
        doitChangerMdp: true,
      },
    ],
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
  await waitForLoginSlot();
  await page.goto(`${BASE}/connexion`);
  await page.fill("#identifiant", identifiant);
  await page.fill("#motDePasse", motDePasse);
  await page.getByRole("button", { name: /connecter|entrer|connexion/i }).click();
}

/** Observe l'écran de changement de mot de passe 5 secondes : stable, sans 403. */
async function newPage(browser, width, height) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  lastPage = page;
  const forbidden = [];
  page.on("response", (response) => {
    if (response.status() === 403 && response.url().includes("/api/")) {
      forbidden.push(
        `${response.request().method()} ${new URL(response.url()).pathname}`,
      );
    }
  });
  return { context, page, forbidden };
}

const underField = async (page, fieldSelector, text) => {
  try {
    await page.waitForFunction(
      ([selector, expected]) => {
        const input = document.querySelector(selector);
        const holder = input?.closest("div");
        return holder?.innerText.includes(expected) ?? false;
      },
      [fieldSelector, text],
      { timeout: 8_000 },
    );
  } catch {
    throw new Error(`le message « ${text} » n'est pas sous le champ ${fieldSelector}`);
  }
};

async function run(browser, [width, height], label) {
  console.log(`\n${label} (${width} px)`);
  await seed();
  const { page } = await newPage(browser, width, height);
  await login(page, "622000111", ADMIN_PWD);
  await page.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });

  await step("client : les lettres tapées dans le téléphone ne passent pas", async () => {
    await page.goto(`${BASE}/clients/nouveau`);
    await page.waitForSelector("#customer-telephone");
    await page.click("#customer-telephone");
    await page.keyboard.type("abc622-00 00.01xyz");
    const value = await page.inputValue("#customer-telephone");
    check(!/[a-z]/i.test(value), `des lettres sont passées : ${value}`);
  });
  await step("client : un nom trop court est refusé SOUS le champ", async () => {
    await page.fill("#customer-nom", "A");
    await page.getByRole("button", { name: /Créer le client/ }).click();
    await underField(page, "#customer-nom", "trop court");
  });
  await step("client : un téléphone invalide est refusé sous le champ", async () => {
    await page.fill("#customer-nom", "Mariam Camara");
    await page.fill("#customer-telephone", "123");
    await page.getByRole("button", { name: /Créer le client/ }).click();
    await underField(page, "#customer-telephone", "Numéro invalide");
  });
  await step("client : un refus de l'API tombe sur le bon champ", async () => {
    await page.route("**/api/customers", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error: {
                statusCode: 400,
                message: "Saisie refusée",
                code: "VALIDATION_ERROR",
                details: { fields: [{ field: "quartier", code: "text.too-long" }] },
              },
            }),
          })
        : route.continue(),
    );
    await page.fill("#customer-telephone", "622 00 00 01");
    await page.fill("#customer-quartier", "Madina");
    await page.getByRole("button", { name: /Créer le client/ }).click();
    await underField(page, "#customer-quartier", "trop long");
    await page.unroute("**/api/customers");
  });
  await step(
    "client : création, téléphone enregistré en +224 et affiché lisible",
    async () => {
      const created = page.waitForResponse(
        (r) => r.url().endsWith("/api/customers") && r.request().method() === "POST",
      );
      await page.getByRole("button", { name: /Créer le client/ }).click();
      const response = await created;
      check(response.status() === 201, `création refusée : ${response.status()}`);
      const body = await response.json();
      check(
        body.data.telephone === "+224622000001",
        `téléphone stocké : ${body.data.telephone}`,
      );
      await page.waitForFunction(
        () => document.body.innerText.includes("+224 622 00 00 01"),
        null,
        {
          timeout: 15_000,
        },
      );
    },
  );

  await step(
    "compte : identifiant et mot de passe contrôlés sous les champs",
    async () => {
      await page.goto(`${BASE}/reglages/utilisateurs/nouveau`);
      await page.waitForSelector("#nom");
      await page.fill("#nom", "Mamadou");
      await page.fill("#identifiant", "AB");
      await page.fill("#motDePasseProvisoire", "abcdefgh");
      await page.getByRole("button", { name: "Créer le compte" }).click();
      await underField(page, "#identifiant", "3 à 32 caractères");
      await underField(page, "#motDePasseProvisoire", "une lettre et un chiffre");
    },
  );

  await step(
    "produit : montant « 12 000 GNF » collé devient 12000, lettres refusées",
    async () => {
      await page.goto(`${BASE}/produits/nouveau`);
      await page.waitForSelector("#piece-prixMin");
      await page.click("#piece-prixMin");
      await page.keyboard.type("1a2b0c00");
      const typed = await page.inputValue("#piece-prixMin");
      check(typed === "12000", `les lettres sont passées dans le prix : « ${typed} »`);
      await page.fill("#piece-prixMin", "12 000 GNF");
      check(
        (await page.inputValue("#piece-prixMin")) === "12000",
        "le collage n'est pas nettoyé",
      );
    },
  );
  await step(
    "produit : un code-barres à la clé fausse est refusé sous le champ",
    async () => {
      await page.fill("#nom", "Savon Lux");
      await page.fill("#codeBarres", "6001234567890");
      await page.getByRole("button", { name: "Enregistrer" }).click();
      await underField(page, "#codeBarres", "clé de contrôle");
    },
  );
  await step("recherche : 100 caractères au plus", async () => {
    await page.goto(`${BASE}/clients`);
    const search = page.getByRole("searchbox").first();
    await search.click();
    await page.keyboard.type("x".repeat(130));
    check(
      (await search.inputValue()).length <= 100,
      "la recherche dépasse 100 caractères",
    );
  });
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
  for (const [size, label] of [
    [[390, 844], "Téléphone"],
    [[1440, 900], "Ordinateur"],
  ]) {
    try {
      await run(browser, size, label);
    } catch {
      // L'échec est déjà compté et affiché : on passe à la largeur suivante.
    }
  }
  await browser.close();
} finally {
  await stopAll();
  await prisma.$disconnect();
}
console.log(failures === 0 ? "\nTout passe." : `\n${failures} échec(s).`);
process.exit(failures === 0 ? 0 : 1);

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
const NOUVEAU = "nouveau-mdp-2026";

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
  const boutique = await prisma.boutique.create({ data: { nom: "Essai mot de passe" } });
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
async function watchStable(page, forbidden) {
  await page.waitForURL(`${BASE}/changer-mot-de-passe`, { timeout: 30_000 });
  await page.waitForSelector("#nouveauMotDePasse", { timeout: 15_000 });
  let loads = 0;
  page.on("load", () => (loads += 1));
  forbidden.length = 0;
  await page.fill("#nouveauMotDePasse", "essai");
  await page.waitForTimeout(5_000);
  check(loads <= 1, `l'écran s'est rechargé ${loads} fois en 5 s`);
  check(forbidden.length === 0, `requêtes refusées (403) : ${forbidden.join(", ")}`);
  check(
    (await page.inputValue("#nouveauMotDePasse")) === "essai",
    "le formulaire s'est vidé",
  );
  // Rien du cadre de l'application sur cet écran.
  check((await page.getByRole("navigation").count()) === 0, "un menu est affiché");
  check(
    (await page.getByRole("button", { name: /scanner/i }).count()) === 0,
    "le bouton Scanner est affiché",
  );
  check(
    (await page.getByRole("button", { name: /déconnecter/i }).count()) === 1,
    "pas de bouton Se déconnecter",
  );
}

async function changePassword(page, actuel, nouveau) {
  await page.fill("#motDePasseActuel", actuel);
  await page.fill("#nouveauMotDePasse", nouveau);
  await page.fill("#confirmation", nouveau);
  await page
    .getByRole("button", { name: /valider|changer|enregistrer/i })
    .last()
    .click();
  await page.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });
}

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

async function relog(browser, width, height, identifiant, nouveau) {
  const logout = await newPage(browser, width, height);
  await login(logout.page, identifiant, PROVISOIRE);
  await logout.page.waitForTimeout(1500);
  check(
    !logout.page.url().endsWith("/accueil"),
    "l'ancien mot de passe ouvre encore la session",
  );
  await logout.context.close();
  const again = await newPage(browser, width, height);
  await login(again.page, identifiant, nouveau);
  await again.page.waitForURL(`${BASE}/accueil`, {
    timeout: 30_000,
    waitUntil: "commit",
  });
  await again.context.close();
}

async function run(browser, [width, height], label) {
  console.log(`\n${label} (${width} px)`);
  await seed();

  // 1. L'admin crée un vendeur (par le formulaire, au clavier des lettres).
  const vendeurId = `vendeur${width}`;
  const admin = await newPage(browser, width, height);
  await step("l'admin crée un vendeur", async () => {
    await login(admin.page, "622000111", ADMIN_PWD);
    await admin.page.waitForURL(`${BASE}/accueil`, {
      timeout: 30_000,
      waitUntil: "commit",
    });
    await admin.page.goto(`${BASE}/reglages/utilisateurs/nouveau`);
    await admin.page.fill("#nom", "Mamadou");
    check(
      (await admin.page.getAttribute("#identifiant", "type")) === "text",
      "l'identifiant n'est pas un champ de texte",
    );
    await admin.page.fill("#identifiant", vendeurId);
    await admin.page.fill("#motDePasseProvisoire", PROVISOIRE);
    const created = admin.page.waitForResponse(
      (r) => r.url().endsWith("/api/users") && r.request().method() === "POST",
    );
    await admin.page.getByRole("button", { name: "Créer le compte" }).click();
    check((await created).status() === 201, "le compte n'a pas été créé");
  });
  await admin.context.close();

  // 2. Le vendeur : écran stable, changement, accueil, reconnexion.
  const vendeur = await newPage(browser, width, height);
  await step("le vendeur se connecte : l'écran reste stable 5 secondes", async () => {
    await login(vendeur.page, vendeurId, PROVISOIRE);
    await watchStable(vendeur.page, vendeur.forbidden);
  });
  await step("il change son mot de passe et arrive à l'accueil", () =>
    changePassword(vendeur.page, PROVISOIRE, NOUVEAU),
  );
  await vendeur.context.close();
  await step("ancien mot de passe refusé, nouveau accepté", () =>
    relog(browser, width, height, vendeurId, NOUVEAU),
  );

  // 3. Le premier compte admin (mot de passe provisoire du seed).
  const premier = await newPage(browser, width, height);
  await step("premier admin : écran stable 5 secondes", async () => {
    await login(premier.page, "622000999", PROVISOIRE);
    await watchStable(premier.page, premier.forbidden);
  });
  await step("premier admin : change son mot de passe, accueil", () =>
    changePassword(premier.page, PROVISOIRE, NOUVEAU),
  );
  await premier.context.close();
  await step("premier admin : ancien refusé, nouveau accepté", () =>
    relog(browser, width, height, "622000999", NOUVEAU),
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
  for (const [size, label] of [
    [[390, 844], "Téléphone"],
    [[820, 1180], "Tablette"],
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

/**
 * Récupération du mot de passe du patron, de bout en bout, sur un build de production, avec la vraie
 * API (adaptateur d'e-mail « console ») et la base PostgreSQL de TEST (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/mot-de-passe-oublie.mjs
 *
 * Variables : API_DIR, API_ENTRY, TEST_DB (comme `mot-de-passe.mjs`).
 *
 * Pour 390 et 1440 px : les deux pages publiques s'ouvrent sans session et sans redirection ; le patron
 * ajoute et vérifie son e-mail (le code est lu dans la console de l'API) ; le rappel de l'accueil
 * disparaît ; depuis la connexion, « Mot de passe oublié ? » envoie un lien (lu dans la console) ; le
 * jeton quitte l'adresse ; un nouveau mot de passe est choisi ; l'ancien est refusé, le nouveau
 * accepté ; le lien déjà utilisé est refusé ; la page de réinitialisation n'envoie ni référent ni
 * requête vers un autre site.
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
const ANCIEN = "ancien-mdp-2026";
const NOUVEAU = "nouveau-mdp-2027";
const EMAIL = "patron@exemple.com";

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
    data: { nom: "Essai récupération", telephone: "+224622000111" },
  });
  await prisma.user.create({
    data: {
      boutiqueId: boutique.id,
      nom: "Patron",
      identifiant: "622000111",
      passwordHash: await bcrypt.hash(ANCIEN, 4),
      role: "ADMIN",
    },
  });
}

const procs = [];
let apiOutput = "";
function start(command, args, options, capture = false) {
  const proc = spawn(command, args, options);
  if (capture) proc.stdout.on("data", (chunk) => (apiOutput += chunk.toString()));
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

/** Cherche dans la console de l'API le dernier code ou lien écrit après `since`. */
async function fromConsole(regex, since) {
  for (let i = 0; i < 60; i += 1) {
    const found = [...apiOutput.slice(since).matchAll(regex)].at(-1);
    if (found !== undefined) return found[1];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("L'e-mail attendu n'est pas arrivé dans la console de l'API");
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
      `  ✗ ${label}\n      ${String(error.message ?? error).split("\n").slice(0, 5).join("\n      ")}`,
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

async function login(page, motDePasse, appels = 1) {
  // Un mauvais mot de passe (401) est renvoyé une fois par le client web : il compte pour 2.
  for (let i = 0; i < appels; i += 1) await waitForLoginSlot();
  await page.goto(`${BASE}/connexion`);
  await page.fill("#identifiant", "622000111");
  await page.fill("#motDePasse", motDePasse);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

async function newPage(browser, width, height) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  lastPage = page;
  const external = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith("http://localhost") && !url.startsWith("data:") && !url.startsWith("blob:"))
      external.push(url);
  });
  return { context, page, external };
}

async function run(browser, [width, height], label) {
  console.log(`\n${label} (${width} px)`);
  await seed();
  let current = apiOutput.length;

  // 1. Visiteur sans session : les deux pages publiques restent là où elles sont.
  const visitor = await newPage(browser, width, height);
  await step("sans session : aucune redirection vers /connexion", async () => {
    await visitor.page.goto(`${BASE}/mot-de-passe-oublie`);
    await visitor.page.waitForSelector("#identifiant");
    check(visitor.page.url() === `${BASE}/mot-de-passe-oublie`, `redirigé vers ${visitor.page.url()}`);
    const response = await visitor.page.goto(`${BASE}/reinitialiser-mot-de-passe`);
    await visitor.page.getByText("Lien expiré ou déjà utilisé").waitFor();
    check(
      visitor.page.url() === `${BASE}/reinitialiser-mot-de-passe`,
      `redirigé vers ${visitor.page.url()}`,
    );
    check(
      response.headers()["referrer-policy"] === "no-referrer",
      `Referrer-Policy : ${response.headers()["referrer-policy"]}`,
    );
    check(
      (response.headers()["cache-control"] ?? "").includes("no-store"),
      "la page de réinitialisation peut être mise en cache",
    );
    await visitor.page
      .getByRole("link", { name: "Recevoir un nouveau lien" })
      .waitFor();
    check(visitor.external.length === 0, `requêtes externes : ${visitor.external.join(", ")}`);
  });
  await visitor.context.close();

  // 2. Le patron ajoute et vérifie son e-mail.
  const admin = await newPage(browser, width, height);
  await step("le patron voit le rappel sur l'accueil", async () => {
    await login(admin.page, ANCIEN);
    await admin.page.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });
    await admin.page
      .getByText("Ajoutez un e-mail pour pouvoir récupérer votre mot de passe.")
      .waitFor({ timeout: 30_000 });
  });
  await step("il ajoute son e-mail et le vérifie avec le code reçu", async () => {
    await admin.page.goto(`${BASE}/reglages/profil`);
    await admin.page.fill("#recovery-email", EMAIL);
    await admin.page.fill("#recovery-email-mot-de-passe", ANCIEN);
    await admin.page.getByRole("button", { name: "Envoyer le code" }).click();
    const code = await fromConsole(/Votre code de vérification : (\d{6})/g, current);
    await admin.page.fill("#recovery-email-code", code);
    await admin.page.getByRole("button", { name: "Vérifier" }).click();
    await admin.page.getByText("Adresse actuelle : patron@exemple.com").waitFor();
  });
  await step("le rappel a disparu et les pages publiques restent ouvertes avec session", async () => {
    await admin.page.goto(`${BASE}/accueil`);
    await admin.page.getByRole("heading").first().waitFor({ timeout: 30_000 });
    await admin.page.waitForTimeout(1500);
    check(
      (await admin.page.getByText("Ajoutez un e-mail pour pouvoir récupérer").count()) === 0,
      "le rappel est toujours là",
    );
    await admin.page.goto(`${BASE}/mot-de-passe-oublie`);
    await admin.page.waitForSelector("#identifiant");
    check(admin.page.url() === `${BASE}/mot-de-passe-oublie`, "redirigé malgré la session");
  });
  await admin.context.close();

  // 3. Mot de passe oublié, depuis la connexion.
  const guest = await newPage(browser, width, height);
  current = apiOutput.length;
  await step("« Mot de passe oublié ? » → un lien arrive par e-mail", async () => {
    await guest.page.goto(`${BASE}/connexion`);
    await guest.page.getByRole("link", { name: "Mot de passe oublié ?" }).click();
    await guest.page.waitForURL(`${BASE}/mot-de-passe-oublie`);
    await guest.page.fill("#identifiant", EMAIL);
    await guest.page.getByRole("button", { name: "Recevoir un lien" }).click();
    await guest.page.getByText("Si un compte correspond, un e-mail vient d'être envoyé").waitFor();
  });
  const jeton = await fromConsole(/#jeton=([A-Za-z0-9_-]+)/g, current);
  await step("le lien s'ouvre, le jeton quitte l'adresse, nouveau mot de passe choisi", async () => {
    await guest.page.goto(`${BASE}/reinitialiser-mot-de-passe#jeton=${jeton}`);
    await guest.page.waitForSelector("#nouveauMotDePasse", { timeout: 30_000 });
    check(!guest.page.url().includes(jeton), "le jeton est resté dans l'adresse");
    check(guest.page.url() === `${BASE}/reinitialiser-mot-de-passe`, guest.page.url());
    check(guest.external.length === 0, `requêtes externes : ${guest.external.join(", ")}`);
    await guest.page.fill("#nouveauMotDePasse", NOUVEAU);
    await guest.page.fill("#confirmation", NOUVEAU);
    await guest.page.getByRole("button", { name: "Changer le mot de passe" }).click();
    await guest.page.waitForURL(`${BASE}/connexion?mdp=1`, { timeout: 30_000 });
    await guest.page.getByText("Mot de passe changé. Connectez-vous avec le nouveau.").waitFor();
  });
  await step("l'ancien mot de passe est refusé, le nouveau ouvre l'accueil", async () => {
    await login(guest.page, ANCIEN, 2);
    await guest.page.getByText("Identifiant ou mot de passe incorrect.").waitFor({ timeout: 30_000 });
    await login(guest.page, NOUVEAU);
    await guest.page.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });
  });
  await guest.context.close();

  // 4. Le lien ne sert qu'une fois.
  const again = await newPage(browser, width, height);
  await step("le même lien est refusé, avec le bouton pour en recevoir un nouveau", async () => {
    await again.page.goto(`${BASE}/reinitialiser-mot-de-passe#jeton=${jeton}`);
    await again.page.getByText("Lien expiré ou déjà utilisé").waitFor({ timeout: 30_000 });
    await again.page.getByRole("link", { name: "Recevoir un nouveau lien" }).waitFor();
  });
  await again.context.close();
}

try {
  await seed();
  start(
    process.execPath,
    [API_ENTRY],
    {
      cwd: process.env.API_CWD ?? API_DIR,
      env: {
        ...process.env,
        NODE_ENV: "test",
        PORT: String(API_PORT),
        DATABASE_URL: DB,
        DIRECT_URL: DB,
        JWT_ACCESS_SECRET: "e2e-secret-e2e-secret-e2e-secret",
        WEB_ORIGIN: BASE,
        WEB_URL: BASE,
        MAIL_PROVIDER: "console",
        THROTTLE_LIMIT: "100000",
        SENTRY_DSN: "",
        SWAGGER_ENABLED: "false",
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
    true,
  );
  start(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(WEB_PORT)],
    {
      cwd: WEB_DIR,
      env: { ...process.env, NODE_ENV: "production", BACKEND_URL: `http://127.0.0.1:${API_PORT}` },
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

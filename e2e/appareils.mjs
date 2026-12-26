/**
 * Appareils, de bout en bout, sur un build de production, avec la vraie API et la base PostgreSQL de TEST
 * (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/appareils.mjs
 *
 * Le même vendeur se connecte sur deux navigateurs (deux installations) : A1 et A2. Les deux vendent
 * sans réseau en même temps : les numéros de reçu sont différents (A1-… / A2-…) avant et après l'envoi.
 * L'administrateur retire A2 : il est refusé avec un message clair, puis réactivé. Une réinstallation
 * (stockage vidé) donne un nouvel appareil ; se déconnecter ne change pas l'appareil.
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
const ADMIN_PWD = "admin-pass-2026";
const PRODUIT = "Savon Lux";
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
  const boutique = await prisma.boutique.create({ data: { nom: "Essai appareils" } });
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
        nom: "Mariam",
        identifiant: "622000333",
        passwordHash: await hash(VENDEUR_PWD),
        role: "VENDEUR",
        doitChangerMdp: false,
      },
    ],
  });
  const unit = await prisma.unit.create({
    data: { id: randomUUID(), boutiqueId: boutique.id, code: "PIECE", nom: "Pièce" },
  });
  const product = await prisma.product.create({
    data: {
      id: randomUUID(),
      boutiqueId: boutique.id,
      unitId: unit.id,
      nom: PRODUIT,
      prixVente: 5000n,
    },
  });
  await prisma.productStock.create({
    data: { productId: product.id, boutiqueId: boutique.id, quantite: 50 },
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

async function login(page, identifiant, motDePasse) {
  await page.goto(`${BASE}/connexion`);
  await page.fill("#identifiant", identifiant);
  await page.fill("#motDePasse", motDePasse);
  await page.getByRole("button", { name: /connecter|entrer|connexion/i }).click();
}

const devices = () => prisma.device.findMany({ orderBy: { code: "asc" } });

async function vendeurSession(browser, label) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  lastPage = page;
  await login(page, "622000333", VENDEUR_PWD);
  await page.waitForURL(/\/(accueil|vente)$/, { timeout: 30_000, waitUntil: "commit" });
  await page.waitForTimeout(2500);
  console.log(`    (${label} connecté)`);
  return { context, page };
}

/** Prépare le panier en ligne (le catalogue est alors sur l'appareil), puis vend sans réseau. */
async function sellOffline({ context, page }) {
  lastPage = page;
  await page.goto(`${BASE}/vente`);
  await page
    .getByRole("button", { name: new RegExp(PRODUIT) })
    .first()
    .click({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page
    .getByRole("button", { name: /Mettre le prix|Changer le prix/ })
    .first()
    .click({ timeout: 10_000 });
  const feuille = page.getByRole("dialog");
  await feuille.getByLabel(/^Prix de vente/).fill("5000");
  await feuille.getByRole("button", { name: "Appliquer ce prix" }).click();
  await feuille.waitFor({ state: "detached", timeout: 5_000 });
  await page.getByRole("button", { name: "Encaisser" }).click({ timeout: 10_000 });
  await page.getByRole("button", { name: "Exact" }).click({ timeout: 10_000 });
  await page.getByRole("button", { name: "Valider la vente" }).click({ timeout: 10_000 });
  await page.getByRole("button", { name: "Nouvelle vente" }).waitFor({ timeout: 15_000 });
  const text = await page.evaluate(() => document.body.innerText);
  const match = text.match(/\bA\d+-\d{6}\b/);
  check(match !== null, "aucun numéro A?-000000 sur le reçu : " + text.slice(0, 200));
  return match[0];
}

async function run(browser) {
  console.log("\nAppareils (téléphone)");
  await seed();
  let one;
  let two;
  await step(
    "le même vendeur sur deux navigateurs : deux appareils A1 et A2",
    async () => {
      one = await vendeurSession(browser, "navigateur 1");
      two = await vendeurSession(browser, "navigateur 2");
      const list = await devices();
      check(list.length === 2, `${list.length} appareil(s) au lieu de 2`);
      check(
        list.map((d) => d.code).join() === "A1,A2",
        "codes : " + list.map((d) => d.code),
      );
      check(
        list.every((d) => d.nom === "Téléphone de Mariam"),
        "nom automatique attendu",
      );
    },
  );
  let numeroOne;
  let numeroTwo;
  await step(
    "les deux vendent sans réseau : numéros A1-… et A2-… différents",
    async () => {
      numeroOne = await sellOffline(one);
      numeroTwo = await sellOffline(two);
      check(numeroOne !== numeroTwo, `même numéro ${numeroOne}`);
      check(
        numeroOne.slice(0, 2) !== numeroTwo.slice(0, 2),
        `même appareil : ${numeroOne} / ${numeroTwo}`,
      );
    },
  );
  await step("le retour du réseau envoie les ventes avec les mêmes numéros", async () => {
    await one.context.setOffline(false);
    await two.context.setOffline(false);
    let numeros = [];
    for (let i = 0; i < 40 && numeros.length < 2; i += 1) {
      await new Promise((r) => setTimeout(r, 1000));
      numeros = (await prisma.sale.findMany({ select: { numero: true } })).map(
        (s) => s.numero,
      );
    }
    check(numeros.length === 2, `${numeros.length} vente(s) reçue(s) par l'API`);
    check(
      [numeroOne, numeroTwo].every((n) => numeros.includes(n)),
      `numéros reçus ${numeros} ≠ ${numeroOne}, ${numeroTwo}`,
    );
  });

  const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const admin = await adminCtx.newPage();
  lastPage = admin;
  await login(admin, "622000111", ADMIN_PWD);
  await admin.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });
  await step("l'admin retire un appareil (avec confirmation)", async () => {
    await admin.goto(`${BASE}/reglages/equipe`);
    await admin
      .getByRole("button", { name: "Retirer", exact: true })
      .first()
      .click({ timeout: 15_000 });
    await admin.getByText(/sera déconnecté tout de suite/).waitFor({ timeout: 5000 });
    const done = admin.waitForResponse(
      (r) => r.url().includes("/api/devices/") && r.request().method() === "PATCH",
    );
    await admin.getByRole("button", { name: "Retirer l'appareil" }).click();
    check((await done).status() === 200, "le retrait a échoué");
    const list = await devices();
    check(list.filter((d) => !d.actif).length === 1, "un seul appareil doit être retiré");
  });
  const revoked = (await devices()).find((d) => !d.actif);
  const revokedPage = revoked.code === "A1" ? one : two;
  const keptPage = revoked.code === "A1" ? two : one;
  await step(
    "l'appareil retiré est déconnecté tout de suite, avec le motif",
    async () => {
      lastPage = revokedPage.page;
      await revokedPage.page.reload({ timeout: 20_000 }).catch(() => undefined);
      await revokedPage.page.waitForURL(/\/connexion\?appareil=1/, {
        timeout: 30_000,
        waitUntil: "commit",
      });
      await revokedPage.page
        .getByText("Cet appareil a été retiré par l'administrateur")
        .first()
        .waitFor({ timeout: 10_000 });
    },
  );
  await step("l'autre appareil continue de marcher", async () => {
    lastPage = keptPage.page;
    const messages = [];
    keptPage.page.on("console", (m) => m.type() === "error" && messages.push(m.text()));
    keptPage.page.on("pageerror", (e) => messages.push(String(e)));
    await keptPage.page.goto(`${BASE}/accueil`, { timeout: 20_000 });
    await keptPage.page.waitForTimeout(2000);
    const me = await keptPage.page.evaluate(() =>
      fetch("/api/auth/me").then((r) => r.status),
    );
    check(me === 200, `/auth/me répond ${me} ; ${messages.join(" | ").slice(0, 300)}`);
    check(
      !keptPage.page.url().includes("/connexion"),
      "renvoyé vers " + keptPage.page.url(),
    );
  });
  await step(
    "se reconnecter sur l'appareil retiré est refusé, message clair",
    async () => {
      lastPage = revokedPage.page;
      await login(revokedPage.page, "622000333", VENDEUR_PWD);
      await revokedPage.page
        .getByRole("alert")
        .filter({ hasText: "Cet appareil a été retiré" })
        .waitFor({ timeout: 15_000 });
      check(!revokedPage.page.url().includes("/accueil"), "connecté malgré le retrait");
    },
  );
  await step("l'admin le réactive : la connexion marche de nouveau", async () => {
    lastPage = admin;
    await admin.reload();
    await admin
      .getByRole("button", { name: "Réactiver", exact: true })
      .first()
      .click({ timeout: 15_000 });
    await admin.waitForTimeout(1500);
    check(
      (await devices()).every((d) => d.actif),
      "l'appareil devrait être actif",
    );
    lastPage = revokedPage.page;
    await login(revokedPage.page, "622000333", VENDEUR_PWD);
    await revokedPage.page.waitForURL(/\/(accueil|vente)$/, {
      timeout: 30_000,
      waitUntil: "commit",
    });
    {
      const l = await devices();
      check(
        l.length === 3,
        "la reconnexion ne doit pas créer d appareil : " +
          JSON.stringify(l.map((d) => [d.code, d.actif, d.installationId?.slice(0, 6)])),
      );
    }
  });
  await step("se déconnecter puis se reconnecter garde le même appareil", async () => {
    await keptPage.context.clearCookies();
    lastPage = keptPage.page;
    await login(keptPage.page, "622000333", VENDEUR_PWD);
    await keptPage.page.waitForURL(/\/(accueil|vente)$/, {
      timeout: 30_000,
      waitUntil: "commit",
    });
    check((await devices()).length === 3, "un appareil de plus après reconnexion");
  });
  await step("réinstaller (stockage vidé) donne un nouvel appareil A4", async () => {
    // La connexion est limitée à 5 essais par minute et par compte : on laisse passer la minute.
    await new Promise((r) => setTimeout(r, 65_000));
    const fresh = await vendeurSession(browser, "réinstallation");
    const list = await devices();
    check(
      list.length === 4 && list[3].code === "A4",
      "codes : " + list.map((d) => d.code),
    );
    await fresh.context.close();
  });
  await adminCtx.close();
  await one.context.close();
  await two.context.close();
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

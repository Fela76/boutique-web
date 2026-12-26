/**
 * Réglages de la boutique, de bout en bout, sur un build de production, avec la vraie API et la base
 * PostgreSQL de TEST (vidée au départ : jamais Neon).
 *
 *   # API : npx tsc -p tsconfig.build.json --outDir .e2e-dist --incremental false   (dans boutique-api)
 *   pnpm build && PLAYWRIGHT_DIR=… node e2e/reglages.mjs
 *
 * Pour 390, 820 et 1440 px, en clair et en sombre : l'admin parcourt chaque section, modifie, enregistre,
 * recharge la page et retrouve ses valeurs (profil, boutique + logo, reçu, paiements, apparence). Le
 * vendeur ne voit que Mon profil, Apparence et À propos. Un moyen de paiement désactivé est refusé.
 */
import { spawn } from "node:child_process";
import { deflateSync } from "node:zlib";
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
    data: { nom: "Essai réglages", email: "essai@example.com" },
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
  await prisma.unit.create({
    data: {
      id: "00000000-0000-4000-8000-0000000000a1",
      boutiqueId: boutique.id,
      code: "PIECE",
      nom: "pièce",
    },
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

// Un PNG rouge de 64 × 48 px fabriqué ici (zlib + CRC) : sert de logo à envoyer.
function makePng(width, height) {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(8 + data.length + 4);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), 8 + data.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.from(Array.from({ length: width }, () => [200, 30, 30]).flat()),
  ]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const LOGO_PNG = makePng(64, 48);

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function openSection(page, width, name) {
  if (width < 768) {
    await page.goto(`${BASE}/reglages`);
    await page
      .getByRole("link", { name: new RegExp(name) })
      .first()
      .click();
  } else {
    await page.goto(`${BASE}/reglages`);
    await page
      .getByRole("navigation", { name: "Sections des paramètres" })
      .getByRole("link", { name: new RegExp(name) })
      .click();
  }
  await page.waitForLoadState("networkidle");
}

async function save(page) {
  const done = page.waitForResponse(
    (r) =>
      /\/api\/(boutique|auth\/me)/.test(r.url()) &&
      r.request().method() !== "GET" &&
      r.request().method() !== "OPTIONS",
  );
  await page.getByRole("button", { name: "Enregistrer" }).click();
  check((await done).status() < 300, "l'enregistrement a échoué");
  await page.getByText("Enregistré").first().waitFor({ timeout: 10_000 });
}

async function adminParcours(browser, width, scheme) {
  const label = `${width} px, ${scheme === "dark" ? "sombre" : "clair"}`;
  const tag = `${width}${scheme[0]}`;
  // Un nom de personne ne contient pas de chiffre (règle de saisie) : on traduit le repère en lettres.
  const nameTag = tag.replace(/\d/g, (digit) => "abcdefghij"[Number(digit)]);
  const height = width < 768 ? 844 : width < 1200 ? 1100 : 900;
  const ctx = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
  });
  const page = await ctx.newPage();
  lastPage = page;
  await waitForLoginSlot();
  await login(page, "622000111", ADMIN_PWD);
  await page.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });

  console.log(`\nRéglages — ${label}`);
  await step("la liste montre les 7 sections", async () => {
    await page.goto(`${BASE}/reglages`);
    await page.waitForLoadState("networkidle");
    const list = page.getByRole("navigation", { name: "Sections des paramètres" });
    for (const name of [
      "Mon profil",
      "Ma boutique",
      "Reçu",
      "Ventes et paiements",
      "Équipe et appareils",
      "Apparence",
      "À propos",
    ]) {
      await list
        .getByRole("link", { name: new RegExp(name) })
        .waitFor({ timeout: 10_000 });
    }
    if (width >= 768) {
      check(
        /\/reglages\/profil$/.test(page.url()),
        "la première section ne s'ouvre pas à côté de la liste : " + page.url(),
      );
      await page.getByRole("heading", { name: "Mon profil" }).first().waitFor();
    } else {
      check(
        !/\/reglages\/.+/.test(page.url()),
        "téléphone : la liste seule doit s'afficher",
      );
    }
    check(await noOverflow(page), "débordement horizontal");
  });

  await step(
    "Mon profil : le nom change, enregistré, conservé après rechargement",
    async () => {
      await openSection(page, width, "Mon profil");
      check(
        (await page.getByRole("button", { name: "Enregistrer" }).count()) === 0,
        "« Enregistrer » visible sans changement",
      );
      await page.getByLabel("Nom complet").fill(`Patron ${nameTag}`);
      await save(page);
      await page.reload();
      await page.waitForLoadState("networkidle");
      check(
        (await page.getByLabel("Nom complet").inputValue()) === `Patron ${nameTag}`,
        "le nom n'est pas conservé",
      );
      check(await noOverflow(page), "débordement horizontal");
    },
  );

  await step(
    "Ma boutique : nom, slogan, ville et logo enregistrés et conservés",
    async () => {
      await openSection(page, width, "Ma boutique");
      await page.getByLabel("Slogan").fill(`Tout pour ${tag}`);
      await page.getByLabel("Ville").fill("Conakry");
      await page
        .locator('input[type="file"]')
        .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: LOGO_PNG });
      await page
        .locator('img[src^="data:image/jpeg"]:visible')
        .first()
        .waitFor({ timeout: 10_000 });
      await save(page);
      await page.reload();
      await page.waitForLoadState("networkidle");
      check(
        (await page.getByLabel("Slogan").inputValue()) === `Tout pour ${tag}`,
        "le slogan n'est pas conservé",
      );
      check(
        (await page.getByLabel("Ville").inputValue()) === "Conakry",
        "la ville n'est pas conservée",
      );
      await page.locator("main img, section img").first().waitFor({ timeout: 10_000 });
      check(await noOverflow(page), "débordement horizontal");
    },
  );

  await step("Reçu : l'aperçu suit en direct, le choix est conservé", async () => {
    await openSection(page, width, "Reçu");
    const preview = page.getByRole("region", { name: "Aperçu en direct" });
    await preview.getByText("Essai réglages").waitFor();
    await preview.getByText(`Tout pour ${tag}`).waitFor();
    await page.getByRole("switch", { name: "QR code" }).click();
    check(
      (await preview.locator('img[alt^="QR"]').count()) === 0,
      "le QR code reste dans l'aperçu",
    );
    await page.getByRole("radio", { name: "58 mm" }).click();
    await page.getByLabel("Message en bas du reçu").fill(`Merci ${tag}`);
    await preview.getByText(`Merci ${tag}`).waitFor();
    await save(page);
    await page.reload();
    await page.waitForLoadState("networkidle");
    check(
      (await page.getByRole("radio", { name: "58 mm" }).getAttribute("aria-checked")) ===
        "true",
      "58 mm non conservé",
    );
    check(
      (await page
        .getByRole("switch", { name: "QR code" })
        .getAttribute("aria-checked")) === "false",
      "QR non conservé",
    );
    check(await noOverflow(page), "débordement horizontal");
    // On remet le QR et 80 mm pour le tour suivant.
    await page.getByRole("switch", { name: "QR code" }).click();
    await page.getByRole("radio", { name: "80 mm" }).click();
    await save(page);
  });

  await step(
    "Ventes et paiements : Orange Money désactivé, refusé à l'encaissement, puis réactivé",
    async () => {
      await openSection(page, width, "Ventes et paiements");
      await page.getByRole("switch", { name: "Orange Money" }).click();
      await page.getByLabel("Numéro marchand").fill("622111111");
      await save(page);
      await page.reload();
      await page.waitForLoadState("networkidle");
      check(
        (await page
          .getByRole("switch", { name: "Orange Money" })
          .getAttribute("aria-checked")) === "false",
        "Orange Money non conservé",
      );
      const refused = await page.evaluate(async () => {
        const response = await fetch("/api/sales", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            lignes: [
              { productId: "00000000-0000-4000-8000-00000000d001", quantiteSaisie: 1 },
            ],
            paiements: [{ moyen: "ORANGE_MONEY", montant: 1000 }],
          }),
        });
        const body = await response.json();
        return { status: response.status, code: body?.error?.code };
      });
      check(
        refused.status === 422 && refused.code === "PAYMENT_METHOD_DISABLED",
        "vente Orange Money non refusée : " + JSON.stringify(refused),
      );
      await page.getByRole("switch", { name: "Orange Money" }).click();
      await save(page);
      check(await noOverflow(page), "débordement horizontal");
    },
  );

  await step("Équipe et appareils : utilisateurs et catégories", async () => {
    await openSection(page, width, "Équipe et appareils");
    await page
      .getByRole("link", { name: /Utilisateurs/ })
      .first()
      .waitFor();
    await page.getByRole("link", { name: /Catégories de produits/ }).waitFor();
    check(await noOverflow(page), "débordement horizontal");
  });

  await step("Apparence : thème et grande taille de texte, conservés", async () => {
    await openSection(page, width, "Apparence");
    await page.getByRole("radio", { name: "Grande" }).click();
    check(
      (await page.evaluate(() =>
        document.documentElement.getAttribute("data-text-size"),
      )) === "large",
      "taille non appliquée",
    );
    await page
      .getByRole("radio", { name: scheme === "dark" ? "Clair" : "Sombre" })
      .click();
    await page.reload();
    await page.waitForLoadState("networkidle");
    check(
      (await page.evaluate(() =>
        document.documentElement.getAttribute("data-text-size"),
      )) === "large",
      "taille non conservée",
    );
    const dark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    check(dark === (scheme !== "dark"), "thème non conservé");
    check(await noOverflow(page), "débordement horizontal avec le grand texte");
    await page.getByRole("radio", { name: "Normale" }).click();
    await page.getByRole("radio", { name: "Comme le téléphone" }).click();
  });

  if (width >= 768) {
    await step(
      "le bouton Scanner se déplace à la souris, reste dans la fenêtre et garde sa place",
      async () => {
        await page.goto(`${BASE}/accueil`);
        const bouton = page
          .getByRole("button", { name: "Scanner un produit" })
          .filter({ visible: true })
          .first();
        await bouton.waitFor({ timeout: 15_000 });
        const avant = await bouton.boundingBox();
        check(avant !== null, "bouton introuvable");
        await page.mouse.move(avant.x + avant.width / 2, avant.y + avant.height / 2);
        await page.mouse.down();
        await page.mouse.move(
          avant.x + avant.width / 2 - 300,
          avant.y + avant.height / 2 - 200,
          { steps: 8 },
        );
        await page.mouse.up();
        const apres = await bouton.boundingBox();
        check(
          Math.abs(apres.x - (avant.x - 300)) < 3 &&
            Math.abs(apres.y - (avant.y - 200)) < 3,
          `déplacé de ${apres.x - avant.x}, ${apres.y - avant.y} au lieu de -300, -200`,
        );
        check(
          (await page.getByRole("dialog").count()) === 0,
          "le scanner s'est ouvert après le glisser",
        );
        // Trop loin : il reste entièrement visible.
        await page.mouse.move(apres.x + 10, apres.y + 10);
        await page.mouse.down();
        await page.mouse.move(-500, -500, { steps: 6 });
        await page.mouse.up();
        const coin = await bouton.boundingBox();
        check(coin.x >= 0 && coin.y >= 0, "le bouton est sorti de la fenêtre");
        await page.reload();
        const garde = await page
          .getByRole("button", { name: "Scanner un produit" })
          .filter({ visible: true })
          .first()
          .boundingBox();
        check(
          Math.abs(garde.x - coin.x) < 3 && Math.abs(garde.y - coin.y) < 3,
          "place non gardée après rechargement",
        );
        // Un simple appui ouvre toujours le scanner.
        await page
          .getByRole("button", { name: "Scanner un produit" })
          .filter({ visible: true })
          .first()
          .click();
        await page.getByRole("dialog").waitFor({ timeout: 5_000 });
        await page.keyboard.press("Escape");
        await page.evaluate(() =>
          window.localStorage.removeItem("boutik.bouton-scanner"),
        );
      },
    );
  }

  await step("À propos : version, synchronisation, déconnexion", async () => {
    await openSection(page, width, "À propos");
    await page.getByText("Application", { exact: true }).first().waitFor();
    await page.getByRole("link", { name: /état de la synchronisation/i }).waitFor();
    await page.getByRole("button", { name: "Se déconnecter" }).waitFor();
    check(await noOverflow(page), "débordement horizontal");
  });
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/reglages-${tag}.png` });
  await ctx.close();
}

async function vendeurParcours(browser) {
  console.log("\nVendeur (390 px)");
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  lastPage = page;
  await waitForLoginSlot();
  await login(page, "622000333", VENDEUR_PWD);
  await page.waitForURL(`${BASE}/accueil`, { timeout: 30_000, waitUntil: "commit" });
  await step("ne voit que Mon profil, Apparence et À propos", async () => {
    await page.goto(`${BASE}/reglages`);
    const list = page.getByRole("navigation", { name: "Sections des paramètres" });
    await list.getByRole("link", { name: /Mon profil/ }).waitFor();
    check(
      (await list.getByRole("link").count()) === 3,
      "le vendeur voit " + (await list.getByRole("link").count()) + " sections",
    );
  });
  await step(
    "ne peut pas ouvrir « Ma boutique » par son adresse, ni modifier la boutique",
    async () => {
      await page.goto(`${BASE}/reglages/boutique`);
      await page.getByText("réservée à l’administrateur").waitFor({ timeout: 10_000 });
      const status = await page.evaluate(
        async () =>
          (
            await fetch("/api/boutique", {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ nom: "Pirate" }),
            })
          ).status,
      );
      check(status === 403, "le vendeur a pu modifier la boutique : " + status);
    },
  );
  await ctx.close();
}

async function run(browser) {
  await seed();
  for (const width of [390, 820, 1440]) {
    for (const scheme of ["light", "dark"]) await adminParcours(browser, width, scheme);
  }
  await vendeurParcours(browser);
  const audit = await prisma.auditLog.count({ where: { action: "boutique.update" } });
  check(audit >= 6, "l'audit n'a rien gardé : " + audit);
  console.log(`\n  ✓ le journal d'audit a gardé ${audit} modifications de la boutique`);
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

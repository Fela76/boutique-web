# Architecture — boutique-web

Document de référence complet : « Architecture technique — Application de gestion de boutique (V1) ». Ce fichier résume l'état réel du dépôt.

## Le proxy, pièce centrale

```
Navigateur ──/api/…──► app/api/[...chemin] (Next.js, serveur) ──Bearer──► boutique-api
                         └─ cookies httpOnly : boutique_token, boutique_refresh
```

- `POST /api/login` et `POST /api/auth/change-password` : handlers dédiés qui rangent les jetons en cookies et ne renvoient que l'utilisateur.
- Tout autre `/api/…` : relayé avec l'en-tête `Authorization`. Sur un 401, un seul renouvellement (partagé entre appels simultanés, `lib/auth/refresh-session.ts`), puis l'appel est rejoué.
- `/api/auth/refresh` et `/api/auth/login` ne sont pas joignables par le catch-all.
- `src/proxy.ts` (ex-middleware) renvoie vers `/connexion` une page demandée sans cookie de session.
- Conséquence : Next.js tourne en **serveur Node** (`output: "standalone"`), pas en fichiers statiques.

## Deux chemins pour les données

| Données                                | Chemin                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------- |
| Hors ligne (catalogue, vente, clients) | Dexie (`lib/offline/db.ts`) + file d'attente (`lib/offline/outbox.ts`) |
| En ligne seulement (rapports, comptes) | TanStack Query → `lib/api/client.ts` → proxy                           |

## Arborescence

```
src/
├── app/            routes ; (public)/connexion, (app)/… dans l'AppShell, api/ (proxy)
├── components/     ui/ (shadcn), shared/, layout/
├── features/       auth, dashboard, users (un dossier par domaine)
├── lib/            api/, auth/, offline/, format/, domain/
├── config/         navigation
├── i18n/           next-intl (messages/fr.json)
├── test/           renderWithProviders
└── proxy.ts        garde de navigation
```

## À venir

- Étape 2 : features `products`, `categories`, lecture des codes-barres.
- Étape 3 : feature `sales` (écran de vente écrivant dans Dexie + file).
- Étape 4 : Serwist (démarrage sans réseau), moteur de synchronisation, connexion hors ligne.

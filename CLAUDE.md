# CLAUDE.md — boutique-web

Frontend Next.js (PWA) de **Boutik**, application de gestion d'une boutique générale en Guinée (GNF, hors ligne, codes-barres). L'API est dans le dépôt voisin `boutique-api`. Règles reprises de SmartSMS : elles ne sont pas des suggestions.

## Commandes

| But                                | Commande                                                         |
| ---------------------------------- | ---------------------------------------------------------------- |
| Tout vérifier (types, lint, tests) | `pnpm check`                                                     |
| Lancer en développement            | `pnpm dev` (port 3011 ; l'API doit tourner sur 3010)             |
| Types de l'API                     | copier `../boutique-api/openapi.json` ici, puis `pnpm api:types` |
| Voir le design                     | `npx serve docs/design` puis ouvrir `Boutik v18.dc.html`         |

Commandes Claude Code du projet : `/tache <id>` (réaliser une tâche), `/verifier`, `/etat`.

## Où trouver quoi

- **Quoi faire, dans quel ordre** : `docs/roadmap.md`. Une session = une tâche.
- **À quoi ressemble chaque écran** : `docs/design/README.md` (jetons clair et sombre, trois largeurs, menus, route de chaque écran) et les prototypes validés `docs/design/Boutik v18.dc.html` (téléphone), `Boutik v18 sombre.dc.html` (sombre), `Boutik v19 desktop.dc.html` (tablette et ordinateur). Chercher avec `grep -n`, chaque fichier fait 440 Ko.
- **Ce que veut le commerçant** : `docs/reference/cahier-des-charges-v1.md` ; stories et règles RG-xx : `docs/reference/prd.md` ; architecture : `docs/reference/architecture-v1.md`.
- **Règles de saisie** : `docs/reference/regles-saisie.md` (mêmes règles que l'API ; exemples communs dans `regles-saisie.exemples.json`).
- **Règles de code** : `docs/coding-rules.md` ; décisions : `docs/adr/`.
- **Calculs métier** : `lib/domain/sale-totals.ts`, `lib/domain/packaging.ts` — copies exactes de l'API, à garder identiques (mêmes tests).
- **Hors ligne** : `lib/offline/db.ts` (Dexie, file d'attente). Une vente s'écrit dans Dexie et la file d'attente dans **une seule transaction**.

## Avant toute modification

1. Vérifier l'état réel dans `src/` : beaucoup d'écrans n'existent pas encore.
2. Ne jamais lire ni citer `.env.local`.
3. Un `pnpm add` ou un commit : demander d'abord.

## Règles non négociables

- **`any` interdit** ; pas de `foo!.bar`.
- Le navigateur n'appelle jamais l'API directement : `lib/api/client.ts` → proxy `/api/…`. Aucun `fetch` dans un composant.
- Un jeton ne va jamais dans `localStorage`, ni dans une réponse envoyée au navigateur.
- Un dossier `features/x` n'importe jamais depuis `features/y` (ESLint) ; le partagé va dans `components/shared/` ou `lib/`.
- Clés TanStack Query uniquement depuis `lib/api/query-keys.ts`.
- Toute réponse d'API est validée par un schéma zod.
- Textes de l'interface dans `messages/fr.json`, jamais en dur.
- Tout champ de saisie passe par le catalogue `lib/validation/` : `kind` sur `<Input>` pour guider la frappe, briques `field.*` ou `verdictOf` pour juger, message sous le champ. Jamais `type="number"`, jamais de règle écrite à la main.
- Couleurs par les jetons de `globals.css` (`bg-primary`, `text-muted-foreground`…), jamais de code couleur en dur.
- Montants, dates, téléphones par `lib/format`.
- Mobile d'abord, puis tablette et ordinateur : chaque écran tient sur 360 px, 820 px et 1280 px de large ; zones tactiles d'au moins 44 px.
- Chaque écran marche en clair **et** en sombre : uniquement des jetons, jamais `bg-white` ou `text-black`.
- Versions des dépendances épinglées sans `^` ; uniquement `pnpm`.
- 400 lignes maximum par fichier.
- Jamais `git commit --no-verify`, jamais de push forcé. Flux des branches : on part de `develop` mis à jour depuis GitHub (`git fetch`, puis `git merge --ff-only origin/develop`), on travaille sur une branche `feature/*` locale, rien n'est poussé avant le feu vert de l'utilisateur après ses tests ; alors la branche est fusionnée dans `develop`, et `develop` est poussé. `develop` est la branche de test principale. `main` ne reçoit que `develop`, avec l'accord explicite de l'utilisateur ; Vercel publie depuis `main`. Jamais de push direct d'un travail sur `main`.

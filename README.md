# boutique-web

Application web (PWA) de gestion de boutique — Next.js 16. Le navigateur n'appelle jamais l'API directement : il passe par le proxy `src/app/api/[...chemin]`, qui garde les jetons dans des cookies `httpOnly`.

- Règles de code : `docs/coding-rules.md` — **à lire avant toute modification**.
- Architecture : `docs/architecture.md` ; décisions : `docs/adr/`.

## Démarrer en local

Prérequis : Node.js 24, pnpm 10, et `boutique-api` lancée sur le port 3010.

```bash
pnpm install
cp .env.example .env.local      # BACKEND_URL=http://localhost:3010
pnpm dev                        # http://localhost:3011
```

## Commandes

| Commande         | Rôle                                                      |
| ---------------- | --------------------------------------------------------- |
| `pnpm dev`       | Serveur de développement (port 3011)                      |
| `pnpm check`     | Types, lint et tests : avant chaque commit                |
| `pnpm typecheck` | Vérification des types                                    |
| `pnpm lint`      | ESLint (dont la règle « pas d'import entre features »)    |
| `pnpm test`      | Tests Vitest (logique en Node, écrans en jsdom)           |
| `pnpm build`     | Construction de production                                |
| `pnpm api:types` | Régénère `src/lib/api/generated.ts` depuis `openapi.json` |

## Mettre à jour le contrat de l'API

Dans `boutique-api` : `npm run openapi:export`, puis copier `openapi.json` ici et lancer `pnpm api:types`. Si une permission a changé, `src/lib/auth/permissions.ts` ne compile plus tant que la liste n'est pas alignée : c'est voulu.

## Coder avec Claude Code

Le projet est prêt pour [Claude Code](https://docs.claude.com/en/docs/claude-code/overview). Dans le dossier du dépôt :

```bash
claude                 # Claude Code lit CLAUDE.md automatiquement
/etat                  # où en est le projet, quelle est la prochaine tâche
/tache C-05            # réalise la partie web d'une tâche de docs/roadmap.md
/verifier              # types, lint, tests et build avant un commit
```

Le design de référence est dans `docs/design/` (Boutik v18 clair et sombre, v19 tablette et ordinateur) : chaque écran s'y reproduit. Une tâche web commence quand sa partie API est fusionnée.

## État

Étape 1 faite : proxy et session par cookies, renouvellement partagé, connexion, changement de mot de passe provisoire, AppShell avec menu selon les permissions, indicateur de connexion, gestion des comptes, base locale Dexie (avec unités et conditionnements) et file d'attente (testées), couleurs du design v18 (clair et sombre). Calculs partagés avec l'API : `lib/domain/sale-totals.ts`, `lib/domain/packaging.ts`. Le reste suit `docs/roadmap.md` ; le Service Worker (Serwist) arrive à l'étape 5.

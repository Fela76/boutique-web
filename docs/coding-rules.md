# Règles de code — boutique-web

Consolidées depuis les `coding-rules` du frontend SmartSMS.

## Typage

- `tsconfig.json` : `strict`, `noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`.
- `any` et assertion non nulle (`!`) interdits (ESLint en erreur).
- Toute donnée venue du réseau est validée par zod à la frontière ; un schéma ne déclare que les champs affichés.

## Organisation

```
src/features/<domaine>/
├── api/          schémas zod + hooks (TanStack Query en ligne, Dexie hors ligne)
├── components/   écrans (<Nom>Screen.tsx) et leurs morceaux
├── hooks/
└── lib/
```

- Un feature n'importe jamais depuis un autre (ESLint `import/no-restricted-paths`, une zone générée par feature).
- Les pages de `src/app/` restent minces : elles importent un écran de `features/`.
- Composants de base dans `components/ui/` (convention shadcn), transverses dans `components/shared/`, cadre dans `components/layout/`.

## Données

- **En ligne** : `lib/api/client.ts` (`api.get`, `api.post`, `api.getPage`…), clés depuis `lib/api/query-keys.ts`.
- **Hors ligne** : base Dexie (`lib/offline/db.ts`). Une écriture locale et son opération de file (`enqueue`) se font dans la même transaction.
- Erreurs : brancher le comportement sur `ApiError.code`, jamais sur le texte du message.
- Filtres et pagination des listes dans l'URL (nuqs).

## Sécurité

- Les jetons vivent dans des cookies `httpOnly`, manipulés seulement par `app/api/**` et `src/proxy.ts`.
- `BACKEND_URL` n'a pas de préfixe `NEXT_PUBLIC_`.
- L'interface cache ce que le rôle ne permet pas (`can(user, permission)`), mais l'API décide.

## Interface

- Textes dans `messages/fr.json` (next-intl). Boutons d'au moins 44 px. Texte 16 px minimum.
- Montants « 125 000 GNF », dates jj/mm/aaaa, téléphones « +224 6xx xx xx xx » via `lib/format`.

## Tests

- `*.spec.ts` : logique, en environnement Node. `*.spec.tsx` : écrans, en jsdom, avec `renderWithProviders`.
- Base locale testée avec `fake-indexeddb`.

## Taille et Git

- 400 lignes par fichier, profondeur 4 (avertissements).
- Branche `feature/<sujet>` depuis `develop`, merge request avec intégration continue verte. Hook `pre-commit` : lint-staged + `tsc --noEmit`.

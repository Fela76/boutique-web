---
description: Réaliser une tâche de docs/roadmap.md (partie web)
argument-hint: <id de la tâche, ex. S-08>
---

Tu réalises la tâche **$ARGUMENTS** de `docs/roadmap.md`, **partie web seulement**.

1. **Lire** : la tâche dans `docs/roadmap.md` ; les stories et règles qu'elle cite dans `docs/reference/prd.md` ; `docs/coding-rules.md` ; `docs/design/README.md` (jetons, motifs, route de l'écran).
2. **Regarder le design** : chercher l'écran dans `docs/design/Boutik v18.dc.html` avec `grep -n` (le fichier est gros, ne pas le lire en entier) et reproduire sa structure, ses textes et ses états ; `Boutik v19 desktop.dc.html` pour la mise en page tablette et ordinateur, `Boutik v18 sombre.dc.html` pour les couleurs sombres. Utiliser les jetons de `globals.css`, jamais de couleur en dur.
3. **Vérifier l'API** : la partie API de la tâche doit être fusionnée. Lancer `pnpm api:types` après avoir copié `openapi.json` depuis `boutique-api`. Si une route manque, s'arrêter et me le dire.
4. **Vérifier** que la branche courante est `feature/$ARGUMENTS-…`. Sinon, proposer `git switch -c feature/$ARGUMENTS-<mot>` depuis `develop` et attendre mon accord.
5. **Proposer un plan court** : routes, composants, requêtes, textes à ajouter dans `messages/fr.json`, tests. Attendre mon accord.
6. **Coder** dans `features/<module>/` : schémas zod, hooks TanStack Query (clés de `lib/api/query-keys.ts`), composants. Réutiliser les composants partagés (liste avec filtres, liste déroulante avec recherche, en-tête, badge). Montants et dates par `lib/format`.
7. **Tester** : Vitest pour la logique et les schémas, puis `pnpm check`. Vérifier l'écran à 360, 820 et 1280 px de large, en clair et en sombre.
8. **Finir** : cocher la tâche dans `docs/roadmap.md`, me montrer le résumé et me proposer un message de commit. Ne pas committer sans mon accord.

Si le design et le PRD ne disent pas la même chose, s'arrêter et me poser la question.

---
description: Lancer toutes les vérifications avant un commit
---

Lance `pnpm check` (types, lint, tests), puis `pnpm build`. Si une vérification échoue, explique la cause et propose la correction ; ne contourne jamais une règle ESLint par un `eslint-disable` sans raison écrite. Termine par un tableau : vérification, résultat.

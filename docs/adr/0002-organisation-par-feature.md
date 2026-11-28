# 0002 — Organisation par feature, sans import croisé

**Statut** : accepté, 23/11/2026. Repris du frontend SmartSMS.

## Décision

Un dossier par domaine sous `src/features/`. Un feature n'importe jamais depuis un autre : ce qui est partagé remonte dans `components/shared/` ou `lib/`.

ESLint (`import/no-restricted-paths`) le vérifie avec une zone générée par feature. Un seul motif `features/*` ne suffit pas : il ne couvre que les dossiers, pas les fichiers qu'ils contiennent, et la règle ne se déclenche alors jamais.

## Conséquences

- Les domaines restent découplés quand le code grossit.
- Un nouveau dossier de feature est contrôlé automatiquement.

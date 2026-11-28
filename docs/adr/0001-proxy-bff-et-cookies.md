# 0001 — Proxy BFF et jetons en cookie `httpOnly`

**Statut** : accepté, 23/11/2026. Repris de l'ADR-0005 du frontend SmartSMS.

## Décision

Le navigateur appelle `/api/…` sur Next.js, jamais l'API. Les Route Handlers gardent le jeton d'accès et le jeton de renouvellement dans des cookies `httpOnly`, ajoutent l'en-tête `Authorization` et renouvellent la session sur un 401.

## Conséquences

- Un script injecté dans la page ne peut pas lire un jeton.
- L'URL de l'API reste hors du bundle ; l'API n'est pas exposée sur Internet ; pas de CORS ni de CSRF cross-origin.
- Next.js doit tourner en serveur Node.
- Le renouvellement partagé est en mémoire par processus : à revoir si le web passe à plusieurs instances.
- Hors ligne, le proxy n'est pas joignable : les écrans hors ligne lisent et écrivent dans IndexedDB, et la file part au retour du réseau.

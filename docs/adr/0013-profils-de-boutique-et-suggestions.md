# 0013 — Profils de boutique et suggestions de noms (web)

**Statut** : accepté, 26/12/2026. La décision d'ensemble (profils, colonnes `profil` et `ordre`, seed) est dans `boutique-api/docs/adr/0013-profils-de-boutique-et-suggestions.md` ; ce document décrit la partie web.

## Décision (web)

1. **Le profil vient de l'appareil** : `profil` arrive avec les réglages de la boutique (`GET /sync/pull`), est gardé dans Dexie avec eux et lu par `useShopSettings()`. Les suggestions marchent donc sans Internet. Un profil absent (copie faite avant les profils) vaut « général » : aucune suggestion.
2. **Un fichier local** `src/lib/suggestions/electronique.ts` : environ 200 articles courants (noms génériques et marques très courantes en Guinée : Samsung, iPhone, Tecno, Itel, Infinix, Oraimo…), chacun avec sa catégorie du profil. Aucun prix, aucun stock. Un test vérifie que chaque nom respecte la règle « nom commercial », qu'il n'y a pas de doublon et que toutes les catégories sont celles du profil.
3. **Recherche** (`src/lib/suggestions/search.ts`) : dès 2 lettres, 6 noms au plus, sans accent ni majuscule, sur n'importe quel mot du nom (« sams » trouve « Chargeur Samsung 25 W »). Les noms des produits déjà créés (copie locale du catalogue) passent en premier, marqués « Déjà dans vos produits » ; un article du fichier au même nom n'est pas répété.
4. **Un composant partagé** `components/shared/NameSuggestInput` (le champ « Nom » + la liste). Clavier : flèches, Entrée, Échap (Échap ne ferme que la liste, pas la fenêtre autour) ; toucher : lignes de 44 px au moins ; uniquement des jetons de couleur (clair et sombre). Sans le profil, ce n'est qu'un champ ordinaire (pas de rôle « combobox »).
5. **Toucher une suggestion** remplit le nom (modifiable ensuite) et la catégorie, **si** cette catégorie existe et est active dans la boutique ; sinon la catégorie reste vide, sans erreur. Un produit actif qui porte déjà ce nom garde le comportement de l'ajout rapide : « Ajouter du stock à ce produit ».
6. **Ordre des unités** : `inUnitOrder` (`lib/domain/unit-order.ts`) range les unités par `ordre` ; sans ordre, la liste reste celle de l'API. Elle sert aux puces « Vendu par » (pièce toujours en tête) et à la création pendant une vente.

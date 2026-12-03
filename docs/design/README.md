# Design de référence — Boutik v18 et v19

Trois prototypes validés (Claude Design) sont la référence visuelle de chaque écran : on les reproduit, on ne les réinvente pas.

| Fichier                      | Ce qu'il montre                                                         |
| ---------------------------- | ----------------------------------------------------------------------- |
| `Boutik v18.dc.html`         | Téléphone, mode clair — la référence de chaque écran                    |
| `Boutik v18 sombre.dc.html`  | Téléphone, mode sombre — mêmes écrans, autres couleurs                  |
| `Boutik v19 desktop.dc.html` | Tablette et ordinateur, mode clair — menu latéral et mise en page large |

Les noms gardent leurs espaces : les prototypes se renvoient l'un à l'autre par leur nom (bouton Clair / Sombre).

## Les ouvrir

```bash
npx serve docs/design      # puis ouvrir http://localhost:3000/Boutik%20v18.dc.html
```

Il faut internet (React et les polices viennent d'un CDN). Le panneau de gauche ouvre chaque écran ; les boutons « Administrateur / Vendeur », « Tablette / Desktop », « Clair / Sombre » et « En ligne / Hors ligne » changent ce qui est simulé.

Pour Claude Code : chaque fichier fait environ 440 Ko. Chercher l'écran voulu avec `grep -n "<titre de l'écran>"` plutôt que de tout lire. Les trois fichiers partagent le même code d'écran : `Boutik v18.dc.html` suffit pour le contenu, les deux autres pour les couleurs sombres et la mise en page large.

## Une seule application, trois largeurs

| Largeur                | Mise en page                                                       | Navigation                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| < 768 px (téléphone)   | Une colonne pleine largeur                                         | Barre du bas + bouton rond de scan au centre                                                                               |
| 768–1279 px (tablette) | Colonne centrée, 760 px maximum                                    | Rail à gauche, 92 px, icône et libellé court dessous                                                                       |
| ≥ 1280 px (ordinateur) | Colonne centrée, 820 px maximum ; l'Accueil prend toute la largeur | Menu latéral bleu nuit, 236 px : logo et nom de la boutique, état du réseau, liens, avatar et bouton clair / sombre en bas |

**Menus.**

- Téléphone, administrateur : Accueil, Vendre, [scan], Ventes du jour, Plus. « Plus » ouvre les autres modules (Stock, Produits, Clients, Achats, Dépenses, Rapports, Catégories, Synchronisation, Utilisateurs, Réglages).
- Téléphone, vendeur : Vendre, Mes ventes, Produits.
- Tablette et ordinateur, administrateur : Accueil, Vendre, Ventes du jour, Stock, Produits, Clients, Achats, Dépenses, Rapports, Synchro, Réglages.
- Tablette et ordinateur, vendeur : Vendre, Mes ventes, Produits, Réglages.
- L'écran de connexion sur grand écran : carte centrée de 460 px sur un fond dégradé bleu nuit.

## Jetons

Repris dans `src/app/globals.css` : `:root` pour le clair, `.dark` pour le sombre. Toujours passer par les classes Tailwind ci-dessous, jamais par un code couleur.

| Rôle              | Clair (v18)                              | Sombre (v18 sombre) | Classe                                     |
| ----------------- | ---------------------------------------- | ------------------- | ------------------------------------------ |
| Fond de page      | `#FCFBF8`                                | `#22253E`           | `bg-background`                            |
| Cartes            | blanc                                    | `#2D3150`           | `bg-card`                                  |
| Champs, puces     | `#F3EFE8`                                | `#373B5B`           | `bg-muted`                                 |
| Bordures          | `#ECE7DF`                                | `#444868`           | `border-border`                            |
| Texte principal   | `#1F2241`                                | `#F2EFE8`           | `text-foreground`                          |
| Texte secondaire  | `#8A8597` (gris du design, choix validé) | `#AEABC2`           | `text-muted-foreground`                    |
| Action principale | `#262A4F`                                | `#F5C842`           | `bg-primary`                               |
| Accent jaune      | `#F5C842`                                | `#F5C842`           | `bg-accent`                                |
| Menu latéral      | `#262A4F`                                | `#1B1E3A`           | `bg-sidebar`                               |
| Succès            | `#047857` sur `#D1FAE5`                  | `#34D399`           | `text-success`, `bg-success-muted`         |
| Alerte            | `#B45309` sur `#FEF3C7`                  | `#FBBF24`           | `text-warning`, `bg-warning-muted`         |
| Danger            | `#B91C1C` sur `#FEE2E2`                  | `#F87171`           | `text-destructive`, `bg-destructive-muted` |

Les fonds de badge en sombre (`--*-muted` de `.dark`) sont une approximation du prototype : à ajuster en comparant à l'écran, sans descendre sous un contraste de 4,5.

- Police : **Manrope** (texte), **Geist Mono** (numéros de reçu, codes).
- Arrondis : cartes 22 px, champs 14 px, boutons et puces en pilule.
- Tailles : texte courant 14–15 px, titres d'écran 22 px, gros montants 28–32 px gras.

## Motifs récurrents

- **En-tête d'écran** : flèche retour, titre, sous-titre gris, bouton rond « + » à droite.
- **Accueil** : salutation, « Ventes du jour » en grand, trois chiffres (Ventes, Encaissé, Bénéfice estimé), actions rapides Vendre et Historique, puis la feuille claire « À surveiller » (stock faible, épuisés, ventes à vérifier).
- **Carte de résumé** bleu nuit en haut des listes (total des dettes, valeur du stock…).
- **Liste** : recherche + bouton « Filtres » (badge du nombre actif) + tri + compteur « 8 sur 20 » + « Voir plus ».
- **Badges** d'état en pilule colorée.
- **Formulaires** en feuille plein écran sur téléphone, bouton d'action collé en bas ; dans la colonne centrée sur grand écran.
- **Listes déroulantes avec recherche** (unité, catégorie, fournisseur, client), avec « + Créer » en bas.

## Écrans et routes

| Écran du design               | Route web                                      | Profil                                 |
| ----------------------------- | ---------------------------------------------- | -------------------------------------- |
| Connexion                     | `/connexion`                                   | Tous                                   |
| Nouveau mot de passe          | `/changer-mot-de-passe`                        | Tous                                   |
| Accueil                       | `/accueil`                                     | Admin                                  |
| Vendre                        | `/vente`                                       | Tous                                   |
| Encaisser                     | `/vente/encaisser`                             | Tous                                   |
| Reçu                          | `/ventes/[id]/recu`                            | Tous                                   |
| Ventes du jour / Mes ventes   | `/ventes`                                      | Tous (vendeur : les siennes)           |
| Historique des ventes         | `/ventes/historique`                           | Tous (vendeur : les siennes)           |
| Détail d'une vente            | `/ventes/[id]`                                 | Tous                                   |
| Produits                      | `/produits`                                    | Tous                                   |
| Fiche produit                 | `/produits/[id]`                               | Tous                                   |
| Nouveau / Modifier le produit | `/produits/nouveau`, `/produits/[id]/modifier` | Admin                                  |
| Catégories                    | `/produits/categories`                         | Admin                                  |
| Stock                         | `/stock`                                       | Admin                                  |
| Mouvements                    | `/stock/mouvements`                            | Admin                                  |
| Détail du mouvement           | `/stock/mouvements/[id]`                       | Admin                                  |
| Sortie hors vente             | `/stock/sortie`                                | Admin                                  |
| À commander                   | `/stock/a-commander`                           | Admin                                  |
| Inventaires                   | `/stock/inventaires`                           | Admin                                  |
| Session d'inventaire          | `/stock/inventaires/[id]`                      | Admin                                  |
| Achats                        | `/achats`                                      | Admin                                  |
| Nouvel achat                  | `/achats/nouveau`                              | Admin                                  |
| Détail d'un achat             | `/achats/[id]`                                 | Admin                                  |
| Réceptionner                  | `/achats/[id]/reception`                       | Admin                                  |
| Fournisseurs                  | `/fournisseurs`                                | Admin                                  |
| Fiche / Nouveau fournisseur   | `/fournisseurs/[id]`, `/fournisseurs/nouveau`  | Admin                                  |
| Clients                       | `/clients`                                     | Admin                                  |
| Fiche client                  | `/clients/[id]`                                | Admin                                  |
| Dépenses                      | `/depenses`                                    | Admin                                  |
| Rapports                      | `/rapports`                                    | Admin                                  |
| Synchronisation               | `/synchronisation`                             | Tous (vendeur : ses opérations)        |
| Utilisateurs                  | `/reglages/utilisateurs`                       | Admin                                  |
| Réglages                      | `/reglages`                                    | Tous (vendeur : thème et mot de passe) |
| Plus (menu, téléphone)        | `/plus`                                        | Admin                                  |

Seules `/connexion`, `/changer-mot-de-passe`, `/accueil`, `/vente`, `/produits`, `/clients` et `/reglages/utilisateurs` existent déjà : chaque tâche de `docs/roadmap.md` crée les siennes. Le vendeur arrive sur `/vente` après la connexion.

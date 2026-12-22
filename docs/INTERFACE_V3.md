# Interface v3 : où va chaque chose

Habillage repris de la maquette `design_v3/` (non versionnée, dossier d'origine) ; le moteur (scène, MGD, MGI, ateliers, inspecteur, labos) ne change pas.
Coché : en place et essayé. Non coché : prévu à l'étape indiquée. Branche `interface-v3`.

## Ce qui était cliquable, et sa nouvelle place

| Avant | Maintenant | Étape | Fait |
|---|---|---|---|
| Onglets 2R, 3R, SCARA, 6 axes, Delta | liste « Robot », en haut à droite | 1 | [x] |
| Rechercher (Ctrl + K, ou /) | loupe, en haut à droite ; mêmes raccourcis | 1 | [x] |
| Ateliers | onglet Programme | 1 (coque), 5 | coque [x] |
| Ouvrir le robot | onglet Intérieur (ouvre l'inspecteur) | 1 (coque), 6 | coque [x] |
| Plus › Espace de travail, Ellipse de vitesse | panneau Montrer, et Plus | 1 | [x] |
| Plus › Schéma, Écorché | barre du bas : Robot, Écorché, Schéma (un seul à la fois) | 1 | [x] |
| Plus › Étiquettes (3 états) | Plus ; Montrer › Angles pour afficher ou cacher | 1 | [x] |
| Plus › Projection, Vue de l'opérateur (touche 5) | Plus | 1 | [x] |
| Plus › Pupitre complet | Plus ; ouvert par l'onglet Courbes ; lien « Tout le calcul » | 1 | [x] |
| Plus › Télécommande avancée, manette, poignées | Plus | 1 | [x] |
| Plus › À retenir, Revoir le guide | Plus, et onglet Leçons | 1 | [x] |
| Plus › Réinitialiser le robot | Plus, et flèche du panneau Montrer | 1 | [x] |
| Plus › Mode sombre | barre du bas (lune) | 1 | [x] |
| Plus › Qualité du rendu, Décor, Crédits | Plus | 1 | [x] |
| Vues Face, Côté, Dessus, Iso (touches 1 à 4) | barre du bas ; zoom − / + ajouté | 1 | [x] |
| Recentrer | Plus | 1 | [x] |
| Carte « Les moteurs » (curseurs, saisie) | panneau Moteurs : toute la ligne se glisse, clic ou Entrée pour écrire, flèches du clavier | 1 | [x] |
| Boutons − / + maintenus | flèches du clavier maintenues sur une ligne ; boutons maintenus dans la télécommande avancée | 1 | [x] |
| Carte « L'outil » (curseurs, saisie) | panneau Placer l'outil, repères Base, Outil, Le mien | 1 | [x] |
| Configurations du MGI (coude, bras, épaule, poignet) | carte Calcul › Postures | 1 | [x] |
| φ du 3R (mouvement interne) | dernière ligne de Placer l'outil | 1 | [x] |
| Repère utilisateur appris en 3 points | Le mien : le poser, le régler, ou l'apprendre en 3 points (télécommande) ; mêmes données | 1 | [x] |
| Jauge de singularité | carte Singularité | 1 | [x] |
| Essais en un clic | onglet Leçons | 1 | [x] |
| Carte « Trajectoire A → B », comparatif, cycle 25-305-25 | onglet Courbes | 1 (coque), 4 | coque [x] |
| Effacer la trace | Plus ; Montrer › Tracé la cache | 1 | [x] |
| Glisser l'outil, A et B dans la scène | inchangé | 1 | [x] |
| Fiches d'atelier, « Voir l'idée », programme du poste | onglet Programme | 1 (coque), 5 | coque [x] |
| Leçons (`MISSIONS`, plus affichées depuis l'établi) | onglet Leçons | 3 | [ ] |
| Cotes X, Y, Z, éventail d'angle, repères, matrice | panneau Montrer | 2 | [ ] |

Tous les boutons « coque » marchent, mais leurs panneaux gardent l'ancien dessin jusqu'à leur étape.

## Différences entre la maquette et l'atelier

- Butées, cotes, durées : celles de l'atelier partout (les butées de la maquette sont fausses).
- Flèche « Retour au wiki » de la maquette : rien de tel dans l'atelier ; la loupe et le menu Plus prennent la place.
- Police : la maquette utilise Geist ; l'atelier garde Inter, déjà embarquée (aucun fichier nouveau).
- Orientation : convention de l'atelier (Rz, puis Ry, puis Rx). Le SCARA et le 3R ne tournent l'outil qu'autour de z ; le 2R et le Delta pas du tout.
- Montrer : Position, Numéros et Repères attendent l'étape 2 ; aucun bouton sans effet en attendant.
- Guide en quatre étapes : il ne s'ouvre plus tout seul (une seule étiquette « Commence ici »).
- Unités : le SCARA descend en mm ; le 2R n'a ni Z ni bascule ; la vue de départ est rapprochée hors atelier (`VIEW_PRES`).
- Mots : « portée » est remplacé par « espace de travail » dans l'atelier ; l'inspecteur dit encore « Portée 717 mm » (donnée du fabricant), à trancher à l'étape 6.

## Vérifier l'interface

`py -3.12 outils/captures/capecran.py [--sombre] <dossier> <préfixe> 1366x768,1440x900,390x844 r6:r6 "mien:r6:repChoisir(cur,'util');refresh()"` : images de l'écran entier, avec le relevé des panneaux qui débordent, se chevauchent ou coupent un texte. Tests intégrés : groupe « Interface » (`selfTestEcran`, `11_navigation.js`).

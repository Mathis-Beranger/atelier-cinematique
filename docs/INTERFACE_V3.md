# Interface v3 : où va chaque chose

Habillage repris de la maquette `design_v3/` (non versionnée, dossier d'origine) ; le moteur (scène, MGD, MGI, ateliers, inspecteur, labos) ne change pas.
Coché : en place et essayé. Branche `interface-v3`.

## Ce qui était cliquable, et sa nouvelle place

| Avant | Maintenant | Étape | Fait |
|---|---|---|---|
| Onglets 2R, 3R, SCARA, 6 axes, Delta | menu « Choisis un robot », en haut à droite : vignette, nombre de moteurs, une phrase | 1 | [x] |
| Rechercher (Ctrl + K, ou /) | loupe, en haut à droite ; mêmes raccourcis | 1 | [x] |
| Ateliers | onglet Programme | 5 | [x] |
| Ouvrir le robot | onglet Intérieur (ouvre l'inspecteur) | 6 | [x] |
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
| Carte « Trajectoire A → B », comparatif, cycle 25-305-25 | onglet Courbes | 4 | [x] |
| Effacer la trace | Plus ; Montrer › Tracé la cache | 1 | [x] |
| Glisser l'outil, A et B dans la scène | inchangé | 1 | [x] |
| Fiches d'atelier, « Voir l'idée », programme du poste | onglet Programme | 5 | [x] |
| Leçons (`MISSIONS`, plus affichées depuis l'établi) | onglet Leçons | 3 | [x] |
| Cotes X, Y, Z, éventail d'angle, repères, matrice | panneau Montrer | 2 | [x] |

## Où est le code

| Écran | Code | Style |
|---|---|---|
| Base commune, Piloter | `src/app/13_ecran.js` (`UI`, `ecranSet`, panneaux), `13_reperes.js` (repères, `ECRANS`, `TESTS_ECRAN`) | `17_interface.css` |
| Menus des robots et des labos | `13_menu_robot.js` (`menuChoix` : habille une liste, qui reste invisible et garde la valeur), `13_menu_robot_vignettes.js` ; labos : `PHYS_THEMES` (`src/inspecteur/phys.js`), `phys_vignettes.js` | `22_menu_robot.css` |
| Montrer, cotes, éventail, repères, matrice | `13_vue_3d.js` | `18_vue_3d.css` |
| Courbes | `13_ecran_courbes.js` | `19_courbes.css` |
| Leçons | `13_ecran_lecons.js`, textes dans `07_lecons.js` (`pan` : panneaux dont la leçon a besoin) | `20_lecons.css` |
| Programme | `13_ecran_programme.js`, `08_pupitre.js` | `21_programme.css` |
| Intérieur | `src/inspecteur/insp.js` | `src/inspecteur/interieur.css` |

Un écran s'accroche par `ECRANS.<nom> = { entrer(R), sortir(R), sync(R) }` et ajoute ses tests à `TESTS_ECRAN`.

## Différences entre la maquette et l'atelier

- Butées, cotes, durées : celles de l'atelier partout (les butées de la maquette sont fausses).
- Flèche « Retour au wiki » de la maquette : rien de tel dans l'atelier ; la loupe et le menu Plus prennent la place.
- Police : la maquette utilise Geist ; l'atelier garde Inter, déjà embarquée (aucun fichier nouveau).
- Orientation : convention de l'atelier (Rz, puis Ry, puis Rx). Le SCARA et le 3R ne tournent l'outil qu'autour de z ; le 2R et le Delta pas du tout.
- Montrer : « Balayage », « Écart » et le mini-plan de la maquette ne sont pas repris ; la matrice va du repère 1 à l'outil (le repère 0 est l'identité).
- Cotes X Y Z et éventail d'angle : dans Piloter seulement. Leçons et Programme gardent les secteurs et étiquettes de la scène, que les leçons citent.
- Leçons : la maquette fait essayer d'abord ; l'atelier garde Prédis, Essaie, Retiens.
- Leçons : chacune s'ouvre sur la même scène (`msEntre`, `msScene`) : posture de départ, ni erreur, ni trace, ni zone affichée, A et B à leur place. Au pupitre, le réglage demandé est amené à l'écran (`lcPupitre`).
- Durées : un mouvement dure son vrai temps même quand le système réduit les animations ; comparer MoveJ et MoveL en dépend.
- Vue de dessus : l'espace de travail du 2R, du 3R et du SCARA remplit la place entre les panneaux (`viewPose`).
- Légende de l'espace de travail : couleurs et noms, explications derrière « Détails » ; elle laisse la place à un message d'erreur.
- Programme : gardé au rechargement, poste par poste (`atelier2-prog`, `prgSave`, `prgLire`) ; « Annuler » ou Ctrl + Z rend les vingt derniers états (`prgUndo`), y compris après « Programme exemple » et « Tout effacer ».
- Programme : le poste ouvert reste en place dans Piloter et Courbes, pour régler le robot puis revenir ajouter un point.
- Intérieur : fond de studio de l'inspecteur au lieu de l'atelier flou de la maquette. Sur le SCARA, les moteurs 3 et 4 s'ouvrent ensemble (vis à billes cannelée).
- Guide en quatre étapes : il ne s'ouvre plus tout seul (une seule étiquette « Commence ici »).
- Numéros des moteurs : 26 px à l'écran quel que soit le recul, dessinés devant le robot, écartés quand deux moteurs s'alignent ; l'éventail d'angle s'arrête à leur bord.
- Points A et B : montrés dans Courbes, dans les leçons qui en parlent et pendant un mouvement (`abVu`), pas ailleurs.
- Cotes X, Y, Z : une cote nulle n'est pas dessinée dans la scène (aucun trait à coter) ; le panneau « Placer l'outil » la donne toujours.
- Décor : chariot, fûts, bacs et étagères adoucis à la lecture (`DECOR_DOUX`, `src/decor/decor.js`).
- Grand écran (au moins 2200 × 1050) : toute l'interface grandit de 20 % (`--ech`), la scène garde sa définition.
- Intérieur, première ouverture : « Ouverture du robot… » jusqu'à la première image (`inspAttente`). Un autre onglet annule l'ouverture ; un autre robot la remplace.
- Télécommande ouverte : l'étiquette « Commence ici » s'efface, le bandeau des valeurs prend sa place.
- Unités : le SCARA descend en mm ; le 2R n'a ni Z ni bascule ; la vue de départ est rapprochée hors atelier (`VIEW_PRES`).
- Mots : « portée » est remplacé par « espace de travail » dans l'atelier ; « Rayon d'action » dans les fiches de l'inspecteur (717 mm, donnée du fabricant).

## Vérifier l'interface

`py -3.12 outils/captures/capecran.py [--sombre] <dossier> <préfixe> 1366x768,1440x900,390x844 r6:r6 "mien:r6:repChoisir(cur,'util');refresh()"` : images de l'écran entier, avec le relevé des panneaux qui débordent, se chevauchent ou coupent un texte. Le relevé couvre aussi Intérieur, la télécommande et le guide. Sur téléphone, il signale à tort les panneaux qui défilent dans la feuille du bas. Tests intégrés : groupe « Interface » (`selfTestEcran`, `11_navigation.js`).

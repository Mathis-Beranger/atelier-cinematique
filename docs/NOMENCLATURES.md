# Nomenclatures réelles des robots de l'atelier

Ce document dresse, robot par robot, la liste de ce qui se trouve **réellement** dans le bras : moteurs, réducteurs, freins,
codeurs, transmissions, faisceau, connecteurs, air, graissage, butées, couvercles. Chaque ligne indique où se trouve le composant,
sa référence (ou la taille de catalogue retenue), ses cotes clés, sa source, et son état dans l'atelier. Il prépare la
remodélisation des organes dans Blender d'après les fiches des fabricants (`docs/MODELISER_UN_COMPOSANT.md`).

Conventions :

- **Sources** entre crochets, détaillées au § 7. Les pages sont les pages imprimées du document ; la page du PDF est donnée
  quand elle diffère beaucoup.
- **déduit** : le fait n'est pas publié. La justification suit (calcul, figure, recoupement). Une déduction n'est jamais
  présentée comme une donnée du fabricant.
- **État dans l'atelier** : *absent* ; *présent mais faux* (avec ce qui est faux) ; *présent et juste*.
- Cotes en mm, sauf mention contraire. Les « enveloppes » sont celles que `axe()` et `organ()` (`src/app/09_scene.js`) donnent
  aux organes : réducteur de rayon `rg − 3` et de longueur `lg`, moteur de demi-largeur `rm − 3` et de longueur `lm`.

## 1. Constat commun : un seul organe déformé à chaque axe

Tous les axes des robots articulés (6 axes, SCARA, 3R) reçoivent le **même** réducteur (le CSF-20-30-2UH, φ 93 × 45,5 [HD-CSF-U]
tab. 129-1) et le **même** servomoteur générique (bride carrée de 84, corps de 69, environ 145 de long centrage compris), mis à l'échelle de l'enveloppe
par trois facteurs indépendants. Le rapport longueur / diamètre du réducteur réel vaut 0,49. Celui qu'affiche l'atelier :

| Robot | Axe | Enveloppe du réducteur (r × long.) | L / D affiché | Aplatissement |
|---|---|---|---|---|
| 6 axes | J1 | 39 × 18 | 0,23 | × 2,1 |
| 6 axes | J2 | 43 × 18 | 0,21 | × 2,3 |
| 6 axes | J3 | 35 × 14 | 0,20 | × 2,4 |
| 6 axes | J4 | 23 × 12 | 0,26 | × 1,9 |
| 6 axes | J5 | 19 × 10 | 0,26 | × 1,9 |
| 6 axes | J6 | 17 × 11,4 | 0,34 | × 1,5 |
| SCARA | J1 | 43 × 20 | 0,23 | × 2,1 |
| SCARA | J2 | 37 × 16 | 0,22 | × 2,3 |
| 3R | J1 | 31 × 13 | 0,21 | × 2,3 |
| 3R | J2 | 27 × 12 | 0,22 | × 2,2 |
| 3R | J3 | 13 × 7 | 0,27 | × 1,8 |

**Conséquence.** Aucun réducteur harmonique du commerce ne tient dans ces longueurs. Le plus court relevé, le jeu de composants
CSF-8, mesure 22,1 de long (tab. 041-1 [HD-CSF-C]) ; les enveloppes du 6 axes font de 10 à 18. Les enveloppes sont plus
minces que la place réellement disponible dans les carters : le socle du LR Mate fait 190 de large, le robot 235, et le
carter de J3 a un rayon arrière de 75 ([FANUC-LR] fig. 3.2 (a), p. 21). Il faut donc **remesurer la place libre dans les
carters** et poser des organes à leurs vraies cotes, plutôt que d'écraser des organes génériques. Les tableaux « taille qui
loge » ci-dessous indiquent, axe par axe, de combien chaque organe réel dépasse l'enveloppe actuelle.

## 2. Six axes : FANUC LR Mate 200iD

L'atelier utilise la CAO extérieure du LR Mate 200iD, ramenée à ses cotes : bras de 330 à 300, avant-bras de 335 à 300,
décalages ramenés sur l'axe, bride à 48,5 du centre du poignet (`outils/modeles/faire_atelier_glb.py`, `lrmate()`).

### 2.1 Disposition publiée

D'après [FANUC-LR] fig. 3.1 (a), p. 14 (configuration de l'unité mécanique) :

- moteur J1 vertical, dans le socle J1 ;
- moteur J2 coaxial à l'axe J2, dans la base J2 (la tourelle) ;
- moteur J3 au **milieu du bras J2**, à environ 190 sous l'axe J3 (mesuré sur la figure). Il entraîne donc l'axe J3 par une
  transmission (déduit : courroie). Le manuel mentionne des « axes à courroie » au tab. 9.1, p. 91 ;
- moteur J4 dans le carter J3, sur l'axe 4, à l'arrière ;
- moteurs J5 et J6 côte à côte, dans le bras J3 (l'avant-bras) ;
- l'unité de poignet, dont le plan n'est pas publié ;
- des couvercles ovales vissés sur la base J2, le bras J2 et le bras J3.

Cotes extérieures publiées ([FANUC-LR] fig. 3.2 (a), p. 21) :

- 330 de hauteur de J2 au-dessus de la base, 50 de décalage J1-J2 ;
- 330 de bras, 35 de décalage au coude, 335 d'avant-bras, 80 jusqu'à la bride ;
- 190 de socle, 235 / 227 de largeur ;
- rayon arrière du carter J3 R75, zone d'interférence arrière de 352.

Caractéristiques ([FANUC-LR] tab. 3.1, p. 17) :

- vitesses : J1 450 °/s, J2 380, J3 520, J4 550, J5 545, J6 1 000 °/s ;
- moments admissibles au poignet : J4 et J5 16,6 N·m, J6 9,4 N·m ;
- 25 kg, IP67.

### 2.2 Nomenclature

| Où | Quoi | Fabricant / référence ou taille | Cotes clés | Source | État dans l'atelier |
|---|---|---|---|---|---|
| Socle J1 | Moteur J1 | FANUC βiS ; **déduit** β0.3/5000iS avec frein (bride de 40) ou β0.4iS (bride de 60) | □40 : centrage φ30 h7, arbre φ8 × 25, 109 de long avec frein ; □60 : centrage φ50 h7, 101,5 de long avec frein | [FANUC-BIS] fig. 3 (b), (e) ; série non publiée par [FANUC-LR] (« servomoteur AC », tab. 3.1) | présent : β0.4iS avec frein sur le site depuis le 2026-12-12 (`servo60f4`, fiche `servomoteur_fanuc_b04is_frein.json`, 101,5 de long : il tient dans le socle ; le β0.5iS de 116 posé le 2026-12-09 entrait de 9 mm dans le pied ; le fichier autonome garde ce dernier comme repli), embases des connecteurs, où le faisceau se branche (`brancher6R`) |
| Base J2 | Moteur J2 | FANUC βiS ; **déduit** β0.5iS ou β1iS avec frein (□60) : couple statique de J2 estimé à 80 N·m avec la charge de 7 kg, soit 1,6 N·m au moteur avec un rapport 50 | □60, 116 (β0.5) ou 145 (β1) de long avec frein | [FANUC-BIS] fig. 3 (e) ; déduit | présent (2026-12-09) : β0.5iS avec frein (`servo60f`), dans la tourelle derrière le réducteur |
| Bras J2, au milieu | Moteur J3 et transmission vers l'axe J3 | βiS □40 ou □60 (déduit) ; courroie crantée (déduit) | moteur à environ 190 sous l'axe J3 | [FANUC-LR] fig. 3.1 (a) ; tab. 9.1 | présent : moteur dans le bras J2 à 172 sous l'axe 3 et 14 en arrière (174 sur la figure, qui est à l'échelle : cadre de 60 × 60 tourné de 15°), courroie crantée 1:1 (déduite) dans la joue −y ; depuis le 2026-12-21, β0.4iS avec frein (`servo60f4`, □60 × 101,5 ; le cadre de la figure exclut un □40) et CSF-14-50 (`hd14`) dans l'articulation même, dans le site ; le fichier autonome, plafonné, montre un alias de taille (organe □60 ou CSF-20-2UH à l'échelle uniforme) |
| Carter J3, arrière | Moteur J4 | βiS □60, **déduit** β0.4iS **sans frein** : le cadre du moteur J4 de la fig. 3.1 (a), à l'échelle, fait 60 × 75, la longueur exacte du β0.4iS sans frein (le β0.3iS avec frein, retenu jusqu'au 2026-12-21, fait 40 × 109 et ne logeait pas : il manquait 14 mm) ; en contradiction avec « Brakes for each axis » (§ 7.1), à confirmer | □60 × 75 | [FANUC-LR] tab. 3.1 ; [FANUC-BIS] | présent : β0.4iS (`servo60`) et CSF-11-50 (`hd11`) de part et d'autre d'une cloison du carter, sur l'axe 4 de la CAO (35 au-dessus de celui de l'atelier) ; depuis le 2026-12-21, un étage d'engrenages 22 / 48 (**déduit**) mène l'arbre creux de l'axe 4 de l'atelier ; dans le site ; le fichier autonome, plafonné, montre un alias de taille (organe □60 ou CSF-20-2UH à l'échelle uniforme) |
| Avant-bras | Moteurs J5 et J6, côte à côte | βiS □40, **déduit** β0.3iS avec frein (J6 : 9,4 N·m / 30 = 0,31 N·m) | □40 × 109 ; connecteurs sur fils d'environ 300 | [FANUC-LR] fig. 3.1 (a), tab. 3.1 ; [FANUC-BIS] fig. 3 (b) | présent (2026-12-09) : deux β0.3iS avec frein (`servo40f`) côte à côte, axes à y = ∓22, brides à 82 du début de l'avant-bras ; dans le site ; le fichier autonome, plafonné, montre un alias de taille (organe □60 ou CSF-20-2UH à l'échelle uniforme) |
| J1 à J6 | Réducteurs | Harmonic Drive, **déduit fort** : la graisse prescrite est « Harmonic grease 4B No.2 », spéc. A98L-0040-0230 | quantités : J1 et J2 2,7 g (3 ml), J3 à J6 1,8 g (2 ml), tous les 4 ans | [FANUC-LR] § 7.3.2, tab. 7.3.2 (a), p. 67 | J1, J2 : CSF-20-30-2UH à l'échelle 1 (`hd20`) ; J3 : CSF-14-50 (`hd14`) ; J4 : CSF-11-50 (`hd11`) ; J5 (sur l'axe 5) et J6 : CSF-8-50 (`hd8`) (2026-12-09, jeux de composants, dans le site ; le fichier autonome, plafonné, montre un alias de taille (organe □60 ou CSF-20-2UH à l'échelle uniforme)) |
| J1 à J5 | Rapport des réducteurs | **déduit** : 50. La vitesse maximale des βiS est de 5 000 tr/min, donc le rapport total vaut au plus 5 000 / (vitesse de l'axe) : 67 (J1), 79 (J2), 58 (J3), 55 (J4), 55 (J5) ; 50 est le rapport du catalogue juste en dessous | — | [FANUC-LR] tab. 3.1 ; [FANUC-BIS] (« β0.2/5000iS »…) | absent (l'atelier ne nomme pas de rapport par axe) |
| J6 | Rapport du réducteur | **déduit** : 30 (1 000 °/s = 167 tr/min, 5 000 / 167 = 30). Il faut un CSF : la série CSD commence à 50 | — | idem ; [HD-CSD] p. 212 | absent |
| J1 à J6 | Tailles des réducteurs | **déduit faible** : deux tailles (J1 = J2, et J3 à J6), d'après les quantités de graisse ; tailles de catalogue au § 2.3 | — | [FANUC-LR] tab. 7.3.2 (a) | présent (2026-12-09) : 20, 20, 14, 11, 8, 8 (§ 2.3) |
| Chaque moteur | Frein à manque de courant | intégré au moteur (βiS « avec frein ») ; un frein sur **chaque** axe | longueur du moteur + 26 à 36 | [FANUC-LR] § 7.1, p. 58 (« Brakes for each axis ») et consignes de sécurité, PDF p. 17 (« all axis brakes are applied ») ; [FANUC-BIS] fig. 3 (b), (e) | présent (2026-12-09) : dans chaque βiS avec frein (J1 à J6) |
| Chaque moteur | Codeur absolu (« Pulsecoder ») | intégré au moteur βiS | — | [FANUC-LR] § 8.1, p. 71 | présent (2026-12-09) : dans chaque βiS |
| Socle, panneau arrière | Piles de sauvegarde des codeurs | 4 piles C (LR14) dans une boîte du socle ; en option, pile externe D A98L-0031-0005 | — | [FANUC-LR] § 7.3.1 | présent (étape 7, 2026-12-10) : boîte à 4 piles C derrière le couvercle du flanc +y du socle (fig. 7.3.1 (a)), avec joint A290-7142-X249, couvercle intérieur et languette ; vis M4 × 20 du couvercle |
| Socle, arrière | Panneau de connecteurs | câble robot ; entrées d'air Rc1/4 AIR1 et AIR2 ; connecteur relais du câble de pile ; selon le type de câble (types 1 à 8, A05B-1142-H301…) : caméra, capteur d'effort, Ethernet, axe additionnel | — | [FANUC-LR] fig. 5.1 (c) | présent (étape 7) : un connecteur multibroches et deux raccords Rc1/4 sur la plaque de la CAO, 5 vis M4 × 12 (2,0 N·m, fig. 8.1 (a)) ; sans les variantes de câble |
| Socle → avant-bras | Faisceau (puissance, codeurs) et deux tuyaux d'air | trajet interne non publié | — | [FANUC-LR] fig. 5.1 (b), (c) (entrées et sorties seules) | présent, tracé déduit (`faisceau6R`) ; branché sur les embases (□60) et les presse-étoupes (□40) de chaque moteur (`brancher6R`, 2026-12-09) ; colliers absents |
| Avant-bras | Électrovannes intégrées (option) | SMC, spéc. FANUC A97L-0218-0130#D1, #D2, #D3 : 1 à 3 distributeurs doubles bistables, ou à 3 positions | échappement sur le côté du bras J2 | [FANUC-LR] § 5.1, tab. 5.1 (a) | absent |
| Avant-bras, dessus | Sorties d'air et connecteur d'outil | sorties M5 RO1 à RO6, AIR1 M5 ; connecteur d'outil (EE) Hirose RM15WTPZ-12P(71) (droit), RM15WTLP-12P(71) ou RM15WTLP-20P (coudés), bride JR13WCC ; Ethernet Harting 2103 881 1405 | — | [FANUC-LR] fig. 5.1 (b), tab. 5.3 (c) | présent (2026-12-21) : connecteur EE et ses quatre vis, sept orifices M5 avec leurs bouchons de livraison et leurs désignations (fig. 5.1 (b), mesurée), deux tuyaux φ 4 de 1A et 1B à la pince ; sans la fiche Hirose ni l'Ethernet |
| J2 à J6 | Bouchons de graissage | M4 × 6, spéc. A97L-0318-0410#040606EN, 5 par robot | — | [FANUC-LR] fig. 7.3.2, p. 68 | présent (étape 7) : J2 sur la plaque ronde (place mesurée) ; J3 à J6 **déduites** à ± 15 mm |
| J1 (panneau du socle) | Bouchon de graissage | M8 × 10, spéc. A97L-0318-0410#081010S | — | [FANUC-LR] fig. 7.3.2 | présent (étape 7) : le trou de la CAO, sur le dessus de la caisse arrière du socle |
| Semelle du socle | Vis de fixation du robot | vis à six pans creux d'acier, 1 200 N/mm² ou plus (classe 12.9) ; **taille, longueur, couple et rondelles non publiés** (sans couple prescrit : M10, 66 N·m au plus, 46 N·m au moins) ; **déduit** : 4 vis M10 × 35 (longueur : rondelle 2 + pied 15 + prise de 1,5 d), rondelles ISO 7089 10,5 / 20 × 2 | 4 trous φ 11 débouchants sur un carré de 165 mm (±82,5 de l'axe 1), pied de 190 × 190 × 15 | [FANUC-LR] § 1.2, fig. 1.2 (a) (p. 6) ; § 7.1.2 ; annexe B ; ISO 273, 4762, 7089 | présent (étape 7, 2026-12-10) : vis ISO 4762 (tête φ 16 × 10) et rondelles dans les trous de la CAO (déjà percés, sans tête de vis : rien n'est retiré), tige de 18 mm sous le pied (support non dessiné) |
| J1, J3 | Butées mécaniques | J1 : goupille élastique A6-PS-8X20S (φ 8 × 20, lus dans la référence) ; J3 : butée A290-7142-X427 sur la même goupille, collée CEMEDINE A98L-0004-0717#C | — | [FANUC-LR] fig. 3.3 (a), p. 23 | présentes (étape 7) : J1 goupille à r 72 côté −y (mesuré) et ergot côté +y (**déduit**, taille comprise), J3 sur le creux en goutte du carter ; contre-butée du J3 non modélisée |
| Chaque axe | Repères de calage (« witness marks ») | un repère de position zéro par axe, J1 à J6 | — | [FANUC-LR] § 8.3, fig. 8.3 | présents (étape 7), places **déduites** à quelques mm |
| Base J2, bras J2, bras J3 | Couvercles vissés | couvercles ovales ; références, vis et joints non relevés | — | [FANUC-LR] fig. 3.1 (a), fig. 8.1 | en partie (étape 7) : vis du panneau du socle, du couvercle des piles (M4 × 20), du couvercle du carter J3 (M4 × 10, 2,0 N·m) et plaque ronde du J2 ; couvercles ovales et joint torique A290-7142-X409 non modélisés ; tourelle et bras 1 en coques creuses (site, 2026-12-10) : les deux ovales du bras 1 y restent des bossages de la CAO, sans lamage ni vis (aucune vis, aucun joint relevé : non démontables) |
| Poignet | Transmission J5 / J6 (courroies, renvois coniques) | **non publiée** | — | — | présent, déduit (2026-12-09) : J6 par courroie 16 / 24 et couples coniques 13 / 28 vers le CSF-8 du nez ; J5 par arbre et renvoi conique 1:1 vers le CSF-8 posé sur l'axe 5, côté −y du poignet (`poignet6R`) |

### 2.3 Taille de catalogue qui loge dans les enveloppes actuelles

Réducteurs : jeux de composants CSF (φA × B, [HD-CSF-C] tab. 041-1) et ensembles plats CSD-2UH ([HD-CSD] tab. 212-1).
Moteurs : FANUC βiS ([FANUC-BIS] fig. 3). Le dépassement est donné dans le sens de l'axe, sauf mention contraire.

| Axe | Enveloppe réd. | Réducteur qui loge en diamètre | Dépassement en longueur | Enveloppe moteur | Moteur retenu | Dépassement |
|---|---|---|---|---|---|---|
| J1 | 39 × 18 | CSF-20 composant φ70 × 33,5 (ou CSD-20-2UH φ70 × 29,7) | + 15,5 (+ 11,7) | 27 × 66 | β0.3iS avec frein, □40 × 109 | + 43 en longueur |
| J2 | 43 × 18 | CSF-20 composant (même taille que J1, d'après la graisse) ; CSD-25-2UH φ85 × 37,1 si la taille est libre | + 15,5 (+ 19,1) | 29 × 52 | β0.5iS avec frein, □60 × 116 | + 1 en largeur, + 64 en longueur |
| J3 | 35 × 14 | CSF-14 composant φ50 × 28,5 ; CSD-17-2UH φ62 × 26,5 | + 14,5 (+ 12,5) | 24 × 40 | moteur déporté (courroie) : l'enveloppe est à déplacer au milieu du bras J2 | — |
| J4 | 23 × 12 | CSF-11 composant φ40 × 25,8 | + 13,8 | 19 × 40 | β0.3iS avec frein, □40 × 109 | + 1 en largeur, + 69 |
| J5 | 19 × 10 | CSF-8 composant φ30 × 22,1 | + 12,1 | 15 × 40 | idem | + 5 en largeur, + 69 |
| J6 | 17 × 11,4 | CSF-8 composant φ30 × 22,1 | + 10,7 | ≈ 11 × 32 | idem | + 9 en largeur |

Les tailles de J3 à J6 (CSF-14, 11, 8, 8) contredisent la déduction tirée de la graisse (une seule taille pour J3 à J6). C'est
la place disponible dans le poignet réel qui tranchera, une fois les carters remesurés. Une série plate de composants (CSD-2A)
logerait mieux en longueur, mais son catalogue n'a pas été retrouvé (§ 6).

## 3. SCARA : FANUC SR-3iA

L'atelier utilise la CAO extérieure du SR-3iA. Le bras 1 y est allongé de 200 à 250, sur une rehausse de 216 (`sr3ia_scara()`).
Cette CAO contient déjà la gaine extérieure (refaite par la scène depuis le 2026-12-21) et le capot (`docs/AUDIT_MODELES_3D.md`).

### 3.1 Disposition publiée

D'après [FANUC-SR] fig. 3.1 (a), p. 20 :

- moteur J1 vertical, en haut du socle, coaxial à l'axe J1 ;
- moteur J2 au coude, coaxial à l'axe J2 ;
- moteurs J3 et J4 dans le bras J2, côte à côte ;
- sous le moteur J3, une **unité de frein de l'axe J3** distincte ;
- vis à billes cannelée J3 / J4 ;
- gaine en arc, lisse, avec une spirale de protection à chaque bout, de l'arrière du socle au panneau du dessus du bras J2.

Le moteur J3 est monté sur une plaque, l'« unité J3 », tenue par 3 vis. En les desserrant, on libère la courroie de la poulie de
l'écrou de vis ; la tension se règle en faisant coulisser cette plaque ([FANUC-SR] p. s-3 et s-4, fig. 3 (a) à (c) ; contrôle de
tension au § 7.1.2). L'entraxe de cette courroie vaut environ 100 (déduit : mesuré sur la fig. 3 (b)).

Cotes extérieures ([FANUC-SR] fig. 3.2 (a), p. 26) :

- bras 1 : 200 ; bras 2 : 200 ;
- socle : 140 de large (70 + 70), 132 en arrière de l'axe J1 ;
- largeur du bras 2 : 125 ; rayon R120,3 ;
- hauteur : 558.

Caractéristiques ([FANUC-SR] tab. 3.1, p. 22) :

- débattements et vitesses : J1 ± 142° (720 °/s), J2 ± 145° (780 °/s), J3 200 de course (1 800 mm/s), J4 ± 720° (3 000 °/s) ;
- charge 3 kg ; masse 19 kg ; IP20.

### 3.2 Nomenclature

| Où | Quoi | Fabricant / référence ou taille | Cotes clés | Source | État dans l'atelier |
|---|---|---|---|---|---|
| Socle, haut | Moteur J1 | βiS ; **déduit** β0.4/5000iS sans frein (□60) : le seul frein publié est celui de J3 | □60, centrage φ50 h7, 4 trous φ5,5 sur φ70, 75 de long | [FANUC-SR] fig. 3.1 (a) ; [FANUC-BIS] fig. 3 (d) | présent (2026-12-09) : β0.4iS sans frein (`servo60`, fiche `servomoteur_fanuc_b04is.json`) ; bride d'adaptation φ 93 × 6,5 et quatre vis M5 × 12 posées entre lui et le réducteur (étape 7, 2026-12-10, **déduites**, voir `INTERIEURS.md`) |
| Coude | Moteur J2 | **déduit** β0.2/5000iS sans frein (□40) | □40 × 59,5 | idem ; [FANUC-BIS] fig. 3 (a) | présent (2026-12-09) : β0.2iS (`servo40`) dans le site ; le fichier autonome, plafonné, montre un alias de taille (organe □60 ou CSF-20-2UH à l'échelle uniforme) (β0.4iS × 2/3) |
| J1, J2 | Réducteurs | Harmonic Drive, **déduit fort** (même graisse A98L-0040-0230 que les réducteurs du LR Mate) ; 4 g (5 ml) par axe tous les 1,5 an, par deux bouchons M4 × 6 A97L-0218-0417#040606 sur le dessus du bras J1 | — | [FANUC-SR] § 7.3.2 | CSF-20-30-2UH à l'échelle 1 aux deux axes (`hd20`, 2026-12-09) ; rapport du modèle 30, rapport de l'axe 30 (déduit) |
| J1, J2 | Rapport | **déduit** : 30. 720 °/s = 120 tr/min, 5 000 / 120 = 42 ; 780 °/s = 130 tr/min, 5 000 / 130 = 38. 30 est le rapport du catalogue juste en dessous, ce qui impose la série CSF ou CSG (pas la CSD) | — | [FANUC-SR] tab. 3.1 ; [HD-CSF-C] | absent |
| Bras J2 | Moteur J3, sur sa plaque coulissante | βiS (taille non publiée) | 3 vis de plaque | [FANUC-SR] p. s-4, fig. 3 (b) | site : moteur de la vis BNS 2020 à l'entraxe de la courroie 355-5MGT (x 102,57, 2026-12-09) ; plaque posée (site, 2026-12-09) sous la bride du moteur J3, de z 77,97 à 83,97 dans le repère de la vis, moteur remonté de 6 mm par la fiche de la vis |
| Bras J2, sous le moteur J3 | Unité de frein de l'axe J3 | frein séparé ; bouton de desserrage sur le bras | — | [FANUC-SR] fig. 3.1 (a) ; p. s-3, fig. 3 (a) | posé, site seul (fiche 10, Kendrion Servo Line taille 04, choisi) : entre la plaque et le moteur J3, qui monte de 38 mm (sous la plaque, la poulie touche presque le fond du bras) ; entretoise et arbre prolongé déduits (docs/INTERIEURS.md) |
| Bras J2 | Courroie J3 (moteur → écrou de vis) | profil et nombre de dents non publiés | entraxe ≈ 100 (déduit) | [FANUC-SR] p. s-4 ; § 7.1.2 | site : courroie Gates PowerGrip GT3 355-5MGT-09 (71 dents), poulies P16 / P40-5MGT (déduit : catalogue de la bonne taille) ; fichier autonome : ancien modèle ; sans tendeur |
| Bras J2 | Moteur J4 et courroie J4 (→ écrou de cannelure) | non publiés | — | [FANUC-SR] fig. 3.1 (a) | site : même courroie GT3 que J3, moteur à (102,57 ; 26) ; fichier autonome : ancien modèle (`mot4`) |
| J4 | Rapport | **déduit** : au plus 10 (3 000 °/s = 500 tr/min, 5 000 / 500 = 10). Ce ne peut donc être qu'une réduction par poulies, sans réducteur harmonique | — | [FANUC-SR] tab. 3.1 | juste (poulies seules) |
| Bout du bras J2 | Vis à billes cannelée | **déduit** THK BNS 2020 : la tige mesure φ20 h7 et son alésage φ14 ([FANUC-SR] fig. 4.1 (a), p. 43), soit exactement le d = 20 / db = 14 de la BNS 2020 | pas 20 ; écrou de vis D 62, bride 78, L 54 ; écrou de cannelure D 56, bride 72, L 63 | [FANUC-SR] fig. 4.1 (a) ; [THK-BNS] A15-306 | présent mais faux : tige de 20 juste, pas de 20 animé (2026-12-09) ; site : modèle BNS 2020 (écrous φ62 / φ56, brides φ78 / φ72), fichier autonome : ancien modèle |
| Vis | Contradiction de vitesse | à 1 800 mm/s, un pas de 20 demande 5 400 tr/min à l'écrou ; la limite DN 70 000 de la BNS 2020 donne environ 3 400 tr/min. Le pas réel est donc plus long, ou la vitesse publiée est atteinte en combinant les deux écrous (non publié) | — | [THK-BNS] ; déduit | — |
| Vis | Graisse | A98L-0040-0329, au pinceau, tous les 6 mois | — | [FANUC-SR] § 7.3.3 | — |
| Socle, panneau arrière | Boîtier à piles | 4 piles C LR14, A98L-0031-0027 ; couvercle, couvercle du boîtier, tige d'extraction | — | [FANUC-SR] § 7.3.1 | site : monté dans la plaque arrière, par une fenêtre de 72,4 mm percée à la taille de son corps ; bride et capuchon de 89,7 × 77,0 mm (noirs, quatre vis d'angle et deux vis latérales) à fleur de la face arrière (x −132), à la place du couvercle noir de la CAO. Cotes **déduites** des fig. 7.3.1 (a) et 5.2 (b) (±1,5 mm), place z 262 / y 0 **déduite** (étape 7 ter, 2026-12-10) |
| Socle → bras J2 | Gaine extérieure en arc, lisse, spirale de protection et presse-étoupe à chaque bout | non publiés | φ 20 (CAO) | [FANUC-SR] fig. 1.2 (a), 3.1 (a), 3.3 (a) | présent (2026-12-21) : `gaineSR`, souple, de longueur constante ; presse-étoupes et spirales **déduits** (la CAO la dessinait annelée d'un bout à l'autre) |
| Intérieur | Faisceau vers les moteurs (puissance, codeurs) et connecteurs | non publiés | — | — | présent, tracé déduit (`cablesScara`, 2026-12-09) : du pied de la gaine aux moteurs J1 (`cx`), J2 (`cx`), J3 et J4, et au bornier du boîtier à piles (départ : tête de la 1re vis du bornier, (−73,5 ; −25,3 ; 278,6) ; le boîtier est dans la plaque arrière, étape 7 ter, 2026-12-10) |
| Dos du socle | Entrée du câble de la baie, borne de terre, entrées d'air | — | — | [FANUC-SR] § 7.2.3 ; fig. 5.2 (b) | en partie (étape 7, 2026-12-10, site) : plaque de raccordement de l'axe 1 démontable, avec l'entrée de câble, la fenêtre du boîtier à piles (son capuchon la ferme ; le couvercle noir de la CAO n'est gardé que dans le fichier autonome), trois raccords d'air (AIR1 φ 6, AIR2 et AIR3 φ 4, places mesurées sur la fig. 5.2 (b), vue A) et quatre vis M4 × 12 (**déduites**) ; câble de la baie, borne de terre M4 et étiquettes posés le 2026-12-21 (`dosSocleSR`) ; pas de connecteur circulaire au dos du SR-3iA (fig. 5.2 (b)) |
| Semelle du socle | Vis de fixation du robot | 4 vis M8 × 30, résistance à la traction ≥ 1 200 N/mm² (classe 12.9), 28 N·m ; rondelles « livrées avec le robot », sans cotes | trous φ 9 à 60 mm de l'axe 1 en x et en y | [FANUC-SR] § 1.2.1, fig. 1.2.1 (a) (p. 10 du manuel, PDF p. 22) ; fig. 1.2 (a) ; annexe B | présent (étape 7, 2026-12-10) : vis ISO 4762 (tête φ 13 × 8) et rondelles ISO 7089 8,4 / 16 × 1,6 (**déduites**) ; les têtes de la CAO sont retirées dans la chaîne (site) et au chargement (fichier autonome) ; la tige est noyée dans la semelle, qui n'a pas de trou |
| Socle, coffret arrière (option) | Électrovannes | SMC, spéc. FANUC A97L-0218-0147#D2 ou -0153#D2 (2 distributeurs doubles, 4 sorties RO1 à RO4 φ 4) ; air de 0,49 à 0,69 MPa ; section utile 1,95 mm² (Cv 0,11) ; série SMC non publiée | **déduites** (voir `INTERIEURS.md`) | [FANUC-SR] § 5.1, tab. 5.1 (a), p. 55 (PDF p. 67) ; fig. 5.2 (b) | présent comme bloc déduit (étape 7, 2026-12-10, site et autonome, écorché) : embase, deux corps, quatre bobines et connecteurs, quatre raccords φ 4, deux vis M3, vissé derrière la plaque arrière ; les tubes vers RO1 à RO4 ne sont pas tracés |
| Bras J2 | Connecteur d'outil (EE) | Hirose RM15WTPZ-12P(76) droit ou RM15WTLP-12P coudé, bride JR13WCC ; bouchons A97L-0118-0757#21 ; entrées et sorties RI × 4 / RO × 4 ; air φ6 × 1, φ4 × 2 | — | [FANUC-SR] tab. 5.2 (a) ; tab. 3.1 | présent (2026-12-21) : prise ronde, raccords d'air et bouton du frein sur le panneau du capot (`prisesCapotSR`) ; forme **déduite**, sans la référence Hirose |
| Bras J2 | Capot | A290-7116-X402 ; 4 vis de capot A290-7116-X409 par en dessous (2,0 N·m) ; 4 vis M4 × 8 A97L-0218-0504 dessus (0,8 N·m) | — | [FANUC-SR] fig. 7.3.3 (a), p. 80 | présent (étape 7, 2026-12-10) : site, coque de 3 mm en résine (**déduite**), percée pour la tige et le presse-étoupe, quatre bossages M4 et trois nervures ; se lève dans la vue éclatée avec le panneau des prises ; ses vis par en dessous et dessus sont posées |
| J1 | Butée mécanique | goupille élastique A6-PS-8X30S (φ 8 × 30 lus dans la référence) | dépasse de 12 sous le bras 1 (lu sur la figure) | [FANUC-SR] fig. 3.3 (a), p. 30 ; § 7.2.4 | présente (étape 7, 2026-12-10) : goupille sous le bras 1, qui bute sur le flanc du bossage arrière du socle à ±142° ; azimut (dans l'axe du bras), rayon (**déduit** 91 mm ; 82,5 lus sur la figure) et contre-butée (**déduits**) ; la plage de l'atelier est celle du robot (±142°) |
| J3 | Butées mécaniques haute et basse | — | — | [FANUC-SR] § 7.2.4, fig. 7.2.4 (a), 8.3 (a) | présentes (étape 7, 2026-12-10) : bout de tige en acier et butée côté plus aux cotes de la figure, colliers à vis M3 (**déduites**) ; tige allongée de 80 mm pour la course de l'atelier (250 mm) |
| Chaque axe | Repères de calage | — | — | [FANUC-SR] § 8.3, fig. 8.3 (a) | présents pour J1, J2 et J4 (étape 7, 2026-12-10) |

### 3.3 Taille de catalogue qui loge

| Axe | Enveloppe réd. | Réducteur qui loge | Dépassement | Enveloppe moteur | Moteur retenu | Dépassement |
|---|---|---|---|---|---|---|
| J1 | 43 × 20 | CSF-20 composant φ70 × 33,5 (rapport 30) ; CSF-25 φ85 × 37 | + 13,5 (+ 17) | 33 × 84 | β0.4iS sans frein, □60 × 75 | loge |
| J2 | 37 × 16 | CSF-20 composant φ70 × 33,5 (même graisse que J1) ; CSF-17 φ60 × 32,5 | + 17,5 (+ 16,5) | 27 × 60 | β0.2iS sans frein, □40 × 59,5 | loge |

## 4. Delta : ABB IRB 360 FlexPicker

Le Delta de l'atelier a ses propres cotes (`DELTA` : Rb 200, Rp 50, La 300, Lb 650). Il a 3 axes, comme la version « 3D » de
l'IRB 360, qui n'a pas de réducteur d'axe 4 ([ABB-MAN] § 3.5.2). On reprend ici la construction et la nomenclature de l'IRB 360,
pas ses dimensions. La visserie et les joints posés à l'étape 7 (2026-12-10), puis les blocs moteur + réducteur et le capot haut (2026-12-11), gardent leurs tailles réelles : l'échelle entre le manuel et l'atelier est k = 1,00 (rayon d'axe des bras,
199,5 ± 3 mm lus sur la fig. p. 59 de [ABB-MAN], contre Rb = 200), voir `docs/INTERIEURS.md`, « Delta : visserie, joints, bouchons, platines ».

### 4.1 Disposition publiée

D'après [ABB-MAN] § 2.2, p. 44 : bras supérieurs des axes 1 à 3, moteur de l'axe 4, carte de mesure (SMB), arbre télescopique de
l'axe 4, bras parallèles, plateforme mobile, kit de vide en option. Chaque axe 1 à 3 porte un **bloc réducteur + moteur** monté
d'une seule pièce (« gearbox unit », § 4.3.10, fig. p. 195).

Matières ([ABB-MAN] p. 254) :

- carters de moteur et arbre télescopique : aluminium ;
- bras supérieurs et barres : fibre de carbone ;
- carters de réducteur et socle : fonte, ou fonte à graphite sphéroïdal ;
- freins et moteurs : aimants néodyme ;
- réducteurs : huile et graisse ;
- couvercle de transmission et câbles : plastique et caoutchouc.

Fixation ([ABB-PS] § 1.3.3, p. 21 à 23) : 3 appuis à 120° sur un rayon de 350, enveloppe extérieure de 3 × R398, vis M12
serrées à 70 N·m.

### 4.2 Nomenclature

| Où | Quoi | Fabricant / référence ou taille | Cotes clés | Source | État dans l'atelier |
|---|---|---|---|---|---|
| Socle, axes 1 à 3 | Bloc réducteur + moteur | ABB ; type et rapport du réducteur **non publiés** (manuel de lubrification 3HAC042927-001 réservé aux clients) | 16 kg le bloc ; 4 vis M10 × 30 et rondelles 16,5 × 20 × 2 (33 N·m) | [ABB-MAN] § 4.3.10, p. 194 à 197 | présent (2026-12-11) : bloc modélisé d'après [ABB-MAN] (fiche `outils/modeles/specs/bloc_moteur_reducteur_abb_irb360_axes13.json`, organe `bloc_abb`) : carter de fonte, moteur couché parallèle à l'axe du bras, deux étages droits 16/90 (lus) et 13/66 (déduit), rapport 28,56 ; à l'échelle min(1, Rb / 200) ; ses quatre vis M10 × 30 (rondelle ISO 7089 Ø 10,5 × 20 × 2) entrent de 20 mm dans un voile du bâti (déduit) |
| Chaque bloc | Connecteurs du moteur | R3.MP1 à 3 (puissance), R3.FB1 à 3 (codeurs) ; schéma 3HAC028647-009 | — | [ABB-MAN] § 4.3.10, p. 196 ; fig. p. 225 | présent, forme **déduite** : les embases (rectangulaires, comme les prises de la fig. p. 225) sont sur le dessus du bloc arrière du moteur, dans le modèle du bloc ; les prises les coiffent, les câbles vont sous le capot jusqu'au boîtier de jonction |
| Chaque réducteur | Huile et bouchon | huile ; vidange une seule fois, après 30 000 h ; bouchon serré à 3 N·m au Loctite 243 (certains robots en ont deux) | — | [ABB-MAN] § 3.5.2, p. 133-134 | présent : trois bouchons magnétiques sur le carter du bloc (remplissage, niveau, vidange ; place et taille déduites de la fig. 616) |
| Chaque bras | Fixation du bras supérieur | 6 vis M6 × 40 par bras (12.9, 11 N·m) sous un cache ; bride tenue par 2 vis M6 × 20 avec bague d'étanchéité | — | [ABB-MAN] § 3.5.2, p. 134 ; § 4.3.4, p. 176-178 | six vis (cercle de perçage Ø 48, déduit) dans la bride de Ø 70 de l'arbre de sortie du bloc, sous le cache (Ø 61, déduit) ; la bague d'étanchéité est le joint à lèvre du bloc ; la bride et ses deux vis M6 × 20 ne sont pas dessinées (le bloc porte sa propre sortie) |
| Socle | Couvercle de transmission et joints | — | — | [ABB-MAN] § 3.5.2 | absent |
| Moteurs | Freins et bouton de desserrage | unité interne de desserrage des freins | — | [ABB-MAN] § 2.4.6 ; p. 254 | présent : frein à manque de courant dans le moteur du bloc (disque, armature, électroaimant ; forme déduite) ; bouton de desserrage absent |
| Socle (centre) | Moteur et réducteur de l'axe 4 | bloc fixé par 3 vis M6 × 25 et rondelles 6,4 × 12 × 1,6 ; bague d'étanchéité à lèvre | — | [ABB-MAN] § 4.3.11, p. 198-200 | absent (Delta à 3 axes) |
| Axe 4 | Arbre télescopique, 2 cardans | aluminium ; cardan 3HAC046664-001 (remplace 3HAC028132-001) ; vis pointeau ; graisseur à bille DIN 3402 | — | [ABB-MAN] § 3.3.1 à 3.3.3, p. 103 ; historique des révisions | absent de l'atelier ; un modèle procédural existe (`delta_details`, non utilisé) |
| Socle | Carte de mesure (SMB) et sa pile | DSQC 633A, ou RMU101 3HAC044168-001 (pile à 3 contacts, plus durable) | — | [ABB-MAN] § 3.4.1, p. 124-125 | présent, forme **déduite** (2026-12-22) : carte avec ses composants, deux connecteurs et sa pile ; sur une machine faible, bloc simplifié |
| Socle | Couvercle du socle | joint torique creux ; 12 vis à collerette M6 × 20, rondelles plastique et joints caoutchouc | — | [ABB-MAN] § 4.3.1, p. 165 | présent : capot haut déposable, disque (Ø 741 à Rb = 200, le réel Ø 700) échancré au-dessus de chaque bras, qui coiffe les trois moteurs, arcade au-dessus de chaque bras ; douze vis, rondelles et joints, joint torique creux ; hauteur, arcades, collerette et joint déduits |
| Robot, fixation | Vis M12 | vis M12 sous rondelle d'étanchéité caoutchouc / métal, 70 N·m ; platine du cadre « 20 +5/0 » ; M12 × 50 (p. 62) ou M12 × 70 inox (p. 65, longueur selon le cadre) | 3 vis à R 370 sur l'IRB 360 | [ABB-MAN] § 2.4.5, p. 62-65 | présent, adapté : deux vis M12 × 50 sur deux platines de 20 mm contre la poutre basse du portique (l'atelier n'a qu'une patte) ; rondelle de montage et joint EPDM non dessinés |
| Bras supérieurs | Bras | fibre de carbone | — | [ABB-MAN] p. 254 | présent : tissu sergé 2×2 sombre sous vernis brillant, dessiné à l'exécution (mèches de 2,8 mm, **déduit** : le manuel ne montre pas le tissage) |
| Bras parallèles | Tubes, billes, bagues de palier | tubes en carbone ; bagues de palier 3HAC028087-001 (blanches, sans entretien) ou 3HAC2091-1 | — | [ABB-MAN] p. 254 ; « Replacement of bearing rings », p. 179 | présent (coupelles sur billes), forme non sourcée |
| Bras parallèles | Ensembles à ressorts (crochet + ressort) | contrôle toutes les 500 h, à graisser s'ils grincent | — | [ABB-MAN] § 3.3.9, p. 117-118 | présent (ressorts et colliers), forme non sourcée |
| Plateforme | Kit de vide (option 218-9) | 7 bar d'alimentation, vide de 0,75 bar | — | [ABB-MAN] § 2.5.3 ; [ABB-360] | présent |

## 5. 2R et 3R : constructions proposées

Ces deux robots sont pédagogiques et n'ont pas de modèle réel. On propose des articulations du commerce, choisies pour loger
sans déformation dans la place qu'offre l'atelier. Toutes les tailles ci-dessous sont des **choix**, avec leurs cotes publiées.

### 5.1 Catalogues utilisés

- **Actionneurs FHA-C mini** (réducteur harmonique + moteur plat, arbre creux pour les câbles), [HD-FHA] § 1-5, p. 9-10 :

| Modèle | Cotes | Masse (codeur incrémental) | Couple maxi (rapport 50) |
|---|---|---|---|
| FHA-8C | □50 ; centrage φ49 h7 ; sortie φ33,5 h7 ; arbre creux φ6,2 ; 48,5 de long ; 4 trous φ3,4 sur φ58 ; 6 × M3 × 5 sur φ25,5 | 0,40 kg | 3,3 N·m |
| FHA-11C | □60 ; φ59 h7 ; 56 de long ; 4 trous φ4,5 sur φ70 ; 6 × M4 sur φ33 | 0,62 kg | 8,3 N·m |
| FHA-14C | □75 ; φ74 h7 ; 66 de long ; 4 trous φ5,5 sur φ88 ; 6 × M5 sur φ44 | 1,2 kg | 18 N·m |

  Les trois tailles ont un connecteur moteur AMP 350715-1 et un connecteur codeur Hirose HR25-9TP-16P, sur des câbles de 300
  et 260.
- **Ensembles CSF-2XH-F mini** ([HD-MINI] tab. 183-1, p. 183) : CSF-5 φ26,5 × 20,5 (25 g) ; CSF-8 φ40 × 31 (100 g) ;
  CSF-11 φ54 × 38,3 (150 g) ; CSF-14 φ68 × 45 (295 g).
- **Moteurs FANUC βiS □40** ([FANUC-BIS] fig. 3 (a), (b)) : β0.2iS 59,5 de long (95 avec frein), β0.3iS 73,5 (109).

### 5.2 2R

Enveloppes actuelles, à l'échelle uniforme :

- axe 1 : réducteur r 24,5 × 31,7, moteur de demi-largeur 24,8 × 75 ;
- axe 2 : réducteur r 20,7 × 26,8, moteur 21 × 63.

| Axe | Proposition | Loge ? | État dans l'atelier |
|---|---|---|---|
| 1 | CSF-8-50-2XH-F (φ40 × 31) + β0.2iS sans frein (□40 × 59,5) | oui, sans dépassement | site : CSF-8-50-2XH-F (`hd8xh`) et β0.2iS (`servo40`) posés (2026-12-09), lanterne (plaque tenue par les deux trous φ4,5 du moteur, quatre colonnes ; 2026-12-10) et accouplement à soufflet (déduits), cale de sortie de 2,9 ; fichier autonome : CSF-20-30-2UH × 0,55 et β0.4iS × 2/3 |
| 2 | CSF-8-50-2XH-F + β0.2iS | réducteur + 4,2 en longueur hors tout, + 1,3 au-dessus du plat (le générateur d'onde entre dans l'alésage) ; moteur loge | idem (2026-12-09) : bride carrée noyée de 1,3 dans un lamage du plat 1 (déduit) |
| Variante | FHA-8C-50 aux deux axes : un seul bloc, arbre creux pour les câbles de `cablage2R` | axe 1 : oui ; axe 2 : + 4 en largeur | — |

Vérifié : le générateur d'onde du CSF-8-2XH-F est alésé à φ3 H7 ([HD-MINI] tab. 184-1, φT) ; l'arbre φ8 du β0.2iS n'y entre pas. L'atelier
pose un accouplement à soufflet φ8 / φ3 (déduit) dans une lanterne sous le plat (`docs/INTERIEURS.md` § 6, « 2R »).

Étape 7 (2026-12-10, `docs/INTERIEURS.md`, « Plan 2R : connecteurs, câbles, butées, visserie, repères ») :

| Pièce | Valeur | Source |
|---|---|---|
| Vis de la bride de sortie, par axe | 4 × M3 sur φ15,5, 2,0 N·m ; longueur déduite (M3 × 18 à l'axe 1, M3 × 14 à l'axe 2) | [HD-MINI] tab. 193-1 |
| Vis de la bride carrée, par axe (montage du catalogue) | 2 × M3 sur φ37,5 dans les taraudages a-b, par-dessous, 0,85 N·m ; longueur déduite (M3 × 14 à l'axe 1, M3 × 16 à l'axe 2) | [HD-MINI] tab. 192-1, fig. 193-1 « Part A » |
| Vis de plus de la bride carrée, par axe | 2 × M3 × 10 dans les trous lisses c-d (φ3,4), par-dessus | déduites ; [HD-MINI] tab. 184-1 pour les trous |
| Trous de la bride du moteur | β0.2iS : 2 trous φ4,5 sur φ46, à 45° (repère du moteur), centrage φ30 × 2,5 ; fichier autonome (β0.4iS × 2/3) : 4 trous φ3,7 sur φ46,7 | [FANUC-BIS] fig. 3 (a), 3 (d) |
| Vis de bride du moteur, par axe | 2 × M4 × 14 (autonome : 4 × M3 × 10), têtes sur la face arrière de la bride | trous imprimés ; vis déduites |
| Plaque de la lanterne, par axe | disque d'aluminium φ58 × 8, alésage φ30 (autonome : φ33,3), taraudée M4 | déduite |
| Colonnes de la lanterne, par axe | 4 × φ7 × 24 (acier) sur les axes x et y à ρ = 24,5, vis M4 × 14 par-dessous ; plaque à 32 sous le plat | déduites |
| Fiche et prise de puissance, par moteur | AMP D-3200M 3-179554-3 ; boîtier 3-178129-6, kit A06B-6114-K240 | [FANUC-BIS] connecteurs, fig. 3 (a) |
| Fiche et prise du codeur, par moteur | AMP D-2100D 1-1318115-6 ; boîtier 1-1318118-6, kit A06B-6114-K241 | [FANUC-BIS] connecteurs, fig. 3 (a) |
| Butée de l'axe 1 | goupille φ4 à ρ = 42, plot 6,2 × 10 × 12 ; contact à ± 173° (limite de l'atelier ± 170°) | déduite |
| Butée de l'axe 2 | goupille φ8 à ρ = 32, plot 21 × 11 × 14 ; contact à ± 153° (limite de l'atelier ± 150°) | déduite |
| Repères de zéro | un trait de 0,9 mm de chaque côté de chaque axe, côté +y | pratique FANUC [FANUC-LR] § 8.3 ; déduits |

### 5.3 3R

Le 3R reprend le SR-3iA à l'échelle 0,75 (bras de 170 et 130). Enveloppes actuelles :

- J1 : réducteur 31 × 13, moteur 23 × 56 ;
- J2 : 27 × 12 et 19 × 44 ;
- J3 : 13 × 7 et 10 × 32.

| Axe | Proposition | Loge ? | État dans l'atelier |
|---|---|---|---|
| J1 | FHA-11C-50 (□60 × 56) à la place du couple réducteur + moteur (69 de long disponibles) | longueur : oui ; demi-côté 30 ≤ 31 (les coins, à 42, sortent du cylindre) | site : FHA-11C-50 posé (2026-12-09), face de sortie au plan de joint, dans le socle (rayon libre mesuré 49,4 : coins et boîte des câbles logent) ; fichier autonome : organe type aplati × 2,3 |
| J2 | FHA-8C-50 (□50 × 48,5 ; 56 disponibles) | oui en longueur ; demi-côté 25 ≤ 27 | site : FHA-8C-50 posé (2026-12-09), rayon libre mesuré ≥ 41,5 ; fichier autonome : organe type × 2,2 |
| J3 | CSF-5-30-2XH-F (φ26,5 × 20,5) + micro-moteur (référence à trouver) | réducteur : + 0,25 en rayon, + 13,5 en longueur | site : CSF-5-30-2XH-F et FAULHABER 2232 S 024 BX4 + IE3-1024 posés (2026-12-09) ; platine sur quatre colonnettes, courroie, broche sur deux roulements 61902 et écrou KM2, porte-outil : refaits le 2026-12-21 (**déduits**, voir `INTERIEURS.md`) ; autonome : replis |
| Semelle | Vis de fixation du robot | 4 vis M6 × 25 et rondelles 6,4 / 12 × 1,6, à 45 mm de l'axe | SR-3iA × 0,75 : **déduites** | [FANUC-SR] § 1.2.1 (le SR-3iA : M8 × 30, 28 N·m, à 60 mm) ; ISO 4762, ISO 7089 | présentes (étape 7, 2026-12-10) : têtes de la CAO retirées (dans la chaîne sur le site, au chargement dans le fichier autonome), vis traversant la semelle, rondelles dessous la tête |
| Carénage | Socle, coffret, plaque arrière, bras 1, capot de l'axe 1, couvercle de l'axe 2, capot du bras 2 | **déduits** : ceux du SR-3iA × 0,75 (coques de fonderie de 2,4 mm, capot de résine de 2,25 mm) | voir `INTERIEURS.md` (« 3R : carénage creux ») | [FANUC-SR] fig. 7.3.2 (a), 7.3.3 (a) ; CAO du SR-3iA × 0,75 | présents (étape 7 ter, 2026-12-10, site seul) : coques creuses, capot du bras 2, plaque arrière (avec ses vis M3 × 10 déduites), capot de l'axe 1 et couvercle de l'axe 2 démontables ; l'actionneur de l'axe 1 est tourné de 120° pour que la boîte de ses câbles loge dans le socle |
| Tous | Faisceau dans l'arbre creux des FHA (φ6,2 pour le FHA-8C) | — | présent, tracé déduit (`cables3R`, 2026-12-09) : deux câbles de φ2,8 par les arbres creux, jusqu'aux nappes du micromoteur de l'axe 3 ; câbles des deux FHA et gaine extérieure depuis le 2026-12-21 |

## 6. Introuvable ou non publié

1. **Références des moteurs et réducteurs FANUC** du LR Mate 200iD et du SR-3iA. Elles sont dans les manuels de maintenance
   (liste des pièces), par exemple B-83495EN pour le LR Mate, qui ne sont pas en accès libre chez FANUC. Les tailles du présent
   document sont déduites (vitesses, couples, graisse).
2. **Plan du poignet du LR Mate** (transmission de J5 et de J6 : courroies, renvois, roulements).
3. **Trajet interne du faisceau** et connecteurs internes, sur le LR Mate et le SR-3iA. Seules les entrées et sorties sont
   publiées.
4. **Matière, épaisseur de paroi, nervures et joints des carters FANUC.** Les manuels d'opérateur ne donnent que le contour
   coté. Pour l'IRB 360, les matières sont publiées (§ 4.1), pas les épaisseurs.
5. **Type, taille et rapport des réducteurs de l'IRB 360**, et ses moteurs (manuel de lubrification 3HAC042927-001 et
   catalogue de pièces réservés).
6. **Catalogue des composants plats CSD-2A** de Harmonic Drive. Les téléchargements essayés sur harmonicdrive.de ont renvoyé
   des pages HTML. Cette série logerait mieux dans les enveloppes courtes du 6 axes.
7. **Vis à billes du SR-3iA** : pas réel et référence (§ 3.2, contradiction de vitesse). **Courroies du SR-3iA** : profil,
   largeur, nombre de dents, tension.
8. **Références des couvercles du LR Mate**, de leurs vis et de leurs joints.
9. **Micro-moteur du J3 du 3R** : aucune fiche relevée ici sous □40.
10. **Couples nominaux des CSF-8 à CSF-14** : non relevés dans ce travail ; ils sont dans [HD-CSF-C] et [HD-MINI].

## 7. Sources

| Clé | Document | Numéro, édition | URL |
|---|---|---|---|
| [FANUC-LR] | FANUC, *LR Mate 200iD Mechanical unit Operator's manual* (copie Haas Automation) ; page du PDF = page imprimée + 32 à + 35 | B-83494EN/06 | https://HaasCNC.com/content/dam/haascnc/en/service/reference/fanuc-manuals/Fanuc%20Robot%20LR%20Mate%20200iD%20Operators%20Manual.pdf |
| [FANUC-LR-CAT] | FANUC, catalogue LR Mate 200iD series | LRMateiD(E)-07c | https://www.fanuc.co.jp/en/product/catalog/pdf/robot/LRMateiD(E)-07c.pdf |
| [FANUC-SR] | FANUC, *SR-3iA, SR-6iA Mechanical unit Operator's manual* (copie Reshape Automation) ; page du PDF = page imprimée + 12 | B-84024EN/08 (2018) | https://res.cloudinary.com/reshape-prod/image/upload/v1708108293/products/documents/zvbkt3kufeeaujufimth.pdf |
| [FANUC-SR-CAT] | FANUC, catalogue SCARA | RSCARA(E)-10 | https://www.fanuc.co.jp/en/product/catalog/pdf/robot/RSCARA(E)-10.pdf |
| [FANUC-BIS] | FANUC, *AC servo motor βiS series Descriptions* (document remis par FANUC à ses clients ; pas de copie chez un distributeur) | B-65302EN/01 | — |
| [HD-CSF-U] | Harmonic Drive LLC, *CSG/CSF Gear Units* | — | https://web.archive.org/web/20250215092337/https://www.harmonicdrive.net/_hd/content/documents1/CSG-CSF_GearUnits.pdf |
| [HD-CSF-C] | Harmonic Drive LLC, *CSG/CSF Component Sets* | — | https://www.harmonicdrive.net/_hd/content/documents/CSG-CSF_Component.pdf |
| [HD-CSD] | Harmonic Drive LLC, *CSD Gear Units* | — | https://web.archive.org/web/20240523223119/https://www.harmonicdrive.net/_hd/content/documents1/CSD_GearUnits.pdf |
| [HD-MINI] | Harmonic Drive LLC, *CSF Mini Gear Units* | — | https://web.archive.org/web/20261102212914/https://www.harmonicdrive.net/_hd/content/documents/CSF-Mini_GearUnits.pdf |
| [HD-FHA] | Harmonic Drive LLC, *FHA-C mini series AC servo actuator* | — | https://web.archive.org/web/20260814011438/https://www.harmonicdrive.net/_hd/content/documents1/FHA_MINI.pdf |
| [SMC-MHF2] | SMC, *Low Profile Air Gripper, MHF2 series* (pince à deux doigts extra-plate), p. 465-484 du catalogue | 6-3-p0465-0496 | https://www.smcworld.com/catalog/en/rotary_airchuck/MHF2-E/6-3-p0465-0496-mhf2_en/data/6-3-p0465-0496-mhf2_en.pdf |
| [THK-BNS] | THK, catalogue général, « BNS Heavy Load Type » | A15-306 (515-1E) | https://tech.thk.com/en/products/pdfs/en_a15_306.pdf |
| [ABB-MAN] | ABB, *Product manual IRB 360* (copie Carolina Motion Controls) | 3HAC030005-001 rév. AD | https://carolinamotioncontrols.com/content/abb-robotics/IRB-360/ABB-IRB-360-Manual.pdf |
| [ABB-PS] | ABB, *Product specification IRB 360* (copie Université de Liège) | 3HAC029963-001 rév. Z | https://matheo.ulg.ac.be/bitstream/2268.2/19593/46/3HAC029963%20PS%20IRB%20360%20on%20IRC5-en.pdf |
| [ABB-360] | ABB, fiche IRB 360 FlexPicker | 2022-08-29 | https://library.e.abb.com/public/f03878770fef4c2c93757953373aed9b/IRB%20360_datasheet_20220829.pdf |

Les références FANUC du type A97L-…, A98L-…, A290-… sont les numéros de spécification que donne le fabricant dans ses
manuels. Les manuels hébergés par des distributeurs sont des documents du fabricant, identifiés par leur numéro.

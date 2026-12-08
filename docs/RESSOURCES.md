# Ressources 3D pour un atelier ultra réaliste (recherche du 2026-12-07)

> Rangé dans `docs/` le 2026-12-07. Tous les chemins cités ici partent de la racine du dossier (`E:\fichier 3D robot\`).

Objet de la recherche : tous les modèles 3D utiles pour améliorer les robots, leur intérieur
(tout ce qu’il faut pour qu’un robot fonctionne) et l’atelier industriel. **Téléchargés seulement, rien
n’était intégré dans `atelier_autonome.html`.** Depuis l’usine réelle (2026-12-07, voir § « Intégré » ci-dessous), une partie l’est.

- Sans compte, déjà sur le disque : `ressources/` (356 éléments, 2,7 Go) (script relançable `outils/telechargement/telecharger_ressources.py`,
  liste fichier par fichier avec source et licence dans `ressources/manifeste.json`).
- Avec un jeton Sketchfab : 27 modèles ajoutés à `outils/telechargement/telecharger_sketchfab.py`
  (dossiers `armoire`, `pneumatique`, `mecanique`, `atelier`, `interieurs`).
- Écorchés déjà faits avant (moteur, Harmonic Drive, RV, vis à billes cannelée…) : voir `INTERIEURS.md`.

## 1. De quoi un robot a besoin pour fonctionner (ce que l’atelier doit pouvoir montrer)

Un robot industriel n’est pas seulement un bras : c’est un **système** (bras + armoire de commande +
pupitre + outil + capteurs + énergie + sécurité de la cellule). Découpage tiré des manuels constructeur,
de la norme de cellule et de la littérature :

| Sous-système | Organes | Où on l’a |
|---|---|---|
| **Chaîne d’axe** (×6) | servomoteur AC à aimants, frein à manque de courant, codeur absolu (pile de sauvegarde), réducteur (RV sur axes 1-3, Harmonic Drive au poignet), roulement principal à rouleaux croisés, butées | écorchés faits (`INTERIEURS.md`) ; + `interieurs_odri/` (vrai actionneur à courroies), roulements `cao_freecad/Mechanical Parts/Bearings`, Sketchfab `interieurs` |
| **Transmission du poignet** | arbres creux concentriques, renvoi conique, courroies crantées | poulies GT2 + `interieurs_odri` (courroies AT3) ; renvoi conique : à générer (paramétrique) |
| **Harnais** | faisceau moteur + codeurs, tuyaux d’air, chaîne porte-câbles, connecteurs | `modular_electric_cables` (Poly Haven), maillons `cable-chain-links` (FreeCAD), Sketchfab `mecanique` |
| **Armoire de commande** | PC de commande, alimentation de puissance + variateurs d’axes (un par moteur), carte de sécurité, alimentation 24 V, ventilation, disjoncteurs, sectionneur, borniers, rail DIN ; KUKA KR C4 : KPC, KPP, KSP, CCU, SIB | `cao_freecad/Electrical Parts` (disjoncteur Schneider, alimentations, ventilateurs, boutons), rail DIN EN 60715, `power_box_01`, `utility_box_*`, Gazebo `Electrical Panel`, Sketchfab `armoire` (armoires, S7-1200, carte de variateur) |
| **Pupitre d’apprentissage** | écran tactile, bouton d’arrêt d’urgence, interrupteur d’homme mort (3 positions) | arrêt d’urgence et boutons 22 mm (FreeCAD) ; **pupitre lui-même : à modéliser** (pas de modèle libre correct trouvé) |
| **Énergie pneumatique** | compresseur, filtre-régulateur, distributeurs 5/2, vérins, raccords, générateur de vide à effet Venturi | `cao_freecad/Electro-pneumatic` (vérins, embases FESTO), `Racor`, `old_military_compressor`, Sketchfab `pneumatique` ; Venturi : **à modéliser** |
| **Outil** | pinces, ventouses, visseuse, torche, broche | déjà 21 modèles dans `glb/outils/` |
| **Capteurs** | capteur d’effort 6 axes, caméra 3D, détecteurs inductifs, cellules, fins de course, codeurs | `capteurs/robotiq_ft`, `capteurs/realsense`, FreeCAD (inductif, fin de course, réflexe, codeur) |
| **Sécurité de la cellule** (ISO 10218-2) | grillage ou panneaux, barrière immatérielle, scrutateur laser, arrêt d’urgence, colonne lumineuse | `modular_chainlink_fence`, arrêts d’urgence, `fire_alarm`, extincteurs ; barrière immatérielle et colonne lumineuse : **à modéliser** (simples) |
| **Atelier** | sol béton peint à bandes jaunes, rayonnages, armoires, établis, servantes, pont roulant, chariot, palettes, éclairage, gaines, tuyauteries, porte sectionnelle | `atelier_polyhaven/` (67 modèles CC0 photoréalistes), `atelier_gazebo/` (palettes, rayonnage, chariot élévateur, transpalette…), `textures_*`, `hdri/` |

## 2. Ce qui est téléchargé (`ressources/`)

| Dossier | Contenu | Licence |
|---|---|---|
| `atelier_polyhaven/` | 67 modèles photoréalistes (glTF 2K) en 4 familles : **rangement** (étagères acier ×3, rack, servante, coffre à outils, chariot, bureau métal, diable, échelle, bacs, cartons, fûts), **équipement** (pont roulant, perceuse à colonne, étau, poste de soudage, bouteilles de gaz, compresseur, groupe électrogène, coffrets électriques), **bâtiment** (câbles, tuyauteries, gaines d’air, grillage, porte à rideau, réglettes, lampes, projecteurs, caméras, alarme incendie, extincteur, panneau), **outillage** (clés, pinces, tournevis, perceuse, mètre, bombes, multimètre, carte électronique…) | CC0 |
| `hdri/` | 16 éclairages d’intérieurs industriels réels en 2K (atelier de fonderie, 3 ateliers d’usinage, entrepôt, hangar, atelier d’aéronautique, tableau électrique…) + 4 en 4K : à brancher à la place du softbox de `studio.js` pour des reflets d’usine sur les carters | CC0 |
| `textures_polyhaven/` | 21 matières 2K (glTF : couleur, normale, rugosité, AO) : sols béton peint / usé / de garage / de hangar, antidérapants, **bandes de marquage**, dalles caoutchouc, tôles, bac acier, mur d’usine, parpaings | CC0 |
| `textures_ambientcg/` | matières 2K classées : métaux (acier brossé, alu, chrome…), métal peint, tôle larmée, tôles, bac acier, caillebotis, plastiques, béton, **imperfections de surface et traces de doigts** (pour casser le côté « trop propre » des carters), rouille, caoutchouc (70 matières) | CC0 |
| `atelier_gazebo/` | 20 modèles de simulation : chariot élévateur, palettes Europe, transpalette, rayonnage à palettes, armoires métal, armoire extincteur, chariots, console de commande, convoyeur, panneau électrique, panneau de sortie | par modèle (`manifeste.json`) : 16 en CC-BY 4.0, 4 en CC0 |
| `cao_freecad/` | vraies pièces CAO (STEP) : roulements (dont linéaires), accouplement Hirth, poulies GT2, maillons de chaîne porte-câbles, profilés alu, **rail DIN**, vis trapézoïdale, vérins pneumatiques + fixations, embases FESTO, raccords, disjoncteur Schneider, alimentations, ventilateurs, **arrêts d’urgence et boutons 22 mm**, moteurs pas à pas et CC, pompe à vide, détecteur inductif, fins de course, codeur, palettes Europe, servante à tiroirs, gaines de ventilation | CC-BY 3.0 (FreeCAD-library) |
| `interieurs_odri/` | Open Dynamic Robot Initiative : module d’actionneur (moteur sans balais, réduction par deux étages de courroies AT3, codeur) et jambe 6 axes complète en STEP | BSD-3 |
| `capteurs/` | capteur d’effort Robotiq FT 300 et FTS 150 (STL) ; caméra 3D Intel RealSense D435 (DAE) | BSD-2 ; Apache-2.0 |

Les STEP se convertissent avec `outils/modeles/step2glb.py`, les DAE avec `outils/dae.py`, puis
`outils/modeles/realiser_glb.py` (normales, matières) avant l’atelier.

## 3. Ce qui reste à récupérer à la main (compte gratuit chez le fabricant)

Les vrais organes industriels ne sont publiés qu’en CAO constructeur, derrière un compte (souvent via
CADENAS PARTcommunity, TraceParts ou GrabCAD), ce qu’un téléchargement automatique ne peut pas faire :

- **Réducteurs** : Harmonic Drive (CSF/CSG, SHG), Nabtesco (RV-E, RV-N), Sumitomo (Fine Cyclo).
- **Moteurs et freins** : Kollmorgen KBM (moteurs sans carcasse de cobot), Yaskawa Sigma-7, Siemens 1FK7.
- **Roulements à rouleaux croisés et guidages** : THK, HIWIN, IKO.
- **Armoire** : Rittal (armoire AX/VX), Phoenix Contact (borniers, alimentations), Siemens (S7-1500, Sinamics), Schneider.
- **Pneumatique** : Festo, SMC (distributeurs, FRL, **éjecteurs de vide**), Schmalz.
- **Sécurité** : SICK (barrière immatérielle deTec4, scrutateur microScan3), Pilz, Axelent (grillage X-Guard), colonne Patlite / Werma.
- **Chaîne porte-câbles** : igus (e-chain, triflex des robots).

Ce sont des modèles « boîte fermée » : l’extérieur est exact, mais l’intérieur reste à faire (c’est déjà
la méthode de l’écorché paramétrique).

À modéliser ici (pas de modèle libre correct trouvé) : pupitre d’apprentissage, renvoi conique du poignet,
éjecteur Venturi, barrière immatérielle, colonne lumineuse, armoire R-30iB / KR C4 (enveloppe + organes
d’après les manuels).

## 4. Sources

Docs techniques :
- KUKA KR C4, composants de l’armoire (KPC, KPP, KSP, CCU, SIB) : [manuel KR C4 (ManualsLib)](https://www.manualslib.com/manual/3786319/Kuka-Kr-C4.html), [page KUKA KR C4](https://www.kuka.com/en-de/products/robot-systems/robot-controllers/kr%20c4), [KUKA Sunrise Cabinet (Caltech)](https://www.oir.caltech.edu/twiki_oir/pub/Palomar/ZTF/KUKARoboticArmMaterial/AA_KUKA_Sunrise_Cabinet_en.pdf).
- Cellule et sécurité : [aperçu ISO 10218-2:2025](https://webstore.ansi.org/preview-pages/ISO/preview_ISO%2B10218-2-2025.pdf), [ABB, dispositifs de limitation des cellules](https://new.abb.com/low-voltage/products/safety-products/limiting-devices-for-industrial-robot-cells), [Control.com, sécurité des robots](https://control.com/textbook/fundamentals-of-industrial-robots/fundamentals-of-industrial-robots/robot-safety/), [Automate, normes de sécurité](https://www.automate.org/industry-insights/examining-robot-safety-standards).
- Organes des axes (brevets, Nabtesco, Harmonic Drive, servomoteurs) : voir `INTERIEURS.md`, section Sources.

Articles et ouvrages de référence :
- J. Scheinman, J. M. McCarthy, J.-B. Song, « Mechanism and Actuation », *Springer Handbook of Robotics*, 2e éd., 2016, chap. 4.
- T. D. Tuttle, *Understanding and Modeling the Behavior of a Harmonic Drive Gear Transmission*, MIT AI Lab, rapport technique 1365, 1992.
- A. Albu-Schäffer et al., « The DLR lightweight robot: design and control concepts for robots in human environments », *Industrial Robot*, 34(5), 2007 (articulation de cobot : moteur, réducteur, frein, double codeur, capteur de couple).

Bibliothèques de modèles : [Poly Haven](https://polyhaven.com), [ambientCG](https://ambientcg.com), [Gazebo Fuel](https://app.gazebosim.org/fuel/models), [FreeCAD-library](https://github.com/FreeCAD/FreeCAD-library), [Open Dynamic Robot Initiative](https://github.com/open-dynamic-robot-initiative/open_robot_actuator_hardware), [Robotiq (ROS-Industrial)](https://github.com/ros-industrial-attic/robotiq), [RealSense ROS](https://github.com/IntelRealSense/realsense-ros), [Sketchfab](https://sketchfab.com).

Écartés : dépôts sans licence (sdrac_mechanical : bras complet avec Harmonic Drive, mais aucune licence),
Faze4 et PAROL6 (presque pas de STEP dans le dépôt), OpenArm et Berkeley Humanoid Lite (CAO hors du dépôt),
SO-ARM100 (servos de modélisme, pas représentatif).

## Intégré dans l’atelier (usine réelle, 2026-12-07)

Par `outils/modeles/faire_decor.py` → `glb_decor/decor.bin` → `outils/construire.py`. Licences relevées dans `ressources/manifeste.json`.

| Quoi | Source (`ressources/…`) | Licence |
|---|---|---|
| Lumière, reflets et fond photo | HDRI Poly Haven `empty_warehouse_01` (4K) | CC0 |
| Béton, carton, bois, alu brossé, caoutchouc, tôle larmée, micro-relief | ambientCG `Concrete042A`, `Cardboard002`, `Planks021`, `Metal009`, `Rubber004`, `DiamondPlate008A`, `SurfaceImperfections014` | CC0 |
| Étagères, rack usé, servante, chariots, fûts, bac, carton, diable, coffret, armoire électrique, étau, poste de soudure, extincteur, alarme, panneau de sol, outils à main (clé, pince, tournevis, mètre, bloc-notes, burette, visseuse, multimètre) | `atelier_polyhaven/…` | CC0 |
| Chariot élévateur, rack à palettes, palette, transpalette | `atelier_gazebo/` (OpenRobotics, Gazebo Fuel) | CC BY 4.0 (crédit dans Réglages) |

Écartés : perceuse à colonne (`drill_press_01`, 58 000 triangles) et caisse plastique (`plastic_crate_03`, 22 000), trop lourdes
sans outil de simplification. Le reste de `ressources/` (STEP FreeCAD, actionneur ODRI, capteurs, autres HDRI) n’est pas intégré.

## Catalogue botrail (2026-12-07)

46 modèles CC0-1.0 téléchargés par `outils/telechargement/telecharger_botrail.py` (voir `src/postes/`) : `glb/outils/` (pinces SMC, OnRobot,
Zimmer, ventouses Schmalz, changeurs, visseuse), `glb/cellule/` (vision Photoneo / Mech-Mind, capteurs Robotiq / ATI,
scrutateurs Pilz / SICK / Hokuyo, manutention), `glb/postes/soudage/` (DAIHEN), `glb/pieces/` (objets YCB).
Embarqués dans l'atelier : DAIHEN Welbee P352L et CM-7403. Le reste : volumes simplifiés, gardés comme référence de cotes.

## Deuxième recherche (2026-12-07) : Objaverse, CAO d’organes, cellule NIST, électronique de puissance

Deuxième passe : chercher encore des modèles pour les composants, les robots et les ateliers. **Téléchargés seulement, rien
n’est intégré dans l’atelier.** Planches de vignettes et gros plans : `captures/2026-12-07_recherche-modeles/`. Tout se voit dans
`annexes/galerie.html`, onglet « sketchfab ».

### La trouvaille : Objaverse 1.0 donne les modèles Sketchfab sans jeton

[Objaverse 1.0](https://huggingface.co/datasets/allenai/objaverse) (Allen Institute for AI) redistribue en GLB 798 759 modèles
Sketchfab publiés avant 2023 sous licence Creative Commons, avec leurs métadonnées (nom, auteur, étiquettes, licence, triangles).
Chaque modèle garde la licence de son auteur. Conséquences :

- **32 des 60 modèles de la liste Sketchfab en attente sont arrivés sans le jeton** (`outils/telechargement/telecharger_objaverse.py`,
  même rangement `glb/sketchfab/<dossier>/` et mêmes noms que `telecharger_sketchfab.py`). **28 restent à prendre avec le jeton**
  (publiés après 2022 ou absents d’Objaverse) : Delta ABB IRB 390, robots FANUC et ABB génériques, cellule Pilz, tours CN,
  centrifugeuse, tube 50 ml, pistolet à colle, réducteur cycloïdal, planétaire 12:1, servomoteur MPL, vis à billes à
  recirculation, lot de moteurs, motoréducteur, deux armoires détaillées, automate S7-1200, carte de variateur, vérin, étagère,
  rayonnage, suspensions, réglette.
- Les métadonnées se fouillent hors ligne (577 Mo, 160 fichiers `metadata/000-NNN.json.gz`) : on cherche par mots dans le nom et
  les étiquettes, on filtre par licence et on trie par « j’aime ». C’est bien plus fiable que la recherche du site. **52 modèles
  nouveaux** en sortent (liste `NOUVEAUX` du script).

Les 84 modèles sont en **CC BY 4.0** (auteur et lien dans `glb/sketchfab/<dossier>/CREDITS.md`, 663 Mo). Les licences « pas d’usage
commercial » et « pas de modification » sont refusées par le script.

| Besoin (§ 1 et § 3) | Trouvé | Fichier (`glb/sketchfab/…`) | Jugement à l’œil |
|---|---|---|---|
| **Pupitre d’apprentissage** (« à modéliser ») | ABB FlexPendant : écran, manette, arrêt d’urgence | `armoire/pupitre_abb_flexpendant` (471 000 triangles) | très bon ; à alléger (≈ 15 000 suffisent) |
| **Armoire de commande, enceinte, positionneur** (« à modéliser ») | cellules ABB complètes : armoire IRC5 avec son pupitre, enceinte à panneaux, positionneur IRBP, coffret mural, robot et torche | `cellules/cellule_soudage_abb`, `cellule_soudage_echappement_abb`, `cellule_chargement_abb`, `cellule_assemblage_solaire_abb` | très bon ; scènes de 0,4 à 1,2 M triangles : en extraire les pièces une par une |
| **Vrai Delta industriel** | ligne avec un Delta de forme ABB IRB 360 au-dessus d’un convoyeur | `cellules/ligne_delta_et_6axes_abb` | bon ; carter, bras et tiges à comparer au Delta de l’atelier |
| **Renvoi conique du poignet** (« à générer ») | réducteur à couple conique en **coupe CAO** (pignons, roulements, vis) ; mécanismes à pignons coniques ; différentiel conique ; couple hypoïde | `interieurs/reducteur_conique_cao`, `renvoi_conique_mecanisme`, `differentiel_conique`, `engrenage_hypoide` | le premier est excellent : c’est le niveau de détail à viser pour l’écorché |
| Réducteurs en coupe | planétaire, roue et vis sans fin (CAO T-FLEX), réducteur animé, pièces d’un réducteur harmonique (roulement souple, bride) | `interieurs/reducteur_planetaire_cao`, `reducteur_roue_et_vis`, `reducteur_anime`, `reducteur_harmonique_lsg` | bons ; l’harmonique n’a qu’une matière |
| Moteurs | moteur asynchrone à ailettes, son rotor à cage, moteur sans balais détaillé | `interieurs/moteur_asynchrone`, `rotor_moteur_asynchrone`, `moteur_sans_balais_detail` | bons : moteurs de convoyeur, comparaison avec le servomoteur dans un labo |
| Guidage et transmission | roulement 608ZZ, vis à billes, cardans (dont deux animés), chaîne porte-câbles, rail linéaire, presse-étoupe | `interieurs/…`, `mecanique/…` | corrects ; vis à billes et presse-étoupe sans matière |
| Appareillage | disjoncteur triphasé, arrêt d’urgence, armoire scannée, armoire légère, composants électroniques | `armoire/…` | bons |
| Tour CN, presse, soudure | pupitre de commande numérique, deux machines CN carénées, deux tours d’établi, trois presses, poste MIG, kit de bouteilles, table de soudage | `tour/…`, `presse/…`, `soudure/…` | bons ; pas de vrai tour CN caréné (les deux machines sont une découpe laser et un centre de fraisage) |
| Labo, circuit, colis | centrifugeuse, portoir, tubes, pipette, deux stations de fer à souder, carte Raspberry Pi Pico, palette, cartons, tablette de chocolat | `centrifugeuse/…`, `circuit/…`, `palettisation/…`, `chocolats/…` | bons, légers |
| Atelier | transpalette, deux chariots élévateurs, établis, étagère, cônes, convoyeur caoutchouc, baladeuse | `atelier/…`, `convoyeurs/…` | bons |

À savoir avant d’intégrer :
- **Échelles disparates** (mètres, millimètres, centimètres selon l’auteur : voir `dims_m` dans `glb/catalogue.json`) et axes
  parfois couchés : passer par `zup_vers_yup.py`, puis `realiser_glb.py`.
- `atelier/fraiseuse` et `atelier/plafond_industriel_modulaire` sont enfermés dans une sphère de ciel : la retirer.
- `interieurs/scara_usine_cao`, `soudure/bras_soudage`, `pneumatique/distributeur_5_2` n’ont pas de matière (tout blanc).
- **Marques** : les cellules et le pupitre portent le logo ABB et viennent visiblement de la CAO du constructeur (auteur
  bluoppVR, qui les publie en CC BY). La licence affichée autorise la réutilisation avec crédit, mais pour la vitrine publique
  il est plus sûr de s’en servir comme **référence de formes et de cotes** et de refaire les pièces sans logo, plutôt que de
  les embarquer telles quelles.
- Retiré après examen : « AC Inverter » (c’est un climatiseur, pas un variateur).

### Nouvelles sources hors Sketchfab (dans `ressources/`, par `telecharger_ressources.py`)

| Dossier | Contenu | Licence |
|---|---|---|
| `interieurs_xrobots/` | [XRobots/CycloidalDrive](https://github.com/XRobots/CycloidalDrive) : réducteur cycloïdal complet (version 4) et réducteur à onde de déformation, en STEP | MIT |
| `interieurs_hdp30/` | [robrotics/hdp30](https://github.com/robrotics/hdp30) : réducteur harmonique « crêpe » 30:1, 10 pièces STEP (flexspline, deux couronnes, générateur d’onde, cage) | CC BY-SA 4.0 |
| `cellule_ariac/` | [usnistgov/ARIAC](https://github.com/usnistgov/ARIAC) (branche `ariac2024`) : enceinte grillagée, convoyeur, bac à pièces, table de plateaux, barrage photoélectrique (DAE, STL) | domaine public (NIST, 17 U.S.C. § 105) |
| `electronique_kicad/` | [KiCad packages3D](https://gitlab.com/kicad/libraries/kicad-packages3D) : 20 composants STEP de l’électronique de puissance : **modules IGBT** (Infineon EasyPIM-2B, ST ACEPACK 2), TO-247, condensateurs de bus à cosses, dissipateurs, **capteurs de courant LEM**, borniers Phoenix, relais Finder, porte-fusible, varistance | CC BY-SA 4.0 avec l’exception KiCad |
| `atelier_polyhaven/` (+12) | `old_drill_press` (22 000 triangles, à la place de `drill_press_01` écarté pour ses 58 000), `plastic_crate_01` et `_02` (à la place de `plastic_crate_03`), `plastic_container`, `metal_jerrycan`, `cement_bag`, `metal_stool_01` et `_02`, `industrial_microscope`, `chemistry_set`, `hanging_industrial_lamp`, `industrial_wall_lamp` | CC0 |

À quoi ça sert : les STEP cycloïdal et harmonique donnent de vraies proportions pour contrôler `interieurs_proceduraux.py` ; les
composants KiCad permettent de montrer l’intérieur du **variateur** (labo 6) avec de vraies pièces (pont d’IGBT, condensateurs
du bus continu, capteurs de courant de phase) ; l’enceinte et le barrage ARIAC complètent la sécurité de cellule.

### Toujours introuvable en libre (à modéliser ici)

Éjecteur à effet Venturi, **barrière immatérielle**, **colonne lumineuse**, scrutateur laser détaillé (on a les volumes SICK et
Pilz de botrail), vrai tour CN caréné, codeur optique en coupe, frein à manque de courant, roulement à rouleaux croisés,
servomoteur industriel en coupe. Pour ces organes, la voie reste le modèle paramétrique d’après les catalogues
(cotes dans `docs/PHYSIQUE.md`).

### Vérifié, sans intérêt ou inutilisable

- **Gazebo Fuel** : rien de plus que ce qu’on a (pas de Delta, de SCARA, de machine-outil ni d’organe).
- **Catalogue botrail** : 228 modèles au catalogue aujourd’hui. Ce qu’on n’a pas pris : surtout des humanoïdes, des cobots et
  des robots mobiles ; aucun Delta, aucun pupitre, aucune armoire.
- **ROS-Industrial** (`fanuc`, `fanuc_experimental`, `abb_experimental`) : aucun maillage de Delta (M-1iA, IRB 360) ni de SCARA.
- **NIST ARIAC, branche `ariac2025`** : beaux GLB (convoyeur d’inspection, AGV, capteurs), mais la branche n’a pas de fichier de
  licence (la branche 2024 en a un). À reprendre si le NIST l’ajoute.
- **Recherche Sketchfab en direct** : presque rien de pertinent en licence libre pour pupitre, barrière immatérielle, colonne
  lumineuse, Harmonic Drive, cycloïdal.
- **Dépôts GitHub** : Faze4 et PAROL6 (licence CERN-OHL-S, peu de STEP), BCN3D Moveo (fichiers SolidWorks seulement), SmallRobotArm
  (GPL-3.0), Capstan-Drive (pas de licence).
- **CAO constructeur** (par exemple le pupitre TP7 d’Universal Robots, en STEP sur son site) : droits réservés, donc
  **référence de cotes seulement**, jamais embarquée.

### Essais d’intégration (2026-12-07, soir) : rien d’embarqué

Deux modèles Sketchfab (CC BY 4.0) ont été ajoutés à l’essai au pack de décor (`outils/modeles/faire_decor.py`, placés par
`DECOR_PLACES` dans `src/decor/decor.js`), regardés en capture, puis **retirés** ; `decor.bin` est revenu à l’identique.

| Modèle | Réglage essayé | Pourquoi retiré | Captures |
|---|---|---|---|
| `glb/sketchfab/pneumatique/compresseur.glb` (« Air compressor » par Alex) | échelle 0,013 (modèle en cm), 18 000 triangles, 192 Ko dans le pack | bleu nuit très brillant et étiquettes blanches : il attire l’œil devant les robots, et son style « jouet » jure avec les modèles Poly Haven photographiés | `captures/2026-12-07_modeles-3d/pl_ess_decor.png`, `pl_ap2.png` |
| `glb/sketchfab/tour/tour_etabli.glb` (« Desk Lathe » par Sergey Shavin) | échelle 0,4, posé sur un établi | trop petit et trop sombre à la distance des vues par défaut : illisible | `pl_ess_decor.png` |

À retenir pour un prochain essai : un modèle sans texture photographiée se voit tout de suite à côté du pack Poly Haven.
Les améliorations de cette passe ont donc été faites en procédural (capot du Delta, palette et cartons de la cellule du
6 axes, détails des organes : voir `docs/MODELES_3D.md` et `docs/INTERIEURS.md`), avec les matières ambientCG déjà embarquées
(bois, carton). Aucun crédit nouveau n’est dû.

# Chaîne des modèles 3D : historique technique

> Ce document était le README du dossier jusqu’au rangement du 2026-12-07. Les sections gardent leur date. Depuis ce rangement,
> l’atelier est **construit depuis `src/` par `outils/construire.py`** : les anciens scripts `integrer*.py`, qui modifiaient le HTML
> directement, sont archivés dans `sauvegarde/anciens_scripts_2026-12-07/` et leurs commandes ci-dessous sont remplacées par
> `outils/construire.py`. Architecture actuelle : [`ARCHITECTURE.md`](ARCHITECTURE.md).

État au 2026-12-07. Ouvrir la galerie : depuis la racine du projet, `python -m http.server 8000`, puis http://127.0.0.1:8000/annexes/galerie.html.
Elle affiche les vignettes, tourne autour du modèle et, pour les 26 robots articulés, propose un curseur par axe.

## Rendu réaliste (2026-12-06)

- `glb_realiste/` : mêmes robots, mêmes nœuds et `.joints.json`, refaits par `py -3.12 outils/modeles/realiser_glb.py` :
  normales lissées avec arêtes vives (les GLB d'origine n'en avaient pas : facettes plates), sommets soudés,
  vrais matériaux PBR (jaune FANUC, orange KUKA, couleurs d'origine de l'UR5e reprises des `.dae` officiels dans `sources/`).
  Les livrées sont dans `LIVREES` en tête du script ; `--composantes` sort un GLB de contrôle (une couleur par pièce) pour les régler.
- `annexes/studio.js` : éclairage « photo de studio » pour three r128 (boîtes à lumière filtrées en PMREM, lumière principale à ombre douce,
  ombre de contact), utilisé par `annexes/banc_rendu.html` (banc de réglage : `python -m http.server`, puis
  `annexes/banc_rendu.html?glb=../glb_realiste/...glb`).
- `outils/modeles/faire_propositions.py` prend la version de `glb_realiste/` quand elle existe.

## Intérieurs pour l’écorché

Voir **`docs/INTERIEURS.md`** : analyse de l’écorché actuel, construction réelle de chaque type de robot (sources), 6 organes modélisés ici (`glb/interieurs/proceduraux/`) et 4 vrais CAO libres convertis (`glb/interieurs/`).

## Ce qui est là (64 GLB extérieurs, 120 Mo, tous vérifiés à l’œil dans la galerie)

| Dossier | Contenu | Source | Licence |
|---|---|---|---|
| `glb/robots_articules/` | 18 robots réels (FANUC SR-3iA SCARA, FANUC M-410iC palettiseur 4 axes, 15 robots 6 axes, ABB YuMi double bras). **Un nœud par liaison**, imbriqués, posés à q = 0, plus un fichier `.joints.json` (axes, origines, butées) | catalogue botrail (Hugging Face), URDF reconstruit en chaîne | CC0, Apache-2.0, BSD |
| `glb/robots_urdf/` | 2 **Delta** (Korbinian1, AutoRoboCulture), PUMA 560, ABB IRB 120 et IRB 2400, Stäubli RX160, Meca500, Motoman SIA10D (**7 axes, redondant**) ; articulés de la même façon | GitHub (MIT), dont le jeu de données Daniella1/urdf_files_dataset | MIT |
| `glb/outils/` | pinces (Robotiq 2F-85/2F-140/Hand-E/3 doigts, OnRobot RG2, Schunk, SMC), ventouses (Schmalz, SMC, Robotiq EPick/PowerPick, OnRobot VGC10, Piab), visseuses, torche MIG et pince de soudage par points, broches, changeur d’outil | botrail | CC0 surtout |
| `glb/postes/` | convoyeur SuperTrak (droit, courbe, navette), base de palettisation AX10, élévateur à palette, caisse automobile (peinture), presse UBE, centre d’usinage Haas VF-2, positionneur MotoPos, poste et dévidoir de soudage, socle, table | botrail | CC0 |
| `glb/pieces/` | carton, bloc de bois, mousse, perceuse (objets YCB) | botrail / YCB | CC-BY-4.0 |
| `glb/catalogue.json` | une ligne par fichier : dimensions (m), triangles, Mo, source, licence | | |

Conventions : mètres, Y vers le haut (glTF). Les GLB du catalogue botrail étaient en Z-haut ; ils ont été redressés par un nœud racine `zup_to_yup` (sans toucher aux maillages).
Les licences détaillées, pièce par pièce, sont dans chaque `_licences/`.

Retirés après contrôle : la pince YCB « large clamp » (fichier corrompu, NaN), l’IRB 140 (maillages environ 4 fois trop grands), le « SCARA » tzf230201 (petit bras sur un rail de 3,7 m, sans intérêt ici).

## Sources explorées : ce qui est pris, ce qui demande un compte

| Source | Résultat |
|---|---|
| Hugging Face botrail-catalog | ✔ base de presque tout ce qui précède |
| GitHub urdf_files_dataset (+ article arXiv 2308.00514 qui le décrit) | ✔ 6 robots convertis |
| github.com/topics/urdf-models | ✔ exploré ; les Delta viennent de cette recherche |
| Sketchfab IRB 390 Delta, Robotic Manipulator, Basic Robot Arm, Black Honey (skfb.ly/opntO) | ⏳ téléchargeables, CC-BY, mais **Sketchfab exige un jeton d’API** : voir ci-dessous |
| Fab (7e406cbe…) | c’est le **même** IRB 390 que sur Sketchfab ; Fab demande une connexion |
| sketchfab.com/jjrobots | ✘ ses deux SCARA ont le téléchargement désactivé par l’auteur |
| CGTrader (delta-robot, scara-robot, kr-5-scara, denso hs45452, scara con animación, 3-arm robotic arm) | ✘ CGTrader bloque les accès automatiques et exige un compte même pour le gratuit : à télécharger à la main, puis à mettre dans `glb/cgtrader/` |

**Sketchfab, 26 modèles prêts à partir** (tous CC-BY et téléchargeables : KUKA, ABB, FANUC, cellule de palettisation, palette, cartons, convoyeurs, deux tours CNC, presse hydraulique, centrifugeuse et tube, table de soudage, pistolet à peinture, pistolet à colle, carte électronique, chocolat, établi) :

```powershell
# 1. Copier son jeton : https://sketchfab.com/settings/password  →  « API Token »
$env:SKETCHFAB_TOKEN = "<jeton>"
python outils\telechargement\telecharger_sketchfab.py          # tout, ou par dossier : ... delta tour
```

Le script écrit `glb/sketchfab/<dossier>/` et un `CREDITS.md` par dossier (CC-BY : citer l’auteur avant de publier). Ensuite, lancer `outils/modeles/zup_vers_yup.py` sur les fichiers qui arrivent couchés, puis `outils/modeles/faire_catalogue.py`. Les modèles trouvés par recherche ne sont vus que par leur titre et leurs chiffres : à juger dans la galerie avant de les adopter. L’IRB 390 fait 504 000 triangles : trop lourd tel quel pour l’atelier.

## Correspondance avec les 15 ateliers de `atelier_autonome.html`

| Robot · atelier (outil) | Modèles utiles |
|---|---|
| 2R · Cordon de colle (buse) | buse à faire ; Sketchfab `colle/pistolet_colle` |
| 2R · Chargement d’une presse (ventouse) | `postes/presse` UBE (9 m : décor de fond) ou Sketchfab `presse/presse_hydraulique` ; ventouse `schmalz_pfyn` ou `robotiq_epick` |
| 2R · Pâte à braser (buse) | Sketchfab `circuit/carte_relais_pcb` |
| 3R · Montage orienté (ventouse) | `postes/supports/misumi_rusa8-5050` (table), ventouse `onrobot_vgc10` |
| 3R · Prendre derrière un poteau (ventouse) | `postes/supports/swivellink` (poteau / socle), `pieces/ycb_036-wood-block` |
| 3R · Peinture d’un capot (pistolet) | `postes/peinture/botrail_biw-sedan` (caisse en blanc) ; Sketchfab `peinture/pistolet_peinture` |
| SCARA · Vissage en croix (visseuse) | robot `fanuc_sr-3ia` ; `outils/visseuses/onrobot_103961` ou `botrail_sd5-340` |
| SCARA · Mise en plateau depuis le convoyeur (pince) | `fanuc_sr-3ia`, convoyeur `ats_horizon10-straight1000` + navette, pince `smc_mhz2-20d` |
| SCARA · Centrifugeuse (pince) | `fanuc_sr-3ia`, pince `schunk_mpg-plus-25` ; Sketchfab `centrifugeuse/*` |
| 6 axes · Palettisation (pince) | `fanuc_m410ic-185` (vrai palettiseur 4 axes), `robotiq_ax10`, élévateur à palette, `ycb_003-cracker-box`, ventouse `robotiq_powerpick-10` ; Sketchfab palette et cartons |
| 6 axes · Chargement d’un tour (pince) | `kuka_kr6-r900-2` ou `fanuc_lrmate200id`, `robotiq_2f-85` ; `postes/usinage/haas_vf-2` (fraiseuse, pas un tour) ; Sketchfab `tour/*` |
| 6 axes · Soudure d’angle (torche) | `daihen_bt350rd` (torche), `daihen_wb-p352l` + `daihen_cm-7403` (poste, dévidoir), `yaskawa_motopos-d500` (positionneur) ; Sketchfab `soudure/table_soudage` |
| Delta · Chocolats, tri qualité, report de CMS (ventouse) | `delta_korbinian1` (bras de 350/800 mm, proche d’un vrai Delta), `delta_autoroboculture` (léger, 14 k tri) ; convoyeur SuperTrak ; micro-ventouse `smc_zp3` ; Sketchfab IRB 390 |

## Types de robots : ce que chacun apporterait à l’atelier

- **Plan 2R / 3R** : pas d’équivalent industriel exact ; ce sont les deux premiers axes d’un SCARA. Le SR-3iA (J1, J2 dans le plan) peut leur servir d’habillage réaliste.
- **SCARA** (RRPR) : `fanuc_sr-3ia`, avec son axe prismatique J3 réel.
- **6 axes anthropomorphe** à poignet sphérique : KUKA KR6 / KR210, FANUC LR Mate / M-20iD / M-710iD / R-2000iC, ABB IRB 120 / 2400 / 6700, Yaskawa GP180, Stäubli RX160, PUMA 560 (le robot des manuels : DH connus, utile pour les leçons MGD/MGI).
- **Cobots 6 axes à poignet décalé** (pas de poignet sphérique : MGI à 8 solutions par une autre méthode) : UR5e, UR20, FANUC CRX-10iA, ABB GoFa CRB 15000. Bon support pour la proposition « 8 solutions MGI ».
- **7 axes redondants** : Motoman SIA10D, Franka FR3. Ils prolongent en 3D le robot Plan 3R redondant (espace nul, « Éloigner des butées »).
- **Palettiseur 4 axes à parallélogramme** : FANUC M-410iC. Il garde la bride horizontale ; c’est le robot réel du poste palettisation, plus juste qu’un 6 axes.
- **Delta** (parallèle, 3 axes + rotation) : deux modèles libres ; l’ABB IRB 390 sur Sketchfab (jeton d’API).
- **Double bras** : ABB YuMi. **Robot de soudage par points** : Kawasaki BX250L.
- Non trouvés en libre : robot **cartésien / portique**, **hexapode**. Ils se modélisent bien en primitives dans le code.

## Intégration dans l’atelier (faite le 2026-12-06)

Modèles retenus, aux **cotes de l’atelier** (aucune leçon, aucun MGD/MGI ne change ; ce sont les modèles qui sont étirés) :

| Robot | Modèle | Ce qui a été fait au modèle |
|---|---|---|
| 2R | bras de labo (servomoteurs AC + Harmonic Drive, plats de 200 et 150) | assemblé dans le code, organes de `glb_atelier` |
| 3R | FANUC SR-3iA, outil déporté (θ3 = axe 4) | échelle 0,75, bras 150 → 170 et 150 → 130, équerre de 80 mm dessinée |
| SCARA | FANUC SR-3iA | bras 1 200 → 250, rehausse de 216 mm (bride 66 mm au-dessus du point piloté) |
| 6 axes | FANUC LR Mate 200iD | bras 330 → 300, avant-bras 335 → 300, épaule (50) et coude (35) ramenés sur l’axe par cisaillement, nez du poignet 80 → 48,5 |
| Delta | Delta de labo (blocs moteur + réducteur à engrenages droits de l’IRB 360, `bloc_abb`, sous un capot haut) | enveloppe du moteur (`DELTA_SITE.motor`, sert aux contacts) recalée sur les organes dessinés |

- `py -3.12 outils/modeles/faire_atelier_glb.py` → `glb_atelier/atelier_modeles.glb` (3,6 Mo à l’époque ; normales repliées sur deux fois 11 bits depuis le 2026-12-22) : un nœud par robot, un enfant par segment
  (`seg0`…`seg6`) déjà exprimé dans le repère du groupe de l’atelier à q = 0, en mm, Z vers le haut. Les étirements gardent les moyeux ronds.
- `py -3.12 outils/construire.py` → le met en base64 dans `atelier_autonome.html` (bloc `<script id="glb-atelier">`). À relancer après chaque régénération.
- Dans l’atelier : `glbInit()` (lecture synchrone, sans GLTFLoader), `glbPiece()`, `organ()`, `axe()` (moteur de l’écorché + pastille), `ringAt()` (anneau lumineux d’axe) ;
  les constructeurs `build2R`, `build3R`, `buildScara`, `build6R` sont réécrits, `buildDelta` ne change que ses moteurs et ses matières. Schéma, Écorché (carters en verre,
  intérieur des servomoteurs visible, rotors qui tournent), projecteur des leçons et fantôme prennent en compte les nouveaux matériaux.
- Vérifié : `?debug` (nœud outil ↔ MGD sur 500 postures : ≈ 1e-13 mm pour les 5 robots, contrôles du Delta inchangés) et les 15 programmes exemples des ateliers vont au bout.
- Sauvegarde d’avant : `sauvegarde/atelier_autonome_avant-glb_2026-12-06.html`. Le 3R a un cadrage par défaut plus large (le SR-3iA est plus haut que l’ancien traceur).
- Écorché des FANUC (2026-12-07) : à chaque axe, Harmonic Drive + servomoteur AC réels (`axe()`, mis aux cotes du logement ; réducteur côté sortie, bornier retiré) ; axe 6 du LR Mate : Harmonic Drive contre la bride ; SCARA axes 3-4 : vraie vis à billes cannelée (organe `vis` : écrous, poulies, courroies, deux moteurs ; l'écrou de vis tourne de q4 + 360°·d3/16). Cachés hors écorché (`ecorcheSeul`).
- Pas fait : le renvoi conique du poignet (axes 5-6 du LR Mate), les éclatés.

## Réalisme des modèles de l’atelier (2026-12-07)

Ce qui a changé dans `atelier_autonome.html` (captures avant / après : `captures/2026-12-07_realisme/`) :

- **Occlusion ambiante cuite** sur les trois FANUC et les quatre organes : lancer de rayons Embree, 160 rayons par sommet (mêmes directions
  partout, donc sans grain), sol compris, portée limitée ; le maillage est raffiné seulement là où l’ombre varie, puis lissé. Elle est rangée
  dans l’octet libre des normales int8 (attribut glTF `_AO`) : le fichier grossit peu. Dans la page, `glbAO()` l’applique surtout à la lumière
  indirecte (réglage `GLB.aoK`, 1,3).
- **Marquages** : « FANUC Robot LR Mate » sur l’avant-bras du LR Mate est le **lettrage en relief du modèle CAO** (0,2 mm), peint en noir
  (`lettrage()`, matière `noir_marquage`). « FANUC » sur le bras du LR Mate et sur le capot des SR-3iA, « SR-3iA » sur le bras 1 : décalques
  (`marquage()` : copies des triangles de peinture, texture dessinée par la page dans `glbDecal()`).
- **Matières** : jaune FANUC plus dense sous un vernis (`GLB_FINI`) ; environnement HDR propre aux robots (`robotEnv()` : rampes LED,
  fenêtres, panneau lumineux), d’où des reflets nets sur les carters.
- **Servomoteur** (2R, Delta, écorché des FANUC) redessiné comme un servo industriel actuel : corps carré peint, bride alu à quatre trous,
  capot codeur, connecteurs coudés, plaque signalétique. L’intérieur ne change pas, l’enveloppe non plus (bride de 84, 144 mm) : contacts du Delta inchangés.
- **Delta** : tiges en carbone pultrudé (vernis, fibres dans le sens de la tige), coupelles sur les rotules, ressorts de rappel entre les deux
  tiges de chaque avant-bras, près des deux bouts (modèle vivant seulement ; ils suivent `set()`).
- Vérifié : `?debug` (nœud outil ↔ MGD ≈ 1e-13 mm sur les 5 robots, contrôles du Delta ≤ 7e-13 mm), `?test` 67 / 67 dont les 15 programmes
  exemples, aucune erreur console ; modes normal, Schéma, Écorché et thème sombre regardés sur des captures.

Refaire la chaîne (environ 2 min) :

```
outils/.venv/Scripts/python.exe outils/modeles/interieurs_proceduraux.py glb/interieurs/proceduraux servomoteur_ac
py -3.12 outils/modeles/realiser_glb.py servo
outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py
py -3.12 outils/construire.py
```

- `outils/.venv` : Python 3.12 avec numpy 1.26.4, trimesh 5.2.2, embreex 4.4.0.post1, shapely 2.2.0, mapbox_earcut 2.1.0 (131 Mo). Pour le refaire :
  `py -3.12 -m venv outils/.venv` puis `outils/.venv/Scripts/python.exe -m pip install numpy==1.26.4 trimesh==5.2.2 embreex==4.4.0.post1 shapely==2.2.0 mapbox_earcut==2.1.0`.
  Sans Embree, `faire_atelier_glb.py` sort le GLB sans occlusion ni décalques (le lettrage peint reste).
- Cartes cuites : `faire_atelier_glb.py` appelle Blender 4.5 LTS (version portable de blender.org, dans
  `%LOCALAPPDATA%/Programs/Blender/blender-4.5.*/`, ou variable `BLENDER`, ou `blender` dans le PATH) par `outils/modeles/cuisson.py`.
  Première fois : 5 à 10 min (7 modèles, OptiX sur la RTX) ; ensuite le cache `glb_realiste/_cuisson/<modèle>_<empreinte>/`
  (non versionné) rend la chaîne aussi rapide qu'avant. L'empreinte couvre le maillage, les réglages et le script Blender.
  Sans Blender, le GLB sort sans cartes (l'atelier les ignore). Tests : `outils/modeles/test_cuisson.py`.
- Sauvegardes d’avant : `sauvegarde/atelier_autonome_avant-realisme_2026-12-07.html` et `sauvegarde/avant-realisme_2026-12-07/`
  (GLB de l’atelier, scripts, GLB des organes).
- Pas fait : textures de surface (grain de la peinture, usure), câbles du poignet du LR Mate.

## Ouvrir le robot : vue éclatée, pelure, coupe (2026-12-07)

Bouton **Ouvrir le robot** dans la barre du haut, ou `atelier_autonome.html?inspecter=r6` (`r2`, `r3`, `scara`, `delta`).
Inspiré de robotics-lab-app (vue éclatée) et de Zygote Body (calques qu’on pèle). Captures : `captures/2026-12-07_inspecteur/`.

- **Éclater** (0 à 100 %) : trois étages qui se chevauchent, d’abord les segments du robot, puis les organes (moteur, réducteur),
  puis les pièces de chaque organe le long de son axe.
- **Pelure** : un curseur, trois couches (carters du robot, carters des organes, mécanismes).
- **Coupe** X, Y ou Z, position réglable, sens inversable : section hachurée de la couleur de la pièce. Les carters des FANUC, pleins
  dans la CAO, sont montrés creux (intérieur gris, bord hachuré).
- **Parcours en 4 étapes** (fil en haut) : Robot → Ensemble → Pièce → Physique. L’étape 1 propose de changer de robot (menu),
  les étapes faites ramènent en arrière (Échap aussi). L’étape se déduit de l’état (`inspStep` dans `insp.js`).
- **Panneau unique à droite** : la fiche à onglets (rôle, fonctionnement, matériaux, chiffres, cinématique, entretien), puis la suite :
  à l’étape 1 une carte A, B, C par ensemble ouvrable (mêmes lettres sur la 3D) et la nomenclature en 5 familles à la demande ;
  dans un ensemble, des blocs de sous-ensembles à déplier (œil et fantôme au survol) et une recherche ; au pied, le labo et le retour.
- **Clic sur une pièce** : sa fiche, boutons Voir de près, Isoler, Masquer. Une pièce d’organe cliquée sur le robot propose
  « Ouvrir … ». Une pièce seule dans un organe : le reste de l’organe reste visible, le robot passe en fantôme.
- **Noms** (étiquettes qui ne se chevauchent pas), **Axes**, **Animer** (les rotors tournent au rapport de leur réducteur),
  vues 3/4, face, côté, dessus. Captures du parcours : `captures/2026-12-07_parcours-2a/`.
- Pièces cliquables : LR Mate 448 (55 sortes), SR-3iA 172, Plan 3R 208, 2R 161, Delta 452 ; plus de 120 fiches.
- **Ajouté dans le LR Mate** (inspecteur seulement, d’après le manuel FANUC B-83494EN/06) : panneau de raccordement à l’arrière
  du socle (2 connecteurs, 2 entrées d’air Rc1/4), boîte à 4 piles de type C, faisceau de câbles et 2 tuyaux d’air du socle à
  l’avant-bras, butée mécanique de l’axe 1, moteur de l’axe 6 avec courroie crantée, arbre et renvoi d’angle conique.
  Le poignet est un **schéma type** : FANUC ne publie pas son plan.
- Le modèle vivant de l’atelier n’est pas touché : l’inspecteur construit sa propre copie (kit `insp`). MGD, MGI, leçons et contacts inchangés.
- Correction au passage : `faire_atelier_glb.py` lisait les rôles des pièces (texte des fiches « aimant 3 / 8 ») au mauvais endroit ;
  il les lit maintenant dans `glb/interieurs/proceduraux/`.

**Pièces vitrées** (2026-12-07) : les surfaces translucides sont reculées d'un cheveu (`polygonOffset`) pour ne pas strier les pièces emboîtées, l'ombre de contact
précalculée s'efface sur le verre, la plaque signalétique disparaît avec son carter. L'inspecteur ignore la transparence de « Schéma » / « Écorché ».
**Faces confondues** : en coupe, la section est écrite un cheveu devant (`gl_FragDepth`, labos et ensembles ouverts) ; les ensembles ouverts
départagent leurs matières (colorées devant). Écrite dans tous les matériaux, la profondeur dégradait les pièces vitrées : ne pas l'étendre au robot entier.
**Cadence** : 30 images/s au repos, 60 dès que quelque chose bouge (`auRepos`).

## Ateliers industriels plus réalistes (2026-12-07)

- Toutes les boîtes des 15 ateliers ont des **arêtes arrondies** (`rbox`) et les matières un léger **grain** de rugosité.
- **Convoyeurs** : piètement en profilé alu 30 × 30 (montants, traverse, équerres, vérins de réglage), rainure en T sur les longerons,
  **motoréducteur** (carter de réducteur, moteur à ailettes, capot de ventilateur, boîte à bornes), **cellule photoélectrique** et son réflecteur.
- **Tables** : vérins de réglage sous les pieds. **Cellules** : platine boulonnée au pied de chaque poteau.
- Avant / après : `captures/2026-12-07_inspecteur/atelier_*_avant.png` et `*_apres.png`.

Vérifié : `?debug` (MGD ≈ 1e-13 mm sur les 5 robots, contrôles du Delta ≤ 8e-13 mm), `?test` 67 / 67 dont les 15 ateliers,
aucune erreur console ; les 5 robots dans l’inspecteur et le thème sombre regardés sur des captures.

Refaire (sources dans `src/inspecteur/`) :

```
py -3.12 outils/construire.py
py -3.12 src/inspecteur/ateliers.py atelier_autonome.html     (ateliers : une seule fois, il s’arrête s’il est déjà passé)
py -3.12 outils/captures/cap.py atelier_autonome.html sortie r6 "nom=js…"      (captures de l’inspecteur)
py -3.12 outils/captures/capwk.py atelier_autonome.html sortie pre r6:0 delta:0  (captures des ateliers)
```

Sauvegardes : `sauvegarde/atelier_autonome_avant-inspecteur_2026-12-07.html`, `sauvegarde/atelier_autonome_avant-ateliers_2026-12-07.html`.

Pas fait : organes ajoutés dans le SR-3iA (sa gaine et son panneau existent déjà). Textures photo CC0 : faites ensuite (usine réelle, ci-dessous).

## Usine réelle : lumière, fond et matières photographiés (2026-12-07)

Réglages → **Décor** : « Usine réelle » (par défaut) ou « Studio clair » (l’ancienne halle dessinée). Le choix est mémorisé ;
`?decor=studio` force le studio.

- **Lumière et reflets** : la HDRI Poly Haven `empty_warehouse_01` (vrai entrepôt, rampes LED) éclaire toute la scène par l’image
  (PMREM), robots compris. La lampe directe reste pour les ombres nettes, baissée à 0,95 pour ne pas doubler la lumière de la photo.
- **Fond** : la même photo en 4K, sur un dôme dont le bas est aplati à hauteur de prise de vue (1,70 m). Le sol de la photo se
  raccorde au sol 3D, avec un fondu entre 3,2 et 7,5 m.
- **Matières photo** ambientCG (couleur, relief, rugosité, occlusion, à leur taille réelle) : béton (sol, dalle du 6 axes), carton
  (cartons des ateliers), bois (palettes), alu brossé (profilés, plateau inox et portique du Delta), caoutchouc, tôle larmée ;
  micro-relief de peinture (« usure ») sur les plateaux, bâtis et pupitres.
- **Grillage** soudé noir, maille 20 × 100 mm, au lieu du filet gris.
- **30 modèles d’atelier** autour des cellules : racks à palettes, chariot élévateur, transpalette, palettes, étagères, servantes et
  chariots d’outils (clés, pinces, visseuse, multimètre…), fûts, bacs, armoire électrique, poste de soudure, extincteurs, panneaux.
  Ceux qui passeraient entre la caméra et le robot s’effacent.
- **Quadrillage** : encre plus franche en mode photo, lisible sur l’inox et le béton. Cotes, MGD / MGI et contacts du Delta inchangés.
- **Poids** : pack de 8,1 Mo (10,8 Mo en base64) ; l’atelier passe à 27,5 Mo, toujours un seul fichier en double-clic. Le pack est lu
  après l’affichage : page en 1,8 s, usine prête 1,8 s plus tard (mesuré avec GPU).

Vérifié : `verifier.py` OK (écart ≈ 1e-13 mm, Delta ≤ 5e-13 mm, 67 / 67, aucune erreur console). Captures regardées : les 5 robots,
vues larges, écorché, schéma, studio clair, thème sombre, vue opérateur, inspecteur, dans `captures/2026-12-07_simulation/`
(`avant_*` = avant, `essai*` = réglages successifs, `large_*`, `modes_*`, `sombre_*`, `studio_*`).

Refaire :

```
py -3.12 outils/modeles/faire_decor.py           (ressources/ → glb_decor/decor.bin, decor_net.bin, decor.json, ~40 s ; --ressources DOSSIER)
py -3.12 outils/construire.py
py -3.12 outils/captures/capvue.py [--ui] [--sombre] sortie prefixe r6:0 delta:0 "r6:0:x,y,z,cx,cy,cz"   (captures plein cadre)
```

Réglages : HDRI, orientation (`LACET`), hauteur de prise, résolutions, matières, modèles et taille des images nettes du site (`NET`) en tête de `outils/modeles/faire_decor.py` ;
intensités des lumières en tête de `src/decor/decor.js` (`DECOR_LUM`).

Licences : Poly Haven et ambientCG en CC0. Chariot élévateur, rack à palettes, palette, transpalette : OpenRobotics, Gazebo Fuel,
**CC BY 4.0**, crédit affiché dans Réglages, sous Décor.

Sauvegarde : `sauvegarde/atelier_autonome_avant-usine-reelle_2026-12-07.html`.

Pas fait : la perceuse à colonne et la caisse plastique (58 000 et 22 000 triangles, pas d’outil de simplification installé) ; la
peinture des robots reste lisse (pas de micro-défauts) ; les machines des ateliers (tour CN, presse…) restent en volumes simples ;
la cellule du 6 axes garde sa dalle de 24 mm posée sur le sol.

## Ouvrir un ensemble, mécanismes vivants, labo de physique (2026-12-07)

Captures : `captures/2026-12-07_ouvrir-ensemble/`. Sources : `src/inspecteur/` (`insp.js`, `meca.js`, `phys.js`, `fiches.js`, `insp.css`).

- **Ouvrir un ensemble** (carte A, B, C de l’étape 1, son repère sur la 3D, ou « Ouvrir le servomoteur » après un clic sur une de ses pièces) :
  l’organe reste seul, carter translucide ; le panneau le range en **sous-ensembles** (servomoteur : stator bobiné, rotor à aimants,
  paliers, frein de maintien, codeur, carter et connectique ; Harmonic Drive : générateur d’onde, flexspline, couronne, roulement
  de sortie, bride ; RV : pignon d’entrée, 1er étage, vilebrequins, disques cycloïdaux, boîtier et broches, porte-satellites ;
  vis à billes cannelée : vis, cannelure, moteurs et courroies), chacun avec sa fiche. Éclater, Pelure et Coupe ne travaillent plus
  que sur lui ; vue de biais pour un moteur, à 50° de l’axe côté entrée pour un réducteur. Échap ou « Revenir au robot entier » pour sortir.
- **Mécanismes vivants** (`meca.js`) : quand un axe bouge, chaque pièce tourne au rapport du modèle. Harmonic Drive : le générateur
  d’onde tourne 30 fois plus vite que la sortie, en sens inverse ; la denture de la flexspline se déforme en ellipse qui tourne avec
  lui (sommets recalculés sur le processeur). RV : pignon à 36,3 fois la sortie, vilebrequins à 40 fois la sortie sur leur axe tout en
  suivant le porte-satellites, disques en orbite de 1,3 mm (déphasés de 180°). Le rotor du moteur suit l’entrée du réducteur de son axe.
  Le sens de la sortie est mesuré sur le modèle (on tourne l’axe de 1° et on regarde quel segment tourne par rapport à l’organe).
  L’axe 5 du LR Mate (moteur et réducteur couchés dans l’avant-bras) est traité comme un renvoi d’angle.
- **Axes** (bouton du bas) : un curseur par axe, le robot suit en rampe, à 25 °/s au plus, pour que l’œil suive les engrenages ; dans un ensemble
  ouvert, seul son axe, et le robot ne bouge pas. **Animer** : le robot bouge autour de sa pose ; dans un ensemble ouvert, il tourne sans fin.
- **Comprendre la physique** (`phys.js`, premier labo : le servomoteur synchrone à aimants) : coupe animée aux cotes du modèle
  (12 dents, 8 aimants), phases U, V, W en couleur, ⊙ / ⊗ selon le sens du courant, dents teintées nord / sud par le courant (le
  champ tournant), lignes de champ des aimants qui défilent, forces sur le rotor et couple ; vecteurs ψ et i en angle électrique ;
  courbes des courants, des tensions (avec la fcem et la limite du variateur) et du couple (par phase et total) ; curseurs courant,
  angle δ, vitesse, ralenti ; 8 essais (démarrer, tenir à l’arrêt, plein couple, δ = 0°, tension au plafond, défluxage, frein) ;
  onglets « Ce que tu vois », « Les lois » (Laplace, couple, Faraday, u = Ri + L di/dt + e, puissance), « Dans le robot » (rapport
  du réducteur de cet axe, couple et vitesse à l’articulation, variateur, boucles). Valeurs typiques d’un servomoteur de 400 W
  (Kt ≈ 0,32 N·m/A crête, 1,27 N·m à 4 A, 3 000 / 6 000 tr/min, bus 310 V) : des ordres de grandeur, pas la fiche d’un modèle précis.
- **Modèle 3D du moteur** dans le labo (`phys3d.js`, vue « Modèle 3D », « 3D et coupe » ou « Coupe 2D ») : le même moteur aux
  mêmes cotes (longueur 0,7 fois le diamètre), animé par les mêmes curseurs. Stator feuilleté dont les dents se teintent
  nord / sud avec le courant, 12 bobines autour des dents (couleur de leur phase, plus vive quand le courant est fort), petites
  flèches blanches qui font le tour de chaque bobine dans le sens du courant, 8 aimants N / S, arbre et clavette, lignes de champ,
  champ des dents, forces sur les aimants, couple (flèche jaune autour de l'arbre), sens de rotation. Trois coupes : **au milieu**
  (moitié avant enlevée : la face coupée est la coupe 2D, avec ⊙ / ⊗ et les mêmes repères), **quart enlevé** (on voit les bobines
  entourer les dents), **entier**. Noms des pièces autour du moteur ; glisser pour tourner, molette, double-clic pour revenir.
  Rendu par le moteur de rendu de l'atelier, prêté au labo le temps qu'il est ouvert (pas de second contexte WebGL).
- Pour un nouveau labo : ajouter une entrée à `PHYS_LABS` dans `phys.js` (`t`, `s`, `btn`, `keys` = fiches qui y mènent,
  `build`, `frame`, `resize`, `close` facultatif) ; le bouton apparaît tout seul sur ces fiches.

### Labos de physique des autres composants (2026-12-07)

Même gabarit que le labo du moteur (schéma animé, trois graphes, curseurs, essais tout prêts, onglets « Ce que tu vois », « Les lois »,
« Dans le robot »), fabriqué par `physMake` (`src/inspecteur/labos.js`). Un fichier par labo, `src/inspecteur/labo_*.js` :

| Labo | Ce qui bouge | Graphes | Modèle |
|---|---|---|---|
| Réducteur harmonique (`hd`) | came elliptique, billes, flexspline déformée, dent suivie | déplacement d'une dent, torsion selon le couple (hystérésis), écart d'angle | 60 / 62 dents, raideur K1 K2 K3, hystérésis de type Dahl, erreur à 2 périodes par tour |
| Réducteur RV (`rv`) | disques cycloïdaux (profil exact), vilebrequins, 1er étage, forces des broches | force sur une broche, partage entre les 40 broches, torsion comparée | normales de contact par le point de roulement, charge proportionnelle au bras de levier |
| Frein (`frein`) | armature, disque, ressorts, flux | courant de la bobine, forces, vitesse de l'arbre | bobine R-L(x), F = λ² / (2·L0·g0), friction μ·F·r·2 |
| Codeur (`codeur`) | disque gradué, cellules éclairées, mot lu | signaux A et B, Lissajous, erreur de mesure | quadrature, interpolation, défauts de signal, Gray et binaire |
| Vis à billes cannelée (`vis`) | tige, deux écrous, courroies, moteurs | vitesses des écrous, rendement selon le pas, courants | couplage q4 + 2π·z / p, tan(λ ± ρ), loi de degré 5 |
| Variateur (`variateur`) | six transistors, courants, vecteur tension | porteuse et consignes, tension en créneaux, courants | MLI à porteuse, harmonique 3, R-L contre fcem (moteur du labo 1) |
| Asservissement (`asserv`) | consigne, moteur, bras au bout de son ressort, schéma des boucles | angle, écart en mm, couple | deux masses, cascade position / vitesse / courant |
| Ventouse (`ventouse`) | jet d'air, air aspiré, pièce qui tient ou tombe | vide, courbes de l'éjecteur, forces | vidage d'un volume, F = Δp·A, m·(g + a) |

Ajouter un labo : écrire `labo_9_nom.js` avec `physMake('nom', { org, nav, t, s, btn, keys, init, sliders, pre, step, calc, scene, graphs,
vals, text })` (description des champs en tête de `labos.js`), mettre dans `keys` les fiches qui y mènent (ou `phys: 'nom'` sur un
sous-ensemble de `INSP_SUBS`), puis `py -3.12 outils/construire.py`.

Les valeurs sont des ordres de grandeur (c'est écrit dans chaque labo), pas des fiches de catalogue.

Depuis le 2026-12-07, chacun de ces labos a aussi son **modèle 3D** (vues « Modèle 3D », « 3D et schéma », « Schéma 2D », coupes selon
le labo) : `src/inspecteur/labos3d.js` (socle : `l3Attach`, `l3Render`, `l3Mat` pour les pièces coupées, `l3Plain`, `l3Lathe`, `l3Extr`,
`l3Gear`, `l3Aim`) et `labo_N_nom_3d.js`, qui définit `PHYS_LABS[id].m3 = { R, tgt, dir, view, cut, cuts, build(G), update(G, S, K, dt, C),
noms(S, K, G) }` (champs décrits en tête de `labos3d.js`). Le modèle lit le même état `S` et les mêmes calculs `K` que les courbes.
Capture : `cap.py … "x=physOpen('hd', inspPhysCtx(null))" "y=PHYS.lab.S.cut='mid'; PHYS.lab.sync()"`.

Sources consultées (principes et ordres de grandeur ; les deux catalogues constructeurs visés, Harmonic Drive CSG et Nabtesco RV-E,
n'ont pas pu être ouverts : aucune valeur n'est donnée comme celle d'une référence précise) :
[Tuttle & Seering, frottement, raideur et erreur cinématique des réducteurs harmoniques (MIT AITR-1365)](https://dspace.mit.edu/handle/1721.1/6803),
[raideur non linéaire et hystérésis (IJRR)](https://journals.sagepub.com/doi/full/10.1177/027836499701600207),
[erreur de transmission des harmoniques (arXiv 2310.15875)](https://arxiv.org/pdf/2310.15875),
[brochure Harmonic Drive CSF (K1, T1, T2)](https://web.archive.org/web/20241111120129/https://www.harmonicdrive.net/_hd/content/documents1/CSF-ULW%20Brochure%20HR.pdf),
[partage de charge cycloïde-broches (Machines 2022)](https://www.doi.org/10.3390/machines10080672),
[erreur de transmission des RV (Mech. Sci. 2022)](https://ms.copernicus.org/articles/13/855/2022/ms-13-855-2022.pdf),
[Nabtesco, principe et série RV](https://www.nabtesco.de/en/products/series/rv),
[frein à ressorts : définitions des temps (Intorq BFK458)](https://www.scribd.com/document/705930442/Intorq-BFK458),
[couple de maintien d'un frein](https://www.firgelliauto.com/blogs/mechanisms/electric-brake),
[freins de servomoteurs (Beckhoff AM8100)](https://infosys.beckhoff.com/content/1033/am8100/1333496971.html),
[figures de Lissajous d'un codeur](https://www.motioncontroltips.com/what-do-lissajous-figures-tell-us-about-encoder-output),
[interpolation sin/cos (TI SSZTBY0)](https://ti.com/lit/pdf/SSZTBY0),
[rendement des vis (THK)](https://www.thk.com/jp/en/products/other_power_transmission_elements/lead_screw_nut/selection/0002/),
[vis à billes, couple et rendement (MISUMI)](https://id.misumi-ec.com/pdf/tech/mech/p2799.pdf),
[MLI à porteuse et injection d'homopolaire (Hava 1999)](https://mycourses.aalto.fi/pluginfile.php/2226859/mod_resource/intro/Hav1999.pdf),
[ondulation de courant en MLI (thèse Bologne)](https://amsdottorato.unibo.it/id/eprint/6247/1/Thesis.pdf),
[articulation souple à deux masses d'un robot industriel (arXiv 2101.04992)](https://arxiv.org/pdf/2101.04992.pdf),
[force de tenue d'une ventouse (Schmalz)](https://www.schmalz.com/en/vacuum-knowledge/the-vacuum-system-and-its-components/system-design-calculation-example/theoretical-holding-force-of-a-suction-cup),
[préhension par le vide (Festo)](https://www.festo.com/fox/net/supportportal/Downloads/9429/17068/Poster_VacuumGripping_en.pdf),
[collisions de robots : détection par résidu (Haddadin, De Luca, Albu-Schäffer)](https://iris.uniroma1.it/bitstream/11573/1071580/5/Haddadin_Postprint_Robot-Collisions_2017.pdf).

## Outils (`outils/`)

- `construire.py` : `src/` → `atelier_autonome.html`, ou le site (`--site` → `dist/`) ; `carte.py` : plan de `src/`, définitions,
  ligne du HTML → source ; `verifier.py` : construit puis ouvre `?debug&test` dans Chromium, pour le fichier autonome puis pour le
  site (servi par `serveur_local.py`), plus le chargement à la demande du site ; OK / ÉCHEC.
- `modeles/faire_decor.py` (+ `hdr.py`, lecture des HDRI) : HDRI, matières et modèles de `ressources/` → `glb_decor/` ; `construire.py` l’embarque, le code est `src/decor/decor.js`.
- `captures/capvue.py` : captures plein cadre de l’atelier (robot, atelier, vue, js), avec GPU ; `cap.py`, `capwk.py`, `capoutil.py` : inspecteur, ateliers, outils.
  Le site au lieu du fichier autonome : `--site` (`capvue`, `capoutil`) ou `site` à la place du HTML (`cap`, `capwk`) ;
  `cote_a_cote.py` : planche de deux captures de même cadrage, avec `--zoom` sur un détail.
Dans `modeles/` :
- `urdf2glb.py` : URDF → GLB articulé + `.joints.json` (il faut `trimesh`, `pycollada`, et `xacro` pour les `.xacro`).
- `zup_vers_yup.py` : redresse un GLB Z-haut, sans perte.
- `faire_catalogue.py` : régénère `glb/catalogue.json`.
- `telechargement/telecharger_sketchfab.py` : les modèles Sketchfab de la liste, avec un jeton d’API.
- `telechargement/telecharger_objaverse.py` : les mêmes **sans jeton** quand ils sont dans Objaverse 1.0 (32 sur 60), plus 52 trouvés en fouillant ses métadonnées (voir `RESSOURCES.md`, « Deuxième recherche »).
- `step2glb.py` : STEP (assemblage) → GLB, une pièce par nœud (il faut `cadquery-ocp`).
- `alleger_glb.py` : décimation pièce par pièce.
- `faire_atelier_glb.py` : modèles de l’atelier aux cotes (voir plus haut) ; `construire.py` les embarque.
- `faire_organes_blender.py` (+ `blender/`) : organes modélisés dans Blender d'après les catalogues (réducteur harmonique CSF-20).
- `interieurs_proceduraux.py` : génère les 6 organes internes (servomoteur, Harmonic Drive, RV, vis à billes cannelée, rotules et 4e axe Delta, articulation de cobot).

## Postes, outils et pièces réalistes (2026-12-07)

- Sources : `src/postes/postes.js` (matières, géométrie, outils, pièces, centrifugeuse) et `src/postes/stations.js`
  (13 postes). Assemblées par `py -3.12 outils/construire.py` (bloc `// ===== POSTES` avant le bloc DÉCOR).
- `POSTES[id](c, g, R)` remplace `WORKS[…].build(c)` quand il existe ; `posteObj(o)` remplace `wkObjMesh(o)` sauf cartons.
- Repère d'un outil : point piloté à l'origine, +Z vers la bride, fermeture le long de X.
- Vrais modèles : `pxModele(parent, nom, {x, y, z, rz, attente})` prend un modèle du pack de décor (`faire_decor.py`) ;
  embarqués : DAIHEN Welbee P352L et CM-7403 (botrail-catalog, CC0-1.0, licences dans `glb/postes/soudage/_licences/`).
- `outils/telechargement/telecharger_botrail.py` : 46 modèles CC0 du catalogue botrail dans `glb/` (licence de chaque modèle dans `_licences/`).
- Gros plans : `py -3.12 outils/captures/capoutil.py captures/<date>_<sujet> pre "scara:1:150,-170,90"`.
- `src/postes/cellule.js` (2026-12-07) : équipements de cellule (`pxColonne`, `pxArmoire`, `pxPupitre`, `pxGarde`,
  `pxPortique`), `POSTES.palette` / `pxPalette`, `pxSocle2R` ; branchés dans `cellDecor`, `buildStation`, `buildGuard`,
  `ENV.delta`, `build2R`.

## Organes détaillés, capot du Delta, cellule du 6 axes (2026-12-07 soir et 2026-12-08)

Captures avant / après : `captures/2026-12-07_modeles-3d/` (`pl_av_*` avant, `pl_ap_*` après ; `pl_cmp_ecorche.png` : écorché
avant en haut, après en bas). Aucun modèle tiers nouveau : tout est procédural, avec les matières déjà embarquées.

- **Organes** (`outils/modeles/interieurs_proceduraux.py`) : stator à encoches semi-fermées et bobinage concentré, frein complet
  (culasse, bobine, armature, colonnettes, moyeu cannelé, disque et garnitures, ressorts), codeur complet (disque, pistes,
  DEL, réticule, photodiodes) ; harmonique : cage du roulement souple, accouplement d’Oldham ; vis cannelée : joints racleurs,
  tube de recirculation, billes de la cannelure. Détail pièce par pièce : `docs/INTERIEURS.md`, § 3.
  Nouvelles matières de `MAT` : `del`, `polyamide` ; `friction` assombrie (garniture gris-brun, plus de brun orangé).
- **`faire_atelier_glb.py`** : les nouvelles petites pièces sont rangées dans les groupes `detail*` (liste des « retirés » de
  `ORGANES`), donc chargées par l’inspecteur seulement ; `AO_ORGANE = 0.8` remonte l’occlusion cuite des organes (ils étaient
  presque noirs une fois sortis du robot). GLB : 11,0 → 11,9 Mo ; HTML : 31,2 → 32,5 Mo.
- **Inspecteur** : 14 fiches nouvelles dans `src/inspecteur/fiches.js`, rattachement des pièces et décalages d’éclaté en fin
  de `src/inspecteur/meca.js` ; le sous-ensemble « Générateur d’onde » prend aussi l’Oldham.
- **Delta** (`buildDelta`, `src/app/09_scene.js`) : capot peint sur le bâti (enveloppe de trois cercles, z de 80 à 138, joint
  sombre, trappe vissée, trois anneaux de levage), presse-étoupes, câble de la baie qui sort à l’arrière, carte de mesure sous
  le capot (groupe `ecorcheSeul`), colliers d’accroche des ressorts sur les tiges. Le capot est au-dessus du plan des
  oreilles : aucun volume contrôlé par `DELTA.paramErrors` ne change.
- **Cellule du 6 axes** (`ENV.r6`, même fichier) : demi-palette en bois (semelles, dés, traverses, planches, têtes de clous)
  et trois cartons en matière photo, ruban adhésif et étiquette d’expédition dessinée sur un canevas (pas de marque).
- **Écorché du 6 axes** (`ecorche6R`, appelé en fin de `build6R` quand le modèle est vivant et hors inspecteur) : panneau de
  raccordement, boîte à 4 piles C, butée de l’axe 1, faisceau et tuyaux d’air du socle à l’avant-bras, moteur de l’axe 6,
  courroie, arbre et renvoi conique. Mêmes pièces et mêmes tracés que l’inspecteur (`faisceau6R`, `poignet6R`) ; cinq matières opaques ajoutées à `T.M`
  (`gaine`, `gaineG`, `tuyau`, `pile`, `laiton`), hors de `SOFT` pour ne pas passer en verre. Le faisceau reste continu quand
  le robot bouge : passage sur l’axe des articulations 2, 3, 4 dans un serre-câble à rotule, gaine en hélice autour de l’axe 1
  (tube dont les sommets sont recalculés par `set(q)`). Captures : `pl_av_ec6.png`, `pl_ap_ec6.png`, `pl_cmp_ec6_zoom.png`,
  `pl_ap_ec6_poses.png` (q1 = 120° et −150°).
- **Kit de vide du Delta** (`buildDelta` ; d'abord montré avec la seule ventouse des ateliers, toujours monté depuis le 2026-12-21) : bloc éjecteur vissé sous le
  bâti (corps en aluminium, silencieux en bronze fritté, deux électrovannes, vacuostat, arrivée d’air) et tuyau de vide qui
  descend au centre jusqu’au raccord du moyeu de la plateforme. Le tuyau est une courbe de Bézier à tangentes verticales,
  réécrite par `set(q)` : il suit la plateforme. Avant, la ventouse n’était reliée à rien. Captures : `pl_av3_wk.png` (avant,
  rangée du haut), `pl_ap3_vide.png`.
- **`tuyauVif(n, m, r, mat)`** (`src/app/09_scene.js`) : tube dont les sommets sont réécrits sans rien allouer
  (`anneau(i, centre, N1, N2)`, puis `fin()`), pour ce qui se déforme avec le robot : gaine en hélice de l’axe 1 du 6 axes,
  tuyau de vide du Delta. Géométrie hors cache, libérée par `releaseBody` à la reconstruction du Delta.
- Essais abandonnés (compresseur et tour d’établi Sketchfab dans le décor) : `docs/RESSOURCES.md`, « Essais d’intégration ».

## Organes modélisés dans Blender d'après les catalogues (2026-12-09)

Pilote : le **réducteur harmonique**. Les organes de `interieurs_proceduraux.py` (trimesh) avaient des cotes plausibles mais inventées ;
celui-ci reprend une unité réelle, la **CSF-20-30-2UH**, aux cotes des catalogues Harmonic Drive (sources : `docs/INTERIEURS.md`).

```
outils/.venv/Scripts/python.exe outils/modeles/faire_organes_blender.py hd [--apercu captures/<date>_<sujet>]
py -3.12 outils/modeles/realiser_glb.py hd
outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py
```

- `faire_organes_blender.py` lance Blender sans fenêtre et écrit `glb/interieurs/proceduraux/<nom>_entier.glb` et `<nom>.json`
  (rôles des pièces, rapports), comme `interieurs_proceduraux.py` : la suite de la chaîne ne change pas. Matières : la table `MAT`
  de `interieurs_proceduraux.py` (ajout : `acier_brunit`, vis à l'oxyde noir).
- `blender/meca_blender.py` : bibliothèque de pièces mécaniques (révolution d'un profil, prisme à couches et chanfreins, perçages et
  unions par booléen exact, denture en développante arrondie par Chaikin, ovalisation r + d cos 2θ, anneau souple à fibre neutre
  inextensible (`anneau_souple`, `deformer(…, rn=…)`), vis ISO 4762, export).
- `blender/denture_s.py` (numpy seul, testé hors de Blender par `test_organes.py`) : denture « S » du réducteur harmonique
  (brevets Harmonic Drive Systems US 4 823 638 et US 7 694 607), contour des roues (`profil`), rayons de tête et de pied
  (`rayons`), graisse au fond des creux (`graisse`), loi de l'anneau inextensible (`onde`, la même que `meca.js`).
- `blender/reducteur_harmonique.py` : le modèle ; toutes les cotes en tête, chacune avec son tableau, et la liste de ce que le
  catalogue ne donne pas (déduit).
- `blender/apercu.py` : rendus Cycles de contrôle (studio à dégradé et sol) : côté sortie, côté entrée, éclaté pièce par pièce,
  écorché, coupe de face comme la fig. 128-1, coupe transversale à mi-denture (l'onde entière, les dents en prise au grand axe,
  dégagées au petit axe). Les plans de coupe sont décalés de 0,013 mm : posés sur des sommets, ils font échouer le booléen exact.
- Convention : pièces en mm, axe z, sous un nœud `racine` qui porte l'échelle (mm → m) et le passage en Y-haut ; `meca.js` fait
  tourner et déforme les pièces dans leur repère (flexspline et sa graisse : `flex` ; jupe : `cone`, flexion de 1 au bord denté
  à 0 au fond ; bague extérieure du roulement souple : `ring` ; peigne et graisse des billes : `cage` ; billes : `balls`).
- Atelier : `organ()` (`09_scene.js`) ramène le modèle dans l'enveloppe d'avant (r 34, z −6 à 38) par un groupe d'échelle
  (`ORG_CADRE`), sans toucher aux appels ; les sommets restent en mm réels.
- Inspecteur : nouvelles fiches (joint torique, vis de la bague extérieure, rondelle, circlip), éclaté refait (le générateur sort
  par l'entrée, la flexspline par la sortie, la bride et le roulement au-dessus).

## Deux livraisons : fichier autonome et site (2026-12-09)

Le fichier autonome était à 49,4 Mo pour une limite de 50 : plus de place pour des modèles plus fins. D’où deux
livraisons construites depuis le même `src/`.

| | Fichier autonome | Site |
|---|---|---|
| Construire | `py -3.12 outils/construire.py` | `py -3.12 outils/construire.py --site` (→ `dist/`) |
| Ouvrir | double-clic sur `atelier_autonome.html` | `py -3.12 outils/serveur_local.py` puis http://127.0.0.1:8000/index.html (ou GitHub Pages) |
| Modèles | `glb_atelier/atelier_modeles.glb`, un GLB embarqué en base64 | `glb_site/` : un GLB par modèle et par niveau, cartes cuites à part, lus par `fetch` |
| Qualité | allégée (budget : HTML < 50 Mo) | organes plus fins, atlas deux fois plus fins ; robots identiques |
| Chargement | tout au départ | niveau « atelier » au départ (écran de chargement), niveau « interieur » à la demande |

**Une seule couche d'accès aux données** (`src/app/09_donnees.js`), asynchrone dans les deux cas. `construire.py` remplace la
directive `<!-- @donnees -->` de `src/page.html` par le sommaire `window.DONNEES` (fichiers, niveau, octets, groupes de modèles
qu'ils contiennent, en-tête du pack du décor) et, dans le fichier autonome seulement, la directive `<!-- @octets -->` par les octets
en base64, dans des blocs inertes `<script type="application/octet-stream" id="don-…">` placés après le script principal (lus par
`textContent` et `Uint8Array.fromBase64` ; sur un navigateur plus ancien, par `fetch` d'une URL `data:`). Le démarrage
(`14_demarrage.js`, `demarrer`) crée le moteur de rendu sans attendre, attend le niveau « atelier », puis construit la scène en
rendant la main entre les étapes ; `window.atelierPret` dit que la première image peut être dessinée sans gel (tests, captures). `glbInit` lit les GLB arrivés un par un (`glbLire` :
une matière par contenu, même d'un fichier à l'autre ; cartes embarquées ou désignées par leur `uri`).

**Niveaux du site** (`niveau_site` dans `faire_atelier_glb.py`) : « atelier » = les trois robots et les groupes `fixe`, `tourne`,
`bornier` du servomoteur et du réducteur harmonique, et le bloc moteur + réducteur du Delta (`bloc_abb` : son carter se voit sous le bâti ; finesse 2, atlas de 2048 px) ; « interieur » = la vis à
billes du SCARA (l'écorché seul la montre) et les groupes `detail*` (billes, cages, visserie… : inspecteur, et l'écorché du Delta pour
le train d'engrenages de ses blocs). Les organes internes d'un robot sont lus à la première ouverture de son écorché (`syncScene`) ou de son inspecteur (`inspOpen`, `inspChanger`, qui attendent ;
`inspOpen(R, apres)` rappelle `apres` une fois ouvert). Pendant la construction, `glbGroupe` note qu'un groupe promis par un fichier pas
encore lu manque (`R.incomplet`) ; à leur arrivée, `donneesInterieur(R)` reconstruit ce robot-là (`rebuildBody`). Sous `?test`, tout
est lu au départ (les tests parcourent l'écorché et l'inspecteur).

**Deux qualités dans la chaîne** :

```
# fichier autonome (inchangé)
outils/.venv/Scripts/python.exe outils/modeles/faire_organes_blender.py hd
py -3.12 outils/modeles/realiser_glb.py hd
outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py
# site
outils/.venv/Scripts/python.exe outils/modeles/faire_organes_blender.py hd --site       # finesse 2 → glb/interieurs/proceduraux_site/
py -3.12 outils/modeles/realiser_glb.py hd_site
outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py --qualite site     # → glb_site/ + sommaire.json
py -3.12 outils/verifier.py                                                           # les deux livraisons
```

- `faire_atelier_glb.py` : table `QUALITES` (dossiers des organes, du préféré au repli ; portée et `Lmin` de l'occlusion des sommets
  des organes ; familles de cuisson). Le site retombe sur les organes du fichier autonome tant qu'ils n'ont pas de version fine.
  `ecrire(…, externes=…)` désigne les cartes par leur chemin au lieu de les embarquer ; `ecrire_site` écrit `robots/<robot>.glb`,
  `organes/<organe>.glb`, `organes/<organe>_interieur.glb`, `<modèle>_normales.webp`, `<modèle>_occlusion.webp` et
  `sommaire.json`, ne réécrit que les fichiers dont le contenu change et retire ceux que le sommaire ne liste plus.
- `cuisson.py` : famille `organe_site` (texel 0,06 mm, atlas jusqu'à 4096 px, au lieu de 0,12 mm et 2048 px). Registre :
  `"atlas_site": <px>` plafonne l'atlas d'un petit organe (frein de l'axe J3 du SR-3iA : 2048 px, 0,55 Mo de normales au lieu de 1,1).
  `"rayon_aretes": 0` : pas de carte de normales (une image neutre de 8 × 8 px) pour un organe dont les chanfreins sont modélisés
  (réducteurs harmoniques, vis BNS 2020).
- `faire_organes_blender.py` + `blender/reducteur_harmonique.py` : finesse (`--finesse`, `--site`), voir `docs/INTERIEURS.md`.
- Budget du site, gardé par `test_atelier_glb.py` (`SiteGlb`) : aucun fichier au-delà de 25 Mo, modèles en tout sous 60 Mo, niveau
  « atelier » et décor sous 35 Mo (110 et 50 Mo avant les GLB compacts : l'historique est dans le test) ; le test vérifie aussi que chaque groupe du fichier autonome est dans un seul fichier du site, au
  bon niveau, et que le réducteur harmonique y est plus fin. `construire.py --site` refuse un fichier de plus de 50 Mo.
- Poids (2026-12-09) : `glb_site/` 33,0 Mo en 24 fichiers (le plus gros : `organes/hd.glb`, 4,8 Mo), dont 22,3 Mo au niveau
  « atelier » et 10,6 Mo au niveau « interieur » ; `dist/` 46,5 Mo (`index.html` 2,95 Mo, décor 10,6 Mo). Le site lit 36 Mo avant la
  première image, le fichier autonome en pèse 49,5. Réducteur harmonique : 6,5 Mo de géométrie au lieu de 2,75 ; robots identiques
  au fichier autonome (mêmes maillages, mêmes cartes cuites).
- GLB compacts (2026-12-21) : `faire_atelier_glb.py` écrit par `Ecrivain.ecrire(chemin, compact=True)` de `glbio.py`, qui code les maillages (extension
  `ATELIER_compact`, format décrit dans `compacter`). `glb_site/` 106,0 → 43,4 Mo, `atelier_modeles.glb` 23,4 → 10,5 Mo,
  `atelier_autonome.html` 48,6 → 31,5 Mo. Triangles, normales, occlusion et bornes des pièces exacts, positions arrondies à 1/2000 mm
  (à 1/128 mm, trois tests au millième de millimètre des coques du SCARA ne passaient plus). Ces fichiers ne s'ouvrent pas dans une visionneuse glTF ordinaire : les relire avec `glbio.charger`
  (réécrits par `Ecrivain.ecrire` sans `compact`, ils redeviennent ordinaires). `glb/` et `glb_realiste/` ne changent pas. Repasser en compact
  des fichiers déjà là, sans refaire les modèles : `faire_atelier_glb.py --recoder` (environ 1 min).
- Versionnement : `glb_site/` est versionné comme `glb_atelier/` (l'intégration continue ne lance pas Blender) ; un modèle refait ne
  réécrit que ses fichiers. `dist/` est construit, pas versionné.
- Intégration continue : `verifier.py --logiciel` vérifie les deux livraisons, `dist/` part sur GitHub Pages, le fichier autonome
  reste en artefact (`atelier_autonome`).

## Organes à leur vraie taille : registre et intégration des composants (2026-12-09)

- `outils/modeles/mesurer_places.py` (.venv) : place libre autour de chaque axe dans les carters étirés (rayons Embree, sortie de
  l'union des solides de la CAO), écrit `outils/modeles/places_libres.json` ; tableau et conclusions : `docs/INTERIEURS.md` § 6.
- **Registre des organes** `outils/modeles/organes_atelier.json` (versionné) : une clé = un modèle = un nœud du GLB de l'atelier,
  rangée dans une famille (`servo`, `hd`, `vis`, `fha`, `bloc`… ; le modèle du RV en est sorti le 2026-12-11 : plus aucun robot ne le pose). Fichier, groupes mobiles, carters, pièces réservées à l'inspecteur,
  absentes, pivots, occlusion par qualité, niveau de chargement du site, et les champs de l'atelier (`js`). `realiser_glb.py`
  (LIVREES) et `faire_atelier_glb.py` (ORGANES, ABSENTES, PIVOTS, `ao_organes`, `niveau_site`) le lisent.
- **`outils/modeles/fabriquer.py`** (2026-12-11) : la commande qui enchaîne générateur, construction des deux finesses, contrôles,
  aperçus, intégration, chaîne et vérification, sans refaire ce qui est à jour (`fabriquer.py etat` ; `fabriquer.py tout --integrer
  --chaine --verifier`). Détail : `docs/MODELISER_UN_COMPOSANT.md` § 3.
- **`outils/modeles/integrer_composant.py <fiche.json> [--cle hd20] [--famille hd] [--appui z] [--chaine]`** : copie un composant
  construit par `faire_composant.py` (`glb/interieurs/composants/` et `composants_site/`) dans `proceduraux/` et
  `proceduraux_site/`, l'inscrit au registre d'après sa fiche (rapport, genres d'animation, rayons des anneaux souples, fiches,
  sous-ensembles, éclaté) et son GLB (encombrement le long de l'axe), réécrit `src/app/09_organes.js` (table `ORG`) ; `--chaine`
  lance `realiser_glb.py` et `faire_atelier_glb.py` pour les deux qualités. `--js` seul réécrit la table depuis le registre. Les
  champs posés à la main (`appui`, `roll`, `L`, `eu`, `note`) sont gardés. Test : `test_integrer_composant.py`.
- Côté atelier : `ORG[clé]` (famille `f`, cotes `z`, `r`, `appui`, éclaté `eu` / `ex` / `L`, `meca`, `kind`, `fi`, `fiches`,
  `subs`, `l1`) ; `orgFam`, `mecaP` (MECA de la famille complété par le modèle), `mecaKind`, `inspSubs`, `inspOrgFi`.
  `axe(K, M, i, parent, { pos, dir, red: 'hd20', mot: 'servo60', yr, ym, roll, bornier })` pose réducteur et moteur à l'échelle 1 ;
  sans `red` ni `mot`, l'ancien chemin (organes types étirés) reste.
- **Organes du site seul** (`integrer_composant.py … --site-seul <nœud>:<échelle>`) : chaque organe propre coûte ≈ 2 Mo au GLB du
  fichier autonome (géométrie et atlas cuits ; essai des βiS □40 : 28,0 Mo pour 24,5 permis). Le registre le marque
  `"qualites": ["site"]` avec un `"repli"` : `faire_atelier_glb.py` ne l'écrit que dans `glb_site/` (niveau « interieur ») ; la table
  `ORG` porte les cotes du repli (`repli` : nœud d'un organe du fichier autonome, ou d'un alias à l'échelle 1 comme `hd20`, à
  l'échelle uniforme `s`), que `src/app/09_scene.js` prend quand la livraison n'est pas le site. Le site a donc des modèles de plus
  que le fichier autonome : `test_atelier_glb.SiteGlb.test_memes_modeles_et_groupes_que_le_fichier_autonome` le permet pour ces
  organes seulement (et vérifie que leur repli est dans le fichier autonome). Organes du site seul (2026-12-09) : βiS □40 (`servo40`
  β0.2iS, repli β0.4iS × 2/3 ; `servo40f` β0.3iS avec frein, repli β0.5iS avec frein × 2/3), CSF-14 / 11 / 8 (`hd14`, `hd11`,
  `hd8`, repli CSF-20-30-2UH × 0,55 / 0,43 / 0,32), vis BNS 2020 du SR-3iA (`vis2020`, repli : l'ancienne `vis` à l'échelle 1).
  À l'inverse, `"qualites": ["autonome"]` garde un organe hors du site quand il n'y sert que de repli (l'ancienne `vis`) ; le test
  l'exclut de la comparaison et vérifie qu'il est dans le fichier autonome.
  `--site-seul aucun` : organe du site seul **sans repli** (actionneurs creux FHA-11C / FHA-8C du 3R, famille `fha`, que le fichier
  autonome n'a pas) ; la table `ORG` le marque `site: 1`, `09_scene.js` le retire hors du site et l'axe garde son organe type.
- `--niveau atelier` : l'organe est lu au départ du site (il se voit hors de l'écorché : 2R, sans carter : `hd8xh`, `servo40`).
  `--finesse-site 1` (registre : `"finesse_site": 1`) : le site prend la finesse 1 d'un petit organe, la copie de la finesse 2 est
  retirée de `proceduraux_site/` (CSF-8-50-2XH-F : 90 000 triangles au lieu de 213 000 pour φ40). `"atlas_site": <px>` (posé à la
  main dans le registre) plafonne l'atlas cuit du site ; les deux champs sont gardés d'une intégration à l'autre.
- Deux autres réglages du registre, posés à la main et gardés (2026-12-21) :
  - `"sans_atlas": ["plaque_texte", "codeur_pattes", …]` (débuts de noms de pièces) : ces pièces ne sont pas dépliées dans l'atlas. Des centaines de
    petits îlots (lettres, soudures, pattes, billes, spires) le remplissaient, dédoublaient leurs sommets et faisaient grossir la carte de normales
    (β0.4iS du fichier autonome : 1,27 Mo au lieu de 0,87) ; elles gardent l'occlusion par sommet ;
  - `"normales_faces": true` : `realiser_glb.normales_pli` lisse par nappe (deux triangles voisins qui plient de moins de 37° : une bille à
    12 côtés garde 62 sommets au lieu de 242) et pondère la normale d'un sommet par l'aire de la face plane entière à laquelle le triangle appartient. Un grand plat garde sa normale jusqu'au bord de son congé ; sans cela, le premier pan du congé la fait pencher de 7,5° et un
    dégradé en triangle se voit sur les flancs du capot. Aucun triangle de plus.
- `"lmin": 40` dans la fiche (`integration`) : un organe qui a un atlas cuit n'a pas besoin que ses faces soient redécoupées pour l'occlusion par
  sommet ; le découpage à 3 ou 10 mm doublait ses triangles (β0.5iS avec frein, site : 198 822 affichés avant, voir `docs/INTERIEURS.md`).

## Parois réelles des carters (2026-12-10, étape 7, prototype : capot du bras 2 du SR-3iA)

- `outils/modeles/carters.py` (numpy, shapely, mapbox_earcut ; tests : `test_carters.py`) :
  - `percer` : trou rond vertical dans les faces du dessus, triangles découpés exactement et retriangulés ;
  - `coque` : volume plein et fermé de la CAO → coque d'épaisseur donnée, ouverte en dessous. La peau intérieure est décalée aux moindres
    carrés, exacte aux arêtes vives. Un chant plat ferme le fond et chaque trou ;
  - `percer_forme` : trou de n'importe quelle forme (polygone shapely) sur n'importe quel axe et dans n'importe quel sens ; `percer` en est
    le cas du trou rond vertical ;
  - `coque` : le fond peut être une liste de côtés ouverts (`fond=[(axe, sens, plan), …]`), la coque peut rester fermée (aucun fond : les trous
    de `percer_forme` l'ouvrent) ; le chant d'un trou de forme (`trous=[(axe, forme)]`) garde la direction de l'axe du trou ;
  - `extruder` : prisme fermé sur un polygone ; on réunit les contours de deux solides qui se recouvrent avant d'en faire une coque (cylindre
    + bossage du socle du SR-3iA) ;
  - `couper`, `garder`, `fermer` : couper un maillage par un plan (un axe au choix), garder les faces d'un côté, fermer le contour laissé par la
    coupe d'un couvercle (le coffret et sa plaque arrière sont les deux moitiés d'une même boîte de la CAO) ; `composantes` : les solides d'une
    même matière de CAO ;
  - `revolution` (bossages, colliers ; profil ouvert : `ferme=False`) et `nervure` ;
  - `allonger` : tige rainurée allongée de pas entiers ; la rainure continue.
- `faire_atelier_glb.py` :
  - `capot_sr3ia` (site seul) coupe le segment 2 du SCARA en `seg2`, `capot2` (coque, intérieur, bossages, nervures) et `capot2_dessus` (ce que
    le capot emporte). Ces groupes sont listés dans `GROUPES_SITE`, que `test_atelier_glb.py` exclut de la comparaison entre les livraisons ;
  - `socle_bras1_sr3ia` (site seul, suite de l'étape 7) refait de même le socle et le bras 1 : groupes `socle`, `coffret`, `plaque_ar` (segment 0), `bras1`,
    `capot_j1`, `couvercle_j2` (segment 1), leur intérieur en `fonte_brute` (matière sans atlas, comme `resine_brute`) ; places d'occlusion dans
    `PLACES`, groupes dans `GROUPES_SITE`, étiquette `'fonte'` de l'écorché en coupe (`09_coupe.js`). Voir `docs/INTERIEURS.md` (§ 6) pour les
    cotes, les sources et ce qui est déduit ;
  - `capot_sr3ia(g, p)` et `socle_bras1_sr3ia(g, p)` prennent leurs cotes en paramètre (étape 7 ter) : `CAPOT_SR3IA` et `SOCLE_SR3IA` (SCARA, par défaut), `capot_3r()` et `socle_3r()`
    (Plan 3R : le SR-3iA × 0,75, sans rehausse, bras déformés par `pl()`). Le 3R a donc les mêmes huit groupes que le SCARA (`GROUPES_SITE['r3']`), sans raccords d'air et avec ses vis de plaque
    M3 × 10 dans la plaque ; `PLACES['r3']` donne l'origine du capot (x 170). Le SCARA est identique à l'octet près (empreinte des groupes avant et après) ;
  - `fenetre_traversante` et `subdiviser` (site seul, SR-3iA) : la plaque arrière du SCARA est percée de part en part d'une fenêtre à la taille du corps du boîtier à piles (`PLAQUE_PILES`,
    `piles=None` au 3R, qui n'en a pas), chant habillé, puis sa face arrière recoupée en arêtes d'au plus 10 mm pour que l'occlusion par sommet suive les raccords ; le couvercle noir de la CAO (`noir_mat`)
    quitte la plaque, le capuchon de l'organe `piles4c` (`organes_atelier.json` : site seul, niveau « atelier », `retires` = l'intérieur, `atlas_site` 1024) prend sa place. Le groupe `detail` du boîtier
    (corps ouvert, piles, tige, bornier) est lu avec le niveau « interieur » ; `organ(…, { detail: true })` le monte aussi hors inspecteur (`src/app/09_scene.js`) ;
  - `sans_tetes_semelle` (site seul) retire de la CAO les quatre têtes de vis de la semelle du SCARA et du 3R avant l'occlusion : sinon la cuisson grave leurs disques sombres dans l'atlas ;
  - `sr3ia_scara` (deux livraisons) remplace le bas de la tige de la CAO et l'allonge (`TIGE_*`).
- Matière sans atlas : `"sans_atlas": True` dans le dictionnaire d'une matière. `cuisson.a_cuire` la saute ; elle garde l'occlusion par
  sommet. `ecrire()` ne garde pas la clé.
- Atelier : `09_scene.js` (`buildScara`) pose le capot s'il est là (`glbGroupe('scara', 'capot2')`). L'inspecteur lit les fiches de ces
  groupes par matière (`INSP_GRP`), et la vue éclatée déplace tout objet qui porte `userData.ex = [direction, distance, temps]`.
- Coût : GLB autonome 23,93 → 24,11 Mo (tige, butées et vis seulement) ; modèles du site 95,17 → 95,66 Mo (capot : 11 094 triangles,
  ce qu'il emporte : 2 048, reste du segment 2 : 6 586).
- Coût de `socle_bras1_sr3ia` : GLB autonome inchangé (24 111 512 octets), `atelier_autonome.html` 49,3 Mo ; modèles du site 95,67 → 96,53 Mo
  (`robots/scara.glb` 1,84 → 2,71 Mo ; plus gros fichier : `organes/vis2020.glb`, 9,84 Mo). Triangles : socle 1 012, coffret 1 068, plaque
  arrière 2 908, bras 1 13 256, capot de l'axe 1 800, couvercle J2 768 (reste : segment 0 : 6 592, segment 1 : 3 408).
- Coût du carénage du 3R : GLB autonome inchangé (24 111 512 octets) ; modèles du site 97,90 → 98,89 Mo (`robots/r3.glb` 1,44 → 2,54 Mo), niveau « atelier » + décor
  44,42 → 45,42 Mo. Tests : `test_coques_de_fonderie_du_r3` (`test_atelier_glb.py`), `test_scene_r3.py` (actionneurs dans leur carter, vis sur leurs faces).
- `embase_lrmate` (site seul, étape 7, 2026-12-10) refait de même l'embase du LR Mate (`r6`, segment 0) : groupes `embase` (coque de 3,2 mm, fond fermé à z = 15,48),
  `couv_piles` (couvercle du boîtier de piles, face +y), `panneau_conn` (panneau de connecteurs, arrière, avec le connecteur et les raccords d'air de la CAO) ; `seg0` ne garde
  que la semelle. Les empreintes du couvercle et du panneau sont relevées sur la CAO (`contour_plan`), les parois des rainures retirées (`faces_dans_forme`) et chaque pièce
  reprise en prisme (`extruder_axe`) ; `fermer` accepte plusieurs contours disjoints. Voir `docs/INTERIEURS.md` (§ 6) pour les cotes, les sources et ce qui est déduit.
  Coût : GLB autonome inchangé (24 111 512 octets) ; modèles du site 96,53 → 96,83 Mo (`robots/r6.glb` 2,48 → 2,78 Mo ; plus gros fichier : `organes/vis2020.glb`, 9,84 Mo) ;
  niveau « atelier » + décor 43,04 → 43,35 Mo (plafond de départ : 45 Mo). Triangles : embase 8 916, couvercle 76, panneau 4 740, semelle 6 646.
- `carter_j3_lrmate` et `avant_bras_lrmate` (site seul, étape 7, 2026-12-10) creusent de même le carter de l'axe 3 (groupes `carter_j3`, `couvercle_j3` ; `seg3` ne garde que le joint torique)
  et l'avant-bras (groupe `avant_bras` ; `seg4` ne garde que le bouchon d'acier) du LR Mate. Autre construction que l'embase : on coupe le **volume plein** au plan de joint (carter J3 : plan
  incliné de 10°, mesuré sur les quatre lamages de la CAO), on referme chaque moitié par un plat, puis `coque` la creuse avec ce plat pour fond ; `coque(..., cone=, dedans=)` borne le
  déplacement de la peau intérieure et la garde dans le volume (les CAO fines la faisaient sortir en pointes), `fermer` recoud les sommets alignés qu'earcut écarte (`_recoudre`). Les
  ouvertures sont les enveloppes convexes des pièces qui traversent la paroi (maillages en posture zéro) plus 1,5 mm de jeu. Voir `docs/INTERIEURS.md` pour les cotes et ce qui est déduit.
  Coût : GLB autonome inchangé (24 111 512 octets) ; modèles du site 96,83 → 97,90 Mo (`robots/r6.glb` 2,78 → 3,86 Mo ; plus gros fichier : `organes/vis2020.glb`, 9,84 Mo) ;
  niveau « atelier » + décor 43,35 → 44,42 Mo (plafond de départ : 50 Mo). Triangles : carter J3 10 848, couvercle 10 440, joint torique 920, avant-bras 43 980 (CAO d'origine : 9 524
  et 22 718). La CAO de l'avant-bras est coupée à x = −41,95 (défaut local de la CAO au bout arrière). Tourelle et bras 1 : voir la puce suivante.
- `tourelle_lrmate` et `bras1_lrmate` (site seul, étape 7, 2026-12-10) creusent la tourelle (groupe `tourelle` ; `seg1` ne garde que les vis) et le bras 1 (groupe `bras1` ; `seg2` ne garde que les
  vis). La CAO de la tourelle n'étant pas étanche (487 arêtes libres, 17 triangles à l'envers), `carters.orienter` puis `carters.reparer_trous` la ferment avant `coque` (fond ouvert sur le
  plan de joint z = 170) ; celle du bras 1 est étanche : une seule coque fermée, percée de quatre passages. Les décalques « FANUC » (bras 1) et « danger » (tourelle) visent la peau extérieure de
  leur groupe. Coût : GLB autonome inchangé (24 111 512 octets) ; modèles du site 98,89 → 99,66 Mo (`robots/r6.glb` 3,86 → 4,62 Mo) ; niveau « atelier » + décor 45,42 → 46,15 Mo. Triangles :
  tourelle 11 916 (CAO : 5 507), bras 1 45 864 (22 290). Le servomoteur β0.3iS avec frein (`servo40f`) est refait avec des amorces de câble de 8 mm (`L_cab`, fiche
  `servomoteur_fanuc_b03is_frein.json`) ; les câbles de l'écorché restent dans les coques (`test_scene_lrmate.py`). Voir `docs/INTERIEURS.md`.

## Peaux des carters : normales refaites et triangles courbes (2026-12-22)

En 4K, les carters jaunes montraient leur maillage : bandes dans les reflets des cylindres, grandes faces planes ombrées en éventail, silhouettes en pans, reflets en escalier (normales
sur 8 bits, soit 0,45° par pas). Quatre corrections, toutes dans la chaîne :

- **Normales** (`carters.normales_ponderees`, appelée par `normales_carters` de `faire_atelier_glb.py`). La CAO donne le même poids à toutes les faces d'un sommet. Ici chaque face pèse
  sin α / (|a| |b|), a et b étant les côtés du coin (N. Max, « Weights for Computing Vertex Normals from Facet Normals », Journal of Graphics Tools 4(2), 1999) ; au bord d'une vraie face
  plane, la normale est celle de la face (`_plans`) ; ailleurs, la normale de la CAO reste si elle s'accorde mieux avec les voisines (bord d'un lamage, d'un plan de joint) ; enfin les arêtes
  lisses sont accordées de proche en proche (`_accorder`) : sur une surface, une arête est la corde d'un arc, donc (na + nb) · e = 0. Les coins que la CAO sépare de moins de 22° sont lissés.
- **Triangles courbes** (`carters.fleches`, `decCourber` de `09_decodage.js`). Milieu d'une arête pris sur le triangle courbe de Vlachos, Peters, Boyd et Mitchell (« Curved PN Triangles », I3D
  2001), sur une cubique d'Hermite si l'arête est vive : les deux côtés reçoivent la même flèche, le maillage reste jointif. Flèche nulle au-delà de 0,5 mm (la CAO est découpée plus fin)
  et sous 2,3° de tour ; sur une arête lisse, nulle aussi au-delà du quart de la hauteur de ses triangles (longues bandes fines d'un congé). L'affinage se fait à la lecture, sur une machine forte seulement (`extras.courbe` donne l'écart toléré par matière : 0,04 mm, 0,12 pour les intérieurs bruts) : rien de plus
  à télécharger, rien de plus à dessiner sur un PC faible.
- **Codage** : normales repliées sur deux fois 11 bits au lieu de trois octets (`glbio.py`, voir `docs/ARCHITECTURE.md`).
- **Contrôles** : `test_carters.py` (classe `Normales` : cylindre à bandes inégales, face plane au bord d'un congé, marches, flèches), `test_glbio.py` (aller et retour, mêmes octets dans la page).

- **Marches parasites** (`carters.effacer_marches`, tourelle du LR Mate seule) : les surfaces de cette CAO ne se rejoignent pas tout à fait ; les bandes de 0,1 à 0,7 mm qui les relient (ou
  que `reparer_trous` ajoute) dessinaient des traits noirs. Leurs coins prennent la normale de la surface qui les entoure, si elle est la même des deux côtés. Les fentes plus larges (jusqu'à 1,3 mm) sont fermées par la surface d'aire minimale tendue
  sur leur contour (Barequet et Sharir, 1995) et non plus par un éventail depuis leur barycentre, qui les creusait.
- **Éclats de couture** (`carters.sans_eclats`, tourelle du LR Mate seule, appelée par `lrmate()`) : les surfaces de cette CAO sont cousues par des triangles de quelques centièmes de haut (961 sur 5 740 à moins
  de 0,2 mm). En photo, leurs arêtes courbées à l'affichage s'ouvraient en lentilles noires. La diagonale d'un éclat à plat avec son voisin est retournée, les arêtes de moins de 0,35 mm sont réduites à un point : il en reste
  31, le volume change de 0,005 %, la peau reste fermée.

Limites : la forme de ces marches reste (0,5 mm au plus), seule leur ombre disparaît ; une ligne fine se devine encore en très gros plan. Les seuils (22°, 0,35 et 0,5 mm, 10°) sont réglés sur
les trois FANUC, pas tirés d'un article.

Régénérer : `faire_atelier_glb.py --qualite site --seuls r6,scara,r3`, puis `faire_atelier_glb.py` (autonome).

## Pièces coulées (2026-12-23) : `fonderie.py`

La CAO publique du LR Mate a des arêtes coupées au rasoir, des lamages en polygones et des surfaces mal cousues. Une carte de normales ne corrige pas une forme : la peau extérieure de
chaque carter est refaite comme une pièce de fonderie, avant la coque creuse, l'occlusion et l'atlas.

- **`fonderie.couler`** (étape Blender : `fonderie_blender.py`) part d'un volume plein et **fermé**. Il devient un champ de distance signé (OpenVDB, pas de 0,35 mm) ; une ouverture arrondit les
  arêtes saillantes, une fermeture les angles rentrants ; la peau est retriangulée, allégée, et chaque sommet revient sur la surface. Congés obtenus, mesurés sur une équerre : **1,0 et 1,5 mm** (DÉDUITS :
  FANUC ne publie pas les siens). La normale d'un sommet est celle de la CAO lissée là où la pièce la suit, celle du champ dans un congé : les facettes d'origine ne se voient plus dans les reflets.
- **Réparer puis usiner** : `plus` (solides ajoutés), `bouchages` (creux en dents de scie comblés), `lissages` (plis locaux), puis `moins` (solides retirés : un lamage repercé au rond), puis les congés.
- **Refus** (`fonderie.Refus`) : peau reçue trouée, volume changé de plus de 1,5 %, boîte déplacée de plus de 0,3 mm, arête libre à la sortie. La chaîne l'annonce et garde l'ancienne peau de la pièce.
- **Joints au trait, après la coulée** : un champ au pas de 0,35 mm ne dessine pas une fente de 0,6 mm. `rainure` (plan de joint d'un couvercle), `rainure_plane` (plaque affleurante), `trou`,
  `couper_net` : lèvres nettes, peau toujours fermée.
- Cache : `glb_realiste/_fonderie/<pièce>_<empreinte>.npz`. Tests : `test_fonderie.py`.

**LR Mate** (`fonderie_lrmate.py`) : embase et semelle, tourelle, bras 1, carter J3, avant-bras, poignet, couvercle des piles. Les couvercles rapportés que la CAO fond dans les carters ont retrouvé leur ligne de
joint, lue dans [FANUC-LR] (B-83494EN/06) fig. 3.1 (a) et 7.3.2 : flanc −y de la tourelle, joues du bras 1, flancs de l'avant-bras. Le lettrage en relief est arasé avant la coulée et reposé net. La peau **intérieure** des
coques du site vient toujours de la CAO : organes, vis et audits n'ont pas bougé. Étiquette de transport du § 4 : `fonderie_etiquettes.py`, en géométrie.

**SR-3iA et Plan 3R** (`fonderie_sr3ia.py`) : semelle, fût et bossage d'une seule fonte, coffret et sa plaque séparés par une rainure de joint, capot, bras 1, corps du bras 2, couvercle de l'axe 2. Le capot
rehaussé du site est refait depuis le contour et le profil relevés sur la CAO (congé de 14 mm) : la rehausse écrasait l'ancien congé en un pli près de la vis. Congés du 3R × 0,75. Trois étiquettes du manuel
B-84024EN/08, § 5, et le bouchon de la prise d'outil (site seul). La marque moulée du capuchon des piles, « FANUC » en relief de 0,3 mm
(fig. 7.3.1 (a), p. 75), est dans la fiche de l'organe `piles4c` : contour relevé sur la figure, voir `docs/INTERIEURS.md`, « SR-3iA : boîtier à piles et plaque arrière ».

**Fichier autonome** : mêmes pièces, moins de triangles (`TRIANGLES`). **PC faible** : rien de plus à demander ; il reçoit la même peau (les peaux coulées ne sont plus recoupées à la lecture, même sur une machine
forte : `extras.courbe` à 9 mm, le recoupage les bombait au bord des congés), et l'atlas de 4096 px du site
est réduit à la lecture comme avant.

Pour un autre robot : écrire son `fonderie_<robot>.py` sur le modèle de celui-ci, et passer les peaux coulées aux fonctions de coque (`_peau_coulee` de `faire_atelier_glb.py`).

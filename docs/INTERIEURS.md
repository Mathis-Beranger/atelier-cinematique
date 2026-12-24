# Écorché réaliste : analyse, modèles et sources

> Tous les chemins cités ici partent de la racine du dépôt.

État au 2026-12-06. Complète `MODELES_3D.md` (modèles extérieurs). Tout se voit dans `annexes/galerie.html`, onglet « interieurs ».

## 1. Ce que fait l’écorché aujourd’hui dans `atelier_autonome.html`

Bouton `ecbtn` : les matériaux d’habillage (`SOFT` : shell, dark, accent…) passent à 30 % d’opacité et, dans chaque carter d’axe (`motorCap`, 18 en tout), trois primitives apparaissent (`K.motor`, l. 5441) :
un disque à 56 crans (le « réducteur », il tourne avec l’axe), un cylindre (le « moteur ») et deux pales croisées (le « rotor », 8 fois plus vite).
C’est juste comme principe (moteur rapide → réducteur → axe lent), mais ce n’est pas la vraie construction : il manque le stator bobiné, les aimants, le frein, le codeur, les roulements et la vraie géométrie des réducteurs.

## 2. Comment sont faits les vrais robots (ce que l’écorché devrait montrer)

| Robot de l’atelier | Construction réelle | Modèle prêt ici |
|---|---|---|
| **6 axes, axes 1 à 3** (forts couples) | Servomoteur AC à aimants, frein à manque de courant, codeur absolu multitour sur pile, puis **réducteur RV** (cycloïdal à deux étages : pignon → 3 roues sur 3 vilebrequins → 2 disques cycloïdaux décalés de 180° dans une couronne à broches ; une broche de plus que de lobes ; roulement principal intégré). Les gros robots ont un **équilibreur** (hydropneumatique chez KUKA, entre colonne et bras) sur l’axe 2. | `servomoteur_ac` + `reducteur_rv` (faits ici) ; vrai CAO : `actionneur_cycloidal_geez0x1` |
| **Petit 6 axes** (LR Mate 200iD, celui de l’atelier) | *Ajout du 2026-12-07 (`PHYSIQUE.md`, § 4.1).* Pas de RV : le manuel prescrit la même graisse « Harmonic grease 4B No.2 » pour les réducteurs des **six** axes, ce sont six réducteurs harmoniques. Les moteurs des axes 5 et 6 sont **dans** l’avant-bras, après l’axe 4. La ligne du dessus vaut pour les robots moyens et gros (10 kg de charge et plus). | `servomoteur_ac` + `harmonic_drive` sur les six axes (l’écorché du 6 axes est déjà fait ainsi) |
| **6 axes, axes 4 à 6** (poignet) | Moteurs logés à l’arrière de l’avant-bras (déjà le cas pour l’axe 4 dans l’atelier) ; le mouvement va au poignet par **arbres creux concentriques et pignons coniques**, avec de petits réducteurs (souvent Harmonic Drive, rapport de l’ordre de 100) ; les trois axes se coupent au centre W. Tout est creux pour passer les câbles. | `harmonic_drive` (fait ici), `bras_alto_harmonic_drive` (vrais CSF-8 et CSF-11) ; **à faire** : renvoi conique et arbres concentriques |
| **SCARA, axes 1 et 2** | Moteur dans le socle (axe 1) et dans le bras 1 (axe 2), réducteur à chaque axe. | `articulation_cobot` ou `servomoteur_ac` + `harmonic_drive` |
| **SCARA, axes 3 et 4** | **Vis à billes cannelée** : une seule tige avec une gorge hélicoïdale et des cannelures ; l’écrou de vis la fait monter et descendre, l’écrou de cannelure la fait tourner ; deux moteurs côte à côte dans le bras 2, chacun avec sa **courroie crantée**. Pour tourner sans monter, il faut tourner les deux écrous ensemble. | `scara_vis_a_billes_cannelee` (fait ici) |
| **Delta** | Trois moteurs et réducteurs dans le carter fixe en haut ; bras d’épaule légers ; avant-bras en **parallélogramme de tiges carbone** sur **rotules** (chapes à bague blanche tenues sur les billes par deux ressorts sous soufflet : vérifié sur les figures du manuel d’ABB, p. 108 à 117) ; souvent un 4e axe : **arbre télescopique cannelé à deux cardans** depuis le carter jusqu’à la plateforme. | `delta_rotules_et_axe4` (fait ici) ; réducteur : `actionneur_planetaire_opentorque` |
| **Plan 2R / 3R** (bras pédagogiques) | Pas d’équivalent industriel exact ; un vrai bras de ce genre utilise une **articulation intégrée** de cobot : moteur couple sans carcasse sur arbre creux, frein, codeur moteur, Harmonic Drive, roulement à rouleaux croisés, codeur de sortie (double codeur), électronique dans le bras. | `articulation_cobot` (fait ici) |
| Cobots (UR, CRX…) | Même articulation intégrée à chaque axe : moteurs logés directement dans les articulations, réducteur Harmonic Drive, double codeur, frein de sécurité. | `articulation_cobot` |

## 3. Modèles d’intérieur disponibles (`glb/interieurs/`)

**Faits ici** (`proceduraux/`, générés par `outils/modeles/interieurs_proceduraux.py`, cotes et rapports réalistes, 0,3 à 0,8 Mo chacun). Chacun existe en `_entier` et en `_ecorche` (carters et stator ouverts d’un quart, face à la vue par défaut ; les pièces mobiles restent entières), avec un `.json` qui nomme les groupes à animer et donne le rapport :

| Fichier | Contenu | Groupes animables |
|---|---|---|
| `servomoteur_ac` | corps carré peint (redessiné le 2026-12-07 : avant, carter rond à ailettes), bride carrée alu à 4 trous, capot codeur, connecteurs coudés, plaque signalétique, stator feuilleté à 12 encoches, bobinage et têtes de bobines en cuivre, rotor à 8 aimants N/S, 2 roulements à billes, frein (électroaimant, bobine, armature, ressorts, disque de friction), codeur (disque de verre à pistes, tête, carte, pile multitour), bornier | `servo_rotor` |
| `reducteur_harmonique_csf20` (**Blender**, 2026-12-09 ; c'est lui qu'embarque l'atelier) | unité Harmonic Drive CSF-20-30-2UH aux cotes du catalogue (tableau 129-1 : φ93, B 45,5, C 38, φ72, φ56, 8 × M6 sur φ32…) : couronne de 62 dents taillée dans le carter à collerette, flexspline de 60 dents (jupe de 0,5 mm, fond de 0,6 mm épaissi au pied, moyeu φ32 percé de 8 × φ5,5), bride de sortie, roulement à rouleaux croisés (42 rouleaux φ3,6), joint à lèvre, deux joints toriques, générateur d'onde de la fig. 040-3 (moyeu à clavette, circlip, rondelle de frottement, came, roulement souple de 24 billes et son peigne, croisillon d'Oldham), 8 vis M5 et 12 vis M3 ISO 4762 brunies ; dentures au profil « S », graisse SK-1A au fond des creux et entre les billes (2026-12-09). Pièces en mm, axe z ; la flexspline et le générateur sont pré-ovalisés (grand axe sur x, 0,8 mm), la jupe en cône ; flexspline, bague extérieure du roulement souple (`roulement_souple_bague_ext`) et peigne en anneaux inextensibles, bague intérieure (`roulement_souple_bague_int`) et came simplement ovales, billes rondes centrées sur l'ellipse (2026-12-09). Aperçus Cycles : `captures/2026-12-09_hd_blender/` | `hd_generateur_onde`, `hd_flexspline`, `hd_couronne` (fixe) |
| `harmonic_drive` | couronne 62 dents intérieures, flexspline 60 dents en ellipse (jupe mince, diaphragme, moyeu), générateur d’onde (came elliptique, roulement souple à billes) ; rapport 30 | `hd_generateur_onde` (entrée), `hd_flexspline` (sortie) |
| `reducteur_rv` | boîtier et 40 broches, 2 disques cycloïdaux à 39 lobes (profil exact calculé), 3 vilebrequins (cames ±e, aiguilles, roues de 30 dents), pignon soleil 34 dents, porte-satellites (2 plateaux, 3 colonnes), 2 roulements principaux ; rapport 1 + 30/34 × 40 ≈ 36,3 | `rv_entree`, `rv_vilebrequin_1..3`, `rv_disque_1..2`, `rv_sortie` |
| `scara_vis_a_billes_cannelee` | tige avec gorge hélicoïdale et 3 cannelures, écrou de vis (billes), écrou de cannelure, 2 roulements, 2 poulies 40 dents, 2 moteurs à poulie 16 dents, 2 courroies crantées | `scara_j3j4_tige`, `_ecrou_vis`, `_ecrou_cannelure` |
| `delta_rotules_et_axe4` | paire de tiges carbone, coupelles sur billes, barre du coude, ressorts de rappel ; arbre télescopique (tube, barre cannelée) entre deux cardans | `delta_cardan_1..2` |
| `articulation_cobot` | carter, moteur couple sans carcasse (18 encoches, 10 aimants), arbre creux, tube central de passage des câbles, frein, codeur moteur, carte variateur, Harmonic Drive 82/80 dents, bride de sortie, codeur de sortie, roulement à rouleaux croisés | `cobot_rotor`, `cobot_hd_*`, `cobot_sortie` |

**Deux finesses** (2026-12-09) : le fichier autonome et le site (`docs/MODELES_3D.md`, « Deux livraisons ») partent des mêmes
scripts. `faire_organes_blender.py hd` écrit la finesse 1 dans `proceduraux/` (96 segments sur la collerette φ93 : écart de corde
≈ 0,02 mm ; 7 points par demi-flanc de dent) ; `faire_organes_blender.py hd --site` écrit la finesse 2 dans `proceduraux_site/`
(≈ 0,006 mm, 14 points par demi-flanc, billes et rouleaux deux fois plus fins), que `realiser_glb.py` (`hd_site`) et
`faire_atelier_glb.py --qualite site` préfèrent. Dans `reducteur_harmonique.py`, chaque nombre de segments passe par `n_()` : à la
finesse 1, le GLB sort à l'octet près comme avant. Les organes de `interieurs_proceduraux.py` (servomoteur, RV, vis) n'ont qu'une
finesse : le site les reprend tels quels, avec des cartes cuites deux fois plus fines.

**Détails ajoutés le 2026-12-07 (soir)**, d’après `PHYSIQUE.md` § 6.3 (cotes dans le repère de chaque organe, en mm ; les pièces de détail ne sont chargées que par l’inspecteur, l’écorché de l’atelier garde les groupes `fixe` et `tourne`) :

| Organe | Ce qui a changé | Pièces nouvelles (nom de base → fiche) |
|---|---|---|
| `servomoteur_ac`, stator | 12 encoches **semi-fermées** (isthme de 1,8 mm), bobinage **concentré** : deux côtés de bobine par encoche, 12 têtes de bobines courtes par côté (une par dent) au lieu d’un anneau de cuivre | `tete_bobines` |
| `servomoteur_ac`, frein | culasse en acier à deux pôles avec 6 puits de ressort, bobine annulaire, armature à 3 encoches guidée par 3 colonnettes, **moyeu cannelé** (18 cannelures) sur l’arbre, disque porte-garnitures et ses **deux garnitures**, 6 ressorts | `frein_colonnette`, `frein_moyeu`, `frein_garniture` |
| `servomoteur_ac`, codeur | moyeu, disque de verre, piste incrémentale de 120 traits et 4 pistes en code Gray, **DEL et lentille** d’un côté du disque, **réticule à 5 fentes** et photodiodes de l’autre, tête de lecture en étrier | `codeur_moyeu`, `codeur_del`, `codeur_reticule`, `codeur_photodiodes` |
| `harmonic_drive` | **cage** en polyamide du roulement souple (peigne à 22 alvéoles), bague intérieure mince, came elliptique alésée à deux rainures, **accouplement d’Oldham** (croisillon) entre le moyeu d’entrée à deux tenons et la came | `roulement_souple_cage` → `hd_cage`, `oldham` → `hd_oldham` |
| `scara_vis_a_billes_cannelee` | écrou de vis : 2 **joints racleurs** et le **tube de recirculation** des billes ; écrou de cannelure : 2 joints et 3 rangées de 9 billes. Tige, pas et poulies inchangés | `ecrou_vis_joint`, `ecrou_cannelure_joint` → `joint_racleur` ; `ecrou_vis_recirculation` → `vis_recirculation` ; `ecrou_cannelure_billes` → `cannelure_billes` |

Les fiches sont dans `src/inspecteur/fiches.js`, le rattachement des pièces aux fiches et leur place dans la vue éclatée en fin de `src/inspecteur/meca.js` (`Object.assign(INSP_PIECE…)`, `Object.assign(INSP_EXP.servo…)`).
L’occlusion ambiante des organes est calculée organe monté : leurs pièces internes sortaient presque noires dans l’inspecteur. `faire_atelier_glb.py` la remonte maintenant par un plancher (`AO_ORGANE = 0.8` : ao ← 0,8 + 0,2 × ao) pour les organes seulement.

**Vrais CAO libres** (convertis du STEP avec `outils/modeles/step2glb.py`, une pièce = un nœud nommé ; versions lourdes d’origine dans `complet/`) :

| Fichier | Ce qu’on y voit | Licence |
|---|---|---|
| `bras_alto_harmonic_drive` (179 k triangles ; complet 905 k) | bras 6 axes complet avec 3 Harmonic Drive CSF-8 et 2 CSF-11, moteurs, visserie | MIT, [ALTO](https://github.com/liaochikon/ALTO-3D-Printed-6-Axis-Robotic-Arm) |
| `actionneur_cycloidal_geez0x1` (239 k ; complet 1,25 M) | actionneur moteur + réducteur cycloïdal : bobinage cuivre, 36 roulements à billes, capteur magnétique AS5048A, ventilateurs | MIT, [geez0x1/2022-cycloidal-drive](https://github.com/geez0x1/2022-cycloidal-drive) |
| `actionneur_planetaire_opentorque` (89 k) | soleil, 3 satellites, porte-satellites, roulement à rouleaux croisés, aimant de codeur | CC-BY-SA-4.0, [OpenTorque](https://github.com/G-Levine/OpenTorque-Actuator) |
| `harmonic_drive_hd17_robrotics` (46 k) | les 8 pièces d’un Harmonic Drive (flexspline, couronnes, générateur d’onde, cage) ; **non assemblées** (chacune à sa propre origine) : jeu de pièces de référence | CC-BY-SA-4.0, [robrotics/hd20](https://github.com/robrotics/hd20) |

**Sur Sketchfab, avec un jeton d’API** (ajoutés à `outils/telechargement/telecharger_sketchfab.py`, dossier `interieurs`) : réducteur cycloïdal, réducteur planétaire 12:1, servomoteur Allen-Bradley MPL (extérieur seulement), moteur sans balais, vis à billes à recirculation, deux cardans dont un animé. Sketchfab a très peu de vrais écorchés de robots libres.

Écartés : Dummy-Robot (CAO complète avec Harmonic Drive, mais **aucune licence** : pas de redistribution) ; SCARA de jjrobots (téléchargement désactivé) ; Thor (CC-BY-SA, mais pièces STEP non assemblées, à reprendre plus tard si besoin) ; reBot DevArm (CERN-OHL-W, assemblage de 35 Mo dont les moteurs sont des boîtes fermées).

## 4. Ce qui manque encore (à modéliser ensuite)

1. **Renvoi d’angle du poignet 6 axes** : arbres creux concentriques et pignons coniques des axes 5 et 6. *Fait en partie le 2026-12-07 (inspecteur seulement)* : moteur de l’axe 6, courroie, arbre et renvoi conique, en schéma type.
2. **Équilibreur de l’axe 2** (vérin à ressort ou hydropneumatique) : seulement pour un gros 6 axes ; inutile à la taille du 6 axes de l’atelier.
3. **Outils** : pince à deux doigts (vérin et crémaillère, ou moteur et vis), ventouse avec éjecteur à effet Venturi, visseuse (moteur, embrayage, embout), torche de soudage (tube contact, buse gaz, gaine du fil), buse de colle (piston, clapet).
4. **Harnais de câbles** qui traverse les arbres creux. *Fait le 2026-12-07 dans l’inspecteur du LR Mate* : faisceau, tuyaux d’air, panneau arrière, boîte à piles.
5. **Delta** (`PHYSIQUE.md` § 4.3). *Fait le 2026-12-07 dans `buildDelta` (`src/app/09_scene.js`)* : capot peint au-dessus du bâti (plan de joint, trappe de visite vissée, anneaux de levage), trois presse-étoupes pour les câbles des moteurs et un pour le câble de la baie, **carte de mesure** des codeurs avec sa pile sous le capot (visible dans l’écorché et l’inspecteur), colliers d’accroche des ressorts sur les tiges (remplacés le 2026-12-21 par les ergots des chapes). *Ajout du 2026-12-08* : kit de vide montré avec la ventouse des ateliers (bloc éjecteur sous le bâti : corps, silencieux, deux électrovannes, vacuostat ; tuyau de vide jusqu’au moyeu de la plateforme, qui suit le mouvement). Reste à faire : arbre télescopique à cardans de l’axe 4 (le Delta de l’atelier n’a que 3 axes : il ne servirait qu’à l’inspecteur).
6. **Toujours absents** : capteur de couple à rayons sur `articulation_cobot` (l’organe n’est pas embarqué dans l’atelier), tige creuse du SCARA (la tige du modèle n’est jamais affichée : celle de l’atelier la remplace). Le roulement à rouleaux croisés en sortie de l’harmonique, lui, est fait (`rouleaux_croises_*`, 2026-12-07).
7. **Écorché du 6 axes dans l’atelier.** *Fait le 2026-12-08 (`ecorche6R`, `src/app/09_scene.js`)* : l’écorché de l’atelier montre maintenant ce que l’inspecteur montrait seul : panneau de raccordement, boîte à 4 piles C, butée de l’axe 1, faisceau (puissance, codeurs) et deux tuyaux d’air du socle à l’avant-bras, moteur de l’axe 6 dans l’avant-bras à côté de celui de l’axe 5, courroie crantée, arbre et renvoi conique jusqu’à la bride (schéma type). Mêmes pièces, mêmes cotes et mêmes fiches que `inspExtras6R` (`src/inspecteur/extras.js`) ; groupes `ecorcheSeul`, matières opaques `gaine`, `gaineG`, `tuyau`, `pile`, `laiton` ajoutées à `T.M`. Le faisceau suit le robot : il change de segment **sur l’axe** des articulations 2, 3 et 4, dans un serre-câble à rotule (les deux tronçons restent bout à bout à tout angle), et autour de l’axe 1, occupé par son actionneur, une gaine souple monte **en hélice** du socle à l’épaule et s’enroule quand l’axe tourne (géométrie recalculée par `set(q)` quand q1 change). L’inspecteur utilise le même tracé (`faisceau6R`) et étire un tronçon de gaine à chaque passage d’axe en vue éclatée.

## 5. Branchement dans l’atelier (proposé, pas fait)

*Mise à jour 2026-12-07* : les organes sont branchés (écorché, le 2026-12-06) et l’inspecteur « Ouvrir le robot » montre chacune de leurs pièces avec sa fiche : voir `README.md`, section « Ouvrir le robot ».

- Charger les GLB (GLTFLoader r128) ; dans `K.motor`, remplacer les trois primitives par l’organe du type d’axe : `articulation_cobot` (2R, 3R), `servomoteur_ac` + `harmonic_drive` (SCARA 1 et 2, 6 axes 4 à 6), `servomoteur_ac` + `reducteur_rv` (6 axes 1 à 3), `scara_vis_a_billes_cannelee` (SCARA 3 et 4), `servomoteur_ac` + `actionneur_planetaire_opentorque` (Delta). Mise à l’échelle : `rg`, `lg`, `rm`, `lm` de `motorCap` donnent rayon et longueur.
- Animation à partir des `.json` : rotor = q × rapport ; Harmonic Drive : générateur à q × 30, flexspline à q ; RV : entrée à q × 36,3, vilebrequins à q × 36,3 × 34/30 (sens inverse), translation des disques sur un cercle de rayon e ; SCARA : écrou de vis et de cannelure selon q3 et q4 ; les écorchés `_ecorche` remplacent la transparence à 30 % pour les carters.
- Poids : environ 4 Mo pour les six organes faits ici, ou 2,5 Mo si on n’embarque que les versions écorchées.

## 5 bis. Écorché vivant de l’atelier : rapports affichés (2026-12-08)

En écorché, rotors, réducteurs, courroies, vis et renvoi conique suivent la posture affichée (`ecorcheAnime`, `ecoOrgane`,
`courroieVive`, `src/app/09_scene.js`). Hors écorché, rien n’est calculé.

**Les rapports affichés ne sont pas les vrais.** Un Harmonic Drive de robot réduit d’environ 100 (CSF : 30 à 160), un RV-E
d’environ 120 (RV-20E : 57 à 161), voir `docs/PHYSIQUE.md` (§ 1.3 et tableaux de catalogue). À 400 °/s, un rotor au rapport
100 ferait 1,85 tour par image à 60 images/s : à l’écran il semblerait reculer ou s’arrêter. Le rapport affiché est donc
plafonné pour qu’à la vitesse maximale de `DYN` et à **30 images/s**, rien ne tourne de plus d’un quart de tour par image :
`k = min(8, ⌊2700 / vmax⌋)`.

| Axe | Rapport affiché (moteur / articulation) |
|---|---|
| 2R, 3R ; SCARA axe 1 ; 6 axes 1 à 5 | 8 |
| SCARA axe 2 (450 °/s) | 6 |
| Delta, bloc ABB (500 °/s) | **rapports vrais** : moteur 28,56, arbre intermédiaire 5,08 en sens inverse (exception, voir plus bas) |
| 6 axes, axe 6 | moteur k ≤ 8 (borné par la vitesse affichée), générateur d’onde k × 35/16 × 28/13 ≈ 4,7 k (courroie 16/35, couple conique 28/13) |
| SCARA, vis à billes (800 mm/s) | 0,6 ° par mm au lieu de 18 (pas de 20 mm, THK BNS 2020) ; cannelure 1:1 ; poulies 2,5 |

Entre pièces en prise, les rapports des dents sont exacts :

- Harmonic Drive : générateur d’onde en sens inverse de la sortie ; la flexspline (sortie) tourne comme l’articulation, sa
  denture se déforme avec l’ellipse. Depuis le 2026-12-09 : anneau à fibre neutre inextensible (la matière glisse le long de
  l’ellipse, les dents s’inclinent), et la bague extérieure du roulement souple, frettée dans la flexspline, prend l’ellipse
  sans tourner avec la came ; l’inspecteur fait aussi rouler billes et peigne à la vitesse de cage (0,43 × la came). Lois et
  sources : `docs/PHYSIQUE.md` § 3.4, « Cinématique interne ». Le rapport affiché étant plafonné, les dents ne sont pas en
  phase avec la couronne dans l’écorché ; elles le sont dans l’inspecteur (rapport 30).
- Bloc ABB (Delta, depuis le 2026-12-11) : deux étages d’engrenages droits, trois arbres qui engrènent. Seuls les rapports des dents
  les gardent en prise : le rapport n’est donc **pas plafonné** (moteur = 90/16 × 66/13 = 28,56 fois la sortie, même sens ; arbre
  intermédiaire = 66/13 fois la sortie, sens inverse). À la vitesse maximale (500 °/s), le moteur fait 476° par image à 30 images/s
  et l’arbre intermédiaire 85° : le rotor et le disque de frein, de révolution, ne le montrent pas ; le pignon de 16 dents scintille,
  comme toute denture fine (voir « Limites »). La sortie tourne comme le bras. Test : `outils/test_ecorche_scene.py`
  (`test_BlocABB_*`, et l’exception écrite dans `test_Stroboscope_JamaisPlusDUnQuartDeTourParImage`).
- RV (labo et inspecteur ; il n’est plus dans le Delta) : entrée dans le sens de la sortie ; dans le repère du porte-satellites, roue / pignon soleil = −34/30. Les
  vilebrequins orbitent avec la sortie, les disques orbitent et tournent. Le premier étage et les disques, jusque-là réservés
  à l’inspecteur, sont chargés dans l’écorché. Avec un rapport affiché différent du vrai, les disques ne roulent pas
  exactement sur les broches (les broches ne sont pas affichées).
- Poignet du 6 axes (2026-12-12) : renvoi conique 1:1 au bout de chaque moteur, courroie dans la joue de la chape (axe 5 : 16/16 ; axe 6 :
  16/35), puis, pour l’axe 6, couple conique 28/13. La roue de 28 dents est sur un arbre qui suit l’axe 5 : quand l’axe 5 tourne
  seul, le moteur 6 tourne aussi pour que la bride reste posée (compensation du couplage 5-6).
- Courroies (axe 6, SCARA) : repères sur le dos, d’autant plus espacés que la courroie va vite (au plus un quart d’espacement
  par image). Les crans des axes 3, 5 et 6 (GT, pas 3 et 2 mm) défilent avec les poulies, et tombent dans leurs creux (`courroiePhases`).

Limites : le critère porte sur la rotation. Les dentures fines et les crans de courroie (période de quelques degrés ou
millimètres) peuvent encore scintiller près de la vitesse maximale. Au-dessous de 30 images/s, ou si le curseur du Delta (non
lissé) est tiré plus vite que `vmax`, le quart de tour peut être dépassé. L’inspecteur garde ses propres lois (rapport 30).

## 5 ter. État de surface des organes (2026-12-09)

Sans texture ni octet de plus : le nuanceur des micro-défauts (`grainer`, `src/app/09_scene.js`) reçoit trois finitions, posées
sur les seules matières des organes (`ORG_GRAIN` ; les robots ont aussi un « acier », sans repère d’axe). Les marques sont tracées
dans le repère de l’organe (mm, axe z), le long du profil de révolution : anneaux sur une face plane, cercles autour d’un
cylindre ; elles s’éteignent sur les faces qui ne sont pas de révolution autour de cet axe (fraisages, flancs de dents, trous).

| Finition | Matières | Valeur réelle | Rendu |
|---|---|---|---|
| tournage de finition | `acier`, `acier_sombre`, `alu` (couronne et flexspline, moyeux, arbres, écrous, poulies) | avance f = 0,15 mm, bec r_ε = 0,8 mm : R_a = 0,70 µm (tableau des plaquettes standard, valeur théorique) [SANDVIK] ; profondeur du sillon R_t = f² / 8 r_ε ≈ 3,5 µm (géométrie du bec, déduite) | sillon de pas 0,15 mm dessiné quand il couvre au moins trois pixels (gros plans de l’inspecteur), sinon un peu de rugosité ; bandes de brillance de 0,27 et 0,9 mm (période déduite, réglée à l’œil) ; rugosité 0,29 |
| rectification | `acier_rectifie` (bagues, rouleaux, billes, chemins) | portées rectifiées 0,03 < R_a ≤ 0,6 µm, chemins superfinis R_a ≤ 0,03 µm [MINEBEA] ; portées d’arbre R_a 0,8 µm, de logement 1,6 µm (petits roulements) [JTEKT] | marques invisibles à l’œil : bandes plus fines (0,16 et 0,5 mm) et plus faibles ; rugosité 0,13, la plus basse des aciers |
| brut de fonderie | `fonte` (boîtier du RV), `alu_brut` (bride et flasque du servomoteur) | non usiné | grain isotrope, mat (rugosité 0,58 à 0,6) |

La correspondance entre R_a et le paramètre de rugosité du rendu (GGX) n’est donnée par aucune de ces sources : elle est
déduite (classement seulement : superfini < rectifié < tourné < brut). Limite : sur une pièce déformée (flexspline, bague du
roulement souple), le motif est calculé sur la forme déformée ; sur la face d’extrémité de la denture, les anneaux glissent
donc de quelques dixièmes de millimètre pendant l’animation.

Sources : [SANDVIK] Sandvik Coromant, [*How to achieve good component quality in turning*](https://www.sandvik.coromant.com/en-us/knowledge/general-turning/how-to-achieve-good-component-quality-in-turning)
(tableaux R_a selon l’avance et le rayon de bec ; page lue le 2026-12-09) ; [JTEKT] JTEKT (Koyo), [*Accuracy and roughness of
shafts and housings*](https://www.jtekt.co.jp/products/bearing/en/support/bearing-knowledge/14-1000.html), tableau 14-1 ;
[MINEBEA] Minebea, brevet [US 8 757 886 B2](https://patents.google.com/patent/US8757886B2/en) (T. Yamamoto, H. Komiyama),
*Rolling bearing* : chemin superfini, faces et alésage rectifiés.

### Réflectance des matières (2026-12-21)

Table `ORG_FINI` (`src/app/09_scene.js`), posée à la lecture des modèles : aucun binaire à refaire. Pour un métal, la couleur est la
réflectance à incidence normale F₀ = ((n − 1)² + k²) / ((n + 1)² + k²), calculée à 0,45, 0,55 et 0,61 µm avec les indices mesurés. Pour une peinture, un
plastique ou une anodisation noire, la mesure donne la réflectance totale (diffuse et spéculaire) entre 0,4 et 0,7 µm.

| Matière | Mesure | Rendu | Écart |
|---|---|---|---|
| `acier`, `acier_rectifie` | fer nu : F₀ = 0,53 / 0,51 / 0,50 (rouge / vert / bleu) [JC74] | 0,52 (tourné) ; 0,62 (rectifié) | rectifié relevé pour le séparer du tourné : DÉDUIT |
| `alu`, `alu_brut` | film d'aluminium pur : F₀ ≈ 0,91 [RAKIC] ; 6061 usiné, réflectance visible 0,55 à 0,67 [US12440924] | 0,68 (usiné) ; 0,56 (moulé) | c'est la pièce usinée qui est rendue, pas le film ; moulé : DÉDUIT |
| `acier_brunit` (visserie) | magnétite Fe₃O₄ : n = 2,34, k = 0,10 à 0,55 µm, soit F₀ ≈ 0,16 [QUERRY] | 0,12 | couche poreuse et huilée, plus sombre : DÉDUIT |
| `alu_noir` | aluminium anodisé noir (6061 et moulé) : 3 à 6 % [MARSHALL] | diffus 1,8 %, reflet de surface 6,7 % (indice 1,7, DÉDUIT) | un peu au-dessus, pour que les faces se lisent |
| `peinture_noire`, `puce` | peintures noires en bombe : 4 à 5 % [MARSHALL] | diffus 2 à 2,6 %, reflet de surface 4 % | de même |
| `caoutchouc`, `courroie` | ruban adhésif d'électricien noir : 4,5 % [MARSHALL] (élastomère le plus proche mesuré) | diffus 2,4 à 2,7 %, reflet de surface 4 %, rugosité 0,82 à 0,86 | caoutchouc nitrile et polyuréthane : DÉDUIT |
| `acier_sombre` | pas de source | 0,25 | DÉDUIT |
| `fonte_brute`, `resine_brute` (peaux intérieures des carters, site) | pas de source : FANUC ne donne ni l'état de surface ni la teinte | gris clair mat, gris moyen | DÉDUIT |

Une matière noire ne se voit donc que par son reflet de surface : sa part de reflets (`env`, 1,1 à 1,9) est réglée à l'œil, au-dessus de 1, parce que le
studio et la halle sont plus sombres qu'une vraie salle de prise de vue. Les rugosités sont réglées à l'œil dans le même ordre que les R_a ci-dessus.

Écorché : l'occlusion précalculée d'une peau intérieure est celle d'un carter fermé, donc presque noire. Le carter ouvert, elle est réduite
(`GLB.aoPeau`), et une lumière d'appoint douce, dans l'axe de la vue, éclaire les organes et les peaux intérieures (`ECO_APPOINT`, `GLB.apK`). Elle est nulle
hors de l'écorché. L'intérieur brut des carters dessinés pleins (`COUPE_DEDANS`, `09_coupe.js`) reçoit deux sources dans le repère de la vue.

Sources : [JC74] P. B. Johnson, R. W. Christy, *Optical constants of transition metals*, Phys. Rev. B 9, 5056 (1974) ; [RAKIC] A. D. Rakić et al., *Optical
properties of metallic films for vertical-cavity optoelectronic devices*, Appl. Opt. 37, 5271 (1998) ; [QUERRY] M. R. Querry, *Optical constants*, rapport
CRDC-CR-85034 (1985) ; ces trois séries sont relevées sur refractiveindex.info. [MARSHALL] J. L. Marshall et al., [*Characterization of the reflectivity of
various black materials*](https://arxiv.org/abs/1407.8265), SPIE (2014) : valeurs lues sur les courbes, à un demi-point près. [US12440924] brevet US 12 440 924 :
réflectance visible d'un 6061 brut et meulé.

## 6. Place libre dans les carters (2026-12-09)

Relevé par `outils/modeles/mesurer_places.py` (lancer de rayons Embree dans le GLB de l'atelier, robots à q = 0) ; données
complètes, axe par axe, dans `outils/modeles/places_libres.json` (profil du rayon libre tous les millimètres, 8 secteurs de 45°
pour les moteurs à bride carrée, cloisons). La CAO est faite de solides fermés qui se chevauchent sans être fusionnés (socle du
SR-3iA : trois boîtes emboîtées) : un rayon ne s'arrête qu'en sortant de leur réunion. Les carters de la CAO n'ont pas
d'épaisseur : une paroi réelle se retranche du rayon. Abscisse t : depuis le point de l'appel de `axe()` (`src/app/09_scene.js`),
le long de sa direction (le moteur est du côté des t positifs).

| Robot, ligne | Enveloppes d'avant (`axe()`), réd. / moteur | Rayon libre sur 35 mm | sur 75 mm | sur 110 mm | Ce qui loge (cotes : `NOMENCLATURES.md`) |
|---|---|---|---|---|---|
| LR Mate, J1 | 39 × 18 / 27 × 66 | 92 | 90 | 88 (t 35 à 145) | CSF-20 φ70 × 33,5 + βiS □60 (coins à 42) |
| LR Mate, J2 | 43 × 18 / 29 × 52 | 65 | 65 | 64,5 (t −79 à 31) ; 55 sur 160 | CSF-20 + βiS □60 × 116 |
| LR Mate, J3 (coude) | 35 × 14 / 24 × 40 | 51 | 51 | 51 | CSF-14 φ50 × 28,5 (ou CSF-20) |
| LR Mate, moteur J3 (bras J2, 190 sous l'axe 3) | — | 36 | 31,7 | 31,7 (y de 68 à −42) | βiS □40 × 109 (coins à 28,3) |
| LR Mate, J4 (arrière du carter J3) | 23 × 12 / 19 × 40 | 49,8 | 39,8 | 27,1 | CSF-11 φ40 + βiS □40 (coins à 28,3 : par les secteurs) |
| LR Mate, avant-bras (axe x) | — | 46,5 | 46,5 | 27,6 | deux βiS □40 côte à côte (moteurs J5 et J6) sur 75 mm à pleine largeur |
| LR Mate, J5 (axe y du poignet) | (couché dans l'avant-bras) | 24,8 | — | — | CSF-8 φ30 × 22,1 (29,5 sur 25 mm) |
| LR Mate, J6 (nez du poignet) | 17 × 11,4 | 28,5 | 17,2 | — | CSF-8 φ30 × 22,1 (28,5 sur 50 mm) |
| SR-3iA, J1 | 43 × 20 / 33 × 84 | 65,9 | 65,9 | 62,4 | CSF-20 + βiS □60 × 75 |
| SR-3iA, J2 | 37 × 16 / 27 × 60 | 62,4 | 60,5 | 52,3 | CSF-20 + βiS □40 × 59,5 |
| SR-3iA, vis J3 / J4 | — | 52 | 52 | 28,2 | BNS 2020 : écrous φ62 / φ56, brides φ78 / φ72 |
| SR-3iA, moteurs J3 et J4 (bras J2) | — | 32,9 | 32,9 | — | βiS □40 (coins à 28,3) |
| 3R, J1 | 31 × 13 / 23 × 56 | 49,4 | 49,4 | 47 | FHA-11C □60 × 56 (coins à 42,4) |
| 3R, J2 | 27 × 12 / 19 × 44 | 46,8 | 45,4 | 40,4 | FHA-8C □50 × 48,5 (coins à 35,4) |
| 3R, J3 (bras 2) | 13 × 7 / 10 × 32 | 43,7 | 43,7 | — | CSF-5 φ26,5 + micro-moteur, ou FHA-8C |

Conclusion : les enveloppes de `axe()` étaient 1,5 à 2,5 fois plus minces que la place réelle. Tous les organes de catalogue de
`NOMENCLATURES.md` logent à leur vraie taille, sans déformation, sauf le moteur J4 du LR Mate avec frein (109 mm : 27,1 de rayon
libre sur 110 mm pour des coins à 28,3 ; à poser par les secteurs, côtés de la bride face aux parois). Le 2R et le Delta n'ont pas
de carter de CAO : leurs places sont celles du code (`build2R`, `DELTA_SITE.motor`).

### Premier lot à la vraie taille (2026-12-09)

Posés à l'échelle 1 par `axe(…, { red, mot, yr })` (`src/app/09_scene.js`), d'après les places ci-dessus. `t` est compté le long de
la ligne mesurée depuis son origine (repère de l'axe dans l'atelier).

| Robot, axe | Réducteur | Moteur | Placement | Place utilisée |
|---|---|---|---|---|
| LR Mate J1 | CSF-20-30-2UH (`hd20`, φ93 × 45,7) | FANUC β0.4iS avec frein (`servo60f4`, □60 × 101,5 ; site, depuis le 2026-12-12) | face de sortie à `t` = −8 (sous le plan de joint), moteur derrière | t de −8 à 139,5 sur 154,5 libres au-dessus du pied |
| LR Mate J2 | `hd20` | `servo60f` | réducteur dans le moyeu du bras (t de −88 à −42), moteur dans la tourelle (jusqu'à t = 74) | 162 sur 190 libres à r ≥ 46,5 |
| LR Mate J3 | taille 14 d'attente (`hd14` : le 2UH à 0,7, φ65 × 32) | `servo40` dans le bras J2, 190 sous l'axe 3 | réducteur de t = −20 à 12 ; courroie crantée dans le plan y = −53,5 (−48 jusqu'au 2026-12-12 : la poulie motrice mordait l'épaulement de la bride du moteur), poulies de 20 dents (r 9,55, larges de 10), alésées φ 8 sur l'arbre du moteur et φ 6 sur un arbre qui entre de 10 mm dans le générateur d'onde du CSF-14, rapport 1 (déduit) | moteur de y = −57 à 28 sur la ligne J3_moteur (r ≥ 28,5 de −72 à 70) |
| SR-3iA J1 | `hd20` | FANUC β0.4iS sans frein (`servo60`, □60 × 75) | sortie au plan de joint, moteur vers le bas du socle | t de 0 à 121 sur 224 libres |
| SR-3iA J2 | `hd20` | □40 d'attente (`servo40`) | sortie au plan de joint, moteur vers le haut | t de 0 à 114 sur 142 libres |

- **Déduit** : le réducteur de J2 du LR Mate est logé dans le moyeu du bras et non dans la tourelle : 45,7 + 102 mm ne tiennent
  pas entre le plan de joint et le couvercle de la tourelle (74 mm). La cavité est continue de part et d'autre (190 mm à r ≥ 46,5).
- **Moteurs réels** : FANUC β0.5iS avec frein et β0.4iS (fiches `servomoteur_fanuc_b05is_frein.json`, `…_b04is.json`, d'après
  B-65302EN). Ils remplacent le servomoteur générique (121 000 triangles) dans les deux GLB : 87 500 triangles pour les deux. Leurs
  fiches de câble engagées (`fiche_*`, jusqu'à 81 mm de l'axe, au-delà des carters) sont laissées à l'inspecteur (`retires_plus`) :
  l'écorché montre les embases des connecteurs, le faisceau viendra s'y brancher.
- **Provisoire** : `servo40` est le β0.5iS ramené à la bride de 40 par une échelle **uniforme** (2/3 : 77 mm de long) ; `servo`,
  l'organe type des axes pas encore refaits (LR Mate J4 à J6, 2R, 3R, Delta), est le même β0.5iS remis aux cotes du servomoteur
  générique d'avant (cadre) puis étiré par `axe()`. Ce sont des alias du registre `outils/modeles/organes_atelier.json` (nœud
  partagé : aucun octet de plus) ; `integrer_composant.py --cle servo40` remplacera le premier.
- `hd20` partage le nœud `hd` du GLB (le CSF-20-30-2UH de Blender) sans le cadre `ORG_CADRE` qui l'aplatissait. Les axes J3 à J6
  du LR Mate, le 3R, le 2R et le Delta gardent les organes types étirés en attendant les CSF-14, 11, 8, les βiS □40 et les FHA.

### Deuxième lot : βiS □40, CSF-14 / 11 / 8, poignet du LR Mate (2026-12-09)

Moteurs FANUC β0.2iS et β0.3iS avec frein (fiches `servomoteur_fanuc_b02is.json`, `…_b03is_frein.json`, d'après B-65302EN), jeux de
composants Harmonic Drive CSF-14-50, CSF-11-50 et CSF-8-50 (`reducteur_harmonique_csf<taille>_50.json`, d'après le catalogue CSF).
Ce sont des **organes du site seul** (registre : `"qualites": ["site"]`) : chacun coûterait ≈ 2 Mo au GLB du fichier autonome, plafonné
à 24,5 Mo ; le fichier autonome montre à leur place un alias de taille (β0.4iS ou β0.5iS avec frein × 2/3, CSF-20-30-2UH × 0,55, 0,43,
0,32 : le diamètre hors tout du composant), aux mêmes faces de montage.

| Robot, axe | Réducteur | Moteur | Placement | Place utilisée |
|---|---|---|---|---|
| LR Mate J3 | CSF-14-50 (`hd14`, φ50 × 28,5) | β0.3iS avec frein (`servo40f`, □40 × 109) dans le bras J2 ; **remplacé le 2026-12-21** par le β0.4iS avec frein (`servo60f4`) | courroie 1:1 ; réducteur dans l'articulation depuis le 2026-12-21 (voir la fin du document) | moteur de y = −40 à 69 sur la ligne J3_moteur (r ≥ 30 de t = −69 à 55) |
| LR Mate J4 | CSF-11-50 (`hd11`, φ40 × 25,8) | `servo40f` ; **remplacé le 2026-12-21** par le β0.4iS sans frein (`servo60`), derrière une cloison (voir la fin du document) | sur l'axe 4 de la CAO (z = 35) : bride à t = −70, corps jusqu'à t = 39, réducteur devant (t de −96 à −70) | ligne J4 : r ≥ 28 de t = −69 à 34, 22 à 16 de t = −80 à −96 (couronne φ40 côté bride, coupelle plus fine devant) |
| LR Mate J5 | CSF-8-50 (`hd8`, φ30 × 22,1) **sur l'axe 5**, côté −y du poignet : entrée à y = −32,8 (dans la joue), sortie vers +y, vissée au fond d'une cuvette du poignet | `servo40f` dans l'avant-bras, axe à y = −22, bride à x = 82 | renvoi conique 1:1 au bout du moteur, arbre transversal dans la joue −y, courroie GT2 16 / 16 (y = −38) jusqu'au générateur d'onde (déduit, 2026-12-12) | ligne J5 : r ≥ 29,5 de y = −15 à −45 ; avant-bras : r ≥ 46,5 de x = −40 à 85 (coins des deux moteurs côte à côte à 46,5) |
| LR Mate J6 | CSF-8-50 (`hd8`) dans le nez du poignet, sortie à x = 42 du centre W | `servo40f` dans l'avant-bras, axe à y = 22, bride à x = 82 | renvoi conique 1:1 au bout du moteur, courroie GT2 16 / 35 dans la joue +y (y = 43), arbre φ 6 le long de l'axe 5, couple conique 28 / 13 (taille 0,8) vers le générateur d'onde (déduit, 2026-12-12) | ligne J6 : r ≥ 28,5 de x = −24 à 26, 30 à 35 jusqu'à 42 |
| SR-3iA J2 | `hd20` | β0.2iS (`servo40`, □40 × 59,5) | inchangé | t de 0 à 106 sur 142 libres |

- **Déduit** : le schéma du poignet (non publié par [FANUC-LR]). Les moteurs J5 et J6 sont côte à côte dans l'avant-bras (fig. 3.1 (a)) ;
  posés le long de l'avant-bras, ils ne peuvent entraîner l'axe 5 (transversal) que par un renvoi d'angle. Refait le 2026-12-12 : le renvoi
  est au bout de chaque moteur (couple conique 1:1 de 16 dents, sommet à x = 97 du repère de l'avant-bras), puis un arbre transversal
  porte la poulie motrice dans le creux de la joue ; la courroie longe la joue jusqu'à l'axe 5. Axe 5 : courroie 16 / 16 côté −y, sur le
  générateur d'onde du CSF-8, retourné (entrée dans la joue, sortie vissée au fond d'une cuvette du poignet). Axe 6 : courroie 16 / 35 côté
  +y, sur l'arbre qui suit l'axe 5 jusqu'au couple conique 28 / 13 du poignet. Le poignet tient côté +y par un roulement 61803
  (17 × 26 × 5) logé dans la paroi intérieure de la joue. Avant, la courroie de l'axe 6 traversait le fond de la chape (il était percé)
  et les poulies sur les arbres φ 8 des moteurs n'avaient pas la place d'un GT2 de 16 dents.
- **Dentures, courroies et arbres dessinés d'après les catalogues** (2026-12-21, `coneAlese`, `poulieAlesee`, `courroieG`, `cranG`, `arbreG`, `roulementG` ; test :
  `outils/test_transmissions_scene.py`). Rayons, nombres de dents et places inchangés.
  - Roues coniques : denture **Gleason droite à 20°** ([KHK] tableau 4.16) : saillie de la roue 0,540 m + 0,460 m / i², de l'autre 2 m − ha, creux 2,188 m − ha ;
    épaisseur de dent de l'éq. 5.5 ; flancs en développante du cylindre complémentaire (Tredgold), réduits vers le sommet du cône. Modules : 0,8 (16 / 16) et
    ≈ 1,4 (28 / 13), déduits des rayons déjà en place. Le couple du poignet garde ses rayons : 1,389 côté roue, 1,428 côté pignon (2,8 % d'écart, absorbés par le jeu).
    Mesuré : moins de 0,1 mm de pénétration sur un pas entier, aux trois couples ; avant, une dent tombait sur une dent.
  - Courroies et poulies : profil **Gates PowerGrip GT** ([GATES-L] p. 14 : 2MGT haute de 1,52, dents de 0,76 ; 3MGT 2,41 et 1,14) ; ligne primitive à 0,254 et 0,381 du
    fond (p. 29 et 32) ; flasques à 16° (tableau 22, p. 78), aux deux bords d'une seule des deux poulies (p. 62), ici celle de 20 dents ou moins.
  - Anneaux élastiques **DIN 471** (arbre φ 6 : 0,7 d'épaisseur, gorge φ 5,7) ; goupille élastique φ 1,5 dans les moyeux, vis M2 à six pans creux et rondelle au bout du pignon
    du poignet, roulement à flasques en retrait : **déduits** (le poignet réel n'est pas publié).
- **Compromis gardé** : le moteur J4 et son réducteur sont sur l'axe 4 de la CAO, 35 au-dessus de l'axe 4 de l'atelier (l'arrière du
  carter J3 n'a pas été abaissé avec l'avant-bras) ; la sortie du CSF-11 n'est donc pas coaxiale à l'avant-bras de l'atelier.
- **Faisceau branché** (`brancher6R`, `src/app/09_scene.js`) : chaque moteur du 6 axes reçoit ses câbles, des embases (βiS □60) ou des
  presse-étoupes (□40) jusqu'au tronçon du faisceau qui longe le même segment. Points de branchement relevés sur les GLB par
  `integrer_composant.py` (`cx` de la table `ORG`) ; les moteurs J3 à J6 sont tournés sur leur axe pour présenter leurs connecteurs au
  faisceau. Les amorces de câble des □40 (20 mm, radiales) sortiraient de l'avant-bras : l'inspecteur seul les montre. Tracé déduit.
- Rapport : les jeux CSF-14, 11 et 8 livrés sont au rapport 50 (fiches) ; la déduction de 30 pour J6 (`NOMENCLATURES.md` § 2.2) n'a
  pas encore son modèle (même pièces, seules les dentures changent).

### SCARA : vis BNS 2020 et courroies GT3 (2026-12-09)

- Organe du site seul `vis2020` (fiche `vis_a_billes_cannelee_thk_bns2020.json`) : écrous de vis et de cannelure THK BNS 2020
  (φ62 / φ56, brides φ78 / φ72), pas de 20 animé (`ECO.pas`), poulies Gates P40 et P16-5MGT de 13,97 de large, courroies
  355-5MGT-09 (71 dents). Les moteurs passent à x = 102,57 (entraxe de la courroie de catalogue, au lieu de 92) : la scène lit
  l'entraxe, les rayons primitifs (31,83 et 12,74) et la largeur des poulies dans `ORG[clé].poulies`.
- Fichier autonome : l'ancien modèle `vis` (repli à l'échelle 1, marqué `"qualites": ["autonome"]` : le site ne l'embarque plus).
- Posés depuis (voir plus bas) : la plaque du moteur J3 (fiche 9, z_br = b_p + 6) et l'unité de frein de l'axe J3 (fiche 10,
  z_br = b_p + 6 + 38).
- L'arbre du β0.2iS (φ8) dépasse l'alésage maxi du pignon P16 de catalogue (7,95) : la poulie motrice réelle est propre à FANUC
  (dit dans la fiche « Poulies crantées » de l'inspecteur).

- **Visserie des poulies, chanfreins, poids** (2026-12-21, `finitions`, `specs/generateurs/vis_bns2020.py`). THK perce la face de l'écrou de vis de 4 × M5 × 16 sur φ 31
  et celle de l'écrou de cannelure de 6 × M5 × 8 sur φ 36 (p. A15-306), pour y visser une poulie : les deux poulies ont maintenant leurs vis ISO 4762
  (`poulie_vis_visserie`, `poulie_cannelure_visserie`). **Déduits** : têtes noyées dans des lamages φ 9 × 5,2, sur les faces en regard (les poulies sont à 10 mm l'une
  de l'autre et ne tournent pas ensemble), longueurs M5 × 20 (9 mm en prise) et M5 × 16 (7 mm en prise pour 8 taraudés), alésage des poulies ramené de φ 25,4 à φ 21,2
  pour que les têtes portent, chanfreins (0,3 à 1 mm). Les trous φ 4,5 des deux brides restent sans vis : leurs taraudages seraient dans le bras 2, qui n'est pas modélisé là.

### 3R : actionneurs creux FHA-C mini (2026-12-09)

- Nouvelle famille d'organes `fha` (moteur, réducteur harmonique, codeur et roulement de sortie en un bloc) : groupe fixe et
  bride de sortie (`tourne`), qui suit l'axe à 1:1 (`ecoOrgane`, `fha.sortie`) ; intérieur montré plein jusqu'au 2026-12-21, déduit depuis (section suivante).
- Axe 1 : FHA-11C-50 (`fha11`, □60 × 56), axe 2 : FHA-8C-50 (`fha8`, □50 × 48,5), face de sortie au plan de joint (`axe(…, { fha })`).
  Places mesurées (`places_libres.json`) : rayon libre 49,4 au socle, ≥ 41,5 au bras 1 : coins (42,4 et 35,4) et boîte des câbles logent.
- Organes du site seul **sans repli** (`--site-seul aucun`, table `ORG` : `site: 1`) : le fichier autonome n'a pas de bloc de cette
  famille ; il retire l'organe et l'axe garde son organe type. Axe 3 : CSF-5-30-2XH-F et micromoteur (section « 3R, axe 3 »).
- **Montage** (2026-12-21, site) : le FHA-11C est vissé sous une portée de fonderie du fût (z 114 à 122) par quatre M4 × 20 posées par-dessous, sur φ 70 à 75° des axes ; sa bride de sortie
  porte le moyeu du bras 1 (six M4 × 12 sur φ 33). Le FHA-8C est **porté par le bras 2** (quatre M3 × 16 sur φ 58 dans le fond de son moyeu) et sa bride de sortie, tournée vers le bas,
  est vissée au toit du bras 1 (six M3 × 10 sur φ 25,5). Les cercles de perçage sont ceux du catalogue ([HD-FHA] p. 9) ; tailles, longueurs, portée et moyeu sont **déduits**. Avant,
  l'actionneur de l'axe 1 ne touchait rien et celui de l'axe 2 était noyé dans un bras plein (17 427 mm² de recouvrement mesurés).

### Moteurs repris : βiS, FHA-C mini, moteur du bloc ABB (2026-12-21)

**Servomoteurs FANUC βiS** (cinq fiches, un générateur : `servo_fanuc_bis.py`). Clés : [F8] = B-65302EN/08, [F2] = brochure *αi-B series SERVO, βi-B series SERVO*
(Servo_alphai(E)-21, p. 2 et 5, https://www.fanuc.com/fmm/my/product/catalog/Servo_alphai(E)-21.pdf).

| Élément | Valeur | Origine |
|---|---|---|
| Bride et arbre | métal nu ; corps et connecteurs noirs ; plaque jaune près de la bride | [F2], photographies |
| Coins du corps □60, encoche d'équerre, embases, visserie du capot | ± 0,1 mm | mesurés sur les tracés vectoriels de [F8] p. 192 et 193 (« deduite » dans les fiches) |
| Fixation des β0.2iS et β0.3iS | deux trous φ 4,5, deux coins dégagés à 5 mm de la face d'appui | [F8] § 1.3.3.1, p. 50 à 55 |
| Capot du codeur | plastique (PBT + PC) chargé de verre | [FANUC-BIS] I-2.1.3, p. 11 ; [F8] § 3.1.2, p. 162 et 163 |
| Embases | contacts U, V, W et terre ; frein 1, 2 (bobine) et 4 (terre) ; codeur rond | [F8] § 1.3.4.2, p. 77, § 1.4.1.2, p. 84 |
| Texte de la plaque | AC SERVO MOTOR, MODEL, TYPE : mentions de l'exemple de plaque ; disposition **déduite** | [F8] § 1.4.2.5, p. 88 |
| Intérieur | stator à 12 dents, embouts isolants, carte de connexion, couleurs des fils, cages, carte et disque du codeur | **déduit** (FANUC ne le publie pas) |
| Sortie des câbles du □40 | presse-étoupe et fil coupé court | **déduite** |

**FHA-8C-50 et FHA-11C-50** (`actionneur_fha_c.py`). Extérieur : [HD-FHA], cotes inchangées. Aspect et liste des organes : Harmonic Drive Systems, *New Product News
Vol. 41, FHA-C mini series*, p. 1 et 2 (https://www.hds.co.jp/Portals/0/files/english/products/news/newproduct/pdf/news_vol41_en.pdf) : boîtier en aluminium nu à
encoches arrondies, bride de sortie et bague extérieure du roulement noires, collerette claire au passage creux, boîte des câbles à quatre vis, étiquette grise. La page
nomme le réducteur (série CSF), le roulement à rouleaux croisés, le moteur synchrone plat et le codeur. **Aucune coupe n'est publiée** :
- réducteur : couronne φ 30 × 4,5 (taille 8) et φ 40 × 5 + 2 (taille 11), 102 et 100 dents, vis sur φ 25,5 et φ 35 : les cotes des jeux CSF-8 et CSF-11
  (catalogue CSG/CSF, tableau 041-1) ; sa place dans le boîtier est déduite ;
- moteur plat : 6 paires de pôles (celles du FHA-17C, Harmonic Drive SE, *FHA-C Engineering Data*, p. 12, tableau 12.1), 18 dents ; diamètres et longueurs déduits de la place ;
- arbre creux sur deux roulements 6700 (taille 8) ou 6701 (taille 11), codeur optique, tube central : **déduits** ;
- l'arbre (came, rotor, disque du codeur : groupe `rotor`) tourne à la vitesse du moteur, la jupe de la flexspline, son fond, la bride et le tube à celle de la sortie
  (`fha.rotor` et `fha.sortie`, `ecoOrgane`). Simplification : la couronne ovale de la flexspline tourne avec la came au lieu de se déformer sous elle.

**Moteur du bloc ABB** (`bloc_moteur_reducteur_abb_irb360.py`) : enveloppe, bride, centrage et pignon inchangés (relevés sur les figures d'[ABB-MAN]). Le stator plein et l'anneau de
cuivre d'avant sont remplacés par 12 dents bobinées et 8 aimants en tuiles, deux roulements 6002, un joint à lèvre 15 × 30 × 7 côté huile, un frein complet (disque et moyeu, armature,
culasse en U, bobine) et un capteur de position (la recopie R3.FB, dont le manuel ne donne pas le type) : tout est **déduit** ; ABB ne publie que les aimants au néodyme (p. 254).

Poids : `docs/MODELES_3D.md` (`sans_atlas`, `normales_faces`, `lmin`).

#### FHA-C et bloc ABB : reprise du 2026-12-22

Mêmes sources qu'au-dessus, relues : [ABB-MAN] fig. xx0700000541 (p. 202) et xx0700000616 (p. 204), p. 225 et 254 ; [HD-FHA] p. 9 ; HDS, *New Product News Vol. 41*, p. 2.

| Élément | Dessiné maintenant | Origine |
|---|---|---|
| ABB, corps du moteur | carré de 88, quatre angles rentrants de 15 où passent les vis de la bride ; bloc arrière à pans coupés | fig. 541 et 616 : deux faces visibles de 57 et 55 mm (± 3) entre les dégagements, pour une bride de 98,4 ; les 64 mm d'avant étaient la largeur d'une face, pas celle du corps |
| ABB, saillie du bloc arrière | 10 mm du côté des prises | 22 ± 5 mm sur la fig. 616 ; **réduit** pour que les prises restent où le capot du Delta les attend |
| ABB, carter | fonte (p. 254 : carters de réducteur en fonte, carters de moteur en aluminium) ; dépouille, congés, arête ronde, joint de moule, creux des vis, trois nervures, bossages usinés sous les bouchons, bouchon noir au-dessus de l'arbre intermédiaire | formes lues sur les fig. 541 et 616 ; rayons, nervures et marquage « ABB 3HAC028017-001 » **déduits** |
| ABB, bouchons d'huile | tête ronde à six pans creux, bague, bout aimanté | fig. 541, repères F, G, H (forme) ; M12 et cotes **déduits** |
| ABB, stator et rotor | paquet de tôles φ 70 (55 avant), rotor φ 41, isolants, liaisons des bobines, noyau allégé | **déduit** de la place dans le corps carré |
| ABB, fils | trois phases et la terre vers R3.MP, capteur (six) et frein (deux) vers R3.FB, sur les queues des broches | les deux connecteurs : p. 225 ; parcours, nombre et couleurs **déduits** |
| ABB, capteur | stator à 12 dents bobinées, rotor à deux lobes sans fil (résolveur à réluctance variable) | **déduit** : le manuel ne donne pas le type |
| ABB, engrenages | bouts de dents et moyeux chanfreinés, voiles à six trous, clavettes 8 et 14 mm (DIN 6885) | dents : [ABB-MAN] ; le reste **déduit** |
| ABB, roulements et joints | 6908 et 6004 à gorges, billes et cage ; joints à lèvre (armature en U, lèvre, ressort torique) | tailles déjà déduites ; billes de 6,35 et profil des joints (forme courante, ISO 6194) **déduits** |
| FHA, boîte des câbles | manchon serti sur chaque fil du bobinage, fil de terre et sa cosse vissée, gaines arrêtées par un collier | couleurs des fils : HDS p. 2 ; raccordement **déduit** |
| FHA, câbles | prise AMP à quatre voies (moteur) et Hirose HR25 (codeur), câbles raccourcis, posés sur la table ; montrés seulement quand l'actionneur est ouvert seul | nom des prises : [HD-FHA] p. 9 ; formes **déduites** de leurs familles |
| FHA, stator | flasques isolants moulés sous les bobines | **déduit** |
| FHA, étiquette | imprimée ; texte à l'endroit quand l'actionneur est posé comme dans l'inspecteur (FHA-11C sortie en haut, FHA-8C sortie en bas) | teinte et place : HDS p. 2 ; sens du texte **déduit** |

Un jeu de 0,06 mm est dessiné entre chaque alésage et la pièce qui y est serrée, et entre deux faces d'appui (`j_sr`) : deux surfaces confondues donnaient des raies à
travers le carter vitré et trouaient de noir la face coupée des bagues, du stator, de la bride du moteur et du couvercle. Les vis, joints et connecteurs ont leur propre fiche : ils restent pleins quand le carter se vitre.
Les quatre vis M10 du bloc ABB appartiennent à la base du robot : elles ne se montrent pas quand le bloc est ouvert seul (`inspFocus`).

### 3R : visserie, repères de calage et plaque arrière (étape 7, 2026-12-10)

Le Plan 3R n'a pas de fabricant : son carénage est celui du SR-3iA à l'échelle 0,75 (modèle `r3`). Ses détails de carter sont donc **ceux du SR-3iA
× 0,75, déduits** pour le 3R. Pièces codées (`pieces3R`, `src/app/09_scene.js` ; fiches `r3_*` dans `src/inspecteur/fiches.js`) ; les carters eux-mêmes sont creux sur le site
(section suivante, « 3R : carénage creux ») et pleins, comme dans la CAO, dans le fichier autonome. Source du SR-3iA : [FANUC-SR] (B-84024EN/08), voir plus haut. Les
groupes sont « posés » (`userData.coupe = 'pose'` : l'écorché en coupe les coupe avec leur carter, six pans compris) et partent dans la vue éclatée de l'inspecteur.

| Pièce (fiche) | Places (repère du segment, mm) | Origine |
|---|---|---|
| Vis du capot du bras 2 (`r3_vis_capot`, 4) | (32,9 ; ±39) et (103 ; ±35,85), têtes sous le dessus plat du bras (z 168), qui descendent de 40 | SR-3iA : (43,9 ; ±52) et (164 ; ±47,8) × 0,75 ; x 123 → 103 car le modèle raccourcit le bras 2 de 20 mm au-delà de x = 102 (`J2_link`) |
| Vis du couvercle de l'axe 2 (`r3_vis_couvercle_j2`, 4) | r 30 autour de l'axe 2, à −19°, 70°, 161° et −109°, sous le disque de fonderie (z 122,25), qui descendent de 60 | SR-3iA : r 40 × 0,75, mêmes angles |
| Vis de la plaque arrière (`r3_vis_plaque_ar`, 4) | face arrière plane du coffret (x −99) : y ±37,7 ; z 15,75 et 117, qui reculent de 60 | SR-3iA : y ±50,3, z 237 et 372 (repère du SCARA, rehausse de 216 comprise) × 0,75, **déduites** |
| Repères de calage (`r3_repere_calage`, 6 traits de 0,7 mm) | J1 et J2 côté +y. J1 : socle (r 49,5 ; z 127,5 à 131,6) et bras 1 (r 48 ; z 134,6 à 138,4). J2 : bras 1 (r 43,5 autour de x 170 ; z 145,1 à 148,9) et moyeu du bras 2 (r 46,1 ; z 155,3 à 159). J3 côté +y : boîtier de broche du bras 2 (r 18 ; z 145,4 à 150,4 ; fichier autonome : nez conique de la CAO, r 12 à 13,9) et arbre (r 9 ; z 137,6 à 142,6) | SR-3iA : [FANUC-SR] § 8.3, fig. 8.3 (a) (axes 1, 2 et 4) ; rayons et hauteurs × 0,75 |

- **Taille des vis** : M3, à six pans creux (ISO 4762 : tête φ 5,5 × 3), la taille normalisée la plus proche de la M4 du SR-3iA × 0,75 (tête φ 5,25 × 3) : **déduite**,
  comme la longueur M3 × 10 de la plaque (M4 × 12 × 0,75) et le couple de serrage (FANUC donne 2,0 N·m aux vis M4 du capot ; rien pour le 3R).
- **Places vérifiées sur `r3.glb`** par sondes de surface : les rayons des repères sont ceux du SR-3iA × 0,75 à 0,01 mm près (49,50 ; 48,00 ; 43,50 ; 46,12) ; le dessous
  du bras 2 est plat à z 168,0 aux places des vis et celui du disque du bras 1 à z 122,25 ; la face arrière du coffret est plane à x −99,0 pour |y| ≤ 39 et 10 ≤ z ≤ 122.
- **Axe 3** : c'est une rotation (celle de l'axe 4 du SCARA), non la vis à billes : pas de repère de butée de la tige. Depuis le 2026-12-21, la tige cannelée et le collier noir de la CAO
  du SR-3iA, sans objet sur un axe qui ne monte pas, sont remplacés par un arbre à bride (`ARBRE_3R`, section « 3R, axe 3 ») : les repères sont sur le boîtier de broche et sur l'arbre,
  côté +y comme ceux des axes 1 et 2, alignés à θ3 = 0.
- **Aucun bouchon de graissage** (le SR-3iA en a deux, le LR Mate six), parce qu'il n'y a rien à graisser de l'extérieur dans le 3R :
  - axes 1 et 2 : les FHA-C mini sont des blocs fermés. Harmonic Drive (*FHA-C mini series AC servo actuator*, consulté le 2026-12-10) ne donne que la protection IP44, « tous les
    éléments sauf les parties tournantes glissantes (bague d'étanchéité) et les connecteurs » (p. 7, note 6 ; p. 37, § 3-3-1) ; les mots *grease* et *lubrication* n'apparaissent
    nulle part dans les 51 pages : ni orifice, ni consigne de regraissage ;
  - axe 3 : le CSF-5-30-2XH-F est un réducteur en carter, « expédié graissé » (« shipped already lubricated with grease », *CSF mini Gear Units*, p. 173) ; aucun orifice non plus.
  Les actionneurs du 3R ont le codeur **incrémental** (fiches `actionneur_harmonic_fha11c.json` et `..._fha8c.json` ; p. 14 du catalogue : 2000 impulsions) : pas de pile à changer
  (le catalogue propose aussi un codeur absolu à pile, p. 11 et 23, mais ce n'est pas la référence retenue). Le couvercle noir du dos du socle (couvercle des piles du SR-3iA,
  dans la CAO) reste donc une simple trappe pour le 3R ; il n'a pas de boîtier derrière lui.
- **Pas de raccords d'air** sur la plaque arrière (le SR-3iA en a trois) : aucun outil du 3R n'est pneumatique.
- **Collisions** : essai sur la plage de l'atelier (θ1 ±170°, θ2 ±150° par pas de 10°, θ3 à −150°, 0° et 150°), tête de chaque vis échantillonnée dans le volume des autres segments de la
  CAO : aucune vis ne touche autre chose qu'aux postures où la CAO se touche déjà (|θ1| ≥ 110° et |θ2| ≥ 140° de même signe : bras replié derrière le socle, contre le coffret et la gaine).
- **Pas fait** :
  - la butée de l'axe 1 (goupille et ergot) : le bras 1 repose sur le socle sans jour (z 132), et, à ±170°, la place est celle du coffret arrière et de la gaine (même impasse que pour le
    SR-3iA, § précédent) ;
  - les butées de l'axe 3 : sans objet. Celles du SR-3iA sont les butées haute et basse de la vis à billes (course verticale, fig. 7.2.4 (a)) ; l'axe 3 du 3R est la rotation de la tige, figée en
    hauteur, et FANUC ne publie pas de butée de rotation ;
  - les carters creux, le joint torique, les bossages, le capot du bras 2 démontable : faits sur le site (section suivante) ;
  - les quatre vis de la semelle : faites (étape 7, suite) : voir « SR-3iA : vis de la semelle, bride du moteur J1, électrovannes ».

### 3R : carénage creux, capot et plaque démontables (étape 7, 2026-12-10, site seul)

Sur le site, le carénage du 3R est refait comme celui du SR-3iA (§ 6 et sections suivantes) : coques de fonderie de 2,4 mm (3,2 × 0,75, la paroi de la bande de coupe de l'écorché)
et capot du bras 2 en résine de 2,25 mm (3 × 0,75). Ce sont **les mêmes fonctions de la chaîne**, non des copies : `socle_bras1_sr3ia(g, p)` et `capot_sr3ia(g, p)`
(`outils/modeles/faire_atelier_glb.py`) prennent leurs cotes en paramètre ; `SOCLE_SR3IA` et `CAPOT_SR3IA` pour le SCARA (la sortie du SCARA est inchangée : empreinte des douze groupes
identique avant et après), `socle_3r()` et `capot_3r()` pour le 3R. Le modèle `r3` est la CAO du SR-3iA × 0,75, sans rehausse, avec les bras raccourcis ou allongés par `pl()` (`sr3ia_3r`) :
`socle_3r` retranche la rehausse de 216 (z du segment 0 = 0,75 × (z du SCARA − 216)) et `capot_3r` passe toute abscisse du SR-3iA par la même déformation que le bras 2
(`x3` : 0,75 × x, puis x entre 48 et 102 ramené à 48 – 82). Fichier autonome : carters pleins de la CAO, inchangés (24 111 512 octets). Scène : `build3R`, comme `buildScara`.

| Groupe | Contenu | Cotes du 3R (repère du segment, mm) : **toutes déduites** (SR-3iA × 0,75) |
|---|---|---|
| `socle` (seg 0) | fût en coque, fond fermé, ouvert sur le dessus et par la fenêtre vers le coffret | contour de la CAO (cercle r 49,5, bossage arrière x −60 à −10,5, |y| ≤ 39, congé 6), z 9 à 132 ; ouvertures : dessus r 36 (48 × 0,75), fenêtre y ±28,5, z 34,5 à 123,75 |
| `coffret` | coffret arrière, ouvert vers le socle et vers l'arrière, quatre bossages | plan de joint x −94,22 (−125,63 × 0,75) jusqu'à la face arrière du fût, x −60 (la CAO l'enfonçait de 3 mm ; corrigé le 2026-12-21) ; toit percé au presse-étoupe (x −78,4, r 9) ; bossages r 3,4 × 10,5 aux places des vis (y ±37,7 ; z 15,75 et 117) |
| `plaque_ar` | plaque de la CAO, trappe noire, quatre vis (l'entrée de câble est à la scène : `dosSocleSR`) | x −99 à −94,22 ; **vis M3 × 10 dans la plaque** (tête φ 5,5 × 3, tige φ 3 × 10) : elles partent avec elle ; pas de raccords d'air |
| `bras1` (seg 1) | coque percée dessus et dessous, bossages des vis du capot, joint torique | ouvertures r 21 (axe 1 ; 28 × 0,75) et r 36 (axe 2, x 170) ; bossages r 3,4 × 6,75 ; joint R 23,6 × φ 1,8 à z 172,95 |
| `capot_j1` | disque noir de la CAO, quatre vis | tête de la CAO, tige φ 3,75 × 10,9 (la M5 × 14 × 0,75) |
| `couvercle_j2` | godet de fonderie de la CAO, ouvert vers le bras | disque r 41,25, plan de joint z 132 (0,75 × 176) ; paroi 2,4 |
| `bras2` (seg 2, 2026-12-21) | cuve de fonderie : moyeu de l'axe 2, fond, boîtier de broche, bossages | `BRAS2_3R` : paroi 2,4 ; moyeu r 46,1, siège du FHA-8C à z 161,5, alésage r 24,6 ; boîtier r 18, alésé à φ 28 de z 147,5 à 173 ; quatre bossages r 5,5 jusqu'à z 173, en (59 et 97 ; ±22) |
| `capot2` (seg 2) | coque de résine, bossages, trois nervures | bas à z 190,1 (0,75 × (206 + 47,5)) ; trous : tige (x 130, r 8,6), gaine (x 0, r 6,75) ; bossages r 3,4 aux vis (32,9 ; ±39) et (103 ; ±35,85) |
| `capot2_dessus` | panneau, quatre vis (la prise ronde et le presse-étoupe de la gaine sont à la scène : `build3R`, `gaineSR`) | panneau φ 48 × 1,2 centré sur les prises (x 50,5) : le SR-3iA × 0,75 donnerait φ 54, plus large que le dessus plat du bras 2 raccourci (x 20 à 80) ; vis à 0,825 r |

Vue éclatée (distances du SCARA × 0,75, vis plus loin que ce qu'elles tiennent) : capot du bras 2 monte de 172,5 (ses vis descendent de 40), capot de l'axe 1 monte de 97,5,
couvercle de l'axe 2 descend de 82,5 (ses vis, de 127,5), plaque arrière recule de 127,5 avec ses vis.

- **Actionneur de l'axe 1 tourné de 120° sur son axe** (110° jusqu'au 2026-12-21 : à 120°, ses vis tombent sur la portée pleine du fût ; `roll: 120` de `axe`, `build3R`) : la boîte des câbles du FHA-11C-50 dépasse du carré de 60 jusqu'à r 57,7, et traversait la
  paroi du socle de 10,6 mm (contrôle par les sommets du GLB de l'organe contre le contour intérieur de la coque). Ainsi tournée, elle loge dans le bossage arrière, à 6,1 mm
  de la paroi (aucune interférence de 100° à 120°). Le FHA-8C de l'axe 2 est porté par le bras 2 depuis le 2026-12-21, dans le moyeu
  creux de sa cuve ; il n'y a plus rien de lui sous le toit du bras 1. Test : `test_scene_r3.py` (`test_actionneurs_dans_leur_carter`).
- **Vis de la plaque arrière** : sur le site, la plaque porte ses vis (têtes et tiges faites avec elle, comme au SR-3iA) : le groupe `r3_vis_plaque_ar` de `pieces3R` n'est plus
  posé que dans le fichier autonome. **Vis du capot du bras 2 et du couvercle de l'axe 2** : toujours posées par `pieces3R`, sur leurs faces (têtes enfoncées de 0,2 mm dans le plancher du
  bras 2, z 168, et sous le disque du couvercle, z 122,25) ; leurs places sont celles des bossages. Distances d'éclatement : couvercle de l'axe 2 : 60 → 127,5 sur le site (les vis
  doivent partir plus loin que le couvercle, 82,5, qui descend après elles).
- **Têtes de vis de la semelle de la CAO** retirées dans la chaîne, avant l'occlusion, pour le SCARA et le 3R (`sans_tetes_semelle`, site seul, même critère que `visSemelle`) : la cuisson
  ne grave plus leurs disques sombres dans l'atlas de la semelle, que la vue éclatée met à nu. `visSemelle` n'a plus rien à retirer sur le site (il filtre toujours le fichier autonome).
- Poids (site) : `robots/r3.glb` 1,44 → 2,54 Mo ; modèles du site 97,90 → 98,89 Mo (plafond 110) ; au démarrage (niveau « atelier » et décor) 44,42 → 45,42 Mo
  (plafond 50). Triangles : voir `test_atelier_glb.py` (`test_coques_de_fonderie_du_r3`).
- **Pas fait** : les butées de l'axe 3 (sans objet, voir plus haut) ; la butée de l'axe 1 (le bras 1 repose sur le socle sans jour, voir plus haut) ; l'ouverture de la plaque pour un boîtier à piles
  (le 3R n'en a pas : codeurs incrémentaux, sa plaque garde le couvercle noir de la CAO ; celle du SR-3iA est ouverte, voir « SR-3iA : boîtier à piles et plaque arrière »).

### Détails de forme des organes, vus à 100 % en 4K (2026-12-22)

| Élément | Règle suivie | Origine |
|---|---|---|
| Vis à six pans creux | têtes, six pans et profondeurs ; filet au profil métrique (hauteur 0,6134 P, sommet tronqué à P / 8), pas gros ; classe marquée sur la tête | ISO 4762, ISO 68-1, ISO 261, ISO 898-1 |
| Vis à tête bombée cruciforme | dk, k, profondeur d'empreinte | ISO 7045 |
| Rondelles plates | arête du dessus abattue | ISO 7090 |
| Boîtiers des cartes | SO-8 (MS-012), TSSOP (MO-153), TQFP (MS-026), SOT-23 (TO-236), formats 0402 à 1206 | dessins normalisés JEDEC, cotes nominales |
| Cartes : composants, tracé des pistes, repères | implantation plausible, sans croisement ; **aucun fabricant ne publie la sienne** | **déduit** |
| Bobines des stators | spires jointives sur les flancs, foisonnement des têtes, frettage par lacet, départs soudés | **déduit** (fil, nombre de spires et liens non publiés) |
| Roulements des moteurs | deux flasques d'acier serties (exécution ZZ) | **déduit** : ni FANUC, ni HDS, ni ABB ne donnent l'exécution ; [F8] donne la taille |
| Fiches des βiS | écrou strié, serre-câble, gaine et conducteurs coupés net au bout ; face d'accouplement creuse, noyau isolant en retrait, contacts femelles, rainure du détrompeur | [F8] § 1.4.1.2 et p. 84 pour le nombre et la place des contacts ; formes **déduites** |
| FHA-C : codeur | disque à 240 traits, tête de lecture, carte à trois entretoises, fils par une fenêtre du capot ; fils de phase et du codeur menés jusque dans la gaine de leur câble | **déduit** |
| 2232 BX4 : cartes | couronne de trois capteurs de Hall (SOT-23) et carte du codeur à deux faces, nappes à conducteurs ronds | nappes : fiche du fabricant ; cartes **déduites** |
| Frein de l'axe 3 | KENDRION, 24 V DC, 8,5 W, 1,7 N·m marqués sur la culasse ; deux fils | valeurs de la fiche du frein ; place du marquage **déduite** |
| Boîtier à piles | borniers à barrières, vis M3, cosses à œillet, fils rouge et noir ; film imprimé des piles sans marque | **déduit** |
| Tige THK BNS 2020 | gorge ogivale (deux arcs de 0,52 φ bille, contact à 45°) centrée sur le cercle des billes φ 20,75 : fond à φ 17,54 ; arêtes de gorge rompues à 0,25 mm | diamètre de fond dc = 17,5, billes φ 3,175, pas 20 : THK, p. A15-306 et A15-307 ; conformité 0,52 et arrondi **déduits** |
| Vis BNS 2020 : roulements des écrous | une cage par rangée de billes (0,32 φ bille d'épaisseur, 1,44 φ de large) ; « THK BNS 2020 » au laser sur les deux brides | cages, place et taille du marquage **déduites** |
| Réducteurs CSF | désignation du catalogue au laser : tranche de la couronne (jeux de composants), côtés de la bride carrée (2XH-F), tranche de la collerette (2UH) | désignations : catalogues Harmonic Drive ; place, taille et teinte **déduites** |
| Courroies GT3 | dos imprimé « PowerGrip GT3 », désignation 355-5MGT-09, 71 dents (ouverture de l'ensemble) | désignation Gates ; mise en page **déduite** |
| Piles | « LR14 », C, 1,5 V, alcaline, + et −, sans marque | désignation : CEI 60086 et spécification FANUC A98L-0031-0027 ; mise en page **déduite** |
| Frein de l'axe 3 : entretoise | une seule pièce : anneau et bride ovale, enveloppe du φ 41 et des deux oreilles | **déduit** |
| Pièces emboîtées vues en coupe | jeu de dessin de 0,01 à 0,02 mm entre deux surfaces confondues (écrou et bague, bague et came, disque et garnitures) : sans lui, la coupe se raye | choix de dessin, sans effet sur les cotes |
| Bloc ABB | oreilles reliées au couvercle ; embases repérées R3.MP et R3.FB ; plaque : 3HAC023938-001, axes 1 à 3 | repères et référence : [ABB-MAN] p. 204 et 225 ; rainures, embases et mise en page **déduites** (corps rainuré jusqu'au 2026-12-22) |

Filets, marquages, soudures, flasques et conducteurs sont des pièces de détail (« detail ») : la scène de l'atelier ne les charge pas, l'inspecteur les lit à l'ouverture (niveau « interieur » du site ;
le fichier autonome les porte à la finesse 1 : 33,4 Mo). Le bout de câble coupé et les fiches droites d'un moteur ne se voient que dans le moteur ouvert : sur le robot, le câblage de la scène les remplace.
Quand on ouvre l'ensemble de la vis à billes, la tige du robot reste au milieu de ses écrous ; les câbles et les vis des moteurs voisins sont masqués.

### Servomoteurs ouverts seuls : posés sur la table (2026-12-22)

| Élément | Règle suivie | Origine |
|---|---|---|
| Pose | moteur couché sur son carter, connecteurs en haut ; stator, frein et codeur posés à plat, rotor couché ; micromoteur : nappes au ras de la table (`INSP_POSE`, `src/inspecteur/insp.js`) | choix de présentation |
| Carters | ouverts d'une fenêtre fraisée, tranches d'aluminium nu, comme un moteur de démonstration en coupe ; toutes les vis gardent leur matière. Ils remplacent les carters vitrés, où vis, connecteurs et plaque semblaient flotter | **déduit** ; épaisseurs et vis : celles du modèle complet |
| Câbles des βiS | sortie droite de la fiche ou du presse-étoupe, crosse, retombée, bout couché sur la table et coupé d'équerre ; courbure de 26 mm au moins, soit 3 diamètres de gaine | **déduit** (longueur montrée et courbure non publiées par FANUC) |
| Trous de centre de l'arbre | forme A à 60° : 3,15 / 6,7 (φ14), 2 / 4,25 (φ8), 1,6 / 3,35 (φ6), 1,25 / 2,65 (φ5) : l'arbre est rectifié entre pointes | tailles courantes de DIN 332-1 / ISO 6411 ; présence **déduite**, FANUC ne les cote pas |
| Tôles, cartes, disque et garnitures du frein | hors de l'atlas cuit : son arrondi d'arête de 0,6 mm, fait pour la fonderie, y dessinait un bourrelet | la tranche d'un paquet de tôles découpées est vive |

Une pièce `<nom>_ecorche` (et sa `<nom>_ecorche_tranche`) est la même pièce que `<nom>`, ouverte : l'inspecteur l'échange avec elle, sans pièce de plus dans la nomenclature. Fenêtre des □60 du côté +x, des □40 et du
micromoteur du côté −x (la plaque des □40 est en +x) ; les câbles tombent de l'autre côté.

### Réducteurs harmoniques : ce qui est commun aux cinq tailles (2026-12-21)

Générateurs `hd_csf_composants.py` (jeux CSF-14, 11, 8), `hd_csf_mini_2xh_f.py` (CSF-8 et CSF-5 en carter) et `blender/reducteur_harmonique.py` (CSF-20-30-2UH).

- **Graisse** : un bourrelet continu à ménisque entre les deux bagues du roulement souple, au lieu de 24 gouttes ovales ; depuis le 2026-12-22, sa surface est bosselée et le film du fond
  des dents varie d'un creux à l'autre (fig. 048-2 : « Fill toothbed with grease », « Pack with grease while slowly rotating bearing ») : épaisseurs et bosses **déduites**, SK-2 pâlie. Couleur du catalogue *Component Sets*, tableau 016-4 :
  SK-1A **jaune** (taille 20), SK-2 **verte** (tailles 8, 11, 14 : tableaux 016-5 et 016-6). Teintes exactes, brillant et forme du ménisque **déduits**.
- **Trous** : entrées des φM, φS et φ 5,5 chanfreinées (0,5 mm en taille 20, à l'échelle ; **déduit**, non coté), plus de tranche vive. CSF-20 : les douze vis M3 de la bague extérieure ont
  toutes leur lamage (la moitié n'était pas percée : têtes noyées dans l'acier).
- **CSF-8 et CSF-5-2XH-F** : carter à épaulement, nez, joint à lèvre noir et vis de sortie noyée au dos de la bride, d'après la coupe de la fig. 171-1 et le dessin de la fig. 184-1
  (*CSF mini Gear Units*). Le catalogue ne cote que les faces de montage ; diamètres du corps (0,492 φP), du nez (0,47) et du joint (0,442) mesurés sur la figure, vis M1,6 : **déduits**.
- **Poids** : la carte de normales ne portait que le filet des arêtes, et ses texels se voyaient en halos dentelés autour des trous et des dents. Les arêtes étant maintenant
  modélisées, elle n'est plus cuite (`"rayon_aretes": 0` du registre). Billes en 24 segments, dentures en 6 segments par flanc, occlusion des sommets à 16 (`lmin`), écart de corde du
  site 0,008 mm (0,005 en tailles 8 et 11).

### 2R : CSF-8-50-2XH-F et β0.2iS (2026-12-09)

- À chaque axe, le réducteur harmonique Harmonic Drive CSF-8-50-2XH-F (CSF mini à bride carrée □32, organe `hd8xh`, fiche
  `reducteur_harmonique_csf8_50_2xh_f.json`) est posé sur le plat porteur, bride carrée dessus, centrage φS 26 et générateur d'onde
  (saillie D = 6,5) dans l'alésage du plat ; sa bride de sortie porte le plat mené. Dessous, le servomoteur FANUC β0.2iS (`servo40`)
  est suspendu par une lanterne d'aluminium φ 60 × 32 tenue par les deux trous φ 4,5 de sa bride et vissée sous le plat (voir « Lanterne » plus
  bas). Fonctions `axe2R` (`src/app/09_scene.js`) et `r2Lanterne` (`src/postes/cellule.js`).
- **Alésage d'entrée** (le « à vérifier » de `NOMENCLATURES.md` § 5.2) : le générateur d'onde du CSF-8-2XH-F est alésé à φ3 H7
  ([HD-MINI] tab. 184-1, φT ; clés des sources : `NOMENCLATURES.md` § 7), son moyeu ne reçoit pas l'arbre φ8 du β0.2iS ([FANUC-BIS] fig. 3 (a)). **Déduit** : un accouplement à
  soufflet (moyeux à serrage φ8 et φ3, φ15, 17 à 19 mm de long) les relie, logé dans la lanterne (32 mm, déduite : la place de
  l'accouplement, 9 mm engagés sur l'arbre de 25). Aucun accouplement de catalogue n'est encore modélisé.
- **Dépassement de l'axe 2** : la nomenclature comptait + 4,2 mm (longueur hors tout 31 contre l'enveloppe d'avant de 26,8). Le
  générateur d'onde et le centrage entrent dans l'alésage du plat : au-dessus du plat, il faut C = 24,5 ([HD-MINI] tab. 184-1) pour
  23,2 libres sous le plat 2. **Décidé** : la bride carrée est noyée de 1,3 mm dans un lamage du plat 1 (déduit), les hauteurs des
  plats ne bougent pas (outils et ateliers en dépendent). À l'axe 1, il reste 2,9 mm : une cale φ20 (diamètre de la bride de sortie,
  φQ) les comble sous le plat 1.
- Câbles : les deux câbles de chaque moteur partent de ses presse-étoupes (`ORG.servo40.cx`), vers le boîtier de la semelle (moteur 1)
  ou le long du plat 1 jusqu'à la boucle de l'axe 1 (moteur 2) (`cablage2R`).
- `hd8xh` est un organe du site seul : le fichier autonome pose le CSF-20-30-2UH × 0,55 (même longueur hors plat, 25,2 mm), et le
  β0.4iS × 2/3 à la place du β0.2iS, aux mêmes faces de montage. Le 2R n'a pas de carter : ses organes se voient hors de l'écorché,
  ils sont donc du niveau « atelier » du site (lus au départ, `hd8xh` et `servo40`) ; depuis le 2026-12-23, le site en prend la finesse 2
  (188 000 triangles ; GLB compacts), comme `hd5xh`, `piles4c`, `frein_j3` et `bloc_abb` : aucun cercle de moins de 32 côtés.
- Correction : les jeux de composants CSF et les CSF mini rangent la flexspline et la bride de sortie dans le groupe mobile de
  l'inspecteur ; l'écorché vivant les en tire (déformées, menées par la sortie) au lieu de les faire tourner avec le générateur d'onde
  (`ecoOrgane`). Cela vaut aussi pour les CSF-14, 11 et 8 du 6 axes sur le site.

### 3R, axe 3 : CSF-5-30-2XH-F et micromoteur FAULHABER 2232 S 024 BX4 (2026-12-09)

Refait le 2026-12-21 : jusque-là, un bloc gris sur une équerre faite de boîtes, une courroie posée sur la tige du SCARA, aucun roulement. FANUC ne fait pas de Plan 3R : le montage est **déduit**, les
composants et leurs cotes de montage sont ceux des catalogues. Code : `courroie3R` (`09_scene.js`, cotes `C3R`), `BRAS2_3R` et `ARBRE_3R` (`faire_atelier_glb.py`) ; tests : `test_chaine_de_l_axe_3`
(`test_scene_r3.py`), `test_cuve_du_bras2_et_arbre_du_r3` (`test_atelier_glb.py`). Hauteurs dans le repère du bras 2.

- **Chaîne** : micromoteur → générateur d'onde du CSF-5 → bride de sortie → poulie → courroie crantée → poulie de l'arbre → arbre sur deux roulements → bride → porte-outil.
- **Place** : le motoréducteur est à 52 mm de l'arbre, à la place du moteur J4 du SR-3iA ; libre sur r 43,5 de z 169 à 271 (`places_libres.json`), l'arrière du codeur arrive à z 268,3.
- **Réducteur** : CSF-5-30-2XH-F ([HD-MINI] tab. 183-1, 184-1), sortie vers le bas, face de sortie à z 187. Bride carrée □22 contre le dessous de la platine, centrage φS 17 h6 (saillie G 1,3) dans son lamage,
  deux vis M2 dans les trous lisses de φW 25. Le générateur d'onde traverse la platine et reçoit l'arbre φ 3 du moteur : pas d'accouplement.
- **Platine** (**déduite**) : aluminium 58 × 54 × 6, de z 202,7 à 208,7, sur quatre colonnettes à six pans de 8 sur plats et 29,7 mm de haut, posées sur les bossages du bras 2 (z 173) ; quatre vis M4 × 14 sur rondelles dans des
  lumières de 4,4 mm qui laissent tendre la courroie.
- **Moteur** : FAULHABER 2232 S 024 BX4 + codeur IE3-1024 (φ 22 × 59,6), centrage φ 10 dans la platine. Ses six vis M2 sur φ 17 ne sont pas dessinées : leur cercle tombe sur le bord du centrage φ 17 du réducteur, de l'autre côté
  de la platine ; un vrai montage demanderait deux plaques.
- **Transmission** : deux poulies de 25 dents au pas de 3 mm, rapport 1:1, largeur 6, à flasques (**déduites**). Celle du réducteur est tenue par trois M2 sur φV 9,8 (tab. 184-1), celle de l'arbre est serrée par l'écrou.
- **Broche** : arbre `ARBRE_3R`, φ 18 au nu, portées φ 15, bride φ 38 × 8 percée de quatre passages de M4 (**déduits**) ; deux roulements 61902-2RS (15 × 28 × 7, ISO 15) écartés de 11 mm par deux entretoises dans le boîtier alésé
  à φ 28 ; flasque φ 40 tenu par quatre M3 ; joint à lèvre en bas ; écrou à encoches KM2 (M15 × 1, φ 25 × 5, quatre encoches de 4 × 2 : ISO 2982-2). La hauteur de l'arbre et celle du point piloté ne changent pas.
- **Porte-outil** (**déduit**, `porteOutil3R`) : équerre d'aluminium de 8 mm sous la bride (quatre M4 × 14), ajourée, fendue et serrée par une M4 sur la queue φ 16 du porte-stylo ; stylo à pointe rentrante sur ressort. Le corps du stylo
  dépasse de l'équerre par le haut, avec son bouton. La pointe est sur le point piloté.
- **Fichier autonome** : replis CSF-20-30-2UH × 0,4 et β0.4iS × 0,37 (organes du site seul) ; site : le CSF-5 en finesse 2 (depuis le 2026-12-23).

### SR-3iA : boîtier à piles, plaque du moteur J3, vis BNS 2020 (2026-12-09)

- **Boîtier à 4 piles C** (A98L-0031-0027, [FANUC-SR] § 7.3.1) : face arrière du socle (x = −132), bride de 89,65 × 76,97 dehors, corps de 71,7 dans la plaque
  et le coffret. Cotes et place reprises le 2026-12-10 : voir « SR-3iA : boîtier à piles et plaque arrière » plus bas (la première version, 99,5 × 85,4 en
  écorché seul, était trop grande d'environ 10 %). Site seul (pas de repli dans le fichier autonome, où la plaque garde le couvercle noir de la CAO).
- **Plaque du moteur J3** (« J3 unit », [FANUC-SR] fig. 3 (b), fiche 9) : sous la bride du moteur J3, de z 77,97 à 83,97 dans le repère de la vis ;
  la fiche de la vis a remonté le moteur de 6 mm (`poulies[4]` = 6 dans le registre). Site seul.
- **Vis BNS 2020** réintégrée (moteur J3 sur sa plaque, pas de 20 mm animé).
- **Frein de l'axe J3** (Kendrion Servo Line 04, type 101, fiche 10) : **posé le 2026-12-10**, site seul (`frein_j3`, famille `frein`, sans repli :
  le fichier autonome garde son moteur J3 au ras de la poulie). FANUC le met « sous le moteur J3 » (fig. 3.1 (a), « Brake unit for J3-axis ») sans le
  coter. Mesuré dans la CAO (repère du bras 2, `frein_place.py`) : sous la plaque se suivent la poulie de 16 dents (13,97, de z 49 à 63) et le fond du
  bras (z 44 à 48), à 1 mm de la poulie ; dessous, c'est l'extérieur (le bras 2 passe au-dessus du bras 1). La seule place coaxiale est au-dessus de
  la plaque. Empilage **déduit**, repère de la vis : plaque de z 77,97 à 83,97 ; électroaimant vissé sur la plaque (face de montage en 83,97), frein
  de 30 (L2) jusqu'à 113,97, moyeu jusqu'à 120,57 (L1 = 36,6) ; entretoise d'aluminium de 8 (r 10 à 16,5 : entre le moyeu, r 8,6, et les têtes des
  colonnettes, r 17,6 à 22) ; bride du moteur J3 en 121,97 (`h_fr3` = 38 dans la fiche de la vis, `poulies[5]` dans le registre) ; arrière du moteur
  en 185,97, sous le capot du bras 2 (205 au droit du moteur, mesuré ; la fiche de la vis le contrôle). L'arbre φ8 du moteur (alésage φ8 H7 du
  moyeu), prolongé, traverse l'entretoise, le frein et la plaque jusqu'à la poulie (`frein_entretoise`, `frein_arbre`, posés par `buildScara`).
  Le disque garni et le moyeu tournent avec la poulie du moteur J3 (`organ(…, { tourne })`). Le moteur J4 ne bouge pas. Tenue : 1,7 N·m au
  catalogue, pour ≈ 0,04 N·m à tenir sur l'arbre (3 kg et la tige, pas de 20, poulies 16 / 40, rendement compté à 1).

### Câbles internes du SR-3iA et du 3R (2026-12-09)

- **SR-3iA** (`cablesScara`, écorché et inspecteur) : [FANUC-SR] fig. 3.1 (a) ne montre que la gaine extérieure, du dessus du coffret arrière
  du socle (x −105) au capot du bras 2, où elle entre sur l'axe J2 (CAO : x 250, z 620 à 631). Tracé intérieur **déduit** : dans le socle, du pied de
  la gaine au moteur J1 (ses points de branchement `ORG.cx`) et au bornier du boîtier à piles ; dans le bras 1, du moteur J2 à l'axe J2 ; le long de
  l'axe J2, jusqu'au bout de la gaine ; dans le bras 2, jusqu'aux moteurs J3 et J4 (connecteurs sur leur face tournée vers l'axe J2, près de
  l'arrière : le modèle de la vis n'a pas les leurs). Puissance en noir, codeur en gris. Sur l'axe J2 les deux tronçons restent bout à bout à tout angle.
- **3R** (`cables3R`, refait le 2026-12-21) : les deux câbles de l'axe 3 (φ 2,8) passent par l'arbre creux des FHA (φ 8 au FHA-11C, φ 6,2 au FHA-8C, [HD-FHA]) : du serre-câble de la plaque arrière, sous le FHA-11C, dans son
  arbre, le long du bras 1, dans l'arbre du FHA-8C, jusqu'aux nappes du micromoteur. Les deux câbles propres du FHA-11C (φ 4) rejoignent le même serre-câble dans le socle ; ceux du FHA-8C, qui tourne avec le bras 2, montent au
  presse-étoupe du capot, passent dans la **gaine extérieure** et redescendent du toit du coffret au serre-câble. Tracé **déduit**. Avant, les câbles des actionneurs s'arrêtaient à 25 mm de leur boîte.
  Bras 2 repris le 2026-12-22 : les câbles n'y passent plus dans le vide. Ceux de l'axe 3 vont à plat sur la platine du moteur (cavalier vissé M3), montent le long du micromoteur sous deux liens et font une
  boucle jusqu'au connecteur des nappes ; ceux du FHA-8C montent côte à côte, serrés par deux liens. Cavalier, liens et connecteur **déduits** (`lienCables`).

### SR-3iA : capot creux et démontable, butées de l'axe 3, bouchons, repères (étape 7, 2026-12-10)

Prototype de l'étape 7 sur le bras 2 du SCARA : le capot creux est du site seul, le reste est sur les deux livraisons. Module
`outils/modeles/carters.py` (tests : `test_carters.py`).
- **Capot du bras 2** (« J2 arm cover » A290-7116-X402, [FANUC-SR] fig. 7.3.3 (a)). La CAO le dessine plein, posé sur un fond plat (z 47,5 du repère
  du bras 2). `capot_sr3ia` (`faire_atelier_glb.py`) le sort du segment (groupes `capot2` et `capot2_dessus`, `GROUPES_SITE`) et en fait une coque :
  - peau intérieure décalée de 3 mm (moindres carrés, exacte aux arêtes vives) et chant plat le long du fond ;
  - deux trous percés : la tige (r 11,5 ; elle fait r 10,8) et les câbles, sous le presse-étoupe (r 9 : deux câbles de φ 4,8). Un trou
    de r 16 laissait voir un jour autour de la tige, la bague du haut étant noyée dans le capot côté J2 ;
  - quatre bossages (φ 9, trou φ 3,4) pour les vis et trois nervures de 1,8 × 6 mm sous le dessus.

  Sont **déduits** la matière, la paroi, les bossages et les nervures. La matière est une résine moulée : FANUC serre les vis du capot à
  2,0 N·m et celles du panneau à 0,8 N·m, sous les 2,8 à 4,0 N·m qu'il prescrit pour une vis M4 en acier dans du métal (annexe B).
  L'intérieur est en `resine_brute`, sans atlas cuit (`sans_atlas`, `cuisson.py`).

  Le capot emporte avec lui (`capot2_dessus`) : le presse-étoupe, les prises de l'outil (fig. 5.2 (b) : interface EE et sorties d'air), la bague
  de la tige, le panneau des prises (φ 72 × 1,6, déduit, il épouse le dessus) et ses 4 vis M4 × 8 (A97L-0218-0504#M4X8). Le joint noir de la
  CAO (bande de z 43 à 49) reste sur le bras.
- **Vis du capot** (A290-7116-X409, 2,0 N·m) : posées par-dessous ([FANUC-SR] fig. 7.3.2 (a), vue A : deux près de l'axe J2, deux vers le
  nez), axes à 7 mm du bord (déduits). Dans la vue éclatée de l'inspecteur, au premier temps, le capot se lève de 230 mm et ses vis descendent
  de 50 (`userData.ex`).
- **Tige et butées de l'axe 3** : la CAO dessinait le bas de la tige d'un seul bloc noir (J4_link : bout φ 18 et collier φ 40). Il est remplacé
  par le bout en acier (φ 20) et par la butée côté plus aux cotes FANUC : collier de 10 mm, 3 mm sous le nez à J3 = 0 (fig. 8.3 (a)), 29 mm
  au-dessus du bout (fig. 7.2.4 (a)). Les deux colliers ont une vis de serrage M3 (déduite). La course de l'atelier (250 mm) dépasse celle du
  robot (200 mm) : au-delà de d3 = 186 mm, le collier du haut s'enfonçait dans le capot. La tige est donc allongée de 80 mm (4 pas de 20 mm, la
  rainure continue) ; le collier touche maintenant le capot à d3 = 265,7 mm.
- **Bouchons de graissage** (« seal bolt » M4 × 6, A97L-0218-0417#040606, tab. 7.3.2 (c)) :
  - réducteur J1 : sur le capot de l'axe 1 (r 27, 69°, z 58 du bras 1) ;
  - réducteur J2 : sous le bras 1 (r 28,7, 24° autour de l'axe J2, z −13), avec les 4 vis du couvercle du réducteur J2 (r 40 ; −19°, 70°, 161°,
    −109°).

  Places relevées sur la fig. 7.3.2 (a) (vue A).
- **Repères de calage** ([FANUC-SR] § 8.3, fig. 8.3 (a)), côté +y : J1 (socle r 66 / bras 1 r 64), J2 (bras 1 r 58 / moyeu du bras 2 r 61,5),
  J4 (nez conique / butée côté plus). Le zéro de J3 est la butée elle-même.
- **Câbles du bras 2** : ils passent sous la paroi du capot (z 181 puis 178 du repère du bras 2), puis par son trou jusqu'au presse-étoupe.
  Avant, ils sortaient du capot entre l'axe J2 et le moteur J3.
- **Pas fait** :
  - la butée de J1 et sa goupille : impossible sur la plage de l'atelier d'alors (±150° ; le robot : ±142°). Faite plus bas, une fois la
    plage ramenée à ±142° (« course de J1 à ±142° et butée de l'axe 1 ») ;
  - les autres carters (socle, bras 1) restaient pleins : faits dans la section suivante.

### SR-3iA : socle et bras 1 en coques de fonderie, capots démontables (étape 7, suite, 2026-12-10)

Le socle et le bras 1 du SR-3iA sont, comme le capot du bras 2, des coques creuses du **site seul** (`socle_bras1_sr3ia`,
`faire_atelier_glb.py` ; groupes dans `GROUPES_SITE`) ; le fichier autonome garde les carters pleins de la CAO. Les outils de
`carters.py` ont grandi : `percer_forme` (trou de forme quelconque, sur n'importe quel axe et dans n'importe quel sens), `coque` à fond
multiple ou fermée, `extruder` (réunion de deux solides qui se recouvrent par l'union de leurs contours), `couper` / `garder` / `fermer`
(plan de coupe, faces gardées, couvercle de fermeture), `composantes` (les solides d'une même matière de CAO).

Sources lues (FANUC B-84024EN/08, « [FANUC-SR] ») : fig. 3.3 (a) (butées), § 5.1 et fig. 5.2 (b) (arrivées d'air et prises sur le panneau de
l'axe 1), § 7.3.1 (boîtier à piles), fig. 7.3.2 (a) / tab. 7.3.2 (c) (bouchons et vis), § 3 (IP20 du SR-3iA, IP54 du SR-3iA/C), annexe B (couples).

| Groupe | Origine | Contenu |
|---|---|---|
| `socle` | `jaune_fanuc` du segment 0 : le cylindre r 66 et le bossage arrière, deux solides que la CAO emboîte | coque de 3,2 mm de z 228 à 392, ouverte sous la semelle, sur le logement du réducteur J1 (r 48) et sur l'arrière (fenêtre de 76 × 119 vers le coffret) |
| `coffret` | `gris_fonte` du segment 0 (CAO : x −132 à −76, y ±58, z 220 à 386) | coque fermée sauf à l'arrière (plan de joint x −125,63), fenêtre vers le socle, toit percé pour le presse-étoupe (r 12), quatre bossages φ 9 pour les vis de la plaque |
| `plaque_ar` | les 6 mm arrière du coffret | plaque ouverte pour le boîtier à piles, quatre vis M4 × 12 ; part de 170 mm vers l'arrière dans la vue éclatée. Raccords d'air, entrée de câble et borne de terre : posés par la scène depuis le 2026-12-21 (`dosSocleSR`) |
| `bras1` | `jaune_fanuc` du segment 1 | coque de 3,2 mm, percée sous J1 (r 28), sous et sur J2 (r 48), quatre bossages pour les vis du capot de J1, joint torique du capot |
| `capot_j1` | `noir_mat` et `acier` du segment 1 | disque noir de la CAO, ses quatre vis et leur tige (M5 × 14) ; monte de 130 mm avec le bouchon de graissage du réducteur J1 |
| `couvercle_j2` | `gris_fonte` du segment 1 (disque r 55, z −13 à 2) | godet de 3,2 mm ouvert vers le bras ; descend de 110 mm avec le bouchon de graissage J2, après ses quatre vis (170 mm) |

La peau extérieure est celle de la CAO (même peinture, même atlas cuit) ; la peau intérieure, ses chants, ses bossages et le joint sont du modèle
(`fonte_brute`, sans atlas : fonte d'aluminium brute, gris moyen, rugueuse). Sections vérifiées sur le maillage (XZ en y = 0, XY en z = 300 et
z = 420, YZ en x = −100) : la paroi vaut 3,2 mm partout, y compris au chant du coffret et aux bords des trous.

Valeurs **déduites** (FANUC ne les donne pas) : la paroi (3,2 mm, comme la bande de coupe) ; la matière (fonte d'aluminium) ; le plan de joint du
coffret (x −125,63, 0,37 mm après la fin de l'arrondi arrière de 6 mm de la CAO) ; les ouvertures (réducteur J1 r 48 pour un réducteur de r 46, passage
des câbles r 28, J2 r 48) ; la fenêtre entre socle et coffret (y ±38, z 262 à 381) ; le presse-étoupe (r 12, CAO) ; les quatre vis de la plaque
(M4 × 12 à 50,3 mm de l'axe et à 8 mm du bord) et leurs bossages ; la forme des raccords d'air (φ 6 / φ 4) et leur colonne latérale
(y −22 ± 3 : à droite du centre vue de l'arrière, vers 0,37 de la demi-largeur, car la plaque de la fig. 5.2 (b) est plus large que celle de la CAO). Leurs hauteurs (z 358, 335, 316)
sont **mesurées** sur la fig. 5.2 (b), vue A (p. 57) : la figure n'est pas cotée mais dessinée à l'échelle, et contre le contour de la plaque (z 220 à 386) les centres tombent à 0,167,
0,305 et 0,421 de la hauteur depuis le haut ; l'entrée de câble de la CAO (z 336,1) et le haut du boîtier à piles (z 300) tombent aux fractions 0,308 et 0,524 de la figure, à 2 mm près ; le joint torique du capot de J1
(r 31,5, section φ 2,4) ; la tige M5 × 14 des vis du capot (tête φ 8 de la CAO) ; l'aspect brut de l'intérieur.

Écorché en coupe : nouvelle étiquette `'fonte'` (`09_coupe.js`) pour ces groupes, comme `'coque'` mais avec une section en aluminium brut
(`COUPE_ALU`), celle de la bande de paroi des carters de la CAO. Le capot de J1 garde `'coque'` (section sombre de plastique).

- **Pas fait** :
  - la butée de J1 et sa goupille (fig. 3.3 (a), goupille élastique A6-PS-8X30S) : aucune place n'était libre sur la plage de l'atelier d'alors (±150°).
    Faite dans la section suivante, avec la plage du robot (±142°) ;
  - les quatre vis M8 de la semelle (φ 9, 150 × 140) et la bride du moteur de J1 : faites dans la section « vis de la semelle, bride du moteur J1, électrovannes » ;
  - le boîtier à piles traversait la plaque pleine. Corrigé à l'étape 7 ter (2026-12-10) : la plaque du SR-3iA est ouverte à sa taille, voir « SR-3iA : boîtier à piles et plaque arrière » ci-dessous.

### SR-3iA : course de J1 à ±142° et butée de l'axe 1 (étape 7, suite, 2026-12-10)

**Décision du 2026-12-10 : la course du vrai robot.** La course de q1 du SCARA passe de ±150° à **±142°**, celle du robot
([FANUC-SR] tab. 3.1 et fig. 3.2 (a)). C'est une exception, pour cette course seulement, à la règle des cotes sacrées : le MGD, le MGI, les longueurs
(L1 250, L2 200, Z0 300), q2 (±145°), d3 et q4 ne changent pas ; ni le Plan 3R, ni aucun autre robot. Changements : `SCARA.joints[0]` dans
`src/app/01_cinematique.js` (les curseurs, la jauge de butée, la zone atteignable, la plage des postures du MGI et le plan des angles relisent
`R.joints`) ; l'essai « Butée d'un axe » du bandeau (`13_ecran.js` : q1 bloqué à 142°) ; la fiche du robot (course de l'axe 1). Les 15 programmes des
ateliers, les leçons et les 109 tests n'ont pas changé : aucun ne demande plus de ±142°.

**Butée mécanique** ([FANUC-SR] fig. 3.3 (a), p. 30 du manuel, p. 42 du PDF) : « J1-axis mechanical stopper, spring pin A6-PS-8X30S ». La figure ne
dessine que la goupille. Lue sur la figure, en calant l'échelle sur le dessin lui-même (arrière du coffret à 132 mm de l'axe, cylindre du socle de
r 66 en haut, axe J2 à 200 mm de l'axe J1 : les trois se recoupent à 2 % près) :

| Lu sur la figure | Valeur |
|---|---|
| goupille sous la face du bras 1, qui tourne donc avec lui (elle est hors du socle : r 82,5 > 66) | dépasse de 12 mm (de 12,3 sur la figure) |
| diamètre sur la figure | 8,3 mm (φ 8 de la référence) |
| distance à l'axe J1 | 82,5 mm (± 1) |

La référence A6-PS-8X30S donne φ 8 × 30 (même lecture que A6-PS-8X20S du LR Mate) : 12 mm dehors, 18 mm dans le bras. FANUC ne dessine pas la
contre-butée, ni l'azimut de la goupille sur le bras.

**Déduit** (`buildScara`, groupe `goupille_j1`, fiche `goupille_j1`) :

- **Contre-butée** : le flanc plat du bossage arrière du socle de la CAO (plan y = ±52, de x −80 à −47, arrondi de 4 mm au coin, jusqu'au dessus du socle,
  z 392). C'est la seule pièce du socle que la goupille peut toucher sans rien ajouter à ce que FANUC dessine.
- **Azimut** : dans l'axe du bras 1 (y = 0). La course est alors symétrique, comme ±142° ; la fig. 3.3 (a) ne le contredit pas (une goupille à l'écart
  de l'axe aurait la même abscisse en vue de côté, mais il lui faudrait une course asymétrique).
- **Rayon : 91 mm, pas 82,5.** La goupille (φ 8) touche le flanc quand son centre est à y = 56 : q1 = 180° − asin(56 / r). À 82,5 mm elle touche à
  **±137,3°**, avant la limite de 142° ; à 91 mm, à **±142,02°** (jeu de 0,03 mm à 142°). Il faut donc 91 mm pour que la butée mécanique soit celle du
  robot : la figure (82,5) et la CAO du socle ne sont pas compatibles avec ±142°, à 8,5 mm près (la CAO est simplifiée ; la contre-butée réelle n'est pas
  dessinée). C'est la valeur la moins sûre de toute la pièce : elle est déduite de la plage, pas lue.
- **Passage** : en balayant la goupille sur toute la surface de la CAO du socle (toutes matières, z 380 à 392) : jeu supérieur à 7,2 mm jusqu'à 136°, 2,5 mm à
  140°, 1,3 mm à 141°, 0,03 mm à 142°, contact à 142,02°. Le coffret arrière (face x −76, y ±58) reste à 0,3 mm. Rien d'autre sur le trajet (r 87 à 95).
- **Pièce** : cylindre φ 8 × 30 à bouts adoucis (0,7 mm), en acier (`M.metal`), de z −12 à +18 du repère du bras 1. Sur le site, la coque creuse du bras 1
  n'a pas le bossage de fonderie qui la tient : la goupille traverse la paroi de 3,2 mm et se voit dans la cavité (écorché en coupe). Posée
  (`userData.coupe = 'pose'`) : coupée avec le bras 1 ; elle suit le bras 1 dans la vue éclatée. Le fendu d'une goupille élastique n'est pas dessiné (son
  orientation n'est pas donnée).
- À la butée, le voile du bras passe au rouge (retour de l'application), goupille comprise.

FANUC demande de ne pas toucher à la butée (§ 3.3 : « Don't reconstruct the mechanical stopper »). Le modèle n'en fait pas un outil de l'atelier : la
limite de q1 est logicielle, comme l'overtravel du robot, et la goupille montre où le robot s'arrêterait si elle échouait.

### SR-3iA et 3R : vis de la semelle, bride du moteur J1, électrovannes (étape 7, suite, 2026-12-10)

Tout est fait en code (`buildScara`, `build3R`, `visSemelle` dans `src/app/09_scene.js`), sans toucher à la chaîne ni aux GLB.

- **Vis de la semelle.** [FANUC-SR] § 1.2.1, fig. 1.2.1 (a) (p. 10 du manuel, PDF p. 22) : quatre vis M8 × 30 de résistance à la traction de 1 200 N/mm² ou plus (classe 12.9), serrées à 28 N·m, avec des
  rondelles « livrées avec le robot » (sans cotes) ; fig. 1.2 (a) (PDF p. 16) : trous φ 9 à 60 mm de l'axe 1 en x et en y. Le modèle pose quatre vis à six pans creux ISO 4762 (tête φ 13 × 8) et quatre rondelles
  ISO 7089 (8,4 / 16 × 1,6, **déduites** : le manuel n'en donne pas les cotes) ; la tige traverse la semelle et finit dans la plaque de la rehausse. La CAO ne dessinait que des têtes, un peu décalées des quatre places
  du manuel, sur une semelle pleine : elles sont **retirées au chargement** (`visSemelle` filtre les triangles de la tête dans la géométrie du segment 0, sans éditer le GLB) pour qu'il n'y ait ni doublon ni scintillement ;
  la tige est donc noyée dans la semelle, qui n'a pas de trou. Au 3R : SR-3iA × 0,75, donc M6 × 25 à 45 mm de l'axe, ISO 4762 (tête φ 10 × 6), rondelles ISO 7089 6,4 / 12 × 1,6 : **déduites**.
  Écorché en coupe : les vis sont coupées avec le socle (`coupe = 'pose'`). Vue éclatée : vis (80 mm au SR-3iA, 60 mm au 3R) et rondelles (la moitié) se lèvent séparément. Test : `test_semelle_vis_aux_places_du_manuel`.
- **Bride du moteur J1** (SR-3iA). FANUC ne dessine ni le moteur de l'axe 1 ni sa fixation. **Déduite** : une couronne d'aluminium φ 93 × 6,5 (le jour entre la face du moteur et le dos du réducteur CSF-20-30-2UH, φ 93),
  alésage φ 50,05 (centrage φ 50 du moteur), quatre trous taraudés ; le moteur s'y visse par les quatre trous φ 5,5 sur φ 70 à 45° de sa bride ([FANUC-BIS] fig. 3 (d), p. 127), avec quatre vis M5 × 12 ISO 4762
  (taille **déduite** du diamètre des trous ; couple de l'annexe B : 5,6 à 7,9 N·m). La couronne tient au réducteur par les douze trous φ 3,5 de sa couronne ([HD-CSF-C] tab. 041-1), vis côté sortie, cachées.
  Elle fait partie de l'écorché des organes : elle n'est pas coupée en coupe (les organes ne le sont jamais) ; en vue éclatée, elle part avec le réducteur et le moteur part de l'autre côté avec ses vis.
- **Bloc d'électrovannes** (option, SR-3iA) : **bloc déduit, FANUC ne publie ni sa série, ni ses cotes, ni sa place**. Publié ([FANUC-SR] § 5.1, tab. 5.1 (a), p. 55 du manuel, PDF p. 67) : les câbles
  A05B-1116-H202 / H204 / H205 / H206 « avec électrovannes » portent deux électrovannes doubles (« Double solenoids × 2 »), A97L-0218-0147#D2 ou A97L-0218-0153#D2, fabriquées par SMC, quatre sorties RO1 à RO4 φ 4,
  section utile 1,95 mm² (Cv 0,11), air de 0,49 à 0,69 MPa, et il faut changer le bloc entier en cas de remplacement. Fig. 5.2 (b) (p. 57, PDF p. 69) : sur la plaque arrière, entrée d'air 1 φ 6 (air de l'utilisateur)
  et entrée d'air 2 φ 4 « air for solenoid valve » ; les sorties RO1 à RO4 sont sur le dessus du bras 2. Le manuel ne dit pas où est le bloc. **Place déduite** : dans le coffret, derrière la plaque arrière, contre son retour
  (x −125,6), face à l'entrée AIR2 qui l'alimente par la plaque (y −22, z 335, `dosSocleSR` de `09_scene.js`), au-dessus du boîtier à piles (qui monte au plus à z 324 ; bloc de z 327 à 356, y −51 à 9) et en dessous
  du toit du coffret : seul endroit libre, dans la base qui ne bouge pas, donc sans collision possible sur la plage de l'atelier, et sans ouverture à faire dans la CAO. Il ne touche ni le coffret ni la plaque (hors
  les tiges des deux vis dans la plaque) ni le capot creux du bras 2 (`capot2`), qui est loin. Cotes toutes **déduites** (aucune n'est publiée) : pied d'aluminium 60 × 29 × 3, embase 46 × 29 × 11, deux corps noirs de
  34 × 10,6 × 17 au pas de 12,2, bobines de 8,5 × 10,6 × 15 à chaque bout avec leur connecteur de 4 × 6 × 8, commandes manuelles, quatre raccords instantanés φ 4 (R 2,4) sur le dessus de l'embase, deux vis M3 × 8 ISO 4762
  dans la plaque. Même vocabulaire de formes que les électrovannes du kit de vide du Delta (embase d'aluminium, corps noirs, connecteurs métalliques). **Aucune série SMC n'est nommée ni imitée.** **Pas de tube** : les sorties repartent par la gaine annelée, dont l'intérieur n'est pas
  dessiné, et un tube se tendrait quand la plaque se dévisse ; le bloc s'arrête donc aux raccords. En vue éclatée, il sort avec la plaque arrière (170 mm), en quatre pièces : bloc, raccords, connecteurs, vis ;
  dans le fichier autonome, où la plaque fait partie de la CAO, il sort seul. Fiches : `scara_bloc_vannes`, `scara_raccords_vannes`, `scara_connecteurs_vannes`, `scara_vis_vannes` ; test : `test_bloc_electrovannes_scara_dans_le_coffret`.
- **Pas fait** :
  - dans la vue éclatée du site, des disques de bronze (occlusion cuite) restaient sous les anciennes têtes de vis de la CAO : corrigé à l'étape 7 ter, les têtes sont retirées de la CAO dans la chaîne, avant l'occlusion (`sans_tetes_semelle`) ;
  - le tube de chaque sortie RO1 à RO4, et la coupe du bloc d'électrovannes, de la bride du moteur J1 et de ses vis (les organes ne sont pas coupés) ;
  - la vue éclatée mêle les vis M5 du moteur J1 aux pièces ouvertes du moteur : lisible, mais serré.

### SR-3iA : boîtier à piles et plaque arrière (étape 7 ter, 2026-12-10)

Le boîtier à piles (`piles4c`) traverse la plaque arrière du SR-3iA par une **fenêtre percée à sa taille** ; il est monté dans la plaque, visible en vue normale, et son capuchon noir
remplace le couvercle noir de la CAO. Site seul : le fichier autonome garde la plaque pleine et son couvercle de CAO, sans boîtier.

- **Ce que montre [FANUC-SR]** (§ 7.3.1, fig. 7.3.1 (a), p. 75, PDF p. 87 ; fig. 5.2 (b), p. 57, PDF p. 69, vue A) : le boîtier (« battery case ») est un cadre rectangulaire à **quatre vis d'angle** (six pans creux)
  et deux vis fendues latérales, avec une cuvette à coins arrondis pour les quatre piles C en 2 × 2 (on les sort en tirant un bâtonnet central) et un joint dans une gorge. Son capuchon (« case cap »)
  est de la taille du cadre et se pose à fleur de la plaque (procédure : ôter le capuchon, desserrer la vis, soulever le couvercle du boîtier). La plaque est donc ouverte à la taille du cadre.
- **Cotes de la figure** (rien n'est coté sur le dessin : tout est **déduit** par une chaîne d'échelles, ±1,5 mm) : plaque de 168,9 mm de haut (fig. 1.2 (a)) → vue A (fig. 5.2 (b)) →
  capuchon de **89,55 × 76,63** → échelle de 0,8627 mm par point sur la fig. 7.3.1 (a) → bride de **89,65 × 76,97**, corps de **71,74**, cuvette de **58,72**, vis d'angle à (±40,0 ; ±33,7).
  Recoupement sur le dessin de la plaque du SR-6iA (88,7 mm ; 1 %). Un biais de −5 % est possible (la vue en plan de la fig. 1.2 (a) donne une plaque plus étroite). La première version de l'organe
  (99,5 × 85,4) avait pris l'échelle sur les cercles des piles, schématiques sur la figure : environ 10 % de trop.
- **Place** (z 262, y 0, bride sur la face arrière plane de la plaque, x = −132) : **déduite**. Sur la plaque réelle, la figure met le centre à z 261,5 et **9 mm vers l'entrée de câble** (y +9). Notre plaque de CAO
  est plus étroite que la vraie (116 mm de large, y ±58) : à y +9, la bride mordrait sur la vis du bas (y ±50,3 ; z 237), qui ne peut aller plus loin. Nous gardons donc **y = 0** et z = 262 (écart de 0,5 mm
  avec la figure sur z, 9 mm sur y, **déduits**). Jeux à la bride : vis du bas 1,97 mm, raccord AIR3 10,3 mm, entrée de câble 24 mm, bloc d'électrovannes 26 mm ; aucune vis et aucun raccord à déplacer.
- **Fenêtre** : carré de **72,4** (corps de 71,74 + 0,66 de jeu), coins arrondis de r 4,9, percé de part en part (`fenetre_traversante` dans `faire_atelier_glb.py` : `percer_forme` sur les deux faces, puis
  chant en bande de triangles entre les deux boucles, normales vers l'axe ; plaque étanche, volume retiré conforme à 0,001 %). La face arrière de la plaque est ensuite recoupée en arêtes d'au plus 10 mm (`subdiviser`, `PLAQUE_PILES['maille']`) : sa triangulation de CAO, en triangles de 150 mm, ne laissait à l'occlusion par sommet que des traînées d'ombre sur toute la face dès que le couvercle noir, qui la rendait dense, avait disparu. Le couvercle noir de la CAO (`noir_mat`) est retiré de la plaque du SR-3iA seul :
  le capuchon du boîtier prend sa place. Le 3R (codeurs incrémentaux, pas de piles) n'est pas touché (`PLAQUE_PILES` : SR-3iA ; `piles=None` au 3R).
- **Marque du capuchon** (2026-12-24) : le logotype « **FANUC** », en bas à droite du dessus plat, à l'horizontale, lu à l'endroit robot debout, vu de derrière ; le même sur la vue de face et la vue
  en perspective de la fig. 7.3.1 (a), et sur la vue A de la fig. 5.2 (b).
  - **Relevé** sur le tracé vectoriel de la fig. 7.3.1 (a), à l'échelle ci-dessus : contour des cinq lettres, 14,5 × 5,3 mm (un sixième de la largeur du capuchon), trait de 0,41 mm, bord droit à 27,6 mm de
    l'axe et pied des lettres à 20,9 mm sous lui.
  - **En relief, déduit d'une mesure** (le manuel ne le dit pas) : une fois la vue en perspective calée sur les rives et le pied des ailes du capuchon (0,386 pt/mm), les lettres y sont dessinées 0,15 à 0,2 mm au-dessus du
    dessus plat ; leurs traits retombent à 0,021 pt près pour un relief, à 0,032 pt au mieux pour un creux. Le tracé est arrondi à 0,06 pt (0,16 mm) : le relief est le plus vraisemblable, pas certain, et sa
    hauteur est connue à 0,1 mm près. Retenu : **0,3 mm**, le haut de cette plage, pour que la marque reste lisible (à 0,2 mm, elle s'effaçait).
  - **Déduit** : congés du U et du C (la figure les trace en facettes), même noir mat que le capuchon, sans peinture.
  - L'organe est monté tourné d'un demi-tour (`roll 90`, bornier en haut) : la fiche trace la marque à l'envers, elle se lit à l'endroit sur le robot. C'est la pièce
    `capuchon_marque`, moulée avec le capuchon : même matière, mêmes mouvements, vitrée avec lui dans l'inspecteur. Elle est à part pour rester hors de l'atlas (`sans_atlas` du registre), dont le texel
    de 0,4 mm brouillait ses traits, de la même largeur.
- **À revoir** (vu en mesurant la marque, non corrigé) : sur la même vue en perspective, les deux ailes latérales qui portent les vis fendues sont **en saillie** de 3 mm sur le dessus plat, et le trait central
  est une **nervure** de 0,4 à 0,5 mm. Notre capuchon a des échancrures et une rainure à leur place.
- **Matière** : boîtier et capuchon **noir mat** (« peinture_noire »), comme dans la CAO de FANUC. Choix **déduit** de la CAO : le manuel ne donne pas la couleur. Une version claire (plastique) tient en une ligne
  du générateur (`boitier_piles_fanuc.py`, les deux `P(...)` du boîtier et du capuchon).
- **Montage** (`src/app/09_scene.js`, `buildScara`) : `organ(K, M, 'piles4c', plaqueAr || root, { pos: [-132, 0, 262], dir: [-1, 0, 0], roll: 90, detail: true })`, porté par la plaque
  arrière (il part avec elle dans la vue éclatée, 170 mm vers −x), visible dans tous les modes. `roll 90` : bornier en haut (z 274,3 à 283, dans la fenêtre du socle, z ≥ 262). L'option `detail` de `organ()` monte
  aussi hors inspecteur le groupe `detail` (corps ouvert, piles, tige, bornier), qui n'est lu qu'à la première ouverture de l'écorché ; sans elle, `organ()` n'est pas modifiée pour les autres robots.
- **Niveaux du site** : au départ, seuls la bride, le capuchon et les vis (finesse 2, atlas de 1024 px) ; le reste (`detail`, niveau « interieur ») à la première ouverture de l'écorché ou de l'inspecteur.
  Vis du capuchon, vis d'angle (`vis_fixation`, 2 dans la bride) et `vis_oreilles` (2 à travers les oreilles du capuchon) sont dans la vue éclatée de l'inspecteur : capuchon sorti après ses quatre vis.
- **Câble du bornier** (`cablesScara`) : il part de la tête de la première vis du bornier, (−73,5 ; −25,3 ; 278,6), et reste dans le socle (écorché) ; plaque ôtée, son extrémité se débranche.

### LR Mate 200iD : butées, bouchons, repères, panneau arrière, piles (étape 7, 2026-12-10)

Même démarche que pour le SR-3iA, mais **en pièces codées seulement** (`pieces6R`, `faisceau6R` dans `src/app/09_scene.js` ; fiches `lr_*` dans
`src/inspecteur/fiches.js`) : les carters creux du LR Mate ne sont pas refaits. Source : [FANUC-LR] (FANUC B-83494EN/06) ; positions relevées sur les
figures du manuel (± 1 mm), vérifiées par sondes de surface sur la CAO, puis ramenées au modèle étiré. Tout est dans l'inspecteur et dans l'écorché ;
ce qui sort d'un carter est « posé » (`userData.coupe = 'pose'`), donc coupé avec lui, et part dans la vue éclatée (`userData.ex`).

- **Corrections de ce que le code posait** :
  - la butée de J1 (`butee`, boîte de 16 × 12 × 10 à r = 82, −47°) n'était pas dans le manuel : fig. 3.3 (a), coupe A-A, la goupille est à **r ≈ 72, côté −y,
    x ≈ 0**. Elle est remplacée par la goupille et son ergot (ci-dessous) ;
  - le panneau arrière (`panneau_r6`, deux connecteurs à y = ±24) : la plaque et son cadre sont déjà dans la CAO (x −103 à −100, y ±60, z 13 à 151). Le
    manuel et la CAO donnent **un connecteur multibroches** (y −27, x jusqu'à −144, fig. 8.1 (a)) et **deux raccords d'air Rc1/4** (y +27, z 56 et 86) :
    c'est ce que les câbles (connecteur) et les tuyaux d'air (raccords) de l'écorché rejoignent maintenant (`faisceau6R` ; rayon de l'hélice 66 → 56 pour ne
    pas croiser la goupille et l'ergot) ;
  - le boîtier à piles (`boite_piles`) était à l'arrière, au milieu du socle : le manuel (fig. 7.3.1 (a)) le met **derrière le couvercle du flanc +y**. Il y est
    (y 32 à 92) : bac de 74 × 94, quatre piles C φ 26,2 en carré, languette de sortie, joint, couvercle intérieur, puis le couvercle du socle de la CAO.
    Il longe le moteur de J1 (□ 60) sans le traverser (contrôlé sur les captures en coupe).
- **Butée de l'axe 1** (fig. 3.3 (a), § 7.2.4) : goupille élastique A6-PS-8X20S (φ 8 × 20, lus dans la référence ; elle sort du socle et passe dans le jour de 1 mm entre
  le socle et la tourelle), et un **ergot** sous la tourelle, côté +y, au même rayon. DÉDUIT : l'ergot (16 × 12 × 12 mm) ; avec la goupille, il laisse 180 − 3,2 − 6,3 =
  170,5° de chaque côté, soit la course ±170° du robot (et de l'atelier). Contrairement au SR-3iA, aucune place n'est prise sur la plage de l'atelier.
- **Panneau de raccordement** (fig. 8.1 (a)) : 5 vis M4 × 12, 2,0 N·m, aux coins du cadre et en bas au milieu (mesuré). Pas de plaque codée : elle est dans la CAO.
- **Couvercle des piles** (fig. 7.3.1 (a)) : 4 vis M4 × 20 ; joint A290-7142-X249 (« gasket », à remplacer à chaque ouverture) ; couvercle intérieur (« lid of
  battery box », deux vis fraisées M4 × 12, DÉDUIT : 70 × 90 mm) ; piles C A98L-0031-0027 ; languette. Le bac, les piles et la languette sortent par le côté +y dans la vue
  éclatée (`ecorcheSeul`, jamais coupés).
- **Plaque ronde de l'axe 2** (fig. 7.3.2) : φ 91,5, quatre vis aux coins d'un carré de 55 mm, bouchon à 27 mm au-dessus de l'axe (mesuré), sur le flanc +y de l'oreille de
  la tourelle ; la CAO n'a que le plat circulaire (r 46, y = 117,5). DÉDUIT : 3 mm d'épaisseur, peinte en jaune comme les carters (en aluminium nu, elle virait au cuivre sous
  les reflets de la halle : matière `M.jaune`), vis M4 (taille non imprimée).
- **Bouchons de graissage** (« seal bolt », fig. 7.3.2) : J1 **A97L-0318-0410#081010S** (M8 × 10), J2 à J6 **A97L-0318-0410#040606EN** (M4 × 6), têtes de la norme
  (M4 : φ 7 × 4 ; M8 : φ 13 × 8), joint sous la tête. Places mesurées : J1 (le trou de la CAO, sur le dessus de la caisse arrière du socle, côté +y), J2 (la plaque
  ronde). **DÉDUIT, à ± 15 mm** (les figures sont obliques) : J3 (sur la vis de la CAO la plus proche de la flèche, haut et arrière du couvercle ovale du bras 1), J4 (dessus du
  carter J3 près du jour), J5 (creux de φ 12 du dessus du poignet), J6 (nez, côté +y).
- **Butée de l'axe 3** (fig. 3.3 (a)) : butée A290-7142-X427 sur goupille A6-PS-8X20S, collée (CEMEDINE SUPER X, A98L-0004-0717#C), remplaçable par l'utilisateur. Le manuel
  ne la cote pas : forme et place relevées sur le creux en goutte du carter J3 (face +y). **Pas de contre-butée** sur le bras 1 : le manuel ne la montre pas.
- **Couvercle du carter J3** (fig. 8.1 (b)) : 4 vis M4 × 10, 2,0 N·m, sur les quatre lamages de la CAO (plan arrière incliné de 10°) ; joint torique A290-7142-X409 : sur le site, φ 2,4 au milieu de la paroi (**déduit**, voir
  « Carter de l'axe 3 » plus bas), coupé avec le carter dans l'écorché (segment 3 en « pose » : en « cao », `09_coupe.js` laisse le caoutchouc entier,
  car c'est la gaine des câbles, et la moitié avant du joint flottait en trait noir le long de la coupe) ; fichier autonome : non modélisé.
- **Repères de calage** (§ 8.3, fig. 8.3) : un trait de 0,8 mm par moitié et par axe, J1 à J6 (J6 : le goujon de la bride). Places relevées sur la figure, ramenées sur la CAO
  (l'atelier étire les liens) : DÉDUITES à quelques millimètres.
- **Écorché en coupe** : dans l'écorché de l'atelier (pas dans l'inspecteur), le joint, le couvercle intérieur du boîtier de piles et ses vis sont omis : fermés, ils cachaient les piles derrière le plan de coupe. Les têtes de vis posées ont leur six pans en `M.dark` (matière du robot, donc coupée avec le carter) ; avec la matière `hole` de `pxVis` les six pans
  restaient en l'air.
- **Vis de fixation de l'embase** (étape 7, suite, 2026-12-10 ; code seul : `visSemelle` appelée par `build6R`, avec le tableau des tailles étendu à d = 10 ; fiches `lr_vis_semelle` et `lr_rondelle_semelle`).
  Publié par [FANUC-LR] (B-83494EN/06) : § 1.2 et fig. 1.2 (a) (p. 6 du manuel), **quatre trous « 4-Ø11 » débouchants sur un carré de 165 mm** (±82,5 mm de l'axe J1, pied de 190 × 190 mm et de 15 mm d'épaisseur,
  planéité du support ≤ 0,5 mm) ; § 7.1.2 (« Retightening the external main bolts ») : resserrer les vis de fixation du robot au couple de l'annexe B ; annexe B : vis à six pans creux d'acier de 1 200 N/mm² ou plus (M22 et moins),
  et, si le couple n'est pas précisé, M10 : 66 N·m au plus, 46 N·m au moins. Le manuel ne donne **ni la taille de la vis, ni sa longueur, ni son couple, ni de rondelle**. **Déduit** (décision du 2026-12-10) : M10, parce que
  Ø 11 est le trou de passage de la M10 (série moyenne de l'ISO 273) ; tête à six pans creux ISO 4762 (φ 16 × 10) ; rondelles ISO 7089 (10,5 / 20 × 2) ; longueur sous tête 35 = rondelle 2 + pied 15 + prise de 1,5 d dans le support
  (15), soit 32, arrondie à la longueur normalisée supérieure : 18 mm de filet dans le support, que l'atelier ne dessine pas (la tige sort de 18 mm sous le pied).
  - La CAO perce déjà les quatre trous (rayon de 5,5 à 5,6 mesuré par rayons verticaux, centres à ±82,5 mm) mais ne porte **aucune tête de vis** : `cao: []`, le filtre de têtes de `visSemelle` n'ôte aucun triangle
    (contrôlé : 0 triangle retiré, ni « acier » dans le segment 0 du fichier autonome). La tige (rayon 5) traverse donc le pied avec 0,5 mm de jeu radial, comme sur le vrai ; au SR-3iA et au 3R, la semelle est
    pleine et la tige y est noyée.
  - Place libre : le dessus du pied est plan à z = 15 autour de chaque trou (rien à moins de 11 mm), la rondelle (rayon 10) a 2,5 mm de bord de pied, et le caisson arrière s'arrête à y 62 : la tête de φ 16 n'a ni mur ni
    panneau à côté. Vue éclatée : vis (80 mm) et rondelles (40 mm) se lèvent séparément ; écorché en coupe : coupées avec le socle (`coupe = 'pose'`).
  - Aucune pièce mobile ne s'en approche sur les trois programmes exemples du robot (1 629 images, aucun sommet dans le volume des vis, z 15 à 27 et rayon 10). Sur toute la plage articulaire, 100 postures d'une grille de 10 206
    (q2 de ±82° à ±110°, bras presque couché, avec le coude très replié ou le poignet qui pend vers le sol) laissent une pièce de l'avant-bras ou du poignet entrer dans ce volume : postures extrêmes, hors de tout
    atelier (l'atelier ne simule pas les collisions du robot avec son propre pied).
  - Tests : `test_semelle_vis_aux_places_du_manuel` (positions ±82,5, rondelle sous la tête, tête ISO 4762, tige dans le trou de la CAO, rien de retiré du segment 0), `test_lrmate_vis_de_semelle_hors_de_portee_des_programmes`.
- **Pas fait** :
  - la tourelle et le bras 1 (la CAO les dessine pleins) ; le socle et le panneau creux, puis le carter J3 et l'avant-bras, sont faits : voir les deux sections suivantes ;
  - la contre-butée du J3 (le joint torique du couvercle J3 est fait, déduit) ;
  - la course de J3 de l'atelier (−230° à +80°, soit 310°) est plus large que celle du robot (−70° / +205°, soit 275°, fig. 3.3) : la butée du J3 n'est pas atteinte aux mêmes angles ;
  - `panneau_r6` n'est plus posé (la fiche reste dans `extras.js`) ; `butee` sert encore aux autres robots.

### LR Mate 200iD : embase en coque de fonderie, couvercle des piles et panneau démontables (étape 7, suite, 2026-12-10)

L'embase du LR Mate (socle de l'axe 1) est, comme celle du SR-3iA, une coque du **site seul** (`embase_lrmate`, `faire_atelier_glb.py` ; groupes dans
`GROUPES_SITE['r6']`) ; le fichier autonome garde la CAO pleine dans le segment 0. Source : [FANUC-LR] (B-83494EN/06) : § 7.3.1 et fig. 7.3.1 (a) (boîtier
à piles et son couvercle), fig. 8.1 (a) (panneau de connecteurs), fig. 3.3 (a) (butée) ; la forme est celle de la CAO.

| Groupe | Origine | Contenu |
|---|---|---|
| `seg0` | `jaune_fanuc` de la CAO sous le plan z = 15,48 | la semelle, pleine : le pied de fixation (y ±95, z 0 à 15) et la marche de 3 mm qui le raccorde au fût. Il reste dans le segment pour que la liste des groupes soit celle du fichier autonome. |
| `embase` | `jaune_fanuc` du segment 0 au-dessus de z = 15,48 | coque de 3,2 mm, peau extérieure de la CAO (`jaune_fanuc`), peau intérieure en `fonte_brute` ; fond fermé à z = 15,48 ; percée du logement du réducteur J1 (r 45, dessus), du passage de la gaine en hélice (r 9,5 à 56 mm de l'axe, 229°) et des deux ouvertures des rainures ci-dessous |
| `couv_piles` | prisme de l'empreinte du couvercle (face +y, y 88 à 92) | couvercle du boîtier de piles, `jaune_fanuc` ; porte la plaque signalétique `@plaque:r6` ; part de 130 mm vers +y après ses quatre vis (190 mm) |
| `panneau_conn` | prisme de l'empreinte du panneau (arrière, x −103,2 à −99, z 16,5 à 146,5) + le connecteur et les deux raccords d'air de la CAO (`acier`) + leurs six têtes de vis | panneau de connecteurs ; part de 110 mm vers l'arrière, avec le corps du connecteur et les écrous des raccords posés derrière la plaque, après ses cinq vis (160 mm) |

La CAO dessine le couvercle et le panneau par une **rainure** d'environ 0,5 mm de large et de 3 à 4 mm de fond autour d'une face plane. Les empreintes sont donc relevées
sur la CAO (`contour_plan` : contour de la face plane dans le plan de la rainure ; couvercle |x| ≤ 42,1, z 20,5 à 134,5 ; plaque |y| ≤ 56,5, z 13,5 à 146,5, reprise à partir de
z = 16,5 : plus bas, la rainure de la CAO finit en arrondis de moins de 1 mm qui, décalés de la paroi, donnent des sommets aberrants, et la plaque garde une lèvre de 3 mm en bas, comme le cadre
de la CAO), le carter est
percé de leur contour extérieur (`percer_forme`, parois de la rainure retirées par `faces_dans_forme`), et chacun est repris en prisme (`extruder_axe`). Le connecteur multibroche
et les raccords (CAO, au-delà de la plaque) sont fermés sur la face de la plaque (`fermer`) et repeints en `acier` : la CAO les dessine en jaune comme le carter.
`fermer` accepte maintenant plusieurs contours disjoints sur un même plan (le pied d'un connecteur et ceux de ses deux raccords) ; la semelle est coupée à z = 15,48 parce que
les coupes de 15,73 à 19,1 laissaient des arêtes libres (la marche du pied touche le plan en un contour que la CAO ne ferme pas), z = 15,27 et 15,48 donnent un solide étanche. La peau intérieure
est bornée à la semelle (z ≥ 15,48) et à la boîte de la peau extérieure : sans cela, les sommets voisins du plan de coupe, décalés de la paroi, descendaient jusqu'à 3 mm plus bas.

Valeurs **déduites** (FANUC ne les donne pas) : la paroi de 3,2 mm (comme le SR-3iA et la bande de coupe) ; la matière (fonte d'aluminium : brute dedans, peinte dehors, aluminium
du panneau) ; l'épaisseur de 4 mm du couvercle (la rainure de la CAO n'a que 3 mm de fond, mais le joint A290-7142-X249, posé à y 87 à 88, passe dessous) ; l'épaisseur de 4,2 mm du
panneau (profondeur de la rainure) ; l'ouverture du dessus (r 45, pour le réducteur de r 42 de l'atelier) ; le passage de la gaine (r 9,5 : la gaine de r 8,5 de `faisceau6R`) ; le
fond à z = 15,48 ; les cinq vis du panneau (M4 × 12 est lu au manuel ; leurs places sont déduites : y ±52,5, z 17,5 et 142,5, une à y 3, z 17,5, sur la face de la plaque : les
places mesurées sur la figure (y ±56,5) tombent sur le bord de la plaque de la CAO) ; la matière des raccords et du connecteur (`acier`, la CAO les peint en jaune).

Dans l'inspecteur, `INSP_GRP.r6` donne leur fiche aux trois groupes (`r6_embase`, `lr_couvercle_piles`, `lr_panneau_connecteurs`, `lr_connecteur_embase`, `lr_vis_connecteur`). Le corps
du connecteur et les écrous des raccords de `faisceau6R` (qui représentent le dos du panneau) suivent le panneau dans la vue éclatée. Écorché en coupe : les trois groupes sont
étiquetés `'fonte'` (`09_coupe.js`) comme les coques du SR-3iA ; le couvercle des piles, plein, est coupé avec sa section d'aluminium.

### LR Mate 200iD : carter de l'axe 3 et avant-bras en coques de fonderie (étape 7, suite, 2026-12-10)

Même principe que l'embase : coques du **site seul** (`carter_j3_lrmate`, `avant_bras_lrmate`, `faire_atelier_glb.py` ; groupes dans `GROUPES_SITE['r6']`), le fichier autonome garde
les CAO pleines. Source : [FANUC-LR] (B-83494EN/06) fig. 8.1 (b) (carter J3 et son couvercle : quatre vis M4 × 10, 2,0 N·m, joint torique A290-7142-X409) ; les formes sont celles des
CAO. Les deux coques se construisent autrement que l'embase, parce que ces CAO sont fines et accidentées (petits congés, marches de 1 à 2 mm, feuillets) : la peau intérieure obtenue en
décalant la peau extérieure de la paroi sortait du volume (« pointes grises » à travers la peinture), et son contour dans un plan de coupe se croisait lui-même (un chant refermé par
`fermer` laissait des arêtes libres).

- **Coupe du plein d'abord, coque ensuite.** Le volume plein est coupé au plan de joint (`couper`), chaque moitié est refermée par un plat (`fermer`), puis creusée par `coque` avec ce plat
  pour fond : le chant de la paroi reste dans le plan et rejoint exactement les deux peaux (aucune arête libre, aucun couvercle à trianguler sur deux contours).
- **`coque(..., cone=0.4, dedans=(P, F))`** (`carters.py`) : `cone` borne le déplacement des moindres carrés d'un sommet à 1,8 paroi et à moins de 66° de la normale moyenne (aire) ;
  `dedans` ramène dans le volume plein (`m.contains`) les sommets de la peau intérieure qui en sortent (déplacement multiplié par 0,7, 0,5, 0,3, 0,15) et les empêche de passer de l'autre côté d'un fond plat.
  `fermer` coud maintenant les sommets alignés qu'earcut écarte (`_recoudre`).
- **Ouvertures** : là où une pièce traverse la paroi, et seulement là. Chacune est l'enveloppe convexe de la pièce coupée par le plan médian de la paroi (maillages du modèle en posture
  zéro : faisceau, tuyaux, câbles, courroie, organes), plus 1,5 mm de jeu (déduit). Les réducteurs CSF-14 et CSF-11 et le moteur de l'axe 4 sont entièrement dans le carter J3 : pas de
  trou de palier. Constantes `LR_J3_*` et `LR_AB_*`.

**Carter de l'axe 3** : plan des quatre lamages **mesuré** sur la CAO (36 faces, normale (−cos 10°, 0, sin 10°), 46,319 mm de l'origine du segment ; les plots sont à ± 0,25 mm de ce plan).
Plan de joint parallèle à 4,65 mm en dessous, **déduit** : les vis M4 × 10 passent dans la bride du couvercle (≈ 5 mm) puis prennent dans le carter ; la valeur exacte (41,67) est celle qui
ne coupe aucun sommet des deux peaux à moins de 30 µm. Plus haut (46,67), le plan passait par les lamages : la section avait quatre échancrures et la peau intérieure s'y repliait.

| Groupe | Contenu |
|---|---|
| `carter_j3` | corps en coque (peau extérieure `jaune_fanuc`, intérieur `fonte_brute`), chant plan dans le plan de joint ; trois ouvertures |
| `couvercle_j3` | dôme arrière avec ses quatre lamages, en coque ; part le long de la normale du plan (110 mm), après ses quatre vis (60 mm) |
| `seg3` | le joint torique, déduit : section φ 2,4, au milieu de la paroi, dans le plan de joint ; il reste sur le carter |

Ouvertures du carter J3 (plan médian de la paroi) : flanc +y (y = 65,4), rond de rayon 13 sur l'axe 3 pour le passe-câble du faisceau (jusqu'au 2026-12-12, une fente en biais de
40 × 13 mm, juste en posture zéro seulement : voir « Passe-câbles du faisceau » plus bas) ; face avant
(x = 86,9), passage de 24 × 26 mm du faisceau ; fond (z = −50), fente de 26 × 12 mm (largeur de la courroie de l'axe 3, 9 mm, et de ses poulies, plus le jeu). Les deux câbles du moteur de
l'axe 4 (`servo40f`, pièces `cable_codeur` et `cable_puissance`) montaient jusqu'à z 86, au-dessus du toit du carter (z 78 à 85) : **corrigé** (voir « Câbles des moteurs » plus bas).

**Avant-bras** : le groupe `avant_bras` remplace `jaune_fanuc` du segment 4 (qui garde le bouchon d'acier). La CAO a un défaut local au bout arrière (feuillets de moins de 1 mm entre x −47 et −42,
y −3, z −49 : 132 arêtes libres, 5 arêtes multiples) que la soudure ne referme pas, même à 0,1 mm : l'avant-bras est coupé à x = −41,95 et refermé par un plat (2,5 mm de moins à
l'arrière, sur un liseré de 1,5 mm qui allait jusqu'à −48,5). Trois ouvertures : face arrière (faisceau et tuyau d'air, enveloppe de 22 × 25 mm), joue −y de la chape (réducteur CSF-8 de l'axe 5 : cercle de r 16,5 centré à x 165),
joue +y (roulement 61803 du poignet : r 13). Chacune ne perce que la paroi intérieure de sa joue (2026-12-12 : le cercle de la joue −y perçait aussi la face
extérieure de la joue +y). Le fond de la chape n'est plus percé : les courroies du poignet longent les joues. La fente du dessus (62 × 12 mm, pour les câbles des moteurs
des axes 5 et 6) **est refermée** (2026-12-10, étape 7 suite) : les amorces de câble des moteurs, raccourcies à 8 mm, finissent à z 39, sous la peau intérieure du toit (46,8).

Valeurs **déduites** : la paroi (3,2 mm) ; le jeu de 1,5 mm autour de chaque passage ; le plan de joint du couvercle ; le joint torique (section φ 2,4) ; la matière (fonte d'aluminium, brute dedans) ;
la coupe de l'avant-bras à −41,95. Dans l'inspecteur : `lr_carter_j3`, `lr_couvercle_j3`, `lr_joint_couvercle_j3` (`INSP_SEG.r6[3]`, matière `caoutchouc`), `r6_avant_bras` et `r6_poignet` (`INSP_GRP.r6`).

**Poignet** (2026-12-12, `poignet_lrmate`) : le groupe `poignet` remplace `jaune_fanuc` du segment 5 (qui garde la bague d'acier du nez). La CAO est rognée aux plans
y = ±29,95 : son tambour (r 36,4) et son moyeu (r 29,3) du côté +y entraient de 4,4 mm dans la joue +y de l'avant-bras (7 821 mm² relevés par l'audit) ; les pattes du nez
sont rognées avec eux (le nez fait 60 mm de large au lieu de 70). La coupe à y = 30 tout juste tombait sur un cas dégénéré de `couper` (52 arêtes libres) : 29,95 la referme.
Trois ouvertures : face −y (corps du CSF-8 de l'axe 5, r 16,5), face +y (arbre de l'axe 6, r 4,5), fond du nez (sortie du CSF-8 de l'axe 6, r 16,5). Dedans, de la même
fonte : la cuvette du CSF-8 de l'axe 5 (alésage r 16,6, fond de 1,6 mm à y −10,7) et le moyeu du roulement 61803 (r 8,5, alésé à r 4,5, jusqu'à y = 35,6). Tout cela
est **déduit** (paroi, jeux, cuvette, moyeu).

### LR Mate 200iD : tourelle et bras 1 en coques de fonderie ; câbles des moteurs sous la peau (étape 7, suite, 2026-12-10)

La tourelle (segment 1) et le bras 1 (segment 2) deviennent des coques du **site seul** (`tourelle_lrmate`, `bras1_lrmate`, `faire_atelier_glb.py` ; groupes `tourelle` et `bras1` dans
`GROUPES_SITE['r6']`, `PLACES['r6']['bras1'] = (0, 0, 330)`), comme l'embase, le carter J3 et l'avant-bras : paroi de 3,2 mm (**déduite**), peau intérieure en fonte brute, jeu de 1,5 mm
(déduit) autour des passages. Le fichier autonome garde les CAO pleines. Source : [FANUC-LR] (B-83494EN/06) fig. 3.1 (a) (disposition : moteur J2 dans la base J2, moteur J3 au milieu du
bras J2, couvercles ovales vissés) ; les formes sont celles des CAO.

- **Tourelle** : la CAO (`jaune_fanuc`, 5 507 triangles, x de −94,7 à 85, y ±117,5, z de 170 à 394) n'est pas étanche (487 arêtes libres en 67 groupes : des trous d'un triangle, des fentes de
  0,1 mm, 17 triangles à l'envers). `carters.orienter` (parcours en largeur sur les arêtes à deux faces, puis volume signé positif) et `carters.reparer_trous` (chaque boucle d'arêtes libres
  comblée par earcut, en éventail depuis son barycentre si elle est pincée) la ferment : 0 arête libre, 3 181 cm³. Elle n'a pas de fond : le plan de joint avec l'embase (z = 170, face plane de
  22 610 mm²) reste ouvert et laisse voir le moyeu du réducteur de l'axe 1 et la plaque d'embase. Deux ouvertures : la paroi intérieure de l'oreille −y (rond de rayon 56,5 sur l'axe 2 :
  moyeu du bras 1 et moteur de l'axe 2) et celle de l'oreille +y (rond de rayon 13 sur l'axe 2 : passe-câble du faisceau ; jusqu'au 2026-12-12, une fente au toit, refermée). Les moteurs des axes 1 et 2 et les réducteurs sont dans la coque ou sous son fond ; le capuchon du moteur de l'axe 2 est à 3,8 mm de la peau extérieure de l'oreille −y.
- **Bras 1** : la CAO (13 748 sommets, 22 290 triangles, 5,87 dm³) est étanche, en fourche (corps bas de y −87 à 77 et z −66 à 190, plaque de y ±113,5, deux joues de y ±64 à ±113,5 qui montent à
  z 351 de part et d'autre du carter J3) : une seule coque fermée, sans coupe. Quatre ouvertures, enveloppes convexes des pièces au plan médian de la paroi : dessus du corps bas (plan z = 186,4 ; le
  dessus est courbe, de z 177 à 191,5 : `nz_min` 0,02, plus les faces raides retirées) pour la courroie de l'axe 3 ; flanc +y du moyeu (y = 75,4, sur l'axe 2) et face intérieure de la joue +y (y = 69,6,
  sur l'axe 3) : ronds de rayon 13 pour les passe-câbles du faisceau ; face −y du moyeu (y = −85,4) pour la bride du moteur de l'axe 2 (60 × 60 à pans coupés), qui est dans l'oreille −y de la tourelle. Le moteur de l'axe 3 (`servo40f`) et ses
  câbles sont entièrement dedans (à plus de 4,2 mm de la peau) : pas d'ouverture.
- **Taille** : tourelle 11 916 triangles (CAO : 5 507), bras 1 45 864 (22 290) ; `robots/r6.glb` 3,86 → 4,62 Mo ; modèles du site 98,89 → 99,66 Mo ; niveau « atelier » + décor 45,42 → 46,15 Mo
  (plafond de départ 49,5 Mo, total 109 Mo) ; GLB autonome inchangé (24 111 512 octets).
- **Inspecteur** : `INSP_GRP.r6` (`insp.js`) : `tourelle` → `lr_tourelle`, `bras1` → `lr_bras1` (`fiches.js`). Décalques : « FANUC » sur la peau extérieure du bras 1 (`marquage(r6, 'bras1', …)`), triangle
  de danger sur celle de la tourelle.

**Câbles des moteurs** (étape 7, suite) : les amorces du β0.3iS avec frein (`servo40f`, `cable_codeur` et `cable_puissance`) faisaient 20 mm et traversaient le dôme du carter J3 (J4, +z) et le toit de
l'avant-bras (J5 et J6) ; celles du J5 (+y) traversaient en plus le moteur du J6. Correction :

- amorce **raccourcie à 8 mm** pour cette variante (`servo_fanuc_bis.py`, `L_cab` : 8 si frein, 20 sinon ; **déduit** : les câbles réels font environ 300 mm, le surplus est lové ; la fiche
  `servomoteur_fanuc_b03is_frein.json` est régénérée, `servo40f` refait par `integrer_composant.py` puis la chaîne ; `ORG.servo40f.cx` : bout à 39 au lieu de 51). `servo40f` n'est utilisé que par
  `build6R` ;
- **J4 : `roll` −90 (amorces vers +y, au faisceau)**. Distance des amorces aux autres pièces, mesurée dans l'inspecteur du site (modèles réels, coques comprises), à q = 0, pour les quatre sens :
  +z (ancien, roll 180) : traverse le dôme (0 mm) ; −z (roll 0) : touche le CSF-14 (0,36 mm) ; −y (roll 90) : touche la couronne du CSF-14 (0 mm) ; **+y (roll −90) : 14,1 mm de la peau intérieure du carter,
  16,7 mm du réducteur** ; les amorces finissent contre le faisceau (0,02 mm : c'est la jonction du câble et du faisceau) ;
- **J5 : `roll` −180** (amorces vers +z, sous le toit) au lieu de −90 (+y, dans le moteur du J6) ;
- `brancher6R` : dans l'inspecteur, le tube part de 2 mm au-delà du bout de l'amorce (6 mm avant, pour les organes dont l'amorce est retirée) ; cible du J2 (`CIBLE[1]`) à z = 238 au lieu de 246 (le tube
  perçait le toit de la tourelle) ; chaque tube porte `userData.moteur`.

Distances aux peaux intérieures des coques, au repos (`test_scene_lrmate.py`) : amorces : J3 15,7 mm, J4 14,1, J5 5,8, J6 6,3 ; tubes : J3 5,2, J4 14,2, J5 1,7, J6 4,3. Amorces de J5 et J6 à plus de 12 mm
du moteur voisin.

- **Pas fait** :
  - **Couvercles ovales** du bras 1 (et de la tourelle, de l'avant-bras) : [FANUC-LR] fig. 3.1 (a) (p. 14) montre des couvercles ovales vissés sur la base J2, le bras J2 et le bras J3 (des points noirs sur
    leur pourtour). La CAO du bras 1 a bien les deux ovales (bossages de 78 × 200 mm, y de ±96,5 à ±113,5, face plate à y = ±113,5, 3 512 triangles par côté) mais ni lamage ni trou de vis : les vis
    seraient entièrement déduites d'une figure oblique. Ils restent dans la coque, non démontables. À faire : `fermer` le bossage à y = ±96,5, le creuser (`coque`, fond côté bras), ouvrir la fenêtre dans le
    flanc, `userData.ex` dans `build6R` ;
  - le faisceau de l'avant-bras (4 lignes, `faisceau6R`, passant par (−24, 10, 24) dans le repère de l'avant-bras) touchait les connecteurs du moteur du J6 (0,03 mm ; connecteur du codeur : x de −27 à −10, y de 11 à 33, z de 16 à 31) : retracé le 2026-12-12, il passe resserré entre les connecteurs des moteurs J5 et J6 (|y| ≥ 11,4), au-dessus de leurs carters ;
  - le tube du J5 vers le faisceau finit contre le capot du codeur du J6 (cible `CIBLE[4]` = `CIBLE[5]`, au faisceau) : à 1,7 mm du toit de l'avant-bras, il n'en sort pas.

### Plan 2R : connecteurs, câbles, butées, visserie, repères (étape 7, 2026-12-10)

Même démarche que pour le LR Mate et le 3R : pièces codées, une fiche chacune (`r2_*` dans `src/inspecteur/fiches.js`). Code : `cablage2R` (`src/app/09_scene.js` :
câbles, boîtier, gaine, boucle de l'axe 1) et `r2Pieces`, `r2Prise`, `r2Agrafe`, `r2Bride`, `r2Rep` (`src/postes/cellule.js` : butées, vis, repères, fiches et colliers). Tout est
dans l'atelier, dans l'écorché et dans l'inspecteur (`K.live`). Sources : [HD-MINI] (tab. 184-1, 192-1, 193-1), [FANUC-BIS] (B-65302EN/01, fig. 3 (a), tableau des connecteurs,
mises en garde de montage) et [FANUC-LR] § 8.3 (repères). Les valeurs qu'aucune source n'imprime sont **déduites** et dites telles, ici et dans les fiches.

- **Corrections de ce que le code posait** :
  - `butee` (deux plots de caoutchouc cylindriques, contact à limite + 4°) est retirée, remplacée par une goupille et un plot d'acier (ci-dessous) ;
  - les deux « serre-câbles » (boîtes de 7 × 12 × 5 en x = 62 et 125) deviennent des colliers à agrafe (celui de l'axe 1, un renvoi d'angle) ; la gaine passe de φ 7 à φ 9 (elle porte maintenant les deux rallonges du
    moteur 2), le passage de la platine de φ 8 à φ 10,4 et sa rondelle de φ 11 à φ 13 ;
  - les câbles allaient du presse-étoupe du moteur au boîtier : ils finissent maintenant par les fiches AMP de [FANUC-BIS], puis des rallonges. Le texte « aucun câble » de
    l'audit est périmé depuis `cablage2R` (2026-12-09) ;
  - l'inspecteur n'avait aucun câble au 2R (`!K.insp`) : il les montre (la boucle de l'axe 1 est dessinée à θ1 = 0 ; l'inspecteur n'appelle pas `set`).
- **Câbles et fiches des moteurs** : chaque β0.2iS sort deux câbles φ 6,4 d'environ 300 mm (fig. 3 (a)) : puissance, fiche AMP D-3200M 3-179554-3, et codeur, AMP D-2100D
  1-1318115-6 (tableau des connecteurs côté moteur) ; côté câble, boîtiers 3-178129-6 (6 voies, contact 1-175218-2, kit A06B-6114-K240) et 1-1318118-6 (12 voies, contact 1318107-1,
  kit A06B-6114-K241). Cotes relevées sur la figure à l'échelle (± 1 mm) : fiche de puissance, corps 22 × 20 × 25, collerette 26 × 22 × 4,3, nez 21 × 19 × 4,7 ; fiche du codeur
  18 × 12,6 × 30,6 ; manchon d'environ 12 mm sur le câble. **Déduits** : les prises (19 × 17 × 14 et 16 × 11 × 14, grises), les verrous, le manchon de 10 mm, les rallonges (φ 4,4),
  leur tracé et leurs colliers.
  - Mise en garde de [FANUC-BIS] (B-65302EN/01, § 2, p. 16 du manuel, « CAUTION 1 ») : « The motors should be installed with their connector facing downward as long as possible. When it is
    impossible to install a motor in this position, allow slack in the cable to keep liquids such as a dielectric fluid from going along the cable into the cable or motor. If there is a
    possibility that the motors and connectors get wet, provide a cover to protect them. » Même source, « Drip-proof environment » (p. 8) : « When the motor connector is used in the up
    position, put a drip loop in the cable. » Le texte vise les liquides de coupe et de refroidissement d'une machine-outil. Le 2R est un bras de labo **sec**, posé sur une table, sans
    liquide ni projection : aucune fiche n'a de risque d'eau, et le sens des fiches est donc libre. **Décidé** : elles restent couchées (une fiche vers le bas ferait remonter la rallonge
    qui la prolonge, et le câble du moteur 2 pendrait sous le plat 1), et chaque câble de moteur fait quand même une boucle d'égouttage avant la fiche : c'est ce que la mise en garde
    demande quand la fiche ne regarde pas vers le bas, et cela coûte une courbe. Si le bras travaillait sous un arrosage, il faudrait retourner les moteurs et couvrir les fiches.
  - Moteur 1 : fiches à plat sur la semelle, une bride en oméga à côté du verrou de chaque fiche ; rallonges dans deux presse-étoupe de la face +x du boîtier de raccordement (22 × 56 × 26).
    Moteur 2 (2026-12-21) : fiches sanglées sur une équerre de 3 mm vissée sous le plat 1, elles ne pendent plus ; chaque rallonge monte à ρ > 116 (hors de l'aplomb de la platine, dont
    le coin est à 115), revient sous le plat 1 (collier à agrafe), et les deux entrent dans un embout moulé où commence la gaine φ 9.
  - Les câbles dessinés (≈ 40 mm de trajet visible) sont plus courts que les 300 mm réels : le surplus serait lové (déduit).
  - **Boucle de l'axe 1** : la gaine descend droite par le trou φ 10,4 de la platine (0,7 mm au bord). Un renvoi d'angle moulé (déduit) la tient à chaque bout, sur la platine et sous
    le plat 1 : la boucle y entre dans un vrai trou, tangente à son cercle. Vérifié par `test_cable_2r_suit_l_axe_1` (`outils/modeles/test_scene_robots.py`) : jeu au bord du trou
    (≥ 0,3 mm), au large du réducteur (ρ > 40) et des butées de l'axe 1 (≥ 1 mm), sous le plat 1, bout de la boucle sur le renvoi. `test_butees_2r_touchent_aux_limites` vérifie le contact
    (jeu < 0,3 mm, même hauteur) à ± 173° et ± 153°, plus de 1 mm à ± 170° et ± 150°, plus de 5 mm dans la course.
  - **Presse-étoupe** : LAPP SKINTOP MS-M, creux ([LAPP], catalogue en ligne « SKINTOP MS-M », products.lappgroup.com) : M12 × 1,5, câbles φ 3,5 à 7, clé 16, longueur 26,5 dont 6,5 de filet ;
    M16 × 1,5, φ 4,5 à 10, clé 20, 33 dont 7. Partage entre corps, écrou et dôme : déduit de la photo.
  - Le fichier autonome pose le β0.4iS × 2/3 : ses sorties sont à y = 25,1 et plus haut (z 152 et 132 au moteur 2) que celles du β0.2iS du site (y 31, z 144 et 124,5). Les fiches
    suivent la sortie du modèle (`ORG.servo40.cx` ; dans l'inspecteur, le bout de l'amorce de 20 mm que dessine le moteur).
  - Contrôle fait dans les deux livraisons, à θ = 0 : aucune ligne médiane de câble à moins de 3 mm d'une autre (sauf à l'entrée de l'embout), des colonnes de la lanterne ou du corps des
    moteurs. Les fiches et rallonges du moteur 2 restent à ρ > 124 de l'axe 1.
- **Butées** : une goupille d'acier fixe et un plot d'acier tournant, à l'opposé du zéro, qui se touchent à **± 173°** (axe 1) et **± 153°** (axe 2), soit 3° au-delà des limites de l'atelier
  (± 170° et ± 150°, inchangées ; la marge de 3° est déduite). Face plane du plot contre goupille ronde : demi-largeur du plot = ρ · sin(180° − contact) − rayon de la goupille.
  - Le plot (acier) porte **deux vis sans tête opposées** (ISO 4026) freinées par un contre-écrou bas (ISO 4035 : M4, clé 7, 2,2 ; M5, clé 8, 2,7) : la butée se règle (déduit, 2026-12-21).
    Le bout de la vis remplace la face du plot dans la formule.
  - Axe 1 : goupille φ 6, plantée de 6 mm dans la platine à ρ = 79, 165° ; plot de 14 × 6,8 × 20 sous le plat 1, à − 15° du bras (la boucle de câble n'y passe jamais) ; vis M4.
    Demi-largeur 79 · sin 7° − 3 = 6,6 mm. À ce rayon, un tour de vis (0,7 mm) vaut 0,5°, et l'effort de butée est moitié moindre qu'à ρ = 42 (valeur d'avant). La goupille s'arrête 1,5 mm
    sous la gaine du plat 1, qu'elle croise à θ1 = 165°.
  - Axe 2 : goupille φ 8, plantée de 6 mm dans le plat 1 (ρ = 32 du côté du bras 1, elle s'arrête 4,5 mm sous le plat 2) ; plot de 16 × 11 × 14 sous le plat 2, vis M5.
    Demi-largeur 32 · sin 27° − 4 = 10,5 mm.
  - Même principe que la goupille et l'ergot de l'axe 1 du LR Mate 200iD (FANUC B-83494EN, fig. 3.3 (a)) ; rayons, diamètres et longueurs déduits.
- **Visserie des deux CSF-8-50-2XH-F** : vis à six pans creux, classe 12.9 (JIS B 1176 recommandé), tête φ 5,5 × 3 (`lotVis`). Les tiges sont dessinées jusqu'à la face du réducteur
  seulement : le modèle de l'organe n'a pas de taraudage.
  - Bride de sortie ([HD-MINI] tab. 193-1) : 4 × M3 sur φ 15,5, 2,0 N·m, couple transmissible 13 N·m ; têtes noyées dans le dessus du plat mené (lamage φ 6 × 3,4), qui les traverse
    (et la cale de 2,86 mm de l'axe 1). Longueur déduite : M3 × 16 à l'axe 1, M3 × 10 à l'axe 2.
  - Bride carrée ([HD-MINI] tab. 192-1, version 2XH ; fig. 193-1, « Part A ») : 2 × M3 sur φ 37,5, 0,85 N·m, filet utile 3,6 mm, couple transmissible 7 N·m (le couple de crête du CSF-8-50
    est de 6,6 N·m : deux vis suffisent). **Montage du catalogue** : dans les taraudages a-b (45° et 225°), **par-dessous**, têtes sous le plat porteur, dans la lanterne (le plat est entre la
    bride et la lanterne). Longueur déduite : M3 × 14 à l'axe 1 (plat de 10 + 4 dans la bride) ; à l'axe 2, la bride est noyée de 1,3 dans le plat 1 (12) : 10,7 + 5,3, M3 × 16.
    **Deux vis de plus** (déduit) dans les trous lisses c-d (135° et 315°, φ 3,4, tab. 184-1), par-dessus, M3 × 10 (bride de 5,5 + 4,5 dans le plat), pour tenir la bride par ses deux
    diagonales ; tête sur la bride (face moteur + F = 5,5 ; à l'axe 2, le lamage de 1,3 laisse la bride à 4,2 au-dessus du plat 1).
- **Lanterne** (`r2Lanterne` dans `src/postes/cellule.js`, appelée par `axe2R` ; d'une seule pièce depuis le 2026-12-21, elle avait une plaque et quatre colonnes) : le moteur est tenu comme sur
  la machine, par les trous de sa bride.
  - Le β0.2iS a **deux trous φ 4,5 sur φ 46**, sur une diagonale, avec un centrage φ 30 de 2,5 mm de saillie ([FANUC-BIS] fig. 3 (a) ; fiche `servomoteur_fanuc_b02is.json` : `n_t`, `d_t`,
    `P_t`, `a_t`, `D_c`, `L_c`). Dans le repère du moteur, les trous sont à 45° et 225° ; le moteur est retourné (arbre vers le haut) : dans la scène, à **135° et 315°** (r = 23).
    Les deux autres coins reçoivent les vis d'assemblage M3 du carter (à 45° et 225° dans la scène).
  - **Deux vis M4 × 10** à six pans creux (têtes φ 7 × 4, posées sur la face arrière de la bride, dans les deux coins dégagés en équerre) traversent la bride (5) et entrent de 5 dans le fond de la
    lanterne (B-65302EN/08, § 1.3.3.1, p. 50 ; longueur déduite).
  - Pièce d'aluminium φ 60 × 32, tournée puis fraisée (déduit) : fond de 8 (alésage φ 30, deux taraudages M4), quatre piliers de 40° sur les axes x et y (rayons 22 à 30), couronne de 4 contre
    le plat. Quatre fenêtres : on voit l'accouplement et on le serre. **Quatre vis M4 × 35** par-dessous, sur φ 50, têtes noyées, 7,4 mm de prise dans le plat. Les piliers ne gênent ni les vis du
    moteur (135° et 315°) ni les vis a-b de la bride du réducteur (45° et 225°, têtes jusqu'à r 21,5).
  - **Fichier autonome** : le moteur de remplacement (β0.4iS réduit aux 2/3, `ORG.servo40.s`) a **quatre trous** φ 3,7 sur φ 46,7 à 45° (bride de 4, centrage φ 33,3) : alésage φ 33,3, quatre vis M3.
- **Banc usiné** (2026-12-21) : le 2R n'a pas de fabricant, ses formes sont **déduites** de l'usage des bancs de laboratoire ; aucune hauteur ni longueur de la cinématique n'a changé.
  - Semelle 200 × 200 × 12 et platine 170 × 170 × 10, anodisées noires ; **deux flasques** 156 × 158 × 12 à la place des quatre colonnettes (voile de 8 autour d'une fenêtre de 98 × 100). Vis
    ISO 4762 noyées : M6 (semelle), M5 × 14 (platine sur les chants des flasques).
  - **Plats 1 et 2** : enveloppes de deux moyeux (rayons 34 et 30, puis 27 et 23), épaisseurs 12 et 10 (inchangées), poches en treillis de triangles (nervures de 5, coins de fraise r 4, fond de 4
    et 3,5). `brasUsine`, `Usinage` (plaque, tour, secteur, vis) dans `src/app/09_scene.js` : chaque pièce est une seule maille, chaque lot de vis en fait deux.
  - **Porte-stylo** : douille à billes à bride **THK LMF12UU** ([THK-LMF], cotes reprises par les distributeurs du catalogue LMF : φ 21 × 30, bride φ 42 × 6, 4 trous 4,5 / 8 × 4,4 sur φ 32), bride
    sur le plat 2, corps au travers ; tige rectifiée φ 12, deux bagues d'arrêt DIN 705 A12 (φ 22 × 12, la norme), ressort entre la bague basse et la douille, écrou moleté. La pointe n'a pas bougé.
  - **Mesuré** (`outils/audit/`, site) : recouvrements de câblage de 13 à 249 mm² avant ; après, 1 à 29 mm² dans des presse-étoupe dont l'alésage est plus grand que le câble (rayons
    relevés sur les mailles : 4,57 contre 4,5) : c'est l'incertitude de l'outil sur un tube ouvert. 332 mailles avant, 258 après.
- **Repères de zéro** : un trait de 0,9 mm de chaque côté de chaque articulation, côté +y, alignés quand l'angle est nul (pratique FANUC § 8.3, « scribe marks »). Axe 1 : trait clair sur
  la platine (r 35 à 44), trait sombre sur le plat 1 (r 25 à 32). Axe 2 : trait sombre sur le plat 1 (r 23 à 28) et sur le plat 2 (r 19 à 24). Places et longueurs déduites.
- **Pas fait** :
  - les câbles de frein : les moteurs du 2R n'ont pas de frein ; le blindage et les repères de câbles ne sont pas dessinés ;
  - la longueur réelle des amorces (300 mm) et la position verticale des fiches (FANUC) : voir ci-dessus.

### Delta : visserie, joints, bouchons, platines (étape 7, 2026-12-10)

> Remplacé en partie le 2026-12-11 (section suivante) : le capot, les vis M10 sur les oreilles, les bouchons d'huile, la bride et la bague du bras et les embases des connecteurs ont changé avec les blocs moteur + réducteur ABB. Puis le 2026-12-21 (« Delta : pièces au niveau de l'IRB 360 ») : bras, barres, rotules, ressorts, plateau, bâti, capot, joints, connecteurs, et l'écorché en coupe. Restent valables ici : l'échelle, les sources, les comptes de vis et la fixation au portique.

Même démarche que pour les autres robots : pièces codées, une fiche chacune (`delta_*` dans `src/inspecteur/fiches.js`), dessinées dans l'atelier, l'écorché et l'inspecteur
(modèle vivant, `K.live`). Code : `piecesDelta` (juste avant `buildDelta`, `src/app/09_scene.js`) et le bloc « capot » de `buildDelta`. Source unique : [ABB-MAN] (3HAC030005-001
rév. AD). ABB ne publie aucune vue cotée de ces détails et n'a pas de CAO publique : les places sont lues sur les figures du manuel ; ce que le manuel n'imprime pas est
**déduit** (raison dite), ici et dans les fiches. Le Delta de l'atelier garde ses cotes (`DELTA`, `DELTA_SITE`, MGD, MGI, contacts : rien n'a changé) : on reprend la
construction et la visserie de l'IRB 360, pas ses dimensions.

- **Échelle : k = 1,00.** Mesurée sur la fig. xx0700000489 (p. 59, vue de dessus de l'IRB 360), calée sur ses deux cotes D = 370 et E = 275 (≈ 3,86 mm par point du PDF, ± 3 mm).
  Le rayon d'axe des bras (centre du robot à l'axe d'un bras) y vaut 199,5 ± 3 mm : le Rb = 200 de l'atelier, soit k = 200 / 199,5 = 1,00 (± 0,015). C'est la paire de repères la
  plus sûre : cotée deux fois sur la même figure, et le seul rayon que l'atelier reprend tel quel (Rp, La, Lb sont ceux de l'atelier). Aucune pièce n'est donc mise à l'échelle ; les vis
  gardent leurs tailles réelles (ISO 4762 : M6 tête Ø 10 × 6 ; M10 tête Ø 16 × 10 ; vis à collerette M6 : collerette Ø 13,6 × 1,4, six pans de 10 sur plats × 4,6 ; M12 : six pans de
  18 sur plats × 7,5). Ce qui ne tient pas dans l'atelier est dit plus bas, pièce par pièce.
- **Corrections de ce que le code posait** : le capot était un bloc plein de z 50 à 138, aux bords arrondis haut et bas (le bas était noyé dans le bâti) ; le soulever aurait montré
  une pilule. Il est maintenant un couvercle : pied plat sur le bâti (z 80), parois à r 60 jusqu'à z 119, arrondi du haut inchangé (z 120 à 138), **collerette** de r 82 et 4 mm
  d'épaisseur à z 84,5 (DÉDUIT : le capot de l'atelier est un triangle arrondi de 176 de rayon au plus, le couvercle réel un disque de Ø 700, R ≈ 349 lu sur la fig. p. 59 ; il faut bien
  un bord pour porter les vis). Le « plan de joint » sombre (anneau de z 80 à 87) est remplacé par le joint lui-même ; les six vis de la trappe, les anneaux de levage et les
  presse-étoupes sont inchangés (les presse-étoupes et les câbles restent sur le bâti quand on soulève le capot). La vis centrale (hexagonale de Ø 16) de chaque oreille est
  remplacée par les quatre vis M10 du bloc. Rien ne change sous z 80.
- **Couvercle de la base** ([ABB-MAN] § 4.3.1, p. 164-166, fig. p. 165) : douze vis à collerette M6 × 20 (2 tours de serrage, numérotées 1 à 12 puis 13 à 24, 4 N·m), une rondelle
  plastique et un joint caoutchouc sous chaque tête, un joint torique creux (« hollow o-ring ») entre le couvercle et la base. **Lu** : nombre et répartition régulière des vis,
  présence du joint torique, deux pièces plates par vis. **Déduit** : les vis suivent le contour de la collerette, à 68 du centre des arcs, trois fois la même place (la première sur le
  sommet de l'arc du premier cercle) ; rondelle Ø 6,6 × 14 × 1,2 et joint Ø 6,8 × 14,4 × 1,2 (figure à ± 2 mm) ; joint torique de section Ø 6, à 76,5 du centre des arcs, posé sur le bâti
  (centre à z 83 : écrasé de 1,5 mm sous la collerette). Groupes : `delta_vis_capot` (partent à 250 vers le haut, temps 0), `delta_joint_vis_capot` (rondelles et joints, restent sur le capot),
  `delta_joint_creux` (reste sur le bâti), le capot `delta_capot` (170 vers le haut, temps 1 : il part après ses vis).
- **Bloc réducteur + moteur, axes 1 à 3** ([ABB-MAN] § 4.3.10, p. 194-197) : quatre vis M10 × 30 avec rondelle par bloc, 33 N·m. **Lu** : nombre, taille, couple. **Déduit** : le manuel
  imprime la rondelle « 16.5x20x2 » ; un trou de Ø 16,5 ne va pas à une vis M10 (la norme ISO 7089 donne Ø 10,5 × 20 × 2 pour M10 : l'extérieur et l'épaisseur imprimés sont ceux-là, l'intérieur est probablement une
  coquille) : on dessine la ISO 7089, et on le dit sur la fiche. Les quatre têtes sont sur l'oreille du bâti, sur un arc de rayon 30 du côté éloigné du capot (±22° et ±66° autour de
  la direction radiale) ; une vis qui tomberait à moins de 11,5 de la collerette est omise (à Rb = 200 : 4 par oreille, 12 en tout ; à Rb = 300 : 12 ; à Rb = 120 : aucune, les oreilles sont
  presque sous le capot). La vis (30) s'arrête dans l'oreille : le bâti de l'atelier est plein, il n'a ni la paroi de carter ni la bride que la figure montre. Groupe `delta_vis_bloc`
  (140 vers le haut, temps 0, une fois par oreille).
- **Bouchons d'huile** ([ABB-MAN] § 3.5.2, p. 133-134 ; fig. p. 202, repères F, G, H) : deux bouchons par réducteur (remplissage et niveau), 3 N·m, Loctite 243. **Déduit** : tête Ø 9 × 4,2 et
  joint Ø 11 × 0,9 (le manuel ne les donne pas) ; place : la figure les montre sur le flanc et le dessus du carter du réducteur, que le RV de l'atelier (cylindre de Ø 76 × 16) n'a pas ; la seule
  face libre est l'anneau entre le servomoteur (r 21) et le bord du réducteur (r 38), côté moteur : à ± 30 selon l'axe radial, à r 30. Groupe `delta_bouchon_huile` (sur le pivot, 50 vers
  +t, temps 1).
- **Fixation du bras supérieur** ([ABB-MAN] § 3.5.2, p. 134 ; § 4.3.4, p. 176-178) : six vis M6 × 40 de classe 12.9 par bras, avec rondelle 6,4 × 12 × 1,6, 11 N·m, sous un cache en plastique
  (« VK-cover »). **Lu** : nombre, taille, classe, couple, rondelle. **Déduit** : cercle de perçage de r 19,5 sur la face extérieure du moyeu (la figure n'est pas cotée) ; cache de Ø 57 × 9,5 (il
  recouvre les têtes, hautes de 7,6), de la couleur du moyeu (le premier essai, en noir, faisait une tache). La tige de 40 traverse tout le moyeu (40) et arrive à la bride du réducteur. Tout
  tourne avec le bras. Groupes `delta_vis_bras` (95 vers −t, temps 0) et `delta_cache_vk` (150, temps 0). **Bride et bague d'étanchéité** (p. 178, repères A et C) : posées autour du moyeu, contre le
  réducteur (bague r 32,2 à 35,5, bride r 35,5 à 41, 3,8 d'épaisseur, déduites) ; elles partent avec le réducteur (25 vers −t, temps 1). **Non dessinées** : les deux vis M6 × 20 de la bride (4 N·m,
  Loctite 243) : entre le moyeu (r 32) et le bord du réducteur (r 38) il reste 6 mm, pour une tête de Ø 10 (collerette de 13,6) ; tailles réelles gardées, donc pas de vis. **Réexaminé
  le 2026-12-10** sur la fig. p. 178 (xx0700000601) : elle montre la bride (C) comme un anneau à pans, la bague (A) devant, le joint plat (D) derrière, et une seule vis (B) en éclaté, couchée à la
  horizontale, vers un trou du bord de la bride ; ni l'angle des deux vis, ni leur cercle ne sont lisibles ou cotés. Les placer ailleurs (une autre position angulaire) ne règle
  rien : sur toute la couronne les têtes tomberaient dans les mêmes 6 mm, et à r 44 (sur des oreilles inventées) la tige se visserait dans le vide, le carter du RV de l'atelier s'arrêtant à r 38.
  Rien n'est donc dessiné, plutôt que des vis sur des oreilles inventées.
- **Fixation du robot** ([ABB-MAN] § 2.4.5, p. 62-65, fig. p. 64 ; vis M12 de 70 N·m) : le robot réel pend à trois vis M12 (cercle de R 370) qui traversent la platine du cadre du client
  (« 20 +5/0 ») sous une rondelle d'étanchéité caoutchouc / métal, et se vissent dans trois bossages de sa base ; la longueur des vis « dépend du cadre » (M12 × 50 à la p. 62, M12 × 70 en inox à la
  p. 65). L'atelier le tient par une **seule patte** posée contre la poutre basse du portique, sur 5 mm. Choix : deux platines de 20 (comme la cote du manuel), 100 × 43, posées sur la patte au
  ras de la poutre (leur dessus est à z 100, comme le dessus de la poutre, qui dépasse la patte de 20 : l'épaisseur de la figure les met de niveau), de part et d'autre du câble de la baie qui monte le long de la
  poutre ; une vis M12 × 50 traverse chacune (rondelle d'étanchéité Ø 24 × 2,4, tête de 18 sur plats × 7,5) et se visse de 27 mm dans la patte. Raison : la vis verticale à travers une platine est
  la construction de la figure ; une vis horizontale à travers la poutre (70 mm : aucune prise) aurait eu sa tête sur la face arrière, invisible, et se serait retrouvée suspendue dans l'inspecteur,
  qui n'a pas de portique. **Déduit** : les platines elles-mêmes (le cadre est celui du client dans le manuel ; ici elles sont soudées à la poutre), leur 100 × 43, la prise de 27, le nombre de
  vis (deux au lieu de trois). **Non dessinés** : la rondelle de montage (12,5 × 24 × 6,5) et le joint en EPDM (24,4 × 35 × 3) de la fig. p. 64 : ils tombent entre la platine et la patte, qui se touchent.
  Groupes `delta_platine_cadre` (fixe) et `delta_vis_m12` (170 vers le haut, temps 0).
- **Connecteurs des moteurs R3.MPi (puissance) et R3.FBi (codeur)** ([ABB-MAN] § 4.3.10, p. 195-197 : « Disconnect the motor connectors, R3.FB1-3 and R3.MP1-3 » ; fig. p. 225, faisceau :
  repères C à J, prises R3.MP1 à 4 et R3.FB1 à 4). **Lu** : un connecteur de puissance et un connecteur de codeur par moteur d'axe 1 à 3 ; au bout du faisceau, la prise de puissance est un
  capot rectangulaire à levier, celle du codeur un petit capot plat à deux vis, du genre D-sub, avec un manchon. **Déduit** (le manuel ne cote rien) : tout le reste. Place : le dos du servomoteur (y = 106,5 du
  pivot), la puissance à z = 8 (embase : platine 36 × 22 × 3 à quatre vis M3, boîtier 28 × 16 × 6 ; prise : capot 32 × 24 × 20 posé sur la platine, levier de 26 × 16, manchon conique de Ø 18 à 10,4 sur 13) et
  le codeur à z = −13 (embase : platine 26 × 12 × 3 et coque 17 × 7 × 8 ; prise : capot 21 × 17 × 11, deux vis imperdables de Ø 3,4, manchon de Ø 9,6 à 4,8 sur 10). Les deux tiennent dans le dos carré du
  moteur (±21), au-dessus de son bornier. Câbles : la gaine de puissance (Ø 10) naît dans le manchon (t = 146, z = 8), monte vers le capot et entre par son presse-étoupe (le tracé s'arrêtait
  avant à t = 100, au cœur du dos du moteur, et ne suivait pas le rayon de base : il le suit maintenant, et reste identique à Rb = 200) ; celle du codeur (Ø 4) naît dans le manchon du codeur et se perd dans
  la gaine de puissance au premier point montant (t = 162, z = 22), comme sur un faisceau réel. Les prises sont dans un repère jumeau du pivot, posé sur `root` : elles ne suivent pas le moteur
  quand il s'écarte (les connecteurs sont débranchés) ; les embases sont accrochées au groupe du servomoteur, donc le suivent. Groupes `delta_embase_puissance`, `delta_embase_codeur`,
  `delta_prise_puissance`, `delta_prise_codeur` (quatre fiches). Matières : grise pour les capots (`gaineG`, plastique, hors de la liste « verre » : opaque dans l'écorché), aluminium moulé
  (`accent`) pour les embases, acier pour le levier et les vis. Sur le robot, ces connecteurs sont dans la base, sous le couvercle ; l'atelier a ses moteurs dehors, donc ses connecteurs aussi.
- **Bras supérieurs en fibre de carbone** ([ABB-MAN] p. 254 : « Upper arms, tube bars : carbon fiber »). Le longeron de l'atelier est une plaque extrudée (`slabXZ`), dont les coordonnées de texture
  sont en mm dans le plan de la forme : la texture des tiges (stries en 512 × 8, prévues pour un tube) n'y convient pas. `carbonTissuTex()` (juste avant `buildDelta`) dessine à l'exécution, sans
  fichier embarqué, un tissu sergé 2×2 : tuile de 16 × 16 mèches de 16 px, mèche de 2,8 mm (tissu 3K courant : **déduit**), soit 44,8 mm par tuile, `repeat = 1 / 44,8`. Le sergé a une période de quatre mèches, qui divise
  la tuile : les raccords tombent sur des bords de mèche, sans couture. Contraste faible (mèches de 19 à 45 sur 255, résine à 10), la chaîne (le long du bras) un peu plus brillante que la trame, ce qui dessine
  la diagonale ; chaque mèche a un dos arrondi et s'assombrit là où elle passe sous sa voisine. Matière `M.carbonTissu` (physique, vernis : `clearcoat` 1, rugosité du vernis 0,05, rugosité 0,42), créée à côté de
  `M.carbon` dans le bloc des matières de `09_scene.js` : c'est la **seule ligne ajoutée hors de `piecesDelta` et `buildDelta`**, parce qu'une matière doit exister dans `M` pour avoir son double fantôme
  (`MD`) et suivre Schéma, projecteur et écorché (celui-ci la garde opaque, comme les tiges). Anticrénelage : mipmaps et anisotropie ×8 ; à distance normale le tissu se fond en gris sombre,
  sans moiré (voir `captures/2026-12-10_etape7_delta/`).
- **Vue éclatée** : les vis sortent d'abord (temps 0 : vis du capot, vis des blocs, vis M12, vis du bras avec leur cache, qui partent à 150 de la face du moyeu), puis le capot, les bouchons, la
  bague et la bride (temps 1) ; les embases des connecteurs suivent le servomoteur (temps 1), puis son capot arrière (114 mm, temps 2), alors que les prises restent sur le faisceau. Dans l'écorché les nouvelles pièces suivent le traitement du Delta : matières de la liste « verre » (peinture, caoutchouc, plastique) en verre à 30 %, visserie
  en acier opaque. (Depuis le 2026-12-21, l'écorché du Delta est en coupe : § 7.)
- **Contrôles** (`outils/modeles/test_scene_delta.py`, 8 tests dans Chromium) : nombre de pièces de chaque fiche (les 15 de l'étape 7, avec les connecteurs) à Rb = 200, 120 et 300 (le modèle se reconstruit sans erreur) ; les douze vis du
  capot à 68 ± 0,05 du contour, à égale distance, tournées de 120° elles retombent sur elles-mêmes ; les vis M10 dans le cercle de leur oreille, hors de la collerette ; les vis M12 dans la patte,
  sur les platines, platines posées sur la patte et contre la poutre. **Balayage** : sur 766 postures acceptées par `DELTA.poseErr` (grille de 10 valeurs de θ de −40° à 95°), la distance de chaque
  point des tiges, rotules, bras (boîte conservatrice) et de la plateforme (sphère de r 80) à chaque pièce nouvelle reste positive ; jeux les plus faibles : collerette et joint torique 44,5 mm,
  capot et vis 52 mm, vis M10 15,8 mm, bouchons 21 mm, vis M12 334 mm, cache et vis du bras 5,0 mm (le plat du bras est à 15 de l'axe, le cache commence à 20), bride 1,2 mm (le plat du bras est à
  15, la bride commence à 16,2), connecteurs 76 mm, câbles des moteurs (sommets des tubes, moins un demi-pas de 4 mm) 96 mm. Aucune des nouvelles pièces n'entre dans un volume que `DELTA.paramErrors` contrôle ou que le portique occupe.
  Deux tests de plus : les connecteurs (embases posées sur le dos du moteur, à y = 106,5, dans le carré de ±21 du dos ; prises posées sur elles, à 3 mm ; câbles qui naissent dans leurs manchons et se rejoignent) et le
  carbone (les trois bras portent la matière `carbonTissu`, texture carrée, répétition 1 / 44,8, vernis).
- **Pas fait** : l'axe 4 et la carte SMB (hors périmètre) ; les deux vis M6 × 20 de la bride (voir plus haut : réexaminées, toujours non dessinées), la rondelle de montage et le joint EPDM des vis M12 ; [ABB-PS] (guide de
  produit, R350 / R398 et 70 N·m, § 1.3.3, p. 21 à 23) : **trois** essais de téléchargement (matheo.ulg.ac.be, 60 s puis 100 s de délai, connexion refusée) ont échoué ; ces trois valeurs restent celles de
  `docs/NOMENCLATURES.md` § 4.1, non revérifiées.

### Delta : blocs moteur + réducteur ABB, capot haut (étape 7, 2026-12-11)

> Mis à jour le 2026-12-21 (section suivante) : `deltaPlancher`, `deltaCapotCoque` et `deltaCollerette` sont devenus `deltaFonte` et `deltaCapot` ; la pose des blocs, le contour du capot, les arcades, les fentes et les trous du plancher n'ont pas changé.

Remplace, dans la section précédente, le réducteur RV et le servomoteur séparés, les vis M10 sur les oreilles, les bouchons d'huile, la bride et la bague du bras et
les embases des connecteurs : tout cela est maintenant dans le **bloc moteur + réducteur** des axes 1 à 3 de l'IRB 360 (organe `bloc_abb`, fiche
`outils/modeles/specs/bloc_moteur_reducteur_abb_irb360_axes13.json`, générée par `specs/generateurs/bloc_moteur_reducteur_abb_irb360.py` ; références du manuel :
« Motor and Gear unit ax 1-3 » 3HAC028017-001, moteur 3HAC023938-001). Choix du 2026-12-10 : un capot haut comme celui de l'IRB 360, qui coiffe les trois
moteurs. Code : `DELTA_BLOC`, `deltaBati`, `deltaPlancher`, `deltaCapotCoque`, `deltaCollerette` (juste avant `piecesDelta`), `buildDelta`, `piecesDelta` ; l'écorché anime le
train (`ecoOrgane`, famille `bloc`). Rien ne change dans `DELTA` ni `DELTA_SITE` : MGD, MGI et contacts sont ceux d'avant.

- **Pose du bloc** : l'axe de sortie du bloc est l'axe du bras, la face de sa bride de sortie contre le moyeu (t = 20) ; roulis de 90° : le moteur, parallèle à l'axe,
  est couché au-dessus du bras (axe du moteur à 145,25 mm de l'axe de sortie, z ≈ 145). Le carter de fonte descend sous le bâti, autour de l'axe du bras (R 80).
- **Échelle** : k = min(1, Rb / 200), le bloc mis à l'échelle autour de la face de sa bride. À taille réelle, trois blocs se touchent sous Rb ≈ 165 mm (jeu entre blocs voisins :
  12,9 mm à Rb = 170, 56,3 à 200) ; le curseur descend à 120. À Rb = 200 (l'atelier par défaut, et le rayon d'axe de l'IRB 360 à ± 3 mm, fig. p. 59), k = 1.
- **Capot** ([ABB-MAN] § 4.3.1, fig. p. 165 : le couvercle de la base est un disque de Ø 700 tenu par douze vis). Entre les bras, c'est un disque qui contient les pièces
  hautes des trois blocs (moteurs, prises, câbles, siège des vis) à 18 mm (12 de jeu, 6 de paroi) : Ø 741 à Rb = 200 (**déduit**). Entre les bras rien ne monte au-dessus de
  z = 0 (carte des hauteurs des pièces mobiles, toutes les postures au pas de 5°), le disque y a sa place. Au-dessus de chaque bras, il s'échancre : la paroi reste sur
  le plancher (elle ne passe la fente que sous l'arcade, à 88 mm de l'axe du pivot) et la collerette s'écarte des tiges, qui passent jusqu'à |t| ≈ 110 au-dessus de
  z = 60. Le contour se calcule rayon par rayon : au plus le disque, en deçà de ces limites, au moins l'enveloppe vraie des blocs ; une ouverture (profil circulaire
  de rayon 40, pente au plus 0,7) en arrondit les creux et les bosses. Forme en trois lobes : **déduite**. Deux essais écartés : un contour qui épousait les blocs
  (un hexagone allongé qui faisait boîte), puis le disque entier (la collerette passait 5 mm dans le chemin des tiges, et la paroi au-dessus de la fente portait à faux).
  Paroi de 6, congé de 16 vers le dessus plat (z = 268 : prises jusqu'à z ≈ 235, câbles jusqu'à 253).
  **Arcades** : au-dessus de chaque bras, la paroi s'ouvre (demi-largeur 46, coins de r 14) jusqu'à la hauteur du bras levé à la butée basse (θ = −40° : le dessus du
  longeron est à z ≈ x·tan 40° + 28 / cos 40°), plus 12 de jeu : z ≈ 122 à Rb = 200 (**déduit**). La collerette (z 84,5 à 88,5, débord 22) est en trois tronçons, arrêtés 10 mm
  avant chaque arcade ; quatre vis à collerette M6 × 20 par tronçon, à égale distance, à 8 mm de la paroi (douze en tout, comme le manuel) ; le joint torique creux court sous
  chaque tronçon, à 16,5 mm de la paroi. Trappe de visite, anneaux de levage, plaque constructeur : sur le capot.
- **Plancher** (le bâti, z de 40 à 80, arêtes adoucies de 8 comme avant) : le disque du capot élargi de 24, uni à la patte du portique ; il contient les oreilles et la patte que
  contrôle `DELTA.paramErrors`. Au droit de chaque bras, une **fente** part du bord de la plaque d'origine (enveloppe des oreilles) : demi-largeur 42 jusqu'à x = 88 du pivot, puis
  1,6 mm de plus par mm (145 au plus) : elle suit la place que prennent le bras et les tiges (carte des hauteurs). Une **ouverture** par bloc, où passe son carter (|x| ≤ 86 k + 4, t de
  20 + 61 k à 20 + 141 k). À petite échelle, d'autres pièces du bloc descendent dans l'épaisseur du plancher : le dessous du moteur (z = 113 k, sous k = 0,743) et les
  oreilles hautes du pied (z = 105 k, sous k ≈ 0,95) ; l'ouverture s'étend alors en gradins (étroite au droit du moteur, pour ne pas rejoindre celle du bloc voisin).
  Formes **déduites**.
- **Siège des vis M10** : un voile vertical venu de fonte avec le bâti, derrière le pied du bloc (t de 20 + 140 k à 20 + 165 k, enveloppe de quatre cercles de r 17 k autour des
  oreilles du bloc). Les quatre vis M10 × 30 du bloc (dans son modèle, tête sur l'oreille du pied, rondelle ISO 7089) y entrent de 20 mm : aucune ne finit dans le vide.
- **Fixation du bras** : six vis M6 × 40 sur un cercle de Ø 48 (**déduit**), dans la bride de Ø 70 de l'arbre de sortie du bloc ; cache VK de Ø 61 × 9,5 (**déduit**). La bague
  d'étanchéité est le joint à lèvre du bloc ; la bride de l'ancien réducteur et ses deux vis ne sont plus dessinées.
- **Connecteurs R3.MPi / R3.FBi** : les embases sont dans le modèle du bloc, sur le dessus du bloc arrière du moteur (platine et corps rectangulaires, comme les prises de la
  fig. p. 225 ; puissance côté intérieur, codeur côté extérieur). Les prises les coiffent (capot de puissance 38 × 24 × 20 à levier, capot du codeur 30 × 16 × 14 à deux vis
  imperdables, **déduits**) ; elles sont dans un repère jumeau du pivot, à l'échelle du bloc : dans la vue éclatée, le moteur s'en va et les prises restent sur le faisceau.
  Les câbles montent au-dessus du moteur, passent vers l'intérieur et redescendent dans le boîtier de jonction, sous le capot ; les trois presse-étoupes des câbles des moteurs
  n'ont plus lieu d'être. Le câble de la baie sort par la paroi arrière (presse-étoupe à z 114).
- **Train d'engrenages dans l'écorché** : le capot et les carters du bloc passent en verre ; l'arbre du moteur et son pignon Z1 = 16, l'arbre intermédiaire (roue Z2 = 90, pignon
  Z3 = 13), la roue Z4 = 66 et l'arbre de sortie tournent chacun sur son axe, **aux rapports vrais** (28,56 entre le moteur et le bras) : avec des rapports ralentis, comme ceux
  des autres organes, les dentures ne resteraient pas en prise. Contrôlé par le test intégré « Bloc ABB du Delta : les deux étages d'engrenages droits en prise ».
- **Poids des fichiers** : le modèle du RV sort du registre (il n'est plus posé dans aucun robot ; le labo du RV est procédural, il reste) ; le bloc entre dans le fichier autonome
  en finesse 1 (22,88 Mo de modèles, plafond 24,5). Sur le site, le bloc est lu au départ (le carter se voit sous le bâti) : en finesse 2 il portait le départ à 50,71 Mo ; il y était en
  finesse 1. Depuis les GLB compacts (2026-12-21) et la finesse 2 à 0,01 mm de corde (2026-12-23), le départ reste sous 35 Mo ; atlas de 2048 px (`atlas_site`).
- **Contrôles** (`outils/modeles/test_scene_delta.py`, 9 tests dans Chromium) : pièces de chaque fiche à Rb = 120, 200 et 300, pose des blocs sur l'axe des bras ;
  douze vis du capot à 8 ± 0,3 mm de la paroi, trois tronçons, arcades entre z 100 et 210 ; prises sur les embases, câbles jusqu'au boîtier ; pièces fixes à trois rayons
  de base (portique à 184 mm au moins de tout, rien d'un bloc dans la paroi du capot ni dans l'épaisseur du plancher, hors les tiges des vis M10 qui entrent dans le siège).
  **Balayage** au pas de 5° (18 163 postures acceptées, un nuage de points tous les 4 mm sur les pièces fixes) : jeux les plus faibles capot 13,2 mm, plancher 9,9, blocs
  15,0, vis du capot 33,9, bride de sortie 5,0 (elle tourne avec le bras ; seuil 5), oreilles de la plaque d'origine 0,6 (marge de `DELTA.paramErrors` : −2).
  Les aides de lecture (rapporteur, axes du mode Schéma, matière de base) ne comptent pas.
- **Pas fait** : la forme réelle du couvercle de l'IRB 360 hors de son diamètre (le manuel ne montre que le dessus) ; les bouchons d'huile du bloc (les deux bouchons de la
  fiche sont dans le modèle du bloc, sous le capot, mais non vérifiés sur une figure cotée).

### Delta : pièces au niveau de l'IRB 360, écorché en coupe (2026-12-21)

Reprend toutes les pièces dessinées en code du Delta, d'après les figures de [ABB-MAN] (3HAC030005-001 rév. AD) : fig. p. 108 à 110 (barres et rotules), p. 117 (ressort),
p. 176 (bras, panneau de connecteurs), p. 185 (plateau), et p. 254 pour les matières. Le manuel ne cote aucune de ces pièces : **toutes les cotes ci-dessous sont DÉDUITES**, sauf mention
contraire, et tiennent dans les volumes que contrôle `DELTA.poseContacts` (`DELTA_SITE` : moyeu r 32 × 40, longeron r 28 à 20 × 30, chape r 11, barre r 5,5, plateau). `DELTA`, `DELTA_SITE`, le MGD, le MGI
et les contacts n'ont pas changé. Code (`src/app/09_scene.js`) : `deltaFonte`, `deltaCapot`, `deltaBras`, `deltaAxe`, `deltaTige`, `deltaRessort`, `deltaPlateau`, `piecesDelta`, `buildDelta`.

- **Bras supérieur** : trois pièces au lieu d'une plaque extrudée. *Moyeu* d'aluminium Ø 64 × 40, à lamage Ø 60 × 11 où sont les six vis M6 × 40 (**lu**, p. 176-178), sous un cache embouti
  qui affleure. *Tube* de carbone fuselé (paroi 2,6), tissu posé en mm, le tour ajusté à un nombre entier de tuiles. *Tête de coude* d'aluminium, alésage Ø 17. Le tube est collé sur deux tenons creux
  de 26. Les vis traversent le fond du moyeu (29) et entrent de 9,4 dans les taraudages de la bride de sortie du bloc (six M6 sur Ø 48, 14 de profondeur). Avant, le longeron plein passait à travers
  les vis (3 039 mm² par bras) et le moyeu (9 475 mm²).
- **Dégagement sous le coude** : sur les 18 163 postures permises (pas de 5°), l'angle entre bras et avant-bras descend à 14,2° (trois bras à θ = −40°). Le ressort des rotules, à 36 mm du coude, y
  entrait dans le longeron ; la tête de coude est entaillée jusqu'à 0,8 mm sous l'axe du bras, sur 24 mm, pour le laisser passer.
- **Axes à deux billes** (fig. p. 110 et 185) : acier, deux collets, billes Ø 17. Ils tournent le long de la direction tᵢ du bras ; même entraxe (`DELTA_W` = 80) au coude et au plateau.
- **Barres d'avant-bras** (« tube bars : carbon fiber », p. 254) : tube Ø 11, chapes collées, aplaties sur le côté ; la bague blanche (« bearing ring », 3HAC028087-001, **lu**) prend la bille par l'intérieur du
  parallélogramme. Elle porte sur la bille ; rien ne la retient de l'autre côté, sinon les ressorts, comme sur le robot réel.
- **Ressorts** (§ 3.3.9, fig. p. 117 : crochets, ressort, soufflet, **lu**) : deux par avant-bras, à 36 mm des billes, crochets de 2,2 sur les ergots des chapes, soufflet Ø 12,8. Dans l'écorché le
  soufflet reste en verre et laisse voir le ressort.
- **Plateau mobile** (fig. p. 185) : pièce moulée de 11, bords creusés entre les bras, trois ajours, moyeu Ø 40, trois bossages Ø 15 où passent les axes. Dessous, centrage Ø 17,6 et trois taraudages M4 pour l'outil ;
  dessus, le raccord du tuyau de vide. Rien ne descend sous z = −6 : le point piloté est le centre de la plaque.
- **Bâti** : une seule pièce de fonte. Contour arrondi de 3, lobes allégés de 26 sous le capot, sièges des vis M10 raidis de deux nervures, taraudages M6 et M12 modelés, gorge du joint torique (8,4 × 4,4 : le
  joint Ø 6 y est écrasé à 4,4). Avant, les voiles étaient noyés dans le plancher (16 400 mm² par bras) et les vis dans la matière.
- **Capot** : une seule coque fermée (paroi, dessus percé d'un regard de Ø 80, bossages, collerette percée). La **collerette** (z 80 à 86, débord 22) s'arrête où le plancher la porte encore : 64 mm avant le
  bord d'une arcade à Rb = 200, 34 à 120, 76 à 300 (calculé dans `deltaBati`) ; elle passait jusqu'à 10 mm au-dessus du vide de la fente. Le joint torique est à 16 mm de la paroi. Rondelles et joints des vis : Ø 12
  comme une rondelle M6 ISO 7089. Regard : Ø 108, six M4. Anneaux de levage : **DIN 580, M10** (Ø 45 dehors, 25 dedans, 45 de haut, embase Ø 25).
- **Panneau de connecteurs** (fig. p. 176, **lu** : une platine à quatre vis au bord de la base, avec R1.MP, la prise du client, le vide et l'air). Ici à l'arrière du capot, vers le portique ; le câble de la baie va du
  boîtier de jonction au dos du panneau, puis de sa prise à la poutre, posé sur la patte. Il traversait la paroi du capot et la fonte (1 692 mm²).
- **Boîtier de jonction** : couvercle vissé, trois presse-étoupes M16 et trois M12 sur le dessus (LAPP SKINTOP MS-M, comme sur le 2R) ; un presse-étoupe par câble. Prises R3.MP et R3.FB creuses, qui coiffent les embases du bloc.
- **Kit de vide** ([ABB-MAN] § 4.3.15, p. 215 : le tuyau va de la base au raccord du plateau) : toujours monté, et non plus seulement avec la ventouse. Il n'est pas dans l'inspecteur, où les pièces s'écartent.
- **Écorché en coupe** : § 7.
- **Inspecteur** : au repos, les arbres du bloc sont à l'angle vrai de l'axe (`mecaApply`) ; à 30°, les taraudages de la bride de sortie étaient décalés de 30° des vis du bras.
- **Mesures** (`outils/audit/`, site, posture de l'inspecteur) : 413 → 277 maillages, 621 250 → 616 718 triangles, organes compris. Les recouvrements entre pièces dessinées allaient
  jusqu'à 16 400 mm² (voile × plancher), 9 475 (longeron × moyeu), 3 900 (capot × joint), 3 039 (longeron × vis), 2 351 (bâti × M12), 1 692 (bâti × câble), 1 325 (prise × embase). Il reste les vis
  de bras dans leurs taraudages, percés au Ø 5 de l'avant-trou (1 253 mm² : les filets en prise, sur 9,4), et des contacts de moins de 60 mm² : câbles serrés dans leur presse-étoupe, cols des axes dans
  leurs billes. Les autres lignes du rapport sont dans l'organe `bloc_abb` (vis du couvercle, bouchons).
- **Contrôles** (`outils/modeles/test_scene_delta.py`, 10 tests) : les vis fondues en un seul maillage sont comptées et placées d'après leurs sommets ; les ressorts entrent dans le balayage (cylindre de r 10,6 d'une barre à
  l'autre) ; panneau, regard, anneaux, presse-étoupes et
  kit de vide sont contrôlés avec les pièces fixes. Jeux les plus faibles sur 18 163 postures : 13,2 mm au capot, 15,0 aux blocs, 20,6 au plancher, 5,0 à la bride de sortie (qui tourne avec le bras), 14,5 au kit
  de vide, 0,6 aux oreilles d'origine (marge admise : −2).
- **Pas fait** : l'arbre télescopique de l'axe 4 et la carte SMB (le Delta de l'atelier n'a que trois axes) ; la rondelle de montage et le joint EPDM des vis M12 (p. 64), toujours sans place entre la platine et la patte.

### SR-3iA et 3R : gaine extérieure, dos du socle, rehausse, prises du capot (2026-12-21)

Fait par la scène (`src/app/09_scene.js`), sur les deux livraisons ; la chaîne retire de la CAO ce qui est refait (`sans_habillage`). Au 3R, les cotes sont celles du SR-3iA × 0,75 : **déduites**.

- **Gaine extérieure** (`gaineSR`, `presseEtoupeSR`). [FANUC-SR] fig. 1.2 (a) et 3.3 (a) : une gaine **lisse** (φ 20 : lu sur la CAO), avec une spirale de protection contre le pliage à chaque bout, et un presse-étoupe à
  six pans au toit du coffret et au dos du capot. La CAO du SR-3iA dessinait des anneaux sur toute la longueur, coupés en deux au sommet. **Déduits** : le presse-étoupe de 34 sur plats (joint, embase, écrou-chapeau ; la spirale est moulée
  avec l'écrou, comme aux presse-étoupes à spirale du commerce), les 11 tours au pas de 9,5 mm, l'inclinaison de 30° vers l'arrière au capot. Mouvement : fil de longueur constante (20 tronçons), raide, tangent aux deux presse-étoupes,
  relâché à chaque pose. Longueur à 2 % près et rayon de courbure d'au moins trois rayons de gaine sur toute la course : `test_gaine_exterieure_de_longueur_constante` (`test_scene_r3.py`). La gaine n'est jamais coupée en écorché.
- **Dos du socle** (`dosSocleSR`). [FANUC-SR] fig. 5.2 (b), vue A, fig. 2 (a) et § 7.2.3 : une seule entrée de câble par presse-étoupe (le câble de la baie), une borne de terre M4, les entrées d'air AIR1 (φ 6), AIR2 et AIR3 (φ 4). Le
  SR-3iA n'a **pas** de connecteur circulaire à cet endroit : la nomenclature en annonçait, à tort. Tube bleu sur AIR1, bouchons sur AIR2 et AIR3 (options). **Déduits** : le tracé du câble (rayon de cintrage 60), les colliers, le
  passe-câble dans l'établi, le fil de terre vert et jaune (couleur : IEC 60445), le texte des repères.
- **Prises du dessus du capot** (`prisesCapotSR`). [FANUC-SR] fig. 5.2 (b) et tab. 5.2 (a) : prise d'outil ronde à douze contacts, quatre sorties d'air φ 4, une φ 6, bouton de desserrage du frein J3 (fig. 3 (a)). Places lues sur la figure
  et ramenées sur le panneau de la CAO, dont le dessus est bombé : **déduites**. Le 3R n'a que la prise ronde.
- **Rehausse du SR-3iA** (`rehausseScara`). Ce n'est pas une pièce FANUC (l'atelier demande Z0 = 300) : piètement mécanosoudé **déduit**, comme les embases d'intégrateurs : semelle de 20, tube carré 150 × 150 × 8 (EN 10210-2, rayon
  extérieur 1,5 t), platine de 20, quatre goussets de 8 grugés au passage des cordons, cordons d'angle de 5 mm (3,5 aux goussets), quatre vis H M12 (ISO 4017) sur rondelles (ISO 7089), plaque constructeur et triangle d'avertissement.
- **Tige du SCARA dans le fichier autonome** : gorge hélicoïdale et cannelures creusées dans la maille (`tige_cannelee`), à la place de la CAO dont la gorge se lisait comme un filet peint.
- **Appuis** : le coffret s'arrête à la face arrière du fût (la CAO l'enfonçait de 4 mm) et le capot de l'axe 1 se pose sur le toit du bras 1.
- **Occlusion cuite** (`plancher_ao`, `adoucir_ao`) : l'occlusion est calculée dans une seule posture. Elle noircissait la tige sous le nez du bras 2 et laissait des traînées sur les carters ; elle est bornée à 0,82 sur la tige et à 0,72
  sur les peintures (**choix de rendu**, non une mesure).
- **Pas fait** : les tubes d'air entre la gaine et les raccords du capot ; la bague d'arrêt et les colliers dans la gaine ; l'enroulement réel du câble dans le coffret, que FANUC ne publie pas.

## 7. Écorché en coupe (2026-12-10)

L'écorché des trois robots FANUC (SR-3iA, sa réduction à 0,75 du Plan 3R, LR Mate 200iD) ne passe plus les carters en verre : il les coupe
(`src/app/09_coupe.js`). Le bras 2R et le Delta, dessinés en code, sont coupés de même depuis le 2026-12-21 (leurs pièces sont vraiment pleines
ou creuses : la section est la vraie, sans paroi supposée). Le Schéma reste translucide ; le projecteur des leçons garde ses doubles atténués.
- **Le plan** : un par segment, qui contient l'axe principal du segment (`COUPE` : un point et une direction dans son repère) et fait face à la
  caméra. La moitié tournée vers la caméra disparaît, et le plan suit la caméra à chaque image (`coupeSync`). Les ombres sont coupées aussi.
- **Ce qui est coupé** : les pièces des modèles des robots (`glbPiece`) et les petites pièces posées sur les carters (vis du capot, bouchons de
  graissage, vis du couvercle J2, repères de calage). Les organes et la gaine annelée des câbles restent entiers, et opaques.
- **Delta** : le bâti et le capot sont coupés par un plan vertical qui contient l'axe du robot, les carters des trois blocs par l'axe de leur bras, et chaque
  bras par son propre plan (`userData.coupeAxe` : il suit le bras). Les barres, les rotules, la plaque et les câbles restent entiers ; seul le soufflet
  des ressorts passe en verre. Section des tubes : gris foncé (`COUPE_CARBONE`).
- **La section** (face arrière vue par la coupe) :
  - carter de fonderie que la CAO dessine plein : bande de paroi en aluminium brut, de 3,2 mm (2,4 mm à 0,75), la même que dans l'inspecteur
    (§ 6, déduite), puis l'intérieur de fonderie brut, mat, plus sombre à mesure qu'on s'éloigne de la coupe (couleur déduite) ;
  - capot creux du bras 2 (site) : la coque réelle, sa section en résine ;
  - autres pièces : toute la section, de la couleur de la matière, éclaircie.
- La CAO assemble des solides qui se touchent : deux faces confondues, l'une vue de face, l'autre de dos, moiraient. La face de dos est avancée
  d'un cheveu (`gl_FragDepth`, comme `polygonOffset`) : la paroi l'emporte.
- **Limite** : quand le plan rase une paroi courbe (dessus du bossage J1 du bras 1, vu de haut), la bande de paroi s'étale en une plage claire.
  Une vraie paroi (étape 7 : socle, bras 1) la supprimera.

## Sources

Documentation et brevets consultés :
- Réducteur harmonique (modèle Blender) : Harmonic Drive LLC, [Component Sets CSG/CSF](https://www.harmonicdrive.net/_hd/content/documents/CSG-CSF_Component.pdf) (fig. 040-1 et 040-3, tableau 041-1 ; graisses p. 016, protection p. 028) et [Gear Units CSG/CSF](https://web.archive.org/web/20250215092337/https://www.harmonicdrive.net/_hd/content/documents1/CSG-CSF_GearUnits.pdf) (fig. 128-1, tableau 129-1) ; épaisseurs de la flexspline : brevet Harmonic Drive [US5269202](https://patents.google.com/patent/US5269202A/en). Profil des dents (2026-12-09) : profil « S » des brevets Harmonic Drive Systems [US 4 823 638](https://patents.google.com/patent/US4823638A/en) et [US 7 694 607](https://patents.google.com/patent/US7694607B2/en) (têtes des deux roues homothétiques de rapport ½ de la trajectoire des dents en crémaillère, κ = 1 ; `outils/modeles/blender/denture_s.py`) ; contrôlé sans interférence pendant tout le passage d'une dent, jeu entre flancs ≥ 0,1 mm, en prise sur 1,47 mm au grand axe, 0,1 mm au-dessus des têtes au petit axe (`outils/modeles/test_organes.py`). Graisse : Harmonic Grease SK-1A, standard pour la taille 20 au rapport 30 (tableau 016-5), « jaune » (tableau 016-4), posée là où la fig. 048-2 la demande : fond des creux des deux dentures, entre les billes du roulement souple. Non donnés par le catalogue, déduits et signalés dans le script : pieds des dents, jeux (0,25 mm par dent, 0,12 module au fond), dépouille de tête (0,08 module), épaisseur et teinte de la graisse, épaisseurs, roulements internes, visserie.
- Articulations de cobot (moteur sans carcasse, Harmonic Drive, frein, double codeur, arbre creux) : [EP4048487B1](https://patentimages.storage.googleapis.com/fe/7f/d3/6fce9650ab32ab/EP4048487B1.pdf), [US 12,246,445](https://patents.google.com/patent/US12246445), [US 12,138,784](https://patentsgazette.uspto.gov/week46/OG/html/1528-2/US12138784-20241112.html), [catalogue Honpine](https://pdf.directindustry.com/pdf/suzhou-honpine-precision-industry-co-ltd/collaborative-robot-harmonic-joint-module/4614476-1128603.html), [Kollmorgen et Universal Robots](https://kollmorgen.com/sites/default/files/2024-11/Kollmorgen%20Motors%20Drive%20the%20Lightweight%20Helpers%20of%20Universal%20Robots_RevB_en.pdf), [manuel de maintenance UR](https://www.universal-robots.com/manuals/EN/PDF/Shared/service-manual_ur-series/Service_Manual_UR-Series_en.pdf).
- Réducteur RV : [Nabtesco, principe des réducteurs cycloïdaux](https://www.nabtesco.de/en/service/faq/technologies/functional-principle-of-cycloidal-gears), [Nabtesco, série RV](https://www.nabtesco.de/en/products/series/rv), [brevet réducteur à broches pour robot](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10767733), [écart technique RV / Harmonic](https://zanerobotics.substack.com/p/the-technical-gap-in-chinese-robot).
- Poignets 6 axes : [WO1997049529A1](https://patents.google.com/patent/WO1997049529A1/en), [EP0648583B1](https://data.epo.org/gpi/EP0648583B1), [US 4068536](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4068536), [module de poignet à Harmonic Drive](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4579016), [US5178031A](https://patents.google.com/patent/US5178031).
- Équilibreur KUKA : [spécification KR QUANTEC prime](https://www.scribd.com/document/620524113/Spez-KR-QUANTEC-Prime-En) (copie tierce).
- SCARA : [entraînement de SCARA](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9399288), [vis à billes cannelée](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11660743), [mécanisme linéaire de SCARA](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12479086).
- Delta : [ABB IRB 360](https://www.abb.com/global/en/areas/robotics/products/robots/delta-robots/irb-360), [manuel Clemson, robots Delta](https://opentextbooks.clemson.edu/me8930/chapter/delta-robots-and-their-applications-to-manufacturing/), [engineering.com](https://www.engineering.com/story/the-what-why-and-how-of-delta-robots), [Wikipédia](https://en.wikipedia.org/wiki/Delta_robot).
- Servomoteurs et codeurs : [Oriental Motor, référence technique](https://www.orientalmotor.com/products/pdfs/2018-2019/technical-reference/Technical_Reference_Servo_Motors.pdf), [codeur absolu à pile (brevet)](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11342818).

[KHK] Kohara Gear Industry, *Gear Technical Reference* (engrenages coniques droits : tableaux 4.16 et 4.17, éq. 5.5), https://khkgears.net

[GATES-L] Gates, *Light Power and Precision Drive Design Manual* (courroies PowerGrip GT 2, 3 et 5 mm : p. 14, 29, 32, 62 et 78)

### Passe-câbles du faisceau du 6 axes (2026-12-12)

Le faisceau (`faisceau6R`) change de segment sur l'axe des articulations 2, 3 et 4 (serre-câble à rotule, rayon 11,5). Aux axes 2 et 3, ce raccord est entre deux pièces
creuses qui tournent l'une par rapport à l'autre : il les traverse par un **passe-câble coaxial**, un rond de rayon 13 (11,5 plus 1,5 de jeu) percé dans chacune des deux
parois (`LR_PASSE_CABLE`, `faire_atelier_glb.py`). Comme le trou est centré sur l'axe, il reste en face du faisceau à tout angle. Avant, il y avait une fente au toit de la
tourelle (le faisceau arrivait ensuite dans le fond du bras 1, sans ouverture) et une fente en biais dans le flanc du carter J3. Ces deux fentes n'étaient justes qu'en
posture zéro.

| Axe | Raccord | Parois percées (rond de r 13 sur l'axe) | Tracé de part et d'autre |
|---|---|---|---|
| 2 | y = 79,5 | paroi intérieure de l'oreille +y de la tourelle (y 78 à 81) ; flanc +y du moyeu du bras 1 (y 74 à 77) | tourelle : de la gaine de l'axe 1, sous le toit (z ≥ 238 pour \|y\| < 82), puis dans l'oreille creuse +y (y 81 à 114) ; bras 1 : derrière le CSF-20, puis le long de la face −x du moteur de l'axe 3, entre ses deux connecteurs |
| 3 | y = 67,5 | face intérieure de la joue +y du bras 1 (y 68 à 71) ; flanc +y du carter J3 (y 64 à 67) | bras 1 : dans la joue creuse +y (y 76 à 110), ouverte vers le corps sous z 190 ; carter J3 : sous le moteur et le CSF-11 de l'axe 4, du côté +y |
| 4 | x = 91 (carter J3) | face avant du carter J3 (déjà coaxiale à l'axe 4) | avant-bras : derrière les moteurs J5 et J6, puis entre leurs connecteurs |

DÉDUIT : [FANUC-LR] ne montre que les entrées et sorties du faisceau (fig. 5.1), pas son passage dans les articulations. Le tracé suit la règle de l'étape 7 : il passe
par la place libre mesurée sur les coques (`traversee`, `outils/audit/`), à plus de 1 mm de tout organe. Mesures : `captures/2026-12-12_faisceau/`.

### Moteur de l'axe 2 du 6 axes : fiches coudées (2026-12-12)

Le β0.5iS avec frein de l'axe 2 (`servo60f`) est coaxial à l'axe 2 : la tourelle le tient, et le moyeu du bras 1 tourne autour de lui. Ses fiches droites de puissance et de frein
([FANUC-BIS] fig. 3(i) : 63,8 et 64,4 mm de l'axe, φ 17,8) traversaient le moyeu. `brancherJ2` (`src/app/09_scene.js`, cotes dans `LR_J2_FICHES`) les remplace par des
**fiches coudées** : un corps de φ 17,8 sur l'embase (jusqu'à 46,5 de l'axe), puis un serre-câble de r 5,5 tourné vers l'arrière du moteur, à 43,5 de l'axe. DÉDUIT : la figure
cote le « straight type » sans dessiner le coudé. L'inspecteur retire les fiches droites de l'organe. Les câbles (φ 4,8) longent le moteur à moins de 48 mm de l'axe et sortent par
la face −y du moyeu, percée d'un rond de r 49,5 sur l'axe (`LR_B1_MOTEUR`, au lieu d'un carré qui, en tournant, coupait le moteur). Ils descendent ensuite dans l'oreille creuse −y
de la tourelle, la puissance à y −90,5 et x +7, le frein à y −99,7 et x −15 : un bossage occupe le côté +x de z 232 à 258. Ils se rangent à y −80 sous le toit, à z 228,
dans trois couloirs à 7 mm d'écart, et rejoignent le faisceau. La fiche du codeur, sur le capot arrière, est dans l'oreille : elle reste droite. Fiche d'inspecteur :
`lr_fiche_coudee`.

### Brides d'adaptation des moteurs des axes 1 et 2 du 6 axes (2026-12-12)

Les moteurs □60 des axes 1 et 2 étaient posés au ras du moyeu d'entrée de leur CSF-20-30-2UH, qui dépasse de 6,5 mm du dos du réducteur : le centrage du moteur (φ 50 × 3) et son
joint d'arbre (3,5 mm) entraient dans ce moyeu. Comme à l'axe 1 du SR-3iA, chaque moteur recule (de 4 mm : `LR_RECUL`, `build6R`), et une bride d'adaptation d'aluminium comble le
jour : φ 93 (le dos du réducteur) × 10,5, lamage φ 50 de 3,3 pour le centrage, alésage φ 30 pour le moyeu, quatre vis M5 × 12 depuis les dégagements d'angle de la bride du
moteur ([FANUC-BIS] fig. 3 (d) : trous φ 5,5 sur φ 70). Tout est DÉDUIT : FANUC ne dessine pas la fixation des moteurs du LR Mate. Le dessin est commun avec le SR-3iA
(`brideMoteur60`, `src/app/09_scene.js`). Axe 1 : le moteur descend (1,3 mm restent sous son capot) ; méplat à y = 30,5 contre le bac des piles du socle. Axe 2 : le capot du moteur
est à 0,6 mm de la paroi de l'oreille −y, donc c'est le réducteur qui avance de 4 mm vers le bras.

### Structure intérieure du 6 axes : ce qui tient les réducteurs et les moteurs (2026-12-21, site)

Jusqu'ici les coques du LR Mate n'avaient que leur peau : aucune paroi ne reliait la couronne d'un réducteur au segment qui la porte, ni sa sortie au segment qu'elle mène. FANUC ne
publie pas ces formes. Elles sont donc **DÉDUITES** des faces d'appui et des cercles de vis des réducteurs ([HD-CSF-U], [HD-CSF-C] tableau 041-1) et des moteurs ([FANUC-BIS] fig. 3), avec
des parois de 3 à 8 mm, dans la place que laissent les pièces voisines. Constantes `LR_S0_*` à `LR_J4_*` de `faire_atelier_glb.py`, `LR_J3` et `LR_J4` de `src/app/09_scene.js`.

| Axe | Ce qui porte la couronne et le moteur | Ce qui prend la sortie |
|---|---|---|
| J1 | voile de l'embase (z 140 à 146) posé sur la collerette φ 93 du CSF-20, six vis M5 sur φ 82 ; le moteur pend à la bride d'adaptation | disque de la tourelle sur les huit taraudages M5 (φ 32) de la sortie, fût r 40 à 44, voile z 196 à 200 jusqu'aux parois |
| J2 | fourreau r 43,5 à 47 autour du moteur, coulé avec la paroi de l'oreille −y ; il passe dans le rond r 49,5 du moyeu du bras 1 et porte la bride d'adaptation | disque du bras 1 sur la sortie, fût r 36 à 40,5 jusqu'au flanc +y, ouvert de 72° pour le faisceau |
| J3 | logement de la joue −y (couronne vissée à y −83,5) ; cloison y −83,5 à −75,5 pour le moteur | moyeu du carter J3 sur la flexspline (six M4 sur φ 17), roulement à rouleaux croisés φ 70 × 86 × 8 entre les deux |
| J4 | cloison du carter J3 : moteur derrière (φ 50, quatre M5 sur φ 70), couronne du CSF-11 devant (huit M2,5 sur φ 35) | pignon 22 dents, roue 48 au module 1, arbre creux φ 26 dans un roulement 6807 (35 × 47 × 7) de la paroi avant |

- **Axe 3, place du moteur (source)** : la fig. 3.1 (a) de [FANUC-LR] est à l'échelle (les cotes de la fig. 3.2 s'y retrouvent). Le cadre du moteur J3 y est un carré de 60 tourné de
  15°, à 174 mm sous l'axe 3 et 14 mm en arrière : un □60, pas le □40 posé en 2026-12-09. Modèle : β0.4iS avec frein, à 172 mm (l'angle bas de sa bride passe ainsi dans le creux du bras).
- **Axe 4, moteur (source)** : même figure, cadre de 60 × 75 mm, soit la longueur du β0.4iS **sans frein** (75 ; 101,5 avec, [FANUC-BIS] fig. 3). Les 14 mm qui manquaient à l'axe 4 venaient du
  β0.3iS avec frein (109). Réserve : le § 7.1 parle de freins à chaque axe ; la figure et le texte ne s'accordent pas.
- **Axe 4, étage 22 / 48 (DÉDUIT ; denture droite au module 1, flancs en développante à 20°, saillie 1 et creux 1,25 : profil de référence ISO 53)** : le moteur est sur l'axe 4 de la CAO, 35 mm au-dessus de celui de l'atelier (l'épaule et le coude n'ont pas de décalage dans les leçons) ; il faut
  donc un renvoi d'entraxe 35. L'arbre mené est creux et laisse passer le faisceau. Rapport total 50 × 48 / 22 = 109 : au-delà des 55 que permettent 550 °/s et 5 000 tr/min. C'est le prix du
  décalage pédagogique, pas une donnée du robot réel.
- **Écart connu, axes 5 et 6** : la figure montre les deux moteurs du poignet l'un derrière l'autre, en travers de l'avant-bras ; l'atelier les garde côte à côte, le long.

### Extérieur du 6 axes (2026-12-21)

- **Prises de l'avant-bras** ([FANUC-LR] fig. 5.1 (b), mesurée à 2,116 mm par point) : connecteur EE φ 27,6 à 9 mm de l'axe, platine 55 × 59 et quatre vis (M4, DÉDUIT de l'empreinte de 7) ;
  orifices 1B, 2B, 3B, AIR1 à 10 mm de l'axe, 1A, 2A, 3A à 20 mm, au pas de 16, fermés à la livraison par des bouchons à fente (p. 75, note 1). Les abscisses suivent l'avant-bras
  raccourci de l'atelier (145 / 180). Hauteurs des têtes : DÉDUITES.
- **Étiquette** (p. p-2, tableau 1) : modèle, TYPE A05B-1142-B201, 25 kg ; numéro et date laissés vides. Elle est sur le pan incliné −y de l'embase.
- **Visserie des carters de l'avant-bras** : les douze encoches de la CAO reçoivent leur vis (40 vis CHC sur le robot, 28 avant).
- **Tuyaux d'air** : deux φ 4 des orifices 1A et 1B à la pince, le long du flanc +y, avec un pli sur l'axe 5 et une spire autour de l'axe 6. Chemin DÉDUIT (FANUC le laisse à l'intégrateur).

- **Dos du socle** (2026-12-22, [FANUC-LR] fig. 8.1 (a)) : la CAO donne le connecteur multibroche et les deux entrées d'air Rc1/4, vides. Branchés ici : fiche du câble de la baie verrouillée
  par ses leviers, câble φ 14 (rayon de courbure 62) jusqu'à un passe-câble, raccord et tube d'air sur l'entrée du haut, bouchon sur l'autre. **DÉDUIT** : forme du capot, sortie du câble,
  55 contacts au pas de 5, entrée d'air utilisée, tube φ 8, chemin des deux. Robot ouvert, la fiche part plus loin que le panneau et montre les contacts.
- **Poulies de l'axe 3** (contrôle du 2026-12-22, audit d'assemblage au repos) : la poulie menée (φ 21,7 sur ses flasques, plan y = −99, denture de 6,6) est à 1,05 mm du moyeu du CSF-14 et à 7,4 mm
  de la joue du bras ; aucune pénétration avec l'arbre, la courroie, le moyeu ni le bras.

### Bouts de câble, stylo du 2R, nacelle du Delta (2026-12-22, DÉDUIT)

Aucun document ne montre ces détails ; formes courantes du commerce, cotes choisies à l'échelle des pièces voisines.
- **2R** : le câble de la baie sort du boîtier, se relève et descend par un passe-câble de la table (rayon 40, quatre diamètres, déduit) ; le stylo a une pointe à bille en métal, un corps noir et une bague orange.
- **Delta** : sans son portique (robot ouvert), le câble de la baie finit par sa fiche ; la plaque de la nacelle a trois vis M4 à tête noyée et le raccord de vide reste visible ; la plaque
  signalétique, tôle mince, suit la courbure du capot.

### SR-3iA et 3R : visserie, plaques, raccords, pince (2026-12-22)

- **Vis** : les têtes de la CAO (disques sans empreinte, à cheval sur le bord du capot de l'axe 1) sont retirées du modèle ; la scène pose des vis ISO 4762 entières, tête et tige (`visCarterSR`, `visTige`) :
  capot de l'axe 1 M4 × 14 (3R : M3 × 10), panneau des prises M4 × 8 (3R : M3 × 6). Longueurs **déduites**. Robot ouvert sur une machine forte, la tige porte un vrai filet en hélice : profil ISO 68-1
  (pas ISO 261 gros, longueur filetée 2 d + 12 de l'ISO 4762) ; ailleurs, un cylindre.
- **Rehausse** : angles des tôles arrondis (rayon 1,6), vagues du cordon de soudure, classe 8.8 marquée sur les têtes H (ISO 898-1), plaque constructeur en tôle de 0,8 mm à quatre rivets : **déduits**. Robot
  ouvert, ses vis et celles de la semelle restent opaques ; en vue éclatée, elles montent avec leurs rondelles.
- **Raccords instantanés** (`raccordAir`) : corps creux, bague de déverrouillage, lèvre du joint ; ils étaient bouchés par un disque bleu. Formes **déduites** du principe commun à ces raccords.
- **Pince du SCARA** (`pxGripper`) : même architecture que celle du 6 axes ([SMC-MHF2]) : corps extrudé à rainures de détecteurs φ 4, tables sur guidage linéaire, doigts vissés, deux raccords M5 et tubes φ 4, deux
  détecteurs. **DÉDUIT** : toutes les cotes (les prises des ateliers fixent l'ouverture et la hauteur) ; l'étiquette (alésage 16, 0,15 à 0,7 MPa) est un exemple.
- **Joint du capot du bras 2** (`cordon_joint`) : contour lissé et retrait de 0,4 mm ; les facettes de la CAO se voyaient une à une sur le noir.
- **Capot du 3R** (`allonge_3r`) : le bras est raccourci par une fonction lisse ; l'étirement par morceaux laissait une encoche en travers du dessus.
- **Bouts du bras 1** (`bouts_ronds`) : les deux demi-ronds sont retracés avec un congé constant (8 mm dessus, 3 mm dessous). Celui de la CAO s'amincissait jusqu'à un point, d'où une encoche à côté du capot
  de l'axe 1. Ce capot est un disque tourné, chanfreiné ; ses vis portent sur sa face (z 58 ; 3R : 175,5). Rayons relevés sur la CAO là où son congé est entier.
- **Fil de terre** : deux bandes vertes opposées, larges de 21 % du tour chacune ; une seule bande disparaissait selon l'angle de vue, le fil paraissait jaune. Bicolore vert et jaune (IEC 60445 : chaque couleur
  couvre 30 à 70 % de la surface) ; la disposition en deux bandes est **déduite**.
- **Semelle de la rehausse** : son dessus est maillé en 25 cases ; les triangles de 400 mm se voyaient en traits sombres sur l'image photographique.

### Pince du 6 axes : pince parallèle extra-plate (2026-12-21)

Architecture de la série MHF2 de SMC ([SMC-MHF2]) : corps d'aluminium plat, deux vérins opposés dans l'épaisseur, table en T sur guidage linéaire, doigts rapportés, deux orifices sur le
petit côté. **DÉDUIT** (aucune taille du catalogue ne couvre l'ouverture de l'atelier) : corps 120 × 50 × 11,3, pistons φ 8 à ±19,5, course 2 × 22 ; la MHF2-12D2 fait 104 × 40 × 25 pour 48 de course.
L'épaisseur vient des ateliers : les pièces saisies montent à 30 mm au-dessus du point piloté et la bride est à 41,5 ; l'ancienne pince, plus haute, entrait de 5 mm dans la pièce.

### LR Mate 200iD : prise de l'outil, joint du carter J3, dos du connecteur (2026-12-22)

- **Prise de l'outil (EE)** (`finitions_lrmate`) : la CAO en fait un cylindre plein. Elle devient une embase ronde à visser, à la même place et au même encombrement (écrou de 24 sur plats, φ 20, 14 mm de haut).
  Douze contacts : la fiche citée par FANUC est une Hirose RM15WTPZ-12P ([FANUC-LR], voir `NOMENCLATURES.md`). **DÉDUIT** : filetage M20 × 1 en anneaux, joint, cercles de contacts (3 et 9).
  Vis H de 7 sur plats : chanfrein conique à 30° (ISO 4017, `visserie.tete_hex`). Bouchons d'air : arêtes cassées de 0,3 et joint, **DÉDUITS**.
- **Couvercle du carter J3** : les deux lèvres sont écartées de 0,7 mm (`LR_J3_FENTE`) et portent sur le joint torique, qui se voit au fond de la fente. **DÉDUIT**.
- **Moteur de l'axe 3** : roulis de +2° au lieu de −15°, et vis M5 en prise sur 5 mm au lieu de 7,5 (DÉDUIT) : le bout de l'une des deux vis du bas sortait de la joue du bras, où elle
  s'amincit vers le corps du bras. Il reste 1,5 mm de fonte devant chacune. Les trous de la cloison (`LR_S2_CLOISON`) suivent.
- **Socle ouvert** : dos du connecteur (boîtier, isolant, 55 fûts et leurs fils), câble des piles, câbles du moteur de l'axe 1 réunis au toron de puissance sous un manchon. **DÉDUIT** : FANUC ne montre pas l'intérieur du socle.
- **Plaque signalétique** : le numéro de série et la date sont **FICTIFS** ; tout le reste vient du manuel.

### Portique du Delta, vis filetées, prises détaillées, opacité de l'inspecteur (2026-12-22, DÉDUIT sauf mention)

- **Opacité** : quand l'inspecteur ouvre un robot, seuls ses carters se vitrent (`INSP_VITREES`, `src/inspecteur/insp.js`). Au 2R : la lanterne. Au Delta : le capot haut et son regard. Les bras, les barres,
  le bâti, la nacelle et la visserie portent le mécanisme : ils restent opaques, sinon le bras semblait flotter dans le vide.
- **Portique** (`pxPortique`, `src/postes/cellule.js`) : le manuel de l'IRB 360 laisse le cadre au client, tout est donc **déduit**. Profilés de 70 × 70 et 70 × 60 à une rainure de 10 par face (extrudés, plus de bandes
  noires collées), équerres de fonderie nervurées 56 × 44 × 44 à vis M8 aux nœuds, bouchons de bout, platines. Dans l'image photo de l'inspecteur, sans cellule autour, les montants s'arrêtent sur la table
  (`DELTA_SITE.tableZ`) et y sont boulonnés ; dans l'atelier ils descendent au sol comme avant. Les cotes de `DELTA_SITE.boxes` ne changent pas.
- **Câble de la baie** : il sort du panneau, monte sous la poutre haute et se branche sur une embase vissée au portique (`PORTIQUE_PRISE`) ; de l'autre côté il suit la poutre puis le montant, tenu par des colliers,
  jusqu'à un boîtier. Chemin, embase, boîtier et colliers : déduits.
- **Vis** : filet au profil métrique de l'ISO 68-1 (pas gros de l'ISO 261), longueur filetée 2d + 12 (ISO 4762), pour les vis du 2R et du Delta. Seulement dans l'inspecteur et sur une machine forte
  (`Usinage.filets`) ; ailleurs la tige reste un cylindre.
- **Prises AMP des moteurs du 2R et prises des moteurs du Delta** : nervures de prise, rainures du verrou, glissières, gorges des manchons, joint des demi-coques, sur une machine forte seulement. L'encombrement ne change
  pas ; le relief est déduit de la pratique des boîtiers moulés.
- **Plaque du 2R** : tôle de 0,6 à deux rivets, texte dessiné à cinq fois la finesse sur une machine forte.
- **Carte de mesure du Delta** (`deltaCarte`, machine forte) : circuit 72 × 58 × 1,6 sur quatre entretoises, deux microcontrôleurs et cinq circuits à pattes, quartz, condensateurs, composants de surface, deux connecteurs à
  broches, la pile dans ses colliers. Le manuel ne donne que la fonction de la carte (DSQC 633A) et sa pile ([ABB-MAN] § 3.4.1) : l'implantation et les tracés sont **déduits**, et la carte ne porte pas de marque ABB.
- **Ressorts de compression** (`ressort`) : bouts rapprochés et meulés (forme de l'EN 15800), à la tige du stylo du 2R et au compensateur de la ventouse ; diamètres et fils inchangés, donc toujours déduits.
- **Câbles** : rayon de courbure de 17 mm au moins au moteur 1 du 2R (φ 6,4) ; au Delta, 12 mm pour la puissance (φ 10) et 16 mm pour le codeur (φ 4). Le dessous du capot n'en laisse pas plus au câble de puissance : c'est
  moins qu'un vrai câble souple n'en demanderait.

### Formes du Delta, du 2R et des câbles : bords, congés, courbures (2026-12-23, DÉDUIT sauf mention)

Les cotes de l'atelier et les volumes contrôlés (`DELTA_SITE`) ne changent pas ; seules les formes dessinées en code gagnent des arrondis et des facettes mieux réparties.

- **Flèche** (`ECART`, `pansR`, `pasArc`, `src/app/09_scene.js`) : sur une machine forte, une facette ne s'écarte pas de l'arc de plus de 0,025 mm (0,05 après cumul des deux courbures). Les autres machines gardent leurs
  nombres de pans. `contourN` ne lisse plus l'angle entre deux longs côtés : l'arête d'un cône ou d'un chanfrein reste franche.
- **Capot du Delta** (`deltaRive`, `deltaCapot`) : le bord est d'un seul tenant sur tout le tour. La collerette (22) s'efface sur 30 mm en un bourrelet de 3, qui suit chaque arcade par un pied de rayon 9. Le contour est
  lissé (écart-type de 7 mm) et repris tous les 2 mm : plus de marche au bout des collerettes, ni d'arête vive aux arcades. Le joint torique creux s'arrête sous la partie pleine de la collerette.
- **Bâti du Delta** : congés de fonderie de 4 au pied des voiles et de leurs nervures, de 3 dans les angles des nervures. Un guide de fonderie sous pression du zinc donne 1,6 mm comme minimum courant dans un angle rentrant
  (https://diecasting-es.zinc.org/?p=263) : ordre de grandeur, pas une cote ABB.
- **Barres d'avant-bras** : la joue de la chape passe au fût rond par une section qui change peu à peu (superellipse), au lieu d'un bloc posé dessus. Soufflets à profil sinusoïdal, billes polies.
- **Outils du 3R** : tuyaux en boucle (ils se croisaient) et queue φ 8 entre l'outil et le porte-outil : sans elle, buses et pistolet flottaient sous le bras.
- **2R** : pied des poches en congé de 1,5 (fraise torique) sur les deux plats et les flasques ; soufflets des accouplements à plis arrondis.
- **Câbles** (`souple`, `tubeCable`) : le tracé est détendu comme une lame élastique, bouts et directions gardés, jusqu'à un rayon de quatre diamètres, sans s'écarter de plus d'un diamètre et demi de ses points de passage.
  Quatre diamètres : pose fixe d'un câble LAPP ÖLFLEX SERVO FD 796 CP (fiche produit) ; d'autres câbles de la même famille en demandent six. Dans un carter fermé (`SERRE`), le tracé
  ne bouge pas de plus de 1 mm : la place y est comptée. Des câbles du 6 axes et du SCARA y gardent
  des coudes de moins d'un diamètre, plus serrés qu'un vrai câble ne l'accepte ; à la puissance du Delta, deux diamètres. Les anneaux du tube sont serrés dans les coudes et écartés dans les parties droites : moins de facettes qu'avant, et des coudes ronds.
- **Presse-étoupes** : cotes de [LAPP] relues (M16 : clé 20, longueur 33, filet 7 ; une fiche plus ancienne donne 32).

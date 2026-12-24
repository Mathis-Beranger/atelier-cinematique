# Audit des modèles 3D (2026-12-08)

Tous les `.glb` de `glb/`, `glb_realiste/` et `glb_atelier/`, comparés à ce que l'atelier embarque. Aucun modèle n'a été modifié.

```
outils/.venv/Scripts/python.exe outils/modeles/auditer_modeles.py            # refait glb/audit.json et l'annexe ci-dessous
outils/.venv/Scripts/python.exe outils/modeles/test_auditer_modeles.py       # tests de l'audit
```

**Ce qui est mesuré** (annexe) : géométrie, matières, textures, licence. **Ce qui est jugé à l'œil** (tableaux ci-dessous : vis,
joints, câbles, plaques) : captures de l'atelier et planches de `annexes/galerie.html` (`captures/2026-12-08_audit-modeles/`,
`captures/2026-12-07_recherche-modeles/`, non versionnées). `ressources/` n'a pas été ouvert. Les outils et les postes dessinés en
code (`src/postes/`) ne sont pas des GLB : leurs triangles ne sont pas comptés.

## 1. L'essentiel

- **227 fichiers, 19,1 millions de triangles**, tous lus ; licence trouvée pour tous. Un seul est en défaut :
  `glb/pieces/ycb_025-mug.glb` porte des `NaN` dans son JSON, les navigateurs le refusent.
- **Aucun meilleur robot n'existe dans la bibliothèque** pour les cinq familles de l'atelier. Les 26 robots de `robots_articules/`
  et `robots_urdf/` n'ont **ni normales, ni texture** (CAO brute) : ce que l'atelier embarque est déjà au-dessus. Le réalisme
  des robots se gagne par la retouche et le procédural, pas par un échange de modèle.
- **L'écart principal est la matière.** Les modèles embarqués des robots et des organes n'ont aucune texture, et leurs
  coordonnées UV ne couvrent que les marquages. Peinture parfaitement lisse, sans grain, ni usure, ni trace : c'est ce qui fait
  « image de synthèse » à côté du décor photographié. Une micro-texture devra donc être projetée en 3D dans le nuanceur.
- **Deuxième écart : les petits détails mécaniques** : tuyaux et câble de l'outil, câbles des bras de labo, têtes de vis, plaques
  signalétiques, étiquettes de danger, joints.
- Les outils, capteurs et organes de sécurité de `glb/outils/` et `glb/cellule/` (catalogue botrail) sont pour la plupart des
  **volumes simplifiés** (médiane 5 000 triangles, aucune texture sauf une, aucune normal map). `src/postes/` fait déjà mieux.
- `glb/sketchfab/` est la seule famille avec de vraies textures (58 fichiers sur 84 avec couleur, 39 avec normal map), mais de
  qualité, d'échelle et de style très inégaux (31 fichiers ne sont pas en mètres ; quelques doublons entre dossiers).
- `glb/catalogue.json` est **périmé pour 8 organes procéduraux** (triangles d'avant les détails du 2026-12-07, par exemple
  `servomoteur_ac_entier` : 38 936 au catalogue, 64 036 sur le disque). Le relancer : `outils/modeles/faire_catalogue.py`.

Poids actuel : `atelier_modeles.glb` 11,9 Mo (705 000 triangles), `decor.bin` 10,6 Mo, HTML 32,7 Mo.

## 2. Embarqué face aux candidats

Licences compatibles avec un dépôt public : CC0 (rien à faire), CC BY (crédit dans `CREDITS.md` et dans Réglages), MIT, BSD,
Apache-2.0 (notice à reprendre). **CC BY-SA : à éviter** (partage à l'identique). « Réf. » : s'en servir pour les formes, ne pas embarquer.

### 2.1 Robots (`outils/modeles/faire_atelier_glb.py`, `src/app/09_scene.js`)

| Embarqué (mesuré) | Meilleur candidat | Écart : géométrie, matières, détails | Licence du candidat | Verdict |
|---|---|---|---|---|
| `r6` : LR Mate 200iD étiré, 197 k tri, occlusion cuite, marquages ; repris le 2026-12-21 : étiquette, prises et visserie de l'avant-bras, pince extra-plate et ses tuyaux | `fanuc_lrmate200id` (le même, 82 k, sans normales) ; `mitsubishi_electric_rv-5as-d` (441 k, sans normales ni matière) ; `abb_irb120_plateforme` (83 k, câbles visibles, 7 matières, sans texture) | Embarqué : formes CAO justes, vernis bon. Manque : câble de capteur de l'outil | Apache-2.0 ; Apache-2.0 ; CC BY 4.0 (tojek_vfx) | Garder. L'IRB 120 : réf. pour le cheminement des tuyaux d'outil |
| `scara` : SR-3iA étiré, 139 k | `fanuc_sr-3ia` (le même, 31 k) ; `scara_usine_cao` (sans matière, tout blanc) | Site : carters creux, capot du bras 2 démontable ; bas de la tige et butées de l'axe 3 aux cotes FANUC (2026-12-10). Repris le 2026-12-21 : gorges de la tige creusées, gaine à spirales et presse-étoupes, dos du socle câblé, prises du capot, rehausse mécanosoudée (`INTERIEURS.md`) | CC0 ; CC BY 4.0 | Garder |
| `r3` : SR-3iA à 0,75, 123 k | idem | Repris le 2026-12-21 : cuve du bras 2, arbre sur deux roulements, platine du moteur de l'axe 3, porte-outil, câblage, gaine | CC0 | Garder |
| `r2` : bras de labo, plats et colonnettes en code | aucun | Plats lisses sans visserie ; **aucun câble vers les deux moteurs** ; pas de butée | projet | Procédural |
| Delta : code (`buildDelta`) + organes | `delta_korbinian1` (171 k, bras 350/800) ; `delta_autoroboculture` (14 k) ; `ligne_delta_et_6axes_abb` (229 k, forme IRB 360) | Les deux URDF sont des maquettes de laboratoire, moins finies que l'actuel. La ligne ABB a le bon style (bras profilés, capot) mais porte la marque | MIT ; MIT ; CC BY 4.0 (Satyam.Patel), réf. | Garder ; bras et rotules à affiner |

Hors des cinq familles : cobots, palettiseur 4 axes (`fanuc_m410ic-185`, CC0) et 7 axes existent, mais ajouter un robot changerait la pédagogie.

### 2.2 Organes de l'écorché (`outils/modeles/interieurs_proceduraux.py`)

| Embarqué (mesuré, nœud d'atelier) | Meilleur candidat | Écart | Licence du candidat | Verdict |
|---|---|---|---|---|
| `servo` 152 k, 57 pièces, 18 matières | `moteur_sans_balais_detail` (122 k, câbles) ; `moteur_asynchrone` (extérieur) | Le nôtre est plus complet (frein, codeur). Manquent : fils de sortie du bobinage vers le bornier, vis des flasques, roulements à cage lisibles ; stator et rotor très sombres dans l'inspecteur | CC BY 4.0 (Belzar Sirus) | Procédural |
| `hd` 115 k, 21 pièces (CSF-20-30-2UH modélisé dans Blender aux cotes du catalogue, 2026-12-09) | `harmonic_drive_hd17_robrotics` (46 k, non assemblé) ; `reducteur_harmonique_lsg` (149 k, 1 matière) | Le nôtre est meilleur et animable. Faits le 2026-12-09 : chanfreins des dents, vis ISO 4762 à six pans creux, congés de la coupelle, roulement à rouleaux croisés, joints. Le 2026-12-21 : perçages chanfreinés, graisse en bourrelet, les douze vis M3 dans leurs lamages | CC BY-SA 4.0 (à éviter) ; CC BY 4.0 (Defy) | Procédural |
| `rv` 135 k | `actionneur_cycloidal_geez0x1` (239 k, bobinage, 36 roulements) | Même principe, pas un RV. Manquent chez nous : visserie, joints à lèvre | MIT | Réf. de visserie |
| `vis` 119 k (SCARA) | `vis_a_billes_6mm` (170 k, sans matière) | Le nôtre est plus complet. Manquent : tige creuse, dents de courroie plus franches | CC BY 4.0 (tvaisberg) | Procédural |
| Renvoi conique : code (`coneAlese`, `poulieAlesee`, `arbreG`, `roulementG`, `src/app/09_scene.js`) | `reducteur_conique_cao` (607 k, coupe CAO, 14 matières) | Faits le 2026-12-21 : denture Gleason droite en prise, moyeux goupillés, arbres étagés, roulement à billes, anneaux DIN 471, poulies et courroies au profil Gates GT. Manquent : denture spirale, réglage par cales | CC BY 4.0 (T-FLEX CAD) | Procédural |
| Articulation de cobot (générée, non embarquée) | `actionneur_planetaire_opentorque` (89 k) | Capteur de couple absent du nôtre | CC BY-SA 4.0 (à éviter) | Procédural |
| Roulements, chaîne, presse-étoupe, rail : primitives | `roulement_608zz` (30 k), `chaine_porte_cables` (36 k), `presse_etoupe_pg9` (900), `rail_lineaire_mgn12` (17 k) | Formes justes, sans texture | CC BY 4.0 | Presse-étoupe et maillons : plus simples à regénérer qu'à créditer |

### 2.3 Effecteurs (`src/postes/postes.js`)

| Embarqué (en code) | Meilleur candidat | Écart | Licence du candidat | Verdict |
|---|---|---|---|---|
| Pince parallèle (`pxGripper`) : vis, raccords, tuyaux, étiquette | `smc_mhz2-20d` (4,7 k), `schunk_mpg-plus-25` (4,7 k) ; `robotiq_2f-85` (159 k, 79 % de courbes facettées) | L'actuelle est plus détaillée que les volumes botrail. La 2F-85 est une pince électrique à biellettes : autre mécanisme à animer | CC0 ; CC0 ; BSD-2 + CC0 | Garder ; ajouter capteurs de position et leur câble |
| Ventouses (`pxSoufflet`, `pxVentouseDelta`) | `schmalz_pfyn-6-esd` (1,3 k), `onrobot_vgc10` (9,5 k), `robotiq_epick` (4,0 k) | Équivalent ou mieux dans le code | CC0 | Garder |
| Visseuse (`pxVisseuse`) | `onrobot_103961` (6,2 k, volume lisse) | Le code est meilleur (ailettes, vis, câble) | CC0 | Garder |
| Torche MIG (`pxTorche`) | `daihen_bt350rd-30d-tmcu01` (5,6 k) | Le candidat a un col coudé ; le nôtre est droit pour que le fil sorte sur l'axe 6 (cote à garder) | CC0 | Garder |
| Pistolet de peinture (`pxOutilsPlans`) | `pistolet_peinture` (25 k, texturé PBR) | Candidat manuel à crosse, l'atelier montre un pistolet automatique | CC BY 4.0 (Aleksei Rozumnyi) | Garder |
| Buse de colle, seringue | aucun | — | projet | Garder |

### 2.4 Postes (`src/postes/stations.js`, `cellule.js`, `postes.js`)

| Embarqué (en code sauf mention) | Meilleur candidat | Écart | Licence du candidat | Verdict |
|---|---|---|---|---|
| Tour CN (`POSTES.tour`) | `haas_vf-2-reference` (9,0 k, une fraiseuse) ; `tour_etabli` (7,4 k, PBR) ; `machine_cn_fraisage` (564 k, marque) ; `pupitre_commande_numerique` (2,8 k, PBR) | Silhouette correcte ; tôles unies, sans joints de porte, plaques ni coulures d'huile. Pupitre en dessin | CC0 ; CC BY 4.0 (Shavin) ; CC BY 4.0, réf. ; CC BY 4.0 (Vinny Passmore) | Détails en code ; le pupitre est le meilleur candidat à embarquer |
| Presse (`POSTES.presse`) | `presse_hydraulique` (25 k, PBR) ; `ube_machinery` (11 k, 9 m) | Le candidat a flexibles et groupe hydraulique ; ses cotes diffèrent de celles de l'atelier | CC BY 4.0 (Scarecrow_original) ; CC0 | Ajouter flexibles et manomètre en code |
| Soudure : table en code, source et dévidoir **embarqués** (DAIHEN, 129 k) | `table_soudage` (3,5 k, PBR) ; `yaskawa_motopos-d500` (17 k, sans normales) | DAIHEN sans normal map ni texture ; table propre mais neuve, sans projections ni bleuissement | CC BY 4.0 (Zuckergelee) ; BSD-3 | Usure en code |
| Convoyeurs (`c.belt`) | `convoyeur_caoutchouc` (9,2 k, PBR) ; `ats_horizon10-straight1000` (3,5 k) | Bande unie, rouleaux et moteur absents ; le candidat PBR est nettement meilleur | CC BY 4.0 (scailman) ; CC0 | Texture de bande défilante en code (étape animation) |
| Centrifugeuse, portoir | `centrifugeuse_diybio` (38 k, sans texture) ; `portoir_tubes` (1,4 k) | L'actuel est meilleur | CC BY 4.0 | Garder |
| Palette, cartons (matières photo) | `palette_bois` (304 tri, PBR), `cartons_lot_2` (1,2 k, PBR) | Équivalent | CC BY 4.0 | Garder |
| Armoire, pupitre, colonne lumineuse, barrière | `pupitre_abb_flexpendant` (471 k) ; `arret_urgence` (9,7 k, PBR) ; `cellule_soudage_abb` (1,09 M) | Armoire en code déjà détaillée. Le pupitre d'apprentissage manque dans la main : le FlexPendant porte la marque et doit être allégé 30 fois | CC BY 4.0 (bluoppVR), réf. | Pupitre générique en code ; l'arrêt d'urgence peut être embarqué |
| Carte électronique, gabarits, boîtes | `carte_relais_pcb`, `carte_microcontroleur` | L'actuel suffit aux vues de l'atelier | CC BY 4.0 | Garder |

### 2.5 Pièces manipulées (`posteObj`, `src/postes/postes.js`)

| Embarqué | Meilleur candidat | Écart | Licence | Verdict |
|---|---|---|---|---|
| Tubes, chocolats, biscuits, CMS, tôles, pièces tournées, étuis (code) | `ycb_*` : 8 objets lisibles, 16 k chacun, photo 1024 px sans normal map ; `tablette_chocolat` | Les scans YCB sont des produits de marque grand public, sans rapport avec les 15 programmes et leurs cotes. Le code colle aux cotes | CC BY 4.0 (YCB) ; CC BY 4.0 | Garder le code. Seul apport possible : `ycb_036-wood-block` (bloc bois) |

### 2.6 Décor (`glb_decor/decor.json`, `src/decor/decor.js`)

Embarqué : HDRI et fond photo, 7 matières photo PBR, **32 modèles, 382 000 triangles** (lus dans `decor.bin`), 35 matières sur 54 avec
normal map. C'est la famille la plus réaliste du projet.

| Embarqué | Meilleur candidat | Écart | Licence | Verdict |
|---|---|---|---|---|
| Rayonnages, chariots, fûts, outillage (Poly Haven) | `etagere_atelier` (25 k, PBR) | Aucun gain | CC BY 4.0 | Garder |
| `chariot_elevateur` (15 k), `transpalette` (3,8 k) Gazebo | `chariot_elevateur` Sketchfab (173 k, couleur seule) ; `transpalette` (4,5 k, PBR complet) | Transpalette candidat un peu meilleur ; chariot trop lourd | CC BY 4.0 | Gain faible, placé au second plan |
| `soudage_devidoir` 84 k + `soudage_source` 45 k = **34 % des triangles du décor** | les mêmes (`daihen_*-r2`) | Aucune normal map : beaucoup de triangles pour peu de rendu | CC0 | Alléger rend du budget pour les robots |

## 3. Améliorations classées

Gain visuel : ★★★ visible dès la vue par défaut, ★★ visible en s'approchant, ★ détail. Coût : S (< ½ jour), M (1 à 2 jours), L (plus).
Les cotes, le MGD, le MGI et les contacts ne changent dans aucune de ces propositions.

### 3.1 Faisable en procédural ou en retouchant la chaîne (sans crédit nouveau)

| # | Amélioration | Gain | Coût | Fichier à toucher |
|---|---|---|---|---|
| 1 | Micro-défauts de peinture sur les robots : grain et variation de rugosité projetés en 3D (triplanaire) dans le nuanceur, faute d'UV | ★★★ | M | `src/app/09_scene.js` (`glbAO`, `glbFinish`) |
| 2 | (Tuyaux d'air : fait le 2026-12-21 ; reste le câble de capteur.) Tuyaux d'air et câble de capteur de la pince du LR Mate, du connecteur de l'avant-bras à l'outil, continus quand les axes 4 à 6 bougent (les câbles du robot restent internes, comme sur le vrai) | ★★★ | M | `src/app/09_scene.js` (`build6R`) |
| 3 | Câbles et connecteurs des deux servomoteurs du 2R, butées | ★★★ | S | `src/app/09_scene.js` (`build2R`) |
| 4 | Tige du SCARA et du 3R : gorges et cannelures en relief et matière acier rectifié, à la place des filets noirs (cause à confirmer sur `J3_link` / `J4_link`) | ★★ | S | `outils/modeles/realiser_glb.py` (`LIVREES['sr3ia']`), `faire_atelier_glb.py` |
| 5 | (Fait ; encoches de l'avant-bras du LR Mate le 2026-12-21.) Têtes de vis six pans creux dans les lamages des carters FANUC, placées par lancer de rayon comme les marquages | ★★ | M | `outils/modeles/faire_atelier_glb.py` (nouvelle passe à côté de `marquage`) |
| 6 | Plaques signalétiques et étiquettes de danger (décalques) sur les cinq robots | ★★ | S | `outils/modeles/faire_atelier_glb.py` (`marquage`), `src/app/09_scene.js` (`glbDecal`) |
| 7 | Chanfreiner les organes : 10 à 15 % d'arêtes vives sur le RV, le harmonique et le servomoteur embarqués (jusqu'à 27 % dans les sources), contre 2 à 6 % sur les robots | ★★ | M | `outils/modeles/interieurs_proceduraux.py` (`Asm.rev`, `Asm.ext`) |
| 8 | Détails du servomoteur : fils du bobinage au bornier, vis des flasques ; rotor et stator plus lisibles | ★★ | M | `outils/modeles/interieurs_proceduraux.py` (`servomoteur`) |
| 9 | (fait le 2026-12-21, denture droite et non spirale) Renvoi conique du poignet au niveau de la coupe CAO de référence : pignons à denture spirale, roulements, circlips | ★★ | L | `outils/modeles/interieurs_proceduraux.py`, `src/inspecteur/extras.js` |
| 10 | Rehausse du SCARA et socle : tôle chanfreinée, visserie, plaque, presse-étoupes | ★★ | S | `src/app/09_scene.js` (`buildScara`) |
| 11 | Usure des postes : projections de soudure, traces d'huile au tour, rayures de table (matière « usure » déjà embarquée) | ★★ | M | `src/postes/stations.js`, `src/decor/decor.js` (`photoUp`) |
| 12 | Presse : flexibles, raccords, manomètre ; tour : joints de porte, plaques | ★★ | S | `src/postes/stations.js` |
| 13 | Capteurs de position et câble de la pince | ★ | S | `src/postes/postes.js` (`pxGripper`) |
| 14 | Capteur de couple de l'articulation de cobot, tige creuse du SCARA | ★ | M | `outils/modeles/interieurs_proceduraux.py` (`articulation_cobot`, `vis_cannelee`) |
| 15 | Alléger la source et le dévidoir de soudage (129 k triangles) | budget | M | `outils/modeles/faire_decor.py` |

### 3.2 En embarquant un modèle sous licence compatible

| # | Modèle | Gain | Coût | Fichier à toucher |
|---|---|---|---|---|
| 16 | `sketchfab/tour/pupitre_commande_numerique` (CC BY 4.0, Vinny Passmore, 2,8 k, PBR complet) sur le tour | ★★ | S | `outils/modeles/faire_decor.py`, `src/postes/stations.js`, `CREDITS.md`, `src/page.html` |
| 17 | `sketchfab/armoire/arret_urgence` (CC BY 4.0, Miljan Bojovic, 9,7 k, PBR) sur pupitre et armoire | ★ | S | mêmes, `src/postes/cellule.js` |
| 18 | `sketchfab/convoyeurs/convoyeur_caoutchouc` (CC BY 4.0, scailman, 9,2 k, PBR) pour les parties fixes ; la bande et les cotes restent dans le code | ★★ | M | mêmes |
| 19 | `sketchfab/interieurs/reducteur_conique_cao` (CC BY 4.0, T-FLEX CAD) allégé de 607 k à environ 60 k, à la place du n° 9 | ★★ | L | `outils/modeles/alleger_glb.py`, `faire_atelier_glb.py`, `CREDITS.md` |

Prudence tirée de l'essai du 2026-12-07 (`docs/RESSOURCES.md`) : un modèle Sketchfab au style différent des photos Poly Haven se
voit tout de suite. Capturer et juger avant de garder.

### 3.3 Impossible aujourd'hui ou en attente d'une décision ou d'un accès

- **Jeton Sketchfab** : 28 modèles restants (Delta ABB IRB 390, tours CN, automate S7-1200, carte de variateur…). Non audités : absents du disque.
- **CGTrader** : compte obligatoire, téléchargement à la main dans `glb/cgtrader/`.
- **CAO constructeur** (Harmonic Drive, Nabtesco, THK, Rittal, SICK) : compte requis et droits réservés, référence de cotes seulement.
- **Modèles ABB** (cellules, FlexPendant) : CC BY affiché mais logo du fabricant. À décider (embarquer ou refaire sans logo).
- **Robots texturés « photo »** : rien de tel dans la bibliothèque ; il faudrait déplier les UV et peindre des textures dans un
  logiciel de modélisation, que la chaîne n'a pas.
- Introuvables en libre (`docs/RESSOURCES.md`) : barrière immatérielle, colonne lumineuse, codeur en coupe, frein, roulement à
  rouleaux croisés. Ils restent paramétriques.

**Ordre conseillé** : 1, 2, 3, 6, 4, 10 (robots) ; 7, 8, 14 (organes) ; 12, 13, 11, 16 (postes).

<!-- annexe:debut (écrite par outils/modeles/auditer_modeles.py) -->

## Annexe : mesures fichier par fichier

Textures : nombre de matériaux avec C couleur, N normales, R rugosité-métal, O occlusion, E émission, puis plus grand côté en pixels.
Dimensions en mètres après correction de l’unité probable (« cm ? », « mm ? » : le fichier n’est pas en mètres).

### Totaux par famille

| Famille | Fichiers | Illisibles | Triangles (médiane) | Avec texture couleur | Avec normal map | Avec rugosité | Sans normales |
|---|---|---|---|---|---|---|---|
| `glb/cellule` | 20 | 0 | 4,5 k | 0 | 0 | 0 | 7 |
| `glb/interieurs` | 56 | 0 | 110 k | 0 | 0 | 0 | 18 |
| `glb/outils` | 40 | 0 | 5,3 k | 1 | 0 | 1 | 4 |
| `glb/pieces` | 9 | 0 | 16 k | 9 | 0 | 0 | 0 |
| `glb/postes` | 15 | 0 | 9,0 k | 0 | 0 | 0 | 1 |
| `glb/robots_articules` | 18 | 0 | 65 k | 0 | 0 | 0 | 18 |
| `glb/robots_urdf` | 8 | 0 | 27 k | 0 | 0 | 0 | 8 |
| `glb/sketchfab` | 84 | 0 | 30 k | 58 | 39 | 37 | 0 |
| `glb_atelier` | 1 | 0 | 1181 k | 0 | 1 | 0 | 0 |
| `glb_realiste` | 52 | 0 | 110 k | 0 | 0 | 0 | 0 |

### Fichiers en défaut

- `glb/pieces/ycb_025-mug.glb` : JSON non conforme (NaN) : refusé par les navigateurs

### `glb/cellule`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `capteurs/ati_axia80-m20.glb` | 0.05 | 2,8 k | 1,4 k | 2 | 2 | aucune | aucune | — | 0.2 / 0.7 | 0.091 × 0.082 × 0.025 | 95 k | 20.9 | 100 | CC0-1.0 |
| `capteurs/onrobot_hex-e-qc.glb` | 0.93 | 4,8 k | 36 k | 3 | 3 | toutes | aucune | — | 0 / 0.47 | 0.083 × 0.102 × 0.051 | 101 k | 20.9 | 85.3 | CC0-1.0 |
| `capteurs/robotiq_ft-300-s.glb` | 1.05 | 58 k | 29 k | 1 | 1 | aucune | aucune | — | 0.2 / 0.7 | 0.075 × 0.075 × 0.035 | 2659 k | 31.7 | 100 | BSD-3-Clause |
| `manutention/ckd_rckl-ur.glb` | 0.3 | 5,1 k | 21 k | 9 | 3 | toutes | partielles | — | 0 / 0.47 | 0.089 × 0.087 × 0.119 | 80 k | 2.5 | 54 | CC0-1.0 |
| `manutention/ckd_rhlf-ur.glb` | 0.37 | 3,9 k | 16 k | 7 | 3 | toutes | partielles | — | 0 / 0.47 | 0.151 × 0.079 × 0.111 | 50 k | 3.3 | 57.3 | CC0-1.0 |
| `manutention/ckd_rlsh-ur.glb` | 0.37 | 3,9 k | 16 k | 7 | 3 | toutes | partielles | — | 0 / 0.47 | 0.096 × 0.077 × 0.148 | 57 k | 3.3 | 57.3 | CC0-1.0 |
| `manutention/ewellix_liftkit-ur.glb` | 0.25 | 2,0 k | 8,7 k | 8 | 4 | toutes | partielles | — | 1 / 0.47 | 0.251 × 0.251 × 0.905 | 664 | 18.5 | 44.4 | CC0-1.0 |
| `manutention/hitachi_industrial_products_racrew.glb` | 1.1 | 3,5 k | 43 k | 11 | 10 | toutes | partielles | — | 0 / 0.47 | 0.991 × 0.918 × 0.366 | 575 | 13.3 | 90.7 | CC0-1.0 |
| `manutention/kuka_kmp-3000p.glb` | 1.1 | 7,1 k | 47 k | 31 | 14 | toutes | partielles | — | 0 / 0.47 | 2.2 × 1.2 × 0.37 | 225 | 27.9 | 21.8 | CC0-1.0 |
| `manutention/mobile_industrial_robots_mir250.glb` | 3.07 | 22 k | 144 k | 30 | 7 | toutes | partielles | — | 0 / 0.47 | 0.8 × 0.58 × 0.3 | 3,4 k | 5.3 | 63.6 | CC0-1.0 |
| `manutention/nic_autotec_ak-r-fks05.glb` | 0.6 | 4,4 k | 23 k | 6 | 6 | toutes | partielles | — | 0 / 0.47 | 0.616 × 0.701 × 0.8 | 2,3 k | 39.9 | 6.5 | CC0-1.0 |
| `manutention/nic_autotec_ak-r-fkt10.glb` | 1.25 | 5,8 k | 49 k | 6 | 6 | toutes | aucune | — | 0 / 0.47 | 0.89 × 0.841 × 0.853 | 691 | 46.5 | 6 | CC0-1.0 |
| `manutention/sus_zfm-f401.glb` | 1.22 | 4,7 k | 48 k | 7 | 7 | toutes | aucune | — | 0 / 0.47 | 1.128 × 0.977 × 0.878 | 587 | 42.7 | 7 | CC0-1.0 |
| `manutention/toyota_material_handling_sae160.glb` | 2.3 | 33 k | 80 k | 39 | 15 | toutes | partielles | — | 0 / 0.47 | 2.328 × 0.93 × 2.969 | 1,4 k | 8.9 | 0.1 | CC0-1.0 |
| `securite/hokuyo_ust-10lx.glb` | 0.03 | 1,3 k | 676 | 2 | 2 | aucune | aucune | — | 0.2 / 0.7 | 0.059 × 0.05 × 0.07 | 45 k | 33.7 | 100 | CC0-1.0 |
| `securite/pilz_psen-sc-m-5-5.glb` | 3.78 | 61 k | 152 k | 1 | 1 | aucune | toutes | — | 0 / 1 | 0.113 × 0.12 × 0.153 | 695 k | 3.5 | 100 | CC0-1.0 |
| `securite/sick_lms111.glb` | 0.03 | 1,3 k | 670 | 1 | 1 | aucune | aucune | — | 0.2 / 0.7 | 0.117 × 0.105 × 0.152 | 15 k | 33.6 | 100 | CC0-1.0 |
| `vision/mech_mind_pro-m.glb` | 0.01 | 408 | 214 | 5 | 4 | aucune | aucune | — | 0.2 / 0.7 | 0.062 × 0.353 × 0.1 | 2,5 k | 35.3 | 100 | CC0-1.0 |
| `vision/photoneo_phoxi-m.glb` | 1.35 | 75 k | 37 k | 1 | 1 | aucune | aucune | — | 0.2 / 0.7 | 0.416 × 0.068 × 0.077 | 300 k | 19.1 | 100 | MIT + CC0-1.0 |
| `vision/robotiq_wrist-camera.glb` | 0.98 | 3,2 k | 36 k | 4 | 4 | toutes | partielles | — | 0 / 0.47 | 0.076 × 0.088 × 0.024 | 169 k | 27.1 | 40.4 | CC0-1.0 |

### `glb/interieurs`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `actionneur_cycloidal_geez0x1.glb` | 2.34 | 239 k | 119 k | 673 | 11 | aucune | aucune | — | 0.35 / 0.5 | 0.123 × 0.069 × 0.123 | 828 k | 17.1 | 100 | MIT |
| `actionneur_planetaire_opentorque.glb` | 0.99 | 89 k | 44 k | 19 | 4 | aucune | aucune | — | 0.35 / 0.5 | 0.11 × 0.095 × 0.11 | 452 k | 12.6 | 100 | CC-BY-SA-4.0 |
| `bras_alto_harmonic_drive.glb` | 0.81 | 179 k | 89 k | 131 | 7 | aucune | aucune | — | 0.35 / 0.5 | 0.181 × 0.471 × 0.486 | 273 k | 28.9 | 100 | MIT |
| `complet/actionneur_cycloidal_geez0x1.glb` | 13.4 | 1253 k | 626 k | 673 | 11 | aucune | aucune | — | 0.35 / 0.5 | 0.123 × 0.068 × 0.123 | 4237 k | 9 | 100 | MIT |
| `complet/bras_alto_harmonic_drive.glb` | 3.08 | 905 k | 452 k | 131 | 7 | aucune | aucune | — | 0.35 / 0.5 | 0.18 × 0.471 × 0.485 | 1193 k | 15.4 | 100 | MIT |
| `harmonic_drive_hd17_robrotics.glb` | 0.83 | 46 k | 23 k | 8 | 3 | aucune | aucune | — | 0.35 / 0.5 | 0.054 × 0.029 × 0.054 | 1347 k | 19.9 | 100 | CC-BY-SA-4.0 |
| `proceduraux/actionneur_harmonic_fha11c_entier.glb` | 3.89 | 118 k | 131 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.116 × 0.056 × 0.075 | 899 k | 22.7 | 0.2 | libre (modélisé pour ce projet) |
| `proceduraux/actionneur_harmonic_fha8c_entier.glb` | 3.62 | 110 k | 122 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.111 × 0.049 × 0.068 | 1119 k | 22.8 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux/articulation_cobot_ecorche.glb` | 1.08 | 67 k | 34 k | 60 | 18 | aucune | aucune | — | 0-1 / 0.05-0.92 | 0.092 × 0.174 × 0.092 | 245 k | 23.1 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/articulation_cobot_entier.glb` | 1.14 | 74 k | 37 k | 60 | 18 | aucune | aucune | — | 0-1 / 0.05-0.92 | 0.092 × 0.174 × 0.092 | 224 k | 23.6 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/bloc_moteur_reducteur_abb_irb360_axes13_entier.glb` | 5.62 | 188 k | 187 k | 90 | 25 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.297 × 0.368 × 0.222 | 177 k | 17.3 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux/boitier_piles_4c_fanuc_entier.glb` | 1.56 | 53 k | 51 k | 21 | 11 | toutes | aucune | — | 0-0.95 / 0.25-0.7 | 0.09 × 0.088 × 0.077 | 391 k | 19.9 | 0 | libre (modélisé pour ce projet) |
| `proceduraux/delta_rotules_et_axe4_ecorche.glb` | 0.46 | 37 k | 19 k | 27 | 6 | aucune | aucune | — | 0-0.95 / 0.25-0.6 | 0.155 × 0.206 × 0.075 | 1227 k | 2.4 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/delta_rotules_et_axe4_entier.glb` | 0.46 | 37 k | 19 k | 27 | 6 | aucune | aucune | — | 0-0.95 / 0.25-0.6 | 0.155 × 0.206 × 0.075 | 1227 k | 2.4 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/frein_j3_sr3ia_entier.glb` | 0.88 | 29 k | 29 k | 13 | 11 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.044 × 0.037 × 0.045 | 1158 k | 22.2 | 0 | libre (modélisé pour ce projet) |
| `proceduraux/harmonic_drive_ecorche.glb` | 0.51 | 30 k | 15 k | 18 | 6 | aucune | aucune | — | 0-0.95 / 0.25-0.7 | 0.068 × 0.044 × 0.068 | 640 k | 29.8 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/harmonic_drive_entier.glb` | 0.56 | 33 k | 17 k | 18 | 6 | aucune | aucune | — | 0-0.95 / 0.25-0.7 | 0.068 × 0.044 × 0.068 | 590 k | 30.1 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/micromoteur_faulhaber_2232_bx4_entier.glb` | 1.34 | 40 k | 45 k | 49 | 17 | toutes | aucune | — | 0-1 / 0.16-0.6 | 0.022 × 0.074 × 0.022 | 1171 k | 23.3 | 0 | libre (modélisé pour ce projet) |
| `proceduraux/plaque_moteur_j3_sr3ia_entier.glb` | 0.14 | 4,7 k | 4,4 k | 3 | 2 | toutes | aucune | — | 0.65-0.75 / 0.4-0.45 | 0.106 × 0.025 × 0.048 | 323 k | 12.5 | 0 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_harmonique_csf11_50_entier.glb` | 1.75 | 56 k | 59 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.04 × 0.026 × 0.04 | 3921 k | 15.6 | 4.9 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_harmonique_csf14_50_entier.glb` | 1.78 | 57 k | 59 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.05 × 0.029 × 0.05 | 2610 k | 15.4 | 4.8 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_harmonique_csf20_entier.glb` | 3.11 | 113 k | 100 k | 25 | 7 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.093 × 0.046 × 0.093 | 1243 k | 11.3 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_harmonique_csf5_30_2xh_f_entier.glb` | 1.88 | 69 k | 60 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.022 × 0.021 × 0.022 | 8937 k | 14.3 | 0.8 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_harmonique_csf8_50_2xh_f_entier.glb` | 2.62 | 96 k | 84 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.032 × 0.031 × 0.032 | 5196 k | 14.4 | 1.6 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_harmonique_csf8_50_entier.glb` | 1.68 | 53 k | 56 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.03 × 0.022 × 0.03 | 6917 k | 16.5 | 5.3 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_rv_ecorche.glb` | 1.23 | 95 k | 48 k | 77 | 7 | aucune | aucune | — | 0-1 / 0.16-0.6 | 0.164 × 0.097 × 0.164 | 420 k | 19.2 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/reducteur_rv_entier.glb` | 1.25 | 98 k | 50 k | 77 | 7 | aucune | aucune | — | 0-1 / 0.16-0.6 | 0.164 × 0.097 × 0.164 | 393 k | 19.2 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/scara_vis_a_billes_cannelee_bns2020_entier.glb` | 5.43 | 176 k | 182 k | 34 | 9 | toutes | aucune | — | 0-1 / 0.16-0.8 | 0.156 × 0.454 × 0.08 | 708 k | 19.7 | 0.3 | libre (modélisé pour ce projet) |
| `proceduraux/scara_vis_a_billes_cannelee_ecorche.glb` | 1.41 | 82 k | 41 k | 32 | 8 | aucune | aucune | — | 0-1 / 0.16-0.8 | 0.136 × 0.33 × 0.086 | 568 k | 14 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/scara_vis_a_billes_cannelee_entier.glb` | 1.41 | 84 k | 42 k | 32 | 8 | aucune | aucune | — | 0-1 / 0.16-0.8 | 0.136 × 0.33 × 0.086 | 557 k | 14.1 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_ac_ecorche.glb` | 1.52 | 102 k | 52 k | 64 | 21 | aucune | aucune | — | 0-1 / 0.05-0.92 | 0.084 × 0.179 × 0.109 | 316 k | 27 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_ac_entier.glb` | 1.73 | 121 k | 62 k | 66 | 21 | aucune | aucune | — | 0-1 / 0.05-0.92 | 0.084 × 0.179 × 0.109 | 300 k | 27.3 | 100 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_fanuc_b02is_entier.glb` | 3.12 | 94 k | 104 k | 85 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.085 × 0.085 | 920 k | 24.2 | 0 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_fanuc_b03is_frein_entier.glb` | 3.57 | 109 k | 119 k | 99 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.134 × 0.085 | 685 k | 23.6 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_fanuc_b04is_entier.glb` | 4.25 | 126 k | 143 k | 92 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.1 × 0.15 | 623 k | 24.5 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_fanuc_b04is_frein_entier.glb` | 4.91 | 149 k | 165 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.127 × 0.15 | 557 k | 23.4 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux/servomoteur_fanuc_b05is_frein_entier.glb` | 4.92 | 149 k | 165 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.141 × 0.15 | 493 k | 23.4 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux_site/actionneur_harmonic_fha11c_entier.glb` | 7.99 | 288 k | 264 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.116 × 0.056 × 0.075 | 2165 k | 16 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/actionneur_harmonic_fha8c_entier.glb` | 7.3 | 263 k | 241 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.111 × 0.049 × 0.068 | 2647 k | 16.2 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/bloc_moteur_reducteur_abb_irb360_axes13_entier.glb` | 13.96 | 545 k | 456 k | 90 | 25 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.297 × 0.368 × 0.222 | 512 k | 12 | 0.1 | libre (modélisé pour ce projet) |
| `proceduraux_site/boitier_piles_4c_fanuc_entier.glb` | 2.77 | 102 k | 90 k | 21 | 11 | toutes | aucune | — | 0-0.95 / 0.25-0.7 | 0.09 × 0.088 × 0.077 | 748 k | 16.2 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/frein_j3_sr3ia_entier.glb` | 1.95 | 81 k | 61 k | 13 | 11 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.044 × 0.037 × 0.045 | 3270 k | 8.9 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/micromoteur_faulhaber_2232_bx4_entier.glb` | 2.08 | 72 k | 68 k | 49 | 17 | toutes | aucune | — | 0-1 / 0.16-0.6 | 0.022 × 0.074 × 0.022 | 2137 k | 19.1 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/plaque_moteur_j3_sr3ia_entier.glb` | 1.3 | 43 k | 43 k | 3 | 2 | toutes | aucune | — | 0.65-0.75 / 0.4-0.45 | 0.106 × 0.025 × 0.048 | 2785 k | 12.3 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/reducteur_harmonique_csf11_50_entier.glb` | 3.09 | 121 k | 98 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.04 × 0.026 × 0.04 | 8234 k | 10.5 | 0.3 | libre (modélisé pour ce projet) |
| `proceduraux_site/reducteur_harmonique_csf14_50_entier.glb` | 2.93 | 115 k | 93 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.05 × 0.029 × 0.05 | 5124 k | 10.8 | 0.3 | libre (modélisé pour ce projet) |
| `proceduraux_site/reducteur_harmonique_csf20_entier.glb` | 5.61 | 216 k | 179 k | 25 | 7 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.093 × 0.046 × 0.093 | 2375 k | 8.9 | 0.3 | libre (modélisé pour ce projet) |
| `proceduraux_site/reducteur_harmonique_csf5_30_2xh_f_entier.glb` | 3.5 | 144 k | 109 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.022 × 0.021 × 0.022 | 18587 k | 10.7 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/reducteur_harmonique_csf8_50_2xh_f_entier.glb` | 4.65 | 189 k | 146 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.032 × 0.031 × 0.032 | 10238 k | 11.5 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/reducteur_harmonique_csf8_50_entier.glb` | 2.92 | 114 k | 93 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.03 × 0.022 × 0.03 | 14468 k | 11.2 | 0.3 | libre (modélisé pour ce projet) |
| `proceduraux_site/scara_vis_a_billes_cannelee_bns2020_entier.glb` | 15.29 | 613 k | 449 k | 34 | 9 | toutes | aucune | — | 0-1 / 0.16-0.8 | 0.156 × 0.454 × 0.08 | 2441 k | 11.2 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/servomoteur_fanuc_b02is_entier.glb` | 5.26 | 184 k | 171 k | 85 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.085 × 0.085 | 1773 k | 18.8 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/servomoteur_fanuc_b03is_frein_entier.glb` | 5.99 | 209 k | 195 k | 99 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.134 × 0.085 | 1302 k | 18.2 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/servomoteur_fanuc_b04is_entier.glb` | 7.06 | 239 k | 233 k | 92 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.1 × 0.15 | 1168 k | 19.7 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/servomoteur_fanuc_b04is_frein_entier.glb` | 8.2 | 281 k | 270 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.127 × 0.15 | 1043 k | 18.7 | 0 | libre (modélisé pour ce projet) |
| `proceduraux_site/servomoteur_fanuc_b05is_frein_entier.glb` | 8.21 | 282 k | 270 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.141 × 0.15 | 922 k | 18.7 | 0 | libre (modélisé pour ce projet) |

### `glb/outils`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `broches/ati_rcv-250.glb` | 0.33 | 3,9 k | 12 k | 5 | 5 | toutes | aucune | — | 0.2 / 0.7 | 0.225 × 0.104 × 0.083 | 51 k | 33.2 | 100 | CC0-1.0 |
| `broches/botrail_spindle-emsf3060.glb` | 0.39 | 4,6 k | 14 k | 3 | 3 | toutes | aucune | — | 0.2 / 0.7 | 0.046 × 0.194 × 0.046 | 215 k | 22.2 | 71.4 | CC0-1.0 |
| `changeurs/ati_9005-50-6091.glb` | 0.46 | 5,5 k | 16 k | 1 | 1 | toutes | aucune | — | 0.2 / 0.7 | 0.14 × 0.038 × 0.013 | 302 k | 32.8 | 99.4 | CC0-1.0 |
| `changeurs/botrail_tool-changer-a1-master.glb` | 0.08 | 4,4 k | 2,2 k | 1 | 0 | aucune | aucune | — | — | 0.063 × 0.073 × 0.028 | 332 k | 8.9 | 100 | CC0-1.0 |
| `changeurs/botrail_tool-changer-a1-tool.glb` | 0.04 | 2,2 k | 1,1 k | 1 | 0 | aucune | aucune | — | — | 0.071 × 0.063 × 0.026 | 164 k | 22.6 | 100 | CC0-1.0 |
| `changeurs/kosmek_swr0070-master.glb` | 0.55 | 4,6 k | 20 k | 2 | 2 | toutes | aucune | — | 0 / 0.47 | 0.049 × 0.05 × 0.042 | 390 k | 29 | 71 | CC0-1.0 |
| `changeurs/kosmek_swr0070-tool.glb` | 0.55 | 4,6 k | 20 k | 2 | 2 | toutes | aucune | — | 0 / 0.47 | 0.049 × 0.05 × 0.021 | 500 k | 29 | 71 | CC0-1.0 |
| `changeurs/onrobot_109498.glb` | 0.45 | 3,1 k | 15 k | 2 | 2 | toutes | partielles | — | 0 / 0.47 | 0.082 × 0.016 × 0.071 | 230 k | 20.6 | 90.6 | CC0-1.0 |
| `changeurs/robotiq_gripper-coupling.glb` | 0.27 | 3,2 k | 9,6 k | 1 | 1 | toutes | aucune | — | 0.2 / 0.7 | 0.075 × 0.075 × 0.014 | 220 k | 21.9 | 94.4 | BSD-3-Clause |
| `pinces/abb_servo.glb` | 0.55 | 16 k | 20 k | 8 | 5 | toutes | partielles | — | 0 / 0.47 | 0.083 × 0.069 × 0.136 | 297 k | 8.1 | 14.2 | CC0-1.0 |
| `pinces/franka_franka-hand.glb` | 0.53 | 8,3 k | 23 k | 3 | 2 | aucune | toutes | C2 R2 ≤32 | 1 / 1 | 0.063 × 0.205 × 0.138 | 113 k | 11.8 | 100 | Apache-2.0 |
| `pinces/onrobot_2fg7.glb` | 0.84 | 5,1 k | 35 k | 8 | 4 | toutes | partielles | — | 0 / 0.47 | 0.09 × 0.074 × 0.145 | 63 k | 2.5 | 64.8 | CC0-1.0 |
| `pinces/onrobot_3fg15.glb` | 0.23 | 4,5 k | 19 k | 12 | 4 | toutes | partielles | — | 0 / 0.47 | 0.143 × 0.13 × 0.157 | 53 k | 15.8 | 75.2 | CC0-1.0 |
| `pinces/onrobot_rg2.glb` | 0.47 | 15 k | 17 k | 20 | 7 | toutes | partielles | — | 0 / 0.47 | 0.15 × 0.181 × 0.071 | 116 k | 28.8 | 0.8 | CC0-1.0 |
| `pinces/onrobot_rg6.glb` | 0.47 | 16 k | 17 k | 20 | 7 | toutes | partielles | — | 0 / 0.47 | 0.212 × 0.071 × 0.216 | 84 k | 29 | 0.8 | CC0-1.0 |
| `pinces/robotiq_2f-140.glb` | 2.17 | 30 k | 91 k | 11 | 1 | toutes | aucune | — | 0.2 / 0.7 | 0.075 × 0.212 × 0.202 | 336 k | 19 | 75.2 | BSD-3-Clause |
| `pinces/robotiq_2f-85.glb` | 8.89 | 159 k | 478 k | 12 | 2 | toutes | aucune | — | 0.2 / 0.7 | 0.075 × 0.152 × 0.155 | 2041 k | 14.1 | 79 | BSD-2-Clause + CC0-1.0 |
| `pinces/robotiq_3-finger.glb` | 1.04 | 23 k | 44 k | 13 | 1 | toutes | aucune | — | 0 / 0.2 | 0.221 × 0.217 × 0.13 | 106 k | 16.2 | 77.3 | BSD-3-Clause |
| `pinces/robotiq_hand-e.glb` | 0.84 | 8,4 k | 36 k | 7 | 4 | toutes | partielles | — | 0 / 0.47 | 0.075 × 0.146 × 0.075 | 139 k | 4.9 | 30.2 | CC0-1.0 |
| `pinces/schunk_mpg-plus-25.glb` | 0.41 | 4,7 k | 16 k | 4 | 2 | toutes | partielles | — | 0 / 0.47 | 0.026 × 0.027 × 0.019 | 1081 k | 0 | 54.8 | CC0-1.0 |
| `pinces/smc_jmhz2-16d-x7400b.glb` | 1.57 | 8,0 k | 64 k | 8 | 4 | toutes | partielles | — | 0 / 0.47 | 0.085 × 0.072 × 0.135 | 148 k | 11.2 | 68.5 | CC0-1.0 |
| `pinces/smc_mhz2-20d.glb` | 0.42 | 4,7 k | 18 k | 6 | 2 | toutes | partielles | — | 0 / 0.47 | 0.05 × 0.085 × 0.031 | 299 k | 8.2 | 41.4 | CC0-1.0 |
| `pinces/zimmer_hrc-03-116787.glb` | 0.74 | 6,4 k | 31 k | 7 | 3 | toutes | partielles | — | 0 / 0.47 | 0.102 × 0.07 × 0.135 | 121 k | 7.5 | 32.3 | CC0-1.0 |
| `soudage/botrail_weld-gun-c1.glb` | 0.08 | 4,1 k | 2,2 k | 2 | 0 | aucune | aucune | — | — | 0.788 × 0.66 × 0.3 | 2,6 k | 23.9 | 100 | CC0-1.0 |
| `soudage/botrail_weld-gun-x1.glb` | 2.06 | 27 k | 80 k | 67 | 9 | toutes | toutes | — | 0-0.88 / 0.26-0.82 | 1.161 × 0.302 × 0.532 | 12 k | 3.5 | 14.5 | CC0-1.0 |
| `soudage/daihen_bt350rd-30d-tmcu01.glb` | 1.77 | 5,6 k | 71 k | 6 | 6 | toutes | aucune | — | 0 / 0.47 | 0.276 × 0.335 × 0.182 | 66 k | 18.3 | 60.3 | CC0-1.0 |
| `soudage/nimak_95-020-516-p3u.glb` | 7.46 | 96 k | 287 k | 101 | 10 | toutes | aucune | — | 0.2 / 0.7 | 0.648 × 0.191 × 1.362 | 31 k | 33.2 | 100 | CC0-1.0 |
| `ventouses/botrail_vacuum-gripper-ecbpi.glb` | 1.48 | 22 k | 66 k | 28 | 8 | toutes | partielles | — | 0-0.8 / 0.2-0.76 | 0.141 × 0.118 × 0.135 | 134 k | 24.2 | 11.2 | CC0-1.0 |
| `ventouses/onrobot_vgc10.glb` | 0.54 | 9,5 k | 24 k | 11 | 3 | toutes | partielles | — | 0 / 0.47 | 0.1 × 0.113 × 0.1 | 87 k | 16.2 | 48 | CC0-1.0 |
| `ventouses/piab_picobot.glb` | 0.97 | 7,6 k | 38 k | 7 | 4 | toutes | partielles | — | 0 / 0.47 | 0.201 × 0.134 × 0.093 | 86 k | 17.1 | 72 | CC0-1.0 |
| `ventouses/robotiq_epick.glb` | 0.5 | 4,0 k | 19 k | 5 | 4 | toutes | partielles | — | 0 / 0.47 | 0.083 × 0.134 × 0.075 | 68 k | 10.4 | 72.7 | CC0-1.0 |
| `ventouses/robotiq_powerpick-10.glb` | 1.05 | 11 k | 43 k | 11 | 3 | toutes | partielles | — | 0 / 0.47 | 0.345 × 0.158 × 0.228 | 52 k | 14.5 | 59.5 | CC0-1.0 |
| `ventouses/robotiq_powerpick10-vacuum-unit.glb` | 0.38 | 2,4 k | 15 k | 3 | 3 | toutes | aucune | — | 0 / 0.47 | 0.22 × 0.352 × 0.182 | 7,8 k | 8.5 | 83.2 | CC0-1.0 |
| `ventouses/schmalz_pfyn-6-esd.glb` | 0.07 | 1,3 k | 1,8 k | 2 | 2 | toutes | partielles | — | 0 / 0.47 | 0.008 × 0.012 × 0.009 | 2923 k | 14.5 | 1 | CC0-1.0 |
| `ventouses/schmalz_scpmc-05.glb` | 0.93 | 5,1 k | 36 k | 3 | 3 | toutes | aucune | — | 0 / 0.47 | 0.094 × 0.012 × 0.074 | 298 k | 10.1 | 81.2 | CC0-1.0 |
| `ventouses/smc_zp3-t10umn-a5.glb` | 0.25 | 3,6 k | 8,3 k | 2 | 2 | toutes | partielles | — | 0 / 0.47 | 0.011 × 0.012 × 0.012 | 4419 k | 9.4 | 73.3 | CC0-1.0 |
| `visseuses/botrail_sd5-340.glb` | 0.01 | 384 | 198 | 3 | 2 | toutes | aucune | — | 0.2 / 0.7 | 0.086 × 0.311 × 0.086 | 5,2 k | 33.3 | 0 | CC0-1.0 |
| `visseuses/onrobot_103961-a50.glb` | 0.86 | 6,4 k | 32 k | 6 | 3 | toutes | partielles | — | 0 / 0.47 | 0.341 × 0.086 × 0.114 | 37 k | 21.1 | 66.3 | CC0-1.0 |
| `visseuses/onrobot_103961.glb` | 0.85 | 6,2 k | 31 k | 5 | 3 | toutes | partielles | — | 0 / 0.47 | 0.308 × 0.114 × 0.086 | 37 k | 20.8 | 67 | CC0-1.0 |
| `visseuses/onrobot_109301.glb` | 0.01 | 192 | 292 | 1 | 1 | toutes | toutes | — | 0 / 0.47 | 0.012 × 0.012 × 0.05 | 89 k | 33.3 | 0 | CC0-1.0 |

### `glb/pieces`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `ycb_003-cracker-box.glb` | 1.37 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.072 × 0.213 × 0.164 | 146 k | 0.2 | 0 | CC-BY-4.0 |
| `ycb_004-sugar-box.glb` | 1.61 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.049 × 0.094 × 0.176 | 324 k | 0 | 0 | CC-BY-4.0 |
| `ycb_005-tomato-soup-can.glb` | 1.42 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.068 × 0.068 × 0.102 | 553 k | 1.3 | 0 | CC-BY-4.0 |
| `ycb_006-mustard-bottle.glb` | 1.39 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.097 × 0.067 × 0.191 | 360 k | 0.3 | 0 | CC-BY-4.0 |
| `ycb_010-potted-meat-can.glb` | 1.28 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.102 × 0.06 × 0.084 | 496 k | 0.9 | 0 | CC-BY-4.0 |
| `ycb_025-mug.glb` | 1.16 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.117 × 0.093 × 0.081 | 295 k | 2.2 | 0 | CC-BY-4.0 |
| `ycb_035-power-drill.glb` | 1.03 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.184 × 0.057 × 0.188 | 274 k | 1.4 | 0 | CC-BY-4.0 |
| `ycb_036-wood-block.glb` | 1.37 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.104 × 0.206 × 0.103 | 191 k | 0.1 | 0 | CC-BY-4.0 |
| `ycb_061-foam-brick.glb` | 0.92 | 16 k | 8,2 k | 1 | 1 | toutes | toutes | C1 ≤1024 | 0 / 0.9 | 0.053 × 0.051 × 0.078 | 771 k | 0.2 | 0 | CC-BY-4.0 |

### `glb/postes`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `convoyeurs/ats_horizon10-curve90.glb` | 0.58 | 8,2 k | 25 k | 17 | 3 | toutes | toutes | — | 0.1-0.8 / 0.25-0.5 | 0.609 × 0.183 × 0.609 | 9,0 k | 33.6 | 0 | CC0-1.0 |
| `convoyeurs/ats_horizon10-shuttle.glb` | 0.13 | 1,9 k | 5,8 k | 7 | 3 | toutes | toutes | — | 0.1-0.65 / 0.34-0.5 | 0.152 × 0.095 × 0.102 | 26 k | 17.7 | 0 | CC0-1.0 |
| `convoyeurs/ats_horizon10-straight1000.glb` | 0.2 | 3,5 k | 11 k | 13 | 3 | toutes | toutes | — | 0.1-0.8 / 0.25-0.5 | 0.081 × 0.183 × 1 | 3,6 k | 19.2 | 0 | CC0-1.0 |
| `palettisation/mobile_industrial_robots_eu-pallet-lift-1350.glb` | 0.26 | 1,4 k | 9,8 k | 5 | 3 | toutes | partielles | — | 0 / 0.47 | 1.371 × 0.157 × 0.853 | 271 | 0 | 73.4 | CC0-1.0 |
| `palettisation/robotiq_ax10.glb` | 0.37 | 4,3 k | 13 k | 9 | 7 | toutes | partielles | — | 0 / 0.47 | 0.809 × 2.334 × 1.37 | 477 | 42.8 | 0 | CC0-1.0 |
| `peinture/botrail_biw-sedan.glb` | 2.01 | 24 k | 72 k | 1 | 1 | toutes | aucune | — | 0.35 / 0.45 | 4.1 × 1.265 × 1.777 | 650 | 8.3 | 1 | CC0-1.0 |
| `presse/ube_machinery_ub850is2-reference.glb` | 2.04 | 11 k | 78 k | 34 | 22 | toutes | partielles | — | 0 / 0.47 | 9.059 × 4.135 × 2.854 | 40 | 42.7 | 19.6 | CC0-1.0 |
| `soudage/daihen_cm-7403-r2.glb` | 7.24 | 84 k | 259 k | 9 | 9 | toutes | aucune | — | 0 / 0.47 | 0.254 × 0.611 × 0.393 | 39 k | 29.6 | 0.6 | CC0-1.0 |
| `soudage/daihen_cm-7403.glb` | 7.24 | 84 k | 259 k | 9 | 9 | toutes | aucune | — | 0 / 0.47 | 0.254 × 0.393 × 0.611 | 39 k | 29.6 | 0.6 | CC0-1.0 |
| `soudage/daihen_wb-p352l-r2.glb` | 4.82 | 45 k | 178 k | 10 | 10 | toutes | aucune | — | 0 / 0.47 | 0.395 × 0.71 × 0.646 | 9,1 k | 17.8 | 0 | CC0-1.0 |
| `soudage/daihen_wb-p352l.glb` | 4.82 | 45 k | 178 k | 10 | 10 | toutes | aucune | — | 0 / 0.47 | 0.395 × 0.646 × 0.71 | 9,1 k | 17.8 | 0 | CC0-1.0 |
| `soudage/yaskawa_motopos-d500.glb` | 0.31 | 17 k | 8,2 k | 3 | 1 | aucune | aucune | — | 0.2 / 0.7 | 0.5 × 0.545 × 0.935 | 3,5 k | 26.1 | 100 | BSD-3-Clause |
| `supports/misumi_rusa8-5050.glb` | 0.23 | 2,1 k | 8,3 k | 5 | 5 | toutes | aucune | — | 0 / 0.47 | 0.501 × 0.134 × 0.401 | 2,4 k | 42.8 | 4.5 | CC0-1.0 |
| `supports/swivellink_rb-ped-24-cb200.glb` | 0.07 | 780 | 1,9 k | 1 | 1 | toutes | toutes | — | 0 / 0.47 | 0.302 × 0.61 × 0.302 | 1,4 k | 33.8 | 66.7 | CC0-1.0 |
| `usinage/haas_vf-2-reference.glb` | 2.51 | 9,0 k | 98 k | 48 | 17 | toutes | partielles | — | 0 / 0.47 | 2.616 × 2.724 × 2.081 | 134 | 40 | 27.1 | CC0-1.0 |

### `glb/robots_articules`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `4axes_palettiseur/fanuc_m410ic-185.glb` | 0.88 | 35 k | 37 k | 11 | 3 | aucune | partielles | — | 0.3-1 / 0.47-0.55 | 2.867 × 2.693 × 1.105 | 1,4 k | 14.2 | 100 | CC0-1.0 |
| `6axes/abb_crb15000-5-95.glb` | 2.53 | 53 k | 158 k | 7 | 3 | aucune | aucune | — | 0.3 / 0.55 | 0.696 × 0.952 × 0.29 | 57 k | 7.7 | 100 | Apache-2.0 |
| `6axes/abb_irb6700-235-265.glb` | 2.95 | 61 k | 184 k | 9 | 1 | aucune | aucune | — | 0.3 / 0.55 | 2.463 × 2.3 × 0.816 | 5,2 k | 23.7 | 100 | Apache-2.0 |
| `6axes/fanuc_crx10ia.glb` | 4.18 | 87 k | 260 k | 21 | 5 | aucune | aucune | — | 1 / 0.9 | 0.802 × 0.855 × 0.393 | 38 k | 5.9 | 100 | Apache-2.0 + BSD-3-Clause |
| `6axes/fanuc_lrmate200id.glb` | 1.89 | 82 k | 75 k | 7 | 2 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 0.61 × 0.759 × 0.235 | 86 k | 7.5 | 100 | Apache-2.0 |
| `6axes/fanuc_m20id-25.glb` | 2.79 | 122 k | 109 k | 7 | 2 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 1.515 × 1.598 × 0.509 | 31 k | 10.5 | 100 | Apache-2.0 |
| `6axes/fanuc_m710id-50m.glb` | 1.61 | 73 k | 61 k | 7 | 2 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 1.958 × 2.013 × 0.643 | 13 k | 10.6 | 100 | Apache-2.0 |
| `6axes/fanuc_r2000ic-165f.glb` | 1.63 | 70 k | 65 k | 7 | 2 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 2.475 × 2.113 × 0.746 | 7,7 k | 17.5 | 100 | Apache-2.0 |
| `6axes/franka_fr3.glb` | 4.74 | 232 k | 162 k | 8 | 2 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 0.323 × 1.115 × 0.259 | 296 k | 8.1 | 100 | Apache-2.0 |
| `6axes/kawasaki_bx250l-b001.glb` | 1.97 | 44 k | 132 k | 50 | 4 | aucune | aucune | — | 0.3 / 0.55 | 0.75 × 2.275 × 2.592 | 3,3 k | 16.3 | 100 | CC0-1.0 |
| `6axes/kuka_kr210-l150.glb` | 1.59 | 34 k | 85 k | 7 | 2 | aucune | partielles | — | 0.3-1 / 0.47-0.55 | 2.581 × 2.247 × 0.86 | 1,9 k | 10.9 | 100 | CC0-1.0 |
| `6axes/kuka_kr6-r900-2.glb` | 1.47 | 39 k | 83 k | 7 | 3 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 1.373 × 0.49 × 0.269 | 26 k | 16.5 | 100 | Apache-2.0 |
| `6axes/mitsubishi_electric_rv-5as-d.glb` | 21.2 | 441 k | 1324 k | 7 | 3 | aucune | aucune | — | 0.3 / 0.55 | 0.297 × 1.289 × 0.317 | 348 k | 4.6 | 100 | Apache-2.0 |
| `6axes/universal_robots_ur20.glb` | 0.26 | 7,4 k | 14 k | 7 | 1 | aucune | aucune | — | 0.3 / 0.55 | 1.763 × 0.325 × 0.465 | 3,4 k | 33.2 | 100 | CC0-1.0 + BSD-3-Clause |
| `6axes/universal_robots_ur5e.glb` | 5.51 | 122 k | 337 k | 7 | 2 | aucune | aucune | — | 0.3-1 / 0.55-0.9 | 0.932 × 0.234 × 0.308 | 187 k | 6.4 | 100 | BSD-3-Clause |
| `6axes/yaskawa_gp180-120.glb` | 4.07 | 85 k | 254 k | 7 | 1 | aucune | aucune | — | 0.3 / 0.55 | 2.625 × 2.253 × 0.637 | 9,3 k | 20.6 | 100 | BSD-3-Clause |
| `double_bras/abb_irb14000-05-05.glb` | 0.77 | 54 k | 47 k | 15 | 2 | aucune | partielles | — | 0.3-1 / 0.47-0.55 | 0.956 × 0.734 × 0.486 | 18 k | 0.7 | 100 | CC0-1.0 |
| `scara/fanuc_sr-3ia.glb` | 0.64 | 31 k | 22 k | 5 | 1 | aucune | aucune | — | 0.3 / 0.55 | 0.612 × 0.558 × 0.14 | 35 k | 6 | 100 | CC0-1.0 |

### `glb/robots_urdf`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `6axes/abb_irb120.glb` | 1.93 | 40 k | 120 k | 7 | 2 | aucune | aucune | — | 0.3 / 0.55 | 0.585 × 0.7 × 0.219 | 29 k | 19 | 100 | MIT |
| `6axes/abb_irb2400.glb` | 0.31 | 13 k | 13 k | 7 | 2 | aucune | aucune | — | 0.3 / 0.55 | 1.414 × 1.565 × 0.833 | 3,0 k | 26.8 | 100 | MIT |
| `6axes/meca500.glb` | 2.37 | 58 k | 139 k | 7 | 1 | aucune | aucune | — | 0.3 / 0.55 | 0.276 × 0.331 × 0.101 | 250 k | 15.9 | 100 | MIT |
| `6axes/puma560.glb` | 0.4 | 8,1 k | 24 k | 7 | 1 | aucune | aucune | — | 0.3 / 0.55 | 0.735 × 0.824 × 0.524 | 4,4 k | 15.4 | 100 | MIT |
| `6axes/staubli_rx160.glb` | 2.04 | 42 k | 127 k | 7 | 2 | aucune | aucune | — | 0.3 / 0.55 | 0.56 × 2.109 × 0.542 | 12 k | 11.6 | 100 | MIT |
| `7axes_redondant/motoman_sia10d.glb` | 0.48 | 9,9 k | 30 k | 8 | 3 | aucune | aucune | — | 0.3 / 0.55 | 0.238 × 1.235 × 0.225 | 10 k | 1.2 | 100 | MIT |
| `delta/delta_autoroboculture.glb` | 0.26 | 14 k | 39 k | 18 | 1 | aucune | aucune | — | 0.3 / 0.55 | 0.525 × 0.571 × 0.472 | 59 k | 31.7 | 100 | MIT |
| `delta/delta_korbinian1.glb` | 6.77 | 171 k | 514 k | 19 | 3 | aucune | aucune | — | 0.3 / 0.55 | 1.106 × 0.81 × 1.356 | 147 k | 20.1 | 100 | MIT |

### `glb/sketchfab`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `6axes/abb_irb120_plateforme.glb` | 3.8 | 83 k | 73 k | 69 | 7 | toutes | toutes | — | 0-0.76 / 0.19-0.6 | 0.635 × 1.444 × 0.698 | 16 k | 3.3 | 13.7 | CC BY 4.0 (tojek_vfx) |
| `6axes/basic_robot_arm.glb` | 2.23 | 14 k | 15 k | 1 | 1 | toutes | toutes | C1 R1 O1 E1 ≤1024 | 0.12 / 1 | 0.782 × 1.181 × 0.629 (mm ?) | 5,9 k | 19.7 | 0.1 | CC BY 4.0 (Blender3D) |
| `6axes/black_honey_robotic_arm.glb` | 10.13 | 73 k | 57 k | 64 | 2 | toutes | toutes | C2 N2 R2 E2 ≤1024 | 1 / 1 | 0.962 × 1.018 × 1.439 | 26 k | 8.6 | 1 | CC BY 4.0 (re1monsen) |
| `6axes/kuka_manipulateur.glb` | 3.82 | 19 k | 16 k | 9 | 6 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 0-1 / 0.15-1 | 9.417 × 4.103 × 9.417 | 62 | 16.1 | 0.7 | CC BY 4.0 (Hrofti) |
| `6axes/robotic_manipulator.glb` | 1.93 | 38 k | 45 k | 38 | 10 | toutes | toutes | — | 0-1 / 0.29-1 | 3.489 × 9.624 × 10.142 | 147 | 18 | 3 | CC BY 4.0 (outoftim3) |
| `armoire/armoire_bleue_scan.glb` | 16.51 | 329 k | 207 k | 4 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 0 / 0.57 | 1.425 × 1.272 × 0.647 | 57 k | 2.8 | 0 | CC BY 4.0 (3dhdscan) |
| `armoire/armoire_electrique_pbr.glb` | 1.77 | 124 | 170 | 1 | 1 | toutes | toutes | C1 N1 ≤1024 | 1 / 1 (spéc.-brillance) | 0.45 × 0.615 × 0.165 (cm ?) | 196 | 32.9 | 0 | CC BY 4.0 (pinokio21) |
| `armoire/arret_urgence.glb` | 1.46 | 9,7 k | 7,5 k | 4 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 1 / 1 | 2 × 1.855 × 2 (cm ?) | 417 | 3.1 | 0 | CC BY 4.0 (Miljan Bojovic) |
| `armoire/composants_electroniques.glb` | 1.45 | 28 k | 29 k | 46 | 39 | toutes | partielles | C1 N1 ≤1024 | 0-1 / 0-1 | 0.054 × 0.035 × 0.081 | 641 k | 8 | 3.1 | CC BY 4.0 (Lara Sophie Schütt) |
| `armoire/disjoncteur_triphase.glb` | 4.22 | 70 k | 136 k | 14 | 6 | toutes | partielles | — | 0-1 / 0-1 | 1.5 × 2 × 0.83 (mm ?) | 4,2 k | 17.6 | 92.6 | CC BY 4.0 (bentalebahmed98) |
| `armoire/pupitre_abb_flexpendant.glb` | 13.81 | 471 k | 334 k | 11 | 8 | toutes | partielles | C3 ≤512 | 0 / 0.5 | 0.275 × 0.202 × 0.121 | 854 k | 7 | 0.5 | CC BY 4.0 (bluoppVR) |
| `atelier/accessoires_usine_hd.glb` | 25.33 | 7,8 k | 6,3 k | 13 | 9 | toutes | toutes | C9 N9 R9 O9 ≤1024 | 1 / 1 | 7.969 × 2.403 × 7.969 | 77 | 5.4 | 0 | CC BY 4.0 (lumoize) |
| `atelier/baladeuse_industrielle.glb` | 6.66 | 19 k | 21 k | 2 | 2 | toutes | toutes | C2 N2 R2 ≤1024 | 1 / 1 | 0.716 × 1.106 × 1.581 (cm ?) | 25 k | 15.2 | 1.8 | CC BY 4.0 (denis_cliofas) |
| `atelier/cartons_lot_2.glb` | 2.78 | 1,2 k | 902 | 11 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 1 / 1 | 1.446 × 0.85 × 0.943 | 243 | 0 | 0 | CC BY 4.0 (NotAnotherApocalypticCo.) |
| `atelier/cartons_usages.glb` | 6.1 | 3,3 k | 2,5 k | 2 | 2 | toutes | toutes | C2 N2 R2 O2 ≤1024 | 0 / 1 | 3.676 × 1.783 × 4.217 | 82 | 23.3 | 0 | CC BY 4.0 (TooManyDemons) |
| `atelier/chariot_elevateur.glb` | 8.01 | 173 k | 106 k | 2 | 1 | toutes | toutes | C1 ≤1024 | 0 / 1 | 14.909 × 14.406 × 17.963 | 332 | 0.1 | 0 | CC BY 4.0 (alban) |
| `atelier/chariot_elevateur_leger.glb` | 7.27 | 9,6 k | 10,0 k | 3 | 3 | toutes | toutes | C3 N3 R3 O3 E1 ≤1024 | 1 / 1 | 1.56 × 2.678 × 4.258 (cm ?) | 211 | 19.8 | 0 | CC BY 4.0 (louis-muir) |
| `atelier/cones_de_signalisation.glb` | 5.02 | 19 k | 16 k | 32 | 2 | toutes | toutes | C2 N2 R2 O2 E1 ≤1024 | 1 / 1 +vernis | 2.379 × 1.651 × 3.292 | 834 | 16.8 | 3.8 | CC BY 4.0 (NotAnotherApocalypticCo.) |
| `atelier/convoyeur_caoutchouc.glb` | 3.08 | 9,2 k | 11 k | 5 | 2 | toutes | toutes | C2 N1 R1 O1 ≤1024 | 1 / 1 (spéc.-brillance) | 0.942 × 0.749 × 2 | 1,1 k | 21.9 | 11.4 | CC BY 4.0 (scailman) |
| `atelier/etabli_2.glb` | 18.14 | 56 k | 65 k | 65 | 36 | toutes | toutes | C29 ≤1024 | 0 / 1 | 1.522 × 2.585 × 2.108 | 856 | 19.2 | 3.2 | CC BY 4.0 (borsh_and) |
| `atelier/etabli_ancien.glb` | 23.89 | 25 k | 20 k | 88 | 6 | toutes | toutes | C6 N6 R6 O6 E1 ≤1024 | 1 / 1 | 0.699 × 2.137 × 2.492 | 1,7 k | 22 | 3.6 | CC BY 4.0 (Oliver Triplett) |
| `atelier/etagere_atelier.glb` | 5.24 | 25 k | 24 k | 2 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 3.587 × 1.882 × 0.642 | 1,2 k | 11.8 | 0 | CC BY 4.0 (Dmitriy Mitroshin) |
| `atelier/fraiseuse.glb` | 5.86 | 123 k | 100 k | 14 | 14 | toutes | toutes | C14 ≤1024 | 0-1 / 0.084-1 | 4.451 × 4.453 × 4.431 (mm ?) | 2,0 k | 7.8 | 1.4 | CC BY 4.0 (LordSamueliSolo) |
| `atelier/plafond_industriel_modulaire.glb` | 21.86 | 226 k | 180 k | 1036 | 19 | toutes | toutes | C19 N9 R5 ≤1024 | 0-1 / 0.2-1 | 14.157 × 14.163 × 14.167 (mm ?) | 358 | 17.3 | 2.9 | CC BY 4.0 (LordSamueliSolo) |
| `atelier/transpalette.glb` | 3.75 | 4,5 k | 4,9 k | 1 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 4.731 × 3.489 × 1.71 (cm ?) | 176 | 26.1 | 6.6 | CC BY 4.0 (Kwon_Hyuk) |
| `cellules/cellule_assemblage_solaire_abb.glb` | 20.64 | 560 k | 512 k | 293 | 57 | toutes | partielles | C1 ≤512 | 0 / 0.5 | 8 × 1.821 × 3 | 5,3 k | 20.1 | 0.8 | CC BY 4.0 (bluoppVR) |
| `cellules/cellule_chargement_abb.glb` | 14.18 | 370 k | 361 k | 240 | 42 | toutes | partielles | C1 ≤256 | 0 / 0.5 | 11 × 3.512 × 7 | 1,2 k | 21.9 | 3.4 | CC BY 4.0 (bluoppVR) |
| `cellules/cellule_cobot_palettisation.glb` | 17.3 | 207 k | 270 k | 128 | 13 | toutes | toutes | — | 0-1 / 0-1 | 6.18 × 2.412 × 6.18 | 1,5 k | 9.6 | 22.6 | CC BY 4.0 (bartdesign) |
| `cellules/cellule_soudage_abb.glb` | 35.39 | 1089 k | 863 k | 181 | 76 | toutes | partielles | C1 ≤256 | 0 / 0.5 | 6.6 × 2.358 × 4.5 | 7,0 k | 11.3 | 0.9 | CC BY 4.0 (bluoppVR) |
| `cellules/cellule_soudage_echappement_abb.glb` | 39.01 | 1182 k | 963 k | 181 | 59 | toutes | partielles | C1 ≤256 | 0 / 0.5 | 8 × 2.591 × 5 | 5,0 k | 15 | 0.9 | CC BY 4.0 (bluoppVR) |
| `cellules/ligne_delta_et_6axes_abb.glb` | 8.13 | 229 k | 204 k | 189 | 31 | toutes | partielles | C1 ≤1024 | 0 / 0.99-1 | 6.846 × 2.049 × 5.311 | 4,2 k | 12 | 14.6 | CC BY 4.0 (Satyam.Patel) |
| `centrifugeuse/centrifugeuse_diybio.glb` | 2.34 | 38 k | 45 k | 706 | 10 | toutes | aucune | — | 0 / 0.6 | 12.12 × 4.909 × 7.826 | 52 | 37 | 15.5 | CC BY 4.0 (ProgressTH) |
| `centrifugeuse/pipette.glb` | 0.56 | 19 k | 10 k | 5 | 2 | toutes | toutes | — | 0 / 0.6 | 0.155 × 0.677 × 0.047 (cm ?) | 169 k | 0.8 | 0.2 | CC BY 4.0 (tompat2552) |
| `centrifugeuse/portoir_tubes.glb` | 3.13 | 1,4 k | 1,3 k | 5 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 2.044 × 1.682 × 0.5 | 122 | 17.4 | 0 | CC BY 4.0 (dbksbvjkbkv) |
| `centrifugeuse/tubes_essai.glb` | 0.49 | 7,7 k | 16 k | 1 | 1 | toutes | aucune | — | 0 / 0.6 | 0.27 × 0.247 × 0.183 (cm ?) | 50 k | 1.5 | 88.3 | CC BY 4.0 (Microsoft) |
| `centrifugeuse/verrerie_labo.glb` | 0.45 | 12 k | 8,6 k | 30 | 13 | toutes | toutes | — | 0-1 / 0.16-1 | 0.763 × 0.546 × 0.763 (mm ?) | 4,1 k | 13.7 | 3.9 | CC BY 4.0 (miqdadnaduthodi) |
| `chocolats/tablette_chocolat.glb` | 1.26 | 1,3 k | 949 | 1 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 0.16 / 1 | 6.581 × 0.24 × 2.803 | 32 | 1.7 | 0 | CC BY 4.0 (Blender3D) |
| `circuit/carte_microcontroleur.glb` | 2.89 | 14 k | 15 k | 2 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 0.86 | 0.021 × 0.004 × 0.052 | 4894 k | 28.9 | 0.2 | CC BY 4.0 (abdoubouam) |
| `circuit/carte_relais_pcb.glb` | 0.46 | 4,1 k | 3,9 k | 5 | 5 | toutes | partielles | C2 ≤1024 | 0 / 0.6 | 3.622 × 0.063 × 1.575 (mm ?) | 331 | 0.1 | 0 | CC BY 4.0 (rathyelectronics) |
| `circuit/station_fer_a_souder.glb` | 4.36 | 44 k | 28 k | 4 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 0.37 × 0.194 × 0.33 (cm ?) | 318 k | 4.5 | 0.5 | CC BY 4.0 (deslancer) |
| `circuit/station_fer_a_souder_2.glb` | 5.85 | 14 k | 15 k | 16 | 8 | toutes | toutes | C3 N2 R1 ≤1024 | 0-1 / 0.25-1 | 0.209 × 0.244 × 0.195 | 126 k | 16.1 | 10.6 | CC BY 4.0 (Lara Sophie Schütt) |
| `convoyeurs/convoyeur_caoutchouc.glb` | 3.08 | 9,2 k | 11 k | 5 | 2 | toutes | toutes | C2 N1 R1 O1 ≤1024 | 1 / 1 (spéc.-brillance) | 0.942 × 0.749 × 2 | 1,1 k | 21.9 | 11.4 | CC BY 4.0 (scailman) |
| `convoyeurs/convoyeur_et_cartons.glb` | 40.19 | 13 k | 15 k | 20 | 10 | toutes | toutes | C4 N2 ≤1024 | 0-0.83 / 0.34-0.99 | 3.747 × 3.172 × 14.461 (mm ?) | 98 | 20.4 | 28.5 | CC BY 4.0 (brendan wood) |
| `etabli/etabli.glb` | 3.84 | 15 k | 13 k | 4 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 3.721 × 1.75 × 0.728 (cm ?) | 647 | 11.8 | 1 | CC BY 4.0 (JJ Chalupnik) |
| `interieurs/cardan.glb` | 1.48 | 31 k | 34 k | 15 | 6 | toutes | toutes | — | 0.16-1 / 0-0.6 | 1.643 × 1.307 × 1.059 | 2,4 k | 12.1 | 15.1 | CC BY 4.0 (Nam Ds) |
| `interieurs/cardan_anime.glb` | 10.79 | 198 k | 149 k | 80 | 2 | toutes | toutes | C1 ≤1024 | 0 / 0.4-0.8 | 0.084 × 0.05 × 0.05 | 18192 k | 11.5 | 7.1 | CC BY 4.0 (AnsysLearn) |
| `interieurs/cardan_articule.glb` | 14.06 | 212 k | 156 k | 5 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 1 / 1 | 23.431 × 10.03 × 9.787 | 606 | 4.7 | 0.1 | CC BY 4.0 (ChamberSu1996) |
| `interieurs/differentiel_conique.glb` | 1.9 | 41 k | 42 k | 9 | 8 | toutes | toutes | — | 0-1 / 0-0.97 | 0.899 × 0.534 × 0.391 | 41 k | 28.8 | 1.2 | CC BY 4.0 (trinityscsp) |
| `interieurs/engrenage_hypoide.glb` | 2.52 | 76 k | 49 k | 4 | 3 | toutes | toutes | — | 0 / 0.6 | 1.103 × 0.458 × 0.857 | 48 k | 4.6 | 2.4 | CC BY 4.0 (C. Yamahata) |
| `interieurs/moteur_asynchrone.glb` | 1.35 | 45 k | 31 k | 4 | 3 | toutes | partielles | C1 ≤1024 | 0.74-1 / 0.2-0.33 | 0.229 × 0.302 × 0.392 (cm ?) | 43 k | 8.9 | 0 | CC BY 4.0 (Scarecrow_original) |
| `interieurs/moteur_sans_balais_detail.glb` | 5.74 | 122 k | 133 k | 28 | 10 | toutes | toutes | — | 0-1 / 0.069-0.6 | 0.89 × 1.193 × 1.859 | 10 k | 6.6 | 1.1 | CC BY 4.0 (Belzar Sirus) |
| `interieurs/reducteur_anime.glb` | 9.59 | 49 k | 37 k | 16 | 2 | toutes | toutes | C2 N2 R2 O2 ≤1024 | 1 / 1 | 2.432 × 2.715 × 3.867 (cm ?) | 441 | 13 | 2.3 | CC BY 4.0 (Dzhusi one) |
| `interieurs/reducteur_conique_cao.glb` | 20.96 | 607 k | 519 k | 93 | 14 | toutes | partielles | C9 ≤512 | 0.17-0.96 / 0.049-0.82 | 0.134 × 0.108 × 0.185 | 2354 k | 13.3 | 0.8 | CC BY 4.0 (T-FLEX CAD ST (Free)) |
| `interieurs/reducteur_harmonique_lsg.glb` | 4.42 | 149 k | 109 k | 2 | 1 | toutes | aucune | — | 1 / 0.18 | 0.41 × 0.93 × 0.93 (cm ?) | 22 k | 14.7 | 0.2 | CC BY 4.0 (Defy) |
| `interieurs/reducteur_planetaire_anime.glb` | 1.71 | 33 k | 38 k | 7 | 1 | toutes | toutes | — | 1 / 0.53 | 1.255 × 1.812 × 1.841 (cm ?) | 1,0 k | 19.9 | 0.6 | CC BY 4.0 (Dzhusi one) |
| `interieurs/reducteur_planetaire_cao.glb` | 10.96 | 383 k | 247 k | 142 | 8 | toutes | partielles | C2 ≤512 | 0 / 0.6 | 0.185 × 0.21 × 0.194 | 788 k | 5.8 | 0.2 | CC BY 4.0 (T-FLEX CAD ST (Free)) |
| `interieurs/reducteur_roue_et_vis.glb` | 10.47 | 240 k | 191 k | 46 | 14 | toutes | partielles | C4 ≤1024 | 0.45-1 / 0.03-0.54 | 0.144 × 0.17 × 0.16 | 864 k | 9.8 | 1.1 | CC BY 4.0 (T-FLEX CAD ST (Free)) |
| `interieurs/renvoi_conique_mecanisme.glb` | 3.35 | 74 k | 66 k | 47 | 15 | toutes | toutes | — | 0-1 / 0-1 | 0.322 × 0.157 × 0.15 | 336 k | 4.3 | 1.5 | CC BY 4.0 (trinityscsp) |
| `interieurs/rotor_moteur_asynchrone.glb` | 6.22 | 138 k | 142 k | 5 | 3 | toutes | toutes | — | 1 / 0.33-0.53 | 0.52 × 0.178 × 0.178 | 31 k | 33.1 | 0.2 | CC BY 4.0 (ciobanumihaiioan) |
| `interieurs/roulement_608zz.glb` | 1.18 | 30 k | 26 k | 2 | 2 | toutes | toutes | — | 0.96-1 / 0.15-0.2 +vernis | 1.656 × 2.273 × 2.248 | 973 | 11.3 | 0.2 | CC BY 4.0 (YouniqueĪdeaStudio) |
| `interieurs/scara_usine_cao.glb` | 21.41 | 802 k | 490 k | 8 | 1 | toutes | aucune | — | 0 / 0.6 | 3.453 × 3.608 × 1.508 (cm ?) | 25 k | 4.3 | 0 | CC BY 4.0 (jmarrs) |
| `interieurs/vis_a_billes_6mm.glb` | 4.55 | 170 k | 105 k | 2 | 1 | toutes | aucune | — | 0 / 0.6 | 0.03 × 0.096 × 0.017 | 34382 k | 2.6 | 0 | CC BY 4.0 (tvaisberg) |
| `mecanique/chaine_porte_cables.glb` | 1.23 | 36 k | 33 k | 1 | 1 | toutes | aucune | — | 0 / 0.53 | 1.846 × 0.484 × 0.618 (cm ?) | 7,8 k | 26.2 | 0 | CC BY 4.0 (YouniqueĪdeaStudio) |
| `mecanique/presse_etoupe_pg9.glb` | 0.04 | 900 | 820 | 1 | 1 | toutes | aucune | — | 0 / 0.6 | 0.188 × 0.341 × 0.21 (cm ?) | 2,5 k | 23.4 | 0 | CC BY 4.0 (3dltru) |
| `mecanique/rail_lineaire_mgn12.glb` | 0.76 | 17 k | 17 k | 1 | 1 | toutes | toutes | — | 0 / 0.6 | 0.27 × 0.1 × 0.46 (cm ?) | 37 k | 17 | 0.4 | CC BY 4.0 (3D Distributed) |
| `palettisation/cartons_lot.glb` | 2.69 | 110 | 236 | 1 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 1 / 1 (spéc.-brillance) | 1.543 × 0.71 × 1.097 | 20 | 52.3 | 25 | CC BY 4.0 (Pixel_Monster) |
| `palettisation/palette_bois.glb` | 3.69 | 304 | 576 | 20 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 1.008 × 0.144 × 1.221 (cm ?) | 80 | 56.1 | 0 | CC BY 4.0 (BlackMike) |
| `peinture/pistolet_peinture.glb` | 4.5 | 25 k | 22 k | 5 | 5 | toutes | toutes | C1 N4 R5 ≤1024 | 0-1 / 0.6 | 0.306 × 0.232 × 0.073 (cm ?) | 262 k | 0.8 | 0 | CC BY 4.0 (Aleksei Rozumnyi) |
| `pinces/pince_mecanisme.glb` | 0.28 | 4,1 k | 4,5 k | 14 | 5 | toutes | toutes | — | 0.84-1 / 0-0.2 | 0.079 × 0.027 × 0.175 | 150 k | 33.4 | 0 | CC BY 4.0 (trinityscsp) |
| `pinces/pince_robot_cao.glb` | 18.87 | 361 k | 218 k | 5 | 3 | toutes | toutes | C3 N3 R3 O3 ≤1024 | 1 / 1 | 0.962 × 1.049 × 0.96 | 47 k | 0.3 | 0.7 | CC BY 4.0 (The Motion Tree) |
| `pneumatique/compresseur.glb` | 4.49 | 18 k | 16 k | 6 | 4 | toutes | toutes | C3 N1 R1 ≤1024 | 0-1 / 0.36-1 | 0.434 × 0.669 × 0.757 (cm ?) | 4,8 k | 3.2 | 6.1 | CC BY 4.0 (Alex) |
| `pneumatique/distributeur_5_2.glb` | 1.01 | 25 k | 28 k | 33 | 1 | toutes | aucune | — | 0 / 0.6 | 0.055 × 0.019 × 0.107 | 622 k | 27.9 | 1.8 | CC BY 4.0 (Centurion University) |
| `presse/poste_presse_hydraulique.glb` | 0.72 | 9,7 k | 8,6 k | 1 | 1 | toutes | toutes | C1 E1 ≤1024 | 0 / 1 | 0.425 × 0.593 × 0.358 (mm ?) | 5,9 k | 13.1 | 0 | CC BY 4.0 (Bharath) |
| `presse/presse_electro_hydraulique.glb` | 3.42 | 87 k | 99 k | 12 | 9 | toutes | aucune | — | 0-1 / 0-0.6 +vernis | 7.295 × 7.887 × 3.266 | 405 | 8.2 | 37.8 | CC BY 4.0 (bluoppVR) |
| `presse/presse_hydraulique.glb` | 5.43 | 25 k | 29 k | 7 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 1 / 1 | 1.7 × 1.791 × 0.755 | 2,1 k | 11.2 | 0 | CC BY 4.0 (Scarecrow_original) |
| `soudure/bras_soudage.glb` | 1.02 | 31 k | 20 k | 2 | 1 | toutes | toutes | — | 0 / 0.6 | 2.435 × 5.668 × 3.95 | 547 | 9 | 5.2 | CC BY 4.0 (Jeremy E. Grayson) |
| `soudure/kit_soudage_atelier.glb` | 21.06 | 53 k | 43 k | 102 | 10 | toutes | toutes | C9 N7 R9 O7 ≤1024 | 0-1 / 0.6-1 | 4.792 × 5.81 × 9.926 | 292 | 10.6 | 0.1 | CC BY 4.0 (Rahul Kumar Dey) |
| `soudure/poste_soudage_mig.glb` | 4.72 | 5,9 k | 5,7 k | 1 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 1.757 × 1.308 × 0.935 | 717 | 29 | 0.8 | CC BY 4.0 (RAW) |
| `soudure/table_soudage.glb` | 3.89 | 3,5 k | 3,5 k | 1 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 2 × 1.05 × 0.808 | 1,0 k | 20.4 | 0 | CC BY 4.0 (Zuckergelee) |
| `tour/machine_cn_decoupe_laser.glb` | 10.2 | 237 k | 244 k | 324 | 37 | toutes | partielles | C6 E1 ≤1024 | 0-1 / 0-1 | 9.749 × 2.994 × 3.394 (mm ?) | 426 | 10.3 | 17.6 | CC BY 4.0 (vexhibition) |
| `tour/machine_cn_fraisage.glb` | 25.72 | 564 k | 563 k | 436 | 46 | toutes | partielles | C8 ≤1024 | 0-1 / 0-0.89 | 6.727 × 2.562 × 4.679 (mm ?) | 2,6 k | 6.2 | 14.9 | CC BY 4.0 (vexhibition) |
| `tour/pupitre_commande_numerique.glb` | 1.08 | 2,8 k | 4,3 k | 1 | 1 | toutes | toutes | C1 N1 R1 O1 ≤1024 | 1 / 1 | 4.699 × 0.551 × 3.583 (cm ?) | 55 | 39.9 | 4.4 | CC BY 4.0 (Vinny Passmore) |
| `tour/tour_etabli.glb` | 4.06 | 7,4 k | 7,8 k | 1 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 1 / 1 | 2 × 0.755 × 0.842 | 812 | 21 | 1.8 | CC BY 4.0 (Sergey Shavin) |
| `tour/tour_etabli_anime.glb` | 3.34 | 24 k | 18 k | 14 | 1 | toutes | toutes | C1 N1 R1 ≤1024 | 0.79 / 0.43 | 2.792 × 1.054 × 1.175 | 1,2 k | 6.7 | 0.4 | CC BY 4.0 (kg007) |

### `glb_atelier`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `atelier_modeles.glb` | 11.53 | 1181 k | 1023 k | 35 | 114 | toutes | partielles | N71 O71 ≤2048 | 0-1 / 0.05-0.95 +vernis | repères locaux | 309 k | 12 | 1.9 | Apache-2.0 (LR Mate) + CC0-1.0 (SR-3iA) + organes du projet : voir CREDITS.md |

Détail de `glb_atelier/atelier_modeles.glb` par modèle embarqué :

| Modèle | Tri. | Som. | Tri./m² | Vives % | Non liss. % |
|---|---|---|---|---|---|
| `bloc_abb` | 211 k | 195 k | 199 k | 15.4 | 0.1 |
| `hd` | 115 k | 116 k | 1269 k | 11.1 | 3.9 |
| `r3` | 123 k | 74 k | 328 k | 1.5 | 0 |
| `r6` | 197 k | 149 k | 205 k | 6.2 | 0.3 |
| `scara` | 139 k | 95 k | 194 k | 1.5 | 0.2 |
| `servo60` | 127 k | 135 k | 625 k | 24.5 | 0 |
| `servo60f` | 151 k | 156 k | 497 k | 23.2 | 0 |
| `vis` | 119 k | 104 k | 1072 k | 11.6 | 25.2 |

### `glb_realiste`

| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `_controle/fanuc_lrmate200id.glb` | 2.44 | 82 k | 60 k | 7 | 15 | toutes | aucune | — | 0 / 0.6 | 0.61 × 0.759 × 0.235 | 86 k | 7.5 | 7.1 | Apache-2.0 |
| `_controle/fanuc_sr-3ia.glb` | 0.86 | 31 k | 20 k | 5 | 13 | toutes | aucune | — | 0 / 0.6 | 0.612 × 0.558 × 0.14 | 35 k | 6 | 2.9 | CC0-1.0 |
| `_controle/kuka_kr6-r900-2.glb` | 1.37 | 39 k | 37 k | 7 | 7 | toutes | aucune | — | 0 / 0.6 | 1.373 × 0.49 × 0.269 | 26 k | 16.6 | 12.3 | Apache-2.0 |
| `interieurs/proceduraux/actionneur_harmonic_fha11c_entier.glb` | 4.36 | 118 k | 120 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.116 × 0.056 × 0.075 | 899 k | 22.7 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/actionneur_harmonic_fha8c_entier.glb` | 4.07 | 110 k | 112 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.111 × 0.049 × 0.068 | 1119 k | 22.8 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/bloc_moteur_reducteur_abb_irb360_axes13_entier.glb` | 6.66 | 188 k | 181 k | 90 | 25 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.297 × 0.368 × 0.222 | 177 k | 17.3 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/boitier_piles_4c_fanuc_entier.glb` | 1.86 | 53 k | 50 k | 21 | 11 | toutes | aucune | — | 0-0.95 / 0.25-0.7 | 0.09 × 0.088 × 0.077 | 391 k | 19.9 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/frein_j3_sr3ia_entier.glb` | 1.05 | 29 k | 29 k | 13 | 11 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.044 × 0.037 × 0.045 | 1158 k | 22.2 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/harmonic_drive_entier.glb` | 1.23 | 33 k | 34 k | 18 | 6 | toutes | aucune | — | 0-0.95 / 0.25-0.7 | 0.068 × 0.044 × 0.068 | 590 k | 30.1 | 17.5 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/micromoteur_faulhaber_2232_bx4_entier.glb` | 1.48 | 40 k | 40 k | 49 | 17 | toutes | aucune | — | 0-1 / 0.16-0.6 | 0.022 × 0.074 × 0.022 | 1171 k | 23.3 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/plaque_moteur_j3_sr3ia_entier.glb` | 0.16 | 4,7 k | 4,3 k | 3 | 2 | toutes | aucune | — | 0.65-0.75 / 0.4-0.45 | 0.106 × 0.025 × 0.048 | 323 k | 12.5 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_harmonique_csf11_50_entier.glb` | 2.22 | 56 k | 64 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.04 × 0.026 × 0.04 | 3921 k | 15.6 | 25 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_harmonique_csf14_50_entier.glb` | 2.25 | 57 k | 65 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.05 × 0.029 × 0.05 | 2610 k | 15.4 | 24.2 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_harmonique_csf20_entier.glb` | 3.83 | 113 k | 103 k | 25 | 7 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.093 × 0.046 × 0.093 | 1243 k | 11.3 | 4 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_harmonique_csf5_30_2xh_f_entier.glb` | 2.35 | 69 k | 62 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.022 × 0.021 × 0.022 | 8937 k | 14.3 | 7.4 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_harmonique_csf8_50_2xh_f_entier.glb` | 3.28 | 96 k | 88 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.032 × 0.031 × 0.032 | 5196 k | 14.4 | 8.8 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_harmonique_csf8_50_entier.glb` | 2.12 | 53 k | 61 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.03 × 0.022 × 0.03 | 6917 k | 16.5 | 26.9 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/reducteur_rv_entier.glb` | 3.62 | 98 k | 99 k | 77 | 7 | toutes | aucune | — | 0-1 / 0.16-0.6 | 0.164 × 0.097 × 0.164 | 393 k | 19.2 | 24.6 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/scara_vis_a_billes_cannelee_bns2020_entier.glb` | 7.21 | 176 k | 211 k | 34 | 9 | toutes | aucune | — | 0-1 / 0.16-0.8 | 0.156 × 0.454 × 0.08 | 708 k | 19.7 | 32.5 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/scara_vis_a_billes_cannelee_entier.glb` | 2.89 | 84 k | 77 k | 32 | 8 | toutes | aucune | — | 0-1 / 0.16-0.8 | 0.136 × 0.33 × 0.086 | 557 k | 14.1 | 13.5 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/servomoteur_ac_entier.glb` | 4.59 | 121 k | 129 k | 66 | 21 | toutes | aucune | — | 0-1 / 0.05-0.92 | 0.084 × 0.179 × 0.109 | 300 k | 27.3 | 0.9 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/servomoteur_fanuc_b02is_entier.glb` | 3.5 | 94 k | 96 k | 85 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.085 × 0.085 | 920 k | 24.2 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/servomoteur_fanuc_b03is_frein_entier.glb` | 3.99 | 109 k | 109 k | 99 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.134 × 0.085 | 685 k | 23.6 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/servomoteur_fanuc_b04is_entier.glb` | 4.72 | 126 k | 131 k | 92 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.1 × 0.15 | 623 k | 24.5 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/servomoteur_fanuc_b04is_frein_entier.glb` | 5.47 | 149 k | 150 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.127 × 0.15 | 557 k | 23.4 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux/servomoteur_fanuc_b05is_frein_entier.glb` | 5.48 | 149 k | 150 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.141 × 0.15 | 493 k | 23.4 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/actionneur_harmonic_fha11c_entier.glb` | 9.63 | 288 k | 255 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.116 × 0.056 × 0.075 | 2165 k | 16 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/actionneur_harmonic_fha8c_entier.glb` | 8.84 | 263 k | 234 k | 92 | 26 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.111 × 0.049 × 0.068 | 2647 k | 16.2 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/bloc_moteur_reducteur_abb_irb360_axes13_entier.glb` | 17.43 | 545 k | 451 k | 90 | 25 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.297 × 0.368 × 0.222 | 512 k | 12 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/boitier_piles_4c_fanuc_entier.glb` | 3.38 | 102 k | 89 k | 21 | 11 | toutes | aucune | — | 0-0.95 / 0.25-0.7 | 0.09 × 0.088 × 0.077 | 748 k | 16.2 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/frein_j3_sr3ia_entier.glb` | 2.44 | 81 k | 60 k | 13 | 11 | toutes | aucune | — | 0-1 / 0.16-0.92 | 0.044 × 0.037 × 0.045 | 3270 k | 8.9 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/micromoteur_faulhaber_2232_bx4_entier.glb` | 2.46 | 72 k | 65 k | 49 | 17 | toutes | aucune | — | 0-1 / 0.16-0.6 | 0.022 × 0.074 × 0.022 | 2137 k | 19.1 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/plaque_moteur_j3_sr3ia_entier.glb` | 1.53 | 43 k | 42 k | 3 | 2 | toutes | aucune | — | 0.65-0.75 / 0.4-0.45 | 0.106 × 0.025 × 0.048 | 2785 k | 12.3 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/reducteur_harmonique_csf11_50_entier.glb` | 3.9 | 121 k | 102 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.04 × 0.026 × 0.04 | 8234 k | 10.5 | 5.1 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/reducteur_harmonique_csf14_50_entier.glb` | 3.71 | 115 k | 97 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.05 × 0.029 × 0.05 | 5124 k | 10.8 | 5.3 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/reducteur_harmonique_csf20_entier.glb` | 6.96 | 216 k | 181 k | 25 | 7 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.093 × 0.046 × 0.093 | 2375 k | 8.9 | 2.1 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/reducteur_harmonique_csf5_30_2xh_f_entier.glb` | 4.39 | 144 k | 110 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.022 × 0.021 × 0.022 | 18587 k | 10.7 | 1.5 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/reducteur_harmonique_csf8_50_2xh_f_entier.glb` | 5.85 | 189 k | 148 k | 23 | 8 | toutes | aucune | — | 0-1 / 0.16-0.7 | 0.032 × 0.031 × 0.032 | 10238 k | 11.5 | 2.2 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/reducteur_harmonique_csf8_50_entier.glb` | 3.68 | 114 k | 96 k | 16 | 6 | toutes | aucune | — | 0-1 / 0.16-0.55 | 0.03 × 0.022 × 0.03 | 14468 k | 11.2 | 5.4 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/scara_vis_a_billes_cannelee_bns2020_entier.glb` | 18.19 | 613 k | 450 k | 34 | 9 | toutes | aucune | — | 0-1 / 0.16-0.8 | 0.156 × 0.454 × 0.08 | 2441 k | 11.2 | 0.4 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/servomoteur_fanuc_b02is_entier.glb` | 6.2 | 184 k | 164 k | 85 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.085 × 0.085 | 1773 k | 18.8 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/servomoteur_fanuc_b03is_frein_entier.glb` | 7.06 | 209 k | 187 k | 99 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.198 × 0.134 × 0.085 | 1302 k | 18.2 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/servomoteur_fanuc_b04is_entier.glb` | 8.28 | 239 k | 222 k | 92 | 30 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.1 × 0.15 | 1168 k | 19.7 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/servomoteur_fanuc_b04is_frein_entier.glb` | 9.64 | 281 k | 258 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.127 × 0.15 | 1043 k | 18.7 | 0 | libre (modélisé pour ce projet) |
| `interieurs/proceduraux_site/servomoteur_fanuc_b05is_frein_entier.glb` | 9.65 | 282 k | 258 k | 110 | 32 | toutes | aucune | — | 0-1 / 0.05-0.95 | 0.245 × 0.141 × 0.15 | 922 k | 18.7 | 0 | libre (modélisé pour ce projet) |
| `robots_articules/6axes/fanuc_lrmate200id.glb` | 2.43 | 82 k | 60 k | 7 | 3 | toutes | aucune | — | 0-0.85 / 0.22-0.48 +vernis | 0.61 × 0.759 × 0.235 | 86 k | 7.5 | 7.1 | Apache-2.0 |
| `robots_articules/6axes/kuka_kr6-r900-2.glb` | 1.36 | 39 k | 37 k | 7 | 4 | toutes | aucune | — | 0-0.85 / 0.22-0.5 +vernis | 1.373 × 0.49 × 0.269 | 26 k | 16.6 | 12.3 | Apache-2.0 |
| `robots_articules/6axes/universal_robots_ur5e.glb` | 4.12 | 122 k | 110 k | 7 | 4 | toutes | aucune | — | 0-0.55 / 0.33-0.6 +vernis | 0.932 × 0.234 × 0.308 | 187 k | 6.4 | 13.3 | BSD-3-Clause |
| `robots_articules/scara/fanuc_sr-3ia.glb` | 0.85 | 31 k | 20 k | 5 | 6 | toutes | aucune | — | 0-0.85 / 0.22-0.85 +vernis | 0.612 × 0.558 × 0.14 | 35 k | 6 | 2.9 | CC0-1.0 |
| `robots_urdf/7axes_redondant/motoman_sia10d.glb` | 0.26 | 9,9 k | 5,4 k | 8 | 3 | toutes | aucune | — | 0-0.7 / 0.3-0.42 +vernis | 0.238 × 1.235 × 0.225 | 10 k | 1.2 | 0.6 | MIT |
| `robots_urdf/delta/delta_autoroboculture.glb` | 0.53 | 14 k | 14 k | 18 | 1 | toutes | aucune | — | 0 / 0.6 | 0.525 × 0.571 × 0.472 | 59 k | 31.7 | 0 | MIT |
| `robots_urdf/delta/delta_korbinian1.glb` | 6.11 | 171 k | 168 k | 19 | 3 | toutes | aucune | — | 0.25-0.85 / 0.33-0.48 +vernis | 1.106 × 0.81 × 1.356 | 147 k | 20.1 | 19.9 | MIT |

<!-- annexe:fin -->

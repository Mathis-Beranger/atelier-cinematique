# Crédits et licences

Le code écrit pour ce projet (`src/` hors `src/vendor/`, `outils/`, `annexes/`) est sous licence MIT (voir
[`LICENSE`](LICENSE)). Les éléments ci-dessous viennent d'ailleurs et gardent leur licence. Tous sont embarqués dans `atelier_autonome.html` ; les mêmes crédits s'affichent dans l'application
(menu **Réglages**).

## Bibliothèques et polices (`src/vendor/`)

| Élément | Auteur | Licence |
|---|---|---|
| [three.js](https://threejs.org) r128 et `OrbitControls` | three.js authors | MIT |
| [Inter](https://rsms.me/inter/) | Rasmus Andersson | SIL Open Font License 1.1 |
| [STIX Two Text](https://www.stixfonts.org) | The STI Pub Companies | SIL Open Font License 1.1 |
| [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) | Braille Institute of America | SIL Open Font License 1.1 |

## Robots (`glb_atelier/atelier_modeles.glb`)

| Modèle | Source | Licence |
|---|---|---|
| FANUC LR Mate 200iD (robot 6 axes) | maillages [ROS-Industrial `fanuc`](https://github.com/ros-industrial/fanuc), via le catalogue [botrail](https://huggingface.co/datasets/botrail/botrail-catalog) | [Apache 2.0](src/vendor/Apache-2.0.txt) |
| FANUC SR-3iA (SCARA, et Plan 3R à l'échelle 0,75) | catalogue [botrail](https://huggingface.co/datasets/botrail/botrail-catalog) | CC0 1.0 |

Modifications : bras étirés pour tomber exactement sur les cotes des leçons, normales recalculées, matières PBR, occlusion
ambiante précalculée, marquages peints (`outils/modeles/realiser_glb.py`, `outils/modeles/faire_atelier_glb.py`).
Les organes internes (servomoteur, réducteur harmonique, réducteur RV, vis à billes cannelée, rotules du Delta) et le robot Delta
sont modélisés pour ce projet (`outils/modeles/interieurs_proceduraux.py`, `src/`).

## Usine réelle (`glb_decor/decor.bin`, `decor_net.bin`)

| Élément | Source | Licence |
|---|---|---|
| Éclairage et fond photographié : HDRI *Empty Warehouse 01* | [Poly Haven](https://polyhaven.com/a/empty_warehouse_01) | CC0 1.0 |
| 26 modèles d'atelier (étagères, servante, chariots, fûts, bacs, carton, diable, coffrets, étau, poste de soudure, extincteur, alarme, panneau, outillage à main) | [Poly Haven](https://polyhaven.com/models) | CC0 1.0 |
| Matières : béton, carton, bois, aluminium, caoutchouc, tôle larmée, défauts de surface | [ambientCG](https://ambientcg.com) | CC0 1.0 |
| Chariot élévateur (*Forklift*), rack (*Pallet Rack*), palette (*Pallet Standard*), transpalette (*Pallet Jack*) | OpenRobotics, [Gazebo Fuel](https://app.gazebosim.org/OpenRobotics) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| Source de soudage DAIHEN Welbee P352L et dévidoir CM-7403 | catalogue [botrail](https://huggingface.co/datasets/botrail/botrail-catalog) | CC0 1.0 |

Modèles Gazebo Fuel : © OpenRobotics, CC BY 4.0. Modifiés (géométrie simplifiée, textures réduites, conversion en millimètres).
Panneau de sol de Poly Haven : texte anglais remplacé par sa version française.

## Pages du glossaire (`annexes/wiki/`)

Cinq pages animées, publiées avec le site. Le détail, page par page, est dans [`annexes/wiki/SOURCES.md`](annexes/wiki/SOURCES.md) ; chaque page cite les auteurs de ses modèles.

| Modèle | Auteur | Licence |
|---|---|---|
| [Electric Motor (high poly)](https://sketchfab.com/3d-models/048b9dc3095e44c0883b6b7944ad4916) | Scarecrow_original | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| [AC Induction Motor - Rotor](https://sketchfab.com/3d-models/2a46881bb0384c6397b307b4158b7a37) | ciobanumihaiioan | CC BY 4.0 |
| [Emergency Stop Button](https://sketchfab.com/3d-models/012e4809a41445ca9de17286f677fabb) | Miljan Bojovic | CC BY 4.0 |
| Raspberry Pi Pico (retiré de Sketchfab depuis ; copie [Objaverse 1.0](https://objaverse.allenai.org/), identifiant `79aba8c863a14b4682e34e241f2159d2`) | abdoubouam | CC BY 4.0 |
| [Simple rubber conveyor](https://sketchfab.com/3d-models/0819b51c59c3407cb98f0e2c75029e30) | scailman | CC BY 4.0 |
| [Set of Cardboard Boxes](https://sketchfab.com/3d-models/8986ba512f704ac5b253286a0d1ad8bb) | NotAnotherApocalypticCo. | CC BY 4.0 |
| Caméra RealSense D435, [realsense-ros](https://github.com/IntelRealSense/realsense-ros) | Intel | [Apache 2.0](src/vendor/Apache-2.0.txt) |
| FANUC LR Mate 200iD, [ROS-Industrial `fanuc`](https://github.com/ros-industrial/fanuc) | ROS-Industrial | [Apache 2.0](src/vendor/Apache-2.0.txt) |
| Sol en béton [ambientCG](https://ambientcg.com), éclairage *small_workshop* [Poly Haven](https://polyhaven.com/a/small_workshop) | ambientCG, Poly Haven | CC0 1.0 |

Modifications : modèles allégés, repeints, assemblés, et pour la plupart rendus en images.
Bibliothèques embarquées dans ces pages : three.js r128 (MIT) et React 18.3.1, `react` et `react-dom`, © Facebook, Inc. et ses contributeurs ([MIT](https://github.com/facebook/react/blob/v18.3.1/LICENSE)).

## Illustration du README

`docs/images/00_banniere.jpg` : image générée avec Gemini (Google), sans marque ni logo. Elle illustre le projet et ne montre pas
l'atelier ; les autres images du README sont des captures de l'atelier.

## Marques

FANUC, LR Mate, SR-3iA, DAIHEN, Welbee, Leroy-Somer, Raspberry Pi, Intel et les autres marques citées appartiennent à leurs propriétaires. Elles servent ici à
désigner les modèles réels représentés, dans un cadre pédagogique et non commercial ; ce projet n'est ni affilié à ces
entreprises ni approuvé par elles.

## Bibliothèque de travail (non publiée)

Les dossiers locaux `glb/`, `glb_realiste/`, `sources/` et `ressources/` (plusieurs Go) ne sont pas dans le dépôt. Les
licences de chaque modèle y sont relevées pièce par pièce (`glb/**/_licences/`, `ressources/manifeste.json`) ; la notice
[`glb/LISEZMOI.md`](glb/LISEZMOI.md) et le catalogue [`glb/catalogue.json`](glb/catalogue.json) les résument.

# Modéliser un composant d'après sa documentation

Cette chaîne passe d'une demande (« modélise un roulement à rouleaux croisés THK RU66 ») à un modèle 3D construit dans Blender aux
cotes du fabricant, contrôlé, rendu en aperçus Cycles et prêt à être intégré à l'atelier. La demande devient une **fiche** : un
fichier JSON qui dit d'où vient chaque cote et comment chaque pièce est construite. Tout le reste en découle :

```
fiche JSON (outils/modeles/specs/)  --faire_composant.py-->  Blender 4.5 (blender/depuis_spec.py, meca_blender.py)
     |                                                          |
     |                                                          +-> <nom>_entier.glb   (pièces en mm, axe z, nœud « racine »)
     |                                                          +-> <nom>.json         (rôles des pièces et des groupes, animation)
     |                                                          +-> <nom>_construction.json (journal : triangles, booléens)
     |                                                          +-> aperçus Cycles (--apercu captures/<date>_<sujet>)
     +--controler_composant.py-->  <nom>_controle.md      (cotes mesurées sur le GLB, maillage, interférences, budget, sources)
     +--blender/spec_extraits.py-->  <nom>_integration.md (extraits pour la chaîne et l'inspecteur : non appliqués)
```

Sortie par défaut : `glb/interieurs/composants/` (hors de la chaîne de l'atelier). Le modèle n'entre dans l'atelier qu'à l'étape
d'intégration, à la main (§ 6).

## 1. La règle des sources

Pour toute forme, cote, matière, couleur ou finition, on ne s'appuie que sur :

- les documentations techniques des fabricants : catalogues, manuels, plans cotés, brevets du fabricant ;
- les articles scientifiques de roboticiens et de mécaniciens, et les normes.

Pas de photos glanées, de forums, de sites grand public ni d'images générées. La fiche l'impose :

- chaque source a une **nature** (`fabricant`, `article`, `brevet` ou `norme`) et une adresse ou un fichier pour la retrouver ;
- chaque cote cite sa source **et l'endroit** (page, tableau, colonne, figure) ;
- une valeur qu'aucun document ne donne est marquée **`deduite`**, avec sa justification (le raisonnement, le calcul, la figure
  sur laquelle on s'appuie) ; elle n'est jamais inventée en silence ;
- la matière de chaque pièce suit la même règle (`matiere_source`) ;
- un nombre écrit en clair dans la construction (hors 0, ½, 1, 2, 90, 180, 360) est signalé : il doit devenir une cote nommée.

Quand une cote déduite peut être recoupée par un calcul publié, on l'écrit dans `coherence` (§ 4.4). Pour le RU66, le diamètre
des rouleaux, non publié, est recoupé par l'équation de la charge statique de base (ISO 76) et par les épaulements du catalogue.

## 2. Procédure

1. **Choisir la référence exacte** et trouver le plan coté du fabricant (catalogue PDF, fiche produit, manuel). Les ranger dans un
   dossier de travail, un dossier neuf par téléchargement. Noter l'adresse et la date de consultation.
2. **Relever les cotes** du tableau et du plan, avec page, ligne et colonne. Relever aussi le texte qui décrit la structure
   (nombre de pièces, angle de contact, joints, matières).
3. **Déduire ce qui manque** (nombre et taille des éléments roulants, jeux, chanfreins non cotés…), en écrivant chaque fois le
   raisonnement. Chercher un recoupement : une formule de norme ou d'article qui retrouve une valeur du catalogue.
4. **Écrire la fiche** dans `outils/modeles/specs/<nom>.json` (§ 4). Partir de la fiche du RU66, la plus complète.
5. **Valider** sans Blender (une seconde) :
   `outils/.venv/Scripts/python.exe outils/modeles/faire_composant.py outils/modeles/specs/<nom>.json --valider`
6. **Construire et contrôler** (quelques secondes, une minute avec les aperçus) :
   `outils/.venv/Scripts/python.exe outils/modeles/faire_composant.py outils/modeles/specs/<nom>.json --apercu captures/<AAAA-MM-JJ>_<sujet>`
7. **Lire le rapport** `glb/interieurs/composants/<nom>_controle.md` : verdict, contrôles en échec ou à regarder.
8. **Regarder les aperçus** (vues de sortie et d'entrée, éclaté, écorché, coupe, gros plans et coupes de la fiche). Comparer la
   coupe au plan du fabricant. Un contrôle vert ne dit pas que la forme est juste : corriger la fiche et recommencer.
9. **Intégrer** dans l'atelier en suivant `<nom>_integration.md` (§ 6), puis lancer `py -3.12 outils/verifier.py` et les captures
   de l'inspecteur.

## 3. Commandes

```
outils/.venv/Scripts/python.exe outils/modeles/faire_composant.py <fiche.json> [--valider] [--apercu <dossier>] [--sortie <dossier>] [--comparer <autre.glb>]
outils/.venv/Scripts/python.exe outils/modeles/controler_composant.py <fiche.json> <composant_entier.glb> [--rapport <construction.json>] [--sortie <controle.md>] [--comparer <autre.glb>]
outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
```

- `--valider` : validation seule, sans Blender.
- `--apercu` : rendus Cycles dans ce dossier.
- `--sortie` : dossier du GLB et des rapports. Pour l'intégration : `glb/interieurs/proceduraux`.
- `--comparer` : pièces de même nom dans un autre GLB (boîtes, triangles, volumes), par exemple un modèle fait à la main.
- Code de sortie : 0 si la fiche est valide et le contrôle OK, 1 sinon.

Blender est cherché comme pour la cuisson des cartes : variable `BLENDER`, sinon `%LOCALAPPDATA%/Programs/Blender/blender-*/`.

## 4. La fiche

Format `fiche-composant/1`. Les clés inconnues sont refusées, sauf les commentaires (`note`, `notes`, `commentaire`). Toutes les
grandeurs de la construction sont des **expressions** sur les cotes : `"rc + g + w_j"`, `"Dw / sqrt(2)"`.

### 4.1 Expressions

L'évaluateur lit l'arbre syntaxique et n'admet que :

- des nombres, des noms de cotes, `pi` et `tau` ;
- les opérations `+ − * / // % **` et les parenthèses ;
- les fonctions `sqrt sin cos tan asin acos atan atan2 hypot radians degrees min max abs floor ceil round`.

Les angles des fonctions trigonométriques sont en radians : `cos(radians(a))`. Attributs, indices, textes, comparaisons, appels
libres, puissances démesurées : refusés. Rien n'est exécuté.

### 4.2 Identité et sources

```json
"identite": {"cle": "ru66", "nom": "roulement_rouleaux_croises_thk_ru66", "titre": "…", "fabricant": "THK",
             "reference": "RU66UUCC0", "type": "…", "demande": "texte de la demande"},
"sources": [{"id": "T1", "titre": "…, p. A18-22", "editeur": "THK", "nature": "fabricant",
             "url": "https://…", "consulte": "2026-12-09"}]
```

- `cle` : la clé de l'organe dans l'atelier, un identifiant JavaScript.
- `nom` : le nom des fichiers, en minuscules, chiffres et `_`.

### 4.3 Cotes

```json
"d":  {"valeur": 35, "unite": "mm", "source": "T1", "ou": "p. A18-22, ligne RU 66, colonne d"},
"rc": {"expr": "dp / 2", "unite": "mm", "source": "T1", "ou": "rayon du cercle primitif"},
"Dw": {"valeur": 5, "unite": "mm", "deduite": "non publié : … (raisonnement, recoupement)"}
```

- `valeur` ou `expr`, l'un des deux.
- `unite` parmi `mm deg - kN N N·m kg g µm tr/min mm³ g/cm³`.
- `source` + `ou`, ou bien `deduite` (12 caractères au moins).
- L'ordre d'écriture est libre ; une dépendance circulaire est refusée.

### 4.4 Cohérence

Contrôles croisés entre documents, ou entre une cote déduite et un calcul publié :

```json
{"titre": "C0 recalculé (A1, éq. 3) contre C0 du catalogue", "a": "C0_eq3", "b": "C0", "tol": 0.06, "relative": true},
{"titre": "Enveloppe des rouleaux ≤ Dh", "a": "dp + Dw * sqrt(2)", "b": "Dh", "tol": 0, "comparaison": "inferieur"}
```

- `comparaison` : `egal` (par défaut), `inferieur` (a ≤ b) ou `superieur` (a ≥ b).
- `relative` : la tolérance est une fraction de b.

Un écart hors tolérance fait échouer le contrôle.

### 4.5 Groupes et pièces

```json
"groupes": [{"nom": "ru66", "parent": null, "role": "…"},
            {"nom": "ru66_bague_int", "parent": "ru66", "role": "…"}],
"pieces": [{"nom": "bague_interieure", "groupe": "ru66_bague_int", "matiere": "acier_rectifie",
            "matiere_source": {"deduite": "…"}, "role": "bague intérieure φ{d} : …", "animation": "out",
            "eclate": [1.2], "fiche": "ru_bague_int", "carter": false, "construction": [ … ]}]
```

- **Groupes** : le premier est la racine de l'organe ; un parent est déclaré avant ses enfants ; le nom `racine` est réservé à
  l'export.
- **Noms des pièces** : uniques, et ils ne finissent pas par `_<chiffres>` (l'atelier y lit un numéro d'exemplaire).
- **`matiere`** : une clé de `MAT` (`interieurs_proceduraux.py`) ; une matière inconnue est refusée.
- **`role`**, textes des fiches : `{expression}` est remplacé par sa valeur, avec la virgule décimale (`φ{D2}` → `φ8`).
- **`animation`** : un genre de `MECA_KIND` (`meca.js`) : `fixe`, `out`, `in`, `half`, `flex`, `cone`, `crank` ou `disc`.
- **`eclate`** : `[axial]` ou `[axial, radial]` en unités `u` de l'organe, comme `INSP_EXP` (`insp.js`).
- **`fiche`** : la fiche de l'inspecteur (`INSP_PIECE`).
- **`carter`** : couche 1 de la pelure (`INSP_L1`).

### 4.6 Construction

`construction` est une liste : une **forme de base**, puis des **opérations**. Toutes les cotes sont en mm, l'axe de l'organe
est z et la sortie est vers +z.

Formes :

| Forme | Clés | Remarque |
|---|---|---|
| `revolution` | `profil` (points `[r, z]`), `segments` (`auto`), `depart` (°) | profil fermé dans le demi-plan r ≥ 0, orienté tout seul |
| `prisme` | `contours` (le premier est l'extérieur, les suivants des trous), `couches` [`{z, chanfrein_radial}`], `axe` x, y ou z | contours : `cercle` {r, n, ovale, centre}, `polygone` (points), `rectangle` {x, y}, `developpante` {N, m, phase, add, ded, jeu, alpha, deform} |
| `cylindre` | `r`, `z` [a, b], `centre` | |
| `boite` | `x`, `y`, `z` ([a, b] chacun) | |
| `hexagone` | `s` (sur plats), `z`, `centre`, `angle` | |
| `sphere`, `tore` | `r`, `centre` · `R`, `r`, `z` | |
| `trou` | `d`, `z` [faces traversées], `centre`, `chanfrein_bas`, `chanfrein_haut`, `fond` (`debouchant`, `conique_bas`, `conique_haut`) | outil de perçage : dépasse les faces de 0,05 mm, pointe à 118° |
| `taraudage` | `M`, `z`, `centre`, `fond` | perçage d − p (pas gros ISO 261), fraisé au diamètre nominal |
| `lamage` | `d`, `D`, `profondeur`, `z`, `cote` (`haut` ou `bas`), `centre`, `chanfrein` | trou de vis CHC lamé |
| `motif` | `forme`, `nombre`, `rayon`, `depart`, `pas`, `z`, `tourner` (vrai par défaut), `variantes` | copies sur un cercle ; `variantes` : transformations appliquées à tour de rôle (rouleaux croisés à ±45°) |
| `transformer` | `forme`, `rotation` [{axe, angle}], `translation` [x, y, z] | rotations dans l'ordre, puis la translation |
| `fusion` | liste de formes | une seule pièce, plusieurs corps |

La première opération peut aussi être `vis_iso4762` : vis CHC d'après la table ISO 4762, avec les clés `d`, `L`, `z_appui`,
`sens`, `cercle` ou `centres`.

Points d'un profil ou d'un polygone :

- `[a, b]` : un point simple ;
- `[a, b, {"chanfrein": c}]` ou `[a, b, {"conge": R}]` : un coin chanfreiné ou arrondi, avec un nombre de points réglé par l'écart
  de corde ;
- `{"arc": {"centre": [a, b], "rayon": R, "de": a0, "a": a1}}` : un arc.

Un contour qui se recoupe, ou d'aire nulle, est refusé.

Opérations :

| Opération | Clés | Remarque |
|---|---|---|
| `percer` | liste de formes | différence booléenne ; option `solveur` (`EXACT` par défaut, `MANIFOLD`, `FLOAT`) |
| `unir` | liste de formes | union booléenne |
| `deformer` | `d`, `rmin` et `rmax`, `poids_z` | ovalisation en cos 2θ (générateur d'ondes, flexspline) |
| `lisser` | `angle` | normales lissées sous cet angle |

Chaque booléen est vérifié : volume changé, arêtes non manifold, sommets restés dans l'outil. En cas de raté, il est repris
avec l'outil décalé de quelques millièmes de mm et tourné, puis avec les solveurs MANIFOLD et FLOAT. Le journal garde chaque
essai.

### 4.7 Rapports, intégration, fiches de l'inspecteur

- `rapports` : `{cle: {entree, sortie, fixe, rapport, sens}}` (groupes), pour `MECA` (`meca.js`).
- `integration` :
  - `titre` et `titre_de` : nom de l'organe, avec son article (`INSP_ORG`, `INSP_ORG_DE`) ;
  - `u` : unité de l'éclaté ;
  - `ao` et `lmin` : portée d'occlusion et longueur minimale des arêtes, dans `faire_atelier_glb.py` ;
  - `tourne` : groupes mobiles ;
  - `enveloppe` {r, z} : place de l'organe dans un robot, pour `ORG_CADRE`.
- `fiches` : les fiches de l'inspecteur, au format de `FICHES` (`t cat s r c m n k e`), où `cat` vaut `struct`, `act`,
  `energie`, `intel` ou `capteur`.
- `sous_ensembles` : les entrées d'`INSP_SUBS`, avec la liste de leurs pièces.

### 4.8 Aperçus, contrôles, budget

- `apercu` :
  - `facteur_eclate` (2 par défaut), `centre`, `dist`, `eclate_mm` ;
  - `gros_plans` : vues d'une coupe horizontale à la hauteur `z` ;
  - `coupes` : `boite` [x0, y0, x1, y1, z0, z1] de la partie enlevée, et ses vues ;
  - une vue se règle par `nom`, `cible` (mm), `azimut`, `elevation`, `distance` (m) et `focale`.
- `controle` :
  - `tolerance` (mm) ;
  - `boite` : `rayon_min`, `rayon_max`, `z_min`, `z_max`, `x_*`, `y_*` de l'ensemble ;
  - `mesures` : les mêmes mesures par pièce, plus `composantes` (nombre de corps) et `volume` ;
  - `masse` : masse attendue, tolérance relative et masse volumique par matière ;
  - `contacts_serres` : paires de pièces qui ont le droit de se recouvrir (frettage).
- `budget` : `corde` (écart de corde des révolutions, 0,02 mm par défaut), `triangles` (total), `piece` (par pièce), `pieces`
  (exceptions par pièce).

## 5. Les contrôles

`controler_composant.py` relit le GLB exporté, sans Blender, et classe chaque point en OK, ATTENTION ou ÉCHEC.

| Contrôle | Ce qui est vérifié |
|---|---|
| fiche | validation ; valeurs écrites en clair ; nombre de cotes sourcées et déduites, par source ; cohérences ; matière justifiée |
| structure | nœud `racine` (échelle 0,001, −90° autour de x) ; une pièce par nom, sans doublon ; groupes et parents conformes |
| matières | la matière de la fiche, connue de `MAT` |
| cotes | boîte de l'ensemble et mesures par pièce, à la tolérance près ; masse (volumes × masses volumiques) |
| maillage | chaque pièce fermée (chaque arête bordée par deux faces, orientation cohérente), volume de chaque corps positif |
| auto-intersection | volume couvert deux fois dans une même pièce (lancer de rayons parallèles à z) : ÉCHEC au-delà de 1 % |
| interférences | volume commun à deux pièces : ÉCHEC au-delà de 1 % de la plus petite, sauf contact serré déclaré |
| budget | triangles par pièce et au total |
| construction | booléens en échec, outils sans effet (mal placés), reprises |

Le rapport reprend aussi la liste des sources et le tableau de toutes les cotes avec leur origine.

## 6. Intégrer dans l'atelier

`<nom>_integration.md` donne, d'après la fiche :

- les étapes ;
- les lignes à coller dans `realiser_glb.py` (`LIVREES`) et `faire_atelier_glb.py` (`ORGANES`, portée d'occlusion) ;
- les tables de l'atelier : `ORG_CADRE`, `MECA_KIND`, `MECA`, `INSP_PIECE`, `INSP_ORG`, `INSP_ORG_DE`, `INSP_L1`, `INSP_EXP`,
  `FICHES` et `INSP_SUBS`.

Il liste aussi, avec fichier et ligne, les endroits du code qui choisissent leur comportement selon la clé de l'organe (`hd`,
`rv`…). Ceux-là demandent d'écrire du code, pas seulement une ligne de table.

Rien n'est appliqué automatiquement. Ordre de la chaîne :

1. `faire_composant.py <fiche> --sortie glb/interieurs/proceduraux` ;
2. `py -3.12 outils/modeles/realiser_glb.py <cle>` ;
3. `outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py` ;
4. coller les tables JavaScript ;
5. `py -3.12 outils/verifier.py`, puis les captures de l'inspecteur.

Surveiller le budget : `glb_atelier/atelier_modeles.glb` doit rester sous 24,5 Mo.

## 7. Pièges

- **Booléens de Blender** : le solveur EXACT échoue parfois en silence quand des faces sont confondues. L'outil de perçage
  dépasse donc toujours les faces qu'il traverse, et chaque résultat est vérifié et repris si besoin. Une ligne « outil sans
  effet » signale presque toujours un trou mal placé (centre, rayon, z).
- **Profils de révolution** : un profil qui touche l'axe deux fois laisse une arête isolée sur l'axe ; elle est retirée après la
  construction. Préférer une bague (r > 0) quand la pièce est percée au centre.
- **Prismes d'axe x ou y** : le contour est tracé dans le plan (y, z), pour l'axe x, ou dans le plan (x, z), pour l'axe y. Les
  couches s'étagent le long de +x, ou de −y.
- **Motifs** : avec `tourner` (par défaut), la forme est posée à `rayon` sur l'axe x puis tournée ; sans `tourner`, elle est
  seulement déplacée (trous ronds, perçages radiaux décrits avec `transformer`).
- **Pièces en plusieurs corps** (rouleaux, cales) : une seule pièce, donc une seule entrée dans l'inspecteur ; `composantes`
  dans `controle.mesures` vérifie le nombre.
- **Éclaté** : le signe de `eclate` donne le sens. Une pièce logée côté +z (joint supérieur) part vers +z.
- **Vue de dessous** : la face inférieure paraît très sombre dans la vue « entrée ». Cela vient de l'éclairage du studio commun,
  pas du modèle.
- **Fins de ligne** : les fiches et les scripts sont en LF.

## 8. Exemple : roulement à rouleaux croisés THK RU66UU

Fiche : `outils/modeles/specs/roulement_rouleaux_croises_thk_ru66.json`.

### Sources

| Repère | Document | Ce qu'on y lit |
|---|---|---|
| T1 | THK, *Cross-Roller Ring*, catalogue général 515-1E, modèle RU, p. A18-22 et A18-23 ([en_a18_022.pdf](https://tech.thk.com/en/products/pdf/en_a18_022.pdf)) | d 35, D 95, dp 66, B 15, d1 3,1, r min 0,6, ds 59, Dh 74, C 17,5 kN, C0 22,3 kN, masse 0,62 kg ; bague intérieure 8-M4 débouchants sur PCD1 45 ; bague extérieure 8-φ4,5 lamés φ8 × 4,4 sur PCD2 83 |
| T2 | THK, même catalogue, p. A18-2 et A18-3 ([en_a18_002.pdf](https://tech.thk.com/en/products/pdf/en_a18_002.pdf)) | rouleaux cylindriques dans une gorge en V à 90°, chacun perpendiculaire à son voisin, séparés par des cales (spacer retainers) |
| T3 | THK, même catalogue, p. A18-5 ([en_a18_005.pdf](https://tech.thk.com/en/products/pdf/en_a18_005.pdf)) | vue du modèle RU : trous des deux bagues décalés |
| A1 | N. Parker, *How to Calculate Dynamic and Static Load Ratings*, Power Transmission Engineering, février 2015 ([PDF](https://ik.imagekit.io/agmamedia/issues/0215/loadratings.pdf)) | équation (3), d'après ISO 76 : C0r = 44 (1 − Dwe cos α / Dpw) i Z Lwe Dwe cos α |

### Valeurs déduites

Le catalogue ne donne ni la taille ni le nombre des rouleaux. Ils sont déduits des cotes publiées :

- **Diamètre des rouleaux, Dw = 5 mm.** L'enveloppe des rouleaux (la diagonale Dw √2 de la gorge) tient entre les épaulements :
  - côté arbre, dp − Dw √2 = 58,9 contre ds = 59 ;
  - côté logement, dp + Dw √2 = 73,1 contre Dh = 74.
- **Nombre de rouleaux, Z = 34.** Rouleaux et cales alternent sur le cercle primitif, et le nombre est pair.
- **Recoupement.** Avec ces valeurs, l'équation (3) de A1 donne C0 = 21,5 kN contre 22,3 kN au catalogue, soit 3,5 % d'écart.

Les jeux, chanfreins, logements de joints et cales sont déduits de la même façon. Chacun porte sa justification dans la fiche :
25 cotes déduites pour 21 relevées.

### Résultat

- 6 pièces : bague extérieure, bague intérieure, 34 rouleaux, 34 cales, deux joints.
- 22 244 triangles, toutes les pièces fermées, aucune interférence.
- Masse calculée : 0,652 kg contre 0,62 kg au catalogue (5 %).
- 40 contrôles OK.
- Construction en 1 s ; 54 s avec les aperçus.
- Les coupes montrent la gorge en V à 90° partagée entre les deux bagues, le rouleau à 45°, le taraudage M4, le lamage, le trou
  de graissage qui débouche au fond de la gorge et les joints dans leurs logements.

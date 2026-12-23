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

**En une commande** : `outils/modeles/fabriquer.py` enchaîne tout ce schéma (générateur de la fiche, les deux finesses en
parallèle, contrôles, aperçus réunis en une planche, puis intégration et chaîne de l'atelier si on le demande) et ne refait que
ce qui a changé (§ 3).

Sortie par défaut : `glb/interieurs/composants/` (hors de la chaîne de l'atelier). Ce dossier est un brouillon, refait à chaque
essai : l'audit des modèles (`auditer_modeles.py`) et le catalogue (`faire_catalogue.py`) l'ignorent. Le modèle n'entre dans
l'atelier qu'à l'étape d'intégration (§ 6) ; une fois dans `glb/interieurs/proceduraux/`, il est audité comme les
autres organes et le catalogue le crédite d'après le bloc `composant` de son JSON (« modélisé ici d'après la documentation … »).

## 1. La règle des sources

Pour toute forme, cote, matière, couleur ou finition, on ne s'appuie que sur :

- les documentations techniques des fabricants : catalogues, manuels, plans cotés, brevets du fabricant ;
- les articles scientifiques de roboticiens et de mécaniciens, et les normes.

Pas de photos glanées, de forums, de sites grand public ni d'images générées. La fiche l'impose :

- chaque source a une **nature** (`fabricant`, `article`, `brevet` ou `norme`) et une adresse ou un fichier pour la retrouver ;
  un manuel que le fabricant remet à ses clients sans le publier se cite par son seul numéro (`document`), jamais par un lien
  vers une copie hébergée ailleurs ;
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
   `outils/.venv/Scripts/python.exe outils/modeles/fabriquer.py <nom> --apercu captures/<AAAA-MM-JJ>_<sujet>`
   (les deux finesses en parallèle ; relancée après une retouche de la fiche, la commande ne refait que ce qui a changé).
7. **Lire le rapport** `glb/interieurs/composants/<nom>_controle.md` : verdict, contrôles en échec ou à regarder (la fabrique
   en affiche déjà les lignes ÉCHEC et ATTENTION).
8. **Regarder les aperçus**, d'abord la planche `planche_<nom>.png` qui les réunit (vues de sortie et d'entrée, éclaté, écorché,
   coupe, gros plans et coupes de la fiche), puis en grand la vue qui pose question. Comparer la coupe au plan du fabricant. Un
   contrôle vert ne dit pas que la forme est juste : corriger la fiche et recommencer.
9. **Intégrer** dans l'atelier (§ 6), puis lancer `py -3.12 outils/verifier.py` et les captures de l'inspecteur.

## 3. Commandes

```
outils/.venv/Scripts/python.exe outils/modeles/fabriquer.py etat
outils/.venv/Scripts/python.exe outils/modeles/fabriquer.py <fiche | nom | clé du registre | tout> [...] [--apercu <dossier>] [--finesse 1|2|tout] [--force] [--taches N] [--sans-generer] [--integrer] [--chaine] [--verifier]
outils/.venv/Scripts/python.exe outils/modeles/faire_composant.py <fiche.json> [--valider] [--finesse 1|2|tout] [--apercu <dossier>] [--sortie <dossier>] [--comparer <autre.glb>]
outils/.venv/Scripts/python.exe outils/modeles/controler_composant.py <fiche.json> <composant_entier.glb> [--rapport <construction.json>] [--sortie <controle.md>] [--comparer <autre.glb>]
outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
```

`fabriquer.py` (la commande de tous les jours ; tests : `test_fabriquer.py`) :

- `etat` : un tableau, sans rien construire. Pour chaque fiche : son générateur et si la fiche est bien celle qu'il écrit, l'état
  de chaque finesse (à jour, à refaire, absente, contrôle en échec), ses clés au registre, et si la chaîne de l'atelier
  (`glb/interieurs/proceduraux*/`) a bien la dernière construction.
- **Générateurs** : les scripts de `specs/generateurs/` sont lancés dans une copie temporaire de `specs/`. Une fiche demandée
  qui n'est plus celle de son générateur est réécrite avant la construction (`--sans-generer` : seulement signalée). Une retouche
  d'une fiche générée se fait donc dans son générateur ; `test_fabriquer.py` échoue si les deux divergent.
- **Rien n'est refait pour rien** : chaque construction laisse `<nom>_empreinte.json` à côté du GLB (empreinte de la fiche, de la
  finesse, du constructeur, du contrôle et de la table des matières, plus celle du GLB). Tant qu'elles n'ont pas changé, la
  finesse est « à jour » (1 s au lieu d'un Blender) ; `--force` refait tout. Les constructions sont reproductibles : la même
  fiche redonne le même GLB, octet pour octet.
- **En parallèle** : un Blender par finesse et par fiche, `--taches` à la fois (3 par défaut). Par défaut les deux finesses,
  sauf pour un organe que le registre marque `"finesse_site": 1`.
- `--apercu <dossier>` : aperçus Cycles de la finesse 1 et planche `planche_<nom>.png` (plusieurs fiches : un sous-dossier par
  fiche). Ils ne sont refaits que si le GLB est plus récent que la planche.
- `--integrer` : `integrer_composant.py` pour chaque clé du registre qui cite la fiche, avec les choix déjà au registre (famille,
  niveau, site seul, repli, finesse du site). `--chaine` : `realiser_glb.py` pour toutes les clés touchées, puis
  `faire_atelier_glb.py` pour les deux qualités, **une seule fois** pour tout le lot. `--verifier` : `outils/verifier.py`.
  Rien n'est intégré si un contrôle échoue.
- Refaire tout l'atelier après une retouche du constructeur ou d'un générateur :
  `fabriquer.py tout --integrer --chaine --verifier`.

`faire_composant.py` (une fiche, une construction, sans mémoire) :

- `--valider` : validation seule, sans Blender.
- `--finesse` : `1` (par défaut) pour le fichier autonome, écart de corde de la fiche (≈ 0,02 mm), sortie
  `glb/interieurs/composants/` ; `2` pour le site, segments doublés (≈ 0,005 mm), sortie `glb/interieurs/composants_site/` ;
  `tout` : les deux, l'une après l'autre (aperçus et extraits à la finesse 1). Comme `n_()` de `blender/reducteur_harmonique.py` :
  les nombres de segments écrits dans la fiche (`segments`, `segments_section`, `n` des cercles, `pas` des arcs, `nf`, `k`) sont
  multipliés par la finesse, sauf un cercle de moins de 12 côtés (carré, hexagone : une forme voulue) ; `budget.site.mini` donne un plancher.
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
- une source se retrouve par `url`, `fichier` ou `document` (au moins un) ; `document` est le numéro du document d'un
  fabricant (`"document": "B-65302EN/01"`, nature `fabricant` seulement) : pour un manuel remis aux clients, sans copie
  publique chez le fabricant. Pas de lien vers la copie d'un tiers.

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
- **`exemplaires`** : copies de la pièce construite, posées ailleurs : `[{groupe, rotation, translation, echelle}]`. Elles sont
  nommées `<nom>_2`, `<nom>_3`… comme l'atelier les lit (`cannelure_2`, `moteur_corps_2` dans le groupe du moteur 4), gardent la
  matière (sauf `matiere` propre à la copie : aimants N et S alternés), le rôle, la fiche et l'éclaté de la pièce, et sont
  contrôlées comme des pièces. Une copie tournée d'une pièce découpée
  par une hélice n'est juste que si la rotation respecte la symétrie de l'hélice : découper les copies par des outils droits.
- **`matiere`** : une clé de `MAT` (`interieurs_proceduraux.py`) ; une matière inconnue est refusée. La matière `graisse`
  exige une source (`matiere_source.source`, document du fabricant : manuel de lubrification) : sa quantité et ses emplacements
  ne se déduisent pas.
- **`role`**, textes des fiches : `{expression}` est remplacé par sa valeur, avec la virgule décimale (`φ{D2}` → `φ8`).
- **`animation`** : un genre de `MECA_KIND`, lu dans `src/inspecteur/meca.js` à chaque chargement (`genres_meca()`), plus
  `fixe` : aujourd'hui `balls`, `cage`, `cone`, `crank`, `disc`, `flex`, `half`, `in`, `out`, `ring`. Si la lecture échoue, une
  liste de repli sert, et le test `Genres.test_lus_dans_meca_js` échoue pour le signaler.
- **`eclate`** : `[axial]` ou `[axial, radial]` en unités `u` de l'organe, comme `INSP_EXP` (`insp.js`).
- **`fiche`** : la fiche de l'inspecteur (`INSP_PIECE`).
- **`carter`** : couche 1 de la pelure (`INSP_L1`). Pièce de détail `<nom>_ecorche` (et `<nom>_ecorche_tranche`, métal nu) : `<nom>` ouvert d'une fenêtre fraisée, que l'inspecteur montre à la place du carter vitré.

### 4.6 Construction

`construction` est une liste : une **forme de base**, puis des **opérations**. Toutes les cotes sont en mm, l'axe de l'organe
est z et la sortie est vers +z.

Formes :

| Forme | Clés | Remarque |
|---|---|---|
| `revolution` | `profil` (points `[r, z]`), `segments` (`auto`), `depart` (°) | profil fermé dans le demi-plan r ≥ 0, orienté tout seul |
| `prisme` | `contours` (le premier est l'extérieur, les suivants des trous), `couches` [`{z, chanfrein_radial}`], `axe` x, y ou z | contours : `cercle` {r, n, ovale, centre}, `polygone` (points), `rectangle` {x, y}, `developpante` {N, m, phase, add, ded, jeu, alpha, deform}, `denture_s` {N, m, cote, jeu, fond, relief, k, phase}, `entoure` {cercles [[x, y, r]…], n}, `crantee` (courroie et pignons crantés, ci-dessous), `repete` {motif (points et arcs d'une période), nombre, depart} (encoches d'un stator, six pans, moletage). Bouchons triangulés puis vérifiés (`meca_blender.bouchon_verifie` : refaits sur le contour tourné si une denture très fine trompe la triangulation) |
| `galbe` | `cercles` [[x, y, r]…], `couches` [[z, dr]…], `n` | corps de fonderie : enveloppe de cercles dont le rayon change avec la hauteur (dépouille, congés, arête ronde, bavure du joint de moule) |
| `abattu` | `contour` (étoilé autour de l'origine), `couches` [[z, retrait]…] | bloc usiné aux arêtes abattues : chaque côté recule parallèlement à lui-même |
| `cylindre` | `r`, `z` [a, b], `centre` | |
| `boite` | `x`, `y`, `z` ([a, b] chacun) | |
| `hexagone` | `s` (sur plats), `z`, `centre`, `angle` | |
| `sphere`, `tore` | `r`, `centre` · `R`, `r`, `z` | |
| `helice` | `r`, `pas` (mm par tour, négatif : à gauche), `z` [a, b], `r_section`, `depart` (°), `segments` (par tour), `segments_section` | tube le long d'une hélice, en triangles : gorge de vis à billes (avec `percer`), ressort |
| `tube` | `chemin` ([x, y, z]…), `r`, `pli` (rayon de pliage aux points intermédiaires), `segments_section`, `pas` (segments par pli) | fil, câble, durite : tube plein plié, bouts fermés |
| `texte` | `t` (les `{expressions}` y sont remplacées), `h` (hauteur des capitales), `z` [a, b], `centre` ou `place` (début de la ligne de base), `largeur` (texte resserré ou élargi à cette largeur), `gras` (vrai : trait épaissi, pour un nom ou une désignation) ; `arc: R` (le texte suit un cercle de rayon R d'une face plane, milieu en +y) ou `cylindre: R` (il fait le tour d'un cylindre d'axe z, haut des lettres vers +z, milieu en +x ; `z` compté depuis R) | texte en relief, police à trait des dessins techniques (`police_trait.json` : majuscules, minuscules, chiffres, accents, symboles courants, dans l'esprit d'ISO 3098) : plaque signalétique, marquage |
| `graisse_denture` | `N`, `m`, `cote`, `niveau` (modules), `z` [a, b], `jeu`, `fond`, `k`, `phase`, `na`, `irregulier`, `graine` | graisse au fond des creux d'une denture S : un prisme par creux (`denture_s.graisse`) ; avec `irregulier` (0 à 1), un film d'épaisseur inégale, à ménisque (`graisse_film`) ; la même `graine` redonne le même étalement |
| `graisse_anneau` | `R`, `l` (demi-largeur), `z` [base, surface], `creux`, `irregulier`, `graine`, `segments` | graisse bourrée entre deux bagues, surface bosselée (`denture_s.graisse_bourrelet`) |
| `vis` | `norme` (`vis_iso4762`, `vis_iso7045`), `d`, `L`, `classe`, `filet`, `partie`, `dk`, `k`, `segments` | une vis à l'origine, tête vers −z, dessous de tête en z = 0. Filet ISO 68-1 au pas ISO 261 sans booléen, empreinte à fond conique, moletage, marquage de classe (« 12.9 »). `filet` : à la finesse 2 seulement, sauf demande |
| `filetage` | `d`, `z` [a, b], `pas`, `centre`, `segments`, `filet` | tige filetée seule : goujon, embout |
| `bobine` | `x`, `y`, `z`, `r`, `epaisseur` [[x, e]…], `d_fil`, `tete`, `graine`, `fil` | bobine d'un stator à dents bobinées : spires jointives autour d'une dent d'axe x, têtes plus épaisses ; dans un `motif`, une bobine par dent |
| `circuit` | `nom`, `partie` | une matière d'une carte électronique décrite dans `circuits` (ci-dessous) |
| `trou` | `d`, `z` [faces traversées], `centre`, `chanfrein_bas`, `chanfrein_haut`, `fond` (`debouchant`, `conique_bas`, `conique_haut`) | outil de perçage : dépasse les faces de 0,05 mm, pointe à 118° |
| `taraudage` | `M`, `z`, `centre`, `fond` | perçage d − p (pas gros ISO 261), fraisé au diamètre nominal |
| `lamage` | `d`, `D`, `profondeur`, `z`, `cote` (`haut` ou `bas`), `centre`, `chanfrein` | trou de vis CHC lamé |
| `motif` | `forme`, `nombre`, `rayon`, `depart`, `pas`, `z`, `dz`, `tourner` (vrai par défaut), `variantes` | copies sur un cercle ; `dz` : montée d'une copie à la suivante (billes sur une hélice) ; `variantes` : transformations appliquées à tour de rôle (rouleaux croisés à ±45°) |
| `transformer` | `forme`, `echelle` [sx, sy, sz], `rotation` [{axe, angle}], `translation` [x, y, z] | échelle d'abord (facteurs > 0 : amas de graisse en ellipsoïde), rotations dans l'ordre, puis la translation |
| `fusion` | liste de formes | une seule pièce, plusieurs corps |

La première opération peut aussi être `vis_iso4762` ou `vis_iso7045` : un jeu de vis, avec les clés `d`, `L`, `z_appui`, `sens`, `cercle` ou `centres`, et celles de
`vis`. Chaque vis est tournée d'un angle différent (angle d'or).

**Vis visibles robot fermé** : `servo_fanuc_bis.avec_filets(F, nom…)` laisse dans la pièce la tête et un noyau lisse (`partie` : `corps`), que lisent toutes les machines, et met
les filets et le marquage dans une pièce de détail `<nom>_filets` (`partie` : `filets`), lue avec les organes internes.

**Cartes électroniques** (`blender/circuit.py`) : la fiche décrit la carte une fois, dans `circuits` : {`<nom>` : {`z`, `e`, `contours`, `composants` [[boîtier, x, y, angle, repère,
options]…], `textes`, `traces`, `vias`, `routage`, `graine`, `deduite`}}. Chaque matière est ensuite une pièce `{"circuit": {"nom": …, "partie": …}}` : `ame`, `epargne`, `pistes`,
`etain`, `noir`, `ceramique`, `serigraphie`, `prise`. Boîtiers aux cotes nominales des dessins JEDEC (MS-012, MO-153, MS-026, TO-236) et des formats 0402 à 1206 ; pistes à 45° entre
pastilles, repères tournés et déplacés pour ne jamais passer sous un boîtier ni dépasser la carte. Les pièces d'une même carte sont en contact et « soudées » d'office : le contrôle ne
cherche ni interférence entre elles, ni auto-intersection.

**Contacts** : `controle.contacts_serres` accepte un motif : `["codeur_fils*", "codeur_prise"]`.

**Cotes d'une famille** : une cote redéfinie plus loin dans le générateur remplace la première sans avertir. Une forme juste qui se met à « couvrir » ses voisines vient souvent de là.

Points d'un profil ou d'un polygone :

- `[a, b]` : un point simple ;
- `[a, b, {"chanfrein": c}]` ou `[a, b, {"conge": R}]` : un coin chanfreiné ou arrondi, avec un nombre de points réglé par l'écart
  de corde ;
- `{"arc": {"centre": [a, b], "rayon": R, "de": a0, "a": a1}}` : un arc.

Un contour qui se recoupe, ou d'aire nulle, est refusé.

Contours apportés par le réducteur harmonique et la vis à billes :

- `denture_s` : profil « S » de Harmonic Drive Systems (`blender/denture_s.py`, brevets US 4 823 638 et US 7 694 607), `cote`
  `ext` (dents de la flexspline) ou `int` (creux de la couronne) ; `phase` en radians, comme `developpante`.
- `entoure` : enveloppe convexe de cercles, dans le sens direct : une courroie autour de ses poulies se décrit par deux
  `entoure` (dos et face intérieure) dans un `prisme`.
- `crantee` {`cercles` [[x, y, R primitif]…], `dents`, `profil`, `decalage`, `angle`, `pas`, `poulie`} : courroie crantée
  ou pignon de courroie. `profil` est une période de la denture, de u = −pas/2 à +pas/2 le long de la ligne primitive (h = 0
  aux deux bouts, h > 0 vers l'intérieur de la boucle ; congés et chanfreins admis), posée `dents` fois le long de la ligne
  primitive à `decalage` sous elle (l'écart primitif du catalogue), une dent centrée à l'angle `angle` (°) du cercle 0, qui doit
  être sur l'arc enroulé. Courroie : face intérieure (dents) ; le dos est un `entoure` ; le pas réel (longueur primitive /
  dents) est contrôlé contre `pas` à 1 % près. `poulie` = i : pourtour du pignon i seul, ses creux calés sur les dents de la
  courroie posées sur son arc (même `profil` agrandi du jeu, pour le creux). Exemple : `specs/generateurs/courroie_gt3_5m.py`.
- `motif` avec `onde` {`d`, `rn`} : les copies prennent leur place sur l'anneau ovalisé d'amplitude `d` (fibre neutre de rayon
  `rn`, comme `deformer`) sans se déformer : les billes du roulement souple d'un générateur d'onde restent rondes.

Opérations :

| Opération | Clés | Remarque |
|---|---|---|
| `percer` | liste de formes | différence booléenne, un outil après l'autre ; option `solveur` (`EXACT` par défaut, `MANIFOLD`, `FAST`) |
| `unir` | liste de formes | union booléenne |
| `deformer` | `d`, `rmin` et `rmax`, `poids_z`, `rn` | ovalisation en cos 2θ (générateur d'ondes, flexspline) ; avec `rn`, anneau à fibre neutre inextensible de rayon `rn` (`meca_blender.anneau_souple`) : les sommets glissent le long de la fibre, comme dans `meca.js` |
| `lisser` | `angle` | normales lissées sous cet angle |

Chaque booléen est vérifié : volume changé, arêtes non manifold, sommets restés dans l'outil. En cas de raté, il est repris
avec l'outil décalé de quelques millièmes de mm et tourné, puis avec les solveurs MANIFOLD et FAST. Le journal garde chaque
essai. Les outils d'une même opération passent un par un : deux outils qui se recoupent (gorge hélicoïdale et cannelures),
fusionnés en un seul maillage, se recouperaient eux-mêmes, ce que le solveur EXACT ne traite pas.

### 4.7 Rapports, intégration, fiches de l'inspecteur

- `rapports` : `{cle: {entree, sortie, fixe, rapport, sens}}` (groupes), pour `MECA` (`meca.js`).
- `integration` :
  - `titre` et `titre_de` : nom de l'organe, avec son article (`INSP_ORG`, `INSP_ORG_DE`) ;
  - `u` : unité de l'éclaté ;
  - `ao` et `lmin` : portée d'occlusion et longueur minimale des arêtes, dans `faire_atelier_glb.py` ;
  - `tourne` : groupes mobiles (raccourci de `mobiles: {"tourne": [...]}`) ;
  - `mobiles` : `{nom dans l'atelier: [groupes de la fiche]}`, pour un organe à plusieurs mouvements (vis à billes : `vis`,
    `cannelure`, `mot3`, `mot4`) ;
  - `pivots` : `{nom: [x, y, z]}`, axe d'un groupe mobile décalé de celui de l'organe (`PIVOTS`) ;
  - `absentes` : pièces que la scène prend ailleurs, absentes du GLB de l'atelier (`ABSENTES`) ;
  - `meca` : paramètres de l'animation lus par `meca.js` (`d`, `cone`, `rb`, `Dw`, `nb`…), nombres ou listes. `N` et `sens`
    viennent des `rapports`, `rn` des `deformer` qui en ont un : ne pas les écrire ici ;
  - `enveloppe` {r, z} : place de l'organe dans un robot, pour `ORG_CADRE` ;
  - `appui` : z de la face de montage (moteur : face d'appui de la bride), lu par `integrer_composant.py`.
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
  - `masse` : masse attendue, tolérance relative et masse volumique par matière ; `exclure` : pièces hors de la masse publiée
    (fiches des câbles engagées) ;
  - `contacts_serres` : paires de pièces qui ont le droit de se recouvrir (frettage).
- `budget` : `corde` (écart de corde des révolutions, 0,02 mm par défaut), `triangles` (total), `piece` (par pièce), `pieces`
  (exceptions par pièce) ; `site` : les mêmes clés pour la finesse 2 (par défaut : corde ÷ 4 et budgets × 4), plus `mini` : le plus petit nombre
    de côtés d'un cercle (trous, billes et vis comprises ; moitié pour la section d'un fil). Les organes de transmission prennent 32.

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
- les lignes à coller dans `realiser_glb.py` (`LIVREES`) et `faire_atelier_glb.py` : `ORGANES` (avec tous les groupes
  mobiles ; si la clé existe déjà, la ligne à remplacer), `ao_organes` de chaque profil de `QUALITE`, `ABSENTES`, `PIVOTS` ;
- les tables de l'atelier : `ORG_CADRE`, `MECA_KIND`, `MECA` (rapport, paramètres de `integration.meca`, `rn` des anneaux
  souples), `ORG_NOEUDS` (état de surface, `09_scene.js`), `INSP_PIECE`, `INSP_ORG`, `INSP_ORG_DE`, `INSP_L1`, `INSP_EXP`,
  `FICHES` et `INSP_SUBS` ;
- l'état de surface : pour chaque matière de la fiche, sa finition dans `ORG_GRAIN` (`tourne`, `rectifie`, `fonte`, `brut`…), et
  la liste des matières qui n'en ont pas (rendues lisses : normal pour le caoutchouc, une courroie, la graisse ; à ajouter pour
  un métal usiné).

Il liste aussi, avec fichier et ligne, les endroits du code qui choisissent leur comportement selon la clé de l'organe (`hd`,
`rv`…). Ceux-là demandent d'écrire du code, pas seulement une ligne de table.

Les extraits de `<nom>_integration.md` sont un aide-mémoire : depuis le registre (`outils/modeles/organes_atelier.json`,
2026-12-09), ces tables sont écrites par `integrer_composant.py`, qui copie les deux finesses dans la chaîne, inscrit l'organe
au registre et réécrit `src/app/09_organes.js` (table `ORG`). Reste à écrire à la main ce qui est propre au robot : la pose de
l'organe (`axe(…, { red, mot })`, `organ(…)` dans `src/app/09_scene.js`) et, pour une nouvelle famille, son animation.

- **Première intégration** (la clé et la famille sont des décisions) :
  `outils/.venv/Scripts/python.exe outils/modeles/integrer_composant.py outils/modeles/specs/<nom>.json --cle <clé> --famille <famille> [--niveau atelier] [--site-seul <nœud>:<échelle> | aucun] [--finesse-site 1] --chaine`
- **Ensuite** (fiche retouchée, constructeur amélioré) : `fabriquer.py <clé> --integrer --chaine --verifier` reprend les choix
  du registre.
- Puis les captures de l'inspecteur et de l'écorché.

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
- **Étiquettes imprimées** : encre `encre_mate`, mince (0,03 mm) et hors de l'atlas (`sans_atlas` : `plaque`). Une encre satinée ou plus épaisse blanchit en vue rasante et
  montre ses tranches : le texte se lit alors comme un contour pointillé. Ne pas la marquer `detail` : l'écorché montrerait
  une plaque vide. Une cohérence de la fiche garde les lignes à l'écart des filets.
- **Petits diamètres vus de près** : tenir l'écart de corde ne suffit pas (un arbre de 9 à 0,012 mm près n'a que 43 côtés, visibles sur sa silhouette) ; écrire `segments`
  (`rondes` dans `servo_fanuc_bis.py`).
- **Vue de dessous** : sans lumière, la face inférieure polie reflétait le bas sombre du studio. `apercu.rendre(...,
  reflecteur_bas=True)` (par défaut) pose un réflecteur hors champ, dans la direction du reflet, pour la seule vue « entrée ».
- **Pistes d'une vis à billes** : la tige est creusée par une `helice` de rayon `rg + e` ; la pièce « gorge » est la pellicule
  entre `rg` et `rg + e`, gardée dans la tige (`percer` par un anneau r > d/2). Les billes (rayon Dw/2 < rg) n'y touchent pas.
  Les trois outils d'une `helice` (tige, gorge, écrou) partent de la même phase : `depart = 360 (z0 − z_ref) / pas`.
- **Polygones des copies** : une copie tournée de 120° ne retombe sur les facettes d'un outil que si le nombre de segments est
  un multiple de 3 (et de 4 pour un décalage de 90°) : sinon de petites interférences apparaissent entre la copie et la pièce
  découpée par l'outil.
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

## 9. Exemple : vis à billes cannelée THK BNS 2020A (preuve de couverture)

`outils/modeles/specs/vis_a_billes_cannelee_thk_bns2020a.json` réécrit la vis à billes cannelée du SCARA
(`interieurs_proceduraux.py`, `vis_cannelee`) d'après le catalogue THK, **avec les mêmes noms de pièces et de groupes**
(`scara_vis_a_billes_cannelee`, groupes `scara_j3j4_*`, `cannelure_2`, `moteur_corps_2`… en exemplaires). Elle n'est pas
intégrée à l'atelier : elle montre que la fiche couvre un organe à deux écrous, deux roulements à bride, deux moteurs et deux
courroies.

Sources : THK, *Ball Screw General Catalog* 515-1E, « BNS-A Compact Type », p. A15-304 et A15-305 (tableaux et coupes cotées) ;
514-2E, p. A15-282 (même tableau, note sur la tige creuse). Les 53 cotes du catalogue : tige φ20 creuse φ14, pas 20, dp 20,75,
dc 17,5 ; écrou de vis L1 48, φD 56, bride φ72 × 6, B4 21, B5 11, portée φ43,5, lamage φ39 × 2,5, 4 × M5 sur φ31, 6 × φ4,5 sur
φ64 ; écrou de cannelure L2 63, φ56, bride φ72 × 6, B6 21, B7 12, φ43,5, φ35, 6 × M5 × 8 sur φ36 ; charges, couples, masses.

Cohérences recoupées : masse linéique de la tige creuse (1,26 contre 1,21 kg/m, les gorges en enlèvent un peu) et son inertie
(9,37 × 10⁻⁸ kg·m²/mm, exacte) : la tige du BNS est bien creuse ; fond de gorge dp/2 − 0,52 Dw = 8,72 contre dc/2 = 8,75.

Valeurs déduites (74, chacune justifiée dans la fiche) : la bille (1/8 in, la plus proche de dp − dc), la gorge en ogive
(0,52 Dw), le nombre de tours chargés et de rangées de cannelure, le canal de retour des billes (le catalogue ne décrit pas le
circuit), les roulements supports (billes, épaisseurs des bagues), les joints ; et tout ce qui vient de l'atelier, pour que le
modèle puisse remplacer l'actuel : plans des poulies (z 64 et 88), axes des moteurs (`PIVOTS`), poulies 40 et 16 dents
(`ECO.vis` = 2,5), moteurs, longueur de la tige.

Écart à signaler : le pas du BNS 2020A est de 20 mm ; l'atelier anime un pas de 16 mm (`ECO.pas`). Le BNS 1616A a un pas de 16
mais une tige de φ16.

Résultat : voir `glb/interieurs/composants/scara_vis_a_billes_cannelee_controle.md` (comparaison pièce par pièce avec le
modèle actuel, `--comparer`) et les aperçus `captures/2026-12-09_composant_vis_bns/`.

### La vraie vis du SR-3iA : BNS 2020 « Heavy Load »

`specs/vis_a_billes_cannelee_thk_bns2020.json` est écrite par `specs/generateurs/vis_bns2020.py` à partir de la fiche BNS 2020A :
même tige (φ20 creuse φ14, pas 20, celle de la fig. 4.1 (a) du manuel FANUC du SR-3iA), mêmes gorges, poulies, moteurs et cotes
de l'atelier ; les écrous et leurs roulements prennent le tableau du type « Heavy Load » (THK 515-1E, p. A15-306 et A15-307).
Écrou de vis L1 54, φD 62, bride φ78 × 6, B4 34, portée φ50, 6 × φ4,5 sur φ70 ; écrou de cannelure L2 63, φ56, bride φ72, B6 48.
Le roulement de l'écrou de vis a ses propres cotes (billes 1/4 in déduites, Ca 26,8 kN) ; φBE et φBE1, absents de ce tableau,
sont repris de la BNS 2020A. Une cohérence garde l'écart de vitesse : 1 800 mm/s sur un pas de 20 demandent 5 400 tr/min,
plus que les 3 370 tr/min admis.

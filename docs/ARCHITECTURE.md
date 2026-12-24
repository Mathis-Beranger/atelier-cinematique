# Architecture

## Principe

L'atelier est livré comme **un seul fichier HTML autonome** (`atelier_autonome.html`, 30 Mo) : il s'ouvre en double-clic, sans
serveur ni connexion, sur n'importe quel ordinateur de salle de classe. Tout y est embarqué : bibliothèque 3D, polices, modèles
des robots, décor photographié.

Ce fichier n'est jamais édité à la main. Il est **construit** à partir de sources lisibles :

```
src/                                   outils/construire.py                 atelier_autonome.html
  page.html  (gabarit)          ──────────────────────────────▶  (un fichier, tout embarqué)
  styles/ app/ postes/ decor/          + glb_atelier/atelier_modeles.glb
  inspecteur/ vendor/                  + glb_decor/decor.bin   (en base64)
```

`construire.py` n'utilise que la bibliothèque standard de Python. La construction prend 0,2 s. Elle est **déterministe** :
mêmes sources, même fichier à l'octet près (`--controle` le vérifie).

## Le gabarit `src/page.html`

Le HTML de la page (en-tête, panneaux, dialogues) et deux directives, chacune seule sur sa ligne :

| Directive | Remplacée par |
|---|---|
| `<!-- @inclure app/09_scene.js -->` | le fichier `src/app/09_scene.js`, tel quel |
| `<!-- @base64 GLB_ATELIER glb_atelier/atelier_modeles.glb -->` | `window.GLB_ATELIER = '<base64>';` |

Tous les fichiers JS de l'application partagent **une seule portée globale**, en mode strict (`'use strict'` en tête de
`app/01_cinematique.js`). Ils sont dans trois blocs qui se suivent : l'atelier, fini par `14_demarrage.js` qui le démarre ; l'inspecteur,
lu pendant que l'atelier démarre (`init3D` l'attend, `SUITE.lue`, avant de construire un robot) ; les labos de physique, bloc inerte
que `labosLire` (`09_donnees.js`) exécute après la première image, ou à l'ouverture de l'inspecteur si elle vient avant. Un bloc ne lit
donc rien des suivants au chargement. Une constante ou une fonction déclarée dans un fichier est visible dans
les suivants. L'ordre d'inclusion est celui du gabarit, et il compte : une constante (`const`) doit être déclarée avant d'être
lue au chargement.

## Les sources

| Dossier | Contenu |
|---|---|
| `src/app/` | le cœur, dans l'ordre d'exécution : `01_cinematique` (MGD, MGI, jacobiennes des 5 robots, lois horaires), `02_etat`, `03_panneau` (pupitre « tu règles / le robot calcule »), `04_trajectoires` (MoveJ, MoveL), `05_programme` (programmes de points, outils, **les 15 ateliers `WORKS`**), `06_pilotage_vitesse` (q̇ = J⁺·Ẋ, moindres carrés amortis, espace nul du 3R), `07_lecons` (`MISSIONS`), `08_pupitre`, `09_scene` (scène 3D, construction des robots, organes de l'écorché, zone atteignable), `09_coupe` (écorché en coupe : un plan par segment, par son axe, face à la caméra ; paroi et intérieur des carters de fonderie), `09_chauffe` (préchauffage : les programmes d'ombrage des matières pas encore affichées sont compilés à l'avance par le pilote, en parallèle, sans figer la page), `09_lots` (pièces fondues par matière, niveaux de détail, carte d'ombres refaite seulement si quelque chose change : § Performances), `10_halle`, `11_navigation` (vues, thème, **tests intégrés `selfTest`**, contrôle `debugTCP`), `12_telecommande` (pavé, poignées 3D, repères), `13_reperes` (repères dans lesquels on place l'outil ; accroches des écrans `ECRANS`, `TESTS_ECRAN`), `13_ecran` (les cinq écrans `ecranSet`, panneaux Moteurs et Placer l'outil, phrase du haut, jauge de singularité, guide en quatre étapes, menu Plus), `13_vue_3d` (panneau Montrer : cotes, éventail de l'angle, repères, matrice), `13_ecran_courbes`, `13_ecran_lecons`, `13_ecran_programme` (un fichier par écran), `13_ecran_3d` (retours 3D : voile du bras près d'une singularité ou en butée, vecteur vitesse Ẋ, ellipse ou ellipsoïde de vitesse, points A et B déplaçables, une trace par geste), `13_lecons_scene` et `13_lecons_delta` (ce que les leçons posent sur la scène, contrôle du parcours du Delta), `13_liens` (leçon ↔ labo, depuis le champ `labo` d'une leçon), `13_adresse` (une adresse par robot, écran, leçon, poste et labo : lue sur l'état affiché ; Retour et Avancer), `13_lecons_aide` (exemple résolu, indice en deux temps, erreurs reconnues), `13_compte_rendu` (compte rendu imprimable, « Nouvel élève »), `13_solidite` (tests : deux onglets, mémoire abîmée, serveur muet, première image), `13_recherche` (recherche Ctrl + K : robots, ateliers, labos, essais, notions, commandes ; une commande rejoue le clic du bouton existant), `14_demarrage` (boucle de rendu, mise en page mesurée) |
| `src/styles/` | la feuille de style, par chapitres (jetons de couleur, thème sombre, établi, pupitre, télécommande…) ; interface des écrans : `17_interface` à `21_programme`. Pas de `:has()` : ces sélecteurs faisaient recalculer les styles à chaque image, l'état passe par une classe posée en JavaScript |
| `src/postes/` | postes de travail, outils et pièces des ateliers, modélisés en code (`POSTES[id]`, `posteObj`) |
| `src/decor/` | l'usine réelle : lecture du pack `DCR1`, éclairage par image, matières photographiées (`DECOR_LUM`) |
| `src/inspecteur/` | « Ouvrir le robot » : vue éclatée, pelure, coupes, fiches de 462 pièces (`fiches.js`), mécanismes animés (`meca.js`), labo du servomoteur (`phys.js`, `phys3d.js`) et 18 autres labos de physique : 8 d'organes, puis courroie, rouleaux croisés, capteur de couple, pince, renvoi conique, répétabilité, dynamique du 2R, ellipses, frottement, dérive de la pseudo-inverse (`labos.js` + un `labo_N_nom.js` et son modèle 3D `labo_N_nom_3d.js` chacun ; gabarit commun : le modèle 3D et le schéma en vedette, leurs commandes et les essais en un clic dessous, trois courbes, les valeurs et le texte à droite) |
| `src/photo/` | image photographique, coupée sauf avec `?photo=1` : dès que la caméra et le robot s'arrêtent, lancer de chemins WebGL 2 dans la même page (inspecteur, atelier, écorché) ; `arbre` (arbres d'accélération, fils de calcul), `nuanceurs` (GLSL), `sujet` (scène → tables, métaux mesurés), `cartes` (textures, passes), `photo` (prise de vue, budget de temps, plateau de studio) : [`RENDU_PHOTO.md`](RENDU_PHOTO.md) |
| `src/vendor/` | three.js r128, OrbitControls, polices en base64 : tiers, jamais modifiés |

## Données et livraisons

**Démarrage sans gel** (`demarrer`, `14_demarrage.js`). L'écran de chargement `#voile` est le premier élément de la page : il
est peint avant l'analyse des scripts, son filet est animé par le compositeur (il bouge même quand le script travaille), et
l'interface n'est pas peinte dessous tant qu'elle n'a pas sa forme finale. `init3D` est asynchrone : elle rend la main entre
ses étapes (`souffle`, `09_chauffe.js`) et pose des jalons `performance.mark('atelier : …')` (script, contexte, rendu,
matières, données, modèles, reflets, robots, halle, postes, scène, interface, décor, programmes, textures, image). Les
programmes d'ombrage de la première image sont compilés en parallèle par des passes à blanc (`chauffeDepart` ; carte
d'environnement : `chauffeReflets` ; robot de départ dès qu'il est construit : `chauffeTot`), le décor réel est lu pendant
la construction des robots (`decorAvance`) et posé avant la première image s'il est prêt, les textures sont envoyées une
à une (`chauffeTextures`). `window.atelierPret` passe à vrai juste avant la première image, qui est dessinée sans gel ;
le reste (robots cachés, écorché en coupe) est préchauffé ensuite par petits lots (`chauffeAtelier`). Sans l'extension
`KHR_parallel_shader_compile` (rendu logiciel), les programmes compilent l'un après l'autre dans le processus graphique, et un jalon
`fenceSync` posé derrière eux dit quand ils sont prêts (`chauffeFini`) ; leurs uniformes sont ensuite lus programme par programme
(`chauffeRelire`) : la page n'attend pas le pilote. La scène existe (`T.ok`) avant
d'être complète : un outil ou un test attend `window.atelierPret`, jamais `T.ok`.

**Ce que la première image attend, et ce qui passe après** (`init3D`). Rien que le robot affiché : d'abord la halle et la scène
commune, dont les programmes partent compiler pendant que les modèles arrivent, puis les formes du robot dessinées en code
(`robotAvance` : une construction à blanc, par tranches, qui remplit le cache `GEO`), puis le robot lui-même quand ses modèles sont
dépliés. Sur le site, ce que l'écorché est seul à montrer (faisceau, brides des moteurs) n'est pas calculé tant que ses organes ne sont
pas lus (`ecorcheTard`) : le robot est reconstruit avec eux de toute façon. Après la première image : les autres robots, préparés par tranches de la même façon, le fantôme de chaque robot
(`robotFantome`, construit à son premier affichage), et, sur une machine lente (classes « logiciel » et « faible », `decorTard`), le
décor photographié : la halle dessinée en code tient lieu de décor pendant quelques secondes. Sur ces mêmes classes, les cartes cuites
et les matières photographiées sont réduites à 1024 ou 2048 pixels à la lecture (`texCote`) ; choisir « Haute » ou « Ultra » recharge
les cartes des robots en pleine taille (`glbTexPleines`). Sur le site, la première image n'attend les cartes cuites que 0,2 s : elles se
posent quand elles arrivent (`chauffeDepart`).

**Un fichier qui n'arrive pas** (site). Trois essais (`donLire`), puis un message avec « Réessayer » (`donPanne`) ; le robot reste caché tant
que ses modèles manquent. La lecture reprend aussi d'elle-même au retour du réseau, et toutes les 20 s, dix fois au plus.

**Textures en mémoire** (`glbTex`, `texPoser`, `texCanaux` dans `09_scene.js` ; `src/decor/decor.js`). Une image compressée occupe quatre
octets par point une fois envoyée à la carte graphique, et autant dans la page tant que son image décodée est gardée. En WebGL 2, les pentes
cuites et le relief du décor tiennent sur deux canaux (RG8) et l'occlusion sur un (R8) ; le programme d'ombrage refait le troisième
canal (1 pour une pente, `PENTES` ; la longueur qui manque pour une vraie normale). L'image décodée est rendue dès l'envoi ; si la carte graphique est
perdue, tout est relu (`texRelire`). Relevé, page et carte graphique, au départ du 6 axes, sur une puce intégrée : 3,3 → 2,5 Go, 3,0 avec les images nettes du décor. L'image
est la même : l'écart est celui de deux ouvertures d'une même version.

**Images nettes du décor** (site : `decorNet`, `decorNette`). Le paquet léger donne la première image. Quand tout ce qui sert à travailler est lu, la
tâche de fond lit `decor_net.bin` et pose ses images une à une, une par image dessinée : 2048 points au plus sur une carte dédiée, 1024
sur une puce intégrée. Rien de cela sur une machine sans marge, en rendu allégé, sur un téléphone, ou si le navigateur économise les
données. Tests : `test_decor.py` (sans navigateur), `test_decor_scene.py`.

**Décodage hors de la page** (`09_decodage.js`). Un worker déplie les GLB, décode les images et met en forme les maillages du décor. Son
code est celui des fonctions `dec*`, recopié dans un `Blob` : il marche aussi en `file://`, sans fichier à part. Sans worker, les mêmes
fonctions tournent dans la page ; sans `DecompressionStream` (navigateur d'avant 2023), `decInflate` le remplace.

**GLB compacts** (`outils/modeles/glbio.py`, `compacter`, extension `ATELIER_compact`). Mêmes maillages, quatre à cinq fois moins
d'octets : sommets confondus fusionnés, triangles rangés de proche en proche et repérés par rapport au dernier sommet nouveau,
positions sur une grille de 1/2000 mm, écarts entre voisins, octets de même poids côte à côte, le tout
en un seul bloc zlib. Les normales sont repliées sur l'octaèdre et codées sur deux fois 11 bits (Meyer, Süßmuth, Sußner, Stamminger, Greiner,
« On Floating-Point Normal Vectors », EGSR 2010), soit 0,12° d'écart au plus ; occlusion et bornes des pièces sont exactes ; un sommet bouge de
0,25 µm au plus, une coordonnée d'atlas de 1/8 de pixel. Une machine forte déplie les normales en int16 et affine les peaux courbes des carters
(`decCourber`, `docs/MODELES_3D.md`) ; les autres gardent des normales en int8 et les triangles du fichier : ni mémoire ni calcul de plus. Le décodage
attend donc la classe de la machine (`DON.classer`). `glbio.charger` rend le glTF ordinaire : tous les outils et les tests lisent ces fichiers sans rien savoir du
codage, et doivent passer par lui. `test_glbio.py` vérifie l'aller et retour, et que la page décode les mêmes octets que Python.

Deux livraisons sortent des mêmes sources : le fichier autonome (`atelier_autonome.html`, modèles allégés embarqués en
base64, ≤ 50 Mo) et le site (`construire.py --site` → `dist/` : `index.html`, `modeles/`, `decor/`, publié sur GitHub Pages).
`construire.py` remplace `<!-- @donnees -->` par `window.DONNEES` (fichiers, niveau, octets, groupes, en-tête du pack du
décor) et, dans le fichier autonome, `<!-- @octets -->` par les octets en base64 dans des blocs inertes
(`<script type="application/octet-stream" id="don-…">`, après le script principal : le navigateur ne les analyse pas, et le
script démarre avant qu'ils soient lus). `src/app/09_donnees.js` lit les deux de la même façon
(promesses) ; `glbInit` lit les GLB arrivés un par un (`glbLire` : matières partagées par contenu, cartes par `bufferView` ou
`uri`) ; `glbGroupe` note un groupe promis mais pas encore lu (`R.incomplet`, reconstruit par `rebuildBody`). Le site a deux
niveaux : « atelier » (robots, groupes `fixe`, `tourne`, `bornier` des organes) et « interieur » (groupes `detail*`, vis du
SCARA) ; les organes internes d'un robot (les fichiers des deux niveaux que seuls son écorché et son inspecteur montrent) sont
lus à la première ouverture de son écorché ou de son inspecteur, ou d'avance par la tâche de fond. Le démarrage est asynchrone
(`donneesDemarrer`, puis `demarrer`, puis `window.atelierPret`). Les modèles du site viennent de `faire_atelier_glb.py --qualite
site` → `glb_site/` (un fichier par modèle et par niveau, `sommaire.json`, budget gardé par `test_atelier_glb.py`, classe
`SiteGlb`). GitHub Pages comprime les GLB en transit (gzip, vérifié le 2026-12-19 sur un site qu'il sert : `Content-Encoding: gzip`
pour `model/gltf-binary`). Avant les GLB compacts, `glb_site/` pesait 106,0 Mo, 68,6 Mo une fois passé en gzip ; il pesait
43,4 Mo après eux, avec ou sans gzip, et 60 Mo environ depuis les carters coulés, les atlas des robots à 4096 px et les organes en finesse 2 (2026-12-24) : le bloc zlib, les cartes cuites (WebP) et le décor ne se compriment plus. Un serveur local
(`outils/serveur_local.py`, `verifier.py`, les mesures à débit bridé) ne comprime rien : `index.html` y pèse son poids entier (4,0 Mo).
`construire.py --site` vide les lignes de commentaire du JavaScript, sans changer les numéros de ligne.

**Robot par robot.** Au départ, la page ne lit et ne construit que le robot affiché (`robotDepart` : ancre de l'URL, sinon le
dernier affiché, sinon le 2R). Sur le site, `DON_VISIBLES` dit quels modèles du niveau « atelier » chaque robot montre hors de
l'écorché : 0,3 à 1,5 Mo de GLB avant la première image. Une demande refusée ou coupée est refaite deux fois (`donLire`). Chaque fichier a son état (`DON.F`, `donFichier`) :
lu tout de suite (« vite »), ou à son tour dans une file servie un fichier à la fois (`donPomper`), en tête (« devant » : les
cartes cuites d'un modèle, demandées par `glbTex` une fois le modèle affiché) ou en queue (« fond »). Une lecture pressée a
tout le débit : la file attend, et son fichier en cours est interrompu s'il n'en est pas à la moitié.

**Organes internes, robot par robot.** Aucune table ne dit quels organes a un robot : sa construction le dit. `glbGroupe` note
chaque groupe demandé (`R.dem`) et les fichiers pas encore lus des pièces cachées (`R.organes`, les deux niveaux). L'écorché
demande les fichiers de ces groupes (`donEcorche`), l'inspecteur tous les fichiers des mêmes modèles (`donInspecteur` : sa
construction demande en plus les groupes `detail*`). `donneesInterieur(R)` (premier écorché, `syncScene`), `inspOpen` et
`inspChanger` (autre robot choisi par les onglets de l'inspecteur : il garde le robot d'avant jusqu'à l'arrivée des organes) ne
lisent que ceux du robot ouvert, en « vite » (devant toute la file, modèles d'abord, cartes cuites ensuite), sous la pastille
« Chargement des organes internes » qui annonce leur total, et seul ce robot est reconstruit. L'inspecteur compte ce que sa
construction a réellement demandé (`glbSuivi` → `INSP.dem`, `INSP.tard`) : un fichier que `donInspecteur` n'aurait pas prévu
est lu quand même, l'inspecteur reconstruit et un avertissement écrit en console (`donOublis`), ce qui fait échouer
`verifier.py`. La tâche de fond (`donneesFond`) n'a pas de liste figée : après chaque fichier, `donFondSuite` relit l'état et
choisit la suite, dans l'ordre : organes de l'écorché du robot affiché, puis les autres robots (lus et construits un par un,
dans un moment libre, `requestIdleCallback`, avec les organes du niveau « atelier » de chacun), puis le reste du niveau
« atelier », puis les fichiers de détail de l'inspecteur du robot affiché. Changer de robot relance ce choix : le nouveau
passe devant. Les organes d'un robot qu'on n'a jamais affiché ne sont pas lus d'office : une visite « le 6 axes et son
écorché » télécharge 44 Mo au lieu de 57 Mo. Les organes arrivent sans figer la page : les matières en coupe et
les organes compilent en parallèle (`chauffeRobot`, un passage par aspect `T.look` et par construction), les pièces souples
des réducteurs sont créées par tranches de 10 ms dans l'écorché (`ecorcheAnime`) et une par tâche après l'ouverture de
l'inspecteur (`mecaSuite`, `meca.js`), et une matière dont le programme compile encore n'est libérée qu'après
(`chauffeJeter`). Un robot pas encore construit (`robotAttente`) a de quoi traverser les boucles sur `ROBOTS`
(kit vide, aucune pièce : un outil qui lit `R.kit` ou `R.parts` d'un robot non affiché attend d'abord `robotPret` ou
`atelierCalme`) ; ses champs posés par la construction (`body`, `ghost`, `env`, `station`…) sont paresseux : y toucher le
construit (`robotConstruire`). `selectRobot` appelle `robotMontrer` : le robot est construit dans l'instant ; si ses fichiers
ne sont pas lus, il reste voilé sous la pastille de chargement, ils passent devant les autres, et il apparaît à leur arrivée
(`robotPret`). `DON_VISIBLES` ne fait qu'annoncer : `glbGroupe` note ce que chaque robot demande vraiment (`R.vus`, `R.manque`),
un fichier oublié est lu et le robot reconstruit (avertissement en console), et `verifier.py` compare la table aux demandes
réelles (`donControle`). `?test` et `?debug` lisent et construisent tout d'abord (`DON.tout`). Signaux pour les outils :
`window.atelierPret` (robot de départ affiché), `robotPret(id, organes)` (promesse : ce robot est construit et complet ;
`organes` : 1 avec les organes de son écorché, 2 avec ceux de son inspecteur) et `window.atelierCalme` (plus rien en cours de
lecture, de construction ni de compilation, organes internes compris, et l'image qui suit est dessinée : `donPasses`) ;
`outils/captures/ouvrir.py` (`attendre`, `page_atelier`) les réunit ; les tests de scène passent par `outils/pilote_chromium.py`.

## Données embarquées

| Fichier | Fabriqué par | Contenu |
|---|---|---|
| `glb_atelier/atelier_modeles.glb` (10,5 Mo, compact) | `outils/modeles/faire_atelier_glb.py` + `cuisson.py` (Blender) | FANUC LR Mate 200iD et SR-3iA étirés aux cotes des leçons, organes internes ; normales en int8, occlusion ambiante des sommets dans le 4ᵉ octet ; par modèle, un atlas cuit (carte de normales des arêtes arrondies, occlusion fine) en WebP, coordonnées en uint16 |
| `glb_decor/decor.bin` (5,6 Mo) | `outils/modeles/faire_decor.py` | pack `DCR1` : HDRI, fond photographié, 7 matières, 32 modèles d'atelier (maillages compacts, sans perte), images de 128 à 1024 points ; sommaire lisible dans `decor.json` |
| `glb_decor/decor_net.bin` (9,6 Mo, site seul) | le même passage de `faire_decor.py` | 71 de ces images à la définition utile à l'écran (512 à 2048 points), lues en tâche de fond |

Les cotes de l'atelier sont fixées par les leçons et la cinématique : **ce sont les modèles qu'on déforme**, jamais les cotes.
`faire_atelier_glb.py` allonge chaque segment par une application affine par morceaux qui garde les moyeux ronds, et transforme
les normales par l'inverse transposée de la jacobienne.

Cartes cuites (`cuisson.py`, `cuisson_blender.py`, Blender 4.5 en ligne de commande, Cycles sur la carte graphique) : chaque
modèle est déplié en un atlas (projection par angle, îlots peu visibles réduits, rangement serré), puis deux cartes y sont
cuites. La carte de normales vient du nœud Biseau : les arêtes vives prennent un filet de lumière comme un chanfrein de
1,1 mm (robots) ou 0,3 mm (organes). Elle est rangée en pente (x/z, y/z) dans un WebP sans perte, sans tangentes : three.js
construit le repère par dérivées d'écran. L'occlusion fine porte à 15 mm (robots) ou 3 mm (organes) ; elle est cuite pour
chaque unité rigide seule (segment d'un robot, pièce d'un organe), parce qu'une ombre portée par un voisin serait fausse dès
qu'il bouge ou que l'inspecteur éclate l'organe. Dans l'atelier, `glbAOInject` (`09_scene.js`) en tire l'usure : peinture
éclaircie et plus mate sur les arêtes saillantes, poussière dans les creux, profils par famille de matière (`USURE`, réglage
global `USURE_K`). L'inspecteur éclaire les organes par un studio (`inspStudio` : ciel en dégradé selon la hauteur, boîte à
lumière, débouchage, contre-jour, panneau de fond, réflecteur et carton gris ; réglages `INSP_STUDIO` et `INSP_LUM`, exposition propre
rendue autour de son image), posé à l'ouverture et retiré à la fermeture (`inspEnv`, qui rend aussi les intensités). Les variantes de matière de
l'inspecteur (`inspVar`) gardent ces reflets, même quand le décor change ceux de l'atelier. Un carter vitré n'a qu'une
épaisseur de verre (faces arrière écartées dans le nuanceur) et se teinte au bord (`INSP_VERRE`), sans programme d'ombrage de plus. L'ombre au sol
est calculée sans rendu ni lampe (`inspOmbre`) : des points semés une fois sur les pièces (`inspOmbreSemis`) tombent sur une grille de 144 × 144 en couches de hauteur,
chaque couche est floutée selon sa hauteur (part de ciel cachée au sol) ; elle suit la pose, l'éclaté, les pièces cachées et la coupe, au plus un dixième
du temps pendant un mouvement. En thème sombre, elle est découpée dans un rond de lumière. Les matières des organes portent
un état de surface procédural (`grainer`, mode « tour » dans le repère de l'organe ; `ORG_GRAIN`). Le réducteur harmonique est
animé en anneau inextensible (`mecaOnde`, `mecaFlex`) avec la vitesse de cage du roulement souple (`mecaCage`).

**Matières photo** (`src/app/09_matieres_photo.js`, cartes de `outils/modeles/matieres_photo.py`, `docs/MATIERES_PHOTO.md`). Sur une machine
forte, ou en qualité « ultra », cet état de surface procédural laisse la place à des cartes calculées d'après les procédés de fabrication
(tournage, rectification, fonderie, peau d'orange, bobinage, tôles, circuit imprimé…) et à une fiche par matière (réflectance mesurée,
rugosité, vernis, défauts). Tout passe par la chaîne `onBeforeCompile` (`phmPoser`, après `glbAOInject`, `grainer`, `inspVar`) et par deux
textures communes : les cartes en couches et une table (fiches, cartes, repère de chaque pièce). `phmTic`, appelé à chaque image, met en route au
calme (`phmDemarrer` : cartes, doubles des matières compilés en fond, puis échange) et équipe ce qui arrive ensuite ; l'axe de chaque pièce est
cherché dans un fil à part (`phmAxes`, attribut `phR`) ; étiquettes et marquages sont redessinés plus grands (`phmNettes`). L'uniforme `phK` rend
le rendu de référence sans recompiler. Ailleurs, rien n'est lu, calculé ni compilé.

Chaîne complète, des modèles libres jusqu'à l'atelier :

```
Hugging Face (botrail), GitHub (URDF)   ──telechargement/──▶  glb/            (bibliothèque locale, non versionnée)
glb/  ──modeles/realiser_glb.py──▶  glb_realiste/  ──modeles/faire_atelier_glb.py──▶  glb_atelier/atelier_modeles.glb
                                                        └─ modeles/cuisson.py ──▶ Blender (cuisson_blender.py) : atlas cuits, cache glb_realiste/_cuisson/
                                                        └─ modeles/fonderie.py + fonderie_lrmate.py, fonderie_sr3ia.py ──▶ Blender (fonderie_blender.py) : carters en pièces coulées, cache glb_realiste/_fonderie/
                                                        └─ modeles/carters.py : parois réelles, site seul (coques creuses du SR-3iA, du 3R et du LR Mate)
modeles/interieurs_proceduraux.py  ──▶  glb/interieurs/proceduraux/   (servomoteur, réducteurs, vis à billes, rotules)
modeles/faire_organes_blender.py   ──▶  glb/interieurs/proceduraux/   (Blender, cotes des catalogues : réducteur harmonique CSF-20)
modeles/matieres_photo.py  ──▶  glb_site/matieres/ + glb_atelier/matieres.bin   (cartes des matières photo, calculées, non versionnées)
modeles/specs/<nom>.json  ──modeles/faire_composant.py──▶  glb/interieurs/composants/   (Blender ; + _controle.md, _integration.md)
Poly Haven, ambientCG, Gazebo Fuel  ──telechargement/──▶  ressources/  ──modeles/faire_decor.py──▶  glb_decor/decor.bin, decor_net.bin
src/ + glb_atelier/ + glb_decor/  ──construire.py──▶  atelier_autonome.html
```

### Organes réels dans l'atelier

- `outils/modeles/places_libres.json` (`mesurer_places.py`) : place libre autour de chaque axe, relevée par lancer de rayons
  dans les carters ; résumé dans `docs/INTERIEURS.md` § 6.
- `outils/modeles/organes_atelier.json` : registre des organes et des alias de taille (nœud partagé à échelle uniforme en
  attendant un composant réel), écrit par `integrer_composant.py`, lu par `realiser_glb.py` et `faire_atelier_glb.py`.
- `src/app/09_organes.js` : table `ORG` (clé de taille → famille `hd` / `servo` / `vis` / `fha` / `bloc`…, modèle, rôles), **générée**
  par `integrer_composant.py`, à ne pas modifier à la main. `axe(…, { red, mot, yr, ym, roll })` pose réducteur et moteur à
  l'échelle 1 ; `meca.js` anime par famille (`mecaP`, `mecaKind`, rapports par axe `MECA_RAPPORT`).
- Delta : chaque bras est mené par le bloc moteur + réducteur de l'IRB 360 (`bloc_abb`, famille `bloc` : deux étages droits, chaque arbre sur son
  axe, `MECA.bloc.piv` ; écorché : `ecoOrgane`, rapports vrais). Le bâti et le capot se calculent pour le rayon de base et la butée basse
  (`deltaBati` : capot en disque, arcade au-dessus de chaque bras, plancher fendu et percé ; `DELTA_BLOC`), le balayage de
  `test_scene_delta.py` (pas de 5°) en contrôle les jeux. Bâti, capot, bras, barres et plateau sont dessinés en code avec la classe `Usinage`
  (`deltaFonte`, `deltaCapot`, `deltaBras`, `deltaTige`, `deltaPlateau`, `piecesDelta`) : des peaux fermées, avec leurs trous, qui se coupent dans l'écorché. Le modèle du RV n'est plus dans le registre ; son labo est procédural.
- `integrer_composant.py <fiche> --cle k --famille servo|hd|rv|vis|fha|piles|plaque|frein|bloc [--site-seul <nœud>:<échelle> | --site-seul aucun]` :
  un organe trop lourd pour le fichier autonome est « site seul » ; le fichier autonome se replie sur un autre organe mis à
  l'échelle (ou garde l'organe type avec `aucun`). Les qualités `["site"]` et `["autonome"]` se lisent dans
  `organes_atelier.json`. Champs de `ORG` : `repli`, `site`, `cx` (points de branchement du faisceau, relevés sur le GLB,
  utilisés par `brancher6R`), `poulies` (vis du SCARA).

### Composants depuis une fiche

Procédure complète : `docs/MODELISER_UN_COMPOSANT.md`.

- `outils/modeles/specs/*.json` : les fiches (format `fiche-composant/1`) : identité, sources, cotes sourcées ou déduites,
  recoupements, pièces et leur construction, groupes, animation, éclaté, aperçus, contrôles, budget.
- `blender/spec_composant.py` : lecture, validation, évaluateur d'expressions sûr (arbre `ast`) ; tourne dans Blender et dans
  le venv.
- `blender/depuis_spec.py` : constructeur générique dans Blender (s'appuie sur `meca_blender` et `apercu`) : GLB, JSON des
  rôles, journal de construction.
- `blender/spec_extraits.py` : extraits d'intégration pour l'atelier, avec repères fichier:ligne.
- `faire_composant.py` : lanceur ; `controler_composant.py` : contrôles sans Blender (lancer de rayons).
- `fabriquer.py` : la fabrique, au-dessus des précédents. `etat` dit où en est chaque fiche (générateur, finesses, registre,
  chaîne) ; `fabriquer.py <fiche | clé | tout>` relance les générateurs (dans une copie temporaire de `specs/`), construit les
  finesses qui ont changé (empreinte `<nom>_empreinte.json` : fiche, finesse, constructeur, contrôle, matières, GLB), un Blender
  par tâche en parallèle, réunit les aperçus en une planche, puis, à la demande, réintègre d'après le registre
  (`--integrer`), relance la chaîne une seule fois (`--chaine`) et vérifie (`--verifier`). Tests : `test_fabriquer.py`.
- Sortie : `glb/interieurs/composants/` ; un modèle ne rejoint `glb/interieurs/proceduraux/` qu'à son intégration
  (`--sortie`).

## Mouvement affiché

La consigne `R.q` (calculs, courbes, tests) est distincte de la posture dessinée `R.qv`.

- **Trajectoires et programmes** : `R.qv = R.q`, la loi horaire (`timeLaw`) fait le mouvement.
- **Réglage direct** (curseurs, poignée, télécommande, saut à un point) : `suivre` (`src/app/02_etat.js`) rejoint la consigne
  axe par axe, comme un second ordre à amortissement critique, à 80 % au plus de `vmax` et `amax`, sans dépassement.
- **Saut direct** : mouvement réduit demandé au système, changement de robot, et Delta (seules des postures dont les contacts
  ont été contrôlés sont dessinées).
- **Pince** : course de 0,25 s en loi de degré 5. Dans un programme elle suit l'horloge du cycle, et la pièce n'est prise ou
  lâchée qu'à la fin de l'action (0,3 s), avant que le robot reparte.

`outils/test_mouvement.py` exécute ce bloc seul avec Node (ignoré si Node est absent).

## Vérification

`outils/verifier.py` construit le fichier, l'ouvre dans Chromium (Playwright) avec `?debug&test` et lit la console :

- **`?debug`** : 500 postures aléatoires par robot. Le point piloté calculé par le MGD est comparé à la position du nœud outil
  dans la scène 3D. Écart attendu : ~1e-13 mm, l'erreur d'arrondi des flottants. Pour le Delta, on contrôle aussi chaque
  contrainte mécanique (longueur et parallélisme des tiges, rotules, plateforme horizontale), à moins de 1e-12 mm.
- **`?test`** : 362 tests intégrés (`selfTest`, puis `selfTestEcran` : un groupe par écran, inscrit par `TESTS_ECRAN`). Pour chaque robot : MGD puis MGI sur 2 000 postures aléatoires (même pose de
  l'outil, et même posture si on garde la configuration d'origine), refus hors de portée, repère outil orthonormé, MoveJ sous
  les vitesses et accélérations maximales. Aussi : déterminant de la jacobienne du 2R, conversions d'orientation (Rz-Ry-Rx,
  quaternions), lois de mouvement (trapèze, triangle), et l'exécution complète des 15 programmes exemples des ateliers. Enfin, les animations (`selfTestAnim`), image par image sur
  une horloge simulée : suivi de posture sans saut ni dépassement, course de la pince, pièces saisies, roues en prise, les 19 labos.
- **Scénarios rejouables**, avec de vrais onglets et un vrai serveur : `outils/test_adresses_scene.py` (adresses, Retour, rechargement) et `outils/test_solidite_scene.py` (deux onglets, serveur qui se tait, mémoire du
  navigateur abîmée, refusée ou pleine, clavier français), `outils/test_compte_rendu_scene.py` (PDF réellement produit, « Nouvel élève » à deux onglets). `outils/test_construire.py` contrôle l'empreinte de chaque fichier du site, `outils/test_publier.py` joue la publication avec un faux `gh`.
- **Ce que le navigateur garde** (`localStorage`, clés `atelier2-…`, `02_etat.js`) : le travail de l'élève (`ms…`, `wk`, `wk-comment`, `prog`, `uframe`, `eleve`) et les réglages de l'ordinateur (`quality`, `theme`, `decor`, `cards`,
  `touches`). « Nouvel élève » efface le premier et garde les seconds ; une clé neuve doit être rangée d'un côté ou de l'autre (`13_compte_rendu.js`).
- **Console** : aucune erreur ni aucun avertissement. Les messages qui citent une ligne du HTML sont ramenés à leur source
  (`src/…:ligne`).

L'intégration continue (`.github/workflows/publier.yml`) lance la même vérification en rendu logiciel (`--logiciel`) à chaque
envoi, puis publie la page sur GitHub Pages et remplace le fichier autonome de la dernière version (celui que le README propose au
téléchargement). À côté, elle lance les tests Python de la chaîne 3D qui n'ouvrent pas de navigateur (`check.sh --sans-navigateur`,
une minute) ; les tests de scène demandent une carte graphique et se lancent à la main (`check.sh`).

Les tests ne jugent pas l'image. Les captures (`outils/captures/`) servent à regarder le rendu : modes normal, Schéma, Écorché,
thème sombre, inspecteur, labos. `outils/captures/images_readme.py` refait celles du README.

## Paramètres d'URL

| Paramètre | Effet |
|---|---|
| `?debug` | contrôle nœud outil ↔ MGD (console) |
| `?test` | tests intégrés (console) |
| `?inspecter=r6` | ouvre directement l'inspecteur sur un robot (`r2`, `r3`, `scara`, `r6`, `delta`) |
| `?decor=studio` | halle dessinée au lieu de l'usine photographiée |
| `?qualite=mini` | qualité imposée pour la session (`mini`, `basse`, `moyenne`, `haute`, `ultra`) : le mode Auto ne règle plus rien |
| `?machine=integree` | mise au point : simule une classe de machine (`logiciel`, `faible`, `integree`, `forte`) |
| `?charge=5` | mise au point : charge artificielle par image (ms par mégapixel, puis ms fixes après une virgule), pour voir le mode Auto descendre et remonter |
| `?matieres=0` | sans les matières photo (comparaison avant / après, machine forte) |
| `?photo=1` | rallume l'image photographique à l'arrêt, coupée sinon (tests, captures ; `window.photoPret` vrai quand elle est terminée) |
| `?lots=0` | mise au point : chaque pièce dessinée seule (ni fusion, ni niveaux de détail), pour comparer |
| `#r6` | robot affiché au démarrage |

## Performances

Mesurées sur RTX 4080 SUPER, en 1600×900 avec un rendu ×2 : 1 à 4 ms par image. L'affichage passe à 30 images/s au repos
(rien ne bouge depuis 2 s) au lieu de 60.

**Chargement** (`outils/mesurer_chargement.py`, fenêtre 1920 × 1080, relevé du 2026-12-22, même poste et même instrument avant et après).
« Tâche » : la plus longue pendant laquelle la page ne répond pas, jusqu'à 6 s après la première image.

| Cas | Première image, à froid | Plus longue tâche | Lu avant la première image |
|---|---|---|---|
| petite carte graphique, processeur ÷ 4, 20 Mbit/s, 6 axes (`site --machine faible --cpu 4 --reseau 20 --robot r6`) | 5,1 s → 3,0 s | 385 → 170 à 192 ms | 5,6 → 2,2 Mo |
| sans carte graphique, processeur ÷ 2, 2R (`site --logiciel --cpu 2`) | 5,2 s → 4,0 s | 2028 → 552 ms (170 ms avant l'image) | 19,6 → 5,1 Mo |
| fichier autonome, petite carte graphique, processeur ÷ 4, 6 axes | 4,4 s → 3,0 s | 383 → 174 ms | (dans la page) |

Sur le poste de référence : fichier autonome 1,4 s à froid, 0,8 s à chaud ; site à 20 Mbit/s 2,7 s à froid, 0,5 s à chaud. Seuls les
modèles du robot affiché sont lus d'abord ; les autres robots suivent en tâche de fond, un fichier à la fois, et passent devant dès qu'on
les choisit.

**Dessiner moins** (`src/app/09_lots.js`). Le modèle reste tel quel dans la scène (une maille par pièce : clic, démontage, fiches,
animations), mais ce qui est dessiné est regroupé :

- *Pièces fondues.* Les pièces de même matière portées par le même segment deviennent une seule maille, un « lot ». Ce qui bouge
  est trouvé en faisant bouger le robot à blanc (posture, pince, outils), pas dans une liste. Les pièces d'un lot montré passent sur le
  calque 30, que les caméras ne dessinent pas. À chaque image, chaque lot est comparé à ses pièces (pose, matière, visibilité,
  géométrie) : au moindre écart il s'efface et les pièces se redessinent. Appels de dessin divisés par 1,4 à 3, à l'image près.
- *Niveaux de détail*, sous le palier « haute » seulement et jamais sur une carte dédiée. Un sommet par cellule de 0,6 à 6 mm, placé au
  mieux des plans de ses faces (quadriques) ; la cellule choisie reste plus petite que 0,7 pixel calculé, donc rien ne saute à
  l'œil. Le calcul se fait dans un Worker, à la demande. Aux trois paliers bas, un lot plus petit que 1,2 pixel n'est pas dessiné.
- *Ombres.* La carte d'ombres coûtait autant que l'image. Elle n'est refaite que si un objet qui en projette, la lampe ou un plan de
  coupe a changé (`ombresSuivies`) : ni au repos, ni quand on tourne autour du robot.
- *Robots cachés* : leurs nœuds ne sont plus parcourus à chaque image (`parcoursVisible`).
- *Sans carte graphique* : le sol et les reflets ont des programmes plus courts (`decorSolSimple`, `refletsSimples`), choisis avant la
  première image, et la résolution baisse d'un cinquième tant que le robot ou la caméra bougent (`qualityMouvement`).
- *Réducteurs harmoniques.* Les anneaux souples sont déformés sommet par sommet à chaque image (`mecaDeform`, `src/inspecteur/meca.js` :
  190 000 sommets dans l'inspecteur du 6 axes), sans aucun sinus par sommet : 2 ms par image au lieu d'une vingtaine.

`outils/test_lots_scene.py` compare l'image avec et sans lots (postures, outils, écorché, Schéma, ateliers, inspecteur démonté, coupé,
animé) ; `outils/mesurer_perf.py --detail` donne les appels, les triangles et le JavaScript par famille d'objets.

**Qualité adaptative.** Avant la première image, la machine est classée d'après ce que le navigateur en dit (`machineClass` :
rendu logiciel, puce intégrée ancienne, puce intégrée ou carte inconnue, carte dédiée) et le mode Auto part d'un palier adapté
au nombre de pixels à calculer (`qualityDepart`). Ensuite un régulateur (`qualityPas`) suit le temps réel de chaque image sur
neuf paliers (`QUALITY_PALIERS`) : descente rapide, remontée lente quand rien ne bouge, pas d'aller-retour répété. Le dernier
palier est le rendu de référence (résolution × 2, ombres douces 4096²) ; les autres ne changent que des uniformes (résolution,
taille et type d'ombres), donc aucun changement ne recompile de programme. Sans carte graphique (SwiftShader), l'atelier part
au plancher (960 × 540, ombres simples, panneaux sans flou d'arrière-plan, décor allégé) : une vingtaine d'images par seconde
en mouvement, et l'image n'est refaite que lorsque quelque chose change. Un choix explicite dans Réglages coupe le régulateur.
Quand la scène change (robot, poste, écorché, inspecteur, labo), le régulateur oublie les durées de la précédente (`qualityOubli`).
La perte du contexte WebGL affiche un message et la reprise est automatique.
Les surfaces confondues (z-fighting) ont été traquées par un détecteur : chaque vue est rendue trois fois avec un plan proche
légèrement différent, et on compare les pixels.

# Image photographique (`src/photo/`)

**Coupée depuis le 2026-12-23** : l'image changeait d'aspect à chaque arrêt. L'atelier et Intérieur restent en temps réel ; `?photo=1` la rallume pour les captures et les tests.
La suite décrit son fonctionnement avec cette option.

Dès que la caméra et le robot s'arrêtent, l'image temps réel est remplacée en fondu par une image calculée rayon par rayon : sources étendues, ombres douces,
reflets d'une pièce dans l'autre, profondeur de champ d'un objectif réel. Au premier mouvement, l'image temps réel est redessinée tout de suite, et la photo
finit de s'effacer par-dessus en 0,13 s (sauf si le système demande moins d'animations).
Il n'y a rien à régler et rien à l'écran ne l'annonce.

## Qui en profite

Personne par défaut : il faut `?photo=1` (`photoVeut`). Sinon, aucun programme n'est compilé, aucune
mémoire prise. Il faut WebGL 2, les textures flottantes en rendu et en mélange, 16 textures par programme : sinon, le temps réel reste seul.

| Adresse, variable | Effet |
|---|---|
| `?photo=1` | allumée (tests, captures) |
| `window.photoPret` | vrai quand l'image à l'écran est terminée |
| `PHOTO.bilan` | temps de chaque étape (ms), échantillons, mémoire (Mo), pire image |

## Les fichiers

| Fichier | Rôle |
|---|---|
| `arbre.js` | arbres d'accélération à deux étages, construits dans des fils à part |
| `nuanceurs.js` | programmes de la carte graphique : objectif, paroi transparente, première surface, plateau, matière, ombre, cumul, lissage, développement |
| `sujet.js` | de la scène three.js aux tables : pièces, matières, métaux |
| `cartes.js` | textures, programmes, passes, ciel échantillonné |
| `photo.js` | la prise de vue : quand commencer, quand s'arrêter, budget de temps, plateau de studio, atelier, repères par-dessus |

## Le calcul

- Toujours à la définition de l'écran (`photoRatio`), même si le régulateur de qualité a baissé celle du temps réel.
- Passes courtes, une tuile à la fois (640 × 360), un rebond à la fois, six au plus [1]. Une image de l'écran reçoit autant de passes que son budget le permet
  (`PHOTO.budget`), d'après le temps mesuré sur la carte graphique.
- Arbre par géométrie (coupes au moindre coût de surface [2], nœuds de quatre boîtes quantifiées [3]) et arbre des pièces posées, refait à chaque posture.
- Microfacettes GGX anisotropes [4], tirage des facettes visibles [5], énergie des réflexions multiples rendue [6], teinte rasante des métaux [7].
- Sources rectangulaires et ciel HDR tirés par importance, combinés au tirage de la matière [8]. Suite de Sobol brouillée [9].
- Bord de l'ombre propre des surfaces à facettes [10], rugosité minimale après un rebond flou [11].
- Une tuile s'arrête quand son erreur, estimée par la différence entre deux moitiés des échantillons, passe sous `PHOTO.seuil`.
- Lissage final : voir « Le grain des matières ».
- Un programme, une texture de sortie. Sous Windows, le navigateur passe par Direct3D (ANGLE) : à l'édition de liens, il compile en tâche de fond la version à une
  seule cible ; un programme à plusieurs cibles est recompilé au premier dessin, page figée. La passe des matières, à huit cibles, gelait ainsi l'écran 3,8 s à la
  première photo. Elle est maintenant un même texte compilé en cinq programmes (lumière reçue, rayon suivant, son débit, source visée, guides du lissage), et l'état d'un chemin
  tient dans deux textures d'entiers : direction sur un octaèdre [18], débit en demi-flottants. Même temps de calcul, plus de gel.
- Carters transparents de l'inspecteur : une paroi a deux faces. Celle où le rayon entre reflète (plastique d'indice 1,5 : 4 % de face, plus en rasant), celle où il sort absorbe
  selon la longueur du trajet dans la matière : presque rien de face, une tranche grise en biais (`voileVu`). Un reflet par face les empilait par quatre ou huit et brouillait l'intérieur. Le reflet
  suit la forme lisse, sans le grain de la peinture. La lumière traverse la paroi selon la même loi : l'ombre d'un carter transparent est claire, avec un bord plus sombre. Le reflet de la première paroi
  est tiré quatre fois plus souvent que sa part et pesé d'autant (`tirage`) : même résultat, moins de grain. Les inscriptions d'un carter transparent ne sont pas dessinées. La première paroi a une épaisseur (`PHOTO_PLATEAU.paroi`, 3 mm, DÉDUIT) : le
  rayon en ressort parallèle à lui-même, décalé de e · sin θ · (1 − cos θ / √(n² − sin² θ)) (lame à faces parallèles [19]), et les pièces vues à travers un bord s'y brisent (passe
  `VERRE`, jouée seulement s'il y a des parois transparentes). Les parois suivantes ne dévient pas le rayon. Tirage stratifié par paroi et par pixel.
- Graisse : film translucide, traversé de face par la moitié des rayons, presque opaque en biais (`photoGras`, DÉDUIT).
- Section de coupe : trace d'une fraise à surfacer, arcs de rayon 32 mm au pas de 0,45 mm, passes de 24 mm (DÉDUIT) ; plus fine que le pixel, elle étire le reflet.
- Décalques et grilles à canal alpha : le trou est lu dans la texture pendant la traversée de l'arbre.

- Isolants (plastique, peinture, vernis, granit) : formule exacte de Fresnel pour l'indice qui donne leur F0 (`isolant`). L'approximation de Schlick en rend jusqu'à un cinquième de moins entre 50 et 70°.
- Matière en partie métallique (anodisation, fonte métallisée) : un mélange ; sa couleur diffuse n'est diminuée que du reflet de sa part isolante (`Ed`).
- Textes fins : les images de plus de 1024 points (plaques, marquages, étiquettes ; 14 au plus) ont aussi une couche de 2048 points (`classer`, `Tg`). Les autres couleurs partagent des couches de 1024 points au plus.

Biais assumés : points aberrants plafonnés (`plafond` pour la lumière vue directement ou d'un reflet, `plafI`, plus bas, pour les rebonds), rugosité minimale [11], six rebonds (53 dB contre sept).

## Le grain des matières

Le lissage ne doit effacer que le hasard du calcul de la lumière. Autour de chaque point, l'image est ajustée par moindres carrés sur ce que l'on connaît sans bruit : normale (relief
du grain compris), réflectance, rugosité, place dans l'image ; la valeur gardée est celle de l'ajustement au point même (régression du premier ordre [20, 21]). Trois passes de plus en plus
espacées [12], pondérées par l'écart de lumière rapporté au bruit restant [13]. La réflectance et la rugosité du premier rebond sont calculées un échantillon sur trois (programme `GUIDE`).

Écart-type du détail fin (luminance 0 à 255 moins son flou gaussien de rayon 4), servomoteur β0.4iS ouvert, même cadrage, 3840 × 2160, 22 décembre 2026 :

| | connecteur (plastique moulé) | paquet de tôles |
|---|---|---|
| temps réel | 4,37 | 7,42 |
| photo, avant | 1,96 | 3,59 |
| avant, sans lissage (bruit de calcul compris) | 3,15 | 7,90 |
| avant, sans profondeur de champ | 1,97 | 5,35 |
| lissage par régression, ancienne lumière | 2,12 | 4,18 |
| même lumière, sans lissage, 900 échantillons (reste un peu de bruit) | 2,59 | 5,08 |
| photo, maintenant (lissage, f/22, lumière dirigée) | 3,81 | 7,28 |

Le reste de la perte venait de la lumière trop enveloppante, qui éteint le relief, et, hors du plan de netteté, de l'ouverture f/14. Un rayon lit les cartes sur la moitié du pixel
(`PHOTO.fin`) : effet faible (2,01 → 2,12). L'image finie reçoit un grain de capteur régulier de 0,8 niveau d'écart-type.

## La lumière

Inspecteur : un plateau de prise de vue (`PHOTO_PLATEAU`), à l'échelle du sujet et tourné avec l'appareil. Principale : boîte à lumière à gauche, en haut, presque de côté (27° vue du sujet : l'ombre a un bord) ; contre-jour :
bande verticale à droite, un peu en arrière, pour le liseré des arêtes ; débouchage : panneau blanc à droite ; rampe au-dessus, rampe tournée vers le fond, carton blanc derrière l'appareil pour les faces
de métal qui lui font face. Les deux premières portent une grille en nid d'abeille (`grille`, demi-angle en degrés) : elles n'éclairent que le sujet et ses abords, la table s'assombrit au loin et n'en
montre pas le reflet. Leur toile est plus claire au centre qu'au bord (`emise`). Capteur 24 × 36, mise au point sur l'avant du sujet ; diaphragme de f/5,6 à f/22, choisi pour que le flou au bord du sujet
reste sous `flou` pixels, f/22 en gros plan sur une pièce. Disposition et puissances : DÉDUIT (réglées à l'œil).

**La table** est une plaque de granit de contrôle, calculée et non maillée (`dalle`) : la plus petite de `PHOTO_PLATEAU.dalles` qui dépasse assez du sujet (300 × 200 × 65 mm à
2400 × 1200 × 200 mm), arêtes chanfreinées, dessus rodé satiné, mosaïque de cristaux de 0,2 à 0,4 mm (`grC`), qui se fond dès qu'un pixel en couvre plusieurs. Elle est tournée
avec l'appareil et prolongée hors du champ : on n'en voit que le bord arrière, horizontal (sauf sous le Delta, dont la table est celle de l'atelier). Teinte, cristaux, chanfrein et rugosité : DÉDUIT. Elle est posée devant un fond de papier gris (sol, congé, mur), plus sombre que les pièces blanches.
Formats arrondis au voisinage de ceux du catalogue [22] : 8 × 12 pouces (203 × 305 mm, épaisseur 51 ou 76), 12 × 18 (305 × 457, 76 ou 102), 24 × 30 (610 × 762, 102 à 127), 36 × 60 (914 × 1524,
203 à 305), 48 × 96 (1219 × 2438, 254 à 356). Nos épaisseurs sont DÉDUIT ; celles des deux grandes plaques sont plus faibles que celles du catalogue.

- Robot entier : l'embase (z = 0) sur la table, ses vis de fixation dedans. Ensemble ouvert : posé sur son sommet le plus bas (`photoAppui`, au sommet près : pas de boîte englobante).
- Composant vu par-dessous : la table n'est jamais un plafond. Il est couché sur le côté opposé à l'appareil, un réducteur sur sa tranche et face à l'appareil ; vu d'aplomb, il est retourné.
  Tout le plateau tourne avec lui (`rep`).
- Robot entier vu par-dessous : les sources seules, sans table (elle le cacherait).
- Delta : pendu à son portique (les barres de `DELTA_SITE.boxes`, celles de l'atelier), sa table de travail sous la nacelle, à sa vraie hauteur.

Atelier : la carte HDR de l'entrepôt (la même que le temps réel) et une verrière de 1,24 × 0,84 m dans la direction du soleil du temps réel (DÉDUIT) ; la photo
de l'entrepôt au fond. Au sol, cette photo est une couleur et non une lumière : divisée par l'éclairement d'un sol dégagé (`solE` et la verrière), elle reçoit les ombres des objets posés dessus. Réglages
(`PHOTO_ATELIER`) : exposition 0,72, celle qui rend au sol la clarté du temps réel ; verrière 4,3 et ciel 0,52, pour des ombres de contact lisibles. Ouverture f/11. Le béton du sol et de la dalle reçoit un grain de sable de 1,5 à 30 mm, que la photo du sol ne montre pas (DÉDUIT).

## Les matières

Métaux : F0 et teinte à 82° calculés des indices optiques mesurés par `outils/modeles/reflectances_metaux.py` (illuminant D65).

| Métal | F0 (sRGB linéaire) | teinte à 82° | Source |
|---|---|---|---|
| fer (aciers) | 0,529 0,513 0,494 | 0,765 0,767 0,802 | Johnson et Christy 1974 [14] |
| aluminium | 0,908 0,916 0,924 | 0,879 0,906 0,937 | Rakić et al. 1998 [15] |
| cuivre | 0,929 0,624 0,522 | 0,982 0,947 0,945 | Johnson et Christy 1972 [16] |
| laiton Cu 70 Zn 30 | 0,907 0,780 0,422 | 0,952 0,979 1 | Querry 1985 [17] |
| chrome | 0,550 0,556 0,554 | 0,741 0,749 0,814 | Johnson et Christy 1974 [14] |
| nickel | 0,696 0,641 0,563 | 0,815 0,834 0,871 | Johnson et Christy 1974 [14] |
| magnétite (acier bruni) | 0,165 | | Querry 1985 [17] |

Fraction du métal poli (`k`), rugosités et vernis de `PH_MATIERES` : DÉDUIT. Quand les états de surface calculés sont dans la page
(objet `PHM`, `src/app/09_matieres_photo.js`), ils remplacent cette table et le grain : le nuanceur appelle `phSurface`.

## Vérifier

- `./check.sh photo` ou `py -3.12 outils/test_photo_scene.py` : surfaces comparées à `THREE.Raycaster`, four blanc, objet posé sur la table au sommet près (droit, couché, retourné ; Delta suspendu), retour en une image, arrêt, mémoire rendue.
- `py -3.12 outils/captures/capphoto.py <dossier> site r6:robot "r6:servo=inspFocus(…)" atelier:r6:scene` : captures 3840 × 2160 et bilan.
- `py -3.12 outils/captures/reference_cycles.py <dossier> site r6:robot …` : le même cadrage dans Blender Cycles, et l'écart chiffré.

## Écart avec Blender Cycles

Même géométrie, mêmes matières, mêmes sources, même appareil (tables exportées par `photoLigne`, 512 échantillons, huit rebonds, sans débruitage), comparés en
luminance avant la courbe de réponse ; détail fin coupé des deux côtés. 22 décembre 2026, 1920 × 1080 :

| Sujet | luminance moyenne, page / Cycles | 90 % des pavés de 8 px entre | écart moyen à l'écran |
|---|---|---|---|
| servomoteur β0.4iS, carters fantômes | 1,001 | 0,943 et 1,023 | 1,3 / 255 |
| réducteur harmonique CSF, vu par-dessous | 0,995 | 0,925 et 1,022 | 0,9 / 255 |
| LR Mate 200iD entier | 1,001 | 0,970 et 1,018 | 0,7 / 255 |
| SR-3iA entier | 1,001 | 0,963 et 1,018 | 0,8 / 255 |

Refait le même jour avec la plaque de granit et la nouvelle lumière (médiane des pavés : 1,000 dans les deux cas) :

| Sujet | luminance moyenne, page / Cycles | 90 % des pavés de 8 px entre | écart moyen à l'écran |
|---|---|---|---|
| servomoteur β0.4iS, carter opaque | 0,992 | 0,936 et 1,008 | 0,6 / 255 |
| plan 2R entier | 0,976 | 0,864 et 1,008 | 1,6 / 255 |

Le plan 2R était plus sombre que Cycles, jusqu'à 14 %, sur l'aluminium et dans le reflet de la table. Ni le plafond des points aberrants ni le nombre de rebonds n'y étaient pour rien (essais sans
plafond, à 60, et à douze rebonds : mêmes chiffres). Deux formules étaient en cause : Schlick au lieu de Fresnel pour les isolants (la table), et la couleur diffuse des matières en partie métalliques
diminuée de tout le reflet du métal (l'aluminium anodisé). Corrigées, nouvelle lumière, 384 échantillons (les grilles et le dégradé des sources sont coupés par `PHOTO.nu`) :

| Sujet | luminance moyenne, page / Cycles | 90 % des pavés de 8 px entre | écart moyen à l'écran |
|---|---|---|---|
| plan 2R entier | 1,004 | 0,995 et 1,020 | 0,6 / 255 |
| 6 axes, carters transparents | 1,007 | 0,991 et 1,024 | 0,9 / 255 |

La réfraction de la première paroi n'est pas dans la référence (coupée des deux côtés par `PHOTO.nu`).

Ce qui reste, lisible sur `<nom>_ecart.png` (bleu : page plus sombre, rouge : plus claire) :

- le paquet de tôles du stator et le noyau du frein, jusqu'à deux fois plus clairs par endroits que dans Cycles : deux parois confondues ou presque (carter
  fantôme contre tôles), que chaque calcul départage à sa façon ; Cycles y montre des bandes noires, la page une surface unie ;
- à travers les carters fantômes, 2 à 7 % de moins (avant la correction du 22 décembre ; depuis, de 1 % de moins à 2 % de plus) ;
- les marquages (« FANUC », plaques), absents du modèle donné à Cycles : ils ne disent rien du calcul.

## Temps et mémoire

RTX 4080 SUPER, 3840 × 2160, machine partagée avec d'autres calculs, à un moment assez calme ; `outils/captures/capphoto.py` refait la mesure. Aucune mesure
machine libre n'a été faite.

| Sujet | première image | 32 échantillons | 64 échantillons | image finie |
|---|---|---|---|---|
| robots fermés (cinq) | 0,4 à 0,5 s | 2,8 à 3,9 s | 5,6 à 7,5 s | 13 à 17 s |
| robots à carters fantômes (cinq) | 0,65 à 1,1 s | 4,5 à 8,4 s | 8,8 à 16,7 s | 21 à 38 s |
| ensembles ouverts (servomoteur, réducteur, vis, frein, actionneur, bloc ABB) | 0,4 à 0,7 s | 2,3 à 4,8 s | 4,3 à 9,4 s | 10 à 21 s |
| 6 axes éclaté, servomoteur éclaté, en coupe | 0,5 à 0,7 s | 3,5 à 4,1 s | 6,8 à 7,8 s | 15 à 16 s |
| atelier (cinq robots), écorché * | 0,6 à 1,4 s | 4,3 à 5,4 s | 7,9 à 9,7 s | 17 à 23 s |

\* Mesuré avant une correction du ciel (le studio éclairait la halle à la place de l'entrepôt). Avec le bon ciel, il n'y a de mesures que sur la machine saturée
(processeur au-dessus de 90 %) : 64 échantillons en 8,3 à 30 s, fin en 28 à 57 s, dont 14 à 21 s de carte graphique. Dans le même état, les sujets de
l'inspecteur prennent 8 à 24 s pour 64 échantillons et 15 à 52 s jusqu'à la fin.

Coût de la lumière, de la table et du plexiglas refaits le 22 décembre, avant et après, séances entrelacées, meilleur de six essais jusqu'à 64 échantillons (temps de carte graphique ; machine
partagée, la mesure machine libre n'a pas pu être prise) : plan 2R fermé 4,6 → 4,7 s, 6 axes transparent 12,0 → 9,8 s, servomoteur 6,7 → 5,6 s, 6 axes fermé 5,8 → 5,6 s. Un échantillon coûte
jusqu'à 15 % de plus (plan 2R), mais les tuiles de la table sont nettes et s'arrêtent plus tôt.

- Propre dès 32 échantillons à la distance normale, à 64 dans le détail (100 %). La suite ne fait que finir de lisser les reflets et les carters fantômes.
- Pire image de la page pendant l'affinage : 16,8 ms dans l'inspecteur et dans l'atelier (écran à 60 Hz) ; 50 ms une fois, juste après l'ouverture de la page.
  Sur la machine saturée, la page prend des accrocs de 0,1 à 1,5 s : le calcul continue là où il en était (il s'arrêtait et repartait de zéro auparavant).
- Toute première photo d'un navigateur neuf : 2 à 3 s de plus, le temps de compiler, page fluide.
- Mémoire de la carte graphique : 1,4 à 1,7 Go en 3840 × 2160. Elle est rendue une minute après la dernière photo.
- Un robot à carters fantômes demande une fois et demie à deux fois plus de calcul : ses rayons traversent les parois de tous les carters.

## Sources

1. S. Laine, T. Karras, T. Aila, « Megakernels considered harmful: wavefront path tracing on GPUs », High Performance Graphics, 2013.
2. I. Wald, « On fast construction of SAH-based bounding volume hierarchies », IEEE Symposium on Interactive Ray Tracing, 2007.
3. H. Ylitie, T. Karras, S. Laine, « Efficient incoherent ray traversal on GPUs through compressed wide BVHs », High Performance Graphics, 2017.
4. E. Heitz, « Understanding the masking-shadowing function in microfacet-based BRDFs », JCGT 3(2), 2014.
5. J. Dupuy, A. Benyoub, « Sampling visible GGX normals with spherical caps », High Performance Graphics, 2023.
6. E. Turquin, « Practical multiple scattering compensation for microfacet models », 2019.
7. C. Kutz, M. Hašan, M. Edmondson, « Novel aspects of the Adobe Standard Material », 2021.
8. E. Veach, L. Guibas, « Optimally combining sampling techniques for Monte Carlo rendering », SIGGRAPH, 1995.
9. B. Burley, « Practical hash-based Owen scrambling », JCGT 9(4), 2020.
10. J. Hanika, « Hacking the shadow terminator », Ray Tracing Gems II, 2021.
11. A. Kaplanyan, C. Dachsbacher, « Path space regularization for holistic and robust light transport », Eurographics, 2013.
12. H. Dammertz et al., « Edge-avoiding à-trous wavelet transform for fast global illumination filtering », High Performance Graphics, 2010.
13. C. Schied et al., « Spatiotemporal variance-guided filtering », High Performance Graphics, 2017.
14. P. B. Johnson, R. W. Christy, « Optical constants of transition metals: Ti, V, Cr, Mn, Fe, Co, Ni, and Pd », Phys. Rev. B 9, 5056, 1974.
15. A. D. Rakić et al., « Optical properties of metallic films for vertical-cavity optoelectronic devices », Appl. Opt. 37, 5271, 1998.
16. P. B. Johnson, R. W. Christy, « Optical constants of the noble metals », Phys. Rev. B 6, 4370, 1972.
17. M. R. Querry, « Optical constants », Contractor Report CRDC-CR-85034, 1985.
18. Z. Cigolle et al., « A survey of efficient representations for independent unit vectors », JCGT 3(2), 2014.
19. M. Born, E. Wolf, « Principles of Optics », Cambridge University Press (lame à faces parallèles).
20. P. Bauszat, M. Eisemann, M. Magnor, « Guided image filtering for interactive high-quality global illumination », Computer Graphics Forum 30(4), 2011.
21. B. Bitterli et al., « Nonlinearly weighted first-order regression for denoising Monte Carlo renderings », Computer Graphics Forum 35(4), 2016.
22. Mitutoyo, « Black Granite Surface Plate, Series 517 », catalogue américain, p. E-45 et E-46 (cotes en pouces).

Indices 14 à 17 relevés dans la base refractiveindex.info (domaine public, CC0).

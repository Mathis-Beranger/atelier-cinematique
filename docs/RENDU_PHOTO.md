# Image photographique (`src/photo/`)

Dès que la caméra et le robot s'arrêtent, l'image temps réel est remplacée en fondu par une image calculée rayon par rayon : sources étendues, ombres douces,
reflets d'une pièce dans l'autre, profondeur de champ d'un objectif réel. Au premier mouvement, l'image temps réel est redessinée tout de suite, et la photo
finit de s'effacer par-dessus en 0,13 s (sauf si le système demande moins d'animations).
Il n'y a rien à régler et rien à l'écran ne l'annonce.

## Qui en profite

Machines fortes seulement : classe « forte » en qualité Auto, ou qualité « ultra » choisie (`photoVeut`). Ailleurs, aucun programme n'est compilé, aucune
mémoire prise. Il faut WebGL 2, les textures flottantes en rendu et en mélange, 16 textures par programme : sinon, le temps réel reste seul.

| Adresse, variable | Effet |
|---|---|
| `?photo=0` | jamais |
| `?photo=1` | toujours (tests, captures) |
| `window.photoPret` | vrai quand l'image à l'écran est terminée |
| `PHOTO.bilan` | temps de chaque étape (ms), échantillons, mémoire (Mo), pire image |

## Les fichiers

| Fichier | Rôle |
|---|---|
| `arbre.js` | arbres d'accélération à deux étages, construits dans des fils à part |
| `nuanceurs.js` | programmes de la carte graphique : objectif, première surface, matière, ombre, cumul, lissage, développement |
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
- Une tuile s'arrête quand son erreur, estimée par la différence entre deux moitiés des échantillons, passe sous `PHOTO.seuil`. Lissage final guidé par
  la normale, la profondeur et cette même erreur [12, 13] : une zone déjà nette n'est pas touchée.
- Un programme, une texture de sortie. Sous Windows, le navigateur passe par Direct3D (ANGLE) : à l'édition de liens, il compile en tâche de fond la version à une
  seule cible ; un programme à plusieurs cibles est recompilé au premier dessin, page figée. La passe des matières, à huit cibles, gelait ainsi l'écran 3,8 s à la
  première photo. Elle est maintenant un même texte compilé en quatre programmes (lumière reçue, rayon suivant, son débit, source visée), et l'état d'un chemin
  tient dans deux textures d'entiers : direction sur un octaèdre [18], débit en demi-flottants. Même temps de calcul, plus de gel.
- Carters fantômes de l'inspecteur : une paroi laisse passer le regard avec la probabilité de son voile, reflète comme un plastique clair (F0 = 4 %), et le
  tirage est stratifié par paroi et par pixel : l'intérieur reste net dès les premiers échantillons.
- Décalques et grilles à canal alpha : le trou est lu dans la texture pendant la traversée de l'arbre.

Biais assumés : points aberrants plafonnés (`plafond`), rugosité minimale [11], six rebonds (53 dB contre sept), carters voilés sans ombre franche (ils laissent
voir et éclairer le mécanisme).

## La lumière

Inspecteur : un plateau de prise de vue (`PHOTO_PLATEAU`), à l'échelle du sujet et tourné avec l'appareil. Boîte à lumière devant à gauche, rampe au-dessus, bande
verticale derrière à droite pour le liseré des arêtes, panneau de débouchage. Table et fond d'un seul tenant (cyclorama). Ouverture f/14, capteur 24 × 36,
mise au point sur l'avant du sujet. Un robot entier est posé par son embase (z = 0), ses vis de fixation dans la table ; un ensemble ouvert est posé sur son point
le plus bas. Composant vu par-dessous : tout le plateau est retourné, table comprise ; robot entier vu par-dessous : les sources seules, sans table.
Disposition et puissances : DÉDUIT (réglées à l'œil).
Atelier : la carte HDR de l'entrepôt (la même que le temps réel) et une verrière de 1,24 × 0,84 m dans la direction du soleil du temps réel (DÉDUIT) ; la photo
de l'entrepôt au fond. Ouverture f/11.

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

- `./check.sh photo` ou `py -3.12 outils/test_photo_scene.py` : surfaces comparées à `THREE.Raycaster`, four blanc, retour en une image, arrêt, mémoire rendue.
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

Ce qui reste, lisible sur `<nom>_ecart.png` (bleu : page plus sombre, rouge : plus claire) :

- le paquet de tôles du stator et le noyau du frein, jusqu'à deux fois plus clairs par endroits que dans Cycles : deux parois confondues ou presque (carter
  fantôme contre tôles), que chaque calcul départage à sa façon ; Cycles y montre des bandes noires, la page une surface unie ;
- à travers les carters fantômes, 2 à 7 % de moins ;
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

Indices 14 à 17 relevés dans la base refractiveindex.info (domaine public, CC0).

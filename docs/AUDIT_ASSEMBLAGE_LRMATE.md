# Audit d'assemblage du LR Mate 200iD (2026-12-12)

Deuxième audit « en profondeur », après celui du SR-3iA (`AUDIT_ASSEMBLAGE_SR3IA.md`, même méthode, même définition d'un axe
« fini »). C'est un **état des lieux mesuré** au 2026-12-12 matin ; les corrections faites depuis sont notées en fin de document.

## Méthode

Mesuré sur le site, dans l'inspecteur, vue non éclatée, **posture zéro** (toutes les articulations à 0) :

```
py -3.12 outils/audit/extraire_assemblage.py r6 captures/2026-12-12_audit_r6_r2/r6_zero site "0,0,0,0,0,0"
outils/.venv/Scripts/python.exe outils/audit/assemblage.py captures/2026-12-12_audit_r6_r2/r6_zero
outils/.venv/Scripts/python.exe outils/audit/rapport_assemblage.py captures/2026-12-12_audit_r6_r2/r6_zero > …/mesures.txt
```

607 pièces, 2,86 millions de triangles, 2 822 mesures entre pièces voisines. Relevé complet :
`captures/2026-12-12_audit_r6_r2/r6_zero/mesures.txt` (et `r6/` : la posture par défaut de l'inspecteur).

## Ce qui est déjà en place

- Embase, tourelle, bras 1, carter J3 et avant-bras sont des **coques de fonderie** de 3,2 mm sur le site (étape 7) ; le
  poignet est le dernier bloc plein.
- Les six moteurs (βiS □60 aux axes 1 et 2, □40 aux axes 3 à 6) et les six réducteurs (CSF-20, 20, 14, 11, 8, 8) sont de vrais
  modèles ; chaque pièce mobile tourne (rapports non recontrôlés ici).
- Un groupe de 530 pièces se tient ; les autres sont pour la plupart des billes, des cages et des ressorts à moins de 0,2 mm de
  leur voisin (jeux de modèle, pas des défauts de montage).

Mesures reprises le 2026-12-21 dans trois postures : voir la dernière section.

## Écarts, axe par axe (aires de pénétration, mm²)

| Axe | Écart mesuré | Aire |
|---|---|---|
| **J1** | Le moteur (116 mm de long avec son frein, z 6,3 à 122,3) descend de 9,2 mm **dans la semelle** (z 0 à 15,5) : capot du codeur, sa plaque, ses quatre vis ; la fiche du codeur (z 6,9 à 25,7) sort à y −81, au ras de la semelle | 8 316 |
| | Le centrage (φ 50 × 3) et le joint d'arbre du moteur sont **dans le moyeu d'entrée** du CSF-20 ; rien ne relie la bride du moteur (z 122,3) à la couronne du réducteur (z 128,8) : pas de bride d'adaptation (le SR-3iA en a une) | 592 |
| | Ergot de butée de la tourelle dans le haut de l'embase ; goupille de butée dans l'embase | 367 ; 95 |
| **J2** | Le moteur traverse la **paroi intérieure de l'oreille −y de la tourelle** (y −81,2 à −78) : carter, flasque arrière, connecteur, fiche de puissance, arbre | 4 361 |
| | Le moyeu du bras 1 (jusqu'à y −87) entre de 9 mm dans cette même oreille (face à y −78) | 2 283 |
| | Fiches de puissance et de frein du moteur, et son capot de codeur, dans le bras 1 | 1 100 |
| | Même défaut qu'en J1 entre le moteur et le moyeu d'entrée du CSF-20 | 592 |
| **J3** | La poulie motrice n'est **pas alésée** : l'épaulement de bride, l'arbre et le joint du moteur sont dedans | 765 |
| | Le CSF-14 ne touche le bras 1 que sur 1 mm² : il n'est pas tenu | — |
| **J4** | Le moyeu d'entrée du CSF-11 n'est **pas alésé** pour l'arbre du moteur (arbre, joint, épaulement) | 980 |
| | Le faisceau passe **à travers** la couronne, la flexspline et la jupe du CSF-11 | 826 |
| | CSF-11 contre le carter J3 : 29 mm² de contact pour 1 252 de pénétration | 1 252 |
| **J5** | Le CSF-8 est noyé dans le **poignet plein** | 1 383 |
| **J6** | Le CSF-8 du nez est noyé dans le poignet plein, sans aucun contact avec lui | 3 966 |
| **Poignet** | Les renvois coniques, l'arbre J6 et l'arbre J5 (pièces de l'avant-bras) sont dans le poignet plein | 8 283 |
| | Avant-bras × poignet (chape et corps du poignet se recouvrent) ; poignet × bride de sortie | 8 614 ; 472 |
| **Câbles** | Tronçons du faisceau qui se recouvrent d'un segment à l'autre (raccords aux articulations : à trier entre voulu et réel) ; faisceau × connecteurs des moteurs J3, J6 | 200 à 400 chacun |

## Deux questions de fond (à trancher avant de modéliser)

1. **Place du moteur de l'axe 1.** Tel quel (moteur vertical sous le réducteur, dans l'embase de 170 mm), il manque 9 mm. Trois
   issues : ouvrir la semelle sous le moteur, raccourcir la pile (bride d'adaptation plus mince, moteur sans frein : le LR Mate
   freine tous ses axes), ou reprendre la disposition réelle. [FANUC-LR] fig. 3.1 (a) donne la place des moteurs J2 et J3,
   pas celle du J1 : à rechercher dans le manuel de maintenance avant de choisir.
2. **Schéma du poignet.** Les arbres des axes 5 et 6 entrent dans le poignet **par l'arrière**, le long de l'avant-bras
   (schéma déduit du 2026-12-09). Si le poignet devient une coque, sa paroi arrière balaie ces arbres quand l'axe 5 tourne : il
   faudrait une fente sur presque tout le tour. Les poignets réels font passer le mouvement **le long de l'axe 5, par les joues
   de la chape** (arbres concentriques, pignons coniques sur l'axe 5). Refaire la coque du poignet suppose donc de reprendre
   d'abord ce schéma (pièces, `MECA`, labo du renvoi conique).

## Chantiers proposés, dans l'ordre

1. **Axe 2** : ouverture de la paroi intérieure de l'oreille −y de la tourelle (moyeu du bras 1, moteur, fiche), puis les
   fiches du moteur dans le bras 1. Bien défini, même recette que les autres passages (`percer_forme`, `coque`).
2. **Axes 3 et 4** : poulie motrice et moyeu d'entrée du CSF-11 alésés ; CSF-14 et CSF-11 tenus par une portée ; faisceau
   dévié hors du CSF-11 (fait le 2026-12-12, avec le faisceau).
3. **Axe 1** : question 1 close ; brides d'adaptation des axes 1 et 2 faites le 2026-12-12 (voir plus bas).
4. **Poignet** : fait le 2026-12-12 (voir plus bas).
5. Câbles : faisceau fait le 2026-12-12 (voir plus bas) ; restent les câbles et les fiches du moteur J2.

## Corrections faites

- **2026-12-12, axe 1** : le moteur est le **β0.4iS avec frein** (`servo60f4`, 101,5 mm), celui que `NOMENCLATURES.md` avait déduit, à la place du β0.5iS (116 mm). Son capot de
  codeur finit à z 20,8, soit 5,3 mm au-dessus du pied : pénétration embase × moteur de 8 316 à 26 mm² (raccords de câbles). La question 1 est close sans rien percer.
  Mesure : `captures/2026-12-12_audit_r6_r2/r6_j1`. Reste en J1 : la bride d'adaptation entre moteur et réducteur.
- **2026-12-12, axe 2** : la paroi intérieure de l'oreille −y de la tourelle est ouverte d'un rond de rayon 56,5 autour de l'axe 2 (`LR_TOUR_OREILLE`, `tourelle_lrmate`) :
  le moyeu du bras 1 et le moteur y passent. Tourelle × moteur de 4 361 à 49 mm² (un coin de la fiche de puissance), tourelle × bras 1 de 2 283 à 0.
  Mesure : `captures/2026-12-12_audit_r6_r2/r6_j2`. Restent en J2 : les trois câbles du moteur qui traversent cette paroi sous l'ouverture (469 mm²), les fiches du moteur
  dans le moyeu tournant du bras 1 (une fiche droite demande 64 mm de rayon, le moyeu en offre 52 : à remplacer par des sorties de câble), la bride d'adaptation.
- **2026-12-12, axe 3** : les deux poulies de la courroie étaient **couchées** (axe selon z au lieu de y : un disque de 19 mm qui basculait en tournant) et pleines. Elles
  sont redressées, alésées (φ 8 sur l'arbre du moteur ; φ 6 sur un nouvel arbre qui entre dans le moyeu du CSF-14), et le plan de la courroie passe de y −48 à −53,5 pour
  dégager l'épaulement de la bride du moteur ; les passages de la courroie dans le carter J3 et le bras 1 suivent. Poulie × moteur : de 849 mm² à 0 ; la poulie motrice
  porte sur l'arbre (251 mm² de contact), l'arbre de la poulie menée sur le moyeu (179). Mesure : `captures/2026-12-12_audit_r6_r2/r6_j3`. Reste en J3 : le faisceau
  qui traverse le connecteur du codeur du moteur (chantier des câbles), le CSF-14 tenu par son seul moyeu.
- **Axe 4, mesuré le 2026-12-12, corrigé le 2026-12-21 (voir plus bas)** : entre le couvercle arrière du carter J3 (x −55,7) et sa paroi avant (73,2), 129 mm ; il en faut 143 pour le moteur avec frein (109,
  imposé : un frein à chaque axe, [FANUC-LR] § 7.1), l'épaulement de sa bride (7) et le CSF-11 (≈ 26). Le modèle absorbe les 14 mm par deux recouvrements (épaulement dans
  le moyeu, cloche du réducteur dans la paroi avant). Pistes : moteur parallèle à l'axe avec un renvoi (le faisceau, qui passe déjà dans l'axe 4, y gagnerait sa place),
  ou ouverture de la paroi avant pour la cloche (−10 mm) plus 4 mm à trouver. À trancher avec une source sur la disposition réelle.
- **2026-12-12, poignet (question 2 close)** : le schéma est refait (déduit, `poignet6R`) : renvoi conique 1:1 au bout de chaque moteur, arbre transversal dans le creux
  de la joue, courroie GT2 le long de la joue (axe 5 : 16/16 à y −38 ; axe 6 : 16/35 à y 43) jusqu'à l'axe 5. Le CSF-8 de l'axe 5 est retourné (entrée dans la joue −y,
  sortie dans une cuvette du poignet) ; l'arbre de l'axe 6 suit l'axe 5 jusqu'au couple conique 28/13, réduit à 0,8 pour que le pignon finisse devant le moyeu
  d'entrée du CSF-8 du nez ; le poignet tient côté +y par un roulement 61803 dans la paroi de la joue. Le poignet devient une coque (`poignet_lrmate`, rognée à
  y = ±29,95, percée face −y, face +y et au nez) ; le fond de la chape de l'avant-bras n'est plus percé, et le trou de la joue −y ne perce plus, par erreur, la face
  extérieure de la joue +y. Avant-bras × poignet : de 7 821 à 0 ; poignet × couronne du CSF-8 du nez : de 1 918 à 41 ; moyeu d'entrée du CSF-8 du nez × pignon
  conique : de 188 à 0. Mesure : `captures/2026-12-12_poignet/r6_v3`. Restent : poignet × bride de sortie (869 mm², emboîtement de la CAO, 472 avant la coque),
  poignet × corps de la pince (96).
- **2026-12-12, nez du poignet** : la bride de sortie (r 20,4, tournante) était logée sans jeu dans un lamage de r 20,0 : lamage porté à r 20,9 et fond reculé de
  0,5 mm (poignet × bride : 869 → 0). La peau intérieure coupait la couronne du CSF-8 du nez (41 → 0). Les tuyaux d'air de la pince remontaient 10 mm derrière sa face
  de montage, à travers le plateau, la bride et le nez : ils finissent contre le plateau (poignet × pince 96 → 0, plateau × pince 52 → 2). Les douze vis et goupilles
  du nez, enterrées dans la paroi de la CAO, chevauchaient la peau intérieure : bossages (peau ramenée à r 29,45 près de chaque vis) ; elles restent comptées dedans
  (799 mm²), leurs trous n'étant pas modélisés. Mesure : `captures/2026-12-12_poignet/r6_v9`.
- **2026-12-12, faisceau** : le faisceau changeait de segment aux axes 2 et 3 en traversant les parois. À l'axe 2, il sortait de la tourelle par une fente du toit puis
  entrait dans le fond du bras 1 sans ouverture ; à l'axe 3, il traversait le flanc +y du carter J3 par une fente en biais. Ces deux ouvertures n'étaient justes qu'en
  posture zéro, parce qu'elles tournaient avec la pièce. Chaque raccord est maintenant un passe-câble **sur l'axe** (serre-câble à rotule de rayon 11,5,
  `LR_PASSE_CABLE`), qui traverse deux parois percées d'un rond coaxial (rayon 13). Axe 2 : paroi intérieure de l'oreille +y de la tourelle et flanc +y du moyeu du
  bras 1 (y = 79,5) ; le faisceau monte du socle sous le toit, puis dans l'oreille creuse +y. Axe 3 : face intérieure de la joue +y du bras 1 et flanc +y du carter J3
  (y = 67,5) ; le faisceau descend dans la joue creuse jusqu'à l'axe. La fente du toit et la lumière du flanc du bras sont refermées. Plus loin, le tracé contourne le moteur
  de l'axe 3 entre ses deux connecteurs, passe sous le moteur et le CSF-11 de l'axe 4 dans le carter J3, puis file entre les connecteurs des moteurs J5 et J6 dans
  l'avant-bras. Recouvrements faisceau × pièces : CSF-11 et moteur de l'axe 4 (≈ 1 400 mm²), connecteur du codeur J3 (≈ 550), connecteur J6 (≈ 400), CSF-20 de l'axe 2
  (≈ 300), bras 1 (≈ 830), carter J3 (≈ 125) : tous à 0. Il reste moins de 1 mm de profondeur contre le bras 1 (20 mm²), plus les départs voulus (câbles qui
  rejoignent le faisceau, tuyaux sur leurs raccords). Vérifié aussi en postures (0, 60, −70, 90, 0, 0) et (0, −50, 30, −120, 90, 0). Mesures :
  `captures/2026-12-12_faisceau/r6_f9` et `r6_q_*`. Restent : les trois câbles du moteur J2, dont les fiches de puissance et de frein sont dans le moyeu tournant du
  bras 1 (tourelle × câbles 143 mm², bras 1 × câbles 36, fiches × bras 1 702) : chantier suivant.
- **2026-12-12, moteur J2 (câbles et fiches)** : le moteur est coaxial à l'axe 2, tenu par la tourelle, dans le moyeu du bras 1 qui tourne autour de lui. Ses fiches
  droites de puissance et de frein (63,8 et 64,4 mm de l'axe, [FANUC-BIS] fig. 3(i)) traversaient le moyeu, et leurs câbles le fond de l'oreille −y. Elles deviennent des
  **fiches coudées** vers l'arrière du moteur (`brancherJ2`, `LR_J2_FICHES` ; DÉDUIT : la figure ne cote que le type droit). Les câbles longent le moteur à moins de 48 mm de
  l'axe et sortent par la face −y du moyeu. Celle-ci n'est plus percée d'un carré de 63 mm (qui, en tournant de 45°, coupait les coins du moteur, à 37,7 de l'axe) mais
  d'un rond de r 49,5 sur l'axe (`LR_B1_MOTEUR`). Ils descendent ensuite dans l'oreille creuse −y, côté −x (un bossage occupe le côté +x), se rangent sous le toit, chacun
  dans son couloir, et rejoignent le faisceau. Fiches × bras 1 de 702 à 0 ; câbles × tourelle de 143 à 0 ; câbles × bras 1 de 36 à 0. Vérifié aussi dans les deux postures
  du faisceau. Mesure : `captures/2026-12-12_faisceau/r6_j2d`. Reste en J2 : la bride d'adaptation (moyeu d'entrée du CSF-20 × centrage du moteur, 435 mm²).
- **2026-12-12, brides d'adaptation des axes 1 et 2** : le moyeu d'entrée des CSF-20 dépasse de 6,5 mm du dos du réducteur. Il venait au ras de la face des moteurs □60,
  dont le centrage (φ 50 × 3) et le joint d'arbre (3,5 mm) le recouvraient (moyeu × centrage 435 mm², × joint 252, à chaque axe). Chaque moteur recule donc de 4 mm
  (`LR_RECUL`), et une bride d'adaptation d'aluminium φ 93 × 10,5 comble le jour : lamage φ 50 de 3,3, alésage φ 30, quatre vis M5 × 12. La fonction commune
  `brideMoteur60` reprend le dessin de la bride de l'axe 1 du SR-3iA (fiches `lr_bride_moteur`, `lr_vis_bride_moteur`). Axe 1 : le moteur descend (il restait 5,3 mm sous son
  capot, il en reste 1,3), et la bride a un méplat à y = 30,5 contre le bac des piles. Axe 2 : le moteur ne peut pas reculer (capot à 0,6 mm de la paroi de l'oreille), donc
  le réducteur avance de 4 mm vers le bras ; un point du faisceau suit. Moyeu × moteur : 0 aux deux axes. Mesure : `captures/2026-12-12_faisceau/r6_br2`. Pas modélisé :
  ce qui tient le moteur et la couronne de l'axe 2 à la tourelle à travers le moyeu du bras (FANUC ne publie pas l'arrangement des paliers de l'axe 2) ; fait le 2026-12-21.
- **2026-12-21, structure intérieure des axes 1 à 4** : les coques n'avaient que leur peau. Chaque couronne et chaque moteur est maintenant vissé à une paroi coulée avec son carter, et chaque
  sortie à un moyeu du segment qu'elle mène (formes DÉDUITES des faces d'appui et des cercles de vis des catalogues ; détail et sources : `INTERIEURS.md`, « Structure intérieure du 6 axes »).
  - Axe 2 : un fourreau de la tourelle (r 43,5 à 47) passe autour du moteur, dans le rond du moyeu du bras 1, et porte la bride d'adaptation, donc la couronne.
  - Axe 3 : le CSF-14 est dans l'articulation, couronne vissée dans la joue −y du bras 1, flexspline sur le moyeu du carter J3, un roulement à rouleaux croisés entre les deux. Le moteur est un
    □60 (cadre de la fig. 3.1 (a) de [FANUC-LR], à l'échelle), et la courroie est toute dans la joue.
  - Axe 4 : les 14 mm manquants venaient du choix du moteur. Le cadre de la figure fait 60 × 75, soit un β0.4iS sans frein, et non un β0.3iS avec frein (109 de long). Moteur et CSF-11 sont de
    part et d'autre d'une cloison. Un étage d'engrenages 22 / 48 (DÉDUIT) rejoint l'axe 4 de l'atelier, 35 mm plus bas, par un arbre creux où passe le faisceau.
  - Faisceau : les quatre brins sont toronnés à place fixe et ne se traversent plus ; un manchon à chaque articulation.
- **2026-12-21, artefact `seg2/courroie#2`** : les dents de courroie sont des instances (`InstancedMesh`) que l'extracteur lisait comme une seule dent à l'origine. Il les déplie.
- **2026-12-21, peau** : dans les languettes minces de la tourelle et du bras 1, la peau intérieure traversait la peau extérieure et se voyait en éclats noirs. `_sous_peau` retire ces faces, et
  les voiles suivent l'intersection de leurs deux sections.

### Mesures avant et après le 2026-12-21

Recouvrements entre organes et segments (aire cumulée ; même outil, extracteur corrigé pour « après ») :

| Posture | Avant | Après | dont câbles et tuyaux, avant → après |
|---|---|---|---|
| 0, 0, 0, 0, 0, 0 | 73 couples, 6 997 mm² | 32 couples, 833 mm² | 3 491 → 385 |
| 0, 60, −70, 90, 0, 0 | 72 couples, 7 256 mm² | 35 couples, 870 mm² | 3 439 → 365 |
| 0, −50, 30, −120, 90, 0 | 65 couples, 7 527 mm² | 30 couples, 1 122 mm² | 3 316 → 332 |

À l'intérieur d'un même segment ou organe (posture zéro) : 35 435 → 12 949 mm².

Ce qui reste, classé :

1. **Joint torique du couvercle J3** (1 777 et 1 578 mm²) : posé dans le plan de joint sans gorge ; il faudrait la creuser dans le chant du carter.
2. **Nez du poignet** (799 mm²) : vis et goupilles de la CAO enterrées, leurs trous ne sont pas modélisés.
3. **Prises de l'avant-bras** (698 mm²) : corps des orifices dans la paroi, sans trou percé.
4. **Vis des CSF-20** (766 et 694 mm² par réducteur) : filets en prise, propres au modèle de l'organe.
5. Couronne du CSF-11, bride et centrage du moteur J4 × cloison (346 mm²) : faces en contact à x 36,0 et 46,3, comptées comme pénétration ; le jeu réel de la bride à la paroi est de 1,7 mm.
6. En posture 0, −50, 30, −120, 90, 0 seulement, et inchangés : chape de l'avant-bras × poignet à q5 = 90° (377 mm², formes de la CAO) ; butée de l'axe 3 × joue +y du bras 1 à q3 = 30°
   (102 mm² ; sa contre-butée n'est pas modélisée).
7. Raccords de câbles aux articulations (moins de 130 mm² chacun) : départs voulus.
8. **Hors mesure** : la fig. 3.1 (a) montre les moteurs J5 et J6 l'un derrière l'autre, en travers de l'avant-bras ; l'atelier les a côte à côte. À reprendre avec le schéma du poignet.

# Audit d'assemblage du SR-3iA (2026-12-11)

Premier audit « en profondeur » d'un robot : le SCARA FANUC SR-3iA, robot étalon. Il ne juge pas chaque pièce pour elle-même
(les fiches de composants le font déjà), il regarde **comment les pièces sont montées entre elles** : ce qui tient à quoi, ce qui
se traverse, ce qui tourne et à quel rapport.

## Méthode

Mesuré sur le site (organes en pleine qualité), dans l'inspecteur, vue non éclatée, posture de référence :

```
py -3.12 outils/audit/extraire_assemblage.py scara captures/2026-12-11_audit_sr3ia/donnees site      # 18 s : chaque pièce, sa géométrie, son mouvement par axe
outils/.venv/Scripts/python.exe outils/audit/assemblage.py captures/2026-12-11_audit_sr3ia/donnees    # 25 s : contacts, pénétrations, jeux
outils/.venv/Scripts/python.exe outils/audit/rapport_assemblage.py captures/2026-12-11_audit_sr3ia/donnees
```

- 280 pièces, 1,61 million de triangles, 6,6 millions de points de mesure posés sur les faces ; un rayon part de chaque point le
  long de la normale.
- **Contact** : deux faces à moins de 0,06 mm. **Pénétration** : la matière d'une pièce est dans une autre (profondeur « 5,00 » :
  noyée). **Mouvement** : chaque articulation avancée seule de 1° ou de 1 mm, rotation de chaque pièce par rapport au segment
  qui la porte.
- Relevé complet : `captures/2026-12-11_audit_sr3ia/mesures.txt` ; coupes : `scara_coupe_robot.png`, `scara_coupe_axe1.png`,
  `scara_coupe_axe2.png`, `scara_coupe_axes34.png` (même dossier).

Les trois outils marchent pour les cinq robots (`scara`, `r6`, `r3`, `r2`, `delta`).

## Ce qu'on attend d'un axe « fini »

1. **Chaîne complète** : moteur (frein, codeur), liaison à l'arbre, réducteur, roulement de sortie, joints, visserie des deux
   côtés, câbles jusqu'au connecteur.
2. **Chaque pièce est tenue** : portée, épaulement, vis dans un bossage. Rien ne flotte.
3. **Ce qui se touche se touche vraiment, et rien ne se traverse**, sur toute la course.
4. **Chaque pièce mobile tourne au bon rapport**, dans le bon sens.

## Résultat, axe par axe

| Axe | 1. Chaîne complète | 2. Tenu | 3. Ne se traverse pas | 4. Mouvement |
|---|---|---|---|---|
| **J1** | oui : β0.4iS (37 pièces), bride d'adaptation, CSF-20 (24 pièces, roulement à rouleaux croisés compris) | **non** | presque | oui |
| **J2** | oui : β0.2iS (38 pièces), CSF-20 | **à moitié** | **non** | oui |
| **J3** | **non** : moteur en deux blocs pleins | **non** | **non** | en partie |
| **J4** | **non** : moteur en deux blocs pleins | **non** | **non** | oui |

### Axe 1

- **La pile moteur + réducteur ne tient à rien.** Le moteur est vissé à sa bride d'adaptation (1 495 mm² d'appui), qui porte la
  couronne du réducteur : cet ensemble est correct. Mais la bride d'adaptation ne touche pas le fût du socle, et **la bride de
  sortie du réducteur s'arrête à z 379,8 alors que le bras 1 commence à z 392** : 12 mm de vide. Rien ne relie le réducteur au
  bras qu'il est censé entraîner.
- Le bras 1 est posé à plat sur le fût (5 495 mm² de contact face contre face) : dans la réalité, il ne porte que sur le
  roulement de sortie du réducteur.
- Le moyeu du générateur d'onde recouvre le centrage et le joint d'arbre du moteur (435 mm², jusqu'à 3,5 mm) : le moteur est
  trop engagé dans le réducteur, ou l'alésage du moyeu n'est pas à la cote du centrage.
- Les deux fiches du moteur (puissance, codeur) entrent dans la paroi du fût (242 et 156 mm²).
- Mouvement juste : rotor et générateur d'onde à −30, sortie à +1, billes et cages des roulements à la moitié.

### Axe 2

- Côté sortie, c'est bon : la bride de sortie du réducteur porte sur le carter J2 du bras 1 (1 100 mm²), et son joint
  torique y est comprimé de 0,2 mm.
- Côté corps, non : **le fond du bras 2 est un bloc plein** (1 325 cm³, 20 mm d'épaisseur moyenne, quand le fût, le bras 1 et
  le capot sont des coques de 3 mm). Le moteur J2 y est noyé en entier (20 349 mm²), et la couronne du réducteur n'a aucun
  siège. L'inspecteur dessine une paroi dans la coupe, ce qui masque le défaut à l'œil, mais il n'y a ni logement, ni bossage,
  ni portée.
- Même recouvrement moyeu / centrage du moteur qu'à l'axe 1 (945 mm²).

### Axes 3 et 4 (bras 2)

- **Les moteurs J3 et J4 sont deux blocs pleins** (`moteur_corps`, `moteur_bride`) : ni rotor, ni codeur, ni connecteurs, alors
  que ceux de J1 et J2 ont 37 pièces. Le moteur J4 ne tient qu'à sa propre bride.
- **La plaque du moteur J3 flotte** : elle ne touche que ses propres vis et le frein (1 mm² de contact avec le bras 2). Ses vis
  plongent dans le bloc plein du bras, sans bossage, et la courroie passe à travers ses vis fixes (112 mm²).
- Les roulements des deux écrous sont noyés dans le bloc du bras 2 (12 133 mm²) et dans le capot (711 mm²), sans portée ni
  bride vissée. La tige traverse le bras 2 sans alésage (4 494 mm²).
- Les billes des deux écrous entrent de 1,2 mm dans la tige : ses gorges ne sont pas au droit des billes (à vérifier sur le
  modèle de la tige, qui vient de la CAO du robot et non de la fiche de la vis).
- L'arbre prolongé et l'entretoise du frein J3 ne tournent pas, alors que le disque du frein tourne avec le moteur.
- Mouvement juste pour le reste : écrou de vis à 18° par mm (pas de 20), poulies de moteur à 2,5, les deux écrous ensemble
  pour J4. Le défilement des courroies et la déformation des flexsplines ne se mesurent pas par cette méthode.

### Câbles et petites pièces

- Les câbles se traversent entre eux (jusqu'à 2,8 mm) et traversent la plaque du moteur J3, le connecteur du codeur J2 et le
  capot du bras 2.
- Vis du panneau du bras 2 à 0,5 mm de leur appui ; couvercle du boîtier à piles à 0,2 mm du boîtier.
- Presque toutes les vis sont dans de la matière pleine : les trous taraudés ne sont pas modélisés (socle, plaque arrière,
  capots, réducteurs).

## Ce qui est déjà bon

- 260 pièces sur 280 forment un seul ensemble qui se tient ; les organes pris un par un sont cohérents (roulements, joints,
  codeur, frein).
- Les rapports de l'inspecteur sont les vrais, et les pièces couplées (rotor et générateur d'onde, moteur et disque de frein,
  poulies et écrous) tournent ensemble.
- Le boîtier à piles est bien assis dans la plaque arrière (1 404 mm² d'appui).

## Manque par rapport au robot réel ([FANUC-SR], `docs/NOMENCLATURES.md` § 3.2)

Connecteur d'outil du bras 2, connecteurs circulaires et borne de terre du dos du socle, tubes d'air vers RO1 à RO4 : déjà
connus, toujours absents.

## Chantiers, du plus visible au moins visible

1. **Axe 1, relier la chaîne** : moyeu du bras 1 sur la bride de sortie du réducteur, siège de la bride d'adaptation dans le
   fût, jeu entre le bras 1 et le fût. C'est l'axe étalon : le plus simple, et il fixe la méthode.
2. **Bras 2, creuser le fond** en coque de fonderie, comme le socle et le bras 1, avec les sièges du réducteur J2, des deux
   écrous et de la plaque du moteur J3.
3. **Moteurs J3 et J4** : de vrais βiS (fiche existante), le J4 sur son support.
4. **Engagement moteur / réducteur** de J1 et J2 : cote d'appui à reprendre.
5. **Câbles** : tracés sans traversée, fiches du moteur J1 hors de la paroi.
6. **Trous taraudés** sous les vis : à traiter une fois pour toutes dans la chaîne, pour tous les robots.

## État après corrections (2026-12-11, soir)

Mesures refaites dans `captures/2026-12-11_audit_sr3ia/axe1/` et `bras2/` (`mesures.txt`), coupes regardées.

**Chantier 1, axe 1 : fait.** Un moyeu sous le bras 1 descend à la bride de sortie du réducteur et s'y visse (8 × M6 sur φ 32,
contact 940 mm²) ; la bride d'adaptation porte sur une collerette du fût (contact 3 507 mm², 6 × M4) ; le moteur est reculé de
5 mm hors du réducteur ; ses fiches sont tournées dans l'angle du fût ; les câbles ne traversent plus la paroi.

**Chantier 2, bras 2 : fait pour le corps.** Le corps plein de la CAO devient une cuve de fonderie de 3,2 mm (groupe `bras2`,
site seul) : le fond du moyeu porte la bride du moteur J2 (contact 1 051 mm², deux vis M4) et son dessous se centre sur la
couronne du réducteur ; le moteur J2 est reculé de 7,5 mm ; le nez conique de la CAO, plus étroit que le roulement de l'écrou de
vis, est refait en logement alésé (contact 7 118 mm²) ; six bossages sous les vis de la plaque du moteur J3, deux colonnettes
sous le moteur J4, un palier sur deux colonnes sous l'écrou de cannelure.

**Chantier 3, moteurs J3 et J4 : fait.** La fiche de la vis ne dessine plus ses deux cylindres pleins ; la scène pose deux
vrais β0.2/5000iS (rotor, stator, codeur). Le J3 est vissé sur une lanterne de 14 mm au-dessus de son frein (son arbre traverse
le moyeu du frein, une rallonge va jusqu'à la poulie) ; le J4 sur deux colonnettes du bras 2, ses trous de bride dans l'axe du
bras, entre les brins de sa courroie. Les poulies motrices sont alésées à φ 8, la cote de l'arbre.

**Axe 2 : le moteur et le réducteur tournent avec le bras 2.** Ils étaient attachés au bras 1 dans la scène alors que le moteur
est vissé au fond du moyeu du bras 2 : en tournant q2, le bras 2 aurait tourné autour de son propre moteur. Le groupe est
maintenant porté par le bras 2 ; la bride de sortie du réducteur reste sur le couvercle J2 du bras 1 (option `inv` de `axe`).

**Chantier 5, câbles du bras 2 : fait.** Les six câbles des moteurs J2, J3 et J4 partent du bout de leurs fiches, passent sous
le toit du capot (hauteurs mesurées sur la CAO) et finissent en couronne sous le presse-étoupe. Plus aucune traversée entre
câbles, ni avec le capot, les moteurs ou la plaque (mesure `q0b/`, posture zéro).

**Nez du capot rehaussé (décision de Mathis, 2026-12-11).** Les hauteurs du capot sont multipliées par 1,8 près de la tige et
plafonnées à z 160 (`CAPOT_NEZ`) : dessus presque plat, sous le dôme des moteurs. L'écrou de cannelure et son roulement y
tiennent avec 5,6 mm de marge. Site seul ; le Plan 3R garde la forme de la CAO.

**Douilles d'arbre (J1, J2) : fait.** Une douille de réduction relie l'arbre de chaque moteur (φ 9, φ 8) à l'alésage φ 12 du
moyeu d'entrée du réducteur et tourne avec le rotor : les générateurs d'onde ne flottent plus.

**Chantier 6, trous sous les vis : fait pour les pièces de fonderie du SR-3iA.** `_percer_trous` perce les six trous M4 de la
portée du fût, les huit passages M6 du moyeu du bras 1, deux trous borgnes M4 dans le siège du moteur J2 et dans les colonnettes
du J4 ; les oreilles de la lanterne du frein sont des bagues. Les trous sont au diamètre nominal de la vis (filet non dessiné).

**Vis des β0.2iS corrigées.** D'après la figure FANUC, les deux trous de fixation traversent tout le moteur et les têtes logent
dans les poches du flasque arrière : les vis courtes posées sur la bride sont remplacées par des M4 × 45 passées par l'arrière
(longueur déduite). Plus aucune vis dans la matière d'un moteur.
**Repris le 2026-12-21** d'après l'édition 08 du manuel (B-65302EN/08, § 1.3.3.1, p. 50) : les deux coins de fixation du β0.2iS sont dégagés en équerre
sur toute la longueur du corps, à 5 mm de la face d'appui. Ce sont donc deux vis M4 × 10 (longueur déduite), têtes sur la bride, dans ces dégagements.

**Plaque du moteur J3 : fait.** La figure 3 (b) de FANUC est une vue de dessus sans repère. Lue telle quelle, la vis B tombait
dans un brin de la courroie de l'axe 3 ; aucune rotation de la plaque ne la dégage sans que la plaque bute dans la paroi en
dépouille du bras. Lue en miroir (y compté vers l'autre flanc), les six vis dégagent la courroie de 1,8 mm au moins et la plaque
reste à 5 mm des parois : c'est le sens retenu (déduit, noté dans le générateur). Les six bossages montent sous la plaque et sont
taraudés M5 : les vis y sont en prise.

**Bride d'adaptation du moteur J1 : percée** (quatre taraudages M5, six passages φ 4,5).

**Courroies de la vis à billes : elles défilent.** La maille Gates (dents comprises) est déformée le long de son parcours
(`courroieDefile`) : chaque sommet garde son écart à la ligne primitive et avance avec la poulie, d'un nombre de dents et non du
rayon primitif arrondi du catalogue. Plus de dents qui se croisent, à toute posture.

**Gaine extérieure : souple.** La CAO la donnait figée, coupée en deux au sommet, sur l'axe 1 : un pli à chaque rotation, un croisement près des butées. Refaite le 2026-12-21 (`gaineSR`, voir `INTERIEURS.md`) :
gaine lisse de longueur constante, spirale et presse-étoupe à chaque bout ; rayon de courbure d'au moins trois rayons de gaine jusqu'aux butées.

**Balayage des courses (2026-12-11).** Postures aux butées (q1 ±142°, q2 ±145°, d3 0 et 250 mm, q4 137°) et quelconques,
comparées à la posture zéro par `outils/audit/comparer_mesures.py` (`captures/2026-12-11_audit_sr3ia/courses*/`) : aucune
collision nouvelle. Positions intermédiaires et combinaisons d'axes non balayées systématiquement.

**Trous de vis des pièces de fonderie (SR-3iA et Plan 3R).** `outils/audit/trous_de_vis.py` relève, dans une extraction, chaque
vis qui traverse de la matière pleine (axe, point sous la tête, rayon de la tige et de la tête, longueur) et l'écrit dans
`outils/modeles/trous_vis.json`, dans le repère de la pièce. `percer_trous_vis` (`faire_atelier_glb.py`, site) perce d'après ce
relevé : traversée, trou borgne à fond plat sous la pointe, lamage quand la tête est noyée. 23 trous pour le SR-3iA (coffret,
plaque arrière, bras 1, capot J1, goupille de calage, vis du boîtier à piles), 16 pour le 3R. Après perçage, plus aucune vis
de ces pièces ne mord dans la matière.

**Tige de la vis à billes : celle de THK.** La tige de la CAO fait φ 21,6 et ses gorges ne tombent pas en face des billes : les
deux écrous (alésés φ 20,4) et leurs billes la traversaient (443, 354, 176 et 169 mm²). Sur le site, elle est remplacée par la
tige de la fiche BNS 2020 (φ 20 creuse φ 14, gorge au pas de 20, trois cannelures), allongée à la longueur du SR-3iA de
l'atelier (454 mm rainurés), même phase que les écrous ; bout lisse et colliers de butée refaits autour (`tige_thk_sr3ia`). La
bague du dessus du capot, pleine dans la CAO, est alésée à φ 21. Mesuré dans trois postures (d3 de 0 à 200 mm, q4 jusqu'à
120°) : plus rien entre la tige, les écrous, leurs billes et la bague. La tige est embarquée seule et en finesse courante
(28 000 triangles) : avec les pistes rapportées de la fiche et la finesse du site, le premier chargement dépassait son plafond
de 50 Mo. Le fichier autonome garde la tige de la CAO (il n'embarque pas la vis THK).

**Outil d'audit.** Une face n'est « dedans » que si deux rayons (un le long de sa normale, un oblique) le disent : la petite
face sous un trou de bride n'est plus comptée. Les serrages (moins de 0,3 mm) et les morceaux d'une même pièce sont rangés à
part, sous « recouvrements voulus ».

**Reste ouvert**

- Vis encore sans trou : semelle (embase et rehausse), bloc de vannes, visserie interne du réducteur (bague des rouleaux
  croisés, bride de sortie), et les autres robots (2R : vis des moteurs ; Delta ; 6 axes), mesurés dans
  `captures/2026-12-11_audit_autres/`.
- Joint torique du capot de l'axe 1 : noyé dans le capot (1 010 mm²), dont la gorge n'est pas creusée ; il ne se voit qu'en vue éclatée.
- Bras 2 replié derrière le socle (q1 et q2 aux butées, de même signe) : il traverse la gaine, le coffret et la rehausse, comme la CAO d'origine. L'atelier ne limite pas cette
  combinaison ; aucun programme exemple ne la demande.

## Reprise du 2026-12-21 : SR-3iA et Plan 3R

Mêmes outils, posture de référence, site. Aire de recouvrement entre deux pièces, en mm² :

| Robot | Recouvrement | Avant | Après |
|---|---|---|---|
| SR-3iA | coffret dans le fût | 8 523 | 0 |
| SR-3iA | capot de l'axe 1 dans le bras 1 | 3 515 | 0 |
| SR-3iA | coffret dans l'embase | 1 326 | 0 |
| SR-3iA | capot du bras 2 et prises | 789 (jusqu'à 5 mm) | 265 (0,5 mm au plus : embases posées sur un dessus bombé) |
| SR-3iA | plaque arrière et raccords d'air | 291 | 0 |
| 3R | actionneur FHA-8C (huit pièces) dans le bras 2 | 17 427 | 0 |
| 3R | bras 2 et joint du capot | 17 532 | 0 |

Au 3R, 133 pièces sur 137 se tiennent d'un seul tenant (108 sur 119 avant, l'actionneur de l'axe 1 isolé). Les deux câbles de l'axe 3 dans le bras 2, le capuchon du codeur et les vis du panneau restent à
moins de 0,2 mm de leur appui sans le toucher. Recouvrements restants du 3R : têtes de vis enfoncées dans la fonte, spirale de la gaine moulée avec l'écrou du presse-étoupe (voulu).

Butées croisées du SR-3iA (q1 142° et q2 −145° ; q1 142°, q2 60° et tige en bas ; q1 −60° et q2 145°) : aucune collision nouvelle. Au 3R, à θ1 = ±170°, le bras 1 passe dans le presse-étoupe du toit du coffret
(507 mm²) : le raccord de la CAO y était déjà (z 159, sous un bras à z 132), la course de l'atelier n'est pas celle du SR-3iA (±142°).

## Limites de la mesure

- Une seule posture : les collisions sur la course restent à balayer.
- Les mailles de segments à plusieurs matières sont jugées ensemble ; 24 pièces ouvertes (aimants, bobinages, décalques) ne
  sont pas testées en pénétration.
- Un contact n'est vu que face contre face, le long de la normale : une vis dans son filet n'est pas un contact, c'est une
  pénétration (pas de trou) ou rien.

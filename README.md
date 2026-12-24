![Illustration : un bras 6 axes jaune et un robot SCARA blanc sur un établi de laboratoire, devant un écran qui montre un bras en fil de fer et ses axes](docs/images/00_banniere.jpg)
<sub>Illustration générée par IA (Gemini). Toutes les autres images de cette page sont des captures de l'atelier.</sub>

# Atelier cinématique

**Un atelier interactif pour comprendre et programmer les robots industriels, en 3D, dans le navigateur.**

Cinq robots, du bras plan à deux axes au robot Delta, posés dans une vraie cellule d'usine. On règle les moteurs et on voit
l'outil bouger, ou on donne la pose de l'outil et le robot calcule ses angles. On programme des trajectoires point par point
sur quinze postes industriels, puis on ouvre le robot pour voir ses moteurs, ses réducteurs et la physique qui les fait
tourner.

**[▶ Ouvrir la démo](https://mathis-beranger.github.io/atelier-cinematique/)** · ou
[télécharger `atelier_autonome.html`](https://github.com/Mathis-Beranger/atelier-cinematique/releases/latest/download/atelier_autonome.html)
et l'ouvrir en double-clic : un seul fichier, sans installation ni connexion.

**Cinq pages animées, une notion chacune**, à ouvrir dans le navigateur :
[moteur asynchrone](https://mathis-beranger.github.io/atelier-cinematique/wiki/moteur-asynchrone.html) ·
[correcteur PID](https://mathis-beranger.github.io/atelier-cinematique/wiki/correcteur-pid.html), avec son
[robot suiveur de ligne](https://mathis-beranger.github.io/atelier-cinematique/wiki/correcteur-pid.html#ligne) ·
[OS temps réel](https://mathis-beranger.github.io/atelier-cinematique/wiki/os-temps-reel.html) ·
[bus CAN](https://mathis-beranger.github.io/atelier-cinematique/wiki/systemes-communication.html) ·
[ROS 2](https://mathis-beranger.github.io/atelier-cinematique/wiki/ros2.html)

![Écran Programme : le robot 6 axes au poste de palettisation, la mission à gauche, les lignes du programme à droite](docs/images/01_atelier_6axes.jpg)

## Ce qu'on peut y faire

Cinq écrans, un par question : **Piloter** (tourner un moteur ou placer l'outil), **Leçons** (comprendre pas à pas), **Courbes**
(MoveJ contre MoveL), **Programme** (le robot au travail) et **Intérieur** (moteurs et réducteurs).

| | |
|---|---|
| ![Écran Piloter : les moteurs à gauche, la pose de l'outil à droite, les cotes sur le robot](docs/images/08_piloter.jpg) | ![Écran Courbes : MoveJ et MoveL entre les mêmes points A et B, écart à la droite, durées et longueurs](docs/images/09_courbes.jpg) |

**Comprendre la cinématique.** Pour chaque robot (plan 2R, plan 3R redondant, SCARA 4 axes, 6 axes à poignet rotulé, Delta
parallèle à 3 bras), l'atelier montre en direct le **modèle géométrique direct** (angles → pose de l'outil) et le **modèle
géométrique inverse** (pose → angles, avec toutes ses solutions : coude haut ou bas, épaule, poignet retourné). Les 43 leçons
suivent le même rythme : prédire, essayer, retenir. Elles vont du premier angle à la jacobienne, à la dynamique et aux
singularités d'un robot parallèle. Les calculs à la main ont des valeurs tirées au hasard, un exemple résolu et un indice en deux
temps ; l'atelier les vérifie, reconnaît les erreurs classiques et les explique. Les questions ratées reviennent à la fin du
parcours. Chaque leçon, poste ou labo a son adresse : un enseignant peut en envoyer le lien. L'élève rend un compte rendu à
imprimer ou à enregistrer en PDF (leçons, calculs, postes, programmes) ; rien ne quitte son navigateur.

![Écran Leçons : la liste des leçons à gauche, la question à droite, le bras plan 2R au centre](docs/images/10_lecons.jpg)

**Piloter comme à l'usine.** Télécommande en repère articulaire, base, outil ou utilisateur, au clavier ou à la manette. On
peut aussi piloter en vitesse : q̇ = J⁺·Ẋ, avec les moindres carrés amortis près des singularités et le mouvement interne
du bras redondant. Les trajectoires MoveJ et MoveL suivent un profil trapèze ou triangle, avec tous les axes synchronisés.

**Programmer quinze postes réels.** Palettisation, chargement d'un tour CN, soudure d'angle, mise en boîte de chocolats, tri
qualité par caméra, report de composants CMS, dépose de colle, peinture, vissage, chargement d'une centrifugeuse… On apprend
les points, on enchaîne les actions de l'outil, et on mesure le temps de cycle.

| | |
|---|---|
| ![Robot 6 axes au chargement d'un tour à commande numérique](docs/images/02_chargement_tour.jpg) | ![Robot Delta sur une ligne de mise en boîte de chocolats](docs/images/03_delta_chocolats.jpg) |

**Voir à l'intérieur.** Le mode Écorché coupe les carters des cinq robots le long de leur axe, du côté de la caméra : on voit la paroi de chaque carter et, dedans, le servomoteur et le réducteur de chaque axe (sous le capot du Delta, les trois blocs moteur + réducteur de l'ABB IRB 360 ; dans ses bras, le tube de carbone collé sur ses embouts). Ils tournent avec le robot : rotors, réducteurs, courroies, renvoi conique (rapports affichés ralentis pour rester lisibles), et les deux étages d'engrenages droits des blocs du Delta, à leurs rapports vrais pour que les dentures restent en prise.
L'écran Intérieur démonte chacun des cinq robots pièce par pièce : vue éclatée, pelure, coupes, et une fiche pour chaque
pièce (plus de 800 pour le LR Mate). Les carters sont montés comme sur les robots réels, d'après les manuels FANUC et ABB :
coques de fonderie creuses, couvercles vissés qui sortent après leurs vis, joints, bouchons, butées mécaniques, repères de
calage, vis de fixation du robot.

| | |
|---|---|
| ![Mode écorché : les carters coupés, les moteurs, courroies et réducteurs visibles dans la coupe](docs/images/04_ecorche.jpg) | ![Inspecteur : le robot ouvert, ses ensembles repérés](docs/images/05_inspecteur.jpg) |

**Comprendre la physique des organes et du robot entier.** Dix-neuf labos interactifs, chacun avec son modèle 3D, son schéma, ses
courbes en direct et ses essais tout prêts. Organes : servomoteur synchrone, réducteur harmonique, réducteur cycloïdal RV, frein
à manque de courant, codeur optique, vis à billes cannelée, variateur à MLI, asservissement en cascade, préhension par le vide,
courroie crantée, roulement à rouleaux croisés, capteur de couple et détection de collision, pince, renvoi conique du poignet.
Robot entier : répétabilité contre exactitude (ISO 9283), dynamique du bras 2R, ellipses de vitesse et de force, frottement et
défaut d'inversion, dérive de la pseudo-inverse sur le bras redondant. Les valeurs viennent de catalogues et d'articles relevés
dans [`docs/PHYSIQUE.md`](docs/PHYSIQUE.md) ; ce qui n'est pas sourcé est annoncé comme ordre de grandeur dans le labo.

| | |
|---|---|
| ![Servomoteur FANUC de l'axe 1 en coupe : stator bobiné, rotor, frein, codeur et ses trois câbles](docs/images/06_servomoteur.jpg) | ![Labo du réducteur harmonique : modèle 3D en coupe, onde de déformation, hystérésis et erreur cinématique](docs/images/07_labo_harmonic_drive.jpg) |

## Réalisation

- **Un fichier autonome de 30 Mo.** Le code (23 500 lignes de JavaScript, 1 400 de CSS, sans framework), three.js, les polices,
  les modèles des robots et l'usine photographiée sont embarqués. Le fichier fonctionne hors ligne, sur un poste de salle de
  classe.
- **Des sources lisibles, un fichier construit.** Le code vit dans `src/`, découpé par sujet. Un script Python,
  sans dépendance, l'assemble à l'octet près ([architecture](docs/ARCHITECTURE.md)).
- **Une cinématique vérifiée.** Sur 500 postures aléatoires par robot, le point piloté calculé par le MGD et l'outil du modèle
  3D coïncident à 10⁻¹³ mm près. Pour le Delta, chaque contrainte mécanique est contrôlée (tiges, rotules, plateforme). Les
  362 tests intégrés incluent l'exécution des 15 programmes d'atelier et le contrôle des animations. Ils tournent à chaque envoi (GitHub Actions), avec les tests Python de la chaîne 3D.
- **Des modèles réels, aux cotes des leçons.** Les FANUC LR Mate 200iD et SR-3iA viennent de modèles CAO libres. Une chaîne
  Python (numpy, trimesh, Embree) les étire pour tomber exactement sur les longueurs des leçons. La déformation est affine par
  morceaux, ce qui garde les moyeux ronds, et les normales sont recalculées. La chaîne précalcule aussi l'occlusion ambiante
  par lancer de rayons et peint les marquages. Blender (Cycles, en ligne de commande) déplie chaque modèle et y cuit deux cartes :
  les arêtes arrondies comme de vrais chanfreins, et l'occlusion fine des creux. L'atelier en tire aussi l'usure des arêtes
  et la poussière des creux. Le réducteur harmonique est modélisé dans Blender, par script, aux cotes du catalogue Harmonic
  Drive (unité CSF-20-30-2UH) : denture au profil « S » et graisse du constructeur, flexspline animée en anneau
  inextensible, billes à la vitesse de cage. Les pièces des organes portent un état de surface tourné, rectifié ou brut de
  fonderie, calculé à l'affichage. Les organes de l'écorché sont remplacés peu à peu par ceux des catalogues, à leur vraie
  taille, aux places mesurées dans les carters (servomoteurs FANUC βiS, réducteurs Harmonic Drive CSF-20) ; le moteur de
  l'axe 3 du 6 axes est dans le bras, avec sa courroie, comme sur le vrai robot, et le faisceau est branché sur les
  connecteurs des moteurs (`docs/NOMENCLATURES.md`). Le site montre en plus la vis à billes THK BNS 2020 du SCARA avec ses
  courroies Gates GT3, les petits moteurs et réducteurs du poignet, et les actionneurs creux Harmonic Drive FHA-C du 3R ; le
  fichier autonome en garde des versions allégées.
- **Modéliser un composant d'après sa documentation.** Une fiche JSON (`outils/modeles/specs/`) cite pour chaque cote le
  document du fabricant, ou marque la valeur comme déduite avec sa justification. `outils/modeles/faire_composant.py` en tire
  le modèle Blender, le contrôle (cotes mesurées, pièces fermées, interférences, masse, budget de triangles), rend les aperçus
  Cycles et prépare les extraits d'intégration. `outils/modeles/fabriquer.py` enchaîne le tout, du générateur de la fiche à
  l'atelier vérifié, et ne refait que ce qui a changé : les 22 fiches se reconstruisent en une minute, et les composants de
  l'atelier redonnent les mêmes fichiers, octet pour octet. Exemple : roulement à rouleaux croisés THK RU66UU. Procédure :
  [`docs/MODELISER_UN_COMPOSANT.md`](docs/MODELISER_UN_COMPOSANT.md).
- **Des matières calculées comme elles sont fabriquées.** Sur un poste puissant, chaque pièce reçoit l'état de surface de son
  procédé : sillons de tournage à l'avance et au rayon de bec réels, rectification, peau de fonderie, peau d'orange, fil
  émaillé, tôles empilées, circuit imprimé. L'axe de chaque pièce est retrouvé sur sa forme, si bien que les stries d'une vis
  tournent autour de cette vis. De loin, les stries deviennent un reflet étiré (LEAN mapping, GGX anisotrope), vérifié contre
  Cycles ([matières photo](docs/MATIERES_PHOTO.md)). Les autres postes ne lisent et ne compilent rien de tout cela.
- **Un rendu soigné et sobre.** Éclairage par image d'un vrai entrepôt, matières PBR photographiées, traque des surfaces
  confondues par un détecteur automatique, 1 à 4 ms par image, 30 images/s au repos pour épargner le portable.
- **Un chargement court, sur toutes les machines.** Première image 1,4 s après le double-clic, sans que la page se fige :
  les programmes d'ombrage sont compilés en parallèle sous l'écran de chargement, les modèles dépliés dans un worker. En ligne, seuls
  les modèles du robot affiché sont téléchargés d'abord (2 à 5 Mo), les autres suivent en tâche de fond. La machine est classée avant la
  première image et un régulateur ajuste ensuite résolution et ombres sur neuf paliers, jusqu'à un rendu allégé qui reste
  utilisable sans carte graphique ([détails](docs/ARCHITECTURE.md#performances)).
- **Une interface pensée pour la classe.** Scène 3D en plein écran sous des panneaux en verre translucide, thème clair et sombre, mode projection pour le vidéoprojecteur, vue opérateur
  derrière la barrière, guide en quatre étapes dans le menu Plus, essais en un clic (singularité, butée, hors de portée,
  MoveJ contre MoveL), jauge de singularité en direct, comparatif chiffré MoveJ / MoveL (durée, longueur du chemin) et
  recherche au clavier (Ctrl + K) vers les robots, les 15 ateliers, les 19 labos, les notions et les commandes.

## Deux versions

- **En ligne** (GitHub Pages) : le site, avec les modèles en pleine qualité ; les organes internes ne sont chargés qu'à la
  première ouverture de l'écorché ou de l'inspecteur, et les images nettes du décor qu'après la première image.
- **Hors ligne** : `atelier_autonome.html`, un seul fichier (30 Mo, modèles allégés) qui s'ouvre en double-clic, sans
  serveur ni connexion. Il est refait à chaque envoi, en même temps que le site.

Les deux sont construites depuis les mêmes sources (`src/`) et vérifiées par les mêmes contrôles.

## Démarrer

```bash
python outils/construire.py          # src/ → atelier_autonome.html (Python 3.12, rien à installer)
# puis ouvrir atelier_autonome.html dans un navigateur

python outils/construire.py --site   # src/ → dist/ (page + modèles en pleine qualité)
python outils/serveur_local.py       # puis http://127.0.0.1:8000/index.html

pip install playwright && python -m playwright install chromium
python outils/verifier.py            # construit les deux versions, contrôle MGD, 362 tests et console : OK / ÉCHEC
```

Paramètres utiles : `?inspecter=r6` ouvre directement l'inspecteur, `?debug&test` lance les contrôles dans la console.

## Organisation

```
src/            sources de l'atelier : page.html (gabarit), app/, styles/, postes/, decor/, inspecteur/, vendor/
glb_atelier/    modèles des robots embarqués        glb_decor/   usine réelle embarquée
outils/         construire.py, verifier.py, carte.py ; captures/ ; modeles/ (chaîne 3D) ; telechargement/
docs/           architecture, chaîne des modèles 3D, intérieurs des robots, ressources, physique et sources
annexes/        wiki/ : cinq pages animées (moteur asynchrone, PID, OS temps réel, bus CAN, ROS 2), publiées avec le site ;
                galerie et bancs de rendu (demandent la bibliothèque locale de modèles, non publiée)
```

## Crédits

Modèles, textures, polices et bibliothèques tierces : voir [`CREDITS.md`](CREDITS.md). Code sous licence [MIT](LICENSE).
FANUC et les autres marques citées appartiennent à leurs propriétaires. Ce projet pédagogique n'est pas affilié à ces
entreprises.

Conçu et développé par **Mathis Beranger**.

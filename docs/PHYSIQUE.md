# Physique des robots : audit des labos, fiches de référence et sources

> Recherche documentaire du 2026-12-07. Tous les chemins partent de la racine du dépôt.
> Ce fichier ne modifie rien : il sert de matière première pour corriger les labos (`src/inspecteur/labo_*.js`, `phys.js`),
> les fiches (`fiches.js`, `extras.js`), les leçons (`src/app/07_lecons.js`) et la chaîne 3D (`outils/modeles/`).
> Il complète `INTERIEURS.md` et `RESSOURCES.md` (recherches déjà faites : non refaites ici).

**Comment lire.** Une valeur suivie d’une clé entre crochets, par exemple [HD], a été **relue dans le document lui-même**
(PDF téléchargé hors du dépôt ou page ouverte) ; la clé renvoie au § 8. La mention **[nv]** veut dire « non vérifié à la source
pendant cette recherche » : le fait vient de la littérature classique (ouvrage, norme payante, article) mais le texte n’a pas pu
être rouvert ; à recouper avant de l’afficher comme un chiffre. La mention **[déduit]** signale un calcul ou un raisonnement
fait ici à partir de valeurs vérifiées.

Verdicts des tableaux d’audit : **juste** · **acceptable** (approximatif, à préciser si on veut le niveau chercheur) ·
**faux** (ou trompeur : à corriger).

## Sommaire

1. Audit des neuf labos
2. Audit des fiches de l’inspecteur et des leçons
3. Fiches de référence par organe
4. Construction réelle des robots de l’atelier
5. Physique du robot entier (futurs labos et leçons)
6. Propositions classées
7. Glossaire français – anglais
8. Sources
9. Valeurs pour les nouveaux labos (tableaux prêts à copier)

> **Deuxième passe (2026-12-07, recherche des sources primaires manquantes).** Les documents ont été téléchargés hors du dépôt
> et relus page par page : les clés nouvelles ([YAS-M], [KEN-B], [GATES-L], [THK-C], [NAB-N], [ABB-PS], [MR] avec numéros
> d’équations, etc.) sont au § 8.1. Les passages corrigés à cette occasion sont signalés par « Correction (2026-12-07) » ou
> « relu ». Le § 9 rassemble, labo par labo, les valeurs prêtes à être copiées dans le code.

> **Troisième passe (2026-12-08, suite de la recherche des sources).** Sources que la deuxième passe n’avait pas pu ouvrir ou
> pas cherchées : thèse de Tuttle (MIT, lue par reconnaissance de caractères), frottement mesuré sur un robot ABB
> ([BITT] : vitesse de Stribeck), paramètres d’inertie publiés (PUMA 560 [ARMSTRONG], UR5e [UR-DH]), formules AP et RP par
> un rapport du NIST [NIST-4478], article d’origine de Yoshikawa [YOSHI84], reprises de Klein & Huang et de Liégeois, puis
> fabricants et normes : thèse de Clavel (lue en entier), mémo de Singer et Seering sur la mise en forme de consigne,
> freins Mayr et Miki Pulley, codeurs Heidenhain, Sanyo Denki et Nikon, servomoteurs Mitsubishi et Panasonic, éjecteurs
> Schmalz, pinces Schunk EGP et Zimmer, cobots KUKA iiwa et Franka, brevet KUKA sur l’équilibreur, IEC 61800-5-2 et
> ISO 13849-1 par des reprises ([TUV-61800], [IFA-2017]), ISO 10218 par le manuel de l’OSHA. Les clés nouvelles sont dans
> le troisième tableau du § 8.1 ; les passages touchés portent la mention « 2026-12-08 ». Le § 9 n’est ni renuméroté ni
> renommé : des lignes y sont complétées ou ajoutées. L’état de ce qui reste non vérifié est au § 8.3.

---

## 1. Audit des neuf labos

Les deux constats qui pèsent le plus :

- **Le LR Mate 200iD n’a pas de réducteur RV.** Son manuel prescrit la même graisse, « Harmonic grease 4BNo.2 », pour les
  réducteurs des **six** axes, par appoints de 2 à 3 ml [FANUC-MAN, tableau 7.3.2 (a)] : ce sont six réducteurs à onde de
  déformation. Le RV est juste pour les robots moyens et gros, pas pour ce robot de 25 kg (un RV-20E pèse 4,7 kg à lui seul [NAB]).
  L’écorché du 6 axes est déjà tout en harmoniques (`src/app/09_scene.js:301`, appelé par `axe`) : ce sont les textes
  (`labo_2_rv.js:107`, `docs/INTERIEURS.md:17`) qui sont à nuancer. Le RV était monté sur le Delta seulement ; depuis le 2026-12-11, le Delta porte le bloc à engrenages droits de l’IRB 360 (§ 4.3) et le RV n’est plus posé dans aucun robot (son labo reste).
- **Le labo du réducteur harmonique mélange deux références** : la géométrie d’un rapport 30 et les couples et raideurs d’un
  CSF-17 de rapport 50 ; et il confond le couple de crête momentané (70 N·m) avec le couple de cliquet (150 N·m).

### 1.1 Labo 1 : servomoteur synchrone à aimants (`src/inspecteur/phys.js`)

Modèle : machine synchrone à pôles lisses en régime permanent, repère d-q, fcem sinusoïdale, pertes Joule seules.
`PM = { p: 4, Z: 12, psi: 0.053, R: 1.9, L: 0.0055, Udc: 310, Imax: 12, nmax: 6000, eta: 0.8 }` (l. 63).

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| T = 3/2 · p · ψ · I · sin δ ; u_d = R·i_d − ω_e·L·i_q ; u_q = R·i_q + ω_e·L·i_d + ω_e·ψ (`phys.js:70-72`, `:302`) | Équations de Park d’une machine à aimants en surface (L_d = L_q), régime permanent : Pillay & Krishnan 1989, Krishnan 2010 [nv] | juste | Préciser « aimants en surface : L_d = L_q, pas de couple de réluctance ». Pour des aimants enterrés : T = 3/2 · p · (ψ·i_q + (L_d − L_q)·i_d·i_q). |
| Constante de couple 0,318 N·m/A crête, 1,27 N·m à 4 A, 3,8 N·m à 12 A, 3 000 tr/min nominal, 6 000 maxi (`:63`, `:66-67`) | Yaskawa SGM7J-04A (400 W) : 1,27 N·m nominal, 4,46 N·m maxi instantané (350 %), 3 000 / 6 000 tr/min [YAS] ; inertie du rotor 0,486 × 10⁻⁴ kg·m² (confirmée dans le manuel [YAS-M]). **Relu le 2026-12-07** : constante de couple 0,544 N·m/A eff. = **0,385 N·m/A crête** (et non 0,318), 2,5 A eff. nominal, 9,3 A eff. maxi, voir § 3.1 | acceptable (constante 17 % trop basse) | Citer cette référence dans la note : « ordres de grandeur d’un 400 W de type Yaskawa SGM7J-04A : 1,27 N·m, pointe 4,46 N·m ». Monter `Imax` à 14 A si on veut les 350 %. |
| Pertes Joule 3/2 · R · I² avec I crête (`:72`, `:306`) | 3 · R · I_eff² = 3/2 · R · I² | juste | — |
| Plafond de tension U_dc/√3 = 179 V par phase (`:72`, `:305`) | Limite linéaire d’une MLI vectorielle ou à injection d’harmonique 3 : U_dc/√3 ; en sinus pur U_dc/2 (Holmes & Lipo 2003 [nv]). Cohérent avec le labo 6 (`labo_6_variateur.js:94`). | juste | Dire dans le texte du labo 1 que ce plafond suppose l’harmonique 3 (renvoi au labo du variateur). |
| Bus continu de 310 V (`:63`) | 310 V = 220 V monophasé redressé. En Europe : 230 V → 325 V ; triphasé 400 V → 565 V ; Japon 200 V → 283 V. | acceptable | Écrire « bus d’environ 300 V (réseau 200 à 230 V redressé) ». |
| « F = B · i · ℓ … additionnées sur toutes les encoches, ces forces donnent le couple » (`:301`) | La formule donne le bon couple, mais dans un stator à encoches l’effort s’exerce presque entièrement sur les **dents** (le fer canalise le flux, le cuivre baigne dans un champ faible). Résultat classique des cours de machines [nv]. | acceptable | Ajouter : « En réalité la force s’applique surtout sur les dents de fer, pas sur le cuivre ; B·i·ℓ reste le bon calcul du couple (bilan d’énergie). » |
| « La somme des trois couples est constante » (`:303`) | Vrai pour des fcem et des courants sinusoïdaux. Réel : ondulation de 1 à 5 % (harmoniques 5 et 7 de fcem → rang 6 électrique) et couple de détente [nv]. | acceptable | Ajouter un essai « ondulation de couple » : couple de détente à ppcm(encoches, pôles) périodes par tour, soit **24** pour 12 encoches et 8 pôles, **60** pour 12 encoches et 10 pôles [déduit]. |
| 12 encoches, 8 aimants, une bobine par dent, phases U V W dans l’ordre (`:293`, `:295`) | Bobinage concentré sur dents à 0,5 encoche par pôle et par phase : pas électrique d’une dent 4 × 30° = 120°, donc U, V, W dans l’ordre [déduit]. Coefficient de bobinage 0,866 (12/8) contre 0,933 (12/10) [déduit] : beaucoup de servomoteurs récents sont en 12/10 ou 9/6 [nv]. | juste | Mention facultative : « 12 encoches / 10 pôles donne plus de couple par ampère et moins de couple de détente ». |
| « Les robots réels utilisent plutôt 50 à 160 » (`:308`) | Harmonic Drive CSF : 30, 50, 80, 100, 120, 160 [HD] ; RV-20E : 57 à 161 [NAB] | juste | — |
| Rendement fixe `eta: 0.8` pour le couple à l’articulation (`:63`, `:309`) | Rendement d’un harmonique : dépend de la vitesse, de la température et du couple (graphes [HD] p. 38) ; s’effondre sous le couple nominal | acceptable | Renvoyer au labo du réducteur ; écrire « ≈ 0,7 à 0,8 en charge ». |
| Absent | Le couple nominal est une limite **thermique** : c’est le couple efficace sur le cycle qui doit rester sous le nominal ; la pointe (300 à 350 %) n’est permise que quelques secondes [YAS, nv pour la durée]. | manque | Ajouter aux « lois » : T_eff = √(Σ T_i² · t_i / Σ t_i) ≤ T_nominal. |

### 1.2 Labo « Réducteur harmonique » (`src/inspecteur/labo_1_hd.js`)

Modèle : cinématique exacte (2 dents d’écart), raideur en trois pentes, hystérésis de type Dahl, erreur cinématique à 2 périodes
par tour d’entrée, rendement fixe plus frottement à vide.
`HD = { Zf: 60, Zc: 62, N: 30, K: [2.36, 3.2, 3.78], T1: 3.9, T2: 12, h: 1.0, Tn: 16, Tr: 34, Tm: 70, w0: 0.7, eta: 0.8, T0: 0.03 }` (l. 5).

Valeurs du catalogue pour la taille 17 [HD, tableaux 1, 4, 5, 36, 37, 40 à 44] :

| CSF-17 | Rapport 30 | Rapport 50 | Rapport 100 |
|---|---|---|---|
| Couple nominal à 2 000 tr/min (N·m) | 8,8 | 16 | 24 |
| Limite de crête répétée (N·m) | 16 | 34 | 54 |
| Limite de couple moyen (N·m) | 12 | 26 | 39 |
| Limite de crête momentanée (N·m) | 30 | 70 | 108 |
| Couple de cliquet (N·m) | 100 | 150 | 160 |
| Couple de flambage, tous rapports (N·m) | 330 | 330 | 330 |
| K1 · K2 · K3 (10⁴ N·m/rad) | 0,34 · 0,44 · 0,67 | 0,81 · 1,1 · 1,3 | 1,0 · 1,4 · 1,6 |
| K1 · K2 · K3 (N·m par minute d’angle) [déduit] | 0,99 · 1,28 · 1,95 | 2,36 · 3,20 · 3,78 | 2,91 · 4,07 · 4,65 |
| Seuils T1 · T2 (N·m) | 3,9 · 12 | 3,9 · 12 | 3,9 · 12 |
| Perte par hystérésis (minutes d’angle) | 3 | 1 | 1 |
| Exactitude de positionnement, crête à crête (′) | 1,5 | 1,5 (spécial : 1) | 1,5 (spécial : 1) |
| Couple de démarrage à l’entrée, maxi (N·cm) | 6,5 | 5,1 | 2,9 |
| Jeu de l’accouplement d’Oldham (secondes d’angle) | 33 | 20 | 10 |
| Couple de réversibilité, maxi (N·m) | 3,2 | 2,5 | 2,8 |

Inertie ramenée à l’entrée : 0,079 × 10⁻⁴ kg·m² ; vitesse d’entrée maximale 7 300 tr/min à la graisse, moyenne 3 500 ;
durée de vie L10 du roulement du générateur d’onde : 7 000 h (CSF), 10 000 h (CSG), au couple et à la vitesse nominaux.

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| N = Zf / (Zc − Zf) = 30, sortie inversée, couronne fixe (`:89`) | Rapport −1/R, entrée et sortie en sens opposés ; flexspline fixe : 1/(R + 1), même sens [HD p. 6] | juste | Ajouter la seconde configuration (couronne en sortie : rapport 31, même sens). |
| Géométrie de rapport 30 mais K = 2,36 / 3,2 / 3,78 N·m/′, nominal 16, crête 34, momentané 70 (`:5`, `:91`, `:95`) | Ce sont exactement les valeurs du **CSF-17-50**. Un CSF-17-30 est 2,4 fois plus souple (0,99 / 1,28 / 1,95) et deux fois moins fort (8,8 / 16 / 30) [HD]. | faux | Choisir : (a) garder 60/62 dents et prendre la colonne « rapport 30 » ci-dessus (`K: [0.99, 1.28, 1.95], Tn: 8.8, Tr: 16, Tm: 30`) ; ou (b) passer le modèle à 100/102 dents, rapport 50, et garder les valeurs. Remplacer « pas la fiche d’une référence précise » par le nom de la référence. |
| « Vers 70 N·m, les dents sautent d’un cran (cliquetis) » (`:80`) | 70 N·m est la limite de crête **momentanée** (collision, arrêt d’urgence ; nombre d’occurrences limité : N = 10⁴ / (2 · n/60 · t)). Le **cliquet** (*ratcheting*) est à 150 N·m (rapport 50), 100 N·m (rapport 30) ; le flambage du gobelet à 330 N·m [HD p. 13-14]. | faux | « Au-delà de 34 N·m : fatigue. 70 N·m : limite tolérée en collision, un nombre limité de fois. Vers 150 N·m les dents sautent (cliquet) : la flexspline se décentre et le réducteur est à changer. » Ajouter `Trat: 150`. |
| Largeur de la boucle d’hystérésis 2′ (`h: 1.0`, `:92`) | Perte par hystérésis mesurée entre ± couple nominal : 1′ (taille 17, rapports 50 et plus), 3′ (rapport 30) [HD tableau 44] | acceptable | `h: 0.5` avec les valeurs du rapport 50, `h: 1.5` avec celles du rapport 30. |
| « C’est cette fatigue [de la flexspline] qui fixe la durée de vie » (`:90`, et `fiches.js:95`) | « The normal life of a gear is determined by the life of the wave generator bearing » : L_h = L_n · (T_r/T_moy)³ · (N_r/N_moy), L10 = 7 000 h. La fatigue de la flexspline fixe les **couples admissibles** (nominal et crête répétée : vie infinie) [HD p. 13-14]. | faux | « La fatigue de la flexspline fixe les couples à ne pas dépasser ; la durée de vie, elle, est celle du roulement souple : 7 000 h au couple nominal, et elle varie comme l’inverse du cube du couple moyen. » |
| Erreur cinématique ± 0,5′, 2 périodes par tour d’entrée (`:7`, `:93`) | 1,5′ crête à crête en standard, 1′ en exécution spéciale [HD tableau 40] ; composante dominante à 2 fois la fréquence d’entrée : Tuttle 1992 [nv] | juste | — |
| Rendement fixe 0,8 + frottement à vide 0,03 N·m (`:5`, `:29-30`, `:94`) | Rendement lu sur graphe au couple nominal, à corriger par un coefficient sous le nominal ; couple de démarrage maxi 6,5 N·cm (rapport 30) [HD p. 38, tableau 36] | acceptable | `T0` ≈ 0,03 à 0,06 N·m est cohérent. Écrire « 65 à 80 % selon vitesse et température ». |
| « Le réducteur est réversible » (`:81`) | Couple de réversibilité 2,5 à 3,2 N·m en sortie ; « ne pas compter dessus pour tenir la charge : il faut un frein » [HD p. 48] | juste | Ajouter la valeur : « il faut environ 3 N·m en sortie pour le faire tourner à l’envers ». |
| Déformation « moins d’un millimètre », `w0: 0.7` mm (`:5`, `:85`) | Pour 2 dents d’écart, déformation radiale ≈ module = diamètre primitif / Zf ≈ 43 / 60 = 0,7 mm [déduit, diamètre primitif de la taille 17 ≈ 43 mm : nv] | juste | — |
| « Pas de jeu : les dents restent toujours en contact » (`:92`) | « The gear element has zero backlash » ; l’accouplement d’Oldham du générateur d’onde en ajoute 10 à 33 secondes d’angle [HD tableau 45] | juste | — |
| « Deux codeurs donnent une estimation du couple » (`:100`) | Principe utilisé sur des cobots à double codeur [nv] ; limite : hystérésis de 1 à 3′, soit ± 1,2 à ± 3 N·m d’incertitude sur un taille 17 [déduit] | acceptable | Donner la limite : « à ± quelques N·m près, à cause de l’hystérésis ». |

**Correction du 2026-12-23 : sens de la boucle d’hystérésis.** Jusque-là, la torsion affichée valait φ(T) + h quand le couple montait et φ(T) − h
quand il descendait. C’était l’inverse de la réalité : sur un cycle fermé, le travail ∮ T·dφ était négatif, le réducteur aurait fourni de l’énergie.
Un frottement en dissipe ; la torsion est donc **en retard** sur le couple, et il en reste, de même signe, quand le couple revient à zéro (c’est ce
reste, mesuré entre les deux sens, que le catalogue appelle perte par hystérésis : 3′ pour ce rapport [HD tableau 44]). Modèle retenu : frottement
sec en série avec le ressort (opérateur « jeu »), torsion φ(T_e) avec |T − T_e| ≤ T_f et T_f = h·K1 = 1,5 × 0,99 = 1,485 N·m, soit ± 1,5′ à couple nul
[déduit]. Même correction de sens dans le labo du capteur de couple : l’estimation par double codeur est en retard sur le couple, elle le sous-estime
quand il monte (`labo_11_couple.js`, `T2`). Contrôlé par un test intégré (« la boucle d’hystérésis dissipe de l’énergie »).

### 1.3 Labo « Réducteur RV » (`src/inspecteur/labo_2_rv.js`)

Modèle : profil épitrochoïdal exact, contact sans jeu, charge des broches proportionnelle au bras de levier, raideur linéaire
plus jeu perdu. `RV = { Np: 40, e: 1.3, Zs: 34, Zp: 30, N: 36.3, K: 49, lm: 0.5, Tn: 167, Ta: 412, eta: 0.85 }` (l. 6).

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| Nominal 167 N·m, accélération 412 N·m, « environ le double en arrêt d’urgence », raideur 49 N·m/′, jeu perdu ≈ 1′ (`:6`, `:92`, `:105`) | **Nabtesco RV-20E** : 167 N·m, 412 N·m, 833 N·m momentané, 49 N·m/′, jeu et *lost motion* < 1′, masse 4,7 kg, moment admissible 882 N·m, rigidité en moment 372 N·m/′ [NAB] | juste | Nommer la référence (RV-20E) dans la note `:106`. |
| 1er étage 34 → 30 dents, rapport 1 + (30/34) × 40 = 36,3 (`:3`, `:6`, `:101`) | La formule R = 1 + (Z_roue/Z_pignon) × Z_broches est juste [déduit : train épicycloïdal, voir § 3.5 ; notation du catalogue Nabtesco : nv]. Deux familles chez Nabtesco. **RV-E** (arbre plein, moteur dans l’axe) : un RV-20E existe en 57, 81, 105, 121, 141, 161, le premier étage **réduit**. **RV-C** (arbre creux, grand pignon central, moteur sur un axe parallèle) : rapports 27 · 36,58 · 32,54 · 36,75 · 34,86 · 35,62 · 37,34 [NAB, NAB-C]. Le modèle a donc le rapport d’un RV-C (un RV-27C fait 36,58) et un premier étage multiplicateur comme lui, mais les couples et la raideur d’un RV-20E et un moteur dans l’axe. | acceptable (deux références mélangées) | Choisir une famille. (a) **RV-C** : garder 34 / 30 dents et 36,3, percer le centre (arbre creux pour les câbles), mettre le moteur à côté avec un pignon d’attaque, et prendre les valeurs du RV-27C : 265 · 662 · 1 323 N·m, 147 N·m/′, Ø 182 mm, 8,5 kg. (b) **RV-E** : pignon 18 dents, roues 54 dents, R = 1 + 3 × 40 = **121**, valeurs du RV-20E conservées. Les nombres de dents exacts restent une hypothèse (§ 3.5). |
| « Étage cycloïdal seul : 40 » ; « il a tourné de 1/39 de tour » (`:97`, `:101`) | Dans le repère fixe, le disque recule d’un lobe, soit 1/39 de tour, par tour d’excentrique ; vu du porte-satellites, le vilebrequin fait 40 tours pour un tour de sortie [déduit]. Les deux phrases sont justes chacune dans son repère. | acceptable | Dire le repère : « 1/39 de tour par tour de vilebrequin (vu du boîtier) ; vu de la sortie, le vilebrequin fait 40 tours ». Corriger en même temps `fiches.js:222` (« 1/40 de tour ») et `meca.js:131`. |
| « Un harmonique de même couple se tordrait environ sept fois plus » ; courbe T / 7,3 (`:86`, `:105`) | Harmoniques de couple nominal comparable (137 N·m) : CSF-32 (rapports 80 et plus) K1 · K2 · K3 = 19,5 · 32 · 35 N·m/′ ; CSF-40-50 : 29 · 41 · 52 N·m/′ [HD tableaux 42-43, converti]. Le RV-20E : 49. Écart réel : **1 à 2,5 fois**, pas 7. 7,3 N·m/′ est la raideur d’un taille 25. | faux | Courbe de comparaison : `T1 = 29, T2 = 108, K = [19.5, 32, 34.9]` (CSF-32-100) plus ± 0,5′ d’hystérésis. Texte : « environ deux fois plus aux petits couples ». Le vrai avantage du RV est ailleurs : roulements principaux intégrés (372 N·m/′ en basculement contre 157 pour le roulement croisé d’un CSF-32 [HD tableau 30]), 5 fois le nominal en choc, et des tailles jusqu’à plusieurs milliers de N·m. |
| « La moitié des broches chargées », F_i proportionnelle au bras de levier (`:4`, `:104`) | Hypothèse classique des corps rigides sans jeu (Malhotra & Parameswaran 1983 ; Blanche & Yang 1989 [nv]). Nabtesco : « almost half of the cams of each disk are in constant contact » [NAB-P]. Avec les retouches de profil réelles, moins de broches portent : le labo le dit (`:106`). | juste | — |
| « Les forces radiales des deux disques s’annulent, le réducteur ne vibre pas » (`:98`) | Deux disques à 180° annulent la résultante mais laissent un **couple de basculement** (les disques ne sont pas dans le même plan) [déduit] ; c’est pourquoi certains cycloïdaux ont trois disques à 120° [nv]. | acceptable | « … s’annulent presque : il reste un petit couple de basculement, repris par les roulements. » |
| « Le RV est lourd. Au poignet … des harmoniques » (`:109`) | RV-20E complet, roulement compris : 4,7 kg [NAB] ; unité complète CSF-32-2UH : 3,2 kg ; ses trois pièces nues : 0,89 kg [HD-M] | juste | Comparer deux ensembles complets : 4,7 et 3,2 kg, soit 1,5 fois (§ 1.12, n° 7). |
| « C’est le réducteur des axes qui portent : base, épaule, coude des robots 6 axes » (`:107`) | Vrai des robots moyens et gros. **Faux pour le LR Mate 200iD** de l’atelier (graisse Harmonic 4B No.2 sur J1 à J6 [FANUC-MAN]). | faux (dans ce contexte) | « … des robots 6 axes de 10 kg de charge et plus. Les petits robots, comme le LR Mate 200iD, ont six réducteurs harmoniques. » L’écorché du 6 axes est déjà en harmoniques : rien à changer en 3D. |
| η ≈ 85 % (`:6`, `:110`) | Ordre de grandeur des courbes Nabtesco [nv : graphes non relus] | acceptable | — |
| « Graisse à renouveler tous les 3 à 4 ans », teneur en fer (`:111`) | Pratique de maintenance Nabtesco (seuil de fer dans la graisse) [nv] | acceptable | — |

### 1.4 Labo « Frein de maintien » (`src/inspecteur/labo_3_frein.js`)

Modèle : bobine R-L(x), L = L₀·g₀/(g₀ + x), F = λ²/(2·L₀·g₀), ressorts précontraints, armature masse-butées, friction de
Coulomb sur deux faces. `FR = { R: 48, L0: 2.4, g0: 1e-4, Fs: 150, k: 4e4, m: 0.04, rm: 0.02, J: 2e-4 }` (l. 5).

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| F = ½ · i² · \|dL/dx\| = λ² / (2 · L₀ · g₀) (`:3`, `:106`) | Force par la coénergie d’un circuit magnétique linéaire à entrefer : exact pour ce modèle [déduit] ; fer supposé non saturé | juste | Dire l’hypothèse : sans saturation ; armature collée, le fer sature et la force réelle plafonne (la valeur de 3 000 N calculée ici est trop forte). |
| 24 V, 48 Ω, 0,5 A, 12 W, couple de maintien 2,4 N·m (`:5`, `:105`, `:109`) | Kendrion Servo Line KS-10006 : **3,3 N·m, 24 V, 12,7 W**, Ø 62 mm, 0,5 kg, 8 000 tr/min maxi, 70 J par arrêt d’urgence, 35 kJ de travail total, **500 arrêts d’urgence** [KEN] | juste | Citer cette référence. Reprendre ses chiffres dans « Énergie d’un arrêt d’urgence » : 70 J par arrêt, 500 arrêts dans la vie du frein. |
| T = μ · F · r_moyen · 2 faces (`:4`, `:109`) | Formule d’un frein à disque à deux faces de friction [déduit] | juste | — |
| Temps de desserrage et de serrage de quelques dizaines de ms ; varistance plus rapide que diode (`:107-108`) | Ordres de grandeur des fiches de freins [nv : temps non relus sur une fiche]. Fait courant, absent du labo : surexcitation au desserrage puis **tension de maintien réduite** (la puissance tombe au quart à demi-tension) [nv]. | acceptable | Ajouter un essai « tension de maintien réduite » : une fois l’armature collée, 12 V suffisent (le labo le montre déjà : force énorme à entrefer nul). |
| Arrêt d’urgence à 3 000 tr/min en ≈ 26 ms (J = 2 × 10⁻⁴ kg·m², frein 2,4 N·m) (`:5`, `:24`) | Robot réel, à pleine charge et pleine vitesse : arrêt par coupure de puissance du LR Mate 200iD en **348 ms et 82,1°** sur J1, 284 ms et 43,0° sur J2, 332 ms et 63,7° sur J3 ; arrêt contrôlé : 516 ms et 128,4° sur J1 [FANUC-MAN, tableaux 1.2 (c) et (d)] | acceptable | Le labo ne compte que l’inertie du rotor. Ajouter dans « Dans le robot » ces chiffres réels, et un curseur « inertie de la charge ramenée au moteur » (J_charge / N²). |
| « La norme des robots (ISO 10218) impose que le robot s’arrête et tienne sans énergie » (`:114`) | ISO 10218-1 exige une fonction d’arrêt d’urgence et une fonction d’arrêt de protection (catégorie d’arrêt 0 ou 1 de l’IEC 60204-1), et qu’une perte d’énergie ne crée pas de danger ; l’annexe B demande au fabricant les temps et distances d’arrêt [nv : norme payante]. | acceptable | « La norme ISO 10218-1 demande qu’une coupure d’énergie ne crée pas de danger et que le fabricant publie les temps et distances d’arrêt : d’où les freins à manque de courant. » |
| « C’est la distance d’arrêt que l’on mesure pour placer les barrières » (`:114`) | Distance de sécurité S = (K × T) + C de l’ISO 13855, T incluant le temps d’arrêt de la machine ; K = 2 000 mm/s (détection du doigt ou de la main, d ≤ 40 mm, si S ≤ 500 mm), sinon 1 600 mm/s ; C = 8·(d − 14 mm), ou 850 mm (bras, corps) : relu dans le guide SICK [SICK] p. 89-91 (reprise ; texte de la norme non ouvert) | juste | Citer ISO 13855 et la formule. |
| Frein « entre le rotor et le codeur » (`:112`) | Disposition courante des servomoteurs [nv] | acceptable | — |

### 1.5 Labo « Codeur » (`src/inspecteur/labo_4_codeur.js`)

Modèle : signaux A = cos φ, B = sin φ (φ = N·θ), comptage × 4, interpolation par arc tangente, défauts de décalage, de gain
et de phase, 6 pistes absolues Gray ou binaire lues par des cellules légèrement désalignées.

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| « Un centrage à 1 µm près sur un disque de 40 mm de diamètre donne déjà 10 secondes d’angle » (`:100`) | Δφ ≈ ± 412 · e / D (secondes d’angle, e en µm, D en mm) : géométrie pure, e/R radians [déduit] ; même constante (412,5) dans la note Renishaw sur le faux-rond [REN] | juste | Préciser « ± 10″ ». |
| « Un vrai codeur de robot : 2²⁰ à 2²⁴ points par tour » ; « de 1 000 à plus de 10 000 traits » (`:88`, `:97`) | Ordres de grandeur des codeurs de servomoteurs actuels (20 à 24 bits) [nv] | acceptable | — |
| Bruit de vitesse : 1 pas en 125 µs ; 0,5 tr/min à 2²⁰ points (`:102`) | 60 / (2²⁰ × 125 × 10⁻⁶) = 0,46 tr/min [déduit] | juste | — |
| « 2²⁰ points et rapport 100 : 0,012 seconde d’angle par point » (`:106`) | 1 296 000″ / 2²⁰ / 100 = 0,0124″ [déduit] | juste | — |
| « Erreur de codeur de 1° mécanique = 4° électriques : un peu de couple perdu » (`:105`) | cos 4° = 0,998 : 0,2 % de couple [déduit] | juste | — |
| Code Gray ; « piste à code pseudo-aléatoire » (`:101`) | Exact [nv pour les produits] | juste | — |
| « Compteur de tours tenu par une pile ou par un train d’engrenages » (`:103`) | FANUC : piles (4 piles C dans le socle du LR Mate) [FANUC-MAN]. Autres solutions : réducteur multitour, fil de Wiegand (sans pile) [nv] | juste | Ajouter « ou par un capteur à récupération d’énergie (fil de Wiegand) ». |
| Absent | Les cobots mettent un second codeur **en sortie** (magnétique ou inductif, sur anneau) ; le DLR LWR III : codeur incrémental côté moteur, capteur absolu côté sortie [DLR] | manque | Une phrase dans « Dans le robot ». |

### 1.6 Labo « Vis à billes cannelée » (`src/inspecteur/labo_5_vis.js`)

Modèle : plan incliné enroulé, T = F·(d/2)·tan(λ ± ρ), rendements direct et inverse, couplage z = p·(θ_vis − θ_cannelure)/2π,
loi de degré 5. `VB = { d: 0.02075, belt: 2.5, Kt: 0.2, m0: 0.4 }`, pas par défaut 20 mm (l. 6, 25) : THK BNS 2020 depuis le 2026-12-09 (avant : d 0,02, pas 16).

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| Couplage : écrou de vis = q₄ + 2π·z/p ; z ne dépend que de la différence (`:2`, `:92`) | Principe des vis à billes cannelées à écrous tournants (THK BNS) [THK] | juste, angles comptés positifs dans le sens horaire vu de dessus (filet à droite) : § 1.11, n° 12 | — |
| T = F·(d/2)·tan(λ + ρ), η = tan λ / tan(λ + ρ), η′ = tan(λ − ρ)/tan λ, autoblocage si λ < ρ (`:3-4`, `:93-95`) | Formules classiques de la vis ; d est le diamètre **primitif** (centre à centre des billes) [THK : colonne dp] | juste | Remplacer « d » par « diamètre primitif d_p ». |
| Tige de 20 mm, pas de 16 mm (`:5-6`, `:93`) | THK BNS : **1616** (Ø 16, pas 16, d_p 16,65 mm, C_a 3,9 kN, 4 200 tr/min), **2020** (Ø 20, pas 20, d_p 20,75 mm, C_a 6,1 kN, 3 370 tr/min), 2525… : le pas vaut le diamètre. Tiges **creuses** (Ø intérieur 11 et 14 mm). Version compacte BNS-V : 5 000 et 4 810 tr/min [THK] | corrigé (2026-12-09) | Pris : **BNS 2020** (tige Ø 20, pas 20, `d: 0.02075`), la vis du modèle (`ECO.pas` 20, `labo_5_vis.js`, fiches). La réduction de l'axe 3 (16 → 40) reste à reprendre (ligne suivante). |
| Poulies 16 → 40 dents (× 2,5) sur les deux axes (`:2`, `:6`, `:92`) | SR-3iA : J3 à **1 800 mm/s**, J4 à **3 000 °/s** [FANUC-SR]. Avec un pas de 16 mm, 1 800 mm/s demande 6 750 tr/min à l’écrou, et 16 900 tr/min au moteur avec une réduction de 2,5 : impossible [déduit]. | faux (pour un SR-3iA) | Réduction de l’axe 3 proche de 1 (par exemple 24 → 30 dents) et pas d’au moins 20 mm [déduit, hypothèse] ; l’axe 4, lui, est réduit d’environ 12 (500 tr/min à la tige pour 6 000 au moteur) : courroie à deux étages ou petit réducteur [hypothèse]. Voir § 4.2. |
| μ ≈ 0,005 pour des billes ; « de 0,1 à 0,2 pour acier sur bronze » ; rendement > 90 % (`:25`, `:96`) | Ordres de grandeur des catalogues de vis à billes (μ de 0,003 à 0,01) [nv] | juste | — |
| « Le moteur 3 consomme même à l’arrêt : il porte le poids » ; « il faut un frein sur le moteur 3 » (`:91`, `:96`) | Vis réversible : exact. Le moteur 4 consomme alors autant, en sens inverse : la cannelure retient tout le couple de l’écrou [déduit] | juste | § 1.12, n° 5 |
| « Cycle type 25 / 300 / 25 mm en moins d’une demi-seconde » (`:101`) | Cycle normalisé 25 / 305 / 25 mm ; IRB 360-1/1130 : 0,30 s à 0,1 kg, 0,36 s à 1 kg [ABB-360] ; valeur du SR-3iA non relue | acceptable | Écrire « 25 / 305 / 25 mm » comme dans la leçon du Delta. |
| « Le courant du moteur 3 est une mesure de l’effort d’insertion » (`:102`) | SR-3iA : force de poussée 150 N [FANUC-SR] ; à l’écrou, F·p/2π = 0,38 N·m pour un pas de 16 mm [déduit] | juste | Ajouter ces deux chiffres. |

### 1.7 Labo « Variateur » (`src/inspecteur/labo_6_variateur.js`)

Modèle : onduleur à deux niveaux, MLI intersective à porteuse triangulaire, injection d’harmonique 3 (min-max), charge R-L-fcem
intégrée pas à pas. Pas de temps mort, pas de chute de tension des transistors.

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| u_U = U_dc·(S_U − moyenne des S) ; paliers 0, ± U_dc/3, ± 2U_dc/3 (`:4`, `:93`) | Résultat classique de l’onduleur triphasé à neutre flottant (Holmes & Lipo 2003 [nv]) | juste | — |
| Plafond U_dc/2 en sinus pur, U_dc/√3 avec l’harmonique 3, « + 15 % » (`:12`, `:33`, `:94`) | 2/√3 = 1,155 | juste | — |
| Ondulation proportionnelle à U_dc / (L · f_découpage) (`:5`, `:95`) | Ordre de grandeur correct ; l’ondulation dépend aussi du taux de modulation [nv] | juste | — |
| Pertes de commutation ≈ 6 · f · E · Î / π avec E = 0,2 mJ/A (`:6`, `:41`, `:96`) | Forme linéarisée usuelle [nv] ; ordre de grandeur plausible pour des IGBT 600 V | acceptable | Dire que les pertes de conduction (≈ V_CE · I) ne sont pas comptées. |
| « Les variateurs de robots découpent plutôt entre 4 et 16 kHz » ; période de 62 à 250 µs (`:84`, `:99`) | Cohérent. Cas extrême : DLR LWR III, **40 kHz** sous 48 V, boucle moteur à 25 µs, boucle d’articulation à 330 µs [DLR] | juste | Ajouter l’exemple du DLR pour les cobots basse tension. |
| « Couper les six commandes de grille suffit à supprimer tout couple (STO) : c’est l’arrêt d’urgence électronique » (`:101`) | STO (IEC 61800-5-2) = arrêt de catégorie 0 : le moteur part en roue libre. Les robots font plutôt un arrêt de **catégorie 1** : freinage commandé, puis STO et freins (arrêt contrôlé du LR Mate : 516 ms [FANUC-MAN]). Avec un moteur à aimants, deux défauts de transistors peuvent encore produire un à-coup d’au plus un demi-pas polaire [nv]. | acceptable | « STO coupe le couple mais ne freine pas. Un arrêt d’urgence de robot commence donc souvent par un freinage commandé (catégorie 1), puis coupe. » |
| « Temps mort d’une à deux microsecondes » (`:96`) | Ordre de grandeur usuel [nv] | juste | — |
| Bus continu commun aux axes, résistance de freinage (`:98`, `:100`) | Architecture usuelle des baies multiaxes [nv] | juste | — |

### 1.8 Labo « Asservissement de l’axe » (`src/inspecteur/labo_7_asserv.js`)

Modèle : deux masses et un ressort ramenés côté articulation, cascade position (P + anticipation de vitesse) → vitesse (PI) →
couple (1er ordre de 0,5 ms, saturation), codeur côté moteur. `AS = { Jm: 0.5, Jl0: 0.2, r: 0.4, Tmax: 60, ti: 5e-4, Jn: 1.0 }` (l. 6).

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| f_a = (1/2π)·√(K/J_bras), f_r = (1/2π)·√(K·(1/J_m N² + 1/J_bras)) (`:48`, `:100-101`) | Antirésonance et résonance du système à deux masses ; modèle d’articulation souple de Spong 1987 [nv] | juste | Citer Spong : M(q)·q̈ + C·q̇ + g = K·(θ − q) ; B·θ̈ + K·(θ − q) = τ. |
| Raideur réglable de 2 à 60 kN·m/rad, 10 par défaut (`:17`, `:21`) | CSF-17 : 3,4 à 16 kN·m/rad ; CSF-25 : 10 à 57 ; CSF-32 : 24 à 120 [HD] ; RV-20E : 49 N·m/′ = 168 kN·m/rad [NAB, converti] | acceptable | Étendre le curseur à 170 pour couvrir un RV, et afficher la référence la plus proche (« ≈ CSF-25-100 »). |
| J_m·N² = 0,5 kg·m² (`:6`, `:99`) | Rotor de 400 W : 0,486 × 10⁻⁴ kg·m² [YAS] × 100² = 0,49 kg·m² | juste | Le dire : « rotor de 0,5 × 10⁻⁴ kg·m², rapport 100 ». |
| Couple maximal 60 N·m (`:6`) | Avec ce moteur et N = 100, le moteur donnerait 300 N·m : c’est le **réducteur** qui limite (crête répétée 82 N·m pour un CSF-20-100, 157 pour un CSF-25-100 [HD]) | acceptable | Dire que la limite de 60 N·m est celle du réducteur, pas du moteur. |
| « Chaque boucle est 4 à 10 fois plus rapide que celle qui l’entoure » ; « la bande passante de vitesse nettement sous l’antirésonance » (`:97`, `:102`) | Règles de réglage usuelles des cascades [nv] | juste | — |
| « Écart = vitesse / Kp » sans anticipation (`:88`, `:98`) | Erreur de traînage d’une boucle de position proportionnelle [déduit] | juste | — |
| « Sans gravité ni frottement sec » (`:104`) | Hypothèse annoncée. Le frottement sec et l’effet Stribeck causent les défauts d’inversion (pics aux changements de sens) [nv] | acceptable | Piste : ajouter Coulomb + visqueux (§ 5.2) et un essai « changement de sens ». |
| « Couple mesuré (courant) moins couple prévu » pour détecter un choc (`:109`) | Méthode directe ; la méthode de référence est le **résidu de moment généralisé** de De Luca et al. 2006, qui évite de dériver la vitesse (§ 5.4) [nv] | acceptable | Renvoyer au futur labo « détection de collision ». |
| Répétabilité « ± 0,01 à 0,05 mm » (`:108`) | LR Mate 200iD : ± 0,01 mm ; IRB 360 : 0,1 mm [FANUC-LR, ABB-360] | juste | — |

### 1.9 Labo « Ventouse et Venturi » (`src/inspecteur/labo_8_ventouse.js`)

Modèle : vide maximal fonction de la pression d’alimentation, débit aspiré décroissant linéairement avec le vide, vidage
isotherme d’un volume, F = Δp·A, cas de charge vertical et horizontal. `VT = { Pa: 101.3, mu: 0.5 }` (l. 6).

| Ce que le code affirme | Ce que disent les sources | Verdict | Correction proposée |
|---|---|---|---|
| Lever : m·(g + a) ; déplacer de côté : m·(g + a/μ) (`:4`, `:8`, `:95`) | Schmalz, cas I : F = m·(g + a)·S ; cas II : F = m·(g + a/μ)·S [SCH] | juste | — |
| Absent : ventouse verticale | Schmalz, cas III : F = (m/μ)·(g + a)·S [SCH] | manque | Ajouter le mode « ventouse sur le côté » (cas III) : c’est le plus exigeant. |
| μ = 0,5 « bien moins sur une pièce huileuse » (`:6`, `:95`) | 0,5 : bois, métal, verre, pierre ; 0,6 : surfaces rugueuses ; 0,2 à 0,3 : surfaces mouillées ; 0,1 à 0,3 : surfaces huilées [SCH] | juste | Proposer ces quatre valeurs en préréglages. |
| « Au moins 1,5 pour une pièce lisse et sèche, 2 si elle est poreuse ou grasse, jusqu’à 4 quand la ventouse travaille à la verticale » (`:5`, `:96`) | Schmalz : S ≥ 1,5 (pièce lisse et étanche) ; S ≥ 2 (pièce critique, hétérogène, poreuse, rugueuse ou huilée) ; 2,5 et plus pour un pivotement [SCH]. Le « 4 » (et 8 à la verticale) vient bien de SMC : t ≥ 4 en levage horizontal, t ≥ 8 en levage vertical, dans W = P·S·0,1/t [SMC-ZP] p. 13-11-70 (relu le 2026-12-07 et le 2026-12-24) : le « 4 » est donc celui de l’horizontale. | faux (« 4 » à la verticale), corrigé le 2026-12-24 : § 1.12, n° 8 | « 1,5 au minimum (pièce lisse et étanche), 2 et plus (poreuse, rugueuse, huilée), 2,5 et plus si la pièce est retournée. » |
| Vide maximal ≈ 88 kPa à 4,5 bar, plafonnement au-delà (`:7`, `:93`) | SMC ZH07 (buse de 0,7 mm) : − 88 kPa, 12 L/min aspirés ; variante grand débit : − 48 kPa, 20 L/min ; **air consommé 23 L/min** à 0,45 MPa [SMC-ZH] p. 239 (catalogue relu le 2026-12-07 ; le labo prend 16,5 L/min aspirés et 27,5 L/min consommés). ABB IRB 360 : alimentation 7 bar maxi, **vide maxi 0,75 bar** [ABB-360] | juste | — |
| Débit aspiré 16,5 L/min, consommation 27,5 L/min à 4,5 bar (`:7`) | 12 L/min aspirés [SMC] ; consommation non relue. Le débit aspiré ne croît pas avec la pression : il plafonne dès 2 à 3 bar [SMC-ZH] p. 240 | corrigé le 2026-12-24 | `vtQ0` : 0,2 L/s, plafonné (§ 1.12, n° 3). |
| F = Δp · A avec le diamètre nominal (`:8`, `:94`) | Sous vide, la lèvre se rétracte : le diamètre utile est plus petit que le nominal, et les catalogues donnent une force inférieure à Δp·A [nv] | acceptable | Appliquer un coefficient de 0,6 à 0,9 sur la surface, ou le dire. |
| Tenue calculée au vide maximal (≈ 88 kPa) | Le dimensionnement se fait d’habitude à un vide de travail d’environ 60 kPa (pièces étanches) et 20 à 40 kPa (pièces poreuses) : au-delà, le temps et l’air consommé montent vite pour peu de force [nv] | acceptable | Afficher le vide de travail conseillé (trait à 60 kPa) et le temps pour l’atteindre. |
| « Un Delta accélère à plus de 10 g » (`:101`) | Non écrit dans la fiche ABB. Cohérent : 0,30 s pour l’aller-retour 25 / 305 / 25 mm impose au moins 6 g avec un profil triangulaire, si ce temps couvre bien l’aller et le retour [ABB-360, déduit] | acceptable | « … de l’ordre de 10 g (0,30 s pour le cycle 25 / 305 / 25 d’un IRB 360). » |
| « Ici le jet est supersonique … surtout par frottement » (`:92`) | Tuyère amorcée dès que le rapport de pressions passe sous 0,528 (air) ; entraînement par mélange turbulent [nv] | juste | — |

---

### 1.10 Modèles 3D des labos (2026-12-23)

Ce que montrent les modèles refaits, et ce qui y est grossi (toujours écrit à l’écran) :

| Labo | Pièces | Grossi ou simplifié | Source de la forme |
|---|---|---|---|
| Capteur de couple | moyeu, quatre rayons taillés dans la masse, couronne, jauges sur les flancs, carte ; flancs colorés selon le moment de flexion d’une poutre encastrée aux deux bouts, M(t) ∝ 1 − 2t | pli des rayons « très grossi » ; bras raccourci ; mannequins à l’échelle de l’œil | § 3.12 |
| Asservissement | servomoteur, cloche souple à génératrices gravées, tige témoin rigide, index | écarts × 20 ; torsion de la cloche × 400 | § 3.4, § 5.3 |
| Rouleaux croisés | bague extérieure en deux moitiés vissées, gorge en V, 28 rouleaux et entretoises ; rouleau doré : porte le moment (part ∝ cos de l’angle au bras) | basculement × 300 ; bras raccourci | § 3.8 |
| Renvoi conique | dentures coniques spirales : toutes les dents vont au sommet W du cône, spirales opposées, engrènement exact | nombres de dents et angle de spirale : principe, pas ceux du robot | § 3.9 |
| Codeur | lampe d’un côté, disque de verre, cellules A et B écartées d’un pas et quart (même signal qu’un quart de pas) | traits bien plus larges qu’en vrai | § 3.3 |
| Variateur | radiateur filé, condensateurs, barres de cuivre, six transistors en boîtier plat, stator à trois bobines | moteur ramené à une paire de pôles | § 3.10 |

Matières : celles des organes de l’atelier (`docs/INTERIEURS.md`, « État de surface » et « Réflectance des matières »), par `l3Vrai` (`src/inspecteur/labos3d.js`).

### 1.11 Audit indépendant du 2026-12-23 : erreurs corrigées

Chaque point a été recalculé avant correction. Un test intégré garde chaque famille d’erreurs (`src/inspecteur/labos.js`).

| N° | Labo | Erreur | Démonstration | Correction |
|---|---|---|---|---|
| 1 | Variateur | ondulation du courant fausse, qui montait avec la fréquence de découpage | Δi = Δu·Δt / L : moitié moindre quand la fréquence double. Le tour électrique était coupé en 2 400 pas, soit 6 par période de découpage à 16 kHz | courant intégré d’un instant de commutation au suivant (instants calculés). 600 tr/min, 6 A : 2,15 · 1,08 · 0,54 · 0,27 · 0,14 A de 1 à 16 kHz |
| 2 | Vis | couple de l’écrou de cannelure de signe faux | équilibre de la tige : l’écrou de vis lui transmet T_r, la cannelure doit rendre −T_r. En rotation pure à vitesse constante, la puissance totale est alors nulle | T_c = −T_r + J·q̈₄ ; moteur 4 : −0,15 A au lieu de +0,15 A |
| 3 | Ellipses | « couples pour tenir la force appliquée » = Jᵀ·F | travaux virtuels : τ = Jᵀ·F fait exercer F par la pointe ; pour résister à F_ext, τ = −Jᵀ·F_ext [MR, § 5.2] | convention unique, écrite à l’écran : la flèche est la **poussée du robot** |
| 4 | Capteur de couple | vitesse admissible donnée pour le visage | contact non permis avec le visage, le crâne, le front [ISO15066] | « contact interdit », aucune vitesse |
| 5 | Frottement | « 150 % : trop compensé » | avec τ_s = 1,45·τ_c, 150 % tombe sur le décollement : 4 µm d’écart contre 26 avec la valeur exacte | l’excès est montré à 200 % : 37 µm (31 affichés jusqu’au 2026-12-24 : § 1.12, n° 11), bosses de signe opposé aux quatre inversions |
| 6 | Pince par forme | l’épaulement retenait dans les deux sens | il ne pousse que vers le haut : tenue si a ≤ g + μ·F / m au freinage en haut | 13,8 m/s² pour l’essai (4 kg, μ = 0,05) ; au-delà, la pièce se soulève |
| 7, 8 | Codeur | sens de A et B inversé ; cellules et courbes décalées de 45° | lumière en a : cos N·(a − θ) ; A en π/2 − p/8, B en π/2 + p/8 | φ = N·(θ − π/2) + π/4 : A devant B dans le sens + ; cellules et courbes identiques |
| 9, 10, 11, 20 | Asservissement | alerte jamais montrée ; maximum sur 0,6 s ; « bien réglé » à 30 Hz au-dessus de l’antirésonance ; charge à 400 mm | racines du polynôme caractéristique (degré 6) de la boucle fermée | amortissement calculé et affiché, alerte sous 0,15 ; maximum sur 1,6 s ; départ : 16 Hz, Kp 25, K = 30 kN·m/rad (CSF-25 [HD]), antirésonance 33 Hz ; charge à 500 mm |
| 12, 13 | Vis | la tige montait à l’envers du filet ; poulies en sens contraire | filet à droite, écrou fixe en hauteur : Δz_tige = −p·Δθ / 2π autour de l’axe montant (même loi que l’atelier : q₄ + 360°·d₃ / p, d₃ vers le bas) ; courroie ouverte : même sens | rotations du schéma et de la 3D inversées ; le filet reste à droite |
| 14 | Harmonique | dents de la flexspline dans celles de la couronne | décalage constant de −0,16 pas au grand axe | couronne tournée de 0,34 pas : dent dans le creux ; torsion (grossie 40 fois, écrit à l’écran) portée par la paroi et le fond seulement |
| 15, 25 | Harmonique | « signes opposés » ; charge nominale à 9 N·m | la charge entraîne quand son couple et la vitesse ont le même signe ; nominal 8,8 N·m [HD] | texte ; 8,5 N·m |
| 16 | Ellipses | « coude à 90° : la plus ronde » | σ₁/σ₂ est minimal à cos q₂ = −2·L₁·L₂ / (L₁² + 2·L₂²), soit 135° (1,09) ; à 90° c’est l’aire qui est maximale | « la plus grande », et un essai à 135° |
| 17 | Répétabilité | « nuage centré » avec AP > RP | erreur de transmission de 30″ active et non dite | nulle dans « Le bruit seul » ; trois notes selon AP et RP |
| 18 | Renvoi conique | « trois roues égales » avec 20 dents | Z₁ = Z₃ = 13 | Z₂ = 13, couplage de 1,00° par degré |
| 19 | Capteur de couple | masses « non sourcées » | tableau A.3 [ISO15066] | source écrite |
| 21 | Servomoteur | « renvoie de l’énergie » dès que P < 0 | bilan : il n’en renvoie que si P + P_cuivre < 0 | deux cas distingués |
| 22 à 24, 26 | Vis, frein, asservissement | flèche du poids avec l’inertie ; temps de serrage sans serrage ; distance d’arrêt sans le freinage ; « trapèze » sans palier | — | corrigés |

Point douteux tranché : la perte par hystérésis d’un catalogue est la **largeur totale** de la boucle (§ 1.2). Le labo du capteur de couple l’appliquait des deux
côtés ; 1′ y vaut maintenant ± 0,5′, soit ± 2,3 N·m.

### 1.12 Contrôle du physicien, 2026-12-24 : corrections

Chaque constat a été recalculé à part (Python) et sa source relue avant correction. Un test intégré garde chaque changement de comportement (`src/inspecteur/labos.js`).

| N° | Labo | Erreur | Démonstration et source | Correction |
|---|---|---|---|---|
| 1 | Dynamique du 2R | PUMA 560 : « presque neuf fois plus » | 0,539 kg·m² est l’inertie du segment 2 autour de son **propre centre de gravité** ([ARMSTRONG] p. 514). Vu de l’axe 2, le bras compte pour 6,79 − 4,71 ± 0,744, soit 1,3 à 2,8 kg·m² (tableau A4, p. 517) ; Huygens donne le même milieu : 0,539 + 17,4 × 0,068² + 0,212 + 6,04 × (0,4318² + 0,143²) = 2,08. Axe 1 : moteur 1,14, bras 1,4 à 3,9 | rapport 1,7 à 3,5 sur l’axe 2 ; l’inverse sur l’axe 1, dont l’inertie totale va de 2,57 à 4,99 |
| 2 | Frein | l’arrêt d’urgence ne montrait que le bras qui **monte** | Q = J·n²/182,4 × M_N / (M_N ± M_L), le signe − pour une charge freinée en descente [MAYR-SEC] p. 4. À 3 000 tr/min, 1 N·m : 4,2 J et 0,9 tour en montée ; 25,3 J et 2,45 tours en descente (serrage à 3 640 tr/min) | deux essais, « Arrêt d’urgence en montée » et « en descente », vitesse voulue de − 3 000 à 3 000 tr/min, bilan écrit à l’arrêt |
| 3 | Ventouse | plus ça fuyait, plus la prise était rapide ; 6 bar : 21 % plus rapide que 4,5 | le seuil de départ dépendait de la fuite. Seuil fixe : 152 ms sans fuite, 184 à 4 %, 247 à 8 %, 320 à 10 %, jamais dès 12 %. Débit aspiré d’un ZH07-S : 7,5 L/min à 1 bar, 10,5 à 2, 11,4 à 3, 10,8 à 6 [SMC-ZH] p. 240 | vacuostat à 60 kPa (bas de la plage des surfaces étanches, 60 à 80 kPa ; carton : 20 à 40 [SCH-V]) ; `vtQ0` plafonné à 12 L/min ; essai « Ventouse plus grande » à 12 m/s² au lieu de 20 (sinon le robot partirait avant le vide nécessaire) |
| 4 | Asservissement | « le codeur n’en voit presque rien », quelle que soit la vibration | rapport des transferts moteur et charge : 1 − (f / f_a)² [ARAAKE] éq. (5) à (8). 12 % (vitesse trop nerveuse), 67 % (Kp trop fort), 54 % (réducteur souple) ; vecteurs propres : 14, 68 et 56 %. Avec un réducteur rigide, Kp = 190 oscille encore (amortissement 0,20 à 21 Hz) | la note écrit la part vue, et la cause : le ressort, ou Kp |
| 5 | Vis | « le moteur 4 consomme un peu » | équilibre de la tige à l’arrêt : ± 0,152 A sur les deux moteurs | textes |
| 6 | Répétabilité | « le jeu ne se voit que si tu arrives des deux côtés » | du même côté, 3′ de jeu portent AP de 1 à 174 µm (aucune autre erreur), RP reste à 18 µm. L’arrivée du même côté réduit l’effet du jeu sur la **répétabilité** [NUBIOLA] p. 1 | « déplace » du même côté, « dédouble » des deux |
| 7 | RV | 4,7 kg contre « moins d’un kilo » | unité complète contre pièces nues | 4,7 contre 3,2 kg (0,9 sans carter ni roulement) |
| 8 | Ventouse | coefficient « jusqu’à 4 à la verticale » | SMC : 4 à plat, 8 à la verticale, « basically avoid this use » [SMC-ZP] p. 13-11-70 et 71. Schmalz : F = (m/μ)·(g + a)·S, S déjà après μ [SCH] | les deux façons de compter, nommées |
| 9 | Variateur | au plafond, « ce que voit le moteur » était la tension **demandée** ; rôle des diodes oublié | moyenne des créneaux : 165 V reçus pour 171 demandés (5 500 tr/min, 8 A), 181 pour 228 (6 000 tr/min, 12 A). Courant de sens contraire : la diode conduit [ONSEMI] fig. 5, p. 75 | la courbe est la moyenne reçue, la tension demandée est en pointillé ; une phrase sur la diode |
| 10 | Répétabilité | « 8 à 15 mm » attribués à la cellule | « between a virtual robot and a real robot », par les tolérances mécaniques et la flexion du robot [ABB-AA] p. 2 | « sans étalonnage du robot » |
| 11 | Frottement | le plus grand écart ratait la pointe (un point par degré) | trop compensé : 31 µm affichés, 37 sur la courbe | maximum de chaque degré |
| 12 à 17 | Ventouse, 2R, frein, moteur, rouleaux croisés | « une centaine de watts » ; labo vertical ouvert depuis une leçon à plat ; arbre à 46 000 tr/min ; force « sur les encoches » ; « garder toute la précision » ; « déflux » | 0,15 à 0,24 kW par CFM à 7 bar [ACEEE] p. 2, soit 146 à 233 W ; 7 et plus : « better service life and other aspects of dynamic performance » [THK-C] p. A18-10 | textes ; le labo s’ouvre à plat depuis sa leçon ; l’essai s’arrête à 6 000 tr/min |

## 2. Audit des fiches de l’inspecteur et des leçons

Seulement ce qui est faux, imprécis ou manquant. Le reste des fiches relues est conforme aux sources.

### 2.1 Fiches (`src/inspecteur/fiches.js`, `meca.js`, `extras.js`)

| Où | Ce qui est écrit | Problème | Correction proposée |
|---|---|---|---|
| `fiches.js:186` | « le rotor tourne 4 fois moins vite que le champ électrique (moteur synchrone) » | **Faux.** Dans une machine synchrone le rotor tourne exactement à la vitesse du champ tournant. C’est la **fréquence électrique** des courants qui vaut p fois la fréquence de rotation (p = 4 paires de pôles). « Champ électrique » n’est pas le bon terme (champ magnétique tournant). | « Les aimants suivent le champ tournant du stator sans jamais glisser (moteur synchrone). Avec 4 paires de pôles, les courants font 4 périodes par tour : 200 Hz à 3 000 tr/min. » |
| `fiches.js:95` | « Pièce critique en fatigue : c’est elle qui fixe la durée de vie du réducteur. » | **Faux** (voir § 1.2) : la durée de vie du catalogue est celle du roulement du générateur d’onde [HD]. | « Pièce critique en fatigue : c’est elle qui fixe les couples à ne pas dépasser. La durée de vie, elle, est celle du roulement souple (7 000 h au couple nominal). » |
| `fiches.js:57` | « la flexspline finit par casser en fatigue si on dépasse ses couples » | Juste. À compléter par l’autre défaillance : le cliquet (saut de dents) sur un choc. | Ajouter : « Sur un choc violent, les dents sautent (cliquet) : le réducteur est alors à remplacer. » |
| `fiches.js:97` | Le roulement souple « supprime le frottement » | Imprécis : il remplace le glissement par du roulement ; il reste un couple à vide (jusqu’à 6,5 N·cm à l’entrée d’un CSF-17 [HD]). | « … et remplace le glissement par un roulement. » |
| `fiches.js:62`, `:214`, `meca.js:4`, `:7`, `fiches.js:40` | 1er étage « 34 → 30 dents », rapport 36,3 | Deux références mélangées (§ 1.3) : rapport et premier étage d’un RV-C à arbre creux (RV-27C : 36,58), couples d’un RV-20E (rapports réels 57 à 161) [NAB, NAB-C]. | Soit RV-C (garder 36,3, arbre creux, moteur décalé, valeurs du RV-27C), soit RV-E (pignon 18, roues 54, rapport 121) ; à reporter dans `interieurs_proceduraux.py`, `meca.js`, `labo_2_rv.js` et `docs/INTERIEURS.md:33`, `:63`. |
| `fiches.js:219`, `:222`, `meca.js:131` | « vilebrequins 40 fois plus vite que la sortie » ; « une broche, soit 1/40 de tour » | Les deux nombres sont justes dans des repères différents (§ 1.3), et le labo dit 1/39 (`labo_2_rv.js:97`). | Une seule formulation partout : « vu du boîtier, le disque recule d’un lobe (1/39 de tour) par tour de vilebrequin ; vu de la sortie, les vilebrequins font 40 tours par tour de sortie ». |
| `fiches.js:18` | « graisse des réducteurs à renouveler tous les 4 ans (15 360 h) » | Le manuel prescrit un **appoint** : 2,7 g (3 ml) sur J1 et J2, 1,8 g (2 ml) sur J3 à J6, graisse Harmonic 4B No.2 [FANUC-MAN]. | « Appoint de graisse des six réducteurs harmoniques tous les 4 ans (15 360 h) : 2 à 3 ml par axe. Piles des codeurs : 4 piles C dans le socle, à changer tous les ans, robot sous tension. » |
| `fiches.js:126` | « son moteur est le plus gros après celui de la base » | Non vérifiable : le manuel ne donne pas les puissances des moteurs. Seul indice : J1 et J2 reçoivent la même quantité de graisse, plus que J3 à J6 [FANUC-MAN]. | « C’est lui qui porte le plus de couple : son réducteur est, avec celui de la base, le plus gros du robot. » |
| `fiches.js:67`, `:68`, `:116`, `:120`, `:230` | Pas de 16 mm ; courroies 16 → 40 dents (× 2,5) | Incompatible avec les 1 800 mm/s du SR-3iA (§ 1.6) [FANUC-SR, THK]. | Si on garde le pas de 16 mm (BNS 1616) : courroie de l’axe 3 proche de 1 : 1. Écrire « (modèle) » à côté des valeurs tant que la construction du SR-3iA n’est pas connue. |
| `fiches.js:22` (SR-3iA) | Conforme à la fiche FANUC | Manquent des chiffres parlants. | Ajouter : masse 19 kg, 1 800 mm/s sur l’axe 3, 3 000 °/s sur l’axe 4, ± 0,004° sur l’axe 4, poussée 150 N, inertie admissible 0,06 kg·m² [FANUC-SR]. |
| `fiches.js:16` (LR Mate) | Conforme au catalogue | Manque : temps et angles d’arrêt, indice de protection. | Ajouter : IP67 ; arrêt par coupure à pleine vitesse : 0,35 s et 82° sur l’axe 1 [FANUC-MAN]. |
| `fiches.js:40`, `:62` (Delta) | « Rapport du réducteur RV (modèle) 36,3 » | Le type de réducteur de l’IRB 360 n’est pas publié dans le manuel : « gearbox » à **huile**, vidange une seule fois après 30 000 h [ABB-MAN]. Le mot « (modèle) » est honnête. | Garder « (modèle) » ; le rapport de 36 reste plausible pour un Delta (§ 4.3). |
| `fiches.js:121` | « une courroie détendue saute une dent » | Juste. Manque l’autre effet : la courroie est un ressort (erreur de position sous effort). | Ajouter : « Elle s’allonge un peu sous l’effort : c’est une souplesse de plus dans l’axe. » |
| `fiches.js:154` | « un éjecteur Venturi crée la dépression » | Juste. | Ajouter l’ordre de grandeur : − 60 à − 88 kPa [SMC, ABB-360]. |
| `extras.js:15` (renvoi conique) | Schéma de principe | Cohérent avec le manuel : moteurs J5 et J6 dans le bras J3 (avant-bras) [FANUC-MAN]. La transmission exacte n’est pas décrite. | Écrire « schéma de principe » ; ajouter le couplage q5 → q6 (§ 3.9). |
| `docs/INTERIEURS.md:17-18` (hors périmètre, pour mémoire) | « 6 axes, axes 1 à 3 : réducteur RV » ; « moteurs à l’arrière de l’avant-bras, arbres creux concentriques » | Vrai des robots moyens et gros. Sur le LR Mate 200iD : six harmoniques, moteurs J5 et J6 **dans** l’avant-bras, après l’axe 4 [FANUC-MAN]. | Ajouter une ligne « Petit 6 axes (LR Mate) ». |

### 2.2 Leçons (`src/app/07_lecons.js`)

Aucune erreur relevée dans les définitions : MGD, MGI, |det J| = L1·L2·|sin θ2|, moindres carrés amortis
J♯ = Jᵀ·(J·Jᵀ + λ²·I)⁻¹, q̇ = J⁺·Ẋ + (I − J⁺·J)·q̇₀, centre du poignet W = P − d6·a, 8 postures, singularité q5 = 0,
cycle 25 / 305 / 25. Ce qui manque pour le niveau visé :

| Manque | Pourquoi | Où l’ajouter |
|---|---|---|
| Singularités d’**épaule** et de **coude** du 6 axes | La leçon ne montre que celle du poignet (q5 = 0) ; les trois forment le déterminant du jacobien (§ 5.8). | Leçon r6, après les 8 postures. |
| **Exactitude** contre **répétabilité** (ISO 9283) | Le ± 0,01 mm des fiches est une répétabilité ; un robot non étalonné se trompe d’environ un millimètre en absolu [nv]. Confusion la plus courante. | Nouvelle leçon courte (r6 ou r2) et labo (§ 6). |
| Statique : τ = Jᵀ·F | Dual du modèle cinématique ; explique pourquoi un bras tendu « tient » un effort sans couple. | Leçon r2, à côté de det J. |
| Ellipse de manipulabilité | Rend visible J, les singularités et la redondance. | Leçons r2 et r3. |
| Dynamique : M(q), couplages, gravité | Aucune leçon ne parle de couples ; les labos s’arrêtent à un axe. | Nouvelle leçon r2 (§ 5.1). |
| Parcours du Delta : 2 leçons seulement | Manquent la fermeture géométrique (3 sphères), les singularités parallèles, le 4e axe télescopique. | Leçons delta. |
| Conventions de Denavit-Hartenberg | Le MGD est donné sans dire la convention ; deux conventions coexistent dans les livres français (§ 5.10). | Encadré de la leçon r6. |

---

## 3. Fiches de référence par organe

Chaque fiche : principe, équations et hypothèses, valeurs de catalogue, défauts réels, géométrie utile pour la 3D.

### 3.1 Servomoteur synchrone à aimants

**Principe.** Stator à encoches portant trois phases, rotor à aimants (en surface ou enterrés). Le variateur impose des
courants sinusoïdaux calés sur la position du rotor (commande vectorielle) : le couple est proportionnel au courant en
quadrature i_q.

**Équations** (repère d-q lié au rotor ; convention « amplitude » de Park, grandeurs crête ; fer non saturé, fcem sinusoïdale) :

- u_d = R·i_d + L_d·di_d/dt − ω_e·L_q·i_q ; u_q = R·i_q + L_q·di_q/dt + ω_e·(L_d·i_d + ψ) ; ω_e = p·Ω
- T = 3/2 · p · [ψ·i_q + (L_d − L_q)·i_d·i_q] ; constante de couple K_t = 3/2 · p · ψ (N·m par ampère crête)
- fcem entre phases, valeur crête : √3 · ω_e · ψ ; limites : i_d² + i_q² ≤ I_max² et u_d² + u_q² ≤ U_dc²/3
- vitesse de base (i_d = 0) : ω_e ≈ U_lim / √(ψ² + (L·I)²) ; au-delà, défluxage : i_d < 0
- thermique : T_eff = √(Σ T_i²·t_i / Σ t_i) ≤ T_nominal

Références : Pillay & Krishnan 1989 ; Krishnan 2010 [nv].

| Modèle | Grandeur | Valeur | Source |
|---|---|---|---|
| Yaskawa SGM7J-04A | puissance · couple nominal · couple maxi | 400 W · 1,27 N·m · 4,46 N·m | [YAS-M] § 4.2.2, p. 4-4 |
| Yaskawa SGM7J-04A | vitesse nominale · maximale | 3 000 · 6 000 tr/min | [YAS-M] p. 4-4 |
| Yaskawa SGM7J-04A | courant nominal · courant maxi instantané | 2,5 A eff. · 9,3 A eff. (soit 3,5 et 13,2 A crête [déduit]) | [YAS-M] p. 4-4 |
| Yaskawa SGM7J-04A | constante de couple | 0,544 N·m/A eff. (soit 0,385 N·m/A crête [déduit]) | [YAS-M] p. 4-4 |
| Yaskawa SGM7J-04A | inertie du rotor · avec frein | 0,486 × 10⁻⁴ · 0,556 × 10⁻⁴ kg·m² | [YAS-M] p. 4-4 |
| Yaskawa SGM7J-04A | puissance massique · accélération angulaire nominale | 33,1 kW/s · 26 100 rad/s² | [YAS-M] p. 4-4 |
| Yaskawa SGM7J-04A | protection · classe thermique | IP67 · B | [YAS-M] p. 4-4 |
| Yaskawa SGM7J-04A | résistance, inductance, constantes de temps | **non publiées** dans le manuel produit | [YAS-M] |
| Kollmorgen AKM24D (même classe, R et L publiées) | couple à l’arrêt · courant · couple de pointe · courant de pointe | 1,41 N·m · 2,21 A eff. · 4,76 N·m · 8,8 A eff. | [KOLL] p. 20 |
| idem | constante de couple · fcem | 0,63 N·m/A eff. · 40,8 V eff./1 000 tr/min | [KOLL] p. 21 |
| idem | résistance · inductance (entre phases) | 9,0 Ω · 18,7 mH (soit L/R ≈ 2,1 ms [déduit]) | [KOLL] p. 21 |
| idem | inertie · frottement statique · amortissement visqueux | 0,27 kg·cm² · 0,01 N·m · 0,0074 N·m par 1 000 tr/min | [KOLL] p. 21 |
| Kollmorgen AKM24E (bobinage le plus proche du SGM7J-04A par sa constante de couple) | K_t · courant à l’arrêt · R · L entre phases | 0,50 N·m/A eff. · 2,79 A eff. · 5,4 Ω · 11,8 mH (par phase, en étoile : 2,7 Ω et 5,9 mH [déduit]) | [KOLL] p. 20-21 |
| Kollmorgen AKM23D | K_t · R · L · inertie | 0,52 N·m/A eff. · 8,8 Ω · 17,3 mH · 0,22 kg·cm² | [KOLL] p. 21 |
| DLR LWR III (moteur sans carcasse RoboDrive) | diamètres · tension · courant maxi | 85, 70, 50 mm · 48 V · 15 A | [DLR] |

**Correction (relecture du manuel Yaskawa, 2026-12-07).** La constante du labo 1 (`phys.js`, `PM.psi = 0,053`, soit
0,318 N·m/A crête) est **17 % sous** la valeur du SGM7J-04A (0,385 N·m/A crête) : le couple nominal de 1,27 N·m est atteint à
3,5 A crête et non à 4 A, et la pointe de 4,46 N·m à 13,2 A crête (`Imax = 12` donne 3,8 N·m). Yaskawa ne publie ni R ni L :
pour ces deux grandeurs, la seule référence relue d’un moteur de même classe est le Kollmorgen AKM24. Les valeurs du labo
(`PM.R = 1,9` Ω et `PM.L = 0,0055` H par phase) sont du bon ordre : l’AKM24E donne 2,7 Ω et 5,9 mH par phase.

**Défauts réels.** Couple de détente (attraction aimants-dents, ppcm(encoches, pôles) périodes par tour) ; ondulation de couple
(harmoniques de fcem, erreurs de mesure des courants) ; saturation (K_t baisse aux forts courants) ; démagnétisation à chaud ;
pertes fer croissant avec la vitesse ; échauffement (classe d’isolation). [nv pour les valeurs]

**Géométrie pour la 3D.** Bobinage concentré : une bobine par dent, têtes de bobines courtes ; isolants d’encoche ; aimants en
tuiles collées et frettées (ou enterrés) ; deux roulements à billes, rondelle élastique de précharge à l’arrière ; frein puis
codeur à l’arrière ; deux connecteurs (puissance et codeur) ; bride carrée avec centrage. Cobots : moteur « sans carcasse »
(stator et rotor en anneaux), grand diamètre, arbre creux.

**Complément du 2026-12-08 : un second servomoteur de 400 W, relu.** Mitsubishi ne publie pas non plus la résistance,
l’inductance ni les constantes de temps ; le Kollmorgen AKM24 [KOLL] reste la seule fiche relue qui les donne.

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Mitsubishi HG-KR43 (200 V, faible inertie) | puissance · couple nominal · couple maximal | 400 W · 1,3 N·m · 4,5 N·m | [MITSU] p. 8 |
| idem | vitesse nominale · maximale · instantanée admissible | 3 000 · 6 000 · 6 900 tr/min | [MITSU] p. 8 |
| idem | courant nominal · maximal | 2,6 A · 9,1 A | [MITSU] p. 8 |
| idem | inertie du rotor (avec frein) · puissance massique | 0,371 × 10⁻⁴ (0,393 × 10⁻⁴) kg·m² · 43,7 kW/s | [MITSU] p. 8 |
| idem | codeur · protection · classe d’isolation · masse | absolu 22 bits (4 194 304 points par tour) · IP65 · 130 (B) · 1,4 kg | [MITSU] p. 8 |
| idem | constante de couple | ≈ 0,50 N·m/A [déduit : 1,3 / 2,6], du même ordre que le SGM7J-04A (0,544) | [déduit] |
| Panasonic MINAS A6 MHMF042L1 (200 V, forte inertie) | puissance · couple nominal · maximal | 400 W · 1,27 N·m · 4,46 N·m | [PANA-A6] p. 13 |
| idem | vitesse nominale · maximale | 3 000 · 6 500 tr/min | [PANA-A6] p. 13 |
| idem | courant nominal · maximal (crête) | 3,8 A · 18,8 A | [PANA-A6] p. 13 |
| idem | inertie du rotor (avec frein) · masse (avec frein) | 0,56 × 10⁻⁴ (0,58 × 10⁻⁴) kg·m² · 1,2 (1,6) kg | [PANA-A6] p. 13 |
| idem | codeur · rapport d’inertie conseillé | 23 bits (8 388 608 points par tour) · charge / rotor ≤ 30 | [PANA-A6] p. 13 |

Troisième fabricant relu (Panasonic, 2026-12-08) : **toujours ni résistance, ni inductance, ni constantes de temps** dans le
tableau des moteurs. Sur trois fiches de 400 W, l’inertie du rotor va de 0,371 à 0,56 × 10⁻⁴ kg·m² (faible ou forte inertie).

### 3.2 Frein de maintien à manque de courant

**Principe.** Des ressorts serrent une armature contre un disque de friction solidaire de l’arbre ; une bobine en 24 V attire
l’armature et libère le disque. Sans courant, le frein serre : c’est un frein de **maintien** (parking), pas de ralentissement.
Variante : frein à aimants permanents (la bobine annule le flux de l’aimant), sans jeu angulaire, très répandu sur les
servomoteurs [nv].

**Équations** (circuit magnétique linéaire) :

- L(x) = L₀·g₀ / (g₀ + x) ; u = R·i + dλ/dt, λ = L(x)·i ; F_mag = λ² / (2·L₀·g₀)
- desserrage quand F_mag > F_ressorts ; resserrage quand F_mag < F_ressorts (hystérésis : le courant de maintien est bien plus
  faible que le courant d’appel)
- couple : T = n_faces · μ · F_ressorts · r_moyen ; arrêt : t = J·Ω / T, énergie dissipée ½·J·Ω²

| Modèle | Grandeur | Valeur | Source |
|---|---|---|---|
| Kendrion Servo Line KS-10006 (à ressorts, taille 06) | couple minimal garanti sur la durée de vie · couple nominal | 3,3 N·m · 4,5 N·m | [KEN-B] p. 8-9 |
| idem | tension · puissance · service | 24 V · 12,7 W · 100 % | [KEN-B] p. 8-9 |
| idem | diamètre · masse · inertie · vitesse maxi (arrêt d’urgence) | 62 mm · 0,5 kg · 0,062 kg·cm² · 8 000 tr/min (4 000) | [KEN-B] p. 8-9 |
| idem | temps de serrage (varistance en parallèle) · temps de desserrage | 12 ms · 65 ms | [KEN-B] p. 8-9 |
| idem | entrefer nominal · jeu angulaire | 0,09 ± 0,02 mm · 1° | [KEN-B] p. 8-9 |
| idem | énergie par arrêt d’urgence · nombre d’arrêts (standard) | 70 J · 500 (soit 35 kJ [déduit]) | [KEN-B] p. 8-9 |
| Kendrion Servo Line, taille 04 | couple mini / nominal · puissance · serrage · desserrage · entrefer | 1,3 / 1,7 N·m · 8,5 W · 20 ms · 35 ms · 0,08 mm | [KEN-B] p. 8-9 |
| Kendrion Servo Line, taille 10 | couple mini / nominal · puissance · énergie · serrage · desserrage · entrefer | 16 / 23 N·m · 20,8 W · 600 J · 40 ms · 145 ms · 0,15 mm | [KEN-B] p. 8-9 |
| Frein intégré du Yaskawa SGM7J-04A | tension · puissance · couple de maintien · bobine | 24 V · 6 W · 1,27 N·m · 96 Ω, 0,25 A | [YAS-M] p. 4-4 |
| idem | temps de desserrage · temps de serrage | 60 ms · 100 ms | [YAS-M] p. 4-4 |
| FANUC LR Mate 200iD, arrêt par coupure (charge et vitesse maxi) | J1 · J2 · J3 | 348 ms, 82,1° · 284 ms, 43,0° · 332 ms, 63,7° | [FANUC-MAN] |
| idem, arrêt contrôlé | J1 · J2 · J3 | 516 ms, 128,4° · 516 ms, 92,0° · 540 ms, 122,7° | [FANUC-MAN] |

Relevés depuis (2026-12-07) : entrefer nominal et temps de serrage et de desserrage, ci-dessus. **Attention** : le 3,3 N·m du
KS-10006 est le couple **minimal garanti**, pas le nominal (4,5 N·m). L’entrefer réel est de 0,08 à 0,15 mm, et non de
« quelques dixièmes » ; `labo_3_frein.js` (`g0 = 1e-4`) est cohérent. Restent non relevés : entrefer maximal d’usure ; freins
Mayr ROBA-servostop et Miki Pulley (non cherchés).

**Défauts réels.** Usure de la garniture (l’entrefer grandit jusqu’à ce que la bobine n’attire plus) ; garniture grasse (couple
divisé) ; nombre d’arrêts d’urgence limité ; desserrage plus lent à basse tension ou bobine chaude ; frein à ressorts : léger jeu
angulaire des cannelures du disque.

**Géométrie pour la 3D.** Empilement, depuis le moteur : flasque, disque à garnitures sur moyeu cannelé, armature (rondelle
d’acier), culasse avec bobine annulaire et ressorts logés dans la culasse, entrefer de quelques dixièmes de millimètre.

**Complément du 2026-12-08 : deux autres gammes de freins de servomoteur, relues.** Définitions de Mayr [MAYR-B] p. 3 : t11,
retard à la retombée ; t1, temps de serrage (de la coupure à 90 % du couple) ; t2, temps de desserrage (de la mise sous tension
à 10 % du couple). Le couple nominal de Mayr est une **limite basse** (tolérance + 75 %).

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Mayr ROBA-servostop Classic, tailles 50 · 60 · 70 · 80 · 90 · 100 · 120 · 140 · 160 | couple de freinage nominal | 1,5 · 3,1 · 5,3 · 7 · 9,8 · 15,5 · 30 · 60 · 100 N·m | [MAYR] p. 4 |
| idem | puissance de la bobine à 20 °C (24 V continu) | 9,5 · 11,7 · 15,1 · 17,8 · 22,2 · 27,7 · 32,4 · 43,0 · 60,5 W | [MAYR] p. 4 |
| idem | vitesse maximale · masse (tailles 50 et 160) | 9 500 à 3 000 tr/min · 0,34 à 6,11 kg | [MAYR] p. 4 |
| idem | inertie du rotor (tailles 50 · 60 · 70) | 2,59 · 5,65 · 11,54 × 10⁻⁶ kg·m² | [MAYR] p. 4 |
| idem | serrage t1, coupure côté continu (tailles 50 à 80 · 90 · 100 · 120 · 140 et 160) | 55 · 65 · 70 · 80 · 90 ms | [MAYR] p. 10 |
| idem | serrage t1, coupure côté alternatif | 340 à 590 ms (six à sept fois plus lent) | [MAYR] p. 10 |
| idem | desserrage t2 (tailles 50 · 60 · 70 · 80 · 90 · 100 · 120 · 140 · 160) | 70 · 75 · 100 · 125 · 150 · 175 · 250 · 300 · 440 ms | [MAYR] p. 10 |
| idem | travail de friction maximal par freinage · nombre de freinages à ce travail | 300 · 325 · 375 · 550 · 900 · 950 · 1 500 · 2 100 · 3 500 J · 2 000 (1 400 puis 1 000 aux vitesses élevées) | [MAYR] p. 10 |
| Mayr ROBA-servostop Cobot (frein mince pour articulation à arbre creux), tailles 40 à 100 | couple nominal · tension | 0,23 à 9 N·m · surexcitation 24 V puis maintien 8 V | [MAYR] p. 8 |
| idem | t1 côté continu · t2 (taille 40) · travail de friction maximal | 15 ms · 25 ms · 25 J | [MAYR] p. 10 |
| Kendrion Servo Slim Line, taille 07 | couple minimal garanti · nominal · puissance | 1,7 N·m · 2,4 N·m · 11,4 W | [KEN-S] p. 8 |
| idem | serrage · desserrage · entrefer nominal | 9 ms · 45 ms (avec varistance) · 0,09 ± 0,02 mm | [KEN-S] p. 8 |
| idem | énergie maximale par arrêt d’urgence · nombre d’arrêts · inertie · masse | 50 J · 200 · 0,09 kg·cm² · 0,32 kg | [KEN-S] p. 8 |
| Kendrion Servo Slim Line, tailles 03 à 12 | plage de couples · entrefers | 0,27 à 11 N·m (minimal garanti) · 0,08 à 0,17 mm | [KEN-S] p. 8 |

**Quatrième gamme, relue le 2026-12-08 : Miki Pulley BXR-LE**, frein mince à ressorts « pour robots », tableau de la page du
fabricant [MIKI] :

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Miki Pulley BXR-015 · 020 · 025 · 035 · 040 · 050-10LE | couple de frottement statique | 0,06 · 0,14 · 0,32 · 0,62 · 1,32 · 3,20 N·m | [MIKI] |
| idem, toutes tailles jusqu’à 040 | bobine en surexcitation (appel) | 24 V · 16,5 W · 0,688 A · 35 Ω | [MIKI] |
| idem | bobine en maintien | 7 V · 1,4 W · 0,200 A | [MIKI] |
| idem | vitesse maximale | 6 000 tr/min | [MIKI] |
| BXR-025 · 040-10LE | temps d’attraction de l’armature (desserrage, sous 24 V) | 0,035 · 0,060 s | [MIKI] |
| idem | temps de retombée de l’armature (serrage, depuis 7 V) | 0,020 · 0,020 s | [MIKI] |
| idem | inertie tournante · masse | 1,96 × 10⁻⁷ · 1,29 × 10⁻⁶ kg·m² · 0,08 · 0,16 kg | [MIKI] |
| idem | travail de freinage admissible par freinage · total | 15 · 87 J · 3 000 · 17 000 J | [MIKI] |

Enseignement : le frein est **appelé sous 24 V puis maintenu sous 7 V** (douze fois moins de puissance : 1,4 W au lieu de
16,5 W). C’est ce que font les freins de robots pour limiter l’échauffement ; le labo du frein n’a qu’une tension.

Lecture [déduit] : sur les quatre gammes relues (Kendrion Servo Line, Kendrion Slim Line, Mayr, Miki Pulley), le serrage
(9 à 90 ms) est plus rapide que le desserrage (25 à 440 ms) quand on coupe côté continu, et l’entrefer est de l’ordre de
**0,1 mm** (entrefer non donné par Miki Pulley).

### 3.3 Codeurs

**Principe.** Optique : disque de verre gravé, réticule fixe, deux signaux en quadrature A = cos(N·θ), B = sin(N·θ) ;
position fine par arc tangente (interpolation) ; pistes absolues en code Gray ou piste pseudo-aléatoire. Magnétique ou inductif :
moins fin, plus robuste, en anneau autour d’un arbre creux (codeur de sortie des cobots).

**Équations.**

- résolution : 2π / (4·N) en comptage de fronts ; 2π / 2ⁿ pour n bits
- interpolation : φ = atan2(B, A) ; un décalage, un écart de gain ou de phase déforme le cercle de Lissajous et crée une erreur
  périodique à 1 ou 2 périodes par trait
- excentricité e d’un disque de diamètre de piste D : Δθ ≈ ± e / (D/2) rad, soit ± 412·e/D secondes d’angle (e en µm, D en mm),
  une période par tour ; deux têtes à 180° l’annulent [REN]
- bruit de vitesse par différence : Δω = pas / T_e

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| FANUC LR Mate 200iD | sauvegarde de la position | 4 piles C dans le socle, 1 an (3 840 h) ; ou 4 piles D externes, 1,5 an | [FANUC-MAN] |
| ABB IRB 360 | sauvegarde | batterie de la carte de mesure, 36 mois ou alerte | [ABB-MAN] |
| DLR LWR III | capteurs par articulation | codeur incrémental côté moteur + capteur absolu côté sortie | [DLR] |
| Renishaw (note sur l’excentricité) | constante | 412,5″ par µm/mm | [REN] (extrait) |
| Yaskawa SGM7J (codeur du servomoteur) | résolution · sauvegarde | 24 bits = 16 777 216 points par tour · absolu avec pile, ou sans pile selon la variante | [YAS-M] |
| Renishaw RESOLUTE (codeur absolu optique, anneau) | principe | une seule piste absolue au pas nominal de 30 µm, lue par imagerie ; position connue dès la mise sous tension, **sans pile** | [REN-R] p. 1-2 |
| idem | résolution · vitesse | jusqu’à 32 bits par tour (26 bits = 0,019″) · 100 m/s, 36 000 tr/min | [REN-R] p. 1, 7-8 |
| idem | erreur de sous-division · bruit | ± 40 nm · < 10 nm eff. | [REN-R] p. 1-2 |
| idem | exactitude à 20 °C | anneau RESA30 : ± 1,9″ (typique, anneau de 550 mm) · anneau REXA30 avec deux têtes : ± 1″ (anneaux ≥ 100 mm) | [REN-R] p. 6 |

**Défauts réels.** Excentricité et voile du disque ; salissure ; perte du compte-tours quand les piles sont vides (il faut
refaire le calage des axes) ; bruit de quantification sur la vitesse.

**Géométrie pour la 3D.** Disque de verre de 30 à 50 mm, piste incrémentale à l’extérieur, pistes absolues vers le centre ;
une DEL d’un côté, réticule et photodiodes de l’autre ; carte ronde ; capot. Codeur de sortie d’un cobot : anneau gradué
collé sur la bride et tête de lecture fixe.

**Complément du 2026-12-08 : codeurs de servomoteur Heidenhain, relus** (brochure *Encoders for Servo Drives*, 11/2019).
Deux façons de compter les tours : un **train d’engrenages** dans le codeur (sans pile), ou un **compteur de tours
sauvegardé par une pile** extérieure.

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Heidenhain ECN 1325 (monotour) · EQN 1337 (multitour), optiques, à roulement propre | positions par tour | 33 554 432 (25 bits) | [HEID] p. 61 |
| Heidenhain EQN 1337 | nombre de tours distingués | 4 096 (12 bits), par engrenages : sans pile | [HEID] p. 47, 61 |
| Heidenhain ECN 1325 / EQN 1337 | exactitude du système | ± 20″ (2 048 traits) ; ± 60″ (512 traits) | [HEID] p. 61 |
| idem | vitesse mécanique admissible | 15 000 tr/min (ECN) · 12 000 tr/min (EQN) | [HEID] p. 61 |
| Heidenhain ECI 1118 · EBI 1135, inductifs, sans roulement | exactitude du système | ± 120″ | [HEID] p. 76-77 |
| Heidenhain EBI 1135 | nombre de tours | 65 536 (16 bits), par compteur de tours sauvegardé par pile | [HEID] p. 76 |
| idem | pile de sauvegarde | 3,6 à 5,25 V ; lithium-chlorure de thionyle 3,6 V, 1 200 mAh conseillée ; durée typique supérieure à neuf ans ; alerte à 2,8 V ± 0,2 V | [HEID] p. 77, 102 |
| Sanyo Denki HA062 (magnétique + optique, sans pile) | comptage des tours | par **engrenages** : trois axes à nombres de dents différents (l’axe principal et deux axes secondaires), un aimant bipolaire lu par un capteur magnétique sur chacun ; les positions relatives des roues donnent le nombre de tours, sans pile | [SANYO-HA] § 3.1, p. 37 |
| idem | résolution par tour · nombre de tours · exactitude | 17 ou 20 bits · 14 ou 16 bits · 50″ ou mieux (version de haute précision) | [SANYO-HA] tableau 1, p. 37 |
| Sanyo Denki PA035 (optique, à pile), pour comparaison | résolution · nombre de tours · exactitude | 17 bits (20 en option) · 16 bits · 600″ ou mieux | [SANYO-HA] tableau 1 |
| Nikon MAR-MX60MFA (multitour sans pile) | résolution par tour · nombre de tours | 20 bits (1 048 576) ; 22, 24 ou 27 bits en option · 16 bits (65 536 tours) | [NIKON-MX] |

Tamagawa (multitour sans pile) : cherché le 2026-12-08, aucun document du fabricant trouvé ; le principe à fil de Wiegand
n’a donc été relu chez aucun fabricant [nv].

### 3.4 Réducteur à onde de déformation (Harmonic Drive)

**Principe.** Trois pièces : générateur d’onde (came elliptique dans un roulement à bagues minces), flexspline (gobelet d’acier
mince à dents extérieures), couronne rigide à dents intérieures, avec 2 dents de plus. La came engrène les dents en deux zones
opposées ; à chaque tour d’entrée, la flexspline recule de 2 dents.

**Équations.**

- couronne fixe, sortie sur la flexspline : rapport −1/R avec R = Z_f / (Z_c − Z_f), sens opposé ; flexspline fixe, sortie sur
  la couronne : 1/(R + 1), même sens [HD]
- torsion sous couple (trois pentes) : φ = T/K1 pour T ≤ T1 ; φ = T1/K1 + (T − T1)/K2 jusqu’à T2 ; puis
  φ = T1/K1 + (T2 − T1)/K2 + (T − T2)/K3 [HD]
- durée de vie : L_h = L_n · (T_r / T_moy)³ · (N_r / N_moy), avec L10 = 7 000 h, N_r = 2 000 tr/min ; couple moyen
  T_moy = ∛(Σ n_i·t_i·|T_i|³ / Σ n_i·t_i) [HD]
- chocs admis au couple de crête momentané : N = 10⁴ / (2 · n/60 · t) [HD]
- erreur cinématique : surtout à 2 périodes par tour d’entrée (Tuttle 1992 [nv])
- poussée axiale sur le générateur d’onde (reprise par les roulements du moteur) : F = 2·(T/D)·0,07·tan 30° pour un
  rapport 50 (32° pour 30, 20° pour 80 et plus), D = taille × 2,54 mm ; exemple du catalogue : 298 N pour 300 N·m sur une taille 32 [HD p. 27]
- conversion : 10⁴ N·m/rad = 2,909 N·m par minute d’angle

| Référence | Nominal · crête répétée · momentané (N·m) | K1 · K2 · K3 (N·m/′) | Ø × longueur, masse (jeu de composants) | Source |
|---|---|---|---|---|
| CSF-14 | n. r. | n. r. | 50 × 28,5 mm, 0,09 kg | [HD] |
| CSF-17-50 | 16 · 34 · 70 | 2,36 · 3,20 · 3,78 | 60 × 32,5 mm, 0,15 kg | [HD] |
| CSF-17-100 | 24 · 54 · 108 | 2,91 · 4,07 · 4,65 | idem | [HD] |
| CSF-20 | n. r. | n. r. | 70 × 33,5 mm, 0,28 kg | [HD] |
| CSF-25 (rapports 80 et plus) | n. r. | 9,0 · 14,5 · 16,6 | 85 × 37 mm, 0,42 kg | [HD] |
| CSF-32-100 | 137 · n. r. · n. r. | 19,5 · 32,0 · 34,9 | 110 × 44 mm, 0,89 kg | [HD] |
| CSF-40-100 | 265 · n. r. · n. r. | 37,8 · 58,2 · 66,9 | 135 × 53 mm, 1,7 kg | [HD] |

Voir aussi le tableau du § 1.2 (taille 17 complète). Profil de dent « S » : jusqu’à 30 % des dents en prise [HD].

**Cinématique interne (animation de l’inspecteur et de l’écorché, 2026-12-09).** Lois codées dans `src/inspecteur/meca.js`
(`mecaOnde`, `mecaCage`), rejouées sur le modèle Blender posé déformé (`outils/modeles/blender/meca_blender.py`, `anneau_souple`) :

- rapports : θ_wg = (N + 1)·θ_cs − N·θ_fs ; couronne fixe : θ_fs = −θ_wg / N, N = 30 ; après un demi-tour du générateur d’onde,
  une dent de la flexspline a reculé d’une dent sur la couronne [TUTTLE] éq. (1.1) p. 20 et fig. 1.3 p. 17 (lues sur l’image)
- flexspline = anneau à fibre neutre **inextensible** (rayon r_n, au milieu de la paroi), ovalisé de w₀ = κ·m·n au grand axe
  (ici κ = 1, m = 0,8, n = (Z_c − Z_f)/2 = 1 : w₀ = 0,8 mm). Point de la fibre à l’angle φ du grand axe :
  déplacement radial w = w₀·cos 2φ, tangentiel v = −(w₀/2)·sin 2φ (dv/dφ = −w : longueur conservée). En crémaillère, la
  trajectoire d’une dent par rapport à la couronne vaut alors x = ½·m·n·(η − κ·sin η), y = κ·m·n·(1 − cos η) avec η = 2φ, ce qui
  est exactement la « moving route » du brevet [HDS-607] (éq. 1) ; avec un déplacement purement radial (atelier jusqu’au
  2026-12-09), la fibre neutre s’allongeait localement de ± w₀/r_n = ± 3,5 %. Contrôlé : allongement maximal < 0,3 % (second
  ordre) avec la loi inextensible (`outils/test_inspecteur_scene.py`, « souple »)
- chaque dent est un solide porté par la fibre neutre et reste normale à celle-ci [DONG] (résumé) : elle tourne de
  β = (v − dw/dφ)/r_n = (3·w₀ / 2·r_n)·sin 2φ (± 3° ici à 45° du grand axe) ; un point de la dent à ρ − r_n de la fibre se déplace
  de v + (ρ − r_n)·β le long de l’anneau [déduit : section droite de Kirchhoff-Love]
- jupe : la flexion décroît linéairement du bord denté (z = 3 mm) au fond (z = 18 mm), le moyeu du fond (r < 16,5 mm) reste
  rigide [déduit ; conicité de la jupe : forme générale du gobelet, catalogue HD fig. 040-1]
- roulement souple : la bague intérieure, frettée sur la came, tourne avec l’entrée ; la bague extérieure, frettée dans la
  flexspline, prend l’ellipse mais sa matière tourne avec la flexspline (même loi d’anneau inextensible) ; le peigne et les
  billes roulent sans glisser entre les deux : ω_cage = ½·[ω_i·(1 − γ) + ω_e·(1 + γ)], γ = D_w·cos α / d_m. Avec une seule bague
  tournante, ω_cage = ½·(1 − γ)·ω (bague intérieure) [SKF-671] ; la forme générale est la superposition des deux cas (roulement
  pur aux deux contacts) [déduit ; Harris & Kotzalas, *Rolling Bearing Analysis* [nv]]. Ici D_w = 4 mm, d_m = 39,68 mm,
  α = 0 : ω_cage = 0,4496·ω_wg + 0,5504·ω_fs = **0,431·ω_wg**. Chaque bille reste ronde, son centre suit l’ellipse.
- écorché de l’atelier : le générateur d’onde y tourne au rapport affiché, plafonné à 8 (§ 5 bis de `docs/INTERIEURS.md`) ; les
  dents n’y sont donc pas en phase avec la couronne (invisible à cette échelle). L’inspecteur, lui, anime au rapport exact 30.

**Défauts réels.** Souplesse (c’est le ressort principal de l’axe) ; hystérésis de 1 à 3′ ; erreur cinématique de 1 à 1,5′ ;
rendement de 65 à 80 %, plus bas à froid et à faible couple ; cliquet sur choc ; usure du roulement souple ; migration de graisse.

**Géométrie pour la 3D.** Came elliptique (écart entre grand et petit axe ≈ 2 modules) ; roulement à billes à bagues minces,
cage en plastique ; accouplement d’Oldham entre le moyeu et la came ; gobelet : paroi mince, fond (diaphragme) et moyeu épais
vissé à la sortie ; couronne : anneau massif à trous de fixation. Dans une unité fermée : roulement à rouleaux croisés en sortie.
Pour un rapport 50 : 100 et 102 dents ; rapport 100 : 200 et 202 dents (module d’environ 0,2 mm sur une taille 17).

### 3.5 Réducteur cycloïdal RV

**Principe.** Deux étages. Premier étage : le pignon d’entrée entraîne 2 ou 3 roues droites, chacune sur un vilebrequin à deux
excentriques opposés. Second étage : les vilebrequins font orbiter deux disques cycloïdaux décalés de 180° dans une couronne
de broches ; les disques ont un lobe de moins que la couronne n’a de broches, et entraînent le porte-satellites (la sortie),
qui porte aussi les deux gros roulements à contact oblique [NAB-P].

**Équations.**

- boîtier fixe, sortie sur le porte-satellites : R = 1 + (Z_roue / Z_pignon) · Z_broches, même sens que l’entrée. Formule
  **confirmée dans la notation du fabricant** : « R = 1 + (Z2/Z1)·Z4 », Z1 dents du pignon d’entrée, Z2 dents des roues, Z3
  dents du disque RV, Z4 nombre de broches, i = 1/R ; « en un tour des vilebrequins, les dents du disque RV avancent d’une
  broche en sens inverse » [NAB-N] p. 6-7.
  Démonstration : vu du porte-satellites, les vilebrequins font Z_broches tours pour un tour de boîtier (en sens inverse de la
  sortie) ; le premier étage multiplie par Z_roue/Z_pignon ; on ajoute 1 tour pour revenir au repère fixe.
- profil du disque (épitrochoïde raccourcie, décalée du rayon r_b des broches) : avec N broches sur un cercle de rayon R_c et
  une excentricité e, x(t) = R_c·cos t − r_b·cos(t + ψ) − e·cos(N·t), y(t) = −R_c·sin t + r_b·sin(t + ψ) + e·sin(N·t),
  ψ = atan[ sin((1 − N)·t) / (R_c/(e·N) − cos((1 − N)·t)) ] (forme usuelle [nv] ; c’est ce que trace déjà le modèle)
- raideur : φ = T/K + jeu perdu ; raideur en torsion = pente b/a de la courbe d’hystérésis ; *lost motion* = angle de torsion
  au milieu de la largeur de l’hystérésis, entre ± 3 % du couple nominal ; jeu (*backlash*) = angle à couple nul [NAB-N] p. 23

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Nabtesco RV-20E | couple nominal · accélération · arrêt d’urgence | 167 · 412 · 833 N·m | [NAB] |
| idem | raideur en torsion · en basculement | 49 · 372 N·m/′ | [NAB] |
| idem | jeu · *lost motion* | < 1′ · < 1′ | [NAB] |
| idem | moment de basculement admissible | 882 N·m | [NAB] |
| idem | rapports | 57 · 81 · 105 · 121 · 141 · 161 | [NAB] |
| idem | masse · vitesse d’entrée admissible | 4,7 kg · 6 000 tr/min (page du RDP-20E, qui est un RV-20E avec bride moteur) | [NAB] |
| Principe (Nabtesco) | part des lobes en contact · hystérésis · surcharge | « presque la moitié » · < 1′ · 500 % du nominal | [NAB-P] |
| Nabtesco RV-27C (arbre creux) | rapport | 36,58 (36,5789474) | [NAB-C] |
| idem | couple nominal · accélération · arrêt d’urgence | 265 · 662 · 1 323 N·m | [NAB-C] |
| idem | raideur en torsion · en basculement · moment admissible | 147 · 1 068 N·m/′ · 980 N·m | [NAB-C] |
| idem | Ø extérieur · masse · vitesse de sortie maxi · entrée | 182 mm · 8,5 kg · 60 tr/min · sur un axe parallèle | [NAB-C] |
| Série RV-C | rapports (10C à 500C) | 27 · 36,58 · 32,54 · 36,75 · 34,86 · 35,62 · 37,34 | [NAB-C] |
| Série RV-C | couples nominaux (10C à 500C) | 98 · 265 · 490 · 980 · 1 961 · 3 136 · 4 900 N·m | [NAB-C] |
| Nabtesco RV-25N (série N, catalogue relu) | rapports | 41 · 81 · 107,66 · 126 · 137 · 164,07 | [NAB-N] p. 7 |
| idem | couple nominal (à 15 tr/min, 6 000 h) · accélération · arrêt d’urgence | 245 · 612 · 1 225 N·m | [NAB-N] p. 9 |
| idem | vitesse de sortie admissible (service 100 % · 40 %) | 57 · 110 tr/min | [NAB-N] p. 9 |
| idem | jeu · *lost motion* · erreur de transmission angulaire | 1,0′ · 1,0′ · 70″ | [NAB-N] p. 9 |
| idem | rendement au démarrage · moment admissible (nominal · instantané) · masse | 80 % · 784 · 1 568 N·m · 3,8 kg | [NAB-N] p. 9 |
| Série RV-N | **nombre de broches Z4** | **40** (RV-25N à RV-160N) · 46 (RV-380N, 500N) · 52 (RV-700N) | [NAB-N] p. 29-30 (lecture de mise en page) |
| RV-25N | couple à vide ramené à la sortie (30 °C, graphique) | ≈ 15 N·m vers 2 tr/min, croissant à peu près linéairement jusqu’à ≈ 120 N·m à 57 tr/min | [NAB-N] p. 34 (lecture de graphique, ± 15 %) |
| RV-25N | rendement au couple nominal (graphique) | ≈ 86 % à 15 tr/min · ≈ 78 % à 30 tr/min · ≈ 67 % à 60 tr/min ; bien plus bas à faible couple | [NAB-N] p. 36 (lecture de graphique) |

Les six rapports du RV-20E donnent (R − 1)/40 = 1,4 · 2 · 2,6 · 3 · 3,5 · 4 : cohérent avec 40 broches et un premier étage
réducteur [déduit pour le RV-20E ; **40 broches est lu** pour la série N de taille voisine, RV-25N à RV-160N, [NAB-N]]. Pour le RV-27C, 36,5789 = 1 + 676/19 :
compatible par exemple avec 52 broches, un pignon central de 38 dents et des roues de 26 dents [déduit, une décomposition
possible parmi d’autres] : dans la série C, le grand pignon central creux **multiplie**, et c’est le pignon d’attaque du
moteur, à côté, qui apporte la réduction manquante.

**Défauts réels.** Ondulation de couple et de vitesse à la fréquence de passage des lobes ; frottement visqueux fort à froid ;
masse ; usure (teneur en fer de la graisse). **Rendement : correction.** « 80 à 90 % » n’est vrai qu’au couple nominal et à
basse vitesse (RV-25N : ≈ 86 % à 15 tr/min) ; il tombe vers 67 % à 60 tr/min et bien plus bas à faible charge, parce que le
couple à vide ramené à la sortie atteint ≈ 120 N·m à 57 tr/min, soit la moitié du couple nominal [NAB-N] p. 34-36. La
constante `eta: 0.85` de `labo_2_rv.js` ne vaut donc qu’autour du point nominal.

**Géométrie pour la 3D.** RV-E : pignon d’entrée **petit** dans l’axe, roues **grandes**. RV-C : grand pignon central
**creux**, roues plus petites, pignon d’attaque du moteur sur le côté (le modèle actuel a les dents d’un RV-C et le moteur
dans l’axe d’un RV-E). Dans les deux cas : vilebrequins à deux cames
opposées sur roulements à aiguilles, tenus par des roulements coniques dans les deux flasques du porte-satellites ; disques
percés de trous pour les vilebrequins et pour les colonnes du porte-satellites ; broches cylindriques libres dans des demi-lunes
du boîtier ; deux roulements à contact oblique de grand diamètre ; arbre creux sur les versions « C ».

**Complément du 2026-12-08 : catalogue général officiel de Nabtesco, relu** (la page du site nabtesco.de qui portait les
catalogues RV-E et RV-C répond toujours 404 ; le catalogue général, lui, est servi par nabtesco.de).

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Nabtesco RV-20E | rapports standard | 57 · 81 · 105 · 121 · 141 · 161 | [NAB-G] p. 16 |
| idem | couple nominal · couple maximal momentané · vitesse de sortie nominale | 167 N·m · 833 N·m · 15 tr/min | [NAB-G] p. 16 |
| idem | jeu / *lost motion* · moment admissible · effort axial admissible · masse | 1 / 1 minute d’angle · 882 N·m · 3 920 N · 4,7 kg | [NAB-G] p. 16 |
| Nabtesco RV-6E · RV-40E · RV-80E | couple nominal · masse | 58 · 412 · 784 N·m · 2,5 · 9,3 · 13,1 kg | [NAB-G] p. 16 |
| Série RV-E | durée de vie nominale | 6 000 h | [NAB-G] p. 16 |
| Série RV-E | nombre de broches | **toujours non publié** dans ce catalogue ; 40 broches (valeur lue pour la série N) est compatible avec tous les rapports standard du RV-20E : (R − 1)/40 = 1,4 · 2 · 2,6 · 3 · 3,5 · 4 | [déduit] de [NAB-G] et [NAB-N] |

### 3.6 Vis à billes cannelée

**Principe.** Une seule tige porte une gorge hélicoïdale et des cannelures droites qui se croisent. Deux écrous à billes,
chacun dans son roulement d’appui : l’écrou de vis (hélice) et l’écrou de cannelure (rotation). Écrou de vis seul : la tige
monte. Écrou de cannelure seul : elle tourne **et** se visse dans l’écrou de vis, donc monte aussi. Les deux ensemble :
rotation pure [THK].

**Équations.**

- z = p · (θ_vis − θ_cannelure) / 2π ; q4 = θ_cannelure
- angle d’hélice : tan λ = p / (π·d_p) ; couple pour pousser F : T = F·(d_p/2)·tan(λ + ρ), ρ = atan μ
- rendement direct η = tan λ / tan(λ + ρ) ; inverse η′ = tan(λ − ρ) / tan λ ; sans frottement T = F·p / 2π
- durée de vie d’une vis à billes : L = (C_a / F_a)³ × 10⁶ tours [nv : formule ISO 3408 non relue]

| Modèle THK | Ø tige · alésage · pas · Ø primitif | Charge dynamique C_a · statique C_0a (vis) | Vitesse maxi | Source |
|---|---|---|---|---|
| BNS 1616 | 16 · 11 · 16 · 16,65 mm | 3,9 · 7,2 kN | 4 200 tr/min | [THK] |
| BNS 2020 | 20 · 14 · 20 · 20,75 mm | 6,1 kN · n. r. | 3 370 tr/min | [THK] |
| BNS 2525 | 25 · n. r. · 25 mm | n. r. | n. r. | [THK] |
| BNS 1616V · 2020V · 2525V (compactes) | — | — | 5 000 · 4 810 · 3 940 tr/min | [THK] |
| Cannelure du 1616 | charge C 7,1 kN, couple de base 31,4 N·m | — | — | [THK] |

Avec p = d : λ = atan(16 / (π × 16,65)) = 17° : hélice très ouverte, vis réversible (il faut un frein).

**Défauts réels.** Pas de précharge sur ces modèles : léger jeu axial et angulaire ; flexion de la tige sortie (porte-à-faux
de 200 mm) ; précision de pas C5 ou C7 ; vitesse limitée par la recirculation des billes (DN) ; graissage de la tige.

**Géométrie pour la 3D.** Tige creuse (câbles et tuyau de vide dedans) ; gorge hélicoïdale à pas égal au diamètre, croisée par
2 ou 3 cannelures ; chaque écrou tourne dans un roulement d’appui intégré et porte une poulie crantée ; butées en caoutchouc
en haut et en bas.

### 3.7 Courroie crantée

**Principe.** Transmission synchrone : les dents de la courroie engrènent dans celles des poulies, le rapport est exact
(Z2/Z1), sans glissement. Âme en fibres de verre, d’aramide ou d’acier, dents en polyuréthane ou en néoprène.

**Équations** [déduit de la mécanique ; formules et valeurs de catalogue relues le 2026-12-07 : bloc « Valeurs relues » plus bas]

- diamètre primitif d’une poulie : d = p·Z / π ; rapport Z2/Z1 ; entraxe et longueur : L ≈ 2·C + π·(d1 + d2)/2 + (d2 − d1)²/(4·C)
- effort utile : T_e = 2·C_moteur / d1 ; brins : T_tendu = T_0 + T_e/2, T_mou = T_0 − T_e/2 (courroie élastique, T_0 = tension
  de pose) ; le brin mou se détend quand T_e = 2·T_0 : la courroie peut sauter une dent
- règle Gates Mectrol (courroies polyuréthane) : tension du brin mou T_mou = (0,1 à 0,3) · T_e ; tension de pose
  T_i = T_mou + T_e·L1/L ; raideur d’un positionneur linéaire k = c_sp·b·L / (L1·L2) [GATES-M] p. 5-7
- règle Gates (courroies PowerGrip) : T_e = T_tendu − T_mou = 2·Q/d (Q couple, d diamètre primitif) ; pour un rapport de
  tensions de 8 : T_tendu = 2,286·Q/d, T_mou = 0,285·Q/d ; tension statique par brin
  T_st = 1,21·Q/d + M·S² (livres ; Q en lb·in, d en pouces, S = vitesse de courroie en pieds/min divisée par 1 000), soit
  ≈ 0,6·T_e par brin ; force centrifuge T_c = M·PD²·n²/(16,2 × 10⁶) [GATES-L] p. 64-66 et 104 imprimées
- raideur d’un brin : k = E·A / L ; écart angulaire sous charge : Δθ = T_e / (k·d/2) ; résonance avec l’inertie menée ;
  Gates : allongement = longueur du brin × effort / module [GATES-T]
- mesure de la tension par la fréquence du brin (corde vibrante) : f = (1 / 2L)·√(T / m), m = masse par mètre ; forme du
  tensiomètre sonique Gates : T = 4·M·W·S²·f² × 10⁻⁹ (N ; M en g/m par mm de largeur, W largeur en mm, S brin en mm, f en Hz) ;
  la raideur en flexion de la courroie fait lire un peu trop haut [GATES-S] p. 10-11

**Valeurs relues** (Gates PowerGrip GT3 et HTD, âme en fibre de verre ; conversions 1 lb = 4,448 N [déduit]) :

| Courroie | Masse linéique | Effort pour 0,1 % d’allongement, donc E·A | Tension de travail admissible | Rupture | Tension statique par brin (cas général) | Source |
|---|---|---|---|---|---|---|
| GT3 3 mm, largeur 6 mm | 2,8 g/m par mm, soit 16,8 g/m | 26,7 N, soit E·A ≈ 26,7 kN | 205 à 240 N (16 à 45 dents) | 1 023 N | 62 N | [GATES-L] tableaux 6 et 8, [GATES-S] |
| GT3 3 mm, largeur 9 mm | 25,2 g/m | 39,6 N, soit 39,6 kN | 338 à 396 N | 1 535 N | 107 N | idem |
| GT3 3 mm, largeur 15 mm | 42 g/m | 73,4 N, soit 73,4 kN | 627 à 734 N | 2 847 N | 191 N | idem |
| GT3 5 mm, largeur 9 mm | 4,1 g/m par mm, soit 36,9 g/m | 122 N, soit 122 kN | 329 à 503 N | 3 158 N | 120 N | idem |
| GT3 5 mm, largeur 15 mm | 61,5 g/m | 226 N, soit 226 kN | 614 à 934 N | 5 849 N | 222 N | idem |
| HTD 3 mm, largeur 6 mm | 2,4 g/m par mm, soit 14,4 g/m | 31,1 N, soit 31,1 kN | 80 à 111 N | 1 023 N | — | idem |
| HTD 5 mm, largeur 9 mm | 3,9 g/m par mm, soit 35,1 g/m | 122 N, soit 122 kN | 191 à 271 N | 3 158 N | — | idem |

Autres valeurs lues : module en traction par pouce de largeur 30 000 lb (3 mm) et 86 000 lb (5 mm), soit ≈ 5,25 et 15,1 kN par
mm de largeur [GATES-T] (recoupe le tableau ci-dessus à 5 % près) ; entraînements de positionnement : tension du tableau 8
× 1,5 à 2, coefficient de service 1,5 à 2 ; une courroie rodée garde 0,7 à 0,8 fois la tension de pose ; **au moins 6 dents en
prise**, sinon couple transmissible × 0,8 (5 dents), 0,6 (4), 0,4 (3) ; erreurs de positionnement : allongement de l’âme, jeu
dent-poulie, flexion des dents [GATES-L] p. 63-66, 104. Continental et Optibelt : non cherchés.

**Signe du retard (labo, corrigé le 2026-12-23).** Quand le moteur tire (C > 0), le brin tendu s’allonge et la poulie menée est en retard : Δθ = T_e / (2·k·r₂) > 0.
Le labo affichait ce « retard » avec le signe moins ; il écrit maintenant « Retard » ou « Avance » (couple inversé) et une valeur positive.

**Défauts réels.** Souplesse et hystérésis ; jeu entre dents et poulie ; effet de polygone (petites poulies) ; saut de dent si
la tension est trop faible ou sur un choc ; vieillissement ; bruit à haute vitesse.

**Géométrie pour la 3D.** Profils courants : trapézoïdal (T, XL), curviligne (HTD, GT) ; pas de 2, 3, 5 ou 8 mm [GATES-L] ; flasques
sur la petite poulie ; tendeur ou moteur sur lumières ; au moins 6 dents en prise sur la petite poulie [GATES-L] p. 104.

### 3.8 Roulement à rouleaux croisés

**Principe.** Une seule rangée de rouleaux cylindriques, alternativement croisés à 90° dans une gorge en V : un seul roulement
reprend l’effort radial, l’effort axial dans les deux sens et le moment de basculement. C’est le palier de sortie des unités
Harmonic Drive (« the inner race of the bearing forms the output flange ») et des articulations de cobots [HD, DLR].

**Équations.**

- moment appliqué : M = F_r·(L_r + R) + F_a·L_a (bras de levier mesurés depuis le centre du roulement) [HD, notation du catalogue des unités ; non retrouvée dans le catalogue THK]
- basculement : θ = M / K_m
- durée de vie : L = (f_T·C / (f_W·P_C))^(10/3) × 10⁶ tours, f_W = 1 à 1,2 (sans choc), 1,2 à 1,5, 1,5 à 3 (chocs forts)
  [THK-C] p. A18-8
- charge dynamique équivalente : P_C = X·(F_r + 2M/d_p) + Y·F_a, avec X = 1, Y = 0,45 si F_a/(F_r + 2M/d_p) ≤ 1,5 ; sinon
  X = 0,67, Y = 0,67 (d_p = diamètre primitif des rouleaux) [THK-C] p. A18-9
- sécurité statique : f_S = C_0 / P_0 avec P_0 = F_r + 2M/d_p + 0,44·F_a ; f_S de 1 à 2 en service normal, 2 à 3 avec chocs ;
  THK conseille 7 et plus pour garder les performances dynamiques ; moment statique admissible M_0 = C_0·d_p/2 [THK-C] p. A18-10, A18-11
- rigidité : 3 à 4 fois celle d’une paire de roulements à billes à contact oblique de même encombrement [THK-C] p. A18-3

| Unité Harmonic Drive | Ø primitif | C dynamique · C_0 statique | Moment admissible | Raideur en basculement | Source |
|---|---|---|---|---|---|
| Taille 14 | 35 mm | 4,74 · 6,07 kN | 41 N·m | 4,38 × 10⁴ N·m/rad (12,7 N·m/′) | [HD] |
| Taille 17 | 42,5 mm | 5,29 · 7,55 kN | 64 N·m | 7,75 × 10⁴ (22,5 N·m/′) | [HD] |
| Taille 20 | 50 mm | 5,78 · 9,00 kN | 91 N·m | 12,8 × 10⁴ (37 N·m/′) | [HD] |
| Taille 25 | 62 mm | 9,60 · 15,1 kN | 156 N·m | 24,2 × 10⁴ (70 N·m/′) | [HD] |
| Taille 32 | 80 mm | 15,0 · 25,0 kN | 313 N·m | 53,9 × 10⁴ (157 N·m/′) | [HD] |
| Taille 40 | 96 mm | 21,3 · 36,5 kN | 450 N·m | 91,0 × 10⁴ (265 N·m/′) | [HD] |

Exemple [déduit] : 3 kg tenus à 0,3 m d’une unité de taille 17 : M = 8,8 N·m, basculement 0,39′, soit 34 µm en bout.

Roulements seuls (THK, catalogue général relu [THK-C]) :

| Roulement | d · D · B · d_p (mm) | C · C_0 | Masse | Couple de démarrage | Source |
|---|---|---|---|---|---|
| RU42 (bagues monoblocs, trous de fixation) | 20 · 70 · 12 · 41,5 | 7,35 · 8,35 kN | 0,29 kg | 0,1 à 0,5 N·m | p. A18-17, A18-20 |
| RU66 | 35 · 95 · 15 · 66 | 17,5 · 22,3 kN | 0,62 kg | 0,3 à 2,2 N·m | idem |
| RU85 | 55 · 120 · 15 · 85 | 20,3 · 29,5 kN | 1,0 kg | 0,4 à 3 N·m | idem |
| RU124 | 80 · 165 · 22 · 124 | 33,1 · 50,9 kN | 2,6 kg | 1 à 6 N·m | idem |
| RB3010 (bague extérieure en deux moitiés) | 30 · 55 · 10 · 41,5 | 7,35 · 8,36 kN | 0,12 kg | — | p. A18-22 |
| RB5013 | 50 · 80 · 13 · 64 | 16,7 · 20,9 kN | 0,27 kg | — | p. A18-22 |

Faux-rond des RU42 à RU85 : bague intérieure 4 / 3 / 2,5 µm et bague extérieure 8 / 5 / 4 µm en classes P5 / P4 / P2
(p. A18-12). Raideur en basculement du RB5013 : ≈ 22 N·m pour 10⁻⁴ rad, soit ≈ 2,2 × 10⁵ N·m/rad (lecture du diagramme
p. A18-18, ± 15 %) : cohérent avec l’unité Harmonic Drive de taille 25 (24,2 × 10⁴ N·m/rad, Ø primitif 62 mm). Vérification
croisée [déduit] : M_0 = C_0·d_p/2 donne 173 N·m pour le RU42, à comparer aux 64 N·m admissibles de l’unité de taille 17 de
même diamètre primitif (marge de 2,7). IKO CRB : non cherché.

**Défauts réels.** Frottement plus fort qu’un roulement à billes (précharge) ; sensible au défaut de planéité des faces
d’appui ; raideur en basculement limitée par le diamètre.

**Géométrie pour la 3D.** Bague extérieure souvent en deux moitiés, bague intérieure monobloc (ou l’inverse) ; rouleaux de
longueur un peu inférieure au diamètre, séparés par des entretoises en plastique ; section carrée très petite devant le
diamètre (roulement « à section mince » sur le DLR LWR III [DLR]).

**Complément du 2026-12-08 : second fabricant, lu en partie.** IKO, catalogue *Crossed Roller Bearings* (copie d’un
distributeur) [IKO] : mêmes familles que THK (bagues monoblocs « haute rigidité » CRBH, type standard CRB / CRBC, types
minces). CRBHV 3010 A : 30 × 55 × 10 mm, 0,12 kg ; CRBHV 5013 A : 50 × 80 × 13 mm, 0,29 kg (dimensions et masses lues sur
l’image du tableau, p. 8). Les charges de base n’ont pas pu être relevées sûrement (colonnes mêlées à l’extraction) et
aucune raideur en basculement n’est donnée : les valeurs de [THK-C] et de [HD] restent la référence.

### 3.9 Renvoi conique et poignet à arbres concentriques

**Principe.** Pour garder les moteurs loin du poignet, le mouvement passe par des arbres le long de l’avant-bras, puis tourne
à 90° par des pignons coniques pour traverser l’axe 5. Sur les robots moyens et gros : trois moteurs à l’arrière de
l’avant-bras et trois arbres creux concentriques (brevets cités dans `INTERIEURS.md`). Sur le LR Mate 200iD : moteurs J5 et
J6 dans l’avant-bras, donc après l’axe 4 [FANUC-MAN] ; la suite de la transmission (courroies, renvoi conique) n’est pas
décrite dans le manuel.

**Équations** [déduit ; cinématique générale, pas la construction d’un robot précis]

- couple conique à 90° : rapport Z2/Z1 ; demi-angles des cônes primitifs tan δ1 = Z1/Z2, δ2 = 90° − δ1
- couplage : si l’arbre de l’axe 6 traverse l’axe 5 par un couple conique, tourner l’axe 5 fait rouler le pignon mené sur le
  pignon menant. Moteur 6 arrêté, la bride tourne de ± (Z1/Z2)·q5 (divisé par le rapport du réducteur placé après).
  Le contrôleur compense : θ_m6 = N6·(q6 ∓ k·q5). Avec trois arbres concentriques, la matrice qui relie les moteurs aux
  articulations est triangulaire : q4 agit sur q5 et q6, q5 agit sur q6.

**Valeurs relues** (KHK, *Gear Technical Reference* [KHK]) : rendement théorique d’un couple conique droit ou spiral
**98,0 à 99,0 %**, hors pertes des roulements et du lubrifiant (tableau 1.1, p. 3 du PDF) ; jeux (tableau 6.3, p. 57 du PDF) :
jeu circonférentiel j_t = j_n / (cos α_n · cos β_m), jeu angulaire j_θ = 360°·j_t / (π·d), jeu axial
j_x = j_n / (2·sin α_n·sin δ) ; le jeu se règle en déplaçant la cote de montage avec des cales. Exemples du tableau, module 2,
α_n = 20°, j_n = 0,150 mm : denture droite 20 / 20 dents (d = 40 mm, δ = 45°) : j_t = 0,160 mm, j_θ = 0,457°, j_x = 0,310 mm ;
denture spirale 20 / 40 dents, β_m = 35° (d = 40 et 80 mm, δ = 26°34′ et 63°26′) : j_t = 0,195 mm, j_θ = 0,558° et 0,279°,
j_x = 0,490 et 0,245 mm. Ce sont des exemples de calcul d’engrenages du commerce : un poignet de robot est réglé bien plus
serré (valeur non publiée).

**Défauts réels.** Jeu des pignons coniques (réglé par cales) ; bruit ; erreur de couplage si la compensation est mal
identifiée ; souplesse en torsion des arbres longs.

**Géométrie pour la 3D.** Pignons coniques à denture spirale ou hypoïdes, sommets des cônes au point W où se coupent les
axes 4, 5 et 6 ; arbres creux pour les câbles ; petit réducteur harmonique dans la tête pour l’axe 6 et sur le côté pour l’axe 5.

### 3.10 Variateur et bus continu

**Principe.** Redresseur (diodes) → condensateurs du bus continu → un onduleur à six transistors par axe, commandé en
modulation de largeur d’impulsions. La boucle de courant règle i_d et i_q ; en freinage, l’énergie remonte au bus et finit
dans une résistance (ou vers les autres axes, qui partagent le même bus).

**Équations.**

- bus : U_dc ≈ √2 · U_réseau entre phases (230 V → 325 V ; 400 V → 565 V)
- tension de phase : u_U = U_dc·(S_U − (S_U + S_V + S_W)/3) ; amplitude maximale U_dc/2 (sinus), U_dc/√3 (harmonique 3 ou
  modulation vectorielle)
- ondulation de courant : ΔI ≈ U_dc / (8·L·f_d) dans le pire cas d’un bras de pont [nv]
- pertes : conduction ≈ V_CE·I ; commutation ≈ f_d·(E_on + E_off) par transistor
- énergie de freinage : ½·J·Ω² − pertes ; élévation de la tension du bus : ½·C·(U₂² − U₁²)
- temps mort t_m : erreur de tension moyenne ≈ U_dc·t_m·f_d, du signe du courant (distorsion au passage par zéro) [nv]

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| DLR LWR III | bus · courant maxi · découpage | 48 V · 15 A · 40 kHz | [DLR] |
| DLR LWR III | boucle moteur · boucle d’articulation | 25 µs · 330 µs | [DLR] |
| ABB IRB 360 | puissance moyenne en cycle type | 0,477 kW | [ABB-360] |

**Défauts réels.** Temps mort ; ondulation de courant (bruit, pertes) ; échauffement des transistors ; surtension du bus au
freinage ; perturbations électromagnétiques (câbles blindés, filtres).

**Fonctions de sécurité** (IEC 61800-5-2 [nv]) : STO (suppression sûre du couple, arrêt de catégorie 0), SS1 (arrêt contrôlé
puis STO, catégorie 1), SS2 et SOS (arrêt maintenu sous asservissement, catégorie 2), SLS (vitesse limitée sûre).
Catégories d’arrêt de l’IEC 60204-1, **relues dans le guide SICK** [SICK] p. 39 (reprise, texte de la norme non ouvert) :
catégorie 0 = arrêt non contrôlé par coupure immédiate de l’énergie des actionneurs ; catégorie 1 = arrêt contrôlé, l’énergie
restant disponible pour l’obtenir, puis coupée une fois l’arrêt obtenu ; catégorie 2 = arrêt contrôlé, l’énergie restant
disponible ; un arrêt de catégorie 0 doit toujours exister ; l’arrêt d’urgence est de catégorie 0 ou 1.

**Correspondance avec l’IEC 61800-5-2, relue le 2026-12-08 par des reprises** (le texte de la norme reste payant ; l’aperçu
officiel de la 2ᵉ édition, 2016, ne donne que le sommaire, l’avant-propos et le domaine d’application [IEC61800-P] : § 4.2.3
« Fonctions d’arrêt », § 4.2.4 « Fonctions de contrôle », § 4.2.5 « Commande sûre des freins (SBC) ») :

| Fonction | Définition reprise | Catégorie d’arrêt (IEC 60204-1) | Source |
|---|---|---|---|
| STO, suppression sûre du couple | « empêche qu’une énergie capable de produire un effort soit fournie au moteur » : le moteur part en roue libre, ou est retenu par un frein mécanique | 0 (arrêt non contrôlé) | [TUV-61800] vues 18-19 (citation de la norme) ; [ABB-FS] |
| SS1, arrêt sûr 1 (variante SS1-t) | « déclenche la décélération du moteur et exécute la fonction STO après une temporisation propre à l’application » ; variante à rampe surveillée : STO quand l’arrêt est atteint | 1 (arrêt contrôlé puis coupure) | [TUV-61800] vues 23, 25 ; [ABB-FS] |
| SS2, SOS, SLS | cités comme fonctions d’arrêt (SS2) et de surveillance de position ou de vitesse (SOS, SLS) ; définitions non relevées | 2 pour SS2 [nv] | [TUV-61800] vue 16 |
| SBC, commande sûre du frein | sortie sûre pilotant un frein extérieur ; s’emploie toujours avec STO | — | [ABB-FS] ; [IEC61800-P] sommaire |

Conséquence pour le labo 6 (déjà notée au § 1.7) : STO ne freine pas ; l’arrêt d’urgence « qui freine » est un SS1.

**Géométrie pour la 3D.** Module de puissance sur radiateur à ailettes, condensateurs électrolytiques cylindriques du bus,
résistance de freinage (boîtier à ailettes), carte de commande, capteurs de courant sur deux phases, borniers moteur.

### 3.11 Armoire de commande

**Principe** [nv : aucun document de baie relu]. Sectionneur et filtre, alimentation de puissance (redresseur, bus), un
amplificateur pour six axes, carte principale (calcul de trajectoire, interpolation toutes les quelques millisecondes), carte
d’entrées-sorties et bus de terrain, alimentation 24 V, chaîne d’arrêt d’urgence à deux canaux, commande des freins,
résistance de freinage, ventilation ; pupitre d’apprentissage avec arrêt d’urgence et dispositif de validation à trois positions.

**Ce qui est vérifié.** Les fonctions de sécurité d’un robot collaboratif doivent atteindre la catégorie 3, niveau de
performance d (EN ISO 13849-1) [DGUV]. Le LR Mate 200iD distingue l’arrêt par coupure de puissance et l’arrêt contrôlé
[FANUC-MAN].

**Complément du 2026-12-08 : ce que veulent dire « PL d » et « catégorie 3 »** (EN ISO 13849-1:2015, texte payant non
ouvert ; relu dans le rapport public de l’institut IFA de la DGUV qui l’explique [IFA-2017]) :

| Notion | Valeur | Source |
|---|---|---|
| Niveau de performance PL a · b · c · d · e : probabilité moyenne de défaillance dangereuse par heure | 10⁻⁵ à 10⁻⁴ · 3 × 10⁻⁶ à 10⁻⁵ · 10⁻⁶ à 3 × 10⁻⁶ · 10⁻⁷ à 10⁻⁶ · 10⁻⁸ à 10⁻⁷ | [IFA-2017] tableau 6.1, p. 40 |
| Catégorie 3 | principes de sécurité éprouvés ; **un défaut unique ne fait pas perdre la fonction de sécurité** ; il est détecté, quand c’est raisonnablement faisable, au plus tard à la sollicitation suivante ; réalisée le plus souvent en deux canaux | [IFA-2017] § 6.2.6, p. 53 |
| Durée moyenne avant défaillance dangereuse de chaque canal (MTTF_D) | faible : 3 à 10 ans ; moyenne : 10 à 30 ans ; élevée : 30 à 100 ans (plafond de 100 ans par canal, 2 500 ans en catégorie 4) | [IFA-2017] p. 57 |
| Grandeurs qui fixent le PL atteint | catégorie (architecture), MTTF_D, couverture moyenne du diagnostic DC_avg, mesures contre les défaillances de cause commune | [IFA-2017] § 6, p. 40-61 |

Robots industriels (ISO 10218-1 et -2:2011, textes payants non ouverts ; reprise officielle : manuel technique de l’OSHA,
qui précise que l’ANSI/RIA R15.06-2012 en est l’adoption américaine, et le RIA TR R15.606-2016 celle de l’ISO/TS 15066)
[OSHA-OTM] : en mode manuel (apprentissage, « T1 »), vitesse réduite **inférieure ou égale à 250 mm/s** avec dispositif de
validation ; quatre techniques de collaboration (arrêt surveillé de sécurité, guidage manuel, contrôle de la vitesse et de la
distance, limitation de la puissance et de la force) ; pour la limitation de puissance et de force, les limites de contact
quasi statique et transitoire sont fixées par l’appréciation du risque.

**Pour la 3D.** Ne pas inventer la disposition d’une baie précise : rester sur un schéma fonctionnel.

### 3.12 Capteur de couple d’articulation

**Principe.** Une pièce élastique calibrée (moyeu à rayons) entre la sortie du réducteur et le bras ; des jauges de
déformation en pont complet mesurent le couple transmis. Autre solution, sans capteur : deux codeurs de part et d’autre du
réducteur, le réducteur servant de ressort.

**Équations.**

- pont complet de jauges : V_s / V_alim = k_j · ε (4 jauges actives, facteur de jauge k_j ≈ 2) ; τ = S · V_s après étalonnage [nv]
- double codeur : τ ≈ K·(θ_moteur/N − q), à l’hystérésis près (§ 1.2)
- modèle d’articulation souple avec mesure du couple : τ_J = K·(θ − q) ; retour de couple
  τ_m = K_T·(τ_d − τ_J) + … : le moteur paraît plus léger (Albu-Schäffer et al. 2007 [nv])

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| DLR LWR III | étendues de mesure | ± 165 N·m (axes 1, 2) · ± 70 (axes 3 à 5) · ± 30 (axes 6, 7) | [DLR] |
| DLR LWR III | réducteurs · couples maxi | Harmonic Drive 1:160 (axe 5 : 1:100) · 200, 100, 40 N·m | [DLR] |
| DLR LWR III | vitesse articulaire maxi | 1,9 rad/s | [DLR] |
| DLR LWR III | masse · charge | 14 kg · 14 kg | [DLR] (extrait) |
| Universal Robots UR5e, capteur d’effort à la bride (6 composantes) | étendue · précision · exactitude en force | ± 50 N · ± 3,5 N · ± 4,0 N | [UR5E] |
| idem | étendue · précision · exactitude en couple | ± 10 N·m · ± 0,2 N·m · ± 0,3 N·m | [UR5E] |
| idem | charge · rayon · masse · répétabilité ISO 9283 · vitesses articulaires | 5 kg · 850 mm · 20,6 kg · ± 0,03 mm · ± 180 °/s | [UR5E] |
| idem | sécurité | 17 fonctions de sécurité réglables ; EN ISO 13849-1, PL d, catégorie 3 ; EN ISO 10218-1 | [UR5E] |

Note : le UR5e mesure l’effort **à la bride** (un capteur à 6 composantes), et non le couple de chaque articulation comme le
DLR LWR III ou le KUKA iiwa (fiches iiwa et Franka : non ouvertes).

**Défauts réels.** Dérive thermique du zéro ; diaphonie (le capteur sent aussi les moments de flexion) ; il ajoute une
souplesse ; bruit ; il ne voit pas le frottement du réducteur (c’est son avantage) mais il voit l’inertie du bras.

**Géométrie pour la 3D.** Disque à 4 rayons entre un moyeu et une couronne, jauges collées sur les flancs des rayons, petite
carte d’amplification, placé entre la flexspline (ou la bride de sortie) et le carter du bras suivant.

**Complément du 2026-12-08 : fiches de deux cobots à capteurs de couple, relues.**

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| KUKA LBR iiwa 7 R800 · 14 R820 | capteurs | un capteur de couple dans chacun des 7 axes | [KUKA-IIWA] p. 2 |
| idem | exactitude du couple par axe | ± 2 % du couple maximal | [KUKA-IIWA] p. 2 |
| idem | charge · rayon · répétabilité de pose · masse | 7 kg · 800 mm · ± 0,1 mm · 23,9 kg ; 14 kg · 820 mm · ± 0,15 mm · 29,9 kg | [KUKA-IIWA] p. 2 |
| Franka Emika Panda | capteurs | capteurs de couple dans les 7 axes (côté bras), en plus de la position et du courant ; signaux à 1 kHz | [FRANKA] p. 1 ; [FRANKA-F] |
| idem | charge · rayon · répétabilité · masse | 3 kg · 855 mm · ± 0,1 mm (ISO 9283) · ≈ 18 kg | [FRANKA] p. 1 |
| idem | vitesses articulaires maximales | 150 °/s (axes 1 à 4) · 180 °/s (axes 5 à 7) ; jusqu’à 2 m/s à l’outil | [FRANKA] p. 1 |
| idem | grandeurs calculées fournies par la baie | couple extérieur estimé par axe, torseur extérieur à l’outil, indicateurs de contact et de collision ; M, C, g et J à 1 kHz | [FRANKA-F] |
| Seuils de collision, temps de détection | non relevés dans un document du fabricant ouvert (fiche plus récente vue par extrait seulement : « détection en moins de 2 ms ») | — | [nv] |

### 3.13 Ventouse et éjecteur Venturi

**Principe.** L’air comprimé se détend dans une tuyère ; le jet rapide entraîne l’air de la ventouse (dépression), puis le
mélange sort par un silencieux. La pièce est tenue par la différence de pression sur la surface utile de la ventouse.

**Équations.**

- force théorique : F = Δp · A_utile ; pour tenir une masse m [SCH] : cas I (ventouse horizontale, effort vertical)
  F = m·(g + a)·S ; cas II (ventouse horizontale, effort horizontal) F = m·(g + a/μ)·S ; cas III (ventouse verticale)
  F = (m/μ)·(g + a)·S
- vidage d’un volume V par un éjecteur de débit q(p) : dp/dt = −p·q(p)/V (isotherme) ; q décroît quand le vide monte
- fuite d’une pièce poreuse : équilibre q_éjecteur(Δp) = q_fuite(Δp)

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Schmalz | coefficient de sécurité | ≥ 1,5 (lisse, étanche) ; ≥ 2 (poreux, rugueux, huilé) ; ≥ 2,5 (pivotement) | [SCH] |
| Schmalz | frottement μ | 0,5 (bois, métal, verre, pierre) ; 0,6 (rugueux) ; 0,2 à 0,3 (mouillé) ; 0,1 à 0,3 (huilé) | [SCH] |
| Schmalz, exemple | tôle de 61,33 kg, a = 5 m/s² | 1 363 N (I) · 1 822 N (II) · 3 633 N (III) | [SCH] |
| SMC ZH, alimentation standard | pression | 0,45 MPa | [SMC-ZH] p. 239 |
| SMC ZH07 (buse 0,7 mm), type S | vide maxi · débit aspiré · **air consommé** | − 88 kPa · 12 L/min · **23 L/min** (ANR) | [SMC-ZH] p. 239 |
| SMC ZH07, type L (grand débit) | vide maxi · débit aspiré · air consommé | − 48 kPa · 20 L/min · 23 L/min | [SMC-ZH] p. 239 |
| SMC ZH05 · ZH10 · ZH13 (types S / L) | débit aspiré · air consommé | 5 / 8 · 13 ; 24 / 34 · 46 ; 40 / 70 · 78 L/min | [SMC-ZH] p. 239 |
| SMC ZH15 · ZH18 · ZH20 (types S / L) | débit aspiré · air consommé | 55 / 75 · 95 ; 65 / 110 · 150 ; 85 / 135 · 185 L/min | [SMC-ZH] p. 239 |
| SMC ZH07B | masse | 28 g | [SMC-ZH] p. 239 |
| SMC, ventouses ZP | force de levage · coefficient de sécurité t | W = P·S·0,1/t (N ; P en kPa, S en cm²) · **t ≥ 4 en levage horizontal, t ≥ 8 en levage vertical** | [SMC-ZP] p. 13-11-70 et 71 |

**Correction (2026-12-07).** Le « 4 » et le « 8 » attribués à SMC sont **confirmés dans le catalogue** : ce sont des
coefficients sur la force théorique (ils englobent frottement et dynamique), à ne pas mélanger avec les S de Schmalz, qui
s’appliquent après μ. Le labo 8 (`labo_8_ventouse.js`) aspire 12 L/min comme le ZH07 depuis le 2026-12-24 (`vtQ0`, 16,5 avant), mais consomme 27,5 L/min
au lieu de 23 à 0,45 MPa. Schmalz SBP et Piab : fiches non cherchées.
| ABB IRB 360, vide intégré | alimentation maxi · vide maxi | 7 bar · 0,75 bar | [ABB-360] |

**Défauts réels.** Fuites (pièces poreuses, lèvre abîmée) ; temps d’établissement du vide (volume des tuyaux) ; consommation
d’air ; filtre colmaté ; pièce qui glisse en accélération latérale ; temps de lâcher (soufflage).

**Géométrie pour la 3D.** Éjecteur : bloc avec entrée d’air, tuyère, chambre, diffuseur et silencieux ; vacuostat ;
électrovannes d’aspiration et de soufflage ; ventouse à soufflet (1,5 ou 2,5 plis) sur raccord, parfois sur tige à ressort.

**Complément du 2026-12-08 : éjecteurs Schmalz SBP, relus sur la page du fabricant** (éjecteurs de base à un étage, pression
optimale 4,5 bar, vide maximal 85 %).

| Tuyère (mm) | 0,5 | 0,7 | 1,0 | 1,5 | 2,0 | 2,5 |
|---|---|---|---|---|---|---|
| Débit aspiré maximal (L/min) | 8 | 16 | 37,7 | 71 | 127 | 215 |
| Air consommé (L/min) | 13,5 | 22 | 48 | 105 | 197 | 311 |

Source : [SCHMALZ-SBP]. Remarque pour l’audit du labo 8 : `vtQ0` ≈ 16 L/min aspirés (jusqu’au 2026-12-24 ; 12 depuis) correspondait exactement à un Schmalz
SBP 07 (tuyère de 0,7 mm : 16 L/min aspirés, 22 L/min consommés, vide de 85 %), et non à un SMC ZH07 (12 L/min) ; `vtQc` =
27,5 L/min ne correspond ni à l’un (22) ni à l’autre (23).

### 3.14 Pinces

**Principe.** Pneumatique à deux mors parallèles : un piston pousse un coin qui écarte ou rapproche deux mors guidés
(Schunk PGN-plus : coin à crochet, guidage à dentures multiples). Électrique adaptative (Robotiq 2F-85) : un moteur et une vis
entraînent deux doigts à biellettes, qui serrent en parallèle ou enveloppent la pièce.

**Équations.**

- prise par frottement, deux mors, F_s = somme des efforts des deux mors : m·(g + a)·S ≤ μ·F_s. La « masse de pièce
  recommandée » de Schunk (1,75 kg pour 350 N) correspond à μ = 0,1 et S = 2 : **c’est écrit dans le catalogue** (« coefficient
  de frottement statique de 0,1 et coefficient de sécurité de 2 contre le glissement, sous l’accélération de la pesanteur »)
  [SCHUNK-C] p. 6
- Robotiq : W = 2·F·μ / S_f ; exemple du manuel : μ = 0,3 (NBR sur acier huilé), S_f = 2,4, F = 130 N, d’où W = 32,5 N
  (3,3 kg) [ROB-M] § 5.2.1 p. 79
- SMC : 2·μ·F > m·g, soit F = m·g·a / (2·μ) avec une marge a = 4 : F = 10·m·g pour μ = 0,2, 20·m·g pour μ = 0,1 (« force de
  serrage de 10 à 20 fois le poids de la pièce ») [SMC-MHZ] p. 386
- prise par forme (mors en V, épaulement) : l’effort passe par l’obstacle, la force de serrage ne sert qu’à fermer
- pneumatique : F = p·A·i_coin·η ; l’effort admissible baisse quand les doigts s’allongent (moment sur le guidage)

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Schunk PGN-plus-P 64-1 | course par mors · force de fermeture · d’ouverture | 6 mm · 350 N · 375 N | [SCHUNK-C] p. 10 |
| idem | masse · masse de pièce recommandée | 0,27 kg · 1,75 kg | [SCHUNK-C] p. 10 |
| idem | pression mini · nominale · maxi | 2,5 · 6 · 8 bar | [SCHUNK-C] p. 10 |
| idem | temps de fermeture · d’ouverture · répétabilité (sur 100 courses) | 0,02 s · 0,02 s · 0,01 mm | [SCHUNK-C] p. 6, 10 |
| idem | longueur maxi des doigts · masse maxi par doigt | 100 mm · 0,4 kg | [SCHUNK-C] p. 10 |
| Schunk PGN-plus-P 64-2 | course par mors · force de fermeture · d’ouverture · pièce recommandée | 3 mm · 720 N · 770 N · 3,6 kg | [SCHUNK-C] p. 10 |
| Robotiq 2F-85 | course · force · vitesse de fermeture | 85 mm · 20 à 235 N · 20 à 150 mm/s | [ROB-M] tableau 5-1, p. 78 |
| idem | masse · répétabilité de position · résolution en bout de doigt · répétabilité de force | **925 g** · 0,05 mm · 0,4 mm · ± 10 % | [ROB-M] p. 78 |
| idem | charge maxi (frottement et prise par forme) · irréversibilité | 5 kg · la pince est autobloquante | [ROB-M] p. 79-80 |
| Robotiq 2F-140 | course · masse · force · vitesse · répétabilité · résolution · charge | 140 mm · 1 025 g · 10 à 125 N · 30 à 250 mm/s · 0,08 mm · 0,6 mm · 2,5 kg | [ROB-M] p. 78, 80 |
| SMC MHZ2-16D | force de serrage (0,4 MPa, point de prise à 30 mm) · répétabilité | 24 N · ± 0,01 mm | [SMC-MHZ] p. 386 |

Schunk EGP et Zimmer : non cherchés.

**Défauts réels.** Jeu du guidage ; perte de la pièce à la coupure d’air (versions à ressort de maintien) ; temps de
fermeture ; usure et glissement des garnitures de mors ; pièce déformée par un serrage trop fort.

**Géométrie pour la 3D.** Corps en aluminium, piston ovale, coin, deux mors en T dans des glissières, doigts rapportés vissés ;
capteurs de fin de course dans des rainures. Robotiq : deux doigts à parallélogramme articulé, patins en caoutchouc.

**Complément du 2026-12-08 : pince électrique, relue sur la page du fabricant.**

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Schunk EGP 40-N-N-B (électrique, tout ou rien, 24 V) | course par mors · force de serrage mini · maxi | 6 mm · 35 N · 140 N | [SCHUNK-EGP] |
| idem | pièce recommandée · répétabilité · temps de fermeture · d’ouverture | 0,7 kg · 0,02 mm · 0,2 s · 0,2 s | [SCHUNK-EGP] |
| idem | masse · longueur maxi des doigts · masse maxi par doigt | 0,32 kg · 50 mm · 0,08 kg | [SCHUNK-EGP] |
| idem | courant nominal · maximal · protection | 0,2 A · 2 A · IP30 | [SCHUNK-EGP] |
| idem | moments admissibles M_x · M_y · M_z · effort axial | 1,5 · 2 · 4 N·m · 170 N | [SCHUNK-EGP] |
| Main du Franka Emika Panda (électrique, deux doigts parallèles) | force continue · maximale · course · vitesse · masse | 70 N · 140 N · 80 mm · 50 mm/s par doigt · ≈ 0,7 kg | [FRANKA] p. 1 |
| Zimmer GEP2006IL-00-B (électrique, IO-Link, 24 V) | course par mors · répétabilité · masse · courant maximal | 6 mm · ± 0,02 mm · 0,18 kg · 1 A | [ZIMMER] p. 3 |
| idem | force et temps de fermeture, niveau 1 · niveau 2 | 40 N en 0,21 s · 75 N en 0,15 s (niveaux 3 et 4 : 0,12 s et 0,10 s) | [ZIMMER] p. 4 |
| idem | doigts : longueur maximale · masse maximale · maintien sans courant | 60 mm · 0,05 kg · irréversibilité mécanique (la pièce reste tenue) | [ZIMMER] p. 3 |

Comparaison [déduit] : à taille voisine, la pince pneumatique Schunk PGN-plus-P 64 serre 350 N en 0,02 s pour 0,27 kg ; la
pince électrique EGP 40 serre 140 N en 0,2 s pour 0,32 kg. L’électrique est plus lente et moins forte, mais réglable et sans air.

### 3.15 Équilibreur

**Principe.** Un ressort (mécanique, à gaz ou hydropneumatique) compense le couple de gravité de l’axe 2 des gros robots : le
moteur ne fournit plus que les couples dynamiques (`INTERIEURS.md` : équilibreur hydropneumatique KUKA entre colonne et bras).

**Équations** [résultat classique, nv]

- couple de gravité du bras : τ_g = m·g·ℓ·sin q (q mesuré depuis la verticale)
- ressort de longueur libre nulle, de raideur k, entre un point fixe à la hauteur a au-dessus de l’axe et un point du bras à
  la distance b : couple k·a·b·sin q. L’équilibrage est **exact à toute position** si k·a·b = m·g·ℓ
- vérin à gaz : F = p·A, avec p·Vⁿ = constante (n entre 1 et 1,4)

**Valeurs de catalogue.** Aucune relue (recherche du 2026-12-07 : aucun catalogue d’équilibreur à ressort ou à gaz n’a été
ouvert ; reste à faire). Le LR Mate 200iD (7 kg) n’en a pas besoin [nv].

**Complément du 2026-12-08 : un document officiel relu, faute de catalogue.** Brevet européen EP 2 301 727 B2 de KUKA
(« Industrieroboter mit einem Gewichtsausgleichssystem », délivré en 2011, maintenu après opposition en 2018), lu sur le
serveur de publication de l’Office européen des brevets [EP-KUKA]. Un brevet décrit une construction, pas un produit du
catalogue : les valeurs sont des bornes revendiquées.

| Grandeur | Valeur | Source |
|---|---|---|
| Robots visés | charge utile supérieure à 80 kg (de préférence 90 kg) | [EP-KUKA] § [0001] |
| Constitution | système hydropneumatique sur l’axe 2 : un vérin hydraulique articulé entre le carrousel (axe 1) et le bras oscillant, relié à des accumulateurs où une poche de gaz précontrainte pousse sur un coussin d’huile | [EP-KUKA] § [0019], [0026] à [0028] |
| Pression des accumulateurs et du vérin | toujours inférieure à 400 bar, mieux 350, de préférence 300 bar, même aux positions extrêmes et à température ambiante élevée | [EP-KUKA] § [0014], [0026], [0029] |
| Volume de chaque composant sous pression | inférieur à 1 litre (c’est ce qui dispense des contrôles périodiques d’appareil à pression, objet du brevet) | [EP-KUKA] § [0029] |
| Raison d’être | selon la posture, il n’est plus raisonnable de demander tout le couple aux seuls moteurs et réducteurs | [EP-KUKA] § [0011] |

Catalogues d’équilibreurs à ressort ou à gaz, pressions de gonflage d’un robot donné : **toujours non relus** (les notices
KUKA et Yaskawa qui les donnent n’ont été vues qu’en extraits de recherche sur des sites tiers, non ouverts).

**Défauts réels.** Équilibrage exact pour une seule charge ; frottement des joints ; perte de pression (à contrôler) ;
énergie stockée dangereuse au démontage.

**Géométrie pour la 3D.** Cylindre articulé entre la colonne (axe 1) et le bras (axe 2), accumulateur à azote accolé.

---

## 4. Construction réelle des robots de l’atelier

Trois niveaux : **certain** (lu dans un document du fabricant), **déduit** (raisonnement sur des valeurs certaines),
**hypothèse** (vraisemblable, non documenté : à présenter comme « schéma de principe »).

### 4.1 FANUC LR Mate 200iD

| Fait | Niveau | Source |
|---|---|---|
| 6 axes, charge 7 kg, rayon 717 mm, répétabilité ± 0,01 mm, masse 25 kg | certain | [FANUC-LR] |
| Débattements et vitesses : J1 340° (360° en option), 450 °/s · J2 245°, 380 °/s · J3 420°, 520 °/s · J4 380°, 550 °/s · J5 250°, 545 °/s · J6 720°, 1 000 °/s | certain | [FANUC-LR] |
| Moments admissibles au poignet : 16,6 · 16,6 · 9,4 N·m ; inerties : 0,47 · 0,47 · 0,15 kg·m² | certain | [FANUC-LR] |
| Cotes du dessin : hauteur de l’axe 2 : 330 ; déport de l’axe 1 : 50 ; bras : 330 ; déport de l’axe 3 : 35 ; avant-bras : 335 ; poignet : 80 mm | certain | [FANUC-LR] |
| Rayon = 50 + 330 + √(35² + 335²) = 717 mm : le rayon du catalogue est celui du centre du poignet | déduit | cotes ci-dessus |
| Moteur J1 dans le socle, J2 sur le socle tournant, J3 sur le bras, J4 sur le carter J3, **moteurs J5 et J6 dans le bras J3 (avant-bras)**, puis « wrist unit » | certain | [FANUC-MAN, fig. 3.1 (a)] |
| Graisse « Harmonic grease 4BNo.2 » pour les réducteurs de J1 à J6 ; appoint tous les 4 ans ou 15 360 h : 2,7 g (3 ml) sur J1 et J2, 1,8 g (2 ml) sur J3 à J6 | certain | [FANUC-MAN] |
| Cette graisse est un produit Harmonic Drive, nommé dans son catalogue (« If you use Harmonic Grease 4BNo.2, strict sealing is required ») | certain | [HD p. 26] |
| Donc : **six réducteurs à onde de déformation**, deux tailles (J1 et J2 plus gros que J3 à J6) | déduit | — |
| Arrêt par coupure de puissance, charge et vitesse maxi : J1 348 ms, 82,1° · J2 284 ms, 43,0° · J3 332 ms, 63,7° ; arrêt contrôlé : 516 à 540 ms, 92 à 128° | certain | [FANUC-MAN] |
| Piles des codeurs : 4 piles C dans le socle (1 an), à changer robot sous tension | certain | [FANUC-MAN] |
| Butées mécaniques sur J1 et J3 (pièces déformables à remplacer après un choc) | certain | [FANUC-MAN] |
| IP67 ; bruit 64,7 dB ; efforts sur l’embase en arrêt d’urgence : 768 N·m et 1 055 N (verticaux), 402 N·m et 1 100 N (horizontaux) | certain | [FANUC-MAN] |
| Tailles des réducteurs, rapports, puissances des moteurs | **inconnu** | non publié |
| Le robot a au moins un **axe entraîné par courroie** : le dépannage dit « si le bruit vient d’un axe à courroie, la courroie peut être abîmée » et demande de la contrôler | certain (les axes ne sont pas nommés) | [FANUC-MAN, § 9.1, p. 126 du PDF] |
| Transmission du poignet : courroies depuis les moteurs J5 et J6, couple conique pour l’axe 6 | hypothèse pour les axes concernés et le couple conique (l’existence de courroies est certaine, ligne ci-dessus) | — |
| Répétabilité mesurée sur le modèle précédent (LR Mate 200iC, interféromètre laser, 30 cycles, 0,75 kg, 50 % de la vitesse) : ± 0,016 mm (X), ± 0,009 mm (Y), ± 0,012 mm (Z), pour ± 0,02 mm annoncés ; jeu visible en bidirectionnel sur l’axe Y | certain (article en accès libre) | [KURIC] tableau 1 |
| Câbles et tuyaux d’air à l’intérieur du bras, sortie sur l’avant-bras | hypothèse (visible sur les photos du catalogue, non relu) | — |

Ordres de grandeur utiles [déduit] : pour 450 °/s en sortie (75 tr/min) et un moteur à 6 000 tr/min au plus, le rapport de J1
ne dépasse pas 80 ; pour J6 (1 000 °/s, 167 tr/min), 36 au plus, donc un rapport 30 ou une multiplication par courroie.

### 4.2 FANUC SR-3iA (SCARA)

| Fait | Niveau | Source |
|---|---|---|
| 4 axes, charge 3 kg, rayon 400 mm, course de l’axe 3 : 200 mm, masse 19 kg | certain | [FANUC-SR] |
| Répétabilité : ± 0,01 mm (J1, J2), ± 0,01 mm (J3), ± 0,004° (J4) | certain | [FANUC-SR] |
| Débattements : J1 ± 142°, J2 ± 145°, J4 ± 720° ; vitesses : 720 °/s, 780 °/s, 1 800 mm/s, 3 000 °/s | certain | [FANUC-SR] |
| Inertie admissible sur l’axe 4 : 0,06 kg·m² ; poussée : 150 N ; IP20 | certain | [FANUC-SR] |
| Cotes du dessin : R 400, R 200 (bras 1 = bras 2 = 200 mm) | certain | [FANUC-SR] |
| Axes 3 et 4 par vis à billes cannelée et courroies crantées | hypothèse forte (construction universelle des SCARA ; THK vend la BNS pour cet usage) | [THK] |
| Pas d’au moins 20 mm ou réduction de courroie proche de 1 sur l’axe 3 (1 800 mm/s) ; réduction d’environ 12 sur l’axe 4 (3 000 °/s = 500 tr/min) | déduit | § 1.6 |
| Réducteurs des axes 1 et 2 (harmoniques ou cycloïdaux), moteurs, frein de l’axe 3 | **inconnu** | non publié dans la fiche |
| Butée mécanique de l’axe 1 : goupille élastique A6-PS-8X30S sous le bras 1 (φ 8 × 30 lus dans la référence) | certain (la goupille) ; sa contre-butée et son rayon sont **déduits** | [FANUC-SR] fig. 3.3 (a) |

Dans l’atelier, q₁ a la course du robot, ± 142° (depuis le 2026-12-10), et q₂ aussi, ± 145° ; d₃ vaut 250 mm (200 sur le robot) et q₄ ± 360° (± 720°).

### 4.3 Delta : ABB IRB 360 (et FANUC M-1iA)

| Fait | Niveau | Source |
|---|---|---|
| Structure : 3 bras supérieurs (axes 1 à 3), moteur de l’axe 4, carte de mesure (SMB), arbre télescopique de l’axe 4, bras parallèles, plateforme mobile, kit de vide en option | certain | [ABB-MAN, § 2.2] |
| Bras et barres en **composite** (« composite arms : upper arms and bar system ») | certain | [ABB-MAN] |
| Rotules : billes (« joint balls ») et **bagues de palier** (« bearing rings », deux versions dont une sans entretien) ; contrôle à 4 000 h | certain | [ABB-MAN] |
| **Ensembles à ressorts** (« spring units » : crochets et ressort) entre les deux barres d’un parallélogramme : ils tiennent les coupelles sur les billes ; contrôle à 500 h, à graisser s’ils grincent | certain | [ABB-MAN, § 3.3.9] |
| Arbre télescopique de l’axe 4 avec **cardans** (« universal joints ») aux deux bouts ; version inox pour le lavage | certain | [ABB-MAN] |
| Réducteurs (« gearboxes ») sur les axes 1 à 4, lubrifiés à l’**huile**, vidange une seule fois après 30 000 h ; la variante à 3 axes n’a pas de réducteur d’axe 4 | certain | [ABB-MAN, § 3.5] |
| Type et rapport des réducteurs | **inconnu** (manuel de lubrification réservé aux clients) | — |
| Masse 120 kg (145 kg en inox) ; protection jusqu’à IP69K | certain | [ABB-MAN] |
| Répétabilité 0,1 mm ; axe 4 : 0,4° ; cycle 25 / 305 / 25 mm : 0,30 s à 0,1 kg, 0,36 s à 1 kg (IRB 360-1/1130) | certain | [ABB-360] |
| Vide intégré : 7 bar d’alimentation, 0,75 bar de vide | certain | [ABB-360] |
| Accélération : « jusqu’à 10 g », « jusqu’à 200 prises par minute » | certain | [ABB-PS] § 1.1.1, p. 11 |
| Accélération maximale : **150 m/s²** (IRB 360-1/800 et -1/1130), **100 m/s²** (-3/1130, -8/1130, -6/1600) ; axe 4 : 1 200 rad/s² ; vitesse 10 m/s, 2 880 °/s | certain | [ABB-PS] § 1.6.2 et 1.6.3, p. 39-41 |
| ISO 9283 à 0,8 m/s, IRB 360-1/3/8-1130 à 0,1 / 1 / 3 / 8 kg : exactitude de pose AP 0,01 / 0,04 / 0,10 / 0,04 mm ; répétabilité RP 0,10 / 0,09 / 0,06 / 0,07 mm ; exactitude de trajectoire AT 0,51 à 2,32 mm ; répétabilité de trajectoire RT 0,30 à 0,10 mm ; jeu de l’axe 4 : 0,8 à 1,0° | certain | [ABB-PS] § 1.6.2, p. 39-40 |
| Cadences (cycle 1 = 25 / 305 / 25 mm avec 90° d’axe 4 ; cycle 2 = 90 / 400 / 90 ; 35 ms d’établissement du vide) : 360-1/1130 : 200 prises/min à 0,1 kg, 170 à 1 kg (cycle 2 : 135 et 120) ; 360-3/1130 : 150 / 150 / 115 ; 360-8/1130 : 160 / 140 / 100 ; 360-1/800 : 180 / 155 ; 360-1/1600 : 170 / 150 ; 360-6/1600 : 140 / 125 / 100 | certain | [ABB-PS] § 1.7, p. 42 |
| « De l’huile est utilisée pour les réducteurs » (type toujours non publié) | certain | [ABB-PS] p. 37 |
| Records du Delta : « jusqu’à 50 g en laboratoire et 12 g dans l’industrie » ; IRB 340 lancé en 1999 | certain (revue de I. Bonev, 2001) | [BONEV] |
| Architecture d’origine : brevet de R. Clavel, US 4 976 582, délivré le 11 décembre 1990 | certain pour la référence (date lue dans [BONEV]) ; le brevet lui-même n’a pas été rouvert | [BONEV] |
| Thèse de R. Clavel (EPFL n° 925, 1991) : « 3 transferts par seconde », moteurs fixés au bâti, modèle dynamique par les travaux virtuels, § 2.2.4 « Singularités du robot DELTA » | certain pour le résumé et le sommaire (146 pages numérisées sans texte : non exploitées au-delà) | [CLAVEL] |
| FANUC M-1iA/0.5AL (bras long, 6 axes) : charge 0,5 kg (1 kg en option), rayon 420 mm, répétabilité ± 0,03 mm, 26 kg | lu sur la fiche (mise en page difficile : à recontrôler) ; M-1iA/0.5A et cadence : non relus | [FANUC-M1] |

**Correction (2026-12-07).** Le « 10 g » est bien une valeur du fabricant, et la spécification donne même 150 m/s² (≈ 15 g)
pour les versions 1 kg et 100 m/s² (≈ 10 g) pour les versions 3, 6 et 8 kg. 200 prises par minute = 0,30 s : le temps de
0,30 s est donc un cycle **complet** de prise et dépose (aller et retour).

Pour le modèle : le rapport réel du réducteur d’un Delta ne peut pas être sourcé. Ordre de grandeur [déduit] : le cycle
25 / 305 / 25 en 0,30 s (aller et retour, 355 mm par trajet) donne une vitesse de pointe d’au moins 4,7 m/s ; un bras de
300 mm (cote de l’atelier) tourne alors vers 150 tr/min ; avec un moteur à 3 000 tr/min, le rapport est de l’ordre de 20, et
il ne peut pas dépasser 40 à 6 000 tr/min. Le 36,3 du modèle est donc dans le haut de la fourchette ; un RV-E (57 et plus)
serait trop lent. Le manuel ABB parle d’un réducteur **à huile**, sans dire son type : garder la mention « (modèle) ».

**Complément du 2026-12-11 : le réducteur de l’IRB 360 est connu par sa figure.** Le manuel de maintenance montre, pour
le remplacement du bloc des axes 1 à 3 (« Motor and Gear unit ax 1-3 », 3HAC028017-001, § 4.3.10 à 4.3.12), deux étages
d’**engrenages droits** dans un carter à huile : pignon moteur Z1 = 16 et roue Z2 = 90 (lus : texte « pinion Z1 », fig.
xx0700000541 ; fig. xx0700000616), puis un pignon Z3 et une roue de sortie Z4 que le manuel ne chiffre pas (13 et 66 :
**déduits** des diamètres lus sur la fig. 616). Rapport total (90 / 16) × (66 / 13) ≈ **28,6** : au milieu de la fourchette
de 20 à 40 estimée plus haut. Le Delta de l’atelier porte désormais ce bloc (organe `bloc_abb`, fiche
`outils/modeles/specs/bloc_moteur_reducteur_abb_irb360_axes13.json`) ; son écorché tourne aux rapports vrais (sortie q,
arbre intermédiaire −q·Z4/Z3, moteur N·q), contrôlé par le test intégré « Bloc ABB du Delta ». Le labo du RV (36,3) reste
un labo d’organe, détaché du Delta.

**Complément du 2026-12-08 : documents ABB et FANUC téléchargés à la deuxième passe et exploités depuis.**

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| ABB IRB 360-1/1130, cycle 25/305/25 mm | 0,1 kg · 1 kg | 0,30 s · 0,36 s | [ABB-DS2] p. 2 |
| ABB IRB 360-3/1130, cycle 25/305/25 mm | 0,1 kg · 1 kg · 3 kg | 0,40 · 0,40 · 0,52 s | [ABB-DS2] p. 2 |
| ABB IRB 360-8/1130, cycle 25/305/25 mm | 1 kg · 3 kg · 8 kg | 0,38 · 0,42 · 0,60 s | [ABB-DS2] p. 2 |
| ABB IRB 360-1/1130, cycle 90/400/90 mm | 0,1 kg · 1 kg | 0,44 s · 0,51 s | [ABB-DS2] p. 2 |
| ABB IRB 360 (gamme) | répétabilité de position · angulaire (axe 4 standard) · masse | 0,1 mm · 0,4° · 120 kg (145 kg en inox) | [ABB-DS2] p. 2 |
| idem | suivi de convoyeur : répétabilité à 200 mm/s · 350 à 750 mm/s · 800 à 1 400 mm/s | 1,0 · 1,5 · 5,0 mm | [ABB-DS2] p. 2 |
| idem | puissance consommée en prise-dépose typique à 1 kg | 0,477 kW | [ABB-DS2] p. 2 |
| ABB IRB 360-8/1130 | cadence annoncée | jusqu’à 65 cycles par minute à 8 kg sur un cycle 90/400/90 mm ; jusqu’à 500 produits par minute sur convoyeur indexé (pas de 50 mm) | [ABB-PRES] |
| FANUC M-1iA/0.5AL (6 axes, bras longs) — **recontrôlé** | charge (option) · enveloppe · répétabilité · masse | 0,5 kg (1 kg) · Ø 420 mm × 150 mm · ± 0,03 mm · 26 kg avec pied | [FANUC-M1E] |
| idem | vitesses des axes du poignet J4 · J5 · J6 · puissance moyenne · protection | 1 440 °/s chacun · 0,2 kW · IP20 | [FANUC-M1E] |

**Thèse de Clavel (EPFL n° 925, 1991), lue le 2026-12-08** par reconnaissance de caractères sur les 146 pages numérisées
(les nombres cités ci-dessous ont été contrôlés sur l’image de la page) [CLAVEL] :

| Grandeur | Valeur | Page de la thèse |
|---|---|---|
| Cahier des charges d’origine (mise en boîte de pralinés de 5 à 15 g) | 3 transferts par seconde ; suivi de trajectoire à ± 5 mm ; surface de travail contenant un rectangle de 300 × 400 mm | § 1.1.3, p. 2 |
| Mouvement retenu pour les simulations | accélération sinusoïdale (mouvement « cycloïdal ») ; accélération et décélération maximales 100 m/s² | § 4.3.3, p. 62 |
| Lois de mouvement comparées | trapèze de vitesse (à-coup infini, excite la structure), accélération sinusoïdale, à-coup sinusoïdal (plus doux mais plus lent) | § 4.3.3, p. 62 |
| Rapports de transmission nécessaires entre moteur et bras | 10 à 30 selon les moteurs et les cadences (les réducteurs à vis tangente sont écartés pour leur rendement) | § 6.3.2, p. 90 |
| Prototype DELTA 580 à courroie dentée (moteurs à courant continu) | 1,8 pièce par seconde (24 chocolats rangés en moins de 14 s) | § 7, p. 98 |
| Prototype DELTA 580 à entraînement direct | demi-ellipse de 250 mm : près de 3 allers et retours par seconde, 20 ms d’arrêt à chaque bout, erreur de suivi inférieure à 1 mm, répétabilité meilleure que 0,2 mm, accélération maximale **80 m/s²** | § 7, p. 99 |
| idem | segment vertical de 250 mm : près de 6 allers et retours par seconde, accélération maximale **400 m/s²** (≈ 40 g) | § 7, p. 99 |
| Comparaison avec un SCARA (AdeptOne) | cadence du DELTA 800 environ 3 fois plus élevée, à volume de travail comparable | § 5.7, p. 81 |

Conséquence pour le modèle : le rapport 36,3 du réducteur du Delta de l’atelier est un peu au-dessus de la fourchette « 10 à
30 » de Clavel (prototypes de 1991, bras plus courts) ; la mention « (modèle) » reste nécessaire.

Les valeurs de la fiche 0.5AL relevées à la deuxième passe (± 0,03 mm, 420 mm, 26 kg) sont donc **confirmées**. La cadence du
M-1iA/0.5A n’est toujours pas relevée.

### 4.4 Articulation de cobot

| Fait | Niveau | Source |
|---|---|---|
| DLR LWR III : 7 articulations ; moteur sans balais DLR (RoboDrive) à convertisseur intégré, frein électromagnétique de sécurité, Harmonic Drive (1:160 ; axe 5 : 1:100), **capteur de couple à pont complet de jauges en sortie du réducteur**, codeur incrémental côté moteur, capteur absolu côté sortie, roulement à rouleaux croisés à section mince | certain | [DLR] |
| Trois tailles de moteur : 85, 70, 50 mm ; couples maxi 200, 100, 40 N·m ; vitesse 1,9 rad/s | certain | [DLR] |
| Électronique dans l’articulation : alimentation 48 V, onduleur 40 kHz, 15 A ; contrôleur d’articulation à 330 µs ; liaison optique SERCOS | certain | [DLR] |
| Structure en fibre de carbone ; 14 kg pour 14 kg de charge | certain (page DLR, extrait pour les masses) | [DLR] |
| DLR LWR III : détection de collision par observateur du moment généralisé, seuil réglé à 10 % du couple maximal de l’articulation (3 à 5 % possibles) ; essais jusqu’à 2,7 m/s | certain | [HADD08] |
| Universal Robots UR5e : capteur d’effort à 6 composantes à la bride (± 50 N, exactitude ± 4,0 N ; ± 10 N·m, ± 0,3 N·m), 17 fonctions de sécurité, PL d catégorie 3 | certain | [UR5E] |
| Cobots industriels (UR, CRX…) : moteur sans carcasse sur arbre creux, frein, deux codeurs, harmonique, carte dans l’articulation | voir `INTERIEURS.md` (brevets) | — |
| Frein des UR : doigt d’électroaimant bloquant une roue à crans, et non frein à disque | [nv] | — |
| Limites de contact pour le mode « limitation de puissance et de force » | certain | [DGUV], § 5.4 |

---

## 5. Physique du robot entier (futurs labos et leçons)

Les ouvrages cités ici n’ont pas été rouverts pendant cette recherche, sauf mention : les énoncés sont ceux de la littérature
classique, à recouper sur le livre avant d’en citer la page. *Modern Robotics* (Lynch & Park, 2017) est libre en PDF [MR] ;
ses chapitres : 4 (MGD), 5 (cinématique des vitesses et statique), 6 (MGI), 7 (chaînes fermées), 8 (dynamique),
9 (trajectoires), 11 (commande).

### 5.1 Dynamique

**Énoncé.** Pour un robot à n articulations rigides :

M(q)·q̈ + C(q, q̇)·q̇ + g(q) + τ_frottement = τ + Jᵀ(q)·F_ext

M est symétrique définie positive et dépend de la posture ; C·q̇ regroupe les couples centrifuges (en q̇_i²) et de Coriolis
(en q̇_i·q̇_j) ; Ṁ − 2C est antisymétrique ; le modèle est **linéaire en les paramètres inertiels** : τ = Y(q, q̇, q̈)·π
(base de l’identification).

**Deux méthodes.** Lagrange : L = énergie cinétique − énergie potentielle, d/dt(∂L/∂q̇_i) − ∂L/∂q_i = τ_i (formules fermées,
lisibles). Newton-Euler récursif : vitesses et accélérations propagées de la base vers l’outil, efforts de l’outil vers la
base ; coût proportionnel à n (c’est ce que calcule une baie en temps réel).

**Bras 2R dans un plan vertical** (angles depuis l’horizontale, centres de masse à ℓ_c1, ℓ_c2) :

- M11 = I1 + I2 + m1·ℓ_c1² + m2·(L1² + ℓ_c2² + 2·L1·ℓ_c2·cos q2)
- M12 = I2 + m2·(ℓ_c2² + L1·ℓ_c2·cos q2) ; M22 = I2 + m2·ℓ_c2²
- avec h = m2·L1·ℓ_c2·sin q2 : τ1 reçoit −h·(2·q̇1·q̇2 + q̇2²), τ2 reçoit + h·q̇1²
- g1 = (m1·ℓ_c1 + m2·L1)·g·cos q1 + m2·ℓ_c2·g·cos(q1 + q2) ; g2 = m2·ℓ_c2·g·cos(q1 + q2)

**Inertie réfléchie.** Un rotor d’inertie J_m derrière un réducteur de rapport N ajoute N²·J_m sur la diagonale de M.
Exemple chiffré : 0,486 × 10⁻⁴ kg·m² [YAS] × 100² = 0,49 kg·m², autant qu’une masse de 2 kg à 0,5 m. Conséquences : plus N est
grand, plus M est diagonale et constante (les axes se découplent : c’est pourquoi une commande axe par axe marche) ;
l’accélération maximale à couple moteur donné est obtenue pour N = √(J_charge / J_m) (adaptation d’inertie).

Sources : **relu** dans Lynch & Park [MR] : § 8.1.1 (p. 270-275), bras 2R à masses ponctuelles en bout de segment, éq. (8.9)
et (8.10) τ = M(θ)·θ̈ + c(θ, θ̇) + g(θ), symboles de Christoffel éq. (8.17) ; § 8.9.2 (p. 311-313), inertie apparente G²·I_rotor
(exemples G = 10 et 100). Attention : [MR] place les masses **au bout** des segments (ℓ_c = L, I = 0), cas particulier des
formules ci-dessus. Siciliano et al. 2009, ch. 7 et Khalil & Dombre 2002 : non rouverts (le chapitre HAL lirmm-00127734 de
Khalil & Dombre refuse les accès automatiques, encore le 2026-12-08) [nv].

**Paramètres d’inertie de robots réels, relus le 2026-12-08** (détail au § 9.7) : PUMA 560 mesuré pièce par pièce
[ARMSTRONG] et UR5e publié par le fabricant [UR-DH]. Sur le PUMA 560, l’inertie des moteurs ramenée à l’axe 2
(4,71 kg·m²) vaut 1,7 à 3,5 fois celle du bras vu du même axe (1,3 à 2,8 kg·m² selon la posture ; tableau A4) ; sur l’axe 1,
c’est l’inverse (1,14 contre 1,4 à 3,9). Ne pas comparer à 0,539 kg·m², l’inertie du segment 2 autour de son centre de
gravité (correction du 2026-12-24). C’est la mesure qui justifie le curseur
« rapport de réduction » de la manip ci-dessous.

**Manip.** Sur le 2R : pendant un MoveJ, tracer τ1 et τ2 décomposés en trois couleurs (inertie, centrifuge et Coriolis,
gravité) ; curseur « rapport de réduction » de 1 à 160 : le terme N²·J_m écrase peu à peu les couplages. Bouton « plan
horizontal » (gravité nulle). Montrer que le couple de l’axe 1 change quand seul l’axe 2 accélère (M12).

### 5.2 Frottements

**Énoncé.**

- Coulomb et visqueux : τ_f = τ_c·sgn(q̇) + f_v·q̇
- avec effet Stribeck : τ_f = [τ_c + (τ_s − τ_c)·exp(−|q̇/v_s|^δ)]·sgn(q̇) + f_v·q̇ (τ_s : décollement, v_s : vitesse de Stribeck)
- modèle dynamique LuGre : ż = v − σ₀·|v|·z / g(v) ; F = σ₀·z + σ₁·ż + σ₂·v ; g(v) = F_c + (F_s − F_c)·exp(−(v/v_s)²)

Sources : Armstrong-Hélouvry, Dupont & Canudas de Wit 1994 (*Automatica*) ; Canudas de Wit, Olsson, Åström & Lischinsky 1995
(*IEEE TAC*) [nv]. Relu : [MR] § 8.9.4, p. 315 et fig. 8.15 (visqueux, Coulomb, statique, Stribeck) ; § 8.9.5, p. 316
(souplesse de la flexspline).

**Mesures relues le 2026-12-08** (détail et pages au § 9.9) : [BITT], frottement d’un axe de robot ABB à réducteur RV,
modèle τ_f = F_c + F_s·exp(−|v/v_s|^α) + F_v·v avec v_s ≈ 10,7 rad/s côté moteur et un frottement statique environ 2,35 fois
le frottement de Coulomb [déduit], qui varie avec la charge et la température ; [TUTTLE], réducteur harmonique : couples de
démarrage mesurés, + 80 % à froid, modèle « constant + cubique + périodique » sans vitesse de Stribeck ; [ARMSTRONG],
couples de décollement des six axes du PUMA 560 (6,3 à 1,0 N·m) ; [ISK19], réducteur harmonique CSD 25, paramètres donnés
en polynômes de la température (lu en partie).

**Valeurs.** CSF-17 : couple de démarrage à l’entrée jusqu’à 6,5 N·cm (rapport 30) ou 2,9 N·cm (rapport 100) ; couple de
réversibilité en sortie 2,5 à 3,2 N·m, soit 10 à 35 % du couple nominal [HD]. Dans un réducteur harmonique, le frottement dépend
aussi de la charge et de la température : relu ci-dessous.

Valeurs relues le 2026-12-07 :

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| Harmonic Drive CSF, couple de démarrage à l’entrée (20 °C), rapport 50 | tailles 17 · 20 · 25 · 32 | 5,1 · 6,6 · 12 · 26 N·cm | [HD] tableau 36, p. 48 |
| idem, rapport 100 | tailles 17 · 20 · 25 · 32 | 2,9 · 3,7 · 6,9 · 15 N·cm | [HD] tableau 36, p. 48 |
| Harmonic Drive, couple à vide à l’entrée (rapport 100, graisse SK-1A, après 2 h à 2 000 tr/min) | tailles 17 · 25 · 32 à 2 000 tr/min et 40 °C | ≈ 3,5 · 10 · 23 N·cm | [HD] p. 44 (lecture de graphique logarithmique, ± 30 %) |
| idem | effet de la température | le couple à vide est multiplié par 3 à 5 environ entre 40 °C et − 10 °C | [HD] p. 44 (graphique) |
| idem | correction pour le rapport 50, taille 17 | + 0,8 N·cm (+ 1,8 au rapport 30 ; + 0,1 au rapport 80) | [HD] tableau 34, p. 45 |
| Harmonic Drive HFUS-2UH taille 25, rapport 50, genou du bipède Rabbit (identification) | frottement sec côté moteur · côté jambe | 0,09 à 0,11 N·m · 4,5 à 5,2 N·m | [ABBA] tableaux 2 et 3 |
| idem | frottement visqueux côté moteur · côté jambe | 2,4 à 4,0 × 10⁻³ N·m·s · 3,1 à 6,9 N·m·s | [ABBA] tableaux 2 et 3 |
| idem | inertie côté moteur · côté jambe | 3,2 à 3,6 × 10⁻⁴ kg·m² · 0,21 à 0,24 kg·m² | [ABBA] tableaux 2 et 3 |
| Nabtesco RV-25N | couple à vide ramené à la sortie | ≈ 15 N·m vers 2 tr/min, ≈ 120 N·m à 57 tr/min (nominal 245 N·m) | [NAB-N] p. 34 (graphique) |
| Kollmorgen AKM24 (moteur seul) | frottement statique · amortissement visqueux | 0,01 N·m · 0,0074 N·m par 1 000 tr/min | [KOLL] p. 21 |

Lecture [déduit] : le frottement sec identifié côté moteur sur ce genou (≈ 0,10 N·m, moteur et courroie compris) est du même
ordre que le couple de démarrage du catalogue pour la même taille et le même rapport (12 N·cm = 0,12 N·m) ; s’y ajoute un terme
côté sortie (≈ 5 N·m) que le catalogue ne donne pas. Ramené à la sortie, le total est d’environ 10 N·m, soit de l’ordre de
15 % du couple nominal d’un taille 25. Tuttle 1992 (rapport du MIT
AITR-1365) : toujours non ouvert, le serveur du MIT a répondu « 429 » à cinq essais.

**Manip.** Faire tracer un cercle lent au 2R : à chaque inversion de sens d’un axe, le frottement sec change de signe et crée
un petit décrochement (défaut de quadrant). Curseurs τ_c, f_v ; bouton « compensation par anticipation ». Tracer la courbe
couple-vitesse mesurée (essai à vitesse constante dans les deux sens).

### 5.3 Souplesse d’articulation et résonance

**Énoncé** (modèle de Spong 1987, articulation = ressort K entre rotor et bras) :

M(q)·q̈ + C·q̇ + g(q) = K·(θ − q) ; B·θ̈ + K·(θ − q) = τ (θ : position du moteur ramenée à l’articulation, B = N²·J_m)

Sur un axe : antirésonance f_a = (1/2π)·√(K / J_bras), résonance f_r = (1/2π)·√(K·(1/B + 1/J_bras)). Avec le codeur côté
moteur, la boucle de vitesse doit rester sous f_a ; au-delà, le bras oscille sans que le codeur le voie.

**Valeurs.** K d’un CSF-17 : 3,4 à 16 kN·m/rad ; CSF-25 : 10 à 57 ; CSF-32 : 24 à 120 [HD] ; RV-20E : 168 kN·m/rad [NAB].
Les premiers modes des robots industriels sont de l’ordre de 10 à 30 Hz : **une mesure relue le 2026-12-08** [KNEVEZ], sur un
KUKA KR 240-2 équipé d’une broche d’usinage de 53 kg, par fonction de transfert au marteau de choc : première
fréquence propre de 15,6 à 19,5 Hz dans la direction Y selon l’extension du bras (dix positions), 17 à 23 Hz dans la
direction X (p. 3-4). C’est un seul robot, gros porteur : pour un petit robot de 7 kg, aucune mesure relue [nv].

**Manip** (complète le labo d’asservissement) : vibration résiduelle en bout de bras après un arrêt, selon la loi de mouvement
(trapèze, S, degré 5) et selon la durée ; mise en forme de la consigne (*input shaping* : deux impulsions séparées d’une
demi-période annulent la vibration, relu le 2026-12-08, voir ci-dessous) ; second codeur en sortie.

**Mise en forme de la consigne, relue le 2026-12-08** dans le mémo d’origine de Singer et Seering [SINGER] (numérisé, lu par
reconnaissance de caractères, formules et pourcentages contrôlés sur l’image) : la consigne est convoluée avec une suite
d’impulsions.

| Suite | Amplitudes | Instants | Robustesse (vibration résiduelle < 5 %) | Source |
|---|---|---|---|---|
| deux impulsions | 1/(1 + K) · K/(1 + K) | 0 · ΔT | fréquence propre connue à ≈ ± 5 % | [SINGER] fig. 2 (p. 8), texte p. 7 |
| trois impulsions (dérivée de l’erreur nulle) | 1/(1 + K)² · 2K/(1 + K)² · K²/(1 + K)² | 0 · ΔT · 2ΔT | ≈ ± 20 % | [SINGER] fig. 4 (p. 10), texte p. 7 |
| quatre impulsions (dérivée seconde nulle) | non relevées | — | − 30 % à + 40 % | [SINGER] texte p. 7 |

avec K = exp(− ζ·π/√(1 − ζ²)) (le dépassement de la réponse indicielle d’un second ordre) et ΔT = π/(ω_0·√(1 − ζ²)) (la
demi-période amortie). Sans amortissement, K = 1 : deux impulsions égales séparées d’une demi-période. Prix à payer : le
mouvement s’allonge de l’ordre d’une période du premier mode (résumé). La suite à deux impulsions est l’ancien « Posicast »
(1958), peu employé seul parce qu’il n’est pas robuste (p. 12).

### 5.4 Détection de collision

**Énoncé** (résidu de moment généralisé ; De Luca, Albu-Schäffer, Haddadin & Hirzinger 2006 ; synthèse : Haddadin, De Luca &
Albu-Schäffer 2017, *IEEE T-RO* : ces deux articles n’ont pas pu être ouverts [nv]. **Relu** dans Haddadin, Albu-Schäffer,
De Luca & Hirzinger, IROS 2008 [HADD08] : observateur sur p = M(q)·q̇ ; éq. (4) r̂_i = K_O,i/(s + K_O,i)·τ_ext,i, constante de
temps T_O = 1/K_O ; éq. (5) collision détectée si |r̂_i| dépasse un seuil, réglé à **10 % du couple nominal maximal de
l’articulation** (« les réalisations actuelles permettent même 3 à 5 % ») ; limites : erreurs de modèle et bruit des capteurs ;
robot LWR III à capteurs de couple, essais jusqu’à 2,7 m/s ; force de contact maintenue sous 75 N, pour 150 N admis par
l’ISO 10218 de l’époque). Avec p = M(q)·q̇ :

r(t) = K_I · [ p(t) − ∫₀ᵗ (τ + Cᵀ(q, q̇)·q̇ − g(q) + r) ds − p(0) ]

Alors ṙ = K_I·(τ_ext − r) : r est le couple extérieur filtré au premier ordre, composante par composante. Il ne faut ni
l’accélération ni l’inverse de M. Limite pratique : tout ce que le modèle ignore (frottement surtout) apparaît dans r, d’où
un seuil ; un capteur de couple en sortie de réducteur supprime l’incertitude du frottement (§ 3.12).

**Limites biomécaniques** (ISO/TS 15066, reprises dans [DGUV, tableau A.2] ; contact quasi statique ; en contact transitoire :
valeurs × 2, sauf crâne, front et visage, pour lesquels le tableau ne donne aucun multiplicateur) :

| Zone du corps | Force (N) | Pression (N/cm²) | Raideur du ressort de mesure (N/mm) |
|---|---|---|---|
| Crâne et front | 130 | 130 (front) · 110 (tempe) | 150 |
| Visage | 65 | 110 | 75 |
| Cou | 150 | 140 · 210 | 50 |
| Dos et épaules | 210 | 160 · 210 | 35 |
| Thorax | 140 | 120 (sternum) · 170 | 25 |
| Abdomen | 110 | 140 | 10 |
| Bassin | 180 | 210 | 25 |
| Bras et coudes | 150 | 190 · 220 | 30 |
| Avant-bras et poignets | 160 | 190 · 180 | 40 |
| Mains et doigts | 140 | 190 à 300 | 75 |
| Cuisses et genoux | 220 | 250 · 220 | 50 |
| Jambes | 130 | 220 · 210 | 60 |

Les quatre modes de collaboration : arrêt de sécurité contrôlé, guidage manuel, contrôle de la vitesse et de la distance,
limitation de la puissance et de la force [DGUV].

**Vitesse admissible** (modèle à deux masses et un ressort de l’ISO/TS 15066, annexe A ; le texte de la spécification n’a
pas été ouvert, les formules sont **relues dans un article en accès libre qui les reprend** [KIRSCH], éq. (1) à (3)) : énergie
transférée E = F² / (2·k) = ½·μ·v², donc F = v_rel·√(μ·k) et v_max = F_max / √(μ·k), avec μ = (1/m_H + 1/m_R)⁻¹ et
m_R = M/2 + m_charge (M : masse totale des parties mobiles du robot). Paramètres cités par [KIRSCH] d’après l’annexe A :
main m_H = 0,6 kg, k = 75 N/mm ; dos m_H = 40 kg, k = 35 N/mm ; forces maximales en transitoire 280 N (main) et 420 N (dos).
Les auteurs signalent que m_R = M/2 + m_charge est un modèle grossier, et que les définitions « transitoire » et « quasi
statique » de la spécification se contredisent pour un contact bref avec coincement. Selon l’INRS, ce modèle sera intégré à
l’ISO 10218-2 (annexe M) [INRS-6540] p. 19.
Exemple [déduit] : main, 280 N en transitoire, k = 75 N/mm, m_H = 0,6 kg, m_R = 10 kg : μ = 0,57 kg, v_max ≈ 1,4 m/s.

**Manip.** Un bras 2R ou 3R avance vers un obstacle élastique ; afficher τ_moteur, τ_modèle et r ; curseurs : seuil, gain K_I,
erreur de modèle de frottement ; lire la force de contact au moment de la détection et la comparer à la limite de la zone du
corps choisie. Réactions au choix : arrêt, recul, mode « flottant » (couple nul hors gravité).

### 5.5 Répétabilité, exactitude et étalonnage

**Énoncé** (ISO 9283 ; norme non ouverte, définitions relues dans [ISO9283] ; **formules relues le 2026-12-08** dans un
rapport du NIST qui les reprend, [NIST-4478] éq. (4.5) à (4.13), recopiées au § 9.6) : on commande 30 fois la même pose,
toujours depuis le même côté.

- exactitude de pose AP : distance entre la pose commandée et le **barycentre** des poses atteintes
- répétabilité de pose RP = l̄ + 3·S_l : l̄ est la distance moyenne des poses atteintes à leur barycentre, S_l son écart type

La répétabilité vient de ce qui n’est pas reproductible (jeux, frottement, résolution, température) ; l’exactitude, des
écarts entre le robot réel et son modèle : zéros des codeurs, longueurs, parallélisme et perpendicularité des axes, souplesse
sous le poids, erreurs des réducteurs. Un robot fait souvent ± 0,01 à 0,1 mm en répétabilité [FANUC-LR, ABB-360] et autour du
millimètre en exactitude avant étalonnage : **relu**, tableau ci-dessous.

| Référence | Grandeur | Valeur | Source |
|---|---|---|---|
| ISO 9283:1990, extrait officiel | définitions | 3.1 « cluster » : ensemble des poses atteintes pour une même pose commandée ; 3.2 barycentre ; sigles AP, RP, AT, RT ; § 7.2 « Pose accuracy and pose repeatability » | [ISO9283-P] (sommaire et § 3 à 5 seulement ; les formules du § 7.2 ne sont pas dans l’extrait) |
| ABB IRB 1600-6/1.45 (mémoire de A. Nubiola, ÉTS, dir. I. Bonev) | erreur de position moyenne / maximale **avant** étalonnage (modèle nominal) | **0,979 mm / 2,326 mm** | [NUBIOLA] résumé, p. VI-VII |
| idem | après étalonnage (modèle à 34 paramètres) | 0,329 mm / 0,916 mm (≈ 1 000 mesures au laser de poursuite, charge de 6 kg, 8 points sur l’outil) | [NUBIOLA] résumé |
| idem | répétabilité unidirectionnelle mesurée (30 cycles, 5 poses du cube ISO, 2 kg) | 17 à 25 µm (P1, P4, P5) · 30 à 37 µm (P2, P3), pour 20 µm annoncés | [NUBIOLA] annexe I, p. 113-115 |
| idem | conditions dégradées (ordre aléatoire, sans temps de stabilisation) | 43 à 162 µm | [NUBIOLA] tableau A I-3 |
| idem | remarques | les fabricants donnent la répétabilité **unidirectionnelle** ; la multidirectionnelle peut être le double ou pire ; l’exactitude est bornée par la répétabilité multidirectionnelle | [NUBIOLA] introduction, p. 1 |
| Mitsubishi PA10-6CE (cité par Nubiola) | moyenne / maximum avant → après étalonnage | 1,77 / 4,0 mm → 0,55 / 0,92 mm | [NUBIOLA] p. 18 (citation d’un autre article) |
| ABB, option Absolute Accuracy | écart entre robot virtuel et robot réel | « typiquement 8 à 15 mm » (tolérances mécaniques et flexion de la structure) | [ABB-AA] p. 2 |
| idem | exactitude après étalonnage | « environ 0,5 mm dans tout le volume » ; exemples : IRB 140 : 0,35 mm en moyenne, maximum 0,75 mm ; IRB 6640 : 0,50 mm, 97 % sous 1 mm, maximum 1,2 mm | [ABB-AA] p. 2 (tableau lu en mise en page) |
| ABB IRB 360-1/1130 (Delta) | AP · RP à 0,1 kg | 0,01 mm · 0,10 mm | [ABB-PS] § 1.6.2 |
| FANUC LR Mate 200iC | RP mesurée | ± 0,009 à ± 0,016 mm | [KURIC] tableau 1 |

Deux ordres de grandeur à ne pas confondre [déduit] : « ≈ 1 mm » est l’erreur du **robot seul** dans son repère de base
(Nubiola), mesurée sur un petit robot ; « 8 à 15 mm » est l’écart typique entre un robot simulé et le vrai (ABB), dû à ses tolérances
mécaniques et à la flexion de sa structure, dans une brochure qui couvre toute une gamme (correction du 2026-12-24 : ce n’est pas
la pose du robot, de l’outil ou des pièces dans la cellule).

**Étalonnage.** On mesure des poses (laser de poursuite), on écrit Δx = J_π(q)·Δπ où π regroupe les paramètres géométriques,
et on résout au sens des moindres carrés sur de nombreuses postures. Pour deux axes presque parallèles, les paramètres de
Denavit-Hartenberg sont mal conditionnés : on ajoute le paramètre β de Hayati (1983) [nv].

**Manip.** Nuage des 30 points autour de la cible, à l’échelle du micromètre, avec le barycentre, AP et RP tracés. Curseurs :
« erreur de zéro de l’axe 2 » (déplace le nuage : exactitude), « jeu » et « bruit » (grossissent le nuage : répétabilité),
« arrivée par l’autre côté » (dédouble le nuage : hystérésis). Puis bouton « étalonner ».

### 5.6 Manipulabilité et ellipsoïdes

**Énoncé** (Yoshikawa 1985, article payant non rouvert [nv] ; **article de 1984 du même auteur relu le 2026-12-08**,
[YOSHI84] éq. (3) et (4) : w = √det(J·Jᵀ), produit des valeurs singulières ; **relu** aussi dans [MR] § 5.4, p. 194-198 : ellipsoïde de manipulabilité de
A = J·Jᵀ, mesures μ1 = √(λ_max/λ_min), μ2 = λ_max/λ_min (conditionnement de A), μ3 = √det A ; ellipsoïde des forces de
B = A⁻¹, demi-axes inverses). Les vitesses d’outil atteignables avec ‖q̇‖ ≤ 1 forment l’ellipsoïde
vᵀ·(J·Jᵀ)⁻¹·v ≤ 1 : axes le long des vecteurs singuliers de J, demi-longueurs égales aux valeurs singulières σ_i.
Mesure de manipulabilité : w = √det(J·Jᵀ) = produit des σ_i (w = |det J| si J est carrée). L’ellipsoïde des **forces**
fᵀ·(J·Jᵀ)·f ≤ 1 a les mêmes axes et les longueurs inverses : là où le robot va vite, il pousse peu.
Pour le 2R : w = L1·L2·|sin q2|, maximal à q2 = ± 90°. Autre mesure : conditionnement σ_max/σ_min.

**Manip.** Dessiner l’ellipse des vitesses et celle des forces au bout du 2R et du 3R, en direct ; elles s’aplatissent à
l’approche d’une singularité. Sur le 3R : faire glisser la posture dans le noyau et voir l’ellipse changer à outil fixe.

### 5.7 Statique : τ = Jᵀ·F

**Énoncé.** Travaux virtuels : τᵀ·δq = Fᵀ·δx et δx = J·δq donnent τ = Jᵀ(q)·F ([MR] § 5.2, éq. (5.26), p. 188). Dualité : les directions où le robot ne peut
pas bouger (singularité) sont celles où il résiste à un effort sans aucun couple moteur.

**Valeurs.** SR-3iA : poussée de 150 N sur l’axe 3 [FANUC-SR]. LR Mate : 7 kg au poignet, moments admissibles 16,6 et
9,4 N·m [FANUC-LR] : une charge de 7 kg ne peut pas avoir son centre à plus de 0,24 m de l’axe 5 [déduit : 16,6 / (7 × 9,81)].

**Manip.** Tirer sur l’outil du 2R avec une flèche de force ; afficher τ1 et τ2 ; bras tendu, effort dans l’axe : couples nuls.
Reprendre l’idée pour vérifier une charge : centre de gravité de l’outil contre moments admissibles du poignet.

### 5.8 Singularités

**6 axes à poignet sphérique.** En écrivant J au centre du poignet W, le déterminant se factorise en un terme de bras et un
terme de poignet [nv : Siciliano ch. 3 ; Khalil & Dombre]. Trois familles :

- **épaule** : W est sur l’axe 1 (q1 indéterminé) ;
- **coude** : W est dans le plan des axes 2 et 3, bras tendu ou replié. Avec le déport de l’axe 3 du LR Mate (35 mm pour
  335 mm), cela arrive à environ 6° de l’alignement apparent de l’avant-bras [déduit : atan(35/335)] ;
- **poignet** : axes 4 et 6 alignés, q5 = 0 (seule la somme q4 + q6 compte).

Près d’une singularité, un MoveL demande des vitesses articulaires énormes ; les baies ralentissent ou refusent.

**SCARA.** Partie plane : det J = L1·L2·sin q2 ; singularité bras tendu (q2 = 0) ; deux postures (bras gauche ou droit).

**Delta.** Relation A·ẋ = B·q̇ : les lignes de A sont les directions des avant-bras, B est diagonale.

- type 1 (série) : un terme de B s’annule, bras et avant-bras alignés : bord de l’espace de travail, on perd une direction de vitesse ;
- type 2 (parallèle) : det A = 0, les trois directions d’avant-bras sont coplanaires ou parallèles : la plateforme gagne une
  mobilité **non commandée**, la raideur s’effondre. À éviter absolument : elles limitent l’espace de travail utile.

Classification : Gosselin & Angeles 1990 ; Merlet, *Parallel Robots* [nv]. Relu : [MR] § 5.3, p. 189 (singularités des
chaînes ouvertes) et § 7.3, p. 254 (chaînes fermées : singularités d’actionneur, de l’espace des configurations et de
l’organe terminal) ; la thèse de Clavel traite les singularités du Delta au § 2.2.4 [CLAVEL] (sommaire lu, texte numérisé non exploité).

**Manip.** Afficher les trois facteurs du déterminant du 6 axes en barres ; MoveL traversant q5 = 0 avec la vitesse de l’axe 4
qui s’envole. Delta : colorer l’espace de travail selon det A.

### 5.9 Les 8 solutions du MGI d’un 6 axes

**Énoncé.** Si trois axes consécutifs se coupent (poignet sphérique), le MGI se résout en forme fermée en découplant position
et orientation (Pieper 1968 [nv]). On obtient 2 (épaule avant ou arrière) × 2 (coude haut ou bas) × 2 (poignet retourné ou non)
= **8** postures ; davantage si un axe dépasse ± 180° (q4 ou q6 à ± 360° près). Un 6R quelconque peut avoir jusqu’à 16
solutions (Primrose 1986 ; Raghavan & Roth 1990 [nv]).

**Manip.** Déjà présente dans la leçon. À ajouter : laquelle des 8 est permise par les butées, et le changement de posture
impossible en MoveL sans passer par une singularité.

### 5.10 Conventions de Denavit-Hartenberg et produit d’exponentielles

| Convention | Transformation du repère i − 1 au repère i | Repère i | Ouvrages |
|---|---|---|---|
| Classique (Denavit & Hartenberg 1955) | Rot_z(θ_i) · Trans_z(d_i) · Trans_x(a_i) · Rot_x(α_i) | à l’extrémité aval du corps i, sur l’axe i + 1 | Siciliano, Spong, Paul |
| Modifiée (Khalil & Kleinfinger 1986 ; Craig) | Rot_x(α_{i−1}) · Trans_x(a_{i−1}) · Rot_z(θ_i) · Trans_z(d_i) | sur l’axe i | Khalil & Dombre (école française), Craig |
| Produit d’exponentielles (Brockett 1984) | T(θ) = exp([S1]·θ1) ··· exp([Sn]·θn) · M | un seul repère de base et un repère d’outil ; S_i = torseur de l’axe i en position zéro | Lynch & Park, ch. 4 ; Murray, Li & Sastry |

Les deux tables de Denavit-Hartenberg d’un même robot diffèrent (indices décalés) : toujours dire laquelle on emploie.
Le produit d’exponentielles n’a pas besoin de repères intermédiaires et reste régulier quand deux axes sont parallèles.
Relu : [MR] éq. (4.14), p. 140 (produit d’exponentielles) et annexe C, p. 587 (paramètres de Denavit-Hartenberg et comparaison
des deux représentations). Les ouvrages de Siciliano, Spong, Craig et Khalil & Dombre n’ont pas été rouverts [nv].

**Manip.** Afficher les repères du 6 axes selon chaque convention, la table correspondante, et vérifier que les trois calculs
donnent la même pose (à 1e-13 mm).

### 5.11 Lois de mouvement

Pour une distance d, une vitesse maximale v, une accélération a, un à-coup j :

| Loi | Durée | Maxima pour une durée T | Remarque |
|---|---|---|---|
| Trapèze de vitesse | T = d/v + v/a si d ≥ v²/a ; sinon triangle : T = 2·√(d/a) | — | accélération discontinue : à-coup infini, excite les résonances |
| Courbe en S (à-coup limité, 7 segments) | T = d/v + v/a + a/j si les trois limites sont atteintes | — | la plus utilisée par les baies |
| Polynôme de degré 3 | — | v = 1,5·d/T ; a = 6·d/T² | accélération non nulle aux bouts |
| Polynôme de degré 5 : s = 10τ³ − 15τ⁴ + 6τ⁵ | — | v = 1,875·d/T ; a = 5,77·d/T² ; j = 60·d/T³ | vitesse et accélération nulles aux bouts |

Les coefficients du degré 5 se vérifient en dérivant : ṡ = 30τ²(1 − τ)², maximum 15/8 ; s̈ = 60τ(1 − τ)(1 − 2τ), maximum 10/√3.
Source relue : [MR] § 9.2.2, p. 330-335 : polynôme de degré 3, éq. (9.9) à (9.13) ; degré 5, exercice 9.5 et fig. 9.4
(ṡ_max = 15/(8T), s̈_max = 10/(√3·T²)) ; trapèze, éq. (9.14) à (9.24) ; courbe en S à 7 segments, fig. 9.6. Biagiotti &
Melchiorri 2008 : non rouvert [nv].

**Manip.** Existe déjà (`PROFILES`, `timeLaw`). À ajouter : la vibration résiduelle du bras souple selon la loi (lien avec § 5.3),
et le temps de cycle 25 / 305 / 25 du Delta selon les limites v, a, j.

### 5.12 Redondance (plan 3R)

**Énoncé.** Avec n articulations pour m < n coordonnées de tâche, J (m × n) a un noyau de dimension n − m (1 pour le 3R en
position) : des vitesses articulaires qui ne bougent pas l’outil (mouvement interne).

- solution générale : q̇ = J⁺·ẋ + (I − J⁺·J)·z, avec J⁺ = Jᵀ·(J·Jᵀ)⁻¹ : la pseudo-inverse donne la solution de norme minimale
- gradient projeté (Liégeois 1977) : z = −k·∇H(q) pour optimiser un critère H (éloignement des butées, manipulabilité, obstacle)
- pseudo-inverse pondérée : J_W⁺ = W⁻¹·Jᵀ·(J·W⁻¹·Jᵀ)⁻¹ (minimise q̇ᵀ·W·q̇ ; W = M(q) donne l’énergie cinétique)
- près d’une singularité : moindres carrés amortis J♯ = Jᵀ·(J·Jᵀ + λ²·I)⁻¹ (Nakamura & Hanafusa 1986 ; Wampler 1986)
- la pseudo-inverse n’est **pas répétable** : un trajet fermé de l’outil ne ramène pas les articulations à leur départ
  (Klein & Huang 1983)

Sources : relu dans [MR] § 6.3, éq. (6.7) θ̇ = J†·V_d, p. 230-232, avec la pseudo-inverse pondérée M⁻¹·Jᵀ·(J·M⁻¹·Jᵀ)⁻¹.
Liégeois est déjà cité par la leçon. Nakamura & Hanafusa, Wampler, Klein & Huang : articles non rouverts [nv] ; **reprises
relues le 2026-12-08** : [BUSS] (projecteur du noyau, moindres carrés amortis, choix de λ), [NASA-RED] (non-répétabilité de
la pseudo-inverse), [ETH-RD] éq. (2.196) à (2.199) (norme minimale, solution générale, projecteur). Détail au § 9.10.

**Manip.** Faire décrire dix fois le même carré au 3R avec la pseudo-inverse : la posture dérive. Puis activer un critère
dans le noyau (rappel vers une posture de référence) : la dérive disparaît. Afficher le vecteur du noyau en direct.

---

## 6. Propositions classées

### 6.1 Corrections immédiates (par ordre d’importance)

| N° | Où | Correction | Détail |
|---|---|---|---|
| 1 | `src/inspecteur/labo_1_hd.js:80` | 70 N·m n’est pas le saut de dents : c’est la limite de crête momentanée. Cliquet à 150 N·m (rapport 50) ou 100 N·m (rapport 30). | § 1.2 |
| 2 | `labo_1_hd.js:5`, `:91`, `:95` | Géométrie de rapport 30, valeurs de CSF-17-50 : aligner (100 / 102 dents, ou `K: [0.99, 1.28, 1.95], Tn: 8.8, Tr: 16, Tm: 30, h: 1.5`). | § 1.2 |
| 3 | `labo_1_hd.js:90`, `src/inspecteur/fiches.js:95` | La durée de vie est celle du roulement du générateur d’onde (L10 = 7 000 h, loi en cube), pas la fatigue de la flexspline. | § 1.2 |
| 4 | `fiches.js:186` | « Le rotor tourne 4 fois moins vite que le champ électrique » : faux. Rotor synchrone du champ tournant ; fréquence électrique = 4 × fréquence de rotation. | § 2.1 |
| 5 | `src/inspecteur/labo_2_rv.js:86`, `:105` | « Sept fois plus » raide qu’un harmonique : c’est 1 à 2,5 fois à couple nominal égal. Courbe de comparaison : CSF-32-100. | § 1.3 |
| 6 | `labo_2_rv.js:107` (et `docs/INTERIEURS.md:17`) | Le RV équipe les 6 axes moyens et gros. Le LR Mate 200iD a six harmoniques. | § 1.3, § 4.1 |
| 7 | `labo_2_rv.js:6`, `src/inspecteur/meca.js:7`, `fiches.js:62`, `:214` | Rapport 36,3 et premier étage d’un RV-C, couples d’un RV-20E : choisir RV-27C (265 · 662 · 1 323 N·m, 147 N·m/′) ou RV-20E en rapport 121. | § 1.3 |
| 8 | `src/inspecteur/labo_5_vis.js:6`, `:25`, `fiches.js:67-68`, `:116`, `:120` | Ø 20 au pas de 16 n’existe pas (pas = diamètre) ; la réduction × 2,5 est incompatible avec 1 800 mm/s. Prendre BNS 1616 (d_p 16,65 mm) et une courroie proche de 1 : 1 sur l’axe 3. | § 1.6 |
| 9 | `labo_2_rv.js:97`, `fiches.js:219`, `:222`, `meca.js:131` | 1/39 ou 1/40 de tour : dire le repère, une seule formulation. | § 1.3 |
| 10 | `fiches.js:18` | Graisse : appoint de 2 à 3 ml par axe (Harmonic 4B No.2), pas un renouvellement. | § 2.1 |
| 11 | `src/inspecteur/labo_8_ventouse.js:96` | Coefficients Schmalz : 1,5 · 2 · 2,5 (pivotement) ; ajouter le cas III (ventouse verticale). Débit `vtQ0` : 12 L/min. Fait le 2026-12-24 (texte et débit ; pas de mode vertical). | § 1.9, § 1.12 |
| 12 | `src/inspecteur/labo_3_frein.js:114` | Reformuler l’exigence de la norme ; citer ISO 13855 ; ajouter les arrêts réels du LR Mate (0,28 à 0,35 s, 43 à 82°) et les 500 arrêts d’urgence d’un frein réel. | § 1.4 |
| 13 | `src/inspecteur/labo_6_variateur.js:101` | STO ne freine pas : arrêt de catégorie 1 (freinage commandé, puis coupure). | § 1.7 |
| 14 | `labo_1_hd.js:5` (`h`), `:92` | Hystérésis : 1′ (rapport 50) ou 3′ (rapport 30), pas 2′. | § 1.2 |
| 15 | `src/inspecteur/phys.js:301`, `fiches.js:97` | La force s’exerce sur les dents ; le roulement souple « réduit » le frottement. | § 1.1, § 2.1 |
| 16 | `src/inspecteur/labo_7_asserv.js:6`, `:21` | Dire que les 60 N·m sont la limite du réducteur ; étendre la raideur jusqu’à 170 kN·m/rad (RV). | § 1.8 |

**État au 2026-12-07 (après l’audit).** Les tableaux des § 1 et 2 décrivent le code **avant** correction. Faites le jour même,
sans changer les numéros de ligne : n° 1, 2 et 14 (le labo suit le CSF-17 de rapport 30 : `K: [0.99, 1.28, 1.95]`, 8,8 · 16 · 30 N·m,
cliquet 100 N·m, hystérésis 3′, curseur ± 40 N·m), n° 3, 4, 5 (courbe CSF-32-100), 6 (texte du labo et `docs/INTERIEURS.md`), 10,
la moitié du n° 15 (`fiches.js:97`), et la phrase « le réducteur ne vibre pas » du § 1.3. Pour le n° 7, la note du labo RV dit
maintenant que le modèle mélange un RV-C et un RV-20E ; le choix entre les deux reste à faire. **Restent** : n° 7 (choix et
modèle 3D), 8, 9, 11, 12, 13, 15 (`phys.js:301`), 16, et tout ce qui est classé « acceptable » ou « manque » aux § 1 et 2.

### 6.2 Nouveaux labos

**A. Courroie crantée** (axes 3 et 4 du SCARA ; poignet du 6 axes). Ce que la physique doit montrer :

- le rapport exact Z2/Z1, sans glissement, mais avec une **souplesse** : Δθ = T_e / (k·d/2), k = E·A/L ; courbe d’erreur de
  position sous effort, et résonance avec l’inertie menée ;
- la **tension de pose** T_0 : brins à T_0 ± T_e/2 ; quand le brin mou tombe à zéro (T_e = 2·T_0), la courroie saute une dent :
  la position est décalée d’un pas pour toujours (lien avec le calage des axes) ; trop tendue, elle use les roulements ;
- la mesure de tension par la fréquence du brin : f = (1/2L)·√(T/m) : « pincer » la courroie et lire la fréquence ;
- valeurs de catalogue : relues depuis (Gates GT3 et HTD, pas de 3 et 5 mm : raideur, masse linéique, effort admissible,
  tension de pose), voir § 3.7 et le tableau prêt à copier du § 9.1.

Les valeurs chiffrées des dix labos de cette liste (A à E et F.1 à F.5) sont rassemblées au **§ 9**.

**B. Roulement à rouleaux croisés** (sortie des harmoniques, cobot). À montrer :

- les rouleaux croisés à 90° : une rangée reprend radial, axial et moment (vue en coupe, lignes de contact) ;
- basculement θ = M / K_m avec les valeurs du tableau du § 3.8 ; curseurs « charge » et « porte-à-faux » ; lecture du
  déplacement en bout de bras (34 µm pour 3 kg à 0,3 m sur une taille 17) ;
- comparaison avec deux roulements à billes écartés (la raideur en basculement croît comme le carré de l’écartement) ;
- limites : moment admissible (64 N·m pour la taille 17), durée de vie L10 = (C/P)^(10/3), sécurité statique C_0/P_0.

**C. Capteur de couple et détection de collision** (cobot). À montrer :

- le capteur : moyeu à rayons, jauges, pont complet, signal proportionnel au couple ; étendues réelles : ± 30 à ± 165 N·m [DLR] ;
- les trois façons d’estimer le couple extérieur : courant moteur (pollué par le frottement du réducteur), double codeur
  (pollué par l’hystérésis, 1 à 3′), capteur en sortie (propre) ;
- le résidu de moment généralisé r (§ 5.4) : montée en 1/K_I, seuil, fausses alertes si le modèle est mauvais ;
- la force de contact au moment de la détection, comparée aux limites du tableau du § 5.4 (140 N sur la main, 65 N au visage) ;
- la vitesse admissible v = F_max / √(μ·k) selon la masse en mouvement.

**D. Pince** (ateliers de prise). À montrer :

- frottement contre forme : m·(g + a)·S ≤ μ·F ; la « masse recommandée » d’un catalogue cache μ = 0,1 et S = 2 ;
- pneumatique : force = pression × surface × rapport du coin ; elle baisse avec la longueur des doigts ; perte de la pièce à
  la coupure d’air sans ressort de maintien ;
- électrique : force réglable de 20 à 235 N, vitesse de 20 à 150 mm/s, course de 85 mm [ROB] ; détection de prise par le courant ;
- accélération maximale du robot avant que la pièce glisse (lien avec le labo de la ventouse).

**E. Renvoi conique du poignet** (6 axes). À montrer :

- le couple conique : rapport, cônes primitifs dont les sommets sont au centre du poignet ;
- le **couplage** : tourner l’axe 5 seul fait tourner la bride de l’axe 6 si le moteur 6 ne compense pas ; afficher la matrice
  triangulaire moteurs → articulations et un bouton « compensation » ;
- le jeu des dentures (réglage par cales) et son effet sur la répétabilité de l’axe 6 ;
- à présenter comme un schéma de principe (la transmission exacte du LR Mate n’est pas publiée).

**F. Nouveaux labos « robot entier »** (hors organes), par ordre d’intérêt pédagogique :

1. **Répétabilité et exactitude** (§ 5.5) : la confusion la plus fréquente, et un visuel simple (nuage de 30 points).
2. **Dynamique du 2R** (§ 5.1) : couples décomposés, effet du rapport de réduction.
3. **Ellipses de vitesse et de force** (§ 5.6, § 5.7) sur le 2R et le 3R.
4. **Frottement et défaut d’inversion** (§ 5.2).
5. **Dérive de la pseudo-inverse** sur le 3R (§ 5.12).

### 6.3 Détails de modélisation 3D à ajouter ou corriger

| Organe | Détail | Source |
|---|---|---|
| Harmonic Drive | Nombre de dents selon la référence choisie (100 / 102 pour un rapport 50) ; **accouplement d’Oldham** entre moyeu et came ; cage du roulement souple ; gobelet à fond mince et moyeu épais ; taille 17 : Ø 60 × 32,5 mm, 0,15 kg | [HD] |
| Harmonic Drive (unité) | Roulement à rouleaux croisés en sortie, bague intérieure = bride de sortie ; Ø primitif 42,5 mm sur une taille 17 | [HD] |
| Réducteur RV | Choisir : RV-C (centre creux, moteur décalé avec pignon d’attaque) ou RV-E (petit pignon dans l’axe, grandes roues) ; deux gros roulements à contact oblique ; RV-27C : Ø 182 mm | [NAB, NAB-C] |
| 6 axes (LR Mate) | Deux tailles de réducteurs harmoniques (J1 et J2 plus gros) ; moteurs J5 et J6 **dans l’avant-bras** ; boîtier de 4 piles C dans le socle ; butées de J1 et J3 | [FANUC-MAN] |
| 6 axes, poignet | Renvoi conique à denture spirale, sommets des cônes au centre W ; à étiqueter « schéma de principe » | § 3.9 |
| SCARA | Tige **creuse** (Ø 16, alésage 11) ; pas égal au diamètre (hélice à 17°) ; deux écrous à roulement d’appui intégré, chacun avec sa poulie ; butées en caoutchouc | [THK] |
| Delta | **Ensembles à ressorts** (crochets et ressort) entre les deux barres de chaque parallélogramme ; coupelles (bagues de palier) sur des billes ; arbre télescopique à deux cardans ; moteur de l’axe 4 et carte de mesure dans le carter ; bloc éjecteur du kit de vide | [ABB-MAN] |
| Frein | Disque à garnitures sur moyeu cannelé, armature, culasse à bobine annulaire, ressorts dans la culasse ; Ø 62 mm pour 3,3 N·m | [KEN] |
| Servomoteur | Bobines sur dents (têtes courtes), aimants en tuiles, frein puis codeur à l’arrière, deux connecteurs | § 3.1 |
| Cobot | **Capteur de couple à rayons** entre la sortie de l’harmonique et le bras ; roulement croisé à section mince ; second codeur en anneau ; carte variateur dans l’articulation | [DLR] |
| Codeur | Disque de verre, pistes absolues et incrémentale, DEL et réticule de part et d’autre | § 3.3 |
| Ventouse | Bloc éjecteur avec tuyère, silencieux, vacuostat, deux électrovannes | § 3.13 |

---

## 7. Glossaire français – anglais

Les termes ci-dessous sont ceux des ouvrages français (Khalil & Dombre, *Modélisation, identification et commande des robots* ;
*Techniques de l’Ingénieur*) et de l’usage industriel. **Mise à jour du 2026-12-07** : l’extrait officiel gratuit de
l’ISO 8373:2021(F) (articles 3.1 à 4.17) a été relu [ISO8373] ; la norme emploie des termes parfois **différents** de l’usage :

| Terme de l’ISO 8373:2021(F) | Article | Usage courant (tableau ci-dessous) | Anglais |
|---|---|---|---|
| maillon | 4.7 | corps, segment | link |
| articulation ; articulation prismatique ; articulation pivot | 4.8 ; 4.8.1 ; 4.8.2 | articulation ; prismatique ; rotoïde | joint ; prismatic joint ; revolute joint |
| terminal | 4.12 | organe terminal, effecteur | end effector |
| préhenseur | 4.13 | pince, préhenseur | gripper |
| bras robotique (axes principaux) ; poignet robotique (axes secondaires) | 4.2 ; 4.3 | bras ; poignet | robotic arm ; robotic wrist |
| base ; interface mécanique | 4.9 ; 4.11 | embase ; bride | base ; mechanical interface |
| manipulateur ; robot articulé ; robot SCARA ; robot parallèle (robot à maillons parallèles) | 4.14 ; 4.14.5 ; 4.14.6 ; 4.14.7 | idem | manipulator ; articulated robot ; SCARA robot ; parallel robot |
| robot industriel ; système de robot industriel ; opérateur ; collaboration | 3.6 ; 3.9 ; 3.11 ; 3.13 | idem | industrial robot ; … |

Définition 3.1 : robot = « mécanisme programmable actionné avec un degré d’autonomie pour effectuer des opérations de
locomotion, de manipulation ou de positionnement ». Les articles 5 à 9 (pose, exactitude, répétabilité, point d’outil) ne sont
pas dans l’extrait gratuit : pour ces termes, ne pas écrire « selon l’ISO 8373 ».

| Français | Anglais | Remarque |
|---|---|---|
| à-coup | jerk | dérivée de l’accélération |
| anticipation | feedforward | |
| arrêt d’urgence · arrêt de protection | emergency stop · protective stop | ISO 10218-1 |
| articulation · axe | joint · axis | rotoïde (*revolute*), prismatique (*prismatic*) |
| baie (armoire) de commande | controller, control cabinet | |
| bus continu | DC link, DC bus | |
| capteur de couple d’articulation | joint torque sensor | |
| charge nominale · charge utile | rated load · payload | |
| cliquet (saut de dents) | ratcheting | harmonique |
| cloche flexible, flexspline | flexspline | pas de terme français établi |
| codeur absolu multitour | multi-turn absolute encoder | |
| commande vectorielle | field-oriented control (FOC) | |
| corps (segment) | link | |
| couple de détente | cogging torque | |
| couple de réversibilité | backdriving torque | |
| courroie crantée (synchrone) | timing belt, synchronous belt | |
| couronne rigide | circular spline | harmonique |
| défluxage | field weakening | |
| degré de liberté | degree of freedom (DOF) | |
| dispositif de validation (trois positions) | enabling device | pupitre |
| éjecteur (générateur de vide) | vacuum ejector, vacuum generator | |
| équilibreur | counterbalance, balancer | |
| erreur de traînage | following error, tracking error | |
| espace de travail · espace articulaire · espace opérationnel | workspace · joint space · task (operational) space | |
| étalonnage | calibration | |
| exactitude de pose | pose accuracy (AP) | ISO 9283 ; « précision » est ambigu |
| flambage | buckling | |
| force contre-électromotrice (fcem) | back-EMF | |
| frein à manque de courant | power-off brake, spring-applied brake, fail-safe brake | |
| générateur d’onde | wave generator | |
| jacobienne (matrice) | Jacobian | |
| jeu · mouvement perdu | backlash · lost motion | lost motion : mesuré à ± 3 % du couple nominal |
| limitation de la puissance et de la force | power and force limiting (PFL) | ISO/TS 15066 |
| loi de mouvement | motion profile, motion law | |
| manipulabilité | manipulability | |
| modèle géométrique direct (MGD) · inverse (MGI) | forward (direct) · inverse kinematics | école française : « géométrique » pour les positions |
| modèle cinématique direct | differential (velocity) kinematics | école française : « cinématique » pour les vitesses |
| modèle dynamique | dynamic model, equations of motion | |
| modulation de largeur d’impulsions (MLI) | pulse-width modulation (PWM) | |
| mors, doigts | jaws, fingers | |
| noyau | null space | |
| onduleur | inverter | |
| organe terminal, effecteur | end effector | |
| plateforme mobile (nacelle) | moving platform, travelling plate | Delta |
| point d’outil, centre d’outil (CDO) | tool centre point (TCP) | |
| pose | pose | position et orientation |
| pupitre d’apprentissage | teach pendant | |
| raideur en torsion · en basculement | torsional stiffness · moment (tilting) rigidity | |
| réducteur à onde de déformation | strain wave gear | « Harmonic Drive » est une marque |
| réducteur cycloïdal | cycloidal drive (gear) | « RV » est une marque de Nabtesco |
| répétabilité de pose | pose repeatability (RP) | ISO 9283 |
| robot collaboratif (cobot) | collaborative robot | la norme parle d’« application collaborative » |
| robot parallèle · robot sériel | parallel · serial robot | |
| roulement à rouleaux croisés | crossed roller bearing | |
| singularité | singularity | |
| suppression sûre du couple | safe torque off (STO) | IEC 61800-5-2 |
| temps mort | dead time | onduleur |
| variateur (servovariateur) | servo drive, servo amplifier | |
| ventouse | suction cup, vacuum cup | |
| vis à billes · cannelure à billes | ball screw · ball spline | |
| vilebrequin (arbre excentrique) | crankshaft, eccentric shaft | RV |

---

## 8. Sources

### 8.1 Documents ouverts et relus

« PDF » : fichier téléchargé hors du dépôt et lu page par page. « Page » : page web ouverte. « Extraits » : seuls des
extraits renvoyés par le moteur de recherche ont été lus, la page elle-même n’a pas pu être ouverte en entier.

| Clé | Document | URL | Lu comment | A servi à établir |
|---|---|---|---|---|
| [HD] | Harmonic Drive LLC, catalogue *CSF & CSG Component Sets and Housed Units* | https://web.archive.org/web/20240705062155/https://www.harmonicdrive.net/_hd/content/documents/csf-csg.pdf | PDF | Couples, cliquet, flambage, durée de vie, raideurs, hystérésis, couples de démarrage et de réversibilité, jeu d’Oldham, dimensions, roulement croisé, graisse 4B No.2 |
| [HDS-607] | Harmonic Drive Systems Inc., brevet US 7 694 607 B2 (S. Ishikawa, N. Takizawa), *Wave gear drive with continuous meshing, high ratcheting torque tooth profile*, 2010 ; et US 4 823 638 A (S. Ishikawa), *Tooth profile of spline of strain wave gearing*, 1989 | https://patents.google.com/patent/US7694607B2/en · https://patents.google.com/patent/US4823638A/en | Pages (2026-12-09) | Trajectoire d’une dent en crémaillère x = ½mn(η − κ sin η), y = κmn(1 − cos η), flexion κmn de la fibre neutre au grand axe ; profils « S » : homothétie de rapport λ (½ dans US 4 823 638) de la trajectoire, flanc de la flexspline par rotation de 180° |
| [SKF-671] | SKF Aerospace France, brevet US 9 464 671 B2 (Y. Hebrard) | https://patents.google.com/patent/US9464671B2/en | Page (2026-12-09) | FTF = ½(1 − D_w/d_m·cos α), une seule bague tournante, roulement sans glissement |
| [DONG] | H. Dong, K.-L. Ting, D. Wang, *Kinematic fundamentals of planar harmonic drives*, ASME J. Mech. Des. 133 (2011) 011007 | https://doi.org/10.1115/1.4003140 | Extraits (résumé) | La dent de la flexspline est un solide dont le mouvement est fixé par le générateur d’onde et le rapport |
| [NAB] | Nabtesco, pages RDP-20E et série RV-E | https://www.nabtesco.de/en/product/rdp-20e · https://precision.nabtesco.com/en/products/detail/RV-E | Pages | Valeurs du RV-20E, rapports 57 à 161 |
| [NAB-C] | Nabtesco, pages RV-27C et série RV-C | https://www.nabtesco.de/en/product/rv-27c · https://precision.nabtesco.com/en/products/detail/RV-C | Pages | Rapports 27 à 37,3 de la série à arbre creux, valeurs du RV-27C |
| [NAB-P] | Nabtesco, principe des réducteurs cycloïdaux | https://www.nabtesco.de/en/service/faq/technologies/functional-principle-of-cycloidal-gears | Page | Deux étages, disques à 180°, part des lobes en contact, surcharge de 500 % |
| [FANUC-LR] | FANUC, catalogue LR Mate 200iD | https://www.fanuc.co.jp/en/product/catalog/pdf/robot/LRMateiD(E)-07c.pdf | PDF | Caractéristiques, cotes, moments et inerties du poignet |
| [FANUC-MAN] | FANUC, *LR Mate 200iD Operator’s Manual* B-83494EN/06 | https://HaasCNC.com/content/dam/haascnc/en/service/reference/fanuc-manuals/Fanuc%20Robot%20LR%20Mate%20200iD%20Operators%20Manual.pdf | PDF | Graisse des six réducteurs, place des moteurs, temps et angles d’arrêt, piles, butées, efforts sur l’embase |
| [FANUC-SR] | FANUC America, fiche SR-3iA | https://www.fanucamerica.com/docs/default-source/fanuc-robot-datasheets-new/sr-3ia-data-sheet.pdf | PDF | Caractéristiques du SCARA |
| [ABB-360] | ABB, fiche IRB 360 FlexPicker | https://library.e.abb.com/public/f03878770fef4c2c93757953373aed9b/IRB%20360_datasheet_20220829.pdf | PDF | Répétabilité, temps de cycle, vide intégré, puissance |
| [ABB-MAN] | ABB, *Product manual IRB 360*, 3HAC030005-001 rév. AD | https://carolinamotioncontrols.com/content/abb-robotics/IRB-360/ABB-IRB-360-Manual.pdf | PDF (copie d’un distributeur) | Structure, rotules, ensembles à ressorts, arbre télescopique, réducteurs à huile, entretien |
| [THK] | THK, catalogue général, vis à billes cannelées BNS / NS | https://tech.thk.com/en/products/pdfs/en_a15_306.pdf · https://tech.thk.com/en/products/pdfs/en_a15_280.pdf | PDF | Dimensions, charges, vitesses, principe |
| [KEN] | Kendrion, frein à ressorts Servo Line KS-10006 | https://www.kendrion.com/en/productfinder/group/product/brakes/ks-10006a00-0001 | Page | Couple, puissance, énergie par arrêt, nombre d’arrêts |
| [SCH] | Schmalz, *Theoretical holding force of a suction cup* | https://www.schmalz.com/en/vacuum-knowledge/the-vacuum-system-and-its-components/system-design-calculation-example/theoretical-holding-force-of-a-suction-cup | Page | Trois cas de charge, coefficients de sécurité, frottements |
| [ISO15066] | ISO/TS 15066:2016, *Robots and robotic devices — Collaborative robots* (copie de cours, Sapienza Università di Roma) | https://www.diag.uniroma1.it/~deluca/pHRI_elective/ISO_TS_15066_2016_en.pdf | PDF | Tableaux A.2 et A.3, contact avec la tête non permis (lu le 2026-12-23) |
| [DGUV] | DGUV, FB HM-080, *Collaborative robot systems* (08/2017) | https://www.dguv.de/medien/fb-holzundmetall/publikationen-dokumente/infoblaetter/infobl_englisch/080_collaborativerobotsystems.pdf | PDF | Quatre modes, tableau A.2 des limites de force et de pression, raideurs des ressorts de mesure |
| [DLR] | DLR, *Mechatronic design of the LWR III* | https://www.dlr.de/en/rm/research/robotic-systems/arms/lwr-iii/mechatronic-design-of-the-lwr-iii | Page | Constitution d’une articulation à capteur de couple, valeurs |
| [MR] | Lynch & Park, *Modern Robotics*, Cambridge University Press, 2017 (prépublication libre de la première édition mise à jour, 30 décembre 2019) | https://hades.mech.northwestern.edu/images/2/25/MR-v2.pdf | **PDF relu le 2026-12-07** (page imprimée = page du PDF − 20) | Éq. (4.14) p. 140 ; § 5.2 éq. (5.26) p. 188 ; § 5.3 p. 189 ; § 5.4 p. 194-198 ; § 6.3 éq. (6.7) p. 230-232 ; § 7.3 p. 254 ; § 8.1.1 éq. (8.9), (8.10), (8.17) p. 270-275 ; § 8.9.2 p. 311-313 ; § 8.9.4 fig. 8.15 p. 315 ; § 8.9.5 p. 316 ; § 9.2.2 éq. (9.9) à (9.24), fig. 9.4 et 9.6, p. 330-335 ; annexe C p. 587 |
| [YAS] | Yaskawa, servomoteur SGM7J-04A | site yaskawa.eu.com (URL exacte non relevée) | Extraits | 400 W, 1,27 et 4,46 N·m, 3 000 et 6 000 tr/min |
| [SMC] | SMC, éjecteurs série ZH (fiches de revendeur) | https://uk.rs-online.com/web/p/vacuum-generators/0391939 | Extraits | − 88 kPa, 12 L/min ; − 48 kPa, 20 L/min |
| [REN] | Renishaw, note sur l’excentricité des codeurs angulaires | https://www.renishaw.com/resourcecentre/en/download/--122013 | Extraits | Constante 412,5″ par µm/mm |
| [ROB] | Robotiq, fiche des pinces adaptatives 2F-85 / 2F-140 | https://blog.robotiq.com/hubfs/Product-sheets/Adaptive%20Grippers/Product-sheet-Adaptive-Grippers-EN.pdf | Extraits | Course, force, vitesse, masse |
| [SCHUNK] | Schunk, PGN-plus-P 64-1 | https://schunk.com/be/fr/uchopovaci-systemy/paralelni-chapadlo/pgn-plus-p/pgn-plus-p-64-1/p/000000000000318496 | Extraits | Course, forces, masse recommandée |
| [GATES] | Gates Mectrol, *Belt Sizing Guide* | https://gates.com/content/dam/gates/home/knowledge-center/mectrol/design-manuals/BeltSizingGuide.pdf | Extraits | Tension du brin mou, rôle de la tension de pose |
| [ISO9283] | Définitions de l’ISO 9283 (support Hexagon ; article arXiv 2010.05247) | https://documentation-be.hexagon.com/bundle/04_ISO9283_Basics/raw/resource/enus/04_ISO9283_Basics.pdf (répond 404 le 2026-12-07) · https://arxiv.org/abs/2010.05247 | Extraits | RP = l̄ + 3·S_l, AP, 30 cycles |

Documents ajoutés par la deuxième passe du 2026-12-07 (tous **lus dans le document** : PDF téléchargé hors du dépôt, texte
extrait page par page, tableaux recomposés, graphiques lus sur une image de la page ; « copie » signale un PDF du fabricant
servi par un tiers, l’URL du fabricant étant introuvable ou morte) :

| Clé | Document | URL | Lu comment | A servi à établir |
|---|---|---|---|---|
| [YAS-M] | Yaskawa, *Σ-7 Series Rotary Servomotor Product Manual*, SIEP S800001 36J | https://www.yaskawa.eu.com/_downloads/download_d5516 | PDF, § 4.2.2 p. 4-4 | SGM7J-04A : couples, courants, constante de couple, inertie, puissance massique, frein intégré (60 / 100 ms), codeur 24 bits ; R et L absents |
| [KOLL] | Kollmorgen, *AKM Servo Motor Selection Guide*, KM_SG_000077 rév. F (2025) | https://www.kollmorgen.com/sites/default/files/2025-04/AKM-KM_SG_000077_RevF_EN_0.pdf | PDF, p. 20-21 | AKM23 et AKM24 : K_t, R, L, inertie, frottement statique, amortissement visqueux |
| [KEN-B] | Kendrion, brochure *Servo Line* (spring-applied brakes) | https://www.kendrion.com/fileadmin/user_upload/Downloads/Brochures_and_Flyers/Industrial_Brakes/202406_kendrion_ib_broschu__re_servo_line_englisch_low.pdf | PDF, p. 8-9 | Tailles 04 à 10 : couples mini et nominal, puissances, temps de serrage et de desserrage, entrefers, énergies, nombre d’arrêts |
| [REN-R] | Renishaw, fiche *RESOLUTE absolute optical encoder system* | https://www.renishaw.com/resourcecentre/en/download/data-sheet-resolute-absolute-optical-encoder-system--146358 | PDF, p. 1-8 | Piste absolue unique, sans pile, résolutions, exactitude, erreur de sous-division |
| [NAB-N] | Nabtesco, catalogue *RV-N series*, CAT.140829 (rév. 008) | https://admin.lubielectronics.com/media/klab3b4j/rv-n-series_en_cat140829__rev_008_.pdf (copie d’un distributeur ; les URL nabtesco.de du catalogue répondent 404) | PDF, p. 6-9, 23, 29-30, 34, 36 | Formule R = 1 + (Z2/Z1)·Z4, nombre de broches, valeurs du RV-25N, définitions, couple à vide, rendement |
| [GATES-L] | Gates, *Light Power & Precision Drive Design Manual*, 17183 (1/2015) | https://www.maxiparts.com.au/Documents/Supplier/Gates/light-power-and-precision-manual.pdf (copie d’un distributeur) | PDF (page imprimée = page du PDF − 2) | Tableaux 6, 7, 8 ; formule de tension statique ; dents en prise ; erreurs de positionnement |
| [GATES-T] | Gates, *Synchronous Belt Data Summary – Belt Tensile Properties*, 17611-T (3/07) | https://fab.cba.mit.edu/classes/865.21/topics/mechanical_design/reference/BeltTensileProperties.pdf (copie d’un cours du MIT) | PDF, 1 page | Modules en traction, tensions de travail, ruptures |
| [GATES-S] | Gates, *Sonic Tension Meter 550C*, manuel 17898-C (2/21) | https://www.gates.com/content/dam/documents-library/operating-manuals/550c-sonic-tension-meter-manual.pdf | PDF, p. 10-11 | Formule tension-fréquence, masses linéiques |
| [GATES-M] | Gates Mectrol, *Belt Sizing Guide* (10/06) | https://gates.com/content/dam/documents-library/installation-guides/BeltSizingGuide.pdf | PDF, p. 5-7 (remplace l’extrait [GATES]) | T_mou = 0,1 à 0,3·T_e, tension de pose, raideur d’un positionneur ; le tableau des raideurs spécifiques c_sp n’est pas dans ce PDF |
| [THK-C] | THK, catalogue général 510E, *Cross-Roller Ring* | https://cdn.shopify.com/s/files/1/1148/4670/files/Cross_Roller_Ring_-_Catalog.pdf (copie d’un distributeur ; tech.thk.com répond 404 sur ces pages) | PDF, p. A18-3 à A18-22 | Formules de durée de vie et de charge équivalente, sécurités, faux-rond, couples de démarrage, dimensions et charges RU et RB, diagramme de rigidité |
| [KHK] | KHK (Kohara Gear Industry), *Gear Technical Reference* | https://khkgears.us/media/izojpong/gear_guide1.pdf | PDF, p. 3 et 56-57 | Rendement des engrenages coniques, relations et exemples de jeu |
| [SMC-ZH] | SMC, catalogue *Vacuum Ejector ZH* | https://content2.smcetech.com/pdf/ZH.pdf | PDF, p. 239 et 240 (courbes, 2026-12-24) | Vide, débit aspiré, air consommé des ZH05 à ZH20, selon la pression |
| [SMC-ZP] | SMC, catalogue *Vacuum Pad ZP* | https://content2.smcetech.com/pdf/ZP.pdf | PDF, p. 13-11-70 et 71 | W = P·S·0,1/t ; t ≥ 4 et t ≥ 8 |
| [SMC-MHZ] | SMC, catalogue *Parallel Type Air Gripper MHZ* | https://content2.smcetech.com/pdf/MHZ.pdf | PDF, p. 386 | Force de serrage 10 à 20 fois le poids, marge a = 4 |
| [ROB-M] | Robotiq, *2F-85 & 2F-140 Instruction Manual* (2021-06-23) | https://blog.robotiq.com/hubfs/support-files/2F-85_2F-140_General_PDF_20210623.pdf | PDF, § 5.2, p. 78-80 (remplace l’extrait [ROB]) | Tableau 5-1, formule W = 2·F·μ/S_f, charges |
| [SCHUNK-C] | Schunk, *PGN-plus-P 64, Catalog section* | https://d16vz4puxlsxm1.cloudfront.net/asset/076200133045-Prod/document_b6e221imnp6gb18i8377dnv344/PGN-plus-P%2064%20Catalog%20section.pdf | PDF, p. 6 et 10 (remplace l’extrait [SCHUNK]) | μ = 0,1 et S = 2 écrits, forces, temps, répétabilité |
| [ABB-PS] | ABB, *Product specification IRB 360*, 3HAC029963-001 rév. Z | https://matheo.ulg.ac.be/bitstream/2268.2/19593/46/3HAC029963%20PS%20IRB%20360%20on%20IRC5-en.pdf (copie en annexe d’un mémoire de l’Université de Liège) | PDF, § 1.1.1, 1.6.2, 1.6.3, 1.7 | « 10 g », 150 et 100 m/s², AP et RP ISO 9283, cadences |
| [ABB-AA] | ABB, brochure *Absolute Accuracy*, PR10072EN_R5 (2010) et R4 | https://library.e.abb.com/public/931fcb281dbe7fecc1257b1300579a6a/AbsAccPR10072EN_R5.pdf | PDF, 2 pages | « 8 à 15 mm », « environ 0,5 mm », exemples |
| [NUBIOLA] | A. Nubiola, *Calibration of a serial robot using a laser tracker*, mémoire de maîtrise, ÉTS Montréal, 2011 (dir. I. Bonev) | https://espace.etsmtl.ca/909/2/NUBIOLA_Albert-web.pdf | PDF, résumé, introduction, annexe I | Erreur avant et après étalonnage, répétabilité mesurée |
| [KURIC] | I. Kuric et al., « Measurement of industrial robot pose repeatability », *MATEC Web of Conferences* 244, 01015 (2018), CC BY | https://doi.org/10.1051/matecconf/201824401015 | PDF | Répétabilité mesurée d’un LR Mate 200iC, méthode du cube ISO |
| [ISO9283-P] | ISO 9283:1990, extrait officiel de prévisualisation (15 pages) | https://cdn.standards.iteh.ai/samples/16937/a90ecd3949ee4de7b15f9624bc09cc42/ISO-9283-1990.pdf | PDF (sommaire, § 1 à 5) | Structure de la norme, définitions 3.1 et 3.2, sigles |
| [ISO8373] | ISO 8373:2021(F), extrait officiel de prévisualisation (11 pages) | https://cdn.standards.iteh.ai/samples/75539/5ec2e065babb471ba9eeb149301dfeb2/ISO-8373-2021.pdf | PDF (articles 3.1 à 4.17) | Termes français officiels (§ 7) |
| [HADD08] | S. Haddadin, A. Albu-Schäffer, A. De Luca, G. Hirzinger, « Collision detection and reaction: a contribution to safe physical human-robot interaction », IEEE/RSJ IROS 2008, p. 3356-3363 | https://elib.dlr.de/55653/1/haddadin_et_al_iros2008.pdf | PDF | Observateur de moment généralisé, éq. (4) et (5), seuil de 10 % |
| [KIRSCH] | R. J. Kirschner, N. Mansfeld, S. Abdolshah, S. Haddadin, « ISO/TS 15066: How different interpretations affect risk assessment », arXiv:2203.02706 (2022) | https://arxiv.org/abs/2203.02706 | PDF | Formules de l’annexe A de l’ISO/TS 15066 (reprise), masses et raideurs de la main et du dos |
| [INRS-6540] | INRS, ED 6540, *Les nouvelles technologies : le cas des robots collaboratifs* (novembre 2024) | https://inrs.fr/dam/inrs/CataloguePapier/ED/TI-ED-6540.pdf | PDF (recherche par mots, p. 7, 14, 19, 22) | Renvois aux NF EN ISO 10218-2 et ISO/TS 15066 ; intégration prévue à l’annexe M de l’ISO 10218-2 |
| [SICK] | SICK, *Guide for Safe Machinery – Six steps to a safe machine*, 7028282 (2014-09-08) | https://www.hartfiel.com/wp-content/uploads/2023/11/Six-Steps-to-a-Safe-Machine.pdf (copie d’un distributeur) | PDF, p. 39, 87, 89-91 | Catégories d’arrêt (IEC 60204-1), S = (K × T) + C et valeurs de K et C (ISO 13855) |
| [UR5E] | Universal Robots, fiche technique UR5e | https://universal-robots.com/media/1807465/ur5e_e-series_datasheets_web.pdf | PDF, 1 page | Capteur d’effort, répétabilité, sécurité |
| [ABBA] | G. Abba, P. Sardain, « Modeling of frictions in the transmission elements of a robot axis for its identification », IFAC World Congress 2005 | https://folk.ntnu.no/skoge/prost/proceedings/ifac2005/Fullpapers/03808.pdf | PDF | Frottements identifiés sur un axe à Harmonic Drive HFUS-2UH taille 25, rapport 50 |
| [BONEV] | I. Bonev, « Delta parallel robot – the story of success », ParalleMIC, 2001 | https://www.parallemic.org/Reviews/Review002.html | Page | 50 g en laboratoire, 12 g dans l’industrie ; brevet US 4 976 582 du 11 décembre 1990 |
| [CLAVEL] | R. Clavel, *Conception d’un robot parallèle rapide à 4 degrés de liberté*, thèse EPFL n° 925, 1991 | https://infoscience.epfl.ch/record/31403/files/EPFL_TH925.pdf | PDF numérisé sans texte : page de titre, résumé et sommaire vus à la deuxième passe ; **lu en entier par OCR le 2026-12-08** (§ 1.1.3, 4.3.3, 5.7, 6.3.2 et 7 exploités, p. 99 contrôlée sur l’image) | Référence d’origine du Delta ; cahier des charges, accélérations et cadences des prototypes (§ 4.3) |
| [FANUC-M1] | FANUC, fiche M-1iA/0.5AL | https://www.fanucamerica.com/docs/default-source/fanuc-robot-datasheets-new/datasheet-m-1ia-05al.pdf | PDF, 1 page (mise en page difficile) | Charge, rayon, répétabilité de la variante à bras long |

Les clés [YAS], [SMC], [ROB], [SCHUNK], [GATES] et [KEN] du premier tableau restent valables, mais les valeurs qui en
dépendaient sont maintenant portées par les documents relus ci-dessus.

Documents ajoutés par la troisième passe du 2026-12-08 (mêmes conventions ; « OCR » : PDF numérisé sans texte, lu par
reconnaissance de caractères puis contrôlé sur l’image des pages citées) :

| Clé | Document | URL | Lu comment | A servi à établir |
|---|---|---|---|---|
| [TUTTLE] | T. D. Tuttle, *Understanding and modeling the behavior of a harmonic drive gear transmission*, MIT AI-TR-1365, mai 1992 (322 pages) | https://dspace.mit.edu/handle/1721.1/6803 (fichier : https://dspace.mit.edu/server/api/core/bitstreams/f6088fc4-3e5a-43ab-8260-78bf1b01f896/content) | PDF numérisé, OCR ; tableaux 2.1, 2.9 et 2.12 contrôlés sur l’image ; § 2.4, 2.5, 3.3 lus ; § 1.1 et 1.1.3.1 (p. 14 à 20, éq. 1.1, fig. 1.3) lus sur l’image le 2026-12-09 (copie de web.archive.org, le serveur du MIT refusant) | Rapports et sens (éq. 1.1), recul d’une dent par demi-tour (fig. 1.3) ; couples de démarrage mesurés contre catalogue, variation avec l’angle et la température, modèle de frottement « constant + cubique + périodique » |
| [BITT] | A. Carvalho Bittencourt, S. Gunnarsson, « Static friction in a robot joint: modeling and identification of load and temperature effects », rapport LiTH-ISY-R-3038, Université de Linköping, 2011 (paru dans *ASME J. Dynamic Systems, Measurement, and Control* 134(5), 2012) | https://www.diva-portal.org/smash/get/diva2:650876/fulltext01.pdf | PDF, § 2 et 3, tableaux 1 à 3, fig. 3 | Courbe de Stribeck mesurée sur l’axe 2 d’un ABB IRB 6620 : F_c, F_s, F_v, vitesse de Stribeck, exposant ; effets de la charge et de la température |
| [ISK19] | M. Iskandar, S. Wolf, « Dynamic friction model with thermal and load dependency: modeling, compensation, and external force estimation », IEEE ICRA 2019 (DLR) ; et S. Wolf, M. Iskandar, ICRA 2018 | https://elib.dlr.de/128180/2/Dynamic%20friction%20model.pdf · https://elib.dlr.de/120472/1/dynamic_friction_model.pdf | PDF, § II, IV, tableau I (lu en partie : coefficients de polynômes en température, non convertis) | Modèle de Stribeck appliqué à un Harmonic Drive CSD 25 (rapport 80, 75 N·m) ; chute du frottement avec la température |
| [ARMSTRONG] | B. Armstrong, O. Khatib, J. Burdick, « The explicit dynamic model and inertial parameters of the PUMA 560 arm », IEEE ICRA 1986, p. 510-518 | https://authors.library.caltech.edu/records/rmwaa-ysc96/files/01087644.pdf (dépôt de Caltech) | PDF, tableaux 4 à 7 lus sur l’image (p. 513-514) | Masses, centres de gravité, inerties des segments, inerties des moteurs ramenées à l’articulation, rapports de réduction, couples maximaux et de décollement d’un robot réel |
| [UR-DH] | Universal Robots, *DH parameters for calculations of kinematics and dynamics* (page d’assistance, modifiée le 25 août 2026) | https://www.universal-robots.com/articles/ur/application-installation/dh-parameters-for-calculations-of-kinematics-and-dynamics/ | Page, tableaux UR5e et UR5 | Paramètres de Denavit-Hartenberg, masses et centres de masse des six segments |
| [NIST-4478] | N. Dagalakis, A. Wavering, P. Spidaliere, *Recommended fine positioning test for the Development Test Flight (DTF-1) of the NASA Flight Telerobotic Servicer*, NISTIR 4478, NIST, 1991 | https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir4478.pdf | PDF, § 3 (p. 3-4 imprimées) et § 4.3.1, éq. (4.5) à (4.13) contrôlées sur l’image | Définitions et formules de l’exactitude et de la répétabilité de pose « telles que définies par l’ISO » (projet de l’ISO 9283 de 1990), comparées à l’ANSI/RIA R15.05 |
| [YOSHI84] | T. Yoshikawa, « Measure of manipulatability for robot manipulators », *J. Robotics Society of Japan* 2(1), p. 63-67, 1984 (en japonais, résumé anglais ; accès libre J-STAGE) | https://www.jstage.jst.go.jp/article/jrsj1983/2/1/2_1_63/_pdf | PDF : résumé anglais et équations (1) à (4) lus sur l’image | Définition d’origine w = √det(J·Jᵀ), décomposition J = U·Σ·Vᵀ |
| [BUSS] | S. R. Buss, *Introduction to inverse kinematics with Jacobian transpose, pseudoinverse and damped least squares methods*, Université de Californie à San Diego, 2004 (rév. 2009) | https://mathweb.ucsd.edu/~sbuss/ResearchWeb/ikmethods/iksurvey.pdf (page de l’auteur) | PDF, § 4 et 5, p. 8-10 et 14 | Projection dans le noyau attribuée à Liégeois, moindres carrés amortis éq. (10)-(11) attribués à Wampler et à Nakamura & Hanafusa, choix de la constante d’amortissement |
| [GATES-TH] | Gates Mectrol, *Timing Belt Theory* (note technique, 18 pages) | PDF téléchargé à la deuxième passe sur le site de Gates ; URL non consignée alors (même dossier que [GATES-M]) | PDF, p. 11-17, éq. (50) à (63) | Raideur d’un brin k = c_sp·b/L, raideur résultante d’un positionneur, raideur des dents en prise, raideur en rotation k_φ = d²·k/4 ; pas de valeur numérique de c_sp |
| [MITSU] | Mitsubishi Electric, *MR-J4 Rotary Servo Motors* (guide de choix, États-Unis, 21 pages) | https://us.mitsubishielectric.com/fa/en/~/media/1ee1091bf7f14e54bccfdd34982b53c5.pdf | PDF, p. 8 | HG-KR43 : couples, courants, inertie, codeur ; R, L et constantes de temps absents |
| [MAYR] | Mayr, catalogue *ROBA-servostop* (Classic, Lean, Cobot), P.898000 V06, 05/10/2023 | https://www.mayr.com/produkte/dokumentationen/bremsen/roba-servostop/p_898000_v06_en_05_10_2023.pdf | PDF, p. 4, 6, 8, 10 | Couples, puissances, vitesses, masses, inerties, temps de commutation, travail de friction, nombre de freinages |
| [MAYR-B] | Mayr, notice *ROBA-servostop Classic*, B.8980.EN, 23/11/2023 | https://www.mayr.com/produkte/dokumentationen/bremsen/roba-servostop-classic/b.8980.en_23-11-2023.pdf | PDF, p. 3 | Définitions de t11, t1, t2 et du couple nominal |
| [KEN-S] | Kendrion, brochure *Servo Slim Line* (12 pages) | PDF téléchargé à la deuxième passe sur kendrion.com ; URL non consignée alors | PDF, p. 8 | Tailles 03 à 12 : couples, puissances, temps de commutation, entrefers, énergies, nombre d’arrêts |
| [HEID] | Heidenhain, brochure *Encoders for Servo Drives*, ID 208922-2K, 11/2019 | https://www.heidenhain.us/wp-content/uploads/208922-2K_Encoders-for-Servo-Drives_en.pdf | PDF, p. 47, 61, 76-77, 102 | Résolution, exactitude, multitour par engrenages ou par pile, caractéristiques de la pile |
| [NAB-G] | Nabtesco, *General Catalog* (64 pages) | https://www.nabtesco.de/fileadmin/04_Service/05_Downloads/01_Produktkataloge/RV_Katalog_EN.pdf | PDF, p. 16-18 (tableaux RV-N, RV-E, RV-C) | Rapports, couples, jeu, moment admissible et masse du RV-20E ; pas de nombre de broches |
| [IKO] | IKO (Nippon Thompson), catalogue *Crossed Roller Bearings* | https://hvhindustrial.com/pdfs/IKO-Crossed-Roller-Bearings-Catalog.pdf (copie d’un distributeur) | PDF, p. 1-4 et 8 (lu en partie) | Familles, dimensions et masses des CRBHV 3010 et 5013 |
| [KUKA-IIWA] | KUKA, brochure *LBR iiwa* (3 pages) | https://howtorobot.com/sites/default/files/2023-03/KUKA_LBR_iiwa_brochure_EN.pdf (copie d’un site tiers ; le centre de téléchargement de kuka.com ne sert pas le PDF directement) | PDF, p. 2 | Capteurs de couple dans les 7 axes, ± 2 % du couple maximal, charge, rayon, répétabilité, masse |
| [FRANKA] | Franka Emika, fiche technique *Panda* (mai 2018, 3 pages) | https://www.generationrobots.com/media/panda-franka-emika-datasheet.pdf (copie d’un distributeur) | PDF, p. 1 | Capteurs de couple, charge, rayon, répétabilité, vitesses, main |
| [FRANKA-F] | Franka Emika et NVIDIA, *Franka Emika AI platform main specifications* (atelier ICRA 2019) | https://www.ce.cit.tum.de/fileadmin/w00cgn/rsi/Files/ICRA19_workshop/fact_sheet_franka_emika.pdf (hébergé par l’Université technique de Munich) | PDF, 1 page | Capteurs par articulation, signaux et modèle fournis à 1 kHz |
| [SCH-V] | Schmalz, page *Energy required for vacuum generation* | https://www.schmalz.com/en/support/know-how/vacuum-knowledge/basic-knowledge/energy-required-for-vacuum-generation | Page (2026-12-24) | Vide de travail : 60 à 80 kPa (surfaces étanches), 20 à 40 kPa (carton, aggloméré) |
| [HD-M] | Harmonic Drive, catalogue *CSF/CSG*, tableaux de masses | https://www.slideshare.net/Electromate/harmonic-csf-csgcatalog | Page, texte du catalogue (2026-12-24) | CSF-32-2UH : 3,2 kg ; jeu de composants CSF-32 : 0,89 kg |
| [MAYR-SEC] | Mayr, catalogue *ROBA-secustop*, P.8020.V02.EN | https://hvhindustrial.com/pdfs/Mayr-ROBA-secustop.pdf | PDF, p. 4 (2026-12-24) | Travail de friction d’un freinage, signe de la charge en descente |
| [ARAAKE] | K. Araake, S. Sakaino, T. Tsuji, *Design of Resonance Ratio Control with Relative Position Information for Two-inertia System* | https://ar5iv.labs.arxiv.org/html/1909.08813 | Page, § II (2026-12-24) | Transferts moteur et charge, résonance et antirésonance |
| [ONSEMI] | ON Semiconductor, note AND9088/D, recueil HBD871/D | https://www.onsemi.com/pub/collateral/hbd871-d.pdf | PDF, p. 75 (2026-12-24) | Transistor ou diode selon le sens du courant |
| [ACEEE] | M. D’Antonio et al., *Compressed Air Load Reduction Approaches and Innovations*, ACEEE 2001 | https://www.aceee.org/files/proceedings/2001/data/papers/SS01_Panel2_Paper28.pdf | PDF, p. 2 (2026-12-24) | 0,15 à 0,24 kW par CFM d’air comprimé |
| [SCHMALZ-SBP] | Schmalz, page *Basic ejectors SBP* | https://www.schmalz.com/en-us/products/automation-743270/vacuum-generators-307617/pneumatic-vacuum-generators-739752/basic-ejectors-307659/basic-ejectors-sbp-307660 | Page (six références) | Tuyère, vide maximal, débit aspiré, air consommé à 4,5 bar |
| [SCHUNK-EGP] | Schunk, page produit *EGP 40-N-N-B* (réf. 310940) | https://schunk.com/us/en/gripping-systems/parallel-gripper/egp/egp-40-n-n-b/p/000000000000310940 | Page, tableau technique | Course, forces, temps, masse, courants, moments admissibles |
| [ABB-DS2] | ABB, fiche *IRB 360 FlexPicker*, ROB0082EN (2 pages, version à quatre variantes) | PDF téléchargé à la deuxième passe dans la bibliothèque ABB ; URL non consignée alors | PDF, p. 1-2 | Cycles 25/305/25 et 90/400/90, répétabilités, suivi de convoyeur, masse, puissance |
| [ABB-PRES] | ABB (K. Bengtsson), présentation *IRB 360-8/1130, IRB 360-6/1600*, 20 septembre 2013 (14 vues) | PDF téléchargé à la deuxième passe ; URL non consignée alors | PDF (texte des vues ; les vues « modifications de conception » sont des images sans texte) | Cadences à forte charge, courses verticales, tableau de cycles |
| [FANUC-M1E] | FANUC, fiche *M-1iA/0.5AL* (édition européenne, 1 page, renvoie au manuel B-83084EN/09) | PDF téléchargé à la deuxième passe ; URL non consignée alors | PDF, tableau recomposé mot à mot | Contrôle de la fiche [FANUC-M1] |
| [IEC61800-P] | IEC 61800-5-2:2016 (2ᵉ édition), aperçu officiel bilingue (39 pages) | https://www.vde-verlag.de/iec-normen/preview-pdf/info_iec61800-5-2%7Bed2.0.RLV%7Den.pdf (éditeur VDE, distributeur officiel de l’IEC) | PDF : sommaire, avant-propos, domaine d’application, références normatives | Structure de la norme, noms français des familles de fonctions ; pas les définitions |
| [TUV-61800] | TÜV SÜD, *Safety-related motor drives and 2nd edition of IEC 61800-5-2 – use and design*, présentation du 8 mai 2017 (40 vues) | https://www.tuvsud.com/-/jssmedia/global/pdf-files/webinar-presentations/2017_05_05_tv-sd_safety-related-motor-drives-and-2nd-edition-of-iec.pdf | PDF, vues 16 à 25 | Définitions citées de STO et SS1-t, lien avec les catégories d’arrêt 0 et 1 |
| [ABB-FS] | ABB, *Functional safety – making safer machines and processes using AC drives*, fiche PD24 rév. B (2013) | https://library.e.abb.com/public/51332e9839a7ac00c1257c5f0048ff1a/16867FactFilePD24_Functional_safety_EN_RevB_lowres.pdf | PDF, 2 pages | STO = arrêt non contrôlé de catégorie 0 ; SS1 = arrêt contrôlé de catégorie 1 ; SBC, SLS |
| [IFA-2017] | IFA (DGUV), *Functional safety of machine controls – Application of EN ISO 13849*, IFA Report 2/2017e (322 pages) | https://publikationen.dguv.de/widgets/pdf/download/article/4150 | PDF, § 6 (p. 39-61) | Tableau des PL, définition des catégories, classes de MTTF_D |
| [OSHA-OTM] | OSHA, *OSHA Technical Manual*, section IV, chapitre 4, « Industrial robot systems and industrial robot system safety » (mise à jour de 2021) | https://www.osha.gov/otm/section-4-safety-hazards/chapter-4 | Page | Vitesse réduite de 250 mm/s en mode manuel, quatre techniques de collaboration, équivalences ANSI/RIA – ISO |
| [PANA-A6] | Panasonic, *MINAS A6 series – additional technical information* (complément du catalogue 4247, 41 pages) | https://fs-ep-eu-p-industry-pim.wd.pisceu.panasonic.eu/storage/custom-upload/Factory%20%26%20Automation/Industrial%20Motors/Documents/ti_additional_information_minas_a6.pdf | PDF, p. 13 | MHMF042L1 : troisième servomoteur de 400 W, sans R ni L |
| [SANYO-HA] | Sanyo Denki, « Development of the high precision and high reliability batteryless absolute encoder HA062 », *Technical Report* n° 33, mai 2012, p. 36-39 | https://sanyodenki.com/archive/document/corporatedata/technicalreport/2012/TR33e_p36_HA062_2nd_en.pdf | PDF, 5 pages | Multitour sans pile par engrenages ; tableau comparatif à pile / sans pile |
| [NIKON-MX] | Nikon, page du codeur MAR-MX60MFA (*Multi-turn battery-free absolute encoder*) | https://www.nikon.com/business/encoder/mar-mx60mfa/ | Page | Résolutions d’un multitour sans pile (principe non décrit) |
| [MM-TN505] | Micro-Measurements (Vishay), Tech Note TN-505-4, *Strain gage selection: criteria, procedures, recommendations* (révision du 9 avril 2007, 16 pages) | https://hallaweb.jlab.org/tech/Detectors/public_html/manuals/data_sheets-manuals/U-V/vishay/tn505.pdf (copie de la note du fabricant hébergée par le laboratoire Jefferson) | PDF, § 2.1 et p. 15 | Facteur de jauge 2,1 (constantan, Karma) et 3,2 (isoélastique) |
| [SINGER] | N. C. Singer, W. P. Seering, *Preshaping command inputs to reduce system vibration*, MIT Artificial Intelligence Laboratory, A.I. Memo n° 1027, janvier 1988 (28 pages) | https://dspace.mit.edu/handle/1721.1/6048 (fichier : https://dspace.mit.edu/server/api/core/bitstreams/7b4c8c0f-77aa-4c7d-84ce-a8df98298742/content) | PDF numérisé, lu par OCR ; p. 6 à 12 de la pagination imprimée exploitées ; fig. 2, fig. 4 et p. 7 contrôlées sur l’image | Suites à deux et trois impulsions, K, ΔT, robustesse (§ 5.3) |
| [EP-KUKA] | KUKA Roboter GmbH, brevet européen EP 2 301 727 B2, « Industrieroboter mit einem Gewichtsausgleichssystem » (dépôt 2010, nouveau fascicule du 19 décembre 2018, en allemand) | https://data.epo.org/publication-server/rest/v1.2/patents/EP2301727NWB2/document.pdf | PDF, description § [0001] à [0030] | Constitution et pressions d’un équilibreur hydropneumatique (§ 3.15) |
| [KNEVEZ] | J.-Y. K’nevez, M. Cherif, M. Zapciu, A. Gérard, « Experimental characterization of robot arm rigidity in order to be used in machining operation », *Proceedings in Manufacturing Systems*, vol. 5 (2010) | https://arxiv.org/pdf/1201.4445 | PDF, 4 pages | Premières fréquences propres mesurées d’un KUKA KR 240-2 (§ 5.3) |
| [MIKI] | Miki Pulley, page *BXR [LE] model* (freins à ressorts minces), tableau « Brake system specifications » | https://www.mikipulley.co.jp/en/electromagnetic-clutches-brakes/offbrakes/holding/bxr-le | Page | Couples, appel 24 V / maintien 7 V, temps d’armature, masses |
| [ZIMMER] | Zimmer Group, fiche de la pince GEP2006IL-00-B (série GEP2000, 17 pages) | https://www.zimmer-group.com/fileadmin/pim/MER/GD/PG/MER_GD_PG_GEP2006IL-00-B__SEN__APD__V1.pdf | PDF, p. 3-4 | Pince électrique à quatre niveaux de force |
| [ETH-RD] | Robotic Systems Lab (ETH Zurich), *Robot Dynamics Lecture Notes*, version HS 2017 (100 pages) | https://ethz.ch/content/dam/ethz/special-interest/mavt/robotics-n-intelligent-systems/rsl-dam/documents/RobotDynamics2017/RD_HS2017script.pdf | PDF, § 2.9, p. 42-43 | Cinématique différentielle inverse : pseudo-inverse, amortissement, redondance, projecteur du noyau |
| [NASA-RED] | J. Baillieul, R. Brockett, J. Hollerbach, D. Martin, R. Percy, R. Thomas, « Kinematically redundant robot manipulators », *Proc. Workshop on Space Telerobotics*, vol. 2, JPL / NASA, 1987 | https://ntrs.nasa.gov/api/citations/19890017149/downloads/19890017149.pdf | PDF (public, serveur de la NASA), p. 2 et 11 | Reprise de Klein & Huang 1983 : la pseudo-inverse est « non conservative », un trajet répétitif de l’outil ne donne pas un trajet répétitif des articulations |

### 8.2 Références citées sans avoir été rouvertes ([nv])

À recouper avant de citer une page ou une valeur. Les énoncés du § 5 en viennent ; depuis le 2026-12-07, ceux des § 5.1, 5.2,
5.6, 5.7, 5.8, 5.10, 5.11 et 5.12 sont aussi **relus dans [MR]** avec numéro d’équation. État des tentatives d’ouverture
(par des voies gratuites et légitimes uniquement) :

- De Luca et al. 2006 : core.ac.uk répond 403, le site de l’auteur (diag.uniroma1.it) ne répond pas ; le 2026-12-08, mêmes
  refus, et la notice du DLR (elib.dlr.de/45618) n’a pas de texte intégral. Remplacé par [HADD08].
- Haddadin, De Luca & Albu-Schäffer 2017 : dépôt iris.uniroma1.it, 403 (encore le 2026-12-08, protection contre les
  robots) ; les notices du DLR (elib.dlr.de/114697 et 117080) indiquent « pas d’accès libre ».
- Tuttle 1992 : **levé le 2026-12-08** (handle 1721.1/6803 trouvé par l’interface de recherche de DSpace, PDF numérisé lu
  par reconnaissance de caractères) : voir [TUTTLE].
- Yoshikawa 1985 : texte payant ; l’article de 1984 du même auteur, qui porte la même définition, est relu [YOSHI84].
- Klein & Huang 1983, Liégeois 1977, Nakamura & Hanafusa 1986, Wampler 1986 : payants ; relus par des reprises ([BUSS],
  [NASA-RED], [ETH-RD]).
- Singer & Seering (mise en forme de consigne) : **levé le 2026-12-08** par le mémo du MIT [SINGER].
- Thèse de Clavel : **levée le 2026-12-08** (lue par reconnaissance de caractères) [CLAVEL].
- Khalil & Dombre, chapitre « Modeling and identification of serial robots » (HAL lirmm-00127734) : protection contre les
  robots, non ouvert. Nubiola & Bonev 2013 (*RCIM*) : payant ; remplacé par le mémoire [NUBIOLA] du même auteur.
- Siciliano et al., Spong 1987, Biagiotti & Melchiorri : ouvrages et article payants, **non ouverts** ; aucune copie libre
  légitime cherchée au-delà d’un essai. Polycopié de l’ETH : relu le 2026-12-08 [ETH-RD]. Cours du MIT OCW et de
  Stanford, polycopiés français, thèses HAL et theses.fr : **non cherchés** (une requête sur l’interface de HAL pour le
  cours de Khalil & Dombre n’a rien rendu).

- B. Siciliano, L. Sciavicco, L. Villani, G. Oriolo, *Robotics: Modelling, Planning and Control*, Springer, 2009.
- W. Khalil, E. Dombre, *Modélisation, identification et commande des robots*, Hermès, 1999 (*Modeling, Identification and Control of Robots*, 2002).
- W. Khalil, J.-F. Kleinfinger, « A new geometric notation for open and closed-loop robots », IEEE ICRA, 1986.
- J. Denavit, R. S. Hartenberg, « A kinematic notation for lower-pair mechanisms based on matrices », *J. Applied Mechanics*, 1955.
- J. J. Craig, *Introduction to Robotics: Mechanics and Control*.
- M. W. Spong, « Modeling and control of elastic joint robots », *J. Dynamic Systems, Measurement, and Control*, 1987.
- T. Yoshikawa, « Manipulability of robotic mechanisms », *Int. J. Robotics Research*, 1985.
- D. L. Pieper, *The kinematics of manipulators under computer control*, thèse, Stanford, 1968.
- A. Liégeois, « Automatic supervisory control of the configuration and behavior of multibody mechanisms », *IEEE Trans. SMC*, 1977.
- Y. Nakamura, H. Hanafusa, 1986 ; C. W. Wampler, 1986 (moindres carrés amortis) ; C. A. Klein, C.-H. Huang, 1983 (non-répétabilité).
- S. Hayati, « Robot arm geometric link parameter estimation », IEEE CDC, 1983.
- C. Gosselin, J. Angeles, « Singularity analysis of closed-loop kinematic chains », *IEEE Trans. Robotics and Automation*, 1990 ; J.-P. Merlet, *Parallel Robots*, Springer.
- R. Clavel, brevet US 4 976 582 (robot Delta).
- A. De Luca, A. Albu-Schäffer, S. Haddadin, G. Hirzinger, « Collision detection and safe reaction with the DLR-III lightweight manipulator arm », IEEE/RSJ IROS, 2006.
- S. Haddadin, A. De Luca, A. Albu-Schäffer, « Robot collisions: a survey on detection, isolation, and identification », *IEEE Trans. Robotics*, 2017.
- A. Albu-Schäffer et al., « The DLR lightweight robot: design and control concepts for robots in human environments », *Industrial Robot*, 2007 (résumé seul vu : https://www.doi.org/10.1108/01439910710774386).
- B. Armstrong-Hélouvry, P. Dupont, C. Canudas de Wit, « A survey of models, analysis tools and compensation methods for the control of machines with friction », *Automatica*, 1994 ; C. Canudas de Wit, H. Olsson, K. J. Åström, P. Lischinsky, « A new model for control of systems with friction », *IEEE TAC*, 1995.
- T. D. Tuttle, *Understanding and modeling the behavior of a harmonic drive gear transmission*, MIT AI-TR-1365, 1992.
- P. Pillay, R. Krishnan, « Modeling, simulation, and analysis of permanent-magnet motor drives », *IEEE Trans. Industry Applications*, 1989 ; R. Krishnan, *Permanent Magnet Synchronous and Brushless DC Motor Drives*, 2010.
- D. G. Holmes, T. A. Lipo, *Pulse Width Modulation for Power Converters*, 2003.
- J. G. Blanche, D. C. H. Yang, « Cycloid drives with machining tolerances », 1989 ; S. K. Malhotra, M. A. Parameswaran, « Analysis of a cycloid speed reducer », 1983.
- L. Biagiotti, C. Melchiorri, *Trajectory Planning for Automatic Machines and Robots*, Springer, 2008.
- Normes (payantes) : aucun texte complet n’a été ouvert, et aucune copie d’un site de partage n’a été utilisée. Ce qui a été
  lu par une voie gratuite et légitime : ISO 8373:2021(F), extrait officiel, articles 3.1 à 4.17 [ISO8373] ; ISO 9283:1990,
  extrait officiel, sommaire et § 1 à 5 [ISO9283-P] ; ISO/TS 15066, tableau des limites par [DGUV] et formules de l’annexe A
  par [KIRSCH] ; ISO 13855 (S = K × T + C, K, C) et IEC 60204-1 (catégories d’arrêt) par le guide [SICK] ; ISO 13849-1
  (PL d, catégorie 3 pour les cobots) par [DGUV] et [UR5E]. **Non vérifié au texte** : toutes les clauses elles-mêmes ;
  ISO 10218-1 et -2 (seulement citées par [INRS-6540] et [UR5E]) ; IEC 61800-5-2 (aucune reprise ouverte) ; formules du § 7.2
  de l’ISO 9283 (reprises par [NUBIOLA] annexe I et [KURIC]) ; la plateforme de consultation de l’ISO répond 403 aux accès
  automatiques, la page Pilz sur l’ISO 13855 aussi.
- Normes, **état au 2026-12-08** (toujours aucun texte complet ouvert, aucune copie de site de partage utilisée) :
  IEC 61800-5-2:2016, aperçu officiel (sommaire, avant-propos, domaine d’application) [IEC61800-P] ; définitions de STO et
  de SS1 citées par [TUV-61800] et reprises par [ABB-FS] ; SS2, SOS, SLS : nommées seulement. ISO 13849-1:2015 : tableau des
  PL, catégorie 3, classes de MTTF_D lus dans le rapport public [IFA-2017] (les pages Pilz répondent 403). ISO 10218-1 et
  -2:2011 : 250 mm/s en mode manuel et les quatre techniques de collaboration lus dans [OSHA-OTM] ; clauses non vérifiées
  au texte. ISO/TS 15066 et ISO 13855 : rien de neuf depuis [DGUV], [KIRSCH], [SICK]. ISO 9283:1998 : la page du catalogue
  ouverte n’offre pas d’extrait ; les formules de AP et RP sont relues dans [NIST-4478], qui reprend l’édition de 1990.
  ISO 8373 : rien de neuf depuis [ISO8373].

### 8.3 Ce qui n’a pas pu être vérifié

État au 2026-12-07, après la deuxième passe.

**Levé (lu dans un document, voir § 8.1)** : formule du rapport d’un RV dans la notation Nabtesco et nombre de broches (série
N) ; temps de serrage et de desserrage et entrefer d’un frein ; air consommé d’un éjecteur ; courant, constante de couple et
inertie du SGM7J-04A ; catalogues de courroies et de roulements croisés THK ; accélération des Delta ; exactitude d’un robot
non étalonné ; termes français de l’ISO 8373 (articles 3 et 4) ; coefficients 4 et 8 de SMC.

**Reste non vérifié ou introuvable** :

- Nombre de broches et de dents des RV-20E et RV-27C eux-mêmes (40 broches lu pour la série N voisine ; décomposition du
  RV-27C : hypothèse). Les catalogues RV-E et RV-C du site Nabtesco répondent 404.
- Tailles et rapports des réducteurs, moteurs, et axes entraînés par courroie du LR Mate 200iD : le manuel de maintenance
  B-83495EN n’existe en accès libre que sur un site de partage, non utilisé. Réducteurs et moteurs du SR-3iA (manuel non
  cherché). Type et rapport du réducteur de l’IRB 360 (non publié). FANUC M-1iA/0.5A : cadence non lue ; la fiche 0.5AL lue
  est à recontrôler.
- Résistance, inductance et constantes de temps du SGM7J-04A : non publiées par Yaskawa (valeurs d’un Kollmorgen AKM24
  données à la place). Mitsubishi HG-KR43 et Panasonic MINAS A6 : non cherchés.
- Freins Mayr ROBA-servostop et Miki Pulley ; codeurs Heidenhain et Tamagawa, compte-tours à fil de Wiegand ; roulements IKO
  CRB ; équilibreurs ; éjecteurs Schmalz et Piab ; pinces Schunk EGP et Zimmer ; courroies Continental et Optibelt ; fiches
  KUKA iiwa et Franka : **non cherchés**, faute de temps.
- Raideur spécifique c_sp des courroies Gates Mectrol (tableau absent du guide lu).
- Tuttle 1992, De Luca 2006, Haddadin 2017, Albu-Schäffer 2007, Khalil & Dombre : voir § 8.2.
- Textes des normes : voir la dernière ligne du § 8.2. Les formules du § 7.2 de l’ISO 9283 et l’annexe A de l’ISO/TS 15066
  ne sont connues que par des reprises.
- Lectures de graphiques (couple à vide et rendement du RV-25N, couple à vide Harmonic Drive, rigidité du RB5013) : ± 15 à
  30 %, à ne pas afficher avec plus de deux chiffres.
- Brevet US 4 976 582 : non rouvert (date lue dans [BONEV]). Thèse de Clavel : pages numérisées non exploitées.

**État au 2026-12-08, après la troisième passe.**

Levé (lu dans un document, voir le troisième tableau du § 8.1) : vitesse de Stribeck et rapport statique / Coulomb mesurés
sur un axe de robot [BITT] ; thèse de Tuttle ; masses, centres de masse et inerties de deux robots réels ([ARMSTRONG],
[UR-DH]) ; formules de AP et RP [NIST-4478] ; définition d’origine de la manipulabilité [YOSHI84] ; projection dans le
noyau, moindres carrés amortis, non-répétabilité de la pseudo-inverse (reprises) ; mise en forme de consigne [SINGER] ;
thèse de Clavel ; fiche FANUC M-1iA/0.5AL recontrôlée ; freins Mayr, Kendrion Slim Line, Miki Pulley ; codeurs Heidenhain,
Sanyo Denki, Nikon ; servomoteurs Mitsubishi HG-KR43 et Panasonic MHMF042L1 ; RV-20E dans un catalogue officiel
[NAB-G] ; éjecteurs Schmalz SBP ; pinces Schunk EGP 40 et Zimmer GEP2006 ; fiches KUKA iiwa et Franka ; facteur de jauge
[MM-TN505] ; équilibreur hydropneumatique (brevet [EP-KUKA]) ; première fréquence propre d’un gros robot [KNEVEZ] ; STO,
SS1, PL et catégorie 3, 250 mm/s (reprises).

Reste non vérifié ou introuvable :

- Résistance, inductance et constantes de temps d’un servomoteur de 400 W : absentes des fiches Yaskawa, Mitsubishi et
  Panasonic ; le Kollmorgen AKM24 [KOLL] reste la seule fiche qui les donne.
- Nombre de broches des RV-E et RV-C : absent aussi du catalogue général [NAB-G] ; les catalogues détaillés demandent une
  connexion sur le site de Nabtesco.
- Dentures, rapport et jeu du renvoi conique d’un poignet réel (§ 9.5) ; poulies et courroies réelles du SR-3iA ; masses et
  inerties des segments du LR Mate 200iD : non publiés, ou seulement dans des manuels non ouverts.
- Seuils de collision et temps de détection d’un cobot du commerce ; gain K_O de l’observateur ; sensibilité du pont d’un
  capteur de couple de robot ; valeurs de λ et de k du § 9.10 : aucune valeur publiée relue.
- Raideur spécifique c_sp des courroies Gates Mectrol : le guide [GATES-TH] donne les formules, pas le tableau.
- Charges de base des roulements IKO CRB (colonnes mêlées à l’extraction, non retenues) ; compte-tours à fil de Wiegand
  (aucun document de fabricant relu) ; Tamagawa (rien trouvé) ; Piab (la page du produit renvoie à la page de la gamme) ;
  catalogue d’équilibreur à ressort ou à gaz avec ses pressions de gonflage.
- Continental et Optibelt (courroies), guide Schmalz de dimensionnement autre que [SCH], manuel du FANUC SR-3iA, URL
  d’origine de cinq fichiers téléchargés à la deuxième passe ([GATES-TH], [KEN-S], [ABB-DS2], [ABB-PRES], [FANUC-M1E]) :
  **non cherchés** ou non retrouvés.
- De Luca 2006, Haddadin 2017, Albu-Schäffer 2007, Khalil & Dombre, Nubiola & Bonev 2013, Yoshikawa 1985 (texte anglais),
  Siciliano, Spong, Biagiotti & Melchiorri : voir § 8.2.
- Textes des normes : voir la dernière ligne du § 8.2.

---

## 9. Valeurs pour les nouveaux labos

Un tableau par labo du § 6.2, prêt à être copié dans les constantes du code. Colonnes : grandeur · valeur · unité · référence
nommée (le produit ou le robot réel) · source (clé du § 8.1, avec page ou tableau). Toutes les valeurs ont été **lues dans le
document**, sauf mention « [déduit] » (calcul fait ici), « graphique » (lecture d’une courbe, ± 15 à 30 %) ou « reprise » (norme
connue par un document qui la cite). Une ligne « introuvable » dit ce qui manque : ne pas inventer de valeur à sa place.

### 9.1 Courroie crantée (labo A)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Pas | 3 | mm | Gates PowerGrip GT3, profil 3MGT | [GATES-L] |
| Largeur de référence | 6 (variantes 9 et 15) | mm | idem | [GATES-L] tableau 6 |
| Masse linéique | 0,0168 (2,8 g/m par mm de largeur) | kg/m | GT3 3MGT, 6 mm | [GATES-S] p. 10-11 |
| Raideur de l’âme E·A | 26 700 (9 mm : 39 600 ; 15 mm : 73 400) | N | GT3 3MGT, fibre de verre | [GATES-L] tableau 6 (effort pour 0,1 % d’allongement × 1 000) |
| Tension de travail admissible | 205 à 240 (selon le nombre de dents de la poulie, 16 à 45) | N | GT3 3MGT, 6 mm | [GATES-L] tableau 6 |
| Effort de rupture | 1 023 | N | idem | [GATES-L] tableau 6 |
| Tension statique de pose, par brin (cas général) | 62 (9 mm : 107 ; 15 mm : 191) | N | idem | [GATES-L] tableau 8 |
| Tension statique minimale, par brin | 10,7 (9 mm : 16,0) | N | idem | [GATES-L] tableau 7 |
| Majoration pour un axe de positionnement | × 1,5 à 2,0 | — | Gates | [GATES-L] p. 64-66 |
| Formule de tension statique | T_st = 1,21·Q/d + M·S² (≈ 0,6·T_e par brin) | lb, lb·in, in | Gates | [GATES-L] formule 1 |
| Rapport des tensions en charge | T_tendu = 2,286·Q/d ; T_mou = 0,285·Q/d (rapport 8) | — | Gates | [GATES-L] p. 104 |
| Tension du brin mou (courroies polyuréthane) | 0,1 à 0,3 × T_e | — | Gates Mectrol | [GATES-M] p. 5 |
| Tension d’une courroie rodée | 0,7 à 0,8 × tension de pose | — | Gates | [GATES-L] p. 64-66 |
| Dents en prise, minimum | 6 ; couple × 0,8 (5 dents), 0,6 (4), 0,4 (3) | — | Gates | [GATES-L] p. 104 |
| Formule tension-fréquence | T = 4·m·S²·f² (m en kg/m, S brin en m, f en Hz) | N | Gates 550C | [GATES-S] p. 10-11 |
| Fréquence d’un brin de 150 mm à 62 N | 202 | Hz | GT3 3MGT, 6 mm | [déduit] |
| Raideur d’un brin de 150 mm | 178 | N/mm | GT3 3MGT, 6 mm | [déduit] E·A / L |
| Raideur d’un brin de longueur L, largeur b (2026-12-08) | k = c_sp·b/L (c_sp : raideur spécifique, effort par unité de largeur et d’allongement relatif ; c_sp·b = E·A) | N/mm | Gates Mectrol | [GATES-TH] éq. (50), p. 12-13 |
| Tensions des brins en charge (2026-12-08) | T1 = T_i + T_e·L2/L ; T2 = T_i − T_e·L1/L (T_i : tension de pose, L = L1 + L2) | N | Gates Mectrol | [GATES-TH] éq. (52), (53) |
| Raideur résultante d’un positionneur à deux brins (2026-12-08) | k_r = k1 + k2 = c_sp·b·(L1 + L2)/(L1·L2) | N/mm | Gates Mectrol | [GATES-TH] éq. (58) |
| Raideur des dents en prise (2026-12-08) | k_m = z_mv·k_t ; le nombre de dents « virtuel » z_mv plafonne à 15 | N/mm | Gates Mectrol | [GATES-TH] éq. (59), graphique 1 |
| Raideur totale · erreur statique (2026-12-08) | 1/k = 1/k_r + 1/k_m ; Δx = F/k | — | Gates Mectrol | [GATES-TH] éq. (60), (61) |
| Raideur en rotation vue de la poulie de diamètre primitif d (2026-12-08) | k_φ = d²·k/4 | N·m/rad | Gates Mectrol | [GATES-TH] éq. (63) |
| Variante au pas de 5 mm, largeur 9 mm : masse · E·A · tension admissible · rupture · pose | 0,0369 · 122 000 · 329 à 503 · 3 158 · 120 | kg/m · N · N · N · N | Gates PowerGrip GT3 5MGT | [GATES-L] tableaux 6 et 8, [GATES-S] |
| Variante HTD 3 mm, 6 mm : masse · E·A · tension admissible | 0,0144 · 31 100 · 80 à 111 | kg/m · N · N | Gates PowerGrip HTD 3M | idem |
| Poulies et courroie réelles du SR-3iA | introuvable (manuel non ouvert) | — | FANUC SR-3iA | — |

### 9.2 Roulement à rouleaux croisés (labo B)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Alésage · Ø extérieur · largeur · Ø primitif des rouleaux | 20 · 70 · 12 · 41,5 | mm | THK RU42 | [THK-C] p. A18-20 |
| Charge dynamique C · statique C_0 | 7 350 · 8 350 | N | THK RU42 | [THK-C] p. A18-20 |
| Masse | 0,29 | kg | THK RU42 | [THK-C] p. A18-20 |
| Couple de démarrage | 0,1 à 0,5 | N·m | THK RU42 | [THK-C] p. A18-17 |
| Faux-rond de la bague intérieure (P5 · P4 · P2) | 4 · 3 · 2,5 | µm | THK RU42 à RU85 | [THK-C] p. A18-12 |
| Moment statique admissible M_0 = C_0·d_p/2 | 173 | N·m | THK RU42 | [déduit] de [THK-C] p. A18-11 |
| Raideur en basculement | 7,75 × 10⁴ (22,5 N·m par minute d’angle) | N·m/rad | unité Harmonic Drive taille 17 (Ø primitif 42,5 mm) | [HD] |
| Moment admissible | 64 | N·m | unité Harmonic Drive taille 17 | [HD] |
| Raideur en basculement | ≈ 2,2 × 10⁵ | N·m/rad | THK RB5013 (Ø primitif 64 mm) | [THK-C] p. A18-18 (graphique) |
| Charge équivalente dynamique | P_C = X·(F_r + 2M/d_p) + Y·F_a ; X = 1, Y = 0,45 si F_a/(F_r + 2M/d_p) ≤ 1,5 ; sinon 0,67 et 0,67 | N | THK | [THK-C] p. A18-9 |
| Durée de vie | L = (f_T·C/(f_W·P_C))^(10/3) × 10⁶ ; f_W = 1 à 1,2 · 1,2 à 1,5 · 1,5 à 3 | tours | THK | [THK-C] p. A18-8 |
| Charge équivalente statique · sécurité | P_0 = F_r + 2M/d_p + 0,44·F_a ; f_S = C_0/P_0 = 1 à 2 (normal), 2 à 3 (chocs), ≥ 7 conseillé | — | THK | [THK-C] p. A18-10 |
| Rigidité comparée | 3 à 4 fois une paire de roulements à billes à contact oblique | — | THK | [THK-C] p. A18-3 |
| Exemple : 3 kg à 0,3 m | M = 8,8 ; basculement 0,39′ ; 34 µm en bout | N·m | unité taille 17 | [déduit] |

### 9.3 Capteur de couple et détection de collision (labo C)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Étendues des capteurs de couple d’articulation | ± 165 (axes 1, 2) · ± 70 (axes 3 à 5) · ± 30 (axes 6, 7) | N·m | DLR LWR III | [DLR] |
| Couples maximaux des articulations | 200 · 100 · 40 | N·m | DLR LWR III | [DLR] |
| Vitesse articulaire maximale | 1,9 | rad/s | DLR LWR III | [DLR] |
| Seuil de détection sur le résidu | 10 % du couple nominal maximal de l’articulation (3 à 5 % possibles) | — | DLR LWR III | [HADD08] éq. (5) |
| Dynamique du résidu | premier ordre, r̂ = K_O/(s + K_O)·τ_ext | — | DLR LWR III | [HADD08] éq. (4) |
| Valeur numérique du gain K_O | introuvable (non relevée dans l’article) | 1/s | — | — |
| Vitesse d’impact des essais | jusqu’à 2,7 | m/s | DLR LWR III | [HADD08] |
| Capteur d’effort à la bride : étendue · précision · exactitude | ± 50 · ± 3,5 · ± 4,0 | N | Universal Robots UR5e | [UR5E] |
| idem en couple | ± 10 · ± 0,2 · ± 0,3 | N·m | Universal Robots UR5e | [UR5E] |
| Limite de force, main et doigts : quasi statique · transitoire | 140 · 280 | N | ISO/TS 15066 | [DGUV] tableau A.2 ; [KIRSCH] (reprises) |
| Limite de force, visage (quasi statique, pas de transitoire) : pour mémoire, le **contact n’est pas permis** (visage, crâne, front : annexe A et § 5.5.5.3, relus le 2026-12-23) | 65 | N | ISO/TS 15066 | [DGUV] tableau A.2 (reprise) ; [ISO15066] |
| Raideur · masse effective de l’avant-bras ; du visage (2026-12-23) | 40 · 2 ; 75 · 4,4 | N/mm · kg | ISO/TS 15066, tableau A.3 | [ISO15066] |
| Limite de force, dos et épaules : quasi statique · transitoire | 210 · 420 | N | ISO/TS 15066 | [DGUV] ; [KIRSCH] (reprises) |
| Raideur · masse effective de la main | 75 000 · 0,6 | N/m · kg | ISO/TS 15066, annexe A | [KIRSCH] (reprise) |
| Raideur · masse effective du dos | 35 000 · 40 | N/m · kg | ISO/TS 15066, annexe A | [KIRSCH] (reprise) |
| Masse effective du robot | m_R = M/2 + m_charge | kg | ISO/TS 15066, annexe A | [KIRSCH] éq. (3) (reprise) |
| Vitesse admissible | v = F_max / √(μ·k), μ = (1/m_H + 1/m_R)⁻¹ | m/s | ISO/TS 15066, annexe A | [KIRSCH] éq. (1), (2) (reprise) |
| Niveau exigé des fonctions de sécurité | PL d, catégorie 3 | — | EN ISO 13849-1 | [DGUV] ; [UR5E] |
| Facteur de jauge (2026-12-08) | 2,1 nominal pour les alliages A (constantan) et K (Karma) ; 3,2 pour l’alliage D (isoélastique), réservé aux mesures dynamiques | — | jauges à trame pelliculaire Micro-Measurements | [MM-TN505] § 2.1, p. 2 et exemple p. 15. Dans le code depuis le 2026-12-23 (`CT.kj` = 2,1) |
| Sensibilité du pont d’un capteur de couple de robot | introuvable sur une fiche de robot ; avec un pont complet et k_j = 2,1 : U_s/U_e = k_j·ε, soit 2,1 mV/V pour 1 000 µm/m | mV/V | — | [déduit] (formule générale du pont complet, non relue dans un document) |
| Exactitude du couple mesuré par axe (2026-12-08) | ± 2 % du couple maximal | — | KUKA LBR iiwa 7 R800 · 14 R820 | [KUKA-IIWA] p. 2 |
| Capteurs de couple, cadence des signaux (2026-12-08) | 7 capteurs (un par axe, côté bras) ; couple extérieur estimé et indicateurs de contact et de collision fournis à 1 kHz | — | Franka Emika Panda | [FRANKA] p. 1 ; [FRANKA-F] |
| Seuils de collision d’un cobot du commerce | introuvables dans les documents de fabricant ouverts (fiches KUKA, Franka, UR lues : aucune valeur de seuil) ; garder le seuil de 10 % de [HADD08] comme référence nommée | — | — | — |
| Vitesse réduite en mode manuel (2026-12-08) | ≤ 250 | mm/s | ISO 10218-1 (reprise) | [OSHA-OTM] |

### 9.4 Pince (labo D)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Course · force de serrage · vitesse | 85 · 20 à 235 · 20 à 150 | mm · N · mm/s | Robotiq 2F-85 | [ROB-M] tableau 5-1, p. 78 |
| Masse · répétabilité · résolution · répétabilité de force | 0,925 · 0,05 · 0,4 · ± 10 % | kg · mm · mm · — | Robotiq 2F-85 | [ROB-M] p. 78 |
| Charge maximale (frottement et forme) | 5 | kg | Robotiq 2F-85 | [ROB-M] p. 80 |
| Formule et exemple du manuel | W = 2·F·μ/S_f ; μ = 0,3, S_f = 2,4, F = 130 N → 32,5 N (3,3 kg) | N | Robotiq 2F-85 | [ROB-M] § 5.2.1, p. 79 |
| Course · force · vitesse · masse · charge | 140 · 10 à 125 · 30 à 250 · 1,025 · 2,5 | mm · N · mm/s · kg · kg | Robotiq 2F-140 | [ROB-M] p. 78, 80 |
| Course par mors · force de fermeture · d’ouverture | 6 · 350 · 375 | mm · N · N | Schunk PGN-plus-P 64-1 | [SCHUNK-C] p. 10 |
| Masse · pièce recommandée | 0,27 · 1,75 | kg | Schunk PGN-plus-P 64-1 | [SCHUNK-C] p. 10 |
| Pression mini · nominale · maxi | 2,5 · 6 · 8 | bar | Schunk PGN-plus-P 64-1 | [SCHUNK-C] p. 10 |
| Temps de fermeture · d’ouverture · répétabilité | 0,02 · 0,02 · 0,01 | s · s · mm | Schunk PGN-plus-P 64-1 | [SCHUNK-C] p. 10 |
| Longueur maxi des doigts · masse maxi par doigt | 100 · 0,4 | mm · kg | Schunk PGN-plus-P 64-1 | [SCHUNK-C] p. 10 |
| Hypothèses de la « pièce recommandée » | μ = 0,1 ; sécurité 2 ; accélération g | — | Schunk | [SCHUNK-C] p. 6 |
| Règle de dimensionnement | F = m·g·a/(2·μ), a = 4 : 10·m·g (μ = 0,2) à 20·m·g (μ = 0,1) | N | SMC MHZ | [SMC-MHZ] p. 386 |
| Force de serrage (0,4 MPa, prise à 30 mm) · répétabilité | 24 · ± 0,01 | N · mm | SMC MHZ2-16D | [SMC-MHZ] p. 386 |
| Pince électrique (2026-12-08) : course par mors · force mini · maxi | 6 · 35 · 140 | mm · N · N | Schunk EGP 40-N-N-B | [SCHUNK-EGP] |
| idem : temps de fermeture · d’ouverture · répétabilité · pièce recommandée | 0,2 · 0,2 · 0,02 · 0,7 | s · s · mm · kg | Schunk EGP 40-N-N-B | [SCHUNK-EGP] |
| idem : masse · longueur maxi des doigts · courant nominal · maximal | 0,32 · 50 · 0,2 · 2 | kg · mm · A · A | Schunk EGP 40-N-N-B | [SCHUNK-EGP] |
| Main de cobot (2026-12-08) : force continue · maximale · course · vitesse par doigt · masse | 70 · 140 · 80 · 50 · ≈ 0,7 | N · N · mm · mm/s · kg | Franka Emika Panda | [FRANKA] p. 1 |
| Pince électrique à niveaux de force (2026-12-08) : course par mors · force et temps, niveau 1 · niveau 2 | 6 · 40 en 0,21 · 75 en 0,15 | mm · N en s | Zimmer GEP2006IL-00-B | [ZIMMER] p. 3-4 |
| idem : répétabilité · masse · courant maximal | ± 0,02 · 0,18 · 1 | mm · kg · A | Zimmer GEP2006IL-00-B | [ZIMMER] p. 3 |

### 9.5 Renvoi conique (labo E)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Rendement d’un couple conique droit ou spiral (hors roulements et lubrifiant) | 98,0 à 99,0 | % | KHK | [KHK] tableau 1.1 |
| Demi-angles des cônes primitifs (arbres à 90°) | δ1 = atan(z1/z2) ; δ2 = 90° − δ1 | ° | KHK | [KHK] tableau 6.3 |
| Jeu circonférentiel | j_t = j_n / (cos α_n · cos β_m) | mm | KHK | [KHK] tableau 6.3 |
| Jeu angulaire | j_θ = 360·j_t / (π·d) | ° | KHK | [KHK] tableau 6.3 |
| Jeu axial (réglage par cales) | j_x = j_n / (2·sin α_n · sin δ) | mm | KHK | [KHK] tableau 6.3 |
| Exemple spiral : module · dents · α_n · β_m · j_n | 2 · 20 / 40 · 20 · 35 · 0,150 | mm · — · ° · ° · mm | engrenage du commerce KHK | [KHK] tableau 6.3 |
| idem : d · δ · j_t · j_θ · j_x | 40 / 80 · 26°34′ / 63°26′ · 0,195 · 0,558 / 0,279 · 0,490 / 0,245 | mm · ° · mm · ° · mm | idem | [KHK] tableau 6.3 |
| Exemple droit 20 / 20 dents : j_t · j_θ · j_x | 0,160 · 0,457 · 0,310 | mm · ° · mm | idem | [KHK] tableau 6.3 |
| Vitesses des axes du poignet J4 · J5 · J6 | 550 · 545 · 1 000 | °/s | FANUC LR Mate 200iD | [FANUC-LR] |
| Moments admissibles au poignet J4 · J5 · J6 | 16,6 · 16,6 · 9,4 | N·m | FANUC LR Mate 200iD | [FANUC-LR] |
| Nombres de dents, rapport et jeu du renvoi réel | introuvable (non publié) : étiqueter « schéma de principe » | — | FANUC LR Mate 200iD | — |

### 9.6 Répétabilité contre exactitude (labo F.1)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Nombre de cycles par pose | 30 | — | ISO 9283 | [NUBIOLA] annexe I ; [KURIC] (reprises) |
| Répétabilité de pose | RP = l̄ + 3·S_l (par axe : ± 3·S) | mm | ISO 9283, § 7.2 | [ISO9283] extrait ; [NUBIOLA] éq. (I.1) (reprises) |
| Barycentre des n poses atteintes (2026-12-08) | x̄ = (1/n)·Σ x_j ; idem ȳ, z̄ | mm | ISO 9283 (projet de 1990) | [NIST-4478] éq. (4.9) (reprise officielle du NIST) |
| Exactitude de pose en position (2026-12-08) | AP = √((x̄ − x_c)² + (ȳ − y_c)² + (z̄ − z_c)²) ; par axe AP_x = x̄ − x_c | mm | ISO 9283 (projet de 1990) | [NIST-4478] éq. (4.5) à (4.8) (reprise) |
| Détail de la répétabilité (2026-12-08) | l_j = √((x_j − x̄)² + (y_j − ȳ)² + (z_j − z̄)²) ; l̄ = (1/n)·Σ l_j ; S_l = √(Σ (l_j − l̄)² / (n − 1)) ; RP = l̄ + 3·S_l | mm | ISO 9283 (projet de 1990) | [NIST-4478] éq. (4.11) à (4.13) (reprise ; notation du rapport : m_i, rREP, SREP, r) |
| Lecture géométrique (2026-12-08) | AP : longueur du vecteur « pose commandée → barycentre » ; RP : rayon de la sphère centrée sur le barycentre | — | ISO 9283 | [NIST-4478] § 3, fig. 3.1 ; [KURIC] fig. 1 |
| Variante américaine, à ne pas confondre (2026-12-08) | exactitude = moyenne des distances à la pose commandée ; répétabilité = moyenne des distances au barycentre (sans le terme 3·S) | mm | ANSI/RIA R15.05 | [NIST-4478] éq. (4.2), (4.10) |
| Répétabilité annoncée | ± 0,01 | mm | FANUC LR Mate 200iD | [FANUC-LR] |
| Répétabilité annoncée · mesurée | 0,020 · 0,017 à 0,037 | mm | ABB IRB 1600-6/1.45 | [NUBIOLA] annexe I |
| Répétabilité en conditions dégradées (ordre aléatoire, sans stabilisation) | 0,043 à 0,162 | mm | ABB IRB 1600-6/1.45 | [NUBIOLA] tableau A I-3 |
| Erreur de position avant étalonnage : moyenne · maximum | 0,979 · 2,326 | mm | ABB IRB 1600-6/1.45 | [NUBIOLA] résumé |
| Erreur après étalonnage (34 paramètres) : moyenne · maximum | 0,329 · 0,916 | mm | ABB IRB 1600-6/1.45 | [NUBIOLA] résumé |
| Répétabilité multidirectionnelle | jusqu’à 2 fois l’unidirectionnelle, ou pire | — | — | [NUBIOLA] introduction |
| Répétabilité annoncée · mesurée (X, Y, Z) | ± 0,02 · ± 0,016, ± 0,009, ± 0,012 | mm | FANUC LR Mate 200iC | [KURIC] tableau 1 |
| Exactitude AP · répétabilité RP (0,1 kg, 0,8 m/s) | 0,01 · 0,10 | mm | ABB IRB 360-1/1130 | [ABB-PS] § 1.6.2 |
| Écart robot simulé – robot réel sans étalonnage du robot | 8 à 15 | mm | ABB | [ABB-AA] |
| Exactitude avec l’option d’étalonnage | ≈ 0,5 (IRB 140 : 0,35 en moyenne, 0,75 au maximum) | mm | ABB Absolute Accuracy | [ABB-AA] |
| Répétabilité annoncée | ± 0,03 | mm | Universal Robots UR5e | [UR5E] |

### 9.7 Dynamique du 2R (labo F.2)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Forme du modèle | τ = M(θ)·θ̈ + c(θ, θ̇) + g(θ) | — | Lynch & Park | [MR] éq. (8.9), (8.10), p. 270-275 |
| Inertie apparente d’un rotor | G²·I_rotor (exemples G = 10 et 100) | kg·m² | Lynch & Park | [MR] § 8.9.2, p. 311-313 |
| Inertie du rotor (avec frein) | 0,486 × 10⁻⁴ (0,556 × 10⁻⁴) | kg·m² | Yaskawa SGM7J-04A | [YAS-M] p. 4-4 |
| Couple nominal · maximal | 1,27 · 4,46 | N·m | Yaskawa SGM7J-04A | [YAS-M] p. 4-4 |
| Courant nominal · maximal | 2,5 · 9,3 | A eff. | Yaskawa SGM7J-04A | [YAS-M] p. 4-4 |
| Constante de couple | 0,544 (0,385 par ampère crête) | N·m/A eff. | Yaskawa SGM7J-04A | [YAS-M] p. 4-4 |
| Vitesse nominale · maximale | 3 000 · 6 000 | tr/min | Yaskawa SGM7J-04A | [YAS-M] p. 4-4 |
| Accélération angulaire nominale du moteur seul | 26 100 | rad/s² | Yaskawa SGM7J-04A | [YAS-M] p. 4-4 |
| Inertie réfléchie pour un rapport 100 | 0,486 | kg·m² | — | [déduit] |
| Résistance · inductance entre phases | 9,0 · 18,7 | Ω · mH | Kollmorgen AKM24D (même classe) | [KOLL] p. 21 |
| Raideur en torsion du réducteur | 3 400 à 16 000 | N·m/rad | Harmonic Drive CSF-17 | [HD] |
| Masses et centres de masse des segments du LR Mate 200iD | introuvable (non publiés par FANUC) ; prendre un des deux robots ci-dessous comme référence nommée | — | — | — |
| Masses des segments 1 à 6 (2026-12-08) | 3,761 · 8,058 · 2,846 · 1,37 · 1,3 · 0,365 | kg | Universal Robots UR5e | [UR-DH] tableau UR5e |
| Longueurs a2 · a3 (bras · avant-bras) ; d1 · d4 · d5 · d6 (2026-12-08) | 0,425 · 0,3922 ; 0,1625 · 0,1333 · 0,0997 · 0,0996 | m | Universal Robots UR5e | [UR-DH] |
| Centres de masse des segments 2 · 3, dans leur repère (2026-12-08) | [0,2125 ; 0 ; 0,11336] · [0,15 ; 0 ; 0,0265] (soit à mi-longueur du bras et à 38 % de l’avant-bras) | m | Universal Robots UR5e | [UR-DH] |
| Inerties propres des segments (2026-12-08) | « négligeables » pour UR3e et UR5e selon le fabricant (matrices données à partir de l’UR10) | — | Universal Robots | [UR-DH] |
| Masses mesurées des segments 2 · 3 · 4 · 5 · 6 ; avant-bras avec poignet (2026-12-08) | 17,40 · 4,80 · 0,82 · 0,34 · 0,09 ; 6,04 (± 0,01 kg + 1 % ; 4 à 6 : ± 25 %) | kg | Unimation PUMA 560 | [ARMSTRONG] tableau 4 |
| Centre de gravité du segment 2 · du segment 3 avec poignet (2026-12-08) | (0,068 ; 0,006 ; − 0,016) · (0 ; − 0,143 ; 0,014) | m | Unimation PUMA 560 | [ARMSTRONG] tableau 5 |
| Inertie I_zz du segment 2 · du segment 3 avec poignet (2026-12-08) | 0,539 · 0,212 | kg·m² | Unimation PUMA 560 | [ARMSTRONG] tableau 6 |
| Inertie des moteurs ramenée à l’articulation, axes 1 à 6 (2026-12-08) | 1,14 · 4,71 · 0,83 · 0,200 · 0,179 · 0,193 | kg·m² | Unimation PUMA 560 | [ARMSTRONG] tableau 6 |
| Rapports de réduction, axes 1 à 6 (2026-12-08) | 62,61 · 107,36 · 53,69 · 76,01 · 71,91 · 76,73 | — | Unimation PUMA 560 | [ARMSTRONG] tableau 7 |
| Couples maximaux, axes 1 à 6 (2026-12-08) | 97,6 · 186,4 · 89,4 · 24,2 · 20,1 · 21,3 | N·m | Unimation PUMA 560 | [ARMSTRONG] tableau 7 |
| Inertie du bras seul, vue de l’axe 1 · de l’axe 2, selon la posture (2026-12-24) | 1,4 à 3,9 · 1,3 à 2,8 | kg·m² | Unimation PUMA 560 | [déduit] de [ARMSTRONG] tableau A4 (a₁₁, a₂₂), moteurs du tableau 6 retranchés |
| Enseignement chiffré (2026-12-24) | moteur / bras : 1,7 à 3,5 sur l’axe 2, 0,3 à 0,8 sur l’axe 1 | — | Unimation PUMA 560 | [déduit], même source |

### 9.8 Ellipses de vitesse et de force (labo F.3)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Ellipsoïde de manipulabilité | vᵀ·(J·Jᵀ)⁻¹·v = 1 ; demi-axes √λ_i de A = J·Jᵀ | — | Lynch & Park | [MR] § 5.4, p. 194-198 |
| Mesures | μ1 = √(λ_max/λ_min) ; μ2 = λ_max/λ_min ; μ3 = √det A | — | Lynch & Park | [MR] § 5.4 |
| Ellipsoïde des forces | B = A⁻¹ : mêmes directions, demi-axes inverses | — | Lynch & Park | [MR] § 5.4 |
| Statique | τ = Jᵀ(θ)·F | N·m | Lynch & Park | [MR] éq. (5.26), p. 188 |
| Manipulabilité du 2R | w = L1·L2·abs(sin q2), maximale à q2 = ± 90° | m² | — | [déduit] |
| Poussée admissible sur l’axe 3 | 150 | N | FANUC SR-3iA | [FANUC-SR] |
| Charge · moments admissibles au poignet | 7 · 16,6 et 9,4 | kg · N·m | FANUC LR Mate 200iD | [FANUC-LR] |
| Définition d’origine de la mesure (2026-12-08) | w = √det(J(θ)·Jᵀ(θ)) ; avec J = U·Σ·Vᵀ, w = produit des valeurs singulières | — | Yoshikawa 1984 | [YOSHI84] éq. (3) et (4), p. 63 |
| Article de 1985 (*Int. J. Robotics Research* 4(2), p. 3-9) | non rouvert (payant) ; la définition est la même que celle de l’article de 1984 du même auteur, relu | — | — | [nv] pour le texte de 1985 |

### 9.9 Frottement et défaut d’inversion (labo F.4)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Modèles | visqueux, Coulomb, statique, Stribeck | — | Lynch & Park | [MR] § 8.9.4, fig. 8.15, p. 315 |
| Couple de démarrage à l’entrée, rapport 100 | 0,029 (taille 17) · 0,037 (20) · 0,069 (25) · 0,15 (32) | N·m | Harmonic Drive CSF | [HD] tableau 36 |
| Couple de démarrage à l’entrée, rapport 50 | 0,051 · 0,066 · 0,12 · 0,26 | N·m | Harmonic Drive CSF | [HD] tableau 36 |
| Couple de réversibilité en sortie | 2,5 à 3,2 | N·m | Harmonic Drive CSF-17 | [HD] |
| Couple à vide à l’entrée (rapport 100, 2 000 tr/min, 40 °C) | ≈ 0,035 (taille 17) · 0,10 (25) · 0,23 (32) | N·m | Harmonic Drive CSF | [HD] p. 44 (graphique, ± 30 %) |
| Effet du froid sur le couple à vide | × 3 à 5 entre 40 °C et − 10 °C | — | Harmonic Drive CSF | [HD] p. 44 (graphique) |
| Frottement sec identifié côté moteur · côté sortie | 0,09 à 0,11 · 4,5 à 5,2 | N·m | Harmonic Drive HFUS-2UH taille 25, rapport 50 (bipède Rabbit) | [ABBA] tableaux 2 et 3 |
| Frottement visqueux identifié côté moteur · côté sortie | 0,0024 à 0,0040 · 3,1 à 6,9 | N·m·s | idem | [ABBA] tableaux 2 et 3 |
| Couple à vide ramené à la sortie | ≈ 15 (à 2 tr/min) à ≈ 120 (à 57 tr/min) | N·m | Nabtesco RV-25N (nominal 245 N·m) | [NAB-N] p. 34 (graphique) |
| Rendement au couple nominal | ≈ 86 (15 tr/min) · 78 (30) · 67 (60) | % | Nabtesco RV-25N | [NAB-N] p. 36 (graphique) |
| *Lost motion* · jeu · erreur de transmission | 1,0 · 1,0 · 70 | ′ · ′ · ″ | Nabtesco RV-25N | [NAB-N] p. 9 |
| Frottement statique · amortissement visqueux du moteur seul | 0,01 · 0,0074 par 1 000 tr/min | N·m | Kollmorgen AKM24 | [KOLL] p. 21 |
| Modèle identifié (2026-12-08) | τ_f = F_c + F_s·exp(−abs(v/v_s)^α) + F_v·v (F_s : supplément à l’arrêt ; frottement à vitesse nulle = F_c + F_s) | — | ABB IRB 6620, axe 2 | [BITT] § 2, modèle M0 |
| Frottement de Coulomb F_c · supplément à l’arrêt F_s (2026-12-08) | 0,034 ± 0,002 · 0,046 ± 0,005 (couples divisés par le couple maximal de l’axe à basse vitesse) | — | ABB IRB 6620, axe 2 (réducteur lubrifié à l’huile) | [BITT] tableau 1 |
| Rapport frottement à l’arrêt / Coulomb (2026-12-08) | (F_c + F_s)/F_c ≈ 2,35 | — | ABB IRB 6620, axe 2 | [déduit] de [BITT] tableau 1 |
| Vitesse de Stribeck v_s (2026-12-08) | 10,7 ± 1,1, **côté moteur** (soit ≈ 100 tr/min du moteur ; essais jusqu’à 280 rad/s) | rad/s | ABB IRB 6620, axe 2 | [BITT] tableau 1 |
| Exposant α · frottement visqueux F_v (2026-12-08) | 1,93 ± 0,60 (fixé ensuite à 1,36) · 3,68 × 10⁻⁴ par rad/s moteur (même normalisation) | — | ABB IRB 6620, axe 2 | [BITT] tableau 1 et § 3 |
| Frottement total lu sur la courbe mesurée (2026-12-08) | ≈ 0,080 à l’arrêt · minimum ≈ 0,04 vers 20 rad/s · ≈ 0,133 à 280 rad/s | — | ABB IRB 6620, axe 2 | [BITT] fig. 3 (graphique) |
| Effets de la charge et de la température (2026-12-08) | F_c et F_s croissent linéairement avec le couple transmis ; v_s et F_s croissent avec la température, le terme visqueux décroît | — | ABB IRB 6620, axe 2 | [BITT] § 3.3, 3.4, tableaux 2 et 3 |
| Couple de démarrage mesuré à l’entrée · valeur du catalogue · variation avec l’angle de sortie (2026-12-08) | 0,084 · 0,078 · 10 % (rapport 160, 280 N·m) ; 0,031 · 0,035 · 25 % (rapport 160, 140 N·m) ; 0,005 · 0,007 · 15 % (rapport 80, 15,8 N·m) | N·m | trois réducteurs Harmonic Drive (banc du MIT) | [TUTTLE] tableaux 2.1 et 2.9, p. 30 et 70 |
| Effet du froid et de l’orientation sur le couple de démarrage (2026-12-08) | jusqu’à + 80 % sans mise en température ; jusqu’à 50 % de variation sur un tour du générateur d’onde (cité d’un autre auteur) | — | Harmonic Drive | [TUTTLE] § 2.4.2.1, p. 69 |
| Forme du frottement en mouvement d’un harmonique (2026-12-08) | terme constant + amortissement **cubique** b1·ω + b2·ω³ + terme périodique sur un tour de sortie ; pertes supplémentaires à la résonance ; pas de vitesse de Stribeck identifiée | — | Harmonic Drive | [TUTTLE] § 2.5.2.3 et éq. (3.21) à (3.24), p. 79-80 et 116 |
| Couple de décollement des axes 1 à 6 (couples maximaux : 97,6 · 186,4 · 89,4 · 24,2 · 20,1 · 21,3) (2026-12-08) | 6,3 · 5,5 · 2,6 · 1,3 · 1,0 · 1,2 (soit 3 à 6 % du couple maximal) | N·m | Unimation PUMA 560 | [ARMSTRONG] tableau 7 |
| Vitesse de Stribeck d’un réducteur harmonique seul | donnée seulement sous forme de polynômes en température pour un CSD 25 (non convertis ici) ; à défaut, prendre l’ordre de grandeur de [BITT] et le présenter comme un réglage | — | Harmonic Drive CSD 25, rapport 80 | [ISK19] tableau I (lu en partie) |

### 9.10 Pseudo-inverse du 3R (labo F.5)

| Grandeur | Valeur | Unité | Référence nommée | Source |
|---|---|---|---|---|
| Solution de norme minimale | θ̇ = J†·V_d, J† = Jᵀ·(J·Jᵀ)⁻¹ | — | Lynch & Park | [MR] éq. (6.7), p. 230-232 |
| Pseudo-inverse pondérée (énergie cinétique) | J† = M⁻¹·Jᵀ·(J·M⁻¹·Jᵀ)⁻¹ | — | Lynch & Park | [MR] § 6.3 |
| Terme de noyau | (I − J†·J)·z, z = −k·∇H | — | Liégeois 1977 | article non rouvert (payant) ; **reprise relue le 2026-12-08** : [BUSS] § 4, p. 8-9 (projecteur (I − J†·J), « exploité pour la première fois par Liégeois pour éviter les butées ») |
| Moindres carrés amortis | Δθ = Jᵀ·(J·Jᵀ + λ²·I)⁻¹·e ; minimise ‖J·Δθ − e‖² + λ²·‖Δθ‖² | — | Nakamura & Hanafusa 1986 ; Wampler 1986 | articles non rouverts ; **reprise relue le 2026-12-08** : [BUSS] § 5, éq. (10) et (11), p. 9-10 |
| Non-répétabilité de la pseudo-inverse | propriété qualitative : la pseudo-inverse est « non conservative » ; un mouvement répétitif de l’outil ne donne pas un trajet répétitif des articulations | — | Klein & Huang 1983 | article non rouvert (payant) ; **reprise relue le 2026-12-08** : [NASA-RED] p. 2, réf. [2] |
| Choix de λ (2026-12-08) | assez grand pour rester régulier près des singularités, assez petit pour converger vite ; trop faible : oscillations ; aucune valeur universelle donnée | — | — | [BUSS] § 5, p. 10 et 14 |
| Solution générale d’un robot redondant (2026-12-08) | q̇ = J⁺·w + N·q̇_0, avec J·N = 0 ; projecteur le plus simple N = I − J⁺·J ; q̇_0 est libre et ne change pas le mouvement de l’outil | — | polycopié ETH Zurich | [ETH-RD] éq. (2.197) à (2.199), p. 43 |
| Moindres carrés amortis, seconde reprise (2026-12-08) | minimise ‖w − J·q̇‖² + λ²·‖q̇‖² ; « plus l’amortissement est grand, plus la solution est stable, mais plus la convergence est lente ». Attention : l’éq. (2.195) de cette version imprime (J·Jᵀ − λ²·I)⁻¹, coquille de signe ; retenir + λ², comme [BUSS] éq. (11) et comme le critère minimisé | — | polycopié ETH Zurich | [ETH-RD] p. 42-43 |
| Valeurs numériques de λ, de k, dérive par tour | introuvables : aucune valeur publiée relue ; à régler dans le labo et à présenter comme des réglages | — | — | — |

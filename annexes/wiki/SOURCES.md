# Sources des animations du glossaire

Une page par article du glossaire de robotique. Chaque page est un seul fichier, à ouvrir en double-clic.
Ce document dit d'où viennent les lois, les valeurs et les comportements montrés, et ce qui a été choisi pour l'animation.

Construire et vérifier :

```
py -3.12 annexes/wiki/source/construire.py      # source/ → les pages
py -3.12 annexes/wiki/source/verifier.py        # tests dans Chromium, aux deux tailles (ordinateur, téléphone)
py -3.12 annexes/wiki/source/verifier.py --logiciel   # sans carte graphique
```

L'adresse peut ouvrir une étape : `correcteur-pid.html#ligne`, `systemes-communication.html#blocage`… Les noms sont dans `Coque.etapes([…])`, en tête de chaque source.
`coque.css` et `coque.js` sont communs aux cinq pages. `affichage/` contient React 18.3.1 (MIT) et `dc-runtime.js`, le petit moteur qui remplit les `{{…}}` des pages.

## Moteur asynchrone (`moteur-asynchrone.html`)

| Ce que montre la page | Source |
|---|---|
| Moteur pris comme modèle : 3 kW, 4 pôles, 1450 tr/min, 19,5 N·m ; couple de démarrage 2,0 fois et couple maximal 2,8 fois le nominal ; courant de démarrage 6,5 fois le nominal (la page calcule 6,2 dans les barres) | Leroy-Somer, catalogue technique 4608 (LSES, FLSES, PLSES), tableau « 4 pôles, 1500 min⁻¹, réseau 400 V 50 Hz », ligne FLSES 100 LK, p. 97 du [PDF](https://www.motralec.com/public/fichiers/docs/Leroy_Somer_LSES.pdf) |
| Cage du rotor en aluminium coulé, encoches inclinées | même catalogue, descriptif FLSES, p. 83 du PDF |
| Chaque phase donne un champ d’axe fixe, qui suit son courant ; trois courants égaux et décalés de 120° donnent un champ qui tourne, de longueur fixe, 1,5 fois le maximum d'une phase | S. D. Sudhoff, université Purdue, *Distributed Windings and Rotating MMF*, diapositives 77 à 79, [PDF](https://engineering.purdue.edu/~sudhoff/ECE32100ECE51012Spring2021/Lecture%20Set%205.pdf) |
| Pas de courant induit ni de couple quand n = ns ; couple C = 2·Cm / (g/gm + gm/g) | E. Laroche, *Modélisation et commande des machines électriques*, § 2.4, éq. 2.42, [PDF](https://www.electronique-mixte.fr/wp-content/uploads/2018/07/Formation-capteurs-et-actionneurs-cours-8.pdf) |
| Cage à barres de cuivre brasées ou en aluminium moulé ; entrefer très petit en vrai, agrandi dans la page | TU Darmstadt, *Electrical Machines and Drives*, p. 6/1, [PDF](https://www.ew.tu-darmstadt.de/media/ew/rd/ew_alte_lv/lv_emd/EMD_6.pdf) |
| Glissement g = (ns − n)/ns, fréquence des courants du rotor g·f, démarrage en 2 s environ, variateur à U/f constant | P. Brunet, *Introduction à la commande vectorielle des machines asynchrones*, § A et B1.3, [PDF](https://sti.eduscol.education.fr/sites/eduscol.education.fr.sti/files/ressources/pedagogiques/691/691-intro-cde-vectorielle-mas.pdf) |

Déduits et vérifiés par un calcul séparé (tests de la page) : le champ de deux phases, ou de trois courants décalés d'un autre angle, est une
ellipse, un segment (180°) ou rien (0°) ; le sens du courant dans chaque bobine donne la direction de la flèche rouge ; la flèche entre dans le
pôle S ; le courant et la force de chaque barre, dont la somme redonne le couple.

Choisi pour l'animation : la page s'ouvre sur une paire de pôles (3000 tr/min), l'exemple de l'article (1500 et 1450 tr/min) s'obtient avec
p = 2 ; une bobine par phase et par pôle aux étapes 1 à 4 ; 16 barres droites en cuivre ; deux termes de la formule du couple, ajustés pour
retrouver à la fois le couple de démarrage et le couple maximal du catalogue ; même glissement nominal pour toutes les valeurs de p ;
frottements de 2 % du couple nominal, qui ne comptent qu'à vide ; à-coups électriques du démarrage ignorés ; résistance du stator négligée ;
courants des bobines de hauteur constante ; durée du démarrage ; petites forces agrandies. À l'étape 5, 24 encoches au stator et 28 barres au
rotor : le catalogue ne donne pas ces nombres.

Modèles 3D et images (modifiés pour cette page : allégés, repeints, rendus en image) :

| Où | Modèle | Auteur | Licence |
|---|---|---|---|
| Étape 5, carcasse et ventilateur | [Electric Motor (high poly)](https://sketchfab.com/3d-models/048b9dc3095e44c0883b6b7944ad4916) | Scarecrow_original | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| Étape 5, rotor | [AC Induction Motor - Rotor](https://sketchfab.com/3d-models/2a46881bb0384c6397b307b4158b7a37) | ciobanumihaiioan | CC BY 4.0 |
| Étape 5, stator bobiné et roulements ; étapes 1 à 4, moteur d'étude (`source/moteur3d.js`) | construits pour la page | | |
| Affichage 3D | [three.js](https://threejs.org) r128 | | MIT |

## Correcteur PID (`correcteur-pid.html`)

| Ce que montre la page | Source |
|---|---|
| Loi u = Kp·ε + Ki·∫ε dt + Kd·dε/dt ; écart qui reste avec P seul, oscillations quand le gain monte ; I le supprime ; D amplifie le bruit, filtre de D (Kd/Kp divisé par 2 à 20) ; intégrale qui grimpe quand l'actionneur est au maximum, et son remède ; D calculé sur la mesure ; formules à pas fixe | K. J. Åström et R. M. Murray, *Feedback Systems*, v2.10c, chapitre 10 « PID Control », p. 293 à 312, [PDF](https://www.cds.caltech.edu/~murray/books/AM05/pdf/am08-pid_04Mar10.pdf) |
| D calme, puis déstabilise quand il est trop grand | K. J. Åström et T. Hägglund, *Advanced PID Control*, chapitre 3, p. 69, [PDF](https://skoge.folk.ntnu.no/puublications_others/books/%C3%85strom-2006_Advanced%20PID%20Control/3.PID%20Control.pdf) |
| P et I réduisent les marges de stabilité, D les augmente | Y. Ariba, *Synthèse de correcteurs*, diapositives 19, 25 et 31, [PDF](https://www.laas.fr/documents/345/chapitre5-handout.pdf) |
| Monter P jusqu'à l'oscillation, puis redescendre ; distance au point −1 comme mesure de robustesse | F. Mudry, *Ajustage des paramètres des régulateurs PID*, p. 9 à 12, [PDF](https://forums.futura-sciences.com/attachments/electronique/151398d1314106931-reglage-regulateur-pid-regulateurs_pid.pdf) |
| Lire plus rarement ajoute un retard ; marge de phase conseillée | Y. Brière, *Commande des systèmes par calculateur*, p. 25 et 50, [PDF](https://pagespro.isae-supaero.fr/IMG/pdf/LectureNotes.pdf) |
| Robot à deux roues : v = (vd + vg)/2, ω = (vd − vg)/L | Université Columbia, cours CS W4733, *Differential Drive Robots*, [PDF](https://www.cs.columbia.edu/~allen/F19/NOTES/icckinematics.pdf) |
| Position de la ligne : moyenne pondérée des capteurs, dernier côté vu quand la ligne est perdue ; P, I et D d'un petit robot | Pololu, [bibliothèque QTR](https://pololu.github.io/qtr-sensors-arduino/class_q_t_r_sensors.html) et [guide du 3pi](https://www.pololu.com/docs/0J21/7.c) |
| Un petit moteur ne démarre pas sous 10 % de sa vitesse (40 sur 400) ; retards et pneus d'un suiveur de ligne | Forum Pololu, [vitesse minimale](https://forum.pololu.com/t/motor-with-wide-range-of-speed/22808) et [facteurs extérieurs](https://forum.pololu.com/t/external-factors-in-line-follower/3341) |
| Un vrai suiveur à 8 cellules : il oscille quand P est trop grand, I fait dépasser, D est sensible au bruit | S. Oguten et B. Kabas, *PID Controller Optimization for Low-cost Line Follower Robots*, [arXiv 2111.04149](https://arxiv.org/pdf/2111.04149) |
| Adhérence d'une voiture au 1:10 : 0,69 sur du carrelage, 1,02 sur du carton | C. Oeltjen et al., [arXiv 2509.15423](https://arxiv.org/pdf/2509.15423v3), partie expérimentale |
| Robot équilibriste : corps de 1 kg, centre de masse à 0,10 m de l'axe, inertie 4,3·10⁻³ kg·m², roues de 0,10 kg et 34 mm de rayon, ± 0,5 N·m, 200 Hz, moteurs coupés à 45° ; pôle instable 13,2 rad/s ; P seul ne le tient pas ; il faut un P minimal | Université de Washington, [Lab 05, *Two-Wheeled Balancing Robot*](https://faculty.washington.edu/chx/teaching/fbintro/control-in-practice/lab05-balance/), robot R1 |
| Équations d'un robot à deux roues, avec les vrais sinus et cosinus (modèle proche) | Nada et al., [arXiv 2405.03561](https://arxiv.org/html/2405.03561v1), éq. 8 et 9 |
| Pendule inversé : P seul oscille sans fin, P et D le stabilisent | MIT, *Signals and Systems*, [leçon 26](https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/10853cf35800a8900817f65406c12681_MITRES_6_007S11_lec26.pdf) |
| Au-delà d'un certain retard, le pendule oscille | M. Landry, S. A. Campbell, K. Morris et C. Aguilar, *Dynamics of an Inverted Pendulum with Delayed Feedback Control*, § 4, [PDF](https://math.uwaterloo.ca/~sacampbe/preprints/invpend.pdf) |
| Corriger l'angle demandé avec la mesure des roues, sinon le robot s'en va du côté de son centre de masse | OmBURo, § IV-B, [arXiv 2001.07856](https://arxiv.org/pdf/2001.07856) |

Choisi pour l'animation : inertie et frottement du bras, pour retrouver les courbes de l'article (51,4° avec P seul, 78° puis 60° avec P et I) ; limite du moteur, bruit du capteur ;
réponse des moteurs (0,10 s), retard de lecture (0,03 s), inertie et adhérence du suiveur (0,6) ; pour l'équilibriste, temps de réponse (6 ms), zone morte, vitesse maximale (1,1 m/s),
frottement et petite correction fixe sur la vitesse. Déduits et vérifiés par des calculs écrits à part : écart en virage avec P seul, V·L / (2·R·Kp) ; limite de P à 400 mm/s, 7,5 seul et 25 avec Kd = 0,6 ;
tour complet du suiveur ; équations et zone verte de l'équilibriste. Simplifié : câble toujours tendu, butées sans rebond, roulette sans frottement, roues de l'équilibriste qui ne glissent pas, chute au sol non détaillée.
Le programme affiché est celui qui pilote le robot : un test compare le texte à l'écran, le texte compilé et chacun de ses appels.

### Modèles 3D et images

| Où | Modèle | Auteur | Licence |
|---|---|---|---|
| Bras | FANUC LR Mate 200iD, [ROS-Industrial](https://github.com/ros-industrial/fanuc), allégé, repeint et rendu en images | ROS-Industrial, © TU Delft Robotics Institute | Apache 2.0 et BSD, affichées par le dépôt |
| Sol | Béton [Concrete034](https://ambientcg.com/view?id=Concrete034), réduit et assombri | ambientCG | CC0 1.0 |
| Éclairage des images | [*small_workshop*](https://polyhaven.com/a/small_workshop) | Poly Haven | CC0 1.0 |

Le banc, le contrepoids, la charge et le suiveur de ligne sont modélisés pour cette page ; l'équilibriste est dessiné par la page.

## OS temps réel (`os-temps-reel.html`)

| Ce que montre la page | Source |
|---|---|
| Applications en mode utilisateur, noyau en mode noyau ; noyau d'un seul bloc, micro-noyau | University of Alaska Fairbanks, cours CS 321, [*OS structure*](https://www.cs.uaf.edu/2013/spring/cs321/lectures/lec-2013_01_28-osstruct.html) |
| OS normal : une application peut toujours être coupée, le code du noyau plus ou moins selon le réglage ; un verrou empêche la coupure | Documentation du noyau Linux, [*Scheduler preemption*](https://docs.kernel.org/next/scheduler/sched-preemption.html) et [*Lock types*](https://docs.kernel.org/locking/locktypes.html) ; Linux Foundation, [*Preemption models*](https://wiki.linuxfoundation.org/realtime/documentation/technical_basics/preemption_models) |
| PREEMPT_RT : noyau coupé presque partout, sauf l'entrée du noyau, l'ordonnanceur et le début des interruptions | Documentation du noyau Linux, [*Theory of operation*](https://docs.kernel.org/core-api/real-time/theory.html) et [*How realtime kernels differ*](https://docs.kernel.org/core-api/real-time/differences.html) |
| PREEMPT_RT sans patch depuis Linux 6.12 | Linux man-pages, [sched(7)](https://man7.org/linux/man-pages/man7/sched.7.html) |
| Temps réel dur, temps réel souple ; un système temps réel n'est pas un système rapide | S. Bouzefrane, CNAM, [*Introduction aux systèmes temps réel*](https://cedric.cnam.fr/~bouzefra/cours/Introduction.pdf), p. 3 et 6 |
| PREEMPT_RT rangé dans le souple : raccourci | QNX, [*Real-time capabilities*](https://www.qnx.com/developers/docs/qnxeverywhere/com.qnx.doc.qpg/topic/linux-qnx_Real-time.html), qui vend un concurrent ; Wikipédia le classe dans les deux familles, [*PREEMPT_RT*](https://en.wikipedia.org/wiki/PREEMPT_RT) |
| Micro-noyau de QNX : tâches, ordonnancement, messages, horloges ; fichiers, réseau et pilotes à part ; un pilote en faute n'arrête pas le noyau | QNX, [*A true kernel*](https://qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/intro_True_kernel.html), [*The OS as a team of processes*](https://qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/intro_OS_as_team.html) et [*Developing Drivers for QNX*](https://www.qnx.com/developers/docs/qnxeverywhere/com.qnx.doc.qpg/topic/driver_Development.html) |
| Linux, environ 100 µs : pire retard de plus de 9 ms avec le noyau standard, moins de 225 µs avec PREEMPT_RT, sur un Raspberry Pi 5 très chargé | L. Giacomossi et al., 2026, [arXiv 2604.19275](https://arxiv.org/abs/2604.19275) |
| QNX, environ 10 µs : 4,3 µs au plus jusqu'à la routine d'interruption, puis 7,7 µs au plus jusqu'à la tâche (QNX 6.2, Pentium à 200 MHz, 2002) | Dedicated Systems, [*QNX Neutrino RTOS v6.2*](https://support7.qnx.com/download/download/8123/QNX_Neutrino_620_Evaluation_Report.pdf?dlserver=q), § 4.2.1.1 et 4.2.2.1. Autre exemple, 11 µs pour l'interruption et 46 µs jusqu'au programme : QNX, [*Interrupt latency*](https://www.qnx.com/developers/docs/6.6.0.update/com.qnx.doc.ide.userguide/topic/sysprof_Interrupt_latency_.html) |
| Ordres de grandeur des échéances : 10 ms en robotique, des microsecondes pour commander un moteur, 10 ms pour un airbag ; charge U = somme des C/T, U ≤ 1 nécessaire mais pas suffisant sur un cœur | Z. Mammeri, IRIT, [*Ordonnancement dans les systèmes temps réel*](https://www.irit.fr/%7EZoubir.Mammeri/Cours/Ordonnancement_STRE_1999_2018.pdf), p. 35, 16 et 55 |
| SCHED_FIFO : la tâche garde le cœur jusqu'à ce qu'elle se bloque, finisse ou soit préemptée ; coupée, elle garde sa place. SCHED_RR : elle finit sa tranche plus tard. Priorités de 1 à 99 ; SCHED_DEADLINE passe devant ; 5 % du temps gardés pour les tâches ordinaires par défaut | [sched(7)](https://man7.org/linux/man-pages/man7/sched.7.html) ; documentation du noyau Linux, [*Real-Time group scheduling*](https://docs.kernel.org/scheduler/sched-rt-group.html) |
| Partage du temps par tranches d'environ 20 ms | Microsoft, [*Multitasking*](https://learn.microsoft.com/en-us/windows/win32/procthread/multitasking) |
| L'ordonnanceur choisit toujours la tâche prête la plus prioritaire ; FreeRTOS passe à la suivante de même priorité | *Mastering the FreeRTOS Real Time Kernel*, [chapitre 4](https://github.com/FreeRTOS/FreeRTOS-Kernel-Book/blob/main/ch04.md), § 4.5 ; [`tasks.c`](https://github.com/FreeRTOS/FreeRTOS-Kernel/blob/main/tasks.c) |
| Durée d'un changement de tâche : 223 cycles pour FreeRTOS sur STM32F429 | UL Solutions, [*FreeRTOS vs. Zephyr*](https://www.ul.com/sis/blog/measuring-real-time-operating-system-performance-part-ii-comparing-freertos-vs-zephyr) |
| Un vrai arrêt d'urgence passe par un relais, un module ou un automate de sécurité, et reste enclenché | INERIS, [DRA-18-172833-07285B](https://www.ineris.fr/sites/default/files/contribution/Documents/DRA-18-172833-07285B_BAU.pdf), § 3.3 |

Choisi pour l'animation : durée du travail du noyau (0 à 10 ms), qui n'est pas une mesure ; tâches, durées, priorités et périodes ; arrêt d'urgence
de 2 ms, moteurs 2 ms toutes les 10 ms, robot à 1 m/s ; un seul cœur ; « chacun son tour » au sens strict pour l'OS normal ; changement de tâche non
compté ; un pilote Linux qui plante arrête tout le noyau (le pire cas). Le schéma des cinq états est celui de l'article. Rien n'est dessiné à la main : le
partage, les états et l'attente sortent d'ordonnanceurs simulés, et les tests les comparent à d'autres calculs écrits à part (54 ms, 62 ms au pire,
20 % pour 5 tâches). Le dessin en étages reprend l'idée de deux schémas de Wikipédia, [*OS-structure2*](https://en.wikipedia.org/wiki/File:OS-structure2.svg)
et [*Simplified Structure of the Linux Kernel*](https://en.wikipedia.org/wiki/File:Simplified_Structure_of_the_Linux_Kernel.svg), redessinés avec cinq pièces.

Modèles 3D et images :

| Où | Modèle | Auteur | Licence |
|---|---|---|---|
| Bouton d'arrêt de l'étape 4 (et de l'étape 1 sans WebGL), rendu en image | [Emergency Stop Button](https://sketchfab.com/3d-models/012e4809a41445ca9de17286f677fabb) | Miljan Bojovic | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| Éclairage de cette image | *small_workshop*, [Poly Haven](https://polyhaven.com/a/small_workshop) | Poly Haven | CC0 1.0 |
| Scène de l'étape 1 : plaques, circuit, puce, bouton | modélisés pour la page, dessinés avec [three.js](https://github.com/mrdoob/three.js) r128 | three.js authors | MIT |

## Systèmes de communication (`systemes-communication.html`)

| Ce que montre la page | Source |
|---|---|
| **Le bus** : une paire torsadée, 120 Ω à chaque bout, des nœuds sur de courtes dérivations | DigiKey, [*The Basics of the Controller Area Network*](https://www.digikey.com/en/blog/the-basics-of-the-controller-area-network) |
| Dérivation de 0,3 m au plus à 1 Mbit/s ; pas de résistance dans un nœud qu'on peut débrancher ; repos à 2,5 V sur les deux fils, 0 à 3,5 V et 1,5 V | Texas Instruments, [SLOA101B](https://ti.com/document-viewer/lit/html/SLOA101B/the-can-bus-sloa1018223), *Introduction to the Controller Area Network (CAN)*, § 5 |
| Un nœud : microcontrôleur, contrôleur CAN, transceiver | Microchip, [*CAN Protocol Fundamentals*](https://developerhelp.microchip.com/xwiki/bin/view/applications/can/overview/fundamentals/) ; NXP, [*101: CAN standard*](https://community.nxp.com/t5/NXP-Tech-Blog/101-Controller-Area-Network-CAN-standard/ba-p/1217054) |
| Tous les nœuds reçoivent toutes les trames et trient d'après l'identifiant, qui dit de quoi parle le message et non à qui il va | Bosch, [*CAN Specification 2.0*](https://customdesignspros.github.io/wp-content/uploads/CAN-specification.pdf), « Message Routing » et « Multicast » ; Texas Instruments, [SPRUJB3](https://ti.com/document-viewer/lit/html/SPRUJB3/GUID-B3C08737-8138-4E2A-8D1E-0F92AF558EDF) |
| Tout nœud qui a bien reçu met l'ACK à 0, même si le message n'est pas pour lui ; sans réponse, l'émetteur recommence | Texas Instruments, [SPRA876B](https://www.ti.com/document-viewer/lit/html/SPRA876B/minimum-number-of-nodes-required-t4992246-75) ; Microchip, [*CAN Bus Errors*](https://developerhelp.microchip.com/xwiki/bin/view/applications/can/overview/errors/) |
| Résistances égales à l'impédance du câble, contre les réflexions ; 60 Ω les deux ensemble | Texas Instruments, [SLLA486B](https://ti.com/document-viewer/lit/html/SLLA486B/GUID-E48740BD-08E9-4951-8E9A-5C145997A26C), § 4 ; NI, [*High-Speed CAN Cable Termination*](https://www.ni.com/docs/en-US/bundle/flexlogger/page/high-speed-can-termination.html) et [*NI-9862*](https://ni.com/docs/en-US/bundle/ni-9862-getting-started) |
| Une résistance en moins : retour au 1 en 251 ns au lieu de 120 ns ; aucune : pas de retour, même après 18 µs | Texas Instruments, [SSZTB40](https://ti.com/lit/pdf/ssztb40), *Why Are Termination Networks in CAN Transceivers So Important?* |
| **La trame** : ordre et taille des champs, bits RTR, IDE et r0 à 0, CRC de 15 bits (polynôme 0x4599) du SOF aux données, délimiteurs à 1, EOF de 7 bits, 3 bits entre deux trames ; bourrage du SOF à la fin du CRC, jamais après | Bosch, *CAN Specification 2.0*, partie B, § 3 et § 6 « Coding » |
| Trame de contrôle, retrouvée bit par bit : 0x123, octets 11 22, CRC 0x04B7, 2 bits de bourrage | dbcutility, [*CAN bit stuffing, CRC, arbitration*](https://dbcutility.com/blog/can-bit-stuffing-crc-arbitration/) |
| **Qui parle ?** : le nœud qui émet un récessif et relit un dominant se tait, l'autre continue sans être abîmé ; le plus petit identifiant gagne ; le perdant réessaie | Texas Instruments, [SLOA101B](https://www.ti.com/lit/an/sloa101b/sloa101b.pdf), § 4.1 |
| Seuils de lecture : plus de 0,9 V, un 0 ; moins de 0,5 V, un 1 | Texas Instruments, fiche du [TCAN1042H](https://www.ti.com/lit/ds/symlink/tcan1042h.pdf), § 7.7 |
| Identifiant unique sur le réseau | CAN in Automation, [*CAN CC*](https://www.can-cia.org/can-knowledge/can-cc) |
| **Le blocage** : longueur maximale d'une trame, identifiant de 11 bits, 55 + 10 bits par octet, soit 135 bits pour 8 octets, 3 bits entre deux trames compris ; une trame commencée ne s'interrompt pas | R. Davis, A. Burns, R. Bril, J. Lukkien, *CAN Schedulability Analysis: Refuted, Revisited and Revised*, université de York, [diapositives](https://www-users.york.ac.uk/~rd17/papers/UpdatedCANPresentation.pdf), diapositive 18 |
| Un vrai arrêt d'urgence passe aussi par un relais ou un automate de sécurité et reste enfoncé | INERIS, [DRA-18-172833-07285B](https://www.ineris.fr/sites/default/files/contribution/Documents/DRA-18-172833-07285B_BAU.pdf), § 3.3 |

SLOA101B compte 7 bits pour l'espace entre trames ; la page garde les 3 bits de Bosch, de Davis et de CAN in Automation, comme l'article.
135 bits est une borne haute : la plupart des trames ont moins de bourrage.

Choisi pour l'animation : les cinq appareils, leurs messages, leurs identifiants et leurs filtres ; la vitesse en mm/s sur deux octets et la charge en % sur un ;
un câble de 40 m, 5 ns par mètre, et un émetteur de 5 V à travers 90 Ω ; le ralenti du message le long du câble ; dans « Qui parle ? », 10 bits au lieu de 11,
1 nF de câble, lecture à 87,5 % du bit, forme du parasite ; dans « La trame », des fronts droits et un ACK toujours à 0.

Simplifié : l'écho est calculé sans la capacité des nœuds ni les pertes du câble, donc le retard affiché (0,3 µs au plus) ne se compare pas directement aux mesures de
Texas Instruments ; pas de trame d'erreur ni de réémission dessinées ; deux nœuds qui envoient 0 ensemble donnent le même écart qu'un seul.

Calculs refaits à part : CRC, bourrage et longueur de 1500 trames tirées au hasard (division de polynômes), signal au bout du bus par la méthode des caractéristiques.

### Modèles 3D et images

| Où | Modèle | Auteur | Licence |
|---|---|---|---|
| Le bus, en 3D | Appareils, câble et résistances dessinés par la page (`bus3d.js`), avec [three.js](https://github.com/mrdoob/three.js) r128 | | three.js : MIT |
| Le bus sans 3D, Le blocage | [Emergency Stop Button](https://sketchfab.com/3d-models/012e4809a41445ca9de17286f677fabb) | Miljan Bojovic | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| Qui parle ? | [Raspberry Pi Pico](https://sketchfab.com/3d-models/79aba8c863a14b4682e34e241f2159d2) ; le reste de la carte et le câble sont modélisés pour la page | abdoubouam | CC BY 4.0 |
| Le bus sans 3D | Caméra RealSense D435, [realsense-ros](https://github.com/IntelRealSense/realsense-ros) | Intel | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) |
| Le bus sans 3D | Moteur et écran : images de la page OS temps réel | | modélisés pour l'atelier |
| Éclairage des images | *small_workshop*, [Poly Haven](https://polyhaven.com/a/small_workshop) | Poly Haven | CC0 1.0 |

## ROS 2 (`ros2.html`)

| Ce que montre la page | Source |
|---|---|
| `depth`, RELIABLE, BEST_EFFORT, tableau de compatibilité, aucun message sans connexion ; profil par défaut : 10 messages, RELIABLE | Documentation ROS 2 Jazzy, [*Quality of Service settings*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Intermediate/About-Quality-of-Service-Settings.rst) ; [`qos_profiles.h`](https://github.com/ros2/rmw/blob/jazzy/rmw/include/rmw/qos_profiles.h) |
| Texte de l'avertissement | [`event_handler.py`](https://github.com/ros2/rclpy/blob/jazzy/rclpy/rclpy/event_handler.py) et [`qos.py`](https://github.com/ros2/rclpy/blob/jazzy/rclpy/rclpy/qos.py) de rclpy, branche jazzy |
| File pleine : le message le plus ancien est jeté | eProsima, Fast DDS, [*HistoryQosPolicy*](https://fast-dds.docs.eprosima.com/en/latest/fastdds/dds_layer/core/policy/standardQosPolicies.html) |
| RELIABLE : une image attend les précédentes ; renvoi limité à ce que garde le publisher | Fast DDS, *ReliabilityQosPolicy*, même page |
| Ajouter ou retirer un abonné ne change rien pour les autres | Documentation ROS 2 Jazzy, [*Topics*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Basic/About-Topics.rst) |
| rqt écoute en BEST_EFFORT | [`image_view.cpp`](https://github.com/ros-visualization/rqt_image_view/blob/jazzy/src/rqt_image_view/image_view.cpp) de rqt_image_view |
| ros2 bag : file par défaut de ROS 2, fiabilité accordée à celle des publishers | [`qos.hpp`](https://github.com/ros2/rosbag2/blob/jazzy/rosbag2_storage/include/rosbag2_storage/qos.hpp) de rosbag2 |
| Ordre des couches : ton code, rclpy ou rclcpp, rcl, rmw, DDS ; rcl commun et en C ; découverte et mise en octets confiées au DDS | Documentation ROS 2 Jazzy, [*Internal ROS 2 interfaces*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Advanced/About-Internal-Interfaces.rst) et [*Client libraries*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Basic/About-Client-Libraries.rst) |
| Appels d'une couche à l'autre : `rcl_publish()`, `rmw_publish()`, `rcl_take()`, `rmw_take_with_info()` | rclpy, [`publisher.cpp`](https://github.com/ros2/rclpy/blob/jazzy/rclpy/src/rclpy/publisher.cpp) et [`subscription.cpp`](https://github.com/ros2/rclpy/blob/jazzy/rclpy/src/rclpy/subscription.cpp) ; rcl, [`subscription.c`](https://github.com/ros2/rcl/blob/jazzy/rcl/src/rcl/subscription.c) ; [ros2_tracing](https://github.com/ros2/ros2_tracing/blob/rolling/doc/design_ros_2.md) pour rclcpp |
| Appels au DDS : `DataWriter::write_w_timestamp()` et `DataReader::take()`, `dds_write_ts()` et `dds_take()` | rmw_fastrtps, [`rmw_publish.cpp`](https://github.com/ros2/rmw_fastrtps/blob/jazzy/rmw_fastrtps_shared_cpp/src/rmw_publish.cpp) et [`rmw_take.cpp`](https://github.com/ros2/rmw_fastrtps/blob/jazzy/rmw_fastrtps_shared_cpp/src/rmw_take.cpp) ; rmw_cyclonedds, [`rmw_node.cpp`](https://github.com/ros2/rmw_cyclonedds/blob/jazzy/rmw_cyclonedds_cpp/src/rmw_node.cpp) |
| La mise en octets se fait pendant l'appel au DDS, avec un code généré pour chaque type de message | Fast DDS 2.14, [`DataWriterImpl.cpp`](https://github.com/eProsima/Fast-DDS/blob/2.14.x/src/cpp/fastdds/publisher/DataWriterImpl.cpp) ; [rmw_fastrtps](https://github.com/ros2/rmw_fastrtps/tree/jazzy) |
| Fast DDS par défaut ; entre deux DDS différents, la communication n'est pas garantie | Documentation ROS 2 Jazzy, [*Different ROS 2 middleware vendors*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Intermediate/About-Different-Middleware-Vendors.rst) |
| ROS_DOMAIN_ID : 0 par défaut, pas de découverte entre deux ID ; port de découverte 7400 + 250 × ID | Documentation ROS 2 Jazzy, [*The ROS_DOMAIN_ID*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Intermediate/About-Domain-ID.rst) |
| Fast DDS : morceaux de 65 500 octets au plus ; même machine, mémoire partagée pour les données, UDP pour la découverte | Fast DDS 2.14, [*maxMessageSize*](https://fast-dds.docs.eprosima.com/en/2.14.x/fastdds/xml_configuration/transports.html), [*Shared Memory Transport*](https://fast-dds.docs.eprosima.com/en/2.14.x/fastdds/transport/shared_memory/shared_memory.html), [*FASTDDS_BUILTIN_TRANSPORTS*](https://github.com/eProsima/Fast-DDS-docs/blob/master/docs/fastdds/env_vars/env_vars.rst) |
| Un morceau perdu en BEST_EFFORT : toute l'image est perdue | Fast DDS 2.14, [`StatelessReader.cpp`](https://github.com/eProsima/Fast-DDS/blob/2.14.x/src/cpp/rtps/reader/StatelessReader.cpp) : une image incomplète n'est jamais donnée |
| Cyclone DDS : morceaux de 1344 octets, plusieurs par paquet ; mémoire partagée désactivée par défaut | Eclipse Cyclone DDS, [*FragmentSize*](https://cyclonedds.io/docs/cyclonedds/latest/config/config_file_reference.html) et [*Data path configuration*](https://cyclonedds.io/docs/cyclonedds/latest/config/data-path-config.html) ; [rmw_cyclonedds](https://github.com/ros2/rmw_cyclonedds/blob/jazzy/shared_memory_support.md) |

Choisi pour l'animation : 100 ms d'analyse (30 ms dans l'étape 1, 20 ms dans l'étape 4), 20 ms de trajet, une image renvoyée arrive deux trajets
plus tard, convoyeur à 1 m/s, vitesse du message d'une couche à l'autre.

Calculé : image de 640 × 480 pixels, 3 octets par pixel, soit 921 600 octets ; 15 morceaux avec Fast DDS, 686 avec Cyclone DDS ; 28 Mo/s à 30 images
par seconde. Un câble à 1 Gbit/s passe 125 Mo/s au plus, sans compter les en-têtes. File pleine de 10 images : 320 ms à la prise, 420 ms à la fin de
l'analyse. Une simulation écrite à part dans les tests, par récurrence sur les dates, donne les mêmes images aux mêmes instants.

Simplifié : les en-têtes ne sont pas comptés, donc un morceau de plus est possible (96 au lieu de 95 en 1920 × 1080 avec Fast DDS) ; en mémoire partagée,
Fast DDS écrit aussi l'image par morceaux ; la page ne dessine que 24 morceaux au plus, 9 au téléphone ; camera_node garde chaque image jusqu'à ce
qu'elle arrive, et une perte est vue tout de suite ; `depth` s'applique sans relancer le nœud.

Modèles 3D et images de cette page :

| Où | Modèle | Auteur | Licence |
|---|---|---|---|
| ROS 2 | [Simple rubber conveyor](https://sketchfab.com/3d-models/0819b51c59c3407cb98f0e2c75029e30) | scailman | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| ROS 2 | [Set of Cardboard Boxes](https://sketchfab.com/3d-models/8986ba512f704ac5b253286a0d1ad8bb) | NotAnotherApocalypticCo. | CC BY 4.0 |
| ROS 2 | Caméra RealSense D435, [realsense-ros](https://github.com/IntelRealSense/realsense-ros) | Intel | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) |
| Éclairage des images | *small_workshop*, [Poly Haven](https://polyhaven.com/a/small_workshop) | Poly Haven | CC0 1.0 |

Modèles modifiés et rendus en image ; teintes ajoutées à la caméra.

## Images, modèles et bibliothèques

Tous les modèles 3D sont modifiés pour ces pages (allégés, repeints, rendus en image). Les scripts qui les fabriquent sont dans `source/images/` et `source/modeles/` ;
les 44 images du vrai moteur (`source/images/moteur-asynchrone/`) sont rendues avec le modèle de `source/modeles/moteur-asynchrone/`.
three.js r128 et React sont sous licence MIT ; les polices sont celles de l'atelier (SIL OFL 1.1). Leroy-Somer, FANUC, Raspberry Pi, Intel et les autres
marques citées appartiennent à leurs propriétaires et servent ici à désigner ce qui est représenté.

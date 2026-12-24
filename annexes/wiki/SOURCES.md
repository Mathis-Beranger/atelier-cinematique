# Sources des animations du glossaire

Une page par article du glossaire de robotique. Chaque page est un seul fichier, à ouvrir en double-clic.
Ce document dit d'où viennent les lois, les valeurs et les comportements montrés, et ce qui a été choisi pour l'animation.

Construire et vérifier :

```
py -3.12 annexes/wiki/source/construire.py      # source/ → les pages
py -3.12 annexes/wiki/source/verifier.py        # tests dans Chromium, aux deux tailles (ordinateur, téléphone), et tests intégrés
py -3.12 annexes/wiki/source/verifier.py --logiciel   # sans carte graphique : les tests de la 3D sont sautés
```

Les tests intégrés d'une page s'affichent en bas quand on l'ouvre avec `?test` au bout de l'adresse.

## Moteur asynchrone (`moteur-asynchrone.html`)

| Ce que montre la page | Source |
|---|---|
| Moteur pris comme modèle : 3 kW, 4 pôles, 1450 tr/min, 19,5 N·m ; couple de démarrage 2,0 fois et couple maximal 2,8 fois le nominal | Leroy-Somer, catalogue technique 4608 (LSES, FLSES, PLSES), tableau « 4 pôles, 1500 min⁻¹, réseau 400 V 50 Hz », ligne FLSES 100 LK, p. 97 du [PDF](https://www.motralec.com/public/fichiers/docs/Leroy_Somer_LSES.pdf) |
| Pas de courant induit ni de couple quand n = ns ; couple C = 2·Cm / (g/gm + gm/g) | E. Laroche, *Modélisation et commande des machines électriques*, § 2.4, éq. 2.42, [PDF](https://www.electronique-mixte.fr/wp-content/uploads/2018/07/Formation-capteurs-et-actionneurs-cours-8.pdf) |
| Cage à barres de cuivre brasées ou en aluminium moulé ; entrefer très petit en vrai, agrandi dans le modèle | TU Darmstadt, *Electrical Machines and Drives*, p. 6/1, [PDF](https://www.ew.tu-darmstadt.de/media/ew/rd/ew_alte_lv/lv_emd/EMD_6.pdf) ; MIT, cours 6.685 *Electric Machines*, notes 8, § 4.1, [page du cours](https://ocw.mit.edu/courses/6-685-electric-machines-fall-2013/) |
| Glissement g = (ns − n)/ns, fréquence des courants du rotor g·f, démarrage en 2 s environ, variateur à U/f constant | P. Brunet, *Introduction à la commande vectorielle des machines asynchrones*, § A et B1.3, [PDF](https://sti.eduscol.education.fr/sites/eduscol.education.fr.sti/files/ressources/pedagogiques/691/691-intro-cde-vectorielle-mas.pdf) |

Choisi pour l'animation : deux termes de la formule du couple, ajustés pour retrouver à la fois le couple de démarrage et le couple
maximal du catalogue ; même glissement nominal pour toutes les valeurs de p ; pas de frottement ; à-coups électriques du démarrage ignorés ;
résistance du stator négligée ; durée du démarrage. Les courants des barres et leurs forces sont déduits de ces lois : leur somme redonne le
couple (test intégré), et une simulation séparée des 28 barres donne les mêmes courants.

## Correcteur PID (`correcteur-pid.html`)

| Ce que montre la page | Source |
|---|---|
| Loi u = Kp·ε + Ki·∫ε dt + Kd·dε/dt ; erreur qui reste avec P seul, oscillations quand le gain monte ; I la supprime ; D amplifie le bruit, filtre du premier ordre ; intégrale qui grimpe quand l'actionneur est au maximum ; formules à pas fixe | K. J. Åström et R. M. Murray, *Feedback Systems*, v2.10c, chapitre 10 « PID Control », p. 293 à 312, [PDF](https://www.cds.caltech.edu/~murray/books/AM05/pdf/am08-pid_04Mar10.pdf) |
| Robot à deux roues : v = (vd + vg)/2, ω = (vd − vg)/L | Université Columbia, cours CS W4733, *Differential Drive Robots*, [PDF](https://www.cs.columbia.edu/~allen/F19/NOTES/icckinematics.pdf) |
| Position de la ligne : moyenne pondérée des capteurs, dernier côté vu quand la ligne est perdue ; vitesse d'un petit robot, 1 m/s | Pololu, [bibliothèque QTR](https://pololu.github.io/qtr-sensors-arduino/class_q_t_r_sensors.html) et [guide du 3pi](https://www.pololu.com/docs/0J21/all) |

Choisi pour l'animation : inertie et frottement du bras, pour retrouver les courbes de l'article (51,4° avec P seul, 78° puis 60° avec P et I) ;
bruit du capteur ; réponse des moteurs (0,10 s) et retard de lecture (0,03 s) du petit robot. Déduits et vérifiés par la simulation : écart en
virage avec P seul, V·L / (2·R·Kp) ; gain limite à 400 mm/s, Kp = 7,6 (retrouvé par deux calculs séparés). Le programme affiché est celui qui
pilote le robot : un test le compile depuis l'écran et compare ses réponses.

## OS temps réel (`os-temps-reel.html`)

| Ce que montre la page | Source |
|---|---|
| Une tâche mise de côté finit sa tranche plus tard (SCHED_RR sous Linux) ; FreeRTOS passe à la suivante de même priorité | sched(7) ci-dessous ; [`tasks.c`](https://github.com/FreeRTOS/FreeRTOS-Kernel/blob/main/tasks.c) de FreeRTOS |
| Durée d'un changement de tâche : 223 cycles pour FreeRTOS sur STM32F429 | UL Solutions, [*FreeRTOS vs. Zephyr*](https://www.ul.com/sis/blog/measuring-real-time-operating-system-performance-part-ii-comparing-freertos-vs-zephyr) |
| Un vrai arrêt d'urgence passe par un relais, un module ou un automate de sécurité, et reste enclenché | INERIS, [DRA-18-172833-07285B](https://www.ineris.fr/sites/default/files/contribution/Documents/DRA-18-172833-07285B_BAU.pdf), § 3.3 |
| Partage du temps par tranches d'environ 20 ms | Microsoft, [*Multitasking*](https://learn.microsoft.com/en-us/windows/win32/procthread/multitasking) |
| Une tâche temps réel passe toujours avant une tâche ordinaire ; politiques et priorités de 1 à 99 | Linux man-pages, [sched(7)](https://man7.org/linux/man-pages/man7/sched.7.html) |
| L'ordonnanceur choisit toujours la tâche prête la plus prioritaire | *Mastering the FreeRTOS Real Time Kernel*, [chapitre 4](https://github.com/FreeRTOS/FreeRTOS-Kernel-Book/blob/main/ch04.md), § 4.5 |
| Inversion de priorité ; un mutex a l'héritage de priorité, un sémaphore binaire non ; l'héritage borne l'attente sans la supprimer | même livre, [chapitre 8](https://github.com/FreeRTOS/FreeRTOS-Kernel-Book/blob/main/ch08.md), § 8.3.2 et 8.3.3 ; Zephyr, [*Mutexes*](https://docs.zephyrproject.org/latest/kernel/services/synchronization/mutexes.html) |

## Systèmes de communication (`systemes-communication.html`)

| Ce que montre la page | Source |
|---|---|
| Niveaux : récessif ≈ 2,5 V sur les deux fils, dominant ≈ 3,5 V et ≈ 1,5 V ; 120 Ω à chaque bout ; perturbation commune aux deux fils | Texas Instruments, [SLOA101B](https://www.ti.com/lit/an/sloa101b/sloa101b.pdf), *Introduction to the Controller Area Network (CAN)*, § 5 |
| Arbitrage : le nœud qui émet un récessif et relit un dominant se tait, l'autre continue sans être abîmé ; le plus petit identifiant gagne ; le perdant réessaie | même document, § 4.1 |
| Longueur maximale d'une trame, identifiant de 11 bits : 55 + 10 bits par octet, soit 135 bits pour 8 octets, 3 bits d'espace entre trames compris ; une trame commencée ne s'interrompt pas | R. Davis, A. Burns, R. Bril, J. Lukkien, *CAN Schedulability Analysis: Refuted, Revisited and Revised*, université de York, [diapositives](https://www-users.york.ac.uk/~rd17/papers/UpdatedCANPresentation.pdf), diapositive 18 |
| Seuils de lecture : plus de 0,9 V, un 0 ; moins de 0,5 V, un 1 | Texas Instruments, fiche du [TCAN1042H](https://www.ti.com/lit/ds/symlink/tcan1042h.pdf), § 7.7 |
| Identifiant unique sur le réseau, bourrage après 5 bits identiques, 3 bits entre deux trames | CAN in Automation, [*CAN CC*](https://www.can-cia.org/can-knowledge/can-cc) |

Le document de Texas Instruments compte 7 bits pour l'espace entre trames ; la page garde les 3 bits de Davis et de CAN in Automation, comme l'article.
135 bits est une borne haute. Choisis pour l'animation : résistances et capacité du bus, instant de lecture, parasite.

## ROS 2 (`ros2.html`)

| Ce que montre la page | Source |
|---|---|
| `depth`, RELIABLE, BEST_EFFORT, tableau de compatibilité, aucun message sans connexion ; profil par défaut : 10 messages, RELIABLE | Documentation ROS 2 Jazzy, [*Quality of Service settings*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Intermediate/About-Quality-of-Service-Settings.rst) ; [`qos_profiles.h`](https://github.com/ros2/rmw/blob/jazzy/rmw/include/rmw/qos_profiles.h) |
| Texte de l'avertissement | [`event_handler.py`](https://github.com/ros2/rclpy/blob/jazzy/rclpy/rclpy/event_handler.py) de rclpy, branche jazzy |
| File pleine : le message le plus ancien est jeté | eProsima, Fast DDS, [*HistoryQosPolicy*](https://fast-dds.docs.eprosima.com/en/latest/fastdds/dds_layer/core/policy/standardQosPolicies.html) |
| Ajouter ou retirer un abonné ne change rien pour les autres | Documentation ROS 2 Jazzy, [*Topics*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Basic/About-Topics.rst) |
| RELIABLE : une image attend les précédentes ; renvoi limité à ce que garde le publisher | Fast DDS, *ReliabilityQosPolicy*, même page |
| rqt écoute en BEST_EFFORT | [`image_view.cpp`](https://github.com/ros-visualization/rqt_image_view/blob/jazzy/src/rqt_image_view/image_view.cpp) de rqt_image_view |

Choisi pour l'animation : 100 ms d'analyse, 20 ms de trajet, renvoi 40 ms après la perte, convoyeur à 1 m/s.

## Modèles 3D et images

Tous sont modifiés pour ces pages (allégés, repeints, rendus en image). Les scripts qui les fabriquent sont dans `source/images/` et `source/modeles/`.

| Où | Modèle | Auteur | Licence |
|---|---|---|---|
| Moteur | [Electric Motor (high poly)](https://sketchfab.com/3d-models/048b9dc3095e44c0883b6b7944ad4916) | Scarecrow_original | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.fr) |
| Moteur | [AC Induction Motor - Rotor](https://sketchfab.com/3d-models/2a46881bb0384c6397b307b4158b7a37) | ciobanumihaiioan | CC BY 4.0 |
| Bus CAN, OS temps réel | [Emergency Stop Button](https://sketchfab.com/3d-models/012e4809a41445ca9de17286f677fabb) | Miljan Bojovic | CC BY 4.0 |
| Bus CAN | [Raspberry Pi Pico](https://sketchfab.com/3d-models/79aba8c863a14b4682e34e241f2159d2) | abdoubouam | CC BY 4.0 |
| ROS 2 | [Simple rubber conveyor](https://sketchfab.com/3d-models/0819b51c59c3407cb98f0e2c75029e30) | scailman | CC BY 4.0 |
| ROS 2 | [Set of Cardboard Boxes](https://sketchfab.com/3d-models/8986ba512f704ac5b253286a0d1ad8bb) | NotAnotherApocalypticCo. | CC BY 4.0 |
| ROS 2 | Caméra RealSense D435, [realsense-ros](https://github.com/IntelRealSense/realsense-ros) | Intel | Apache 2.0 |
| PID | FANUC LR Mate 200iD, [ROS-Industrial](https://github.com/ros-industrial/fanuc) | ROS-Industrial | Apache 2.0 |
| PID | Sol en béton, [ambientCG](https://ambientcg.com) (Concrete034) | ambientCG | CC0 1.0 |
| Éclairage des images | *small_workshop*, [Poly Haven](https://polyhaven.com/a/small_workshop) | Poly Haven | CC0 1.0 |

Le stator bobiné, les roulements, le banc et le petit robot du PID, la carte et le câble du bus CAN, l'écran et la puce sont modélisés pour ces pages.
Le moteur embarque three.js r128 (MIT) ; les polices sont celles de l'atelier (SIL OFL 1.1). Leroy-Somer, FANUC, Raspberry Pi, Intel et les autres
marques citées appartiennent à leurs propriétaires et servent ici à désigner ce qui est représenté.

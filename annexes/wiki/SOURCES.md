# Sources des animations du glossaire

Une page par article du glossaire de robotique. Chaque page est un seul fichier, à ouvrir en double-clic.
Ce document dit d'où viennent les lois, les valeurs et les comportements montrés, et ce qui a été choisi pour l'animation.

Construire et vérifier :

```
py -3.12 annexes/wiki/source/construire.py      # source/ → les pages
py -3.12 annexes/wiki/source/verifier.py        # tests dans Chromium, aux deux tailles (ordinateur, téléphone), et tests intégrés
```

Les tests intégrés d'une page s'affichent en bas quand on l'ouvre avec `?test` au bout de l'adresse.

## Moteur asynchrone (`moteur-asynchrone.html`)

| Ce que montre la page | Source |
|---|---|
| Moteur pris comme modèle : 3 kW, 4 pôles, 1450 tr/min, 19,5 N·m ; couple de démarrage 2,0 fois et couple maximal 2,8 fois le nominal | Leroy-Somer, catalogue technique 4608 (LSES, FLSES, PLSES), tableau « 4 pôles, 1500 min⁻¹, réseau 400 V 50 Hz », ligne FLSES 100 LK, p. 97 du [PDF](https://www.motralec.com/public/fichiers/docs/Leroy_Somer_LSES.pdf) |
| Pas de courant induit ni de couple quand n = ns ; couple C = 2·Cm / (g/gm + gm/g) | E. Laroche, *Modélisation et commande des machines électriques*, § 2.4, éq. 2.42, [PDF](https://www.electronique-mixte.fr/wp-content/uploads/2018/07/Formation-capteurs-et-actionneurs-cours-8.pdf) |
| Glissement g = (ns − n)/ns, fréquence des courants du rotor g·f, démarrage en 2 s environ, variateur à U/f constant | P. Brunet, *Introduction à la commande vectorielle des machines asynchrones*, § A et B1.3, [PDF](https://sti.eduscol.education.fr/sites/eduscol.education.fr.sti/files/ressources/pedagogiques/691/691-intro-cde-vectorielle-mas.pdf) |

Choisi pour l'animation : deux termes de la formule du couple, ajustés pour retrouver à la fois le couple de démarrage et le couple
maximal du catalogue ; même glissement nominal pour toutes les valeurs de p ; pas de frottement ; à-coups électriques du démarrage ignorés.

## Correcteur PID (`correcteur-pid.html`)

| Ce que montre la page | Source |
|---|---|
| Loi u = Kp·ε + Ki·∫ε dt + Kd·dε/dt ; erreur qui reste avec P seul, oscillations quand le gain monte ; I la supprime ; D amplifie le bruit, filtre du premier ordre ; intégrale qui grimpe quand l'actionneur est au maximum ; formules à pas fixe | K. J. Åström et R. M. Murray, *Feedback Systems*, v2.10c, chapitre 10 « PID Control », p. 293 à 312, [PDF](https://www.cds.caltech.edu/~murray/books/AM05/pdf/am08-pid_04Mar10.pdf) |

## OS temps réel (`os-temps-reel.html`)

| Ce que montre la page | Source |
|---|---|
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

Le document de Texas Instruments compte 7 bits pour l'espace entre trames ; la page garde les 3 bits de Davis, comme l'article.

## ROS 2 (`ros2.html`)

| Ce que montre la page | Source |
|---|---|
| `depth`, RELIABLE, BEST_EFFORT, tableau de compatibilité, aucun message sans connexion ; profil par défaut : 10 messages, RELIABLE | Documentation ROS 2 Jazzy, [*Quality of Service settings*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Intermediate/About-Quality-of-Service-Settings.rst) ; [`qos_profiles.h`](https://github.com/ros2/rmw/blob/jazzy/rmw/include/rmw/qos_profiles.h) |
| Texte de l'avertissement | [`event_handler.py`](https://github.com/ros2/rclpy/blob/jazzy/rclpy/rclpy/event_handler.py) de rclpy, branche jazzy |
| File pleine : le message le plus ancien est jeté | eProsima, Fast DDS, [*HistoryQosPolicy*](https://fast-dds.docs.eprosima.com/en/latest/fastdds/dds_layer/core/policy/standardQosPolicies.html) |
| Ajouter ou retirer un abonné ne change rien pour les autres | Documentation ROS 2 Jazzy, [*Topics*](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Concepts/Basic/About-Topics.rst) |

"""Micromoteur de l'axe 3 du Plan 3R : FAULHABER 2232 S 024 BX4 avec codeur IE3-1024 (fiche micromoteur_faulhaber_2232_bx4.json).

    py -3.12 outils/modeles/specs/generateurs/micromoteur_faulhaber_2232_bx4.py

Choix (docs/NOMENCLATURES.md § 5.3) : le réducteur de l'axe 3 est un CSF-5-30-2XH-F (fiche reducteur_harmonique_csf5_30_2xh_f.json),
dont le générateur d'onde reçoit un arbre de φ3 (alésage φT H7, catalogue « CSF mini », tableau 184-1). Le 2232 BX4 a un arbre de
φ3, un corps de φ22 (la bride carrée du CSF-5 fait 22), un couple nominal de 14,6 mN·m : × 30 × 55 % de rendement (graphe 178-1)
= 0,24 N·m, le couple nominal du CSF-5 (0,25 N·m). Le 2250 BX4, plus long, donnerait 0,43 N·m : au-delà du réducteur.
FAULHABER publie le plan coté du moteur, celui du codeur monté et une vue éclatée nommant les 17 pièces (manuel technique).
Pas de frein : la fiche du moteur ne propose ni frein ni combinaison avec frein (« Product combination » : réducteurs, codeurs,
électronique) ; l'axe 3 du Plan 3R est vertical (sans charge de pesanteur à tenir).

Repère de l'organe « servo » de l'atelier : face d'appui de la bride (face avant, 6 × M2) en z = 0, arbre vers −z, corps et codeur
vers +z ; sortie des nappes du côté +y (le côté des connecteurs des servomoteurs FANUC). Mêmes groupes que les servomoteurs
(servo, servo_rotor) et mêmes noms de pièces partout où la pièce existe (meca.js, fiches.js : INSP_SUBS.servo).
"""
import copy
import json
import os

from servo_fanuc_bis import ent, flasques

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
CONSULTE = '2026-12-09'
NOM = 'micromoteur_faulhaber_2232_bx4'

F1, F2, F3, F4, N1, HM = 'F1', 'F2', 'F3', 'F4', 'N1', 'HM'
SOURCES = [
    {'id': F1, 'titre': 'Brushless DC-Servomotors, 4 Pole Technology, Series 2232 … BX4, fiche technique (édition 2026 Jul. 28) : p. 1 '
                        '(caractéristiques, colonne 024 BX4), p. 2 (« Dimensional drawing 2232 S … BX4 », câble, « Product combination »)',
     'editeur': 'Dr. Fritz Faulhaber GmbH & Co. KG', 'nature': 'fabricant',
     'url': 'https://www.faulhaber.com/fileadmin/Import/Media/EN_2232_BX4_DFF.pdf', 'consulte': CONSULTE},
    {'id': F2, 'titre': 'Brushless DC-Servomotors, 4 Pole Technology, Series 2250 … BX4, fiche technique (édition 2026 Jul. 28) : p. 1 '
                        '(inertie du rotor, couple nominal), p. 2 (longueur du corps)',
     'editeur': 'Dr. Fritz Faulhaber GmbH & Co. KG', 'nature': 'fabricant',
     'url': 'https://www.faulhaber.com/fileadmin/Import/Media/EN_2250_BX4_DFF.pdf', 'consulte': CONSULTE},
    {'id': F3, 'titre': 'Encoders, Series IE3-1024, fiche technique (édition 2026 Oct. 01) : p. 1 (caractéristiques, tableau des L1), '
                        'p. 2 (câble standard), p. 4 (« Dimensional drawing E », combinaison avec le 2232 … BX4, dessin vectoriel '
                        'à l\'échelle 1 : L1 = 49,6 mm = 140,6 pt)',
     'editeur': 'Dr. Fritz Faulhaber GmbH & Co. KG', 'nature': 'fabricant',
     'url': 'https://www.faulhaber.com/fileadmin/Import/Media/EN_IE3-1024_DFF.pdf', 'consulte': CONSULTE},
    {'id': F4, 'titre': 'Brushless DC Servomotors Series 2232…BX4(S), 2250…BX4(S), Technical Manual, 7e édition (15.04.2015), '
                        'document 7000.05016 : § 2.1.1, p. 9 (description, nomenclature), § 2.1.2, p. 10 (moteur avec codeur IE3 : '
                        'vue éclatée, repères 1 à 17)',
     'editeur': 'Dr. Fritz Faulhaber GmbH & Co. KG', 'nature': 'fabricant',
     'url': 'https://www.faulhaber.com/fileadmin/Import/Media/EN_7000_05016.pdf', 'consulte': CONSULTE},
    {'id': N1, 'titre': 'Extra Small Ball Bearings and Miniature Ball Bearings, CAT. No. E126h, « Single-row deep groove ball bearings, '
                        'Metric series 600, MR », p. 32-33 (p. 18 du PDF), lignes d = 3',
     'editeur': 'NSK', 'nature': 'fabricant', 'url': 'https://www.nsk.com/common/data/ctrgPdf/bearings/e126h.pdf', 'consulte': CONSULTE},
    {'id': HM, 'titre': 'Gear Unit CSF mini : p. 170 (tableau 170-2), p. 178 (graphe 178-1, rendement au couple nominal, taille 5, '
                        'rapport 30), p. 184 (fig. 184-1, tableau 184-1, 2XH-F)',
     'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant',
     'url': 'https://www.harmonicdrive.net/_hd/content/documents/CSF-Mini_GearUnits.pdf', 'consulte': CONSULTE},
]


def s(v, u, ou, src=F1):
    """Cote relevée : valeur (ou expression) + source + emplacement."""
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, pourquoi):
    """Cote déduite : valeur (ou expression) + justification."""
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': pourquoi}


P1 = 'p. 1, colonne « 024 BX4 » : '
P2 = 'p. 2, « Dimensional drawing 2232 S … BX4 » : '
PE = 'p. 4, « Dimensional drawing E » (combinaison avec le 2232 … BX4), mesuré sur le dessin vectoriel (140,6 pt pour L1 = 49,6) : '


def cotes():
    return {
        # ----- moteur : fiche technique F1 -----
        'U_N': s(24, '-', P1 + 'Nominal voltage 24 V'),
        'R_ph': s(12.5, '-', P1 + 'Terminal resistance, phase-phase 12,5 Ω'),
        'n0': s(7100, 'tr/min', P1 + 'No-load speed 7 100 min⁻¹'),
        'MH': s(0.0617, 'N·m', P1 + 'Stall torque 61,7 mNm'),
        'kn': s(295, '-', P1 + 'Speed constant 295 min⁻¹/V'),
        'kE': s(3.393, '-', P1 + 'Back-EMF constant 3,393 mV/min⁻¹'),
        'kM': s(32.4, '-', P1 + 'Torque constant 32,4 mNm/A'),
        'tau_m': s(6.1, '-', P1 + 'Mechanical time constant 6,1 ms'),
        'J': s(5.1e-7, 'kg·m²', P1 + 'Rotor inertia 5,1 gcm²'),
        'M_N': s(0.0146, 'N·m', P1 + 'Rated torque 14,6 mNm'),
        'n_N': s(4840, 'tr/min', P1 + 'Rated speed 4 840 min⁻¹'),
        'I_N': s(0.54, '-', P1 + 'Rated current (thermal limit) 0,54 A'),
        'masse': s(0.065, 'kg', 'p. 1 : Mass 65 g'),
        'n_pp': s(2, '-', 'p. 1 : Number of pole pairs 2'),
        'D_c': s(22, 'mm', P2 + '« ø22 ±0,1 »'),
        'R_c': d('D_c / 2', 'mm', 'rayon du carter'),
        'L_m': s(33.8, 'mm', P2 + '« 33,8 ±0,3 » (corps du moteur seul)'),
        'd_p': s(10, 'mm', P2 + '« ø10 0/−0,05 » (centrage, référence A)'),
        'h_p': s(1, 'mm', P2 + '« 1 0/−0,05 » (saillie du centrage)'),
        'd_a': s(3, 'mm', P2 + '« ø3 −0,006/−0,010 » (arbre)'),
        'L_a': s(12.2, 'mm', P2 + '« 12,2 ±0,3 » (arbre, depuis la face d\'appui)'),
        'L_a2': s(3, 'mm', P2 + '« 3 ±0,5 » (second bout d\'arbre, au-delà de la face arrière)'),
        'n_t': s(6, '-', P2 + '« M2 3 deep, 6x »'),
        'M_t': s(2, 'mm', P2 + '« M2 »'),
        'p_t': s(3, 'mm', P2 + '« 3 deep »'),
        'P_t': s(17, 'mm', P2 + '« ø17 » (cercle des taraudages)'),
        'a_t': s(60, 'deg', P2 + '« 6x 60° », un taraudage dans l\'axe du câble (« Orientation with respect to motor cable ±5° »)'),
        'd_lv': s('d_p * 19.34 / 27.85', 'mm', P2 + 'vue de face, cercle intérieur du centrage (19,34 pt contre 27,85 pt pour φ10) : '
                                                  'lèvre qui retient le roulement avant'),
        'w_pas': s(1.27, 'mm', P2 + '« Standard cable … pitch 1,27 mm »'),
        'n_c1': s(8, '-', P2 + '« 8 conductors, AWG 26 » (nappe du moteur : 3 phases, 2 alimentations, 3 capteurs de Hall)'),
        'L_rub1': s(175, 'mm', P2 + '« 175 ±10 » (nappe du moteur seul)'),
        # ----- 2250 BX4 : recoupement de l'inertie -----
        'J_g': s(1.0e-6, 'kg·m²', 'p. 1 : Rotor inertia 10 gcm²', F2),
        'L_g': s(51.8, 'mm', 'p. 2, « Dimensional drawing 2250 S … BX4 » : « 51,8 »', F2),
        'M_Ng': s(0.0262, 'N·m', 'p. 1, colonne « 024 BX4 » : Rated torque 26,2 mNm', F2),
        # ----- codeur IE3-1024 : F3 -----
        'L1': s(49.6, 'mm', 'p. 1, tableau « Dimensional drawing E », ligne 2232 … BX4 : L1 49,6 (de l\'arrière du codeur à la face d\'appui)',
                F3),
        'm_enc': s(0.0135, 'kg', 'p. 1 : Mass, typ. 13,5 g', F3),
        'J_enc': s(8e-9, 'kg·m²', 'p. 1 : Inertia of sensor magnet 0,08 gcm²', F3),
        'n_traits': s(1024, '-', 'p. 1 : Lines per revolution 1 024', F3),
        'n_c2': s(6, '-', 'p. 2 : « Standard cable PVC-ribbon cable, 6-AWG 28, 1,27 mm »', F3),
        'L_rub2': s(162, 'mm', 'p. 4, dessin E : « 162 ±10 » (nappes en sortie du codeur)', F3),
        'd_cv': s(20.9, 'mm', PE + 'face arrière du couvercle, 59,1 pt', F3),
        'e_rim': s(0.9, 'mm', PE + 'bord de la bride avant, de 280,55 à 283,11 pt', F3),
        'z_ct': s(30.5, 'mm', PE + 'fin du carter (ligne à 196,65 pt)', F3),
        'z_cod': s(32.0, 'mm', PE + 'bord avant du boîtier du codeur (192,4 pt)', F3),
        'z_cov': s(49.3, 'mm', PE + 'fin du boîtier du codeur (143,36 pt) ; le couvercle dépasse jusqu\'à L1', F3),
        'y_r2': s(6.34, 'mm', PE + 'nappes en sortie arrière, côté câble : la première à 17,98 pt de l\'axe', F3),
        't_r2': s(0.75, 'mm', PE + 'épaisseur de la première nappe (2,13 pt : AWG 28)', F3),
        't_r1': s(1.0, 'mm', PE + 'épaisseur de la seconde nappe (2,83 pt : AWG 26)', F3),
        # ----- manuel F4 -----
        'n_ph': s(3, '-', '§ 2.1.1, p. 9 : « three-phase winding (stator) »', F4),
        'n_h': s(3, '-', '§ 2.1.1, p. 9 : « The rotor position is registered by 3 digital … Hall sensors »', F4),
        # ----- roulements : NSK E126h -----
        'd_ra': s(3, 'mm', 'p. 33, 693 ZZ : d', N1), 'D_ra': s(8, 'mm', 'p. 33, 693 ZZ : D', N1),
        'B_ra': s(4, 'mm', 'p. 33, 693 ZZ : B1 (flasqués)', N1), 'm_ra': s(0.83, 'g', 'p. 33, 693 ZZ : masse (Shielded) 0,83 g', N1),
        'd_rr': s(3, 'mm', 'p. 33, 683 AZZ : d', N1), 'D_rr': s(7, 'mm', 'p. 33, 683 AZZ : D', N1),
        'B_rr': s(3, 'mm', 'p. 33, 683 AZZ : B1 (flasqués)', N1),
        'ch_ra': s(0.15, 'mm', 'p. 33, 693 ZZ : r min 0,15', N1), 'ch_rr': s(0.1, 'mm', 'p. 33, 683 AZZ : r min 0,1', N1),
        # ----- CSF-5-30-2XH-F : catalogue « CSF mini » -----
        'N_csf': s(30, '-', 'p. 170, tableau 170-2 : taille 5, rapport 30 (CSF-5-30-2XH-F de l\'axe 3 du Plan 3R)', HM),
        'T_r5': s(0.25, 'N·m', 'p. 170, tableau 170-2, taille 5, rapport 30 : Rated Torque at input speed 2000 rpm', HM),
        'T_mp5': s(0.9, 'N·m', 'p. 170, tableau 170-2, taille 5, rapport 30 : Limit for Momentary Peak Torque', HM),
        'N_max5': s(10000, 'tr/min', 'p. 170, tableau 170-2, taille 5, rapport 30 : Maximum Input Speed', HM),
        'eta5': s(0.55, '-', 'p. 178, graphe 178-1 (taille 5, rapport 30) : rendement au couple nominal, courbe 2 000 tr/min, lue à 20 °C '
                             '(55 %)', HM),
        'uT': s(3, 'mm', 'p. 184, tableau 184-1, colonne 5 : φT H7, alésage du générateur d\'onde (arbre moteur)', HM),
        'uD': s(4.8, 'mm', 'p. 184, tableau 184-1, colonne 5 : D*, saillie du générateur d\'onde au-delà de la bride carrée', HM),
        'uJ': s(2, 'mm', 'p. 184, tableau 184-1, colonne 5 : J, position des vis de pression du générateur d\'onde', HM),
        'uML': s(2, 'mm', 'p. 184, tableau 184-1, colonne 5 : L, vis de pression M2', HM),
        # ----- déduites : enveloppe et carter -----
        'eps_o': d(0.2, 'mm', 'dépassement des outils de perçage au-delà des faces (booléens sûrs)'),
        'e_sh': d(0.2, 'mm', 'petits épaulements et jeux radiaux (pièces de quelques millimètres)'),
        'j_ax': d(0.3, 'mm', 'jeu axial entre pièces fixes et tournantes'),
        'j_r': d(0.1, 'mm', 'jeu autour des nappes dans leurs passages'),
        'e_c': d(0.3, 'mm', 'paroi du carter en acier inoxydable (matière : F1 p. 1 ; épaisseur non publiée) : tube mince, la culasse '
                            'prend le reste du rayon'),
        'r_ci': d('R_c - e_c', 'mm', 'alésage du carter'),
        'e_bf': d('B_ra + e_sh', 'mm', 'épaisseur de la bride avant dans le carter : le roulement avant y tient en entier, derrière la '
                                       'lèvre du centrage (la bride est d\'une pièce, F4 repère 17)'),
        'L_fli': d(4, 'mm', 'longueur du flasque arrière (F4 repère 8) engagée dans le carter : porte le roulement arrière (B 3), son '
                            'ressort et un fond'),
        'z_fl0': d('z_ct - L_fli', 'mm', 'face avant du flasque arrière'),
        'r_sh': d(2.6, 'mm', 'alésage du fond du flasque arrière : au-dessus de l\'épaulement de la bague intérieure du 683, sous celui '
                             'de la bague extérieure (le ressort ne pousse que la bague extérieure)'),
        'r_ws': d(0.2, 'mm', 'rayon du fil du ressort de précharge (F1 p. 1 : « ball bearings, preloaded » ; F4 repère 10 : rondelle '
                             'ondulée) ; modélisé en anneau'),
        'R_ws': d('(D_rr / 2 + (d_rr + D_rr) / 4 + k_ep * Dw_rr) / 2 + r_ws / 2', 'mm',
                  'rayon moyen du ressort : sur la face de la bague extérieure du roulement arrière'),
        'z_rr0': d('z_fl0', 'mm', 'roulement arrière à fleur de la face avant du flasque (logement ouvert vers l\'avant)'),
        'z_rs': d('z_rr0 + B_rr + 2 * r_ws', 'mm', 'fond du logement du roulement arrière, derrière le ressort'),
        # ----- déduites : rotor -----
        'rho_aim': d(7.5, 'g/cm³', 'aimant NdFeB (F1 p. 1 : Magnet material NdFeB) fritté'),
        'dJa': d('pi / 2 * rho_inox * (d_a / 2 / 1000) ** 2 * (d_a / 2 / 1000) ** 2', 'kg·m²/mm', 'inertie de l\'arbre φ3 par mm'),
        'dJdL': s('(J_g - J) / (L_g - L_m)', 'kg·m²/mm',
                  'inertie ajoutée par mm de corps entre le 2232 et le 2250 (F1, F2 p. 1-2) : seuls l\'aimant, l\'arbre, le bobinage et '
                  'la culasse s\'allongent'),
        'r_rot': d('1000 * sqrt(sqrt(2 * (dJdL - dJa) / (pi * rho_aim) + (d_a / 2 / 1000) ** 4))', 'mm',
                   'rayon de l\'aimant tiré de l\'inertie par mm (anneau NdFeB sur l\'arbre : J/L = ½ π ρ (r⁴ − r_a⁴)) : 6,94'),
        'r_eq': d('r_rot - e_sh', 'mm', 'bague d\'extrémité du rotor (F4 repère 14 : disque à encoches à l\'avant de l\'aimant, de son '
                                        'diamètre)'),
        't_eq': d(0.8, 'mm', 'épaisseur de la bague d\'extrémité'),
        'n_eq': d(4, '-', 'quatre encoches sur la bague d\'extrémité du rotor (vue éclatée F4, repère 14)'),
        'w_eq': d(1, 'mm', 'largeur des quatre encoches de la bague (vue éclatée F4, repère 14)'),
        'p_eq': d(0.6, 'mm', 'profondeur des encoches'),
        'rho_laiton': d(8.5, 'g/cm³', 'laiton (bague d\'extrémité et porte-aimant : pièces amagnétiques ; le laiton redonne l\'inertie '
                                      'publiée du codeur, cohérence)'),
        'J_eq': d('pi / 2 * rho_laiton * ((r_eq / 1000) ** 4 - (d_a / 2 / 1000) ** 4) * t_eq', 'kg·m²', 'inertie de la bague d\'extrémité'),
        'L_arb': d('L_a + z_ae', 'mm', 'longueur de l\'arbre'),
        'L_fer': d('(J - J_eq - dJa * L_arb) / (dJdL - dJa)', 'mm',
                   'longueur de l\'aimant : l\'inertie du 2232 (F1) moins celles de l\'arbre et de la bague, portée par l\'anneau de '
                   'rayon r_rot (≈ 18 mm)'),
        'a_pole': d('360 / (2 * n_pp)', 'deg', 'pas des pôles : 4 pôles (2 paires, F1 p. 1)'),
        # ----- déduites : stator sans encoches -----
        'g_e': d(0.25, 'mm', 'entrefer mécanique entre l\'aimant et le bobinage autoportant (non publié ; le jeu radial de l\'arbre, '
                             '0,015, F1 p. 1, est bien plus faible)'),
        'e_bob': d(1.0, 'mm', 'épaisseur du bobinage autoportant (F4 p. 9 : « self-supporting coil technology » ; repère 11 : bobine '
                              'cylindrique sans dents, distincte de la culasse, repère 13)'),
        'r_bi': d('r_rot + g_e', 'mm', 'alésage du bobinage'),
        'r_be': d('r_bi + e_bob', 'mm', 'rayon extérieur du bobinage, collé dans la culasse'),
        'z_b0': d('e_bf + j_ax', 'mm', 'avant du bobinage, derrière la bride'),
        'e_hc': d(0.8, 'mm', 'épaisseur de la couronne des capteurs de Hall au dos du bobinage (F4 repère 11 : « winding with Hall '
                             'sensors », collerette arrière d\'où partent les fils)'),
        'z_hc1': d('z_fl0 - j_ax', 'mm', 'dos de la couronne des capteurs, devant le flasque arrière'),
        'z_b1': d('z_hc1 - e_hc', 'mm', 'arrière du bobinage'),
        'z_fer0': d('(z_b0 + z_b1 - L_fer) / 2', 'mm', 'aimant et culasse centrés dans le bobinage'),
        'z_fer1': d('z_fer0 + L_fer', 'mm', 'fin de l\'aimant et de la culasse'),
        'r_hc0': d('D_rr / 2', 'mm', 'alésage de la couronne des capteurs (autour de l\'arbre)'),
        't_h': d(1.05, 'mm', 'capteur de Hall : épaisseur, soudure comprise (boîtier SOT-23, JEDEC TO-236)'),
        'r_h': d('r_rot - 1.24', 'mm', 'cercle des capteurs : pattes comprises, ils tiennent dans le bobinage, face à la couronne de l\'aimant (champ de fuite de son extrémité)'),
        'a_h': d('360 / (n_pp * n_ph)', 'deg', 'pas des capteurs : 120° électriques, soit 60° mécaniques avec 2 paires de pôles'),
        # ----- déduites : codeur magnétique (F3 p. 1, F4 p. 10 : aimant sur l'arbre et capteur angulaire) -----
        'z_ae': d('z_cod + L_a2', 'mm', 'bout arrière de l\'arbre : le second bout du moteur seul (F1 : 3 au-delà de la face arrière), '
                                       'compté depuis le flasque, face arrière du moteur sous le codeur'),
        'r_mh': d(3.5, 'mm', 'rayon du porte-aimant (F4 repère 7 : manchon de diamètre voisin du roulement arrière φ7 sur la vue '
                             'éclatée)'),
        'e_mf': d(0.5, 'mm', 'fond du porte-aimant entre le bout de l\'arbre et l\'aimant'),
        'r_sm': d(2.5, 'mm', 'rayon de l\'aimant du codeur (F4 repère 6 : disque, ≈ 0,7 fois le porte-aimant sur la vue éclatée)'),
        't_sm': d(1.5, 'mm', 'épaisseur de l\'aimant du codeur'),
        'z_mh0': d('z_cod + j_ax', 'mm', 'avant du porte-aimant, derrière le flasque'),
        'z_mh1': d('z_ae + e_mf + t_sm', 'mm', 'arrière du porte-aimant et de l\'aimant'),
        'g_cd': d(1.0, 'mm', 'distance entre l\'aimant et le capteur angulaire'),
        't_ic': d(1.06, 'mm', 'épaisseur du capteur angulaire, soudure comprise (boîtier TSSOP16, JEDEC MO-153)'),
        'z_ic0': d('z_mh1 + g_cd', 'mm', 'face avant du capteur'),
        'z_pcb': d('z_ic0 + t_ic', 'mm', 'face avant de la carte du codeur (F4 repère 5 ; le capteur est soudé dessous, face à l\'aimant)'),
        'e_pcb': d(1.0, 'mm', 'épaisseur de la carte'),
        'e_ce': d(0.3, 'mm', 'paroi du boîtier du codeur (F4 repère 2 : tube embouti, pattes repliées, encoches en trou de serrure : '
                             'tôle mince)'),
        'r_ci_e': d('R_c - e_ce', 'mm', 'alésage du boîtier du codeur'),
        'r_pcb': d('r_ci_e - e_sh', 'mm', 'rayon de la carte'),
        'y_fl': d('y_r1 - j_r', 'mm', 'méplat de la carte où passe la nappe du moteur (F4 repère 5 : carte à encoches)'),
        'r_cv': d('d_cv / 2', 'mm', 'rayon du couvercle'),
        'e_cvf': d(0.8, 'mm', 'fond du couvercle (F4 repère 1 : couvercle moulé à fenêtres)'),
        'h_cv': d(3, 'mm', 'hauteur de la jupe du couvercle dans le boîtier'),
        'e_cvs': d(0.5, 'mm', 'paroi de la jupe du couvercle'),
        'y_r1': d('y_r2 + t_r2', 'mm', 'seconde nappe, au dos de la première (F3 p. 4)'),
        'w_r1': d('n_c1 * w_pas', 'mm', 'largeur de la nappe du moteur (8 conducteurs au pas de 1,27)'),
        'w_r2': d('n_c2 * w_pas', 'mm', 'largeur de la nappe du codeur (6 conducteurs au pas de 1,27)'),
        'e_web': d(0.17, 'mm', 'nappes : demi-épaisseur du voile entre deux conducteurs'),
        'r_am1': d(0.24, 'mm', 'conducteur AWG 26 : rayon du toron de 0,14 mm²'), 'r_am2': d(0.19, 'mm', 'conducteur AWG 28 : rayon du toron de 0,09 mm²'),
        'y_fwh': d(8.5, 'mm', 'moteur ouvert : haut des fenêtres (du côté opposé aux nappes)'), 'y_fwb': d(3.5, 'mm', 'moteur ouvert : bas des fenêtres'),
        'k_fw': d(1.2, 'mm', 'moteur ouvert : retrait d\'une fenêtre sur la précédente'), 'r_fw': d(0.8, 'mm', 'moteur ouvert : rayon de la fraise dans les coins'),
        'L_dn': d(2.5, 'mm', 'conducteurs dénudés et étamés au bout de l\'amorce'),
        'r_gt': d(0.48, 'mm', 'soudures des nappes : rayon'), 'h_gt': d(0.5, 'mm', 'soudures des nappes : hauteur'),
        'y_g2': d('y_fl - r_gt - e_sh', 'mm', 'soudures de la nappe du codeur, au bord du méplat de la carte'),
        'a_mp': d('degrees(asin(y_fl / r_pcb))', 'deg', 'méplat de la carte du codeur : angle de ses coins'),
        'L_cab': d(10, 'mm', 'amorce des nappes montrée (les nappes réelles font 162 et 175 mm, F3 et F1)'),
        # ----- déduites : roulements (NSK ne publie ni le nombre ni le diamètre des billes) -----
        'Dw_ra': d(1.5875, 'mm', 'bille de 1/16 in dans le 693 (≈ 0,32 (D − d), proportion des roulements rigides miniatures)'),
        'Z_ra': d(7, '-', 'sept billes dans le 693 (cercle primitif de 5,5 : 64 % occupé)'),
        'Dw_rr': d(1.2, 'mm', 'bille de 1,2 dans le 683 A (≈ 0,3 (D − d))'),
        'Z_rr': d(7, '-', 'sept billes dans le 683 A'),
        'k_g': d(0.52, '-', 'rayon de gorge des roulements rigides : 0,52 Dw'),
        'k_ep': d(0.32, '-', 'hauteur des épaulements : 0,32 Dw sous le centre de la bille'),
        'k_cg': d(0.7, '-', 'largeur de la cage : 0,7 Dw'),
        'j_cg': d(0.05, 'mm', 'jeu des alvéoles de la cage autour des billes'),
        't_cg': d(0.25, 'mm', 'épaisseur de la cage en tôle'),
        'ch_r': d(0.15, 'mm', 'flasques des roulements : tôle et retrait'),
        'ch_a': d(0.2, 'mm', 'chanfreins de l\'arbre'),
        # ----- déduites : axe 3 du Plan 3R -----
        'v3': d(240, 'deg', 'vitesse maximale de l\'axe 3 du Plan 3R : imposée par l\'atelier (PROFILES.r3.vmax, src/app/01_cinematique.js), '
                            'en °/s'),
        # ----- masses volumiques (déduites) -----
        'rho_inox': d(7.9, 'g/cm³', 'acier inoxydable (carter : F1 p. 1 ; bride, boîtier du codeur, arbre)'),
        'rho_acier': d(7.85, 'g/cm³', 'acier à roulement, ressort'),
        'rho_toles': d(7.65, 'g/cm³', 'culasse en tôles d\'acier (F4 repère 13, dessinée feuilletée)'),
        'rho_bob': d(6.0, 'g/cm³', 'bobinage autoportant : cuivre (8,9) et vernis de liaison (≈ 1,2), taux de cuivre ≈ 0,62'),
        'rho_alu': d(2.7, 'g/cm³', 'flasque arrière en aluminium'),
        'rho_pcb': d(1.85, 'g/cm³', 'circuit imprimé verre-époxy'),
        'rho_pbt': d(1.4, 'g/cm³', 'thermoplastique du couvercle et des boîtiers des capteurs'),
        'rho_pvc': d(1.4, 'g/cm³', 'nappes en PVC (F1 p. 2 : « Insulation: PVC »)'),
        'J_enc_calc': d('pi / 2 * rho_laiton * (((r_mh / 1000) ** 4 - (d_a / 2 / 1000) ** 4) * (z_mh1 - z_mh0) - ((r_sm / 1000) ** 4 - '
                        '(d_a / 2 / 1000) ** 4) * t_sm) + pi / 2 * rho_aim * (r_sm / 1000) ** 4 * t_sm', 'kg·m²',
                        'inertie du porte-aimant en laiton et de l\'aimant du codeur (les seules pièces tournantes du codeur)'),
    }


def bague(pref, grp, d_, D_, B_, Z_, Dw_, z0, ch, eclate):
    """Roulement rigide à billes (bagues à gorges, billes, cage) ; noms de l'atelier (roulement_avant_…)."""
    dm, rg, zc = f'({d_} + {D_}) / 2 / 2', f'k_g * {Dw_}', f'({z0}) + {B_} / 2'
    ris, ros = f'{dm} - k_ep * {Dw_}', f'{dm} + k_ep * {Dw_}'
    phi = 'degrees(acos(k_ep / k_g))'
    base = {'groupe': grp, 'animation': 'fixe', 'eclate': [eclate]}
    return [
        dict(base, nom=f'{pref}_bague_ext', matiere='acier_rectifie', fiche='roulement_billes',
             matiere_source={'deduite': 'acier à roulement, pistes rectifiées (roulement rigide à billes du commerce)'},
             role=f'roulement {{{d_}}} × {{{D_}}} × {{{B_}}} : bague extérieure',
             construction=[{'revolution': {'profil': [
                 [ros, z0], [f'{D_} / 2', z0, {'conge': ch}], [f'{D_} / 2', f'{z0} + {B_}', {'conge': ch}], [ros, f'{z0} + {B_}'],
                 {'arc': {'centre': [dm, zc], 'rayon': rg, 'de': phi, 'a': f'-{phi}'}}]}}]),
        dict(base, nom=f'{pref}_bague_int', matiere='acier_rectifie', fiche='roulement_billes',
             matiere_source={'deduite': 'acier à roulement, pistes rectifiées'},
             role=f'roulement : bague intérieure (alésage {{{d_}}}), serrée sur l\'arbre',
             construction=[{'revolution': {'profil': [
                 [f'{d_} / 2', z0, {'conge': ch}], [ris, z0],
                 {'arc': {'centre': [dm, zc], 'rayon': rg, 'de': f'180 + {phi}', 'a': f'180 - {phi}'}},
                 [ris, f'{z0} + {B_}'], [f'{d_} / 2', f'{z0} + {B_}', {'conge': ch}]]}}]),
        dict(base, nom=f'{pref}_billes', matiere='acier_rectifie', fiche='roulement_billes',
             matiere_source={'deduite': 'billes en acier à roulement'},
             role=f'roulement : {{{Z_}}} billes de φ{{{Dw_}}}',
             construction=[{'motif': {'forme': {'sphere': {'r': f'{Dw_} / 2'}}, 'nombre': Z_, 'rayon': dm, 'z': zc}}]),
        dict(base, nom=f'{pref}_cage', matiere='acier', fiche='roulement_billes',
             matiere_source={'deduite': 'cage en tôle d\'acier emboutie (roulements rigides de série)'},
             role='roulement : cage (tient l\'écart entre les billes)',
             construction=[
                 {'revolution': {'profil': [[f'{dm} - t_cg / 2', f'{zc} - k_cg * {Dw_} / 2'], [f'{dm} + t_cg / 2', f'{zc} - k_cg * {Dw_} / 2'],
                                            [f'{dm} + t_cg / 2', f'{zc} + k_cg * {Dw_} / 2'], [f'{dm} - t_cg / 2', f'{zc} + k_cg * {Dw_} / 2']]}},
                 {'percer': [{'motif': {'forme': {'sphere': {'r': f'{Dw_} / 2 + j_cg'}}, 'nombre': Z_, 'rayon': dm, 'z': zc}}]}]),
    ]


def nappe(nom, n, y0, t, z0, role, eclate):
    """Nappe en PVC : conducteurs ronds reliés par un voile mince."""
    beta = f'degrees(asin(e_web / ({t} / 2)))'
    x = lambda i: f'({ent(i)} - ({n} - 1) / 2) * w_pas'
    N = {'n_c1': 8, 'n_c2': 6}[n]
    arc = lambda i, de, a: {'arc': {'centre': [x(i), f'{y0} + {t} / 2'], 'rayon': f'{t} / 2', 'de': de, 'a': a, 'pas': 8}}
    contour = [arc(i, '180' if i == 0 else f'180 + {beta}', '360' if i == N - 1 else f'360 - {beta}') for i in range(N)]
    contour += [arc(i, beta, f'180 - {beta}') for i in reversed(range(N))]
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'plastique', 'matiere_source': {'source': F1, 'ou': 'p. 2 : « Insulation: PVC » '
            '(couleur non publiée : gris clair des nappes courantes, déduit)'},
            'role': role, 'animation': 'fixe', 'eclate': [eclate], 'fiche': 'fh_nappe',
            'construction': [{'prisme': {'contours': [{'polygone': contour}], 'couches': [{'z': z0}, {'z': 'L1 + L_cab'}]}}]}


def ames(n, y, r, z0, y1, z1):
    """Âmes étamées d'une nappe : de la soudure (y1, z1) à la nappe, et dénudées au bout de l'amorce."""
    x = lambda i: f'({ent(i)} - ({n} - 1) / 2) * w_pas'
    N = {'n_c1': 8, 'n_c2': 6}[n]
    return ([{'tube': {'chemin': [[x(i), y1, z1], [x(i), y, f'{z0} + e_sh']], 'r': r, 'segments_section': 8}} for i in range(N)]
            + [{'cylindre': {'r': r, 'z': ['L1 + L_cab - e_sh', 'L1 + L_cab + L_dn'], 'centre': [x(i), y], 'segments': 10}} for i in range(N)])


def circuits():
    """Cartes : codeur (dos : composants et nappe ; face avant : capteur angulaire) et commutation (face avant : capteurs de Hall ; dos : nappe du moteur)."""
    x = lambda i, n: f'({i} - ({n} - 1) / 2) * w_pas'
    contour = [{'polygone': [{'arc': {'centre': [0, 0], 'rayon': 'r_pcb', 'de': '180 - a_mp', 'a': '180 + 90'}}, [0, '-r_pcb'], {'arc': {'centre': [0, 0], 'rayon': 'r_pcb', 'de': '-90', 'a': 'a_mp'}}]}]
    anneau = [{'cercle': {'r': 'r_ci - e_sh'}}, {'cercle': {'r': 'r_hc0'}}]
    hall = [['SOT23', f'r_h * cos(radians(90 + ({j}) * a_h))', f'-r_h * sin(radians(90 + ({j}) * a_h))', f'-({j}) * a_h', f'H{k + 1}'] for k, j in enumerate((-1, 0, 1))]
    nue = 'implantation non publiée : boîtiers normalisés, une soudure par conducteur de la nappe'
    return {
        'codeur': {'deduite': nue, 'z': 0, 'e': 'e_pcb', 'contours': contour,
                   'composants': [['TSSOP16', -4.2, -1.4, 0, 'U1', {'marque': ['IE3', '1024']}], ['TSSOP8', 4.6, -0.6, 0, 'U2', {'marque': ['C31']}], ['C0603', -3.6, -6.2, 0, 'C1'], ['C0603', 4.4, 3.2, 0, 'C2'],
                                  ['R0402', -0.2, -6.2, 0, 'R1'], ['R0402', 2.4, -4.2, 0, 'R2'], ['R0402', 5.4, -4.2, 0, 'R3'], ['SOT23', 3.2, -7.4, 0, 'Q1'], ['C0402', -5.4, 3.2, 0, 'C3']]
                   + [['GOUTTE', x(i, 'n_c2'), 'y_g2', 0, '', {'r': 'r_gt', 'h': 'h_gt', 'fil': 'r_am2'}] for i in range(6)], 'textes': [{'t': 'IE3', 'h': 0.9, 'centre': [-0.6, 3.2]}], 'h_repere': 0.75},
        'codeur_avant': {'deduite': nue, 'z': 0, 'e': 'e_pcb', 'contours': contour,
                         'composants': [['TSSOP16', 0, 0, 0, 'U3', {'marque': ['AS50', '1801']}], ['C0402', 5.4, 1.6, 90, 'C4'], ['C0402', -5.4, -1.6, 90, 'C5']], 'textes': [], 'h_repere': 0.75},
        'hall': {'deduite': nue, 'z': 0, 'e': 'e_hc', 'contours': anneau, 'composants': hall, 'textes': [], 'h_repere': 0.75, 'routage': False},
        'hall_dos': {'deduite': nue, 'z': 0, 'e': 'e_hc', 'contours': anneau, 'routage': False, 'textes': [],
                     'composants': [['GOUTTE', x(i, 'n_c1'), 'y_r1 + t_r1 / 2', 0, '', {'r': 'r_gt', 'h': 'h_gt', 'fil': 'r_am1'}] for i in range(8)]}}


def carte(nom, matiere, source, role, eclate, fiche, *faces, **k):
    """Une matière d'une ou deux faces de carte : (circuit, partie, z du dessus, retournée)."""
    forme = lambda c, p, z, dos: {'transformer': {'forme': {'circuit': {'nom': c, 'partie': p}}, **({'rotation': [{'axe': 'x', 'angle': 180}]} if dos else {}), 'translation': [0, 0, z]}}
    F = [forme(*f) for f in faces]
    return {'nom': nom, 'groupe': 'servo', 'matiere': matiere, 'matiere_source': {'deduite': source}, 'role': role, 'animation': 'fixe', 'eclate': [eclate], 'fiche': fiche,
            'construction': F if len(F) == 1 else [{'fusion': F}], **k}


def passage(z0, z1, y0):
    """Passage des nappes (lumière du flasque : nappe du moteur ; fenêtre du couvercle : les deux) : boîte du côté +y."""
    return {'boite': {'x': ['-(w_r1 / 2 + j_r)', 'w_r1 / 2 + j_r'], 'y': [f'{y0} - j_r', 'y_r1 + t_r1 + j_r'], 'z': [z0, z1]}}


def pieces():
    P = []
    # ----- bride avant (F4 repère 17) : centrage φ10, lèvre, 6 × M2 sur φ17, logement du 693 -----
    P.append({'nom': 'bride', 'groupe': 'servo', 'matiere': 'acier',
              'matiere_source': {'deduite': 'acier inoxydable comme le carter (F1 p. 1 : « Housing material stainless steel ») ; en '
                                            'aluminium, le moteur pèserait 8 g de moins que la masse publiée (contrôle de masse)'},
              'role': 'bride avant : centrage φ{d_p} × {h_p}, {n_t} taraudages M{M_t} × {p_t} sur φ{P_t}, logement du roulement 693',
              'animation': 'fixe', 'eclate': [-2.2], 'fiche': 'fh_bride', 'carter': True,
              'construction': [
                  {'revolution': {'profil': [['d_lv / 2', '-h_p'], ['d_p / 2', '-h_p'], ['d_p / 2', 0], ['R_c', 0], ['R_c', 'e_rim'],
                                             ['r_ci', 'e_rim'], ['r_ci', 'e_bf'], ['D_ra / 2', 'e_bf'], ['D_ra / 2', 0], ['d_lv / 2', 0]]}},
                  {'percer': [{'motif': {'forme': {'taraudage': {'M': 'M_t', 'z': [0, 'p_t'], 'fond': 'conique_haut'}}, 'nombre': 'n_t',
                                         'rayon': 'P_t / 2', 'depart': 'a_t / 2', 'tourner': False}}]}]})
    P.append({'nom': 'carter', 'groupe': 'servo', 'matiere': 'acier_rectifie',              # tube étiré, lisse : pas les stries d'une pièce tournée
              'matiere_source': {'source': F1, 'ou': 'p. 1 : « Housing material stainless steel »'},
              'role': 'carter : tube d\'acier inoxydable φ{D_c}', 'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'fh_carter', 'carter': True,
              'construction': [{'revolution': {'profil': [['r_ci', 'e_rim'], ['R_c', 'e_rim'], ['R_c', 'z_ct'], ['r_ci', 'z_ct']]}}]})
    # ----- stator sans encoches -----
    P.append({'nom': 'stator', 'groupe': 'servo', 'matiere': 'toles',
              'matiere_source': {'source': F4, 'ou': 'p. 10, repère 13 : « Steel yoke », dessinée en tôles empilées'},
              'role': 'culasse en tôles d\'acier, lisse (sans dents) : referme le flux de l\'aimant autour du bobinage',
              'animation': 'fixe', 'eclate': [0, 0.6], 'fiche': 'fh_culasse',
              'construction': [{'revolution': {'profil': [['r_be', 'z_fer0'], ['r_ci', 'z_fer0'], ['r_ci', 'z_fer1'], ['r_be', 'z_fer1']]}}]})
    P.append({'nom': 'bobinage', 'groupe': 'servo', 'matiere': 'cuivre_emaille',
              'matiere_source': {'source': F4, 'ou': 'p. 9 : « self-supporting coil technology, FAULHABER system … three-phase winding »'},
              'role': 'bobinage triphasé autoportant (sans fer) : cylindre de fil de cuivre collé, dans l\'entrefer entre aimant et culasse',
              'animation': 'fixe', 'eclate': [0, 0.4], 'fiche': 'fh_bobinage',
              'construction': [{'revolution': {'profil': [['r_bi', 'z_b0'], ['r_be', 'z_b0'], ['r_be', 'z_b1'], ['r_bi', 'z_b1']]}}]})
    av, ar = 'z_b1', 'z_hc1'
    P += [carte('codeur_hall_carte', 'fr4', 'couronne de circuit imprimé au dos du bobinage (F4 repère 11 : collerette d\'où partent les fils)',
                'couronne des capteurs de Hall : relie les trois phases et les capteurs à la nappe du moteur', 0.6, 'fh_hall', ('hall', 'ame', av, True)),
          carte('codeur_hall_epargne', 'epargne', 'vernis épargne vert', 'couronne des capteurs de Hall : vernis épargne', 0.6, 'fh_hall', ('hall', 'epargne', av, True)),
          carte('codeur_hall', 'puce', 'capteurs de Hall numériques en boîtier SOT-23 (F1 p. 1 : « Hall sensors digital » ; boîtier non publié)',
                '{n_h} capteurs de Hall à 60° : ils lisent les pôles de l\'aimant pour la commutation des phases', 0.6, 'fh_hall', ('hall', 'noir', av, True)),
          carte('codeur_hall_soudures', 'etain', 'soudures à l\'étain', 'couronne des capteurs de Hall : pattes des capteurs, soudures des conducteurs de la nappe', 0.6, 'fh_hall',
                ('hall', 'etain', av, True), ('hall_dos', 'etain', ar, False), detail=True),
          carte('codeur_hall_repere', 'serigraphie', 'encre blanche', 'couronne des capteurs de Hall : repères', 0.6, 'fh_hall', ('hall', 'serigraphie', av, True), detail=True)]
    # ----- flasque arrière (F4 repère 8) : logement du 683, ressort, lumière de la nappe du moteur -----
    P.append({'nom': 'flasque_arriere', 'groupe': 'servo', 'matiere': 'alu',
              'matiere_source': {'deduite': 'flasque en aluminium (matière non publiée ; F4 repère 8 : pièce massive à lumière latérale)'},
              'role': 'flasque arrière : logement du roulement 683, fond du ressort de précharge, lumière de la nappe du moteur',
              'animation': 'fixe', 'eclate': [1.8], 'fiche': 'fh_flasque', 'carter': True,
              'construction': [
                  {'revolution': {'profil': [['D_rr / 2', 'z_fl0'], ['r_ci', 'z_fl0'], ['r_ci', 'z_ct'], ['R_c', 'z_ct'], ['R_c', 'z_cod'],
                                             ['r_sh', 'z_cod'], ['r_sh', 'z_rs'], ['D_rr / 2', 'z_rs']]}},
                  {'percer': [passage('z_fl0 - eps_o', 'z_cod + eps_o', 'y_r1')]}]})
    P += bague('roulement_avant', 'servo', 'd_ra', 'D_ra', 'B_ra', 'Z_ra', 'Dw_ra', 0, 'ch_ra', -1.6)
    P += bague('roulement_arriere', 'servo', 'd_rr', 'D_rr', 'B_rr', 'Z_rr', 'Dw_rr', 'z_rr0', 'ch_rr', 1.0)
    for z, F in ((-1.6, flasques('roulement_avant', 'servo', 'd_ra', 'D_ra', 'B_ra', 'Dw_ra', 0)), (1.0, flasques('roulement_arriere', 'servo', 'd_rr', 'D_rr', 'B_rr', 'Dw_rr', 'z_rr0'))):
        F[0]['eclate'], F[1]['eclate'] = [z - 0.1], [z + 0.1]
        P += F
    P.append({'nom': 'roulement_arriere_ressort', 'groupe': 'servo', 'matiere': 'ressort',
              'matiere_source': {'deduite': 'rondelle ondulée en acier à ressort (F4 repère 10, « Spring »)'},
              'role': 'ressort de précharge : pousse la bague extérieure du roulement arrière (roulements préchargés, F1 p. 1)',
              'animation': 'fixe', 'eclate': [1.25], 'fiche': 'fh_ressort',
              'construction': [{'tore': {'R': 'R_ws', 'r': 'r_ws', 'z': 'z_rr0 + B_rr + r_ws'}}]})
    # ----- rotor -----
    P.append({'nom': 'arbre', 'groupe': 'servo_rotor', 'matiere': 'acier_rectifie',
              'matiere_source': {'deduite': 'arbre en acier inoxydable rectifié'},
              'role': 'arbre φ{d_a} : {L_a} en sortie, second bout dans le porte-aimant du codeur', 'animation': 'fixe',
              'eclate': [-1.0], 'fiche': 'arbre_moteur',
              'construction': [{'revolution': {'profil': [[0, '-L_a'], ['d_a / 2', '-L_a', {'chanfrein': 'ch_a'}],
                                                         ['d_a / 2', 'z_ae', {'chanfrein': 'ch_a'}], [0, 'z_ae']]}}]})
    secteur = [{'arc': {'centre': [0, 0], 'rayon': 'r_rot', 'de': '-a_pole / 2', 'a': 'a_pole / 2'}},
               ['d_a / 2 * cos(radians(a_pole / 2))', 'd_a / 2 * sin(radians(a_pole / 2))'],
               {'arc': {'centre': [0, 0], 'rayon': 'd_a / 2', 'de': 'a_pole / 2', 'a': '-a_pole / 2'}}]
    rot = lambda a: {'rotation': [{'axe': 'z', 'angle': a}]}
    P.append({'nom': 'aimant', 'groupe': 'servo_rotor', 'matiere': 'aimant_n',
              'matiere_source': {'source': F1, 'ou': 'p. 1 : « Magnet material NdFeB », « Number of pole pairs 2 » (anneau aimanté en 4 '
                                                    'pôles, F4 repère 14 ; les quatre secteurs N, S, N, S sont colorés)'},
              'role': 'aimant NdFeB φ{2 * r_rot} × {L_fer} sur l\'arbre : 4 pôles (secteur nord)', 'animation': 'fixe',
              'eclate': [-1.0, 0.38], 'fiche': 'fh_aimant',
              'construction': [{'prisme': {'contours': [{'polygone': secteur}], 'couches': [{'z': 'z_fer0'}, {'z': 'z_fer1'}]}}],
              'exemplaires': [dict(rot('a_pole'), matiere='aimant_s'), rot(180), dict(rot('-a_pole'), matiere='aimant_s')]})
    P.append({'nom': 'rotor_bague', 'groupe': 'servo_rotor', 'matiere': 'laiton',
              'matiere_source': {'deduite': 'métal amagnétique (laiton) : bague à encoches de la vue éclatée (F4 repère 14) ; ses encoches '
                                            'sont celles d\'une bague d\'équilibrage (fonction non décrite)'},
              'role': 'bague d\'extrémité du rotor, à quatre encoches (équilibrage)', 'animation': 'fixe', 'eclate': [-1.0],
              'fiche': 'fh_rotor_bague',
              'construction': [
                  {'revolution': {'profil': [['d_a / 2', 'z_fer0 - t_eq'], ['r_eq', 'z_fer0 - t_eq'], ['r_eq', 'z_fer0'], ['d_a / 2', 'z_fer0']]}},
                  {'percer': [{'motif': {'forme': {'boite': {'x': ['-p_eq', 'p_eq'], 'y': ['-w_eq / 2', 'w_eq / 2'],
                                                             'z': ['z_fer0 - t_eq - eps_o', 'z_fer0 + eps_o']}},
                                         'nombre': 'n_eq', 'rayon': 'r_eq'}}]}]})
    # ----- codeur magnétique IE3 (F3 p. 1 ; F4 p. 10, repères 1 à 7) -----
    P.append({'nom': 'codeur_moyeu', 'groupe': 'servo_rotor', 'matiere': 'laiton',
              'matiere_source': {'deduite': 'porte-aimant amagnétique ; en laiton il redonne l\'inertie publiée du codeur (cohérence)'},
              'role': 'codeur : porte-aimant (F4 repère 7), emmanché sur le second bout d\'arbre', 'animation': 'fixe', 'eclate': [2.4],
              'fiche': 'fh_codeur',
              'construction': [{'revolution': {'profil': [
                  ['d_a / 2', 'z_mh0'], ['r_mh', 'z_mh0'], ['r_mh', 'z_mh1'], ['r_sm', 'z_mh1'], ['r_sm', 'z_mh1 - t_sm'],
                  [0, 'z_mh1 - t_sm'], [0, 'z_ae'], ['d_a / 2', 'z_ae']]}}]})
    demi = [[0, '-r_sm'], {'arc': {'centre': [0, 0], 'rayon': 'r_sm', 'de': '-90', 'a': 90}}, [0, 'r_sm']]
    P.append({'nom': 'codeur_aimant', 'groupe': 'servo_rotor', 'matiere': 'aimant_n',
              'matiere_source': {'source': F3, 'ou': 'p. 1 : « A permanent magnet on the shaft creates a moving magnetic field » (aimant '
                                                    'du codeur, F4 repère 6 ; aimanté à travers son diamètre : moitiés N et S, déduit)'},
              'role': 'codeur : aimant φ{2 * r_sm} au bout de l\'arbre (moitié nord)', 'animation': 'fixe', 'eclate': [2.6],
              'fiche': 'fh_codeur',
              'construction': [{'prisme': {'contours': [{'polygone': demi}], 'couches': [{'z': 'z_mh1 - t_sm'}, {'z': 'z_mh1'}]}}],
              'exemplaires': [dict(rot(180), matiere='aimant_s')]})
    av, ar = 'z_pcb', 'z_pcb + e_pcb'
    P += [carte('codeur_tete', 'puce', 'capteur angulaire en circuit intégré (F3 p. 1 : « captured using an angular sensor » ; boîtier non publié)',
                'codeur : capteur angulaire face à l\'aimant ({n_traits} traits par tour, voies A, B et index)', 3.1, 'fh_codeur', ('codeur_avant', 'noir', av, True)),
          carte('codeur_carte', 'fr4', 'circuit imprimé verre-époxy (F4 repère 5 : « Encoder board »)', 'codeur : carte (F4 repère 5), méplat pour la nappe du moteur', 3.1, 'fh_codeur',
                ('codeur', 'ame', ar, False)),
          carte('codeur_epargne', 'epargne', 'vernis épargne vert', 'codeur : vernis épargne de la carte', 3.1, 'fh_codeur', ('codeur', 'epargne', ar, False)),
          carte('codeur_cuivre', 'epargne_cuivre', 'cuivre de 35 µm sous le vernis', 'codeur : pistes et vias (tracé non publié)', 3.1, 'fh_codeur', ('codeur', 'pistes', ar, False), ('codeur_avant', 'pistes', av, True),
                detail=True),
          carte('codeur_puce', 'puce', 'boîtiers en résine noire', 'codeur : circuits de la carte (interpolation, émetteur de ligne)', 3.1, 'fh_codeur', ('codeur', 'noir', ar, False)),
          carte('codeur_pattes', 'etain', 'pattes et soudures étamées', 'codeur : pattes, pastilles et soudures', 3.1, 'fh_codeur', ('codeur', 'etain', ar, False), ('codeur_avant', 'etain', av, True), detail=True),
          carte('codeur_condensateurs', 'ceramique', 'condensateurs céramiques', 'codeur : condensateurs céramiques', 3.1, 'fh_codeur', ('codeur', 'ceramique', ar, False), ('codeur_avant', 'ceramique', av, True),
                detail=True),
          carte('codeur_repere', 'serigraphie', 'encre blanche', 'codeur : sérigraphie de la carte et marquage des boîtiers', 3.1, 'fh_codeur', ('codeur', 'serigraphie', ar, False),
                ('codeur_avant', 'serigraphie', av, True), detail=True)]
    P.append({'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'acier_rectifie',
              'matiere_source': {'deduite': 'tôle d\'acier inoxydable emboutie (F4 repère 2 : pattes repliées, encoches ; matière non '
                                            'publiée)'},
              'role': 'codeur : boîtier φ{D_c} (F4 repère 2), clipsé sur le flasque arrière', 'animation': 'fixe', 'eclate': [4.0],
              'fiche': 'fh_capot', 'carter': True,
              'construction': [{'revolution': {'profil': [['r_ci_e', 'z_cod'], ['R_c', 'z_cod'], ['R_c', 'z_cov'], ['r_ci_e', 'z_cov']]}}]})
    P.append({'nom': 'capot_codeur_dessus', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'deduite': 'thermoplastique noir moulé (F4 repère 1 : couvercle à clips et fenêtres ; matière non publiée)'},
              'role': 'codeur : couvercle φ{d_cv} (F4 repère 1), fenêtre des nappes', 'animation': 'fixe', 'eclate': [4.6],
              'fiche': 'fh_capot', 'carter': True,
              'construction': [
                  {'revolution': {'profil': [[0, 'L1 - e_cvf'], ['r_cv - e_cvs', 'L1 - e_cvf'], ['r_cv - e_cvs', 'L1 - h_cv'],
                                             ['r_cv', 'L1 - h_cv'], ['r_cv', 'L1'], [0, 'L1']]}},
                  {'percer': [passage('L1 - e_cvf - eps_o', 'L1 + eps_o', 'y_r2')]}]})
    P.append(nappe('cable_puissance', 'n_c1', 'y_r1', 't_r1', 'z_hc1 + 2 * h_gt',
                   'nappe du moteur : {n_c1} conducteurs AWG 26 (phases, alimentation et capteurs de Hall), amorce ({L_rub1} mm en réalité)',
                   3.4))
    P.append(nappe('cable_codeur', 'n_c2', 'y_r2', 't_r2', 'z_pcb + e_pcb + (2 + 1) * h_gt',
                   'nappe du codeur : {n_c2} conducteurs AWG 28 (voies A, B, index, alimentation), amorce ({L_rub2} mm en réalité)', 3.4))
    P.append({'nom': 'cable_ames', 'groupe': 'servo', 'matiere': 'etain', 'matiere_source': {'deduite': 'torons de cuivre étamés'}, 'role': 'conducteurs des deux nappes, dénudés à leurs bouts',
              'animation': 'fixe', 'eclate': [3.4], 'fiche': 'fh_nappe', 'detail': True,
              'construction': [{'fusion': ames('n_c1', 'y_r1 + t_r1 / 2', 'r_am1', 'z_hc1 + 2 * h_gt', 'y_r1 + t_r1 / 2', 'z_hc1 + h_gt / 2')
                                + ames('n_c2', 'y_r2 + t_r2 / 2', 'r_am2', 'z_pcb + e_pcb + (2 + 1) * h_gt', 'y_g2', 'z_pcb + e_pcb + h_gt / 2')}]})
    return P


def ouvrir(P):
    """Moteur ouvert : fenêtres étagées fraisées dans les tubes, comme un moteur de démonstration (DÉDUIT) : carter, culasse, bobinage, puis l'aimant ; boîtier du codeur.
    Pièces de détail « _ecorche » (site) : l'inspecteur les met à la place des tubes vitrés. Côté −x ; les nappes (+y) sont couchées sur la table."""
    for nom, z0, z1, m in (('carter', 'e_bf + 2 * k_fw', 'z_ct - 2 * k_fw', '0'), ('stator', 'z_fer0 + 2 * k_fw', 'z_fer1 - 2 * k_fw', 'k_fw'),
                           ('bobinage', 'z_fer0 + 2 * k_fw + 2 * k_fw', 'z_fer1 - 2 * k_fw - 2 * k_fw', '2 * k_fw'), ('capot_codeur', 'z_cod + 2 * k_fw', 'z_cov - 2 * k_fw', '0')):
        p = next(q for q in P if q['nom'] == nom)
        o = {'conge': 'r_fw', 'pas': 3}
        q = dict(copy.deepcopy(p), nom=nom + '_ecorche', detail=True, role=p['role'].split(' :')[0].split(',')[0] + ', ouvert d\'une fenêtre pour montrer l\'intérieur')
        q['construction'].append({'percer': [{'prisme': {'axe': 'x', 'contours': [{'polygone': [[f'-y_fwh + {m}', z0, o], [f'y_fwb - {m}', z0, o], [f'y_fwb - {m}', z1, o], [f'-y_fwh + {m}', z1, o]]}],
                                                                    'couches': [{'z': '-R_c - eps_o'}, {'z': '-r_ci / 2 / 2'}]}}]})
        P.append(q)
    return P


def fiche():
    lp = ouvrir(pieces())
    noms = [p['nom'] for p in lp]
    titre = 'Micromoteur FAULHABER 2232 S 024 BX4 avec codeur IE3-1024 (φ22)'
    coh = [
        {'titre': 'Constante de couple = constante de f.é.m. × 60 / 2π (F1 p. 1 : lecture de la bonne colonne)', 'a': 'kE * 60 / (2 * pi)',
         'b': 'kM', 'tol': 0.01, 'relative': True},
        {'titre': 'Vitesse à vide = constante de vitesse × tension nominale (F1 p. 1)', 'a': 'kn * U_N', 'b': 'n0', 'tol': 0.01,
         'relative': True},
        {'titre': 'Constante de temps mécanique = R J / kM² (F1 p. 1)', 'a': 'R_ph * J / (kM / 1000) ** 2 * 1000', 'b': 'tau_m',
         'tol': 0.02, 'relative': True},
        {'titre': 'Couple de démarrage = kM × U_N / R (F1 p. 1)', 'a': 'kM / 1000 * U_N / R_ph', 'b': 'MH', 'tol': 0.02, 'relative': True},
        {'titre': 'Couple nominal du moteur × 30 × rendement du CSF-5 (graphe 178-1) contre couple nominal du CSF-5 (tableau 170-2)',
         'a': 'M_N * N_csf * eta5', 'b': 'T_r5', 'tol': 0.1, 'relative': True},
        {'titre': 'Le 2250 BX4 dépasserait le CSF-5 : son couple nominal × 30 × rendement contre le couple nominal du CSF-5',
         'a': 'M_Ng * N_csf * eta5', 'b': 'T_r5', 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Vitesse à vide du moteur ≤ vitesse d\'entrée maximale du CSF-5 (tableau 170-2)', 'a': 'n0', 'b': 'N_max5', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Vitesse du moteur à la vitesse maximale de l\'axe 3 du Plan 3R (× 30) ≤ vitesse nominale', 'a': 'v3 / 360 * 60 * N_csf',
         'b': 'n_N', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Courant à limiter pour le couple de crête momentané du CSF-5 (0,9 N·m) : sous le courant de démarrage U/R (le variateur '
                  'doit le borner)', 'a': 'T_mp5 / (N_csf * eta5) / (kM / 1000)', 'b': 'U_N / R_ph', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Arbre φ3 du moteur = alésage φT H7 du générateur d\'onde du CSF-5 (tableau 184-1)', 'a': 'd_a', 'b': 'uT', 'tol': 0.011},
        {'titre': 'Avec une plaque d\'adaptation épaisse de D*, l\'arbre entre dans le générateur d\'onde au-delà de ses vis de pression',
         'a': 'L_a - uD', 'b': 'uJ + uML / 2', 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Inertie du porte-aimant (laiton) et de l\'aimant du codeur contre l\'inertie publiée (F3 p. 1)', 'a': 'J_enc_calc',
         'b': 'J_enc', 'tol': 0.25, 'relative': True},
        {'titre': 'L\'aimant tiré de l\'inertie tient dans le bobinage', 'a': 'L_fer', 'b': 'z_b1 - z_b0', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Rotor, entrefer et bobinage laissent une culasse dans le carter', 'a': 'r_be', 'b': 'r_ci - 2', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les capteurs de Hall ne touchent pas l\'aimant', 'a': 'z_b1 - t_h', 'b': 'z_fer1', 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Le roulement avant tient dans le centrage φ10', 'a': 'D_ra / 2', 'b': 'd_p / 2 - e_sh', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'La lèvre du centrage retient la bague extérieure du 693 sans toucher la bague intérieure', 'a': 'd_lv / 2',
         'b': '(d_ra + D_ra) / 4 - k_ep * Dw_ra', 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Le ressort appuie sur la bague extérieure du 683 seulement', 'a': 'R_ws - r_ws', 'b': '(d_rr + D_rr) / 4 + k_ep * Dw_rr',
         'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Le fond du flasque laisse tourner la bague intérieure du 683', 'a': 'r_sh', 'b': '(d_rr + D_rr) / 4 - k_ep * Dw_rr',
         'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Le fond du flasque garde de l\'épaisseur derrière le ressort', 'a': 'z_cod - z_rs', 'b': 'e_cvf', 'tol': 0,
         'comparaison': 'superieur'},
        {'titre': 'Les nappes passent sous la jupe du couvercle', 'a': 'sqrt((w_r1 / 2 + j_r) ** 2 + (y_r1 + t_r1 + j_r) ** 2)',
         'b': 'r_cv - e_cvs', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Le capteur angulaire tient devant la jupe du couvercle', 'a': 'z_pcb + e_pcb', 'b': 'L1 - h_cv', 'tol': 0,
         'comparaison': 'inferieur'},
    ]
    rotor = ['arbre', 'aimant', 'rotor_bague']
    fiches = {
        'org_servo22': {'t': titre, 'cat': 'act', 's': '2232 S 024 BX4 IE3-1024',
                        'r': 'Moteur sans balais à 4 pôles, bobinage autoportant sans fer, φ{D_c} × {L1} avec son codeur magnétique : il '
                             'entraîne le réducteur harmonique CSF-5-30 de l’axe 3.',
                        'c': 'Pas de dents de fer devant l’aimant : pas de couple de détente, le mouvement reste doux aux faibles vitesses.',
                        'n': [['Couple nominal', '{M_N * 1000} mN·m'], ['Couple de démarrage', '{MH * 1000} mN·m'],
                              ['Vitesse nominale', '{n_N} tr/min'], ['Vitesse à vide', '{n0} tr/min'], ['Constante de couple', '{kM} mN·m/A'],
                              ['Inertie du rotor', '{J * 10000000} g·cm²'], ['Tension nominale', '{U_N} V'],
                              ['Masse (avec codeur)', '{(masse + m_enc) * 1000} g'], ['Codeur', '{n_traits} traits par tour'],
                              ['Roulements', '693 ZZ et 683 AZZ (NSK E126h, déduits)']],
                        'k': 'Choisi pour le CSF-5-30-2XH-F de l’axe 3 du Plan 3R : arbre φ3 dans l’alésage φ3 du générateur d’onde ; '
                             'couple nominal × 30 × rendement (55 %) ≈ couple nominal du CSF-5. Pas de frein au catalogue pour ce moteur ; '
                             'l’axe 3 est vertical.'},
        'fh_bride': {'t': 'Bride avant', 'cat': 'struct', 's': 'Centrage φ10, 6 × M2 sur φ17',
                     'r': 'Elle centre le moteur sur la plaque d’adaptation du réducteur et porte le roulement avant.',
                     'c': 'Le centrage φ10 se loge dans un alésage de la plaque ; six vis M2 serrent le moteur.'},
        'fh_carter': {'t': 'Carter', 'cat': 'struct', 's': 'Tube en acier inoxydable φ22',
                      'r': 'Le tube qui tient ensemble la culasse, le bobinage et les deux flasques.'},
        'fh_culasse': {'t': 'Culasse en tôles', 'cat': 'act', 's': 'Tube de tôles d’acier, sans encoches',
                       'r': 'Elle referme le chemin du flux de l’aimant autour du bobinage. Lisse à l’intérieur : il n’y a pas de dents.',
                       'c': 'Feuilletée pour limiter les courants de Foucault : elle voit tourner le champ de l’aimant.'},
        'fh_bobinage': {'t': 'Bobinage autoportant', 'cat': 'act', 's': 'Triphasé, sans fer (système FAULHABER)',
                        'r': 'Un cylindre de fil de cuivre collé, glissé dans l’entrefer entre l’aimant et la culasse : trois phases, '
                             'alimentées tour à tour par le variateur.',
                        'c': 'Sans dents de fer, l’aimant n’a aucune position préférée (pas de couple de détente) et l’inductance est faible.'},
        'fh_aimant': {'t': 'Aimant du rotor', 'cat': 'act', 's': 'Anneau NdFeB, 4 pôles',
                      'r': 'Un anneau de néodyme-fer-bore collé sur l’arbre, aimanté en quatre pôles nord et sud alternés.',
                      'c': 'Il suit le champ tournant créé par le bobinage : 2 paires de pôles, donc 2 périodes électriques par tour.'},
        'fh_rotor_bague': {'t': 'Bague d’extrémité du rotor', 'cat': 'struct', 's': 'Quatre encoches',
                           'r': 'Bague à l’avant de l’aimant ; ses encoches sont celles d’une bague d’équilibrage (fonction non décrite par '
                                'le fabricant).'},
        'fh_hall': {'t': 'Capteurs de Hall', 'cat': 'capteur', 's': '3 capteurs numériques',
                    'r': 'Trois capteurs au dos du bobinage lisent le passage des pôles de l’aimant.',
                    'c': 'Ils disent au variateur quelle phase alimenter (commutation) : 6 états par période électrique.'},
        'fh_flasque': {'t': 'Flasque arrière', 'cat': 'struct', 's': 'Porte le roulement 683',
                       'r': 'Il ferme le carter, tient le roulement arrière et son ressort ; une lumière laisse passer la nappe du moteur.'},
        'fh_ressort': {'t': 'Ressort de précharge', 'cat': 'struct', 's': 'Rondelle ondulée',
                       'r': 'Il pousse la bague extérieure du roulement arrière : les deux roulements sont chargés l’un contre l’autre, '
                            'l’arbre n’a plus de jeu axial.'},
        'fh_codeur': {'t': 'Codeur magnétique IE3-1024', 'cat': 'capteur', 's': '1 024 traits par tour, voies A, B, index',
                      'r': 'Un petit aimant au bout de l’arbre tourne devant un capteur angulaire soudé sur la carte.',
                      'c': 'Le capteur mesure la direction du champ de l’aimant et en tire deux signaux carrés décalés d’un quart de '
                           'période, plus un top par tour.'},
        'fh_capot': {'t': 'Boîtier du codeur', 'cat': 'struct', 's': 'φ22, couvercle à fenêtres',
                     'r': 'Un tube mince clipsé sur le flasque arrière et un couvercle moulé ferment le codeur ; les nappes sortent par '
                          'une fenêtre.'},
        'fh_nappe': {'t': 'Nappes', 'cat': 'energie', 's': 'Câbles plats au pas de 1,27 mm',
                     'r': 'Huit conducteurs pour le moteur (trois phases, alimentation et capteurs de Hall), six pour le codeur.'},
    }
    return {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'servo22', 'nom': NOM, 'titre': titre, 'fabricant': 'FAULHABER',
                     'reference': '2232 S 024 BX4 IE3-1024',
                     'type': 'micromoteur sans balais à 4 pôles, bobinage autoportant sans fer, codeur magnétique incrémental',
                     'demande': 'Micromoteur de l\'axe 3 du Plan 3R, avec le réducteur CSF-5-30-2XH-F (docs/NOMENCLATURES.md § 5.3 et § 6, '
                                'point 9) : φ ≲ 22, arbre compatible avec le générateur d\'onde φ3, codeur, frein si le fabricant en '
                                'propose un.'},
        'sources': SOURCES,
        'cotes': cotes(),
        'coherence': coh,
        'groupes': [{'nom': 'servo', 'parent': None, 'role': titre + ' (fixe)'},
                    {'nom': 'servo_rotor', 'parent': 'servo', 'role': 'rotor : tourne à la vitesse du moteur (rapport du réducteur)'}],
        'pieces': lp,
        'circuits': circuits(),
        'integration': {'titre': 'micromoteur', 'titre_de': 'le micromoteur', 'u': 5, 'ao': 8, 'lmin': 40, 'tourne': ['servo_rotor'],
                        'enveloppe': {'r': 'R_c', 'z': ['-L_a', 'L1 + L_cab']}, 'appui': 0},
        'fiches': fiches,
        'sous_ensembles': [
            {'id': 'stator', 't': 'Stator sans encoches', 'cat': 'act', 'pieces': ['stator', 'bobinage', 'stator_ecorche', 'bobinage_ecorche'],
             'r': 'Culasse lisse en tôles et bobinage autoportant de {e_bob} mm : pas de dents.'},
            {'id': 'rotor', 't': 'Rotor à aimant', 'cat': 'act', 'pieces': rotor,
             'r': 'Anneau NdFeB de φ{2 * r_rot} mm à 4 pôles sur l’arbre φ{d_a}.'},
            {'id': 'paliers', 't': 'Paliers', 'cat': 'struct', 'pieces': [n for n in noms if n.startswith('roulement_')],
             'r': 'Roulements 693 ZZ à l’avant, 683 AZZ à l’arrière, préchargés par une rondelle ondulée.'},
            {'id': 'codeur', 't': 'Codeur et capteurs de Hall', 'cat': 'capteur', 'pieces': [n for n in noms if n.startswith('codeur_')],
             'r': 'Codeur magnétique IE3-1024 à l’arrière ; trois capteurs de Hall au dos du bobinage pour la commutation.'},
            {'id': 'carter', 't': 'Carter et nappes', 'cat': 'struct',
             'pieces': ['bride', 'carter', 'flasque_arriere', 'capot_codeur', 'capot_codeur_dessus', 'cable_puissance', 'cable_codeur', 'cable_ames', 'carter_ecorche', 'capot_codeur_ecorche'],
             'r': 'Bride, carter inox, flasque arrière, boîtier du codeur ; deux nappes.'},
        ],
        'apercu': {
            'facteur_eclate': 2.0,
            'gros_plans': [
                {'z': '(z_fer0 + z_fer1) / 2', 'vues': [
                    {'nom': 'stator_coupe', 'cible': [0, 0, '(z_fer0 + z_fer1) / 2'], 'azimut': -90, 'elevation': 89, 'distance': 0.075,
                     'focale': 85}]},
                {'z': 'z_b1 - t_h / 2', 'vues': [
                    {'nom': 'hall_coupe', 'cible': [0, 0, 'z_b1'], 'azimut': -60, 'elevation': 60, 'distance': 0.075, 'focale': 85}]},
                {'z': 'z_mh1 - t_sm / 2', 'vues': [
                    {'nom': 'codeur_coupe', 'cible': [0, 0, 'z_mh1'], 'azimut': -60, 'elevation': 60, 'distance': 0.06, 'focale': 85}]},
            ],
            'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400], 'vues': [
                {'nom': 'coupe_detail', 'cible': [0, 0, '(L1 - L_a) / 2'], 'azimut': -90, 'elevation': 3, 'distance': 0.13, 'focale': 85},
                {'nom': 'coupe_avant', 'cible': [0, 0, 'e_bf'], 'azimut': -90, 'elevation': 3, 'distance': 0.06, 'focale': 85},
                {'nom': 'coupe_codeur', 'cible': [0, 0, '(z_fl0 + L1) / 2'], 'azimut': -90, 'elevation': 3, 'distance': 0.07, 'focale': 85}]}],
        },
        'controle': {
            'tolerance': 0.05,
            'boite': {'x_min': '-R_c', 'x_max': 'R_c', 'y_min': '-R_c', 'y_max': 'R_c', 'z_min': '-L_a', 'z_max': 'L1 + L_cab + L_dn'},
            'mesures': [
                {'piece': 'bride', 'rayon_max': 'R_c', 'z_min': '-h_p', 'z_max': 'e_bf'},
                {'piece': 'carter', 'rayon_max': 'R_c', 'z_min': 'e_rim', 'z_max': 'z_ct'},
                {'piece': 'arbre', 'z_min': '-L_a', 'z_max': 'z_ae', 'rayon_max': 'd_a / 2'},
                {'piece': 'capot_codeur', 'rayon_max': 'R_c', 'z_min': 'z_cod', 'z_max': 'z_cov'},
                {'piece': 'capot_codeur_dessus', 'rayon_max': 'r_cv', 'z_max': 'L1'},
                {'piece': 'aimant', 'composantes': 1, 'rayon_max': 'r_rot'},
                {'piece': 'stator', 'composantes': 1, 'rayon_max': 'r_ci'},
                {'piece': 'codeur_hall', 'composantes': 'n_h'},
                {'piece': 'roulement_avant_billes', 'composantes': 'Z_ra'},
                {'piece': 'roulement_arriere_billes', 'composantes': 'Z_rr'},
                {'piece': 'rotor_bague', 'composantes': 1},
            ],
            'masse': {'attendu': 'masse + m_enc', 'tol': 0.3, 'exclure': ['cable_puissance', 'cable_codeur', 'cable_ames'] + [n for n in noms if n.endswith('_ecorche')],
                      'note': 'masse publiée du moteur (65 g) et du codeur (13,5 g, « typ. ») ; nappes exclues (amorces) ; intérieur non '
                              'publié (épaisseurs, matières des flasques et du boîtier du codeur déduites)',
                      'masses_volumiques': {'acier': 'rho_inox', 'acier_rectifie': 'rho_acier', 'ressort': 'rho_acier', 'toles': 'rho_toles',
                                            'cuivre_emaille': 'rho_bob', 'aimant_n': 'rho_aim', 'aimant_s': 'rho_aim', 'alu': 'rho_alu',
                                            'laiton': 'rho_laiton', 'fr4': 'rho_pcb', 'epargne': 'rho_pcb', 'epargne_cuivre': 'rho_pcb', 'etain': 'rho_pcb', 'ceramique': 'rho_pcb', 'serigraphie': 'rho_pcb', 'puce': 'rho_pbt', 'plastique': 'rho_pvc'}},
            'contacts_serres': [[n, '*'] for n in noms if n.endswith('_ecorche')] + [['stator', 'carter'], ['bobinage', 'stator'], ['aimant', 'arbre'], ['cable_ames', 'cable_puissance'], ['cable_ames', 'cable_codeur'],
                                ['cable_ames', 'codeur_hall_soudures'], ['cable_ames', 'codeur_pattes']],
        },
        'budget': {'corde': 0.02, 'triangles': 120000, 'piece': 30000, 'site': {'triangles': 450000, 'piece': 110000}},
    }


def ecrire():
    chemin = os.path.join(SPECS, NOM + '.json')
    with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(fiche(), f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(chemin)


if __name__ == '__main__':
    ecrire()

"""Génère les fiches des servomoteurs FANUC βiS (outils/modeles/specs/servomoteur_fanuc_*.json) d'après le manuel du fabricant.

    py -3.12 outils/modeles/specs/generateurs/servo_fanuc_bis.py

Une variante = un modèle (β0.4/5000iS…) avec ou sans frein. Toutes les grandeurs sont des cotes nommées : celles du manuel FANUC
B-65302EN/01 (plans d'encombrement, fiches techniques, frein) et du catalogue NSK des roulements portent leur page ; les autres
sont « deduite », avec leur raisonnement (l'intérieur des βiS n'est pas publié). Repère du servomoteur de l'atelier
(servomoteur_ac, interieurs_proceduraux.py) : face d'appui de la bride en z = 0, arbre vers −z, corps vers +z ; connecteurs du côté
+y. Mêmes noms de pièces et de groupes que l'organe « servo » de l'atelier partout où la pièce existe (meca.js, fiches.js, insp.js).
"""
import json
import os

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
CONSULTE = '2026-12-09'

F1 = 'F1'      # FANUC B-65302EN/01
N1 = 'N1'      # NSK E126h
N2 = 'N2'      # NSK, page produit 6902

SOURCES = [
    {'id': F1, 'titre': 'FANUC AC Servo Motor βiS series, Descriptions : II-3 Outline drawings (fig. 3(a) à 3(i), p. 124 à 132), '
                        'II-2.2 Data sheet (p. 113 à 117), II-2.1 Common specifications (p. 110, roulement avant), I-6.1 Brake '
                        'specifications (p. 98), I-2.1.3 (p. 11, capot du codeur)',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-65302EN/01', 'consulte': CONSULTE,
     'note': 'manuel remis par FANUC à ses clients (pas de copie publique sur le site du fabricant) : cité par son numéro'},
    {'id': N1, 'titre': 'Extra Small Ball Bearings and Miniature Ball Bearings, CAT. No. E126h, tableau des roulements métriques '
                        '(série 60, 69), p. 19 du PDF',
     'editeur': 'NSK', 'nature': 'fabricant', 'url': 'https://www.nsk.com/common/data/ctrgPdf/bearings/e126h.pdf', 'consulte': CONSULTE},
    {'id': N2, 'titre': 'Roulement rigide à billes 6902 : dimensions, nombre et diamètre des billes',
     'editeur': 'NSK', 'nature': 'fabricant', 'url': 'https://www.nsk.com/engineering/6902-apn.html', 'consulte': CONSULTE},
]


def s(v, u, ou, src=F1):
    """Cote relevée : valeur (ou expression) + source + emplacement."""
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, pourquoi):
    """Cote déduite : valeur (ou expression) + justification."""
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': pourquoi}


# ---------------------------------------------------------------------------------------------------------------------------
# Variantes (bride de 60 : fig. 3(d) sans frein p. 127, fig. 3(e) avec frein p. 128)
V60 = {
    'b04is': dict(bride=60, modele='β0.4/5000iS', spec='A06B-0114-B□0□', frein=False, A=75, B=65, C=34.5, Af=101.5, masse=0.8, Jm=0.00001,
                  p_ds=115, Ts=0.4, Tmax=1, Pr=0.13, Kt=0.112, cle='servo60',
                  robots='SR-3iA J1 (déduit : β0.4iS sans frein, docs/NOMENCLATURES.md § 3.2)'),
    'b05is_frein': dict(bride=60, modele='β0.5/5000iS', spec='A06B-0115-B□0□', frein=True, A=116, B=106, C=75.5, Asf=89.5, masse=1.4,
                        Jm=0.000027, p_ds=116, Ts=0.65, Tmax=2.5, Pr=0.2, Kt=0.223, cle='servo60f',
                        robots='LR Mate 200iD J2 (déduit : β0.5iS avec frein, docs/NOMENCLATURES.md § 2.2)'),
    # β0.4iS avec frein : A = 101,5 est publié (colonne « with brake » du tableau) ; B, C, la masse et l'inertie sont ceux du β0.4iS sans frein plus ce que le frein
    # ajoute (26,5 mm, 0,4 kg, 0,000009 kg·m² : I-6.1, p. 98), d'où « calcule » : ces cotes sont notées déduites dans la fiche.
    'b04is_frein': dict(bride=60, modele='β0.4/5000iS', spec='A06B-0114-B□0□', frein=True, A=101.5, B=91.5, C=61, Asf=75, masse=1.2,
                        Jm=0.000019, p_ds=115, Ts=0.4, Tmax=1, Pr=0.13, Kt=0.112, cle='servo60f4', calcule=True,
                        robots='LR Mate 200iD J1 (déduit : β0.4iS avec frein, docs/NOMENCLATURES.md § 2.2 ; 101,5 de long, tient dans le socle)'),
}


def ext_60(v):
    """Cotes propres à la bride □60 : plans fig. 3(d), 3(e), 3(i), roulements 6902 / 606, frein à l'avant."""
    fig = 'fig. 3(e) « with brake », p. 128' if v['frein'] else 'fig. 3(d), p. 127'
    C = {
        # ----- extérieur (plan coté) -----
        'c_b': s(60, 'mm', f'{fig}, vue de face : bride carrée □60'),
        'D_coin': s(80, 'mm', f'{fig}, vue de face : φ80, cercle des coins abattus de la bride'),
        'r_coin': s('D_coin / 2', 'mm', 'rayon du cercle des coins abattus (φ80)'),
        'n_t': s(4, '-', f'{fig} : « 4-φ5.5 ON φ70 D.B.C. »'),
        'd_t': s(5.5, 'mm', f'{fig} : trous φ5,5 de la bride'),
        'P_t': s(70, 'mm', f'{fig} : cercle des trous φ70'),
        'a_t': s(45, 'deg', f'{fig}, vue de face : trous à 45° (dans les coins)'),
        'D_c': s(50, 'mm', f'{fig} : centrage φ50 (0 / −0,025)'),
        'L_c': s(3, 'mm', f'{fig}, vue de côté : saillie du centrage, 3'),
        'e_ep': s(0.5, 'mm', f'{fig}, vue de côté : saillie de 0,5 au-delà du centrage, autour de l\'arbre'),
        'e_b': s(6, 'mm', f'{fig}, vue de côté : épaisseur de la bride, 6'),
        'd_a': s(9, 'mm', f'{fig}, détail de l\'arbre « β0.4iS, β0.5iS » : φ9 (0 / −0,009)'),
        'L_a': s(25, 'mm', f'{fig}, même détail : longueur de l\'arbre depuis la face d\'appui, 25'),
        'A': s(v['A'], 'mm', f'{fig}, tableau : A du {v["modele"]} (longueur hors arbre, de la face d\'appui à l\'arrière)'),
        'B': (d(v['B'], 'mm', f'axe du connecteur du codeur : B du {v["modele"]} sans frein (fig. 3(d), p. 127) plus les 26,5 du frein')
              if v.get('calcule') else s(v['B'], 'mm', f'{fig}, tableau : B du {v["modele"]} (axe du connecteur du codeur)')),
        'C': (d(v['C'], 'mm', f'axe du connecteur de puissance : C du {v["modele"]} sans frein (fig. 3(d), p. 127) plus les 26,5 du frein')
              if v.get('calcule') else s(v['C'], 'mm', f'{fig}, tableau : C du {v["modele"]} (axe du connecteur de puissance)')),
        'R_pw': s(37.6, 'mm', f'{fig}, vue de côté : 37,6 de l\'axe à la face du connecteur de puissance'),
        'W_pw': s(15.8, 'mm', f'{fig}, vue de côté : largeur 15,8 du connecteur de puissance le long de l\'axe'),
        'R_cod': s(37.7, 'mm', f'{fig}, vue de côté : 37,7 de l\'axe au connecteur du codeur'),
        'D_cod': s(16.8, 'mm', f'{fig}, vue de côté : φ16,8 du connecteur du codeur'),
        'T_cod': s(30.9, 'mm', f'{fig}, vue arrière : 30,9, largeur de l\'embase du connecteur du codeur'),
        'R_fpw': s(63.8, 'mm', 'fig. 3(i) « engaged with the connector (straight type) », p. 132 : fiche de puissance à 63,8 de l\'axe'),
        'D_fpw': s(17.8, 'mm', 'fig. 3(i), p. 132 : φ17,8 de la fiche de puissance'),
        'R_fcod': s(81, 'mm', 'fig. 3(i), p. 132 : « Max. 81 », fiche du codeur depuis l\'axe'),
        'D_fcod': s(18.8, 'mm', 'fig. 3(i), p. 132 : φ18,8 de la fiche du codeur'),
        'J_p': s(0.00001, 'kg·m²', 'Data sheet A06B-0114, p. 115 : Rotor Inertia du β0.4/5000iS'),
        'J_g': s(0.000018, 'kg·m²', 'Data sheet A06B-0115, p. 116 : Rotor Inertia du β0.5/5000iS'),
        'A_p': s(75, 'mm', 'fig. 3(d), p. 127, tableau : A du β0.4iS'),
        'A_g': s(89.5, 'mm', 'fig. 3(d), p. 127, tableau : A du β0.5iS'),
        'B_g': s(79.5, 'mm', 'fig. 3(d), p. 127, tableau : B du β0.5iS'),
        'F_rad': s(196, 'N', 'II-2.1, p. 110 : charge radiale admissible des β0.4 à β1iS'),
        # ----- roulements (référence du roulement avant publiée par FANUC) -----
        'd_ra': s(15, 'mm', 'roulement avant 6902 (FANUC II-2.1, p. 110, « Front bearing (reference) ») : alésage 15', N2),
        'D_ra': s(28, 'mm', '6902 : diamètre extérieur 28', N2),
        'B_ra': s(7, 'mm', '6902 : largeur 7', N2),
        'Z_ra': s(10, '-', '6902 : 10 billes', N2),
        'Dw_ra': s(3.969, 'mm', '6902 : billes de 3,969 (5/32 in)', N2),
        'd_rr': s(6, 'mm', 'tableau p. 19, ligne 606 : d = 6', N1),
        'D_rr': s(17, 'mm', 'tableau p. 19, ligne 606 : D = 17', N1),
        'B_rr': s(6, 'mm', 'tableau p. 19, ligne 606 : B = 6', N1),
        'Z_rr': d(7, '-', 'nombre de billes du 606 non publié dans le tableau : 7, comme le 608 de même série (page produit NSK 608)'),
        'Dw_rr': d(3.175, 'mm', 'bille du 606 non publiée : 1/8 in ≈ 0,3 (D − d) = 3,3, la bille normalisée la plus proche'),
        # ----- déduites : enveloppe -----
        'L_arr': d(29.5, 'mm', 'longueur du capot du codeur, mesurée à l\'échelle sur la vue de côté des fig. 3(d) et 3(e) (trait de '
                               'joint) : 29,5 ± 0,5 ; elle ne change pas d\'un modèle à l\'autre (A − B = 10 et A − C = 40,5 pour les trois)'),
        'r_p': d(5.6, 'mm', 'dégagements des coins pour les vis de fixation (vues de côté : traits à 10,7 du bord) : 10,7 − (30 − 35/√2) = 5,45 '
                            'mesuré ; 5,6 retenu (à 0,15 près de la mesure) pour que le dégagement emporte tout le pan coupé (sommets à 5,56 '
                            'de l\'axe de la vis) sans laisser de lame de 0,2 mm sur les plats'),
        'R_al': d(27, 'mm', 'alésage du carter = diamètre extérieur du stator : 3 de paroi sur les plats, 2,5 au droit des dégagements (35 − 5,5 − 27)'),
        'D_ep': d(15, 'mm', 'saillie de 0,5 autour de l\'arbre mesurée sur la vue de côté (fig. 3(d)) : φ15 ; c\'est la face du joint à lèvre'),
        # ----- déduites : connecteurs et capot -----
        'L_pw': d(24, 'mm', 'longueur transversale de l\'embase de puissance : proportions de la face dessinée en « pin arrangement of '
                            'power connector » (fig. 3(d)), 15,8 de large'),
        'r_pw': d(3, 'mm', 'arrondi des bouts de l\'embase de puissance (figure « pin arrangement »)'),
        'l_bc': d(19, 'mm', 'longueur de l\'embase du codeur le long de l\'axe (vue de côté)'),
        'e_bc': d(1.5, 'mm', 'épaisseur de l\'embase du codeur'),
        'x_vc': d(16.4, 'mm', 'vis du capot (4 vis M3 à tête hexagonale, p. 11) : position mesurée sur la vue arrière, ±16,4'),
        'y_vc': d(25.2, 'mm', 'vis du capot : ±25,2 (vue arrière)'),
        'M_vc': s(3, 'mm', 'I-2.1.3, p. 11 : « Four hexagon head bolts M3 »'),
        's_vc': d(5.5, 'mm', 'cote sur plats d\'une tête hexagonale M3 (ISO 4017)'),
        'k_vc': d(2, 'mm', 'hauteur de tête M3 (ISO 4017)'),
        'L_vc': d(35, 'mm', 'longueur des vis du capot : traversent le capot (29,5) et prennent 7,7 dans le carter'),
        'p_lam': d(2.5, 'mm', 'profondeur des lamages des têtes de vis du capot'),
        'D_lam': d(7, 'mm', 'diamètre des lamages (6,35 sur angles de la tête + jeu)'),
        'L_pl': d(44, 'mm', 'cartouche FANUC de la vue arrière : 44 de long, mesuré'),
        'l_pl': d(10.3, 'mm', 'cartouche FANUC : 10,3 de large, mesuré'),
        'y_pl': d(-8, 'mm', 'cartouche FANUC : axe à 8 de l\'axe du moteur, du côté opposé aux connecteurs (vue arrière)'),
        'e_pl': d(0.3, 'mm', 'cartouche encastré de 0,3'),
        'r_pl': d(2, 'mm', 'arrondi du cartouche'),
        # fiches de câble (droites, fig. 3(i)) : silhouettes mesurées sur la figure
        'k_f': d(0.6, '-', 'part de la longueur d\'une fiche au plein diamètre (corps), le reste étant le serre-câble (fig. 3(i))'),
        'r_scl': d(5.5, 'mm', 'rayon du serre-câble des fiches (fig. 3(i))'),
        'k_n': d(0.32, '-', 'part de la fiche du codeur occupée par l\'écrou d\'accouplement moleté (fig. 3(i))'),
        'r_fcb': d(6.5, 'mm', 'rayon du corps de la fiche du codeur, derrière l\'écrou (fig. 3(i))'),
        'w_fen': d(10, 'mm', 'fenêtre de passage des fils sous une embase (dans la paroi)'),
        'h_fen': d(7, 'mm', 'hauteur de la fenêtre de passage des fils'),
        'r_env': s('r_coin', 'mm', 'enveloppe radiale : cercle des coins abattus'),
        'r_mfi': d('d_ra / 2', 'mm', 'alésage du moyeu du frein : le frein est à l\'avant, sur la portée du roulement avant'),
        'z_st1': d('A - L_arr', 'mm', 'fin du carter du stator : début du capot du codeur'),
        'z_fl': d('z_st1', 'mm', 'face arrière du flasque (logé dans le carter) : celle du carter'),
        'z_cap': d('z_st1', 'mm', 'le capot du codeur commence derrière le carter du stator'),
        'R_ci': d('R_al', 'mm', 'rayon intérieur du capot du codeur : celui de l\'alésage du carter'),
    }
    if v['frein']:
        C.update({
            'A_sf': s(v['Asf'], 'mm', f'fig. 3(d), p. 127, tableau : A du {v["modele"]} sans frein'),
            'L_frein': s('A - A_sf', 'mm', 'A avec frein (fig. 3(e)) − A sans frein (fig. 3(d)) : le frein ajoute 26,5 pour les trois modèles'),
            'z_cfr': s(14, 'mm', 'fig. 3(e), p. 128 : axe du connecteur du frein à 14 de la face d\'appui'),
            'R_cfr': s(38.2, 'mm', 'fig. 3(e) : 38,2 de l\'axe à la face du connecteur du frein'),
            'W_cfr': s(15.8, 'mm', 'fig. 3(e) : largeur 15,8 du connecteur du frein'),
            'R_ffr': s(64.4, 'mm', 'fig. 3(i), p. 132 : fiche du frein à 64,4 de l\'axe'),
            'T_fr': s(0.65, 'N·m', 'I-6.1, p. 98 : Brake torque des β0.4iS et β0.5iS'),
            'J_fr': s(0.000009, 'kg·m²', 'I-6.1, p. 98 : Inertia increase'),
            'm_fr': s(0.4, 'kg', 'I-6.1, p. 98 : Weight increase (approx.)'),
            'P_fr': s(12, '-', 'I-6.1, p. 98 : 12 W sous 24 V c.c., 0,5 A'),
            'z_st0': d('e_b + L_frein', 'mm', 'le frein occupe la tranche [e_b, e_b + L_frein] derrière la bride (connecteur du frein à 14)'),
            'k_lip': d('e_b + e_lip', 'mm', 'face de la lèvre du carter du frein (contre-face des garnitures)'),
            'z_fr0': d('e_b', 'mm', 'le carter du frein commence derrière la bride'),
            'z_fr1': d('z_st0', 'mm', 'et finit où commence le carter du stator'),
        })
    else:
        C['z_st0'] = d('e_b', 'mm', 'sans frein, le carter du stator commence derrière la bride')
    return C


def cotes(v):
    """Cotes communes aux βiS ; celles de la bride viennent de ext_60 / ext_40 (appliquées en dernier)."""
    C = {
        # ----- fiches techniques -----
        'masse': (d(v['masse'], 'kg', f'Data sheet {v["spec"]}, p. {v["p_ds"]} : Weight sans frein, plus ce que le frein ajoute (I-6.1, p. 98)')
              if v.get('calcule') else s(v['masse'], 'kg', f'Data sheet {v["spec"]}, p. {v["p_ds"]} : Weight' + (' (with Brake)' if v['frein'] else ''))),
        'Jm': (d(v['Jm'], 'kg·m²', f'Data sheet {v["spec"]}, p. {v["p_ds"]} : Rotor Inertia sans frein, plus ce que le frein ajoute (I-6.1, p. 98)')
              if v.get('calcule') else s(v['Jm'], 'kg·m²', f'Data sheet {v["spec"]}, p. {v["p_ds"]} : Rotor Inertia' + (' (with Brake)' if v['frein'] else ''))),
        'Ts': s(v['Ts'], 'N·m', f'Data sheet p. {v["p_ds"]} : Stall Torque'),
        'Tmax': s(v['Tmax'], 'N·m', f'Data sheet p. {v["p_ds"]} : Maximum Torque'),
        'Kt': s(v['Kt'], '-', f'Data sheet p. {v["p_ds"]} : Torque constant (N·m/A eff.)'),
        'N_max': s(5000, 'tr/min', f'Data sheet p. {v["p_ds"]} : Maximum Speed'),
        'e_sh': d(0.5, 'mm', 'épaulement de la bride devant le roulement avant'),
        'e_moy': d(2.5, 'mm', 'paroi des logements de roulement (bride, flasque)'),
        'e_fl': d(4, 'mm', 'épaisseur du flasque arrière'),
        'h_bfl': d(3, 'mm', 'saillie du logement du roulement arrière vers le codeur'),
        'e_cap': d(3, 'mm', 'épaisseur du fond du capot du codeur (plastique PBT+PC GF30, p. 11)'),
        'j_ax': d(0.8, 'mm', 'jeu axial entre têtes de bobines et paliers'),
        'eps_o': d(0.5, 'mm', 'dépassement des outils de perçage dans l\'alésage (booléens sûrs)'),
        # ----- déduites : moteur -----
        'rho_rot': d(7.6, 'g/cm³', 'masse volumique moyenne du rotor (arbre et culasse en acier 7,85, aimants NdFeB 7,5)'),
        'dJdL': s('(J_g - J_p) / (A_g - A_p)', 'kg·m²/mm', 'inertie ajoutée par mm de longueur entre le β0.4iS et le β0.5iS (p. 115-116 et '
                                                          'fig. 3(d)) : seul le paquet de tôles et le rotor s\'allongent'),
        'r_rot': d('1000 * sqrt(sqrt(2 * dJdL / (pi * rho_rot)))', 'mm',
                   'rayon du rotor tiré de l\'inertie par mm : J/L = ½ π ρ r⁴ (cylindre plein) donne r = 14,7'),
        'J_sans_frein': (s('Jm - J_fr', 'kg·m²', 'Jm avec frein moins l\'inertie ajoutée par le frein (I-6.1, p. 98)')
                         if v['frein'] else s('Jm', 'kg·m²', 'Jm sans frein')),
        'dJa': d('pi / 2 * rho_acier * (d_ra / 2 / 1000) ** 2 * (d_ra / 2 / 1000) ** 2', 'kg·m²/mm',
                 'inertie de l\'arbre par mm de longueur (φd_ra, acier) : ½ π ρ r⁴'),
        'J_disq': d('pi / 2 * rho_verre * (r_cd / 1000) ** 2 * (r_cd / 1000) ** 2 * t_cd', 'kg·m²', 'inertie du disque de verre du codeur'),
        'L_arb': d('L_a + z_ae', 'mm', 'longueur totale de l\'arbre (comptée au diamètre des portées, par excès)'),
        'L_fer': d('(J_sans_frein - J_disq - dJa * L_arb) / (dJdL - dJa)', 'mm',
                   'longueur du paquet de tôles et des aimants : l\'inertie du catalogue (sans frein) moins celles de l\'arbre et du disque '
                   'du codeur, portée par le cylindre du rotor de rayon r_rot'),
        'Z_enc': d(12, '-', 'nombre d\'encoches non publié : 12 encoches et 8 pôles, bobinage concentré (une bobine par dent), comme le '
                            'servomoteur de l\'atelier (INSP_SUBS.servo) ; « optimized magnetic pole structure », I-1.1 p. 4'),
        'n_pp': d(4, '-', '4 paires de pôles (8 aimants), associées aux 12 encoches'),
        'a_pole': d('180 / n_pp', 'deg', 'pas des aimants (360° / 8)'),
        'tau_e': d('180 / Z_enc', 'deg', 'demi-pas d\'encoche'),
        'g_e': d(0.4, 'mm', 'entrefer mécanique entre aimants et becs des dents (petits servomoteurs à aimants : 0,3 à 0,5)'),
        'e_aim': d(2.5, 'mm', 'épaisseur des aimants en tuiles'),
        'a_aim': d(40, 'deg', 'ouverture d\'un aimant (5° de séparation sur un pas de 45°)'),
        'r_cul': d('r_rot - e_aim', 'mm', 'rayon extérieur de la culasse du rotor (sous les aimants)'),
        'r_si': d('r_rot + g_e', 'mm', 'alésage du stator'),
        'e_cul_st': d(4.2, 'mm', 'épaisseur de la culasse du stator'),
        'r_fond': d('R_al - e_cul_st', 'mm', 'rayon du fond des encoches'),
        'w_d': d(4.4, 'mm', 'largeur des dents (flux : ≈ la moitié de l\'épaisseur de culasse × 2 pour 8 pôles sur 12 dents)'),
        'b_o': d(1.8, 'mm', 'ouverture d\'encoche (encoches semi-fermées)'),
        'h_bec': d(0.7, 'mm', 'épaisseur du bec de dent à l\'ouverture'),
        'h_chf': d(0.9, 'mm', 'pente du bec vers le flanc de la dent'),
        'r_bec': d('r_si + h_bec', 'mm', 'rayon du dos des becs'),
        't_f': d('sqrt(r_fond ** 2 - (w_d / 2) ** 2)', 'mm', 'distance, le long de l\'axe de la dent, où son flanc rejoint le fond d\'encoche'),
        'th_f': d('tau_e - degrees(atan(w_d / 2 / t_f))', 'deg', 'angle du coin du fond d\'encoche'),
        'e_bob': d(1.8, 'mm', 'épaisseur d\'une bobine de chaque côté de la dent (les deux bobines d\'une encoche ne se touchent pas)'),
        'j_b': d(0.15, 'mm', 'isolant entre bobine et tôles'),
        'x_b0': d('r_bec + h_chf + j_b', 'mm', 'début radial de la bobine, derrière le bec'),
        'x_b1': d('sqrt(r_fond ** 2 - (w_d / 2 + e_bob) ** 2) - j_b', 'mm', 'fin radiale de la bobine, contre le fond d\'encoche'),
        'h_tb': d(4, 'mm', 'saillie des têtes de bobines (bobinage concentré : têtes courtes)'),
        'r_tb': d(1.2, 'mm', 'arrondi des têtes de bobines'),
        'ch_a': d(0.5, 'mm', 'chanfreins de l\'arbre'),
        # ----- déduites : codeur (« Pulsecoder », non décrit) -----
        'r_cd': d(19, 'mm', 'rayon du disque du codeur'),
        't_cd': d(1, 'mm', 'épaisseur du disque de verre'),
        'r_cm': d(6, 'mm', 'rayon du moyeu du disque'),
        'h_cm': d(5.5, 'mm', 'hauteur du moyeu du disque'),
        'e_pcb': d(1.6, 'mm', 'épaisseur de la carte (circuit imprimé courant)'),
        'r_pcb': d(25, 'mm', 'rayon de la carte du codeur'),
        # roulements : gorges
        'k_g': d(0.52, '-', 'rayon de gorge des roulements rigides : 0,52 Dw (valeur usuelle des chemins de roulement)'),
        'k_ep': d(0.32, '-', 'hauteur des épaulements : 0,32 Dw sous le centre de la bille'),
        'k_cg': d(0.7, '-', 'largeur de la cage : 0,7 Dw'),
        'j_cg': d(0.1, 'mm', 'jeu des alvéoles de la cage autour des billes'),
        'w_pst': d(4.5, 'mm', 'largeur radiale des pistes gravées, de la tête et du réticule du codeur'),
        't_cg': d(0.5, 'mm', 'épaisseur de la cage en tôle'),
        'ch_r': d(0.3, 'mm', 'arrondis des bagues (r min 0,3 du tableau NSK)'),
        'rho_alu': d(2.7, 'g/cm³', 'aluminium (carter, bride, flasque)'),
        'rho_acier': d(7.85, 'g/cm³', 'acier au carbone (arbre, visserie, frein)'),
        'rho_toles': d(7.65, 'g/cm³', 'tôles magnétiques au silicium'),
        'rho_cu': d(8.9, 'g/cm³', 'cuivre des bobinages (émail négligé)'),
        'rho_aim': d(7.5, 'g/cm³', 'aimants NdFeB'),
        'rho_pbt': d(1.55, 'g/cm³', 'PBT+PC chargé de 30 % de verre (p. 11)'),
        'rho_pcb': d(1.85, 'g/cm³', 'circuit imprimé verre-époxy'),
        'rho_verre': d(2.5, 'g/cm³', 'verre du disque'),
        'rho_frot': d(2, 'g/cm³', 'garniture de friction'),
        'rho_cao': d(1.2, 'g/cm³', 'élastomère du joint'),
    }
    if v['frein']:
        C.update({
            'r_lip': d(17.5, 'mm', 'alésage de la lèvre du carter du frein (face d\'appui des garnitures)'),
            'e_lip': d(2.5, 'mm', 'épaisseur de la lèvre du carter du frein'),
            'r_dq': d(23, 'mm', 'rayon du disque du frein : 23, sous les colonnettes ; recoupé par l\'inertie publiée du frein (cohérence)'),
            'r_dqi': d(10.8, 'mm', 'alésage cannelé du disque (jeu de 0,3 sur le moyeu)'),
            't_dq': d(2.4, 'mm', 'épaisseur du disque porte-garnitures : celle qui redonne, avec les garnitures et le moyeu, l\'inertie '
                                 'ajoutée par le frein publiée par FANUC (9 × 10⁻⁶ kg·m², p. 98)'),
            't_gar': d(0.6, 'mm', 'épaisseur des garnitures'),
            'r_moy': d(10.5, 'mm', 'rayon du moyeu cannelé du frein'),
            'L_moy': d(4.5, 'mm', 'longueur du moyeu du frein'),
            'r_arm': d(15, 'mm', 'alésage de l\'armature'),
            't_arm': d(3, 'mm', 'épaisseur de l\'armature'),
            'e_air': d(0.2, 'mm', 'entrefer du frein (armature plaquée sur le disque, bobine hors tension)'),
            'L_ea': d(13, 'mm', 'longueur de la culasse de l\'électroaimant (le reste de la tranche du frein passe les fils)'),
            'r_eai': d(12, 'mm', 'alésage de la culasse de l\'électroaimant'),
            'r_bi': d(17.5, 'mm', 'rayon intérieur de la gorge de la bobine'),
            'r_bo': d(22.5, 'mm', 'rayon extérieur de la gorge de la bobine'),
            'p_bob': d(8, 'mm', 'profondeur de la gorge de la bobine'),
            'n_res': d(6, '-', 'six ressorts de pression'),
            'r_res': d(14.75, 'mm', 'cercle des ressorts, dans le pôle intérieur (12 à 17,5)'),
            'R_res': d(1.4, 'mm', 'rayon moyen d\'un ressort'),
            'f_res': d(0.4, 'mm', 'rayon du fil des ressorts'),
            'pas_res': d(1.3, 'mm', 'pas des ressorts'),
            'p_res': d(6, 'mm', 'profondeur des puits des ressorts'),
            'n_col': d(3, '-', 'trois colonnettes de guidage de l\'armature'),
            'r_col': d(25, 'mm', 'cercle des colonnettes, au-delà du disque'),
            'd_col': d(3, 'mm', 'diamètre des colonnettes'),
            'w_dk': d(0.3, 'mm', 'jeu radial du disque sous les colonnettes'),
        })
    # positions communes
    C.update({
        'z_bav': d('e_sh + B_ra + e_sh', 'mm', 'fond du logement du roulement avant (bossage de la bride)'),
        'z_av': d('max(z_bav, z_st0) + j_ax', 'mm', 'première cote libre pour les têtes de bobines avant'),
        'z_ar': d('z_fl - e_fl - j_ax', 'mm', 'dernière cote libre avant le flasque arrière'),
        'z_fer0': d('(z_av + z_ar - L_fer) / 2', 'mm', 'paquet de tôles centré entre les paliers'),
        'z_fer1': d('z_fer0 + L_fer', 'mm', 'fin du paquet de tôles'),
        'z_rr0': d('z_fl + h_bfl - B_rr', 'mm', 'face avant du roulement arrière'),
        'z_ae': d('z_cap + h_bfl + h_cm + e_sh', 'mm', 'bout de l\'arbre, sous le moyeu du disque du codeur'),
        'z_cd': d('z_cap + h_bfl + e_sh + h_cm - t_cd', 'mm', 'face avant du disque du codeur'),
        'z_pcb': d('z_cd + t_cd + h_tc', 'mm', 'face avant de la carte du codeur (sur l\'étrier de la tête)'),
        'h_tc': d(4.5, 'mm', 'hauteur de l\'étrier de la tête au-dessus du disque'),
        'r_shr': d('D_rr / 2 - e_sh - e_sh', 'mm', 'épaulement du logement du roulement arrière (1 sous l\'alésage)'),
        'r_sh': d('D_ra / 2 - e_sh - e_sh', 'mm', 'épaulement de la bride devant le roulement avant'),
        'r_epc': d(23, 'mm', 'épaulement du carter où bute la culasse du stator (au-dessus du fond des encoches, au-delà des têtes de bobines)'),
        'r_sar': d(4.5, 'mm', 'épaulement de l\'arbre derrière le rotor : appuie la seule bague intérieure du 606 (gorge à 4,7)'),
        'z_sar': d('z_fer1 + h_tb', 'mm', 'l\'arbre passe de φd_ra à φ2 r_sar après les têtes de bobines arrière'),
        'J_calc': d('pi / 2 * rho_rot * (r_rot / 1000) ** 2 * (r_rot / 1000) ** 2 * L_fer + dJa * (L_arb - L_fer) + J_disq', 'kg·m²',
                    'inertie recalculée pièce par pièce : rotor, arbre hors rotor, disque du codeur'),
        'J_cyl': d('pi / 2 * rho_rot * (r_rot / 1000) ** 2 * (r_rot / 1000) ** 2 * (A_g - A_p)', 'kg·m²',
                   'inertie de 14,5 mm de rotor (allongement du β0.4iS au β0.5iS)'),
    })
    C.update(EXT[v['bride']](v))
    return C


def bague(pref, grp, d_, D_, B_, Z_, Dw_, z0, fiche_ext, fiche_int):
    """Roulement rigide à billes (bagues avec gorges, billes, cage), mêmes noms que l'organe de l'atelier (roulement_avant_…)."""
    dm, rg, zc = f'({d_} + {D_}) / 2 / 2', f'k_g * {Dw_}', f'({z0}) + {B_} / 2'
    ris, ros = f'{dm} - k_ep * {Dw_}', f'{dm} + k_ep * {Dw_}'
    phi = f'degrees(acos(k_ep / k_g))'
    ext = {'nom': f'{pref}_bague_ext', 'groupe': grp, 'matiere': 'acier_rectifie',
           'matiere_source': {'deduite': 'acier à roulement, pistes rectifiées (roulement rigide à billes du commerce)'},
           'role': f'roulement {{{D_}}} × {{{B_}}} : bague extérieure', 'animation': 'fixe', 'fiche': fiche_ext,
           'construction': [{'revolution': {'profil': [
               [ros, z0], [f'{D_} / 2', z0, {'conge': 'ch_r'}], [f'{D_} / 2', f'{z0} + {B_}', {'conge': 'ch_r'}], [ros, f'{z0} + {B_}'],
               {'arc': {'centre': [dm, zc], 'rayon': rg, 'de': phi, 'a': f'-{phi}'}}]}}]}
    int_ = {'nom': f'{pref}_bague_int', 'groupe': grp, 'matiere': 'acier_rectifie',
            'matiere_source': {'deduite': 'acier à roulement, pistes rectifiées'},
            'role': f'roulement : bague intérieure (alésage {{{d_}}})', 'animation': 'fixe', 'fiche': fiche_int,
            'construction': [{'revolution': {'profil': [
                [f'{d_} / 2', z0, {'conge': 'ch_r'}], [ris, z0],
                {'arc': {'centre': [dm, zc], 'rayon': rg, 'de': f'180 + {phi}', 'a': f'180 - {phi}'}},
                [ris, f'{z0} + {B_}'], [f'{d_} / 2', f'{z0} + {B_}', {'conge': 'ch_r'}]]}}]}
    billes = {'nom': f'{pref}_billes', 'groupe': grp, 'matiere': 'acier_rectifie',
              'matiere_source': {'deduite': 'billes en acier à roulement'},
              'role': f'roulement : {{{Z_}}} billes de φ{{{Dw_}}}', 'animation': 'fixe', 'fiche': 'roulement_billes',
              'construction': [{'motif': {'forme': {'sphere': {'r': f'{Dw_} / 2'}}, 'nombre': Z_, 'rayon': dm, 'z': zc}}]}
    cage = {'nom': f'{pref}_cage', 'groupe': grp, 'matiere': 'acier',
            'matiere_source': {'deduite': 'cage en tôle d\'acier emboutie (roulements rigides de série)'},
            'role': 'roulement : cage (tient l\'écart entre les billes)', 'animation': 'fixe', 'fiche': 'roulement_billes',
            'construction': [
                {'revolution': {'profil': [[f'{dm} - t_cg / 2', f'{zc} - k_cg * {Dw_} / 2'], [f'{dm} + t_cg / 2', f'{zc} - k_cg * {Dw_} / 2'],
                                           [f'{dm} + t_cg / 2', f'{zc} + k_cg * {Dw_} / 2'], [f'{dm} - t_cg / 2', f'{zc} + k_cg * {Dw_} / 2']]}},
                {'percer': [{'motif': {'forme': {'sphere': {'r': f'{Dw_} / 2 + j_cg'}}, 'nombre': Z_, 'rayon': dm, 'z': zc}}]}]}
    return [ext, int_, billes, cage]


def octogone():
    """Carré c_b aux coins abattus sur le cercle r_coin (contour de la bride et du corps)."""
    k = 'r_coin * sqrt(2) - c_b / 2'
    h = 'c_b / 2'
    return {'polygone': [[h, f'-({k})'], [h, k], [k, h], [f'-({k})', h], [f'-{h}', k], [f'-{h}', f'-({k})'], [f'-({k})', f'-{h}'], [k, f'-{h}']]}


def poches(z0, z1):
    """Dégagements des coins (vis de fixation) : 4 cylindres r_p sur le cercle P_t."""
    return {'motif': {'forme': {'cylindre': {'r': 'r_p', 'z': [f'{z0} - eps_o', f'{z1} + eps_o']}}, 'nombre': 'n_t', 'rayon': 'P_t / 2',
                      'depart': 'a_t', 'tourner': False}}


def corps(z0, z1):
    return {'prisme': {'contours': [octogone()], 'couches': [{'z': z0}, {'z': z1}]}}


def fenetre(zc):
    return {'boite': {'x': ['-w_fen / 2', 'w_fen / 2'], 'y': ['R_al - eps_o', 'c_b / 2 + eps_o'], 'z': [f'{zc} - h_fen / 2', f'{zc} + h_fen / 2']}}


def embase_rect(nom, zc, R, W, role, fiche):
    """Embase rectangulaire à bouts arrondis (puissance, frein) sur la face +y du corps, de c_b/2 à R."""
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'boîtier de connecteur en thermoplastique noir (connecteurs du commerce cités par FANUC, I-4)'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': fiche, 'carter': True,
            'construction': [{'prisme': {'axe': 'y', 'contours': [{'polygone': [
                ['-L_pw / 2', f'{zc} - {W} / 2', {'conge': 'r_pw'}], ['L_pw / 2', f'{zc} - {W} / 2', {'conge': 'r_pw'}],
                ['L_pw / 2', f'{zc} + {W} / 2', {'conge': 'r_pw'}], ['-L_pw / 2', f'{zc} + {W} / 2', {'conge': 'r_pw'}]]}],
                'couches': [{'z': f'-{R}'}, {'z': '-c_b / 2'}]}}]}


def fiche_cable(nom, zc, R0, R1, D, role, codeur=False):
    """Fiche de câble droite engagée (fig. 3(i)) : de la face de l'embase (R0) à R1, le long de +y."""
    L = f'({R1} - {R0})'
    if codeur:
        prof = [[0, 0], [f'{D} / 2', 0], [f'{D} / 2', f'k_n * {L}'], ['r_fcb', f'k_n * {L}'], ['r_fcb', f'k_f * {L}'],
                ['r_scl', f'k_f * {L} + (r_fcb - r_scl)'], ['r_scl', L], [0, L]]
    else:
        prof = [[0, 0], [f'{D} / 2', 0], [f'{D} / 2', f'k_f * {L}'], ['r_scl', f'k_f * {L} + ({D} / 2 - r_scl)'], ['r_scl', L], [0, L]]
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'fiche de câble du commerce (fig. 3(i)) : corps en thermoplastique noir'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'servo_fiche',
            'construction': [{'transformer': {'forme': {'revolution': {'profil': prof}}, 'rotation': [{'axe': 'x', 'angle': -90}],
                                              'translation': [0, R0, zc]}}]}


def exterieur_60(v):
    """Bride, carters, capot du codeur, connecteurs de la bride □60."""
    fr = v['frein']
    P = []
    # ----- bride, centrage, joint -----
    P.append({'nom': 'bride', 'groupe': 'servo', 'matiere': 'peinture_noire',
              'matiere_source': {'deduite': 'bride en aluminium peint (teinte non publiée par B-65302EN : noir, choix de rendu)'},
              'role': 'bride carrée □{c_b} : {n_t} trous φ{d_t} sur φ{P_t}, coins abattus sur φ{D_coin} ; porte le roulement avant 6902',
              'animation': 'fixe', 'eclate': [-1.6], 'fiche': 'servo_bride', 'carter': True,
              'construction': [
                  corps(0, 'e_b'),
                  {'unir': [{'revolution': {'profil': [['D_ra / 2', 'e_b / 2'], ['D_ra / 2 + e_moy', 'e_b / 2'], ['D_ra / 2 + e_moy', 'z_bav'],
                                                       ['D_ra / 2', 'z_bav']]}}]},
                  {'percer': [{'revolution': {'profil': [[0, '-eps_o'], ['r_sh', '-eps_o'], ['r_sh', 'e_sh'], ['D_ra / 2', 'e_sh'],
                                                         ['D_ra / 2', 'z_bav + eps_o'], [0, 'z_bav + eps_o']]}},
                              {'motif': {'forme': {'trou': {'d': 'd_t', 'z': [0, 'e_b']}}, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': 'a_t',
                                         'tourner': False}}]}]})
    P.append({'nom': 'centrage', 'groupe': 'servo', 'matiere': 'alu',
              'matiere_source': {'deduite': 'centrage usiné, aluminium nu'},
              'role': 'centrage φ{D_c} × {L_c} : aligne l\'arbre sur le réducteur', 'animation': 'fixe', 'eclate': [-1.9], 'fiche': 'servo_bride',
              'carter': True,
              'construction': [{'revolution': {'profil': [['D_ep / 2', '-L_c'], ['D_c / 2', '-L_c', {'chanfrein': 'ch_a'}], ['D_c / 2', 0],
                                                          ['D_ep / 2', 0]]}}]})
    P.append({'nom': 'joint_arbre', 'groupe': 'servo', 'matiere': 'caoutchouc',
              'matiere_source': {'deduite': 'joint à lèvre en élastomère (IP65, II-2.1 p. 110) ; sa face dépasse de 0,5 (fig. 3(d))'},
              'role': 'joint à lèvre φ{D_ep} sur l\'arbre φ{d_a} : étanchéité IP65', 'animation': 'fixe', 'eclate': [-2.3], 'fiche': 'joint_levre',
              'construction': [{'revolution': {'profil': [['d_a / 2', '-L_c - e_ep'], ['D_ep / 2', '-L_c - e_ep', {'chanfrein': 'ch_r'}],
                                                          ['D_ep / 2', 0], ['d_a / 2 + e_sh', 0], ['d_a / 2', '-e_sh']]}}]})
    # ----- carter(s) -----
    P.append({'nom': 'carter', 'groupe': 'servo', 'matiere': 'peinture_noire',
              'matiere_source': {'deduite': 'carter en aluminium peint (teinte non publiée : noir, choix de rendu) ; dégagements des coins '
                                            'des fig. 3(d) / 3(e)'},
              'role': 'carter du stator □{c_b} : le stator y est emmanché, la chaleur part par les parois',
              'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'servo_carter', 'carter': True,
              'construction': [corps('z_st0', 'z_st1'),
                               {'percer': [{'revolution': {'profil': [[0, 'z_st0 - eps_o'], ['r_epc', 'z_st0 - eps_o'], ['r_epc', 'z_fer0'],
                                                                      ['R_al', 'z_fer0'], ['R_al', 'z_st1 + eps_o'], [0, 'z_st1 + eps_o']]}},
                                           poches('z_st0', 'z_st1'),
                                           fenetre('C')] + [{'taraudage': {'M': 'M_vc', 'z': ['z_st1 - L_vc + L_arr - p_lam - e_sh', 'z_st1'],
                                                                           'centre': [x, y]}}
                                                            for x, y in (('x_vc', 'y_vc'), ('-x_vc', 'y_vc'), ('-x_vc', '-y_vc'), ('x_vc', '-y_vc'))]}]})
    if fr:
        P.append({'nom': 'frein_carter', 'groupe': 'servo', 'matiere': 'peinture_noire',
                  'matiere_source': {'deduite': 'carter du frein en aluminium peint, comme le carter du stator'},
                  'role': 'carter du frein (tranche de {L_frein} derrière la bride, fig. 3(e)) : sa lèvre est la contre-face des garnitures',
                  'animation': 'fixe', 'eclate': [-0.5, 1.0], 'fiche': 'servo_carter', 'carter': True,
                  'construction': [corps('z_fr0', 'z_fr1'),
                                   {'percer': [{'revolution': {'profil': [[0, 'z_fr0 - eps_o'], ['r_lip', 'z_fr0 - eps_o'], ['r_lip', 'k_lip'], ['R_al', 'k_lip'],
                                                                          ['R_al', 'z_fr1 + eps_o'], [0, 'z_fr1 + eps_o']]}},
                                               poches('z_fr0', 'z_fr1'), fenetre('z_cfr')]}]})
    P.append({'nom': 'flasque_arriere', 'groupe': 'servo', 'matiere': 'alu',
              'matiere_source': {'deduite': 'flasque en aluminium coulé'},
              'role': 'flasque arrière : ferme le carter et porte le roulement arrière 606', 'animation': 'fixe', 'eclate': [1.9], 'fiche': 'servo_flasque',
              'carter': True,
              'construction': [{'revolution': {'profil': [['r_shr', 'z_fl - e_fl'], ['R_al', 'z_fl - e_fl'], ['R_al', 'z_fl'],
                                                          ['D_rr / 2 + e_moy', 'z_fl'], ['D_rr / 2 + e_moy', 'z_fl + h_bfl'], ['D_rr / 2', 'z_fl + h_bfl'],
                                                          ['D_rr / 2', 'z_rr0'], ['r_shr', 'z_rr0']]}}]})
    vis_pos = (('x_vc', 'y_vc'), ('-x_vc', 'y_vc'), ('-x_vc', '-y_vc'), ('x_vc', '-y_vc'))
    P.append({'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'source': F1, 'ou': 'I-2.1.3, p. 11 : « Pulsecoder cover », plastique (PBT+PC)-GF(30)FR(17) ; teinte noire déduite'},
              'role': 'capot du codeur (plastique PBT+PC chargé de verre), tenu par 4 vis M3', 'animation': 'fixe', 'eclate': [3.2],
              'fiche': 'servo_capot', 'carter': True,
              'construction': [corps('z_cap', 'A - e_cap'),
                               {'percer': [{'cylindre': {'r': 'R_ci', 'z': ['z_cap - eps_o', 'A - e_cap + eps_o']}}, poches('z_cap', 'A - e_cap')]
                                + [{'trou': {'d': 'M_vc + 2 * ch_r + ch_r', 'z': ['z_cap', 'A - e_cap'], 'centre': [x, y]}} for x, y in vis_pos]}]})
    P.append({'nom': 'capot_codeur_dessus', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'source': F1, 'ou': 'I-2.1.3, p. 11 : capot du codeur en plastique ; teinte noire déduite'},
              'role': 'fond du capot du codeur : cartouche FANUC, lamages des 4 vis M3', 'animation': 'fixe', 'eclate': [3.6],
              'fiche': 'servo_capot', 'carter': True,
              'construction': [corps('A - e_cap', 'A'),
                               {'percer': [poches('A - e_cap', 'A')]
                                + [{'lamage': {'d': 'M_vc + 2 * ch_r + ch_r', 'D': 'D_lam', 'profondeur': 'p_lam', 'z': ['A - e_cap', 'A'],
                                               'cote': 'haut', 'centre': [x, y]}} for x, y in vis_pos]
                                + [{'prisme': {'contours': [{'polygone': [['-L_pl / 2', 'y_pl - l_pl / 2', {'conge': 'r_pl'}],
                                                                          ['L_pl / 2', 'y_pl - l_pl / 2', {'conge': 'r_pl'}],
                                                                          ['L_pl / 2', 'y_pl + l_pl / 2', {'conge': 'r_pl'}],
                                                                          ['-L_pl / 2', 'y_pl + l_pl / 2', {'conge': 'r_pl'}]]}],
                                               'couches': [{'z': 'A - e_pl'}, {'z': 'A + eps_o'}]}}]}]})
    P.append({'nom': 'plaque', 'groupe': 'servo', 'matiere': 'alu_brut',
              'matiere_source': {'deduite': 'cartouche du logo FANUC (vue arrière des fig. 3(d), 3(e)) ; matière non publiée'},
              'role': 'cartouche FANUC du capot arrière', 'animation': 'fixe', 'eclate': [3.8], 'fiche': 'servo_plaque', 'carter': True,
              'construction': [{'prisme': {'contours': [{'polygone': [['-L_pl / 2', 'y_pl - l_pl / 2', {'conge': 'r_pl'}],
                                                                      ['L_pl / 2', 'y_pl - l_pl / 2', {'conge': 'r_pl'}],
                                                                      ['L_pl / 2', 'y_pl + l_pl / 2', {'conge': 'r_pl'}],
                                                                      ['-L_pl / 2', 'y_pl + l_pl / 2', {'conge': 'r_pl'}]]}],
                                           'couches': [{'z': 'A - e_pl'}, {'z': 'A'}]}}]})
    P.append({'nom': 'vis_capot', 'groupe': 'servo', 'matiere': 'acier_brunit',
              'matiere_source': {'deduite': 'vis M3 à tête hexagonale (p. 11), acier à l\'oxyde noir'},
              'role': 'vis M{M_vc} × {L_vc} à tête hexagonale du capot du codeur (4, p. 11)', 'animation': 'fixe', 'eclate': [4.4],
              'fiche': 'servo_vis_capot',
              'construction': [{'fusion': [{'hexagone': {'s': 's_vc', 'z': ['A - p_lam', 'A - p_lam + k_vc'], 'centre': ['x_vc', 'y_vc']}},
                                           {'cylindre': {'r': '(M_vc - e_sh) / 2', 'z': ['A - p_lam - L_vc', 'A - p_lam'], 'centre': ['x_vc', 'y_vc']}}]}],
              'exemplaires': [{'translation': ['-2 * x_vc', 0, 0]}, {'translation': ['-2 * x_vc', '-2 * y_vc', 0]},
                              {'translation': [0, '-2 * y_vc', 0]}]})
    # ----- connecteurs et fiches -----
    P.append(embase_rect('connecteur', 'C', 'R_pw', 'W_pw', 'embase du connecteur de puissance (U, V, W, terre ; fig. 3(d))', 'connecteur'))
    P.append({'nom': 'connecteur_codeur', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'deduite': 'embase du connecteur du codeur en thermoplastique noir (JN2, JAE : I-4)'},
              'role': 'embase du connecteur du codeur φ{D_cod} (liaison série vers le variateur)', 'animation': 'fixe', 'eclate': [3.2, 1.7],
              'fiche': 'connecteur', 'carter': True,
              'construction': [{'fusion': [
                  {'boite': {'x': ['-T_cod / 2', 'T_cod / 2'], 'y': ['c_b / 2', 'c_b / 2 + e_bc'], 'z': ['B - l_bc / 2', 'B + l_bc / 2']}},
                  {'transformer': {'forme': {'cylindre': {'r': 'D_cod / 2', 'z': ['c_b / 2 + e_bc', 'R_cod']}}, 'rotation': [{'axe': 'x', 'angle': -90}],
                                   'translation': [0, 0, 'B']}}]}]})
    if fr:
        P.append(embase_rect('connecteur_frein', 'z_cfr', 'R_cfr', 'W_cfr', 'embase du connecteur du frein (24 V c.c. ; fig. 3(e))', 'connecteur'))
    P.append(fiche_cable('fiche_puissance', 'C', 'R_pw', 'R_fpw', 'D_fpw', 'fiche de câble de puissance engagée (droite, fig. 3(i))'))
    P.append(fiche_cable('fiche_codeur', 'B', 'R_cod', 'R_fcod', 'D_fcod', 'fiche de câble du codeur engagée (écrou moleté, fig. 3(i))', True))
    if fr:
        P.append(fiche_cable('fiche_frein', 'z_cfr', 'R_cfr', 'R_ffr', 'D_fpw', 'fiche de câble du frein engagée (fig. 3(i))'))
    return P


def interieur(v):
    """Paliers, moteur, frein et codeur : communs aux deux brides (positions par les cotes)."""
    fr = v['frein']
    P = []
    # ----- roulements -----
    P += bague('roulement_avant', 'servo', 'd_ra', 'D_ra', 'B_ra', 'Z_ra', 'Dw_ra', 'e_sh', 'roulement_billes', 'roulement_billes')
    P += bague('roulement_arriere', 'servo', 'd_rr', 'D_rr', 'B_rr', 'Z_rr', 'Dw_rr', 'z_rr0', 'roulement_billes', 'roulement_billes')
    for p in P[-8:]:
        p['eclate'] = [-1.2] if p['nom'].startswith('roulement_avant') else [2.2]
    # ----- stator -----
    tau = 'tau_e'
    flanc = lambda t, sg: [f'({t}) * cos(radians({tau})) + w_d / 2 * sin(radians({tau}))',
                           f'{sg}(({t}) * sin(radians({tau})) - w_d / 2 * cos(radians({tau})))']
    encoche = [['r_si - eps_o', '-b_o / 2'], ['r_bec', '-b_o / 2'], flanc('r_bec + h_chf', '-'), flanc('t_f', '-'),
               {'arc': {'centre': [0, 0], 'rayon': 'r_fond', 'de': '-th_f', 'a': 'th_f'}}, flanc('t_f', ''), flanc('r_bec + h_chf', ''),
               ['r_bec', 'b_o / 2'], ['r_si - eps_o', 'b_o / 2']]
    P.append({'nom': 'stator', 'groupe': 'servo', 'matiere': 'toles',
              'matiere_source': {'deduite': 'paquet de tôles magnétiques au silicium (structure d\'un moteur synchrone à aimants, docs/PHYSIQUE.md § 3.1)'},
              'role': 'stator : paquet de tôles de {L_fer} (12 dents, encoches semi-fermées), emmanché dans le carter',
              'animation': 'fixe', 'eclate': [0, 0.6], 'fiche': 'stator',
              'construction': [{'prisme': {'contours': [{'cercle': {'r': 'R_al'}}, {'cercle': {'r': 'r_si'}}], 'couches': [{'z': 'z_fer0'}, {'z': 'z_fer1'}]}},
                               {'percer': [{'motif': {'forme': {'prisme': {'contours': [{'polygone': encoche}],
                                                                           'couches': [{'z': 'z_fer0 - eps_o'}, {'z': 'z_fer1 + eps_o'}]}},
                                                      'nombre': 'Z_enc'}}]}]})
    cote = lambda sg: {'boite': {'x': ['x_b0', 'x_b1'], 'y': [f'{sg}(w_d / 2 + j_b)', f'{sg}(w_d / 2 + e_bob)'], 'z': ['z_fer0', 'z_fer1']}}
    P.append({'nom': 'bobinage', 'groupe': 'servo', 'matiere': 'cuivre_emaille',
              'matiere_source': {'deduite': 'fil de cuivre émaillé (isolation classe F, II-2.1 p. 110)'},
              'role': 'bobinage triphasé concentré : une bobine par dent, deux côtés de bobine par encoche', 'animation': 'fixe', 'eclate': [0, 0.45],
              'fiche': 'bobinage',
              'construction': [{'motif': {'forme': {'fusion': [cote(''), cote('-')]}, 'nombre': 'Z_enc', 'depart': 'tau_e'}}]})
    tete = [['x_b0', '-(w_d / 2 + e_bob)', {'conge': 'r_tb'}], ['x_b1', '-(w_d / 2 + e_bob)', {'conge': 'r_tb'}],
            ['x_b1', 'w_d / 2 + e_bob', {'conge': 'r_tb'}], ['x_b0', 'w_d / 2 + e_bob', {'conge': 'r_tb'}]]
    P.append({'nom': 'tete_bobines', 'groupe': 'servo', 'matiere': 'cuivre_emaille',
              'matiere_source': {'deduite': 'fil de cuivre émaillé'},
              'role': 'têtes de bobines (courtes : chaque bobine entoure une seule dent)', 'animation': 'fixe', 'eclate': [0.4, 0.45], 'fiche': 'bobinage',
              'construction': [{'motif': {'forme': {'prisme': {'contours': [{'polygone': tete}], 'couches': [{'z': 'z_fer1'}, {'z': 'z_fer1 + h_tb'}]}},
                                          'nombre': 'Z_enc', 'depart': 'tau_e'}}],
              'exemplaires': [{'translation': [0, 0, '-(L_fer + h_tb)']}]})
    # ----- rotor -----
    P.append({'nom': 'arbre', 'groupe': 'servo_rotor', 'matiere': 'acier',
              'matiere_source': {'deduite': 'arbre en acier rectifié'},
              'role': 'arbre φ{d_a} × {L_a} (sortie), portées φ{d_ra} (roulement 6902) et φ{d_rr} (roulement 606)', 'animation': 'fixe',
              'eclate': [-0.7], 'fiche': 'arbre_moteur',
              'construction': [{'revolution': {'profil': [
                  [0, '-L_a'], ['d_a / 2', '-L_a', {'chanfrein': 'ch_a'}], ['d_a / 2', 0], ['d_ra / 2', 0, {'chanfrein': 'ch_r'}],
                  ['d_ra / 2', 'z_sar', {'chanfrein': 'ch_a'}], ['r_sar', 'z_sar'], ['r_sar', 'z_rr0'], ['d_rr / 2', 'z_rr0'], ['d_rr / 2', 'z_ae', {'chanfrein': 'ch_r'}], [0, 'z_ae']]}}]})
    P.append({'nom': 'culasse_rotor', 'groupe': 'servo_rotor', 'matiere': 'acier_sombre',
              'matiere_source': {'deduite': 'culasse en acier doux (retour du flux des aimants)'},
              'role': 'culasse du rotor φ{2 * r_cul} × {L_fer}', 'animation': 'fixe', 'eclate': [-0.7], 'fiche': 'culasse_rotor',
              'construction': [{'revolution': {'profil': [['d_ra / 2', 'z_fer0'], ['r_cul', 'z_fer0'], ['r_cul', 'z_fer1'], ['d_ra / 2', 'z_fer1']]}}]})
    tuile = [{'arc': {'centre': [0, 0], 'rayon': 'r_rot', 'de': '-a_aim / 2', 'a': 'a_aim / 2'}},
             ['r_cul * cos(radians(a_aim / 2))', 'r_cul * sin(radians(a_aim / 2))'],
             {'arc': {'centre': [0, 0], 'rayon': 'r_cul', 'de': 'a_aim / 2', 'a': '-a_aim / 2'}}]
    rot = lambda a: {'rotation': [{'axe': 'z', 'angle': a}]}
    P.append({'nom': 'aimant', 'groupe': 'servo_rotor', 'matiere': 'aimant_n',
              'matiere_source': {'deduite': '« most advanced high-performance magnet » (I-1.1, p. 4) : aimants NdFeB en tuiles ; pôles N et S alternés'},
              'role': 'aimant permanent NdFeB en tuile (pôles N et S alternés, 8 pôles)', 'animation': 'fixe', 'eclate': [-0.7, 0.38], 'fiche': 'aimant',
              'construction': [{'prisme': {'contours': [{'polygone': tuile}], 'couches': [{'z': 'z_fer0'}, {'z': 'z_fer1'}]}}],
              'exemplaires': [dict(rot('a_pole'), matiere='aimant_s'), rot(90), dict(rot('90 + a_pole'), matiere='aimant_s'), rot(180),
                              dict(rot('180 + a_pole'), matiere='aimant_s'), rot(-90), dict(rot('-a_pole'), matiere='aimant_s')]})
    # ----- frein -----
    if fr:
        zd0 = 'k_lip'
        P += [
            {'nom': 'frein_moyeu', 'groupe': 'servo_rotor', 'matiere': 'acier', 'matiere_source': {'deduite': 'moyeu cannelé en acier'},
             'role': 'frein : moyeu cannelé, claveté sur l\'arbre', 'animation': 'fixe', 'eclate': [-0.9], 'fiche': 'frein_moyeu',
             'construction': [{'revolution': {'profil': [['r_mfi', 'k_lip - e_sh'], ['r_moy', 'k_lip - e_sh'], ['r_moy', 'k_lip - e_sh + L_moy'],
                                                         ['r_mfi', 'k_lip - e_sh + L_moy']]}}]},
            {'nom': 'frein_disque', 'groupe': 'servo_rotor', 'matiere': 'acier', 'matiere_source': {'deduite': 'disque porte-garnitures en acier'},
             'role': 'frein : disque porte-garnitures φ{2 * r_dq} (coulisse sur le moyeu cannelé)', 'animation': 'fixe', 'eclate': [-1.0],
             'fiche': 'frein_disque',
             'construction': [{'revolution': {'profil': [['r_dqi', f'{zd0} + t_gar'], ['r_dq', f'{zd0} + t_gar'], ['r_dq', f'{zd0} + t_gar + t_dq'],
                                                         ['r_dqi', f'{zd0} + t_gar + t_dq']]}}]},
            {'nom': 'frein_garniture', 'groupe': 'servo_rotor', 'matiere': 'friction',
             'matiere_source': {'deduite': 'garniture de friction organique, une par face du disque'},
             'role': 'frein : garniture de friction (couple de maintien {T_fr} N·m, p. 98)', 'animation': 'fixe', 'eclate': [-1.15],
             'fiche': 'frein_garniture',
             'construction': [{'revolution': {'profil': [['r_lip + e_sh', zd0], ['r_dq', zd0], ['r_dq', f'{zd0} + t_gar'], ['r_lip + e_sh', f'{zd0} + t_gar']]}}],
             'exemplaires': [{'translation': [0, 0, 't_gar + t_dq']}]},
            {'nom': 'frein_armature', 'groupe': 'servo', 'matiere': 'acier_rectifie',
             'matiere_source': {'deduite': 'armature en acier doux rectifiée (plaquée sur le disque par les ressorts)'},
             'role': 'frein : armature, plaquée sur le disque par les ressorts hors tension', 'animation': 'fixe', 'eclate': [-0.6],
             'fiche': 'frein_armature',
             'construction': [{'revolution': {'profil': [['r_arm', f'{zd0} + 2 * t_gar + t_dq'], ['R_al', f'{zd0} + 2 * t_gar + t_dq'],
                                                         ['R_al', f'{zd0} + 2 * t_gar + t_dq + t_arm'], ['r_arm', f'{zd0} + 2 * t_gar + t_dq + t_arm']]}},
                              {'percer': [{'motif': {'forme': {'trou': {'d': 'd_col + e_sh', 'z': [f'{zd0} + 2 * t_gar + t_dq', f'{zd0} + 2 * t_gar + t_dq + t_arm']}},
                                                     'nombre': 'n_col', 'rayon': 'r_col', 'tourner': False}}]}]},
        ]
        z_ea = f'{zd0} + 2 * t_gar + t_dq + t_arm + e_air'
        P += [
            {'nom': 'frein_electroaimant', 'groupe': 'servo', 'matiere': 'acier_sombre',
             'matiere_source': {'deduite': 'culasse de l\'électroaimant en acier doux'},
             'role': 'frein : culasse de l\'électroaimant (gorge de la bobine, puits des ressorts, 24 V c.c., {P_fr} W)', 'animation': 'fixe',
             'eclate': [-0.25], 'fiche': 'frein_electroaimant',
             'construction': [{'revolution': {'profil': [['r_eai', z_ea], ['R_al', z_ea], ['R_al', f'{z_ea} + L_ea'], ['r_eai', f'{z_ea} + L_ea']]}},
                              {'percer': [{'revolution': {'profil': [['r_bi', f'{z_ea} - eps_o'], ['r_bo', f'{z_ea} - eps_o'], ['r_bo', f'{z_ea} + p_bob'],
                                                                     ['r_bi', f'{z_ea} + p_bob']]}},
                                          {'motif': {'forme': {'trou': {'d': '2 * (R_res + f_res) + e_sh', 'z': [z_ea, f'{z_ea} + p_res']}},
                                                     'nombre': 'n_res', 'rayon': 'r_res', 'tourner': False}},
                                          {'motif': {'forme': {'trou': {'d': 'd_col', 'z': [z_ea, f'{z_ea} + p_res']}},
                                                     'nombre': 'n_col', 'rayon': 'r_col', 'tourner': False}}]}]},
            {'nom': 'frein_bobine', 'groupe': 'servo', 'matiere': 'cuivre_emaille', 'matiere_source': {'deduite': 'bobine de fil de cuivre émaillé'},
             'role': 'frein : bobine annulaire (sous tension, elle attire l\'armature et libère le disque)', 'animation': 'fixe', 'eclate': [-0.4],
             'fiche': 'frein_electroaimant',
             'construction': [{'revolution': {'profil': [['r_bi + j_b', f'{z_ea} + j_b'], ['r_bo - j_b', f'{z_ea} + j_b'], ['r_bo - j_b', f'{z_ea} + p_bob - j_b'],
                                                         ['r_bi + j_b', f'{z_ea} + p_bob - j_b']]}}]},
            {'nom': 'frein_colonnette', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'colonnette en acier'},
             'role': 'frein : colonnettes de guidage de l\'armature (fixent l\'entrefer)', 'animation': 'fixe', 'eclate': [-0.45], 'fiche': 'frein_colonnette',
             'construction': [{'motif': {'forme': {'cylindre': {'r': 'd_col / 2', 'z': ['k_lip', f'{z_ea} + p_res']}}, 'nombre': 'n_col', 'rayon': 'r_col',
                                         'tourner': False}}]},
            {'nom': 'frein_ressort', 'groupe': 'servo', 'matiere': 'ressort', 'matiere_source': {'deduite': 'ressort hélicoïdal en acier à ressort'},
             'role': 'frein : ressorts de pression (dans les puits de la culasse)', 'animation': 'fixe', 'eclate': [-0.35], 'fiche': 'frein_ressort',
             'construction': [{'motif': {'forme': {'helice': {'r': 'R_res', 'pas': 'pas_res', 'z': [f'{zd0} + 2 * t_gar + t_dq + t_arm + f_res',
                                                                                                     f'{z_ea} + p_res - f_res'],
                                                              'r_section': 'f_res', 'segments': 12, 'segments_section': 6}},
                                         'nombre': 'n_res', 'rayon': 'r_res', 'tourner': False}}]},
        ]
    # ----- codeur -----
    zh = 'z_cap + h_bfl + e_sh'
    P += [
        {'nom': 'codeur_embase', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'deduite': 'embase du codeur en aluminium (porte la tête et la carte)'},
         'role': 'codeur : embase, vissée sur le flasque arrière (porte l\'étrier de la tête et la carte)', 'animation': 'fixe', 'eclate': [2.6],
         'fiche': 'codeur_tete',
         'construction': [{'revolution': {'profil': [['D_rr / 2 + e_moy + e_sh', 'z_cap'], ['R_ci', 'z_cap'], ['R_ci', 'z_cap + h_bfl + e_sh'],
                                                     ['D_rr / 2 + e_moy + e_sh', 'z_cap + h_bfl + e_sh']]}}]},
        {'nom': 'codeur_moyeu', 'groupe': 'servo_rotor', 'matiere': 'alu', 'matiere_source': {'deduite': 'moyeu en aluminium'},
         'role': 'codeur : moyeu du disque (centré sur l\'arbre)', 'animation': 'fixe', 'eclate': [2.5], 'fiche': 'codeur_disque',
         'construction': [{'revolution': {'profil': [['d_rr / 2', zh], ['r_cm', zh], ['r_cm', 'z_cd + t_cd'], ['d_rr / 2', 'z_cd + t_cd']]}}]},
        {'nom': 'codeur_disque', 'groupe': 'servo_rotor', 'matiere': 'verre',
         'matiere_source': {'deduite': 'disque de verre gravé (codeur optique) : type du « Pulsecoder » non publié'},
         'role': 'codeur : disque de verre gradué φ{2 * r_cd}', 'animation': 'fixe', 'eclate': [2.7], 'fiche': 'codeur_disque',
         'construction': [{'revolution': {'profil': [['r_cm', 'z_cd'], ['r_cd', 'z_cd'], ['r_cd', 'z_cd + t_cd'], ['r_cm', 'z_cd + t_cd']]}}]},
        {'nom': 'codeur_piste', 'groupe': 'servo_rotor', 'matiere': 'acier_sombre', 'matiere_source': {'deduite': 'pistes chromées déposées sur le verre'},
         'role': 'codeur : pistes gravées (incrémentale au bord, absolues en code de Gray)', 'animation': 'fixe', 'eclate': [2.75], 'fiche': 'codeur_disque',
         'construction': [{'revolution': {'profil': [['r_cd - w_pst', 'z_cd + t_cd'], ['r_cd - e_sh', 'z_cd + t_cd'],
                                                     ['r_cd - e_sh', 'z_cd + t_cd + j_b / 2'], ['r_cd - w_pst', 'z_cd + t_cd + j_b / 2']]}}]},
        {'nom': 'codeur_tete', 'groupe': 'servo', 'matiere': 'plastique', 'matiere_source': {'deduite': 'étrier de la tête de lecture en plastique'},
         'role': 'codeur : étrier de la tête de lecture (porte la DEL sous le disque)', 'animation': 'fixe', 'eclate': [3.0], 'fiche': 'codeur_tete',
         'construction': [{'prisme': {'axe': 'y', 'contours': [{'polygone': [
             ['r_cd - w_pst - e_sh', 'z_cd - h_tc'], ['r_cd + 2', 'z_cd - h_tc'], ['r_cd + 2', 'z_pcb'], ['r_cd - w_pst - e_sh', 'z_pcb'],
             ['r_cd - w_pst - e_sh', 'z_cd + t_cd + e_bc + e_sh'], ['r_cd + e_sh', 'z_cd + t_cd + e_bc + e_sh'],
             ['r_cd + e_sh', 'z_cd - 2 * e_sh - e_sh'], ['r_cd - w_pst - e_sh', 'z_cd - 2 * e_sh - e_sh']]}],
             'couches': [{'z': '-h_fen / 2'}, {'z': 'h_fen / 2'}]}}]},
        {'nom': 'codeur_del', 'groupe': 'servo', 'matiere': 'del', 'matiere_source': {'deduite': 'DEL infrarouge (codeur optique)'},
         'role': 'codeur : diode électroluminescente infrarouge (éclaire le disque par-dessous)', 'animation': 'fixe', 'eclate': [2.9], 'fiche': 'codeur_del',
         'construction': [{'cylindre': {'r': 'e_bc', 'z': ['z_cd - 2 * e_sh - e_sh', 'z_cd - e_sh'], 'centre': ['r_cd - 2 * e_bc', 0]}}]},
        {'nom': 'codeur_reticule', 'groupe': 'servo', 'matiere': 'verre', 'matiere_source': {'deduite': 'réticule de verre à fentes'},
         'role': 'codeur : réticule fixe (masque à fentes, au ras du disque)', 'animation': 'fixe', 'eclate': [3.05], 'fiche': 'codeur_reticule',
         'construction': [{'boite': {'x': ['r_cd - w_pst - e_sh', 'r_cd - e_sh'], 'y': ['-h_fen / 2 + e_sh', 'h_fen / 2 - e_sh'],
                                     'z': ['z_cd + t_cd + e_sh / 2', 'z_cd + t_cd + e_sh']}}]},
        {'nom': 'codeur_photodiodes', 'groupe': 'servo', 'matiere': 'puce', 'matiere_source': {'deduite': 'barrette de photodiodes au silicium'},
         'role': 'codeur : barrette de photodiodes (face au réticule)', 'animation': 'fixe', 'eclate': [3.1], 'fiche': 'codeur_photodiodes',
         'construction': [{'boite': {'x': ['r_cd - w_pst - e_sh', 'r_cd - e_sh'], 'y': ['-h_fen / 2 + e_sh', 'h_fen / 2 - e_sh'],
                                     'z': ['z_cd + t_cd + e_sh', 'z_cd + t_cd + e_bc + e_sh']}}]},
        {'nom': 'codeur_carte', 'groupe': 'servo', 'matiere': 'pcb', 'matiere_source': {'deduite': 'circuit imprimé verre-époxy'},
         'role': 'codeur : carte électronique (compte les tours, sortie série vers le variateur)', 'animation': 'fixe', 'eclate': [3.35],
         'fiche': 'codeur_carte',
         'construction': [{'revolution': {'profil': [['r_cm', 'z_pcb'], ['r_pcb', 'z_pcb'], ['r_pcb', 'z_pcb + e_pcb'], ['r_cm', 'z_pcb + e_pcb']]}}]},
        {'nom': 'codeur_puce', 'groupe': 'servo', 'matiere': 'puce', 'matiere_source': {'deduite': 'composants de la carte du codeur'},
         'role': 'codeur : composants', 'animation': 'fixe', 'eclate': [3.45], 'fiche': 'codeur_carte',
         'construction': [{'fusion': [
             {'boite': {'x': ['-r_cd / 2', '-r_cm - e_sh'], 'y': ['-r_cd / 2', '-r_cm'], 'z': ['z_pcb + e_pcb', 'z_pcb + e_pcb + e_bc']}},
             {'boite': {'x': ['r_cm + e_sh', 'r_cd / 2'], 'y': ['-r_cd / 2', '-r_cm'], 'z': ['z_pcb + e_pcb', 'z_pcb + e_pcb + e_bc / 2']}},
             {'boite': {'x': ['-r_cm', 'r_cm'], 'y': ['r_cm + e_sh', 'r_cd / 2 + e_sh'], 'z': ['z_pcb + e_pcb', 'z_pcb + e_pcb + e_bc']}}]}]},
    ]
    return P


# ===========================================================================================================================
# Bride □40 : fig. 3(a) (sans frein, p. 124) et 3(b) (avec frein, p. 125). Corps carré en trois tranches (bride, carter du stator,
# flasque arrière), capot du codeur rond, câbles volants sortant de deux presse-étoupes ; le frein se loge à l'ARRIÈRE, entre le
# flasque et le codeur (le presse-étoupe de puissance reste à la même place, le codeur recule de 35,5).
V40 = {
    'b02is': dict(bride=40, modele='β0.2/5000iS', spec='A06B-0111-B□0□', frein=False, A=59.5, masse=0.33, Jm=0.0000019, p_ds=113,
                  Ts=0.16, Tmax=0.48, Kt=0.191, cle='servo40', robots='petits axes sans frein (déduit, docs/NOMENCLATURES.md)'),
    'b03is_frein': dict(bride=40, modele='β0.3/5000iS', spec='A06B-0112-B□0□', frein=True, A=109, Asf=73.5, masse=0.66, Jm=0.0000054,
                        p_ds=114, Ts=0.32, Tmax=0.96, Kt=0.38, cle='servo40f',
                        robots='axes du poignet avec frein (déduit, docs/NOMENCLATURES.md)'),
}
MES40 = 'mesuré à l\'échelle sur la fig. 3(a) (□40 = 205 px à 200 ppp)'


def ext_40(v):
    """Cotes propres à la bride □40 : plans fig. 3(a), 3(b), roulements 699 (référence FANUC) et 695 (déduit)."""
    fr = v['frein']
    fig = 'fig. 3(b) « with brake », p. 125' if fr else 'fig. 3(a), p. 124'
    C = {
        'c_b': s(40, 'mm', f'{fig}, vue de face : bride carrée □40'),
        'r_cr': d(2, 'mm', f'arrondi des arêtes du corps carré : 2,3 ± 0,3, {MES40}, vue arrière'),
        'r_env': d('c_b / 2 * sqrt(2)', 'mm', 'enveloppe radiale : demi-diagonale du carré'),
        'n_t': s(2, '-', f'{fig} : « 2-φ4.5 ON φ46 D.B.C. »'),
        'd_t': s(4.5, 'mm', f'{fig} : trous φ4,5'),
        'P_t': s(46, 'mm', f'{fig} : cercle des trous φ46'),
        'a_t': s(45, 'deg', f'{fig}, vue de face : trous à 45°'),
        'D_c': s(30, 'mm', f'{fig} : centrage φ30 (0 / −0,021)'),
        'L_c': s(2.5, 'mm', f'{fig}, vue de côté : saillie du centrage, 2,5'),
        'D_col': s(20, 'mm', f'{fig}, vue de côté : collet φ20 devant le centrage'),
        'L_col': s(7, 'mm', f'{fig}, vue de côté : le collet finit à 7 de la face d\'appui'),
        'd_a': s(8, 'mm', f'{fig} : arbre φ8 (0 / −0,009)'),
        'L_a': s(25, 'mm', f'{fig} : longueur de l\'arbre depuis la face d\'appui, 25'),
        'A': s(v['A'], 'mm', f'{fig}, tableau : A du {v["modele"]} (de la face d\'appui à l\'arrière)'),
        'A_p': s(59.5, 'mm', 'fig. 3(a), p. 124, tableau : A du β0.2iS'),
        'A_g': s(73.5, 'mm', 'fig. 3(a), p. 124, tableau : A du β0.3iS'),
        'J_p': s(0.0000019, 'kg·m²', 'Data sheet A06B-0111, p. 113 : Rotor Inertia du β0.2/5000iS'),
        'J_g': s(0.0000034, 'kg·m²', 'Data sheet A06B-0112, p. 114 : Rotor Inertia du β0.3/5000iS'),
        'F_rad': s(63, 'N', 'II-2.1, p. 110 : charge radiale admissible des β0.2 et β0.3iS'),
        'L_pe': s(75 if fr else 39, 'mm', f'{fig}, vue de côté : « {75 if fr else 39} », de l\'arrière au bas du presse-étoupe de puissance'),
        's_pe': s(11, 'mm', 'fig. 3(a), vue de face : saillie 11 des presse-étoupes au-delà du carré'),
        # roulements : 699 à l'avant (référence publiée par FANUC), 695 à l'arrière (déduit)
        'd_ra': s(9, 'mm', 'tableau p. 19, ligne 699 : d = 9 (roulement avant des β0.2 / β0.3iS : 699, FANUC II-2.1 p. 110)', N1),
        'D_ra': s(20, 'mm', 'tableau p. 19, ligne 699 : D = 20', N1),
        'B_ra': s(6, 'mm', 'tableau p. 19, ligne 699 : B = 6', N1),
        'Z_ra': d(10, '-', 'nombre de billes du 699 non publié dans le tableau : pas de 1,35 Dw sur le cercle primitif φ14,5 → 10'),
        'Dw_ra': d(3.175, 'mm', 'bille du 699 non publiée : 0,3 (D − d) = 3,3 → 1/8 in, la bille normalisée la plus proche'),
        'd_rr': s(5, 'mm', 'tableau p. 19, ligne 695 : d = 5 (roulement arrière non publié par FANUC : 695 déduit, le plus petit de la '
                           'série 69 qui porte l\'arbre φ5 du codeur)', N1),
        'D_rr': s(13, 'mm', 'tableau p. 19, ligne 695 : D = 13', N1),
        'B_rr': s(4, 'mm', 'tableau p. 19, ligne 695 : B = 4', N1),
        'Z_rr': d(7, '-', 'nombre de billes du 695 non publié : pas de 1,35 Dw sur le cercle primitif φ9 → 7'),
        'Dw_rr': d(2.381, 'mm', 'bille du 695 non publiée : 0,3 (D − d) = 2,4 → 3/32 in'),
        # enveloppe (mesures à l'échelle)
        'e_b': d(7.4, 'mm', f'trait de joint de la bride : 7,6 ({MES40}) et 7,2 (fig. 3(b)) ; moyenne'),
        'L_bell': d(10.1, 'mm', f'longueur du flasque arrière carré entre ses deux traits de joint (30,2 et 40,3), {MES40}'),
        'L_cap': d(19.5, 'mm', f'longueur du capot rond du codeur : 19,2 ({MES40}) et 19,8 (fig. 3(b)) ; moyenne'),
        'R_cap': d(19.5, 'mm', f'capot du codeur φ39 (le cercle de la vue arrière touche presque le carré), {MES40}'),
        'e_cpw': d(1.5, 'mm', 'paroi du capot en plastique'),
        'R_ci': d('R_cap - e_cpw', 'mm', 'rayon intérieur du capot du codeur'),
        'e_lev': d(1, 'mm', 'semelle carrée du capot, sous les vis (vue arrière : vis hors du cercle du capot)'),
        'A_mot': (s('A_sf', 'mm', 'longueur sans frein (fig. 3(a)) : fin du moteur ; le frein s\'ajoute derrière (fig. 3(b))') if fr
                  else s('A', 'mm', 'pas de frein : le moteur va jusqu\'au capot du codeur')),
        'z_fl': d('A_mot - L_cap', 'mm', 'face arrière du flasque (fin du corps carré du moteur) : 40 pour le β0.2iS'),
        'z_st1': d('z_fl - L_bell', 'mm', 'joint entre carter du stator et flasque arrière'),
        'z_cap': d('A - L_cap', 'mm', 'début du capot rond du codeur'),
        'z_st0': d('e_b', 'mm', 'le carter du stator commence derrière la bride'),
        'R_al': d(17.5, 'mm', 'alésage du carter = diamètre extérieur du stator : 2,5 de paroi sur les plats'),
        'D_ep': d(14, 'mm', 'joint à lèvre logé dans le collet φ20 (vue de face : cercle φ14 autour de l\'arbre)'),
        'h_jt': d(3, 'mm', 'largeur du joint à lèvre'),
        'r_epc': d(15.2, 'mm', 'épaulement du carter où bute la culasse du stator'),
        'r_sar': d(3.2, 'mm', 'épaulement de l\'arbre devant le 695 (sous la gorge de la bague intérieure, 3,7)'),
        'e_moy': d(2, 'mm', 'paroi des logements de roulement'),
        'r_mfi': d('d_rr / 2', 'mm', 'alésage du moyeu du frein : le frein est à l\'arrière, sur l\'arbre φ5 du roulement arrière'),
        'p_cb': d(3.3, 'mm', f'lamages des coins : têtes de vis entre 37,0 et 40,3 ({MES40}), fond à 36,8 sur la fig. 3(b)'),
        'r_pm': d(4.5, 'mm', 'dégagement des vis de fixation (M4, tête φ7) : 7,5 du bord mesuré sur la fig. 3(b) donne 3,8, mais un rayon '
                            'entre 3,74 et 4,46 laisse une lame sur les plats ; 4,5 retenu : le dégagement emporte l\'arête du coin (8,2 du bord)'),
        'r_pt': d(3.1, 'mm', 'dégagement des vis d\'assemblage (tête φ5,5) : 6,8 du bord sur la fig. 3(b)'),
        'M_vt': d(3, 'mm', 'vis d\'assemblage à six pans creux (vue arrière de la fig. 3(a)) : M3, d\'après leur dégagement'),
        'p_tvt': d(5, 'mm', 'longueur taraudée des vis d\'assemblage dans la bride'),
        'L_vt': d('z_fl - p_cb - e_b + p_tvt', 'mm', 'longueur des vis d\'assemblage : du fond du lamage à 5 dans la bride'),
        'd_pvt': d(3.4, 'mm', 'passage des vis M3 (ISO 273, série moyenne)'),
        'x_vc': d(10.9, 'mm', f'vis cruciformes du capot (vue arrière) : ±10,9, {MES40}'),
        'y_vc': d(17.8, 'mm', f'vis du capot : ±17,8, {MES40}'),
        'M_vc': d(2, 'mm', 'vis du capot : tête φ3,3 mesurée → M2'),
        'dk_vc': d(3.8, 'mm', 'tête cylindrique bombée M2 (ISO 7045 : dk = 3,8)'),
        'k_vc': d(1.3, 'mm', 'ISO 7045, M2 : k = 1,3'),
        'L_vc': d(5, 'mm', 'longueur des vis du capot'),
        'W_pe': d(21.2, 'mm', f'largeur du bloc des presse-étoupes (vue arrière), {MES40}'),
        'h_eb': d(17.6, 'mm', 'hauteur du presse-étoupe du codeur le long de l\'axe : 17,6 mesuré sur la fig. 3(b)'),
        'h_pb': (d(19.6, 'mm', 'hauteur du presse-étoupe de puissance et du frein : 19,6 mesuré sur la fig. 3(b)') if fr
                 else d('L_pe - h_eb', 'mm', 'sans frein les deux presse-étoupes forment un seul bloc (fig. 3(a))')),
        'z_pg0': d('A - L_pe', 'mm', 'bas du presse-étoupe de puissance'),
        'ch_pe': d(3, 'mm', 'pan coupé du nez des presse-étoupes (vue de côté)'),
        'y_pe': d('sqrt(R_cap ** 2 - (W_pe / 2) ** 2)', 'mm', 'pied du presse-étoupe du codeur sur le capot rond'),
        'd_cab': d(6.4, 'mm', f'diamètre des câbles : 6,2 à 6,6, {MES40}'),
        'L_cab': (d(8, 'mm', 'amorce de câble dessinée, raccourcie à 8 mm sur le β0.3iS avec frein, que le LR Mate loge dans ses carters creux : à 20 mm elle traversait le toit '
                   'du carter J3 et celui de l\'avant-bras (les câbles réels font environ 300 mm, fig. 3(a), et finissent par des connecteurs AMP ; le surplus est lové)') if fr
                 else d(20, 'mm', 'amorce de câble dessinée (les câbles font environ 300 mm, fig. 3(a), et finissent par des connecteurs AMP)')),
        # stator et codeur à l'échelle du □40
        'e_aim': d(2, 'mm', 'épaisseur des aimants en tuiles'),
        'w_d': d(3, 'mm', 'largeur des dents'),
        'b_o': d(1.2, 'mm', 'ouverture d\'encoche'),
        'h_bec': d(0.5, 'mm', 'épaisseur du bec de dent'),
        'h_chf': d(0.6, 'mm', 'pente du bec vers le flanc'),
        'e_cul_st': d(2.6, 'mm', 'épaisseur de la culasse du stator'),
        'e_bob': d(1.2, 'mm', 'épaisseur d\'une bobine de chaque côté de la dent'),
        'j_b': d(0.12, 'mm', 'isolant entre bobine et tôles'),
        'h_tb': d(3, 'mm', 'saillie des têtes de bobines'),
        'r_tb': d(0.8, 'mm', 'arrondi des têtes de bobines'),
        'r_cd': d(13, 'mm', 'rayon du disque du codeur (sous le capot φ39)'),
        'r_cm': d(4.5, 'mm', 'rayon du moyeu du disque'),
        'h_cm': d(5, 'mm', 'hauteur du moyeu du disque'),
        'r_pcb': d(16.5, 'mm', 'rayon de la carte du codeur'),
        'w_pst': d(3.5, 'mm', 'largeur radiale des pistes et de la tête'),
        'h_fen': d(6, 'mm', 'largeur de la tête de lecture'),
        'e_bc': d(1.2, 'mm', 'épaisseur de la DEL et des photodiodes'),
        'h_tc': d(4, 'mm', 'hauteur de l\'étrier de la tête au-dessus du disque'),
    }
    if fr:
        C.update({
            'A_sf': s(v['Asf'], 'mm', f'fig. 3(a), p. 124, tableau : A du {v["modele"]} sans frein'),
            'L_frein': s('A - A_sf', 'mm', 'A avec frein (fig. 3(b)) − A sans frein (fig. 3(a)) : 35,5 pour les deux modèles'),
            'T_fr': s(0.32, 'N·m', 'I-6.1, p. 98 : Brake torque des β0.2iS et β0.3iS'),
            'J_fr': s(0.000002, 'kg·m²', 'I-6.1, p. 98 : Inertia increase'),
            'm_fr': s(0.2, 'kg', 'I-6.1, p. 98 : Weight increase (approx.)'),
            'P_fr': s(7, '-', 'I-6.1, p. 98 : 7 W sous 24 V c.c., 0,3 A'),
            'z_fr0': d('z_fl', 'mm', 'le carter du frein prolonge le corps carré derrière le flasque'),
            'z_fr1': d('z_cap', 'mm', 'jusqu\'au capot du codeur'),
            'k_lip': d('z_fl + h_bfl + e_lip', 'mm', 'contre-face des garnitures, derrière le logement du roulement arrière'),
            'r_lip': d(9, 'mm', 'alésage de la lèvre (au-dessus du logement du 695, 8,5)'),
            'r_dq': d(14.6, 'mm', 'rayon du disque du frein, sous les colonnettes'),
            'r_dqi': d(5.3, 'mm', 'alésage cannelé du disque'),
            't_dq': d(3.4, 'mm', 'épaisseur du disque : celle qui redonne, avec garnitures et moyeu, l\'inertie ajoutée publiée '
                                 '(2 × 10⁻⁶ kg·m², p. 98)'),
            't_gar': d(0.5, 'mm', 'épaisseur des garnitures'),
            'r_moy': d(5, 'mm', 'rayon du moyeu cannelé'),
            'L_moy': d(4, 'mm', 'longueur du moyeu'),
            'r_arm': d(8, 'mm', 'alésage de l\'armature'),
            't_arm': d(2.5, 'mm', 'épaisseur de l\'armature'),
            'L_ea': d(11, 'mm', 'longueur de la culasse de l\'électroaimant'),
            'r_eai': d(6, 'mm', 'alésage de la culasse de l\'électroaimant'),
            'r_bi': d(10.5, 'mm', 'rayon intérieur de la gorge de la bobine'),
            'r_bo': d(14, 'mm', 'rayon extérieur de la gorge de la bobine'),
            'p_bob': d(7, 'mm', 'profondeur de la gorge de la bobine'),
            'r_res': d(8.25, 'mm', 'cercle des ressorts, dans le pôle intérieur'),
            'R_res': d(1, 'mm', 'rayon moyen d\'un ressort'),
            'f_res': d(0.3, 'mm', 'rayon du fil des ressorts'),
            'pas_res': d(1, 'mm', 'pas des ressorts'),
            'p_res': d(5, 'mm', 'profondeur des puits des ressorts'),
            'r_col': d(16, 'mm', 'cercle des colonnettes, au-delà du disque'),
            'd_col': d(2, 'mm', 'diamètre des colonnettes'),
        })
    return C


def carre():
    h = 'c_b / 2'
    return {'polygone': [[h, f'-{h}', {'conge': 'r_cr'}], [h, h, {'conge': 'r_cr'}], [f'-{h}', h, {'conge': 'r_cr'}],
                         [f'-{h}', f'-{h}', {'conge': 'r_cr'}]]}


def corps40(z0, z1):
    return {'prisme': {'contours': [carre()], 'couches': [{'z': z0}, {'z': z1}]}}


def coins40(forme_m, forme_t):
    """Une forme aux deux trous de fixation (45°, 225°), une autre aux deux vis d'assemblage (135°, 315°)."""
    return [{'motif': {'forme': forme_m, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': 'a_t', 'tourner': False}},
            {'motif': {'forme': forme_t, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': '90 + a_t', 'tourner': False}}]


def poches40(z0, z1):
    return coins40({'cylindre': {'r': 'r_pm', 'z': [f'{z0} - eps_o', f'{z1} + eps_o']}},
                   {'cylindre': {'r': 'r_pt', 'z': [f'{z0} - eps_o', f'{z1} + eps_o']}})


def trous40(z0, z1):
    return coins40({'trou': {'d': 'd_t', 'z': [z0, z1]}}, {'trou': {'d': 'd_pvt', 'z': [z0, z1]}})


def encoches40(z0, z1):
    """Encoches du capot rond autour des têtes des vis (vue arrière de la fig. 3(a) : arcs autour des vis)."""
    return [{'cylindre': {'r': 'dk_vc / 2 + e_sh', 'z': [f'{z0} - eps_o', f'{z1} + eps_o'], 'centre': [x, y]}}
            for x, y in (('x_vc', 'y_vc'), ('-x_vc', 'y_vc'), ('-x_vc', '-y_vc'), ('x_vc', '-y_vc'))]


def gland(nom, z0, z1, y0, role):
    """Presse-étoupe (bloc à nez coupé) sur la face +y : contour dans le plan (y, z), épaisseur W_pe le long de x."""
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'presse-étoupe en thermoplastique noir (fig. 3(a), 3(b) : câbles sortant du moteur)'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': 'connecteur', 'carter': True,
            'construction': [{'prisme': {'axe': 'x', 'contours': [{'polygone': [
                [y0, z0], ['c_b / 2 + s_pe', z0], ['c_b / 2 + s_pe', f'{z1} - ch_pe'], ['c_b / 2 + s_pe - ch_pe', z1], [y0, z1]]}],
                'couches': [{'z': '-W_pe / 2'}, {'z': 'W_pe / 2'}]}}]}


def cable(nom, zc, role):
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'caoutchouc',
            'matiere_source': {'deduite': 'gaine de câble en élastomère noir'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'cable',
            'construction': [{'transformer': {'forme': {'cylindre': {'r': 'd_cab / 2', 'z': ['c_b / 2 + s_pe', 'c_b / 2 + s_pe + L_cab']}},
                                              'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, zc]}}]}


def exterieur_40(v):
    """Bride, corps carré, carter du frein (à l'arrière), capot rond du codeur, presse-étoupes et câbles de la bride □40."""
    fr = v['frein']
    peint = {'deduite': 'aluminium peint (teinte non publiée par B-65302EN : noir, choix de rendu)'}
    P = [
        {'nom': 'bride', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
         'role': 'bride carrée □{c_b} : {n_t} trous φ{d_t} sur φ{P_t} ; porte le roulement avant 699', 'animation': 'fixe',
         'eclate': [-1.6], 'fiche': 'servo_bride', 'carter': True,
         'construction': [corps40(0, 'e_b'),
                          {'percer': [{'revolution': {'profil': [[0, '-eps_o'], ['r_sh', '-eps_o'], ['r_sh', 'e_sh'], ['D_ra / 2', 'e_sh'],
                                                                 ['D_ra / 2', 'e_b + eps_o'], [0, 'e_b + eps_o']]}}]
                           + coins40({'trou': {'d': 'd_t', 'z': [0, 'e_b']}},
                                     {'taraudage': {'M': 'M_vt', 'z': ['e_b - p_tvt - e_sh', 'e_b']}})}]},
        {'nom': 'centrage', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'deduite': 'centrage usiné, aluminium nu'},
         'role': 'centrage φ{D_c} × {L_c} : aligne l\'arbre sur le réducteur', 'animation': 'fixe', 'eclate': [-1.9], 'fiche': 'servo_bride',
         'carter': True,
         'construction': [{'revolution': {'profil': [['D_col / 2', '-L_c'], ['D_c / 2', '-L_c', {'chanfrein': 'ch_r'}], ['D_c / 2', 0],
                                                     ['D_col / 2', 0]]}}]},
        {'nom': 'bride_epaulement', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'deduite': 'collet usiné, aluminium nu'},
         'role': 'collet φ{D_col} devant le centrage : loge le joint à lèvre', 'animation': 'fixe', 'eclate': [-2.1], 'fiche': 'servo_bride',
         'carter': True,
         'construction': [{'revolution': {'profil': [['D_ep / 2', '-L_col'], ['D_col / 2', '-L_col', {'chanfrein': 'ch_r'}], ['D_col / 2', 0],
                                                     ['D_ep / 2', 0]]}}]},
        {'nom': 'joint_arbre', 'groupe': 'servo', 'matiere': 'caoutchouc',
         'matiere_source': {'deduite': 'joint à lèvre en élastomère (IP65, II-2.1 p. 110), affleurant au collet'},
         'role': 'joint à lèvre φ{D_ep} sur l\'arbre φ{d_a} : étanchéité IP65', 'animation': 'fixe', 'eclate': [-2.3], 'fiche': 'joint_levre',
         'construction': [{'revolution': {'profil': [['d_a / 2', '-L_col'], ['D_ep / 2', '-L_col'], ['D_ep / 2', '-L_col + h_jt'],
                                                     ['d_a / 2 + e_sh', '-L_col + h_jt'], ['d_a / 2', '-L_col + h_jt - e_sh']]}}]},
        {'nom': 'carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
         'role': 'carter carré du stator □{c_b} : le stator y est emmanché', 'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'servo_carter',
         'carter': True,
         'construction': [corps40('e_b', 'z_st1'),
                          {'percer': [{'revolution': {'profil': [[0, 'e_b - eps_o'], ['r_epc', 'e_b - eps_o'], ['r_epc', 'z_fer0'],
                                                                 ['R_al', 'z_fer0'], ['R_al', 'z_st1 + eps_o'], [0, 'z_st1 + eps_o']]}}]
                           + trous40('e_b', 'z_st1')}]},
        {'nom': 'flasque_arriere', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
         'role': 'flasque arrière carré : ferme le moteur, porte le roulement 695 ; têtes des vis dans ses lamages', 'animation': 'fixe',
         'eclate': [1.9], 'fiche': 'servo_flasque', 'carter': True,
         'construction': [corps40('z_st1', 'z_fl'),
                          {'unir': [{'revolution': {'profil': [['D_rr / 2', 'z_fl - e_sh'], ['D_rr / 2 + e_moy', 'z_fl - e_sh'],
                                                               ['D_rr / 2 + e_moy', 'z_fl + h_bfl'], ['D_rr / 2', 'z_fl + h_bfl']]}}]},
                          {'percer': [{'revolution': {'profil': [[0, 'z_st1 - eps_o'], ['R_al', 'z_st1 - eps_o'], ['R_al', 'z_fl - e_fl'],
                                                                 ['r_shr', 'z_fl - e_fl'], ['r_shr', 'z_rr0'], ['D_rr / 2', 'z_rr0'],
                                                                 ['D_rr / 2', 'z_fl + h_bfl + eps_o'], [0, 'z_fl + h_bfl + eps_o']]}}]
                           + trous40('z_st1', 'z_fl - p_cb') + poches40('z_fl - p_cb', 'z_fl')}]},
        {'nom': 'vis_tirant', 'groupe': 'servo', 'matiere': 'acier_brunit',
         'matiere_source': {'deduite': 'vis CHC en acier à l\'oxyde noir (ISO 4762)'},
         'role': 'vis d\'assemblage M{M_vt} : serrent flasque, carter et bride (têtes dans les lamages des coins)', 'animation': 'fixe',
         'eclate': [2.4], 'fiche': 'servo_vis_tirant',
         'construction': [{'vis_iso4762': {'d': 'M_vt', 'L': 'L_vt', 'z_appui': 'z_fl - p_cb', 'sens': -1,
                                           'cercle': {'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': '90 + a_t'}}}]},
    ]
    if fr:
        P.append({'nom': 'frein_carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
                  'role': 'carter carré du frein (tranche de {L_frein} derrière le moteur, fig. 3(b)) : coins dégagés pour les vis',
                  'animation': 'fixe', 'eclate': [1.0, 1.0], 'fiche': 'servo_carter', 'carter': True,
                  'construction': [corps40('z_fr0', 'z_fr1'),
                                   {'percer': [{'revolution': {'profil': [[0, 'z_fr0 - eps_o'], ['r_lip', 'z_fr0 - eps_o'], ['r_lip', 'k_lip'],
                                                                          ['R_al', 'k_lip'], ['R_al', 'z_fr1 + eps_o'], [0, 'z_fr1 + eps_o']]}}]
                                    + poches40('z_fr0', 'z_fr1')}]})
    P += [
        {'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'puce',
         'matiere_source': {'deduite': 'capot du codeur en plastique noir (comme celui des βiS □60, I-2.1.3 p. 11)'},
         'role': 'capot rond du codeur φ{2 * R_cap}, sur une semelle carrée tenue par 4 vis M{M_vc}', 'animation': 'fixe', 'eclate': [3.2],
         'fiche': 'servo_capot', 'carter': True,
         'construction': [corps40('z_cap', 'z_cap + e_lev'),
                          {'unir': [{'revolution': {'profil': [['R_ci', 'z_cap + e_sh'], ['R_cap', 'z_cap + e_sh'], ['R_cap', 'A - e_cap'],
                                                               ['R_ci', 'A - e_cap']]}}]},
                          {'percer': [{'cylindre': {'r': 'R_ci', 'z': ['z_cap - eps_o', 'A - e_cap + eps_o']}}] + poches40('z_cap', 'z_cap + e_lev')
                           + encoches40('z_cap + e_lev', 'A - e_cap')
                           + [{'trou': {'d': 'M_vc + ch_r', 'z': ['z_cap', 'z_cap + e_lev'], 'centre': [x, y]}}
                              for x, y in (('x_vc', 'y_vc'), ('-x_vc', 'y_vc'), ('-x_vc', '-y_vc'), ('x_vc', '-y_vc'))]}]},
        {'nom': 'capot_codeur_dessus', 'groupe': 'servo', 'matiere': 'puce',
         'matiere_source': {'deduite': 'fond du capot du codeur, plastique noir'},
         'role': 'fond du capot du codeur', 'animation': 'fixe', 'eclate': [3.6], 'fiche': 'servo_capot', 'carter': True,
         'construction': [{'prisme': {'contours': [{'cercle': {'r': 'R_cap'}}], 'couches': [{'z': 'A - e_cap'}, {'z': 'A'}]}},
                          {'percer': encoches40('A - e_cap', 'A')}]},
        {'nom': 'vis_capot', 'groupe': 'servo', 'matiere': 'acier_brunit',
         'matiere_source': {'deduite': 'vis cruciformes à tête cylindrique bombée (vue arrière), acier à l\'oxyde noir'},
         'role': 'vis M{M_vc} du capot du codeur (4, vue arrière)', 'animation': 'fixe', 'eclate': [4.4], 'fiche': 'servo_vis_capot',
         'construction': [{'fusion': [{'cylindre': {'r': 'dk_vc / 2', 'z': ['z_cap + e_lev', 'z_cap + e_lev + k_vc'], 'centre': ['x_vc', 'y_vc']}},
                                      {'cylindre': {'r': '(M_vc - e_sh) / 2', 'z': ['z_cap + e_lev - L_vc', 'z_cap + e_lev'],
                                                    'centre': ['x_vc', 'y_vc']}}]}],
         'exemplaires': [{'translation': ['-2 * x_vc', 0, 0]}, {'translation': ['-2 * x_vc', '-2 * y_vc', 0]},
                         {'translation': [0, '-2 * y_vc', 0]}]},
        gland('connecteur', 'z_pg0', 'z_pg0 + h_pb', 'c_b / 2',
              'presse-étoupe du câble de puissance (U, V, W, terre' + (', frein' if fr else '') + ') : câble volant, fiche AMP D-3200M'),
        gland('connecteur_codeur', 'max(A - h_eb, z_cap + e_lev + k_vc)', 'A', 'y_pe', 'presse-étoupe du câble du codeur : câble volant, fiche AMP D-2100D'),
        cable('cable_puissance', 'z_pg0 + h_pb / 2', 'câble de puissance' + (' et du frein' if fr else '') + ' (amorce ; environ 300 mm)'),
        cable('cable_codeur', 'A - h_eb / 2', 'câble du codeur (amorce ; environ 300 mm)'),
    ]
    # le presse-étoupe du codeur épouse le capot rond
    P[-3]['construction'].append({'percer': [{'cylindre': {'r': 'R_cap', 'z': ['A - h_eb - eps_o', 'A + eps_o']}}]})
    # les vis du capot prennent dans la pièce qui finit au capot : flasque arrière, ou carter du frein
    porte = next(x for x in P if x['nom'] == ('frein_carter' if fr else 'flasque_arriere'))
    porte['construction'][-1]['percer'] += [{'taraudage': {'M': 'M_vc', 'z': ['z_cap + e_lev - L_vc - e_sh', 'z_cap'], 'centre': [x, y]}}
                                            for x, y in (('x_vc', 'y_vc'), ('-x_vc', 'y_vc'), ('-x_vc', '-y_vc'), ('x_vc', '-y_vc'))]
    return P


def famille_60(v):
    fr = v['frein']
    return {
        'coherence': [
            {'titre': 'Le carter garde de la paroi au droit des dégagements des coins', 'a': 'R_al + r_p', 'b': 'P_t / 2 - e_sh', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Le connecteur de puissance est sur le carter du stator', 'a': 'C + W_pw / 2', 'b': 'z_st1', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Le connecteur du codeur est sur le capot du codeur', 'a': 'B - l_bc / 2', 'b': 'z_st1', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Connecteur du codeur à la même distance de l\'arrière que sur le β0.5iS (capot du codeur commun, fig. 3(d))',
             'a': 'A - B', 'b': 'A_g - B_g', 'tol': 0.001},
        ] + ([{'titre': 'Le connecteur du frein est sur le carter du frein', 'a': 'z_cfr - W_cfr / 2', 'b': 'e_b', 'tol': 0,
               'comparaison': 'superieur'}] if fr else []),
        'fiches': {
            'servo_vis_capot': {'t': 'Vis du capot du codeur', 'cat': 'struct', 's': 'M3 à tête hexagonale',
                                'r': 'Quatre vis M3 tiennent le capot en plastique du codeur sur le carter (manuel FANUC, p. 11).'},
            'servo_fiche': {'t': 'Fiche de câble', 'cat': 'energie', 's': 'Type droit',
                            'r': 'La fiche du câble du robot, engagée sur l’embase du moteur : puissance (U, V, W, terre), codeur (liaison série) ou frein (24 V).',
                            'c': 'Le plan FANUC des moteurs « engagés » donne l’encombrement des fiches : jusqu’à 81 mm de l’axe pour la fiche du codeur.'},
        },
        'mesures': [{'piece': 'joint_arbre', 'z_min': '-L_c - e_ep'}, {'piece': 'connecteur', 'y_max': 'R_pw'},
                    {'piece': 'connecteur_codeur', 'y_max': 'R_cod'}, {'piece': 'fiche_puissance', 'y_max': 'R_fpw'},
                    {'piece': 'fiche_codeur', 'y_max': 'R_fcod'}]
                   + ([{'piece': 'connecteur_frein', 'y_max': 'R_cfr'}, {'piece': 'fiche_frein', 'y_max': 'R_ffr'}] if fr else []),
        'y_max': 'R_fcod', 'serres': [['vis_capot', 'carter']], 'frein_ou': ', frein de maintien à l’avant.',
        'roul_av': '6902 (15 × 28 × 7)', 'roul_ar': '606', 'frein_place': 'à l’avant du moteur', 'dist': 0.24,
    }


def famille_40(v):
    fr = v['frein']
    return {
        'coherence': [
            {'titre': 'Les dégagements des coins gardent de la paroi autour de l\'alésage', 'a': 'R_al + e_sh', 'b': 'P_t / 2 - r_pm', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Les têtes des vis du capot tiennent sur la semelle carrée', 'a': 'y_vc + dk_vc / 2', 'b': 'c_b / 2', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Le presse-étoupe de puissance est sur le corps carré (fig. 3(a), 3(b) : même place avec ou sans frein)',
             'a': 'z_pg0', 'b': 'e_b', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Le presse-étoupe du codeur est sur le capot rond', 'a': 'A - h_eb', 'b': 'z_cap + e_lev', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'La vis d\'assemblage prend dans la bride', 'a': 'z_fl - p_cb - L_vt', 'b': 'e_b - p_tvt', 'tol': 0.001},
        ],
        'fiches': {
            'servo_vis_capot': {'t': 'Vis du capot du codeur', 'cat': 'struct', 's': 'M2 cruciformes',
                                'r': 'Quatre petites vis tiennent la semelle du capot rond du codeur sur le corps carré.'},
            'servo_vis_tirant': {'t': 'Vis d’assemblage', 'cat': 'struct', 's': 'M3 à six pans creux',
                                 'r': 'Deux vis traversent le flasque arrière et le carter et se vissent dans la bride : elles serrent le moteur.',
                                 'c': 'Leurs têtes sont au fond des lamages des coins ; les deux autres coins portent les trous de fixation.'},
        },
        'mesures': [{'piece': 'joint_arbre', 'z_min': '-L_col'}, {'piece': 'bride_epaulement', 'rayon_max': 'D_col / 2', 'z_min': '-L_col'},
                    {'piece': 'connecteur', 'y_max': 'c_b / 2 + s_pe'}, {'piece': 'cable_codeur', 'y_max': 'c_b / 2 + s_pe + L_cab'},
                    {'piece': 'capot_codeur', 'z_min': 'z_cap'}, {'piece': 'vis_tirant', 'composantes': 'n_t'}],
        'y_max': 'c_b / 2 + s_pe + L_cab',
        'serres': [['vis_tirant', 'bride']],
        'frein_ou': ', frein de maintien à l’arrière, entre le moteur et le codeur.', 'roul_av': '699 (9 × 20 × 6)', 'roul_ar': '695',
        'frein_place': 'à l’arrière du moteur, entre le flasque et le codeur', 'dist': 0.17,
    }


EXT = {60: ext_60, 40: ext_40}
EXTERIEUR = {60: exterieur_60, 40: exterieur_40}
FAMILLE = {60: famille_60, 40: famille_40}


def pieces(v):
    return EXTERIEUR[v['bride']](v) + interieur(v)


def fiche(nom, v):
    fr, bride = v['frein'], v['bride']
    F = FAMILLE[bride](v)
    lp = pieces(v)
    noms = [p['nom'] for p in lp]
    coh = [
        {'titre': 'Inertie recalculée (rotor r_rot × L_fer + arbre) contre Rotor Inertia du catalogue (sans frein)', 'a': 'J_calc',
         'b': 'J_sans_frein', 'tol': 0.12, 'relative': True},
        {'titre': 'Le stator et ses têtes de bobines tiennent entre les paliers', 'a': 'L_fer + 2 * h_tb', 'b': 'z_ar - z_av', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les deux bobines d\'une encoche ne se touchent pas (au dos des becs)',
         'a': 'x_b0 * sin(radians(tau_e)) - (w_d / 2 + e_bob) * cos(radians(tau_e))', 'b': 0, 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'L\'épaulement du carter passe au-dessus des têtes de bobines', 'a': 'sqrt(x_b1 ** 2 + (w_d / 2 + e_bob) ** 2)', 'b': 'r_epc',
         'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'L\'épaulement du carter appuie sur la culasse du stator', 'a': 'r_epc', 'b': 'r_fond', 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'L\'étrier de la tête du codeur repose sur l\'embase', 'a': 'z_cd - h_tc', 'b': 'z_cap + h_bfl + e_sh', 'tol': 0.001},
        {'titre': 'Couple de pointe / constante de couple : courant de pointe plausible (≤ 20 A crête du variateur, data sheet)',
         'a': 'Tmax / Kt * sqrt(2)', 'b': 20, 'tol': 0, 'comparaison': 'inferieur'},
    ]
    if fr:
        coh += [
            {'titre': 'Inertie du disque, des garnitures et du moyeu du frein contre « Inertia increase » (p. 98)',
             'a': 'pi / 2 * (rho_acier * ((r_dq / 1000) ** 4 - (r_dqi / 1000) ** 4) * t_dq + rho_frot * 2 * ((r_dq / 1000) ** 4 - '
                  '((r_lip + e_sh) / 1000) ** 4) * t_gar + rho_acier * ((r_moy / 1000) ** 4 - (r_mfi / 1000) ** 4) * L_moy)',
             'b': 'J_fr', 'tol': 0.3, 'relative': True},
            {'titre': 'Rotor Inertia avec frein − sans frein (data sheets) = Inertia increase du frein (p. 98)',
             'a': 'Jm - ' + ('J_p' if v.get('calcule') else 'J_g'), 'b': 'J_fr', 'tol': 0.000000001},
            {'titre': 'Le frein tient dans sa tranche', 'a': 'k_lip + 2 * t_gar + t_dq + t_arm + e_air + L_ea', 'b': 'z_fr1', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Le disque du frein passe sous les colonnettes', 'a': 'r_dq + w_dk', 'b': 'r_col - d_col / 2', 'tol': 0, 'comparaison': 'inferieur'},
        ]
    coh += [
        {'titre': 'Rotor de rayon r_rot sur l\'allongement A_g − A_p contre l\'écart d\'inertie publié entre les deux tailles', 'a': 'J_cyl', 'b': 'J_g - J_p',
         'tol': 0.001, 'relative': True},
    ] + F['coherence']
    rotor = ['arbre', 'culasse_rotor', 'aimant', 'codeur_moyeu', 'codeur_disque', 'codeur_piste'] + (['frein_moyeu', 'frein_disque', 'frein_garniture'] if fr else [])
    titre = f'Servomoteur FANUC {v["modele"]}' + (' avec frein' if fr else '') + f' (bride □{bride})'
    fiche = {
        'format': 'fiche-composant/1',
        'identite': {'cle': v['cle'], 'nom': nom, 'titre': titre, 'fabricant': 'FANUC', 'reference': v['modele'] + (' avec frein' if fr else '') + f' ({v["spec"]})',
                     'type': 'servomoteur synchrone à aimants permanents, codeur absolu intégré' + (', frein de maintien à manque de courant' if fr else ''),
                     'demande': 'Remodéliser les servomoteurs des robots d\'après la documentation FANUC (plan des fiches, n° 1) : ' + v['robots']},
        'sources': SOURCES,
        'cotes': cotes(v),
        'coherence': coh,
        'groupes': [{'nom': 'servo', 'parent': None, 'role': titre + ' (fixe)'},
                    {'nom': 'servo_rotor', 'parent': 'servo', 'role': 'rotor : tourne à la vitesse du moteur (rapport du réducteur)'}],
        'pieces': lp,
        'integration': {'titre': 'servomoteur', 'titre_de': 'le servomoteur', 'u': 10, 'ao': 16, 'lmin': 4, 'tourne': ['servo_rotor'],
                        'enveloppe': {'r': 'r_env', 'z': ['-L_a', 'A']}, 'appui': 0},
        'fiches': {
            **F['fiches'],
            'org_' + v['cle']: {'t': titre, 'cat': 'act', 's': v['modele'],
                                'r': 'Moteur synchrone à aimants permanents, bride carrée de {c_b} mm, codeur absolu intégré'
                                     + (F['frein_ou'] if fr else '.'),
                                'n': [['Couple à l’arrêt', '{Ts} N·m'], ['Couple maximal', '{Tmax} N·m'], ['Vitesse maximale', '{N_max} tr/min'],
                                      ['Inertie du rotor', '{Jm * 10000} kg·cm²'], ['Masse', '{masse} kg'], ['Roulement avant', F['roul_av']]]
                                     + ([['Frein', '{T_fr} N·m, 24 V, {P_fr} W']] if fr else []),
                                'k': 'Référence de la taille déduite des vitesses et des couples des axes (docs/NOMENCLATURES.md) : FANUC ne la publie pas pour le robot.'},
        },
        'sous_ensembles': [
            {'id': 'stator', 't': 'Stator bobiné', 'cat': 'act', 'pieces': ['stator', 'bobinage', 'tete_bobines'],
             'r': 'Paquet de tôles de {L_fer} mm à 12 dents, une bobine par dent.'},
            {'id': 'rotor', 't': 'Rotor à aimants', 'cat': 'act', 'pieces': ['arbre', 'culasse_rotor', 'aimant'],
             'r': 'Rotor de φ{2 * r_rot} mm, 8 aimants NdFeB.'},
            {'id': 'paliers', 't': 'Paliers', 'cat': 'struct', 'pieces': [n for n in noms if n.startswith('roulement_')],
             'r': 'Roulement avant ' + F['roul_av'].split(' ')[0] + ' (référence FANUC), roulement arrière ' + F['roul_ar'] + ' (déduit).'},
        ] + ([{'id': 'frein', 't': 'Frein de maintien', 'cat': 'act', 'pieces': [n for n in noms if n.startswith('frein_')],
               'r': 'Frein à manque de courant ' + F['frein_place'] + ' : {T_fr} N·m, 24 V.'}] if fr else []) + [
            {'id': 'codeur', 't': 'Codeur', 'cat': 'capteur', 'pieces': [n for n in noms if n.startswith('codeur_')],
             'r': 'Codeur absolu sous le capot arrière en plastique.'},
            {'id': 'carter', 't': 'Carter et connectique', 'cat': 'struct',
             'pieces': [n for n in noms if n in ('bride', 'centrage', 'joint_arbre', 'carter', 'frein_carter', 'flasque_arriere', 'capot_codeur',
                                                   'capot_codeur_dessus', 'plaque', 'vis_capot', 'vis_tirant') or n.startswith(('connecteur', 'fiche_', 'cable_'))],
             'r': 'Bride, carter, capot du codeur ; embases et fiches des câbles.'},
        ],
        'apercu': {
            'facteur_eclate': 2.0,
            'gros_plans': [
                {'z': '(z_fer0 + z_fer1) / 2', 'vues': [
                    {'nom': 'stator_coupe', 'cible': [0, 0, '(z_fer0 + z_fer1) / 2'], 'azimut': -90, 'elevation': 89, 'distance': 0.16, 'focale': 85}]},
            ] + ([{'z': 'k_lip + t_gar + t_dq / 2', 'vues': [
                    {'nom': 'frein_coupe', 'cible': [0, 0, 'k_lip'], 'azimut': -60, 'elevation': 60, 'distance': 0.16, 'focale': 85}]}] if fr else []) + [
                {'z': 'z_cd + t_cd + e_sh / 4', 'vues': [
                    {'nom': 'codeur_coupe', 'cible': [0, 0, 'z_cd'], 'azimut': -60, 'elevation': 55, 'distance': 0.16, 'focale': 85}]},
            ],
            'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400], 'vues': [
                {'nom': 'coupe_detail', 'cible': [0, 0, 'A / 2'], 'azimut': -90, 'elevation': 3, 'distance': F['dist'], 'focale': 85}]}],
        },
        'controle': {
            'tolerance': 0.05,
            'boite': {'x_min': '-c_b / 2', 'x_max': 'c_b / 2', 'y_min': '-c_b / 2', 'y_max': F['y_max'], 'z_min': '-L_a', 'z_max': 'A'},
            'mesures': [
                {'piece': 'bride', 'x_max': 'c_b / 2', 'y_min': '-c_b / 2', 'z_min': 0},
                {'piece': 'centrage', 'rayon_max': 'D_c / 2', 'z_min': '-L_c'},
                {'piece': 'arbre', 'z_min': '-L_a', 'rayon_min': 0},
                {'piece': 'capot_codeur_dessus', 'z_max': 'A'},
                {'piece': 'stator', 'composantes': 1, 'rayon_max': 'R_al'},
                {'piece': 'bobinage', 'composantes': '2 * Z_enc'},
                {'piece': 'tete_bobines', 'composantes': 'Z_enc'},
                {'piece': 'roulement_avant_billes', 'composantes': 'Z_ra'},
            ] + F['mesures'] + ([{'piece': 'frein_ressort', 'composantes': 'n_res'}] if fr else []),
            'masse': {'attendu': 'masse', 'tol': 0.3, 'exclure': [n for n in noms if n.startswith(('fiche_', 'cable_'))],
                      'note': 'tolérance large : l\'inertie publiée borne la longueur de la partie active (L_fer), le reste de la masse publiée est '
                              'dans des pièces que le plan ne montre pas (matières du carter et du codeur, imprégnation des bobinages) ; '
                              'l\'écart est donné dans le rapport, pas comblé par des pièces inventées',
                      'masses_volumiques': {'peinture_noire': 'rho_alu', 'alu': 'rho_alu', 'alu_brut': 'rho_alu', 'acier': 'rho_acier',
                                            'acier_sombre': 'rho_acier', 'acier_rectifie': 'rho_acier', 'acier_brunit': 'rho_acier',
                                            'ressort': 'rho_acier', 'toles': 'rho_toles', 'cuivre_emaille': 'rho_cu', 'aimant_n': 'rho_aim',
                                            'aimant_s': 'rho_aim', 'puce': 'rho_pbt', 'plastique': 'rho_pbt', 'pcb': 'rho_pcb', 'verre': 'rho_verre',
                                            'del': 'rho_pbt', 'friction': 'rho_frot', 'caoutchouc': 'rho_cao'}},
            'contacts_serres': [['stator', 'carter']] + F['serres'],
        },
        'budget': {'corde': 0.02, 'triangles': 140000, 'piece': 30000, 'site': {'triangles': 520000, 'piece': 110000}},
    }
    return fiche


def ecrire(nom, data):
    chemin = os.path.join(SPECS, nom + '.json')
    with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(chemin)


if __name__ == '__main__':
    for k, v in {**V60, **V40}.items():
        ecrire(f'servomoteur_fanuc_{k}', fiche(f'servomoteur_fanuc_{k}', v))

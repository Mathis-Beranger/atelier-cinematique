"""Génère les fiches des servomoteurs FANUC βiS (outils/modeles/specs/servomoteur_fanuc_*.json) d'après le manuel du fabricant.

    py -3.12 outils/modeles/specs/generateurs/servo_fanuc_bis.py

Une variante = un modèle (β0.4/5000iS…) avec ou sans frein. Toutes les grandeurs sont des cotes nommées : celles du manuel FANUC
B-65302EN (édition 01 : plans d'encombrement, fiches techniques, frein ; édition 08 : plans redessinés, connecteurs, brochage) et du
catalogue NSK des roulements portent leur page ; les formes que les plans dessinent sans les coter (encoches des coins, visserie,
embases, capot) sont mesurées sur leurs tracés vectoriels, donc « deduite » ; l'intérieur des βiS n'est pas publié : « deduite » aussi,
avec son raisonnement. Repère du servomoteur de l'atelier
(servomoteur_ac, interieurs_proceduraux.py) : face d'appui de la bride en z = 0, arbre vers −z, corps vers +z ; connecteurs du côté
+y. Mêmes noms de pièces et de groupes que l'organe « servo » de l'atelier partout où la pièce existe (meca.js, fiches.js, insp.js).
"""
import json
import os

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
CONSULTE = '2026-12-09'

F1 = 'F1'      # FANUC B-65302EN/01
F8 = 'F8'      # FANUC B-65302EN/08
F2 = 'F2'      # FANUC, brochure αi-B / βi-B
N1 = 'N1'      # NSK E126h
N2 = 'N2'      # NSK, page produit 6902

SOURCES = [
    {'id': F1, 'titre': 'FANUC AC Servo Motor βiS series, Descriptions : II-3 Outline drawings (fig. 3(a) à 3(i), p. 124 à 132), '
                        'II-2.2 Data sheet (p. 113 à 117), II-2.1 Common specifications (p. 110, roulement avant), I-6.1 Brake '
                        'specifications (p. 98), I-2.1.3 (p. 11, capot du codeur)',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-65302EN/01', 'consulte': CONSULTE,
     'note': 'manuel remis par FANUC à ses clients (pas de copie publique sur le site du fabricant) : cité par son numéro'},
    {'id': F8, 'titre': 'FANUC AC SERVO MOTOR βi-B / βi series, Descriptions : 1.3.3.1 Models βiS 0.2 and βiS 0.3 (p. 50 à 55), annexe C, plans des '
                        'βiS 0.4 à 1 (p. 192 et 193), 1.3.4.2 Brake connectors (p. 77), 1.4.1.2 Connecting Pulsecoder (p. 84), '
                        '1.4.2.5 Example of nameplate (p. 88), 3.1.2 (p. 162 et 163, capot en plastique)',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-65302EN/08', 'consulte': '2026-12-21',
     'note': 'même manuel, édition 08 : plans vectoriels, sur lesquels sont mesurées les formes non cotées (± 0,1 mm)'},
    {'id': F2, 'titre': 'αi-B series SERVO, βi-B series SERVO (Servo_alphai(E)-21), p. 2 et 5 : photographies de la gamme : bride et arbre en métal '
                        'nu, corps et connecteurs noirs, plaque signalétique jaune près de la bride',
     'editeur': 'FANUC', 'nature': 'fabricant', 'url': 'https://www.fanuc.com/fmm/my/product/catalog/Servo_alphai(E)-21.pdf', 'consulte': '2026-12-21'},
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


def m60(v, quoi):
    """Cote mesurée sur le plan vectoriel des βiS 0.4 à 1 (F8, p. 193, vues d'un β0.5iS avec frein : □60 = 66,2 points)."""
    return d(v, 'mm', f'{quoi} ; mesuré sur les tracés vectoriels de B-65302EN/08, p. 193')


def m40(v, quoi):
    """Cote mesurée sur le plan vectoriel des βiS 0.2 et 0.3 (F8, p. 50 sans frein, p. 51 avec frein)."""
    return d(v, 'mm', f'{quoi} ; mesuré sur les tracés vectoriels de B-65302EN/08, p. 50 et 51')


# ---------------------------------------------------------------------------------------------------------------------------
# Variantes (bride de 60 : fig. 3(d) sans frein p. 127, fig. 3(e) avec frein p. 128)
V60 = {
    'b04is': dict(bride=60, modele='β0.4/5000iS', spec='A06B-0114-B□0□', frein=False, A=75, B=65, C=34.5, Af=101.5, masse=0.8, Jm=0.00001,
                  p_ds=115, Ts=0.4, Tmax=1, Pr=0.13, Kt=0.112, cle='servo60',
                  robots='SR-3iA J1 (déduit : β0.4iS sans frein, docs/NOMENCLATURES.md § 3.2)'),
    'b05is_frein': dict(bride=60, modele='β0.5/5000iS', spec='A06B-0115-B□0□', frein=True, A=116, B=106, C=75.5, Asf=89.5, masse=1.4,
                        Jm=0.000027, p_ds=116, Ts=0.65, Tmax=2.5, Pr=0.2, Kt=0.223, cle='servo60f',
                        robots='LR Mate 200iD J2 (déduit : β0.5iS avec frein, docs/NOMENCLATURES.md § 2.2)'),
    # β0.4iS avec frein : A, B et C sont publiés (F8, p. 193) ; la masse et l'inertie sont celles du β0.4iS sans frein plus ce que le frein ajoute
    # (0,4 kg, 0,000009 kg·m² : I-6.1, p. 98), d'où « calcule » : ces deux cotes sont notées déduites dans la fiche.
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
        'B': s(v['B'], 'mm', f'annexe C, p. {193 if v["frein"] else 192}, tableau : B du {v["modele"]} (axe du connecteur du codeur)', F8),
        'C': s(v['C'], 'mm', f'annexe C, p. {193 if v["frein"] else 192}, tableau : C du {v["modele"]} (axe du connecteur de puissance)', F8),
        'R_pw': s(37.6, 'mm', f'{fig}, vue de côté : 37,6 de l\'axe à la face du connecteur de puissance'),
        'W_pw': s(15.8, 'mm', f'{fig}, vue de côté : largeur 15,8 du connecteur de puissance le long de l\'axe'),
        'R_cod': s(37.7, 'mm', f'{fig}, vue de côté : 37,7 de l\'axe au connecteur du codeur'),
        'D_cod': s(16.8, 'mm', f'{fig}, vue de côté : φ16,8 du connecteur du codeur'),
        'L_cx': s(30.9, 'mm', 'annexe C, p. 192, vues arrière « connector engagement » : 30,9, largeur transversale du connecteur de puissance', F8),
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
        'L_arr': m60(29.7, 'du joint du capot à l\'arrière ; ne change pas d\'un modèle à l\'autre (A − B = 10 et A − C = 40,5 pour les trois)'),
        'R_cc': m60(5.3, 'congé rentrant des encoches des coins, centré sur le trou de fixation : la place de la tête de vis M5'),
        'y_en': d('P_t / 2 * cos(radians(a_t)) - R_cc', 'mm', 'parois des encoches des coins, à ± 19,45 des axes (mesuré ± 19,4 à 19,7) : elles vont de la bride à '
                                                             'l\'arrière du moteur'),
        'r_ca': m60(2, 'arrondi des arêtes entre les flancs et les encoches'),
        'R_al': d(27, 'mm', 'alésage du carter = diamètre extérieur du stator : 3 de paroi sur les plats, 2,7 au droit des encoches (35 − 5,3 − 27)'),
        'D_ep': d(15, 'mm', 'saillie de 0,5 autour de l\'arbre mesurée sur la vue de côté (fig. 3(d)) : φ15 ; c\'est la face du joint à lèvre'),
        'D_cr': m60(25, 'cercle φ25 de la face du centrage (vue de face) : dessiné en creux de p_cr'),
        'p_cr': d(0.4, 'mm', 'profondeur du creux φ25 du centrage (le plan n\'en montre que le cercle)'),
        # ----- déduites : visserie (vues de face, de côté et arrière) -----
        'M_v': d(3, 'mm', 'vis à six pans creux de la bride (4) et du capot (4) : têtes φ5,5 × 3 mesurées, donc M3 (ISO 4762)'),
        'x_vb': m60(26.6, 'vis de la bride à ± 26,6 (vers les flancs)'),
        'y_vb': m60(16, 'et ± 16,0 de l\'axe'),
        'r_pv': m60(3.1, 'demi-largeur des encoches des têtes de la bride, ouvertes sur les flancs'),
        'p_vb': m60(3.5, 'profondeur de ces encoches depuis la face d\'appui'),
        'L_vb': d(12, 'mm', 'longueur des vis de la bride : traversent 2,5 de bride et prennent 9,5 dans le carter'),
        'x_vc': m60(26.4, 'vis du capot à ± 26,4'),
        'y_vc': m60(16, 'et ± 16,0 de l\'axe'),
        'L_can': m60(23.85, 'du siège des têtes des vis du capot à l\'arrière (canaux ouverts sur les flancs, les coins et l\'arrière)'),
        'x_can': m60(23.4, 'fond des canaux des vis du capot'),
        'y_can': m60(12.9, 'bord intérieur de ces canaux ; l\'autre rejoint l\'encoche du coin'),
        'r_can': m60(2.9, 'arrondi du fond de ces canaux, autour de la tête'),
        'L_vc': d(12, 'mm', 'longueur des vis du capot : traversent 5,8 de capot et de joint et prennent 6,2 (deux diamètres) dans le carter'),
        'z_vc': d('A - L_can', 'mm', 'siège des têtes des vis du capot'),
        'e_jc': m60(1, 'joint du capot du codeur : deux traits à 86,3 et 87,3 pour A = 116'),
        'r_ar': m60(2, 'arrondi de l\'arête arrière du capot'),
        'd_pvt': d(3.4, 'mm', 'passage des vis M3 (ISO 273, série moyenne)'),
        # ----- déduites : connecteurs -----
        'L_em': m60(34.3, 'longueur transversale de la semelle des embases de puissance et de frein'),
        'W_em': m60(20.4, 'largeur axiale de la semelle de l\'embase de puissance'),
        'W_emf': m60(18.8, 'largeur axiale de la semelle de l\'embase du frein'),
        'e_em': m60(2.5, 'épaisseur de ces semelles'),
        'r_em': d(3, 'mm', 'arrondi des coins des semelles (face dessinée p. 77)'),
        'r_pw': d(2.5, 'mm', 'arrondi des coins extérieurs du connecteur (face dessinée p. 77)'),
        'l_lob': m60(7.35, 'largeur des deux oreilles du connecteur (vue de face)'),
        'h_pl': m60(4.35, 'plancher entre les oreilles, au-dessus du corps'),
        'h_mi': m60(6, 'bloc des contacts, au-dessus du corps'),
        'c_mi': m60(13.2, 'côté du bloc des contacts'),
        'p_ct': d(5.6, 'mm', 'entraxe des quatre contacts (connecteur Molex 55619-0401 du frein, face dessinée p. 77 : deux rangées de deux)'),
        'c_ct': d(4.4, 'mm', 'côté des alvéoles des contacts'),
        'a_br': d(1.6, 'mm', 'largeur des broches'),
        'e_br': d(0.8, 'mm', 'épaisseur des broches'),
        'd_gl': d(3.6, 'mm', 'trous des oreilles (vis et guides, p. 77 : deux de chaque par connecteur, en diagonale)'),
        'e_gl': d(8, 'mm', 'entraxe des trous d\'une oreille'),
        'd_vx': m60(5.5, 'tête bombée des vis de la platine du codeur'),
        'k_vx': m60(1.7, 'hauteur de ces têtes'),
        'L_pt': d('2 * y_en', 'mm', 'platine du connecteur du codeur : toute la largeur entre les encoches (38,8 mesuré)'),
        'l_pt': m60(20, 'platine : longueur axiale, jusqu\'à l\'arrière'),
        'e_pt': m60(2, 'platine : épaisseur, dont la moitié est encastrée dans le capot'),
        'x_vp': m60(16.1, 'vis de la platine à ± 16,1'),
        'z_vp': m60(6.6, 'et ± 6,6 de l\'axe du connecteur'),
        'e_cc': d(1.2, 'mm', 'paroi du fût du connecteur du codeur'),
        'p_cc': d(4, 'mm', 'profondeur du fût (JAE JN2AS10UL1-R, p. 84 : dix contacts, 3 + 4 + 3)'),
        'p_px': d(3, 'mm', 'entraxe des contacts du codeur dans une rangée'),
        'p_py': d(2.6, 'mm', 'entraxe des rangées'),
        'd_px': d(1, 'mm', 'diamètre des broches du codeur'),
        'L_pl': m60(45.6, 'cartouche FANUC de la vue arrière : longueur'),
        'l_pl': m60(10.5, 'cartouche : largeur'),
        'y_pl': m60(-8.3, 'cartouche : axe, du côté opposé aux connecteurs'),
        'e_pl': d(0.4, 'mm', 'cartouche en creux de 0,4, lettres en relief au ras de la face (le plan n\'en donne que le contour)'),
        'r_pl': d(2, 'mm', 'arrondi du cartouche'),
        'h_lg': m60(6.6, 'hauteur des lettres du cartouche'),
        'L_lg': m60(40, 'longueur du mot'),
        # plaque signalétique : jaune, près de la bride, du côté des connecteurs (F2, p. 2 et 5) ; libellé d'après l'exemple de plaque du codeur (F8, p. 88)
        'L_et': d(33, 'mm', 'plaque signalétique : largeur du plat entre les encoches, moins une marge'),
        'l_et': d(14, 'mm', 'plaque signalétique : hauteur, la place libre entre la bride et l\'embase de puissance du β0.4iS'),
        'z_et': d('(z_st0 + C - W_em / 2) / 2', 'mm', 'plaque signalétique : au milieu du plat, entre le joint avant du carter et l\'embase de puissance'),
        # fiches de câble droites (F8, p. 192, « connector engagement drawing (straight) »)
        'y_f1': m60(45.7, 'fiche de puissance : fin du corps de 30,9 (depuis l\'axe)'),
        'y_f2': m60(52.5, 'fiche de puissance : fin du col carré'),
        'c_f2': m60(15.6, 'fiche de puissance : col carré'),
        'r_f3': m60(7.6, 'fiche de puissance : rayon du serre-câble'),
        'r_vm': m60(8.85, 'fiche du codeur : rayon de l\'écrou moleté'),
        'r_fcb': m60(7.15, 'fiche du codeur : rayon du corps'),
        'r_fce': m60(7.75, 'fiche du codeur : rayon de l\'écrou du serre-câble'),
        'r_scl': m60(5.3, 'fiche du codeur : bout du serre-câble'),
        'w_fen': d(10, 'mm', 'fenêtre de passage des fils sous une embase (dans la paroi)'),
        'h_fen': d(7, 'mm', 'largeur de la tête de lecture, et hauteur de la fenêtre du frein'),
        'e_bc': d(1.5, 'mm', 'épaisseur de la DEL et des photodiodes'),
        'a_ci': d('degrees(asin(l_ci / R_ci))', 'deg', 'angle où la cavité ronde rejoint ses dégagements'),
        'n_ml': d(18, '-', 'crans du moletage de la fiche du codeur'),
        'y_ml': m60(42.9, 'fiche du codeur : fin de l\'écrou moleté (depuis l\'axe)'),
        'y_bg': m60(49.4, 'fiche du codeur : fin de la bague'),
        'y_gg': m60(59.8, 'fiche du codeur : fin du corps'),
        'y_ec': m60(63.8, 'fiche du codeur : début de l\'écrou du serre-câble'),
        'y_ef': m60(75, 'fiche du codeur : fin de cet écrou'),
        'd_fco': d(12, 'mm', 'trou de passage des fils du codeur, sous la platine'),
        'r_env': s('r_coin', 'mm', 'enveloppe radiale : cercle des coins abattus'),
        'r_mfi': d('d_ra / 2', 'mm', 'alésage du moyeu du frein : le frein est à l\'avant, sur la portée du roulement avant'),
        'z_st1': d('A - L_arr', 'mm', 'fin du carter du stator : début du capot du codeur'),
        'z_fl': d('z_st1', 'mm', 'face arrière du flasque (logé dans le carter) : celle du carter'),
        'z_cap': d('z_st1', 'mm', 'le codeur se pose sur le flasque, dans le plan du joint du capot'),
        'z_cp0': d('z_st1 + e_jc', 'mm', 'le capot du codeur commence derrière son joint'),
        'R_ci': d(25.6, 'mm', 'cavité ronde du capot du codeur : 1,1 de paroi au fond des canaux des vis'),
        'y_ci': d(27.8, 'mm', 'cavité du capot : dégagements plats, 2,2 de paroi sur les flancs'),
        'l_ci': d(11, 'mm', 'demi-largeur de ces dégagements'),
        'z_ff': (s('z_cfr', 'mm', 'les fils du frein sortent sous son embase') if v['frein'] else d(0, 'mm', 'pas de frein')),
        'z_fco': d('B', 'mm', 'les fils du codeur sortent dans l\'axe de son connecteur'),
        'y_fco': d('c_b / 2 - e_pt / 2', 'mm', 'et finissent sous la platine'),
    }
    if v['frein']:
        C.update({
            'A_sf': s(v['Asf'], 'mm', f'fig. 3(d), p. 127, tableau : A du {v["modele"]} sans frein'),
            'L_frein': s('A - A_sf', 'mm', 'A avec frein (fig. 3(e)) − A sans frein (fig. 3(d)) : le frein ajoute 26,5 pour les trois modèles'),
            'z_cfr': s(14, 'mm', 'fig. 3(e), p. 128 : axe du connecteur du frein à 14 de la face d\'appui'),
            'y_ff': d(25.6, 'mm', 'fils du frein : passage dans l\'entaille de l\'électroaimant et de l\'armature'),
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
        'e_bob': d(1.8, 'mm', 'épaisseur d\'une bobine de chaque côté de la dent, près du bec (les deux bobines d\'une encoche ne se touchent pas)'),
        'e_bo2': d(2.6, 'mm', 'épaisseur de la bobine côté culasse : l\'encoche s\'élargit, le bobinage suit en un gradin'),
        'x_bm': d('(x_b0 + x_b1) / 2', 'mm', 'gradin de la bobine, à mi-profondeur de l\'encoche'),
        'j_b': d(0.15, 'mm', 'isolant entre bobine et tôles'),
        'x_b0': d('r_bec + h_chf + j_b', 'mm', 'début radial de la bobine, derrière le bec'),
        'x_b1': d('sqrt(r_fond ** 2 - (w_d / 2 + e_bo2) ** 2) - j_b', 'mm', 'fin radiale de la bobine, contre le fond d\'encoche'),
        'h_tb': d(4, 'mm', 'saillie des têtes de bobines (bobinage concentré : têtes courtes)'),
        'r_tb': d(1.6, 'mm', 'arrondi des têtes de bobines (rayon de pliage du fil au coin de la dent, plus l\'épaisseur bobinée)'),
        'r_ti': d(0.4, 'mm', 'arrondi intérieur des bobines'),
        'e_iso': d(0.8, 'mm', 'embout isolant : épaisseur entre les tôles et la tête de bobine'),
        'e_lev': d(0.9, 'mm', 'embout isolant : épaisseur des joues qui retiennent la bobine'),
        'l_ji': d(3, 'mm', 'embout isolant : demi-largeur de la joue intérieure (sous le bec de la dent)'),
        'l_je': d(4, 'mm', 'embout isolant : demi-largeur de la joue extérieure'),
        'e_lis': d(0.3, 'mm', 'dépassement des joues au-delà de la bobine'),
        # carte de connexion et fils de phase
        'z_cx0': d('z_fer1 + h_tb + e_lis', 'mm', 'carte de connexion : posée sur les joues des embouts, côté codeur'),
        'e_cx': d(1.2, 'mm', 'épaisseur de la carte de connexion (circuit imprimé en anneau)'),
        'z_cx1': d('z_cx0 + e_cx', 'mm', 'dessus de la carte de connexion'),
        'r_cx0': d('r_si + 1', 'mm', 'rayon intérieur de la carte de connexion : dégage le rotor'),
        'r_cx1': d('r_fond + e_iso', 'mm', 'rayon extérieur de la carte de connexion'),
        'r_sd': d(0.6, 'mm', 'rayon des points de soudure des départs de bobines'),
        'h_sd': d(0.5, 'mm', 'hauteur des points de soudure'),
        'y_f0': d(20.5, 'mm', 'départ des fils de phase sur la carte'),
        'h_fil': d(1.7, 'mm', 'hauteur de l\'axe des fils au-dessus de la carte'),
        'z_fil': d('z_cx1 + h_fil', 'mm', 'les trois fils de phase sortent à cette hauteur, sous l\'embase de puissance'),
        'r_fil': d(0.75, 'mm', 'rayon des fils de phase isolés'),
        'p_fil': d(2.6, 'mm', 'entraxe des fils de phase'),
        'pli_f': d(1.4, 'mm', 'rayon de pliage des fils'),
        'h_ff': d(3.2, 'mm', 'hauteur de la fenêtre des fils de phase'),
        'ch_a': d(0.5, 'mm', 'chanfreins de l\'arbre'),
        'e_fi': d(0.02, 'mm', 'filet entre deux corps empilés d\'une même pièce : ils ne partagent pas leurs arêtes (maillage fermé)'),
        'e_jl': d(0.9, 'mm', 'joint à lèvre : épaisseur de l\'armature et des lèvres'),
        'e_jx': d(0.8, 'mm', 'largeur d\'une empreinte cruciforme ; arrondi des coins de la plaque'),
        # ----- plaque signalétique (texte : exemple de plaque du manuel, F8 p. 88 ; format déduit) -----
        'e_et': d(0.2, 'mm', 'épaisseur de la plaque (feuille collée)'),
        'e_tx': d(0.06, 'mm', 'épaisseur dessinée de l\'encre'),
        'x_tx': d('e_jx + e_jx - L_et / 2', 'mm', 'marge gauche des textes'),
        'h_t1': d(2.8, 'mm', 'hauteur du nom FANUC'),
        'h_t2': d(1.5, 'mm', 'hauteur des autres lignes'),
        'p_tx': d(2.4, 'mm', 'interligne des textes de la plaque'),
        'y_t4': d('e_jx - l_et / 2 + e_jx / 2', 'mm', 'ligne de base de la dernière ligne'),
        'y_t3': d('y_t4 + p_tx', 'mm', 'troisième ligne'),
        'y_t2': d('y_t3 + p_tx', 'mm', 'deuxième ligne'),
        'y_t1': d('y_t2 + p_tx', 'mm', 'première ligne'),
        'm_qr': d(0.6, 'mm', 'côté d\'un module du code 2D'),
        'x_qr': d('L_et / 2 - e_jx - e_jx - (2 * (2 * 2) + 1) * m_qr', 'mm', 'code 2D : bord gauche (9 modules)'),
        'y_qr': d('y_t2 + 0.5', 'mm', 'code 2D : bord bas'),
        # ----- déduites : codeur (« Pulsecoder », non décrit) -----
        'r_cd': d(19, 'mm', 'rayon du disque du codeur'),
        'n_gr': d(72, '-', 'traits de la piste incrémentale : dessinés gros pour se voir ; un vrai codeur en a des milliers'),
        'w_gr': d(0.6, 'mm', 'largeur d\'un trait'),
        'l_gr': d(1.8, 'mm', 'longueur radiale d\'un trait'),
        'j_gr': d(0.5, 'mm', 'intervalle entre deux pistes'),
        'e_gr': d(0.06, 'mm', 'épaisseur dessinée du dépôt de chrome'),
        'r_en': d(22, 'mm', 'cercle des trois entretoises de la carte du codeur'),
        's_en': d(4, 'mm', 'entretoises hexagonales : cote sur plats'),
        'r_ve': d(1.9, 'mm', 'têtes des vis des entretoises (M2) : rayon'),
        'k_ve': d(1.3, 'mm', 'hauteur de ces têtes (ISO 7045, M2)'),
        't_cd': d(1, 'mm', 'épaisseur du disque de verre'),
        'r_cm': d(6, 'mm', 'rayon du moyeu du disque'),
        'h_cm': d(5.5, 'mm', 'hauteur du moyeu du disque'),
        'e_pcb': d(1.6, 'mm', 'épaisseur de la carte (circuit imprimé courant)'),
        'r_pcb': d(24.5, 'mm', 'rayon de la carte du codeur'),
        # composants de la carte (représentation : le circuit du « Pulsecoder » n'est pas publié)
        'z_cp': d('z_pcb + e_pcb', 'mm', 'face des composants de la carte'),
        'e_bt': d(0.15, 'mm', 'hauteur des boîtiers au-dessus de la carte'),
        'a_qf': d(9, 'mm', 'circuit principal, boîtier carré à pattes sur quatre côtés'),
        'x_qf': d(-11.5, 'mm', 'circuit principal : place, hors du trou central'),
        'y_qf': d(-5, 'mm', 'circuit principal : place, à l\'opposé de la prise'),
        'p_qf': d(0.8, 'mm', 'pas de ces pattes'),
        'a_so': d(6, 'mm', 'boîtiers SO-8 : longueur'),
        'b_so': d(4, 'mm', 'boîtiers SO-8 : largeur'),
        'p_so': d(1.27, 'mm', 'boîtiers SO-8 : pas des pattes'),
        'x_so': d(9, 'mm', 'boîtiers SO-8 : place'),
        'y_so': d(6, 'mm', 'boîtiers SO-8 : de part et d\'autre, à ± y_so'),
        'l_pa': d(1, 'mm', 'saillie d\'une patte'),
        'w_pa': d(0.35, 'mm', 'largeur d\'une patte'),
        'e_pa': d(0.2, 'mm', 'épaisseur d\'une patte'),
        'h_bo': d(1.4, 'mm', 'hauteur des boîtiers'),
        'a_cm': d(2, 'mm', 'condensateurs et résistances : longueur (format 0805)'),
        'b_cm': d(1.25, 'mm', 'condensateurs et résistances : largeur (format 0805)'),
        'h_cm8': d(0.8, 'mm', 'condensateurs et résistances : hauteur'),
        'r_cp': d(17.5, 'mm', 'cercle où ils sont dessinés'),
        'n_cp': d(9, '-', 'nombre de petits composants dessinés'),
        'a_pr': d(11, 'mm', 'prise du câble du codeur sur la carte : longueur'),
        'y_pr0': d(12.5, 'mm', 'prise : bord côté axe'),
        'y_pr1': d(17, 'mm', 'prise : face des fils'),
        'h_pr': d(4, 'mm', 'prise : hauteur'),
        'z_pr': d('z_cp + h_pr / 2', 'mm', 'axe des fils du codeur à la prise'),
        'r_fc': d(0.45, 'mm', 'rayon des fils du codeur'),
        'p_fc': d(1.8, 'mm', 'leur entraxe'),
        'a_fc': d(3, 'mm', 'leur départ droit'),
        'n_en': d(3, '-', 'entretoises de la carte'),
        'a_mp': d(20, 'deg', 'demi-angle du méplat de la carte (détrompeur)'),
        'a_c0': d(50, 'deg', 'petits composants : rangée centrée du côté opposé à la prise, à partir de 50° de l\'axe x'),
        # roulements : gorges
        'k_g': d(0.52, '-', 'rayon de gorge des roulements rigides : 0,52 Dw (valeur usuelle des chemins de roulement)'),
        'k_ep': d(0.32, '-', 'hauteur des épaulements : 0,32 Dw sous le centre de la bille'),
        'j_cg': d(0.1, 'mm', 'jeu des alvéoles de la cage autour des billes'),
        'w_pst': d(6.5, 'mm', 'largeur radiale des pistes gravées, de la tête et du réticule du codeur'),
        'e_cg': d(0.36, '-', 'épaisseur radiale de la cage : 0,36 Dw, entre les épaulements des deux bagues (0,64 Dw)'),
        'k_cb': d(0.62, '-', 'fond de la cage : 0,62 Dw sous le centre des billes'),
        'k_ch': d(0.2, '-', 'doigts de la cage : 0,2 Dw au-dessus du centre des billes (cage à encliqueter)'),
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
        'rho_pa': d(1.14, 'g/cm³', 'polyamide des cages'),
        'rho_lai': d(8.4, 'g/cm³', 'laiton des broches et des entretoises'),
    }
    if v['frein']:
        C.update({
            'r_lip': d(17.5, 'mm', 'alésage de la lèvre du carter du frein (face d\'appui des garnitures)'),
            'e_lip': d(2.5, 'mm', 'épaisseur de la lèvre du carter du frein'),
            'r_dq': d(23, 'mm', 'rayon du disque du frein : 23, sous les colonnettes ; recoupé par l\'inertie publiée du frein (cohérence)'),
            'r_dqi': d(10.8, 'mm', 'alésage hexagonal du disque : rayon aux sommets (jeu de 0,3 sur le moyeu)'),
            'r_hx': d(1, 'mm', 'arrondi des sommets de l\'hexagone'),
            'n_ga': d(6, '-', 'secteurs de garniture, séparés par des rainures qui évacuent la poussière'),
            'a_ga': d(53, 'deg', 'ouverture d\'un secteur de garniture'),
            'r_ff': d(0.55, 'mm', 'rayon des fils du frein'),
            'x_ff': d(0.8, 'mm', 'fils du frein à ± 0,8 du plan médian'),
            'h_fb': d(1.4, 'mm', 'boucle des fils du frein derrière l\'électroaimant'),
            'pli_ff': d(1, 'mm', 'rayon de pliage des fils du frein'),
            'w_en': d(2.2, 'mm', 'demi-largeur de l\'entaille des fils'),
            'j_ff': d(0.4, 'mm', 'jeu autour des fils dans leurs passages'),
            'y_ent': d('y_ff - r_ff - j_ff', 'mm', 'fond de l\'entaille des fils'),
            'z_ea0': d('k_lip + 2 * t_gar + t_dq + t_arm + e_air', 'mm', 'face de la culasse de l\'électroaimant'),
            'z_ea1': d('z_ea0 + L_ea', 'mm', 'arrière de la culasse de l\'électroaimant'),
            't_dq': d(2.4, 'mm', 'épaisseur du disque porte-garnitures : celle qui redonne, avec les garnitures et le moyeu, l\'inertie '
                                 'ajoutée par le frein publiée par FANUC (9 × 10⁻⁶ kg·m², p. 98)'),
            't_gar': d(0.6, 'mm', 'épaisseur des garnitures'),
            'r_moy': d(10.5, 'mm', 'moyeu hexagonal du frein : rayon aux sommets'),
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
            'pas_res': d(1.6, 'mm', 'pas des ressorts'),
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
        'r_epc': d(24, 'mm', 'épaulement du carter où bute la culasse du stator (au-dessus du fond des encoches, au-delà des têtes de bobines)'),
        'r_sar': d(4.5, 'mm', 'épaulement de l\'arbre derrière le rotor : appuie la seule bague intérieure du 606 (gorge à 4,7)'),
        'z_sar': d('z_fer1 + h_tb', 'mm', 'l\'arbre passe de φd_ra à φ2 r_sar après les têtes de bobines arrière'),
        'J_calc': d('pi / 2 * rho_rot * (r_rot / 1000) ** 2 * (r_rot / 1000) ** 2 * L_fer + dJa * (L_arb - L_fer) + J_disq', 'kg·m²',
                    'inertie recalculée pièce par pièce : rotor, arbre hors rotor, disque du codeur'),
        'J_cyl': d('pi / 2 * rho_rot * (r_rot / 1000) ** 2 * (r_rot / 1000) ** 2 * (A_g - A_p)', 'kg·m²',
                   'inertie de 14,5 mm de rotor (allongement du β0.4iS au β0.5iS)'),
    })
    C.update(EXT[v['bride']](v))
    return C


def ent(k):
    """Indice entier écrit avec 0, 1 et 2 : le constructeur signale tout autre littéral, qui cacherait une cote."""
    return str(k) if k < 3 else f'(2 * {ent(k // 2)} + {k % 2})'


def quatre(x, y):
    """Les quatre places symétriques (± x, ± y)."""
    return ((x, y), (f'-{x}', y), (f'-{x}', f'-{y}'), (x, f'-{y}'))


def rect(x0, x1, y0, y1, conge=None):
    """Rectangle à coins arrondis."""
    o = [{'conge': conge}] if conge else []
    return {'polygone': [[x0, y0] + o, [x1, y0] + o, [x1, y1] + o, [x0, y1] + o]}


def pt(sx, sy, x, y, *o):
    """Point [± x, ± y] : signes sx, sy (1 ou −1) appliqués à deux expressions."""
    return [x if sx > 0 else f'-({x})', y if sy > 0 else f'-({y})', *o]


def bloc(contours, z0, z1, axe=None):
    """Prisme droit de z0 à z1. axe y : contour (x, z), cotes le long de +y."""
    if axe == 'y':
        return {'prisme': {'axe': 'y', 'contours': contours, 'couches': [{'z': f'-({z1})'}, {'z': f'-({z0})'}]}}
    return {'prisme': {**({'axe': axe} if axe else {}), 'contours': contours, 'couches': [{'z': z0}, {'z': z1}]}}


def debout(profil, zc):
    """Révolution [r, y] dressée le long de +y, à la cote zc (connecteurs, fiches, câbles)."""
    return {'transformer': {'forme': {'revolution': {'profil': profil}}, 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, zc]}}


def bague(pref, grp, d_, D_, B_, Z_, Dw_, z0, fiche_ext, fiche_int):
    """Roulement rigide à billes (bagues avec gorges, billes, cage), mêmes noms que l'organe de l'atelier (roulement_avant_…)."""
    dm, rg, zc = f'({d_} + {D_}) / 2 / 2', f'k_g * {Dw_}', f'({z0}) + {B_} / 2'
    ris, ros = f'{dm} - k_ep * {Dw_}', f'{dm} + k_ep * {Dw_}'
    phi = 'degrees(acos(k_ep / k_g))'
    ext = {'nom': f'{pref}_bague_ext', 'groupe': grp, 'matiere': 'acier_rectifie',
           'matiere_source': {'deduite': 'acier à roulement, pistes rectifiées (roulement rigide à billes du commerce)'},
           'role': f'roulement {{{D_}}} × {{{B_}}} : bague extérieure', 'animation': 'fixe', 'fiche': fiche_ext,
           'construction': [{'revolution': {'profil': [
               [ros, z0, {'chanfrein': 'ch_r'}], [f'{D_} / 2', z0, {'conge': 'ch_r', 'pas': 1}], [f'{D_} / 2', f'{z0} + {B_}', {'conge': 'ch_r', 'pas': 1}],
               [ros, f'{z0} + {B_}', {'chanfrein': 'ch_r'}], {'arc': {'centre': [dm, zc], 'rayon': rg, 'de': phi, 'a': f'-{phi}', 'pas': 4}}]}}]}
    int_ = {'nom': f'{pref}_bague_int', 'groupe': grp, 'matiere': 'acier_rectifie',
            'matiere_source': {'deduite': 'acier à roulement, pistes rectifiées'},
            'role': f'roulement : bague intérieure (alésage {{{d_}}})', 'animation': 'fixe', 'fiche': fiche_int,
            'construction': [{'revolution': {'profil': [
                [f'{d_} / 2', z0, {'conge': 'ch_r', 'pas': 1}], [ris, z0, {'chanfrein': 'ch_r'}],
                {'arc': {'centre': [dm, zc], 'rayon': rg, 'de': f'180 + {phi}', 'a': f'180 - {phi}', 'pas': 4}},
                [ris, f'{z0} + {B_}', {'chanfrein': 'ch_r'}], [f'{d_} / 2', f'{z0} + {B_}', {'conge': 'ch_r', 'pas': 1}]]}}]}
    billes = {'nom': f'{pref}_billes', 'groupe': grp, 'matiere': 'acier_rectifie',
              'matiere_source': {'deduite': 'billes en acier à roulement'},
              'role': f'roulement : {{{Z_}}} billes de φ{{{Dw_}}}', 'animation': 'fixe', 'fiche': 'roulement_billes',
              'construction': [{'motif': {'forme': {'sphere': {'r': f'{Dw_} / 2', 'segments': 10}}, 'nombre': Z_, 'rayon': dm, 'z': zc}}]}
    cage = {'nom': f'{pref}_cage', 'groupe': grp, 'matiere': 'polyamide',
            'matiere_source': {'deduite': 'cage à encliqueter en polyamide renforcé, une des deux cages de série des roulements rigides de cette taille'},
            'role': 'roulement : cage à encliqueter (tient l\'écart entre les billes)', 'animation': 'fixe', 'fiche': 'roulement_billes',
            'construction': [
                {'revolution': {'profil': [[f'{dm} - e_cg * {Dw_} / 2', f'{zc} - k_cb * {Dw_}'], [f'{dm} + e_cg * {Dw_} / 2', f'{zc} - k_cb * {Dw_}'],
                                           [f'{dm} + e_cg * {Dw_} / 2', f'{zc} + k_ch * {Dw_}'], [f'{dm} - e_cg * {Dw_} / 2', f'{zc} + k_ch * {Dw_}']]}},
                {'percer': [{'motif': {'forme': {'sphere': {'r': f'{Dw_} / 2 + j_cg', 'segments': 10}}, 'nombre': Z_, 'rayon': dm, 'z': zc}}]}]}
    return [ext, int_, billes, cage]


def bride60():
    """Bride □60 : carré c_b, coins abattus sur le cercle r_coin."""
    a = 'degrees(acos(c_b / 2 / r_coin))'
    return {'repete': {'motif': [{'arc': {'centre': [0, 0], 'rayon': 'r_coin', 'de': a, 'a': f'90 - {a}'}}], 'nombre': 'n_t'}}


def corps60():
    """Corps □60 derrière la bride : une encoche d'équerre à chaque coin (la place des têtes des vis de fixation)."""
    return {'repete': {'motif': [['c_b / 2', 'y_en', {'conge': 'r_ca', 'pas': 2}], ['y_en', 'y_en', {'conge': 'R_cc', 'pas': 4}],
                                 ['y_en', 'c_b / 2', {'conge': 'r_ca', 'pas': 2}]], 'nombre': 'n_t'}}


def passage(zc, h, y0):
    """Fenêtre de passage des fils dans la paroi, sous une embase (face +y)."""
    return {'boite': {'x': ['-w_fen / 2', 'w_fen / 2'], 'y': [y0, 'c_b / 2 + eps_o'], 'z': [f'{zc} - {h} / 2', f'{zc} + {h} / 2']}}


def embase(nom, zc, R, W, role):
    """Embase à quatre contacts (puissance, frein) sur la face +y : semelle, corps aux deux oreilles percées, bloc des alvéoles."""
    y = lambda k: f'c_b / 2 + {k}'
    alv = [rect(f'{sx}p_ct / 2 - c_ct / 2', f'{sx}p_ct / 2 + c_ct / 2', f'{zc} {sz} p_ct / 2 - c_ct / 2', f'{zc} {sz} p_ct / 2 + c_ct / 2')
           for sx in ('', '-') for sz in '+-']
    oreille = lambda a, b, dehors: {'polygone': [
        [a, f'{zc} - W_pw / 2', *([{'conge': 'r_pw', 'pas': 3}] if dehors < 0 else [])], [b, f'{zc} - W_pw / 2', *([{'conge': 'r_pw', 'pas': 3}] if dehors > 0 else [])],
        [b, f'{zc} + W_pw / 2', *([{'conge': 'r_pw', 'pas': 3}] if dehors > 0 else [])], [a, f'{zc} + W_pw / 2', *([{'conge': 'r_pw', 'pas': 3}] if dehors < 0 else [])]]}
    trous = lambda x: [{'cercle': {'r': 'd_gl / 2', 'centre': [x, f'{zc} {s} e_gl / 2'], 'n': 12}} for s in '+-']
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'boîtier de connecteur en thermoplastique noir (F2, p. 2 : connecteurs noirs ; Molex 55619-0401, F8 p. 77)'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': 'connecteur', 'carter': True,
            'construction': [{'fusion': [
                bloc([rect('-L_em / 2', 'L_em / 2', f'{zc} - {W} / 2', f'{zc} + {W} / 2', 'r_em')], 'c_b / 2', y('e_em'), 'y'),
                bloc([rect('-L_cx / 2', 'L_cx / 2', f'{zc} - W_pw / 2', f'{zc} + W_pw / 2', 'r_pw')] + alv, y('e_em'), y('h_pl - e_fi'), 'y'),
                bloc([oreille('-L_cx / 2', '-L_cx / 2 + l_lob', -1)] + trous('-(L_cx - l_lob) / 2'), y('h_pl'), R, 'y'),
                bloc([oreille('L_cx / 2 - l_lob', 'L_cx / 2', 1)] + trous('(L_cx - l_lob) / 2'), y('h_pl'), R, 'y'),
                bloc([rect('-c_mi / 2', 'c_mi / 2', f'{zc} - c_mi / 2', f'{zc} + c_mi / 2')] + alv, y('h_pl'), y('h_mi'), 'y')]}]}


def broches(nom, zc, role):
    """Les quatre contacts d'une embase, au fond de leurs alvéoles."""
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'laiton', 'matiere_source': {'deduite': 'contacts en alliage de cuivre'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': 'connecteur', 'detail': True,
            'construction': [{'fusion': [{'boite': {'x': [f'{sx}p_ct / 2 - a_br / 2', f'{sx}p_ct / 2 + a_br / 2'], 'y': ['c_b / 2 + e_em', 'c_b / 2 + h_mi - e_sh'],
                                                    'z': [f'{zc} {sz} p_ct / 2 - e_br / 2', f'{zc} {sz} p_ct / 2 + e_br / 2']}}
                                         for sx in ('', '-') for sz in '+-']}]}


def fiche_droite(nom, zc, R0, R1, role):
    """Fiche droite à quatre contacts engagée (F8, p. 192) : corps rectangulaire, col carré, serre-câble, de R0 à R1 le long de +y."""
    dy = f'({R0} - R_pw)'
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'fiche de câble du commerce (F8, p. 192) : corps en thermoplastique noir'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'servo_fiche',
            'construction': [{'fusion': [
                bloc([rect('-L_cx / 2', 'L_cx / 2', f'{zc} - W_pw / 2', f'{zc} + W_pw / 2', 'r_pw')], R0, f'y_f1 + {dy}', 'y'),
                bloc([rect('-c_f2 / 2', 'c_f2 / 2', f'{zc} - c_f2 / 2', f'{zc} + c_f2 / 2', 'r_pw')], f'y_f1 + {dy}', f'y_f2 + {dy}', 'y'),
                debout([[0, f'y_f2 + {dy}'], ['r_f3 - 2 * e_jc', f'y_f2 + {dy}'], ['r_f3 - 2 * e_jc', f'y_f2 + {dy} + e_jc'], ['r_f3', f'y_f2 + {dy} + e_jc', {'chanfrein': 'e_sh'}],
                        ['r_f3', R1, {'conge': 'e_jc'}], [0, R1]], zc)]}]}


def fiche_codeur():
    """Fiche ronde du codeur engagée (F8, p. 192) : écrou moleté, bague, corps, serre-câble."""
    mol = {'repete': {'motif': [['r_vm', 0], ['(r_vm - ch_r) * cos(radians(180 / n_ml))', '(r_vm - ch_r) * sin(radians(180 / n_ml))']], 'nombre': 'n_ml'}}
    return {'nom': 'fiche_codeur', 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'fiche de câble du commerce (F8, p. 192) : corps en thermoplastique noir'},
            'role': 'fiche de câble du codeur engagée (écrou moleté ; F8, p. 192)', 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'servo_fiche',
            'construction': [{'fusion': [
                {'transformer': {'forme': bloc([mol], 'R_cod', 'y_ml'), 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}},
                debout([[0, 'y_ml'], ['D_cod / 2', 'y_ml'], ['D_cod / 2', 'y_ml + e_sh'], ['D_fcod / 2', 'y_ml + e_sh', {'chanfrein': 'e_sh'}], ['D_fcod / 2', 'y_bg', {'chanfrein': 'e_sh'}],
                        ['r_fcb', 'y_bg'], ['r_fcb', 'y_gg'], ['r_fcb - e_jc', 'y_gg'], ['r_fcb - e_jc', 'y_ec'], ['r_fce', 'y_ec', {'chanfrein': 'e_sh'}],
                        ['r_fce', 'y_ef', {'chanfrein': 'e_jc'}], ['r_scl', 'y_ef'], ['r_scl', 'R_fcod', {'chanfrein': 'e_sh'}], [0, 'R_fcod']], 'B')]}]}


def cruciforme(r, k, x, y, z0, angle=0):
    """Tête bombée à empreinte cruciforme (ISO 7045) : rayon r, hauteur k, posée sur z0 en (x, y) ; l'empreinte prend la moitié de la tête."""
    b, a = f'{r} / 2 + e_jx', 'e_jx / 2'
    tete = {'revolution': {'profil': [[0, z0], [r, z0], [r, f'{z0} + {k} / 2'], [f'{r} / 2 + {r} / 2 / 2', f'{z0} + {k}'], [0, f'{z0} + {k}']], 'segments': 10}}
    croix = {'repete': {'motif': [[b, f'-({a})'], [b, a], [a, a]], 'nombre': ent(4)}}
    dessus = bloc([croix], f'{z0} + {k} / 2', f'{z0} + {k} + eps_o')
    return [{'transformer': {'forme': f, 'translation': [x, y, 0]}} for f in (tete, dessus)]


def etiquette(plan, z_face, v):
    """Plaque signalétique : feuille jaune collée, textes et code 2D en noir. plan : rotation puis translation du plan du texte
    (x à droite, y en haut, z sortant) à sa place sur le moteur."""
    place = lambda f: {'transformer': {'forme': f, **plan}}
    ligne = lambda t, h, y, larg=None: {'texte': {'t': t, 'h': h, 'z': ['e_et', 'e_et + e_tx'], 'place': ['x_tx', y], **({'largeur': larg} if larg else {})}}
    code = ['110101011', '100110101', '101101011', '100011100', '110110011', '101001110', '111010101', '100110011', '111111111']
    mod = []
    for j, l in enumerate(code):
        i = 0
        while i < len(l):
            n = len(l[i:]) - len(l[i:].lstrip('1'))
            if n:
                mod.append({'boite': {'x': [f'x_qr + {ent(i)} * m_qr + e_fi', f'x_qr + {ent(i + n)} * m_qr - e_fi'],
                                      'y': [f'y_qr + {ent(len(code) - 1 - j)} * m_qr + e_fi', f'y_qr + {ent(len(code) - j)} * m_qr - e_fi'], 'z': ['e_et', 'e_et + e_tx']}})
            i += n or 1
    commun = {'groupe': 'servo', 'animation': 'fixe', 'eclate': [0, 1.4], 'fiche': 'servo_plaque', 'carter': True}
    return [
        {'nom': 'plaque', 'matiere': 'etiquette', **commun,
         'matiere_source': {'source': F2, 'ou': 'p. 2 et 5 : plaque jaune, près de la bride, du côté des connecteurs'},
         'role': 'plaque signalétique (place et couleur : brochure FANUC ; format déduit)',
         'construction': [place(bloc([rect('-L_et / 2', 'L_et / 2', '-l_et / 2', 'l_et / 2', 'e_jx')], 0, 'e_et'))]},
        {'nom': 'plaque_texte', 'matiere': 'encre', **commun, 'detail': True,
         'matiere_source': {'deduite': 'impression noire ; mentions de l\'exemple de plaque du manuel (F8, p. 88), disposition déduite'},
         'role': 'plaque signalétique : AC SERVO MOTOR, MODEL {t_mod}, TYPE {t_ref}'.replace('{t_mod}', nom_modele(v)).replace('{t_ref}', v['spec'][:9]),
         'construction': [place({'fusion': [ligne('FANUC', 'h_t1', 'y_t1'), ligne('AC SERVO MOTOR', 'h_t2', 'y_t2'), ligne('MODEL ' + nom_modele(v), 'h_t2', 'y_t3'),
                                            ligne('TYPE ' + v['spec'][:9], 'h_t2', 'y_t4')] + mod})]},
    ]


def nom_modele(v):
    """β0.5/5000iS → βiS 0.5/5000 (écriture de l'édition 08 du manuel)."""
    return 'βiS ' + v['modele'][1:-2]


def exterieur_60(v):
    """Bride, carters, capot du codeur, connecteurs de la bride □60."""
    fr = v['frein']
    P = []
    peint = 'carter en aluminium peint en noir (F2, p. 2 et 5) ; encoches des coins : F8, p. 192 et 193'
    # ----- bride, centrage, joint -----
    P.append({'nom': 'bride', 'groupe': 'servo', 'matiere': 'alu',
              'matiere_source': {'source': F2, 'ou': 'p. 2 et 5, photographies : bride en métal nu, corps noir'},
              'role': 'bride carrée □{c_b} : {n_t} trous φ{d_t} sur φ{P_t}, coins abattus sur φ{D_coin} ; porte le roulement avant 6902',
              'animation': 'fixe', 'eclate': [-1.6], 'fiche': 'servo_bride', 'carter': True,
              'construction': [
                  bloc([bride60()], 0, 'e_b'),
                  {'unir': [{'revolution': {'profil': [['D_ra / 2', 'e_b / 2'], ['D_ra / 2 + e_moy', 'e_b / 2'], ['D_ra / 2 + e_moy', 'z_bav'],
                                                       ['D_ra / 2', 'z_bav']]}}]},
                  {'percer': [{'revolution': {'profil': [[0, '-eps_o'], ['r_sh', '-eps_o'], ['r_sh', 'e_sh'], ['D_ra / 2', 'e_sh'],
                                                         ['D_ra / 2', 'z_bav + eps_o'], [0, 'z_bav + eps_o']]}},
                              {'motif': {'forme': {'trou': {'d': 'd_t', 'z': [0, 'e_b']}}, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': 'a_t',
                                         'tourner': False}}]
                             + [bloc([{'polygone': [pt(sx, 1, 'c_b / 2 + eps_o', f'{sy}y_vb - r_pv'), pt(sx, 1, 'c_b / 2 + eps_o', f'{sy}y_vb + r_pv'),
                                                    pt(sx, 1, 'x_vb', f'{sy}y_vb + r_pv'),
                                                    {'arc': {'centre': pt(sx, 1, 'x_vb', f'{sy}y_vb'), 'rayon': 'r_pv', 'de': 90, 'a': '360 - 90' if sx > 0 else -90, 'pas': 6}},
                                                    pt(sx, 1, 'x_vb', f'{sy}y_vb - r_pv')]}], '-eps_o', 'p_vb') for sx in (1, -1) for sy in ('', '-')]
                             + [{'trou': {'d': 'd_pvt', 'z': ['p_vb', 'e_b'], 'centre': [x, y]}} for x, y in quatre('x_vb', 'y_vb')]}]})
    P.append({'nom': 'centrage', 'groupe': 'servo', 'matiere': 'alu',
              'matiere_source': {'deduite': 'centrage usiné, aluminium nu'},
              'role': 'centrage φ{D_c} × {L_c} : aligne l\'arbre sur le réducteur', 'animation': 'fixe', 'eclate': [-1.9], 'fiche': 'servo_bride',
              'carter': True,
              'construction': [{'revolution': {'profil': [['D_ep / 2', '-L_c + p_cr'], ['D_cr / 2', '-L_c + p_cr'], ['D_cr / 2', '-L_c'],
                                                          ['D_c / 2', '-L_c', {'chanfrein': 'ch_a'}], ['D_c / 2', 0], ['D_ep / 2', 0]]}}]})
    P.append(joint_levre('-(L_c + e_ep)', '0', 'joint à lèvre en élastomère (IP65, II-2.1 p. 110) ; sa face dépasse de 0,5 (fig. 3(d))'))
    P.append({'nom': 'vis_bride', 'groupe': 'servo', 'matiere': 'acier_brunit',
              'matiere_source': {'deduite': 'vis à six pans creux ISO 4762, acier à l\'oxyde noir'},
              'role': 'vis M{M_v} × {L_vb} de la bride (4, têtes dans les encoches des flancs)', 'animation': 'fixe', 'eclate': [-2.0], 'fiche': 'servo_vis_bride',
              'construction': [{'vis_iso4762': {'d': 'M_v', 'L': 'L_vb', 'z_appui': 'p_vb', 'sens': 1, 'centres': [list(c) for c in quatre('x_vb', 'y_vb')]}}]})
    # ----- carter(s) -----
    tar = lambda z0, z1, x, y: [{'taraudage': {'M': 'M_v', 'z': [z0, z1], 'centre': [a, b]}} for a, b in quatre(x, y)]
    P.append({'nom': 'carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': {'deduite': peint},
              'role': 'carter du stator □{c_b} : le stator y est emmanché, la chaleur part par les parois',
              'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'servo_carter', 'carter': True,
              'construction': [bloc([corps60()], 'z_st0', 'z_st1'),
                               {'percer': [{'revolution': {'profil': [[0, 'z_st0 - eps_o'], ['r_epc', 'z_st0 - eps_o'], ['r_epc', 'z_fer0'],
                                                                      ['R_al', 'z_fer0'], ['R_al', 'z_st1 + eps_o'], [0, 'z_st1 + eps_o']]}},
                                           passage('z_fil', 'h_ff', 'r_epc')] + tar('z_vc - L_vc - e_sh', 'z_st1', 'x_vc', 'y_vc')
                                + ([] if fr else tar('e_b', 'p_vb + L_vb + e_sh', 'x_vb', 'y_vb'))}]})
    if fr:
        P.append({'nom': 'frein_carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': {'deduite': peint},
                  'role': 'carter du frein (tranche de {L_frein} derrière la bride, fig. 3(e)) : sa lèvre est la contre-face des garnitures',
                  'animation': 'fixe', 'eclate': [-0.5, 1.0], 'fiche': 'servo_carter', 'carter': True,
                  'construction': [bloc([corps60()], 'z_fr0', 'z_fr1'),
                                   {'percer': [{'revolution': {'profil': [[0, 'z_fr0 - eps_o'], ['r_lip', 'z_fr0 - eps_o'], ['r_lip', 'k_lip'], ['R_al', 'k_lip'],
                                                                          ['R_al', 'z_fr1 + eps_o'], [0, 'z_fr1 + eps_o']]}},
                                               passage('z_ff', 'h_fen', 'r_epc')] + tar('e_b', 'p_vb + L_vb + e_sh', 'x_vb', 'y_vb')}]})
    P.append({'nom': 'flasque_arriere', 'groupe': 'servo', 'matiere': 'alu',
              'matiere_source': {'deduite': 'flasque en aluminium coulé'},
              'role': 'flasque arrière : ferme le carter et porte le roulement arrière 606', 'animation': 'fixe', 'eclate': [1.9], 'fiche': 'servo_flasque',
              'carter': True,
              'construction': [{'revolution': {'profil': [['r_shr', 'z_fl - e_fl'], ['R_al', 'z_fl - e_fl'], ['R_al', 'z_fl'],
                                                          ['D_rr / 2 + e_moy', 'z_fl'], ['D_rr / 2 + e_moy', 'z_fl + h_bfl'], ['D_rr / 2', 'z_fl + h_bfl'],
                                                          ['D_rr / 2', 'z_rr0'], ['r_shr', 'z_rr0']]}}]})
    P.append({'nom': 'joint_capot', 'groupe': 'servo', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': 'joint plat en élastomère (étanchéité IP65)'},
              'role': 'joint plat du capot du codeur (F8, p. 193 : les deux traits du capot)', 'animation': 'fixe', 'eclate': [3.0], 'fiche': 'servo_joint_capot', 'carter': True,
              'construction': [bloc([corps60(), {'cercle': {'r': 'R_al'}}] + [{'cercle': {'r': 'd_pvt / 2', 'centre': list(c), 'n': 10}} for c in quatre('x_vc', 'y_vc')],
                                    'z_st1', 'z_cp0')]})
    cartouche = rect('-L_pl / 2', 'L_pl / 2', 'y_pl - l_pl / 2', 'y_pl + l_pl / 2', 'r_pl')
    cavite = {'repete': {'motif': [['y_ci', '-l_ci'], ['y_ci', 'l_ci'], {'arc': {'centre': [0, 0], 'rayon': 'R_ci', 'de': 'a_ci', 'a': '90 - a_ci'}}], 'nombre': ent(4)}}
    arete = {'polygone': [['c_b / 2 + eps_o', 'A - r_ar'], ['c_b / 2 + eps_o', 'A + eps_o'], ['c_b / 2 - r_ar', 'A + eps_o'],
                          {'arc': {'centre': ['c_b / 2 - r_ar', 'A - r_ar'], 'rayon': 'r_ar', 'de': 90, 'a': 0, 'pas': 4}}]}
    canal = lambda sx, sy: bloc([{'polygone': [pt(sx, sy, 'x_can', 'y_can', {'conge': 'r_can', 'pas': 4}), pt(sx, sy, 'c_b / 2 + eps_o', 'y_can'),
                                               pt(sx, sy, 'c_b / 2 + eps_o', 'y_en + R_cc'), pt(sx, sy, 'x_can', 'y_en + R_cc')]}], 'z_vc', 'A + eps_o')
    P.append({'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'source': F1, 'ou': 'I-2.1.3, p. 11 : « Pulsecoder cover », plastique (PBT+PC)-GF(30)FR(17) ; noir : F2, p. 5'},
              'role': 'capot du codeur (plastique PBT+PC chargé de verre), tenu par 4 vis M3 au fond de ses canaux', 'animation': 'fixe', 'eclate': [3.2],
              'fiche': 'servo_capot', 'carter': True,
              'construction': [bloc([corps60()], 'z_cp0', 'A'),
                               {'percer': [bloc([cavite], 'z_cp0 - eps_o', 'A - e_cap')] + [canal(sx, sy) for sx in (1, -1) for sy in (1, -1)]
                                + [{'trou': {'d': 'd_pvt', 'z': ['z_cp0', 'z_vc'], 'centre': [x, y]}} for x, y in quatre('x_vc', 'y_vc')]
                                + [{'boite': {'x': ['-c_b / 2', 'c_b / 2'], 'y': ['c_b / 2 - e_pt / 2', 'c_b / 2 + eps_o'], 'z': ['A - l_pt', 'A + eps_o']}},
                                   {'transformer': {'forme': {'cylindre': {'r': 'd_fco / 2', 'z': ['y_ci - eps_o', 'c_b / 2']}}, 'rotation': [{'axe': 'x', 'angle': -90}],
                                                    'translation': [0, 0, 'B']}},
                                   bloc([cartouche], 'A - e_pl', 'A + eps_o')]
                                + [{'transformer': {'forme': bloc([arete], '-c_b / 2', 'c_b / 2', 'y'), 'rotation': [{'axe': 'z', 'angle': a}]}} for a in (0, 180, -90)]}]})
    P.append({'nom': 'capot_logo', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'source': F1, 'ou': 'I-2.1.3, p. 11 : moulé avec le capot ; dessin des lettres simplifié'},
              'role': 'cartouche FANUC moulé au dos du capot (vue arrière des plans)', 'animation': 'fixe', 'eclate': [3.2], 'fiche': 'servo_capot', 'carter': True,
              'detail': True,
              'construction': [{'texte': {'t': 'FANUC', 'h': 'h_lg', 'z': ['A - e_pl', 'A'], 'centre': [0, 'y_pl'], 'largeur': 'L_lg'}}]})
    P += etiquette({'rotation': [{'axe': 'x', 'angle': 90}, {'axe': 'z', 'angle': 180}], 'translation': [0, 'c_b / 2', 'z_et']}, 'c_b / 2', v)
    P.append({'nom': 'vis_capot', 'groupe': 'servo', 'matiere': 'acier_brunit',
              'matiere_source': {'deduite': 'vis à six pans creux ISO 4762, acier à l\'oxyde noir'},
              'role': 'vis M{M_v} × {L_vc} du capot du codeur (4)', 'animation': 'fixe', 'eclate': [4.4], 'fiche': 'servo_vis_capot',
              'construction': [{'vis_iso4762': {'d': 'M_v', 'L': 'L_vc', 'z_appui': 'z_vc', 'sens': -1, 'centres': [list(c) for c in quatre('x_vc', 'y_vc')]}}]})
    # ----- connecteurs et fiches -----
    P.append(embase('connecteur', 'C', 'R_pw', 'W_em', 'embase du connecteur de puissance (U, V, W, terre ; fig. 3(d))'))
    P.append(broches('broches_puissance', 'C', 'contacts de puissance : U, V, W et terre'))
    P.append({'nom': 'connecteur_codeur', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'deduite': 'embase JN2AS10UL1-R (JAE) ou HR34B-12WR-10PD (Hirose), F8 p. 84 ; noire (F2, p. 5)'},
              'role': 'embase du connecteur du codeur φ{D_cod} sur sa platine (liaison série vers le variateur)', 'animation': 'fixe', 'eclate': [3.2, 1.7],
              'fiche': 'connecteur', 'carter': True,
              'construction': [{'fusion': [
                  bloc([rect('-L_pt / 2', 'L_pt / 2', 'A - l_pt', 'A', 'e_jc')], 'c_b / 2 - e_pt / 2', 'c_b / 2 + e_pt / 2', 'y'),
                  debout([[0, 'c_b / 2 + e_pt / 2'], ['D_cod / 2', 'c_b / 2 + e_pt / 2'], ['D_cod / 2', 'R_cod', {'chanfrein': 'ch_r'}], ['D_cod / 2 - e_cc', 'R_cod'],
                          ['D_cod / 2 - e_cc', 'R_cod - p_cc'], [0, 'R_cod - p_cc']], 'B')]}]})
    P.append({'nom': 'broches_codeur', 'groupe': 'servo', 'matiere': 'laiton', 'matiere_source': {'deduite': 'contacts en alliage de cuivre'},
              'role': 'les 10 contacts du codeur (3 + 4 + 3, F8 p. 84)', 'animation': 'fixe', 'eclate': [3.2, 1.7], 'fiche': 'connecteur', 'detail': True,
              'construction': [{'transformer': {'forme': {'fusion': [
                  {'cylindre': {'r': 'd_px / 2', 'z': ['R_cod - p_cc', 'R_cod - ch_a'], 'centre': [x, y], 'segments': 6}}
                  for y, L in (('p_py', ('-p_px', '0', 'p_px')), ('0', ('-p_px - p_px / 2', '-p_px / 2', 'p_px / 2', 'p_px + p_px / 2')), ('-p_py', ('-p_px', '0', 'p_px')))
                  for x in L]}, 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}}]})
    tete = [cruciforme('d_vx / 2', 'k_vx', x, y, 'c_b / 2 + e_pt / 2') for x, y in quatre('x_vp', 'z_vp')]
    couche = lambda k: {'transformer': {'forme': {'fusion': [t[k] for t in tete]}, 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}}
    P.append({'nom': 'vis_platine', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'vis cruciformes à tête bombée, acier zingué'},
              'role': 'vis de la platine du connecteur du codeur (4)', 'animation': 'fixe', 'eclate': [3.2, 2.0], 'fiche': 'servo_vis_capot',
              'construction': [couche(0), {'percer': [couche(1)]}]})
    if fr:
        P.append(embase('connecteur_frein', 'z_cfr', 'R_cfr', 'W_emf', 'embase du connecteur du frein (24 V c.c. ; fig. 3(e) ; Molex 55619-0401)'))
        P.append(broches('broches_frein', 'z_cfr', 'contacts du frein : 1 et 2 (bobine), 4 (terre) ; F8, p. 77'))
    P.append(fiche_droite('fiche_puissance', 'C', 'R_pw', 'R_fpw', 'fiche de câble de puissance engagée (droite, fig. 3(i))'))
    P.append(fiche_codeur())
    if fr:
        P.append(fiche_droite('fiche_frein', 'z_cfr', 'R_cfr', 'R_ffr', 'fiche de câble du frein engagée (fig. 3(i))'))
    return P


def joint_levre(z0, z1, deduite):
    """Joint à lèvre (z0 : face, z1 : dos) : armature en U, lèvre d'étanchéité vers le moteur, lèvre anti-poussière vers l'extérieur."""
    a, b = 'd_a / 2', 'D_ep / 2'
    return {'nom': 'joint_arbre', 'groupe': 'servo', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': deduite},
            'role': 'joint à lèvre φ{D_ep} sur l\'arbre φ{d_a} : étanchéité IP65', 'animation': 'fixe', 'eclate': [-2.3], 'fiche': 'joint_levre',
            'construction': [{'revolution': {'profil': [
                [f'{a} + e_jl / 2', z0], [b, z0, {'chanfrein': 'ch_r'}], [b, z1], [f'{b} - e_jl', z1], [f'{b} - e_jl', f'{z0} + e_jl'], [f'{a} + e_jl + ch_r', f'{z0} + e_jl'],
                [f'{a} + e_jl', f'{z1} - e_jl / 2'], [f'{a} + e_jl / 2', f'{z1} - e_jl / 2'], [a, f'{z1} - e_jl - e_jl / 2'], [f'{a} + e_jl / 2', f'{z0} + e_jl'],
                [a, f'{z0} + e_jl / 2']]}}]}


def interieur(v):
    """Paliers, moteur, frein et codeur : communs aux deux brides (positions par les cotes)."""
    fr = v['frein']
    P = []
    arc = lambda r, de, a, **k: {'arc': {'centre': [0, 0], 'rayon': r, 'de': de, 'a': a, **k}}
    secteur = lambda ra, rb, de, a, **k: {'polygone': [arc(ra, de, a, **k), [f'({rb}) * cos(radians({a}))', f'({rb}) * sin(radians({a}))'], arc(rb, a, de, **k)]}
    # ----- roulements -----
    P += bague('roulement_avant', 'servo', 'd_ra', 'D_ra', 'B_ra', 'Z_ra', 'Dw_ra', 'e_sh', 'roulement_billes', 'roulement_billes')
    P += bague('roulement_arriere', 'servo', 'd_rr', 'D_rr', 'B_rr', 'Z_rr', 'Dw_rr', 'z_rr0', 'roulement_billes', 'roulement_billes')
    for p in P[-8:]:
        p['eclate'] = [-1.2] if p['nom'].startswith('roulement_avant') else [2.2]
    # ----- stator : l'axe d'une encoche est sur x, une dent à ± tau_e -----
    flanc = lambda t, sg: [f'({t}) * cos(radians(tau_e)) + w_d / 2 * sin(radians(tau_e))',
                           f'{sg}(({t}) * sin(radians(tau_e)) - w_d / 2 * cos(radians(tau_e)))']
    th_o = 'degrees(asin(b_o / 2 / r_si))'
    encoche = [arc('r_si', f'-2 * tau_e + {th_o}', f'-({th_o})', pas=3), ['r_bec', '-b_o / 2'], flanc('r_bec + h_chf', '-'), flanc('t_f', '-'), arc('r_fond', '-th_f', 'th_f', pas=3),
               flanc('t_f', ''), flanc('r_bec + h_chf', ''), ['r_bec', 'b_o / 2']]
    P.append({'nom': 'stator', 'groupe': 'servo', 'matiere': 'toles',
              'matiere_source': {'deduite': 'paquet de tôles magnétiques au silicium (structure d\'un moteur synchrone à aimants, docs/PHYSIQUE.md § 3.1)'},
              'role': 'stator : paquet de tôles de {L_fer} (12 dents, encoches semi-fermées), emmanché dans le carter',
              'animation': 'fixe', 'eclate': [0, 0.6], 'fiche': 'stator',
              'construction': [bloc([{'cercle': {'r': 'R_al'}}, {'repete': {'motif': encoche, 'nombre': 'Z_enc'}}], 'z_fer0', 'z_fer1')]})
    # une bobine par dent : anneau autour de la dent, en deux gradins (l'encoche s'élargit vers la culasse)
    spire = lambda e: [rect(f'-(w_d / 2 + {e})', f'w_d / 2 + {e}', 'z_fer0 - h_tb', 'z_fer1 + h_tb', 'r_tb'),
                       rect('-(w_d / 2 + j_b)', 'w_d / 2 + j_b', 'z_fer0 - e_iso', 'z_fer1 + e_iso', 'r_ti')]
    P.append({'nom': 'bobinage', 'groupe': 'servo', 'matiere': 'cuivre_emaille',
              'matiere_source': {'deduite': 'fil de cuivre émaillé (isolation classe F, II-2.1 p. 110)'},
              'role': 'bobinage triphasé concentré : une bobine autour de chaque dent (têtes courtes), deux côtés de bobine par encoche',
              'animation': 'fixe', 'eclate': [0, 0.45], 'fiche': 'bobinage',
              'construction': [{'motif': {'forme': {'fusion': [bloc(spire('e_bob'), 'x_b0', 'x_bm - e_fi', 'x'), bloc(spire('e_bo2'), 'x_bm', 'x_b1', 'x')]},
                                          'nombre': 'Z_enc', 'depart': 'tau_e'}}]})
    P.append({'nom': 'isolants', 'groupe': 'servo', 'matiere': 'plastique',
              'matiere_source': {'deduite': 'embouts isolants moulés, un par bout de dent : ils écartent le fil des tôles et retiennent la bobine'},
              'role': 'embouts isolants des dents : guident et retiennent les têtes de bobines', 'animation': 'fixe', 'eclate': [0.25, 0.45], 'fiche': 'servo_isolant',
              'construction': [{'motif': {'forme': {'fusion': [
                  {'boite': {'x': ['x_b0', 'x_b1'], 'y': ['-w_d / 2', 'w_d / 2'], 'z': ['z_fer1', 'z_fer1 + e_iso']}},
                  {'boite': {'x': ['x_b0 - e_lev', 'x_b0'], 'y': ['-l_ji', 'l_ji'], 'z': ['z_fer1', 'z_cx0']}},
                  {'boite': {'x': ['x_b1', 'x_b1 + e_lev'], 'y': ['-l_je', 'l_je'], 'z': ['z_fer1', 'z_cx0']}}]}, 'nombre': 'Z_enc', 'depart': 'tau_e'}}],
              'exemplaires': [{'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [0, 0, 'z_fer0 + z_fer1']}]})
    P.append({'nom': 'connexion_carte', 'groupe': 'servo', 'matiere': 'pcb', 'matiere_source': {'deduite': 'circuit imprimé en anneau : raccordement usuel des bobinages concentrés'},
              'role': 'carte de connexion : relie les 12 bobines en trois phases et porte le départ des fils', 'animation': 'fixe', 'eclate': [0.8], 'fiche': 'servo_connexion',
              'construction': [bloc([{'cercle': {'r': 'r_cx1'}}, {'cercle': {'r': 'r_cx0'}}], 'z_cx0', 'z_cx1')]})
    P.append({'nom': 'connexion_soudures', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'points de soudure à l\'étain'},
              'role': 'carte de connexion : soudures des départs de bobines (deux par bobine)', 'animation': 'fixe', 'eclate': [0.8], 'fiche': 'servo_connexion', 'detail': True,
              'construction': [{'motif': {'forme': {'cylindre': {'r': 'r_sd', 'z': ['z_cx1', 'z_cx1 + h_sd'], 'segments': 5}}, 'nombre': '2 * Z_enc',
                                          'rayon': '(r_cx0 + r_cx1) / 2 - r_sd', 'depart': 'tau_e / 2'}}]})
    fil = lambda x: {'tube': {'chemin': [[x, 'y_f0', 'z_cx1'], [x, 'y_f0', 'z_fil'], [x, 'c_b / 2', 'z_fil']], 'r': 'r_fil', 'pli': 'pli_f', 'segments_section': 5, 'pas': 3}}
    P.append({'nom': 'fil_phase', 'groupe': 'servo', 'matiere': 'gaine_rouge', 'matiere_source': {'deduite': 'fil isolé ; couleurs des trois phases non publiées par FANUC'},
              'role': 'fils des phases U, V, W : de la carte de connexion au connecteur, par la fenêtre du carter', 'animation': 'fixe', 'eclate': [0.8, 0.6], 'fiche': 'servo_fils',
              'construction': [fil('-p_fil')],
              'exemplaires': [{'translation': ['p_fil', 0, 0], 'matiere': 'plastique'}, {'translation': ['2 * p_fil', 0, 0], 'matiere': 'caoutchouc'}]})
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
              'construction': [{'revolution': {'profil': [['d_ra / 2', 'z_fer0'], ['r_cul', 'z_fer0'], ['r_cul', 'z_fer1'], ['d_ra / 2', 'z_fer1']], 'segments': 72}}]})
    rot = lambda a: {'rotation': [{'axe': 'z', 'angle': a}]}
    P.append({'nom': 'aimant', 'groupe': 'servo_rotor', 'matiere': 'aimant_n',
              'matiere_source': {'deduite': '« most advanced high-performance magnet » (I-1.1, p. 4) : aimants NdFeB en tuiles ; pôles N et S alternés'},
              'role': 'aimant permanent NdFeB en tuile (pôles N et S alternés, 8 pôles)', 'animation': 'fixe', 'eclate': [-0.7, 0.38], 'fiche': 'aimant',
              'construction': [bloc([secteur('r_rot', 'r_cul', '-a_aim / 2', 'a_aim / 2', pas=8)], 'z_fer0', 'z_fer1')],
              'exemplaires': [dict(rot('a_pole'), matiere='aimant_s'), rot(90), dict(rot('90 + a_pole'), matiere='aimant_s'), rot(180),
                              dict(rot('180 + a_pole'), matiere='aimant_s'), rot(-90), dict(rot('-a_pole'), matiere='aimant_s')]})
    # ----- frein -----
    if fr:
        zd0 = 'k_lip'
        zar = f'{zd0} + 2 * t_gar + t_dq'
        six_pans = lambda r: {'repete': {'motif': [[r, 0, {'conge': 'r_hx', 'pas': 2}]], 'nombre': ent(6)}}
        a_en = 'degrees(asin(w_en / R_al))'
        entaille = {'boite': {'x': ['-w_en', 'w_en'], 'y': ['y_ent', 'R_al + eps_o'], 'z': ['z_ea0 - eps_o', 'z_ea1 + eps_o']}}
        P += [
            {'nom': 'frein_moyeu', 'groupe': 'servo_rotor', 'matiere': 'acier', 'matiere_source': {'deduite': 'moyeu à six pans en acier'},
             'role': 'frein : moyeu à six pans, claveté sur l\'arbre (le disque y coulisse)', 'animation': 'fixe', 'eclate': [-0.9], 'fiche': 'frein_moyeu',
             'construction': [bloc([six_pans('r_moy'), {'cercle': {'r': 'r_mfi'}}], 'k_lip - e_sh', 'k_lip - e_sh + L_moy')]},
            {'nom': 'frein_disque', 'groupe': 'servo_rotor', 'matiere': 'acier', 'matiere_source': {'deduite': 'disque porte-garnitures en acier'},
             'role': 'frein : disque porte-garnitures φ{2 * r_dq} (coulisse sur le moyeu à six pans)', 'animation': 'fixe', 'eclate': [-1.0],
             'fiche': 'frein_disque', 'construction': [bloc([{'cercle': {'r': 'r_dq'}}, six_pans('r_dqi')], f'{zd0} + t_gar', zar.replace('2 * t_gar', 't_gar'))]},
            {'nom': 'frein_garniture', 'groupe': 'servo_rotor', 'matiere': 'friction',
             'matiere_source': {'deduite': 'garniture de friction organique, une par face du disque, rainurée'},
             'role': 'frein : garniture de friction en secteurs (couple de maintien {T_fr} N·m, p. 98)', 'animation': 'fixe', 'eclate': [-1.15],
             'fiche': 'frein_garniture',
             'construction': [{'motif': {'forme': bloc([secteur('r_dq', 'r_lip + e_sh', '-a_ga / 2', 'a_ga / 2', pas=6)],
                                                       zd0, f'{zd0} + t_gar'), 'nombre': 'n_ga'}}],
             'exemplaires': [{'translation': [0, 0, 't_gar + t_dq']}]},
            {'nom': 'frein_armature', 'groupe': 'servo', 'matiere': 'acier_rectifie',
             'matiere_source': {'deduite': 'armature en acier doux rectifiée (plaquée sur le disque par les ressorts)'},
             'role': 'frein : armature, plaquée sur le disque par les ressorts hors tension', 'animation': 'fixe', 'eclate': [-0.6],
             'fiche': 'frein_armature',
             'construction': [bloc([{'polygone': [arc('R_al', f'90 + {a_en}', f'360 + 90 - {a_en}'), ['w_en', 'y_ent'], ['-w_en', 'y_ent']]}, {'cercle': {'r': 'r_arm'}}]
                                   + [{'cercle': {'r': '(d_col + e_sh) / 2', 'n': 10, 'centre': [f'r_col * cos(radians({a}))', f'r_col * sin(radians({a}))']}}
                                      for a in ('0', '360 / n_col', '-360 / n_col')], zar, f'{zar} + t_arm')]},
            {'nom': 'frein_electroaimant', 'groupe': 'servo', 'matiere': 'acier_sombre',
             'matiere_source': {'deduite': 'culasse de l\'électroaimant en acier doux'},
             'role': 'frein : culasse de l\'électroaimant (gorge de la bobine, puits des ressorts, 24 V c.c., {P_fr} W)', 'animation': 'fixe',
             'eclate': [-0.25], 'fiche': 'frein_electroaimant',
             'construction': [{'revolution': {'profil': [['r_eai', 'z_ea0'], ['r_bi', 'z_ea0'], ['r_bi', 'z_ea0 + p_bob'], ['r_bo', 'z_ea0 + p_bob'], ['r_bo', 'z_ea0'],
                                                         ['R_al', 'z_ea0'], ['R_al', 'z_ea1'], ['r_eai', 'z_ea1']]}},
                              {'percer': [{'motif': {'forme': {'trou': {'d': '2 * (R_res + f_res) + e_sh', 'z': ['z_ea0', 'z_ea0 + p_res'], 'fond': 'conique_haut', 'segments': 12}},
                                                     'nombre': 'n_res', 'rayon': 'r_res', 'tourner': False}},
                                          {'motif': {'forme': {'cylindre': {'r': 'd_col / 2', 'z': ['z_ea0 - eps_o', 'z_ea0 + p_res'], 'segments': 10}},
                                                     'nombre': 'n_col', 'rayon': 'r_col', 'tourner': False}}, entaille]}]},
            {'nom': 'frein_bobine', 'groupe': 'servo', 'matiere': 'cuivre_emaille', 'matiere_source': {'deduite': 'bobine de fil de cuivre émaillé'},
             'role': 'frein : bobine annulaire (sous tension, elle attire l\'armature et libère le disque)', 'animation': 'fixe', 'eclate': [-0.4],
             'fiche': 'frein_electroaimant',
             'construction': [{'revolution': {'profil': [['r_bi + j_b', 'z_ea0 + j_b'], ['r_bo - j_b', 'z_ea0 + j_b'], ['r_bo - j_b', 'z_ea0 + p_bob - j_b'],
                                                         ['r_bi + j_b', 'z_ea0 + p_bob - j_b']]}}]},
            {'nom': 'frein_colonnette', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'colonnette en acier'},
             'role': 'frein : colonnettes de guidage de l\'armature (fixent l\'entrefer)', 'animation': 'fixe', 'eclate': [-0.45], 'fiche': 'frein_colonnette',
             'construction': [{'motif': {'forme': {'cylindre': {'r': 'd_col / 2', 'z': ['k_lip', 'z_ea0 + p_res'], 'segments': 10}}, 'nombre': 'n_col', 'rayon': 'r_col',
                                         'tourner': False}}]},
            {'nom': 'frein_ressort', 'groupe': 'servo', 'matiere': 'ressort', 'matiere_source': {'deduite': 'ressort hélicoïdal en acier à ressort'},
             'role': 'frein : ressorts de pression (dans les puits de la culasse)', 'animation': 'fixe', 'eclate': [-0.35], 'fiche': 'frein_ressort',
             'construction': [{'motif': {'forme': {'helice': {'r': 'R_res', 'pas': 'pas_res', 'z': [f'{zar} + t_arm + f_res', 'z_ea0 + p_res - f_res'],
                                                              'r_section': 'f_res', 'segments': 8, 'segments_section': 4}},
                                         'nombre': 'n_res', 'rayon': 'r_res', 'tourner': False}}]},
            {'nom': 'frein_fil', 'groupe': 'servo', 'matiere': 'gaine_rouge', 'matiere_source': {'deduite': 'fil isolé ; couleurs non publiées par FANUC'},
             'role': 'fils de la bobine du frein (24 V c.c.) : ils longent l\'électroaimant dans son entaille et sortent au connecteur', 'animation': 'fixe',
             'eclate': [-0.25, 0.6], 'fiche': 'servo_fils',
             'construction': [{'tube': {'chemin': [['-x_ff', '(r_bi + r_bo) / 2', 'z_ea1'], ['-x_ff', '(r_bi + r_bo) / 2', 'z_ea1 + h_fb'], ['-x_ff', 'y_ff', 'z_ea1 + h_fb'],
                                                   ['-x_ff', 'y_ff', 'z_ff'], ['-x_ff', 'c_b / 2', 'z_ff']], 'r': 'r_ff', 'pli': 'pli_ff', 'segments_section': 4, 'pas': 3}}],
             'exemplaires': [{'translation': ['2 * x_ff', 0, 0], 'matiere': 'caoutchouc'}]},
        ]
    # ----- codeur -----
    zh, zt = 'z_cap + h_bfl + e_sh', 'z_cd + t_cd'
    r0, a_e = 'r_cd - e_sh', ('360 / n_en / 2', '180', '-360 / n_en / 2')
    # pistes : incrémentale au bord, puis trois pistes de Gray (secteurs opaques), de plus en plus fines vers l'extérieur
    l_ab = f'((w_pst - e_sh - l_gr) / {ent(3)} - j_gr)'
    piste = [{'motif': {'forme': {'boite': {'x': [f'{r0} - l_gr', r0], 'y': ['-w_gr / 2', 'w_gr / 2'], 'z': [zt, f'{zt} + e_gr']}}, 'nombre': 'n_gr'}}]
    for k, n in enumerate((4, 2, 1)):
        ra = f'{r0} - l_gr - {ent(k + 1)} * j_gr - {ent(k)} * {l_ab}'
        piste.append({'motif': {'forme': bloc([secteur(ra, f'{ra} - {l_ab}', '0', f'180 / {ent(n)}')], zt, f'{zt} + e_gr'),
                                'nombre': ent(n)}})
    # pattes d'un côté de boîtier : n pattes au pas p, à la distance d de l'axe du boîtier
    def pattes(cx, cy, dist, n, pas, angle):
        patte = lambda y: {'transformer': {'forme': bloc([{'polygone': [[dist, 'z_cp + h_bo / 2'], [f'{dist} + l_pa', 'z_cp + e_pa'], [f'{dist} + l_pa', 'z_cp'], [dist, 'z_cp + h_bo / 2 - e_pa']]}],
                                                         f'-({y}) - w_pa / 2', f'-({y}) + w_pa / 2', 'y'),
                                           'rotation': [{'axe': 'z', 'angle': angle}], 'translation': [cx, cy, 0]}}
        return [patte(f'({ent(i)} - ({ent(n)} - 1) / 2) * {pas}') for i in range(n)]
    n_qf = 9 if v['bride'] == 60 else 8
    boitier = lambda cx, cy, a, b, h: {'boite': {'x': [f'{cx} - {a} / 2', f'{cx} + {a} / 2'], 'y': [f'{cy} - {b} / 2', f'{cy} + {b} / 2'], 'z': ['z_cp + e_bt', f'z_cp + e_bt + {h}']}}
    so = [('x_so', 'y_so'), ('x_so', '-y_so')]
    P += [
        {'nom': 'codeur_embase', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'deduite': 'embase du codeur en aluminium (porte la tête et la carte)'},
         'role': 'codeur : embase, vissée sur le flasque arrière (porte l\'étrier de la tête et la carte)', 'animation': 'fixe', 'eclate': [2.6],
         'fiche': 'codeur_tete',
         'construction': [{'revolution': {'profil': [['D_rr / 2 + e_moy + e_sh', 'z_cap'], ['R_ci - j_b', 'z_cap'], ['R_ci - j_b', zh, {'chanfrein': 'ch_a'}],
                                                     ['D_rr / 2 + e_moy + e_sh', zh]]}}]},
        {'nom': 'codeur_moyeu', 'groupe': 'servo_rotor', 'matiere': 'alu', 'matiere_source': {'deduite': 'moyeu en aluminium'},
         'role': 'codeur : moyeu du disque (centré sur l\'arbre)', 'animation': 'fixe', 'eclate': [2.5], 'fiche': 'codeur_disque',
         'construction': [{'revolution': {'profil': [['d_rr / 2', zh], ['r_cm', zh], ['r_cm', zt], ['d_rr / 2', zt]]}}]},
        {'nom': 'codeur_disque', 'groupe': 'servo_rotor', 'matiere': 'verre',
         'matiere_source': {'deduite': 'disque de verre gravé (codeur optique) : type du « Pulsecoder » non publié'},
         'role': 'codeur : disque de verre gradué φ{2 * r_cd}', 'animation': 'fixe', 'eclate': [2.7], 'fiche': 'codeur_disque',
         'construction': [{'revolution': {'profil': [['r_cm', 'z_cd'], ['r_cd', 'z_cd'], ['r_cd', zt], ['r_cm', zt]]}}]},
        {'nom': 'codeur_piste', 'groupe': 'servo_rotor', 'matiere': 'acier_sombre', 'matiere_source': {'deduite': 'pistes chromées déposées sur le verre'},
         'role': 'codeur : pistes gravées ({n_gr} traits au bord, trois pistes en code de Gray vers l\'axe ; un vrai disque en porte des milliers)', 'animation': 'fixe',
         'eclate': [2.75], 'fiche': 'codeur_disque', 'construction': [{'fusion': piste}]},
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
        {'nom': 'codeur_entretoises', 'groupe': 'servo', 'matiere': 'laiton', 'matiere_source': {'deduite': 'entretoises hexagonales en laiton'},
         'role': 'codeur : entretoises de la carte (3)', 'animation': 'fixe', 'eclate': [2.9], 'fiche': 'codeur_carte',
         'construction': [{'fusion': [{'hexagone': {'s': 's_en', 'z': [zh, 'z_pcb'], 'centre': [f'r_en * cos(radians({a}))', f'r_en * sin(radians({a}))'], 'angle': 90}} for a in a_e]}]},
        {'nom': 'codeur_carte', 'groupe': 'servo', 'matiere': 'pcb', 'matiere_source': {'deduite': 'circuit imprimé verre-époxy'},
         'role': 'codeur : carte électronique (compte les tours, sortie série vers le variateur)', 'animation': 'fixe', 'eclate': [3.35],
         'fiche': 'codeur_carte',
         'construction': [bloc([{'polygone': [arc('r_pcb', '-90 + a_mp', 90), [0, 'r_pcb'], arc('r_pcb', 90, '360 - 90 - a_mp')]}, {'cercle': {'r': 'r_cm'}}], 'z_pcb', 'z_cp')]},
        {'nom': 'codeur_vis', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'vis cruciformes en acier zingué'},
         'role': 'codeur : vis de la carte (3)', 'animation': 'fixe', 'eclate': [3.6], 'fiche': 'codeur_carte', 'detail': True,
         'construction': [{'fusion': [cruciforme('r_ve', 'k_ve', f'r_en * cos(radians({a}))', f'r_en * sin(radians({a}))', 'z_cp')[0] for a in a_e]},
                          {'percer': [{'fusion': [cruciforme('r_ve', 'k_ve', f'r_en * cos(radians({a}))', f'r_en * sin(radians({a}))', 'z_cp')[1] for a in a_e]}]}]},
        {'nom': 'codeur_puce', 'groupe': 'servo', 'matiere': 'puce', 'matiere_source': {'deduite': 'composants de la carte du codeur'},
         'role': 'codeur : circuit principal, circuits d\'interface et petits composants (implantation non publiée)', 'animation': 'fixe', 'eclate': [3.45], 'fiche': 'codeur_carte',
         'construction': [{'fusion': [boitier('x_qf', 'y_qf', 'a_qf', 'a_qf', 'h_bo')] + [boitier(x, y, 'b_so', 'a_so', 'h_bo') for x, y in so]
                           + [{'motif': {'forme': {'boite': {'x': ['-b_cm / 2', 'b_cm / 2'], 'y': ['-a_cm / 2', 'a_cm / 2'], 'z': ['z_cp', 'z_cp + h_cm8']}}, 'nombre': 'n_cp', 'rayon': 'r_cp',
                                         'depart': '180 + a_c0', 'pas': '(180 - 2 * a_c0) / (n_cp - 1)'}}]}]},
        {'nom': 'codeur_pattes', 'groupe': 'servo', 'matiere': 'acier_rectifie', 'matiere_source': {'deduite': 'pattes étamées des boîtiers'},
         'role': 'codeur : pattes soudées des circuits intégrés', 'animation': 'fixe', 'eclate': [3.45], 'fiche': 'codeur_carte', 'detail': True,
         'construction': [{'fusion': sum([pattes('x_qf', 'y_qf', 'a_qf / 2', n_qf, 'p_qf', a) for a in (0, 90, 180, -90)], [])
                           + sum([pattes(x, y, 'b_so / 2', 4, 'p_so', a) for x, y in so for a in (0, 180)], [])}]},
        {'nom': 'codeur_prise', 'groupe': 'servo', 'matiere': 'plastique', 'matiere_source': {'deduite': 'petite prise de carte en polyamide blanc'},
         'role': 'codeur : prise des fils sur la carte', 'animation': 'fixe', 'eclate': [3.45], 'fiche': 'codeur_carte',
         'construction': [{'boite': {'x': ['-a_pr / 2', 'a_pr / 2'], 'y': ['y_pr0', 'y_pr1'], 'z': ['z_cp', 'z_cp + h_pr']}}]},
        {'nom': 'codeur_fils', 'groupe': 'servo', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': 'fils isolés (alimentation et liaison série)'},
         'role': 'codeur : fils de la carte au connecteur (alimentation 5 V, liaison série)', 'animation': 'fixe', 'eclate': [3.45, 0.6], 'fiche': 'servo_fils', 'detail': True,
         'construction': [{'fusion': [{'tube': {'chemin': [[x, 'y_pr1', 'z_pr'], [x, 'y_pr1 + a_fc', 'z_pr'], [x, 'y_fco - a_fc', 'z_fco'], [x, 'y_fco', 'z_fco']],
                                                'r': 'r_fc', 'pli': 'pli_f', 'segments_section': 4, 'pas': 2}}
                                      for x in ('-p_fc - p_fc / 2', '-p_fc / 2', 'p_fc / 2', 'p_fc + p_fc / 2')]}]},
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
        'R_cc': m40(3.8, 'congé rentrant des encoches des coins, centré sur le trou'),
        'y_en': d('P_t / 2 * cos(radians(a_t)) - R_cc', 'mm', 'parois des encoches des coins, à 12,5 des axes (7,5 du bord : mesuré)'),
        'r_ca': m40(1.2, 'arrondi des arêtes entre les flancs et les encoches'),
        'z_en': s(5, 'mm', '1.3.3.1, p. 50 et 51, vue de côté : « 5 », de la face d\'appui au fond des deux encoches des vis de fixation', F8),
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
        'R_cap': m40(19.4, 'capot du codeur φ38,8 (vue arrière)'),
        'e_cpw': d(1.5, 'mm', 'paroi du capot en plastique'),
        'R_ci': d('R_cap - e_cpw', 'mm', 'rayon intérieur du capot du codeur'),
        'e_sml': m40(3, 'semelle carrée du capot, sous les vis (75,6 à 78,6 pour A = 95)'),
        'r_ar': m40(2, 'arrondi de l\'arête arrière du capot'),
        'A_mot': (s('A_sf', 'mm', 'longueur sans frein (fig. 3(a)) : fin du moteur ; le frein s\'ajoute derrière (fig. 3(b))') if fr
                  else s('A', 'mm', 'pas de frein : le moteur va jusqu\'au capot du codeur')),
        'z_fl': d('A_mot - L_cap', 'mm', 'face arrière du flasque (fin du corps carré du moteur) : 40 pour le β0.2iS'),
        'z_st1': d('z_fl - L_bell', 'mm', 'joint entre carter du stator et flasque arrière'),
        'z_cap': d('A - L_cap', 'mm', 'début du capot rond du codeur'),
        'z_st0': d('e_b', 'mm', 'le carter du stator commence derrière la bride'),
        'R_al': d(17.5, 'mm', 'alésage du carter = diamètre extérieur du stator : 2,5 de paroi sur les plats'),
        'D_ep': d(14, 'mm', 'joint à lèvre logé dans le collet φ20 (vue de face : cercle φ14 autour de l\'arbre)'),
        'h_jt': d(3, 'mm', 'largeur du joint à lèvre'),
        'r_epc': d(15.8, 'mm', 'épaulement du carter où bute la culasse du stator'),
        'r_sar': d(3.2, 'mm', 'épaulement de l\'arbre devant le 695 (sous la gorge de la bague intérieure, 3,7)'),
        'e_moy': d(2, 'mm', 'paroi des logements de roulement'),
        'r_mfi': d('d_rr / 2', 'mm', 'alésage du moyeu du frein : le frein est à l\'arrière, sur l\'arbre φ5 du roulement arrière'),
        'p_cb': m40(3.1, 'encoches des vis d\'assemblage : fond à 37,0 pour un corps qui finit à 40'),
        'M_vt': d(3, 'mm', 'vis d\'assemblage à six pans creux (vue arrière de la fig. 3(a)) : M3, d\'après leur dégagement'),
        'p_tvt': d(5, 'mm', 'longueur taraudée des vis d\'assemblage dans la bride'),
        'L_vt': d('z_fl - p_cb - e_b + p_tvt', 'mm', 'longueur des vis d\'assemblage : du fond du lamage à 5 dans la bride'),
        'd_pvt': d(3.4, 'mm', 'passage des vis M3 (ISO 273, série moyenne)'),
        'x_vc': m40(18.1, 'vis cruciformes du capot à ± 18,1 (vers les flancs)'),
        'y_vc': m40(10.7, 'et ± 10,7 de l\'axe'),
        'M_vc': d(2, 'mm', 'vis du capot : tête φ3,5 mesurée → M2'),
        'dk_vc': m40(3.5, 'tête bombée des vis du capot (ISO 7045, M2 : 3,8 au plus)'),
        'k_vc': d(1.3, 'mm', 'ISO 7045, M2 : k = 1,3'),
        'L_vc': d(5, 'mm', 'longueur des vis du capot'),
        'W_pe': d(21.2, 'mm', f'largeur du bloc des presse-étoupes (vue arrière), {MES40}'),
        'W_pn': m40(16.4, 'largeur de leur nez : le bloc se resserre au-delà de h_pn'),
        'h_pn': m40(3, 'hauteur du pied droit des presse-étoupes'),
        'r_pn': d(1.5, 'mm', 'arrondi du nez des presse-étoupes'),
        'd_mch': d(9.4, 'mm', 'manchon anti-traction du câble : diamètre'),
        'h_mch': d(1.6, 'mm', 'manchon : hauteur sur le nez'),
        'h_eb': d(17.6, 'mm', 'hauteur du presse-étoupe du codeur le long de l\'axe : 17,6 mesuré sur la fig. 3(b)'),
        'h_pb': (d(19.6, 'mm', 'hauteur du presse-étoupe de puissance et du frein : 19,6 mesuré sur la fig. 3(b)') if fr
                 else d('L_pe - h_eb', 'mm', 'sans frein les deux presse-étoupes forment un seul bloc (fig. 3(a))')),
        'z_pg0': d('A - L_pe', 'mm', 'bas du presse-étoupe de puissance'),
        'ch_pe': m40(3.9, 'pan coupé arrière du nez des presse-étoupes'),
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
        'e_bob': d(1.2, 'mm', 'épaisseur d\'une bobine de chaque côté de la dent, près du bec'),
        'e_bo2': d(1.75, 'mm', 'épaisseur de la bobine côté culasse'),
        'r_ti': d(0.25, 'mm', 'arrondi intérieur des bobines'),
        'e_iso': d(0.6, 'mm', 'embout isolant : épaisseur entre les tôles et la tête de bobine'),
        'e_lev': d(0.6, 'mm', 'embout isolant : épaisseur des joues'),
        'l_ji': d(2.1, 'mm', 'embout isolant : demi-largeur de la joue intérieure'),
        'l_je': d(2.8, 'mm', 'embout isolant : demi-largeur de la joue extérieure'),
        'r_cx0': d('r_si + 0.5', 'mm', 'rayon intérieur de la carte de connexion'),
        'e_cx': d(1, 'mm', 'épaisseur de la carte de connexion'),
        'r_sd': d(0.4, 'mm', 'rayon des points de soudure'),
        'h_sd': d(0.35, 'mm', 'hauteur des points de soudure'),
        'y_f0': d(13.4, 'mm', 'départ des fils de phase sur la carte'),
        'h_fil': d(1.1, 'mm', 'hauteur de l\'axe des fils au-dessus de la carte'),
        'r_fil': d(0.5, 'mm', 'rayon des fils de phase isolés'),
        'p_fil': d(2.4, 'mm', 'entraxe des fils de phase'),
        'pli_f': d(0.9, 'mm', 'rayon de pliage des fils'),
        'h_ff': d(2.4, 'mm', 'hauteur de la fenêtre des fils de phase'),
        'w_fen': d(8, 'mm', 'largeur de cette fenêtre'),
        'j_b': d(0.12, 'mm', 'isolant entre bobine et tôles'),
        'h_tb': d(3, 'mm', 'saillie des têtes de bobines'),
        'r_tb': d(1.1, 'mm', 'arrondi des têtes de bobines'),
        'r_cd': d(13, 'mm', 'rayon du disque du codeur (sous le capot φ39)'),
        'r_cm': d(4.5, 'mm', 'rayon du moyeu du disque'),
        'h_cm': d(5, 'mm', 'hauteur du moyeu du disque'),
        'r_pcb': d(17.3, 'mm', 'rayon de la carte du codeur'),
        'n_gr': d(60, '-', 'traits de la piste incrémentale : dessinés gros pour se voir ; un vrai codeur en a des milliers'),
        'w_gr': d(0.5, 'mm', 'largeur d\'un trait'),
        'l_gr': d(1.3, 'mm', 'longueur radiale d\'un trait'),
        'j_gr': d(0.35, 'mm', 'intervalle entre deux pistes'),
        'r_en': d(15.4, 'mm', 'cercle des trois entretoises de la carte du codeur'),
        's_en': d(3, 'mm', 'entretoises hexagonales : cote sur plats'),
        'r_ve': d(1.6, 'mm', 'têtes des vis des entretoises : rayon'),
        'k_ve': d(1, 'mm', 'hauteur de ces têtes'),
        'a_qf': d(7, 'mm', 'circuit principal, boîtier carré à pattes sur quatre côtés'),
        'x_qf': d(-8.9, 'mm', 'circuit principal : place, hors du trou central'),
        'y_qf': d(-3.8, 'mm', 'circuit principal : place, à l\'opposé de la prise'),
        'p_qf': d(0.65, 'mm', 'pas de ces pattes'),
        'a_so': d(5, 'mm', 'boîtiers SO-8 : longueur'),
        'b_so': d(3.6, 'mm', 'boîtiers SO-8 : largeur'),
        'x_so': d(7, 'mm', 'boîtiers SO-8 : place'),
        'y_so': d(4.2, 'mm', 'boîtiers SO-8 : place'),
        'l_pa': d(0.8, 'mm', 'saillie d\'une patte'),
        'h_bo': d(1.1, 'mm', 'hauteur des boîtiers'),
        'a_cm': d(1.6, 'mm', 'condensateurs et résistances : longueur (format 0603)'),
        'b_cm': d(0.8, 'mm', 'condensateurs et résistances : largeur (format 0603)'),
        'h_cm8': d(0.6, 'mm', 'condensateurs et résistances : hauteur'),
        'r_cp': d(12.8, 'mm', 'cercle où ils sont dessinés'),
        'a_pr': d(8, 'mm', 'prise du câble du codeur sur la carte : longueur'),
        'y_pr0': d(10, 'mm', 'prise : bord côté axe'),
        'y_pr1': d(13.4, 'mm', 'prise : face des fils'),
        'h_pr': d(1.7, 'mm', 'prise : hauteur (1,9 libre sous le capot)'),
        'r_fc': d(0.35, 'mm', 'rayon des fils du codeur'),
        'p_fc': d(1.4, 'mm', 'leur entraxe'),
        'a_fc': d(1.5, 'mm', 'leur départ droit'),
        'z_fco': d('z_pr', 'mm', 'les fils du codeur sortent droit dans le presse-étoupe'),
        'y_fco': d('R_cap - e_sh', 'mm', 'et finissent dans la paroi du capot'),
        'd_fco': d(7, 'mm', 'largeur de la fenêtre des fils du codeur'),
        'L_et': d(20, 'mm', 'plaque signalétique : largeur'),
        'l_et': d(13, 'mm', 'plaque signalétique : hauteur'),
        'h_t1': d(2.2, 'mm', 'hauteur du nom FANUC'),
        'h_t2': d(1.1, 'mm', 'hauteur des autres lignes'),
        'p_tx': d(2.2, 'mm', 'interligne des textes de la plaque'),
        'm_qr': d(0.48, 'mm', 'côté d\'un module du code 2D'),
        'j_ff': d(0.4, 'mm', 'jeu autour des fils dans leurs passages'),
        'z_et': d('(e_b + z_st1) / 2', 'mm', 'plaque signalétique : au milieu du carter, sur le flanc (F2 : près de la bride ; le côté des câbles est pris)'),
        'w_pst': d(4.8, 'mm', 'largeur radiale des pistes et de la tête'),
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
            'y_ff': d(16.1, 'mm', 'fils du frein : passage dans l\'entaille de l\'électroaimant et de l\'armature, puis dans le flasque'),
            'z_ff': d('z_fil', 'mm', 'les fils du frein rejoignent ceux des phases sous le presse-étoupe de puissance (le câble est commun, F8 p. 51)'),
            'r_ff': d(0.4, 'mm', 'rayon des fils du frein'),
            'x_ff': d(1.2, 'mm', 'fils du frein à ± 1,2 du plan médian, entre les fils de phase'),
            'h_fb': d(1.2, 'mm', 'boucle des fils du frein derrière l\'électroaimant'),
            'pli_ff': d(0.8, 'mm', 'rayon de pliage des fils du frein'),
            'w_en': d(2.2, 'mm', 'demi-largeur de l\'entaille des fils'),
            'r_hx': d(0.5, 'mm', 'arrondi des sommets de l\'hexagone'),
            'z_fr0': d('z_fl', 'mm', 'le carter du frein prolonge le corps carré derrière le flasque'),
            'z_fr1': d('z_cap', 'mm', 'jusqu\'au capot du codeur'),
            'k_lip': d('z_fl + h_bfl + e_lip', 'mm', 'contre-face des garnitures, derrière le logement du roulement arrière'),
            'r_lip': d(9, 'mm', 'alésage de la lèvre (au-dessus du logement du 695, 8,5)'),
            'r_dq': d(14.6, 'mm', 'rayon du disque du frein, sous les colonnettes'),
            'r_dqi': d(5.3, 'mm', 'alésage hexagonal du disque : rayon aux sommets'),
            't_dq': d(3.4, 'mm', 'épaisseur du disque : celle qui redonne, avec garnitures et moyeu, l\'inertie ajoutée publiée '
                                 '(2 × 10⁻⁶ kg·m², p. 98)'),
            't_gar': d(0.5, 'mm', 'épaisseur des garnitures'),
            'r_moy': d(5, 'mm', 'moyeu hexagonal : rayon aux sommets'),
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
            'pas_res': d(1.2, 'mm', 'pas des ressorts'),
            'p_res': d(5, 'mm', 'profondeur des puits des ressorts'),
            'r_col': d(16, 'mm', 'cercle des colonnettes, au-delà du disque'),
            'd_col': d(2, 'mm', 'diamètre des colonnettes'),
        })
    return C


def corps40(tous=False):
    """Corps carré à arêtes arrondies, avec les encoches d'équerre des deux trous de fixation (45° et 225°), ou des quatre coins."""
    enc = [['c_b / 2', 'y_en', {'conge': 'r_ca', 'pas': 2}], ['y_en', 'y_en', {'conge': 'R_cc', 'pas': 4}], ['y_en', 'c_b / 2', {'conge': 'r_ca', 'pas': 2}]]
    return {'repete': {'motif': enc if tous else enc + [['-c_b / 2', 'c_b / 2', {'conge': 'r_cr', 'pas': 3}]], 'nombre': '2 * n_t' if tous else 'n_t'}}


def coins40(forme_m, forme_t):
    """Une forme aux deux trous de fixation (45°, 225°), une autre aux deux vis d'assemblage (135°, 315°)."""
    return [{'motif': {'forme': forme_m, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': 'a_t', 'tourner': False}},
            {'motif': {'forme': forme_t, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': '90 + a_t', 'tourner': False}}]


def encoches40(depart, z0, z1):
    """Outil des encoches d'équerre de deux coins opposés, à partir du coin « depart » (0 : fixation, 90 : vis d'assemblage), de z0 à z1."""
    c = 'c_b / 2 + eps_o'
    return {'motif': {'forme': bloc([{'polygone': [['y_en', 'y_en', {'conge': 'R_cc', 'pas': 4}], [c, 'y_en'], [c, c], ['y_en', c]]}], z0, z1), 'nombre': 2, 'depart': depart}}


def presse_etoupe(nom, z0, z1, y0, role):
    """Presse-étoupe sur la face +y : pied droit, nez resserré, pan coupé à l'arrière."""
    haut = 'c_b / 2 + s_pe'
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'presse-étoupe en thermoplastique noir (F8, p. 50 et 51 : câbles sortant du moteur)'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': 'connecteur', 'carter': True,
            'construction': [
                bloc([{'polygone': [['W_pe / 2', y0], ['W_pe / 2', 'c_b / 2 + h_pn'], ['W_pn / 2', haut, {'conge': 'r_pn', 'pas': 3}], ['-W_pn / 2', haut, {'conge': 'r_pn', 'pas': 3}],
                                    ['-W_pe / 2', 'c_b / 2 + h_pn'], ['-W_pe / 2', y0]]}], z0, z1),
                {'percer': [{'prisme': {'axe': 'x', 'contours': [{'polygone': [[f'{haut} - ch_pe', z1], [f'{haut} + eps_o', f'{z1} - ch_pe - eps_o'], [f'{haut} + eps_o', f'{z1} + eps_o'],
                                                                              [f'{haut} - ch_pe', f'{z1} + eps_o']]}],
                                        'couches': [{'z': '-W_pe / 2 - eps_o'}, {'z': 'W_pe / 2 + eps_o'}]}}]}]}


def cable(nom, zc, role):
    """Amorce de câble : manchon anti-traction au pied, gaine droite."""
    y0 = 'c_b / 2 + s_pe'
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'caoutchouc',
            'matiere_source': {'deduite': 'gaine de câble en élastomère noir'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'cable',
            'construction': [debout([[0, y0], ['d_mch / 2', y0], ['d_mch / 2', f'{y0} + h_mch', {'conge': 'e_sh', 'pas': 2}], ['d_cab / 2', f'{y0} + h_mch'],
                                     ['d_cab / 2', f'{y0} + L_cab'], [0, f'{y0} + L_cab']], zc)]}


def exterieur_40(v):
    """Bride, corps carré, carter du frein (à l'arrière), capot rond du codeur, presse-étoupes et câbles de la bride □40."""
    fr = v['frein']
    peint = {'deduite': 'aluminium peint en noir (F2, p. 2 et 5) ; encoches des coins : F8, p. 50 et 51'}
    trous = lambda dm, dt, z0, z1: coins40({'trou': {'d': dm, 'z': [z0, z1]}}, dt)
    pvt = lambda z0, z1: coins40(None, {'trou': {'d': 'd_pvt', 'z': [z0, z1]}})[1]
    fente = lambda z0, z1: {'boite': {'x': ['-w_en', 'w_en'], 'y': ['y_ent', 'y_ff + r_ff + j_ff'], 'z': [f'{z0} - eps_o', f'{z1} + eps_o']}}
    P = [
        {'nom': 'bride', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'source': F2, 'ou': 'p. 2, photographies : bride en métal nu, corps noir'},
         'role': 'bride carrée □{c_b} : {n_t} trous φ{d_t} sur φ{P_t}, {z_en} mm sous la tête des vis ; porte le roulement avant 699', 'animation': 'fixe',
         'eclate': [-1.6], 'fiche': 'servo_bride', 'carter': True,
         'construction': [bloc([{'repete': {'motif': [['c_b / 2', 'c_b / 2', {'conge': 'r_cr', 'pas': 3}]], 'nombre': ent(4)}}], 0, 'e_b'),
                          {'percer': [encoches40(0, 'z_en', 'e_b + eps_o'),
                                      {'revolution': {'profil': [[0, '-eps_o'], ['r_sh', '-eps_o'], ['r_sh', 'e_sh'], ['D_ra / 2', 'e_sh'],
                                                                 ['D_ra / 2', 'e_b + eps_o'], [0, 'e_b + eps_o']]}}]
                           + trous('d_t', {'taraudage': {'M': 'M_vt', 'z': ['e_b - p_tvt - e_sh', 'e_b']}}, 0, 'z_en')}]},
        {'nom': 'centrage', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'deduite': 'centrage usiné, aluminium nu'},
         'role': 'centrage φ{D_c} × {L_c} : aligne l\'arbre sur le réducteur', 'animation': 'fixe', 'eclate': [-1.9], 'fiche': 'servo_bride',
         'carter': True,
         'construction': [{'revolution': {'profil': [['D_col / 2', '-L_c'], ['D_c / 2', '-L_c', {'chanfrein': 'ch_r'}], ['D_c / 2', 0],
                                                     ['D_col / 2', 0]]}}]},
        {'nom': 'bride_epaulement', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'deduite': 'collet usiné, aluminium nu'},
         'role': 'collet φ{D_col} devant le centrage : loge le joint à lèvre', 'animation': 'fixe', 'eclate': [-2.1], 'fiche': 'servo_bride',
         'carter': True,
         'construction': [{'revolution': {'profil': [['D_ep / 2', '-L_col'], ['D_col / 2', '-L_col', {'chanfrein': 'e_sh'}], ['D_col / 2', 0],
                                                     ['D_ep / 2', 0]]}}]},
        joint_levre('-L_col', '-L_col + h_jt', 'joint à lèvre en élastomère (IP65, II-2.1 p. 110), affleurant au collet'),
        {'nom': 'carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
         'role': 'carter carré du stator □{c_b} : le stator y est emmanché', 'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'servo_carter',
         'carter': True,
         'construction': [bloc([corps40()], 'e_b', 'z_st1'),
                          {'percer': [{'revolution': {'profil': [[0, 'e_b - eps_o'], ['r_epc', 'e_b - eps_o'], ['r_epc', 'z_fer0'],
                                                                 ['R_al', 'z_fer0'], ['R_al', 'z_st1 + eps_o'], [0, 'z_st1 + eps_o']]}}, pvt('e_b', 'z_st1')]}]},
        {'nom': 'flasque_arriere', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
         'role': 'flasque arrière carré : ferme le moteur, porte le roulement 695 ; têtes des vis d\'assemblage dans ses encoches', 'animation': 'fixe',
         'eclate': [1.9], 'fiche': 'servo_flasque', 'carter': True,
         'construction': [bloc([corps40()], 'z_st1', 'z_fl'),
                          {'unir': [{'revolution': {'profil': [['D_rr / 2', 'z_fl - e_sh'], ['D_rr / 2 + e_moy', 'z_fl - e_sh'],
                                                               ['D_rr / 2 + e_moy', 'z_fl + h_bfl'], ['D_rr / 2', 'z_fl + h_bfl']]}}]},
                          {'percer': [{'revolution': {'profil': [[0, 'z_st1 - eps_o'], ['R_al', 'z_st1 - eps_o'], ['R_al', 'z_fl - e_fl'],
                                                                 ['r_shr', 'z_fl - e_fl'], ['r_shr', 'z_rr0'], ['D_rr / 2', 'z_rr0'],
                                                                 ['D_rr / 2', 'z_fl + h_bfl + eps_o'], [0, 'z_fl + h_bfl + eps_o']]}},
                                      encoches40(90, 'z_fl - p_cb', 'z_fl + eps_o'), pvt('z_st1', 'z_fl - p_cb'), passage('z_fil', 'h_ff', 'r_epc')]
                           + ([fente('z_fl - e_fl', 'z_fl')] if fr else [])}]},
        {'nom': 'vis_tirant', 'groupe': 'servo', 'matiere': 'acier_brunit',
         'matiere_source': {'deduite': 'vis CHC en acier à l\'oxyde noir (ISO 4762)'},
         'role': 'vis d\'assemblage M{M_vt} : serrent flasque, carter et bride (têtes dans les encoches des coins)', 'animation': 'fixe',
         'eclate': [2.4], 'fiche': 'servo_vis_tirant',
         'construction': [{'vis_iso4762': {'d': 'M_vt', 'L': 'L_vt', 'z_appui': 'z_fl - p_cb', 'sens': -1,
                                           'cercle': {'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': '90 + a_t'}}}]},
    ]
    if fr:
        P.append({'nom': 'frein_carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
                  'role': 'carter carré du frein (tranche de {L_frein} derrière le moteur, fig. 3(b)) : les quatre coins dégagés pour les vis',
                  'animation': 'fixe', 'eclate': [1.0, 1.0], 'fiche': 'servo_carter', 'carter': True,
                  'construction': [bloc([corps40(True)], 'z_fr0', 'z_fr1'),
                                   {'percer': [{'revolution': {'profil': [[0, 'z_fr0 - eps_o'], ['r_lip', 'z_fr0 - eps_o'], ['r_lip', 'k_lip'],
                                                                          ['R_al', 'k_lip'], ['R_al', 'z_fr1 + eps_o'], [0, 'z_fr1 + eps_o']]}},
                                               fente('z_fr0', 'k_lip')]}]})
    vis = [cruciforme('dk_vc / 2', 'k_vc', x, y, 'z_cap + e_sml') for x, y in quatre('x_vc', 'y_vc')]
    P += [
        {'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'puce',
         'matiere_source': {'deduite': 'capot du codeur en plastique noir (comme celui des βiS □60, I-2.1.3 p. 11)'},
         'role': 'capot rond du codeur φ{2 * R_cap}, sur une semelle carrée tenue par 4 vis M{M_vc}', 'animation': 'fixe', 'eclate': [3.2],
         'fiche': 'servo_capot', 'carter': True,
         'construction': [bloc([corps40(True), {'cercle': {'r': 'R_ci'}}], 'z_cap', 'z_cap + e_sml'),
                          {'unir': [{'revolution': {'profil': [['R_ci', 'z_cap + e_sml / 2'], ['R_cap', 'z_cap + e_sml / 2'], ['R_cap', 'A', {'conge': 'r_ar', 'pas': 4}], [0, 'A'],
                                                               [0, 'A - e_cap'], ['R_ci', 'A - e_cap']]}}]},
                          {'percer': [{'cylindre': {'r': 'dk_vc / 2 + ch_r', 'z': ['z_cap + e_sml', 'A + eps_o'], 'centre': [x, y], 'segments': 16}} for x, y in quatre('x_vc', 'y_vc')]
                           + [{'trou': {'d': 'M_vc + ch_r', 'z': ['z_cap', 'z_cap + e_sml'], 'centre': [x, y]}} for x, y in quatre('x_vc', 'y_vc')]
                           + [{'boite': {'x': ['-d_fco / 2', 'd_fco / 2'], 'y': ['R_ci - 2 * eps_o', 'R_cap + eps_o'], 'z': ['z_fco - r_fc - j_ff', 'z_fco + r_fc + j_ff']}}]}]},
        *etiquette({'rotation': [{'axe': 'x', 'angle': 90}, {'axe': 'z', 'angle': 90}], 'translation': ['c_b / 2', 0, 'z_et']}, 'c_b / 2', v),
        {'nom': 'vis_capot', 'groupe': 'servo', 'matiere': 'acier_brunit',
         'matiere_source': {'deduite': 'vis cruciformes à tête bombée (vue arrière), acier à l\'oxyde noir'},
         'role': 'vis M{M_vc} du capot du codeur (4, vue arrière)', 'animation': 'fixe', 'eclate': [4.4], 'fiche': 'servo_vis_capot',
         'construction': [{'fusion': [t[0] for t in vis] + [{'cylindre': {'r': '(M_vc - e_sh) / 2', 'z': ['z_cap + e_sml - L_vc', 'z_cap + e_sml'], 'centre': [x, y], 'segments': 8}}
                                                            for x, y in quatre('x_vc', 'y_vc')]},
                          {'percer': [{'fusion': [t[1] for t in vis]}]}]},
        presse_etoupe('connecteur', 'z_pg0', 'z_pg0 + h_pb', 'c_b / 2',
                      'presse-étoupe du câble de puissance (U, V, W, terre' + (', frein' if fr else '') + ') : câble volant, fiche AMP D-3200M'),
        presse_etoupe('connecteur_codeur', 'max(A - h_eb, z_cap + e_sml)', 'A', 'y_pe', 'presse-étoupe du câble du codeur : câble volant, fiche AMP D-2100D'),
        cable('cable_puissance', 'z_pg0 + h_pb / 2', 'câble de puissance' + (' et du frein' if fr else '') + ' (amorce ; environ 300 mm)'),
        cable('cable_codeur', 'A - h_eb / 2', 'câble du codeur (amorce ; environ 300 mm)'),
    ]
    # le presse-étoupe du codeur épouse le capot rond
    P[-3]['construction'].append({'percer': [{'cylindre': {'r': 'R_cap', 'z': ['A - h_eb - eps_o', 'A + eps_o']}}]})
    # les vis du capot prennent dans la pièce qui finit au capot : flasque arrière, ou carter du frein
    porte = next(x for x in P if x['nom'] == ('frein_carter' if fr else 'flasque_arriere'))
    porte['construction'][-1]['percer'] += [{'taraudage': {'M': 'M_vc', 'z': ['z_cap + e_sml - L_vc - e_sh', 'z_cap'], 'centre': [x, y]}} for x, y in quatre('x_vc', 'y_vc')]
    return P


def famille_60(v):
    fr = v['frein']
    return {
        'coherence': [
            {'titre': 'Le carter garde de la paroi au fond des encoches des coins', 'a': 'R_al + 2', 'b': 'P_t / 2 - R_cc', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Les encoches des coins laissent passer la tête d\'une vis M5 (φ8,5, ISO 4762) et sa clé', 'a': 'R_cc', 'b': 'd_t - e_jc', 'tol': 0,
             'comparaison': 'superieur'},
            {'titre': 'Les vis du capot gardent de la paroi autour du stator', 'a': 'sqrt(x_vc ** 2 + y_vc ** 2) - M_v / 2 - e_sh', 'b': 'R_al', 'tol': 0,
             'comparaison': 'superieur'},
            {'titre': 'Les canaux des vis du capot gardent de la paroi autour du codeur', 'a': 'sqrt(x_can ** 2 + y_can ** 2) - 1', 'b': 'R_ci', 'tol': 0,
             'comparaison': 'superieur'},
            {'titre': 'La plaque signalétique tient entre la bride et l\'embase de puissance', 'a': 'l_et', 'b': 'C - W_em / 2 - z_st0', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Le connecteur de puissance est sur le carter du stator', 'a': 'C + W_em / 2', 'b': 'z_st1', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Le connecteur du codeur est sur le capot du codeur', 'a': 'A - l_pt', 'b': 'z_cp0', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Connecteur du codeur à la même distance de l\'arrière que sur le β0.5iS (capot du codeur commun, fig. 3(d))',
             'a': 'A - B', 'b': 'A_g - B_g', 'tol': 0.001},
        ] + ([{'titre': 'Le connecteur du frein est sur le carter du frein', 'a': 'z_cfr - W_emf / 2 + 2', 'b': 'e_b', 'tol': 0,
               'comparaison': 'superieur'}] if fr else []),
        'fiches': {
            'servo_vis_capot': {'t': 'Vis du capot du codeur', 'cat': 'struct', 's': 'M3 à six pans creux',
                                'r': 'Quatre vis M3 tiennent le capot en plastique du codeur sur le carter, au fond de canaux ouverts vers l’arrière.',
                                'c': 'On change le codeur sans démonter le moteur du robot : ces quatre vis restent accessibles par l’arrière.'},
            'servo_vis_bride': {'t': 'Vis de la bride', 'cat': 'struct', 's': 'M3 à six pans creux',
                                'r': 'Quatre vis serrent la bride en aluminium sur le corps du moteur ; leurs têtes sont noyées sous la face d’appui.',
                                'c': 'La face doit rester plane : c’est elle qui aligne l’arbre sur le réducteur.'},
            'servo_joint_capot': {'t': 'Joint du capot', 'cat': 'struct', 's': 'Élastomère, 1 mm',
                                  'r': 'Joint plat entre le corps et le capot du codeur : il garde la poussière et l’huile hors du codeur.'},
            'servo_fiche': {'t': 'Fiche de câble', 'cat': 'energie', 's': 'Type droit',
                            'r': 'La fiche du câble du robot, engagée sur l’embase du moteur : puissance (U, V, W, terre), codeur (liaison série) ou frein (24 V).',
                            'c': 'Le plan FANUC des moteurs « engagés » donne l’encombrement des fiches : jusqu’à 81 mm de l’axe pour la fiche du codeur.'},
        },
        'mesures': [{'piece': 'joint_arbre', 'z_min': '-L_c - e_ep'}, {'piece': 'connecteur', 'y_max': 'R_pw'},
                    {'piece': 'connecteur_codeur', 'y_max': 'R_cod'}, {'piece': 'fiche_puissance', 'y_max': 'R_fpw'},
                    {'piece': 'fiche_codeur', 'y_max': 'R_fcod'}]
                   + ([{'piece': 'connecteur_frein', 'y_max': 'R_cfr'}, {'piece': 'fiche_frein', 'y_max': 'R_ffr'}] if fr else []),
        'y_max': 'R_fcod', 'serres': [['vis_capot', 'carter'], ['vis_bride', 'frein_carter' if fr else 'carter'], ['joint_arbre', 'arbre']], 'frein_ou': ', frein de maintien à l’avant.',
        'roul_av': '6902 (15 × 28 × 7)', 'roul_ar': '606', 'frein_place': 'à l’avant du moteur', 'dist': 0.24,
    }


def famille_40(v):
    return {
        'coherence': [
            {'titre': 'Les encoches des coins gardent de la paroi autour de l\'alésage', 'a': 'R_al + e_sh', 'b': 'P_t / 2 - R_cc', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Les têtes des vis du capot tiennent sur la semelle carrée', 'a': 'x_vc + dk_vc / 2', 'b': 'c_b / 2', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Le presse-étoupe de puissance est sur le corps carré (fig. 3(a), 3(b) : même place avec ou sans frein)',
             'a': 'z_pg0', 'b': 'e_b', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Le presse-étoupe du codeur est sur le capot rond', 'a': 'A', 'b': 'z_cap + e_sml + h_eb / 2', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'La vis d\'assemblage prend dans la bride', 'a': 'z_fl - p_cb - L_vt', 'b': 'e_b - p_tvt', 'tol': 0.001},
        ],
        'fiches': {
            'servo_vis_capot': {'t': 'Vis du capot du codeur', 'cat': 'struct', 's': 'M2 cruciformes',
                                'r': 'Quatre petites vis tiennent la semelle du capot rond du codeur sur le corps carré.'},
            'servo_vis_tirant': {'t': 'Vis d’assemblage', 'cat': 'struct', 's': 'M3 à six pans creux',
                                 'r': 'Deux vis traversent le flasque arrière et le carter et se vissent dans la bride : elles serrent le moteur.',
                                 'c': 'Leurs têtes sont au fond des encoches de deux coins ; les deux autres coins portent les trous de fixation.'},
        },
        'mesures': [{'piece': 'joint_arbre', 'z_min': '-L_col'}, {'piece': 'bride_epaulement', 'rayon_max': 'D_col / 2', 'z_min': '-L_col'},
                    {'piece': 'connecteur', 'y_max': 'c_b / 2 + s_pe'}, {'piece': 'cable_codeur', 'y_max': 'c_b / 2 + s_pe + L_cab'},
                    {'piece': 'capot_codeur', 'z_min': 'z_cap', 'z_max': 'A'}, {'piece': 'vis_tirant', 'composantes': 'n_t'}],
        'x_max': 'c_b / 2 + e_et + e_tx', 'y_max': 'c_b / 2 + s_pe + L_cab',
        'serres': [['vis_tirant', 'bride'], ['joint_arbre', 'arbre']],
        'frein_ou': ', frein de maintien à l’arrière, entre le moteur et le codeur.', 'roul_av': '699 (9 × 20 × 6)', 'roul_ar': '695',
        'frein_place': 'à l’arrière du moteur, entre le flasque et le codeur', 'dist': 0.17,
    }


FICHES_COMMUNES = {
    'servo_isolant': {'t': 'Embouts isolants', 'cat': 'act', 's': 'Plastique moulé',
                      'r': 'Coiffent les bouts des dents : ils gardent le fil de cuivre à distance des tôles et retiennent la bobine.',
                      'c': 'Sans eux, l’arête d’une tôle finirait par percer l’émail du fil : ce serait un défaut d’isolement, donc un arrêt du variateur.'},
    'servo_connexion': {'t': 'Carte de connexion', 'cat': 'act', 's': 'Circuit imprimé en anneau',
                        'r': 'Relie les douze bobines en trois phases et porte le départ des fils U, V et W.',
                        'k': 'Forme déduite : FANUC ne publie pas l’intérieur de ses moteurs.'},
    'servo_fils': {'t': 'Fils internes', 'cat': 'energie', 's': 'Phases, frein, codeur',
                   'r': 'Vont des bobines, du frein et de la carte du codeur aux connecteurs, par une fenêtre du carter.',
                   'k': 'Couleurs déduites : le manuel ne les donne pas.'},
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
        {'titre': 'Le stator et ses têtes de bobines tiennent entre les paliers', 'a': 'L_fer + 2 * (h_tb + e_lis)', 'b': 'z_ar - z_av', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'La carte de connexion et les fils de phase passent devant le flasque arrière', 'a': 'z_fil + r_fil', 'b': 'z_fl - e_fl', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les deux bobines d\'une encoche ne se touchent pas (au dos des becs)',
         'a': 'x_b0 * sin(radians(tau_e)) - (w_d / 2 + e_bob) * cos(radians(tau_e))', 'b': 0, 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Ni au gradin, où elles s\'élargissent', 'a': 'x_bm * sin(radians(tau_e)) - (w_d / 2 + e_bo2) * cos(radians(tau_e))', 'b': 0, 'tol': 0,
         'comparaison': 'superieur'},
        {'titre': 'L\'épaulement du carter passe au-dessus des embouts isolants', 'a': 'sqrt((x_b1 + e_lev) ** 2 + l_je ** 2)', 'b': 'r_epc',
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
            {'titre': 'L\'entaille des fils garde de la paroi derrière la bobine du frein', 'a': 'y_ent - r_bo', 'b': '1', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Les fils du frein passent hors du disque', 'a': 'y_ff - r_ff', 'b': 'r_dq', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Le disque du frein passe sous les colonnettes', 'a': 'r_dq + w_dk', 'b': 'r_col - d_col / 2', 'tol': 0, 'comparaison': 'inferieur'},
        ]
    coh += [
        {'titre': 'Rotor de rayon r_rot sur l\'allongement A_g − A_p contre l\'écart d\'inertie publié entre les deux tailles', 'a': 'J_cyl', 'b': 'J_g - J_p',
         'tol': 0.001, 'relative': True},
    ] + F['coherence']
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
        'integration': {'titre': 'servomoteur', 'titre_de': 'le servomoteur', 'u': 10, 'ao': 16, 'lmin': 40, 'tourne': ['servo_rotor'],
                        'enveloppe': {'r': 'r_env', 'z': ['-L_a', 'A']}, 'appui': 0},
        'fiches': {
            **FICHES_COMMUNES, **F['fiches'],
            'org_' + v['cle']: {'t': titre, 'cat': 'act', 's': v['modele'],
                                'r': 'Moteur synchrone à aimants permanents, bride carrée de {c_b} mm, codeur absolu intégré'
                                     + (F['frein_ou'] if fr else '.'),
                                'n': [['Couple à l’arrêt', '{Ts} N·m'], ['Couple maximal', '{Tmax} N·m'], ['Vitesse maximale', '{N_max} tr/min'],
                                      ['Inertie du rotor', '{Jm * 10000} kg·cm²'], ['Masse', '{masse} kg'], ['Roulement avant', F['roul_av']]]
                                     + ([['Frein', '{T_fr} N·m, 24 V, {P_fr} W']] if fr else []),
                                'k': 'Référence de la taille déduite des vitesses et des couples des axes (docs/NOMENCLATURES.md) : FANUC ne la publie pas pour le robot.'},
        },
        'sous_ensembles': [
            {'id': 'stator', 't': 'Stator bobiné', 'cat': 'act', 'pieces': ['stator', 'bobinage', 'isolants', 'connexion_carte', 'connexion_soudures', 'fil_phase'],
             'r': 'Paquet de tôles de {L_fer} mm à 12 dents, une bobine par dent ; une carte en anneau relie les bobines en trois phases.'},
            {'id': 'rotor', 't': 'Rotor à aimants', 'cat': 'act', 'pieces': ['arbre', 'culasse_rotor', 'aimant'],
             'r': 'Rotor de φ{2 * r_rot} mm, 8 aimants NdFeB.'},
            {'id': 'paliers', 't': 'Paliers', 'cat': 'struct', 'pieces': [n for n in noms if n.startswith('roulement_')],
             'r': 'Roulement avant ' + F['roul_av'].split(' ')[0] + ' (référence FANUC), roulement arrière ' + F['roul_ar'] + ' (déduit).'},
        ] + ([{'id': 'frein', 't': 'Frein de maintien', 'cat': 'act', 'pieces': [n for n in noms if n.startswith('frein_')],
               'r': 'Frein à manque de courant ' + F['frein_place'] + ' : {T_fr} N·m, 24 V.'}] if fr else []) + [
            {'id': 'codeur', 't': 'Codeur', 'cat': 'capteur', 'pieces': [n for n in noms if n.startswith('codeur_')],
             'r': 'Codeur absolu sous le capot arrière en plastique.'},
            {'id': 'carter', 't': 'Carter et connectique', 'cat': 'struct',
             'pieces': [n for n in noms if n in ('bride', 'bride_epaulement', 'centrage', 'joint_arbre', 'carter', 'frein_carter', 'flasque_arriere', 'joint_capot',
                                                   'capot_codeur', 'capot_logo', 'plaque', 'plaque_texte')
                        or n.startswith(('vis_', 'connecteur', 'broches_', 'fiche_', 'cable_'))],
             'r': 'Bride en aluminium nu, corps noir, capot du codeur en plastique ; embases et fiches des câbles.'},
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
            'boite': {'x_min': '-c_b / 2', 'x_max': F.get('x_max', 'c_b / 2'), 'y_min': '-c_b / 2', 'y_max': F['y_max'], 'z_min': '-L_a', 'z_max': 'A'},
            'mesures': [
                {'piece': 'bride', 'x_max': 'c_b / 2', 'y_min': '-c_b / 2', 'z_min': 0},
                {'piece': 'centrage', 'rayon_max': 'D_c / 2', 'z_min': '-L_c'},
                {'piece': 'arbre', 'z_min': '-L_a', 'rayon_min': 0},
                {'piece': 'capot_codeur', 'z_max': 'A'},
                {'piece': 'stator', 'composantes': 1, 'rayon_max': 'R_al'},
                {'piece': 'bobinage', 'composantes': '2 * Z_enc', 'z_min': 'z_fer0 - h_tb', 'z_max': 'z_fer1 + h_tb'},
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
                                            'del': 'rho_pbt', 'friction': 'rho_frot', 'caoutchouc': 'rho_cao', 'encre': 'rho_cao', 'polyamide': 'rho_pa', 'laiton': 'rho_lai',
                                            'etiquette': 'rho_pbt', 'gaine_rouge': 'rho_cao'}},
            'contacts_serres': [['stator', 'carter']] + F['serres'],
        },
        'budget': {'corde': 0.025, 'triangles': 60000, 'piece': 12000, 'site': {'corde': 0.012, 'triangles': 120000, 'piece': 24000}},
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

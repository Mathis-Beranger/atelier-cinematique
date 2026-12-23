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
        'a_fr': d(3, 'deg', 'cet arrondi s\'arrête à 3° des faces : l\'outil n\'y est pas tangent (booléens sûrs)'),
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
        'L_vp': d(6, 'mm', 'longueur des vis de la platine (deux diamètres : 5 dans le capot en plastique)'),
        'd_vx': m60(5.5, 'tête bombée des vis de la platine du codeur (M3, ISO 7045 : 5,6 au plus)'),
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
        'e_pl': d(0.6, 'mm', 'cartouche en creux de 0,6, lettres en relief au ras de la face (le plan n\'en donne que le contour)'),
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
        'r_noy': d('r_vm - p_st - 2 * e_jc', 'mm', 'noyau isolant de la fiche du codeur'),
        'a_dt': d(10, 'deg', 'demi-angle de la rainure du détrompeur'),
        'e_dc': d(0.35, 'mm', 'épaisseur des douilles femelles des fiches'),
        'n_ml': d(36, '-', 'stries de l\'écrou de la fiche du codeur'),
        'n_st': d(24, '-', 'stries des écrous des serre-câbles'),
        'p_st': d(0.35, 'mm', 'profondeur des stries'),
        'k_s1': d(0.65, '-', 'stries : début du creux, en fraction du pas'),
        'k_s2': d(0.85, '-', 'stries : fin du creux, en fraction du pas'),
        'L_vf': d(8, 'mm', 'longueur des vis des fiches'),
        'r_dkv': d(37, 'deg', 'orientation d\'une vis de fiche à l\'autre : quelconque'),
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
        'r_sd': d(0.95, 'mm', 'rayon des soudures des départs de bobines'),
        'h_sd': d(1.0, 'mm', 'hauteur de ces soudures, bout du fil compris'),
        'd_feb': d(0.5, 'mm', 'diamètre du fil émaillé des bobines (fil rond, un brin)'),
        'k_tb': d('(h_tb - e_iso) / e_bo2', '-', 'têtes de bobines : le fil y foisonne, plus épais que sur les flancs'),
        'w_enc': d(1.1, 'mm', 'encoche des joues extérieures (passage du fil) : demi-largeur'),
        'j_ie': d(0.01, 'mm', 'isolant d\'encoche : jeu contre les tôles'),
        'e_ie': d(0.11, 'mm', 'isolant d\'encoche : épaisseur visible entre les tôles et la bobine'),
        'r_dp': d('r_cx0 + w_an + r_sd + e_lis', 'mm', 'cercle des soudures des départs de bobines'),
        'w_an': d(0.7, 'mm', 'largeur des pistes de phase et du neutre'),
        'p_an': d(0.95, 'mm', 'leur entraxe'),
        'r_an': d('r_dp + r_sd + 1.1', 'mm', 'piste de la première phase'),
        'h_rp': d(1.1, 'mm', 'hauteur des repères U, V, W'),
        'y_rp': d('y_f0 + r_fil + 0.45 + h_rp', 'mm', 'place de ces repères'),
        'y_fr': d('y_f0 + pli_f + 0.2', 'mm', 'frettage des fils de phase'),
        'r_lig': d(0.2, 'mm', 'rayon du cordon de frettage'),
        'L_fu': d(4.2, 'mm', 'contacts sertis : longueur du fût'),
        'e_fu': d(0.2, 'mm', 'contacts sertis : épaisseur du fût'),
        'y_f0': d(20.5, 'mm', 'départ des fils de phase sur la carte'),
        'h_fil': d(1.7, 'mm', 'hauteur de l\'axe des fils au-dessus de la carte'),
        'z_fil': d('z_cx1 + h_fil', 'mm', 'les trois fils de phase sortent à cette hauteur, sous l\'embase de puissance'),
        'r_fil': d(0.75, 'mm', 'rayon des fils de phase isolés'),
        'p_fil': d(2.6, 'mm', 'entraxe des fils de phase'),
        'pli_f': d(1.4, 'mm', 'rayon de pliage des fils'),
        'h_ff': d(3.2, 'mm', 'hauteur de la fenêtre des fils de phase'),
        'ch_a': d(0.5, 'mm', 'chanfreins de l\'arbre'),
        'ch_j': d(0.3, 'mm', 'arêtes cassées de la bride, des carters et des trous de fixation : usage courant (ISO 13715), non cotées par FANUC'),
        'e_fi': d(0.02, 'mm', 'filet entre deux corps empilés d\'une même pièce : ils ne partagent pas leurs arêtes (maillage fermé)'),
        'e_jl': d(0.9, 'mm', 'joint à lèvre : épaisseur de l\'armature et des lèvres'),
        'e_jx': d(0.8, 'mm', 'largeur d\'une empreinte cruciforme ; arrondi des coins de la plaque'),
        # ----- plaque signalétique (texte : exemple de plaque du manuel, F8 p. 88 ; format déduit) -----
        'e_et': d(0.2, 'mm', 'épaisseur de la plaque (feuille collée)'),
        'e_tx': d(0.03, 'mm', 'épaisseur dessinée de l\'encre : la plus mince que la profondeur d\'image distingue encore à deux mètres'),
        'ep_fl': d(0.14, 'mm', 'épaisseur des filets imprimés'),
        'm_et': d(0.8, 'mm', 'marge de la plaque'),
        'x_tx': d('2 * m_et - L_et / 2', 'mm', 'marge gauche des textes'),
        'h_t1': d(2.1, 'mm', 'hauteur du nom FANUC'),
        'w_t1': d(10.6, 'mm', 'largeur du nom FANUC'),
        'h_t2': d(1.35, 'mm', 'hauteur du modèle et de la référence'),
        'h_t3': d(0.95, 'mm', 'hauteur des petites lignes'),
        'w_mj': d(8.7, 'mm', 'largeur de MADE IN JAPAN, calé à droite'),
        'x_t2': d('x_tx + 5 * h_t3', 'mm', 'début du modèle, de la référence et du numéro'),
        'j_tx': d(0.42, 'mm', 'intervalle entre deux lignes'),
        'y_t8': d('m_et + ep_fl + j_tx / 2 - l_et / 2', 'mm', 'ligne de base de la dernière ligne'),
        'y_f2t': d('y_t8 + h_t3 + j_tx / 2', 'mm', 'filet du bas'),
        'y_t7': d('y_f2t + ep_fl + j_tx / 2', 'mm', 'ligne de la classe d\'isolation et de l\'indice de protection'),
        'y_t6': d('y_t7 + h_t3 + j_tx', 'mm', 'ligne de la puissance, du couple et de la vitesse'),
        'y_t5': d('y_t6 + h_t3 + j_tx', 'mm', 'ligne du numéro de série'),
        'y_t4': d('y_t5 + h_t3 + j_tx', 'mm', 'ligne TYPE (référence du moteur)'),
        'y_t3': d('y_t4 + h_t2 + j_tx', 'mm', 'ligne MODEL (modèle du moteur)'),
        'y_t1': d('l_et / 2 - m_et - ep_fl - j_tx / 2 - h_t1', 'mm', 'première ligne'),
        'y_f1t': d('y_t1 - j_tx / 2 - ep_fl', 'mm', 'filet du haut'),
        'm_qr': d(0.4, 'mm', 'côté d\'un module du code 2D'),
        'x_qr': d(f'-x_tx - {ent(14)} * m_qr', 'mm', 'code 2D : bord gauche (14 modules)'),
        'y_qr': d(f'(y_f1t + y_f2t + ep_fl - {ent(14)} * m_qr) / 2', 'mm', 'code 2D : bord bas, à mi-hauteur entre les filets'),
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
        'z_cp': d('z_pcb + e_pcb', 'mm', 'face des composants de la carte'),
        'M_ve': d(2, 'mm', 'vis de la carte : M2'),
        'L_ve': d(5, 'mm', 'leur longueur'),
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
            'p_fb': d('(r_bo - r_bi - 2 * j_b) / (2 * (2 * (2 * 1 + 0) + 1) + 0)', 'mm', 'pas des dix spires visibles de la bobine'),
            'k_u1': d(0.2, '-', 'spire arrondie : place de son épaule, en fraction du pas'),
            'k_h1': d(0.1, '-', 'spire arrondie : retrait de son épaule'),
            'k_h2': d(0.4, '-', 'spire arrondie : creux entre deux spires'),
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
    # trous de centre de l'arbre, forme A (60°) : taille courante pour le diamètre du bout d'arbre, DIN 332-1 / ISO 6411 ; ils ne sont pas cotés par FANUC
    ct = 'trou de centre à 60°, forme A (DIN 332-1, ISO 6411), taille courante pour ce diamètre d\'arbre ; non coté par FANUC : '
    (da, Da, ta), (dr, Dr, tr) = ((3.15, 6.7, 5), (1.6, 3.35, 2.6)) if v['bride'] == 60 else ((2, 4.25, 3.2), (1.25, 2.65, 2))
    C.update({'d_cta': d(da, 'mm', ct + 'avant-trou, bout avant'), 'D_cta': d(Da, 'mm', ct + 'entrée, bout avant'), 't_cta': d(ta, 'mm', ct + 'profondeur cylindrique, bout avant'),
              'd_ctr': d(dr, 'mm', ct + 'avant-trou, bout arrière'), 'D_ctr': d(Dr, 'mm', ct + 'entrée, bout arrière'), 't_ctr': d(tr, 'mm', ct + 'profondeur cylindrique, bout arrière')})
    # fenêtre fraisée dans le flanc des carters du moteur ouvert (pièces « _ecorche », de détail) : large au droit du stator et du frein, étroite entre les vis
    C.update({
        'z_fw0': d('e_b + 3', 'mm', 'fenêtre : début, derrière la bride'), 'z_fw1': d('p_vb + L_vb + 2' if v['bride'] == 60 else 'e_b + 3', 'mm', 'fenêtre : début de la partie large, après les vis de la bride'),
        'z_fw2': d('z_vc - L_vc - 2' if v['bride'] == 60 else 'z_cap - 4', 'mm', 'fenêtre : fin de la partie large, avant les vis du capot'), 'z_fw3': d('A - e_cap - 1', 'mm', 'fenêtre : fin, devant le fond du capot'),
        'r_fw': d(3, 'mm', 'fenêtre : rayon de la fraise dans les coins'), 'e_fw': d(0.2, 'mm', 'fenêtre : épaisseur de la peau de métal nu sur les tranches'),
        'y_fwe': d(10.5, 'mm', 'fenêtre : demi-largeur entre les vis'), 'y_fwb': d(21, 'mm', 'fenêtre : bord bas de la partie large'), 'y_fwh': d(21, 'mm', 'fenêtre : bord haut de la partie large'),
        'x_fw': d(16, 'mm', 'fenêtre : profondeur atteinte par la fraise, depuis l\'axe (parois seules)'),
    })
    # bouts de câble dessinés au départ des fiches (pièces de détail)
    C.update({
        'r_cbp': d(4.5, 'mm', 'câble de puissance : rayon de la gaine (quatre conducteurs)'), 'r_amp': d(1.15, 'mm', 'câble de puissance : rayon d\'un conducteur isolé'),
        'r_cbf': d(3.2, 'mm', 'câble du frein : rayon de la gaine (deux conducteurs)'), 'r_amf': d(0.95, 'mm', 'câble du frein : rayon d\'un conducteur isolé'),
        'r_cbc': d(3.3, 'mm', 'câble du codeur : rayon de la gaine'), 'r_amc': d(0.7, 'mm', 'câble du codeur : rayon d\'un conducteur isolé'),
        # câble posé : il sort droit de la fiche, passe une crosse, retombe et se couche sur la table (moteur couché, connecteurs en haut) ; courbures de 26 mm et plus, 3 à 5 diamètres
        'sx_cb': d(-1, '-', 'côté où tombent les câbles : à l\'opposé de la fenêtre des carters'), 'a_cb': d(36, 'mm', 'demi-largeur de la crosse'), 'h_cb': d(36, 'mm', 'hauteur de la crosse'),
        'm_cb': d(62, 'mm', 'tangente de la retombée, en haut'), 'q_cb': d(62, 'mm', 'tangente de la retombée, sur la table'), 'X_cb': d(140, 'mm', 'où le câble touche la table, depuis l\'axe'),
        'L_cb': d(63, 'mm', 'longueur couchée sur la table'), 'pli_cb': d(24, 'mm', 'rayon des raccords entre deux points de la courbe, sous sa plus petite courbure (32)'), 'd_cb': d(14, 'mm', 'écart de deux câbles couchés : ils ne restent pas parallèles'),
        'n_cb': d(12, '-', 'points par tronçon'), **{f't{k}_cb': d(f'({ent(k)}) / n_cb', '-', 'points de la courbe des câbles, répartis de 0 à 1') for k in range(1, 13)}, 'b_cb': d(3, '-', 'trois : courbe de Bézier cubique, pente à 60° des trous de centre'), 'c_cb': d(0.56, '-', 'tangente d\'un quart d\'ellipse, en fraction du demi-axe'),
        'L_am': d(8, 'mm', 'conducteurs dégainés'), 'L_cu': d(4, 'mm', 'cuivre dénudé'),
        'k_ev': d(1.6, '-', 'évasement des conducteurs au bout du câble'), 'k_ed': d(1.05, '-', 'écart de deux conducteurs jumeaux'), 'k_cu': d(0.62, '-', 'cuivre dans son isolant'),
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


def casse(contour, z0, z1, c0='ch_j', c1='ch_j', rond=True):
    """Prisme droit de z0 à z1 aux arêtes cassées : retraits c0 en bas et c1 en haut (None : arête vive). rond : quart de rond (carter moulé ou peint : sans pli, la
    lumière y glisse), sinon chanfrein à 45° (bride usinée). Entre deux carters, les deux arêtes dessinent le trait de joint."""
    pas = [f'radians(90 * {k} / {ent(3)})' for k in ('0', '1', '2')] if rond else ['0']
    haut = lambda c, t: f'{c} * (1 - cos({t}))'
    larg = lambda c, t: f'{c} * (1 - sin({t}))'
    bas = [[z0, 0]] if not c0 else [[f'{z0} + {haut(c0, t)}', larg(c0, t)] for t in pas] + [[f'{z0} + {c0}', 0]]
    fin = [[z1, 0]] if not c1 else [[f'{z1} - {c1}', 0]] + [[f'{z1} - {haut(c1, t)}', larg(c1, t)] for t in pas[::-1]]
    return {'abattu': {'contour': contour, 'couches': bas + fin}}


def casse_y(lx, lz, conge, y0, y1, zc, c):
    """Bloc lx × lz dressé le long de +y, de y0 à y1, à la cote zc : coins arrondis, arête du dessus en quart de rond."""
    return {'transformer': {'forme': casse(rect(f'-({lx}) / 2', f'({lx}) / 2', f'-({lz}) / 2', f'({lz}) / 2', conge), y0, y1, None, c),
                            'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, zc]}}


def rondes(P):
    """Surfaces de révolution vues de près : au moins ce nombre de côtés (doublé sur le site), sans quoi la silhouette d'un petit diamètre montre ses facettes
    alors que l'écart de corde est tenu (un arbre de 9 à 0,012 mm près n'a que 43 côtés)."""
    rev = ('revolution',)
    N = {'arbre': (48, rev), 'centrage': (72, rev), 'bride_epaulement': (60, rev), 'joint_arbre': (48, rev), 'bride': (28, ('trou',)), 'connecteur_codeur': (48, rev),
         'fiche_codeur': (48, rev), 'cable_manchon': (32, rev)}

    def pose(o, n, formes):
        for k, x in o.items() if isinstance(o, dict) else enumerate(o) if isinstance(o, list) else ():
            if k in formes and isinstance(x, dict):
                x.setdefault('segments', n)
            pose(x, n, formes)
    for p in P:
        if p['nom'] in N:
            pose(p['construction'], *N[p['nom']])
    return P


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


def avec_filets(F, *noms):
    """Vis visibles robot fermé : la pièce garde la tête et un noyau lisse (toutes les machines) ; ses filets et le marquage de classe font une pièce de
    détail, « <nom>_filets », lue avec les organes internes. F : fiche complète."""
    import copy

    def partie(o, quoi):
        for v in o.values() if isinstance(o, dict) else o if isinstance(o, list) else ():
            partie(v, quoi)
        if isinstance(o, dict):
            for a in ('vis', 'vis_iso4762', 'vis_iso7045'):
                if isinstance(o.get(a), dict):
                    o[a]['partie'] = quoi
                    o[a].pop('filet', None)
    for nom in noms:
        i, p = next((i, p) for i, p in enumerate(F['pieces']) if p['nom'] == nom)
        q = dict(copy.deepcopy(p), nom=nom + '_filets', role=p['role'] + ' : filets et marquage', detail=True)
        partie(p['construction'], 'corps')
        partie(q['construction'], 'filets')
        F['pieces'].insert(i + 1, q)
        for e in F['sous_ensembles']:
            if nom in e['pieces']:
                e['pieces'].insert(e['pieces'].index(nom) + 1, q['nom'])
        if 'masse' in F['controle']:
            F['controle']['masse']['exclure'] = [*F['controle']['masse'].get('exclure', []), q['nom']]
        cs = F['controle'].setdefault('contacts_serres', [])
        cs += [[q['nom'] if x == nom else x for x in c] for c in cs if nom in c] + [[nom, q['nom']]]


def flasques(pref, grp, d_, D_, B_, Dw_, z0):
    """Les deux flasques d'un roulement ZZ : tôle emboutie sertie dans la bague extérieure, à un jeu de la bague intérieure."""
    dm = f'({d_} + {D_}) / 2 / 2'
    ris, ros = f'{dm} - k_ep * {Dw_}', f'{dm} + k_ep * {Dw_}'
    P = []
    for nom, z in (('avant', lambda t: f'({z0}) + ({t})'), ('arriere', lambda t: f'({z0}) + {B_} - ({t})')):
        profil = [[f'{ris} + ch_r / 2', 'ch_r / 2'], [f'{ros} - ch_r', 'ch_r / 2'], [f'{ros} - ch_r / 2', 'ch_r'], [ros, 'ch_r'], [ros, '2 * ch_r'], [f'{ros} - ch_r', '2 * ch_r'],
                  [f'{ros} - (1 + 1 / 2) * ch_r', '(1 + 1 / 2) * ch_r'], [f'{ris} + ch_r / 2', '(1 + 1 / 2) * ch_r']]
        P.append({'nom': f'{pref}_flasque_{nom}', 'groupe': grp, 'matiere': 'acier', 'matiere_source': {'deduite': 'roulement graissé à vie, à deux flasques (ZZ) en tôle emboutie'},
                  'role': f'roulement : flasque {nom.replace("arriere", "arrière")}, qui garde la graisse', 'animation': 'fixe', 'fiche': 'roulement_billes', 'detail': True,
                  'construction': [{'revolution': {'profil': [[r, z(t)] for r, t in (profil if nom == 'avant' else profil[::-1])]}}]})
    return P


def bride60():
    """Bride □60 : carré c_b, coins abattus sur le cercle r_coin."""
    a = 'degrees(acos(c_b / 2 / r_coin))'
    return {'repete': {'motif': [{'arc': {'centre': [0, 0], 'rayon': 'r_coin', 'de': a, 'a': f'90 - {a}'}}], 'nombre': 'n_t'}}


def corps60():
    """Corps □60 derrière la bride : une encoche d'équerre à chaque coin (la place des têtes des vis de fixation)."""
    return {'repete': {'motif': [['c_b / 2', 'y_en', {'conge': 'r_ca'}], ['y_en', 'y_en', {'conge': 'R_cc'}],
                                 ['y_en', 'c_b / 2', {'conge': 'r_ca'}]], 'nombre': 'n_t'}}


def passage(zc, h, y0):
    """Fenêtre de passage des fils dans la paroi, sous une embase (face +y)."""
    return {'boite': {'x': ['-w_fen / 2', 'w_fen / 2'], 'y': [y0, 'c_b / 2 + eps_o'], 'z': [f'{zc} - {h} / 2', f'{zc} + {h} / 2']}}


def embase(nom, zc, R, W, role):
    """Embase à quatre contacts (puissance, frein) sur la face +y : semelle, corps aux deux oreilles percées, bloc des alvéoles."""
    y = lambda k: f'c_b / 2 + {k}'
    alv = [rect(f'{sx}p_ct / 2 - c_ct / 2', f'{sx}p_ct / 2 + c_ct / 2', f'{zc} {sz} p_ct / 2 - c_ct / 2', f'{zc} {sz} p_ct / 2 + c_ct / 2')
           for sx in ('', '-') for sz in '+-']
    oreille = lambda a, b, dehors: {'polygone': [
        [a, f'{zc} - W_pw / 2', *([{'conge': 'r_pw'}] if dehors < 0 else [])], [b, f'{zc} - W_pw / 2', *([{'conge': 'r_pw'}] if dehors > 0 else [])],
        [b, f'{zc} + W_pw / 2', *([{'conge': 'r_pw'}] if dehors > 0 else [])], [a, f'{zc} + W_pw / 2', *([{'conge': 'r_pw'}] if dehors < 0 else [])]]}
    trous = lambda x: [{'cercle': {'r': 'd_gl / 2', 'centre': [x, f'{zc} {s} e_gl / 2'], 'n': 12}} for s in '+-']
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'boîtier de connecteur en thermoplastique noir (F2, p. 2 : connecteurs noirs ; Molex 55619-0401, F8 p. 77)'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': 'connecteur', 'carter': True,
            'construction': [{'fusion': [
                casse_y('L_em', W, 'r_em', 'c_b / 2', y('e_em'), zc, 'e_sh'),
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


def moletee(r, n, y0, y1, zc, r_i=None):
    """Écrou à stries droites dressé le long de +y : n stries à sommet plat, profondes de p_st ; r_i : alésage."""
    p = f'radians(360 / {n})'
    pts = [[f'({r}{c}) * cos({k} * {p})', f'({r}{c}) * sin({k} * {p})'] for c, k in (('', 0), ('', '1 / 2'), (' - p_st', 'k_s1'), (' - p_st', 'k_s2'))]
    return {'transformer': {'forme': bloc([{'repete': {'motif': pts, 'nombre': n}}] + ([{'cercle': {'r': r_i, 'n': 72}}] if r_i else []), y0, y1), 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, zc]}}


def carre4(sx, sz, zc, c):
    """Carré de côté c autour d'un des quatre contacts d'une fiche ou d'une embase."""
    return rect(f'{sx}p_ct / 2 - {c} / 2', f'{sx}p_ct / 2 + {c} / 2', f'{zc} {sz} p_ct / 2 - {c} / 2', f'{zc} {sz} p_ct / 2 + {c} / 2')


def contacts_fiches(droites):
    """Contacts femelles au fond des logements des fiches : douilles carrées des fiches droites, douilles rondes de la fiche du codeur (déduits des broches des embases)."""
    f = [bloc([carre4(sx, sz, zc, '(a_br + 2 * e_dc)'), carre4(sx, sz, zc, 'a_br')], f'{R0} + 2 * e_jc', f'y_f1 + ({R0} - R_pw) - e_jc - e_fi', 'y')
         for zc, R0 in droites for sx in ('', '-') for sz in '+-']
    f += [{'transformer': {'forme': bloc([{'cercle': {'r': 'd_px / 2 + e_dc - e_fi', 'centre': [x, y], 'n': 12}}, {'cercle': {'r': 'd_px / 2', 'centre': [x, y], 'n': 12}}],
                                         'R_cod + e_jc + e_sh', 'y_ml - e_sh - e_fi'), 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}} for x, y in contacts_codeur()]
    return {'nom': 'fiche_contacts', 'groupe': 'servo', 'matiere': 'laiton', 'matiere_source': {'deduite': 'contacts en alliage de cuivre'},
            'role': 'contacts femelles des fiches de câble (au fond de leurs logements)', 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'servo_fiche', 'detail': True,
            'construction': [{'fusion': f}]}


def contacts_codeur():
    """Centres des dix contacts du connecteur du codeur (3 + 4 + 3, F8 p. 84)."""
    return [(x, y) for y, L in (('p_py', ('-p_px', '0', 'p_px')), ('0', ('-p_px - p_px / 2', '-p_px / 2', 'p_px / 2', 'p_px + p_px / 2')), ('-p_py', ('-p_px', '0', 'p_px'))) for x in L]


def fiche_droite(nom, zc, R0, R1, role, r_c):
    """Fiche droite à quatre contacts engagée (F8, p. 192) : corps rectangulaire, col carré, écrou strié du serre-câble et son joint, de R0 à R1 le long de +y."""
    dy = f'({R0} - R_pw)'
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'fiche de câble du commerce (F8, p. 192) : corps en thermoplastique noir'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'servo_fiche',
            'construction': [{'fusion': [
                # face d'accouplement creuse : elle coiffe le bloc des alvéoles de l'embase, le noyau aux quatre logements reste en retrait
                bloc([rect('-L_cx / 2', 'L_cx / 2', f'{zc} - W_pw / 2', f'{zc} + W_pw / 2', 'r_pw'),
                      rect('-(c_mi + e_sh) / 2', '(c_mi + e_sh) / 2', f'{zc} - (c_mi + e_sh) / 2', f'{zc} + (c_mi + e_sh) / 2')], R0, f'y_f1 + {dy} - e_jc', 'y'),
                bloc([rect('e_jc - c_mi / 2', 'c_mi / 2 - e_jc', f'{zc} - c_mi / 2 + e_jc', f'{zc} + c_mi / 2 - e_jc')]
                     + [carre4(sx, sz, zc, 'c_ct') for sx in ('', '-') for sz in '+-'], f'{R0} + e_jc', f'y_f1 + {dy} - e_jc', 'y'),
                casse_y('L_cx', 'W_pw', 'r_pw', f'y_f1 + {dy} - e_jc + e_fi', f'y_f1 + {dy}', zc, 'e_sh'),
                casse_y('c_f2', 'c_f2', 'r_pw', f'y_f1 + {dy} + e_fi', f'y_f2 + {dy}', zc, 'e_sh'),
                debout([[0, f'y_f2 + {dy} + e_fi'], ['r_f3 - 2 * e_jc', f'y_f2 + {dy} + e_fi'], ['r_f3 - 2 * e_jc', f'y_f2 + {dy} + e_jc'], [0, f'y_f2 + {dy} + e_jc']], zc),
                moletee('r_f3', 'n_st', f'y_f2 + {dy} + e_jc + e_fi', f'{R1} - 2 * e_jc', zc),
                debout([[0, f'{R1} - 2 * e_jc + e_fi'], ['r_f3 - p_st', f'{R1} - 2 * e_jc + e_fi'], ['r_f3 - p_st', f'{R1} - e_jc', {'conge': 'e_sh'}], [f'{r_c} + e_jc', f'{R1} - e_jc'],
                        [f'{r_c} + e_jc', R1, {'conge': 'e_sh'}], [0, R1]], zc)]}]}


def vis_fiches(zcs):
    """Vis de verrouillage des fiches droites (deux par fiche, en diagonale : F8, p. 77), têtes sur l'épaule du corps."""
    return {'nom': 'vis_fiche', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'vis cruciformes à tête bombée, acier zingué'},
            'role': 'vis M{M_v} des fiches de câble (deux par fiche, en diagonale)', 'animation': 'fixe', 'eclate': [0, 3.0], 'fiche': 'servo_fiche', 'detail': True,
            'construction': [{'fusion': [{'transformer': {'forme': {'vis': {'norme': 'vis_iso7045', 'd': 'M_v', 'L': 'L_vf', 'dk': 'd_vx', 'k': 'k_vx'}},
                                                          'rotation': [{'axe': 'z', 'angle': '2 * a_t + r_dkv' if s else 'a_t'}, {'axe': 'x', 'angle': 90}],
                                                          'translation': [f'{s}(L_cx - l_lob) / 2', f'y_f1 + ({R0} - R_pw)', f'{zc} {s or "+"} e_gl / 2']}}
                                         for zc, R0 in zcs for s in ('', '-')]}]}


def fiche_codeur():
    """Fiche ronde du codeur engagée (F8, p. 192) : écrou moleté, bague, corps, écrou strié du serre-câble, manchon."""
    return {'nom': 'fiche_codeur', 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'fiche de câble du commerce (F8, p. 192) : corps en thermoplastique noir'},
            'role': 'fiche de câble du codeur engagée (écrou moleté ; F8, p. 192)', 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'servo_fiche',
            'construction': [{'fusion': [
                debout([['r_vm - p_st - e_jc', 'R_cod'], ['r_vm - p_st', 'R_cod', {'chanfrein': 'ch_r'}], ['r_vm - p_st', 'R_cod + e_jc'], ['r_vm - p_st - e_jc', 'R_cod + e_jc']], 'B'),
                moletee('r_vm', 'n_ml', 'R_cod + e_jc + e_fi', 'y_ml - e_sh', 'B', 'r_vm - p_st - e_jc'),
                # noyau isolant en retrait dans l'écrou : dix logements et la rainure du détrompeur
                {'transformer': {'forme': bloc([{'polygone': [{'arc': {'centre': [0, 0], 'rayon': 'r_noy', 'de': '90 + a_dt', 'a': '360 + 90 - a_dt', 'pas': 10}},
                                                              ['r_noy * sin(radians(a_dt))', 'r_noy - e_jc'], ['-r_noy * sin(radians(a_dt))', 'r_noy - e_jc']]}]
                                               + [{'cercle': {'r': 'd_px / 2 + e_dc', 'centre': [x, y], 'n': 12}} for x, y in contacts_codeur()], 'R_cod + e_jc', 'y_ml - e_sh'),
                                 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}},
                debout([[0, 'y_ml - e_sh + e_fi'], ['r_vm - p_st', 'y_ml - e_sh + e_fi'], ['r_vm - p_st', 'y_ml'], ['D_cod / 2', 'y_ml'], ['D_cod / 2', 'y_ml + e_sh'],
                        ['D_fcod / 2', 'y_ml + e_sh', {'chanfrein': 'e_sh'}], ['D_fcod / 2', 'y_bg', {'chanfrein': 'e_sh'}],
                        ['r_fcb', 'y_bg'], ['r_fcb', 'y_gg', {'conge': 'e_sh'}], ['r_fcb - e_jc', 'y_gg'], ['r_fcb - e_jc', 'y_ec'], [0, 'y_ec']], 'B'),
                moletee('r_fce', 'n_st', 'y_ec + e_fi', 'y_ef - e_jc', 'B'),
                debout([[0, 'y_ef - e_jc + e_fi'], ['r_fce - p_st', 'y_ef - e_jc + e_fi'], ['r_fce - p_st', 'y_ef', {'conge': 'e_sh'}], ['r_scl', 'y_ef'],
                        ['r_scl', 'R_fcod - 2 * e_jc'], ['r_cbc + e_jc', 'R_fcod', {'conge': 'e_sh'}], [0, 'R_fcod']], 'B')]}]}


# conducteurs des câbles : (rayon de la gaine, rayon d'un conducteur, couleurs)
COULEURS = {'gaine_rouge': 'rouge', 'gaine_blanche': 'blanc', 'caoutchouc': 'noir', 'gaine_verte': 'vert', 'gaine_bleue': 'bleu'}
CABLES = {'puissance': ('r_cbp', 'r_amp', ('gaine_rouge', 'gaine_blanche', 'caoutchouc', 'gaine_verte')), 'frein': ('r_cbf', 'r_amf', ('gaine_rouge', 'caoutchouc')),
          'codeur': ('r_cbc', 'r_amc', ('gaine_rouge', 'caoutchouc', 'gaine_blanche', 'gaine_bleue'))}


def conducteurs(ra, couleurs, pose, ames, cuivre, pli='pli_cb / 2'):
    """Bout de câble : conducteurs de rayon ra autour de l'axe z, évasés au-delà de la gaine, cuivre dénudé ; « pose » les amène au bout du câble. Range les formes par matière."""
    rho = f'{ra} * {"sqrt(2)" if len(couleurs) > 2 else "k_ed"}'
    for k, m in enumerate(couleurs):
        a = f'radians({ent(k)} * 360 / {ent(len(couleurs))} + a_t)'
        c, t = f'({rho}) * cos({a})', f'({rho}) * sin({a})'
        bout = [f'{c} * k_ev', f'{t} * k_ev', 'L_am']
        ames.setdefault(m, []).append({'transformer': {'forme': {'tube': {'chemin': [[c, t, '-e_jc'], [c, t, 'L_am / 2 / 2'], bout], 'r': ra, 'pli': pli, 'segments_section': 8, 'pas': 3}}, **pose}})
        cuivre.append({'transformer': {'forme': {'tube': {'chemin': [bout, [f'{c} * (k_ev + (k_ev - 1) / 2)', f'{t} * (k_ev + (k_ev - 1) / 2)', 'L_am + L_cu']],
                                                          'r': f'{ra} * k_cu', 'segments_section': 8}}, **pose}})


def cables(places):
    """Câbles des fiches ou des presse-étoupes, posés comme sur une table (y = −c_b / 2) : crosse, retombée, bout couché coupé d'équerre, conducteurs dégainés, cuivre dénudé.
    places : [(câble, cote z, cote y du départ, écart du bout le long du moteur)]. Pièces de détail : elles ne sont jamais lues dans l'atelier, où le câble du robot est ailleurs."""
    gaines, ames, cuivre = [], {}, []

    def bezier(p0, p1, p2, p3, n0):
        """Points n0 à n_cb (12) d'une cubique, coordonnée par coordonnée."""
        L = []
        for k in range(n0, 13):
            t = f't{k}_cb'
            L.append([a if a == b == c == e else f'(1 - {t}) ** 2 * ((1 - {t}) * ({a}) + b_cb * {t} * ({b})) + ({t}) ** 2 * (b_cb * (1 - {t}) * ({c}) + {t} * ({e}))' for a, b, c, e in zip(p0, p1, p2, p3)])
        return L
    for nom, zc, y0, dz in places:
        rc, ra, couleurs = CABLES[nom]
        yh, yt, z1 = f'{y0} + h_cb', f'{rc} - c_b / 2', f'{zc} + ({dz}) * d_cb'
        x = lambda e: f'sx_cb * ({e})'
        P = [[0, f'{y0} - e_jc', zc]]
        P += bezier([0, y0, zc], [0, f'{y0} + c_cb * h_cb', zc], [x('a_cb - c_cb * a_cb'), yh, zc], [x('a_cb'), yh, zc], 1)
        P += bezier([x('a_cb'), yh, zc], [x('a_cb + m_cb'), yh, zc], [x('X_cb - q_cb'), yt, zc], [x('X_cb'), yt, zc], 1)
        P += bezier([x('X_cb'), yt, zc], [x('X_cb + L_cb / 2'), yt, zc], [x('X_cb + L_cb / 2'), yt, z1], [x('X_cb + L_cb'), yt, z1], 2)
        gaines.append({'tube': {'chemin': P, 'r': rc, 'pli': 'pli_cb', 'segments_section': 14, 'pas': 1}})
        conducteurs(ra, couleurs, {'rotation': [{'axe': 'y', 'angle': 'sx_cb * 90'}], 'translation': [x('X_cb + L_cb'), yt, z1]}, ames, cuivre, 'L_am')
    commun = {'groupe': 'servo', 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'cable', 'detail': True}
    P = [{'nom': 'cable_gaine', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': 'gaine de câble souple noire'}, **commun,
          'role': 'câbles du robot, coupés à quelques centimètres du moteur (' + ', '.join(n for n, *_ in places) + ')', 'construction': [{'fusion': gaines}]}]
    P += [{'nom': f'cable_ame_{COULEURS[m]}', 'matiere': m, 'matiere_source': {'deduite': 'conducteur isolé ; couleurs non publiées par FANUC'}, **commun,
           'role': f'conducteurs des câbles ({COULEURS[m]})', 'construction': [{'fusion': f}]} for m, f in ames.items()]
    return P + [{'nom': 'cable_cuivre', 'matiere': 'cuivre', 'matiere_source': {'deduite': 'brins de cuivre dénudés'}, **commun, 'role': 'conducteurs dénudés au bout des câbles',
                 'construction': [{'fusion': cuivre}]}]


def code_2d(texte, n=14):
    """Motif d'un code 2D de n × n modules : bord plein à gauche et en bas, pointillé en haut et à droite (repères d'un Data Matrix, ISO/IEC 16022) ; l'intérieur est un
    tirage tiré du texte, sans contenu lisible : FANUC ne publie pas ce que porte le code de ses plaques."""
    import hashlib
    b = ''.join(f'{x:08b}' for x in hashlib.sha256(texte.encode()).digest())
    return [''.join('1' if i == 0 or j == n - 1 or j == 0 and i % 2 == 0 or i == n - 1 and j % 2 else '0' if j == 0 or i == n - 1 else b[(j - 1) * (n - 2) + i - 1]
                    for i in range(n)) for j in range(n)]


def etiquette(plan, z_face, v):
    """Plaque signalétique : feuille jaune collée, filets, textes et code 2D en noir. plan : rotation puis translation du plan du texte
    (x à droite, y en haut, z sortant) à sa place sur le moteur. L'encre est mate et mince : ses tranches ne se voient pas. Ce n'est pas une pièce de détail : sans
    elle, la plaque serait un carré jaune vide dans l'écorché."""
    place = lambda f: {'transformer': {'forme': f, **plan}}
    ligne = lambda t, h, y, x='x_tx', **k: {'texte': {'t': t, 'h': h, 'z': ['e_et', 'e_et + e_tx'], 'place': [x, y], **k}}
    code = code_2d(v['spec'][:9])
    mod = []
    for j, l in enumerate(code):
        i = 0
        while i < len(l):
            n = len(l[i:]) - len(l[i:].lstrip('1'))
            if n:
                mod.append({'boite': {'x': [f'x_qr + {ent(i)} * m_qr', f'x_qr + {ent(i + n)} * m_qr'],
                                      'y': [f'y_qr + {ent(len(code) - 1 - j)} * m_qr + e_fi / 2', f'y_qr + {ent(len(code) - j)} * m_qr'], 'z': ['e_et', 'e_et + e_tx']}})
            i += n or 1
    trait = lambda x0, x1, y: {'boite': {'x': [x0, x1], 'y': [y, f'{y} + ep_fl'], 'z': ['e_et', 'e_et + e_tx']}}
    cadre = lambda m: rect(f'{m} - L_et / 2', f'L_et / 2 - ({m})', f'{m} - l_et / 2', f'l_et / 2 - ({m})', 'e_jx / 2')
    commun = {'groupe': 'servo', 'animation': 'fixe', 'eclate': [0, 1.4], 'fiche': 'servo_plaque', 'carter': True}
    puiss = f'{v["Pr"]} kW  ' if 'Pr' in v else ''
    return [
        {'nom': 'plaque', 'matiere': 'etiquette', **commun,
         'matiere_source': {'source': F2, 'ou': 'p. 2 et 5 : plaque jaune, près de la bride, du côté des connecteurs'},
         'role': 'plaque signalétique (place et couleur : brochure FANUC ; format déduit)',
         'construction': [place(bloc([rect('-L_et / 2', 'L_et / 2', '-l_et / 2', 'l_et / 2', 'e_jx')], 0, 'e_et'))]},
        {'nom': 'plaque_texte', 'matiere': 'encre_mate', **commun,
         'matiere_source': {'deduite': 'impression noire ; mentions de l\'exemple de plaque du manuel (F8, p. 88 : TYPE, NO., FANUC CORPORATION, MADE IN JAPAN), puissance, couple et vitesse '
                                       'de la fiche technique, classe F et IP65 (II-2.1, p. 110) ; ce sont les rubriques que l\'IEC 60034-1 (article 10) demande ; numéro de série laissé vide ; '
                                       'disposition déduite'},
         'role': 'plaque signalétique : AC SERVO MOTOR, MODEL {t_mod}, TYPE {t_ref}'.replace('{t_mod}', nom_modele(v)).replace('{t_ref}', v['spec'][:9]),
         'construction': [place({'fusion': [bloc([cadre('m_et / 2'), cadre('m_et / 2 + ep_fl')], 'e_et', 'e_et + e_tx'),
                                            ligne('FANUC', 'h_t1', 'y_t1', largeur='w_t1', gras=True), ligne('AC SERVO MOTOR', 'h_t3', 'y_t1', 'x_tx + w_t1 + 2 * m_et'),
                                            trait('x_tx', '-x_tx', 'y_f1t'),
                                            ligne('MODEL', 'h_t3', 'y_t3'), ligne(nom_modele(v), 'h_t2', 'y_t3', 'x_t2', gras=True),
                                            ligne('TYPE', 'h_t3', 'y_t4'), ligne(v['spec'][:9], 'h_t2', 'y_t4', 'x_t2', gras=True),
                                            ligne('NO.', 'h_t3', 'y_t5'), trait('x_t2', 'x_qr - m_et', 'y_t5'),
                                            ligne(f'{puiss}{v["Ts"]} Nm  5000/min', 'h_t3', 'y_t6'), ligne('INSUL. CLASS F  IP65', 'h_t3', 'y_t7'),
                                            trait('x_tx', '-x_tx', 'y_f2t'),
                                            ligne('FANUC CORPORATION', 'h_t3', 'y_t8'), ligne('MADE IN JAPAN', 'h_t3', 'y_t8', '-x_tx - w_mj', largeur='w_mj')] + mod})]},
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
                  casse(bride60(), 0, 'e_b', rond=False),
                  {'unir': [{'revolution': {'profil': [['D_ra / 2', 'e_b / 2'], ['D_ra / 2 + e_moy', 'e_b / 2'], ['D_ra / 2 + e_moy', 'z_bav'],
                                                       ['D_ra / 2', 'z_bav']]}}]},
                  {'percer': [{'revolution': {'profil': [[0, '-eps_o'], ['r_sh', '-eps_o'], ['r_sh', 'e_sh'], ['D_ra / 2', 'e_sh'],
                                                         ['D_ra / 2', 'z_bav + eps_o'], [0, 'z_bav + eps_o']]}},
                              {'motif': {'forme': {'trou': {'d': 'd_t', 'z': [0, 'e_b'], 'chanfrein_bas': 'ch_j', 'chanfrein_haut': 'ch_j'}}, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': 'a_t',
                                         'tourner': False}}]
                             + [bloc([{'polygone': [pt(sx, 1, 'c_b / 2 + eps_o', f'{sy}y_vb - r_pv'), pt(sx, 1, 'c_b / 2 + eps_o', f'{sy}y_vb + r_pv'),
                                                    pt(sx, 1, 'x_vb', f'{sy}y_vb + r_pv'),
                                                    {'arc': {'centre': pt(sx, 1, 'x_vb', f'{sy}y_vb'), 'rayon': 'r_pv', 'de': 90, 'a': '360 - 90' if sx > 0 else -90}},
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
              'construction': [casse(corps60(), 'z_st0', 'z_st1'),
                               {'percer': [{'revolution': {'profil': [[0, 'z_st0 - eps_o'], ['r_epc', 'z_st0 - eps_o'], ['r_epc', 'z_fer0'],
                                                                      ['R_al', 'z_fer0'], ['R_al', 'z_st1 + eps_o'], [0, 'z_st1 + eps_o']]}},
                                           passage('z_fil', 'h_ff', 'r_epc')] + tar('z_vc - L_vc - e_sh', 'z_st1', 'x_vc', 'y_vc')
                                + ([] if fr else tar('e_b', 'p_vb + L_vb + e_sh', 'x_vb', 'y_vb'))}]})
    if fr:
        P.append({'nom': 'frein_carter', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': {'deduite': peint},
                  'role': 'carter du frein (tranche de {L_frein} derrière la bride, fig. 3(e)) : sa lèvre est la contre-face des garnitures',
                  'animation': 'fixe', 'eclate': [-0.5, 1.0], 'fiche': 'servo_carter', 'carter': True,
                  'construction': [casse(corps60(), 'z_fr0', 'z_fr1'),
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
              'construction': [bloc([corps60(), {'cercle': {'r': 'R_al'}}] + [{'cercle': {'r': 'd_pvt / 2', 'centre': list(c), 'n': 12}} for c in quatre('x_vc', 'y_vc')],
                                    'z_st1', 'z_cp0')]})
    cartouche = rect('-L_pl / 2', 'L_pl / 2', 'y_pl - l_pl / 2', 'y_pl + l_pl / 2', 'r_pl')
    cavite = {'repete': {'motif': [['y_ci', '-l_ci'], ['y_ci', 'l_ci'], {'arc': {'centre': [0, 0], 'rayon': 'R_ci', 'de': 'a_ci', 'a': '90 - a_ci'}}], 'nombre': ent(4)}}
    arete = {'polygone': [['c_b / 2 + eps_o', 'A - r_ar'], ['c_b / 2 + eps_o', 'A + eps_o'], ['c_b / 2 - r_ar', 'A + eps_o'],
                          {'arc': {'centre': ['c_b / 2 - r_ar', 'A - r_ar'], 'rayon': 'r_ar', 'de': '90 - a_fr', 'a': 'a_fr', 'pas': 4}}]}
    canal = lambda sx, sy: bloc([{'polygone': [pt(sx, sy, 'x_can', 'y_can', {'conge': 'r_can'}), pt(sx, sy, 'c_b / 2 + eps_o', 'y_can'),
                                               pt(sx, sy, 'c_b / 2 + eps_o', 'y_en + R_cc'), pt(sx, sy, 'x_can', 'y_en + R_cc')]}], 'z_vc', 'A + eps_o')
    P.append({'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'puce',
              'matiere_source': {'source': F1, 'ou': 'I-2.1.3, p. 11 : « Pulsecoder cover », plastique (PBT+PC)-GF(30)FR(17) ; noir : F2, p. 5'},
              'role': 'capot du codeur (plastique PBT+PC chargé de verre), tenu par 4 vis M3 au fond de ses canaux', 'animation': 'fixe', 'eclate': [3.2],
              'fiche': 'servo_capot', 'carter': True,
              'construction': [casse(corps60(), 'z_cp0', 'A', 'ch_j', None),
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
              'construction': [{'texte': {'t': 'FANUC', 'h': 'h_lg', 'z': ['A - e_pl', 'A'], 'centre': [0, 'y_pl'], 'largeur': 'L_lg', 'gras': True}}]})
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
                  debout([[0, 'c_b / 2 + e_pt / 2 + e_fi'], ['D_cod / 2', 'c_b / 2 + e_pt / 2 + e_fi'], ['D_cod / 2', 'R_cod', {'chanfrein': 'ch_r'}], ['D_cod / 2 - e_cc', 'R_cod'],
                          ['D_cod / 2 - e_cc', 'R_cod - p_cc'], [0, 'R_cod - p_cc']], 'B')]}]})
    P.append({'nom': 'broches_codeur', 'groupe': 'servo', 'matiere': 'laiton', 'matiere_source': {'deduite': 'contacts en alliage de cuivre'},
              'role': 'les 10 contacts du codeur (3 + 4 + 3, F8 p. 84)', 'animation': 'fixe', 'eclate': [3.2, 1.7], 'fiche': 'connecteur', 'detail': True,
              'construction': [{'transformer': {'forme': {'fusion': [
                  {'cylindre': {'r': 'd_px / 2', 'z': ['R_cod - p_cc', 'R_cod - ch_a'], 'centre': [x, y], 'segments': 6}} for x, y in contacts_codeur()]}, 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}}]})
    trous_vp = lambda dt, z0, z1: {'transformer': {'forme': {'fusion': [{'trou': {'d': dt, 'z': [z0, z1], 'centre': [x, y]}} for x, y in quatre('x_vp', 'z_vp')]},
                                                   'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, 'B']}}
    P[-2]['construction'].append({'percer': [trous_vp('d_pvt', 'c_b / 2 - e_pt / 2', 'c_b / 2 + e_pt / 2')]})
    next(p for p in P if p['nom'] == 'capot_codeur')['construction'][-1]['percer'].append(trous_vp('M_v - e_sh', 'c_b / 2 - e_pt / 2 - L_vp', 'c_b / 2'))
    P.append({'nom': 'vis_platine', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'vis cruciformes à tête bombée, acier zingué'},
              'role': 'vis cruciformes M{M_v} × {L_vp} de la platine du connecteur du codeur (4)', 'animation': 'fixe', 'eclate': [3.2, 2.0], 'fiche': 'servo_vis_capot',
              'construction': [{'vis_iso7045': {'d': 'M_v', 'L': 'L_vp', 'dk': 'd_vx', 'k': 'k_vx', 'z_appui': 0, 'sens': -1, 'centres': [list(c) for c in quatre('x_vp', 'z_vp')],
                                                'pose': {'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 'c_b / 2 + e_pt / 2', 'B']}}}]})
    if fr:
        P.append(embase('connecteur_frein', 'z_cfr', 'R_cfr', 'W_emf', 'embase du connecteur du frein (24 V c.c. ; fig. 3(e) ; Molex 55619-0401)'))
        P.append(broches('broches_frein', 'z_cfr', 'contacts du frein : 1 et 2 (bobine), 4 (terre) ; F8, p. 77'))
    P.append(fiche_droite('fiche_puissance', 'C', 'R_pw', 'R_fpw', 'fiche de câble de puissance engagée (droite, fig. 3(i))', 'r_cbp'))
    P.append(fiche_codeur())
    if fr:
        P.append(fiche_droite('fiche_frein', 'z_cfr', 'R_cfr', 'R_ffr', 'fiche de câble du frein engagée (fig. 3(i))', 'r_cbf'))
    droites = [('C', 'R_pw')] + ([('z_cfr', 'R_cfr')] if fr else [])
    P += [contacts_fiches(droites), vis_fiches(droites)]
    return P + cables([('puissance', 'C', 'R_fpw', '-1 / 2' if fr else '-1'), ('codeur', 'B', 'R_fcod', '0')] + ([('frein', 'z_cfr', 'R_ffr', '-1 - 1 / 2')] if fr else []))


def joint_levre(z0, z1, deduite):
    """Joint à lèvre (z0 : face, z1 : dos) : armature en U, lèvre d'étanchéité vers le moteur, lèvre anti-poussière vers l'extérieur."""
    a, b = 'd_a / 2', 'D_ep / 2'
    return {'nom': 'joint_arbre', 'groupe': 'servo', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': deduite},
            'role': 'joint à lèvre φ{D_ep} sur l\'arbre φ{d_a} : étanchéité IP65', 'animation': 'fixe', 'eclate': [-2.3], 'fiche': 'joint_levre',
            'construction': [{'revolution': {'profil': [
                [f'{a} + e_jl / 2', z0], [b, z0, {'chanfrein': 'ch_r'}], [b, z1], [f'{b} - e_jl', z1], [f'{b} - e_jl', f'{z0} + e_jl'], [f'{a} + e_jl + ch_r', f'{z0} + e_jl'],
                [f'{a} + e_jl', f'{z1} - e_jl / 2'], [f'{a} + e_jl / 2', f'{z1} - e_jl / 2'], [a, f'{z1} - e_jl - e_jl / 2'], [f'{a} + e_jl / 2', f'{z0} + e_jl'],
                [a, f'{z0} + e_jl / 2']]}}]}


def cosses(nom, xs, z, r, eclate, role):
    """Contacts sertis au bout des fils : fût pincé sur l'isolant, broche."""
    forme = lambda x: {'transformer': {'forme': {'revolution': {'profil': [
        [0, '-L_fu'], [f'{r} + e_fu', '-L_fu'], [f'{r} + e_fu', '-L_fu / 2 - e_fu'], [f'{r} * k_cu + e_fu', '-L_fu / 2 - e_fu'], [f'{r} * k_cu + e_fu', '-e_fu'], [f'{r} * k_cu', 0],
        [f'{r} * k_cu', 'L_fu / 2', {'chanfrein': 'e_fu'}], [0, 'L_fu / 2']], 'segments': 12}}, 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [x, 'c_b / 2', z]}}
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'laiton', 'matiere_source': {'deduite': 'contacts sertis en alliage de cuivre'}, 'role': role, 'animation': 'fixe',
            'eclate': eclate, 'fiche': 'servo_fils', 'detail': True, 'construction': [{'fusion': [forme(x) for x in xs]}]}


# Implantation des cartes du codeur (repère du moteur, prise vers +y) : déduite ; le schéma du « Pulsecoder » n'est pas publié. [boîtier, x, y, angle, repère, options]
CARTES = {
    60: ([['TQFP44', -13, -5.5, 0, 'U1', {'marque': ['ENC-B', '1843-02']}], ['SO8', 12.5, -7.5, 0, 'U2', {'marque': ['75176B', '1822']}], ['SO8', 12.5, 3.5, 0, 'U3', {'marque': ['75176B', '1822']}],
          ['TSSOP16', -10.5, 10.5, 270, 'U4', {'marque': ['HC590A']}], ['QUARTZ', -3, -13.5, 0, 'Y1', {'marque': ['16.000']}], ['TANTALE', 6, -13.5, 0, 'C1', {'marque': ['107A']}],
          ['SOT23', 3, -18, 0, 'Q1'], ['DIODE', -9, -16.5, 90, 'D1', {'marque': ['B0']}], ['C0603', -19.5, 7, 90, 'C2'], ['C0603', -16.5, 6, 90, 'C3'],
          ['R0603', -13.8, 5, 0, 'R1', {'marque': ['103']}], ['R0603', -6, -10.5, 0, 'R2', {'marque': ['472']}], ['C0603', -3, -9, 0, 'C4'], ['R0603', 18.5, -4, 90, 'R3', {'marque': ['121']}],
          ['R0603', 18.5, 0.5, 90, 'R4', {'marque': ['121']}], ['C0603', 18.5, 5, 90, 'C5'], ['C0805', 7.8, 8.6, 0, 'C6'], ['R0603', 3, -9.5, 0, 'R5', {'marque': ['103']}],
          ['R0603', -14.5, -16, 0, 'R6', {'marque': ['100']}], ['C0805', 11.5, 11.5, 90, 'C7'], ['R0603', 15, 10, 90, 'R7', {'marque': ['331']}], ['C0603', -3.5, -18.5, 0, 'C8'],
          ['R0603', 6.9, -17.6, 0, 'R8', {'marque': ['220']}], ['POINT', -17.5, 13, 0, 'TP1'], ['POINT', -15.5, 14.8, 0, 'TP2'], ['POINT', 20.5, -9.5, 0, 'TP3'], ['POINT', 18.8, -12.8, 0, 'TP4']],
         [{'t': 'ENC-B 01A', 'h': 1.4, 'centre': [-1.5, -21.2]}, {'t': '94V-0', 'h': 1.0, 'centre': [17.5, 12.8]}]),
    40: ([['TSSOP20', -8.9, -5.2, 0, 'U1', {'marque': ['ENC-S', '1843']}], ['SO8', 9.3, -3.6, 0, 'U2', {'marque': ['75176B', '1822']}], ['SO8', 9.3, 4.2, 0, 'U3', {'marque': ['75176B', '1822']}],
          ['QUARTZ', -1, -9.3, 0, 'Y1', {'marque': ['16.000']}], ['SOT23', -11.6, 4.4, 90, 'Q1'], ['C0603', -8.4, 8.8, 0, 'C1'], ['R0603', -7.6, 5.4, 0, 'R1', {'marque': ['103']}],
          ['C0603', -14.4, -5.6, 90, 'C2'], ['R0603', 4.7, -8.7, 90, 'R2', {'marque': ['472']}], ['R0603', -8.4, -10.6, 0, 'R3', {'marque': ['100']}],
          ['R0603', -4.4, -13.6, 0, 'R4', {'marque': ['331']}], ['C0603', 0.6, -13.6, 0, 'C3'], ['R0603', 14.6, 0.2, 90, 'R5', {'marque': ['121']}], ['C0805', 11, 9, 0, 'C4']],
         [{'t': 'ENC-S 01A', 'h': 1.0, 'centre': [0, 6.5]}]),
}


def circuits(v):
    """Cartes électroniques : codeur (carte ronde à méplat) et connexion du stator (anneau). Numérotation des bobines U, V, W, U… : 12 dents, 8 pôles."""
    arc = lambda r, de, a, n=None: [[f'({r}) * cos(radians({de + (a - de) * k / n}))', f'({r}) * sin(radians({de + (a - de) * k / n}))'] for k in range(n + 1)]
    pol = lambda r, a: [f'({r}) * cos(radians({a}))', f'({r}) * sin(radians({a}))']
    a_e = ('360 / n_en / 2', '180', '-360 / n_en / 2')
    comp, textes = CARTES[v['bride']]
    codeur = {'deduite': 'implantation d\'une petite carte de codeur : microcontrôleur, compteur, deux émetteurs-récepteurs RS-485, quartz, découplages ; aux cotes des boîtiers normalisés',
              'z': 'z_cp', 'e': 'e_pcb',
              'contours': [{'polygone': [{'arc': {'centre': [0, 0], 'rayon': 'r_pcb', 'de': '-90 + a_mp', 'a': 90}}, [0, 'r_pcb'], {'arc': {'centre': [0, 0], 'rayon': 'r_pcb', 'de': 90, 'a': '360 - 90 - a_mp'}}]},
                           {'cercle': {'r': 'r_cm'}}] + [{'cercle': {'r': 'M_ve / 2 + ch_r / 2', 'centre': pol('r_en', a), 'n': 12}} for a in a_e],
              'composants': comp + [['PRISE', 0, '(y_pr0 + y_pr1) / 2', 0, 'CN1', {'n': 4, 'pas': 'p_fc', 'L': 'a_pr', 'l': 'y_pr1 - y_pr0', 'h': 'h_pr'}]]
              + [['PLOT', *pol('r_en', a), 0, '', {'r': 'r_ve + 0.6', 'trou': 'M_ve / 2 + ch_r / 2'}] for a in a_e], 'textes': textes}
    # connexion : le neutre au bord intérieur ; une piste par phase, du côté d'un des trois fils ; la phase U est reliée en surface, V et W par des vias
    traces, vias, comp = [], [], []
    for k in range(24):
        a = 7.5 + 15 * k
        comp.append(['GOUTTE', *pol('r_dp', a), 0, '', {'r': 'r_sd', 'h': 'h_sd', 'fil': 'd_feb / 2'}])
        if k % 2 == 0:
            traces.append({'points': [pol('r_dp', a), pol('r_cx0 + w_an', a)], 'w': 'w_an'})
            continue
        ph = (k // 2) % 3
        if 63 < a < 117:                                                          # sous les fils de phase : liaison interne
            continue
        if ph == 0:
            traces.append({'points': [pol('r_dp', a), pol('r_an', a)], 'w': 'w_an'})
        else:
            vias += [pol('r_dp + r_sd + 0.35', a + 3), pol(f'r_an + {ph} * p_an', a)]
    traces.append({'points': arc('r_cx0 + w_an', 0, 180, 24), 'w': 'w_an'})
    traces.append({'points': arc('r_cx0 + w_an', 180, 360, 24), 'w': 'w_an'})
    for ph, (de, fin) in enumerate(((117, 423), (120, 420), (117, 423))):
        traces.append({'points': arc(f'r_an + {ph} * p_an', de, fin, 44), 'w': 'w_an'})
    for i, x in enumerate(('-p_fil', '0', 'p_fil')):
        comp.append(['GOUTTE', x, 'y_f0', 0, '', {'r': 'r_fil + 0.45', 'h': 'h_sd', 'fil': 'r_fil'}])
    traces += [{'points': [pol('r_an', 117), ['-p_fil', 'y_f0']], 'w': 'w_an'}, {'points': [pol('r_an + 2 * p_an', 63), ['p_fil', 'y_f0']], 'w': 'w_an'}]
    vias += [pol('r_an + p_an', 120), pol('r_an + p_an', 60)]
    connexion = {'deduite': 'étoile à point neutre : une piste circulaire par phase, une pour le neutre, deux soudures par bobine', 'z': 'z_cx1', 'e': 'e_cx', 'routage': False,
                 'contours': [{'cercle': {'r': 'r_cx1'}}, {'cercle': {'r': 'r_cx0'}}], 'composants': comp, 'traces': traces, 'vias': vias,
                 'textes': [{'t': t, 'h': 'h_rp', 'centre': [x, 'y_rp']} for t, x in (('U', '-p_fil'), ('V', 0), ('W', 'p_fil'))]}
    return {'codeur': codeur, 'connexion': connexion}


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
    for z, F in ((-1.2, flasques('roulement_avant', 'servo', 'd_ra', 'D_ra', 'B_ra', 'Dw_ra', 'e_sh')), (2.2, flasques('roulement_arriere', 'servo', 'd_rr', 'D_rr', 'B_rr', 'Dw_rr', 'z_rr0'))):
        F[0]['eclate'], F[1]['eclate'] = [z - 0.18], [z + 0.18]
        P += F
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
    # une bobine par dent : spires jointives ; l'encoche s'élargit vers la culasse, le bobinage aussi
    P.append({'nom': 'bobinage', 'groupe': 'servo', 'matiere': 'cuivre_emaille',
              'matiere_source': {'deduite': 'fil de cuivre émaillé (isolation classe F, II-2.1 p. 110)'},
              'role': 'bobinage triphasé concentré : une bobine autour de chaque dent (têtes courtes), deux côtés de bobine par encoche',
              'animation': 'fixe', 'eclate': [0, 0.45], 'fiche': 'bobinage',
              'construction': [{'motif': {'forme': {'bobine': {'x': ['x_b0', 'x_b1'], 'y': 'w_d / 2 + j_b', 'z': ['z_fer0 - e_iso', 'z_fer1 + e_iso'], 'r': 'r_ti', 'd_fil': 'd_feb', 'tete': 'k_tb',
                                                               'epaisseur': [['x_b0', 'e_bob'], ['x_bm', '(e_bob + e_bo2) / 2'], ['x_b1', 'e_bo2']]}}, 'nombre': 'Z_enc', 'depart': 'tau_e'}}]})
    P.append({'nom': 'bobinage_depart', 'groupe': 'servo', 'matiere': 'cuivre_emaille', 'matiere_source': {'deduite': 'bouts du fil émaillé des bobines'},
              'role': 'départs des bobines : deux fils par bobine, soudés sur la carte de connexion', 'animation': 'fixe', 'eclate': [0.8], 'fiche': 'servo_connexion', 'detail': True,
              'construction': [{'motif': {'forme': {'cylindre': {'r': 'd_feb / 2', 'z': ['z_cx0 - e_lis - h_tb / 2', 'z_cx1 + h_sd / 2'], 'segments': 6}}, 'nombre': '2 * Z_enc', 'rayon': 'r_dp',
                                          'depart': 'tau_e / 2'}}]})
    joue = lambda x0, x1, l, encoche: bloc([{'polygone': [
        [f'-{l}', 'z_fer1'], [l, 'z_fer1'], [l, 'z_cx0', {'conge': 'e_iso', 'pas': 3}]]
        + ([['w_enc', 'z_cx0'], ['w_enc', 'z_cx0 - e_iso - e_lis'], ['-w_enc', 'z_cx0 - e_iso - e_lis'], ['-w_enc', 'z_cx0']] if encoche else [])
        + [[f'-{l}', 'z_cx0', {'conge': 'e_iso', 'pas': 3}]]}], x0, x1, 'x')
    P.append({'nom': 'isolants', 'groupe': 'servo', 'matiere': 'polyamide',
              'matiere_source': {'deduite': 'embouts isolants moulés, un par bout de dent : ils écartent le fil des tôles et retiennent la bobine'},
              'role': 'embouts isolants des dents : guident et retiennent les têtes de bobines', 'animation': 'fixe', 'eclate': [0.25, 0.45], 'fiche': 'servo_isolant',
              'construction': [{'motif': {'forme': {'fusion': [
                  {'boite': {'x': ['x_b0', 'x_b1'], 'y': ['-w_d / 2', 'w_d / 2'], 'z': ['z_fer1', 'z_fer1 + e_iso']}},
                  joue('x_b0 - e_lev', 'x_b0', 'l_ji', False), joue('x_b1', 'x_b1 + e_lev', 'l_je', True)]}, 'nombre': 'Z_enc', 'depart': 'tau_e'}}],
              'exemplaires': [{'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [0, 0, 'z_fer0 + z_fer1']}]})
    # isolant d'encoche : feuille en U le long des flancs et du fond, qui dépasse des tôles
    fj = lambda t, sg, j: [f'({t}) * cos(radians(tau_e)) + (w_d / 2 + {j}) * sin(radians(tau_e))', f'{sg}(({t}) * sin(radians(tau_e)) - (w_d / 2 + {j}) * cos(radians(tau_e)))']
    ic = '(j_ie + e_ie)'
    P.append({'nom': 'isolants_encoche', 'groupe': 'servo', 'matiere': 'gaine_blanche', 'matiere_source': {'deduite': 'feuille isolante (polyester ou aramide) de quelques dixièmes, usage courant des stators'},
              'role': 'isolant d\'encoche : feuille pliée entre les tôles et les bobines, elle dépasse aux deux bouts', 'animation': 'fixe', 'eclate': [0, 0.52], 'fiche': 'servo_isolant',
              'detail': True,
              'construction': [{'motif': {'forme': bloc([{'polygone': [
                  fj('r_bec + h_chf', '-', 'j_ie'), arc('r_fond - j_ie', 'e_ie - th_f', 'th_f - e_ie', pas=3), fj('r_bec + h_chf', '', 'j_ie'),
                  fj('r_bec + h_chf', '', ic), arc(f'r_fond - {ic}', 'th_f - e_ie - e_lis', 'e_ie + e_lis - th_f', pas=3), fj('r_bec + h_chf', '-', ic)]}],
                  'z_fer0 - e_iso', 'z_fer1 + e_iso'), 'nombre': 'Z_enc'}}]})
    carte = lambda nom, partie, mat, src, role, **k: {'nom': nom, 'groupe': 'servo', 'matiere': mat, 'matiere_source': {'deduite': src}, 'role': role, 'animation': 'fixe',
                                                      'construction': [{'circuit': {'nom': nom.split('_')[0], 'partie': partie}}], **k}
    cx = {'eclate': [0.8], 'fiche': 'servo_connexion'}
    P += [carte('connexion_carte', 'ame', 'fr4', 'circuit imprimé en anneau : raccordement usuel des bobinages concentrés',
                'carte de connexion : relie les 12 bobines en trois phases et porte le départ des fils', **cx),
          carte('connexion_epargne', 'epargne', 'epargne', 'vernis épargne vert', 'carte de connexion : vernis épargne', **cx),
          carte('connexion_pistes', 'pistes', 'epargne_cuivre', 'cuivre sous le vernis', 'carte de connexion : pistes larges des phases et du neutre', **cx, detail=True),
          carte('connexion_soudures', 'etain', 'etain', 'points de soudure à l\'étain', 'carte de connexion : soudures des départs de bobines (deux par bobine) et des fils de phase', **cx, detail=True),
          carte('connexion_repere', 'serigraphie', 'serigraphie', 'encre blanche', 'carte de connexion : repères des phases', **cx, detail=True)]
    fil = lambda x: {'tube': {'chemin': [[x, 'y_f0', 'z_cx1 + e_fi'], [x, 'y_f0', 'z_fil'], [x, 'c_b / 2', 'z_fil']], 'r': 'r_fil', 'pli': 'pli_f', 'segments_section': 6, 'pas': 4}}
    P.append({'nom': 'fil_phase', 'groupe': 'servo', 'matiere': 'gaine_rouge', 'matiere_source': {'deduite': 'fil isolé ; couleurs des trois phases non publiées par FANUC'},
              'role': 'fils des phases U, V, W : de la carte de connexion au connecteur, par la fenêtre du carter', 'animation': 'fixe', 'eclate': [0.8], 'fiche': 'servo_fils',
              'construction': [fil('-p_fil')],
              'exemplaires': [{'translation': ['p_fil', 0, 0], 'matiere': 'gaine_blanche'}, {'translation': ['2 * p_fil', 0, 0], 'matiere': 'caoutchouc'}]})
    rf, xf = 'r_fil + r_lig', 'p_fil + r_fil + r_lig'
    P.append({'nom': 'fil_frette', 'groupe': 'servo', 'matiere': 'gaine_blanche', 'matiere_source': {'deduite': 'cordon de frettage en polyester, usage courant'},
              'role': 'frettage : deux tours de cordon tiennent ensemble les fils de phase', 'animation': 'fixe', 'eclate': [0.8], 'fiche': 'servo_fils', 'detail': True,
              'construction': [{'fusion': [{'tube': {'chemin': [[0, y, f'z_fil + {rf}'], [xf, y, f'z_fil + {rf}'], [xf, y, f'z_fil - ({rf})'], [f'-({xf})', y, f'z_fil - ({rf})'],
                                                               [f'-({xf})', y, f'z_fil + {rf}'], ['-2 * e_fi', y, f'z_fil + {rf}']], 'r': 'r_lig', 'pli': f'{rf} - e_fi', 'segments_section': 6, 'pas': 5}}
                                           for y in ('y_fr', 'y_fr + 2 * r_lig + e_fi')]}]})
    if v['bride'] == 60:
        P.append(cosses('fil_cosse', ('-p_fil', '0', 'p_fil'), 'z_fil', 'r_fil', [0.8], 'contacts sertis au bout des fils de phase, dans l\'embase'))
    # ----- rotor -----
    P.append({'nom': 'arbre', 'groupe': 'servo_rotor', 'matiere': 'acier',
              'matiere_source': {'deduite': 'arbre en acier rectifié'},
              'role': 'arbre φ{d_a} × {L_a} (sortie), portées φ{d_ra} (roulement 6902) et φ{d_rr} (roulement 606)', 'animation': 'fixe',
              'eclate': [-0.7], 'fiche': 'arbre_moteur',
              'construction': [{'revolution': {'profil': [                                              # trous de centre des deux bouts : l'arbre est rectifié entre pointes
                  [0, '-L_a + t_cta + d_cta / 2 / sqrt(b_cb)'], ['d_cta / 2', '-L_a + t_cta'], ['d_cta / 2', '-L_a + (D_cta - d_cta) / 2 * sqrt(b_cb)'], ['D_cta / 2', '-L_a'],
                  ['d_a / 2', '-L_a', {'chanfrein': 'ch_a'}], ['d_a / 2', 0], ['d_ra / 2', 0, {'chanfrein': 'ch_r'}],
                  ['d_ra / 2', 'z_sar', {'chanfrein': 'ch_a'}], ['r_sar', 'z_sar'], ['r_sar', 'z_rr0'], ['d_rr / 2', 'z_rr0'], ['d_rr / 2', 'z_ae', {'chanfrein': 'ch_r'}], ['D_ctr / 2', 'z_ae'], ['d_ctr / 2', 'z_ae - (D_ctr - d_ctr) / 2 * sqrt(b_cb)'],
                  ['d_ctr / 2', 'z_ae - t_ctr'], [0, 'z_ae - t_ctr - d_ctr / 2 / sqrt(b_cb)']]}}]})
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
             'role': 'frein : bobine annulaire au fond de sa gorge (sous tension, elle attire l\'armature et libère le disque)', 'animation': 'fixe', 'eclate': [-0.4],
             'fiche': 'frein_electroaimant',
             'construction': [{'revolution': {'profil': [['r_bi + j_b', 'z_ea0 + e_iso + p_fb / 2']]
                 + [[f'r_bi + j_b + ({ent(k)} + {u}) * p_fb', f'z_ea0 + e_iso + p_fb * {h}'] for k in range(10) for u, h in (('k_u1', 'k_h1'), ('1 / 2', '0'), ('1 - k_u1', 'k_h1'), ('1', 'k_h2'))]
                 + [['r_bo - j_b', 'z_ea0 + p_bob - j_b'], ['r_bi + j_b', 'z_ea0 + p_bob - j_b']]}}]},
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
             'eclate': [-0.25], 'fiche': 'servo_fils',
             'construction': [{'tube': {'chemin': [['-x_ff', '(r_bi + r_bo) / 2', 'z_ea1'], ['-x_ff', '(r_bi + r_bo) / 2', 'z_ea1 + h_fb'], ['-x_ff', 'y_ff', 'z_ea1 + h_fb'],
                                                   ['-x_ff', 'y_ff', 'z_ff'], ['-x_ff', 'c_b / 2', 'z_ff']], 'r': 'r_ff', 'pli': 'pli_ff', 'segments_section': 4, 'pas': 3}}],
             'exemplaires': [{'translation': ['2 * x_ff', 0, 0], 'matiere': 'caoutchouc'}]},
        ]
        if v['bride'] == 60:
            P.append(cosses('frein_cosse', ('-x_ff', 'x_ff'), 'z_ff', 'r_ff', [-0.25], 'frein : contacts sertis au bout des fils, dans l\'embase'))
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
    c_en = [[f'r_en * cos(radians({a}))', f'r_en * sin(radians({a}))'] for a in a_e]
    ce = {'eclate': [3.4], 'fiche': 'codeur_carte'}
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
         'role': 'codeur : entretoises de la carte (3), taraudées M{M_ve}', 'animation': 'fixe', 'eclate': [2.9], 'fiche': 'codeur_carte',
         'construction': [{'fusion': [{'hexagone': {'s': 's_en', 'z': [zh, 'z_pcb'], 'centre': c, 'angle': 90}} for c in c_en]},
                          {'percer': [{'taraudage': {'M': 'M_ve', 'z': ['z_pcb - L_ve', 'z_pcb'], 'centre': c}} for c in c_en]}]},
        carte('codeur_carte', 'ame', 'fr4', 'circuit imprimé verre-époxy', 'codeur : carte électronique (compte les tours, sortie série vers le variateur)', **ce),
        carte('codeur_epargne', 'epargne', 'epargne', 'vernis épargne vert', 'codeur : vernis épargne de la carte', **ce),
        carte('codeur_cuivre', 'pistes', 'epargne_cuivre', 'cuivre de 35 µm sous le vernis', 'codeur : pistes et vias (tracé non publié par FANUC)', **ce, detail=True),
        carte('codeur_puce', 'noir', 'puce', 'boîtiers normalisés (JEDEC MS-026, MS-012, MO-153)',
              'codeur : circuit principal, circuits d\'interface et petits composants (implantation non publiée)', **ce),
        carte('codeur_pattes', 'etain', 'etain', 'pattes et soudures étamées', 'codeur : pattes, pastilles et soudures', **ce, detail=True),
        carte('codeur_condensateurs', 'ceramique', 'ceramique', 'condensateurs céramiques', 'codeur : condensateurs céramiques', **ce, detail=True),
        carte('codeur_repere', 'serigraphie', 'serigraphie', 'encre blanche', 'codeur : sérigraphie de la carte et marquage des boîtiers', **ce, detail=True),
        carte('codeur_prise', 'prise', 'plastique', 'petite prise de carte en polyamide blanc', 'codeur : prise des fils sur la carte', **ce),
        {'nom': 'codeur_vis', 'groupe': 'servo', 'matiere': 'acier', 'matiere_source': {'deduite': 'vis cruciformes en acier zingué'},
         'role': 'codeur : vis M{M_ve} × {L_ve} de la carte (3)', 'animation': 'fixe', 'eclate': [3.7], 'fiche': 'codeur_carte', 'detail': True,
         'construction': [{'vis_iso7045': {'d': 'M_ve', 'L': 'L_ve', 'dk': '2 * r_ve', 'k': 'k_ve', 'z_appui': 'z_cp + e_fi', 'sens': -1, 'centres': c_en}}]},
        {'nom': 'codeur_fils', 'groupe': 'servo', 'matiere': 'gaine_rouge', 'matiere_source': {'deduite': 'fils isolés (alimentation et liaison série) ; couleurs non publiées'},
         'role': 'codeur : fils de la carte au connecteur (alimentation 5 V, liaison série)', 'fiche': 'servo_fils', 'animation': 'fixe', 'eclate': [3.4], 'detail': True,
         'construction': [{'tube': {'chemin': [['-p_fc - p_fc / 2', 'y_pr1 - e_sh', 'z_pr'], ['-p_fc - p_fc / 2', 'y_pr1 + a_fc', 'z_pr'], ['-p_fc - p_fc / 2', 'y_fco - a_fc', 'z_fco'],
                                               ['-p_fc - p_fc / 2', 'y_fco', 'z_fco']], 'r': 'r_fc', 'pli': 'pli_f', 'segments_section': 6, 'pas': 3}}],
         'exemplaires': [{'translation': ['p_fc', 0, 0], 'matiere': 'caoutchouc'}, {'translation': ['2 * p_fc', 0, 0], 'matiere': 'gaine_blanche'},
                         {'translation': ['2 * p_fc + p_fc', 0, 0], 'matiere': 'gaine_bleue'}]},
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
        # câbles posés et fenêtre des carters : du côté opposé à la plaque signalétique, entre les encoches des coins
        'sx_cb': d(1, '-', 'côté où tombent les câbles : à l\'opposé de la fenêtre des carters'), 'a_cb': d(30, 'mm', 'demi-largeur de la crosse'), 'h_cb': d(30, 'mm', 'hauteur de la crosse'),
        'm_cb': d(48, 'mm', 'tangente de la retombée, en haut'), 'q_cb': d(48, 'mm', 'tangente de la retombée, sur la table'), 'X_cb': d(106, 'mm', 'où le câble touche la table, depuis l\'axe'),
        'L_cb': d(60, 'mm', 'longueur couchée sur la table'), 'pli_cb': d(20, 'mm', 'rayon des raccords entre deux points de la courbe, sous sa plus petite courbure (28)'),
        'y_fwe': d(7.5, 'mm', 'fenêtre : demi-largeur entre les vis du capot'), 'y_fwb': d(10, 'mm', 'fenêtre : bord bas de la partie large, au-dessus de l\'encoche du coin'),
        'y_fwh': d(10, 'mm', 'fenêtre : bord haut de la partie large, sous la vis d\'assemblage'), 'x_fw': d(9.2, 'mm', 'fenêtre : profondeur atteinte par la fraise, au ras du logement du roulement arrière'),
        'r_fw': d(1.2, 'mm', 'fenêtre : rayon de la fraise dans les coins'),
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
        'r_cbp': d('d_cab / 2', 'mm', 'câble de puissance : rayon de la gaine (les câbles font environ 300 mm, fig. 3(a), et finissent par des connecteurs AMP : seul leur départ est dessiné)'),
        'r_cbc': d('d_cab / 2', 'mm', 'câble du codeur : rayon de la gaine'),
        'r_amp': d(0.9, 'mm', 'câble de puissance : rayon d\'un conducteur isolé'),
        'e_jc': d(1, 'mm', 'amorces cachées des câbles'),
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
        'r_sd': d(0.6, 'mm', 'rayon des soudures'),
        'h_sd': d(0.7, 'mm', 'hauteur des soudures'),
        'd_feb': d(0.35, 'mm', 'diamètre du fil émaillé des bobines'),
        'w_an': d(0.45, 'mm', 'largeur des pistes'),
        'p_an': d(0.65, 'mm', 'entraxe des pistes'),
        'r_an': d('r_dp + r_sd + 0.55', 'mm', 'piste de la première phase'),
        'w_enc': d(0.75, 'mm', 'encoche des joues extérieures : demi-largeur'),
        'h_rp': d(0.7, 'mm', 'hauteur des repères U, V, W'),
        'y_rp': d('y_f0 + r_fil + 0.45 + h_rp / 2 + 0.1', 'mm', 'place de ces repères'),
        'r_lig': d(0.13, 'mm', 'rayon du cordon de frettage'),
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
        'm_et': d(0.6, 'mm', 'marge de la plaque'),
        'h_t1': d(1.9, 'mm', 'hauteur du nom FANUC'),
        'w_t1': d(7.8, 'mm', 'largeur du nom FANUC'),
        'h_t2': d(1.15, 'mm', 'hauteur du modèle et de la référence'),
        'h_t3': d(0.78, 'mm', 'hauteur des petites lignes'),
        'w_mj': d(6.8, 'mm', 'largeur de MADE IN JAPAN, calé à droite'),
        'j_tx': d(0.52, 'mm', 'intervalle entre deux lignes'),
        'm_qr': d(0.27, 'mm', 'côté d\'un module du code 2D'),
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
    enc = [['c_b / 2', 'y_en', {'conge': 'r_ca'}], ['y_en', 'y_en', {'conge': 'R_cc'}], ['y_en', 'c_b / 2', {'conge': 'r_ca'}]]
    return {'repete': {'motif': enc if tous else enc + [['-c_b / 2', 'c_b / 2', {'conge': 'r_cr'}]], 'nombre': '2 * n_t' if tous else 'n_t'}}


def coins40(forme_m, forme_t):
    """Une forme aux deux trous de fixation (45°, 225°), une autre aux deux vis d'assemblage (135°, 315°)."""
    return [{'motif': {'forme': forme_m, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': 'a_t', 'tourner': False}},
            {'motif': {'forme': forme_t, 'nombre': 'n_t', 'rayon': 'P_t / 2', 'depart': '90 + a_t', 'tourner': False}}]


def encoches40(depart, z0, z1):
    """Outil des encoches d'équerre de deux coins opposés, à partir du coin « depart » (0 : fixation, 90 : vis d'assemblage), de z0 à z1."""
    c = 'c_b / 2 + eps_o'
    return {'motif': {'forme': bloc([{'polygone': [['y_en', 'y_en', {'conge': 'R_cc'}], [c, 'y_en'], [c, c], ['y_en', c]]}], z0, z1), 'nombre': 2, 'depart': depart}}


def presse_etoupe(nom, z0, z1, y0, role):
    """Presse-étoupe sur la face +y : pied droit, nez resserré, pan coupé à l'arrière."""
    haut = 'c_b / 2 + s_pe'
    return {'nom': nom, 'groupe': 'servo', 'matiere': 'puce',
            'matiere_source': {'deduite': 'presse-étoupe en thermoplastique noir (F8, p. 50 et 51 : câbles sortant du moteur)'},
            'role': role, 'animation': 'fixe', 'eclate': [0, 1.7], 'fiche': 'connecteur', 'carter': True,
            'construction': [
                bloc([{'polygone': [['W_pe / 2', y0], ['W_pe / 2', 'c_b / 2 + h_pn'], ['W_pn / 2', haut, {'conge': 'r_pn'}], ['-W_pn / 2', haut, {'conge': 'r_pn'}],
                                    ['-W_pe / 2', 'c_b / 2 + h_pn'], ['-W_pe / 2', y0]]}], z0, z1),
                {'percer': [{'prisme': {'axe': 'x', 'contours': [{'polygone': [[f'{haut} - ch_pe', z1], [f'{haut} + eps_o', f'{z1} - ch_pe - eps_o'], [f'{haut} + eps_o', f'{z1} + eps_o'],
                                                                              [f'{haut} - ch_pe', f'{z1} + eps_o']]}],
                                        'couches': [{'z': '-W_pe / 2 - eps_o'}, {'z': 'W_pe / 2 + eps_o'}]}}]}]}


def manchons(zcs):
    """Manchons anti-traction des câbles, au nez des presse-étoupes : trois bourrelets."""
    y0, a, b = 'c_b / 2 + s_pe', 'd_mch / 2', 'd_cab / 2 + ch_r'
    prof = [[0, y0]] + sum([[[a, f'{y0} + {ent(k)} * h_mch', {'conge': 'ch_r', 'pas': 2}], [a, f'{y0} + {ent(k)} * h_mch + h_mch / 2 + ch_r / 2', {'conge': 'ch_r', 'pas': 2}],
                             [b, f'{y0} + {ent(k)} * h_mch + h_mch / 2 + ch_r / 2'], [b, f'{y0} + {ent(k + 1)} * h_mch']] for k in range(3)], [])
    return {'nom': 'cable_manchon', 'groupe': 'servo', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': 'manchon en élastomère noir'},
            'role': 'manchons anti-traction des câbles volants', 'animation': 'fixe', 'eclate': [0, 2.6], 'fiche': 'cable', 'detail': True,
            'construction': [{'fusion': [debout(prof + [[0, f'{y0} + {ent(3)} * h_mch']], zc) for zc in zcs]}]}


def exterieur_40(v):
    """Bride, corps carré, carter du frein (à l'arrière), capot rond du codeur, presse-étoupes et câbles de la bride □40."""
    fr = v['frein']
    peint = {'deduite': 'aluminium peint en noir (F2, p. 2 et 5) ; encoches des coins : F8, p. 50 et 51'}
    trous = lambda dm, dt, z0, z1: coins40({'trou': {'d': dm, 'z': [z0, z1], 'chanfrein_bas': 'ch_j', 'chanfrein_haut': 'ch_j'}}, dt)
    pvt = lambda z0, z1: coins40(None, {'trou': {'d': 'd_pvt', 'z': [z0, z1]}})[1]
    fente = lambda z0, z1: {'boite': {'x': ['-w_en', 'w_en'], 'y': ['y_ent', 'y_ff + r_ff + j_ff'], 'z': [f'{z0} - eps_o', f'{z1} + eps_o']}}
    P = [
        {'nom': 'bride', 'groupe': 'servo', 'matiere': 'alu', 'matiere_source': {'source': F2, 'ou': 'p. 2, photographies : bride en métal nu, corps noir'},
         'role': 'bride carrée □{c_b} : {n_t} trous φ{d_t} sur φ{P_t}, {z_en} mm sous la tête des vis ; porte le roulement avant 699', 'animation': 'fixe',
         'eclate': [-1.6], 'fiche': 'servo_bride', 'carter': True,
         'construction': [casse({'repete': {'motif': [['c_b / 2', 'c_b / 2', {'conge': 'r_cr'}]], 'nombre': ent(4)}}, 0, 'e_b', rond=False),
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
         'construction': [casse(corps40(), 'e_b', 'z_st1'),
                          {'percer': [{'revolution': {'profil': [[0, 'e_b - eps_o'], ['r_epc', 'e_b - eps_o'], ['r_epc', 'z_fer0'],
                                                                 ['R_al', 'z_fer0'], ['R_al', 'z_st1 + eps_o'], [0, 'z_st1 + eps_o']]}}, pvt('e_b', 'z_st1')]}]},
        {'nom': 'flasque_arriere', 'groupe': 'servo', 'matiere': 'peinture_noire', 'matiere_source': peint,
         'role': 'flasque arrière carré : ferme le moteur, porte le roulement 695 ; têtes des vis d\'assemblage dans ses encoches', 'animation': 'fixe',
         'eclate': [1.9], 'fiche': 'servo_flasque', 'carter': True,
         'construction': [casse(corps40(), 'z_st1', 'z_fl'),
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
                  'construction': [casse(corps40(True), 'z_fr0', 'z_fr1'),
                                   {'percer': [{'revolution': {'profil': [[0, 'z_fr0 - eps_o'], ['r_lip', 'z_fr0 - eps_o'], ['r_lip', 'k_lip'],
                                                                          ['R_al', 'k_lip'], ['R_al', 'z_fr1 + eps_o'], [0, 'z_fr1 + eps_o']]}},
                                               fente('z_fr0', 'k_lip')]}]})
    P += [
        {'nom': 'capot_codeur', 'groupe': 'servo', 'matiere': 'puce',
         'matiere_source': {'deduite': 'capot du codeur en plastique noir (comme celui des βiS □60, I-2.1.3 p. 11)'},
         'role': 'capot rond du codeur φ{2 * R_cap}, sur une semelle carrée tenue par 4 vis M{M_vc}', 'animation': 'fixe', 'eclate': [3.2],
         'fiche': 'servo_capot', 'carter': True,
         'construction': [bloc([corps40(True), {'cercle': {'r': 'R_ci'}}], 'z_cap', 'z_cap + e_sml'),
                          {'unir': [{'revolution': {'profil': [['R_ci', 'z_cap + e_sml / 2'], ['R_cap', 'z_cap + e_sml / 2'], ['R_cap', 'A', {'conge': 'r_ar'}], [0, 'A'],
                                                               [0, 'A - e_cap'], ['R_ci', 'A - e_cap']]}}]},
                          {'percer': [{'cylindre': {'r': 'dk_vc / 2 + ch_r', 'z': ['z_cap + e_sml', 'A + eps_o'], 'centre': [x, y], 'segments': 16}} for x, y in quatre('x_vc', 'y_vc')]
                           + [{'trou': {'d': 'M_vc + ch_r', 'z': ['z_cap', 'z_cap + e_sml'], 'centre': [x, y]}} for x, y in quatre('x_vc', 'y_vc')]
                           + [{'boite': {'x': ['-d_fco / 2', 'd_fco / 2'], 'y': ['R_ci - 2 * eps_o', 'R_cap + eps_o'], 'z': ['z_fco - r_fc - j_ff', 'z_fco + r_fc + j_ff']}}]}]},
        *etiquette({'rotation': [{'axe': 'x', 'angle': 90}, {'axe': 'z', 'angle': 90}], 'translation': ['c_b / 2', 0, 'z_et']}, 'c_b / 2', v),
        {'nom': 'vis_capot', 'groupe': 'servo', 'matiere': 'acier_brunit',
         'matiere_source': {'deduite': 'vis cruciformes à tête bombée (vue arrière), acier à l\'oxyde noir'},
         'role': 'vis M{M_vc} du capot du codeur (4, vue arrière)', 'animation': 'fixe', 'eclate': [4.4], 'fiche': 'servo_vis_capot',
         'construction': [{'vis_iso7045': {'d': 'M_vc', 'L': 'L_vc', 'dk': 'dk_vc', 'k': 'k_vc', 'z_appui': 'z_cap + e_sml', 'sens': -1, 'centres': [list(c) for c in quatre('x_vc', 'y_vc')]}}]},
        presse_etoupe('connecteur', 'z_pg0', 'z_pg0 + h_pb', 'c_b / 2',
                      'presse-étoupe du câble de puissance (U, V, W, terre' + (', frein' if fr else '') + ') : câble volant, fiche AMP D-3200M'),
        presse_etoupe('connecteur_codeur', 'max(A - h_eb, z_cap + e_sml)', 'A', 'y_pe', 'presse-étoupe du câble du codeur : câble volant, fiche AMP D-2100D'),
    ]
    # le presse-étoupe du codeur épouse le capot rond
    P[-1]['construction'].append({'percer': [{'cylindre': {'r': 'R_cap', 'z': ['A - h_eb - eps_o', 'A + eps_o']}}]})
    # les vis du capot prennent dans la pièce qui finit au capot : flasque arrière, ou carter du frein
    porte = next(x for x in P if x['nom'] == ('frein_carter' if fr else 'flasque_arriere'))
    porte['construction'][-1]['percer'] += [{'taraudage': {'M': 'M_vc', 'z': ['z_cap + e_sml - L_vc - e_sh', 'z_cap'], 'centre': [x, y]}} for x, y in quatre('x_vc', 'y_vc')]
    zcs, y0 = ('z_pg0 + h_pb / 2', 'A - h_eb / 2'), 'c_b / 2 + s_pe + e_jc'
    return P + [manchons(zcs)] + cables([('puissance', zcs[0], y0, '-1'), ('codeur', zcs[1], y0, '0')])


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
            {'titre': 'Les lignes de la plaque signalétique ne touchent pas son filet du haut', 'a': 'y_t3 + h_t2', 'b': 'y_f1t', 'tol': 0, 'comparaison': 'inferieur'},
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
        'serres': [['vis_capot', 'carter'], ['vis_bride', 'frein_carter' if fr else 'carter'], ['joint_arbre', 'arbre'], ['vis_platine', 'capot_codeur'],
                   ['fil_cosse', 'connecteur']] + ([['frein_cosse', 'connecteur_frein']] if fr else []), 'frein_ou': ', frein de maintien à l’avant.',
        'roul_av': '6902 (15 × 28 × 7)', 'roul_ar': '606', 'frein_place': 'à l’avant du moteur', 'dist': 0.24,
    }


def famille_40(v):
    return {
        'coherence': [
            {'titre': 'Les lignes de la plaque signalétique ne touchent pas son filet du haut', 'a': 'y_t3 + h_t2', 'b': 'y_f1t', 'tol': 0, 'comparaison': 'inferieur'},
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
                    {'piece': 'connecteur', 'y_max': 'c_b / 2 + s_pe'}, 
                    {'piece': 'capot_codeur', 'z_min': 'z_cap', 'z_max': 'A'}, {'piece': 'vis_tirant', 'composantes': '2 * n_t'}],
        'serres': [['vis_tirant', 'bride'], ['joint_arbre', 'arbre'], ['vis_capot', 'frein_carter' if v['frein'] else 'flasque_arriere']],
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


def ouvrir_carters(P, v):
    """Carters du moteur ouvert : les mêmes, avec une fenêtre fraisée dans un flanc, comme un moteur de démonstration en coupe (DÉDUIT). Tranches de métal nu
    (« _ecorche_tranche ») sur l'aluminium peint. Toutes les vis gardent leur matière. Pièces de détail (site) : l'inspecteur les met à la place des carters vitrés."""
    import copy
    s60, dehors = v['bride'] == 60, 'c_b / 2 + e_b'
    dx = (lambda a, b: [a, b]) if s60 else (lambda a, b: [f'-({b})', f'-({a})'])                   # la fraise vient du côté +x (□60) ou −x (□40)

    def contour(e):
        o = {'conge': 'r_fw', 'pas': 3}
        h, b, q, z0, z1, z2, z3 = f'y_fwh + {e}', f'-y_fwb - {e}', f'y_fwe + {e}', f'z_fw0 - {e}', f'z_fw1 - {e}', f'z_fw2 + {e}', f'z_fw3 + {e}'
        debut = [[f'-({q})', z0, o], [q, z0, o], [q, z1, o], [h, z1, o]] if s60 else [[b, z0, o], [h, z0, o]]
        fin = [[b, z1, o], [f'-({q})', z1, o]] if s60 else []
        return {'polygone': debut + [[h, z2, o], [q, z2, o], [q, z3, o], [f'-({q})', z3, o], [f'-({q})', z2, o], [b, z2, o]] + fin}
    fraise = lambda e: bloc([contour(e)], *dx('x_fw', dehors), 'x')
    for nom in ('frein_carter', 'carter', 'flasque_arriere', 'joint_capot', 'capot_codeur'):
        p = next((q for q in P if q['nom'] == nom), None)
        if p is None or nom == 'flasque_arriere' and s60:                                                    # □60 : le flasque est une cloison intérieure
            continue
        peint = p['matiere'] == 'peinture_noire'
        q = dict(copy.deepcopy(p), nom=nom + '_ecorche', detail=True, role=p['role'].split(' :')[0].split(',')[0] + ', ouvert d\'une fenêtre pour montrer l\'intérieur')
        q['construction'].append({'percer': [fraise('e_fw' if peint else 0)]})
        P.append(q)
        if peint:
            t = dict(copy.deepcopy(p), nom=nom + '_ecorche_tranche', detail=True, matiere='alu', matiere_source={'deduite': 'aluminium nu, fraisé'}, role='tranche fraisée de la fenêtre : aluminium nu')
            grand = rect('-c_b', 'c_b', '-A', '2 * A')
            t['construction'].append({'percer': [fraise(0)]})                                                # le carter ouvert, dont on ne garde que la peau des tranches
            t['construction'].append({'percer': [bloc([grand, contour('e_fw')], *dx('x_fw - e_fi', dehors), 'x'), bloc([grand], *dx(f'-({dehors})', 'x_fw'), 'x')]})
            P.append(t)
    return P


def pieces(v):
    return ouvrir_carters(rondes(EXTERIEUR[v['bride']](v)), v) + rondes(interieur(v))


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
        'circuits': circuits(v),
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
            {'id': 'stator', 't': 'Stator bobiné', 'cat': 'act', 'pieces': [n for n in noms if n in ('stator', 'fil_phase', 'fil_frette', 'fil_cosse') or n.startswith(('bobinage', 'isolants', 'connexion_'))],
             'r': 'Paquet de tôles de {L_fer} mm à 12 dents, une bobine par dent ; une carte en anneau relie les bobines en trois phases.'},
            {'id': 'rotor', 't': 'Rotor à aimants', 'cat': 'act', 'pieces': ['arbre', 'culasse_rotor', 'aimant'],
             'r': 'Rotor de φ{2 * r_rot} mm, 8 aimants NdFeB.'},
            {'id': 'paliers', 't': 'Paliers', 'cat': 'struct', 'pieces': [n for n in noms if n.startswith('roulement_')],
             'r': 'Roulement avant ' + F['roul_av'].split(' ')[0] + ' (référence FANUC), roulement arrière ' + F['roul_ar'] + ' (déduit).'},
        ] + ([{'id': 'frein', 't': 'Frein de maintien', 'cat': 'act', 'pieces': [n for n in noms if n.startswith('frein_') and not n.startswith('frein_carter')],
               'r': 'Frein à manque de courant ' + F['frein_place'] + ' : {T_fr} N·m, 24 V.'}] if fr else []) + [
            {'id': 'codeur', 't': 'Codeur', 'cat': 'capteur', 'pieces': [n for n in noms if n.startswith('codeur_')],
             'r': 'Codeur absolu sous le capot arrière en plastique.'},
            {'id': 'carter', 't': 'Carter et connectique', 'cat': 'struct',
             'pieces': [n for n in noms if n in ('bride', 'bride_epaulement', 'centrage', 'joint_arbre', 'carter', 'frein_carter', 'flasque_arriere', 'joint_capot',
                                                   'capot_codeur', 'capot_logo', 'plaque', 'plaque_texte')
                        or n.startswith(('vis_', 'connecteur', 'broches_', 'fiche_', 'cable_')) or '_ecorche' in n],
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
            'boite': {'x_max' if bride == 60 else 'x_min': 'c_b / 2' if bride == 60 else '-c_b / 2', 'y_min': '-c_b / 2', 'z_min': '-L_a', 'z_max': 'A'},          # de l'autre côté et vers +y : les câbles
            'mesures': [
                {'piece': 'bride', 'x_max': 'c_b / 2', 'y_min': '-c_b / 2', 'z_min': 0},
                {'piece': 'centrage', 'rayon_max': 'D_c / 2', 'z_min': '-L_c'},
                {'piece': 'arbre', 'z_min': '-L_a', 'rayon_min': 0},
                {'piece': 'capot_codeur', 'z_max': 'A'},
                {'piece': 'stator', 'composantes': 1, 'rayon_max': 'R_al'},
                {'piece': 'bobinage', 'composantes': 'Z_enc'},
                {'piece': 'roulement_avant_billes', 'composantes': 'Z_ra'},
            ] + F['mesures'] + ([{'piece': 'frein_ressort', 'composantes': 'n_res'}] if fr else []),
            'masse': {'attendu': 'masse', 'tol': 0.3, 'exclure': [n for n in noms if n.startswith(('fiche_', 'cable_', 'vis_fiche')) or '_ecorche' in n],
                      'note': 'tolérance large : l\'inertie publiée borne la longueur de la partie active (L_fer), le reste de la masse publiée est '
                              'dans des pièces que le plan ne montre pas (matières du carter et du codeur, imprégnation des bobinages) ; '
                              'l\'écart est donné dans le rapport, pas comblé par des pièces inventées',
                      'masses_volumiques': {'peinture_noire': 'rho_alu', 'alu': 'rho_alu', 'alu_brut': 'rho_alu', 'acier': 'rho_acier',
                                            'acier_sombre': 'rho_acier', 'acier_rectifie': 'rho_acier', 'acier_brunit': 'rho_acier',
                                            'ressort': 'rho_acier', 'toles': 'rho_toles', 'cuivre_emaille': 'rho_cu', 'aimant_n': 'rho_aim',
                                            'aimant_s': 'rho_aim', 'puce': 'rho_pbt', 'plastique': 'rho_pbt', 'fr4': 'rho_pcb', 'epargne': 'rho_pcb', 'epargne_cuivre': 'rho_cu', 'etain': 'rho_acier',
                                            'ceramique': 'rho_pcb', 'serigraphie': 'rho_cao', 'gaine_blanche': 'rho_cao', 'gaine_bleue': 'rho_cao', 'gaine_verte': 'rho_cao',
                                            'cuivre': 'rho_cu', 'verre': 'rho_verre',
                                            'del': 'rho_pbt', 'friction': 'rho_frot', 'caoutchouc': 'rho_cao', 'encre': 'rho_cao', 'encre_mate': 'rho_cao', 'polyamide': 'rho_pa', 'laiton': 'rho_lai',
                                            'etiquette': 'rho_pbt', 'gaine_rouge': 'rho_cao'}},
            'contacts_serres': [[n + '_ecorche*', '*'] for n in noms if n + '_ecorche' in noms] + [['stator', 'carter']] + F['serres'] + [[a, b] for a, b in (                # pièces emboîtées, soudées ou serties
                ('bobinage_depart', 'bobinage'), ('aimant*', 'culasse_rotor'), ('bobinage_depart', 'connexion_*'), ('fil_phase*', 'connexion_soudures'), ('fil_cosse', 'fil_phase*'), ('frein_cosse', 'frein_fil*'),
                ('fil_frette', 'fil_phase*'), ('isolants*', 'isolants_encoche'), ('bobinage', 'isolants_encoche'), ('cable_ame*', 'cable_gaine'), ('cable_ame*', 'cable_cuivre'), ('cable_gaine', 'fiche_*'), ('cable_gaine', 'cable_manchon'),
                ('cable_manchon', 'connecteur*'), ('vis_fiche', 'fiche_*'), ('codeur_vis', 'codeur_*'), ('codeur_fils*', 'codeur_prise'))
                if all(any(n == x or x.endswith('*') and n.startswith(x[:-1]) for n in noms) for x in (a, b))],
        },
        'budget': {'corde': 0.025, 'triangles': 152000, 'piece': 16000, 'site': {'corde': 0.012, 'triangles': 285000, 'piece': 24000}},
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

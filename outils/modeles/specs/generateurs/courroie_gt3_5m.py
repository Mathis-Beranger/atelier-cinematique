"""Transmission par courroie crantée Gates PowerGrip GT3 au pas de 5 mm (5MGT), d'après le manuel de Gates : courroie
355-5MGT-09 et pignons P40-5MGT-09 / P16-5MGT-09 (rapport 40 / 16 = 2,5, celui de l'atelier, ECO.vis).

FANUC ne publie ni le profil, ni le pas, ni le nombre de dents des courroies du SR-3iA (manuel B-84024EN, p. s-4, fig. 3 (b) :
seulement un entraxe d'environ 100). On prend donc la courroie de catalogue qui donne le rapport de l'atelier à un entraxe
voisin : 355-5MGT (71 dents), entraxe 105,8 mm par la formule 2 du manuel. Toutes les cotes du manuel portent leur page ; la
forme de la dent (non cotée) est mesurée sur la figure de la p. 9 ; le creux des pignons (profil propre à Gates, non publié)
est la dent agrandie d'un jeu.

Le module sert deux fiches :
  - specs/courroie_crantee_gates_5mgt_sr3ia.json, la transmission seule (une courroie, deux pignons), écrite par ce script ;
  - specs/vis_a_billes_cannelee_thk_bns2020.json (generateurs/vis_bns2020.py) : poulies et courroies des axes 3 et 4.

Usage : py -3.12 outils/modeles/specs/generateurs/courroie_gt3_5m.py
"""
import json
import os

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
SORTIE = os.path.join(SPECS, 'courroie_crantee_gates_5mgt_sr3ia.json')
CONSULTE = '2026-12-09'

G1 = 'G1'
SOURCE = {'id': G1, 'titre': 'PowerGrip GT3 Drive Design Manual : p. 9 (« 5mm Pitch - Reference Dimensions », construction de la '
                            'courroie), p. 10 (« 5mm Pitch PowerGrip GT3 Stock Belt Lengths », « 5MGT Stock Belt Widths »), p. 131 '
                            '(« PowerGrip GT2 Sprocket Specifications », types 6 et 6F), p. 132 (« 5mm Pitch PowerGrip GT2 Aluminum '
                            'Sprocket Specifications »), p. 177 (« 2. Center Distance and Belt Length », formule 2) ; pages imprimées '
                            '(page du PDF − 2)',
          'editeur': 'Gates', 'nature': 'fabricant',
          'url': 'https://www.gates.com/content/dam/documents-library/catalogs/powergrip-gt3-drive-design-manual-en.pdf',
          'consulte': CONSULTE}

P9 = 'p. 9, figure « 5mm Pitch - Reference Dimensions » : '
P10 = 'p. 10, tableau « 5mm Pitch PowerGrip GT3 Stock Belt Lengths », ligne 355-5MGT, colonne '
P132 = 'p. 132, tableau « 5mm Pitch PowerGrip GT2 Aluminum Sprocket Specifications », ligne '
FIG = ('mesurée sur la figure « 5mm Pitch - Reference Dimensions » de la p. 9 (non cotée ; le pas de 5 mm y fait 270 px, échelle '
       'des largeurs ; les hauteurs de la figure ne sont pas à l’échelle, elles viennent des cotes) : ')


def s(v, u, ou):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': G1, 'ou': ou}


def d(v, u, j):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': j}


def cotes_gt3():
    """Cotes de la courroie et des deux pignons, communes aux deux fiches."""
    return {
        'p_c': s(5, 'mm', P9 + 'pas (5mm)'),
        'hs_c': s(3.81, 'mm', P9 + 'hauteur de la courroie (3.81mm)'),
        'ht_c': s(1.93, 'mm', P9 + 'hauteur de la dent (1.93mm)'),
        'Lp_c': s(355, 'mm', P10 + 'Pitch Length (mm)'),
        'Z_c': s(71, '-', P10 + 'No. of Teeth'),
        'b_c': s(9, 'mm', 'p. 10, tableau « 5MGT Stock Belt Widths », code 09'),
        'N_p': s(40, '-', P132 + 'P40-5MGT-09AL, colonne No. of Teeth'),
        'PDp_in': s(2.506, '-', P132 + 'P40-5MGT-09AL, colonne Diameters (in) Pitch (pouces)'),
        'ODp_in': s(2.461, '-', P132 + 'P40-5MGT-09AL, colonne Diameters (in) O.D. (pouces)'),
        'Fp_in': s(0.55, '-', P132 + 'P40-5MGT-09AL, colonne F (pouces) ; p. 131, type 6 : F = largeur de la denture'),
        'Ep_in': s(0.39, '-', P132 + 'P40-5MGT-09AL, colonne E (pouces) ; p. 131, type 6 : E = saillie du moyeu (D = F + E)'),
        'Bp_in': s(1.50, '-', P132 + 'P40-5MGT-09AL, colonne B (pouces) ; p. 131, type 6 : B = diamètre du moyeu'),
        'Dp_in': s(0.94, '-', P132 + 'P40-5MGT-09AL, colonne D (pouces) ; p. 131, type 6 : D = longueur hors tout'),
        'MPBp_in': s(0.313, '-', P132 + 'P40-5MGT-09AL, colonne Bore Sizes Min. (pouces, alésage brut MPB)'),
        'Wp_lb': s(0.30, '-', P132 + 'P40-5MGT-09AL, colonne Approx. Wt. (lb), alésage brut MPB'),
        'N_m': s(16, '-', P132 + 'P16-5MGT-09AL, colonne No. of Teeth'),
        'PDm_in': s(1.003, '-', P132 + 'P16-5MGT-09AL, colonne Diameters (in) Pitch (pouces)'),
        'ODm_in': s(0.958, '-', P132 + 'P16-5MGT-09AL, colonne Diameters (in) O.D. (pouces)'),
        'FLm_in': s(1.094, '-', P132 + 'P16-5MGT-09AL, colonne Flange Ref. (pouces) ; type 6F : à flasques'),
        'Fm_in': s(0.55, '-', P132 + 'P16-5MGT-09AL, colonne F (pouces) ; p. 131, type 6F : F = largeur hors flasques'),
        'Cm_in': s(0.42, '-', P132 + 'P16-5MGT-09AL, colonne C (pouces) ; p. 131, type 6F : C = largeur entre flasques'),
        'Em_in': s(0.25, '-', P132 + 'P16-5MGT-09AL, colonne E (pouces) ; p. 131, type 6F : E = saillie du moyeu'),
        'Bm_in': s(0.56, '-', P132 + 'P16-5MGT-09AL, colonne B (pouces) ; p. 131, type 6F : B = diamètre du moyeu'),
        'Dm_in': s(0.80, '-', P132 + 'P16-5MGT-09AL, colonne D (pouces) ; p. 131, type 6F : D = longueur hors tout'),
        'MPBm_in': s(0.250, '-', P132 + 'P16-5MGT-09AL, colonne Bore Sizes Min. (pouces, alésage brut MPB)'),
        'Wm_lb': s(0.04, '-', P132 + 'P16-5MGT-09AL, colonne Approx. Wt. (lb), alésage brut MPB'),
        'PD_p': s('PDp_in * 25.4', 'mm', P132 + 'P40-5MGT-09AL, diamètre primitif, en mm'),
        'PD_m': s('PDm_in * 25.4', 'mm', P132 + 'P16-5MGT-09AL, diamètre primitif, en mm'),
        'r_p': s('PD_p / 2', 'mm', 'rayon primitif du pignon de 40 dents (p. 132)'),
        'r_m': s('PD_m / 2', 'mm', 'rayon primitif du pignon de 16 dents (p. 132)'),
        'OD_p': s('ODp_in * 25.4', 'mm', P132 + 'P40-5MGT-09AL, diamètre extérieur, en mm'),
        'OD_m': s('ODm_in * 25.4', 'mm', P132 + 'P16-5MGT-09AL, diamètre extérieur, en mm'),
        'pld': s('(PD_m - OD_m) / 2', 'mm', P132 + 'P16-5MGT-09AL : (Pitch − O.D.) / 2, écart entre la ligne primitive (dans les '
                 'câbles, p. 9) et le fond plat de la courroie posé sur le sommet des dents du pignon'),
        'F_g': s('Fp_in * 25.4', 'mm', P132 + 'colonne F des deux pignons (0,55 in) : largeur de denture, en mm'),
        'C_fl': s('Cm_in * 25.4', 'mm', P132 + 'P16-5MGT-09AL, colonne C : largeur entre flasques, en mm'),
        'D_fl': s('FLm_in * 25.4', 'mm', P132 + 'P16-5MGT-09AL, diamètre des flasques, en mm'),
        'E_p': s('Ep_in * 25.4', 'mm', P132 + 'P40-5MGT-09AL, saillie du moyeu, en mm'),
        'E_m': s('Em_in * 25.4', 'mm', P132 + 'P16-5MGT-09AL, saillie du moyeu, en mm'),
        'B_p': s('Bp_in * 25.4', 'mm', P132 + 'P40-5MGT-09AL, diamètre du moyeu, en mm'),
        'B_m': s('Bm_in * 25.4', 'mm', P132 + 'P16-5MGT-09AL, diamètre du moyeu, en mm'),
        'K_c': s('Lp_c - 1.57 * (PD_p + PD_m)', 'mm', 'p. 177, formule 2 (Lp = 2C + 1,57 (D + d) + (D − d)² / 4C), terme '
                 'Lp − 1,57 (D + d) de la résolution en C'),
        'C_ent': s('(K_c + sqrt(K_c ** 2 - 2 * (PD_p - PD_m) ** 2)) / 4', 'mm',
                   'p. 177, formule 2 résolue en C (racine positive de 2C² − K C + (D − d)² / 4 = 0) : entraxe de la courroie '
                   '355-5MGT sur les pignons de 40 et 16 dents'),
        'e_fl': d('(F_g - C_fl) / 2', 'mm', 'épaisseur d’un flasque : moitié de l’écart entre la largeur hors flasques F et la '
                  'largeur entre flasques C (p. 132, type 6F de la p. 131)'),
        # forme de la dent : mesurée sur la figure de la p. 9
        'b0_c': d('p_c / 2 - 0.55', 'mm', FIG + 'le fond plat entre deux dents fait 60 px, soit 1,1 mm : demi-largeur de la dent '
                  'à sa base 2,5 − 0,55'),
        'b1_c': d('0.296 * p_c', 'mm', FIG + 'la dent fait 160 px de large près de son sommet, soit 2,96 mm : demi-largeur 0,296 p'),
        'rt_c': d('0.12 * p_c', 'mm', FIG + 'arrondi des coins du sommet de la dent, rayon ≈ 33 px, soit 0,6 mm'),
        'rr_c': d('0.06 * p_c', 'mm', FIG + 'congé du pied de la dent, rayon ≈ 16 px, soit 0,3 mm'),
        'j_g': d(0.1, 'mm', 'jeu entre la dent et le creux du pignon : Gates ne publie pas le creux (« Sprocket Tooth Profile … '
                 'developed exclusively by The Gates Corporation », p. 153) ; creux = dent agrandie de 0,1 mm'),
        'r_tp': d(0.3, 'mm', 'arrondi du sommet des dents des pignons (non publié) : celui du pied des dents de la courroie, qui '
                  's’y appuie'),
        'rho_alu': d(2.7, 'g/cm³', 'masse volumique de l’aluminium (matière AL des pignons, p. 132, « Matl. Spec. »)'),
        'rho_acier': d(7.85, 'g/cm³', 'masse volumique de l’acier (flasques, matière non publiée)'),
        'masse_g': d('(Wp_lb + Wm_lb) * 0.4536', 'kg', 'masse des deux pignons à l’alésage brut (p. 132, en livres), convertie en '
                     'kg ; courroie exclue (sa masse n’est pas dans ce manuel)'),
        'L_c': d('2 * sqrt(C_ent ** 2 - ((PD_p - PD_m) / 2) ** 2) + r_p * (pi + 2 * asin((PD_p - PD_m) / (2 * C_ent))) '
                 '+ r_m * (pi - 2 * asin((PD_p - PD_m) / (2 * C_ent)))', 'mm',
                 'longueur primitive exacte (brins tangents et arcs enroulés) à l’entraxe C_ent : recoupe la formule 2'),
    }


COHERENCE = [
    {'titre': 'Diamètre primitif = dents × pas / π (40 dents, p. 132 contre p. 9)', 'a': 'N_p * p_c / pi', 'b': 'PD_p', 'tol': 0.02},
    {'titre': 'Diamètre primitif = dents × pas / π (16 dents)', 'a': 'N_m * p_c / pi', 'b': 'PD_m', 'tol': 0.02},
    {'titre': 'Même écart primitif sur les deux pignons (p. 132)', 'a': '(PD_p - OD_p) / 2', 'b': 'pld', 'tol': 0.002},
    {'titre': 'Longueur de la courroie = dents × pas (p. 10)', 'a': 'Z_c * p_c', 'b': 'Lp_c', 'tol': 0},
    {'titre': 'Formule 2 (p. 177) contre longueur primitive exacte à l’entraxe trouvé', 'a': 'L_c', 'b': 'Lp_c', 'tol': 0.15},
    {'titre': 'Longueur hors tout = F + E (p. 132, deux pignons : sens des colonnes de la p. 131)', 'a': 'Fp_in + Ep_in',
     'b': 'Dp_in', 'tol': 0.001},
    {'titre': 'Longueur hors tout du pignon à flasques = F + E', 'a': 'Fm_in + Em_in', 'b': 'Dm_in', 'tol': 0.001},
    {'titre': 'Dent de la courroie moins haute que la courroie (p. 9)', 'a': 'ht_c', 'b': 'hs_c - pld', 'tol': 0,
     'comparaison': 'inferieur'},
    {'titre': 'Courroie plus étroite que l’espace entre flasques', 'a': 'b_c', 'b': 'C_fl', 'tol': 0, 'comparaison': 'inferieur'},
]


def profil_dent():
    """Une période de la face intérieure de la courroie : fond plat, dent (h vers les pignons), fond plat."""
    return [['-p_c / 2', 0], ['-b0_c', 0, {'conge': 'rr_c'}], ['-b1_c', 'ht_c', {'conge': 'rt_c'}],
            ['b1_c', 'ht_c', {'conge': 'rt_c'}], ['b0_c', 0, {'conge': 'rr_c'}], ['p_c / 2', 0]]


def profil_creux():
    """Une période du pourtour d'un pignon : sommet, creux (la dent agrandie de j_g), sommet."""
    return [['-p_c / 2', 0], ['-(b0_c + j_g)', 0, {'conge': 'r_tp'}], ['-(b1_c + j_g)', 'ht_c + j_g', {'conge': 'rt_c + j_g'}],
            ['b1_c + j_g', 'ht_c + j_g', {'conge': 'rt_c + j_g'}], ['b0_c + j_g', 0, {'conge': 'r_tp'}], ['p_c / 2', 0]]


def contour_pignon(cercles, angle, i):
    """Pourtour du pignon i de la transmission (creux calés sur les dents de la courroie)."""
    return {'crantee': {'cercles': cercles, 'dents': 'Z_c', 'profil': profil_creux(), 'decalage': 'pld', 'angle': angle,
                        'pas': 'p_c', 'poulie': i}}


def contour_courroie(cercles, angle):
    """Face intérieure (dents) de la courroie."""
    return {'crantee': {'cercles': cercles, 'dents': 'Z_c', 'profil': profil_dent(), 'decalage': 'pld', 'angle': angle,
                        'pas': 'p_c'}}


def dos_courroie(cercles):
    """Dos de la courroie : enveloppe des cercles primitifs portés au dos (fond plat + épaisseur hs − ht)."""
    return {'entoure': {'cercles': [[x, y, f'{r} - pld + hs_c - ht_c'] for x, y, r in cercles]}}


ROLE_COURROIE = ('courroie crantée Gates PowerGrip GT3 {Lp_c}-5MGT-09 : {Z_c} dents au pas de {p_c} mm, {b_c} mm de large, '
                 '{hs_c} mm d’épaisseur ; câbles de verre dans un corps en néoprène, dents gainées de nylon (p. 9)')
MAT_COURROIE = {'source': G1, 'ou': 'p. 9 : câbles de fibre de verre en hélice dans un corps en néoprène, dents revêtues d’un '
                                    'tissu de nylon'}


def fiche():
    # repère : pignon de 40 dents d'axe z à l'origine, pignon de 16 dents (moteur) en (C_ent, 0) ; denture de z = 0 à F_g
    CER = [[0, 0, 'r_p'], ['C_ent', 0, 'r_m']]
    ANG = 180                                    # une dent de la courroie au milieu de l'arc enroulé sur le pignon de 40
    zc0, zc1 = '(F_g - b_c) / 2', '(F_g + b_c) / 2'
    cotes = cotes_gt3()
    cotes['r_alp'] = s('MPBp_in * 25.4 / 2', 'mm', P132 + 'P40-5MGT-09AL, alésage brut minimal (MPB), rayon en mm')
    cotes['r_alm'] = s('MPBm_in * 25.4 / 2', 'mm', P132 + 'P16-5MGT-09AL, alésage brut minimal (MPB), rayon en mm')
    cotes['r_fl'] = d('r_m - pld - ht_c - j_g - e_fl', 'mm', 'rayon intérieur des flasques : sous le fond des creux, d’une '
                      'épaisseur de flasque (sertis sur le moyeu ; forme non publiée)')
    pieces = [
        {'nom': 'pignon_mene', 'groupe': 'courroie_menee', 'matiere': 'alu',
         'matiere_source': {'source': G1, 'ou': P132 + 'colonne Matl. Spec. : AL (aluminium)'},
         'role': 'pignon Gates P40-5MGT-09 : {N_p} creux, φ primitif {PD_p}, φ extérieur {OD_p}, denture de {F_g} mm, moyeu φ{B_p}',
         'animation': 'out', 'eclate': [-1.0], 'fiche': 'poulie_crantee', 'carter': False,
         'construction': [
             {'prisme': {'contours': [contour_pignon(CER, ANG, 0), {'cercle': {'r': 'r_alp'}}],
                         'couches': [{'z': 0}, {'z': 'F_g'}]}},
             {'unir': [{'revolution': {'profil': [['r_alp', 'F_g - 1'], ['B_p / 2', 'F_g - 1'],
                                                  ['B_p / 2', 'F_g + E_p', {'chanfrein': 'rr_c'}], ['r_alp', 'F_g + E_p']]}}]}]},
        {'nom': 'pignon_moteur', 'groupe': 'courroie_motrice', 'matiere': 'alu',
         'matiere_source': {'source': G1, 'ou': P132 + 'colonne Matl. Spec. : AL (aluminium)'},
         'role': 'pignon Gates P16-5MGT-09 à flasques : {N_m} creux, φ primitif {PD_m}, φ extérieur {OD_m}, moyeu φ{B_m}',
         'animation': 'in', 'eclate': [0, 1.2], 'fiche': 'poulie_crantee', 'carter': False,
         'construction': [
             {'prisme': {'contours': [contour_pignon(CER, ANG, 1), {'cercle': {'r': 'r_alm', 'centre': ['C_ent', 0]}}],
                         'couches': [{'z': 'e_fl'}, {'z': 'F_g - e_fl'}]}},
             {'unir': [{'transformer': {'forme': {'revolution': {'profil': [['r_alm', 0], ['r_fl', 0], ['r_fl', 'F_g'],
                                                                             ['B_m / 2', 'F_g'],
                                                                             ['B_m / 2', 'F_g + E_m', {'chanfrein': 'rr_c'}],
                                                                             ['r_alm', 'F_g + E_m']]}},
                                        'translation': ['C_ent', 0, 0]}}]}]},
        {'nom': 'flasques', 'groupe': 'courroie_motrice', 'matiere': 'acier',
         'matiere_source': {'deduite': 'flasques en tôle d’acier (matière non publiée ; type 6F de la p. 131)'},
         'role': 'deux flasques φ{D_fl} qui guident la courroie sur le petit pignon (type 6F)',
         'animation': 'in', 'eclate': [0, 1.2], 'fiche': 'poulie_crantee', 'carter': False,
         'construction': [{'fusion': [
             {'prisme': {'contours': [{'cercle': {'r': 'D_fl / 2', 'centre': ['C_ent', 0]}},
                                      {'cercle': {'r': 'r_fl', 'centre': ['C_ent', 0]}}],
                         'couches': [{'z': 0}, {'z': 'e_fl'}]}},
             {'prisme': {'contours': [{'cercle': {'r': 'D_fl / 2', 'centre': ['C_ent', 0]}},
                                      {'cercle': {'r': 'r_fl', 'centre': ['C_ent', 0]}}],
                         'couches': [{'z': 'F_g - e_fl'}, {'z': 'F_g'}]}}]}]},
        {'nom': 'courroie_crantee', 'groupe': 'courroie', 'matiere': 'courroie', 'matiere_source': MAT_COURROIE,
         'role': ROLE_COURROIE, 'animation': 'fixe', 'eclate': [0, 0.6], 'fiche': 'courroie', 'carter': False,
         'construction': [{'prisme': {'contours': [dos_courroie(CER), contour_courroie(CER, ANG)],
                                      'couches': [{'z': zc0}, {'z': zc1}]}}]},
    ]
    dos = 'r_p - pld + hs_c - ht_c'
    F = {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'courroie', 'nom': 'courroie_crantee_gates_5mgt_sr3ia',
                     'titre': 'Courroie crantée Gates PowerGrip GT3 355-5MGT-09 et pignons P40 / P16 (SR-3iA, axes 3 et 4)',
                     'fabricant': 'Gates', 'reference': '355-5MGT-09, P40-5MGT-09, P16-5MGT-09',
                     'type': 'transmission par courroie crantée au profil GT (pas de 5 mm), rapport 40 / 16',
                     'demande': 'Plan des fiches, n° 8 : courroies et poulies du SR-3iA ; profil, pas et dents non publiés par '
                                'FANUC : catalogue d’un fabricant de courroies crantées, dents tirées du rapport de l’atelier '
                                '(ECO.vis = 40 / 16), entraxe tiré de la longueur de catalogue.'},
        'sources': [SOURCE],
        'cotes': cotes,
        'coherence': COHERENCE,
        'groupes': [
            {'nom': 'courroie', 'parent': None, 'role': 'transmission par courroie crantée : la courroie, fixe dans le modèle'},
            {'nom': 'courroie_menee', 'parent': 'courroie', 'role': 'pignon mené de 40 dents (écrou de la vis dans le SR-3iA)'},
            {'nom': 'courroie_motrice', 'parent': 'courroie', 'role': 'pignon moteur de 16 dents et ses flasques, sur l’arbre du '
                                                                       'moteur, à l’entraxe C_ent'}],
        'pieces': pieces,
        'rapports': {'courroie': {'entree': 'courroie_motrice', 'sortie': 'courroie_menee', 'fixe': 'courroie',
                                  'rapport': 'N_p / N_m', 'sens': 'meme'}},
        'integration': {'titre': 'transmission par courroie crantée', 'titre_de': 'la transmission par courroie crantée',
                        'u': 10, 'ao': 8, 'lmin': 4,
                        'mobiles': {'menee': ['courroie_menee'], 'motrice': ['courroie_motrice']},
                        'pivots': {'motrice': ['C_ent', 0, 0]}},
        'fiches': {},
        'sous_ensembles': [
            {'id': 'pignons', 't': 'Pignons', 'cat': 'act', 'pieces': ['pignon_mene', 'pignon_moteur', 'flasques'],
             'r': 'Deux pignons GT de {N_p} et {N_m} dents : rapport {N_p} / {N_m}. Le petit porte des flasques qui tiennent la '
                  'courroie.'},
            {'id': 'courroie', 't': 'Courroie', 'cat': 'act', 'pieces': ['courroie_crantee'],
             'r': '{Z_c} dents au pas de {p_c} mm, entraxe {C_ent} mm.'}],
        'apercu': {'facteur_eclate': 1.5,
                   'gros_plans': [{'z': 'F_g / 2', 'vues': [
                       {'nom': 'engrenement_petit', 'cible': ['C_ent', 0, 'F_g / 2'], 'azimut': -90, 'elevation': 89,
                        'distance': 0.07, 'focale': 85},
                       {'nom': 'engrenement_grand', 'cible': ['-r_p', 0, 'F_g / 2'], 'azimut': -90, 'elevation': 89,
                        'distance': 0.06, 'focale': 85}]}]},
        'controle': {
            'tolerance': 0.03,
            'boite': {'x_min': f'-({dos})', 'x_max': 'C_ent + r_m - pld + hs_c - ht_c', 'z_min': 0, 'z_max': 'F_g + E_p'},
            'mesures': [{'piece': 'pignon_mene', 'rayon_max': 'OD_p / 2', 'rayon_min': 'r_alp', 'z_min': 0, 'z_max': 'F_g + E_p'},
                        {'piece': 'courroie_crantee', 'z_min': '(F_g - b_c) / 2', 'z_max': '(F_g + b_c) / 2', 'x_min': f'-({dos})',
                         'composantes': 1},
                        {'piece': 'flasques', 'composantes': 2}],
            'masse': {'attendu': 'masse_g', 'tol': 0.3, 'exclure': ['courroie_crantee'],
                      'masses_volumiques': {'alu': 'rho_alu', 'acier': 'rho_acier'}}},
        'budget': {'corde': 0.02, 'triangles': 60000, 'piece': 30000},
    }
    return F


if __name__ == '__main__':
    F = fiche()
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes')

"""Fiche de la vis à billes cannelée THK BNS 2020 (type « Heavy Load »), la vraie vis du SR-3iA, tirée de la fiche BNS 2020A.

La tige (φ20 creuse φ14, pas de 20), les gorges, la cannelure, les poulies, le moteur et les cotes imposées par l'atelier sont ceux
de `vis_a_billes_cannelee_thk_bns2020a.json` ; les écrous et leurs roulements supports prennent les cotes du tableau BNS 2020
(catalogue THK 515-1E, p. A15-306 et A15-307). Le roulement de l'écrou de vis, plus gros (φ62, Ca 26,8 kN), a ses propres cotes.

Usage : py -3.12 outils/modeles/specs/generateurs/vis_bns2020.py   (réécrit specs/vis_a_billes_cannelee_thk_bns2020.json)
"""
import copy
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import courroie_gt3_5m as GT  # noqa: E402  (courroies et pignons Gates 5MGT des axes 3 et 4)

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
SOURCE = os.path.join(SPECS, 'vis_a_billes_cannelee_thk_bns2020a.json')
SORTIE = os.path.join(SPECS, 'vis_a_billes_cannelee_thk_bns2020.json')

T3 = {'id': 'T3', 'titre': 'Ball Screw, General Catalog 515-1E, « BNS Heavy Load Type: Linear-Rotary Motion, No Preload », '
                         'p. A15-306 (tableaux « Ball screw unit » et « Ball spline », vue de face) et A15-307 (suite des tableaux, coupes '
                         '« Ball screw unit » et « Ball spline »)',
      'editeur': 'THK', 'nature': 'fabricant', 'url': 'https://tech.thk.com/en/products/pdfs/en_a15_306.pdf', 'consulte': '2026-12-09',
      'pages': 'A15-306, A15-307'}
VIS = 'p. A15-306, tableau « Ball screw unit », ligne BNS 2020, colonne '
VIS2 = 'p. A15-307, tableau « Ball screw unit » (suite), ligne BNS 2020, colonne '
CAN = 'p. A15-306, tableau « Ball spline », ligne BNS 2020, colonne '
CAN2 = 'p. A15-307, tableau « Ball spline » (suite), ligne BNS 2020, colonne '
COUPE_V = ' ; p. A15-307, coupe « Ball screw unit »'
COUPE_C = ' ; p. A15-307, coupe « Ball spline »'

# cote : (valeur, où) ; les lectures des coupes (« lu comme… ») sont reprises de la fiche BNS 2020A, même dessin
RELEVES = {
    'd': (20, VIS + 'd (screw shaft outer diameter)'),
    'db': (14, VIS + 'db (screw shaft inner diameter)'),
    'Ph': (20, VIS + 'Ph (lead)'),
    'Ca': (6.1, VIS + 'Ca (basic load rating, dynamic)'),
    'C0a': (12.3, VIS + 'C0a (basic load rating, static)'),
    'dp': (20.75, VIS + 'dp (ball center-to-center diameter)'),
    'dc': (17.5, VIS + 'dc (thread minor diameter)'),
    'D': (62, VIS + 'D (outer diameter, 0 / −0,007)' + COUPE_V + ' : φD, bague du roulement support'),
    'D1': (78, VIS + 'D1 (flange diameter)'),
    'L1': (54, VIS + 'L1 (overall length)'),
    'D3': (50, VIS + 'D3 h7' + COUPE_V + ' : φD3, portée de l’écrou côté poulie'),
    'D4': (39, VIS2 + 'D4 H7' + COUPE_V + ' : φD4 au bout de l’écrou : lu comme le lamage de centrage de la poulie'),
    'H': (6, VIS2 + 'H' + COUPE_V + ' : épaisseur de la bride'),
    'B4': (34, VIS2 + 'B4' + COUPE_V + ' : de la face de la bride côté poulie au bout de la bague du roulement'),
    'B5': (11, VIS2 + 'B5' + COUPE_V + ' : de la face d’extrémité de l’écrou à la bride'),
    'Te': (2, VIS2 + 'Te' + COUPE_V + ' : au bout de l’écrou : lu comme la profondeur du lamage φD4'),
    'P1': (70, VIS2 + 'P1 ; p. A15-306, vue de face « Ball screw unit » : 6-φd1 (60° equidistant) sur P1'),
    'P2': (31, VIS2 + 'P2 ; p. A15-306, vue de face « Ball screw unit » : 4-S sur P2'),
    'S': (5, VIS2 + 'S (M5)'),
    't': (16, VIS2 + 't' + COUPE_V + ' : lu comme la profondeur des taraudages S'),
    'd1': (4.5, VIS2 + 'd1 (trous de la bride)'),
    'n_S': (4, 'p. A15-306, vue de face « Ball screw unit » : 4-S'),
    'n_d1': (6, 'p. A15-306, vue de face « Ball screw unit » : 6-φd1 (60° equidistant)'),
    'Ca_r': (26.8, VIS2 + 'Ca du roulement support (support bearing basic load rating)'),
    'C0a_r': (29.3, VIS2 + 'C0a du roulement support'),
    'J_lin': (9.37e-08, VIS2 + 'screw shaft inertial moment (kg·m²/mm)'),
    'm_lin': (1.21, VIS2 + 'shaft mass (kg/m)'),
    'm_ev': (0.68, VIS2 + 'nut mass'),
    'n_adm': (3370, VIS2 + 'permissible rotational speed'),
    'C': (10.2, CAN + 'C (basic load rating, dynamic)'),
    'C0': (17.8, CAN + 'C0 (basic load rating, static)'),
    'MA': (118, CAN + 'MA (static permissible moment)'),
    'CT': (56.8, CAN + 'CT (basic torque rating, dynamic)'),
    'C0T': (55.8, CAN + 'C0T (basic torque rating, static)'),
    'D7': (56, CAN + 'D7 (outer diameter, 0 / −0,007)' + COUPE_C + ' : φD7, bague du roulement support'),
    'D5': (72, CAN + 'D5 (flange diameter)'),
    'L2': (63, CAN + 'L2 (overall length)'),
    'D6': (43.5, CAN2 + 'D6 h7' + COUPE_C + ' : φD6, portée côté poulie'),
    'H1': (6, CAN2 + 'H1' + COUPE_C + ' : épaisseur de la bride'),
    'B6': (48, CAN2 + 'B6' + COUPE_C + ' : bride et bague du roulement'),
    'B7': (12, CAN2 + 'B7' + COUPE_C + ' : de la bride à la face d’extrémité côté poulie'),
    'P3': (64, CAN2 + 'P3 ; p. A15-307, vue de face « Ball spline » : 6-φds1 sur P3'),
    'P4': (36, CAN2 + 'P4 ; p. A15-307, vue de face « Ball spline » : 6-S1×t1 (60° equidistant) sur P4'),
    'S1': (5, CAN2 + 'S1×t1 (M5 × 8)'),
    't1': (8, CAN2 + 'S1×t1 (M5 × 8)'),
    'ds1': (4.5, CAN2 + 'ds1 (trous de la bride)'),
    'n_S1': (6, 'p. A15-307, vue de face « Ball spline » : 6-S1×t1 (60° equidistant)'),
    'n_ds1': (6, 'p. A15-307, vue de face « Ball spline » : 6-φds1'),
    'C_r': (16.3, CAN2 + 'C du roulement support'),
    'C0_r': (15.5, CAN2 + 'C0 du roulement support'),
    'm_ec': (0.7, CAN2 + 'nut mass'),
}
UNITES = {'Ca': 'kN', 'C0a': 'kN', 'Ca_r': 'kN', 'C0a_r': 'kN', 'C': 'kN', 'C0': 'kN', 'C_r': 'kN', 'C0_r': 'kN', 'MA': 'N·m',
          'CT': 'N·m', 'C0T': 'N·m', 'J_lin': 'kg·m²/mm', 'm_lin': 'kg/m', 'm_ev': 'kg', 'm_ec': 'kg', 'n_adm': 'tr/min',
          'n_S': '-', 'n_d1': '-', 'n_S1': '-', 'n_ds1': '-'}

DEDUITES = {
    'BE': ('39', 'mm', 'le tableau du type « Heavy Load » ne donne pas φBE (colonne propre au BNS-A) : corps de l’écrou sous la bague '
                       'intérieure du roulement, pris égal à φD4 comme sur la BNS 2020A (BE = D4 = 39) ; il couvre le canal de retour '
                       '(voir la cohérence)'),
    'BE1': ('35', 'mm', 'le tableau du type « Heavy Load » ne donne pas φBE1 : φD7, φD5, φD6 et L2 de l’écrou de cannelure sont ceux de '
                        'la BNS 2020A, on garde son φBE1 = 35'),
    'r_bi': ('BE / 2 + e_bi', 'mm', 'rayon extérieur des bagues intérieures du roulement de cannelure : φD7 et φD5 sont ceux de la '
                                    'BNS 2020A, même roulement qu’elle'),
    'r_cr': ('(r_bi + D7 / 2 - e_be) / 2', 'mm', 'rayon du cercle des billes du roulement de cannelure, entre ses bagues (φD7 : la '
                                                 'BNS 2020A écrivait φD, égal à φD7 chez elle)'),
    'dz_r': ('B6 / 4', 'mm', 'demi-écart des deux rangées du roulement de cannelure : B6 (48) est plus du double de celui de la BNS 2020A '
                             '(21) et C (16,3 kN) aussi (7,4) : deux rangées écartées, au quart de B6 de part et d’autre du milieu'),
    'Dw_rv': ('6.35', 'mm', 'billes du roulement de l’écrou de vis non publiées : 1/4 in, la dimension normalisée qui remplit l’écart des '
                            'bagues (Ca 26,8 kN contre 9,7 sur la BNS 2020A : billes plus grosses, φD 62 au lieu de 56)'),
    'e_biv': ('3', 'mm', 'épaisseur de la bague intérieure du roulement de vis (sur φBE), non cotée'),
    'e_bev': ('3', 'mm', 'épaisseur de la bague extérieure du roulement de vis (sous φD), non cotée'),
    'r_biv': ('BE / 2 + e_biv', 'mm', 'rayon extérieur de la bague intérieure du roulement de vis'),
    'r_crv': ('(r_biv + D / 2 - e_bev) / 2', 'mm', 'rayon du cercle des billes du roulement de vis'),
    'n_brv': ('floor(2 * pi * r_crv / (k_c * Dw_rv))', '-', 'billes par rangée du roulement de vis (pas de 1,25 Dw : place de la cage)'),
    'dz_rv': ('B4 / 4', 'mm', 'demi-écart des deux rangées du roulement de vis (charge axiale dans les deux sens, contact oblique) : au '
                              'quart de B4 de part et d’autre du milieu de la bague'),
}
VIS_ROUL = {'r_cr': 'r_crv', 'Dw_r': 'Dw_rv', 'n_br': 'n_brv', 'dz_r': 'dz_rv', 'r_bi': 'r_biv', 'e_be': 'e_bev'}

COHERENCE_PLUS = [
    {'titre': 'Canal de retour des billes de la vis sous le corps φBE de l’écrou', 'a': 'r_ret + r_rt', 'b': 'BE / 2', 'tol': 0,
     'comparaison': 'inferieur'},
    {'titre': 'Roulement de vis : écart des bagues contre la bille déduite (elle entre dans les deux gorges)', 'a': 'D / 2 - e_bev - r_biv',
     'b': 'Dw_rv', 'tol': 0.15, 'relative': True},
    {'titre': 'Roulement de vis : les deux rangées tiennent dans la longueur B4 des bagues', 'a': 'dz_rv + Dw_rv', 'b': 'B4 / 2', 'tol': 0,
     'comparaison': 'inferieur'},
    {'titre': 'Roulement de cannelure : les deux rangées tiennent dans la longueur B6 des bagues', 'a': 'dz_r + Dw_r', 'b': 'B6 / 2', 'tol': 0,
     'comparaison': 'inferieur'},
    {'titre': 'Vitesse : 1 800 mm/s (FANUC, axe 3 du SR-3iA) sur un pas de 20 demandent plus que la vitesse admissible du catalogue',
     'a': '1800 / Ph * 60', 'b': 'n_adm', 'tol': 0, 'comparaison': 'superieur'},
]


def renommer(o, table):
    """Remplace les noms de cotes (mots entiers) dans toutes les chaînes d'un objet JSON."""
    motif = re.compile(r'\b(' + '|'.join(map(re.escape, table)) + r')\b')
    if isinstance(o, str):
        return motif.sub(lambda m: table[m.group(1)], o)
    if isinstance(o, list):
        return [renommer(x, table) for x in o]
    if isinstance(o, dict):
        return {k: renommer(v, table) for k, v in o.items()}
    return o


def textes(o):
    if isinstance(o, str):
        return o.replace('BNS 2020A', 'BNS 2020').replace('BNS2020A', 'BNS2020')
    if isinstance(o, list):
        return [textes(x) for x in o]
    if isinstance(o, dict):
        return {k: textes(v) for k, v in o.items()}
    return o


IMPOSE = ('imposé par l’atelier pour que le modèle remplace l’actuel (interieurs_proceduraux.py, vis_cannelee ; '
          'faire_atelier_glb.py, PIVOTS) : ')


def courroies_gt3(F):
    """Poulies et courroies des axes 3 et 4 : profil Gates PowerGrip GT3 5MGT (generateurs/courroie_gt3_5m.py) au lieu des
    dentures approchées par une développante et des courroies lisses. Les moteurs s'écartent à l'entraxe de la courroie de
    catalogue 355-5MGT (C_ent ≈ 105,8 au lieu de 95,6) ; leur décalage ±y_m reste celui de l'atelier."""
    c = F['cotes']
    for k in ('m_p', 'e_c', 'j_p'):
        del c[k]
    for k, v in GT.cotes_gt3().items():
        if k not in ('rho_alu', 'rho_acier', 'masse_g', 'Wp_lb', 'Wm_lb', 'MPBp_in', 'MPBm_in'):
            c[k] = v
    c['b_p'] = {'expr': 'F_g', 'unite': 'mm', 'deduite': 'largeur des poulies : celle des pignons Gates pour courroie de 9 mm '
                '(p. 132, colonne F) ; les poulies du SR-3iA, vissées aux écrous, ne sont pas publiées'}
    c['x_m'] = {'expr': 'sqrt(C_ent ** 2 - y_m ** 2)', 'unite': 'mm',
                'deduite': 'axe des moteurs : à l’entraxe C_ent de la courroie de catalogue 355-5MGT (Gates, formule 2, p. 177) '
                           'et au décalage ±y_m de l’atelier ; FANUC donne un entraxe d’environ 100 (B-84024EN, fig. 3 (b)) et '
                           'règle la tension en faisant glisser la plaque du moteur'}
    c['z_br'] = {'expr': 'b_p', 'unite': 'mm', 'deduite': IMPOSE + 'bride du moteur au ras de la poulie motrice (flasques compris)'}
    c['r_fl'] = {'expr': 'r_m - pld - ht_c - j_g - e_fl', 'unite': 'mm', 'deduite': 'rayon intérieur des flasques de la poulie '
                 'motrice : sous le fond des creux, d’une épaisseur de flasque (forme non publiée)'}
    J3 = [[0, 0, 'r_p'], ['x_m', '-y_m', 'r_m']]
    J4 = [[0, 0, 'r_p'], ['x_m', 'y_m', 'r_m']]
    a3, a4 = 'degrees(atan2(y_m, -x_m))', 'degrees(atan2(-y_m, -x_m))'
    miroir = {'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [0, 0, 'z_p3 + z_p4 + b_p']}
    P = {p['nom']: p for p in F['pieces']}
    P['poulie_vis']['construction'][0]['prisme']['contours'][0] = GT.contour_pignon(J3, a3, 0)
    P['poulie_cannelure']['construction'][0]['prisme']['contours'][0] = GT.contour_pignon(J4, a4, 0)
    for n in ('poulie_vis', 'poulie_cannelure'):
        P[n]['role'] = P[n]['role'].replace('poulie crantée {N_p} dents', 'poulie crantée GT 5MGT de {N_p} dents (φ primitif {PD_p})')
        P[n]['matiere_source'] = {'deduite': 'poulie en aluminium, comme les pignons Gates AL (p. 132) ; celles du SR-3iA ne '
                                             'sont pas publiées'}
    pm = P['poulie_moteur']
    pm['role'] = 'poulie motrice GT 5MGT de {N_m} dents à flasques (Gates P16-5MGT-09) : tourne {i_vis} fois plus vite que l’écrou'
    pm['matiere_source'] = {'source': GT.G1, 'ou': GT.P132 + 'P16-5MGT-09AL, colonne Matl. Spec. : AL (aluminium)'}
    pm['construction'] = [
        {'prisme': {'contours': [GT.contour_pignon(J3, a3, 1), {'cercle': {'r': 'r_am', 'centre': ['x_m', '-y_m']}}],
                    'couches': [{'z': 'z_p3 + e_fl'}, {'z': 'z_p3 + b_p - e_fl'}]}},
        {'unir': [{'transformer': {'forme': {'revolution': {'profil': [['r_am', 'z_p3'], ['r_fl', 'z_p3'], ['r_fl', 'z_p3 + b_p'],
                                                                       ['r_am', 'z_p3 + b_p']]}},
                                   'translation': ['x_m', '-y_m', 0]}}]}]
    pm['exemplaires'] = [dict(miroir, groupe='scara_j3j4_poulie_moteur_4')]
    i = F['pieces'].index(pm)
    anneau = {'contours': [{'cercle': {'r': 'D_fl / 2', 'centre': ['x_m', '-y_m']}}, {'cercle': {'r': 'r_fl', 'centre': ['x_m', '-y_m']}}]}
    F['pieces'].insert(i + 1, {
        'nom': 'poulie_moteur_flasques', 'groupe': pm['groupe'], 'matiere': 'acier',
        'matiere_source': {'deduite': 'flasques en tôle d’acier (matière non publiée ; type 6F, Gates p. 131)'},
        'role': 'flasques φ{D_fl} de la poulie motrice : guident la courroie (type 6F)', 'animation': pm['animation'],
        'eclate': pm['eclate'], 'fiche': pm['fiche'], 'carter': False,
        'construction': [{'fusion': [{'prisme': dict(anneau, couches=[{'z': 'z_p3'}, {'z': 'z_p3 + e_fl'}])},
                                     {'prisme': dict(anneau, couches=[{'z': 'z_p3 + b_p - e_fl'}, {'z': 'z_p3 + b_p'}])}]}],
        'exemplaires': [dict(miroir, groupe='scara_j3j4_poulie_moteur_4')]})
    cr = P['courroie_crantee']
    cr['role'] = 'courroie crantée Gates PowerGrip GT3 {Lp_c}-5MGT-09 de l’axe 3 : {Z_c} dents, rapport {N_p}/{N_m} = {i_vis}'
    cr['matiere_source'] = GT.MAT_COURROIE
    cr['construction'][0]['prisme']['contours'] = [GT.dos_courroie(J3), GT.contour_courroie(J3, a3)]
    for s_ in F.get('sous_ensembles', []):
        if 'poulie_moteur' in s_['pieces']:
            s_['pieces'].insert(s_['pieces'].index('poulie_moteur') + 1, 'poulie_moteur_flasques')
    for h in F['coherence']:
        if h['b'] == 'r_p - m_p - m_p / 4':
            h['b'] = 'r_p - pld - ht_c - j_g'
            h['titre'] = 'Trous de passage des poulies sous le fond des creux'
    F['coherence'] += GT.COHERENCE[:5] + GT.COHERENCE[7:]
    F['sources'].append(GT.SOURCE)


def plaque_j3(F):
    """Le moteur J3 est vissé sur sa plaque coulissante (« J3 unit », fiche plaque_moteur_j3_sr3ia.json) : sa bride monte de
    l'épaisseur de la plaque au-dessus de la poulie motrice. Le moteur J4 (copie) reste au ras de sa poulie."""
    c = F['cotes']
    c['e_pl3'] = {'valeur': 6, 'unite': 'mm',
                  'deduite': 'épaisseur de la plaque du moteur J3 (« J3 unit », FANUC B-84024EN/08 fig. 3 (b) ; fiche '
                             'plaque_moteur_j3_sr3ia.json, cote e_pl, non publiée : 1,2 d de filet pour les vis M4 du moteur)'}
    c['z_br'] = {'expr': 'b_p + e_pl3', 'unite': 'mm',
                 'deduite': IMPOSE + 'bride du moteur J3 posée sur sa plaque (e_pl3), elle-même au ras de la poulie motrice '
                            '(flasques compris)'}
    P = {p['nom']: p for p in F['pieces']}
    for n in ('moteur_corps', 'moteur_bride'):
        ex = P[n]['exemplaires']
        assert len(ex) == 1 and ex[0]['translation'][2] == 'z_p4 - z_p3', (n, ex)
        ex[0]['translation'][2] = 'z_p4 - z_p3 - e_pl3'          # moteur J4 : sans plaque, bride au ras de sa poulie
    P['moteur_corps']['role'] = 'servomoteur de l’axe 3 (repris de l’atelier), sur sa plaque de {e_pl3} mm (« J3 unit »)'
    F['coherence'].append({'titre': 'Le moteur J3, monté sur sa plaque, reste sous le haut de la tige',
                           'a': 'z_p3 + z_br + e_br + h_mot', 'b': 'z_t1', 'tol': 0, 'comparaison': 'inferieur'})


def frein_j3(F):
    """Unité de frein de l'axe J3 (FANUC B-84024EN/08, fig. 3.1 (a), « Brake unit for J3-axis », sous le moteur J3) : le frein à ressorts
    Kendrion Servo Line 04 (fiche frein_j3_sr3ia.json, L2 = 30) est vissé sur la plaque, une entretoise de 8 mm le sépare de la bride du
    moteur (le moyeu dépasse le flasque de L1 − L2 = 6,6 mm) ; l'arbre du moteur, prolongé, traverse le frein et la plaque jusqu'à la poulie.
    Sous la plaque, il n'y a pas la place (poulie, puis fond du bras à 1 mm : mesuré sur la CAO) : le moteur J3 monte de h_fr3."""
    c = F['cotes']
    c['h_fr3'] = {'valeur': 44, 'unite': 'mm',
                  'deduite': 'hauteur de l’unité de frein de l’axe J3 sous le moteur (FANUC B-84024EN/08, fig. 3.1 (a), position seule) : frein '
                             'Kendrion Servo Line 04, L2 = 30 (fiche frein_j3_sr3ia.json), plus une lanterne de 14 mm pour le moyeu, qui '
                             'dépasse de L1 − L2 = 6,6 mm, et le collet φ 20 du moteur, qui descend de 7 mm sous sa bride (B-65302EN/01, fig. 3 (a)) ; sous la plaque, la poulie touche presque le fond du bras (mesuré sur la CAO)'}
    c['z_capot'] = {'valeur': 205, 'unite': 'mm',
                    'deduite': 'face intérieure du capot du bras 2 au droit du moteur J3, mesurée sur la CAO FANUC du SR-3iA (z 190 dans le '
                               'repère du bras 2, 205 dans celui de la vis)'}
    c['z_br'] = {'expr': 'b_p + e_pl3 + h_fr3', 'unite': 'mm',
                 'deduite': IMPOSE + 'bride du moteur J3 sur son unité de frein (h_fr3), elle-même vissée sur la plaque (e_pl3), au ras de la '
                            'poulie motrice (flasques compris)'}
    P = {p['nom']: p for p in F['pieces']}
    for n in ('moteur_corps', 'moteur_bride'):
        ex = P[n]['exemplaires']
        assert len(ex) == 1 and ex[0]['translation'][2] == 'z_p4 - z_p3 - e_pl3', (n, ex)
        ex[0]['translation'][2] = 'z_p4 - z_p3 - e_pl3 - h_fr3'          # moteur J4 : ni plaque ni frein, bride au ras de sa poulie
    P['moteur_corps']['role'] = ('servomoteur de l’axe 3 (repris de l’atelier), sur sa plaque de {e_pl3} mm et son unité de frein de {h_fr3} mm '
                                 '(« J3 unit »)')
    n = 0
    for h in F['coherence']:
        if h['titre'] == 'Le moteur J3, monté sur sa plaque, reste sous le haut de la tige':
            h['titre'] = 'Le moteur J3, sur sa plaque et son unité de frein, reste sous le capot du bras 2'
            h['b'] = 'z_capot'
            n += 1
    assert n == 1
    F['controle']['boite']['z_max'] = 'max(z_t1, z_p3 + z_br + e_br + h_mot)'


def moteurs_reels(F):
    """Les moteurs J3 et J4 ne sont plus dessinés par cette fiche (deux cylindres pleins repris de l'atelier) : la scène pose à leur place deux vrais
    β0.2/5000iS (fiche servomoteur_fanuc_b02is.json, clé servo40 ; src/app/09_scene.js, buildScara), bride sur l'unité de frein (J3) ou sur ses
    colonnettes (J4). La fiche garde leurs places (x_m, ±y_m, z_br) et contrôle que le moteur réel tient sous le capot."""
    c = F['cotes']
    c['r_am'] = {'valeur': 4, 'unite': 'mm', 'deduite': 'alésage de la poulie motrice : l’arbre φ 8 du β0.2/5000iS (FANUC B-65302EN/01, fig. 3 (a))'}
    c['L_b02'] = {'valeur': 59.5, 'unite': 'mm',
                  'deduite': 'longueur du β0.2/5000iS derrière sa face de bride (fiche servomoteur_fanuc_b02is.json, FANUC B-65302EN/01 fig. 3 (a))'}
    retires = ('moteur_corps', 'moteur_bride')
    assert sum(p['nom'] in retires for p in F['pieces']) == 2
    F['pieces'] = [p for p in F['pieces'] if p['nom'] not in retires]

    def sans(o):
        if isinstance(o, list):
            return [sans(x) for x in o if x not in retires and not (isinstance(x, dict) and x.get('piece') in retires)
                    and not (isinstance(x, list) and any(y in retires for y in x))]
        if isinstance(o, dict):
            return {k: sans(v) for k, v in o.items()}
        return o
    for k in ('sous_ensembles', 'controle', 'integration', 'apercu', 'groupes', 'rapports'):
        F[k] = sans(F[k])
    n = 0
    for h in F['coherence']:
        if h['a'] == 'z_p3 + z_br + e_br + h_mot':
            h['a'] = 'z_p3 + z_br + L_b02'
            n += 1
    assert n == 1
    F['controle']['boite']['z_max'] = 'z_t1'
    F['controle']['boite']['x_max'] = 'x_m + max(D_fl / 2, r_m - pld + hs_c - ht_c)'          # flasque de la poulie motrice ou dos de la courroie
    for s in F['sous_ensembles']:
        if s.get('id') == 'moteurs':
            s['t'] = 'Poulies et courroies'
            s['r'] = ('Deux moteurs entraînent les deux écrous par des courroies crantées : tourner les deux ensemble fait tourner l’outil '
                      'sans le faire monter.')


def finitions(F):
    """Visserie des poulies, arêtes cassées, et maillage du site mieux dépensé.
    - Les 4-S M5 × 16 de l'écrou de vis et les 6-S1 M5 × 8 de l'écrou de cannelure (THK, p. A15-306) sont là pour visser une poulie : elles
      reçoivent leurs vis ISO 4762, têtes noyées parce que les deux poulies, à 10 mm l'une de l'autre, ne tournent pas ensemble.
    - Chanfreins (non cotés par THK, déduits) sur les écrous, les bagues, les trous de bride et le bout des dents des poulies.
    - Billes, cages et bagues étaient facettées bien plus fin que l'écart de corde du reste : nombre de segments ramené à ce qui se voit."""
    c = F['cotes']
    c['r_bp'] = {'valeur': 10.6, 'unite': 'mm', 'deduite': 'alésage des poulies menées : 0,6 mm autour de la tige φ20, ce qui laisse un appui entier '
                 'aux têtes des vis S sur P2 = 31'}
    c['D_lp'] = {'valeur': 9, 'unite': 'mm', 'deduite': 'lamage des vis M5 des poulies (tête dk = 8,5, ISO 4762, plus 0,5)'}
    c['p_lp'] = {'valeur': 5.2, 'unite': 'mm', 'deduite': 'profondeur de ce lamage : tête (k = 5) noyée de 0,2 ; l’autre poulie est à 10 mm'}
    c['L_pv'] = {'valeur': 20, 'unite': 'mm', 'deduite': 'vis de la poulie de l’écrou de vis : M5 × 20, 9 mm en prise dans les 16 mm taraudés (t)'}
    c['L_pc'] = {'valeur': 16, 'unite': 'mm', 'deduite': 'vis de la poulie de l’écrou de cannelure : M5 × 16, 7 mm en prise dans les 8 mm taraudés (t1)'}
    c['c_b'] = {'valeur': 0.5, 'unite': 'mm', 'deduite': 'chanfrein des arêtes des écrous, des bagues et des poulies (non coté)'}
    c['c_e'] = {'valeur': 1, 'unite': 'mm', 'deduite': 'chanfrein d’entrée des bagues extérieures dans leur logement (non coté)'}
    c['c_d'] = {'valeur': 0.4, 'unite': 'mm', 'deduite': 'fraisure des trous des brides et des dents des poulies (non cotée)'}
    c['r_fd'] = {'expr': 'r_p - pld - ht_c - j_g', 'unite': 'mm', 'deduite': 'fond des creux des poulies menées'}
    P = {p['nom']: p for p in F['pieces']}

    def casser(nom, coins):
        """Chanfreins sur les sommets du profil tourné de la pièce : {rang du sommet: cote}."""
        profil = P[nom]['construction'][0]['revolution']['profil']
        for i, ch in coins.items():
            assert len(profil[i]) == 2, (nom, i)
            profil[i].append({'chanfrein': ch})
    casser('ecrou_vis', {1: 'c_b', 3: 'c_b', 4: 'c_b', 5: 'c_b'})
    casser('ecrou_cannelure', {1: 'c_b', 2: 'c_b', 4: 'c_b'})
    casser('roulement_ecrou_vis_bague_ext', {0: 'c_b', 1: 'c_e', 3: 'c_b', 4: 'c_b', 5: 'c_b'})
    casser('roulement_ecrou_cannelure_bague_ext', {0: 'c_b', 1: 'c_b', 2: 'c_b', 4: 'c_e', 5: 'c_b'})
    for n in ('roulement_ecrou_vis_bague_int', 'roulement_ecrou_cannelure_bague_int'):
        casser(n, dict.fromkeys(range(4), 'c_b'))
    for n in ('roulement_ecrou_vis_bague_ext', 'roulement_ecrou_cannelure_bague_ext'):
        P[n]['construction'][1]['percer'][0]['motif']['forme']['trou'].update(chanfrein_bas='c_d', chanfrein_haut='c_d')

    def poulie(nom, z0, cote, vis, n, rayon, depart, L, ecrou, eclate):
        """Poulie menée : dents ébavurées aux deux bouts, alésage chanfreiné du côté des têtes, trous lamés ; puis ses vis."""
        z1, haut = f'{z0} + b_p', cote == 'haut'
        ch = {'c': 'c_d', 'rin': 'r_fd', 'rout': 'r_p - pld', 'vers_axe': True}
        p = P[nom]
        p['construction'][0]['prisme']['couches'] = [{'z': z0, 'chanfrein_radial': ch}, {'z': f'{z0} + c_d'}, {'z': f'{z1} - c_d'},
                                                     {'z': z1, 'chanfrein_radial': ch}]
        percer = p['construction'][-1]['percer']
        t = percer[0]['motif']['forme'].pop('trou')
        percer[0]['motif']['forme']['lamage'] = {'d': t['d'], 'z': t['z'], 'D': 'D_lp', 'profondeur': 'p_lp', 'cote': cote}
        zf, s = (z1, 1) if haut else (z0, -1)
        dz = lambda e: f'{zf} + {e}' if s > 0 else f'{zf} - {e}'
        dzi = lambda e: f'{zf} - {e}' if s > 0 else f'{zf} + {e}'
        percer.append({'revolution': {'profil': [['r_bp - 1', dzi('(c_b + 1)')], ['r_bp + c_b + 1', dz('1')], ['r_bp - 1', dz('1')]]}})
        F['pieces'].insert(F['pieces'].index(p) + 1, {
            'nom': nom + '_visserie', 'groupe': p['groupe'], 'matiere': 'acier_brunit',
            'matiere_source': {'deduite': 'vis ISO 4762 à l’oxyde noir'}, 'animation': 'fixe', 'eclate': [eclate], 'fiche': 'vis_poulie',
            'role': f'{{{n}}} vis M{{{vis}}} × {{{L}}} : fixent la poulie dans les taraudages de l’écrou', 'carter': False,
            'construction': [{'vis_iso4762': {'d': vis, 'L': L, 'z_appui': dzi('p_lp'), 'sens': -s, 'segments': 12,
                                              'cercle': {'nombre': n, 'rayon': rayon, 'depart': depart}}}]})
        for e in F['sous_ensembles']:
            if nom in e['pieces']:
                e['pieces'].insert(e['pieces'].index(nom) + 1, nom + '_visserie')
        F['controle']['contacts_serres'].append([nom + '_visserie', ecrou])
    poulie('poulie_vis', 'z_p3', 'haut', 'S', 'n_S', 'P2 / 2', 'a_S', 'L_pv', 'ecrou_vis', -0.12)
    poulie('poulie_cannelure', 'z_p4', 'bas', 'S1', 'n_S1', 'P4 / 2', 'a_S1', 'L_pc', 'ecrou_cannelure', 0.12)
    F['fiches']['vis_poulie'] = {
        't': 'Vis des poulies', 'cat': 'struct', 's': 'M5 × 20 (4) et M5 × 16 (6), longueurs déduites',
        'r': 'Serrent chaque poulie crantée sur la face de son écrou : tout le couple du moteur passe par elles.',
        'c': 'THK perce ces taraudages dans la face des écrous (4 × M5 sur φ31, 6 × M5 sur φ36) pour y visser une poulie. Les têtes sont noyées : '
             'les deux poulies, à 10 mm l’une de l’autre, ne tournent pas à la même vitesse.', 'm': 'Acier, oxyde noir (déduit).'}
    F['coherence'] += [
        {'titre': 'Lamages des vis de poulie hors de l’alésage', 'a': 'P2 / 2 - D_lp / 2', 'b': 'r_bp', 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Lamages des vis de poulie sous le fond des creux', 'a': 'P4 / 2 + D_lp / 2', 'b': 'r_fd', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Vis de la poulie de vis : prise d’au moins 1,5 d', 'a': 'L_pv - (b_p - p_lp + Te)', 'b': '1.5 * S', 'tol': 0,
         'comparaison': 'superieur'},
        {'titre': 'Vis de la poulie de cannelure : prise dans la longueur taraudée t1', 'a': 'L_pc - (b_p - p_lp)', 'b': 't1', 'tol': 0,
         'comparaison': 'inferieur'}]

    # Ajustements : deux cylindres emboîtés au même rayon se mélangent dans une vue en coupe (stries). Un jeu de dessin invisible les sépare.
    c['j_aj'] = {'valeur': 0.02, 'unite': 'mm', 'deduite': 'jeu de dessin des pièces emboîtées (écrou dans la bague, joints, tube de retour, centrage de la poulie, flasques) ; ajustements serrés en réalité'}

    def ajuster(nom, avant, apres):
        """Remplace un rayon emboîté dans le profil tourné ou le contour de la pièce."""
        n = 0
        for f in formes(P[nom]['construction']):
            if 'revolution' in f:
                for q in f['revolution']['profil']:
                    if q[0] == avant:
                        q[0], n = apres, n + 1
            if 'cercle' in f and f['cercle'].get('r') == avant:
                f['cercle']['r'], n = apres, n + 1
        assert n, (nom, avant)
    ajuster('roulement_ecrou_vis_bague_int', 'BE / 2', 'BE / 2 + j_aj')
    ajuster('roulement_ecrou_cannelure_bague_int', 'BE1 / 2', 'BE1 / 2 + j_aj')
    ajuster('ecrou_vis_joint', 'r_j', 'r_j - j_aj')
    ajuster('ecrou_cannelure_joint', 'r_j', 'r_j - j_aj')
    ajuster('ecrou_vis_recirculation', 'r_rt', 'r_rt - j_aj')
    ajuster('poulie_vis', 'D4 / 2', 'D4 / 2 - j_aj')
    ajuster('poulie_moteur_flasques', 'r_fl', 'r_fl + j_aj')

    # Cages : une par rangée de billes, de l'épaisseur d'une cage moulée (elles étaient un seul manchon de 0,8 mm d'un bout à l'autre du roulement)
    del c['e_cg']
    c['k_cg'] = {'valeur': 0.32, 'unite': '-', 'deduite': 'épaisseur des cages, en diamètres de bille : cage moulée en polyamide, entre les épaulements des deux bagues (non publiée)'}
    c['k_lg'] = {'valeur': 0.72, 'unite': '-', 'deduite': 'demi-largeur des cages, en diamètres de bille : un bord plein de chaque côté des alvéoles'}
    for nom, rc, z, dz, dw in (('roulement_ecrou_vis_cage', 'r_crv', 'z_rv', 'dz_rv', 'Dw_rv'), ('roulement_ecrou_cannelure_cage', 'r_cr', 'z_rc', 'dz_r', 'Dw_r')):
        P[nom]['construction'][0] = {'fusion': [{'revolution': {'profil': [
            [f'{rc} - k_cg * {dw} / 2', f'{z} {s} {dz} - k_lg * {dw}'], [f'{rc} + k_cg * {dw} / 2', f'{z} {s} {dz} - k_lg * {dw}'],
            [f'{rc} + k_cg * {dw} / 2', f'{z} {s} {dz} + k_lg * {dw}'], [f'{rc} - k_cg * {dw} / 2', f'{z} {s} {dz} + k_lg * {dw}']]}} for s in '-+']}

    # Marquage au laser sur la face visible des deux brides (côté poulies) : marque et désignation du catalogue, entre deux trous de fixation
    c['e_tx'] = {'valeur': 0.03, 'unite': 'mm', 'deduite': 'épaisseur de dessin du marquage'}
    c['h_gv'] = {'valeur': 2.2, 'unite': 'mm', 'deduite': 'hauteur des caractères du marquage (non publié : place et taille déduites)'}
    for nom, r, z, bas, ecl, ap in (('roulement_ecrou_vis_marquage', 'P1 / 2', 'z_fv1', False, -0.95, 'roulement_ecrou_vis_bague_ext'),
                                    ('roulement_ecrou_cannelure_marquage', 'P3 / 2', 'z_fc0', True, 0.95, 'roulement_ecrou_cannelure_bague_ext')):
        F['pieces'].insert(F['pieces'].index(P[ap]) + 1, {
            'nom': nom, 'groupe': 'scara_j3j4', 'matiere': 'encre', 'matiere_source': {'deduite': 'marquage au laser (gris sombre)'}, 'animation': 'fixe', 'eclate': [ecl],
            'carter': False, 'role': 'marquage de la bride : marque et désignation', 'construction': [{'motif': {
                'forme': {'texte': {'t': 'THK  BNS 2020', 'h': 'h_gv', 'z': [0, 'e_tx'], 'centre': [0, 0]}}, 'nombre': 2, 'rayon': r, 'depart': 90, 'z': z,
                'variantes': [{'rotation': [{'axe': 'y', 'angle': 180}] * bas + [{'axe': 'z', 'angle': -90}]}]}}]})
        for e in F['sous_ensembles']:
            if ap in e['pieces']:
                e['pieces'].insert(e['pieces'].index(ap) + 1, nom)

    # maillage : segments écrits dans la fiche (× 2 sur le site)
    for n, p in P.items():
        if n in ('tige', 'gorge_helicoidale') or n.startswith('cannelure'):
            continue                                                  # la tige est celle du robot (faire_atelier_glb.py) : contrôles seuls
        for f in formes(p['construction']):
            for genre, seg in (('sphere', 10), ('tore', 64), ('revolution', None), ('cylindre', None)):
                if genre in f and 'segments' in f[genre] and not (genre == 'cylindre' and f[genre].get('r') == 'rg'):
                    f[genre].pop('segments')
                    if seg or '_bague_' in n:                         # bague et gorge : mêmes méridiens, soustraction sans arête double
                        f[genre]['segments'] = seg or 64
            if 'tore' in f:
                f['tore']['segments_section'] = 8
            if 'helice' in f:
                f['helice'].update(segments=32, segments_section=8)
    # la tige et sa gorge (215 000 triangles à elles deux) ne servent qu'aux contrôles : l'atelier garde la tige du robot
    F['budget']['site'] = {'corde': 0.008, 'mini': 32, 'triangles': 640000, 'piece': 150000}
    F['integration']['lmin'] = 16


def formes(o):
    """Tous les objets JSON d'une construction, dans l'ordre."""
    if isinstance(o, dict):
        yield o
        for v in o.values():
            yield from formes(v)
    elif isinstance(o, list):
        for v in o:
            yield from formes(v)


def fiche():
    A = json.load(open(SOURCE, encoding='utf-8'))
    F = copy.deepcopy(A)
    F['identite'] = dict(A['identite'], nom='scara_vis_a_billes_cannelee_bns2020', reference='BNS2020',
                         titre='Vis à billes cannelée THK BNS 2020 (SR-3iA, axes 3 et 4)',
                         type='vis à billes cannelée à écrous tournants (Ball Screw/Spline, BNS « Heavy Load », sans précharge) : un écrou '
                              'de vis et un écrou de cannelure, chacun avec son roulement support à bride, sur une tige creuse',
                         demande='Plan des fiches, n° 7 : la vraie vis du SR-3iA (tige φ20 creuse φ14, FANUC fig. 4.1 (a)), BNS 2020 du '
                                 'type « Heavy Load », pas de 20, reprise de la fiche BNS 2020A (tige, poulies, moteur, cotes de l’atelier).')
    cotes = {}
    for k, v in A['cotes'].items():
        if k in RELEVES:
            val, ou = RELEVES[k]
            cotes[k] = {'valeur': val, 'unite': UNITES.get(k, v.get('unite', 'mm')), 'source': 'T3', 'ou': ou}
        elif k in DEDUITES:
            e, u, j = DEDUITES[k]
            cotes[k] = {'expr': e, 'unite': u, 'deduite': j}
        else:
            cotes[k] = copy.deepcopy(v)
        if k == 'k_c':                                   # les cotes propres au roulement de vis suivent le pas des billes
            for n in ('Dw_rv', 'e_biv', 'e_bev', 'r_biv', 'r_crv', 'n_brv', 'dz_rv'):
                e, u, j = DEDUITES[n]
                cotes[n] = {'expr': e, 'unite': u, 'deduite': j}
    manque = set(RELEVES) - set(cotes)
    assert not manque, manque
    for k, v in cotes.items():                           # nombres écrits comme valeurs, expressions comme expr
        if 'expr' in v:
            try:
                v['valeur'] = float(v['expr']) if '.' in v['expr'] else int(v['expr'])
                del v['expr']
            except ValueError:
                pass
    # La tige est celle du SR-3iA de l'atelier, à sa place quand d3 = 0 (faire_atelier_glb.py, sr3ia_scara : le repère de la tige est à 107 mm
    # sous celui de la vis) : du collier de la butée basse (z 100 de la tige) à son bout haut (z 554). Les gorges gardent leur phase (z_g0 décalé
    # de huit pas entiers) : les billes des deux écrous y roulent.
    for k, val, j in (('z_t0', -7, 'bas de la tige rainurée, dans le collier de la butée basse (z 100 du repère de la tige)'),
                      ('z_t1', 447, 'haut de la tige (z 554 du repère de la tige : 488 mm hors tout avec son bout lisse, tige allongée pour la course de 250 mm de l’atelier)'),
                      ('z_g0', 5, 'début des gorges, 5 mm au-dessus du collier de la butée basse (−155 + 8 pas : même phase que la fiche BNS 2020A)'),
                      ('z_g1', 445, 'fin des gorges, sous le collier de la butée haute (22 pas)')):
        cotes[k] = {'valeur': val, 'unite': 'mm', 'deduite': 'imposé par l’atelier (faire_atelier_glb.py, sr3ia_scara ; tige à d3 = 0) : ' + j}
    F['cotes'] = cotes
    pieces = []
    for p in A['pieces']:
        p = copy.deepcopy(p)
        if p['nom'].startswith('roulement_ecrou_vis'):
            p = renommer(p, VIS_ROUL)
        # gorge_helicoidale : l'ordre des outils de la fiche BNS 2020A (l'hélice d'abord, puis ce qui dépasse de la tige et les cannelures). Sur la
        # tige de 330 mm il laissait une arête à trois faces à la finesse 2 et l'hélice passait en dernier ; sur la tige du SR-3iA (454 mm) c'est
        # l'inverse : seul l'ordre de la fiche donne un maillage fermé (contrôle « maillage » de controler_composant.py).
        pieces.append(p)
    F['pieces'] = textes(pieces)
    F['controle'] = copy.deepcopy(A['controle'])
    for m in F['controle']['mesures']:
        if m.get('piece') == 'roulement_ecrou_vis_billes':
            m['composantes'] = '2 * n_brv'
    F['coherence'] = A['coherence'] + COHERENCE_PLUS
    # là où la gorge de vis croise une gorge de cannelure, la bille passe dans la pellicule de piste de la cannelure (rendue
    # comme matière, de rg à rg + e_g) : recouvrement de l'ordre de 1 %, que la mesure par rayons fait passer d'un côté ou de
    # l'autre du seuil selon la boîte de l'ensemble
    # les pellicules de cannelure partagent la paroi de leur gorge avec la tige et la gorge hélicoïdale (surfaces confondues,
    # parallèles aux rayons de la mesure) : à la finesse 2, la grille des rayons, réglée sur la boîte de l'ensemble (moteurs
    # écartés par la courroie GT), y lisait jusqu'à 15 % de recouvrement fictif
    F['controle']['contacts_serres'] = F['controle'].get('contacts_serres', []) + [
        [a, b] for a in ('cannelure', 'cannelure_2', 'cannelure_3') for b in ('billes_vis', 'tige', 'gorge_helicoidale')]
    for k in ('fiches', 'sous_ensembles', 'rapports', 'integration', 'apercu', 'groupes'):
        F[k] = textes(A[k])
    F['fiches']['vis_ecrou']['k'] = ('Le pas de la BNS 2020 est de {Ph} mm, celui que l’atelier anime (ECO.pas). '
                                     'À 1 800 mm/s, il faudrait 5 400 tr/min à l’écrou, plus que les {n_adm} tr/min admis : la vitesse '
                                     'publiée du SR-3iA vient sans doute des deux écrous tournés ensemble (non publié).')
    F['budget'] = dict(A['budget'], site={'triangles': 900000, 'piece': 220000})
    texte = json.dumps(F, ensure_ascii=False)
    F['sources'] = [s for s in A['sources'] if f'"source": "{s["id"]}"' in texte] + [T3]
    courroies_gt3(F)
    plaque_j3(F)
    frein_j3(F)
    moteurs_reels(F)
    finitions(F)
    return F


if __name__ == '__main__':
    F = fiche()
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes')

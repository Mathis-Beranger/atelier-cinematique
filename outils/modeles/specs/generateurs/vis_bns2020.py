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
    F['cotes'] = cotes
    pieces = []
    for p in A['pieces']:
        p = copy.deepcopy(p)
        if p['nom'].startswith('roulement_ecrou_vis'):
            p = renommer(p, VIS_ROUL)
        if p['nom'] == 'gorge_helicoidale':
            # à la finesse 2, l'hélice percée d'abord laissait une arête à trois faces au bout de la gorge (z 164, après la reprise
            # du booléen des cannelures) : on retire d'abord ce qui dépasse de la tige et les cannelures, l'hélice en dernier
            outils = p['construction'][1]['percer']
            p['construction'][1]['percer'] = outils[1:] + outils[:1]
        pieces.append(p)
    F['pieces'] = textes(pieces)
    F['controle'] = copy.deepcopy(A['controle'])
    for m in F['controle']['mesures']:
        if m.get('piece') == 'roulement_ecrou_vis_billes':
            m['composantes'] = '2 * n_brv'
    F['coherence'] = A['coherence'] + COHERENCE_PLUS
    for k in ('fiches', 'sous_ensembles', 'rapports', 'integration', 'apercu', 'groupes'):
        F[k] = textes(A[k])
    F['fiches']['vis_ecrou']['k'] = ('Le pas de la BNS 2020 est de {Ph} mm ; l’atelier anime aujourd’hui un pas de 16 mm (ECO.pas). '
                                     'À 1 800 mm/s, il faudrait 5 400 tr/min à l’écrou, plus que les {n_adm} tr/min admis : la vitesse '
                                     'publiée du SR-3iA vient sans doute des deux écrous tournés ensemble (non publié).')
    F['budget'] = dict(A['budget'], site={'triangles': 900000, 'piece': 220000})
    texte = json.dumps(F, ensure_ascii=False)
    F['sources'] = [s for s in A['sources'] if f'"source": "{s["id"]}"' in texte] + [T3]
    return F


if __name__ == '__main__':
    F = fiche()
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes')

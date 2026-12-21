"""Plaque du moteur J3 du SR-3iA (« J3 unit ») : la plaque qui porte le servomoteur de l'axe 3 et coulisse pour tendre la courroie.

FANUC la montre sans cote, vue de dessus, dans le manuel du SR-3iA (B-84024EN/08, p. s-4, fig. 3 (b) : « Bolt position to be
loosened ») : trois vis à desserrer pour libérer la courroie, la plaque qui glisse pour régler la tension (p. s-3, § 7.1.2). Les
cotes sont mesurées sur cette figure, à l'échelle de la largeur du bras J2 (125 mm, fig. 3.2 (a), p. 26) ; l'interface du moteur
(□40, centrage φ30, 2 trous sur φ46) vient du manuel des βiS (B-65302EN/01, fig. 3 (a)) : le carré hachuré de la figure fait
bien 44 × 41 mm, celui d'un moteur de bride 40.

Repère : axe du moteur J3 = z, face d'appui de la bride du moteur en z = 0 (la plaque dessous, de −e_pl à 0) ; x le long du
bras, vers le coude (J2), y en travers, opposé au y mesuré sur la figure (sens déduit : les vis doivent dégager la courroie). Les deux manuels FANUC sont cités par leur numéro (remis aux clients).

Usage : py -3.12 outils/modeles/specs/generateurs/plaque_moteur_j3_sr3ia.py
"""
import json
import os

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(ICI), 'plaque_moteur_j3_sr3ia.json')
CONSULTE = '2026-12-09'

S1, F1 = 'S1', 'F1'
SOURCES = [
    {'id': S1, 'titre': 'FANUC Robot SR-3iA, SR-6iA Mechanical unit Operator’s manual : p. s-3 et s-4 (§ 3, fig. 3 (a) et 3 (b), '
                        '« Bolt position to be loosened », « J3 unit »), p. 26 (fig. 3.2 (a), encombrement : bras J2 de 125 de '
                        'large)',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-84024EN/08', 'consulte': CONSULTE,
     'note': 'manuel remis par FANUC à ses clients : cité par son numéro'},
    {'id': F1, 'titre': 'FANUC AC Servo Motor βiS series, Descriptions : II-3 Outline drawings, fig. 3(a) (β0.2/5000iS, '
                        'β0.3/5000iS), p. 124',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-65302EN/01', 'consulte': CONSULTE,
     'note': 'manuel remis par FANUC à ses clients : cité par son numéro'},
]
FIG = 'p. s-4, fig. 3 (b) : '
MES = ('mesurée sur la fig. 3 (b) de B-84024EN, p. s-4 (vue de dessus non cotée), à l’échelle de la largeur du bras J2 (125 mm, '
       'fig. 3.2 (a), p. 26 ; 500 px pour 125 mm, soit 4 px/mm ; axe du moteur au centre du carré hachuré) : ')


def s(v, u, ou, src=S1):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, j):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': j}


def fiche():
    C = {
        'b_bras': s(125, 'mm', 'p. 26, fig. 3.2 (a) : largeur du bras J2, échelle de la mesure de la fig. 3 (b)'),
        'n_desserre': s(3, '-', FIG + '« Bolts to be loosened » : trois vis cerclées'),
        'n_vis': s(6, '-', FIG + 'six têtes de vis sur la plaque (trois cerclées, trois autres)'),
        'c_b': s(40, 'mm', 'fig. 3(a), p. 124, vue de face : bride carrée □40 (le carré hachuré de la fig. 3 (b) mesure 44 × 41 mm)', F1),
        'D_c': s(30, 'mm', 'fig. 3(a), p. 124 : centrage φ30 (0 / −0,021)', F1),
        'L_c': s(2.5, 'mm', 'fig. 3(a), p. 124, vue de côté : saillie du centrage', F1),
        'P_t': s(46, 'mm', 'fig. 3(a), p. 124 : « 2-φ4.5 ON φ46 D.B.C. »', F1),
        'a_t': s(45, 'deg', 'fig. 3(a), p. 124, vue de face : trous à 45°', F1),
        'd_t': s(4.5, 'mm', 'fig. 3(a), p. 124 : trous φ4,5 de la bride (vis M4)', F1),
        'D_col': s(20, 'mm', 'fig. 3(a), p. 124 : collet φ20 devant le centrage', F1),
        # contour de la plaque (mesuré sur la figure)
        'x_g': d(-53, 'mm', MES + 'bord gauche (côté vis) à 212 px de l’axe du moteur'),
        'x_d': d(34, 'mm', MES + 'bord droit du corps de la plaque à 135 px'),
        'x_o': d(53, 'mm', MES + 'bout de l’oreille à 213 px'),
        'y_h': d(23, 'mm', MES + 'bord haut à 92 px'),
        'y_b': d(-24.5, 'mm', MES + 'bord bas à 98 px'),
        'y_oh': d(19.5, 'mm', MES + 'oreille, bord haut à 79 px'),
        'y_ob': d(-19, 'mm', MES + 'oreille, bord bas à 76 px'),
        'ch_pl': d(2.5, 'mm', MES + 'pans coupés des coins (10 px)'),
        # vis (têtes de 34 px : φ8,5, celles des CHC M5)
        'M_v': d(5, 'mm', MES + 'têtes de 34 px, soit φ8,5 : celles des vis CHC M5 (ISO 4762, dk = 8,5)'),
        'x_A': d(-43.75, 'mm', MES + 'vis A (cerclée), en haut à gauche : (−175, +72) px'),
        'y_A': d(18, 'mm', MES + 'vis A'),
        'x_B': d(-43.75, 'mm', MES + 'vis B, en bas à gauche : (−175, −40) px'),
        'y_B': d(-10, 'mm', MES + 'vis B'),
        'x_C': d(27.75, 'mm', MES + 'vis C, à droite du moteur : (111, +67) px'),
        'y_C': d(16.75, 'mm', MES + 'vis C'),
        'x_D': d(27.75, 'mm', MES + 'vis D : (111, −68) px'),
        'y_D': d(-17, 'mm', MES + 'vis D'),
        'x_E': d(43.75, 'mm', MES + 'vis E (cerclée), dans l’oreille : (175, +49) px'),
        'y_E': d(12.25, 'mm', MES + 'vis E'),
        'y_F': d(-12.5, 'mm', MES + 'vis F (cerclée), dans l’oreille : (175, −50) px'),
        # déduites
        'e_pl': d(6, 'mm', 'épaisseur de la plaque (non publiée) : 1,2 d de filet pour les vis M4 du moteur, plaque en aluminium'),
        'c_fente': d(3, 'mm', 'course de réglage de la tension de chaque côté (non publiée) : les vis A, E, F passent dans des '
                     'lumières allongées le long du bras, sens où la plaque glisse (« J3 unit », p. s-3 et s-4)'),
        'd_pass': d(5.5, 'mm', 'passage des vis M5 (ISO 273, série moyenne)'),
        'jeu_c': d(0.05, 'mm', 'alésage de centrage du moteur : φ30 H7, rendu avec un jeu de 0,05'),
        'L_v': d(16, 'mm', 'longueur des vis M5 : la plaque (6) et 10 de filet dans le bras (non publiée)'),
        'dk': d(8.5, 'mm', 'tête des vis CHC M5 (ISO 4762 : dk 8,5, k 5, s 4)'),
        'k_v': d(5, 'mm', 'hauteur de tête des vis CHC M5 (ISO 4762)'),
        's_v': d(4, 'mm', 'six pans creux des vis CHC M5 (ISO 4762)'),
        't_s': d(2.5, 'mm', 'profondeur du six pans creux (ISO 4762, t min 2,5)'),
        'M_t': d(4, 'mm', 'vis du moteur : M4, celles qui passent dans les trous φ4,5 de la bride (fig. 3(a) de B-65302EN), '
                 'taraudées dans la plaque'),
        'ch_v': d(0.5, 'mm', 'chanfreins des vis CHC (ISO 4762 : arêtes cassées, non cotées)'),
        'rho_alu': d(2.7, 'g/cm³', 'masse volumique de l’aluminium'),
        'rho_acier': d(7.85, 'g/cm³', 'masse volumique de l’acier'),
    }
    contour = [['x_g + ch_pl', 'y_b'], ['x_d', 'y_b'], ['x_d', 'y_ob'], ['x_o - ch_pl', 'y_ob'], ['x_o', 'y_ob + ch_pl'],
               ['x_o', 'y_oh - ch_pl'], ['x_o - ch_pl', 'y_oh'], ['x_d', 'y_oh'], ['x_d', 'y_h'], ['x_g', 'y_h'],
               ['x_g', 'y_b + ch_pl']]

    # sens de y : la figure est une vue de dessus sans repère ; lue telle quelle, la vis B tombait dans un brin de la courroie de l'axe 3.
    # DÉDUIT : la plaque est posée en miroir (y de la figure compté vers l'autre flanc du bras), seul sens où les six vis dégagent la courroie.
    contour = [[x, f'-({y})'] for x, y in reversed(contour)]

    def fente(x, y):
        # lumière allongée le long de x : enveloppe de deux cercles (passage M5) à ± c_fente
        return {'prisme': {'contours': [{'entoure': {'cercles': [[f'{x} - c_fente', y, 'd_pass / 2'],
                                                               [f'{x} + c_fente', y, 'd_pass / 2']]}}],
                           'couches': [{'z': '-e_pl - 1'}, {'z': 1}]}}

    def trou(x, y):
        return {'trou': {'d': 'd_pass', 'z': ['-e_pl', 0], 'centre': [x, y]}}

    def vis(x, y):
        # vis CHC M5, tête sur la face haute de la plaque, tige dans la plaque et le bras
        return {'revolution': {'profil': [[0, '-e_pl - L_v + 2'], ['M_v / 2', '-e_pl - L_v + 2', {'chanfrein': 'ch_v'}],
                                          ['M_v / 2', 0], ['dk / 2', 0, {'chanfrein': 'ch_v'}],
                                          ['dk / 2', 'k_v', {'chanfrein': 'ch_v'}], [0, 'k_v']]}}

    def place(forme, x, y):
        return {'transformer': {'forme': forme, 'translation': [x, y, 0]}}

    six_pans = {'hexagone': {'s': 's_v', 'z': ['k_v - t_s', 'k_v + 1']}}
    pieces = [
        {'nom': 'plaque', 'groupe': 'plaque_j3', 'matiere': 'alu',
         'matiere_source': {'deduite': 'plaque en aluminium (matière non publiée ; la fig. 3 (b) la montre nue, comme les pièces '
                                       'usinées du bras)'},
         'role': 'plaque du moteur J3 (« J3 unit ») : porte le moteur □{c_b} et coulisse sur {n_desserre} vis pour tendre la courroie',
         'animation': 'fixe', 'eclate': [-0.6], 'fiche': 'plaque_j3_plaque', 'carter': False,
         'construction': [
             {'prisme': {'contours': [{'polygone': contour}], 'couches': [{'z': '-e_pl'}, {'z': 0}]}},
             {'percer': [{'cylindre': {'r': 'D_c / 2 + jeu_c', 'z': ['-e_pl - 1', 1]}},
                         {'motif': {'forme': {'taraudage': {'M': 'M_t', 'z': ['-e_pl', 0]}}, 'nombre': 2, 'rayon': 'P_t / 2',
                                    'depart': 'a_t', 'pas': 180, 'tourner': False}},
                         fente('x_A', '-y_A'), fente('x_E', '-y_E'), fente('x_E', '-y_F'),
                         trou('x_B', '-y_B'), trou('x_C', '-y_C'), trou('x_D', '-y_D')]}]},
        {'nom': 'vis_reglage', 'groupe': 'plaque_j3', 'matiere': 'acier_phosphate',
         'matiere_source': {'deduite': 'vis CHC en acier noirci (ISO 4762, classe 12.9 : finition non publiée)'},
         'role': '{n_desserre} vis CHC M5 dans des lumières : à desserrer pour libérer ou tendre la courroie (fig. 3 (b))',
         'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'plaque_j3_vis_reglage', 'carter': False,
         'construction': [{'fusion': [place(vis(0, 0), 'x_A', '-y_A'), place(vis(0, 0), 'x_E', '-y_E'),
                                      place(vis(0, 0), 'x_E', '-y_F')]},
                          {'percer': [place(six_pans, 'x_A', '-y_A'), place(six_pans, 'x_E', '-y_E'),
                                      place(six_pans, 'x_E', '-y_F')]}]},
        {'nom': 'vis_fixes', 'groupe': 'plaque_j3', 'matiere': 'acier_phosphate',
         'matiere_source': {'deduite': 'vis CHC en acier noirci (ISO 4762, classe 12.9 : finition non publiée)'},
         'role': 'trois autres vis CHC M5 de la plaque, qu’on ne desserre pas pour la tension (rôle non publié)',
         'animation': 'fixe', 'eclate': [0, 1.0], 'fiche': 'plaque_j3_vis_fixe', 'carter': False,
         'construction': [{'fusion': [place(vis(0, 0), 'x_B', '-y_B'), place(vis(0, 0), 'x_C', '-y_C'),
                                      place(vis(0, 0), 'x_D', '-y_D')]},
                          {'percer': [place(six_pans, 'x_B', '-y_B'), place(six_pans, 'x_C', '-y_C'),
                                      place(six_pans, 'x_D', '-y_D')]}]},
    ]
    F = {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'plaque_j3', 'nom': 'plaque_moteur_j3_sr3ia',
                     'titre': 'Plaque du moteur J3 du SR-3iA (« J3 unit », tension de la courroie)', 'fabricant': 'FANUC',
                     'reference': 'J3 unit (B-84024EN, fig. 3 (b))',
                     'type': 'plaque support de moteur coulissante, réglage de la tension de courroie',
                     'demande': 'Plan des fiches, n° 9 : plaque coulissante du moteur J3, 3 vis, réglage de tension ([FANUC-SR] '
                                'p. s-4, fig. 3 (b), (c)).'},
        'sources': SOURCES,
        'cotes': C,
        'coherence': [
            {'titre': 'Le carré du moteur tient dans la plaque', 'a': 'c_b / 2', 'b': 'min(y_h, -y_b, x_d)', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Les têtes des vis A, C, D ne recouvrent pas la bride □40 du moteur', 'a': 'c_b / 2 + dk / 2',
             'b': 'min(abs(x_A), abs(x_C))', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Lumières dans l’oreille', 'a': 'x_E + c_fente + d_pass / 2', 'b': 'x_o', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Six vis comptées sur la figure', 'a': 'n_vis', 'b': '2 * n_desserre', 'tol': 0}],
        'groupes': [{'nom': 'plaque_j3', 'parent': None, 'role': 'plaque du moteur J3 et ses vis : fixes'}],
        'pieces': pieces,
        'rapports': {},
        'integration': {'titre': 'plaque du moteur J3', 'titre_de': 'la plaque du moteur J3', 'u': 8, 'ao': 6, 'lmin': 40,
                        'appui': 0},
        'fiches': {
            'org_plaque_j3': {'t': 'Plaque du moteur J3', 'cat': 'struct', 's': 'FANUC SR-3iA · « J3 unit »',
                              'r': 'Le moteur de l’axe 3 est vissé sur cette plaque, qui coulisse dans le bras 2 : en l’éloignant de l’écrou '
                                   'de vis, on tend la courroie crantée de l’axe 3.',
                              'c': 'FANUC fait desserrer trois vis (manuel B-84024EN, fig. 3 (b)) : elles passent dans des lumières, la '
                                   'plaque glisse, puis on les resserre. Les trois autres vis ne servent pas au réglage. Épaisseur de 6 mm '
                                   'et vis M5 : déduites, FANUC ne les publie pas.',
                              'e': 'Après un changement de courroie ou de moteur : régler la tension, puis resserrer les trois vis.'},
            'plaque_j3_plaque': {'t': 'Plaque coulissante', 'cat': 'struct', 's': 'Aluminium, 6 mm (déduit)',
                                 'r': 'Porte le moteur de l’axe 3 par sa bride □40 ; trois lumières, au lieu de trous ronds, la laissent '
                                      'glisser le long de la courroie.'},
            'plaque_j3_vis_reglage': {'t': 'Vis de réglage de la tension', 'cat': 'struct', 's': 'CHC M5 dans des lumières (déduit)',
                                      'r': 'Les trois vis que FANUC fait desserrer pour tendre ou détendre la courroie de l’axe 3.',
                                      'e': 'Les resserrer après le réglage de la tension.'},
            'plaque_j3_vis_fixe': {'t': 'Vis de la plaque', 'cat': 'struct', 's': 'CHC M5 (déduit)',
                                   'r': 'Trois autres vis de la plaque, qu’on ne desserre pas pour régler la tension (leur rôle n’est pas '
                                        'publié).'},
        },
        'sous_ensembles': [{'id': 'plaque_j3', 't': 'Plaque du moteur J3', 'cat': 'struct',
                            'pieces': ['plaque', 'vis_reglage', 'vis_fixes'],
                            'r': 'Le moteur J3 est vissé sur cette plaque. On desserre {n_desserre} vis, on fait glisser la plaque '
                                 'pour tendre la courroie, puis on resserre.'}],
        'apercu': {'facteur_eclate': 1.5},
        'controle': {'tolerance': 0.05,
                     'boite': {'x_min': 'x_g', 'x_max': 'x_o', 'y_min': '-y_h', 'y_max': '-y_b', 'z_min': '-e_pl - L_v + 2',
                               'z_max': 'k_v'},
                     'mesures': [{'piece': 'vis_reglage', 'composantes': 'n_desserre'},
                                 {'piece': 'vis_fixes', 'composantes': 'n_vis - n_desserre'},
                                 {'piece': 'plaque', 'z_min': '-e_pl', 'z_max': 0}]},
        'budget': {'corde': 0.02, 'triangles': 30000, 'piece': 15000},
    }
    return F


if __name__ == '__main__':
    F = fiche()
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes')

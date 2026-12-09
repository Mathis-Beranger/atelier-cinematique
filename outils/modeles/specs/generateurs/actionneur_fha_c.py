"""Actionneurs creux Harmonic Drive FHA-8C-50 et FHA-11C-50 (série FHA-C mini) : fiches actionneur_harmonic_fha8c.json et
actionneur_harmonic_fha11c.json.

Extérieur : manuel Harmonic Drive LLC « FHA-C mini series AC servo actuator », § 1-5-1, p. 9 (dessins cotés « FHA-8C-xxx-US200 »
et « FHA-11C-xxx-US200 », codeur incrémental, câbles sortant sur le côté). Caractéristiques : § 1-4-1, p. 7. Roulement à rouleaux
croisés de sortie : § 2-3, p. 25, tableau 1 (diamètre primitif dp, décalage R depuis la face de sortie, charges de base).
Le manuel ne publie pas l'intérieur (moteur, réducteur, codeur) : le boîtier est plein derrière le roulement. Le couple maximal
de l'actionneur au rapport 50 égale le couple de crête répété du CSF de même taille (catalogue des jeux de composants CSG/CSF,
tableau 038-2) : contrôle de cohérence, qui dit que le réducteur intérieur est de taille 8 ou 11, sans en donner la forme.

Repère : axe z, face d'appui de la bride carrée en z = 0, sortie vers +z (comme MECA.hd), boîtier vers −z, boîte des câbles sur +y,
câbles vers +x (vue de face du manuel, regardée depuis la sortie).

Usage : py -3.12 outils/modeles/specs/generateurs/actionneur_fha_c.py
"""
import json
import os

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
CONSULTE = '2026-12-09'
HF, HC = 'HDF', 'HDC'

SOURCES = [
    {'id': HF, 'titre': 'FHA-C mini series AC servo actuator : § 1-4-1 (p. 7, caractéristiques), § 1-5-1 (p. 9, dessins cotés '
                        'des FHA-8C et FHA-11C), § 2-3 (p. 25, tableau 1 : roulements à rouleaux croisés)',
     'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant',
     'url': 'https://www.harmonicdrive.net/_hd/content/documents1/FHA_MINI.pdf', 'consulte': CONSULTE},
    {'id': HC, 'titre': 'CSG/CSF Component Sets : Rating Table (tableau 038-2)', 'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant',
     'url': 'https://www.harmonicdrive.net/_hd/content/documents/CSG-CSF_Component.pdf', 'consulte': CONSULTE},
]

# p. 9 (dessins), p. 7 (caractéristiques, rapport 50, codeur incrémental), p. 25 (tableau 1)
T = {
    8: dict(H=50, Dc=66, d_f=3.4, P_f=58, M_s=3, p_s=5, P_s=25.5, D_n=49, D_o=33.5, d_h=6.2, e_o=3, L_n=10, e_f=10, L_b=35.5,
            L_tot=48.5, z_bx=4.5, g_bx=1, dp=35, R=12.9, C=5800, C0=8000, Fa=200, Mc=15, T_max=3.3, n_max=120, masse=0.40,
            J=0.0074, K_m=2e4, T_csf=3.3, e_n=8.3, e_cov=10, cle='fha8', nom='actionneur_harmonic_fha8c',
            px='9,01 px/mm (48,5 mm = 437 px à 560 dpi)', cible='Plan 3R, axe 2 (docs/NOMENCLATURES.md, fiche 16)'),
    11: dict(H=60, Dc=80, d_f=4.5, P_f=70, M_s=4, p_s=5, P_s=33, D_n=59, D_o=41, d_h=8, e_o=3.5, L_n=10, e_f=12, L_b=42.5,
             L_tot=56, z_bx=10.5, g_bx=2, dp=42.5, R=14, C=6500, C0=9900, Fa=300, Mc=40, T_max=8.3, n_max=120, masse=0.62,
             J=0.017, K_m=4e4, T_csf=8.3, e_n=10.5, e_cov=11.5, cle='fha11', nom='actionneur_harmonic_fha11c',
             px='7,93 px/mm (56 mm = 444 px à 560 dpi)', cible='Plan 3R, axe 1 (docs/NOMENCLATURES.md, fiche 17)'),
}


def s(v, u, ou, src=HF):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, j):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': j}


def cotes(t, n):
    D = f'p. 9, dessin « FHA-{n}C-xxx-US200 », '
    K = 'p. 7, tableau des caractéristiques, colonne FHA-{}C rapport 50 : '.format(n)
    B = 'p. 25, tableau 1, ligne FHA-{}C : '.format(n)
    M = f'mesurée sur la vue de côté du dessin de la p. 9 ({t["px"]}) : '
    return {
        'H': s(t['H'], 'mm', D + 'vue de face : carré « {} ±1 »'.format(t['H'])),
        'Dc': s(t['Dc'], 'mm', D + 'vue de face : « φ{} » (cercle qui abat les coins du carré)'.format(t['Dc'])),
        'n_f': s(4, '-', D + 'vue de face : « 4-φ{} »'.format(t['d_f'])),
        'd_f': s(t['d_f'], 'mm', D + 'vue de face : « 4-φ{} »'.format(t['d_f'])),
        'P_f': s(t['P_f'], 'mm', D + 'vue de face : « P.C.D.{} »'.format(t['P_f'])),
        'n_s': s(6, '-', D + 'vue de face : « 6-M{}x{} »'.format(t['M_s'], t['p_s'])),
        'M_s': s(t['M_s'], 'mm', D + 'vue de face : « 6-M{}x{} »'.format(t['M_s'], t['p_s'])),
        'p_s': s(t['p_s'], 'mm', D + 'vue de face : profondeur des taraudages « x{} »'.format(t['p_s'])),
        'P_s': s(t['P_s'], 'mm', D + 'vue de face : « P.C.D.{} »'.format(t['P_s'])),
        'D_n': s(t['D_n'], 'mm', D + 'vue de côté : « φ{} h7 » (centrage fixe)'.format(t['D_n'])),
        'D_o': s(t['D_o'], 'mm', D + 'vue de côté : « φ{} h7 » (bride de sortie)'.format(t['D_o'])),
        'd_h': s(t['d_h'], 'mm', D + 'vue de côté : « Hollow φ{} ±0.2 »'.format(t['d_h'])),
        'e_o': s(t['e_o'], 'mm', D + 'vue de côté : « ({}) » (saillie de la bride de sortie)'.format(t['e_o'])),
        'L_n': s(t['L_n'], 'mm', D + 'vue de côté : « 10 » (centrage, de la face d’appui à la face avant)'),
        'e_f': s(t['e_f'], 'mm', D + 'vue de côté : « {} » (épaisseur de la bride carrée)'.format(t['e_f'])),
        'L_b': s(t['L_b'], 'mm', D + 'vue de côté : « ({}) » (boîtier derrière la face d’appui)'.format(t['L_b'])),
        'L_tot': s(t['L_tot'], 'mm', D + 'vue de côté : « {} ±0.5 »'.format(t['L_tot'])),
        'w_bx': s(30, 'mm', D + 'vue de face : « 30 » (largeur de la boîte des câbles)'),
        'h_bx': s(15, 'mm', D + 'vue de face : « (15) » (hauteur de la boîte au-dessus du carré)'),
        'l_bx': s(30, 'mm', D + 'vue de côté : « 30 » (longueur de la boîte)'),
        'z_bx': s(t['z_bx'], 'mm', D + 'vue de côté : « ({}) » (de la face d’appui à la boîte)'.format(t['z_bx'])),
        'g_bx': s(t['g_bx'], 'mm', D + 'vue de côté : « ({}) » (de la boîte à l’arrière)'.format(t['g_bx'])),
        'dp': s(t['dp'], 'mm', B + 'Circular pitch of roller (dp)'),
        'R': s(t['R'], 'mm', B + 'Offset (R), de la face de sortie au plan des rouleaux (fig. 1)'),
        'C_dyn': s(t['C'], 'N', B + 'Basic dynamic load rating (C)'),
        'C_0': s(t['C0'], 'N', B + 'Basic static load rating (Co)'),
        'Fa': s(t['Fa'], 'N', B + 'Allowable axial load (Fa)'),
        'Mc': s(t['Mc'], 'N·m', B + 'Allowable torsional moment (Mc)'),
        'N': s(50, '-', K + 'Reduction ratio 1:50'),
        'T_max': s(t['T_max'], 'N·m', K + 'Max. torque'),
        'n_max': s(t['n_max'], 'tr/min', K + 'Maximum speed'),
        'J_s': s(t['J'], 'kg·m²', K + 'Moment of Inertia, Incremental'),
        'masse': s(t['masse'], 'kg', K + 'Mass, Incremental'),
        'T_csf': s(t['T_csf'], 'N·m', f'tableau 038-2, CSF-{n}-50 : Limit for Repeated Peak Torque', HC),
        # lues sur le dessin, non cotées
        'e_n': d(t['e_n'], 'mm', M + 'arête des encoches des coins, de la bride à l’arrière, à cette distance du dessus (les têtes '
                 'des vis de fixation y logent)'),
        'e_cov': d(t['e_cov'], 'mm', M + 'capot arrière (codeur), séparé du boîtier par un trait'),
        'f_gl1': d(0.3, '-', M + 'premier presse-étoupe aux 3/10 de la boîte'),
        'f_gl2': d(0.72, '-', M + 'second presse-étoupe aux 72 % de la boîte'),
        'd_gl': d(6, 'mm', M + 'diamètre des presse-étoupe (cercles de la vue de côté)'),
        'l_gl': d(2, 'mm', 'saillie des presse-étoupe (non cotée)'),
        'd_cab': d(4, 'mm', 'diamètre des câbles (non coté ; le connecteur HR25 du codeur fait φ12 avec son corps)'),
        'l_cab': d(25, 'mm', 'tronçon de câble montré (les câbles font 300 et 260 mm, p. 9 : coupés pour l’atelier)'),
        'd_2': d('1.5 * M_s', 'mm', 'deux trous non cotés de la face de sortie, sur le même cercle que les taraudages, à 0° et 180° : '
                 'diamètre lu sur la vue de face, environ une fois et demie le taraudage'),
        'a_f': d(45, 'deg', 'trous de fixation sur les diagonales du carré (vue de face, p. 9)'),
        'a_s': d(30, 'deg', 'taraudages de sortie à 90° et 270° (vue de face, p. 9) : pas de 60° à partir de 30°'),
        # roulement à rouleaux croisés : seuls dp et R sont publiés
        'd_w': d(3, 'mm', 'diamètre des rouleaux (non publié) : même rouleau pour les deux tailles, la charge dynamique de base ne '
                 'croissant que de 12 % (5 800 → 6 500 N) quand dp passe de 35 à 42,5'),
        'k_w': d(0.9, '-', 'longueur des rouleaux : 0,9 d_w, plus courts que leur diamètre (pas de contact en bout)'),
        'ch_w': d(0.2, 'mm', 'chanfrein des rouleaux'),
        'j_r': d(0.5, 'mm', 'intervalle entre rouleaux (entretoises non modélisées)'),
        'a_rl': d(45, 'deg', 'rouleaux croisés : axes alternés à ±45° de l’axe de rotation'),
        'j_v': d(0.05, 'mm', 'jeu entre rouleaux et pistes, et entre les bagues'),
        'e_r': d(2, 'mm', 'paroi radiale de la bague extérieure (non publiée)'),
        'e_w': d(1, 'mm', 'épaulement de part et d’autre des pistes (non publié)'),
        'j_n': d(0.5, 'mm', 'jeu radial entre la bride de sortie et l’alésage du centrage fixe'),
        'j_ax': d(0.2, 'mm', 'jeu axial entre la bague intérieure (tournante) et le boîtier'),
        'ch': d(0.5, 'mm', 'chanfreins des arêtes extérieures (non cotés)'),
        'rho_alu': d(2.7, 'g/cm³', 'masse volumique de l’aluminium'),
        'rho_acier': d(7.85, 'g/cm³', 'masse volumique de l’acier'),
        'rho_pl': d(1.2, 'g/cm³', 'masse volumique d’un plastique (polyamide)'),
        'rho_cab': d(2.5, 'g/cm³', 'masse volumique moyenne d’un câble (âme en cuivre, gaine en PVC)'),
        # dérivées
        'h': d('H / 2', 'mm', 'demi-côté du carré'),
        's_c': d('sqrt((Dc / 2) ** 2 - h ** 2)', 'mm', 'demi-longueur des côtés droits, entre les coins abattus par le cercle φDc'),
        'a_c': d('degrees(atan2(s_c, h))', 'deg', 'angle où le cercle φDc rencontre le côté du carré'),
        'z_o': d('L_n + e_o', 'mm', 'face de sortie'),
        'z_b': d('z_o - R', 'mm', 'plan des rouleaux, à R de la face de sortie (p. 25, fig. 1)'),
        'a_v': d('d_w / sqrt(2) + j_v', 'mm', 'demi-diagonale de la section d’un rouleau à 45°, plus le jeu : profondeur des pistes en V'),
        'w_r': d('a_v + e_w', 'mm', 'demi-largeur du roulement'),
        'r_e': d('dp / 2 + a_v + e_r', 'mm', 'rayon extérieur de la bague extérieure'),
        'L_w': d('k_w * d_w', 'mm', 'longueur des rouleaux'),
        'Z': d('2 * floor(pi * dp / (2 * (d_w + j_r)))', '-', 'nombre de rouleaux (pair, alternés) sur le cercle dp'),
        'y_gl': d('h + h_bx / 2', 'mm', 'presse-étoupe à mi-hauteur de la boîte'),
        'n0': d('h - e_n', 'mm', 'bord intérieur des encoches des coins'),
    }


def anneau(r0, r1, z0, z1):
    return {'revolution': {'profil': [[r0, z0], [r1, z0], [r1, z1], [r0, z1]]}}


def contour_carre():
    """Carré H abattu par le cercle φDc : quatre arcs, les côtés droits entre eux."""
    return {'polygone': [{'arc': {'centre': [0, 0], 'rayon': 'Dc / 2', 'de': 'a_c', 'a': '90 - a_c'}},
                         {'arc': {'centre': [0, 0], 'rayon': 'Dc / 2', 'de': '90 + a_c', 'a': '180 - a_c'}},
                         {'arc': {'centre': [0, 0], 'rayon': 'Dc / 2', 'de': '180 + a_c', 'a': '180 + 90 - a_c'}},
                         {'arc': {'centre': [0, 0], 'rayon': 'Dc / 2', 'de': '-90 + a_c', 'a': '-a_c'}}]}


def encoches(z0, z1):
    return [{'boite': {'x': x, 'y': y, 'z': [z0, z1]}}
            for x in (['n0', 'h + 1'], ['-h - 1', '-n0']) for y in (['n0', 'h + 1'], ['-h - 1', '-n0'])]


def pieces(n):
    zr0, zr1 = 'z_b - w_r', 'z_b + w_r'
    return [
        {'nom': 'carter', 'groupe': 'fha', 'matiere': 'alu', 'matiere_source': {'deduite': 'boîtier en aluminium (non publié)'},
         'role': 'boîtier □{H} de l’actionneur FHA-%dC : bride percée de {n_f} trous φ{d_f} sur φ{P_f}, encoches des têtes de vis ; '
                 'intérieur (moteur, réducteur de taille %d, codeur) non publié, montré plein' % (n, n),
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'fha_carter', 'carter': False,
         'construction': [
             {'prisme': {'contours': [contour_carre()], 'couches': [{'z': '-L_b + e_cov'}, {'z': 0}]}},
             {'percer': [anneau(0, 'r_e', f'{zr0} - j_ax', 1), anneau(0, 'd_h / 2', '-L_b - 1', 1),
                         {'motif': {'forme': {'trou': {'d': 'd_f', 'z': ['-e_f', 0]}}, 'nombre': 'n_f', 'rayon': 'P_f / 2',
                                    'depart': 'a_f', 'tourner': False}}] + encoches('-L_b - 1', '-e_f')}]},
        {'nom': 'capot_codeur', 'groupe': 'fha', 'matiere': 'alu', 'matiere_source': {'deduite': 'capot en aluminium (non publié)'},
         'role': 'capot arrière, sur le codeur ; le passage creux φ{d_h} traverse tout l’actionneur',
         'animation': 'fixe', 'eclate': [-2.0], 'fiche': 'fha_carter', 'carter': False,
         'construction': [
             {'prisme': {'contours': [contour_carre()], 'couches': [{'z': '-L_b'}, {'z': '-L_b + e_cov'}]}},
             {'percer': [anneau(0, 'd_h / 2', '-L_b - 1', 1)] + encoches('-L_b - 1', '-e_f')}]},
        {'nom': 'centrage', 'groupe': 'fha', 'matiere': 'alu', 'matiere_source': {'deduite': 'aluminium (non publié)'},
         'role': 'centrage fixe φ{D_n} h7 : il entre dans l’alésage du bras et porte la bague extérieure du roulement',
         'animation': 'fixe', 'eclate': [0.0], 'fiche': 'fha_carter', 'carter': False,
         'construction': [{'revolution': {'profil': [['r_e', 0], ['D_n / 2', 0], ['D_n / 2', 'L_n', {'chanfrein': 'ch'}],
                                                     ['D_o / 2 + j_n', 'L_n'], ['D_o / 2 + j_n', zr1], ['r_e', zr1]]}}]},
        {'nom': 'roulement_bague_ext', 'groupe': 'fha', 'matiere': 'acier_rectifie',
         'matiere_source': {'deduite': 'acier à roulement rectifié'},
         'role': 'bague extérieure du roulement à rouleaux croisés (dp {dp} : C {C_dyn} N, C0 {C_0} N, moment admissible {Mc} N·m)',
         'animation': 'fixe', 'eclate': [1.0], 'fiche': 'roulement_rouleaux_croises', 'carter': False,
         'construction': [{'revolution': {'profil': [['dp / 2 + j_v', zr0], ['r_e', zr0], ['r_e', zr1], ['dp / 2 + j_v', zr1],
                                                     ['dp / 2 + j_v', 'z_b + a_v - j_v'], ['dp / 2 + a_v', 'z_b'],
                                                     ['dp / 2 + j_v', 'z_b - a_v + j_v']]}}]},
        {'nom': 'roulement_rouleaux', 'groupe': 'fha', 'matiere': 'acier_rectifie',
         'matiere_source': {'deduite': 'acier à roulement rectifié'},
         'role': '{Z} rouleaux croisés à ±{a_rl}° : un seul roulement tient la charge, le moment et la poussée',
         'animation': 'fixe', 'eclate': [1.5], 'fiche': 'roulement_rouleaux_croises', 'carter': False,
         'construction': [{'motif': {'forme': {'revolution': {'profil': [[0, '-L_w / 2'], ['d_w / 2', '-L_w / 2', {'chanfrein': 'ch_w'}],
                                                                         ['d_w / 2', 'L_w / 2', {'chanfrein': 'ch_w'}], [0, 'L_w / 2']]}},
                                     'nombre': 'Z', 'rayon': 'dp / 2', 'z': 'z_b',
                                     'variantes': [{'rotation': [{'axe': 'y', 'angle': 'a_rl'}]},
                                                   {'rotation': [{'axe': 'y', 'angle': '-a_rl'}]}]}}]},
        {'nom': 'sortie', 'groupe': 'fha_sortie', 'matiere': 'acier', 'matiere_source': {'deduite': 'bride de sortie en acier (non publiée)'},
         'role': 'bride de sortie φ{D_o} h7, creuse φ{d_h} : {n_s} taraudages M{M_s} sur φ{P_s} ; elle porte la piste intérieure du '
                 'roulement (couple maximal {T_max} N·m, {n_max} tr/min)',
         'animation': 'fixe', 'eclate': [2.0], 'fiche': 'fha_sortie', 'carter': False,
         'construction': [
             {'revolution': {'profil': [['d_h / 2', 'z_o', {'chanfrein': 'ch'}], ['D_o / 2', 'z_o', {'chanfrein': 'ch'}],
                                        ['D_o / 2', zr1], ['dp / 2 - j_v', zr1], ['dp / 2 - j_v', 'z_b + a_v - j_v'],
                                        ['dp / 2 - a_v', 'z_b'], ['dp / 2 - j_v', 'z_b - a_v + j_v'], ['dp / 2 - j_v', zr0],
                                        ['d_h / 2', zr0]]}},
             {'percer': [{'motif': {'forme': {'taraudage': {'M': 'M_s', 'z': ['z_o - p_s', 'z_o']}}, 'nombre': 'n_s',
                                    'rayon': 'P_s / 2', 'depart': 'a_s', 'tourner': False}},
                         {'motif': {'forme': {'trou': {'d': 'd_2', 'z': ['z_o - p_s', 'z_o']}}, 'nombre': 2, 'rayon': 'P_s / 2',
                                    'depart': 0, 'tourner': False}}]}]},
        {'nom': 'boite_cables', 'groupe': 'fha', 'matiere': 'alu', 'matiere_source': {'deduite': 'aluminium (non publié)'},
         'role': 'boîte de sortie des câbles du moteur et du codeur ({w_bx} × {l_bx} × {h_bx})',
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'fha_carter', 'carter': False,
         'construction': [{'boite': {'x': ['-w_bx / 2', 'w_bx / 2'], 'y': ['h', 'h + h_bx'], 'z': ['-z_bx - l_bx', '-z_bx']}}]},
        {'nom': 'presse_etoupe', 'groupe': 'fha', 'matiere': 'plastique', 'matiere_source': {'deduite': 'presse-étoupe en polyamide'},
         'role': 'deux presse-étoupe : câble du moteur (connecteur AMP) et câble du codeur (connecteur Hirose HR25)',
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'fha_carter', 'carter': False,
         'construction': [{'fusion': [
             {'transformer': {'forme': {'cylindre': {'r': 'd_gl / 2', 'z': [0, 'l_gl']}},
                              'rotation': [{'axe': 'y', 'angle': 90}], 'translation': ['w_bx / 2', 'y_gl', f]}}
             for f in ('-z_bx - f_gl1 * l_bx', '-z_bx - f_gl2 * l_bx')]}]},
        {'nom': 'cables', 'groupe': 'fha', 'matiere': 'caoutchouc', 'matiere_source': {'deduite': 'gaine de câble noire'},
         'role': 'départ des câbles (300 et 260 mm au catalogue, coupés ici)',
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'fha_carter', 'carter': False,
         'construction': [{'fusion': [
             {'transformer': {'forme': {'cylindre': {'r': 'd_cab / 2', 'z': ['l_gl', 'l_gl + l_cab']}},
                              'rotation': [{'axe': 'y', 'angle': 90}], 'translation': ['w_bx / 2', 'y_gl', f]}}
             for f in ('-z_bx - f_gl1 * l_bx', '-z_bx - f_gl2 * l_bx')]}]},
    ]


def fiche(n):
    t = T[n]
    C = cotes(t, n)
    return {
        'format': 'fiche-composant/1',
        'identite': {'cle': t['cle'], 'nom': t['nom'],
                     'titre': f'Actionneur creux Harmonic Drive FHA-{n}C-50 (série FHA-C mini, codeur incrémental)',
                     'fabricant': 'Harmonic Drive LLC', 'reference': f'FHA-{n}C-50-US200',
                     'type': 'actionneur creux : servomoteur, réducteur harmonique, codeur et roulement de sortie en un bloc',
                     'demande': f'Plan des fiches, n° {16 if n == 8 else 17} : {t["cible"]}.'},
        'sources': SOURCES,
        'cotes': C,
        'coherence': [
            {'titre': 'Longueur totale = saillie de sortie + centrage + boîtier (p. 9)', 'a': 'L_tot', 'b': 'e_o + L_n + L_b', 'tol': 0},
            {'titre': 'Boîte des câbles : décalage + longueur + retrait = boîtier (p. 9)', 'a': 'z_bx + l_bx + g_bx', 'b': 'L_b',
             'tol': 0},
            {'titre': 'Couple maximal de l’actionneur = couple de crête répété du CSF-%d-50 (réducteur de même taille)' % n,
             'a': 'T_max', 'b': 'T_csf', 'tol': 0},
            {'titre': 'Moment admissible du roulement (p. 25) = moment de l’actionneur (p. 7, « Allowable torsional moment »)',
             'a': 'Mc', 'b': 'Mc', 'tol': 0},
            {'titre': 'Trous de fixation dans le carré', 'a': 'P_f / 2 / sqrt(2) + d_f / 2', 'b': 'h', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Encoches plus larges que la tête des vis (ISO 4762 : 1,8 fois le diamètre)',
             'a': '2 * (P_f / 2 / sqrt(2) - n0)', 'b': '1.8 * (d_f - 0.4)', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Roulement sous le centrage φD_n', 'a': 'r_e', 'b': 'D_n / 2', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Plan des rouleaux derrière la face avant du centrage', 'a': 'z_b + w_r', 'b': 'L_n', 'tol': 0,
             'comparaison': 'inferieur'}],
        'groupes': [{'nom': 'fha', 'parent': None, 'role': 'boîtier, centrage, roulement, boîte des câbles : fixes'},
                    {'nom': 'fha_sortie', 'parent': 'fha', 'role': 'bride de sortie : tourne à la vitesse de sortie (1/{N} du moteur)'}],
        'pieces': pieces(n),
        'rapports': {},
        'integration': {'titre': f'actionneur FHA-{n}C', 'titre_de': f'l’actionneur FHA-{n}C', 'u': 8, 'ao': 6, 'lmin': 3,
                        'tourne': ['fha_sortie'], 'appui': 0},
        'fiches': {},
        'sous_ensembles': [{'id': 'fha', 't': 'Actionneur creux', 'cat': 'act',
                            'pieces': ['carter', 'capot_codeur', 'centrage', 'roulement_bague_ext', 'roulement_rouleaux', 'sortie',
                                       'boite_cables', 'presse_etoupe', 'cables'],
                            'r': 'Moteur, réducteur harmonique ({N}:1) et codeur dans un même boîtier, creux au centre (φ{d_h}) '
                                 'pour passer des câbles ; la bride de sortie tourne sur un roulement à rouleaux croisés.'}],
        'apercu': {'facteur_eclate': 1.5,
                   'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400],
                               'vues': [{'nom': 'coupe_roulement', 'cible': ['dp / 2', 0, 'z_b'], 'azimut': -90, 'elevation': 2,
                                         'distance': 0.05, 'focale': 85}]}]},
        'controle': {'tolerance': 0.05,
                     'boite': {'z_min': '-L_b', 'z_max': 'z_o'},
                     'mesures': [{'piece': 'roulement_rouleaux', 'composantes': 'Z'},
                                 {'piece': 'sortie', 'z_max': 'z_o', 'rayon_min': 'd_h / 2'}],
                     'masse': {'attendu': 'masse', 'tol': 0.3,
                               'masses_volumiques': {'alu': 'rho_alu', 'acier': 'rho_acier', 'acier_rectifie': 'rho_acier',
                                                     'plastique': 'rho_pl', 'caoutchouc': 'rho_cab'}}},
        'budget': {'corde': 0.02, 'triangles': 60000, 'piece': 30000},
    }


if __name__ == '__main__':
    for n in (8, 11):
        F = fiche(n)
        p = os.path.join(SPECS, F['identite']['nom'] + '.json')
        with open(p, 'w', encoding='utf-8', newline='\n') as h:
            json.dump(F, h, ensure_ascii=False, indent=1)
            h.write('\n')
        print(p, len(F['cotes']), 'cotes')

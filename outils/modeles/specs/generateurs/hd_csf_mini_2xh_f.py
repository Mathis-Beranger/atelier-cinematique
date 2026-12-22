"""Réducteurs harmoniques Harmonic Drive CSF-8-50-2XH-F et CSF-5-30-2XH-F (série « CSF mini » : réducteur en carter, bride
carrée côté moteur, sortie à bride).

    py -3.12 outils/modeles/specs/generateurs/hd_csf_mini_2xh_f.py

Catalogue Harmonic Drive LLC « Gear Unit CSF mini » : structure (p. 171, fig. 171-1 : roulement à quatre points de contact
côté sortie, couronne logée dans le carter, flexspline en gobelet vissée à la bride de sortie, générateur d'onde livré à part,
monté sur l'arbre du moteur), caractéristiques (p. 170, tableau 170-2), roulement de sortie (p. 173, tableau 173-1 : cercle
primitif dp, déport R), graisses (tableau 173-2), cotes extérieures (p. 184, fig. 184-1, tableau 184-1).

L'intérieur (couronne, flexspline, générateur d'onde) est celui des jeux de composants CSF (hd_csf_composants.py, mêmes noms de
pièces et de groupes que MECA_KIND.hd), avec deux changements déduits : la couronne est réduite au diamètre du centrage φS pour
tenir dans la bride carrée (fig. 171-1 : bague nettement plus petite que le carter), et le moyeu du générateur d'onde est
prolongé jusqu'à la cote D du tableau 184-1. La taille 5 n'existe pas en jeu de composants : ses cotes de jeu sont celles du
CSF-8 à l'échelle 5/8, chacune « deduite » ; ses caractéristiques viennent du tableau 170-2.

Repère des jeux de composants (meca.js : MECA.hd) : axe z, face A de la couronne en z = 0, flexspline et bride de sortie vers +z,
générateur d'onde et moteur vers −z ; la bride carrée encadre la couronne ; « appui » : sa face côté sortie (contre le bras, le
corps φP h7 entre dans l'alésage).
"""
import copy
import json
import os

import hd_csf_composants as H

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
HM = 'HM'
FIG = 'proportion relevée sur la fig. 184-1 (coupe à l’échelle, φP = 51 : taille 14)'
SOURCE_HM = {'id': HM, 'titre': 'Gear Unit CSF mini : p. 170 (tableaux 170-1, 170-2), p. 171 (« Structure », fig. 171-1), p. 173 '
                                '(tableaux 173-1, 173-2), p. 184 (« Flange output: outline dimensions 2XH-F », fig. 184-1, tableau 184-1)',
             'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant', 'pages': 'catalogue CSF Mini Gear Units',
             'url': 'https://www.harmonicdrive.net/_hd/content/documents/CSF-Mini_GearUnits.pdf', 'consulte': H.CONSULTE}

# tableau 184-1 (p. 184), 173-1 (p. 173), 170-2 (p. 170)
U = {
    8: dict(A=43.5, B=31, C=24.5, D=6.5, E=19, F=5.5, G=1.5, H=3, I=0.5, J=2, K=2, ML=2, Lp=3, M=2.2, O=7.3, P=31, Q=20, R=9, S=26, T=3,
            U=32, V=15.5, W=37.5, X=4, MY=3, Yp=4, a=2, Mb=3, c=2, dd=3.4, g_d=28.2, g_w=1.0, masse=100,
            dp=20.5, Rb=7.3, Cb=2160, C0b=1900, Mc=3.46, Nr=50, Dw=2.381, Dw_t='3/32 in', Mvs=1.6, Dvs=3.2,
            Tr=1.8, Trp=3.3, Tav=2.3, Tmp=6.6, Nmax=8500, Nmoy=3500, I_in=3.0e-7,
            cle='hd8xh', plan=18, cible='2R, axes 1 et 2 (docs/NOMENCLATURES.md)'),
    5: dict(A=29, B=20.5, C=15.7, D=4.8, E=12.7, F=3, G=1.3, H=2, I=0.5, J=2, K=2, ML=2, Lp=3, M=1.7, O=4.85, P=20.5, Q=13, R=5, S=17, T=3,
            U=22, V=9.8, W=25, X=3, MY=2, Yp=3, a=2, Mb=2, c=2, dd=2.3, g_d=18.9, g_w=0.7, masse=25,
            dp=13.5, Rb=4.85, Cb=914, C0b=763, Mc=0.89, Nr=30, Dw=1.5875, Dw_t='1/16 in', Mvs=1.6, Dvs=3.2,
            Tr=0.25, Trp=0.5, Tav=0.38, Tmp=0.9, Nmax=10000, Nmoy=6500, I_in=2.5e-8,
            cle='hd5xh', plan=19, cible='3R, axe 3 (docs/NOMENCLATURES.md)'),
}
NOTES = {'A': 'φA, cercle des coins de la bride carrée', 'B': 'B*, longueur hors tout', 'C': 'C, de la face de sortie à la face '
         'côté moteur de la bride carrée', 'D': 'D*, saillie du générateur d’onde au-delà de la bride carrée', 'E': 'E, de la face '
         'de sortie à la bride carrée', 'F': 'F, épaisseur de la bride carrée', 'G': 'G, saillie du centrage φS', 'H': 'H, longueur du centrage φP h7 au-dessus de la bride carrée', 'I': 'I, saillie '
         'de la bride de sortie au-delà du carter', 'J': 'J, position des vis de pression du générateur d’onde', 'M': 'M, profondeur '
         'du centrage φR', 'O': 'O, de la face de sortie au plan des billes', 'P': 'φP h7, corps', 'Q': 'φQ, bride de sortie',
         'R': 'φR H7, centrage de la bride de sortie', 'S': 'φS h6, centrage côté moteur', 'T': 'φT H7, alésage du générateur d’onde '
         '(arbre moteur)', 'U': '□U, bride carrée', 'V': 'φV, cercle des X taraudages de sortie', 'W': 'φW, cercle des trous de la '
         'bride carrée', 'dd': 'φd, trous lisses c-d de la bride carrée', 'g_d': 'g, joint torique fourni (diamètre intérieur)',
         'g_w': 'g, joint torique (section)', 'ML': 'L, filetage des K vis de pression', 'Lp': 'L, longueur des vis de pression',
         'MY': 'Y, filetage des taraudages de sortie', 'Yp': 'Y, profondeur', 'Mb': 'b, filetage des taraudages a-b de la bride carrée'}
COMPTES = {'K': 'K, nombre de vis de pression', 'X': 'X, nombre de taraudages de sortie', 'a': 'a, taraudages de la bride carrée',
           'c': 'c, trous lisses de la bride carrée'}


def s(v, u, ou):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': HM, 'ou': ou}


def d(v, u, j):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': j}


def jeu(n, u):
    """Entrée du tableau des jeux de composants (hd_csf_composants.T) pour la taille n."""
    t = dict(H.T[8])
    t.update(Tr=u['Tr'], Trp=u['Trp'], Tav=u['Tav'], Tmp=u['Tmp'], Nmax=u['Nmax'], Nmoy=u['Nmoy'], I_in=u['I_in'], N=u['Nr'],
             cle=u['cle'] + '_cs', cible=u['cible'])
    if n == 5:
        k = 5 / 8
        for c in ('A', 'B', 'C1', 'C2', 'D', 'F', 'H1', 'J', 'K', 'M', 'Q', 'O', 'a', 'b', 'c'):
            t[c] = round(H.T[8][c] * k, 1)
        t.update(d1=0.2, d2=0.2, d3=0.2, P=None, U1=5, V=u['T'], e=u['J'], f=(u['ML'], u['Lp']), masse=round(H.T[8]['masse'] * k ** 3, 4),
                 q_gr=round(H.T[8]['q_gr'] * k ** 3, 2))
    return t


def cotes(n, u, Cj):
    tb = f'p. 184, tableau 184-1, colonne {n}, '
    C = copy.deepcopy(Cj)
    if n == 5:       # pas de jeu de composants CSF-5 : les cotes « tableau 0xx » du catalogue des jeux deviennent déduites
        perf = {'T_r': 'Rated Torque at input speed 2000rpm', 'T_rp': 'Limit for Repeated Peak Torque', 'T_av': 'Limit for Average Torque',
                'T_mp': 'Limit for Momentary Peak Torque', 'N_max': 'Maximum Input Speed', 'N_moy': 'Limit for Average Input Speed',
                'I_in': 'Moment of Inertia (valeur basse : 2XH)'}
        for k, v in C.items():
            if v.get('source') != H.HD or 'tableau 0' not in v.get('ou', ''):
                continue
            if k in perf:
                C[k] = s(v.get('valeur', v.get('expr')), v['unite'], f'p. 170, tableau 170-2, taille 5, rapport 30 : {perf[k]}')
            else:
                C[k] = d(v.get('valeur', v.get('expr')), v['unite'], 'taille 5 absente du catalogue des jeux de composants (tableau '
                         f'041-1 : tailles 8 et plus) : cote du CSF-8 à l’échelle 5/8 ({v["ou"]})')
        C['V'] = d('uT', 'mm', 'alésage du générateur d’onde : φT H7 du tableau 184-1')
        C['e_vp'] = d('uJ', 'mm', 'vis de pression du générateur d’onde : J du tableau 184-1')
        C['M_vp'] = d('uML', 'mm', 'vis de pression : L = M2 × 3 du tableau 184-1')
        C['U1'] = d(5, 'mm', 'moyeu du générateur d’onde φ5 : 1 mm de paroi autour de l’alésage φ3 pour les vis M2 (le CSF-8 × 5/8 donnerait 4,4), et les tenons d’Oldham restent sous la came')
        C['E']['deduite'] = 'pas de centrage φI (comme la taille 8) : la couronne finit à la face A'
    C['A'] = d('uS', 'mm', 'couronne du réducteur en carter, non publiée : réduite au diamètre du centrage φS pour tenir dans la bride '
                           'carrée (fig. 171-1 : bague nettement plus petite que le carter ; le jeu de composants CSF-8 a φ30 pour □32)')
    C['Q'] = d('r_cs_pied + A / 2 + d1 / 2', 'mm', 'cercle des trous φM de la couronne : à mi-chemin entre le fond des dents et le bord, décalé d’un demi-chanfrein d1 (le fraisage des trous Nc ne tombe pas sur l’arête du chanfrein)')
    C['C2_jeu'], C['H1_jeu'] = C['C2'], C['H1']
    C['C2'] = d('F + (uF - F) / 2 + uD', 'mm', 'moyeu du générateur d’onde prolongé jusqu’à D au-delà de la bride carrée (tableau 184-1)')
    C['H1'] = d('H1_jeu + C2 - C2_jeu', 'mm', 'générateur d’onde allongé comme C2 : le moyeu garde son bout côté flexspline')
    C['B'] = d('C1 + C2', 'mm', 'longueur du jeu de composants dans le carter')
    C['g_dep'] = d(1, 'deg', 'départ des outils de chanfrein de la couronne, hors des sommets du prisme denté (construction)')
    C['g_lor'] = d('1.4 * ug_w', 'mm', 'largeur de la gorge du joint torique (non publiée)')
    C['g_a1'] = d(45, 'deg', 'taraudages a-b sur une diagonale du carré (vue de face de la fig. 184-1)')
    C['g_a2'] = d('g_a1 + 90', 'deg', 'trous lisses c-d sur l’autre diagonale (fig. 184-1)')
    C['g_da'] = d('degrees(atan2(uU / 2, sqrt((uA / 2) ** 2 - (uU / 2) ** 2))) - g_a1', 'deg',
                  'demi-ouverture des coins de la bride carrée, coupés par le cercle φA')
    for k, nm in NOTES.items():
        C['u' + k] = s(u[k], 'mm', tb + nm)
    for k, nm in COMPTES.items():
        C['u' + k] = s(u[k], '-', tb + nm)
    C['u_masse'] = s(u['masse'] / 1000, 'kg', tb + 'Mass (g)')
    tr = f'p. 173, tableau 173-1, taille {n}, '
    C.update({
        'u_dp': s(u['dp'], 'mm', tr + 'Pitch circle dp'), 'u_Rb': s(u['Rb'], 'mm', tr + 'Offset R'),
        'u_Cb': s(u['Cb'], 'N', tr + 'Basic dynamic rated load'), 'u_C0b': s(u['C0b'], 'N', tr + 'Basic static rated load'),
        'u_Mc': s(u['Mc'], 'N·m', tr + 'Allowable moment load'),
        'g_Dw': d(u['Dw'], 'mm', f'billes du roulement de sortie (non publiées) : {u["Dw_t"]}, bille normalisée près de (φP − dp) / 4'),
        'g_Zb': d('floor(pi * u_dp / (1.25 * g_Dw))', '-', 'nombre de billes (non publié) : pas de 1,25 Dw sur le cercle primitif'),
        'g_jb': d(0.02, 'mm', 'jeu des billes dans leurs gorges'),
        'g_j': d(0.1, 'mm', 'jeu entre pièces fixes et tournantes'),
        'g_ch': d(0.3, 'mm', 'chanfreins non cotés'),
        'g_gv': d('0.4 * uF', 'mm', 'marquage du carter : hauteur des caractères'),
        'g_zq0': d('-F - (uF - F) / 2', 'mm', 'face côté moteur de la bride carrée : la couronne (largeur F) est centrée dans la bride'),
        'g_zq1': d('g_zq0 + uF', 'mm', 'face côté sortie de la bride carrée'),
        'g_zsp': d('g_zq0 - uG', 'mm', 'bout du centrage φS'),
        'g_zout': d('g_zq1 + uE', 'mm', 'face de sortie (E au-delà de la bride carrée)'),
        'g_zb': d('g_zout - uO', 'mm', 'plan des billes : O sous la face de sortie'),
        'g_zlv': d('g_zb + g_Dw / 2 + 0.6', 'mm', 'bas de la portée φQ de la bride de sortie, devant les billes (non publié)'),
        # corps, roulement et joint à lèvre : proportions relevées sur la fig. 184-1 (dessinée à l'échelle, φP = 51 pour la taille 14)
        'g_rco': d('0.492 * uP', 'mm', f'{FIG} : au-dessus du centrage φP h7 (longueur H), le corps est à peine plus petit'),
        'g_znz': d('g_zout - uI', 'mm', 'face avant du carter (I sous la face de sortie)'),
        'g_rnz': d('0.47 * uP', 'mm', f'{FIG} : nez du carter, en retrait du corps'),
        'g_lnz': d('0.06 * uP', 'mm', f'{FIG} : longueur du nez'),
        'g_rsj': d('0.442 * uP', 'mm', f'{FIG} : logement du joint de sortie, entre le nez du carter et la bride φQ'),
        'g_rbo': d('0.432 * uP', 'mm', f'{FIG} : diamètre extérieur de la bague extérieure du roulement'),
        'g_hb': d('0.88 * g_Dw', 'mm', f'{FIG} : demi-largeur de la bague extérieure du roulement'),
        'g_zr0': d('g_zb - g_hb', 'mm', 'bague extérieure du roulement : en appui sur l’épaulement du carter'),
        'g_zr1': d('g_zb + g_hb', 'mm', 'bague extérieure du roulement : face contre le joint'),
        'g_zj1': d('g_znz - 0.2', 'mm', 'face du joint, en léger retrait du nez'),
        'g_zjm': d('(g_zj1 + g_zr1) / 2', 'mm', 'dos de la lèvre du joint'),
        'g_ej': d('(g_rsj - uQ / 2) / 4', 'mm', 'épaisseur de l’armature du joint et recul de la lèvre'),
        'g_rjl': d('uQ / 2 + 0.02', 'mm', 'bout de la lèvre, au contact de la bride φQ (construction : 0,02 pour ne pas couper l’acier)'),
        'g_Mvs': d(u['Mvs'], 'mm', 'vis de la bride de sortie : diamètre non publié, le plus gros dont la tête tient entre deux taraudages Y'),
        'g_Dvs': d(u['Dvs'], 'mm', 'lamage de la tête (ISO 4762 : dk + 0,2)'),
        'g_pvs': d('g_Mvs + 0.2', 'mm', 'profondeur du lamage : la tête (k = d, ISO 4762) est noyée de 0,2'),
        'g_rvs': d('min(uV / 2, uQ / 2 - g_Dvs / 2 - 1.5 * g_ch)', 'mm', 'fig. 184-1, vue de face : la vis est à peu près sur le cercle φV ; '
                   'ramenée vers l’axe pour la taille 5, où sa tête toucherait le bord φQ'),
        'g_Lvs': d('1.5 * g_Mvs', 'mm', 'longueur visible de la tige (non publiée)'),
        'g_avs': d('90 + 180 / uX', 'deg', 'fig. 184-1, vue de face : la vis est entre deux taraudages X-Y'),
        'g_zsk': d('z_fd + g_j', 'mm', 'jupe de la bride de sortie : juste devant le fond de la flexspline'),
        'g_rrec': d('r_hc + g_j', 'mm', 'logement du moyeu de la flexspline dans la bride de sortie'),
        'g_rbi': d('u_dp / 2 - g_Dw / 4', 'mm', 'bague intérieure (bride de sortie) : un quart de bille sous le cercle primitif'),
        'g_rbe': d('u_dp / 2 + g_Dw / 4', 'mm', 'bague extérieure (carter) : un quart de bille au-dessus'),
        'g_rin': d('r_cs_pied', 'mm', 'alésage du carter côté moteur : au fond des dents de la couronne, qu’il retient'),
        'g_por': d('0.75 * ug_w', 'mm', 'profondeur de la gorge du joint torique (75 % de la section, non publiée)'),
        'g_rho_alu': d(2.7, 'g/cm³', 'masse volumique de l’aluminium (carter, matière non publiée)'),
        'g_rho_cc': d(1.2, 'g/cm³', 'masse volumique du caoutchouc nitrile'),
    })
    return C


def bride_carree():
    # coins du carré □U coupés par le cercle φA : arcs de ± g_da autour des diagonales
    pts = [{'arc': {'centre': [0, 0], 'rayon': 'uA / 2', 'de': f'{a} - g_da', 'a': f'{a} + g_da'}}
           for a in ('g_a1', 'g_a1 + 90', 'g_a1 + 180', 'g_a1 + 180 + 90')]
    return {'prisme': {'contours': [{'polygone': pts}], 'couches': [{'z': 'g_zq0'}, {'z': 'g_zq1'}]}}


def pieces_carter(ref):
    trous = [{'motif': {'forme': {'taraudage': {'M': 'uMb', 'z': ['g_zq0', 'g_zq1']}}, 'nombre': 'ua', 'rayon': 'uW / 2', 'depart': 'g_a1',
                        'pas': 180, 'tourner': False}},
             {'motif': {'forme': {'trou': {'d': 'udd', 'z': ['g_zq0', 'g_zq1']}}, 'nombre': 'uc', 'rayon': 'uW / 2', 'depart': 'g_a2',
                        'pas': 180, 'tourner': False}}]
    carter = [
        bride_carree(),
        {'unir': [{'revolution': {'profil': [['g_rin', 'g_zsp'], ['uS / 2', 'g_zsp', {'chanfrein': 'g_ch'}], ['uS / 2', 'g_zq1 - 0.5'],
                                             ['uP / 2', 'g_zq1 - 0.5'], ['uP / 2', 'g_zq1 + uH'], ['g_rco', 'g_zq1 + uH + uP / 2 - g_rco'],
                                             ['g_rco', 'g_znz - g_lnz'], ['g_rnz', 'g_znz - g_lnz'], ['g_rnz', 'g_znz', {'chanfrein': 'g_ch'}],
                                             ['g_rin', 'g_znz']]}}]},
        {'percer': [{'revolution': {'profil': [[0, 'g_zsp - 1'], ['g_rin', 'g_zsp - 1'], ['g_rin', '-F'], ['A / 2', '-F'], ['A / 2', 'E'],
                                               ['g_rbe', 'E'], ['g_rbe', 'g_zr0'], ['g_rbo', 'g_zr0'], ['g_rbo', 'g_zr1'], ['g_rsj', 'g_zr1'],
                                               ['g_rsj', 'g_zout + 1'], [0, 'g_zout + 1']]}},
                    {'revolution': {'profil': [['ug_d / 2 - g_j', 'g_zq0 - 1'], ['ug_d / 2 + g_lor', 'g_zq0 - 1'],
                                               ['ug_d / 2 + g_lor', 'g_zq0 + g_por'], ['ug_d / 2 - g_j', 'g_zq0 + g_por']]}}] + trous},
    ]
    sortie = [
        {'revolution': {'profil': [[0, 'C1 + g_j'], ['g_rrec', 'C1 + g_j'], ['g_rrec', 'g_zsk'], ['g_rbi', 'g_zsk', {'chanfrein': 'g_ch'}],
                                   ['g_rbi', 'g_zlv - g_j'], ['uQ / 2', 'g_zlv - g_j'], ['uQ / 2', 'g_zout', {'chanfrein': 'g_ch'}],
                                   ['uR / 2', 'g_zout', {'chanfrein': 'g_ch'}], ['uR / 2', 'g_zout - uM'], [0, 'g_zout - uM']]}},
        {'percer': [{'tore': {'R': 'u_dp / 2', 'r': 'g_Dw / 2 + g_jb', 'z': 'g_zb'}},
                    {'motif': {'forme': {'taraudage': {'M': 'uMY', 'z': ['g_zout - uYp', 'g_zout'], 'fond': 'conique_bas'}},
                               'nombre': 'uX', 'rayon': 'uV / 2', 'depart': 90, 'tourner': False}},
                    {'motif': {'forme': {'lamage': {'d': 'g_Mvs', 'D': 'g_Dvs', 'profondeur': 'g_pvs', 'z': ['g_zout - g_pvs - g_Lvs', 'g_zout']}},
                               'nombre': 1, 'rayon': 'g_rvs', 'depart': 'g_avs', 'tourner': False}}]},
    ]
    vis = [{'vis_iso4762': {'d': 'g_Mvs', 'L': 'g_Lvs', 'z_appui': 'g_zout - g_pvs', 'sens': -1,
                            'cercle': {'nombre': 1, 'rayon': 'g_rvs', 'depart': 'g_avs'}}}]
    bague = [{'revolution': {'profil': [['g_rbe', 'g_zr0 + j_aj', {'chanfrein': 'g_ch'}], ['g_rbo - j_aj', 'g_zr0 + j_aj', {'chanfrein': 'g_ch'}],
                                        ['g_rbo - j_aj', 'g_zr1 - j_aj', {'chanfrein': 'g_ch'}], ['g_rbe', 'g_zr1 - j_aj', {'chanfrein': 'g_ch'}]]}},
             {'percer': [{'tore': {'R': 'u_dp / 2', 'r': 'g_Dw / 2 + g_jb', 'z': 'g_zb'}}]}]
    levre = [{'revolution': {'profil': [['g_rsj - j_aj', 'g_zj1'], ['g_rsj - j_aj', 'g_zr1'], ['g_rsj - g_ej', 'g_zr1'], ['g_rsj - g_ej', 'g_zjm'],
                                        ['uQ / 2 + g_ej', 'g_zjm'], ['g_rjl', '(g_zj1 + g_zjm) / 2'], ['uQ / 2 + g_ej', 'g_zj1']]}}]
    billes = [{'motif': {'forme': {'sphere': {'r': 'g_Dw / 2', 'segments': 16}}, 'nombre': 'g_Zb', 'rayon': 'u_dp / 2', 'z': 'g_zb'}}]
    joint = [{'tore': {'R': 'ug_d / 2 + ug_w / 2', 'r': 'ug_w / 2', 'z': 'g_zq0 + g_por - ug_w / 2'}}]

    def P(nom, grp, mat, msrc, role, anim, ecl, fiche, cons, carter=False):
        return {'nom': nom, 'groupe': grp, 'matiere': mat, 'matiere_source': msrc, 'role': role, 'animation': anim,
                'eclate': ecl, 'fiche': fiche, 'carter': carter, 'construction': cons}

    return [
        P('carter', 'hd_couronne', 'alu', {'deduite': 'carter en aluminium (matière non publiée)'},
          'carter : bride carrée □{uU} (trous sur φ{uW}), centrage φ{uS} h6 et joint torique côté moteur, corps φ{uP} h7 ; '
          'logement du roulement et du joint de sortie ; la couronne y est emmanchée', 'fixe', [5.0], 'hd_carter', carter, True),
        P('carter_marquage', 'hd_couronne', 'encre', {'deduite': 'marquage au laser (gris sombre) ; place et taille non publiées'},
          'désignation gravée sur deux côtés de la bride carrée', 'fixe', [5.0], 'hd_carter', [{'fusion': [{'transformer': {
              'forme': {'texte': {'t': ref, 'h': 'g_gv', 'z': ['uU / 2 - e_gv', 'uU / 2 + e_gv'], 'centre': [0, 0]}},
              'rotation': [{'axe': 'x', 'angle': 90}, {'axe': 'z', 'angle': a}], 'translation': [0, 0, '(g_zq0 + g_zq1) / 2']}} for a in (90, '180 + 90')]}]),
        P('sortie', 'hd_flexspline', 'acier', {'deduite': 'bride de sortie en acier (bague intérieure du roulement ; matière non publiée)'},
          'bride de sortie φ{uQ} : {uX} taraudages M{uMY} sur φ{uV}, centrage φ{uR} H7 ; vissée au moyeu de la flexspline, '
          'elle tourne à 1/{N} du générateur d’onde, en sens inverse', 'out', [8.0], 'hd_bride_sortie', sortie),
        P('vis_sortie', 'hd_flexspline', 'acier_brunit', {'deduite': 'vis ISO 4762 à l’oxyde noir (matière non publiée)'},
          'vis M{g_Mvs} noyée dans la bride de sortie (fig. 184-1) : elle la serre sur la bague intérieure du roulement', 'out', [10.4],
          'hdm_vis_sortie', vis),
        P('joint_levre', 'hd_couronne', 'caoutchouc', {'deduite': 'joint de sortie en caoutchouc nitrile (matière non publiée)'},
          'joint de sortie, entre le nez du carter et la bride φ{uQ} (fig. 171-1 et 184-1) : il garde la graisse', 'fixe', [9.2],
          'joint_levre', levre),
        P('roulement_bague_ext', 'hd_couronne', 'acier_rectifie', {'deduite': 'acier à roulement'},
          'bague extérieure du roulement à quatre points de contact, logée dans le carter (fig. 171-1)', 'fixe', [5.9], 'roulement', bague),
        P('roulement_billes', 'hd_couronne', 'acier_rectifie', {'deduite': 'billes d’acier à roulement'},
          '{g_Zb} billes du roulement à quatre points de contact (cercle φ{u_dp}, C0 {u_C0b} N, moment admissible {u_Mc} N·m) : '
          'il porte la charge de sortie', 'fixe', [6.8, 0.6], 'roulement', billes),
        P('joint_torique', 'hd_couronne', 'caoutchouc', {'deduite': 'joint torique en caoutchouc nitrile (matière non publiée)'},
          'joint torique {ug_d} × {ug_w} fourni : étanchéité contre la bride du moteur', 'fixe', [-1.0], 'joint_levre', joint),
    ]


def affiner(o):
    """Ce réducteur garde la finesse 1 sur le site (registre : « finesse_site »: 1), que les jeux de composants ne prennent que pour leurs
    contrôles : dents à 5 points par flanc (au lieu de 3) et billes à 16 segments (au lieu de 12)."""
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ('denture_s', 'graisse_denture'):
                v['k'] = 5
            elif k == 'sphere':
                v['segments'] = 16
            else:
                affiner(v)
    elif isinstance(o, list):
        for v in o:
            affiner(v)


def fiche(n):
    u = U[n]
    t = dict(jeu(n, u), marque=False)                  # la couronne est dans le carter : c'est lui qui porte la désignation
    H.T[n] = t
    _, J = H.fiche(n)
    ref = f'CSF-{n}-{u["Nr"]}-2XH-F'
    nom = f'reducteur_harmonique_csf{n}_{u["Nr"]}_2xh_f'
    affiner(J['pieces'])
    for p in J['pieces']:
        # couronne réduite : les sommets des outils de chanfrein (révolutions) tombaient sur les arêtes du prisme denté au même
        # angle (0°, 90°…), booléen dégénéré à la finesse 2 ; on les décale d'une fraction de segment
        if p['nom'] == 'couronne_dentee':
            for op in p['construction']:
                for f in op.get('percer', []):
                    if 'revolution' in f:
                        f['revolution']['depart'] = 'g_dep'
                    # la couronne est cachée par le carter et son bord est réduit : pas de fraisure sur les trous φM (elle mordrait d1)
                    for bout in ('chanfrein_bas', 'chanfrein_haut'):
                        f.get('motif', {}).get('forme', {}).get('trou', {}).pop(bout, None)
    lp = J['pieces'] + pieces_carter(ref)
    coh = [c for c in J['coherence'] if c['a'] != 'C1 + C2'] + [
        {'titre': 'C = E + F (tableau 184-1)', 'a': 'uE + uF', 'b': 'uC', 'tol': 0.001},
        {'titre': 'B = C + D (tableau 184-1)', 'a': 'uC + uD', 'b': 'uB', 'tol': 0.001},
        {'titre': 'O du tableau 184-1 = déport R du roulement (tableau 173-1)', 'a': 'uO', 'b': 'u_Rb', 'tol': 0.001},
        {'titre': 'Alésage du générateur d’onde = φT H7 du tableau 184-1', 'a': 'V', 'b': 'uT', 'tol': 0.001},
        {'titre': 'Vis de pression du générateur d’onde = K-L, J du tableau 184-1', 'a': 'e_vp + M_vp', 'b': 'uJ + uML', 'tol': 0.001},
        {'titre': 'La couronne tient dans la largeur de la bride carrée', 'a': 'F', 'b': 'uF', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Le dégagement φa du catalogue des jeux est respecté autour de la flexspline', 'a': 'D_a / 2', 'b': 'g_rbe', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les billes tiennent dans la bague extérieure', 'a': 'u_dp / 2 + g_Dw / 2', 'b': 'g_rbo', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Le lamage de la vis de sortie passe entre le centrage φR et le bord φQ', 'a': 'uR / 2 + g_ch', 'b': 'g_rvs - g_Dvs / 2',
         'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Le joint torique entoure la couronne et le centrage φS', 'a': 'max(A, uS) / 2', 'b': 'ug_d / 2 - g_j', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les trous de la bride carrée restent dans le carré', 'a': 'uW / 2 / sqrt(2) + udd / 2', 'b': 'uU / 2', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Taraudages de sortie entre le centrage φR et le bord φQ', 'a': 'uV / 2 + uMY / 2', 'b': 'uQ / 2', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les taraudages de sortie restent devant le moyeu de la flexspline', 'a': 'g_zout - uYp', 'b': 'C1 + g_j', 'tol': 0,
         'comparaison': 'superieur'},
        {'titre': 'La jupe de la bride de sortie reste derrière les billes', 'a': 'g_zsk', 'b': 'g_zb - g_Dw / 2', 'tol': 0,
         'comparaison': 'inferieur'},
    ]
    meca = J['integration']['meca']
    ss = J['sous_ensembles'] + [{'id': 'carter', 't': 'Carter et roulement de sortie', 'cat': 'act',
                                 'pieces': ['carter', 'roulement_bague_ext', 'roulement_billes', 'joint_levre', 'joint_torique', 'sortie', 'vis_sortie'],
                                 'r': 'Carter à bride carrée, roulement à quatre points de contact et bride de sortie vissée au moyeu de la '
                                      'flexspline.'}]
    k = n / 20
    F = {
        'format': 'fiche-composant/1',
        'identite': {'cle': u['cle'], 'nom': nom, 'titre': f'Réducteur harmonique {ref} (CSF mini, bride carrée, sortie à bride)',
                     'fabricant': 'Harmonic Drive', 'reference': ref,
                     'type': 'réducteur harmonique en carter, roulement de sortie à quatre points de contact',
                     'demande': f'Plan des fiches, n° {u["plan"]} : {ref} ({u["cible"]}).'},
        'sources': J['sources'] + [SOURCE_HM],
        'cotes': cotes(n, u, J['cotes']),
        'coherence': coh,
        'groupes': [dict(g, role=f'réducteur harmonique {ref}') if g['parent'] is None else
                    dict(g, role=g['role'] + (' ; carter, roulement de sortie' if g['nom'] == 'hd_couronne' else
                                              ' ; bride de sortie' if g['nom'] == 'hd_flexspline' else '')) for g in J['groupes']],
        'pieces': lp,
        'rapports': J['rapports'],
        'integration': {'titre': 'réducteur harmonique', 'titre_de': 'le réducteur harmonique', 'u': J['integration']['u'], 'ao': 12,
                        'lmin': 16, 'tourne': ['hd_generateur_onde', 'hd_flexspline'],
                        'enveloppe': {'r': 'uA / 2', 'z': ['-C2', 'g_zout']}, 'appui': 'g_zq1', 'meca': meca},
        'fiches': {'org_' + u['cle']: {
            't': f'Réducteur harmonique {ref}', 'cat': 'act', 's': f'Harmonic Drive · CSF mini taille {n}, bride carrée, sortie à bride',
            'r': 'Réducteur harmonique en carter, prêt à monter : bride carrée et centrage côté moteur, générateur d’onde fixé sur '
                 'l’arbre du moteur, bride de sortie portée par un roulement à quatre points de contact.',
            'n': [['Rapport', '{N}'], ['Couple nominal (2000 tr/min)', '{T_r} N·m'], ['Pic répété', '{T_rp} N·m'],
                  ['Pic momentané', '{T_mp} N·m'], ['Vitesse d’entrée maximale', '{N_max} tr/min'],
                  ['Moment admissible (roulement)', '{u_Mc} N·m'], ['Masse', '{u_masse} kg']],
            'k': 'Couronne, flexspline et générateur d’onde : ceux du jeu de composants CSF' + ('-8' if n == 8 else '-8 à l’échelle 5/8 (pas de '
                 'jeu de composants CSF-5)') + ', couronne réduite pour la bride carrée.'},
            'hdm_vis_sortie': {'t': 'Vis de la bride de sortie', 'cat': 'struct', 's': 'M{g_Mvs}, tête noyée',
                               'r': 'Serre la bride de sortie sur la bague intérieure du roulement : le constructeur la pose, on n’y touche pas.',
                               'm': 'Acier, oxyde noir (déduit).'}},
        'sous_ensembles': ss,
        'apercu': {
            'facteur_eclate': 1.0, 'dist': round(0.2 * n / 8, 3),
            'gros_plans': J['apercu']['gros_plans'],
            'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400], 'vues': [
                {'nom': 'coupe_detail', 'cible': [0, 0, '(g_zout - C2) / 2'], 'azimut': -90, 'elevation': 3,
                 'distance': round(0.3 * k, 3), 'focale': 85},
                {'nom': 'coupe_biais', 'cible': [0, 0, '(g_zout - C2) / 2'], 'azimut': -60, 'elevation': 25,
                 'distance': round(0.32 * k, 3), 'focale': 85}]}]},
        'controle': {
            'tolerance': 0.05,
            'boite': {'rayon_max': 'uA / 2', 'z_min': '-C2', 'z_max': 'g_zout'},
            'mesures': [
                {'piece': 'carter', 'z_min': 'g_zsp', 'z_max': 'g_zout - uI', 'rayon_max': 'uA / 2'},
                {'piece': 'sortie', 'z_max': 'g_zout', 'rayon_max': 'uQ / 2'},
                {'piece': 'couronne_dentee', 'rayon_max': 'A / 2', 'z_min': '-F', 'z_max': 'E'},
                {'piece': 'moyeu_entree', 'z_min': '-C2'},
                {'piece': 'roulement_billes', 'composantes': 'g_Zb'},
                {'piece': 'roulement_souple_billes', 'composantes': 'nb'},
            ],
            'masse': {'attendu': 'u_masse', 'tol': 0.35,
                      'note': 'réducteur livré graissé (tableau 173-2) : graisse comprise. Carter en aluminium supposé ; intérieur '
                              'd’après les jeux de composants',
                      'masses_volumiques': dict(J['controle']['masse']['masses_volumiques'], alu='g_rho_alu', caoutchouc='g_rho_cc')},
            'contacts_serres': [c for c in J['controle']['contacts_serres'] if 'couronne_marquage' not in c] + [['carter_marquage', 'carter'], ['couronne_dentee', 'carter'], ['joint_torique', 'carter'], ['roulement_bague_ext', 'carter'],
                                                                ['joint_levre', 'carter'], ['joint_levre', 'roulement_bague_ext']],
        },
        'budget': dict(J['budget'], corde=0.012),
    }
    return nom, F


if __name__ == '__main__':
    for n in (8, 5):
        nom, F = fiche(n)
        p = os.path.join(SPECS, nom + '.json')
        with open(p, 'w', encoding='utf-8', newline='\n') as h:
            json.dump(F, h, ensure_ascii=False, indent=1)
            h.write('\n')
        print(p, len(F['cotes']), 'cotes')

"""Actionneurs creux Harmonic Drive FHA-8C-50 et FHA-11C-50 (série FHA-C mini) : fiches actionneur_harmonic_fha8c.json et
actionneur_harmonic_fha11c.json.

Extérieur : manuel Harmonic Drive LLC « FHA-C mini series AC servo actuator », § 1-5-1, p. 9 (dessins cotés « FHA-8C-xxx-US200 »
et « FHA-11C-xxx-US200 », codeur incrémental, câbles sortant sur le côté). Caractéristiques : § 1-4-1, p. 7. Roulement à rouleaux
croisés de sortie : § 2-3, p. 25, tableau 1 (diamètre primitif dp, décalage R depuis la face de sortie, charges de base).
Aspect : photographies légendées de Harmonic Drive Systems (« New Product News Vol. 41, FHA-C mini series », p. 1 et 2) : boîtier en
aluminium usiné nu, encoches des coins arrondies, bride de sortie et bague extérieure du roulement noires, bague claire au bord du
passage creux, boîte des câbles moulée à couvercle (quatre vis noires dans les coins, joint noir), étiquette grise sur le flanc.
Intérieur : la même page nomme les quatre organes (réducteur HarmonicDrive de la série CSF, roulement à rouleaux croisés, moteur
synchrone plat, codeur) mais aucun document du fabricant n'en montre la coupe. Le réducteur reprend donc les cotes publiées des jeux
de composants CSF-8 et CSF-11 (catalogue CSG/CSF, tableau 041-1) ; sa place, le moteur, ses paliers et le codeur sont DÉDUITS de la
place disponible dans le boîtier coté. Le couple maximal de l'actionneur au rapport 50 égale le couple de crête répété du CSF de même
taille (tableau 038-2) : contrôle de cohérence.
Simplifications : la denture de la flexspline est un trapèze (pas la denture S), et sa couronne ovale tourne avec le générateur
d'onde (groupe « rotor » de l'atelier) au lieu de se déformer sous lui ; la jupe et le fond, ronds, suivent la sortie.

Repère : axe z, face d'appui de la bride carrée en z = 0, sortie vers +z (comme MECA.hd), boîtier vers −z, boîte des câbles sur +y,
câbles vers +x (vue de face du manuel, regardée depuis la sortie).

Usage : py -3.12 outils/modeles/specs/generateurs/actionneur_fha_c.py
"""
import json
import os

from servo_fanuc_bis import COULEURS, bague, bloc, ent, flasques, quatre, rect

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
CONSULTE = '2026-12-09'
HF, HC, HN, HG = 'HDF', 'HDC', 'HDN', 'HDG'

SOURCES = [
    {'id': HF, 'titre': 'FHA-C mini series AC servo actuator : § 1-4-1 (p. 7, caractéristiques), § 1-5-1 (p. 9, dessins cotés '
                        'des FHA-8C et FHA-11C), § 2-3 (p. 25, tableau 1 : roulements à rouleaux croisés)',
     'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant',
     'url': 'https://www.harmonicdrive.net/_hd/content/documents1/FHA_MINI.pdf', 'consulte': CONSULTE},
    {'id': HC, 'titre': 'CSG/CSF Component Sets : Rating Table (tableau 038-2), cotes (tableau 041-1)', 'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant',
     'url': 'https://www.harmonicdrive.net/_hd/content/documents/CSG-CSF_Component.pdf', 'consulte': CONSULTE},
    {'id': HN, 'titre': 'New Product News Vol. 41 : Compact flat AC servo actuator FHA-C mini series (n° 2109-2R-FHA-Cmini-A6-news41_E), p. 1 et 2 : '
                        'photographies légendées (réducteur CSF, roulement à rouleaux croisés, moteur, codeur)',
     'editeur': 'Harmonic Drive Systems Inc.', 'nature': 'fabricant',
     'url': 'https://www.hds.co.jp/Portals/0/files/english/products/news/newproduct/pdf/news_vol41_en.pdf', 'consulte': '2026-12-21'},
    {'id': HG, 'titre': 'AC Servo Actuators FHA-C, Engineering Data (1018853, 11/2019, V03), p. 12 : tableau 12.1, FHA-17C',
     'editeur': 'Harmonic Drive SE', 'nature': 'fabricant',
     'url': 'https://harmonicdrive.de/fileadmin/Downloads/Produkte/Projektierungsanleitungen/ED_FHA_C_E_1018853_11_2019_V03.pdf', 'consulte': '2026-12-21'},
]

# p. 9 (dessins), p. 7 (caractéristiques, rapport 50, codeur incrémental), p. 25 (tableau 1)
T = {
    8: dict(H=50, Dc=66, d_f=3.4, P_f=58, M_s=3, p_s=5, P_s=25.5, D_n=49, D_o=33.5, d_h=6.2, e_o=3, L_n=10, e_f=10, L_b=35.5,
            L_tot=48.5, z_bx=4.5, g_bx=1, dp=35, R=12.9, C=5800, C0=8000, Fa=200, Mc=15, T_max=3.3, n_max=120, masse=0.40,
            J=0.0074, K_m=2e4, T_csf=3.3, e_n=8.3, e_cov=10,
            A=30, F_c=4.5, E_c=0, C1=12.5, D_c1=2.7, J_c=12.3, Q_c=25.5, d_r=10, D_r=15, B_r=4, Z_r=11, Dw_r=1.5, M_c=1.6, M_vf=1.6, n_vf=6, M_cv=2, L_cv=14,
            R_al=22, r_si=14, w_d=2.2, h_tb=2, r_cul=11.6, e_cl=2, e_fl=2.5, a_cd=3.4, a_pcb=1.6, l_eq=13, L_eq=27, r_en=3.5, cle='fha8', z_tb='z_o', sg_t=-1, nom='actionneur_harmonic_fha8c',
            px='9,01 px/mm (48,5 mm = 437 px à 560 dpi)', cible='Plan 3R, axe 2 (docs/NOMENCLATURES.md, fiche 16)'),
    11: dict(H=60, Dc=80, d_f=4.5, P_f=70, M_s=4, p_s=5, P_s=33, D_n=59, D_o=41, d_h=8, e_o=3.5, L_n=10, e_f=12, L_b=42.5,
             L_tot=56, z_bx=10.5, g_bx=2, dp=42.5, R=14, C=6500, C0=9900, Fa=300, Mc=40, T_max=8.3, n_max=120, masse=0.62,
             J=0.017, K_m=4e4, T_csf=8.3, e_n=10.5, e_cov=11.5,
             A=40, F_c=5, E_c=2, C1=14.5, D_c1=2, J_c=17.8, Q_c=35, d_r=12, D_r=18, B_r=4, Z_r=12, Dw_r=1.8, M_c=2, M_vf=2, n_vf=6, M_cv=2.5, L_cv=16,
             R_al=26, r_si=17, w_d=2.6, h_tb=2.4, r_cul=14.5, e_cl=2.5, e_fl=3, a_cd=4, a_pcb=2.2, l_eq=16, L_eq=32, r_en=4, cle='fha11', z_tb='-L_b', sg_t=1, nom='actionneur_harmonic_fha11c',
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
    X = f'tableau 041-1, colonne {n} (CSF) : '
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
        'j_sr': d(0.06, 'mm', 'jeu dessiné entre un alésage et la pièce qui y est serrée : deux surfaces confondues scintilleraient en coupe et à travers un carter vitré'),
        'l_cab': d(25, 'mm', 'tronçon de câble montré (les câbles font 300 et 260 mm, p. 9 : coupés pour l’atelier)'),
        'd_2': d('1.5 * M_s', 'mm', 'deux trous non cotés de la face de sortie, sur le même cercle que les taraudages, à 0° et 180° : '
                 'diamètre lu sur la vue de face, environ une fois et demie le taraudage'),
        'a_f': d(45, 'deg', 'trous de fixation sur les diagonales du carré (vue de face, p. 9)'),
        'a_s': d(30, 'deg', 'taraudages de sortie à 90° et 270° (vue de face, p. 9) : pas de 60° à partir de 30°'),
        # roulement à rouleaux croisés : seuls dp et R sont publiés
        'd_w': d(3, 'mm', 'diamètre des rouleaux (non publié) : même rouleau pour les deux tailles, la charge dynamique de base ne '
                 'croissant que de 12 % (5 800 → 6 500 N) quand dp passe de 35 à 42,5'),
        'k_w': d(0.9, '-', 'longueur des rouleaux : 0,9 d_w, plus courts que leur diamètre (pas de contact en bout)'),
        'j_r': d(0.5, 'mm', 'intervalle entre rouleaux (entretoises non modélisées)'),
        'a_rl': d(45, 'deg', 'rouleaux croisés : axes alternés à ±45° de l’axe de rotation'),
        'j_v': d(0.05, 'mm', 'jeu entre rouleaux et pistes, et entre les bagues'),
        'e_w': d(1, 'mm', 'épaulement de part et d’autre des pistes (non publié)'),
        'j_n': d(0.5, 'mm', 'jeu radial entre la bride de sortie et l’alésage du centrage fixe'),
        'j_ax': d(0.2, 'mm', 'jeu axial entre la bague intérieure (tournante) et le boîtier'),
        'ch': d(0.5, 'mm', 'chanfreins des arêtes extérieures (non cotés)'),
        # aspect (photographies)
        'r_en': d(t['r_en'], 'mm', 'arrondi du fond des encoches des coins (HDN, photographies)'),
        'e_lev': d(2.3, 'mm', 'bord clair du centrage autour de la bague extérieure noire (HDN, p. 2 : ≈ 4 % de son diamètre)'),
        'p_rb': d(0.5, 'mm', 'retrait de la bague extérieure sous la face du centrage (HDN, p. 2)'),
        'e_tu': d(0.5, 'mm', 'paroi du tube du passage creux'),
        'e_col': d(1.6, 'mm', 'collerette claire du tube, visible au centre de la bride (HDN, p. 1 et 2)'),
        'e_jb': d(1, 'mm', 'joint noir sous la boîte des câbles (HDN, p. 2)'),
        'e_cvb': d(4, 'mm', 'couvercle de la boîte des câbles (HDN, p. 2 : trait à cette hauteur sous le dessus)'),
        'r_bx': d(1.5, 'mm', 'arrondi des coins de la boîte'),
        'c_vb': d(5, 'mm', 'encoches des vis aux coins du couvercle (HDN, p. 2)'),
        'p_vb': d(2.2, 'mm', 'profondeur de ces encoches'),
        'r_vb': d(1.9, 'mm', 'têtes des vis du couvercle (M2, bombées)'),
        'k_vb': d(1.3, 'mm', 'hauteur de ces têtes'),
        'l_gt': d(9, 'mm', 'manchon thermorétractable à la sortie de chaque câble (HDN, p. 2)'),
        'e_gt': d(0.5, 'mm', 'son épaisseur'),
        'l_eq': d(t['l_eq'], 'mm', 'étiquette grise sur le flanc +x, entre la bride et le capot : largeur (HDN, p. 2)'),
        'L_eq': d(t['L_eq'], 'mm', 'étiquette : longueur (HDN, p. 2)'),
        'e_et': d(0.15, 'mm', 'épaisseur de l’étiquette'),
        'e_tx': d(0.03, 'mm', 'épaisseur dessinée de l’encre : la plus mince que la profondeur d’image distingue encore à deux mètres'),
        'm_eq': d(1.2, 'mm', 'étiquette : marge'),
        'ep_fl': d(0.14, 'mm', 'étiquette : épaisseur du filet'),
        'h_t1': d(1.5, 'mm', 'étiquette : hauteur de la première ligne'),
        'h_t2': d('l_eq / 11', 'mm', 'étiquette : hauteur des cinq autres lignes'),
        'p_tx': d('(l_eq - 2 * m_eq - 5 * h_t2 - h_t1) / 5', 'mm', 'étiquette : intervalle entre deux lignes, qui remplissent la place'),
        'k_v': d(7, '-', 'étiquette : début des valeurs, en hauteurs de ligne'),
        # réducteur : jeu de composants CSF de la même taille (HDN, p. 2 : « Speed reducer model : HarmonicDrive CSF series »)
        'A': s(t['A'], 'mm', X + 'φA h6, diamètre extérieur de la couronne', HC),
        'F_c': s(t['F_c'], 'mm', X + 'F, de la face A à la face de montage', HC),
        'E_c': s(t['E_c'], 'mm', X + 'E, saillie du centrage φI', HC),
        'C_1': s(t['C1'], 'mm', X + 'C1, de la face A au bout du moyeu de la flexspline', HC),
        'D_c1': s(t['D_c1'], 'mm', X + 'D, saillie du moyeu de la flexspline', HC),
        'J_c': s(t['J_c'], 'mm', X + 'φJ, moyeu de la flexspline', HC),
        'Q_c': s(t['Q_c'], 'mm', X + 'Q, cercle des trous de la couronne', HC),
        'n_c': s(8, '-', X + 'L, nombre de trous φM de la couronne', HC),
        'dZ': s(2, '-', 'p. 3, « Operating Principle » : la flexspline a deux dents de moins que la couronne', HC),
        'Z_f': d('2 * N', '-', 'dents de la flexspline : rapport N = Zf / (Zc − Zf)'),
        'Z_c': d('Z_f + dZ', '-', 'dents de la couronne'),
        'k_e': d(n / 20, '-', 'facteur de similitude des pièces non publiées (taille / 20), comme les fiches CSF de l’atelier'),
        'd_p': d(round(2.4 * n, 1), 'mm', 'diamètre primitif de la flexspline : 2,4 × taille, comme les fiches CSF de l’atelier'),
        'm_d': d('d_p / Z_f', 'mm', 'module : diamètre primitif / nombre de dents'),
        'r_pf': d('d_p / 2', 'mm', 'rayon primitif de la flexspline'),
        'r_pc': d('m_d * Z_c / 2', 'mm', 'rayon primitif de la couronne'),
        'a_dt': d(0.92, '-', 'saillie des dents, en modules'),
        'a_p': d(1.12, '-', 'creux des dents, en modules'),
        'l_dt': d(0.18, '-', 'demi-largeur d’une dent à sa tête, en modules'),
        'l_dp': d(1.15, '-', 'demi-largeur d’une dent à son pied, en modules'),
        'r_fp': d('r_pf - a_p * m_d', 'mm', 'fond des creux de la flexspline'),
        'r_fi': d('r_fp - 0.66 * k_e', 'mm', 'intérieur de la couronne de dents de la flexspline (paroi des fiches CSF)'),
        'e_ju': d('0.5 * k_e', 'mm', 'paroi de la jupe de la flexspline (fiches CSF)'),
        'e_fd': d('k_e', 'mm', 'fond de la flexspline, avec le raccord du moyeu'),
        'e_mf': d('2.5 * k_e', 'mm', 'moyeu de la flexspline, serré par les vis'),
        'z_c1': d('z_b - w_r', 'mm', 'couronne rigide juste derrière la bague extérieure du roulement'),
        'z_c0': d('z_c1 - F_c - E_c', 'mm', 'son autre face : largeur publiée F + E'),
        'z_f0': d('z_c0 + 0.1', 'mm', 'bout ouvert de la flexspline (retrait G des fiches CSF)'),
        'z_f1': d('z_c1 - 0.5 * k_e', 'mm', 'fin de la denture de la flexspline'),
        'z_fd': d('z_f0 + F_c + C_1 - D_c1', 'mm', 'face extérieure du fond de la flexspline : longueur publiée F + C1 − D'),
        'r_cv': d('r_fp + 2 * j_n', 'mm', 'logement de la flexspline dans la bride de sortie'),
        'r_ta': d('d_h / 2 + e_tu', 'mm', 'extérieur du tube du passage creux'),
        'r_hf': d('r_ta + j_n', 'mm', 'alésage du moyeu de la flexspline : le tube y passe'),
        'M_vf': d(t['M_vf'], 'mm', 'vis du fond de la flexspline sur la bride de sortie (non publiées)'),
        'n_vf': d(t['n_vf'], '-', 'leur nombre (tableau 041-1 : six trous φS au moyeu du CSF-11)'),
        'r_vf': d('(J_c - M_vf) / 2', 'mm', 'leur cercle : les têtes passent à côté du tube central'),
        'k_dk': d(1.9, '-', 'tête des petites vis : 1,9 fois le diamètre (ISO 4762, M1,6 à M2,5)'),
        'M_c': d(t['M_c'], 'mm', 'vis de la couronne rigide, têtes noyées'),
        'k_nc': d(0.2, 'mm', 'têtes noyées de cette valeur sous la face de la couronne'),
        'L_bo': d('7.6 * k_e', 'mm', 'largeur de la came et du roulement souple (fiches CSF)'),
        'z_o0': d('z_f0 + 0.6 * k_e', 'mm', 'came : face côté moteur'),
        'z_o1': d('z_o0 + L_bo', 'mm', 'came : face côté sortie'),
        'z_ob': d('(z_o0 + z_o1) / 2', 'mm', 'plan des billes du roulement souple'),
        'R_ob': d('r_fi - 2.6 * k_e', 'mm', 'cercle des billes du roulement souple (fiches CSF)'),
        'd_ob': d('2 * 2 * k_e', 'mm', 'billes du roulement souple (fiches CSF)'),
        'n_ob': d(24, '-', 'nombre de billes (fiches CSF)'),
        'r_og': d('d_ob / 2 + 0.08 * k_e', 'mm', 'rayon des gorges'),
        'e_bg': d('1.5 * k_e', 'mm', 'épaulements des bagues du roulement souple, de part et d’autre du cercle des billes (fiches CSF)'),
        'a_og': d('degrees(acos(e_bg / r_og))', 'deg', 'bord des gorges'),
        'r_rc': d('r_oi - 1.24 * k_e', 'mm', 'la came et sa bague ne s’ovalisent qu’au-delà de ce rayon'),
        'r_oi': d('R_ob - 2.6 * k_e', 'mm', 'came : profil extérieur, sous la bague intérieure'),
        # moteur plat
        'n_pp': s(6, '-', 'tableau 12.1, FHA-17C : « Number of pole pairs » ; repris pour les tailles 8 et 11, dont il n’est pas publié', HG),
        'Z_en': d(18, '-', 'encoches du stator : 18 pour 12 pôles, bobinage concentré à une bobine par dent (non publié)'),
        'tau_e': d('180 / Z_en', 'deg', 'demi-pas d’encoche'),
        'R_al': d(t['R_al'], 'mm', 'alésage du boîtier = extérieur du stator : ≈ 3 de paroi au droit des encoches des coins'),
        'r_si': d(t['r_si'], 'mm', 'alésage du stator'),
        'g_e': d(0.4, 'mm', 'entrefer du moteur (non publié)'),
        'w_d': d(t['w_d'], 'mm', 'largeur des dents'),
        'b_o': d(1, 'mm', 'ouverture d’encoche'),
        'h_be': d(0.8, 'mm', 'épaisseur des becs'),
        'h_ch': d(0.5, 'mm', 'pente du bec vers la dent'),
        'e_cs': d('w_d + e_iso', 'mm', 'culasse du stator, un peu plus épaisse que les dents'),
        'e_iso': d(0.4, 'mm', 'isolant sous les têtes de bobines'),
        'r_be': d('r_si + h_be', 'mm', 'dos des becs'),
        'r_fo': d('R_al - e_cs', 'mm', 'fond des encoches'),
        't_f': d('sqrt(r_fo ** 2 - (w_d / 2) ** 2)', 'mm', 'où le flanc de la dent rejoint le fond d’encoche'),
        'th_f': d('tau_e - degrees(atan(w_d / 2 / t_f))', 'deg', 'angle du coin du fond d’encoche'),
        'j_b': d(0.12, 'mm', 'isolant entre bobine et tôles'),
        'x_b0': d('r_be + h_ch + j_b', 'mm', 'début radial des bobines'),
        'e_bo': d('(x_b0 * sin(radians(tau_e)) - w_d / 2 * cos(radians(tau_e))) / cos(radians(tau_e)) - j_b', 'mm', 'épaisseur d’une bobine de chaque côté de la dent : la moitié de l’encoche'),
        'x_b1': d('sqrt(r_fo ** 2 - (w_d / 2 + e_bo) ** 2) - j_b', 'mm', 'fin radiale des bobines'),
        'h_tb': d(t['h_tb'], 'mm', 'saillie des têtes de bobines'),
        'd_feb': d(0.4, 'mm', 'fil émaillé des bobines (non publié)'),
        'e_cl': d(t['e_cl'], 'mm', 'cloison du boîtier entre le réducteur et le moteur'),
        'e_fl': d(t['e_fl'], 'mm', 'flasque arrière, qui porte le second roulement'),
        'j_t': d(0.4, 'mm', 'jeu des têtes de bobines à la cloison et au flasque'),
        'z_cl': d('z_c0 - e_cl', 'mm', 'face arrière de la cloison'),
        'z_cv': d('-L_b + e_cov', 'mm', 'plan de joint du boîtier et du capot du codeur'),
        'z_fl': d('z_cv + e_fl', 'mm', 'face avant du flasque arrière'),
        'z_s1': d('z_cl - j_t - h_tb', 'mm', 'paquet de tôles : bout côté réducteur'),
        'z_s0': d('z_fl + j_t + h_tb', 'mm', 'paquet de tôles : bout côté codeur'),
        'r_ro': d('r_si - g_e', 'mm', 'rayon du rotor'),
        'r_cul': d(t['r_cul'], 'mm', 'culasse du rotor, sous les aimants'),
        'a_pole': d('180 / n_pp', 'deg', 'pas polaire du rotor'),
        'a_aim': d('a_pole - 2 * j_a', 'deg', 'ouverture d’un aimant'),
        'j_a': d(1.5, 'deg', 'demi-écart entre deux aimants'),
        # arbre creux et ses paliers : roulements à section fine 6700 et 6701 (ISO 15)
        'd_r': d(t['d_r'], 'mm', 'arbre creux et alésage des deux roulements : série 67 (ISO 15), la plus fine, seule à loger autour du passage creux'),
        'D_r': d(t['D_r'], 'mm', 'roulements : diamètre extérieur (ISO 15)'),
        'B_r': d(t['B_r'], 'mm', 'roulements : largeur (ISO 15)'),
        'Z_r': d(t['Z_r'], '-', 'roulements : nombre de billes (non publié ici)'),
        'Dw_r': d(t['Dw_r'], 'mm', 'roulements : diamètre des billes, la moitié de la section'),
        'e_ep': d(0.8, 'mm', 'épaulement des logements des roulements'),
        'r_mo': d('D_r / 2 + e_tu + e_ep', 'mm', 'moyeux de la cloison et du flasque, autour des roulements'),
        'z_ra': d('z_c0 - e_cl / 2 - B_r', 'mm', 'roulement avant : face arrière'),
        'z_rr': d('z_cv + e_ep', 'mm', 'roulement arrière : face arrière'),
        'r_je': d('r_mo + j_t', 'mm', 'intérieur de la jante du rotor'),
        'e_vo': d('B_r / 2', 'mm', 'voile du rotor'),
        'r_ar': d('r_ta + j_n', 'mm', 'alésage de l’arbre creux : il tourne autour du tube'),
        # roulements : gorges et cage (mêmes proportions que les autres roulements rigides de l’atelier)
        'k_g': d(0.52, '-', 'rayon de gorge : 0,52 Dw'),
        'k_ep': d(0.32, '-', 'hauteur des épaulements : 0,32 Dw sous le centre de la bille'),
        'j_cg': d(0.08, 'mm', 'jeu des alvéoles de la cage'),
        'e_cg': d(0.36, '-', 'épaisseur radiale de la cage : 0,36 Dw'),
        'k_cb': d(0.62, '-', 'fond de la cage'),
        'k_ch': d(0.2, '-', 'doigts de la cage'),
        'ch_r': d(0.2, 'mm', 'arrondis des bagues'),
        # codeur incrémental
        'e_cc': d(2, 'mm', 'paroi du capot du codeur'),
        'M_cv': d(t['M_cv'], 'mm', 'vis du capot du codeur (non cotées)'),
        'L_cv': d(t['L_cv'], 'mm', 'leur longueur'),
        'e_vc': d(3.4, 'mm', 'leurs axes, à cette distance des bords'),
        'p_cv': d('M_cv + 0.4', 'mm', 'profondeur de leurs lamages'),
        'z_cd': d(f'z_cv - {t["a_cd"]}', 'mm', 'disque du codeur : face arrière'),
        't_cd': d(0.8, 'mm', 'épaisseur du disque de verre'),
        'r_cd': d('R_al - 2 * e_vc', 'mm', 'rayon du disque du codeur'),
        'r_cm': d('d_r / 2 + 2', 'mm', 'moyeu du disque'),
        'n_gr': d(240, '-', 'traits dessinés (un vrai disque en porte des milliers)'),
        'w_gr': d('pi * (r_cd - p_rb) / n_gr', 'mm', 'largeur d’un trait : autant de plein que de vide'),
        'l_gr': d(2, 'mm', 'longueur d’un trait'),
        'e_gr': d(0.06, 'mm', 'épaisseur dessinée du dépôt de chrome'),
        'e_pc': d(1.2, 'mm', 'épaisseur de la carte'),
        'r_cu35': d(0.04, 'mm', 'plages de la carte : cuivre de 35 µm, étamé'),
        'z_pc': d(f'z_cd - {t["a_pcb"]}', 'mm', 'carte du codeur : face avant'),
        'r_pc1': d('R_al - j_t', 'mm', 'carte : rayon extérieur'),
        'r_pc0': d('r_cm + 1', 'mm', 'carte : alésage'),
        'h_te': d(2.4, 'mm', 'demi-largeur de la tête de lecture'),
        'h_ci': d(0.9, 'mm', 'hauteur des circuits'),
        'a_ci': d(5, 'mm', 'circuit principal'),
        'b_ci': d(3, 'mm', 'circuits d’interface'),
        # fils du moteur
        'r_fil': d(0.6, 'mm', 'rayon des fils de phase isolés'),
        'p_fil': d(2, 'mm', 'leur entraxe'),
        'w_fn': d(8, 'mm', 'fenêtre des fils sous la boîte'),
        'h_fn': d('h_tb + j_t', 'mm', 'hauteur de cette fenêtre'),
        'z_fn': d('z_fl + h_fn / 2', 'mm', 'sa cote : au droit des têtes de bobines arrière'),
        'e_fi': d(0.02, 'mm', 'filet entre deux corps empilés d’une même pièce'),
        # carte du codeur, câbles : bouts dessinés
        'M_vp': d(1.6, 'mm', 'vis de la carte du codeur (non publiées)'),
        'L_vp': d(4, 'mm', 'leur longueur'),
        'r_vp': d('r_pc1 - k_dk * M_vp / 2 - 2 * j_t', 'mm', 'leur cercle, au bord de la carte'),
        'r_ep': d('M_vp', 'mm', 'rayon des entretoises de la carte'),
        'p_fc': d(1.25, 'mm', 'prise du codeur : pas des contacts'),
        'a_pr': d(6.4, 'mm', 'prise : longueur'),
        'y_pr1': d('r_pc1 - 1.2', 'mm', 'prise : bord extérieur'),
        'y_pr0': d('y_pr1 - 4', 'mm', 'prise : bord intérieur'),
        'h_pr': d(1.5, 'mm', 'prise : hauteur, sous le capot'),
        'r_fc': d(0.35, 'mm', 'fils du codeur : rayon'),
        'z_fc': d('z_pc - e_pc - h_pr / 2', 'mm', 'fils du codeur : cote à la sortie de la prise'),
        'l_mt': d(6, 'mm', 'fils du codeur : décalage vers l’avant dans la boîte des câbles'),
        'r_cc': d('d_cab / 2 - e_tu', 'mm', 'câbles : intérieur de la gaine'),
        'r_ff': d('2 * r_fil / sqrt(3)', 'mm', 'fils de phase en faisceau de trois : cercle de leurs axes'),
        'x_fb': d('w_bx / 2 - 3 * l_gl - 1', 'mm', 'là où les fils de phase se rejoignent, devant le câble'),
        'p_fg': d('2.4 * r_fc', 'mm', 'fils du codeur dans la gaine : entraxe'),
        # raccordement dans la boîte des câbles (non publié) : fils du bobinage manchonnés sur ceux du câble, terre sur le boîtier, gaine tenue par un collier
        'l_en': d(2.5, 'mm', 'câbles : longueur de gaine qui entre dans la boîte'),
        'r_mch': d('1.6 * r_fil', 'mm', 'manchons des raccords : rayon'),
        'pli_f': d(2.4, 'mm', 'fils dans la boîte : rayon de courbure'),
        'w_cl': d(1.2, 'mm', 'colliers : largeur'),
        'e_clr': d(0.7, 'mm', 'colliers : épaisseur'),
        'h_clr': d(2.4, 'mm', 'colliers : tête'),
        'x_ct': d(8.6, 'mm', 'cosse de terre : distance à l\'axe'),
        'l_ct': d(5, 'mm', 'cosse de terre : cote depuis l\'avant de la boîte'),
        'r_ct': d(1.9, 'mm', 'cosse de terre : rayon de l\'œillet'),
        'e_ct': d(0.5, 'mm', 'cosse de terre : épaisseur'),
        'M_ct': d(1.6, 'mm', 'vis de terre'),
        # bouts des câbles, montrés seulement quand l\'actionneur est ouvert seul : posés sur la table avec leurs prises (AMP et Hirose HR25, p. 9)
        'z_tb': d(t['z_tb'], 'mm', 'table sous l\'actionneur ouvert seul : la face sur laquelle il est posé dans l\'inspecteur'),
        'sg_t': d(t['sg_t'], '-', 'sens de la hauteur au-dessus de cette table'),
        'x_l1': d(62, 'mm', 'câble du moteur : boucle, distance à l\'axe'),
        'x_l2': d(80, 'mm', 'câble du codeur : boucle, distance à l\'axe'),
        'r_lc': d(16, 'mm', 'boucle des câbles : rayon, quatre fois leur diamètre'),
        'y_l1': d(2, 'mm', 'câble du moteur : fin de la gaine'),
        'y_l2': d(-6, 'mm', 'câble du codeur : entrée dans la prise'),
        's_am': d(14, 'mm', 'prise du câble du moteur (AMP, quatre voies en carré, d\'après sa famille) : côté'),
        'l_am': d(20, 'mm', 'prise AMP : longueur'),
        'p_am': d(6.35, 'mm', 'prise AMP : pas des voies (un quart de pouce)'),
        'c_am': d(4.4, 'mm', 'prise AMP : côté des alvéoles'),
        'h_am': d(9, 'mm', 'fils dégainés devant la prise AMP'),
        'r_am': d(1, 'mm', 'prise AMP : arrondi des arêtes'),
        'D_hr': d(11, 'mm', 'prise Hirose HR25 du codeur : diamètre du corps'),
        'l_hr': d(22, 'mm', 'prise HR25 : longueur'),
        'n_hr': d(8, '-', 'prise HR25 : contacts'),
        'r_hr': d(2.9, 'mm', 'prise HR25 : cercle des contacts'),
        'r_hc': d(0.4, 'mm', 'prise HR25 : rayon d\'un contact'),
        'r_cd1': d(0.55, 'mm', 'câbles : rayon d’un conducteur isolé'),
        'L_am': d(9, 'mm', 'conducteurs dégainés au bout des câbles'), 'L_cu': d(3, 'mm', 'cuivre dénudé'), 'pli_cb': d(11, 'mm', 'rayon de courbure du bout dessiné'),
        'a_t': d(45, 'deg', 'place du premier conducteur'), 'e_jc': d(1, 'mm', 'amorce des conducteurs dans la gaine'), 'k_ev': d(1.7, '-', 'évasement des conducteurs au bout du câble'),
        'k_ed': d(1.05, '-', 'écart de deux conducteurs jumeaux'), 'k_cu': d(0.62, '-', 'cuivre dans son isolant'),
        'rho_toles': d(7.65, 'g/cm³', 'tôles magnétiques'),
        'rho_cu': d(5.5, 'g/cm³', 'bobines : cuivre et émail, l’air entre les fils compris'),
        'rho_aim': d(7.5, 'g/cm³', 'aimants NdFeB'),
        'rho_pcb': d(1.85, 'g/cm³', 'circuit imprimé'),
        'rho_verre': d(2.5, 'g/cm³', 'verre du disque du codeur'),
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
        'r_e': d('D_n / 2 - e_lev', 'mm', 'rayon extérieur de la bague extérieure : elle affleure dans le centrage (HDN, p. 2)'),
        'L_w': d('k_w * d_w', 'mm', 'longueur des rouleaux'),
        'Z': d('2 * floor(pi * dp / (2 * (d_w + j_r)))', '-', 'nombre de rouleaux (pair, alternés) sur le cercle dp'),
        'y_gl': d('h + h_bx / 2', 'mm', 'presse-étoupe à mi-hauteur de la boîte'),
        'n0': d('h - e_n', 'mm', 'bord intérieur des encoches des coins'),
    }


def bloc_abattu(contours, z0, z1, c0, c1):
    """Bloc aux arêtes abattues : c0 en bas, c1 en haut."""
    return {'abattu': {'contour': contours[0], 'couches': [[z0, c0], [f'{z0} + {c0}', 0], [f'{z1} - {c1}', 0], [z1, c1]]}}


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


def corps():
    """Contour du corps derrière la bride : carré aux coins dégagés, fond d'encoche arrondi (HDN, photographies)."""
    return {'repete': {'motif': [['h', 'n0'], ['n0', 'n0', {'conge': 'r_en', 'pas': 6}], ['n0', 'h']], 'nombre': 'n_f'}}


def denture(r_pied, r_tete, nombre, depart=0):
    """Denture en trapèzes : pied et tête (rayons), une dent centrée à l'angle « depart »."""
    p, t = 'l_dp * m_d', 'l_dt * m_d'
    return {'repete': {'motif': [[r_pied, f'-{p}'], [r_tete, f'-{t}'], [r_tete, t], [r_pied, p]], 'nombre': nombre, 'depart': depart}}


def rev(*points):
    return {'revolution': {'profil': [p if isinstance(p, dict) else list(p) for p in points]}}


def vis_chc(M, L, za, sens=1, **k):
    """Vis à six pans creux ISO 4762, filetée : appui de la tête en za, tige vers sens × z."""
    return {'transformer': {'forme': {'vis': {'d': M, 'L': L, **k}}, **({} if sens > 0 else {'rotation': [{'axe': 'x', 'angle': 180}]}), 'translation': [0, 0, za]}}


# Implantation de la carte du codeur, vue de l'arrière (x vers la droite, prise vers le bas) : déduite, le schéma n'est pas publié. [boîtier, x, y, angle, repère, options]
CARTES = {
    8: ([['TQFP32', -14.6, 1.5, 0, 'U1', {'marque': ['HDE-08', '1807']}], ['TSSOP16', 14.3, 2.5, 0, 'U2', {'marque': ['LV31A']}], ['TSSOP8', 7.6, 14.2, 270, 'U3', {'marque': ['LM393']}],
         ['QUARTZ', -7.4, 14.4, 0, 'Y1', {'marque': ['20.000']}], ['SOT23', 9.6, -15.6, 0, 'Q1'], ['C0805', -9.6, -15.4, 0, 'C1'], ['C0603', -13.8, -6, 0, 'C2'], ['R0603', -10.4, -8, 0, 'R1', {'marque': ['103']}],
         ['C0603', -14.6, 9.2, 0, 'C3'], ['R0603', -10.2, 9.6, 0, 'R2', {'marque': ['472']}], ['R0603', 12.2, -6.2, 0, 'R3', {'marque': ['121']}], ['R0603', 9.8, -10.6, 0, 'R4', {'marque': ['121']}],
         ['C0603', 13.4, 9.6, 0, 'C4'], ['R0603', 2.6, 11.2, 0, 'R5', {'marque': ['331']}], ['R0402', -2.4, 11, 0, 'R6'], ['C0402', 17.6, -4, 90, 'C5'], ['POINT', -18.6, -5.4, 0, 'TP1'], ['POINT', -6.2, -19, 0, 'TP2']],
        [{'t': 'FHA-ENC', 'h': 1.1, 'centre': [-5, -10.6]}]),
    11: ([['TQFP44', -17.2, 1.5, 0, 'U1', {'marque': ['HDE-11', '1807']}], ['TSSOP20', 17.4, 2.5, 0, 'U2', {'marque': ['LV31A']}], ['SO8', 9, 17, 270, 'U3', {'marque': ['LM393D']}],
          ['QUARTZ', -8.4, 17.4, 0, 'Y1', {'marque': ['20.000']}], ['SOT23', 11.4, -18.8, 0, 'Q1'], ['C0805', -11.4, -18.4, 0, 'C1'], ['C0603', -15.6, -8, 0, 'C2'], ['R0603', -11.2, -9.8, 0, 'R1', {'marque': ['103']}],
          ['C0805', -17, 10.4, 0, 'C3'], ['R0603', -12, 12, 0, 'R2', {'marque': ['472']}], ['R0603', 14.6, -6.6, 0, 'R3', {'marque': ['121']}], ['R0603', 11.6, -11.6, 0, 'R4', {'marque': ['121']}],
          ['C0603', 16, 10.8, 0, 'C4'], ['R0603', 2, 13.2, 0, 'R5', {'marque': ['331']}], ['R0603', -3, 13, 0, 'R6', {'marque': ['100']}], ['C0603', 21.4, -4.4, 90, 'C5'], ['C0603', -8.2, -14, 0, 'C6'],
          ['POINT', -21.8, -7.6, 0, 'TP1'], ['POINT', -7.4, -22.8, 0, 'TP2']],
         [{'t': 'FHA-ENC', 'h': 1.3, 'centre': [-3.5, -11.6]}]),
}


def circuits(n):
    comp, textes = CARTES[n]
    return {'codeur': {'deduite': 'implantation d\'une petite carte de codeur incrémental : circuit de comptage, comparateurs, émetteur de ligne, quartz, découplages ; aux cotes des boîtiers normalisés',
                       'z': 0, 'e': 'e_pc', 'contours': [{'cercle': {'r': 'r_pc1'}}, {'cercle': {'r': 'r_pc0'}}] + [{'cercle': {'r': 'M_vp / 2 + j_v', 'centre': c, 'n': 12}} for c in plots()],
                       'composants': comp + [['PRISE', 0, '-(y_pr0 + y_pr1) / 2', 180, 'CN1', {'n': 4, 'pas': 'p_fc', 'L': 'a_pr', 'l': 'y_pr1 - y_pr0', 'h': 'h_pr'}]]
                       + [['PLOT', *c, 0, '', {'r': 'k_dk * M_vp / 2 + j_ax', 'trou': 'M_vp / 2 + j_v'}] for c in plots()], 'textes': textes}}


def plots(sy=-1):
    """Les trois vis de la carte, dans le repère de la carte (retournée : y change de signe) ou de l'actionneur (sy = 1)."""
    return [[f'r_vp * cos(radians({a}))', f'{"-" if sy < 0 else ""}r_vp * sin(radians({a}))'] for a in ('a_s', '180 - a_s', '-90')]


def pieces(n):
    zr0, zr1, zm = 'z_b - w_r', 'z_b + w_r', '(z_s0 + z_s1) / 2'
    arc = lambda r, de, a, **k: {'arc': {'centre': [0, 0], 'rayon': r, 'de': de, 'a': a, **k}}
    secteur = lambda ra, rb, de, a, **k: {'polygone': [arc(ra, de, a, **k), [f'({rb}) * cos(radians({a}))', f'({rb}) * sin(radians({a}))'], arc(rb, a, de, **k)]}
    P = []

    def piece(nom, groupe, matiere, source, role, eclate, fiche, construction, **k):
        P.append({'nom': nom, 'groupe': groupe, 'matiere': matiere, 'matiere_source': {'deduite': source} if isinstance(source, str) else source,
                  'role': role, 'animation': 'fixe', 'eclate': eclate, 'fiche': fiche, **k, 'construction': construction})

    photo = lambda ou: {'source': HN, 'ou': ou}
    nu = photo('p. 1 et 2, photographies : boîtier en aluminium usiné nu')
    # ----- boîtier -----
    vis_capot = [list(c) for c in quatre('(h - e_vc)', '(n0 - e_vc)')]
    piece('carter', 'fha', 'alu', nu, 'boîtier □{H} de l’actionneur FHA-%dC : bride percée de {n_f} trous φ{d_f} sur φ{P_f}, encoches des têtes de vis ; il porte la '
          'couronne rigide, le stator et le roulement avant du moteur (intérieur déduit)' % n, [-1.0], 'fha_carter',
          [bloc_abattu([contour_carre()], '-e_f', 0, 'ch', 'ch'), {'unir': [bloc_abattu([corps()], 'z_cv', '-e_f / 2', 'j_ax', 'j_ax')]},
           {'percer': [rev([0, 1], ['r_e + j_sr', 1], ['r_e + j_sr', 'z_c1 - j_sr'], ['A / 2 + j_sr', 'z_c1 - j_sr'], ['A / 2 + j_sr', 'z_c0 - j_sr'], ['r_pc', 'z_c0 - j_sr'], ['r_pc', 'z_c0 - e_cl / 2 / 2'],
                           ['D_r / 2 - e_ep', 'z_c0 - e_cl / 2 / 2'], ['D_r / 2 - e_ep', 'z_ra + B_r'], ['D_r / 2 + j_sr', 'z_ra + B_r'], ['D_r / 2 + j_sr', 'z_ra'], ['r_mo', 'z_ra'],
                           ['r_mo', 'z_cl'], ['R_al + j_sr', 'z_cl'], ['R_al + j_sr', 'z_cv - 1'], [0, 'z_cv - 1']),
                       {'motif': {'forme': {'trou': {'d': 'd_f', 'z': ['-e_f', 0], 'chanfrein_bas': 'j_ax', 'chanfrein_haut': 'j_ax', 'segments': 28}}, 'nombre': 'n_f', 'rayon': 'P_f / 2', 'depart': 'a_f', 'tourner': False}},
                       {'boite': {'x': ['-w_fn / 2', 'w_fn / 2'], 'y': ['R_al - 1', 'h + 1'], 'z': ['z_fl', 'z_fl + h_fn']}},
                       {'motif': {'forme': {'trou': {'d': 'M_c + e_fi', 'z': ['z_cl', 'z_c0'], 'segments': 12}}, 'nombre': 'n_c', 'rayon': 'Q_c / 2', 'tourner': False}}]
                      + [{'trou': {'d': 'M_cv + e_fi', 'z': ['z_cv', '-L_b + p_cv + L_cv + 1'], 'fond': 'conique_haut', 'centre': c, 'segments': 12}} for c in vis_capot]}], carter=True)
    piece('centrage', 'fha', 'alu', nu, 'centrage fixe φ{D_n} h7 : il entre dans l’alésage du bras et porte la bague extérieure du roulement', [0.0], 'fha_carter',
          [rev(['r_e + j_sr', 'j_sr'], ['D_n / 2', 'j_sr'], ['D_n / 2', 'L_n', {'chanfrein': 'ch'}], ['r_e + j_sr', 'L_n', {'chanfrein': 'j_ax'}])], carter=True)
    piece('flasque_arriere', 'fha', 'alu', 'aluminium (non publié)', 'flasque arrière du moteur : porte le second roulement et la diode du codeur', [-2.3], 'servo_flasque',
          [rev(['D_r / 2 - e_ep', 'z_cv'], ['R_al - j_v', 'z_cv'], ['R_al - j_v', 'z_fl'], ['r_mo', 'z_fl'], ['r_mo', 'z_rr + B_r'], ['D_r / 2 + j_sr', 'z_rr + B_r'], ['D_r / 2 + j_sr', 'z_rr'],
               ['D_r / 2 - e_ep', 'z_rr'])])
    piece('capot_codeur', 'fha', 'alu', nu, 'capot du codeur ; le passage creux φ{d_h} traverse tout l’actionneur', [-3.6], 'fha_carter',
          [bloc_abattu([corps()], '-L_b', 'z_cv - j_sr', 'ch', 'j_ax'),
           {'percer': [rev([0, '-L_b + e_cc'], ['R_al', '-L_b + e_cc'], ['R_al', 'z_cv + 1'], [0, 'z_cv + 1']), {'trou': {'d': '2 * (r_ta + j_ax)', 'z': ['-L_b', '-L_b + e_cc']}}]
                      + [{'trou': {'d': 'M_cv + 2 * k_nc', 'z': ['-L_b + p_cv', 'z_cv'], 'centre': c, 'segments': 10}} for c in vis_capot]
                      + [{'trou': {'d': '2 * M_cv', 'z': ['-L_b', '-L_b + p_cv'], 'centre': c, 'segments': 24}} for c in vis_capot]
                      + [{'boite': {'x': ['-2 * p_fc', '2 * p_fc'], 'y': ['R_al - 1', 'h + 1'], 'z': ['z_fc - 2 * r_fc', 'z_fc + l_mt / 2']}}]}], carter=True)
    piece('vis_capot', 'fha', 'acier_brunit', 'vis à six pans creux ISO 4762, acier à l’oxyde noir', 'vis M{M_cv} × {L_cv} du capot du codeur (4)', [-4.6], 'fha_vis',
          [{'fusion': [{'transformer': {'forme': vis_chc('M_cv', 'L_cv', 0), 'rotation': [{'axe': 'z', 'angle': a}], 'translation': [x, y, '-L_b + p_cv']}} for (x, y), a in zip(vis_capot, (0, 'a_f', 'a_s / 2', 'a_s'))]}])
    # ----- roulement de sortie -----
    piece('roulement_bague_ext', 'fha', 'acier_brunit', photo('p. 2 : bague extérieure noire, marquée, affleurant dans le centrage'),
          'bague extérieure du roulement à rouleaux croisés (dp {dp} : C {C_dyn} N, C0 {C_0} N, moment admissible {Mc} N·m)', [1.0], 'roulement_rouleaux_croises',
          [rev(['dp / 2 + j_v', zr0], ['r_e', zr0], ['r_e', 'L_n - p_rb', {'chanfrein': 'j_ax'}], ['dp / 2 + j_v', 'L_n - p_rb', {'chanfrein': 'j_ax'}], ['dp / 2 + j_v', 'z_b + a_v - j_v'],
               ['dp / 2 + a_v', 'z_b'], ['dp / 2 + j_v', 'z_b - a_v + j_v'])])
    piece('roulement_rouleaux', 'fha', 'acier_rectifie', 'acier à roulement rectifié', '{Z} rouleaux croisés à ±{a_rl}° : un seul roulement tient la charge, le moment et la poussée',
          [1.5], 'roulement_rouleaux_croises',
          [{'motif': {'forme': {'revolution': {'profil': [[0, '-L_w / 2'], ['d_w / 2', '-L_w / 2'], ['d_w / 2', 'L_w / 2'], [0, 'L_w / 2']],
                                               'segments': 12}},
                      'nombre': 'Z', 'rayon': 'dp / 2', 'z': 'z_b', 'variantes': [{'rotation': [{'axe': 'y', 'angle': 'a_rl'}]}, {'rotation': [{'axe': 'y', 'angle': '-a_rl'}]}]}}])
    piece('joint_sortie', 'fha', 'caoutchouc', 'joint à lèvre en élastomère (le manuel ne le nomme pas)', 'joint à lèvre entre la bride de sortie et la bague extérieure', [1.2], 'joint_levre',
          [rev(['D_o / 2 + j_v', 'L_n - p_rb - l_gl'], ['dp / 2', 'L_n - p_rb - l_gl'], ['dp / 2', 'L_n - p_rb - j_ax'], ['D_o / 2 + j_v', 'L_n - p_rb - j_ax - j_ax'])])
    piece('sortie', 'fha_sortie', 'acier_brunit', photo('p. 1 et 2, photographies : bride de sortie noire'),
          'bride de sortie φ{D_o} h7, creuse φ{d_h} : {n_s} taraudages M{M_s} sur φ{P_s} ; elle porte la piste intérieure du roulement et le fond de la flexspline (couple maximal '
          '{T_max} N·m, {n_max} tr/min)', [2.4], 'fha_sortie',
          [rev(['r_ta + j_v', 'z_fd + j_sr'], ['r_ta + j_v', 'z_o - e_col'], ['r_ta + e_col + j_v', 'z_o - e_col'], ['r_ta + e_col + j_v', 'z_o'], ['D_o / 2', 'z_o', {'chanfrein': 'ch'}],
               ['D_o / 2', zr1], ['dp / 2 - j_v', zr1], ['dp / 2 - j_v', 'z_b + a_v - j_v'], ['dp / 2 - a_v', 'z_b'], ['dp / 2 - j_v', 'z_b - a_v + j_v'], ['dp / 2 - j_v', f'{zr0} + j_ax'],
               ['r_cv', f'{zr0} + j_ax'], ['r_cv', 'z_fd + j_sr']),
           {'percer': [{'motif': {'forme': {'taraudage': {'M': 'M_s', 'z': ['z_o - p_s', 'z_o']}}, 'nombre': 'n_s', 'rayon': 'P_s / 2', 'depart': 'a_s', 'tourner': False}},
                       {'motif': {'forme': {'trou': {'d': 'd_2', 'z': ['z_o - p_s', 'z_o']}}, 'nombre': 2, 'rayon': 'P_s / 2', 'depart': 0, 'tourner': False}},
                       {'motif': {'forme': {'trou': {'d': 'M_vf + e_fi', 'z': ['z_fd', 'z_fd + 2 * M_vf'], 'segments': 12}}, 'nombre': 'n_vf', 'rayon': 'r_vf', 'tourner': False}}]}])
    piece('tube_central', 'fha_sortie', 'acier_rectifie', photo('p. 1 et 2 : bague claire au bord du passage creux'), 'tube du passage creux φ{d_h} : il isole les câbles de l’arbre du moteur (longueur déduite)',
          [3.2], 'fha_sortie', [rev(['d_h / 2', '-L_b'], ['r_ta', '-L_b'], ['r_ta', 'z_o - e_col'], ['r_ta + e_col', 'z_o - e_col'], ['r_ta + e_col', 'z_o', {'chanfrein': 'j_ax'}],
                                    ['d_h / 2', 'z_o', {'chanfrein': 'j_ax'}])])
    # ----- réducteur : jeu de composants CSF -----
    piece('couronne_dentee', 'fha', 'acier', 'acier allié trempé (matière non publiée)', 'couronne rigide du réducteur : {Z_c} dents intérieures, φ{A} × {F_c + E_c}, vissée dans le boîtier', [0.2],
          'hd_couronne', [bloc([{'cercle': {'r': 'A / 2'}}, denture('r_pc + a_p * m_d', 'r_pc - a_dt * m_d', 'Z_c', '180 / Z_c')], 'z_c0', 'z_c1'),
                          {'percer': [{'motif': {'forme': {'trou': {'d': 'M_c + k_nc', 'z': ['z_c0', 'z_c1'], 'segments': 10}}, 'nombre': 'n_c', 'rayon': 'Q_c / 2', 'tourner': False}},
                                      {'motif': {'forme': {'cylindre': {'r': 'M_c', 'z': ['z_c1 - k_nc - M_c', 'z_c1 + 1'], 'segments': 14}}, 'nombre': 'n_c', 'rayon': 'Q_c / 2', 'tourner': False}}]}])
    piece('vis_couronne', 'fha', 'acier_brunit', 'vis à six pans creux ISO 4762', 'vis M{M_c} de la couronne rigide ({n_c}), têtes noyées', [0.7], 'hd_couronne',
          [{'motif': {'forme': vis_chc('M_c', 'z_c1 - k_nc - M_c - z_c0 + e_cl - 0.5', '(z_c1 - k_nc - M_c)', -1), 'nombre': 'n_c', 'rayon': 'Q_c / 2', 'tourner': False}}])
    piece('flexspline_dents', 'fha_rotor', 'acier', 'acier allié trempé (matière non publiée)', 'flexspline : {Z_f} dents de module {m_d}, en prise aux deux bouts du grand axe de l’ellipse', [1.6],
          'hd_flexspline', [bloc([denture('r_fp', 'r_pf + a_dt * m_d', 'Z_f'), {'cercle': {'r': 'r_fi'}}], 'z_f0', 'z_f1'), {'deformer': {'d': 'm_d', 'rn': '(r_fi + r_fp) / 2'}}])
    piece('flexspline_jupe', 'fha_sortie', 'acier', 'acier allié trempé (matière non publiée)', 'flexspline : jupe mince et fond, vissés sur la bride de sortie', [1.6], 'hd_flexspline',
          [rev(['r_fp - e_ju', 'z_f1 + j_v'], ['r_fp', 'z_f1 + j_v'], ['r_fp', 'z_fd', {'chanfrein': 'k_e'}], ['r_hf', 'z_fd'], ['r_hf', 'z_fd - e_mf'], ['J_c / 2', 'z_fd - e_mf'],
               ['J_c / 2 + k_e', 'z_fd - e_fd'], ['r_fp - e_ju', 'z_fd - e_fd', {'chanfrein': 'k_e'}]),
           {'percer': [{'motif': {'forme': {'trou': {'d': 'M_vf + k_nc', 'z': ['z_fd - e_mf', 'z_fd'], 'segments': 10}}, 'nombre': 'n_vf', 'rayon': 'r_vf', 'tourner': False}}]}])
    piece('vis_flexspline', 'fha_sortie', 'acier_brunit', 'vis à six pans creux ISO 4762', 'vis M{M_vf} du fond de la flexspline sur la bride de sortie ({n_vf})', [0.9], 'hd_flexspline',
          [{'motif': {'forme': vis_chc('M_vf', 'e_mf + 2 * M_vf - 0.5', '(z_fd - e_mf)'), 'nombre': 'n_vf', 'rayon': 'r_vf', 'tourner': False}}])
    piece('roulement_souple_bague_ext', 'fha_rotor', 'acier_rectifie', 'acier à roulement rectifié', 'roulement souple : bague extérieure mince, frettée dans la flexspline', [-0.2], 'hd_roulement_souple',
          [rev(['R_ob + e_bg', 'z_o0'], ['r_fi', 'z_o0'], ['r_fi', 'z_o1'], ['R_ob + e_bg', 'z_o1'], arc('r_og', 'a_og', '-a_og', centre=['R_ob', 'z_ob'], pas=45)),
           {'deformer': {'d': 'm_d', 'rn': '(R_ob + e_bg + r_fi) / 2'}}])
    piece('roulement_souple_bague_int', 'fha_rotor', 'acier_rectifie', 'acier à roulement rectifié', 'roulement souple : bague intérieure, sur la came', [-0.2], 'hd_roulement_souple',
          [rev(['r_oi', 'z_o0'], ['R_ob - e_bg', 'z_o0'], arc('r_og', '180 + a_og', '180 - a_og', centre=['R_ob', 'z_ob'], pas=45), ['R_ob - e_bg', 'z_o1'], ['r_oi', 'z_o1']),
           {'deformer': {'d': 'm_d', 'rmin': 'r_rc', 'rmax': 'r_oi'}}])
    piece('roulement_souple_billes', 'fha_rotor', 'acier_rectifie', 'billes en acier à roulement', 'roulement souple : {n_ob} billes φ{d_ob}', [-0.2], 'hd_roulement_souple',
          [{'motif': {'forme': {'sphere': {'r': 'd_ob / 2', 'segments': 12}}, 'nombre': 'n_ob', 'rayon': 'R_ob', 'z': 'z_ob', 'onde': {'d': 'm_d', 'rn': 'R_ob'}}}])
    piece('came_elliptique', 'fha_rotor', 'acier', 'acier allié trempé', 'came elliptique du générateur d’onde, montée sur l’arbre creux du moteur', [-0.6], 'hd_came',
          [rev(['d_r / 2', 'z_o0'], ['r_oi - 2 * e_fi', 'z_o0', {'chanfrein': 'j_ax'}], ['r_oi - 2 * e_fi', 'z_o1', {'chanfrein': 'j_ax'}], ['d_r / 2', 'z_o1']),
           {'deformer': {'d': 'm_d', 'rmin': 'r_rc', 'rmax': 'r_oi'}}])
    piece('ecrou_came', 'fha_rotor', 'acier_brunit', 'écrou à encoches, acier à l’oxyde noir', 'écrou de la came sur l’arbre creux', [-0.1], 'hd_circlip',
          [bloc([{'cercle': {'r': 'd_r / 2 + e_col'}}, {'cercle': {'r': 'd_r / 2'}}], 'z_o1 + e_fi', 'z_o1 + e_col'),
           {'percer': [{'motif': {'forme': {'boite': {'x': ['d_r / 2 + e_col / 2', 'd_r / 2 + 2 * e_col'], 'y': ['-e_ep', 'e_ep'], 'z': ['z_o1 - 1', 'z_o1 + 2 * e_col']}}, 'nombre': ent(4)}}]}])
    # ----- moteur -----
    P.extend(bague('roulement_avant', 'fha', 'd_r', 'D_r', 'B_r', 'Z_r', 'Dw_r', 'z_ra', 'roulement_billes', 'roulement_billes'))
    P.extend(bague('roulement_arriere', 'fha', 'd_r', 'D_r', 'B_r', 'Z_r', 'Dw_r', 'z_rr', 'roulement_billes', 'roulement_billes'))
    for p in P[-8:]:
        p['eclate'] = [-0.8] if p['nom'].startswith('roulement_avant') else [-2.0]
        if p['nom'].endswith('_int'):
            p['groupe'] = 'fha_rotor'
        for op in p['construction']:                                    # petites billes : 12 côtés, sans quoi l'ombrage les montre à facettes
            if 'motif' in op:
                op['motif']['forme']['sphere']['segments'] = 12
            if 'percer' in op:
                op['percer'][0]['motif']['forme']['sphere']['segments'] = 8
    for z, F in ((-0.8, flasques('roulement_avant', 'fha', 'd_r', 'D_r', 'B_r', 'Dw_r', 'z_ra')), (-2.0, flasques('roulement_arriere', 'fha', 'd_r', 'D_r', 'B_r', 'Dw_r', 'z_rr'))):
        F[0]['eclate'], F[1]['eclate'] = [z - 0.12], [z + 0.12]
        P.extend(F)
    flanc = lambda t, sg: [f'({t}) * cos(radians(tau_e)) + w_d / 2 * sin(radians(tau_e))', f'{sg}(({t}) * sin(radians(tau_e)) - w_d / 2 * cos(radians(tau_e)))']
    th_o = 'degrees(asin(b_o / 2 / r_si))'
    encoche = [arc('r_si', f'-2 * tau_e + {th_o}', f'-({th_o})', pas=4), ['r_be', '-b_o / 2'], flanc('r_be + h_ch', '-'), flanc('t_f', '-'), arc('r_fo', '-th_f', 'th_f', pas=4),
               flanc('t_f', ''), flanc('r_be + h_ch', ''), ['r_be', 'b_o / 2']]
    piece('stator', 'fha', 'toles', 'paquet de tôles magnétiques au silicium (non publié)', 'stator du moteur plat : paquet de tôles de {z_s1 - z_s0} ({Z_en} dents)', [-1.3], 'stator',
          [bloc([{'cercle': {'r': 'R_al'}}, {'repete': {'motif': encoche, 'nombre': 'Z_en'}}], 'z_s0', 'z_s1')])
    piece('bobinage', 'fha', 'cuivre_emaille', 'fil de cuivre émaillé (non publié)', 'bobinage triphasé concentré : une bobine autour de chaque dent', [-1.3], 'bobinage',
          [{'motif': {'forme': {'bobine': {'x': ['x_b0', 'x_b1'], 'y': 'w_d / 2 + j_b', 'z': ['z_s0 - e_iso', 'z_s1 + e_iso'], 'r': 'j_t', 'epaisseur': [['x_b0', 'e_bo - j_b'], ['x_b1', 'e_bo - j_b']],
                                           'd_fil': 'd_feb', 'tete': '(h_tb - e_iso) / (e_bo - j_b)'}}, 'nombre': 'Z_en', 'depart': 'tau_e'}}])
    piece('isolants_stator', 'fha', 'polyamide', 'flasques isolants moulés, forme courante des bobinages concentrés (non publiés)', 'isolants entre les têtes de bobines et les tôles, aux deux bouts du stator', [-1.3], 'stator',
          [{'fusion': [bloc([{'cercle': {'r': 'r_fo + 2 * e_iso'}}, {'repete': {'motif': encoche, 'nombre': 'Z_en'}}], a, b) for a, b in (('z_s0 - e_iso + e_fi', 'z_s0 - e_fi'), ('z_s1 + e_fi', 'z_s1 + e_iso - e_fi'))]
                      + [anneau('r_fo + e_iso', 'r_fo + 2 * e_iso', 'z_s1 + e_iso', 'z_s1 + h_tb - e_iso / 2')]}], detail=True)
    # chaque fil a son trajet : de la bobine à la boîte, un manchon qui le raccorde au conducteur du câble, puis la gaine, où les quatre conducteurs sont en carré
    zm1, bout, manchons = '-z_bx - f_gl1 * l_bx', 'w_bx / 2 - l_gl + e_jc', []
    for nom, m, x, sy, sz in (('fil_phase', 'gaine_rouge', '-p_fil', '-', ''), ('fil_phase_v', 'gaine_blanche', '0', '', '-'), ('fil_phase_w', 'caoutchouc', 'p_fil', '-', '-')):
        y, z = f'y_gl + {sy}(r_fil + e_fi)', f'{zm1} + {sz}(r_fil + e_fi)'
        piece(nom, 'fha', m, 'fils isolés ; couleurs déduites (HDN, p. 2 : fils rouges, noirs, verts et jaunes à la sortie du câble)', 'fils des phases U, V, W : des bobines au câble du moteur, par la boîte',
              [-1.0], 'fha_fils', [{'tube': {'chemin': [[x, 'x_b1 + r_fil + j_b', 'z_fn'], [x, y, 'z_fn'], ['x_fb', y, z], [bout, y, z]], 'r': 'r_fil', 'pli': 'pli_f', 'segments_section': 10, 'pas': 6}}])
        manchons.append({'tube': {'chemin': [[x, 'h + j_t', 'z_fn'], [x, 'y_gl - pli_f - r_fil', 'z_fn']], 'r': 'r_mch', 'segments_section': 12}})
    zt, yt = '-z_bx - e_cc - l_ct', 'y_gl + r_fil + e_fi'
    piece('fil_terre', 'fha', 'gaine_verte', 'fil isolé vert (HDN, p. 2 : un fil vert à la sortie du câble)', 'fil de terre : de la vis de terre du boîtier au câble du moteur', [-1.0], 'fha_fils',
          [{'tube': {'chemin': [['-x_ct + r_ct + 1', 'h + e_ct + r_fil', zt], ['-p_fil', 'h + e_ct + r_fil', zt], ['x_fb', yt, f'{zm1} + r_fil + e_fi'], [bout, yt, f'{zm1} + r_fil + e_fi']],
                     'r': 'r_fil', 'pli': 'pli_f', 'segments_section': 10, 'pas': 6}}], detail=True)
    sur_h = lambda f, x, z, y='h': {'transformer': {'forme': f, 'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [x, y, z]}}
    piece('cosse_terre', 'fha', 'etain', 'cosse à œillet en cuivre étamé (non publiée)', 'cosse du fil de terre, sertie et vissée sur le boîtier', [-1.0], 'fha_fils',
          [{'fusion': [sur_h(bloc([{'cercle': {'r': 'r_ct'}}, {'cercle': {'r': 'M_ct / 2 + j_v'}}], 'e_fi', 'e_ct'), '-x_ct', zt),
                       {'tube': {'chemin': [['-x_ct + r_ct + e_fi', 'h + e_ct + r_fil', zt], ['-x_ct + r_ct + 2 * p_fil / 2 + e_col', 'h + e_ct + r_fil', zt]], 'r': 'r_fil + j_ax', 'segments_section': 10}}]}], detail=True)
    piece('vis_terre', 'fha', 'acier', 'vis à tête bombée ISO 7045', 'vis de terre du boîtier', [-1.0], 'fha_fils',
          [{'transformer': {'forme': {'vis': {'norme': 'vis_iso7045', 'd': 'M_ct', 'L': ent(4), 'k': 'M_ct / 2'}}, 'rotation': [{'axe': 'x', 'angle': 90}], 'translation': ['-x_ct', 'h + e_ct + e_fi', zt]}}], detail=True)
    piece('manchons_fils', 'fha', 'polyamide', 'manchons à sertir isolés (non publiés)', 'manchons qui raccordent les fils du bobinage aux conducteurs du câble', [-1.0], 'fha_fils', [{'fusion': manchons}], detail=True)
    piece('arbre', 'fha_rotor', 'acier', 'arbre en acier rectifié', 'arbre creux du moteur φ{d_r}, autour du tube central ; il porte la came, le rotor et le disque du codeur', [-1.7], 'arbre_moteur',
          [rev(['r_ar', 'z_cd - j_ax'], ['d_r / 2', 'z_cd - j_ax'], ['d_r / 2', 'z_o1 + 2 * e_col', {'chanfrein': 'j_ax'}], ['r_ar', 'z_o1 + 2 * e_col', {'chanfrein': 'j_ax'}])])
    piece('culasse_rotor', 'fha_rotor', 'acier_sombre', 'culasse en acier doux', 'culasse du rotor : jante sous les aimants et voile sur l’arbre', [-1.7], 'culasse_rotor',
          [{'revolution': {'profil': [['d_r / 2', f'{zm} - e_vo / 2'], ['r_je', f'{zm} - e_vo / 2'], ['r_je', 'z_s0'], ['r_cul', 'z_s0'], ['r_cul', 'z_s1'], ['r_je', 'z_s1'],
                                      ['r_je', f'{zm} + e_vo / 2'], ['d_r / 2', f'{zm} + e_vo / 2']], 'segments': 48}}])
    piece('aimant', 'fha_rotor', 'aimant_n', 'aimants NdFeB en tuiles, pôles N et S alternés', 'aimant permanent en tuile ({2 * n_pp} pôles)', [-1.7], 'aimant',
          [bloc([secteur('r_ro', 'r_cul + 2 * e_fi', '-a_aim / 2', 'a_aim / 2', pas=6)], 'z_s0', 'z_s1')],
          exemplaires=[{'rotation': [{'axe': 'z', 'angle': f'{ent(k)} * a_pole'}], **({'matiere': 'aimant_s'} if k % 2 else {})} for k in range(1, 12)])
    # ----- codeur -----
    piece('codeur_moyeu', 'fha_rotor', 'alu', 'moyeu en aluminium', 'codeur : moyeu du disque', [-2.6], 'codeur_disque',
          [rev(['d_r / 2', 'z_cd'], ['r_cm', 'z_cd'], ['r_cm', 'z_cv - j_t'], ['d_r / 2', 'z_cv - j_t'])])
    piece('codeur_disque', 'fha_rotor', 'verre', 'disque de verre gravé (codeur incrémental optique ; type non publié)', 'codeur incrémental : disque gradué φ{2 * r_cd}', [-2.6], 'codeur_disque',
          [rev(['r_cm', 'z_cd'], ['r_cd', 'z_cd'], ['r_cd', 'z_cd + t_cd'], ['r_cm', 'z_cd + t_cd'])])
    piece('codeur_piste', 'fha_rotor', 'acier_sombre', 'piste chromée déposée sur le verre', 'codeur : piste incrémentale ({n_gr} traits dessinés ; un vrai disque en porte des milliers)', [-2.6], 'codeur_disque',
          [{'motif': {'forme': {'boite': {'x': ['r_cd - p_rb - l_gr', 'r_cd - p_rb'], 'y': ['-w_gr / 2', 'w_gr / 2'], 'z': ['z_cd - e_gr', 'z_cd']}}, 'nombre': 'n_gr'}}])
    piece('codeur_del', 'fha', 'plastique', 'support de diode en plastique', 'codeur : support de la diode, en face de la tête de lecture', [-2.45], 'codeur_del',
          [bloc([rect('r_cd - 2 * l_gr', 'r_cd', '-h_te', 'h_te', 'p_rb')], 'z_cd + t_cd + p_rb', 'z_cv')])
    piece('codeur_tete', 'fha', 'puce', 'boîtier de composant en résine noire', 'codeur : tête de lecture (réticule et photodiodes)', [-2.9], 'codeur_tete',
          [bloc([rect('r_cd - 2 * l_gr', 'r_cd', '-h_te', 'h_te', 'p_rb')], 'z_pc', 'z_cd - e_gr - p_rb')])
    dos = lambda f: {'transformer': {'forme': f, 'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [0, 0, 'z_pc - e_pc']}}          # composants vers l'arrière
    carte = lambda nom, partie, matiere, source, role, **k: piece(nom, 'fha', matiere, source, role, [-3.0], 'codeur_carte', [dos({'circuit': {'nom': 'codeur', 'partie': partie}})], **k)
    carte('codeur_carte', 'ame', 'fr4', 'circuit imprimé verre-époxy', 'codeur : carte électronique')
    carte('codeur_epargne', 'epargne', 'epargne', 'vernis épargne vert', 'codeur : vernis épargne de la carte')
    carte('codeur_cuivre', 'pistes', 'epargne_cuivre', 'cuivre de 35 µm sous le vernis', 'codeur : pistes et vias (tracé non publié)', detail=True)
    carte('codeur_puce', 'noir', 'puce', 'boîtiers en résine noire', 'codeur : circuits de la carte (implantation non publiée)')
    carte('codeur_pattes', 'etain', 'etain', 'pattes et soudures étamées', 'codeur : pattes, pastilles et soudures', detail=True)
    carte('codeur_condensateurs', 'ceramique', 'ceramique', 'condensateurs céramiques', 'codeur : condensateurs céramiques', detail=True)
    carte('codeur_repere', 'serigraphie', 'serigraphie', 'encre blanche', 'codeur : sérigraphie de la carte et marquage des boîtiers', detail=True)
    carte('codeur_prise', 'prise', 'plastique', 'embase en plastique clair', 'codeur : prise du câble', detail=True)
    piece('codeur_entretoises', 'fha', 'laiton', 'entretoises en laiton (non publiées)', 'codeur : trois entretoises entre le flasque et la carte', [-2.7], 'codeur_carte',
          [{'fusion': [bloc([{'cercle': {'r': 'r_ep', 'centre': c, 'n': 6}}], 'z_pc + e_fi', 'z_cv - e_fi') for c in plots(1)]}])
    piece('codeur_vis', 'fha', 'acier_brunit', 'vis à tête bombée ISO 7045', 'codeur : vis M{M_vp} × {L_vp} de la carte (3)', [-3.3], 'codeur_carte',
          [{'fusion': [{'transformer': {'forme': {'vis': {'norme': 'vis_iso7045', 'd': 'M_vp', 'L': 'L_vp', 'k': 'M_vp / 2'}}, 'rotation': [{'axe': 'z', 'angle': a}],
                                        'translation': [*c, 'z_pc - e_pc - r_cu35']}} for c, a in zip(plots(1), ('a_s', 0, 'a_f'))]}], detail=True)
    for nom, m, x, sy, sz in (('codeur_fils', 'gaine_rouge', '-(1 + 1 / 2) * p_fc', '', ''), ('codeur_fils_noir', 'caoutchouc', '-p_fc / 2', '', '-'),
                              ('codeur_fils_vert', 'gaine_verte', 'p_fc / 2', '-', ''), ('codeur_fils_blanc', 'gaine_blanche', '(1 + 1 / 2) * p_fc', '-', '-')):
        y, z = f'y_gl + {sy}p_fg / 2', f'-z_bx - f_gl2 * l_bx + {sz}p_fg / 2'
        piece(nom, 'fha', m, 'fils isolés ; couleurs déduites (HDN, p. 2)', 'codeur : fils de la carte au câble du codeur', [-3.0], 'servo_fils',
              [{'tube': {'chemin': [[x, 'y_pr1 - e_jc', 'z_fc'], [x, 'R_al', 'z_fc'], [x, y, z], ['w_bx / 2 - l_gl + e_jc', y, z]], 'r': 'r_fc', 'pli': 'pli_f', 'segments_section': 8, 'pas': 5}}], detail=True)
    # ----- boîte des câbles -----
    zb0, zb1, xb = '-z_bx - l_bx', '-z_bx', 'w_bx / 2'
    boite = photo('p. 1 et 2, photographies : boîte moulée à couvercle, quatre vis noires dans les coins, joint noir')
    y0, yc, y1 = 'h + e_jb', 'h + h_bx - e_cvb', 'h + h_bx'
    zl = 'l_bx / 2'                                        # couvercle centré sur l'axe de la boîte : ses arêtes se chanfreinent
    croix = {'polygone': [[f'-{xb} + c_vb', f'-{zl}'], [f'{xb} - c_vb', f'-{zl}'], [f'{xb} - c_vb', f'-{zl} + c_vb', {'conge': 'ch'}], [xb, f'-{zl} + c_vb'], [xb, f'{zl} - c_vb'],
                          [f'{xb} - c_vb', f'{zl} - c_vb', {'conge': 'ch'}], [f'{xb} - c_vb', zl], [f'-{xb} + c_vb', zl], [f'-{xb} + c_vb', f'{zl} - c_vb', {'conge': 'ch'}], [f'-{xb}', f'{zl} - c_vb'],
                          [f'-{xb}', f'-{zl} + c_vb'], [f'-{xb} + c_vb', f'-{zl} + c_vb', {'conge': 'ch'}]]}
    sorties = ('-z_bx - f_gl1 * l_bx', '-z_bx - f_gl2 * l_bx')
    vers_x = lambda f, z: {'transformer': {'forme': f, 'rotation': [{'axe': 'y', 'angle': 90}], 'translation': [xb, 'y_gl', z]}}
    piece('boite_cables', 'fha', 'alu_brut', boite, 'boîte de sortie des câbles du moteur et du codeur ({w_bx} × {l_bx} × {h_bx})', [-1.0], 'fha_carter',
          [{'fusion': [bloc([rect(f'-{xb}', xb, zb0, zb1, 'r_bx'), rect(f'-{xb} + e_cc', f'{xb} - e_cc', f'{zb0} + e_cc', f'{zb1} - e_cc', 'r_bx')], y0, yc, 'y'),
                       bloc([rect(f'-{xb}', xb, zb0, zb1, 'r_bx')], f'{yc} + e_fi', f'{y1} - p_vb', 'y'), {'transformer': {'forme': {'abattu': {'contour': croix, 'couches': [[f'{y1} - p_vb + e_fi', 0], [f'{y1} - ch', 0], [y1, 'ch']]}},
                                        'rotation': [{'axe': 'x', 'angle': -90}], 'translation': [0, 0, '-z_bx - l_bx / 2']}}]},
           {'percer': [vers_x(rev([0, '-e_cc - 1'], ['d_cab / 2 + j_ax', '-e_cc - 1'], ['d_cab / 2 + j_ax', 1], [0, 1]), z) for z in sorties]}], carter=True)
    piece('joint_boite', 'fha', 'caoutchouc', boite, 'joint de la boîte des câbles', [-1.0], 'fha_joint',
          [bloc([rect(f'-{xb} - j_ax', f'{xb} + j_ax', f'{zb0} - j_ax', f'{zb1} + j_ax', 'r_bx'), rect(f'-{xb} + e_cc', f'{xb} - e_cc', f'{zb0} + e_cc', f'{zb1} - e_cc', 'r_bx')], 'h', y0, 'y')])
    coin = 'r_vb + p_rb'
    piece('vis_boite', 'fha', 'acier_brunit', boite, 'vis du couvercle de la boîte (4)', [-1.0], 'fha_vis',
          [{'fusion': [{'transformer': {'forme': {'vis': {'norme': 'vis_iso7045', 'd': ent(2), 'L': ent(4), 'dk': '2 * r_vb', 'k': 'k_vb'}},
                                        'rotation': [{'axe': 'z', 'angle': a}, {'axe': 'x', 'angle': 90}], 'translation': [x, f'{y1} - p_vb', z]}}
                       for (x, z), a in zip([(x, z) for x in (f'{xb} - {coin}', f'-({xb} - {coin})') for z in (f'{zb1} - {coin}', f'{zb0} + {coin}')], ('a_s', 'a_f', 'a_s / 2', 0))]}])
    piece('presse_etoupe', 'fha', 'caoutchouc', photo('p. 2 : passe-fils noirs'), 'deux passe-fils : câble du moteur (connecteur AMP) et câble du codeur (connecteur Hirose HR25)', [-1.0], 'cable',
          [{'fusion': [vers_x(rev(['d_cab / 2', 0], ['d_gl / 2', 0], ['d_gl / 2', 'l_gl / 2'], ['d_gl / 2 - j_ax', 'l_gl / 2'], ['d_gl / 2 - j_ax', 'l_gl', {'chanfrein': 'j_ax'}], ['d_cab / 2', 'l_gl']), z) for z in sorties]}])
    noirs = photo('p. 2 : câbles noirs, manchon thermorétractable à la sortie')
    piece('cables', 'fha', 'caoutchouc', noirs, 'départ des câbles (300 et 260 mm au catalogue, coupés ici)', [-1.0], 'cable',
          [{'fusion': [vers_x(rev(['r_cc', '-l_gl - l_en'], ['d_cab / 2', '-l_gl - l_en'], ['d_cab / 2', 'l_gl + e_fi'], ['d_cab / 2 + e_gt', 'l_gl + e_fi', {'chanfrein': 'j_ax'}], ['d_cab / 2 + e_gt', 'l_gl + l_gt', {'chanfrein': 'j_ax'}],
                                  ['d_cab / 2', 'l_gl + l_gt'], ['d_cab / 2', 'l_gl + l_cab', {'conge': 'j_ax'}], ['r_cc', 'l_gl + l_cab']), z) for z in sorties]}])
    collier = lambda z: [vers_x(rev(['d_cab / 2 + e_fi', '-l_gl - l_en + ch'], ['d_cab / 2 + e_clr', '-l_gl - l_en + ch'], ['d_cab / 2 + e_clr', '-l_gl - l_en + ch + w_cl'], ['d_cab / 2 + e_fi', '-l_gl - l_en + ch + w_cl']), z),
                         {'boite': {'x': [f'{xb} - l_gl - l_en + ch - j_ax', f'{xb} - l_gl - l_en + ch + w_cl + j_ax'], 'y': ['y_gl - d_cab / 2 - e_clr - e_fi - h_clr / 2', 'y_gl - d_cab / 2 - e_clr - e_fi'],
                                    'z': [f'{z} - h_clr / 2', f'{z} + h_clr / 2']}}]
    piece('colliers', 'fha', 'plastique', 'colliers de câblage en polyamide naturel (non publiés)', 'colliers qui arrêtent la gaine des câbles dans la boîte', [-1.0], 'fha_fils',
          [{'fusion': [f for z in sorties for f in collier(z)]}], detail=True)
    # bouts des câbles : ils tournent, descendent sur la table et se terminent par leurs prises. « cable_gaine… » et « cable_ame… » : montrés seulement quand l'actionneur est ouvert seul
    haut = lambda k: f'z_tb + sg_t * ({k})'
    x0 = f'{xb} + l_gl + l_gt - e_fi'                      # sous le manchon du presse-étoupe : la gaine couvre le bout coupé, sans raccord visible
    seuls = lambda nom, m, source, role, formes: piece(nom, 'fha', m, source, role, [-1.0], 'fha_prises', [{'fusion': formes}], detail=True)
    gaine = lambda xl, y, k, z: {'tube': {'chemin': [[x0, 'y_gl', z], [xl, 'y_gl', z], [xl, f'{y} + r_lc / 2', haut(k)], [xl, y, haut(k)]], 'r': 'd_cab / 2 + e_fi', 'pli': 'r_lc', 'segments_section': 14, 'pas': 6}}
    vers_y = lambda f, x, y, z: {'transformer': {'forme': f, 'rotation': [{'axe': 'x', 'angle': 90}], 'translation': [x, y, z]}}      # z local vers -y
    ha, hh = haut('s_am / 2'), haut('D_hr / 2')
    prises = 'p. 2 : câbles noirs terminés par une prise blanche (moteur) et une prise ronde (codeur)'
    seuls('cable_gaine', 'caoutchouc', noirs, 'câbles du moteur et du codeur, jusqu’à leurs prises (300 et 260 mm au catalogue, raccourcis)',
          [gaine('x_l1', 'y_l1', 's_am / 2', sorties[0]), gaine('x_l2', 'y_l2', 'D_hr / 2', sorties[1]),
           vers_y(rev(['d_cab / 2 + 2 * e_fi', '-(1 + 1 / 2) * l_gl'], ['d_cab / 2 + e_gt', '-(1 + 1 / 2) * l_gl', {'chanfrein': 'j_ax'}], ['r_hr + 2 * e_gt', '2 * j_ax'], ['d_cab / 2 + 2 * e_fi', '2 * j_ax']), 'x_l2', 'y_l2', hh)])
    seuls('cable_gaine_amp', 'plastique', {'source': HF, 'ou': 'p. 9 : câble du moteur terminé par un connecteur AMP ; forme déduite de sa famille (boîtier en polyamide, quatre voies en carré)'},
          'prise AMP du câble du moteur : trois phases et la terre',
          [vers_y(f, 'x_l1', 'y_l1 - h_am', ha) for f in (
              bloc([rect('-s_am / 2', 's_am / 2', '-s_am / 2', 's_am / 2', 'r_am')] + [rect(f'{a} - c_am / 2', f'{a} + c_am / 2', f'{b} - c_am / 2', f'{b} + c_am / 2') for a, b in quatre('p_am / 2', 'p_am / 2')], 'e_fi', 'l_am'),
              bloc([rect('s_am / 2 + e_fi', 's_am / 2 + r_am', '-c_am / 2', 'c_am / 2')], 'l_am / 2', 'l_am - 2 * r_am'))])
    broche = [vers_y({'cylindre': {'r': 'r_cd1 + e_gt', 'z': ['l_am / 2', 'l_am - 2 * r_am'], 'centre': [a, b], 'segments': 10}}, 'x_l1', 'y_l1 - h_am', ha) for a, b in quatre('p_am / 2', 'p_am / 2')]
    seuls('cable_cuivre_contacts', 'laiton', 'contacts en alliage de cuivre étamé', 'contacts des prises des câbles',
          broche + [vers_y({'motif': {'forme': {'cylindre': {'r': 'r_hc', 'z': ['l_hr - 2 * l_gl', 'l_hr - r_am'], 'segments': 8}}, 'nombre': 'n_hr', 'rayon': 'r_hr'}}, 'x_l2', 'y_l2', hh)])
    r_hx = 'D_hr / 2'
    seuls('cable_gaine_hr25', 'acier', {'source': HF, 'ou': 'p. 9 : câble du codeur terminé par un connecteur Hirose HR25 ; forme déduite de sa famille (corps métallique tourné, bague de verrouillage moletée)'},
          'prise Hirose HR25 du câble du codeur',
          [vers_y(rev(['r_hr + 2 * e_gt + e_fi', 0], [f'{r_hx} - (1 + 1 / 2 / 2) * r_am', 0, {'chanfrein': 'j_ax'}], [f'{r_hx} - (1 + 1 / 2 / 2) * r_am', 'l_hr / 2 / 2 - ch'], [f'{r_hx} - r_am / 2', 'l_hr / 2 / 2 - ch', {'chanfrein': 'j_ax'}],
                      [f'{r_hx} - r_am / 2', 'l_hr / 2 / 2 + ch', {'chanfrein': 'j_ax'}], [f'{r_hx} - r_am', 'l_hr / 2 / 2 + ch'], [f'{r_hx} - r_am', 'l_hr / 2'], [r_hx, 'l_hr / 2', {'chanfrein': 'j_ax'}],
                      [r_hx, 'l_hr - 2 * l_gl', {'chanfrein': 'j_ax'}], [f'{r_hx} - r_am', 'l_hr - 2 * l_gl'], [f'{r_hx} - r_am', 'l_hr', {'chanfrein': 'j_ax'}], ['r_hr + 2 * e_gt + e_fi', 'l_hr']), 'x_l2', 'y_l2', hh)])
    seuls('cable_gaine_isolant', 'puce', 'isolant moulé noir (non publié)', 'isolant de la prise HR25', [vers_y(rev([0, '2 * j_ax + e_fi'], ['r_hr + 2 * e_gt', '2 * j_ax + e_fi'], ['r_hr + 2 * e_gt', 'l_hr - 2 * l_gl'], [0, 'l_hr - 2 * l_gl']), 'x_l2', 'y_l2', hh)])
    for (a, b), m in zip(quatre('p_am / 2', 'p_am / 2'), ('gaine_rouge', 'gaine_blanche', 'caoutchouc', 'gaine_verte')):
        sa, sb = ('-' if a.startswith('-') else ''), ('-' if b.startswith('-') else '')
        seuls(f'cable_ame_{COULEURS[m]}', m, 'conducteur isolé ; couleurs déduites (HDN, p. 2 : fils rouges, noirs, verts et jaunes)', f'conducteur du câble du moteur ({COULEURS[m]})',
              [vers_y({'tube': {'chemin': [[f'{sa}r_cd1 * k_ed', f'{sb}r_cd1 * k_ed', '-e_jc'], [f'{sa}r_cd1 * k_ed', f'{sb}r_cd1 * k_ed', 'h_am / 2 / 2'], [a, b, 'h_am - h_am / 2 / 2'], [a, b, 'h_am + l_am / 2']],
                                'r': 'r_cd1', 'pli': 'pli_f / 2', 'segments_section': 10, 'pas': 5}}, 'x_l1', 'y_l1', ha)])
    # ----- étiquette : le texte se lit le long de y, à l'endroit quand l'actionneur est posé sur la table (sens déduit) -----
    plan = {'rotation': ([{'axe': 'z', 'angle': 180}] if T[n]['sg_t'] > 0 else []) + [{'axe': 'y', 'angle': 90}, {'axe': 'x', 'angle': -90}], 'translation': ['h', 0, '(z_cv - e_f) / 2']}
    pose = lambda f: {'transformer': {'forme': f, **plan}}
    g, dr = 'm_eq - L_eq / 2', 'L_eq / 2 - m_eq'
    y = lambda i: f'm_eq - l_eq / 2 + {i} * (h_t2 + p_tx)'
    ligne = lambda t, haut, yy, x=g, **k: {'texte': {'t': t, 'h': haut, 'z': ['e_et', 'e_et + e_tx'], 'place': [x, yy], **k}}
    val = lambda i, nom, t: [ligne(nom, 'h_t2', y(i))] + ([ligne(t, 'h_t2', y(i), f'{g} + k_v * h_t2', gras=True)] if t else [])
    trait = lambda x0, x1, yy: {'boite': {'x': [x0, x1], 'y': [yy, f'{yy} + ep_fl'], 'z': ['e_et', 'e_et + e_tx']}}
    gris = photo('p. 2, photographie : étiquette grise à texte noir sur le flanc, entre la bride et le capot')
    piece('plaque', 'fha', 'plastique', gris, 'étiquette signalétique imprimée (place : photographies ; format déduit)', [-1.0], 'servo_plaque',
          [pose(bloc([rect('-L_eq / 2', 'L_eq / 2', '-l_eq / 2', 'l_eq / 2', 'ch')], 0, 'e_et'))], carter=True)
    piece('plaque_texte', 'fha', 'encre_mate', {'deduite': 'p. 2 de HN : texte noir, illisible sur la photographie ; désignation du catalogue (HF, p. 9), couple et vitesse maximaux (HF, p. 7) ; rubriques de '
                                                      'l’IEC 60034-1 (article 10) ; numéro de série laissé vide ; disposition déduite'},
          'étiquette : AC SERVO ACTUATOR, TYPE FHA-%dC-50-US200, couple et vitesse maximaux' % n, [-1.0], 'servo_plaque',
          [pose({'fusion': [ligne('AC SERVO ACTUATOR', 'h_t1', 'l_eq / 2 - m_eq - h_t1', gras=True, largeur='L_eq - 2 * m_eq'), trait(g, dr, 'l_eq / 2 - m_eq - h_t1 - p_tx / 2 - ep_fl / 2'),
                            *val(ent(4), 'TYPE', 'FHA-%dC-50-US200' % n), *val(ent(3), 'TORQUE', '%s Nm MAX.' % T[n]['T_max']), *val(ent(2), 'SPEED', '%d r/min MAX.' % T[n]['n_max']),
                            *val(ent(1), 'NO.', None), trait(f'{g} + k_v * h_t2', dr, y(ent(1))),
                            ligne('HARMONIC DRIVE SYSTEMS INC.', 'h_t2', y(ent(0)), largeur='L_eq - 2 * m_eq')]})],
          carter=True)
    for p in P:
        p.setdefault('carter', False)
    return P


FICHES = {
    'fha_vis': {'t': 'Vis du boîtier', 'cat': 'struct', 's': 'Acier noirci (tailles déduites)',
                'r': 'Quatre vis tiennent le capot du codeur, quatre autres le couvercle de la boîte des câbles.'},
    'fha_joint': {'t': 'Joint de la boîte des câbles', 'cat': 'struct', 's': 'Élastomère noir',
                  'r': 'Écrasé entre la boîte et le boîtier, il garde la poussière et les projections hors du câblage.'},
    'fha_fils': {'t': 'Raccordement dans la boîte des câbles', 'cat': 'act', 's': 'Trois phases et la terre (parcours déduit)',
                 'r': 'Les trois fils du bobinage sortent par une fenêtre du boîtier ; un manchon serti raccorde chacun au conducteur du câble. Le fil vert relie le boîtier à la terre. Les fils du codeur '
                      'prennent le même chemin jusqu\'au second câble.'},
    'fha_prises': {'t': 'Câbles et leurs prises', 'cat': 'act', 's': 'AMP (moteur), Hirose HR25 (codeur)',
                   'r': 'Le câble du moteur porte les trois phases et la terre ; celui du codeur, l\'alimentation et les signaux. Le catalogue donne 300 et 260 mm et le nom des connecteurs ; leur forme est déduite.'},
}


def fiche(n):
    t = T[n]
    C = cotes(t, n)
    P = pieces(n)
    noms = lambda pre: [p['nom'] for p in P if p['nom'].startswith(pre)]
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
                    {'nom': 'fha_sortie', 'parent': 'fha', 'role': 'bride de sortie, jupe de la flexspline et tube central : tournent à la vitesse de sortie (1/{N} du moteur)'},
                    {'nom': 'fha_rotor', 'parent': 'fha', 'role': 'arbre creux, rotor, came du générateur d’onde et disque du codeur : tournent à la vitesse du moteur, en sens inverse de la sortie'}],
        'pieces': P,
        'circuits': circuits(n),
        'rapports': {},
        'integration': {'titre': f'actionneur FHA-{n}C', 'titre_de': f'l’actionneur FHA-{n}C', 'u': 8, 'ao': 8, 'lmin': 40,
                        'mobiles': {'tourne': ['fha_sortie'], 'rotor': ['fha_rotor']}, 'appui': 0},
        'fiches': FICHES,
        'sous_ensembles': [
            {'id': 'fha_sortie', 't': 'Sortie', 'cat': 'act',
             'pieces': ['sortie', 'tube_central', 'roulement_bague_ext', 'roulement_rouleaux', 'joint_sortie'],
             'r': 'La bride de sortie tourne sur un roulement à rouleaux croisés, qui porte seul la charge et le moment du bras. Le tube central, creux (φ{d_h}), laisse passer les câbles.'},
            {'id': 'fha_reducteur', 't': 'Réducteur harmonique {N}:1', 'cat': 'act',
             'pieces': ['couronne_dentee', 'vis_couronne', 'flexspline_dents', 'flexspline_jupe', 'vis_flexspline', 'roulement_souple_bague_ext', 'roulement_souple_bague_int',
                        'roulement_souple_billes', 'came_elliptique', 'ecrou_came'],
             'r': 'La came ovale, entraînée par le moteur, déforme la flexspline : ses {Z_f} dents engrènent aux deux bouts de l’ovale dans les {Z_c} dents de la couronne fixe. Un tour de came la fait '
                  'reculer de deux dents.'},
            {'id': 'fha_moteur', 't': 'Moteur plat', 'cat': 'act',
             'pieces': ['stator', 'isolants_stator', 'bobinage', 'fil_phase', 'fil_phase_v', 'fil_phase_w', 'arbre', 'culasse_rotor', 'aimant', *noms('roulement_avant'), *noms('roulement_arriere'), 'flasque_arriere'],
             'r': 'Moteur synchrone à aimants, court et large : son arbre creux porte directement la came du réducteur.'},
            {'id': 'fha_codeur', 't': 'Codeur incrémental', 'cat': 'act',
             'pieces': ['codeur_moyeu', 'codeur_disque', 'codeur_piste', 'codeur_del', 'codeur_tete', 'codeur_carte', 'codeur_epargne', 'codeur_cuivre', 'codeur_puce', 'codeur_pattes', 'codeur_condensateurs', 'codeur_repere', 'codeur_prise',
                        'codeur_entretoises', 'codeur_vis', *noms('codeur_fils')],
             'r': 'Le disque gradué tourne avec l’arbre du moteur ; la tête de lecture compte ses traits.'},
            {'id': 'fha_boitier', 't': 'Boîtier et câbles', 'cat': 'act',
             'pieces': ['carter', 'centrage', 'capot_codeur', 'vis_capot', 'boite_cables', 'joint_boite', 'vis_boite', 'presse_etoupe', 'cables', 'colliers', *noms('cable_'), 'fil_terre', 'cosse_terre', 'vis_terre', 'manchons_fils', 'plaque', 'plaque_texte'],
             'r': 'Boîtier en aluminium : la bride carrée se visse au bras, le centrage φ{D_n} l’aligne. Les câbles du moteur et du codeur sortent par la boîte du dessus.'}],
        'apercu': {'facteur_eclate': 1.5,
                   'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400],
                               'vues': [{'nom': 'coupe', 'cible': [0, 0, '-L_b / 2 + e_o'], 'azimut': -90, 'elevation': 2, 'distance': 0.3, 'focale': 85},
                                        {'nom': 'coupe_reducteur', 'cible': ['r_pf', 0, 'z_c0'], 'azimut': -90, 'elevation': 2, 'distance': 0.09, 'focale': 85}]}]},
        'controle': {'tolerance': 0.05,
                     'boite': {'z_min': '-L_b', 'z_max': 'z_o'},
                     'mesures': [{'piece': 'roulement_rouleaux', 'composantes': 'Z'},
                                 {'piece': 'sortie', 'z_max': 'z_o'}, {'piece': 'tube_central', 'z_max': 'z_o', 'rayon_min': 'd_h / 2'}],
                     'contacts_serres': [['cables', 'cable_gaine'], ['cable_ame*', 'cable_gaine*'], ['cable_ame*', 'cable_cuivre_contacts'], ['cable_gaine_isolant', 'cable_cuivre_contacts'], ['cables', 'fil_*'], ['cables', 'codeur_fils*'],
                                         ['isolants_stator', 'bobinage'], ['isolants_stator', 'stator'], ['fil_phase*', 'fil_terre'], ['manchons_fils', 'fil_phase*'], ['fil_terre', 'cosse_terre'], ['cosse_terre', 'vis_terre'], ['vis_terre', 'carter'], ['cable_gaine_hr25', 'cable_gaine_isolant'], ['cable_gaine_hr25', 'cable_gaine'],
                                         ['vis_boite', 'boite_cables'], ['codeur_fils*', 'codeur_prise'], ['codeur_vis', 'codeur_entretoises'],
                                         ['codeur_vis', 'codeur_pattes'], ['vis_couronne', 'carter'], ['vis_flexspline', 'sortie'], ['vis_capot', 'carter']],
                     'masse': {'attendu': 'masse', 'tol': 0.3,
                               'masses_volumiques': {'alu': 'rho_alu', 'alu_brut': 'rho_alu', 'acier': 'rho_acier', 'acier_rectifie': 'rho_acier', 'acier_brunit': 'rho_acier',
                                                     'acier_sombre': 'rho_acier', 'toles': 'rho_toles', 'cuivre_emaille': 'rho_cu', 'gaine_rouge': 'rho_cab', 'gaine_blanche': 'rho_cab', 'gaine_verte': 'rho_cab',
                                                     'gaine_bleue': 'rho_cab', 'cuivre': 'rho_cab', 'laiton': 'rho_acier', 'fr4': 'rho_pcb', 'epargne': 'rho_pcb', 'epargne_cuivre': 'rho_pcb', 'etain': 'rho_pcb',
                                                     'ceramique': 'rho_pcb', 'serigraphie': 'rho_pcb', 'aimant_n': 'rho_aim',
                                                     'aimant_s': 'rho_aim', 'verre': 'rho_verre', 'pcb': 'rho_pcb', 'puce': 'rho_pcb', 'encre_mate': 'rho_cab', 'polyamide': 'rho_pl', 'plastique': 'rho_pl',
                                                     'caoutchouc': 'rho_cab'}}},
        'budget': {'corde': 0.03, 'triangles': 160000, 'piece': 30000},
    }


if __name__ == '__main__':
    for n in (8, 11):
        F = fiche(n)
        p = os.path.join(SPECS, F['identite']['nom'] + '.json')
        with open(p, 'w', encoding='utf-8', newline='\n') as h:
            json.dump(F, h, ensure_ascii=False, indent=1)
            h.write('\n')
        print(p, len(F['cotes']), 'cotes')

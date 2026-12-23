"""Génère les fiches des jeux de composants Harmonic Drive CSF (outils/modeles/specs/reducteur_harmonique_csf*.json).

    py -3.12 outils/modeles/specs/generateurs/hd_csf_composants.py

Un jeu de composants CSF-xx-yy-2A-GR = couronne rigide (circular spline), flexspline en gobelet et générateur d'onde à
accouplement d'Oldham, sans carter ni roulement de sortie : l'utilisateur les monte dans son bras. Cotes extérieures : catalogue
Harmonic Drive LLC « CSG/CSF Component Sets » (fig. 040-1, 040-3, tableau 041-1) ; couples, vitesses, inertie : tableaux 038-2 et
039-1 ; graisse : tableaux 016-4 à 016-6, fig. 048-2, tableau 049-1. L'intérieur (denture, parois, roulement souple, came, Oldham)
n'est pas publié : il suit le modèle CSF-20 de l'atelier (blender/reducteur_harmonique.py, mêmes noms de pièces et de groupes que
MECA_KIND.hd et INSP_SUBS.hd) mis à l'échelle de la taille (k = taille / 20), chaque cote « deduite » avec sa raison.
Repère de l'atelier (meca.js : MECA.hd) : axe z, face A de la couronne (face de montage recommandée) en z = 0, flexspline et
sortie vers +z, générateur d'onde (entrée, arbre moteur) vers −z ; grand axe de l'ellipse sur x.
"""
import json
import os

ICI = os.path.dirname(os.path.abspath(__file__))
SPECS = os.path.dirname(ICI)
CONSULTE = '2026-12-09'
HD, BR = 'HDC', 'BR'

SOURCES = [
    {'id': HD, 'titre': 'CSG/CSF Component Sets : Operating Principle (p. 3), Lubrication (p. 16, tableaux 016-4 à 016-6), '
                        'Rating Table (tableaux 038-2, 039-1), Outline Dimensions (fig. 040-1, 040-3 ; tableau 041-1, p. 41), '
                        'Lubrication (fig. 048-1, 048-2, tableau 048-1, p. 48 ; tableau 049-1, p. 49)',
     'editeur': 'Harmonic Drive LLC', 'nature': 'fabricant', 'pages': 'catalogue CSG-CSF Component',
     'url': 'https://www.harmonicdrive.net/_hd/content/documents/CSG-CSF_Component.pdf', 'consulte': CONSULTE},
    {'id': BR, 'titre': 'Brevet US 7 694 607 B2 (S. Ishikawa, N. Takizawa, 2010), denture « S » : éq. 5 et 6, flexion normale κ = 1 '
                        '(prolonge le brevet US 4 823 638 A, S. Ishikawa, 1989 : têtes homothétiques de rapport ½)',
     'editeur': 'Harmonic Drive Systems', 'nature': 'brevet', 'url': 'https://patents.google.com/patent/US7694607B2', 'consulte': CONSULTE},
]

# Tableau 041-1 (série CSF), tableaux 038-2 / 039-1 (rapport retenu), 048-1, 049-1. None : « — » dans le tableau.
T = {
    20: dict(A=70, B=33.5, C1=21.5, C2=12, D=3, E=3, F=7.5, G=0.1, H1=20.1, I=55, J=32, K=16, nM=12, M=3.5, Nc=3, NF=3, O=4, P=3.5,
             Q=62, nS=8, S=5.5, T1=24, T2=27, U1=21, V=9, W=3, X=10.4, Y=0.4, a=53, b=20.5, c=1.5, d1=0.4, d2=0.4, d3=0.5, e=None, f=None,
             masse=0.28, N=30, Tr=15, Trp=27, Tav=20, Tmp=50, Nmax=6500, Nmoy=3500, I_in=0.0000193, q_gr=16, graisse='SK-1A',
             t_gr='016-5 (rapport 30)', t_r='039-1', cle='hd20c',
             cible='LR Mate 200iD J1, J2 ; SR-3iA J1, J2 (docs/NOMENCLATURES.md, tableaux des enveloppes)'),
    14: dict(A=50, B=28.5, C1=17.5, C2=11, D=2.4, E=2, F=6, G=0.4, H1=17.6, I=38, J=23, K=11, nM=6, M=3.5, Nc=3, NF=3, O=6, P=None,
             Q=44, nS=6, S=4.5, T1=17, T2=18.5, U1=14, V=6, W=None, X=None, Y=0.3, a=38, b=17.1, c=1, d1=0.4, d2=0.4, d3=0.5, e=2.5,
             f=(3, 4), masse=0.09, N=50, Tr=5.4, Trp=18, Tav=6.9, Tmp=35, Nmax=8500, Nmoy=3500, I_in=0.0000033, q_gr=5.5, graisse='SK-2',
             t_gr='016-6 (rapports 50 et plus)', t_r='038-2', cle='hd14', cible='LR Mate 200iD J3 (docs/NOMENCLATURES.md)'),
    11: dict(A=40, B=25.8, C1=14.5, C2=11.3, D=2, E=2, F=5, G=None, H1=16, I=31, J=17.8, K=6, nM=8, M=2.9, Nc=2.5, NF=None, O=3, P=2.9,
             Q=35, nS=6, S=3.4, T1=12, T2=15.2, U1=11, V=5, W=None, X=None, Y=0.2, a=30, b=14, c=0.5, d1=0.4, d2=0.3, d3=0.3, e=3,
             f=(3, 4), masse=0.05, N=50, Tr=3.5, Trp=8.3, Tav=5.5, Tmp=17, Nmax=8500, Nmoy=3500, I_in=0.0000012, q_gr=2.9, graisse='SK-2',
             t_gr='016-6 (rapports 50 et plus)', t_r='038-2', cle='hd11', cible='LR Mate 200iD J4 (docs/NOMENCLATURES.md)'),
    8: dict(A=30, B=22.1, C1=12.5, C2=9.6, D=2.7, E=None, F=4.5, G=None, H1=12, I=None, J=12.3, K=6, nM=8, M=2.2, Nc=2, NF=None, O=3,
            P=2.2, Q=25.5, nS=None, S=None, T1=None, T2=None, U1=7, V=3, W=None, X=None, Y=None, a=21.5, b=11.34, c=0.5, d1=0.3, d2=0.3,
            d3=0.3, e=2, f=(2, 3), masse=0.026, N=50, Tr=1.8, Trp=3.3, Tav=2.3, Tmp=6.6, Nmax=8500, Nmoy=3500, I_in=0.0000003, q_gr=1.2,
            graisse='SK-2', t_gr='016-6 (rapports 50 et plus)', t_r='038-2', cle='hd8', cible='LR Mate 200iD J5, J6 (docs/NOMENCLATURES.md)'),
}
PILOTE = 'modèle CSF-20 de l\'atelier (blender/reducteur_harmonique.py)'


def s(v, u, ou, src=HD):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, pourquoi):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': pourquoi}


def ech(v, u, pourquoi):
    """Cote intérieure non publiée : valeur du modèle CSF-20 de l'atelier × k (similitude)."""
    return d(f'{v} * k_e', u, f'{pourquoi} ; non publié : {str(v).replace(".", ",")} mm au {PILOTE}, × k')


def milieu(pas, vise):
    """Angle (°) du milieu entre deux trous d'un cercle de pas « pas », le plus proche de « vise » (vue de face, fig. 040-1)."""
    return pas * (round(vise / pas - 0.5) + 0.5)


def cotes(t, taille):
    c41 = f'tableau 041-1, colonne {taille} (CSF)'
    tr = f'tableau {t["t_r"]}, taille {taille}, rapport {t["N"]}'
    C = {
        'taille': s(taille, '-', f'désignation CSF-{taille}-{t["N"]}-2A-GR : taille {taille}'),
        'N': d(t['N'], '-', 'rapport retenu : 30 pour la taille 20 (celui du modèle de l\'atelier), 50 pour les petites tailles (le plus '
                            'courant aux poignets ; FANUC ne publie pas les rapports du LR Mate)'),
        'A': s(t['A'], 'mm', f'{c41} : φA h6, diamètre extérieur de la couronne'),
        'B': s(t['B'], 'mm', f'{c41} : B, longueur hors tout'),
        'C1': s(t['C1'], 'mm', f'{c41} : C1, de la face A au bout du moyeu de la flexspline'),
        'C2': s(t['C2'], 'mm', f'{c41} : C2, de la face A au bout du moyeu du générateur d\'onde'),
        'D': s(t['D'], 'mm', f'{c41} : D, saillie du moyeu de la flexspline au-delà de son fond'),
        'F': s(t['F'], 'mm', f'{c41} : F, de la face A à la face de la couronne côté générateur'),
        'H1': s(t['H1'], 'mm', f'{c41} : H1, longueur du générateur d\'onde'),
        'J': s(t['J'], 'mm', f'{c41} : φJ, moyeu de la flexspline'),
        'K': s(t['K'], 'mm', f'{c41} : φK H6, alésage du moyeu de la flexspline'),
        'n_M': s(t['nM'], '-', f'{c41} : L, nombre de trous φM de la couronne'),
        'M': s(t['M'], 'mm', f'{c41} : φM, trous de fixation de la couronne'),
        'Q': s(t['Q'], 'mm', f'{c41} : Q, cercle des trous φM'),
        'M_Nc': s(t['Nc'], 'mm', f'{c41} : Nc = M{str(t["Nc"]).replace(".", ",")}, 2 trous taraudés de la couronne (extraction)'),
        'O': s(t['O'], 'mm', f'{c41} : O, longueur taraudée des trous Nc depuis la face A'),
        'U1': s(t['U1'], 'mm', f'{c41} : φU1, moyeu du générateur d\'onde'),
        'V': s(t['V'], 'mm', f'{c41} : φV H7, alésage standard du générateur d\'onde'),
        'D_a': s(t['a'], 'mm', f'{c41} : φa, dégagement minimal du logement autour de la flexspline'),
        'L_b': s(t['b'], 'mm', f'{c41} : b, profondeur minimale du logement côté flexspline'),
        'L_c': s(t['c'], 'mm', f'tableau 048-1, p. 48, taille {taille} : c, dégagement minimal côté générateur d\'onde'),
        'd1': s(t['d1'], 'mm', f'{c41} : d1, chanfreins de la couronne'),
        'd2': s(t['d2'], 'mm', f'{c41} : d2, chanfreins de l\'alésage du générateur d\'onde'),
        'd3': s(t['d3'], 'mm', f'{c41} : d3, chanfreins de l\'alésage de la flexspline'),
        'masse': s(t['masse'], 'kg', f'{c41} : Mass'),
        'T_r': s(t['Tr'], 'N·m', f'{tr} : Rated Torque at 2000 rpm'),
        'T_rp': s(t['Trp'], 'N·m', f'{tr} : Limit for Repeated Peak Torque'),
        'T_av': s(t['Tav'], 'N·m', f'{tr} : Limit for Average Torque'),
        'T_mp': s(t['Tmp'], 'N·m', f'{tr} : Limit for Momentary Peak Torque'),
        'N_max': s(t['Nmax'], 'tr/min', f'{tr} : Maximum Input Speed, graisse'),
        'N_moy': s(t['Nmoy'], 'tr/min', f'{tr} : Limit for Average Input Speed, graisse'),
        'I_in': s(t['I_in'], 'kg·m²', f'{tr} : Moment of Inertia I (côté entrée)'),
        'q_gr': s(t['q_gr'], 'g', f'tableau 049-1, p. 49, taille {taille} : quantité de graisse, montage horizontal'),
        # denture
        'dZ': s(2, '-', 'p. 3, « Operating Principle » : la flexspline a deux dents de moins que la couronne'),
        'Zf': d('2 * N', '-', 'rapport N = Zf / (Zc − Zf) avec Zc − Zf = 2 : Zf = 2 N'),
        'Zc': d('Zf + dZ', '-', 'deux dents de plus que la flexspline (p. 3)'),
        'k_e': d('taille / 20', '-', f'facteur de similitude des pièces intérieures non publiées : taille / 20 ({PILOTE})'),
        'd_p': d('2.4 * taille', 'mm', 'diamètre primitif de la flexspline non publié : 48 mm pour la taille 20 (module 0,8 × 60 dents, '
                                       f'{PILOTE}) ; la taille Harmonic Drive suit le diamètre primitif, d\'où 2,4 × taille'),
        'm': d('d_p / Zf', 'mm', 'module : diamètre primitif / nombre de dents de la flexspline'),
        'kappa': s(1, '-', 'éq. 5 et 6 : coefficient de flexion κ = 1 (flexion normale de la denture S)', BR),
        'd_f': d('kappa * m * dZ / 2', 'mm', 'flexion radiale au grand axe : κ m (Zc − Zf) / 2, fibre neutre ovalisée de κ m n'),
        'fond': d(0.12, '-', f'jeu au fond des creux, en modules ({PILOTE} ; non publié)'),
        'relief': d(0.08, '-', f'dépouille de tête, en modules : air entre sommets au petit axe ({PILOTE})'),
        'jeu_d': d('0.3125 * m', 'mm', f'amincissement des dents au primitif : 0,25 mm pour le module 0,8 ({PILOTE}), proportionnel au module'),
        'ir_gr': d(0.75, '-', 'irrégularité du film de graisse, d\'un creux à l\'autre et le long des dents (part de son épaisseur moyenne)'),
        'niv_gr': d(0.3, '-', 'hauteur de graisse au fond des creux, en modules : « remplir la denture » (fig. 048-2), épaisseur non publiée'),
        'rp_f': d('m * Zf / 2', 'mm', 'rayon primitif de la flexspline'),
        'rp_c': d('m * Zc / 2', 'mm', 'rayon primitif de la couronne'),
        'r_fs_tete': d('rp_f + m * (1 - relief)', 'mm', 'sommet des dents de la flexspline (denture_s.rayons)'),
        'r_fs_pied': d('rp_f - m * (1 + fond)', 'mm', 'fond des creux de la flexspline (denture_s.rayons)'),
        'r_cs_tete': d('rp_c - m * (1 - relief)', 'mm', 'sommet des dents de la couronne (denture_s.rayons)'),
        'r_cs_pied': d('rp_c + m * (1 + fond)', 'mm', 'fond des creux de la couronne (denture_s.rayons)'),
        # couronne
        'ch_s': ech(0.3, 'mm', 'chanfreins des dentures'),
        'ch': ech(0.5, 'mm', 'petits chanfreins des pièces du générateur d\'onde'),
        'ch_t': ech(0.5, 'mm', 'fraisure à 45° à l\'entrée des perçages : les trous φM et φS du catalogue sont ébavurés (fig. 040-1), '
                               'cote non donnée'),
        'a_nc': d(milieu(360 / t['nM'], 75), 'deg', 'trous Nc entre deux trous φM, au milieu le plus proche de 75° (vue de face de la fig. 040-1)'),
        # flexspline
        'e_rim': ech(0.66, 'mm', 'paroi sous le pied des dents de la flexspline'),
        'r_fsi': d('r_fs_pied - e_rim', 'mm', 'intérieur de la couronne de dents de la flexspline'),
        'e_j': ech(0.5, 'mm', 'paroi de la jupe de la flexspline (brevets : ≈ 0,01 D)'),
        'r_jo': d('r_fs_pied - 0.104 * k_e', 'mm', f'extérieur de la jupe, juste sous le pied des dents (23,0 au {PILOTE})'),
        'r_ji': d('r_jo - e_j', 'mm', 'intérieur de la jupe'),
        'r_ep': d('r_fs_pied + 0.2 * k_e', 'mm', f'épaulement au bout de la denture (23,3 au {PILOTE})'),
        'z_ep': d('E + 0.6 * k_e', 'mm', 'fin de l\'épaulement de la denture'),
        'R_co': ech(2.5, 'mm', 'congé extérieur entre la jupe et le fond'),
        'R_ci': ech(2, 'mm', 'congé intérieur entre la jupe et le fond'),
        'z_fd': d('C1 - D', 'mm', 'face extérieure du fond de la flexspline (C1 − D)'),
        'e_fd': ech(0.6, 'mm', 'épaisseur du fond de la flexspline (brevets : ≈ 0,008 à 0,015 D)'),
        'z_fdi': d('z_fd - e_fd', 'mm', 'face intérieure du fond'),
        'z_hi': d('z_fd - 5 * k_e', 'mm', f'le moyeu de la flexspline entre dans le gobelet jusqu\'à 13,5 ({PILOTE}), à l\'échelle'),
        'z_hb': d('z_fd - 2.5 * k_e', 'mm', 'pied du raccord entre le moyeu et le fond'),
        'z_hc': d('z_fd - 1.7 * k_e', 'mm', 'raccord conique du moyeu au fond (le fond s\'épaissit vers le moyeu)'),
        'r_hc': d('r_hi + 1.2 * k_e', 'mm', 'raccord conique du moyeu au fond'),
        'r_fo0': d('r_jo - R_co', 'mm', 'centre du congé extérieur'),
        'z_fo0': d('z_fd - R_co', 'mm', 'centre du congé extérieur'),
        'r_fi0': d('r_ji - R_ci', 'mm', 'centre du congé intérieur'),
        'z_fi0': d('z_fdi - R_ci', 'mm', 'centre du congé intérieur'),
        'z_cone': d('z_fd - 0.5 * k_e', 'mm', 'la flexion de la jupe s\'annule au fond (meca.js : MECA.hd.cone)'),
        'r_c0': d('J / 2 + 0.5 * k_e', 'mm', 'le moyeu, rigide, ne reçoit rien de la flexion'),
        'r_c1': d('J / 2 + 3.5 * k_e', 'mm', 'au-delà, le fond suit la jupe'),
        'rn_dents': d('(r_fsi + r_fs_pied) / 2', 'mm', 'fibre neutre de la couronne de dents (anneau inextensible)'),
        'rn_jupe': d('(r_jo + r_ji) / 2', 'mm', 'fibre neutre de la jupe'),
        # générateur d'onde
        'z_fs0': d('G - F', 'mm', 'bout ouvert de la flexspline : G en retrait de la face de la couronne'),
        'L_rs': ech(7.6, 'mm', 'largeur du roulement souple et de la came, sous la denture'),
        'z_b0': d('z_fs0 + 0.6 * k_e', 'mm', 'face du roulement souple côté entrée, en retrait du bout de la flexspline'),
        'z_b1': d('z_b0 + L_rs', 'mm', 'face du roulement souple côté sortie'),
        'ZB': d('(z_b0 + z_b1) / 2', 'mm', 'plan des billes du roulement souple'),
        'RB': d('r_fsi - 2.6 * k_e', 'mm', f'cercle des billes (19,84 au {PILOTE})'),
        'Dw': ech(4, 'mm', 'billes du roulement souple'),
        'nb': d(24, '-', f'nombre de billes du roulement souple ({PILOTE} ; non publié)'),
        'j_gb': ech(0.08, 'mm', 'jeu des billes dans leurs gorges'),
        'r_g': d('Dw / 2 + j_gb', 'mm', 'rayon des gorges'),
        'a_g': d('degrees(acos(1.5 * k_e / r_g))', 'deg', 'bord des gorges, là où elles coupent les bagues (épaulement de 1,5 k)'),
        'r_be_i': d('RB + 1.5 * k_e', 'mm', 'intérieur de la bague extérieure mince du roulement souple'),
        'rn_be': d('(r_be_i + r_fsi) / 2', 'mm', 'fibre neutre de la bague extérieure, frettée dans la flexspline'),
        'r_bi_o': d('RB - 1.5 * k_e', 'mm', 'extérieur de la bague intérieure du roulement souple'),
        'r_bi_i': d('RB - 2.6 * k_e', 'mm', 'intérieur de la bague intérieure = profil de la came'),
        'r_cg0': d('RB - 1.24 * k_e', 'mm', 'peigne : rayon intérieur'),
        'r_cg1': d('RB + 1.26 * k_e', 'mm', 'peigne : rayon extérieur'),
        'rn_cage': d('(r_cg0 + r_cg1) / 2', 'mm', 'le peigne suit les billes : fibre neutre au cercle des billes'),
        'e_cg': ech(0.7, 'mm', 'épaisseur de l\'anneau du peigne'),
        'z_cg0': d('ZB + 3 * k_e', 'mm', 'anneau du peigne, côté sortie des billes (fig. 040-3 : séparateur (1))'),
        'w_dg': ech(0.5, 'mm', 'demi-largeur des doigts du peigne'),
        'x_dg0': d('RB - 1.14 * k_e', 'mm', 'doigts du peigne : rayon intérieur'),
        'x_dg1': d('RB + 1.16 * k_e', 'mm', 'doigts du peigne : rayon extérieur'),
        'z_dg0': d('ZB - 2 * k_e', 'mm', 'bout des doigts, au niveau du bas des billes'),
        'r_ga': ech(1.46, 'mm', 'demi-largeur du bourrelet de graisse : il remplit l\'intervalle entre les deux bagues (± 1,5)'),
        'z_ga': d('ZB - k_e', 'mm', 'surface de la graisse au cercle des billes : les billes en sortent d\'un quart de leur diamètre '
                                    '(« pack with grease », fig. 048-2 ; épaisseur non publiée)'),
        'h_ga': ech(0.7, 'mm', 'creux du ménisque : la graisse remonte le long des deux bagues'),
        'ir_ga': d(0.4, '-', 'bosses et manques de la surface de la graisse, en part du creux : elle est étalée à la main (« pack with grease while '
                              'slowly rotating bearing », fig. 048-2)'),
        'r_pl_i': d('U1 / 2 + 0.5 * k_e', 'mm', 'alésage de la came : jeu radial de l\'accouplement d\'Oldham autour du moyeu'),
        'r_rc': d('r_bi_i - 3.74 * k_e', 'mm', 'la came ovale ne s\'ovalise qu\'au-delà de ce rayon (pièce rigide)'),
        'x_fe0': d('r_pl_i + 0.6 * k_e', 'mm', 'rainures de la came pour les tenons du croisillon'),
        'x_fe1': d('r_pl_i + 4.6 * k_e', 'mm', 'rainures de la came'),
        'y_fe': ech(2.1, 'mm', 'demi-largeur des rainures de la came'),
        'z_fe0': d('z_b1 - 2.1 * k_e', 'mm', 'fond des rainures de la came'),
        'z_o0': d('z_b1 + 0.2 * k_e', 'mm', 'croisillon d\'Oldham : face côté came'),
        'z_o1': d('z_o0 + 3.9 * k_e', 'mm', 'croisillon d\'Oldham : face côté moyeu'),
        'r_o': d('r_bi_i - 0.3 * k_e', 'mm', 'croisillon et collerette du moyeu : presque jusqu\'au bord de la came (fig. 040-3, pièces (4) et (7))'),
        'x_to0': d('r_pl_i + 0.8 * k_e', 'mm', 'tenons du croisillon (dans les rainures de la came)'),
        'x_to1': d('r_pl_i + 4.4 * k_e', 'mm', 'tenons du croisillon'),
        'y_to': ech(1.9, 'mm', 'demi-largeur des tenons du croisillon'),
        'z_to0': d('z_b1 - 1.9 * k_e', 'mm', 'bout des tenons du croisillon'),
        'x_rm': ech(2.2, 'mm', 'demi-largeur des rainures du croisillon (tenons du moyeu)'),
        'y_rm0': d('U1 / 2 - 0.1 * k_e', 'mm', 'rainures du croisillon'),
        'y_rm1': d('U1 / 2 + 3.3 * k_e', 'mm', 'rainures du croisillon'),
        'x_tm': ech(2, 'mm', 'demi-largeur des tenons du moyeu'),
        'y_tm0': d('U1 / 2 - 0.3 * k_e', 'mm', 'tenons du moyeu'),
        'y_tm1': d('U1 / 2 + 2.9 * k_e', 'mm', 'tenons du moyeu'),
        'z_tm0': d('z_b1 + 0.6 * k_e', 'mm', 'bout des tenons du moyeu, dans le croisillon'),
        'z_fl0': d('z_o1 + 0.2 * k_e', 'mm', 'collerette du moyeu, derrière le croisillon'),
        'z_top': d('H1 - C2', 'mm', 'bout du moyeu côté flexspline : H1 depuis son bout côté entrée (C2)'),
        't_fl': d('z_top - z_fl0', 'mm', 'épaisseur de la collerette du moyeu'),
        'j_aj': d(0.015, 'mm', 'jeu de dessin des bagues frettées (bague extérieure dans la flexspline, came dans la bague intérieure) : deux surfaces au même rayon se '
                               'mélangent dans une vue en coupe'),
        'h_gv': d('0.3 * F', 'mm', 'marquage de la couronne : hauteur des caractères'),
        'e_gv': d(0.02, 'mm', 'marquage de la couronne : épaisseur de dessin'),
        'r_gc': d('U1 / 2 - 0.4 * k_e', 'mm', 'gorge du circlip sur le moyeu'),
        'z_gc0': d('z_b0 - 1.35 * k_e', 'mm', 'gorge du circlip'),
        'z_gc1': d('z_b0 - 0.6 * k_e', 'mm', 'gorge du circlip'),
        'r_rd0': d('U1 / 2 + 0.1 * k_e', 'mm', 'rondelle de frottement (5)'),
        'r_rd1': d('U1 / 2 + 3.3 * k_e', 'mm', 'rondelle de frottement (5)'),
        'z_rd0': d('z_b0 - 0.6 * k_e', 'mm', 'rondelle de frottement contre la came'),
        'z_rd1': d('z_b0 - 0.05 * k_e', 'mm', 'rondelle de frottement'),
        'r_cl0': d('U1 / 2 - 0.35 * k_e', 'mm', 'circlip (6) : rayon intérieur, dans la gorge'),
        'r_cl1': d('U1 / 2 + 1.9 * k_e', 'mm', 'circlip : rayon extérieur'),
        'z_cl0': d('z_b0 - 1.3 * k_e', 'mm', 'circlip : face côté entrée'),
        'z_cl1': d('z_b0 - 0.65 * k_e', 'mm', 'circlip : face contre la rondelle'),
        'a_cl': d(18, 'deg', 'demi-ouverture du circlip (anneau ouvert de DIN 471)'),
        'a_or': d(22, 'deg', 'oreilles du circlip, de part et d\'autre de l\'ouverture'),
        'r_or': d('U1 / 2 + 2.25 * k_e', 'mm', 'oreilles du circlip'),
        'R_or': ech(1.25, 'mm', 'oreilles du circlip'),
        'R_ot': ech(0.55, 'mm', 'trous des oreilles (pince à circlips)'),
        # contrôles
        'rho_acier': d(7.85, 'g/cm³', 'masse volumique de l\'acier (couronne, flexspline, générateur d\'onde)'),
        'rho_pa': d(1.14, 'g/cm³', 'masse volumique du polyamide 66 du peigne'),
        'rho_gr': d(0.9, 'g/cm³', 'masse volumique d\'une graisse au savon de lithium'),
        'J_calc': d('rho_acier * 1e-12 * (pi / 2 * (L_rs * (r_bi_i ** 4 - r_pl_i ** 4) + L_rs * (r_bi_o ** 4 - r_bi_i ** 4) '
                    '+ H1 * ((U1 / 2) ** 4 - (V / 2) ** 4) + t_fl * (r_o ** 4 - (U1 / 2) ** 4) + (z_o1 - z_o0) * (r_o ** 4 - r_pl_i ** 4)) '
                    '+ nb * pi / 6 * Dw ** 3 * RB ** 2 * (0.5 * (1 - Dw / (2 * RB))) ** 2)', 'kg·m²',
                    'inertie recalculée du générateur d\'onde : came, bague intérieure, moyeu, collerette, croisillon (anneaux d\'acier) '
                    'et billes, qui tournent avec le peigne à 0,5 (1 − Dw / 2RB) fois la vitesse de la came'),
    }
    if t['E']:
        C['E'] = s(t['E'], 'mm', f'{c41} : E, saillie du centrage φI au-delà de la face A')
        C['I'] = s(t['I'], 'mm', f'{c41} : φI h6, centrage de la couronne ({"rapport 30" if t["N"] == 30 else "rapports > 30"})')
        C['Y'] = s(t['Y'], 'mm', f'{c41} : Y, chanfrein du centrage φI')
    else:
        C['E'] = d(0, 'mm', 'pas de centrage φI pour la taille 8 (tableau 041-1 : E et φI sans valeur) : la couronne finit à la face A')
    C['G'] = (s(t['G'], 'mm', f'{c41} : G (CSF), retrait du bout de la flexspline') if t['G'] is not None else
              d(0.1, 'mm', 'G non publié pour cette taille (« — ») : 0,1 comme le CSF-20'))
    C['P_Nc'] = (s(t['P'], 'mm', f'{c41} : φP, lamage des trous Nc côté générateur d\'onde') if t['P'] else
                 d('M_Nc', 'mm', 'pas de lamage φP (« — ») : O = F, le taraudage traverse'))
    if t['nS']:
        C.update({'n_S': s(t['nS'], '-', f'{c41} : R, nombre de trous φS du moyeu de la flexspline'),
                  'S': s(t['S'], 'mm', f'{c41} : φS, trous du moyeu de la flexspline'),
                  'T1': s(t['T1'], 'mm', f'{c41} : T1, cercle des trous φS'),
                  'ch_S': d('min(ch_t, 0.8 * ((T1 - S - K) / 2 - d3))', 'mm',
                            'fraisure des trous φS : au plus 0,8 fois le bord qui reste entre le trou et le chanfrein d3 de l\'alésage'),
                  'r_hi': d('max(J / 2 - k_e, T1 / 2 + S / 2 + 0.6 * k_e)', 'mm',
                            'moyeu de la flexspline dans le gobelet : autour des trous φS, au plus J/2 − k (15 au modèle CSF-20)')})
    else:
        C.update({'r_hi': d('J / 2 - k_e', 'mm', 'moyeu de la flexspline dans le gobelet (pas de trous φS pour la taille 8)'),
                  'w_rf': s(3, 'mm', 'fig. 040-1, vue « Size 8 » : rainure 3 P7 en travers du moyeu de la flexspline'),
                  'p_rf': s(1.5, 'mm', 'fig. 040-1, vue de côté de la taille 8 : profondeur de la rainure 1,5 (+0,1 / 0)')})
    if t['NF']:
        C.update({'M_NF': s(t['NF'], 'mm', f'{c41} : NF = M{t["NF"]}, 2 trous taraudés du moyeu de la flexspline'),
                  'T2': s(t['T2'], 'mm', f'{c41} : T2, cercle des trous NF et des pions'),
                  'a_nf': d(milieu(360 / t['nS'], 112.5), 'deg', 'trous NF entre deux trous φS (vue de face de la fig. 040-1 : 112,5° pour 8 trous)')})
    if t['W']:
        C.update({'W': s(t['W'], 'mm', f'{c41} : W Js9, largeur de la rainure de clavette du générateur d\'onde'),
                  'X': s(t['X'], 'mm', f'{c41} : X, du bord opposé de l\'alésage au fond de la rainure de clavette')})
    if t['e']:
        C.update({'e_vp': s(t['e'], 'mm', f'{c41} : e, des vis de pression au bout du moyeu du générateur d\'onde'),
                  'M_vp': s(t['f'][0], 'mm', f'{c41} : f = M{t["f"][0]} × {t["f"][1]}, 2 vis de pression (pas de clavette : « No key on WG hub for '
                                             'sizes 8, 11, 14 and 17 », fig. 040-1)')})
    return C


def anneau(r0, r1, z0, z1, c0='ch', c1='ch'):
    o = lambda c: [{'chanfrein': c}] if c else []
    return {'revolution': {'profil': [[r0, z0] + o(c0), [r1, z0] + o(c1), [r1, z1] + o(c1), [r0, z1] + o(c0)]}}


def boite(x0, x1, y0, y1, z0, z1):
    return {'boite': {'x': [x0, x1], 'y': [y0, y1], 'z': [z0, z1]}}


def paire_x(x0, x1, y, z0, z1):
    """Deux boîtes symétriques sur ±x, de demi-largeur y."""
    return [boite(x0, x1, f'-{y}', y, z0, z1), boite(f'-{x1}', f'-{x0}', f'-{y}', y, z0, z1)]


def paire_y(x, y0, y1, z0, z1):
    return [boite(f'-{x}', x, y0, y1, z0, z1), boite(f'-{x}', x, f'-{y1}', f'-{y0}', z0, z1)]


def pieces(t, taille, marque=''):
    gr = t['graisse']
    src_gr = {'source': HD, 'ou': f'fig. 048-2, p. 48 : « Fill toothbed with grease » ; Harmonic Grease {gr}, graisse standard '
                                  f'(tableau {t["t_gr"]}), « {"Yellow" if gr == "SK-1A" else "Green"} » (tableau 016-4)'}
    m_gr = {'SK-1A': 'graisse', 'SK-2': 'graisse_sk2'}[gr]          # teinte du tableau 016-4 : SK-1A jaune, SK-2 verte
    acier = {'deduite': 'acier allié trempé (matière des trois pièces non publiée dans le catalogue)'}
    roul = {'deduite': 'acier à roulement rectifié (roulement souple du générateur d\'onde, fig. 040-3 (2))'}
    P = []
    # 1) Couronne rigide (circular spline), fixe
    # un seul prisme denté de φA sur toute la largeur, puis des outils de révolution : centrage φI (côté flexspline), chanfreins d1, Y
    # (pas d'union : les faces d'extrémité de deux corps superposés seraient coplanaires)
    if t['E']:
        avant = [['I / 2', 0], ['A / 2 - d1', 0], ['A / 2 + 1', '-d1 - 1'], ['A / 2 + 2', '-d1 - 1'], ['A / 2 + 2', 'E + 1'],
                 ['I / 2 - Y - 1', 'E + 1'], ['I / 2', 'E - Y']]
    else:
        avant = [['A / 2 - d1', 1], ['A / 2 - d1', 0], ['A / 2 + 1', '-d1 - 1'], ['A / 2 + 2', '-d1 - 1'], ['A / 2 + 2', 1]]
    arriere = [['A / 2 - d1', '-F'], ['A / 2 + 1', '-F + d1 + 1'], ['A / 2 + 2', '-F + d1 + 1'], ['A / 2 + 2', '-F - 1'], ['A / 2 - d1', '-F - 1']]
    ch_cs = {'c': 'ch_s', 'rin': 'r_cs_tete', 'rout': 'r_cs_pied', 'vers_axe': False}
    cs_trous = [{'motif': {'forme': {'trou': {'d': 'M', 'z': ['-F', 0], 'chanfrein_bas': 'ch_t', 'chanfrein_haut': 'ch_t'}},
                           'nombre': 'n_M', 'rayon': 'Q / 2', 'tourner': False}},
                {'motif': {'forme': {'taraudage': {'M': 'M_Nc', 'z': ['-F', 0]}}, 'nombre': 2, 'rayon': 'Q / 2', 'depart': 'a_nc', 'pas': 180,
                           'tourner': False}}]
    if t['P']:
        cs_trous.append({'motif': {'forme': {'trou': {'d': 'P_Nc', 'z': ['-F', '-O'], 'fond': 'conique_haut'}}, 'nombre': 2, 'rayon': 'Q / 2',
                                   'depart': 'a_nc', 'pas': 180, 'tourner': False}})
    P.append({'nom': 'couronne_dentee', 'groupe': 'hd_couronne', 'matiere': 'acier', 'matiere_source': acier,
              'role': 'couronne rigide : {Zc} dents intérieures, φ{A} × {F + E}, vissée au bras par {n_M} vis dans les trous φ{M} (fixe)',
              'animation': 'fixe', 'eclate': [0], 'fiche': 'hd_couronne', 'carter': True,
              'construction': [{'prisme': {'contours': [{'cercle': {'r': 'A / 2'}},
                                                        {'denture_s': {'N': 'Zc', 'm': 'm', 'cote': 'int', 'jeu': 'jeu_d', 'fond': 'fond',
                                                                       'relief': 'relief', 'k': 3}}],
                                           'couches': [{'z': '-F', 'chanfrein_radial': ch_cs}, {'z': '-F + ch_s'}, {'z': 'E - ch_s'},
                                                       {'z': 'E', 'chanfrein_radial': ch_cs}]}},
                               {'percer': [{'revolution': {'profil': avant}}, {'revolution': {'profil': arriere}}] + cs_trous}]})
    if marque:
        P.append({'nom': 'couronne_marquage', 'groupe': 'hd_couronne', 'matiere': 'encre', 'matiere_source': {'deduite': 'marquage au laser (gris sombre) ; place et taille non publiées'},
                  'role': 'désignation gravée au laser sur la tranche de la couronne', 'animation': 'fixe', 'eclate': [0], 'fiche': 'hd_couronne', 'detail': True,
                  'construction': [{'fusion': [{'transformer': {'forme': {'texte': {'t': marque, 'h': 'h_gv', 'z': ['-e_gv', 'e_gv'], 'centre': [0, '-F / 2'], 'cylindre': 'A / 2'}},
                                                                'rotation': [{'axe': 'z', 'angle': a}]}} for a in (0, 180)]}]})
    P.append({'nom': 'graisse_couronne', 'groupe': 'hd_couronne', 'matiere': m_gr, 'matiere_source': src_gr,
              'role': f'graisse {gr} au fond des creux de la couronne (« remplir la denture », fig. 048-2)', 'animation': 'fixe',
              'eclate': [0], 'fiche': 'hd_graisse',
              'construction': [{'graisse_denture': {'N': 'Zc', 'm': 'm', 'cote': 'int', 'niveau': 'niv_gr', 'z': ['-F + ch_s', 'E - ch_s'],
                                                    'jeu': 'jeu_d', 'fond': 'fond', 'k': 3, 'irregulier': 'ir_gr', 'graine': 1}}]})
    # 2) Flexspline (sortie)
    ch_fs = {'c': 'ch_s', 'rin': 'r_fs_pied', 'rout': 'r_fs_tete', 'vers_axe': True}
    P.append({'nom': 'flexspline_dents', 'groupe': 'hd_flexspline', 'matiere': 'acier', 'matiere_source': acier,
              'role': 'flexspline : {Zf} dents de module {m}, en prise aux deux bouts du grand axe de l’ellipse', 'animation': 'flex',
              'eclate': [3.4], 'fiche': 'hd_flexspline',
              'construction': [{'prisme': {'contours': [{'denture_s': {'N': 'Zf', 'm': 'm', 'cote': 'ext', 'jeu': 'jeu_d', 'fond': 'fond',
                                                                       'relief': 'relief', 'k': 3}}, {'cercle': {'r': 'r_fsi'}}],
                                           'couches': [{'z': 'z_fs0', 'chanfrein_radial': ch_fs}, {'z': 'z_fs0 + ch_s'}, {'z': 'E - ch_s'},
                                                       {'z': 'E', 'chanfrein_radial': ch_fs}]}},
                               {'deformer': {'d': 'd_f', 'rn': 'rn_dents'}}]})
    P.append({'nom': 'flexspline_graisse', 'groupe': 'hd_flexspline', 'matiere': m_gr, 'matiere_source': src_gr,
              'role': f'graisse {gr} au fond des creux de la flexspline (« remplir la denture », fig. 048-2)', 'animation': 'flex',
              'eclate': [3.4], 'fiche': 'hd_graisse',
              'construction': [{'graisse_denture': {'N': 'Zf', 'm': 'm', 'cote': 'ext', 'niveau': 'niv_gr', 'z': ['z_fs0 + ch_s', 'E - ch_s'],
                                                    'jeu': 'jeu_d', 'fond': 'fond', 'k': 3, 'irregulier': 'ir_gr', 'graine': 2}},
                               {'deformer': {'d': 'd_f', 'rn': 'rn_dents'}}]})
    jupe = [['r_fsi', 'E'], ['r_ep', 'E'], ['r_jo', 'z_ep'],
            {'arc': {'centre': ['r_fo0', 'z_fo0'], 'rayon': 'R_co', 'de': 0, 'a': 90}},
            ['J / 2 + ch_s', 'z_fd'], ['J / 2', 'z_fd + ch_s'], ['J / 2', 'C1', {'chanfrein': 'd3'}], ['K / 2', 'C1', {'chanfrein': 'd3'}],
            ['K / 2', 'z_hi', {'chanfrein': 'd3'}], ['r_hi', 'z_hi', {'chanfrein': 'ch_s'}], ['r_hi', 'z_hb'], ['r_hc', 'z_hc'],
            {'arc': {'centre': ['r_fi0', 'z_fi0'], 'rayon': 'R_ci', 'de': 90, 'a': 0}}, ['r_ji', 'z_ep']]
    fs_trous = []
    if t['nS']:
        fs_trous.append({'motif': {'forme': {'trou': {'d': 'S', 'z': ['z_hi', 'C1'], 'chanfrein_bas': 'ch_S', 'chanfrein_haut': 'ch_S'}},
                                   'nombre': 'n_S', 'rayon': 'T1 / 2', 'tourner': False}})
    else:
        fs_trous.append(boite('-J / 2 - 1', 'J / 2 + 1', '-w_rf / 2', 'w_rf / 2', 'C1 - p_rf', 'C1 + 1'))
    if t['NF']:
        fs_trous.append({'motif': {'forme': {'taraudage': {'M': 'M_NF', 'z': ['C1 - 2 * M_NF', 'C1'], 'fond': 'conique_bas'}}, 'nombre': 2,
                                   'rayon': 'T2 / 2', 'depart': 'a_nf', 'pas': 180, 'tourner': False}})
    P.append({'nom': 'flexspline_jupe', 'groupe': 'hd_flexspline', 'matiere': 'acier', 'matiere_source': acier,
              'role': 'flexspline : jupe mince et fond, qui se déforment (conicité) ; moyeu de sortie φ{J}'
                      + (', {n_S} trous φ{S}' if t['nS'] else ', rainure de {w_rf}'), 'animation': 'cone', 'eclate': [3.4],
              'fiche': 'hd_flexspline',
              'construction': [{'revolution': {'profil': jupe}}, {'percer': fs_trous},
                               {'deformer': {'d': 'd_f', 'poids_z': ['E', 'z_cone'], 'rmin': 'r_c0', 'rmax': 'r_c1', 'rn': 'rn_jupe'}}]})
    # 3) Générateur d'onde (entrée), fig. 040-3
    P.append({'nom': 'roulement_souple_bague_ext', 'groupe': 'hd_generateur_onde', 'matiere': 'acier_rectifie', 'matiere_source': roul,
              'role': 'roulement souple : bague extérieure mince, frettée dans la flexspline (prend l’ellipse, tourne avec la flexspline)',
              'animation': 'ring', 'eclate': [-2.2], 'fiche': 'hd_roulement_souple',
              'construction': [{'revolution': {'profil': [['r_be_i', 'z_b0', {'chanfrein': 'ch_s'}], ['r_fsi - j_aj', 'z_b0', {'chanfrein': 'ch_s'}],
                                                          ['r_fsi - j_aj', 'z_b1', {'chanfrein': 'ch_s'}], ['r_be_i', 'z_b1', {'chanfrein': 'ch_s'}],
                                                          {'arc': {'centre': ['RB', 'ZB'], 'rayon': 'r_g', 'de': 'a_g', 'a': '-a_g'}}]}},
                               {'deformer': {'d': 'd_f', 'rn': 'rn_be'}}]})
    P.append({'nom': 'roulement_souple_bague_int', 'groupe': 'hd_generateur_onde', 'matiere': 'acier_rectifie', 'matiere_source': roul,
              'role': 'roulement souple : bague intérieure mince, frettée sur la came (tourne avec l’entrée)', 'animation': 'fixe',
              'eclate': [-2.2], 'fiche': 'hd_roulement_souple',
              'construction': [{'revolution': {'profil': [['r_bi_i', 'z_b0', {'chanfrein': 'ch_s'}], ['r_bi_o', 'z_b0', {'chanfrein': 'ch_s'}],
                                                          {'arc': {'centre': ['RB', 'ZB'], 'rayon': 'r_g', 'de': '180 + a_g', 'a': '180 - a_g'}},
                                                          ['r_bi_o', 'z_b1', {'chanfrein': 'ch_s'}], ['r_bi_i', 'z_b1', {'chanfrein': 'ch_s'}]]}},
                               {'deformer': {'d': 'd_f'}}]})
    P.append({'nom': 'roulement_souple_billes', 'groupe': 'hd_generateur_onde', 'matiere': 'acier_rectifie', 'matiere_source': roul,
              'role': 'roulement souple : {nb} billes φ{Dw} (avec le peigne, elles tournent à un peu moins de la moitié de la vitesse de la came)',
              'animation': 'balls', 'eclate': [-2.2], 'fiche': 'hd_roulement_souple',
              'construction': [{'motif': {'forme': {'sphere': {'r': 'Dw / 2', 'segments': 12}}, 'nombre': 'nb', 'rayon': 'RB', 'z': 'ZB',
                                          'onde': {'d': 'd_f', 'rn': 'RB'}}}]})
    P.append({'nom': 'roulement_souple_cage', 'groupe': 'hd_generateur_onde', 'matiere': 'polyamide',
              'matiere_source': {'deduite': 'séparateur de billes en peigne (fig. 040-3 (1)) : polyamide, matière non publiée'},
              'role': 'séparateur de billes en peigne (côté sortie des billes)', 'animation': 'cage', 'eclate': [-1.9], 'fiche': 'hd_cage',
              'construction': [anneau('r_cg0', 'r_cg1', 'z_cg0', 'z_cg0 + e_cg', 0, 0),
                               {'unir': [{'motif': {'forme': boite('x_dg0', 'x_dg1', '-w_dg', 'w_dg', 'z_dg0', 'z_cg0 + e_cg / 2'), 'nombre': 'nb',
                                                    'depart': '180 / nb'}}]},
                               {'deformer': {'d': 'd_f', 'rn': 'rn_cage'}}]})
    P.append({'nom': 'roulement_souple_cage_graisse', 'groupe': 'hd_generateur_onde', 'matiere': m_gr,
              'matiere_source': {'source': HD, 'ou': f'fig. 048-2, p. 48 : « Pack with grease while slowly rotating bearing » ({gr})'},
              'role': f'graisse {gr} bourrée entre les billes du roulement souple (fig. 048-2)', 'animation': 'cage', 'eclate': [-2.2],
              'fiche': 'hd_graisse',
              'construction': [{'graisse_anneau': {'R': 'RB', 'l': 'r_ga', 'z': ['ZB', 'z_ga'], 'creux': 'h_ga', 'irregulier': 'ir_ga', 'graine': 2 + 1, 'segments': 72}},
                               {'deformer': {'d': 'd_f', 'rn': 'rn_cage'}}]})
    P.append({'nom': 'came_elliptique', 'groupe': 'hd_generateur_onde', 'matiere': 'acier', 'matiere_source': acier,
              'role': 'came elliptique (plug, fig. 040-3 (3)) : ovalise le roulement souple ; deux rainures pour le croisillon d’Oldham',
              'animation': 'fixe', 'eclate': [-2.6], 'fiche': 'hd_came',
              'construction': [anneau('r_pl_i', 'r_bi_i - j_aj', 'z_b0', 'z_b1', 'ch_s', 'ch_s'),
                               {'percer': paire_x('x_fe0', 'x_fe1', 'y_fe', 'z_fe0', 'z_b1 + 1')},
                               {'deformer': {'d': 'd_f', 'rmin': 'r_rc', 'rmax': 'r_bi_i'}}]})
    P.append({'nom': 'oldham', 'groupe': 'hd_generateur_onde', 'matiere': 'acier',
              'matiere_source': {'deduite': 'croisillon (insert, fig. 040-3 (4)) en acier : matière non publiée ; l\'inertie publiée du '
                                            'générateur d\'onde demande des pièces d\'acier'},
              'role': 'accouplement d’Oldham : croisillon (insert) entre le moyeu et la came, rattrape le défaut d’alignement',
              'animation': 'fixe', 'eclate': [-1.5], 'fiche': 'hd_oldham',
              'construction': [anneau('r_pl_i', 'r_o', 'z_o0', 'z_o1', 'ch_s', 'ch_s'),
                               {'unir': paire_x('x_to0', 'x_to1', 'y_to', 'z_to0', 'z_o0 + ch')},
                               {'percer': paire_y('x_rm', 'y_rm0', 'y_rm1', 'z_o0 - 1', 'z_o1 + 1')}]})
    moyeu = [['V / 2', '-C2', {'chanfrein': 'd2'}], ['U1 / 2', '-C2', {'chanfrein': 'ch'}], ['U1 / 2', 'z_gc0'], ['r_gc', 'z_gc0'],
             ['r_gc', 'z_gc1'], ['U1 / 2', 'z_gc1'], ['U1 / 2', 'z_fl0'], ['r_o', 'z_fl0', {'chanfrein': 'ch_s'}],
             ['r_o', 'z_top', {'chanfrein': 'ch'}], ['V / 2', 'z_top', {'chanfrein': 'd2'}]]
    if t['W']:
        outils_m = [boite(0, 'X - V / 2', '-W / 2', 'W / 2', '-C2 - 1', 'z_top + 1')]
        alesage = ', alésage φ{V} H7 et rainure de clavette {W}'
    else:
        outils_m = [{'transformer': {'forme': {'taraudage': {'M': 'M_vp', 'z': ['V / 2 - 1', 'U1 / 2 + 1']}},
                                     'rotation': [{'axe': 'y', 'angle': 90}, {'axe': 'z', 'angle': a}], 'translation': [0, 0, '-C2 + e_vp']}}
                    for a in (0, 90)]
        alesage = ', alésage φ{V} H7 serré par 2 vis de pression M{M_vp}'
    P.append({'nom': 'moyeu_entree', 'groupe': 'hd_generateur_onde', 'matiere': 'acier', 'matiere_source': acier,
              'role': 'moyeu du générateur d’onde (fig. 040-3 (7)) φ{U1}' + alesage + ' ; ses deux tenons entraînent le croisillon',
              'animation': 'fixe', 'eclate': [-4.4], 'fiche': 'hd_moyeu_entree',
              'construction': [{'revolution': {'profil': moyeu}},
                               {'unir': paire_y('x_tm', 'y_tm0', 'y_tm1', 'z_tm0', 'z_fl0 + ch')},
                               {'percer': outils_m}]})
    P.append({'nom': 'rondelle_frottement', 'groupe': 'hd_generateur_onde', 'matiere': 'acier', 'matiere_source': acier,
              'role': 'rondelle de frottement (rub washer, fig. 040-3 (5)) : tient la came en place sans la freiner', 'animation': 'fixe',
              'eclate': [-3], 'fiche': 'hd_rondelle',
              'construction': [anneau('r_rd0', 'r_rd1', 'z_rd0', 'z_rd1', 0, 0)]})
    clip = {'polygone': [['r_cl1 * cos(radians(a_cl))', 'r_cl1 * sin(radians(a_cl))'],
                         {'arc': {'centre': [0, 0], 'rayon': 'r_cl1', 'de': 'a_cl', 'a': '360 - a_cl', 'pas': 72}},
                         {'arc': {'centre': [0, 0], 'rayon': 'r_cl0', 'de': '360 - a_cl', 'a': 'a_cl', 'pas': 72}},
                         ['r_cl0 * cos(radians(a_cl))', 'r_cl0 * sin(radians(a_cl))']]}
    oreilles = [{'motif': {'forme': {'cylindre': {'r': r, 'z': z}}, 'nombre': 2, 'rayon': 'r_or', 'depart': '-a_or', 'pas': '2 * a_or',
                           'tourner': False}} for r, z in (('R_or', ['z_cl0', 'z_cl1']), ('R_ot', ['z_cl0 - 1', 'z_cl1 + 1']))]
    P.append({'nom': 'circlip', 'groupe': 'hd_generateur_onde', 'matiere': 'acier_brunit',
              'matiere_source': {'deduite': 'anneau élastique pour arbre (snap ring, fig. 040-3 (6)) en acier à ressort bruni'},
              'role': 'circlip (snap ring) : arrête la rondelle et la came sur le moyeu', 'animation': 'fixe', 'eclate': [-3.3],
              'fiche': 'hd_circlip',
              'construction': [{'prisme': {'contours': [clip], 'couches': [{'z': 'z_cl0'}, {'z': 'z_cl1'}]}},
                               {'unir': [oreilles[0]]}, {'percer': [oreilles[1]]}]})
    return P


def fiche(taille):
    t = T[taille]
    nom = f'reducteur_harmonique_csf{taille}_{t["N"]}'
    ref = f'CSF-{taille}-{t["N"]}-2A-GR'
    lp = pieces(t, taille, ref if t.get('marque', True) else '')
    noms = [p['nom'] for p in lp]
    k = taille / 20
    coh = [
        {'titre': 'Longueur hors tout B = C1 + C2 (tableau 041-1)', 'a': 'C1 + C2', 'b': 'B', 'tol': 0.001},
        {'titre': 'Rapport : Zf / (Zc − Zf) = N', 'a': 'Zf / (Zc - Zf)', 'b': 'N', 'tol': 0.000001},
        {'titre': 'Inertie recalculée du générateur d\'onde contre Moment of Inertia du catalogue', 'a': 'J_calc', 'b': 'I_in', 'tol': 0.3,
         'relative': True},
        {'titre': 'La flexspline ovalisée reste dans le dégagement minimal φa du logement', 'a': 'r_ep + d_f', 'b': 'D_a / 2', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'La jupe ovalisée passe sous les sommets des dents de la couronne', 'a': 'r_jo + d_f', 'b': 'r_cs_tete', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les trous φM de la couronne laissent de la matière au-dessus de la denture', 'a': 'Q / 2 - M / 2', 'b': 'r_cs_pied', 'tol': 0,
         'comparaison': 'superieur'},
        {'titre': 'Le fond de la flexspline tient dans la profondeur b du logement (tableau 041-1)', 'a': 'z_fd', 'b': 'L_b', 'tol': 0,
         'comparaison': 'inferieur'},
        {'titre': 'Les trous Nc sont taraudés sur O, dans la largeur F de la couronne', 'a': 'O', 'b': 'F', 'tol': 0.001, 'comparaison': 'inferieur'},
        {'titre': 'Le générateur d\'onde reste sous le moyeu de la flexspline', 'a': 'z_top', 'b': 'z_hi', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Le roulement souple est sous la denture de la flexspline', 'a': 'z_b1', 'b': 'E', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'La collerette du moyeu a de l\'épaisseur derrière le croisillon', 'a': 't_fl', 'b': 0, 'tol': 0, 'comparaison': 'superieur'},
        {'titre': 'Les billes ne se touchent pas', 'a': 'nb * Dw', 'b': '2 * pi * RB - nb * 2 * w_dg', 'tol': 0, 'comparaison': 'inferieur'},
        {'titre': 'Le circlip dépasse moins de c au-delà de la couronne (dégagement du logement, tableau 048-1)', 'a': '-F - z_cl0', 'b': 'L_c',
         'tol': 0, 'comparaison': 'inferieur'},
    ]
    if t['nS']:
        coh.append({'titre': 'Les trous φS restent dans le moyeu de la flexspline', 'a': 'T1 / 2 - S / 2', 'b': 'K / 2', 'tol': 0,
                    'comparaison': 'superieur'})
    gr = t['graisse']
    org = {'t': f'Réducteur harmonique {ref}', 'cat': 'act', 's': f'Harmonic Drive · jeu de composants CSF taille {taille}',
           'r': 'Jeu de composants : couronne rigide, flexspline en gobelet et générateur d’onde à accouplement d’Oldham, montés '
                'directement dans le bras (sans carter ni roulement de sortie).',
           'n': [['Rapport', '{N}'], ['Couple nominal (2000 tr/min)', '{T_r} N·m'], ['Pic répété', '{T_rp} N·m'],
                 ['Pic momentané', '{T_mp} N·m'], ['Couple moyen admissible', '{T_av} N·m'], ['Vitesse d’entrée maximale', '{N_max} tr/min'],
                 ['Vitesse d’entrée moyenne', '{N_moy} tr/min'],
                 ['Inertie (entrée)', '{I_in * 10000} kg·cm²'], ['Masse', '{masse} kg'], ['Graisse', f'Harmonic Grease {gr}, ' + '{q_gr} g']],
           'k': 'Rapport et taille déduits des enveloppes des axes (docs/NOMENCLATURES.md) : FANUC ne les publie pas.'}
    fiche = {
        'format': 'fiche-composant/1',
        'identite': {'cle': t['cle'], 'nom': nom, 'titre': f'Réducteur harmonique {ref} (jeu de composants)', 'fabricant': 'Harmonic Drive',
                     'reference': ref, 'type': 'réducteur à onde de déformation, jeu de composants à flexspline en gobelet',
                     'demande': f'Jeux de composants CSF d\'après le catalogue Harmonic Drive (plan des fiches, n° 3 à 6) : {t["cible"]}'},
        'sources': SOURCES,
        'cotes': cotes(t, taille),
        'coherence': coh,
        'groupes': [{'nom': 'hd', 'parent': None, 'role': f'réducteur harmonique {ref}'},
                    {'nom': 'hd_couronne', 'parent': 'hd', 'role': 'couronne rigide (circular spline) : fixe, vissée au bras'},
                    {'nom': 'hd_flexspline', 'parent': 'hd', 'role': 'flexspline : sortie, tourne de −1/N du générateur d’onde'},
                    {'nom': 'hd_generateur_onde', 'parent': 'hd', 'role': 'générateur d’onde : entrée (arbre moteur)'}],
        'pieces': lp,
        'rapports': {'hd': {'entree': 'hd_generateur_onde', 'sortie': 'hd_flexspline', 'fixe': 'hd_couronne', 'rapport': t['N'],
                            'sens': 'inverse'}},
        'integration': {'titre': 'réducteur harmonique', 'titre_de': 'le réducteur harmonique', 'u': round(12 * k, 2), 'ao': 12, 'lmin': 16,
                        'tourne': ['hd_generateur_onde', 'hd_flexspline'], 'enveloppe': {'r': 'A / 2', 'z': ['-C2', 'C1']}, 'appui': 0,
                        'meca': {'d': 'd_f', 'zc': 'Zc', 'zf': 'Zf', 'cone': ['E', 'z_cone', 'r_c0', 'r_c1'], 'rb': 'RB', 'Dw': 'Dw', 'nb': 'nb'}},
        'fiches': {'org_' + t['cle']: org},
        'sous_ensembles': [
            {'id': 'onde', 't': 'Générateur d’onde (entrée)', 'cat': 'act',
             'pieces': [n for n in noms if n.startswith(('moyeu_entree', 'came_elliptique', 'roulement_souple', 'oldham', 'rondelle', 'circlip'))],
             'r': 'Came elliptique entourée d’un roulement à billes souple, entraînée par le moyeu à travers un croisillon d’Oldham.'},
            {'id': 'flex', 't': 'Flexspline (sortie)', 'cat': 'act', 'pieces': [n for n in noms if n.startswith('flexspline')],
             'r': 'Gobelet d’acier mince, {Zf} dents : deux de moins que la couronne ; il recule d’une dent par demi-tour de la came.'},
            {'id': 'couronne', 't': 'Couronne (fixe)', 'cat': 'act', 'pieces': [n for n in noms if 'couronne' in n],
             'r': 'Bague rigide de {Zc} dents intérieures, vissée au bras par {n_M} vis.'},
        ],
        'apercu': {
            'facteur_eclate': 1.0,
            'gros_plans': [{'z': 'ZB', 'vues': [
                {'nom': 'onde', 'cible': [0, 0, 'ZB'], 'azimut': -90, 'elevation': 72, 'distance': round(0.21 * k, 3), 'focale': 85},
                {'nom': 'engrenement', 'cible': ['rp_f', 0, 'ZB'], 'azimut': -150, 'elevation': 62, 'distance': round(0.045 * k, 3), 'focale': 100},
                {'nom': 'petit_axe', 'cible': [0, 'rp_f', 'ZB'], 'azimut': -60, 'elevation': 62, 'distance': round(0.045 * k, 3), 'focale': 100}]}],
            'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400], 'vues': [
                {'nom': 'coupe_detail', 'cible': [0, 0, '(C1 - C2) / 2'], 'azimut': -90, 'elevation': 3, 'distance': round(0.2 * k, 3), 'focale': 85}]}],
        },
        'controle': {
            'tolerance': 0.05,
            'boite': {'rayon_max': 'A / 2', 'z_min': '-C2', 'z_max': 'C1'},
            'mesures': [
                {'piece': 'couronne_dentee', 'rayon_max': 'A / 2', 'z_min': '-F', 'z_max': 'E'},
                {'piece': 'flexspline_jupe', 'z_max': 'C1'},
                {'piece': 'moyeu_entree', 'z_min': '-C2', 'z_max': 'z_top'},
                {'piece': 'roulement_souple_billes', 'composantes': 'nb'},
                {'piece': 'flexspline_dents', 'composantes': 1},
            ],
            'masse': {'attendu': 'masse', 'tol': 0.35, 'exclure': [n for n in noms if 'graisse' in n],
                      'note': 'les jeux de composants sont livrés huilés, sans graisse (p. 16) : la graisse est hors de la masse publiée. '
                              'Tolérance large : l\'intérieur n\'est pas publié, il suit le modèle CSF-20 à l\'échelle ; les tailles 11 et 14 '
                              'sont plus légères que la similitude (masse / A³ : 7,2 à 7,8 contre 8,2 × 10⁻⁷ kg/mm³ pour la taille 20), '
                              'l\'écart est donné dans le rapport, pas comblé par des évidements inventés',
                      'masses_volumiques': {'acier': 'rho_acier', 'acier_rectifie': 'rho_acier', 'acier_brunit': 'rho_acier',
                                            'polyamide': 'rho_pa', 'graisse': 'rho_gr', 'graisse_sk2': 'rho_gr'}},
            'contacts_serres': [['couronne_marquage', 'couronne_dentee'], ['roulement_souple_bague_ext', 'flexspline_dents'], ['roulement_souple_bague_int', 'came_elliptique'],
                                ['graisse_couronne', 'couronne_dentee'], ['flexspline_graisse', 'flexspline_dents'],
                                ['flexspline_graisse', 'couronne_dentee'], ['graisse_couronne', 'flexspline_dents'],
                                ['roulement_souple_cage_graisse', 'roulement_souple_billes'],
                                ['roulement_souple_cage_graisse', 'roulement_souple_cage']],
        },
        'budget': {'corde': 0.02, 'triangles': 200000, 'piece': 50000, 'site': {'corde': 0.008 if taille > 11 else 0.005, 'mini': 32, 'triangles': 260000, 'piece': 60000}},
    }
    return nom, fiche


def ecrire(nom, data):
    chemin = os.path.join(SPECS, nom + '.json')
    with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(chemin)


if __name__ == '__main__':
    for taille in (20, 14, 11, 8):
        ecrire(*fiche(taille))

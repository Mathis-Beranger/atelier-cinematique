"""Unité de frein de l'axe J3 du SR-3iA : frein à ressorts à manque de courant de catalogue, Kendrion Servo Line taille 04.

FANUC montre l'unité, sans cote ni marque, sous le moteur J3 dans le bras J2 (B-84024EN/08, fig. 3.1 (a), p. 20, « Brake unit for
J3-axis ») et la desserre par un bouton (p. s-3, fig. 3 (a)). On prend un frein de catalogue qui loge à cette place : Kendrion
Servo Line (brochure du fabricant, p. 8 et 9), taille 04 (φ44, la largeur du moteur □40 sur la figure), moyeu à clavette
(type 101 : alésage jusqu'à 8 H7, l'arbre φ8 du βiS □40). Les cotes extérieures et les caractéristiques viennent des tableaux de
Kendrion ; l'intérieur (électroaimant, bobine, ressorts, armature, disque garni) suit la coupe de la p. 9, dessin générique
commun à toutes les tailles : ses proportions, mesurées, sont « déduites ».

Repère : axe z, face de fixation de l'électroaimant (taraudages G1) en z = 0, le frein vers +z, moyeu jusqu'à L1.

Usage : py -3.12 outils/modeles/specs/generateurs/frein_j3_sr3ia.py
"""
import json
import os

from servo_fanuc_bis import ent

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(ICI), 'frein_j3_sr3ia.json')
CONSULTE = '2026-12-09'

K1, S1 = 'K1', 'S1'
SOURCES = [
    {'id': K1, 'titre': 'Servo Line, spring-applied brakes : p. 7 (moyeux types 100 et 101), p. 8 (« Technical details », '
                        'tableau des couples, puissances, temps et masses), p. 9 (« Dimensions », tableau et coupes des types '
                        '100 et 101)',
     'editeur': 'Kendrion', 'nature': 'fabricant',
     'url': 'https://www.kendrion.com/fileadmin/user_upload/Downloads/Brochures_and_Flyers/Industrial_Brakes/'
            '202406_kendrion_ib_broschu__re_servo_line_englisch_low.pdf', 'consulte': CONSULTE},
    {'id': S1, 'titre': 'FANUC Robot SR-3iA, SR-6iA Mechanical unit Operator’s manual : p. 20 (fig. 3.1 (a), « Brake unit for '
                        'J3-axis »), p. 22 (tab. 3.1 : charge maximale 3 kg), p. s-3 (fig. 3 (a), bouton de desserrage du frein J3)',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-84024EN/08', 'consulte': CONSULTE,
     'note': 'manuel remis par FANUC à ses clients : cité par son numéro'},
]
DIM = 'p. 9, tableau « Dimensions », ligne 04, colonne '
TEC = 'p. 8, tableau « Technical details », ligne 04, colonne '
COUPE = ('mesurée sur la coupe « Brake type 100 » de la p. 9 (dessin générique, non coté ; L2 y fait 205 px) : ')


def s(v, u, ou, src=K1):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, j):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': j}


def fiche():
    C = {
        'D1': s(44, 'mm', DIM + 'Ø D1 (diamètre extérieur)'),
        'D2': s(11.5, 'mm', DIM + 'Ø D2 (alésage de l’électroaimant)'),
        'D3min': s(6.5, 'mm', DIM + 'Ø D3, type 101 (clavette), Min.'),
        'D3max': s(8, 'mm', DIM + 'Ø D3, type 101 (clavette), Max. (8 H7)'),
        'D4': s(40, 'mm', DIM + 'Ø D4 (cercle des taraudages G1, coupe p. 9)'),
        'D5': s(39.5, 'mm', DIM + 'Ø D5'),
        'd6': s(2.8, 'mm', DIM + 'Ø D6 (2 × 2,8 : trous de la vue de face)'),
        'n6': s(2, '-', DIM + 'Ø D6 : « 2 x 2.8 »'),
        'M_g': s(3, 'mm', DIM + 'G1 : « 2 x M3 »'),
        'n_g': s(2, '-', DIM + 'G1 : 2 taraudages'),
        'alpha': s(68, 'deg', DIM + 'α'),
        'L1': s(36.6, 'mm', DIM + 'L1, type 1.0 (moyeu long)'),
        'L2': s(30, 'mm', DIM + 'L2'),
        'SN': s(0.08, 'mm', DIM + 'SN (entrefer nominal, ± 0,02)'),
        'M4min': s(1.3, 'N·m', TEC + 'M4min (couple statique minimal garanti)'),
        'M4N': s(1.7, 'N·m', TEC + 'M4N (couple nominal)'),
        'PN': s(8.5, '-', TEC + 'PN (puissance de la bobine, W)'),
        'masse': s(0.25, 'kg', TEC + 'm (masse maximale, moyeu compris)'),
        'm_ch': s(3, 'kg', 'p. 22, tab. 3.1 : charge maximale du SR-3iA', S1),
        'Ph': d(20, 'mm', 'pas de la vis BNS 2020 (THK 515-1E, p. A15-306 ; fiche vis_a_billes_cannelee_thk_bns2020) : la vis '
                'tient la charge de l’axe 3'),
        'm_tige': d(0.4, 'kg', 'tige de la vis BNS 2020 : 1,21 kg/m (THK, p. A15-307) × 0,33 m'),
        'i_vis': d(2.5, '-', 'rapport des poulies de l’axe 3 (ECO.vis de l’atelier, 40 / 16) : le frein est sur l’axe du moteur '
                   '(fig. 3.1 (a) : sous le moteur J3)'),
        'g0': d(9.81, '-', 'accélération de la pesanteur (m/s²)'),
        'T_tenue': d('(m_ch + m_tige) * g0 * Ph / 1000 / (2 * pi) / i_vis', 'N·m',
                     'couple que la charge maximale et la tige exercent sur l’axe du moteur par la vis (rendement 1 : cas le plus '
                     'défavorable pour un frein)'),
        'd_arbre': d(8, 'mm', 'arbre φ8 du servomoteur β0.2iS ou β0.3iS (FANUC B-65302EN/01, fig. 3(a)) : le moteur J3 est un βiS '
                     'bride 40 (plaque_moteur_j3_sr3ia : carré hachuré de 44 × 41 mm)'),
        # coupe générique (proportions mesurées, rapportées à L2 ou à D1)
        'z_s': d('0.663 * L2', 'mm', COUPE + 'électroaimant de 136 px sur 205'),
        'e_a': d('0.13 * L2', 'mm', COUPE + 'armature de 27 px'),
        'j_r': d(0.1, 'mm', 'jeu de fonctionnement de part et d’autre du disque garni, frein desserré (non publié)'),
        'e_r': d('0.12 * L2', 'mm', COUPE + 'disque garni de 25 px'),
        'e_gar': d(0.8, 'mm', 'épaisseur de chaque garniture (non publiée) : un cinquième du disque garni environ'),
        'R_r': d('r_col - M_col / 2 - 1', 'mm', COUPE + 'le disque garni s’arrête sous le diamètre extérieur ; ici sous les '
                 'colonnettes, à 1 mm de leur tige'),
        'r_hub': d('0.39 * D1 / 2', 'mm', COUPE + 'moyeu de 170 px pour un diamètre extérieur de 435 px'),
        'z_hub': d('z_s + SN + e_a / 2', 'mm', COUPE + 'le moyeu commence dans l’alésage de l’armature'),
        'w_p': d(3, 'mm', 'épaisseur des pôles intérieur et extérieur de l’électroaimant (non publiée)'),
        'r_b0': d('D2 / 2 + w_p', 'mm', 'bobine : contre le pôle intérieur'),
        'r_b1': d('0.64 * D1 / 2', 'mm', 'bobine : rayon extérieur, la couronne des ressorts au-delà (non publiée)'),
        'h_b': d('0.6 * z_s', 'mm', 'profondeur de la gorge de la bobine, ouverte côté armature (non publiée)'),
        'r_res': d('(r_b1 + D1 / 2 - w_p) / 2', 'mm', 'cercle des ressorts : entre la bobine et le pôle extérieur'),
        'd_res': d(3.2, 'mm', 'diamètre des ressorts de pression (non publié)'),
        'n_res': d(6, '-', 'nombre de ressorts (non publié) : six, répartis pour presser l’armature uniformément'),
        'h_res': d(8, 'mm', 'profondeur des logements des ressorts (non publiée)'),
        'd_spire': d(0.5, 'mm', 'fil des ressorts (non publié)'),
        'b_cl': d(2, 'mm', 'largeur de clavette DIN 6885-1 pour un arbre de 6 à 8 (p. 9, note 3 : clavette selon DIN 6885-1)'),
        't_cl': d(1, 'mm', 'profondeur de la rainure dans le moyeu, DIN 6885-1, arbre de 6 à 8 (t2 = 1,0)'),
        'h_g': d(5, 'mm', 'profondeur des taraudages G1 (non publiée)'),
        'r_col': d('D5 / 2', 'mm', 'colonnettes du flasque sur Ø D5, dans les trous Ø D6 (lecture de la vue de face de la p. 9)'),
        'ch_f': d(0.4, 'mm', 'chanfreins des arêtes extérieures (non cotés)'),
        'j_b': d(0.2, 'mm', 'jeu entre la bobine et sa gorge, et autour des ressorts dans leurs logements (non publié)'),
        'a_res': d(30, 'deg', 'ressorts décalés de 30° des taraudages G1 et des colonnettes (vue de face de la p. 9 : rien sur les '
                   'mêmes rayons)'),
        'M_col': d(2.5, 'mm', 'colonnettes M2,5 : les plus grosses vis qui passent dans les trous Ø D6 de 2,8'),
        'r_tc': d(2.2, 'mm', 'rayon de la tête des colonnettes (non publié)'),
        'h_tc': d(1.5, 'mm', 'hauteur de la tête des colonnettes (non publiée)'),
        'p_sp': d(1.1, 'mm', 'pas des spires des ressorts (non publié)'),
        'j_d': d(0.05, 'mm', 'jeu du disque garni sur le moyeu (il y coulisse)'),
        'k_gar': d(0.6, '-', 'garnitures de 0,6 R_r à R_r (couronne de friction, non publiée)'),
        'n_sp': d(13, '-', 'spires de la dernière couche de la bobine (fil de 0,4 environ, non publié)'),
        'k_s1': d(0.03, '-', 'spires dessinées : creux entre deux fils'), 'k_s2': d(0.3, '-', 'spires dessinées : bord du dessus arrondi'),
        'z_c0': d(0.5, 'mm', 'retrait de la bobine sous la face de l’électroaimant'), 'z_c1': d(0.62, 'mm', 'fond des creux entre les spires'),
        'r_fi': d(0.8, 'mm', 'fils de la bobine : rayon sur isolant (non publié)'), 'z_fi': d('z_s - h_b + 2 * r_fi', 'mm', 'fils : cote de leur sortie, au fond de la gorge de la bobine'),
        'a_fi': d(9, 'deg', 'écart des deux fils'), 'L_fi': d('L2 + 2', 'mm', 'fils : bout dessiné (plusieurs centaines de millimètres en réalité)'),
        'e_tx': d(0.04, 'mm', 'marquage : épaisseur de l’encre'),
        'j_aj': d(0.01, 'mm', 'jeu de dessin entre le disque et ses garnitures (collées en réalité) : deux faces au même plan se mélangent dans une vue en coupe'),
        'h_t1': d(2.6, 'mm', 'marquage : hauteur du nom'), 'h_t2': d(1.8, 'mm', 'marquage : hauteur des caractéristiques'),
        'rho_acier': d(7.85, 'g/cm³', 'masse volumique de l’acier'),
        'rho_cu': d(8.9, 'g/cm³', 'masse volumique du cuivre (bobine)'),
        'rho_fr': d(2.0, 'g/cm³', 'masse volumique d’une garniture organique (non publiée)'),
    }
    C['z_a0'] = d('z_s + SN', 'mm', 'face de l’armature : à l’entrefer SN de l’électroaimant (frein serré, garnitures pressées)')
    C['z_r0'] = d('z_a0 + e_a + j_r', 'mm', 'disque garni : après l’armature et le jeu')
    C['z_f0'] = d('z_r0 + e_r + j_r', 'mm', 'flasque : après le disque garni et le jeu')
    # face visible de la bobine : la dernière couche de fil, spire contre spire
    n_sp = 13
    r = lambda t: f'r_b1 - j_b - {t} * (r_b1 - r_b0 - 2 * j_b) / n_sp'
    spires = [[r(f'({ent(i)} + {t})'), f'z_s - {z}'] for i in range(n_sp) for t, z in (('k_s1', 'z_c1'), ('k_s2', 'z_c0'), ('(1 - k_s2)', 'z_c0'), ('(1 - k_s1)', 'z_c1'))]

    def fil(a, rayon, bout):
        """Fil de la bobine : sort du corps par son trou, puis longe le corps."""
        return {'transformer': {'forme': {'tube': {'chemin': [['r_b1 - 2 * r_fi', 0, 'z_fi'], ['D1 / 2 + 2 * r_fi', 0, 'z_fi'], ['D1 / 2 + 2 * r_fi', 0, bout]], 'r': rayon, 'pli': '2 * r_fi - ch_f',
                                                   'segments_section': 12, 'pas': 5}}, 'rotation': [{'axe': 'z', 'angle': '2 * a_res'}]}}

    pieces = [
        {'nom': 'frein_electroaimant', 'groupe': 'frein', 'matiere': 'acier_sombre',
         'matiere_source': {'deduite': 'corps magnétique en acier doux (matière non publiée)'},
         'role': 'électroaimant φ{D1} : bobine dans une gorge, {n_res} ressorts qui poussent l’armature ; fixé par {n_g} taraudages '
                 'M{M_g} sur φ{D4}',
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'frein_electroaimant', 'carter': True,
         'construction': [
             {'revolution': {'profil': [['D2 / 2', 0], ['D1 / 2', 0, {'chanfrein': 'ch_f'}], ['D1 / 2', 'z_s'], ['D2 / 2', 'z_s']]}},
             {'percer': [{'revolution': {'profil': [['r_b0', 'z_s - h_b'], ['r_b1', 'z_s - h_b'], ['r_b1', 'z_s + 1'],
                                                    ['r_b0', 'z_s + 1']]}},
                         {'motif': {'forme': {'trou': {'d': 'd_res + 2 * j_b', 'z': ['z_s - h_res', 'z_s'], 'fond': 'conique_bas'}},
                                    'nombre': 'n_res', 'rayon': 'r_res', 'depart': 'a_res', 'tourner': False}},
                         {'motif': {'forme': {'taraudage': {'M': 'M_g', 'z': [0, 'h_g']}}, 'nombre': 'n_g', 'rayon': 'D4 / 2',
                                    'depart': 90, 'tourner': False}},
                         {'motif': {'forme': {'taraudage': {'M': 'M_col', 'z': ['z_s - h_g', 'z_s']}}, 'nombre': 'n6',
                                    'rayon': 'r_col', 'depart': 0, 'tourner': False}},
                         *({'transformer': {'forme': {'cylindre': {'r': 'r_fi + j_b', 'z': ['r_b1 - 1', 'D1 / 2 + 1'], 'segments': 16}},
                                            'rotation': [{'axe': 'y', 'angle': 90}, {'axe': 'z', 'angle': a}], 'translation': [0, 0, 'z_fi']}} for a in ('2 * a_res', '2 * a_res + a_fi'))]}]},
        {'nom': 'frein_bobine', 'groupe': 'frein', 'matiere': 'cuivre_emaille',
         'matiere_source': {'deduite': 'bobine de fil de cuivre émaillé (classe thermique F, p. 8)'},
         'role': 'bobine de l’électroaimant ({PN} W sous 24 V) : sous tension, elle attire l’armature et libère le disque',
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'frein_electroaimant', 'carter': False,
         'construction': [{'revolution': {'profil': [['r_b0 + j_b', 'z_s - h_b + j_b'], ['r_b1 - j_b', 'z_s - h_b + j_b']] + spires}}]},
        {'nom': 'frein_ressort', 'groupe': 'frein', 'matiere': 'ressort',
         'matiere_source': {'deduite': 'ressorts de pression en acier à ressort (non publiés)'},
         'role': '{n_res} ressorts de pression : sans courant, ils serrent le disque garni entre l’armature et le flasque',
         'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'frein_ressort', 'carter': False,
         'construction': [{'motif': {'forme': {'helice': {'r': 'd_res / 2 - d_spire / 2', 'pas': 'p_sp',
                                                          'z': ['z_s - h_res + d_spire', 'z_a0 - d_spire / 2'],
                                                          'r_section': 'd_spire / 2', 'segments': 16, 'segments_section': 6}},
                                     'nombre': 'n_res', 'rayon': 'r_res', 'depart': 'a_res', 'tourner': False}}]},
        {'nom': 'frein_armature', 'groupe': 'frein', 'matiere': 'acier_rectifie',
         'matiere_source': {'deduite': 'armature en acier doux rectifié (non publiée)'},
         'role': 'armature : poussée par les ressorts contre le disque garni, attirée par l’électroaimant à travers l’entrefer '
                 'de {SN} mm',
         'animation': 'fixe', 'eclate': [0.4], 'fiche': 'frein_armature', 'carter': False,
         'construction': [
             {'revolution': {'profil': [['r_hub + 0.5', 'z_a0'], ['D1 / 2', 'z_a0'], ['D1 / 2', 'z_a0 + e_a'],
                                        ['r_hub + 0.5', 'z_a0 + e_a']]}},
             {'percer': [{'motif': {'forme': {'trou': {'d': 'd6', 'z': ['z_a0', 'z_a0 + e_a']}}, 'nombre': 'n6', 'rayon': 'r_col',
                                    'depart': 0, 'tourner': False}}]}]},
        {'nom': 'frein_disque', 'groupe': 'frein_rotor', 'matiere': 'acier',
         'matiere_source': {'deduite': 'porte-garnitures en acier (non publié)'},
         'role': 'disque du frein : glisse sur le moyeu et porte une garniture sur chaque face',
         'animation': 'fixe', 'eclate': [0.8], 'fiche': 'frein_disque', 'carter': False,
         'construction': [{'revolution': {'profil': [['r_hub + j_d', 'z_r0 + e_gar + j_aj'], ['R_r', 'z_r0 + e_gar + j_aj'],
                                                     ['R_r', 'z_r0 + e_r - e_gar - j_aj'], ['r_hub + j_d', 'z_r0 + e_r - e_gar - j_aj']]}}]},
        {'nom': 'frein_garniture', 'groupe': 'frein_rotor', 'matiere': 'friction',
         'matiere_source': {'deduite': 'garnitures organiques de friction (rodées en usine, p. 8, note 1)'},
         'role': 'deux garnitures de friction : le couple de {M4N} N·m vient de leur serrage par les ressorts',
         'animation': 'fixe', 'eclate': [0.8], 'fiche': 'frein_garniture', 'carter': False,
         'construction': [{'fusion': [
             {'revolution': {'profil': [['k_gar * R_r', 'z_r0'], ['R_r', 'z_r0'], ['R_r', 'z_r0 + e_gar'],
                                        ['k_gar * R_r', 'z_r0 + e_gar']]}},
             {'revolution': {'profil': [['k_gar * R_r', 'z_r0 + e_r - e_gar'], ['R_r', 'z_r0 + e_r - e_gar'], ['R_r', 'z_r0 + e_r'],
                                        ['k_gar * R_r', 'z_r0 + e_r']]}}]}]},
        {'nom': 'frein_moyeu', 'groupe': 'frein_rotor', 'matiere': 'acier',
         'matiere_source': {'deduite': 'moyeu en acier (non publié)'},
         'role': 'moyeu à clavette (type 101, long) : alésage φ{d_arbre} H7 sur l’arbre du moteur, entraîne le disque garni',
         'animation': 'fixe', 'eclate': [1.2], 'fiche': 'frein_moyeu', 'carter': False,
         'construction': [
             {'revolution': {'profil': [['d_arbre / 2', 'z_hub'], ['r_hub', 'z_hub'], ['r_hub', 'L1', {'chanfrein': 'ch_f'}],
                                        ['d_arbre / 2', 'L1', {'chanfrein': 'ch_f'}]]}},
             {'percer': [{'boite': {'x': ['-b_cl / 2', 'b_cl / 2'], 'y': [0, 'd_arbre / 2 + t_cl'],
                                    'z': ['z_hub - 1', 'L1 + 1']}}]}]},
        {'nom': 'frein_flasque', 'groupe': 'frein', 'matiere': 'acier',
         'matiere_source': {'deduite': 'flasque d’appui en acier (non publié)'},
         'role': 'flasque : la face contre laquelle les ressorts serrent le disque garni ; tenu par {n6} colonnettes',
         'animation': 'fixe', 'eclate': [1.0], 'fiche': 'frein_colonnette', 'carter': True,
         'construction': [
             {'revolution': {'profil': [['r_hub + 1', 'z_f0'], ['D1 / 2', 'z_f0'], ['D1 / 2', 'L2', {'chanfrein': 'ch_f'}],
                                        ['r_hub + 1', 'L2']]}},
             {'percer': [{'motif': {'forme': {'trou': {'d': 'd6', 'z': ['z_f0', 'L2']}}, 'nombre': 'n6', 'rayon': 'r_col',
                                    'depart': 0, 'tourner': False}}]}]},
        {'nom': 'frein_colonnette', 'groupe': 'frein', 'matiere': 'acier_phosphate',
         'matiere_source': {'deduite': 'vis-colonnettes en acier noirci (non publiées)'},
         'role': '{n6} vis-colonnettes : tiennent le flasque à distance de l’électroaimant (réglage de l’entrefer)',
         'animation': 'fixe', 'eclate': [1.0], 'fiche': 'frein_colonnette', 'carter': False,
         'construction': [{'motif': {'forme': {'vis': {'d': 'M_col', 'L': 'L2 - z_s + h_g - ch_f', 'dk': '2 * r_tc', 'k': 'h_tc', 'filet': True}},
                                     'variantes': [{'rotation': [{'axe': 'x', 'angle': 180}]}, {'rotation': [{'axe': 'z', 'angle': 'a_res / 2'}, {'axe': 'x', 'angle': 180}]}],
                                     'nombre': 'n6', 'rayon': 'r_col', 'depart': 0, 'z': 'L2', 'tourner': False}}]},
        {'nom': 'frein_fil', 'groupe': 'frein', 'matiere': 'gaine_rouge', 'matiere_source': {'deduite': 'fil souple isolé (couleurs non publiées)'},
         'role': 'les deux fils de la bobine (24 V continu)', 'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'servo_fils', 'carter': False, 'detail': True,
         'construction': [fil(0, 'r_fi', 'L_fi')], 'exemplaires': [{'rotation': [{'axe': 'z', 'angle': 'a_fi'}], 'matiere': 'caoutchouc'}]},
        {'nom': 'frein_ame', 'groupe': 'frein', 'matiere': 'cuivre', 'matiere_source': {'deduite': 'toron de cuivre dénudé'},
         'role': 'bouts dénudés des fils', 'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'servo_fils', 'carter': False, 'detail': True,
         'construction': [{'fusion': [{'transformer': {'forme': {'cylindre': {'r': 'r_fi / 2', 'z': ['L_fi - ch_f', 'L_fi + 2 * 2 * r_fi'], 'segments': 10}},
                                                       'translation': [f'(D1 / 2 + 2 * r_fi) * cos(radians({a}))', f'(D1 / 2 + 2 * r_fi) * sin(radians({a}))', 0]}}
                                      for a in ('2 * a_res', '2 * a_res + a_fi')]}]},
        {'nom': 'frein_texte', 'groupe': 'frein', 'matiere': 'serigraphie', 'matiere_source': {'deduite': 'marquage blanc du corps (texte réduit aux caractéristiques publiées, p. 8 et 9)'},
         'role': 'marquage : fabricant, taille, tension, puissance et couple', 'animation': 'fixe', 'eclate': [-1.0], 'fiche': 'frein_electroaimant', 'carter': False, 'detail': True,
         'construction': [{'transformer': {'forme': {'fusion': [{'texte': {'t': t, 'h': h, 'z': [0, 'e_tx'], 'centre': [0, y]}} for t, h, y in (
             ('KENDRION', 'h_t1', '(D1 / 2 + D2 / 2) / 2'), ('24 V DC  8,5 W', 'h_t2', '-(D1 / 2 + D2 / 2) / 2 + h_t1'), ('1,7 N·m', 'h_t2', '-(D1 / 2 + D2 / 2) / 2 - h_t1 / 2'))]},
             'rotation': [{'axe': 'y', 'angle': 180}]}}]},
    ]
    F = {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'frein_j3', 'nom': 'frein_j3_sr3ia',
                     'titre': 'Frein de l’axe J3 du SR-3iA : frein à ressorts Kendrion Servo Line taille 04 (moyeu à clavette)',
                     'fabricant': 'Kendrion', 'reference': 'Servo Line 04, type 101, moyeu 1.0',
                     'type': 'frein électromagnétique à ressorts, serré sans courant (frein de maintien avec arrêt d’urgence)',
                     'demande': 'Plan des fiches, n° 10 : unité de frein séparée de l’axe J3 (FANUC B-84024EN fig. 3.1 (a)), '
                                'intérieur : frein à ressorts ; marque non publiée : frein de catalogue de la bonne taille.'},
        'sources': SOURCES,
        'cotes': C,
        'coherence': [
            {'titre': 'Couple minimal garanti au moins dix fois le couple de tenue de l’axe 3', 'a': 'M4min',
             'b': '10 * T_tenue', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Arbre φ8 du βiS dans la plage d’alésage du moyeu à clavette (type 101)', 'a': 'd_arbre', 'b': 'D3max',
             'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Arbre au-dessus de l’alésage minimal', 'a': 'd_arbre', 'b': 'D3min', 'tol': 0, 'comparaison': 'superieur'},
            {'titre': 'Empilement électroaimant + entrefer + armature + disque + jeux sous L2', 'a': 'z_f0', 'b': 'L2 - 1',
             'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Taraudages G1 dans la paroi extérieure', 'a': 'D4 / 2 + M_g / 2', 'b': 'D1 / 2', 'tol': 0,
             'comparaison': 'inferieur'}],
        'groupes': [{'nom': 'frein', 'parent': None, 'role': 'électroaimant, ressorts, armature, flasque : fixes'},
                    {'nom': 'frein_rotor', 'parent': 'frein', 'role': 'moyeu et disque garni : tournent avec l’arbre du moteur'}],
        'pieces': pieces,
        'rapports': {},
        'integration': {'titre': 'frein de l’axe 3', 'titre_de': 'le frein de l’axe 3', 'u': 8, 'ao': 6, 'lmin': 40,
                        'tourne': ['frein_rotor'], 'appui': 0},
        'fiches': {},
        'sous_ensembles': [{'id': 'frein', 't': 'Frein à ressorts', 'cat': 'act',
                            'pieces': ['frein_electroaimant', 'frein_bobine', 'frein_ressort', 'frein_armature', 'frein_disque',
                                       'frein_garniture', 'frein_moyeu', 'frein_flasque', 'frein_colonnette', 'frein_fil', 'frein_ame', 'frein_texte'],
                            'r': 'Sans courant, {n_res} ressorts serrent le disque garni : l’axe 3 tient sa charge. Sous tension, '
                                 'la bobine attire l’armature et libère le disque.'}],
        'apercu': {'facteur_eclate': 2.0,
                   'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400],
                               'vues': [{'nom': 'coupe_frein', 'cible': ['D1 / 4', 0, 'L2 / 2'], 'azimut': -90, 'elevation': 2,
                                         'distance': 0.09, 'focale': 85}]}]},
        # la colonnette se visse dans l'électroaimant : sa tige (diamètre nominal) recouvre le filet du taraudage (avant-trou)
        'controle': {'tolerance': 0.05, 'contacts_serres': [['frein_colonnette', 'frein_electroaimant'], ['frein_fil*', 'frein_bobine'], ['frein_ame', 'frein_fil*']],
                     'boite': {'z_max': 'L1'},
                     'mesures': [{'piece': 'frein_ressort', 'composantes': 'n_res'}, {'piece': 'frein_electroaimant', 'rayon_max': 'D1 / 2', 'z_min': 0},
                                 {'piece': 'frein_moyeu', 'z_max': 'L1', 'rayon_min': 'd_arbre / 2'},
                                 {'piece': 'frein_garniture', 'composantes': 2}],
                     'masse': {'attendu': 'masse', 'tol': 0.3,
                               'masses_volumiques': {'acier': 'rho_acier', 'acier_sombre': 'rho_acier',
                                                     'acier_rectifie': 'rho_acier', 'acier_phosphate': 'rho_acier',
                                                     'ressort': 'rho_acier', 'cuivre_emaille': 'rho_cu', 'friction': 'rho_fr', 'gaine_rouge': 'rho_fr', 'caoutchouc': 'rho_fr', 'cuivre': 'rho_cu',
                                                     'serigraphie': 'rho_fr'}}},
        'budget': {'corde': 0.02, 'triangles': 60000, 'piece': 30000, 'site': {'mini': 32}},
    }
    return F


if __name__ == '__main__':
    F = fiche()
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes')

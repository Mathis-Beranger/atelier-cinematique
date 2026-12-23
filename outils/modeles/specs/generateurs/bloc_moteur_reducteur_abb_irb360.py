"""Bloc moteur + réducteur des axes 1 à 3 de l'ABB IRB 360 FlexPicker : moteur à frein, carter en fonte, train d'engrenages droits
à deux étages en bain d'huile, arbre de sortie à bride, roulements, joint à lèvre, joint torique, bouchons, vis.

Sources : [ABB-MAN] Product manual IRB 360, 3HAC030005-001 rév. AD (manuel remis aux clients d'ABB, cité par son numéro) :
  § 4.3.10 (p. 194-197) : remplacement du bloc (« motor and gear unit »), fig. xx0700000540 et xx0700000539 ; 4 vis CHC M10×30
  avec rondelle, bloc avec moteur de 16 kg ;
  § 4.3.12 (p. 201-206) : remplacement du moteur à pignon, fig. xx0700000541 (éclaté : moteur A, carter B, 3 vis M6×20, rondelles
  6,4×12×1,6, joint torique 67,5×3,0, bouchons, pignon Z1 de 16 dents) et fig. xx0700000616 (vue CAO transparente : pignon, roue Z2 de
  90 dents, deuxième étage, bride de sortie, joint à lèvre) ; § 3.5.2 (p. 131-137) : bain d'huile, bouchons magnétiques ;
  p. 254 : matières (carters de réducteur en fonte, carters de moteur en aluminium, freins et moteurs à aimants au néodyme).
Pièces de rechange (révision antérieure du même manuel, p. 204, fig. xx0700000667) : « Motor and Gear unit ax 1-3 » 3HAC028017-001,
« Motor with pinion ax1-3 » 3HAC023938-001, « O-ring 67,5x3,0 » 3HAB3772-22, « Magnetic plug » 2522122-1.

Ce qui n'est PAS publié et qui est déduit : tout ce que le manuel ne montre que dessiné sans cote (contours, épaisseurs, étagement
du train), le module du deuxième étage et ses nombres de dents, le rapport total, le frein, les roulements, le joint à lèvre.
Chaque valeur dit si elle est relevée (figure, étalonnage, incertitude) ou déduite (justification).

Repère : axe de sortie = z (sortie vers +z), x suit la ligne des trois axes (sortie O en x = 0, arbre intermédiaire I en x = a2,
moteur M en x = a2 + a1), y en travers ; z = 0 : face d'appui du couvercle contre la base du robot.

Usage : py -3.12 outils/modeles/specs/generateurs/bloc_moteur_reducteur_abb_irb360.py
"""
import fnmatch
import json
import math
import os

from servo_fanuc_bis import avec_filets, bague, ent, flasques

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(ICI), 'bloc_moteur_reducteur_abb_irb360_axes13.json')
CONSULTE = '2026-12-10'
A = 'ABB'
A0 = 'ABB0'
SOURCES = [
    {'id': A, 'titre': 'ABB IRB 360 Product manual, rév. AD : § 4.3.10 (p. 194-197, fig. xx0700000540 et xx0700000539), § 4.3.12 '
                       '(p. 201-206, fig. xx0700000541 éclaté, xx0700000616 vue transparente), § 3.5.2 (p. 131-137), p. 59 (encombrement), '
                       'p. 254 (matières)',
     'editeur': 'ABB Robotics', 'nature': 'fabricant', 'document': '3HAC030005-001 rév. AD', 'consulte': CONSULTE},
    {'id': A0, 'titre': 'ABB IRB 360 Product manual, révision antérieure : liste des pièces de rechange, p. 204, fig. xx0700000667 '
                        '(Motor and Gear unit ax 1-3, Motor with pinion ax1-3, O-ring, Magnetic plug)',
     'editeur': 'ABB Robotics', 'nature': 'fabricant', 'document': '3HAC028017-001 et 3HAC023938-001 (n° de pièces cités)',
     'consulte': CONSULTE},
]

C = {}


def R(nom, v, u, ou, src=A):
    """Valeur RELEVÉE : lue dans le texte, ou mesurée sur la figure (l'étalonnage et l'incertitude sont dits dans « ou »)."""
    C[nom] = {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': 'RELEVÉE : ' + ou}


def D(nom, v, u, j):
    """Valeur déduite : justification."""
    C[nom] = {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': 'déduite : ' + j}


# ----------------------------------------------------------------------------------------------------------------------
# Étalonnage des figures
# ----------------------------------------------------------------------------------------------------------------------
FIG541 = ('fig. xx0700000541 (p. 202, axonométrie à 30° d\'élévation, 1,033 pt/mm étalonné sur le joint torique 67,5 × 3,0 et les '
          'rondelles 6,4 × 12 × 1,6, ±1 %) ; ')
FIG616 = 'fig. xx0700000616 (p. 204, raster 567 × 706 px, étalonné sur la bride du moteur de 98,4 mm) ; '

# Train d'engrenages
R('Z1', 16, '-', 'pignon moteur Z1 de 16 dents (§ 4.3.12 p. 201-205, fig. xx0700000541 repère I, texte « pinion Z1 »)')
R('Z2', 90, '-', 'roue Z2 de 90 dents (fig. xx0700000616, repère B, p. 204-205)')
D('m1', 1.25, 'mm', 'module normalisé (ISO 54) le plus proche du pignon mesuré : cylindre de tête de φ 20,4 sur la fig. 541 (±0,5 mm) '
                    'pour un diamètre primitif de 16 m ; m = 1,25 donne φ 20 ; la roue de 90 dents fait alors φ 112,5, comme la roue vue sur la '
                    'fig. 616 ; entraxe 66,25 mm contre 67 ± 3 mesuré')
D('alpha_p', 20, 'deg', 'angle de pression normalisé 20° (ISO 53)')
D('Z3', 13, '-', 'pignon du second étage : nombre de dents non publié ; 13 dents d\'après le diamètre du pignon vu sur la fig. 616 (primitif de '
                 '26 mm, ±3 mm) ; sous le minimum de 17 dents sans déport : le vrai pignon est donc déporté, ici la denture est tracée sans déport')
D('Z4', 66, '-', 'roue de sortie : fig. 616, la plus grande roue du carter ; son diamètre primitif de 132 mm (66 dents × module 2) occupe '
                 'l\'espace entre l\'axe de sortie et la paroi du carter, mesuré à 76 ± 5 mm du centre (±4 dents)')
D('m2', 2, 'mm', 'module normalisé (ISO 54) du second étage, plus gros que le premier : le couple de sortie est 5,6 fois plus fort')
D('b1', 16, 'mm', 'largeur de denture du pignon Z1 : environ 13 m, lue à 16 ± 3 mm sur la fig. 616 (pignon plus large que la roue)')
D('b2', 12, 'mm', 'largeur de denture de la roue Z2 : environ 10 m ; ±2 mm')
D('b3', 20, 'mm', 'largeur de denture du pignon Z3 : environ 10 m ; ±3 mm')
D('b4', 18, 'mm', 'largeur de denture de la roue Z4 : environ 9 m ; ±3 mm')
D('jeu1', 0.05, 'mm', 'jeu de denture (réduction de l\'épaisseur de la dent) du premier étage : ordre de grandeur ISO 1328 pour m = 1,25')
D('jeu2', 0.08, 'mm', 'jeu de denture du second étage : ordre de grandeur ISO 1328 pour m = 2')
D('a1_mes', 67, 'mm', 'entraxe du premier étage mesuré sur la fig. 616 (décalage moteur - arbre intermédiaire, ±3 mm) : sert de contrôle de m1')
C['a1'] = {'expr': 'm1 * (Z1 + Z2) / 2', 'unite': 'mm', 'deduite': 'déduite : entraxe d\'un engrenage droit, a = m (Z1 + Z2) / 2 (ISO 21771)'}
C['a2'] = {'expr': 'm2 * (Z3 + Z4) / 2', 'unite': 'mm', 'deduite': 'déduite : entraxe du second étage, a = m (Z3 + Z4) / 2 (ISO 21771)'}
C['i_tot'] = {'expr': '(Z2 / Z1) * (Z4 / Z3)', 'unite': '-',
              'deduite': 'déduite : rapport total, produit des deux étages ; ABB ne le publie pas (le rapport vaut environ 28,6)'}
C['xI'] = {'expr': 'a2', 'unite': 'mm', 'deduite': 'déduite : l\'arbre intermédiaire est à l\'entraxe a2 de l\'axe de sortie, sur la ligne des axes'}
C['xM'] = {'expr': 'a2 + a1', 'unite': 'mm',
           'deduite': 'déduite : les trois axes sont alignés sur la fig. 616 (décalage horizontal de 131 mm entre axe moteur et axe de '
                      'sortie à 3,22 px/mm et 25° de rotation de vue = 145 mm, ±5 %)'}

# Niveaux (z), ensemble déduit des figures 541 et 616 (épaisseurs non cotées : ±10 %)
ZE = 'épaisseurs non cotées, lues sur la fig. 616 à 2,79 px/mm verticalement (3,22 px/mm × cos 30°), ±10 % : '
D('e_cv', 8, 'mm', ZE + 'couvercle de 8 mm (plaque olive du pied de la fig. 616)')
D('z_bos', 15, 'mm', ZE + 'dessus des bossages du couvercle qui logent les roulements inférieurs')
D('z_pk0', 3, 'mm', 'fond des logements de roulement dans le couvercle (3 mm de matière sous le roulement)')
D('w_r', 12, 'mm', 'largeur des roulements de l\'arbre de sortie et de l\'arbre intermédiaire (séries 6908 et 6004, ISO 15)')
D('zZ1_0', 17, 'mm', ZE + 'base de la denture du pignon Z1, au-dessus du bossage du couvercle')
D('zZ2_0', 19, 'mm', ZE + 'base de la denture de la roue Z2 (même étage que Z1)')
D('zZ3_0', 39, 'mm', ZE + 'base de la denture du pignon Z3 (étage supérieur)')
D('zZ4_0', 40, 'mm', ZE + 'base de la denture de la roue Z4 (étage supérieur)')
D('z_ti', 66, 'mm', ZE + 'face intérieure de la paroi haute du carter')
R('z_p', 75, 'mm', FIG616 + 'plage d\'appui de la bride du moteur sur le carter, à 75 mm du couvercle (±8 mm, lu en axonométrie)')
D('z_sp', 35, 'mm', ZE + 'bas du centrage du moteur : sa pointe descend presque jusqu\'au pignon (fig. 616, collet orange sous la bride)')
D('z_bo', 112, 'mm', ZE + 'haut du bossage de sortie du carter (le joint à lèvre est dans son alésage)')
D('z_fl0', 118, 'mm', ZE + 'bas de la bride de sortie de l\'arbre')
R('z_fl1', 140, 'mm', FIG616 + 'face haute de la bride de sortie, à 140 mm du couvercle (±10 mm)')

# Carter et couvercle
R('R_o', 80, 'mm', FIG616 + 'rayon du carter autour de l\'axe de sortie : 265 px à 3,22 px/mm = 82 mm (le bord droit d\'un cercle de plan se '
                             'projette à R·s), ±4 mm ; la fig. p. 202 donne 76')
D('t_w', 8, 'mm', 'paroi du carter en fonte : 8 mm (fonte coulée, minimum de fonderie 5 mm, marge pour la tenue du bain d\'huile)')
D('x_c', 190, 'mm', 'extrémité côté moteur : coins arrondis centrés à x = 190, y = ± 40')
D('y_c', 40, 'mm', 'demi-largeur des coins côté moteur')
D('r_c', 15, 'mm', 'rayon de raccordement des coins côté moteur (fig. 616 : coins arrondis du boîtier, ±5 mm)')
D('e_f', 6, 'mm', 'débord de la bride basse du carter et du couvercle autour du carter (plaque du pied, fig. 616)')
D('z_fb', 20, 'mm', 'haut de la bride basse du carter')
D('R_bo', 38, 'mm', 'rayon du bossage de sortie du carter : bague de φ 76 autour de l\'alésage de φ 62')
D('R_bor', 31, 'mm', 'alésage du bossage de sortie : logement du roulement 6908 (φ 62)')
D('R_bi', 27, 'mm', 'rayon du bossage pendu sous la paroi haute, qui loge le roulement supérieur de l\'arbre intermédiaire (la face haute reste plane : la bride du moteur est à 17 mm de l\'axe de l\'arbre)')
D('z_hb', 60, 'mm', 'bas du bossage pendu de l\'arbre intermédiaire, juste au-dessus du pignon Z3 (dont le haut est à 59 mm)')
D('R_bir', 21, 'mm', 'alésage du bossage de l\'arbre intermédiaire : roulement 6004 (φ 42)')
D('e_bi', 3, 'mm', 'matière qui ferme le haut du bossage de l\'arbre intermédiaire')
D('R_bic', 26, 'mm', 'rayon du bossage du couvercle sous le roulement inférieur de l\'arbre intermédiaire')
D('M_pl', 12, 'mm', 'bouchon magnétique : filetage M12 déduit (la pièce 2522122-1 d\'ABB n\'est pas cotée dans le manuel)')
D('s_pl', 6, 'mm', 'bouchon à six pans creux (fig. 541, repères F, G et H) : 6 mm sur plats, associé au M12')
D('h_pl', 3.5, 'mm', 'profondeur des six pans creux')
D('D_cpl', 19, 'mm', 'bouchon : tête ronde à collerette (fig. 541, 20 ± 2 mm)')
D('h_cpl', 4.5, 'mm', 'bouchon : épaisseur de la tête')
D('e_jpl', 1.5, 'mm', 'bague d\'étanchéité sous la tête du bouchon (en rouge sur la fig. 616)')
D('d_apl', 5, 'mm', 'aimant au bout du bouchon (fig. 541) : diamètre')
D('l_apl', 4, 'mm', 'aimant au bout du bouchon : saillie')
D('l_pl', 10, 'mm', 'longueur du filetage du bouchon, plus longue que la paroi')
D('a_pl_remp', 135, 'deg', 'bouchon de remplissage sur la paroi haute, du côté opposé au moteur')
D('a_pl_niv', 225, 'deg', 'bouchon de niveau sur la paroi cylindrique, côté -y, entre deux vis du couvercle')
D('a_pl_vid', 165, 'deg', 'bouchon de vidange sur la paroi cylindrique, côté +y, au plus bas, entre deux vis du couvercle')
D('z_pl_niv', 45, 'mm', 'niveau d\'huile : à mi-hauteur des engrenages du second étage')
D('z_pl_vid', 33, 'mm', 'vidange juste au-dessus de la bride basse du carter')
D('r_pl_remp', 63.5, 'mm', 'rayon du bouchon de remplissage depuis l\'axe de sortie (sous la paroi haute, hors des roues)')

# Fonderie du carter (fig. 541 : formes galbées, congés, vis du couvercle dans des creux, bossages usinés sous les bouchons) : cotes déduites
D('j_sr', 0.06, 'mm', 'jeu dessiné entre un alésage et la pièce qui y est serrée : deux surfaces confondues scintilleraient en coupe et à travers un carter vitré')
D('a_q', 15, 'deg', 'pas des facettes des arrondis de fonderie')
D('r_ar', 5, 'mm', 'arrondi de l\'arête du dessus du carter')
D('r_cg', 5, 'mm', 'congés du carter : au-dessus de la bride basse et au pied du bossage de sortie')
D('dp_f', 0.7, 'mm', 'dépouille de la paroi, du joint de moule à ses deux bouts')
D('z_jm', 48, 'mm', 'plan de joint du moule')
D('h_jm', 0.25, 'mm', 'bavure ébarbée du joint de moule : saillie')
D('l_jm', 0.8, 'mm', 'bavure ébarbée : demi-largeur')
D('r_cv1', 1, 'mm', 'arrondi de l\'arête de la bride basse et du couvercle')
D('r_crx', 6.2, 'mm', 'creux de la paroi où descendent les vis du couvercle : la tête de φ 10 et sa clé')
D('r_bvc', 5, 'mm', 'surépaisseur intérieure de la paroi derrière chaque creux : rayon')
D('r_bp', 12, 'mm', 'bossages usinés sous les bouchons radiaux')
D('t_nv', 5, 'mm', 'nervures du bossage de sortie : épaisseur')
D('r_nv', 60, 'mm', 'nervures : pied, distance à l\'axe')
D('h_nv', 14, 'mm', 'nervures : hauteur contre le bossage')
D('a_nv', 68, 'deg', 'nervures : pas angulaire, de part et d\'autre de celle opposée au moteur')
D('r_bi2', 16, 'mm', 'bouchon noir au-dessus de l\'arbre intermédiaire (fig. 616 : disque de 37 ± 4 mm ; 32 retenus, entre le bossage et la bride du moteur)')
D('e_bi2', 2.5, 'mm', 'ce bouchon : épaisseur')
D('p_bi2', 1.5, 'mm', 'ce bouchon : profondeur de son logement')
D('h_mrq', 6.5, 'mm', 'marquage venu de fonderie : hauteur des caractères')
D('L_mrq', 74, 'mm', 'marquage : longueur')
D('l_fl', 50, 'mm', 'marquage : milieu, le long du flanc plat du carter')
D('e_mrq', 0.6, 'mm', 'marquage : relief')

# Fixation du bloc sur la base du robot
R('M_fix', 10, 'mm', '§ 4.3.10 p. 194-197 : 4 vis CHC M10×30 (33 N·m)')
R('L_fix', 30, 'mm', '§ 4.3.10 p. 194-197 : longueur 30 mm')
R('n_fix', 4, '-', '§ 4.3.10 p. 194-197 : quatre vis, une par oreille')
R('D_wf', 20, 'mm', '§ 4.3.10 : rondelle « 16,5 × 20 × 2 » : diamètre extérieur 20')
R('e_wf', 2, 'mm', '§ 4.3.10 : rondelle « 16,5 × 20 × 2 » : épaisseur 2')
D('d_wf', 10.5, 'mm', 'diamètre intérieur de la rondelle pour une vis M10 (ISO 7089 : 10,5 × 20 × 2) ; ABB imprime 16,5 : valeur incohérente avec '
                      'un M10 (probablement la cote d\'une autre rondelle de la même page), non retenue')
D('d_fix', 11, 'mm', 'trou de passage des vis M10 (ISO 273, série moyenne)')
D('r_lug', 14, 'mm', 'rayon des oreilles de fixation')
D('dy_lug', 11, 'mm', 'excentrement des oreilles : leur centre est à 11 mm en dehors du contour du couvercle, de quoi loger la rondelle de φ 20')
D('x_lug2', 105, 'mm', 'position de la deuxième paire d\'oreilles le long du bloc (la fig. 616 en montre trois en rangée, espacées de 65 ± 10 mm)')

# Vis du couvercle
D('M_vc', 6, 'mm', 'vis du couvercle : CHC M6 (fig. 616 : têtes de φ 10 sur le pourtour du pied)')
D('L_vc', 20, 'mm', 'vis du couvercle : longueur 20, la bride basse du carter (12) et le couvercle taraudé (8)')
D('d_vc', 6.6, 'mm', 'trou de passage M6 (ISO 273, série fine)')
D('x_vc_c', 110, 'mm', 'vis latérales du couvercle placées à x = 110')

# Joint torique
R('D_oj', 67.5, 'mm', '§ 4.3.12 p. 201-205, repère E : joint torique 67,5 × 3,0 (pièce 3HAB3772-22), diamètre intérieur')
R('d_oj', 3.0, 'mm', '§ 4.3.12 p. 201-205, repère E : joint torique 67,5 × 3,0, section')

# Moteur
R('c_b', 98.4, 'mm', FIG541 + 'bride carrée du moteur, 98,4 mm de côté (±1 mm)')
R('ch_b', 12.1, 'mm', FIG541 + 'pans coupés de la bride, 12,1 mm (±1 mm)')
R('e_b', 10.5, 'mm', FIG541 + 'épaisseur de la bride, 10,5 mm (±1 mm)')
R('p_b', 76, 'mm', FIG541 + 'pas des 4 trous de la bride, 76 mm en carré (±1 mm)')
R('d_b', 7.7, 'mm', FIG541 + 'trous de la bride de φ 7,7 (±0,5 mm)')
R('D_c', 62, 'mm', FIG541 + 'centrage du moteur, φ 62 (±1 mm)')
R('s_mx', 88, 'mm', FIG616 + 'corps du moteur, largeur dans le sens des axes : ses deux faces visibles ont la même largeur (57 et 55 mm, ±3) entre les dégagements des vis de la bride ; '
                    'le corps est donc carré, aux quatre angles rentrants (reprise du 2026-12-22 : les 65 mm lus avant étaient ceux d\'une face entre ses dégagements)')
D('n_cm', 15, 'mm', 'dégagement des angles du corps, où passent les vis de la bride et leur clé (fig. 541 et 616 : 16 ± 2 mm ; la rondelle de φ 12 à 38 mm de l\'axe en demande 12)')
D('r_ncm', 6, 'mm', 'arrondi du fond des dégagements (fig. 616)')
R('s_my', 88, 'mm', FIG541 + 'corps du moteur, largeur en travers : 88 mm (±1,5 mm)')
D('L_cm', 180, 'mm', 'longueur du corps principal du moteur, de la bride (z = 85,5) au bas du bloc arrière : lue à 262 ± 12 mm au total sur la '
                     'fig. 616 (738 px à 2,79 px/mm), répartie en 180 (corps) + 82 (bloc arrière)')
D('L_cr', 82, 'mm', 'longueur du bloc arrière du moteur (frein et codeur) : 230 px à 2,79 px/mm = 82 mm (±8 mm), fig. 616')
D('dx_cr', 10, 'mm', 'saillie du bloc arrière vers +x : 22 mm (±5 mm) sur la fig. 616 ; 10 retenus, pour que les prises gardent leur place sous le capot du Delta de l\'atelier')
D('c_cr', 10, 'mm', 'pans coupés du bloc arrière, côté des connecteurs (fig. 541 et 616 : 10 ± 2 mm)')
D('t_m', 4.5, 'mm', 'paroi du carter du moteur en aluminium : 4,5 mm')
D('r_cm', 3, 'mm', 'arrondi vertical des arêtes du corps du moteur (fig. 541)')
D('d_ap', 7.5, 'mm', 'rayon de l\'arbre du moteur : φ 15 (le roulement avant le plus petit du catalogue, 6002, a un alésage de 15)')
D('r_ab', 8, 'mm', 'alésage de la bride autour de l\'arbre')
# Partie active : non publiée ; un moteur synchrone à bobinage concentré (une bobine par dent) qui tient dans le corps relevé
D('L_st', 120, 'mm', 'longueur de fer du stator : la place entre la bride et la cloison du bloc arrière, moins les têtes de bobines')
D('z_st0', 114, 'mm', 'base du paquet de tôles du stator')
D('r_st_e', 35, 'mm', 'rayon extérieur du paquet de tôles : le corps (88) moins ses parois, 6 mm au moins au fond des dégagements des angles')
D('Z_em', 12, '-', 'nombre d\'encoches : 12 encoches pour 8 pôles, un bobinage concentré courant de servomoteur')
D('n_pm', 4, '-', 'paires de pôles du rotor : 8 pôles (avec 12 encoches)')
D('r_ai', 20.5, 'mm', 'rayon extérieur du rotor à aimants au néodyme (p. 254 : moteurs à aimants au néodyme)')
D('g_em', 0.6, 'mm', 'entrefer du moteur')
D('e_am', 3.5, 'mm', 'épaisseur des aimants')
D('a_am', 38, 'deg', 'ouverture angulaire d\'un aimant (pas polaire de 45°)')
D('r_st_i', 'r_ai + g_em', 'mm', 'alésage du stator')
D('tau_em', '180 / Z_em', 'deg', 'demi-pas d\'encoche')
D('w_dm', 5.8, 'mm', 'largeur des dents du stator')
D('b_om', 2, 'mm', 'ouverture d\'encoche')
D('h_bm', 1.2, 'mm', 'épaisseur des becs de dent')
D('h_cm', 1, 'mm', 'pente du bec vers la dent')
D('e_cm', 4, 'mm', 'culasse du stator, derrière les encoches')
D('r_alg', 2.2, 'mm', 'trous d\'allègement du noyau du rotor')
D('n_alg', 8, '-', 'trous d\'allègement du noyau du rotor : un par pôle')
D('r_lb', 0.9, 'mm', 'liaisons des bobines (point neutre et phases), en fil gainé couché sur les têtes : rayon')
D('r_bm', 'r_st_i + h_bm', 'mm', 'dos des becs')
D('r_fm', 'r_st_e - e_cm', 'mm', 'fond des encoches')
D('t_fm', 'sqrt(r_fm ** 2 - (w_dm / 2) ** 2)', 'mm', 'où le flanc de la dent rejoint le fond d\'encoche')
D('th_fm', 'tau_em - degrees(atan(w_dm / 2 / t_fm))', 'deg', 'angle du coin du fond d\'encoche')
D('j_bm', 0.2, 'mm', 'isolant entre bobine et tôles')
D('x_bm0', 'r_bm + h_cm + j_bm', 'mm', 'début radial des bobines')
D('e_bm', '(x_bm0 * sin(radians(tau_em)) - w_dm / 2 * cos(radians(tau_em))) / cos(radians(tau_em)) - j_bm', 'mm', 'épaisseur d\'une bobine de chaque côté de la dent : la moitié de l\'encoche')
D('x_bm1', 'sqrt(r_fm ** 2 - (w_dm / 2 + e_bm) ** 2) - j_bm', 'mm', 'fin radiale des bobines')
D('d_bt', 6, 'mm', 'saillie des têtes de bobines hors du fer')
D('e_im', 1, 'mm', 'isolant sous les têtes de bobines')
D('e_vi', 0.02, 'mm', 'filet laissé entre deux solides empilés d\'une même pièce')
D('z_ar', 328, 'mm', 'extrémité de l\'arbre du moteur côté arrière')
# Paliers du moteur (roulement 6002, ISO 15 : 15 × 32 × 9) et joint à lèvre côté réducteur
D('w_rm', 9, 'mm', 'roulements du moteur : 6002 (ISO 15 : 15 × 32 × 9), le plus petit pour un arbre de φ 15')
D('D_rm', 32, 'mm', 'extérieur du roulement 6002')
D('d_rm', 15, 'mm', 'alésage du roulement 6002')
D('Dw_m', 4.76, 'mm', 'billes du 6002 : 3/16 de pouce (4,76 mm), la bille courante de cette taille')
D('nb_rm', 9, '-', 'nombre de billes du 6002')
D('k_g', 0.52, '-', 'rayon de gorge des roulements du moteur : 0,52 Dw (valeur usuelle)')
D('k_ep', 0.32, '-', 'hauteur des épaulements : 0,32 Dw sous le centre de la bille')
D('ch_r', 0.4, 'mm', 'arrondis des bagues')
D('e_cg', 0.36, '-', 'épaisseur de la cage, en diamètres de bille')
D('k_cb', 0.62, '-', 'dos de la cage, en diamètres de bille')
D('k_ch', 0.22, '-', 'hauteur des doigts de la cage, en diamètres de bille')
D('j_cg', 0.1, 'mm', 'jeu des billes dans la cage')
D('z_rm0', 74, 'mm', 'roulement avant du moteur, logé dans la bride')
D('z_jm0', 37, 'mm', 'joint à lèvre du moteur, au bas du centrage : l\'huile du réducteur reste dans le carter')
D('w_jm', 7, 'mm', 'largeur du joint à lèvre du moteur (15 × 30 × 7, taille normalisée ISO 6194)')
D('r_jm', 15, 'mm', 'rayon extérieur du joint à lèvre du moteur')
D('r_bam', 20, 'mm', 'bossage du roulement arrière, sur la cloison du bloc arrière')
# Frein de maintien (non publié) : disque garni, armature, électroaimant à bobine
D('z_fr0', 279, 'mm', 'base du disque de frein : 4,5 mm derrière le roulement arrière')
D('e_fd', 5, 'mm', 'épaisseur du disque de frein garni')
D('e_fa', 4, 'mm', 'épaisseur de l\'armature du frein')
D('j_fr', 0.4, 'mm', 'course de l\'armature : entrefer du frein serré')
D('L_fe', 18, 'mm', 'hauteur de l\'électroaimant du frein')
D('r_fd', 24, 'mm', 'rayon du disque de frein')
D('r_fa', 26, 'mm', 'rayon de l\'armature et de l\'électroaimant')
D('r_mfr', 11, 'mm', 'rayon du moyeu du disque de frein')
D('r_fe_i', 10, 'mm', 'rayon intérieur de l\'électroaimant')
D('r_fb0', 14, 'mm', 'rayon intérieur de la bobine du frein')
D('r_fb1', 21, 'mm', 'rayon extérieur de la bobine du frein')
D('h_fb', 12, 'mm', 'profondeur de la bobine du frein')
D('j_fb', 0.15, 'mm', 'isolant entre la bobine du frein et les parois de sa gorge : jeu radial')
# Capteur de position de l'arbre (type non publié) : la recopie R3.FB du manuel
D('z_cp0', 311, 'mm', 'capteur de position : base, derrière le frein')
D('L_cp', 10, 'mm', 'capteur de position : longueur')
D('r_cp1', 18, 'mm', 'capteur de position : rayon extérieur')
D('r_cp0', 12, 'mm', 'capteur de position : rayon intérieur de la partie fixe')
D('r_cpr', 11.5, 'mm', 'capteur de position : rayon de la partie tournante')
D('h_cpb', 2.5, 'mm', 'capteur de position : saillie du bobinage')
# Capot arrière et broches des embases
D('M_ca', 3, 'mm', 'vis du capot arrière du moteur : M3 (non publiée)')
D('L_ca', 12, 'mm', 'vis du capot arrière : longueur')
D('x_ca0', 36, 'mm', 'vis du capot arrière, côté opposé aux connecteurs : distance à l\'axe le long des axes du bloc')
D('y_ca0', 21, 'mm', 'mêmes vis : distance à l\'axe, en travers')
D('x_ca1', 44, 'mm', 'vis du capot arrière, côté des connecteurs : distance à l\'axe')
D('y_ca1', 35, 'mm', 'mêmes vis : distance à l\'axe, en travers')
D('r_bca', 4.5, 'mm', 'bossages intérieurs qui reçoivent ces vis')
D('r_cri', 3, 'mm', 'arrondi intérieur des angles du bloc arrière')
D('h_lca', 3.2, 'mm', 'lamage des têtes de vis du capot')
D('e_pe', 1.5, 'mm', 'paroi des corps d\'embase')
D('p_pe', 5, 'mm', 'profondeur de l\'alvéole des embases')
D('r_br', 0.9, 'mm', 'rayon des broches de l\'embase de puissance')
D('r_brc', 0.5, 'mm', 'rayon des broches de l\'embase du codeur')
D('p_br', 6, 'mm', 'pas des broches de puissance')
D('p_brc', 2.5, 'mm', 'pas des broches du codeur')
# Embases rectangulaires, assorties aux prises du faisceau que montre la fig. p. 225 (prise de puissance R3.MP à capot rectangulaire et levier,
# prise de codeur R3.FB plate à deux vis) : platine vissée sur la face +x du bloc arrière, puis corps de l'embase où la prise s'enfiche.
D('a_mp', 36, 'mm', 'platine de l\'embase de puissance R3.MP, le long des axes du bloc')
D('b_mp', 22, 'mm', 'platine de l\'embase de puissance R3.MP, en travers')
D('a_mpc', 26, 'mm', 'corps de l\'embase de puissance, le long des axes')
D('b_mpc', 14, 'mm', 'corps de l\'embase de puissance, en travers')
D('p_vmp', 2.6, 'mm', 'vis de l\'embase de puissance : distance de leurs axes aux bords de la platine')
D('M_vmp', 2.5, 'mm', 'vis de l\'embase de puissance (non publiées)')
D('M_vfb', 2, 'mm', 'vis de l\'embase du codeur (non publiées)')
D('L_vcn', 8, 'mm', 'longueur des vis des embases')
D('e_iso_cn', 1.8, 'mm', 'embases : épaisseur visible de l\'isolant, au fond de l\'alvéole')
D('h_cl', 1.4, 'mm', 'embases : détrompeur et cloisons, largeur')
D('l_erg', 5, 'mm', 'embases : ergots du levier de verrouillage, longueur')
D('h_t_cn', 3, 'mm', 'repères des embases : hauteur des caractères')
D('e_tx', 0.05, 'mm', 'épaisseur dessinée de l\'encre')
D('p_rn', 9, 'mm', 'plaque signalétique : deux fois sa marge, et son retrait sous le bloc arrière')
D('L_pm', 66, 'mm', 'plaque signalétique du moteur : longueur, le long des axes (non publiée)')
D('l_pm', 42, 'mm', 'plaque signalétique : largeur')
D('e_pm', 0.3, 'mm', 'plaque signalétique : épaisseur')
D('h_p1', 7.5, 'mm', 'plaque signalétique : hauteur du nom')
D('h_p2', 2.6, 'mm', 'plaque signalétique : hauteur des lignes')
D('w_fl', 0.35, 'mm', 'plaque signalétique : filets')
D('n_sfb', 13, '-', 'spires de la dernière couche de la bobine du frein (fil de 0,5 environ, non publié)')
D('k_s1', 0.03, '-', 'spires dessinées : creux entre deux fils')
D('k_s2', 0.3, '-', 'spires dessinées : bord du dessus arrondi')
D('z_s0', 1, 'mm', 'retrait de la bobine du frein sous la face de la culasse')
D('z_s1', 1.15, 'mm', 'fond des creux entre les spires')
D('d_fbm', 0.85, 'mm', 'fil émaillé des bobines du moteur (non publié)')
D('h_mpc', 6, 'mm', 'saillie du corps de l\'embase de puissance au-dessus de sa platine')
D('a_fb', 26, 'mm', 'platine de l\'embase du codeur R3.FB, le long des axes')
D('b_fb', 12, 'mm', 'platine de l\'embase du codeur R3.FB, en travers')
D('a_fbc', 17, 'mm', 'corps de l\'embase du codeur, le long des axes')
D('b_fbc', 8, 'mm', 'corps de l\'embase du codeur, en travers')
D('h_fbc', 7, 'mm', 'saillie du corps de l\'embase du codeur au-dessus de sa platine')
D('h_cn', 3, 'mm', 'épaisseur des platines des embases')
D('r_cnp', 1, 'mm', 'arrondi des coins des platines des embases')
D('r_cnc', 1.5, 'mm', 'arrondi des coins des corps des embases')
D('y_mp', 16, 'mm', 'centre de l\'embase de puissance, en travers du bloc arrière (côté +y)')
D('y_fb', -16, 'mm', 'centre de l\'embase du codeur, en travers du bloc arrière (côté −y)')
D('z_cn', 306, 'mm', 'hauteur des embases le long des axes, au milieu du bloc arrière')
R('M_vm', 6, 'mm', '§ 4.3.12 p. 201-205, repère C : vis M6×20, qualité 8.8, Gleitmo 605')
R('L_vm', 20, 'mm', '§ 4.3.12, repère C : longueur 20 mm')
R('n_vm', 3, '-', '§ 4.3.12, repère C : trois vis')
R('d_wm', 6.4, 'mm', '§ 4.3.12, repère D : rondelle 6,4 × 12 × 1,6 (A2F)')
R('D_wm', 12, 'mm', '§ 4.3.12, repère D : rondelle 6,4 × 12 × 1,6, diamètre extérieur')
R('e_wm', 1.6, 'mm', '§ 4.3.12, repère D : rondelle 6,4 × 12 × 1,6, épaisseur')

# Pignon et arbres
D('r_pm', 7.5, 'mm', 'arbre du moteur, φ 15')
D('r_arb_i', 20, 'mm', 'arbre de sortie : portées des roulements 6908 (alésage 40)')
D('r_arb_s', 23, 'mm', 'arbre de sortie : portée de la roue Z4, φ 46')
D('r_ai1', 10, 'mm', 'arbre intermédiaire : portée des roulements 6004 (alésage 20)')
D('r_ai2', 14, 'mm', 'arbre intermédiaire : portée de la roue Z2, φ 28')
D('r_ai3', 11, 'mm', 'arbre intermédiaire : épaulement de φ 22 sous le pignon Z3')
D('r_ai4', 9.5, 'mm', 'arbre intermédiaire sous la denture de Z3 : plus petit que le pied de dent (10,5 mm)')
D('z_ai_top', 71, 'mm', 'extrémité haute de l\'arbre intermédiaire, 1 mm sous le haut du roulement')
D('r_fl', 35, 'mm', 'bride de sortie φ 70 (fig. 616 : ellipse de 220 px à 3,22 px/mm = 68 mm)')
D('r_al', 15, 'mm', 'alésage borgne de la bride de sortie (φ 30), profond de 40')
D('z_al', 100, 'mm', 'fond de l\'alésage de la bride')
D('M_fl', 6, 'mm', 'six trous taraudés M6 de la bride (moyeu du bras : 6 vis M6×40 d\'ABB)')
D('P_fl', 48, 'mm', 'cercle de perçage de la bride de sortie, φ 48 (±3 mm : 46 mesuré p. 202, 51 mesuré fig. 616)')
D('n_fl', 6, '-', 'six trous (fig. 616)')
D('p_fl', 14, 'mm', 'profondeur des taraudages de la bride')
D('r_co', 28, 'mm', 'collet de raccordement sous la bride de sortie')
D('z_sh_cl', 60, 'mm', 'haut de la portée de la roue Z4 sur l\'arbre de sortie')
D('z_sh_c0', 38, 'mm', 'bas de la portée de la roue Z4 sur l\'arbre de sortie')

# Roues à voile
D('c_d1', 0.35, 'mm', 'chanfrein des bouts de dents du premier étage')
D('c_d2', 0.6, 'mm', 'chanfrein des bouts de dents du second étage')
D('c_mo', 0.8, 'mm', 'chanfrein des moyeux et des arbres')
D('n_ajr', 6, '-', 'trous d\'allègement des voiles (forme déduite)')
D('r_aj2', 8, 'mm', 'trous du voile de Z2 : rayon')
D('r_aj4', 7.5, 'mm', 'trous du voile de Z4 : rayon')
D('b_c2', 8, 'mm', 'clavette de Z2 : largeur (DIN 6885 : 8 × 7 pour φ 28)')
D('h_c2', 3.3, 'mm', 'clavette de Z2 : saillie au-dessus de l\'arbre')
D('b_c4', 14, 'mm', 'clavette de Z4 : largeur (DIN 6885 : 14 × 9 pour φ 46)')
D('h_c4', 3.8, 'mm', 'clavette de Z4 : saillie au-dessus de l\'arbre')
D('e_cl0', 1, 'mm', 'clavettes : retrait sous le bout du moyeu')
# Joints à lèvre : proportions de la forme courante (ISO 6194) : armature en U, lèvre serrée par un ressort torique, lèvre anti-poussière
D('k_l1', 0.1, '-', 'joints à lèvre : parois minces, en parts de la section')
D('k_l2', 0.3, '-', 'joints à lèvre : largeur de la lèvre, en parts de la section')
D('k_l3', 0.45, '-', 'joints à lèvre : cote du contact, en parts de la largeur')
D('k_rs', 0.09, '-', 'joints à lèvre : rayon du ressort torique, en parts de la section')
# Fils dans le bloc arrière (non publiés) : phases et terre vers R3.MP, frein et capteur vers R3.FB
D('r_fph', 1, 'mm', 'fils de phase isolés : rayon')
D('r_fco', 0.45, 'mm', 'fils du frein et du capteur : rayon')
D('x_fph', 30.5, 'mm', 'passage des fils de phase, à côté du frein : distance à l\'axe')
D('y_fph', 13, 'mm', 'passage des fils de phase : milieu, en travers')
D('p_fph', 2.3, 'mm', 'fils de phase : entraxe dans le passage')
D('r_dph', 28, 'mm', 'fils de phase : départ, sur les têtes de bobines')
D('h_dph', 8, 'mm', 'fils de phase : hauteur de leur premier coude au-dessus des têtes')
D('pli_f', 3, 'mm', 'rayon de courbure des fils')
D('x_poc', 27, 'mm', 'logement des fils derrière les embases : début, distance à l\'axe')
D('h_poc', 12, 'mm', 'logement des fils : demi-hauteur')
D('w_poc', 7, 'mm', 'logement des fils de puissance : demi-largeur')
D('w_poc2', 4, 'mm', 'logement des fils du capteur : demi-largeur (l\'embase en fait 12)')
D('l_que', 3.5, 'mm', 'queue à souder des broches, derrière les embases')
D('z_nf', 327, 'mm', 'fils du capteur : hauteur de la nappe au-dessus du frein')
D('x_nf', 38, 'mm', 'fils du capteur : où la nappe descend vers l\'embase R3.FB, distance à l\'axe')
D('p_nf', 1.1, 'mm', 'fils du capteur : décalage d\'un fil au suivant dans la nappe')
D('r_dcp', 15, 'mm', 'fils du capteur : départ, sur ses bobines')
D('a_dcp', 9, 'deg', 'fils du capteur : écart angulaire des départs')
D('a_dcp0', 48, 'deg', 'fils du capteur : milieu des départs, côté R3.FB')
D('r_dfr', 23.5, 'mm', 'fils du frein : départ, sur la culasse de l\'électroaimant')
D('e_isv', 0.3, 'mm', 'isolants des tôles : retrait des encoches')
# Capteur de position : stator denté et rotor à lobes d'un résolveur à réluctance variable
D('Z_cp', 12, '-', 'capteur de position : dents de la partie fixe (un résolveur à réluctance variable ; type non publié)')
D('w_dcp', 2, 'mm', 'capteur : largeur des dents')
D('e_ccp', 1.6, 'mm', 'capteur : culasse')
D('h_ccp', 0.7, 'mm', 'capteur : becs des dents')
D('b_ocp', 1.6, 'mm', 'capteur : ouverture des encoches')
D('e_bcp', 0.75, 'mm', 'capteur : épaisseur des bobines, de chaque côté des dents')
D('d_fcp', 0.25, 'mm', 'capteur : fil émaillé')
D('o_cpr', 0.35, 'mm', 'capteur : saillie des deux lobes du rotor')

# Roues à voile
D('r_ri2', 49, 'mm', 'rayon intérieur de la jante de Z2 (5,7 mm sous le pied de dent)')
D('r_vo2', 50, 'mm', 'rayon extérieur du voile de Z2 (recouvre 1 mm la jante)')
D('r_mo2', 20, 'mm', 'rayon du moyeu de Z2')
D('e_vo', 4, 'mm', 'épaisseur du voile des roues')
D('r_ri4', 56, 'mm', 'rayon intérieur de la jante de Z4')
D('r_vo4', 57, 'mm', 'rayon extérieur du voile de Z4')
D('r_mo4', 30, 'mm', 'rayon du moyeu de Z4')
D('h_mo2', 16, 'mm', 'longueur du moyeu de Z2')
D('h_mo4', 22, 'mm', 'longueur du moyeu de Z4')

# Roulements
D('Dw_r', 6.35, 'mm', 'billes du roulement de sortie : un quart de pouce (6,35), 0,58 fois la section de 11 mm')
D('nb_ro', 15, '-', 'nombre de billes du roulement de sortie : elles remplissent 60 % du cercle, comme un roulement à gorge profonde')
D('nb_ri', 9, '-', 'nombre de billes du roulement intermédiaire')
D('d_ri', 20, 'mm', 'alésage du roulement intermédiaire (6004 : 20 × 42 × 12)')
D('D_ri', 42, 'mm', 'extérieur du roulement intermédiaire')
D('d_ro', 40, 'mm', 'alésage du roulement de sortie (6908 : 40 × 62 × 12)')
D('D_ro', 62, 'mm', 'extérieur du roulement de sortie')
D('Dw_i', 6.35, 'mm', 'billes du roulement intermédiaire : un quart de pouce (6,35), la bille courante du 6004')
D('z_ro2', 68, 'mm', 'roulement supérieur de sortie, dans le bossage')
D('z_ri2', 60, 'mm', 'roulement supérieur intermédiaire, dans la paroi haute')
D('z_en0', 80, 'mm', 'bas de l\'entretoise de sortie (bague verte de la fig. 616)')
D('z_en1', 98, 'mm', 'haut de l\'entretoise de sortie')
D('r_en_i', 22, 'mm', 'rayon intérieur de l\'entretoise de sortie')
D('z_jl0', 98, 'mm', 'bas du joint à lèvre de sortie (anneau magenta de la fig. 616)')
D('z_jl1', 108, 'mm', 'haut du joint à lèvre')

# Dessus de la plage moteur, trous
D('jeu_c', 0.1, 'mm', 'jeu de l\'alésage de centrage du carter autour du centrage φ 62 du moteur (ajustement H7/g6 arrondi)')
D('jeu_g', 0.2, 'mm', 'jeu radial de la gorge du joint torique de chaque côté (la gorge est un peu plus large que la section)')
D('x_mt', 38, 'mm', 'positions des vis M6 du moteur : ±p/2 sur le carré des 4 trous')

# Masse
R('masse', 16, 'kg', '§ 4.3.10 p. 194-197 : bloc réducteur avec moteur, environ 16 kg')
D('rho_alu', 2.7, 'g/cm³', 'masse volumique de l\'aluminium')
D('rho_fonte', 7.2, 'g/cm³', 'masse volumique de la fonte (grise, 7,1 à 7,3)')
D('rho_acier', 7.85, 'g/cm³', 'masse volumique de l\'acier')
D('rho_cu', 8.9, 'g/cm³', 'masse volumique du cuivre')
D('rho_aim', 7.5, 'g/cm³', 'masse volumique des aimants au néodyme')
D('rho_lai', 8.5, 'g/cm³', 'masse volumique du laiton')
D('rho_cao', 1.2, 'g/cm³', 'masse volumique du caoutchouc nitrile')
D('rho_frot', 2.0, 'g/cm³', 'masse volumique de la garniture de frein')
D('rho_pl', 2.7, 'g/cm³', 'masse volumique des connecteurs (aluminium)')


# ----------------------------------------------------------------------------------------------------------------------
# Géométrie calculée sur les contours (positions d'oreilles, de vis)
# ----------------------------------------------------------------------------------------------------------------------
def val(n):
    return C[n]['valeur']


def hull_y(x, R0, xc, yc, rc):
    """Bord supérieur (+y) de l'enveloppe convexe du cercle (0, 0, R0) et du cercle (xc, yc, rc), entre les points de tangence."""
    d = math.hypot(xc, yc)
    th = math.atan2(yc, xc)
    a = th + math.acos((R0 - rc) / d)
    nx, ny = math.cos(a), math.sin(a)
    return (R0 - nx * x) / ny


R0, XC, YC, RC, EF = val('R_o'), val('x_c'), val('y_c'), val('r_c'), val('e_f')
Y_COV = lambda x: hull_y(x, R0 + EF, XC, YC, RC + EF)                    # contour du couvercle et de la bride basse
Y_MID = lambda x: hull_y(x, R0 + EF - 7, XC, YC, RC + EF - 7)            # milieu de la bande de la bride (14 mm de large)
a_c = math.radians
A_FL = math.degrees(math.atan2(val('y_c'), val('x_c')) + math.acos((val('R_o') - val('r_c')) / math.hypot(val('x_c'), val('y_c'))))      # normale du flanc plat du carter
D('a_fl', round(90 - A_FL, 3), 'deg', 'inclinaison du flanc plat du carter, tangent à ses deux arrondis (calculée)')
X_LUG2 = val('x_lug2')
D('y_lug1', round(R0 + EF + val('dy_lug'), 2), 'mm', 'oreille de fixation côté sortie : centre à 11 mm au-delà du contour du couvercle '
                                                    '(calculé sur l\'enveloppe du couvercle)')
D('y_lug2', round(Y_COV(X_LUG2) + val('dy_lug'), 2), 'mm', 'oreille de fixation côté moteur : même excentrement sur le contour (calculé)')
D('y_vc2', round(Y_MID(val('x_vc_c')), 2), 'mm', 'vis latérale du couvercle sur le milieu de la bande (calculée)')
VC = []                                          # positions des 9 vis du couvercle (x, y)
for ang in (120, 150, 180, 210, 240):
    VC.append((round((R0 + EF - 7) * math.cos(a_c(ang)), 2), round((R0 + EF - 7) * math.sin(a_c(ang)), 2)))
VC += [(val('x_vc_c'), val('y_vc2')), (val('x_vc_c'), -val('y_vc2'))]
rr = RC + EF - 7
VC += [(round(XC + rr * math.cos(a_c(45)), 2), round(YC + rr * math.sin(a_c(45)), 2)),
       (round(XC + rr * math.cos(a_c(45)), 2), -round(YC + rr * math.sin(a_c(45)), 2))]
for i, (x, y) in enumerate(VC):
    D(f'x_vc{i}', x, 'mm', 'position d\'une vis du couvercle, sur le milieu de la bande de la bride basse (calculée sur le contour)')
    D(f'y_vc{i}', y, 'mm', 'position d\'une vis du couvercle, sur le milieu de la bande de la bride basse (calculée sur le contour)')

for i, a in enumerate((120, 150, 180, 210, 240, A_FL, -A_FL, 45, -45)):      # derrière chaque creux, la paroi s'épaissit vers l'intérieur
    x, y = VC[i]
    D(f'x_bv{i}', round(x - 4.5 * math.cos(a_c(a)), 2), 'mm', 'surépaisseur derrière le creux d\'une vis du couvercle : 4,5 mm vers l\'intérieur (calculée)')
    D(f'y_bv{i}', round(y - 4.5 * math.sin(a_c(a)), 2), 'mm', 'surépaisseur derrière le creux d\'une vis du couvercle : 4,5 mm vers l\'intérieur (calculée)')

# ----------------------------------------------------------------------------------------------------------------------
# Constructions
# ----------------------------------------------------------------------------------------------------------------------


def tr(f, x=0, y=0, z=0):
    return {'transformer': {'forme': f, 'translation': [x, y, z]}}


def cyl(r, z0, z1, x=0, y=0):
    return {'cylindre': {'r': r, 'z': [z0, z1], 'centre': [x, y]}}


def rev(prof, x=0, y=0):
    f = {'revolution': {'profil': prof}}
    return tr(f, x, y) if (x != 0 or y != 0) else f


def anneau(ri, ro, z0, z1, x=0, y=0):
    return rev([[ri, z0], [ro, z0], [ro, z1], [ri, z1]], x, y)


def rondelle(ri, ro, z0, e, x, y):
    """Rondelle plate chanfreinée (ISO 7090) : arête extérieure du dessus abattue."""
    return rev([[ri, z0], [ro, z0], [ro, f'{z0} + {e} / 2'], [f'{ro} - {e} / 2', f'{z0} + {e}'], [ri, f'{z0} + {e}']], x, y)


def contour_hull(dr, dz=0):
    """Enveloppe du carter (cercle de sortie + deux coins arrondis côté moteur), agrandie de dr, resserrée si dr < 0."""
    return {'entoure': {'cercles': [[0, 0, f'R_o + {dr}'], ['x_c', 'y_c', f'r_c + {dr}'], ['x_c', '-y_c', f'r_c + {dr}']]}}


def prisme(contours, z0, z1):
    return {'prisme': {'contours': contours, 'couches': [{'z': z0}, {'z': z1}]}}


def dents(N, m, z0, z1, phase, jeu, x=0, jante=None, c='c_d1'):
    """Denture droite à développante, bouts de dents chanfreinés de c (le chanfrein suit la dent, du pied au sommet)."""
    cs = [{'developpante': {'N': N, 'm': m, 'phase': phase, 'jeu': jeu, 'alpha': 'alpha_p', 'nf': 2}}]
    if jante is not None:
        cs.append({'cercle': {'r': jante}})
    ch = {'c': c, 'rin': f'{m} * ({N} / 2 - 1 - 1 / 2 / 2)', 'rout': f'{m} * ({N} / 2 + 1)'}
    return tr({'prisme': {'contours': cs, 'couches': [{'z': z0, 'chanfrein_radial': ch}, {'z': f'{z0} + {c}'}, {'z': f'{z1} - {c}'}, {'z': z1, 'chanfrein_radial': ch}]}}, x)


def rond(profil):
    """Révolution à 120 côtés : la bride de sortie se voit de près, carter fermé."""
    f = rev(profil)
    f['revolution']['segments'] = 120
    return f


def quart(z, dr, r, sens):
    """Quart de rond d'un corps de fonderie, couches [z, dr] de bas en haut : « tete » (arête du dessus ronde, sous z), « base » (arête du dessous, sur z),
    « pied » (congé qui remonte de z vers la paroi)."""
    a = [f'radians({ent(i)} * a_q)' for i in range(0, 7, 2 if r == 'r_cv1' else 1)]                       # petit rayon : trois facettes suffisent
    if sens == 'tete':
        return [[f'{z} - {r} + {r} * sin({t})', f'{dr} - {r} + {r} * cos({t})'] for t in a]
    if sens == 'base':
        return [[f'{z} + {r} - {r} * cos({t})', f'{dr} - {r} + {r} * sin({t})'] for t in a]
    return [[f'{z} + {r} - {r} * cos({t})', f'{dr} + {r} - {r} * sin({t})'] for t in a]


def galbe(couches):
    """Enveloppe du carter (contour_hull) de rayon variable avec la hauteur : dépouille, congés, arêtes rondes d'une pièce coulée."""
    return {'galbe': {'cercles': [[0, 0, 'R_o'], ['x_c', 'y_c', 'r_c'], ['x_c', '-y_c', 'r_c']], 'couches': couches}}


def levre(nom, ri, ro, z0, z1, role, eclate, x=0, source='joint à lèvre en nitrile, armature noyée (proportions de la forme courante, ISO 6194)'):
    """Joint à lèvre et son ressort torique. L'huile est du côté z0 : le U s'y ouvre ; la lèvre anti-poussière est contre z1."""
    s, w = f'({ro} - {ri})', f'({z1} - {z0})'
    r = lambda k: f'{ri} + ({k}) * {s}'
    z = lambda k: f'{z0} + ({k}) * {w}'
    profil = [[r('1 - 2 * k_l1'), z0], [ro, z0, {'chanfrein': f'k_l1 / 2 * {s}'}], [ro, z1, {'chanfrein': f'k_l1 / 2 * {s}'}], [r('k_l1'), z1], [ri, z('1 - k_l1')], [r('k_l1'), z('1 - 2 * k_l1')],
              [ri, z('k_l3')], [r('k_l1'), z('k_l1')], [r('k_l2'), z('k_l1')], [r('k_l2 - k_rs / 2'), z('k_l3')], [r('k_l2'), z('1 - 2 * k_l1')], [r('1 - 2 * k_l1'), z('1 - 2 * k_l1')]]
    commun = {'groupe': 'bloc', 'animation': 'fixe', 'eclate': [eclate], 'fiche': 'abb_joint', 'carter': False}
    return [{'nom': nom, 'matiere': 'caoutchouc', 'matiere_source': source if isinstance(source, dict) else {'deduite': source}, 'role': role, **commun, 'construction': [rev(profil, x)]},
            {'nom': nom + '_ressort', 'matiere': 'acier', 'matiere_source': {'deduite': 'ressort torique en acier, forme courante des joints à lèvre'}, 'role': 'ressort torique du joint à lèvre : il serre la lèvre sur l\'arbre',
             **commun, 'detail': True, 'construction': [tr({'tore': {'R': r('k_l2 + k_rs / 2'), 'r': f'k_rs * {s}', 'z': z('k_l3'), 'segments_section': 8}}, x)]}]


def rect(cx, hx, hy, rond):
    return {'polygone': [[f'{cx} - ({hx})', f'-({hy})', {'conge': rond}], [f'{cx} + ({hx})', f'-({hy})', {'conge': rond}],
                         [f'{cx} + ({hx})', f'({hy})', {'conge': rond}], [f'{cx} - ({hx})', f'({hy})', {'conge': rond}]]}


def embase(a, b, ac, bc, hc, y):
    """Embase de connecteur sur la face +x du bloc arrière : platine a × b × h_cn (a le long des axes du bloc, b en travers), corps ac × bc
    de hc au-dessus ; construite le long de z local puis couchée vers +x (rotation de 90° autour de y : z local → x, x local → −z)."""
    pose = {'rotation': [{'axe': 'y', 'angle': 90}], 'translation': ['xM + s_mx / 2 + dx_cr', y, 'z_cn']}
    return [{'transformer': {'forme': prisme([rect(0, f'{a} / 2', f'{b} / 2', 'r_cnp')], 0, 'h_cn')} | pose},
            {'transformer': {'forme': prisme([rect(0, f'{ac} / 2', f'{bc} / 2', 'r_cnc')], 'h_cn', f'h_cn + {hc}')} | pose}]


def alveole(a, b, h, y, prof='p_pe'):
    """Alvéole d'une embase : creux de a × b (bords du corps moins sa paroi), depuis le dessus du corps de hauteur h."""
    pose = {'rotation': [{'axe': 'y', 'angle': 90}], 'translation': ['xM + s_mx / 2 + dx_cr', y, 'z_cn']}
    return {'transformer': {'forme': prisme([rect(0, f'{a} / 2 - e_pe', f'{b} / 2 - e_pe', 'r_cnp')], f'h_cn + {h} - {prof}', f'h_cn + {h} + 1')} | pose}


def couche(formes, y, dx='0'):
    """Formes construites le long de z local, posées sur la face +x du bloc arrière, au centre d'une embase."""
    return {'transformer': {'forme': {'fusion': formes}, 'rotation': [{'axe': 'y', 'angle': 90}], 'translation': [f'xM + s_mx / 2 + dx_cr + {dx}', y, 'z_cn']}}


def ergots(b, h, y):
    """Ergots du verrouillage, sur les deux grands côtés du corps."""
    z = [f'h_cn + {h} / 2 - h_cl / 2', f'h_cn + {h} / 2 + h_cl / 2']
    return [couche([{'boite': {'x': ['-l_erg / 2', 'l_erg / 2'], 'y': [f'{s} * {b} / 2 - h_cl / 2', f'{s} * {b} / 2 + h_cl / 2'], 'z': z}}], y) for s in (-1, 1)]


def isolant(a, b, h, y, cloisons):
    """Isolant moulé d'une embase : fond de l'alvéole, cloisons entre les contacts, nervure de détrompage sur un seul côté."""
    f = f'h_cn + {h} - p_pe'
    ia, ib = f'{a} / 2 - e_pe - j_fb', f'{b} / 2 - e_pe - j_fb'
    formes = [prisme([rect(0, ia, ib, 'r_cnp - j_fb')], f'{f} + e_vi / 2', f'{f} + e_iso_cn')]
    formes += [{'boite': {'x': [f'{x} - h_cl / 2 / 2', f'{x} + h_cl / 2 / 2'], 'y': [f'-({ib})', ib], 'z': [f'{f} + e_iso_cn + e_vi / 2', f'{f} + p_pe - 1']}} for x in cloisons]
    formes.append({'boite': {'x': [f'{ia} - h_cl', ia], 'y': ['-h_cl / 2', 'h_cl / 2'], 'z': [f'{f} + e_iso_cn + e_vi / 2', f'{f} + p_pe - 1 / 2']}})
    return couche(formes, y)


def broches(r, h, y, places):
    """Broches d'une embase, couchées vers +x ; places : [le long des axes du bloc, en travers]."""
    return [{'transformer': {'forme': {'cylindre': {'r': r, 'z': [f'h_cn + {h} - p_pe', f'h_cn + {h} - 1'], 'segments': 8}},
                             'rotation': [{'axe': 'y', 'angle': 90}], 'translation': ['xM + s_mx / 2 + dx_cr', f'{y} + {b}', f'z_cn + {a}']}} for a, b in places]


def encoche_stator(jeu='0'):
    """Une encoche (contour par rapport à l'axe du moteur), dents à flancs parallèles et becs ; jeu : encoche élargie d'autant (isolants)."""
    arc = lambda r, de, a: {'arc': {'centre': [0, 0], 'rayon': r, 'de': de, 'a': a, 'pas': 5}}
    w = f'(w_dm / 2 - {jeu})'
    flanc = lambda t, sg: [f'({t}) * cos(radians(tau_em)) + {w} * sin(radians(tau_em))', f'{sg}(({t}) * sin(radians(tau_em)) - {w} * cos(radians(tau_em)))']
    th = 'degrees(asin(b_om / 2 / r_st_i))'
    return [arc('r_st_i', f'-2 * tau_em + {th}', f'-({th})'), ['r_bm', '-b_om / 2'], flanc('r_bm + h_cm', '-'), flanc('t_fm', '-'), arc('r_fm', '-th_fm', 'th_fm'),
            flanc('t_fm', ''), flanc('r_bm + h_cm', ''), ['r_bm', 'b_om / 2']]


def tuiles(decalage):
    """Un aimant sur deux : n_pm tuiles entre le noyau du rotor et l'entrefer."""
    arc = lambda r, de, a: {'arc': {'centre': [0, 0], 'rayon': r, 'de': de, 'a': a, 'pas': 6}}
    pts = [arc('r_ai', '-a_am / 2', 'a_am / 2'), ['(r_ai - e_am) * cos(radians(a_am / 2))', '(r_ai - e_am) * sin(radians(a_am / 2))'], arc('r_ai - e_am', 'a_am / 2', '-a_am / 2')]
    return tr({'motif': {'forme': prisme([{'polygone': pts}], 'z_st0', 'z_st0 + L_st'), 'nombre': 'n_pm', 'depart': decalage}}, 'xM')


def corps_moteur():
    """Section du corps du moteur, autour de son axe : carré aux quatre angles rentrants, où passent les vis de la bride (fig. 541 et 616)."""
    h, n = 's_my / 2', 's_my / 2 - n_cm'
    return {'repete': {'motif': [[h, n, {'conge': 'r_cm'}], [n, n, {'conge': 'r_ncm'}], [n, h, {'conge': 'r_cm'}]], 'nombre': '2 * 2'}}


def corps_arriere(t='0', r='r_cm'):
    """Section du bloc arrière, autour de l'axe du moteur, rentrée de t : le corps, avancé de dx_cr vers les connecteurs et à pans coupés de ce côté."""
    h, n, x1, k = f's_my / 2 - {t}', f's_my / 2 - n_cm - {t}', f's_mx / 2 + dx_cr - {t}', f'c_cr + {t} * (sqrt(2) - 2)'
    o = [{'conge': r}]
    return {'polygone': [[x1, f'-({h}) + {k}'] + o, [x1, f'{h} - ({k})'] + o, [f'{x1} - ({k})', h] + o, [f'-({n})', h] + o, [f'-({n})', n] + o, [f'-({h})', n] + o, [f'-({h})', f'-({n})'] + o, [f'-({n})', f'-({n})'] + o,
                         [f'-({n})', f'-({h})'] + o, [f'{x1} - ({k})', f'-({h})'] + o]}


def encoche_capteur():
    """Une dent du stator du capteur et la moitié de ses deux encoches, en contour intérieur répété Z_cp fois."""
    t, rb, rf = '180 / Z_cp', 'r_cp0 + h_ccp', 'r_cp1 - e_ccp'
    arc = lambda r, de, a: {'arc': {'centre': [0, 0], 'rayon': r, 'de': de, 'a': a, 'pas': 2}}
    b, f = 'degrees(asin(b_ocp / 2 / r_cp0))', f'degrees(asin(w_dcp / 2 / ({rf})))'
    b1, d1 = f'degrees(asin(b_ocp / 2 / ({rb})))', f'degrees(asin(w_dcp / 2 / ({rb})))'
    pol = lambda r, a: [f'({r}) * cos(radians({a}))', f'({r}) * sin(radians({a}))']
    return [arc('r_cp0', f'-({t}) + {b}', f'{t} - {b}'), pol(rb, f'{t} - {b1}'), pol(rb, d1), arc(rf, f, f'2 * {t} - {f}'), pol(rb, f'2 * {t} - {d1}'), pol(rb, f'{t} + {b1}')]


def pans(cx, h):
    """Carré de la bride du moteur de demi-côté h, pans coupés de ch_b."""
    c = 'ch_b'
    return {'polygone': [[f'{cx} - {h} + {c}', f'-{h}'], [f'{cx} + {h} - {c}', f'-{h}'], [f'{cx} + {h}', f'-{h} + {c}'],
                         [f'{cx} + {h}', f'{h} - {c}'], [f'{cx} + {h} - {c}', f'{h}'], [f'{cx} - {h} + {c}', f'{h}'],
                         [f'{cx} - {h}', f'{h} - {c}'], [f'{cx} - {h}', f'-{h} + {c}']]}


def fiche():
    # ------------------------------------------------------------------------------------------------------------------
    # Carter (fonte)
    # ------------------------------------------------------------------------------------------------------------------
    carter_percer = [
        prisme([contour_hull('-t_w')], 'e_cv - 1', 'z_ti'),                                     # cavité
        cyl('R_bor + j_sr', 'z_ti - 1', 'z_bo + 1'),                                            # alésage du bossage de sortie
        cyl('R_bir + j_sr', 'z_hb - 1', 'z_p - e_bi + j_sr', 'xI'),                                      # alésage du bossage intermédiaire (borgne)
        cyl('r_bi2 + j_sr', 'z_p - p_bi2', 'z_p + 1', 'xI'),                                      # logement du bouchon noir, au-dessus de cet arbre
        cyl('D_c / 2 + jeu_c', 'z_ti - 1', 'z_p + 1', 'xM'),                                      # alésage du centrage moteur
        {'transformer': {'forme': rev([['D_oj / 2 - jeu_g', 'z_p - d_oj'], ['D_oj / 2 + d_oj + jeu_g', 'z_p - d_oj'],
                                       ['D_oj / 2 + d_oj + jeu_g', 'z_p + 1'], ['D_oj / 2 - jeu_g', 'z_p + 1']]), 'translation': ['xM', 0, 0]}},
    ]
    # taraudages M6 des trois vis du moteur
    for sx, sy in (('x_mt', 'x_mt'), ('-x_mt', 'x_mt'), ('x_mt', '-x_mt')):
        carter_percer.append({'taraudage': {'M': 'M_vm', 'z': ['z_ti - 1', 'z_p + 1'], 'centre': [f'xM + {sx}', sy]}})
    # passages des vis du couvercle
    for i in range(len(VC)):
        carter_percer.append({'trou': {'d': 'd_vc', 'z': ['e_cv - 1', 'z_fb + 1'], 'centre': [f'x_vc{i}', f'y_vc{i}']}})
    # bouchons : remplissage (paroi haute), niveau et vidange (paroi cylindrique)
    carter_percer.append({'taraudage': {'M': 'M_pl', 'z': ['z_ti - 1', 'z_p + 1'],
                                        'centre': ['r_pl_remp * cos(radians(a_pl_remp))', 'r_pl_remp * sin(radians(a_pl_remp))']}})
    radial = lambda f, ang, z: {'transformer': {'forme': f, 'rotation': [{'axe': 'y', 'angle': 90}, {'axe': 'z', 'angle': ang}], 'translation': [0, 0, z]}}
    for ang, zz in (('a_pl_niv', 'z_pl_niv'), ('a_pl_vid', 'z_pl_vid')):
        carter_percer.append(radial({'taraudage': {'M': 'M_pl', 'z': ['R_o - t_w - 1', 'R_o + r_cv1']}}, ang, zz))
    nervure = {'prisme': {'axe': 'y', 'contours': [{'polygone': [['R_bo - 2', 'z_p - 1'], ['r_nv', 'z_p - 1'], ['r_nv', 'z_p + 1'], ['R_bo + 1', 'z_p + h_nv'], ['R_bo - 2', 'z_p + h_nv']]}],
                          'couches': [{'z': '-t_nv / 2'}, {'z': 't_nv / 2'}]}}
    carter = {
        'nom': 'carter', 'groupe': 'bloc', 'matiere': 'fonte',
        'matiere_source': {'source': A, 'ou': 'p. 254 : carters de réducteur en fonte (fonte ou fonte GS ; la teinte brute est déduite : bloc non peint sur la fig. 616)'},
        'role': 'carter du réducteur : fonte de {t_w} mm, bain d\'huile, bossage de sortie de φ {2 * R_bo}, plage de la bride du moteur à {z_p} mm',
        'animation': 'fixe', 'eclate': [1.4], 'fiche': 'abb_carter', 'carter': True,
        'construction': [
            # peau de fonderie : bride basse, congé, paroi en dépouille de part et d'autre du joint de moule, arête du dessus ronde
            galbe([['e_cv + j_sr', 'e_f']] + quart('z_fb', 'e_f', 'r_cv1', 'tete') + quart('z_fb', '-dp_f', 'r_cg', 'pied')
                  + [['z_jm - l_jm', '0'], ['z_jm', 'h_jm'], ['z_jm + l_jm', '0']] + quart('z_p', '-dp_f', 'r_ar', 'tete')),
            {'unir': [rev([[0, 'z_p - 1'], ['R_bo + r_cg + 1', 'z_p - 1'], ['R_bo + r_cg + 1', 'z_p'], ['R_bo', 'z_p', {'conge': 'r_cg'}], ['R_bo', 'z_bo', {'conge': 'r_cv1'}], [0, 'z_bo']])]
                     + [{'transformer': {'forme': nervure, 'rotation': [{'axe': 'z', 'angle': a}]}} for a in ('180 - a_nv', 180, '180 + a_nv')]
                     + [radial(cyl('r_bp', 'R_o - t_w / 2', f'R_o + {s}'), a, z) for a, z, s in (('a_pl_niv', 'z_pl_niv', 'r_cv1'), ('a_pl_vid', 'z_pl_vid', 'r_cv1'))]},
            {'percer': [carter_percer[0]]},                                       # cavité
            {'unir': [cyl('R_bi', 'z_hb', 'z_ti + 1', 'xI')]                        # bossage pendu de l'arbre intermédiaire
                     + [cyl('r_bvc', 'e_cv + j_sr', 'z_ti + 1', f'x_bv{i}', f'y_bv{i}') for i in range(len(VC))]},          # surépaisseurs derrière les creux des vis du couvercle
            {'percer': carter_percer[1:] + [cyl('r_crx', 'z_fb', 'z_p + 1', f'x_vc{i}', f'y_vc{i}') for i in range(len(VC))]},
        ]}
    marquage = {'nom': 'carter_marquage', 'groupe': 'bloc', 'matiere': 'fonte', 'matiere_source': carter['matiere_source'],
                'role': 'marquage venu de fonderie sur le flanc du carter : ABB et la référence du bloc, 3HAC028017-001 (place et caractères déduits)',
                'animation': 'fixe', 'eclate': [1.4], 'fiche': 'abb_carter', 'carter': True, 'detail': True,
                'construction': [{'transformer': {'forme': {'texte': {'t': 'ABB  3HAC028017-001', 'h': 'h_mrq', 'z': ['-2 * dp_f', 'e_mrq - dp_f / 2'], 'centre': [0, 0], 'largeur': 'L_mrq'}},
                                                  'rotation': [{'axe': 'x', 'angle': 90}, {'axe': 'z', 'angle': 'a_fl'}],
                                                  'translation': ['R_o * sin(radians(a_fl)) + l_fl * cos(radians(a_fl))', '-R_o * cos(radians(a_fl)) + l_fl * sin(radians(a_fl))', 'z_jm + (z_p - z_jm) / 2 - r_cv1']}}]}
    cap_inter = {'nom': 'bouchon_inter', 'groupe': 'bloc', 'matiere': 'caoutchouc', 'matiere_source': {'source': A, 'ou': 'fig. 616 : disque noir au-dessus de l\'arbre intermédiaire ; matière déduite'},
                 'role': 'bouchon noir qui ferme le logement de l\'arbre intermédiaire, sur le dessus du carter', 'animation': 'fixe', 'eclate': [2.0], 'fiche': 'abb_bouchons', 'carter': False,
                 'construction': [rev([[0, 'z_p - p_bi2 + j_sr'], ['r_bi2', 'z_p - p_bi2 + j_sr'], ['r_bi2', 'z_p - p_bi2 + e_bi2', {'conge': 'c_mo'}], ['r_bi2 - 2 * r_cv1 - c_mo', 'z_p - p_bi2 + e_bi2'],
                                       ['r_bi2 - 2 * r_cv1 - 2 * c_mo', 'z_p - p_bi2 + e_bi2 - c_mo'], [0, 'z_p - p_bi2 + e_bi2 - c_mo']], 'xI')]}

    # ------------------------------------------------------------------------------------------------------------------
    # Couvercle (fonte) : plaque du pied, oreilles de fixation, bossages des roulements inférieurs
    # ------------------------------------------------------------------------------------------------------------------
    lugs = [('0', 'y_lug1'), ('0', '-y_lug1'), ('x_lug2', 'y_lug2'), ('x_lug2', '-y_lug2')]
    cover_percer = [cyl('R_bor + j_sr', 'z_pk0 - j_sr', 'z_bos + 1'), cyl('R_bir + j_sr', 'z_pk0 - j_sr', 'z_bos + 1', 'xI')]
    cover_percer += [{'trou': {'d': 'd_fix', 'z': ['-1', 'e_cv + 1'], 'centre': [x, y]}} for x, y in lugs]
    for i in range(len(VC)):
        cover_percer.append({'taraudage': {'M': 'M_vc', 'z': ['-1', 'e_cv + 1'], 'centre': [f'x_vc{i}', f'y_vc{i}']}})
    couvercle = {
        'nom': 'couvercle', 'groupe': 'bloc', 'matiere': 'fonte',
        'matiere_source': {'source': A, 'ou': 'p. 254 : carters de réducteur en fonte ; plaque du pied : fig. 616'},
        'role': 'couvercle du carter : plaque de {e_cv} mm, appui contre la base du robot, {n_fix} oreilles pour les vis M{M_fix}, bossages des roulements',
        'animation': 'fixe', 'eclate': [-1.5], 'fiche': 'abb_couvercle', 'carter': True,
        'construction': [
            galbe(quart(0, 'e_f', 'r_cv1', 'base') + [['e_cv', 'e_f']]),
            # oreilles : arrondies autour de la vis, élargies jusqu'au contour (une oreille ronde seule ne toucherait la plaque que sur 3 mm)
            {'unir': [prisme([{'entoure': {'cercles': [[x, y, 'r_lug'], [x, f'{y[:-len(y.lstrip("-"))]}({y.lstrip("-")} - 2 * dy_lug - r_lug)', 'r_lug + dy_lug']]}}], 0, 'e_cv') for x, y in lugs] + [cyl('R_bo - 2', 'e_cv - 1', 'z_bos'),
                                                                        cyl('R_bic', 'e_cv - 1', 'z_bos', 'xI')]},
            {'percer': cover_percer},
        ]}

    # ------------------------------------------------------------------------------------------------------------------
    # Fixations
    # ------------------------------------------------------------------------------------------------------------------
    vis_cov = {'nom': 'vis_couvercle', 'groupe': 'bloc', 'matiere': 'acier_brunit',
               'matiere_source': {'deduite': 'vis CHC en acier noirci (ISO 4762, classe 12.9, finition non publiée)'},
               'role': '{9} vis CHC M{M_vc}×{L_vc} : assemblent le carter et le couvercle (positions déduites, têtes visibles sur le pourtour du pied, fig. 616)',
               'animation': 'fixe', 'eclate': [3.0], 'fiche': 'abb_vis', 'carter': False,
               'construction': [{'vis_iso4762': {'d': 'M_vc', 'L': 'L_vc', 'z_appui': 'z_fb', 'sens': -1, 'segments': 9, 'classe': '12.9',
                                                 'centres': [[f'x_vc{i}', f'y_vc{i}'] for i in range(len(VC))]}}]}
    vis_fix = {'nom': 'vis_fixation', 'groupe': 'bloc', 'matiere': 'acier_brunit',
               'matiere_source': {'source': A, 'ou': '§ 4.3.10 p. 194-197 : vis CHC M10×30 (33 N·m) ; noircie : déduit'},
               'role': '{n_fix} vis CHC M{M_fix}×{L_fix} qui fixent le bloc sur la base du robot, serrées à 33 N·m',
               'animation': 'fixe', 'eclate': [2.0], 'fiche': 'abb_vis', 'carter': False,
               'construction': [{'vis_iso4762': {'d': 'M_fix', 'L': 'L_fix', 'z_appui': 'e_cv + e_wf', 'sens': -1, 'segments': 8, 'classe': '8.8',
                                                 'centres': [[x, y] for x, y in lugs]}}]}
    rond_fix = {'nom': 'rondelles_fixation', 'groupe': 'bloc', 'matiere': 'acier',
                'matiere_source': {'source': A, 'ou': '§ 4.3.10 : rondelle 16,5 × 20 × 2 (A3F) ; extérieur 20 et épaisseur 2 retenus'},
                'role': '{n_fix} rondelles de φ {D_wf} sous les têtes M{M_fix}',
                'animation': 'fixe', 'eclate': [1.0], 'fiche': 'abb_vis', 'carter': False,
                'construction': [{'fusion': [rondelle('d_wf / 2', 'D_wf / 2', 'e_cv', 'e_wf', x, y) for x, y in lugs]}]}
    mpos = [('x_mt', 'x_mt'), ('-x_mt', 'x_mt'), ('x_mt', '-x_mt')]
    vis_mot = {'nom': 'vis_moteur', 'groupe': 'bloc', 'matiere': 'acier_brunit',
               'matiere_source': {'source': A, 'ou': '§ 4.3.12 repère C : vis M6×20, qualité 8.8 (Gleitmo 605) ; noircie : déduit'},
               'role': '{n_vm} vis M{M_vm}×{L_vm} (Gleitmo 605) qui tiennent la bride du moteur sur le carter',
               'animation': 'fixe', 'eclate': [3.5], 'fiche': 'abb_vis', 'carter': False,
               'construction': [{'vis_iso4762': {'d': 'M_vm', 'L': 'L_vm', 'z_appui': 'z_p + e_b + e_wm', 'sens': -1, 'segments': 9, 'classe': '8.8',
                                                 'centres': [[f'xM + {x}', y] for x, y in mpos]}}]}
    rond_mot = {'nom': 'rondelles_moteur', 'groupe': 'bloc', 'matiere': 'acier',
                'matiere_source': {'source': A, 'ou': '§ 4.3.12 repère D : rondelle 6,4 × 12 × 1,6 (A2F)'},
                'role': '{n_vm} rondelles 6,4 × 12 × 1,6 sous les vis du moteur',
                'animation': 'fixe', 'eclate': [2.5], 'fiche': 'abb_vis', 'carter': False,
                'construction': [{'fusion': [rondelle('d_wm / 2', 'D_wm / 2', 'z_p + e_b', 'e_wm', f'xM + {x}', y) for x, y in mpos]}]}
    joint = {'nom': 'joint_torique', 'groupe': 'bloc', 'matiere': 'caoutchouc',
             'matiere_source': {'source': A, 'ou': '§ 4.3.12 repère E : joint torique 67,5 × 3,0 en nitrile (3HAB3772-22)'},
             'role': 'joint torique {D_oj} × {d_oj} entre la bride du moteur et le carter : étanchéité du bain d\'huile',
             'animation': 'fixe', 'eclate': [1.5], 'fiche': 'abb_joint', 'carter': False,
             'construction': [{'transformer': {'forme': {'tore': {'R': 'D_oj / 2 + d_oj / 2', 'r': 'd_oj / 2', 'z': 'z_p - d_oj / 2'}},
                                               'translation': ['xM', 0, 0]}}]}

    def pose_b(f, ang, rayon, z, couche):
        """Un bouchon à sa place : couché le long d'un rayon du carter, ou debout sur la plage haute."""
        lieu = [f'({rayon}) * cos(radians({ang}))', f'({rayon}) * sin(radians({ang}))', z]
        return {'transformer': {'forme': f, **({'rotation': [{'axe': 'y', 'angle': 90}, {'axe': 'z', 'angle': ang}]} if couche else {}), 'translation': lieu}}
    lieux = [('a_pl_remp', 'r_pl_remp', 'z_p', False), ('a_pl_niv', 'R_o + r_cv1', 'z_pl_niv', True), ('a_pl_vid', 'R_o + r_cv1', 'z_pl_vid', True)]
    tete_b = rev([[0, '-l_pl / 2'], ['M_pl / 2 - r_cv1', '-l_pl / 2'], ['M_pl / 2 - r_cv1', 'e_jpl'], ['D_cpl / 2', 'e_jpl', {'chanfrein': 'c_mo / 2'}], ['D_cpl / 2', 'e_jpl + h_cpl', {'chanfrein': 'c_mo'}], [0, 'e_jpl + h_cpl']])
    bouchons = {'nom': 'bouchons', 'groupe': 'bloc', 'matiere': 'acier',
                'matiere_source': {'source': A0, 'ou': 'p. 204 : bouchon magnétique 2522122-1 (9 pour 3 blocs) ; acier : déduit'},
                'role': 'trois bouchons magnétiques M{M_pl} à six pans creux (fig. 541, repères F, G et H) : remplissage, niveau et vidange du bain d\'huile (couple de 10 à 12 N·m)',
                'animation': 'fixe', 'eclate': [2.5], 'fiche': 'abb_bouchons', 'carter': False,
                'construction': [{'fusion': [pose_b(tete_b, *l) for l in lieux]},
                                 {'percer': [pose_b({'hexagone': {'s': 's_pl', 'z': ['e_jpl + h_cpl - h_pl', 'e_jpl + h_cpl + 1']}}, *l) for l in lieux]}]}
    joints_b = {'nom': 'bouchons_joints', 'groupe': 'bloc', 'matiere': 'cuivre', 'matiere_source': {'source': A, 'ou': 'fig. 616 : bague sous la tête du bouchon, en rouge ; cuivre : déduit'},
                'role': 'bagues d\'étanchéité écrasées sous la tête des bouchons', 'animation': 'fixe', 'eclate': [2.2], 'fiche': 'abb_bouchons', 'carter': False,
                'construction': [{'fusion': [pose_b(rev([['M_pl / 2 + j_sr', 0], ['D_cpl / 2 - c_mo', 0, {'chanfrein': 'e_jpl / 2 / 2'}], ['D_cpl / 2 - c_mo', 'e_jpl - j_sr', {'chanfrein': 'e_jpl / 2 / 2'}], ['M_pl / 2 + j_sr', 'e_jpl - j_sr']]), *l) for l in lieux]}]}
    filets_b = {'nom': 'bouchons_filets', 'groupe': 'bloc', 'matiere': 'acier', 'matiere_source': bouchons['matiere_source'], 'role': 'filet des bouchons et aimant à leur bout, qui retient la limaille',
                'animation': 'fixe', 'eclate': [2.5], 'fiche': 'abb_bouchons', 'carter': False, 'detail': True,
                'construction': [{'fusion': [pose_b(f, *l) for l in lieux for f in ({'filetage': {'d': 'M_pl', 'z': ['-l_pl', '-c_mo'], 'segments': 12, 'filet': True}},
                                                                                    rev([[0, '-l_pl - l_apl'], ['d_apl / 2', '-l_pl - l_apl', {'chanfrein': 'c_mo / 2'}], ['d_apl / 2', '-l_pl - e_vi'], [0, '-l_pl - e_vi']]))]}]}

    # ------------------------------------------------------------------------------------------------------------------
    # Moteur
    # ------------------------------------------------------------------------------------------------------------------
    z_b1 = 'z_p + e_b'                                      # dessus de la bride
    z_cr0 = f'{z_b1} + L_cm'                                # bas du bloc arrière
    z_cr1 = f'{z_cr0} + L_cr'
    zfa = 'z_fr0 + e_fd'                                    # frein : dessus du disque
    zfe = f'{zfa} + e_fa + j_fr'                            # frein : face de l'électroaimant
    bride = {'nom': 'moteur_bride', 'groupe': 'bloc', 'matiere': 'alu_brut',
             'matiere_source': {'deduite': 'bride du moteur en aluminium brut (p. 254 : carters de moteur en aluminium) : la figure 616 la montre dans la couleur de mise en valeur de l\'ABB (orange), pas dans celle du métal'},
             'role': 'bride carrée de {c_b} mm du moteur (pans coupés, 4 trous φ {d_b}) et son centrage φ {D_c} qui entre dans le carter',
             'animation': 'fixe', 'eclate': [4.0], 'fiche': 'abb_moteur_carcasse', 'carter': False,
             'construction': [
                 prisme([pans('xM', 'c_b / 2')], 'z_p + j_sr', z_b1),
                 {'unir': [cyl('D_c / 2', 'z_sp', 'z_p + 1', 'xM')]},
                 {'percer': [cyl('r_ab', 'z_sp - 1', f'{z_b1} + 1', 'xM'), cyl('r_jm + j_sr', 'z_sp - 1', 'z_jm0 + w_jm + j_sr', 'xM'), cyl('D_rm / 2 + j_sr', 'z_rm0 - j_sr', f'{z_b1} + 1', 'xM')] +
                            [{'trou': {'d': 'd_b', 'z': ['z_p - 1', f'{z_b1} + 1'], 'centre': [f'xM + {sx}', sy]}}
                             for sx, sy in (('x_mt', 'x_mt'), ('-x_mt', 'x_mt'), ('x_mt', '-x_mt'), ('-x_mt', '-x_mt'))]},
             ]}
    corps = {'nom': 'moteur_corps', 'groupe': 'bloc', 'matiere': 'peinture_noire',
             'matiere_source': {'deduite': 'corps du moteur en aluminium (p. 254) sous peinture noire : l\'orange des figures de l\'ABB est leur couleur de mise en valeur, pas la peinture réelle (couleur non publiée)'},
             'role': 'carter du moteur en aluminium : section {s_mx} × {s_my} mm, alésé rond pour serrer les tôles (paroi de {t_m} mm au plus mince), longueur {L_cm} mm au-dessus de la bride',
             'animation': 'fixe', 'eclate': [5.5], 'fiche': 'abb_moteur_carcasse', 'carter': True,
             'construction': [tr(prisme([corps_moteur()], f'{z_b1} + j_sr', f'{z_cr0} - j_sr'), 'xM'),
                              {'percer': [cyl('r_st_e + j_sr', f'{z_b1} - 1', f'{z_cr0} + 1', 'xM')]}]}         # alésage rond : le corps serre les tôles
    vis_ca = [[f'xM + {x}', y] for x, y in (('x_ca1', 'y_ca1'), ('x_ca1', '-y_ca1'), ('-x_ca0', 'y_ca0'), ('-x_ca0', '-y_ca0'))]      # vis du capot, aux quatre angles
    ext_cr, int_cr = corps_arriere(), corps_arriere('t_m', 'r_cri')
    arriere = {'nom': 'moteur_arriere', 'groupe': 'bloc', 'matiere': 'peinture_noire',
               'matiere_source': {'deduite': 'corps du moteur en aluminium (p. 254) sous peinture noire : l\'orange des figures de l\'ABB est leur couleur de mise en valeur, pas la peinture réelle (couleur non publiée)'},
               'role': 'bloc arrière du moteur : frein de maintien et codeur, plus large que le corps de {dx_cr} mm du côté des connecteurs (forme déduite)',
               'animation': 'fixe', 'eclate': [8.0], 'fiche': 'abb_moteur_arriere', 'carter': True,
               'construction': [tr(prisme([ext_cr], z_cr0, f'{z_cr1} - t_m'), 'xM'),
                                {'percer': [tr(prisme([int_cr], f'{zfe} + L_fe', f'{z_cr1} + 1'), 'xM')]},          # la place des fils, ouverte vers le haut
                                {'unir': [cyl('r_bca', f'{zfe} + L_fe - 1', f'{z_cr1} - t_m', *c) for c in vis_ca]},          # bossages des vis du capot
                                {'percer': [cyl('r_fa + jeu_c', f'{z_cr0} + t_m', f'{zfe} + L_fe + 1', 'xM')]},      # logement rond du frein, fond de 4,5 mm
                                {'percer': [{'boite': {'x': ['xM + x_fph - 2 * r_fph', 'xM + x_fph + 2 * r_fph'], 'y': ['y_fph - 2 * p_fph', 'y_fph + 2 * p_fph'], 'z': [f'{z_cr0} - 1', 'z_cn + h_poc']}},      # passage des fils de phase, à côté du frein
                                            {'boite': {'x': ['xM + x_poc', 'xM + s_mx / 2 + dx_cr + 1'], 'y': ['y_mp - w_poc', 'y_mp + w_poc'], 'z': ['z_cn - h_poc', 'z_cn + h_poc']}},      # derrière les embases
                                            {'boite': {'x': ['xM + x_poc', 'xM + s_mx / 2 + dx_cr + 1'], 'y': ['y_fb - w_poc2', 'y_fb + w_poc2'], 'z': ['z_cn - h_poc / 2 - 1', 'z_cn + h_poc']}}]},
                                {'unir': [cyl('r_bam', f'{z_cr0} + t_m / 2', f'{z_cr0} + w_rm + 1', 'xM')]},      # bossage du roulement arrière
                                {'percer': [cyl('r_ab', f'{z_cr0} - 1', f'{z_cr0} + w_rm + 2', 'xM'),      # passage de l'arbre
                                            cyl('D_rm / 2 + j_sr', f'{z_cr0} - 1', f'{z_cr0} + w_rm + j_sr', 'xM')]
                                           + [{'trou': {'d': 'M_ca', 'z': [f'{z_cr1} - t_m - L_ca', f'{z_cr1} - t_m + 1'], 'centre': c, 'segments': 12}} for c in vis_ca]}]}
    capot = {'nom': 'moteur_capot', 'groupe': 'bloc', 'matiere': 'peinture_noire',
             'matiere_source': {'deduite': 'corps du moteur en aluminium (p. 254) sous peinture noire : l\'orange des figures de l\'ABB est leur couleur de mise en valeur, pas la peinture réelle (couleur non publiée)'},
             'role': 'capot arrière du moteur : ferme le bloc du frein et du codeur (forme déduite)',
             'animation': 'fixe', 'eclate': [12.0], 'fiche': 'abb_moteur_arriere', 'carter': True,
             'construction': [tr(prisme([ext_cr], f'{z_cr1} - t_m + j_sr', z_cr1), 'xM'),
                              {'percer': [{'trou': {'d': 'M_ca + 2 * jeu_c', 'z': [f'{z_cr1} - t_m - 1', z_cr1], 'centre': c, 'segments': 12}} for c in vis_ca]
                                         + [{'trou': {'d': '2 * M_ca', 'z': [f'{z_cr1} - h_lca', f'{z_cr1} + 1'], 'centre': c, 'segments': 20}} for c in vis_ca]}]}
    vis_capot = {'nom': 'moteur_vis_capot', 'groupe': 'bloc', 'matiere': 'acier_brunit',
                 'matiere_source': {'deduite': 'vis à six pans creux (ISO 4762), acier à l\'oxyde noir'},
                 'role': 'quatre vis M{M_ca} × {L_ca} du capot arrière du moteur (déduites)',
                 'animation': 'fixe', 'eclate': [13.5], 'fiche': 'abb_vis', 'carter': False,
                 'construction': [{'vis_iso4762': {'d': 'M_ca', 'L': 'L_ca', 'z_appui': f'{z_cr1} - h_lca', 'sens': -1, 'segments': 8, 'centres': vis_ca}}]}
    connecteurs = {'nom': 'moteur_connecteurs', 'groupe': 'bloc', 'matiere': 'alu_noir',
                   'matiere_source': {'deduite': 'embases de connecteurs en aluminium anodisé noir (forme et matière non publiées)'},
                   'role': 'embases des connecteurs de puissance (R3.MP) et de recopie (R3.FB), sur la face +x du bloc arrière (emplacement déduit)',
                   'animation': 'fixe', 'eclate': [10.0], 'fiche': 'abb_connecteur', 'carter': False,
                   'construction': [{'fusion': embase('a_mp', 'b_mp', 'a_mpc', 'b_mpc', 'h_mpc', 'y_mp') + ergots('b_mpc', 'h_mpc', 'y_mp')
                                     + embase('a_fb', 'b_fb', 'a_fbc', 'b_fbc', 'h_fbc', 'y_fb') + ergots('b_fbc', 'h_fbc', 'y_fb')},
                                    {'percer': [alveole('a_mpc', 'b_mpc', 'h_mpc', 'y_mp'), alveole('a_fbc', 'b_fbc', 'h_fbc', 'y_fb')]}]}
    k = lambda v, pas: f'({ent(abs(v))}) / 2 * {pas}' if v > 0 else f'-({ent(abs(v))}) / 2 * {pas}' if v else 0      # v demi-pas
    noir = 'polyamide noir chargé de verre (non publié)'
    vis_cn = [couche([{'transformer': {'forme': {'vis': {'d': M, 'L': 'L_vcn', 'filet': False, 'segments': 10}}, 'rotation': [{'axe': 'z', 'angle': g}, {'axe': 'x', 'angle': 180}], 'translation': [a, b, 'h_cn']}}
                      for a, b, g in P], y) for y, M, P in (
        ('y_mp', 'M_vmp', [(f'{sa}(a_mp / 2 - p_vmp)', f'{sb}(b_mp / 2 - p_vmp)', g) for sa, sb, g in (('', '', 0), ('-', '', 'tau_em'), ('', '-', '2 * tau_em'), ('-', '-', '-tau_em'))]),
        ('y_fb', 'M_vfb', [('(a_fb / 2 - p_vmp + jeu_c)', 0, 'tau_em'), ('-(a_fb / 2 - p_vmp + jeu_c)', 0, 0)]))]
    connec = [{'nom': 'moteur_connecteurs_isolant', 'groupe': 'bloc', 'matiere': 'puce', 'matiere_source': {'deduite': noir},
               'role': 'isolants des embases : cloisons entre les contacts de puissance, nervure de détrompage', 'animation': 'fixe', 'eclate': [10.0], 'fiche': 'abb_connecteur', 'carter': False, 'detail': True,
               'construction': [{'fusion': [isolant('a_mpc', 'b_mpc', 'h_mpc', 'y_mp', ('-p_br', 0, 'p_br')), isolant('a_fbc', 'b_fbc', 'h_fbc', 'y_fb', ())]}]},
              {'nom': 'moteur_connecteurs_vis', 'groupe': 'bloc', 'matiere': 'acier_brunit', 'matiere_source': {'deduite': 'vis à six pans creux (ISO 4762), acier à l\'oxyde noir'},
               'role': 'vis des embases des connecteurs', 'animation': 'fixe', 'eclate': [10.0], 'fiche': 'abb_vis', 'carter': False, 'detail': True, 'construction': [{'fusion': vis_cn}]},
              {'nom': 'moteur_reperes', 'groupe': 'bloc', 'matiere': 'serigraphie', 'matiere_source': {'source': A, 'ou': 'p. 225 : connecteurs R3.MP (puissance) et R3.FB (recopie) ; marquage blanc : déduit'},
               'role': 'repères des connecteurs : R3.MP et R3.FB', 'animation': 'fixe', 'eclate': [8.0], 'fiche': 'abb_moteur_arriere', 'carter': True, 'detail': True,
               'construction': [{'fusion': [couche([{'texte': {'t': t, 'h': 'h_t_cn', 'z': [0, 'e_tx'], 'centre': [0, f'{b} / 2 + h_t_cn']}}], y) for t, b, y in (('R3.MP', 'b_mp', 'y_mp'), ('R3.FB', 'b_fb', 'y_fb'))]}]}]
    # plaque signalétique, sur la face +y du corps : le texte se lit depuis le côté des connecteurs
    sur_y = lambda f: {'transformer': {'forme': f, 'rotation': [{'axe': 'x', 'angle': -90}, {'axe': 'y', 'angle': 90}], 'translation': ['xM', 's_my / 2', f'{z_cr0} - L_pm / 2 - p_rn / 2']}}
    ligne = lambda t, h, y, **k: {'texte': {'t': t, 'h': h, 'z': ['e_pm', 'e_pm + e_tx'], 'place': ['p_rn / 2 - L_pm / 2', y], **k}}
    barre = lambda x0, x1, y0, y1: {'boite': {'x': [x0, x1], 'y': [y0, y1], 'z': ['e_pm', 'e_pm + e_tx']}}
    plaque_src = {'source': A, 'ou': 'p. 204 : « Motor with pinion ax1-3 » 3HAC023938-001 ; mise en page déduite'}
    plaque_m = [{'nom': 'moteur_plaque', 'groupe': 'bloc', 'matiere': 'plastique', 'matiere_source': plaque_src, 'role': 'plaque signalétique du moteur : étiquette imprimée, collée', 'animation': 'fixe', 'eclate': [5.5],
                 'fiche': 'abb_moteur_carcasse', 'carter': True, 'detail': True, 'construction': [sur_y(prisme([rect(0, 'L_pm / 2', 'l_pm / 2', 'r_cnc')], 0, 'e_pm'))]},
                {'nom': 'moteur_plaque_texte', 'groupe': 'bloc', 'matiere': 'encre', 'matiere_source': plaque_src, 'role': 'plaque signalétique : ABB, servomoteur 3HAC023938-001, IRB 360 axes 1 à 3',
                 'animation': 'fixe', 'eclate': [5.5], 'fiche': 'abb_moteur_carcasse', 'carter': True, 'detail': True,
                 'construction': [sur_y({'fusion': [ligne('ABB', 'h_p1', 'h_p1 + h_p2'), ligne('AC SERVO MOTOR WITH PINION', 'h_p2', 'h_p2 + 1', largeur='L_pm - p_rn'), ligne('ART. NO.  3HAC023938-001', 'h_p2', '-h_p2'),
                                                    ligne('IRB 360   AXIS 1-3', 'h_p2', '-2 * h_p2 - 2')]
                                  + [barre('p_rn / 2 - L_pm / 2', 'L_pm / 2 - p_rn / 2', y, f'{y} + w_fl') for y in ('0', '-2 * h_p2 + 1 / 2')]})]}]
    queues_p = [('y_mp', f'z_cn + {k(i, "p_br")}', 'r_br + 2 * j_fb') for i in (-3, -1, 1, 3)]
    queues_c = [(f'y_fb + {k(j, "p_brc")}', f'z_cn + {k(i, "p_brc")}', 'r_brc + j_fb') for i in (-4, -2, 0, 2, 4) for j in (-1, 1)]
    broche = {'nom': 'moteur_broches', 'groupe': 'bloc', 'matiere': 'laiton',
              'matiere_source': {'deduite': 'contacts en laiton (implantation non publiée)'},
              'role': 'broches des embases : quatre de puissance (trois phases et terre), dix de recopie et de frein (nombre déduit)',
              'animation': 'fixe', 'eclate': [10.0], 'fiche': 'abb_connecteur', 'carter': False,
              'construction': [{'fusion': broches('r_br', 'h_mpc', 'y_mp', [(k(i, 'p_br'), 0) for i in (-3, -1, 1, 3)])
                                + broches('r_brc', 'h_fbc', 'y_fb', [(k(i, 'p_brc'), k(j, 'p_brc')) for i in (-4, -2, 0, 2, 4) for j in (-1, 1)])
                                # queues à souder, derrière les embases : les fils y arrivent
                                + [{'transformer': {'forme': {'cylindre': {'r': r, 'z': ['-l_que', '-e_vi'], 'segments': 8}}, 'rotation': [{'axe': 'y', 'angle': 90}],
                                                    'translation': ['xM + s_mx / 2 + dx_cr', y, z]}} for y, z, r in queues_p + queues_c]}]}
    piece = lambda nom, groupe, matiere, source, role, anim, eclate, fiche_, *construction: {
        'nom': nom, 'groupe': groupe, 'matiere': matiere, 'matiere_source': source if isinstance(source, dict) else {'deduite': source}, 'role': role, 'animation': anim,
        'eclate': [eclate], 'fiche': fiche_, 'carter': False, 'construction': list(construction)}
    stator = piece('moteur_stator', 'bloc', 'toles', 'paquet de tôles magnétiques (matière non publiée)', 'paquet de tôles du stator : {Z_em} dents, {L_st} mm de fer (déduit)',
                   'fixe', 5.0, 'abb_moteur_actif', tr(prisme([{'cercle': {'r': 'r_st_e'}}, {'repete': {'motif': encoche_stator(), 'nombre': 'Z_em'}}], 'z_st0', 'z_st0 + L_st'), 'xM'))
    bobinage = piece('moteur_bobinage', 'bloc', 'cuivre_emaille', 'cuivre émaillé (p. 254 : câbles et moteurs en cuivre)', 'bobinage triphasé : une bobine autour de chaque dent (déduit)',
                     'fixe', 5.0, 'abb_moteur_actif',
                     tr({'motif': {'forme': {'bobine': {'x': ['x_bm0', 'x_bm1'], 'y': 'w_dm / 2 + j_bm', 'z': ['z_st0 - e_im', 'z_st0 + L_st + e_im'], 'r': '2 * j_bm', 'fil': True,
                                                        'epaisseur': [['x_bm0', 'e_bm - j_bm'], ['x_bm1', 'e_bm - j_bm']], 'd_fil': 'd_fbm', 'tete': '(d_bt - e_im) / (e_bm - j_bm)'}},
                                   'nombre': 'Z_em', 'depart': 'tau_em'}}, 'xM'))
    z_h = 'z_st0 + L_st + d_bt'                              # dessus des têtes de bobines, côté frein
    isolants = piece('moteur_isolants', 'bloc', 'polyamide', 'flasques isolants moulés, forme courante des bobinages concentrés (non publiés)', 'isolants entre les têtes de bobines et les tôles, aux deux bouts du stator',
                     'fixe', 5.0, 'abb_moteur_actif', {'fusion': [tr(prisme([{'cercle': {'r': 'r_fm + e_im'}}, {'repete': {'motif': encoche_stator('e_isv'), 'nombre': 'Z_em'}}], a, b), 'xM')
                                                                  for a, b in (('z_st0 - e_im + e_vi', 'z_st0 - e_vi'), ('z_st0 + L_st + e_vi', 'z_st0 + L_st + e_im - e_vi'))]})
    liaisons = piece('moteur_liaisons', 'bloc', 'gaine_blanche', 'fils gainés (non publiés)', 'liaisons des bobines entre elles : trois phases et point neutre, couchées sur les têtes', 'fixe', 5.0, 'abb_moteur_actif',
                     {'fusion': [tr({'tore': {'R': r, 'r': 'r_lb', 'z': f'{z_h} + r_lb', 'segments_section': 8}}, 'xM') for r in ('r_dph - 2 * r_lb - j_bm', 'r_dph', 'r_dph + 2 * r_lb + j_bm')]})
    # fils du bloc arrière : trois phases et la terre vers R3.MP, le capteur et le frein vers R3.FB
    fil = lambda ch, r: {'tube': {'chemin': ch, 'r': r, 'pli': 'pli_f', 'segments_section': 8, 'pas': 4}}
    x_q = 'xM + s_mx / 2 + dx_cr - l_que'
    ph = []
    for n_, (yq, zq, _) in enumerate(queues_p):
        y0, dep = f'y_fph + {k((-3, -1, 1, 3)[n_], "p_fph")}', 'r_dph' if n_ else 'r_fm + e_im'
        ph.append(fil([[f'xM + sqrt(({dep}) ** 2 - ({y0}) ** 2)', y0, f'{z_h} + r_lb' if n_ else 'z_st0 + L_st + e_vi'], [f'xM + sqrt(({dep}) ** 2 - ({y0}) ** 2)', y0, f'{z_h} + h_dph'],
                       ['xM + x_fph', y0, f'{z_h} + 2 * h_dph'], ['xM + x_fph', y0, zq], ['xM + x_fph + h_dph + r_fph', yq, zq], [x_q, yq, zq]], 'r_fph'))
    co = []
    for n_, (yq, zq, _) in enumerate(queues_c[:8]):
        i_ = n_ // 2                                                       # rang de la broche, de bas en haut : le fil le plus bas descend le premier
        a_ = f'radians(a_dcp0 + {k(2 * n_ - 7, "a_dcp")})'
        r_, z_ = ('r_dcp', 'z_cp0 + L_cp + h_ccp') if n_ < 6 else ('r_dfr', f'{zfe} + L_fe - r_fco')
        p_ = [f'xM + {r_} * cos({a_})', f'-{r_} * sin({a_})']
        zn = f'z_nf + {ent(i_)} * p_nf'
        xd = f'xM + x_nf + ({ent(i_)} - 2) * p_nf * 2'
        co.append(fil([[*p_, z_], [*p_, zn], [xd, yq, zn], [xd, yq, zq], [x_q, yq, zq]], 'r_fco'))
    def fils(nom, mat, role, formes, ecl):
        return dict(piece(nom, 'bloc', mat, 'fils isolés (couleurs non publiées)', role, 'fixe', ecl, 'abb_fils', {'fusion': formes}), detail=True)
    faisceau = [fils('moteur_fils_noir', 'caoutchouc', 'fils des trois phases, du bobinage à l\'embase R3.MP, par le passage à côté du frein', ph[1:], 9.0),
                fils('moteur_fils_vert', 'gaine_verte', 'fil de terre du moteur, vers l\'embase R3.MP', ph[:1], 9.0),
                fils('capteur_fils_rouge', 'gaine_rouge', 'fils du capteur de position et du frein, vers l\'embase R3.FB (rouge)', [co[0], co[6]], 11.8),
                fils('capteur_fils_blanc', 'gaine_blanche', 'fils du capteur de position, vers l\'embase R3.FB (blanc)', [co[1], co[4]], 11.8),
                fils('capteur_fils_bleu', 'gaine_bleue', 'fils du capteur de position, vers l\'embase R3.FB (bleu)', [co[2], co[5]], 11.8),
                fils('capteur_fils_noir', 'caoutchouc', 'fils du capteur de position et du frein, vers l\'embase R3.FB (noir)', [co[3], co[7]], 11.8)]
    aim_src = {'source': A, 'ou': 'p. 254 : moteurs à aimants au néodyme'}
    noyau = piece('moteur_culasse', 'bloc_moteur_arbre', 'acier_sombre', 'noyau en acier doux du rotor (non publié)', 'noyau du rotor, sur l\'arbre : il porte les {2 * n_pm} aimants',
                  'in', -1.0, 'abb_moteur_actif', rev([['r_pm', 'z_st0'], ['r_ai - e_am', 'z_st0', {'chanfrein': 'c_mo / 2'}], ['r_ai - e_am', 'z_st0 + L_st', {'chanfrein': 'c_mo / 2'}], ['r_pm', 'z_st0 + L_st']], 'xM'),
                  {'percer': [tr({'motif': {'forme': {'trou': {'d': '2 * r_alg', 'z': ['z_st0', 'z_st0 + L_st'], 'segments': 16}}, 'nombre': 'n_alg', 'rayon': '(r_pm + r_ai - e_am) / 2', 'tourner': False}}, 'xM')]})
    aimants = piece('moteur_aimants', 'bloc_moteur_arbre', 'aimant_n', aim_src, 'aimants au néodyme du rotor : les {n_pm} pôles nord (tuiles, déduit)', 'in', -1.0, 'abb_moteur_actif',
                    tuiles(0))
    aimants_s = piece('moteur_aimants_s', 'bloc_moteur_arbre', 'aimant_s', aim_src, 'aimants au néodyme du rotor : les {n_pm} pôles sud (tuiles, déduit)', 'in', -1.0, 'abb_moteur_actif',
                      tuiles('180 / n_pm'))
    # paliers du moteur (gorges, billes et cage : même tracé que les servomoteurs FANUC)
    rm = bague('moteur_roulement', 'bloc', 'd_rm', 'D_rm', 'w_rm', 'nb_rm', 'Dw_m', 'z_rm0', 'abb_roulement', 'abb_roulement')
    rm += flasques('moteur_roulement', 'bloc', 'd_rm', 'D_rm', 'w_rm', 'Dw_m', 'z_rm0')
    for p in rm:
        int_ = p['nom'].endswith('_int')
        p.update({'groupe': 'bloc_moteur_arbre' if int_ else 'bloc', 'animation': 'in' if int_ else 'fixe', 'eclate': [-0.5 if int_ else 4.85 if p['nom'].endswith('flasque_avant') else 5.15 if p['nom'].endswith('flasque_arriere') else 5.0], 'fiche': 'abb_roulement', 'carter': False,
                  'role': p['role'] + ' (6002, 2 exemplaires)',
                  'exemplaires': [{'groupe': 'bloc_moteur_arbre' if int_ else 'bloc', 'translation': [0, 0, f'({z_cr0}) - z_rm0']}]})
        if 'motif' in p['construction'][0]:
            p['construction'][0]['motif']['forme']['sphere']['segments'] = 12            # sous 12 côtés, l'ombrage montre des facettes
        p['construction'] = [tr(p['construction'][0], 'xM')] + [{'percer': [tr(f, 'xM') for f in op['percer']]} for op in p['construction'][1:]]
    joint_m = levre('moteur_joint', 'r_pm', 'r_jm', 'z_jm0', 'z_jm0 + w_jm', 'joint à lèvre de l\'arbre du moteur (15 × 30 × 7) : il garde l\'huile dans le réducteur', 3.6, 'xM')
    arbre_m = {'nom': 'arbre_moteur', 'groupe': 'bloc_moteur_arbre', 'matiere': 'acier_rectifie',
               'matiere_source': {'source': A, 'ou': 'fig. 541 : « motor with pinion » : le pignon Z1 est taillé dans l\'arbre (pièce de rechange 3HAC023938-001) ; acier : déduit'},
               'role': 'arbre du moteur de φ {2 * r_pm} avec le pignon Z1 de {Z1} dents (module {m1}) taillé dans l\'arbre',
               'animation': 'in', 'eclate': [-3.0], 'fiche': 'abb_arbre_moteur', 'carter': False,
               'construction': [dents('Z1', 'm1', 'zZ1_0', 'zZ1_0 + b1', 'pi', 'jeu1', 'xM'),
                                {'unir': [rev([[0, 'zZ1_0 + 1'], ['r_pm - j_sr', 'zZ1_0 + 1'], ['r_pm - j_sr', 'z_ar', {'chanfrein': 'c_mo'}], [0, 'z_ar']], 'xM')]}]}
    f_disque = piece('frein_disque', 'bloc_moteur_arbre', 'friction', 'garniture du disque de frein à manque de courant (forme et matière non publiées)',
                     'disque garni du frein de maintien (forme déduite)', 'in', -2.0, 'abb_frein', anneau('r_mfr', 'r_fd', 'z_fr0', zfa, 'xM'))
    f_moyeu = piece('frein_moyeu', 'bloc_moteur_arbre', 'acier', 'moyeu en acier (non publié)', 'moyeu du disque de frein, claveté sur l\'arbre (forme déduite)', 'in', -2.0, 'abb_frein',
                    anneau('r_pm', 'r_mfr', 'z_fr0 - 1', f'{zfa} + 1', 'xM'))
    f_arma = piece('frein_armature', 'bloc', 'acier', 'armature en acier doux du frein (matière non publiée)',
                   'armature du frein : serrée sur le disque par des ressorts quand le courant est coupé', 'fixe', 9.0, 'abb_frein', anneau('r_mfr + 1', 'r_fa', f'{zfa} + j_sr', f'{zfa} + e_fa', 'xM'))
    f_aim = piece('frein_electroaimant', 'bloc', 'acier', 'culasse en acier doux de l\'électroaimant (matière non publiée)',
                  'électroaimant du frein : sa culasse en U loge la bobine, son collet porte le capteur (forme déduite)', 'fixe', 11.0, 'abb_frein',
                  rev([['r_fe_i', zfe], ['r_fb0', zfe], ['r_fb0', f'{zfe} + h_fb'], ['r_fb1', f'{zfe} + h_fb'], ['r_fb1', zfe], ['r_fa', zfe], ['r_fa', f'{zfe} + L_fe'],
                       ['r_cp1 + e_pe', f'{zfe} + L_fe'], ['r_cp1 + e_pe', 'z_cp0 + L_cp'], ['r_cp1', 'z_cp0 + L_cp'], ['r_cp1', f'{zfe} + L_fe'], ['r_fe_i', f'{zfe} + L_fe']], 'xM'))
    f_bob = piece('frein_bobine', 'bloc', 'cuivre_emaille', 'cuivre émaillé (non publié)', 'bobine du frein : alimentée, elle attire l\'armature et libère l\'arbre', 'fixe', 10.0, 'abb_frein',
                  rev([['r_fb1 - j_fb', f'{zfe} + h_fb - j_fb'], ['r_fb0 + j_fb', f'{zfe} + h_fb - j_fb']] + [[f'r_fb0 + j_fb + ({ent(i)} + {t}) * (r_fb1 - r_fb0 - 2 * j_fb) / n_sfb', f'{zfe} + {z}'] for i in range(13)
                       for t, z in (('k_s1', 'z_s1'), ('k_s2', 'z_s0'), ('(1 - k_s2)', 'z_s0'), ('(1 - k_s1)', 'z_s1'))], 'xM'))
    recopie = {'source': A, 'ou': 'p. 225 : le connecteur R3.FB est la recopie de position du moteur ; le type du capteur n\'y est pas donné, sa forme est déduite'}
    cap_f = piece('capteur_stator', 'bloc', 'toles', recopie, 'capteur de position de l\'arbre, partie fixe (connecteur R3.FB)', 'fixe', 11.4, 'abb_capteur',
                  tr(prisme([{'cercle': {'r': 'r_cp1'}}, {'repete': {'motif': encoche_capteur(), 'nombre': 'Z_cp'}}], 'z_cp0', 'z_cp0 + L_cp'), 'xM'))
    cap_b = piece('capteur_bobinage', 'bloc', 'cuivre_emaille', recopie, 'capteur de position, bobinage (déduit)', 'fixe', 11.4, 'abb_capteur',
                  tr({'motif': {'forme': {'bobine': {'x': ['r_cp0 + h_ccp + j_bm', 'r_cp1 - e_ccp - 2 * j_bm'], 'y': 'w_dcp / 2 + j_fb', 'z': ['z_cp0 - j_bm', 'z_cp0 + L_cp + j_bm'], 'r': '2 * j_bm',
                                                 'epaisseur': [['r_cp0 + h_ccp + j_bm', 'e_bcp'], ['r_cp1 - e_ccp - 2 * j_bm', 'e_bcp']], 'd_fil': 'd_fcp', 'tete': 2}}, 'nombre': 'Z_cp'}}, 'xM'))
    cap_r = piece('capteur_rotor', 'bloc_moteur_arbre', 'acier_sombre', recopie, 'capteur de position, partie tournante, au bout de l\'arbre', 'in', -2.5, 'abb_capteur',
                  tr(prisme([{'cercle': {'r': 'r_cpr - o_cpr', 'ovale': 'o_cpr'}}, {'cercle': {'r': 'r_pm'}}], 'z_cp0', 'z_cp0 + L_cp'), 'xM'))

    # ------------------------------------------------------------------------------------------------------------------
    # Train d'engrenages
    # ------------------------------------------------------------------------------------------------------------------
    def roue(N, m, z0, b, jeu, x, r_jante, r_voile, r_moy, h_moy, r_al, c, r_aj, b_c, h_c):
        """Roue à jante, voile ajouré et moyeu chanfreiné, rainure de clavette ; bouts de dents chanfreinés."""
        m0, m1 = f'{z0} - ({h_moy} - {b}) / 2', f'{z0} + {b} + ({h_moy} - {b}) / 2'
        return [dents(N, m, z0, f'{z0} + {b}', f'pi / {N}', jeu, x, r_jante, c),
                {'unir': [rev([[r_al, m0, {'chanfrein': 'c_mo'}], [r_moy, m0, {'chanfrein': 'c_mo'}], [r_moy, m1, {'chanfrein': 'c_mo'}], [r_al, m1, {'chanfrein': 'c_mo'}]], x),
                          rev([[f'{r_moy} - 1', f'{z0} + ({b} - e_vo) / 2'], [r_voile, f'{z0} + ({b} - e_vo) / 2'],
                               [r_voile, f'{z0} + ({b} + e_vo) / 2'], [f'{r_moy} - 1', f'{z0} + ({b} + e_vo) / 2']], x)]},
                {'percer': [tr({'motif': {'forme': {'trou': {'d': f'2 * {r_aj}', 'z': [f'{z0} - 1', f'{z0} + {b} + 1'], 'segments': 28}}, 'nombre': 'n_ajr', 'rayon': f'({r_moy} + {r_jante}) / 2',
                                       'depart': '180 / n_ajr', 'tourner': False}}, x),
                            tr({'boite': {'x': [0, f'{r_al} + {h_c} + j_sr'], 'y': [f'-{b_c} / 2 - j_sr', f'{b_c} / 2 + j_sr'], 'z': [f'{m0} - 1', f'{m1} + 1']}}, x)]}]
    def clavette(nom, grp, anim, r_al, z0, b, h_moy, b_c, h_c, x, role, ecl):
        m0, m1 = f'{z0} - ({h_moy} - {b}) / 2 + e_cl0', f'{z0} + {b} + ({h_moy} - {b}) / 2 - e_cl0'
        return dict(piece(nom, grp, 'acier', 'acier étiré pour clavettes (DIN 6885, non publié)', role, anim, ecl, 'abb_roue',
                          tr({'boite': {'x': [f'{r_al} - {h_c}', f'{r_al} + {h_c}'], 'y': [f'-{b_c} / 2', f'{b_c} / 2'], 'z': [m0, m1]}}, x)), detail=True)
    logement = lambda r_al, z0, b, h_moy, b_c, h_c, x: tr({'boite': {'x': [f'{r_al} - {h_c} - j_sr', f'{r_al} + 1'], 'y': [f'-{b_c} / 2 - j_sr', f'{b_c} / 2 + j_sr'],
                                                                     'z': [f'{z0} - ({h_moy} - {b}) / 2 + e_cl0 - j_sr', f'{z0} + {b} + ({h_moy} - {b}) / 2 - e_cl0 + j_sr']}}, x)
    z2 = {'nom': 'roue_z2', 'groupe': 'bloc_inter', 'matiere': 'acier',
          'matiere_source': {'deduite': 'roue en acier de cémentation (matière non publiée)'},
          'role': 'roue Z2 de {Z2} dents (module {m1}), clavetée sur l\'arbre intermédiaire : première réduction, rapport {Z2}/{Z1}',
          'animation': 'inter', 'eclate': [0.5], 'fiche': 'abb_roue', 'carter': False,
          'construction': roue('Z2', 'm1', 'zZ2_0', 'b2', 'jeu1', 'xI', 'r_ri2', 'r_vo2', 'r_mo2', 'h_mo2', 'r_ai2', 'c_d1', 'r_aj2', 'b_c2', 'h_c2')}
    z4 = {'nom': 'roue_z4', 'groupe': 'bloc_sortie', 'matiere': 'acier',
          'matiere_source': {'deduite': 'roue en acier de cémentation (matière non publiée)'},
          'role': 'roue de sortie Z4 de {Z4} dents (module {m2}), sur l\'arbre de sortie : seconde réduction, rapport {Z4}/{Z3}',
          'animation': 'out', 'eclate': [2.0], 'fiche': 'abb_roue', 'carter': False,
          'construction': roue('Z4', 'm2', 'zZ4_0', 'b4', 'jeu2', 0, 'r_ri4', 'r_vo4', 'r_mo4', 'h_mo4', 'r_arb_s', 'c_d2', 'r_aj4', 'b_c4', 'h_c4')}
    clavettes = [clavette('clavette_z2', 'bloc_inter', 'inter', 'r_ai2', 'zZ2_0', 'b2', 'h_mo2', 'b_c2', 'h_c2', 'xI', 'clavette parallèle de la roue Z2, {b_c2} mm de large', 0.5),
                 clavette('clavette_z4', 'bloc_sortie', 'out', 'r_arb_s', 'zZ4_0', 'b4', 'h_mo4', 'b_c4', 'h_c4', 0, 'clavette parallèle de la roue Z4, {b_c4} mm de large', 2.0)]
    arbre_i = {'nom': 'arbre_intermediaire', 'groupe': 'bloc_inter', 'matiere': 'acier_rectifie',
               'matiere_source': {'deduite': 'arbre en acier de cémentation, pignon Z3 taillé dans l\'arbre (matière non publiée)'},
               'role': 'arbre intermédiaire avec le pignon Z3 de {Z3} dents (module {m2}), taillé dans l\'arbre',
               'animation': 'inter', 'eclate': [-1.5], 'fiche': 'abb_arbre_inter', 'carter': False,
               'construction': [dents('Z3', 'm2', 'zZ3_0', 'zZ3_0 + b3', 'pi', 'jeu2', 'xI', c='c_d2'),
                                {'unir': [rev([[0, 'z_pk0'], ['r_ai1 - j_sr', 'z_pk0', {'chanfrein': 'c_mo'}], ['r_ai1 - j_sr', 'z_bos'], ['r_ai2 - j_sr', 'z_bos', {'chanfrein': 'c_mo / 2'}],
                                               ['r_ai2 - j_sr', 'zZ2_0 + b2 + (h_mo2 - b2) / 2'],
                                               ['r_ai3', 'zZ2_0 + b2 + (h_mo2 - b2) / 2'],
                                               ['r_ai3', 'zZ3_0 - 1'], ['r_ai4', 'zZ3_0 - 1'], ['r_ai4', 'zZ3_0 + b3 + 2'],
                                               ['r_ai1 - j_sr', 'zZ3_0 + b3 + 2'], ['r_ai1 - j_sr', 'z_ai_top', {'chanfrein': 'c_mo'}], [0, 'z_ai_top']], 'xI')]},
                                {'percer': [logement('r_ai2', 'zZ2_0', 'b2', 'h_mo2', 'b_c2', 'h_c2', 'xI')]}]}
    arbre_s = {'nom': 'arbre_sortie', 'groupe': 'bloc_sortie', 'matiere': 'acier_rectifie',
               'matiere_source': {'deduite': 'arbre en acier trempé (matière non publiée) ; bride de sortie : fig. 616'},
               'role': 'arbre de sortie : portées de roulements φ {2 * r_arb_i}, portée de Z4 φ {2 * r_arb_s}, bride de φ {2 * r_fl} à {n_fl} trous M{M_fl} pour le moyeu du bras',
               'animation': 'out', 'eclate': [3.5], 'fiche': 'abb_arbre_sortie', 'carter': False,
               'construction': [rond([[0, 'z_pk0'], ['r_arb_i - j_sr', 'z_pk0', {'chanfrein': 'c_mo'}], ['r_arb_i - j_sr', 'z_sh_c0'], ['r_arb_s - j_sr', 'z_sh_c0', {'chanfrein': 'c_mo'}], ['r_arb_s - j_sr', 'z_sh_cl', {'chanfrein': 'c_mo'}],
                                     ['r_arb_i - j_sr', 'z_sh_cl'], ['r_arb_i - j_sr', 'z_fl0 - 2', {'conge': 'c_mo'}], ['r_co', 'z_fl0 - 2'], ['r_fl', 'z_fl0 + 2'],
                                     ['r_fl', 'z_fl1', {'chanfrein': 'c_mo'}], [0, 'z_fl1']]),
                                {'percer': [cyl('r_al', 'z_al', 'z_fl1 + 1'), logement('r_arb_s', 'zZ4_0', 'b4', 'h_mo4', 'b_c4', 'h_c4', 0),
                                            rev([[0, 'z_fl1 - c_mo'], ['r_al', 'z_fl1 - c_mo'], ['r_al + 2 * c_mo', 'z_fl1 + c_mo'], [0, 'z_fl1 + c_mo']]),
                                            {'motif': {'forme': {'taraudage': {'M': 'M_fl', 'z': ['z_fl1 - p_fl', 'z_fl1 + 1'],
                                                                                 'fond': 'conique_bas'}},
                                                       'nombre': 'n_fl', 'rayon': 'P_fl / 2', 'tourner': False}}]}]}
    # roulements
    def paire(base, d, D, Dw, nb, dz, grp, x, rot):
        """Deux roulements à billes à gorge profonde (gorges, billes, cage : même tracé que ceux du moteur) ; la cage et les billes tournent à mi-vitesse."""
        P = bague(base, 'bloc', d, D, 'w_r', nb, Dw, 'z_pk0', 'abb_roulement', 'abb_roulement')
        demi = 'half' if rot == 'out' else 'interhalf'
        for p in P:
            g = 'bloc' if p['nom'].endswith('_ext') else grp
            p.update({'groupe': g, 'animation': 'fixe' if g == 'bloc' else rot if p['nom'].endswith('_int') else demi, 'eclate': [-0.5], 'fiche': 'abb_roulement', 'carter': False,
                      'role': p['role'] + ' (2 exemplaires)', 'exemplaires': [{'groupe': g, 'translation': [0, 0, dz]}]})
            if 'motif' in p['construction'][0]:
                p['construction'][0]['motif']['forme']['sphere']['segments'] = 14
            if x:
                p['construction'] = [tr(p['construction'][0], x)] + [{'percer': [tr(f, x) for f in op['percer']]} for op in p['construction'][1:]]
        return P
    rs = paire('roulement_sortie', 'd_ro', 'D_ro', 'Dw_r', 'nb_ro', 'z_ro2 - z_pk0', 'bloc_sortie', 0, 'out')
    ri = paire('roulement_inter', 'd_ri', 'D_ri', 'Dw_i', 'nb_ri', 'z_ri2 - z_pk0', 'bloc_inter', 'xI', 'inter')
    entretoise = {'nom': 'entretoise_sortie', 'groupe': 'bloc', 'matiere': 'acier_sombre',
                  'matiere_source': {'deduite': 'bague d\'entretoise en acier (la bague claire de la fig. 616 ; matière non publiée)'},
                  'role': 'entretoise entre le roulement supérieur et le joint à lèvre, dans l\'alésage du bossage de sortie',
                  'animation': 'fixe', 'eclate': [4.5], 'fiche': 'abb_roulement', 'carter': False,
                  'construction': [rev([['r_en_i', 'z_en0', {'chanfrein': 'c_mo / 2'}], ['R_bor', 'z_en0', {'chanfrein': 'c_mo / 2'}], ['R_bor', 'z_en1 - j_sr', {'chanfrein': 'c_mo / 2'}], ['r_en_i', 'z_en1 - j_sr', {'chanfrein': 'c_mo / 2'}]])]}
    joint_l = levre('joint_a_levre', 'r_arb_i', 'R_bor', 'z_jl0', 'z_jl1', 'joint à lèvre de la bride de sortie : retient l\'huile du carter', 6.0,
                    source={'source': A, 'ou': 'fig. 616 : joint à lèvre de la sortie (anneau magenta) ; section et caoutchouc nitrile : déduits (ISO 6194)'})

    pieces = [carter, marquage, couvercle, vis_cov, vis_fix, rond_fix, vis_mot, rond_mot, joint, bouchons, joints_b, filets_b, cap_inter, bride, corps, arriere, capot, connecteurs,
              *connec, *plaque_m, vis_capot, broche, stator, bobinage, isolants, liaisons, *faisceau, arbre_m, noyau, aimants, aimants_s, *joint_m, f_disque, f_moyeu, f_arma, f_aim, f_bob, cap_f, cap_b, cap_r, *rm,
              z2, z4, *clavettes, arbre_i, arbre_s, *rs, *ri, entretoise, *joint_l]

    # Pièces de détail (groupes « detail » : lues par le site à la première ouverture de l'écorché, jamais au départ) : tout ce que le carter, le couvercle et le moteur cachent
    DETAIL = {'moteur_broches', 'moteur_stator', 'moteur_bobinage', 'moteur_isolants', 'moteur_liaisons', 'moteur_culasse', 'moteur_aimants', 'moteur_aimants_s', 'moteur_joint',
              'frein_disque', 'frein_moyeu', 'frein_armature', 'frein_electroaimant', 'frein_bobine', 'capteur_stator', 'capteur_bobinage', 'capteur_rotor', 'arbre_moteur', 'roue_z2', 'roue_z4',
              'arbre_intermediaire', *(p['nom'] for p in rm + rs + ri)}
    for p in pieces:
        if p['nom'] in DETAIL:
            p['detail'] = True

    # ------------------------------------------------------------------------------------------------------------------
    F = {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'bloc_abb', 'nom': 'bloc_moteur_reducteur_abb_irb360_axes13',
                     'titre': 'Bloc moteur + réducteur des axes 1 à 3 de l\'IRB 360 (ABB)', 'fabricant': 'ABB',
                     'reference': 'Motor and Gear unit ax 1-3, 3HAC028017-001 (IRB 360, 3HAC030005-001 rév. AD)',
                     'type': 'moteur synchrone à frein + réducteur à engrenages droits à deux étages en bain d\'huile, axes parallèles',
                     'demande': 'Remplacer, dans le Delta de l\'atelier, le réducteur RV et le servomoteur génériques par le vrai bloc ABB '
                                '(plan « Delta étape 7 bis »), d\'après [ABB-MAN] § 4.3.10, § 4.3.12, fig. xx0700000541 et xx0700000616.'},
        'sources': SOURCES,
        'cotes': C,
        'coherence': [
            {'titre': 'Entraxe du premier étage : calculé contre le décalage mesuré sur la fig. 616', 'a': 'a1', 'b': 'a1_mes', 'tol': 3},
            {'titre': 'La pointe des dents de Z2 ne touche pas l\'arbre de sortie', 'a': 'r_arb_i + 1', 'b': 'xI - m1 * (Z2 + 2) / 2',
             'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'La pointe des dents de Z4 reste dans la cavité du carter', 'a': 'm2 * (Z4 + 2) / 2', 'b': 'R_o - t_w', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Le centrage du moteur passe au-dessus de la denture de Z2', 'a': 'zZ2_0 + b2', 'b': 'z_sp', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'La bride du moteur tient sur la plage du carter', 'a': 'xM + c_b / 2', 'b': 'x_c + r_c', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'Le rapport total vaut environ 28,6', 'a': 'i_tot', 'b': 28.6, 'tol': 0.5},
        ],
        'groupes': [
            {'nom': 'bloc', 'parent': None, 'role': 'bloc moteur + réducteur ABB, fixe : carter, couvercle, moteur, fixations'},
            {'nom': 'bloc_moteur_arbre', 'parent': 'bloc', 'role': 'arbre du moteur, pignon Z1, rotor, disque de frein : tourne à la vitesse du moteur'},
            {'nom': 'bloc_inter', 'parent': 'bloc', 'role': 'arbre intermédiaire, roue Z2, pignon Z3 : tourne à 16/90 de la vitesse du moteur, en sens inverse'},
            {'nom': 'bloc_sortie', 'parent': 'bloc', 'role': 'arbre de sortie, roue Z4, bride : tourne à la vitesse de l\'axe du robot'},
        ],
        'pieces': pieces,
        'rapports': {'bloc': {'entree': 'bloc_moteur_arbre', 'sortie': 'bloc_sortie', 'fixe': 'bloc', 'rapport': 'i_tot', 'sens': 'meme'}},
        'integration': {'titre': 'bloc moteur et réducteur', 'titre_de': 'le bloc moteur et réducteur', 'u': 20, 'ao': 16, 'lmin': 40,
                        # pas de groupe mobile : comme le RV, chaque pièce tourne sur son axe (meca.js, MECA.bloc.piv : moteur xM, intermédiaire xI, sortie 0)
                        'appui': 0},
        'fiches': FICHES,
        'sous_ensembles': [
            {'id': 'abb_moteur', 't': 'Moteur', 'cat': 'act',
             'pieces': ['moteur_bride', 'moteur_corps', 'moteur_arriere', 'moteur_capot', 'moteur_vis_capot', 'moteur_connecteurs', *(p['nom'] for p in connec + plaque_m), 'moteur_broches', 'moteur_stator', 'moteur_bobinage',
                        'moteur_culasse', 'moteur_aimants', 'moteur_aimants_s', 'arbre_moteur', *(p['nom'] for p in rm + joint_m), 'moteur_isolants', 'moteur_liaisons', 'moteur_fils_noir', 'moteur_fils_vert',
                        'vis_moteur', 'rondelles_moteur'],
             'r': 'Moteur synchrone à aimants au néodyme dans un carter en aluminium, pignon Z1 de {Z1} dents taillé dans l\'arbre.'},
            {'id': 'abb_frein', 't': 'Frein et capteur de position', 'cat': 'act',
             'pieces': ['frein_disque', 'frein_moyeu', 'frein_armature', 'frein_electroaimant', 'frein_bobine', 'capteur_stator', 'capteur_bobinage', 'capteur_rotor',
                        *(p['nom'] for p in faisceau if p['nom'].startswith('capteur'))],
             'r': 'Dans le bloc arrière : sans courant, le frein serre l\'arbre ; le capteur mesure son angle.'},
            {'id': 'abb_train', 't': 'Train d\'engrenages', 'cat': 'struct',
             'pieces': ['roue_z2', 'clavette_z2', 'arbre_intermediaire', 'roue_z4', 'clavette_z4'] + [p['nom'] for p in ri],
             'r': 'Deux étages d\'engrenages droits : {Z1} → {Z2} dents, puis {Z3} → {Z4} dents ; rapport total {i_tot}.'},
            {'id': 'abb_sortie', 't': 'Sortie du bras', 'cat': 'struct',
             'pieces': ['arbre_sortie', 'entretoise_sortie'] + [p['nom'] for p in joint_l + rs],
             'r': 'Arbre sur deux roulements, joint à lèvre, bride de φ {2 * r_fl} qui reçoit le moyeu du bras.'},
            {'id': 'abb_carter', 't': 'Carter et fixations', 'cat': 'struct',
             'pieces': ['carter', 'carter_marquage', 'couvercle', 'vis_couvercle', 'vis_fixation', 'rondelles_fixation', 'joint_torique', 'bouchons', 'bouchons_joints', 'bouchons_filets', 'bouchon_inter'],
             'r': 'Fonte, bain d\'huile, bouchons magnétiques ; quatre vis M{M_fix} le tiennent sur la base.'},
        ],
        'apercu': {'facteur_eclate': 1.2, 'centre': ['xM / 2', 0, 120], 'dist': 1.55,
                   'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400],
                               'vues': [{'nom': 'coupe_axes', 'cible': ['xM / 2', 0, 'z_p'], 'azimut': -90, 'elevation': 3, 'distance': 0.9,
                                         'focale': 70},
                                        {'nom': 'coupe_train', 'cible': ['xM / 2', 0, 40], 'azimut': -90, 'elevation': 3, 'distance': 0.5,
                                         'focale': 85}]}],
                   'gros_plans': [{'z': 'zZ2_0 + b2 / 2', 'vues': [{'nom': 'etage_1', 'cible': ['xM / 2', 0, 'zZ2_0'], 'azimut': -90,
                                                                      'elevation': 89, 'distance': 0.45, 'focale': 85}]},
                                  {'z': 'zZ4_0 + b4 / 2', 'vues': [{'nom': 'etage_2', 'cible': ['xI / 2', 0, 'zZ4_0'], 'azimut': -90,
                                                                      'elevation': 89, 'distance': 0.4, 'focale': 85}]}]},
        'controle': {
            'tolerance': 0.1,
            'boite': {'z_min': '-L_fix + e_cv + e_wf', 'z_max': z_cr1},
            'mesures': [
                {'piece': 'couvercle', 'z_min': 0, 'z_max': 'z_bos', 'x_min': '-(R_o + e_f)'},
                {'piece': 'carter', 'z_min': 'e_cv', 'z_max': 'z_bo'},
                {'piece': 'moteur_bride', 'z_min': 'z_sp', 'z_max': 'z_p + e_b'},
                {'piece': 'arbre_sortie', 'z_min': 'z_pk0', 'z_max': 'z_fl1', 'rayon_max': 'r_fl'},
                {'piece': 'vis_couvercle', 'composantes': 2 * len(VC)},
                {'piece': 'vis_fixation', 'composantes': '2 * n_fix'},
                {'piece': 'vis_moteur', 'composantes': '2 * n_vm'},
                {'piece': 'bouchons', 'composantes': 3},
            ],
            'masse': {'attendu': 'masse', 'tol': 0.35,
                      'note': 'ABB donne 16 kg pour le bloc avec moteur : le modèle, sans la cire de câblage, les ressorts du frein, l\'huile, le '
                              'codeur et l\'imprégnation, reste sous cette masse ; l\'écart est donné dans le rapport, pas comblé par des pièces inventées',
                      'masses_volumiques': {'fonte': 'rho_fonte', 'peinture_noire': 'rho_alu', 'alu_brut': 'rho_alu', 'alu_noir': 'rho_pl', 'acier': 'rho_acier',
                                            'acier_brunit': 'rho_acier', 'acier_rectifie': 'rho_acier', 'acier_sombre': 'rho_acier',
                                            'toles': 'rho_acier', 'cuivre_emaille': 'rho_cu', 'aimant_n': 'rho_aim',
                                            'aimant_s': 'rho_aim', 'laiton': 'rho_lai', 'cuivre': 'rho_cu', 'polyamide': 'rho_cao', 'plastique': 'rho_cao', 'puce': 'rho_cao',
                                            'gaine_rouge': 'rho_cao', 'gaine_blanche': 'rho_cao', 'gaine_bleue': 'rho_cao', 'gaine_verte': 'rho_cao',
                                            'caoutchouc': 'rho_cao', 'friction': 'rho_frot'}},
            'contacts_serres': [['carter', 'vis_couvercle'], ['couvercle', 'vis_couvercle'], ['couvercle', 'vis_fixation'],
                                ['carter', 'vis_moteur'], ['moteur_bride', 'vis_moteur'], 
                                ['arbre_intermediaire', 'roue_z2'], ['arbre_sortie', 'roue_z4'], ['carter', 'joint_torique'],
                                ['moteur_bride', 'joint_torique'], ['frein_moyeu', 'frein_disque'],
                                ['moteur_corps', 'moteur_stator'], ['arbre_moteur', 'moteur_culasse'], ['moteur_culasse', 'moteur_aimants'], ['moteur_culasse', 'moteur_aimants_s'],
                                ['arbre_moteur', 'moteur_joint'], ['moteur_bride', 'moteur_joint'], ['arbre_moteur', 'frein_moyeu'], ['arbre_moteur', 'capteur_rotor'],
                                ['moteur_arriere', 'moteur_vis_capot'], ['frein_electroaimant', 'capteur_stator'],
                                ['moteur_arriere', 'moteur_corps'], ['moteur_arriere', 'frein_electroaimant'],
                                ['moteur_arriere', 'frein_armature'], ['moteur_arriere', 'moteur_connecteurs'], ['moteur_connecteurs', 'moteur_connecteurs_vis'],
                                ['moteur_arriere', 'moteur_connecteurs_vis'], ['moteur_broches', 'moteur_connecteurs_isolant'], ['bouchons', 'carter'],
                                ['arbre_sortie', 'roulement_sortie_bague_int'], ['arbre_intermediaire', 'roulement_inter_bague_int'],
                                ['arbre_sortie', 'roulement_sortie_bague_int_2'], ['arbre_intermediaire', 'roulement_inter_bague_int_2'],
                                ['carter', 'carter_marquage'], ['bouchons', 'bouchons_joints'], ['bouchons', 'bouchons_filets'], ['carter', 'bouchons_joints'], ['carter', 'bouchons_filets'], ['carter', 'bouchon_inter'],
                                ['clavette_z2', 'roue_z2'], ['clavette_z2', 'arbre_intermediaire'], ['clavette_z4', 'roue_z4'], ['clavette_z4', 'arbre_sortie'],
                                ['joint_a_levre', 'arbre_sortie'], ['joint_a_levre', 'carter'], ['joint_a_levre', 'joint_a_levre_ressort'], ['moteur_joint', 'moteur_joint_ressort'],
                                ['moteur_fils_*', '*'], ['capteur_fils_*', '*'], ['moteur_liaisons', 'moteur_bobinage'], ['moteur_isolants', 'moteur_bobinage'], ['moteur_isolants', 'moteur_stator'],
                                ['capteur_bobinage', 'capteur_stator'], ['capteur_bobinage', 'frein_electroaimant'], ['moteur_plaque', 'moteur_corps'], ['moteur_plaque', 'moteur_plaque_texte']],
        },
        'budget': {'corde': 0.08, 'triangles': 400000, 'piece': 120000, 'site': {'corde': 0.01, 'mini': 32, 'triangles': 1500000, 'piece': 450000}},
    }
    # contacts serrés écrits avec un motif (« moteur_fils_* ») : une paire par pièce
    noms = [p['nom'] for p in pieces]
    F['controle']['contacts_serres'] = [list(q) for q in sorted({tuple(sorted((a, b))) for x, y in F['controle']['contacts_serres']
                                                                 for a in (fnmatch.filter(noms, x) if '*' in x else [x]) for b in (fnmatch.filter(noms, y) if '*' in y else [y]) if a != b})]
    return F


FICHES = {
    'org_bloc_abb': {'t': 'Bloc moteur et réducteur ABB', 'cat': 'act', 's': 'ABB IRB 360 · axes 1 à 3',
                     'r': 'Chaque bras du Delta est entraîné par un bloc compact : un moteur synchrone à frein, un réducteur à deux étages '
                          'd\'engrenages droits dans un bain d\'huile, une bride de sortie qui reçoit le moyeu du bras.',
                     'c': 'Le manuel ABB (3HAC030005-001 rév. AD, § 4.3.10 et § 4.3.12) donne le bloc complet (16 kg), le pignon de 16 dents, '
                          'la roue de 90 dents, le joint torique 67,5 × 3,0, quatre vis M10×30 et trois vis M6×20. Le second étage, les épaisseurs, '
                          'le frein, les roulements et le rapport total (environ 28,6) sont déduits des figures.',
                     'e': 'Un moteur ou un bloc se change en entier (pièces de rechange 3HAC023938-001 et 3HAC028017-001).'},
    'abb_carter': {'t': 'Carter du réducteur', 'cat': 'struct', 's': 'Fonte, paroi de 8 mm (déduit)',
                   'r': 'Il contient les deux étages d\'engrenages dans un bain d\'huile et porte le moteur sur sa plage supérieure.',
                   'c': 'ABB indique des carters de réducteur en fonte (p. 254). Les contours viennent de la fig. xx0700000616 : un cercle de rayon '
                        'voisin de 80 mm autour de l\'axe de sortie, qui se prolonge jusqu\'à la bride du moteur. Dépouille, congés, joint de moule, creux des vis et nervures : formes de fonderie déduites de la fig. xx0700000541.'},
    'abb_couvercle': {'t': 'Couvercle et pied', 'cat': 'struct', 's': 'Fonte, 8 mm (déduit)',
                      'r': 'La plaque d\'appui du bloc contre la base : quatre oreilles recueillent les vis M10 ; deux bossages logent les roulements.'},
    'abb_vis': {'t': 'Vis et rondelles', 'cat': 'struct', 's': 'CHC M6 et M10 (ISO 4762)',
                'r': 'Quatre vis M10×30 fixent le bloc à la base ; trois vis M6×20 tiennent le moteur ; neuf vis M6 ferment le couvercle.'},
    'abb_joint': {'t': 'Joints d\'étanchéité', 'cat': 'struct', 's': 'Nitrile',
                  'r': 'Un joint torique 67,5 × 3,0 entre la bride du moteur et le carter ; un joint à lèvre sur l\'arbre de sortie.'},
    'abb_bouchons': {'t': 'Bouchons magnétiques', 'cat': 'struct', 's': 'M12 à six pans creux (déduit)',
                     'r': 'Remplissage, niveau et vidange du bain d\'huile ; l\'aimant retient les particules d\'usure.',
                     'e': 'À serrer entre 10 et 12 N·m.'},
    'abb_moteur_carcasse': {'t': 'Carter du moteur', 'cat': 'struct', 's': 'Aluminium, peinture noire (bride brute)',
                            'r': 'Bride carrée de 98,4 mm à quatre trous, centrage de φ 62 qui entre dans le carter, corps de 88 × 88 mm aux angles dégagés : la clé y passe pour atteindre les vis.'},
    'abb_moteur_arriere': {'t': 'Bloc arrière du moteur', 'cat': 'struct', 's': 'Aluminium (forme déduite)',
                           'r': 'Le frein, le codeur et les embases des connecteurs sont derrière le corps ; il déborde du côté des câbles (10 mm ici, 22 mm sur la figure d\'ABB : le capot du Delta en laisse moins).'},
    'abb_connecteur': {'t': 'Embases des connecteurs', 'cat': 'act', 's': 'R3.MP (puissance) et R3.FB (recopie)',
                       'r': 'Quatre contacts de puissance (trois phases et la terre) et dix petits contacts pour le capteur et le frein. Le manuel nomme les connecteurs (p. 225) ; leur forme est déduite.'},
    'abb_fils': {'t': 'Fils du moteur, du frein et du capteur', 'cat': 'act', 's': 'Fils isolés (parcours et couleurs déduits)',
                 'r': 'Les trois phases sortent des têtes de bobines, passent à côté du frein et rejoignent R3.MP ; les fils du capteur et du frein vont à R3.FB.'},
    'abb_moteur_actif': {'t': 'Partie active du moteur', 'cat': 'act', 's': 'Stator bobiné, aimants au néodyme',
                         'r': 'Un paquet de tôles bobiné entoure un rotor à aimants : le couple est celui d\'un moteur synchrone à aimants permanents.'},
    'abb_frein': {'t': 'Frein de maintien', 'cat': 'act', 's': 'À manque de courant (forme déduite)',
                  'r': 'Sans courant, des ressorts serrent le disque garni : le bras tient sa position à l\'arrêt.'},
    'abb_capteur': {'t': 'Capteur de position du moteur', 'cat': 'act', 's': 'Recopie R3.FB (forme déduite)',
                    'r': 'Au bout de l\'arbre, il donne l\'angle du moteur à la commande, par le connecteur R3.FB du manuel.',
                    'k': 'ABB ne donne pas son type dans ce manuel : un résolveur à réluctance variable est dessiné, avec un stator à douze dents bobinées et un rotor à deux lobes, sans fil.'},
    'abb_arbre_moteur': {'t': 'Arbre et pignon du moteur', 'cat': 'struct', 's': 'Acier, Z1 = 16 dents (ABB)',
                         'r': 'Le pignon est taillé dans l\'arbre du moteur : la pièce de rechange « Motor with pinion » les réunit.'},
    'abb_roue': {'t': 'Roue d\'engrenage', 'cat': 'struct', 's': 'Acier, denture à développante',
                 'r': 'Roue à jante et à voile : Z2 de 90 dents (relevé) au premier étage, Z4 de 66 dents (déduit) au second.'},
    'abb_arbre_inter': {'t': 'Arbre intermédiaire', 'cat': 'struct', 's': 'Acier, pignon Z3 taillé dans l\'arbre',
                        'r': 'Il porte la roue Z2 et le petit pignon Z3 du second étage, sur deux roulements.'},
    'abb_arbre_sortie': {'t': 'Arbre de sortie', 'cat': 'struct', 's': 'Acier, bride de φ 70',
                         'r': 'Arbre creux à bride : six trous taraudés reçoivent les vis M6 du moyeu du bras.'},
    'abb_roulement': {'t': 'Roulements de l\'arbre', 'cat': 'struct', 's': 'À billes, séries 6908 et 6004 (déduit)',
                      'r': 'Chaque arbre tourne sur deux roulements à billes, un dans le couvercle et un dans la paroi haute du carter.'},
}

if __name__ == '__main__':
    F = fiche()
    avec_filets(F, 'vis_couvercle', 'vis_fixation', 'vis_moteur', 'moteur_vis_capot')
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes,', len(F['pieces']), 'pièces')

"""Boîtier à 4 piles C (LR14) du socle du SR-3iA : piles de sauvegarde des codeurs (spécification FANUC A98L-0031-0027).

FANUC dessine ce boîtier sans cote (B-84024EN/08, § 7.3.1, p. 75, fig. 7.3.1 (a) : « Battery case », « Case cap », les quatre
piles et la tige qu'on tire pour les sortir). La figure est vectorielle : les tracés sont relevés en points (PyMuPDF).

Échelle (révision du 2026-12-10). La première version la prenait aux cercles des piles (27,36 pt = φ 26,2 mm de la pile C,
k = 0,958 mm/pt) : bride de 99,5 × 85,4 mm. Or le même capuchon est dessiné sur la plaque arrière du robot (fig. 5.2 (b), vue A,
p. 57), dont la hauteur est cotée : plaque de raccordement vue par la tranche sur la vue de côté de la fig. 1.2 (a) (p. 4), à
l'échelle des cotes 200, 137 et 140 mm de cette figure. Le capuchon y fait 59,88 × 51,24 pt pour une plaque de 112,92 pt de
haut, soit 89,6 × 76,7 mm, et la même fiche donne 88,7 mm sur le SR-6iA (fig. 1.2 (b) et 5.2 (e), même capuchon : 1 % d'écart).
La fig. 7.3.1 (a) dessine ce capuchon à 103,8 pt de large, d'où k = 0,863 mm/pt : la bride mesure 89,7 × 77,0 mm, 10 % de moins
qu'avec les piles. Les cercles des piles de la fig. 7.3.1 (a) sont donc schématiques (φ 23,6 à cette échelle, pour 24,9 à 26,2
mm). Le passage des vis, tracé à 5,16 pt, tombe à 4,45 mm : celui d'une M4 en série moyenne (ISO 273 : 4,5). Ce qui est
MESURÉ sur une figure est dit « relevé » ; ce qui est DÉDUIT est justifié. Les épaisseurs, invisibles sur la vue de face,
viennent du boîtier de piles externe de la même famille, coté lui (fig. 7.3.1 (d), p. 77, pour 4 piles D) : bride + capuchon
106 − 92 = 14 mm. Ce qui n'est sur aucune figure (contacts, fond, hauteur des rebords) est déduit et dit.

Vis. La vue A (fig. 5.2 (b)) montre QUATRE vis à six pans creux aux quatre coins du capuchon ; la fig. 7.3.1 (a), qui dessine les
pièces à part, n'en montre que deux sur la bride et sur le capuchon : le modèle en porte quatre (deux sur la bride, deux dans les
oreilles du capuchon, qui le tiennent), plus les deux vis fendues des côtés.

Marque du capuchon (2026-12-24) : le logotype « FANUC », en bas à droite du dessus plat, lu robot debout, vu de derrière
(fig. 7.3.1 (a), p. 75, vue de face et vue en perspective ; fig. 5.2 (b), p. 57, vue A). Contour des lettres relevé sur le
tracé vectoriel. En RELIEF, déduit d'une mesure : la vue en perspective, calée sur les rives et le pied des ailes du capuchon
(0,386 pt/mm), dessine les lettres 0,15 à 0,2 mm au-dessus du dessus plat (écart des traits : 0,021 pt pour un relief, 0,032 pt au
mieux pour un creux) ; le tracé est arrondi à 0,06 pt, soit 0,16 mm : le relief est le plus vraisemblable, pas certain.

Repère : axe du boîtier = z, face arrière de la bride (appui sur le panneau du socle) en z = 0, capuchon vers +z, corps et piles
dans le socle vers −z ; x horizontal, y vers le haut de la figure. L'atelier pose l'organe tourné d'un demi-tour autour de z
(`organ(…, { roll: 90 })` : bornier dans la fenêtre du socle, en haut). Le capuchon est le même après un demi-tour, sauf la marque :
elle est donc tracée ici à l'envers (x et y de la figure changés de signe), et se lit à l'endroit sur le robot.

Usage : py -3.12 outils/modeles/specs/generateurs/boitier_piles_fanuc.py
"""
import json
import os

from servo_fanuc_bis import avec_filets

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(ICI), 'boitier_piles_4c_fanuc.json')
CONSULTE = '2026-12-09'

S1, P1, P2 = 'S1', 'P1', 'P2'
SOURCES = [
    {'id': S1, 'titre': 'FANUC Robot SR-3iA, SR-6iA Mechanical unit Operator’s manual : § 7.3.1 « Replacing the batteries », '
                        'p. 75 (fig. 7.3.1 (a), piles intégrées : « Battery case », « Case cap », tige d’extraction, '
                        'A98L-0031-0027, 4 piles C LR14), p. 76 (fig. 7.3.1 (b), version salle blanche), p. 77 (fig. 7.3.1 (c) '
                        'et (d), boîtier externe de 4 piles D coté : 103, 106, 92, 78, 40 ; vis M3 des bornes) ; échelle de la plaque '
                        'arrière : § 1.2, p. 4 (fig. 1.2 (a), SR-3iA : cotes 200, 137, 140) et p. 5 (fig. 1.2 (b), SR-6iA : cotes 256, 137) ; '
                        '§ 5.2, p. 57 (fig. 5.2 (b), vue A du SR-3iA, capuchon sur la plaque) et p. 60 (fig. 5.2 (e), vue A du SR-6iA)',
     'editeur': 'FANUC', 'nature': 'fabricant', 'document': 'B-84024EN/08', 'consulte': '2026-12-10',
     'note': 'manuel remis par FANUC à ses clients : cité par son numéro'},
    {'id': P1, 'titre': 'Panasonic Industrial, fiche technique « C (LR14XWA) », Alkaline-Zinc/Manganese Dioxide, p. 1 (« Industry '
                        'Standard Dimensions », conformes ANSI et CEI ; masse et volume typiques)',
     'editeur': 'Panasonic', 'nature': 'fabricant',
     'url': 'https://api.pim.na.industrial.panasonic.com/file_stream/main/fileversion/3679', 'consulte': CONSULTE},
    {'id': P2, 'titre': 'Panasonic Industrial, fiche technique « D (LR20XWA) », p. 1 (« Industry Standard Dimensions »)',
     'editeur': 'Panasonic', 'nature': 'fabricant',
     'url': 'https://api.pim.na.industrial.panasonic.com/file_stream/main/fileversion/3681', 'consulte': CONSULTE},
]
FA = 'p. 75, fig. 7.3.1 (a) : '
FD = 'p. 77, fig. 7.3.1 (d) (boîtier externe, 4 piles D) : '
PT = ('relevée sur le tracé vectoriel de la fig. 7.3.1 (a) de B-84024EN/08 (p. 75, page 87 du PDF ; PyMuPDF, en points ; '
      'centre du boîtier (185,65 ; 682,53) pt, du capuchon (394,39 ; 682,56) pt) : ')
SCAN = ('mesurée sur la vue de côté de la fig. 7.3.1 (d) (scan, 3,42 px/mm à 500 dpi d’après les cotes 103 et 92) : ')
PAN = 'p. 1, « Industry Standard Dimensions », ligne '
# échelle de la plaque arrière (relevés sur les tracés vectoriels des pages 16, 17, 69 et 72 du PDF, en points de page, 1 pt = 1/72 in)
F12A = 'p. 4, fig. 1.2 (a) (SR-3iA, page 16 du PDF), vue de côté : '
F12B = 'p. 5, fig. 1.2 (b) (SR-6iA, page 17 du PDF), vue de côté : '

# Marque du capuchon : contour des lettres, en points, depuis le centre du capuchon, x et y dans le sens de la figure (relevés au pas du
# tracé, 0,06 pt ; les facettes du U et du C sont rendues par des congés). Par lettre : contour extérieur, puis trou.
MARQUE_PT = [
    [[(15.18, -18.0), (15.18, -24.18), (15.66, -24.18), (15.66, -21.0), (17.7, -21.0), (17.7, -20.58), (15.66, -20.58), (15.66, -18.48),
      (17.82, -18.48), (17.82, -18.0)]],
    [[(19.74, -18.0), (18.18, -24.18), (18.6, -24.18), (19.08, -22.32), (20.58, -22.32), (21.0, -24.18), (21.48, -24.18), (19.98, -18.0)],
     [(19.86, -19.14), (19.2, -21.84), (20.46, -21.84)]],
    [[(22.02, -18.0), (22.02, -24.18), (22.5, -24.18), (22.5, -19.44), (24.54, -24.18), (24.9, -24.18), (24.9, -18.0), (24.36, -18.0),
      (24.36, -22.8), (22.38, -18.0)]],
    [[(25.74, -18.0), (25.74, -24.18, 1.26), (28.62, -24.18, 1.26), (28.62, -18.0), (28.14, -18.0), (28.14, -23.7, 0.78), (26.22, -23.7, 0.78),
      (26.22, -18.0)]],
    [[(32.04, -18.0), (29.46, -18.0, 0.72), (29.46, -24.18, 0.72), (32.04, -24.18), (32.04, -23.7), (29.94, -23.7, 0.3), (29.94, -18.48, 0.3),
      (32.04, -18.48)]],
]


def noms_marque():
    """{(lettre ou '', axe, valeur absolue en points): nom de la cote} : une cote par abscisse de chaque lettre, par ordonnée (communes aux cinq lettres) et par congé."""
    N = {}
    for nom, L in zip(('f', 'a', 'n', 'u', 'c'), MARQUE_PT):
        P = [p for c in L for p in c]
        N.update({(nom, 'x', x): f'mq_{nom}{i}' for i, x in enumerate(sorted({p[0] for p in P}), 1)})
        N.update({(nom, 'r', r): f'mq_r{nom}{i}' for i, r in enumerate(sorted({p[2] for p in P if len(p) > 2}), 1)})
    N.update({('', 'y', y): f'mq_y{i}' for i, y in enumerate(sorted({-p[1] for L in MARQUE_PT for c in L for p in c}), 1)})
    return N


NOMS_MQ = noms_marque()


def s(v, u, ou, src=S1):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'source': src, 'ou': ou}


def d(v, u, j):
    return {('expr' if isinstance(v, str) else 'valeur'): v, 'unite': u, 'deduite': j}


def pt(v, j):
    return d(v, '-', PT + j)


def mm(nom_pt):
    return f'{nom_pt} * k'


def cotes():
    return {
        # ----- FANUC -----
        'n_piles': s(4, '-', FA + '« 1.5V -Volt C LR14 Alkaline Batteries 4 pcs », spécification A98L-0031-0027'),
        'L_D': s(106, 'mm', FD + 'vue de côté, longueur hors tout (le scan a perdu le chiffre des centaines : « 06 » ; 106 à '
                 'l’échelle de la vue, 362 px pour 3,42 px/mm)'),
        'P_D': s(92, 'mm', FD + 'vue de côté, du dos de la bride au fond du boîtier'),
        'A_D': s(103, 'mm', FD + 'vues A, côté de la bride et du capuchon'),
        'C_D': s(78, 'mm', FD + 'vue de côté et vue C, corps du boîtier'),
        'e_b_D': d(7.9, 'mm', SCAN + 'bride du boîtier, 27 px'),
        'H_c_D': d(6.4, 'mm', SCAN + 'capuchon devant la bride, 22 px'),
        # ----- piles (Panasonic) -----
        'OD': s(26.2, 'mm', PAN + 'OD Max (diamètre des piles C)', P1),
        'OD_min': s(24.9, 'mm', PAN + 'OD Min', P1),
        'A14': s(50, 'mm', PAN + 'A Max (hauteur hors tout, téton compris)', P1),
        'B14': s(48.5, 'mm', PAN + 'B Min (hauteur minimale)', P1),
        'C14': s(13, 'mm', PAN + 'C Min (diamètre du plat de la borne négative)', P1),
        'E14': s(0.9, 'mm', PAN + 'E Max (retrait de la borne négative)', P1),
        'F14': s(7.5, 'mm', PAN + 'F Max (diamètre du téton positif)', P1),
        'G14': s(1.5, 'mm', PAN + 'G Min (saillie du téton positif)', P1),
        'm_pile': s(70, 'g', 'p. 1, « Specifications », Typical Weight : 70 grams', P1),
        'V_pile': s(26900, 'mm³', 'p. 1, « Specifications », Typical Volume : 26,9 cm³', P1),
        'OD20': s('1.346 * 25.4', 'mm', PAN + 'OD Max (diamètre des piles D : 1,346 in)', P2),
        'A20': s('2.421 * 25.4', 'mm', PAN + 'A Max (hauteur des piles D : 2,421 in)', P2),
        # ----- échelle : la plaque arrière (cotée) porte le même capuchon que la fig. 7.3.1 (a) -----
        # SR-3iA : échelle de la vue de côté de la fig. 1.2 (a), puis hauteur de la plaque, puis échelle de la vue A de la fig. 5.2 (b)
        'cote_200': s(200, 'mm', F12A + 'profondeur du socle, cote « 200 » (traits d’attache en bas à gauche de la vue)'),
        'l_200_pt': d(117.18, '-', 'RELEVÉE sur le tracé vectoriel de la fig. 1.2 (a), vue de côté : distance des deux traits d’attache de '
                      'la cote 200, y = 337,02 et 454,20 pt (points de page)'),
        'ech_a': d('cote_200 / l_200_pt', '-', 'échelle de la fig. 1.2 (a) en mm par point (1,7068) ; recoupée par les cotes 137 (80,28 pt : '
                   '1,7065) et 140 de la vue en plan (81,96 pt : 1,7082)'),
        'L_pl_pt': d(98.94, '-', 'RELEVÉE sur la fig. 1.2 (a), vue de côté : la plaque de raccordement est vue par la tranche, trait de 2 mm '
                     'au bas de la vue (y = 454,20 à 455,40 pt), de x = 110,53 à 209,47 pt ; son bout bas est à 1,8 mm du plan de pose '
                     '(trait d’attache de la cote 14,5)'),
        'H_pl': d('L_pl_pt * ech_a', 'mm', 'hauteur de la plaque arrière du SR-3iA : 168,9 mm (la CAO de l’atelier en a 166, z 220 à 386 : '
                  '1,7 % de moins)'),
        'H_pl_A_pt': d(112.92, '-', 'RELEVÉE sur la vue A de la fig. 5.2 (b) : contour de la plaque, de son bord haut (y = 107,88 pt) à son '
                       'bord bas (y = 220,80 pt)'),
        'k_A': d('H_pl / H_pl_A_pt', '-', 'échelle de la vue A en mm par point : la vue A est dessinée à l’échelle de la plaque'),
        'W_cap_A_pt': d(59.88, '-', 'RELEVÉE sur la vue A de la fig. 5.2 (b) : capuchon, de x = 127,15 à 187,03 pt'),
        'H_cap_A_pt': d(51.24, '-', 'RELEVÉE sur la vue A de la fig. 5.2 (b) : capuchon, de y = 166,86 à 218,10 pt'),
        'W_cap': d('W_cap_A_pt * k_A', 'mm', 'largeur du capuchon, donc de la bride du boîtier (même contour : 103,8 et 103,92 pt sur la '
                   'fig. 7.3.1 (a)) : 89,6 mm'),
        'H_cap': d('H_cap_A_pt * k_A', 'mm', 'hauteur du capuchon : 76,7 mm'),
        'W_pt_cap': d(103.8, '-', 'RELEVÉE sur la fig. 7.3.1 (a) : capuchon, de x = 342,49 à 446,29 pt (la bride du boîtier : 103,92 pt)'),
        'k': d('W_cap / W_pt_cap', '-', 'échelle de la fig. 7.3.1 (a) en mm par point (0,863) : le capuchon de la fig. 7.3.1 (a) est le '
               'capuchon de la vue A, mesuré en mm sur la plaque cotée. Incertitude : ± 1,5 mm sur la largeur du capuchon (relevés à '
               '0,3 pt près, hauteur de la plaque à 1 mm près, SR-3iA et SR-6iA d’accord à 1 %) ; seule la vue en plan de la fig. 1.2 '
               '(a) discorde : elle donne à la plaque 135,9 mm de large, contre 143,4 mm à l’échelle de la vue A (−5 %), et ramènerait '
               'la bride à 85 mm'),
        # recoupement : même capuchon sur le SR-6iA (plaque de même hauteur, vue A à une autre échelle)
        'cote_256': s(256, 'mm', F12B + 'profondeur du socle du SR-6iA, cote « 256 »'),
        'l_256_pt': d(121.08, '-', 'RELEVÉE sur la fig. 1.2 (b), vue de côté : traits d’attache de la cote 256, y = 201,12 et 322,20 pt'),
        'ech_b': d('cote_256 / l_256_pt', '-', 'échelle de la fig. 1.2 (b) en mm par point (2,114) ; recoupée par la cote 137 (64,74 pt : '
                   '2,116)'),
        'L_pl6_pt': d(80.22, '-', 'RELEVÉE sur la fig. 1.2 (b), vue de côté : plaque de raccordement du SR-6iA vue par la tranche, de '
                      'x = 112,27 à 192,49 pt'),
        'H_pl6': d('L_pl6_pt * ech_b', 'mm', 'hauteur de la plaque arrière du SR-6iA : 169,6 mm, celle du SR-3iA à 0,5 % près'),
        'H_pl6_A_pt': d(90.06, '-', 'RELEVÉE sur la vue A de la fig. 5.2 (e) : plaque, de y = 117,72 à 207,78 pt'),
        'W_cap6_A_pt': d(47.10, '-', 'RELEVÉE sur la vue A de la fig. 5.2 (e) : capuchon, de x = 143,23 à 190,33 pt (hauteur : 40,20 pt)'),
        'W_cap6': d('W_cap6_A_pt * H_pl6 / H_pl6_A_pt', 'mm', 'largeur du même capuchon d’après le SR-6iA : 88,7 mm'),
        # têtes de vis de la fig. 7.3.1 (a) (autres recoupements)
        'd_pile_pt': pt(27.36, 'cercle extérieur de chaque pile (quatre cercles de 27,36 pt, au pas de 27,36 pt)'),
        'd_tete_pt': pt(7.38, 'tête des deux vis à six pans creux des coins (haut gauche, bas droit) : cercle de 7,38 pt, six pans '
                        'de 3,72 pt'),
        'dk_M4': d(7, 'mm', 'tête d’une vis CHC M4 : dk = 7 (ISO 4762, table de vis_iso4762 dans spec_composant.py)'),
        'd_pass_M4': d(4.5, 'mm', 'trou de passage d’une M4, série moyenne (ISO 273)'),
        # bride et logement du boîtier
        'W_pt': pt(103.92, 'contour extérieur du boîtier, x 133,69 … 237,61'),
        'H_pt': pt(89.22, 'contour extérieur, y 637,92 … 727,14'),
        'r_b_pt': pt(6.21, 'arcs des coins du contour (6,24 × 6,18 pt)'),
        'ch_b_pt': pt(1.86, 'second trait du contour, à 1,86 pt du premier (chanfrein de l’arête)'),
        'a_r_pt': pt(83.16, 'premier cadre carré (x 144,07 … 227,23), coins de 5,28 pt'),
        'r_r_pt': pt(5.28, 'coins du premier cadre (arcs de 10,56 pt)'),
        'a_r2_pt': pt(79.26, 'second cadre (x 146,11 … 225,25 ; y 642,84 … 722,22)'),
        'a_p3_pt': pt(71.82, 'troisième cadre (x 149,77 … 221,53)'),
        'a_p_pt': pt(68.07, 'logement des piles (x 151,63 … 219,67 ; y 648,48 … 716,58), coins de 3 pt'),
        'r_p_pt': pt(3, 'coins du logement'),
        'r_c_pt': pt(8.97, 'grands arrondis du couvercle intérieur (arcs de 17,94 pt), côtés sur ceux du logement'),
        'x_t_pt': pt(46.38, 'trous des coins à ± 46,38 pt en x'),
        'y_t_pt': pt(39.03, 'trous des coins à ± 39,03 pt en y'),
        'd_t_pt': pt(5.16, 'trous nus des coins haut droit et bas gauche (cercle de 5,16 pt)'),
        'd_lam_pt': pt(8.7, 'cercle de 8,70 pt autour des têtes de vis (8,64 pt sur le capuchon) : puits du capuchon, à cheval '
                       'sur la diagonale de l’oreille (le trait de la diagonale s’y interrompt)'),
        'x_o_pt': pt(45.75, 'trous des oreilles latérales à ± 45,75 pt (centre des têtes fendues du capuchon au même endroit)'),
        'd_o_pt': pt(4.98, 'oreilles : cercles de 4,98 et 3,96 pt (taraudage)'),
        # capuchon
        'y_band_pt': pt(29.73, 'capuchon : traits horizontaux à ± 29,73 pt (bord du dessus plat)'),
        'x_ear_pt': pt(37.14, 'capuchon : diagonales à 45° des oreilles d’angle, du bord haut (x = ± 37,14 pt) au bord latéral '
                       '(y = ± 29,76 pt)'),
        'y_n_pt': pt(24.33, 'capuchon : échancrures latérales, ± 24,33 pt au bord'),
        'x_n_pt': pt(15.66, 'capuchon : fond des échancrures à 15,66 pt du bord'),
        'y_na_pt': pt(7.86, 'capuchon : fond des échancrures, ± 7,86 pt'),
        'x_c_pt': pt(2.16, 'capuchon : les échancrures partent du second trait du contour, à 2,16 pt du bord'),
        'd_vc_pt': pt(14.1, 'têtes fendues du capuchon : demi-cercles de 14,1 pt coupés par le bord'),
        'f_vc_pt': pt(1.26, 'fente des têtes, 1,26 pt, verticale'),
        'l_rain_pt': pt(48.24, 'rainure horizontale du dessus du capuchon, x 370,33 … 418,57'),
        'w_rain_pt': pt(1.26, 'largeur de la rainure (y 681,90 … 683,16)'),
        **{nom: pt(v, 'capuchon, marque « FANUC » : ' + {'x': f'lettre {l.upper()}, abscisse à droite de l’axe', 'y': 'ordonnée sous l’axe',
                                                         'r': f'lettre {l.upper()}, congé (tracé en facettes)'}[axe]) for (l, axe, v), nom in NOMS_MQ.items()},
        # couvercle intérieur et tige
        'e_t_pt': pt(8.67, 'tige : losange extérieur de 17,34 pt (x 177,01 … 194,35)'),
        'e_i_pt': pt(6.21, 'tige : losange intérieur de 12,42 pt (dessus)'),
        'f_t_pt': pt(1.86, 'tige : méplats des pointes (2,46 pt sur les côtés, 1,26 pt en haut et en bas ; moyenne)'),
        'd_l_pt': pt(3.72, 'couvercle : trois petits trous (cercles de 3,72 et 3,06 pt)'),
        'y_l1_pt': pt(14.91, 'couvercle : trou du haut, au-dessus du centre'),
        'x_l2_pt': pt(17.62, 'couvercle : trous du bas, à ± 17,62 pt'),
        'y_l2_pt': pt(30.93, 'couvercle : trous du bas, 30,93 pt sous le centre'),
        # ----- cotes en mm (échelle k) -----
        'W_b': d(mm('W_pt'), 'mm', 'largeur de la bride : contour × k'),
        'H_b': d(mm('H_pt'), 'mm', 'hauteur de la bride : contour × k'),
        'r_b': d(mm('r_b_pt'), 'mm', 'rayon des coins de la bride'),
        'ch_b': d(mm('ch_b_pt'), 'mm', 'chanfrein de l’arête de la bride'),
        'a_r': d(mm('a_r_pt'), 'mm', 'rebord du logement (côté extérieur) : premier cadre ; le corps du boîtier, caché dans le socle, '
                 'est pris au même carré'),
        'r_r': d(mm('r_r_pt'), 'mm', 'coins du rebord'),
        'a_r2': d(mm('a_r2_pt'), 'mm', 'dessus du rebord, après son chanfrein extérieur (second cadre)'),
        'a_p3': d(mm('a_p3_pt'), 'mm', 'entrée chanfreinée du logement (troisième cadre)'),
        'a_p': d(mm('a_p_pt'), 'mm', 'logement des piles'),
        'r_p': d(mm('r_p_pt'), 'mm', 'coins du logement'),
        'r_c': d(mm('r_c_pt'), 'mm', 'coins du couvercle intérieur'),
        'x_t': d(mm('x_t_pt'), 'mm', 'trous des coins, en x'),
        'y_t': d(mm('y_t_pt'), 'mm', 'trous des coins, en y'),
        'd_t': d(mm('d_t_pt'), 'mm', 'trous des coins : 4,45 à l’échelle retenue, le passage d’une M4 en série moyenne (ISO 273 : 4,5 ; la première échelle donnait 4,94)'),
        'd_lam': d(mm('d_lam_pt'), 'mm', 'trous du capuchon autour des têtes de vis'),
        'x_o': d(mm('x_o_pt'), 'mm', 'axes des vis du capuchon (oreilles latérales)'),
        'd_o': d(mm('d_o_pt'), 'mm', 'oreilles : cercle extérieur du taraudage (4,30 tracé, M4 retenu : son diamètre sur flancs fait 4)'),
        'y_band': d(mm('y_band_pt'), 'mm', 'bord du dessus plat du capuchon'),
        'x_ear': d(mm('x_ear_pt'), 'mm', 'oreilles d’angle du capuchon'),
        'y_n': d(mm('y_n_pt'), 'mm', 'échancrures du capuchon, au bord'),
        'x_n': d(mm('x_n_pt'), 'mm', 'profondeur des échancrures'),
        'y_na': d(mm('y_na_pt'), 'mm', 'fond des échancrures'),
        'x_c': d(mm('x_c_pt'), 'mm', 'départ des échancrures'),
        'd_vc': d(mm('d_vc_pt'), 'mm', 'tête des vis du capuchon'),
        'f_vc': d(mm('f_vc_pt'), 'mm', 'fente des vis du capuchon'),
        'l_rain': d(mm('l_rain_pt'), 'mm', 'rainure du capuchon'),
        'w_rain': d(mm('w_rain_pt'), 'mm', 'largeur de la rainure'),
        'x_mq': d(mm(NOMS_MQ['c', 'x', 32.04]), 'mm', 'marque : bord droit (largeur 14,5 mm, capitales de 5,3 mm, trait de 0,4 mm)'),
        'y_mq': d(mm(NOMS_MQ['', 'y', 24.18]), 'mm', 'marque : pied des lettres'),
        'e_t': d(mm('e_t_pt'), 'mm', 'demi-diagonale de la tige'),
        'e_i': d(mm('e_i_pt'), 'mm', 'demi-diagonale du dessus de la tige'),
        'f_t': d(mm('f_t_pt'), 'mm', 'méplats de la tige'),
        'd_l': d(mm('d_l_pt'), 'mm', 'trous du couvercle'),
        'y_l1': d(mm('y_l1_pt'), 'mm', 'trou du haut du couvercle'),
        'x_l2': d(mm('x_l2_pt'), 'mm', 'trous du bas du couvercle'),
        'y_l2': d(mm('y_l2_pt'), 'mm', 'trous du bas du couvercle'),
        # ----- épaisseurs et jeux (aucune figure ne les montre) -----
        'e_b': d('e_b_D', 'mm', 'épaisseur de la bride : celle du boîtier externe de la même famille (fig. 7.3.1 (d), 7,9)'),
        'H_c': d('L_D - P_D - e_b_D', 'mm', 'hauteur du capuchon : bride + capuchon = 106 − 92 = 14 sur le boîtier externe '
                 '(fig. 7.3.1 (d)), moins la bride'),
        'h_r': d(1.5, 'mm', 'hauteur du rebord au-dessus de la bride (non dessinée) : il entre sous le capuchon'),
        't_e': d(2, 'mm', 'épaisseur des oreilles du capuchon et fond des échancrures (non dessinés) ; 2 mm pour que la tête d’une vis '
                  'd’oreille (4 mm) affleure le dessus du capuchon (14) au lieu de dépasser'),
        'h_bord': d(3.5, 'mm', 'hauteur du capuchon à ses bords haut et bas : bandes en pente de la fig. 7.3.1 (a) (traits à '
                    '± y_band), pente non cotée'),
        'p_rain': d(0.6, 'mm', 'profondeur de la rainure (non cotée)'),
        'h_mq': d(0.3, 'mm', 'saillie de la marque « FANUC », non cotée : 0,15 à 0,2 mm mesurés sur la vue en perspective de la fig. 7.3.1 (a), à 0,1 mm '
                  'près (pas du tracé) ; haut de cette plage, pour que la marque reste lisible'),
        'jeu_cap': d(0.3, 'mm', 'jeu entre le capuchon et le rebord, la tige'),
        'e_c': d(2, 'mm', 'épaisseur du couvercle intérieur (« lid of battery box », non coté)'),
        'jeu_l': d(0.2, 'mm', 'jeu du couvercle dans le logement (ses côtés sont sur ceux du logement dans la figure)'),
        'jeu_c': d(0.5, 'mm', 'jeu entre le couvercle et le dessus des piles'),
        'j_p': d(2, 'mm', 'écart entre piles voisines : la figure les dessine à part ; il faut au moins 1,8 pour que la tige '
                 'losange (faces à 6,5 mm de l’axe) passe entre elles (voir « coherence »)'),
        'h_t': d(4, 'mm', 'saillie de la tige au-dessus du couvercle, pour la tirer (non cotée)'),
        'ch_t': d(1.5, 'mm', 'hauteur du chanfrein de la tête de la tige (losange intérieur de la figure)'),
        'j_t': d(0.3, 'mm', 'jeu de la tige dans le couvercle'),
        'e_pt': d(1.5, 'mm', 'plateau d’extraction sous les piles : « on sort les piles en tirant la tige » (p. 75) ; la tige '
                  'porte donc les piles par dessous ; forme non publiée'),
        'jeu_pl': d(1, 'mm', 'jeu du plateau dans le logement'),
        'jeu_f': d(0.4, 'mm', 'jeu sous le plateau'),
        'e_f': d(3, 'mm', 'épaisseur du fond du boîtier (non publiée)'),
        'ch_pile': d(0.8, 'mm', 'épaulement des piles (arrondi du godet, non coté par Panasonic)'),
        'r_tet': d(0.3, 'mm', 'arrondi du téton positif'),
        'L_f': d(12, 'mm', 'longueur des deux vis CHC M4 posées sur la bride : bride (7,9) et 4 de filet dans la plaque (non publiée ; '
                 'longueur normalisée ISO 4762)'),
        'L_o': d(16, 'mm', 'longueur des deux vis CHC M4 posées sur les oreilles : oreille (2) + bride (7,9) + 6 de filet dans la plaque '
                 '(non publiée ; longueur normalisée ISO 4762)'),
        'M_f': d(4, 'mm', 'vis des coins : M4 (passage tracé de 4,45 mm, tête tracée de 6,37 mm : face plane d’une CHC M4 de dk 7 ; '
                 'FANUC emploie des vis M4 pour ce boîtier, fig. 7.3.1 (b) et (d))'),
        'k_vc': d(3, 'mm', 'hauteur des têtes fendues du capuchon (non cotée)'),
        'M_vc': d(4, 'mm', 'vis du capuchon : M4, taraudées dans les oreilles du boîtier (cercles tracés de 4,30 et 3,42 mm : filet et fond de filet)'),
        'p_vc': d(1.2, 'mm', 'profondeur de la fente des vis du capuchon'),
        'd_pvc': d(4.5, 'mm', 'passage des vis du capuchon (ISO 273, série moyenne, M4)'),
        # bornier (par analogie avec le boîtier D, fig. 7.3.1 (d), vue B)
        'x_bo': d(17.4, 'mm', FD + 'vue B, deux borniers à ± 17,4 de l’axe (44 px à 2,52 px/mm) : repris pour le boîtier C, de '
                  'la même famille (le dos du boîtier C n’est pas dessiné)'),
        'y_bo': d(16.6, 'mm', FD + 'vue B, borniers 16,6 sous l’axe'),
        'l_bo': d(24.6, 'mm', FD + 'vue B, longueur d’un bornier (62 px)'),
        'w_bo': d(8.7, 'mm', FD + 'vue B, largeur d’un bornier (22 px)'),
        'h_bo': d(6, 'mm', 'saillie des borniers sous le fond (non cotée)'),
        'p_bo': d(7.9, 'mm', FD + 'vue B, trois vis M3 par bornier au pas de 20 px'),
        'n_bo': s(6, '-', FD + '« PAN HEAD SCREW WITH WASHER (M3, 6 pcs) (use for connecting terminals to the electrode) »'),
        'M_m3': s(3, 'mm', FD + 'vue B : « pan head screw with washer, M3, 6 pcs »'),
        'L_m3': d(4, 'mm', 'vis M3 des bornes : longueur (non publiée)'),
        'D_ron': d(6, 'mm', 'rondelle étroite M3 (ISO 7092) et œillet des cosses'), 'e_ron': d(0.5, 'mm', 'épaisseur de la rondelle M3 (ISO 7092)'),
        'h_sem': d(2.4, 'mm', 'borniers : semelle isolante (forme déduite d’un bornier à barrières du commerce)'),
        'e_clo': d(1.2, 'mm', 'borniers : épaisseur des cloisons'), 'e_pg': d(0.8, 'mm', 'borniers : plages de contact'),
        'e_cos': d(0.8, 'mm', 'cosses à œillet : tôle'), 'l_cos': d(8, 'mm', 'cosses à œillet : de l’axe de la vis au fût'),
        'r_fb': d(0.9, 'mm', 'fils du câble des piles : rayon'), 'pli_fb': d(5, 'mm', 'fils : rayon de courbure'), 'l_fb': d(20, 'mm', 'fils : bout dessiné'),
        'e_joint': d(0.04, 'mm', 'jeu entre deux pièces posées l’une sur l’autre'), 'a_vb': d(35, 'deg', 'vis des bornes : serrées chacune où le filet s’arrête'),
        'h_bnd': d(6, 'mm', 'étiquette des piles : bande claire côté pôle positif'),
        'h_pl1': d(8, 'mm', 'étiquette des piles : hauteur de la désignation LR14 (CEI 60086), imprimé sans marque'), 'h_pl2': d(2.8, 'mm', 'étiquette des piles : hauteur des autres lignes'),
        'h_pl3': d(6, 'mm', 'étiquette des piles : hauteur des signes + et −'),
        # empilement en z
        'z_ct': d('e_b - e_c - jeu_c', 'mm', 'dessus des piles : sous le couvercle, lui-même affleurant la bride'),
        'z_pl': d('z_ct - A14', 'mm', 'dessous des piles = dessus du plateau'),
        'z_f': d('z_pl - e_pt - jeu_f', 'mm', 'fond du logement'),
        'P_c': d('e_f - z_f', 'mm', 'profondeur du corps sous la bride'),
        'z_top': d('e_b + H_c', 'mm', 'dessus du capuchon'),
        'p_c': d('OD + j_p', 'mm', 'pas des piles (carré de 2 × 2)'),
        # masses
        'rho_pile': d('m_pile / V_pile * 1000', 'g/cm³', 'masse volumique moyenne d’une pile : masse / volume typiques (Panasonic)'),
    }


def rrect(w, h, r):
    """Rectangle w × h centré, coins arrondis de r."""
    return {'polygone': [[f'-({w}) / 2', f'-({h}) / 2', {'conge': r}], [f'({w}) / 2', f'-({h}) / 2', {'conge': r}],
                         [f'({w}) / 2', f'({h}) / 2', {'conge': r}], [f'-({w}) / 2', f'({h}) / 2', {'conge': r}]]}


def losange(e, f):
    """Losange de demi-diagonale e (pointes sur x et y), pointes coupées par des méplats de f."""
    return {'polygone': [[e, f'-({f}) / 2'], [e, f'({f}) / 2'], [f'({f}) / 2', e], [f'-({f}) / 2', e],
                         [f'-({e})', f'({f}) / 2'], [f'-({e})', f'-({f}) / 2'], [f'-({f}) / 2', f'-({e})'],
                         [f'({f}) / 2', f'-({e})']]}


def echelle(s, rout):
    """Couche réduite (s < 1) ou agrandie (s > 1) autour de l'axe : chanfrein des contours centrés."""
    return {'c': f'({rout}) * (1 - ({s}))', 'rin': 0, 'rout': rout}


def place(forme, x, y, z=0):
    return {'transformer': {'forme': forme, 'translation': [x, y, z]}}


def pieces():
    R_b = 'hypot(W_b / 2, H_b / 2)'
    R_r = 'a_r / sqrt(2)'
    R_p = 'a_p / sqrt(2)'
    boitier = [
        {'prisme': {'contours': [rrect('W_b', 'H_b', 'r_b')],
                    'couches': [{'z': 0}, {'z': 'e_b - ch_b'},
                                {'z': 'e_b', 'chanfrein_radial': echelle('1 - ch_b / (W_b / 2)', R_b)}]}},
        {'unir': [{'prisme': {'contours': [rrect('a_r', 'a_r', 'r_r')],
                              'couches': [{'z': '-P_c'}, {'z': 'e_b + h_r - (a_r - a_r2) / 2'},
                                          {'z': 'e_b + h_r', 'chanfrein_radial': echelle('a_r2 / a_r', R_r)}]}}]},
        {'percer': [{'prisme': {'contours': [rrect('a_p', 'a_p', 'r_p')],
                                'couches': [{'z': 'z_f'}, {'z': 'e_b + h_r - (a_p3 - a_p) / 2'},
                                            {'z': 'e_b + h_r + 1',
                                             'chanfrein_radial': echelle('(a_p3 + 2) / a_p', R_p)}]}},
                    {'trou': {'d': 'd_t', 'z': [0, 'e_b'], 'centre': ['-x_t', 'y_t']}},
                    {'trou': {'d': 'd_t', 'z': [0, 'e_b'], 'centre': ['x_t', 'y_t']}},
                    {'trou': {'d': 'd_t', 'z': [0, 'e_b'], 'centre': ['-x_t', '-y_t']}},
                    {'trou': {'d': 'd_t', 'z': [0, 'e_b'], 'centre': ['x_t', '-y_t']}},
                    {'taraudage': {'M': 'M_vc', 'z': [0, 'e_b'], 'centre': ['-x_o', 0]}},
                    {'taraudage': {'M': 'M_vc', 'z': [0, 'e_b'], 'centre': ['x_o', 0]}}]},
    ]

    # capuchon : un bloc au contour de la bride, creusé et taillé
    def coin(sx, sy):
        # oreille d'angle : triangle au-delà de la diagonale à 45° (du bord haut en x_ear au bord latéral en y_band)
        return {'prisme': {'contours': [{'polygone': [[f'{sx} * (x_ear - 1)', f'{sy} * (H_b / 2 + 1)'],
                                                      [f'{sx} * (W_b / 2 + 1)', f'{sy} * (H_b / 2 + 1)'],
                                                      [f'{sx} * (W_b / 2 + 1)', f'{sy} * (y_band - 1)']]}],
                           'couches': [{'z': 'e_b + t_e'}, {'z': 'z_top + 1'}]}}

    def echancrure(sx):
        # échancrure latérale : trapèze du bord (± y_n, prolongé) au fond (± y_na, à x_n du bord)
        pente = '(y_n - y_na) / (x_n - x_c)'
        y_ext = f'y_na + {pente} * (x_n + 1)'
        return {'prisme': {'contours': [{'polygone': [[f'{sx} * (W_b / 2 + 1)', f'-({y_ext})'],
                                                      [f'{sx} * (W_b / 2 - x_n)', '-y_na'],
                                                      [f'{sx} * (W_b / 2 - x_n)', 'y_na'],
                                                      [f'{sx} * (W_b / 2 + 1)', y_ext]]}],
                           'couches': [{'z': 'e_b + t_e'}, {'z': 'z_top + 1'}]}}

    def pente(sy):
        # bande en pente du bord haut (sy = 1) ou bas (sy = −1) : de (y_band, z_top) à (H_b / 2, e_b + h_bord), prolongée de 1
        dz = '(z_top - e_b - h_bord) / (H_b / 2 - y_band)'
        return {'prisme': {'axe': 'x',
                           'contours': [{'polygone': [[f'{sy} * y_band', 'z_top'],
                                                      [f'{sy} * (H_b / 2 + 1)', f'e_b + h_bord - {dz}'],
                                                      [f'{sy} * (H_b / 2 + 1)', 'z_top + 1'],
                                                      [f'{sy} * y_band', 'z_top + 1']]}],
                           'couches': [{'z': '-W_b / 2 - 1'}, {'z': 'W_b / 2 + 1'}]}}

    def lettre(nom, contours):
        # lettre de la marque, en relief sur le dessus plat : x et y de la figure changés de signe, demi-tour de la pose (voir en tête)
        pt_mq = lambda x, y, r=0: ['-' + mm(NOMS_MQ[nom, 'x', x]), mm(NOMS_MQ['', 'y', -y])] + ([{'conge': mm(NOMS_MQ[nom, 'r', r])}] if r else [])
        return {'prisme': {'contours': [{'polygone': [pt_mq(*p) for p in c]} for c in contours], 'couches': [{'z': 'z_top - e_joint'}, {'z': 'z_top + h_mq'}]}}

    # moulée avec le capuchon, mais pièce à part : hors de l'atlas (« sans_atlas » du registre), dont le texel (0,4 mm) brouillait des traits de 0,4 mm ;
    # unie au capuchon, elle y accrochait aussi de longs triangles, et l'ombre du pied des lettres s'étalait en coin sur le dessus plat
    marque = [{'fusion': [lettre(nom, L) for nom, L in zip(('f', 'a', 'n', 'u', 'c'), MARQUE_PT)]}]

    capuchon = [
        {'prisme': {'contours': [rrect('W_b', 'H_b', 'r_b')], 'couches': [{'z': 'e_b'}, {'z': 'z_top'}]}},
        {'percer': [pente(1), pente(-1), coin(-1, 1), coin(1, 1), coin(-1, -1), coin(1, -1), echancrure(-1), echancrure(1),
                    {'prisme': {'contours': [{'entoure': {'cercles': [['-(l_rain - w_rain) / 2', 0, 'w_rain / 2'],
                                                                      ['(l_rain - w_rain) / 2', 0, 'w_rain / 2']]}}],
                                'couches': [{'z': 'z_top - p_rain'}, {'z': 'z_top + 1'}]}},
                    {'prisme': {'contours': [rrect('a_r + 2 * jeu_cap', 'a_r + 2 * jeu_cap', 'r_r + jeu_cap')],
                                'couches': [{'z': 'e_b - 1'}, {'z': 'e_b + h_r + jeu_cap'}]}},
                    {'prisme': {'contours': [losange('e_t + 2 * jeu_cap', 'f_t + 2 * jeu_cap')],
                                'couches': [{'z': 'e_b - 1'}, {'z': 'e_b + h_t + jeu_cap'}]}},
                    {'trou': {'d': 'd_lam', 'z': ['e_b', 'z_top'], 'centre': ['-x_t', 'y_t']}},
                    {'trou': {'d': 'd_lam', 'z': ['e_b', 'z_top'], 'centre': ['x_t', '-y_t']}},
                    {'trou': {'d': 'd_lam', 'z': ['e_b + t_e', 'z_top'], 'centre': ['x_t', 'y_t']}},
                    {'trou': {'d': 'd_lam', 'z': ['e_b + t_e', 'z_top'], 'centre': ['-x_t', '-y_t']}},
                    {'trou': {'d': 'd_t', 'z': ['e_b', 'e_b + t_e'], 'centre': ['x_t', 'y_t']}},
                    {'trou': {'d': 'd_t', 'z': ['e_b', 'e_b + t_e'], 'centre': ['-x_t', '-y_t']}},
                    {'trou': {'d': 'd_pvc', 'z': ['e_b', 'e_b + t_e'], 'centre': ['-x_o', 0]}},
                    {'trou': {'d': 'd_pvc', 'z': ['e_b', 'e_b + t_e'], 'centre': ['x_o', 0]}}]},
    ]

    couvercle = [
        {'prisme': {'contours': [rrect('a_p - 2 * jeu_l', 'a_p - 2 * jeu_l', 'r_c')],
                    'couches': [{'z': 'e_b - e_c'}, {'z': 'e_b'}]}},
        {'percer': [{'prisme': {'contours': [losange('e_t + j_t', 'f_t + j_t')], 'couches': [{'z': 'e_b - e_c - 1'}, {'z': 'e_b + 1'}]}},
                    {'trou': {'d': 'd_l', 'z': ['e_b - e_c', 'e_b'], 'centre': [0, 'y_l1']}},
                    {'trou': {'d': 'd_l', 'z': ['e_b - e_c', 'e_b'], 'centre': ['-x_l2', '-y_l2']}},
                    {'trou': {'d': 'd_l', 'z': ['e_b - e_c', 'e_b'], 'centre': ['x_l2', '-y_l2']}}]},
    ]

    tige = [{'prisme': {'contours': [losange('e_t', 'f_t')],
                        'couches': [{'z': 'z_pl'}, {'z': 'e_b + h_t - ch_t'},
                                    {'z': 'e_b + h_t', 'chanfrein_radial': echelle('e_i / e_t', 'hypot(e_t, f_t / 2)')}]}}]

    plateau = [{'prisme': {'contours': [rrect('a_p - 2 * jeu_pl', 'a_p - 2 * jeu_pl', 'r_p')],
                           'couches': [{'z': 'z_pl - e_pt'}, {'z': 'z_pl'}]}}]

    # une pile C, borne négative en z = 0, téton en z = A14
    pile = {'revolution': {'profil': [[0, 'E14'], ['C14 / 2', 'E14'], ['C14 / 2 + E14', 0], ['OD / 2', 0, {'conge': 'ch_pile'}],
                                      ['OD / 2', 'A14 - G14', {'conge': 'ch_pile'}], ['F14 / 2', 'A14 - G14'],
                                      ['F14 / 2', 'A14', {'conge': 'r_tet'}], [0, 'A14']]}}
    haut = {'transformer': {'forme': pile, 'translation': [0, 0, 0]}}
    bas = {'transformer': {'forme': pile, 'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [0, 0, 0]}}

    def pile_en(f, x, y, z):
        g = json.loads(json.dumps(f))
        g['transformer']['translation'] = [x, y, z]
        return g

    piles = [{'fusion': [pile_en(haut, '-p_c / 2', 'p_c / 2', 'z_pl'), pile_en(haut, 'p_c / 2', '-p_c / 2', 'z_pl'),
                         pile_en(bas, 'p_c / 2', 'p_c / 2', 'z_ct'), pile_en(bas, '-p_c / 2', '-p_c / 2', 'z_ct')]}]

    def etiquettes(z0, z1, e, r='OD / 2'):
        f = {'revolution': {'profil': [[r, z0], [f'OD / 2 + {e}', z0], [f'OD / 2 + {e}', z1], [r, z1]]}}
        return [{'fusion': [{'transformer': {'forme': f, 'translation': [x, y, 'z_pl']}} for x, y in (('-p_c / 2', 'p_c / 2'), ('p_c / 2', '-p_c / 2'))]
                 + [{'transformer': {'forme': f, 'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [x, y, 'z_ct']}} for x, y in (('p_c / 2', 'p_c / 2'), ('-p_c / 2', '-p_c / 2'))]}]

    def imprime():
        """Impression du film, deux fois autour de chaque pile : désignation, tension, polarités."""
        t = lambda x, h, z, a: {'transformer': {'forme': {'texte': {'t': x, 'h': h, 'z': ['-e_joint', '2 * e_joint'], 'centre': [0, z], 'cylindre': 'OD / 2 + e_joint'}}, 'rotation': [{'axe': 'z', 'angle': a}]}}
        zm = '(A14 - G14 - h_bnd) / 2'
        f = [t(x, h, z, a) for a in ('a_vb', 'a_vb + 180') for x, h, z in (
            ('LR14', 'h_pl1', zm), ('C   1,5 V', 'h_pl2', f'{zm} + h_pl1'), ('ALCALINE', 'h_pl2', f'{zm} - h_pl1'), ('+', 'h_pl3', 'A14 - G14 - h_bnd - h_pl3'), ('−', 'h_pl3', 'h_pl3'))]
        f = {'fusion': f}
        return [{'fusion': [{'transformer': {'forme': f, 'translation': [x, y, 'z_pl']}} for x, y in (('-p_c / 2', 'p_c / 2'), ('p_c / 2', '-p_c / 2'))]
                 + [{'transformer': {'forme': f, 'rotation': [{'axe': 'x', 'angle': 180}], 'translation': [x, y, 'z_ct']}} for x, y in (('p_c / 2', 'p_c / 2'), ('-p_c / 2', '-p_c / 2'))]}]

    # vis fendues du capuchon (tête coupée par le bord, comme sur la figure)
    vis_c = {'revolution': {'profil': [[0, 'e_b + t_e'], ['d_vc / 2', 'e_b + t_e'], ['d_vc / 2', 'e_b + t_e + k_vc', {'chanfrein': 0.5}],
                                       [0, 'e_b + t_e + k_vc']]}}
    fente = {'boite': {'x': ['-f_vc / 2', 'f_vc / 2'], 'y': ['-d_vc / 2 - 1', 'd_vc / 2 + 1'],
                       'z': ['e_b + t_e + k_vc - p_vc', 'e_b + t_e + k_vc + 1']}}
    vis_capuchon = [
        {'fusion': [place(vis_c, '-x_o', 0), place(vis_c, 'x_o', 0)]},
        {'percer': [place(fente, '-x_o', 0), place(fente, 'x_o', 0),
                    {'boite': {'x': ['-W_b / 2 - d_vc', '-W_b / 2'], 'y': ['-d_vc', 'd_vc'], 'z': [0, 'z_top + 1']}},
                    {'boite': {'x': ['W_b / 2', 'W_b / 2 + d_vc'], 'y': ['-d_vc', 'd_vc'], 'z': [0, 'z_top + 1']}}]},
    ]

    vis_fixation = [{'vis_iso4762': {'d': 'M_f', 'L': 'L_f', 'z_appui': 'e_b', 'sens': -1,
                                     'centres': [['-x_t', 'y_t'], ['x_t', '-y_t']]}}]
    # les deux autres coins : la vis traverse l'oreille du capuchon (t_e) avant la bride
    vis_oreilles = [{'vis_iso4762': {'d': 'M_f', 'L': 'L_o', 'z_appui': 'e_b + t_e', 'sens': -1,
                                     'centres': [['x_t', 'y_t'], ['-x_t', '-y_t']]}}]

    # bornier à barrières : semelle, quatre cloisons, une plage étamée et une vis M3 à rondelle par borne ; un fil rouge et un fil noir par bornier
    def bloc(sx):
        x = f'{sx} * x_bo'
        y = ['-y_bo - w_bo / 2', '-y_bo + w_bo / 2']
        return [{'boite': {'x': [f'{x} - l_bo / 2', f'{x} + l_bo / 2'], 'y': y, 'z': ['-P_c - h_sem', '-P_c']}}] + [
            {'boite': {'x': [f'{x} + ({t}) * p_bo - e_clo / 2', f'{x} + ({t}) * p_bo + e_clo / 2'], 'y': y, 'z': ['-P_c - h_bo', '-P_c - h_sem - e_joint']}}
            for t in ('-1 - 1 / 2', '-1 / 2', '1 / 2', '1 + 1 / 2')]

    bornier = [{'fusion': bloc(-1) + bloc(1)}]
    bornes = [(f'{sx} * x_bo + {i} * p_bo', i) for sx in (-1, 1) for i in (-1, 0, 1)]
    z_pg = '-P_c - h_sem - e_joint'
    plages = [{'fusion': [{'boite': {'x': [f'{x} - p_bo / 2 + e_clo', f'{x} + p_bo / 2 - e_clo'], 'y': ['-y_bo - w_bo / 2 + e_clo / 2', '-y_bo + w_bo / 2 - e_clo / 2'], 'z': [f'{z_pg} - e_pg', z_pg]}}
                          for x, _ in bornes]}]
    z_ro = f'{z_pg} - e_pg - e_cos - 2 * e_joint'
    vis_bornier = [{'fusion': [f for (x, _), a in zip(bornes, (0, 90, 'a_vb', '2 * a_vb', '-a_vb', 180)) for f in (
        {'transformer': {'forme': {'vis': {'norme': 'vis_iso7045', 'd': 'M_m3', 'L': 'L_m3', 'filet': True}}, 'rotation': [{'axe': 'z', 'angle': a}], 'translation': [x, '-y_bo', f'{z_ro} - e_ron - e_joint']}},
        {'prisme': {'contours': [{'cercle': {'r': 'D_ron / 2', 'centre': [x, '-y_bo']}}, {'cercle': {'r': 'M_m3 / 2 + e_joint', 'centre': [x, '-y_bo']}}],
                    'couches': [{'z': f'{z_ro} - e_ron'}, {'z': z_ro}]}})]}]
    fils = {1: [x for x, i in bornes if i == 1], -1: [x for x, i in bornes if i == -1]}

    def cosse(x):
        # cosse à œillet : plage percée, fût serti sur le fil
        z = f'{z_pg} - e_pg - e_joint'
        return [{'prisme': {'contours': [{'cercle': {'r': 'D_ron / 2', 'centre': [x, '-y_bo']}}, {'cercle': {'r': 'M_m3 / 2 + e_joint', 'centre': [x, '-y_bo']}}], 'couches': [{'z': f'{z} - e_cos'}, {'z': z}]}},
                {'boite': {'x': [f'{x} - r_fb', f'{x} + r_fb'], 'y': ['-y_bo - l_cos', '-y_bo - D_ron / 2 + e_joint'], 'z': [f'{z} - e_cos', z]}},
                {'transformer': {'forme': {'revolution': {'profil': [['r_fb', 0], ['r_fb + e_cos', 0], ['r_fb + e_cos', 'l_cos'], ['r_fb', 'l_cos']], 'segments': 16}},
                                 'rotation': [{'axe': 'x', 'angle': 90}], 'translation': [x, '-y_bo - l_cos + e_joint', f'{z} - r_fb - e_cos']}}]

    def fil_b(x):
        z = f'{z_pg} - e_pg - e_joint - r_fb - e_cos'
        return {'tube': {'chemin': [[x, '-y_bo - l_cos', z], [x, '-y_bo - 2 * l_cos - pli_fb', z], [x, '-y_bo - 2 * l_cos - pli_fb', f'{z} - l_fb']], 'r': 'r_fb - e_joint', 'pli': 'pli_fb', 'segments_section': 12, 'pas': 6}}

    def P(nom, grp, mat, msrc, role, ecl, fiche, cons, carter=False, detail=False):
        # detail : pièce de l'intérieur, que l'atelier lit à la première ouverture de l'écorché (niveau « interieur » du site) ; la bride, le capuchon
        # et leurs vis, qu'on voit sur la plaque arrière en vue normale, sont lus au départ
        return {'nom': nom, 'groupe': grp, 'matiere': mat, 'matiere_source': {'deduite': msrc}, 'role': role, 'animation': 'fixe',
                'eclate': [ecl], 'fiche': fiche, 'carter': carter, 'detail': detail, 'construction': cons}

    PL = 'matière non publiée par FANUC : boîtier isolant moulé (il porte les bornes des piles, fig. 7.3.1 (d))'
    PN = PL + ' ; teinte noire : celle du couvercle carré des piles de la CAO du SR-3iA (matière « noir_mat »), le seul indice de couleur'
    return [
        P('boitier', 'piles4c', 'peinture_noire', PN,
          'boîtier (« Battery case ») : bride {W_b} × {H_b} vissée sur le panneau du socle, logement de {a_p} pour les {n_piles} '
          'piles', 0, 'boite_piles', boitier, carter=True),
        P('capuchon', 'piles4c', 'peinture_noire', PN,
          'capuchon (« Case cap ») : on le retire pour changer les piles (fig. 7.3.1 (a)) ; un coup de maillet en plastique sur '
          'le côté s’il colle', 8.5, 'boite_piles', capuchon, carter=True),
        P('capuchon_marque', 'piles4c', 'peinture_noire', 'moulée avec le capuchon : même matière, même teinte',
          'marque « FANUC » moulée en relief sur le capuchon, en bas à droite (fig. 7.3.1 (a))', 8.5, 'boite_piles', marque, carter=True),
        P('vis_capuchon', 'piles4c', 'acier', 'vis en acier (finition non publiée)',
          'deux vis à tête fendue M{M_vc} qui tiennent le capuchon, dans les échancrures des côtés', 9.5, 'piles_vis', vis_capuchon),
        P('vis_fixation', 'piles4c', 'acier_phosphate', 'vis CHC en acier noirci (ISO 4762, finition non publiée)',
          'deux des quatre vis CHC M{M_f} d’angle (la vue A de la fig. 5.2 (b) en montre quatre) : fixent la bride sur la plaque '
          'arrière, dans les puits du capuchon', 1.5, 'piles_vis', vis_fixation),
        P('vis_oreilles', 'piles4c', 'acier_phosphate', 'vis CHC en acier noirci (ISO 4762, finition non publiée)',
          'les deux autres vis CHC M{M_f} d’angle : elles traversent les oreilles du capuchon et le tiennent sur la bride, sur la '
          'plaque arrière (fig. 5.2 (b), vue A)', 11.5, 'piles_vis', vis_oreilles),
        P('couvercle_boitier', 'piles4c_piles', 'plastique', PL,
          'couvercle du logement (« lid of battery box ») : on desserre sa vis et on le soulève (p. 75)', 6.5, 'boite_piles',
          couvercle, detail=True),
        P('tige_extraction', 'piles4c_piles', 'polyamide', 'matière non publiée : pièce plastique',
          'tige au centre du logement : « on sort les piles en tirant cette tige » (fig. 7.3.1 (a))', 5, 'boite_piles', tige, detail=True),
        P('plateau_extraction', 'piles4c_piles', 'polyamide', 'matière non publiée : pièce plastique',
          'plateau sous les piles, porté par la tige (déduit : la tige ne peut sortir les piles qu’en les portant)', 5,
          'boite_piles', plateau, detail=True),
        P('piles', 'piles4c_piles', 'acier', 'godet en acier des piles alcalines (enveloppe métallique ; la fiche Panasonic ne '
                                               'précise pas la matière)',
          '{n_piles} piles alcalines C (LR14), 1,5 V, en série : φ{OD} × {A14}, {m_pile} g chacune ; à changer tous les ans, '
          'robot SOUS TENSION', 5.5, 'pile_c', piles, detail=True),
        P('bornier', 'piles4c', 'puce', 'matière non publiée : borniers isolants noirs à cloisons',
          'deux borniers au dos du boîtier, où se branche le câble des piles (par analogie avec le boîtier externe, fig. 7.3.1 (d))',
          -1.5, 'piles_bornier', bornier, detail=True),
        P('vis_bornier', 'piles4c', 'acier', 'vis M3 à rondelle (finition non publiée)',
          '{n_bo} vis M3 à tête cylindrique et rondelle des bornes (fig. 7.3.1 (d) : « pan head screw with washer, M3, 6 pcs »)',
          -1.9, 'piles_bornier', vis_bornier, detail=True),
        P('bornier_plages', 'piles4c', 'etain', 'plages de contact étamées (non publiées)', 'plages de contact du bornier, sous les vis', -1.6, 'piles_bornier', plages, detail=True),
        P('bornier_cosses', 'piles4c', 'etain', 'cosses à œillet étamées (non publiées)', 'cosses à œillet du câble des piles', -1.75, 'cable', [{'fusion': [f for L in fils.values() for x in L for f in cosse(x)]}],
          detail=True),
        P('bornier_fils_rouge', 'piles4c', 'gaine_rouge', 'fils isolés (couleurs non publiées)', 'câble des piles : fils + (6 V vers les codeurs), coupés ici', -1.75, 'cable', [{'fusion': [fil_b(x) for x in fils[1]]}],
          detail=True),
        P('bornier_fils_noir', 'piles4c', 'caoutchouc', 'fils isolés (couleurs non publiées)', 'câble des piles : fils −, coupés ici', -1.75, 'cable', [{'fusion': [fil_b(x) for x in fils[-1]]}], detail=True),
        P('piles_etiquette', 'piles4c_piles', 'gaine_bleue', 'film imprimé (teinte non publiée)', 'film imprimé des piles', 5.5, 'pile_c', etiquettes('ch_pile + e_clo', 'A14 - G14 - ch_pile - e_clo', 'e_joint'),
          detail=True),
        P('piles_bande', 'piles4c_piles', 'serigraphie', 'encre blanche', 'bande imprimée côté pôle positif', 5.5, 'pile_c', etiquettes('A14 - G14 - h_bnd - ch_pile', 'A14 - G14 - h_bnd', '2 * e_joint', 'OD / 2 + e_joint'), detail=True),
        P('piles_texte', 'piles4c_piles', 'serigraphie', 'encre blanche (texte réduit à la désignation normalisée, sans marque)', 'désignation LR14, tension et polarités', 5.5, 'pile_c', imprime(), detail=True),
        P('vis_capuchon_filet', 'piles4c', 'acier', 'vis en acier (finition non publiée)', 'tige filetée des deux vis du capuchon', 9.5, 'piles_vis',
          [{'fusion': [{'filetage': {'d': 'M_vc', 'z': [1, 'e_b + t_e - e_joint'], 'centre': [x, 0]}} for x in ('-x_o', 'x_o')]}], detail=True),
    ]


def fiche():
    C = cotes()
    pcs = pieces()
    autres = [p['nom'] for p in pcs if p['nom'] != 'piles']
    return {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'piles4c', 'nom': 'boitier_piles_4c_fanuc',
                     'titre': 'Boîtier à 4 piles C du SR-3iA (piles de sauvegarde des codeurs, A98L-0031-0027)',
                     'fabricant': 'FANUC', 'reference': 'A98L-0031-0027 (4 × LR14) ; boîtier B-84024EN fig. 7.3.1 (a)',
                     'type': 'boîtier de piles de sauvegarde, capuchon vissé, tige d’extraction',
                     'demande': 'Plan des fiches, n° 14 : boîtier à 4 piles C LR14 (A98L-0031-0027) : couvercle, couvercle du '
                                'boîtier, tige d’extraction ([FANUC-SR] § 7.3.1).'},
        'sources': SOURCES,
        'cotes': C,
        'coherence': [
            {'titre': 'Échelle de la plaque : le même capuchon mesuré sur le SR-3iA (fig. 5.2 (b)) et sur le SR-6iA (fig. 5.2 (e))',
             'a': 'W_cap', 'b': 'W_cap6', 'tol': 0.02, 'relative': True},
            {'titre': 'Échelle de la plaque : la plaque de raccordement a la même hauteur sur le SR-3iA (fig. 1.2 (a)) et le SR-6iA (fig. 1.2 (b))',
             'a': 'H_pl', 'b': 'H_pl6', 'tol': 0.01, 'relative': True},
            {'titre': 'Échelle de la fig. 7.3.1 (a) : hauteur de la bride tracée (89,22 pt × k) contre celle du capuchon de la vue A',
             'a': 'H_pt * k', 'b': 'H_cap', 'tol': 0.01, 'relative': True},
            {'titre': 'Échelle de la fig. 7.3.1 (a) recoupée : passage des vis des coins (5,16 pt × k) contre une M4 en série moyenne (ISO 273)',
             'a': 'd_t', 'b': 'd_pass_M4', 'tol': 0.03, 'relative': True},
            {'titre': 'Échelle de la fig. 7.3.1 (a) : la face plane de la tête tracée (7,38 pt × k) tient dans la tête d’une CHC M4 '
                      '(dk 7, tête chanfreinée)',
             'a': 'd_tete_pt * k', 'b': 'dk_M4', 'tol': 0.12, 'relative': True},
            {'titre': 'Les cercles des piles de la fig. 7.3.1 (a) sont schématiques : φ tracé (27,36 pt × k) contre φ 26,2 d’une pile C '
                      '(l’échelle ne vient pas des piles)',
             'a': 'd_pile_pt * k', 'b': 'OD', 'tol': 0.12, 'relative': True},
            {'titre': 'Volume typique Panasonic = cylindre enveloppe φOD × A (26,9 cm³)', 'a': 'pi / 4 * OD ** 2 * A14',
             'b': 'V_pile', 'tol': 0.01, 'relative': True},
            {'titre': 'Fig. 7.3.1 (d) : bride + capuchon mesurés sur le scan contre 106 − 92 cotés', 'a': 'e_b_D + H_c_D',
             'b': 'L_D - P_D', 'tol': 0.5},
            {'titre': 'Fig. 7.3.1 (d) : les 4 piles D (2 × φ34,2) logent dans le corps de 78', 'a': '2 * OD20', 'b': 'C_D', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Les 4 piles C logent dans le logement, plateau compris', 'a': 'p_c + OD', 'b': 'a_p - 2 * jeu_pl', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'La tige losange passe entre les piles (face du losange contre le flanc des piles, sur la diagonale)',
             'a': '(e_t + f_t / 2) / sqrt(2)', 'b': 'p_c / sqrt(2) - OD / 2', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'La pointe du losange ne touche pas les piles', 'a': 'OD / 2', 'b': 'hypot(p_c / 2 - e_t, p_c / 2)', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Le capuchon couvre la tige', 'a': 'e_b + h_t + jeu_cap', 'b': 'z_top - p_rain', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Les têtes fendues logent dans les échancrures', 'a': 'd_vc / 2', 'b': 'y_na', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'Têtes M4 dans les trous du capuchon', 'a': 'dk_M4', 'b': 'd_lam', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'La tête d’une vis d’oreille (4 mm de haut) ne dépasse pas le dessus du capuchon',
             'a': 'e_b + t_e + 4', 'b': 'z_top', 'tol': 0, 'comparaison': 'inferieur'},
            {'titre': 'La marque tient sur le dessus plat du capuchon, au-dessus de la bande en pente', 'a': 'y_mq', 'b': 'y_band', 'tol': 0,
             'comparaison': 'inferieur'},
            {'titre': 'La marque s’arrête avant l’échancrure de droite', 'a': 'x_mq', 'b': 'W_b / 2 - x_n', 'tol': 0, 'comparaison': 'inferieur'}],
        'groupes': [{'nom': 'piles4c', 'parent': None, 'role': 'boîtier, capuchon, vis et borniers : fixes sur le socle'},
                    {'nom': 'piles4c_piles', 'parent': 'piles4c', 'role': 'couvercle, tige, plateau et piles : ce qu’on sort pour '
                                                                          'changer les piles'}],
        'pieces': pcs,
        'rapports': {},
        'integration': {'titre': 'boîtier à piles', 'titre_de': 'le boîtier à piles', 'u': 10, 'ao': 6, 'lmin': 40, 'appui': 0},
        'fiches': {
            'piles_bornier': {'t': 'Borniers des piles', 'cat': 'energie', 'r': 'Au dos du boîtier : le câble des piles s’y visse, + et −, vers la mémoire des codeurs.'},
            'piles_vis': {'t': 'Vis du boîtier à piles', 'cat': 'struct', 'r': 'Tiennent la bride sur le panneau du socle, et le capuchon sur la bride.'}},
        'sous_ensembles': [{'id': 'piles4c', 't': 'Boîtier à piles', 'cat': 'energie',
                            'pieces': [p['nom'] for p in pcs],
                            'r': 'Quatre piles C de 1,5 V en série gardent la position des codeurs quand le robot est hors tension. '
                                 'On les change tous les ans, robot sous tension : capuchon, couvercle, puis on tire la tige.'}],
        'apercu': {'facteur_eclate': 1.0,
                   'coupes': [{'boite': [-400, -400, 400, -0.013, -400, 400],
                               'vues': [{'nom': 'coupe_tige', 'cible': [0, 0, -15], 'azimut': -90, 'elevation': 12,
                                         'distance': 0.2, 'focale': 50}]},
                              {'boite': [-400, -400, 400, 'p_c / 2', -400, 400],
                               'vues': [{'nom': 'coupe_piles', 'cible': [0, 'p_c / 2', -15], 'azimut': -60, 'elevation': 20,
                                         'distance': 0.2, 'focale': 50}]}]},
        'controle': {'tolerance': 0.05, 'contacts_serres': [['piles_texte', 'piles_etiquette'], ['capuchon_marque', 'capuchon'], ['vis_capuchon', 'boitier'], ['vis_capuchon_filet', 'boitier'], ['vis_bornier', 'bornier'], ['vis_bornier', 'bornier_plages'], ['vis_fixation', 'boitier'],
                                                             ['bornier_cosses', 'bornier_fils_rouge'], ['bornier_cosses', 'bornier_fils_noir']],
                     'boite': {'x_min': '-W_b / 2', 'x_max': 'W_b / 2', 'y_max': 'H_b / 2', 'z_max': 'z_top + h_mq'},
                     'mesures': [{'piece': 'piles', 'composantes': 'n_piles', 'z_min': 'z_pl', 'z_max': 'z_ct'},
                                 {'piece': 'bornier_plages', 'composantes': 'n_bo'},
                                 {'piece': 'capuchon', 'z_min': 'e_b', 'z_max': 'z_top'},
                                 {'piece': 'capuchon_marque', 'composantes': 5, 'z_max': 'z_top + h_mq'},
                                 {'piece': 'tige_extraction', 'z_max': 'e_b + h_t'}],
                     'masse': {'attendu': 'n_piles * m_pile / 1000', 'tol': 0.05, 'exclure': autres,
                               'masses_volumiques': {'acier': 'rho_pile'}}},
        'budget': {'corde': 0.02, 'triangles': 60000, 'piece': 20000, 'site': {'mini': 32}},
    }


if __name__ == '__main__':
    F = fiche()
    avec_filets(F, 'vis_fixation', 'vis_oreilles')
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as h:
        json.dump(F, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(SORTIE, len(F['cotes']), 'cotes')

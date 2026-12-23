"""Étiquettes du LR Mate 200iD en géométrie (nettes à toute distance, sans texture).

« Transportation label » : [FANUC-LR] (B-83494EN/06) § 4 (1), fig. 4 (a), p. s-3, version « except 7C/7LC » : cadre noir à coins ronds, triangle d'avertissement, robot en
position de transport sur ses élingues, « >100kg », « >100kg × 4 », « >80kg × 4 ». Redessinée ici d'après la figure, traits simplifiés. Le manuel ne donne ni la taille ni la place :
DÉDUITES (60 mm de large, sur le plat du couvercle de la tourelle, où l'atelier avait un triangle « attention » qui ne figure pas parmi les étiquettes du § 4)."""
import json
import os

import numpy as np

BLANC = {'name': 'etiquette_blanche', 'pbrMetallicRoughness': {'baseColorFactor': [0.78, 0.78, 0.76, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.42}, 'sans_atlas': True}
# Dessin en unités de la figure (y vers le bas), cadre de 0 à 1069 × 0 à 842
LARGEUR, HAUTEUR = 1069.0, 842.0


def _texte(s, x, y, h):
    """Contours d'un texte dans la police au trait du projet (police_trait.json) : bord gauche x, ligne de base y, capitales de hauteur h."""
    from shapely import affinity
    from shapely.geometry import LineString, Polygon
    from shapely.ops import unary_union
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender', 'police_trait.json'), encoding='utf-8') as f:
        G = json.load(f)
    G['>'] = G.get('>') or {'l': 5.0, 'g': LineString([(0.5, 5.6), (4.5, 3.5), (0.5, 1.4)]).buffer(0.47, cap_style=2)}
    G['×'] = G.get('×') or {'l': 4.6, 'g': unary_union([LineString([(0.6, 1.8), (4.0, 5.2)]).buffer(0.47, cap_style=2), LineString([(0.6, 5.2), (4.0, 1.8)]).buffer(0.47, cap_style=2)])}
    k, out = h / 7.0, []
    for c in s:
        e = G.get(c)
        if e is None or c == ' ':
            x += 3.0 * k; continue
        g = e.get('g') or unary_union([Polygon(q[0], q[1:]).buffer(0) for q in e['c']])
        out.append(affinity.translate(affinity.scale(g, k, -k, origin=(0, 0)), x, y)); x += (e['l'] + 0.9) * k
    return unary_union(out)


def dessin():
    """(fond blanc, encre noire) : deux géométries shapely, en unités de la figure."""
    from shapely.geometry import LineString, Point, Polygon, box
    from shapely.ops import unary_union
    trait = lambda pts, e=6.0: LineString(pts).buffer(e / 2, cap_style=1, join_style=1, quad_segs=4)
    rond = lambda x, y, r, e=6.0: Point(x, y).buffer(r, quad_segs=12).exterior.buffer(e / 2)
    fond = box(70, 70, LARGEUR - 70, HAUTEUR - 70).buffer(70, quad_segs=12)
    L = [fond.difference(box(70, 70, LARGEUR - 70, HAUTEUR - 70).buffer(40, quad_segs=12))]                       # cadre

    def fleche(x0, x1, y):
        return [trait([(x0, y), (x1, y)], 5), trait([(x0 + 24, y - 14), (x0, y), (x0 + 24, y + 14)], 5)]
    # triangle d'avertissement
    t = Polygon([(162, 82), (238, 212), (86, 212)])
    L += [t.buffer(18, quad_segs=8).difference(t.buffer(2, quad_segs=6)), Polygon([(152, 100), (172, 100), (166, 176), (158, 176)]).buffer(3), Point(162, 194).buffer(10)]
    # crochet, élingues, robot (d'après la figure : contours principaux)
    L += [rond(404, 130, 37), rond(404, 130, 17), rond(400, 84, 8), trait([(381, 100), (384, 70), (418, 70), (420, 100)])]
    L += [trait([(400, 150), (300, 604)]), trait([(410, 150), (514, 604)])]
    arc = lambda cx, cy, r, a0, a1, n=14: [(cx + r * np.cos(np.radians(a)), cy + r * np.sin(np.radians(a))) for a in np.linspace(a0, a1, n)]
    L += [trait(arc(312, 278, 66, 190, 296) + [(496, 334), (566, 412)] + arc(532, 440, 44, -40, 122) + [(392, 376)])]                          # coude et avant-bras
    L += [trait([(246, 290), (274, 314), (346, 446), (384, 534)]), trait(arc(308, 288, 44, 160, 320) + [(406, 392)] + arc(372, 420, 41, -40, 150) + [(266, 306)]), trait([(392, 376), (446, 456), (492, 498)])]        # bras
    L += [trait(arc(428, 344, 30, 90, 300) + [(556, 430)] + arc(540, 446, 24, -40, 130) + [(420, 372)]), box(508, 470, 572, 508).exterior.buffer(3), box(518, 508, 562, 514)]        # flanc de l'avant-bras, bride
    L += [trait([(344, 624), (360, 600), (394, 520)] + arc(440, 530, 58, 200, 350) + [(500, 560), (468, 600), (466, 624)])]                    # tourelle
    L += [trait([(282, 624), (366, 624), (384, 648), (434, 648), (452, 624), (534, 624), (534, 658), (282, 658), (282, 624)]), Point(376, 642).buffer(7), Point(438, 642).buffer(7)]       # barre de transport
    for x in (296, 518):
        L += [trait([(x - 18, 644), (x - 18, 614)] + arc(x, 614, 18, 180, 360) + [(x + 18, 644)], 7), box(x - 28, 630, x + 28, 652).exterior.buffer(3)]                # manilles
    L += [trait([(330, 658), (330, 674), (318, 674), (318, 795), (482, 795), (476, 658)]), box(322, 789, 484, 802).exterior.buffer(3), trait([(292, 684), (286, 704), (292, 730), (286, 762), (292, 784)]), trait([(292, 684), (318, 690)]), trait([(292, 784), (318, 778)])]          # socle, connecteur
    # charge hachurée
    c = box(76, 597, 245, 764); L += [c.exterior.buffer(3)] + [LineString([(76 + d, 764), (76 + d + 168, 597)]).intersection(c).buffer(1.2) for d in range(-140, 168, 28) if LineString([(76 + d, 764), (76 + d + 168, 597)]).intersects(c)]
    # manille en détail
    L += [box(598, 474, 750, 625).exterior.buffer(3), trait([(638, 572), (638, 530)] + arc(674, 530, 36, 180, 360) + [(710, 572)], 17), box(616, 558, 660, 602).exterior.buffer(3), box(690, 558, 732, 602).exterior.buffer(3), trait([(660, 580), (690, 580)], 12)]
    # flèches et masses
    L += fleche(456, 696, 130) + fleche(466, 696, 341) + fleche(314, 590, 590)[1:] + [trait([(590, 548), (462, 548), (314, 590)], 5)]
    L += [_texte('>100kg', 712, 156, 52), _texte('>100kg×4', 712, 367, 52), _texte('>80kg×4', 660, 720, 52)]
    # détails cachés par ce qui passe devant : la figure les laisse transparents, comme ici
    return fond, unary_union([g.buffer(0) for g in L]).intersection(fond)


def poser(centre, droite, haut, largeur, decol=(0.15, 0.3)):
    """Étiquette sur un plat : centre (mm), axes « droite » et « haut » de la lecture, largeur. Rend deux prims (P, N, F, matière) : fond blanc et encre."""
    from faire_atelier_glb import NOIR_MARQUAGE
    from fonderie import _reunir, _trianguler
    u, v = np.asarray(droite, float), np.asarray(haut, float); n = np.cross(u, v); k = largeur / LARGEUR
    out = []
    for g, d, mat in zip(dessin(), decol, (BLANC, NOIR_MARQUAGE)):
        M = []
        for q in getattr(g, 'geoms', [g]):
            q = q.simplify(1.0)
            if q.geom_type != 'Polygon' or q.area < 20:
                continue
            C = [np.asarray(c.coords)[:-1] for c in [q.exterior] + list(q.interiors)]
            xy = np.concatenate(C); T = _trianguler(xy, np.cumsum([len(c) for c in C]))
            X = np.asarray(centre, float) + d * n + k * (xy[:, :1] - LARGEUR / 2) * u + k * (HAUTEUR / 2 - xy[:, 1:]) * v
            fn = np.cross(X[T[:, 1]] - X[T[:, 0]], X[T[:, 2]] - X[T[:, 0]]) @ n
            T[fn < 0] = T[fn < 0][:, ::-1]
            M.append((X, np.tile(n, (len(X), 1)), T))
        P, N, F = _reunir(M)
        out.append((P, N, F.ravel(), mat))
    return out

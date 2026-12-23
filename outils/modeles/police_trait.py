"""Police des marquages en relief (forme « texte » des fiches) : chaque caractère est dessiné par la ligne moyenne de ses traits (droites et arcs), puis
épaissi (shapely). Le dessin est celui d'une écriture technique droite, à trait constant, comme la gravure et le tampographie des plaques (proportions
de l'ISO 3098, type B : hauteur h, trait h / 7,5, bas de casse 5/7 h ; formes simplifiées, dessin propre au projet : aucune fonte tierce).

    outils/.venv/Scripts/python.exe outils/modeles/police_trait.py [apercu.png]

Écrit outils/modeles/blender/police_trait.json, lu par spec_composant.py (dans Blender aussi, où shapely n'existe pas) :
{caractère: {"l": largeur, "c": [[contour extérieur, trou…], …]}}, capitales de 7 de haut, ligne de base en y = 0. La clé « gras » porte la même table à trait
épaissi (GRAS : noms de marque et désignations des plaques signalétiques ; option « gras » de la forme « texte »)."""
import json
import math
import os
import sys

from shapely import affinity
from shapely.geometry import LineString, box
from shapely.ops import unary_union

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, 'blender', 'police_trait.json')
E = 0.94                                   # épaisseur du trait (h = 7)
GRAS = 0.3                                 # écriture grasse : trait épaissi d'autant de chaque côté, puis ramené à la hauteur 7 (trait de 1,42, h / 5)
B, T, M = E / 2, 7 - E / 2, 3.6            # lignes moyennes : bas, haut des capitales, milieu
X = 5 - E / 2                              # haut des minuscules
L = E / 2


def arc(cx, cy, rx, ry, a0, a1, n=None):
    n = n or max(3, int(abs(a1 - a0) / 18))
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def tourne(P, cx, cy):                     # demi-tour autour de (cx, cy)
    return [(2 * cx - x, 2 * cy - y) for x, y in P]


def rond(cx, cy, rx, ry):
    return arc(cx, cy, rx, ry, 0, 360, 20)


def ovale(cx, y0, y1, r):                  # anneau à flancs droits (O, 0, U…)
    P = arc(cx, y1 - r, r, r, 0, 180) + arc(cx, y0 + r, r, r, 180, 360)
    return P + P[:1]


_six = [arc(4.35, 2.35, 3.9, 4.35, 180, 104), rond(2.25, 2.25, 1.8, 1.8)]
G = {
    'A': [[(0.25, -0.5), (2.35, 6.75), (4.45, -0.5)], [(0.9, 2.05), (3.8, 2.05)]],
    'B': [[(L, B), (L, T), (2.3, T)] + arc(2.3, (T + M) / 2, 1.55, (T - M) / 2, 90, -90) + [(L, M)], [(2.3, M)] + arc(2.3, (M + B) / 2, 1.8, (M - B) / 2, 90, -90) + [(L, B)]],
    'C': [arc(2.35, 4.6, 1.88, 1.93, 22, 180) + arc(2.35, 2.4, 1.88, 1.93, 180, 338)],
    'D': [[(L, B), (L, T), (2.0, T)] + arc(2.0, T - 2.1, 2.1, 2.1, 90, 0) + arc(2.0, B + 2.1, 2.1, 2.1, 0, -90) + [(L, B), (L, 1)]],
    'E': [[(4.1, B), (L, B), (L, T), (4.1, T)], [(L, M), (3.7, M)]],
    'F': [[(L, -0.5), (L, T), (4.0, T)], [(L, M - 0.1), (3.6, M - 0.1)]],
    'G': [arc(2.4, 4.6, 1.93, 1.93, 25, 180) + arc(2.4, 2.4, 1.93, 1.93, 180, 360) + [(4.33, 3.3), (2.7, 3.3)]],
    'H': [[(L, -0.5), (L, 7.5)], [(4.05, -0.5), (4.05, 7.5)], [(L, M), (4.05, M)]],
    'I': [[(L, -0.5), (L, 7.5)]],
    'J': [[(3.0, 7.5), (3.0, 2.1)] + arc(1.5, 2.0, 1.5, 1.53, 0, -160)],
    'K': [[(L, -0.5), (L, 7.5)], [(4.35, 7.4), (L, 2.6)], [(1.75, 4.1), (4.5, -0.4)]],
    'L': [[(L, 7.5), (L, B), (3.8, B)]],
    'M': [[(L, -0.5), (L, 6.9), (2.9, 2.2), (5.33, 6.9), (5.33, -0.5)]],
    'N': [[(L, -0.5), (L, 6.8), (4.2, 0.2), (4.2, 7.5)]],
    'O': [ovale(2.4, B, T, 1.93)],
    'P': [[(L, -0.5), (L, T), (2.3, T)] + arc(2.3, T - 1.62, 1.75, 1.62, 90, -90) + [(L, T - 3.24)]],
    'Q': [ovale(2.4, B, T, 1.93), [(2.6, 1.9), (4.5, -0.3)]],
    'R': [[(L, -0.5), (L, T), (2.3, T)] + arc(2.3, T - 1.6, 1.7, 1.6, 90, -90) + [(L, T - 3.2)], [(2.35, T - 3.2), (4.2, -0.4)]],
    'S': [arc(2.2, 5.05, 1.62, 1.48, 28, 270) + arc(2.2, 2.02, 1.75, 1.55, 90, -155)],
    'T': [[(0.05, T), (4.25, T)], [(2.15, T), (2.15, -0.5)]],
    'U': [[(L, 7.5), (L, 2.3)] + arc(2.35, 2.35, 1.88, 1.88, 180, 360) + [(4.23, 7.5)]],
    'V': [[(0.2, 7.5), (2.3, 0.15), (4.4, 7.5)]],
    'W': [[(0.25, 7.5), (1.75, 0.2), (3.1, 5.9), (4.45, 0.2), (5.95, 7.5)]],
    'X': [[(0.25, -0.5), (4.25, 7.5)], [(0.25, 7.5), (4.25, -0.5)]],
    'Y': [[(0.2, 7.5), (2.25, 3.2), (4.3, 7.5)], [(2.25, 3.3), (2.25, -0.5)]],
    'Z': [[(0.35, T), (3.9, T), (0.5, B), (4.1, B)]],
    '0': [ovale(2.25, B, T, 1.8)],
    '1': [[(0.25, 5.1), (1.85, 6.45), (1.85, -0.5)]],
    '2': [arc(2.15, 4.85, 1.7, 1.7, 170, -38) + [(0.55, B + 0.05), (0.75, B), (4.05, B)]],
    '3': [arc(2.0, 5.05, 1.6, 1.48, 150, -90), arc(2.0, 2.02, 1.8, 1.55, 90, -150)],
    '4': [[(3.15, 7), (0.5, 1.95), (4.3, 1.95)], [(3.15, 3.9), (3.15, -0.5)]],
    '5': [[(3.8, T), (0.95, T), (0.72, 3.5)] + arc(2.15, 2.3, 1.8, 1.83, 138, -150)],
    '6': _six,
    '7': [[(0.25, T), (3.95, T), (1.6, -0.5)]],
    '8': [rond(2.25, 5.12, 1.5, 1.41), rond(2.25, 2.08, 1.78, 1.61)],
    '9': [tourne(P, 2.25, 3.5) for P in _six],
    'a': [rond(1.95, 2.5, 1.48, 2.03), [(3.43, 5), (3.43, -0.5)]],
    'b': [[(L, 7.5), (L, -0.5)], rond(1.95, 2.5, 1.48, 2.03)],
    'c': [arc(1.95, 2.5, 1.48, 2.03, 48, 312)],
    'd': [rond(1.95, 2.5, 1.48, 2.03), [(3.43, 7.5), (3.43, -0.5)]],
    'e': [[(L, 2.55), (3.43, 2.55)] + arc(1.95, 2.5, 1.48, 2.03, 2, 318)],
    'f': [arc(2.35, 5.45, 1.2, 1.1, 85, 180) + [(1.15, -0.5)], [(0.1, X), (2.4, X)]],
    'g': [rond(1.95, 2.5, 1.48, 2.03), [(3.43, 5), (3.43, -0.4)] + arc(1.95, -0.3, 1.48, 1.2, 0, -150)],
    'h': [[(L, 7.5), (L, -0.5)], arc(1.95, 3.05, 1.48, 1.48, 180, 0) + [(3.43, -0.5)]],
    'i': [[(L, 5), (L, -0.5)], [(L, 5.95), (L, 7)]],
    'j': [[(1.2, 5), (1.2, -0.6)] + arc(0.3, -0.6, 0.9, 0.9, 0, -80), [(1.2, 5.95), (1.2, 7)]],
    'k': [[(L, 7.5), (L, -0.5)], [(3.4, 5.2), (L, 1.9)], [(1.6, 3.1), (3.6, -0.4)]],
    'l': [[(L, 7.5), (L, -0.5)]],
    'm': [[(L, 5), (L, -0.5)], arc(1.65, 3.35, 1.18, 1.18, 180, 0) + [(2.83, -0.5)], arc(4.01, 3.35, 1.18, 1.18, 180, 0) + [(5.19, -0.5)]],
    'n': [[(L, 5), (L, -0.5)], arc(1.95, 3.05, 1.48, 1.48, 180, 0) + [(3.43, -0.5)]],
    'o': [rond(1.98, 2.5, 1.51, 2.03)],
    'p': [[(L, 5), (L, -2)], rond(1.95, 2.5, 1.48, 2.03)],
    'q': [rond(1.95, 2.5, 1.48, 2.03), [(3.43, 5), (3.43, -2)]],
    'r': [[(L, 5), (L, -0.5)], arc(2.05, 2.95, 1.58, 1.58, 180, 65)],
    's': [arc(1.75, 3.5, 1.25, 1.03, 30, 270) + arc(1.75, 1.47, 1.3, 1.0, 90, -150)],
    't': [[(1.1, 6.5), (1.1, 1.6)] + arc(2.2, 1.55, 1.1, 1.08, 180, 280), [(0.1, X), (2.4, X)]],
    'u': [[(L, 5), (L, 1.95)] + arc(1.95, 1.95, 1.48, 1.48, 180, 360), [(3.43, 5), (3.43, -0.5)]],
    'v': [[(0.2, 5.5), (1.85, 0.15), (3.5, 5.5)]],
    'w': [[(0.2, 5.5), (1.4, 0.2), (2.5, 4.4), (3.6, 0.2), (4.8, 5.5)]],
    'x': [[(0.2, -0.5), (3.4, 5.5)], [(0.2, 5.5), (3.4, -0.5)]],
    'y': [[(0.2, 5.5), (1.9, 0.4)], [(3.5, 5.5), (1.3, -2)]],
    'z': [[(0.3, X), (3.2, X), (0.45, B), (3.4, B)]],
    'β': [[(L, -2), (L, 5.2)] + arc(1.95, 5.05, 1.48, 1.48, 180, -80) + [(1.6, 3.6)], [(1.9, 3.6)] + arc(1.95, 2.03, 1.75, 1.56, 90, -100) + [(L, 0.9)]],
    'φ': [rond(2.3, 3.0, 1.83, 1.95), [(2.3, 6.6), (2.3, -1.2)]],
    'Ω': [[(0.1, B), (1.5, B), (1.5, 1.5)] + arc(2.4, 4.3, 1.93, 2.25, 230, -50) + [(3.3, 1.5), (3.3, B), (4.7, B)]],
    'µ': [[(L, 5), (L, -2)], [(L, 1.95)] + arc(1.95, 1.95, 1.48, 1.48, 180, 360) + [(3.43, 5)], [(3.43, 2), (3.43, -0.5)]],
    '.': [[(0.55, 0), (0.55, 1.05)]], ',': [[(0.65, 1.05), (0.65, 0.3), (0.3, -0.9)]], ':': [[(0.55, 0.6), (0.55, 1.65)], [(0.55, 3.8), (0.55, 4.85)]],
    '-': [[(0.2, 2.9), (2.6, 2.9)]], '−': [[(0.2, 3.1), (3.6, 3.1)]], '+': [[(0.2, 3.1), (3.8, 3.1)], [(2.0, 1.3), (2.0, 4.9)]], '=': [[(0.2, 2.2), (3.8, 2.2)], [(0.2, 4.2), (3.8, 4.2)]],
    '/': [[(0.2, -0.7), (3.0, 7.6)]], '(': [arc(3.0, 3.1, 2.5, 5.0, 130, 230)], ')': [arc(-1.0, 3.1, 2.5, 5.0, 50, -50)],
    '~': [arc(1.2, 2.9, 0.9, 0.8, 170, 40) + arc(3.0, 3.6, 0.9, 0.8, 220, 350)], '°': [rond(1.1, 5.8, 0.85, 0.85)], '%': [rond(1.25, 5.5, 0.9, 1.05), rond(4.1, 1.5, 0.9, 1.05), [(0.8, -0.2), (4.5, 7.2)]],
    '□': [[(L, B), (4.9, B), (4.9, 5.2), (L, 5.2), (L, B), (1, B)]], '·': [[(0.55, 2.7), (0.55, 3.75)]], '&': [[(4.6, 0.2), (1.2, 5.0)] + arc(2.0, 5.55, 0.95, 1.0, 215, -40) + arc(1.95, 2.0, 1.55, 1.55, 115, 340) + [(4.2, 3.2)]],
    '#': [[(1.0, -0.2), (1.7, 7.2)], [(3.0, -0.2), (3.7, 7.2)], [(0.1, 2.2), (4.3, 2.2)], [(0.4, 4.8), (4.6, 4.8)]],
}
BASSES = set('gjpqyβµ,(/)Qφ')               # descendent sous la ligne de base ou dépassent les capitales : pas recoupées


def caractere(c, gras=0.0):
    P = unary_union([LineString(t).buffer(E / 2, cap_style='flat', join_style='round', quad_segs=4) for t in G[c]])
    haut = 5 if c in 'mnrtuvwxzace' and c != 't' else 7
    if c not in BASSES:
        P = P.intersection(box(-2, 0, 12, haut))
    elif c in 'gpqyµ':
        P = P.intersection(box(-2, -2, 12, 5))
    P = P.simplify(0.02)
    if gras:
        k = 7 / (7 + 2 * gras)
        P = affinity.translate(affinity.scale(P.buffer(gras, join_style='mitre', mitre_limit=2.5), k, k, origin=(0, 0)), 0, gras * k).simplify(0.01)
    P = [p for p in (P.geoms if P.geom_type == 'MultiPolygon' else [P]) if p.area > 0.02]
    x0 = min(p.bounds[0] for p in P)
    ring = lambda r: [[round(x - x0, 3), round(y, 3)] for x, y in list(r.coords)[:-1]]
    out = []
    for p in P:
        ext = ring(p.exterior if p.exterior.is_ccw else p.exterior.reverse())
        out.append([ext] + [ring(h if h.is_ccw else h.reverse()) for h in p.interiors])
    return {'l': round(max(p.bounds[2] for p in P) - x0, 3), 'c': out}


if __name__ == '__main__':
    D = {c: caractere(c) for c in G}
    D['gras'] = {c: caractere(c, GRAS) for c in G}
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(D, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        f.write('\n')
    print(f'{SORTIE} : {len(G)} caractères en deux graisses, {sum(len(r) for T_ in (D, D["gras"]) for c in G for p in T_[c]["c"] for r in p)} points, {os.path.getsize(SORTIE) / 1024:.0f} Ko')
    if len(sys.argv) > 1:
        from PIL import Image, ImageDraw
        im = Image.new('L', (1500, 1000), 255)
        d = ImageDraw.Draw(im)
        for j, t in enumerate(2 * ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0123456789 abcdefghijklmnopqrstuvwxyz', 'βiS 0.5/5000 φµΩ .,:-−+=/()~°%□·&#', 'TYPE A06B-0115-B  MADE IN JAPAN 0.65 Nm']):
            x, k, T_ = 20, 9, D if j < 4 else D['gras']
            for c in t:
                if c == ' ':
                    x += 2.6 * k
                    continue
                for p in T_[c]['c']:
                    for i, r in enumerate(p):
                        d.polygon([(x + a * k, 100 + 125 * j - b * k) for a, b in r], fill=0 if i == 0 else 255)
                x += (T_[c]['l'] + 1.15) * k
        im.save(sys.argv[1])

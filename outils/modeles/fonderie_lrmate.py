"""Les carters du LR Mate 200iD en pièces coulées (fonderie.py) : ce que chaque pièce a de particulier avant et après la coulée.

Chaque fonction part du volume plein et fermé de la CAO (segment 0 à 5, visserie déjà posée) et rend une peau fermée : la peau extérieure de l'atelier. Les coques
creuses du site (faire_atelier_glb.py, *_lrmate) gardent leur peau intérieure, tirée de la CAO : les organes, les vis et les audits d'assemblage n'ont pas bougé.

Pièces rapportées, lues dans [FANUC-LR] (B-83494EN/06) : le flanc −y de la tourelle est un couvercle à cinq vis (fig. 3.1 (a)), les deux joues du bras 1
et les deux flancs de l'avant-bras aussi (fig. 3.1 (a), 7.3.2) ; l'arrière du carter J3 est le « J3 cover » (fig. 8.1 (b)) ; la CAO les fond dans le carter, avec une marche au
plan de joint. La coulée efface la marche, la rainure (fonderie.rainure) remet le joint au même plan. Large 0,6 mm et fond 1,2 mm : DÉDUITS.
"""
import numpy as np

from carters import composantes, couper, extruder_axe, fermer, garder
from fonderie import couler, couper_net, rainure, rainure_plane, recoudre, trou

# Triangles par pièce. Autonome : de quoi rester sous 38 Mo ; site : la flèche des facettes sous 0,05 mm
TRIANGLES = {
    'autonome': dict(embase=20000, tourelle=26000, bras1=30000, carter_j3=18000, avant_bras=24000, poignet=14000, couv_piles=2500),
    'site': dict(embase=30000, tourelle=36000, bras1=38000, carter_j3=24000, avant_bras=30000, poignet=18000, couv_piles=4000),
}
JOINT = dict(large=0.6, fond=1.2)
TOURELLE_FOND = 170.0
TOURELLE_JOINT = -97.7                                        # plan de joint du couvercle −y : la CAO y a sa marche (arête continue à y −97,0, face des oreilles comprise)
# Vis du couvercle de la tourelle : (x, z) des cinq fonds plats de la CAO, à y −101 ; la CAO donne aux lamages des parois en polygone, refaites au rond (rayon DÉDUIT du plat de 9 mm)
TOURELLE_VIS = ((-29.1, 380.9), (53.8, 350.0), (-81.4, 257.0), (21.9, 239.4), (-5.2, 193.6))
TOURELLE_APPUI = -101.0
LAMAGE, EVASEMENT = 5.0, 0.2                                   # rayon au fond, et ce qu'il gagne par mm vers le haut
TOURELLE_PLIS = [(-55.0, -108.0, 237.0, 24.0, 2.5), (-25.0, -110.0, 217.0, 24.0, 2.5), (5.0, -108.0, 217.0, 24.0, 2.5), (25.0, -99.0, 222.0, 25.0, 4.0), (-80.0, -99.0, 232.0, 22.0, 3.0), (60.0, -78.0, 210.0, 20.0, 2.5)]      # bas du couvercle et de son contour : surfaces mal raccordées
# Oreilles de transport (« transport equipment », fig. 1.1 (a)) : le cisaillement de l'épaule les étirait en ovales. ((x, z), y de la face) ; rayon de la face et trou : DÉDUITS de la figure
TOURELLE_OREILLES = (((-36.9, 190.6), -97.0), ((36.3, 190.6), -97.0), ((-37.0, 190.3), 102.0), ((36.9, 190.3), 102.0))
TOURELLE_OREILLE_R = 8.9
TOURELLE_OREILLE_TROU = (2.5, 12.0)                          # rayon (avant-trou M6), profondeur
BRAS1_JOINTS = (-92.5, 92.5)
BRAS1_VIS = ((44.4, 292.0), (-44.6, 308.0), (-59.9, 142.1), (29.9, 142.1), (7.8, 343.1), (-15.0, 105.8))          # (x, z) des six appuis de chaque joue, à y ±96,5 (CAO)
BRAS1_APPUI = 96.5
J3_JOINT, J3_ANGLE, J3_FENTE = 41.67, 10.0, 0.7                # LR_J3_COUPE, LR_J3_ANGLE, LR_J3_FENTE
AVANT_BRAS_ARRIERE = -41.95                                    # LR_AB_COUPE
AVANT_BRAS_JOINTS = (-39.7, 46.7)
AVANT_BRAS_DESSUS = 50.0
AVANT_BRAS_FLANCS = (-46.5, 53.5)                             # faces planes des couvercles, sous les lettres en relief
AVANT_BRAS_PLATINE = (24.35, -20.2, 67.3, 38.2)               # platine de la prise EE (x0, y0, x1, y1), relevée sur la CAO ; x1 ramené de 68,3 à 67,3 : le bord du toit, à x 70, est arrondi
AVANT_BRAS_TROUS = [(x, y, z) for x in (147.0,) for y in (-46.5, 53.5) for z in (-25.5, 25.5)]
AVANT_BRAS_TROU = (1.25, 6.0)
PANNEAU = -103.2                                               # LR_PAN_FACE
COUVERCLE_VIS = [(z, x) for z in (27.1, 130.5) for x in (-37.7, 37.7)]      # vis du couvercle des piles (09_scene.js, lr_vis_couvercle_piles)


def _jaune(g, seg):
    p = next(p for p in g[seg] if p[3].get('name') == 'jaune_fanuc')
    return p[0], p[1], np.asarray(p[2], np.int64).reshape(-1, 3)


def _rond(centre, r, axe, a0, a1, quad=16):
    from shapely.geometry import Point
    P, _, F = extruder_axe(Point(*centre).buffer(r, quad_segs=quad), axe, a0, a1)
    return P, F


def _prisme(poly, axe, a0, a1):
    P, _, F = extruder_axe(poly.simplify(0.005), axe, a0, a1)
    return P, F


def _pave(x0, x1, y0, y1, z0, z1):
    from shapely.geometry import box
    P, _, F = extruder_axe(box(x0, y0, x1, y1), 2, z0, z1)
    return P, F


def lamages(bord, vis, appui):
    """Lamages en D des vis d'un couvercle, ouverts vers son bord et évasés comme ceux de la CAO, dont les parois en polygone sont d'abord bouchées. bord : contour du couvercle, plan (z, x) ;
    vis : [(x, z)] ; appui : y du fond (son signe donne le côté). Rend (solides à retirer, bouchages, lissages) pour fonderie.couler."""
    from shapely.geometry import LineString, Point
    from shapely.ops import nearest_points
    s, moins = np.sign(appui), []
    for x, z in vis:
        c = np.array([z, x]); b = np.array(nearest_points(bord.exterior, Point(*c))[0].coords[0]); u = (b - c) / np.linalg.norm(b - c)
        for k in range(24):
            h = 0.8 * k
            d = LineString([c, c + 16.0 * u]).buffer(LAMAGE + EVASEMENT * h, quad_segs=16)
            moins.append(_prisme(d, 1, *sorted((appui + s * h, appui + s * (h + 6.0)))))
    return moins, [(x, appui + 4.0 * s, z, 12.0) for x, z in vis], [(x, appui + 4.0 * s, z, 14.0, 1.8) for x, z in vis]


def tourelle(g, n):
    from faire_atelier_glb import _section
    from shapely.geometry import Point
    P, N, F = _jaune(g, 'seg1')
    plus, moins = [], []
    pied = _section(P, F, 2, TOURELLE_FOND + 0.4)                            # la pièce continue sous le plan de joint pendant la coulée : l'arête du bas est ensuite coupée net
    q = extruder_axe(pied, 2, TOURELLE_FOND - 5.0, TOURELLE_FOND + 0.5); plus.append((q[0], q[2]))
    bord = _section(P, F, 1, TOURELLE_JOINT - 0.4)                          # contour du couvercle, plan (z, x)
    for (x, z), y in TOURELLE_OREILLES:                                      # face ronde de 2,5 mm de haut, sur le bossage évasé de la CAO
        s = np.sign(y); plus.append(_rond((z, x), TOURELLE_OREILLE_R, 1, *sorted((y, y - s * 13.0))))
        tour = Point(z, x).buffer(11.8, quad_segs=16).difference(Point(z, x).buffer(TOURELLE_OREILLE_R, quad_segs=16))
        if s < 0:
            tour = tour.difference(bord.buffer(1.0))
        for q in getattr(tour, 'geoms', [tour]):
            if q.area > 5.0:
                moins.append(_prisme(q, 1, *sorted((y + s * 8.0, y - s * 2.5))))
    m, bou, lis = lamages(bord, TOURELLE_VIS, TOURELLE_APPUI)
    P, N, F, r = couler('tourelle', P, N, F, n, plus=plus, moins=moins + m, bouchages=bou, lissages=lis + TOURELLE_PLIS)
    P, N, F = couper_net(P, N, F, 2, TOURELLE_FOND, +1)
    P, N, F = rainure(P, N, F, 1, TOURELLE_JOINT, **JOINT)
    for (x, z), y in TOURELLE_OREILLES:
        P, N, F = trou(P, N, F, 1, int(np.sign(y)), y, (z, x), *TOURELLE_OREILLE_TROU)
    return (*recoudre(P, N, F), r)


def bras1(g, n):
    from faire_atelier_glb import _section
    P, N, F = _jaune(g, 'seg2'); M, B, L = [], [], []
    for y in BRAS1_JOINTS:
        s = np.sign(y); m, b, l = lamages(_section(P, F, 1, y + 0.4 * s), BRAS1_VIS, s * BRAS1_APPUI); M += m; B += b; L += l
    P, N, F, r = couler('bras1', P, N, F, n, moins=M, bouchages=B, lissages=L)
    for y in BRAS1_JOINTS:
        P, N, F = rainure(P, N, F, 1, y, **JOINT)
    return (*recoudre(P, N, F), r)


def carter_j3(g, n):
    """Sans joint : la coque le coupe elle-même (carter_j3_lrmate) ; fichier autonome : joint_j3."""
    return couler('carter_j3', *_jaune(g, 'seg3'), n)


def joint_j3(P, N, F):
    from faire_atelier_glb import _tourner_y
    P, N = _tourner_y(P, N, J3_ANGLE)
    P, N, F = rainure(P, N, F, 0, -J3_JOINT, large=J3_FENTE, fond=1.6)
    return (*_tourner_y(P, N, -J3_ANGLE), F)


def avant_bras(g, n):
    from faire_atelier_glb import _section
    from shapely.geometry import box
    P, N, F = _jaune(g, 'seg4')
    P, N, F = fermer(*garder(*couper(P, N, F, AVANT_BRAS_ARRIERE, axe=0), lambda c: c[:, 0] > AVANT_BRAS_ARRIERE), 0, AVANT_BRAS_ARRIERE, -1)      # bout arrière abîmé de la CAO (avant_bras_lrmate)
    F = np.asarray(F, np.int64).reshape(-1, 3)
    q = extruder_axe(_section(P, F, 0, AVANT_BRAS_ARRIERE + 0.3), 0, AVANT_BRAS_ARRIERE - 5.0, AVANT_BRAS_ARRIERE + 0.4)
    plus, moins = [(q[0], q[2])], []
    x0, y0, x1, y1 = AVANT_BRAS_PLATINE
    moins.append(_pave(x0 - 2, x1 + 2, y0 + 0.5, y1 - 0.5, AVANT_BRAS_DESSUS, 80.0))          # prise EE de la CAO : refaite en acier (finitions_lrmate)
    plus.append(_pave(x0 - 1.0, x1 + 2.0, y0 - 1.0, y1 + 1.0, AVANT_BRAS_DESSUS - 6.0, AVANT_BRAS_DESSUS))      # la rainure de la CAO autour de la platine, refaite au trait
    for y in AVANT_BRAS_FLANCS:                                              # lettrage en relief de 0,2 mm : arasé, reposé après la coulée (lettres)
        moins.append(_pave(0.0, 144.0, *sorted((y, y + np.sign(y) * 6.0)), -9.0, 9.0))
    ra, pa = AVANT_BRAS_TROU
    for x, y, z in AVANT_BRAS_TROUS:
        plus.append(_rond((z, x), ra + 0.4, 1, *sorted((y, y - np.sign(y) * 7.0))))
    P, N, F, r = couler('avant_bras', P, N, F, n, plus=plus, moins=moins)
    P, N, F = couper_net(P, N, F, 0, AVANT_BRAS_ARRIERE, +1)
    for y in AVANT_BRAS_JOINTS:
        P, N, F = rainure(P, N, F, 1, y, **JOINT)
    P, N, F = rainure_plane(P, N, F, 2, +1, AVANT_BRAS_DESSUS, box(x0 + 2, y0 + 2, x1 - 2, y1 - 2).buffer(2.0, quad_segs=8), large=0.4, fond=0.8)
    for x, y, z in AVANT_BRAS_TROUS:
        P, N, F = trou(P, N, F, 1, int(np.sign(y)), y, (z, x), ra, pa, n=20)
    return (*recoudre(P, N, F), r)


def lettres(g):
    """Lettrage « FANUC Robot LR Mate » des deux flancs de l'avant-bras, relevé sur la CAO (dessus des lettres, 0,2 mm au-dessus du flanc) : un prisme net par lettre, posé sur la peau coulée. Rend (P, N, F)."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    P, _, F = _jaune(g, 'seg4')
    M = []
    for y in AVANT_BRAS_FLANCS:
        s = np.sign(y); T = P[F]; c = T.mean(1)
        haut = (np.abs(P[:, 1]) * (np.sign(P[:, 1]) == s))[F]
        bande = (c[:, 0] > 3) & (c[:, 0] < 141) & (np.abs(c[:, 2]) < 6.5)
        y1 = haut[bande].max()
        k = bande & (haut.min(1) > y1 - 0.05)
        u = unary_union([Polygon(t[:, [2, 0]]).buffer(1e-4) for t in T[k]])
        for q in getattr(u, 'geoms', [u]):
            M.append(extruder_axe(q.simplify(0.01), 1, *sorted((y - s * 0.06, s * y1))))
    from fonderie import _reunir
    return _reunir(M)


def poignet(P, N, F, n):
    """Poignet déjà préparé par poignet_lrmate (lamage de la bride dégagé), pas encore rogné."""
    return couler('poignet', P, N, F, n, r_vif=0.2, r_creux=0.0, apport=0.35)


def embase(g, n):
    """Embase et semelle d'un seul tenant, sans le connecteur ni les raccords du panneau, rainures du couvercle et du panneau comblées."""
    P, N, F = _jaune(g, 'seg0')
    x = PANNEAU - 0.05
    P, N, F = fermer(*garder(*couper(P, N, F, x, axe=0), lambda c: c[:, 0] > x), 0, x, -1)
    F = np.asarray(F, np.int64).reshape(-1, 3)
    c = max(composantes(P, F), key=len); u, i = np.unique(F[c], return_inverse=True)
    P, N, F = P[u], N[u], i.reshape(-1, 3)
    return couler('embase', P, N, F, n, moins=[_pave(PANNEAU - 5.0, PANNEAU, -80.0, 80.0, -5.0, 175.0)])


def couvercle_piles(empreinte, vis, y0, y1, n):
    """Couvercle du boîtier de piles (« Battery box cover », fig. 7.3.1 (a)) : une plaque sur l'empreinte de la CAO (y0 à y1) et un bossage central aux flancs en pente,
    échancré aux quatre coins où portent les vis M4 × 20. Hauteur du bossage (2 mm) et largeur du rebord (4 mm) : DÉDUITES de la figure, qui n'est pas cotée."""
    from shapely.geometry import Point
    base = extruder_axe(empreinte, 1, y0 - 4.0, y1)
    b = empreinte.buffer(-4.0, quad_segs=8)
    for z, x in vis:
        b = b.difference(Point(z, x).buffer(6.4, quad_segs=12))
    b = b.buffer(-2.0, quad_segs=8).buffer(2.0, quad_segs=8)
    marches = [extruder_axe(b.buffer(-0.45 * k, quad_segs=8), 1, y1 - 1.0, y1 + 0.5 * k) for k in range(1, 5)]
    P, N, F, r = couler('couv_piles', *base, n, plus=[(q[0], q[2]) for q in marches], facettes=0, voxel=0.25, r_vif=0.6, r_creux=0.9, sigma=0.4, retrait=0.6)
    return (*garder(*couper(P, N, F, y0, axe=1), lambda c: c[:, 1] > y0), r)


# ----- visserie des couvercles
def vis_couvercles(g):
    """Têtes CHC M4 (φ 7 × 4, ISO 4762) sur les appuis des couvercles : les cinq de la tourelle (deux restaient vides) et celles du bras 1, que le dessin des encoches laissait en φ 5,6.
    M4 : DÉDUIT des vis M4 du « J3 cover » (fig. 8.1 (b)) et des appuis plats de 9 mm. La vis (−44,6 ; 96,5 ; 307,7) du bras 1 porte le bouchon de graissage du réducteur J3 (09_scene.js)."""
    from fonderie import _reunir
    from visserie import tete_chc
    def poser(seg, garder_, tetes):
        L = g[seg]; i = next(i for i, p in enumerate(L) if p[3].get('name') == 'vis_acier')
        P, N, F, mat = L[i][0], L[i][1], np.asarray(L[i][2], np.int64).reshape(-1, 3), L[i][3]
        M = [tete_chc(c, n, 3.5, 4.0, n=24) for c, n in tetes]
        for c in composantes(P, F):
            q = P[F[c]].reshape(-1, 3)
            if garder_((q.min(0) + q.max(0)) / 2):
                u, k = np.unique(F[c], return_inverse=True); M.append((P[u], N[u], k.reshape(-1, 3)))
        p, n, f = _reunir(M); L[i] = (p, n, f.ravel(), mat)
    poser('seg1', lambda c: c[1] > -90.0, [((x, TOURELLE_APPUI - 0.02, z), (0.0, -1.0, 0.0)) for x, z in TOURELLE_VIS])
    P = next(p for p in g['seg2'] if p[3].get('name') == 'vis_acier'); F = np.asarray(P[2], np.int64).reshape(-1, 3); tetes = []
    for c in composantes(P[0], F):
        q = P[0][F[c]].reshape(-1, 3); m = (q.min(0) + q.max(0)) / 2; s = np.sign(m[1])
        if 94.0 < abs(m[1]) < 102.0 and np.linalg.norm(m - [-44.6, 98.0, 307.8]) > 5.0:
            tetes.append(((m[0], s * 96.52, m[2]), (0.0, s, 0.0)))
    poser('seg2', lambda c: abs(c[1]) < 94.0, tetes)
    return len(tetes) + len(TOURELLE_VIS)


ETIQUETTE = dict(centre=(-11.0, -117.5, 297.0), largeur=58.0)          # étiquette de transport, sur le plat du couvercle −y de la tourelle (place et taille DÉDUITES)


def etiqueter(g):
    """Pose l'étiquette de transport du § 4 de [FANUC-LR] sur la tourelle (fonderie_etiquettes.py). Rend un résumé."""
    from fonderie_etiquettes import poser
    L = poser(ETIQUETTE['centre'], (1.0, 0.0, 0.0), (0.0, 0.0, 1.0), ETIQUETTE['largeur'])
    g['tourelle' if 'tourelle' in g else 'seg1'] += L
    return f'étiquette de transport : {sum(len(p[2]) // 3 for p in L)} triangles'


# ----- enchaînement
def couler_lrmate(g, qualite):
    """Coule les six carters du robot (groupes g de faire_atelier_glb.principal). Rend {pièce : (P, N, F)}, plus « lettres » ; poignet et couv_piles : fonctions, appelées
    par leur coque. Une pièce refusée par les contrôles est annoncée et manque : la chaîne garde alors la peau de la CAO."""
    from fonderie import Refus
    n, out = TRIANGLES[qualite], {}

    def essayer(nom, f, *a):
        try:
            *p, r = f(*a)
        except Refus as ex:
            print(f'  NON COULÉ, peau de la CAO gardée : {ex}')
            return None
        print('  ' + r)
        return tuple(p)
    for nom, f in (('embase', embase), ('tourelle', tourelle), ('bras1', bras1), ('carter_j3', carter_j3), ('avant_bras', avant_bras)):
        p = essayer(nom, f, g, n[nom])
        if p:
            out[nom] = p
    if 'tourelle' in out and 'bras1' in out:
        print(f'  {vis_couvercles(g)} têtes M4 sur les couvercles de la tourelle et du bras 1')
    out['lettres'] = lettres(g)
    if 'embase' in out:
        out['couv_piles'] = lambda cov, y0, y1: essayer('couv_piles', couvercle_piles, cov, COUVERCLE_VIS, y0, y1, n['couv_piles'])
    out['poignet'] = lambda P, N, F: essayer('poignet', poignet, P, N, F, n['poignet'])
    return out


def poser_pleins(g, c):
    """Fichier autonome : les pièces coulées, pleines, prennent la place de la peinture de la CAO dans leurs segments. Rend un résumé."""
    from faire_atelier_glb import COULEE, LR_PAN_Z0, NOIR_MARQUAGE
    from carters import contour_plan, normales_faces
    from fonderie import Refus
    from shapely.geometry import box

    def remplacer(seg, peau, *plus):
        L = g[seg]; i = next(i for i, p in enumerate(L) if p[3].get('name') == 'jaune_fanuc'); mat = L[i][3]
        L[i] = (peau[0], peau[1], np.asarray(peau[2]).ravel(), mat, COULEE)
        L += [(*p, mat, COULEE) if len(p) == 3 else p for p in plus]
        return len(np.asarray(peau[2]).ravel()) // 3
    n = 0
    if 'embase' in c:
        P, N, F = _jaune(g, 'seg0'); fn, _ = normales_faces(P, F); cen = P[F].mean(1)
        cov = contour_plan(P, F, 1, (fn[:, 1] > 0.99) & (np.abs(cen[:, 1] - 92.0) < 0.05) & (np.abs(cen[:, 0]) < 42.3))
        pan = contour_plan(P, F, 0, (fn[:, 0] < -0.99) & (np.abs(cen[:, 0] - PANNEAU) < 0.05) & (np.abs(cen[:, 1]) < 56.8)).intersection(box(-200, LR_PAN_Z0, 200, 400))
        q = c['embase']
        for axe, sens, v, forme in ((1, +1, 92.0, cov), (0, -1, PANNEAU, pan)):             # contour rentré de 0,6 mm : au ras de la face, le congé de la pièce coulée le mordrait
            try:
                q = rainure_plane(*q, axe, sens, v, forme.buffer(-0.6), large=0.6, fond=1.5)
            except Refus as ex:
                print(f'  joint non tracé : {ex}')
        acier = next(p for p in g['seg4'] if p[3].get('name') == 'acier')[3]
        prises = garder(P, N, F, lambda m: m[:, 0] < PANNEAU - 0.05)                       # connecteur et raccords de la CAO : en acier
        couv = c['couv_piles'](cov, 88.0, 92.0)                                            # du couvercle, le bossage seul : sa plaque affleure la face de l'embase
        k = garder(*couv, lambda m: m[:, 1] > 92.02)
        n += remplacer('seg0', q, (k[0], k[1], k[2].ravel()), (prises[0], prises[1], prises[2].ravel(), acier))
    if 'tourelle' in c:
        n += remplacer('seg1', c['tourelle'])
    if 'bras1' in c:
        n += remplacer('seg2', c['bras1'])
    if 'carter_j3' in c:
        n += remplacer('seg3', joint_j3(*c['carter_j3']))
    if 'avant_bras' in c:
        l = c['lettres']; n += remplacer('seg4', c['avant_bras'], (l[0], l[1], l[2].ravel(), NOIR_MARQUAGE))
    p = c['poignet'](*_jaune(g, 'seg5'))
    if p:
        n += remplacer('seg5', p)
    return f'pièces coulées pleines : {n} triangles'

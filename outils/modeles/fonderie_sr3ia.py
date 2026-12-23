"""Les carters du SR-3iA (SCARA) et du Plan 3R (même CAO à l'échelle 0,75) en pièces coulées (fonderie.py) : ce que chaque pièce a de particulier.

La CAO donne des formes justes, mais des arêtes coupées au rasoir et des solides posés l'un sur l'autre. Chaque carter est refait d'un seul jet :
  - socle      : la semelle, le fût et son bossage arrière ne font qu'une fonte (trois solides dans la CAO) ; angle rentrant du bossage repris par un grand congé, pied du fût aussi ;
  - coffret    : le coffret et sa plaque, coulés ensemble puis séparés par la rainure de leur plan de joint ([FANUC-SR] fig. 5.2 (b), vue A : plaque à quatre vis) ;
  - couvercle_j2, bras1, dalle (corps du bras 2) et capot : coulés chacun pour soi ; les bords qui se font face de part et d'autre d'un joint sont arrondis comme le reste.
Les coques creuses du site (faire_atelier_glb.py, *_sr3ia) gardent leur peau intérieure, tirée de la CAO : les organes, les vis et les audits d'assemblage n'ont pas bougé. Seul le chant de
la paroi est refait, entre la peau coulée et la peau intérieure (chant). Exception : le capot du SCARA du site, au nez rehaussé, dont les deux peaux viennent de capot_regulier.

DÉDUITS (FANUC ne cote pas ses congés) : les rayons (voir fonderie.py ; × 0,75 au 3R), le congé de 6 mm entre fût et bossage, celui de 3 mm au pied du fût, la rainure du coffret (0,9 × 1,6 mm).
"""
import numpy as np

from carters import _PERM, extruder
from fonderie import REGLAGES, _boucles_plan, _couronne, _reunir, couler, couper_net, rainure, recoudre

COULEE = {'fonderie': True}                    # extras d'une prim coulée : ses normales sont celles de la surface, elles ne se refont pas (normales_carters)
# Triangles par pièce. Site : flèche des facettes sous 0,05 mm ; autonome : de quoi rester sous 2 Mo de plus pour les deux robots
TRIANGLES = {
    'autonome': dict(socle=20000, coffret=9000, bras1=20000, couvercle_j2=4000, dalle=14000, capot=22000),
    'site': dict(socle=32000, coffret=16000, bras1=32000, couvercle_j2=8000, dalle=24000, capot=36000),
}
CONGE_FUT, CONGE_PIED = 6.0, 3.0               # mm, SR-3iA
VIS_SEMELLE, PORTEE = 60.0, (9.7, 3.0)        # |x| et |y| des vis de la semelle (buildScara : visEmb) ; rayon et hauteur dégagés autour de la rondelle φ 16
RETRAIT_FUT = 0.25                             # le fût tourne à r 65,75 : à r 66 juste, l'anneau bleu de l'axe 1 (ringAt, 09_scene.js, r 66 lui aussi) s'y noyait et se lisait en tirets
JOINT = dict(large=0.9, fond=1.6)              # rainure du coffret (SR-3iA)
SEMELLE = 0.4                                  # la coque du socle se sépare de la semelle un peu au-dessus de son plan : la coupe est franche dans le congé, invisible une fois posée
LEVRE = 0.05                                   # même raison au bord d'une coque ouverte dont l'arête est arrondie


def reglages(s):
    """Réglages de la coulée à l'échelle s : au 3R, des congés de 0,75 et 1,1 mm."""
    return {} if s == 1.0 else {k: REGLAGES[k] * s for k in ('r_vif', 'r_creux', 'sigma', 'retrait', 'apport')} | {'voxel': 0.28}


def _maille(q):
    return np.asarray(q[0], float), np.asarray(q[1], float), np.asarray(q[2], np.int64).reshape(-1, 3)


def _prim(g, seg, nom):
    return next(q for q in g[seg] if q[3].get('name') == nom)


def contour_fut(p, s, quad=48):
    """Section du fût : cylindre et bossage arrière, leur angle rentrant repris par un congé."""
    from shapely.geometry import Point, box
    f = p['fut']
    q = Point(0, 0).buffer(f['r'] - (RETRAIT_FUT if s == 1.0 else 0.0), quad_segs=quad).union(box(*f['boite']).buffer(-f['conge']).buffer(f['conge'], quad_segs=12))
    c = CONGE_FUT * s
    return q.buffer(c, quad_segs=12).buffer(-c, quad_segs=24)


def socle(g, p, s, n):
    """Semelle, fût et bossage d'une seule fonte."""
    from carters import composantes
    from shapely.geometry import Point, box
    z0, z1 = p['fut']['z']
    P, N, F = _maille(_prim(g, 'seg0', 'jaune_fanuc'))
    c = next(c for c in composantes(P, F) if P[F[c]][:, :, 2].max() <= p['semelle_zmax'])
    q, dos = contour_fut(p, s), box(p['fut']['boite'][0], -500.0, 500.0, 500.0)
    plus, h = [(P, F[c])], CONGE_PIED * s                                # la semelle, puis le congé du pied en 24 marches, que l'arrondi de la coulée efface ; rien derrière la face d'appui du coffret
    for k in range(24):
        a = (k + 0.5) / 24
        plus.append(_prisme(q.buffer(h * (1 - np.sqrt(1 - (1 - a) ** 2)), quad_segs=16).intersection(dos), z0 - 1.0, z0 + h * (k + 1) / 24))
    # portées franches des quatre vis de la semelle : à l'arrière, la rondelle (r 8) touche le pied du bossage ; le lamage y mord de 1,7 mm sur 3 mm de haut, pour qu'elle pose à plat hors du congé
    v = VIS_SEMELLE * s
    moins = [_prisme(Point(x, y).buffer(PORTEE[0] * s, quad_segs=24), z0, z0 + PORTEE[1] * s) for x in (-v, v) for y in (-v, v)]
    return couler(f'socle_{_nom(s)}', *extruder(q, z0 - 6.0 * s, z1), n, plus=plus, moins=moins, **reglages(s))


def _nom(s):
    return 'sr3ia' if s == 1.0 else '3r'


def _prisme(poly, z0, z1):
    P, _, F = extruder(poly.simplify(0.003), z0, z1)
    return P, F


def coffret(g, p, s, n):
    """Coffret et plaque, arrêtés à la face arrière du fût, fendus au plan de la plaque. Rend la peau fermée des deux."""
    P, N, F = _maille(_prim(g, 'seg0', 'gris_fonte'))
    P = P.copy(); P[:, 0] = np.minimum(P[:, 0], p['fut']['boite'][0])
    P, N, F, r = couler(f'coffret_{_nom(s)}', P, N, F, n, **reglages(s))
    P, N, F = rainure(P, N, F, 0, p['x_plaque'], large=JOINT['large'] * s, fond=JOINT['fond'] * s)
    return (*recoudre(P, N, F), r)


def capot_regulier(P, N, F, bas, R=14.0, pas=1.5):
    """Capot du SCARA au nez rehaussé (site), refait d'une seule venue. La rehausse (faire_atelier_glb._rehausse) écrase le congé de 14 mm du dessus de la CAO autour de la tige : il y tombait à
    moins de 1 mm, avec un pli là où il s'amincit. Le contour (vertical) et le profil du dessus dans le plan de symétrie, h(x), sont relevés sur le capot rehaussé ; le dessus est z = h(x), raccordé
    au flanc par le même congé de R mm (relevé sur la CAO : 14 mm à x 110) sur tout le tour. Rend (P, N, F), fermé, posé sur le plan z = bas."""
    import trimesh
    from carters import fermer
    from faire_atelier_glb import _section
    bord = _section(P, F, 2, bas + 12.0).exterior
    n = int(bord.length / pas)
    C = np.array([bord.interpolate(i / n, normalized=True).coords[0] for i in range(n)])
    f = np.exp(-2.0 * (np.pi * np.fft.fftfreq(n, bord.length / n) * 2.0) ** 2)                      # facettes de la CAO effacées (gaussienne de 2 mm)
    C = np.fft.ifft(np.fft.fft(C, axis=0) * f[:, None], axis=0).real
    if np.sum(C[:, 0] * np.roll(C[:, 1], -1) - np.roll(C[:, 0], -1) * C[:, 1]) < 0:
        C = C[::-1]
    o = int(np.argmin(C[:, 0])); C = np.roll(C, -o, 0)                                              # flancs exactement symétriques : le dessus se referme sur l'axe, point contre point
    m = n // 2; L = np.r_[0.0, np.cumsum(np.linalg.norm(np.diff(np.r_[C, C[:1]], axis=0), axis=1))]
    w = np.linspace(0, L[-1], 2 * m + 1)[:m + 1]; ferme = np.r_[C, C[:1]]
    A = np.c_[np.interp(w, L, ferme[:, 0]), np.interp(w, L, ferme[:, 1])]; A[[0, -1], 1] = 0.0
    C = np.r_[A, (A * [1, -1])[m - 1:0:-1]]; n = len(C)
    t = np.roll(C, -1, 0) - np.roll(C, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]
    dehors = np.c_[t[:, 1], -t[:, 0]]
    x0, x1 = C[:, 0].min(), C[:, 0].max()
    x = np.linspace(x0 + 0.05, x1 - 0.05, 700)
    loc, i, _ = trimesh.Trimesh(P, F, process=False).ray.intersects_location(np.c_[x, 0 * x, 0 * x + 500.0], np.tile([0, 0, -1.0], (len(x), 1)), multiple_hits=False)
    h = np.full(len(x), np.nan); h[i] = loc[:, 2]; h = np.interp(x, x[~np.isnan(h)], h[~np.isnan(h)])
    creux = lambda d: R - np.sqrt(np.maximum(R ** 2 - np.maximum(R - d, 0.0) ** 2, 0.0))             # ce que le congé retire à la distance d du bord
    pente = lambda h: np.minimum(np.sqrt(1 + np.gradient(h, x) ** 2), 1.6)
    h = h + creux(np.minimum(x - x0, x1 - x)) * pente(h)                                            # dans le plan de symétrie, le congé du bout est déjà dans le profil relevé
    m = 60; g = np.exp(-0.5 * (np.arange(-m, m + 1) * (x[1] - x[0]) / 4.0) ** 2); g /= g.sum()
    ext = np.r_[2 * h[0] - h[m:0:-1], h, 2 * h[-1] - h[-2:-m - 2:-1]]; h = np.convolve(ext, g, 'valid')
    dh, se = np.gradient(h, x), pente(h)
    lit = lambda v, X: np.interp(X, x, v)
    anneaux, normales = [np.c_[C, np.full(n, bas)]], [np.c_[dehors, np.zeros(n)]]
    dessus = lambda X: (lambda p: np.c_[-p, 0 * p, 0 * p + 1] / np.sqrt(1 + p ** 2)[:, None])(lit(dh, X))
    for a in np.linspace(0, np.pi / 2, 19):                                                         # congé
        d = R * (1 - np.cos(a)); q = C - d * dehors
        anneaux.append(np.c_[q, lit(h, q[:, 0]) - creux(d) * lit(se, q[:, 0])])
        v = np.cos(a) * np.c_[dehors, np.zeros(n)] + np.sin(a) * dessus(q[:, 0]); normales.append(v / np.linalg.norm(v, axis=1)[:, None])
    q0 = C - R * dehors; ame = np.c_[np.clip(q0[:, 0], x0 + 62.0, x1 - 40.0), np.zeros(n)]
    for u in np.linspace(0, 1, 16)[1:]:                                                             # dessus, jusqu'à l'axe du bras
        q = (1 - u) * q0 + u * ame
        anneaux.append(np.c_[q, lit(h, q[:, 0])]); normales.append(dessus(q[:, 0]))
    P, N = np.concatenate(anneaux), np.concatenate(normales)
    i = np.arange(n); j = (i + 1) % n; G = []
    for k in range(len(anneaux) - 1):
        a, b = k * n, (k + 1) * n
        G += [np.c_[a + i, a + j, b + j], np.c_[a + i, b + j, b + i]]
    G = np.concatenate(G)
    Q = np.round(P[G], 6); plat = (Q[:, 0] == Q[:, 1]).all(1) | (Q[:, 1] == Q[:, 2]).all(1) | (Q[:, 2] == Q[:, 0]).all(1)          # aux deux bouts de l'axe, des points confondus
    G = G[~plat]
    return fermer(P, N, G, 2, bas, -1)


def simple(nom, q, s, n, **k):
    return couler(f'{nom}_{_nom(s)}', *_maille(q), n, **dict(reglages(s), **k))


# ----- coques du site
def ouvrir(peau, axe, plan, sens):
    """Garde le côté `sens` du plan, sans refermer la coupe."""
    P, N, F = couper_net(*peau[:3], axe, plan, sens)
    F = np.asarray(F, np.int64).reshape(-1, 3)
    return P, N, F[~(np.abs(P[F][:, :, axe] - plan) < 1e-6).all(1)]


def aplanir(peau, axe, plan, sens, d=0.1):
    """Ramène exactement dans le plan les sommets d'une face plane coulée qui s'en écartent de moins de d mm (le champ de distance l'arrondit de quelques centièmes près de ses bords) : le trou
    d'une vis percé là, dont la paroi part du plan, laisse la pièce fermée."""
    P, N = np.array(peau[0], float), np.asarray(peau[1], float)
    P[(np.abs(P[:, axe] - plan) < d) & (sens * N[:, axe] > 0.95), axe] = plan
    return P, N, peau[2]


def percer_peau(peau, percages):
    """percages : [(forme, axe, sens)] (carters.percer_forme)."""
    from carters import percer_forme
    P, N, F = peau
    for forme, axe, sens in percages:
        P, N, F = percer_forme(P, N, np.asarray(F, np.int64).reshape(-1, 3), forme, axe=axe, sens=sens)
    F = np.asarray(F, np.int64).reshape(-1, 3)
    u, i = np.unique(F, return_inverse=True)
    return P[u], N[u], i.reshape(-1, 3)


def chant(ext, inte, axe, plan, neuf, sens):
    """Refait le chant plat d'une coque ouverte : la peau intérieure (P, N, F de carters.coque, son chant au plan `plan`) est ramenée au plan `neuf`, où s'arrête la peau coulée ext, et une
    couronne plane qui regarde `sens` relie les deux contours. Rend la peau intérieure (P, N, F)."""
    P, N, F = np.array(inte[0], float), np.asarray(inte[1], float), np.asarray(inte[2], np.int64).reshape(-1, 3)
    au = np.abs(P[:, axe] - plan) < 1e-3
    F = F[~au[F].all(1)]
    P[au, axe] = neuf
    bi, X = _boucles_plan(P, F, axe, neuf)
    be, Y = _boucles_plan(ext[0], np.asarray(ext[2], np.int64).reshape(-1, 3), axe, neuf)
    from shapely.geometry import Polygon
    a, b = _PERM[axe][:2]
    grand = lambda B, Z: max((Z[r][:, [a, b]] for r in B), key=lambda q: Polygon(q).area)
    return _reunir([(P, N, F), _couronne(grand(be, Y), grand(bi, X), axe, neuf, sens)])


def prim(peau, mat):
    return peau[0], peau[1], np.asarray(peau[2], np.int64).ravel(), mat, COULEE


def semelle(peau, z, mat):
    """Semelle séparée du fût au plan z : la peinture, et le fond du fût (que montrent l'écorché et la vue éclatée) en fonte brute. Rend deux prims."""
    from faire_atelier_glb import FONTE
    P, N, F = couper_net(*peau[:3], 2, z, -1)
    F = np.asarray(F, np.int64).reshape(-1, 3); fond = (np.abs(P[F][:, :, 2] - z) < 1e-6).all(1)
    def part(k):
        u, i = np.unique(F[k], return_inverse=True); return P[u], N[u], i.ravel()
    return [prim(part(~fond), mat), (*part(fond), FONTE)]


# ----- enchaînement
def couler_sr3ia(g, p, s, qualite):
    """Coule les carters d'un robot (groupes g de faire_atelier_glb.principal, encore pleins). p : cotes du socle (SOCLE_SR3IA ou socle_3r()) ; s : échelle. Rend {pièce : (P, N, F)} ;
    « capot » est une fonction (P, N, F) → peau, appelée par capot_sr3ia après la rehausse du nez. Une pièce refusée par les contrôles est annoncée et manque : la chaîne garde alors la CAO."""
    from fonderie import Refus
    n, out = TRIANGLES[qualite], {}

    def essayer(nom, f, *a):
        try:
            *q, r = f(*a)
        except Refus as ex:
            print(f'  NON COULÉ, peau de la CAO gardée : {ex}')
            return None
        print('  ' + r)
        return tuple(q)
    jaunes = _maille(_prim(g, 'seg2', 'jaune_fanuc'))
    from carters import composantes
    morceaux = sorted(composantes(jaunes[0], jaunes[2]), key=lambda c: jaunes[0][jaunes[2][c]][:, :, 2].min())
    dalle = (jaunes[0], jaunes[1], jaunes[2][morceaux[0]])
    pieces = dict(socle=(socle, g, p, s, n['socle']), coffret=(coffret, g, p, s, n['coffret']),
                  bras1=(simple, 'bras1', _prim(g, 'seg1', 'jaune_fanuc'), s, n['bras1']), couvercle_j2=(simple, 'couvercle_j2', _prim(g, 'seg1', 'gris_fonte'), s, n['couvercle_j2']),
                  dalle=(simple, 'dalle', dalle, s, n['dalle']))
    for nom, (f, *a) in pieces.items():
        q = essayer(nom, f, *a)
        if q:
            out[nom] = q
    out['capot'] = lambda P, N, F: essayer('capot', simple, 'capot', (P, N, F), s, n['capot'])
    return out


def poser_pleins(g, c, joint):
    """Fichier autonome : les pièces coulées, pleines, prennent la place de celles de la CAO. joint : (z bas, z haut, largeur) du joint du capot, dont la plaque de la CAO, qui perçait la
    peau par endroits, devient le cordon du site (faire_atelier_glb.cordon_joint). Rend un résumé."""
    P, N, F = _maille(_prim(g, 'seg2', 'jaune_fanuc'))
    from carters import composantes, garder
    haut = max(composantes(P, F), key=lambda k: P[F[k]][:, :, 2].max())
    capot = c['capot'](P, N, F[haut])
    n = 0
    for seg, nom, peaux in (('seg0', 'jaune_fanuc', [c.get('socle')]), ('seg0', 'gris_fonte', [c.get('coffret')]), ('seg1', 'jaune_fanuc', [c.get('bras1')]),
                            ('seg1', 'gris_fonte', [c.get('couvercle_j2')]), ('seg2', 'jaune_fanuc', [c.get('dalle'), capot])):
        if any(q is None for q in peaux):
            continue
        L = g[seg]; i = next(i for i, q in enumerate(L) if q[3].get('name') == nom)
        L[i:i + 1] = [prim(q, L[i][3]) for q in peaux]
        n += sum(len(q[2]) for q in peaux)
    from carters import contour_plan
    from faire_atelier_glb import cordon_joint
    i = next(i for i, q in enumerate(g['seg2']) if q[3].get('name') == 'noir_mat'); Pj, _, Fj = _maille(g['seg2'][i]); za, zb, large = joint
    q = extruder(cordon_joint(contour_plan(Pj, Fj, 2, np.ones(len(Fj), bool)), large), za, zb)
    g['seg2'][i] = (q[0], q[1], np.asarray(q[2]).ravel(), g['seg2'][i][3])
    return f'pièces coulées pleines : {n} triangles'

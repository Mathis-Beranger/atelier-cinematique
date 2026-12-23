"""Pièce coulée : étape Blender de fonderie.py (champ de distance OpenVDB, livré avec Blender).

    blender -b --factory-startup -P fonderie_blender.py -- entree.npz sortie.npz reglages.json

entree.npz : P, F (peau fermée d'une pièce, mm) ; PC, NC, FC (peau de la CAO et ses normales lissées) ; P_plus<i>, F_plus<i> (solides ajoutés) ; P_moins<i>, F_moins<i> (solides retirés).
Un champ de distance signé (négatif dans la matière) remplace la peau ; on y fait ce que fait le moule :
  - ouverture (érosion puis dilatation de r_vif) : toute arête saillante prend le rayon r_vif ;
  - fermeture (dilatation puis érosion de r_creux) : tout angle rentrant prend le rayon r_creux, une fente plus étroite se ferme ;
  - la peau ne recule jamais de plus de `retrait` ni n'avance de plus de `apport` : une lèvre mince reste ;
  - un lissage gaussien léger (sigma) efface les facettes de la CAO.
Avant les congés, la surface est réparée là où la CAO est abîmée : `bouchages` [[x, y, z, rayon]] comble un creux (un lamage en dents de scie, repercé ensuite par
un solide retiré), `lissages` [[x, y, z, rayon, sigma]] efface un pli.
La peau est ensuite retriangulée, allégée à `triangles`, chaque sommet ramené sur la surface ; sa normale est le gradient du champ.
sortie.npz : P, N, F ; ecart (distance signée de chaque sommet à la peau d'origine) ; mesures (volume et boîte de la
peau reçue, puis avec les solides ajoutés et retirés, puis de la pièce coulée).
"""
import json
import sys
import time

import bpy
import numpy as np
import openvdb as vdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ENTREE, SORTIE, REGLAGES = sys.argv[sys.argv.index('--') + 1:]
t0 = time.time()
with open(REGLAGES, encoding='utf-8') as fh:
    R = json.load(fh)
D = np.load(ENTREE)
PAS = R['voxel']


def journal(*a):
    print('[fonderie]', *a, f'{time.time() - t0:.0f} s', flush=True)


def niveau(P, tri=None, quad=None, bande=4.0, pas=PAS):
    """Champ de distance signé d'une peau fermée, exact à `bande` pixels de part et d'autre."""
    k = dict(points=np.ascontiguousarray(P, np.float32), transform=vdb.createLinearTransform(voxelSize=pas), halfWidth=bande)
    if tri is not None:
        k['triangles'] = np.ascontiguousarray(tri, np.uint32)
    if quad is not None:
        k['quads'] = np.ascontiguousarray(quad, np.uint32)
    return vdb.FloatGrid.createLevelSetFromPolygons(**k)


def grille(A, origine):
    g = vdb.FloatGrid(float(A.max()))
    g.transform = vdb.createLinearTransform(voxelSize=PAS)
    g.gridClass = vdb.GridClass.LEVEL_SET
    g.copyFromArray(A, ijk=tuple(int(x) for x in origine))
    return g


def decaler(g, d, bande):
    """Surface décalée de d (positif : vers l'extérieur), avec un nouveau champ de distance."""
    p, q = g.convertToQuads(isovalue=d)
    return niveau(p, quad=q, bande=bande)


def tableau(g, origine, forme):
    A = np.zeros(forme, np.float32)
    g.copyToArray(A, ijk=tuple(int(x) for x in origine))
    return A


def gauss(A, sigma):
    """Convolution gaussienne séparable (sigma en mm)."""
    s = sigma / PAS
    r = int(np.ceil(3 * s))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    k = (k / k.sum()).astype(np.float32)
    for ax in range(3):
        A = np.moveaxis(A, ax, 0)
        n = len(A)
        B = np.zeros_like(A)
        for i, w in enumerate(k):
            j = np.clip(np.arange(n) + i - r, 0, n - 1)
            B += w * A[j]
        A = np.moveaxis(B, 0, ax)
    return A


def mesures(A):
    """[volume, x0, y0, z0, x1, y1, z1] de la matière d'un champ (bord au passage par zéro, volume lissé sur un pixel)."""
    v = float(np.clip(0.5 - A / PAS, 0, 1).sum(dtype=np.float64)) * PAS ** 3
    boite = []
    for bout in (0, 1):
        for ax in range(3):
            m = A.min(axis=tuple(k for k in range(3) if k != ax))
            i = np.flatnonzero(m <= 0)
            if not len(i):
                return [0.0] * 7
            a = i[0] if bout == 0 else i[-1]
            b = a - 1 if bout == 0 else a + 1
            x = a + (b - a) * m[a] / (m[a] - m[b])               # passage par zéro entre deux points de la grille
            boite.append(float((x + ORIGINE[ax]) * PAS))
    return [v] + boite


# ----- champ d'origine, avec les solides ajoutés et retirés
rv, rc = R['r_vif'], R['r_creux']
MARGE = max(rv, rc, R['apport']) + 1.0
bande = MARGE / PAS + 2
P = D['P'].astype(np.float32)
cles = [k[2:] for k in D.files if k.startswith('P_plus')]
bas, haut = np.minimum.reduce([P.min(0)] + [D['P_' + k].min(0) for k in cles]), np.maximum.reduce([P.max(0)] + [D['P_' + k].max(0) for k in cles])
ORIGINE = np.floor((bas - MARGE) / PAS).astype(int) - 3
FORME = tuple(int(x) for x in np.ceil((haut + MARGE) / PAS).astype(int) + 4 - ORIGINE)
O = tableau(niveau(P, tri=D['F'], bande=bande), ORIGINE, FORME)
seule = mesures(O)


def operer(O, genre):
    """Réunit (plus) ou retire (moins) les solides de ce genre. Une réunion ne garde pas les distances à l'intérieur (la couture des deux solides y reste) : on les refait."""
    k = [k for k in D.files if k.startswith('P_' + genre)]
    for c in k:                                                       # sur la seule boîte du solide : ailleurs il n'agit pas
        i0 = np.maximum(np.floor((D[c].min(0) - MARGE) / PAS).astype(int) - ORIGINE, 0)
        i1 = np.minimum(np.ceil((D[c].max(0) + MARGE) / PAS).astype(int) + 1 - ORIGINE, FORME)
        S = tableau(niveau(D[c], tri=D['F_' + c[2:]], bande=bande), ORIGINE + i0, tuple(int(x) for x in i1 - i0))
        coin = O[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]]
        np.minimum(coin, S, out=coin) if genre == 'plus' else np.maximum(coin, -S, out=coin)
    return tableau(decaler(grille(O, ORIGINE), 0.0, bande), ORIGINE, FORME) if k else O


def fondre(A, x, y, z, r, f, marge):
    """Remplace, dans la boule de centre (x, y, z) et de rayon r, le champ A par f(A) ; fondu sur le dernier tiers. marge (mm) : ce que f lit autour."""
    c = np.array([x, y, z])
    i0 = np.maximum(np.floor((c - r) / PAS).astype(int) - ORIGINE, 0)
    i1 = np.minimum(np.ceil((c + r) / PAS).astype(int) - ORIGINE, FORME)
    m = int(np.ceil(marge / PAS)) + 1
    j0, j1 = np.maximum(i0 - m, 0), np.minimum(i1 + m, FORME)
    L = f(A[j0[0]:j1[0], j0[1]:j1[1], j0[2]:j1[2]].copy(), ORIGINE + j0)
    L = L[tuple(slice(a - b, a - b + e - a) for a, b, e in zip(i0, j0, i1))]
    X = [(np.arange(a, b) + o) * PAS - k for a, b, o, k in zip(i0, i1, ORIGINE, c)]
    d = np.sqrt(X[0][:, None, None] ** 2 + X[1][None, :, None] ** 2 + X[2][None, None, :] ** 2)
    w = np.clip((r - d) / (r / 3), 0, 1)
    w = (w * w * (3 - 2 * w)).astype(np.float32)
    coin = A[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]]
    coin += w * (L - coin)


def boucher(R0, saut=3):
    """Fermeture de rayon R0 : comble un creux plus étroit que lui en prolongeant la surface qui l'entoure. Sur une grille `saut` fois plus grosse (la surface
    rendue est ample, et la bande de distance doit contenir R0), relue par interpolation linéaire."""
    def f(A, _):
        p = PAS * saut
        n = int(np.ceil(R0 / p)) + 4
        E = np.pad(A[::saut, ::saut, ::saut], n, constant_values=MARGE)
        g = vdb.FloatGrid(MARGE); g.transform = vdb.createLinearTransform(voxelSize=p); g.gridClass = vdb.GridClass.LEVEL_SET
        g.copyFromArray(E, ijk=(0, 0, 0))
        for d, bande in ((0.0, R0 / p + 3), (R0, R0 / p + 3), (-R0, 5.0)):
            s, q = g.convertToQuads(isovalue=d)
            g = niveau(s, quad=q, bande=bande, pas=p)
        B = np.zeros(E.shape, np.float32)
        g.copyToArray(B, ijk=(0, 0, 0))
        for ax, m in enumerate(A.shape):
            x = np.arange(m) / saut + n
            i = np.minimum(x.astype(int), B.shape[ax] - 2); t = (x - i).astype(np.float32)
            t = t.reshape([-1 if k == ax else 1 for k in range(3)])
            B = np.take(B, i, ax) * (1 - t) + np.take(B, i + 1, ax) * t
        return np.minimum(A, B)                                       # une fermeture n'enlève rien
    return f


# 1. la surface est d'abord réparée : solides ajoutés, creux bouchés, lissages locaux ; 2. puis « usinée » : solides retirés
O = operer(O, 'plus')
for x, y, z, r in R['bouchages']:
    fondre(O, x, y, z, r, boucher(R['r_bouchage']), R['r_bouchage'] + 2)
for x, y, z, r, s in R['lissages']:
    fondre(O, x, y, z, r, lambda A, _: gauss(A, s), 3 * s)
O = operer(O, 'moins')
avant = mesures(O)
journal('grille', FORME, f'volume {avant[0] / 1000:.1f} cm3')

# ----- congés de fonderie
g = grille(O, ORIGINE)
if rv > 0:
    g = decaler(decaler(g, -rv, rv / PAS + 3), rv, (rc if rc > 0 else 1.0) / PAS + 3)
if rc > 0:
    g = decaler(decaler(g, rc, rc / PAS + 3), -rc, bande)
A = tableau(g, ORIGINE, FORME)
A = np.maximum(np.minimum(A, O + R['retrait']), O - R['apport'])
journal('congés')
if R['sigma'] > 0:
    A = gauss(A, R['sigma'])
apres = mesures(A)

# ----- peau : triangles, allégement, retour sur la surface
p, q = grille(A, ORIGINE).convertToQuads(isovalue=0.0)
tri = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]].astype(np.int32)
journal(len(tri), 'triangles bruts')
me = bpy.data.meshes.new('piece')
me.vertices.add(len(p)); me.vertices.foreach_set('co', p.astype(np.float32).ravel())
me.loops.add(tri.size); me.loops.foreach_set('vertex_index', tri.ravel())
me.polygons.add(len(tri)); me.polygons.foreach_set('loop_start', np.arange(0, tri.size, 3, dtype=np.int32))
me.update(calc_edges=True)
ob = bpy.data.objects.new('piece', me)
bpy.context.scene.collection.objects.link(ob)
m = ob.modifiers.new('allegement', 'DECIMATE')
m.ratio = min(1.0, R['triangles'] / len(tri)); m.use_collapse_triangulate = True
e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
V = np.zeros(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', V); V = V.reshape(-1, 3).astype(np.float64)
e.calc_loop_triangles()
T = np.zeros(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3)


def lire(C, X):
    """Valeur du champ C aux points X (interpolation trilinéaire)."""
    x = np.clip(X / PAS - ORIGINE, 0, np.array(FORME) - 1.001)
    i = x.astype(np.int64); f = x - i
    v = np.zeros(len(X))
    for c in range(8):
        d = np.array([(c >> 2) & 1, (c >> 1) & 1, c & 1])
        j = i + d
        v += np.prod(np.where(d, f, 1 - f), axis=1) * C[j[:, 0], j[:, 1], j[:, 2]]
    return v


def gradient(X):
    return np.stack([lire(A, X + PAS * u) - lire(A, X - PAS * u) for u in np.eye(3)], 1) / (2 * PAS)


for _ in range(3):
    d, n = lire(A, V), gradient(V)
    V -= (np.clip(d, -PAS, PAS) / np.maximum((n * n).sum(1), 0.05))[:, None] * n
N = gradient(V)
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
if (np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]) * N[T].sum(1)).sum() < 0:
    T = T[:, ::-1].copy()

# Normales : le champ porte encore les facettes de la CAO (à peine 0,1 mm, mais un reflet les montre). Là où la pièce coulée suit la CAO, elle reprend la normale
# lisse de celle-ci (peau d'origine C) ; dans un congé, où les deux s'écartent, elle garde celle du champ.
if 'PC' in D.files:
    PC, NC, FC = D['PC'].astype(float), D['NC'].astype(float), D['FC']
    arbre = BVHTree.FromPolygons([Vector(x) for x in PC], [tuple(int(i) for i in f) for f in FC])
    M, dist = N.copy(), np.full(len(V), 9.0)
    for i, x in enumerate(V):
        c, _, f, d = arbre.find_nearest(Vector(x), 1.5)
        if f is None:
            continue
        a, b, e = PC[FC[f]]
        u, v, w = b - a, e - a, np.array(c) - a
        uu, uv, vv, wu, wv = u @ u, u @ v, v @ v, w @ u, w @ v
        k = uu * vv - uv * uv
        if k < 1e-9:
            continue
        s, t = (vv * wu - uv * wv) / k, (uu * wv - uv * wu) / k
        n = NC[FC[f]].T @ np.array([1 - s - t, s, t])
        M[i], dist[i] = n / (np.linalg.norm(n) + 1e-12), d
    rampe = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((b - x) / (b - a), 0, 1))
    ang = np.degrees(np.arccos(np.clip((M * N).sum(1), -1, 1)))
    w = rampe(ang, *R['normales_angle']) * rampe(dist, 0.35, 0.7)
    for x, y, z, r in [b[:4] for b in R['bouchages'] + R['lissages']]:      # surface refaite à cet endroit : celle de la CAO n'y vaut plus
        w *= 1 - rampe(np.linalg.norm(V - np.array([x, y, z]), axis=1), 0.7 * r, r)
    A2 = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]
    for _ in range(3):                                             # poids étalé sur les voisins : pas de coin isolé
        nb = np.bincount(A2[:, 0], minlength=len(V)) + 1.0
        w = (w + np.bincount(A2[:, 0], w[A2[:, 1]], len(V))) / nb
    w *= rampe(ang, 30.0, 45.0)
    N = N + (M - N) * w[:, None]
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    journal(f'normales de la CAO reprises sur {100 * w.mean():.0f} % des sommets')
np.savez(SORTIE, P=V, N=N, F=T, ecart=lire(O, V).astype(np.float32), mesures=np.array([seule, avant, apres]))
journal(f'{len(T)} triangles ; fini')

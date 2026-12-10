"""Parois réelles des carters : un capot plein de la CAO devient une coque d'épaisseur donnée, ouverte en dessous et percée là où
quelque chose la traverse, avec ses bossages et ses nervures ; une tige rainurée s'allonge de pas entiers.

Le modèle CAO du SR-3iA (FANUC) dessine le capot du bras 2 comme un volume plein, fermé, posé sur un fond plat : l'inspecteur en
simulait la paroi (section hachurée sur 3,2 mm, insp.js). Ici la paroi existe : la coupe montre son épaisseur, l'intérieur du capot
ses bossages, et la vue éclatée peut l'enlever. Numpy, shapely et mapbox_earcut (outils/requirements.txt).
"""
import numpy as np


def souder(P, tol=1e-3):
    """Indice du point géométrique de chaque sommet (une CAO dédouble les sommets de ses arêtes vives)."""
    _, W = np.unique(np.round(np.asarray(P, float) / tol).astype(np.int64), axis=0, return_inverse=True)
    return W.ravel()


def normales_faces(P, F):
    """Normales unitaires et aires des triangles."""
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    a = np.linalg.norm(n, axis=1)
    return n / (a[:, None] + 1e-30), a / 2


def percer(P, N, F, centre, r, nz_min=0.3, segments=64):
    """Perce un trou rond vertical (axe z passant par centre = (x, y), rayon r) dans les faces tournées vers le haut (nz > nz_min) qui
    le recouvrent : chaque triangle touché est découpé exactement (shapely), retriangulé (earcut), ses nouveaux sommets posés sur
    son plan, ses normales interpolées. Les faces du dessous ne sont pas touchées. Rend (P, N, F)."""
    from shapely.geometry import Point, Polygon
    import mapbox_earcut as earcut
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    fn, _ = normales_faces(P, F)
    c = np.asarray(centre, float)
    disque = Point(c[0], c[1]).buffer(r, quad_segs=segments // 4)
    T = P[F]
    lo, hi = T[:, :, :2].min(1), T[:, :, :2].max(1)
    cand = np.where((fn[:, 2] > nz_min) & (lo[:, 0] < c[0] + r) & (hi[:, 0] > c[0] - r) & (lo[:, 1] < c[1] + r) & (hi[:, 1] > c[1] - r))[0]
    garder = np.ones(len(F), bool)
    nP, nN, nF, o = [P], [N], [], len(P)
    for t in cand:
        tri = Polygon(T[t, :, :2])
        if not tri.is_valid or not tri.intersects(disque):
            continue
        garder[t] = False
        reste = tri.difference(disque)
        if reste.is_empty:
            continue
        a, b, cc = T[t]
        Minv = np.linalg.inv(np.array([[a[0] - cc[0], b[0] - cc[0]], [a[1] - cc[1], b[1] - cc[1]]]))
        for poly in getattr(reste, 'geoms', [reste]):
            if poly.geom_type != 'Polygon' or poly.area < 1e-6:
                continue
            anneaux = [np.asarray(poly.exterior.coords)[:-1]] + [np.asarray(h.coords)[:-1] for h in poly.interiors]
            xy = np.concatenate(anneaux)
            ix = np.asarray(earcut.triangulate_float64(xy, np.cumsum([len(x) for x in anneaux]).astype(np.uint32)), np.int64).reshape(-1, 3)
            l = (Minv @ (xy - cc[:2]).T).T
            w = np.c_[l, 1 - l.sum(1)]                              # barycentriques (a, b, c) en xy, puis sur le plan du triangle
            p3, n3 = w @ T[t], w @ N[F[t]]
            n3 /= np.linalg.norm(n3, axis=1, keepdims=True) + 1e-12
            q = p3[ix]
            cr = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            ix, cr = ix[np.linalg.norm(cr, axis=1) > 1e-8], cr[np.linalg.norm(cr, axis=1) > 1e-8]     # sans triangle plat d'earcut
            sens = np.einsum('ij,j->i', cr, fn[t]) < 0
            ix[sens] = ix[sens][:, ::-1]                             # même sens que le triangle d'origine
            nP.append(p3); nN.append(n3); nF.append(ix + o); o += len(p3)
    return np.concatenate(nP), np.concatenate(nN), np.concatenate([F[garder]] + nF) if nF else F[garder]


def decalages(Pw, G, ep, seuil=0.985):
    """Déplacement vers l'intérieur de chaque sommet soudé, pour une paroi d'épaisseur ep : moindres carrés sur les plans des faces
    voisines, leurs normales regroupées à seuil près (cosinus) ; exact sur une arête vive ou dans un coin, normale moyenne divisée par
    le cosinus de l'écart sur une surface courbe. Plafonné à 2,5 ep (arêtes très aiguës)."""
    fn, fa = normales_faces(Pw, G)
    nv = len(Pw)
    lignes, cols = np.repeat(np.arange(len(G)), 3), G.ravel()
    o = np.argsort(cols, kind='stable')
    cols, lignes = cols[o], lignes[o]
    debut = np.searchsorted(cols, np.arange(nv + 1))
    D = np.zeros((nv, 3))
    for v in range(nv):
        fs = lignes[debut[v]:debut[v + 1]]
        fs = fs[fa[fs] > 1e-9]
        if not len(fs):
            continue
        groupes = []
        for f in fs[np.argsort(-fa[fs])]:
            for g in groupes:
                if g @ fn[f] > seuil * np.linalg.norm(g):
                    g += fa[f] * fn[f]
                    break
            else:
                groupes.append(fa[f] * fn[f])
        M = np.array([g / np.linalg.norm(g) for g in groupes])
        d = np.linalg.lstsq(M, -ep * np.ones(len(M)), rcond=None)[0]
        L = np.linalg.norm(d)
        D[v] = d * min(1.0, 2.5 * ep / (L + 1e-12))
    return D


def coque(P, N, F, ep, z_bas, trous=()):
    """Volume plein et fermé (P, N, F) posé sur un fond plat en z = z_bas → coque d'épaisseur ep ouverte en dessous.
    Les faces du fond sont retirées ; la peau intérieure est la peau extérieure décalée de ep vers l'intérieur (decalages) ; un chant
    plat ferme la paroi sur chaque bord : celui du fond reste dans le plan du fond, celui d'un trou (trous : [(x, y)], axes des trous
    percés par percer) reste sur le cylindre du trou. Rend (ext, int) : deux (P, N, F) ; ext garde les sommets et normales de la CAO,
    int réunit la peau intérieure (normales retournées) et les chants (arêtes vives)."""
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    fn, _ = normales_faces(P, F)
    fond = (fn[:, 2] < -0.99) & (np.abs(P[F].mean(1)[:, 2] - z_bas) < 0.2)
    F = F[~fond]
    W = souder(P)
    G = W[F]
    plat = (G[:, 0] == G[:, 1]) | (G[:, 1] == G[:, 2]) | (G[:, 2] == G[:, 0])     # deux sommets soudés : pas de face, pas de bord
    F, G = F[~plat], G[~plat]
    nv = int(W.max()) + 1
    Pw = np.zeros((nv, 3)); Pw[W] = P
    D = decalages(Pw, G, ep)
    # bords : arêtes vues une seule fois, orientées comme dans leur face
    E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2)
    cle = np.minimum(E[:, 0], E[:, 1]) * nv + np.maximum(E[:, 0], E[:, 1])
    _, inv, cnt = np.unique(cle, return_inverse=True, return_counts=True)
    bord = E[cnt[inv.ravel()] == 1]
    axes = [np.asarray(t, float) for t in trous]
    for v in np.unique(bord):
        p = Pw[v]
        if abs(p[2] - z_bas) < 0.2:
            D[v, 2] = 0.0
        elif axes:
            ax = min(axes, key=lambda a: np.linalg.norm(p[:2] - a))
            er = (p[:2] - ax) / (np.linalg.norm(p[:2] - ax) + 1e-12)
            D[v, :2] -= (D[v, :2] @ er) * er
    Pi, Ni, Fi = P + D[W], -N, F[:, ::-1].copy()
    a, b = bord[:, 0], bord[:, 1]
    Q = np.stack([Pw[b], Pw[a], Pw[a] + D[a], Pw[b] + D[b]], 1)          # (b, a, a', b') : le chant suit l'arête a → b de sa face
    nq = np.cross(Q[:, 1] - Q[:, 0], Q[:, 3] - Q[:, 0])
    nq /= np.linalg.norm(nq, axis=1, keepdims=True) + 1e-12
    k = np.arange(len(Q)) * 4 + len(Pi)
    Fc = np.r_[np.c_[k, k + 1, k + 2], np.c_[k, k + 2, k + 3]]
    Pint = np.r_[Pi, Q.reshape(-1, 3)]
    Nint = np.r_[Ni, np.repeat(nq, 4, axis=0)]
    return (P, N, F), (Pint, Nint, np.r_[Fi, Fc])


def revolution(centre, profil, n=24, ferme=True):
    """Solide de révolution autour de l'axe vertical passant par centre = (x, y) : profil [(r, z), …] parcouru dans le sens
    trigonométrique (r vers la droite, z vers le haut) ; une bande par segment, arêtes vives. ferme=False : pas de bande du dernier
    point au premier (pièce ouverte de ce côté, noyée dans une autre). Un point sur l'axe (r = 0) donne un éventail, sans triangle
    plat. Rend (P, N, F)."""
    profil = [tuple(map(float, q)) for q in profil]
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)
    i = np.arange(n); j = (i + 1) % n
    P, N, F, o = [], [], [], 0
    for (r0, z0), (r1, z1) in zip(profil, profil[1:] + (profil[:1] if ferme else [])):
        if r0 == 0 and r1 == 0:
            continue
        L = np.hypot(r1 - r0, z1 - z0)
        nr, nz = (z1 - z0) / L, -(r1 - r0) / L
        nn = np.c_[nr * ca, nr * sa, np.full(n, nz)]
        P += [np.c_[centre[0] + r0 * ca, centre[1] + r0 * sa, np.full(n, z0)], np.c_[centre[0] + r1 * ca, centre[1] + r1 * sa, np.full(n, z1)]]
        N += [nn, nn]
        bas, haut = np.c_[o + i, o + j, o + n + j], np.c_[o + i, o + n + j, o + n + i]     # deux sommets sur l'anneau r0, deux sur r1
        F += [haut] if r0 == 0 else [bas] if r1 == 0 else [bas, haut]
        o += 2 * n
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


def nervure(chemin, haut, h, e):
    """Nervure de rayon nul en bout : lame d'épaisseur e qui suit le chemin [(x, y)] (deux points ou plus), son chant supérieur en
    haut(x, y) (un peu noyé dans la paroi), sa hauteur h ; flancs, dessous et bouts fermés, arêtes vives. Rend (P, N, F)."""
    C = np.asarray(chemin, float)
    t = np.gradient(C, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    nrm = np.c_[-t[:, 1], t[:, 0]]
    zt = np.array([haut(x, y) for x, y in C])
    coins = lambda s: np.c_[C + s * e / 2 * nrm, zt]                       # haut d'un flanc
    G, Dr = coins(1), coins(-1)
    bas = lambda X: X - [0, 0, h]
    P, N, F = [], [], []

    def quad_bande(A, B, n_):
        o = sum(len(p) for p in P)
        P.extend([A, B]); N.extend([np.repeat([n_], len(A), 0)] * 2)
        m = len(A); i = np.arange(m - 1)
        F.extend([np.c_[o + i, o + m + i, o + m + i + 1], np.c_[o + i, o + m + i + 1, o + i + 1]])
    nmoy = np.r_[nrm.mean(0), 0]; nmoy /= np.linalg.norm(nmoy)
    quad_bande(bas(G), G, nmoy)                                             # flanc gauche
    quad_bande(Dr, bas(Dr), -nmoy)                                          # flanc droit
    quad_bande(bas(Dr), bas(G), np.array([0, 0, -1.0]))                     # dessous
    P, N, F = np.concatenate(P), np.concatenate(N), np.concatenate(F)
    # orientation : chaque triangle comme la normale de sa bande
    q = P[F]
    s = np.einsum('ij,ij->i', np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), N[F[:, 0]]) < 0
    F[s] = F[s][:, ::-1]
    # bouts
    bouts = []
    for k, sens in ((0, -1), (-1, 1)):
        a, b, c, d = G[k], Dr[k], bas(Dr[k]), bas(G[k])
        nb = np.r_[sens * t[k], 0]
        o = len(P) + 4 * len(bouts)
        tri = np.array([[o, o + 1, o + 2], [o, o + 2, o + 3]])
        qq = np.array([a, b, c, d])
        if np.cross(qq[1] - qq[0], qq[2] - qq[0]) @ nb < 0:
            tri = tri[:, ::-1]
        bouts.append((qq, np.repeat([nb], 4, 0), tri))
    return (np.r_[P, np.concatenate([b[0] for b in bouts])], np.r_[N, np.concatenate([b[1] for b in bouts])],
            np.r_[F, np.concatenate([b[2] for b in bouts])])


def couper(P, N, F, z):
    """Coupe les triangles qui traversent le plan horizontal z (aucun sommet ne doit y être exactement) : sommets nouveaux sur le
    plan, normales interpolées. Rend (P, N, F)."""
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    s = P[:, 2] > z
    k = s[F].sum(1)
    mix = (k == 1) | (k == 2)
    xP, xN, xF, cache = [], [], [], {}

    def point(i, j):
        cl = (min(i, j), max(i, j))
        if cl not in cache:
            t = (z - P[i, 2]) / (P[j, 2] - P[i, 2])
            n = N[i] + t * (N[j] - N[i])
            cache[cl] = len(P) + len(xP)
            xP.append(P[i] + t * (P[j] - P[i])); xN.append(n / (np.linalg.norm(n) + 1e-12))
        return cache[cl]
    for f in F[mix]:
        sf = s[f]
        iso = int(np.flatnonzero(sf if sf.sum() == 1 else ~sf)[0])          # le sommet seul de son côté
        a, b, c = f[iso], f[(iso + 1) % 3], f[(iso + 2) % 3]
        ab, ac = point(a, b), point(a, c)
        xF += [[a, ab, ac], [ab, b, c], [ab, c, ac]]
    if not xP:
        return P, N, F
    return np.r_[P, np.array(xP)], np.r_[N, np.array(xN)], np.r_[F[~mix], np.array(xF, np.int64)]


def allonger(P, N, F, z_c, dz):
    """Allonge un maillage de dz le long de z au-dessus de z_c : la partie haute monte de dz, et la tranche [z_c − dz, z_c], recopiée,
    comble l'écart. Pour une tige à rainure hélicoïdale de pas p, dz multiple de p : la rainure continue (raccord au plan z_c, à la
    tolérance de la facettisation près). Rend (P, N, F)."""
    P, N, F = couper(P, N, F, z_c)
    P, N, F = couper(P, N, F, z_c - dz)
    zc = P[F].mean(1)[:, 2]
    n = len(P)
    Ph = P + np.array([0.0, 0.0, dz])
    F2 = np.r_[F[zc < z_c], F[(zc > z_c - dz) & (zc < z_c)] + n, F[zc > z_c] + n]
    u, inv = np.unique(F2.ravel(), return_inverse=True)                    # sans les sommets qui ne servent plus
    return np.r_[P, Ph][u], np.r_[N, N][u], inv.reshape(-1, 3)

"""Parois réelles des carters : un capot plein de la CAO devient une coque d'épaisseur donnée, ouverte en dessous et percée là où
quelque chose la traverse, avec ses bossages et ses nervures ; une tige rainurée s'allonge de pas entiers ; une CAO presque étanche (trous d'un triangle,
triangles à l'envers) se répare avant d'être creusée.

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


def _lissages(w, N, raccord):
    """Groupes de lissage des coins : même place w et normales N reliées de proche en proche par moins de `raccord` degrés. Rend un numéro par coin."""
    q = np.round(N * 2000).astype(np.int64); u, prem, inv = np.unique(np.c_[w, q], axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    M, g, c = N[prem], np.arange(len(u)), np.cos(np.radians(raccord)); d = np.nonzero(np.r_[True, np.diff(u[:, 0]) > 0, True])[0]
    for i, k in zip(d[:-1], d[1:]):
        if k - i < 2: continue
        V = M[i:k] @ M[i:k].T > c; r = np.arange(k - i)
        for _ in range(k - i):                                                  # composantes connexes : le plus petit numéro gagne
            s = np.where(V, r, k).min(1)
            if (s == r).all(): break
            r = s
        g[i:k] = i + r
    return g[inv]


def _plans(P, F, w, g, fn, aire, raccord):
    """Vraies faces planes : triangles coplanaires accolés, à ne pas confondre avec une bande d'un cylindre (deux triangles coplanaires aussi). Une face est plane si elle est nettement plus
    large que ses voisines lisses et si l'arc qui la remplacerait, à la courbure du raccord, s'en écarterait de plus de 0,2 mm. Rend un masque par triangle et le numéro de la face."""
    G = w[F]; a, b = G.ravel(), np.roll(G, -1, 1).ravel(); f = np.repeat(np.arange(len(F)), 3); nv = int(w.max()) + 1
    cle = np.minimum(a, b) * nv + np.maximum(a, b); o = np.argsort(cle, kind='stable'); _, d, n = np.unique(cle[o], return_index=True, return_counts=True)
    h, k = o[d[n == 2]], o[d[n == 2] + 1]; c = np.einsum('ij,ij->i', fn[f[h]], fn[f[k]]); l = np.linalg.norm(P[F.ravel()[h]] - P[np.roll(F, -1, 1).ravel()[h]], axis=1)
    r = np.arange(len(F))
    def rac(i):
        while r[i] != i: r[i] = r[r[i]]; i = r[i]
        return i
    for i, m in zip(f[h[c > 0.99999]], f[k[c > 0.99999]]): r[rac(i)] = rac(m)
    r = np.array([rac(i) for i in range(len(F))]); _, r = np.unique(r, return_inverse=True); r = r.reshape(-1); nr = r.max() + 1
    A = np.bincount(r, aire / 2, nr); X = np.zeros(nr)                                              # largeur : aire / plus grande dimension
    e = P[F]; bord = np.concatenate([e[:, 0], e[:, 1], e[:, 2]]); q = np.r_[r, r, r]
    for v in np.eye(3).tolist() + [[.707, .707, 0], [.707, -.707, 0], [.707, 0, .707], [.707, 0, -.707], [0, .707, .707], [0, .707, -.707]]:
        t = bord @ np.array(v); hi, lo = np.full(nr, -1e9), np.full(nr, 1e9); np.maximum.at(hi, q, t); np.minimum.at(lo, q, t); X = np.maximum(X, hi - lo)
    L = A / (X + 1e-9); s = (c <= 0.99999) & (c > np.cos(np.radians(2 * raccord))) & (g[h] == g[(k // 3) * 3 + (k + 1) % 3]); lisse, plan = np.zeros(nr), np.zeros(nr)      # voisines lisses : même groupe de normales au bout de l'arête
    for u, v in ((r[f[h[s]]], r[f[k[s]]]), (r[f[k[s]]], r[f[h[s]]])):
        ok = (L[u] ** 2 * np.arccos(np.clip(c[s], -1, 1)) / (4 * (L[u] + L[v])) > 0.2) & (L[u] > 2.5 * L[v])
        np.add.at(lisse, u, l[s]); np.add.at(plan, u, l[s] * ok)
    return ((lisse > 0) & (plan > 0.9 * lisse))[r], r


RAPPEL = 0.05                       # rappel des normales accordées vers la moyenne pondérée de départ
ECART = 10.0                        # degrés : correction la plus grande qu'un accord peut donner (au-delà, la surface s'infléchit ou finit là : ses normales ne sont pas symétriques)
FLECHE = 0.35                       # mm : au-delà, l'arc que donnent deux normales n'est pas celui de la surface (écart de corde des tessellations d'origine : 0,1 à 0,3)


def _accorder(N0, mu, a, b, e, droite, tours=120):
    """Normales N0 (une par groupe) corrigées pour que chaque arête lisse soit la corde d'un arc : sur une surface, les normales de deux points voisins sont symétriques par rapport à la
    corde e, donc (na + nb) · e = 0 ; le long d'une arête droite (génératrice d'un cylindre, bord d'un plan), elles lui sont perpendiculaires toutes les deux. Moindres carrés, avec un rappel mu
    vers N0 (fort sur les faces planes) ; gradient conjugué."""
    n = len(N0); m = mu[:, None]
    def prod(X):
        ra, rb = np.einsum('ij,ij->i', X[a], e), np.einsum('ij,ij->i', X[b], e); s = np.where(droite, 0.0, 1.0)
        ra, rb = (ra + s * rb)[:, None] * e, (rb + s * ra)[:, None] * e; Y = m * X
        for c in range(3): Y[:, c] += np.bincount(a, ra[:, c], n) + np.bincount(b, rb[:, c], n)
        return Y
    X = N0.copy(); R = m * N0 - prod(X); D = R.copy(); rr = (R * R).sum(); fin = 1e-10 * rr + 1e-18
    for _ in range(tours):
        if rr < fin: break
        Y = prod(D); t = rr / (D * Y).sum(); X += t * D; R -= t * Y; r2 = (R * R).sum(); D = R + D * (r2 / rr); rr = r2
    return X / (np.linalg.norm(X, axis=1, keepdims=True) + 1e-12)


def normales_ponderees(P, N, F, angle=50.0, raccord=22.0):
    """Refait les normales d'une peau de carter : celle d'un coin est une moyenne de ses faces, prise sur celles que la CAO lisse ensemble (coins de même place, normales à moins de `raccord` :
    au raccord de deux surfaces tangentes, la CAO du LR Mate donne deux normales écartées de quelques degrés, qui dessinaient un pli). La tessellation d'origine donne le même poids à toutes
    les faces : bandes dans les reflets des cylindres, grandes faces planes penchées de 3 à 5° près d'un congé. Ici :
      1. poids sin α / (|a| |b|), a et b les côtés du coin (N. Max, « Weights for Computing Vertex Normals from Facet Normals », J. Graphics Tools 4(2), 1999), exact sur une sphère,
         presque sur un cylindre, même quand des bandes étroites et larges s'y suivent ;
      2. au bord d'une vraie face plane (_plans), la normale de cette face ;
      3. ailleurs, cette moyenne, ou la normale de la CAO si elle s'accorde nettement mieux avec les voisines : au bord d'une surface (lamage, trou, plan de joint), la moyenne ne voit qu'un côté ;
      4. les arêtes lisses sont accordées de proche en proche (_accorder) : le congé qui part d'une face plane en prend la tangente.
    Un coin dont la normale s'écarte de plus de `angle` de sa face (CAO abîmée, peau décalée) reçoit la moyenne des faces voisines à moins de `angle` de la sienne.
    Places et triangles inchangés ; un sommet est dédoublé si ses coins ne s'accordent plus. Rend (P, N, F)."""
    P = np.asarray(P, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    N = np.asarray(N, float); N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
    fn, _ = normales_faces(P, F)
    T = P[F]; e1, e2 = np.roll(T, -1, 1) - T, np.roll(T, 1, 1) - T
    l1, l2 = np.linalg.norm(e1, axis=2), np.linalg.norm(e2, axis=2)
    ang = np.arccos(np.clip(np.einsum('fkj,fkj->fk', e1, e2) / (l1 * l2 + 1e-12), -1, 1))
    aire = np.linalg.norm(np.cross(e1[:, 0], e2[:, 0]), axis=1)
    poids = (ang * aire[:, None]).ravel()
    fin = (aire / np.maximum(l1.max(1), 1e-9) > 0.02)[:, None]                                    # un triangle de moins de 0,02 mm de haut n'a pas de normale fiable
    courbe = (fin * aire[:, None] / (np.maximum(l1, 0.3) * np.maximum(l2, 0.3)) ** 2).ravel()
    coin, face, w = F.ravel(), np.repeat(np.arange(len(F)), 3), souder(P)[F].ravel()
    c = np.cos(np.radians(angle))
    bon = (np.einsum('ij,ij->i', N[coin], fn[face]) > c) & (aire[face] > 1e-9)
    g = _lissages(w, N[coin], raccord); _, g = np.unique(g, return_inverse=True); g = g.reshape(-1); ng = g.max() + 1
    def somme(p, k):
        S = np.zeros((ng, 3)); np.add.at(S, g[k], fn[face[k]] * p[k, None]); l = np.linalg.norm(S, axis=1); return S / (l[:, None] + 1e-15), l > 1e-12
    R0 = np.zeros((ng, 3)); np.add.at(R0, g, N[coin]); R0 /= np.linalg.norm(R0, axis=1, keepdims=True) + 1e-12
    S, mu = R0.copy(), np.full(ng, 1.0)
    for p in (poids, courbe):
        X, ok = somme(p, bon); ok &= np.einsum('ij,ij->i', X, R0) > 0.5; S[ok] = X[ok]; mu[ok] = RAPPEL
    plan, _ = _plans(P, F, souder(P), g, fn, aire, raccord); k = bon & plan[face]
    if k.any():
        X, ok = somme(poids, k); q = np.ones(ng); np.minimum.at(q, g[k], np.einsum('ij,ij->i', fn[face[k]], X[g[k]])); ok &= q > 0.9998; S[ok] = X[ok]; mu[ok] = 20.0      # deux plans sur un même coin : pas de tangente commune
    i = np.arange(len(coin)); j = (i // 3) * 3 + (i + 1) % 3; e = P[coin[j]] - P[coin[i]]; l = np.linalg.norm(e, axis=1); k = bon[i] & bon[j] & (l > 0.3) & (g[i] != g[j])
    _, u = np.unique(np.minimum(g[i], g[j])[k] * ng + np.maximum(g[i], g[j])[k], return_index=True); k = np.nonzero(k)[0][u]
    a, b, lk, e = g[i[k]], g[j[k]], l[k], e[k] / l[k, None]; libre = mu < 1.0; M = S.copy()
    for _ in range(12):                                                        # la normale de la CAO remplace la moyenne pondérée là où elle s'accorde mieux avec les voisines
        rb, ra = np.einsum('ij,ij->i', S[b], e), np.einsum('ij,ij->i', S[a], e)
        r = [np.bincount(a, (np.einsum('ij,ij->i', X[a], e) + rb) ** 2, ng) + np.bincount(b, (np.einsum('ij,ij->i', X[b], e) + ra) ** 2, ng) for X in (R0, M)]
        S2 = np.where((libre & (r[0] < 0.8 * r[1]))[:, None], R0, M)
        if (S2 == S).all(): break
        S = S2
    droite, S2 = np.zeros(len(a), bool), S
    for _ in range(4):                                                         # arc de plus de FLECHE : la CAO est découpée plus fin, l'arête est droite
        neuf = np.abs(np.einsum('ij,ij->i', S2[b] - S2[a], e)) * lk / 8 > FLECHE
        if _ and not (neuf & ~droite).any(): break
        droite |= neuf; S2 = _accorder(S, mu, a, b, e, droite)
    d = np.degrees(np.arccos(np.clip(np.einsum('ij,ij->i', S, S2), -1, 1))); S = S + (S2 - S) * np.minimum(1.0, ECART / np.maximum(d, 1e-9))[:, None]; S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-12
    R = np.where(bon[:, None], S[g], N[coin])
    ordre = np.argsort(w, kind='stable'); debut = np.searchsorted(w[ordre], np.arange(w.max() + 2))
    for i in np.nonzero(~bon & (aire[face] > 1e-9))[0]:
        v = ordre[debut[w[i]]:debut[w[i] + 1]]; v = v[(fn[face[v]] @ fn[face[i]]) > c]
        s = (fn[face[v]] * poids[v, None]).sum(0); s = s if np.linalg.norm(s) > 1e-12 else fn[face[i]]
        R[i] = s / np.linalg.norm(s)
    _, prem, inv = np.unique(np.c_[coin, np.round(R * 20000).astype(np.int64)], axis=0, return_index=True, return_inverse=True)
    return P[coin[prem]], R[prem], inv.reshape(-1, 3)


def effacer_marches(P, N, F, h=0.7):
    """Marches parasites d'une CAO dont les surfaces ne se rejoignent pas tout à fait (tourelle du LR Mate : 0,1 à 0,5 mm) : un triangle de moins de h mm de haut, en travers de la surface
    qui l'entoure alors qu'elle est la même des deux côtés, dessinait un trait noir. Ses coins prennent la normale de cette surface ; places et triangles inchangés. Rend (P, N, F, nombre)."""
    F = np.asarray(F, np.int64).reshape(-1, 3); fn, aire = normales_faces(P, F); T = P[F]; L = np.linalg.norm(np.roll(T, -1, 1) - T, axis=2).max(1)
    mince = 2 * aire / (L + 1e-12) < h; w = souder(P)[F].ravel(); n = w.max() + 1; ordre = np.argsort(w, kind='stable'); debut = np.searchsorted(w[ordre], np.arange(n + 1))
    R = N[F].copy(); fait = 0
    for f in np.nonzero(mince)[0]:
        V = []
        for k in range(3):
            c = ordre[debut[w[3 * f + k]]:debut[w[3 * f + k] + 1]]; c = c[~mince[c // 3]]
            if len(c): V.append(N[F.ravel()[c[np.argmax(aire[c // 3])]]])
        if len(V) < 2: continue
        V = np.array(V); m = V.sum(0); m /= np.linalg.norm(m) + 1e-12
        if (V @ m).min() < (0.88 if fn[f] @ m > 0 else 0.5) or fn[f] @ m > 0.77: continue      # ses voisines diffèrent (vrai chanfrein ; replié sous la surface, il n'en est pas un) ou il est dans la surface
        R[f] = m if len(V) < 3 else V; fait += 1
    coin = F.ravel(); _, prem, inv = np.unique(np.c_[coin, np.round(R.reshape(-1, 3) * 20000).astype(np.int64)], axis=0, return_index=True, return_inverse=True)
    return P[coin[prem]], R.reshape(-1, 3)[prem], inv.reshape(-1, 3), fait


def fleches(Pw, G, Nc):
    """Flèche, au milieu de chaque arête, de la surface courbe que des triangles plats remplacent : D (f, 3, 3), à ajouter au milieu de l'arête (k, k + 1) du triangle f. Pw : places soudées ;
    G (f, 3) : leurs numéros ; Nc (f, 3, 3) : normales des coins. Arête lisse (même normale des deux côtés) : triangle courbe de Vlachos, Peters, Boyd et Mitchell, « Curved PN Triangles »
    (I3D 2001), pris au milieu de l'arête ; arête vive : cubique d'Hermite dont les tangentes sont celles de l'intersection des deux surfaces (produit vectoriel des deux normales). Les deux
    triangles d'une arête reçoivent la même flèche : le maillage recoupé reste jointif. Nulle sur un bord, là où les normales ne s'accordent pas avec les faces, au-delà de 0,5 mm (la CAO est
    découpée plus fin) sous 2,3° de tour le long de l'arête (déjà lisse à l'œil) et, sur une arête lisse, au-delà du quart de la
    hauteur de ses triangles (longue bande fine d'un congé : l'arc ne serait que l'erreur des normales).
    decCourber (src/app/09_decodage.js) suit la même règle."""
    nv, f = len(Pw), len(G)
    a, b = G.ravel(), np.roll(G, -1, 1).ravel(); na, nb = Nc.reshape(-1, 3), np.roll(Nc, -1, 1).reshape(-1, 3)
    fn, aire = normales_faces(Pw, G); fn, aire = np.repeat(fn, 3, 0), np.repeat(aire, 3)
    D = np.zeros((3 * f, 3)); dot = lambda x, y: np.einsum('ij,ij->i', x, y); u = lambda x: x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-12)
    cle = np.minimum(a, b) * nv + np.maximum(a, b); o = np.lexsort((a > b, cle)); k, d, n = np.unique(cle[o], return_index=True, return_counts=True)
    h, g = o[d[n == 2]], o[d[n == 2] + 1]; bon = (a[h] == b[g]) & (a[h] != b[h]); h, g = h[bon], g[bon]             # deux faces, parcourues en sens contraires
    e = Pw[b[h]] - Pw[a[h]]; L = np.linalg.norm(e, axis=1); A1, B1, A2, B2 = na[h], nb[h], nb[g], na[g]
    sain = np.min([dot(A1, fn[h]), dot(B1, fn[h]), dot(A2, fn[g]), dot(B2, fn[g])], axis=0) > 0.64
    sa, sb = dot(A1, A2), dot(B1, B2); lisse, vive = (sa > 0.98) & (sb > 0.98), (sa < 0.9) & (sb < 0.9)
    ma, mb = u(A1 + A2), u(B1 + B2); dl = (dot(e, mb)[:, None] * mb - dot(e, ma)[:, None] * ma) / 8
    ta, tb = np.cross(A1, A2), np.cross(B1, B2); ta, tb = u(ta * np.sign(dot(ta, e))[:, None]), u(tb * np.sign(dot(tb, e))[:, None])
    vive &= (dot(ta, e) > 0.76 * L) & (dot(tb, e) > 0.76 * L); dv = (ta - tb) * L[:, None] / 8
    d = np.where(lisse[:, None], dl, np.where(vive[:, None], dv, 0.0)); s = np.linalg.norm(d, axis=1)
    d[~sain | (s > np.minimum(0.13 * L, 0.5)) | (s < 0.005 * L) | lisse & (s > 0.5 * np.minimum(aire[h], aire[g]) / (L + 1e-12))] = 0.0
    D[h] = d; D[g] = d
    return D.reshape(f, 3, 3)


def normale_milieu(na, nb, e):
    """Normale au milieu d'une arête courbe e = b − a : interpolation quadratique des triangles courbes (Vlachos 2001), qui rend l'inflexion d'une surface en S."""
    s = na + nb; h = s - e * (2 * np.einsum('ij,ij->i', e, s) / (np.einsum('ij,ij->i', e, e) + 1e-12))[:, None]
    h /= np.linalg.norm(h, axis=1, keepdims=True) + 1e-12
    m = s / 4 + h / 2
    return m / (np.linalg.norm(m, axis=1, keepdims=True) + 1e-12)


def composantes(P, F):
    """Faces groupées par solide : composantes connexes du maillage, sommets confondus soudés (souder). Rend une liste de tableaux
    d'indices de faces (une CAO assemble plusieurs solides dans une même matière)."""
    F = np.asarray(F, np.int64).reshape(-1, 3)
    G = souder(P)[F]
    parent = np.arange(int(G.max()) + 1)

    def racine(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for a, b, c in G:
        ra = racine(a)
        parent[racine(b)] = ra
        parent[racine(c)] = ra
    lab = np.array([racine(a) for a in G[:, 0]])
    return [np.flatnonzero(lab == l) for l in np.unique(lab)]


def percer(P, N, F, centre, r, nz_min=0.3, segments=64):
    """Perce un trou rond vertical (axe z passant par centre = (x, y), rayon r) dans les faces tournées vers le haut (nz > nz_min) qui
    le recouvrent : chaque triangle touché est découpé exactement (shapely), retriangulé (earcut), ses nouveaux sommets posés sur
    son plan, ses normales interpolées. Les faces du dessous ne sont pas touchées. Rend (P, N, F)."""
    from shapely.geometry import Point
    return _percer_z(P, N, F, Point(float(centre[0]), float(centre[1])).buffer(r, quad_segs=segments // 4), 1, nz_min)


_PERM = {0: (1, 2, 0), 1: (2, 0, 1), 2: (0, 1, 2)}          # permutations circulaires : elles gardent le sens des triangles


def percer_forme(P, N, F, forme, axe=2, sens=1, nz_min=0.3):
    """Perce un trou de forme quelconque (polygone shapely, trous compris) dans les faces tournées vers le sens (+1 ou −1) de l'axe
    (0 = x, 1 = y, 2 = z). La forme est dans le plan des deux autres axes pris dans l'ordre circulaire : (y, z) pour x, (z, x) pour y,
    (x, y) pour z. Même découpe exacte que percer. Rend (P, N, F)."""
    perm = list(_PERM[axe])
    P2, N2, F2 = _percer_z(np.asarray(P, float)[:, perm], np.asarray(N, float)[:, perm], F, forme, sens, nz_min)
    inv = np.argsort(perm)
    return P2[:, inv], N2[:, inv], F2


def _percer_z(P, N, F, forme, sens, nz_min):
    """Noyau de percer et de percer_forme : l'axe du trou est z, forme est dans le plan (x, y)."""
    import mapbox_earcut as earcut
    from shapely.geometry import Polygon
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    fn, _ = normales_faces(P, F)
    x0, y0, x1, y1 = forme.bounds
    T = P[F]
    lo, hi = T[:, :, :2].min(1), T[:, :, :2].max(1)
    cand = np.where((sens * fn[:, 2] > nz_min) & (lo[:, 0] < x1) & (hi[:, 0] > x0) & (lo[:, 1] < y1) & (hi[:, 1] > y0))[0]
    garder = np.ones(len(F), bool)
    nP, nN, nF, o = [P], [N], [], len(P)
    for t in cand:
        tri = Polygon(T[t, :, :2])
        if not tri.is_valid or not tri.intersects(forme):
            continue
        garder[t] = False
        reste = tri.difference(forme)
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
            sens_t = np.einsum('ij,j->i', cr, fn[t]) < 0
            ix[sens_t] = ix[sens_t][:, ::-1]                         # même sens que le triangle d'origine
            nP.append(p3); nN.append(n3); nF.append(ix + o); o += len(p3)
    return np.concatenate(nP), np.concatenate(nN), np.concatenate([F[garder]] + nF) if nF else F[garder]


def decalages(Pw, G, ep, seuil=0.985, cone=None):
    """Déplacement vers l'intérieur de chaque sommet soudé, pour une paroi d'épaisseur ep : moindres carrés sur les plans des faces
    voisines, leurs normales regroupées à seuil près (cosinus) ; exact sur une arête vive ou dans un coin, normale moyenne divisée par
    le cosinus de l'écart sur une surface courbe. Plafonné à 2,5 ep (arêtes très aiguës).
    cone (cosinus, 0,4 par exemple) : pour une CAO fine ou mal conditionnée (petits congés, languettes), le déplacement des moindres carrés peut partir de travers ou
    en pointe ; s'il s'écarte de plus de l'angle du cône de la normale moyenne (aire) du sommet, ou s'il passe 1,8 ep (un coin de cube : 1,73), il est remplacé par la normale moyenne de longueur ep."""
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
        if cone is not None:
            nm = sum(fa[f] * fn[f] for f in fs)
            nm = nm / (np.linalg.norm(nm) + 1e-12)
            if L > 1.8 * ep or d @ -nm < cone * L:
                d, L = -ep * nm, ep
        D[v] = d * min(1.0, 2.5 * ep / (L + 1e-12))
    return D


def _rentrer(Pw, D, solide, fonds=(), facteurs=(0.7, 0.5, 0.3, 0.15)):
    """Ramène dans le volume plein solide = (P, F) les sommets intérieurs Pw + D qui en sortent : leur déplacement est réduit par les facteurs successifs jusqu'à ce que le point
    y soit (au pire le dernier facteur). Un sommet posé sur un fond plat est essayé un peu en retrait du plat, du côté du volume ; aucun sommet intérieur ne passe de l'autre côté du plat. Rend D."""
    import trimesh
    m = trimesh.Trimesh(np.asarray(solide[0], float), np.asarray(solide[1], np.int64).reshape(-1, 3), process=False)
    retrait = np.zeros((len(Pw), 3))
    for ax, sens, plan in fonds:
        sur = np.abs(Pw[:, ax] - plan) < 0.2
        retrait[sur, ax] = -sens * 0.05
    D = D.copy()
    for ax, sens, plan in fonds:                                   # la peau intérieure ne dépasse pas le plat du fond : un fond plan arrête la coque
        trop = sens * (Pw[:, ax] + D[:, ax] - plan) > 0
        D[trop, ax] = plan - Pw[trop, ax]
    dedans = m.contains(Pw + D + retrait)
    for k in facteurs:
        mal = ~dedans
        if not mal.any():
            break
        D[mal] *= k / (facteurs[facteurs.index(k) - 1] if facteurs.index(k) else 1.0)
        dedans[mal] = m.contains(Pw[mal] + D[mal] + retrait[mal])
    return D


def coque(P, N, F, ep, z_bas=None, trous=(), fond=None, cone=None, dedans=None):
    """Volume plein et fermé (P, N, F) → coque d'épaisseur ep. Sans fond ni z_bas, la coque reste fermée (percer et percer_forme y
    ouvrent des trous) ; z_bas : le volume est posé sur un fond plat en z = z_bas, coque ouverte en dessous ; fond = (axe, sens, plan) :
    le fond est la face qui regarde le sens (+1 ou −1) de l'axe (0 = x, 1 = y, 2 = z), au plan donné (coque ouverte de ce côté) ;
    une liste de tels triplets ouvre la coque de plusieurs côtés. Les faces du fond sont retirées ; la peau intérieure est la peau extérieure décalée de ep vers l'intérieur (decalages) ; un chant
    plat ferme la paroi sur chaque bord : celui du fond reste dans le plan du fond, celui d'un trou reste sur le cylindre du trou.
    trous : un trou rond vertical percé par percer s'y note (x, y), le centre de son axe ; un trou percé par percer_forme s'y note
    (axe, forme), la même forme. Rend (ext, int) : deux (P, N, F) ; ext garde les sommets et normales de la CAO, int réunit la peau
    intérieure (normales retournées) et les chants (arêtes vives). cone : voir decalages (CAO fine ou mal conditionnée). dedans : (P, F) du volume plein et fermé dont la coque est faite (la coque elle-même est ouverte aux fonds et aux
    trous) : un sommet de la peau intérieure qui sortirait du volume (une nervure, une bride de moins de deux épaisseurs : les deux peaux se croisent) est ramené vers sa
    peau extérieure jusqu'à y rentrer."""
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    fonds = [] if fond is None else [fond] if np.ndim(fond[0]) == 0 else list(fond)
    if z_bas is not None:
        fonds.append((2, -1, z_bas))
    fn, _ = normales_faces(P, F)
    for ax_f, sens_f, plan_f in fonds:
        F = F[~((sens_f * fn[:, ax_f] > 0.99) & (np.abs(P[F].mean(1)[:, ax_f] - plan_f) < 0.2))]
        fn, _ = normales_faces(P, F)
    W = souder(P)
    G = W[F]
    plat = (G[:, 0] == G[:, 1]) | (G[:, 1] == G[:, 2]) | (G[:, 2] == G[:, 0])     # deux sommets soudés : pas de face, pas de bord
    F, G = F[~plat], G[~plat]
    nv = int(W.max()) + 1
    Pw = np.zeros((nv, 3)); Pw[W] = P
    D = decalages(Pw, G, ep, cone=cone)
    # bords : arêtes vues une seule fois, orientées comme dans leur face
    E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2)
    cle = np.minimum(E[:, 0], E[:, 1]) * nv + np.maximum(E[:, 0], E[:, 1])
    _, inv, cnt = np.unique(cle, return_inverse=True, return_counts=True)
    bord = E[cnt[inv.ravel()] == 1]
    axes = [np.asarray(t, float) for t in trous if not hasattr(t[1], 'boundary')]
    formes = [(int(t[0]), t[1].boundary) for t in trous if hasattr(t[1], 'boundary')]
    if formes:
        from shapely.geometry import Point
    for v in np.unique(bord):
        p = Pw[v]
        sur = [f for f in fonds if abs(p[f[0]] - f[2]) < 0.2]
        if sur:
            for f in sur:
                D[v, f[0]] = 0.0
            continue
        for axe, contour in formes:                                      # trou de forme quelconque : le chant garde la direction de l'axe
            u = _PERM[axe]
            if contour.distance(Point(p[u[0]], p[u[1]])) < 0.01:
                e = np.zeros(3); e[axe] = 1.0
                den = D[v] @ e
                if abs(den) > 0.2 * np.linalg.norm(D[v]):
                    D[v] = e * (D[v] @ D[v]) / den
                else:
                    D[v] = e * np.sign(den or 1.0) * ep
                break
        else:
            if axes:
                ax = min(axes, key=lambda a: np.linalg.norm(p[:2] - a))
                er = (p[:2] - ax) / (np.linalg.norm(p[:2] - ax) + 1e-12)
                D[v, :2] -= (D[v, :2] @ er) * er
    if dedans is not None:
        D = _rentrer(Pw, D, dedans, fonds)
    Pi, Ni, Fi = P + D[W], -N, F[:, ::-1].copy()
    if not len(bord):
        return (P, N, F), (Pi, Ni, Fi)
    a, b = bord[:, 0], bord[:, 1]
    Q = np.stack([Pw[b], Pw[a], Pw[a] + D[a], Pw[b] + D[b]], 1)          # (b, a, a', b') : le chant suit l'arête a → b de sa face
    nq = np.cross(Q[:, 1] - Q[:, 0], Q[:, 3] - Q[:, 0])
    nq /= np.linalg.norm(nq, axis=1, keepdims=True) + 1e-12
    k = np.arange(len(Q)) * 4 + len(Pi)
    Fc = np.r_[np.c_[k, k + 1, k + 2], np.c_[k, k + 2, k + 3]]
    Pint = np.r_[Pi, Q.reshape(-1, 3)]
    Nint = np.r_[Ni, np.repeat(nq, 4, axis=0)]
    return (P, N, F), (Pint, Nint, np.r_[Fi, Fc])


def extruder(poly, z0, z1, lisse=25.0):
    """Prisme droit fermé sur un polygone shapely (trous compris), de z0 à z1 : peau latérale, dessus et dessous. Les normales de la peau
    latérale sont lissées entre deux arêtes voisines qui font moins de lisse degrés (cylindre, congé d'angle), les autres restent
    vives. Sert à réunir des solides qui se recouvrent (un cylindre et un bossage : la réunion des deux contours) avant d'en faire une
    coque. Rend (P, N, F), étanche, normales vers l'extérieur."""
    import mapbox_earcut as earcut
    from shapely.geometry.polygon import orient
    poly = orient(poly, 1.0)                                   # extérieur anti-horaire, trous horaires : le solide est à gauche de chaque arête
    cos_l = np.cos(np.radians(lisse))
    P, N, F, o = [], [], [], 0
    anneaux = [np.asarray(poly.exterior.coords)[:-1]] + [np.asarray(h.coords)[:-1] for h in poly.interiors]
    for C in anneaux:
        t = np.roll(C, -1, axis=0) - C
        L = np.linalg.norm(t, axis=1)
        nrm = np.c_[t[:, 1], -t[:, 0]] / L[:, None]            # à droite de l'arête : vers l'extérieur du solide
        av, ap = np.roll(nrm, 1, axis=0), np.roll(nrm, -1, axis=0)
        na = np.where((np.einsum('ij,ij->i', nrm, av) > cos_l)[:, None], nrm + av, nrm)
        nb = np.where((np.einsum('ij,ij->i', nrm, ap) > cos_l)[:, None], nrm + ap, nrm)
        na /= np.linalg.norm(na, axis=1, keepdims=True); nb /= np.linalg.norm(nb, axis=1, keepdims=True)
        A, B = C, np.roll(C, -1, axis=0)
        n = len(C)
        z = lambda X, h: np.c_[X, np.full(len(X), h)]
        P += [z(A, z0), z(B, z0), z(B, z1), z(A, z1)]
        N += [np.c_[na, np.zeros(n)], np.c_[nb, np.zeros(n)], np.c_[nb, np.zeros(n)], np.c_[na, np.zeros(n)]]
        i = np.arange(n) + o
        F += [np.c_[i, i + n, i + 2 * n], np.c_[i, i + 2 * n, i + 3 * n]]
        o += 4 * n
    xy = np.concatenate(anneaux)
    fin = np.cumsum([len(a) for a in anneaux]).astype(np.uint32)
    T = np.asarray(earcut.triangulate_float64(xy, fin), np.int64).reshape(-1, 3)
    cr = np.cross(np.c_[xy[T[:, 1]] - xy[T[:, 0]], np.zeros(len(T))], np.c_[xy[T[:, 2]] - xy[T[:, 0]], np.zeros(len(T))])[:, 2]
    T[cr < 0] = T[cr < 0][:, ::-1]                             # anti-horaires vus d'en haut
    for h, sens in ((z1, 1), (z0, -1)):
        P.append(np.c_[xy, np.full(len(xy), h)]); N.append(np.tile([0.0, 0.0, sens], (len(xy), 1)))
        F.append((T if sens > 0 else T[:, ::-1]) + o); o += len(xy)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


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


def couper(P, N, F, z, axe=2):
    """Coupe les triangles qui traversent le plan z = valeur (axe : 0 = x, 1 = y, 2 = z ; aucun sommet ne doit y être exactement) :
    sommets nouveaux sur le plan, normales interpolées. Rend (P, N, F)."""
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    s = P[:, axe] > z
    k = s[F].sum(1)
    mix = (k == 1) | (k == 2)
    xP, xN, xF, cache = [], [], [], {}

    def point(i, j):
        cl = (min(i, j), max(i, j))
        if cl not in cache:
            t = (z - P[i, axe]) / (P[j, axe] - P[i, axe])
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


def contour_plan(P, F, axe, sel, simplifier=0.02):
    """Contour extérieur (polygone shapely, sans trou) de la projection des triangles F[sel] sur le plan des deux autres axes, pris dans
    l'ordre circulaire comme percer_forme : (y, z) pour x, (z, x) pour y, (x, y) pour z. Sert à relever dans une CAO l'empreinte d'une face
    plane (un couvercle, un panneau) pour la percer dans le carter et la reprendre en pièce séparée. Rend le polygone simplifié."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    P = np.asarray(P, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    a, b = _PERM[axe][:2]
    polys = [q for q in (Polygon(P[f][:, [a, b]]) for f in F[sel]) if q.is_valid and q.area > 1e-9]
    u = unary_union(polys)
    if u.geom_type != 'Polygon':
        u = max(u.geoms, key=lambda g: g.area)
    return Polygon(u.exterior).simplify(simplifier)


def faces_dans_forme(P, F, forme, axe, marge=0.05):
    """Masque des triangles dont le centre se projette dans la forme (polygone shapely élargi de marge), dans le plan de percer_forme : les
    parois d'une rainure, que percer_forme ne coupe pas (elles ne regardent pas l'axe), s'y retirent avec les faces du dessus."""
    import shapely
    P = np.asarray(P, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    a, b = _PERM[axe][:2]
    c = P[F].mean(1)
    zone = forme.buffer(marge)
    if hasattr(shapely, 'contains_xy'):
        return np.asarray(shapely.contains_xy(zone, c[:, a], c[:, b]), bool)
    from shapely.geometry import Point
    from shapely.prepared import prep
    pf = prep(zone)
    return np.array([pf.contains(Point(q[a], q[b])) for q in c], bool)


def _aretes_libres(P, F, tol=1e-3):
    """Demi-arêtes (a, b) sans jumelle (b, a), en indices de points soudés. Rend (W, libres) : W = point soudé de chaque sommet."""
    W = souder(P, tol)
    G = W[np.asarray(F, np.int64).reshape(-1, 3)]
    E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2)
    E = E[E[:, 0] != E[:, 1]]
    nv = int(W.max()) + 1
    sans = ~np.isin(E[:, 0] * nv + E[:, 1], E[:, 1] * nv + E[:, 0])
    return W, E[sans]


def _boucles(libres, Pw):
    """Découpe les demi-arêtes libres en cycles fermés (a→b, b→c… z→a). À un sommet de branchement (un trou pincé a un sommet commun : deux cycles),
    on prend le départ qui tourne le plus à gauche de l'arête d'arrivée, vu de la normale moyenne du cycle en cours."""
    sortie = {}
    for a, b in map(tuple, libres):
        sortie.setdefault(a, []).append(b)
    restant = {(a, b) for a, b in map(tuple, libres)}
    cycles = []
    while restant:
        a0, b0 = min(restant)
        cyc = [a0]; a, b = a0, b0
        restant.discard((a, b))
        while b != a0:
            cyc.append(b)
            cand = [c for c in sortie.get(b, []) if (b, c) in restant]
            if not cand:
                break
            if len(cand) > 1:
                u = Pw[b] - Pw[a]
                n = np.cross(Pw[cyc[-1]] - Pw[cyc[0]], Pw[cyc[len(cyc) // 2]] - Pw[cyc[0]]) if len(cyc) > 2 else np.array([0.0, 0.0, 1.0])
                n = n / (np.linalg.norm(n) + 1e-12)
                ang = [np.arctan2(np.dot(np.cross(u, Pw[c] - Pw[b]), n), np.dot(u, Pw[c] - Pw[b])) for c in cand]
                c = cand[int(np.argmax(ang))]
            else:
                c = cand[0]
            restant.discard((b, c)); a, b = b, c
        if b == a0 and len(cyc) >= 3:
            cycles.append(cyc)
    return cycles


def _combler(cyc, Pw):
    """Triangles (indices de points soudés) qui comblent le cycle de demi-arêtes libres cyc : le comblement parcourt chaque arête à l'envers, donc le polygone est
    le cycle inversé. earcut dans le plan moyen, chaque triangle de l'orientation du polygone. Si earcut ne rend pas n − 2 triangles (boucle pincée ou
    vrillée : une fente entre deux surfaces) : la surface d'aire minimale tendue sur le contour, sans point nouveau (programmation dynamique de Barequet et Sharir,
    « Filling gaps in the boundary of a polyhedron », 1995), qui ne creuse pas la fente ; au-delà de 60 points, éventail depuis le barycentre. Rend (triangles,
    barycentre ou None) ; dans l'éventail le troisième sommet vaut −1."""
    import mapbox_earcut as earcut
    poly = list(cyc[::-1]); X = Pw[poly]; c = X.mean(0)
    xy = (X - c) @ np.linalg.svd(X - c)[2][:2].T
    aire = lambda q: 0.5 * np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])
    A = aire(xy)
    if abs(A) > 1e-6:
        T = earcut.triangulate_float64(xy.astype(np.float64), np.array([len(xy)], dtype=np.uint32)).reshape(-1, 3)
        if len(T) == len(poly) - 2:
            return [[poly[i], poly[j], poly[k]] if aire(xy[[i, j, k]]) * A > 0 else [poly[i], poly[k], poly[j]] for i, j, k in T], None
    n = len(poly)
    if n <= 60:
        cout = np.zeros((n, n)); par = np.zeros((n, n), int)
        for e in range(2, n):
            for i in range(n - e):
                k = i + e; j = np.arange(i + 1, k)
                a = cout[i, j] + cout[j, k] + np.linalg.norm(np.cross(X[j] - X[i], X[k] - X[i]), axis=1); m = int(np.argmin(a)); cout[i, k], par[i, k] = a[m], j[m]
        T, pile = [], [(0, n - 1)]
        while pile:
            i, k = pile.pop()
            if k - i > 1:
                j = int(par[i, k]); T.append([poly[i], poly[j], poly[k]]); pile += [(i, j), (j, k)]
        return T, None
    return [[poly[i], poly[(i + 1) % len(poly)], -1] for i in range(len(poly))], c


def reparer_trous(P, N, F, tol=1e-3):
    """Ferme les trous d'une CAO presque étanche (la tourelle du LR Mate : 487 arêtes libres en 67 groupes, des trous d'un seul triangle, des fentes de 0,1 mm).
    Chaque boucle d'arêtes libres est comblée par earcut (éventail depuis son barycentre si elle est pincée). Les triangles ajoutés réutilisent les sommets
    du bord (normales de la CAO) ; seuls les points d'éventail sont nouveaux. Sans trou, rend le maillage tel quel. Rend (P, N, F)."""
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    W, libres = _aretes_libres(P, F, tol)
    if not len(libres):
        return P, N, F
    nv = int(W.max()) + 1
    Pw = np.zeros((nv, 3)); Pw[W] = P
    rep = np.zeros(nv, np.int64); rep[W] = np.arange(len(W))               # un sommet d'origine par point soudé
    nP, nN, nF = [], [], []
    for cyc in _boucles(libres, Pw):
        tri, centre = _combler(cyc, Pw)
        if centre is None:
            nF += [[rep[a], rep[b], rep[c]] for a, b, c in tri]
        else:
            nP.append(centre); nN.append(np.array([0.0, 0.0, 1.0]))
            nF += [[rep[a], rep[b], len(P) + len(nP) - 1] for a, b, _ in tri]
    garde = {}                                                               # un contour qui repasse par le même point : ni triangle plat, ni deux triangles dos à dos
    for t in nF:
        if len(set(t)) == 3:
            i = t.index(min(t)); t = (t[i], t[(i + 1) % 3], t[(i + 2) % 3]); dos = (t[0], t[2], t[1])
            if garde.get(dos): garde[dos] -= 1
            else: garde[t] = garde.get(t, 0) + 1
    nF = [t for t, k in garde.items() for _ in range(k)]
    return (np.vstack([P] + [np.array(nP).reshape(-1, 3)]), np.vstack([N] + [np.array(nN).reshape(-1, 3)]), np.vstack([F, np.array(nF, np.int64).reshape(-1, 3)]))


def sans_eclats(P, N, F, h=0.5, court=0.35, tours=30, dplan=0.94):
    """Éclats d'une CAO tessellée surface par surface : le long d'une couture, un sommet d'un côté tombe au milieu d'une arête de l'autre, et la couture se ferme par des triangles de quelques
    centièmes de millimètre. Leur arête longue et leurs deux arêtes courtes ne se courbent pas pareil (decCourber) : la fente s'ouvrait en trait noir. Un éclat plat (sommet sur l'arête opposée)
    disparaît en basculant cette arête, une aiguille (arête plus courte que 'court') en réunissant ses deux bouts, si les faces voisines ne tournent pas de plus de 20° (dplan : cosinus).
    Maillage fermé attendu (orienter, reparer_trous). Rend (P, N, F, nombre d'éclats retirés)."""
    P = np.asarray(P, float); F = np.asarray(F, np.int64).reshape(-1, 3); W = souder(P); X = np.zeros((W.max() + 1, 3)); X[W] = P
    T = [tuple(int(k) for k in t) for t in W[F]]; NC = [N[f].astype(float) for f in F]; vif = [len(set(t)) == 3 for t in T]; nb = 0
    de = {}                                                                          # arête orientée -> triangles
    for i, t in enumerate(T):
        if vif[i]:
            for k in range(3): de.setdefault((t[k], t[(k + 1) % 3]), []).append(i)
    au = {}                                                                          # sommet -> triangles
    for i, t in enumerate(T):
        if vif[i]:
            for k in t: au.setdefault(k, set()).add(i)
    def geo(t):
        a, b, c = X[t[0]], X[t[1]], X[t[2]]; n = np.cross(b - a, c - a); A = np.linalg.norm(n); L = max(np.linalg.norm(b - a), np.linalg.norm(c - b), np.linalg.norm(a - c))
        return n / (A + 1e-30), A / (L + 1e-30)
    G = [geo(t) if vif[i] else (np.zeros(3), 0.0) for i, t in enumerate(T)]
    def oter(i):
        t = T[i]; vif[i] = False
        for k in range(3): de[(t[k], t[(k + 1) % 3])].remove(i)
        for k in t: au[k].discard(i)
    def norm_en(v, n, sauf=()):                                                       # normale de coin déjà donnée en v à une face large, la plus proche de n
        m, q = -1, None
        for j in au.get(v, ()):
            if j in sauf: continue
            r = NC[j][T[j].index(v)]; s = float(r @ n) + (0.0 if G[j][1] > h else -0.3)
            if s > m: m, q = s, r
        return q if q is not None and q @ n > 0.9 else n
    def poser(t, g, nc):
        i = len(T); T.append(t); vif.append(True); G.append(g); NC.append(nc)
        for k in range(3): de.setdefault((t[k], t[(k + 1) % 3]), []).append(i); au.setdefault(t[k], set()).add(i)
        return i
    for _ in range(tours):
        fait = 0
        for i in sorted((i for i in range(len(T)) if vif[i] and G[i][1] < h), key=lambda i: G[i][1]):
            if not vif[i]: continue
            t = T[i]; l = [np.linalg.norm(X[t[(k + 1) % 3]] - X[t[k]]) for k in range(3)]; k = int(np.argmin(l)); hh = G[i][1]
            if l[k] < court:                                                          # aiguille : ses deux bouts réunis
                a, b = t[k], t[(k + 1) % 3]
                va = {v for j in au[a] for v in T[j]} - {a, b}; vb = {v for j in au[b] for v in T[j]} - {a, b}
                if len(va & vb) == 2 and len(de.get((a, b), ())) == 1 and len(de.get((b, a), ())) == 1:
                    ok = None
                    for garde, part, x in ((a, b, X[a]), (b, a, X[b]), (a, b, (X[a] + X[b]) / 2)):
                        xa, xb = X[a].copy(), X[b].copy(); X[a] = X[b] = x; pire = 1.0
                        for j in (au[a] | au[b]) - (au[a] & au[b]):
                            n2, h2 = geo(T[j])
                            if G[j][1] > h: pire = min(pire, float(n2 @ G[j][0]) if h2 > 0.05 else -1)
                        X[a], X[b] = xa, xb
                        if pire > dplan and (ok is None or pire > ok[0]): ok = (pire, garde, part, x)
                    if ok:
                        _, garde, part, x = ok; morts = au[a] & au[b]
                        for j in list(morts): oter(j)
                        X[garde] = x
                        for j in list(au[part]):
                            nc = NC[j]; tt = tuple(garde if v == part else v for v in T[j]); oter(j); poser(tt, None, nc)
                        for j in au[garde]: G[j] = geo(T[j])
                        fait += 1; continue
            k = int(np.argmax(l)); a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]        # éclat plat : c sur l'arête ab
            v = de.get((b, a), [])
            if len(v) != 1 or len(de[(a, b)]) != 1: continue
            j = v[0]; u = T[j]; x = [s for s in u if s not in (a, b)][0]
            if x == c or de.get((c, x)) or de.get((x, c)): continue
            t1, t2 = (a, x, c), (x, b, c); g1, g2 = geo(t1), geo(t2); nj, hj = G[j]
            if min(g1[1], g2[1]) <= min(hh, hj) * 1.02: continue
            if hj > h and min(g1[0] @ nj, g2[0] @ nj) < dplan: continue                    # la face voisine tournerait : vraie arête
            if hj <= h and g1[0] @ g2[0] < 0.5: continue
            sauf = {i, j}; q = lambda t_, n: np.array([NC[j][u.index(s)] if s in u and NC[j][u.index(s)] @ n > 0.9 and hj > h else norm_en(s, n, sauf) for s in t_])
            n1, n2 = q(t1, g1[0]), q(t2, g2[0]); oter(i); oter(j); poser(t1, g1, n1); poser(t2, g2, n2); fait += 1
        nb += fait
        if not fait: break
    K = [i for i in range(len(T)) if vif[i]]
    Q = np.array([X[list(T[i])] for i in K]).reshape(-1, 3); R = np.array([NC[i] for i in K]).reshape(-1, 3)
    _, prem, inv = np.unique(np.c_[np.round(Q * 1e4), np.round(R * 5e3)].astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return Q[prem], R[prem], inv.reshape(-1, 3), nb


def orienter(P, F, tol=1e-3):
    """Rend cohérent le sens des triangles d'une CAO (certains sont à l'envers) : parcours en largeur sur les arêtes que seules deux faces partagent, puis, par
    composante connexe, retournement vers l'extérieur (volume signé positif). Rend (F, nombre de triangles retournés)."""
    F = np.asarray(F, np.int64).reshape(-1, 3).copy()
    W = souder(P, tol)
    G = W[F]
    n, nv = len(F), int(W.max()) + 1
    E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1)
    cle = (np.minimum(E[..., 0], E[..., 1]) * nv + np.maximum(E[..., 0], E[..., 1])).ravel()
    ordre = np.argsort(cle, kind='stable')
    debut = np.r_[0, np.flatnonzero(np.diff(cle[ordre])) + 1, len(cle)]
    voisins = [[] for _ in range(n)]
    for a, b in zip(debut[:-1], debut[1:]):
        if b - a == 2 and ordre[a] // 3 != ordre[b - 1] // 3:
            i, j = ordre[a] // 3, ordre[b - 1] // 3
            voisins[i].append(j); voisins[j].append(i)
    arcs = lambda t: {(t[k], t[(k + 1) % 3]) for k in range(3)}
    flip = np.zeros(n, bool); vu = np.zeros(n, bool); comp = np.full(n, -1); nc = 0
    for s0 in range(n):
        if vu[s0]:
            continue
        pile = [s0]; vu[s0] = True; comp[s0] = nc
        while pile:
            i = pile.pop()
            ei = arcs(G[i][::-1] if flip[i] else G[i])
            for j in voisins[i]:
                if vu[j]:
                    continue
                ej = arcs(G[j])
                if ei & ej:                                                  # une arête commune parcourue dans le même sens : j se retourne
                    flip[j] = True
                vu[j] = True; comp[j] = nc; pile.append(j)
        nc += 1
    G2 = np.where(flip[:, None], G[:, ::-1], G)
    Pw = np.zeros((nv, 3)); Pw[W] = P
    c0 = Pw.mean(0) if nv else np.zeros(3)
    Q = Pw - c0
    vol = np.einsum('ij,ij->i', Q[G2[:, 0]], np.cross(Q[G2[:, 1]], Q[G2[:, 2]])) / 6
    for c in range(nc):
        if vol[comp == c].sum() < 0:
            flip[comp == c] ^= True
    F[flip] = F[flip][:, ::-1]
    return F, int(flip.sum())


def extruder_axe(poly, axe, a0, a1, lisse=25.0):
    """Prisme droit fermé (extruder) le long de l'axe (0 = x, 1 = y, 2 = z) de a0 à a1, sur un polygone dans le plan de percer_forme.
    Rend (P, N, F), étanche, normales vers l'extérieur."""
    P, N, F = extruder(poly, a0, a1, lisse)
    inv = np.argsort(_PERM[axe])
    return P[:, inv], N[:, inv], F


def garder(P, N, F, cote):
    """Faces d'un maillage dont cote(centre du triangle) est vrai, et leurs seuls sommets, renumérotés. Rend (P, N, F)."""
    F = np.asarray(F, np.int64).reshape(-1, 3)
    F = F[cote(np.asarray(P, float)[F].mean(1))]
    u, inv = np.unique(F.ravel(), return_inverse=True)
    return np.asarray(P)[u], np.asarray(N)[u], inv.reshape(-1, 3)


def _recoudre(xy, T, tol=1e-6):
    """Earcut écarte les sommets alignés d'un contour : sur une arête du couvercle, le sommet du contour que la triangulation n'a pas repris laisse une jonction en T
    (deux arêtes libres de la peau, une de trop sur le couvercle). Chaque sommet inutilisé qui tombe sur une arête d'un triangle (à tol près) la coupe en deux ; un sommet
    confondu avec un sommet repris est laissé (même point). xy : points du plan (n, 2), T : triangles (m, 3). Rend T complété."""
    T = [tuple(t) for t in np.asarray(T, np.int64)]
    utilises = {int(v) for t in T for v in t}
    for k in range(len(xy)):
        if k in utilises:
            continue
        p = xy[k]
        for i, (a, b, c) in enumerate(T):
            fait = False
            for (e0, e1, o) in ((a, b, c), (b, c, a), (c, a, b)):
                d = xy[e1] - xy[e0]
                L2 = float(d @ d)
                if L2 < 1e-18:
                    continue
                t = float((p - xy[e0]) @ d) / L2
                if 1e-9 < t < 1 - 1e-9 and np.linalg.norm(xy[e0] + t * d - p) < tol:
                    T[i] = (e0, k, o); T.append((k, e1, o)); utilises.add(k); fait = True
                    break
            if fait:
                break
    return np.asarray(T, np.int64).reshape(-1, 3)


def fermer(P, N, F, axe, valeur, sens):
    """Ferme par un plan le bord d'un maillage ouvert que couper a laissé sur le plan axe = valeur : les arêtes libres qui y sont posées
    forment des contours, comblés par un couvercle (earcut) dont la normale regarde le sens (+1 ou −1) de l'axe. Les contours peuvent être
    emboîtés (un trou dans la section) ou disjoints (plusieurs îles : le pied d'un connecteur et ceux de ses raccords) : chacun est triangulé
    selon son emboîtement. Le maillage rendu est étanche si ce bord était le seul. Rend (P, N, F)."""
    import mapbox_earcut as earcut
    P = np.asarray(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    W = souder(P)
    G = W[F]
    E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2)
    cle = np.minimum(E[:, 0], E[:, 1]) * (int(W.max()) + 1) + np.maximum(E[:, 0], E[:, 1])
    _, inv, cnt = np.unique(cle, return_inverse=True, return_counts=True)
    libres = E[cnt[inv.ravel()] == 1]
    Pw = np.zeros((int(W.max()) + 1, 3)); Pw[W] = P
    libres = libres[(np.abs(Pw[libres[:, 0], axe] - valeur) < 1e-3) & (np.abs(Pw[libres[:, 1], axe] - valeur) < 1e-3)]
    if not len(libres):
        return P, N, F
    suite = {int(a): int(b) for a, b in libres}                   # a → b : arête orientée comme dans sa face
    anneaux, vus = [], set()
    for d in suite:
        if d in vus:
            continue
        r, v = [], d
        while v not in vus:
            vus.add(v); r.append(v); v = suite[v]
        anneaux.append(r)
    anneaux = [r for r in anneaux if len(r) >= 3]                 # deux sommets qui se renvoient l'un à l'autre : pas de contour
    u, w = [(1, 2), (2, 0), (0, 1)][axe]                           # plan d'affichage, orientation circulaire : u × w regarde +axe
    from shapely.geometry import Polygon
    plans = [Pw[r][:, [u, w]] for r in anneaux]
    polys = [Polygon(q).buffer(0) for q in plans]
    pts_in = [q.representative_point() for q in polys]
    # emboîtement des contours : de profondeur paire, un contour est un bord extérieur (une île de la section, un pied) ; de profondeur impaire, un trou
    dans = [[j for j in range(len(polys)) if j != i and polys[j].area > polys[i].area and polys[j].contains(pts_in[i])] for i in range(len(polys))]
    prof = [len(d) for d in dans]
    pts, tri = [], []
    for i in range(len(polys)):
        if prof[i] % 2:
            continue
        trous = [j for j in range(len(polys)) if prof[j] == prof[i] + 1 and i in dans[j]]
        xy = np.concatenate([plans[i]] + [plans[j] for j in trous])
        ends = np.cumsum([len(plans[i])] + [len(plans[j]) for j in trous]).astype(np.uint32)
        T = np.asarray(earcut.triangulate_float64(xy, ends), np.int64).reshape(-1, 3)
        cr = np.cross(np.c_[xy[T[:, 1]] - xy[T[:, 0]], np.zeros(len(T))], np.c_[xy[T[:, 2]] - xy[T[:, 0]], np.zeros(len(T))])[:, 2]
        T[(cr < 0) == (sens > 0)] = T[(cr < 0) == (sens > 0)][:, ::-1]      # anti-horaires dans (u, w) = normale vers +axe
        T = _recoudre(xy, T)
        tri.append(T + sum(len(q) for q in pts)); pts.append(xy)
    pts, T = np.concatenate(pts), np.concatenate(tri)
    X = np.zeros((len(pts), 3)); X[:, u] = pts[:, 0]; X[:, w] = pts[:, 1]; X[:, axe] = valeur
    nn = np.zeros((len(pts), 3)); nn[:, axe] = sens
    return np.r_[P, X], np.r_[N, nn], np.r_[F, T + len(P)]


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

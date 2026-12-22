"""Visserie des carters : repère les lamages d'un maillage CAO et y noie des têtes de vis à six pans creux (ISO 4762).

Les modèles FANUC ont leurs logements de vis, mais vides. Un lamage est un fond plan rond (disque ou couronne autour du
trou de passage) dont le bord extérieur remonte : on le cherche dans la géométrie au lieu de placer les vis à la main.
La tête reste SOUS la surface du carter : aucun encombrement ne change. Numpy seul.
"""
import numpy as np


def _souder(P):
    """Indice du point géométrique de chaque sommet (les arêtes vives d'une CAO dédoublent les sommets)."""
    _, inv = np.unique(np.round(P, 2), axis=0, return_inverse=True)
    return inv.ravel()


def _faces_planes(P, F):
    """Faces planes d'un maillage : (points soudés, G, normales, aires, [(triangles, bord, normale)]).
    bord : [(arête en points soudés, triangle voisin hors de la face ou None)]."""
    F = np.asarray(F, np.int64).reshape(-1, 3)
    if not len(F):
        return None, None, None, None, []
    W = _souder(P)
    G = W[F]                                                     # triangles en points soudés
    pos = np.zeros((W.max() + 1, 3)); pos[W] = P
    fn = np.cross(pos[G[:, 1]] - pos[G[:, 0]], pos[G[:, 2]] - pos[G[:, 0]])
    aire = np.linalg.norm(fn, axis=1) / 2
    fn = fn / (2 * aire[:, None] + 1e-30)
    # arêtes partagées
    E = np.sort(np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1), axis=2).reshape(-1, 2)
    _, ie = np.unique(E[:, 0] * len(pos) + E[:, 1], return_inverse=True); ie = ie.ravel()
    ordre = np.argsort(ie, kind='stable'); tri = ordre // 3
    meme = ie[ordre][1:] == ie[ordre][:-1]
    a, b = tri[:-1][meme], tri[1:][meme]
    # plaques planes : union-find sur les voisins de même normale
    plat = np.einsum('ij,ij->i', fn[a], fn[b]) > 0.9995
    parent = np.arange(len(F))

    def racine(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]; i = parent[i]
        return i

    for i, j in zip(a[plat], b[plat]):
        ri, rj = racine(i), racine(j)
        if ri != rj:
            parent[ri] = rj
    plaque = np.array([racine(i) for i in range(len(F))])
    aretes = {}                                                  # arête → triangles qui la portent
    for k, e in enumerate(ie):
        aretes.setdefault(e, []).append(k // 3)
    membres = {}
    for t, r in enumerate(plaque):
        membres.setdefault(r, []).append(t)

    faces = []
    for r, tris in membres.items():
        if len(tris) > 400:
            continue
        bord = []                                                # (arête, triangle voisin)
        for t in tris:
            for k in range(3):
                autres = [u for u in aretes[ie[3 * t + k]] if plaque[u] != r]
                if autres or len(aretes[ie[3 * t + k]]) == 1:
                    bord.append((E[3 * t + k], autres[0] if autres else None))
        n = (fn[tris] * aire[tris, None]).sum(0); n /= np.linalg.norm(n) + 1e-30
        faces.append((tris, bord, n))
    return pos, G, fn, aire, faces


def lamages(P, F, rmin=2.0, rmax=8.0, prof_min=1.0, prof_max=14.0, _fp=None):
    """Rend [{'centre', 'normale', 'rayon', 'profondeur'}] pour chaque fond de lamage du maillage (mm)."""
    pos, G, _, aire, faces = _fp if _fp is not None else _faces_planes(P, F)
    out = []
    for tris, bord, n in faces:
        if len(tris) < 6 or len(bord) < 8:
            continue
        pts = np.unique(np.concatenate([e for e, _ in bord]))
        q = pos[pts]
        c = (q.min(0) + q.max(0)) / 2                            # centre de la boîte : exact pour un contour régulier
        d = np.linalg.norm(q - c, axis=1)
        R = d.max()
        if not rmin <= R <= rmax:
            continue
        dehors = d > 0.94 * R
        if dehors.sum() < 8:
            continue
        ri = d[~dehors]
        if len(ri) and (ri.max() - ri.min() > 0.12 * R or ri.max() > 0.85 * R):     # un seul trou central, rond
            continue
        attendu = np.pi * (R * R - (ri.mean() ** 2 if len(ri) else 0))
        if not 0.85 * attendu <= aire[tris].sum() <= 1.05 * attendu:
            continue
        bouts = set(pts[dehors])
        hauts = []
        n_bord = 0
        for e, u in bord:
            if e[0] in bouts and e[1] in bouts:
                n_bord += 1
                if u is not None:
                    h = (pos[G[u]] - c) @ n
                    if h.max() > 0.05 and h.min() > -0.05:
                        hauts.append(h.max())
        if n_bord < 8 or len(hauts) < 0.8 * n_bord:              # la paroi doit remonter tout autour
            continue
        prof = float(np.median(hauts))
        if not prof_min <= prof <= prof_max:
            continue
        out.append({'centre': c, 'normale': n, 'rayon': float(R), 'profondeur': prof})
    return out


def encoches(P, F, axe=1, aire_min=48.0, aire_max=80.0, rmax=6.8, paroi=0.7, _fp=None):
    """Fonds des encoches des capots du LR Mate : petite face plane en D, perpendiculaire à l'axe `axe`, bordée par une
    paroi (souvent un congé) qui remonte sur la part `paroi` de ses arêtes. Rend la même structure que lamages() ; la tête tient dans la partie plate."""
    pos, G, _, aire, faces = _fp if _fp is not None else _faces_planes(P, F)
    out = []
    for tris, bord, n in faces:
        S = aire[tris].sum() if tris else 0
        if abs(n[axe]) < 0.999 or not aire_min <= S <= aire_max or not bord:
            continue
        pts = np.unique(np.concatenate([e for e, _ in bord]))
        q = pos[pts]
        milieu = (q.min(0) + q.max(0)) / 2
        if np.linalg.norm(q - milieu, axis=1).max() > rmax:
            continue
        hauts = [(pos[G[u]] - milieu) @ n for _, u in bord if u is not None]
        if not hauts or np.mean([h.max() > 0.02 and h.min() > -0.05 for h in hauts]) < paroi:
            continue
        g = G[tris]
        c = (pos[g].mean(1) * aire[tris, None]).sum(0) / S          # barycentre de la face
        d = min(_distance_segment(c, pos[e[0]], pos[e[1]]) for e, _ in bord)
        if d < 2.0:                                                 # trop étroite (ou annulaire) pour une tête
            continue
        r = min(0.8 * d, 3.6)
        out.append({'centre': c, 'normale': n, 'rayon': float(r / 0.78), 'profondeur': float(0.8 * r / 0.85)})   # tête basse : reste sous le bord
    return out


def _distance_segment(p, a, b):
    u = b - a
    t = np.clip((p - a) @ u / (u @ u + 1e-30), 0, 1)
    return float(np.linalg.norm(p - a - t * u))


def tete_chc(centre, normale, r, h, n=18):
    """Tête de vis CHC : fût de rayon r et de hauteur h posé en centre le long de normale, chanfrein, six pans creux.
    Rend (positions, normales, indices) ; arêtes vives par sommets dédoublés."""
    z = np.asarray(normale, float); z = z / np.linalg.norm(z)
    a = np.array([1.0, 0, 0]) if abs(z[0]) < 0.9 else np.array([0, 1.0, 0])
    x = np.cross(a, z); x /= np.linalg.norm(x)
    y = np.cross(z, x)
    P, N, I = [], [], []

    def quads(A, B, na, nb):
        """Bande entre deux contours fermés (A → B), normales données par sommet."""
        o, m = len(P), len(A)
        P.extend(A); P.extend(B); N.extend(na); N.extend(nb)
        for i in range(m):
            j = (i + 1) % m
            for t in ([o + i, o + j, o + m + j], [o + i, o + m + j, o + m + i]):
                p0, p1, p2 = (np.asarray(P[k]) for k in t)
                f = np.cross(p1 - p0, p2 - p0)
                s = sum(np.asarray(N[k]) for k in t)
                I.extend(t if f @ s >= 0 else t[::-1])

    ang = np.arange(n) * 2 * np.pi / n
    dirs = [np.cos(t) * x + np.sin(t) * y for t in ang]
    ch = 0.12 * r
    cer = lambda rr, zz: [rr * d + zz * z for d in dirs]
    quads(cer(r, 0), cer(r, h - ch), dirs, dirs)
    nc = [(d + z) / np.sqrt(2) for d in dirs]
    quads(cer(r, h - ch), cer(r - ch, h), nc, nc)
    # empreinte : hexagone de rayon 0,55 r ; le contour du dessus est rééchantillonné sur les mêmes n points (n multiple de 6)
    rh = 0.55 * r
    hexa = [rh * np.cos(np.pi / 6) / np.cos((t % (np.pi / 3)) - np.pi / 6) for t in ang]
    bouche = [k * d + h * z for k, d in zip(hexa, dirs)]
    quads(cer(r - ch, h), bouche, [z] * n, [z] * n)
    prof = 0.5 * h
    m = n // 6
    for s in range(6):                                           # six pans, une normale par pan
        idx = [(s * m + k) % n for k in range(m + 1)]
        milieu = (s + 0.5) * np.pi / 3
        nf = -(np.cos(milieu) * x + np.sin(milieu) * y)
        haut = [bouche[i] for i in idx]
        bas = [bouche[i] - prof * z for i in idx]
        o = len(P); P.extend(haut); P.extend(bas); N.extend([nf] * (2 * (m + 1)))
        for k in range(m):
            for t in ([o + k, o + k + 1, o + m + 2 + k], [o + k, o + m + 2 + k, o + m + 1 + k]):
                p0, p1, p2 = (P[v] for v in t)
                I.extend(t if np.cross(p1 - p0, p2 - p0) @ nf >= 0 else t[::-1])
    fond = [b - prof * z for b in bouche]
    quads(fond, [(h - prof) * z] * n, [z] * n, [z] * n)
    return np.asarray(P) + np.asarray(centre, float), np.asarray(N, float), np.asarray(I, np.int64)


def tete_hex(centre, plats, h, n=12):
    """Tête hexagonale d'axe z posée en centre : plats (cote sur plats), hauteur h, chanfrein conique à 30° (ISO 4017) qui dessine un arc en haut de chaque pan ; n pas par pan,
    une pointe vers +y. Sans dessous. Rend (positions, normales, indices)."""
    a, b = plats / 2.0, 0.475 * plats                              # apothème, rayon du dessus plat
    P, N, I = [], [], []
    for s in range(6):
        t = np.radians(np.linspace(60.0 * s, 60.0 * s + 60.0, n + 1)); m = np.radians(60.0 * s + 30.0)
        d = np.c_[np.sin(t), np.cos(t)]; r = a / np.cos(t - m); zc = h - (r - b) * np.tan(np.radians(30.0))
        o = len(P); plat = [[np.sin(m), np.cos(m), 0.0]] * (n + 1); cone = np.c_[0.5 * d, np.full(n + 1, np.sqrt(0.75))]
        for A, z, nor in ((d * r[:, None], np.zeros(n + 1), plat), (d * r[:, None], zc, plat), (d * r[:, None], zc, cone), (d * b, np.full(n + 1, h), cone), (d * b, np.full(n + 1, h), [[0, 0, 1.0]] * (n + 1))):
            P += np.c_[A, z].tolist(); N += np.asarray(nor).tolist()
        P.append([0.0, 0.0, h]); N.append([0, 0, 1.0]); c = len(P) - 1
        for k in range(n):
            for u in (0, 2):
                i, j = o + u * (n + 1) + k, o + (u + 1) * (n + 1) + k
                I += [i, j, j + 1, i, j + 1, i + 1]
            I += [o + 4 * (n + 1) + k, c, o + 4 * (n + 1) + k + 1]
    return np.asarray(P) + np.asarray(centre, float), np.asarray(N, float), np.asarray(I, np.int64)


def poser_vis(groupes, peinture, axe_encoches=None, encoche=None, **kw):
    """Ajoute à chaque groupe une primitive « vis_acier » : une tête dans chacun de ses lamages, et dans chacune de ses
    encoches perpendiculaires à l'axe axe_encoches s'il est donné (encoche : réglages passés à encoches()). Rend le nombre de vis."""
    total = 0
    for seg, prims in groupes.items():
        pp = [p for p in prims if p[3].get('name') in peinture]
        if not pp:
            continue
        P = np.concatenate([p[0] for p in pp])
        F, o = [], 0
        for p in pp:
            F.append(np.asarray(p[2]).reshape(-1, 3) + o); o += len(p[0])
        vP, vN, vI, o = [], [], [], 0
        F = np.concatenate(F)
        fp = _faces_planes(P, F)
        logements = lamages(P, F, _fp=fp, **kw)
        if axe_encoches is not None:
            for E in encoches(P, F, axe_encoches, _fp=fp, **(encoche or {})):
                if all(np.linalg.norm(E['centre'] - L['centre']) > E['rayon'] + L['rayon'] for L in logements):
                    logements.append(E)
        for L in logements:
            r = 0.78 * L['rayon']
            h = min(0.85 * L['profondeur'], 1.2 * r)
            p, n, i = tete_chc(L['centre'] + 0.02 * L['normale'], L['normale'], r, h)
            vP.append(p); vN.append(n); vI.append(i + o); o += len(p)
            total += 1
        if vP:
            mat = {'name': 'vis_acier', 'pbrMetallicRoughness': {'baseColorFactor': [0.09, 0.09, 0.1, 1],
                   'metallicFactor': 0.85, 'roughnessFactor': 0.38}}
            prims.append((np.concatenate(vP), np.concatenate(vN), np.concatenate(vI), mat))
    return total

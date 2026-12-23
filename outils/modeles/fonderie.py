"""Pièces coulées : la peau d'un carter de la CAO refaite comme une pièce de fonderie (arêtes arrondies, congés, lamages francs).

La CAO publique du LR Mate a des arêtes coupées au rasoir, des arcs en polygones et des surfaces mal cousues. `couler` la remplace par la
surface d'un champ de distance (fonderie_blender.py, OpenVDB) : congé de 1 mm sur les arêtes saillantes, de 1,5 mm dans les angles rentrants. Le
volume reçu doit être plein et fermé (les coques creuses se font après, carters.py) : une peau trouée laisse fuir le signe du champ et la
pièce se vide. C'est contrôlé avant et après (arêtes libres, volume, encombrement), et le refus est une erreur franche (Refus).

Les joints entre pièces vissées se font après la coulée, au trait : un champ de distance au pas de 0,35 mm ne sait pas dessiner une fente
de 0,6 mm. `rainure` fend la peau de part et d'autre d'un plan de joint (parois et fond compris), `rainure_plane` suit un contour dans une
face plane, `trou` perce un trou borgne ; la peau reste fermée.

Congés de 1,0 et 1,5 mm : DÉDUITS (un guide de fonderie sous pression du zinc donne 0,4 mm au moins à la place d'une arête
vive et 1,6 mm courant dans un angle rentrant, https://diecasting-es.zinc.org/?p=263 ; FANUC ne publie pas les siens).

Le résultat est gardé dans glb_realiste/_fonderie/<pièce>_<empreinte>.npz : on ne recoule que si la peau ou les réglages changent.
"""
import hashlib
import json
import os
import subprocess
import tempfile

import numpy as np

from carters import _PERM, _aretes_libres, _boucles, couper, fermer, garder, reparer_trous, souder
from cuisson import ICI, blender

CACHE = os.path.join(ICI, 'glb_realiste', '_fonderie')
SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonderie_blender.py')
# r_vif et r_creux sont les rayons des deux opérations du champ. Le champ lui-même arrondit (pas de 0,35 mm, lissage, passages par un maillage) : mesurés sur une
# équerre (test_fonderie.py), les congés obtenus font 1,0 mm (arête vive) et 1,5 mm (angle rentrant).
REGLAGES = dict(voxel=0.35, r_vif=0.35, r_creux=0.6, sigma=0.3, retrait=0.42, apport=0.75, normales_angle=(12.0, 28.0))          # mm, degrés
ENCOMBREMENT = 0.3          # mm : plus grand déplacement permis d'une face de la boîte
VOLUME = 0.015              # part du volume que la coulée peut ajouter ou retirer


class Refus(RuntimeError):
    """La pièce coulée ne passe pas les contrôles : l'ancienne peau doit rester."""


def volume(P, F):
    """Volume signé d'une peau fermée."""
    P = np.asarray(P, float) - np.asarray(P, float).mean(0); F = np.asarray(F, np.int64).reshape(-1, 3)
    return float(np.einsum('ij,ij->i', P[F[:, 0]], np.cross(P[F[:, 1]], P[F[:, 2]])).sum() / 6)


def etanche(P, F, tol=1e-3):
    """Nombre d'arêtes libres (0 : peau fermée)."""
    return len(_aretes_libres(P, F, tol)[1])


def arrondir_facettes(P, N, F, pas=2.5):
    """Coupe les arêtes de plus de pas mm en posant leurs milieux sur la surface courbe que les facettes remplacent (faire_atelier_glb.raffiner).
    Rend la peau d'origine aux normales lissées, et la peau raffinée."""
    from carters import effacer_marches, normales_ponderees
    from faire_atelier_glb import raffiner
    P, N, F, _ = effacer_marches(*normales_ponderees(P, N, F))
    Q, M, G, _ = raffiner(P, N, F.ravel(), np.zeros(len(P)), lambda X, n: np.zeros(len(X)), pas, -1, courbe=True)
    return (P, N, F), (Q, M, G.reshape(-1, 3))


def controler(nom, P, F, avant, apres, boite=ENCOMBREMENT, part=VOLUME):
    """Refuse (Refus) une pièce coulée qui fuit, se vide ou change d'encombrement. avant, apres : [volume, boîte] (fonderie_blender.mesures)."""
    if avant[0] <= 0 or abs(apres[0] - avant[0]) > part * avant[0]:
        raise Refus(f'{nom} : volume {avant[0] / 1000:.1f} -> {apres[0] / 1000:.1f} cm3')
    P = np.asarray(P, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    n = etanche(P, F, 1e-6)
    if n:
        raise Refus(f'{nom} : {n} arêtes libres après la coulée')
    v = volume(P, F)
    if abs(v - avant[0]) > (part + 0.005) * avant[0]:
        raise Refus(f'{nom} : volume du maillage {v / 1000:.1f} cm3 au lieu de {avant[0] / 1000:.1f}')
    d = np.abs(np.r_[P.min(0), P.max(0)] - np.asarray(avant[1:])).max()
    if d > boite:
        raise Refus(f'{nom} : encombrement changé de {d:.2f} mm (au plus {boite})')


def couler(nom, P, N, F, triangles, plus=(), moins=(), bouchages=(), lissages=(), facettes=2.5, **reglages):
    """Peau fermée (P, N, F) → pièce coulée d'environ `triangles` triangles, fermée elle aussi, normales de la surface.
    plus, moins : solides fermés (P, F) ajoutés et retirés avant les congés ; bouchages [(x, y, z, rayon)] et lissages [(x, y, z, rayon, sigma)] :
    réparations locales, entre les deux (fonderie_blender.py) ;
    facettes : pas du rattrapage des facettes avant la coulée (0 : aucun) ; reglages : à la place de REGLAGES. Rend (P, N, F, résumé)."""
    R = dict(REGLAGES, **reglages, triangles=int(triangles), r_bouchage=25.0, bouchages=[list(map(float, b)) for b in bouchages], lissages=[list(map(float, l)) for l in lissages])
    P = np.asarray(P, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    n = etanche(P, F)
    if n:
        raise Refus(f'{nom} : la peau reçue a {n} arêtes libres, la réparer avant (carters.reparer_trous, carters.fermer)')
    v0 = volume(P, F)
    T = {}
    if facettes:
        (PC, NC, FC), (P, N, F) = arrondir_facettes(P, N, F, facettes)
        W = souder(P); X = np.zeros((W.max() + 1, 3)); X[W] = P; P, F = X, W[F]
        T.update(PC=PC.astype(np.float32), NC=NC.astype(np.float32), FC=np.asarray(FC, np.int32))
    T.update(P=P.astype(np.float32), F=F.astype(np.int32))
    for cle, S in (('plus', plus), ('moins', moins)):
        for i, (p, f) in enumerate(S):
            if etanche(p, f):
                raise Refus(f'{nom} : solide « {cle} » {i} non fermé')
            T[f'P_{cle}{i:02d}'], T[f'F_{cle}{i:02d}'] = np.asarray(p, np.float32), np.asarray(f, np.int32).reshape(-1, 3)
    h = hashlib.sha1()
    for k in sorted(T):
        h.update(k.encode()); h.update(np.ascontiguousarray(T[k]).tobytes())
    with open(SCRIPT, 'rb') as fh:
        h.update(json.dumps(R, sort_keys=True).encode()); h.update(fh.read().replace(b'\r\n', b'\n'))
    garde = os.path.join(CACHE, f'{nom}_{h.hexdigest()[:12]}.npz')
    if not os.path.exists(garde):
        exe = blender()
        if not exe:
            raise Refus(f'{nom} : Blender introuvable')
        os.makedirs(CACHE, exist_ok=True)
        with tempfile.TemporaryDirectory() as d:
            e, s, r = (os.path.join(d, x) for x in ('entree.npz', 'sortie.npz', 'reglages.json'))
            np.savez(e, **T)
            with open(r, 'w', encoding='utf-8') as fh:
                json.dump(R, fh)
            q = subprocess.run([exe, '-b', '--factory-startup', '-P', SCRIPT, '--', e, s, r], capture_output=True, text=True, encoding='utf-8', errors='replace')
            if q.returncode or not os.path.exists(s):
                raise Refus(f'{nom} : Blender a échoué\n{q.stdout[-2000:]}{q.stderr[-2000:]}')
            os.replace(s, garde) if os.path.splitdrive(s)[0] == os.path.splitdrive(garde)[0] else _copier(s, garde)
    with np.load(garde) as Z:
        Q, M, G, ecart, (seule, avant, apres) = Z['P'], Z['N'], Z['F'].astype(np.int64), Z['ecart'], Z['mesures']
    if abs(seule[0] - v0) > 0.01 * abs(v0):
        raise Refus(f'{nom} : le champ de distance fuit ({seule[0] / 1000:.1f} cm3 au lieu de {v0 / 1000:.1f})')
    controler(nom, Q, G, avant, apres)
    a = np.abs(ecart)
    return Q, M, G, f'{nom} coulé : {len(G)} triangles, écart à la CAO {np.median(a):.3f} mm (médiane), {np.percentile(a, 95):.2f} (95 %), {a.max():.2f} (max), volume {100 * (apres[0] / avant[0] - 1):+.2f} %'


def _copier(a, b):
    import shutil
    shutil.copyfile(a, b + '.tmp'); os.replace(b + '.tmp', b)


# ----- joints et trous, au trait (la peau reste fermée)
def _boucles_plan(P, F, axe, valeur):
    """Contours fermés que les arêtes libres dessinent dans le plan axe = valeur : listes de numéros de sommets soudés (sens des faces), et leurs places."""
    W, L = _aretes_libres(P, F, 1e-6)                             # un maillage coulé a des arêtes de quelques microns : les souder au micron ouvrirait le contour
    X = np.zeros((W.max() + 1, 3)); X[W] = P
    L = L[(np.abs(X[L[:, 0], axe] - valeur) < 1e-3) & (np.abs(X[L[:, 1], axe] - valeur) < 1e-3)]
    suite, out = {int(a): int(b) for a, b in L}, []
    if len(suite) != len(L):
        raise Refus(f'joint {axe}={valeur} : contour pincé')
    while suite:
        a, b = next(iter(suite.items())); r = [a]; del suite[a]
        while b != a:
            r.append(b); b = suite.pop(b)
        if len(r) > 2:
            out.append(r)
    return out, X


def ecarter(P, axe, valeur, d=0.02):
    """Éloigne d'un plan de coupe les sommets qui le frôlent (d mm au plus) : la coupe ne fait ni éclat ni arête de quelques microns."""
    P = np.array(P, float); e = P[:, axe] - valeur; k = np.abs(e) < d
    P[k, axe] = valeur + np.where(e[k] >= 0, d, -d)
    return P


def couper_net(P, N, F, axe, valeur, sens):
    """Garde le côté `sens` du plan et ferme la coupe par une face plane. Rend (P, N, F)."""
    P, N, F = garder(*couper(ecarter(P, axe, valeur), N, F, valeur, axe), lambda c: sens * (c[:, axe] - valeur) > 0)
    return fermer(P, N, F, axe, valeur, -sens)


def _sans_jonction(xy, T, bouts, tol=1e-6):
    """earcut saute parfois un point aligné du contour : l'arête qui passe par-dessus n'a pas de jumelle et la peau s'ouvre. Le triangle de cette arête est coupé en éventail à ces points."""
    T = [tuple(int(i) for i in t) for t in T]
    debuts = np.r_[0, bouts[:-1]]
    contour = {(i, i + 1 if i + 1 < b else a) for a, b in zip(debuts, bouts) for i in range(a, b)}
    contour |= {(j, i) for i, j in contour}
    for _ in range(3):
        arcs = {}
        for t in T:
            for k in range(3):
                arcs[(t[k], t[(k + 1) % 3])] = arcs.get((t[k], t[(k + 1) % 3]), 0) + 1
        fait, out = 0, []
        for t in T:
            for k in range(3):
                p, q, r = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
                if (p, q) in contour or arcs.get((q, p)):
                    continue
                d = xy[q] - xy[p]; L2 = d @ d + 1e-30; u = xy - xy[p]; s = (u @ d) / L2
                m = np.flatnonzero((s > 0) & (s < 1) & (np.abs(u[:, 0] * d[1] - u[:, 1] * d[0]) < tol * np.sqrt(L2)))
                m = [int(i) for i in m[np.argsort(s[m])] if i not in (p, q, r)]
                if m:
                    c = [p, *m, q]; out += [(c[i], c[i + 1], r) for i in range(len(c) - 1)]; fait += 1
                    break
            else:
                out.append(t)
        T = out
        if not fait:
            break
    return np.asarray(T, np.int64).reshape(-1, 3)


def _trianguler(xy, bouts):
    """earcut d'un polygone à trous (bouts : fins des contours). earcut rate parfois un contour aux points alignés (des trous de même abscisse) : l'aire est contrôlée, et le polygone tourné jusqu'à ce qu'elle soit juste."""
    import mapbox_earcut as earcut
    aire = lambda q: abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])) / 2
    C = [aire(xy[i:j]) for i, j in zip(np.r_[0, bouts[:-1]], bouts)]; vise = C[0] - sum(C[1:])
    for t in (0.0, 0.7, 1.9, 2.6, 0.31, 1.27):
        c, s = np.cos(t), np.sin(t)
        T = np.asarray(earcut.triangulate_float64(xy @ np.array([[c, s], [-s, c]]), np.asarray(bouts, np.uint32)), np.int64).reshape(-1, 3)
        u, v = xy[T[:, 1]] - xy[T[:, 0]], xy[T[:, 2]] - xy[T[:, 0]]
        if abs(np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]).sum() / 2 - vise) < 1e-4 * max(vise, 1.0):
            return _sans_jonction(xy, T, np.asarray(bouts))
    raise Refus('face plane : triangulation fausse')


def _couronne(ext, trou, axe, valeur, sens):
    """Couronne plane entre le contour ext (n, 2), gardé point par point, et le contour trou (m, 2) qu'il entoure ; normale : sens de l'axe. Rend (P, N, F)."""
    xy = np.concatenate([ext, trou])
    T = _trianguler(xy, [len(ext), len(xy)])
    u, v = xy[T[:, 1]] - xy[T[:, 0]], xy[T[:, 2]] - xy[T[:, 0]]
    k = (u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0] < 0) == (sens > 0)
    T[k] = T[k][:, ::-1]
    a, b = _PERM[axe][:2]
    P = np.zeros((len(xy), 3)); P[:, a], P[:, b], P[:, axe] = xy[:, 0], xy[:, 1], valeur
    N = np.zeros_like(P); N[:, axe] = sens
    return P, N, T


def _bande(trou, axe, v0, v1, dehors):
    """Paroi droite d'un contour fermé (m, 2) de v0 à v1 le long de l'axe ; dehors : +1, la normale s'éloigne de l'intérieur du contour, −1 : elle y rentre."""
    q = np.asarray(trou, float); m = len(q)
    aire = np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])
    t = np.roll(q, -1, 0) - q; t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12
    n = np.c_[t[:, 1], -t[:, 0]] * np.sign(aire) * dehors
    ns = n + np.roll(n, 1, 0); ns /= np.linalg.norm(ns, axis=1)[:, None] + 1e-12          # contour lisse : une normale par sommet
    a, b = _PERM[axe][:2]
    P = np.zeros((2 * m, 3)); N = np.zeros((2 * m, 3))
    for k, v in enumerate((v0, v1)):
        s = slice(k * m, (k + 1) * m); P[s, a], P[s, b], P[s, axe] = q[:, 0], q[:, 1], v; N[s, a], N[s, b] = ns[:, 0], ns[:, 1]
    i = np.arange(m); j = (i + 1) % m
    F = np.r_[np.c_[i, j, j + m], np.c_[i, j + m, i + m]]
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (fn * N[F].sum(1)).sum() < 0:
        F = F[:, ::-1]
    return P, N, F


def _reunir(M):
    P, N, F, o = [], [], [], 0
    for p, n, f in M:
        P.append(p); N.append(n); F.append(np.asarray(f, np.int64).reshape(-1, 3) + o); o += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


def recoudre(P, N, F):
    """Ferme les restes de quelques microns qu'une coupe ou un creux peut laisser (arêtes confondues au millième par fermer). Rend (P, N, F), fermée, ou refuse."""
    P, N, F = reparer_trous(P, N, F, tol=1e-5)
    n = min(etanche(P, F, 1e-5), etanche(P, F, 1e-3))                       # au micron près, ou au millième : fermer soude au millième
    if n:
        raise Refus(f'{n} arêtes libres après les joints')
    return P, N, F


def rainure(P, N, F, axe, valeur, large=0.6, fond=1.2):
    """Joint entre deux pièces assemblées sur le plan axe = valeur : la peau fermée est fendue tout autour sur `large` mm, à `fond` mm de profondeur,
    parois et fond compris (lèvres nettes). Rend (P, N, F), fermée."""
    from shapely.geometry import Polygon
    a, b = _PERM[axe][:2]
    v0, v1 = valeur - large / 2 + 1.3e-5, valeur + large / 2 + 1.7e-5          # aucun sommet exactement sur un plan de coupe
    P = ecarter(ecarter(P, axe, v0), axe, v1)
    P, N, F = couper(*couper(P, N, F, v0, axe), v1, axe)
    c = P[F].mean(1)[:, axe]
    F = np.asarray(F)[(c < v0) | (c > v1)]
    M = [(P, N, F)]
    bords = []
    for v, sens in ((v0, +1), (v1, -1)):
        B, X = _boucles_plan(P, F, axe, v)
        bords.append([X[r][:, [a, b]] for r in B])
    if len(bords[0]) != len(bords[1]) or not bords[0]:
        raise Refus(f'joint {axe}={valeur} : {len(bords[0])} et {len(bords[1])} contours')
    for q0 in bords[0]:
        p0 = Polygon(q0)
        q1 = min(bords[1], key=lambda q: Polygon(q).symmetric_difference(p0).area if Polygon(q).is_valid else 1e9)
        dedans = p0.buffer(0).intersection(Polygon(q1).buffer(0)).buffer(-fond, quad_segs=6).simplify(0.01)
        if dedans.geom_type != 'Polygon':
            raise Refus(f'joint {axe}={valeur} : fond en {len(dedans.geoms)} morceaux')
        t = np.asarray(dedans.exterior.coords)[:-1]
        M += [_couronne(q0, t, axe, v0, +1), _couronne(q1, t, axe, v1, -1), _bande(t, axe, v0, v1, +1)]
    return _reunir(M)


def rainure_plane(P, N, F, axe, sens, valeur, contour, large=0.5, fond=0.8):
    """Joint d'une plaque affleurante dans la face plane axe = valeur qui regarde `sens` : rainure de `large` mm à l'extérieur du contour (polygone shapely,
    plan de percer_forme), de `fond` mm de profondeur. Rend (P, N, F), fermée."""
    dehors = contour.buffer(large, quad_segs=8)
    return _creuser(P, N, F, axe, sens, valeur, dehors, contour, fond)


def trou(P, N, F, axe, sens, valeur, centre, r, prof, n=32):
    """Trou borgne rond (centre, rayon r, plan de percer_forme) dans la face plane axe = valeur. Rend (P, N, F), fermée."""
    from shapely.geometry import Point
    return _creuser(P, N, F, axe, sens, valeur, Point(*centre).buffer(r, quad_segs=n // 4), None, prof)


def _creuser(P, N, F, axe, sens, valeur, dehors, dedans, fond, ecart=0.08):
    """Retriangule la face plane qui porte le contour (elle est ramenée exactement dans son plan) en laissant le creux, puis pose ses parois et son fond."""
    from shapely.geometry import Polygon
    from carters import composantes, normales_faces
    a, b = _PERM[axe][:2]
    P = np.array(P, float); N = np.asarray(N, float); F = np.asarray(F, np.int64).reshape(-1, 3)
    fn, _ = normales_faces(P, F)
    k = np.flatnonzero((sens * fn[:, axe] > 0.995) & (np.abs(P[F][:, :, axe] - valeur) < ecart).all(1))
    c = np.asarray(dehors.representative_point().coords[0])

    def contient(f):
        """Le triangle f, projeté, recouvre-t-il le centre du creux ?"""
        q = P[f][:, [a, b]] - c
        d = [q[i][0] * q[(i + 1) % 3][1] - q[i][1] * q[(i + 1) % 3][0] for i in range(3)]
        return min(d) >= -1e-9 or max(d) <= 1e-9
    face = next((k[s] for s in composantes(P, F[k]) if any(contient(f) for f in F[k[s]])), None) if len(k) else None
    if face is None:
        raise Refus(f'creux {axe}={valeur} {np.round(c, 1)} : pas de face plane à cet endroit')
    W = souder(P, 1e-6); P[np.isin(W, W[np.unique(F[face])]), axe] = valeur                    # avec leurs copies : une paroi voisine garde le même bord
    Fk = F[face]; W, L = _aretes_libres(P, Fk, 1e-6)
    un = np.zeros(W.max() + 1, np.int64); un[W[Fk]] = Fk                                  # à chaque place, le sommet que porte cette face (celui d'une paroi voisine n'a pas la même normale)
    boucles = [un[r] for r in _boucles(L, P[un])]
    boucles.sort(key=lambda r: -Polygon(P[r][:, [a, b]]).area)
    manque = dehors.difference(Polygon(P[boucles[0]][:, [a, b]], [P[r][:, [a, b]] for r in boucles[1:]]).buffer(0))
    if manque.area > 1e-9:
        raise Refus(f'creux {axe}={valeur} : il déborde de la face plane ({manque.area:.2f} mm2 autour de {np.round(manque.bounds, 1)})')
    q0 = np.asarray(dehors.exterior.coords)[:-1]
    anneaux = [P[r][:, [a, b]] for r in boucles] + [q0]
    xy = np.concatenate(anneaux)

    def plan(xy, bouts, v):
        T = _trianguler(xy, np.cumsum(bouts))
        u, w = xy[T[:, 1]] - xy[T[:, 0]], xy[T[:, 2]] - xy[T[:, 0]]
        s = (u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0] < 0) == (sens > 0); T[s] = T[s][:, ::-1]
        X = np.zeros((len(xy), 3)); X[:, a], X[:, b], X[:, axe] = xy[:, 0], xy[:, 1], v
        Y = np.zeros_like(X); Y[:, axe] = sens
        return X, Y, T
    X, Y, T = plan(xy, [len(q) for q in anneaux], valeur)
    bord = np.isin(W, W[np.concatenate(boucles)]) & (sens * N[:, axe] > 0.98)              # le congé voisin part tangent au plat : même normale des deux côtés, sinon elle bave sur toute la face
    N = N.copy(); N[bord] = 0.0; N[bord, axe] = sens
    v1 = valeur - sens * fond
    M = [(P, N, np.delete(F, face, axis=0)), (X, Y, T), _bande(q0, axe, valeur, v1, -1)]
    if dedans is None:
        M.append(plan(q0, [len(q0)], v1))
    else:
        q1 = np.asarray(dedans.exterior.coords)[:-1]
        M += [plan(q1, [len(q1)], valeur), _bande(q1, axe, valeur, v1, +1), _couronne(q0, q1, axe, v1, sens)]
    return _reunir(M)

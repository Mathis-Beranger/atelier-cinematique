"""Carters : coque d'un capot plein, trou percé, bossage, nervure, allongement d'une tige (numpy, shapely, mapbox_earcut).

outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_carters.py
"""
import os, sys, unittest
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carters as C


def boite(lx, ly, lz, z0=0.0, n=4):
    """Pavé fermé, faces découpées en n × n carreaux, sommets dédoublés par face (comme une CAO), normales vers l'extérieur."""
    P, N, F = [], [], []
    for ax in range(3):
        for s in (-1, 1):
            u, v = [a for a in range(3) if a != ax]
            g = np.linspace(-0.5, 0.5, n + 1)
            U, V = np.meshgrid(g, g, indexing='ij')
            X = np.zeros((n + 1, n + 1, 3))
            X[..., ax] = s * 0.5; X[..., u] = U; X[..., v] = V
            X = X.reshape(-1, 3) * [lx, ly, lz] + [0, 0, lz / 2 + z0]
            o = sum(len(p) for p in P)
            i, j = np.meshgrid(np.arange(n), np.arange(n), indexing='ij')
            a = (i * (n + 1) + j).ravel()
            t = np.r_[np.c_[a, a + n + 1, a + n + 2], np.c_[a, a + n + 2, a + 1]] + o
            nf = np.zeros(3); nf[ax] = s
            q = X[t - o]
            sens = np.einsum('ij,j->i', np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), nf) < 0
            t[sens] = t[sens][:, ::-1]
            P.append(X); N.append(np.repeat([nf], len(X), 0)); F.append(t)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


def aretes_libres(P, F):
    W = C.souder(P)
    G = W[F]
    E = np.sort(np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2), axis=1)
    _, cnt = np.unique(E[:, 0] * (W.max() + 1) + E[:, 1], return_counts=True)
    return int((cnt == 1).sum())


def volume(P, F):
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    return float(np.einsum('ij,ij->i', a, np.cross(b, c)).sum() / 6)


class Coque(unittest.TestCase):
    def test_paroi_fermee_et_epaisseur(self):
        P, N, F = boite(100, 60, 40, z0=10)
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P, N, F, 3.0, 10.0)
        Pt = np.r_[Pe, Pi]; Ft = np.r_[Fe, Fi + len(Pe)]
        self.assertEqual(aretes_libres(Pt, Ft), 0)                    # extérieur + intérieur + chant : étanche
        v = 100 * 60 * 40 - 94 * 54 * 37                                # paroi de 3 mm, fond ouvert
        self.assertAlmostEqual(volume(Pt, Ft), v, delta=1.0)
        # peau intérieure du dessus à 3 mm sous le dessus
        haut = Pi[:len(Pi) - 0][np.abs(Pi[:, 2] - 47) < 0.01]
        self.assertGreater(len(haut), 0)

    def test_trou_perce(self):
        P, N, F = boite(100, 60, 40, z0=0)
        P2, N2, F2 = C.percer(P, N, F, (10, 5), 8)
        fn, aire = C.normales_faces(P2, F2)
        dessus = fn[:, 2] > 0.9
        self.assertAlmostEqual(aire[dessus].sum(), 6000 - np.pi * 64, delta=2.0)   # polygone à 64 côtés
        ct = P2[F2[dessus]].mean(1)
        self.assertTrue((np.hypot(ct[:, 0] - 10, ct[:, 1] - 5) > 7.9).all())
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P2, N2, F2, 2.5, 0.0, trous=[(10, 5)])
        self.assertEqual(aretes_libres(np.r_[Pe, Pi], np.r_[Fe, Fi + len(Pe)]), 0)
        # le chant du trou reste sur son cylindre
        bord = Pi[np.abs(np.hypot(Pi[:, 0] - 10, Pi[:, 1] - 5) - 8) < 1e-6]
        self.assertGreater(len(bord), 60)


    def test_triangle_plat_ignore(self):
        # un triangle dont deux sommets se soudent (reste d'une découpe) ne fait ni bord ni chant sans normale
        P, N, F = boite(100, 60, 40, z0=0)
        k = len(P)
        P = np.r_[P, [[10, 5, 40], [10, 5, 40], [20, 5, 40]]]; N = np.r_[N, [[0, 0, 1.0]] * 3]
        F = np.r_[F, [[k, k + 1, k + 2]]]
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P, N, F, 3.0, 0.0)
        self.assertEqual(aretes_libres(np.r_[Pe, Pi], np.r_[Fe, Fi + len(Pe)]), 0)
        self.assertGreater(np.linalg.norm(Ni, axis=1).min(), 0.5)


class Prisme(unittest.TestCase):
    def test_extrusion_de_la_reunion_de_deux_contours(self):
        from shapely.geometry import Point, box
        cercle = Point(0, 0).buffer(66, quad_segs=16)
        bosse = box(-80, -52, -14, 52).buffer(-8).buffer(8, quad_segs=6)
        P, N, F = C.extruder(cercle.union(bosse), 228.0, 392.0)
        self.assertEqual(aretes_libres(P, F), 0)                                # étanche
        self.assertAlmostEqual(volume(P, F), cercle.union(bosse).area * 164.0, delta=1.0)
        fn, _ = C.normales_faces(P, F)
        self.assertTrue((np.einsum('ij,ij->i', fn, N[F[:, 0]]) > 0.5).all())    # faces et normales du même côté
        self.assertAlmostEqual(P[:, 2].min(), 228.0); self.assertAlmostEqual(P[:, 2].max(), 392.0)

    def test_coque_fermee_percee_sur_trois_axes(self):
        # coque fermée d'un pavé : un trou rond en haut, une fenêtre rectangulaire sur la face avant (axe x) et un trou en bas
        from shapely.geometry import Point, box
        P, N, F = boite(100, 60, 40, z0=0)
        P, N, F = C.percer_forme(P, N, F, Point(0, 0).buffer(6, quad_segs=8), axe=2, sens=1)
        fen = box(-10, 10, 20, 30)                                              # (y, z) pour l'axe x
        P, N, F = C.percer_forme(P, N, F, fen, axe=0, sens=1)
        P, N, F = C.percer_forme(P, N, F, Point(20, 0).buffer(5, quad_segs=8), axe=2, sens=-1)
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P, N, F, 2.0, trous=[(2, Point(0, 0).buffer(6, quad_segs=8)), (0, fen),
                                                                    (2, Point(20, 0).buffer(5, quad_segs=8))])
        self.assertEqual(aretes_libres(np.r_[Pe, Pi], np.r_[Fe, Fi + len(Pe)]), 0)   # extérieur, intérieur et trois chants : étanche
        # le chant de la fenêtre garde la direction de l'axe x : les sommets de l'intérieur sont sur le contour de la fenêtre, 2 mm plus loin
        bord = Pi[(np.abs(Pi[:, 0] - 48.0) < 1e-6) & (np.abs(Pi[:, 1]) <= 10 + 1e-6) & (Pi[:, 2] >= 20 - 1e-6) & (Pi[:, 2] <= 30 + 1e-6)]
        self.assertGreater(len(bord), 3)
        # fenêtre vide, mais aucune face du dessus ou du dessous dedans
        fn, _ = C.normales_faces(P, F)
        ct = P[F].mean(1)
        face = (fn[:, 0] > 0.9)
        self.assertFalse(((np.abs(ct[face, 1]) < 9.9) & (ct[face, 2] > 20.1) & (ct[face, 2] < 29.9)).any())
        v = 100 * 60 * 40 - 96 * 56 * 36                                        # paroi de 2 mm, fermée, avant les trous
        self.assertLess(volume(np.r_[Pe, Pi], np.r_[Fe, Fi + len(Pe)]), v)

    def test_fond_sur_un_cote(self):
        # fond = face arrière (x = −50) retirée : la coque s'ouvre de ce côté, le chant reste dans le plan x = −50
        P, N, F = boite(100, 60, 40, z0=0)
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P, N, F, 3.0, fond=(0, -1, -50.0))
        self.assertEqual(aretes_libres(np.r_[Pe, Pi], np.r_[Fe, Fi + len(Pe)]), 0)
        self.assertAlmostEqual(volume(np.r_[Pe, Pi], np.r_[Fe, Fi + len(Pe)]), 100 * 60 * 40 - 97 * 54 * 34, delta=1.0)
        self.assertAlmostEqual(Pi[:, 0].min(), -50.0)


class Decoupe(unittest.TestCase):
    def test_couper_garder_fermer(self):
        # pavé coupé par un plan x = 20 : la tranche x < 20, refermée par un couvercle, est étanche et de volume 70 × 60 × 40
        P, N, F = boite(100, 60, 40, z0=0, n=3)
        P, N, F = C.couper(P, N, F, 20.0, axe=0)
        P, N, F = C.garder(P, N, F, lambda c: c[:, 0] < 20.0)
        self.assertGreater(aretes_libres(P, F), 0)
        P, N, F = C.fermer(P, N, F, 0, 20.0, 1)
        self.assertEqual(aretes_libres(P, F), 0)
        self.assertAlmostEqual(volume(P, F), 70 * 60 * 40, delta=1.0)           # volume positif : couvercle tourné vers l'extérieur (+x)
        fn, _ = C.normales_faces(P, F)
        self.assertTrue((np.einsum('ij,ij->i', fn, N[F[:, 0]]) > 0.5).all())

    def test_fermer_sens_inverse(self):
        P, N, F = boite(100, 60, 40, z0=0, n=3)
        P, N, F = C.couper(P, N, F, 20.0, axe=0)
        P, N, F = C.garder(P, N, F, lambda c: c[:, 0] > 20.0)                 # la tranche x > 20 : son couvercle regarde −x
        P, N, F = C.fermer(P, N, F, 0, 20.0, -1)
        self.assertEqual(aretes_libres(P, F), 0)
        self.assertAlmostEqual(volume(P, F), 30 * 60 * 40, delta=1.0)


class Solides(unittest.TestCase):
    def test_composantes_de_deux_pave(self):
        P1, N1, F1 = boite(10, 10, 10, z0=0, n=2)
        P2, N2, F2 = boite(4, 4, 4, z0=50, n=1)
        P, F = np.r_[P1, P2], np.r_[F1, F2 + len(P1)]
        comp = C.composantes(P, F)
        self.assertEqual(sorted(len(c) for c in comp), sorted([len(F1), len(F2)]))
        petit = min(comp, key=len)
        self.assertGreater(P[F[petit]].reshape(-1, 3).min(0)[2], 40)


class Pieces(unittest.TestCase):
    def test_bossage(self):
        P, N, F = C.revolution((5, -3), [(1.7, 0), (4.5, 0), (4.5, 12), (1.7, 12)], n=32)
        self.assertEqual(aretes_libres(P, F), 0)
        self.assertAlmostEqual(volume(P, F), 12 * np.pi * (4.5 ** 2 - 1.7 ** 2), delta=12 * np.pi * 4.5 ** 2 * 0.02)
        fn, _ = C.normales_faces(P, F)
        self.assertTrue((np.einsum('ij,ij->i', fn, N[F[:, 0]]) > 0.5).all())     # faces et normales du même côté

    def test_bout_plein_et_collier_ouverts(self):
        # bout plein (point sur l'axe) ouvert en haut : un éventail en bas, aucun triangle plat ; collier sans alésage
        n = 32
        P, N, F = C.revolution((0, 0), [(0, 0), (9.4, 0), (10, 0.6), (10, 40)], n=n, ferme=False)
        _, aire = C.normales_faces(P, F)
        self.assertGreater(aire.min(), 1e-6)
        self.assertEqual(aretes_libres(P, F), n)                                # le bord du haut, noyé dans la tige
        P, N, F = C.revolution((0, 0), [(10, 0), (19, 0), (19, 10), (10, 10)], n=n, ferme=False)
        self.assertEqual(aretes_libres(P, F), 2 * n)                            # les deux bords posés sur la tige
        fn, _ = C.normales_faces(P, F)
        self.assertTrue((np.einsum('ij,ij->i', fn, N[F[:, 0]]) > 0.5).all())

    def test_nervure(self):
        P, N, F = C.nervure([(0, 0), (50, 0)], lambda x, y: 20.0, 6.0, 1.8)
        self.assertEqual(aretes_libres(P, F), 4)                                # ouverte en haut : son chant est noyé dans la paroi
        self.assertAlmostEqual(volume(P, F), 50 * 6 * 1.8 - 20 * 50 * 1.8 / 3 * 1, delta=1.0)   # fermé (540) moins le dessus absent (z ⋅ aire / 3)
        self.assertAlmostEqual(P[:, 2].min(), 14.0)


class Tige(unittest.TestCase):
    def test_allonger(self):
        a = np.linspace(0, 2 * np.pi, 24, endpoint=False)
        z = np.linspace(0, 100, 41)
        R = 10 + 0.5 * np.sin(3 * a)[None, :] * np.ones_like(z)[:, None]
        X = np.stack([R * np.cos(a), R * np.sin(a), np.repeat(z[:, None], 24, 1)], -1).reshape(-1, 3)
        Nn = np.c_[np.cos(np.tile(a, 41)), np.sin(np.tile(a, 41)), np.zeros(41 * 24)]
        i, j = np.meshgrid(np.arange(40), np.arange(24), indexing='ij')
        b = (i * 24 + j).ravel(); c = (i * 24 + (j + 1) % 24).ravel()
        F = np.r_[np.c_[b, c, c + 24], np.c_[b, c + 24, b + 24]]
        P2, N2, F2 = C.allonger(X, Nn, F, 61.37, 20.0)
        self.assertAlmostEqual(P2[F2].reshape(-1, 3)[:, 2].max(), 120.0)
        self.assertEqual(aretes_libres(P2, F2), 48)                             # les deux bouts du tube, ouverts (24 + 24)


class Empreintes(unittest.TestCase):
    """Relever une empreinte plane dans une CAO, retirer les parois d'une rainure, reprendre l'empreinte en prisme séparé (couvercle, panneau)."""

    def test_contour_plan_d_une_face(self):
        P, N, F = boite(100, 60, 40, z0=0, n=4)
        fn, _ = C.normales_faces(P, F)
        for axe, (a, b), (la, lb) in ((0, (1, 2), (60, 40)), (1, (2, 0), (40, 100)), (2, (0, 1), (100, 60))):
            sel = (fn[:, axe] > 0.99)
            poly = C.contour_plan(P, F, axe, sel)
            self.assertAlmostEqual(poly.area, la * lb, delta=1.0)
            x0, y0, x1, y1 = poly.bounds
            self.assertAlmostEqual(x1 - x0, la, delta=0.1)                      # étendue dans l'ordre circulaire de percer_forme
            self.assertAlmostEqual(y1 - y0, lb, delta=0.1)

    def test_faces_dans_forme(self):
        from shapely.geometry import box as bx
        P, N, F = boite(100, 60, 40, z0=0, n=4)
        cen = P[F].mean(1)
        # forme de 30 × 20 au milieu de la face +z : seuls les triangles dont le centre y tombe sont retenus, quelle que soit leur hauteur
        m = C.faces_dans_forme(P, F, bx(-15, -10, 15, 10), 2)
        self.assertTrue(m.any())
        self.assertTrue((np.abs(cen[m, 0]) < 15.1).all() and (np.abs(cen[m, 1]) < 10.1).all())
        self.assertFalse(m[np.abs(cen[:, 0]) > 16].any())

    def test_extruder_axe_sur_les_trois_axes(self):
        from shapely.geometry import box as bx
        poly = bx(0, 0, 10, 4)                                                  # dans le plan de percer_forme
        for axe, taille in ((0, (3, 10, 4)), (1, (4, 3, 10)), (2, (10, 4, 3))):
            P, N, F = C.extruder_axe(poly, axe, 5.0, 8.0)
            self.assertEqual(aretes_libres(P, F), 0)
            self.assertAlmostEqual(volume(P, F), 10 * 4 * 3, delta=0.01)       # volume positif : normales vers l'extérieur
            self.assertAlmostEqual(P[:, axe].min(), 5.0)
            self.assertAlmostEqual(P[:, axe].max(), 8.0)
            ext = P.max(0) - P.min(0)
            self.assertTrue(np.allclose(ext, taille, atol=0.01))

    def test_fermer_plusieurs_iles(self):
        # deux plots posés sur un plan z = 10 : la coupe laisse deux contours disjoints, chacun refermé
        P, N, F = [], [], []
        for cx in (-30, 30):
            p, n, f = boite(10, 10, 20, z0=0, n=2)
            p = p + [cx, 0, 0]
            F.append(f + sum(len(q) for q in P)); P.append(p); N.append(n)
        P, N, F = np.concatenate(P), np.concatenate(N), np.concatenate(F)
        P, N, F = C.couper(P, N, F, 10.0, axe=2)
        P, N, F = C.garder(P, N, F, lambda c: c[:, 2] < 10.0)
        P, N, F = C.fermer(P, N, F, 2, 10.0, +1)
        self.assertEqual(aretes_libres(P, F), 0)
        self.assertAlmostEqual(volume(P, F), 2 * 10 * 10 * 10, delta=1.0)

    def test_fermer_ignore_un_triangle_degenere(self):
        # un triangle aplati sur le plan (deux sommets confondus après soudure) laisse une arête libre d'un seul sommet : pas un contour, ignorée
        P, N, F = boite(100, 60, 40, z0=0, n=3)
        P, N, F = C.couper(P, N, F, 20.0, axe=0)
        P, N, F = C.garder(P, N, F, lambda c: c[:, 0] < 20.0)
        i = int(np.argmin(np.abs(P[:, 0] - 20.0) + np.abs(P[:, 1] + 30.0) + np.abs(P[:, 2])))
        j = int(np.argmin(np.abs(P[:, 0] - 20.0) + np.abs(P[:, 1] - 30.0) + np.abs(P[:, 2] - 40.0)))
        P = np.r_[P, P[[i]]]; N = np.r_[N, N[[i]]]
        F = np.r_[F, [[i, len(P) - 1, j]]]
        P2, N2, F2 = C.fermer(P, N, F, 0, 20.0, +1)
        self.assertGreater(len(F2), len(F))                                    # le couvercle est bien posé malgré le triangle aplati


class Robustesse(unittest.TestCase):
    """Coque d'une CAO fine : sommets alignés repris par le couvercle, déplacements bornés, peau intérieure gardée dans le volume."""

    def test_recoudre_un_sommet_aligne(self):
        # carré (0,1,2,3) et un point 4 au milieu de l'arête 0-1 que la triangulation a écarté : le triangle (0,1,2) est coupé en deux
        xy = np.array([[0, 0], [10, 0], [10, 10], [0, 10], [5, 0]], float)
        T = C._recoudre(xy, np.array([[0, 1, 2], [0, 2, 3]]))
        self.assertEqual(len(T), 3)
        self.assertIn(4, set(T.ravel()))
        aire = sum(abs(np.cross(xy[b] - xy[a], xy[c] - xy[a])) / 2 for a, b, c in T)
        self.assertAlmostEqual(aire, 100.0)

    def test_cone_borne_le_deplacement(self):
        P, N, F = boite(40, 40, 40, z0=0, n=2)
        W = C.souder(P)
        Pw = np.zeros((W.max() + 1, 3)); Pw[W] = P
        D = C.decalages(Pw, W[F], 3.2, cone=0.4)
        self.assertLessEqual(np.linalg.norm(D, axis=1).max(), 1.8 * 3.2 + 1e-9)
        self.assertTrue(np.allclose(D, C.decalages(Pw, W[F], 3.2), atol=1e-9))     # sur un cube, rien ne change : coins exacts

    def test_coque_dedans_ramene_la_peau_dans_le_volume(self):
        # plaque de 4 mm, paroi de 6 : la peau intérieure traverserait la plaque ; avec dedans, elle reste entre les deux faces
        P, N, F = boite(60, 60, 4, z0=-2, n=3)
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P, N, F, 6.0, dedans=(P, F))
        self.assertLessEqual(np.abs(Pi[:len(P)][:, 2]).max(), 2.0 + 1e-6)
        (_, _, _), (Pi0, _, _) = C.coque(P, N, F, 6.0)
        self.assertGreater(np.abs(Pi0[:len(P)][:, 2]).max(), 2.0)                   # sans dedans, elle sort


def cube_ferme():
    """Cube de 10 mm (8 sommets, 12 triangles tournés vers l'extérieur) : la base des réparations."""
    P = np.array([[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0], [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10]], float)
    F = np.array([[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]])
    return P, F


class Reparation(unittest.TestCase):
    """orienter et reparer_trous : la CAO de la tourelle du LR Mate a 487 arêtes libres (des trous d'un triangle) et 17 triangles à l'envers."""

    def libres_et_doubles(self, P, F):
        W = C.souder(P); G = W[F]
        E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2)
        nv = int(W.max()) + 1
        d = E[:, 0] * nv + E[:, 1]
        _, cnt = np.unique(d, return_counts=True)
        return int((~np.isin(d, E[:, 1] * nv + E[:, 0])).sum()), int((cnt > 1).sum())

    def volume(self, P, F):
        return float(np.einsum('ij,ij->i', P[F[:, 0]], np.cross(P[F[:, 1]], P[F[:, 2]])).sum() / 6)

    def test_orienter_retourne_un_triangle_de_sens_inverse(self):
        P, F = cube_ferme(); F[2] = F[2][::-1]                                   # un triangle du dessus à l'envers : trois demi-arêtes doublées
        self.assertEqual(self.libres_et_doubles(P, F)[1], 3)
        F2, n = C.orienter(P, F)
        self.assertEqual(n, 1)
        self.assertEqual(self.libres_et_doubles(P, F2), (0, 0))
        self.assertAlmostEqual(self.volume(P, F2), 1000.0, places=6)             # et tourné vers l'extérieur

    def test_orienter_tourne_une_composante_entiere_vers_l_exterieur(self):
        P, F = cube_ferme()
        F2, _ = C.orienter(P, F[:, ::-1])                                        # tout le cube à l'envers : volume signé négatif
        self.assertAlmostEqual(self.volume(P, F2), 1000.0, places=6)

    def test_reparer_trous_comble_un_triangle_manquant(self):
        P, F = cube_ferme(); F = np.delete(F, 0, axis=0)
        self.assertEqual(self.libres_et_doubles(P, F)[0], 3)
        P2, N2, F2 = C.reparer_trous(P, np.zeros_like(P), F)
        self.assertEqual(self.libres_et_doubles(P2, F2), (0, 0))
        self.assertEqual(len(P2), len(P))                                        # earcut : aucun sommet ajouté
        self.assertAlmostEqual(self.volume(P2, F2), 1000.0, places=6)

    def test_reparer_trous_comble_une_face_entiere(self):
        P, F = cube_ferme()
        P2, N2, F2 = C.reparer_trous(P, np.zeros_like(P), np.delete(F, [0, 1], axis=0))
        self.assertEqual(self.libres_et_doubles(P2, F2), (0, 0))
        self.assertAlmostEqual(self.volume(P2, F2), 1000.0, places=6)

    def test_reparer_trous_ne_creuse_pas_une_fente(self):
        cyc = [0, 1, 2, 3, 4, 5]; Pw = np.array([[0, 0, 0], [30, 0, 0], [60, 0, 0], [60, 0.4, 1.0], [30, 0.4, 1.0], [0, 0.4, 1.0]], float); Pw[1, 2] = 0.3; Pw[4, 0] = 40        # fente de 1 mm, vrillée
        T, c = C._combler(cyc, Pw); aire = sum(np.linalg.norm(np.cross(Pw[b] - Pw[a], Pw[d] - Pw[a])) / 2 for a, b, d in T)
        self.assertIsNone(c); self.assertEqual(len(T), 4); self.assertLess(aire, 60 * 1.1)
        E = [(t[k], t[(k + 1) % 3]) for t in T for k in range(3)]; self.assertEqual({(b, a) for a, b in zip(cyc, cyc[1:] + cyc[:1])}, {e for e in E if e[::-1] not in E})             # parcourt le bord à l'envers

    def test_reparer_trous_laisse_un_maillage_etanche_inchange(self):
        P, F = cube_ferme()
        P2, N2, F2 = C.reparer_trous(P, np.zeros_like(P), F)
        self.assertEqual(len(F2), len(F))
        self.assertEqual(len(P2), len(P))

    def test_reparer_puis_creuser(self):
        # une coque se fait sur le maillage réparé : un pavé de 60 × 60 × 20 sans un triangle devient, une fois réparé, une coque fermée de 3 mm
        P, N, F = boite(60, 60, 20, n=3)
        F = np.delete(F, 5, axis=0)
        P, N, F = C.reparer_trous(P, N, F)
        (Pe, Ne, Fe), (Pi, Ni, Fi) = C.coque(P, N, F, 3.0, dedans=(P, F))
        self.assertGreater(len(Fi), len(Fe) // 2)
        self.assertGreater(Pi[:, 2].min(), P[:, 2].min() + 2.0)


def bande(profil, h=80.0, tranches=1):
    """Surface réglée : profil [x, y] extrudé de h selon z. Rend (P, N, F), normales des sommets : moyenne brute des deux faces voisines, comme une CAO qui ne pondère pas."""
    q = np.asarray(profil, float); n = len(q); z = np.linspace(0, h, tranches + 1)
    d = np.diff(q, axis=0); m = np.c_[d[:, 1], -d[:, 0]] / np.linalg.norm(d, axis=1)[:, None]; b = np.vstack([m[:1], m[:-1] + m[1:], m[-1:]]); b /= np.linalg.norm(b, axis=1)[:, None]
    P = np.concatenate([np.c_[q, np.full(n, v)] for v in z]); N = np.tile(np.c_[b, np.zeros(n)], (tranches + 1, 1))
    F = [[k * n + i, k * n + i + 1, k * n + n + i + 1] for k in range(tranches) for i in range(n - 1)] + [[k * n + i, k * n + n + i + 1, k * n + n + i] for k in range(tranches) for i in range(n - 1)]
    return P, N, np.array(F)


class Normales(unittest.TestCase):
    """Normales refaites des peaux de carter, et flèches des surfaces courbes qu'elles décrivent."""
    def cylindre(self, R=60.0):
        a = np.radians(np.cumsum([0] + [5.5, 0.6] * 10)); P, N, F = bande(np.c_[R * np.cos(a), R * np.sin(a)]); return P, N, F, np.c_[P[:, :2] / R, np.zeros(len(P))]

    def test_cylindre_a_bandes_inegales(self):
        P, N, F, juste = self.cylindre(); P2, N2, F2 = C.normales_ponderees(P, N, F)
        coin = np.abs(np.degrees(np.arctan2(P2[:, 1], P2[:, 0])) - 30) < 24; juste = np.c_[P2[:, :2] / 60.0, np.zeros(len(P2))]
        e = lambda n, j: np.degrees(np.arccos(np.clip((n * j).sum(1), -1, 1)))
        self.assertEqual(len(F2), len(F)); self.assertLess(e(N2, juste)[coin].max(), 0.6)

    def test_grande_face_plane_au_bord_d_un_conge(self):
        r, a = 4.0, np.radians(np.linspace(0, 90, 4)); conge = np.c_[r * np.sin(a), r * np.cos(a) - r]                     # plan de 40, congé de 4 en trois pans, plan de 40
        P, N, F = bande(np.r_[[[-40, 0]], conge, [[r, -r - 40]]]); P2, N2, F2 = C.normales_ponderees(P, N, F)
        self.assertGreater(np.abs(N[P[:, 0] == 0][:, 0]).max(), 0.12)                                                      # avant : le bord du plan penche
        self.assertLess(np.abs(N2[np.abs(P2[:, 0]) < 1e-9][:, 0]).max(), 0.01); self.assertLess(np.abs(N2[np.abs(P2[:, 0] - r) < 1e-9][:, 1]).max(), 0.01)

    def test_groupes_de_lissage(self):
        n = lambda d: [np.cos(np.radians(d)), np.sin(np.radians(d)), 0]
        g = C._lissages(np.array([0, 0, 0, 0, 1]), np.array([n(0), n(15), n(30), n(75), n(0)]), 22.0)
        self.assertEqual(g[0], g[1]); self.assertEqual(g[1], g[2]); self.assertEqual(len({g[0], g[3], g[4]}), 3)

    def test_marche_parasite_effacee(self):
        def lisse(p):                                                       # arêtes vives : chaque face a ses sommets, comme dans la CAO
            P, _, F = bande(p, 40.0, 2); n = C.normales_faces(P, F)[0]; return C.effacer_marches(*C.normales_ponderees(P[F].reshape(-1, 3), np.repeat(n, 3, 0), np.arange(3 * len(F))))
        P, N, F, n = lisse([[0, 0], [30, 0], [30, 0.3], [60, 0.3]]); self.assertEqual(n, 4); np.testing.assert_allclose(np.abs(N[:, 1]), 1.0, atol=1e-6)      # deux plans décalés de 0,3 mm : un seul ton
        P, N, F, n = lisse([[0, 0], [30, 0], [30.4, 0.4], [30.4, 30]]); self.assertEqual(n, 0)                                                             # vrai chanfrein de 0,4 : intact
        P, N, F, n = lisse([[0, 0], [30, 0], [30, 2.0], [60, 2.0]]); self.assertEqual(n, 0)                                                                # vraie marche de 2 mm : intacte

    def test_eclats_d_une_couture_efface(self):
        P, _, F = bande([[0, 0], [30, 0], [30.02, 0.0], [60, 0]], 40.0, 10)                                                 # deux plans cousus par une bande de 0,02 mm
        P, F = P[F].reshape(-1, 3), np.arange(3 * len(F)).reshape(-1, 3); N = np.repeat(C.normales_faces(P, F)[0], 3, 0)
        aire = lambda p, f: np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1).sum() / 2
        Q, M, G, _ = C.sans_eclats(P, N, F); G = np.asarray(G).reshape(-1, 3); self.assertLess(len(G), len(F)); self.assertAlmostEqual(aire(Q, G), aire(P, F), delta=2.0)
        haut = lambda p, f: np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1) / np.linalg.norm(p[np.roll(f, -1, 1)] - p[f], axis=2).max(1)
        self.assertEqual((haut(P, F) < 0.2).sum(), 20); self.assertLessEqual((haut(Q, G) < 0.2).sum(), 4)                   # il ne reste que les deux bouts, sur le bord libre

    def test_fleche_d_un_cylindre(self):
        R = 60.0; a = np.radians(np.arange(0, 61, 6)); P, _, F = bande(np.c_[R * np.cos(a), R * np.sin(a)], 5.0, 3); N = np.c_[P[:, :2] / R, np.zeros(len(P))]
        W = C.souder(P); Pw = np.zeros((W.max() + 1, 3)); Pw[W] = P; D = C.fleches(Pw, W[F], N[F]); s = np.linalg.norm(D, axis=2)
        vrai = R * (1 - np.cos(np.radians(3))); courbe = s > 1e-9
        self.assertTrue(courbe.any()); self.assertLess(np.abs(s[courbe] - vrai).max(), 0.02 * vrai)
        e = P[np.roll(F, -1, 1)] - P[F]; droites = np.hypot(e[..., 0], e[..., 1]) < 1e-9; self.assertLess(s[droites].max(), 1e-9)      # génératrices : droites

    def test_fleche_trop_grande_refusee(self):
        a = np.radians(np.arange(0, 121, 40)); P, _, F = bande(np.c_[60 * np.cos(a), 60 * np.sin(a)], 30.0, 2); N = np.c_[P[:, :2] / 60, np.zeros(len(P))]      # cordes de 41 mm : flèche 3,6
        W = C.souder(P); Pw = np.zeros((W.max() + 1, 3)); Pw[W] = P; self.assertLess(np.abs(C.fleches(Pw, W[F], N[F])).max(), 1e-9)

    def test_normale_du_milieu_d_un_arc(self):
        a, b = np.radians(20), np.radians(50); u = lambda t: np.array([[np.cos(t), np.sin(t), 0.0]])
        np.testing.assert_allclose(C.normale_milieu(u(a), u(b), 60 * (u(b) - u(a))), u((a + b) / 2), atol=1e-6)

"""Visserie : détection des lamages d'un maillage CAO et tête de vis à six pans creux (numpy seul).

outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_visserie.py
"""
import os, sys, unittest
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import visserie as V


def anneau(r, z, n=24):
    a = np.arange(n) * 2 * np.pi / n
    return np.c_[r * np.cos(a), r * np.sin(a), np.full(n, float(z))]


def bande(A, B):
    """Triangles entre deux contours de même nombre de points (sommets dédoublés, comme aux arêtes vives d'une CAO)."""
    n = len(A)
    P = np.concatenate([A, B])
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [[i, j, n + j], [i, n + j, n + i]]
    return P, np.array(F)


def assembler(*m):
    P, F, o = [], [], 0
    for p, f in m:
        P.append(p); F.append(f + o); o += len(p)
    return np.concatenate(P), np.concatenate(F)


def lamage(R=5.0, ri=2.5, h=4.0, dehors=12.0, centre=(0, 0, 0)):
    """Plaque percée d'un lamage : fond (disque, ou couronne si ri > 0) en z = 0, paroi, face du dessus en z = h."""
    n = 24
    if ri:
        fond = bande(anneau(R, 0, n), anneau(ri, 0, n))                       # normale +z
    else:
        P = np.concatenate([[[0, 0, 0]], anneau(R, 0, n)])
        fond = (P, np.array([[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]))
    paroi = bande(anneau(R, 0, n), anneau(R, h, n))                           # normales vers l'axe
    dessus = bande(anneau(dehors, h, n), anneau(R, h, n))
    P, F = assembler(fond, paroi, dessus)
    return P + np.asarray(centre, float), F


class Lamages(unittest.TestCase):
    def test_couronne_detectee(self):
        L = V.lamages(*lamage(centre=(10, -3, 7)))
        self.assertEqual(len(L), 1)
        np.testing.assert_allclose(L[0]['centre'], [10, -3, 7], atol=1e-6)
        np.testing.assert_allclose(L[0]['normale'], [0, 0, 1], atol=1e-6)
        self.assertAlmostEqual(L[0]['rayon'], 5.0, places=6)
        self.assertAlmostEqual(L[0]['profondeur'], 4.0, places=6)

    def test_fond_plein_detecte(self):
        self.assertEqual(len(V.lamages(*lamage(ri=0))), 1)

    def test_bossage_refuse(self):
        # disque au SOMMET d'un téton : la paroi descend, ce n'est pas un logement
        P, F = lamage(ri=0, h=-4.0)
        self.assertEqual(V.lamages(P, F), [])

    def test_rayon_hors_bornes_refuse(self):
        self.assertEqual(V.lamages(*lamage(R=20, ri=10, dehors=30)), [])
        self.assertEqual(V.lamages(*lamage(R=1.0, ri=0.4, dehors=3)), [])

    def test_trop_peu_profond_refuse(self):
        self.assertEqual(V.lamages(*lamage(h=0.2)), [])

    def test_face_carree_refusee(self):
        a = np.array([[4, 4, 0], [-4, 4, 0], [-4, -4, 0], [4, -4, 0]], float)
        paroi = bande(a, a + [0, 0, 4])
        P, F = assembler((a, np.array([[0, 1, 2], [0, 2, 3]])), paroi)
        self.assertEqual(V.lamages(P, F), [])

    def test_maillage_vide(self):
        self.assertEqual(V.lamages(np.zeros((0, 3)), np.zeros((0, 3), int)), [])

    def test_deux_lamages(self):
        P, F = assembler(lamage(), lamage(centre=(40, 0, 0)))
        self.assertEqual(len(V.lamages(P, F)), 2)


def encoche(aplati=3.0, R=5.0, h=3.0, centre=(0, 0, 0)):
    """Fond en D (cercle tronqué à y = -aplati) entouré d'une paroi qui remonte : encoche d'un capot."""
    a = np.arange(24) * 2 * np.pi / 24
    c = np.c_[R * np.cos(a), np.maximum(R * np.sin(a), -aplati), np.zeros(24)]
    P = np.concatenate([[[0, 0, 0]], c])
    fond = (P, np.array([[0, 1 + i, 1 + (i + 1) % 24] for i in range(24)]))
    P, F = assembler(fond, bande(c, c * [1.15, 1.15, 1] + [0, 0, h]))
    return P + np.asarray(centre, float), F


class Encoches(unittest.TestCase):
    def test_fond_en_d_detecte(self):
        L = V.encoches(*encoche(centre=(3, 4, 5)), axe=2)
        self.assertEqual(len(L), 1)
        np.testing.assert_allclose(L[0]['normale'], [0, 0, 1], atol=1e-6)
        self.assertAlmostEqual(L[0]['centre'][2], 5.0, places=6)
        self.assertLess(np.linalg.norm(L[0]['centre'][:2] - [3, 4]), 1.0)
        self.assertLess(0.78 * L[0]['rayon'], 3.0)                 # la tête tient dans la partie plate (aplati = 3)

    def test_autre_axe_ignore(self):
        self.assertEqual(V.encoches(*encoche(), axe=1), [])

    def test_trop_grande_ou_trop_petite(self):
        self.assertEqual(V.encoches(*encoche(R=12, aplati=8), axe=2), [])
        self.assertEqual(V.encoches(*encoche(R=3, aplati=2), axe=2), [])

    def test_bossage_refuse(self):
        self.assertEqual(V.encoches(*encoche(h=-3.0), axe=2), [])

    def test_vis_posee_dans_l_encoche(self):
        P, F = encoche()
        g = {'seg1': [(P, np.tile([0.0, 0, 1], (len(P), 1)), F.reshape(-1), {'name': 'jaune_fanuc'})]}
        self.assertEqual(V.poser_vis(g, ('jaune_fanuc',), axe_encoches=2), 1)
        self.assertLessEqual(g['seg1'][-1][0][:, 2].max(), 3.0)       # sous le bord de l'encoche


class Tete(unittest.TestCase):
    def setUp(self):
        self.c, self.n = np.array([5.0, 6, 7]), np.array([1.0, 0, 0])
        self.P, self.N, self.I = V.tete_chc(self.c, self.n, 4.0, 3.0)

    def test_encombrement(self):
        q = self.P - self.c
        self.assertAlmostEqual((q @ self.n).min(), 0.0, places=6)      # posée sur le fond
        self.assertAlmostEqual((q @ self.n).max(), 3.0, places=6)      # ne dépasse pas la hauteur demandée
        radial = np.linalg.norm(q - np.outer(q @ self.n, self.n), axis=1)
        self.assertAlmostEqual(radial.max(), 4.0, places=6)

    def test_normales_unitaires_et_indices_valides(self):
        np.testing.assert_allclose(np.linalg.norm(self.N, axis=1), 1, atol=1e-6)
        self.assertEqual(len(self.I) % 3, 0)
        self.assertLess(self.I.max(), len(self.P))

    def test_faces_orientees_comme_les_normales(self):
        T = self.I.reshape(-1, 3)
        a, b, c = self.P[T[:, 0]], self.P[T[:, 1]], self.P[T[:, 2]]
        f = np.cross(b - a, c - a)
        ok = np.linalg.norm(f, axis=1) > 1e-9
        self.assertTrue((np.einsum('ij,ij->i', f, self.N[T].mean(1))[ok] > 0).all())

    def test_empreinte_creuse(self):
        q = self.P - self.c
        radial = np.linalg.norm(q - np.outer(q @ self.n, self.n), axis=1)
        self.assertLess((q @ self.n)[radial < 1e-6].max(), 2.0)        # le centre est au fond du six pans


class TeteHexagonale(unittest.TestCase):
    def test_cotes_et_orientation(self):
        P, N, I = V.tete_hex((1.0, 2, 3), 7.0, 2.8); T = I.reshape(-1, 3); q = P - [1.0, 2, 3]; f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        self.assertAlmostEqual(np.ptp(q[:, 0]), 7.0, places=6); self.assertAlmostEqual(np.ptp(q[:, 1]), 14 / np.sqrt(3), places=6)      # sur plats, sur angles
        self.assertAlmostEqual(q[:, 2].min(), 0.0); self.assertAlmostEqual(q[:, 2].max(), 2.8)
        self.assertTrue((np.einsum('ij,ij->i', f, N[T].mean(1)) > 0).all()); np.testing.assert_allclose(np.linalg.norm(N, axis=1), 1, atol=1e-3)


class Poser(unittest.TestCase):
    def groupes(self):
        P, F = lamage()
        return {'seg1': [(P, np.tile([0.0, 0, 1], (len(P), 1)), F.reshape(-1), {'name': 'jaune_fanuc'})]}

    def test_une_vis_sous_la_surface(self):
        g = self.groupes()
        n = V.poser_vis(g, ('jaune_fanuc',))
        self.assertEqual(n, 1)
        vis = g['seg1'][-1]
        self.assertEqual(vis[3]['name'], 'vis_acier')
        self.assertGreater(vis[0][:, 2].max(), 1.0)
        self.assertLess(vis[0][:, 2].max(), 4.0)                       # noyée : ne change aucun encombrement
        self.assertLess(np.linalg.norm(vis[0][:, :2], axis=1).max(), 5.0)

    def test_autre_matiere_ignoree(self):
        g = self.groupes()
        self.assertEqual(V.poser_vis(g, ('acier',)), 0)
        self.assertEqual(len(g['seg1']), 1)


if __name__ == '__main__':
    unittest.main()

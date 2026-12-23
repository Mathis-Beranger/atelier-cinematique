"""Pièces coulées (fonderie.py, fonderie_blender.py) : cotes tenues, refus d'une peau qui fuit ou d'un encombrement changé, joints au trait.

La coulée elle-même demande Blender (sautée sans lui) ; les contrôles, les rainures et les trous se testent sans."""
import os
import sys
import tempfile
import unittest
from unittest import mock

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fonderie as fo  # noqa: E402
from carters import extruder_axe  # noqa: E402
from cuisson import blender  # noqa: E402


def cube(c=40.0):
    from shapely.geometry import box
    P, N, F = extruder_axe(box(-c / 2, -c / 2, c / 2, c / 2), 2, -c / 2, c / 2)
    return P, N, np.asarray(F).reshape(-1, 3)


def boite(P):
    P = np.asarray(P)
    return np.r_[P.min(0), P.max(0)]


class Refus(unittest.TestCase):
    """Aucune de ces pièces ne doit passer : l'essai du 2026-12-23 avait perdu un carter entier sans erreur."""

    def setUp(self):
        self.P, self.N, self.F = cube()
        self.avant = np.r_[fo.volume(self.P, self.F), boite(self.P)]

    def test_volume_du_cube(self):
        self.assertAlmostEqual(self.avant[0], 64000.0, places=3)

    def test_piece_juste_acceptee(self):
        fo.controler('cube', self.P, self.F, self.avant, self.avant)

    def test_peau_trouee_refusee_avant_la_coulee(self):
        with self.assertRaisesRegex(fo.Refus, 'arêtes libres'), mock.patch.object(fo, 'blender', side_effect=AssertionError('Blender lancé')):
            fo.couler('trouee', self.P, self.N, self.F[:-1], 1000)

    def test_piece_videe_refusee(self):
        apres = self.avant.copy(); apres[0] *= 0.6
        with self.assertRaisesRegex(fo.Refus, 'volume'):
            fo.controler('videe', self.P, self.F, self.avant, apres)

    def test_maillage_partiel_refuse(self):
        with self.assertRaises(fo.Refus):                             # le champ est juste, le maillage a perdu des faces
            fo.controler('partielle', self.P, self.F[2:], self.avant, self.avant)

    def test_encombrement(self):
        Q = self.P.copy(); Q[Q[:, 2] > 0, 2] += 0.25
        fo.controler('admise', Q, self.F, self.avant, self.avant)
        Q[Q[:, 2] > 0, 2] += 0.10                                     # 0,35 mm au lieu de 0,3 permis
        with self.assertRaisesRegex(fo.Refus, 'encombrement'):
            fo.controler('refusee', Q, self.F, self.avant, self.avant)


class Joints(unittest.TestCase):
    """Rainures et trous : la peau reste fermée, les cotes sont exactes, les normales suivent les faces."""

    def setUp(self):
        self.p = cube()

    def verifier(self, p, retire, delta=1e-2):
        P, N, F = p
        self.assertEqual(fo.etanche(P, F), 0)
        self.assertAlmostEqual(fo.volume(P, F), 64000.0 - retire, delta=delta)
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        aire = np.linalg.norm(fn, axis=1); k = aire > 1e-6
        self.assertGreater(((fn[k] / aire[k, None])[:, None] * N[F[k]]).sum(2).min(), 0.6)

    def test_rainure_autour_de_la_piece(self):
        for axe in (0, 1, 2):
            p = fo.rainure(*self.p, axe, 5.0, large=0.6, fond=1.2)
            self.verifier(p, 0.6 * (40 ** 2 - (40 - 2.4) ** 2))

    def test_deux_rainures(self):
        p = fo.rainure(*fo.rainure(*self.p, 1, -10.0), 1, 12.0)
        self.verifier(p, 2 * 0.6 * (40 ** 2 - (40 - 2.4) ** 2))

    def test_trous_de_meme_abscisse(self):
        p = self.p
        for x in (-12.0, 12.0):
            p = fo.trou(*p, 1, -1, -20.0, (3.0, x), 2.0, 5.0, n=64)
        self.verifier(p, 2 * np.pi * 4 * 5, delta=0.5)

    def test_rainure_plane(self):
        from shapely.geometry import box
        p = fo.rainure_plane(*self.p, 2, +1, 20.0, box(-10, -8, 10, 8), large=0.5, fond=0.8)
        self.verifier(p, 0.8 * (21 * 17 - 20 * 16), delta=0.3)

    def test_face_a_peine_gauche(self):
        P, N, F = self.p; P = P.copy(); P[(P[:, 2] > 0) & (P[:, 0] > 0), 2] += 0.02      # la coulée laisse quelques centièmes : la face est redressée, ses voisines suivent
        P, N, F = fo.trou(P, N, F, 2, +1, 20.0, (0.0, 0.0), 3.0, 5.0)
        self.assertEqual(fo.etanche(P, F), 0)
        self.assertAlmostEqual(P[:, 2].max(), 20.0, places=9)

    def test_creux_qui_deborde_refuse(self):
        with self.assertRaisesRegex(fo.Refus, 'déborde'):
            fo.trou(*self.p, 2, +1, 20.0, (18.0, 0.0), 4.0, 5.0)

    def test_coupe_nette(self):
        P, N, F = fo.couper_net(*self.p, 2, 7.0, -1)
        self.assertEqual(fo.etanche(P, F), 0)
        self.assertAlmostEqual(P[:, 2].max(), 7.0, places=6)
        self.assertAlmostEqual(fo.volume(P, F), 40 * 40 * 27, delta=1e-3)


@unittest.skipUnless(blender(), 'Blender introuvable')
class Coulee(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = tempfile.TemporaryDirectory()
        cls.cache = mock.patch.object(fo, 'CACHE', cls.d.name); cls.cache.start()
        cls.P, cls.N, cls.F, _ = fo.couler('cube', *cube(), 3000)

    @classmethod
    def tearDownClass(cls):
        cls.cache.stop(); cls.d.cleanup()

    def test_cotes_du_cube(self):
        np.testing.assert_allclose(boite(self.P), [-20, -20, -20, 20, 20, 20], atol=0.05)
        plat = (np.abs(self.P[:, 0]) < 17) & (np.abs(self.P[:, 1]) < 17)
        np.testing.assert_allclose(np.abs(self.P[plat, 2]), 20.0, atol=0.05)

    def test_peau_fermee_et_orientee(self):
        self.assertEqual(fo.etanche(self.P, self.F, 1e-6), 0)
        fn = np.cross(self.P[self.F[:, 1]] - self.P[self.F[:, 0]], self.P[self.F[:, 2]] - self.P[self.F[:, 0]])
        self.assertGreater((fn * self.N[self.F].sum(1)).sum(1).min(), -1e-6)

    def test_rayons_obtenus(self):
        """Équerre : le recul d'une arête vive et l'apport dans l'angle rentrant valent r (racine de 2 − 1)."""
        from faire_atelier_glb import _section
        from shapely.geometry import box
        L = extruder_axe(box(-20, -20, 20, 20).difference(box(0, 0, 30, 30)), 2, -20, 20)
        P, _, F, _ = fo.couler('equerre', L[0], L[1], L[2], 40000)
        s = np.asarray(_section(P, F, 2, 0.03).exterior.coords); d = np.hypot(s[:, 0], s[:, 1]); k = np.sqrt(2) - 1
        self.assertAlmostEqual((20 * np.sqrt(2) - d[(s[:, 0] < 0) & (s[:, 1] < 0)].max()) / k, 1.0, delta=0.2)
        self.assertAlmostEqual(d.min() / k, 1.5, delta=0.25)

    def test_cache(self):
        with mock.patch.object(fo.subprocess, 'run', side_effect=AssertionError('Blender relancé')):
            P, _, F, _ = fo.couler('cube', *cube(), 3000)
        np.testing.assert_array_equal(P, self.P); np.testing.assert_array_equal(F, self.F)


if __name__ == '__main__':
    unittest.main()

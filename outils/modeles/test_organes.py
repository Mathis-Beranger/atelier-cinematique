"""Organes de l'écorché (interieurs_proceduraux.py) : dentures, engrènements et pièces de détail, mesurés sur la géométrie."""
import math, sys, unittest
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon

sys.path.insert(0, str(Path(__file__).resolve().parent))
import interieurs_proceduraux as ip

TAU = 2 * math.pi
inv = lambda a: math.tan(a) - a


def polaire(poly):
    P = np.array(poly.exterior.coords)[:-1]
    return np.hypot(P[:, 0], P[:, 1]), np.arctan2(P[:, 1], P[:, 0])


class Developpante(unittest.TestCase):
    def test_flancs_suivent_la_developpante_du_cercle_de_base(self):
        N, m = 30, 1.0
        rp = m * N / 2; rb = rp * math.cos(math.radians(20))
        r, t = polaire(ip.developpante(N, m))
        flanc = (r > rb + 0.05) & (r < rp + m - 0.05)
        self.assertGreater(flanc.sum(), 4 * N)
        pas = TAU / N
        demi = np.abs((t[flanc] + pas / 2) % pas - pas / 2)                     # demi-épaisseur angulaire autour de la dent
        attendu = [demi_pitch + inv(math.radians(20)) - inv(math.acos(rb / x)) for x, demi_pitch in ((x, (math.pi * m / 2 - 0.06) / 2 / rp) for x in r[flanc])]
        self.assertLess(np.abs(demi - attendu).max() * rp, 0.01)

    def test_nombre_de_dents_et_rayons(self):
        for N, m in ((60, 0.8), (34, 1.0), (17, 2.0)):
            r, t = polaire(ip.developpante(N, m))
            self.assertAlmostEqual(r.max(), m * N / 2 + m, delta=0.01)
            self.assertAlmostEqual(r.min(), m * N / 2 - 1.25 * m, delta=0.01)
            haut = r > m * N / 2
            self.assertEqual(int((haut & ~np.roll(haut, 1)).sum()), N)

    def test_contour_valide_aux_petits_nombres_de_dents(self):
        self.assertTrue(ip.developpante(12, 1.0).is_valid)

    def test_refuse_moins_de_huit_dents(self):
        with self.assertRaises(ValueError):
            ip.developpante(5, 1.0)


class Engrenements(unittest.TestCase):
    def test_rv_pignon_et_trois_roues_sans_penetration_et_en_prise(self):
        pignon, roues = ip.rv_engrenage()
        for k, roue in enumerate(roues):
            self.assertLess(pignon.intersection(roue).area, 0.02, f'roue {k + 1} : dents qui se pénètrent')
            self.assertLess(pignon.distance(roue), 0.15, f'roue {k + 1} : pas en prise')

    def test_harmonique_flexspline_dans_la_couronne_sans_penetration(self):
        trou, flex = ip.hd_dentures(62, 0.8)
        self.assertLess(flex.difference(trou).area, 0.05)

    def test_harmonique_en_prise_sur_le_grand_axe_seulement(self):
        trou, flex = ip.hd_dentures(62, 0.8)
        rf = polaire(flex)[0]; rt = polaire(trou)[0]
        sommet_couronne = rt.min()
        r, t = polaire(flex)
        self.assertGreater(r[np.abs(t) < 0.06].max(), sommet_couronne + 0.5)           # grand axe : dents engagées
        self.assertLess(r[np.abs(t - math.pi / 2) < 0.06].max(), sommet_couronne)       # petit axe : dégagées


if __name__ == '__main__':
    unittest.main()

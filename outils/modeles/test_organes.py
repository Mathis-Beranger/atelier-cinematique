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


def pieces(f, *a, coupe=False):
    """{nom de nœud: maillage en mm, repère du groupe parent} d'un organe construit en mémoire."""
    A = ip.Asm(coupe); f(A, *a)
    return {n: A.sc.geometry[A.sc.graph[n][1]] for n in A.sc.graph.nodes_geometry}


class Roulements(unittest.TestCase):
    ri, ro, z0, w = 7, 16, -11, 9

    @classmethod
    def setUpClass(cls):
        cls.p = pieces(lambda A: ip.roulement(A, 'r', 'racine', cls.ri, cls.ro, cls.z0, cls.w))
        B = cls.p['r_billes'].vertices.reshape(-1, 162, 3)                  # une icosphère de 162 sommets par bille
        cls.centres = B.mean(1); cls.rb = float(np.linalg.norm(B[0] - cls.centres[0], axis=1).mean())

    def test_bagues_a_gorge_la_bille_s_y_loge_sans_penetrer(self):
        rm = (self.ri + self.ro) / 2; zc = self.z0 + self.w / 2
        for nom in ('r_bague_ext', 'r_bague_int'):
            V = self.p[nom].vertices
            d = np.hypot(np.hypot(V[:, 0], V[:, 1]) - rm, V[:, 2] - zc)          # distance au cercle des centres (plan méridien)
            self.assertGreater(d.min(), self.rb, nom)
            self.assertLess(d.min(), 1.1 * self.rb, f'{nom} : pas de gorge au contact des billes')

    def test_les_billes_depassent_des_epaulements(self):
        rm = (self.ri + self.ro) / 2
        self.assertGreater(np.hypot(*self.p['r_bague_ext'].vertices[:, :2].T).min(), rm + 0.4 * self.rb)
        self.assertLess(np.hypot(*self.p['r_bague_int'].vertices[:, :2].T).max(), rm - 0.4 * self.rb)

    def test_cage_entre_les_billes_dans_la_largeur(self):
        V = self.p['r_cage'].vertices
        d = np.min([np.linalg.norm(V - c, axis=1) for c in self.centres], axis=0)
        self.assertGreater(d.min(), 0.98 * self.rb)
        self.assertGreaterEqual(V[:, 2].min(), self.z0); self.assertLessEqual(V[:, 2].max(), self.z0 + self.w)
        self.assertGreaterEqual(len(self.centres), 6)


class Stator(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p = pieces(ip.servomoteur)

    def test_toles_empilees_dans_la_meme_enveloppe(self):
        V = self.p['stator'].vertices
        self.assertGreaterEqual(len(np.unique(V[:, 2].round(2))), 30, 'pas de feuilletage visible')
        self.assertAlmostEqual(V[:, 2].min(), 14, delta=0.01); self.assertAlmostEqual(V[:, 2].max(), 84, delta=0.01)
        self.assertAlmostEqual(np.hypot(V[:, 0], V[:, 1]).max(), 31.5, delta=0.01)

    def test_fils_ronds_dans_les_encoches(self):
        V = self.p['bobinage'].vertices
        r, a = np.hypot(V[:, 0], V[:, 1]), np.arctan2(V[:, 1], V[:, 0])
        e = (a + math.pi / 12) % (math.pi / 6) - math.pi / 12                     # écart à l'axe de l'encoche la plus proche
        self.assertLess(np.abs(r * np.sin(e)).max(), 2.9); self.assertGreater((r * np.cos(e)).min(), 20.2)
        self.assertLess((r * np.cos(e)).max(), 27.8)
        self.assertGreaterEqual(len(V), 288 * 12, 'moins de 12 fils par dent')

    def test_tetes_de_bobines_dans_leur_ancienne_enveloppe(self):
        noms = [n for n in self.p if n.startswith('tete_bobines')]
        self.assertEqual(len(noms), 2)
        for n, (z0, z1) in zip(sorted(noms), ((8.5, 14.3), (83.7, 89.5))):
            V = self.p[n].vertices
            self.assertGreaterEqual(V[:, 2].min(), z0); self.assertLessEqual(V[:, 2].max(), z1)
            self.assertLess(np.hypot(V[:, 0], V[:, 1]).max(), 28.4)

    def test_ecorche_sans_fil_dans_le_quart_enleve(self):
        p = pieces(ip.servomoteur, coupe=True)
        V = p['bobinage'].vertices
        self.assertEqual(int(((V[:, 0] > 1) & (V[:, 1] < -1)).sum()), 0)


if __name__ == '__main__':
    unittest.main()

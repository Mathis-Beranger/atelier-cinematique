"""Pièces coulées du SR-3iA et du 3R (fonderie_sr3ia.py) : contours, capot refait, chant des coques, étiquettes, bouchon. La coulée elle-même (Blender) est testée par test_fonderie.py ;
ce qui lit la CAO est sauté sans glb_realiste/."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import faire_atelier_glb as F  # noqa: E402
import fonderie_sr3ia as fs  # noqa: E402
from carters import composantes, coque, extruder  # noqa: E402
from fonderie import _reunir, etanche, volume  # noqa: E402


class Fut(unittest.TestCase):
    def test_la_goupille_de_l_axe_1_bute_toujours_sur_un_flanc_plat(self):
        """buildScara : goupille φ 8 à r 91, qui touche le flanc y ±52 du bossage quand son centre est à y ±56, soit x −71,7 (course ±142°, cote sacrée)."""
        from shapely.geometry import LineString
        q = fs.contour_fut(F.SOCLE_SR3IA, 1.0); x = -np.sqrt(91.0 ** 2 - 56.0 ** 2)
        for d in (-0.2, 0.0, 6.0, 20.0):
            b = q.intersection(LineString([(x + d, -90), (x + d, 90)])).bounds
            self.assertAlmostEqual(b[3], 52.0, places=2); self.assertAlmostEqual(b[1], -52.0, places=2)

    def test_les_conges_ne_debordent_pas_du_dos(self):
        for p, s in ((F.SOCLE_SR3IA, 1.0), (F.socle_3r(), 0.75)):
            self.assertAlmostEqual(fs.contour_fut(p, s).bounds[0], -80.0 * s, places=6)


@unittest.skipUnless(os.path.exists(F.SR), 'CAO absente')
class Capot(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        q = next(p for p in F.sr3ia_scara()[2] if p[3]['name'] == 'jaune_fanuc')
        P, f = np.array(q[0], float), np.asarray(q[2]).reshape(-1, 3)
        c = max(composantes(P, f), key=lambda k: P[f[k]][:, :, 2].max())
        P[:, 2] = F._rehausse(F.CAPOT_SR3IA)(P[:, 0], P[:, 1], P[:, 2])
        cls.avant, cls.P, cls.N, cls.F = (P, f[c]), *fs.capot_regulier(P, q[1], f[c], 47.5)

    def test_ferme_et_au_meme_volume(self):
        self.assertEqual(etanche(self.P, self.F), 0)
        v0, v1 = volume(*self.avant), volume(self.P, self.F)
        self.assertLess(abs(v1 / v0 - 1), 0.005)

    def test_meme_encombrement(self):
        a = self.avant[0][np.unique(self.avant[1])]
        self.assertLess(np.abs(np.r_[self.P.min(0) - a.min(0), self.P.max(0) - a.max(0)]).max(), 0.15)

    def test_le_profil_dans_l_axe_et_les_flancs_sont_ceux_de_la_cao(self):
        import trimesh
        x = np.arange(-45.0, 241.0, 5.0)

        def lire(P, f, o, d, k):
            loc, i, _ = trimesh.Trimesh(P, f, process=False).ray.intersects_location(o, np.tile(d, (len(o), 1)), multiple_hits=False)
            v = np.full(len(o), np.nan); v[i] = loc[:, k]; return v
        z = [lire(*m, np.c_[x, 0 * x, 0 * x + 400], [0, 0, -1.0], 2) for m in (self.avant, (self.P, self.F))]
        self.assertLess(np.nanmax(np.abs(z[0] - z[1])), 0.8)                   # le pli de la CAO en x 175, lissé
        y = [lire(*m, np.c_[x, 0 * x + 200, 0 * x + 60], [0, -1.0, 0], 1) for m in (self.avant, (self.P, self.F))]
        self.assertLess(np.nanmax(np.abs(y[0] - y[1])), 0.15)

    def test_normales_vers_l_exterieur(self):
        f = self.F; n = np.cross(self.P[f[:, 1]] - self.P[f[:, 0]], self.P[f[:, 2]] - self.P[f[:, 0]])
        self.assertGreater(((n * self.N[f].sum(1)).sum(1) > 0).mean(), 0.999)


class Chant(unittest.TestCase):
    def test_une_coque_au_bord_refait_reste_fermee(self):
        """Boîte creuse ouverte en bas : la peau extérieure, retaillée 0,4 mm plus haut et 0,5 mm plus étroite, et la peau intérieure se rejoignent par le nouveau chant."""
        from shapely.geometry import box
        b = box(-20, -15, 20, 15)
        _, inte = coque(*extruder(b, 0.0, 30.0), 3.0, fond=(2, -1, 0.0))
        ext = fs.ouvrir(extruder(b.buffer(-0.5, join_style=2), 0.0, 30.0), 2, 0.4, +1)
        P, N, f = _reunir([ext, fs.chant(ext, inte, 2, 0.0, 0.4, -1)])
        self.assertEqual(etanche(P, f), 0)
        self.assertAlmostEqual(P[:, 2].min(), 0.4, places=6)
        bas = (np.abs(P[f][:, :, 2] - 0.4) < 1e-6).all(1)
        self.assertLess(N[f[bas]][..., 2].max(), -0.99)


class Aplanir(unittest.TestCase):
    def test_seule_la_face_plane_revient_dans_son_plan(self):
        from shapely.geometry import box
        P, N, f = extruder(box(-20, -15, 20, 15), 0.0, 5.0)
        haut = np.asarray(N)[:, 2] > 0.9; Q = np.array(P, float); Q[haut, 2] -= np.linspace(0, 0.09, int(haut.sum()))
        R = fs.aplanir((Q, N, f), 2, 5.0, +1)[0]
        np.testing.assert_allclose(R[haut, 2], 5.0); np.testing.assert_allclose(R[~haut], Q[~haut])


class Etiquettes(unittest.TestCase):
    def test_a_plat_dans_leur_cadre_et_tournees_vers_l_exterieur(self):
        for nom, E in fs.ETIQUETTES.items():
            n = np.cross(E['droite'], (0, 0, 1)).astype(float); W, H = fs.dessin(nom)[:2]
            fond, encre = fs.etiquette(nom)
            self.assertNotEqual(fond[3]['name'], encre[3]['name'])
            for P, N, f, m in (fond, encre):
                d = P - np.asarray(E['centre'])
                self.assertLess(np.abs(d @ np.asarray(E['droite'], float)).max(), E['largeur'] / 2 + 1e-6)
                self.assertLess(np.abs(d[:, 2]).max(), E['largeur'] * H / W / 2 + 1e-6)
                self.assertLess(np.ptp(d @ n), 1e-9); self.assertGreater((d @ n).min(), 0.1)
                t = P[f.reshape(-1, 3)]
                self.assertGreater((np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) @ n).min(), -1e-9)
                self.assertTrue(m['sans_atlas'])

    def test_bouchon_ferme_au_dessus_de_l_embase(self):
        P, N, f, _ = fs.bouchon()
        self.assertEqual(etanche(P, f), 0); self.assertGreater(volume(P, f), 0)


if __name__ == '__main__':
    unittest.main()

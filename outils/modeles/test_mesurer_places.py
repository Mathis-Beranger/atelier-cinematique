"""Place libre dans les carters (mesurer_places.py) : mesure sur des volumes connus, et relevé versionné à jour.

outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_mesurer_places.py
"""
import json, os, sys, unittest
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import mesurer_places as M

try:
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    EMBREE = True
except Exception:
    EMBREE = False


def intersecteur(*maillages):
    P, F, o = [], [], 0
    for m in maillages:
        P.append(m.vertices); F.append(m.faces + o); o += len(m.vertices)
    P, F = np.concatenate(P), np.concatenate(F)
    nt = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    return RayMeshIntersector(trimesh.Trimesh(P, F, process=False)), nt


@unittest.skipUnless(EMBREE, 'trimesh et embreex : outils/.venv')
class Mesure(unittest.TestCase):
    def test_cylindre_ferme(self):
        cyl = trimesh.creation.cylinder(radius=30, height=100, sections=128)          # z de −50 à 50
        it, nt = intersecteur(cyl)
        t, r, d8, couv = M.mesurer(it, nt, (0, 0, -60), (0, 0, 1), (1, 0, 0), 0, 120)
        dedans = (t > 12) & (t < 108)
        self.assertTrue((couv[dedans] == 1).all() and (couv[(t < 9) | (t > 111)] == 0).all())
        self.assertLess(abs(r[dedans].min() - 30), 0.1)                                # corde de 128 segments : 0,04 mm
        self.assertTrue(np.allclose(d8[:, dedans], r[dedans], atol=0.1))
        e = {x['L']: x for x in M.enveloppes(t, r, couv)}
        self.assertAlmostEqual(e[90]['r'], r[dedans].min(), delta=0.1)
        self.assertNotIn(110, e)                                                       # plus long que le volume

    def test_solides_qui_se_chevauchent(self):
        # deux boîtes emboîtées sans être fusionnées (comme le socle du SR-3iA) : la face intérieure ne compte pas
        a = trimesh.creation.box((100, 100, 100))
        b = trimesh.creation.box((40, 80, 80)); b.apply_translation((-40, 0, 0))       # x de −60 à −20 (pas de face commune)
        it, nt = intersecteur(a, b)
        t, r, d8, couv = M.mesurer(it, nt, (0, 0, -30), (0, 0, 1), (1, 0, 0), 0, 60)
        self.assertTrue((couv == 1).all())
        self.assertAlmostEqual(float(d8[0].min()), 50, delta=0.1)                     # vers +x : paroi de a
        self.assertAlmostEqual(float(d8[4].min()), 60, delta=0.1)                     # vers −x : sortie de b, pas sa face à −20

    def test_secteurs_d_une_boite(self):
        it, nt = intersecteur(trimesh.creation.box((60, 100, 40)))
        t, r, d8, couv = M.mesurer(it, nt, (0, 0, 0), (0, 0, 1), (1, 0, 0), -5, 5)
        self.assertAlmostEqual(float(r.min()), 30, delta=0.05)
        self.assertAlmostEqual(float(d8[2].min()), 50, delta=0.05)                    # secteur de v = +y
        self.assertAlmostEqual(float(d8[1].min()), 30 / np.cos(25 * np.pi / 180), delta=0.05)   # secteur de 22,5° à 67,5° : premier rayon à 25°


class Releve(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with open(M.SORTIE, encoding='utf-8') as f:
            cls.J = json.load(f)

    def test_a_jour(self):
        _, empreinte = M.robots()
        self.assertEqual(self.J['glb_empreinte'], empreinte,
                         'carters changés : relancer outils/.venv/Scripts/python.exe outils/modeles/mesurer_places.py')

    def test_toutes_les_lignes(self):
        for rob, lignes in M.LIGNES.items():
            noms = [e['nom'] for e in self.J['robots'][rob]]
            self.assertEqual(noms, [li['nom'] for li in lignes], rob)
            for e in self.J['robots'][rob]:
                with self.subTest(robot=rob, ligne=e['nom']):
                    p = e['profil']
                    self.assertEqual(len(p['t']), len(p['r'])); self.assertEqual(len(p['d8']), 8)
                    self.assertTrue(e['enveloppes'] and all(x['r'] > 10 for x in e['enveloppes']))
                    if 'actuel' in e:                                    # les organes d'aujourd'hui logent : la mesure est cohérente
                        a = e['actuel']
                        self.assertGreaterEqual(a['r_reducteur'] or 0, a['rg'] - 3 - 1)


if __name__ == '__main__':
    unittest.main()

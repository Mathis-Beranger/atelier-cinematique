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


class Courroies(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        A = ip.Asm(False); ip.vis_cannelee(A)
        cls.A, cls.graphe = A, A.sc.graph

    def monde(self, noeud):
        """Sommets (mm, repère de l'organe) d'un nœud."""
        T, g = self.graphe[noeud]
        racine = self.graphe['racine'][0]
        V = self.A.sc.geometry[g].vertices
        M = np.linalg.inv(racine) @ T
        return V @ M[:3, :3].T + M[:3, 3]

    def test_poulies_motrices_dans_leur_propre_noeud(self):
        parents = self.graphe.transforms.parents
        self.assertEqual({parents['poulie_moteur'], parents['poulie_moteur_2']}, {'scara_j3j4_poulie_moteur_3', 'scara_j3j4_poulie_moteur_4'})

    def test_courroie_crantee_sans_penetrer_les_poulies_au_repos(self):
        for courroie, poulies in (('courroie_crantee', ('poulie_vis', 'poulie_moteur')), ('courroie_crantee_2', ('poulie_cannelure', 'poulie_moteur_2'))):
            V = self.monde(courroie)
            plan = V[np.isclose(V[:, 2], V[:, 2].min(), atol=0.01)][:, :2]
            for centre, rp, n in (((0.0, 0.0), 24.0, 40), ((92.0, -26.0 if courroie == 'courroie_crantee' else 26.0), 9.6, 16)):
                d = np.hypot(*(plan - centre).T)
                enroule = d[d < rp + 1.0]
                self.assertGreater(enroule.max() - enroule.min(), 1.0, f'{courroie} : pas de crans sur la poulie de {n} dents')
                self.assertGreater(enroule.min(), rp - 0.75, f'{courroie} : un cran descend sous le fond de gorge')

    def test_poulies_a_joues(self):
        for noeud, rp in (('poulie_vis', 24.0), ('poulie_cannelure', 24.0)):
            V = self.monde(noeud)
            self.assertAlmostEqual(np.hypot(V[:, 0], V[:, 1]).max(), rp + 2.4, delta=0.05)
            self.assertAlmostEqual(np.ptp(V[:, 2]), 10, delta=0.01)

    def test_meme_pas_sur_les_quatre_poulies(self):
        self.assertAlmostEqual(TAU * 24 / 40, TAU * 9.6 / 16)
        pas, n = ip.courroie_pas((0, 0), 24, (92, 26), 9.6, TAU * 24 / 40)
        self.assertLess(abs(pas / (TAU * 24 / 40) - 1), 0.01)
        self.assertEqual(n, int(n))


class BrochesEtCapteurDeCouple(unittest.TestCase):
    def test_broches_chanfreinees_aux_deux_bouts(self):
        p = pieces(ip.rv)
        V = p['broche'].vertices                                              # broche 1 : sur le cercle de 60 mm, à l'angle 0
        d = np.hypot(V[:, 0] - 60, V[:, 1])
        self.assertAlmostEqual(d.max(), 3.0, delta=0.01)
        self.assertAlmostEqual(np.ptp(V[:, 2]), 30, delta=0.01)
        bouts = np.isclose(V[:, 2], V[:, 2].max()) | np.isclose(V[:, 2], V[:, 2].min())
        self.assertLess(d[bouts].max(), 2.7, 'arête vive au bout de la broche')

    def test_capteur_de_couple_a_rayons_et_jauges(self):
        p = pieces(ip.articulation_cobot)
        self.assertIn('capteur_couple_flexion', p)
        jauges = [n for n in p if n.startswith('capteur_couple_jauge')]
        self.assertEqual(len(jauges), 4)
        V = p['capteur_couple_flexion'].vertices
        r = np.hypot(V[:, 0], V[:, 1])
        self.assertAlmostEqual(r.max(), 40, delta=0.1); self.assertAlmostEqual(r.min(), 9, delta=0.1)
        # après la sortie du réducteur harmonique (ses vis descendent à z = −54,4), avant la bride du cobot
        self.assertLessEqual(V[:, 2].max(), -54.4)
        self.assertGreaterEqual(V[:, 2].min(), p['bride_sortie_2'].vertices[:, 2].max() - 0.01)
        for n in jauges:
            J = p[n].vertices
            self.assertGreaterEqual(J[:, 2].min(), V[:, 2].max() - 0.01)
            self.assertTrue((np.hypot(J[:, 0], J[:, 1]) < 30).all())


class HarmoniqueBlenderEtAtelier(unittest.TestCase):
    """Le réducteur harmonique est posé déformé dans Blender (reducteur_harmonique.py) et rejoué par l'atelier (meca.js, MECA.hd) :
    l'atelier retrouve la place au repos de chaque sommet avec les mêmes constantes (fibres neutres, billes)."""

    def constantes(self):
        import ast
        src = (Path(__file__).resolve().parent / 'blender' / 'reducteur_harmonique.py').read_text(encoding='utf-8')
        ns, voulues = {}, {'R_INT_FS', 'R_PIED_FS', 'FOND', 'RELIEF', 'JEU', 'GRAISSE', 'RN', 'RB', 'RBILLE', 'NBILLES', 'm', 'Zc', 'Zf', 'ZB'}
        for n in ast.parse(src).body:
            if isinstance(n, ast.Assign):
                noms = {e.id for t in n.targets for e in (t.elts if isinstance(t, ast.Tuple) else [t]) if isinstance(e, ast.Name)}
                if noms & voulues:
                    exec(compile(ast.Module([n], []), 'reducteur_harmonique.py', 'exec'), ns)
        js = (Path(__file__).resolve().parents[2] / 'src' / 'inspecteur' / 'meca.js').read_text(encoding='utf-8')
        return ns, js

    def test_memes_fibres_neutres_et_memes_billes(self):
        import re
        ns, js = self.constantes()
        rn = dict(re.findall(r'(\w+): ([\d.]+)', re.search(r'rn: \{([^}]*)\}', js).group(1)))
        self.assertEqual(set(rn), set(ns['RN']))
        for k, v in ns['RN'].items():
            self.assertAlmostEqual(float(rn[k]), v, places=6, msg=k)
        hd = re.search(r'rb: ([\d.]+), Dw: ([\d.]+), nb: (\d+)', js)
        self.assertAlmostEqual(float(hd.group(1)), ns['RB'], places=6)
        self.assertAlmostEqual(float(hd.group(2)), 2 * ns['RBILLE'], places=6)
        self.assertEqual(int(hd.group(3)), ns['NBILLES'])
        self.assertIn(f"N: {ns['Zf'] // (ns['Zc'] - ns['Zf'])}, d: {ns['m'] * (ns['Zc'] - ns['Zf']) / 2}", js)

    def test_denture_S_sans_interference(self):
        """Profil S (blender/denture_s.py, brevets HDS US 4 823 638 et US 7 694 607) : pendant le passage d'une dent de la couronne
        au grand axe, la flexspline déformée (anneau inextensible) ne pénètre jamais la couronne, garde au moins 0,05 mm de jeu
        entre flancs, engrène sur toute la hauteur au grand axe et passe au-dessus des têtes au petit axe. La graisse des creux
        ne touche pas la matière de sa roue."""
        sys.path.insert(0, str(Path(__file__).resolve().parent / 'blender'))
        import denture_s as ds
        ns, _ = self.constantes()
        m, Zc, Zf, jeu, fond, rel = ns['m'], ns['Zc'], ns['Zf'], ns['JEU'], ns['FOND'], ns['RELIEF']
        d, rn, R_INT = m * (Zc - Zf) / 2, ns['RN']['flexspline_dents'], ns['R_INT_FS']
        disque = lambda r: Polygon([[r * math.cos(t), r * math.sin(t)] for t in np.linspace(0, 2 * math.pi, 720, endpoint=False)])
        trou = Polygon(ds.profil(Zc, m, 'int', jeu=jeu, fond=fond, relief=rel))
        CS = disque(26.5).difference(trou)
        P = ds.profil(Zf, m, 'ext', jeu=jeu, fond=fond, relief=rel)
        self.assertAlmostEqual(ds.rayons(Zf, m, 'ext', fond=fond, relief=rel)[1], ns['R_PIED_FS'], 9)
        r0, t0 = np.hypot(*P.T), np.arctan2(P[:, 1], P[:, 0])
        tete_cs = ds.rayons(Zc, m, 'int', fond=fond, relief=rel)[0]
        for psi in np.linspace(0, 2 * math.pi / Zc, 5):
            x, y, _ = ds.onde(r0, t0 - psi / (Zf // (Zc - Zf)) - psi, d, rn)
            X, Y = x * math.cos(psi) - y * math.sin(psi), x * math.sin(psi) + y * math.cos(psi)
            FS = Polygon(np.c_[X, Y]).difference(disque(R_INT))
            self.assertLess(FS.intersection(CS).area, 1e-6, psi)
            self.assertGreater(FS.distance(CS), 0.05, psi)
            R, a = np.hypot(X, Y), np.arctan2(Y, X)
            pres = lambda c: R[np.abs(np.angle(np.exp(1j * (a - c)))) < 0.15].max()
            self.assertGreater(pres(psi) - tete_cs, 2 * m * (1 - rel) - 0.1, psi)        # en prise sur presque toute la hauteur
            self.assertLess(pres(psi + math.pi / 2), tete_cs - 0.05, psi)                 # dégagée au petit axe
        for cote, N, roue in (('int', Zc, CS), ('ext', Zf, Polygon(P))):
            G = ds.graisse(N, m, cote, ns['GRAISSE'], jeu=jeu, fond=fond)
            self.assertEqual(len(G), N)
            self.assertLess(sum(Polygon(g).intersection(roue).area for g in G), 1e-3, cote)


if __name__ == '__main__':
    unittest.main()

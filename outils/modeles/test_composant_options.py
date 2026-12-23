"""Tests des options de la fiche apprises du réducteur harmonique et de la vis à billes cannelée (blender/spec_composant.py,
blender/spec_extraits.py) : genres lus dans meca.js, denture S, graisse, anneau inextensible (rn), hélice, enveloppe de cercles,
échelle, motif hélicoïdal, exemplaires <nom>_2…, intégration à plusieurs groupes mobiles, état de surface.

    outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
"""
import copy
import math
import os
import sys
import tempfile
import unittest

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import denture_s as ds  # noqa: E402
import spec_composant as sc  # noqa: E402
import spec_extraits  # noqa: E402
from controler_composant import topologie  # noqa: E402
from test_composant_spec import MATS, fiche_min  # noqa: E402

MATS2 = MATS | {'graisse', 'graisse_sk2', 'alu'}


def triangles(F):
    return np.array([t for q in F for t in ([q] if len(q) == 3 else [(q[0], q[1], q[2]), (q[0], q[2], q[3])])])


def fiche(mod=None):
    d = fiche_min()
    if mod:
        mod(d)
    return sc.Fiche(d, MATS2)


def erreurs(mod):
    return ' | '.join(fiche(mod).erreurs)


class Genres(unittest.TestCase):
    def test_lus_dans_meca_js(self):
        """Échoue si la lecture de MECA_KIND ne trouve plus rien (le repli masquerait un changement de meca.js)."""
        self.assertNotEqual(sc.GENRES_ORIGINE, 'repli', 'MECA_KIND introuvable dans src/inspecteur/meca.js : mettre à jour genres_meca()')
        self.assertIn('cage', sc.GENRES)
        self.assertEqual(sc.GENRES[0], 'fixe')
        self.assertTrue(set(sc.GENRES_REPLI) <= set(sc.GENRES) | {'fixe'})

    def test_repli(self):
        with tempfile.TemporaryDirectory() as d:
            f = os.path.join(d, 'meca.js')
            with open(f, 'w', encoding='utf-8') as h:
                h.write('const AUTRE = { a: 1 };\n')
            self.assertEqual(sc.genres_meca(f), (sc.GENRES_REPLI, 'repli'))
            self.assertEqual(sc.genres_meca(os.path.join(d, 'absent.js'))[1], 'repli')
            with open(f, 'w', encoding='utf-8') as h:
                h.write("const MECA_KIND = {\n  x: { a: 'tourne', b: 'cage' },\n};\n")
            self.assertEqual(sc.genres_meca(f), (('fixe', 'cage', 'tourne'), f))


class DentureEtGraisse(unittest.TestCase):
    def setUp(self):
        self.f = fiche()

    def test_denture_s(self):
        c = self.f._contour({'denture_s': {'N': 60, 'm': 0.5, 'cote': 'ext', 'jeu': 0.02}}, 'c')
        self.assertEqual(c['type'], 'points')
        self.assertTrue(np.allclose(c['points'], ds.profil(60, 0.5, 'ext', jeu=0.02)))
        r = np.hypot(*np.asarray(c['points']).T)
        rt, rf = ds.rayons(60, 0.5, 'ext')
        self.assertAlmostEqual(r.max(), rt, delta=0.02)
        self.assertAlmostEqual(r.min(), rf, delta=0.02)
        with self.assertRaises(sc.ErreurFiche):
            self.f._contour({'denture_s': {'N': 60, 'm': 0.5, 'cote': 'dehors'}}, 'c')
        self.f._contour({'denture_s': {'N': 60, 'm': 0.5, 'cote': 'int', 'niveau': 1}}, 'c')
        self.assertIn('clé inconnue « niveau »', ' | '.join(self.f.erreurs))

    def test_graisse_denture(self):
        g = self.f.forme({'graisse_denture': {'N': 62, 'm': 0.5, 'cote': 'int', 'niveau': 0.5, 'z': [0, 3]}}, 'g')
        self.assertEqual(g['type'], 'fusion')
        self.assertEqual(len(g['formes']), 62)
        self.assertTrue(all(x['type'] == 'prisme' and x['couches'][1]['z'] == 3 for x in g['formes']))
        P = np.concatenate([np.asarray(x['contours'][0]['points']) for x in g['formes']])
        rt, rf = ds.rayons(62, 0.5, 'int')
        self.assertLessEqual(np.hypot(*P.T).max(), rf + 1e-6)                   # au fond des creux de la couronne, pas au-delà
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme({'graisse_denture': {'N': 62, 'm': 0.5, 'cote': 'int', 'niveau': 0, 'z': [0, 3]}}, 'g')

    def test_graisse_sourcee(self):
        def graisse(ms, matiere='graisse'):
            def mod(d):
                p = copy.deepcopy(d['pieces'][0])
                p.update(nom='graisse_creux', matiere=matiere, matiere_source=ms, animation='fixe')
                d['pieces'].append(p)
            return mod
        for matiere in ('graisse', 'graisse_sk2'):
            self.assertIn('matiere_source.source obligatoire',
                          erreurs(graisse({'deduite': 'une pellicule régulière me paraît vraisemblable'}, matiere)), matiere)
            self.assertEqual(erreurs(graisse({'source': 'S1', 'ou': 'p. 1, lubrification'}, matiere)), '', matiere)


class Deformations(unittest.TestCase):
    def test_rn(self):
        def mod(d, rn='D / 2'):
            d['pieces'][0]['construction'].append({'deformer': {'d': 'ch', 'rn': rn}})
        f = fiche(mod)
        self.assertEqual(f.erreurs, [])
        self.assertEqual(f.pieces[0]['ops'][-1], {'op': 'deformer', 'd': 0.5, 'rn': 20})
        self.assertEqual(f.rn_pieces(), {'disque': 20})
        self.assertIn('rn > 0', erreurs(lambda d: mod(d, '0 * D')))


class Formes(unittest.TestCase):
    def setUp(self):
        self.f = fiche()

    def test_helice_fermee(self):
        for pas in (20, -20):
            with self.subTest(pas=pas):
                h = self.f.forme({'helice': {'r': 'D / 4', 'pas': pas, 'z': [0, 60], 'r_section': 1.5}}, 'h')
                self.assertEqual(h['type'], 'maillage')
                V, F = np.asarray(h['V']), triangles(h['F'])
                t = topologie(V, F)
                self.assertEqual((t['bord'], t['multiple'], t['incoherent'], t['corps']), (0, 0, 0, 1))
                L = 3 * math.hypot(2 * math.pi * 10, pas)                      # trois tours d'hélice de rayon 10
                self.assertLess(abs(t['volume'] / (math.pi * 1.5 ** 2 * L) - 1), 0.03)
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme({'helice': {'r': 1, 'pas': 20, 'z': [0, 60], 'r_section': 1.5}}, 'h')

    def test_tube_ferme(self):
        f = {'tube': {'chemin': [[0, 0, 0], [0, 0, 'D / 2'], ['D / 2', 0, 'D / 2'], ['D / 2', 'D / 2', 'D / 2']], 'r': 1, 'pli': 'D / 2 / 2 / 2'}}
        h = self.f.forme(f, 't')
        V, F = np.asarray(h['V']), triangles(h['F'])
        t = topologie(V, F)
        self.assertEqual((t['bord'], t['multiple'], t['incoherent'], t['corps']), (0, 0, 0, 1))
        L = 60 - 4 * 5 + 2 * 5 * math.pi / 2                                      # trois côtés de 20, deux coudes de rayon 5
        self.assertLess(abs(t['volume'] / (math.pi * L) - 1), 0.05)
        self.assertAlmostEqual(np.linalg.norm(V - [20, 20, 20], axis=1).min(), 0, delta=1e-9)
        f['tube']['pli'] = 'D'                                                     # plus grand que les côtés
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme(f, 't')

    def test_contour_repete(self):
        hexa = self.f._contour({'repete': {'motif': [['D / 2', 0, {'conge': 1}]], 'nombre': 6, 'depart': 90}}, 't')['points']
        R = self.f.cotes['D'] / 2
        self.assertLess(max(math.hypot(*p) for p in hexa), R)
        self.assertGreater(sc.aire(hexa), 0.98 * 1.5 * math.sqrt(3) * R * R)
        n = len(self.f.avertissements)
        enc = self.f._contour({'repete': {'motif': [{'arc': {'centre': [0, 0], 'rayon': 'D / 2', 'de': '-20 / 2', 'a': '20 / 2'}},
                                                    {'arc': {'centre': [0, 0], 'rayon': 'D', 'de': '20 / 2', 'a': '50 / 2'}}], 'nombre': 8}}, 't')['points']
        self.assertEqual({round(math.hypot(*p), 6) for p in enc}, {R, 2 * R})
        self.assertEqual(len(self.f.avertissements) - n, 5)                       # 8, 20 (trois fois) et 50, une fois chacun : jamais les points calculés

    def test_texte(self):
        h = self.f.forme({'texte': {'t': 'FANUC {D}', 'h': 2, 'z': [0, 1], 'centre': [0, 0], 'largeur': 'D / 2'}}, 't')
        P = np.concatenate([np.asarray(g['contours'][0]['points']) for g in h['formes']])
        self.assertEqual(len(h['formes']), 7)
        self.assertAlmostEqual(P[:, 1].max() - P[:, 1].min(), 2, delta=1e-9)
        self.assertAlmostEqual(P[:, 0].max(), -P[:, 0].min(), delta=1e-9)
        self.assertAlmostEqual(P[:, 0].max(), 10, delta=1e-9)
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme({'texte': {'t': chr(0x4e2d), 'h': 2, 'z': [0, 1]}}, 't')

    def test_texte_gras(self):
        surface = lambda gras: sum(sc.aire(np.asarray(g['contours'][0]['points'])) - sum(sc.aire(np.asarray(c['points'])) for c in g['contours'][1:])
                                   for g in self.f.forme({'texte': {'t': 'FANUC', 'h': 7, 'z': [0, 1], **gras}}, 't')['formes'])
        self.assertGreater(surface({'gras': True}), 1.35 * surface({}))                                          # le trait épaissit
        y = [p[1] for g in self.f.forme({'texte': {'t': 'HI', 'h': 2, 'z': [0, 1], 'place': [0, 0], 'gras': True}}, 't')['formes'] for p in g['contours'][0]['points']]
        self.assertAlmostEqual(min(y), 0, delta=0.01)                                                            # pas la hauteur
        self.assertAlmostEqual(max(y), 2, delta=0.01)

    def test_texte_en_arc_et_sur_cylindre(self):
        pts = lambda h: np.concatenate([np.c_[np.asarray(g['contours'][0]['points']), np.zeros(len(g['contours'][0]['points'])), np.ones(len(g['contours'][0]['points']))]
                                        @ (np.eye(4) if g['M'] is None else np.asarray(g['M'])).T for g in h['formes']])
        aire = lambda g: sum(sc.aire(np.asarray(c['points'])) for c in g['contours'][:1])
        plat = self.f.forme({'texte': {'t': 'HI', 'h': 2, 'z': [0, 1], 'centre': [0, 0]}}, 't')
        arc = self.f.forme({'texte': {'t': 'HI', 'h': 2, 'z': [0, 1], 'centre': [0, 0], 'arc': 'D'}}, 't')
        P, D = pts(arc), self.f.cotes['D']
        r = np.hypot(P[:, 0], P[:, 1])
        self.assertAlmostEqual(r.min(), D - 1, delta=1e-9)
        self.assertAlmostEqual(r.max(), D + 1, delta=1e-9)
        for a, b in zip(plat['formes'], arc['formes']):                          # même sens de contour : les faces ne se retournent pas
            self.assertGreater(aire(a) * aire(b), 0)
        cyl = self.f.forme({'texte': {'t': 'HI', 'h': 2, 'z': [0, 1], 'centre': [0, 5], 'cylindre': 'D'}}, 't')
        P = pts(cyl)
        self.assertAlmostEqual(P[:, 2].min(), 4, delta=1e-9)                     # haut des lettres vers +z
        self.assertAlmostEqual(P[:, 2].max(), 6, delta=1e-9)
        self.assertAlmostEqual(P[:, 1].max(), -P[:, 1].min(), delta=0.05)
        r = np.hypot(P[:, 0], P[:, 1])
        self.assertTrue((r >= D - 1e-9).all() and (r < D + 0.1).all())           # chaque lettre est tangente au cylindre
        for g in cyl['formes']:
            self.assertAlmostEqual(np.linalg.det(np.asarray(g['M'])[:3, :3]), 1, delta=1e-9)

    def test_police(self):
        self.assertEqual(set(sc.LETTRES), set(sc.LETTRES_GRAS))
        for c, carac in [*sc.LETTRES.items(), *sc.LETTRES_GRAS.items()]:
            self.assertGreater(carac['l'], 0, c)                                  # chasse
            for lettre in carac['c']:
                with self.subTest(c):
                    self.assertGreater(sc.aire(lettre[0]), 0)                     # contour extérieur dans le sens direct
                    self.assertEqual([x for q in lettre for x in sc.auto_intersections(q)], [])
                    x, y = np.asarray(lettre[0]).T
                    for q in lettre[1:]:
                        u, v = np.asarray(q).T
                        self.assertTrue(x.min() < u.min() and u.max() < x.max() and y.min() < v.min() and v.max() < y.max())

    def ferme(self, h):
        """Chaque arête orientée du maillage a sa réciproque, une seule fois ; volume positif."""
        aretes = {}
        for f in h['F']:
            f = list(f)
            for a, b in zip(f, f[1:] + f[:1]):
                aretes[(a, b)] = aretes.get((a, b), 0) + 1
        self.assertTrue(all(n == 1 and aretes.get((b, a)) == 1 for (a, b), n in aretes.items()))
        V = np.asarray(h['V'])
        self.assertGreater(sum(np.dot(V[f[0]], np.cross(V[f[i]], V[f[i + 1]])) for f in h['F'] for i in range(1, len(f) - 1)), 0)
        return V

    def test_vis_filetee(self):
        V = self.ferme(self.f.forme({'filetage': {'d': 5, 'z': [0, 20], 'segments': 24}}, 'f'))
        r = np.hypot(V[:, 0], V[:, 1])
        self.assertAlmostEqual(r.max(), 2.5, delta=0.02)                          # ISO 68-1 : d, puis d3 = d − 1,2269 P au fond du filet (P = 0,8)
        self.assertAlmostEqual(r[(V[:, 2] > 4) & (V[:, 2] < 16)].min(), 2.5 - 0.6134 * 0.8, delta=0.03)
        for norme in ('vis_iso4762', 'vis_iso7045'):
            self.f.forme({'vis': {'norme': norme, 'd': 3, 'L': 10, 'filet': True}}, 'v')

    def test_bobine(self):
        V = self.ferme(self.f.forme({'bobine': {'x': [10, 20], 'y': 3, 'z': [-15, 15], 'r': 1, 'epaisseur': [[10, 2], [20, 3]], 'd_fil': 0.5, 'fil': True}}, 'b'))
        self.assertGreaterEqual(V[:, 0].min(), 10 - 0.3)
        self.assertLessEqual(np.abs(V[:, 1]).max(), 3 + 3 + 0.5)

    def test_graisse_irreguliere(self):
        base = {'N': 62, 'm': 0.5, 'cote': 'int', 'niveau': 0.5, 'z': [0, 3]}
        a = self.ferme(self.f.forme({'graisse_denture': {**base, 'irregulier': 0.7}}, 'g'))
        b = self.ferme(self.f.forme({'graisse_denture': {**base, 'irregulier': 0.7, 'graine': 2}}, 'g'))
        self.assertEqual(a.shape, b.shape)
        self.assertGreater(np.abs(a - b).max(), 0.01)                             # une graine, un étalement ; la même graine redonne le même
        self.assertTrue(np.array_equal(a, np.asarray(self.f.forme({'graisse_denture': {**base, 'irregulier': 0.7}}, 'g')['V'])))
        V = self.ferme(self.f.forme({'graisse_anneau': {'R': 20, 'l': 1.5, 'z': [0, -1], 'creux': 0.7}}, 'g'))
        self.assertLessEqual(V[:, 2].max(), 0)
        self.assertGreater(np.ptp(V[:, 2]), 0.7)

    def test_entoure(self):
        c = self.f._contour({'entoure': {'cercles': [[0, 0, 24], [92, -26, 9.6]]}}, 'c')
        P = np.asarray(c['points'])
        self.assertAlmostEqual(P[:, 0].min(), -24, delta=1e-6)
        self.assertAlmostEqual(P[:, 0].max(), 101.6, delta=1e-3)
        aire = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
        self.assertGreater(aire, 0)                                                # sens direct
        with self.assertRaises(sc.ErreurFiche):
            self.f._contour({'entoure': {'cercles': [[0, 0, 24]]}}, 'c')

    def test_crantee(self):
        # courroie GT 5 mm sur pignons de 40 et 16 dents (Gates 355-5MGT) : dents posées le long de la ligne primitive
        D, d, ht, pld = 2.506 * 25.4, 1.003 * 25.4, 1.93, 0.5715
        K = 355 - 1.57 * (D + d)
        C = (K + math.sqrt(K * K - 2 * (D - d) ** 2)) / 4
        cer = [[0, 0, D / 2], [C, 0, d / 2]]
        dent = [[-2.5, 0], [-1.95, 0, {'conge': 0.3}], [-1.48, ht, {'conge': 0.6}], [1.48, ht, {'conge': 0.6}],
                [1.95, 0, {'conge': 0.3}], [2.5, 0]]
        M, L = sc.chemin_courroie(cer)
        self.assertAlmostEqual(L / 71, 5, delta=0.005)                             # formule 2 de Gates : 71 dents au pas de 5
        P = np.asarray(self.f._contour({'crantee': {'cercles': cer, 'dents': 71, 'profil': dent, 'decalage': pld, 'angle': 180,
                                                    'pas': 5}}, 'c')['points'])
        r = np.hypot(P[:, 0], P[:, 1])
        gauche = P[:, 0] < -10                                                     # arc enroulé sur le grand pignon
        self.assertAlmostEqual(r[gauche].max(), D / 2 - pld, delta=1e-6)          # fond plat de la courroie
        self.assertAlmostEqual(r[gauche].min(), D / 2 - pld - ht, delta=1e-6)     # sommet des dents
        self.assertEqual(sc.recoupements(P), [])
        # pignon 1 : 16 creux calés sur les dents de la courroie (chaque sommet de dent tombe au fond d'un creux)
        Q = np.asarray(self.f._contour({'crantee': {'cercles': cer, 'dents': 71, 'profil': dent, 'decalage': pld, 'angle': 180,
                                                    'poulie': 1}}, 'c')['points'])
        rq = np.hypot(Q[:, 0] - C, Q[:, 1])
        self.assertAlmostEqual(rq.max(), d / 2 - pld, delta=1e-6)
        fond = np.degrees(np.arctan2(Q[:, 1], Q[:, 0] - C))[np.abs(rq - (d / 2 - pld - ht)) < 1e-6]
        dents = P[np.abs(np.hypot(P[:, 0] - C, P[:, 1]) - (d / 2 - pld - ht)) < 1e-6]
        for a in np.degrees(np.arctan2(dents[:, 1], dents[:, 0] - C)):
            self.assertLess(np.abs((fond - a + 180) % 360 - 180).min(), 0.05)        # pas du pignon ≈ pas de la courroie (0,02 %)
        with self.assertRaises(sc.ErreurFiche):                                    # 70 dents : le pas ne tombe plus sur 5
            self.f._contour({'crantee': {'cercles': cer, 'dents': 70, 'profil': dent, 'decalage': pld, 'angle': 180, 'pas': 5}}, 'c')
        with self.assertRaises(sc.ErreurFiche):                                    # dent de référence hors de l'arc enroulé
            self.f._contour({'crantee': {'cercles': cer, 'dents': 71, 'profil': dent, 'decalage': pld, 'angle': 0}}, 'c')

    def test_echelle_et_motif_helicoidal(self):
        t = self.f.forme({'transformer': {'forme': {'sphere': {'r': 1}}, 'echelle': [2, 1, 0.5], 'translation': [0, 0, 5]}}, 't')
        V = sc.appliquer(t['M'], [[1, 1, 1]])
        self.assertTrue(np.allclose(V[0], (2, 1, 5.5)))
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme({'transformer': {'forme': {'sphere': {'r': 1}}, 'echelle': [-1, 1, 1]}}, 't')
        m = self.f.forme({'motif': {'forme': {'sphere': {'r': 1}}, 'nombre': 5, 'rayon': 10, 'pas': 18, 'dz': 1}}, 'm')
        z = [sc.appliquer(x['M'], [[0, 0, 0]])[0][2] for x in m['formes']]
        self.assertTrue(np.allclose(z, [0, 1, 2, 3, 4]))

    def test_motif_sur_onde(self):
        """Billes du roulement souple : centres sur l'anneau ovalisé (fibre neutre rn = rayon des billes), comme meca.js."""
        m = self.f.forme({'motif': {'forme': {'sphere': {'r': 1}}, 'nombre': 4, 'rayon': 20, 'onde': {'d': 0.8, 'rn': 20}}}, 'm')
        C = np.array([sc.appliquer(x['M'], [[0, 0, 0]])[0] for x in m['formes']])
        self.assertTrue(np.allclose(C[:, :2], [[20.8, 0], [0, 19.2], [-20.8, 0], [0, -19.2]], atol=1e-9))
        m = self.f.forme({'motif': {'forme': {'sphere': {'r': 1}}, 'nombre': 1, 'rayon': 20, 'depart': 45, 'onde': {'d': 0.8, 'rn': 20}}}, 'm')
        x, y, _ = sc.appliquer(m['formes'][0]['M'], [[0, 0, 0]])[0]
        c = math.sqrt(0.5)
        self.assertAlmostEqual(x, 20 * c + 0.4 * c)          # au petit rayon moyen, la matière a glissé de −d/2 le long de l'anneau
        self.assertAlmostEqual(y, 20 * c - 0.4 * c)
        m = self.f.forme({'motif': {'forme': {'sphere': {'r': 1}}, 'nombre': 2, 'rayon': 10, 'onde': {'d': 1}}}, 'm')
        C = np.array([sc.appliquer(x['M'], [[0, 0, 0]])[0] for x in m['formes']])
        self.assertTrue(np.allclose(C[:, :2], [[11, 0], [-11, 0]]))          # sans rn : radial seul
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme({'motif': {'forme': {'sphere': {'r': 1}}, 'nombre': 2, 'rayon': 10, 'onde': {'d': 1, 'rn': 0}}}, 'm')


class Exemplaires(unittest.TestCase):
    @staticmethod
    def mod(d):
        d['groupes'].append({'nom': 'essai_autre', 'parent': 'essai', 'role': 'autre place'})
        d['pieces'][0]['exemplaires'] = [{'translation': [0, 0, 'H']}, {'groupe': 'essai_autre', 'rotation': [{'axe': 'z', 'angle': 90}]}]

    def test_noms_et_groupes(self):
        f = fiche(self.mod)
        self.assertEqual(f.erreurs, [])
        self.assertEqual(f.noms_pieces, ['disque'])
        self.assertEqual(f.noms_objets, ['disque', 'disque_2', 'disque_3'])
        o = {x['nom']: x for x in f.objets()}
        self.assertEqual((o['disque_2']['groupe'], o['disque_3']['groupe'], o['disque_3']['base']), ('essai', 'essai_autre', 'disque'))
        self.assertTrue(np.allclose(sc.appliquer(f.pieces[0]['exemplaires'][0]['M'], [[0, 0, 0]])[0], (0, 0, 10)))
        self.assertEqual(set(f.eclate_mm()), {'disque', 'disque_2', 'disque_3'})

    def test_refus(self):
        def groupe_inconnu(d):
            d['pieces'][0]['exemplaires'] = [{'groupe': 'nulle_part'}]
        self.assertIn('groupe « nulle_part » inconnu', erreurs(groupe_inconnu))

        def collision(d):
            p = copy.deepcopy(d['pieces'][0])
            p['nom'] = 'disque_bis'
            d['pieces'].append(p)
            d['pieces'][0]['exemplaires'] = [{}]
            d['groupes'].append({'nom': 'disque_2', 'parent': 'essai', 'role': 'r'})
        self.assertIn('déjà le nom', erreurs(collision))

    def test_matiere_propre_et_masse_exclue(self):
        """Une copie peut avoir sa matière (aimants nord / sud) ; controle.masse.exclure retire des pièces de la masse."""
        def mod(d):
            d['pieces'][0]['exemplaires'] = [{'translation': [0, 0, 'H'], 'matiere': 'alu'}, {'rotation': [{'axe': 'z', 'angle': 90}]}]
            d['controle'] = {'masse': {'attendu': 1, 'tol': 0.5, 'masses_volumiques': {'acier': 7.85}, 'exclure': ['disque']}}
        f = fiche(mod)
        self.assertEqual(f.erreurs, [])
        o = {x['nom']: x['matiere'] for x in f.objets()}
        self.assertEqual(o, {'disque': 'acier', 'disque_2': 'alu', 'disque_3': 'acier'})
        self.assertEqual(f.controle['masse']['exclure'], ['disque'])

        def inconnues(d):
            d['pieces'][0]['exemplaires'] = [{'matiere': 'beton'}]
            d['controle'] = {'masse': {'attendu': 1, 'tol': 0.5, 'masses_volumiques': {}, 'exclure': ['nulle']}}
        e = erreurs(inconnues)
        self.assertIn('matière « beton » inconnue', e)
        self.assertIn('pièce « nulle » inconnue', e)


class Integration(unittest.TestCase):
    @staticmethod
    def mod(d):
        Exemplaires.mod(d)
        d['integration'] = {'mobiles': {'tourne': ['essai'], 'autre': ['essai_autre']}, 'pivots': {'autre': [92, '-D', 0]},
                            'absentes': ['disque_3'], 'meca': {'d': 0.8, 'cone': [3, 'H']}}
        d['pieces'][0]['construction'].append({'deformer': {'d': 'ch', 'rn': 'D / 2'}})

    def test_validation(self):
        f = fiche(self.mod)
        self.assertEqual(f.erreurs, [])
        self.assertEqual(f.integration['pivots'], {'autre': [92, -40, 0]})
        self.assertEqual(f.integration['meca'], {'d': 0.8, 'cone': [3, 10]})
        self.assertNotIn('appui', f.integration)

        def appui(d):   # face de montage d'un moteur (z de la bride), lue par integrer_composant.py
            self.mod(d)
            d['integration']['appui'] = '-D / 2'
        self.assertEqual(fiche(appui).integration['appui'], -20)

        def faux(d):
            self.mod(d)
            d['integration']['pivots'] = {'moteur': [0, 0, 0]}
            d['integration']['absentes'] = ['disque_9']
            d['integration']['meca'] = {'rn': 3}
            d['integration']['tourne'] = ['essai']
        e = erreurs(faux)
        for m in ('n’est pas un groupe mobile', 'pièce « disque_9 » inconnue', 'se déduit de la fiche', '« tourne » ou « mobiles »'):
            self.assertIn(m, e)

    def test_extraits(self):
        md = spec_extraits.extraits(fiche(self.mod), None, RACINE, None)
        self.assertIn("'essai': ('essai_disque_entier.glb', {'tourne': ('essai',), 'autre': ('essai_autre',)}, (), (), {}),", md)
        self.assertIn("'essai': ('disque_3',),", md)
        self.assertIn("'essai': {'autre': (92, -40, 0)},", md)
        self.assertIn("essai: { d: 0.8, cone: [3, 10], rn: { disque: 20 } },", md)
        self.assertIn("ORG_NOEUDS = new Set([", md)
        self.assertIn("'essai']);", md)

    def test_etat_de_surface(self):
        def mod(d):
            p = copy.deepcopy(d['pieces'][0])
            p.update(nom='joint', matiere='graisse')
            d['pieces'].append(p)
        es = spec_extraits.etat_de_surface(fiche(mod), RACINE)
        self.assertIsNotNone(es, 'ORG_GRAIN / ORG_NOEUDS introuvables dans src/app/09_scene.js : mettre à jour etat_de_surface()')
        self.assertIn(('acier', 'tourne'), es['avec'])
        self.assertEqual(es['sans'], ['graisse'])
        self.assertIn('rectifie', es['types'])
        self.assertEqual(es['inconnues'], [])
        self.assertIn('hd', es['noeuds'])



def _blender():
    try:
        from cuisson import blender
        return blender()
    except Exception:
        return None


@unittest.skipUnless(_blender(), 'Blender absent : construction non testée')
class ConstructionBlender(unittest.TestCase):
    """Disque creusé d'une gorge hélicoïdale et de deux rainures qui la croisent (un booléen par outil), copié en exemplaires
    dans deux groupes : pièces fermées, gorge creusée, copies nommées <nom>_2 et <nom>_3, contrôle OK."""

    def test_helice_et_exemplaires(self):
        import contextlib
        import io
        import json
        import controler_composant as cc
        import faire_composant as fc

        def mod(d):
            Exemplaires.mod(d)
            d['pieces'][0]['construction'][1]['percer'] += [
                {'helice': {'r': 'D / 2', 'pas': 'H', 'z': [0, 'H'], 'r_section': 'dt / 2', 'segments': 48, 'segments_section': 12}},
                {'motif': {'forme': {'cylindre': {'r': 'dt / 2 / 2', 'z': [0, 'H'], 'segments': 24}}, 'nombre': 2, 'rayon': 'D / 2'}}]
            d['pieces'][0]['exemplaires'][0]['translation'] = [0, 0, '2 * H']
            d['pieces'][0]['exemplaires'][1]['translation'] = [0, 0, '2 * 2 * H']
        with tempfile.TemporaryDirectory() as t:
            d = fiche_min()
            mod(d)
            chemin = os.path.join(t, 'essai.json')
            with open(chemin, 'w', encoding='utf-8') as h:
                json.dump(d, h)
            sortie = os.path.join(t, 'sortie')
            with contextlib.redirect_stdout(io.StringIO()) as journal:
                code = fc.faire(chemin, sortie)
            self.assertEqual(code, 0, journal.getvalue())
            g = cc.lire_glb(os.path.join(sortie, 'essai_disque_entier.glb'))
            self.assertEqual(sorted(g['pieces']), ['disque', 'disque_2', 'disque_3'])
            self.assertEqual(g['pieces']['disque_3']['parent'], 'essai_autre')
            V = {n: g['pieces'][n]['V'] for n in g['pieces']}
            self.assertAlmostEqual(V['disque_2'][:, 2].min() - V['disque'][:, 2].min(), 20, delta=1e-3)
            t_ = cc.topologie(V['disque'], g['pieces']['disque']['F'])
            self.assertEqual((t_['bord'], t_['incoherent'], t_['corps']), (0, 0, 1))
            plein = math.pi * (20 ** 2 - 6 ** 2) * 10
            self.assertLess(t_['volume'], plein - 0.5 * math.pi * 2.25 ** 2 * 10 - 100)        # trou, gorge et rainures creusés
            with open(os.path.join(sortie, 'essai_disque.json'), encoding='utf-8') as h:
                self.assertEqual(list(json.load(h)['pieces']), ['disque'])                     # rôles : la pièce d'origine
            with open(os.path.join(sortie, 'essai_disque_construction.json'), encoding='utf-8') as h:
                j = json.load(h)['pieces']['disque']
            self.assertEqual(j['exemplaires'], ['disque_2', 'disque_3'])
            self.assertEqual(sum(1 for e in j['booleens'] if e['op'] == 'percer'), 3)           # un booléen par outil


if __name__ == '__main__':
    unittest.main()

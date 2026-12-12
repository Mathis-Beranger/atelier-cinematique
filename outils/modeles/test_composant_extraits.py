"""Tests des extraits d'intégration (blender/spec_extraits.py) et, si Blender est installé, construction complète d'une petite fiche.

    outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
"""
import contextlib
import io
import json
import math
import os
import re
import sys
import tempfile
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import spec_composant as sc  # noqa: E402
import spec_extraits  # noqa: E402
from test_composant_spec import fiche_min  # noqa: E402

RU66 = os.path.join(ICI, 'specs', 'roulement_rouleaux_croises_thk_ru66.json')


def table_matieres():
    from interieurs_proceduraux import MAT
    return MAT


class Extraits(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.f = sc.charger(RU66, table_matieres())
        cls.md = spec_extraits.extraits(cls.f, None, RACINE, None)

    def test_tables_python(self):
        self.assertIn("'ru66': 'roulement_rouleaux_croises_thk_ru66_entier',", self.md)
        self.assertIn("'ru66': ('roulement_rouleaux_croises_thk_ru66_entier.glb', {'tourne': ('ru66_bague_int',)}, ('bague_exterieure',), (), {}),",
                      self.md)
        self.assertIn("'ru66': (9, 12),", self.md)

    def test_tables_js(self):
        self.assertIn("ru66: { bague_interieure: 'out', rouleaux: 'half', cales: 'half' },", self.md)
        self.assertIn("ru66: { N: 1, sens: 'meme' },", self.md)
        self.assertIn("ORG_NOEUDS = new Set(['servo', 'hd', 'rv', 'vis', 'bloc', 'fha', 'piles', 'plaque', 'frein', 'ru66']);", self.md)
        self.assertIn('- `caoutchouc` : moule', self.md)
        self.assertIn('- `polyamide` : moule', self.md)
        self.assertNotIn('**sans finition**', self.md)
        self.assertIn("bague_exterieure: 'ru_bague_ext'", self.md)
        self.assertIn("ru66: { u: 10, bague_exterieure: [-1.2], bague_interieure: [1.2], rouleaux: [0, 0.25]", self.md)
        self.assertIn("re: /^(rouleaux|cales)$/", self.md)

    def test_textes_resolus(self):
        self.assertIn('0,736 kN·m', self.md)                                       # {C0 * dp / 2000} évalué, virgule décimale
        self.assertIn('8 × φ4,5, lamage φ8 × 4,4', self.md)
        bloc = self.md.split('```js', 1)[1].split('```', 1)[0]
        self.assertIsNone(re.search(r'\{[A-Za-z_][^{}]*\}', bloc.replace('{ ', '').replace(' }', '')))

    def test_reperes(self):
        for f, ligne, _ in spec_extraits.reperes(RACINE):
            with self.subTest(f):
                if os.path.exists(os.path.join(RACINE, f)):
                    self.assertIsNotNone(ligne, f'{f} : repère introuvable (le code a changé : mettre à jour REPERES)')

    def test_js_echappe(self):
        self.assertEqual(spec_extraits.js("l'axe \\ x\ny"), "'l\\'axe \\\\ x y'")


def _blender():
    try:
        from cuisson import blender
        return blender()
    except Exception:
        return None


@unittest.skipUnless(_blender(), 'Blender absent : construction non testée')
class ConstructionBlender(unittest.TestCase):
    """Fiche minimale (disque chanfreiné percé) construite dans Blender puis contrôlée : verdict OK attendu."""

    def test_construire(self):
        import faire_composant as fc
        import controler_composant as cc
        with tempfile.TemporaryDirectory() as t:
            chemin = os.path.join(t, 'essai.json')
            with open(chemin, 'w', encoding='utf-8') as h:
                json.dump(fiche_min(), h)
            sortie = os.path.join(t, 'sortie')
            with contextlib.redirect_stdout(io.StringIO()) as journal:
                code = fc.faire(chemin, sortie)
            self.assertEqual(code, 0, journal.getvalue())
            glb = os.path.join(sortie, 'essai_disque_entier.glb')
            g = cc.lire_glb(glb)
            self.assertEqual(list(g['pieces']), ['disque'])
            t_ = cc.topologie(g['pieces']['disque']['V'], g['pieces']['disque']['F'])
            self.assertEqual((t_['bord'], t_['incoherent'], t_['corps']), (0, 0, 1))
            plein = math.pi * (20 ** 2 - 6 ** 2) * 10
            trou = math.pi * 2.25 ** 2 * 10
            chanfreins = 2 * 0.125 * 2 * math.pi * (20 - 0.5 / 3)
            self.assertLess(t_['volume'], plein - 0.9 * trou)                                    # le trou φ4,5 est percé
            self.assertAlmostEqual(t_['volume'], plein - trou - chanfreins, delta=0.01 * plein)  # cercles en polygones (corde 0,02)
            with open(os.path.join(sortie, 'essai_disque.json'), encoding='utf-8') as h:
                roles = json.load(h)
            self.assertEqual(roles['pieces'], {'disque': 'disque φ40 × 10'})
            self.assertEqual(roles['animation'], {'disque': 'out'})
            self.assertTrue(os.path.exists(os.path.join(sortie, 'essai_disque_controle.md')))
            self.assertTrue(os.path.exists(os.path.join(sortie, 'essai_disque_integration.md')))


if __name__ == '__main__':
    unittest.main()

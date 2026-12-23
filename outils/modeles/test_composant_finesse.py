"""Tests des deux finesses d'une fiche de composant (1 = fichier autonome, 2 = site) : écart de corde, segments écrits dans la
fiche, budgets par finesse, dossiers de sortie de faire_composant.py.

    outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
"""
import math
import os
import sys
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import spec_composant as sc  # noqa: E402
from test_composant_spec import MATS, fiche_min  # noqa: E402


def segments(f):
    return f.pieces[0]['ops'][0]['forme']['segments']


class Finesse(unittest.TestCase):
    def test_corde_et_segments_auto(self):
        f1, f2 = sc.Fiche(fiche_min(), MATS), sc.Fiche(fiche_min(), MATS, finesse=2)
        self.assertEqual((f1.erreurs, f2.erreurs), ([], []))
        self.assertAlmostEqual(f1.corde, sc.CORDE)
        self.assertAlmostEqual(f2.corde, sc.CORDE / 4)                 # segments doublés : écart de corde ÷ 4
        self.assertAlmostEqual(segments(f2) / segments(f1), 2, delta=0.1)
        r = fiche_min()['cotes']['D']['valeur'] / 2
        for f in (f1, f2):                                             # écart de corde réel ≤ consigne
            self.assertLessEqual(r * (1 - math.cos(math.pi / segments(f))), f.corde + 1e-12)

    def test_corde_site_de_la_fiche(self):
        d = fiche_min()
        d['budget'] = {'corde': 0.03, 'site': {'corde': 0.006}}
        self.assertAlmostEqual(sc.Fiche(d, MATS).corde, 0.03)
        self.assertAlmostEqual(sc.Fiche(d, MATS, finesse=2).corde, 0.006)

    def test_segments_ecrits_doubles(self):
        d = fiche_min()
        d['pieces'][0]['construction'][0]['revolution']['segments'] = 48
        trou = d['pieces'][0]['construction'][1]['percer'][0]['trou']
        trou['segments'] = 12
        f1, f2 = sc.Fiche(d, MATS), sc.Fiche(d, MATS, finesse=2)
        self.assertEqual((segments(f1), segments(f2)), (48, 96))
        self.assertEqual(f2.pieces[0]['ops'][1]['formes'][0]['segments'], 24)

    def test_cotes_minimum_du_site(self):
        """budget.site.mini : au site, aucun cercle n'a moins de côtés ; le fichier autonome et les formes voulues (hexagone) ne changent pas."""
        def fiche(construction, mini=32):
            d = fiche_min(); d['budget'] = {'site': {'mini': mini}}; d['pieces'][0]['construction'] = construction; return d
        rev = [{'revolution': {'profil': [[0, 0], ['R', 0], ['R', 'H'], [0, 'H']], 'segments': 12}}]
        self.assertEqual([segments(sc.Fiche(fiche(rev), MATS, finesse=f)) for f in (1, 2)], [12, 32])
        self.assertEqual(segments(sc.Fiche(fiche(rev, 0), MATS, finesse=2)), 24)
        prisme = lambda n: [{'prisme': {'contours': [{'cercle': {'r': 'R', 'n': n}}], 'couches': [{'z': 0}, {'z': 'H'}]}}]
        self.assertEqual([len(sc.Fiche(fiche(prisme(n)), MATS, finesse=2).pieces[0]['ops'][0]['forme']['contours'][0]['points']) for n in (6, 12)], [6, 32])

    def test_cercle_forme_garde(self):
        """Un cercle de moins de N_FORME côtés (carré, hexagone) est une forme voulue : gardé tel quel à la finesse 2."""
        def prisme(n):
            d = fiche_min()
            d['pieces'][0]['construction'] = [{'prisme': {'contours': [{'cercle': {'r': 'R', 'n': n}}], 'couches': [{'z': 0}, {'z': 'H'}]}}]
            return len(sc.Fiche(d, MATS, finesse=2).pieces[0]['ops'][0]['forme']['contours'][0]['points'])
        self.assertEqual(prisme(6), 6)
        self.assertEqual(prisme(24), 48)

    def test_budgets_par_finesse(self):
        d = fiche_min()
        d['budget'] = {'triangles': 1000, 'piece': 800, 'pieces': {'disque': 900}}
        f1, f2 = sc.Fiche(d, MATS), sc.Fiche(d, MATS, finesse=2)
        self.assertEqual((f1.budget_total, f1.budget_de('disque')), (1000, 900))
        self.assertEqual((f2.budget_total, f2.budget_piece, f2.budget_de('disque')), (4000, 3200, 3600))   # × 4 par défaut
        d['budget']['site'] = {'triangles': 2500, 'pieces': {'disque': 2400}}
        f2 = sc.Fiche(d, MATS, finesse=2)
        self.assertEqual((f2.budget_total, f2.budget_de('disque')), (2500, 2400))
        self.assertEqual(sc.Fiche(d, MATS).budget_total, 1000)

    def test_refus(self):
        self.assertIn('finesse', ' '.join(sc.Fiche(fiche_min(), MATS, finesse=3).erreurs))
        d = fiche_min()
        d['budget'] = {'site': {'triangles': 10, 'pieces': {'inconnue': 5}}}
        self.assertIn('budget.site.pieces', ' '.join(sc.Fiche(d, MATS, finesse=2).erreurs))
        d['budget'] = {'site': {'trianglez': 10}}
        self.assertTrue(sc.Fiche(d, MATS).erreurs)

    def test_fiches_du_depot_aux_deux_finesses(self):
        import glob
        import controler_composant as cc
        MAT = cc.table_matieres()
        for p in sorted(glob.glob(os.path.join(ICI, 'specs', '*.json'))):
            with self.subTest(fiche=os.path.basename(p)):
                f1, f2 = sc.charger(p, MAT, strict=False), sc.charger(p, MAT, strict=False, finesse=2)
                self.assertEqual(f2.erreurs, [])
                self.assertLess(f2.corde, f1.corde)
                self.assertGreaterEqual(f2.budget_total, f1.budget_total)

    def test_dossiers_de_sortie(self):
        import faire_composant as fc
        self.assertEqual(os.path.basename(fc.SORTIES[1]), 'composants')
        self.assertEqual(os.path.basename(fc.SORTIES[2]), 'composants_site')
        self.assertEqual(fc.faire(os.path.join(ICI, 'specs', 'roulement_rouleaux_croises_thk_ru66.json'), valider=True, finesse=2), 0)


if __name__ == '__main__':
    unittest.main()

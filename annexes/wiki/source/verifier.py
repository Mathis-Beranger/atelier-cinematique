"""Vérifie toutes les pages du glossaire en une commande, comme outils/verifier.py pour l'atelier : pages à jour, tests dans Chromium, tests intégrés (?test).

    py -3.12 annexes/wiki/source/verifier.py            # tout
    py -3.12 annexes/wiki/source/verifier.py ros2       # une page
"""
import pathlib, sys, unittest

ICI = pathlib.Path(__file__).resolve().parent
if __name__ == '__main__':
    noms = sys.argv[1:]
    suite = unittest.TestSuite(unittest.defaultTestLoader.discover(str(ICI), f"test_{n.replace('-', '_')}.py") for n in noms) if noms else unittest.defaultTestLoader.discover(str(ICI), 'test_*.py')
    r = unittest.TextTestRunner(verbosity=1).run(suite)
    print(f"{'TOUT EST VERT' if r.wasSuccessful() and r.testsRun else 'ÉCHEC'} : {r.testsRun} tests, {len(r.skipped)} sautés")
    sys.exit(0 if r.wasSuccessful() and r.testsRun else 1)

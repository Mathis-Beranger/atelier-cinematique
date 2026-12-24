"""Vérifie les pages du glossaire en une commande, comme outils/verifier.py pour l'atelier : pages à jour, tests dans Chromium, tests intégrés (?test).

    py -3.12 annexes/wiki/source/verifier.py            # toutes les pages, trois à la fois
    py -3.12 annexes/wiki/source/verifier.py ros2       # une page
"""
import concurrent.futures, pathlib, subprocess, sys, unittest

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import construire


def une(nom):
    suite = unittest.defaultTestLoader.discover(str(ICI), f"test_{nom.replace('-', '_')}.py")
    r = unittest.TextTestRunner(verbosity=1).run(suite)
    bon = r.wasSuccessful() and r.testsRun > 0
    print(f"{nom} : {'TOUT EST VERT' if bon else 'ÉCHEC'}, {r.testsRun} tests, {len(r.skipped)} sautés")
    return bon


def toutes(noms):
    """Un processus par page : elles ne partagent rien. Trois à la fois, pour que les mesures de temps des pages restent justes."""
    lance = lambda n: subprocess.run([sys.executable, '-X', 'utf8', __file__, n], capture_output=True, text=True, encoding='utf-8')
    with concurrent.futures.ThreadPoolExecutor(3) as ex:
        R = list(ex.map(lance, noms))
    for nom, r in zip(noms, R):
        print(r.stdout.strip().splitlines()[-1] if r.stdout.strip() else nom + ' : ÉCHEC, rien de lancé')
        if r.returncode:
            print(r.stderr[-6000:])
    return not any(r.returncode for r in R)


if __name__ == '__main__':
    noms = sys.argv[1:]
    bon = une(noms[0]) if len(noms) == 1 else toutes(noms or list(construire.PAGES))
    print('TOUT EST VERT' if bon else 'ÉCHEC')
    sys.exit(0 if bon else 1)

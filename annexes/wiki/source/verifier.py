"""Vérifie les pages du glossaire en une commande, comme outils/verifier.py pour l'atelier : pages à jour, contrôles communs (pilote.py) et tests de chaque page dans Chromium.

    py -3.12 annexes/wiki/source/verifier.py                # toutes les pages
    py -3.12 annexes/wiki/source/verifier.py ros2           # une page
    py -3.12 annexes/wiki/source/verifier.py --logiciel     # sans carte graphique, comme l'intégration continue

Les tests sont répartis en lots, un processus par lot, quatre à la fois : ils ne partagent rien.
"""
import concurrent.futures, os, pathlib, re, subprocess, sys, unittest

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import construire

LOT, LENTS = 7, {'test_commun_sans_erreur_ni_reseau_ni_debordement'}      # tests par lot ; un test lent a son lot à lui


def lots(nom):
    module = 'test_' + nom.replace('-', '_')
    T = [t.id() for s in unittest.defaultTestLoader.loadTestsFromName(module) for t in s]
    seuls = [t for t in T if t.rsplit('.', 1)[1] in LENTS]
    autres = [t for t in T if t not in seuls]
    n = -(-len(autres) // LOT)
    return [[t] for t in seuls] + [autres[i::n] for i in range(n)]


def lance(lot):
    r = subprocess.run([sys.executable, '-X', 'utf8', '-m', 'unittest', *lot], cwd=ICI, capture_output=True, text=True, encoding='utf-8')
    fait, saute = re.search(r'Ran (\d+) test', r.stderr), re.search(r'skipped=(\d+)', r.stderr)
    return r.returncode == 0 and bool(fait), int(fait[1]) if fait else 0, int(saute[1]) if saute else 0, r.stderr


def main(args):
    if '--logiciel' in args:
        os.environ['WIKI_LOGICIEL'] = '1'
    noms = [a for a in args if not a.startswith('--')] or list(construire.PAGES)
    tout = True
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        en_cours = {nom: [ex.submit(lance, l) for l in lots(nom)] for nom in noms}
        for nom, F in en_cours.items():
            R = [f.result() for f in F]
            bon = all(r[0] for r in R); tout &= bon
            print(f"{nom} : {'TOUT EST VERT' if bon else 'ÉCHEC'}, {sum(r[1] for r in R)} tests, {sum(r[2] for r in R)} sautés", flush=True)
            for r in R:
                if not r[0]:
                    print(r[3][-5000:])
    print('TOUT EST VERT' if tout else 'ÉCHEC')
    return 0 if tout else 1


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main(sys.argv[1:]))

"""Publication (.github/workflows/publier.yml) : le remplacement du fichier hors ligne, joué avec un faux « gh » qui tient les fichiers d'une version dans un dossier.

Le vrai script du fichier YAML est lancé par bash (« bash -e », comme sur GitHub). À chaque commande, le faux note si le lien « télécharger » du README
(atelier_autonome.html) mène à un fichier. Sauté sans bash. Ce qui ne se voit que sur GitHub (droits, artefacts, mise en ligne) n'est pas essayé ici.

    outils/.venv/Scripts/python.exe -m unittest discover -s outils -p test_publier.py
"""
import os, re, shutil, subprocess, sys, tempfile, textwrap, unittest

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YAML = os.environ.get('PUBLIER_YML') or os.path.join(RACINE, '.github', 'workflows', 'publier.yml')      # PUBLIER_YML : une autre version du fichier, pour comparer
NOM = 'atelier_autonome.html'
FAUX_GH = r'''
import json, os, re, sys
A, D, PANNE = sys.argv[1:], os.environ['VERSION'], os.environ.get('PANNE', '')
def noter(quoi):
    with open(os.path.join(os.path.dirname(D), 'journal.txt'), 'a', encoding='utf-8') as f: f.write(f"{int(os.path.exists(os.path.join(D, 'atelier_autonome.html')))} {quoi}\n")
I = os.path.join(os.path.dirname(D), 'numeros.json')              # numéro d'un fichier : il le garde quand on le renomme, comme sur GitHub
def lire():
    with open(I, encoding='utf-8') as f: return json.load(f)
def ranger(N):
    with open(I, 'w', encoding='utf-8') as f: json.dump(N, f)
if not os.path.exists(I): ranger({str(k): n for k, n in enumerate(sorted(os.listdir(D)), 1)})
N = lire()
if A[:2] == ['release', 'view']:
    q = A[A.index('--jq') + 1]; m = re.search(r'name == "([^"]+)"', q)
    if not m: print('v1.0')
    elif os.path.exists(os.path.join(D, m[1])): print('https://api/assets/' + next(k for k, n in N.items() if n == m[1]))
    noter('view')
elif A[:2] == ['release', 'upload']:
    but = os.path.join(D, os.path.basename(A[3]))
    if os.path.exists(but): os.remove(but); N = {k: n for k, n in N.items() if n != os.path.basename(but)}; ranger(N)      # --clobber : l'ancien est effacé avant l'envoi
    noter('envoi en cours')
    if PANNE == 'envoi': sys.exit(1)
    with open(A[3], encoding='utf-8') as f, open(but, 'w', encoding='utf-8') as g: g.write(f.read())
    N[str(100 + len(N))] = os.path.basename(but); ranger(N); noter('envoi fini')
elif A[0] == 'api':
    k = A[3].rsplit('/', 1)[1]; src = os.path.join(D, N[k])
    if A[2] == 'DELETE': os.remove(src); del N[k]; ranger(N); noter('suppression'); sys.exit(0)
    nom = A[A.index('-f') + 1].split('=', 1)[1]
    if PANNE == 'renommage' and '.nouveau.' in src: noter('renommage refusé'); sys.exit(1)
    if os.path.exists(os.path.join(D, nom)): sys.exit('422 already_exists')
    os.rename(src, os.path.join(D, nom)); N[k] = nom; ranger(N); noter('renommé en ' + nom)
elif A[:2] == ['release', 'edit']: noter('notes')
else: sys.exit('commande inconnue : ' + ' '.join(A))
'''


def script():
    """Le bloc « run » de l'étape qui remplace le fichier."""
    with open(YAML, encoding='utf-8') as f: t = f.read()
    b = re.search(r'\n( +)run: \|\n((?:\1  .*\n|\n)+)', t[t.index('- name: Remplacer le fichier autonome'):] + '\n')
    return textwrap.dedent(b[2])


def bash():
    b = shutil.which('bash')
    try: return b if b and subprocess.run([b, '-c', 'echo oui'], capture_output=True, text=True, timeout=20).stdout.strip() == 'oui' else None
    except (OSError, subprocess.TimeoutExpired): return None


@unittest.skipUnless(bash(), 'pas de bash')
class Remplacement(unittest.TestCase):
    def jouer(self, fichiers, panne=''):
        """fichiers : ceux de la version avant (nom → contenu). Rend (code de sortie, fichiers après, journal [(lien vivant, commande)])."""
        with tempfile.TemporaryDirectory() as d:
            for n in ('version', 'travail', 'bin'): os.mkdir(os.path.join(d, n))
            for n, t in fichiers.items():
                with open(os.path.join(d, 'version', n), 'w', encoding='utf-8') as f: f.write(t)
            for n, t in (('travail/' + NOM, 'neuf'), ('faux.py', FAUX_GH), ('script.sh', script()), ('bin/gh', '#!/usr/bin/env bash\nexec "$PY" "$FAUX" "$@"\n')):
                with open(os.path.join(d, n), 'w', encoding='utf-8', newline='\n') as f: f.write(t)
            os.chmod(os.path.join(d, 'bin', 'gh'), 0o755)
            env = os.environ | {'PY': sys.executable, 'FAUX': os.path.join(d, 'faux.py'), 'VERSION': os.path.join(d, 'version'), 'PANNE': panne, 'GITHUB_SHA': 'abcdef0123', 'PATH': os.path.join(d, 'bin') + os.pathsep + os.environ['PATH']}
            r = subprocess.run([bash(), '-e', os.path.join(d, 'script.sh')], cwd=os.path.join(d, 'travail'), env=env, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
            self.assertNotIn('commande inconnue', r.stderr)
            V = {}
            for n in os.listdir(os.path.join(d, 'version')):
                with open(os.path.join(d, 'version', n), encoding='utf-8') as f: V[n] = f.read()
            with open(os.path.join(d, 'journal.txt'), encoding='utf-8') as f: J = [(l[0] == '1', l[2:].strip()) for l in f]
        return r.returncode, V, J

    def test_remplace_sans_couper_le_lien_pendant_l_envoi(self):
        code, V, J = self.jouer({NOM: 'vieux'})
        self.assertEqual((code, V), (0, {NOM: 'neuf'}))
        self.assertTrue(all(vivant for vivant, quoi in J if quoi.startswith('envoi')), J)
        self.assertLessEqual(sum(not vivant for vivant, _ in J), 1, J)      # entre les deux renommages, et nulle part ailleurs

    def test_envoi_coupe(self):
        code, V, _ = self.jouer({NOM: 'vieux'}, 'envoi')
        self.assertNotEqual(code, 0); self.assertEqual(V.get(NOM), 'vieux')

    def test_renommage_refuse(self):
        code, V, _ = self.jouer({NOM: 'vieux'}, 'renommage')
        self.assertNotEqual(code, 0); self.assertEqual(V.get(NOM), 'vieux')

    def test_reprend_un_envoi_arrete_en_route(self):
        for avant in ({'atelier_autonome.ancien.html': 'vieux', 'atelier_autonome.nouveau.html': 'bout'}, {NOM: 'vieux', 'atelier_autonome.ancien.html': 'plus vieux'}, {}):
            code, V, J = self.jouer(avant)
            self.assertEqual((code, V), (0, {NOM: 'neuf'}), avant)
            if avant: self.assertTrue(all(vivant for vivant, quoi in J if quoi.startswith('envoi')), J)


class Reglages(unittest.TestCase):
    def test_une_mise_en_ligne_n_est_jamais_coupee(self):
        with open(YAML, encoding='utf-8') as f: t = f.read()
        self.assertEqual(re.findall(r'cancel-in-progress: (\w+)', t), ['false', 'false'])


if __name__ == '__main__':
    unittest.main()

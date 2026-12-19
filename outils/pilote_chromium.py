"""Outillage commun des tests de scène (outils/test_*_scene.py, outils/modeles/test_scene_*.py) : l'atelier est reconstruit, ouvert
dans Chromium, des contrôles JavaScript sont évalués dans la page et leurs valeurs vérifiées côté Python.

Playwright n'est pas dans outils/.venv : le navigateur est piloté par le Python du système (py -3.12), dans un sous-processus (PILOTE).
Les tests sont sautés s'il n'y a pas de Playwright (ou, pour le site, pas de glb_site/).
"""
import json, os, shutil, subprocess, unittest

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY = ['py', '-3.12'] if shutil.which('py') else ['python3']

# Lancé par PY : ouvre l'adresse argv[1], attend atelierPret (puis, au besoin, atelierCalme et une pause), évalue « prepare », puis chaque
# contrôle (la page passe en « mouvements réduits » avant le contrôle nommé « reduit ») ; une ligne « @@ » + JSON des résultats.
PILOTE = r"""
import json, sys
from playwright.sync_api import sync_playwright
data = json.loads(sys.stdin.read())
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])
    pg = b.new_page(viewport={'width': 1200, 'height': 800})
    erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.on('console', lambda m: erreurs.append(m.text[:300]) if m.type == 'error' else None)
    pg.goto(sys.argv[1]); pg.wait_for_function('() => window.atelierPret === true', timeout=data['pret'])
    if data['calme']:
        pg.wait_for_function('() => window.atelierCalme !== false', timeout=120000)
    if data['pause']:
        pg.wait_for_timeout(data['pause'])
    if data['prepare']:
        pg.evaluate('() => {' + data['prepare'] + '}')
    out = {}
    for nom, js in data['controles'].items():
        if nom == data['reduit']:
            pg.emulate_media(reduced_motion='reduce')
        try:
            out[nom] = pg.evaluate(js)
        except Exception as e:
            out[nom] = {'erreur': str(e)[:data['tronque']]}
    out['erreurs_console'] = erreurs
    b.close()
print('@@' + json.dumps(out))
"""


class ScenePage:
    """À mêler à unittest.TestCase (class X(ScenePage, unittest.TestCase)). La classe donne CONTROLES (nom → expression JS) et, au besoin :
    PREPARE (JS évalué avant les contrôles), SITE (le site, dist/ servi en local, au lieu du fichier autonome), PARAMS (ajouté à l'adresse),
    PRET (attente de atelierPret, ms), CALME (attendre aussi atelierCalme), PAUSE (ms), REDUIT, TRONQUE (longueur d'un message d'erreur),
    DELAI (s, pour tout le navigateur). Les résultats sont dans cls.res ; val(nom) échoue si le contrôle a levé une erreur."""
    CONTROLES, PREPARE, SITE, PARAMS = {}, '', False, ''
    PRET, CALME, PAUSE, REDUIT, TRONQUE, DELAI = 60000, False, 0, None, 400, 240

    @classmethod
    def setUpClass(cls):
        if cls.SITE and not os.path.isfile(os.path.join(RACINE, 'glb_site', 'sommaire.json')):
            raise unittest.SkipTest('glb_site/ absent : faire_atelier_glb.py --qualite site')
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py')] + (['--site'] if cls.SITE else []), check=True, capture_output=True)
        if cls.SITE:
            from serveur_local import servir
            with servir(os.path.join(RACINE, 'dist')) as base:
                cls.res = cls.piloter(base + 'index.html')
        else:
            cls.res = cls.piloter('file:///' + os.path.join(RACINE, 'atelier_autonome.html').replace(os.sep, '/').lstrip('/'))

    @classmethod
    def piloter(cls, url):
        data = {'controles': cls.CONTROLES, 'prepare': cls.PREPARE, 'pret': cls.PRET, 'calme': cls.CALME, 'pause': cls.PAUSE,
                'reduit': cls.REDUIT, 'tronque': cls.TRONQUE}
        r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, url + cls.PARAMS], input=json.dumps(data), capture_output=True, text=True,
                           encoding='utf-8', timeout=cls.DELAI)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        if ligne is None:
            raise AssertionError('pas de résultat du navigateur :\n' + r.stdout[-2000:] + r.stderr[-2000:])
        return json.loads(ligne[2:])

    def val(self, nom):
        v = self.res[nom]
        if isinstance(v, dict) and 'erreur' in v:
            self.fail(v['erreur'])
        return v

    def test_aucune_erreur_console(self):
        self.assertEqual(self.res['erreurs_console'], [])

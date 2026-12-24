"""Outillage commun des tests des pages du glossaire, sur le modèle de outils/pilote_chromium.py : la page construite est ouverte en double-clic
(file://) dans Chromium, aux deux tailles demandées, et les contrôles communs sont joués. Chaque test_<page>.py ajoute les siens.

    class Ros2(PageDuGlossaire, unittest.TestCase):
        PAGE = 'ros2'
        def test_exemple(self):
            g = self.ouvre()                    # page Playwright, 1366 × 768 ; self.ouvre('tel') : 390 × 844
            self.assertEqual(g.inner_text('#v-ns'), '…')

Il faut Playwright (py -3.12) ; sans lui, les tests sont sautés.
"""
import os, pathlib, re, sys, unittest

ICI = pathlib.Path(__file__).resolve().parent
WIKI = ICI.parent
sys.path.insert(0, str(ICI))
import construire
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None

TAILLES = {'ordi': {'viewport': {'width': 1366, 'height': 768}}, 'tel': {'viewport': {'width': 390, 'height': 844}, 'has_touch': True, 'is_mobile': True, 'device_scale_factor': 2}}
GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' and not os.environ.get('WIKI_LOGICIEL') else []


class PageDuGlossaire:
    PAGE = None

    @classmethod
    def setUpClass(cls):
        if sync_playwright is None:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        cls.p = sync_playwright().start(); cls.nav = cls.p.chromium.launch(headless=True, args=GPU)

    @classmethod
    def tearDownClass(cls):
        cls.nav.close(); cls.p.stop()

    def ouvre(self, taille='ordi', params='', **ctx):
        """Ouvre la page construite ; erreurs et avertissements de console dans g.erreurs, adresses demandées dans g.requetes."""
        c = self.nav.new_context(**{**TAILLES[taille], 'color_scheme': 'light', **ctx}); self.addCleanup(c.close)
        g = c.new_page(); g.erreurs, g.requetes = [], []
        lire = g.inner_text; g.inner_text = lambda *a, **k: lire(*a, **k).replace('\u00a0', ' ')      # espaces insécables lues comme des espaces
        g.on('pageerror', lambda e: g.erreurs.append(str(e)))
        g.on('console', lambda m: g.erreurs.append(m.text[:300]) if m.type in ('error', 'warning') and 'GL Driver Message' not in m.text else None)      # avis de lenteur du rendu logiciel
        g.on('request', lambda r: g.requetes.append(r.url) if not r.url.startswith(('data:', 'blob:')) else None)
        g.goto((WIKI / (self.PAGE + '.html')).as_uri() + params); g.wait_for_function('window.pagePrete === true', timeout=60000)
        return g

    # ---------- Contrôles communs ----------
    def test_commun_construite_et_legere(self):
        self.assertEqual(construire.main(['--controle', self.PAGE]), 0, 'page pas à jour ou trop lourde : construire.py ' + self.PAGE)

    def test_commun_sans_erreur_ni_reseau_ni_debordement(self):
        for taille in TAILLES:
            for theme in ('light', 'dark'):
                with self.subTest(taille=taille, theme=theme):
                    g = self.ouvre(taille, color_scheme=theme); g.wait_for_timeout(1500)
                    self.assertEqual(g.erreurs, []); self.assertEqual(len(g.requetes), 1, g.requetes)
                    self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0, 'la page défile en largeur')

    def test_commun_ordinateur_sans_defilement(self):
        g = self.ouvre(); self.assertLessEqual(g.evaluate('document.documentElement.scrollHeight - innerHeight'), 0)

    def test_commun_phrases_courtes(self):
        for but in self.ouvre().eval_on_selector_all('.but p', 'P => P.map(p => p.textContent)'):
            mots = [m for m in re.split(r'[\s\u00a0\u202f]+', but) if re.search(r'\w', m)]
            self.assertLessEqual(len(mots), 25, but)

    def test_commun_animations_reduites_en_pause(self):
        g = self.ouvre(reduced_motion='reduce'); g.wait_for_timeout(300)
        self.assertFalse(g.evaluate('T.marche')); self.assertIn('Lecture', g.inner_text('#lecture')); self.assertEqual(g.erreurs, [])

    def test_commun_clavier(self):
        """Barre d'espace : pause. Tabulation : tout ce qui se règle est atteint, avec un contour visible."""
        g = self.ouvre(); g.keyboard.press('Space'); self.assertFalse(g.evaluate('T.marche')); g.keyboard.press('Space'); self.assertTrue(g.evaluate('T.marche'))
        voulus = g.evaluate("[...document.querySelectorAll('button,input,summary,[tabindex=\"0\"]')].filter(e => e.offsetWidth && !e.disabled && e.tabIndex >= 0).length"); vus = set()
        for _ in range(voulus + 5):
            g.keyboard.press('Tab'); vus.add(g.evaluate("(e => { if (e === document.body) return -1; const s = getComputedStyle(e); if (s.outlineStyle === 'none') throw Error('sans contour : ' + (e.id || e.textContent)); return [...document.querySelectorAll('*')].indexOf(e); })(document.activeElement)"))
        self.assertGreaterEqual(len(vus - {-1}), voulus)

    def test_commun_noms_accessibles(self):
        g = self.ouvre()
        self.assertEqual(g.evaluate("[...document.querySelectorAll('canvas')].filter(c => !(c.getAttribute('aria-label') || c.closest('[aria-hidden=true]'))).length"), 0, 'canevas sans nom')
        self.assertEqual(g.evaluate("[...document.querySelectorAll('button')].filter(b => !(b.textContent.trim() || b.getAttribute('aria-label'))).length"), 0, 'bouton sans nom')

    def test_commun_cibles_du_doigt(self):
        """Téléphone : chaque bouton visible fait au moins 30 px de haut, chaque texte au moins 12 px."""
        g = self.ouvre('tel')
        self.assertEqual(g.evaluate("[...document.querySelectorAll('button,summary')].filter(b => b.offsetWidth && b.offsetHeight < 30).map(b => b.textContent.trim() + ' ' + b.offsetHeight)"), [])
        self.assertEqual(g.evaluate("[...document.querySelectorAll('.page *')].filter(e => e.offsetWidth && !['SUB', 'SUP'].includes(e.tagName) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12 && !e.closest('.vh')).map(e => e.textContent.trim().slice(0, 30))"), [])

    def test_commun_tests_integres(self):
        g = self.ouvre(params='?test'); g.wait_for_function('window.testsResultat', timeout=60000); r = g.evaluate('window.testsResultat')
        self.assertGreaterEqual(len(r), 5, 'trop peu de tests dans la page'); self.assertEqual([t for t in r if not t['ok']], []); self.assertEqual(g.erreurs, [])

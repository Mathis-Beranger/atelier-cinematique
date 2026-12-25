"""Outillage commun des tests des pages du glossaire, sur le modèle de outils/pilote_chromium.py : la page construite est ouverte en double-clic
(file://) dans Chromium, aux deux tailles demandées, et les contrôles communs sont joués. Chaque test_<page>.py ajoute les siens.

    class Ros2(PageDuGlossaire, unittest.TestCase):
        PAGE, ETAPES = 'ros2', ['noeuds', 'couches', 'file', 'qos']
        def test_exemple(self):
            g = self.ouvre(etape='file')                  # page Playwright, 1366 × 768 ; self.ouvre('tel') : 390 × 844
            self.clique(g, 'File d’une seule image')      # un vrai clic sur le bouton visible qui porte ce texte
            self.assertIn('…', self.lu(g))                # tout le texte affiché
            M = self.calcul(g, 'visibles', 'suivi')       # les fonctions de calcul de la page, telles qu'elles sont écrites
            self.assertEqual(g.evaluate('M => M.visibles(0).length', M), 3)

Il faut Playwright (py -3.12) ; sans lui, les tests sont sautés.
"""
import html, os, pathlib, re, sys, unittest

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
CASSE = re.compile(r'NaN|undefined|Infinity|\{\{|\[object|\bnull\b')
COMMANDES = """() => [...document.querySelectorAll('.app button, .app input')].map((b, i) => ({ i, t: b.tagName, y: b.type, ok: b.offsetWidth > 0 && !b.disabled && !b.closest('.onglets, .menu, .tiroir'),
  n: (b.getAttribute('aria-label') || (b.closest('label') || b).innerText || '').trim().replace(/\\s+/g, ' ') }))"""


class PageDuGlossaire:
    PAGE, ETAPES = None, []

    @classmethod
    def setUpClass(cls):
        if sync_playwright is None:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        cls.p = sync_playwright().start(); cls.nav = cls.p.chromium.launch(headless=True, args=GPU)

    @classmethod
    def tearDownClass(cls):
        cls.nav.close(); cls.p.stop()

    # ---------- Outils ----------
    def ouvre(self, taille='ordi', etape=None, avant=None, **ctx):
        """Ouvre la page construite, à l'étape demandée ; erreurs et avertissements de console dans g.erreurs, adresses demandées dans g.requetes. avant : script joué avant ceux de la page."""
        c = self.nav.new_context(**{**TAILLES[taille], **ctx}); self.addCleanup(c.close)
        g = c.new_page(); g.erreurs, g.requetes = [], []
        if avant: g.add_init_script(avant)
        g.on('pageerror', lambda e: g.erreurs.append(str(e)))
        g.on('console', lambda m: g.erreurs.append(m.text[:300]) if m.type in ('error', 'warning') and 'GL Driver Message' not in m.text else None)      # avis de lenteur du rendu logiciel
        g.on('request', lambda r: g.requetes.append(r.url) if not r.url.startswith(('data:', 'blob:')) else None)
        g.goto((WIKI / (self.PAGE + '.html')).as_uri() + ('#' + etape if etape else '')); g.wait_for_function('window.pagePrete === true', timeout=60000)
        self.image(g); return g

    def image(self, g):
        """Attend que la page se soit redessinée (deux images), même sur une machine chargée."""
        g.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')

    def lu(self, g, ou='.app'):
        """Le texte affiché, espaces insécables et retours à la ligne lus comme des espaces."""
        return re.sub(r'\s+', ' ', g.inner_text(ou)).strip()

    def clique(self, g, texte, ou='.app'):
        """Clic réel sur le bouton visible dont le nom ou le texte contient texte."""
        i = g.evaluate("""([ou, t]) => { const n = s => (s || '').replace(/\\s+/g, ' ').trim(), B = [...document.querySelectorAll('button, input, summary, a')], V = B.filter(b => b.closest(ou) && b.offsetWidth), nom = b => n(b.getAttribute('aria-label') || b.innerText);
          const b = V.find(b => nom(b) === n(t)) || V.find(b => nom(b).includes(n(t)) || n(b.innerText).includes(n(t))); return B.indexOf(b); }""", [ou, texte])
        self.assertGreaterEqual(i, 0, 'bouton introuvable : ' + texte); g.locator('button, input, summary, a').nth(i).click(); self.image(g)

    def regle(self, g, nom, valeur):
        """Pose un curseur (par son nom accessible) comme le ferait la souris."""
        ok = g.evaluate("""([n, v]) => { const i = [...document.querySelectorAll('input[type=range]')].find(i => i.offsetWidth && (i.getAttribute('aria-label') || i.closest('label').innerText).replace(/\\s+/g, ' ').includes(n)); if (!i) return false;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return true; }""", [nom, str(valeur)])
        self.assertTrue(ok, 'curseur introuvable : ' + nom); self.image(g)

    def source(self):
        """Le programme de la page : [calculs, composant]."""
        t = (ICI / (self.PAGE + '.html')).read_text(encoding='utf-8'); js = re.search(r'<script type="text/x-dc"[^>]*>(.*?)</script>', t, re.S).group(1)
        return js.split('class Component extends', 1)

    def calcul(self, g, *noms):
        """Les fonctions et constantes de calcul de la page (tout ce qui précède son composant), rejouées à part, sans l'affichage."""
        return g.evaluate_handle('([js, noms]) => new Function(js + `\\n;return { ${noms} };`)()', [re.sub(r'@image\([^)]*\)', '', self.source()[0]), ', '.join(noms)])

    def actionne(self, g, i):
        """Toutes les commandes de l'étape i, y compris celles des « Aller plus loin » : aucune erreur, aucun nombre cassé à l'écran."""
        g.locator('.onglets [role=tab]').nth(i).click(); self.image(g); faits, ou, lent = set(), '', 0
        while True:
            c = next((b for b in g.evaluate(COMMANDES) if b['ok'] and (b['t'], b['y'], b['n']) not in faits), None)
            if not c or len(faits) > 90: break
            faits.add((c['t'], c['y'], c['n'])); ou = f"étape {i + 1}, « {c['n'][:60]} »"; h = g.locator('.app button, .app input').nth(c['i'])
            if c['y'] == 'range':
                for v in ('min', 'max'):
                    h.evaluate("(e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, e[v]); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }", v); self.image(g)
            elif c['t'] == 'INPUT' and c['y'] in ('text', 'number'):
                for v in ('', '-5', '12,5', 'abc') if c['y'] == 'text' else ('0', '3'):
                    h.fill(v); h.press('Enter'); self.image(g)
            else:
                h.evaluate('b => b.click()'); self.image(g)
            if g.locator('.tiroir').count(): g.keyboard.press('Escape'); self.clique(g, 'Fermer') if g.locator('.tiroir').count() else None
            t = self.lu(g); m = CASSE.search(t)
            self.assertIsNone(m, f"{ou} affiche « {t[max(0, m.start() - 40):m.end() + 20] if m else ''} »"); self.assertEqual(g.erreurs, [], ou)
        self.assertGreater(len(faits), 3, 'étape sans commande'); return len(faits)

    # ---------- Contrôles communs ----------
    def test_commun_construite_et_legere(self):
        self.assertEqual(construire.main(['--controle', self.PAGE]), 0, 'page pas à jour ou trop lourde : construire.py ' + self.PAGE)

    def test_commun_sans_erreur_ni_reseau_ni_debordement(self):
        """Chaque étape, aux deux tailles, de nuit puis de jour : pas d'erreur, un seul fichier demandé, rien ne dépasse en largeur ; sur ordinateur, pas de défilement."""
        for taille in TAILLES:
            g = self.ouvre(taille); self.assertEqual(g.locator('.onglets [role=tab]').count(), len(self.ETAPES))
            for theme in ('Passer en clair', 'Passer en sombre'):
                for i in range(len(self.ETAPES)):
                    with self.subTest(taille=taille, theme=theme, etape=self.ETAPES[i]):
                        g.locator('.onglets [role=tab]').nth(i).click(); g.wait_for_timeout(250)
                        self.assertEqual(g.erreurs, []); self.assertEqual(len(g.requetes), 1, g.requetes)
                        self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0, 'la page défile en largeur')
                        if taille == 'ordi': self.assertLessEqual(g.evaluate('document.documentElement.scrollHeight - innerHeight'), 0, 'la page défile')
                self.clique(g, theme)

    def test_commun_adresse_de_chaque_etape(self):
        """page.html#etape ouvre la bonne étape, au chargement comme ensuite ; un nom inconnu ne casse rien. Ces adresses sont dans le wiki et le README : ne pas les changer."""
        choisi = "[...document.querySelectorAll('.onglets [role=tab]')].findIndex(o => o.getAttribute('aria-selected') === 'true')"
        for i, e in enumerate(self.ETAPES):
            g = self.ouvre(etape=e); self.assertEqual(g.evaluate(choisi), i, e); g.context.close()
        g = self.ouvre(etape='inconnue'); self.assertEqual(g.evaluate(choisi), 0); g.evaluate(f"location.hash = '{self.ETAPES[-1]}'"); g.wait_for_timeout(200)
        self.assertEqual(g.evaluate(choisi), len(self.ETAPES) - 1); self.assertEqual(g.erreurs, [])

    def test_commun_liens_entre_les_pages(self):
        g = self.ouvre(); self.clique(g, 'Ateliers'); L = g.eval_on_selector_all('.menu a', "A => A.map(a => [a.getAttribute('href'), a.getAttribute('aria-current')])")
        self.assertEqual(sorted(h for h, _ in L), sorted(p + '.html' for p in construire.PAGES)); self.assertEqual([h for h, c in L if c], [self.PAGE + '.html'])
        for h, _ in L: self.assertTrue((WIKI / h).is_file(), h)

    def test_commun_animations_reduites_en_pause(self):
        g = self.ouvre(reduced_motion='reduce'); self.assertGreater(g.locator("button:has-text('Lecture'), button[aria-label='Lecture']").count(), 0, 'la page devrait être en pause'); self.assertEqual(g.erreurs, [])

    def test_commun_clavier(self):
        """Tabulation : tout ce qui se règle est atteint, avec un contour visible."""
        g = self.ouvre(reduced_motion='reduce'); voulus = g.evaluate("[...document.querySelectorAll('button, input, summary, a[href]')].filter(e => e.offsetWidth && !e.disabled && e.tabIndex >= 0).length"); vus = {}
        for _ in range(voulus + 5):
            g.keyboard.press('Tab'); i, nom, contour = g.evaluate("(e => { const s = getComputedStyle(e); return [[...document.querySelectorAll('*')].indexOf(e), e.getAttribute('aria-label') || e.textContent.slice(0, 40), e === document.body || s.clipPath === 'none' && (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none')]; })(document.activeElement)"); vus[i] = (nom, contour)
        self.assertGreaterEqual(len(vus), voulus); self.assertEqual([n for n, c in vus.values() if not c], [], 'sans contour visible')

    def test_commun_noms_accessibles(self):
        g = self.ouvre()
        for i in range(len(self.ETAPES)):
            g.locator('.onglets [role=tab]').nth(i).click(); self.image(g)
            self.assertEqual(g.evaluate("[...document.querySelectorAll('canvas')].filter(c => c.offsetWidth && !(c.getAttribute('aria-label') || c.closest('[aria-hidden=true]'))).length"), 0, 'canevas sans nom')
            self.assertEqual(g.evaluate("[...document.querySelectorAll('button, input')].filter(b => b.offsetWidth && !(b.textContent.trim() || b.getAttribute('aria-label') || b.closest('label'))).length"), 0, 'commande sans nom')

    def test_commun_cibles_du_doigt(self):
        """Téléphone : chaque bouton visible fait au moins 30 px de haut, chaque texte au moins 12 px."""
        g = self.ouvre('tel')
        for i, e in enumerate(self.ETAPES):
            g.locator('.onglets [role=tab]').nth(i).click(); self.image(g)
            self.assertEqual(g.evaluate("[...document.querySelectorAll('button, summary')].filter(b => b.offsetWidth && b.offsetHeight < 30).map(b => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40) + ' ' + b.offsetHeight)"), [], e)
            self.assertEqual(g.evaluate("[...document.querySelectorAll('.app *')].filter(e => e.offsetWidth && !['SUB', 'SUP'].includes(e.tagName) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.trim().slice(0, 30))"), [], e)

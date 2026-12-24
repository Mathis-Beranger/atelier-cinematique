"""Page systemes-communication : valeurs affichées de l'article, boutons, réglages aux extrêmes, longue durée."""
import re, unittest
from pilote import PageDuGlossaire


class SystemesCommunication(PageDuGlossaire, unittest.TestCase):
    PAGE = 'systemes-communication'

    # ---------- Aides ----------
    def bits(self, g, ligne):
        """Ce qu'on lit sur une ligne de cases : 0 pour A, 1 pour C, 2 pour le bus."""
        return ''.join(g.evaluate('l => cases[l].map(e => e.textContent)', ligne))

    def fige(self, g, t):
        """Arrête l'animation à l'instant t (en bits) et attend l'image."""
        g.evaluate('t => { marche(false); A.tient = A.note = 0; A.t = t; rafraichir(); }', t); g.wait_for_timeout(120)

    def lu(self, g, sel):
        """Un texte affiché, espaces insécables ramenés à des espaces."""
        return g.inner_text(sel).replace('\u00a0', ' ')

    def mot(self, g, onglet):
        return self.lu(g, '#mot-' + onglet)

    def nombre(self, g, sel):
        """Le nombre d'une valeur, sans son calcul."""
        return int(re.sub(r'\D', '', g.evaluate("s => [...document.querySelector(s).childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')", sel)))

    def blocage(self, **ctx):
        g = self.ouvre(**ctx); g.click('#o-blo'); g.wait_for_timeout(150); return g

    def valeurs(self, g):
        g.wait_for_timeout(120); return [self.nombre(g, s) for s in ('#v-bit', '#v-trame', '#v-att', '#v-tot')]

    # ---------- Onglet 1 ----------
    def test_exemple_de_l_article(self):
        """A 1100101100, C 1100101000 : mêmes bits jusqu'au 7 ; au bit 8, A envoie 1, lit 0 et se tait ; le bus porte l'identifiant de C."""
        g = self.ouvre(); self.assertEqual((self.bits(g, 0), self.bits(g, 1)), ('1100101100', '1100101000')); self.assertEqual((self.nombre(g, '#v-a'), self.nombre(g, '#v-c')), (812, 808))
        self.fige(g, 6.95); self.assertEqual(self.bits(g, 2), '1100101'); self.assertEqual(g.locator('.case.perd').count(), 0)
        self.fige(g, 7.5); self.assertIn('Un 0 écrase tous les 1', self.mot(g, 'a')); self.assertEqual(g.locator('.case.perd').count(), 0, 'A se tait avant d’avoir lu')
        self.fige(g, 7.95); self.assertIn('A a envoyé 1 et il lit 0', self.mot(g, 'a')); self.assertEqual(g.evaluate('cases[0].findIndex(e => e.classList.contains("perd"))'), 7)
        self.assertEqual(g.locator('.case.muet').count(), 2); self.assertEqual(g.inner_text('.bits .fin >> nth=0'), 'se tait'); self.assertEqual(g.inner_text('.bits .fin >> nth=1'), 'continue')
        self.fige(g, 10); self.assertEqual(self.bits(g, 2), '1100101000'); self.assertIn('C a gagné : 808 est plus petit que 812', self.mot(g, 'a'))

    def test_l_ouverture_montre_deja_l_effet(self):
        g = self.ouvre(); g.wait_for_function("document.querySelector('.case.perd')", timeout=4000)

    def test_animations_reduites_etat_utile(self):
        g = self.ouvre(reduced_motion='reduce'); g.wait_for_timeout(300); self.assertIn('A se tait', self.mot(g, 'a'))
        g.click('#e-inverse'); g.wait_for_timeout(150); self.assertIn('C se tait', self.mot(g, 'a')); self.assertFalse(g.evaluate('T.marche'))
        g.click('#o-blo'); g.wait_for_timeout(150); self.assertTrue(g.evaluate("$('stop').classList.contains('app') && B.t === B.R.bits")); g.click('#debit [data-v="250"]'); g.wait_for_timeout(150); self.assertEqual(self.nombre(g, '#v-tot'), 1080)

    def test_changer_un_bit(self):
        """Mettre à 1 le bit 1 de C ne change rien ; à 0 le bit 8 de A : identifiants égaux ; à 0 le bit 1 de A : A gagne."""
        g = self.ouvre(); case = lambda i, k: g.locator(f'.bits button >> nth={10 * i + k - 1}')
        case(0, 8).click(); self.fige(g, 10); self.assertEqual(self.nombre(g, '#v-a'), 808); self.assertIn('interdit', self.mot(g, 'a'))
        case(0, 1).click(); self.fige(g, 10); self.assertEqual(self.nombre(g, '#v-a'), 296); self.assertIn('A a gagné : 296 est plus petit que 808', self.mot(g, 'a')); self.assertEqual(self.bits(g, 2), '0100101000')
        self.assertIn('bit 1 : 0', case(0, 1).get_attribute('aria-label')); case(0, 1).focus(); g.keyboard.press('Enter'); g.wait_for_timeout(100); self.assertEqual(self.nombre(g, '#v-a'), 808, 'au clavier')

    def test_bit_par_bit(self):
        g = self.ouvre(); self.fige(g, 0); vus = []
        for _ in range(10):
            g.click('#apres'); g.wait_for_timeout(80); vus.append(len(self.bits(g, 2)))
        self.assertEqual(vus, [2, 3, 4, 5, 6, 7, 8, 9, 10, 10]); self.assertIn('C a gagné', self.mot(g, 'a')); self.assertFalse(g.evaluate('T.marche'))
        g.click('#apres'); g.wait_for_timeout(80); self.assertEqual(self.bits(g, 2), '1', 'après la fin, on repart au bit 1')
        g.click('#avant'); g.wait_for_timeout(80); self.assertEqual(self.bits(g, 2), '1'); g.click('#lecture'); self.assertTrue(g.evaluate('T.marche'))

    def test_essais_de_l_arbitrage(self):
        """Chaque essai mène à son effet, dans n'importe quel ordre, et deux fois de suite."""
        g = self.ouvre()
        for bouton, attendu in [('#e-inverse', 'C a envoyé 1'), ('#e-tot', 'Bit 2 : A a envoyé 1'), ('#e-egaux', 'interdit'), ('#e-article', 'Bit 8 : A a envoyé 1')] * 2:
            g.click(bouton); g.wait_for_function('t => $("mot-a").textContent.replace(/\\u00a0/g, " ").includes(t)', arg=attendu, timeout=4000)

    def test_parasite(self):
        g = self.ouvre(); g.click('#e-par'); g.wait_for_timeout(200); self.assertIn('leur écart ne bouge pas', self.mot(g, 'a')); self.assertEqual(g.get_attribute('#e-par', 'aria-pressed'), 'true')
        self.assertGreater(g.evaluate('A.t'), g.evaluate('Math.max(...A.R.C) + .9'), 'les deux parasites doivent être visibles')
        self.assertEqual(g.evaluate('[...A.R.C].map(k => A.R.bus[k])'), [0, 1], 'un sur un bit dominant, un sur un bit récessif')
        self.fige(g, 10); self.assertEqual(self.bits(g, 2), '1100101000'); g.click('#e-par'); self.assertEqual(g.get_attribute('#e-par', 'aria-pressed'), 'false')

    def test_colonnes_alignees(self):
        """Les tensions sont dessinées sous leurs bits : mêmes colonnes, à un pixel près, à toutes les tailles."""
        for taille, vue in [('ordi', None), ('tel', None), ('ordi', {'width': 1920, 'height': 1080}), ('ordi', {'width': 768, 'height': 1024})]:
            g = self.ouvre(taille, **({'viewport': vue} if vue else {})); g.wait_for_timeout(200)
            e = g.evaluate("""() => { const c = $('tensions').getBoundingClientRect(), { g, lc } = colonnes(c.width);
              return Math.max(...entetes.map((e, k) => { const r = e.getBoundingClientRect(); return Math.max(Math.abs(r.left - (c.left + g + k * lc)), Math.abs(r.width - lc)); })); }""")
            self.assertLess(e, 1, (taille, vue))

    # ---------- Onglet 2 ----------
    def test_blocage_article(self):
        """500 kbit/s : 2 µs par bit ; 135 bits, 270 µs d'attente au pire, 540 µs jusqu'à la fin ; 94, 110, 222 et 270 µs selon les données et le bourrage."""
        g = self.blocage(); self.assertEqual(self.valeurs(g), [2, 270, 270, 540]); self.assertIn('135 bits', self.lu(g, '#v-trame')); self.assertIn('135 bits = 111 + 24 de bourrage', self.lu(g, '#t-trame'))
        durees = {}
        for n in (0, 8):
            for b in (0, 1):
                g.evaluate('([n, b]) => { regle("octets", n); regle("bourrage", b); }', [n, b]); durees[n, b] = self.valeurs(g)[1]
        self.assertEqual(durees, {(0, 0): 94, (0, 1): 110, (8, 0): 222, (8, 1): 270})

    def test_debits(self):
        g = self.blocage()
        for d, bit in [(125, 8), (250, 4), (500, 2), (1000, 1)]:
            g.click(f'#debit [data-v="{d}"]'); self.assertEqual(self.valeurs(g), [bit, 135 * bit, 135 * bit, 270 * bit]); g.wait_for_timeout(1300)
            self.assertGreaterEqual(g.evaluate('B.axe'), g.evaluate('B.R.fin'), 'la frise doit tenir dans son axe')

    def test_instant_de_l_appui_suit_la_trame(self):
        """L'instant affiché à côté du curseur est celui du calcul, quel que soit le réglage changé ensuite."""
        g = self.blocage(); g.focus('#appui'); g.keyboard.press('End')
        for clic, us in [('#debit [data-v="125"]', 1080), ('#bourrage [data-v="0"]', 888), ('#debit [data-v="1000"]', 111), ('#bourrage [data-v="1"]', 135), ('#debit [data-v="500"]', 270)]:
            g.click(clic); g.wait_for_timeout(100); self.assertEqual(self.lu(g, '#p-blo .rg:has(#appui) output'), f'{us} µs après le départ'); self.assertEqual(g.evaluate('B.R.appui'), us)
        g.focus('#octets'); g.keyboard.press('Home'); self.assertEqual(self.lu(g, '#p-blo .rg:has(#appui) output'), '110 µs après le départ')

    def test_appuyer_pendant_la_trame(self):
        """Le bouton rouge : l'appui se place à l'instant présent, l'attente est ce qui reste de la trame."""
        g = self.blocage(); g.evaluate('B.tient = 0; B.t = 60'); g.click('#stop'); v = self.valeurs(g); a = g.evaluate('B.R.appui')
        self.assertTrue(115 <= a <= 135, a); self.assertEqual(v[2], 270 - a); self.assertEqual(v[3], 540 - a); self.assertIn('Il reste', self.mot(g, 'b'))
        g.evaluate('B.tient = 0; B.t = 200'); g.click('#stop'); self.assertEqual(self.valeurs(g)[2], 270, 'trame grise passée : on repart au pire moment')

    def test_appui_enfonce_au_bon_moment(self):
        g = self.blocage(); g.click('#e-milieu'); g.evaluate('marche(false); B.t = 40; rafraichir()'); g.wait_for_timeout(100); self.assertNotIn('app', g.get_attribute('#stop', 'class').split())
        g.evaluate('B.t = 80; rafraichir()'); g.wait_for_timeout(100); self.assertIn('app', g.get_attribute('#stop', 'class').split())

    def test_phrases_vraies_a_tous_les_reglages(self):
        """Les deux phrases du haut ne changent pas : elles disent pour quel réglage elles valent. Le parasite annoncé est celui qui est dessiné."""
        g = self.ouvre(); self.assertIn('Dans l’exemple, au bit 8', self.lu(g, '#p-arb .but p')); self.assertIn('à 500 kbit/s : 270 µs', g.text_content('#p-blo .but p').replace('\u00a0', ' '))
        m = g.evaluate('(() => { let m = 0; for (let u = 0; u < 1; u += .001) m = Math.max(m, parasite(u, [0])); return m; })()'); self.assertAlmostEqual(m, .92, delta=.02)

    def test_les_deux_images_du_bouton_sont_la(self):
        """Le bouton d'arrêt se voit avant l'appui (relevé) comme après (enfoncé)."""
        g = self.blocage(); self.assertEqual(g.evaluate("[...document.querySelectorAll('#stop i')].map(i => getComputedStyle(i).backgroundImage.startsWith('url(\"data:image/webp;base64,'))"), [True, True])

    def test_l_essai_choisi_reste_enfonce(self):
        g = self.ouvre(); enf = lambda p: g.eval_on_selector_all(p + ' .essais button[aria-pressed=true]', 'B => B.map(b => b.id)')
        self.assertEqual(enf('#p-arb'), ['e-article']); g.click('#e-tot'); self.assertEqual(enf('#p-arb'), ['e-tot']); g.click('.bits button >> nth=0'); self.assertEqual(enf('#p-arb'), [])
        g.click('#o-blo'); self.assertEqual(enf('#p-blo'), ['e-pire']); g.click('#e-vite'); self.assertEqual(enf('#p-blo'), ['e-vite']); g.click('#bourrage [data-v="0"]'); self.assertEqual(enf('#p-blo'), [])

    def test_essais_du_blocage(self):
        g = self.blocage()
        for bouton, attendu in [('#e-milieu', [2, 270, 135, 405]), ('#e-vide', [2, 110, 110, 380]), ('#e-vite', [1, 135, 135, 270]), ('#e-pire', [2, 270, 270, 540])] * 2:
            g.click(bouton); self.assertEqual(self.valeurs(g), attendu, bouton)

    def test_appui_a_la_fin(self):
        g = self.blocage(); g.focus('#appui'); g.keyboard.press('End'); self.assertEqual(self.valeurs(g), [2, 270, 0, 270]); self.assertIn('part tout de suite', self.mot(g, 'b')); self.assertEqual(g.erreurs, [])

    def test_lien_direct_vers_le_blocage(self):
        g = self.ouvre(params='#blocage'); self.assertTrue(g.is_visible('#p-blo')); self.assertFalse(g.is_visible('#p-arb'))

    def test_extremes_sans_erreur(self):
        """Tous les réglages croisés : valeurs finies, dans les bornes, sans erreur."""
        g = self.blocage(); r = g.evaluate("""() => { const f = []; marche(false);
          for (const d of [125, 250, 500, 1000]) for (const n of [0, 1, 7, 8]) for (const b of [0, 1]) for (const a of [0, 1, 50, 99, 100]) for (const m of [0, 8]) {
            regle('debit', d); regle('octets', n); regle('bourrage', b); regle('arret', m); regle('appui', a); frise(); trameVue(); debits(); valeursB(); const R = B.R;
            if (![R.attente, R.total, R.fin, B.axe].every(Number.isFinite) || R.attente < -1e-6 || R.attente > R.d1 + 1e-6 || R.fin > B.axe || ![R.appui, R.d1, R.d2, R.total].every(v => Math.abs(v - Math.round(v)) < 1e-6)) f.push([d, n, b, a, m]); } return f; }""")
        self.assertEqual(r, []); self.assertEqual(g.erreurs, [])

    # ---------- Ensemble ----------
    def test_longue_duree(self):
        """Une heure de chaque onglet, calculée d'un trait : l'animation boucle, le résultat ne bouge pas."""
        g = self.ouvre(); r = g.evaluate("""() => { marche(false); let a = 0, b = 0, ta = A.t, tb = B.t; for (let i = 0; i < 72000; i++) { pasA(.05); pasB(.05); if (A.t < ta) a++; if (B.t < tb) b++; ta = A.t; tb = B.t; if (!(A.t >= 0 && A.t <= 10 && B.t >= 0 && B.t <= B.R.bits)) return null; } return [a, b]; }""")
        self.assertIsNotNone(r); self.assertTrue(180 <= r[0] <= 220 and 250 <= r[1] <= 290, r)

    def test_onglets_au_clavier(self):
        g = self.ouvre(); g.focus('#o-arb'); g.keyboard.press('ArrowRight'); self.assertTrue(g.is_visible('#p-blo')); self.assertEqual(g.evaluate('document.activeElement.id'), 'o-blo'); g.keyboard.press('ArrowRight'); self.assertTrue(g.is_visible('#p-arb'))
        for _ in range(3):
            g.click('#o-blo'); g.click('#o-arb')
        g.wait_for_timeout(200); self.assertEqual(g.erreurs, [])

    def test_blocage_sur_toutes_les_tailles(self):
        """Le deuxième onglet aussi tient sans défiler : sur ordinateur dans les deux sens, sur téléphone et tablette en largeur."""
        for taille, vue in [('ordi', None), ('ordi', {'width': 1920, 'height': 1080}), ('tel', None), ('ordi', {'width': 768, 'height': 1024})]:
            for hache in ('', '#blocage'):
                with self.subTest(taille=taille, vue=vue, hache=hache):
                    g = self.ouvre(taille, params=hache, **({'viewport': vue} if vue else {})); g.wait_for_timeout(300); self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0)
                    if taille == 'ordi' and (not vue or vue['width'] > 1000):
                        self.assertLessEqual(g.evaluate('document.documentElement.scrollHeight - innerHeight'), 0)
                    self.assertEqual(g.erreurs, [])

    def test_doigt_deuxieme_onglet(self):
        g = self.ouvre('tel', params='#blocage'); self.assertEqual(g.evaluate("[...document.querySelectorAll('button,summary')].filter(b => b.offsetWidth && b.offsetHeight < 30).map(b => b.id || b.textContent)"), [])

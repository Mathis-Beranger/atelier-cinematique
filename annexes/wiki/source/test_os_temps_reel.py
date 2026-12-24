import re, unittest
from pilote import PageDuGlossaire


def nombre(texte):
    """« 54 ms » → 54.0 ; « ≈ 0 ms » → 0.0"""
    return float(re.search(r'\d+(?:,\d+)?', texte.replace('\u202f', ''))[0].replace(',', '.'))


class OsTempsReel(PageDuGlossaire, unittest.TestCase):
    PAGE = 'os-temps-reel'

    def pause(self, *a, **k):
        g = self.ouvre(*a, **k); g.click('#lecture'); return g

    def deux(self, taille='ordi'):
        g = self.pause(taille); g.click('#o2'); g.wait_for_timeout(80); return g

    def lis(self, g, sel):
        g.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))'); return g.inner_text(sel).replace('\xa0', ' ')

    def pose(self, g, ident, v):
        """Déplace un curseur comme la main : sa valeur, puis l'événement."""
        g.eval_on_selector('#' + ident, "(e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }", v)

    # ---------- Premier onglet ----------
    def test_ouverture_montre_l_attente(self):
        g = self.ouvre(); self.assertEqual(nombre(self.lis(g, '#v-att')), 54); self.assertIn('54 ms', g.inner_text('#mot')); self.assertIn('sont passés avant lui', g.inner_text('#mot'))
        self.assertEqual(nombre(g.inner_text('#v-tour')), 62); self.assertIn('3 tâches × 20 ms + moteurs 2 ms', g.inner_text('#v-tour'))

    def test_bascule_os_normal_rtos_repetee(self):
        g = self.pause()
        for _ in range(6):
            g.click('#sys [data-v=prio]'); self.assertIn('≈ 0', self.lis(g, '#v-att')); self.assertIn('plus prioritaire', g.inner_text('#mot')); self.assertIn('ok', g.get_attribute('#att', 'class'))
            g.click('#sys [data-v=tour]'); self.assertEqual(nombre(self.lis(g, '#v-att')), 54); self.assertIn('Chacun son tour', g.inner_text('#regle-sys'))
        self.assertEqual(g.erreurs, [])

    def test_pire_cas_affiche_et_atteint(self):
        """Programmes et tranche aux extrêmes : la borne affichée est tenue, le bouton « pire moment » l'atteint, le RTOS n'en dépend pas."""
        g = self.pause()
        for n in (0, 2, 4):
            for q in (5, 20, 30):
                with self.subTest(n=n, q=q):
                    self.pose(g, 'n', n); self.pose(g, 'q', q); g.click('#sys [data-v=tour]'); g.click('#e-pire'); borne = (n + 1) * q + 2
                    self.assertEqual(nombre(self.lis(g, '#v-tour')), borne); a = nombre(g.inner_text('#v-att')); self.assertTrue(borne - 2 <= a <= borne, f'{a} pour {borne}')
                    g.click('#sys [data-v=prio]'); g.click('#e-pire'); self.assertIn('≈ 0', self.lis(g, '#v-att'))
        self.assertEqual(g.erreurs, [])

    def test_essais_en_un_clic(self):
        g = self.pause(); g.click('#e-quatre'); self.assertEqual(nombre(self.lis(g, '#v-tour')), 102); self.assertEqual(g.input_value('#n'), '4')
        g.click('#e-zero'); self.assertEqual(nombre(self.lis(g, '#v-tour')), 22); self.assertIn('l’affichage', g.inner_text('#mot'))
        g.click('#e-cinq'); self.assertIn('= 20 %', self.lis(g, '#mot')); self.assertTrue(g.is_disabled('#n')); self.assertEqual(nombre(g.inner_text('#v-tour')), 100)
        for p in g.evaluate("[1, 2, 3, 4, 5].map(i => part('tache' + i))"):
            self.assertAlmostEqual(p, 20, places=6)
        g.click('#e-cinq'); self.assertFalse(g.is_disabled('#n')); self.assertEqual(nombre(self.lis(g, '#v-tour')), 22)

    def test_bouton_attente_en_direct(self):
        """Appui en marche : le bouton reste enfoncé, l'attente grandit, un deuxième appui ne compte pas, puis tout se relâche."""
        g = self.ouvre(); g.evaluate("regle('n', 4)"); n = g.evaluate('S.O.T.urgence.demandes.length'); g.click('#bau'); g.wait_for_timeout(500)
        self.assertIn('enfonce', g.get_attribute('#bau', 'class')); self.assertIn('attend son tour', g.inner_text('#mot')); a = nombre(g.inner_text('#v-att')); g.click('#bau'); g.wait_for_timeout(500)
        self.assertGreater(nombre(g.inner_text('#v-att')), a); self.assertEqual(g.evaluate('S.O.T.urgence.demandes.length'), n + 1)
        g.wait_for_function("!$('bau').classList.contains('enfonce')", timeout=15000); d = g.evaluate('(d => d.d - d.a)(appui())'); self.assertLessEqual(d, 102 + 1e-6); self.assertAlmostEqual(nombre(g.inner_text('#v-att')), d, delta=.51)
        g.click('#sys [data-v=prio]'); g.click('#bau'); g.wait_for_timeout(150); self.assertIn('≈ 0', g.inner_text('#v-att'))

    def test_bouton_en_pause_et_au_clavier(self):
        g = self.pause(); n = g.evaluate('S.O.T.urgence.demandes.length')
        for k, touche in enumerate(('Enter', 'Space', 'Enter')):
            g.focus('#bau'); g.keyboard.press(touche); self.assertEqual(g.evaluate('S.O.T.urgence.demandes.length'), n + k + 1); self.assertFalse(g.evaluate('T.marche'))
            d = g.evaluate('(d => [d.d - d.a, d.f - d.a])(appui())'); self.assertLessEqual(d[0], 62 + 1e-6); self.assertAlmostEqual(nombre(self.lis(g, '#v-att')), d[0], delta=.51)

    def test_phrases_vraies_dans_les_cas_rares(self):
        """Appui à la toute fin d'une tranche en OS normal : pas la phrase du RTOS. Cinq tâches : l'accord, et la part de 20 % seulement quand l'arrêt d'urgence est sorti du calcul."""
        g = self.ouvre(); g.click('#lecture'); g.evaluate("() => { regle('sys', 'tour'); regle('n', 0); regle('q', 5); S.O.avance(S.O.t + 60); let t = S.O.t; while (!(S.O.coeur && S.O.coeur.k === 'affichage' && S.O.coeur.q < .03 && S.O.T.moteurs.etat !== 'prete')) S.O.avance(S.O.t + .01); S.O.reveille('urgence'); S.O.avance(S.O.t + 1); rafraichir(); }"); g.wait_for_timeout(100)
        self.assertIn('≈ 0', self.lis(g, '#v-att')); self.assertNotIn('plus prioritaire', g.inner_text('#mot')); self.assertIn('Coup de chance', g.inner_text('#mot'))
        g.click('#e-cinq'); g.evaluate("() => { regle('q', 20); S.O.avance(S.O.t + 300); S.O.reveille('urgence'); S.O.avance(servie(S.O).f + 70); rafraichir(); }"); g.wait_for_timeout(100)
        self.assertRegex(g.inner_text('#mot'), r'5 tâches sont passées avant'); g.evaluate("() => { S.O.avance(S.O.t + 40); rafraichir(); }"); g.wait_for_timeout(100); self.assertIn('= 20 %', self.lis(g, '#mot'))
        self.assertEqual([round(p, 6) for p in g.evaluate("[1, 2, 3, 4, 5].map(i => part('tache' + i))")], [20] * 5)

    def test_quarante_appuis(self):
        g = self.pause(); vus = set()
        for _ in range(8):
            g.click('#tirage'); t = g.evaluate('S.tirs'); self.assertEqual((len(t['tour']), len(t['prio'])), (40, 40)); self.assertLessEqual(max(t['tour']), 62 + 1e-6); self.assertLess(max(t['prio']), 1e-6)
            vus.add(round(sum(t['tour']), 6)); self.assertGreater(max(t['tour']), 1.3 * sum(t['tour']) / 40)
        self.assertEqual(len(vus), 8, 'le tirage ne change pas')

    def test_le_rtos_ne_depend_pas_des_programmes(self):
        g = self.pause(); m = []
        for n in range(5):
            self.pose(g, 'n', n); m.append(g.evaluate('[Math.max(...S.tirs.tour), Math.max(...S.tirs.prio)]'))
        self.assertGreater(m[4][0], 2 * m[0][0]); self.assertLess(max(x[1] for x in m), 1e-6)

    def test_appui_automatique_puis_a_la_main(self):
        """Tant que personne n'appuie, le bouton s'actionne seul ; après un appui, plus jamais."""
        g = self.pause(); f = "(() => { const n = S.O.T.urgence.demandes.length; for (let i = 0; i < 1500; i++) pas1(.05); return S.O.T.urgence.demandes.length - n; })()"
        self.assertGreater(g.evaluate(f), 4); g.click('#bau'); self.assertEqual(g.evaluate(f), 0)

    def test_longue_duree(self):
        """Une heure à l'écran (36 s simulées), dans les deux systèmes : mémoire bornée, un seul cœur, moteurs à l'heure avec le RTOS."""
        g = self.pause()
        for mode in ('tour', 'prio'):
            g.evaluate(f"regle('sys', '{mode}')")
            r = g.evaluate("""(() => { for (let i = 0; i < 72000; i++) pas1(.05); const O = S.O, B = O.bandes().filter(s => s.e === 'execution').sort((a, b) => a.a - b.a); let trou = 0;
              for (let i = 1; i < B.length; i++) trou = Math.max(trou, Math.abs(B[i].a - B[i - 1].b)); return { t: O.t, frise: O.frise.length, log: O.log.length, dem: Math.max(...Object.values(O.T).map(c => c.demandes.length)), trou, mot: O.T.moteurs.demandes.filter(d => d.f !== null).every(d => d.f - d.a <= 10) }; })()""")
            self.assertGreater(r['t'], 36000); self.assertLessEqual(r['frise'], 500); self.assertLessEqual(r['log'], 500); self.assertLessEqual(r['dem'], 61); self.assertLess(r['trou'], 1e-6)
            self.assertEqual(r['mot'], mode == 'prio')
        self.assertEqual(g.erreurs, [])

    # ---------- Deuxième onglet ----------
    def test_inversion_et_heritage(self):
        g = self.deux(); self.assertEqual(g.inner_text('#ralenti'), 'Temps ralenti 250 fois')
        for m in (20, 0, 1, 13, 40, 20):
            self.pose(g, 'm', m); self.assertEqual((nombre(self.lis(g, '#v-sem')), nombre(g.inner_text('#v-mut'))), (m + 5, 5))
        g.click('#e-long'); self.assertEqual(nombre(self.lis(g, '#v-sem')), 45); g.click('#e-sans'); self.assertEqual(nombre(self.lis(g, '#v-sem')), 5); self.assertIn('se valent', g.inner_text('#mot2'))

    def test_pas_a_pas(self):
        g = self.deux(); vu = []
        for _ in range(7):
            g.click('#e-suiv'); vu.append((round(g.evaluate('V.t'), 6), self.lis(g, '#r-sem'), self.lis(g, '#r-mut')))
        self.assertEqual([v[0] for v in vu], [3, 6, 8, 9, 13, 29, 33])
        self.assertIn('prend la ressource', vu[0][1]); self.assertIn('hérite de la priorité haute', vu[2][2]); self.assertIn('la haute attend', vu[2][1]); self.assertIn('passe devant la basse', vu[3][1])
        self.assertIn('la moyenne attend', vu[3][2]); self.assertIn('après 5 ms', vu[4][2]); self.assertIn('après 25 ms', vu[6][1])
        g.click('#e-prec'); self.assertEqual(g.evaluate('V.t'), 29); g.click('#e-debut'); g.wait_for_timeout(300); self.assertTrue(g.evaluate('T.marche && V.t > 0 && V.t < 5'))

    def test_la_lecture_reprend_au_debut(self):
        g = self.deux(); r = g.evaluate("(() => { let tours = 0, avant = V.t; for (let i = 0; i < 4000; i++) { pas2(.05); if (V.t < avant) tours++; avant = V.t; } return [tours, V.t <= fin2()]; })()")
        self.assertGreater(r[0], 8); self.assertTrue(r[1])

    def test_onglets_au_clavier(self):
        g = self.ouvre(); g.focus('#o1'); g.keyboard.press('ArrowRight'); self.assertTrue(g.is_visible('#f-mut')); self.assertFalse(g.is_visible('#frise')); g.keyboard.press('ArrowRight'); self.assertTrue(g.is_visible('#frise')); self.assertEqual(g.erreurs, [])
        self.assertLessEqual(g.evaluate('document.documentElement.scrollHeight - innerHeight'), 0)

    # ---------- Affichage ----------
    def test_telephone_la_vue_reste_visible(self):
        for onglet, reglage, vue in (('#o1', '#q', '#frise'), ('#o2', '#m', '#f-sem')):
            g = self.pause('tel'); g.click(onglet); g.eval_on_selector(reglage, "e => scrollTo(0, e.getBoundingClientRect().bottom + scrollY - innerHeight + 200)"); g.wait_for_timeout(200)
            v, r = g.locator(vue).bounding_box(), g.locator(reglage).bounding_box(); self.assertGreaterEqual(v['y'], 0); self.assertGreaterEqual(r['y'], v['y'] + v['height'] - 1); self.assertLessEqual(r['y'] + r['height'], 844)
            self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0)

    def test_animations_reduites_etat_utile(self):
        g = self.ouvre(reduced_motion='reduce'); self.assertEqual(nombre(self.lis(g, '#v-att')), 54); self.pose(g, 'n', 4); self.assertGreater(nombre(self.lis(g, '#v-att')), 80)
        g.click('#o2'); self.assertIn('après 25 ms', self.lis(g, '#r-sem')); self.pose(g, 'm', 40); self.assertIn('après 45 ms', self.lis(g, '#r-sem'))

    def test_contraste_des_textes_du_dessin(self):
        for theme in ('light', 'dark'):
            g = self.ouvre(color_scheme=theme)
            for t, f in g.evaluate("""(() => { const p = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = (...F) => { p.clearRect(0, 0, 1, 1); for (const [c, a] of F) { p.globalAlpha = a; p.fillStyle = c; p.fillRect(0, 0, 1, 1); } return [...p.getImageData(0, 0, 1, 1).data].slice(0, 3); };
              const fond = [[C.carte, 1], [C.creux, 1]]; return [...['n', 'n2', 'rt', 'bt', 'vt'].map(k => [rgb([C[k], 1]), rgb(...fond)]), [rgb([C.n, 1]), rgb(...fond, [C.acier2, 1])], [rgb([C.carte, 1]), rgb(...fond, [C.sombre, .85])], [rgb([C.surplein, 1]), rgb([C.plein, 1])]]; })()"""):
                lum = lambda c: sum(k * (v / 3294.6 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), c)); a, b = sorted((lum(t), lum(f))); self.assertGreaterEqual((b + .05) / (a + .05), 4.5, (theme, t, f))

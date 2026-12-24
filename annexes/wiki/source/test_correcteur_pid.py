import re, unittest
from pilote import PageDuGlossaire

ESSAIS = ['e-p', 'e-pi', 'e-pid', 'e-bruit', 'e-bloque', 'e-charge']
SUIVI = ['l-faible', 'l-fort', 'l-pd', 'l-pid', 'l-roue', 'l-vite']


class CorrecteurPid(PageDuGlossaire, unittest.TestCase):
    PAGE = 'correcteur-pid'

    def mot(self, g, i='#mot'):
        return re.sub(r'\s+', ' ', g.inner_text(i))

    def ligne(self, taille='ordi', **ctx):
        g = self.ouvre(taille, **ctx); g.click('#o-ligne'); g.wait_for_timeout(200); return g

    # ---------- Onglet 1 : l'axe ----------
    def test_ouverture_montre_l_erreur_qui_reste(self):
        g = self.ouvre(); self.assertEqual(g.get_attribute('#e-p', 'aria-pressed'), 'true'); self.assertIn('51,4°', self.mot(g)); self.assertIn('0,15 rad × 30 = 4,5 N·m', self.mot(g))
        g.evaluate('E.t = 3'); g.wait_for_timeout(300); self.assertIn('60° − 51,4° = 8,6°', g.inner_text('#eps')); self.assertIn('4,5 N·m', g.inner_text('#c-p'))

    def test_les_six_essais_affichent_leur_effet(self):
        g = self.ouvre(); attendu = {'e-p': '51,4°', 'e-pi': '78,2°', 'e-pid': '4,2°', 'e-bruit': 'à-coups', 'e-bloque': 'butée, 110°', 'e-charge': '4,5 à 9,0 N·m'}
        for i in ESSAIS + ESSAIS[::-1]:      # dans les deux sens : un essai ne dépend pas du précédent
            g.click('#' + i); self.assertIn(attendu[i], self.mot(g), i)
            self.assertEqual([e for e in ESSAIS if g.get_attribute('#' + e, 'aria-pressed') == 'true'], [i])
        self.assertEqual(g.erreurs, [])

    def test_interrupteurs_et_gains(self):
        g = self.ouvre(); self.assertFalse(g.is_visible('#ki')); g.click('#on-i'); self.assertTrue(g.is_visible('#ki')); self.assertEqual(g.get_attribute('#e-pi', 'aria-pressed'), 'true')
        g.click('#on-d'); self.assertEqual(g.get_attribute('#e-pid', 'aria-pressed'), 'true')
        for i in ('p', 'i', 'd'):
            g.click('#on-' + i)
        self.assertIn('Aucune action', self.mot(g)); self.assertLess(g.evaluate('E.R.pic'), .001)
        g.click('#on-i'); self.assertIn('va et vient', self.mot(g)); self.assertGreater(g.evaluate('E.R.oscille'), 30)

    def test_curseur_compare_avec_l_essai_d_avant(self):
        g = self.ouvre(); g.evaluate("regle('kp', 60)"); m = self.mot(g)
        for s in ('plus rapide', '7,6° → 18,5°', '8,6° → 4,3°', 'elle reste'):
            self.assertIn(s, m)
        self.assertTrue(g.is_visible('#avant')); self.assertIn('60', g.inner_text('.act.p output'))
        g.focus('#kp'); g.keyboard.press('ArrowRight'); self.assertEqual(g.evaluate('E.R.S.Kp'), 61)

    def test_remedes(self):
        g = self.ouvre(); self.assertFalse(g.is_visible('#filtre')); g.click('#e-bruit'); avant = g.evaluate('E.R.tremble'); g.click('#filtre'); self.assertLess(g.evaluate('E.R.tremble'), avant / 8); self.assertIn('ne tremble plus', self.mot(g))
        g.click('#e-bloque'); self.assertFalse(g.is_visible('#filtre')); self.assertGreater(g.evaluate('E.R.pic'), 109.9); g.click('#limite'); self.assertAlmostEqual(g.evaluate('E.R.pic'), 80.2, delta=.5)
        g.click('#e-bloque'); self.assertEqual(g.get_attribute('#limite', 'aria-pressed'), 'false')      # un essai repart de zéro

    def test_charge(self):
        g = self.ouvre()
        for n, fin in ((0, 60), (1, 55.7), (4, 42.8)):
            g.evaluate(f"regle('masse', {n})"); self.assertAlmostEqual(g.evaluate('E.R.fin'), fin, delta=.1)
        g.click('#e-charge'); self.assertTrue(g.is_disabled('#masse')); g.click('#e-p'); self.assertFalse(g.is_disabled('#masse')); self.assertIn('4,6 kg', g.inner_text('.masse output'))

    # ---------- Onglet 2 : le suiveur de ligne ----------
    def test_ligne_les_six_essais(self):
        g = self.ligne(); attendu = {'l-faible': 'P trop faible', 'l-fort': 'zigzague', 'l-pd': '11 mm de la ligne', 'l-pid': 'I additionne', 'l-roue': '75 %', 'l-vite': 'Deux fois plus vite'}
        for i in SUIVI + SUIVI[::-1]:
            g.click('#' + i); self.assertIn(attendu[i], self.mot(g, '#l-mot'), i); self.assertEqual([e for e in SUIVI if g.get_attribute('#' + e, 'aria-pressed') == 'true'], [i])
            fini = g.inner_text('#l-tour'); (self.assertIn if i in ('l-faible', 'l-vite') else self.assertNotIn)('pas fini', fini.split('avant')[0], i)
        self.assertEqual(g.erreurs, [])

    def test_ligne_gains_tapes_dans_le_programme(self):
        """Ce qui est tapé dans le code entre dans le texte exécuté, dans le curseur et dans le comportement du robot."""
        g = self.ligne(); g.click('#l-pd'); a = g.evaluate('SUIVEUR.F.R.moyen')
        g.fill('#t-ki', '15'); g.press('#t-ki', 'Enter')
        self.assertIn('const Ki = 15;', g.evaluate('SUIVEUR.F.prog.toString()')); self.assertEqual(g.evaluate("Number($('s-ki').value)"), 15); self.assertEqual(g.get_attribute('#l-pid', 'aria-pressed'), 'true'); self.assertLess(g.evaluate('SUIVEUR.F.R.moyen'), a)
        g.fill('#t-kp', '7,25'); g.press('#t-kp', 'Tab'); self.assertIn('const Kp = 7.25;', g.evaluate('SUIVEUR.F.prog.toString()')); self.assertEqual(g.input_value('#t-kp'), '7.25')
        g.focus('#s-kd'); g.keyboard.press('ArrowRight'); self.assertEqual(g.input_value('#t-kd'), '1.05'); self.assertIn('const Kd = 1.05;', g.evaluate('SUIVEUR.F.prog.toString()'))

    def test_ligne_valeur_impossible_refusee(self):
        g = self.ligne(); g.click('#l-pid'); avant = g.evaluate('SUIVEUR.F.texte')
        for v in ('', 'abc', '-3', '1e9', '99999', '6; alert(1)', '<b>', '1.2.3'):
            g.fill('#t-kp', v); g.press('#t-kp', 'Enter'); self.assertEqual(g.input_value('#t-kp'), '6', v); self.assertIn('refusé', self.mot(g, '#l-mot'), v); self.assertEqual(g.evaluate('SUIVEUR.F.texte'), avant)
        self.assertEqual(g.erreurs, []); g.fill('#t-kp', '8'); g.press('#t-kp', 'Enter'); self.assertNotIn('refusé', self.mot(g, '#l-mot'))

    def test_ligne_valeurs_du_moment(self):
        """À côté de chaque ligne du programme : la valeur qu'elle vient de calculer."""
        g = self.ligne(); g.click('#l-pid'); g.click('#lecture'); g.evaluate('SUIVEUR.F.t = 3.4; rafraichir()'); g.wait_for_timeout(200)
        n = lambda i: float(re.match(r'[+−]?[\d,]+', g.inner_text('#d-' + i)).group().replace('−', '-').replace(',', '.'))
        self.assertAlmostEqual(n('P'), 6 * n('erreur'), delta=1); self.assertAlmostEqual(n('commande'), n('P') + n('I') + n('D'), delta=2); self.assertAlmostEqual(n('gauche'), 400 - n('commande'), delta=1); self.assertAlmostEqual(n('droite'), 400 + n('commande'), delta=1)

    def test_ligne_panne_de_roue(self):
        g = self.ligne(); g.click('#l-roue'); self.assertEqual(g.get_attribute('#l-roue75', 'aria-pressed'), 'true'); self.assertAlmostEqual(g.evaluate('SUIVEUR.F.R.droit'), -8.7, delta=1)
        g.fill('#t-ki', '15'); g.press('#t-ki', 'Enter'); self.assertLess(abs(g.evaluate('SUIVEUR.F.R.droit')), 1.5); g.click('#l-roue75'); self.assertEqual(g.get_attribute('#l-pid', 'aria-pressed'), 'true')

    # ---------- Les deux onglets ----------
    def test_onglets_clavier_et_adresse(self):
        g = self.ouvre(); g.focus('#o-axe'); g.keyboard.press('ArrowRight'); self.assertTrue(g.is_visible('#circuit')); self.assertFalse(g.is_visible('#bras')); self.assertIn('vitesse réelle', g.inner_text('#allure'))
        g.keyboard.press('ArrowLeft'); self.assertTrue(g.is_visible('#bras')); g = self.ouvre(params='#ligne'); self.assertTrue(g.is_visible('#circuit'))

    def test_instant_regarde_au_clavier_et_a_la_souris(self):
        g = self.ouvre(); g.focus('#pos'); g.keyboard.press('Home'); self.assertFalse(g.evaluate('T.marche')); self.assertEqual(g.evaluate('E.t'), 0); g.keyboard.press('ArrowRight'); self.assertAlmostEqual(g.evaluate('E.t'), .05)
        b = g.locator('#cmd').bounding_box(); g.mouse.click(b['x'] + b['width'] / 2, b['y'] + 50); self.assertTrue(1 < g.evaluate('E.t') < 2)
        g.click('#rejoue'); self.assertTrue(g.evaluate('T.marche')); g.click('#o-ligne'); g.focus('#ecart'); g.keyboard.press('End'); self.assertAlmostEqual(g.evaluate('SUIVEUR.F.t'), g.evaluate('SUIVEUR.F.R.T')); g.wait_for_timeout(100); self.assertRegex(g.get_attribute('#ecart', 'aria-valuetext'), r's : écart')

    def test_images_dessinees(self):
        """Chaque canevas porte vraiment un dessin : assez de couleurs différentes, dans les deux onglets et les deux tailles."""
        couleurs = "i => { const c = $(i), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let k = 0; k < d.length; k += 164) if (d[k + 3]) s.add(d[k] >> 3 << 10 | d[k + 1] >> 3 << 5 | d[k + 2] >> 3); return s.size; }"
        for taille in ('ordi', 'tel'):
            g = self.ouvre(taille); g.wait_for_timeout(700)
            for i, n in (('bras', 60), ('pos', 5), ('cmd', 5)):
                self.assertGreater(g.evaluate(couleurs, i), n, i)
            g.click('#o-ligne'); g.wait_for_timeout(700)
            for i, n in (('circuit', 60), ('ecart', 5), ('loupe', 60)):
                self.assertGreater(g.evaluate(couleurs, i), n, i)

    def test_ligne_mise_en_page(self):
        for taille in ('ordi', 'tel'):
            for theme in ('light', 'dark'):
                g = self.ligne(taille, color_scheme=theme); g.wait_for_timeout(500); self.assertEqual(g.erreurs, []); self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0)
                self.assertLessEqual(g.evaluate("$('code').scrollWidth - $('code').clientWidth"), 0, 'le programme déborde')
                if taille == 'ordi':
                    self.assertLessEqual(g.evaluate('document.documentElement.scrollHeight - innerHeight'), 0)
        self.assertEqual(g.evaluate("[...document.querySelectorAll('#p-ligne *')].filter(e => e.offsetWidth && !['SUB', 'SUP'].includes(e.tagName) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.slice(0, 30))"), [])

    def test_animations_reduites_montrent_un_etat_utile(self):
        g = self.ouvre(reduced_motion='reduce'); g.wait_for_timeout(300); self.assertEqual(g.evaluate('E.t'), 3); self.assertIn('8,6°', g.inner_text('#eps')); g.click('#e-pi'); g.wait_for_timeout(150); self.assertFalse(g.evaluate('T.marche')); self.assertIn('78,2°', self.mot(g))
        g.click('#o-ligne'); g.click('#l-pd'); g.wait_for_timeout(150); self.assertFalse(g.evaluate('T.marche')); self.assertGreater(g.evaluate('SUIVEUR.F.t'), 1)

    def test_reglages_extremes_et_longue_duree(self):
        """Tous les coins des réglages : aucun nombre perdu, aucune erreur, et la boucle rejoue l'essai."""
        g = self.ouvre()
        faux = g.evaluate("""() => { const F = []; for (const Kp of [10, 80]) for (const Ki of [0, 120]) for (const Kd of [0, 6]) for (const disques of [0, 4]) for (const cas of ['', 'bruit', 'bloque', 'charge']) { const R = simule({ ...DEPART, P: 1, I: 1, D: 1, Kp, Ki, Kd, disques, cas }); if (![...R.th, ...R.u].every(Number.isFinite) || R.pic > 110.001 || Math.min(...R.th) < -1e-9) F.push([Kp, Ki, Kd, disques, cas]); }
            for (const Kp of [0, 20]) for (const Ki of [0, 60]) for (const Kd of [0, 3]) for (const V of [200, 900]) { let s = controleur.toString(); for (const [n, v] of Object.entries({ Kp, Ki, Kd, V })) s = metsGain(s, n, v); const R = SUIVEUR.roule(compile(s), { decale: 15, roue: .75 }); if (![...R.x, ...R.y, ...R.th, R.moyen, R.max].every(Number.isFinite) || !(R.tour || R.perdu)) F.push([Kp, Ki, Kd, V]); }
            for (let i = 0; i < 40000; i++) { pas(.016); SUIVEUR.pas(.016); if (!(E.t >= 0 && E.t <= E.R.T && SUIVEUR.F.t >= 0 && SUIVEUR.F.t <= SUIVEUR.F.R.T)) { F.push('horloge'); break; } } return F; }""")
        self.assertEqual(faux, []); self.assertEqual(g.erreurs, [])

    def test_calcul_assez_rapide(self):
        """Un curseur tenu refait tout l'essai à chaque mouvement : cela doit rester fluide."""
        g = self.ligne(); self.assertLess(g.evaluate("(() => { const t = performance.now(); for (let i = 0; i < 10; i++) SUIVEUR.roule(SUIVEUR.F.prog); return (performance.now() - t) / 10; })()"), 60)

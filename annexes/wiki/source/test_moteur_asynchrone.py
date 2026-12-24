import os, unittest
from pilote import WIKI, PageDuGlossaire

# Chaque nom visible du modèle 3D : le rayon qui part de l'œil et passe par son point doit d'abord toucher sa pièce.
# Raycaster de three.js (triangles, sur le processeur). Trois rayons sur cinq, à un pixel près, là où deux
# bobines se touchent. Quand le moteur tourne, six positions du rotor sont essayées : ni pale ni ailette ne passe devant.
NOMS_JUSTES = """() => { const faux = [], vus = [], ar = M.ar; D3.aViser = true; D3.tV = 0; dessine3D();
  for (let k = 0; k < (T.marche ? 6 : 1); k++) for (const e of D3.el) { if (k && e === D3.el[0]) { M.ar = ar + k * .113; dessine3D(); } if (!e.vu) continue; k || vus.push(e.nom); const cx = +e.c.getAttribute('cx'), cy = +e.c.getAttribute('cy');
    if (!e.pieces) { if (!libre3D(e.P)) faux.push(e.nom + ' caché'); continue; }
    const S = (T.marche && e.large) || e.pieces, H = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => touche3D(cx + i, cy + j)), bons = H.filter(h => h && S.test(h.object.name)).length;
    if (bons < 3) faux.push(e.nom + ' touche ' + H.map(h => h ? h.object.name : 'le vide').join(', '));
    if (cx < 0 || cy < 0 || cx > D3.w || cy > D3.h) faux.push(e.nom + ' hors de la vue'); }
  M.ar = ar; return { faux, vus }; }"""


class MoteurAsynchrone(PageDuGlossaire, unittest.TestCase):
    PAGE = 'moteur-asynchrone'
    # Tests de la 3D elle-même : sans carte graphique (intégration continue), la page passe d'elle-même à la coupe, ils sont sautés
    CARTE = {'test_noms_sur_leur_piece', 'test_tourner_a_la_souris_et_au_clavier', 'test_essais_en_un_clic_deux_fois', 'test_chaque_vue_montre_ses_pieces', 'test_en_pause_pas_de_rendu_inutile', 'test_commun_clavier', 'test_le_doigt_fait_defiler_la_page'}

    def setUp(self):
        if os.environ.get('WIKI_LOGICIEL') and self._testMethodName in self.CARTE:
            self.skipTest('demande une carte graphique')

    def test_machine_lente_passe_a_la_coupe(self):
        """Moins de 6 images par seconde : la coupe s'affiche avec un mot d'explication, et « Modèle 3D » reste au choix."""
        g = self.ouvre(); g.evaluate("() => { D3.lent = false; D3.moy = 400; const f = performance.now.bind(performance); let t = f(); performance.now = () => t += 300; }"); g.wait_for_function("Q.quoi === 'coupe'", timeout=10000)
        self.assertIn('lente sur cette machine', g.inner_text('#sans3d')); g.click('#quoi [data-v="3d"]'); self.assertEqual(g.evaluate('Q.quoi'), '3d'); self.assertFalse(g.is_visible('#sans3d'))

    def test_l_ecart_se_creuse_avec_la_charge(self):
        """À chaque essai les aiguilles repartent ensemble : l'écart lu après le même temps dit la charge, et le secteur de la coupe reste l'angle entre elles."""
        g = self.ouvre(); vu = {}
        for v in (0, 100, 200):
            g.evaluate("v => { regle('charge', v); $('charge').dispatchEvent(new Event('change')); M.n = equilibre(50, 2, v / 100); aligne(); avant(10); T.marche = false; rafraichir(); }", v); g.wait_for_timeout(150); vu[v] = g.evaluate('retard() / TAU'); g.evaluate('T.marche = true')
        self.assertAlmostEqual(vu[0], 0, places=3); self.assertAlmostEqual(vu[100], .083, delta=.003); self.assertAlmostEqual(vu[200], .193, delta=.004)
        self.assertIn('retard 0,19 tour', g.inner_text('#tours').replace('\n', ' '))

    def test_phrases_des_cas_limites(self):
        """10 Hz et 200 % : le moteur ralentit mais tient, la page ne dit pas qu'il décroche. Inversion : la phrase reste une fois la vitesse établie."""
        g = self.ouvre(); g.evaluate("() => { regle('f', 10); regle('charge', 200); }"); mots = []
        for _ in range(12): g.wait_for_timeout(100); mots.append(g.inner_text('#mot'))
        self.assertFalse([m for m in mots if 'décroche' in m]); g.evaluate("() => { regle('f', 50); regle('charge', 100); }"); g.click('#e-inv'); g.wait_for_timeout(5000); self.assertIn('Deux phases inversées', g.inner_text('#mot')); self.assertIn('50 tr/min', g.inner_text('#mot'))

    def nombre(self, g, sel):
        """Le nombre affiché, avant son unité."""
        return float(g.eval_on_selector(sel, 'e => e.firstChild.textContent').replace('\u202f', '').replace('−', '-').replace(',', '.').strip())

    # ---------- Valeurs affichées ----------
    def test_ouverture_exemple_de_l_article(self):
        g = self.ouvre(); g.wait_for_timeout(600)
        self.assertEqual([self.nombre(g, s) for s in ('#v-ns', '#v-n', '#v-g')], [1500, 1450, 3.3])
        self.assertIn('(1500 − 1450) / 1500', g.inner_text('#v-g')); self.assertIn('100 % de son couple nominal', g.inner_text('#mot'))
        ecart = g.evaluate('retard()'); g.wait_for_timeout(1500); self.assertGreater(ecart, .2, "l'écart doit se voir dès l'ouverture"); self.assertGreater(g.evaluate('retard()'), ecart, "l'écart se creuse")

    def test_curseurs_et_poles(self):
        g = self.ouvre()
        for p, ns in ((1, 3000), (3, 1000), (4, 750), (2, 1500)):
            g.click(f'#p [data-v="{p}"]'); g.wait_for_timeout(200); self.assertEqual(self.nombre(g, '#v-ns'), ns)
        g.focus('#f'); g.keyboard.press('Home'); g.wait_for_timeout(200); self.assertEqual(self.nombre(g, '#v-ns'), 300); g.keyboard.press('End'); g.wait_for_timeout(200); self.assertEqual(self.nombre(g, '#v-ns'), 1800)
        g.evaluate("regle('f', 50)"); g.wait_for_timeout(4000); avant = self.nombre(g, '#v-g'); g.focus('#charge'); g.keyboard.press('End'); g.wait_for_timeout(3500)
        self.assertGreater(self.nombre(g, '#v-g'), 2 * avant); self.assertIn('200 % de son couple', g.inner_text('#mot'))

    def test_essais_en_un_clic_deux_fois(self):
        g = self.ouvre()
        for _ in range(2):
            g.click('#e-vide'); g.wait_for_timeout(3000); self.assertEqual((self.nombre(g, '#v-n'), self.nombre(g, '#v-g')), (1500, 0)); self.assertIn('À vide', g.inner_text('#mot'))
            g.click('#e-nom'); g.wait_for_timeout(2500); self.assertEqual(self.nombre(g, '#v-n'), 1450)
            g.click('#e-ns'); g.wait_for_timeout(2500); self.assertEqual(self.nombre(g, '#v-n'), 1500); self.assertIn('plus de couple', g.inner_text('#mot')); self.assertLess(g.evaluate('Math.max(...D3.uB.value)'), .01, 'les barres doivent être éteintes')
            g.click('#e-dem'); g.wait_for_timeout(250); self.assertEqual(g.get_attribute('#e-ns', 'aria-pressed'), 'false'); self.assertLess(self.nombre(g, '#v-n'), 700); self.assertIn('Démarrage', g.inner_text('#mot')); self.assertGreater(g.evaluate('Math.max(...D3.uB.value)'), .9)
            g.wait_for_timeout(5000); self.assertEqual(self.nombre(g, '#v-n'), 1450)

    def test_inverser_dit_le_sens_en_toutes_lettres(self):
        g = self.ouvre(); g.click('#e-inv'); self.assertLess(abs(g.evaluate('retard()')), .5, 'les deux aiguilles repartent ensemble'); g.wait_for_timeout(300)
        self.assertIn('sens antihoraire', g.inner_text('#v-ns')); self.assertIn('sens horaire', g.inner_text('#v-n')); self.assertIn('à l’envers', g.inner_text('#mot')); self.assertIn('+', g.inner_text('#v-g')); self.assertNotIn('−', g.inner_text('#v-n'))
        g.wait_for_timeout(7000); self.assertIn('sens antihoraire', g.inner_text('#v-n')); self.assertEqual(self.nombre(g, '#v-n'), 1450); self.assertLess(g.evaluate('M.n'), -1449)
        g.click('#e-inv'); g.wait_for_timeout(7000); self.assertIn('sens horaire', g.inner_text('#v-n')); self.assertGreater(g.evaluate('M.n'), 1449)

    def test_extremes_et_longue_duree(self):
        """Tous les coins des réglages, puis une heure simulée : jamais de valeur folle, le rotor reste derrière le champ."""
        g = self.ouvre()
        r = g.evaluate("""() => { const L = []; T.marche = false; for (const p of [1, 2, 3, 4]) for (const f of [10, 50, 60]) for (const c of [0, 100, 200]) for (const s of [false, true]) {
            if (f === 60 && c === 200) continue;      // trop de charge : test suivant ; à 50 Hz et 200 %, juste assez de couple : on part lancé
            T.marche = true; regle('p', p); regle('f', f); regle('charge', c); REGLES['e-inv'](s); M.n = c === 200 ? .9 * M.sens * vitesseChamp(f, p) : 0; aligne(); avant(15); dessine(); const ns = vitesseChamp(f, p), n = M.n * M.sens; if (!(n > .5 * ns && n <= ns) || !isFinite(retard()) || /NaN|undefined|Infinity/.test(document.body.innerText)) L.push([p, f, c, s, n]); } return L; }""")
        self.assertEqual(r, []); g.evaluate("regle('p', 2); regle('f', 50); regle('charge', 100); REGLES['e-inv'](false); avant(3600)"); g.wait_for_timeout(400)
        self.assertEqual(self.nombre(g, '#v-n'), 1450); self.assertLess(abs(g.evaluate('retard()')), 6.2832); self.assertEqual(g.erreurs, [])

    def test_trop_de_charge_le_moteur_reste_bloque(self):
        """60 Hz, 200 % : le couple de démarrage tombe à 2,0 × (50/60)² environ, moins que la charge. Le rotor ne bouge pas et la page dit pourquoi."""
        g = self.ouvre(); g.evaluate("regle('charge', 200); regle('f', 60)"); g.wait_for_timeout(300); g.click('#e-dem'); g.wait_for_timeout(1500)
        self.assertEqual(g.evaluate('M.n'), 0); self.assertIn('bloqué', g.inner_text('#mot')); self.assertIn('à l’arrêt', g.inner_text('#v-n')); g.click('#e-nom'); g.wait_for_timeout(6000); self.assertGreater(self.nombre(g, '#v-n'), 1700)

    def test_en_pause_un_reglage_agit_quand_meme(self):
        g = self.ouvre(reduced_motion='reduce'); g.wait_for_timeout(300); r1 = g.evaluate('retard()'); self.assertGreater(r1, .2)
        g.focus('#charge'); g.keyboard.press('End'); g.wait_for_timeout(300); self.assertGreater(self.nombre(g, '#v-g'), 7); self.assertGreater(g.evaluate('retard()'), 2 * r1)

    # ---------- Modèle 3D ----------
    def test_3d_affichee_et_legere(self):
        for taille in ('ordi', 'tel'):
            with self.subTest(taille=taille):
                g = self.ouvre(taille); g.wait_for_timeout(500)
                r = g.evaluate("""() => { dessine3D(); const W = $('gl').width, H = $('gl').height, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage($('gl'), 0, 0); const d = x.getImageData(0, 0, W, H).data; let n = 0; const T1 = new Set();
                    for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { n++; T1.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); } return { pret: D3.pret, tri: D3.R.info.render.triangles, dpr: D3.R.getPixelRatio(), plein: n / (d.length / 16), teintes: T1.size }; }""")
                self.assertTrue(r['pret']); self.assertLessEqual(r['tri'], 200_000); self.assertLessEqual(r['dpr'], 2); self.assertGreater(r['plein'], .25, 'vue presque vide'); self.assertGreater(r['teintes'], 150, 'image trop pauvre')

    def test_chaque_vue_montre_ses_pieces(self):
        g = self.ouvre(); vus = lambda: set(g.evaluate('visibles3().map(o => o.name)'))
        attendu = {'ouvert': ({'carcasse.ouvert', 'p2.U.av.ouvert', 'p2.V.av.ouvert', 'p2.W.av.ouvert', 'toles24.ouvert', 'cage_av', 'cage_ar', 'barres', 'arbre', 'ventilateur'}, {'carcasse.quart', 'flasque', 'toles24.quart'}),
                   'face': ({'carcasse.quart', 'toles24.quart', 'p2.U.fond.quart', 'barres'}, {'flasque', 'cage_av', 'p2.U.av.ouvert'}), 'ferme': ({'carcasse.quart', 'flasque', 'boite', 'capot.quart'}, set()), 'eclate': ({'flasque', 'roulement_av', 'barres', 'capot.quart'}, set())}
        for vue, (oui, non) in attendu.items():
            g.click(f'#vue [data-v="{vue}"]'); g.wait_for_timeout(1000); v = vus(); self.assertLessEqual(oui, v, vue); self.assertFalse(non & v, vue)
        for p, Z in ((1, 24), (3, 36), (4, 48)):
            g.click(f'#p [data-v="{p}"]'); g.wait_for_timeout(300); v = vus(); self.assertIn(f'toles{Z}.ouvert', v); self.assertFalse([n for n in v if n[0] == 'p' and n[1] != str(p)])

    def test_noms_sur_leur_piece(self):
        """Dans chaque vue, pour chaque p et sous beaucoup d'angles, chaque nom visible touche sa pièce ; dans la vue de départ, aucun nom ne manque."""
        g = self.ouvre()
        for marche in (True, False):
            if not marche:
                g.click('#lecture')
            for vue in ('ouvert', 'face', 'ferme', 'eclate'):
                g.click(f'#vue [data-v="{vue}"]'); g.wait_for_timeout(1000)
                for p in (1, 2, 3, 4) if vue in ('ouvert', 'face') else (2,):
                    g.evaluate(f"regle('p', {p})"); g.wait_for_timeout(120); r = g.evaluate(NOMS_JUSTES); self.assertEqual(r['faux'], [], (vue, p, marche)); manque = set(g.evaluate('NOMS3[D3.vue]().map(n => n[0])')) - set(r['vus']); self.assertFalse(manque, (vue, p, r['vus']))
                    for yaw, pit in ((-60, 10), (0, 35), (20, 5), (75, 40), (110, 15), (170, 20), (-120, 60), (43, -20)):
                        g.evaluate(f'D3.main = true; D3.yaw = {yaw}; D3.pit = {pit}; D3.sale = true; rafraichir()'); g.wait_for_timeout(110); r = g.evaluate(NOMS_JUSTES); self.assertEqual(r['faux'], [], (vue, p, yaw, pit, marche))
                    g.evaluate('D3.main = false; vue3D(D3.vue, true); rafraichir()')

    def test_tourner_a_la_souris_et_au_clavier(self):
        g = self.ouvre(); b = g.locator('#gl').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; yaw = g.evaluate('D3.yaw')
        g.mouse.move(x, y); g.mouse.down(); g.mouse.move(x + 90, y + 20, steps=6); g.mouse.up(); self.assertGreater(g.evaluate('D3.yaw'), yaw + 20)
        g.mouse.wheel(0, -400); g.wait_for_timeout(200); self.assertGreater(g.evaluate('D3.zoom'), 1.2); g.mouse.dblclick(x, y); g.wait_for_timeout(1000); self.assertAlmostEqual(g.evaluate('D3.yaw'), yaw, 1); self.assertAlmostEqual(g.evaluate('D3.zoom'), 1, 2)
        g.focus('#gl'); g.keyboard.press('ArrowRight'); self.assertAlmostEqual(g.evaluate('D3.yaw'), yaw + 8, 1); g.keyboard.press('Home'); g.wait_for_timeout(1000); self.assertAlmostEqual(g.evaluate('D3.yaw'), yaw, 1)

    def test_le_doigt_fait_defiler_la_page(self):
        g = self.ouvre('tel'); b = g.locator('#gl').bounding_box(); s = g.context.new_cdp_session(g); yaw = g.evaluate('D3.yaw'); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2

        def glisse(dx, dy):
            s.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
            for i in range(1, 10):
                s.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + dx * i, 'y': y + dy * i}]}); g.wait_for_timeout(16)
            s.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        glisse(0, -20); g.wait_for_timeout(300); self.assertGreater(g.evaluate('scrollY'), 100, 'la page doit défiler'); self.assertLess(abs(g.evaluate('D3.yaw') - yaw), 8)
        g.evaluate('scrollTo(0, 0)'); glisse(10, 0); self.assertGreater(g.evaluate('D3.yaw'), yaw + 15, 'un glissement de côté doit tourner le moteur')

    def test_en_pause_pas_de_rendu_inutile(self):
        g = self.ouvre(); g.click('#lecture'); g.wait_for_timeout(1200); n = g.evaluate('D3.n'); g.wait_for_timeout(700); self.assertEqual(g.evaluate('D3.n'), n)
        g.click('#vue [data-v="ferme"]'); g.wait_for_timeout(1000); self.assertGreater(g.evaluate('D3.n'), n + 5, 'la vue change aussi en pause'); n = g.evaluate('D3.n'); g.wait_for_timeout(700); self.assertEqual(g.evaluate('D3.n'), n)
        g.click('#quoi [data-v="coupe"]'); g.click('#lecture'); g.wait_for_timeout(500); self.assertLessEqual(g.evaluate('D3.n'), n + 1, 'la 3D cachée ne se dessine plus')

    def test_coupe_tourner_avec_le_champ_et_noms(self):
        g = self.ouvre(); g.click('#quoi [data-v="coupe"]'); g.wait_for_timeout(300); self.assertTrue(g.is_visible('#coupe')); self.assertFalse(g.is_visible('#gl')); self.assertFalse(g.is_visible('#bas3d')); g.click('#quoi [data-v="3d"]'); self.assertTrue(g.is_visible('#gl'))
        g.click('#e-cam'); g.wait_for_timeout(1000); self.assertEqual(g.get_attribute('#vue [data-v="face"]', 'aria-pressed'), 'true'); self.assertIn('Vu du champ', g.inner_text('#mot'))
        a = g.evaluate('D3.mo.rotation.z + D3.ch.rotation.z'); g.wait_for_timeout(500); self.assertAlmostEqual(g.evaluate('D3.mo.rotation.z + D3.ch.rotation.z'), a, 6, 'la flèche du champ doit rester fixe')
        g.click('#vue [data-v="ouvert"]'); g.wait_for_timeout(1000); self.assertEqual(g.get_attribute('#e-cam', 'aria-pressed'), 'false')
        self.assertGreater(g.locator('#noms span:visible').count(), 5); g.click('#b-noms'); g.wait_for_timeout(300); self.assertEqual(g.locator('#noms span:visible').count(), 0); self.assertTrue(g.is_visible('.a-champ')); self.assertTrue(g.is_visible('.a-rotor'))

    def test_sans_webgl_la_coupe(self):
        c = self.nav.new_context(viewport={'width': 1366, 'height': 768}); self.addCleanup(c.close); c.add_init_script("const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };")
        g = c.new_page(); erreurs = []; g.on('pageerror', lambda e: erreurs.append(str(e))); g.goto((WIKI / 'moteur-asynchrone.html').as_uri()); g.wait_for_function('window.pagePrete === true', timeout=60000); g.wait_for_timeout(500)
        self.assertEqual(erreurs, []); self.assertTrue(g.is_visible('#coupe')); self.assertIn('voici la coupe', g.inner_text('#sans3d')); g.click('#e-vide'); g.wait_for_timeout(2500); self.assertEqual(self.nombre(g, '#v-n'), 1500)

import re, unittest
from pilote import PageDuGlossaire

ETAT = "(o => { for (const k in o) o[k] = o[k].replace(/\\u00a0/g, ' '); return o; })({ age: $('v-prise').textContent, sortie: $('v-sortie').textContent, bilan: $('v-bilan').textContent, mot: $('mot').textContent, classe: $('mot').className, term: $('term').textContent })"
ESSAIS = ['e-10', 'e-1', 'e-qos', 'e-be', 'e-re']


class Ros2(PageDuGlossaire, unittest.TestCase):
    PAGE = 'ros2'

    def image(self, g):
        """Attend que la page ait redessiné (deux images), même sur une machine chargée."""
        g.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

    def clique(self, g, id, ms=0):
        """Clic réel, puis ms millisecondes simulées jouées d'un coup par la boucle de la page."""
        g.click('#' + id); return self.joue(g, ms)

    def joue(self, g, ms):
        g.evaluate("ms => { for (let i = 0; i < ms / 5; i++) pas(.05); }", ms); self.image(g); return g.evaluate(ETAT)

    def pose(self, g, id, v):
        g.evaluate("([id, v]) => { const i = $(id); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }", [id, v])

    # ---------- Ce que la page affiche ----------
    def test_ouverture_montre_deja_le_retard(self):
        g = self.ouvre(); g.wait_for_timeout(300); e = g.evaluate(ETAT)
        self.assertEqual((e['age'], e['sortie']), ('320 ms', '420 ms'))      # 9 périodes de 33,3 ms + 20 ms de trajet, puis 100 ms d'analyse
        self.assertEqual(e['bilan'], 'par seconde : 10 images analysées, 20 jetées'); self.assertIn('la plus vieille des 10 images', e['mot'])
        self.assertEqual(g.get_attribute('#e-10', 'aria-pressed'), 'true')

    def test_file_d_une_image(self):
        g = self.ouvre(); self.assertEqual(self.clique(g, 'e-1', 450)['bilan'], 'par seconde : 10 images analysées, 20 jetées'); e = self.joue(g, 3000)
        self.assertEqual((e['age'], e['sortie']), ('20 ms', '120 ms')); self.assertIn('la plus récente', e['mot']); self.assertEqual(g.inner_text('.rg:has(#depth) output'), '1 image')
        self.assertEqual(e['bilan'], 'par seconde : 10 images analysées, 20 jetées')      # même cadence : seul l'âge change
        e = self.clique(g, 'e-10', 3000); self.assertEqual((e['age'], e['sortie']), ('320 ms', '420 ms'))

    def test_quatre_couples_de_fiabilite(self):
        g = self.ouvre()
        for pub, sub, passe in [('BEST_EFFORT', 'BEST_EFFORT', True), ('RELIABLE', 'BEST_EFFORT', True), ('RELIABLE', 'RELIABLE', True), ('BEST_EFFORT', 'RELIABLE', False)]:
            with self.subTest(pub=pub, sub=sub):
                g.click(f'#pub [data-v={pub}]'); g.click(f'#sub [data-v={sub}]'); e = self.joue(g, 2000)
                self.assertEqual(e['bilan'], 'par seconde : 10 images analysées, 20 jetées' if passe else 'par seconde : 0 images analysées, 0 jetées')
                self.assertEqual('[INFO]' in e['term'], passe); self.assertEqual('[WARN]' in e['term'], not passe); self.assertEqual('non' in e['classe'], not passe)

    def test_avertissement_mot_pour_mot(self):
        """Texte de rclpy (event_handler.py, branche jazzy)."""
        g = self.ouvre(); e = self.clique(g, 'e-qos', 1500)
        self.assertIn("[yolo_node]: New publisher discovered on topic '/image_raw', offering incompatible QoS. No messages will be received from it. Last incompatible policy: RELIABILITY", e['term'])
        self.assertIn('yolo_node ne reçoit rien', e['mot']); self.assertEqual(e['age'], '–'); self.assertEqual(g.evaluate('yolo.recues'), 0)
        e = self.clique(g, 'e-10', 2000); self.assertNotIn('WARN', e['term']); self.assertEqual(e['age'], '320 ms')

    def test_rqt_ne_change_rien(self):
        """Deux pages identiques, rqt en plus dans l'une : mêmes images publiées, même file, même âge."""
        vu = []
        for avec in (False, True):
            g = self.ouvre(); g.click('#lecture'); g.evaluate('S.avance(3000)')
            if avec:
                g.click('#e-rqt'); self.image(g); self.assertIn('n’ont pas changé', g.inner_text('#mot'))
            g.evaluate('S.avance(9000)'); self.image(g); vu.append(g.evaluate("[S.n, yolo.file.map(f => f.m.n), yolo.recues, yolo.travail.m.n]"))
            self.assertEqual(g.evaluate('rqt.recues > 100'), avec)
        self.assertEqual(*vu)

    def test_rqt_apres_des_qos_incompatibles(self):
        """Les essais dans l'ordre des boutons : rqt s'ajoute à une chaîne qui marche, et l'essai suivant repart sans lui."""
        g = self.ouvre(); self.clique(g, 'e-qos', 1000); e = self.clique(g, 'e-rqt', 2000); self.assertIn('n’ont pas changé', e['mot']); self.assertEqual(g.get_attribute('#e-qos', 'aria-pressed'), 'false'); self.assertIn('[INFO]', e['term'])
        self.clique(g, 'e-re', 1000); self.assertEqual(g.get_attribute('#e-rqt', 'aria-pressed'), 'false'); self.assertFalse(g.evaluate('R.rqt'))

    def test_pertes(self):
        g = self.ouvre(); e = self.clique(g, 'e-be', 8000); perdues, renvoyees = map(int, re.findall(r'\d+', e['bilan'])); self.assertGreater(perdues, 25); self.assertEqual(renvoyees, 0)
        n = [int(v) for v in re.findall(r'image (\d+)', e['term'])]; self.assertTrue(all(b > a for a, b in zip(n, n[1:])))
        e = self.clique(g, 'e-re', 8000); perdues, renvoyees = map(int, re.findall(r'\d+', e['bilan'])); self.assertGreater(perdues, 25); self.assertGreater(renvoyees, 20)
        n = [int(v) for v in re.findall(r'image (\d+)', e['term'])]; self.assertEqual(n, list(range(n[0], n[0] + len(n))), 'en RELIABLE, il ne manque aucun numéro')
        self.assertEqual(g.evaluate('S.n - yolo.suivant + 1 <= 6'), True)

    def test_phrase_vraie_quand_la_file_reste_pleine(self):
        """YOLO aussi rapide que la caméra : une file déjà pleine ne se vide pas ; plus rapide, elle se vide peu à peu."""
        g = self.ouvre(); self.pose(g, 'cam', 10); e = self.joue(g, 5000); self.assertGreater(g.evaluate('yolo.file.length'), 5)
        self.assertNotIn('rien n’attend', e['mot']); self.assertIn('gardent leur retard', e['mot'])
        self.pose(g, 'yolo', 90); self.assertIn('se vide peu à peu', self.joue(g, 100)['mot']); e = self.joue(g, 20000); self.assertEqual(g.evaluate('yolo.file.length'), 0); self.assertIn('rien n’attend', e['mot'])

    def test_reliable_n_empeche_pas_la_file_de_jeter(self):
        g = self.ouvre(); self.clique(g, 'e-re', 3000); self.assertIn('il n’en manque aucune', g.inner_text('#mot')); self.pose(g, 'yolo', 100); e = self.joue(g, 6000)
        self.assertNotIn('manque aucune', e['mot']); self.assertIn('jette toujours les plus vieilles', e['mot'])
        p, r, j = map(int, re.findall(r'\d+', e['bilan'])); self.assertEqual(p, r, 'chaque image perdue est renvoyée'); self.assertGreater(j, 60)

    def test_code_python_du_publisher(self):
        """En RELIABLE, un publisher qui ne garde qu'une image n'a plus rien à renvoyer : le code montré en garde dix."""
        g = self.ouvre(); self.assertIn('depth=1,', g.text_content('#py').split('# yolo_node')[0]); g.click('#pub [data-v=RELIABLE]'); self.assertIn('depth=10,', g.text_content('#py').split('# yolo_node')[0])

    def test_curseurs_au_clavier_et_code_python(self):
        g = self.ouvre(); g.focus('#depth')
        for _ in range(6): g.keyboard.press('ArrowLeft')
        self.assertEqual(g.inner_text('.rg:has(#depth) output'), '4 images'); self.assertIn('depth=4,', g.text_content('#py')); self.assertEqual(self.joue(g, 2500)['age'], '120 ms')
        self.assertEqual(g.get_attribute('#e-10', 'aria-pressed'), 'false')
        g.focus('#yolo'); g.keyboard.press('Home'); e = self.joue(g, 1500); self.assertEqual((e['age'], e['sortie']), ('20 ms', '30 ms')); self.assertIn('rien n’attend', e['mot'])
        g.click('#sub [data-v=RELIABLE]'); self.assertIn('ReliabilityPolicy.RELIABLE)\nself.create_subscription', g.text_content('#py'))

    # ---------- Robustesse ----------
    def test_extremes(self):
        g = self.ouvre()
        for cam in (5, 60):
            for duree in (10, 300):
                for depth in (1, 10):
                    for perte in ('0', '0.2'):
                        with self.subTest(cam=cam, duree=duree, depth=depth, perte=perte):
                            self.pose(g, 'cam', cam); self.pose(g, 'yolo', duree); self.pose(g, 'depth', depth); g.click(f'#perte [data-v="{perte}"]'); e = self.joue(g, 9000)
                            age = int(re.sub(r'\D', '', e['age'])); T0 = 1000 / cam
                            if perte == '0':      # file pleine ou vide : l'encadrement de la page, calculé ici à part
                                bas, haut = ((depth - 1) * T0 + 20, depth * T0 + 20) if duree > T0 else (20, 20)
                                self.assertGreaterEqual(age, bas - 1); self.assertLessEqual(age, haut + 1)
                            else:
                                self.assertGreaterEqual(age, 20)
        self.assertEqual(g.erreurs, [])

    def test_en_pause_les_essais_agissent(self):
        g = self.ouvre(reduced_motion='reduce'); g.wait_for_timeout(200)
        for id, age, mot in [('e-1', '20 ms', 'la plus récente'), ('e-qos', '–', 'yolo_node ne reçoit rien'), ('e-10', '320 ms', 'la plus vieille des 10')]:
            g.click('#' + id); g.wait_for_timeout(120); e = g.evaluate(ETAT); self.assertEqual(e['age'], age); self.assertIn(mot, e['mot'])
        g.click('#e-rqt'); g.wait_for_timeout(120); self.assertTrue(g.evaluate('rqt.recues > 0 && !T.marche'))

    def test_passages_repetes(self):
        g = self.ouvre()
        for tour in range(4):
            for id in ESSAIS + ['e-rqt']:
                self.clique(g, id, 120)
                for autre in ESSAIS:
                    if id in ESSAIS: self.assertEqual(g.get_attribute('#' + autre, 'aria-pressed'), str(autre == id).lower())
        e = self.clique(g, 'e-10', 3000); self.assertEqual((e['age'], e['sortie']), ('320 ms', '420 ms')); self.assertEqual(g.erreurs, [])

    def test_longue_duree(self):
        """Vingt minutes simulées : mêmes valeurs, et rien ne s'accumule en mémoire."""
        g = self.ouvre(); e = self.joue(g, 1_200_000)
        self.assertEqual((e['age'], e['sortie'], e['bilan']), ('320 ms', '420 ms', 'par seconde : 10 images analysées, 20 jetées'))
        self.assertLess(g.evaluate('Math.max(FX.length, SCIE.length, JOURNAL.length, VIGN.size, POS.size, S.H.length, yolo.H.jetee.length, yolo.vol.length)'), 200); self.assertEqual(g.erreurs, [])

    # ---------- Ce qui est dessiné ----------
    def test_les_deux_photos_et_le_cadre(self):
        """En pause : la photo de gauche est celle de maintenant, celle de YOLO est plus vieille, et le cadre pointillé tombe là où est le colis de gauche."""
        g = self.ouvre(); g.click('#e-10'); self.joue(g, 1000); g.click('#lecture'); g.wait_for_timeout(100)
        r = g.evaluate("(() => { const w = yolo.travail, age = S.t - w.m.t; return { age, avance: placeColis(cible, S.t) - placeColis(cible, w.m.t), visible: visibles(w.m.t).includes(cible) }; })()")
        self.assertGreaterEqual(r['age'], 320); self.assertAlmostEqual(r['avance'], r['age'] / 1000, places=6); self.assertTrue(r['visible'])
        teintes = g.evaluate("(() => { const [X, Y, W] = L.pYo, d = kFlux.d, I = kFlux.x.getImageData(X * d, Y * d, W * d, W / 1.5 * d).data; let o = 0, b = 0, v = new Set(); for (let i = 0; i < I.length; i += 4) { if (Math.abs(I[i] - 255) < 12 && Math.abs(I[i + 1] - 154) < 14 && Math.abs(I[i + 2] - 92) < 20) o++; if (Math.abs(I[i] - 143) < 12 && Math.abs(I[i + 1] - 192) < 12 && Math.abs(I[i + 2] - 255) < 12) b++; v.add(I[i] >> 4); } return [o, b, v.size]; })()")
        self.assertGreater(teintes[0], 80, 'cadre orange absent'); self.assertGreater(teintes[1], 40, 'cadre pointillé absent'); self.assertGreater(teintes[2], 8, 'photo vide')

    def test_autres_tailles(self):
        for l, h in [(1920, 1080), (1366, 633), (1280, 600), (1000, 620), (768, 1024), (360, 640)]:
            with self.subTest(l=l, h=h):
                g = self.ouvre(viewport={'width': l, 'height': h}); g.wait_for_timeout(400)
                self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0); self.assertEqual(g.erreurs, [])
                self.assertTrue(g.evaluate('L.pYo[1] + L.pYo[2] / 1.5 < L.H && L.pYo[1] > L.yq + L.vh / 2 && L.case(R.depth - 1).x >= L.yo[0]'), 'le plan se chevauche')

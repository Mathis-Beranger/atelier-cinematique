import cmath, json, math, os, re, unittest
from construire import en64
from pilote import PageDuGlossaire

TAU, TIERS = 2 * math.pi, 2 * math.pi / 3
# window.K : le composant de la page, retrouvé dans React. window.ESPION note ce qui est écrit sur le moteur : noms, étiquettes, flèches, croix, ronds.
PRET = """() => { const r = document.getElementById('dc-root'), F = [r[Object.keys(r).find(k => k.startsWith('__reactContainer'))]], vus = new Set();
  while (F.length && !window.K) { const f = F.pop(); if (!f || vus.has(f)) continue; vus.add(f); for (const o of [f.stateNode, f.stateNode && f.stateNode.logic]) if (o && o.M && o.calcul) window.K = o; F.push(f.child, f.sibling); }
  const L = window.ESPION = { noms: [], etiquettes: [], fleches: [], croix: [], ronds: [] }, sur = x => K.toiles.sur && x === K.toiles.sur.x, avant = (o, m, note) => { const f = o[m]; o[m] = function (x, ...a) { if (sur(x)) note(...a); return f.call(this, x, ...a); }; };
  avant(Coque, 'texte', (s, x, y) => L.noms.push([s, x, y - 1])); avant(Coque, 'etiquette', (s, x, y) => L.etiquettes.push([s, x, y])); avant(K, 'dard', (A, B) => L.fleches.push([...A, ...B]));
  avant(Coque, 'trait', P => { if (P.length === 2) L.croix.push([(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2]); }); avant(Coque, 'rond', (x, y, r) => L.ronds.push([x, y, r])); }"""
# Arrête l'animation, pose l'angle électrique des courants (phi) et ce qu'on veut changer, dessine une image et rend ce qui y est écrit.
FIGE = """([phi, m]) => { K.T.met(false); K.anim = null; if (K.state.marche) K.setState({ marche: false }); Object.assign(K.M, m); if (phi !== null) K.M.phi = phi; if (K.D) { K.D.main = false; K.D.yaw = K.D.pit = 0; } K.fr = 0;
  for (const k in ESPION) ESPION[k].length = 0; K.dessine(); return { ...JSON.parse(JSON.stringify(ESPION)), centre: K.D.ecranXY(0, 0, 0), bout: K.r.bout, n: K.r.n, ar: K.M.ar, un: K.D.un }; }"""
nombre = lambda s: float(re.sub(r'[^\d,.-]', '', s.replace('−', '-')).replace(',', '.'))
fr = lambda x, d: ('−' if round(x, d) < 0 else '') + f'{abs(x):.{d}f}'.replace('.', ',')
ecart = lambda a, b: abs((a - b + math.pi) % TAU - math.pi)


class MoteurAsynchrone(PageDuGlossaire, unittest.TestCase):
    PAGE, ETAPES = 'moteur-asynchrone', ['phase', 'champ', 'rotor', 'glissement', 'moteur']

    def pose(self, etape, taille='ordi', **k):
        g = self.ouvre(taille, etape, **k); g.evaluate(PRET); return g

    def fige(self, g, phi=None, **m):
        v = g.evaluate(FIGE, [phi, m]); self.image(g); return v

    def angle(self, v, x, y):
        """Angle d'un point de l'image autour du centre du moteur : 0 en haut, dans le sens horaire."""
        return math.atan2(x - v['centre'][0], v['centre'][1] - y) % TAU

    def valeurs(self, g):
        """Étape 4 : [champ, rotor, glissement] affichés."""
        return [nombre(t) for t in g.locator('.formule dd:not(:empty)').all_inner_texts()]

    # ---------- Toutes les commandes ----------
    def test_actionne_phase(self): self.actionne(self.ouvre(), 0)
    def test_actionne_champ(self): self.actionne(self.ouvre(), 1)
    def test_actionne_rotor(self): self.actionne(self.ouvre(), 2)
    def test_actionne_glissement(self): self.actionne(self.ouvre(), 3)
    def test_actionne_moteur(self): self.actionne(self.ouvre(), 4)

    # ---------- Étapes 1 et 2 : le champ ----------
    def test_courants_fleches_poles_et_textes_disent_la_meme_chose(self):
        """Une, deux, trois phases, décalées de 120° ou non : champ recalculé ici à partir des courants, puis comparé à tout ce qui est écrit et dessiné."""
        g = self.pose('champ')
        for b in g.locator('.plus').all(): b.click()
        for on, dec in (([1, 0, 0], 120), ([0, 0, 1], 120), ([1, 1, 0], 120), ([0, 1, 1], 120), ([1, 1, 1], 120), ([1, 1, 1], 60), ([1, 1, 1], 180), ([1, 1, 1], 0)):
            g.evaluate('([on, dec]) => K.setState({ on, dec })', [on, dec]); self.image(g)
            for phi in (.25, 1.3, 2.9, 4.4, 5.9):
                with self.subTest(on=on, dec=dec, phi=phi):
                    v, lu = self.fige(g, phi), self.lu(g); I = [math.cos(phi - k * math.radians(dec)) * on[k] for k in range(3)]
                    B = sum(I[k] * cmath.exp(1j * k * TIERS) for k in range(3)); sens = cmath.phase(B) % TAU      # argument : angle horaire depuis le haut
                    self.assertEqual([nombre(t) for t in g.locator('.jauge b').all_inner_texts()], [round(i, 2) + 0 for i in I]); self.assertIn('au maximum ' + fr(abs(B), 2), lu)
                    self.assertAlmostEqual(v['n'], abs(B), 6); self.assertAlmostEqual(math.hypot(*v['bout']), abs(B) * v['un'], 6); self.assertLess(abs(B) * v['un'], 2.63, 'la flèche sort de l’alésage')
                    if abs(B) > .1:
                        self.assertLess(ecart(math.atan2(v['bout'][0], v['bout'][1]), sens), 1e-6)
                        P = {n: self.angle(v, x, y) for n, x, y in v['noms'] if n in 'SN'}; self.assertLess(ecart(P['S'], sens), .01, 'la flèche entre dans le pôle S'); self.assertLess(ecart(P['N'], sens + math.pi), .01)
                    # flèche devant une bobine : règle de la main droite, la spire crée un champ suivant z × (sens du courant devant)
                    bob = [(self.angle(v, (a + c) / 2, (b + d) / 2), cmath.phase(complex(c - a, b - d) * 1j)) for a, b, c, d in v['fleches']]; self.assertEqual(len(bob), 2 * sum(abs(i) > .06 for i in I))
                    for a, axe in bob:
                        k = round(a / (TAU / 6)) % 6; ph = [0, 2, 1, 0, 2, 1][k]; voulu = ph * TIERS + (0 if I[ph] > 0 else math.pi); self.assertLess(ecart(math.pi / 2 - axe, voulu), .02, f'bobine {k}')
                    if sum(on) == 3 and dec == 120:      # la bobine nommée dans la phrase est celle que montre le champ
                        nom = re.search('Le champ pointe vers ([UVW]′?)', lu).group(1); a = next(self.angle(v, x, y) for n, x, y in v['noms'] if n == nom); self.assertLess(ecart(a, sens), math.radians(30.1)); self.assertAlmostEqual(abs(B), 1.5, 9)
        self.assertEqual(g.erreurs, [])

    def test_ce_que_dit_chaque_reglage(self):
        g = self.pose('phase'); self.assertIn('Il bat sur place', self.lu(g)); self.assertIn('Elle ne tourne pas', self.lu(g))
        self.clique(g, 'Phase V'); g.wait_for_timeout(150); self.assertIn('Il tourne mal', self.lu(g)); self.assertIn('Il manque la troisième', self.lu(g))
        self.clique(g, 'Phase W'); g.wait_for_timeout(150); self.assertIn('Il tourne', self.lu(g)); self.assertIn('même longueur, 3000 tr/min', self.lu(g)); self.assertEqual(g.get_attribute('.onglet >> nth=1', 'aria-selected'), 'true', 'trois phases : c’est l’étape 2')
        self.clique(g, 'Aller plus loin', '.cote.g')
        for dec, mots in ((0, ('Champ nul', 'Leur somme est nulle')), (180, ('Il bat sur place', 'passent par zéro au même instant')), (90, ('Il tourne mal', 'la pointe trace une ellipse')), (120, ('même longueur, 3000 tr/min',))):
            self.regle(g, 'Décalage', dec); g.wait_for_timeout(150)
            for m in mots: self.assertIn(m, self.lu(g), dec)
        self.clique(g, 'Échanger V et W'); g.wait_for_timeout(150); self.assertIn('dans l’autre sens', self.lu(g))
        S = [next(self.angle(v, x, y) for n, x, y in v['noms'] if n == 'S') for v in (self.fige(g, 1), g.evaluate('() => { K.pas(.1); }') or self.fige(g))]; self.assertGreater((S[0] - S[1]) % TAU, .05); self.assertLess((S[0] - S[1]) % TAU, 1, 'le champ doit tourner dans le sens antihoraire')
        for p in 'UVW': self.clique(g, 'Phase ' + p)
        g.wait_for_timeout(150); self.assertIn('Pas de champ', self.lu(g)); self.assertIn('Allume une bobine', self.lu(g)); self.assertEqual(g.erreurs, [])

    def test_fleches_bout_a_bout(self):
        """Dès deux phases, étape 1 comprise : la deuxième flèche part du bout de la première, la dernière finit au bout de la rouge."""
        g = self.pose('phase', reduced_motion='reduce'); self.clique(g, 'Phase V'); self.clique(g, 'Aller plus loin', '.cote.g'); bouts = "() => { K.M.phi = .5; K.dessine(); return [K.D.fl[1].g.position.x, K.D.fl[1].g.position.y, ...K.r.tips[0], ...K.r.tips[1], ...K.r.bout]; }"
        x, y, *_ = g.evaluate(bouts); self.assertAlmostEqual(math.hypot(x, y), 0, 6)
        self.clique(g, 'Flèches bout à bout'); x, y, ux, uy, vx, vy, bx, by = g.evaluate(bouts); self.assertGreater(math.hypot(x, y), 1); self.assertAlmostEqual(x, ux, 6); self.assertAlmostEqual(y, uy, 6); self.assertAlmostEqual(vx, bx, 6); self.assertAlmostEqual(vy, by, 6)

    def test_un_sixieme_de_tour(self):
        g = self.pose('champ'); self.clique(g, 'Pause'); g.evaluate('K.M.phi = .3'); fin = 'K.anim === null'
        for nom, voulu in (('en avant', 1), ('en avant', 2), ('en arrière', 1), ('en arrière', 0)):
            self.clique(g, 'Un sixième de tour ' + nom); g.wait_for_function(fin); self.assertAlmostEqual(g.evaluate('K.M.phi'), voulu * math.pi / 3, 6)
        g.evaluate("K.M.sens = -1"); self.clique(g, 'Un sixième de tour en avant'); g.wait_for_function(fin); self.assertAlmostEqual(g.evaluate('K.M.phi'), -math.pi / 3, 6)

    # ---------- Étapes 3 et 4 : le rotor ----------
    def test_poles_barres_et_forces_pour_chaque_nombre_de_poles(self):
        """De 1 à 4 paires de pôles, puis deux phases inversées : S et N là où les courants des bobines les mettent, courant des barres et force d'après v ∧ B et I ∧ B."""
        g = self.pose('glissement')
        for sens in (1, -1):
            for p in (1, 2, 3, 4):
                for phi in (.4, 2.2, 5):
                    with self.subTest(sens=sens, p=p, phi=phi):
                        v = self.fige(g, phi, p=p, sens=sens, n=sens * .9667 * 3000 / p, ar=.3); I = {n: math.cos(phi - k * TIERS) for k, n in enumerate('UVW')}
                        bob = [(self.angle(v, x, y), I[n]) for n, x, y in v['noms'] if n in 'UVW']; self.assertEqual(len(bob), 3 * p); B = lambda a: sum(i * math.cos(p * (a - b)) for b, i in bob) / (1.5 * p)      # champ sortant, 1 au plus
                        for n, x, y in v['noms']:
                            if n in 'SN': self.assertAlmostEqual(B(self.angle(v, x, y)), 1 if n == 'S' else -1, 3)
                        self.assertEqual([sum(n == q for n, *_ in v['noms']) for q in 'SN'], [p, p]); self.assertAlmostEqual(B(phi / p), 1, 3)
                        barres = [math.pi / 2 + .3 + k * TAU / 16 for k in range(16)]; croix = {round((self.angle(v, x, y) - barres[0]) / (TAU / 16)) % 16 for x, y in v['croix'] if math.hypot(x - v['centre'][0], y - v['centre'][1]) > 40}
                        F = {}
                        for a, b, c, d in v['fleches']:
                            m = self.angle(v, a, b); t = (c - a) * math.cos(m) + (d - b) * math.sin(m); F[round((m - barres[0] - .03 * sens) / (TAU / 16)) % 16] = 1 if t > 0 else -1
                        for k, a in enumerate(barres):
                            if abs(B(a)) > .4:      # le champ sort (B > 0) et dépasse la barre dans le sens de rotation : courant vers le fond (croix)
                                self.assertEqual(k in croix, B(a) * sens > 0, f'courant de la barre {k}'); self.assertEqual(F.get(k), sens, f'force sur la barre {k}')
        self.assertEqual(g.erreurs, [])

    def test_couple_et_courants_retrouves_par_un_autre_calcul(self):
        """Catalogue (1450 tr/min, 2,0 et 2,8 fois le couple nominal), puis chaque barre résolue pas à pas comme un circuit R-L que le champ balaie : même courant, même couple moyen."""
        g = self.ouvre(); M = self.calcul(g, 'couple', 'barre', 'force', 'equilibre', 'I_DEM', 'I_NOM', 'G_MAX'); C = lambda gl, p=2, f=50: g.evaluate('([M, d, p, f]) => M.couple(d, p, f)', [M, gl * 3000 / p, p, f])
        for p in (1, 2, 3, 4): self.assertAlmostEqual(C(1 / 30, p), 1, 3); self.assertAlmostEqual(C(1, p), 2, 3); self.assertAlmostEqual(max(C(k / 100, p) for k in range(10, 40)), 2.8, 2)
        self.assertEqual(C(0), 0); self.assertAlmostEqual(g.evaluate('M => M.equilibre(50, 2, 1)', M), 1450, 1); self.assertAlmostEqual(C(.3, 2, 60), C(.3) * (50 / 60) ** 2, 9)
        cages, eff = [(2.2254, .16), (1.3383, .8)], {}
        for gl in (1 / 30, .21, 1):
            psi, i, h, n = 1.1, [0., 0.], .004, int((60 + 10 * TAU / gl) / .004) if gl > .1 else int(75 / .004)
            for _ in range(n):      # temps en radians du réseau ; le champ avance de gl·h sur la barre ; schéma du trapèze
                e0, psi = math.cos(psi), psi - gl * h; e1 = math.cos(psi); i = [(x * (1 - gm * h / 2) - 2 * c * gl * (e0 + e1) * h) / (1 + gm * h / 2) for x, (c, gm) in zip(i, cages)]
            self.assertAlmostEqual(sum(i), g.evaluate('([M, a, d]) => M.barre(a, d, 1, 50)', [M, psi, gl * 3000]), 2, gl)
            B = [g.evaluate('([M, a, d]) => [M.barre(a, d, 2, 50), M.force(a, d, 2, 50)]', [M, k * TAU / 16, gl * 1500]) for k in range(16)]; self.assertAlmostEqual(sum(f for _, f in B) / 16, C(gl), 9, 'la somme des forces redonne le couple'); eff[gl] = math.sqrt(sum(b * b for b, _ in B) / 16)
        self.assertAlmostEqual(eff[1] / eff[1 / 30], g.evaluate('M => M.I_DEM / M.I_NOM', M), 3); self.assertEqual(round(eff[1] / eff[1 / 30], 1), 6.2)

    def test_demarrage_identique_a_30_et_144_images_par_seconde(self):
        """Démarrage à pleine charge, calcul de la page à 30 et à 144 images par seconde, puis l'équation dn/dt = K·(C − charge) intégrée ici."""
        g = self.pose('glissement'); V = {}
        for ips in (30, 144):
            V[ips] = g.evaluate("ips => { K.T.met(false); Object.assign(K.M, { n: 0, phi: 0, ar: 0, f: 50, p: 1, charge: 1, sens: 1, force: false }); const L = []; for (let i = 1; i <= 8 * ips; i++) { K.pas(1 / ips); if (i % ips === 0) L.push([K.M.n, K.M.ar, K.M.phi]); } return L; }", ips)
        C = lambda n: sum(2 * c * a / (1 + a * a) for c, a in ((2.2254, (1 - n / 3000) / .16), (1.3383, (1 - n / 3000) / .8))); n = ar = 0; h = 1 / 2000
        for s in range(8):
            for _ in range(2000): m = n + 840 * (C(n) - 1) * h / 2; n += 840 * (C(m) - 1) * h; ar += TAU * m / 60 / 150 * h
            (a, x, u), (b, y, w) = V[30][s], V[144][s]; self.assertAlmostEqual(a, b, delta=2); self.assertAlmostEqual(b, n, delta=2); self.assertAlmostEqual(x, y, delta=.04); self.assertAlmostEqual(y, ar, delta=.02); self.assertAlmostEqual(u, w, 6)
        self.assertAlmostEqual(b, 2900, delta=.1); self.assertGreater(V[30][0][0], 500, 'il démarre'); self.assertLess(V[30][0][0], 2000, 'on doit voir le démarrage')

    def test_rotor_bloque_puis_libre(self):
        g = self.pose('rotor'); self.fige(g, .7); lu = self.lu(g)
        for m in ('3000 tr/min', '6,2 × le nominal', '2,0 × le nominal', 'Rotor bloqué'): self.assertIn(m, lu)
        v = self.fige(g, .7); sens = [(c - a) * math.cos(m) + (d - b) * math.sin(m) for a, b, c, d in v['fleches'] for m in [self.angle(v, a, b)]]; self.assertTrue(min(sens) < 0 < sum(sens), 'des barres poussent à contresens, la somme entraîne le rotor')
        self.clique(g, 'Libre'); avance = lambda s: g.evaluate("s => { K.T.met(false); for (let i = 0; i < 60 * s; i++) K.pas(1 / 60); }", s); avance(1); self.fige(g); self.assertIn('Il accélère', self.lu(g))
        avance(8); self.fige(g); lu = self.lu(g); self.assertIn('Il se cale à 2900 tr/min. Un écart de 100 tr/min', lu); self.assertIn('Un courant apparaît 1,0 × le nominal', lu); self.assertIn('S’il le rattrapait', lu)
        g.evaluate("() => { K.M.charge = 1.8; for (let i = 0; i < 6; i++) K.pas(1 / 60); }"); self.fige(g); self.assertIn('La charge le ralentit', self.lu(g)); avance(5); self.fige(g); self.assertIn('Il se cale à 2800 tr/min', self.lu(g))
        self.clique(g, 'Bloqué'); self.fige(g); self.assertIn('6,2 × le nominal', self.lu(g))

    # ---------- Étape 4 : l'exemple de l'article, les essais ----------
    def test_exemple_de_l_article(self):
        """L'article : 50 Hz, p = 2, champ à 1500 tr/min, rotor vers 1450, glissement 50 / 1500, soit 3,3 %. La page s'ouvre sur une paire de pôles : 3000 et 2900, même glissement."""
        g = self.pose('glissement'); g.wait_for_timeout(300); self.assertEqual(self.valeurs(g), [3000, 2900, 3.3])
        for b in g.locator('.plus').all(): b.click()
        self.clique(g, '2', '.seg'); g.wait_for_timeout(300); lu = self.lu(g); self.assertEqual(self.valeurs(g), [1500, 1450, 3.3]); self.assertIn('60 × f p = 60 × 50 2', lu); self.assertIn('1500 − 1450 1500', lu); self.assertIn('100 % de son couple nominal, le rotor tourne 50 tr/min moins vite', lu)
        for p, ns, n in ((3, 1000, 967), (4, 750, 725), (1, 3000, 2900)): self.clique(g, str(p), '.seg'); g.wait_for_timeout(300); self.assertEqual(self.valeurs(g), [ns, n, 3.3])
        self.regle(g, 'Fréquence', 25); g.evaluate('K.avance(5)'); g.wait_for_timeout(300); self.assertEqual(self.valeurs(g)[:2], [1500, 1400], 'même écart à U/f constant')

    def test_le_glissement_monte_avec_la_charge(self):
        g = self.pose('glissement', reduced_motion='reduce'); vu = []
        for c in (0, 50, 100, 150, 200): self.regle(g, 'Charge', c); g.wait_for_timeout(250); ns, n, gl = self.valeurs(g); vu.append(gl); self.assertAlmostEqual(gl, 100 * (ns - n) / ns, delta=.1)
        self.assertEqual(vu, sorted(vu)); self.assertEqual(vu[2], 3.3); self.assertGreater(vu[4], 7); self.assertLess(vu[0], .15)

    def test_essais_en_un_clic(self):
        g = self.pose('glissement'); avance = lambda s: (g.evaluate("s => { for (let i = 0; i < 60 * s; i++) K.pas(1 / 60); K.fr = 0; K.encore(); }", s), g.wait_for_timeout(250))
        self.clique(g, 'À vide'); avance(5); self.assertEqual(self.valeurs(g)[1:], [2998, .1]); self.assertIn('il ne reste que les frottements', self.lu(g)); self.regle(g, 'Charge', 100)
        self.clique(g, 'Démarrer de l’arrêt'); g.wait_for_timeout(250); self.assertLess(self.valeurs(g)[1], 1500); self.assertIn('Démarrage :', self.lu(g)); avance(8); self.assertEqual(self.valeurs(g)[1], 2900)
        self.clique(g, 'Inverser deux phases'); g.wait_for_timeout(250); champ, rotor, gl = self.valeurs(g); self.assertLess(rotor, -2000); self.assertGreater(gl, 160); self.assertIn('le champ tourne à l’envers', self.lu(g)); avance(8); self.assertEqual(self.valeurs(g), [3000, 2900, 3.3]); self.assertLess(g.evaluate('K.M.n'), -2899); self.assertIn('dans l’autre sens', self.lu(g))
        self.clique(g, 'Inverser deux phases'); avance(8); self.assertGreater(g.evaluate('K.M.n'), 2899); self.clique(g, 'Aller plus loin', '.cote.g')
        self.clique(g, 'Forcer'); g.wait_for_timeout(250); self.assertEqual(self.valeurs(g), [3000, 3000, 0]); self.assertIn('aucun courant dans les barres, aucun couple', self.lu(g)); self.assertEqual(self.fige(g)['fleches'], [], 'aucune force')
        self.clique(g, 'Lecture'); self.clique(g, 'Forcer'); avance(5); self.assertEqual(self.valeurs(g)[1], 2900); self.clique(g, 'Tourner avec le champ'); g.wait_for_timeout(250); self.assertIn('le rotor recule de 100 tr/min', self.lu(g))
        S = [next(self.angle(v, x, y) for n, x, y in v['noms'] if n == 'S') for v in (self.fige(g, 1), self.fige(g, 3))]; self.assertLess(ecart(*S), .001, 'vu du champ, les pôles ne bougent plus')

    def test_trop_de_charge(self):
        """60 Hz et 200 % : le couple maximal n'est plus que 2,8 × (50/60)² = 1,94 fois le nominal. Le moteur décroche, puis reste bloqué."""
        g = self.pose('glissement'); self.clique(g, 'Aller plus loin', '.cote.g'); self.regle(g, 'Charge', 200); self.regle(g, 'Fréquence', 60)
        vus = g.evaluate("() => { K.T.met(false); const L = []; for (let i = 0; i < 100 && !L.includes('bloqué'); i++) { for (let j = 0; j < 30; j++) K.pas(1 / 60); L.push((K.phrase(3600, K.M.n).match(/décroche|bloqué/) || [''])[0]); } K.fr = 0; K.encore(); return L; }"); self.assertIn('décroche', vus); self.assertEqual(vus[-1], 'bloqué'); g.wait_for_timeout(250); self.assertEqual(self.valeurs(g), [3600, 0, 100]); self.assertIn('bloqué et le moteur chauffe', self.lu(g))

    def test_tous_les_reglages_extremes(self):
        """Chaque coin des réglages, 25 s simulées : le rotor reste entre l'arrêt et le champ, sauf quand la charge dépasse son couple maximal ; aucun nombre cassé."""
        g = self.pose('glissement'); r = g.evaluate("""() => { K.T.met(false); const faux = []; for (const p of [1, 2, 3, 4]) for (const f of [10, 50, 60]) for (const ch of [0, 1, 1.9]) for (const s of [1, -1]) { Object.assign(K.M, { p, f, charge: ch, sens: s, n: 0, force: false }); K.aligne(); for (let i = 0; i < 1500; i++) K.pas(1 / 60); K.fr = 0; K.dessine();
          const ns = 60 * f / p, n = K.M.n * s; if (!(n >= .5 * ns && n < ns) && !(f === 60 && ch === 1.9 && n === 0) || !isFinite(K.M.ar + K.M.phi) || /NaN|undefined/.test(K.phrase(ns, n))) faux.push([p, f, ch, s, n]); } return faux; }"""); self.assertEqual(r, []); self.assertEqual(g.erreurs, [])

    def test_pause(self):
        """En pause, l'image ne se refait plus ; un réglage agit quand même tout de suite."""
        g = self.pose('glissement'); self.clique(g, 'Pause'); g.wait_for_function('() => { const n = K.D.R.info.render.frame, t = performance.now(); if (n !== window.nVu) { window.nVu = n; window.tVu = t; } return t - window.tVu > 400; }'); n, phi = g.evaluate('[K.D.R.info.render.frame, K.M.phi]'); g.wait_for_timeout(500); self.assertEqual(g.evaluate('[K.D.R.info.render.frame, K.M.phi]'), [n, phi])
        self.regle(g, 'Charge', 200); g.wait_for_timeout(250); self.assertEqual(self.valeurs(g)[1], 2768); self.clique(g, 'Inverser deux phases'); g.wait_for_timeout(250); self.assertEqual(self.valeurs(g)[1], 2768); self.assertLess(g.evaluate('K.M.n'), 0); self.assertIn('Lecture', self.lu(g))

    def test_tourner_le_modele(self):
        g = self.pose('glissement'); g.wait_for_timeout(600); g.mouse.move(683, 330); g.mouse.down(); g.mouse.move(603, 380, steps=6); g.mouse.up(); self.image(g); yaw, pit = g.evaluate('[K.D.yaw, K.D.pit]'); self.assertAlmostEqual(yaw, 28, delta=1); self.assertAlmostEqual(pit, 15, delta=1)
        self.clique(g, 'De face'); g.wait_for_function('K.D.yaw === 0 && K.D.pit === 0', timeout=10000)

    # ---------- Étape 5 : le vrai moteur ----------
    def test_noms_sur_leur_piece_24_encoches_et_28_barres(self):
        """Chaque nom vise un point que le masque de sa pièce couvre ; dans la vue de face, 24 encoches, 8 par phase, et 28 barres."""
        g = self.ouvre(); src = self.source()[0]; P = json.loads(re.search(r'pt: (\{.*?\})', src).group(1)); D = 'annexes/wiki/source/images/moteur-asynchrone/'
        lire = lambda nom, pts: g.evaluate("""async ([u, P]) => { const i = new Image(); i.src = 'data:image/webp;base64,' + u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return [i.width, i.height, P.map(([a, b]) => [...x.getImageData(Math.round(a), Math.round(b), 1, 1).data])]; }""", [en64(D + nom + '.webp'), pts])
        self.assertEqual(len(P), 17)
        for nom, (x, y) in P.items():
            w, h, C = lire('masque_' + nom, [(x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]); self.assertEqual((w, h), (1000, 860)); self.assertGreaterEqual(sum(c[3] > 128 for c in C), 5, nom)
        cercle = lambda r: [(500 + r * math.cos(k * TAU / 2880), 487 + r * math.sin(k * TAU / 2880)) for k in range(2880)]; fronts = lambda A: [k for k in range(len(A)) if A[k] and not A[k - 1]]
        bobine, face, cage = [c[3] > 128 for c in lire('masque_face_bobine', cercle(204))[2]], lire('face', cercle(204))[2], [c[3] > 128 for c in lire('masque_face_cage', cercle(155))[2]]
        self.assertEqual(len(fronts(cage)), 28); F = fronts(bobine); self.assertEqual(len(F), 24); teintes = []
        for a in F:
            v = [0, 0, 0]
            for k in range(a, a + 70):
                if bobine[k % 2880]: r, ve, b, _ = face[k % 2880]; v[0 if b > r + 25 and b > ve + 25 else 1 if r > ve + 25 and r > b + 25 else 2] += max(r, ve, b) - min(r, ve, b) > 45
            teintes.append(v.index(max(v)))
        self.assertEqual([teintes.count(k) for k in range(3)], [8, 8, 8])

    def test_vrai_moteur_vues_et_pieces(self):
        g = self.pose('moteur'); g.wait_for_function('K.derV && K.derV.ok'); lu = self.lu(g); self.assertIn('moteur de 3 kW, 1450 tr/min', lu); self.assertIn('8 encoches sur 24', lu)
        noms = lambda: (g.wait_for_timeout(250), g.evaluate('() => { for (const k in ESPION) ESPION[k].length = 0; K.dessine(); return ESPION.etiquettes.map(e => e[0]).sort(); }'))[1]; tous = ['Arbre', 'Bobines', 'Cage du rotor', 'Entrefer', 'Tôles du stator', 'Ventilateur']
        for vue, voulu in (('Ouvert', tous), ('De face', tous[:5]), ('Éclaté', tous), ('Fermé', [])): self.clique(g, vue, '.cote.g'); self.assertEqual(noms(), voulu, vue)
        self.clique(g, 'Cage du rotor', '.cote.d'); self.assertEqual(noms(), ['Cage du rotor'], 'une pièce choisie rouvre le moteur'); self.assertEqual(g.evaluate('K.state.vue'), 'ouvert'); self.clique(g, 'De face', '.cote.g'); self.clique(g, 'Ventilateur', '.cote.d'); self.assertEqual((noms(), g.evaluate('K.state.vue')), (['Ventilateur'], 'ouvert'), 'on ne voit pas le ventilateur de face')
        self.clique(g, 'Ventilateur', '.cote.d'); self.assertEqual(noms(), tous); self.assertEqual(g.erreurs, [])

    def test_vrai_moteur_tourne_a_la_souris(self):
        g = self.pose('moteur'); g.wait_for_function("K.iv && Object.keys(K.iv).filter(k => /^t\\d/.test(k) && K.iv[k].ok).length === 23"); num = "Object.keys(K.iv).find(k => K.iv[k] === K.derV)"; self.assertEqual(g.evaluate(num), 'ouvert'); vues = set()
        self.assertEqual(g.evaluate('new Set(Object.keys(K.iv).filter(k => /^t/.test(k)).map(k => K.iv[k].src)).size'), 23); g.mouse.move(400, 330); g.mouse.down()
        for i in range(1, 25): g.mouse.move(400 + i * 37.5 * .6, 330); self.image(g); vues.add(g.evaluate(num))
        g.mouse.up(); self.assertGreaterEqual(len(vues), 14); self.assertIn('t01', vues); self.assertNotIn('t23', vues); self.assertEqual(self.lu(g, '.barre'), 'glisse sur le moteur pour le tourner')
        self.clique(g, 'Ouvert', '.cote.g'); self.assertEqual(g.evaluate(num), 'ouvert'); self.clique(g, 'Arbre', '.cote.d'); g.mouse.move(683, 330); g.mouse.down(); g.mouse.move(603, 330, steps=4); g.mouse.up(); self.image(g); self.assertEqual(g.evaluate(num), 't22'); self.assertIsNone(g.evaluate('K.state.piece'))

    def test_vrai_moteur_tourne_au_doigt(self):
        """De côté, le doigt tourne le moteur ; de haut en bas, il fait défiler la page."""
        g = self.pose('moteur', 'tel'); g.wait_for_function('K.derV && K.derV.ok'); s = g.context.new_cdp_session(g)

        def glisse(dx, dy):
            s.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 195, 'y': 480}]})
            for i in range(1, 11): s.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 195 + dx * i, 'y': 480 + dy * i}]}); g.wait_for_timeout(16)
            s.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait_for_timeout(200)
        glisse(12, 0); self.assertAlmostEqual(g.evaluate('K.tour'), 120, delta=25); self.assertEqual(g.evaluate('scrollY'), 0); tour = g.evaluate('K.tour'); glisse(0, -20); self.assertGreater(g.evaluate('scrollY'), 100); self.assertLess(abs(g.evaluate('K.tour') - tour), 8)

    # ---------- Sans carte graphique ----------
    def test_sans_webgl(self):
        """Pas de 3D : un mot d'explication, les courbes, les valeurs et les images du vrai moteur marchent."""
        g = self.ouvre(avant="const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : f.call(this, t, ...a); };"); self.assertEqual([e for e in g.erreurs if 'WebGL' not in e], []); g.erreurs.clear(); mot = 'Ton navigateur n’affiche pas la 3D'
        plein = lambda: g.evaluate("() => { const c = document.querySelector('.dock canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 100; return n / (d.length / 4); }")
        for i in range(4): g.locator('.onglets [role=tab]').nth(i).click(); g.wait_for_timeout(200); self.assertIn(mot, self.lu(g)); self.assertGreater(plein(), .005)
        self.assertEqual(self.valeurs(g), [3000, 2900, 3.3]); self.regle(g, 'Charge', 200); g.wait_for_timeout(2500); self.assertEqual(self.valeurs(g)[1], 2768)
        g.locator('.onglets [role=tab]').nth(4).click(); g.wait_for_timeout(500); self.assertNotIn(mot, self.lu(g)); self.assertGreater(g.evaluate("() => { const c = document.querySelector('.vrai'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return n / (d.length / 4); }"), .05); self.assertEqual([e for e in g.erreurs if 'willReadFrequently' not in e], [])

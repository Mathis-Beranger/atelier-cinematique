import math, re, unittest
from pilote import PageDuGlossaire

BE, RE = 'BEST_EFFORT', 'RELIABLE'
# Le temps de la page à la main : il ne passe que par joue(secondes, images par seconde), donc le résultat ne dépend pas de la machine.
# Pendant qu'il passe, les photos ne sont pas redessinées, sauf à la dernière image : des centaines d'images d'affilée bloqueraient une machine chargée.
HORLOGE = """(() => { let t = 0, id = 0; const vrai = window.requestAnimationFrame.bind(window), Q = new Map(), image = () => { const L = [...Q.values()]; Q.clear(); for (const f of L) f(t); };
  performance.now = () => t; window.requestAnimationFrame = f => { Q.set(++id, f); vrai(() => { if (Q.size) image(); }); return id; }; window.cancelAnimationFrame = i => Q.delete(i);
  const P = CanvasRenderingContext2D.prototype, dessine = P.drawImage; let muet = false; P.drawImage = function () { if (!muet) dessine.apply(this, arguments); };
  window.joue = (s, hz) => { for (let i = Math.round(s * hz); i > 0; i--) { t += 1000 / hz; muet = i > 1; image(); } }; })();"""
FILE = """([M, cam, yolo, depth, trajet, fin, autres]) => { const y = new M.Abonne('y', depth, M.BE, yolo), A = [y, new M.Abonne('rqt', 5, M.BE, 2), new M.Abonne('bag', 10, M.BE, 1)], S = new M.Graphe({ periode: 1000 / cam, trajet, abonnes: autres ? A : [y] }), prises = []; let jetees = 0;
  S.quand = (q, a, m) => { if (a !== y) return; if (q === 'prise') prises.push([m.n, S.t]); if (q === 'jetee') jetees++; }; S.avance(fin); return { prises, jetees, n: S.n, garde: Math.max(y.vol.length, y.file.length, y.retenues.length) }; }"""


def prises(cam, yolo, depth, trajet, fin):
    """La file refaite à part, par récurrence sur les dates : l'image n part à (n − 1)·T ; quand YOLO se libère, il prend la plus vieille des depth dernières arrivées."""
    T, L, n, libre = 1000 / cam, [], 0, 0.0
    while True:
        derniere = math.floor((libre - trajet) / T + 1e-9) + 1 if libre >= trajet else 0
        n = max(n + 1, derniere - depth + 1); debut = max(libre, (n - 1) * T + trajet)
        if debut > fin: return L
        L.append((n, debut)); libre = debut + yolo


class Ros2(PageDuGlossaire, unittest.TestCase):
    PAGE, ETAPES = 'ros2', ['noeuds', 'couches', 'file', 'qos']

    def etape(self, nom, taille='ordi', pause=True, avant=''):
        """L'étape, horloge à la main, panneaux « Aller plus loin » ouverts. En pause, chaque réglage mène tout de suite au régime établi (3 s de calcul)."""
        g = self.ouvre(taille, nom, HORLOGE + avant)
        for i in (0, 1): g.locator('button.plus').nth(i).click()
        if pause: self.clique(g, 'Pause')
        self.image(g); return g

    def joue(self, g, s, hz=30): g.evaluate('([s, hz]) => joue(s, hz)', [s, hz]); self.image(g)

    def reponse(self, g): return self.lu(g, '.cote.d')

    def nombre(self, g, nom):
        """Le nombre écrit à droite de nom, dans le panneau de droite."""
        m = re.search(re.escape(nom) + r' ([\d,]+)', self.reponse(g)); self.assertTrue(m, nom + ' : ' + self.reponse(g)); return float(m[1].replace(',', '.'))

    def age(self, g): return int(self.nombre(g, 'Âge de l’image vue par YOLO'))

    # ---------- Toutes les commandes ----------
    def test_actionne_noeuds(self): self.actionne(self.ouvre(), 0)
    def test_actionne_couches(self): self.actionne(self.ouvre(), 1)
    def test_actionne_file(self): self.actionne(self.ouvre(), 2)
    def test_actionne_qos(self): self.actionne(self.ouvre(), 3)

    # ---------- 1. Des nœuds, un topic ----------
    def test_un_abonne_de_plus_ne_change_rien(self):
        g = self.etape('noeuds'); M = self.calcul(g, 'Abonne', 'Graphe', 'BE'); seul, trois = (g.evaluate(FILE, [M, 30, 100, 10, 20, 9000, a]) for a in (False, True)); self.assertEqual(seul, trois); self.assertGreater(seul['n'], 250)
        for essai, sujet, recus in (('Un seul abonné', 'L’abonné reçoit 30 images/s', (30, 0, 0)), ('Trois abonnés', 'Chaque abonné reçoit 30 images/s', (30, 30, 30))):
            self.clique(g, essai); self.assertIn(sujet, re.sub(r'(\d)images', r'\1 images', self.reponse(g))); self.assertEqual(self.nombre(g, 'camera_node publie'), 30)
            self.assertEqual(tuple(self.nombre(g, n + ' reçoit') for n in ('yolo_node', 'rqt', 'ros2 bag')), recus)

    def test_camera_arretee(self):
        g = self.etape('noeuds'); self.clique(g, 'Caméra arrêtée'); t = self.reponse(g); self.assertIn('Les abonnés Ils attendent La caméra est arrêtée, mais aucun autre nœud ne plante.', t)
        for n in ('camera_node publie', 'yolo_node reçoit', 'rqt reçoit', 'ros2 bag reçoit'): self.assertEqual(self.nombre(g, n), 0, n)
        self.regle(g, 'Nombre d’abonnés', 1); self.assertIn('L’abonné Il attend', self.reponse(g)); self.regle(g, 'Nombre d’abonnés', 0); self.assertIn('Personne La caméra est arrêtée', self.reponse(g))
        self.clique(g, 'camera_node'); self.assertIn('Personne camera_node continue d’envoyer', self.reponse(g)); self.assertEqual(self.lu(g, '.term'), '$')
        g = self.etape('noeuds', pause=False); self.clique(g, 'Caméra arrêtée'); vus = []      # les images déjà parties arrivent, puis le terminal ne bouge plus ; relancée, la caméra repart
        for s in (4, 6): self.joue(g, s); vus.append(self.lu(g, '.term'))
        self.assertEqual(*vus); self.assertIn('[INFO]', vus[0]); self.clique(g, 'Trois abonnés'); self.joue(g, 4); self.assertNotEqual(self.lu(g, '.term'), vus[0])

    def test_lignes_du_terminal(self):
        """« image n, colis i à x cm » : l'image n est prise à (n − 1)·33,3 ms, le colis i avance de 1 m/s, 68 cm derrière le précédent ; x est compté depuis le bord gauche d'un champ de 1,30 m."""
        g = self.etape('noeuds', pause=False); self.joue(g, 9); L = re.findall(r'\[INFO\] \[(\d{10}\.\d{3})\] \[yolo_node\]: image (\d+), colis (\d+) à (\d+) cm', self.lu(g, '.term')); self.assertEqual(len(L), 4)
        for heure, n, i, x in L:
            t = (int(n) - 1) / 30; self.assertAlmostEqual(int(x), 100 * (t - (int(i) - 1) * .68 + .65), delta=.51); self.assertAlmostEqual(float(heure) % 1, (t + .02 + .03) % 1, delta=.0011)      # 20 ms de trajet, 30 ms d'analyse
        self.assertEqual([int(l[1]) for l in L], list(range(int(L[0][1]), int(L[0][1]) + 4)))

    # ---------- 2. Les couches ----------
    def test_morceaux_et_debit(self):
        """Hauteur × largeur × 3 octets, coupés tous les 65 500 octets (Fast DDS) ou 1344 octets (Cyclone DDS)."""
        g = self.etape('couches'); vus = {}
        for dds, morceau in (('Fast DDS', 65500), ('Cyclone DDS', 1344)):
            self.clique(g, dds, '[aria-label="Choix du DDS"]')
            for i, (l, h) in enumerate(((320, 240), (640, 480), (1280, 720), (1920, 1080))):
                self.regle(g, 'Taille de l’image', i); t = self.reponse(g).replace('\u202f', '').replace(' ', ''); octets = l * h * 3; n = -(-octets // morceau); vus[dds, i] = n
                q = f'{octets / morceau:.2f}'.replace('.', ','); self.assertIn(f'={q}{n}morceaux', t); self.assertIn(f'À30images/s{octets * 30 / 1e6:.0f}Mo/s', t); self.assertIn(f'UDP, {n} morceaux', self.lu(g, '.quatre'))
                self.assertEqual('C’esttroppouruncâbleà1Gbit/s' in t, octets * 30 > 125e6, (l, h))
        self.assertEqual((vus['Fast DDS', 1], vus['Cyclone DDS', 1]), (15, 686))

    def test_une_ou_deux_machines(self):
        g = self.etape('couches'); self.clique(g, 'Une seule machine'); self.assertIn('La mémoire partagée', self.lu(g, '.quatre')); self.assertEqual(self.nombre(g, 'Paquets UDP pour l’image'), 0); self.assertNotIn('morceaux', self.lu(g))
        self.clique(g, 'Cyclone DDS'); self.assertIn('UDP, 686 morceaux', self.lu(g, '.quatre')); self.clique(g, 'Changer de facteur'); self.assertIn('Cyclone DDS remplace Fast DDS et ton code reste le même.', self.reponse(g))

    def test_domaines_et_ports_de_decouverte(self):
        """Ports RTPS : 7400 + 250 × ROS_DOMAIN_ID."""
        g = self.etape('couches'); self.clique(g, 'Deux groupes séparés'); self.assertIn('Ils ne se voient pas', self.reponse(g)); self.assertIn('Ports de découverte 7400 et 7650', self.reponse(g))
        for i in range(2, 6): self.regle(g, 'ROS_DOMAIN_ID', i); self.assertIn(f'7400 et {7400 + 250 * i}', self.reponse(g)); self.assertIn('Le réseau rien ne part', self.lu(g, '.quatre'))
        self.regle(g, 'ROS_DOMAIN_ID', 0); self.assertNotIn('Ports', self.reponse(g)); self.assertNotIn('rien ne part', self.lu(g))

    def test_les_onze_etapes_du_message(self):
        """Les appels de rclpy et rclcpp, rcl, rmw_fastrtps et rmw_cyclonedds, branches jazzy."""
        g = self.etape('couches'); self.clique(g, '6, des deux côtés')
        for langage, dds in (('Python', 'Fast DDS'), ('C++', 'Cyclone DDS')):
            py, fast = langage == 'Python', dds == 'Fast DDS'
            for q in ('camera_node', 'yolo_node'): g.locator(f'[aria-label="Langage de {q}"] button').nth(0 if py else 1).click()
            self.clique(g, dds, '[aria-label="Choix du DDS"]'); lib, ecrit, lit = 'rclpy' if py else 'rclcpp', 'DataWriter::write_w_timestamp()' if fast else 'dds_write_ts()', 'DataReader::take()' if fast else 'dds_take()'
            voulu = [('1. Ton code', 'publish(image)'), ('2. ' + lib, 'rcl_publish()'), ('3. rcl', 'rmw_publish()'), ('4. rmw', ecrit), ('5. ' + dds, 'message → octets'), ('6. Réseau, UDP', 'octets par morceau'), ('5. ' + dds, 'octets → message'), ('4. rmw', lit), ('3. rcl', 'rmw_take_with_info()'), ('2. ' + lib, 'rcl_take()'), ('1. Ton code', 'def analyse(self, image):' if py else 'void analyse(const Image & im)')]
            while '1. Ton code' not in self.reponse(g) or 'camera_node' not in self.reponse(g): self.clique(g, 'Couche suivante')
            for i, (nom, appel) in enumerate(voulu):
                self.assertIn(nom + ' ', self.reponse(g)); self.assertIn(appel, self.lu(g, '.code')); self.assertIn('Entre les deux nœuds' if i == 5 else 'Côté ' + ('camera_node' if i < 5 else 'yolo_node'), self.reponse(g)); self.clique(g, 'Couche suivante')

    def test_autant_de_morceaux_dessines_qu_annonces(self):
        compte = "const rr = CanvasRenderingContext2D.prototype.roundRect; window.carres = 0; CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { if (Math.abs(h - 1.2 * w) < 1e-9) window.carres++; return rr.apply(this, arguments); };"
        for taille, dds, texte in (('ordi', 'Fast DDS', '15 morceaux'), ('ordi', 'Cyclone DDS', '686 morceaux, 24 dessinés'), ('tel', 'Fast DDS', '15 morceaux, 9 dessinés'), ('tel', 'Cyclone DDS', '686 morceaux, 9 dessinés')):
            with self.subTest(taille=taille, dds=dds):
                g = self.etape('couches', taille, avant=compte); self.clique(g, '6, des deux côtés'); self.clique(g, dds, '[aria-label="Choix du DDS"]'); self.assertEqual(self.lu(g, '.couche.net small'), texte)      # en pause, l'image est montrée sur le réseau
                g.evaluate('() => { carres = 0; }'); self.clique(g, 'Passer en clair'); n = g.evaluate('carres'); self.assertGreater(n, 0); self.assertEqual(n % int(re.findall(r'\d+', texte)[-1]), 0, n); g.context.close()

    # ---------- 3. La file d'attente ----------
    def test_file_de_dix_images(self):
        """L'exemple de l'article : 9 périodes de 33,3 ms et 20 ms de trajet, soit 320 ms à la prise ; 100 ms d'analyse, soit 420 ms à la sortie."""
        g = self.etape('file', pause=False); vus = []
        for s in (.595, .01):      # YOLO finit une image à 2420 ms ; l'étape s'ouvre à 2360 ms, ralentie dix fois
            self.joue(g, s, 200); self.clique(g, 'Pause'); vus.append(self.age(g)); t = self.reponse(g); self.clique(g, 'Lecture')
        self.assertEqual(vus, [420, 320]); self.assertIn('La file est pleine', t); self.assertIn('10 images 30 images/s = 333 ms', t)
        self.assertEqual((self.nombre(g, 'Images analysées'), self.nombre(g, 'Images jetées')), (10, 20))

    def test_essais_de_la_file(self):
        g = self.etape('file')
        for essai, age, analysees, jetees, mot in (('File d’une seule image', (20, 120), 10, 20, 'la nouvelle image remplace l’ancienne'), ('YOLO assez rapide', (20, 50), 30, 0, 'YOLO suit la caméra : rien n’attend.'), ('File de 10 images', (320, 420), 10, 20, 'La file est pleine')):
            self.clique(g, essai); self.assertIn(mot, self.reponse(g)); self.assertTrue(age[0] <= self.age(g) <= age[1], (essai, self.age(g))); self.assertEqual((self.nombre(g, 'Images analysées'), self.nombre(g, 'Images jetées')), (analysees, jetees))

    def test_file_comparee_a_une_autre_simulation(self):
        """Chaque image prise et sa date, contre la récurrence ci-dessus ; file pleine, l'attente reste entre (depth − 1) et depth périodes."""
        g = self.ouvre(); M = self.calcul(g, 'Abonne', 'Graphe', 'BE')
        for cam in (5, 30, 60):
            for yolo in (10, 30, 100, 300):
                for depth in (1, 2, 10):
                    for trajet in (5, 20, 60):
                        with self.subTest(cam=cam, yolo=yolo, depth=depth, trajet=trajet):
                            r, L = g.evaluate(FILE, [M, cam, yolo, depth, trajet, 12001, False]), prises(cam, yolo, depth, trajet, 12001); self.assertEqual([n for n, _ in r['prises']], [n for n, _ in L]); self.assertLess(max(abs(a[1] - b[1]) for a, b in zip(r['prises'], L)), .001)
                            if yolo > 1000 / cam:
                                ages = [t - (n - 1) * 1000 / cam for n, t in L if t > 9000]; self.assertGreaterEqual(min(ages), (depth - 1) * 1000 / cam + trajet - .001); self.assertLessEqual(max(ages), depth * 1000 / cam + trajet + .001)
        r = g.evaluate(FILE, [M, 30, 100, 10, 20, 1_200_000, False]); n, t = r['prises'][-1]; self.assertAlmostEqual(t - (n - 1) * 1000 / 30, 320, places=3); self.assertLessEqual(r['garde'], 10); self.assertAlmostEqual(r['jetees'] / 1200, 20, delta=.1)      # vingt minutes : rien ne dérive

    def test_analysees_et_jetees_font_la_camera(self):
        g = self.etape('file')
        for yolo in (40, 70, 80, 110, 300): self.regle(g, 'Temps d’analyse', yolo); a, j = self.nombre(g, 'Images analysées'), self.nombre(g, 'Images jetées'); self.assertAlmostEqual(a, 1000 / yolo, delta=.051); self.assertAlmostEqual(a + j, 30, delta=.051, msg=yolo)

    def test_file_qui_se_vide(self):
        g = self.etape('file', pause=False); self.regle(g, 'Temps d’analyse', 20); self.joue(g, .3); self.assertIn('la file se vide peu à peu', self.reponse(g)); self.assertEqual(self.nombre(g, 'Images analysées'), 50)
        self.joue(g, 8); self.assertIn('rien n’attend', self.reponse(g)); self.assertEqual(self.nombre(g, 'Images analysées'), 30)
        g = self.etape('file'); self.regle(g, 'Cadence de la caméra', 10); self.assertIn('le retard déjà pris reste', self.reponse(g))

    def test_echelle_du_graphique_entiere(self):
        """À 5 images par seconde l'âge dépasse 1 s : aucun nombre de l'axe n'est coupé au bord."""
        g = self.etape('file', avant="const ft = CanvasRenderingContext2D.prototype.fillText; window.textes = []; CanvasRenderingContext2D.prototype.fillText = function (s, x) { if (this.canvas.closest('.dock')) textes.push([s, this.textAlign === 'right' ? x - this.measureText(s).width : x]); return ft.apply(this, arguments); };")
        self.regle(g, 'Temps d’analyse', 300); self.regle(g, 'Cadence de la caméra', 5); g.evaluate('() => { textes = []; }'); self.regle(g, 'Durée du trajet', 60); T = g.evaluate('textes'); self.assertIn('3000 ms', [s for s, _ in T]); self.assertGreaterEqual(min(x for _, x in T), 0, T)

    # ---------- 4. La QoS ----------
    def test_quatre_couples(self):
        g = self.etape('qos')
        for pub, sub, passe in ((BE, BE, True), (RE, BE, True), (RE, RE, True), (BE, RE, False)):
            with self.subTest(pub=pub, sub=sub):
                for q, v in (('proposée par camera_node', pub), ('demandée par yolo_node', sub)): self.clique(g, v, f'[aria-label="Fiabilité {q}"]')
                self.assertIn('Tout passe' if passe else 'Rien ne passe yolo_node exige RELIABLE et camera_node ne le garantit pas.', self.reponse(g)); self.assertEqual(self.nombre(g, 'Reçues') > 80, passe); self.assertEqual(self.lu(g, '.cas.ici'), 'passe' if passe else 'rien')
                self.assertEqual(g.locator('.term').count(), 0 if passe else 1); self.assertEqual(passe, not (pub == BE and sub == RE))

    def test_avertissement_mot_pour_mot(self):
        """Texte de rclpy (event_handler.py, branche jazzy)."""
        g = self.etape('qos'); self.clique(g, 'Réglages incompatibles'); self.assertRegex(self.lu(g, '.term .w'), r"^\[WARN\] \[\d{10}\.\d{3}\] \[yolo_node\]: New publisher discovered on topic '/image_raw', offering incompatible QoS\. No messages will be received from it\. Last incompatible policy: RELIABILITY$")

    def test_pertes(self):
        """BEST_EFFORT oublie, RELIABLE renvoie et rend les images dans l'ordre : chacune attend la précédente, et chaque perte coûte deux trajets."""
        g = self.etape('qos'); self.clique(g, 'Pertes, BEST_EFFORT'); self.assertIn('oubliée', self.reponse(g)); self.assertGreater(self.nombre(g, 'Perdues en route'), 10); self.assertEqual(self.nombre(g, 'Renvoyées'), 0)
        self.clique(g, 'Pertes, RELIABLE'); self.assertIn('Il n’en manque aucune', self.reponse(g)); self.assertGreater(self.nombre(g, 'Renvoyées'), 10); self.assertEqual(self.nombre(g, 'Renvoyées'), self.nombre(g, 'Perdues en route')); self.assertIn('l’image arrive 40 ms plus tard que prévu', self.lu(g, '.dock'))
        self.clique(g, BE, '[aria-label="Fiabilité demandée par yolo_node"]'); self.assertIn('il faut RELIABLE des deux côtés', self.reponse(g)); self.assertEqual(self.nombre(g, 'Renvoyées'), 0)
        M = self.calcul(g, 'Abonne', 'Graphe', 'RE'); r = g.evaluate("""M => { const y = new M.Abonne('y', 10, M.RE, 20), S = new M.Graphe({ offre: M.RE, perte: .3, trajet: 20, abonnes: [y] }), P = {}, D = []; S.quand = (q, a, m) => { if (q === 'perdue') P[m.n] = (P[m.n] || 0) + 1; if (q === 'recue') D.push([m.n, S.t]); }; S.avance(20000); return [P, D]; }""", M); date = 0
        self.assertEqual([n for n, _ in r[1]], list(range(1, len(r[1]) + 1))); self.assertGreater(len(r[1]), 580)
        for n, t in r[1]: date = max(date, (n - 1) * 1000 / 30 + 20 + 40 * r[0].get(str(n), 0)); self.assertAlmostEqual(t, date, places=3)

    def test_reliable_n_empeche_pas_la_file_de_deborder(self):
        g = self.etape('qos'); self.clique(g, 'Pertes, RELIABLE'); self.regle(g, 'Durée du trajet', 60); self.regle(g, 'Part des images perdues', 50); t = self.reponse(g); self.assertIn('la file déborde et jette les plus vieilles', t); self.assertNotIn('manque aucune', t)
        self.regle(g, 'Durée du trajet', 20); self.clique(g, 'Pertes, RELIABLE'); self.assertIn('Il n’en manque aucune', self.reponse(g))

    # ---------- Le temps et le code ----------
    def test_meme_resultat_a_30_et_144_images_par_seconde(self):
        for etape, essai in (('noeuds', 'Trois abonnés'), ('couches', '6, des deux côtés'), ('file', 'File d’une seule image'), ('qos', 'Pertes, RELIABLE')):
            vus = []
            for hz in (30, 144): g = self.etape(etape, pause=False); self.clique(g, essai); self.joue(g, 3, hz); self.clique(g, 'Pause'); vus.append(self.lu(g)); g.context.close()
            self.assertEqual(*vus, etape)

    def test_pause(self):
        for etape in self.ETAPES:
            g = self.etape(etape, pause=False); self.clique(g, '6, des deux côtés') if etape == 'couches' else None; avant = self.lu(g); self.joue(g, 2.5); self.clique(g, 'Pause'); fige = self.lu(g); self.assertNotEqual(avant.replace('Pause', 'Lecture'), fige, etape); self.joue(g, 5); self.assertEqual(self.lu(g), fige, etape); self.clique(g, 'Lecture'); self.joue(g, 2.3); self.assertNotEqual(self.lu(g).replace('Pause', 'Lecture'), fige, etape); g.context.close()

    def test_code_python(self):
        """Le code affiché est du Python valable et suit les réglages ; en RELIABLE, camera_node garde dix images pour pouvoir les renvoyer."""
        g = self.etape('qos')
        for pub, sub, garde in ((BE, BE, 1), (RE, RE, 10)):
            for q, v in (('proposée par camera_node', pub), ('demandée par yolo_node', sub)): self.clique(g, v, f'[aria-label="Fiabilité {q}"]')
            self.clique(g, 'Sources et simplifications'); code = '\n'.join(g.locator('.py').first.locator('div').all_text_contents()); self.clique(g, 'Fermer'); compile(code, 'page', 'exec'); envoie, recoit = code.split('# yolo_node')
            self.assertIn(f'QoSProfile(depth={garde},\n    reliability=ReliabilityPolicy.{pub})', envoie); self.assertIn(f'QoSProfile(depth=10,\n    reliability=ReliabilityPolicy.{sub})', recoit)

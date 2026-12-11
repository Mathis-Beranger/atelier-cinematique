"""Fabrique des composants (fabriquer.py) : générateurs de fiches, empreintes, désignation des fiches, planche d'aperçus. Sans Blender.

outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_fabriquer.py
"""
import json, os, sys, tempfile, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import fabriquer as F


class Generateurs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.avant = {f: os.stat(os.path.join(F.SPECS, f)).st_mtime_ns for f in os.listdir(F.SPECS) if f.endswith('.json')}
        cls.G = F.generateurs()

    def test_fiches_a_jour(self):
        perimees = [f'{f} ({g["generateur"]})' for f, g in self.G.items() if not g['a_jour']]
        self.assertEqual(perimees, [], 'fiches qui ne sont plus celles que leur générateur écrit : relancer le générateur, ou reporter dans '
                                       'le générateur la retouche faite à la main (outils/modeles/fabriquer.py etat)')

    def test_chaque_generateur_ecrit_une_fiche(self):
        scripts = {f for f in os.listdir(os.path.join(F.SPECS, 'generateurs')) if f.endswith('.py')}
        self.assertEqual({g['generateur'] for g in self.G.values()}, scripts)
        for f in self.G:
            self.assertTrue(os.path.isfile(os.path.join(F.SPECS, f)), f)

    def test_le_depot_n_est_pas_touche(self):
        apres = {f: os.stat(os.path.join(F.SPECS, f)).st_mtime_ns for f in os.listdir(F.SPECS) if f.endswith('.json')}
        self.assertEqual(apres, self.avant)

    def test_regenerer_ne_reecrit_que_les_fiches_perimees(self):
        with tempfile.TemporaryDirectory() as t:
            for f, texte in (('a.json', 'vieux\n'), ('b.json', 'bon\n')):
                with open(os.path.join(t, f), 'w', encoding='utf-8', newline='') as h:
                    h.write(texte)
            G = {'a.json': {'generateur': 'g.py', 'a_jour': False, 'texte': 'neuf\n'}, 'b.json': {'generateur': 'g.py', 'a_jour': True, 'texte': 'bon\n'}}
            self.assertEqual(F.regenerer(G, [os.path.join(t, 'a.json'), os.path.join(t, 'b.json'), os.path.join(t, 'sans_generateur.json')], t), ['a.json'])
            with open(os.path.join(t, 'a.json'), 'rb') as h:
                self.assertEqual(h.read(), b'neuf\n')
            self.assertTrue(G['a.json']['a_jour'])


class Empreintes(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.fiche = os.path.join(self.t.name, 'essai.json')
        self.ecrire('{"identite": {"nom": "essai", "cle": "es"}, "x": 1}\n')
        self.sorties = {1: os.path.join(self.t.name, 'f1'), 2: os.path.join(self.t.name, 'f2')}
        for d in self.sorties.values():
            os.makedirs(d)
        self.k = dict(code=(), mat='matières')

    def ecrire(self, texte, chemin=None):
        with open(chemin or self.fiche, 'wb') as f:
            f.write(texte.encode('utf-8'))

    def test_empreinte_suit_la_fiche_la_finesse_et_les_matieres(self):
        e = F.empreinte(self.fiche, 1, **self.k)
        self.assertEqual(e, F.empreinte(self.fiche, 1, **self.k))
        self.assertNotEqual(e, F.empreinte(self.fiche, 2, **self.k))
        self.assertNotEqual(e, F.empreinte(self.fiche, 1, code=(), mat='autres matières'))
        self.ecrire('{"identite": {"nom": "essai", "cle": "es"}, "x": 1}\r\n')             # fins de ligne : sans effet
        self.assertEqual(e, F.empreinte(self.fiche, 1, **self.k))
        self.ecrire('{"identite": {"nom": "essai", "cle": "es"}, "x": 2}\n')
        self.assertNotEqual(e, F.empreinte(self.fiche, 1, **self.k))

    def test_empreinte_suit_le_constructeur(self):
        self.assertNotEqual(F.empreinte(self.fiche, 1, code=(), mat='m'), F.empreinte(self.fiche, 1, code=('faire_composant.py',), mat='m'))
        for c in F.CODE:
            self.assertTrue(os.path.isfile(os.path.join(ICI, *c.split('/'))), c)

    def test_etats_d_une_finesse(self):
        etat = lambda: F.etat_finesse(self.fiche, 1, self.sorties, **self.k)
        glb = F.chemins(self.fiche, 1, self.sorties)[0]
        self.assertEqual(etat(), 'absente')
        self.ecrire('glb 1', glb)
        self.assertEqual(etat(), 'a_refaire')                                            # construit sans la fabrique : pas d'empreinte
        F.marquer(self.fiche, 1, True, 'contrôle : OK', self.sorties, **self.k)
        self.assertEqual(etat(), 'ok')
        self.assertEqual(F.etat_finesse(self.fiche, 2, self.sorties, **self.k), 'absente')
        self.ecrire('glb 2', glb)                                                        # GLB refait ailleurs (faire_composant.py seul)
        self.assertEqual(etat(), 'a_refaire')
        F.marquer(self.fiche, 1, False, 'contrôle : ÉCHEC', self.sorties, **self.k)
        self.assertEqual(etat(), 'echec')
        self.ecrire('{"identite": {"nom": "essai", "cle": "es"}, "x": 3}\n')             # fiche retouchée
        self.assertEqual(etat(), 'a_refaire')

    def test_apercus_a_jour_si_la_planche_suit_le_glb(self):
        glb = os.path.join(self.t.name, 'm.glb')
        self.ecrire('glb', glb)
        self.assertFalse(F.apercus_a_jour(self.t.name, 'essai', glb))
        p = os.path.join(self.t.name, 'planche_essai.png')
        self.ecrire('png', p)
        os.utime(p, (os.path.getmtime(glb) + 5,) * 2)
        self.assertTrue(F.apercus_a_jour(self.t.name, 'essai', glb))
        os.utime(p, (os.path.getmtime(glb) - 5,) * 2)
        self.assertFalse(F.apercus_a_jour(self.t.name, 'essai', glb))


class Designation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.R = F.lire_json(F.REGISTRE)

    def test_fiches_du_registre_existent(self):
        for fiche, cles in F.cles_registre(self.R).items():
            self.assertTrue(os.path.isfile(os.path.join(F.RACINE, *fiche.split('/'))), (fiche, cles))

    def test_resoudre(self):
        toutes = F.resoudre(['tout'], self.R)
        self.assertEqual(len(toutes), len([f for f in os.listdir(F.SPECS) if f.endswith('.json')]))
        frein = os.path.join(F.SPECS, 'frein_j3_sr3ia.json')
        for a in ('frein_j3', 'frein_j3_sr3ia', 'frein_j3_sr3ia.json', frein):                # clé du registre, nom, fichier, chemin
            self.assertEqual([os.path.normcase(f) for f in F.resoudre([a], self.R)], [os.path.normcase(frein)], a)
        self.assertEqual(len(F.resoudre(['frein_j3', frein, 'frein_j3_sr3ia'], self.R)), 1)   # sans doublon
        with self.assertRaises(SystemExit):
            F.resoudre(['inconnu'], self.R)
        with self.assertRaises(SystemExit):
            F.resoudre(['hd'], self.R)                                                         # organe du registre sans fiche

    def test_finesses(self):
        R = {'organes': {'petit': {'fiche': 'outils/modeles/specs/frein_j3_sr3ia.json', 'finesse_site': 1},
                         'grand': {'fiche': 'outils/modeles/specs/servomoteur_fanuc_b04is.json'}}}
        frein, servo = (os.path.join(F.SPECS, f) for f in ('frein_j3_sr3ia.json', 'servomoteur_fanuc_b04is.json'))
        self.assertEqual(F.finesses(frein, None, R), (1,))                                    # le site prend la finesse 1
        self.assertEqual(F.finesses(servo, None, R), (1, 2))
        self.assertEqual(F.finesses(frein, 'tout', R), (1, 2))
        self.assertEqual(F.finesses(servo, '2', R), (2,))
        self.assertEqual(F.finesses(os.path.join(F.SPECS, 'roulement_rouleaux_croises_thk_ru66.json'), None, R), (1, 2))   # hors du registre


class Planche(unittest.TestCase):
    def test_reunit_les_vues_dans_l_ordre(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as t:
            self.assertIsNone(F.planche(t, 'es', 'essai'))
            couleurs = {'coupe': (0, 0, 255), 'sortie': (255, 0, 0), 'zoom_dents': (0, 255, 0), 'entree': (255, 255, 0)}
            for nom, c in couleurs.items():
                Image.new('RGB', (150, 110), c).save(os.path.join(t, f'es_{nom}.png'))
            Image.new('RGB', (150, 110), (9, 9, 9)).save(os.path.join(t, 'esx_sortie.png'))    # autre clé : hors de la planche
            p = F.planche(t, 'es', 'essai', colonnes=2, largeur=200)
            self.assertEqual(os.path.basename(p), 'planche_essai.png')
            with Image.open(p) as im:
                self.assertEqual(im.size, (10 + 2 * 210, 10 + 2 * (150 + 34 + 10)))
                centre = lambda i: im.getpixel((10 + (i % 2) * 210 + 100, 10 + (i // 2) * 194 + 75))
                # vues générales d'abord (sortie, entrée, …, coupe), puis les gros plans de la fiche
                self.assertEqual([centre(i) for i in range(4)], [couleurs[n] for n in ('sortie', 'entree', 'coupe', 'zoom_dents')])


if __name__ == '__main__':
    unittest.main()

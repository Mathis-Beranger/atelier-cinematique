"""Registre des organes (organes_atelier.json), table ORG de l'atelier (src/app/09_organes.js) et outil d'intégration des composants.

outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_integrer_composant.py
"""
import json, os, re, sys, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import integrer_composant as I
import faire_atelier_glb as F


class Registre(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.R = I.lire_registre()

    def test_table_org_a_jour(self):
        with open(I.ORG_JS, encoding='utf-8') as f:
            self.assertEqual(f.read(), I.texte_js(self.R),
                             'src/app/09_organes.js ne suit pas le registre : outils/.venv/Scripts/python.exe outils/modeles/integrer_composant.py --js')

    def test_organes_types_inchanges(self):
        # réducteurs et vis d'avant tels que faire_atelier_glb.py les décrivait en dur ; le servomoteur générique est remplacé par les βiS
        self.assertEqual(list(F.ORGANES)[:3], ['hd', 'rv', 'vis'])
        self.assertEqual(F.ORGANES['hd'], ('reducteur_harmonique_csf20_entier.glb', {'tourne': ('hd_generateur_onde',)}, (),
                                           ('billes', 'cage', 'oldham', 'circlip', 'rondelle', 'joint_torique', 'vis_'), {}))
        self.assertEqual(F.PIVOTS['vis'], {'mot3': (92, -26, 0), 'mot4': (92, 26, 0)})
        self.assertEqual(F.ABSENTES['vis'], ('tige', 'gorge_helicoidale', 'cannelure', 'cannelure_2', 'cannelure_3'))
        self.assertEqual(F.QUALITES['autonome']['ao_organes']['hd'], (9, 12)); self.assertEqual(F.QUALITES['site']['ao_organes']['hd'], (9, 6))
        self.assertEqual(F.niveau_site('vis', 'fixe'), 'interieur'); self.assertEqual(F.niveau_site('hd', 'fixe'), 'atelier')
        # l'organe type « servo » (axes pas encore à leur taille, 2R, Delta) est un alias d'un moteur du GLB, vu dès la première image
        n = self.R['alias']['servo']['n']
        self.assertIn(n, F.ORGANES); self.assertEqual(F.niveau_site(n, 'fixe'), 'atelier')

    def test_entrees_completes(self):
        for k, e in self.R['organes'].items():
            with self.subTest(organe=k):
                self.assertRegex(k, r'^[a-z][a-z0-9_]*$')
                self.assertIn(e['famille'], I.FAMILLES)
                self.assertTrue(e['fichier'].endswith('_entier.glb'))
                self.assertEqual(set(e['ao']), {'autonome', 'site'})
                self.assertIn(e['niveau'], ('atelier', 'interieur'))
                js = e.get('js', {})
                if k not in I.FAMILLES:                                  # taille réelle : posée à l'échelle 1 par axe() ou organ()
                    self.assertEqual(len(js.get('z', [])), 2); self.assertGreater(js['z'][1], js['z'][0])
                    for s in js.get('subs', []):
                        re.compile(s['re'])

    def test_alias(self):
        # taille d'attente : nœud d'un organe du GLB, même famille, sans fichier propre (faire_atelier_glb ne la voit pas)
        for k, e in self.R.get('alias', {}).items():
            with self.subTest(alias=k):
                self.assertNotIn(k, self.R['organes'])
                self.assertIn(e['n'], self.R['organes'])
                self.assertEqual(e['famille'], self.R['organes'][e['n']]['famille'])
                self.assertNotIn(k, F.ORGANES)
                js = e['js']
                if 'cadre' in js:                                    # organe type : ramené aux cotes d'avant, étiré par axe()
                    self.assertEqual(set(js['cadre']), {'r', 'z', 'dz'}); continue
                self.assertGreater(js['z'][1], js['z'][0])
                if e['famille'] == 'servo':
                    self.assertTrue(js['z'][0] < js['appui'] < js['z'][1])

    def test_fiche_lue_sans_construire(self):
        # l'outil lit une fiche (spec_composant, lecture seule) : la vis BNS 2020A sert d'exemple
        spec = os.path.join(ICI, 'specs', 'vis_a_billes_cannelee_thk_bns2020a.json')
        glb = os.path.join(I.PROCEDURAUX['autonome'], 'scara_vis_a_billes_cannelee_entier.glb')
        if not (os.path.exists(spec) and os.path.exists(glb)):
            self.skipTest('fiche ou GLB absent')
        e = I.entree(I.charger_fiche(spec), 'vis', 'vis', 'interieur', glb, {'js': {'appui': 12}})
        self.assertEqual(e['mobiles']['vis'], ['scara_j3j4_ecrou_vis'])
        self.assertEqual(e['js']['appui'], 12)                           # champ posé à la main : gardé
        self.assertEqual(e['js']['meca']['N'], 2.5)
        self.assertIn('tige', e['absentes'])
        self.assertTrue(all(x.startswith('^') for x in e['retires']))


if __name__ == '__main__':
    unittest.main()

"""Lois de l'écorché vivant (src/app/09_scene.js), exécutées seules avec Node : rapports visuels et trains d'engrenages.

Le bloc compris entre les marques « @ecorche » et « @fin-ecorche » est extrait du source et évalué tel quel.
Node est requis : son absence fait échouer les tests (pas d'omission silencieuse).
"""
import json, os, re, shutil, subprocess, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(ICI, '..', 'src', 'app', '09_scene.js')
NODE = shutil.which('node')


class Lois(unittest.TestCase):
    def js(self, expr):
        self.assertIsNotNone(NODE, 'Node introuvable : il est requis pour ces tests')
        with open(SOURCE, encoding='utf-8') as f:
            bloc = re.search(r'// @ecorche\n(.*?)// @fin-ecorche', f.read(), re.S).group(1)
        r = subprocess.run([NODE, '-'], input=bloc + f'console.log(JSON.stringify({expr}));', capture_output=True,
                           text=True, encoding='utf-8')
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout)

    def test_RapportVisuel_PlafonneAUnQuartDeTourParImage(self):
        for vmax in (1, 150, 180, 240, 300, 400, 450, 500, 900, 2700):
            k = self.js(f'ecoRapport({vmax})')
            self.assertGreaterEqual(k, 1, vmax)
            self.assertLessEqual(k, 8, vmax)
            self.assertLessEqual(k * vmax / 30, 90, vmax)

    def test_RapportVisuel_ValeursDesAxesDeDYN(self):
        self.assertEqual(self.js('[180, 300, 450, 500].map(ecoRapport)'), [8, 8, 6, 5])

    def test_RV_RoueEtSoleil_RapportInverseDesDents(self):
        r = self.js('ecoRV(10, 5)')
        self.assertEqual((r['entree'], r['sortie']), (50, 10))
        # dans le repère du porte-satellites : sens opposés, 34 dents contre 30
        self.assertAlmostEqual(r['roue'] / (r['entree'] - r['sortie']), -34 / 30, places=12)

    def test_RV_AxeImmobile_RienNeTourne(self):
        r = self.js('ecoRV(0, 5)')
        self.assertTrue(all(v == 0 for v in r.values()), r)

    def test_Poignet_RenvoiCourroieEtCoupleConique(self):
        for q5, q6 in ((0, 10), (20, 0), (-35, 70)):
            r = self.js(f'ecoPoignet({q5}, {q6}, 4)')
            # renvoi conique 1:1 du moteur, courroie 16/35 jusqu'à l'arbre de l'axe 5 (repère de l'avant-bras), roue de 28 dents contre le pignon de sortie de 13 (repère du poignet)
            self.assertAlmostEqual(r['moteur'], r['arbre'], places=9)
            self.assertAlmostEqual(r['roue'] * 35, r['arbre'] * 16, places=9)
            self.assertAlmostEqual((r['roue'] - q5) * 28, -r['sortie'] * 13, places=9)

    def test_Poignet_Axe5Seul_LeMoteur6CompenseEtLaSortieRestePosee(self):
        r = self.js('ecoPoignet(30, 0, 4)')
        self.assertEqual(r['sortie'], 0)
        self.assertGreater(abs(r['moteur']), 0)

    def test_Poignet_PireCas_MoteurSousUnQuartDeTour(self):
        k = self.js('ecoPoignetK(300, 400)')
        self.assertGreaterEqual(k, 1)
        r = self.js(f'ecoPoignet({300 / 30}, {400 / 30}, {k})')
        self.assertLessEqual(max(abs(v) for v in r.values()), 90)

    def test_Vis_CannelureAUnPourUnEtPouliesA2_5(self):
        r = self.js('ecoVis(0, 90, 0.6)')
        self.assertEqual((r['cannelure'], r['vis'], r['mot4'], r['mot3']), (90, 90, 225, 225))
        r = self.js('ecoVis(100, 0, 0.6)')
        self.assertEqual((r['cannelure'], r['mot4']), (0, 0))
        self.assertAlmostEqual(r['mot3'], 2.5 * r['vis'])

    def test_Vis_PireCas_PouliesMotricesSousUnQuartDeTour(self):
        kv = self.js('ecoVisK(800, 600)')
        self.assertAlmostEqual(kv, 0.6)
        r = self.js(f'ecoVis({800 / 30}, {600 / 30}, {kv})')
        self.assertLessEqual(max(abs(v) for v in r.values()), 90 + 1e-9)

    def test_Vis_AxeLent_PasReelConserve(self):
        self.assertEqual(self.js('ecoVisK(1, 1)'), 360 / 20)      # pas de la BNS 2020 (ECO.pas)


if __name__ == '__main__':
    unittest.main()

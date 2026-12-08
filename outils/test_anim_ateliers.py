"""Lois d'animation des ateliers (src/app/09_scene.js), exécutées seules avec Node.

Le bloc compris entre les marques « @anim-ateliers » et « @fin-anim-ateliers » est extrait du source et évalué tel quel.
Node est requis : son absence fait échouer les tests (pas d'omission silencieuse).
"""
import json, os, re, shutil, subprocess, unittest

SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'app', '09_scene.js')
NODE = shutil.which('node')


class AnimAteliers(unittest.TestCase):
    def js(self, expr):
        self.assertIsNotNone(NODE, 'Node introuvable : il est requis pour ces tests')
        with open(SOURCE, encoding='utf-8') as f:
            bloc = re.search(r'// @anim-ateliers\n(.*?)// @fin-anim-ateliers', f.read(), re.S).group(1)
        code = 'const LIFT = 40;\n' + bloc + f'console.log(JSON.stringify({expr}));'
        r = subprocess.run([NODE, '-'], input=code, capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout)

    def test_Rampe_MonteEtDescendAuxDureesDonnees(self):
        self.assertAlmostEqual(self.js('rampe(0, 1, 0.05, 0.2, 0.4)'), 0.25)
        self.assertAlmostEqual(self.js('rampe(1, 0, 0.1, 0.2, 0.4)'), 0.75)

    def test_Rampe_ArriveExactementSansDepasser(self):
        self.assertEqual(self.js('[rampe(0.9, 1, 0.1, 0.2, 0.4), rampe(0.1, 0, 5, 0.2, 0.4), rampe(1, 1, 0.1, 0.2, 0.4)]'), [1, 0, 1])

    def test_Rampe_DureeNulle_NeBougePas(self):
        self.assertEqual(self.js('rampe(0.4, 1, 0, 0.2, 0.4)'), 0.4)

    def test_Lisse_BornesEtMilieu(self):
        self.assertEqual(self.js('[lisse(-1), lisse(0), lisse(0.5), lisse(1), lisse(3)]'), [0, 0, 0.5, 1, 1])

    def test_DureeDePose_BorneeEtCroissante(self):
        d = self.js('[0, 1, 40, 150, 5000].map(poseDuree)')
        self.assertEqual((d[0], d[-1]), (0.12, 0.6))
        self.assertEqual(d, sorted(d))

    def test_DureeDePose_PremiereImageSousUnDemiMillimetre(self):
        for d in (0.5, 2, 12, 40, 150):
            self.assertLess(self.js(f'{d} * lisse(0.0167 / poseDuree({d}))'), 0.5, d)

    def test_Verin_ReposEnHautEtContactAMiCourse(self):
        self.assertEqual(self.js('[verinZ(0, 12), verinZ(0.5, 12), verinZ(1, 12), verinZ(2, 12)]'), [40, 12, 40, 40])

    def test_PriseParVentouse_LaPieceAttendLeContactPuisSuit(self):
        # pièce de 8 mm posée à z = 4 : immobile jusqu'au contact, puis sous la ventouse
        self.assertEqual(self.js('[0, 0.25, 0.5, 1].map(u => pieceVerin(u, true, 4, 8))'), [4, 4, 4, 32])

    def test_DeposeParVentouse_LaPieceDescendPuisReste(self):
        self.assertEqual(self.js('[0, 0.5, 0.75, 1].map(u => pieceVerin(u, false, 4, 8))'), [32, 4, 4, 4])

    def test_PriseEtDepose_SansSautEntreDeuxImages(self):
        for prise in ('true', 'false'):
            for z, h in ((0, 6), (12, 8), (36, 10)):       # dont une pièce dont le dessus dépasse le repos du vérin
                t = self.js(f'Array.from({{length: 2001}}, (_, i) => pieceVerin(i / 2000, {prise}, {z}, {h}))')
                self.assertLess(max(abs(b - a) for a, b in zip(t, t[1:])), 0.1, (prise, z, h))


if __name__ == '__main__':
    unittest.main()

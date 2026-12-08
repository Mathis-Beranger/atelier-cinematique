"""Suiveur de la posture affichée et course de la pince (src/app/02_etat.js), exécutés seuls avec Node.

Le bloc compris entre les marques « @mouvement » et « @fin-mouvement » est extrait du source et évalué tel quel.
Node est requis : son absence fait échouer les tests (pas d'omission silencieuse).
"""
import json, os, re, shutil, subprocess, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(ICI, '..', 'src', 'app', '02_etat.js')
NODE = shutil.which('node')

PREAMBULE = """
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const R = { joints: [{ min: -170, max: 170 }], vmax: [150], amax: [600], q: [0], qv: null, qvd: null, grip: 0, gripV: 0, gripA: null };
// joue n images de dt secondes et rend la trace des positions affichées
const joue = (n, dt, calme = false) => { const t = []; for (let i = 0; i < n; i++) { suivre(R, dt, calme); t.push(R.qv[0]); } return t; };
"""


class Base(unittest.TestCase):
    def js(self, code):
        self.assertIsNotNone(NODE, 'Node introuvable : il est requis pour ces tests')
        with open(SOURCE, encoding='utf-8') as f:
            bloc = re.search(r'// @mouvement\n(.*?)// @fin-mouvement', f.read(), re.S).group(1)
        r = subprocess.run([NODE, '-'], input=bloc + PREAMBULE + code, capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout)


class MouvementSuiveur(Base):
    def saut(self, cible, dt, n):
        return self.js(f"suivre(R, 0, false); R.q = [{cible}]; const t = joue({n}, {dt}); console.log(JSON.stringify({{ t, v: R.qvd[0], bouge: suivre(R, {dt}, false) }}));")

    def test_SautDe90Degres_ArriveExactementSansDepassement(self):
        for dt in (1 / 120, 1 / 60, 1 / 30, 0.1):
            r = self.saut(90, dt, int(3 / dt))
            self.assertEqual(r['t'][-1], 90, dt)
            self.assertLessEqual(max(r['t']), 90, dt)
            self.assertTrue(all(b >= a for a, b in zip(r['t'], r['t'][1:])), dt)
            self.assertEqual((r['v'], r['bouge']), (0, False))

    def test_PetitEtGrandSaut_SansDepassement(self):
        for cible in (0.01, 0.5, 3, 12, 40, 170, -170):
            r = self.saut(cible, 1 / 60, 240)
            self.assertEqual(r['t'][-1], cible)
            self.assertLessEqual(max(abs(x) for x in r['t']), abs(cible) + 1e-12, cible)

    def test_SautDe90Degres_VitesseEtAccelerationBornees(self):
        dt = 1 / 250
        t = [0] + self.saut(90, dt, 600)['t']
        v = [(b - a) / dt for a, b in zip(t, t[1:])]
        a = [(y - x) / dt for x, y in zip([0] + v, v)]
        self.assertLessEqual(max(map(abs, v)), 150 + 1e-6)
        self.assertLessEqual(max(map(abs, a)), 600 + 1e-6)
        self.assertLess(v[0], 0.05 * max(v), 'départ doux')
        self.assertLess(abs([x for x in v if x][-1]), 0.1 * max(v), 'arrivée douce')

    def test_ConsigneInversee_ResteDansLesButees(self):
        r = self.js("suivre(R, 0, false); R.q = [170]; const a = joue(66, 1 / 60); R.q = [a[a.length - 1] + 1]; const b = joue(300, 1 / 60); console.log(JSON.stringify({ m: Math.max(...a, ...b), fin: b[b.length - 1] - R.q[0] }));")
        self.assertLessEqual(r['m'], 170)
        self.assertEqual(r['fin'], 0)

    def test_MouvementReduit_SautDirect(self):
        self.assertEqual(self.js("suivre(R, 0, false); R.q = [90]; console.log(JSON.stringify([suivre(R, 1 / 60, true), R.qv[0]]));"), [False, 90])

    def test_RobotQuiControleSesContacts_JamaisLisse(self):
        self.assertEqual(self.js("suivre(R, 0, false); R.poseErr = () => null; R.q = [90]; console.log(JSON.stringify([suivre(R, 1 / 60, false), R.qv[0]]));"), [False, 90])

    def test_DureeInvalide_PasDeNaN(self):
        r = self.js("suivre(R, 0, false); R.q = [90]; suivre(R, undefined, false); suivre(R, NaN, false); suivre(R, -1, false); console.log(JSON.stringify(R.qv));")
        self.assertEqual(r, [0])

    def test_PostureEffacee_RepartDeLaConsigneSansVitesse(self):
        r = self.js("suivre(R, 0, false); R.q = [90]; joue(20, 1 / 60); R.qv = null; R.q = [10]; suivre(R, 1 / 60, false); console.log(JSON.stringify([R.qv[0], R.qvd[0]]));")
        self.assertEqual(r, [10, 0])


class MouvementPince(Base):
    def course(self, dt, n, depart=0, but=1):
        return self.js(f"R.gripV = {depart}; R.grip = {but}; const t = []; for (let i = 0; i < {n}; i++) {{ const b = pinceSuivre(R, {dt}, false); t.push([R.gripV, b]); }} console.log(JSON.stringify(t));")

    def test_Fermeture_DureEntre150Et400ms(self):
        dt = 0.001
        t = self.course(dt, 600)
        fin = next(i for i, (v, _) in enumerate(t) if v == 1)
        self.assertTrue(0.15 <= (fin + 1) * dt <= 0.4, (fin + 1) * dt)
        self.assertEqual(t[-1], [1, False])

    def test_Fermeture_LoiDouceEtMonotone(self):
        v = [0] + [x for x, _ in self.course(0.005, 80)]
        pas = [b - a for a, b in zip(v, v[1:])]
        self.assertGreaterEqual(min(pas), 0)
        self.assertLess(pas[0], 0.05 * max(pas))

    def test_Ouverture_RevientAZero(self):
        self.assertEqual(self.course(0.1, 10, depart=1, but=0)[-1], [0, False])

    def test_ValeurImposeeDeLExterieur_PasDeRetourEnArriere(self):
        r = self.js("R.grip = 1; pinceSuivre(R, 0.1, false); R.grip = 0; R.gripV = 0; pinceSuivre(R, 0.05, false); console.log(JSON.stringify(R.gripV));")
        self.assertEqual(r, 0)

    def test_MouvementReduit_Instantane(self):
        self.assertEqual(self.js("R.grip = 1; console.log(JSON.stringify([pinceSuivre(R, 0.016, true), R.gripV]));"), [False, 1])

    def test_DureeInvalide_PasDeNaN(self):
        self.assertEqual(self.js("R.grip = 1; pinceSuivre(R, undefined, false); pinceSuivre(R, NaN, false); console.log(JSON.stringify(R.gripV));"), 0)


if __name__ == '__main__':
    unittest.main()

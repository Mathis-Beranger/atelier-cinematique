"""Tests des matières photo : les cartes calculées (matieres_photo.py) et leur emploi dans la page (src/app/09_matieres_photo.js).
outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p 'test_matieres_photo.py'"""
import io, json, os, sys, unittest

import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.dirname(ICI)]
import matieres_photo as mp  # noqa: E402
from pilote_chromium import RACINE, ScenePage  # noqa: E402

CARTES = os.path.join(RACINE, 'glb_site', 'matieres', 'cartes.json')


class Calcul(unittest.TestCase):
    """Le calcul, sur des cartes de 512 pixels (0,2 s chacune)."""
    @classmethod
    def setUpClass(cls):
        cls.avant = mp.Champ.__init__.__defaults__; mp.Champ.__init__.__defaults__ = (512,)
        cls.f = {k: mp.CARTES[k][0]() for k in ('tour', 'rectif', 'bille', 'orange', 'toles')}

    @classmethod
    def tearDownClass(cls):
        mp.Champ.__init__.__defaults__ = cls.avant

    def test_raccord(self):
        """D'un bord à l'autre de la tuile, la pente ne saute pas plus qu'à l'intérieur."""
        for nom, (c, sx, sy, B, A) in self.f.items():
            for a in (sx, sy):
                for q in (a, a.T):
                    dedans = np.abs(np.diff(q, axis=1)).max(); bord = np.abs(q[:, 0] - q[:, -1]).max()
                    self.assertLessEqual(bord, dedans * 1.05 + 1e-9, nom)

    def test_pentes_physiques(self):
        """Tournage : avance 0,125 mm et bec de 0,8 mm donnent une pente efficace f / (2 √3 r) = 0,045 ; en travers, presque rien."""
        c, sx, sy, B, A = self.f['tour']
        self.assertGreater(sx.std(), 0.03); self.assertLess(sx.std(), 0.09); self.assertLess(sy.std(), 0.05 * sx.std())

    def test_pertes(self):
        """La variance effacée croît avec le niveau, et vaut toute la variance au dernier."""
        c, sx, sy, B, A = self.f['orange']; P = mp.pertes(sx, sy)
        self.assertEqual(P[0], [0, 0]); self.assertEqual(len(P), 10)
        for i in (0, 1):
            self.assertTrue(all(b[i] >= a[i] - 1e-7 for a, b in zip(P, P[1:])))
        self.assertAlmostEqual(P[-1][0], float(sx.var() + sx.mean() ** 2 * 0), delta=1e-5)

    def test_quadrants(self):
        x = np.linspace(0, 1, 512)[None, :].repeat(512, 0).astype(np.float32); o, q = mp.coder(x, x.T, 1 - x, np.full_like(x, .5), 256, 90)
        self.assertEqual(Image.open(io.BytesIO(o)).size, (512, 512))
        for a, b in zip(q, (x, x.T, 1 - x, np.full_like(x, .5))):
            self.assertLess(np.abs(a - mp.reduire(b, 256)).mean(), 0.01)


@unittest.skipUnless(os.path.isfile(CARTES), 'cartes absentes : outils/modeles/matieres_photo.py')
class Fichiers(unittest.TestCase):
    def test_sommaire(self):
        with open(CARTES, encoding='utf-8') as f: S = json.load(f)
        self.assertEqual(S['ordre'], list(mp.CARTES)); total = 0
        for k in S['ordre']:
            e = S['site'][k]; p = os.path.join(os.path.dirname(CARTES), k + '.webp'); self.assertEqual(os.path.getsize(p), e['octets'], k); total += e['octets']
            with Image.open(p) as im: self.assertEqual(im.size, (2 * e['n'],) * 2, k)
        self.assertLess(total, 60e6)
        a = S['autonome']; self.assertEqual(os.path.getsize(os.path.join(RACINE, 'glb_atelier', 'matieres.bin')), sum(e['octets'] for e in a.values()))


ATTENDRE = """new Promise(ok => { const t0 = performance.now(), v = () => PHM.etat === 2 && !PHM.travail && !PHM.equipe && performance.now() - t0 > 3000 || performance.now() - t0 > 120000 ? ok({ etat: PHM.etat, on: PHM.on }) : setTimeout(v, 200); v(); })"""


@unittest.skipUnless(os.path.isfile(CARTES), 'cartes absentes : outils/modeles/matieres_photo.py')
class Ultra(ScenePage, unittest.TestCase):
    """Site, qualité ultra, inspecteur du 6 axes : tout est équipé, et revenir à « haute » ne recompile rien."""
    SITE, PARAMS, CALME = True, '?inspecter=r6&qualite=ultra', True
    CONTROLES = {
        'pret': ATTENDRE,
        'sans_fiche': """(() => { const L = {}; INSP.units.forEach(u => u.meshes.forEach(m => { const x = m.material; if (x.isMeshStandardMaterial && !PHM.faits.has(x)) L[(x.userData.ibase || x).name || x.uuid] = u.name; })); return L; })()""",
        'reperes': """(() => { let n = 0, sans = 0; INSP.units.forEach(u => u.meshes.forEach(m => { n++; if (!m.geometry.attributes.phR) sans++; })); return { n, sans, table: PHM.n0 }; })()""",
        'haute': """new Promise(ok => { const p = T.renderer.info.programs.length; T.quality = 'haute'; setTimeout(() => { const r = { k: PHM.U.phK.value, neufs: T.renderer.info.programs.length - p }; T.quality = 'ultra'; setTimeout(() => ok(Object.assign(r, { retour: PHM.U.phK.value })), 1200); }, 1200); })""",
        'ecorche': """new Promise(ok => { inspClose(); selectRobot('r6'); ecorche = true; applyLook(); const gl = T.renderer.getContext(), t0 = performance.now(), v = () => performance.now() - t0 > 4000 && cur.id === 'r6' && window.atelierCalme && !PHM.travail && !PHM.equipe || performance.now() - t0 > 90000 ?
            ok({ coupes: cur.parts.filter(p => p.c0 && PHM.faits.has(p.c0)).length, invalides: T.renderer.info.programs.filter(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).length }) : setTimeout(v, 200); v(); })""",
        'gl': "T.renderer.getContext().getError()",
        # Ce que phmAxes lit dans la forme : [genre, rayon tourné (0 : tout)] ; plaque percée, disque, six pans, bride carrée à centrage
        'axes': """(() => { const f = d => { const u = new Usinage(); d(u); const r = phmAxes({ pos: Float32Array.from(u.p), idx: null, org: true }); return [r.C[3], +r.C[10].toFixed(1)]; }, R = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]];
            return { plaque: f(u => u.plaque(R(50, 24), 6, { trous: [{ x: 0, y: 0, r: 15, n: 48 }] })), disque: f(u => u.plaque(cercle(0, 0, 20, 64), 6, { c: 0.3 })), pans: f(u => u.plaque(cercle(0, 0, 8, 6), 6, {})),
              carre: f(u => u.plaque(R(20, 20), 6, { trous: [{ x: 0, y: 0, r: 10, n: 48 }] })) }; })()""",
    }

    def test_equipe(self):
        self.assertEqual(self.val('pret')['etat'], 2); self.assertEqual(self.val('sans_fiche'), {}); r = self.val('reperes')
        self.assertGreater(r['n'], 100); self.assertEqual(r['sans'], 0); self.assertGreater(r['table'], 500)

    def test_qualite_sans_recompiler(self):
        r = self.val('haute'); self.assertEqual((r['k'], r['neufs'], r['retour']), (0, 0, 1))

    def test_ecorche_en_coupe(self):
        """Une matière coupée reprend la chaîne d'une matière déjà équipée : la surface photo n'y est posée qu'une fois (sinon le programme ne se lie pas, et les carters disparaissent)."""
        r = self.val('ecorche'); self.assertGreater(r['coupes'], 5); self.assertEqual(r['invalides'], 0)

    def test_ce_qui_est_tourne(self):
        """Une seule matière par face : le chant d'une plaque percée est fraisé d'un bout à l'autre, seul son alésage est tourné ; un disque l'est partout, un écrou nulle part."""
        a = self.val('axes'); self.assertEqual(a['disque'], [1, 0]); self.assertEqual(a['pans'][0], 2)
        for k, r in (('plaque', 15), ('carre', 10)):
            self.assertEqual(a[k][0], 1, k); self.assertAlmostEqual(a[k][1], r, delta=0.6, msg=k)      # chanfrein compris

    def test_sans_erreur(self):
        self.assertEqual(self.val('gl'), 0); self.assertEqual(self.res['erreurs_console'], [])


@unittest.skipUnless(os.path.isfile(CARTES), 'cartes absentes : outils/modeles/matieres_photo.py')
class PetiteMachine(ScenePage, unittest.TestCase):
    """Machine intégrée en Auto : aucune carte lue, aucun nuanceur touché."""
    SITE, PARAMS, CALME, PAUSE = True, '?inspecter=r6&machine=integree', True, 4000
    CONTROLES = {'etat': "({ etat: PHM.etat, on: PHM.on, k: PHM.U.phK.value, lus: performance.getEntriesByType('resource').filter(r => r.name.includes('/matieres/')).length, prog: T.renderer.info.programs.filter(p => p.cacheKey.includes('phm')).length })"}

    def test_rien(self):
        self.assertEqual(self.val('etat'), {'etat': 0, 'on': False, 'k': 0, 'lus': 0, 'prog': 0})


if __name__ == '__main__':
    unittest.main()

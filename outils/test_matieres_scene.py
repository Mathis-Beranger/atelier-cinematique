"""Matières et lumière (09_scene.js, 09_coupe.js, insp.js) : contrôles évalués dans le fichier autonome ouvert dans Chromium.

Un aspect se juge à l'œil, sur des captures. Ces tests ne gardent que ce qui se mesure : l'ordre des réflectances et des rugosités, l'occlusion présente
sur chaque maille qui porte une matière de modèle (sans elle, la gaine du SCARA était noire), les reflets du studio sur toutes les matières de
l'inspecteur, et l'ombre au sol : sous le robot, à sa taille, éteinte au bord de sa grille.
"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import ScenePage

ROBOTS = ('r6', 'r2', 'r3', 'scara', 'delta')
CONTROLES = {
    'sans_occlusion': """(async () => { const out = [];
        for (const R of ROBOTS) { await robotPret(R.id, 2); R.body.root.traverse(m => { if (m.isMesh && [].concat(m.material).some(x => x.userData.glb) && !m.geometry.attributes.ao) out.push(R.id + ' ' + (m.name || m.userData.fi || m.material.name)); }); }
        return out; })()""",
    'matieres': """(() => { const out = {}; GLB.mats.forEach(m => { const n = m.name.replace(/[|#].*$/, ''); if (ORG_FINI[n] && !out[n]) out[n] = { c: m.color.toArray(), r: m.roughness, m: m.metalness }; }); return out; })()""",
    'ombre': """(async () => { const out = {}, W = ms => new Promise(r => setTimeout(r, ms));
        for (const R of ROBOTS) {
          if (!INSP.on) inspOpen(R); else { INSP.vers = R.id; inspChanger(R); }
          for (let i = 0; i < 100 && !(INSP.on && INSP.R && INSP.R.id === R.id); i++) await W(100);
          INSP.exTo = INSP.peelTo = null; INSP.peel = 0; inspPeelSync(); await W(400); inspOmbre();
          const B = INSP.blob, D = B.material.map.image, n = D.width, A = D.data, b = INSP.box0, s = B.scale.x; let bord = 0, max = 0, im = 0;
          for (let i = 0; i < n * n; i++) { const a = A[4 * i + 3], x = i % n, y = i / n | 0; if (a > max) { max = a; im = i; } if (!x || !y || x === n - 1 || y === n - 1) bord = Math.max(bord, a); }
          const px = B.position.x + ((im % n + 0.5) / n - 0.5) * s, py = B.position.y + (((im / n | 0) + 0.5) / n - 0.5) * s;
          out[R.id] = { bord, max, cote: s, taille: Math.max(b.max.x - b.min.x, b.max.y - b.min.y), haut: b.max.z - b.min.z, sol: B.position.z, bas: b.min.z,
            dedans: px >= b.min.x - 20 && px <= b.max.x + 20 && py >= b.min.y - 20 && py <= b.max.y + 20 };
        }
        return out; })()""",
    'reflets': "[...INSP.vars.values()].flatMap(V => Object.values(V)).filter(m => m.envMap && m.envMap !== INSP.env).length",
}


class SceneMatieres(ScenePage, unittest.TestCase):
    CONTROLES, CALME, DELAI = CONTROLES, True, 300

    def test_occlusion_presente_partout(self):
        self.assertEqual(self.val('sans_occlusion'), [])

    def test_metaux_dans_l_ordre(self):
        m = self.val('matieres')
        F = {k: v['c'][1] for k, v in m.items()}
        self.assertGreater(F['acier_rectifie'], F['acier']); self.assertGreater(F['acier'], F['acier_sombre']); self.assertGreater(F['acier_sombre'], F['acier_brunit'])
        self.assertGreater(F['alu'], F['acier'])                             # l'aluminium est plus clair que l'acier
        self.assertLess(m['acier_rectifie']['r'], m['acier']['r']); self.assertLess(m['alu']['r'], m['alu_brut']['r'])
        for n in ('peinture_noire', 'caoutchouc', 'puce'):
            self.assertEqual(m[n]['m'], 0, n); self.assertLess(F[n], 0.05, n)

    def test_ombre_sous_chaque_robot(self):
        o = self.val('ombre')
        self.assertEqual(sorted(o), sorted(ROBOTS))
        for r, v in o.items():
            with self.subTest(robot=r):
                self.assertTrue(v['dedans'], 'le plus dense de l\'ombre est sous le robot')
                self.assertLessEqual(v['bord'], 2); self.assertGreater(v['max'], 60)
                self.assertGreater(v['cote'], v['taille'] * 0.9); self.assertLess(v['cote'], v['taille'] + 1.8 * (v['haut'] + 40))
                self.assertLess(abs(v['sol'] - v['bas']), 25)

    def test_reflets_du_studio(self):
        self.assertEqual(self.val('reflets'), 0)


if __name__ == '__main__':
    unittest.main()

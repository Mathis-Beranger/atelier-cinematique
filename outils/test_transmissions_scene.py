"""Géométrie des transmissions dessinées par la scène (09_scene.js : coneAlese, poulieAlesee, courroieG, cranG, arbreG, roulementG) :
nombre de dents, faces tournées vers l'extérieur, dentures coniques en prise sans se couper, dents des courroies dans les creux des poulies.
"""
import math
import unittest

from pilote_chromium import ScenePage

PREPARE = """
tourShow(-1);
window.TR = {
  dents(g, r0, r1) { const P = g.attributes.position; let m = 0; for (let i = 0; i < P.count; i++) m = Math.max(m, Math.hypot(P.getX(i), P.getZ(i))); return m; },
  // faces : part des triangles dont la normale géométrique s'oppose à la normale des sommets, valeurs non finies
  faces(g) { const P = g.attributes.position, N = g.attributes.normal, a = V3(), b = V3(), c = V3(), n = V3(); let envers = 0, nan = 0, total = 0;
    for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c); const s = b.length(); if (s < 1e-6) continue; total++;
      for (let k = 0; k < 3; k++) { n.fromBufferAttribute(N, i + k); if (![n.x, n.y, n.z].every(Number.isFinite)) nan++; else if (n.dot(b) / s < 0.2) { envers++; break; } } }
    return { total, envers, nan }; },
  // points de P (maille) dans le volume de Q : parité de trois rayons, à la majorité ; profondeur : le plus court chemin de sortie, le long du tour de Q
  dedans(P, Q) { const p = P.geometry.attributes.position, v = V3(), rc = new THREE.Raycaster(), vus = new Set(), c = V3().setFromMatrixPosition(Q.matrixWorld), ax = V3(0, 1, 0).transformDirection(Q.matrixWorld); let prof = 0;
    const D = [V3(0.123, 0.456, 0.881), V3(-0.71, 0.22, 0.31), V3(0.37, -0.64, 0.59)].map(d => d.normalize());
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(P.matrixWorld); const k = v.toArray().map(x => x.toFixed(3)).join(); if (vus.has(k)) continue; vus.add(k);
      if (D.filter(d => { rc.set(v, d); return rc.intersectObject(Q).length % 2; }).length < 2) continue;
      const t = v.clone().sub(c).cross(ax).normalize(); let d = Infinity; [1, -1].forEach(s => { rc.set(v, t.clone().multiplyScalar(s)); const h = rc.intersectObject(Q)[0]; if (h) d = Math.min(d, h.distance); });
      if (d < Infinity) prof = Math.max(prof, d); }
    return prof; },
  // couple conique du robot affiché, dentures seules, tourné d'un pas en n positions : pire pénétration (mm)
  couple(A, B, args, n = 8) { const K = byId.r6.kit, S = x => K.spin.find(s => s.nom === x).o, mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), q0 = byId.r6.joints.map(() => 0);
    byId.r6.body.set(q0); byId.r6.g3.updateMatrixWorld(true); const lire = q => { ecorcheAnime(K, q); return [S(A).rotation.y, S(B).rotation.y]; }, r0 = lire(q0), r1 = lire(q0.map((v, i) => i === args.axe ? 0.37 : 0)), rap = (r1[1] - r0[1]) / (r1[0] - r0[0]); lire(q0);
    let pire = 0; const pose = (g, o, a) => { const m = new THREE.Mesh(g, mat); m.rotation.copy(o.rotation); m.rotation.y = a; m.position.copy(o.position); m.updateMatrix(); m.matrixAutoUpdate = false; m.matrixWorld.multiplyMatrices(o.parent.matrixWorld, m.matrix); return m; };
    const ga = coneAlese(...args.a), gb = coneAlese(...args.b);
    for (let e = 0; e < n; e++) { const da = 2 * Math.PI / args.a[3] * e / n, a = pose(ga, S(A), r0[0] + da), b = pose(gb, S(B), r0[1] + da * rap); pire = Math.max(pire, TR.dedans(a, b), TR.dedans(b, a)); }
    return { pire, rap }; },
  // écart (en pas) entre les dents d'une courroie posées sur les arcs et le creux le plus proche des poulies
  engrene(c1, r1, z1, c2, r2, z2) { const pas = 2 * Math.PI * r1 / z1, C = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]), n = Math.round((2 * C + Math.PI * (r1 + r2)) / pas), ph = courroiePhases(c1, r1, c2, r2, n), { L, point } = courroieChemin(c1, r1, c2, r2);
    let pire = 0, sur = 0; for (let k = 0; k < n; k++) { const [u, v, t] = point(k * L / n); [[c1, r1, z1, ph[0]], [c2, r2, z2, ph[1]]].forEach(([c, r, z, p]) => { if (Math.abs(Math.hypot(u - c[0], v - c[1]) - r) > 1e-3) return; if (Math.abs(Math.cos(t) * (u - c[0]) + Math.sin(t) * (v - c[1]) - r) > 1e-3) return; const x = (t - p) * z / (2 * Math.PI); pire = Math.max(pire, Math.abs(x - Math.round(x))); sur++; }); }
    return { pire, sur, n }; },
};
"""

W = '(() => { const W = LR_POIGNET, s = W.cp, h = W.rc - 4.28, r = n => n * W.pas / (2 * Math.PI); return '
CONTROLES = {
    'faces': W + """Object.fromEntries(Object.entries({ pignon: coneAlese(W.rc, 4.28, h, 16, 0.9, 4), roue: coneAlese(4.28, W.rc, h, 16, 0.9, 3, { ph: 0.5, dos: 1, moyeu: [5, 2.5] }),
        roue28: coneAlese(16.2 * s, 24.3 * s, 3.9 * s, 28, 1.1, 3, { dos: 1.5, moyeu: [6, 4], clip: true }), sortie: coneAlese(7.7 * s, 11.6 * s, 8.1 * s, 13, 1.1, 2, { ph: 0.25, dos: 0.2, bout: [1.49, 7] }),
        poulie16: poulieAlesee(r(16), 7, 16, 0.75, 3), poulie35: poulieAlesee(r(35), 7, 35, 0.75, 3), arbre: arbreG(3, 41, [2, 39]), roulement: roulementG(8.5, 13, 5), courroie: courroieG(r(16), r(35), 68, 6, 2), dent: cranG() })
        .map(([k, g]) => [k, TR.faces(g)])); })()""",
    'moteur6': W + "TR.couple('conique6.pignon', 'conique6.roue', { axe: 5, a: [W.rc, 4.28, h, 16, 0.9, 4], b: [4.28, W.rc, h, 16, 0.9, 3, { ph: 0.5, dos: 1 }] }); })()",
    'moteur5': W + "TR.couple('conique5.pignon', 'conique5.roue', { axe: 4, a: [W.rc, 4.28, h, 16, 0.9, 4], b: [W.rc, 4.28, h, 16, 0.9, 3, { ph: 0.5, dos: 1 }] }); })()",
    'poignet': W + "TR.couple('conique.sortie', 'conique.roue', { axe: 5, a: [7.7 * s, 11.6 * s, 8.1 * s, 13, 1.1, 2, { ph: 0.25, dos: 0.2 }], b: [16.2 * s, 24.3 * s, 3.9 * s, 28, 1.1, 3, { dos: 1.5 }] }); })()",
    'courroies': W + "[[[0, 97], r(16), 16, [0, 165], r(16), 16], [[0, 97], r(16), 16, [0, 165], r(35), 35], [[0, 0], 9.55, 20, [190, 0], 9.55, 20], [[0, 0], C3R.rp, 25, [52, 0], C3R.rp, 25]].map(a => TR.engrene(...a)); })()",
    # crans posés dans l'écorché : le repère (tangente, normale, travers) de chaque instance est direct, ses faces sont dehors
    'reperes': "(() => byId.r6.kit.courroies.concat(byId.scara.kit.courroies).map(c => { const m = new THREE.Matrix4(); c.marques.getMatrixAt(0, m); return m.determinant(); }))()",
}


class Transmissions(ScenePage, unittest.TestCase):
    CONTROLES, PREPARE, PARAMS = CONTROLES, PREPARE, '?debug'

    def test_Geometries_FacesDehorsEtNormalesFinies(self):
        for nom, f in self.val('faces').items():
            self.assertGreater(f['total'], 20, nom)
            self.assertEqual(f['nan'], 0, nom)
            self.assertLessEqual(f['envers'], 0.01 * f['total'], (nom, f))

    def test_CouplesConiques_EnPriseSansSeCouper(self):
        # seize et seize dents (moteurs 5 et 6), treize et vingt-huit (poignet) : rapport des dents, et moins de 0,1 mm de pénétration sur un pas entier
        for nom, rap in (('moteur6', 1), ('moteur5', -1), ('poignet', -13 / 28)):
            v = self.val(nom)
            self.assertAlmostEqual(v['rap'], rap, places=6, msg=nom)
            self.assertLess(v['pire'], 0.1, (nom, v))

    def test_Courroies_DentsDansLesCreux(self):
        # la courroie dessinée a un nombre entier de dents : le pas réel s'écarte un peu du pas nominal, l'écart reste sous un dixième de pas au bout de l'arc
        for v in self.val('courroies'):
            self.assertGreater(v['sur'], 12)
            self.assertLess(v['pire'], 0.1, v)

    def test_Courroies_DentsALEndroit(self):
        self.assertTrue(all(d > 0 for d in self.val('reperes')), self.val('reperes'))


if __name__ == '__main__':
    unittest.main()

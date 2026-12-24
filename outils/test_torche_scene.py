"""Faisceau de la torche de soudage (src/postes/stations.js, pxFaisceau) dans Chromium : le câble ne traverse ni le robot ni le poste.

Reconstruit le HTML, ouvre l'atelier « Soudure d'angle » du 6 axes, puis évalue des contrôles dans la page (outils/pilote_chromium.py). Sauté s'il n'y a pas
de Playwright. Les distances sont mesurées entre l'axe du câble et les triangles des vraies pièces (R.body.root, W.g), pas ceux des lots (09_lots.js).

Ce qu'on vérifie :
  - cycle exemple, une posture toutes les 0,2 s : aucune traversée du robot, de la torche ni du poste ; rayon de courbure ; longueur ; le câble passe dans sa bride,
    la queue et le support ne touchent pas le robot ;
  - 400 postures tirées dans les courses, où le robot ne se heurte pas lui-même : presque aucun carter traversé, longueur tenue ;
  - rien ne claque : quand le câble change de côté, l'image glisse de l'ancien tracé au nouveau, puis s'arrête sur lui.
"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import ScenePage  # noqa: E402

PREPARE = r"""
window.pret = robotPret('r6').then(() => {
  window.frame = () => {}; if (window.guideClose) guideClose(); selectRobot('r6'); const R = byId.r6; wkOpen(R, WORKS.r6.findIndex(w => w.id === 'soudure')); syncScene();
  const F = R.wk.g.userData.torche, RAYON = 8, C = 12;                                       // rayon du câble, côté des cases (mm)
  // Triangles rangés par cases dans le repère de leur porteur : on y lit la distance d'un point aux pièces, jusqu'à RAYON (au-delà : RAYON)
  const cases = (base, choisir) => {
    const G = new Map(), T3 = [], I = new THREE.Matrix4(), M = new THREE.Matrix4(), v = V3(), cle = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + k + 512; I.copy(base.matrixWorld).invert();
    const pose = o => {
      if (!o.visible || o === F.m || o === F.support || o === F.queue || !choisir(o)) return;
      if (o.isMesh && !o.userData.decal && !o.material.transparent && !o.material.isMeshBasicMaterial && o.geometry.attributes.position) {
        const g = o.geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : p.count; M.multiplyMatrices(I, o.matrixWorld);
        for (let i = 0; i + 2 < n; i += 3) {
          const t = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix ? ix[i + k] : i + k).applyMatrix4(M); t.push(v.x, v.y, v.z); }
          const b = [0, 1, 2].map(k => [Math.floor((Math.min(t[k], t[k + 3], t[k + 6]) - RAYON) / C), Math.floor((Math.max(t[k], t[k + 3], t[k + 6]) + RAYON) / C)]);
          if (b.some(([x, y]) => x < -100 || y > 100)) continue; const a = T3.length / 9; T3.push(...t);
          for (let x = b[0][0]; x <= b[0][1]; x++) for (let y = b[1][0]; y <= b[1][1]; y++) for (let z = b[2][0]; z <= b[2][1]; z++) { const c = cle(x, y, z); let L = G.get(c); if (!L) G.set(c, L = []); L.push(a); }
        }
      }
      o.children.forEach(pose);
    };
    pose(base); const tri = new THREE.Triangle(), q = V3(), J = new THREE.Matrix4(), w = V3();
    const dist = P => { J.copy(base.matrixWorld).invert(); let d = RAYON; for (const p of P) { w.copy(p).applyMatrix4(J); const L = G.get(cle(Math.floor(w.x / C), Math.floor(w.y / C), Math.floor(w.z / C))); if (!L) continue;
      for (const a of L) { const o = 9 * a; tri.a.fromArray(T3, o); tri.b.fromArray(T3, o + 3); tri.c.fromArray(T3, o + 6); d = Math.min(d, tri.closestPointToPoint(w, q).distanceTo(w)); } } return d; };
    dist.points = () => { const O = [], pas = Math.max(1, Math.floor(T3.length / 9 / 400)); for (let a = 0; a < T3.length; a += 9 * pas) O.push(V3().fromArray(T3, a).applyMatrix4(base.matrixWorld)); return O; };      // quelque 400 sommets de la pièce
    return dist;
  };
  R.g3.updateMatrixWorld(true); const S = []; R.body.root.traverse(o => { if (o.userData.seg !== undefined) S.push(o); });
  window.segments = S.map(s => ({ nom: 'segment ' + s.userData.seg, d: cases(s, o => o === s || o.userData.seg === undefined) })); window.poste = cases(R.wk.g, () => true);
  window.F = F; window.R = R; window.monde = P => P.map(p => p.clone().applyMatrix4(R.g3.matrixWorld));
  // Câble en points tous les 4 mm ; fin : longueur laissée au bout, dans la prise du dévidoir
  window.fin4 = (P, fin = 0) => { const O = [], s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + P[i].distanceTo(P[i - 1])); for (let i = 1; i < P.length; i++) { const n = Math.ceil((s[i] - s[i - 1]) / 4); for (let k = 0; k < n; k++) if (s[i - 1] + k / n * (s[i] - s[i - 1]) < s[s.length - 1] - fin) O.push(P[i - 1].clone().lerp(P[i], k / n)); } return O; };
  window.poser = q => { R.body.set(q); R.g3.updateMatrixWorld(true); F.q = null; pxFaisceau(R, F, q); R.wk.g.updateMatrixWorld(true); };
  window.robotMin = P => { let d = RAYON, n = ''; for (const s of segments) { const e = s.d(P); if (e < d) { d = e; n = s.nom; } } return [d, n]; };
  // Le robot se heurte lui-même : avant-bras, poignet ou torche dans le socle, la tourelle ou le bras ; carter de l'axe 3 dans le socle ou la tourelle
  window.heurte = () => [[3, [0, 1]], [4, [0, 1, 2]], [5, [0, 1, 2]], [6, [0, 1, 2]]].some(([a, B]) => { const P = segments[a].d.points(); return B.some(b => segments[b].d(P) < 2); });
  window.longueur = P => { let l = 0; for (let i = 1; i < P.length; i++) l += P[i].distanceTo(P[i - 1]); return l; };
  window.courbe = P => { let r = 1e9; for (let i = 1; i < P.length - 1; i++) { const a = P[i].distanceTo(P[i - 1]), b = P[i + 1].distanceTo(P[i]), c = P[i + 1].distanceTo(P[i - 1]), s = V3().subVectors(P[i], P[i - 1]).cross(V3().subVectors(P[i + 1], P[i - 1])).length(); r = Math.min(r, a * b * c / Math.max(2 * s, 1e-9)); } return r; };
});
"""

CONTROLES = {
    # la mesure voit bien une traversée : une droite qui passe par le coude, et une autre à 9 mm au moins de tout
    'temoin': r"""async () => { await pret; poser([0, 0, 0, 0, 0, 0]); const L = (a, b) => fin4(monde([V3(...a), V3(...b)])); return [robotMin(L([-300, 0, 630], [100, 0, 630]))[0], robotMin(L([-300, 0, 760], [300, 0, 760]))[0], poste(L([430, 0, 400], [430, 0, 150]))]; }""",
    'cycle': r"""() => {
      wkDemo(R); R.hitStop = null; T.dt = 20; runProg(R); let c = playing.t0, k = 0; const Q = []; while (playing && playing.R === R && k < 5000) { c += 20; stepPlay(c); if (++k % 10 === 0) Q.push(R.q.slice()); }
      const out = { n: Q.length, touche: [], rayon: 1e9, L: [1e9, 0], bride: 0, pieces: [] }, M = new THREE.Matrix4(), v = V3(), nb = FAISCEAU.nb;
      for (const q of Q) {
        poser(q); const P = monde(fin4(F.C, 70)), [d, n] = robotMin(P), e = poste(P); if (d < 7.7) out.touche.push([n, +d.toFixed(1), q.map(x => Math.round(x))]); if (e < 7.7) out.touche.push(['poste', +e.toFixed(1), q.map(x => Math.round(x))]);
        out.rayon = Math.min(out.rayon, courbe(F.P)); const l = longueur(F.P); out.L = [Math.min(out.L[0], l), Math.max(out.L[1], l)];
        v.fromArray(FAISCEAU.bride).applyMatrix4(F.support.matrix); out.bride = Math.max(out.bride, v.distanceTo(V3().addVectors(F.P[nb], F.P[nb + 1]).multiplyScalar(0.5)));
        // pièces rigides : le manchon de la queue (rayon 11) et la tôle du support, loin de leurs fixations
        const A = [], B = []; for (let i = 0; i <= 6; i++) A.push(V3(36 + 3 * i, 0, 69.3 - 3 * i).applyMatrix4(F.queue.matrix)); for (let y = 60; y <= 145; y += 5) B.push(V3(78, y, 70).applyMatrix4(F.support.matrix)); const a = robotMin(monde(A)), b = robotMin(monde(B)), g = poste(monde(A)); if (Math.min(a[0], b[0], g) < 4) out.pieces.push([a, b, g, q.map(x => Math.round(x))]);
      }
      return out; }""",
    'balayage': r"""() => {
      let g = 12345; const alea = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648, out = { n: 0, franches: [], long: 0, temps: [] };
      while (out.n < 400) {
        const q = R.joints.map(J => J.min + (J.max - J.min) * alea()), f = R.fk(q); if (q[2] < -205 || f.tip[2] < 40 || f.wr[2] < 80) continue;      // plus replié que −205° : le support entre dans la fourche du bras
        R.body.set(q); R.g3.updateMatrixWorld(true); if (heurte()) continue; out.n++; F.q = null; const t = performance.now(); pxFaisceau(R, F, q); out.temps.push(performance.now() - t); R.wk.g.updateMatrixWorld(true);
        const [d, n] = robotMin(monde(fin4(F.C))); if (d < 4) out.franches.push([n, +d.toFixed(1), q.map(x => Math.round(x))]); if (longueur(F.P) > 1.05 * FAISCEAU.L) out.long++;
      }
      out.temps = out.temps.slice(100).reduce((a, b) => a + b) / 300; return out; }""",
    # le bras passe sous le câble : le tracé saute d'un côté à l'autre, l'image non
    'glissement': r"""() => {
      const A = [[-120, 23, -85, -131, -1, -200], [-42, -64, 34, 53, -66, -127], [40, -9, -134, 5, 58, -81], [-106, 49, -174, 58, 42, -197]], out = { trace: 0, image: 0, fin: 0, busy: [] }; T.dt = 16;
      for (const c of A) {
        const q = c.slice(); q[0] -= 15; q[1] -= 15; poser(q); let P = F.P.map(p => p.clone()), V = F.V.map(p => p.clone()); const pas = (O, N) => N.reduce((m, p, i) => Math.max(m, p.distanceTo(O[i])), 0);
        const suite = () => { R.body.set(q); R.g3.updateMatrixWorld(true); T.busy = false; pxFaisceau(R, F, q.slice()); out.trace = Math.max(out.trace, pas(P, F.P)); out.image = Math.max(out.image, pas(V, F.V)); P = F.P.map(p => p.clone()); V = F.V.map(p => p.clone()); };
        for (let k = 0; k < 60; k++) { q[0] += 0.5; q[1] += 0.5; suite(); } for (let k = 0; k < 40; k++) suite(); out.fin = Math.max(out.fin, pas(F.P, F.V)); out.busy.push(T.busy);
      }
      return out; }""",
}


class Torche(ScenePage, unittest.TestCase):
    PREPARE, CONTROLES, DELAI = PREPARE, CONTROLES, 120

    def test_la_mesure_voit_une_traversee(self):
        coude, dessus, table = self.val('temoin')
        self.assertLess(coude, 1)
        self.assertEqual(dessus, 8)
        self.assertLess(table, 1)

    def test_cycle(self):
        v = self.val('cycle')
        self.assertGreaterEqual(v['n'], 40)
        self.assertEqual(v['touche'], [], 'le câble traverse une pièce (distance de son axe, mm ; posture)')
        self.assertEqual(v['pieces'], [], 'la queue de la torche ou le support touche une pièce')
        self.assertGreater(v['rayon'], 90, 'câble trop courbé : son diamètre est de 16')
        self.assertGreater(v['L'][0], 1365)
        self.assertLess(v['L'][1], 1385)
        self.assertLess(v['bride'], 0.1, 'le câble ne passe pas dans sa bride')

    def test_balayage(self):
        v = self.val('balayage')
        self.assertLessEqual(len(v['franches']), 0.02 * v['n'], v['franches'])
        self.assertLessEqual(v['long'], 0.06 * v['n'], 'câble qui s’étire')
        self.assertLess(v['temps'], 3, 'calcul trop lent pour être refait à chaque image')

    def test_rien_ne_claque(self):
        v = self.val('glissement')
        self.assertGreater(v['trace'], 80, 'aucun changement de côté : le contrôle ne prouve rien')
        self.assertLess(v['image'], 45)
        self.assertLess(v['fin'], 1e-6, 'l’image ne rejoint pas le tracé')
        self.assertEqual(v['busy'], [False] * 4, 'l’atelier continue de dessiner alors que rien ne bouge')


if __name__ == '__main__':
    unittest.main()

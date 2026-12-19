"""Scène du LR Mate 200iD sur le site (étape 7) : la tourelle, le bras 1, le carter J3 et l'avant-bras sont des coques creuses ; les câbles des moteurs (amorces de l'organe,
tubes de brancher6R) doivent rester dedans. Le site est reconstruit, servi en local, puis des contrôles sont évalués dans Chromium (inspecteur ouvert sur le LR Mate, posture zéro).

Le fichier autonome garde les carters pleins de la CAO : ces contrôles ne valent que pour le site (dist/, modèles de glb_site/).
Playwright n'est pas dans outils/.venv : le navigateur est piloté par le Python du système (py -3.12), comme test_scene_robots.py, dont on reprend l'outillage.
Les tests sont sautés s'il n'y a pas de Playwright ou pas de glb_site/.
"""
import json, os, subprocess, sys, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.dirname(ICI))          # outils/ : serveur_local
from test_scene_robots import PY, RACINE        # le Python à lancer et la racine du dépôt

GROUPES = ('embase', 'tourelle', 'bras1', 'carter_j3', 'couvercle_j3', 'avant_bras', 'poignet')

# Distance (mm) des sommets de câbles de chaque moteur à fer (J3 : indice 2 ; J4 : 3 ; J5 : 4 ; J6 : 5) :
#   « amorce » : pièces cable_* de l'organe servo40f ; « tube » : tubes de brancher6R (userData.moteur) ;
#   contre la peau intérieure de la coque (matière fonte_brute) du segment qui les loge, et, pour J5 et J6, contre les pièces (hors câbles) du moteur voisin.
# Distance d'un point à un triangle (Ericson, Real-Time Collision Detection) ; les sommets sont pris de 3 en 3 (l'amorce compte 8 440 points par moteur).
CONTROLES = {
    'groupes': "(() => " + json.dumps(list(GROUPES)) + ".map(n => [n, glbGroupe('r6', n).length]))()",
    'cables': """(async () => {
        await robotPret('r6', 2); while (!INSP.on) await new Promise(r => setTimeout(r, 100));      // site : les organes internes du 6 axes, lus à l'ouverture de l'inspecteur
        await new Promise(r => setTimeout(r, 2500));
        INSP.body.set(INSP.q0.map(() => 0)); INSP.root.updateMatrixWorld(true);
        const segDe = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.seg !== undefined && p.isGroup) return p.userData.seg; return -1; };
        const orgDe = (m, i) => { for (let p = m; p; p = p.parent) if (p.userData && p.userData.orgInst && p.userData.orgInst.mod === 'servo40f' && p.userData.orgInst.i === i) return p; return null; };
        const piece = m => (m.userData.ip || {}).piece || '';
        const meshes = []; INSP.root.traverse(m => { if (m.isMesh && m.geometry.attributes.position) { let vis = true; for (let p = m; p; p = p.parent) if (!p.visible) vis = false; if (vis) meshes.push(m); } });
        const v = new THREE.Vector3(), W = m => { const P = m.geometry.attributes.position, M = m.matrixWorld, o = new Float32Array(P.count * 3);
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); o[3 * i] = v.x; o[3 * i + 1] = v.y; o[3 * i + 2] = v.z; } return o; };
        const tri2 = (p, A, B, C) => {
          const abx = B[0] - A[0], aby = B[1] - A[1], abz = B[2] - A[2], acx = C[0] - A[0], acy = C[1] - A[1], acz = C[2] - A[2], apx = p[0] - A[0], apy = p[1] - A[1], apz = p[2] - A[2];
          const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; if (d1 <= 0 && d2 <= 0) return apx * apx + apy * apy + apz * apz;
          const bpx = p[0] - B[0], bpy = p[1] - B[1], bpz = p[2] - B[2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) return bpx * bpx + bpy * bpy + bpz * bpz;
          const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const t = d1 / (d1 - d3), x = apx - t * abx, y = apy - t * aby, z = apz - t * abz; return x * x + y * y + z * z; }
          const cpx = p[0] - C[0], cpy = p[1] - C[1], cpz = p[2] - C[2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) return cpx * cpx + cpy * cpy + cpz * cpz;
          const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const t = d2 / (d2 - d6), x = apx - t * acx, y = apy - t * acy, z = apz - t * acz; return x * x + y * y + z * z; }
          const va = d3 * d6 - d5 * d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const t = (d4 - d3) / ((d4 - d3) + (d5 - d6)), x = bpx - t * (C[0] - B[0]), y = bpy - t * (C[1] - B[1]), z = bpz - t * (C[2] - B[2]); return x * x + y * y + z * z; }
          const den = 1 / (va + vb + vc), vv = vb * den, ww = vc * den, x = apx - abx * vv - acx * ww, y = apy - aby * vv - acy * ww, z = apz - abz * vv - acz * ww; return x * x + y * y + z * z; };
        // distance minimale d'un nuage de points aux triangles des mailles données (R : on ne regarde que les triangles à moins de R de la boîte du nuage)
        const dist = (pts, cibles, R = 20) => {
          const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; pts.forEach(p => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } });
          let best = 1e18;
          for (const m of cibles) {
            const bb = new THREE.Box3().setFromObject(m); if (bb.max.x < lo[0] - R || bb.min.x > hi[0] + R || bb.max.y < lo[1] - R || bb.min.y > hi[1] + R || bb.max.z < lo[2] - R || bb.min.z > hi[2] + R) continue;
            const w = W(m), I = m.geometry.index ? m.geometry.index.array : null, nt = I ? I.length / 3 : w.length / 9;
            for (let t = 0; t < nt; t++) {
              const i0 = I ? I[3 * t] : 3 * t, i1 = I ? I[3 * t + 1] : 3 * t + 1, i2 = I ? I[3 * t + 2] : 3 * t + 2;
              const A = [w[3 * i0], w[3 * i0 + 1], w[3 * i0 + 2]], B = [w[3 * i1], w[3 * i1 + 1], w[3 * i1 + 2]], C = [w[3 * i2], w[3 * i2 + 1], w[3 * i2 + 2]];
              if (Math.max(A[0], B[0], C[0]) < lo[0] - R || Math.min(A[0], B[0], C[0]) > hi[0] + R || Math.max(A[1], B[1], C[1]) < lo[1] - R || Math.min(A[1], B[1], C[1]) > hi[1] + R
                || Math.max(A[2], B[2], C[2]) < lo[2] - R || Math.min(A[2], B[2], C[2]) > hi[2] + R) continue;
              for (const p of pts) { const d = tri2(p, A, B, C); if (d < best) best = d; }
            }
          }
          return best > 1e17 ? R : +Math.sqrt(best).toFixed(2); };                                          // R : rien à moins de R
        const enOrgane = m => { for (let p = m; p; p = p.parent) if (p.userData && p.userData.orgInst) return true; return false; };
        const peaux = meshes.filter(m => m.material && m.material.name && m.material.name.replace(/#[0-9]+$/, '') === 'fonte_brute' && !enOrgane(m));      // peaux intérieures des coques
        const out = {};
        for (const i of [2, 3, 4, 5]) {
          const amorce = [], tube = [], propres = new Set(), autre = [];
          meshes.forEach(m => { const o = orgDe(m, i);
            if (o) { propres.add(m); if (/^cable_/.test(piece(m))) { const w = W(m); for (let k = 0; k < w.length; k += 27) amorce.push([w[k], w[k + 1], w[k + 2]]); } }
            else if (m.userData.moteur === i) { propres.add(m); const w = W(m); for (let k = 0; k < w.length; k += 9) tube.push([w[k], w[k + 1], w[k + 2]]); } });
          const seg = i === 2 ? 2 : i === 3 ? 3 : 4, peau = peaux.filter(m => segDe(m) === seg);
          const voisin = i === 4 ? 5 : i === 5 ? 4 : null, mv = voisin === null ? [] : meshes.filter(m => orgDe(m, voisin) && !/^cable_/.test(piece(m)));
          out[i] = { amorce: dist(amorce, peau), tube: dist(tube, peau), voisin: voisin === null ? null : dist(amorce, mv, 12), n: [amorce.length, tube.length, peau.length] };
        }
        return out; })()""",
}

PILOTE = r"""
import json, sys
from playwright.sync_api import sync_playwright
controles = json.loads(sys.stdin.read())
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])
    pg = b.new_page(viewport={'width': 1200, 'height': 800})
    erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.on('console', lambda m: erreurs.append(m.text[:300]) if m.type == 'error' else None)
    pg.goto(sys.argv[1] + '?inspecter=r6'); pg.wait_for_function('() => window.atelierPret === true', timeout=120000)
    pg.wait_for_timeout(4000)
    out = {}
    for nom, js in controles.items():
        try:
            out[nom] = pg.evaluate(js)
        except Exception as e:
            out[nom] = {'erreur': str(e)[:400]}
    out['erreurs_console'] = erreurs
    b.close()
print('@@' + json.dumps(out))
"""


class SceneLRMate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.isfile(os.path.join(RACINE, 'glb_site', 'sommaire.json')):
            raise unittest.SkipTest('glb_site/ absent : faire_atelier_glb.py --qualite site')
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py'), '--site'], check=True, capture_output=True)
        from serveur_local import servir
        with servir(os.path.join(RACINE, 'dist')) as base:
            r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, base + 'index.html'], input=json.dumps(CONTROLES), capture_output=True,
                               text=True, encoding='utf-8', timeout=600)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        if ligne is None:
            raise RuntimeError(r.stderr[-1500:])
        cls.res = json.loads(ligne[2:])

    def val(self, nom):
        v = self.res[nom]
        if isinstance(v, dict) and 'erreur' in v:
            self.fail(v['erreur'])
        return v

    def test_aucune_erreur_console(self):
        self.assertEqual(self.res['erreurs_console'], [])

    def test_coques_presentes(self):
        g = dict(self.val('groupes'))
        self.assertEqual(sorted(g), sorted(GROUPES))
        for n, k in g.items():
            self.assertGreater(k, 0, n)

    def test_cables_sous_la_peau(self):
        # Amorces de câble (8 mm sur le β0.3iS avec frein : à 20 mm elles traversaient le dôme du carter J3 et le toit de l'avant-bras) et tubes qui les mènent au faisceau :
        # dans la cavité de la coque qui les loge, à plus de 3 mm de la peau intérieure pour l'amorce et 1,5 mm pour le tube (J5 : 1,7 aujourd'hui).
        c = self.val('cables')
        for i, nom in (('2', 'axe 3, dans le bras 1'), ('3', 'axe 4, dans le carter J3'), ('4', 'axe 5, dans l\'avant-bras'), ('5', 'axe 6, dans l\'avant-bras')):
            with self.subTest(nom):
                self.assertGreater(c[i]['n'][0], 100)
                self.assertGreater(c[i]['n'][1], 20)
                self.assertGreater(c[i]['amorce'], 3.0)
                self.assertGreater(c[i]['tube'], 1.5)

    def test_amorces_hors_du_moteur_voisin(self):
        # Les amorces de J5 (roulis −180° autour de son axe : vers +z) ne traversent plus le carter du moteur de J6, et inversement.
        c = self.val('cables')
        for i in ('4', '5'):
            self.assertGreater(c[i]['voisin'], 1.5, i)


if __name__ == '__main__':
    unittest.main()

"""Scène 3D des robots dans Chromium : reconstruit le HTML, puis évalue des contrôles dans la page.

Playwright n'est pas dans outils/.venv : le navigateur est piloté par le Python du système (py -3.12), comme verifier.py.
Les tests sont sautés s'il n'y en a pas.
"""
import json, os, shutil, subprocess, sys, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
PY = ['py', '-3.12'] if shutil.which('py') else ['python3']

# Chaque contrôle est une expression JS évaluée dans la page ; elle rend des valeurs vérifiées côté Python.
CONTROLES = {
    # bords des textures des décalques « @ » : alpha maximal (0 = les grandes faces qui débordent restent invisibles)
    'bords_decals': """(() => GLB.mats.filter(m => m.name.startsWith('decal|@')).map(m => {
        const c = m.map.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
        let bord = 0, plein = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = d[4 * (y * W + x) + 3];
          if (x === 0 || y === 0 || x === W - 1 || y === H - 1) bord = Math.max(bord, a); if (a === 255) plein++; }
        return [m.name, bord, plein / (W * H)]; }))()""",
    # non-régression : le nom « decal|texte|#couleur|LxH » était coupé au « # » de la couleur (couleur et dimensions perdues)
    'noms_decals': "(() => GLB.mats.filter(m => m.name.startsWith('decal|')).map(m => [m.name, m.color.r, m.map.image.width / m.map.image.height]))()",
    # micro-défauts : écart de luminance de l'image rendue, grain coupé puis remis (GRAIN_K), robot par robot, cadré de près
    'grain': """(async () => { tourShow(-1); const gl = T.renderer.getContext(), out = {};
        for (const id of ['r6', 'scara', 'r3', 'r2', 'delta']) {
          selectRobot(id); await new Promise(r => setTimeout(r, 900));
          const px = k => { GRAIN_K.value = k; T.renderer.render(T.scene, T.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, d = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
          const a = px(0), b = px(1); let n = 0, s = 0;
          for (let i = 0; i < a.length; i += 4) { const e = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (e > 1) { n++; s += e / 3; } }
          out[id] = [n, n ? s / n : 0];
        }
        return out; })()""",
    'grain_matieres': "(() => [GLB.mats.filter(m => m.name === 'jaune_fanuc').every(m => m.userData.grain && GLB.dim.get(m).userData.grain), ['shell', 'dark', 'alu'].every(k => T.M[k].userData.grain && T.MD[k].userData.grain), !T.M.glass.userData.grain])()",
    # 2R : butées mécaniques qui touchent 4° au-delà des limites logicielles (curseurs), câble du moteur 2 qui suit l'axe 1 sans traverser le réducteur
    'butees_2r': """(() => { const g = R2.body.root, v = new THREE.Vector3(), w = new THREE.Vector3(), out = [];
        for (const [i, k] of [[0, 1], [1, 2]]) { const a = g.getObjectByName('butee' + k), b = g.getObjectByName('doigt' + k), L = R2.joints[i];
          for (const [q, cas] of [[L.min - 4, 'contact'], [L.max + 4, 'contact'], [L.min, 'limite'], [L.max, 'limite'], [0, 'libre']]) { const p = [0, 0]; p[i] = q; R2.body.set(p); g.updateMatrixWorld(true);
            a.getWorldPosition(v); b.getWorldPosition(w); out.push([k, q, cas, Math.hypot(v.x - w.x, v.y - w.y) - a.userData.r - b.userData.r]); } }
        R2.body.set(R2.q); return out; })()""",
    'cable_2r': """(() => { const g = R2.body.root, c = g.getObjectByName('cable_axe1'), p = c.geometry.attributes.position.array, out = [];
        for (const q1 of [-170, -90, 0, 90, 170]) { R2.body.set([q1, 0]); let rmin = 1e9, zmin = 1e9, zmax = -1e9;
          for (let i = 0; i < p.length; i += 3) { rmin = Math.min(rmin, Math.hypot(p[i], p[i + 1])); zmin = Math.min(zmin, p[i + 2]); zmax = Math.max(zmax, p[i + 2]); }
          const n = p.length / 3, m = c.userData.m; let bx = 0, by = 0; for (let j = n - m; j < n; j++) { bx += p[3 * j] / m; by += p[3 * j + 1] / m; }
          out.push([q1, rmin, zmin, zmax, Math.hypot(bx - 55 * Math.cos(q1 * DEG), by - 55 * Math.sin(q1 * DEG))]); }
        R2.body.set(R2.q); return out; })()""",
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
    pg.goto(sys.argv[1]); pg.wait_for_function('() => typeof T !== "undefined" && T.ok', timeout=60000)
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


class Scene(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py')], check=True, capture_output=True)
        url = 'file:///' + os.path.join(RACINE, 'atelier_autonome.html').replace(os.sep, '/').lstrip('/')
        r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, url], input=json.dumps(CONTROLES), capture_output=True,
                           text=True, encoding='utf-8', timeout=240)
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

    def test_plaques_a_bords_transparents(self):
        L = self.val('bords_decals')
        self.assertGreaterEqual(len(L), 4)
        for nom, bord, plein in L:
            with self.subTest(nom):
                self.assertEqual(bord, 0)
                self.assertGreater(plein, 0.25)                    # le décalque n'est pas vide pour autant

    def test_decals_gardent_couleur_et_proportions(self):
        for nom, rouge, ratio in self.val('noms_decals'):
            with self.subTest(nom):
                champs = nom.split('|')
                self.assertEqual(len(champs), 4)
                l, h = map(float, champs[3].split('x'))
                self.assertAlmostEqual(ratio, l / h, delta=0.03)
                if champs[1].startswith('@'):
                    self.assertAlmostEqual(rouge, 1.0, places=3)       # texture en couleurs : teinte blanche

    def test_grain_visible_mais_discret(self):
        for robot, (pixels, ecart) in self.val('grain').items():
            with self.subTest(robot):
                self.assertGreater(pixels, 500)                    # on le voit
                self.assertLess(ecart, 9)                          # sobre : quelques niveaux sur 255

    def test_grain_sur_les_peintures(self):
        self.assertEqual(self.val('grain_matieres'), [True, True, True])

    def test_butees_2r_touchent_aux_limites(self):
        for axe, q, cas, jeu in self.val('butees_2r'):
            with self.subTest(axe=axe, q=q):
                if cas == 'contact':
                    self.assertAlmostEqual(jeu, 0, delta=0.3)
                else:
                    self.assertGreater(jeu, 1 if cas == 'limite' else 5)

    def test_cable_2r_suit_l_axe_1(self):
        for q1, rmin, zmin, zmax, bout in self.val('cable_2r'):
            with self.subTest(q1=q1):
                self.assertGreater(rmin, 40)                       # passe au large du réducteur et de la butée
                self.assertGreater(zmin, 179.5)                    # au-dessus de la platine
                self.assertLess(zmax, 208)                         # sous le plat 1
                self.assertLess(bout, 0.5)                         # son bout reste sur le serre-câble du bras


if __name__ == '__main__':
    unittest.main()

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
    # 2R : butées (goupille d'acier fixe, plot d'acier tournant) qui se touchent 3° au-delà des limites de l'atelier (curseurs) ; câble du moteur 2 qui suit l'axe 1 :
    # au large du réducteur et des butées, par le trou de la platine sans toucher son bord, sous le plat 1, bout sur le serre-câble
    'butees_2r': """(() => { const g = R2.body.root, out = [];
        const groupe = (fi, seg) => { let r = null; g.traverse(o => { if (o.userData.fi === fi && o.parent && o.parent.userData.seg === seg) r = o; }); return r; };
        const pin = [groupe('r2_goupille_butee', 0), groupe('r2_goupille_butee', 1)], plot = [groupe('r2_plot_butee', 1), groupe('r2_plot_butee', 2)];
        if (pin.concat(plot).some(o => !o)) return { erreur: 'goupille ou plot de butée introuvable' };
        for (const [i, k] of [[0, 1], [1, 2]]) { const L = R2.joints[i], p = pin[i].children[0], b = plot[i].children[0];
          p.geometry.computeBoundingBox(); b.geometry.computeBoundingBox();
          const gp = p.geometry.boundingBox, gb = b.geometry.boundingBox, rp = (gp.max.x - gp.min.x) / 2, cb = gb.getCenter(new THREE.Vector3()), tb = gb.getSize(new THREE.Vector3());
          for (const [q, cas] of [[L.min - 3, 'contact'], [L.max + 3, 'contact'], [L.min, 'limite'], [L.max, 'limite'], [0, 'libre']]) {
            const pose = [0, 0]; pose[i] = q; R2.body.set(pose); g.updateMatrixWorld(true);
            const l = b.worldToLocal(p.localToWorld(gp.getCenter(new THREE.Vector3()))), bp = new THREE.Box3().setFromObject(p), bb = new THREE.Box3().setFromObject(b);
            const dx = Math.max(Math.abs(l.x - cb.x) - tb.x / 2, 0), dy = Math.max(Math.abs(l.y - cb.y) - tb.y / 2, 0);     // distance dans le plan du plot (face plane) à l'axe de la goupille
            out.push([k, q, cas, Math.hypot(dx, dy) - rp, Math.min(bp.max.z, bb.max.z) - Math.max(bp.min.z, bb.min.z)]); } }
        R2.body.set(R2.q); return out; })()""",
    'cable_2r': """(() => { const g = R2.body.root, c = g.getObjectByName('cable_axe1'), p = c.geometry.attributes.position.array, m = c.userData.m, n = p.length / 3, v = new THREE.Vector3(), poses = [];
        const trouve = f => { let r = null; g.traverse(o => { if (!r && f(o)) r = o; }); return r; };
        const platine = new THREE.Box3().setFromObject(trouve(o => o.userData.fi === 'platine')), hx = -62, hy = 0, hr = 5.2;          // trou de passage de la platine : pxSocle2R
        const z1 = trouve(o => o.userData.fi === 'plat_alu' && o.parent.userData.seg === 1).position.z, zc = z1 - 5.4;               // dessous du plat 1, axe de la gaine
        const bord = (a, i, j) => { let d = 1e9; for (let k = i; k < j; k++) { v.set(a[3 * k], a[3 * k + 1], a[3 * k + 2]); if (v.z >= platine.min.z && v.z <= platine.max.z) d = Math.min(d, hr - Math.hypot(v.x - hx, v.y - hy)); } return d; };
        const desc = trouve(o => o.isMesh && o.userData.fi === 'cable' && o.geometry.parameters && o.geometry.parameters.path && Math.hypot(o.geometry.parameters.path.getPoint(0).x - hx, o.geometry.parameters.path.getPoint(0).y - hy) < 0.01);
        const d = desc.geometry.attributes.position.array; let dzmin = 1e9, dzmax = -1e9; for (let k = 2; k < d.length; k += 3) { dzmin = Math.min(dzmin, d[k]); dzmax = Math.max(dzmax, d[k]); }
        const descente = { traverse: dzmin < platine.min.z && dzmax > platine.max.z, jeu: bord(d, 0, d.length / 3) };
        const pin = trouve(o => o.userData.fi === 'r2_goupille_butee' && o.parent.userData.seg === 0).children[0], plot = trouve(o => o.userData.fi === 'r2_plot_butee' && o.parent.userData.seg === 1).children[0];
        pin.geometry.computeBoundingBox(); plot.geometry.computeBoundingBox();
        for (const q1 of [-170, -90, 0, 90, 170]) { R2.body.set([q1, 0]); g.updateMatrixWorld(true);
          const cp = pin.localToWorld(pin.geometry.boundingBox.getCenter(new THREE.Vector3())), bp = new THREE.Box3().setFromObject(pin), rp = (pin.geometry.boundingBox.max.x - pin.geometry.boundingBox.min.x) / 2, gb = plot.geometry.boundingBox;
          let rmin = 1e9, zmax = -1e9, dbut = 1e9;
          for (let i = 0; i < n; i++) { v.set(p[3 * i], p[3 * i + 1], p[3 * i + 2]); rmin = Math.min(rmin, Math.hypot(v.x, v.y)); zmax = Math.max(zmax, v.z);
            const l = plot.worldToLocal(v.clone());                                                                                 // distance exacte au plot (boîte), puis à la goupille (cylindre)
            dbut = Math.min(dbut, Math.hypot(Math.max(gb.min.x - l.x, 0, l.x - gb.max.x), Math.max(gb.min.y - l.y, 0, l.y - gb.max.y), Math.max(gb.min.z - l.z, 0, l.z - gb.max.z)));
            dbut = Math.min(dbut, Math.hypot(Math.max(Math.hypot(v.x - cp.x, v.y - cp.y) - rp, 0), Math.max(bp.min.z - v.z, 0, v.z - bp.max.z))); }
          let bx = 0, by = 0, bz = 0; for (let j = n - m; j < n; j++) { bx += p[3 * j] / m; by += p[3 * j + 1] / m; bz += p[3 * j + 2] / m; }
          poses.push([q1, rmin, dbut, bord(p, 0, n), zmax, z1, Math.hypot(bx - 55 * Math.cos(q1 * DEG), by - 55 * Math.sin(q1 * DEG)), bz - zc]); }
        R2.body.set(R2.q); return { descente, poses }; })()""",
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
        for axe, q, cas, jeu, recouvrement in self.val('butees_2r'):
            with self.subTest(axe=axe, q=q):
                if cas == 'contact':
                    self.assertAlmostEqual(jeu, 0, delta=0.3)                  # goupille et plot se touchent (± 173° et ± 153°)...
                    self.assertGreater(recouvrement, 3)                        # ... à la même hauteur
                else:
                    self.assertGreater(jeu, 1 if cas == 'limite' else 5)       # ± 170° et ± 150° : au moins 1 mm ; dans la course : plus de 5 mm

    def test_cable_2r_suit_l_axe_1(self):
        c = self.val('cable_2r')
        self.assertTrue(c['descente']['traverse'])                             # le câble descend sous la platine par son trou...
        self.assertGreaterEqual(c['descente']['jeu'], 0.3)                     # ... sans toucher son bord
        for q1, rmin, dbut, bord, zmax, z1, bout, ecart_z in c['poses']:
            with self.subTest(q1=q1):
                self.assertGreater(rmin, 40)                       # passe au large du réducteur
                self.assertGreaterEqual(dbut, 1)                   # ... et des butées de l'axe 1 (goupille et plot)
                self.assertGreaterEqual(bord, 0.3)                 # la boucle ne touche pas la platine : hors du trou, jamais sous le dessus ; dans le trou, loin du bord
                self.assertLess(zmax, z1)                          # sous le plat 1
                self.assertLess(bout, 0.5)                         # son bout reste sur le serre-câble du bras...
                self.assertLess(abs(ecart_z), 0.5)                 # ... à la hauteur de la gaine


if __name__ == '__main__':
    unittest.main()

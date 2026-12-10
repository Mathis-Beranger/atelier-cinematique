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
    # étape 7 (2026-12-10) : fixation du SR-3iA, du 3R et du LR Mate sur leur support. Les têtes de vis de la CAO sont retirées du segment 0 (le contrôle en compte avant, puis dans le robot ;
    # le pied du LR Mate n'en a aucune : rien à retirer) ; les vis posées ont leur rondelle sous la tête et leur tige dans l'axe de la rondelle. [x, y, z min, z max] de chaque pièce, dans
    # le repère du robot. LR Mate : la CAO perce déjà les quatre trous φ 11 du pied ; on mesure leur rayon par des rayons verticaux (hors d'atteinte de la tige de la vis, qui les traverse).
    'semelle': """(() => {
        const D = { scara: { mod: 'scara', z: 228, hc: 6, rc: 7, cao: [[-64, -58], [-64, 58], [60, -58], [60, 58]], fi: 'scara_' },
                    r3: { mod: 'r3', z: 9, hc: 4.5, rc: 5.25, cao: [[-48, -43.5], [-48, 43.5], [45, -43.5], [45, 43.5]], fi: 'r3_' },
                    r6: { mod: 'r6', z: 15, hc: 0, rc: 0, cao: [], fi: 'lr_', trous: [[-82.5, -82.5], [-82.5, 82.5], [82.5, -82.5], [82.5, 82.5]] } }, out = {};
        const tetes = (g, d) => { const P = g.attributes.position, I = g.index.array, v = new THREE.Vector3(); let n = 0;
          for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, ok = true;
            for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, I[i + k]); x += v.x / 3; y += v.y / 3; ok = ok && v.z > d.z - 0.05 && v.z < d.z + d.hc + 0.05; }
            if (ok && d.cao.some(c => Math.hypot(x - c[0], y - c[1]) < d.rc + 0.5)) n++; }
          return n; };
        for (const id of Object.keys(D)) {
          const d = D[id], R = ROBOTS.find(r => r.id === id), root = R.body.root, rep = { tetes_avant: 0, tetes_cao: 0, retires: 0, vis: [], tetes_vis: [], rondelles: [], trous: [] };
          root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
          const aciers = glbGroupe(d.mod, 'seg0').filter(e => e.m.name.replace(/#[0-9]+$/, '') === 'acier');
          rep.tetes_avant = aciers.reduce((s, e) => s + tetes(e.g, d), 0);
          root.traverse(o => { if (o.isMesh && o.parent.parent === root && o.material.name && o.material.name.replace(/#[0-9]+$/, '') === 'acier') rep.tetes_cao += tetes(o.geometry, d); });
          rep.retires = aciers.reduce((s, e) => s + (e.g.index.count - (e.g.userData.sansTetes ? e.g.userData.sansTetes.g : e.g).index.count) / 3, 0);     // triangles ôtés par visSemelle
          const boite = o => { const b = new THREE.Box3().setFromObject(o).applyMatrix4(inv); return [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.min.z, b.max.z, b.max.x - b.min.x]; };
          const vis = root.children.find(o => o.userData.fi === d.fi + 'vis_semelle'), ron = root.children.find(o => o.userData.fi === d.fi + 'rondelle_semelle');
          vis.children.forEach(o => { if (o.isMesh) rep.vis.push(boite(o)); else rep.tetes_vis.push(boite(o)); });
          ron.children.forEach(o => { if (o.isMesh) rep.rondelles.push(boite(o)); });
          if (d.trous) {                                                       // rayon du trou de la CAO : plus petite distance à son axe où un rayon vertical touche le dessus du pied
            const geos = new Set(glbGroupe(d.mod, 'seg0').map(e => e.g)), ms = [], rc = new THREE.Raycaster();
            root.traverse(o => { if (o.isMesh && (geos.has(o.geometry) || [...geos].some(g => g.userData.sansTetes && g.userData.sansTetes.g === o.geometry))) ms.push(o); });
            for (const [x, y] of d.trous) rep.trous.push([0, 90, 180, 270].map(a => { a *= Math.PI / 180;
              for (let r = 0; r <= 9; r += 0.1) { rc.set(new THREE.Vector3(x + r * Math.cos(a), y + r * Math.sin(a), d.z + 45), new THREE.Vector3(0, 0, -1));
                const h = rc.intersectObjects(ms, false); if (h.length && h[0].point.z > d.z - 0.5) return r; }
              return null; }));
          }
          out[id] = rep;
        }
        return out; })()""",
    # étape 7 : le LR Mate joue ses trois programmes exemples (palettisation, tour, soudure) ; à chaque image, aucun sommet d'une pièce mobile (segments 1 à 6, pince et outil compris) ne
    # doit entrer dans le volume des quatre vis du pied (cylindres de rayon 10, de la semelle z 15 au dessus des têtes z 27). rend le nombre d'images, de programmes en défaut, et le premier contact
    'semelle_balayage': """(() => {
        const R = ROBOTS.find(r => r.id === 'r6'), root = R.body.root, remettre = selfTestEtat();
        const vis = [[-82.5, -82.5], [-82.5, 82.5], [82.5, -82.5], [82.5, 82.5]], RR = 10, Z0 = 15, Z1 = 27;
        const zone = new THREE.Box3(new THREE.Vector3(-82.5 - RR, -82.5 - RR, Z0 - 1), new THREE.Vector3(82.5 + RR, 82.5 + RR, Z1));
        const seg = o => { for (let p = o; p; p = p.parent) if (p.userData.seg !== undefined) return p.userData.seg; return -1; };
        const bb = new THREE.Box3(), M = new THREE.Matrix4(), v = new THREE.Vector3(), res = { programmes: [], images: 0, defauts: 0, pieces: 0 };
        let mob = [];
        const lister = () => { mob = []; root.traverse(o => { if (o.isMesh && seg(o) >= 1) mob.push(o); }); res.pieces = Math.max(res.pieces, mob.length); };
        const contact = () => {
          root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
          for (const o of mob) {
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            if (o.geometry.boundingBox.isEmpty() || !bb.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)).intersectsBox(zone)) continue;
            const P = o.geometry.attributes.position;
            for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M);
              if (v.z < Z0 || v.z > Z1) continue;
              for (const [sx, sy] of vis) if (Math.hypot(v.x - sx, v.y - sy) < RR) return [seg(o), v.x, v.y, v.z]; }
          }
          return null; };
        try {
          selectRobot('r6');
          WORKS.r6.forEach((d, i) => {
            if (R.wk) wkClose(R); wkOpen(R, i); lister();
            let n = 0, hit = null;
            selfTestCycle(R, () => { n++; if (n % 25 === 1) lister(); if (!hit) hit = contact(); });
            res.programmes.push([d.title, n, hit]); res.images += n; if (hit) res.defauts++;
          });
          if (R.wk) wkClose(R);
        } finally { remettre(); }
        return res; })()""",
    # étape 7 : bloc d'électrovannes du SR-3iA (déduit), dans le coffret arrière : boîte [x0, x1, y0, y1, z0, z1] de chaque groupe, dans le repère du robot, à l'arrêt et à une posture éloignée du repos
    'vannes': """(() => {
        const R = ROBOTS.find(r => r.id === 'scara'), root = R.body.root, out = {};
        root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
        root.traverse(o => { const k = o.userData.fi; if (k && /^scara_(bloc|raccords|connecteurs|vis)_vannes$/.test(k)) { const b = new THREE.Box3().setFromObject(o).applyMatrix4(inv); out[k] = [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z]; } });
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

    def test_semelle_vis_aux_places_du_manuel(self):
        # semelle de la CAO : x et y de chaque robot (SR-3iA : 150 × 140 ; 3R : × 0,75 ; LR Mate : pied de 190 × 190, sans le panneau arrière) ; pointe : le SR-3iA se visse dans la plaque de la
        # rehausse (z 196 à 216), le 3R et le LR Mate traversent leur semelle (9 et 15) et sortent dans le support. Colonnes : x0, x1, y0, y1, z de la semelle, p0, p1 (plaque), rayon de la rondelle
        # (ISO 7089 : M8, M6, M10), son épaisseur, demi-entraxe des vis, diamètre et hauteur de la tête (ISO 4762), têtes de la CAO attendues dans le fichier (le pied du LR Mate n'en a pas)
        semelle = {'scara': (-80, 70, -70, 70, 228, 196, 216, 8, 1.6, 60, 13, 8, True), 'r3': (-60, 52.5, -52.5, 52.5, 9, None, None, 6, 1.6, 45, 10, 6, True),
                   'r6': (-95, 95, -95, 95, 15, None, None, 10, 2.0, 82.5, 16, 10, False)}
        res = self.val('semelle')
        self.assertEqual(sorted(res), sorted(semelle))
        for robot, r in res.items():
            x0, x1, y0, y1, z, p0, p1, rw, he, demi, dk, k, caotetes = semelle[robot]
            with self.subTest(robot):
                if caotetes:
                    self.assertGreater(r['tetes_avant'], 200)          # le contrôle voit les quatre têtes de la CAO dans le fichier...
                    self.assertGreater(r['retires'], 200)              # ... visSemelle les retire...
                else:
                    self.assertEqual(r['tetes_avant'], 0)              # le pied du LR Mate n'a aucune tête : le filtre ne doit rien ôter de sa CAO
                    self.assertEqual(r['retires'], 0)
                self.assertEqual(r['tetes_cao'], 0)                    # ... et n'en trouve plus aucune dans le robot : rien ne double ni ne scintille
                self.assertEqual(len(r['vis']), 4)
                self.assertEqual(len(r['tetes_vis']), 4)
                self.assertEqual(len(r['rondelles']), 4)
                for (x, y, t0, t1, d), (xr, yr, r0, r1, dr), (xt, yt, h0, h1, dt) in zip(r['vis'], r['rondelles'], r['tetes_vis']):
                    self.assertAlmostEqual(x, xr, delta=0.01)          # tige dans l'axe de sa rondelle
                    self.assertAlmostEqual(y, yr, delta=0.01)
                    self.assertAlmostEqual(xt, xr, delta=0.01)         # et de sa tête
                    self.assertAlmostEqual(yt, yr, delta=0.01)
                    self.assertAlmostEqual(r0, z, delta=0.01)          # rondelle posée sur la semelle
                    self.assertAlmostEqual(t1, r1, delta=0.01)         # tête sur la rondelle (le dessous de la tête est le haut de la tige)
                    self.assertAlmostEqual(h0, r1, delta=0.01)
                    self.assertAlmostEqual(h1 - h0, k, delta=0.05)     # tête ISO 4762 : φ dk × k
                    self.assertAlmostEqual(dt, dk, delta=0.01)
                    self.assertAlmostEqual(abs(x), demi, delta=0.01)   # 120 × 120 mm (SR-3iA), 90 × 90 (3R), 165 × 165 (LR Mate, fig. 1.2 (a))
                    self.assertAlmostEqual(abs(y), demi, delta=0.01)
                    self.assertAlmostEqual(dr, 2 * rw, delta=0.01)     # rondelle ISO 7089
                    self.assertAlmostEqual(r1 - r0, he, delta=0.01)    # épaisseur de la rondelle
                    self.assertGreaterEqual(x - rw, x0)                # la rondelle reste sur la semelle
                    self.assertLessEqual(x + rw, x1)
                    self.assertGreaterEqual(y - rw, y0)
                    self.assertLessEqual(y + rw, y1)
                    if p0 is not None:
                        self.assertGreater(t0, p0)                     # la pointe reste dans la plaque de la rehausse
                        self.assertLess(t0, p1)
                    else:
                        self.assertLess(t0, 0)                         # la pointe sort sous la semelle, dans le support
        # LR Mate : la tige (M10, rayon 5) passe dans le trou φ 11 de la CAO (rayon 5,5) avec un jeu radial de 0,5 mm, sans le toucher ni flotter dans un trou plus grand
        self.assertEqual(len(res['r6']['trous']), 4)
        for rayons in res['r6']['trous']:
            for rayon in rayons:
                self.assertIsNotNone(rayon)
                self.assertGreaterEqual(rayon, 5.2)                    # le trou est plus large que la tige (rayon 5)...
                self.assertLessEqual(rayon, 5.8)                       # ... et c'est bien le φ 11 du manuel

    def test_lrmate_vis_de_semelle_hors_de_portee_des_programmes(self):
        # sur les images des trois programmes exemples (palettisation, chargement d'un tour, soudure), aucune pièce mobile n'entre dans le volume des vis du pied (z 15 à 27, rayon 10)
        b = self.val('semelle_balayage')
        self.assertEqual(len(b['programmes']), 3)
        self.assertGreater(b['images'], 1000)                          # les programmes ont bien été joués
        self.assertGreater(b['pieces'], 20)                            # et le contrôle voyait les pièces mobiles
        for titre, images, contact in b['programmes']:
            with self.subTest(titre):
                self.assertGreater(images, 100)
                self.assertIsNone(contact)

    def test_bloc_electrovannes_scara_dans_le_coffret(self):
        # bloc déduit (FANUC ne publie ni sa série ni ses cotes) : il tient dans le coffret, derrière la plaque, au-dessus du boîtier à piles (z 324 au plus) et le toit du coffret,
        # et reste dans la base : sans collision possible sur la plage de l'atelier
        v = self.val('vannes')
        self.assertEqual(sorted(v), ['scara_bloc_vannes', 'scara_connecteurs_vannes', 'scara_raccords_vannes', 'scara_vis_vannes'])
        X0, X1 = -125.63, -93.1
        for k, (x0, x1, y0, y1, z0, z1) in v.items():
            with self.subTest(k):
                self.assertGreaterEqual(x0, X0 - 5.5)                  # seules les tiges des vis entrent dans la plaque (6 mm)
                self.assertLessEqual(x1, X1)                           # derrière le plan de joint, à 32,5 mm au plus (commandes manuelles comprises) : il reste de la place devant
                self.assertGreater(y0, -54.8 + 3)                      # coffret : y ± 54,8 de paroi à paroi, moins la peau
                self.assertLess(y1, 54.8 - 3)
                self.assertGreaterEqual(z0, 326)
                self.assertLessEqual(z1, 364 if k == 'scara_raccords_vannes' else 357)     # les raccords montent à 363 mais à 6 mm devant la plaque, loin du raccord d'AIR1 qui est derrière
        b = v['scara_bloc_vannes']
        self.assertAlmostEqual(b[0], X0, delta=0.01)                   # le pied touche la plaque : ni vide ni recouvrement
        self.assertGreaterEqual(v['scara_raccords_vannes'][0], X0 + 5)  # les raccords ne touchent pas la plaque (passage d'AIR1)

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

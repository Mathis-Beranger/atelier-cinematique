"""Image photographique (src/photo/) dans la page, sur le fichier autonome : premières surfaces comparées au lancer de rayons de three.js, four blanc (conservation
de l'énergie), retour au temps réel en une image, arrêt une fois l'image terminée, mémoire rendue, programmes à une seule cible, rien sur une machine modeste.
Une carte graphique est nécessaire (WebGL 2, textures flottantes) : sinon les tests sont sautés."""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import ScenePage

ATTENDRE = """const attendre = async (f, ms = 90000) => { const t = performance.now(); while (!f()) { if (PHOTO.erreur) throw new Error(PHOTO.erreur); if (performance.now() - t > ms) throw new Error('délai : ' + f); await new Promise(r => setTimeout(r, 40)); } };"""

class Photo(ScenePage, unittest.TestCase):
    PARAMS, CALME, DELAI, TRONQUE = '?photo=1', True, 400, 900
    PREPARE = "window.passes = 0; if (typeof guideClose === 'function') guideClose();"
    CONTROLES = {
        'possible': "() => { const g = T.renderer.getContext(); return !!(photoVeut() && T.machine && T.machine.classe !== 'logiciel'); }",
        # Premières surfaces : distance lue dans l'image contre celle de THREE.Raycaster, loin des bords ; l'objectif est fermé (PHOTO.nu : ni flou, ni grain)
        'surfaces': "async () => { " + ATTENDRE + """ if (!photoVeut()) return null; PHOTO.nu = true; PHOTO.tours = [6]; await robotPret('r2', 2); selectRobot('r2'); inspOpen(byId.r2); await attendre(() => window.atelierCalme !== false && INSP.units.length); photoArret(); PHOTO.lieu = null; INSP.peelTo = null; INSP.peel = 0; inspPeelSync();
          const d = PHG.gl.drawArrays.bind(PHG.gl); PHG.gl.drawArrays = (...a) => { window.passes++; d(...a); }; await attendre(() => window.photoPret && PHOTO.lieu === 'insp');
          const Z = PHOTO.tailles, gl = PHG.gl, f = new Float32Array(4 * Z.W * Z.H); phEtat(); gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(Z.cM)); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, Z.W, Z.H, gl.RGBA, gl.FLOAT, f); gl.readBuffer(gl.COLOR_ATTACHMENT0); phRendre();
          const L = photoPieces('insp'), opaques = L.filter(e => e.voile === 1).map(e => e.o), voiles = L.filter(e => e.voile < 1).map(e => e.o), R = new THREE.Raycaster(), v = new THREE.Vector2(); R.layers.enable(LOTS.calque); /* pièces dessinées par un lot (09_lots.js) : rangées sur un calque que le lanceur de three.js ne voit pas sans cela */ let n = 0, faux = 0, pire = 0;
          const t = (x, y, O) => { v.set((x + 0.5) / Z.W * 2 - 1, (y + 0.5) / Z.H * 2 - 1); R.setFromCamera(v, INSP.camera); const h = R.intersectObjects(O, false); return h.length ? h[0].distance : Infinity; };
          for (let i = 0; i < 900 && n < 250; i++) { const x = Math.floor(Z.W * (0.2 + 0.5 * ((i * 0.754877666) % 1))), y = Math.floor(Z.H * (0.1 + 0.8 * ((i * 0.569840296) % 1))), a = t(x, y, opaques); if (!isFinite(a) || isFinite(t(x, y, voiles))) continue;
            const pente = Math.max(...[[3, 0], [-3, 0], [0, 3], [0, -3]].map(([p, q]) => Math.abs(t(x + p, y + q, opaques) - a))); if (!(pente < 5)) continue; /* bord de pièce */ const w = f[4 * (y * Z.W + x) + 3], e = w > 0 ? Math.abs(1 / w - a) : 1e9; n++; pire = Math.max(pire, e); if (e > 0.1 + pente / 3) faux++; /* le rayon tombe au hasard dans le pixel */ }
          return { n, faux, pire }; }""",
        # Image finie : plus aucun dessin ; un mouvement de caméra : image temps réel dans la même image de l'écran
        'repos': "async () => { " + ATTENDRE + " if (!photoVeut()) return null; await attendre(() => window.photoPret); const a = window.passes; await new Promise(r => setTimeout(r, 1200)); return window.passes - a; }",
        'retour': "async () => { " + ATTENDRE + """ if (!photoVeut()) return null; await attendre(() => window.photoPret); let n = 0; const R = T.renderer, r = R.render.bind(R); R.render = (...a) => { n++; r(...a); }; const c = INSP.controls.target.clone(); INSP.camera.position.x += 5; INSP.camera.lookAt(c);
          let images = 0; while (!n && images < 10) { await new Promise(f => requestAnimationFrame(f)); images++; } const o = { images, pret: window.photoPret, vue: PHOTO.vue }; delete R.render; R.render = r; return o; }""",
        # Four blanc : sous un ciel uniforme de luminance 1, un objet qui n'absorbe rien est invisible, quelles que soient sa rugosité et sa matière
        'four': "async () => { " + ATTENDRE + """ if (!photoVeut()) return null; const pl = window.photoPlateau, li = window.photoLigne, o = {}, w = 16, h = 8, C = photoCiel(w, h, new Float32Array(3 * w * h).fill(1)); PHOTO.rebonds = 24; PHOTO.tours = [24];
          window.photoPlateau = (cam, b) => ({ ...pl(cam, b), sources: [], ciel: C, cielP: 1, sol: [0, 0, 0, 0], fond: [1, 1, 1], plafond: 1e9, plafI: 1e9, vign: 0 });
          for (const [nom, r, m, v] of [['mat', 1, 0, 0], ['satine', 0.35, 0, 0], ['verni', 0.6, 0, 1], ['metal_lisse', 0.15, 1, 0], ['metal_mat', 0.8, 1, 0]]) { window.photoLigne = (M, R, i, c) => { li(M, R, i, c); R.set([1, 1, 1, 1, r, m, v, 0.1, 1, 1, 1, 0.04, -1, 0, -1, 0], i); }; photoArret(); PHOTO.signe = 0; await attendre(() => !window.photoPret); await attendre(() => window.photoPret);
            const Z = PHOTO.tailles, gl = PHG.gl, f = new Float32Array(4 * Z.W * Z.H), g = new Float32Array(4 * Z.W * Z.H); phEtat(); gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(Z.cS)); gl.readPixels(0, 0, Z.W, Z.H, gl.RGBA, gl.FLOAT, f); gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(Z.cM)); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, Z.W, Z.H, gl.RGBA, gl.FLOAT, g); gl.readBuffer(gl.COLOR_ATTACHMENT0); phRendre();
            let s = 0, n = 0; for (let i = 0; i < f.length; i += 4) if (g[i + 3] > 0) { s += f[i + 1] / f[i + 3]; n++; } o[nom] = s / n; }
          window.photoPlateau = pl; window.photoLigne = li; PHOTO.rebonds = 7; return o; }""",
        # Page figée 0,7 s pendant le calcul (machine chargée) : il continue, il ne repart pas de zéro ; plus personne n'affiche la scène : il s'arrête
        'accroc': "async () => { " + ATTENDRE + """ if (!photoVeut()) return null; PHOTO.nu = false; PHOTO.tours = [4, 16, 32]; const depart = () => { photoArret(); PHOTO.signe = 0; return attendre(() => PHOTO.marche && PHOTO.bilan.calcul && !window.photoPret); }; await depart(); const b = PHOTO.bilan;
          for (let i = 0; i < 3 && !window.photoPret; i++) { const t = performance.now(); while (performance.now() - t < 700); await new Promise(r => setTimeout(r, 150)); } await attendre(() => window.photoPret); const suite = PHOTO.bilan === b;
          await depart(); const f = window.photoTient; window.photoTient = () => true; await new Promise(r => setTimeout(r, 2500)); const seul = PHOTO.marche && !window.photoPret && !!PHOTO.gen; window.photoTient = f; return { suite, seul }; }""",
        # Un programme à plusieurs cibles est recompilé au premier dessin (ANGLE, Direct3D), page figée : seuls deux programmes très courts en ont le droit
        'cibles': "() => Object.entries(photoProgs(null)).filter(([k, s]) => s.split('layout(location').length > 2).map(x => x[0])",
        # L'atelier est éclairé par la carte HDR de l'entrepôt, pas par le ciel de studio de secours (le pack embarqué ne se lit qu'une fois)
        'ciel': "async () => { " + ATTENDRE + " if (!photoVeut()) return null; await attendre(() => DECOR.fait); const C = photoCielDecor(); await attendre(() => C.fait); return C.ciel ? 'entrepôt' : String(C.erreur); }",
        # Plateau : l'objet touche la table au sommet près ; vu par-dessous, il est couché dessus (la table est toujours sous l'objectif, jamais un plafond) ; Delta : pendu, table sous la nacelle
        'plateau': """async () => { const o = {}, cote = (S, U) => { let b = Infinity; const v = new THREE.Vector3(); photoPieces('insp').forEach(e => { if (e.decor || e.voile <= 0.02) return; e.o.updateMatrixWorld(true); const p = e.o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(e.o.matrixWorld); b = Math.min(b, v.dot(U)); } }); return b; };
          const pose = async d => { INSP.cam = null; const c = INSP.controls.target, k = INSP.camera.position.distanceTo(c); INSP.camera.position.copy(c).add(new THREE.Vector3(...d).normalize().multiplyScalar(k)); INSP.controls.update(); INSP.camera.updateMatrixWorld(true); };
          const lire = () => { const L = photoPieces('insp').filter(e => !(e.o.isInstancedMesh)), X = [], bo = [], B = new THREE.Box3(), b = new THREE.Box3(); L.forEach(e => { e.o.updateMatrixWorld(true); const g = e.o.geometry; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox).applyMatrix4(e.o.matrixWorld); X.push({ e: { ...e, g }, M: e.o.matrixWorld.elements.slice() }); bo.push(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z); if (!e.decor && e.voile > 0.5) B.union(b); });
            const S = photoPlateau(INSP.camera, B, X, bo), U = new THREE.Vector3(S.rep[2], S.rep[5], S.rep[8]); return { S, U, ecart: cote(S, U) - S.dalleZ[0], oeil: INSP.camera.position.dot(U) - S.dalleZ[0], h: U.toArray() }; };
          await robotPret('r2', 2); selectRobot('r2'); inspOpen(byId.r2); inspFocus(INSP.units.find(u => u.org).org); INSP.cam = null;
          await pose([1, -1.15, 0.75]); let r = lire(); o.pose = [r.ecart, r.oeil > 0, r.h[2]]; await pose([0.6, -0.7, -0.5]); r = lire(); o.dessous = [r.ecart, r.oeil > 0, Math.abs(r.h[2]) < 1e-6]; await pose([0.05, -0.05, -1]); r = lire(); o.aplomb = [r.ecart, r.oeil > 0, r.h[2]];
          inspClose(); await robotPret('delta', 2); selectRobot('delta'); inspOpen(byId.delta); r = lire(); o.delta = [r.ecart > 50, r.S.dalleZ[0] < r.S.sol[0] + 1000 && r.S.dalleZ[0] > r.S.sol[0]]; inspClose(); selectRobot('r2'); inspOpen(byId.r2); return o; }""",
        'libere': "async () => { if (!photoVeut()) return null; inspClose(); PHOTO.u = null; const q = T.quality; T.quality = 'moyenne'; const v = photoVeut(), n = PHG.tex.size; T.quality = q; return { v, n }; }",
        'modeste': "() => { const m = T.machine; PHOTO.u = null; T.machine = Object.assign({}, m, { classe: 'integree' }); PHOTO.q = null; const q = T.quality; T.quality = 'auto'; const v = photoVeut(); T.machine = m; T.quality = q; PHOTO.q = null; return v; }",
    }
    def setUp(self):
        if not self.val('possible'): self.skipTest('pas de carte graphique adaptée')
    def test_surfaces(self):
        v = self.val('surfaces'); self.assertGreater(v['n'], 60, v); self.assertLessEqual(v['faux'], v['n'] * 0.01, v)
    def test_plateau(self):
        v = self.val('plateau')
        for vue in ('pose', 'dessous', 'aplomb'):
            with self.subTest(vue=vue): self.assertAlmostEqual(v[vue][0], 0.02, delta=0.02, msg=v); self.assertTrue(v[vue][1], v)
        self.assertEqual([v['pose'][2], v['dessous'][2], v['aplomb'][2]], [1, True, -1], v); self.assertEqual(v['delta'], [True, True], v)
    def test_repos(self): self.assertEqual(self.val('repos'), 0)
    def test_retour(self):
        v = self.val('retour'); self.assertLessEqual(v['images'], 2, v); self.assertFalse(v['pret']); self.assertFalse(v['vue'])
    def test_four_blanc(self):
        for nom, x in self.val('four').items():
            with self.subTest(matiere=nom): self.assertAlmostEqual(x, 1, delta=0.03)
    def test_accroc_de_la_machine(self): self.assertEqual(self.val('accroc'), {'suite': True, 'seul': False})
    def test_une_cible_par_programme(self): self.assertEqual(self.val('cibles'), ['CUMUL', 'MOYENNE'])
    def test_ciel_de_l_entrepot(self): self.assertEqual(self.val('ciel'), 'entrepôt')
    def test_libere(self): self.assertEqual(self.val('libere'), {'v': False, 'n': 0})
    def test_modeste(self): self.assertFalse(self.val('modeste'))

if __name__ == '__main__':
    unittest.main()

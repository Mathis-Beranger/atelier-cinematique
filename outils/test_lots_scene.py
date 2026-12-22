"""Pièces fondues et niveaux de détail (src/app/09_lots.js) dans Chromium : ce que dessine un lot est ce que dessineraient ses pièces.

Reconstruit le HTML, puis évalue des contrôles dans la page (outils/pilote_chromium.py), deux fois : palier « haute » (pièces fondues) et palier
« mini » (niveaux de détail en plus). Les tests sont sautés s'il n'y a pas de Playwright.

Ce qu'on vérifie :
  - le calcul d'un lot (lotCalcul) : sans simplification, sommets et triangles d'origine ; avec, moins de triangles, aucun sommet à plus de deux cellules
    de la boîte, une plaque plus mince qu'une cellule garde ses deux faces ;
  - atelier : la même image, lots montrés ou pièces d'origine, après un changement de posture, d'outil, de pince, en écorché, en Schéma, poste ouvert ;
  - inspecteur : la même image au repos, à moitié démonté, pièce choisie, plan de coupe, robot animé, ensemble ouvert ; la même pièce sous le pointeur ;
  - une pièce déplacée à la main quitte son lot, et fermer puis rouvrir l'inspecteur ne laisse aucun lot orphelin ;
  - la carte d'ombres n'est pas refaite quand rien ne bouge ni quand la caméra tourne, et elle l'est quand le robot bouge.
"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import ScenePage  # noqa: E402

PREPARE = r"""
  window.att = ms => new Promise(f => setTimeout(f, ms)); window.boucle = window.frame; if (window.guideClose) guideClose();
  window.figer = () => { window.frame = () => {}; if (QMOUV.on) { QMOUV.on = false; T.renderer.setPixelRatio(pxRatio()); } }; window.repartir = () => { window.frame = window.boucle; requestAnimationFrame(window.boucle); };
  window.lire = () => { const g = T.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(4 * w * h); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); return b; };
  // part des pixels (%) qui changent de plus de 8/255 entre deux images
  window.ecart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 8) n++; return 400 * n / a.length; };
  window.plein = b => { let s = 0; for (let i = 0; i < b.length; i += 4) s += b[i] > 12 || b[i + 1] > 12 || b[i + 2] > 12 ? 1 : 0; return 400 * s / b.length; };
  // même scène dessinée avec les lots puis avec toutes les pièces qu'ils remplacent (celles qu'un palier bas ne dessine pas comprises) : [écart, lots montrés, appels avec, appels sans, part de l'image non noire]
  window.deux = (sc, cam, ens) => { const R = T.renderer, dess = () => { R.shadowMap.needsUpdate = true; R.render(sc, cam); return [lire(), R.info.render.calls]; };
    const L = ens.flatMap(E => E.lots.filter(l => l.actif)), vu = L.map(l => l.mesh.visible), a = dess(); L.forEach(l => lotMontrer(l, false)); const b = dess(); L.forEach((l, i) => { lotMontrer(l, true); l.mesh.visible = vu[i]; });
    return [ecart(a[0], b[0]), vu.filter(Boolean).length, a[1], b[1], plein(b[0])]; };
  window.calmer = async f => { for (let k = 0; k < 400; k++) { f(); await att(15); if (k > 8 && lotsCalme()) break; } f(); };
  window.atelier = async (id, js) => { repartir(); if (INSP.on) inspClose(); schema = false; ecorche = false; selectRobot(id); await robotPret(id, 1); const R = byId[id]; if (R.wk) { R.wk = null; wkScene(R); }
    js(R); await att(900); for (let k = 0; k < 200 && window.atelierCalme === false; k++) await att(50); figer(); await att(60); T.cam.on = false; T.dt = 100; for (let k = 0; k < 40; k++) syncScene(); await calmer(syncScene);
    return deux(T.scene, T.camera, LOTS.ens.filter(E => E.g.visible && E.scene === T.scene)); };
  // caméra et pelure à leur but, sans attendre leur vol
  window.poser = () => { const a = INSP.cam, p = INSP.peelTo; if (a) { INSP.camera.position.copy(a.p1); INSP.controls.target.copy(a.c1); INSP.cam = null; } if (p) { INSP.peel = p.to; INSP.peelTo = null; inspPeelSync(); } INSP.exTo = null; };
  window.vueInsp = async () => { poser(); await calmer(() => { REPOS.r = false; inspFrame(performance.now()); }); return deux(INSP.scene, INSP.camera, [INSP.lots, INSP.lots2].filter(Boolean)); };
"""

ATELIER = {f'atelier {n}': f"async () => await atelier('{r}', R => {{ {js} }})" for n, r, js in (
    ('repos r6', 'r6', ''), ('posture r6', 'r6', 'R.q = [40, 20, -30, 60, 45, -90];'), ('outil r6', 'r6', "wkOpen(R, 1);"), ('ecorche r6', 'r6', 'R.q = [-30, 10, 20, 0, 40, 0]; ecorche = true;'),
    ('schema r6', 'r6', 'schema = true;'), ('poste scara', 'scara', 'wkOpen(R, 0); R.q = [30, -60, 40, 20];'), ('posture delta', 'delta', 'R.q = [10, 25, 5, 0].slice(0, R.q.length);'), ('repos r2', 'r2', ''), ('posture r3', 'r3', 'R.q = [30, -40, 60];'))}

CONTROLES = {
    'calcul': r"""() => {
      const f = (g, e) => { const a = lotEntree(g, null), r = lotCalcul({ src: [a], grain: false, tex: false, nc: 0, e }); let m = 0; for (const v of r.P) m = Math.max(m, Math.abs(v)); let hx = -1, bx = 1; for (let i = 2; i < r.P.length; i += 3) { hx = Math.max(hx, r.P[i]); bx = Math.min(bx, r.P[i]); } return { n: r.P.length / 3, t: r.I.length / 3, max: m, ep: hx - bx }; };
      const s = new THREE.SphereGeometry(20, 64, 48), p = new THREE.BoxGeometry(60, 40, 0.5);
      return { sphere: f(s, 0), t0: s.index.count / 3, allegee: f(s, 2.8), plaque: f(p, 2.8) }; }""",
    **ATELIER,
    'ombres': r"""async () => {
      await atelier('r6', () => {}); const n = f => { const a = OMBRES.refaites; for (let k = 0; k < 6; k++) { f(k); syncScene(); T.renderer.render(T.scene, T.camera); } return OMBRES.refaites - a; };
      n(() => {}); const repos = n(() => {}), camera = n(k => { T.camera.position.x += 5; T.camera.updateMatrixWorld(); }); const bouge = n(k => { cur.q[0] += 3; T.dt = 100; }); return { repos, camera, bouge }; }""",
    'inspecteur': r"""async () => {
      repartir(); selectRobot('r6'); inspOpen(byId.r6); await att(3500); for (let k = 0; k < 200 && window.atelierCalme === false; k++) await att(50); figer(); await att(60);
      const o = {}; INSP.controls.enableDamping = false; poser();
      const viser = () => { const r = $('inspGl').getBoundingClientRect(), v = []; for (let i = 1; i < 60; i++) for (let j = 1; j < 40; j++) { const u = inspPick({ clientX: r.left + r.width * i / 60, clientY: r.top + r.height * j / 40 }); v.push(u ? INSP.units.indexOf(u) : -1); } return v; };
      o.repos = await vueInsp(); const A = viser(), L = [INSP.lots, INSP.lots2].filter(Boolean).flatMap(E => E.lots.filter(l => l.actif)); L.forEach(l => lotMontrer(l, false)); const B = viser(); L.forEach(l => lotMontrer(l, true));
      o.vises = [A.filter(x => x >= 0).length, A.filter((x, i) => x !== B[i]).length];
      inspSetEx(0.5); o.demi = await vueInsp(); inspSetEx(1); o.demonte = await vueInsp(); inspSetEx(0); o.remonte = await vueInsp();
      INSP.sel = INSP.units.find(u => u.org && u.meshes.length); inspMats(); o.choisie = await vueInsp(); INSP.sel = null; inspMats();
      INSP.cut = 'y'; inspCutSync(); o.coupe = await vueInsp(); INSP.cut = ''; inspCutSync();
      inspDrive(INSP.q0.map((v, i) => v + 12 * (i + 1))); o.anime = await vueInsp(); inspDrive(INSP.q0.slice());
      inspFocus(INSP.units.find(u => u.org && u.org.key === 'hd').org); o.ensemble = await vueInsp(); inspSetEx(0.6); inspDrive(INSP.q0.map(v => v + 7)); o.ensembleOuvert = await vueInsp(); inspFocus(null);
      const n0 = LOTS.ens.length; repartir(); inspClose(); await att(200); inspOpen(byId.scara); await att(3500); o.ens = [n0, LOTS.ens.length, LOTS.ens.filter(E => E.scene === INSP.scene && E.racine !== INSP.root).length]; inspClose(); return o; }""",
    # anneaux souples des réducteurs harmoniques : mecaDeform (sans trigonométrie par sommet) contre la loi exacte mecaOnde. Écarts max : position (mm), normale
    'anneaux souples': r"""async () => { const P = MECA.hd, rn = P.rn.flexspline_dents, out = {}; for (const k of ['flex', 'cone']) { const g = new THREE.CylinderGeometry(rn - 1, rn + 1, 30, 180, 12, true).rotateX(Math.PI / 2).toNonIndexed(), n = g.attributes.position.count;
        g.setIndex([...Array(n).keys()]); g.setDrawRange(0, n); const m = { geometry: g }, F = mecaFlex(m, [], k, rn, P), pa = m.geometry.attributes.position.array, na = m.geometry.attributes.normal.array, p0 = pa.slice(), n0 = na.slice(); let ep = 0, en = 0, mv = 0;
        for (const [mat, ell] of [[0, 0], [0.3, -1.2], [-2.5, 40], [5, 301.7]]) { mecaDeform(F, m.geometry, mat, ell); for (let j = 0; j < F.M; j++) { const v = 3 * j, a = P.d * F.w[j], [r, t0] = mecaRepos(p0[v], p0[v + 1], a, rn), t = t0 + mat, o = mecaOnde(a, rn, r, t - ell), c = Math.cos(t), s = Math.sin(t), R = r + o[0];
          const x = R * c - o[1] * s, y = R * s + o[1] * c, u = mat + o[2] - mecaOnde(a, rn, r, t0)[2], nx = n0[v] * Math.cos(u) - n0[v + 1] * Math.sin(u), ny = n0[v] * Math.sin(u) + n0[v + 1] * Math.cos(u);
          ep = Math.max(ep, Math.hypot(pa[v] - x, pa[v + 1] - y)); en = Math.max(en, Math.hypot(na[v] - nx, na[v + 1] - ny)); mv = Math.max(mv, Math.abs(o[0])); } } out[k] = [ep, en, mv, F.M]; } return out; }""",
    'changement de palier': r"""async () => { await atelier('r6', () => { ecorche = true; }); const q = T.quality, vu = o => !o || o.visible && vu(o.parent), ens = () => LOTS.ens.filter(E => E.g.visible && E.scene === T.scene), passer = async k => { T.quality = k; applyQuality(); figer(); syncScene(); await calmer(syncScene); };
      await passer('mini'); const petits = ens().flatMap(E => E.lots).filter(l => l.petit).length; await passer('haute'); T.renderer.setPixelRatio(1); const d = deux(T.scene, T.camera, ens()), caches = ens().flatMap(E => E.lots).filter(l => l.actif && !l.mesh.visible && vu(l.port)).length; T.quality = q; applyQuality(); return { petits, caches, d }; }""",
    'piece deplacee': r"""async () => { await atelier('r6', () => {}); const E = byId.r6.lots, L = E.lots.find(l => l.actif && l.src.length > 1 && l.nds.length), o = L.src[0].o; o.position.x += 5; syncScene(); const tot = { mort: L.mort, visible: (o.layers.mask & 1) === 1 }; o.position.x -= 5; await calmer(syncScene); tot.apres = E.lots.filter(l => l.actif).length; return tot; }""",
}


class Lots(ScenePage):
    CONTROLES, PREPARE, CALME, PAUSE, DELAI = CONTROLES, PREPARE, True, 1500, 420
    ECART = 0.2                                              # % de pixels : le même seuil que pour le rendu de référence

    def test_calcul(self):
        v = self.val('calcul')
        self.assertEqual(v['sphere']['t'], v['t0'])
        self.assertLess(v['allegee']['t'], 0.5 * v['t0'])
        self.assertLess(v['allegee']['max'], 20 + 2 * 2.8)
        self.assertAlmostEqual(v['plaque']['ep'], 0.5, delta=0.02, msg='la plaque mince a perdu une de ses faces')

    def test_atelier(self):
        for nom in ATELIER:
            with self.subTest(nom):
                e, lots, avec, sans, plein = self.val(nom)
                self.assertGreater(plein, 50, 'image vide')
                self.assertGreater(lots, 5)
                self.assertLess(avec, 0.75 * sans)
                self.assertLess(e, self.ECART)

    def test_inspecteur(self):
        v = self.val('inspecteur')
        for nom in ('repos', 'demi', 'demonte', 'remonte', 'choisie', 'coupe', 'anime', 'ensemble', 'ensembleOuvert'):
            with self.subTest(nom):
                self.assertGreater(v[nom][4], 1, 'image vide')
                self.assertLess(v[nom][0], self.ECART)
        self.assertGreater(v['repos'][1], 5)
        self.assertGreater(v['vises'][0], 20)
        self.assertEqual(v['vises'][1], 0, 'la pièce sous le pointeur change avec les lots')
        self.assertEqual(v['ens'][2], 0, 'lots du robot d’avant encore là')

    def test_anneaux_souples(self):
        for k, (position, normale, amplitude, sommets) in self.val('anneaux souples').items():
            self.assertGreater(sommets, 1000)
            self.assertGreater(amplitude, 0.05, 'anneau à peine déformé : le contrôle ne prouve rien')
            self.assertLess(position, 2e-5, k)      # arrondi des tampons (flottants de 32 bits)
            self.assertLess(normale, 2e-6, k)

    def test_changement_de_palier(self):
        v = self.val('changement de palier')
        self.assertGreater(v['petits'], 0, 'aucune pièce sous le pixel : le contrôle ne prouve rien')
        self.assertEqual(v['caches'], 0, 'pièce encore masquée au palier « haute »')
        self.assertLess(v['d'][0], 0.2)

    def test_piece_deplacee(self):
        v = self.val('piece deplacee')
        self.assertTrue(v['mort'] and v['visible'])
        self.assertGreater(v['apres'], 5)

    def test_ombres(self):
        v = self.val('ombres')
        self.assertEqual((v['repos'], v['camera']), (0, 0))
        self.assertGreaterEqual(v['bouge'], self.BOUGE)


class SolLogiciel(ScenePage, unittest.TestCase):
    """Sans carte graphique, le sol a un programme plus court (decorSolSimple, src/decor/decor.js) : il doit se dessiner, et avoir la teinte de la matière complète."""
    PARAMS, PREPARE, CALME, PAUSE = '?machine=logiciel&qualite=mini', PREPARE, True, 1500
    CONTROLES = {'sol': r"""async () => { selectRobot('r6'); await att(800); figer(); await att(60); const sol = DECOR.sol, m0 = sol.material, plein = photoMat('beton', { c: '#E9E7E3' }), out = { type: m0.type, reflets: /float mipF = 0\.0;/.test(THREE.ShaderChunk.cube_uv_reflection_fragment) };
      const c = new THREE.PerspectiveCamera(40, 1.5, 10, 40000), vis = []; T.scene.traverse(o => { if (o !== sol && (o.isMesh || o.isSprite || o.isLine)) { vis.push([o, o.visible]); o.visible = false; } }); c.up.set(0, 0, 1);
      const moy = m => { sol.material = m; T.renderer.shadowMap.needsUpdate = true; T.renderer.render(T.scene, c); const b = lire(), s = [0, 0, 0, 0]; const n = b.length >> 1; for (let i = 0; i < n; i += 4) for (let k = 0; k < 4; k++) s[k] += b[i + k]; return s.map(x => 4 * x / n); };
      out.vues = [[1500, -1500, 2500], [2600, -2600, 2200], [-2500, 2500, 1700]].map(p => { c.position.set(...p); c.lookAt(0, 0, 0); c.updateMatrixWorld(); return [moy(m0), moy(plein)]; }); sol.material = m0; vis.forEach(([o, v]) => { o.visible = v; }); return out; }""",
        'mouvement': "() => { const r = () => T.renderer.getPixelRatio(), t = performance.now(), o = [r()]; REPOS.tm = t; qualityMouvement(t); o.push(r()); qualityMouvement(t + 400); o.push(r()); return o; }"}

    def test_resolution_en_mouvement(self):
        plein, bouge, arret = self.val('mouvement')
        self.assertAlmostEqual(bouge / plein, 0.8, places=6)
        self.assertEqual(arret, plein)

    def test_sol(self):
        v = self.val('sol')
        self.assertEqual(v['type'], 'ShaderMaterial')
        self.assertTrue(v['reflets'], 'refletsSimples (src/app/10_halle.js) ne remplace plus rien')
        for simple, complet in v['vues']:
            self.assertGreater(simple[3], 250, 'le sol allégé ne se dessine pas')
            for a, b in zip(simple[:3], complet[:3]):
                self.assertLess(abs(a - b), 6)


class LotsHaute(Lots, unittest.TestCase):
    PARAMS, BOUGE = '?qualite=haute', 6


class LotsMini(Lots, unittest.TestCase):
    PARAMS, BOUGE, ECART = '?qualite=mini', 2, 1.5              # niveaux de détail : un pixel d'écart au plus sur les silhouettes


if __name__ == '__main__':
    unittest.main()

'use strict';
// Le bus CAN en 3D : cinq appareils posés sur un châssis, branchés sur une paire torsadée. Repère : x vers la droite, y vers le haut, z vers toi ; le bord avant du châssis est en z = 0.
var Bus3D = (() => {
  const { lin, dalle, studio, ombre, lueur, matiere: m, pose } = OS3D.outils, PITCH = 47, RAD = Math.PI / 180, LC = 10.6, LARG = 12.7, HT = .2, TL = 3.24, YC = .2, r4 = v => [v, v, v, v];
  const place = f => (f - .5) * LC;
  function moteur() {      // un moteur et sa roue : l'axe suit x, la roue est à droite
    const g = new THREE.Group(), noir = m('#23272C', { roughness: .5, clearcoat: .25 }), alu = m('#C3CAD1', { metalness: .8, roughness: .32, clearcoat: .2 }); pose(g, dalle(1.25, .8, .8, r4(.1), .05), noir, -.95, .86, .4); pose(g, dalle(.16, .92, .92, r4(.03), .03), alu, .3, .92, .46); pose(g, dalle(.12, .84, .84, r4(.06), .03), alu, -1.02, .88, .42);
    pose(g, dalle(.62, .44, .02, r4(.04), .006), m('#D9DEE3', { metalness: .4, roughness: .4 }), -.68, .872, .22); pose(g, dalle(.4, .05, .024, r4(.01), .004), m('#3A4149'), -.6, .876, .08); pose(g, dalle(.28, .05, .024, r4(.01), .004), m('#3A4149'), -.6, .876, -.04);
    const ax = pose(g, new THREE.CylinderGeometry(.07, .07, .4, 20), alu, .62, .46, 0); ax.rotation.z = Math.PI / 2; const w = new THREE.Group(); w.position.set(.8, .52, 0); g.add(w); const cy = (r1, h, mat, x, seg = 48) => { const o = pose(w, new THREE.CylinderGeometry(r1, r1, h, seg), mat, x, 0, 0); o.rotation.z = Math.PI / 2; return o; };
    const pneu = new THREE.Mesh(new THREE.TorusGeometry(.42, .15, 18, 56), m('#17191C', { roughness: .8, clearcoat: 0 })); pneu.rotation.y = Math.PI / 2; pneu.scale.set(1, 1, 1.25); w.add(pneu); cy(.36, .1, m('#59626C', { metalness: .6, roughness: .35 }), 0); cy(.1, .24, alu, 0);
    for (let i = 0; i < 5; i++) { const b = new THREE.Group(); b.rotation.x = i * Math.PI * 2 / 5; const o = new THREE.Mesh(new THREE.BoxGeometry(.16, .3, .09), i ? alu : m('#FFC629')); o.position.set(.02, .2, 0); b.add(o); w.add(b); } const j = new THREE.Mesh(new THREE.TorusGeometry(.34, .035, 10, 44), alu); j.rotation.y = Math.PI / 2; j.position.x = .07; w.add(j);
    g.rotation.y = -.92; return { groupe: g, roue: w };
  }
  const face = (w, h, e, r, b = .02) => { const g = dalle(w, h, e, r4(r), b); g.rotateX(Math.PI / 2); return g; };      // une dalle debout, tournée vers toi : coin en bas à gauche, dessus en z = 0
  function camera() {
    const g = new THREE.Group(), blanc = m('#DDE2E7', { metalness: .25 }), noir = m('#101317', { roughness: .22, clearcoat: 1 }); pose(g, new THREE.CylinderGeometry(.36, .42, .08, 40), m('#3A4149', { metalness: .5 }), 0, .04, 0); pose(g, new THREE.CylinderGeometry(.07, .07, .4, 18), m('#AEB6BE', { metalness: .85, roughness: .3 }), 0, .26, 0);
    const c = new THREE.Group(); c.position.set(0, .44, 0); c.rotation.x = -.16; g.add(c); pose(c, face(2.05, .56, .46, .25, .05), blanc, -1.025, 0, .23); pose(c, face(1.84, .38, .05, .18), noir, -.92, .09, .262);
    for (const [x, r] of [[-.62, .135], [-.12, .15], [.42, .135], [.72, .07]]) { const a = pose(c, new THREE.CylinderGeometry(r, r, .05, 32), m('#2B3036', { metalness: .6, roughness: .3 }), x, .28, .275); a.rotation.x = Math.PI / 2; const v = pose(c, new THREE.CylinderGeometry(r * .68, r * .68, .055, 32), m('#2C4F9A', { roughness: .08, clearcoat: 1, metalness: .3 }), x, .28, .282); v.rotation.x = Math.PI / 2; }
    return { groupe: g };
  }
  function batterie() {
    const g = new THREE.Group(); pose(g, dalle(1.62, .92, .62, r4(.1), .05), m('#2A2F36', { roughness: .5 }), -.81, .62, .46); pose(g, dalle(1.68, .98, .2, r4(.12), .05), m('#3A4552'), -.84, .8, .49); pose(g, dalle(1.1, .3, .05, r4(.12)), m('#2A323C'), -.55, .845, .12);
    for (const [x, c] of [[-.52, '#D8362D'], [.52, '#6B757F']]) { pose(g, new THREE.CylinderGeometry(.15, .17, .12, 28), m(c), x, .86, -.16); pose(g, new THREE.CylinderGeometry(.08, .08, .1, 24), m('#D5DADF', { metalness: .9, roughness: .25 }), x, .95, -.16); }
    pose(g, face(1.2, .3, .03, .07, .01), m('#121519', { roughness: .3 }), -.6, .16, .485); const L = []; for (let i = 0; i < 5; i++) L.push(pose(g, face(.17, .18, .03, .03, .01), new THREE.MeshStandardMaterial({ color: 0x0b1a13, emissive: lin('#35D08F'), emissiveIntensity: i < 4 ? 1 : .04, roughness: .5 }), -.52 + i * .218, .22, .505)); return { groupe: g, leds: L };
  }
  function ecran() {
    const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 640; c.height = 384; const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; pose(g, dalle(.95, .56, .07, r4(.1)), m('#4A525C', { metalness: .5 }), -.475, .07, .3); pose(g, new THREE.BoxGeometry(.16, .3, .08), m('#8B949E', { metalness: .7, roughness: .35 }), 0, .2, -.04);
    const e = new THREE.Group(); e.position.set(0, .26, 0); e.rotation.x = -.3; g.add(e); pose(e, face(2.06, 1.28, .1, .09, .03), m('#1B1F24', { roughness: .35 }), -1.03, 0, .04); const v = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.14), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); v.position.set(0, .64, .046); e.add(v); return { groupe: g, toile: c, texture: t };
  }
  function resistance() {      // couchée le long de z, 0,84 d'un fil à l'autre
    const g = new THREE.Group(), P = [[0, -.3], [.09, -.3], [.13, -.26], [.135, -.17], [.1, -.12], [.1, .12], [.135, .17], [.13, .26], [.09, .3], [0, .3]].map(([a, b]) => new THREE.Vector2(a, b)), o = pose(g, new THREE.LatheGeometry(P, 32), m('#D9BE93', { roughness: .45, side: 2 }), 0, 0, 0); o.rotation.x = Math.PI / 2; const f = pose(g, new THREE.CylinderGeometry(.03, .03, .86, 12), m('#C3CAD1', { metalness: .9, roughness: .3 }), 0, 0, 0); f.rotation.x = Math.PI / 2;
    for (const [z, c, r] of [[-.215, '#7A4320', .138], [-.06, '#C6322A', .103], [.04, '#7A4320', .103], [.215, '#D2A640', .138]]) { const b = pose(g, new THREE.CylinderGeometry(r, r, .05, 30), m(c), 0, 0, z); b.rotation.x = Math.PI / 2; } return g;
  }
  class Fil extends THREE.Curve { constructor(f) { super(); this.f = f; } getPoint(t) { return this.f(t); } }
  class Scene {
    constructor(canvas) {
      const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.canvas = canvas; R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.LinearToneMapping;
      const s = this.s = new THREE.Scene(); s.environment = studio(R); this.cam = new THREE.PerspectiveCamera(17, 1, 1, 200); this.fixe = this.cam.clone(); this.v = new THREE.Vector3(); const l = this.soleil = new THREE.DirectionalLight(0xffffff, 1.4); l.position.set(-6, 17, -3); s.add(l);
      const g = lueur(), P = o => new THREE.MeshPhysicalMaterial({ map: g, metalness: .3, roughness: .45, clearcoat: .3, clearcoatRoughness: .35, ...o }); this.M = { chassis: P({ metalness: 0, roughness: 1, clearcoat: 0, envMapIntensity: .55 }), carte: P(), H: m('#E0793B', { roughness: .42 }), L: m('#3E78DE', { roughness: .42 }), vert: m('#1F6B52', { roughness: .5 }), borne: m('#2E9A6C'), vis: m('#C9D0D6', { metalness: .9, roughness: .3 }), noir: m('#1D2126', { roughness: .55, clearcoat: .2 }) };
      this.tO = ombre(); this.fixes = null; this.O = [this.bou = OS3D.outils.bouton(), this.mot = moteur(), this.ecr = ecran(), camera(), this.bat = batterie()]; this.O.forEach(o => s.add(o.groupe)); this.lum = [0, 1, 2].map(() => { const p = new THREE.PointLight(0xffffff, 0, 3.4, 2); s.add(p); return p; });
    }
    tache(g, x0, x1, y, z0, z1, deb, al) { const o = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 2 * deb, z1 - z0 + 2 * deb), new THREE.MeshBasicMaterial({ map: this.tO, transparent: true, depthWrite: false, opacity: al * (this.jour ? .42 : 1) })); o.rotation.x = -Math.PI / 2; o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2 + deb * .3); g.add(o); return o; }
    couleurs(jour) { if (this.jour === jour) return; this.jour = jour; this.cle = ''; const c = (k, a, b) => this.M[k].color.copy(lin(jour ? b : a)); c('chassis', '#202A37', '#C3CEDB'); c('carte', '#3E4855', '#FFFFFF'); this.soleil.intensity = jour ? 1.7 : 1.35; this.R.toneMappingExposure = jour ? 1.12 : 1; }
    // Où est chaque chose : trois appareils au fond, deux devant, le câble entre les deux
    plan(D, TP) { this.D = D; this.TP = TP; const dos = -D + TP / 2 + .34, av = -TP / 2 - .34; this.zc = (dos + av) / 2 - .34; this.N = [0, 2, 3, 4, 1].map(n => { const haut = n % 2 === 0, z = haut ? dos : av; return { haut, x: place((1.25 + 1.5 * n) / 8.5), z, bord: haut ? z + TP / 2 : z - TP / 2 }; }); }
    vue(w, h, z, yaw, pit) {
      if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.R.setSize(w, h, false); }
      const sP = Math.sin(PITCH * RAD), e = z.w / (LARG * 1.07), D = Math.min(z.w < 560 ? 15 : 10.3, Math.max(7.8, (z.h / e - 2) / sP * .95)), HU = h / Math.min(e, z.h / (D * sP + 2)); { const TP = z.w < 560 ? 3.7 : 2.72; if (Math.abs((this.D || 0) - D) > .02 || this.TP !== TP) this.plan(D, TP); }
      const regle = (c, ya, pi) => { const f = c.fov * RAD / 2, d = HU / 2 / Math.tan(f), p = (PITCH + pi) * RAD, y = ya * RAD, q = -this.D / 2; c.aspect = w / h; c.position.set(d * Math.sin(y) * Math.cos(p), .3 + d * Math.sin(p), q + d * Math.cos(y) * Math.cos(p)); c.lookAt(0, .3, q); c.near = Math.max(1, d - 20); c.far = d + 24; c.setViewOffset(w, h, w / 2 - (z.x + z.w / 2), h / 2 - (z.y + z.h / 2 + 6), w, h); c.updateMatrixWorld(); }; regle(this.cam, yaw, pit); regle(this.fixe, 0, 0); this.ech = h / HU;
    }
    px(p, repos) { const v = this.v.set(p[0], p[1], p[2]).project(repos ? this.fixe : this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
    // Le châssis, les cartes, les fils : refaits seulement quand le montage change
    montage(e) {
      const cle = [this.D.toFixed(2), e.nb, e.prise, e.ra, e.rb, this.jour].join(); if (this.cle === cle) return; this.cle = cle; if (this.fixes) { this.s.remove(this.fixes); this.fixes.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } const g = this.fixes = new THREE.Group(), M = this.M, D = this.D, zc = this.zc, TP = this.TP; this.s.add(g);
      const cube = (geo, mat, x, y, z) => { const o = pose(g, geo, mat, x, y, z), q = geo.attributes.position, u = geo.attributes.uv; if (mat.map) { geo.computeBoundingBox(); const b = geo.boundingBox; for (let i = 0; i < u.count; i++) u.setXY(i, 0, (b.max.z - q.getZ(i)) / (b.max.z - b.min.z)); } return o; };
      this.tache(g, -LARG / 2, LARG / 2, -.55, -D, 0, .5, .6); cube(dalle(LARG, D, .42, r4(.55), .06), M.chassis, -LARG / 2, 0, 0);
      this.N.forEach((n, i) => {
        if (i >= e.nb) return; const x0 = n.x - TL / 2, zf = n.z + TP / 2; this.tache(g, x0, x0 + TL, .012, zf - TP, zf, .16, .8); cube(dalle(TL, TP, HT, r4(.26), .045), M.carte, x0, HT, zf); const l = [.95, 1.15, .75, .8, 1.05][i]; this.tache(g, n.x - l, n.x + l, HT + .012, n.z - 1.35 - (TP - 2.72) * .3, n.z - .06 - (TP - 2.72) * .3, .16, .6);
        // la petite carte CAN et son bornier, au bord où arrivent les fils
        const s = n.haut ? 1 : -1, zb = n.bord + s * .23; cube(dalle(.86, .34, .1, r4(.04), .02), M.vert, n.x - .43, .13, zb + .17); cube(dalle(.6, .24, .17, r4(.03), .02), M.borne, n.x - .3, .29, zb + .12 + s * .02); for (const k of [-1, 1]) pose(g, new THREE.CylinderGeometry(.055, .055, .03, 18), M.vis, n.x + k * .15, .3, zb + s * .02);
        // la dérivation : deux fils courts jusqu'au câble, ou coupés si le nœud est débranché
        const z0 = zb + s * .16; for (const k of [-1, 1]) { const x = n.x + k * .15, mat = k < 0 ? M.H : M.L, tube = (a, b, fa = 0, fb = 0) => { const A = new THREE.Vector3(x + fa, a === z0 ? .2 : .32, a), B = new THREE.Vector3(x + fb, b === zc ? YC : .32, b), C = new THREE.Vector3(x + (fa + fb) / 2, .26, (a + b) / 2); pose(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, C, B), 20, .075, 12), mat, 0, 0, 0); }; if (e.prise[i]) tube(z0, zc); else { tube(z0, z0 + (zc - z0) * .3, 0, k * .1); tube(zc + (z0 - zc) * .26, zc, k * .06, 0); } }
        cube(dalle(.5, .42, .28, r4(.09), .04), M.noir, n.x - .25, .35, zc + .21);
      });
      // la paire torsadée, qui s'ouvre aux deux bouts vers la résistance
      this.tache(g, -LC / 2 - .3, LC / 2 + .3, .01, zc - .12, zc + .12, .13, .7); const X = LC / 2 + .62, tour = .5, r = .115, doux = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
      for (const k of [-1, 1]) pose(g, new THREE.TubeGeometry(new Fil(t => { const x = -X + 2 * X * t, d = X - Math.abs(x), q = doux((d - 1.02) / .62), a = x / tour * Math.PI + (k > 0 ? Math.PI : 0); return new THREE.Vector3(x, YC + r * Math.sin(a) * q, zc + (1 - q) * k * .46 * Math.min(1, .62 + d) + q * r * Math.cos(a)); }), 620, .098, 12), k < 0 ? M.H : M.L, 0, 0, 0);
      for (const [x, ok] of [[-X, e.ra], [X, e.rb]]) if (ok) { const o = resistance(); o.position.set(x, YC, zc); g.add(o); this.tache(g, x - .1, x + .1, .011, zc - .3, zc + .3, .1, .6); } this.bouts = X;
    }
    image(e) {
      this.montage(e); const N = this.N; this.O.forEach((o, i) => { const n = N[i], q = o.groupe; q.visible = i < e.nb; q.position.set(n.x + (i === 1 ? -.02 : 0), HT, n.z - (i === 1 ? .98 : .66) - (this.TP - 2.72) * .3); q.scale.setScalar([1.12, 1.16, 1.16, 1.2, 1.2][i]); });
      this.bou.champi.position.y = .9 - .13 * e.appui; this.mot.roue.rotation.x = e.angle; const t = this.ecr, cle = e.mot + e.fond; if (t.cle !== cle) { t.cle = cle; e.peint(t.toile.getContext('2d'), t.toile.width, t.toile.height); t.texture.needsUpdate = true; }
      this.lum.forEach((l, i) => { const q = e.lum[i]; l.intensity = q ? q.i * (this.jour ? .7 : 1) : 0; if (q) { l.position.set(...q.p); l.color.copy(lin(q.c)); } }); this.R.render(this.s, this.cam);
    }
    fin() { this.R.dispose(); if (this.R.forceContextLoss) this.R.forceContextLoss(); }
  }
  return { Scene, place, HT, TL, YC, LC, LARG };
})();

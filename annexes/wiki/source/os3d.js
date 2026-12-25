'use strict';
// L'OS en trois plaques empilées, en 3D. Repère : x vers la droite, y vers le haut, z vers toi. Le bord avant de chaque plaque est en z = 0.
var OS3D = (() => {
  const LARG = 10, EP = .36, HT = .2, PITCH = 37, RAD = Math.PI / 180, lin = c => new THREE.Color(c).convertSRGBToLinear();
  // Une dalle aux coins arrondis et aux arêtes adoucies : coin avant gauche en (0, 0), fond vers −z, dessus en y = 0. R : [avant gauche, avant droit, fond droit, fond gauche]
  function dalle(w, d, h, R, b = .045) {
    const s = new THREE.Shape(), r = R.map(v => Math.max(.012, Math.min(v, w / 2 - .01, d / 2 - .01))), q = Math.PI / 2;
    s.moveTo(r[0], 0); s.lineTo(w - r[1], 0); s.absarc(w - r[1], r[1], r[1], -q, 0, false); s.lineTo(w, d - r[2]); s.absarc(w - r[2], d - r[2], r[2], 0, q, false); s.lineTo(r[3], d); s.absarc(r[3], d - r[3], r[3], q, 2 * q, false); s.lineTo(0, r[0]); s.absarc(r[0], r[0], r[0], 2 * q, 3 * q, false);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 10 }); g.rotateX(-q); g.translate(0, b - h, 0); return g;
  }
  function studio(R) {      // la lumière : une pièce sombre, un grand panneau derrière et deux sur les côtés
    const s = new THREE.Scene(), p = (w, h, x, y, z, i, b = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i * b), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(.11, .12, .14), side: 1 })));
    p(44, 5, 0, 25, -20, 1.5, 1.08); p(12, 14, -24, 9, 6, 2.6); p(9, 16, 24, 8, 6, 1.6, 1.1); p(34, 6, 0, 3, 27, 1.7);
    const g = new THREE.PMREMGenerator(R), t = g.fromScene(s, .035).texture; g.dispose(); return t;
  }
  // Le circuit imprimé : pistes, trous et la piste qui part du bouton
  function circuit() {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#0E3B36'; x.fillRect(0, 0, 2048, 512); let g = 7; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1B5C52'; x.lineWidth = 7;
    for (let i = 0; i < 9; i++) { const y = 46 + i * 52; x.beginPath(); x.moveTo(1230, y); const a = 1330 + al() * 90, dy = (al() < .5 ? -1 : 1) * (18 + al() * 26); x.lineTo(a, y); x.lineTo(a + Math.abs(dy), y + dy); x.lineTo(2048, y + dy); x.stroke(); }
    for (let i = 0; i < 6; i++) { const y = 70 + i * 74; x.beginPath(); x.moveTo(1110, y); x.lineTo(1020 - i * 14, y); x.lineTo(980 - i * 14, y + 30); x.lineTo(820, y + 30); x.stroke(); }
    for (let i = 0; i < 40; i++) { const px = al() < .5 ? 760 + al() * 420 : 1560 + al() * 460, py = 24 + al() * 464; x.fillStyle = '#C99A4B'; x.beginPath(); x.arc(px, py, 7, 0, 7); x.fill(); x.fillStyle = '#0A2B27'; x.beginPath(); x.arc(px, py, 3, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  }
  // Une tache sombre aux bords fondus : les ombres au contact des pièces
  function ombre() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), I = x.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const f = v => { const q = Math.min(1, Math.max(0, Math.min(v, 127 - v) / 26)); return q * q * (3 - 2 * q); }; I.data[(j * 128 + i) * 4 + 3] = 255 * f(i) * f(j); } x.putImageData(I, 0, 0); return new THREE.CanvasTexture(c); }
  // Un dégradé très léger du fond vers l'avant
  function lueur() { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#C4C4C4'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
  const TEINTES = {      // [nuit, jour]
    apps: ['#333B45', '#DDE3EA'], noyau: ['#1B335E', '#9DB9E8'], os: ['#2A58B8', '#1D50C2'], prog: ['#56616F', '#FFFFFF'], urg: ['#93251F', '#C4352C'], mort: ['#465059', '#8D98A5']
  };
  const matiere = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: lin(c), metalness: .05, roughness: .38, clearcoat: .6, clearcoatRoughness: .2, ...o }), pose = (g, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  // Le bouton d'arrêt d'urgence : 1,5 de côté, posé en y = 0, le champignon à part pour l'enfoncer
  function bouton() {
    const b = new THREE.Group(), r4 = v => [v, v, v, v], m = matiere; pose(b, dalle(1.5, 1.5, .26, r4(.24)), m('#1C1F23', { roughness: .55, clearcoat: .2 }), -.75, .26, .75); pose(b, dalle(1.5, 1.5, .4, r4(.24)), m('#F6B90B'), -.75, .66, .75); pose(b, new THREE.CylinderGeometry(.5, .52, .06, 48), m('#E9EDF0', { metalness: .1 }), 0, .68, 0); pose(b, new THREE.CylinderGeometry(.34, .36, .2, 40), m('#AEB6BE', { metalness: .85, roughness: .25 }), 0, .78, 0);
    const pr = [[0, .36], [.2, .355], [.38, .33], [.52, .27], [.59, .18], [.6, .1], [.56, .03], [.42, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)); return { groupe: b, champi: pose(b, new THREE.LatheGeometry(pr.reverse(), 56), m('#D3211A', { roughness: .3, clearcoat: .9, side: 2 }), 0, .9, 0) };
  }
  class Scene {
    constructor(canvas) {
      const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.canvas = canvas;
      R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.LinearToneMapping; R.toneMappingExposure = 1;
      const s = this.s = new THREE.Scene(); s.environment = studio(R); this.cam = new THREE.PerspectiveCamera(17, 1, 1, 200); this.fixe = this.cam.clone();
      const l = this.soleil = new THREE.DirectionalLight(0xffffff, 1.5); s.add(l, l.target);
      this.feu = new THREE.PointLight(0xff3b30, 0, 7, 2); this.tete = new THREE.PointLight(0xff3b30, 0, 4.5, 2); s.add(this.feu, this.tete);
      const P = (o = {}) => new THREE.MeshPhysicalMaterial({ metalness: .08, roughness: .46, clearcoat: .4, clearcoatRoughness: .34, ...o });
      this.M = { apps: P({ metalness: .5, roughness: .42, clearcoat: .25 }), noyau: P({ metalness: .45, roughness: .36, clearcoat: .5 }), mat: P({ color: 0xffffff, map: circuit(), roughness: .5, clearcoat: .7 }), os: P(), prog: P({ metalness: .3 }), urg: P(), mort: P({ clearcoat: .2 }), vif: P({ color: lin('#DB332A'), emissive: lin('#FF2A1F'), emissiveIntensity: .22 }) }; { const g = lueur(); for (const k of ['os', 'prog', 'urg', 'mort', 'vif', 'apps', 'noyau']) this.M[k].map = g; }
      this.tOmbre = ombre(); this.OM = {}; this.sol = this.ombre('sol', .55); this.oB = this.ombre('bouton', .8); this.oP = this.ombre('puce', .7);
      this.O = {}; this.materiel();
    }
    ombre(k, al) { let o = this.OM[k]; if (!o) { o = this.OM[k] = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tOmbre, transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; this.s.add(o); } if (al !== undefined) o.al = al; return o; }
    pose(k, x0, x1, y, zf, d, deb) { const o = this.ombre(k); o.scale.set((x1 - x0) + 2 * deb, d + 2 * deb, 1); o.position.set((x0 + x1) / 2, y, zf - d / 2 + deb * .35); o.material.opacity = (o.al || .75) * (this.jour ? .45 : 1); o.visible = x1 - x0 > .06; }
    objet(k, mat) { let o = this.O[k]; if (!o) { o = this.O[k] = new THREE.Mesh(new THREE.BufferGeometry(), mat); this.s.add(o); } o.material = mat; return o; }
    // Pose une dalle : reconstruite seulement quand ses dimensions changent
    bloc(k, mat, x0, x1, y, zf, d, h, R) {
      const o = this.objet(k, mat), w = x1 - x0; o.visible = w > .06 && d > .06; if (!o.visible) return o; const cle = [w, d, h, ...R].map(v => v.toFixed(3)).join(); if (o.cle !== cle) { o.cle = cle; o.geometry.dispose(); o.geometry = dalle(w, d, h, R);
        { const uv = o.geometry.attributes.uv, p = o.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w, -p.getZ(i) / d); } }
      o.position.set(x0, y, zf); return o;
    }
    // Le vrai matériel, posé sur le circuit : le bouton d'arrêt et le processeur
    materiel() {
      const { groupe, champi } = bouton(); this.bouton = groupe; this.champi = champi; this.s.add(groupe); const m = matiere, r4 = v => [v, v, v, v];
      const c = this.puce = new THREE.Group(), or = m('#D7A64A', { metalness: .9, roughness: .3 }), n = 11, br = new THREE.InstancedMesh(new THREE.BoxGeometry(.055, .035, .17), or, 4 * n), q = new THREE.Object3D(); let i = 0;
      for (let k = 0; k < 4; k++) for (let j = 0; j < n; j++) { const a = k * Math.PI / 2, u = (j - (n - 1) / 2) * .108, v = .78; q.position.set(u * Math.cos(a) + v * Math.sin(a), .04, -u * Math.sin(a) + v * Math.cos(a)); q.rotation.y = a; q.updateMatrix(); br.setMatrixAt(i++, q.matrix); } c.add(br);
      pose(c, dalle(1.44, 1.44, .17, r4(.07), .03), m('#1B1F24', { roughness: .5, clearcoat: .3 }), -.72, .2, .72); pose(c, dalle(.98, .98, .07, r4(.1), .025), m('#C3CAD1', { metalness: .9, roughness: .3, clearcoat: .2 }), -.49, .26, .49); this.s.add(c);
      const pt = this.petits = new THREE.Group(); for (const [x, z, w, d, h, t] of [[0, 0, .3, .16, .12, '#C8A46A'], [0, .34, .3, .16, .12, '#C8A46A'], [0, .68, .3, .16, .12, '#2A2E33'], [.5, .1, .16, .3, .14, '#2A2E33'], [.5, .6, .16, .3, .14, '#C8A46A']]) pose(pt, dalle(w, d, h, r4(.02), .015), m(t, { roughness: .5 }), x, h, z); this.s.add(pt);
    }
    // Cadre la caméra : le modèle occupe le rectangle de largeur L centré en cx. yaw et pit s'ajoutent à la vue de repos.
    vue(w, h, cx, L, yaw, pit) {
      if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.R.setSize(w, h, false); }
      this.HU = h / (L / (LARG * 1.13)); const cP = Math.cos(PITCH * RAD), sP = Math.sin(PITCH * RAD); this.cy = (.955 - .5) * this.HU / cP; this.plaque = ([yf, D]) => ({ y: (.955 - yf) * this.HU / cP, d: D * this.HU / sP });
      const regle = (c, ya, pi) => { const f = c.fov * RAD / 2, d = this.HU / 2 / Math.tan(f), p = (PITCH + pi) * RAD, y = ya * RAD, zc = 0; c.aspect = w / h; c.position.set(d * Math.sin(y) * Math.cos(p), this.cy + d * Math.sin(p), zc + d * Math.cos(y) * Math.cos(p)); c.lookAt(0, this.cy, zc); c.near = Math.max(1, d - 26); c.far = d + 30; c.setViewOffset(w, h, w / 2 - cx, 0, w, h); c.updateMatrixWorld(); };
      regle(this.cam, yaw, pit); regle(this.fixe, 0, 0); this.v = this.v || new THREE.Vector3();
    }
    px(p, repos) { const v = this.v.set(p[0], p[1], p[2]).project(repos ? this.fixe : this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
    couleurs(jour) { if (this.jour === jour) return; this.jour = jour; for (const k in TEINTES) this.M[k].color.copy(lin(TEINTES[k][jour ? 1 : 0])); this.M.urg.emissive.copy(lin('#FF2A1F')); this.M.urg.emissiveIntensity = jour ? .04 : .1; this.soleil.intensity = jour ? 1.75 : 1.35; this.R.toneMappingExposure = jour ? 1.12 : .95; }
    lumiere() { this.soleil.position.set(-7, this.cy + 17, -6); this.soleil.target.position.set(0, this.cy, -2); }
    pied(d) { this.pose('sol', -LARG / 2, LARG / 2, -EP - .05, 0, d, .5); const b = this.bouton, p = this.puce, q = b.scale.x; this.pose('bouton', b.position.x - .75 * q, b.position.x + .75 * q, .012, b.position.z + .75 * q, 1.5 * q, .22); this.pose('puce', p.position.x - .8 * q, p.position.x + .8 * q, .012, p.position.z + .8 * q, 1.6 * q, .18); }
    rendu() { this.lumiere(); this.R.render(this.s, this.cam); }
    fin() { this.R.dispose(); if (this.R.forceContextLoss) this.R.forceContextLoss(); }
  }
  return { Scene, LARG, EP, HT, outils: { lin, dalle, studio, ombre, lueur, matiere, pose, bouton } };
})();

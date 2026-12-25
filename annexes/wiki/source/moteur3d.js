'use strict';
// Le moteur d'étude en 3D : un stator à bobines concentrées (une bobine par pôle et par phase), le champ, et un rotor à cage.
// Repère : l'angle a tourne dans le sens horaire vu de face, 0 à droite, comme dans les pages du glossaire. a0 = −90° : la bobine U est en haut.
var Moteur3D = (() => {
  const TAU = 2 * Math.PI, A0 = -Math.PI / 2, D = 2.3, Z = D / 2, RO = 4.75, RY = 4.12, RB = 2.86, RR = 2.68, BARRES = 16;
  const PH = [[0, 1], [2, -1], [1, 1], [0, -1], [2, 1], [1, -1]];      // dent tous les 60° électriques : U, W', V, U', W, V'
  const pt = (r, a, z = 0) => new THREE.Vector3(r * Math.cos(a), -r * Math.sin(a), z);
  const lin = c => new THREE.Color(c).convertSRGBToLinear();

  function fusion(L) {      // plusieurs géométries indexées en une
    let nv = 0, ni = 0; for (const g of L) { nv += g.attributes.position.count; ni += g.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, i = 0;
    for (const g of L) { P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); U.set(g.attributes.uv.array, v * 2); const x = g.index.array; for (let k = 0; k < x.length; k++) I[i + k] = x[k] + v; v += g.attributes.position.count; i += x.length; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }
  function eclairage(R) {      // un petit studio : trois panneaux lumineux dans une pièce grise
    const s = new THREE.Scene(), p = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.16, .175, .2), side: 1 })));
    p(16, 9, 0, 15, 8, 5); p(8, 16, -15, 3, 9, 2.6); p(6, 14, 16, 1, 6, 1.7); p(18, 5, 0, -14, 10, .5);
    const g = new THREE.PMREMGenerator(R), t = g.fromScene(s, .03).texture; g.dispose(); return t;
  }
  function formeStator(n) {
    const s = new THREE.Shape(), pas = TAU / n, w = (n === 6 ? 1.2 : 1.12 * 6 / n), da = pas * .4, h = new THREE.Path(), P = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
    s.absarc(0, 0, RO, 0, TAU, false);
    for (let j = 0; j < n; j++) {
      const a = Math.PI / 2 - j * pas, dy = Math.asin(w / 2 / RY), ds = Math.asin(w / 2 / 3.2);
      if (!j) h.moveTo(...P(RY, a + pas - Math.asin(w / 2 / RY) * 1 - (pas - 2 * dy)));      // départ : flanc gauche de la première dent
      h.lineTo(...P(3.2, a + ds)); h.lineTo(...P(3.05, a + da)); h.absarc(0, 0, RB, a + da, a - da, true); h.lineTo(...P(3.05, a - da)); h.lineTo(...P(3.2, a - ds)); h.lineTo(...P(RY, a - dy)); h.absarc(0, 0, RY, a - dy, a - pas + dy, true);
    }
    s.holes.push(h); return s;
  }
  function geoBobine(n) {      // spires autour d'une dent posée sur l'axe +y local (radial), axe du fil : x tangent, z le long du moteur
    const k = 6 / n, w = (n === 6 ? 1.2 : 1.12 * k), r = n === 6 ? .118 : Math.max(.055, .118 * Math.pow(k, .8)), couches = 2, rangs = Math.max(4, Math.floor(.84 / (2 * r))), L = [];
    for (let c = 0; c < couches; c++) for (let i = 0; i < rangs; i++) {
      const y = 3.27 + r + i * 2 * r * 1.01, X = w / 2 + .05 + r + c * 2 * r * .96, Zz = Z + .05 + r + c * 2 * r * .96, q = Math.min(X * .7, .2 + c * .12), P = [];
      for (const [sx, sz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let m = 0; m <= 3; m++) { const t = (a + m / 3) * Math.PI / 2; P.push(new THREE.Vector3(sx * (X - q) + q * Math.cos(t), y, sz * (Zz - q) + q * Math.sin(t))); }
      // sens positif autour de +y : devant (z > 0), le courant va vers +x ; les points tournent donc de devant à droite vers derrière
      P.reverse(); L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true, 'catmullrom', .35), 56, r, 7, true));
    }
    return fusion(L);
  }
  function textureFil() { const c = document.createElement('canvas'); c.width = 64; c.height = 4; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#3a3a3a'); g.addColorStop(.35, '#3a3a3a'); g.addColorStop(.5, '#fff'); g.addColorStop(.72, '#fff'); g.addColorStop(.86, '#3a3a3a'); g.addColorStop(1, '#3a3a3a'); x.fillStyle = g; x.fillRect(0, 0, 64, 4); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 1); return t; }
  class Fleche3 {      // flèche pleine, d'un point à un autre
    constructor(par, couleur, r = .1) { this.r = r; this.g = new THREE.Group(); this.m = new THREE.MeshStandardMaterial({ color: lin(couleur).multiplyScalar(.45), emissive: lin(couleur), emissiveIntensity: .75, roughness: .45, transparent: true });
      this.t = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20), this.m); this.p = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 28), this.m); this.g.add(this.t, this.p); par.add(this.g); }
    couleur(c) { this.m.color.copy(lin(c).multiplyScalar(.45)); this.m.emissive.copy(lin(c)); }
    pose(a, b, op = 1) { const v = b.clone().sub(a), L = v.length(); this.g.visible = L > .04 && op > .02; this.m.opacity = op; if (!this.g.visible) return; const h = Math.min(this.r * 4.6, L * .62), k = Math.min(1, h / (this.r * 3)), R = this.r * k; this.g.position.copy(a); this.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
      this.t.scale.set(R, Math.max(.001, L - h), R); this.t.position.y = (L - h) / 2; this.p.scale.set(R * 2.5, h, R * 2.5); this.p.position.y = L - h / 2; }
  }

  class Moteur {
    constructor(canvas) {
      const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.LinearToneMapping; R.toneMappingExposure = .82;
      this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 1, 120); this.mo = new THREE.Group(); this.s.add(this.mo);
      this.s.environment = eclairage(R); const l = new THREE.DirectionalLight(0xffffff, 1.5); l.position.set(-5, 9, 12); this.s.add(l);
      this.yaw = -20; this.pit = 11; this.zoom = 1; this.fil = textureFil(); this.stators = {}; this.p = 0; this.def = [0, 0, 0];
      const acier = this.mAcier = new THREE.MeshStandardMaterial({ color: lin('#8D98A5'), metalness: .55, roughness: .42 });
      // rotor : tôles, barres et anneaux de cuivre, arbre
      const ro = this.rotor = new THREE.Group(); this.mo.add(ro);
      const cyl = (r, h, z, m, seg = 64) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); x.rotation.x = Math.PI / 2; x.position.z = z; ro.add(x); return x; };
      const tole = new THREE.MeshStandardMaterial({ color: lin('#454E59'), metalness: .4, roughness: .55 }), cuivre = () => new THREE.MeshStandardMaterial({ color: lin('#C98246'), metalness: .75, roughness: .34, emissive: lin('#FFB02E'), emissiveIntensity: 0 });
      cyl(RR - .06, D, 0, tole); cyl(.6, D + 1.3, .05, new THREE.MeshStandardMaterial({ color: lin('#B9C2CB'), metalness: .8, roughness: .3 }), 40);
      const an = new THREE.Shape(); an.absarc(0, 0, RR - .02, 0, TAU, false); const tr = new THREE.Path(); tr.absarc(0, 0, 1.95, 0, TAU, true); an.holes.push(tr); const ga = new THREE.ExtrudeGeometry(an, { depth: .16, bevelThickness: .04, bevelSize: .04, bevelSegments: 3, curveSegments: 64 });
      this.mAnneau = cuivre(); for (const z of [Z + .02, -Z - .2]) { const m = new THREE.Mesh(ga, this.mAnneau); m.position.z = z; ro.add(m); }
      this.barres = []; const gb = new THREE.CylinderGeometry(.19, .19, D + .1, 18); for (let i = 0; i < BARRES; i++) { const m = new THREE.Mesh(gb, cuivre()); m.rotation.x = Math.PI / 2; m.position.copy(pt(RR - .1, i * TAU / BARRES)); ro.add(m); this.barres.push(m); }
      // champ : trois flèches de phase, la somme, les lignes, la trace de la pointe
      this.fl = ['#5B9BFF', '#FF8748', '#34C796'].map(c => new Fleche3(this.mo, c, .085)); this.somme = new Fleche3(this.mo, '#F2665F', .15); this.aig = new Fleche3(this.mo, '#FFD43B', .1);
      this.lignes = new THREE.Group(); this.mo.add(this.lignes); this.mL = new THREE.MeshBasicMaterial({ color: lin('#F2665F'), transparent: true, opacity: .5, depthWrite: false }); this.mL2 = this.mL.clone();
      this.mT = new THREE.MeshBasicMaterial({ color: lin('#F2665F'), transparent: true, opacity: .42 }); this.trace = new THREE.Mesh(new THREE.BufferGeometry(), this.mT); this.mo.add(this.trace);
    }
    stator(p) {      // 6 dents par paire de pôles ; gardé une fois construit
      if (this.p === p) return; if (this.st) this.st.visible = false; this.p = p;
      if (!this.stators[p]) {
        const g = new THREE.Group(), n = 6 * p, fer = new THREE.Mesh(new THREE.ExtrudeGeometry(formeStator(n), { depth: D - .12, bevelThickness: .06, bevelSize: .045, bevelOffset: -.045, bevelSegments: 2, curveSegments: 40 }), this.mAcier); fer.position.z = -Z + .06; g.add(fer);
        const gb = geoBobine(n); g.userData.b = [];
        for (let j = 0; j < n; j++) { const [ph, s] = PH[j % 6], f = this.fil.clone(); f.needsUpdate = true; const m = new THREE.Mesh(gb, new THREE.MeshStandardMaterial({ roughness: .42, metalness: .15, emissiveMap: f })); m.rotation.z = -j * TAU / n; m.userData = { ph, s, a: A0 + j * TAU / n }; g.add(m); g.userData.b.push(m); }
        this.stators[p] = g; this.mo.add(g);
        const L = new THREE.Group(), R2 = RO * .985, RI = RB, c = p === 1 ? [.2, .62] : [.25, .7];      // lignes de champ : r^p·sin(pθ) dans l'entrefer, puis bouclées dans la culasse
        for (let k = 0; k < 2 * p; k++) for (const v of c) {
          const d = Math.asin(v), base = k * Math.PI / p, A = [], B = [], N = 22, ku = (Math.pow(R2 / RI, p) - Math.pow(RI / R2, p)) * v;
          for (let i = 0; i <= N; i++) { const t = d + (Math.PI - 2 * d) * i / N, a = base + t / p, r = RI * Math.pow(v / Math.sin(t), 1 / p), u = ku / Math.sin(t), s = R2 / Math.pow((u + Math.sqrt(u * u + 4)) / 2, 1 / p); A.push(pt(r, a, Z + .1)); B.push(pt(Math.max(s, RI), a, Z + .1)); }
          for (const P of [A, B]) L.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, .028, 6), P === A ? this.mL : this.mL2));
          const m = new THREE.Mesh(new THREE.ConeGeometry(.1, .28, 12), this.mL), q = A[N / 2], q2 = A[N / 2 + 1], v2 = q2.clone().sub(q).normalize().multiplyScalar(k % 2 ? 1 : -1); m.position.copy(q); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2); L.add(m);
        }
        this.stators[p].userData.L = L; this.lignes.add(L);
      }
      for (const k in this.stators) { this.stators[k].visible = Number(k) === p; this.stators[k].userData.L.visible = Number(k) === p; } this.st = this.stators[p];
    }
    locus(on) {      // chemin de la pointe de la flèche rouge : segment avec une phase, ellipse avec deux, cercle avec trois
      const cle = on.join() + this.dl + this.un; if (this.cle === cle) return; this.cle = cle; this.trace.geometry.dispose(); const P = [];
      for (let i = 0; i < 96; i++) { const [x, y] = this.vecteur(i * TAU / 96, on); P.push(new THREE.Vector3(x, y, Z + .34)); }
      this.trace.geometry = on.some(v => v) ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true), 160, .022, 6, true) : new THREE.BufferGeometry();
    }
    vecteur(phi, on) { let x = 0, y = 0; for (let k = 0; k < 3; k++) if (on[k]) { const i = Math.cos(phi - k * (this.dl === undefined ? TAU / 3 : this.dl)), a = A0 + k * TAU / 3; x += i * Math.cos(a) * this.un; y -= i * Math.sin(a) * this.un; } return [x, y]; }
    taille(w, h, z) { this.w = w; this.h = h; this.z = z; this.R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.R.setSize(w, h, false); }
    camera(rayon) {
      const z = this.z, f = this.cam.fov * Math.PI / 360, d = rayon * this.h / Math.min(z.w, z.h) / Math.tan(f) / this.zoom, y = this.yaw * Math.PI / 180, p = this.pit * Math.PI / 180;
      this.cam.aspect = this.w / this.h; this.cam.position.set(d * Math.sin(y) * Math.cos(p), d * Math.sin(p), d * Math.cos(y) * Math.cos(p)); this.cam.lookAt(0, 0, 0); this.cam.near = d - 12; this.cam.far = d + 14;
      this.cam.setViewOffset(this.w, this.h, this.w / 2 - (z.x + z.w / 2), this.h / 2 - (z.y + z.h / 2), this.w, this.h); this.cam.updateMatrixWorld();
    }
    ecran(r, a, z) { const v = pt(r, a, z).applyMatrix4(this.mo.matrixWorld).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
    ecranXY(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.mo.matrixWorld).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
    // e : { p, phi, on, i (3 courants), C couleurs, dt, rotor (0-1), ar, I(psi) courant des barres 0-1, chaine 0-1, phases 0-1, lignes, trace, marques, vue }
    image(e) {
      this.dl = e.dl; { let mx = 0; for (let q = 0; q < 48; q++) { let X = 0, Y = 0; for (let k = 0; k < 3; k++) if (e.on[k]) { const v = Math.cos(q * TAU / 48 - k * (e.dl === undefined ? TAU / 3 : e.dl)); X += v * Math.cos(k * TAU / 3); Y += v * Math.sin(k * TAU / 3); } mx = Math.max(mx, Math.hypot(X, Y)); } this.un = Math.min(1.72, 2.62 / Math.max(1.5, mx)); }      // la plus longue flèche reste dans l'alésage
      this.stator(e.p); const C = e.C, col = [C.b, C.o, C.v], jour = C.jour; this.mo.rotation.z = e.vue || 0; this.mo.updateMatrixWorld();
      this.mAcier.color.copy(lin(jour ? '#AEB8C2' : '#77828F')); this.mL.color.copy(lin(C.r)); this.mL2.color.copy(lin(C.r)); this.mT.color.copy(lin(C.n)); this.s.children.find(o => o.isLight).intensity = jour ? 1.7 : 1.25;
      this.def = this.def.map((d, k) => d + (e.on[k] ? e.i[k] : 0) * (e.dt || 0) * 1.6);
      for (const m of this.st.userData.b) { const { ph, s } = m.userData, i = e.on[ph] ? e.i[ph] : 0, c = lin(col[ph]); m.material.color.copy(e.on[ph] ? c.clone().multiplyScalar(jour ? .75 : .55) : lin(jour ? '#9AA5B0' : '#4A535E')); m.material.emissive.copy(c); m.material.emissiveIntensity = e.on[ph] ? .06 + (jour ? .35 : .75) * Math.abs(i) : 0; m.material.emissiveMap.offset.x = -this.def[ph] * s; m.material.emissiveMap.repeat.x = 9; }
      // flèches
      const zf = Z + .34, tips = []; let ox = 0, oy = 0;
      for (let k = 0; k < 3; k++) { const a = A0 + k * TAU / 3, L = (e.on[k] ? e.i[k] : 0) * this.un, dx = L * Math.cos(a), dy = -L * Math.sin(a), A = new THREE.Vector3(ox * e.chaine, oy * e.chaine, zf + .02 * k), B = new THREE.Vector3(ox * e.chaine + dx, oy * e.chaine + dy, zf + .02 * k); this.fl[k].couleur(col[k]); this.fl[k].pose(A, B, e.phases); tips.push([B.x, B.y]); ox += dx; oy += dy; }
      const n = Math.hypot(ox, oy), dir = Math.atan2(-oy, ox); this.somme.couleur(C.r); this.aig.couleur(jour ? '#E8B400' : '#FFD43B'); let bout;
      if (e.rotor > .5) { const a = A0 + e.phi / e.p; this.somme.pose(pt(.72, a, Z + .5), pt(2.3, a, Z + .5), 1); bout = null; } else { this.somme.pose(new THREE.Vector3(0, 0, zf + .1), new THREE.Vector3(ox, oy, zf + .1), e.somme); bout = [ox, oy]; }
      this.aig.g.visible = false; if (e.marques) this.aig.pose(pt(.72, e.ar, Z + .46), pt(2.05, e.ar, Z + .46), 1);
      this.lignes.visible = e.lignes; this.lignes.rotation.z = e.p === 1 && e.rotor < .5 ? -(dir) : -(A0 + e.phi / e.p); this.mL.opacity = (jour ? .62 : .5) * Math.min(1, e.rotor > .5 ? 1 : n / (1.5 * this.un)); this.mL2.opacity = this.mL.opacity * .5;
      this.trace.visible = e.trace && e.rotor < .5; if (this.trace.visible) this.locus(e.on);
      // rotor
      this.rotor.visible = e.rotor > .01; if (this.rotor.visible) { this.rotor.rotation.z = -e.ar; for (let i = 0; i < BARRES; i++) { const v = Math.abs(e.I ? e.I(e.ar + i * TAU / BARRES) : 0); this.barres[i].material.emissiveIntensity = Math.min(1.5, v * (jour ? .9 : 1.25)); } }
      this.camera(e.rayon || 5.5); this.R.render(this.s, this.cam); return { bout, tips, n: n / this.un };
    }
    fin() { this.R.dispose(); }
  }
  Moteur.UN = 1.72; Object.assign(Moteur, { A0, Z, RO, RY, RB, RR, BARRES, PH });
  return Moteur;
})();

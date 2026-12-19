// ----- Labos de physique : socle des modèles 3D -----
// Un labo fabriqué par physMake reçoit son modèle 3D par PHYS_LABS[id].m3 = { … } (fichiers labo_N_nom_3d.js, chargés juste après le labo) :
//   R        rayon de la sphère qui contient le modèle (cadrage) ; tgt [x, y, z] point visé ; dir { non, quart, mid } direction de la caméra selon la coupe (non : vue de départ, toujours donnée)
//   view     vue de départ : '3d' (modèle seul), '2' (modèle et schéma), '2d' ; cuts [[clé, libellé]…] coupes proposées (clés non, quart, mid) ; cut : celle de départ
//   planes   { quart: [[nx, ny, nz, c], [nx, ny, nz, c]], mid: […] } plans de coupe si l'axe du modèle n'est pas z (ce qui est enlevé : n·P > c pour les deux)
//   build(G) ajoute les pièces à G.sc (matériaux l3Mat : coupés, section peinte à plat ; l3Plain : jamais coupés) et range ce qui bouge dans G
//   update(G, S, K, dt, C) une image : tout suit l'état S du labo et ses calculs K ; noms(S, K, G) → [[texte, Vector3]…]
// Le rendu passe par le moteur de rendu de l'atelier (T.renderer), comme pour le moteur : son canevas vient dans le labo, puis retourne à l'inspecteur.
const L3 = { planes: [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6), new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6)], lab: null, host: null, ctl: null, w: 0, h: 0, user: false, cut: null,
  cc: new THREE.Color(), sz: new THREE.Vector2(), v: new THREE.Vector3(), els: [], n: 0 };
// Éclairage des modèles des labos : la lampe clé domine (ombres lisibles), le studio ne donne que les reflets et le débouchage
const L3_LUM = { hemi: 0.3, cle: 2.4, contre: 0.6, env: 0.45 };
const l3Mat = (hex, o, X) => pmMat(hex, o, X, L3.planes);
const l3Plain = (hex, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: pmLin(hex), metalness: 0.2, roughness: 0.5 }, o));
const l3Glow = (hex, k = 0.45) => l3Plain(hex, { emissive: pmLin(hex), emissiveIntensity: k, roughness: 0.4, side: THREE.DoubleSide });
// Solides de révolution et extrusions, axe z (l3Lathe : profil fermé [[r, z]…] ; l3Cyl : cylindre plein ; l3Ring : couronne ; l3Extr : forme 2D, de z0 à z1)
function l3Lathe(P, seg = 64) { const g = new THREE.LatheGeometry(P.concat([P[0]]).map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z)), seg); g.rotateX(Math.PI / 2); return g; }
function l3Cyl(r, z0, z1, seg = 40) { const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); return g; }
const l3Ring = (r1, r2, z0, z1, seg = 64) => l3Lathe([[r1, z0], [r2, z0], [r2, z1], [r1, z1]], seg);
function l3Extr(sh, z0, z1, cs = 24, steps = 1) { const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false, curveSegments: cs, steps }); g.translate(0, 0, z0); return g; }
// Contour d'une denture droite : n dents entre les rayons r1 (pied) et r2 (tête) ; trous : [[x, y, r]…]
function l3Gear(n, r1, r2, a0 = 0, holes = []) {
  const s = new THREE.Shape(), p = 2 * Math.PI / n;
  for (let i = 0; i < n; i++) [[0, r1], [0.18, r2], [0.5, r2], [0.68, r1]].forEach(([f, r], j) => { const u = a0 + (i + f) * p; i || j ? s.lineTo(r * Math.cos(u), r * Math.sin(u)) : s.moveTo(r * Math.cos(u), r * Math.sin(u)); });
  s.closePath(); return l3Holes(s, holes);
}
// Trous ronds [[x, y, r]…] percés dans une forme (rend la forme)
const l3Holes = (s, holes) => { holes.forEach(([x, y, r]) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, 2 * Math.PI, true); s.holes.push(h); }); return s; };
const l3Disc = (r, holes = []) => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, 2 * Math.PI, false); return l3Holes(s, holes); };
const l3Mesh = (geo, mat, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (par) par.add(m); return m; };
// Flèche droite entre deux points (repris à chaque image) ; A = pm3Arrow(...)
const _l3 = { a: new THREE.Vector3(), b: new THREE.Vector3(), X: new THREE.Vector3(1, 0, 0) };
function l3Aim(A, x0, y0, z0, x1, y1, z1) {
  const d = _l3.a.set(x1 - x0, y1 - y0, z1 - z0), L = d.length(); A.visible = L > 1e-4; if (!A.visible) return;
  A.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); A.quaternion.setFromUnitVectors(_l3.X, d.multiplyScalar(1 / L)); A.userData.set(L);
}
// Petit texte toujours de face (étiquette posée sur une pièce)
function l3Tag(txt, col, s) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '800 44px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(txt, 128, 34);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.scale.set(4 * s, s, 1); sp.renderOrder = 5; return sp;
}
// Bras plan procédural (2R, 3R) des labos « robot entier » : il travaille dans le plan x-y, les axes des articulations sont selon z.
// L : longueurs des segments ; o = { pen (false : pas de stylo), ghost (silhouette translucide d'une posture de référence) }.
// Rend { g : groupe à poser dans la scène, j : groupes des articulations, tip : groupe de la pointe, zt : cote de la table (pointe du stylo), set(q) : angles en radians }.
function l3Arm(L, o = {}) {
  const w = 0.2, th = 0.07, n = L.length, g = new THREE.Group(), steel = { metalness: 0.75, roughness: 0.34 }, zt = -0.62;
  const gm = o.ghost ? new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.3, depthWrite: false }) : null, mat = (hex, p) => gm || l3Plain(hex, p);
  const alu = mat('#C9CED4', { metalness: 0.65, roughness: 0.38 }), alu2 = mat('#AEB6BF', { metalness: 0.65, roughness: 0.38 }), noir = mat('#3A414A', steel), or = mat(LB.in, { metalness: 0.4, roughness: 0.45 });
  if (!o.ghost) { l3Mesh(l3Cyl(w * 1.7, zt, zt + 0.12, 40), mat('#7D8794', steel), g); l3Mesh(l3Cyl(w * 1.25, zt + 0.12, -0.02, 40), noir, g); }
  const j = []; let par = g;
  L.forEach((len, i) => {
    const a = new THREE.Group(), ww = w * (1 - 0.14 * i); a.position.set(i ? L[i - 1] : 0, 0, i ? th + 0.02 : 0); par.add(a); j.push(a); par = a;
    l3Mesh(l3Extr(pmRR(new THREE.Shape(), -ww, -ww, len + 2 * ww, 2 * ww, ww * 0.98), 0, th, 10), i % 2 ? alu2 : alu, a);          // plat d'aluminium
    if (!o.ghost) { l3Mesh(l3Cyl(ww * 0.66, th, th + 0.11, 28), or, a); l3Mesh(l3Cyl(ww * 0.3, th + 0.11, th + 0.14, 6), noir, a); }            // capot du moteur
  });
  const tip = new THREE.Group(), ztip = zt - (n - 1) * (th + 0.02); tip.position.set(L[n - 1], 0, 0); par.add(tip);
  if (o.pen !== false && !o.ghost) { l3Mesh(l3Cyl(0.05, ztip + 0.1, th + 0.2, 16), noir, tip); const c = new THREE.ConeGeometry(0.05, 0.1, 16); c.rotateX(-Math.PI / 2); l3Mesh(c, l3Plain('#C9A227', { metalness: 0.8, roughness: 0.3 }), tip, 0, 0, ztip + 0.05);
    l3Mesh(l3Cyl(0.09, th, th + 0.06, 20), or, tip); }
  return { g, j, tip, zt, set(q) { for (let i = 0; i < n; i++) j[i].rotation.z = q[i] || 0; } };
}
function l3Cut(M, cut) {
  const far = 1e6, P = L3.planes, cu = (M.planes || {})[cut];
  if (cu) cu.forEach((q, i) => { P[i].normal.set(-q[0], -q[1], -q[2]); P[i].constant = q[3]; });
  else if (cut === 'mid') P.forEach(p => { p.normal.set(0, 0, -1); p.constant = M.zc || 0; });
  else { P[0].normal.set(-1, 0, 0); P[1].normal.set(0, -1, 0); P[0].constant = P[1].constant = cut === 'quart' ? 0 : far; }
}
function l3Fit() {
  const lab = L3.lab; if (!lab || !L3.w || !L3.h) return; const M = lab.m3, G = M.G, a = L3.w / Math.max(1, L3.h), d = M.R / Math.tan(15 * DEG) / Math.min(1, a * 0.95);
  const dir = M.dir[lab.S.cut] || M.dir.non, t = M.tgt;
  G.cam.position.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(d).add(L3.v.set(t[0], t[1], t[2])); G.cam.lookAt(t[0], t[1], t[2]);
  if (L3.ctl) { L3.ctl.target.set(t[0], t[1], t[2]); L3.ctl.minDistance = d * 0.35; L3.ctl.maxDistance = d * 2.2; L3.ctl.update(); } L3.user = false;
}
function l3Attach(lab, host, noms) {
  const M = lab.m3;
  if (!M.G) {
    const sc = new THREE.Scene(), G = M.G = { sc };
    l3Studio(sc, M.R, M.tgt, M.dir.non);
    G.cam = new THREE.PerspectiveCamera(30, 1, M.R * 0.05, M.R * 60);
    M.build(G); l3Shadows(G);
  }
  host.prepend(T.renderer.domElement); L3.lab = lab; L3.host = host; L3.noms = noms; L3.w = L3.h = 0; L3.cut = null; L3.els = []; L3.n = -1; noms.innerHTML = '';
  l3Commandes(L3, M.G.cam, host, l3Fit);
}
// Commandes de la caméra d'une vue 3D de labo (V : L3, ou PM3V pour le moteur) : glisser, molette ; double-clic : vue de départ
function l3Commandes(V, cam, host, fit) {
  if (V.ctl) V.ctl.dispose();
  const c = V.ctl = new THREE.OrbitControls(cam, host); c.enableDamping = true; c.dampingFactor = 0.12; c.enablePan = false; c.rotateSpeed = 0.8;
  c.addEventListener('start', () => { V.user = true; });
  host.addEventListener('dblclick', fit);
  return c;
}
// Éclairage de studio d'un modèle de labo (rayon R, centre t, direction de la vue de départ) : ciel diffus retenu (les creux restent sombres), lampe
// clé qui porte des ombres douces d'une pièce sur l'autre, contre-jour. La clé vient d'en haut à gauche de la vue de départ (et non de l'objectif) :
// les ombres tombent sur les pièces, du côté qu'on regarde. Taille et type de sa carte d'ombres suivent le palier de qualité courant (qualityOmbre, à chaque image).
function l3Studio(sc, R, t, dir) {
  sc.environment = (INSP.scene && INSP.scene.environment) || (T.scene && T.scene.environment) || null;
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8d8a84, L3_LUM.hemi));
  const key = new THREE.DirectionalLight(0xfff6ea, L3_LUM.cle), sh = key.shadow;
  const d = new THREE.Vector3(...dir).normalize(), rt = new THREE.Vector3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(rt);
  key.position.copy(d).multiplyScalar(0.62).addScaledVector(up, 0.66).addScaledVector(rt, -0.42).normalize().multiplyScalar(R * 4).add(L3.v.set(t[0], t[1], t[2]));
  key.target.position.set(t[0], t[1], t[2]); sc.add(key, key.target);
  key.castShadow = true; sh.mapSize.set(2048, 2048); sh.bias = -0.0004; sh.normalBias = R * 0.004; sh.radius = SOFT_K; sc.userData.cle = key;
  Object.assign(sh.camera, { left: -R * 1.3, right: R * 1.3, top: R * 1.3, bottom: -R * 1.3, near: R * 0.5, far: R * 8 }); sh.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(0xdfe9ff, L3_LUM.contre); rim.position.set(-4, -2, 2); sc.add(rim);
}
// Ombres : les pièces opaques en portent et en reçoivent ; ni les flèches et les repères lumineux, ni les pièces translucides
function l3Shadows(G) {
  let n = 0; G.sc.traverse(o => { n++; if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return; const m = o.material, ok = !m.transparent && !(m.emissiveIntensity > 0 && m.emissive.getHex());
    o.castShadow = ok; o.receiveShadow = ok; m.envMapIntensity = L3_LUM.env; });
  G.nObj = n;
}
function l3Detach() { const G = L3.lab && L3.lab.m3.G; l3Rendre(L3, G && G.sc); L3.lab = null; }
// Fermeture d'une vue 3D de labo (V : L3 ou PM3V) : cartes d'ombres libérées, commandes rendues, canevas renvoyé à l'inspecteur
function l3Rendre(V, sc) {
  if (sc) sc.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } });
  if (V.ctl) { V.ctl.dispose(); V.ctl = null; }
  const cv = T.renderer.domElement, gl = $('inspGl');
  if (V.host && cv.parentNode === V.host && gl) { gl.appendChild(cv); inspResize(); }
  V.host = null; V.nomK = '';
}
function l3Render(lab, K, dt) {
  const M = lab.m3, G = M.G, host = L3.host, S = lab.S; if (!G || !host || L3.lab !== lab) return;
  const w = host.clientWidth, h = host.clientHeight, R = T.renderer; if (w < 4 || h < 4) return;
  const nc = L3.cut !== S.cut;
  if (nc) l3Cut(M, S.cut);
  if (w !== L3.w || h !== L3.h || nc) { L3.w = w; L3.h = h; L3.cut = S.cut; G.cam.aspect = w / h; G.cam.updateProjectionMatrix(); if (nc || !L3.user) l3Fit(); }
  PM3.uBg.value.set(...(lab.C && lab.C.dark ? [0.16, 0.18, 0.2] : [1, 1, 1])); PM3.uHatch.value = 0.5;
  M.update(G, S, K, dt, lab.C || {});
  if (!chauffePrete(G.sc, G.cam)) return;
  R.getSize(L3.sz); if (L3.sz.x !== w || L3.sz.y !== h) R.setSize(w, h, false);
  if (G.sc.userData.cle) qualityOmbre(G.sc.userData.cle, 2048);
  L3.ctl.update();
  R.getClearColor(L3.cc); const ca = R.getClearAlpha(); R.setClearColor(0x000000, 0);
  R.render(G.sc, G.cam); R.setClearColor(L3.cc, ca);
  l3Noms(lab, K, w, h);
}
// Noms : à gauche ou à droite du modèle, sur une colonne, reliés à leur point par un trait
function l3Noms(lab, K, w, h) {
  const M = lab.m3, G = M.G, S = lab.S, N = S.show.noms !== false ? M.noms(S, K, G) : [], v = L3.v, box = L3.noms;
  if (N.length !== L3.n) { L3.n = N.length; L3.nomK = ''; box.innerHTML = `<svg>${N.map(() => '<line/><circle r="3.2"/>').join('')}</svg>` + N.map(() => '<span class="pm-nom"></span>').join('');
    const lns = box.querySelectorAll('line'), dots = box.querySelectorAll('circle');
    L3.els = [...box.querySelectorAll('.pm-nom')].map((el, i) => ({ el, ln: lns[i], dot: dots[i], t: null, w: 0 })); }
  if (!N.length) return;
  const cp = G.cam.position, cq = G.cam.quaternion;
  let nk = `${w}|${h}|${cp.x.toFixed(3)},${cp.y.toFixed(3)},${cp.z.toFixed(3)}|${cq.x.toFixed(4)},${cq.y.toFixed(4)},${cq.z.toFixed(4)},${cq.w.toFixed(4)}`;
  for (let i = 0; i < N.length; i++) nk += `|${N[i][0]}:${N[i][1].x.toFixed(3)},${N[i][1].y.toFixed(3)},${N[i][1].z.toFixed(3)}`;
  if (L3.nomK === nk) return; L3.nomK = nk;
  const t = M.tgt; v.set(t[0], t[1], t[2]).project(G.cam); const cx = (v.x + 1) / 2 * w, it = [];
  N.forEach(([txt, P], i) => {
    const e = L3.els[i]; if (e.t !== txt) { e.el.textContent = txt; e.t = txt; e.w = e.el.offsetWidth; }
    v.copy(P).project(G.cam); const vis = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
    e.el.hidden = !vis; e.ln.style.display = e.dot.style.display = vis ? '' : 'none';
    if (vis) it.push({ e, ax: (v.x + 1) / 2 * w, ay: (1 - v.y) / 2 * h });
  });
  [true, false].forEach(left => {
    const L = it.filter(o => (o.ax < cx) === left).sort((a, b) => a.ay - b.ay); let y = 6;
    L.forEach(o => { o.y = Math.max(y, o.ay - 11); y = o.y + 26; });
    let over = y - 26 + 22 - (h - 6); for (let i = L.length - 1; i >= 0 && over > 0; i--) { L[i].y -= over; if (i && L[i].y < L[i - 1].y + 26) over = L[i - 1].y + 26 - L[i].y; else over = 0; }
    L.forEach(o => {
      const x = left ? 6 : w - o.e.w - 6, ex = left ? x + o.e.w : x, ey = o.y + 10;
      o.e.el.style.transform = `translate(${x.toFixed(1)}px,${o.y.toFixed(1)}px)`;
      o.e.ln.setAttribute('x1', o.ax.toFixed(1)); o.e.ln.setAttribute('y1', o.ay.toFixed(1)); o.e.ln.setAttribute('x2', ex.toFixed(1)); o.e.ln.setAttribute('y2', ey.toFixed(1));
      o.e.dot.setAttribute('cx', o.ax.toFixed(1)); o.e.dot.setAttribute('cy', o.ay.toFixed(1));
    });
  });
}

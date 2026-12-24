// ----- Labos de physique : socle des modèles 3D -----
// Un labo fabriqué par physMake reçoit son modèle 3D par PHYS_LABS[id].m3 = { … } (fichiers labo_N_nom_3d.js, chargés juste après le labo) :
//   R        rayon de la sphère qui contient le modèle (cadrage) ; L : demi-largeur, si le modèle est plus large que haut ; tgt [x, y, z] point visé ; dir { non, quart, mid } direction de la caméra selon la coupe (non : vue de départ, toujours donnée)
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
// ----- Vraies matières : celles des organes de l'atelier (ORG_FINI : réflectances mesurées ; GRAIN : tournage, rectification, tôles… ; 09_scene.js) -----
// l3Vrai(nom, o) : nom d'une matière de L3_FINI ou d'ORG_FINI ; o = { mm (millimètres par unité du modèle, pour l'échelle du grain), ax (axe de révolution de
// la pièce : 'x', 'y' ou 'z'), sec (couleur de la section, si la pièce est coupée par les plans du labo ; plans : d'autres plans que L3.planes ; h : sa hachure, [pas en pixels, sens], [0, 1] : aucune), c (couleur, pour une peinture) }
// La couleur d'un rôle (entrée, sortie…) passe par un liseré, une flèche ou la section ; la pièce, elle, garde sa matière.
const L3_FINI = {
  zingue: { F: [0.63, 0.65, 0.68], r: 0.35, m: 1, env: 1, g: 'tourne' }, cuivre: { F: [0.89, 0.62, 0.53], r: 0.3, m: 1, env: 1, g: 'brosse' }, laiton: { F: [0.86, 0.78, 0.5], r: 0.3, m: 1, env: 1, g: 'tourne' }, cuivre_emaille: { F: [0.72, 0.3, 0.12], r: 0.3, m: 1, env: 1, g: 'fil' },
  etain: { F: [0.66, 0.63, 0.58], r: 0.36, m: 1, env: 1, g: 'anodise' }, toles: { F: [0.4, 0.4, 0.4], r: 0.45, m: 1, env: 1, g: 'toles' }, fonte: { c: '#8A9097', r: 0.62, m: 0.35, env: 1, g: 'fonte' }, anodise: { F: [0.54, 0.545, 0.555], r: 0.42, m: 1, env: 1, g: 'anodise' },
  peinture: { c: '#D9DCDF', r: 0.38, m: 0, env: 1.1, g: 'peinture' }, plastique: { c: '#33373C', r: 0.5, m: 0, env: 1.4, g: 'moule' }, granit: { c: '#8B8F94', r: 0.34, m: 0, env: 0.9, g: 'fonte' },
  silicone: { c: '#C9A78D', r: 0.7, m: 0, env: 0.7, g: 'moule' }, pcb: { c: '#14532E', r: 0.42, m: 0, env: 1.1, g: 'moule' }, papier: { c: '#EFEDE7', r: 0.92, m: 0, env: 0.4 },
};
function l3Vrai(nom, o = {}) {
  const f = L3_FINI[nom] || ORG_FINI[nom], g = f.g || ORG_GRAIN[nom], base = { metalness: f.m, roughness: f.r }, m = o.sec ? pmMat(o.sec, base, { k: 'v' }, o.plans || L3.planes) : l3Plain('#FFFFFF', base);
  if (o.sec && o.h) m.userData.hach.value.set(...o.h);
  if (o.c || f.c) m.color.copy(pmLin(o.c || f.c)); else m.color.setRGB(...f.F);
  m.userData.envL = 0.8 * f.env; m.userData.cle = o.sec ? 'pm3v' : 'l3v';
  if (g && T.renderer.capabilities.isWebGL2) {                                  // le grain est écrit en mm, autour de l'axe z : repère de la pièce ramené à cela
    const k = o.mm || 50, G3 = new THREE.Matrix3(), u = { value: G3 };
    if (o.ax === 'x') G3.set(0, k, 0, 0, 0, k, k, 0, 0); else if (o.ax === 'y') G3.set(0, 0, k, k, 0, 0, 0, k, 0); else G3.set(k, 0, 0, 0, k, 0, 0, 0, k);
    grainer(m, g); const avant = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); sh.uniforms.l3G = u; sh.uniforms.grainA.value.z /= k;           // hauteur du relief : dans l'unité du modèle
     
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat3 l3G;').replace('vGrain = grainP.w > 0.5 ? position : grainP.xyz;', 'vGrain = l3G * position;').replace('vGrainN = grainP.w > 0.5 ? normal : grainN.xyz;', 'vGrainN = normalize( l3G * normal );'); };
    const cle = m.userData.cle; m.customProgramCacheKey = () => cle + '|l3';
  }
  return m;
}
// ----- Formes : arêtes vives cassées partout (un chanfrein étroit, éclairé comme un arrondi), faces planes vraiment planes -----
// Solide de révolution autour de z, profil fermé [[r, z]…] dans un sens ou dans l'autre ; ch : chanfrein (défaut : 2 % du rayon) ; les angles de moins de 35° sont lissés
function l3Lathe(P, seg = 64, ch) {
  P = P.map(([r, z]) => [Math.max(r, 0), z]).filter((q, i, L) => { const p = L[(i + L.length - 1) % L.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-6; });
  const n = P.length; let A = 0, rm = 0; P.forEach((q, i) => { const p = P[(i + 1) % n]; A += q[0] * p[1] - p[0] * q[1]; rm = Math.max(rm, q[0]); }); if (A < 0) P.reverse();
  const c0 = ch === undefined ? 0.02 * rm : ch, E = P.map((q, i) => { const p = P[(i + 1) % n], dr = p[0] - q[0], dz = p[1] - q[1], L = Math.hypot(dr, dz); return { dr: dr / L, dz: dz / L, L }; }), Q = [];
  P.forEach((q, i) => {      // Q : points du profil avec leur normale ; un angle vif donne deux points
    const e0 = E[(i + n - 1) % n], e1 = E[i], cos = e0.dr * e1.dr + e0.dz * e1.dz, conv = e0.dr * e1.dz - e0.dz * e1.dr > 0;
    if (cos > 0.82) { const nr = e0.dz + e1.dz, nz = -(e0.dr + e1.dr), L = Math.hypot(nr, nz); Q.push([q[0], q[1], nr / L, nz / L]); return; }
    const c = conv && q[0] > 1e-5 ? Math.min(c0, 0.28 * e0.L, 0.28 * e1.L) : 0;
    Q.push([q[0] - c * e0.dr, q[1] - c * e0.dz, e0.dz, -e0.dr], [q[0] + c * e1.dr, q[1] + c * e1.dz, e1.dz, -e1.dr]);
  });
  const m = Q.length, pos = new Float32Array(m * (seg + 1) * 3), nor = new Float32Array(pos.length), ix = []; let k = 0;
  for (let s = 0; s <= seg; s++) { const a = s / seg * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a); Q.forEach(([r, z, nr, nz]) => { pos[k] = r * ca; nor[k++] = nr * ca; pos[k] = r * sa; nor[k++] = nr * sa; pos[k] = z; nor[k++] = nz; }); }
  for (let j = 0; j < m; j++) { const a = Q[j], l = (j + 1) % m, b = Q[l]; if ((a[0] < 1e-6 && b[0] < 1e-6) || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7) continue;
    for (let s = 0; s < seg; s++) { const u = s * m, v = u + m; if (a[0] > 1e-6) ix.push(u + j, v + j, v + l); if (b[0] > 1e-6) ix.push(u + j, v + l, u + l); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
// l3Cyl : cylindre plein (8 côtés ou moins : prisme à faces planes) ; l3Ring : couronne ; l3Extr : forme 2D, de z0 à z1, ch : chanfrein des deux faces, deg : lissage (l3Lisse) ;
// l3Usine : la même, faces dressées et chanfreins francs (denture, grande face plane) ; l3Bloc : pavé à arêtes cassées
function l3Cyl(r, z0, z1, seg = 40, ch) {
  if (seg > 8) return l3Lathe([[0, z0], [r, z0], [r, z1], [0, z1]], seg, ch);
  const c = new THREE.CylinderGeometry(r, r, z1 - z0, seg), g = c.toNonIndexed(); c.dispose(); g.computeVertexNormals(); g.rotateX(Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); return g;
}
const l3Ring = (r1, r2, z0, z1, seg = 64, ch) => l3Lathe([[r1, z0], [r2, z0], [r2, z1], [r1, z1]], seg, ch);
function l3Extr(sh, z0, z1, cs = 24, steps = 1, ch = 0, deg = 50) {
  const g = new THREE.ExtrudeGeometry(sh, ch ? { depth: z1 - z0 - 2 * ch, bevelEnabled: true, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1, curveSegments: cs, steps } : { depth: z1 - z0, bevelEnabled: false, curveSegments: cs, steps });
  if (ch) l3Faces(g, sh, cs); g.translate(0, 0, z0 + ch); return l3Lisse(g, deg);
}
const l3Usine = (sh, z0, z1, cs, steps, ch) => l3Extr(sh, z0, z1, cs, steps, ch, 30);
// Les deux grandes faces d'une pièce chanfreinée, retriangulées : THREE les découpe sur le contour d'origine puis les rétrécit du chanfrein, et quelques triangles s'y
// retournent ou débordent (un fil de la couleur de la section, une encoche au bord d'un trou). Même ordre des points et des triangles que ExtrudeGeometry (r128).
function l3Faces(g, sh, cs) {
  const U = THREE.ShapeUtils, { shape: C, holes: H } = sh.extractPoints(cs), p = g.attributes.position.array; if (!U.isClockWise(C)) C.reverse(); H.forEach(h => { if (U.isClockWise(h)) h.reverse(); });
  const F = U.triangulateShape(C, H), n = F.length, P = []; F.forEach((f, k) => f.forEach((v, j) => { const o = 9 * (n + k) + 3 * j; P[v] = new THREE.Vector2(p[o], p[o + 1]); }));      // points du contour rétréci, lus sur la face du dessus
  let i = 0; const L = [C, ...H].map(c => c.map(() => P[i++])); if (L.some(c => c.includes(undefined))) return;
  const N = U.triangulateShape(L[0], L.slice(1)); if (N.length > n) return;
  for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) { const f = N[k], a = P[f ? f[2 - j] : 0], b = P[f ? f[j] : 0], o = 9 * k + 3 * j; p[o] = a.x; p[o + 1] = a.y; p[o + 9 * n] = b.x; p[o + 9 * n + 1] = b.y; }
}
function l3Bloc(w, h, d, ch = 0.06 * Math.min(w, h, d)) { return l3Extr(pmRR(new THREE.Shape(), -w / 2, -h / 2, w, h, Math.min(1.6 * ch, w / 2.01, h / 2.01)), -d / 2, d / 2, 4, 1, ch); }
// Normales d'une géométrie sans index : lissées entre deux faces qui font moins de deg degrés, chaque face comptant pour son aire (un chanfrein étroit prend alors
// les normales de ses deux grandes voisines et s'éclaire comme un arrondi), franches au-delà
function l3Lisse(g, deg = 50) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array, n = p.length / 9, F = new Float64Array(n * 4), N = new Float32Array(p.length), M = new Map(), c = Math.cos(deg * DEG);
  g.computeBoundingBox(); const b = g.boundingBox, e = 1 / (Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) + 1e-9) * 131000, cle = i => Math.round((p[i] - b.min.x) * e) * 17179869184 + Math.round((p[i + 1] - b.min.y) * e) * 131072 + Math.round((p[i + 2] - b.min.z) * e);
  for (let f = 0; f < n; f++) { const o = 9 * f, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    F[4 * f] = x; F[4 * f + 1] = y; F[4 * f + 2] = z; F[4 * f + 3] = Math.hypot(x, y, z) || 1e-12; for (let j = 0; j < 3; j++) { const k = cle(o + 3 * j), L = M.get(k); if (L) L.push(f); else M.set(k, [f]); } }
  for (let f = 0; f < n; f++) for (let j = 0; j < 3; j++) { const o = 9 * f + 3 * j; let x = 0, y = 0, z = 0;
    M.get(cle(o)).forEach(h => { if (h === f || (F[4 * f] * F[4 * h] + F[4 * f + 1] * F[4 * h + 1] + F[4 * f + 2] * F[4 * h + 2]) > c * F[4 * f + 3] * F[4 * h + 3]) { x += F[4 * h]; y += F[4 * h + 1]; z += F[4 * h + 2]; } });
    const L = Math.hypot(x, y, z) || 1; N[o] = x / L; N[o + 1] = y / L; N[o + 2] = z / L; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// Plusieurs géométries en une seule (positions et normales) : une pièce composée ne coûte qu'un appel de dessin
function l3Fond(L) {
  const T3 = L.map(g => g.index ? g.toNonIndexed() : g), n = T3.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(3 * n), N = new Float32Array(3 * n); let o = 0;
  T3.forEach(g => { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// Tête de vis à six pans creux (rayon r, axe z, posée sur z = 0) ; l3Semis : la même pièce posée en plusieurs points [x, y, z] (un seul appel de dessin)
function l3Vis(r) {
  const s = l3Disc(r), h = new THREE.Path(); for (let k = 0; k < 6; k++) { const a = -k * Math.PI / 3; k ? h.lineTo(0.56 * r * Math.cos(a), 0.56 * r * Math.sin(a)) : h.moveTo(0.56 * r, 0); } s.holes.push(h);
  return l3Fond([l3Usine(s, 0.35 * r, 1.15 * r, 10, 1, 0.09 * r), l3Cyl(r * 0.99, 0, 0.4 * r, 28)]);
}
function l3Semis(geo, mat, par, L, tourne) {
  const m = new THREE.InstancedMesh(geo, mat, L.length), M = new THREE.Matrix4(); m.frustumCulled = false;
  L.forEach((q, i) => { M.makeTranslation(q[0], q[1], q[2]); if (tourne) M.multiply(tourne(i)); m.setMatrixAt(i, M); }); par.add(m); return m;
}
// Liseré de couleur (rôle d'une pièce : entrée, sortie…) : fine couronne peinte de rayon r, posée sur z
const l3Lisere = (r, z, col, par, e = 0.012) => l3Mesh(l3Ring(r - e, r + e, z, z + 0.3 * e, 96, 0.001), l3Plain(col, { metalness: 0.1, roughness: 0.45 }), par);
// Servomoteur (axe z, face de bride en z0, corps vers les z négatifs) : bride carrée d'aluminium, corps peint à ailettes discrètes, capot du codeur, deux embases
// h : demi-côté ; L : longueur du corps ; mm : millimètres par unité
function l3Servo(par, z0, h, L, mm) {
  const V = (n, o) => l3Vrai(n, Object.assign({ mm }, o)), g = new THREE.Group(), carre = (a, r) => pmRR(new THREE.Shape(), -a, -a, 2 * a, 2 * a, r), n = 5, c = []; g.position.z = z0; par.add(g);
  const bride = carre(h, 0.18 * h); l3Holes(bride, l3Cercle(4, 1.2 * h, 0, Math.PI / 4).map(q => [q[0], q[1], 0.09 * h])); l3Mesh(l3Extr(bride, -0.16 * h, 0, 14, 1, 0.02 * h), V('alu_brut'), g); l3Mesh(l3Ring(0.2 * h, 0.78 * h, 0, 0.07 * h, 64), V('alu'), g);
  l3Semis(l3Vis(0.085 * h), V('acier_brunit'), g, l3Cercle(4, 1.2 * h, 0, Math.PI / 4));
  for (let i = 0; i < n; i++) c.push(l3Extr(carre(0.96 * h, 0.24 * h), -0.16 * h - L * 0.72 * (i + 1) / n, -0.16 * h - L * 0.72 * i / n, 10, 1, 0.018 * h)); l3Mesh(l3Fond(c), V('peinture_noire'), g);
  l3Mesh(l3Extr(carre(0.9 * h, 0.3 * h), -0.16 * h - L * 0.78, -0.16 * h - L * 0.72, 10, 1, 0.01 * h), V('alu_brut'), g);
  l3Mesh(l3Extr(carre(0.84 * h, 0.34 * h), -0.16 * h - L, -0.16 * h - L * 0.78, 12, 1, 0.05 * h), V('plastique'), g); g.userData.dos = z0 - 0.16 * h - L;
  [[-0.35, 0.3], [-0.62, 0.22]].forEach(([k, r]) => { const e = new THREE.Group(); e.position.set(0, 0.93 * h, k * L); e.rotation.x = -Math.PI / 2; g.add(e); l3Mesh(l3Bloc(0.62 * h, 0.62 * h, 0.12 * h, 0.03 * h), V('alu_brut'), e, 0, 0, 0.05 * h); l3Mesh(l3Lathe([[0.1 * h, 0.1 * h], [r * h, 0.1 * h], [r * h, 0.42 * h], [0.82 * r * h, 0.42 * h], [0.82 * r * h, 0.2 * h], [0.1 * h, 0.2 * h]], 32), V('zingue'), e); });
  return g;
}
const l3Cercle = (n, r, z, a0 = 0) => [...Array(n)].map((_, k) => [r * Math.cos(a0 + k * 2 * Math.PI / n), r * Math.sin(a0 + k * 2 * Math.PI / n), z]);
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
  const w = 0.2, th = 0.07, n = L.length, g = new THREE.Group(), zt = -0.62;
  const gm = o.ghost ? new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.3, depthWrite: false }) : null, or = l3Plain(LB.in, { metalness: 0.15, roughness: 0.42 });
  const mm = 100, V = (n, p) => gm || l3Vrai(n, Object.assign({ mm }, p)), alu = V('anodise'), noir = V('alu_noir'), acier = V('acier'), vis = V('acier_brunit'), tete = o.ghost ? null : l3Vis(0.017);
  if (!o.ghost) {      // socle : bride vissée, colonne du moteur 1, collet d'aluminium
    l3Mesh(l3Ring(0.1, w * 1.9, zt, zt + 0.07, 72, 0.01), alu, g); l3Semis(l3Vis(0.026), vis, g, l3Cercle(6, w * 1.65, zt + 0.07, 0.5)); l3Mesh(l3Lathe([[0, zt + 0.07], [w * 1.35, zt + 0.07], [w * 1.35, zt + 0.15], [w * 1.22, zt + 0.17], [w * 1.22, -0.1], [w * 1.3, -0.09], [w * 1.3, -0.045], [0, -0.045]], 72, 0.008), V('peinture_noire'), g); l3Mesh(l3Cyl(w * 0.95, -0.05, 0.002, 64, 0.004), acier, g);
  }
  const j = []; let par = g;
  L.forEach((len, i) => {
    const a = new THREE.Group(), ww = w * (1 - 0.14 * i), sh = pmRR(new THREE.Shape(), -ww, -ww, len + 2 * ww, 2 * ww, ww * 0.98); a.position.set(i ? L[i - 1] : 0, 0, i ? th + 0.02 : 0); par.add(a); j.push(a); par = a;
    if (o.ghost) { l3Mesh(l3Extr(sh, 0, th, 10), gm, a); return; }
    if (len > 5 * ww) { const e = 1.35 * ww, p = pmRR(new THREE.Path(), e, -0.42 * ww, len - 2 * e, 0.84 * ww, 0.4 * ww); sh.holes.push(p); l3Mesh(l3Bloc(len - 2 * e + 0.02, 0.9 * ww, 0.028, 0.002), alu, a, len / 2, 0, 0.028); }      // plat fraisé, allégé par une poche
    l3Mesh(l3Extr(sh, 0, th, 20, 1, 0.008), alu, a);
    // Articulation : actionneur anodisé noir, liseré orange, couvercle vissé
    l3Mesh(l3Lathe([[0, th], [ww * 0.76, th], [ww * 0.76, th + 0.03], [ww * 0.66, th + 0.04], [ww * 0.66, th + 0.14], [0, th + 0.14]], 56, 0.006), noir, a); l3Mesh(l3Ring(ww * 0.665, ww * 0.7, th + 0.055, th + 0.08, 56, 0.002), or, a); l3Semis(tete, vis, a, [...l3Cercle(6, ww * 0.5, th + 0.139, 0.3), ...l3Cercle(4, ww * 0.87, th - 0.001, 0.78)]);
  });
  const tip = new THREE.Group(), ztip = zt - (n - 1) * (th + 0.02); tip.position.set(L[n - 1], 0, 0); par.add(tip);
  if (o.pen !== false && !o.ghost) {      // porte-stylo : bague vissée, corps noir, pointe de laiton
    l3Mesh(l3Lathe([[0.05, th], [0.1, th], [0.1, th + 0.07], [0.05, th + 0.07]], 40, 0.006), or, tip); l3Mesh(l3Lathe([[0, ztip + 0.12], [0.032, ztip + 0.12], [0.05, ztip + 0.2], [0.05, th + 0.2], [0.042, th + 0.22], [0, th + 0.22]], 36, 0.004), noir, tip);
    l3Mesh(l3Lathe([[0, ztip], [0.01, ztip + 0.004], [0.032, ztip + 0.12], [0, ztip + 0.12]], 32, 0), V('laiton'), tip); }
  return { g, j, tip, zt, set(q) { for (let i = 0; i < n; i++) j[i].rotation.z = q[i] || 0; } };
}
function l3Cut(M, cut) {
  const far = 1e6, P = L3.planes, cu = (M.planes || {})[cut];
  if (cu) cu.forEach((q, i) => { P[i].normal.set(-q[0], -q[1], -q[2]); P[i].constant = q[3]; });
  else if (cut === 'mid') P.forEach(p => { p.normal.set(0, 0, -1); p.constant = M.zc || 0; });
  else { P[0].normal.set(-1, 0, 0); P[1].normal.set(0, -1, 0); P[0].constant = P[1].constant = cut === 'quart' ? 0 : far; }
}
function l3Fit() {
  const lab = L3.lab; if (!lab || !L3.w || !L3.h) return; const M = lab.m3, G = M.G, a = L3.w / Math.max(1, L3.h), d = Math.max(M.R, (M.L || M.R) / (a * 0.95)) / Math.tan(15 * DEG);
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
    o.castShadow = ok; o.receiveShadow = ok; m.envMapIntensity = m.userData.envL || L3_LUM.env; });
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
// Bords gauche et droit de la silhouette du modèle à l'écran (px) : boîtes des pièces opaques visibles ; ils ne se resserrent pas pendant un mouvement (pas de noms qui tremblent)
function l3Bords(G, w, neuf) {
  const v = L3.v, b = neuf ? (L3.bord = [w, 0]) : L3.bord, M = _pm.m;
  G.sc.traverseVisible(o => { if (!o.isMesh || o.isInstancedMesh || !o.castShadow || !o.geometry.attributes.position) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const B = g.boundingBox; M.multiplyMatrices(G.cam.matrixWorldInverse, o.matrixWorld).premultiply(G.cam.projectionMatrix);
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z).applyMatrix4(M); const x = (v.x + 1) / 2 * w; if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; } });
  return b;
}
// Noms : à gauche ou à droite du modèle, sur une colonne posée près de sa silhouette, reliés à leur point par un trait
function l3Noms(lab, K, w, h) {
  const M = lab.m3, G = M.G, S = lab.S, N = S.show.noms !== false ? M.noms(S, K, G) : [], v = L3.v, box = L3.noms;
  if (N.length !== L3.n) { L3.n = N.length; L3.nomK = ''; box.innerHTML = `<svg>${N.map(() => '<line/><circle r="3.2"/>').join('')}</svg>` + N.map(() => '<span class="pm-nom"></span>').join('');
    const lns = box.querySelectorAll('line'), dots = box.querySelectorAll('circle');
    L3.els = [...box.querySelectorAll('.pm-nom')].map((el, i) => ({ el, ln: lns[i], dot: dots[i], t: null, w: 0 })); }
  if (!N.length) return;
  const cp = G.cam.position, cq = G.cam.quaternion;
  const vue = `${S.cut}|${w}|${h}|${cp.x.toFixed(3)},${cp.y.toFixed(3)},${cp.z.toFixed(3)}|${cq.x.toFixed(4)},${cq.y.toFixed(4)},${cq.z.toFixed(4)},${cq.w.toFixed(4)}`; let nk = vue;
  for (let i = 0; i < N.length; i++) nk += `|${N[i][0]}:${N[i][1].x.toFixed(3)},${N[i][1].y.toFixed(3)},${N[i][1].z.toFixed(3)}`;
  if (L3.nomK === nk) return; L3.nomK = nk;
  const [bg, bd] = l3Bords(G, w, L3.vue !== vue); L3.vue = vue;
  const t = M.tgt; v.set(t[0], t[1], t[2]).project(G.cam); const cx = (v.x + 1) / 2 * w, it = [];
  N.forEach(([txt, P], i) => {
    if (w < 760 && txt.includes(' : ') && !/gross/.test(txt)) txt = txt.slice(0, txt.indexOf(' : '));      // vue étroite : le nom seul, pas son explication (un grossissement reste toujours écrit)
    const e = L3.els[i]; if (e.t !== txt) { e.el.textContent = txt; e.t = txt; e.w = e.el.offsetWidth; }
    v.copy(P).project(G.cam); const vis = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
    e.el.hidden = !vis; e.ln.style.display = e.dot.style.display = vis ? '' : 'none';
    if (vis) it.push({ e, ax: (v.x + 1) / 2 * w, ay: (1 - v.y) / 2 * h });
  });
  [true, false].forEach(left => {
    const L = it.filter(o => (o.ax < cx) === left).sort((a, b) => a.ay - b.ay); let y = 6; const bas = h - (left && M.cuts ? 48 : 6);      // à gauche, le choix de la coupe garde sa place
    L.forEach(o => { o.y = Math.max(y, o.ay - 11); y = o.y + 26; });
    let over = y - 26 + 22 - bas; for (let i = L.length - 1; i >= 0 && over > 0; i--) { L[i].y -= over; if (i && L[i].y < L[i - 1].y + 26) over = L[i - 1].y + 26 - L[i].y; else over = 0; }
    L.forEach(o => {
      const x = left ? Math.max(6, bg - 22 - o.e.w) : Math.min(w - o.e.w - 6, bd + 22), ex = left ? x + o.e.w : x, ey = o.y + 10;
      o.e.el.style.transform = `translate(${x.toFixed(1)}px,${o.y.toFixed(1)}px)`;
      o.e.ln.setAttribute('x1', o.ax.toFixed(1)); o.e.ln.setAttribute('y1', o.ay.toFixed(1)); o.e.ln.setAttribute('x2', ex.toFixed(1)); o.e.ln.setAttribute('y2', ey.toFixed(1));
      o.e.dot.setAttribute('cx', o.ax.toFixed(1)); o.e.dot.setAttribute('cy', o.ay.toFixed(1));
    });
  });
}

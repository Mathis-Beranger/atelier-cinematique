// =====================================================================
// 6. Scène 3D
// =====================================================================
const T = { ok: false, dt: 0, labels: [], frm: [], occ: null, triM: [], badgeTex: [] };
// Géométries partagées : le robot et son fantôme (et les pièces répétées) réutilisent les mêmes tampons
// Pendant la reconstruction d'un modèle (rebuildBody), geoScope reçoit les géométries qui n'existent pas déjà dans le cache : elles appartiennent à CE modèle et sont libérées avec lui
// (changer Rb ou La ferait sinon grossir le cache à chaque pas de curseur). Hors reconstruction, geoScope vaut null et geo() se comporte exactement comme avant.
const GEO = new Map();
let geoScope = null, labelSink = null;                                    // labelSink : liste où label() range les étiquettes créées pendant une construction, pour pouvoir les retirer
const geo = (key, make) => {
  let g = GEO.get(key); if (g) return g;
  if (geoScope) { g = geoScope.get(key); if (!g) geoScope.set(key, g = make()); return g; }
  if (GEO_PAUSE.ms) { const t = performance.now(); if (!GEO_PAUSE.t) GEO_PAUSE.t = t + GEO_PAUSE.ms; else if (t > GEO_PAUSE.t) throw GEO_PAUSE; }
  GEO.set(key, g = make()); return g;
};
const GEO_PAUSE = { ms: 0, t: 0 };                                        // ms : temps au-delà duquel geo() s'interrompt au lieu de calculer une forme de plus, compté depuis la première (robotAvance)
// Normales d'une forme dessinée en code (LatheGeometry, pièces de l'atelier) : le calcul de three.js r128, sur les tableaux au lieu d'objets
// intermédiaires. Mêmes octets, trois fois plus vite ; la construction d'un robot en appelle des centaines.
if (window.THREE) {
  const origine = THREE.BufferGeometry.prototype.computeVertexNormals;
  THREE.BufferGeometry.prototype.computeVertexNormals = function () {
    const pos = this.attributes.position, ix = this.index && this.index.array, simple = a => a && a.array instanceof Float32Array && a.itemSize === 3 && !a.isInterleavedBufferAttribute;
    if (!simple(pos) || (this.attributes.normal && !simple(this.attributes.normal))) return origine.call(this);
    if (!this.attributes.normal) this.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    const P = pos.array, N = this.attributes.normal.array, n = ix ? this.index.count : pos.count; N.fill(0);
    for (let i = 0; i < n; i += 3) {
      const a = 3 * (ix ? ix[i] : i), b = 3 * (ix ? ix[i + 1] : i + 1), c = 3 * (ix ? ix[i + 2] : i + 2);
      const ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (!ix) { N[a] = N[b] = N[c] = x; N[a + 1] = N[b + 1] = N[c + 1] = y; N[a + 2] = N[b + 2] = N[c + 2] = z; continue; }
      const ax = N[a] + x, ay = N[a + 1] + y, az = N[a + 2] + z, bx = N[b] + x, by = N[b + 1] + y, bz = N[b + 2] + z, cx = N[c] + x, cy = N[c + 1] + y, cz = N[c + 2] + z;
      N[a] = ax; N[a + 1] = ay; N[a + 2] = az; N[b] = bx; N[b + 1] = by; N[b + 2] = bz; N[c] = cx; N[c + 1] = cy; N[c + 2] = cz;
    }
    for (let i = 0; i < N.length; i += 3) { const x = N[i], y = N[i + 1], z = N[i + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[i] = x * k; N[i + 1] = y * k; N[i + 2] = z * k; }
    this.attributes.normal.needsUpdate = true;
  };
}
const col = c => new THREE.Color(c).convertSRGBToLinear();
const at = (o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); return o; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const fi = (o, k) => { o.userData.fi = k; return o; };                       // nom de fiche d'une pièce (inspecteur)
const addFi = (p, k, ...o) => { o.forEach(x => p.add(fi(x, k))); };
// Groupe de petites pièces (fiche k) posé dans parent : l'écorché en coupe (09_coupe.js) le coupe avec le carter qui le porte ; ex : sa place dans la vue éclatée de l'inspecteur
const groupePose = (parent, k, ex) => { const g = fi(new THREE.Group(), k); g.userData.coupe = 'pose'; if (ex) g.userData.ex = ex; parent.add(g); return g; };
// Machine forte : de près, en 4K, les pans d'un câble, d'une vis ou d'un arbre se voient sur sa silhouette ; elle en dessine deux à trois fois plus, les autres machines rien de plus.
// pans : autour d'une pièce ronde ; troncons : le long d'un tube courbé
const machineForte = () => !!T.machine && T.machine.classe === 'forte';
const pans = n => machineForte() ? Math.max(28, 2 * n) : n, troncons = n => machineForte() ? 3 * n : n;
// Flèche (écart entre la corde d'une facette et l'arc) sur une machine forte : ECART mm au plus, soit un quart de pixel au plus près en 4K. pansR : pans d'un rond de rayon r (au moins pans(n)) ;
// pasArc : segments d'un arc de rayon r et d'angle a. Ailleurs : le nombre de pans ou de segments demandé
const ECART = 0.025, pansR = (r, n) => machineForte() ? Math.max(pans(n), 4 * Math.ceil(Math.PI / 4 / Math.acos(1 - ECART / Math.max(r, 0.1)))) : n;
const pasArc = (r, a, n) => machineForte() ? clamp(Math.ceil(a / 2 / Math.acos(1 - ECART / Math.max(r, 0.05))), 3, 40) : n;
function orient(g, axis, h, c) {
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  if (!c) { const t = h / 2; g.translate(axis === 'x' ? t : 0, axis === 'y' ? t : 0, axis === 'z' ? t : 0); }
  return g;
}
// Flanc d'un cylindre de rayon r et de hauteur h (centré) aux arêtes arrondies de rayon f, ajouté au profil p : congé du bas (à partir du pas i0 sur 6), puis celui du haut
function flancArrondi(r, h, f, i0, p = []) {
  for (let i = i0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; p.push(new THREE.Vector2(r - f + f * Math.cos(a), -h / 2 + f + f * Math.sin(a))); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push(new THREE.Vector2(r - f + f * Math.cos(a), h / 2 - f + f * Math.sin(a))); }
  return p;
}
// Cylindre à arêtes arrondies, le long de l'axe donné (posé sur son origine, ou centré avec c)
function cyl(axis, r, h, mat, o = {}) {
  const f = Math.min(o.f ?? Math.min(r, h) * 0.2, r * 0.95, h / 2 - 0.01);
  return new THREE.Mesh(geo(`c|${axis}|${r}|${h}|${f}|${o.c ? 1 : 0}`, () => {
    const p = flancArrondi(r, h, f, 1, [new THREE.Vector2(0, -h / 2), new THREE.Vector2(r - f, -h / 2)]);
    p.push(new THREE.Vector2(0, h / 2));
    return orient(new THREE.LatheGeometry(p, pans(r < 12 ? 20 : 48)), axis, h, o.c);
  }), mat);
}
// Tuyau souple (gaine du 6 axes, tuyau de vide du Delta) : tube de n tronçons à m facettes, sans cache, dont les sommets sont réécrits quand le robot bouge.
// anneau(i, centre, N1, N2) pose l'anneau i ; N1 et N2 sont unitaires, perpendiculaires à la tangente T, avec N2 = T × N1 (faces tournées vers l'extérieur).
function tuyauVif(n, m, r, mat) {
  const g = new THREE.BufferGeometry(), p = new Float32Array((n + 1) * m * 3), nn = new Float32Array(p.length), ix = [], cs = [];
  for (let j = 0; j < m; j++) cs.push(Math.cos(j / m * 2 * Math.PI), Math.sin(j / m * 2 * Math.PI));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(ix);
  const mesh = new THREE.Mesh(g, mat); mesh.userData.m = m; mesh.frustumCulled = false;                    // sa boîte change à chaque pose : jamais écarté du rendu
  return { mesh, n,
    anneau(i, cx, cy, cz, ax, ay, az, bx, by, bz) {
      for (let j = 0; j < m; j++) { const c = cs[2 * j], s = cs[2 * j + 1], x = c * ax + s * bx, y = c * ay + s * by, z = c * az + s * bz, o = (i * m + j) * 3;
        nn[o] = x; nn[o + 1] = y; nn[o + 2] = z; p[o] = cx + r * x; p[o + 1] = cy + r * y; p[o + 2] = cz + r * z; } },
    fin() { g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
      if (g.boundingBox) g.computeBoundingBox(); if (g.boundingSphere) g.computeBoundingSphere(); } };      // inspecteur : coupe, pointage, cadrage
}
// Gaine de câbles (fixe) passant par des points, ressort hélicoïdal
function tube(pts, r, mat, seg = 28, ecart = 3 * r) { return new THREE.Mesh(geo(`g|${pts}|${r}|${seg}|${ecart}`, () => tubeCable(souple(pts, r, ecart), r, seg, 8)), mat); }
// Écart permis (mm) à un câble qui court dans un carter fermé : son tracé y est compté au plus juste, entre les moteurs, la paroi et les autres câbles
const SERRE = 1;
// Un câble ne se plie pas à angle vif : on détend le tracé comme une lame élastique (flexion, rappel vers les points de passage ; bouts et directions des bouts gardés), de plus en plus raide, jusqu'à
// un rayon de courbure de quatre diamètres (règle courante d'une pose fixe), sans l'écarter de plus de ecart de ses points de passage (un diamètre et demi). Rend les points du tracé détendu.
function souple(pts, r, ecart = 3 * r) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), false, 'centripetal'), L = c.getLength(), n = clamp(Math.round(L / clamp(0.6 * r, 1, 3)), 12, 200), e = L / n, N = 3 * (n + 1), O = new Float64Array(N); c.arcLengthDivisions = 2 * n; c.updateArcLengths();
  const p = V3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); O[3 * i] = p.x; O[3 * i + 1] = p.y; O[3 * i + 2] = p.z; }
  const serre = P => { let k = 0; for (let i = 3; i < 3 * n; i += 3) { const x = P[i - 3] + P[i + 3] - 2 * P[i], y = P[i - 2] + P[i + 4] - 2 * P[i + 1], z = P[i - 1] + P[i + 5] - 2 * P[i + 2]; k = Math.max(k, x * x + y * y + z * z); } return Math.sqrt(k) / (e * e); };
  let bon = O, kb = serre(O); const m = n - 3, d = new Float64Array(m), f = new Float64Array(m), g = new Float64Array(m), b = new Float64Array(m);
  for (let l = 1.5; l < n && ecart > 0 && kb > 1 / (8 * r); l *= 1.5) {      // l : longueur de raideur, en pas ; (λ + D₂ᵀD₂) P = λ O, système à cinq diagonales, factorisé en L D Lᵀ
    const w = 1 / l ** 4, X = O.slice();
    for (let i = 0; i < m; i++) { const f1 = i ? f[i - 1] : 0, g2 = i > 1 ? g[i - 2] : 0; d[i] = 6 + w - (i ? f1 * f1 * d[i - 1] : 0) - (i > 1 ? g2 * g2 * d[i - 2] : 0); f[i] = (-4 - (i ? f1 * d[i - 1] * g[i - 1] : 0)) / d[i]; g[i] = 1 / d[i]; }
    for (let q = 0; q < 3; q++) {
      const o = i => O[3 * i + q]; for (let i = 0; i < m; i++) b[i] = w * o(i + 2);
      b[0] -= o(0) - 4 * o(1); b[1] -= o(1); b[m - 1] -= o(n) - 4 * o(n - 1); b[m - 2] -= o(n - 1);
      for (let i = 0; i < m; i++) b[i] -= (i ? f[i - 1] * b[i - 1] : 0) + (i > 1 ? g[i - 2] * b[i - 2] : 0);
      for (let i = m - 1; i >= 0; i--) { b[i] = b[i] / d[i] - (i + 1 < m ? f[i] * b[i + 1] : 0) - (i + 2 < m ? g[i] * b[i + 2] : 0); X[3 * (i + 2) + q] = b[i]; }
    }
    let loin = 0; for (let i = 2; i < n - 1; i += 3) { let u = 1e9; for (let j = Math.max(0, i - 12); j <= Math.min(n, i + 12); j++) { const x = X[3 * i] - O[3 * j], y = X[3 * i + 1] - O[3 * j + 1], z = X[3 * i + 2] - O[3 * j + 2]; u = Math.min(u, x * x + y * y + z * z); } loin = Math.max(loin, u); }
    if (loin > ecart * ecart) break; const k = serre(X); if (k < kb) { kb = k; bon = X; }
  }
  return bon;
}
// Tube de rayon r le long d'un tracé détendu (souple). Machine forte : les anneaux sont serrés dans les coudes et écartés dans les parties droites, pour que la fibre extérieure ne s'écarte pas de
// l'arc de plus de ECART ; moins de facettes qu'une répartition égale, où les coudes se voyaient. Ailleurs : seg tronçons égaux, m pans.
function tubeCable(P, r, seg, m) {
  const n = P.length / 3 - 1, path = new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => V3(P[3 * i], P[3 * i + 1], P[3 * i + 2])), false, 'centripetal'); if (!machineForte()) return new THREE.TubeGeometry(path, seg, r, m, false);
  const Tg = new Float64Array(3 * (n + 1)), S = new Float64Array(n + 1), K = new Float64Array(n + 1), D = new Float64Array(n + 1), dist = (A, i, j) => Math.hypot(A[3 * j] - A[3 * i], A[3 * j + 1] - A[3 * i + 1], A[3 * j + 2] - A[3 * i + 2]); m = pansR(r, m);
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), l = dist(P, a, b); for (let q = 0; q < 3; q++) Tg[3 * i + q] = (P[3 * b + q] - P[3 * a + q]) / l; if (i) S[i] = dist(P, i - 1, i); }
  for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1); let l = 0; for (let j = a + 1; j <= b; j++) l += S[j]; K[i] = dist(Tg, a, b) / l; }                                                              // courbure
  for (let i = 1; i <= n; i++) { let k = 1e-6; for (let j = Math.max(0, i - 2); j <= Math.min(n, i + 1); j++) k = Math.max(k, K[j]); D[i] = D[i - 1] + S[i] / Math.min(24, Math.sqrt(8 * ECART / (k * (1 + k * r)))); }
  const N = Math.max(4, Math.ceil(D[n])), pos = new Float32Array(3 * (N + 1) * (m + 1)), nor = new Float32Array(pos.length), uv = new Float32Array(2 * (N + 1) * (m + 1)), ix = [], cs = Array.from({ length: m + 1 }, (_, j) => [Math.cos(j / m * 2 * Math.PI), Math.sin(j / m * 2 * Math.PI)]);
  let ux = 0, uy = 0, uz = 1; if (Math.abs(Tg[2]) > 0.9) { ux = 1; uz = 0; }
  for (let k = 0, i = 0, w = 0, h = 0; k <= N; k++) {
    const d = D[n] * k / N; while (i < n - 1 && D[i + 1] < d) i++; const f = (d - D[i]) / (D[i + 1] - D[i] || 1), a = 3 * i, l = S[i + 1], f2 = f * f, f3 = f2 * f, h0 = 1 - 3 * f2 + 2 * f3, h1 = (f - 2 * f2 + f3) * l, h2 = 3 * f2 - 2 * f3, h3 = (f3 - f2) * l;      // cubique d'Hermite entre deux points
    const c = q => h0 * P[a + q] + h1 * Tg[a + q] + h2 * P[a + 3 + q] + h3 * Tg[a + 3 + q], g = q => Tg[a + q] + f * (Tg[a + 3 + q] - Tg[a + q]), x = c(0), y = c(1), z = c(2); let tx = g(0), ty = g(1), tz = g(2), v = 1 / Math.hypot(tx, ty, tz); tx *= v; ty *= v; tz *= v;
    v = ux * tx + uy * ty + uz * tz; ux -= v * tx; uy -= v * ty; uz -= v * tz; v = 1 / Math.hypot(ux, uy, uz); ux *= v; uy *= v; uz *= v; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;                 // repère transporté : le tube ne vrille pas
    for (let j = 0; j <= m; j++, w += 3) { const [q, e] = cs[j], X = q * ux + e * vx, Y = q * uy + e * vy, Z = q * uz + e * vz; nor[w] = X; nor[w + 1] = Y; nor[w + 2] = Z; pos[w] = x + r * X; pos[w + 1] = y + r * Y; pos[w + 2] = z + r * Z; uv[h++] = k / N; uv[h++] = j / m; }
    if (k) for (let j = 0; j < m; j++) { const b = k * (m + 1) + j, a = b - m - 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
  g.parameters = { path, tubularSegments: N, radius: r, radialSegments: m, closed: false }; return g;
}
function helix(r, h, turns, wire, mat) {
  return new THREE.Mesh(geo(`h|${r}|${h}|${turns}|${wire}`, () => { const c = new THREE.Curve(); c.getPoint = t => V3(r * Math.cos(t * turns * 2 * Math.PI), r * Math.sin(t * turns * 2 * Math.PI), h * t); return new THREE.TubeGeometry(c, turns * (machineForte() ? 48 : 14), wire, machineForte() ? 16 : 6, false); }), mat);
}
// Ressort de compression à bouts rapprochés et meulés (EN 15800) entre les plans z = 0 et z = h : rayon moyen r, na spires actives, fil de rayon f ; une spire jointive à chaque bout, coupée à plat
function ressort(r, h, na, f, mat) {
  return new THREE.Mesh(geo(`rs|${r}|${h}|${na}|${f}`, () => {
    const n = na + 2, c = new THREE.Curve(), z0 = 0.35 * f, e = 2.04 * f, m = machineForte() ? 16 : 6;
    c.getPoint = t => { const s = t * n, a = 2 * Math.PI * s, z = s < 1 ? z0 + e * s : s > n - 1 ? h - z0 - e * (n - s) : z0 + e + (h - 2 * (z0 + e)) * (s - 1) / na; return V3(r * Math.cos(a), r * Math.sin(a), z); };
    const g = new THREE.TubeGeometry(c, Math.round(n * (machineForte() ? 48 : 14)), f, m, false), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 2; i < P.length; i += 3) { const s = P[i] < 0 ? -1 : P[i] > h ? 1 : 0; if (s) { P[i] = s < 0 ? 0 : h; N[i - 2] = N[i - 1] = 0; N[i] = s; } }
    const ix = Array.from(g.index.array), d = P.length / 3 - m - 1; for (let j = 1; j < m - 1; j++) ix.push(0, j + 1, j, d, d + j, d + j + 1); g.setIndex(ix); return g;      // bouts du fil fermés
  }), mat);
}
function box(lx, ly, lz, mat, x = 0, y = 0, z = 0) { return at(new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), mat), x, y, z); }
function hull2(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// Contour d'un carter : enveloppe convexe des cercles [cx, cy, r], rentrée du biseau
function slabContour(circles, bev) {
  const pts = [], n = pans(56);
  circles.forEach(([cx, cy, r]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([cx + (r - bev) * Math.cos(a), cy + (r - bev) * Math.sin(a)]); } });
  return new THREE.Shape(hull2(pts).map(p => new THREE.Vector2(p[0], p[1])));
}
// Carter : enveloppe de cercles [cx, cy, r] dans le plan XY, extrudée sur l'épaisseur t (centrée en z), bords adoucis
const slabExtrude = (sh, t, bev) => new THREE.ExtrudeGeometry(sh, { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 12 })
  .translate(0, 0, -(t - 2 * bev) / 2);
function slab(circles, t, mat, bev = 8, xz = false) {
  return new THREE.Mesh(geo(`s|${circles}|${t}|${bev}|${xz}`, () => {
    const g = slabExtrude(slabContour(circles, bev), t, bev);
    if (xz) g.rotateX(Math.PI / 2);
    return g;
  }), mat);
}
const geoTri = (pos, nor, uv) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
};
// Trièdre x rouge, y vert, z bleu. xray : visible à travers les carters (repères d'articulation du niveau « Approfondi »)
function triad(len, r, xray) {
  const g = new THREE.Group(), k = xray ? 1 : 0;
  const set = T.triM[k] || (T.triM[k] = ['#E5484D', '#2EA866', '#3B7BF0'].map(c => new THREE.MeshBasicMaterial({ color: col(c), toneMapped: false, depthTest: !xray, transparent: !!xray })));
  const sg = geo('tri-s', () => new THREE.CylinderGeometry(1, 1, 0.8, 10).translate(0, 0.4, 0)), hg = geo('tri-h', () => new THREE.ConeGeometry(2.6, 0.2, 14).translate(0, 0.9, 0));
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, i) => {
    const a = new THREE.Group();
    [sg, hg].forEach(gm => { const m = new THREE.Mesh(gm, set[i]); m.scale.set(r, len, r); if (xray) m.renderOrder = 18; a.add(m); });
    a.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...d)); g.add(a);
  });
  return g;
}
// Pastille « numéro d'axe » : un décalque rond, toujours tourné vers la caméra pour rester lisible
function badgeTex(n) {
  if (T.badgeTex[n]) return T.badgeTex[n];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = tok('--q'); x.beginPath(); x.arc(64, 64, 53, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = '700 78px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return (T.badgeTex[n] = t);
}
// Carbone pultrudé : stries fines et irrégulières dans le sens des fibres (u = tour de la tige, v = longueur)
function carbonTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 8; const x = c.getContext('2d');
  x.fillStyle = '#141518'; x.fillRect(0, 0, 512, 8);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { const u = rnd() * 512, l = 15 + rnd() * 24; x.fillStyle = `rgba(${l},${l + 2},${l + 6},${0.35 + rnd() * 0.5})`; x.fillRect(u, 0, 0.6 + rnd() * 1.4, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
// Tige du SCARA : rainure hélicoïdale (vis à billes) et cannelures droites, en texture répétée
function screwTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#8f98a3'; x.lineWidth = 2; [8, 40].forEach(u => { x.beginPath(); x.moveTo(u, 0); x.lineTo(u, 64); x.stroke(); });
  x.strokeStyle = '#3a4048'; x.lineWidth = 9; [-64, 0, 64].forEach(o => { x.beginPath(); x.moveTo(o, 0); x.lineTo(o + 64, 64); x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 15); t.encoding = THREE.sRGBEncoding; t.anisotropy = T.qs ? T.qs.screwAniso : 8; return t;
}
// vis, cx, cy, w, h, mk : état de placement (visible, centre écran, taille mesurée, clé de cette mesure), renseigné par placeLabels.
// Les étiquettes de repère (classe « frm ») sont insérées AVANT toutes les autres dans le DOM : à recouvrement égal, elles passent dessous (filet de sécurité de placeLabels).
function label(cls, html, obj, rid) {
  const el = document.createElement('div'); el.className = 'lab ' + cls; el.innerHTML = html;
  const L = { el, obj, rid, html, vis: false, cx: 0, cy: 0, w: 0, h: 0, mk: -1, frm: cls === 'frm' }, box = $('labels');
  if (L.frm) { box.insertBefore(el, box.firstChild); T.frm.push(L); } else box.appendChild(el);
  T.labels.push(L); if (labelSink) labelSink.push(L); return L;
}
// Repère d'un point de trajectoire (sphère grise + étiquette A, B, C…), créé à la demande : le i-ième point a toujours le même nom
function poseMark(R, i) {
  if (!R.mks[i]) {
    const m = new THREE.Mesh(geo('pmk', () => new THREE.SphereGeometry(9, 16, 12)), R.mkMat || (R.mkMat = new THREE.MeshBasicMaterial({ color: 0x8c96a3, toneMapped: false })));
    m.visible = false; R.g3.add(m); R.mks[i] = m; label('mk', posName(i), m, R.id);
  }
  return R.mks[i];
}
// Accessoires d'un axe : anneau lumineux, secteur d'angle tracé sur le robot, étiquette de valeur
function kit(R, live) {
  const K = { id: R.id, live, courroies: [], rings: [], arcs: [], labs: [], arrows: [], motors: [], spin: [], badges: [], triads: [], wrist: null,
    ring: (i, M) => live ? (K.rings[i] || (K.rings[i] = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0 }))) : M.shell,
    joint(i, parent, o) {
      if (!live) return;
      const am = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, toneMapped: false }), order = g => { g.children.forEach(m => { m.renderOrder = 19; }); g.visible = false; };
      if (o.axis) {
        const e3 = V3(...o.axis), e1 = V3(...o.d0), e2 = e3.clone().cross(e1), g = at(new THREE.Group(), ...o.pos), J = R.joints[i];
        g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3));
        const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
        const ag = new THREE.BufferGeometry(), ap = new Float32Array(50 * 3), aix = [];
        for (let k = 0; k < 48; k++) aix.push(0, k + 1, k + 2);
        ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setIndex(aix); ag.boundingSphere = new THREE.Sphere(V3(), o.r);
        const mesh = new THREE.Mesh(ag, mat), lm = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.8, toneMapped: false });
        const zero = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(o.r * 1.12, 0, 0)]), lm);
        // Toute la plage autorisée en gris clair, avec un trait à chaque butée ; la valeur actuelle se dessine par-dessus
        const span = Math.min(360, J.max - J.min) * DEG, range = new THREE.Mesh(new THREE.RingGeometry(o.r * 0.84, o.r, 64, 1, J.min * DEG, span), T.rangeMat);
        range.renderOrder = 1; mesh.renderOrder = 2; g.add(range, mesh, zero);
        if (span < 6.28) g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([J.min, J.max].flatMap(v => [V3(0, 0, 0), V3(o.r * 1.07 * Math.cos(v * DEG), o.r * 1.07 * Math.sin(v * DEG), 0)])), T.stopMat));
        // Flèche courbe : sens positif de l'axe (règle de la main droite), affichée en fondu sur l'axe survolé
        const ar = new THREE.Group(), rr = o.r * 1.14, tb = Math.max(2.4, o.r * 0.028), ang = 0.85, a2 = ang + tb * 3 / rr;
        const hd = at(new THREE.Mesh(new THREE.ConeGeometry(tb * 3, tb * 8, 14), am), rr * Math.cos(a2), rr * Math.sin(a2), 0); hd.rotation.z = a2;
        ar.add(new THREE.Mesh(new THREE.TorusGeometry(rr, tb, 8, 24, ang), am), hd); order(ar); g.add(ar);
        parent.add(g); K.arcs[i] = { g, mesh, mat, lm, r: o.r, last: null }; K.arrows[i] = { g: ar, mat: am, o: 0, rot: true };
      } else if (o.prism) {
        // Axe prismatique : une flèche droite, dans le sens où la coordonnée augmente
        const ar = at(new THREE.Group(), ...o.prism.pos), L = o.prism.len; ar.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...o.prism.dir));
        ar.add(at(new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, L, 10), am), 0, L / 2, 0), at(new THREE.Mesh(new THREE.ConeGeometry(10, 26, 14), am), 0, L + 12, 0)); order(ar);
        (o.prism.parent || parent).add(ar); K.arrows[i] = { g: ar, mat: am, o: 0 };
      }
      const anchor = at(new THREE.Object3D(), ...o.lab); (o.labParent || parent).add(anchor);
      K.labs[i] = label('q', '', anchor, R.id);
    },
    // Squelette (mode Schéma) : segments, symboles d'articulation avec leur axe, cotes
    sk: [],
    bone(parent, a, b, mat = T.skBone) {
      if (!live) return;
      const A = V3(...a), d = V3(...b).sub(A), len = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, len, 10), mat);
      m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      [m, at(new THREE.Mesh(new THREE.SphereGeometry(8, 14, 10), mat), ...b)].forEach(o => { o.renderOrder = 15; o.visible = false; parent.add(o); K.sk.push(o); });
    },
    sym(parent, pos, axis, prism) {
      if (!live) return;
      const g = at(new THREE.Group(), ...pos); g.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...axis));
      const m = new THREE.Mesh(prism ? new THREE.BoxGeometry(30, 60, 30) : new THREE.CylinderGeometry(17, 17, 48, 24), T.skJoint); m.renderOrder = 16;
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, -125, 0), V3(0, 125, 0)]), T.skAxis); l.computeLineDistances(); l.renderOrder = 16;
      g.add(m, l); g.visible = false; parent.add(g); K.sk.push(g);
    },
    dim(parent, pos, html, cls = '') { if (!live) return; const o = at(new THREE.Object3D(), ...pos); parent.add(o); label('dim ' + cls, html, o, R.id).sk = true; },
    badge(i, parent, pos, rad, size = 44) {
      if (!live) return;
      const anchor = at(new THREE.Object3D(), ...pos); parent.add(anchor);
      // toujours devant le robot (depthTest) : un moteur caché par un carter garde son numéro ; taille et écartement : badgesPose
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(i + 1), transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); sp.scale.set(size, size, 1); sp.renderOrder = 18;
      R.g3.add(sp); K.badges.push({ anchor, sp, rad });
    },
    triad(parent, len = 70, pos = [0, 0, 0]) { if (!live) return; const t = at(triad(len, 2.4, true), ...pos); t.visible = false; parent.add(t); K.triads.push(t); },
    // Centre du poignet W du 6 axes : le point où se croisent les axes 4, 5 et 6
    wristMark(parent) {
      if (!live) return;
      const m = new THREE.Mesh(new THREE.SphereGeometry(27, 28, 20), T.wMat); m.renderOrder = 17; m.visible = false; parent.add(m); K.wrist = m;
      label('goal', 'W · centre du poignet', m, R.id).dy = 44;
    } };
  return K;
}
// ---------- Modèles réalistes (2026-12-06) ----------
// Modèles faits par outils/modeles/faire_atelier_glb.py : glb_atelier/atelier_modeles.glb (fichier autonome, un seul GLB embarqué) ou
// glb_site/ (site : un GLB par modèle et par niveau, cartes cuites à part), lus par la couche de données (09_donnees.js) :
// FANUC LR Mate 200iD (6 axes), FANUC SR-3iA (SCARA, et 3R à l'échelle 0,75), servomoteur AC, Harmonic Drive et réducteur RV (2R et Delta de labo).
// Les robots y sont DÉJÀ déformés aux cotes de l'atelier : un nœud par segment (seg0…seg6), en mm, Z vers le haut, dans le repère du groupe de l'atelier à q = 0.
// Lecture sans GLTFLoader : les fichiers ne contiennent que des maillages indexés (positions float32, normales int8 normalisées).
// nodes : { modèle : { groupe : [{ g, m, pieces }] } }, complété fichier par fichier ; manque : un groupe promis par un fichier pas encore lu
// a été demandé pendant la construction en cours (assembleBody le note : R.incomplet). vus : groupes demandés pour une pièce visible hors de
// l'écorché ; attendus : fichiers du niveau « atelier » pas encore lus qui promettent l'un d'eux ; caches : ceux qui promettent une pièce
// que seul l'écorché montre (assembleBody : R.vus, R.manque, R.caches). dem : tous les groupes demandés, visibles ou non ; tard : les
// fichiers pas encore lus qui en promettent un, quel que soit leur niveau (glbSuivi : R.dem et R.organes, INSP.dem et INSP.tard).
const GLB = { nodes: null, mats: [], dim: new Map(), aoK: { value: 1.3 }, aoPeau: { value: 0.8 }, apK: { value: 0 }, ap0: { value: 0 }, matCle: new Map(), manque: false, vus: null, attendus: null, caches: null, dem: null, tard: null };
const GLB_CARTER = new Set(['jaune_fanuc', 'noir_moteur', 'caoutchouc', 'noir_mat', 'gris_fonte', 'noir_marquage', 'vis_acier', 'resine_brute', 'fonte_brute']);       // carters des FANUC (et l'intérieur des coques creuses) : en verre dans l'écorché
// Occlusion ambiante précalculée (attribut « ao », 0 = creux fermé, 1 = rien autour ; outils/modeles/faire_atelier_glb.py) : elle éteint la lumière
// indirecte (ciel, reflets de la halle) dans les creux et aux jonctions des segments, et un peu la lumière directe. GLB.aoK règle sa force.
// Usure (2026-12-09) : cartes cuites dans Blender (outils/modeles/cuisson.py), un atlas par modèle. La carte de normales arrondit les
// arêtes vives (chacune prend un filet de lumière, comme un vrai chanfrein) ; elle code la pente (x / z, y / z), que three.js renormalise.
// La carte d'occlusion fine assombrit les creux. Des deux on tire les arêtes saillantes (forte pente, rien autour) et les creux (occlusion) :
// sur les arêtes, la peinture s'amincit (plus claire, plus mate) et le métal se polit ; dans les creux se déposent la poussière (peinture,
// caoutchouc) ou une crasse grasse (métal). USURE_K règle le tout (0 : sorti d'usine).
const USURE_K = { value: 1 };
// a : éclaircissement des arêtes, ar : rugosité ajoutée sur les arêtes, c : dépôt dans les creux, cr : rugosité ajoutée dans les creux,
// p : couleur du dépôt (linéaire), o : force de l'occlusion fine
const USURE = {
  peinture: { a: 0.16, ar: 0.12, c: 0.32, cr: 0.3, p: [0.2, 0.185, 0.165], o: 0.8 },
  metal: { a: 0, ar: -0.1, c: 0.45, cr: 0.25, p: [0.02, 0.018, 0.016], o: 0.9 },
  souple: { a: 0.08, ar: 0.05, c: 0.25, cr: 0.1, p: [0.16, 0.15, 0.14], o: 0.7 },
};
const usureDe = name => name === 'verre' ? null : /^(acier|alu(?!_noir)|vis_acier|ressort|laiton|cuivre|fonte|toles|aimant)/.test(name) ? 'metal'
  : /^(caoutchouc|courroie|friction|polyamide|pcb|puce|del|etiquette|encre|gaine)/.test(name) ? 'souple' : 'peinture';
const GLB_US = new WeakMap();            // matière → { t : carte d'occlusion fine, a, b : réglages de USURE } (hors de userData, que clone() recopie en JSON)
// Occlusion (attribut « ao ») et usure (masques cuits) dans un nuanceur physique : partagé par l'atelier (glbAO) et l'inspecteur (inspVar)
// base : la matière d'origine. Lumière d'appoint (apK) : une grande source douce autour de l'objectif, comme l'anneau d'un photographe, vue par les
// seuls organes et peaux intérieures des carters (userData.appoint) ; elle relève les noirs, pas le reflet d'un métal nu (plafond 0,07) ; allumée dans l'écorché (applyLook), éteinte ailleurs. L'occlusion précalculée
// d'une peau intérieure (GLB_PEAU) est celle d'un carter fermé, presque noire partout : une fois le carter ouvert, elle est ramenée à aoPeau.
function glbAOInject(sh, us, base) {
  const ub = (base && base.userData) || {};
  sh.uniforms.aoK = ub.peau ? GLB.aoPeau : GLB.aoK; sh.uniforms.apK = ub.appoint ? GLB.apK : GLB.ap0;
  if (us) Object.assign(sh.uniforms, { usM: { value: us.t }, usA: { value: us.a }, usB: { value: us.b }, usK: USURE_K });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAO;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;');
  let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAO;\nuniform float aoK;\nuniform float apK;'
    + (us ? '\nuniform sampler2D usM; uniform vec4 usA; uniform vec4 usB; uniform float usK;' : ''));
  if (us) f = f.replace('#include <color_fragment>', `#include <color_fragment>
    float usO = texture2D( usM, vUv ).r, usCr = usK * smoothstep( 0.92, 0.45, usO ), usAr = 0.0;
    #ifdef USE_NORMALMAP
      usAr = usK * smoothstep( 0.1, 0.55, length( texture2D( normalMap, vUv ).xy * 2.0 - 1.0 ) ) * smoothstep( 0.82, 0.97, usO );
    #endif
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * 1.25 + 0.05, clamp( usA.x * usAr, 0.0, 1.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, usB.rgb, clamp( usA.z * usCr, 0.0, 1.0 ) );`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    roughnessFactor = clamp( roughnessFactor + usA.y * usAr + usA.w * usCr, 0.04, 1.0 );`);
  sh.fragmentShader = '#define PENTES\n' + f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
    { float o = mix( 1.0, clamp( vAO, 0.0, 1.0 ), aoK * smoothstep( 0.2, 1.0, opacity ) )${us ? ' * mix( 1.0, usO, usB.w )' : ''}, dNVo = saturate( dot( geometry.normal, geometry.viewDir ) );
      reflectedLight.indirectDiffuse *= o;
      reflectedLight.indirectSpecular *= computeSpecularOcclusion( dNVo, o, material.specularRoughness );
      reflectedLight.directDiffuse *= mix( 1.0, o, 0.45 ); reflectedLight.directSpecular *= mix( 1.0, o, 0.3 );
      // Une lampe directionnelle n'a pas de surface : sur une face plane de métal poli, son reflet couvre toute la face d'un blanc pur. La vraie
      // source (boîte à lumière, verrière) est déjà dans la carte d'environnement : sur un métal, le reflet direct est plafonné à sa teinte.
      if ( metalnessFactor > 0.5 ) reflectedLight.directSpecular = min( reflectedLight.directSpecular, material.specularColor * 0.4 );
      reflectedLight.indirectDiffuse += apK * ( 0.25 + 0.75 * dNVo * dNVo ) * mix( 1.0, o, 0.7 ) * ( material.diffuseColor + min( material.specularColor, vec3( 0.07 ) ) ); }`);
}
function glbAO(m) {
  const us = GLB_US.get(m), cle = us ? 'glb-ao-us' : 'glb-ao';
  m.onBeforeCompile = sh => glbAOInject(sh, us, m);
  m.userData.cle = cle; m.customProgramCacheKey = () => cle;
}
// Texture d'une image du GLB (WebP), décodée en asynchrone comme le décor ; en attendant, un pixel neutre (couleur css « neutre »).
// L'image est dans le GLB (bufferView : fichier autonome) ou à côté (uri : site, partagée par les fichiers d'un même modèle ; ses octets
// viennent de la couche de données, donImage : après le modèle, qui s'affiche d'abord avec le pixel neutre). Clé : l'URL de l'image, ou le
// fichier et l'indice de la texture.
// En mémoire (2026-12-24) : une carte de pentes n'a que deux canaux utiles (x / z et y / z), l'occlusion un seul. En WebGL 2, la carte graphique ne garde
// qu'eux : deux octets par texel (RG8) et un octet (R8) au lieu de quatre, sans rien perdre. Elle lit alors 0 dans le troisième canal : le programme le refait,
// 1 pour les pentes (PENTES, posé par glbAOInject : le fichier y a toujours 1), et pour le relief du décor (decor.js), une vraie normale, ce qui manque à sa
// longueur de 1. Et l'image décodée (64 Mo pour un atlas de 4096) est rendue dès qu'elle est envoyée (texPoser) ; si la carte graphique est perdue, elle est
// relue (texRelire).
['normal_fragment_maps', 'clearcoat_normal_fragment_maps'].forEach(k => { THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace(/vec3 (mapN|clearcoatMapN) = ([^;]+);/, `vec3 $1 = $2;
	#ifdef PENTES
		if ( $1.z < - 0.99 ) $1.z = 1.0;
	#else
		if ( $1.z < - 0.99 ) $1.z = sqrt( max( 0.0, 1.0 - dot( $1.xy, $1.xy ) ) );
	#endif`); });
const TEX_RELIRE = new Set();                            // relectures des images rendues (une fonction par texture)
function texVide(css) { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = css; x.fillRect(0, 0, 1, 1); return c; }
// Format d'une carte de données : « pentes » (deux canaux), « gris » (un canal), sinon quatre
const texCanaux = quoi => !(T.renderer && T.renderer.capabilities.isWebGL2) ? {} : quoi === 'pentes' ? { format: THREE.RGFormat, internalFormat: 'RG8' } : quoi === 'gris' ? { format: THREE.RedFormat, internalFormat: 'R8' } : {};
// Donne l'image b à la texture ; une fois envoyée, elle est rendue (fermer) et la texture garde l'image « vide » d'un pixel : three.js ne la relit que si la carte graphique est perdue.
// cote : le côté de l'image, qu'on ne peut plus lire ensuite
function texPoser(t, b, vide, fermer) {
  t.cote = Math.max(b.width, b.height); t.image = b; t.needsUpdate = true;
  t.onUpdate = () => { if (t.image !== b) return; t.onUpdate = null; t.image = vide; if (fermer) fermer(b); else if (b.close) b.close(); };
}
function texRelire() { TEX_RELIRE.forEach(lire => lire()); }
const GLB_TEX = new Map(), GLB_REDUITES = new Set();      // GLB_REDUITES : relecture en pleine taille des cartes réduites pour une machine sans marge (texCote)
function glbTexCle(S, i) {
  const tx = S.J.textures[i], src = tx.extensions && tx.extensions.EXT_texture_webp ? tx.extensions.EXT_texture_webp.source : tx.source, im = S.J.images[src];
  return { im, cle: im.uri ? new URL(im.uri, S.base).href : S.nom + '#' + i };
}
// Côté maximal des cartes sur une machine sans marge (rendu logiciel, petite carte graphique) : une carte de 4096 y prend 90 Mo de mémoire graphique
// et des dizaines de millisecondes d'envoi, pour des pixels que sa résolution de rendu ne montre pas. 0 : pleine taille. Un niveau « haute » ou
// « ultra » choisi à la main la rend toujours (glbTexPleines, appelée par setQuality).
function texCote() {
  const c = T.machine && T.machine.classe;
  return T.quality === 'haute' || T.quality === 'ultra' ? 0 : c === 'logiciel' ? 1024 : c === 'faible' ? 2048 : 0;
}
function glbTexPleines() { if (texCote()) return; GLB_REDUITES.forEach(f => f()); GLB_REDUITES.clear(); }
function glbTex(S, i, neutre) {
  const { im, cle } = glbTexCle(S, i);
  if (GLB_TEX.has(cle)) return GLB_TEX.get(cle);
  const vide = texVide(neutre), t = new THREE.Texture(vide);
  Object.assign(t, { flipY: false, encoding: THREE.LinearEncoding, anisotropy: (T.caps && T.caps.maxAniso) || 1, needsUpdate: true }, texCanaux(neutre === '#8080ff' ? 'pentes' : 'gris'));
  if (typeof createImageBitmap !== 'undefined') {
    t.attendue = true;                                   // l'image n'est pas encore là : chauffeTextures (09_chauffe.js) l'attend un peu
    const v = im.bufferView !== undefined ? S.J.bufferViews[im.bufferView] : null;
    const octets = () => v ? Promise.resolve(new Uint8Array(S.bin, v.byteOffset || 0, v.byteLength).slice()) : donImage(cle);
    const lire = () => {
      const cote = texCote(); donTravail(1); if (cote) GLB_REDUITES.add(lire);
      octets().then(o => decoder('decImage', o, im.mimeType || 'image/webp', cote))
        .then(b => texPoser(t, b, vide), e => console.warn('Carte de détail illisible :', e)).finally(() => { t.attendue = false; donTravail(-1); });
    };
    lire(); TEX_RELIRE.add(lire);
  }
  GLB_TEX.set(cle, t); return t;
}
// Micro-défauts (2026-12-08) : aucune pièce n'a de coordonnées de texture, le bruit est donc projeté en 3D dans le repère de la pièce (mm) et
// tourne avec elle. Trois effets très faibles : nuance de teinte et de brillance sur quelques centimètres, grain de rugosité, et « peau d'orange »
// du vernis (relief de quelques microns, éteint quand il devient plus fin qu'un pixel pour ne pas scintiller). GRAIN_K règle le tout.
// g : { c : teinte, r : rugosité, h : relief (mm), p : période du relief (mm), e : étirement par axe (métal brossé) }
// État de surface des organes (2026-12-09), « tour » : pièces tournées ou rectifiées autour de l'axe z de l'organe. Les marques suivent
// le profil de révolution (anneaux sur une face plane, cercles autour d'un cylindre) ; abscisse u = r·n_z − z·n_r le long du profil.
// Deux effets : des bandes concentriques de brillance (variations d'avance et d'usure de l'outil, sur quelques dixièmes de mm), et le
// sillon de l'avance f (p) laissé par le bec de rayon r_ε, de profondeur R_t = f² / 8 r_ε (h), dessiné quand il couvre deux pixels et
// remplacé, plus loin, par un peu de rugosité. Ailleurs (faces fraisées, flancs de dents, trous excentrés) le motif s'éteint.
// Tournage de finition : f = 0,15 mm, r_ε = 0,8 mm, R_a ≈ 0,7 µm (Sandvik Coromant) ; rectification : R_a ≈ 0,3 µm, marques de grain
// invisibles à l'œil, seules les bandes subsistent, plus fines et plus faibles. Sources : docs/INTERIEURS.md, « État de surface ».
const GRAIN_K = { value: 1 };
const GRAIN = {
  peinture: { c: 0.07, r: 0.11, h: 0.022, p: 3.2, e: [1, 1, 1] },
  fonte: { c: 0.1, r: 0.16, h: 0.05, p: 2.2, e: [1, 1, 1] },
  brosse: { c: 0.05, r: 0.2, h: 0.006, p: 1.6, e: [0.04, 1, 1] },
  tourne: { c: 0.06, r: 0.09, h: 0.0035, p: 0.15, e: [0.9, 0.27, 1], tour: true },        // e : périodes des bandes (mm)
  rectifie: { c: 0.03, r: 0.05, h: 0, p: 0.05, e: [0.5, 0.16, 1], tour: true },
  anodise: { c: 0.008, r: 0.022, h: 0.004, p: 0.7, e: [1, 1, 1] },                         // aluminium usiné, microbillé puis anodisé : satiné, sans raie
  brut: { c: 0.04, r: 0.08, h: 0.012, p: 1.0, e: [1, 1, 1] },                              // alliage moulé sous pression, non usiné
  texture: { c: 0.05, r: 0.12, h: 0.016, p: 0.3, e: [1, 1, 1] },                           // peinture texturée des carters de moteur : grain serré, qui accroche la lumière
  moule: { c: 0.03, r: 0.1, h: 0.008, p: 0.2, e: [1, 1, 1] },                             // plastique moulé (capots, connecteurs) : grain d'érosion du moule, très fin
  // « raie » : matière faite de couches empilées, une raie par couche de pas p (mm) ; e = [0 : empilées le long de l'axe z de l'organe, 1 : autour de
  // l'axe (rayon) ; exposant du profil : 2 = fil rond, 8 = tôle plate à joint fin ; inutilisé]
  toles: { c: 0.16, r: 0.12, h: 0.02, p: 0.35, e: [0, 8, 1], raie: 'z' },                   // paquet de tôles magnétiques de 0,35 mm (épaisseur courante, IEC 60404-8-4)
  fil: { c: 0.12, r: 0.08, h: 0.09, p: 0.45, e: [1, 2, 1], raie: 'r' },                    // bobine concentrée : spires de fil émaillé, couches empilées le long de la dent (rayon)
};
// Finition des matières des organes (servomoteur, réducteurs, vis) : leurs pièces de révolution sont tournées ou rectifiées, les carters
// de fonderie restent bruts. Seulement pour les matières propres aux organes (les robots ont aussi un « acier », sans repère d'axe).
// Organes : table ORG (src/app/09_organes.js, écrite par outils/modeles/integrer_composant.py) ; servo, hd, rv, vis : les organes types d'avant, étirés
// par axe() ; les autres clés sont des tailles réelles, posées à l'échelle 1. La famille choisit l'animation, les fiches, l'éclaté et les sous-ensembles.
const orgFam = k => (ORG[k] || {}).f || k, orgNoeud = k => (ORG[k] || {}).n || k;     // famille ; nœud du GLB (un alias de taille partage celui d'un organe)
// Organes du site seul (registre : « qualites »: ["site"]) : le fichier autonome n'a pas leur modèle et prend leur repli, un alias de taille (nœud d'un
// organe qu'il embarque, à l'échelle uniforme s ; cotes z, r, appui, L, eu du nœud mises à l'échelle) ; fiches, éclaté et animation : ceux du nœud.
// Sans repli (site : 1), l'organe est retiré : l'axe garde son organe type (axe(), o.fha).
if (DONNEES.livraison !== 'site') Object.keys(ORG).forEach(k => { const r = ORG[k].repli; if (r) ORG[k] = Object.assign({}, ORG[r.n], r, { f: ORG[k].f }); else if (ORG[k].site) delete ORG[k]; });
const ORG_GRAIN = { acier: 'tourne', acier_sombre: 'tourne', alu: 'tourne', acier_rectifie: 'rectifie', fonte: 'fonte', alu_brut: 'brut', peinture_noire: 'texture', puce: 'moule',
  caoutchouc: 'moule', polyamide: 'moule', plastique: 'moule', courroie: 'moule', alu_noir: 'tourne', friction: 'brut',
  toles: 'toles', cuivre_emaille: 'fil', aimant_n: 'brut', aimant_s: 'brut' }, ORG_NOEUDS = new Set(['servo', 'hd', 'rv', 'vis', 'bloc', 'fha', 'piles', 'plaque', 'frein']),   // familles
  ORG_SANS_TOUR = new Set(['piles', 'plaque', 'bloc']);                         // sans axe commun (pièces fraisées ou moulées, arbres parallèles du bloc) : ni tournage, ni raies autour de l'axe
// Finition des matières des organes, pour les distinguer d'un coup d'œil. c : couleur ; F : réflectance d'un métal à incidence normale (linéaire) ; r : rugosité ;
// m : métal ; i : indice de réfraction (peinture 1,5) ; env : part des reflets. Réflectances mesurées (docs/INTERIEURS.md, « Réflectance des matières ») :
// fer nu 0,51, aluminium nu 0,91, magnétite d'un acier bruni 0,16 ; peinture noire, caoutchouc et anodisation noire ne renvoient que 3 à 5 % en tout,
// donc surtout le reflet de surface : c'est lui (env) qui dessine leurs faces, pas leur couleur. Rugosités et env : réglées à l'œil sur des captures.
const ORG_FINI = {
  acier_rectifie: { F: [0.62, 0.62, 0.62], r: 0.13, m: 1, env: 1 },              // bagues, rouleaux, arbres : miroir un peu flou
  acier: { F: [0.52, 0.515, 0.51], r: 0.29, m: 1, env: 1 },                      // acier tourné
  acier_sombre: { F: [0.25, 0.25, 0.255], r: 0.4, m: 1, env: 1 },                // acier noirci au traitement thermique
  acier_brunit: { F: [0.12, 0.122, 0.13], r: 0.34, m: 1, env: 1.15 },            // visserie brunie (magnétite) : noire, avec un reflet d'acier
  alu: { F: [0.68, 0.685, 0.695], r: 0.4, m: 1, env: 1 },                        // aluminium usiné : le plus clair des métaux gris, satiné
  alu_brut: { F: [0.56, 0.565, 0.575], r: 0.58, m: 1, env: 1 },                  // aluminium moulé sous pression, non usiné : mat
  alu_noir: { c: '#24262B', r: 0.36, m: 0, i: 1.7, env: 1.7 },                   // anodisation noire : couche d'alumine (indice 1,7), plus satinée qu'une peinture
  peinture_noire: { c: '#2A2D31', r: 0.52, m: 0, env: 1.9 }, puce: { c: '#26292E', r: 0.42, m: 0, env: 1.7 },
  caoutchouc: { c: '#2B2B2C', r: 0.86, m: 0, env: 1.1 }, courroie: { c: '#2C2E31', r: 0.82, m: 0, env: 1.2 },
  pcb: { r: 0.45, cc: 0.35, ccr: 0.35, env: 1 },                                // vernis épargne brillant sur le verre-époxy
  aimant_n: { r: 0.62, m: 0.15, env: 1 }, aimant_s: { r: 0.62, m: 0.15, env: 1 } };   // aimants frittés revêtus : mats (couleurs des pôles gardées)
function orgFinish(m) {
  m.userData.appoint = true;
  const f = ORG_FINI[m.name.replace(/\|carter$/, '')]; if (!f) return;
  if (f.F) m.color.setRGB(...f.F); if (f.i) m.reflectivity = clamp(2.5 * (f.i - 1) / (f.i + 1), 0, 1);
  if (f.c) m.color.copy(col(f.c)); if (f.r !== undefined) m.roughness = f.r; if (f.m !== undefined) m.metalness = f.m;
  if (f.cc !== undefined) { m.clearcoat = f.cc; m.clearcoatRoughness = f.ccr; if (m.normalMap) { m.clearcoatNormalMap = m.normalMap; m.clearcoatNormalScale.set(1, -1); } }
  m.envMapIntensity = f.env; m.userData.envK = f.env;
}
function grainer(m, type) {
  if (T.renderer && !T.renderer.capabilities.isWebGL2) return;                // dérivées d'écran : WebGL 2
  const g = GRAIN[type], avant = m.onBeforeCompile, cle = m.userData.cle = (m.userData.cle || '') + '|grain' + (g.tour ? '-tour' : g.raie ? '-raie' : ''), def = g.tour ? '#define GR_TOUR\n' : g.raie ? '#define GR_RAIE\n' : '';
  m.userData.grain = type;
  // grainP, grainN : place et normale d'origine d'une pièce fondue dans un lot (09_lots.js). Une géométrie qui n'a pas ces attributs donne w = 1 (valeur par défaut de WebGL)
  m.onBeforeCompile = (sh, r) => {
    if (avant) avant.call(m, sh, r);
    Object.assign(sh.uniforms, { grainK: GRAIN_K, grainA: { value: new THREE.Vector4(g.c, g.r, g.h, g.p) }, grainE: { value: new THREE.Vector3(...g.e) } });
    sh.vertexShader = def + sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain; attribute vec4 grainP;\n#ifdef GR_TOUR\nvarying vec3 vGrainN; attribute vec4 grainN;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = grainP.w > 0.5 ? position : grainP.xyz;\n#ifdef GR_TOUR\nvGrainN = grainP.w > 0.5 ? normal : grainN.xyz;\n#endif');
    sh.fragmentShader = def + sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGrain; uniform float grainK; uniform vec4 grainA; uniform vec3 grainE;
      #ifdef GR_TOUR
        varying vec3 vGrainN;
      #endif
      float grH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float grN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(grH(i), grH(i + vec3(1,0,0)), f.x), mix(grH(i + vec3(0,1,0)), grH(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(grH(i + vec3(0,0,1)), grH(i + vec3(1,0,1)), f.x), mix(grH(i + vec3(0,1,1)), grH(i + vec3(1,1,1)), f.x), f.y), f.z); }
      vec3 grPerturbe(vec3 n, float h) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, n), b = cross(n, sx);
        float det = dot(sx, a); return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      #ifdef GR_TOUR
        float grR = max(length(vGrain.xy), 1e-3); vec3 grNo = normalize(vGrainN);
        // normale ramenée dans le plan méridien (les facettes d'un cylindre la font pencher de quelques degrés : u resterait lié à θ)
        vec2 grM = normalize(vec2(dot(grNo.xy, vGrain.xy) / grR, grNo.z) + 1e-6);
        float grU = grR * grM.y - vGrain.z * grM.x, grDu = fwidth(grU);                                    // abscisse le long du profil (mm)
        float grRev = 1.0 - smoothstep(0.2, 0.45, abs(grNo.y * vGrain.x - grNo.x * vGrain.y) / grR);     // normale dans un plan méridien
        float grLent = grRev * ((grN(vec3(grU / grainE.x, 0.5, 0.5)) - 0.5) * 0.6 * (1.0 - smoothstep(0.2, 0.6, grDu / grainE.x))
                              + (grN(vec3(grU / grainE.y, 7.5, 1.5)) - 0.5) * 0.4 * (1.0 - smoothstep(0.2, 0.6, grDu / grainE.y)));
        float grNet = grRev * (1.0 - smoothstep(0.15, 0.45, grDu / grainA.w));
      #elif defined(GR_RAIE)
        float grU = mix(vGrain.z, length(vGrain.xy), grainE.x) / grainA.w;                                 // numéro de couche
        float grNet = 1.0 - smoothstep(0.08, 0.3, fwidth(grU));
        float grLent = grNet * (grN(vec3(floor(grU) * 7.31, 3.5, 0.5)) - 0.5);                             // chaque tôle, chaque spire a sa teinte
      #else
        vec3 grP = vGrain * grainE;
        float grLent = grN(grP / 47.0) * 0.65 + grN(grP / 13.0 + 7.3) * 0.35 - 0.5;
        float grNet = 1.0 - smoothstep(0.25, 0.8, length(fwidth(grP)) / grainA.w);
      #endif
      diffuseColor.rgb *= 1.0 + grainK * grainA.x * grLent;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      #ifdef GR_TOUR
        roughnessFactor = clamp(roughnessFactor + grainK * grainA.y * (grLent + 0.3 * (grRev - grNet)), 0.04, 1.0);   // sillons trop fins : rugosité
      #elif defined(GR_RAIE)
        roughnessFactor = clamp(roughnessFactor + grainK * grainA.y * (grLent + 0.5 * (1.0 - grNet)), 0.04, 1.0);   // couches trop fines : rugosité
      #else
        roughnessFactor = clamp(roughnessFactor + grainK * grainA.y * (grLent + grNet * (grN(grP / 1.3) - 0.5)), 0.04, 1.0);
      #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef GR_TOUR
        float grF = fract(grU / grainA.w) * 2.0 - 1.0, grRelief = grainK * grainA.z * grNet * grF * grF;          // sillon parabolique du bec
      #elif defined(GR_RAIE)
        float grF = abs(fract(grU) * 2.0 - 1.0), grRelief = grainK * grainA.z * grNet * (1.0 - pow(grF, grainE.y));   // dos rond du fil, ou tôle plate à joint fin
      #else
        float grRelief = grainK * grainA.z * grNet * grN(grP / grainA.w);
      #endif
      normal = grPerturbe(normal, grRelief);`)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
      #ifdef CLEARCOAT
        clearcoatNormal = grPerturbe(clearcoatNormal, grRelief * 0.8);
      #endif`);
  };
  m.customProgramCacheKey = () => cle;
}
// Matières des modèles réalistes qui portent des micro-défauts
const GLB_GRAIN = { jaune_fanuc: 'peinture', noir_marquage: 'peinture', noir_moteur: 'peinture', noir_mat: 'peinture', gris_fonte: 'fonte' };
// Marquage peint (matériau « decal|texte|couleur|largeur x hauteur ») : texte blanc sur fond transparent, teinté par la couleur du matériau.
// La texture a les proportions du rectangle du marquage (ses coordonnées de texture couvrent ce rectangle) ; bords transparents.
// « @plaque:<robot> » : la case de ce robot dans la texture des plaques constructeur ; « @danger » : le triangle « attention » (10_halle.js).
function glbDecal(mat, name) {
  const [, text, hex, dims] = name.split('|'), [w, h] = (dims || '150x33').split('x').map(Number), H = text === '@orifices' || text.startsWith('@plaque') ? 320 : 160, W = Math.round(H * w / h);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  if (text[0] === '@') {
    const m = 3;                                       // marge transparente : les grandes faces de CAO débordent du rectangle et répètent le bord
    if (text === '@danger') x.drawImage(signTex('warn').image, m, m, W - 2 * m, H - 2 * m);
    else if (text === '@plaque:r6') plaqueLR(x, m, m, W - 2 * m, H - 2 * m);
    else if (text === '@orifices') orificesLR(x, W / 50);
    else { x.save(); x.translate(m, m); x.scale((W - 2 * m) / 512, (H - 2 * m) / 256); dessinPlaque(x, text.split(':')[1]); x.restore(); }
    glbDecalMat(mat, c, hex);
    if (text !== '@danger' && text !== '@orifices') Object.assign(mat, { metalness: 0.45, roughness: 0.34 });
    return;
  }
  const logo = text === 'FANUC', fam = logo ? '"Arial Black","Segoe UI Black",Arial,sans-serif' : '"Segoe UI",Arial,sans-serif', wt = logo ? 900 : 700;
  let fs = H * (logo ? 0.86 : 0.74); x.font = `${wt} ${fs}px ${fam}`; const tw = x.measureText(text).width; fs = Math.min(fs, fs * W * 0.94 / tw);
  x.font = `${wt} ${fs}px ${fam}`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  // bord fondu sur trois points, coupé net au seuil d'opacité 0,5 : tracé lisse à toute distance, sans marches (C. Green, « Improved Alpha-Tested Magnification », SIGGRAPH 2007)
  x.filter = `blur(${1.3 * (c.phK || 1)}px)`;
  if (logo) { x.save(); x.translate(W / 2, H / 2 + fs * 0.04); x.transform(1, 0, -0.06, 1, 0, 0); x.fillText(text, 0, 0); x.restore(); }   // logotype : capitales grasses, à peine penchées
  else x.fillText(text, W / 2, H / 2 + fs * 0.05);
  glbDecalMat(mat, c, hex);
}
// Étiquette du LR Mate 200iD ([FANUC-LR] p. p-2 et son tableau 1 : modèle, TYPE, masse), dans le rectangle X, Y, W, H. Numéro et date frappés : FICTIFS (le manuel ne les donne pas).
function plaqueLR(x, X, Y, W, H) {
  const u = H / 85, t = (s, a, b, f, al = 'left') => { x.font = f; x.textAlign = al; x.fillText(s, X + a * u, Y + b * u); }, F = 'Arial, Helvetica, sans-serif', L = W / u;
  x.fillStyle = '#DADDE0'; x.fillRect(X, Y, W, H); x.strokeStyle = x.fillStyle = '#121416'; x.lineWidth = 1.4 * u; x.strokeRect(X + 2 * u, Y + 2 * u, W - 4 * u, H - 4 * u); x.textBaseline = 'alphabetic';
  t('FANUC Robot LR Mate 200iD', L / 2, 18, `700 ${14 * u}px ${F}`, 'center');
  const f = `600 ${12 * u}px ${F}`; t('TYPE', 13, 37, f); t('A05B-1142-B201', 62, 37, f); t('NO.', 13, 51, f); t('DATE', 13, 65, f); t('WEIGHT', L - 58, 51, f); t('25 kg', L - 50, 65, f);
  x.lineWidth = 0.5 * u; [[58, 40, 74], [58, 54, 58]].forEach(([a, b, l]) => x.strokeRect(X + a * u, Y + (b + 0.5) * u, l * u, 11.5 * u));
  const g = `600 ${10 * u}px "Courier New", monospace`; t('R21 604 118', 61, 50, g); t('2021.06', 61, 64, g);
  t('FANUC CORPORATION', 11, 79, `900 ${9.5 * u}px "Arial Black", ${F}`); t('MADE IN JAPAN', L - 12, 78, `700 ${6 * u}px ${F}`, 'right');
}
// Désignations des orifices d'air de l'avant-bras ([FANUC-LR] fig. 5.1 (b)) : deux cartouches à coins ronds, « 3A 2A 1A » et « AIR1 3B 2B 1B ». k : points par millimètre ; décalque de 50 × 40 centré en (−2, 15)
function orificesLR(x, k) {
  const px = v => (v + 27) * k, py = v => (35 - v) * k, s = 145 / 180, X = d => 46.3 + d * s;
  x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 0.55 * k; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${3.3 * k}px Arial, Helvetica, sans-serif`;
  [[29.4, 41, [['3A', -76], ['2A', -60], ['1A', -44]]], [0.6, 58.5, [['AIR1', -84], ['3B', -68], ['2B', -52], ['1B', -36]]]].forEach(([y, l, T]) => {
    const a = px(X(-60) - l * s / 2), b = py(y + 3.2), w = l * s * k, h = 6.4 * k, r = 1.6 * k;
    x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); x.stroke();
    T.forEach(([n, d]) => x.fillText(n, px(X(d)), py(y) + 0.1 * k));
  });
}
function glbDecalMat(mat, c, hex) {
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = (T.caps && T.caps.maxAniso) || 1; t.encoding = THREE.sRGBEncoding;   // v vers le bas : convention glTF
  Object.assign(mat, { map: t, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: 0.45 });
  mat.color.copy(col(hex || '#111111')); mat.userData.carter = true;
}
// Finition des matières des modèles réalistes (peinture des FANUC, aciers, caoutchouc) : réglée à l'œil sur des captures (voir README)
const GLB_FINI = {
  jaune_fanuc: { c: '#F2B400', r: 0.4, cc: 0.45, ccr: 0.12, env: 0.75 },             // jaune FANUC : vernis assez tendu, reflets de la halle modérés
  noir_marquage: { c: '#131415', r: 0.42, cc: 0.3, ccr: 0.12, env: 0.45 },          // lettrage en relief du LR Mate, peint en noir sous le même vernis ; reflets baissés : il doit rester noir dans le studio de l'inspecteur
  // Peaux intérieures des carters (site) : aluminium brut de fonderie, clair et mat ; résine du capot, grise (teinte déduite, FANUC ne la donne pas)
  fonte_brute: { c: '#929495', r: 0.66, m: 0.35 }, resine_brute: { c: '#6E7073', r: 0.6 },
  noir_mat: { c: '#26282B', r: 0.64 },                                              // joints et panneaux noirs des carters : une peinture mate, pas un trou
};
const GLB_PEAU = new Set(['fonte_brute', 'resine_brute']);
function glbFinish(mat) {
  if (GLB_PEAU.has(mat.name)) mat.userData.peau = mat.userData.appoint = true;
  const f = GLB_FINI[mat.name]; if (!f) return;
  if (f.c) mat.color.copy(col(f.c));
  if (f.r !== undefined) mat.roughness = f.r; if (f.m !== undefined) mat.metalness = f.m;
  if (f.cc !== undefined) mat.clearcoat = f.cc; if (f.ccr !== undefined) mat.clearcoatRoughness = f.ccr;
  if (f.env !== undefined) mat.envMapIntensity = f.env;
}
// Lit les GLB arrivés (DON.tampons, couche de données) et rend les modèles connus. Appelé par init3D, puis par chaque pièce demandée.
// n : nombre de fichiers à lire au plus (donDecoder en lit un à la fois, la main rendue entre deux).
function glbInit(n = Infinity) {
  if (!GLB.nodes) GLB.nodes = {};
  while (DON.tampons.length && n-- > 0) { const t = DON.tampons.shift(); glbLire(t.d, t.nom, t.f.url ? donUrl(t.nom) : location.href); }
  return GLB.nodes;
}
// Groupe d'un modèle (« hd », « detail ») ; s'il manque mais qu'un fichier pas encore lu le promet, la construction en cours le note.
// parent : là où la pièce sera posée. Sous un groupe caché (ecorcheSeul : organes que seul l'écorché montre), elle n'est pas attendue
// pour afficher le robot (son fichier du niveau « atelier », s'il manque : GLB.caches, la tâche de fond le lira) ; sinon son groupe est
// noté (GLB.vus) et, s'il manque, son fichier du niveau « atelier » aussi (GLB.attendus).
function glbGroupe(mod, grp, parent) {
  const nd = orgNoeud(mod), cle = nd + '/' + grp, L = (glbInit()[nd] || {})[grp], k = L ? null : donAttendu(cle);
  let vu = !!GLB.vus; for (let o = parent; vu && o; o = o.parent) vu = o.visible;
  if (vu) GLB.vus.add(cle);
  if (GLB.dem) GLB.dem.add(cle);
  if (k) { GLB.manque = true; if (GLB.tard) GLB.tard.add(k); if (GLB.vus && DONNEES.fichiers[k].niveau === 'atelier') (vu ? GLB.attendus : GLB.caches).add(k); }
  return L || [];
}
// Exécute « faire » (la construction d'un robot, dans l'atelier ou dans l'inspecteur) en notant ce qu'elle demande : rend { dem : les groupes
// demandés, tard : les fichiers pas encore lus qui en promettent un }. C'est de là que la couche de données sait quels organes lire pour quel
// robot (09_donnees.js : donEcorche, donInspecteur), sans table à tenir.
// Des organes internes de ce robot ne sont pas encore lus (site) : il sera reconstruit avec eux avant que son écorché s'ouvre (robotComplet). Ce que
// l'écorché est seul à montrer (faisceau, brides) attend cette construction-là : la première image n'a pas à le calculer.
const ecorcheTard = () => !!GLB.tard && [...GLB.tard].some(k => DONNEES.fichiers[k].niveau === 'interieur');
function glbSuivi(faire) {
  const d0 = GLB.dem, t0 = GLB.tard, d = GLB.dem = new Set(), t = GLB.tard = new Set();
  try { faire(); } finally { GLB.dem = d0; GLB.tard = t0; }
  return { dem: [...d], tard: [...t] };
}
// Un GLB : matières (une seule par contenu, d'un fichier à l'autre : le site coupe un organe en deux fichiers qui partagent son atlas),
// géométries dans le cache GEO, nœuds rangés par modèle et par groupe. { J, bin } : le GLB déplié par decGlb (09_decodage.js) ; base : URL d'où
// résoudre les images à part.
function glbLire({ J, bin }, nom, base) {
  const S = { J, bin, nom, base };
  // Normales et occlusion partagent une vue entrelacée de quatre nombres (nx, ny, nz, ao ; int16 sur une machine forte, int8 ailleurs) : un seul tampon WebGL pour les deux attributs
  const ib = new Map(), NC = { SCALAR: 1, VEC2: 2, VEC3: 3 };
  const acc = i => {
    const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = NC[a.type];
    if (a.componentType === 5120 || a.componentType === 5122) {
      const C = a.componentType === 5120 ? Int8Array : Int16Array;
      if (!ib.has(a.bufferView)) ib.set(a.bufferView, new THREE.InterleavedBuffer(new C(bin, v.byteOffset || 0, a.count * 4), 4));
      return new THREE.InterleavedBufferAttribute(ib.get(a.bufferView), n, (a.byteOffset || 0) / C.BYTES_PER_ELEMENT, true);
    }
    const o = (v.byteOffset || 0) + (a.byteOffset || 0), A = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
    return new THREE.BufferAttribute(new A(bin, o, a.count * n), n, !!a.normalized);       // coordonnées de l'atlas : uint16 normalisés
  };
  const mats = J.materials.map(m => {
    const cle = JSON.stringify(m, (k, v) => (k === 'normalTexture' || k === 'occlusionTexture') && v ? glbTexCle(S, v.index).cle : v);
    if (GLB.matCle.has(cle)) return GLB.matCle.get(cle);
    const p = m.pbrMetallicRoughness || {}, c = p.baseColorFactor || [1, 1, 1, 1], cc = (m.extensions || {}).KHR_materials_clearcoat, name = m.name.replace(/#\d+$/, '');   // suffixe de doublon seul : les décalques portent une couleur « #rrggbb »
    const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c[0], c[1], c[2]), metalness: p.metallicFactor ?? 1, roughness: p.roughnessFactor ?? 1,
      clearcoat: cc ? cc.clearcoatFactor || 0 : 0, clearcoatRoughness: cc ? cc.clearcoatRoughnessFactor || 0 : 0 });       // couleurs glTF : déjà linéaires
    mat.name = name; mat.userData.glb = true; mat.userData.carter = name.endsWith('|carter') || GLB_CARTER.has(name);
    if (name.startsWith('decal|')) glbDecal(mat, name);                                                     // marquage peint (« FANUC », désignation)
    glbFinish(mat);
    // cartes cuites : arêtes arrondies (aussi sous le vernis) et occlusion fine. Repère tangent par dérivées d'écran ; v vers le bas
    // (convention glTF) : la pente en y change de signe, comme dans GLTFLoader.
    if (m.normalTexture) {
      mat.normalMap = glbTex(S, m.normalTexture.index, '#8080ff'); mat.normalScale.set(1, -1);
      if (mat.clearcoat > 0) { mat.clearcoatNormalMap = mat.normalMap; mat.clearcoatNormalScale.set(1, -1); }
    }
    const u = m.occlusionTexture && USURE[usureDe(name)];
    if (u) GLB_US.set(mat, { t: glbTex(S, m.occlusionTexture.index, '#ffffff'), a: new THREE.Vector4(u.a, u.ar, u.c, u.cr), b: new THREE.Vector4(...u.p, u.o) });
    if (c[3] < 1) { mat.userData.o0 = c[3]; mat.transparent = true; mat.opacity = c[3]; mat.depthWrite = false; }
    const d = mat.clone(); d.userData = Object.assign({}, mat.userData); GLB.dim.set(mat, d); if (u) GLB_US.set(d, GLB_US.get(mat));
    glbAO(mat); glbAO(d);                                                                                     // double atténué : projecteur des leçons
    if (GLB_GRAIN[name]) { grainer(mat, GLB_GRAIN[name]); grainer(d, GLB_GRAIN[name]); }
    GLB.matCle.set(cle, mat); GLB.mats.push(mat);
    if (T.envR) { robotEnvMat(mat); robotEnvMat(d); }                                                         // arrivée tardive (site, à la demande) : reflets des robots
    return mat;
  });
  const noeuds = {};
  J.scenes[0].nodes.forEach(r => {
    const N = J.nodes[r], o = GLB.nodes[N.name] || (GLB.nodes[N.name] = {}); noeuds[N.name] = {};
    if (N.extras && N.extras.roles) (GLB.roles || (GLB.roles = {}))[N.name] = N.extras.roles;        // rôle de chaque pièce des organes (fiches de l'inspecteur)
    (N.children || []).forEach(c => { const n = J.nodes[c]; o[n.name] = noeuds[N.name][n.name] = J.meshes[n.mesh].primitives.map((p, k) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', acc(p.attributes.POSITION)); g.setAttribute('normal', acc(p.attributes.NORMAL)); g.setIndex(acc(p.indices));
      g.setAttribute('ao', p.attributes._AO !== undefined ? acc(p.attributes._AO) : new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
      if (p.attributes.TEXCOORD_0 !== undefined) g.setAttribute('uv', acc(p.attributes.TEXCOORD_0));
      g.boundingSphere = new THREE.Sphere(V3(...p.sphere.slice(0, 3)), p.sphere[3]); GEO.set(`glb|${N.name}|${n.name}|${p.material}|${k}`, g);      // dans le cache : jamais libérées par releaseBody (k : une matière peut avoir plusieurs primitives)
      return { g, m: mats[p.material], pieces: p.extras && p.extras.pieces };
    }); });
  });
  // état de surface (ORG_GRAIN) : seulement les matières des organes que ne partage aucun autre modèle du fichier
  const parNoeud = k => new Set(Object.values(noeuds[k] || {}).flatMap(L => L.map(e => e.m))), organes = new Set(), autres = new Set();
  const sansTour = new Set();
  Object.keys(noeuds).forEach(k => parNoeud(k).forEach(m => { (ORG_NOEUDS.has(orgFam(k)) ? organes : autres).add(m); if (ORG_SANS_TOUR.has(orgFam(k))) sansTour.add(m); }));
  organes.forEach(m => { const t = ORG_GRAIN[m.name.replace(/\|carter$/, '')]; if (autres.has(m)) return; if (!m.userData.fini) { m.userData.fini = true; orgFinish(m); orgFinish(GLB.dim.get(m)); }
    if (t && !m.userData.grain && !((GRAIN[t].tour || GRAIN[t].raie === 'r') && sansTour.has(m))) { grainer(m, t); grainer(GLB.dim.get(m), t); } });
}
// Une pièce d'un modèle (géométries et matériaux partagés) ; le fantôme (kit non « vivant ») prend le matériau du fantôme
function glbPiece(K, M, mod, nom, parent) {
  const g = new THREE.Group(), L = glbGroupe(mod, nom, parent);
  if (K.insp) L.forEach(e => inspPieces(e, mod, nom, g)); else L.forEach(({ g: geom, m }) => g.add(new THREE.Mesh(geom, K.live ? m : M.shell)));      // inspecteur : une maille par pièce
  if (COUPE[mod]) g.userData.coupe = 'cao';                                 // carter de robot : coupé dans l'écorché (09_coupe.js)
  if (parent) parent.add(g); return g;
}
// ---------- Écorché vivant : lois d'engrènement (angles en degrés) ----------
// Les vrais rapports (Harmonic Drive ≈ 100, RV ≈ 120) donneraient plusieurs tours par image : la roue semblerait reculer ou s'arrêter. Les rapports
// affichés sont donc plafonnés pour qu'à la vitesse maximale de DYN, et à 30 images/s, rien ne tourne de plus d'un quart de tour par image
// (docs/INTERIEURS.md). Entre pièces en prise, en revanche, les rapports des dents sont exacts.
// @ecorche
const ECO = { img: 30, tour: 90, k: 8, zs: 34, zp: 30, zc: 13, zr: 28, poulies: 16 / 35, vis: 2.5, pas: 20 };      // pas : THK BNS 2020 ; poulies : courroie de l'axe 6 du LR Mate
const ecoRapport = vmax => Math.max(1, Math.min(ECO.k, Math.floor(ECO.tour * ECO.img / vmax)));      // moteur / articulation
// Rapport montré sur l'axe i : celui du réducteur modélisé (red, clé de ORG) dans l'inspecteur, dont les fiches le disent ; plafonné dans l'écorché. Poulies, renvois et moteurs déportés le
// prennent ici, comme les réducteurs (ecoOrgane, meca.js) : les pièces d'une même chaîne restent en prise.
const ecoK = (K, i, red) => K.insp ? mecaP(red).N : ecoRapport(DYN[K.id].vmax[i]);
// RV : entrée et sortie de même sens ; « roue » = roue du 1er étage dans le repère du porte-satellites (soleil 34 dents, roue 30)
const ecoRV = (q, k) => ({ entree: k * q, sortie: q, roue: -(ECO.zs / ECO.zp) * (k - 1) * q });
// Poignet du 6 axes (poignet6R) : moteur 6 → renvoi conique 1:1 → arbre transversal → courroie 16/35 → arbre de l'axe 5 et roue conique de 28 dents → pignon de
// sortie de 13 dents (porté par le poignet), qui entraîne le générateur d'onde. Quand l'axe 5 tourne seul, la roue roule autour de son pignon : le moteur 6 doit
// tourner pour que la bride reste posée. ecoPoignetR : générateur d'onde / moteur, l'axe 5 arrêté (35/16 × 13/28 ≈ 0,98).
const ecoPoignetR = ECO.zr / ECO.zc * ECO.poulies;
const ecoPoignet = (q5, q6, km) => { const sortie = -ecoPoignetR * km * q6, roue = q5 - ECO.zc / ECO.zr * sortie, arbre = roue / ECO.poulies;
  return { moteur: arbre, arbre, roue, sortie }; };
const ecoPoignetK = (v5, v6) => Math.max(1, Math.min(ECO.k, Math.floor((ECO.tour * ECO.img - v5 / ECO.poulies) / v6)));
// Vis à billes cannelée du SCARA : l'écrou de cannelure tourne comme la tige (1:1), l'écrou de vis ajoute la montée (kv degrés par mm), poulies 16 → 40
const ecoVisK = (v3, v4) => Math.min(360 / ECO.pas, (ECO.tour * ECO.img / ECO.vis - v4) / v3);
const ecoVis = (d3, q4, kv) => ({ cannelure: q4, vis: q4 + kv * d3, mot4: ECO.vis * q4, mot3: ECO.vis * (q4 + kv * d3) });
// @fin-ecorche
// Maillages d'un groupe d'organe, un par pièce (tampons partagés, seule la plage d'indices change) : [{ m, base: nom sans son numéro }]
function ecoPieces(mod, grp, parent, garder) {
  const out = [];
  glbGroupe(mod, grp, parent).forEach(e => (e.pieces || []).forEach(([nom, a, n]) => {
    const base = nom.replace(/_\d+$/, ''); if (garder && !garder(base)) return;
    const m = new THREE.Mesh(geo(`piece|${e.g.uuid}|${a}`, () => {
      const g = new THREE.BufferGeometry(), P = e.g.attributes.position, I = e.g.index.array, b = new THREE.Box3(), v = new THREE.Vector3();
      g.setIndex(e.g.index); for (const k in e.g.attributes) g.setAttribute(k, e.g.attributes[k]); g.setDrawRange(a, n);
      for (let i = a; i < a + n; i++) b.expandByPoint(v.fromBufferAttribute(P, I[i]));
      g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return g;
    }), e.m);
    parent.add(m); out.push({ m, base });
  }));
  return out;
}
// Axe de l'articulation i dans le repère du robot, à la posture zéro
const ecoAxe = (id, i) => id === 'delta' ? V3(-DELTA_U[i][1], DELTA_U[i][0], 0) : V3(...{ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[id === 'r6' ? 'zyyxyx'[i] : 'z']);
// Pièces mobiles d'un organe de l'atelier. s : sens de l'axe de l'organe par rapport à l'axe articulaire (+1 s'ils sont perpendiculaires : renvoi d'angle).
// Harmonic Drive : générateur d'onde en sens inverse de la sortie. RV (Delta) : même sens. Axe 6 du 6 axes : train du poignet (ecoPoignet).
// inv : l'organe est porté par le segment mené (moteur et couronne dans le bras 2 du SCARA, bride de sortie vissée au bras 1) : vus de leur porteur, la sortie et l'entrée tournent à l'envers.
// Un nombre : rapport (signé) de l'étage d'engrenages entre la sortie de l'organe et l'articulation (axe 4 du LR Mate) ; le moteur est ralenti d'autant pour rester lisible.
function ecoOrgane(K, key, i, g, inner, rot, inv) {
  const e = typeof inv === 'number' ? inv : inv ? -1 : 1;
  const z = V3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).dot(ecoAxe(K.id, i)), s = (Math.abs(z) > 0.5 ? Math.sign(z) : 1) * e;
  const fam = orgFam(key), P = mecaP(key), KD = mecaKind(key);
  const V = DYN[K.id].vmax, rv = K.id === 'delta', poignet = K.id === 'r6' && i === 5, k = poignet ? ecoPoignetK(V[4], V[5]) : ecoRapport(V[i] * Math.abs(e));
  const entree = poignet ? q => s * ecoPoignet(q[4], q[5], k)[fam === 'servo' ? 'moteur' : 'sortie'] * DEG : q => s * (rv ? k : -k) * q[i] * DEG, sortie = q => s * q[i] * DEG;
  // Pièce souple : anneau ovalisé par l'onde, dont la matière suit la sortie ; sa géométrie propre est créée à la première image d'écorché, puis déformée sur place
  const souple = (m, c, base, nom) => { let F = null; K.spin.push({ nom, o: m, lourd: true, maj: q => { if (!F) F = mecaFlex(m, [], c, P.rn[base], P); mecaDeform(F, m.geometry, sortie(q), entree(q)); } }); };
  if (fam === 'servo') K.spin.push({ nom: 'servo.rotor', o: rot, f: entree });
  else if (fam === 'fha') {
    // actionneur creux : sa bride de sortie suit le segment mené, l'arbre creux (rotor, came, disque du codeur) tourne à la vitesse du moteur. La flexspline est une seule pièce :
    // sa denture, rangée avec le rotor, et sa jupe, rangée avec la bride, en sont tirées et suivent la sortie ensemble, comme la bague extérieure du roulement souple
    const mou = b => ['flex', 'cone', 'ring'].includes(KD[b]), rotor = g.userData.rotor;
    [['tourne', rot], ['rotor', rotor]].forEach(([grp, o]) => { ecoPieces(key, grp, o, b => !mou(b)); ecoPieces(key, grp, inner, mou).forEach(({ m, base }) => souple(m, KD[base], base, KD[base] === 'ring' ? 'fha.bague_souple' : 'fha.flexspline')); });
    K.spin.push({ nom: 'fha.sortie', o: rot, f: sortie }, { nom: 'fha.rotor', o: rotor, f: entree });
  } else if (fam === 'hd') {
    // générateur d'onde : came, bague intérieure et moyeu tournent avec l'entrée ; la bague extérieure du roulement souple, frettée dans la flexspline,
    // prend l'ellipse mais sa matière suit la sortie (anneau souple, meca.js)
    // Les jeux de composants et les CSF mini rangent la flexspline (et la bride de sortie) dans le groupe mobile de l'inspecteur : elles en sont tirées ici,
    // déformées et menées par la sortie, pas par l'entrée
    const mene = b => ['flex', 'cone', 'out'].includes(KD[b]);
    ecoPieces(key, 'tourne', rot, b => KD[b] !== 'ring' && !mene(b));
    K.spin.push({ nom: 'hd.onde', o: rot, f: entree });
    ecoPieces(key, 'tourne', inner, b => KD[b] === 'ring').forEach(({ m, base }) => souple(m, 'ring', base, 'hd.bague_souple'));
    ecoPieces(key, 'fixe', inner).concat(ecoPieces(key, 'tourne', inner, mene)).forEach(({ m, base }) => {
      const c = KD[base]; if (!c) return;
      if (c === 'flex' || c === 'cone') souple(m, c, base, 'hd.flexspline');      // denture elliptique, jupe conique
      else K.spin.push({ nom: c === 'out' ? 'hd.sortie' : 'hd.rouleaux', o: m, f: c === 'out' ? sortie : q => sortie(q) / 2 });
    });
  } else if (fam === 'bloc') {
    // Bloc ABB (Delta) : deux étages d'engrenages droits, chaque arbre sur son propre axe (MECA.bloc.piv, repère de l'organe). Rapports vrais, et non ecoRapport :
    // trois arbres engrènent, et seuls les rapports vrais gardent les dentures en prise à chaque image. Deux engrènements extérieurs : le moteur tourne dans le sens
    // de la sortie (N fois plus vite), l'arbre intermédiaire en sens inverse (Z4 / Z3 fois plus vite). Les pièces retirées (engrenages, rotor, frein) ne se
    // montrent que dans l'écorché, où le carter est coupé.
    const B = MECA.bloc, A = { out: sortie, half: q => sortie(q) / 2, in: q => sortie(q) * B.N, inter: q => -sortie(q) * B.Z4 / B.Z3, interhalf: q => -sortie(q) * B.Z4 / B.Z3 / 2 };
    // Le corps du moteur passe en verre aussi : son stator, ses bobines et l'électroaimant du frein, fixes, se montrent avec le rotor.
    const pieces = ecoPieces(key, 'fixe', inner).concat(ecoPieces(key, 'detail', ecorcheSeul(K, i, inner), b => !!A[KD[b]] || /^(moteur_(stator|bobinage)|frein_(armature|electroaimant)|capteur_stator)$/.test(b)));
    pieces.forEach(({ m, base }) => {
      if (/^(carter|couvercle)$/.test(base)) m.userData.coupe = 'alu'; else if (/^(vis|rondelles|bouchons|joint)/.test(base)) m.userData.coupe = 'pose';      // écorché en coupe (09_coupe.js) : le train d'engrenages reste entier
      const c = KD[base], f = A[c]; if (!f) return;
      const [cx, cy] = B.piv[c === 'interhalf' ? 'inter' : c === 'half' ? 'out' : c];
      K.spin.push({ nom: 'bloc.' + c, o: m, maj: q => { const a = f(q), ca = Math.cos(a), sa = Math.sin(a); m.rotation.z = a; m.position.set(cx - (ca * cx - sa * cy), cy - (sa * cx + ca * cy), 0); } });
    });
  } else {
    const roue = q => s * ecoRV(q[i], k).roue * DEG;
    const pieces = ecoPieces(key, 'fixe', inner).concat(ecoPieces(key, 'detail', ecorcheSeul(K, i, inner), b => ['in', 'out', 'crank', 'disc'].includes(KD[b])));
    pieces.forEach(({ m, base }) => {
      const c = KD[base], p = m.geometry.boundingBox.getCenter(V3());
      if (c === 'in') K.spin.push({ nom: 'rv.entree', o: m, f: entree });
      else if (c === 'out') K.spin.push({ nom: 'rv.sortie', o: m, f: sortie });
      else if (c === 'crank') {                            // tourne sur son vilebrequin (3 à 120°, rayon rc), qui orbite avec la sortie
        const t = Math.round(Math.atan2(p.y, p.x) / (2 * Math.PI / 3)) * 2 * Math.PI / 3, cx = P.rc * Math.cos(t), cy = P.rc * Math.sin(t);
        K.spin.push({ nom: base === 'roue_1er_etage' ? 'rv.roue' : 'rv.vilebrequin', o: m, maj: q => {
          const o = sortie(q), a = o + roue(q), co = Math.cos(o), so = Math.sin(o), ca = Math.cos(a), sa = Math.sin(a);
          m.rotation.z = a; m.position.set(co * cx - so * cy - (ca * cx - sa * cy), so * cx + co * cy - (sa * cx + ca * cy), 0);
        } });
      } else if (c === 'disc') {                           // disques déphasés de 180° : orbite d'excentricité e, rotation avec la sortie
        const e = (p.z < 17 ? 1 : -1) * P.e;
        K.spin.push({ nom: 'rv.disque', o: m, maj: q => {
          const o = sortie(q), f = roue(q), tx = e * (Math.cos(f) - 1), ty = e * Math.sin(f);
          m.rotation.z = o; m.position.set(Math.cos(o) * tx - Math.sin(o) * ty, Math.sin(o) * tx + Math.cos(o) * ty, 0);
        } });
      }
    });
  }
}
// Courroie qui défile : repères posés le long du tracé de deux poulies (c1, r1) → (c2, r2), avancés de avance(q) mm dans le sens direct. Une seule maille
// instanciée, seules ses matrices changent. o : { n repères, e : écart au primitif (+ dehors), lg, ep, large, mat, plan(u, v) → point, axe : travers }
// Parcours de la ligne primitive d'une courroie ouverte sur deux poulies (centres c1, c2, rayons primitifs r1, r2) : abscisse s de 0 à L, dans l'ordre
// arc de la poulie 1, brin aller, arc de la poulie 2, brin retour. point(s) : [u, v, angle de la normale sortante] ; abscisse(u, v) : [s, écart à la ligne].
function courroieChemin(c1, r1, c2, r2) {
  const C = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]), b = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]), g = Math.acos((r1 - r2) / C), a1 = r1 * (2 * Math.PI - 2 * g), brin = C * Math.sin(g), L = a1 + 2 * brin + r2 * 2 * g;
  const bout = (c, r, t) => [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], tour = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const point = s => {
    if (s < a1) { const t = b + g + s / r1; return [...bout(c1, r1, t), t]; }
    if ((s -= a1) < brin || s >= brin + r2 * 2 * g) {
      const retour = s >= brin, t = retour ? b + g : b - g, f = retour ? (s - brin - r2 * 2 * g) / brin : s / brin, A = retour ? bout(c2, r2, t) : bout(c1, r1, t), B = retour ? bout(c1, r1, t) : bout(c2, r2, t);
      return [A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1]), t];
    }
    const t = b - g + (s - brin) / r2; return [...bout(c2, r2, t), t];
  };
  const abscisse = (u, v) => {
    for (const retour of [false, true]) {
      const t = retour ? b + g : b - g, A = retour ? bout(c2, r2, t) : bout(c1, r1, t), B = retour ? bout(c1, r1, t) : bout(c2, r2, t);
      const f = ((u - A[0]) * (B[0] - A[0]) + (v - A[1]) * (B[1] - A[1])) / (brin * brin), n = (u - A[0]) * Math.cos(t) + (v - A[1]) * Math.sin(t);
      if (f >= 0 && f <= 1 && Math.abs(n) < Math.min(r1, r2)) return [a1 + (retour ? brin + r2 * 2 * g : 0) + f * brin, n];
    }
    const t1 = tour(Math.atan2(v - c1[1], u - c1[0]) - b - g);
    if (t1 <= 2 * Math.PI - 2 * g) return [r1 * t1, Math.hypot(u - c1[0], v - c1[1]) - r1];
    return [a1 + brin + r2 * Math.min(tour(Math.atan2(v - c2[1], u - c2[0]) - b + g), 2 * g), Math.hypot(u - c2[0], v - c2[1]) - r2];
  };
  return { L, point, abscisse };
}
// Courroie modélisée (maille de l'organe, dents comprises) qui défile : chaque sommet garde son écart à la ligne primitive et sa cote z, son abscisse avance de avance(q).
// La courroie étant périodique, l'avance est ramenée à ± un demi-pas : l'image est la même et les sommets restent près de leur place. La maille (plan x-y, entre z0 et z1,
// de −dedans à +dehors de la ligne primitive) reçoit sa propre géométrie : celle de l'organe est partagée entre les scènes.
function courroieDefile(K, maille, c1, r1, c2, r2, o, avance) {
  const { L, point, abscisse } = courroieChemin(c1, r1, c2, r2), S = [];
  let P = maille.geometry.attributes.position, N = maille.geometry.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const x = P.array[3 * i], y = P.array[3 * i + 1], z = P.array[3 * i + 2];
    if (z < o.z0 || z > o.z1) continue;
    const [s, n] = abscisse(x, y);
    if (n < -o.dedans || n > o.dehors) continue;
    S.push(i, s, n, point(s)[2], N.array[3 * i], N.array[3 * i + 1]);
  }
  if (!S.length) return 0;
  if (!maille.userData.defile) { maille.geometry = maille.geometry.clone(); maille.userData.defile = true; P = maille.geometry.attributes.position; N = maille.geometry.attributes.normal; }
  let vu = 0;
  const maj = q => {
    const d = ((avance(q) + o.pas / 2) % o.pas + o.pas) % o.pas - o.pas / 2;
    if (Math.abs(d - vu) < 1e-6) return;
    vu = d;
    for (let k = 0; k < S.length; k += 6) {
      const i = S[k], [u, v, t] = point(((S[k + 1] + d) % L + L) % L), c = Math.cos(t), s = Math.sin(t), dc = Math.cos(t - S[k + 3]), ds = Math.sin(t - S[k + 3]);
      P.array[3 * i] = u + S[k + 2] * c; P.array[3 * i + 1] = v + S[k + 2] * s;
      N.array[3 * i] = dc * S[k + 4] - ds * S[k + 5]; N.array[3 * i + 1] = ds * S[k + 4] + dc * S[k + 5];
    }
    P.needsUpdate = true; N.needsUpdate = true;
  };
  K.spin.push({ maj });
  return S.length / 6;
}
// Désignation imprimée sur le dos d'une courroie (inspecteur) : un ruban collé au dos (e : écart à la ligne primitive ; z : milieu ; h : hauteur), porté par la maille de la courroie
// (il la suit dans l'éclaté). Le dessin se répète un nombre entier de fois sur la boucle, et avance avec elle. Texte : la désignation du catalogue, à l'encre claire (DÉDUIT).
function courroieMarque(K, maille, c1, r1, c2, r2, o, avance) {
  const { L, point } = courroieChemin(c1, r1, c2, r2), n = Math.ceil(L / 1.5), rep = Math.max(1, Math.round(L / 89)), P = [], N = [], U = [], I = [];
  for (let i = 0; i <= n; i++) {
    const s = i === n ? 0 : i * L / n, [u, v, t] = point(s), c = Math.cos(t), d = Math.sin(t);
    [-0.5, 0.5].forEach(k => { P.push(u + o.e * c, v + o.e * d, o.z + k * o.h); N.push(c, d, 0); U.push(rep * i / n, k + 0.5); });
    if (i < n) I.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingBox();
  const mat = pxTexMat('courroie-marque', 2048, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.fillStyle = '#C6C8C2'; x.textBaseline = 'middle'; x.font = '600 40px Inter, Arial, sans-serif';
    x.fillText('PowerGrip® GT®3', 60, h / 2); x.font = '500 36px Inter, Arial, sans-serif'; x.fillText('355-5MGT-09', 480, h / 2); x.fillText('71 T', 800, h / 2);
    const r = seeded(17); x.globalCompositeOperation = 'destination-out';                                                                       // encre usée : petits manques
    for (let i = 0; i < 1500; i++) { x.globalAlpha = 0.25 + 0.6 * r(); x.beginPath(); x.arc(r() * w, r() * h, 0.4 + 1.3 * r() * r(), 0, 7); x.fill(); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }, { transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'courroie-marque' });
  mat.map.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, mat), ip = maille.userData.ip; m.userData.decal = true; if (ip) m.userData.ip = { mod: ip.mod, grp: ip.grp, piece: 'courroie_marquage' }; maille.add(m);
  let vu = 0;
  K.spin.push({ maj: q => {
    const d = avance(q) / L % 1; if (Math.abs(d - vu) < 1e-6) return; vu = d;
    const A = g.attributes.uv.array; for (let i = 0; i <= n; i++) A[4 * i] = A[4 * i + 2] = rep * (i / n - d);
    g.attributes.uv.needsUpdate = g.attributes.position.needsUpdate = true;                                                                     // position : version relue par l'image photographique
  } });
}
function courroieVive(K, parent, c1, r1, c2, r2, o, avance) {
  const { L, point } = courroieChemin(c1, r1, c2, r2);
  // repères du dos (o.repere) : assez espacés pour avancer d'au plus un quart d'espacement par image à vitesse maximale (avance est linéaire en q)
  const V = DYN[K.id].vmax, nul = avance(V.map(() => 0)), pire = V.reduce((t, v, i) => t + Math.abs(avance(V.map((x, j) => i === j ? v / ECO.img : 0)) - nul), 0), n = o.repere ? Math.max(1, Math.floor(L / (4 * pire))) : o.n;
  const ep = o.repere ? Math.min(o.ep, 0.3) : o.ep, e = o.e - (o.ep - ep) / 2;                         // repère : un trait de peinture sur le dos, pas un bloc
  const marques = new THREE.InstancedMesh(o.repere ? geo('eco-marque', () => new THREE.BoxGeometry(1, 1, 1)) : cranG(), o.mat, n), m4 = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3(...o.axe).multiplyScalar(-o.large);      // (tangente, normale, −axe) : repère direct, faces dehors
  marques.frustumCulled = false; parent.add(fi(marques, 'courroie'));
  let vu = NaN;
  const maj = q => {
    const d = avance(q);
    if (Math.abs(d - vu) < 1e-6) return;
    vu = d;
    for (let k = 0; k < n; k++) {
      const [u, v, t] = point(((d + k * L / n) % L + L) % L), nu = Math.cos(t), nv = Math.sin(t);
      X.copy(o.plan(-nv, nu)).multiplyScalar(o.lg); Y.copy(o.plan(nu, nv)).multiplyScalar(ep);
      m4.makeBasis(X, Y, Z).setPosition(o.plan(u + e * nu, v + e * nv).add(o.origine)); marques.setMatrixAt(k, m4);
    }
    marques.instanceMatrix.needsUpdate = true;
  };
  maj([0, 0, 0, 0, 0, 0]); K.courroies.push({ marques, avance, L, repere: !!o.repere, rayon: (r1 + e) / r1 }); K.spin.push({ maj });
}
// Écorché vivant : tout ce qui tourne suit la posture affichée (appelé par syncScene seulement quand l'écorché est actif)
// budget (ms, donné par syncScene) : la première déformation d'une pièce souple (s.lourd : flexspline, bague du roulement souple) crée sa géométrie
// propre (mecaFlex), quelques dizaines de millisecondes par pièce avec les modèles du site, 0,25 s d'un coup pour les six réducteurs du 6 axes. Passé
// ce temps dans une image, les créations qui restent sont remises aux images suivantes (K._eq reste vide : on y revient).
function ecorcheAnime(K, q, budget = Infinity) {
  const prev = K._eq;
  if (prev && prev.length === q.length) {
    let same = true;
    for (let i = 0; i < q.length; i++) if (prev[i] !== q[i]) { same = false; break; }
    if (same) return;
  }
  const t0 = performance.now(); let reste = false;
  K.spin.forEach(s => {
    if (!s.maj) { s.o.rotation[s.axe || 'z'] = s.f ? s.f(q) : q[s.i] * DEG * s.k; return; }
    if (s.lourd && !s.fait) { if (performance.now() - t0 > budget) { reste = true; return; } s.fait = true; }
    s.maj(q);
  });
  K._eq = reste ? null : q.slice();
}
// Organe (servo, hd, rv) : son axe (z local, sortie vers +z) orienté selon dir, échelle s, posé en pos. Dans l'écorché, ses pièces suivent l'axe i
// (ou o.eco, pour un organe que l'inspecteur n'anime pas avec la règle simple). s : un nombre, ou [rayon, rayon, longueur] dans le repère de l'organe.
// bornier: false retire le boîtier de connexion du servomoteur. o.tourne(q) : angle (rad) de sa partie tournante, pour un organe mené autrement que
// par la règle de son axe (frein sur l'arbre d'un moteur à courroie) ; il n'est alors pas découpé pièce par pièce. o.detail : monte aussi son groupe « detail » hors
// inspecteur (organe dont le dessus se voit en vue normale, niveau « atelier » du site, et dont l'intérieur est lu à la première ouverture de l'écorché : piles4c).
// Cadre : le modèle d'un organe est ramené dans l'enveloppe pour laquelle les appels de organ() sont réglés. Harmonic Drive : r 34, z de −6 à 38 ;
// le CSF-20-30-2UH modélisé d'après le catalogue fait r 46,5 (collerette φ93), z de −15 (moyeu d'entrée) à 30,5 (face de sortie). Ses sommets restent
// en millimètres réels : la flexion de la flexspline (meca.js, MECA.hd.d) s'y applique telle quelle.
const ORG_CADRE = { hd: { r: 34 / 46.5, z: 44 / 45.5, dz: -6 + 15 * 44 / 45.5 } };
// Bride d'adaptation d'un βiS □60 au dos d'un CSF-20-30-2UH (DÉDUITE : FANUC ne dessine ni les moteurs des robots ni leur fixation). Bride du moteur : carrée 60 × 6,
// quatre trous φ 5,5 sur φ 70 à 45°, centrage φ 50 ([FANUC-BIS] B-65302EN/01, fig. 3 (d), p. 127 du PDF). Disque d'aluminium de rayon o.R et d'épaisseur o.eb (les 6,5 mm du
// moyeu d'entrée du réducteur, plus le recul du moteur, pour que son centrage et son joint d'arbre restent sous le moyeu) ; lamage φ 50 de 3,3 pour le centrage, alésage
// φ 30 pour le moyeu. Quatre vis M5 × 12 (ISO 4762, tête φ 8,5 × 5) traversent la bride du moteur depuis ses dégagements d'angle et se vissent dans la bride d'adaptation.
// o.portee : six passages φ 4,5 sur φ 101 (vis de la portée du fût du SR-3iA) ; o.meplat = [direction, distance] (repère du robot, robot à q = 0) : la bride est coupée à cette
// distance de l'axe (place d'une pièce voisine). Deux couches extrudées et percées, normales des parois refaites rondes. Repère du moteur
// (z : de la bride vers l'arrière) ; vue éclatée : la bride part avec le réducteur, les vis en arrière. Rend le groupe (repère du moteur).
function brideMoteur60(M, mj, o) {
  const br = new THREE.Group(); br.position.copy(mj.g.position); br.quaternion.copy(mj.g.quaternion); mj.g.parent.add(br);
  if (ecorcheTard()) return br;
  const bride = fi(new THREE.Group(), o.fiche), vm = fi(new THREE.Group(), o.ficheVis), a = 35 / Math.SQRT2, R = o.R, eb = o.eb;
  bride.userData.ex = [[0, 0, -1], ORG.hd20.L, 1]; vm.userData.ex = [[0, 0, 1], (ORG[mj.mod] || ORG.servo60).L + 40, 1]; br.add(bride, vm);
  const trous = [[a, a], [-a, a], [a, -a], [-a, -a]].map(([x, y]) => [x, y, 2.52]);
  if (o.portee) for (let n = 0; n < 6; n++) trous.push([50.5 * Math.cos((n * 60 + 15) * DEG), 50.5 * Math.sin((n * 60 + 15) * DEG), 2.25]);
  let mp = null;
  if (o.meplat) { br.updateWorldMatrix(true, false); const d = V3(...o.meplat[0]).transformDirection(new THREE.Matrix4().copy(br.matrixWorld).invert()); mp = [Math.atan2(d.y, d.x), Math.acos(o.meplat[1] / R)]; }
  const couche = (ri, z0, z1) => geo(`bride60|${R}|${ri}|${z0}|${z1}|${trous.length}|${mp ? mp.map(v => v.toFixed(4)).join(',') : ''}`, () => {
    const sh = new THREE.Shape(), C = [[0, 0, R, 1], [0, 0, ri, -1], ...trous.map(t => [...t, -1])];
    if (mp) { sh.absarc(0, 0, R, mp[0] + mp[1], mp[0] - mp[1] + 2 * Math.PI, false); sh.closePath(); } else sh.absarc(0, 0, R, 0, 2 * Math.PI, false);
    C.slice(1).forEach(([x, y, r]) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, 2 * Math.PI, true); sh.holes.push(p); });
    const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, z0), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) {
      if (Math.abs(N[i + 2]) > 0.5) continue;
      const c = C.find(c => Math.abs(Math.hypot(P[i] - c[0], P[i + 1] - c[1]) - c[2]) < 0.02);
      if (c) { N[i] = c[3] * (P[i] - c[0]) / c[2]; N[i + 1] = c[3] * (P[i + 1] - c[1]) / c[2]; N[i + 2] = 0; }
    }
    return g;
  });
  bride.add(new THREE.Mesh(couche(15, -eb, -3.3), M.alu), new THREE.Mesh(couche(25.05, -3.3, 0), M.alu));
  [[a, a], [-a, a], [a, -a], [-a, -a]].forEach(([x, y]) => {
    const t = pxVis(4.25, [x, y, 6], [0, 0, 1], M.metal); t.scale.z = 5 / (1.1 * 4.25);
    vm.add(t, at(cyl('z', 2.5, 11, M.metal, { f: 0.2 }), x, y, -5.5));      // tige : s'arrête au dos de la bride d'adaptation
  });
  return br;
}
function organ(K, M, key, parent, o) {
  const g = at(new THREE.Group(), ...o.pos), ech = new THREE.Group(), s = o.s || (ORG[key] || {}).s; Array.isArray(s) ? ech.scale.set(...s) : ech.scale.setScalar(s || 1); g.add(ech);
  const c = ORG_CADRE[key] || (ORG[key] || {}).cadre, inner = c ? new THREE.Group() : ech, fam = orgFam(key);      // cadre : organe type ramené à l'enveloppe d'avant
  if (c) { inner.scale.set(c.r, c.r, c.z); inner.position.z = c.dz; ech.add(inner); }
  g.quaternion.setFromUnitVectors(V3(0, 0, 1), V3(...o.dir)); if (o.roll) g.rotateZ(o.roll * DEG); parent.add(g);
  const i = o.eco ?? o.i, vif = K.live && !K.insp && i !== undefined && !o.tourne;
  if (!(vif && fam !== 'servo' && fam !== 'fha')) glbPiece(K, M, key, 'fixe', inner);       // en vie, les réducteurs sont découpés pièce par pièce (ecoOrgane)
  if (o.bornier !== false) glbPiece(K, M, key, 'bornier', inner);
  const eco = vif && (fam === 'hd' || fam === 'fha'), rot = eco ? new THREE.Group() : glbPiece(K, M, key, 'tourne', inner);      // en vie, ecoOrgane le remplit pièce par pièce
  if (!rot.parent) inner.add(rot);
  // inspecteur : toutes les pièces ; key : la famille (fiches, éclaté, sous-ensembles, animation), mod : le modèle (rôles, cotes, rapport)
  if (o.detail && !K.insp) glbPiece(K, M, key, 'detail', inner);
  if (K.insp) { glbPiece(K, M, key, 'detail', inner); glbPiece(K, M, key, 'detail_tourne', rot); g.userData.orgInst = { key: fam, mod: key, i: o.i, etage: typeof o.inv === 'number' ? o.inv : 1 }; }      // etage : rapport signé de l'étage d'engrenages entre la sortie et l'articulation (axe 4 du LR Mate)
  if (fam === 'fha') { const r = g.userData.rotor = eco ? new THREE.Group() : glbPiece(K, M, key, 'rotor', inner); if (!r.parent) inner.add(r); }
  g.userData.rot = rot;                                                   // groupe tournant de l'organe (rotor d'un moteur) : ce qu'on y ajoute tourne avec lui
  if (o.tourne && K.live) K.spin.push({ nom: fam + '.tourne', o: rot, f: o.tourne });
  else if (vif) ecoOrgane(K, key, i, g, inner, rot, o.inv);
  else if (K.insp && o.i !== undefined) K.spin.push({ i: o.i, o: g.userData.rotor || rot, k: (o.k || 8) * (o.sgn || 1) });
  return g;
}
// Groupe montré seulement dans l'écorché (les carters des FANUC sont opaques ailleurs) : il passe par K.motors, que applyLook allume et éteint
const ecorcheSeul = (K, i, parent) => { const h = new THREE.Group(); h.visible = false; parent.add(h); K.motors.push({ i, grp: h }); return h; };
// Axe d'un FANUC : pastille du numéro d'axe et, dans l'écorché, l'actionneur réel. En pos, le Harmonic Drive (sa sortie tournée vers −dir, côté segment mené),
// puis le servomoteur AC derrière lui le long de dir, son arbre dans le générateur d'onde. rg, lg : rayon et épaisseur du réducteur ; rm, lm : rayon et longueur
// du moteur (les organes sont mis à ces cotes, qui logent dans le carter ; le bornier du moteur est retiré, il en sortirait).
// Tailles réelles (o.red, o.mot : clés de ORG, échelle 1) : le réducteur a sa face de sortie (fin de ORG[red].z) au plan de joint, décalée de o.yr
// le long de dir ; le moteur a sa face de montage (ORG[mot].appui) à o.ym (par défaut : contre le dos du réducteur) ; o.roll tourne le moteur sur son axe
// (degrés : connecteurs vers l'intérieur du carter). o.ym seul : le réducteur est posé contre la bride, devant le moteur.
// o.fha : actionneur creux (moteur, réducteur, codeur et roulement de sortie en un bloc, site seul), face de sortie à o.yf du plan de joint ; hors du site,
// l'organe est retiré de ORG et l'axe garde l'organe type.
function axe(K, M, i, parent, o) {
  const g = at(new THREE.Group(), ...o.pos); g.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...o.dir)); parent.add(g);
  K.badge(i, g, [0, o.lg + o.lm * 0.5, 0], o.rad ?? Math.hypot(o.rm, o.lm * 0.5) + 6, o.bs);
  if (!K.live) return g;
  if (o.fha && ORG[o.fha]) { organ(K, M, o.fha, ecorcheSeul(K, i, g), { pos: [0, (o.yf ?? 0) + ORG[o.fha].z[1], 0], dir: [0, -1, 0], i, roll: o.roll, inv: o.inv }); return g; }
  const k = 8 * (o.sgn ?? 1);
  if (o.red || o.mot) {
    const h = ecorcheSeul(K, i, g), R = o.red && ORG[o.red], yr = o.yr ?? (R && o.ym !== undefined ? o.ym - R.z[1] + R.z[0] : 0), dos = R ? yr + R.z[1] - R.z[0] : yr;
    if (R) organ(K, M, o.red, h, { pos: [0, yr + R.z[1], 0], dir: [0, -1, 0], i, k: -k, inv: o.inv });
    if (o.mot) {
      const Mo = ORG[o.mot], mo = organ(K, M, o.mot, h, { pos: [0, (o.ym ?? dos) - Mo.appui, 0], dir: [0, 1, 0], i, k, bornier: o.bornier, roll: o.roll, inv: o.inv });
      if (o.train && mo.userData.orgInst) mo.userData.orgInst.train = true;       // moteur hors de l'axe du réducteur (renvoi) : meca.js ne l'accouple pas
      moteurNote(K, i, o.mot, mo);
    }
    return g;
  }
  const h = ecorcheSeul(K, i, g), sh = (o.rg - 3) / 34, ah = o.lg / 44, sr = (o.rm - 3) / 42, am = o.lm / 144;
  organ(K, M, 'hd', h, { s: [sh, sh, ah], pos: [0, 38 * ah, 0], dir: [0, -1, 0], i, k: -k, inv: o.inv });          // le générateur d'onde tourne avec l'arbre moteur
  organ(K, M, 'servo', h, { s: [sr, sr, am], pos: [0, o.lg + 12 * am, 0], dir: [0, 1, 0], i, k, bornier: false, inv: o.inv });
  return g;
}
// Moteurs posés pendant la construction d'un robot (K.mot, remis à zéro par build6R) : le faisceau s'y branche (brancher6R)
const moteurNote = (K, i, mod, g) => { (K.mot || (K.mot = [])).push({ i, mod, g }); return g; };
// Anneau lumineux d'un axe (il s'allume quand on survole l'axe) : cylindre mince centré, d'axe 'x', 'y' ou 'z'
const ringAt = (K, M, i, parent, axis, r, pos, h = 4) => {                 // bande ouverte (sans fonds) : rien ne se voit à travers les carters en verre de l'écorché
  const m = at(new THREE.Mesh(geo(`ring|${axis}|${r}|${h}`, () => orient(new THREE.CylinderGeometry(r, r, h, pansR(r, 32), 1, true), axis, h, true)), K.ring(i, M)), ...pos); parent.add(m); return m;
};
// ---------- Pièces usinées dessinées en code (bras 2R, Delta) ----------
// Une pièce = une seule maille : plaque (chanfreins, alésages, lamages, poches), pièce tournée même creuse (tour), secteur d'anneau, vis à tête cylindrique (vis). Les normales
// sont calculées usinage par usinage : l'arête reste vive entre deux passes, la lumière glisse le long d'un congé. Contours [[x, y], …] fermés, dans un sens ou dans l'autre.
const rond = (x, y, r, n) => cercle(x, y, r, pansR(r, n));                    // cercle sans facette visible : au moins n pans
const cercle = (x, y, r, n, a = 0) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(a + k / n * 2 * Math.PI), y + r * Math.sin(a + k / n * 2 * Math.PI)]);
const aireContour = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const enveloppe = (cercles, n = 64) => hull2(cercles.flatMap(([x, y, r]) => cercle(x, y, r, n)));
// Normales sortantes aux deux bouts de chaque segment d'un contour (sens trigonométrique) : communes à deux segments voisins s'ils tournent de moins de 35°. Machine forte : seulement si ce sont
// deux cordes d'un même arc (flèche de moins de 0,05 mm) ; entre deux côtés longs, l'arête d'un cône ou d'un chanfrein reste franche
function contourN(P) {
  const n = P.length, S = P.map((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  const fort = machineForte(), lg = fort ? P.map((a, i) => { const b = P[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); }) : null;
  const doux = (i, j) => { const u = S[i], v = S[j], x = u[0] + v[0], y = u[1] + v[1], l = Math.hypot(x, y) || 1, c = u[0] * v[0] + u[1] * v[1]; return c > 0.82 && !(fort && Math.min(lg[i], lg[j]) * Math.sqrt(Math.max(0, 2 - 2 * c)) > 0.4) ? [x / l, y / l] : null; };
  return S.map((s, i) => [doux((i + n - 1) % n, i) || s, doux(i, (i + 1) % n) || s]);
}
// Contour décalé de d vers l'extérieur (d < 0 : vers l'intérieur), en onglet
function contourDecale(P, d) {
  const n = P.length, S = P.map((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  return P.map((p, i) => { const u = S[(i + n - 1) % n], v = S[i], k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k]; });
}
// Polygone aux coins arrondis de rayon r (ou d'un rayon par coin), n segments par congé (sans n : 5 ; machine forte : autant qu'il en faut pour une flèche de 0,015 mm)
function coinsRonds(P, r, nc) {
  return P.flatMap((b, i) => {
    const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], ri = Array.isArray(r) ? r[i] : r, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const u = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], v = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc], cs = u[0] * v[0] + u[1] * v[1], dem = Math.acos(clamp(cs, -1, 1)) / 2;
    if (!(ri > 0.05) || dem > 1.55) return [b];
    const l = Math.min(ri / Math.tan(dem), 0.49 * la, 0.49 * lc), q = l * Math.tan(dem), m = Math.hypot(u[0] + v[0], u[1] + v[1]), k = q / Math.sin(dem) / m, o = [b[0] + (u[0] + v[0]) * k, b[1] + (u[1] + v[1]) * k], n = nc || (machineForte() ? clamp(Math.ceil((Math.PI - 2 * dem) / 2 / Math.acos(1 - 0.015 / Math.max(q, 0.1))), 4, 24) : 5);
    const a0 = Math.atan2(b[1] + u[1] * l - o[1], b[0] + u[0] * l - o[0]); let da = Math.atan2(b[1] + v[1] * l - o[1], b[0] + v[0] * l - o[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    return Array.from({ length: n + 1 }, (_, j) => [o[0] + q * Math.cos(a0 + da * j / n), o[1] + q * Math.sin(a0 + da * j / n)]);
  });
}
// Contour moleté : n côtes de rayon r1, à sommet plat, séparées par des gorges de rayon r0 (hors machine forte : n dents de scie)
const contourMolete = (r0, r1, n) => { const D = machineForte() ? [[0, r0], [0.2, r0], [0.34, r1], [0.86, r1]] : [[0, r1], [0.5, r0]];
  return Array.from({ length: n }, (_, k) => D.map(([f, q]) => { const a = (k + f) / n * 2 * Math.PI; return [q * Math.cos(a), q * Math.sin(a)]; })).flat(); };
class Usinage {
  constructor() { this.p = []; this.n = []; this.t = []; this.M = null; }
  // Repère de pose des formes qui suivent : origine p, axe z, axe x (facultatif) ; sans argument : le repère de la pièce
  repere(p, z = [0, 0, 1], x = null) {
    if (!p) { this.M = null; return this; }
    const Z = V3(...z).normalize(), X = x ? V3(...x) : Math.abs(Z.x) < 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); X.addScaledVector(Z, -X.dot(Z)).normalize();
    this.M = new THREE.Matrix4().makeBasis(X, Z.clone().cross(X), Z).setPosition(p[0], p[1], p[2]); return this;
  }
  tri(a, b, c, na, nb, nc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-12) return;                                                  // triangle réduit à un segment
    this.sommet(a, na); if (x * (na[0] + nb[0] + nc[0]) + y * (na[1] + nb[1] + nc[1]) + z * (na[2] + nb[2] + nc[2]) < 0) { this.sommet(c, nc); this.sommet(b, nb); } else { this.sommet(b, nb); this.sommet(c, nc); }
  }
  // Un sommet et sa normale, passés dans le repère de pose (sans objet intermédiaire : une pièce en compte des dizaines de milliers)
  sommet(p, n) {
    let x = p[0], y = p[1], z = p[2], u = n[0], v = n[1], w = n[2];
    if (this.M) { const e = this.M.elements, X = x, Y = y, Z = z, U = u, V = v, W = w; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14];
      u = e[0] * U + e[4] * V + e[8] * W; v = e[1] * U + e[5] * V + e[9] * W; w = e[2] * U + e[6] * V + e[10] * W; const l = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); u *= l; v *= l; w *= l; }
    this.p.push(x, y, z); this.n.push(u, v, w); this.t.push(p[3] ?? p[0], p[4] ?? p[1]);
  }
  // Bande entre le contour P à la cote z0 et Q à z1 ; normales N (contourN), inclinées de nz (nz1 du côté de Q), retournées si s = −1 (paroi d'un creux)
  bande(P, z0, Q, z1, N, nz = 0, s = 1, saut = -1, nz1 = nz) {
    const n = P.length, v = (u, q) => { const h = Math.sqrt(1 - q * q) * s; return [u[0] * h, u[1] * h, q]; };
    for (let i = 0; i < n; i++) {
      if (i === saut || saut.has && saut.has(i)) continue;
      const j = (i + 1) % n, a = [P[i][0], P[i][1], z0], b = [P[j][0], P[j][1], z0], c = [Q[j][0], Q[j][1], z1], d = [Q[i][0], Q[i][1], z1], na = v(N[i][0], nz), nc = v(N[i][1], nz1);
      this.tri(a, b, c, na, v(N[i][1], nz), nc); this.tri(a, c, d, na, nc, v(N[i][0], nz1));
    }
    return this;
  }
  // Face plane de contour C, percée des contours trous, à la cote z, tournée vers s
  face(C, trous, z, s) {
    const v = P => P.map(p => new THREE.Vector2(p[0], p[1])), T = [C, ...trous].flat(), nz = [0, 0, s];
    THREE.ShapeUtils.triangulateShape(v(C), trous.map(v)).forEach(f => this.tri([...T[f[0]], z], [...T[f[1]], z], [...T[f[2]], z], nz, nz, nz)); return this;
  }
  // Plaque de contour P, de z = 0 à z = t, arêtes chanfreinées de o.c (ou arrondies au rayon o.arr). o.trous : { x, y, r } débouchants ; R, h : lamage du dessus ; R2, h2 : du dessous ; prof : trou borgne depuis le
  // dessus (depuis le dessous avec bas). o.poches : { P, h } fraisées depuis le dessus (bas : depuis le dessous), fenêtre débouchante sans h ; f : au pied des parois, un chanfrein (arr : un congé, comme en laisse une fraise torique) ; dans : fenêtres au fond de la poche.
  plaque(P, t, o = {}) {
    const k = Math.SQRT1_2, c = o.arr || (o.c ?? 0.6), dz = o.z || 0, haut = [], dessous = []; if (aireContour(P) < 0) P = P.slice().reverse();
    const N = contourN(P), Pi = contourDecale(P, -c), Z0 = dz, Z1 = dz + t;
    const ch = o.chant, ic = ch ? P.reduce((m, a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; return n[0] * ch.n[0] + n[1] * ch.n[1] > 0.999 && l > m[1] ? [i, l] : m; }, [-1, 0]) : [-1];
    if (ch) this.chant(P[ic[0]], ic[1], ch, Z0 + c, Z1 - c);
    this.bande(P, Z0 + c, P, Z1 - c, N, 0, 1, ic[0]);
    if (o.arr) for (let i = 0, m = pasArc(c, Math.PI / 2, 4); i < m; i++) { const [s0, s1] = [i, i + 1].map(j => Math.sin(j / m * Math.PI / 2)), [A, B] = [s0, s1].map(q => contourDecale(P, c * (Math.sqrt(1 - q * q) - 1))); this.bande(A, Z1 - c + c * s0, B, Z1 - c + c * s1, N, s0, 1, -1, s1); this.bande(A, Z0 + c - c * s0, B, Z0 + c - c * s1, N, -s0, 1, -1, -s1); }
    else if (c > 0) { this.bande(P, Z1 - c, Pi, Z1, N, k); this.bande(P, Z0 + c, Pi, Z0, N, -k); }
    (o.trous || []).forEach(q => {
      const n = q.n < 10 ? q.n : pansR(Math.max(q.r, q.R || 0, q.R2 || 0), q.n || (q.r < 2.6 ? 12 : q.r < 6 ? 20 : 40)), cc = q.c ?? 0.3, rond = r => cercle(q.x, q.y, r, n), Nc = contourN(rond(1)); let z1 = Z1, z0 = Z0;
      const bout = (R, h, s) => {                                                                // entrée du trou : chanfrein, puis lamage ; s = 1 : par le dessus
        const Z = s > 0 ? Z1 : Z0, L = s > 0 ? haut : dessous; L.push(rond(R + cc)); this.bande(rond(R + cc), Z, rond(R), Z - s * cc, Nc, s * k, -1);
        if (!h) return Z - s * cc;
        this.bande(rond(R), Z - s * cc, rond(R), Z - s * h, Nc, 0, -1); this.bande(rond(R), Z - s * h, rond(q.r), Z - s * h, Nc, s); return Z - s * h;
      };
      if (!(q.prof && q.bas)) z1 = bout(q.R || q.r, q.R ? q.h : 0, 1);
      if (!q.prof || q.bas) z0 = bout(q.R2 || q.r, q.R2 ? q.h2 : 0, -1);
      if (q.prof) { if (q.bas) z1 = Z0 + q.prof; else z0 = Z1 - q.prof; this.face(rond(q.r), [], q.bas ? z1 : z0, q.bas ? -1 : 1); }
      this.bande(rond(q.r), z0, rond(q.r), z1, Nc, 0, -1);
    });
    (o.poches || []).forEach(q => {
      const A = aireContour(q.P) < 0 ? q.P.slice().reverse() : q.P, Na = contourN(A), cc = q.c ?? 0.4, s = q.bas ? -1 : 1, Z = q.bas ? Z0 : Z1, Zf = q.bas ? Z1 : Z0, L = q.bas ? dessous : haut, Lf = q.bas ? haut : dessous;
      L.push(contourDecale(A, cc)); this.bande(contourDecale(A, cc), Z, A, Z - s * cc, Na, s * k, -1);
      if (!q.h) { this.bande(A, Z - s * cc, A, Zf + s * cc, Na, 0, -1); this.bande(A, Zf + s * cc, contourDecale(A, cc), Zf, Na, -s * k, -1); Lf.push(contourDecale(A, cc)); return; }
      const f = Math.min(q.f ?? 0.8, q.h / 2), F = contourDecale(A, -f), zf = Z - s * q.h, D = (q.dans || []).map(B => aireContour(B) < 0 ? B.slice().reverse() : B);
      this.bande(A, Z - s * cc, A, zf + s * f, Na, 0, -1); if (q.arr && machineForte()) for (let i = 0, m = pasArc(f, Math.PI / 2, 3); i < m; i++) { const [a, b] = [i, i + 1].map(j => j / m * Math.PI / 2), G = c => contourDecale(A, f * (Math.cos(c) - 1)), z = c => zf + s * f * (1 - Math.sin(c)); this.bande(G(a), z(a), G(b), z(b), Na, s * Math.sin(a), -1, -1, s * Math.sin(b)); }
      else this.bande(A, zf + s * f, F, zf, Na, s * k, -1);
      this.face(F, D, zf, s);
      D.forEach(B => { const Nb = contourN(B); this.bande(B, zf, B, Zf + s * cc, Nb, 0, -1); this.bande(B, Zf + s * cc, contourDecale(B, cc), Zf, Nb, -s * k, -1); Lf.push(contourDecale(B, cc)); });
    });
    if (o.dessus !== false) this.face(Pi, haut, Z1, 1); if (o.dessous !== false) this.face(Pi, dessous, Z0, -1); return this;
  }
  // Chant plat d'une plaque (son plus long côté de normale ch.n) percé de trous borgnes { x : abscisse, r, prof } au milieu de l'épaisseur : a, son premier point ; l, sa longueur
  chant(a, l, ch, z0, z1) {
    const [nx, ny] = ch.n, d = [-ny, nx], M0 = this.M, zm = (z0 + z1) / 2, T = ch.trous.map(q => cercle(d[0] * (q.x - a[0]) + d[1] * ((q.y || 0) - a[1]), zm, q.r, 16));
    this.repere([a[0], a[1], 0], [nx, ny, 0], [d[0], d[1], 0]); if (M0) this.M.premultiply(M0);
    this.face([[0, z0], [l, z0], [l, z1], [0, z1]], T, 0, 1); T.forEach((C, i) => { this.bande(C, -ch.trous[i].prof, C, 0, contourN(C), 0, -1); this.face(C, [], -ch.trous[i].prof, 1); });
    this.M = M0;
  }
  // Pièce tournée autour de z : contour [[r, z, (arrondi)], …] de la demi-section, fermé (creuse : il n'atteint pas l'axe) ; o.f : arrondi des angles, o.n : nombre de pans
  tour(prof, o = {}) {
    const n = o.n < 10 ? o.n : pansR(Math.max(...prof.map(p => p[0])), o.n || 32); let P = prof;                              // moins de 10 pans : un écrou, pas un rond
    if (o.f || prof.some(p => p[2])) P = pxRound(prof.concat([prof[0]]), o.f || 0, machineForte() ? 0 : 3).slice(0, -1); if (aireContour(P) < 0) P = P.slice().reverse();
    const N = contourN(P), S = Array.from({ length: n + 1 }, (_, k) => [Math.cos(k / n * 2 * Math.PI), Math.sin(k / n * 2 * Math.PI)]), pt = (p, c) => [p[0] * c[0], p[0] * c[1], p[1]];
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[0] < 1e-6 && b[0] < 1e-6) return;
      for (let k = 0; k < n; k++) { const c = S[k], d = S[k + 1], A = pt(a, c), B = pt(a, d), C = pt(b, d), E = pt(b, c), na = pt(N[i][0], c), nb = pt(N[i][0], d), nc = pt(N[i][1], d), ne = pt(N[i][1], c); this.tri(A, B, C, na, nb, nc); this.tri(A, C, E, na, nc, ne); } });
    return this;
  }
  // Secteur d'anneau (pilier d'une lanterne) : rayons ri et ro, angles a0 à a1 (degrés), de z0 à z1, sans dessus ni dessous
  secteur(ri, ro, a0, a1, z0, z1, n = 6) {
    const c = k => { const a = (a0 + (a1 - a0) * k / n) * DEG; return [Math.cos(a), Math.sin(a)]; }, q = (a, b, na, nb) => { const A = [...a, z0], B = [...b, z0], C = [...b, z1], E = [...a, z1]; this.tri(A, B, C, na, nb, nb); this.tri(A, C, E, na, nb, na); };
    for (let k = 0; k < n; k++) { const u = c(k), v = c(k + 1); [[ro, 1], [ri, -1]].forEach(([r, s]) => q([r * u[0], r * u[1]], [r * v[0], r * v[1]], [s * u[0], s * u[1], 0], [s * v[0], s * v[1], 0])); }
    [[0, -1], [n, 1]].forEach(([k, s]) => { const u = c(k), N = [-s * u[1], s * u[0], 0]; q([ri * u[0], ri * u[1]], [ro * u[0], ro * u[1]], N, N); }); return this;
  }
  // Peau lisse tendue entre des anneaux d'un même nombre de points [x, y, z] (tube fuselé, embout) : normales moyennées, vers l'extérieur (vers l'axe si dedans) ; uv(i, k) : mm
  peau(A, { dedans, uv } = {}) {
    const n = A[0].length, N = A.map(R => R.map(() => V3())), a = V3(), b = V3(); let S = 0;
    for (let i = 0; i + 1 < A.length; i++) for (let k = 0; k < n; k++) { const h = (k + 1) % n, [p, q, r, s] = [A[i][k], A[i][h], A[i + 1][h], A[i + 1][k]];
      a.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]).cross(b.set(s[0] - q[0], s[1] - q[1], s[2] - q[2])); [N[i][k], N[i][h], N[i + 1][h], N[i + 1][k]].forEach(v => v.add(a)); }
    A.forEach((R, i) => { const c = [0, 1, 2].map(m => R.reduce((t, p) => t + p[m] / n, 0)); R.forEach((p, k) => { S += N[i][k].normalize().dot(a.set(p[0] - c[0], p[1] - c[1], p[2] - c[2])); }); });
    if (S < 0 !== !!dedans) N.flat().forEach(v => v.negate());
    const pt = (i, k) => uv ? [...A[i][k % n], ...uv(i, k)] : A[i][k % n], no = (i, k) => N[i][k % n].toArray();
    for (let i = 0; i + 1 < A.length; i++) for (let k = 0; k < n; k++) { const L = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]], [p, q, r, s] = L.map(e => pt(...e)), [u, v, w, x] = L.map(e => no(...e)); this.tri(p, q, r, u, v, w); this.tri(p, r, s, u, w, x); }
    return this;
  }
  // Faces planes de normale v : couronne entre deux anneaux d'un même nombre de points, disque fermant un anneau
  couronne(A, B, v) { A.forEach((p, k) => { const h = (k + 1) % A.length; this.tri(p, A[h], B[h], v, v, v); this.tri(p, B[h], B[k], v, v, v); }); return this; }
  disque(A, v) { const c = [0, 1, 2].map(m => A.reduce((t, p) => t + p[m] / A.length, 0)); return this.couronne(A, A.map(() => c), v); }
  // Peau fermée à ses deux bouts par des disques
  boudin(A, o) {
    const m = R => [0, 1, 2].map(i => R.reduce((t, p) => t + p[i] / R.length, 0)); this.peau(A, o);
    [[0, 1], [A.length - 1, A.length - 2]].forEach(([i, j]) => { const p = m(A[i]), q = m(A[j]), v = p.map((c, k) => c - q[k]), l = Math.hypot(...v); this.disque(A[i], v.map(c => c / l)); }); return this;
  }
  // Maillage déjà fait (avec ses normales), ajouté à la pièce
  ajoute(g) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index ? g.index.array : null, n = I ? I.length : P.length / 3, S = Array.from({ length: 6 }, () => [0, 0, 0]);
    for (let t = 0; t < n; t += 3) { for (let m = 0; m < 3; m++) { const i = 3 * (I ? I[t + m] : t + m), a = S[m], b = S[m + 3]; a[0] = P[i]; a[1] = P[i + 1]; a[2] = P[i + 2]; b[0] = N[i]; b[1] = N[i + 1]; b[2] = N[i + 2]; } this.tri(...S); } return this;
  }
  // Tête de vis ou écrou à six pans, s sur plats, de z à z + h : arêtes chanfreinées à 30° sur une machine forte (hexGeo)
  six(s, h, z = 0) { return machineForte() ? this.ajoute(hexGeo(s / Math.sqrt(3), h).translate(0, 0, z + h / 2)) : this.plaque(cercle(0, 0, s / Math.sqrt(3), 6), h, { z, c: 0.5 }); }
  // Congé creux de rayon r le long d'un contour P (sens trigonométrique), entre une paroi verticale qui suit P et une face plane en z, du côté s (1 : au-dessus de la face)
  // (garde(p, q) : seulement les côtés du contour qu'elle accepte)
  conge(P, z, r, s = 1, garde = null) {
    if (aireContour(P) < 0) P = P.slice().reverse(); const N = contourN(P), m = pasArc(r, Math.PI / 2, 3), sauf = garde && new Set(P.map((p, i) => garde(p, P[(i + 1) % P.length]) ? -1 : i));
    for (let i = 0; i < m; i++) { const [a, b] = [i, i + 1].map(j => j / m * Math.PI / 2), A = contourDecale(P, r - r * Math.sin(a)), B = contourDecale(P, r - r * Math.sin(b)); this.bande(A, z + s * (r - r * Math.cos(a)), B, z + s * (r - r * Math.cos(b)), N, s * Math.cos(a), 1, sauf || -1, s * Math.cos(b)); }
    return this;
  }
  // Congé creux dans l'angle rentrant de deux faces de normales n1 et n2, le long des points L ([x, y, z, rayon])
  congeAngle(L, n1, n2) {
    const m = pasArc(Math.max(...L.map(p => p[3])), Math.PI / 2, 3), no = k => { const a = k / m * Math.PI / 2; return n1.map((v, i) => v * Math.cos(a) + n2[i] * Math.sin(a)); }, pt = (p, k) => { const n = no(k); return [0, 1, 2].map(i => p[i] + p[3] * (n1[i] + n2[i] - n[i])); };
    for (let i = 0; i + 1 < L.length; i++) for (let k = 0; k < m; k++) { const a = pt(L[i], k), b = pt(L[i], k + 1), c = pt(L[i + 1], k + 1), d = pt(L[i + 1], k), u = no(k), v = no(k + 1); this.tri(a, b, c, u, v, v); this.tri(a, c, d, u, v, u); } return this;
  }
  // Filet extérieur M d, de z0 (bout, chanfreiné) à z1 : hélice au profil ISO 68-1 (pas gros ISO 261, profondeur 0,613 du pas, sommet plat de P / 8)
  filet(d, z0, z1) {
    const P = PAS_ISO[d] || 0.15 * d, n = d < 5 ? 18 : d < 9 ? 22 : 30, r = d / 2, h = 0.613 * P, rb = r - h, Q = [[0, r], [0.125, r], [0.44, rb], [0.685, rb], [1, r]], N = Math.ceil((z1 - z0) / P + 1) * n, e = this.M;
    const cs = Array.from({ length: n }, (_, k) => [Math.cos(k / n * 2 * Math.PI), Math.sin(k / n * 2 * Math.PI)]), v = V3(), put = (p, m, u) => { v.set(...p); if (e) v.applyMatrix4(e); this.p.push(v.x, v.y, v.z); v.set(...m); if (e) v.transformDirection(e); this.n.push(v.x, v.y, v.z); this.t.push(u, p[2]); };
    const no = Q.slice(1).map((q, i) => { const dz = (q[0] - Q[i][0]) * P, dr = q[1] - Q[i][1], l = Math.hypot(dz, dr); return [dz / l, -dr / l]; });
    const pt = (i, q) => { const [c, s] = cs[i % n], z = clamp(z0 - P + P * (i / n + q[0]), z0, z1), R = Math.min(q[1], rb - 0.1 * P + z - z0); return [R * c, R * s, z]; };
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
      const A = pt(i, Q[k]), B = pt(i + 1, Q[k]), C = pt(i + 1, Q[k + 1]), D = pt(i, Q[k + 1]); if (C[2] - A[2] < 1e-6 && D[2] - A[2] < 1e-6) continue;
      const [a, b] = no[k], [c, s] = cs[i % n], [f, g] = cs[(i + 1) % n], na = [a * c, a * s, b], nb = [a * f, a * g, b], ua = i / n * d, ub = (i + 1) / n * d;
      put(A, na, ua); put(B, nb, ub); put(C, nb, ub); put(A, na, ua); put(C, nb, ub); put(D, na, ua);
    }
    const T = cercle(0, 0, 1, n), g = (R, z, s) => this.face(T.map(([x, y]) => [x * R, y * R]), [], z, s); g(rb - 0.1 * P, z0, -1); return this;
  }
  // Tige d'une vis M d de longueur L sous la tête (z = 0) : filetée quand on la voit de près (Usinage.filets : inspecteur d'une machine forte), sinon lisse. Longueur filetée ISO 4762 : 2 d + 12
  tige(d, L, ch = 0) {
    if (Usinage.filets) { const P = PAS_ISO[d] || 0.15 * d, l = L > 2 * d + 12 + 5 * P ? L - 2 * d - 12 : Math.min(1.2 * P, 0.3 * L), C = cercle(0, 0, d / 2 - 0.02, d < 5 ? 18 : 30); this.filet(d, -L, -l + 0.01); this.bande(C, -l, C, 0, contourN(C)); return this.face(C, [], -l, -1); }
    const T = cercle(0, 0, d / 2, pans(12)), B = ch ? contourDecale(T, -ch) : T; if (ch) this.bande(B, -L, T, -L + ch, contourN(T), -Math.SQRT1_2); this.bande(T, -L + ch, T, 0, contourN(T)); return this.face(B, [], -L, -1);
  }
  // Vis à tête cylindrique à six pans creux M d (ISO 4762) : tête posée sur z = 0, tige de longueur L vers −z ; fond : l'usinage qui reçoit le creux du six pans (matière noire)
  vis(d, L = 0, fond = this) {
    const [R, cle] = VIS_4762[d], n = pans(18), P = cercle(0, 0, R, n), N = contourN(P), c = 0.12 * d, Q = contourDecale(P, -c), e = this.M ? this.M.elements : [], hex = cercle(0, 0, cle / Math.sqrt(3), 6, angleVis(e[12] || 0, e[13] || 0, e[14] || 0)), Nh = contourN(hex), zf = 0.45 * d,
      cc = machineForte() ? 0.05 * d : 0, bord = cc ? contourDecale(hex, cc) : hex;                 // entrée chanfreinée du six pans
    this.bande(P, 0, P, d - c, N); this.bande(P, d - c, Q, d, N, Math.SQRT1_2); this.face(Q, [bord], d, 1); this.face(P, [], 0, -1); if (cc) this.bande(bord, d, hex, d - cc, Nh, Math.SQRT1_2, -1);
    fond.M = this.M; fond.bande(hex, d - cc, hex, zf, Nh, 0, -1); fond.face(hex, [], zf, 1);
    return L ? this.tige(d, L) : this;
  }
}
// Empreinte ou tête d'une vis : le monteur s'arrête au couple, jamais à un angle. Elle tourne d'un angle tiré de la place de la vis, toujours le même pour la même vis.
const angleVis = (x, y, z) => { const s = Math.sin(12.9898 * x + 78.233 * y + 37.719 * z) * 43758.5453; return (s - Math.floor(s)) * Math.PI / 3; };
// Tête de vis à six pans creux, rayon r, hauteur h, posée sur z = 0, tournée de a : [tête, empreinte]. Machine forte : empreinte creusée à l'entrée chanfreinée ; sinon, un hexagone sombre à fleur
function mailleVis(r, h, mat, noir, a = 0) {
  const f = 0.18 * r, cc = 0.06 * r, hex = cercle(0, 0, 0.56 * r, 6);
  const L = !machineForte() ? [pxRev([[r, 0], [r, h, f]], mat, { f: 0.05, seg: 16 }), at(new THREE.Mesh(geo(`pxhex|${r}`, () => new THREE.CircleGeometry(r * 0.56, 6)), noir), 0, 0, h + 0.02)] : [
    usine(`vis-tete|${r}|${h}`, mat, u => { const P = cercle(0, 0, r, 40), N = contourN(P), d = q => contourDecale(P, f * (Math.sqrt(1 - q * q) - 1)), s = i => Math.sin(i * Math.PI / 8), bord = contourDecale(hex, cc);
      u.bande(P, 0, P, h - f, N); for (let i = 0; i < 4; i++) u.bande(d(s(i)), h - f + f * s(i), d(s(i + 1)), h - f + f * s(i + 1), N, s(i), 1, -1, s(i + 1));
      u.face(P, [], 0, -1); u.face(d(1), [bord], h, 1); u.bande(bord, h, hex, h - cc, contourN(hex), Math.SQRT1_2, -1); }),
    usine(`vis-creux|${r}|${h}`, noir, u => { u.bande(hex, h - cc, hex, 0.45 * h, contourN(hex), 0, -1); u.face(hex, [], 0.45 * h, 1); })];
  L.forEach(m => { m.rotation.z = a; }); return L;
}
// Tête de vis ou écrou à six pans (rayon r sur les angles, hauteur h, centré, axe z). Machine forte : arêtes chanfreinées à 30° (ISO 4017, ISO 4032), qui dessinent un arc sur chaque pan
function hexGeo(r, h) {
  if (!machineForte()) return new THREE.CylinderGeometry(r, r, h, 6).rotateX(Math.PI / 2);
  const u = new Usinage(), ap = r * Math.cos(Math.PI / 6), ri = 0.96 * ap, n = 8, pt = (c, j) => { const a = (c + j / n) * Math.PI / 3, R = ap / Math.cos((j / n - 0.5) * Math.PI / 3); return [Math.cos(a), Math.sin(a), R, h / 2 - (R - ri) * Math.tan(Math.PI / 6)]; };
  for (let c = 0; c < 6; c++) for (let j = 0; j < n; j++) {
    const [ca, sa, A, za] = pt(c, j), [cb, sb, B, zb] = pt(c, j + 1), am = (c + 0.5) * Math.PI / 3, nf = [Math.cos(am), Math.sin(am), 0], a = [ca * A, sa * A], b = [cb * B, sb * B];
    u.tri([...a, -za], [...b, -zb], [...b, zb], nf, nf, nf); u.tri([...a, -za], [...b, zb], [...a, za], nf, nf, nf);
    [1, -1].forEach(s => { const na = [ca / 2, sa / 2, s * 0.866], nb = [cb / 2, sb / 2, s * 0.866], v = [0, 0, s], p = [ca * ri, sa * ri, s * h / 2], q = [cb * ri, sb * ri, s * h / 2];
      u.tri([...a, s * za], [...b, s * zb], q, na, nb, nb); u.tri([...a, s * za], q, p, na, nb, na); u.tri(p, q, [0, 0, s * h / 2], v, v, v); });
  }
  return usineGeo(u);
}
// ISO 4762 : rayon de la tête (dk / 2) et clé (s), par diamètre nominal
const VIS_4762 = { 3: [2.75, 2.5], 4: [3.5, 3], 5: [4.25, 4], 6: [5, 5], 8: [6.5, 6], 12: [9, 10] };
const PAS_ISO = { 2: 0.4, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75 };                // pas gros (ISO 261)
const usineGeo = u => geoTri(u.p, u.n, u.t);
// Pièce usinée : cle, son nom dans le cache des géométries ; f(u) la dessine
const usine = (cle, mat, f) => new THREE.Mesh(geo('us|' + cle, () => { const u = new Usinage(); f(u); return usineGeo(u); }), mat);
// Lot de vis identiques M d × L, posées en pts (dessous des têtes), têtes vers dir : deux mailles pour tout le lot (acier, fond des six pans)
function lotVis(M, d, L, pts, dir = [0, 0, 1], mat = M.metal) {
  const maille = (k, m) => new THREE.Mesh(geo(['us|vis', k, d, L, pts, dir, L && Usinage.filets ? 'f' : ''].join('|'), () => { const u = [new Usinage(), new Usinage()]; pts.forEach(p => u[0].repere(p, dir).vis(d, L, u[1])); return usineGeo(u[k]); }), m);
  return [maille(0, mat), maille(1, mat.transparent ? mat : pxm('hole'))];
}
// Tige d'une vis M d × L, le long de −dir depuis p (dessous de la tête). Robot ouvert sur une machine forte : vrai filet en hélice (profil ISO 68-1 : creux de 0,61 pas, crête du huitième et fond du quart du
// pas ; longueur filetée 2 d + 12, ISO 4762), bout chanfreiné. Ailleurs, un cylindre au diamètre nominal
function tigeVis(K, d, L, mat, p = [0, 0, 0], dir = [0, 0, 1]) {
  const pose = (m, z) => { pxDir(m, dir); return at(m, p[0] + z * dir[0], p[1] + z * dir[1], p[2] + z * dir[2]); };
  if (!(K.insp && machineForte())) return pose(cyl('z', d / 2, L, mat, { f: 0.08 * d }), -L);
  return pose(usine('tige|' + d + '|' + L, mat, u => {
    const pas = PAS_ISO[d], R = d / 2, h = 0.61 * pas, z1 = -Math.max(pas, L - 2 * d - 12), n = 28, S = [[0, 0], [1 / 8, 0], [7 / 16, h], [11 / 16, h], [1, 0]], N = Math.ceil(n * ((L + z1) / pas + 1));
    const P = (k, [f, e]) => { const a = 2 * Math.PI * k / n, z = clamp(z1 - pas * (k / n - 1 + f), -L, z1), r = Math.min(R - e, R - 1.15 * h + z + L); return [r * Math.cos(a), r * Math.sin(a), z, a * R, z, r]; };
    for (let k = 0; k < N; k++) for (let s = 0; s < 4; s++) {
      const a = P(k, S[s]), b = P(k, S[s + 1]), c = P(k + 1, S[s + 1]), e = P(k + 1, S[s]), dz = Math.min(b[2] - a[2], c[2] - e[2]), dr = b[5] - a[5], l = Math.hypot(dz, dr); if (l < 1e-6 || dz > -1e-6 && dr > 0) continue;
      const no = q => [-dz / l * Math.cos(q[3] / R), -dz / l * Math.sin(q[3] / R), dr / l]; u.tri(a, b, c, no(a), no(b), no(c)); u.tri(a, c, e, no(a), no(c), no(e));
    }
    const C = cercle(0, 0, R, n), B = cercle(0, 0, R - 1.15 * h, n); u.bande(C, z1, C, 0, contourN(C)); u.face(C, [], 0, 1); u.face(B, [], -L, -1);
  }), 0);
}
// Vis à six pans creux M d × L (ISO 4762) posée en p, tête vers dir : [tête, tige]. h : hauteur de la tête (d, sauf tête basse)
const visTige = (K, M, d, L, p, dir = [0, 0, 1], h = d) => { const r = VIS_4762[d][0], t = pxVis(r, p, dir, M.metal); t.scale.z = h / (1.1 * r); return [t, tigeVis(K, d, L, M.metal, p, dir)]; };
// Bras usiné du 2R (aluminium anodisé, usinage déduit : le 2R n'a pas de fabricant) : enveloppe des deux moyeux [0, r1] et [L, r2], épaisseur t, dessus allégé par des poches en
// treillis (nervures de 5, fond de t − h, coins de fraise r 4) entre x0 et x1, n travées ; trous : voir Usinage.plaque. Posé sur z = 0, comme platAlu avant lui.
function brasUsine(cle, L, r1, r2, t, mat, { x0, x1, n, h, trous }) {
  return usine(cle, mat, u => {
    const P = enveloppe([[0, 0, r1], [L, 0, r2]], 72), y = x => r1 + (r2 - r1) * x / L - 5.2, xs = Array.from({ length: n + 1 }, (_, i) => x0 + (x1 - x0) * i / n), pt = (i, s) => [xs[i], s * y(xs[i])], poches = [];
    for (let i = 0; i <= n; i++) {                                              // treillis : un triangle par travée, tête-bêche ; aux deux bouts, un demi-triangle
      const s = i % 2 ? 1 : -1;
      if (i === 0) poches.push([pt(0, -1), pt(1, 1), pt(0, 1)]); else if (i === n) poches.push([pt(n - 1, -s), pt(n, -s), pt(n, s)]); 
      if (i > 0 && i < n) poches.push([pt(i - 1, -s), pt(i + 1, -s), pt(i, s)]);
    }
    u.plaque(P, t, { c: 0.8, trous, poches: poches.map(T => ({ P: coinsRonds(contourDecale(aireContour(T) < 0 ? T.reverse() : T, -2.5), 4), h, f: 1.5, arr: true })) });
  });
}
// Tracé d'un câble souple entre deux embouts : part de a dans la direction u, arrive en b depuis b + v (courbe de Bézier ; longueurs de u et v : la raideur du câble)
function courbeCable(a, u, b, v, n = 9) {
  const P = [a, a.map((x, i) => x + u[i]), b.map((x, i) => x + v[i]), b];
  return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, w = 1 - t; return [0, 1, 2].map(i => w * w * w * P[0][i] + 3 * w * w * t * P[1][i] + 3 * w * t * t * P[2][i] + t * t * t * P[3][i]); });
}
// Bout d'un câble débranché ou coupé (vue éclatée de l'inspecteur) : bourrage au ras de la gaine de rayon r, et cinq conducteurs (DÉDUIT) ; repère : la face du bout regarde +z
const boutCable = (M, r) => { const g = new THREE.Group(); g.add(usine('bout-cable|' + r, M.rubber, u => u.tour([[0, -0.6], [r - 0.08, -0.6], [r - 0.08, 0], [0, 0]], { n: 32 })),
  usine('bout-ames|' + r, M.laiton || M.metal, u => polaire(0.54 * r, [0, 72, 144, 216, 288]).forEach(([a, b]) => u.repere([a, b, 0]).tour([[0, -0.2], [0.17 * r, -0.2], [0.17 * r, 0.25, 0.1], [0, 0.25]], { n: 14 })))); return g; };
// Câblage du 2R (modèle vivant : atelier et inspecteur). Chaque servomoteur β0.2iS sort deux câbles de ≈ 300 mm, φ 6,4, puissance et codeur, qui finissent par des fiches AMP
// (FANUC B-65302EN/01, fig. 3 (a)). La prise d'une rallonge (φ 4,4, déduit) s'y enfiche. Moteur 1 : fiches bridées sur la semelle, rallonges dans un boîtier de raccordement.
// Moteur 2 : fiches sanglées sur une équerre vissée sous le plat 1, rallonges tenues sous le plat par des colliers à agrafe, puis réunies dans une gaine φ 9 qui rejoint l'axe 1.
// Deux renvois d'angle tiennent les bouts de la boucle que la gaine fait autour de l'axe 1 (sous le plat 1, et sur le passage de la platine) ; la boucle est réécrite quand θ1
// change (fonction rendue). Chaque câble entre dans une pièce par un vrai trou (presse-étoupe creux : presseEtoupe2R) ou finit sur sa face : rien ne se recouvre. Les longueurs
// tracées (≈ 40 mm) sont plus courtes que les 300 mm de câble réels : le surplus serait lové (déduit).
// mo1, mo2 : les moteurs ; leurs points de sortie viennent de ORG.servo40.cx (dans l'inspecteur, le bout du manchon que le modèle du moteur dessine).
function cablage2R(K, M, root, j1, Hp, z1, mo1, mo2) {
  const N = M.gaine || M.cable, zc = z1 - 5.4, sem = 12, L1 = R2.L1, cx = ORG.servo40.cx || [], jeu = K.insp ? 1 : 0;     // zc : axe de la gaine, dont le dessus touche le plat 1
  const cab = (p, pts, r, k) => p.add(fi(tube(pts, r, N, 40), k)), pe = (p, o, d, g, rc) => p.add(fi(r2Rep(presseEtoupe2R(M, g, rc), o, d, Math.abs(d[2]) > 0.5 ? [1, 0, 0] : [0, 0, 1]), 'presse_etoupe'));
  const depart = g => { g.updateMatrix(); return cx.map(c => V3(c[0], K.insp && c[3] ? c[3] : c[1], c[2]).applyMatrix4(g.matrix)); };
  // Pose une fiche et sa prise : o = bout du câble de la fiche, d = sens fiche → prise, u = haut. Rend les cotes de la fiche et le point de sortie de la rallonge.
  const paire = (p, puiss, o, d, u) => {
    const { g, L, h, w } = r2Prise(M, puiss), n = V3(d[0], d[1], d[2]).normalize();
    p.add(fi(r2Rep(g, o, d, u), puiss ? 'r2_prise_puissance' : 'r2_prise_codeur'));
    return { h, w, sortie: V3(o[0], o[1], o[2]).addScaledVector(n, L) };
  };
  // Boîtier de raccordement sur la semelle (22 × 56 × 26, x −93 à −71), son couvercle à quatre vis ; presse-étoupe : rallonges sur la face +x, câble de la baie en −x, gaine de l'axe 2 en −y
  root.add(r2Boitier(M, [-82, 20, sem], 22, 56, 26));
  const xb = -71, zb = 23, ye = [36, 2];
  pe(root, [-93, 20, zb], [-1, 0, 0], 16, 5);
  { // câble de la baie (φ 10) : il sort à 23 mm de la table, trop bas pour y plonger droit ; il se relève donc, puis descend par un passe-câble, sans jamais plier à moins de 40 mm, quatre fois son diamètre (DÉDUIT)
    const Rc = 40, a = Math.acos(1 - (Rc + 6 - zb) / (2 * Rc)), xs = -122, xm = xs - Rc * Math.sin(a), xh = xm - Rc * Math.sin(a), xf = xh - Rc, L = [[-93.1, 20, zb], [-106, 20, zb]], n = 8;
    for (let k = 0; k <= n; k++) { const t = a * k / n; L.push([xs - Rc * Math.sin(t), 20, zb + Rc * (1 - Math.cos(t))]); }
    for (let k = 1; k <= 2 * n; k++) { const t = lerp(-a, Math.PI / 2, k / (2 * n)); L.push([xh - Rc * Math.sin(t), 20, 6 + Rc * Math.cos(t)]); }
    cab(root, [...L, [xf, 20, 0]], 5, 'cable');
    const pc = fi(new THREE.Group(), 'passe_cable'); root.add(pc);      // entier dans l'écorché, comme le câble qui le traverse (groupePose le couperait)
    pc.add(at(pxRev([[8.8, 0], [13.5, 0], [13.5, 2.4, 0.7], [8.8, 2.4, 0.3], [8.8, 0]], M.metal, { f: 0.3, open: true, seg: 48 }), xf, 20, 0), at(pxRev([[5.05, 0], [9.4, 0], [9.4, 5.4, 1.2], [5.05, 5.4, 0.8], [5.05, 0]], M.rubber, { f: 0.3, open: true, seg: 48 }), xf, 20, 0));
  }
  // Moteur 1 : de ses sorties (côté +y), les câbles descendent en boucle (rayon de courbure ≥ 17 mm, près de trois diamètres ; le câble ne remonte pas vers le moteur : l'eau s'égoutte) jusqu'aux fiches, à plat sur la semelle
  const s1 = depart(mo1), xo = 14;
  [true, false].forEach((puiss, k) => {
    const a = s1[k], yP = ye[k], zP = sem + (puiss ? 11.05 : 6.35), zg = puiss ? zb : 20.4, pr = paire(root, puiss, [xo, yP, zP], [-1, 0, 0], [0, 0, 1]);
    cab(root, [...courbeCable([0, a.y + jeu, a.z], (puiss ? [12, 60, 6] : [12, 72, -6]).map(x => x * Math.min(1, (64 - a.y) / 28)), [xo + 14, yP, zP], [76, puiss ? 0 : 6, 4], 16), [xo + 10.4, yP, zP]], 3.2, 'r2_cable_moteur');
    pe(root, [xb, yP, zg], [1, 0, 0], 12, 2.2);
    cab(root, [...courbeCable([pr.sortie.x - 0.1, yP, zP], [-5, 0, 0], [xb + 25, yP, zg], [4, 0, 0]), [xb + 22, yP, zg], [xb + 14, yP, zg], [xb + 0.1, yP, zg]], 2.2, 'r2_cable_rallonge');
    root.add(fi(r2Rep(r2Bride(M, pr.w, pr.h + (puiss ? 1.05 : 0.05), 5.6), [xo - (puiss ? 22 : 3.6), yP, sem], [-1, 0, 0], [0, 0, 1]), 'r2_collier_cable'));      // bride à côté du verrou de la fiche
  });
  // Gaine de l'axe 2 sous la platine : droite dans le passage φ 10,4, puis un coude de 25 vers le presse-étoupe de la face −y du boîtier
  pe(root, [-82, -8, zb], [0, -1, 0], 16, 4.5);
  cab(root, [[-62, 0, Hp + 10.05], ...courbeCable([-62, 0, Hp - 4], [0, 0, -64], [-82, -41, zb], [0, -46, 0], 12), [-82, -38, zb], [-82, -30, zb], [-82, -8.1, zb]], 4.5, 'cable');
  r2Renvoi(M, root, [-62, 0, Hp + 10], 1, 0);                                               // renvoi d'angle : la gaine sort de la platine et part à l'horizontale, vers +y
  // Moteur 2 : fiches à la hauteur des sorties, sanglées sur l'équerre du plat 1 ; chaque rallonge monte à ρ > 116 (hors de la platine, qui tourne sous elle) puis revient sous le plat 1
  const s2 = depart(mo2), c2 = z1 - 3.1, xp = L1 - 27, yq = 35, zq = [z1 - 61.4, z1 - 86.4];     // c2 : axe des rallonges aux colliers, dont le dessus touche le plat 1 ; yq : face de l'équerre
  r2Equerre(M, j1, z1, yq, xp - 22.1, zq, [[21.1, 22], [12.7, 18]]);
  [true, false].forEach((puiss, k) => {
    const a = s2[k], z = zq[k], y = yq + (puiss ? 11.05 : 6.35), pr = paire(j1, puiss, [xp, y, z], [-1, 0, 0], [0, 1, 0]), xs = pr.sortie.x;
    cab(j1, [...courbeCable([L1, a.y + jeu, a.z], [0, 9, 0], [xp + 13, y, z], [8, 0, 0]), [xp + 10.4, y, z]], 3.2, 'r2_cable_moteur');
    cab(j1, puiss ? [[xs - 0.1, y, z], [xs - 4, y, z + 0.8], [xs - 8, y, z + 8], [xs - 9, y - 0.5, 170], [xs - 8, y - 1, 184], [117, 36, 198], [116, 23, 203.4], [113.8, 14.8, c2], [112.4, 13.8, c2], [105.6, 13.8, c2], [101, 8, 203.2], [97, 2.4, 202.2], [92.1, 2.4, zc]]
      : [[xs - 0.1, y, z], [xs - 4, y - 0.4, z + 1], [xs - 7.5, y - 1.5, z + 9], [xs - 7.5, y - 3, 150], [xs - 6, y - 4, 175], [119, 29, 190], [118.5, 15, 199.5], [116, 5.4, c2], [113.6, 4, c2], [106.4, 4, c2], [101, -0.5, 203.2], [97, -2.4, 202.2], [92.1, -2.4, zc]], 2.2, 'r2_cable_rallonge');
    j1.add(fi(r2Rep(r2Agrafe(M, 2.2), [puiss ? 109 : 110, puiss ? 13.8 : 4, c2], [puiss ? 1 : -1, 0, 0], [0, 0, 1]), 'r2_collier_cable'));   // tenue sous le plat 1 : patte vers +y (puissance) ou −y (codeur)
  });
  // Gaine φ 9 sous le plat 1 : embout moulé où les deux rallonges entrent, un collier à agrafe, un renvoi d'angle à 90°, puis la boucle de l'axe 1
  j1.add(fi(at(usine('2r-embout', N, u => u.repere([0, 0, 0], [1, 0, 0]).tour([[0, 0], [5.2, 0, 1.2], [5.2, 10, 2], [0, 10]], { n: 20 })), 82, 0, zc), 'cable'));
  cab(j1, [[82, 0, zc], [74, 0, zc], [64, 0, zc]], 4.5, 'cable');
  j1.add(fi(r2Rep(r2Agrafe(M, 4.5), [73, 0, zc], [1, 0, 0], [0, 0, 1]), 'r2_collier_cable')); r2Renvoi(M, j1, [55, 0, z1], -1, 1);
  // Boucle : angle de 180° (passage de la platine) à θ1 (renvoi du bras), toujours du même côté ; le mou la gonfle quand l'arc est court. Elle part et arrive à l'équerre des renvois.
  const n = machineForte() ? 120 : 48, m = pans(8), boucle = tuyauVif(n, m, 4.5, N), z0 = Hp + 16, p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0];      // z0 : le câble sort du renvoi, à 1,5 mm au-dessus de la platine (dessous du câble : z0 − 4,5)
  // Bouts de la gaine, cachés dans les renvois et visibles dans la vue éclatée (inspecteur)
  const bouts = !K.insp ? [] : [0, 1].map(() => { const g = fi(boutCable(M, 4.5), 'cable'); root.add(g); return g; });
  const maj = q => {
    const dRad = q * DEG - Math.PI, court = 1 - Math.abs(dRad) / (2 * Math.PI);
    const pt = (t, out) => {
      const f = Math.PI + dRad * t, sn = Math.sin(Math.PI * t), rho = 62 - 7 * t * t * (3 - 2 * t) + 12 * court * sn * sn, u = t * 2.2 < 1 ? t * 2.2 : 1, e = u * u * (3 - 2 * u);
      out[0] = rho * Math.cos(f); out[1] = rho * Math.sin(f); out[2] = z0 + (zc - z0) * e;
    };
    for (let i = 0; i <= n; i++) {
      const t = i / n; pt(t, p0); pt(t + 1e-4 < 1 ? t + 1e-4 : 1, p1); pt(t - 1e-4 > 0 ? t - 1e-4 : 0, p2);
      let tx = p1[0] - p2[0], ty = p1[1] - p2[1], tz = p1[2] - p2[2], tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let ax = -ty, ay = tx, al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
      boucle.anneau(i, p0[0], p0[1], p0[2], ax, ay, 0, -tz * ay, tz * ax, tx * ay - ty * ax);
      if (bouts.length && i % n === 0) r2Rep(bouts[i / n], p0, i ? [tx, ty, tz] : [-tx, -ty, -tz], [ax, ay, 0]);
    }
    boucle.fin();
  };
  boucle.mesh.name = 'cable_axe1'; root.add(fi(boucle.mesh, 'cable'));
  return maj;
}
// Articulation du 2R (construction proposée, docs/NOMENCLATURES.md § 5.2) : réducteur harmonique Harmonic Drive CSF-8-50-2XH-F (CSF mini, bride carrée) posé
// sur le plat porteur (dessus en P0, épaisseur e), sa bride de sortie sous le plat mené (Pup) ; servomoteur FANUC β0.2iS (□40) suspendu sous le plat porteur
// par une lanterne (r2Lanterne : vissée aux deux trous φ 4,5 de la bride du moteur, quatre piliers). Catalogue CSF mini, tab. 184-1 : 24,5 de la face de sortie à la face côté moteur de la bride carrée ; bride de sortie φ20.
// Déduit : l'alésage du générateur d'onde (φ3 H7) ne reçoit pas l'arbre φ8 du moteur, un accouplement à soufflet les relie ; s'il manque de la place
// (moins de 24,5 entre les deux plats), la bride carrée descend dans le plat porteur (cas gardé par le calcul, plus utilisé : build2R met le plat 2 à 24,5) ; s'il en reste
// (axe 1), une cale φ20 la comble sous le plat mené. Le plat porteur est alésé φ 26 : centrage du carter, passage du moyeu d'entrée et de l'accouplement, qui est creux.
// Site : organes réels (hd8xh, servo40) ; fichier autonome : leurs replis (CSF-20-30-2UH × 0,55, β0.4iS × 2/3), aux mêmes faces de montage.
function axe2R(K, M, i, porteur, mene, x, P0, e, Pup) {
  const H = ORG.hd8xh, Mo = ORG.servo40, C = 24.5, hL = 32, k = ecoRapport(DYN.r2.vmax[i]);
  const zb = P0 - Math.max(0, C - (Pup - P0)), sortie = zb + C, onde = sortie - (H.z[1] - H.z[0]);      // face côté moteur de la bride carrée, face de sortie, bout du générateur d'onde
  organ(K, M, 'hd8xh', porteur, { pos: [x, 0, sortie - H.z[1]], dir: [0, 0, 1], i, k: -8 });
  if (Pup - sortie > 0.2) { const cale = fi(at(usine('2r-cale|' + (Pup - sortie).toFixed(2), M.usin, u => u.plaque(cercle(0, 0, 10, 40), Pup - sortie, { c: 0.3, trous: polaire(7.75, [0, 90, 180, 270]).map(([px, py]) => ({ x: px, y: py, r: 1.6, c: 0.1 })) })), 0, 0, sortie), 'cale_sortie'); cale.userData.coupe = 'alu'; mene.add(cale); }
  const fl = P0 - e - hL, mo = organ(K, M, 'servo40', porteur, { pos: [x, 0, fl + (Mo.appui || 0)], dir: [0, 0, -1], i });     // bride du moteur en fl, arbre vers le haut
  // Lanterne d'une pièce, tenue par les trous de la bride du moteur (deux vis M4) et vissée sous le plat porteur (cellule.js)
  r2Lanterne(M, K.live, porteur, x, fl, hL, Mo, mo);
  // Accouplement à soufflet (deux moyeux à serrage, soufflet d'acier), du bout de l'arbre moteur (9 mm engagés) à 1 mm du générateur d'onde ; tourne avec l'arbre
  const a0 = fl - Mo.z[0] - 9, a1 = onde - 1, L = a1 - a0, soufflet = [[7.5, 0], [7.5, 6]];
  if (machineForte()) for (let s = 1; s <= 72; s++) soufflet.push([6.8 + 0.6 * Math.cos(s / 6 * Math.PI), 6 + s * (L - 12) / 72]);      // six plis arrondis
  else for (let s = 0; s < 6; s++) soufflet.push([6.2, 6 + (s + 0.5) * (L - 12) / 6], [7.4, 6 + (s + 1) * (L - 12) / 6]);
  soufflet.push([7.5, L - 6], [7.5, L]);
  // creux : alésage φ 8 du moyeu bas pour l'arbre du moteur, φ 3 du moyeu haut pour la queue du générateur d'onde, soufflet vide entre les deux
  const creux = [[4, 0], ...soufflet, [1.5, L], [1.5, L - 6], [5.2, L - 6], [5.2, 6], [4, 6], [4, 0]];
  const acc = at(new THREE.Group(), x, 0, a0); acc.add(fi(pxRev(creux, M.metal, { open: true, f: 0, seg: 48 }), 'accouplement'), fi(at(cyl('z', 1.5, 7, M.metal, { f: 0.2 }), 0, 0, L - 1), 'accouplement')); porteur.add(acc);
  if (K.live && !K.insp) K.spin.push({ nom: 'accouplement', o: acc, f: q => -k * q[i] * DEG });
  return mo;
}
// 2R : bras de labo à entraînement direct. Platine sur deux flasques ; à chaque axe, un servomoteur AC suspendu sous le plat et un Harmonic Drive dessus (axe2R) ; deux plats usinés
// de L1 et L2 (poches en treillis, vis noyées) ; porte-stylo à ressort dont la pointe touche z = 0. Écorché : pièces d'aluminium coupées (COUPE.r2), organes entiers.
function build2R(M, K) {
  const R = R2, root = new THREE.Group(), Hp = 170, s1 = 0.72, s2 = 0.61; root.userData.seg = 0; Usinage.filets = !!K.insp && machineForte();
  // dessous du plat 1 (hauteur d'origine) et du plat 2 : 24,5 mm au-dessus du plat 1, la hauteur du CSF-8-50-2XH-F entre ses deux faces de montage (catalogue CSF mini,
  // tab. 184-1). La hauteur d'origine (23,2) noyait sa bride carrée de 1,3 mm dans le plat 1.
  const z1 = Hp + 10 + 38 * s1, z2 = z1 + 12 + Math.max(38 * s2, 24.5);
  pxSocle2R(root, M, Hp);
  const j1 = new THREE.Group(); j1.userData.seg = 1; root.add(j1);
  const j2 = at(new THREE.Group(), R.L1, 0, 0); j2.userData.seg = 2; j1.add(j2);
  const mo1 = axe2R(K, M, 0, root, j1, 0, Hp + 10, 10, z1), mo2 = axe2R(K, M, 1, j1, j2, R.L1, z1 + 12, 12, z2);
  ringAt(K, M, 0, root, 'z', 34 * s1 + 2, [0, 0, Hp + 10 + 5 * s1]);
  K.badge(0, root, [0, 0, Hp - 55], 44, 34);
  K.joint(0, root, { pos: [0, 0, z1 + 18], axis: [0, 0, 1], d0: [1, 0, 0], r: 96, lab: [-30, -80, z1 + 40] });
  // Moyeux : 4 vis M3 lamées sur φ 15,5 (bride de sortie du réducteur). Plat 1 alésé φ 26 sous le réducteur de l'axe 2 (centrage du carter, passage de l'accouplement), percé pour ses vis de bride
  const moyeu = [{ x: 0, y: 0, r: 3, prof: 3.5, c: 0.6 }, ...polaire(7.75, [0, 90, 180, 270]).map(([x, y]) => ({ x, y, r: 1.7, R: 3, h: 3.4 }))], bride = (x, ang, o) => polaire(18.75, ang).map(([px, y]) => Object.assign({ x: x + px, y }, o));
  const plat = (p, z, o) => { o.userData.coupe = 'alu'; p.add(fi(at(o, 0, 0, z), 'plat_alu')); };
  plat(j1, z1, brasUsine('2r-plat1', R.L1, 34, 30, 12, M.usin, { x0: 40, x1: 157, n: 4, h: 8,
    trous: [...moyeu, { x: R.L1, y: 0, r: 13, c: 0.8, n: 48 }, ...bride(R.L1, [45, 225], { r: 1.7 }), ...bride(R.L1, [135, 315], { r: 1.6, prof: 6 }), { x: R.L1 - 32, y: 0, r: 4.05, prof: 6.2, n: 24 }, ...polaire(25, [0, 90, 180, 270]).map(([x, y]) => ({ x: R.L1 + x, y, r: 2.05, prof: 8, bas: true })),
      ...[-4, 4].flatMap(d => polaire(R2_BUTEE.rho + d, [R2_BUTEE.ang - 180])).map(([x, y]) => ({ x, y, r: 1.55, prof: 3.5, bas: true }))] }));
  ringAt(K, M, 1, j1, 'z', 34 * s2 + 2, [R.L1, 0, z1 + 12 + 5 * s2]);
  K.badge(1, j1, [R.L1, 0, z1 - 50], 36, 30);
  K.joint(1, j1, { pos: [R.L1, 0, z2 + 16], axis: [0, 0, 1], d0: [1, 0, 0], r: 82, lab: [R.L1, -70, z2 + 36] });
  plat(j2, z2, brasUsine('2r-plat2', R.L2, 27, 23, 10, M.usin, { x0: 32, x1: 124, n: 4, h: 6.5,
    trous: [...moyeu, { x: R.L2, y: 0, r: 10.6, c: 0.5, n: 40 }, ...polaire(16, [45, 135, 225, 315]).map(([x, y]) => ({ x: R.L2 + x, y, r: 2.05, prof: 9 })), ...[27.4, 36.6].map(x => ({ x, y: 0, r: 1.55, prof: 3.3, bas: true }))] }));
  // Porte-stylo à ressort au bout du plat 2 : une tige rectifiée φ 12 coulisse dans une douille à billes à bride [THK-LMF] LMF12UU (φ 21 × 30, bride φ 42 × 6, quatre lamages 4,5 / 8 × 4,4 sur
  // φ 32) ; un ressort, entre la douille et une bague d'arrêt DIN 705 (φ 12 / 22 × 12), la pousse vers la feuille ; une seconde bague la retient en haut. Un écrou moleté serre le porte-mine.
  // Le stylo à bague orange est l'outil : il écrit sur la feuille. Montage déduit ; seules les cotes de la douille et des bagues sont au catalogue.
  const ps = at(new THREE.Group(), R.L2, 0, 0), zf = z2 + 10, zc = zf + 6 + 2.5, zb = 118; j2.add(ps); ps.userData.outil = true;
  const bague = (u, z) => u.tour([[6.02, z], [11, z, 0.8], [11, z + 12, 0.8], [6.02, z + 12]], { n: 28 });
  const joints = at(usine('lmf12uu-joints', M.rubber, u => { [0.4, 28.4].forEach(z => u.tour([[6.1, z], [8.9, z], [8.9, z + 1.2], [6.1, z + 1.2]], { n: 28 })); }), 0, 0, zf - 24), lmf = usine('lmf12uu', M.metal, u => { u.plaque(cercle(0, 0, 21, 48), 6, { z: 24, c: 0.5, trous: [{ x: 0, y: 0, r: 8.9, n: 28 }, ...polaire(16, [45, 135, 225, 315]).map(([x, y]) => ({ x, y, r: 2.25, R: 4, h: 4.4 }))] }); u.tour([[8.9, 0], [10.5, 0, 0.6], [10.5, 24], [8.9, 24]], { n: 40 }); });
  lmf.userData.coupe = joints.userData.coupe = 'pose';
  addFi(ps, 'porte_stylo', at(lmf, 0, 0, zf - 24), joints,
    usine('2r-tige-stylo', M.metal, u => { u.tour([[0, 60], [6, 60], [6, zc + 15, 1], [0, zc + 15]], { n: 28 }); bague(u, zb); bague(u, zc); }),
    usine('2r-mandrin', M.anod, u => { u.tour([[0, 22], [5, 22], [6, 24.5], [6, 43], [7.4, 43], [9, 45], [0, 45]], { n: 24 }); u.plaque(contourMolete(8.6, 9.1, 30), 11, { z: 45, c: 0.4 }); u.tour([[0, 56], [8.4, 56], [6.6, 60], [0, 60]], { n: 24 }); }),
    at(ressort(7.8, zf - 24 - (zb + 12), 9, 1.1, M.metal), 0, 0, zb + 12));
  if (K.live) { groupePose(j2, 'porte_stylo').add(...lotVis(M, 4, 10, polaire(16, [45, 135, 225, 315]).map(([x, y]) => [R.L2 + x, y, zf + 1.6])));
    addFi(ps, 'porte_stylo', usine('2r-bagues-six', pxm('hole'), u => [zb, zc].forEach(z => u.repere([0, -11.03, z + 6], [0, -1, 0]).face(cercle(0, 0, 1.75, 6), [], 0, 1)))); }
  // raccord de l'air ou de la colle des ateliers, vissé sous le plat à côté de la douille : le tuyau des outils y arrive (planarTools)
  addFi(ps, 'porte_stylo', at(usine('2r-raccord', M.metal, u => { u.plaque(cercle(0, 0, 3.6, 6), 4, { z: 5, c: 0.4 }); u.tour([[0, 0], [2.9, 0, 0.5], [2.9, 5], [0, 5]], { n: 18 }); }), 0, 17, z2 - 9));
  // stylo (celui du 3R) : pointe à bille, corps noir pris dans le mandrin, bague orange, la couleur de l'outil
  const pen = at(new THREE.Group(), R.L2, 0, 0); j2.add(fi(pen, 'stylo'));
  if (K.live) pen.add(usine('2r-mine', M.metal, u => u.tour([[0, 0], [0.35, 0], [0.8, 1], [1.15, 4], [2.1, 9.4], [2.1, 10.4], [0, 10.4]], { n: 20 })), usine('2r-corps', M.dark, u => u.tour([[0, 10.2], [2.3, 10.2], [4.5, 18.2], [4.9, 19.4], [4.9, 22], [0, 22]], { n: 28 })),
    usine('2r-bague', M.tool, u => u.tour([[4.7, 19.6], [5.2, 19.6, 0.15], [5.2, 21, 0.15], [4.7, 21]], { n: 28 })));
  else pen.add(at(new THREE.Mesh(geo('pen', () => new THREE.ConeGeometry(6, 22, 20).rotateX(-Math.PI / 2)), M.tool), 0, 0, 11));
  const tools = planarTools(M, R.L2, pen, j2, K.live, z2 - 11, 17);                 // ateliers : buse de colle ou ventouse à vérin à la place du stylo
  const tcp = at(new THREE.Object3D(), R.L2, 0, 0); tcp.name = 'tcp'; j2.add(tcp);
  K.triad(j1, 80); K.triad(j2, 64);
  const zb1 = z1 + 6, zb2 = z2 + 5;
  K.bone(root, [0, 0, 0], [0, 0, zb1]); K.sym(root, [0, 0, z1 - 14], [0, 0, 1]);
  K.bone(j1, [0, 0, zb1], [R.L1, 0, zb1], T.skC1); K.sym(j1, [R.L1, 0, z1 + 24], [0, 0, 1]); K.dim(j1, [R.L1 / 2, 0, zb1], 'L<sub>1</sub> · 200 mm', 'c1');
  K.bone(j2, [0, 0, zb1], [0, 0, zb2]); K.bone(j2, [0, 0, zb2], [R.L2, 0, zb2], T.skC2); K.bone(j2, [R.L2, 0, zb2], [R.L2, 0, 0]); K.dim(j2, [R.L2 / 2, 0, zb2], 'L<sub>2</sub> · 150 mm', 'c2');
  if (K.live) r2Pieces(M, root, j1, j2, Hp, z1, z2, R.L1);                                    // butées, visserie des brides, repères de zéro (src/postes/cellule.js)
  const boucle = K.live ? cablage2R(K, M, root, j1, Hp, z1, mo1, mo2) : null; let bq = null;
  if (boucle) boucle(bq = 0);                                                                  // la boucle est dessinée tout de suite : l'inspecteur n'appelle pas set()
  Usinage.filets = false;
  return { root, tcp, tool: tools.set, cupZ: tools.cupZ, souffle: tools.souffle, set(q) { j1.rotation.z = q[0] * DEG; j2.rotation.z = q[1] * DEG; if (boucle && q[0] !== bq) boucle(bq = q[0]); } };
}
// Câbles internes du SR-3iA (écorché, inspecteur). [FANUC-SR] ne publie que la gaine annelée extérieure (fig. 3.1 (a)), qui va du dessus du coffret
// arrière du socle (x −105) au capot du bras 2, où elle entre sur l'axe J2 (CAO : x 250, z 620 à 631) : le tracé intérieur est déduit. Socle : du pied
// de la gaine au moteur J1 et au bornier du boîtier à piles. Bras 2 : du bout de la gaine aux moteurs J3 et J4 (connecteurs sur leur face tournée vers
// l'axe J2, près de l'arrière : le modèle de la vis n'a pas les leurs), et, le long de l'axe J2, jusqu'au moteur J2 que porte le bras 1 : sur l'axe,
// les deux tronçons restent bout à bout quel que soit l'angle. Moteurs J1 et J2 : leurs points de branchement (ORG.cx). Puissance en noir, codeur en gris.
// Vis de fixation d'un β0.2/5000iS : deux M4 × 10 (ISO 4762, tête φ 7 × 4) par ses deux trous φ 4,5, sur φ 46 à 45°. [FANUC-BIS] éd. 08, § 1.3.3.1, p. 50, vue de côté : les deux
// coins du corps sont dégagés en équerre sur toute sa longueur, à 5 mm de la face d'appui (cote « 5 ») : la tête y descend et serre 5 mm de bride (z_en de la fiche
// servomoteur_fanuc_b02is.json). La vis dépasse de 5 mm sous la bride, dans le taraudage du support. Longueur déduite. g : le moteur (organ).
function visBrideB02(M, g, fiche) {
  const v = fi(new THREE.Group(), fiche); v.position.copy(g.position); v.quaternion.copy(g.quaternion); v.userData.ex = [[0, 0, 1], ORG.servo40.L + 70, 1]; g.parent.add(v);
  const zt = 5, L = 10, d = 23 / Math.SQRT2;
  [[d, d], [-d, -d]].forEach(([x, y]) => { const t = pxVis(3.5, [x, y, zt], [0, 0, 1], M.metal); t.scale.z = 4 / 3.85; v.add(t, at(cyl('z', 2, L, M.metal, { f: 0.2 }), x, y, zt - L)); });
  return v;
}
const ROLL_J2 = 90, COLLET_B02 = 7.5;
// Douille de réduction entre l'arbre d'un moteur (rayon rs) et l'alésage φ 12 du moyeu d'entrée du CSF-20-30-2UH ([HD-CSF-C]) : du bout de l'arbre au ras du moyeu (le moteur
// est reculé de `recul` derrière lui). DÉDUITE : FANUC ne dessine pas l'accouplement. Elle tourne avec le rotor. mo : le moteur (organ), mod : sa clé.
function douilleArbre(M, mo, mod, rs, recul) {
  const z0 = ORG[mod].z[0], L = -recul - 0.3 - z0, pr = [[rs, 0], [6, 0], [6, L], [rs, L], [rs, 0]];
  const m = new THREE.Mesh(geo('douille|' + rs + '|' + L, () => new THREE.LatheGeometry(pr.flatMap((p, k) => k && k < 4 ? [p, p] : [p]).map(([r, z]) => new THREE.Vector2(r, z)), pans(48)).rotateX(Math.PI / 2)), M.metal);
  mo.userData.rot.add(fi(at(m, 0, 0, z0), 'douille_arbre'));
}
function cablesScara(K, M, P) {
  const mats = [M.gaine || M.cable, M.gaineG || M.cable], A = new THREE.Matrix4();
  const fil = (p, pts, k) => p.add(fi(cableRond(adoucir(pts, 6), 2.4, mats[k % 2], 40, SERRE), 'cable'));
  const depart = ({ g, mod }, seg) => { seg.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false); A.copy(seg.matrixWorld).invert().multiply(g.matrixWorld);
    return ((ORG[mod] || {}).cx || []).map(c => { const y0 = K.insp && c[3] ? c[3] : c[1]; return [V3(c[0], y0, c[2]).applyMatrix4(A), V3(c[0], y0 + 6, c[2]).applyMatrix4(A)]; }); };
  const mot = i => (K.mot || []).find(m => m.i === i);
  const base = ecorcheSeul(K, 0, P.root), m1 = mot(0), m2 = mot(1);
  // Moteur J1 : ses fiches regardent l'angle arrière du fût (roll de l'axe, buildScara) ; les deux câbles longent la paroi, passent la fenêtre du coffret sous la
  // portée du fût (z 322,8), côté +y (le bloc d'électrovannes est en −y), et vont droit au serre-câble de la plaque arrière (dosSocleSR : y 36, z 336), où entre le câble de la baie.
  // De là, deux câbles (puissance et signaux des axes 2 à 4) montent au presse-étoupe du toit (x −104,5) et partent dans la gaine, avec celui des piles : trois câbles en triangle (r 3,2).
  const versPlaque = [[[-70, 26, 305], [-86, 25, 318], [-104, 32, 331], [-118, 36, 338.6], [-125.6, 36, 338.8]],
    [[-73.5, 40.5, 277], [-72.5, 34, 296], [-80, 31, 306], [-90, 35, 317], [-108, 39, 330], [-125.6, 38.4, 334.4]]];
  if (m1) depart(m1, P.root).forEach(([a, b], k) => fil(base, [a, V3().lerpVectors(a, b, 1 / 3), ...versPlaque[k % 2]], k));
  [[33.2, 335.6, -101.3, 0], [35.2, 332.2, -106.1, 2.8]].forEach(([y, z, x, y1], k) => fil(base, [[-125.6, y, z], [-118, y, z], [-108 - 2 * k, 25 + 3 * k, z + 8], [x - 1, 11 + 4 * k, 358], [x, y1, 378], [x, y1, 388]], k));
  if (ORG.piles4c) fil(base, [[-73.5, -25.3, 278.6], [-66, -25.3, 288], [-75, -9, 344], [-104, -5, 372], [-106.1, -2.8, 380], [-106.1, -2.8, 388]], 1);       // bornier du boîtier à piles (site) : tête de la 1re vis du bornier −y
  // Bras 2 : les six câbles des moteurs J2, J3 et J4 montent au presse-étoupe du capot, au-dessus de l'axe J2, où ils finissent en couronne (r 6, un tous les 60°) dans le trou
  // du capot (φ 18, sur l'axe du presse-étoupe, penché de 30° vers l'arrière : gaineSR) ; chacun y arrive par son rayon (point d'approche à r 16).
  const bout = (e, z = 160) => { const t = (30 + 60 * e) * DEG, c = Math.cos(t), s = Math.sin(t), p = (r, h) => [r * c * 0.866 - 0.5 * h, r * s, 181 + 0.5 * r * c + 0.866 * h]; return [[16 * c, 16 * s, z], p(7, -11), p(6, 1.5)]; };
  // Moteur J2 (dans le bras 2, connecteurs vers l'arrière) : chaque câble se relève au ras de sa fiche, sous la paroi arrière du capot (r 59,3)
  // (plafond du capot : z 138 à x −50, 155 à x −30, 169 à x −12)
  if (m2) depart(m2, P.j2).forEach(([a, b], k) => { const s = k ? -1 : 1;
    fil(ecorcheSeul(K, 1, P.j2), [a, V3().lerpVectors(a, b, 0.4), V3(a.x - 3.5, a.y, a.z + 6), V3(a.x + 1, a.y + 4 * s, a.z + 17.6), [-30, 6 * s, 120 + 10 * k], ...bout(k ? 3 : 2, 158)], k); });
  // Moteurs J3 et J4 (repère de la vis : l'axe J2 y est en x = L2 = 200) ; hauteur de leur arrière : bride (poulie + largeur + plaque et frein J3) + 64
  const [xm, , , bp, e3, f3] = ORG[P.VIS].poulies, xa = SCARA.L2;
  // Site : vrais moteurs (P.motVis), les câbles partent du bout de leurs fiches. B : point du repère du bras 2 → repère de la vis.
  const B = ([x, y, z]) => [xa - x, -y, z + 15];
  (P.motVis || []).forEach(({ g, mod, i }) => depart({ g, mod }, P.vis).forEach(([a, b], k) => {
    const pts = i === 2
      // J3 : fiches vers l'arrière ; au-dessus du moteur J2, puis vers le presse-étoupe par +y
      ? [a, b, V3(b.x + 10, b.y + (k ? 0 : 4), b.z + 10 - 2 * k), B(k ? [22, 30, 168] : [34, 14, 166]), ...bout(k ? 1 : 0).map(B)]
      // J4 : fiches à 45° vers le nez ; demi-tour (le câble du bas contourne la fiche du haut par −y), puis le couloir de 12 mm entre les deux moteurs, au-dessus du
      // moteur J4 (z 154) et le long du moteur J3 (y ≥ 6), et le presse-étoupe par −y
      : k ? [a, b, B([144, 20, 152]), B([138, 14, 164]), B([126, 6, 168]), B([100, 2, 169]), B([60, -8, 172]), B([22, -30, 168]), ...bout(4).map(B)]
        : [a, b, B([143, 8, 130]), B([140, -4, 142]), B([130, -4, 158]), B([100, -1, 161]), B([60, -3, 166]), B([34, -14, 166]), ...bout(5).map(B)];
    fil(P.vis, pts, k);
  }));
  if (!(P.motVis || []).length) [[-26, 64 + bp + (e3 || 0) + (f3 || 0) + 64], [26, 88 + bp + 64]].forEach(([y, zr]) => [0, 1].forEach(k => {
    const yk = y + 8 * k - 4;
    // sous la paroi du capot (site : coque de 3 mm), puis par son trou jusqu'au presse-étoupe (repère du bras 2 : z = z de la vis − 15)
    fil(P.vis, [[xm + 20.5, yk, zr - 14], [xm + 27, yk, zr - 14], [xm + 42, yk * 0.5, zr + 8], [xa - 26, 2 * k - 1, 196], [xa - 5, k - 0.5, 193], [xa - 3 * k + 1.5, 0, 214]], k);
  }));
}
// SCARA : FANUC SR-3iA (bras 1 allongé de 200 à 250 mm par outils/modeles/faire_atelier_glb.py) sur une rehausse en acier de 216 mm.
// Sa bride tombe 66 mm au-dessus du point piloté : la pince (ou la visseuse) de l'atelier s'y fixe. La tige cannelée coulisse (d3) et tourne (q4).
// Petites pièces fixes d'un groupe fondues en une maille par matière : un appel de dessin par matière au lieu d'un par vis. L'inspecteur garde les pièces séparées.
function fondre(K, g) {
  if (K.insp || !K.live) return g;
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), A = new THREE.Matrix4(), N = new THREE.Matrix3(), v = V3(), par = new Map(), out = [];
  g.traverse(m => { if (m.isMesh) par.set(m.material, (par.get(m.material) || []).concat(m)); });
  par.forEach((L, mat) => {
    const pos = [], nor = [], uv = [];
    L.forEach(m => {
      const a = m.geometry.attributes, ix = m.geometry.index, n = ix ? ix.count : a.position.count; A.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(A);
      for (let i = 0; i < n; i++) { const k = ix ? ix.getX(i) : i;
        v.fromBufferAttribute(a.position, k).applyMatrix4(A); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, k).applyMatrix3(N).normalize(); nor.push(v.x, v.y, v.z);
        if (a.uv) uv.push(a.uv.getX(k), a.uv.getY(k)); else uv.push(0, 0); }
    });
    out.push(new THREE.Mesh(geoTri(pos, nor, uv), mat));
  });
  g.clear(); out.forEach(m => g.add(m)); return g;
}
// Tracé d'un câble souple par des points : la courbe est détendue sur une longueur s (lissage gaussien), sans coude plus serré que ce que la gaine supporte ; les bouts et leur direction sont gardés
function adoucir(pts, s) {
  const C = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), false, 'centripetal'), L = C.getLength(), n = Math.max(16, Math.round(L / 2)), P = C.getSpacedPoints(n).map(p => p.toArray()), e = L / n;
  for (let t = Math.round(2 * s * s / (e * e)); t > 0; t--) { let a = P[1]; for (let i = 2; i < n - 1; i++) { const b = P[i], c = P[i + 1]; P[i] = b.map((v, k) => v + 0.25 * (a[k] + c[k] - 2 * v)); a = b; } }
  return P.map(p => p.map(v => +v.toFixed(3)));
}
// Câble rond (section à 12 pans, 28 sur une machine forte) par des points ; cordon de soudure d'angle (côté c) le long d'un tracé [x, y, nx, ny] au sol, n vers le dehors
const cableRond = (pts, r, mat, seg = 48, ecart = 3 * r) => new THREE.Mesh(geo('cable|' + pts + '|' + r + '|' + seg + '|' + ecart, () => tubeCable(souple(pts, r, ecart), r, seg, 12)), mat);
// Lien de serrage autour de plusieurs câbles de rayon r (chemins : leurs points), à la fraction u du premier : enveloppe des sections, large de 2,5
function lienCables(chemins, r, u, mat) {
  const C = chemins.map(P => new THREE.CatmullRomCurve3(adoucir(P, 4).map(p => V3(...p)), false, 'centripetal')), c = C[0].getPointAt(u), t = C[0].getTangentAt(u), S = C.map(q => q.getSpacedPoints(200).reduce((a, p) => p.distanceTo(c) < a.distanceTo(c) ? p : a));
  const x = S[S.length - 1].clone().sub(c).addScaledVector(t, -S[S.length - 1].clone().sub(c).dot(t)).normalize(), y = t.clone().cross(x), P = e => hull2(S.flatMap(s => { const v = s.clone().sub(c); return pxDisc(r + e, 28).map(p => [v.dot(x) + p[0], v.dot(y) + p[1]]); }));
  const g = new THREE.Group(); g.add(pxExt(P(0.9), 2.5, mat, { b: 0.25, cuts: [P(0.02)] }), pxBox(4, 3, 4, mat, S[S.length - 1].distanceTo(c) / 2, r + 2, 0, 0.5));
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, t)); g.position.copy(c); return g;
}
// Machine forte : les vagues de solidification du cordon, un croissant tous les 2,1 mm environ (soudage MAG à la main, DÉDUIT), jamais deux pareils
const cordonSoude = (tr, c, mat, ferme) => new THREE.Mesh(geo('cordon|' + tr + '|' + c + '|' + (ferme ? 1 : 0), () => {
  let S = [[-0.2, 1.05], [0.3, 0.86], [0.62, 0.62], [0.86, 0.3], [1.05, -0.2]], G = null; const p = [], ix = [];
  if (machineForte()) {
    S = [[-0.2, 1.05], [0.08, 0.96], [0.3, 0.86], [0.48, 0.75], [0.62, 0.62], [0.75, 0.48], [0.86, 0.3], [0.96, 0.08], [1.05, -0.2]]; G = [];
    const T = []; let s = 0, v = 0, l = 2.1, w = 0;
    for (let i = 0; i < (ferme ? tr.length : tr.length - 1); i++) { const a = tr[i], b = tr[(i + 1) % tr.length], L = Math.hypot(b[0] - a[0] + (b[2] - a[2]) * c, b[1] - a[1] + (b[3] - a[3]) * c), m = Math.max(1, Math.ceil(L / 0.42));
      for (let j = 0; j < m; j++) { const t = j / m, nx = a[2] + (b[2] - a[2]) * t, ny = a[3] + (b[3] - a[3]) * t, q = Math.hypot(nx, ny); T.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, nx / q, ny / q]); G.push([v / l, w]); v += L / m; if (v > l) { v -= l; s++; const r = Math.sin(12.9898 * s + tr[0][0]) * 43758.5453; l = 1.8 + 0.7 * (r - Math.floor(r)); w = 0.05 * (r * 7 - Math.floor(r * 7)); } } }
    if (!ferme) { T.push(tr[tr.length - 1]); G.push([0, 0]); } tr = T;
  }
  const n = tr.length, k = S.length;
  tr.forEach(([x, y, nx, ny], i) => S.forEach(([a, z], j) => { const e = G ? (() => { const f = (G[i][0] + 1 - 0.9 * (Math.abs(j / (k - 1) - 0.5) * 2) ** 2 * 0.5) % 1, d = Math.min(j, k - 1 - j) / 2; return c * Math.min(1, d) * (0.085 * Math.sqrt(1 - (2 * f - 1) ** 2) - 0.06 + G[i][1]); })() : 0, r = a * c + e * 0.7, h = z * c + e * 0.7; p.push(x + nx * r, y + ny * r, h); }));
  for (let i = 0; i < (ferme ? n : n - 1); i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = ((i + 1) % n) * k + j; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }), mat);
// ---------- Habillage commun des deux SR-3iA (SCARA, et Plan 3R à l'échelle s = 0,75) ----------
// La CAO publique du SR-3iA dessine la gaine, les prises et les raccords par des volumes simplifiés (bague jaune, soufflets à facettes) : ils sont retirés des modèles
// (faire_atelier_glb.py, sans_habillage) et redessinés ici d'après le manuel FANUC B-84024EN/08 : fig. 3.3 (a) (gaine et ses deux embouts), fig. 5.2 (b) vue A (plaque arrière, câble
// H202) et vue C (dessus du capot), fig. 7.2.3 (a). Les cotes marquées DÉDUIT sont lues sur ces figures, à l'échelle des cotes du robot : FANUC ne les donne pas.
//
// Presse-étoupe à spirale antipli : contre-écrou, corps et écrou à six pans (34 sur plats, DÉDUIT), dôme. Axe z, posé en z = 0 ; la gaine ou le câble (rayon rc) en sort à 30 s.
function presseEtoupeSR(K, M, s, rc = 10) {
  const g = fi(new THREE.Group(), 'presse_etoupe'), m = K.live ? M.gaine || M.cable : M.shell, j = K.live ? M.rubber : M.shell;
  const hex = (z0, z1) => at(pxExt(pxDisc(34 * s / Math.sqrt(3), 6), (z1 - z0) * s, m, { b: 0.9 * s }), 0, 0, (z0 + z1) / 2 * s);
  const rev = (P, mat, f) => pxRev(P.map(([r, z]) => [r * s, z * s]), mat, { open: true, f: f * s, seg: 36 });
  g.add(rev([[12, 0], [18.4, 0], [18.4, 1.8], [12, 1.8]], j, 0.3), hex(1.8, 10.5), rev([[13, 10.3], [15.2, 10.3], [15.2, 13], [13, 13]], m, 0.2), hex(12.8, 24),
    rev([[rc, 23.8], [16.4, 23.8], [16.4, 26.6], [rc + 4.4, 30], [rc + 0.1, 30], [rc + 0.1, 24]], m, 1.4));
  return fondre(K, g);
}
// Gaine extérieure des câbles : du toit du coffret au dessus du capot du bras 2, par-dessus le bras 1. FANUC : tuyau LISSE φ 20 entre deux spirales antipli de 11 spires environ, au pas de
// 9,5 mm, qui s'affinent (fig. 3.3 (a) ; cotes DÉDUITES). Les deux presse-étoupes sont fixes : l'un vertical, sur le coffret, l'autre sur le capot, d'équerre sur sa pente (30° vers l'arrière), et
// il tourne avec le bras 2. Entre eux la gaine est une lame élastique de longueur constante : une courbe de Bézier tangente aux deux bouts, mise à la longueur, puis détendue par des pas
// de flexion et de rappel des longueurs (20 tronçons ; sans mémoire : la même posture donne toujours le même tracé). Rayon de courbure minimal sur toute la course du SCARA : 38 mm,
// 24 mm au 3R (vérifié sur les butées). DÉDUIT : FANUC ne publie pas le tracé de la gaine en mouvement. P.porte : le groupe qui porte le capot. o : s (échelle), x et z du presse-étoupe du
// coffret (repère du robot), zc : hauteur du dessus du capot sur l'axe 2 (repère du bras 2), h0 : tension de la courbe à q = 0. Rend maj(q1, q2).
const SPIRALE_SR = { tours: 11, pas: 9.5, seg: 22, m: 6 };
function gaineSR(K, M, P, o) {
  const { root, j1, j2, porte } = P, s = o.s, R = 10 * s, inc = 30 * DEG, zp = 26 * s, n = 20, mat = K.live ? M.gaine || M.cable : M.shell, si = Math.sin(inc), ci = Math.cos(inc), sub = machineForte() ? 8 : 3;
  root.add(at(presseEtoupeSR(K, M, s), o.x, 0, o.z));                      // hors des groupes coupés par l'écorché, comme la gaine : on ne coupe pas les pièces du commerce
  porte.add(at(pxDir(presseEtoupeSR(K, M, s), [-si, 0, ci]), 0, 0, o.zc));
  const m = sub * n, L1 = j2.position.x, zB = j1.position.z + j2.position.z + o.zc, X = new Float64Array(3 * (n + 1)), Y = new Float64Array(X.length), A = [o.x, 0, o.z + zp], B = [0, 0, 0], d = [0, 0, 0];
  const bouts = (q1, q2) => { const a = (q1 + q2) * DEG; d[0] = -si * Math.cos(a); d[1] = -si * Math.sin(a); d[2] = ci;
    B[0] = L1 * Math.cos(q1 * DEG) + zp * d[0]; B[1] = L1 * Math.sin(q1 * DEG) + zp * d[1]; B[2] = zB + zp * d[2]; };
  const bezier = h => { let L = 0;
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, a = u * u * (u + 3 * t), b = t * t * (t + 3 * u); let q = 0;
      for (let k = 0; k < 3; k++) { const v = a * A[k] + b * B[k] + 3 * u * t * h * (u * (k === 2 ? 1 : 0) + t * d[k]), w = i ? v - X[3 * i - 3 + k] : 0; X[3 * i + k] = v; q += w * w; }
      L += Math.sqrt(q); }
    return L; };
  bouts(0, 0); const L0 = bezier(o.h0), e0 = L0 / n, dec = [0, 0, 0]; let L = L0, e = e0;      // dec, L : l'éclaté de l'inspecteur écarte les deux presse-étoupes, la gaine s'allonge d'autant (K.lier)
  const detendre = () => {
    for (let k = 0; k < 3; k++) { X[3 + k] = A[k] + (k === 2 ? e : 0); X[3 * n - 3 + k] = B[k] + e * d[k]; X[3 * n + k] = B[k]; }
    for (let t = 0; t < 80; t++) {
      Y.set(X); for (let i = 6; i <= 3 * n - 4; i++) X[i] += 0.06 * (4 * (Y[i - 3] + Y[i + 3]) - 6 * Y[i] - Y[i - 6] - Y[i + 6]);
      for (let c = 0; c < 4; c++) for (let i = 1; i < n - 1; i++) {
        const a = 3 * i, x = X[a + 3] - X[a], y = X[a + 4] - X[a + 1], z = X[a + 5] - X[a + 2], l = Math.sqrt(x * x + y * y + z * z), g = (l - e) / l / 2, ga = i === 1 ? 0 : i === n - 2 ? 2 * g : g, gb = i === n - 2 ? 0 : i === 1 ? 2 * g : g;
        X[a] += x * ga; X[a + 1] += y * ga; X[a + 2] += z * ga; X[a + 3] -= x * gb; X[a + 4] -= y * gb; X[a + 5] -= z * gb; }
    } };
  // Repères le long de la gaine (centre C, normales N1 et N2 transportées : pas de vrille) : trois par tronçon, huit sur une machine forte
  const C = new Float64Array(3 * (m + 1)), N1 = new Float64Array(C.length), N2 = new Float64Array(C.length);
  const reperes = () => { let ax = 0, ay = 1, az = 0;
    for (let i = 0; i <= m; i++) {
      const k = Math.min(n - 1, Math.floor(i / sub)), t = i / sub - k, T = [0, 0, 0];
      for (let c = 0; c < 3; c++) { const p1 = X[3 * k + c], p2 = X[3 * k + 3 + c], p0 = k ? X[3 * k - 3 + c] : 2 * p1 - p2, p3 = k < n - 1 ? X[3 * k + 6 + c] : 2 * p2 - p1;
        C[3 * i + c] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
        T[c] = p2 - p0 + t * (2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) + 3 * t * (3 * (p1 - p2) + p3 - p0)); }
      let l = 1 / Math.hypot(T[0], T[1], T[2]); const [tx, ty, tz] = [T[0] * l, T[1] * l, T[2] * l], f = ax * tx + ay * ty + az * tz;
      ax -= f * tx; ay -= f * ty; az -= f * tz; l = 1 / Math.hypot(ax, ay, az); ax *= l; ay *= l; az *= l;
      N1[3 * i] = ax; N1[3 * i + 1] = ay; N1[3 * i + 2] = az; N2[3 * i] = ty * az - tz * ay; N2[3 * i + 1] = tz * ax - tx * az; N2[3 * i + 2] = tx * ay - ty * ax;
    } };
  const tuyau = tuyauVif(m, pansR(R, 16), R, mat); tuyau.mesh.name = 'gaine_souple'; root.add(fi(tuyau.mesh, 'gaine_cables'));
  // Spirales : un ruban moulé (section aplatie, mp points) enroulé sur la gaine, du dôme du presse-étoupe vers le milieu ; le fantôme n'a que le tuyau
  let spirales = null;
  if (K.live) {
    const { tours, pas } = SPIRALE_SR, k2 = machineForte() ? 3 : 1, seg = k2 * SPIRALE_SR.seg, mp = k2 > 1 ? 20 : SPIRALE_SR.m, ns = tours * seg, g = new THREE.BufferGeometry(), p = new Float32Array(2 * (ns + 1) * mp * 3), nn = new Float32Array(p.length), ix = [], pre = [];
    for (let i = 0; i <= ns; i++) { const rw = s * (2.5 - 1.2 * i / ns) * Math.min(1, 0.3 + (ns - i) / 9 / k2), a = 2 * Math.PI * i / seg; pre.push([(2 * s + s * pas * i / seg) / e0 * sub, Math.cos(a), Math.sin(a), rw, R + 0.9 * rw]); }
    const sec = Array.from({ length: mp }, (_, j) => { const b = 2 * Math.PI * j / mp, c = Math.cos(b), z = -Math.sin(b), l = Math.hypot(c, z / 1.5); return [c, 1.5 * z, c / l, z / 1.5 / l]; });
    for (let b = 0; b < 2; b++) for (let i = 0; i < ns; i++) for (let j = 0; j < mp; j++) { const o0 = b * (ns + 1) * mp, a = o0 + i * mp + j, c = o0 + i * mp + (j + 1) % mp; ix.push(a, c, a + mp, c, c + mp, a + mp); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(ix);
    const me = fi(new THREE.Mesh(g, mat), 'gaine_cables'); me.frustumCulled = false; me.name = 'gaine_spirales'; root.add(me);
    spirales = () => { let w = 0;
      for (let b = 0; b < 2; b++) for (let i = 0; i <= ns; i++) {
        const [f1, ca, sa, rw, ro] = pre[i], f0 = f1 * e0 / e, f = b ? m - f0 : f0, k = Math.min(m - 1, Math.floor(f)), t = f - k, q = 3 * k, L = (V, c) => V[q + c] + t * (V[q + 3 + c] - V[q + c]);
        const ex = L(N1, 0) * ca + L(N2, 0) * sa, ey = L(N1, 1) * ca + L(N2, 1) * sa, ez = L(N1, 2) * ca + L(N2, 2) * sa;
        let tx = C[q + 3] - C[q], ty = C[q + 4] - C[q + 1], tz = C[q + 5] - C[q + 2]; const l = 1 / Math.hypot(tx, ty, tz); tx *= l; ty *= l; tz *= l;
        const cx = L(C, 0) + ro * ex, cy = L(C, 1) + ro * ey, cz = L(C, 2) + ro * ez;
        for (let j = 0; j < mp; j++, w += 3) { const [u, z, nu, nz] = sec[j]; p[w] = cx + rw * (u * ex + z * tx); p[w + 1] = cy + rw * (u * ey + z * ty); p[w + 2] = cz + rw * (u * ez + z * tz);
          nn[w] = nu * ex + nz * tx; nn[w + 1] = nu * ey + nz * ty; nn[w + 2] = nu * ez + nz * tz; }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; if (g.boundingBox) g.computeBoundingBox(); if (g.boundingSphere) g.computeBoundingSphere(); };
  }
  let v1 = null, v2 = null;
  const maj = (q1, q2) => {
    if (q1 === v1 && q2 === v2) return;
    bouts(v1 = q1, v2 = q2); for (let k = 0; k < 3; k++) B[k] += dec[k];
    let h0 = 5 * s, h1 = 900 * s; for (let k = 0; k < 22; k++) { const h = (h0 + h1) / 2; if (bezier(h) < L) h0 = h; else h1 = h; }
    detendre(); reperes();
    for (let i = 0; i <= m; i++) { const a = 3 * i; tuyau.anneau(i, C[a], C[a + 1], C[a + 2], N1[a], N1[a + 1], N1[a + 2], N2[a], N2[a + 1], N2[a + 2]); }
    tuyau.fin(); if (spirales) spirales();
  };
  // Inspecteur, après chaque pose : l'écart entre la place réelle du presse-étoupe du capot (soulevé par l'éclaté) et sa place de service
  K.lier = () => {
    const q1 = j1.rotation.z / DEG, q2 = j2.rotation.z / DEG; porte.updateWorldMatrix(true, false); bouts(q1, q2);
    const p = root.worldToLocal(porte.localToWorld(new THREE.Vector3(-si * zp, 0, o.zc + ci * zp))), w = [p.x - B[0], p.y - B[1], p.z - B[2]].map(x => Math.abs(x) < 0.01 ? 0 : x);
    if (w.every((x, k) => Math.abs(x - dec[k]) < 0.01)) return;
    for (let k = 0; k < 3; k++) dec[k] = w[k];
    L = L0 + 0.8 * Math.hypot(...w); e = L / n; v1 = null; maj(q1, q2);
  };
  return maj;
}
// Étiquettes des prises et des raccords : un seul dessin, partagé (M.reperes ; vide sur le fantôme). REP_SR : régions [u0, v0, u1, v1]
function reperesSRTex() {
  return pxTex('reperes-sr', 512, 512, (x, w, h) => {
    x.textBaseline = 'middle';                                                                                                                  // fond transparent : seule l'encre se voit, sur le panneau même
    const X = v => (v - 42) * 6, Y = v => (28 - v) * 6, t = (s, a, b, al = 'center') => { x.textAlign = al; x.fillText(s, X(a), Y(b)); };       // panneau du capot : disque φ 56 centré en (70, 0), 6 points par mm
    x.fillStyle = '#E4E7EA'; x.font = '600 17px Inter, Arial, sans-serif'; t('EE', 63.2, 22); [['RO1', 50, -3.2], ['RO2', 67, -3.2], ['RO3', 84, -3.2], ['RO4', 84, 12.6]].forEach(e => t(...e));
    x.font = '600 15px Inter, Arial, sans-serif'; t('AIR1 φ6', 57, -13, 'left'); t('BRAKE', 61.5, -20.5, 'left'); t('RELEASE', 61.5, -23.6, 'left');
    x.strokeStyle = '#8A929B'; x.lineWidth = 1.5; x.strokeRect(X(44.6), Y(10.4), 276, 96);                                                      // sorties des électrovannes RO1 à RO3
    x.fillStyle = '#5A5F65'; x.textAlign = 'center'; x.font = '700 30px Arial, sans-serif'; x.fillText('AC', 72, 374); x.font = '700 38px Arial, sans-serif'; x.fillText('8.8', 72, 444);      // tête des vis H de l'embase : fabricant et classe (ISO 898-1)
    [['AIR1  φ6', 0], ['AIR2  φ4', 1], ['AIR3  φ4', 2], ['RP1', 3], ['PE', 4]].forEach(([s, k]) => { x.fillStyle = '#D5D9DD'; x.fillRect(352, 4 + 44 * k, 156, 40); x.fillStyle = '#15171A'; x.textAlign = 'center'; x.font = '700 24px Inter, Arial, sans-serif'; x.fillText(s, 430, 25 + 44 * k); });
  });
}
const REP_SR = { tete: [8 / 512, 1 - 472 / 512, 136 / 512, 1 - 344 / 512], panneau: [0, 1 - 336 / 512, 336 / 512, 1], ligne: k => [354 / 512, 1 - (6 + 44 * k + 36) / 512, 506 / 512, 1 - (6 + 44 * k) / 512] };
// Dos du socle ([FANUC-SR] fig. 5.2 (b) vue A, fig. 2 (a), fig. 7.2.3 (a)) : serre-câble du câble de la baie (RP1 : puissance et signaux en un seul câble), borne de terre en bas à gauche,
// et au SR-3iA les trois raccords d'air. Tout est porté par la plaque arrière, qui les emporte quand on la dévisse. Le câble, le fil de terre et le tube d'air descendent
// derrière le robot jusqu'à un passe-câble de l'établi. Rayon de courbure du câble : 60 s pour φ 14 s, soit 4 fois son diamètre (DÉDUIT).
// Raccords d'air : AIR1 φ 6, AIR2 et AIR3 φ 4 (tab. 5.1). Hauteurs MESURÉES sur la fig. 5.2 (b), vue A : la figure n'est pas cotée mais dessinée à l'échelle ; contre le contour de la plaque
// (z 220 à 386, soit 166 mm), leurs centres tombent à 0,167, 0,305 et 0,421 de la hauteur depuis le haut (contrôle : l'entrée de câble de la CAO, z 336,1, et le haut du boîtier à piles,
// z 300, tombent aux fractions 0,308 et 0,524, à 2 mm près). Latéral DÉDUIT : vers 0,37 de la demi-largeur, soit y ≈ −22 ± 3 (la plaque de la figure est plus large que celle de la CAO).
// AIR1 (air de l'utilisateur) est branché ; AIR2 et AIR3 portent leur bouchon : l'atelier n'a pas d'outil sur les électrovannes.
// o : s, x (face de la plaque), y et z (serre-câble), terre [y, z], air (true au SR-3iA), h (hauteur du dos au-dessus de l'établi où les colliers tiennent le toron, 0 : aucun)
function dosSocleSR(K, M, porte, root, o) {
  if (!K.live) return;
  const s = o.s, x = o.x, gm = M.gaine || M.cable, pre = o.air ? 'scara_' : 'r3_', Rc = 60 * s, xd = x - (o.recul || 42) * s, xf = xd - Rc, rc = 7 * s;
  const entree = groupePose(porte, pre + 'entree_cable'); entree.add(at(pxDir(presseEtoupeSR(K, M, 0.85 * s, 7 / 0.85), [-1, 0, 0]), x, o.y, o.z)); fondre(K, entree);
  const arc = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; arc.push([xd - Rc * Math.sin(a), o.y, o.z - Rc * (1 - Math.cos(a))]); }
  const cab = groupePose(porte, 'cable_baie'), rep = groupePose(porte, 'marquage');
  cab.add(cableRond([[x - 20 * s, o.y, o.z], [x - 32 * s, o.y, o.z], ...arc, [xf, o.y, 0.35 * (o.z - Rc)], [xf, o.y, 0]], rc, gm, 56));
  // borne de terre : bossage, cosse à œillet, vis et rondelle ; fil vert et jaune
  const [yt, zt] = o.terre, zb = zt - 6 * s, rt = Math.max(3, 4 * s), ter = groupePose(porte, 'borne_terre'), yT = o.y + rc + 2.2 * s;
  ter.add(at(pxRev([[rt * 1.3, 0], [rt * 1.3, 1]], M.metal, { f: 0.15, ax: 'x', seg: 24 }), x - 1, yt, zt), at(pxExt(pxDisc(rt * 1.25, 20), 0.9, M.metal, { plane: 'yz', b: 0.15 }), x - 1.45, yt, zt),
    pxVis(rt * 0.85, [x - 1.9, yt, zt], [-1, 0, 0], M.laiton || M.metal), box(0.9, 4.4 * s, 7 * s, M.metal, x - 1.45, yt, zt - 3.5 * s), at(cyl('x', 2.3 * s, 9 * s, M.metal, { f: 0.3 }), x - 1 - 9 * s, yt, zb));
  fondre(K, ter);
  cab.add(cableRond(adoucir([[x - 6 * s, yt, zb], [x - 14 * s, yt, zb], [x - 34 * s, yt, zb + 0.5 * s], [x - 50 * s, yt - 0.5 * s, zb - 8 * s], [xf + 22 * s, yT + 5 * s, 0.6 * zb], [xf + 2 * s, yT + 0.8 * s, 0.3 * zb], [xf, yT, 0.14 * zb], [xf, yT, 0]], 16 * s), 1.9 * s, M.terre || gm, 48));
  const bas = [[o.y, rc], [yT, 1.9 * s]];
  if (o.air) {
    const rac = groupePose(porte, 'scara_raccords_air');
    [[358, 3], [335, 2], [316, 2]].forEach(([z, r], k) => {
      rac.add(at(pxExt(pxDisc(r + 3.9, 6), 3, M.metal, { plane: 'yz', b: 0.4 }), x - 1.5, -22, z), raccordAir(M, [x - 2.6, -22, z], [-1, 0, 0], r));
      if (k) rac.add(at(pxDir(pxRev([[2, 0], [2, 5], [3, 5.4, 0.4], [3, 10], [2.6, 11.4, 0.6]], gm, { f: 0.3, seg: 32 }), [-1, 0, 0]), x - 11, -22, z));      // bouchon des deux entrées sans tube
      if (M.reperes) { rep.add(at(decalV(12.4, 2.9, M.reperes, REP_SR.ligne(k), -1, 0), x - 0.15, -22, z + (k ? 7.6 : 9.6))); }
    });
    fondre(K, rac);
    const ya = o.y - rc - 3.1; bas.push([ya, 3]);
    cab.add(cableRond([[x - 11, -22, 358], [x - 32, -22, 357], [xf + 30, -16, 336], [xf + 4, 6, 288], [xf, ya, 232], [xf, ya, 190], [xf, ya, 0]], 3, M.tuyau || gm, 56));
  }
  if (M.reperes) { rep.add(at(decalV(7 * s + 3, 2.4 * s + 0.6, M.reperes, [370 / 512, 1 - 176 / 512, 490 / 512, 1 - 140 / 512], -1, 0), x - 0.15, o.y, o.z + 19.5 * s));
    rep.add(at(decalV(5, 1.8, M.reperes, [390 / 512, 1 - 218 / 512, 470 / 512, 1 - 186 / 512], -1, 0), x - 0.15, yt, zt + rt * 1.3 + 2.4)); }
  // colliers du toron et passe-câble de l'établi : enveloppe des câbles
  const tour = r => hull2(bas.flatMap(([y, q]) => pxDisc(q + r, pansR(q + r, 28)).map(p => [xf + p[0], y + p[1]])));
  (o.h ? [0.42 * o.h, 0.9 * o.h] : []).forEach(z => cab.add(at(pxExt(tour(1.1), 4.5, M.rubber, { b: 0.5 }), 0, 0, z)));
  const pass = groupePose(root, 'passe_cable');
  pass.add(at(pxExt(tour(8 * s), 2.4 * s, M.metal, { b: 0.6 * s, cuts: [tour(3.6 * s)] }), 0, 0, 1.2 * s), at(pxExt(tour(4.2 * s), 5.5 * s, M.rubber, { b: s, cuts: [tour(0.03)] }), 0, 0, 2.75 * s)); fondre(K, pass);
  if (!K.insp) fondre(K, cab);
}
// Dos du socle du 6 axes ([FANUC-LR] fig. 8.1 (a)) : le connecteur multibroche et les deux entrées d'air Rc1/4 sont dans la CAO, vides. Ici, ce qui s'y branche : les contacts de l'isolant, la
// fiche du câble de la baie (capot de fonderie, serre-câble, câble φ 14), le tube d'air sur l'entrée du haut et un bouchon sur l'autre. La CAO donne les places (isolant à x −137,2 ; ouverture du
// boîtier 43 × 87 à x −131,7 ; bouts des raccords à x −120,2) ; les formes, la prise du haut, le nombre de contacts et le chemin jusqu'au passe-câble sont DÉDUITS. Rayon de courbure du
// câble : 62 pour φ 14. Vue éclatée : la fiche part plus loin que le panneau et montre les contacts.
function dosSocleLR(K, M, root) {
  if (!K.live) return;
  const N = M.gaine || M.cable, yc = -27, zc = 80.5, x0 = -131.7, x1 = x0 - 52, Rc = 62, xf = x1 - 38 - Rc, rc = 7, sortie = [[-1, 0, 0], 230, 0], pan = [[-1, 0, 0], 110, 0], air = [26.6, 85.5], bouche = [26.6, 55.5], xa = -120.2;
  const co = groupePose(root, 'lr_contacts', pan), P = []; for (let i = -2; i <= 2; i++) for (let k = -5; k <= 5; k++) P.push([yc + 5 * i, zc + 5 * k]);
  co.add(usine('lr-contacts', M.laiton || M.metal, u => P.forEach(([y, z]) => u.repere([-137.1, y, z], [-1, 0, 0]).tour([[0.85, 0], [1.6, 0], [1.6, 0.55, 0.2], [0.85, 0.55]], { n: 12 }))),
    usine('lr-contacts-trous', M.rubber, u => P.forEach(([y, z]) => u.repere([-137.25, y, z], [-1, 0, 0]).face(cercle(0, 0, 0.95, 12), [], 0, 1))));
  const fiche = groupePose(root, 'lr_fiche_baie', sortie);
  fiche.add(usine('lr-fiche', M.gaineG || M.metal, u => u.repere([x0 - 1.6, yc, zc], [-1, 0, 0], [0, 1, 0]).plaque(pxRR(43, 87, 6), 9, { arr: 1.2, poches: [{ P: pxRR(34.5, 72, 4), bas: true }] })
      .plaque(pxRR(39.5, 82, 6), 42, { z: 8.4, arr: 5, poches: [{ P: pxRR(34.5, 72, 4), h: 34, bas: true }] })),
    usine('lr-fiche-joint', M.rubber, u => u.repere([x0, yc, zc], [-1, 0, 0], [0, 1, 0]).plaque(pxRR(41.6, 85.6, 5.4), 1.7, { c: 0.2, poches: [{ P: pxRR(34.5, 72, 4) }] })));
  [[-14, -37], [14, -37], [-14, 37], [14, 37]].forEach(([y, z]) => fiche.add(pxVis(2.6, [x0 - 9, yc + 1.18 * y, zc + 1.08 * z], [-1, 0, 0], M.metal, M.dark)));
  fiche.add(at(pxDir(presseEtoupeSR(K, M, 0.85, rc / 0.85), [-1, 0, 0]), x1 + 0.4, yc, zc)); fondre(K, fiche);
  const cab = groupePose(root, 'cable_baie', sortie), arc = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; arc.push([xf + Rc - Rc * Math.sin(a), yc, zc - Rc * (1 - Math.cos(a))]); }
  cab.add(cableRond([[x1 - 16, yc, zc], [x1 - 28, yc, zc], ...arc, [xf, yc, 9], [xf, yc, 0]], rc, N, 60));
  const ra = groupePose(root, 'lr_raccords_air', pan), mr = k => ({ tin: M.metal, pp: M.tuyau || M.alu })[k] || N, ya = yc + rc + 4.2;
  ra.add(pxRaccord([xa, ...air], [-1, 0, 0], mr, { r: 4 }), usine('lr-bouchon-air', M.metal, u => u.repere([xa, ...bouche], [-1, 0, 0]).tour([[0, 0], [8, 0], [8, 2.4, 0.6], [0, 2.4]], { n: 32 }).plaque(cercle(0, 0, 5.8, 6, 0.3), 5, { z: 2.4, c: 0.5 })));
  fondre(K, ra);
  const tu = groupePose(root, 'lr_tube_air', sortie);
  tu.add(cableRond([[xa - 9, ...air], [xa - 26, ...air], [-172, 26, 84.5], [-215, 19, 74], [xf + 26, 2, 49], [xf + 4, ya + 2, 24], [xf, ya, 8], [xf, ya, 0]], 4, M.tuyau || N, 60));
  const bas = [[yc, rc], [ya, 4]], tour = r => hull2(bas.flatMap(([y, q]) => pxDisc(q + r, pansR(q + r, 28)).map(p => [xf + p[0], y + p[1]]))), pass = groupePose(root, 'passe_cable');
  pass.add(at(pxExt(tour(8), 2.4, M.metal, { b: 0.6, cuts: [tour(3.6)] }), 0, 0, 1.2), at(pxExt(tour(4.2), 5.5, M.rubber, { b: 1, cuts: [tour(0.03)] }), 0, 0, 2.75)); fondre(K, pass);
}
// Raccord instantané droit pour tube de rayon rt (laiton nickelé, bague de déverrouillage bleue), en p, sortant le long de d : six pans, gorge, bague flottante, entrée du tube creuse. Longueur 11. Cotes DÉDUITES
function raccordAir(M, p, d, rt) {
  const g = new THREE.Group(), a = rt + 2.2;
  g.add(pxRev([[a * 1.1, 0], [a * 1.1, 2.9]], M.metal, { f: 0.25, seg: 6 }), pxRev([[a, 2.9], [a, 3.5], [a - 0.35, 3.8], [a - 0.35, 4.3], [a, 4.6], [a, 9.2, 0.6], [rt + 0.95, 9.2], [rt + 0.95, 5]], M.metal, { f: 0.12, seg: 40, open: true }),
    pxRev([[rt + 0.12, 4], [rt + 0.12, 11, 0.4], [rt + 1.6, 11, 0.4], [rt + 1.6, 9.9], [rt + 0.85, 9.6], [rt + 0.85, 5]], M.tuyau || M.metal, { f: 0.1, seg: 40, open: true }), at(pxRev([[rt + 0.12, 0], [rt + 0.12, 0.2]], M.gaine || M.cable, { f: 0, seg: 24 }), 0, 0, 5));
  return at(pxDir(g, d), ...p);
}
// Prises de l'outil sur le dessus du capot du SR-3iA ([FANUC-SR] fig. 5.2 (b), vue C, câble H202) : connecteur EE, quatre sorties d'air RO1 à RO4 φ 4 (électrovannes), sortie AIR1 φ 6 et bouton de
// déblocage du frein. Places lues sur la figure ; formes et tailles DÉDUITES. dz : épaisseur du panneau rapporté du site (0 dans le fichier autonome).
function priseRonde(M, p, r) {                                             // embase ronde à visser (type M12 ou M16) : bride moletée, corps fileté, isolant à broches en retrait
  const g = new THREE.Group(), n = r > 6 ? 7 : 5, gm = M.gaine || M.cable;
  g.add(pxRev([[r * 1.12, 0], [r * 1.12, 2.4], [r, 2.4], [r, 3.6]], M.metal, { f: 0.3, seg: 30 }), pxRev([[r * 0.72, 3], [r * 0.9, 3], [r * 0.9, 4.2], [r * 0.84, 4.6], [r * 0.9, 5], [r * 0.84, 5.4], [r * 0.9, 5.8], [r * 0.84, 6.2], [r * 0.9, 6.6], [r * 0.9, 8.2], [r * 0.72, 8.2], [r * 0.72, 3]], M.metal, { f: 0.15, seg: 30, open: true }),
    pxRev([[r * 0.73, 3], [r * 0.73, 5.6]], gm, { f: 0.1, seg: 24 }), box(r * 0.16, r * 0.2, 2.4, gm, r * 0.66, 0, 6.8));
  for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI + 0.45; g.add(at(cyl('z', r * 0.07, 2.2, M.laiton || M.metal, { f: 0.05 }), r * 0.46 * Math.cos(a), r * 0.46 * Math.sin(a), 5.5)); }
  g.add(at(cyl('z', r * 0.07, 2.2, M.laiton || M.metal, { f: 0.05 }), 0, 0, 5.5)); return at(g, ...p);
}
// Vis du panneau des prises et du capot de l'axe 1 (site ; places de la CAO), d'équerre sur la pente du capot : [x, y, z, pente nx]
const visCarterSR = (K, M, porte, fiche, d, L, h, liste) => { if (!K.live) return; const g = groupePose(porte, fiche); liste.forEach(([x, y, z, nx = 0]) => g.add(...visTige(K, M, d, L, [x, y, z], [nx, 0, Math.sqrt(1 - nx * nx)], h))); fondre(K, g); };
const PANNEAU_EP = 1.6;                                                       // panneau des prises rapporté sur le capot (site : faire_atelier_glb.py, PANNEAU)
function prisesCapotSR(K, M, porte, dz) {
  if (!K.live) return;
  const g = groupePose(porte, 'scara_connectique'), z = v => v + dz - 0.15;
  if (M.reperes) { const e = new THREE.Mesh(geo('reperes-capot', () => uvMap(new THREE.CircleGeometry(28, 40), ...REP_SR.panneau)), M.reperes); e.userData.decal = true; const pe = groupePose(porte, 'scara_panneau_bras2'); pe.add(at(e, 70, 0, 195.1 + dz)); }
  g.add(priseRonde(M, [52, 22, z(194.57)], 7.2));
  [[50, 4, 194.42, 2], [67, 4, 195.02, 2], [84, 4, 194.43, 2], [84, 20, 194.43, 2], [50, -13, 194.42, 3]].forEach(([x, y, h, r]) => g.add(raccordAir(M, [x, y, z(h)], [0, 0, 1], r)));
  g.add(at(pxRev([[5.4, 0], [5.4, 2.2], [4.6, 3], [3.5, 3], [3.5, 2]], M.metal, { f: 0.3, seg: 28 }), 54, -25, z(194.68)), at(pxRev([[3.2, 1.8], [3.2, 4.4, 0.6]], M.gaineG || M.metal, { f: 0.2, seg: 24 }), 54, -25, z(194.68)));
  fondre(K, g);
}
// Rehausse du SCARA (elle n'est pas de FANUC : DÉDUITE). Mécanosoudée, comme un pied de robot du commerce : tube carré 150 × 150 × 8 à coins de rayon 12 (EN 10210-2 : rayon extérieur au plus 2 fois
// l'épaisseur), semelle et platine de 20 mm, quatre goussets de 8 mm, cordons d'angle de 5 mm. Quatre vis H M12 × 45 (ISO 4017 : 18 sur plats, tête de 7,5) et leurs
// rondelles (ISO 7089 : 13 / 24 × 2,5) la tiennent à l'établi par des trous φ 14 (ISO 273, série moyenne : 13,5) ; la platine est taraudée M8 aux quatre places des vis de l'embase
// (120 × 120 mm, [FANUC-SR] fig. 1.2 (a)) : les M8 × 30 y prennent 16,4 mm de filet.
function rehausseScara(K, M, root, Hr, sem, visEmb) {
  const m = K.live ? M.pied || M.dark : M.dark, g = fi(new THREE.Group(), 'rehausse'), xt = -30, h = Hr - 40, c = pxRR(150, 150, 12, machineForte() ? 24 : 6); root.add(g);
  const tole = (cle, ronds, z, trous, r, f = null) => usine(cle, m, u => f ? f(u) : u.plaque(enveloppe(ronds, pans(40)), 20, { z, arr: 1.6, trous: trous.map(([x, y]) => ({ x, y, r })) }));
  // Dessus de la semelle en 25 cases, un trou par case de coin : d'une seule pièce, il se découpait en triangles de 400 mm de long, qui se voyaient en traits sombres sur l'image photographique
  const semelle = u => {
    const G = [[-180, -85, 25, 90], [-105, -55, 55, 105]], H = enveloppe(sem.map(p => [...p, 16]), pans(40)), lim = [90, 105].map(v => v - 1e-6);
    const P = H.flatMap((a, i) => { const b = H[(i + 1) % H.length], d = [b[0] - a[0], b[1] - a[1]], k = Math.abs(d[0]) > Math.abs(d[1]) ? 0 : 1; return [a, ...G[k].map(c => (c - a[k]) / d[k]).filter(t => t > 0 && t < 1).sort((p, q) => p - q).map(t => [a[0] + t * d[0], a[1] + t * d[1]])]; });
    if (aireContour(P) < 0) P.reverse(); const Q = contourDecale(P, -1.6), n = Q.length, [X, Y] = [0, 1].map(k => [Math.min(...Q.map(q => q[k])), ...G[k], Math.max(...Q.map(q => q[k]))]);
    u.plaque(P, 20, { arr: 1.6, trous: sem.map(([x, y]) => ({ x, y, r: 7 })), dessus: false });
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      if (i % 4 || j % 4) { u.face([[X[i], Y[j]], [X[i + 1], Y[j]], [X[i + 1], Y[j + 1]], [X[i], Y[j + 1]]], [], 20, 1); continue; }
      const dans = q => (i ? q[0] > lim[0] : q[0] < -180 + 1e-6) && (j ? q[1] > lim[1] : q[1] < -lim[1]), C = [[X[i ? 4 : 1], Y[j ? 4 : 1]]], c = sem.find(dans);
      for (let k = Q.findIndex((q, l) => dans(q) && !dans(Q[(l + n - 1) % n])); dans(Q[k % n]); k++) C.push(Q[k % n]);
      u.face(C, [cercle(c[0], c[1], 7.3, pans(40))], 20, 1);
    }
  };
  g.add(tole('rehausse-semelle', sem.map(p => [...p, 16]), 0, sem, 7, semelle), tole('rehausse-platine', [[-150, -62, 18], [-150, 62, 18], [55, -62, 18], [55, 62, 18]], Hr - 20, visEmb, 4),
    at(usine('rehausse-tube', m, u => u.plaque(c, h, { c: 0, poches: [{ P: pxRR(134, 134, 4, 4), c: 0.1 }] })), xt, 0, 20));
  if (!K.live) return;
  const bord = c.map((p, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y); return [p[0], p[1], x / l, y / l]; });
  const haut = at(cordonSoude(bord.map(([x, y, nx, ny]) => [x, -y, nx, -ny]).reverse(), 5, m, true), xt, 0, Hr - 20); haut.rotation.x = Math.PI;
  g.add(at(cordonSoude(bord, 5, m, true), xt, 0, 20), haut);
  // goussets : trois au pied (avant, côtés), un sous le porte-à-faux arrière de la platine ; profil [distance au tube, hauteur], coin intérieur grugé pour laisser passer le cordon
  const gousset = (x, y, rz, z, L, H, sens) => { const q = at(new THREE.Group(), x, y, z); q.rotation.z = rz; if (sens < 0) q.rotation.set(Math.PI, 0, -rz);
    const pr = [[8, 0], [L - 6, 0], [L, 6], [L, 12], [12, H], [6, H], [0, H - 6], [0, 8]];
    q.add(pxExt(pr, 8, m, { plane: 'xz', b: 0.6 })); const l = L - 6, r = Math.SQRT1_2; q.add(cordonSoude([[8, -4, 0, -1], [l, -4, 0, -1], [l, -4, r, -r], [l, -4, 1, 0], [l, 4, 1, 0], [l, 4, r, r], [l, 4, 0, 1], [8, 4, 0, 1]], 3.5, m)); g.add(q); };
  gousset(45, 0, 0, 20, 58, 74, 1); gousset(xt, 75, Math.PI / 2, 20, 50, 74, 1); gousset(xt, -75, -Math.PI / 2, 20, 50, 74, 1); gousset(-105, 0, Math.PI, Hr - 20, 52, 52, -1);
  fondre(K, g);
  const v = groupePose(root, 'rehausse_vis', [[0, 0, 1], 80, 0]), ro = groupePose(root, 'rehausse_vis', [[0, 0, 1], 40, 0]);      // vue éclatée : les vis sortent par le haut, l'embase reste posée
  v.userData.coupe = ro.userData.coupe = undefined;              // l'écorché laisse la rehausse entière : ses vis aussi
  sem.forEach(([x, y], k) => { const t = at(new THREE.Mesh(geo('rehausse-tete', () => hexGeo(18 / Math.sqrt(3), 7.5)), M.metal), x, y, 20 + 2.5 + 3.75), a = t.rotation.z = 0.4 + 1.7 * k;
    v.add(t, tigeVis(K, 12, 45, M.metal, [x, y, 22.5])); if (M.reperes && K.insp) v.add(at(decal(11, 11, M.reperes, REP_SR.tete, a), x, y, 30.04));
    ro.add(at(pxRev([[6.5, 0], [12, 0], [12, 2.5], [6.5, 2.5], [6.5, 0]], M.metal, { open: true, f: 0.25, seg: 36 }), x, y, 20)); });
  fondre(K, v); fondre(K, ro);
  // Plaque constructeur : tôle d'aluminium de 0,8 mm tenue par quatre rivets aveugles à tête bombée φ 3,4 (DÉDUIT), sur le plat du tube ; triangle « attention » collé
  const rivet = [[0, 0.45], [0.55, 0.45], [0.6, 0.9], [1.1, 0.75], [1.55, 0.3], [1.7, 0], [0, 0]];
  addFi(root, 'rehausse', at(pxBox(72, 0.8, 36, M.metal, 0.15), -56, -75.4, 130), at(decalV(71.6, 35.6, M.plate, null, 0, -1), -56, -75.84, 130), at(decalV(30, 30, M.warn, null, 0, -1), 14, -75.4, 130),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([i, j]) => at(pxDir(pxRev(rivet, M.metal, { seg: 20 }), [0, -1, 0]), -56 + 33.1 * i, -75.82, 130 + 14.9 * j)));
}
function buildScara(M, K) {
  const R = SCARA, root = new THREE.Group(), H = 392, J2Z = 30, Hr = 216; root.userData.seg = 0; K.mot = [];
  const P = (k, g) => glbPiece(K, M, 'scara', 'seg' + k, g);
  const sem = [[-200, -125], [-200, 125], [110, -125], [110, 125]], visEmb = [[-60, -60], [-60, 60], [60, -60], [60, 60]];
  rehausseScara(K, M, root, Hr, sem, visEmb);
  // Quatre vis M8 × 30 et leurs rondelles sur la semelle, aux places du manuel (fig. 1.2 (a)) ; les têtes de la CAO sont retirées (visSemelle)
  const seg0 = P(0, root);
  visSemelle(K, M, seg0, root, { mod: 'scara', d: 8, L: 30, z: 228, pts: visEmb, cao: [[-64, -58], [-64, 58], [60, -58], [60, 58]], rc: 7, hc: 6, fi: 'scara_', up: 80 });
  // Socle (étape 7, 2026-12-10). Site : le fût du socle, son coffret arrière et la plaque de raccordement de l'axe 1 sont de vraies coques de fonderie de
  // 3,2 mm, ouvertes là où la CAO les assemble (outils/modeles/faire_atelier_glb.py, socle_bras1_sr3ia) ; la plaque, vissée à l'arrière du coffret avec
  // ses raccords d'air et la prise des câbles, part vers l'arrière dans la vue éclatée. Le fichier autonome garde les carters pleins de la CAO, dans le segment.
  const fonteSocle = glbGroupe('scara', 'socle').length > 0;
  let plaqueAr = null;                                                     // groupe de la plaque arrière (site) : le bloc d'électrovannes y est vissé
  if (fonteSocle) {
    ['socle', 'coffret'].forEach(n => piecePosee(K, M, 'scara', n, root, 'fonte'));
    plaqueAr = piecePosee(K, M, 'scara', 'plaque_ar', root, 'fonte', [[-1, 0, 0], 170, 0]);
  }
  dosSocleSR(K, M, plaqueAr || root, root, { s: 1, x: -132, y: 36, z: 336, terre: [53, 226], air: true, h: Hr });      // câble de la baie, borne de terre, raccords d'air
  // Le moteur est reculé de 5 mm derrière le moyeu d'entrée du réducteur (ym) : son centrage (3 mm) et son joint d'arbre (3,5 mm) restent sous le moyeu, l'arbre y entre de 20 mm.
  // roll : les connecteurs regardent l'angle arrière +y du fût, à 27° de l'arrière, seule place où la fiche du codeur (81 mm de l'axe) tient sans toucher ni la paroi (r 62,8),
  // ni le boîtier à piles, droit derrière.
  const RECUL_J1 = 5;
  axe(K, M, 0, root, { pos: [0, 0, H - 12], dir: [0, 0, -1], rg: 46, lg: 20, rm: 36, lm: 84, rad: 95, bs: 54, red: 'hd20', mot: 'servo60', yr: 0, ym: ORG.hd20.z[1] - ORG.hd20.z[0] + RECUL_J1, roll: 117 });     // β0.4iS sans frein
  // Fixation du moteur de J1 (étape 7). FANUC ne dessine ni le moteur ni sa fixation : tout ceci est DÉDUIT de la bride du catalogue du moteur ([FANUC-BIS] B-65302EN/01, fig. 3 (d), p. 127 du PDF :
  // bride carrée 60 × 6, quatre trous φ 5,5 sur φ 70 à 45°, centrage φ 50 sur 3,5, dégagements d'angle côté carter pour les têtes) et du jour que laisse l'axe entre la face du moteur et le dos du
  // réducteur CSF-20-30-2UH (6,5 mm, plus les 5 mm de recul du moteur). Bride d'adaptation d'aluminium φ 109 × 11,5, collée au dos du réducteur : lamage φ 50 de 3,3 pour le centrage du moteur,
  // alésage φ 30 pour le moyeu d'entrée du réducteur ; son bord (r 43,5 à 54,5) repose sur la portée du fût (faire_atelier_glb.py, SOCLE_PORTEE) et s'y visse par six M4 × 16 posées d'en haut,
  // autour du réducteur (site : la portée n'existe que dans la coque de fonderie). Quatre vis
  // M5 × 12 (ISO 4762, tête φ 8,5 × 5) traversent la bride du moteur depuis ses dégagements d'angle et se vissent dans la bride d'adaptation. La bride tient au réducteur par les douze trous φ 3,5 de sa
  // couronne (φ 62, M3, [HD-CSF-C] tab. 041-1), vis côté sortie : cachées dans le socle, non dessinées. Vue éclatée : les vis sortent en arrière, le moteur les suit, la bride part avec le réducteur.
  const mj = K.live && K.mot.find(m => m.i === 0);
  if (mj && fonteSocle) douilleArbre(M, mj.g, 'servo60', 4.5, RECUL_J1);
  if (mj) {
    const eb = 6.5 + RECUL_J1, br = brideMoteur60(M, mj, { R: 54.5, eb, fiche: 'scara_bride_j1', ficheVis: 'scara_vis_bride_j1', portee: fonteSocle });
    if (fonteSocle) {
      const vp = fi(new THREE.Group(), 'scara_vis_portee_j1'); vp.userData.ex = [[0, 0, -1], ORG.hd20.L + 70, 1]; br.add(vp);
      for (let n = 0; n < 6; n++) { const x = 50.5 * Math.cos((n * 60 + 15) * DEG), y = 50.5 * Math.sin((n * 60 + 15) * DEG); vp.add(...visTige(K, M, 4, 16, [x, y, -eb], [0, 0, -1])); }
    }
  }
  // Boîtier à 4 piles C des codeurs (FANUC A98L-0031-0027, [FANUC-SR] § 7.3.1, fig. 7.3.1 (a)), tel que la vue A de la fig. 5.2 (b) le montre : sa bride et son
  // capuchon (89,7 × 77,0 mm, calés sur la hauteur de la plaque, fiche boitier_piles_4c_fanuc.json) à fleur de la face arrière de la plaque (x = −132), son corps
  // de 71,7 dans la fenêtre qu'on y a percée (PLAQUE_PILES, faire_atelier_glb.py), les borniers dans le coffret, face à la fenêtre vers le socle (z ≥ 262). Axe en
  // (y 0, z 262) ; roll 90° : les borniers en haut. Porté par la plaque, il part avec elle dans la vue éclatée (le câble reste dans la base : il se débranche).
  // Bride, capuchon et vis se voient en tout mode (niveau « atelier » du site) ; le corps, les piles, la tige et les bornes (groupe « detail ») sont lus à la
  // première ouverture de l'écorché. Organe du site seul (piles4c) : le fichier autonome garde le couvercle noir de la CAO et sa plaque pleine.
  // Dans l'écorché en coupe, le boîtier est coupé avec la plaque (« pose » : 09_coupe.js, plan de l'axe du socle) ; sans cela, un organe reste entier et opaque.
  if (K.live && ORG.piles4c) organ(K, M, 'piles4c', plaqueAr || root, { pos: [-132, 0, 262], dir: [-1, 0, 0], roll: 90, detail: true }).userData.coupe = 'pose';
  // Électrovannes en option (étape 7, 2026-12-10). FANUC B-84024EN, § 5.1 et tab. 5.1 (a) (p. 55 du manuel, PDF p. 67) : les câbles d'unité mécanique A05B-1116-H202 / H204 / H205 / H206 « avec électrovannes » portent
  // « Double solenoids × 2 » (deux électrovannes doubles, « 2 position × 2 »), A97L-0218-0147#D2 ou A97L-0218-0153#D2, « manufactured by SMC » ; sorties RO1 à RO4 φ 4, section utile 1,95 mm² (Cv 0,11) ; en cas de
  // remplacement, « the entire manifold should be replaced ». Fig. 5.2 (b) (p. 57, vue A, câble H202) : sur la plaque arrière, entrée d'air 1 φ 6 (air de l'utilisateur) et entrée d'air 2 φ 4 « air for solenoid valve » ;
  // les sorties RO1 à RO4 sont sur le dessus du bras 2. FANUC ne publie ni la série SMC, ni les cotes, ni la place du bloc : celui-ci est DÉDUIT, il ne copie aucun modèle. Place déduite : derrière la plaque arrière, contre
  // son retour (x −125,6), face à l'entrée AIR2 (y −22, z 335) qui l'alimente par la plaque, sans tube ; dans le coffret, au-dessus du boîtier à piles (z ≤ 324, au plus, à 3 mm près) : z 327 à 356 (les raccords montent à 363 ; AIR1, z 358, est derrière la plaque),
  // y −51 à 9 (coffret : y ±54,8 de paroi à paroi), x −125,6 à −93,1 (commandes manuelles comprises). Fixé à la plaque : elle l'emporte quand on la dévisse (vue éclatée). Le bloc est dans la base,
  // qui ne bouge pas : aucune collision possible sur la plage de l'atelier. Les sorties repartent par la gaine annelée (dessinée sans son contenu) : aucun tube n'est tracé, ils s'étireraient quand la plaque s'ôte.
  // Dimensions déduites : pied d'aluminium 60 × 29 × 3, embase 46 × 29 × 11, deux corps de 34 × 10,6 × 17 (pas de 12,2 ; aucune cote publiée : l'ordre de grandeur est déduit du raccord φ 4 et de la section utile de 1,95 mm²), bobines de 8,5 × 10,6 × 15 à chaque bout, connecteurs de 4 × 6 × 8,
  // quatre raccords instantanés φ 4 (R 2,4) sur le dessus de l'embase, deux vis M3 × 8 (ISO 4762, tête φ 5,5 × 3) dans la plaque.
  if (K.live) {
    const X0 = -125.63, hv = ecorcheSeul(K, 0, plaqueAr || root), gm = M.gaine || M.cable;
    if (!plaqueAr) hv.userData.ex = [[-1, 0, 0], 150, 1];                 // fichier autonome : la plaque est dans la CAO, le bloc sort seul
    const grp = k => { const g = fi(new THREE.Group(), k); hv.add(g); return g; };
    const bloc = grp('scara_bloc_vannes'), rac = grp('scara_raccords_vannes'), con = grp('scara_connecteurs_vannes'), vs = grp('scara_vis_vannes');
    const B = (g, x0, x1, y0, y1, z0, z1, mat) => g.add(box(x1 - x0, y1 - y0, z1 - z0, mat, X0 + (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
    // pied (percé de deux trous de passage φ 3,4 pour les M3 : ISO 273, série moyenne) et embase
    bloc.add(at(pxExt([[-30, -14.5], [30, -14.5], [30, 14.5], [-30, 14.5]], 3, M.alu, { plane: 'yz', b: 0.3, holes: [[-27, 0, 1.7], [27, 0, 1.7]] }), X0 + 1.5, -21, 341.5));
    B(bloc, 3, 14, -44, 2, 327, 356, M.alu);
    [[330.2, 340.8], [342.4, 353]].forEach(([z0, z1]) => {
      const zc = (z0 + z1) / 2;
      B(bloc, 14, 31, -38, -4, z0, z1, M.dark); B(bloc, 14, 29, -46.5, -38, z0, z1, gm); B(bloc, 14, 29, -4, 4.5, z0, z1, gm);      // corps et deux bobines
      B(con, 18, 26, -50.5, -46.5, zc - 3, zc + 3, M.metal); B(con, 18, 26, 4.5, 8.5, zc - 3, zc + 3, M.metal);                      // connecteurs des bobines
      [-31, -11].forEach(y => bloc.add(at(cyl('x', 1.8, 1.5, M.metal, { f: 0.4 }), X0 + 31, y, zc)));                               // commandes manuelles
    });
    [-40, -31, -10, -1].forEach(y => { const r = raccordAir(M, [X0 + 9, y, 356], [0, 0, 1], 2); r.scale.set(0.94, 0.94, 0.7); rac.add(r); });      // sorties RO1 à RO4 (φ 4), sur le dessus de l'embase
    [-48, 6].forEach(y => vs.add(...visTige(K, M, 3, 8, [X0 + 3, y, 341.5], [1, 0, 0])));
  }
  K.joint(0, root, { pos: [0, 0, H + 60], axis: [0, 0, 1], d0: [1, 0, 0], r: 150, lab: [-70, -110, H + 90] });
  const j1 = at(new THREE.Group(), 0, 0, H); j1.userData.seg = 1; root.add(j1);
  P(1, j1);
  // Bras 1 (étape 7). Site : coque de fonderie de 3,2 mm, percée sous l'axe 1 (câbles) et de part et d'autre de l'axe 2 ; le capot de l'axe 1 (disque noir
  // de la CAO, joint torique, quatre vis) se lève de 130 mm, le couvercle du réducteur J2 (godet de fonderie) descend de 110 mm après ses quatre vis (170 mm).
  // Le bouchon de graissage du J1 suit le capot, celui du J2 le couvercle. Fichier autonome : la CAO pleine, dans le segment.
  const fonteBras = glbGroupe('scara', 'bras1').length > 0;
  let capJ1 = j1, couvJ2 = j1;
  if (fonteBras) {
    piecePosee(K, M, 'scara', 'bras1', j1, 'fonte');
    capJ1 = piecePosee(K, M, 'scara', 'capot_j1', j1, 'coque', [[0, 0, 1], 130, 0]);
    couvJ2 = piecePosee(K, M, 'scara', 'couvercle_j2', j1, 'fonte', [[0, 0, -1], 110, 0]);
    visCarterSR(K, M, capJ1, 'vis_capot_j1', 4, 14, 4, [[-15.46, 34.71, 58], [-34.71, -15.46, 58], [15.46, -34.71, 58], [34.71, 15.46, 58]]);
  }
  // Moyeu du bras 1 (site : venu de fonderie avec la coque, faire_atelier_glb.py, BRAS1_MOYEU) : huit vis M6 × 25 (ISO 4762, tête φ 10 × 6), posées par le dessus sous le capot
  // de l'axe 1, le traversent et se vissent dans les huit trous taraudés M6 sur φ 32 de la bride de sortie du réducteur (blender/reducteur_harmonique.py : à 22,5° + k × 45°).
  if (K.live && fonteBras) {
    const vy = groupePose(j1, 'vis_moyeu_j1', [[0, 0, 1], 60, 0]);
    for (let n = 0; n < 8; n++) { const x = 16 * Math.cos((n * 45 + 22.5) * DEG), y = 16 * Math.sin((n * 45 + 22.5) * DEG); vy.add(...visTige(K, M, 6, 25, [x, y, 6])); }
  }
  ringAt(K, M, 0, j1, 'z', 66, [0, 0, -8]);
  // Le moteur de l'axe 2 est reculé de 7,5 mm derrière le moyeu d'entrée du réducteur (ym) : son collet φ 20 (7 mm) et son centrage restent au-dessus du moyeu, l'arbre y entre de 17,5 mm.
  // Site : sa bride se pose sur le fond épais du moyeu du bras 2 (faire_atelier_glb.py, BRAS2_SR3IA), dont le dessous porte sur la couronne du réducteur.
  // Le moteur et le réducteur de l'axe 2 sont portés par le bras 2 (le moteur sur le fond de son moyeu, la couronne du réducteur sous ce fond) ; la bride de sortie du réducteur est
  // vissée au bras 1 (couvercle J2). Le groupe est donc posé dans le bras 2 et tourne avec lui ; inv : vue du bras 2, la bride de sortie tourne de −q2. roll : les connecteurs regardent
  // l'arrière du bras 2, loin de la plaque du moteur J3 et de ses bossages.
  const RECUL_J2 = 7.5;
  const j2 = at(new THREE.Group(), R.L1, 0, J2Z); j2.userData.seg = 2; j1.add(j2); P(2, j2);
  axe(K, M, 1, j2, { pos: [0, 0, -10 - J2Z], dir: [0, 0, 1], rg: 40, lg: 16, rm: 30, lm: 60, rad: 80, bs: 50, red: 'hd20', mot: 'servo40', yr: 0, ym: ORG.hd20.z[1] - ORG.hd20.z[0] + RECUL_J2, inv: true, roll: ROLL_J2 });
  // Corps du bras 2. Site : cuve de fonderie de 3,2 mm (groupe « bras2 »), ouverte sous le capot, avec le siège du moteur J2, la portée de l'écrou de vis, les bossages de la
  // plaque du moteur J3, les colonnettes du moteur J4 et le palier de l'écrou de cannelure. Fichier autonome : le corps plein de la CAO, dans le segment.
  const fonteBras2 = glbGroupe('scara', 'bras2').length > 0;
  if (fonteBras2) glbPiece(K, M, 'scara', 'bras2', j2).userData.coupe = 'fonte';
  // Vis du moteur J2 : deux M4 × 10 (visBrideB02) par les deux trous φ 4,5 de sa bride, vissées dans le fond du moyeu.
  const mj2 = K.live && fonteBras2 && K.mot.find(m => m.i === 1);
  if (mj2) { visBrideB02(M, mj2.g, 'scara_vis_moteur_j2'); douilleArbre(M, mj2.g, 'servo40', 4, RECUL_J2); }
  ringAt(K, M, 1, j2, 'z', 64, [0, 0, -10]);
  // Capot du bras 2 (A290-7116-X402). Site : une vraie coque de 3 mm, ouverte en dessous (outils/modeles/faire_atelier_glb.py, capot_sr3ia), et ce
  // qu'elle emporte (presse-étoupe, connecteurs, bague de la tige, panneau des connecteurs) ; la vue éclatée la lève. Le fichier autonome garde le
  // capot plein de la CAO, dans le segment. Ses quatre vis (A290-7116-X409, 2,0 N·m) sont posées par-dessous ([FANUC-SR] fig. 7.3.3 (a), 7.3.2 (a)
  // vue A ; axes à 7 mm du bord, déduits) : dans la vue éclatée, elles descendent.
  const capot = glbGroupe('scara', 'capot2').length > 0;
  // Repères de calage (« scribe marks », [FANUC-SR] fig. 8.3 (a)) côté +y : un trait de part et d'autre de chaque articulation, alignés à q = 0.
  // Rayons et hauteurs : ceux de la CAO à ces places (socle r 66, bras 1 r 64 et r 58, moyeu du bras 2 r 61,5, nez conique r 16 → 30, butée r 19).
  const trait = (parent, r, z0, z1, x0 = 0, pente = 0) => { const L = (z1 - z0) / Math.cos(pente), m = box(0.9, 0.4, L, M.dark);
    m.position.set(x0, r, (z0 + z1) / 2); m.rotation.x = -pente; m.userData.coupe = 'pose'; parent.add(fi(m, 'repere_calage')); };
  const porteCapot = capot ? piecePosee(K, M, 'scara', 'capot2_dessus', piecePosee(K, M, 'scara', 'capot2', j2, 'coque', [[0, 0, 1], 230, 0]), 'pose') : j2;
  prisesCapotSR(K, M, porteCapot, capot ? PANNEAU_EP : 0); if (capot) visCarterSR(K, M, porteCapot, 'vis_panneau', 4, 8, 3, [[38, 0, 194.72, -0.152], [70, -32, 196.59, 0.022], [70, 32, 196.59, 0.022], [102, 0, 194.43, 0.121]]);
  const gaine = gaineSR(K, M, { root, j1, j2, porte: porteCapot }, { s: 1, x: -104.5, z: 386, zc: 181, h0: 275 });
  gaine(0, 0); K.spin.push({ maj: q => gaine(q[0], q[1]) });              // inspecteur et écorché : par K.spin ; atelier : par set()
  // Vis M4 × L à six pans creux, tête φ 7 de 3 mm, du même acier clair que les vis du capot de l'axe 1 dessinées par la CAO
  const visM4 = (p, d, L = 12) => visTige(K, M, 4, L, p, d, 3);
  if (K.live) {
    const vc = groupePose(j2, 'vis_capot', capot && [[0, 0, -1], 50, 0]);
    [[43.9, 52], [43.9, -52], [164, 47.8], [164, -47.8]].forEach(([x, y]) => vc.add(...visM4([x, y, 18], [0, 0, -1])));
    // Bouchons de graissage des réducteurs J1 et J2 (« seal bolt » M4 × 6, A97L-0218-0417#040606, joint collé sous la tête ; [FANUC-SR] tab. 7.3.2 (c))
    // et vis du couvercle du réducteur J2, sous le bras 1 : places relevées sur la fig. 7.3.2 (a) (vue A). Le capot de l'axe 1 a déjà ses vis (CAO).
    const bouchon = (parent, p, d) => { const g = groupePose(parent, 'bouchon_graisse');
      g.add(...visM4([p[0], p[1], p[2] + 0.8 * d[2]], d, 6), at(pxDir(pxRev([[2.1, 0], [4.4, 0], [4.4, 0.8], [2.1, 0.8]], M.rubber, { f: 0.1, seg: 24 }), d), ...p)); };
    const pol = (r, a, z, x0 = 0) => [x0 + r * Math.cos(a * DEG), r * Math.sin(a * DEG), z];
    bouchon(capJ1, pol(27, 69, 58), [0, 0, 1]); bouchon(couvJ2, pol(28.7, 24, -13, R.L1), [0, 0, -1]);
    const v2 = groupePose(j1, 'vis_couvercle_j2', fonteBras && [[0, 0, -1], 170, 0]);
    [-19, 70, 161, -109].forEach(a => v2.add(...visM4(pol(40, a, -13, R.L1), [0, 0, -1])));
    trait(root, 66, 385.4, 390.9); trait(j1, 64, 3.5, 8.5); trait(j1, 58, 17.5, 22.5, R.L1); trait(j2, 61.5, 1, 6);
    // nez : le trait suit la génératrice du cône (r au milieu du trait) ; site : le nez est un logement plus large (BRAS2_SR3IA : r 16 à 34,2 de z −14 à 1)
    if (glbGroupe('scara', 'bras2').length > 0) trait(j2, 16 + 3 * 18.2 / 15, -14, -8, R.L2, Math.atan2(18.2, 15)); else trait(j2, 16 + 3 * 14 / 34, -14, -8, R.L2, Math.atan2(14, 34));
    // Butée de l'axe 1 ([FANUC-SR] fig. 3.3 (a), « J1-axis mechanical stopper », goupille élastique A6-PS-8X30S) : la figure ne dessine que la goupille, enfoncée sous
    // le bras 1 (elle tourne avec lui) et dépassant de 12 mm sous sa face (lu sur la figure ; φ 8 × 30 lus dans la référence). DÉDUIT : sa contre-butée et son azimut, que
    // FANUC ne donne pas. La goupille est dans l'axe du bras 1 (course symétrique) ; elle bute sur le flanc plat du bossage arrière du socle (CAO : plan y = ±52, de
    // x −80 à −47, jusqu'au dessus du socle), qu'elle touche quand son centre est à y = 56, soit à q1 = 180° − asin(56 / r). Pour ±142°, r = 91 mm (jeu de 0,03 mm à 142°).
    // Sur la figure, r vaut ≈ 82,5 mm (lu avec le rayon de 66 du socle et la cote de 132 mm à l'arrière) : la goupille y toucherait le bossage dès ±137,3°. Elle passe
    // à 0,3 mm du coffret arrière (face x = −76) sans le toucher. La coque du bras 1 du site n'a pas le bossage de fonderie qui la tient : la goupille en traverse la paroi.
    groupePose(j1, 'goupille_j1').add(at(cyl('z', 4, 30, M.metal, { f: 0.7 }), 91, 0, -12));
  }
  // Axes 3 et 4 : vis à billes cannelée autour de la tige (écorché). Le moteur 3 tourne l'écrou de vis par courroie : la tige monte ou descend.
  // Le moteur 4 tourne l'écrou de cannelure : la tige tourne. Pour tourner sans monter, l'écrou de vis suit : son angle vaut q4 + 360° × d3 / pas (20 mm, THK BNS 2020).
  if (K.live) {
    // Site : THK BNS 2020 et courroies Gates GT3 5M (organe vis2020) ; fichier autonome : son repli, l'ancien modèle (ORG.vis). poulies : x des
    // moteurs, rayons primitifs des poulies de 40 et de 16 dents, largeur des poulies (mm)
    const VIS = 'vis2020', [xm, rp, rm, bp] = ORG[VIS].poulies;
    const vis = at(new THREE.Group(), R.L2, 0, -15), motVis = []; vis.rotation.z = Math.PI; ecorcheSeul(K, 2, j2).add(vis);
    const fixeVis = glbPiece(K, M, VIS, 'fixe', vis), ev = glbPiece(K, M, VIS, 'vis', vis), ec = glbPiece(K, M, VIS, 'cannelure', vis);
    // Dans l'atelier, la montée est ralentie (ecoVisK : moins de 1° par mm au lieu de 18) ; l'inspecteur garde le vrai pas de 20 mm
    const kv = K.insp ? 360 / ECO.pas : ecoVisK(DYN.scara.vmax[2], DYN.scara.vmax[3]), V = q => ecoVis(q[2], q[3], kv);
    const aEc = q => V(q).cannelure * DEG, aEv = q => V(q).vis * DEG;
    K.spin.push({ nom: 'vis.cannelure', o: ec, f: aEc }, { nom: 'vis.ecrou', o: ev, f: aEv });
    // Poulies motrices (16 dents pour 40) : 2,5 fois l'angle de leur écrou. Chaque maille, centrée sur son axe, tourne sur elle-même.
    const dentsP = Math.round(2 * Math.PI * rp / 5);      // 40 dents : l'avance de la courroie se compte en dents (le rayon primitif du catalogue est arrondi au millième de pouce)
    [['mot3', -26, aEv, 64], ['mot4', 26, aEc, 88]].forEach(([nom, y, f, z]) => {
      const h = at(new THREE.Group(), xm, y, 0); h.userData.pivot = h.position; vis.add(h);
      glbPiece(K, M, VIS, nom, h).traverse(m => { if (m.isMesh) K.spin.push({ nom: 'vis.' + nom, o: m, f: q => ECO.vis * f(q) }); });
      // repères imprimés sur le dos de la courroie (à 2 mm du primitif), entraînés par la poulie de 40 dents
      // la courroie Gates 5MGT (pas de 5 mm, dents à 2,6 mm sous la ligne primitive, dos à 1,4 mm dessus) défile avec ses poulies
      const av = q => dentsP * 5 * f(q) / (2 * Math.PI), dos = [];
      if (K.live) fixeVis.traverse(m => { if (m.isMesh && courroieDefile(K, m, [0, 0], rp, [xm, y], rm, { z0: z, z1: z + bp, dedans: 2.6, dehors: 1.4, pas: 5 }, av) && K.insp) dos.push(m); });
      dos.forEach(m => courroieMarque(K, m, [0, 0], rp, [xm, y], rm, { e: 1.35, z: z + bp / 2, h: 2.77 }, av));
      if (!K.insp) courroieVive(K, vis, [0, 0], rp, [xm, y], rm, { repere: true, e: 2, lg: 6, ep: 1.6, large: 9, mat: M.alu, axe: [0, 0, 1], origine: V3(0, 0, z + bp / 2), plan: (u, v) => V3(u, v, 0) }, q => rp * f(q));
    });
    // Plaque du moteur J3 (« J3 unit », [FANUC-SR] fig. 3 (b)), site seul : sous la bride du moteur J3 (face d'appui en z = 0 de son repère), que la
    // fiche de la vis a remonté de son épaisseur (poulies[4] = 6 mm) ; x vers l'axe J2
    if (ORG.plaque_j3) organ(K, M, 'plaque_j3', vis, { pos: [xm, -26, 64 + bp + ORG[VIS].poulies[4]], dir: [0, 0, 1], i: 2 });
    // Unité de frein de l'axe J3 ([FANUC-SR] fig. 3.1 (a), « Brake unit for J3-axis », sous le moteur J3), site seul : frein à ressorts Kendrion Servo
    // Line 04 vissé sur la plaque (face de l'électroaimant en z = 0 de son repère), entretoise jusqu'à la bride du moteur, que la fiche de la vis a
    // remonté de poulies[5] = 38 mm ; l'arbre du moteur, prolongé, traverse l'entretoise, le frein et la plaque jusqu'à la poulie. Le disque garni
    // et le moyeu tournent avec la poulie du moteur J3. Déduit (docs/INTERIEURS.md) : FANUC ne donne que la place. L'entretoise (r 10 à 16,5) passe
    // entre le moyeu (r 8,6, dépasse de 6,6 mm) et les têtes des colonnettes du flasque (r 17,6 à 22), sous la bride de 34 du moteur.
    if (ORG.frein_j3) {
      const zf = 64 + bp + ORG[VIS].poulies[4], hf = ORG[VIS].poulies[5], L2 = 30, he = hf - L2;
      const fr = organ(K, M, 'frein_j3', vis, { pos: [xm, -26, zf], dir: [0, 0, 1], i: 2, tourne: q => ECO.vis * aEv(q) });
      // lanterne : anneau (r 10,2 à 16,5) entre le moyeu et les têtes des colonnettes du frein, coiffé d'une plaque φ 41 de 5 mm à deux oreilles (r 5, sous les deux trous
      // de la bride du moteur, à r 23) où se vissent ses deux M4 ; plus large, elle toucherait le moteur J4, à 52 mm d'axe en axe ;
      // lamage φ 30,1 de 2,7 pour son centrage, le collet φ 20 du moteur (7 mm) descend dans l'anneau jusqu'à 0,4 mm du moyeu du frein
      // une seule pièce : la plaque est l'enveloppe du φ 41 et de ses deux oreilles, comme une bride à deux trous
      fr.add(fi(at(usine('frein-entretoise|' + he, M.alu, u => {
        const d = 23 / Math.SQRT2, k = Math.SQRT1_2, z0 = he - 5, O = [[d, -d], [-d, d]], C = r => cercle(0, 0, r, 64), Nc = contourN(C(1)); let P = enveloppe([[0, 0, 20.5], ...O.map(([x, y]) => [x, y, 5])]); if (aireContour(P) < 0) P = P.reverse();
        const N = contourN(P), Q = contourDecale(P, -0.4), T = O.map(([x, y]) => r => cercle(x, y, r, 24)), No = contourN(T[0](1)), bas = T.map(t => t(2.3));      // taraudages M4 au diamètre nominal de la vis
        u.bande(P, z0 + 0.4, P, he - 0.4, N).bande(P, he - 0.4, Q, he, N, k).bande(P, z0 + 0.4, Q, z0, N, -k).face(Q, [C(15.45), ...bas], he, 1).face(Q, [C(16.5), ...bas], z0, -1);
        T.forEach(t => u.bande(t(2.3), he, t(2), he - 0.3, No, k, -1).bande(t(2), z0 + 0.3, t(2), he - 0.3, No, 0, -1).bande(t(2.3), z0, t(2), z0 + 0.3, No, -k, -1));
        u.bande(C(15.45), he, C(15.05), he - 0.4, Nc, k, -1).bande(C(15.05), he - 2.7, C(15.05), he - 0.4, Nc, 0, -1).face(C(15.05), [C(10.2)], he - 2.7, 1);
        u.bande(C(10.2), 0.3, C(10.2), he - 2.7, Nc, 0, -1).bande(C(10.5), 0, C(10.2), 0.3, Nc, -k, -1).face(C(16.2), [C(10.5)], 0, -1);
        u.bande(C(16.2), 0, C(16.5), 0.3, Nc, -k).bande(C(16.5), 0.3, C(16.5), z0, Nc);
      }), 0, 0, L2), 'frein_entretoise'));
      // rallonge d'arbre : de la poulie (z 64 de la vis) au collet du moteur, à travers la plaque, le frein et son moyeu. L'arbre du moteur (φ 8, 25 mm sous sa bride)
      // la recouvre dans le moyeu ; frein ouvert seul, elle le remplace. φ 7,94 : jamais confondue avec l'alésage ni avec cet arbre dans une coupe
      fr.add(fi(at(cyl('z', 3.97, hf - 1 + zf - 64, M.metal, { f: 0.3 }), 0, 0, 64 - zf), 'frein_arbre'));
    }
    // Moteurs J3 et J4, site : deux vrais β0.2/5000iS (clé servo40, [FANUC-BIS] fig. 3 (a)) à la place des cylindres pleins de la fiche de la vis ; fichier autonome : l'ancien
    // modèle de la vis garde ses moteurs. DÉDUIT (FANUC ne publie pas ces moteurs) : le J3 sur la lanterne de son frein, connecteurs vers l'arrière du bras ; le J4 sur deux
    // colonnettes du bras 2 (faire_atelier_glb.py, BRAS2_SR3IA), remonté de 7,5 mm au-dessus de sa poulie (son collet φ 20 de 7 mm), ses deux trous de bride dans l'axe du bras,
    // entre les brins de la courroie, connecteurs à 45° vers le nez. Leurs arbres φ 8 portent les poulies de 16 dents.
    if (ORG.frein_j3) {
      const zb3 = 64 + bp + ORG[VIS].poulies[4] + ORG[VIS].poulies[5], zb4 = 88 + bp + COLLET_B02;
      [[2, -26, zb3, -90, aEv, 'scara_vis_moteur_j3'], [3, 26, zb4, 135, aEc, 'scara_vis_moteur_j4']].forEach(([i, y, z, roll, f, fiche]) => {
        const g = organ(K, M, 'servo40', vis, { pos: [xm, y, z], dir: [0, 0, 1], roll, i, tourne: q => ECO.vis * f(q) });
        motVis.push({ g, mod: 'servo40', i }); visBrideB02(M, g, fiche);
      });
    }
    if (K.insp) { glbPiece(K, M, VIS, 'detail', vis); glbPiece(K, M, VIS, 'detail_vis', ev); glbPiece(K, M, VIS, 'detail_cannelure', ec); vis.userData.orgInst = { key: 'vis', mod: VIS, i: 2 }; }
    cablesScara(K, M, { root, j1, j2, vis, VIS, motVis });
  }
  // Pastilles des axes 3 et 4 sur leurs moteurs ; site : le moteur J3, remonté par l'unité de frein (z 107 à 171 du bras 2), garde la sienne
  // au-dessus du frein, 24 mm plus haut que celle de l'axe 4 (comme elle l'était 24 mm plus bas)
  K.badge(2, j2, [R.L2 - 92, 26, ORG.frein_j3 ? 140 : 92], 60, 36); K.badge(3, j2, [R.L2 - 92, -26, 116], 60, 36);
  K.joint(1, j1, { pos: [R.L1, 0, J2Z + 200], axis: [0, 0, 1], d0: [1, 0, 0], r: 125, lab: [R.L1, -110, J2Z + 230] });
  // Axe 3 : la tige coulisse. Axe 4 : elle tourne sur elle-même et emporte la pince.
  const j3 = at(new THREE.Group(), R.L2, 0, 0); j3.userData.seg = 3; j2.add(j3);
  ringAt(K, M, 2, j2, 'z', 24, [R.L2, 0, -20]);
  K.joint(2, j3, { lab: [0, 0, 520], prism: { parent: j2, pos: [R.L2 + 52, 0, -40], dir: [0, 0, -1], len: 70 } });
  const j4 = new THREE.Group(); j4.userData.seg = 4; j3.add(j4); P(4, j4);
  if (K.live) trait(j4, 19, 96, 104);                                      // repère de J4 sur la butée côté plus (modèle de la tige : collier r 19, z 95 à 105)
  j4.add(at(cyl('z', 23, 4, K.ring(3, M), { c: 1, f: 1 }), 0, 0, 64.3), fi(at(cyl('z', 20, 8, M.metal, { f: 2 }), 0, 0, 58), 'scara_bride_outil'));
  // Pince à deux doigts : le point piloté est entre les bouts des doigts
  const PG = pxGripper(K.live, M, 58), fingers = PG.fingers; j4.add(PG.g);
  const grip = v => { const w = R.gripW > 0 ? R.gripW / 2 + 6.5 : 17.5, x = 26 - (26 - w) * v; fingers[0].position.x = x; fingers[1].position.x = -x; }; grip(0);   // les patins se referment sur la pièce tenue
  const tcp = new THREE.Object3D(); tcp.name = 'tcp'; j4.add(tcp);
  // Visseuse (atelier « Vissage ») : moteur, mandrin, embout ; la pointe de l'embout est le point piloté
  const drv = new THREE.Group(); drv.visible = false; j4.add(fi(drv, 'visseuse'));
  const visseuse = pxVisseuse(K.live, M, 58); drv.add(visseuse);
  K.triad(j1, 110); K.triad(j2, 100);
  K.joint(3, j3, { pos: [0, 0, 82], axis: [0, 0, 1], d0: [1, 0, 0], r: 78, lab: [80, -60, 40] });
  K.bone(root, [0, 0, 0], [0, 0, H]); K.sym(root, [0, 0, H - 30], [0, 0, 1]);
  K.bone(j1, [0, 0, 0], [R.L1, 0, 0], T.skC1); K.sym(j1, [R.L1, 0, J2Z], [0, 0, 1]); K.dim(j1, [R.L1 / 2, 0, 0], 'L<sub>1</sub> · 250 mm', 'c1');
  K.bone(j2, [0, 0, 0], [R.L2, 0, 0], T.skC2); K.sym(j2, [R.L2, 0, 0], [0, 0, 1], true); K.dim(j2, [R.L2 / 2, 0, 0], 'L<sub>2</sub> · 200 mm', 'c2');
  K.bone(j3, [0, 0, 470], [0, 0, 0]); K.sym(j3, [0, 0, 90], [0, 0, 1]);
  return { root, tcp, grip, broche: visseuse.userData.rotor, tool(k) { PG.g.visible = k !== 'screw'; drv.visible = k === 'screw'; }, set(q) {
    j1.rotation.z = q[0] * DEG; j2.rotation.z = q[1] * DEG; j3.position.z = R.Z0 - (H + J2Z) - q[2]; j4.rotation.z = q[3] * DEG;
    gaine(q[0], q[1]);
  } };
}
// Écorché du 6 axes (atelier, 2026-12-08) : ce que le manuel du LR Mate 200iD (B-83494EN) place dans le robot en plus des actionneurs. Socle : l'arrière du
// panneau de raccordement, boîte à 4 piles C des codeurs derrière le couvercle de la face +y, butée de l'axe 1 (étape 7, 2026-12-10). Du socle à l'avant-bras :
// faisceau (puissance en noir, codeurs en gris) et deux tuyaux d'air,
// un tronçon par segment avec sa boucle de mou à chaque axe. Avant-bras : moteur de l'axe 6 à côté de celui de l'axe 5, courroie crantée, arbre et renvoi
// conique jusqu'à la bride (schéma type : FANUC ne publie pas le plan du poignet). L'atelier (ecorche6R) et l'inspecteur (inspExtras6R) partagent ces
// tracés ; ils ne diffèrent que par les matières m et le groupe d'accueil G(axe, segment).
// Le faisceau change de segment SUR l'axe de l'articulation (axes 2, 3 et 4), dans un serre-câble à rotule : les deux tronçons y restent bout à bout quel que
// soit l'angle. Axe 2 : le faisceau monte dans l'oreille creuse +y de la tourelle et passe dans le bras 1 par un passe-câble sur l'axe (y = 79,5), au travers de la
// paroi de l'oreille (y 78 à 81) et du flanc du bras (y 74 à 77), percées d'un rond coaxial (faire_atelier_glb.py, LR_PASSE_CABLE ; DÉDUIT : le manuel ne montre pas
// le passage). Axe 3 de même : le faisceau descend dans la joue creuse +y du bras 1 et entre dans le carter J3 par un passe-câble sur l'axe (y = 67,5), au travers de la
// face intérieure de la joue (y 68 à 71) et du flanc du carter (y 64 à 67). L'axe 1 est occupé par son actionneur : une gaine souple monte en hélice autour de lui, du socle à l'épaule, et s'enroule quand l'axe tourne.
// Rend helice(q1, levee) (levee : hauteur dont la tourelle est soulevée, vue éclatée) et les trois liens [accueil, segment suivant, point côté accueil, point
// côté suivant], confondus robot assemblé.
function faisceau6R(M, P, m, G, ouvert) {
  const C = (axis, r, h, mat, x, y, z, f = 1) => at(cyl(axis, r, h, mat, { f }), x, y, z);
  const R0 = G(0, P.root);
  // Panneau de raccordement du socle ([FANUC-LR] fig. 5.1 (c), 8.1 (a)) : la plaque (x −103), le connecteur multibroche (y −27) et les deux raccords d'air
  // Rc1/4 (y +26,6, z 56 et 86) sont dans la CAO. Ici, ce qui est derrière la plaque : le corps du connecteur et la tige des raccords, avec leurs écrous. DÉDUIT :
  // le manuel ne montre que la face extérieure et le profil de la plaque (fig. 8.1 (a)), pas ce qui est derrière ; profondeur de 14 mm et rayons à vue.
  // Site : le panneau de connecteurs (groupe panneau_conn) se démonte avec ce qu'il y a derrière sa plaque : le corps du connecteur et les écrous des raccords le suivent dans la vue éclatée.
  const dosPan = new THREE.Group(); if (glbGroupe('r6', 'panneau_conn').length) dosPan.userData.ex = [[-1, 0, 0], 110, 0]; R0.add(dosPan);
  // Dos du connecteur, contre la plaque (x −99) : boîtier, isolant en retrait, un fût de laiton par contact (les 55 de dosSocleLR), d'où part un fil ; les fils se rassemblent en deux torons
  // dans un manchon thermorétractable. DÉDUIT
  const dosC = fi(new THREE.Group(), 'connecteur_robot'), futs = []; for (let i = -2; i <= 2; i++) for (let k = -5; k <= 5; k++) futs.push([-27 + 5 * i, 80 + 5 * k]); dosPan.add(dosC);
  dosC.add(usine('lr-dos-boitier', m.boite, u => u.repere([-98.9, -27, 80], [1, 0, 0], [0, 1, 0]).plaque(pxRR(46, 92, 4), 8, { arr: 1 })), usine('lr-dos-isolant', m.panneau, u => u.repere([-91, -27, 80], [1, 0, 0], [0, 1, 0]).plaque(pxRR(31, 63, 3), 4.4, { arr: 0.6 })),
    usine('lr-dos-futs', m.laiton, u => futs.forEach(([y, z]) => u.repere([-87, y, z], [1, 0, 0]).tour([[0, 0], [1.25, 0], [1.25, 2.1, 0.2], [0, 2.1]], { n: 10 }))), ...lotVis(M, 4, 4, [[-19, -41], [19, -41], [-19, 41], [19, 41]].map(([y, z]) => [-90.9, y - 27, z + 80]), [1, 0, 0]));
  const nl = machineForte() ? 18 : 8, ml = machineForte() ? 9 : 6, fils = s => futs.filter((e, i) => (e[0] < -29 || e[0] < -24 && i % 2) === s).map(([y, z], i, L) => {      // s : toron de puissance (sinon codeurs) ; chaque fil garde sa place dans son toron
    const a = 2.4 * i, r = (s ? 4 : 3) * Math.sqrt((i + 0.5) / L.length), fin = [-63.5, (s ? -37 : -28.5) + r * Math.cos(a), 90 + r * Math.sin(a)];
    return courbeCable([-85.4, y, z], [8, 0, 0], fin, [-9, 5, -5], nl).map((p, j, C) => { const t = V3(...C[Math.min(j + 1, nl)]).sub(V3(...C[Math.max(j - 1, 0)])).normalize(), n = V3(0, 0, 1).addScaledVector(t, -t.z).normalize(), b = t.clone().cross(n); return Array.from({ length: ml }, (_, h) => V3(...p).addScaledVector(n, 0.62 * Math.cos(h / ml * 2 * Math.PI)).addScaledVector(b, 0.62 * Math.sin(h / ml * 2 * Math.PI)).toArray()); });
  });
  R0.add(fi(usine('lr-fils-puissance', m.noir, u => fils(true).forEach(A => u.peau(A))), 'faisceau'), fi(usine('lr-fils-codeurs', m.gris, u => fils(false).forEach(A => u.peau(A))), 'faisceau'));
  [56, 86].forEach(z => addFi(dosPan, 'raccord_air', C('x', 4.9, 14, m.laiton, -96.2, 26.6, z, 0.8), C('x', 7.8, 4, m.laiton, -96.9, 26.6, z, 0.4)));      // la tige passe dans la plaque (trous de r 5), l'écrou la serre par derrière
  // Boîtier de piles, derrière le couvercle de la face +y du socle ([FANUC-LR] § 7.3.1, fig. 7.3.1 (a), p. 64). La CAO a le couvercle (face à y = 92, 90 × 118,
  // centre z 78,8). Derrière, dans l'ordre : joint A290-7142-X249 (91 × 117), couvercle du boîtier (2 vis à tête fraisée M4 × 12), quatre piles C A98L-0031-0027
  // (2 × 2, debout : les axes sont selon y comme sur la figure ; deux bornes + de chaque côté, déduit des sens de la figure) et la languette qui les sort.
  // DÉDUIT : épaisseurs (joint 1, couvercle 4, parois du bac 2), piles IEC LR14 (φ 26,2 × 50, norme), place de la languette (dans le creux entre les quatre piles).
  const zb = 78.8, grp = (k, ex) => { const g = fi(new THREE.Group(), k); if (ex) g.userData.ex = ex; R0.add(g); return g; };
  const bac = grp('boite_piles');
  bac.add(usine('lr-bac-piles', m.boite, u => u.repere([0, 31, zb], [0, 1, 0], [1, 0, 0]).plaque(pxRR(74, 94, 5), 52, { arr: 0.8, poches: [{ P: pxRR(70, 90, 3.4), h: 50, c: 0.3 }] })));
  bac.add(at(pxDir(pxRev([[4.6, 0], [4.6, 3], [3.4, 5], [3.4, 9]], m.panneau, { f: 0.4, seg: 20 }), [-1, 0, 0]), -37, 48, zb + 34), tube([[-45, 48, zb + 34], [-51, 44, zb + 35], [-54, 20, zb + 36], [-54, -16, zb + 36], [-50, -40, zb + 34], [-46, -49, zb + 36]], 2, m.noir, 30));      // câble des piles vers le faisceau (DÉDUIT)
  const pil = grp('pile_c', [[0, 1, 0], 35, 0]);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j], n) => {
    const x = 13.1 * i, z = zb + 13.1 * j, s = n === 0 || n === 3 ? 1 : -1;                  // s : sens de la borne + (vers le couvercle ou vers le fond)
    pil.add(C('y', 13.1, 48.5, m.pile, x, s > 0 ? 33 : 34.5, z, 1.5), C('y', 2.7, 1.5, M.metal, x, s > 0 ? 81.5 : 33, z, 0.4));
  });
  grp('lr_languette_piles', [[0, 1, 0], 35, 0]).add(box(6, 52, 0.6, m.panneau, 0, 59, zb), box(6, 0.8, 18, m.panneau, 0, 87.4, zb + 6));
  // ouvert (écorché de l'atelier) : le joint, le couvercle intérieur et ses vis sont omis, pour qu'on voie les piles sans casser le plan de coupe ; l'inspecteur les garde
  if (!ouvert) {
    const jp = grp('lr_joint_piles', [[0, 1, 0], 105, 0]);
    // empreinte du couvercle de la CAO (84 × 113, dans l'ouverture du socle), et non les 91 × 117 lus sur la figure : à cette taille, il entrait dans la paroi du socle
    jp.add(box(7, 1, 113, M.rubber, -38.5, 87.5, zb), box(7, 1, 113, M.rubber, 38.5, 87.5, zb), box(70, 1, 11.5, M.rubber, 0, 87.5, zb - 50.75), box(70, 1, 11.5, M.rubber, 0, 87.5, zb + 50.75));
    // couvercle intérieur percé : deux trous des vis fraisées (à fleur), fente de la languette
    grp('lr_couvercle_int_piles', [[0, 1, 0], 70, 0]).add(at(new THREE.Mesh(geo('lr-couv-int', () => {
      const s = new THREE.Shape(); s.moveTo(-35, -45); s.lineTo(35, -45); s.lineTo(35, 45); s.lineTo(-35, 45); s.closePath();
      [-38, 38].forEach(z => { const t = new THREE.Path(); t.absarc(0, z, 4.25, 0, 2 * Math.PI, true); s.holes.push(t); });
      const f = new THREE.Path(); f.moveTo(-3.4, -0.7); f.lineTo(-3.4, 0.7); f.lineTo(3.4, 0.7); f.lineTo(3.4, -0.7); f.closePath(); s.holes.push(f);
      return new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false, curveSegments: 24 }).rotateX(Math.PI / 2);          // de y = −4 à 0
    }), m.boite), 0, 87, zb));
    const vf = grp('lr_vis_couvercle_int', [[0, 1, 0], 100, 0]);
    [-1, 1].forEach(j => vf.add(C('y', 4.2, 2.6, M.metal, 0, 84.5, zb + 38 * j, 0.3), at(new THREE.Mesh(geo('lrhex|2.2', () => new THREE.CircleGeometry(2.2, 6)), M.dark).rotateX(-Math.PI / 2), 0, 87.12, zb + 38 * j)));
  }
  // Butée de l'axe 1 ([FANUC-LR] fig. 3.3 (a), coupe A-A ; § 7.2.4) : goupille élastique A6-PS-8X20S sur le dessus du socle, à r ≈ 72, côté −y, x ≈ 0 (mesuré
  // sur la figure). DÉDUIT : φ 8 × 20 lu dans la référence, enfoncée de 5 mm ; l'ergot sous la tourelle, du côté +y (seule place qui arrête à ±170°) : 16 mm de
  // large, soit ±6,4° à r = 72 ; avec la goupille (±3,2°), il l'atteint à 170,4° : l'atelier (±170°) n'y touche pas. Il est au-dessus du socle (z ≤ 169), de z 171 à
  // 183, sous une patte du voile de la tourelle (site : LR_S1_MOYEU, faire_atelier_glb.py) ; la goupille monte à z 185.
  R0.add(fi(C('z', 4, 20, M.metal, 0, -72, 165, 0.6), 'lr_goupille_j1'));
  // Un tronçon par segment : quatre brins (puissance φ 10, codeurs φ 7,6, deux tuyaux d'air) toronnés serrés, chacun à une place fixe de la section, portée perpendiculairement au tracé (repère
  // transporté le long de la courbe) : les brins ne se traversent pas, même dans les coudes. Section [u, v, rayon, matière, fiche], rayon hors tout de 9,8 : le toron passe dans les serre-câbles
  // (r 11,5). Après l'axe 4, il ne reste que les câbles des axes 5 et 6 et l'air de la pince : toron réduit (6,7). DÉDUIT : FANUC ne donne pas les diamètres du faisceau.
  const LIG = [[-4.8, 0, 5, m.noir, 'faisceau'], [4.3, 0, 3.8, m.gris, 'faisceau'], [0.9, 5.5, 2.6, m.air, 'tuyau_air'], [0.9, -5.5, 2.6, m.air, 'tuyau_air']];
  const LIG4 = [[-3.3, 0, 3.4, m.noir, 'faisceau'], [3, 0, 2.8, m.gris, 'faisceau'], [0.3, 4.7, 2, m.air, 'tuyau_air'], [0.3, -4.7, 2, m.air, 'tuyau_air']];
  let U = V3(1, 0, 0);                                                     // direction u du toron : reprise d'un tronçon au suivant (les segments sont parallèles à q = 0)
  const run = (g, pts, L, lead) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'centripetal'), n = Math.max(12, Math.ceil(c.getLength() / 8)), C = c.getSpacedPoints(n), q = L.map(() => []);
    C.forEach((p, i) => {
      const t = C[Math.min(i + 1, n)].clone().sub(C[Math.max(i - 1, 0)]).normalize(); U = U.clone().addScaledVector(t, -U.dot(t)).normalize(); const v = V3().crossVectors(t, U);
      L.forEach(([a, b], k) => q[k].push(p.clone().addScaledVector(U, a).addScaledVector(v, b).toArray()));
    });
    L.forEach(([, , r, mat, k], i) => { if (lead && lead[i]) q[i].unshift(...lead[i]); g.add(fi(tube(q[i], r, mat, 2 * n, SERRE), k)); });
    return q;
  };
  // Manchon (gaine tubulaire, r 9,9 à 11,4) à chaque articulation, sur son axe : le toron y passe et s'y tord ; il cache le raccord entre deux tronçons. a, b : bouts, de part et d'autre de p le long de d
  const serre = (g, p, d, a = 11, b = 11) => g.add(fi(at(pxDir(pxRev([[9.9, -a], [11.4, -a], [11.4, b], [9.9, b], [9.9, -a]], m.boite, { f: 0.4, seg: 24, open: 1 }), d), ...p), 'faisceau'));
  const H = { rho: 56, f0: 229 * DEG, z0: 150, z1: 198, r: 8.5, n: troncons(28), m: pansR(8.5, 10) }, hA = [H.rho * Math.cos(H.f0), H.rho * Math.sin(H.f0)], S1 = G(0, P.j1), S2 = G(1, P.j2), S3 = G(2, P.j3), J4 = G(4, P.j4);
  P.toron = run(R0, [[-66, -32, 88], [-56, -42, 100], [-46, -50, 112], [hA[0], hA[1] - 2, 130], [hA[0], hA[1], H.z0]], LIG, [null, null, [[-89.2, 26.6, 56], [-81, 26.6, 56], [-73, 17, 62], [-68, -8, 77]], [[-89.2, 26.6, 86], [-81, 26.6, 86], [-73, 19, 86.5], [-68, -4, 87]]])[0];      // des fils du connecteur (câbles) et des raccords (tuyaux) ; toron de puissance : les câbles du moteur de l'axe 1 s'y réunissent (brancher6R)
  S1.add(fi(box(16, 12, 12, M.metal, 0, 72, 177), 'lr_ergot_j1'));
  // tourelle : de la gaine de l'axe 1 à l'oreille creuse +y (y 81 à 114), sous le toit (z ≥ 238 pour |y| < 82), puis sur l'axe 2 jusqu'au passe-câble
  run(S1, [[hA[0], hA[1], H.z1], [-39, -36, 209], [-45, -10, 219], [-42, 40, 222], [-36, 78, 226], [-28, 96, 244], [-10, 99, 290], [0, 98, P.D1 - 14], [0, 94, P.D1 - 3], [0, 86, P.D1], [0, 79.5, P.D1]], LIG);
  // bras J2 : par la fenêtre du moyeu mené (faire_atelier_glb.py, LR_S2_MOYEU), derrière le moteur de l'axe 3 (y ≤ 19,5), puis dans la joue creuse +y (y 71 à 110, ouverte vers le corps
  // sous z 190) jusqu'à l'axe 3
  run(S2, [[0, 79.5, 0], [-2, 71, 2], [-9, 67, 12], [-20, 66, 28], [-29, 60, 52], [-33, 49, 86], [-33, 49, 116], [-27, 66, 145], [-22, 86, 178], [-15, 92, 232], [-6, 92, 272], [0, 91, P.A2 - 13], [0, 86, P.A2 - 3], [0, 78, P.A2], [0, 67.5, P.A2]], LIG);
  // carter J3 : sous le moteur et la cloison de l'axe 4 (z ≥ 1), puis dans l'arbre creux de l'axe 4 (r 13, x 69 à 93), du côté +y (le moyeu de l'axe 3 est du côté −y)
  run(S3, [[0, 67.5, 0], [1, 60, -2], [6, 51, -9], [18, 40, -18], [36, 24, -21], [50, 10, -14], [59, 2, -4], [68, 0, 0], [80, 0, 0], [91, 0, 0]], LIG);
  // avant-bras : monte derrière les moteurs J5 et J6, puis file resserré dans le creux entre leurs connecteurs (|y| ≥ 11,4, z 20 à 31), au-dessus des carters (z ≤ 20)
  run(J4, [[91 - P.a, 0, 0], [-40, 0, 0.5], [-35.5, 0, 6], [-33, 0, 15], [-28, 0, 24], [-18, 0, 28.5], [0, 0, 29], [20, 0, 29], [44, 4, 33]], LIG4);
  serre(R0, [hA[0], hA[1], H.z0], [0, 0, 1], 12, 5); serre(S1, [hA[0], hA[1], H.z1], [0, 0, 1], 5, 6); serre(S1, [0, 79.5, P.D1], [0, 1, 0], 9, 9); serre(S2, [0, 67.5, P.A2], [0, 1, 0], 7, 10); serre(S3, [91, 0, 0], [1, 0, 0], 16, 4);
  // Gaine en hélice de l'axe 1 : tube à n × m facettes dont les sommets sont recalculés quand q1 change. Angle f = f0 + q1·s(t), s adouci (tangente verticale
  // aux deux serre-câbles) ; section portée par la direction radiale N1 et par T × N1 (la tangente T n'a pas de composante radiale : rayon constant).
  const hv = tuyauVif(H.n, H.m, H.r, m.noir), helice = (q1, levee = 0) => {
    const th = q1 * DEG, dz = H.z1 - H.z0 + levee;
    for (let i = 0; i <= H.n; i++) {
      const t = i / H.n, f = H.f0 + th * t * t * (3 - 2 * t), w = H.rho * th * 6 * t * (1 - t), c = Math.cos(f), s = Math.sin(f), tl = Math.hypot(w, dz), tf = w / tl, tz = dz / tl;   // T = tf·e_f + tz·e_z
      hv.anneau(i, H.rho * c, H.rho * s, H.z0 + dz * t, c, s, 0, -tz * s, tz * c, -tf);                                                                                 // N1 = (c, s, 0), N2 = T × N1
    }
    hv.fin();
  };
  helice(0); R0.add(fi(hv.mesh, 'faisceau'));
  return { helice, J4, liens: [[S1, P.j2, [0, 79.5, P.D1], [0, 79.5, 0]], [S2, P.j3, [0, 67.5, P.A2], [0, 67.5, 0]], [S3, P.j4, [91, 0, 0], [91 - P.a, 0, 0]]] };
}
// Poignet du LR Mate, commun à l'écorché et à l'inspecteur. Moteurs J5 et J6 côte à côte dans l'avant-bras ([FANUC-LR] fig. 3.1 (a)) : FANUC β0.3iS avec frein
// (□40 × 109), axes à y = ∓22, brides à x = 82 (place mesurée : r ≥ 46,5 de x = −40 à 85, coins à 46,5). Schéma DÉDUIT (FANUC ne le publie pas) : le mouvement
// n'entre dans le poignet que par l'axe 5, qui ne bouge pas quand le poignet tourne ; les deux joues de la chape sont creuses (joue −y de y −43,4 à −32,6, joue +y
// de 33,9 à 50,3, mesurées sur la coque du site). Pour chaque moteur :
//   - un renvoi conique 1:1 (16 dents, module 0,8, cônes à 45°) sur son arbre φ 8 : pignon à 1,5 mm de l'épaulement de la bride (x 89), de x 90,6 à 92,7 ; sommets
//     des cônes à x = 97 ; roue du côté de sa joue, sur un arbre transversal φ 6 (axe y) ;
//   - une courroie crantée GT2 (pas de 2 mm, large de 6) dans le plan de la joue, de cet arbre à une poulie posée sur l'axe 5 (entraxe 68).
// Axe 5 (plan y = −38) : poulies de 16 dents (1:1) ; celle de l'axe 5 entraîne, par un arbre φ 5, le générateur d'onde du CSF-8, dont le corps traverse la paroi
// intérieure de la joue (posé par build6R : entrée à y = −32,8, sortie vers +y vissée au fond d'une cuvette du poignet). Axe 6 (plan y = 43) : poulies de 16 et
// 35 dents ; celle de 35 est sur l'arbre de l'axe 6 (φ 6), qui suit l'axe 5 jusqu'à la roue conique de 28 dents du poignet ; elle mène le pignon de sortie de
// 13 dents (axe 6), sur le générateur d'onde du CSF-8 de l'axe 6 ; sommets de ces deux cônes au centre W du poignet. Le poignet tient côté +y par un roulement
// 61803 (17 × 26 × 5) logé dans la paroi intérieure de la joue, sur son moyeu, que l'arbre de l'axe 6 traverse. train(q) : angles du train de l'axe 6 (ecoPoignet).
const LR_POIGNET = { xa: 97, rc: 6.4, y5: -38, y6: 43, z16: 16, z35: 35, pas: 2, larg: 6, palier: [8.5, 13, 30.6, 35.6], cp: 0.8 };
function poignet6R(K, M, b, J4, J5, courroie) {
  const W = LR_POIGNET, servo = moteurNote(K, 5, 'servo40f', organ(K, M, 'servo40f', J4, { pos: [82, 22, 0], dir: [-1, 0, 0], i: 5, roll: -90 }));
  const k5 = ecoK(K, 4, 'hd8');        // au rythme du générateur d'onde de l'axe 5
  const m5 = q => k5 * q[4] * DEG, a5 = q => -k5 * q[4] * DEG;           // axe 5 : rotor et pignon autour de +x ; roue, arbres et poulies autour de +y, comme le générateur d'onde
  const t6 = courroie6(K, M, J4, courroie), moteur6 = q => t6(q).moteur * DEG, arbre6 = q => t6(q).arbre * DEG, roue6 = q => t6(q).roue * DEG;
  // renvois coniques des moteurs : pignon d'axe +x (couché), roue d'axe y ; la roue de l'axe 6 est du côté +y du sommet (même sens que le pignon), celle de l'axe 5 du côté −y (sens contraire)
  const cone = (nom, ra, rb, x, y, couche, f) => { const c = new THREE.Mesh(coneAlese(ra, rb, W.rc - 4.28, 16, 0.9, couche ? 4 : 3, couche ? {} : { ph: 0.5, dos: 1, moyeu: [5, 2.5] }), M.metal);     // alésés à l'arbre φ 8 du moteur, φ 6 du renvoi
    if (couche) { c.rotation.order = 'ZYX'; c.rotation.z = -Math.PI / 2; } c.position.set(x, y, 0); J4.add(fi(c, 'lr_renvoi_moteur')); K.spin.push({ nom, o: c, axe: 'y', f }); };
  cone('conique6.pignon', W.rc, 4.28, W.xa - W.rc, 22, true, moteur6); cone('conique6.roue', 4.28, W.rc, W.xa, 22 + 4.28, false, arbre6);
  cone('conique5.pignon', W.rc, 4.28, W.xa - W.rc, -22, true, m5); cone('conique5.roue', W.rc, 4.28, W.xa, -22 - W.rc, false, a5);
  const arbre = (nom, fiche, r, x, y0, y1, f, clips = []) => { const m = at(new THREE.Mesh(arbreG(r, y1 - y0, clips.map(y => y - y0)), M.metal), x, y0, 0); J4.add(fi(m, fiche)); K.spin.push({ nom, o: m, axe: 'y', f }); };
  arbre('arbre6.renvoi', 'lr_arbre_renvoi', 3, W.xa, 26.5, W.y6 + 4.5, arbre6); arbre('arbre5.renvoi', 'lr_arbre_renvoi', 3, W.xa, W.y5 - 4.5, -26.5, a5);
  arbre('arbre6.axe5', 'arbre_j6', 3, b, 7.7 * W.cp, W.y6 + 4.5, roue6, [W.y6 + 3.55]); arbre('arbre5.axe5', 'lr_arbre_j5', 2.5, b, W.y5 - 4.5, -32.8, a5);
  courroieJoue(K, M, J4, courroie, 'courroie5', W.y5, [W.xa, W.z16, 3, a5], [b, W.z16, 2.5, a5], false);
  // roulement du moyeu +y du poignet (61803 : 17 × 26 × 5), bague extérieure dans la paroi de la joue : il ne tourne qu'avec l'axe 5
  const [ri, re, y0, y1] = W.palier, pal = new THREE.Mesh(roulementG(ri, re, y1 - y0), M.metal);
  pal.position.set(b, y0, 0); J4.add(fi(pal, 'lr_roulement_poignet'));
  // couple conique du poignet : roue de 28 dents sur l'arbre de l'axe 6 (repère de l'avant-bras), pignon de sortie de 13 dents (repère du poignet), sur le moyeu
  // d'entrée du CSF-8 de l'axe 6 ; sommets au centre W. Taille 0,8 de l'ancien renvoi (pignon de x 13 à 19,4) : le pignon finit devant le moyeu (x 19,9)
  // déphasages : un creux du pignon en face d'une dent de la roue ; dans l'inspecteur, les angles du train sont comptés depuis la pose de repos (courroie6)
  const conePoignet = (nom, ra, rb, h, n, rr, x, y, g, couche) => { const c = new THREE.Mesh(coneAlese(ra, rb, h, n, 1.1, rr, couche ? { ph: 0.25, dos: 0.2, bout: [1.49, 7] } : { ph: K.insp ? R6.q0[4] * ECO.zr / 360 : 0, dos: 1.5, moyeu: [6, 4], clip: true }), M.metal); if (couche) { c.rotation.order = 'ZYX'; c.rotation.z = -Math.PI / 2; } c.position.set(x, y, 0); g.add(fi(c, 'renvoi_conique'));
    K.spin.push({ nom: 'conique.' + nom, o: c, axe: 'y', f: q => t6(q)[nom] * DEG }); };       // chacun tourne sur son propre axe (y local)
  const s = W.cp;
  conePoignet('roue', 16.2 * s, 24.3 * s, 3.9 * s, ECO.zr, 3, b, 7.7 * s, J4, false); conePoignet('sortie', 7.7 * s, 11.6 * s, 8.1 * s, ECO.zc, 2, 16.2 * s, 0, J5, true);
  return { servo, train: t6, m5 };
}
// Courroie crantée GT2 dans le plan x-z d'une joue de la chape du LR Mate (y = y0) : poulies d'axe y en p1 = [x, dents, rayon d'alésage, angle(q)] et p2 (même sens de rotation),
// courroie lisse (courroieG) et crans qui défilent ; reperes : aussi les repères du dos. Noms des poulies : nom.motrice (p1) et nom.menee (p2).
function courroieJoue(K, M, J4, mat, nom, y0, p1, p2, reperes) {
  const W = LR_POIGNET, r = n => n * W.pas / (2 * Math.PI), [x1, n1] = p1, [x2, n2] = p2, C = x2 - x1, L = 2 * C + Math.PI * (r(n1) + r(n2)), dents = Math.round(L / W.pas), G = GT[W.pas];
  const ph = courroiePhases([0, x1], r(n1), [0, x2], r(n2), dents);
  [[p1, 'motrice'], [p2, 'menee']].forEach(([[x, n, rb, f], s], i) => {
    const m = new THREE.Mesh(poulieAlesee(r(n), W.larg + 1, n, 0.75, rb, ph[i]), M.alu); m.position.set(x, y0, 0); J4.add(fi(m, 'poulie_crantee')); K.spin.push({ nom: nom + '.' + s, o: m, axe: 'y', f });
  });
  const lisse = new THREE.Mesh(geo(`lr-courroie|${n1}|${n2}|${C}`, () => courroieG(r(n1), r(n2), C, W.larg, W.pas)), mat || M.dark); lisse.rotation.y = Math.PI / 2; lisse.position.set(x1, y0, 0); J4.add(fi(lisse, 'courroie'));
  // plan (u, v) = (z, x) : le sens direct va de z vers x, autour de +y, comme les poulies ; la courroie avance du rayon primitif × l'angle de la poulie p1
  const o = { axe: [0, 1, 0], origine: V3(0, y0, 0), plan: (u, v) => V3(v, 0, u) }, avance = q => r(n1) * p1[3](q);
  courroieVive(K, J4, [0, x1], r(n1), [0, x2], r(n2), { ...o, n: dents, ...cranGT(W.pas), large: W.larg - 0.04, mat: mat || M.dark }, avance);
  if (reperes) courroieVive(K, J4, [0, x1], r(n1), [0, x2], r(n2), { ...o, repere: true, e: G.hs - G.ht - G.pld + 0.03, lg: 1.2, ep: 0.1, large: W.larg - 0.6, mat: M.alu }, avance);
}
// Axe 3 du LR Mate : le moteur est dans le bras J2, couché le long de y ([FANUC-LR] fig. 3.1 (a), à l'échelle : cadre de 60 × 60, tourné de 15°, à 174 mm sous l'axe 3 et 14 mm en
// arrière ; ici 172 mm, pour que l'angle bas de sa bride passe dans le creux du bras), et entraîne l'entrée du réducteur par une courroie crantée. FANUC ne publie ni la courroie ni le montage du réducteur ; DÉDUIT :
// - moteur βiS 0.4 avec frein (□60 × 101,5), bride contre la cloison du bras (face à y = −75,5) ; poulies de 20 dents au pas de 3 mm (rapport 1), à flasques, denture large de 6,6 (courroie de 6), à
//   y = −99, dans la joue creuse −y du bras (y −110 à −67) ;
// - le CSF-14-50 est dans l'articulation, entre la joue et le bossage du carter J3 : sa couronne est vissée dans le logement de la joue (faire_atelier_glb.py, LR_S2_LOGEMENT), sa
//   flexspline au moyeu du carter J3 (LR_J3_MOYEU, face à y = −66), et un roulement à rouleaux croisés (φ 70 × 86 × 8) entre les deux porte le carter ;
// - la poulie menée est sur un arbre φ 6 qui entre de 10 mm dans l'alésage standard du générateur d'onde ([HD-CSF-C] tab. 041-1 : φV = 6), dont le moyeu finit à y −94,5.
// (Jusqu'au 2026-12-21, le réducteur et la poulie étaient dans le carter J3, et la courroie en sortait par une fente : le réducteur ne tenait que par son moyeu.)
const LR_J3 = { xm: -14, zm: 128, yf: -75.5, yb: -99, ys: -66, roulis: 2, palier: [35.15, 42.9, -80, 8] };
// Bague de roulement vue de l'extérieur : deux bagues et le jour entre elles. Axe y, de y0 à y0 + b
function roulementBagues(M, ri, re, y0, b) {
  const g = new THREE.Group(), e = (re - ri) * 0.36, an = (a, c, y, h, mat) => pxDir(pxRev([[a, 0], [c, 0], [c, h], [a, h], [a, 0]], mat, { f: 0.05, seg: 40, open: 1 }), [0, 1, 0]).translateZ(y);
  g.add(an(ri, ri + e, y0, b, M.metal), an(re - e, re, y0, b, M.metal), an(ri + e, re - e, y0 + b * 0.12, b * 0.76, M.dark)); return g;
}
// Vis d'une bride de moteur □60 (quatre trous φ 5,5 sur φ 70, [FANUC-BIS] fig. 3 (d)) : M5, têtes dans les dégagements d'angle, tige de L derrière la face d'appui. mj : organe du moteur
function visMoteur60(M, mj, L) {
  const g = fi(new THREE.Group(), 'lr_vis_bride_moteur'), a = 35 / Math.SQRT2; g.position.copy(mj.position); g.quaternion.copy(mj.quaternion); g.userData.ex = [[0, 0, 1], 120, 1]; mj.parent.add(g);
  [[a, a], [-a, a], [a, -a], [-a, -a]].forEach(([x, y]) => { const t = pxVis(4.25, [x, y, 6], [0, 0, 1], M.metal); t.scale.z = 5 / (1.1 * 4.25); g.add(t, at(cyl('z', 2.45, L + 6, M.metal, { f: 0.2 }), x, y, -L)); });
}
// Solides tournés et dentés des transmissions, d'axe y : faces écrites couche par couche dans S = { p, n } (positions, normales, sans index).
// peau : flancs entre les couches L (même nombre de points [x, y, z], contour fermé, sens direct vu de +y : de z vers x). Le long du contour, deux facettes voisines à moins
// de pli degrés partagent leur normale (flanc de dent, cercle) ; d'une couche à l'autre l'arête reste vive (chanfreins).
function peau(S, L, pli = 38) {
  const cos = Math.cos(pli * DEG), s3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], un = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  for (let c = 0; c + 1 < L.length; c++) {
    const A = L[c], B = L[c + 1], n = A.length, F = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, t = s3(B[j], A[i]), u = s3(B[i], A[j]); F.push(un([t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]])); }      // diagonales : juste aussi quand un côté est réduit à un point
    const N = (i, f) => { const a = F[f], b = F[f === i ? (i + n - 1) % n : i % n]; return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > cos ? un([a[0] + b[0], a[1] + b[1], a[2] + b[2]]) : a; };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ni = N(i, i), nj = N(j, i); S.p.push(...A[i], ...A[j], ...B[j], ...A[i], ...B[j], ...B[i]); S.n.push(...ni, ...nj, ...nj, ...ni, ...nj, ...ni); }
  }
  return S;
}
// Pièce de révolution de profil P = [[r, y], …] (le dehors est à droite du trajet : flanc extérieur en montant), n côtés ; angles : un angle par point du contour (raccord à une denture)
const tourne = (S, P, n, angles) => { const A = angles || Array.from({ length: n }, (_, i) => i * 2 * Math.PI / n); return peau(S, P.map(([r, y]) => A.map(a => [r * Math.sin(a), y, r * Math.cos(a)]))); };
const solide = S => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(S.p.length / 3 * 2), 2)); return g; };
// Anneau élastique pour arbre de rayon r (DIN 471 : d1 → [épaisseur s, fond de gorge d2, largeur b du dos]), posé de y à y + s, oreilles vers +x ; une fente de 24° entre les oreilles
const DIN471 = { 5: [0.6, 4.8, 1.1], 6: [0.7, 5.7, 1.3], 8: [0.8, 7.6, 1.5] };
function circlipG(S, r, y) {
  const [s, d2, b] = DIN471[2 * r], ri = d2 / 2, ex = 0.35 * b, f = 12 * DEG, n = 30, C = [];              // dos d'épaisseur b au milieu, amincie vers les oreilles
  for (let i = 0; i <= n; i++) { const t = f + (2 * Math.PI - 2 * f) * i / n, o = i <= 2 || i >= n - 2 ? 1.05 * b + 0.5 : b - ex * (1 + Math.cos(t)) / 2; C.push([ri * Math.sin(t + Math.PI / 2), ri * Math.cos(t + Math.PI / 2), (ri + o) * Math.sin(t + Math.PI / 2), (ri + o) * Math.cos(t + Math.PI / 2)]); }
  const bas = y, haut = y + s;
  for (let i = 0; i < n; i++) {
    const [a, b2, c, d] = C[i], [e, g, h, k] = C[i + 1], quad = (P, N) => { [0, 1, 2, 0, 2, 3].forEach(q => { S.p.push(...P[q]); S.n.push(...N); }); };
    quad([[a, haut, b2], [c, haut, d], [h, haut, k], [e, haut, g]], [0, 1, 0]); quad([[a, bas, b2], [e, bas, g], [h, bas, k], [c, bas, d]], [0, -1, 0]);
    const l = Math.hypot(c + h, d + k); quad([[c, bas, d], [h, bas, k], [h, haut, k], [c, haut, d]], [(c + h) / l, 0, (d + k) / l]);
  }
  [[C[0], -1], [C[n], 1]].forEach(([[a, b2, c, d], v]) => { const l = Math.hypot(c - a, d - b2), N = [v * (d - b2) / l, 0, -v * (c - a) / l], P = [[a, bas, b2], [c, bas, d], [c, haut, d], [a, haut, b2]]; (v < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).forEach(q => { S.p.push(...P[q]); S.n.push(...N); }); });
}
// Arbre d'axe y, de y = 0 à L, chanfreiné, avec ses gorges et ses anneaux élastiques aux hauteurs clips (bas de l'anneau)
function arbreG(r, L, clips = []) {
  return geo(`arbre|${r}|${L}|${clips}`, () => {
    const S = { p: [], n: [] }, c = 0.3, P = [[0, 0], [r - c, 0], [r, c]];
    [...clips].sort((a, b) => a - b).forEach(y => { const [s, d2] = DIN471[2 * r]; P.push([r, y - 0.05], [d2 / 2, y - 0.05], [d2 / 2, y + s + 0.05], [r, y + s + 0.05]); circlipG(S, r, y); });
    P.push([r, L - c], [r - c, L], [0, L]); return solide(tourne(S, P, 32));
  });
}
// Roulement à billes à flasques, d'axe y, de y = 0 à B : bague extérieure, bague intérieure (épaisseur eb), flasques en retrait des faces
function roulementG(ri, re, B) {
  return geo(`roulement|${ri}|${re}|${B}`, () => {
    const S = { p: [], n: [] }, eb = 0.27 * (re - ri), c = 0.3, t = 0.35, a = ri + eb, b = re - eb;
    tourne(S, [[ri + c, 0], [a, 0], [a, t], [a + 0.12, t], [a + 0.12, t + 0.25], [b - 0.12, t + 0.25], [b - 0.12, t], [b, t], [b, 0], [re - c, 0], [re, c], [re, B - c], [re - c, B], [b, B], [b, B - t], [b - 0.12, B - t], [b - 0.12, B - t - 0.25],
      [a + 0.12, B - t - 0.25], [a + 0.12, B - t], [a, B - t], [a, B], [ri + c, B], [ri, B - c], [ri, c], [ri + c, 0]], 64);
    return solide(S);
  });
}
// Courroies Gates PowerGrip GT ([GATES-L] p. 14 imprimée, cotes de référence ; pld : demi-écart entre diamètres primitif et extérieur des pignons, p. 29 et 31) : pas → hauteur
// totale hs, hauteur de dent ht, ligne primitive au-dessus du fond plat pld, hauteur mini des flasques hf au-dessus du diamètre extérieur (tableau 22, p. 78). Forme de la dent
// (non cotée) : demi-largeurs 0,39 p à la base et 0,296 p au sommet, arrondis 0,12 p et 0,06 p, mesurées sur la figure de la 5MGT (generateurs/courroie_gt3_5m.py).
const GT = { 2: { hs: 1.52, ht: 0.76, pld: 0.254, hf: 1.1 }, 3: { hs: 2.41, ht: 1.14, pld: 0.381, hf: 1.7 } };
// Demi-profil d'une dent de courroie de pas 1 (u : du bord vers le milieu, v : 0 fond plat → 1 sommet)
const GT_DENT = [[-0.45, 0], [-0.4, 0.05], [-0.37, 0.2], [-0.335, 0.58], [-0.3, 0.83], [-0.235, 0.97], [-0.17, 1]];
function poulieAlesee(r, h, n, depth, rb, ph = 0, joues = n <= 20) {
  // Poulie crantée GT d'axe y, denture de y = −h/2 à h/2, rayon primitif r, n creux (un creux à l'angle ph, de z vers x), alésage débouchant de rayon rb. Le pas est celui de r ; depth n'est
  // plus que l'ancienne profondeur (repli hors du pas de 2 et 3 mm). joues : flasques inclinés de 16° dehors de la denture (tableau 22 ; Gates, p. 62 : deux flasques sur une des deux poulies suffisent) ;
  // sinon voile évidé et moyeu (forme déduite).
  return geo(`poulie|${r}|${h}|${n}|${depth}|${rb}|${ph}|${joues}`, () => {
    const pas = 2 * Math.PI * r / n, G = GT[Math.round(pas)] || { ht: depth, pld: 0, hf: 1 }, re = r - G.pld, j = 0.05, S = { p: [], n: [] }, C = [], H = h / 2, c = 0.25;
    for (let k = 0; k < n; k++) {
      const a0 = ph + k * 2 * Math.PI / n, D = GT_DENT.map(([u, v]) => [(u * pas - j) / re, re - v * (G.ht + j)]);
      D.forEach(([a, q]) => C.push([a0 + a, q])); [...D].reverse().forEach(([a, q]) => C.push([a0 - a, q]));
    }
    const A = C.map(x => x[0]), anneau = (y, f) => C.map(([a, q]) => { const v = f(q); return [v * Math.sin(a), y, v * Math.cos(a)]; }), rf = re - G.ht - j - 0.15;
    if (joues) {
      peau(S, [anneau(-H, q => q), anneau(H, q => q)]);
      const e = 0.5, rj = re + G.hf, d = (rj - re) * Math.tan(16 * DEG) / 2;                                // flasque de 0,5 mm (déduit) serti contre la denture, évasé de 16° (moitié de la pente dans l'épaisseur)
      for (const s of [-1, 1]) { const P = [[rf - 0.4, H - 0.01], [re, H], [rj, H + d], [rj, H + d + e * 0.7], [re, H + e], [rf - 0.4, H + e], [rf - 0.4, H - 0.01]].map(([q, y]) => [q, s * y]); tourne(S, s > 0 ? P : P.reverse(), 48); }
      tourne(S, [[rf - 0.3, -H], [rb + c, -H], [rb, c - H], [rb, H - c], [rb + c, H], [rf - 0.3, H]].reverse(), 48);
    } else {
      peau(S, [anneau(-H, q => Math.min(q, re - c)), anneau(c - H, q => q), anneau(H - c, q => q), anneau(H, q => Math.min(q, re - c))]);
      const rm = rb + 2.6, rv = rf - 1.2, v = 0.28 * h, face = [[rf + 0.1, H], [rv, H], [rv - 0.4, H - v], [rm + 0.4, H - v], [rm, H], [rb + c, H], [rb, H - c]];
      for (const s of [-1, 1]) { const T = [anneau(s * H, q => Math.min(q, re - c)), anneau(s * H, () => rf)]; peau(S, s > 0 ? T : T.reverse()); }
      tourne(S, [...face, ...face.map(([q, y]) => [q, -y]).reverse()], 48);
    }
    return solide(S);
  });
}
// Roue conique droite d'axe y, de y = 0 (rayon primitif ra) à y = h (rayon primitif rb), alésée de part en part au rayon rr : denture Gleason droite à 20° (KHK, Gear Technical Reference,
// tableau 4.16 : ha1 = 2 m − ha2, ha2 = 0,54 m + 0,46 m / (z2 cos δ1 / z1 cos δ2), hf = 2,188 m − ha ; épaisseur : tableau 5.5, K négligé), arbres à 90°. Le flanc est la développante de la roue droite
// équivalente (cône complémentaire, tableau 5.6), chaque point ramené vers le sommet des cônes. Longueur de dent : au plus le quart de la génératrice (KHK : au plus le tiers), moins si l'alésage
// l'impose (0,5 mm de matière sous le pied, déduit). depth : ancienne profondeur, gardée dans la signature ; o.ph : déphasage en pas (dent à l'angle 0, de z vers x : à régler pour qu'un creux soit en face d'une dent), o.dos : matière derrière le
// gros bout (mm), o.moyeu : [rayon, longueur] du moyeu derrière le dos, goupillé sur l'arbre (goupille élastique φ 1,5, ISO 8752), o.clip : anneau élastique devant le petit bout, o.bout : [rayon, longueur]
// du bout d'arbre qui sort derrière le dos ; le pignon est alors tenu devant par une rondelle et une vis M2 (ISO 7089 et 4762).
function coneAlese(ra, rb, h, n, depth, rr, o = {}) {
  const { ph = 0, dos = 0.4, moyeu = null, clip = false, bout: fin = null } = o;
  return geo(`cone|${ra}|${rb}|${h}|${n}|${depth}|${rr}|${ph}|${dos}|${moyeu}|${clip}|${fin}`, () => {
    const R = Math.max(ra, rb), d = Math.atan2(Math.abs(ra - rb), h), co = Math.cos(d), si = Math.sin(d), m = 2 * R / n, zp = R / Math.tan(d), Rv = R / co, al = 20 * DEG, Rb = Rv * Math.cos(al);
    const k = Math.tan(Math.min(d, Math.PI / 2 - d)) ** 2, petit = (0.54 + 0.46 * k) * m, ha = d > Math.PI / 4 + 1e-9 ? petit : 2 * m - petit, hf = 2.188 * m - ha;
    const ep = Math.PI * m / 2 + 2 * (ha - m) * Math.tan(al) - 0.06 * m, inv = x => Math.tan(x) - x, psi = q => ep / (2 * Rv) + inv(al) - inv(Math.acos(Math.min(1, Rb / q)));       // demi-épaisseur angulaire (roue équivalente) ; jeu 0,06 m, déduit
    const ta = Rv + ha, tf = Rv - hf, t0 = Math.max(Rb, tf + 0.3 * m), D = [[tf, psi(t0) + 0.22 * m / Rv]], C = [];
    for (let i = 0; i <= 4; i++) { const q = t0 + (ta - t0) * i / 4; D.push([q, psi(q)]); }
    for (let i = 0; i < n; i++) { const a0 = (i + ph) * 2 * Math.PI / n; D.forEach(([q, a]) => C.push([a0 - a / co, q])); [...D].reverse().forEach(([q, a]) => C.push([a0 + a / co, q])); }
    // point de rayon q de la roue équivalente, ramené au rapport l vers le sommet : [rayon, distance axiale au sommet]
    const bout = (q, l) => [l * (R + (q - Rv) * co), l * (zp - (q - Rv) * si)], zd = zp + dos, haut = rb > ra, y = z => haut ? h - zp + z : zp - z;
    const pied = bout(tf, 1)[0], lt = Math.max(Math.min(ra, rb) / R, 0.75, (rr + 0.5) / pied), lg = q => Math.min(1, zd / bout(q, 1)[1]), c = 0.12 * m, tc = ta - c;
    const S = { p: [], n: [] }, sol = (T, k) => { const U = T.map(([x, z]) => [x, y(z)]); tourne(S, haut ? U.reverse() : U, k); };      // solide de révolution, tracé [rayon, distance au sommet] : l'axe parcouru en s'éloignant du sommet
    const anneau = (f, l) => C.map(([a, q]) => { const Q = f(q), [x, z] = bout(Q, l(Q)); return [x * Math.sin(a), y(z), x * Math.cos(a)]; }), A = C.map(x => x[0]);
    // du gros bout au petit bout : dos (chanfrein de tête), dents, face avant ; puis l'alésage et le dos jusqu'à la première couche
    const [xg, zg] = bout(tf, lg(tf)), [xp, zp1] = bout(tf, lt), tq = q => Math.min(q, tc), l1 = q => lg(q) - c / Rv;
    const L = [anneau(() => tf, lg), anneau(tq, lg), anneau(q => q, l1), anneau(q => q, () => lt + c / Rv), anneau(tq, () => lt), anneau(() => tf, () => lt)];
    peau(S, haut ? L.reverse() : L);
    const av = rr + 2 < xp - 0.4 ? 0.7 : 0, P = [[xp + 0.05, zp1]], ch = 0.25;                                                       // face avant, lamée autour de l'alésage pour l'anneau élastique
    if (av) P.push([rr + 2, zp1], [rr + 2, zp1 + av]);
    P.push([rr + ch, zp1 + av], [rr, zp1 + av + ch]);
    const zm = moyeu ? zd + moyeu[1] : Math.max(zd, zg); P.push([rr, zm - ch], [rr + ch, zm]);
    if (moyeu) {
      P.push([moyeu[0] - ch, zm], [moyeu[0], zm - ch]);
      if (xg - moyeu[0] > 5) P.push([moyeu[0], zd - 0.8], [xg - 2.2, zd - 0.8], [xg - 1.8, zd]); else P.push([moyeu[0], zd]);             // voile aminci entre la jante et le moyeu
    }
    if (zd > zg + 0.01) P.push([xg - 0.3, zd], [xg, zd - 0.3]);
    P.push([xg, zg - 0.05]);
    sol(P, R > 8 ? 96 : 48);
    if (moyeu) {
      const G = { p: [], n: [] }, l = moyeu[0] + 0.08, yg = y(zd + moyeu[1] / 2);
      tourne(G, [[0.4, 0.3 - l], [0.4, -l], [0.65, -l], [0.75, 0.1 - l], [0.75, l - 0.1], [0.65, l], [0.4, l], [0.4, l - 0.3], [0, l - 0.3], [0, 0.3 - l], [0.4, 0.3 - l]], 12);
      for (let i = 0; i < G.p.length; i += 3) { S.p.push(G.p[i + 1], yg - G.p[i], G.p[i + 2]); S.n.push(G.n[i + 1], -G.n[i], G.n[i + 2]); }
    }
    if (fin) {
      const zt = zp1 + av - 0.3, tour = (r, z) => Array.from({ length: 48 }, (_, i) => { const a = i * Math.PI / 24, q = typeof r === 'function' ? r(a) : r; return [q * Math.sin(a), y(z), q * Math.cos(a)]; });
      const pans = a => 0.75 / Math.cos((a % (Math.PI / 3)) - Math.PI / 6), V = [tour(1.9, zt), tour(1.9, zt - 1.85), tour(1.75, zt - 2), tour(pans, zt - 2), tour(pans, zt - 1), tour(0.01, zt - 1)];      // vis M2 : tête φ 3,8 × 2, six pans de 1,5
      sol([[rr - 0.01, zt + 0.3], [0, zt + 0.3], [0, zd + fin[1]], [fin[0] - 0.2, zd + fin[1]], [fin[0], zd + fin[1] - 0.2], [fin[0], zd], [rr - 0.01, zd]], 32); sol([[2.4, zt], [1, zt], [1, zt + 0.3], [2.5, zt + 0.3], [2.5, zt + 0.1], [2.4, zt]], 32); peau(S, haut ? V.reverse() : V, 25);
    }
    if (clip) { const s = DIN471[2 * rr][0]; circlipG(S, rr, haut ? y(zp1 + av) - s : y(zp1 + av)); }
    return solide(S);
  });
}
function courroieJ3(K, M, j2, A2) {
  const J = LR_J3, h = ecorcheSeul(K, 2, j2), r = 9.55, n = 20, mod = ORG.servo60f4 ? 'servo60f4' : 'servo60f', Mo = ORG[mod];
  const mo = moteurNote(K, 2, mod, organ(K, M, mod, h, { pos: [J.xm, J.yf - Mo.appui, J.zm], dir: [0, 1, 0], i: 2, k: -8, roll: J.roulis })); visMoteur60(M, mo, 5);       // M5 en prise sur 5 mm : plus longues, les deux vis du bas sortaient de la joue du bras
  h.add(at(fi(roulementBagues(M, J.palier[0], J.palier[1], J.palier[2], J.palier[3]), 'lr_roulement_j3'), 0, 0, A2));
  const k = ecoK(K, 2, 'hd14'), angle = q => -k * q[2] * DEG;            // poulies et courroie au rythme de l'entrée du réducteur
  // plan de la courroie : repère p, origine sur l'arbre du moteur, z vers l'axe 3
  const dx = -J.xm, dz = A2 - J.zm, C = Math.hypot(dx, dz), p = at(new THREE.Group(), J.xm, J.yb, J.zm), mat = M.gaine || M.dark, dents = Math.round(2 * C / 3 + 2 * Math.PI * r / 3), ph = courroiePhases([0, 0], r, [C, 0], r, dents); p.rotation.y = Math.atan2(dx, dz); h.add(p);
  [[0, 4.5], [C, 3]].forEach(([z, rb], j) => {
    const m = new THREE.Mesh(poulieAlesee(r, 6.6, n, 1.2, rb, ph[j]), M.alu);
    m.position.set(0, 0, z); p.add(fi(m, 'lr_poulie_j3')); K.spin.push({ nom: 'courroie3.' + j, o: m, axe: 'y', f: angle });
  });
  const ap = at(new THREE.Mesh(arbreG(3, 18.25), M.metal), 0, -3.75, C);       // arbre de la poulie menée : de la face −y de la poulie (y −102,75) à 10 mm dans le moyeu (y −84,5)
  p.add(fi(ap, 'lr_arbre_poulie_j3')); K.spin.push({ nom: 'courroie3.arbre', o: ap, axe: 'y', f: angle });
  p.add(fi(new THREE.Mesh(geo('j3-courroie', () => courroieG(r, r, C, 6)), mat), 'courroie'));
  const o = { axe: [0, 1, 0], origine: V3(0, 0, 0), plan: (u, v) => V3(v, 0, u) };
  courroieVive(K, p, [0, 0], r, [C, 0], r, { ...o, n: dents, ...cranGT(3), large: 5.96, mat }, q => r * angle(q));
}
// Axe 4 du LR Mate. Moteur : βiS 0.4 SANS frein (□60 × 75) : c'est le cadre de la fig. 3.1 (a) de [FANUC-LR], qui est à l'échelle (60 × 75 mm, les cadres des autres axes font bien 60 × 60) ;
// avec un moteur à frein (109 mm), il manquait 14 mm entre le couvercle arrière et la paroi avant. Moteur et CSF-11 sont sur l'axe 4 de la CAO (z = 35), de part et d'autre d'une cloison du
// carter (faire_atelier_glb.py, LR_J4_CLOISON). DÉDUIT (le manuel ne montre pas la chaîne) : l'axe 4 de l'atelier est 35 mm plus bas (épaule et coude sans décalage) et le faisceau y passe ; un
// couple d'engrenages droits au module 1 (22 et 48 dents, entraxe 35) mène l'arbre creux (φ 26 intérieur) vissé à l'avant-bras, porté par un roulement 6807 (35 × 47 × 7) de la paroi avant.
// roue : [dents, x milieu, largeur] ; arbre : profil [r, x] ; x dans le repère du carter J3.
const LR_J4 = { x0: 36, xs: 65.8, z: 35, roulis: 10, z1: 22, z2: 48, xr: 70, larg: 8, palier: [17.5, 23.4, 78.3, 6.7], arbre: [[13, 65], [17.4, 65], [17.4, 89.7], [24, 89.7], [24, 93], [13, 93], [13, 65]] };
// Roue droite au module 1, d'axe y, centrée en y = 0, alésée au rayon rb : flancs en développante à 20°, saillie 1, creux 1,25 (ISO 53), jeu de 0,05 au primitif, arêtes cassées de 0,2. Une dent est
// centrée sur l'angle 0 : à 22 et 48 dents, montées l'une au-dessus de l'autre, un creux du pignon reçoit une dent de la roue.
function roueDroite(z, b, rb) {
  return geo(`roueDroite|${z}|${b}|${rb}`, () => {
    const r = z / 2, al = 20 * DEG, r0 = r * Math.cos(al), inv = x => Math.tan(x) - x, psi = q => Math.PI / (2 * z) - 0.0125 / r + inv(al) - inv(Math.acos(Math.min(1, r0 / q))), rf = r - 1.25, q0 = Math.max(r0, rf + 0.3);
    const D = [[rf, psi(q0) + 0.2 / r], ...[0, 1, 2, 3].map(i => { const q = q0 + (r + 1 - q0) * i / 3; return [q, psi(q)]; })], sh = new THREE.Shape();
    for (let k = 0; k < z; k++) [...D.map(([q, a]) => [q, -a]), ...D.map(([q, a]) => [q, a]).reverse()].forEach(([q, a], i) => { const t = 2 * Math.PI * k / z + a; k || i ? sh.lineTo(q * Math.cos(t), q * Math.sin(t)) : sh.moveTo(q * Math.cos(t), q * Math.sin(t)); });
    const tr = new THREE.Path(); tr.absarc(0, 0, rb, 0, 2 * Math.PI, true); sh.holes.push(tr);
    return new THREE.ExtrudeGeometry(sh, { depth: b - 0.4, bevelThickness: 0.2, bevelSize: 0.2, bevelOffset: -0.2, bevelSegments: 1, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, 0.2 - b / 2, 0);
  });
}
function arbreJ4(K, M, j3, j4, a) {
  const J = LR_J4, h3 = ecorcheSeul(K, 3, j3), h4 = ecorcheSeul(K, 3, j4), roue = (n, rb) => { const m = new THREE.Mesh(roueDroite(n, J.larg, rb), M.metal); m.rotation.order = 'ZYX'; m.rotation.z = -Math.PI / 2; return m; };
  const pg = at(roue(J.z1, 3), J.xr, 0, J.z); h3.add(fi(pg, 'lr_engrenage_j4')); K.spin.push({ nom: 'engrenage4.pignon', o: pg, axe: 'y', f: q => -J.z2 / J.z1 * q[3] * DEG });
  h4.add(fi(at(roue(J.z2, 17.4), J.xr - a, 0, 0), 'lr_engrenage_j4'), fi(at(pxDir(pxRev(J.arbre, M.metal, { f: 0.3, seg: 40, open: 1 }), [1, 0, 0]), -a, 0, 0), 'lr_arbre_j4'));
  const r = fi(roulementBagues(M, ...J.palier), 'lr_roulement_j4'); r.rotation.z = -Math.PI / 2; h3.add(r);
}
// Bout d'arbre d'un moteur retaillé : l'arbre de l'organe (φ 9) est arrêté à z = −3,4 (sous le joint d'arbre) et prolongé par un bout de rayon r jusqu'à z = −L, pour entrer dans l'alésage du
// générateur d'onde ([HD-CSF-C] tab. 041-1 : φ 5 au CSF-11). DÉDUIT.
function arbreTourne(M, mj, r, L) {
  const rot = mj.userData.rot, z0 = -3.4;
  rot.traverse(m => {
    if (!m.isMesh) return; const g = m.geometry, A = g.attributes.position, P = A.array, I = g.index ? g.index.array : null, a = g.drawRange.start, n = Math.min(g.drawRange.count, (I ? I.length : A.count) - a), at_ = i => 3 * (I ? I[i] : i);
    let touche = false; for (let i = a; i < a + n && !touche; i++) touche = P[at_(i) + 2] < z0 - 0.01; if (!touche) return;
    const Q = P.slice(), c = new THREE.BufferGeometry(); for (let i = a; i < a + n; i++) { const k = at_(i); if (Q[k + 2] < z0) Q[k + 2] = z0; }
    c.setIndex(g.index); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setAttribute('position', new THREE.BufferAttribute(Q, 3, A.normalized)); c.setDrawRange(a, g.drawRange.count);
    c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere; m.geometry = c;
  });
  rot.add(fi(at(cyl('z', r, L + z0, M.metal, { f: 0.3 }), 0, 0, -L), 'servo_arbre'));
}
// Courroie crantée sans ses dents (posées par courroieVive) entre deux poulies (r1 en 0, r2 en C sur l'axe u), dans le plan (u = z local, v = x local), large de w le long de y,
// centrée. Bande du fond plat (pld sous la ligne primitive) au dos (cotes GT du pas p) ; un point tous les 6° sur les arcs, deux par brin.
function courroieG(r1, r2, C, w, p = 3) {
  const { hs, ht, pld } = GT[p], { L, point } = courroieChemin([0, 0], r1, [C, 0], r2), g = Math.acos((r1 - r2) / C), a1 = r1 * (2 * Math.PI - 2 * g), brin = C * Math.sin(g), a2 = r2 * 2 * g, s = [], S = { p: [], n: [] };
  for (const [d, a, r] of [[0, a1, r1], [a1 + brin, a2, r2]]) { const n = Math.ceil(a / r / (6 * DEG)); for (let i = 0; i <= n; i++) s.push(Math.min(d + a * i / n, L - 1e-6)); }
  const Q = s.map(point), couche = (y, e) => Q.map(([u, v, t]) => [v + e * Math.sin(t), y, u + e * Math.cos(t)]), dos = hs - ht - pld, c = 0.15;
  return solide(peau(S, [couche(-w / 2, -pld), couche(-w / 2, dos - c), couche(c - w / 2, dos), couche(w / 2 - c, dos), couche(w / 2, dos - c), couche(w / 2, -pld), couche(-w / 2, -pld)]));
}
// Dent de courroie GT, à l'échelle 1 (posée par courroieVive : x le long de la courroie, y vers le dos, z en travers), et ses cotes au pas p : prolongée de 0,1 ht dans la bande
const cranG = () => geo('eco-cran', () => {
  const C = GT_DENT.map(([u, v]) => [u / 0.9, 0.5 - (v + 0.1) / 1.1]), Q = [[-0.5, 0.5], ...C, ...[...C].reverse().map(([x, y]) => [-x, y]), [0.5, 0.5]], S = { p: [], n: [] };      // dent vers −y, sens direct vu de +z
  const T = { p: [], n: [] }, cou = z => Q.map(([x, y]) => [x, y, z]), axe = z => Q.map(([x]) => [x, 0.5, z]);
  peau(T, [axe(-0.5), cou(-0.5), cou(0.5), axe(0.5)].map(L => L.map(([x, y, z]) => [y, z, x])));       // peau : contour vu de +y
  for (let i = 0; i < T.p.length; i += 3) { S.p.push(T.p[i + 2], T.p[i], T.p[i + 1]); S.n.push(T.n[i + 2], T.n[i], T.n[i + 1]); }
  return solide(S);
});
const cranGT = p => ({ e: -GT[p].pld - 0.45 * GT[p].ht, lg: 0.9 * p, ep: 1.1 * GT[p].ht });
// Angle d'un creux de chacune des deux poulies (de l'axe u vers v) pour que les n dents posées par courroieVive tombent dedans : celui de la dent la plus proche du milieu de l'arc
function courroiePhases(c1, r1, c2, r2, n) {
  const { L, point } = courroieChemin(c1, r1, c2, r2), C = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]), g = Math.acos((r1 - r2) / C), a1 = r1 * (2 * Math.PI - 2 * g), brin = C * Math.sin(g);
  return [a1 / 2, a1 + brin + r2 * g].map(s => point(Math.round(s * n / L) * L / n)[2]);
}
// Câbles des moteurs du 6 axes : de chaque point de branchement du moteur (ORG[mod].cx : bout des amorces des βiS □40, embases des □60, repère
// de l'organe : embases des □60, presse-étoupes des □40 ; dans l'inspecteur, bout de la fiche engagée ou de l'amorce) jusqu'au tronçon du faisceau qui longe le même segment (CIBLE, repère du segment). Les connecteurs sont du côté +y du moteur : le
// câble en part sur 6 mm (2 mm dans l'inspecteur : la fiche ou le manchon de l'organe sont déjà dessinés), puis rejoint le faisceau ; les moteurs J3 à J6 sont tournés sur leur axe (roll) pour présenter
// leurs connecteurs au faisceau et à l'intérieur de leur coque (site : tubes à 14 mm de la paroi pour J4, 5 mm pour J3, 4 mm pour J6 et 1,7 mm pour J5 ; amorces à plus de 5 mm : test_scene_lrmate.py). Tracé déduit ([FANUC-LR] ne publie que les entrées et sorties du faisceau, fig. 5.1).
// Moteur J2 (servo60f, coaxial à l'axe 2) : il est dans le moyeu du bras 1, qui tourne autour de lui, et ses fiches droites (63,8 et 64,4 mm de l'axe, [FANUC-BIS]
// fig. 3(i)) traverseraient le moyeu. Les fiches de puissance et de frein sont donc coudées vers l'arrière du moteur (repère de l'organe : y vers les connecteurs, z de
// la bride vers le codeur). DÉDUIT : la figure ne cote que le type droit (« straight type ») ; le corps du coudé reprend son φ 17,8 et le serre-câble son rayon de 5,5,
// sortie à 43,5 mm de l'axe. Les câbles longent le moteur à moins de 48 mm de l'axe. Ils sortent du moyeu par l'ouverture ronde de sa face −y (r 49,5 ;
// faire_atelier_glb.py, LR_B1_MOTEUR ; face à 89,3 de la bride du moteur), descendent dans l'oreille creuse −y de la tourelle, côté −x (un bossage occupe le côté +x de
// z 232 à 258) : puissance à y −90,5 et x +7, entre la face du moyeu et la fiche du codeur ; frein à y −99,7 et x −15 ; puis sous le toit (z 230) jusqu'au faisceau. La
// fiche du codeur, sur le capot arrière, est déjà dans l'oreille : elle reste droite. z, x : profondeur de la descente et décalage (repère de l'organe : +x = −x du robot).
// couloir : x du câble sous le toit et à son arrivée au faisceau (repère du segment), 7 mm d'écart pour des câbles de φ 4,8 ; ya : y où les trois câbles se rangent
const LR_J2_FICHES = { corps: [8.9, 46.5], sortie: [5.5, 43.5, 10.5], z: [92.8, 0, 102], x: [-7, 0, 15], y: 100, couloir: [7, 0, -7], ya: -80 };
function cylAB(a, b, r, mat) {
  const d = b.clone().sub(a), L = d.length(), c = new THREE.Mesh(geo(`cylAB|${r}|${L.toFixed(2)}`, () => new THREE.CylinderGeometry(r, r, L, machineForte() ? pansR(r, 24) : 24)), mat);
  c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return c;
}
function brancher6R(K, m, P, G) {
  const CIBLE = [[P.root, [-50, -52, 108]], [P.j1, [-45, 0, 220]], [P.j2, [-33, 43, 92]], [P.j3, [18, 36, -16]], [P.j4, [-12, -6, 29]], [P.j4, [-12, 2, 29]]];
  const A = new THREE.Matrix4();
  (K.mot || []).forEach(({ i, mod, g }) => {
    const [seg, c] = CIBLE[i], cx = (ORG[mod] || {}).cx; if (!cx) return;
    seg.updateWorldMatrix(true, false); g.updateWorldMatrix(true, false);
    A.copy(seg.matrixWorld).invert().multiply(g.matrixWorld);                  // repère de l'organe (cotes déjà à son échelle) → repère du segment
    const grp = G(i, seg);
    if (i === 1) { brancherJ2(K, m, g, A, grp, cx, c); return; }
    if (i === 2 || i === 3) { brancherCoude(K, m, g, A, grp, cx, c, i); return; }
    cx.forEach((p, k) => {
      const y0 = K.insp && p[3] ? p[3] : p[1], a = V3(p[0], y0, p[2]).applyMatrix4(A), b = V3(p[0], y0 + (K.insp && p[3] ? 2 : 6), p[2]).applyMatrix4(A), t = V3(c[0], c[1] + 4 * k, c[2]), mi = b.clone().lerp(t, 0.45);
      const L = [a, b, mi, t];
      if (i === 0 && P.toron) {                                                  // axe 1, seul câblage à l'air libre du socle : sortie droite, un arc, puis épissure dans le toron de puissance, sous un manchon thermorétractable (DÉDUIT)
        const d = b.clone().sub(a).normalize(), T = P.toron, n = Math.round(0.42 * (T.length - 1)), J = V3(...T[n]), u = V3(...T[n + 1]).sub(V3(...T[n - 1])).normalize(), w = V3(0, 0, 1).addScaledVector(u, -u.z).normalize().applyAxisAngle(u, 2.1 * (k - 1));
        b.copy(a).addScaledVector(d, 9); t.copy(J).addScaledVector(u, -13).addScaledVector(w, 6.5); mi.copy(b).lerp(t, 0.5).addScaledVector(d, 7); L.push(J.clone().addScaledVector(u, -4).addScaledVector(w, 2.6), J.clone().addScaledVector(u, 3).addScaledVector(w, 1.5));
        if (!k) { const ep = fi(at(pxDir(pxRev([[5.1, -7], [7.4, -7], [7.4, 3], [5.5, 12], [5.1, 12], [5.1, -7]], m.noir, { f: 0.5, seg: 24, open: 1 }), u.toArray()), ...J.toArray()), 'faisceau'); ep.userData.epissure = 1; grp.add(ep); }      // epissure : enfilé au milieu du toron, pas à un bout (test_inspecteur_scene.py)
      }
      const c1 = fi(tube(L.map(v => v.toArray()), 2.4, m.noir, 24, i > 3 ? 0 : SERRE), 'cable'); c1.userData.moteur = i; grp.add(c1);      // userData.moteur : le test du dégagement des câbles (test_scene_lrmate.py) ; avant-bras (axes 5 et 6) : 1,4 mm de jeu, pas de place pour détendre
    });
  });
}
// Fiche coudée : corps sur l'embase (depuis y0, à z = z0), puis serre-câble le long de l'axe du moteur (s : +1 vers l'arrière, −1 vers la bride). o : repère de l'organe → segment. Rend le bout
function ficheCoudee(grp, m, o, y0, z0, s) {
  const F = LR_J2_FICHES, h = F.sortie[1], z1 = z0 + s * F.sortie[2], fc = fi(new THREE.Group(), 'lr_fiche_coudee'); grp.add(fc);
  fc.add(cylAB(o(0, y0, z0), o(0, F.corps[1], z0), F.corps[0], m.noir), cylAB(o(0, h, z0), o(0, h, z1), F.sortie[0], m.noir)); return z1;
}
// Sur le robot entier, les fiches coudées remplacent les fiches droites de l'organe et leurs vis : l'inspecteur ne montre celles-ci que dans le moteur ouvert (u.seul, insp.js)
function retirerFiches(K, g, re) {
  if (K.insp) g.traverse(e => { const ip = e.userData.ip; if (ip && (re.test(ip.piece) || /^(vis_fiche|fiche_contacts)/.test(ip.piece))) e.userData.seul = true; });
}
// Moteurs J3 et J4 : la paroi est à moins de 50 mm du bout des embases (une fiche droite en fait 30, et son câble devrait plier contre la paroi) : fiches coudées, tournées vers le faisceau
function brancherCoude(K, m, g, A, grp, cx, c, i) {
  const o = (x, y, z) => V3(x, y, z).applyMatrix4(A), s = i === 2 ? 1 : -1, h = LR_J2_FICHES.sortie[1]; retirerFiches(K, g, /^fiche_/);
  cx.forEach((p, k) => {
    const z1 = ficheCoudee(grp, m, o, p[1], p[2], s), a = o(0, h, z1), b = o(0, h, z1 + s * 7), t = V3(c[0], c[1] + 4 * k, c[2]), q = b.clone().lerp(t, 0.55), d = o(0, 1, 0).sub(o(0, 0, 0));
    q.addScaledVector(d, i === 2 ? 3 : 6 + 5 * k);
    const c1 = fi(tube([a, b, q, t].map(v => v.toArray()), 2.4, m.noir, 24, SERRE), 'cable'); c1.userData.moteur = i; grp.add(c1);
  });
}
// Moteur J2 (voir LR_J2_FICHES) ; cx : [puissance, codeur, frein] de l'organe ; c : point du faisceau (repère du segment)
function brancherJ2(K, m, g, A, grp, cx, c) {
  const F = LR_J2_FICHES, o = (x, y, z) => V3(x, y, z).applyMatrix4(A); retirerFiches(K, g, /^fiche_(puissance|frein)$/);
  cx.forEach((p, k) => {
    const x = F.x[k], z = F.z[k], L = F.couloir[k], t = V3(c[0] + L, c[1], c[2]);
    let q;
    if (k === 1) {                                                                // codeur : fiche droite (inspecteur) ou embase (atelier), puis droit vers le bas
      const y0 = K.insp && p[3] ? p[3] : p[1];
      q = [o(0, y0, p[2]), o(0, y0 + 4, p[2]), o(0, F.y, p[2])];
    } else {
      const h = F.sortie[1], z1 = ficheCoudee(grp, m, o, p[1], p[2], 1);
      q = k === 0 ? [o(0, h, z1), o(x / 2, h + 0.5, (z1 + z) / 2), o(x, h + 0.5, z), o(x, 70, z), o(x, F.y, z)]
        : [o(0, h, z1), o(x / 2, h, z1 + 10), o(x, h - 0.5, z1 + 25), o(x, h - 0.5, z - 6), o(x, h - 0.5, z), o(x, 70, z), o(x, F.y, z)];
    }
    const bas = q[q.length - 1], v = V3(L, F.ya, bas.z - 2);                       // sous le toit : rangés à y = ya, chacun dans son couloir, jusqu'au faisceau
    const c1 = fi(tube([...q, v, v.clone().lerp(t, 0.5), t].map(e => e.toArray()), 2.4, m.noir, 32, SERRE), 'cable'); c1.userData.moteur = 1; grp.add(c1);
  });
}
// Écorché du 6 axes de l'atelier : tout est dans des groupes ecorcheSeul, en matières opaques, pour rester lisible derrière les carters en verre. Rend la gaine en hélice.
function ecorche6R(K, M, P) {
  if (ecorcheTard()) return null;
  const m = { panneau: M.gaine, boite: M.gaineG, noir: M.gaine, gris: M.gaineG, air: M.tuyau, laiton: M.laiton, pile: M.pile };
  const F = faisceau6R(M, P, m, (i, p) => ecorcheSeul(K, i, p), true);
  poignet6R(K, M, P.b, F.J4, ecorcheSeul(K, 5, P.j5), M.gaine);
  brancher6R(K, m, P, (i, p) => ecorcheSeul(K, i, p));
  return F.helice;
}
// Petites pièces du LR Mate 200iD sur ses carters (étape 7, 2026-12-10), dans l'atelier et l'inspecteur : visserie des couvercles, bouchons de graissage, plaque
// ronde du J2, butée du J3, repères de calage. D'après [FANUC-LR] (B-83494EN/06) ; ce que le manuel ne donne pas est DÉDUIT (docs/INTERIEURS.md). Les places sont
// données dans le repère de chaque segment, relevées sur la CAO (sondes de surface) ; les têtes de vis ISO 4762 (M4 : φ 7 × 4 ; M8 : φ 13 × 8) viennent de la norme.
// Chaque groupe est « posé » : l'écorché en coupe (09_coupe.js) le coupe avec le carter qui le porte. userData.ex : la vue éclatée de l'inspecteur le sort.
function pieces6R(M, P) {
  const { root, j1, j2, j3, j4, j5, j6, D1 } = P;
  // Vis à six pans creux : tête de rayon r et de hauteur h posée en p, sortant le long de d. Comme pxVis, mais le six pans est en M.dark, matière du robot : l'écorché
  // en coupe (09_coupe.js) ne coupe que ces matières, et laisserait flotter la matière « hole » de pxVis
  const vis = (g, p, d, r = 3.5, h = 4) => {
    const v = new THREE.Group(); v.add(...mailleVis(r, h, M.metal, M.dark, angleVis(...p))); g.add(at(pxDir(v, d), p[0], p[1], p[2]));
  };
  // Bouchon de graissage (« seal bolt » : vis à joint d'étanchéité sous la tête) : M4 × 6 (tête φ 7 × 4, joint φ 8,8 × 0,8) ou M8 × 10 (tête φ 13 × 8, joint
  // φ 15,6 × 1,2 : proportions de la fig. M4). Il sort de 25 mm dans l'axe de son trou dans la vue éclatée.
  const bouchon = (parent, k, p, d, M8) => {
    const r = M8 ? 6.5 : 3.5, h = M8 ? 8 : 4, e = M8 ? 1.2 : 0.8, g = groupePose(parent, k, [d, 25, 0]), n = V3(...d).normalize();
    vis(g, [p[0] + e * n.x, p[1] + e * n.y, p[2] + e * n.z], d, r, h);
    g.add(at(pxDir(pxRev([[r * 0.6, 0], [r * 1.26, 0], [r * 1.26, e], [r * 0.6, e]], M.rubber, { f: 0.1, seg: 24 }), d), ...p));
  };
  // Repère de calage (« scribe mark », fig. 8.3) : trait gravé de 0,8 mm de large, le long de t, sur la surface de normale n, centré en p
  const rep = (parent, p, t, n, L) => {
    const N = V3(...n).normalize(), T = V3(...t); T.addScaledVector(N, -T.dot(N)).normalize();
    const m = box(0.8, 0.4, L, M.dark); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(N, T), N, T));
    m.position.set(...p).addScaledVector(N, 0.1); m.userData.coupe = 'pose'; parent.add(fi(m, 'lr_repere_calage'));
  };
  // ----- Socle -----
  // Panneau de raccordement de l'axe 1 ([FANUC-LR] fig. 8.1 (a)) : 5 vis M4 × 12, 2,0 N·m, quatre aux coins de la plaque, une au milieu du bas. Hauteurs mesurées sur la
  // figure (± 1 mm : 16 et 144), ramenées à 17,5 et 142,5 pour que la tête de φ 7 repose entièrement sur la plaque de la CAO (z 13,5 à 146,5), comme y ± 52,5 (la figure ne
  // donne pas y, et ± 56,5 est le bord de la plaque). Elles sont sur la face de la plaque (x −103,2) : dans la vue éclatée, elles partent avant le panneau (160 au lieu de 110).
  const vp = groupePose(root, 'lr_vis_panneau_j1', [[-1, 0, 0], 160, 0]);
  [[-52.5, 17.5], [52.5, 17.5], [-52.5, 142.5], [52.5, 142.5], [3, 17.5]].forEach(([y, z]) => vis(vp, [-103.2, y, z], [-1, 0, 0]));
  // Couvercle du boîtier de piles ([FANUC-LR] fig. 7.3.1 (a)) : 4 vis M4 × 20, aux coins du couvercle de la CAO (face y = 92 ; places mesurées sur la figure)
  const vc = groupePose(root, 'lr_vis_couvercle_piles', [[0, 1, 0], 190, 0]);
  [-37.7, 37.7].forEach(x => [27.1, 130.5].forEach(z => vis(vc, [x, 92, z], [0, 1, 0])));
  // Bouchon du réducteur J1 (M8 × 10, A97L-0318-0410#081010S, fig. 7.3.2) : le trou est dans la CAO, sur le dessus de la caisse arrière du socle, côté +y
  bouchon(root, 'lr_bouchon_graisse_j1', [-93, 46, 152], [0, 0, 1], true);
  // Repère de l'axe 1 : trait vertical de 12,5 mm à cheval sur le jour socle / tourelle, face +y, x = 0 (fig. 8.3 : « Scribe mark J1 »)
  rep(root, [0, 86.3, 165.5], [0, 0, 1], [0, 1, 0], 5);
  // ----- Tourelle (seg1) -----
  rep(j1, [0, 88.7, 174], [0, 0.66, 0.75], [0, 0.75, -0.66], 6);                      // moitié du repère J1 sur le flanc évasé de la tourelle
  // Plaque ronde du J2 (fig. 7.3.2 : φ 91,5, 4 vis, bouchon à 27 mm au-dessus de l'axe ; mesuré). La CAO laisse un plat circulaire de r 46 à y = 117,5. DÉDUIT :
  // 3 mm d'épaisseur, peinte en jaune comme les carters (un disque d'aluminium nu virait au cuivre sous les reflets de la halle), vis M4 (taille non imprimée ;
  // le bouchon est M4 × 6).
  const pj = groupePose(j1, 'lr_plaque_j2', [[0, 1, 0], 70, 0]);
  pj.add(at(cyl('y', 45.75, 3, M.jaune, { f: 0.6 }), 0, 117.5, D1));
  bouchon(pj, 'lr_bouchon_graisse', [0, 120.5, D1 + 27], [0, 1, 0]);
  const vj = groupePose(j1, 'lr_vis_plaque_j2', [[0, 1, 0], 120, 0]);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => vis(vj, [27.5 * i, 120.5, D1 + 27.5 * j], [0, 1, 0]));
  // Repère de l'axe 2 : trait horizontal de 13 mm selon y, à la hauteur de l'axe, de part et d'autre du jour oreille / bras (moitié fixe sur l'oreille, moitié mobile
  // sur le bras 1, qui est en retrait de 23 mm dans la CAO)
  rep(j1, [64.05, 81.6, D1 + 0.8], [0, 1, 0], [1, 0, 0], 5.2);
  // ----- Bras 1 (seg2) -----
  rep(j2, [40.9, 74.8, 0.8], [0, 1, 0], [1, 0, 0], 5.2);
  // Bouchon du réducteur J3 : sur la vis de la CAO la plus proche de la flèche de la fig. 7.3.2 (haut et arrière du couvercle ovale du bras 1, x −44,6 et z 307,7
  // du bras 1) ; il la couvre. Place DÉDUITE (la figure est oblique : ± 15 mm).
  bouchon(j2, 'lr_bouchon_graisse', [-44.6, 96.5, 307.7], [0, 1, 0]);
  rep(j2, [23.5, 94.8, 344], [0.47, 0, 0.88], [0.33, 0.69, 0.64], 6);                    // moitié fixe du repère J3, sur le rebord de l'oreille (r 50, à 62° au-dessus de l'axe)
  // ----- Carter J3 (seg3) -----
  // Butée de l'axe 3 (fig. 3.3 (a)) : goupille élastique A6-PS-8X20S (φ 8 × 20, lue dans la référence) et butée A290-7142-X427 (non cotée), sur le carter J3, au
  // creux en goutte de la CAO (x 56, z −8 par rapport à l'axe 3), face +y. Le manuel ne montre pas la contre-butée du bras 1 : non modélisée.
  const bj = groupePose(j3, 'lr_butee_j3', [[0, 1, 0], 40, 0]);
  bj.add(at(cyl('y', 4, 18, M.metal, { f: 0.5 }), 56, 62, -8), at(cyl('y', 6.3, 8, M.dark, { f: 1 }), 56, 71, -8));
  // Couvercle J3 (fig. 8.1 (b)) : 4 vis M4 × 10, 2,0 N·m, sur les quatre lamages de la CAO (plan arrière incliné de 10°)
  const dj = [-0.9848, 0, 0.1736], vj3 = groupePose(j3, 'lr_vis_couvercle_j3', [dj, 60, 0]);
  [[-54.8, 50, -43.5], [-54.8, -50, -43.5], [-33.3, 54, 78], [-33.3, -54, 78]].forEach(p => vis(vj3, p, dj));
  // Bouchon du réducteur J4 : dessus du carter J3, côté +y, près du jour de l'avant-bras (fig. 7.3.2). Place DÉDUITE (± 15 mm)
  bouchon(j3, 'lr_bouchon_graisse', [80, 30, 51], [0.13, 0, 0.99]);
  rep(j3, [18.8, 67.2, 35.3], [0.47, 0, 0.88], [0, 1, 0], 8);                           // moitié mobile du repère J3, sur le flanc du carter
  rep(j3, [84.7, 0, 50.5], [1, 0, -0.16], [0.16, 0, 1], 5);                              // repère J4, dessus : moitié du carter J3 (le jour est à x 88 à 91)
  // ----- Avant-bras (seg4) -----
  rep(j4, [-40, 0, 50.2], [1, 0, 0], [0, 0, 1], 5);                                      // repère J4, moitié de l'avant-bras
  rep(j4, [193.2, 49.95, 0], [1, 0, 0], [0, 1, 0], 3.6);                                 // repère J5, moitié de l'avant-bras (languette en D de la CAO, au bout)
  // ----- Poignet (seg5, seg6) -----
  // Bouchons J5 et J6 : places DÉDUITES (± 15 mm). J5 dans le creux de φ 12 du dessus du poignet (CAO), J6 sur le nez, côté +y
  bouchon(j5, 'lr_bouchon_graisse', [0, 4, 38.7], [0, 0, 1]);
  bouchon(j5, 'lr_bouchon_graisse', [37, 9, 33.8], [0, 0.257, 0.966]);
  rep(j5, [38.8, 35.2, 0], [1, 0, 0], [0, 1, 0], 5);                                     // repère J5, moitié du poignet
  rep(j5, [40.9, 0, 35], [1, 0, 0], [0, 0, 1], 3.2);                                     // repère J6 (goujon de la bride en haut à J6 = 0), moitié du poignet
  rep(j6, [45.8, 0, 20.3], [1, 0, 0], [0, 0, 1], 3.4);                                   // repère J6, moitié du nez
}
// Air de la pince du 6 axes (2026-12-21) : deux tuyaux φ 4 vont des orifices 1A et 1B de l'avant-bras ([FANUC-LR] fig. 5.1 (b) : l'électrovanne du robot les alimente) aux deux coudes de la
// pince. Ils suivent le flanc +y, passent le poignet sur l'axe 5, là où il ne fait que les plier, puis s'enroulent autour de l'axe 6. Chemin DÉDUIT (FANUC laisse ce câblage à l'intégrateur) ;
// la longueur dessinée varie un peu avec q6, alors qu'un vrai tuyau prendrait du mou. Repère de j4 ; b : abscisse du poignet ; ports : bouches des coudes, repère de la pince ; D6 : du poignet au
// point piloté. Rend { g, maj(q5, q6) } (radians).
function tuyauxPince6R(j4, b, ports, D6) {
  const g = new THREE.Group(), mat = pxm, N = machineForte() ? 224 : 112, NF = 160, NP = 60, NE = 160, th = [NaN, NaN]; j4.add(g);      // N : anneaux du tuyau ; NF, NP, NE : points du tracé fin (partie fixe, pli, enroulement), resserrés dans les coudes par pxResserre
  const bouches = [[46.3 - 44 * 145 / 180, 19], [46.3 - 36 * 145 / 180, 9]];                                          // 1A, 1B (LR_EE, faire_atelier_glb.py)
  const fixe = new THREE.Group();
  bouches.forEach(([x, y]) => fixe.add(at(pxRev([[4.7, 0], [4.7, 4.6], [3.9, 5]], mat('tin'), { f: 0.2, seg: 6 }), x, y, 50), at(pxRev([[4, 0], [4, 6.4], [3.2, 7], [3.2, 8.4], [2.5, 9]], mat('abs'), { f: 0.25, seg: 20 }), x, y, 55)));
  [[62, 31], [112, 29]].forEach(([x, z]) => fixe.add(pxBox(9, 1.6, 17, mat('abs'), x, 50.4, z, 0.6), pxBox(5, 5.4, 11.5, mat('abs'), x, 53.4, z, 1.6)));      // embases adhésives et leurs colliers
  g.add(pxFondre(fixe));
  const tuyaux = ports.map((p, k) => {
    const s = k ? -1 : 1, [x, y] = bouches[k], m = pxTuyauVif(N, 2, mat(k ? 'puN' : 'pu')); m.castShadow = true; g.add(m);
    // partie fixe : de l'orifice au point d'où le tuyau plonge vers l'axe 5
    const C = new THREE.CatmullRomCurve3([V3(x, y, 62), V3(x + 2, y + 3, 74), V3(x + 12, 44, 72 + 2 * s), V3(38, 54.5, 48 + 2.4 * s), V3(62, 54, 31 + 2.4 * s), V3(90, 54, 30 + 2.4 * s), V3(112, 54, 29 + 2.4 * s), V3(131, 55, 23 + 2.4 * s)], false, 'centripetal');
    return { m, s, p, A: C.getSpacedPoints(NF), r0: Math.hypot(p[0], p[1]), f0: Math.atan2(-p[1], p[0]), x1: D6 - p[2] };
  });
  const P = Array.from({ length: N + 1 }, () => V3()), F = Array.from({ length: NF + NP + NE + 1 }, () => V3()), a = V3();
  // du poignet (repère de j5, angle q5) au repère de j4
  const pose = (o, x, y, z, q) => o.set(b + x * Math.cos(q) + z * Math.sin(q), y, z * Math.cos(q) - x * Math.sin(q));
  const maj = (q5, q6) => {
    if (q5 === th[0] && q6 === th[1]) return; th[0] = q5; th[1] = q6;
    tuyaux.forEach(({ m, s, A, r0, f0, x1 }) => {
      A.forEach((p, i) => F[i].copy(p));
      // pli sur l'axe 5 : courbe de Bézier entre le bout de la partie fixe et le départ, 20 mm après l'axe, dans le repère du poignet
      const e = A[NF], t = a.subVectors(e, A[NF - 1]).normalize().multiplyScalar(22).add(e).clone(), y0 = 61, z0 = 2.4 * s, u = pose(V3(), 4, y0, z0, q5), v = pose(V3(), 20, y0, z0, q5);
      for (let i = 1; i <= NP; i++) { const w = i / NP, n = 1 - w; F[NF + i].set(0, 0, 0).addScaledVector(e, n * n * n).addScaledVector(t, 3 * n * n * w).addScaledVector(u, 3 * n * w * w).addScaledVector(v, w * w * w); }
      const r1 = Math.hypot(y0, z0), f1 = Math.atan2(z0, y0);
      for (let i = 1; i <= NE; i++) {                                                                                  // enroulement autour de l'axe 6, départ et arrivée le long de l'axe
        const w = i / NE, h = w * w * (3 - 2 * w), r = r1 + (r0 - r1) * h, f = f1 + (f0 + q6 - f1) * h;
        pose(F[NF + NP + i], 20 + (x1 - 20) * w, r * Math.cos(f), r * Math.sin(f), q5);
      }
      m.userData.maj(pxResserre(F, P));
    });
  };
  maj(0, 0); return { g, maj };
}
// Coques de fonderie du LR Mate (site seul, étape 7) : le groupe `nom` du modèle r6, étiqueté « fonte » (09_coupe.js : section en aluminium brut, intérieur en fonte brute), posé
// dans parent ; ex : sa place dans la vue éclatée de l'inspecteur ([direction, distance, délai]), pour une pièce que FANUC démonte. Rend le groupe de la pièce, ou null si le
// fichier autonome n'a pas ce groupe (la CAO pleine reste alors dans le segment).
function pieceLR(K, M, nom, parent, ex) { return glbGroupe('r6', nom).length ? piecePosee(K, M, 'r6', nom, parent, 'fonte', ex) : null; }
// Pièce nom du modèle mod posée dans parent, étiquetée pour l'écorché en coupe (coupe : « fonte », « coque » ou « pose », 09_coupe.js) ; ex : sa place dans la vue éclatée
// de l'inspecteur : elle a alors son propre groupe. Rend le groupe qui la porte.
function piecePosee(K, M, mod, nom, parent, coupe, ex) {
  let h = parent; if (ex) { h = new THREE.Group(); h.userData.ex = ex; parent.add(h); }
  glbPiece(K, M, mod, nom, h).userData.coupe = coupe; return h;
}
// 6 axes : FANUC LR Mate 200iD, ramené aux cotes de l'atelier par outils/modeles/faire_atelier_glb.py (bras 300, avant-bras 300 ; épaule et coude sans décalage ;
// bride à 48,5 mm du centre W du poignet, où se fixe la pince de l'atelier). Groupes et repères inchangés : MGD, MGI et leçons ne bougent pas.
const LR_RECUL = 4;                                                             // recul des moteurs □60 des axes 1 et 2 (brideMoteur60 : centrage 3, joint 3,5, plus 0,5 de jeu)
function build6R(M, K) {
  const R = R6, root = new THREE.Group(), a = 0.45 * R.A3, b = 0.55 * R.A3, D1 = R.D1, A2 = R.A2; root.userData.seg = 0; K.mot = [];
  const P = (k, g) => glbPiece(K, M, 'r6', 'seg' + k, g);
  // Semelle : quatre vis M10 × 35 et leurs rondelles ISO 7089 (10,5 / 20 × 2) dans les quatre trous φ 11 du pied, carré de 165 mm (fig. 1.2 (a) de [FANUC-LR] : ±82,5 mm de
  // l'axe 1). Taille et longueur DÉDUITES (le manuel ne les donne pas : docs/INTERIEURS.md) : M10 d'après le trou φ 11 (série moyenne de l'ISO 273), longueur sous tête
  // = rondelle 2 + pied 15 + prise de 1,5 d dans le support, soit 32, arrondie à la longueur normalisée 35. Le pied de la CAO est déjà percé de ces trous, mais ne porte
  // aucune tête de vis : rien à retirer (cao: []). La tige traverse le pied et sort dessous, dans le support, que l'atelier ne dessine pas.
  visSemelle(K, M, P(0, root), root, { mod: 'r6', d: 10, L: 35, z: 15, pts: [[-82.5, -82.5], [-82.5, 82.5], [82.5, -82.5], [82.5, 82.5]], cao: [], rc: 0, hc: 0, fi: 'lr_', up: 80 });
  ringAt(K, M, 0, root, 'z', 88.2, [0, 0, 168]);
  // Embase (étape 7, site) : coque de fonderie de 3,2 mm sur le pied (segment 0), couvercle du boîtier de piles (face +y) et panneau de connecteurs (arrière) qui s'en
  // vont dans la vue éclatée (outils/modeles/faire_atelier_glb.py, embase_lrmate). Fichier autonome : la CAO pleine, dans le segment.
  pieceLR(K, M, 'embase', root); pieceLR(K, M, 'couv_piles', root, [[0, 1, 0], 130, 0]); pieceLR(K, M, 'panneau_conn', root, [[-1, 0, 0], 110, 0]); dosSocleLR(K, M, root);
  // Axes 1 et 2 : le moteur □60 recule de LR_RECUL du moyeu d'entrée du CSF-20, et une bride d'adaptation (brideMoteur60) comble le jour. Axe 1 : le moteur descend (il restait
  // 5,3 mm sous son capot) ; axe 2 : le moteur ne peut pas reculer (son capot est à 0,6 mm de la paroi de l'oreille −y de la tourelle), le réducteur avance vers le bras.
  const Lhd = ORG.hd20 ? ORG.hd20.z[1] - ORG.hd20.z[0] : 0;
  axe(K, M, 0, root, { pos: [0, 0, 160], dir: [0, 0, -1], rg: 42, lg: 18, rm: 30, lm: 66, rad: 120, red: 'hd20', mot: 'servo60f4', yr: -8, ym: -8 + Lhd + LR_RECUL });         // socle : β0.4iS avec frein (101,5 de long ; le β0.5iS, 116, entrait de 9 mm dans le pied)
  K.joint(0, root, { pos: [0, 0, 24], axis: [0, 0, 1], d0: [1, 0, 0], r: 230, lab: [120, -120, 60] });
  const j1 = new THREE.Group(); j1.userData.seg = 1; root.add(j1); P(1, j1);
  // Tourelle (étape 7, site) : coque de fonderie de 3,2 mm, CAO réparée, ouverte sous son plan de joint avec l'embase (z 170) et percée du passage du faisceau au toit
  // (outils/modeles/faire_atelier_glb.py, tourelle_lrmate). Fichier autonome : la CAO pleine, dans le segment.
  pieceLR(K, M, 'tourelle', j1);
  ringAt(K, M, 1, j1, 'y', 60, [0, -118, D1]);
  axe(K, M, 1, j1, { pos: [0, -40, D1], dir: [0, -1, 0], rg: 46, lg: 18, rm: 32, lm: 52, sgn: -1, rad: 100, red: 'hd20', mot: 'servo60f', yr: -88 - LR_RECUL, ym: -88 + Lhd });   // réducteur dans le moyeu du bras, moteur dans la tourelle
  // axe 1 : méplat à y = 30,5, contre le bac des piles du socle (paroi à y = 32)
  if (K.live && ORG.hd20) K.mot.filter(m => m.i <= 1).forEach(m => brideMoteur60(M, m, { R: 46.5, eb: 6.5 + LR_RECUL, fiche: 'lr_bride_moteur', ficheVis: 'lr_vis_bride_moteur', meplat: m.i === 0 ? [[0, 1, 0], 30.5] : null }));
  K.joint(1, j1, { pos: [0, -140, D1], axis: [0, 1, 0], d0: [0, 0, 1], r: 150, lab: [0, -170, D1 - 40] });
  const j2 = at(new THREE.Group(), 0, 0, D1); j2.userData.seg = 2; j1.add(j2); P(2, j2);
  // Bras 1 (étape 7, site) : coque de fonderie de 3,2 mm fermée, percée là où la courroie de l'axe 3, le faisceau et la bride du moteur de l'axe 2 la traversent
  // (faire_atelier_glb.py, bras1_lrmate). Fichier autonome : la CAO pleine, dans le segment.
  pieceLR(K, M, 'bras1', j2);
  ringAt(K, M, 2, j2, 'y', 48, [0, -76, A2]);
  axe(K, M, 2, j2, { pos: [0, -30, A2], dir: [0, -1, 0], rg: 38, lg: 14, rm: 27, lm: 40, sgn: -1, rad: 80, red: 'hd14', yr: -30 - LR_J3.ys });     // dans l'articulation, entre la joue −y et le carter J3 ; moteur : courroieJ3
  if (K.live) courroieJ3(K, M, j2, A2);
  K.joint(2, j2, { pos: [0, -100, A2], axis: [0, 1, 0], d0: [1, 0, 0], r: 125, lab: [-60, -130, A2 + 60] });
  const j3 = at(new THREE.Group(), 0, 0, A2); j3.userData.seg = 3; j2.add(j3); const s3 = P(3, j3);
  // Carter de l'axe 3 (étape 7, site) : coque de 3,2 mm et couvercle arrière, démontable après ses quatre vis, le long de la normale du plan de joint (inclinée de 10° ;
  // outils/modeles/faire_atelier_glb.py, carter_j3_lrmate). Le segment ne garde que le joint torique du couvercle : il est coupé avec le carter (« pose » ; en « cao »,
  // 09_coupe.js laisse le caoutchouc entier, car c'est la gaine des câbles, et sa moitié avant flottait le long de la coupe). Fichier autonome : la CAO pleine, dans le segment.
  if (pieceLR(K, M, 'carter_j3', j3)) s3.userData.coupe = 'pose';
  pieceLR(K, M, 'couvercle_j3', j3, [[-0.9848, 0, 0.1736], 110, 1]);
  axe(K, M, 3, j3, { pos: [-14, 0, LR_J4.z], dir: [-1, 0, 0], rg: 26, lg: 12, rm: 22, lm: 40, rad: 70, red: 'hd11', mot: 'servo60', yr: -14 - LR_J4.xs, ym: -14 - LR_J4.x0, roll: LR_J4.roulis, inv: -LR_J4.z2 / LR_J4.z1 });   // connecteurs vers le bas ; roulis : l'angle de la bride passe sous le toit ; inv : étage d'engrenages (arbreJ4)
  K.joint(3, j3, { pos: [a, 0, 0], axis: [1, 0, 0], d0: [0, 0, 1], r: 92, lab: [a, 0, 110] });
  const j4 = at(new THREE.Group(), a, 0, 0); j4.userData.seg = 4; j3.add(j4); P(4, j4);
  if (K.live) { arbreJ4(K, M, j3, j4, a); const mo = K.mot.find(m => m.i === 3); if (mo) { visMoteur60(M, mo.g, 9.8); arbreTourne(M, mo.g, 2.5, 19); } }
  // Avant-bras (étape 7, site) : coque de fonderie de 3,2 mm, percée là où le faisceau, le réducteur de l'axe 5 et le roulement du poignet la traversent
  // (outils/modeles/faire_atelier_glb.py, avant_bras_lrmate). Le segment ne garde que le bouchon d'acier. Fichier autonome : la CAO pleine, dans le segment.
  pieceLR(K, M, 'avant_bras', j4);
  ringAt(K, M, 3, j4, 'x', 52, [-44, 0, 0]);
  axe(K, M, 4, j4, { pos: [82, -22, 0], dir: [-1, 0, 0], rg: 22, lg: 10, rm: 18, lm: 40, rad: 70, bs: 36, mot: 'servo40f', ym: 0, train: true, roll: -180 });   // renvoi : poignet6R ; roll −180 : amorces vers +z, sous le toit (vers +y elles traversaient le moteur de l'axe 6)
  // CSF-8 de l'axe 5 (poignet6R) : entrée (moyeu du générateur d'onde) à y = −32,8, dans la joue −y, mené par la poulie de l'axe 5 ; corps dans l'alésage de la paroi
  // intérieure de la joue ; sortie vers +y (y = −10,7), vissée au fond d'une cuvette du poignet (coque du site, poignet_lrmate).
  if (K.live) organ(K, M, 'hd8', ecorcheSeul(K, 4, j4), { pos: [b, -32.8 - ORG.hd8.z[0], 0], dir: [0, 1, 0], i: 4, k: -8 });
  K.joint(4, j4, { pos: [b, -72, 0], axis: [0, 1, 0], d0: [1, 0, 0], r: 100, lab: [b, -105, -70] });
  // Poignet : son centre W est l'origine de j5. L'axe 6 fait tourner la bride.
  const j5 = at(new THREE.Group(), b, 0, 0); j5.userData.seg = 5; j4.add(j5); P(5, j5);
  // Poignet (site) : coque de fonderie de 3,2 mm, percée pour le CSF-8 de l'axe 5, l'arbre de l'axe 6 et la sortie du CSF-8 de l'axe 6 ; flanc +y rogné à y = 30, cuvette
  // du CSF-8 de l'axe 5, moyeu du roulement (faire_atelier_glb.py, poignet_lrmate). Fichier autonome : la CAO pleine, dans le segment.
  pieceLR(K, M, 'poignet', j5);
  ringAt(K, M, 4, j5, 'y', 34, [0, -38, 0]);
  if (K.live) organ(K, M, 'hd8', ecorcheSeul(K, 5, j5), { pos: [42 - ORG.hd8.z[1], 0, 0], dir: [1, 0, 0], i: 5, k: -8 });     // CSF-8, sortie vers la bride
  K.badge(5, j5, [26, 0, 0], 46, 36); K.wristMark(j5);
  const j6 = new THREE.Group(); j6.userData.seg = 6; j5.add(j6); P(6, j6);
  if (K.live) pieces6R(M, { root, j1, j2, j3, j4, j5, j6, D1 });                       // petites pièces sur les carters (étape 7)
  // Pince à deux doigts vissée sur la bride (torche : par un plateau adaptateur) : le point piloté est entre les bouts des doigts
  j6.add(at(cyl('x', 22, 4, K.ring(5, M), { c: 1, f: 1 }), 44, 0, 0));
  // Pince extra-plate (pxPincePlate) : deux doigts qui coulissent (ouverture HAND.r6.open, 77 mm) et se referment jusqu'à toucher la pièce tenue (R.gripW, sa largeur entre les doigts)
  const hand = new THREE.Group(), toolM = () => new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, -1), V3(-1, 0, 0)).setPosition(R.D6, 0, 0); j6.add(hand); hand.matrixAutoUpdate = false; hand.matrix.copy(toolM());
  const PG = pxPincePlate(K.live, M, { H: R.D6 - 48.5, bas: 30.2 }); hand.add(PG.g);
  const fing = PG.fingers.map((f, k) => ({ f, s: k ? -1 : 1 }));
  // Torche de soudage (atelier « Soudure d'angle ») : corps, col, buse en cuivre, tube contact ; la pointe du fil est le point piloté
  const torch = new THREE.Group(); torch.visible = false; j6.add(fi(torch, 'torche'));
  torch.add(fi(at(cyl('x', 30, 4.5, M.alu, { f: 1.2 }), 48.5, 0, 0), 'plateau_adaptateur'));
  for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4; torch.add(fi(at(cyl('x', 3, 1.2, M.metal, { f: 0.4 }), 53, 24.5 * Math.cos(t), 24.5 * Math.sin(t)), 'vis_fixation')); }
  { const tg = pxTorche(K.live, M, R.D6 - 53); tg.matrixAutoUpdate = false; tg.matrix.copy(toolM()); torch.add(tg); }
  const grip = v => { const o = HAND.r6.open / 2, w = R.gripW > 0 ? R.gripW / 2 : 16.6; fing.forEach(({ f, s }) => { f.position.x = s * (PG.e + o - (o - w) * v); }); }; grip(0);
  const tcp = at(new THREE.Object3D(), R.D6, 0, 0); tcp.name = 'tcp'; j6.add(tcp);
  [j1, j2, j3, j4, j5].forEach(g => K.triad(g, 90));
  K.joint(5, j5, { pos: [56, 0, 0], axis: [1, 0, 0], d0: [0, 0, 1], r: 70, lab: [R.D6 + 30, 60, 60] });
  K.bone(root, [0, 0, 0], [0, 0, D1]); K.sym(root, [0, 0, 150], [0, 0, 1]); K.sym(j1, [0, 0, D1], [0, 1, 0]);
  K.bone(j2, [0, 0, 0], [0, 0, A2]); K.sym(j2, [0, 0, A2], [0, 1, 0]); K.dim(j2, [0, 0, A2 / 2], 'bras · 300 mm');
  K.bone(j3, [0, 0, 0], [a, 0, 0]); K.sym(j3, [a * 0.55, 0, 0], [1, 0, 0]);
  K.bone(j4, [0, 0, 0], [b, 0, 0]); K.sym(j4, [b, 0, 0], [0, 1, 0]); K.dim(j4, [b * 0.45, 0, 0], 'avant-bras · 300 mm');
  K.bone(j6, [0, 0, 0], [R.D6, 0, 0]); K.sym(j5, [42, 0, 0], [1, 0, 0]);
  const air = K.live && !K.insp ? tuyauxPince6R(j4, b, PG.ports, R.D6) : null;
  const helice = K.live && !K.insp ? ecorche6R(K, M, { root, j1, j2, j3, j4, j5, a, b, D1, A2 }) : null; let hq = 0;      // l'inspecteur pose les siens (inspExtras6R)
  return { root, tcp, grip, tool(k) { hand.visible = k !== 'torch'; torch.visible = k === 'torch'; if (air) air.g.visible = hand.visible; }, set(q) { j1.rotation.z = q[0] * DEG; j2.rotation.y = q[1] * DEG; j3.rotation.y = q[2] * DEG; j4.rotation.x = q[3] * DEG; j5.rotation.y = q[4] * DEG; j6.rotation.x = q[5] * DEG;
    if (air) air.maj(q[4] * DEG, q[5] * DEG);
    if (helice && q[0] !== hq) helice(hq = q[0]); } };                                       // gaine en hélice de l'axe 1 (écorché)
}
// ----- Bâti et capot du Delta à blocs moteur + réducteur ABB (2026-12-11) -----
// Chaque bras est mené par le bloc moteur + réducteur des axes 1 à 3 de l'IRB 360 (organe bloc_abb, [ABB-MAN] § 4.3.10 et § 4.3.12) : carter de fonte autour de
// l'axe du bras, moteur couché au-dessus de lui, parallèle à cet axe. Le bloc est à l'échelle k = min(1, Rb / 200) : à sa taille réelle, trois blocs se touchent
// sous Rb ≈ 165 mm, et le curseur descend à 120. Repère du pivot : x radial, t le long de l'axe du bras (y), z vertical ; la bride de sortie est contre le moyeu
// du bras (t = 20). Comme sur l'IRB 360, les trois moteurs sont sous un capot haut, et le bâti s'élargit en plancher sous lui. Les volumes que contrôle
// DELTA.paramErrors (DELTA_SITE, cotes sacrées) ne changent pas : le dessin les contient, et ce qu'il ajoute est contrôlé par le balayage de test_scene_delta.py.
// Places mesurées sur une carte des hauteurs des pièces mobiles (toutes les postures acceptées, pas de 5°) : entre les bras, rien ne monte au-dessus de z = 0 ;
// au droit d'un bras, le bras monte à z ≈ x·tan 40° + 33 (θ = −40°). D'où la fente du plancher et l'arcade du capot au-dessus de chaque bras (DÉDUITES).
const DELTA_BLOC = {
  // pièces du bloc au-dessus du plancher (z > 80), repère du pivot à k = 1 : [|x|, t] (moteur, prises et câbles ; bride du moteur ; carter ; siège des vis M10)
  haut: [[44, -200], [49, 85], [76, 85], [76, 160], [100, 160], [100, 185]],
  rond: 18, paroi: 6, conge: 16, zHaut: 268,                 // distance du contour aux pièces (12 de jeu + 6 de paroi), paroi du capot, congé du dessus ; dessus : prises à z 235, câbles à 253
  lip: [80, 86], lev: 22, vis: 8, cordon: 16, gorge: [4.2, 4.4], bord: 24,   // collerette (z, débord), vis et joint torique creux (distance à la paroi), gorge du joint dans le plancher (demi-largeur, profondeur) ; le plancher dépasse la paroi de 24
  fente: { w0: 42, x0: 88, p: 1.6, wmax: 145 },              // fente du plancher au droit d'un bras : |t| ≤ w0 jusqu'à x = x0, puis + p par mm, au plus wmax
  arc: { w: 46, r: 14, pied: 9, jeu: 12, sansLip: 10 },      // arcade du capot au-dessus d'un bras : demi-largeur, rayon des coins, rayon du pied, jeu au-dessus du bras ; collerette arrêtée 10 avant
  rive: { a: 8, b: 3, fuite: 30 },                             // rive du capot (deltaRive) : hauteur prise sur la paroi, débord du bourrelet le long des arcades, longueur où la collerette s'y efface
  zone: { xmin: 124, x0: 124, w0: 0, w1: 46, p: 1.6, wmax: 112 },   // place des tiges et des ressorts au-dessus de z = 60 (carte des hauteurs, Rb = 200) : |t| ≤ w1 + p (x − x0), au plus wmax
  pente: 0.7, arrondi: 40,                                     // bord du capot entre le disque et ses échancrures au-dessus des bras : pente au plus (mm de rayon par mm de tour), rayon des arrondis
  trou: { x: 86, t0: 61, t1: 141, r: 8 },                    // trou du plancher que traverse le carter du bloc (|x| ≤ 86 k + 4, t de 20 + 61 k à 20 + 141 k)
  siege: { t0: 140, t1: 165, r: 17, oreilles: [[97, 0], [83.64, 105]] },   // voile qui reçoit les quatre vis M10 : derrière le pied du bloc (t = 20 + 140 k), oreilles [|x|, z]
};
const deltaK = Rb => Math.min(1, Rb / 200);
// Point [x, t] du bloc (repère du pivot à k = 1) mis à l'échelle autour de la face de sa bride de sortie (t = 20)
const deltaBlocP = (k, x, t) => [x * k, 20 + (t - 20) * k];
const polyAire = P => P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const polyCCW = P => polyAire(P) < 0 ? P.slice().reverse() : P;
// Normales sortantes d'un contour fermé tourné dans le sens trigonométrique
const polyNormales = P => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [ty / l, -tx / l]; });
// Union ou différence de deux polygones simples (sens trigonométrique) dont les bords se croisent exactement deux fois : on suit A jusqu'au croisement, puis B
// (dans son sens pour l'union, à rebours pour la différence) jusqu'à l'autre croisement. Autre cas : A rendu tel quel, avec un avertissement.
function polyCroise(A, B, union) {
  const X = [];
  for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], dx = b[0] - a[0], dy = b[1] - a[1];
    for (let j = 0; j < B.length; j++) { const c = B[j], d = B[(j + 1) % B.length], ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex; if (!den) continue;
      const s = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
      if (s >= 0 && s < 1 && u >= 0 && u < 1) X.push({ i, j, s, p: [a[0] + s * dx, a[1] + s * dy], entre: ex * dy - ey * dx > 0 }); } }      // entre : A passe à l'intérieur de B
  if (X.length !== 2 || X[0].entre === X[1].entre) { console.warn('polyCroise : ' + X.length + ' croisements'); return A; }
  const xin = X.find(x => x.entre), xout = X.find(x => !x.entre), out = [];
  const suitA = (de, a) => { out.push(de.p); for (let i = (de.i + 1) % A.length, n = 0; n < A.length && !(i === (a.i + 1) % A.length && !(de.i === a.i && de.s < a.s && n === 0)); i = (i + 1) % A.length, n++) { out.push(A[i]); if (i === a.i) break; } };
  if (union) { out.push(xin.p); for (let j = (xin.j + 1) % B.length, n = 0; n < B.length; j = (j + 1) % B.length, n++) { out.push(B[j]); if (j === xout.j) break; } suitA(xout, xin); }
  else { suitA(xout, xin); out.push(xin.p); for (let j = xin.j, n = 0; n < B.length; j = (j + B.length - 1) % B.length, n++) { out.push(B[j]); if (j === (xout.j + 1) % B.length) break; } }
  return out;
}
// Surface balayée le long d'un contour (points C, normales N, indices ids, fermé ou non) : chaque chaîne est une suite de points [d, z] (d : décalage le
// long de la normale) ou de fonctions j → [d, z] ; sommets partagés dans une chaîne (arêtes douces), pas d'une chaîne à l'autre (arêtes vives).
// Une face regarde du côté de (tangente du contour) × (sens de la chaîne).
function balayage(C, N, ids, chaines, ferme) {
  const pos = [], ix = [];
  chaines.forEach(ch => {
    const base = pos.length / 3, m = ch.length, n = ids.length;
    ids.forEach(j => ch.forEach(p => { const [d, z] = typeof p === 'function' ? p(j) : p; pos.push(C[j][0] + d * N[j][0], C[j][1] + d * N[j][1], z); }));
    for (let a = 0; a < (ferme ? n : n - 1); a++) { const b = (a + 1) % n; for (let q = 0; q < m - 1; q++) { const A = base + a * m + q, B = base + b * m + q; ix.push(A, B, B + 1, A, B + 1, A + 1); } }
  });
  return geoMaille(pos, ix);
}
// Maillage indexé (positions à plat, triangles) avec ses normales
function geoMaille(pos, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
// Contour C (normales N, pied de la paroi zb, libre : hors des arcades) réduit aux points utiles : écart au tracé d'origine ≤ 0,05 mm (Douglas-Peucker ; 0,022 sur une machine forte). bord(p, i) change de signe au bord
// de l'arcade i, où l'on pose deux points confondus, au pied du plancher et à la cote zc(i) du jambage.
function deltaAllege(C, N, zb, libre, bord, zc) {
  const L = [], n = C.length;
  C.forEach((p, j) => {
    const h = (j + 1) % n; L.push({ p, n: N[j], z: zb[j], l: libre[j], vif: j % (n / 3) === 0 || libre[j] !== libre[h] || libre[j] !== libre[(j + n - 1) % n] });
    [0, 1, 2].forEach(i => { const a = bord(p, i), b = bord(C[h], i); if (!(a * b < 0)) return; const f = a / (a - b), m = (u, v) => [u[0] + f * (v[0] - u[0]), u[1] + f * (v[1] - u[1])], q = m(p, C[h]), v = m(N[j], N[h]), l = Math.hypot(...v), z = [80 + DELTA_BLOC.arc.pied, zc(i)];
      (a > 0 ? z : z.reverse()).forEach(y => L.push({ p: q, n: [v[0] / l, v[1] / l], z: y, l: false, vif: true })); });
  });
  const garde = new Set(L.map((e, i) => e.vif ? i : -1).filter(i => i >= 0)), coupe = (a, b) => {
    let m = -1, w = machineForte() ? 0.022 : 0.05; const A = L[a % L.length], B = L[b % L.length];
    for (let i = a + 1; i < b; i++) { const e = L[i], d = Math.max(distSeg(e.p, A.p, B.p), 0.5 * Math.abs(e.z - A.z - (B.z - A.z) * (i - a) / (b - a))); if (d > w) { w = d; m = i; } }
    if (m > 0) { garde.add(m); coupe(a, m); coupe(m, b); }
  };
  const V = [...garde]; V.forEach((a, i) => coupe(a, i + 1 < V.length ? V[i + 1] : L.length));
  const R = [...garde].sort((a, b) => a - b).map(i => L[i]);
  return { C: R.map(e => e.p), N: R.map(e => e.n), zb: R.map(e => e.z), libre: R.map(e => e.l) };
}
// Géométrie du bâti et du capot pour un rayon de base Rb et une butée basse qMin (degrés) : contour extérieur de la paroi du capot (C, normales N), pied de la paroi
// (zb : 80, ou l'arcade au-dessus d'un bras), indices des trois tronçons de collerette, contour du plancher (fentes) et ses trous, siège des vis M10 de chaque bloc.
function deltaBati(Rb, qMin) {
  const B = DELTA_BLOC, k = deltaK(Rb), S = DELTA_SITE, Up = i => { const u = DELTA_U[i]; return { ux: u[0], uy: u[1], tx: -u[1], ty: u[0] }; };
  const W = (i, x, t) => { const { ux, uy, tx, ty } = Up(i); return [(Rb + x) * ux + t * tx, (Rb + x) * uy + t * ty]; };
  const loc = (i, p) => { const { ux, uy, tx, ty } = Up(i), dx = p[0] - Rb * ux, dy = p[1] - Rb * uy; return [dx * ux + dy * uy, dx * tx + dy * ty]; };
  // contour, tracé rayon par rayon (il est étoilé autour de l'axe du robot). Au plus, le disque du couvercle de l'IRB 360 (Ø 700, [ABB-MAN] fig. p. 165) qui contient
  // les pièces hautes des trois blocs à rond de distance (12 de jeu, 6 de paroi : Ø 741 à Rb = 200, DÉDUIT) ; entre les bras, rien ne monte au-dessus de z = 0, le disque y
  // a sa place. Au-dessus d'un bras, la paroi reste sur le plancher : elle ne passe la fente que sous l'arcade (x ≤ x0 de la fente), et la collerette (+ lev) reste à
  // côté de la fente ; elle s'écarte aussi de la place des tiges au-dessus de z = 60 (+ collerette et jeu). Au moins, l'enveloppe vraie des blocs (cercles de rond autour
  // de leur contour). Entre les deux, une ouverture (érosion puis dilatation par un profil circulaire de rayon arrondi, puis de pente bornée) : le contour reste en deçà
  // de la limite, creux et bosses arrondis. Points tous les 2 mm environ, en nombre multiple de 3, le premier à l'angle 0 : la rotation de 120° garde le contour.
  const F = B.fente, wf = x => Math.min(F.wmax, F.w0 + Math.max(0, x - F.x0) * F.p), Z = B.zone;
  const wz = x => x < Z.x0 ? Z.w0 : Math.min(Z.wmax, Z.w1 + (x - Z.x0) * Z.p);
  const interdit = (x, t) => { const u = Math.abs(t); return (x > F.x0 && u <= wf(x) + B.paroi + B.lev) || (x >= Z.xmin && u <= wz(x) + B.lev + 10); };
  // contour des pièces hautes d'un bloc (repère du pivot, fermé par symétrie), échantillonné tous les 4 mm : centres des cercles de rond
  const cont = B.haut.map(([x, t]) => [x, t]).concat(B.haut.slice().reverse().map(([x, t]) => [-x, t])), cs = [];
  for (let i = 0; i < 3; i++) cont.forEach((p, j) => { const q = cont[(j + 1) % cont.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4));
    for (let m = 0; m < n; m++) { const [X, T] = deltaBlocP(k, p[0] + (q[0] - p[0]) * m / n, p[1] + (q[1] - p[1]) * m / n); cs.push(W(i, X, T)); } });
  const Rd = Math.max(...cs.map(c => Math.hypot(c[0], c[1]))) + B.rond, nC = 3 * Math.round(2 * Math.PI * Rd / 6), dphi = 2 * Math.PI / nC;
  const rIn = [], r0 = [];
  for (let j = 0; j < nC; j++) { const ux = Math.cos(j * dphi), uy = Math.sin(j * dphi); let ri = 0;
    cs.forEach(([cx, cy]) => { const a = cx * ux + cy * uy, d = Math.abs(cx * uy - cy * ux); if (d < B.rond) ri = Math.max(ri, a + Math.sqrt(B.rond * B.rond - d * d)); });
    const bad = rho => [0, 1, 2].some(i => { const [x, t] = loc(i, [rho * ux, rho * uy]); return interdit(x, t); });
    let r = Rd;
    for (let rho = ri; rho <= Rd; rho += 2) if (bad(rho)) { let lo = Math.max(ri, rho - 2), hi = rho; if (bad(lo)) { r = lo; break; } for (let n = 0; n < 14; n++) { const m = (lo + hi) / 2; if (bad(m)) hi = m; else lo = m; } r = lo; break; }
    rIn.push(ri); r0.push(r); }
  const Rc = B.arrondi, s1 = Rc * B.pente / Math.hypot(1, B.pente), g1 = Rc - Math.sqrt(Rc * Rc - s1 * s1), g = s => s <= s1 ? Rc - Math.sqrt(Rc * Rc - s * s) : g1 + B.pente * (s - s1);
  const ouvre = (r, sg) => r.map((_, j) => { let v = r[j]; for (let d = 1; d < nC / 3; d++) { const e = g(Rd * d * dphi); if (e > Rd) break; const a = r[(j + d) % nC], b = r[(j - d + nC) % nC];
    v = sg > 0 ? Math.min(v, a + e, b + e) : Math.max(v, a - e, b - e); } return v; });
  const rs = ouvre(ouvre(r0, 1), -1).map((r, j) => Math.max(rIn[j], Math.min(r, r0[j])));
  // lissage (gaussien, écart-type de 7 mm) puis points tous les 2 mm : la paroi tourne sans cassure entre le disque et ses creux
  const nl = 9, poids = Array.from({ length: 2 * nl + 1 }, (_, i) => Math.exp(-(((i - nl) * Rd * dphi) ** 2) / 98)), sp = poids.reduce((a, b) => a + b, 0), rl = rs.map((_, j) => poids.reduce((a, w, i) => a + w * rs[(j + i - nl + nC) % nC], 0) / sp), fin = [];
  rl.forEach((b, j) => { const a = rl[(j + nC - 1) % nC], c = rl[(j + 1) % nC], d = rl[(j + 2) % nC]; [0, 1 / 3, 2 / 3].forEach((t, i) => { const r = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), f = (j + i / 3) * dphi; fin.push([r * Math.cos(f), r * Math.sin(f)]); }); });
  // arcades : au-dessus du bras, la paroi s'ouvre de |t| ≤ w jusqu'à za = (bras à θ = qMin, sous la paroi) + jeu ; le bras ne monte pas au-delà de 45° (le bâti l'arrête)
  const a = Math.min(45, Math.max(0, -qMin)) * DEG, zBras = x => x * Math.tan(a) + S.arm.r0 / Math.cos(a), A = B.arc;
  const za = [0, 1, 2].map(i => { let xm = -1e9; fin.forEach(p => { const [x, t] = loc(i, p); if (x > 0 && Math.abs(t) <= A.w) xm = Math.max(xm, x); }); return zBras(xm) + A.jeu; });
  // contour enrichi des points où l'arrondi des coins et du pied d'une arcade tourne d'un pas égal
  const pas = machineForte() ? 10 : 3, tau = Array.from({ length: pas }, (_, i) => i / pas * Math.PI / 2).flatMap(a => [A.w - A.r + A.r * Math.sin(a), A.w + A.pied - A.pied * Math.sin(a)]), C0 = [], N0 = [], Nf = polyNormales(fin);
  fin.forEach((p, j) => { const h = (j + 1) % fin.length, q = fin[h], u = Nf[j], w = Nf[h], f = []; C0.push(p); N0.push(u);
    for (let i = 0; i < 3; i++) { if (za[i] <= 86) continue; const [x, a] = loc(i, p), b = loc(i, q)[1]; if (x > 0) tau.forEach(v => [v, -v].forEach(y => { if ((a - y) * (b - y) < 0) f.push((y - a) / (b - a)); })); }
    f.sort((a, b) => a - b).forEach(v => { const x = u[0] + v * (w[0] - u[0]), y = u[1] + v * (w[1] - u[1]), l = Math.hypot(x, y); C0.push([p[0] + v * (q[0] - p[0]), p[1] + v * (q[1] - p[1])]); N0.push([x / l, y / l]); }); });
  const zb0 = C0.map(p => { let z = 80;
    for (let i = 0; i < 3; i++) { const [x, t] = loc(i, p), u = Math.abs(t); if (x <= 0 || u >= A.w + A.pied || za[i] <= 86) continue;
      if (u >= A.w) z = Math.max(z, 80 + A.pied - Math.sqrt(Math.max(0, A.pied ** 2 - (A.w + A.pied - u) ** 2))); else z = Math.max(z, u <= A.w - A.r ? za[i] : za[i] - A.r + Math.sqrt(Math.max(0, A.r * A.r - (u - (A.w - A.r)) ** 2))); }
    return z; });
  const libre0 = C0.map(p => { for (let i = 0; i < 3; i++) { const [x, t] = loc(i, p); if (x > 0 && Math.abs(t) < A.w + A.sansLip && za[i] > 86) return false; } return true; });
  // contour allégé : un point tous les 12 mm sur les grands arcs (flèche 0,05), deux points confondus au bord d'une arcade (la paroi y tombe d'un coup) ; mêmes points à 120° près
  const { C, N, zb, libre } = deltaAllege(C0, N0, zb0, libre0, (p, i) => { const [x, t] = loc(i, p); return x > 0 && za[i] > 86 ? Math.abs(t) - A.w : NaN; }, i => za[i] - A.r);
  // collerette : trois tronçons, arrêtés à sansLip des arcades
  const j0 = libre.findIndex(v => !v), tron = []; let cur = null;
  if (j0 < 0) tron.push(C.map((_, j) => j));
  else for (let n = 1; n <= C.length; n++) { const j = (j0 + n) % C.length; if (libre[j]) (cur || (cur = [], tron.push(cur), cur)).push(j); else cur = null; }
  // plancher : contour de la paroi élargi du bord, uni à la patte du bâti, moins les trois fentes des bras ; trous où passent les carters des blocs
  let P = C.map((p, j) => [p[0] + B.bord * N[j][0], p[1] + B.bord * N[j][1]]).filter((p, j, L) => Math.hypot(p[0] - L[(j || L.length) - 1][0], p[1] - L[(j || L.length) - 1][1]) > 0.01);
  const tab = S.carter.tab, tx0 = Math.min(...tab.map(c => c[0])), tx1 = Math.max(...tab.map(c => c[0])), ty = Math.max(...tab.map(c => c[1])), tr = tab[0][2], pat = [];
  [[tx1, ty, 0], [tx0, ty, 90], [tx0, -ty, 180], [tx1, -ty, 270]].forEach(([cx, cy, a0]) => { for (let q = 0; q <= 8; q++) { const a = (a0 + q * 90 / 8) * DEG; pat.push([cx + tr * Math.cos(a), cy + tr * Math.sin(a)]); } });
  P = polyCroise(P, polyCCW(pat), true);
  const ears = deltaEars(Rb), ep = ears.flatMap(e => [e[0], e[1]]), er = ears[0][2];
  // ouverture où passe un bloc (repère du pivot) : à taille réelle, un rectangle arrondi autour du carter (|x| ≤ 86 k + 4, t de 20 + 61 k à 20 + 141 k). À petite
  // échelle, d'autres pièces descendent dans l'épaisseur du plancher (z de 40 à 80) : le dessous du moteur (z = 113 k, sous k = 0,743), son ouverture va jusqu'au bout
  // du moteur (t = 20 − 225 k), large de 49 k + 4, puis de toute la largeur du carter dès sa bride ; les oreilles hautes du pied (z = 105 k, sous k ≈ 0,95), l'ouverture s'élargit à leur droit. Tracé en gradins.
  const T = B.trou, Sg = B.siege, mot = 113 * k < 84, rect = i => {
    const X = T.x * k + 4, t0 = 20 + T.t0 * k, t1 = 20 + T.t1 * k, r = T.r;
    const xo = Math.max(0, ...Sg.oreilles.filter(([, z]) => (z - Sg.r) * k < 80 && (z + Sg.r) * k > 40).map(([x]) => (x + Sg.r) * k + 4));
    if (!mot && xo <= X) { const h = [];
      [[X - r, t1 - r, 0], [-X + r, t1 - r, 90], [-X + r, t0 + r, 180], [X - r, t0 + r, 270]].forEach(([x, t, a0]) => { for (let q = 0; q <= 4; q++) { const a = (a0 + q * 22.5) * DEG; h.push(W(i, x + r * Math.cos(a), t + r * Math.sin(a))); } });
      return polyCCW(h); }
    const d = [];                                                     // demi-contour (x > 0), de l'arrière du moteur au pied, puis symétrique
    if (mot) d.push([49 * k + 4, 20 - 225 * k], [49 * k + 4, t0 - 10 * k], [X, t0 - 10 * k]);   // la bride du moteur (|x| ≤ 76 k) commence un peu avant le carter
    else d.push([X, t0]);
    if (xo > X) d.push([X, 20 + 120 * k], [xo, 20 + 120 * k], [xo, t1 + 2]); else d.push([X, t1]);
    return polyCCW(d.concat(d.slice().reverse().map(([x, t]) => [-x, t])).map(([x, t]) => W(i, x, t))); };
  for (let i = 0; i < 3; i++) {
    // bord du bâti d'origine (enveloppe des oreilles) le long de la fente : la fente commence là, le bâti contrôlé reste entier
    const xe = t => { let lo = -80, hi = 400; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2, [x, y] = W(i, m, t); if (polyDist(x, y, ep) - er < 0) lo = m; else hi = m; } return lo; };
    const f = [];
    for (let t = -F.w0; t <= F.w0 + 1e-9; t += F.w0 / 7) f.push([xe(t), t]);
    for (let x = F.x0; x <= 600; x += 6) f.push([x, wf(x)]);
    for (let x = 600; x >= F.x0; x -= 6) f.push([x, -wf(x)]);
    let fW = polyCCW(f.map(([x, t]) => W(i, x, t)));
    if (mot) fW = polyCroise(fW, rect(i), true);
    P = polyCroise(P, fW, false);
  }
  const trous = mot ? [] : [0, 1, 2].map(rect);
  // fonderie : arêtes vives des fentes et de la patte arrondies ; lobes allégés entre la paroi et le siège de chaque bloc (à k = 1, s'il y a la place), une nervure de 10 au milieu
  const vif = L => (p, i) => { const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], s = Math.atan2(p[1] - a[1], p[0] - a[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]); return Math.abs(Math.atan2(Math.sin(s), Math.cos(s))) > 0.35; };
  for (let n = 0; n < 3; n++) { const V = P.map(vif(P)); P = P.filter((p, i) => V[i] || ![P.length - 1, 1].some(d => { const j = (i + d) % P.length; return V[j] && Math.hypot(p[0] - P[j][0], p[1] - P[j][1]) < 8; })); }      // l'arrondi a la place de ses tangentes
  // les angles vifs au rayon 7 ; les faibles (où la fente quitte le tour) au rayon 40, pour que la tranche du plancher tourne sans arête
  const mou = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], s = Math.atan2(p[1] - a[1], p[0] - a[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]); return Math.abs(Math.atan2(Math.sin(s), Math.cos(s))) > 0.16; });
  P = coinsRonds(P, P.map(vif(P)).map((v, i) => v ? 7 : mou[i] ? 40 : 0), machineForte() ? 10 : 4);
  // La collerette s'arrête là où le plancher la porte encore : retrait à chaque bout d'un tronçon, au bord de la fente du bras
  const porte = p => { let c = false, d = 1e9; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; d = Math.min(d, distSeg(p, a, b)); }); return c && d > 1.8; };
  const D = { cle: Rb + '|' + qMin, k, C, N, zb, za, tron, plancher: P, trous, W, loc, retrait: 0, lobes: [] }, bouts = tron.length === 3 ? tron.map(ids => deltaAbscisse(D, ids)) : [];
  let rt = 0; while (rt < 80 && bouts.some(A => [rt, A.T - rt].some(s => [B.vis, B.cordon, B.lev].some(d => !porte(A.at(s, d)))))) rt += 2;
  D.retrait = rt; D.joint = Object.assign({}, D, { retrait: rt + (bouts.length ? B.rive.fuite - 2 : 0) }); D.vis = tron.map(ids => deltaLeLong(D, ids, Math.round(12 / tron.length), B.vis));
  if (k === 1 && tron.length === 3) for (let i = 0; i < 3; i++) {
    const tm = 20 + Sg.t1 * k + 34, x = p => loc(i, p)[0], bas = p => W(i, x(p), tm);
    const L = tron.flat().map(j => [C[j][0] - 17 * N[j][0], C[j][1] - 17 * N[j][1]]).filter(p => { const [xl, t] = loc(i, p); return t > tm + 8 && Math.abs(xl) < 240 && P.every((a, j) => distSeg(p, a, P[(j + 1) % P.length]) > 38); });
    if (L.length < 8) continue;
    const xm = (x(L[0]) + x(L[L.length - 1])) / 2;
    [1, -1].forEach(s => { const Q = L.filter(p => s * (x(p) - xm) > 5); if (Q.length < 3) return; const l = polyCCW([...Q, bas(Q[Q.length - 1]), bas(Q[0])]); D.lobes.push(coinsRonds(l, l.map(vif(l)).map(v => v ? 8 : 0))); });
  }
  return D;
}
// Tracé long (≈ 30 ms), qui ne dépend que de ces deux cotes et que personne ne modifie : gardé d'une construction du Delta à l'autre
const DELTA_BATIS = new Map();
function deltaBatiVu(Rb, qMin) {
  const c = Rb + '|' + qMin; if (!DELTA_BATIS.has(c)) DELTA_BATIS.set(c, deltaBati(Rb, qMin));
  return DELTA_BATIS.get(c);
}
// Point d'un tronçon de contour (indices ids) à l'abscisse s, décalé de d le long de la normale ; .T : longueur du tronçon, .S : abscisses de ses points
function deltaAbscisse(D, ids) {
  const L = [0], r = D.retrait || 0; for (let a = 1; a < ids.length; a++) { const p = D.C[ids[a - 1]], q = D.C[ids[a]]; L.push(L[a - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const T = L[L.length - 1] - 2 * r;
  return { T, S: [0, ...L.map(s => s - r).filter(s => s > 0.5 && s < T - 0.5), T], at(s, d) {
    s += r; let a = 0; while (a < L.length - 2 && L[a + 1] < s) a++;
    const f = (s - L[a]) / (L[a + 1] - L[a] || 1), [p, q] = [D.C[ids[a]], D.C[ids[a + 1]]], [u, v] = [D.N[ids[a]], D.N[ids[a + 1]]], g = clamp(f, 0, 1), nx = u[0] + g * (v[0] - u[0]), ny = u[1] + g * (v[1] - u[1]), l = Math.hypot(nx, ny);
    return [p[0] + f * (q[0] - p[0]) + d * nx / l, p[1] + f * (q[1] - p[1]) + d * ny / l]; } };
}
// n points à égale distance le long d'un tronçon, décalés de d, au milieu de n parts égales
const deltaLeLong = (D, ids, n, d) => { const A = deltaAbscisse(D, ids); return Array.from({ length: n }, (_, m) => A.at((m + 0.5) * A.T / n, d)); };
// Ruban le long d'un tronçon : contour fermé entre les décalages d0 et d1, coins arrondis de r0 (côté d0) et r1 (côté d1)
function deltaRuban(D, ids, d0, d1, r0, r1) {
  const A = deltaAbscisse(D, ids), bord = (d, r, s) => { const q = r ? 6 : 0, c = Array.from({ length: q + 1 }, (_, i) => { const a = i / (q || 1) * Math.PI / 2; return [r - r * Math.sin(Math.PI / 2 - a), d - s * r * (1 - Math.sin(a))]; });
    return [...c.map(([x, y]) => A.at(x, y)), ...A.S.filter(x => x > r + 0.5 && x < A.T - r - 0.5).map(x => A.at(x, d)), ...c.reverse().map(([x, y]) => A.at(A.T - x, y))]; };
  return polyCCW([...bord(d1, r1, 1), ...bord(d0, r0, -1).reverse()].filter((p, j, L) => { const q = L[(j || L.length) - 1]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; }));
}
// Bâti de fonte (z de 40 à 80) : contour arrondi de 3, trous des blocs, gorge du joint creux, taraudages des vis du capot (M6) et du portique (M12), lobes allégés sous le capot (fond de
// 14), et, derrière chaque bloc, le siège de ses quatre vis M10 : un voile taraudé de part en part, au-dessus et au-dessous du plancher, raidi par deux nervures. Une seule maille.
function deltaFonte(D, m12, mat) {
  const B = DELTA_BLOC, Sg = B.siege, k = D.k, [ge, gp] = B.gorge;
  return usine('delta-bati|' + D.cle, mat, u => {
    u.plaque(D.plancher, 40, { z: 40, arr: 3, trous: [...D.vis.flat().map(([x, y]) => ({ x, y, r: 3.05, prof: 18, n: 14 })), ...m12.map(([x, y]) => ({ x, y, r: 6.08, prof: 32, n: 24 }))],
      poches: [...D.trous.map(P => ({ P, c: 1.5 })), ...D.tron.map(ids => ({ P: deltaRuban(D.joint, ids, B.cordon - ge, B.cordon + ge, ge, ge), h: gp, c: 0.3, f: 0.3 })), ...D.lobes.map(P => ({ P, h: 26, f: 3, c: 1 }))] });
    const O = Sg.oreilles.flatMap(([x, z]) => [[x * k, z * k], [-x * k, z * k]]), env = enveloppe(O.map(c => [...c, Sg.r * k]), 48), t0 = 20 + Sg.t0 * k, t1 = 20 + Sg.t1 * k;
    const demi = (z, s) => env.flatMap((p, i) => { const q = env[(i + 1) % env.length], a = s * (p[1] - z), b = s * (q[1] - z), c = a * b < 0 ? [[p[0] + (q[0] - p[0]) * a / (a - b), z]] : []; return a >= 0 ? [p, ...c] : c; });      // part du voile au-dessus (s = 1) ou au-dessous de z
    for (let i = 0; i < 3; i++) { const [ux, uy] = DELTA_U[i];
      [[76, 1], [44, -1]].forEach(([z, s]) => { const P = demi(z, s); if (P.length < 3 || Math.max(...P.map(p => s * (p[1] - z))) < 6) return;
        u.repere([...D.W(i, 0, t1), 0], [uy, -ux, 0], [ux, uy, 0]).plaque(P, t1 - t0, { arr: 3 * k, trous: O.filter(o => s * (o[1] - z) > 5 * k + 5).map(([x, y]) => ({ x, y, r: 5 * k, c: 0.6 })) });
        // congé de fonderie au pied du voile et de ses nervures (rayon 4, DÉDUIT), sauf du côté du bloc, où le plancher est ouvert
        const zf = s > 0 ? 80 : 40, X = env.flatMap((p, j) => { const q = env[(j + 1) % env.length], a = p[1] - zf, b = q[1] - zf; return a * b <= 0 && a !== b ? [p[0] + (q[0] - p[0]) * a / (a - b)] : []; }), xw = Math.max(0, ...X), xn = 58 * k, tn = t1 + 5 + 21 * (40 + 8 * k) / (42 + 8 * k); if (xw < xn + 12) return;
        const Pc = coinsRonds(s > 0 ? [[-xw, t0], [xw, t0], [xw, t1], [-xw, t1]] : [[-xw, t0], [xw, t0], [xw, t1], [xn + 5, t1], [xn + 5, tn], [xn - 5, tn], [xn - 5, t1], [-xn + 5, t1], [-xn + 5, tn], [-xn - 5, tn], [-xn - 5, t1], [-xw, t1]], s > 0 ? [0, 0, 3, 3] : [0, 0, 3, 0, 2.5, 2.5, 0, 0, 2.5, 2.5, 0, 3]);
        u.repere([...D.W(i, 0, 0), 0], [0, 0, 1], [ux, uy, 0]).conge(Pc, zf, 4, s, (p, q) => Math.max(p[1], q[1]) > t0 + 0.5); });
      [-1, 1].forEach(s => { u.repere([...D.W(i, s * 58 * k - 5, t1 - 1), 0], [ux, uy, 0], [-uy, ux, 0]).plaque(coinsRonds([[0, -8 * k], [6, -8 * k], [27, 42], [0, 42]], [0, 3, 0, 0]), 10, { arr: 2.5 });
        if (machineForte()) { u.repere([...D.W(i, 0, 0), 0], [0, 0, 1], [ux, uy, 0]); [-1, 1].forEach(c => { const x = s * 58 * k + 5 * c, zb = -8 * k + 2.5; u.congeAngle([[x, t1, zb, 0.05], [x, t1, zb + 3, 1.6], [x, t1, zb + 9, 3], [x, t1, 40, 3]], [0, 1, 0], [c, 0, 0]); }); } }); }
    u.repere();
  });
}
// Rive du capot : le tour complet du bord moulé, d'un seul tenant. Stations le long du bord développé (abscisse s du contour, cote z) : la collerette au pied, puis, par un pied arrondi, le tour
// de chaque arcade. m : direction dans la paroi, du bord vers la matière ; lev : débord vers le dehors. La collerette (22) s'efface sur 30 mm en un bourrelet de 3 qui court le long de l'arcade.
function deltaRive(D) {
  const B = DELTA_BLOC, V = B.rive, n = D.C.length, S = [0], F = D.tron.map(ids => ({ T: deltaAbscisse(D, ids).T, i: ids[0] })), mod = (a, b) => ((a % b) + b) % b;
  for (let j = 0; j < n; j++) { const p = D.C[j], q = D.C[(j + 1) % n]; S.push(S[j] + Math.hypot(q[0] - p[0], q[1] - p[1])); } const T = S[n];
  const a = (s, d) => { s = mod(s, T); let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; } const h = (lo + 1) % n, f = (s - S[lo]) / (S[lo + 1] - S[lo] || 1), p = D.C[lo], q = D.C[h], u = D.N[lo], v = D.N[h];
    const x = u[0] + f * (v[0] - u[0]), y = u[1] + f * (v[1] - u[1]), l = Math.hypot(x, y); return { p: [p[0] + f * (q[0] - p[0]) + d * x / l, p[1] + f * (q[1] - p[1]) + d * y / l], n: [x / l, y / l] }; };
  const lisse3 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, ferme = F.length === 1 && D.tron[0].length === n;
  const plein = s => ferme ? 1 : Math.max(0, ...F.map(f => { const x = mod(s - S[f.i] - D.retrait, T); return x < f.T ? lisse3(Math.min(x, f.T - x) / V.fuite) : 0; }));
  const E = D.C.map((_, j) => ({ s: S[j], z: D.zb[j], j })); if (!ferme) F.forEach(f => { const e = S[f.i] + D.retrait, m = machineForte() ? 14 : 5; for (let k = 0; k <= m; k++) [e + k / m * V.fuite, e + f.T - k / m * V.fuite].forEach(s => E.push({ s: mod(s, T), z: 80, j: -1 })); });
  E.sort((a, b) => a.s - b.s || a.j - b.j); const L = E.filter((e, i) => { const q = E[(i || E.length) - 1]; return !(Math.abs(e.s - q.s) < 0.02 && Math.abs(e.z - q.z) < 0.02); });
  L.forEach((e, i) => { const p = L[(i + L.length - 1) % L.length], q = L[(i + 1) % L.length], u = [mod(e.s - p.s + T / 2, T) - T / 2, e.z - p.z], v = [mod(q.s - e.s + T / 2, T) - T / 2, q.z - e.z], lu = Math.hypot(...u), lv = Math.hypot(...v), t = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], l = Math.hypot(...t) || 1;
    e.m = [-t[1] / l, t[0] / l]; e.k = plein(e.s); const o = a(e.s + V.a * e.m[0], 0); e.p = o.p; e.n = o.n; });
  return { L, a, plat: e => e.k > 0 && e.z === 80 && Math.abs(e.m[0]) < 1e-9 };
}
// Capot moulé : paroi de 6 (pied à zb, arcades au-dessus des bras), congé de 16 vers le dessus plat (z = zHaut), rive d'un seul tenant (deltaRive : collerette percée de ses douze trous, raccordée
// à la paroi par un congé de 2, bourrelet des arcades), regard rond de r 40 au centre, bossages des anneaux (oeils) et du panneau de connecteurs (pan : point de la paroi, normale, cote).
function deltaCapot(D, oeils, pan, mat) {
  const B = DELTA_BLOC, e = B.paroi, R = B.conge, zH = B.zHaut, [z0, z1] = B.lip, V = B.rive;
  return new THREE.Mesh(geo('us|delta-capot|' + D.cle, () => {
    const u = new Usinage(), { L, a, plat } = deltaRive(D), nl = L.length, mix = (x, y, k) => x + (y - x) * k, fort = machineForte(), nh = fort ? 11 : 6, ni = fort ? 8 : 6, nb = fort ? 4 : 2, nc = fort ? 5 : 3, pos = [], nor = [], ix = [], H = rond(0, 0, 40, 48);
    // une colonne par station, du dessus intérieur au dessus extérieur en passant par la rive ; i0 et i1 : rangées du dessous et du dessus plats de la collerette
    let m = 0, i0 = 0, i1 = 0;
    L.forEach(E => { const col = [], mur = (d, z, nr, nz) => col.push([E.p[0] + d * E.n[0], E.p[1] + d * E.n[1], z, nr * E.n[0], nr * E.n[1], nz]), lev = mix(V.b, B.lev, E.k), r1 = mix(2.4, 1.2, E.k), r2 = 1.8, rf = mix(1.1, 1.95, E.k), ep = z1 - z0;
      const rive = (h, d) => { const o = a(E.s + h * E.m[0], d); col.push([...o.p, E.z + h * E.m[1]]); };
      for (let q = ni; q >= 0; q--) { const f = (1 - q / ni) * Math.PI / 2; mur(-R + (R - e) * Math.sin(f), zH - R + (R - e) * Math.cos(f), -Math.sin(f), -Math.cos(f)); }
      mur(-e, E.z + V.a * E.m[1], -1, 0);
      for (let q = 0; q <= 3; q++) { const f = q * Math.PI / 6; rive(1.2 - 1.2 * Math.sin(f), -e + 1.2 - 1.2 * Math.cos(f)); } i0 = col.length - 1;
      for (let q = 0; q <= nb; q++) { const f = q / nb * Math.PI / 2; rive(r1 - r1 * Math.cos(f), lev - r1 + r1 * Math.sin(f)); }
      for (let q = 0; q <= nc; q++) { const f = q / nc * Math.PI / 2; rive(ep - r2 + r2 * Math.sin(f), lev - r2 + r2 * Math.cos(f)); } i1 = col.length - 1;
      for (let q = 0; q <= nc; q++) { const f = q / nc * Math.PI / 2; rive(ep + rf - rf * Math.cos(f), rf - rf * Math.sin(f)); }
      mur(0, E.z + V.a * E.m[1], 1, 0);
      for (let q = 0; q <= nh; q++) { const f = q / nh * Math.PI / 2; mur(-R + R * Math.cos(f), zH - R + R * Math.sin(f), Math.cos(f), Math.sin(f)); }
      m = col.length; col.forEach(p => { pos.push(p[0], p[1], p[2]); nor.push(p.length > 3 ? p.slice(3) : null); }); });
    const T = [], tout = L.every(plat), creux = i => !tout && plat(L[i]) && plat(L[(i + 1) % nl]); for (let i = 0; i < nl; i++) { const j = (i + 1) % nl; for (let q = 0; q < m - 1; q++) { const A = i * m + q, C = j * m + q; T.push(A, C, C + 1, A, C + 1, A + 1); if (!(creux(i) && (q === i0 || q === i1))) ix.push(A, C, C + 1, A, C + 1, A + 1); } }
    const g = geoMaille(pos, T), N = g.attributes.normal.array; nor.forEach((v, i) => { if (v) { N[3 * i] = v[0]; N[3 * i + 1] = v[1]; N[3 * i + 2] = v[2]; } });
    // dessus et dessous plats de la collerette, percés
    const pt = q => i => [pos[3 * (i * m + q)], pos[3 * (i * m + q) + 1]], vis = D.vis.flat();
    L.forEach((_, i) => { if (!creux(i) || creux((i + nl - 1) % nl)) return; const I = [i]; for (let j = i; creux(j % nl); j++) I.push((j + 1) % nl);
      const bas = [...I.map(pt(i0 + 1)), ...I.slice().reverse().map(pt(i0))], haut = [...I.map(pt(i1)), ...I.slice().reverse().map(pt(i1 + 1))], T = vis.filter(([x, y]) => { let c = false; haut.forEach((p, k) => { const q = haut[(k || haut.length) - 1]; if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) c = !c; }); return c; });
      const [E, P] = [3.6, 3.3].map(r => T.map(([x, y]) => cercle(x, y, r, pansR(3.6, 14)))); u.face(haut, E, z1, 1).face(bas, E, z0, -1);
      P.forEach((p, k) => { const n = contourN(p); u.bande(E[k], z1, p, z1 - 0.3, n, Math.SQRT1_2, -1).bande(p, z0 + 0.3, p, z1 - 0.3, n, 0, -1).bande(p, z0 + 0.3, E[k], z0, n, -Math.SQRT1_2, -1); }); });
    const dedans = L.map(E => [E.p[0] - R * E.n[0], E.p[1] - R * E.n[1]]).filter((p, j, P) => { const q = P[(j || P.length) - 1]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; });
    u.face(dedans, [H], zH, 1).face(dedans, [H], zH - e, -1).bande(H, zH - e, H, zH, contourN(H), 0, -1);
    oeils.forEach(([x, y]) => u.repere([x, y, zH - 1]).plaque(rond(0, 0, 17, 32), 5, { arr: 2.5 }).conge(rond(0, 0, 17, 32), 1, 1.4)); u.repere();
    u.repere([pan.p[0] - 4.5 * pan.n[0], pan.p[1] - 4.5 * pan.n[1], pan.z], [...pan.n, 0], [-pan.n[1], pan.n[0], 0]).plaque(pxRR(104, 68, 8), 6.5, { arr: 2 });
    // la peau garde ses sommets partagés (cinq fois moins lourde), le reste suit ; triangles réduits à un segment (jambages) ôtés
    const n0 = pos.length / 3, d = (i, j) => Math.abs(pos[3 * i] - pos[3 * j]) + Math.abs(pos[3 * i + 1] - pos[3 * j + 1]) + Math.abs(pos[3 * i + 2] - pos[3 * j + 2]), I = []; for (let t = 0; t < ix.length; t += 3) if (d(ix[t], ix[t + 1]) > 1e-6 && d(ix[t + 1], ix[t + 2]) > 1e-6 && d(ix[t], ix[t + 2]) > 1e-6) I.push(ix[t], ix[t + 1], ix[t + 2]);
    for (let i = 0; i < u.p.length / 3; i++) I.push(n0 + i);
    const uv = []; for (let i = 0; i < n0; i++) uv.push(pos[3 * i], pos[3 * i + 1]); const c = geoTri(pos.concat(u.p), Array.from(N).concat(u.n), uv.concat(u.t)); c.setIndex(I); return c;
  }), mat);
}
// Petites pièces du Delta (étape 7) : visserie, joints et connecteurs, d'après le manuel du produit ABB IRB 360 [ABB-MAN] (3HAC030005-001 rév. AD). Le robot
// de l'atelier garde ses cotes (DELTA, DELTA_SITE) : on reprend la construction et la visserie réelles, pas les dimensions de l'IRB 360. Les vis gardent leurs
// tailles réelles (ISO 4762 : M6 tête Ø 10 × 6 ; vis à collerette M6 ; M12 hexagonale de 18 sur plats). Chaque valeur est dite lue sur le manuel ou DÉDUITE dans
// docs/INTERIEURS.md (« Delta : étape 7 »). Chaque groupe porte sa fiche (fi) et, s'il part seul dans la vue éclatée, userData.ex = [direction, distance, temps].
// Le bloc moteur + réducteur porte lui-même ses vis M10 de fixation, ses bouchons d'huile et les embases de ses connecteurs (organe bloc_abb).
// P : racine, groupe du capot G, bâti D (deltaBati), pivots, bras.
function piecesDelta(M, P) {
  const { root, G, D, pivs, m12, pan } = P, B = DELTA_BLOC, k = D.k, S = DELTA_SITE, cle = '|' + D.cle, zH = B.zHaut, dehors = [pan.n[0], pan.n[1], 0], lat = [-pan.n[1], pan.n[0], 0];
  const pose = (o, n, ex, coupe = 'pose') => { fi(o, n); if (ex) o.userData.ex = ex; if (coupe) o.userData.coupe = coupe; return o; }, grp = (parent, n, ex, coupe) => { const g = pose(new THREE.Group(), n, ex, coupe); parent.add(g); return g; };
  const bague = (u, ri, ro, z0, z1, n = 20) => u.tour([[ri, z0], [ro, z0], [ro, z1], [ri, z1]], { n });                        // rondelle, joint plat, bague : le long de z, dans le repère de pose
  // Vis à six pans extérieurs : embase Ø 2 r × h, six pans de s sur plats × kh, tige Ø d × L sous l'embase
  const hexv = (u, r, h, s, kh, d, L) => u.tige(d, L, 0.5).tour([[0, 0], [r, 0], [r, h, 0.4], [0, h]], { n: 20 }).six(s, kh, h);
  // ----- 1. Couvercle de la base [ABB-MAN] § 4.3.1, p. 164-166, fig. p. 165 -----
  // Douze vis à collerette M6 × 20 avec rondelle plastique et joint caoutchouc, serrées en deux tours (4 N·m) ; un joint torique creux (« hollow o-ring ») entre le couvercle
  // et la base. Le couvercle réel est un disque de Ø 700 ; celui de l'atelier suit les trois blocs et s'ouvre en arcade au-dessus des bras : sa collerette est en trois
  // tronçons, quatre vis par tronçon à égale distance, à 8 mm de la paroi ; le joint torique (section Ø 6, écrasé à 4,4 dans sa gorge) court sous chaque tronçon, à 16 mm (places DÉDUITES ;
  // rondelles et joints Ø 12, comme une rondelle M6 ISO 7089, de 1,2 : DÉDUITS de la figure à ± 2). Dans la vue éclatée les vis partent avant le capot.
  const z1 = B.lip[1], vis = D.vis.flat(), aux = (nom, mat, f) => usine(nom + cle + (Usinage.filets ? 'f' : ''), mat, u => vis.forEach(([x, y]) => { u.repere([x, y, z1]); f(u); }));
  grp(root, 'delta_vis_capot', [[0, 0, 1], 340, 0]).add(aux('delta-vis-capot', M.metal, u => { u.M.elements[14] += 2.4; hexv(u, 6.8, 1.4, 10, 4.6, 6, 20); }));
  grp(G, 'delta_joint_vis_capot').add(aux('delta-jv1', M.rubber, u => bague(u, 3.3, 6, 0, 1.2)), aux('delta-jv2', pxm('pom'), u => bague(u, 3.2, 6, 1.2, 2.4)));
  D.tron.forEach((ids, n) => root.add(pose(usine('delta-cordon|' + n + cle, M.rubber, u => {
    const A = deltaAbscisse(D.joint, ids), [, gp] = B.gorge, no = machineForte() ? 20 : 12, ovale = (s, f) => Array.from({ length: no }, (_, i) => { const a = i / no * 2 * Math.PI; return [...A.at(s, B.cordon + 3.3 * f * Math.cos(a)), z1 - 6 - gp / 2 + gp / 2 * f * Math.sin(a)]; });
    const ne = machineForte() ? 8 : 3, bout = Array.from({ length: ne }, (_, i) => { const a = (i + 0.3) / ne * Math.PI / 2; return [0.5 + 3 * (1 - Math.cos(a)), Math.sin(a)]; });
    u.boudin([...bout.map(([s, f]) => ovale(s, f)), ...A.S.filter(s => s > 4 && s < A.T - 4).map(s => ovale(s, 1)), ...bout.reverse().map(([s, f]) => ovale(A.T - s, f))]);
  }), 'delta_joint_creux')));
  // Regard du capot (DÉDUIT) : couvercle rond, joint plat, six vis M4 noyées. Trois anneaux de levage DIN 580 M10 (Ø 45 dehors, 25 dedans, 45 de haut, embase Ø 25) sur leurs bossages.
  const vt = polaire(47, [30, 90, 150, 210, 270, 330]);
  grp(G, 'delta_trappe').add(at(usine('delta-trappe', M.usin, u => u.plaque(rond(0, 0, 54, 64), 6, { c: 1.2, trous: vt.map(([x, y]) => ({ x, y, r: 2.2, R: 3.9, h: 4.4 })) })), 0, 0, zH + 1.2),
    at(usine('delta-trappe-joint', M.rubber, u => u.plaque(rond(0, 0, 53, 64), 1.2, { c: 0.2, trous: [{ x: 0, y: 0, r: 41, c: 0 }, ...vt.map(([x, y]) => ({ x, y, r: 2.4, c: 0 }))] })), 0, 0, zH), ...lotVis(M, 4, 0, vt.map(p => [...p, zH + 2.8])));
  grp(G, 'delta_anneau').add(...P.oeils.map(([x, y]) => at(usine('delta-anneau', M.metal, u => { u.tour([[0, 0], [12.5, 0], [12.5, 3, 1], [7.5, 7, 2], [6, 9], [0, 9]], { n: 28 }); u.ajoute(new THREE.TorusGeometry(17.5, 5, machineForte() ? 32 : 12, machineForte() ? 84 : 36).rotateX(Math.PI / 2).translate(0, 0, 22.5)); }), x, y, zH + 4)));
  // ----- 2. Fixation du robot [ABB-MAN] § 2.4.5, p. 62-65, fig. p. 64 : vis M12, rondelle d'étanchéité caoutchouc / métal, 70 N·m, à travers une platine de 20 mm -----
  // Le robot réel pend à trois vis M12 (cercle de R 370), qui traversent la platine du cadre du client (« 20 +5/0 ») et se vissent dans trois bossages de sa base. L'atelier le tient par une
  // seule patte, appuyée contre la poutre basse du portique, dont le dessus est 20 mm au-dessus de la patte : on y pose deux platines (DÉDUIT : 20 mm, comme la cote du manuel ; 100 × 43), soudées à la
  // poutre, de part et d'autre du câble de la baie qui monte le long d'elle. Une vis M12 × 50 traverse chacune et se visse dans la patte (27 de prise). La rondelle de montage et le joint de la fig. p. 64
  // tomberaient entre la platine et la patte, sans jeu : non dessinés.
  const BX = S.boxes[3], tab = S.carter.tab, y1 = Math.max(...tab.map(c => c[1] + c[2])), z0 = S.carter.z1, zb1 = BX[5], lp = y1 - 12;
  m12.forEach(([x, y]) => root.add(pose(at(usine('delta-platine|' + [lp, zb1 - z0], M.usin, u => u.plaque(coinsRonds([[-50, -lp / 2], [50, -lp / 2], [50, lp / 2], [-50, lp / 2]], [0, 6, 6, 0]), zb1 - z0, { c: 1.2, trous: [{ x: 0, y: 0, r: 6.75, c: 0.8, n: 28 }] })), x, y, z0), 'delta_platine_cadre')));
  const sur = (nom, mat, f) => usine(nom + '|' + m12 + (Usinage.filets ? 'f' : ''), mat, u => m12.forEach(([x, y]) => { u.repere([x, y, zb1]); f(u); }));
  grp(root, 'delta_vis_m12', [[0, 0, 1], 170, 0]).add(sur('delta-m12', M.metal, u => { bague(u, 6.5, 12, 1, 2.4, 28); u.M.elements[14] += 2.4; hexv(u, 9, 0.6, 18, 6.9, 12, 50); }), sur('delta-m12-joint', M.rubber, u => bague(u, 6.5, 12, 0, 1, 28)));
  // ----- 3. Boîtier de jonction (aluminium moulé, DÉDUIT) : couvercle vissé, trois presse-étoupe M16 (puissance) et trois M12 (codeurs) dessus, sortie du câble de la baie sur le côté -----
  const J = [-40, 0, 80], fins = [[-12, 0], [-52, 22], [-52, -22]], finc = [[-12, -22], [-31.5, 21], [-31.5, -21]], fz = 114, sortie = [-80, -20, 97], bx = grp(root, 'boitier_jonction', null, null);
  bx.add(usine('delta-boitier', M.accent, u => { const q = [[-34, -29], [34, -29], [34, 29], [-34, 29]].map(([x, y]) => ({ x: J[0] + x, y, r: 2.2, R: 3.8, h: 4 })), P = pxRR(80, 70, 6).map(([x, y]) => [x + J[0], y]);
    u.plaque(P, 27.4, { z: 80, c: 1.2 }).plaque(P, 6, { z: 108, c: 1.2, trous: [...q, ...fins.map(([x, y]) => ({ x, y, r: 5.6 })), ...finc.map(([x, y]) => ({ x, y, r: 2.6 }))] }); }), ...lotVis(M, 4, 0, [[-74, -29], [-6, -29], [-6, 29], [-74, 29]].map(p => [...p, 110])));
  fins.forEach(([x, y]) => bx.add(fi(at(presseEtoupe2R(M, 16, 5), x, y, fz), 'presse_etoupe'))); finc.forEach(([x, y]) => bx.add(fi(at(presseEtoupe2R(M, 12, 2), x, y, fz), 'presse_etoupe')));
  bx.add(fi(usine('delta-pe-baie', M.metal, u => u.repere(sortie, [-1, 0, 0]).plaque(cercle(0, 0, 15.6, 6), 6, { c: 0.8, trous: [{ x: 0, y: 0, r: 9.4, n: 24 }] }).tour([[9.4, 6], [12.6, 6], [12.6, 8], [9.4, 8]], { n: 24 }).plaque(cercle(0, 0, 15.6, 6), 9, { z: 8, c: 0.8, trous: [{ x: 0, y: 0, r: 9.4, n: 24 }] })
    .tour([[9.4, 17], [12.8, 17], [12.8, 21, 3], [10.6, 26, 1.4], [9.15, 26], [9.15, 24], [9.4, 24]], { n: 24 })), 'presse_etoupe'));
  // Panneau de connecteurs du capot, à l'arrière ([ABB-MAN] fig. p. 176, xx0700000595 : R1.MP, prise du client, vide et air comprimé sur une platine à quatre vis ; tailles et places DÉDUITES) : embase et
  // prise à écrou du câble de la baie, prise SMB bouchonnée, deux raccords d'air bouchonnés
  const sp = (y, z, d) => [pan.p[0] + d * dehors[0] + y * lat[0], pan.p[1] + d * dehors[1] + y * lat[1], z], zp = pan.z, pb = [-24, zp - 6], ps = [24, zp - 6], pa = [[14, zp + 19], [36, zp + 19]], coins = [-1, 1].flatMap(a => [-1, 1].map(b => [a * 43, zp + b * 25])), pn = grp(G, 'delta_panneau');
  const dans = (u, [y, z], d) => u.repere(sp(y, z, d), dehors, lat);
  // Embase et prise du câble de la baie : entières dans l'écorché, où la coupe enlève le panneau qui les porte ; sinon le câble finirait dans le vide
  const prise = usine('delta-prise-baie' + cle, M.anod, u => { deltaMol(dans(u, pb, 5).plaque(pxRR(40, 34, 3), 2.5, { c: 0.4 }).tour([[0, 2.5], [17, 2.5], [17, 6], [18.5, 6], [18.5, 22, 1.2], [15, 24], [14, 34, 2], [10.5, 40, 1], [9.1, 40], [9.1, 34], [0, 34]], { n: 36 }), 18.5, 8, 11); dans(u, pb, -6).tour([[9.15, -13], [12, -13, 1.2], [12, -1.9], [11, -1.9], [11, 11], [0, 11], [0, -1.9], [9.15, -1.9]], { n: 32 }); });      // son corps traverse le panneau
  prise.userData.coupe = 'entier'; grp(G, 'cable', null, null).add(prise);
  pn.add(usine('delta-panneau' + cle, M.usin, u => dans(u, [0, zp], 2).plaque(pxRR(98, 62, 5), 3, { c: 0.5, trous: coins.map(([y, z]) => ({ x: y, y: z - zp, r: 2.7 })) })), ...lotVis(M, 5, 0, coins.map(([y, z]) => sp(y, z, 5)), dehors),
    usine('delta-connecteurs' + cle, M.anod, u => deltaMol(dans(u, ps, 5).plaque(pxRR(28, 28, 3), 2.5, { c: 0.4 }).tour([[0, 2.5], [12, 2.5], [12, 5], [13, 5], [13, 15, 1.5], [0, 15]], { n: 32 }), 13, 6, 6.5, 36)),
    usine('delta-raccords' + cle, M.laiton, u => pa.forEach(c => dans(u, c, 5).plaque(cercle(0, 0, 7.6, 6), 5, { c: 0.5 }).tour([[0, 5], [5.5, 5], [5.5, 13, 0.8], [0, 13]], { n: 20 }))));
  // Câble de la baie : du boîtier au dos du panneau sous le capot (sous le moteur 3, à z ≤ 102), puis de la prise au portique, posé sur la patte
  const a = sp(pb[0], pb[1], -8), X = f => sortie[0] + f * (a[0] - sortie[0]), Y = f => sortie[1] + f * (a[1] - sortie[1]);
  root.add(tube([[sortie[0] - 2, sortie[1], 97], [sortie[0] - 15, sortie[1], 97], [sortie[0] - 30, sortie[1], 97], [X(0.36), -26, 94.5], [X(0.52), -31, 93], sp(pb[0] - 3, pb[1] - 7, -38), sp(pb[0], pb[1], -20), sp(pb[0], pb[1], -13), a], 9, M.cable, 36));
  if (P.seul) grp(root, 'cable', null, null).add(r2Rep(boutCable(M, 9), a, dehors, lat), r2Rep(boutCable(M, 9), sp(pb[0], pb[1], 39.5), dehors.map(x => -x), lat));      // ses deux bouts au panneau, que le capot découvre dans la vue éclatée
  const b = sp(pb[0], pb[1], 39.5), xm = Math.min(b[0] - 60, -470);
  root.add(tube([b, sp(pb[0], pb[1], 54), [(b[0] + xm) / 2 - 8, b[1] * 0.7, 96], [xm, b[1] * 0.3, 90.5], [-552, 0, 89.4], [-580, 0, 94], [-604, 0, 110], [-619, 0, 138], [-624, 0, 172], [-624, 0, 234]], 9, M.cable, 44));      // posé sur la patte entre ses deux platines, puis montant jusqu'à la prise du portique (PORTIQUE_PRISE)
  // Il finit par sa fiche, vissée sous l'embase du portique (cellule.js) : écrou moleté, corps et garniture, contacts en retrait (DÉDUITE, même taille que la prise du panneau)
  grp(root, 'cable', null, null).add(usine('delta-fiche-baie', M.anod, u => deltaMol(u.repere([-624, 0, 224]).tour([[9.1, 0], [10.5, 0], [14, 6, 2], [15, 16], [15, 24], [17, 24, 0.5], [17, 26], [16.4, 26.4], [16.4, 27.6], [17, 28], [17, 38, 0.8], [14.2, 38, 0.4], [14.2, 30], [9.1, 30]], { n: 40 }), 17, 28.8, 8, 44)),
    usine('delta-fiche-isolant', M.rubber, u => u.repere([-624, 0, 224]).tour([[0, 28], [14.1, 28], [14.1, 34, 0.3], [0, 34]], { n: 32 })),
    usine('delta-fiche-contacts', M.laiton, u => polaire(8.5, [0, 60, 120, 180, 240, 300]).concat([[0, 0]]).forEach(([x, y]) => u.repere([-624 + x, y, 258]).tour([[0, -1], [1.3, -1], [1.3, 2.6, 0.6], [0, 2.6]], { n: 12 }))));
  // ----- 4. Connecteurs des moteurs R3.MPi (puissance) et R3.FBi (codeur), [ABB-MAN] § 4.3.10, p. 195-197 (« Disconnect the motor connectors, R3.FB1-3 and R3.MP1-3 ») et fig. p. 225 -----
  // La fig. p. 225 les montre au bout du faisceau, sans cote : une prise de puissance à capot rectangulaire et levier, une petite prise de codeur à capot plat (type D-sub), chacune avec sa gaine.
  // Formes et cotes DÉDUITES (capot de puissance 38 × 24 × 20, capot du codeur 30 × 16 × 14), creuses : elles coiffent les corps des embases du bloc (28 × 16 × 6 et 17 × 8 × 7), sur le dessus de son
  // bloc arrière (x du bloc = 199,25 + 3, z du bloc = 306 ; y du bloc = +16 pour la puissance, −16 pour le codeur, soit x du pivot = ∓16 après le roulis de 90°). Les prises sont sur le faisceau, dans
  // un repère jumeau du pivot posé sur root et mis à l'échelle du bloc : quand le moteur s'écarte, dans la vue éclatée, les connecteurs sont débranchés. Les câbles vont, sous le capot, au boîtier.
  const zc = 202.25, tC = 20 - 166, xm0 = -16, xf = 16;
  pivs.forEach((piv, i) => {
    const W = (x, t, z) => [...D.W(i, x * k, 20 + (t - 20) * k), z * k], hf = new THREE.Group(); hf.position.copy(piv.position); hf.quaternion.copy(piv.quaternion); root.add(hf);
    const hs = at(new THREE.Group(), 0, 20 * (1 - k), 0); hs.scale.setScalar(k); hf.add(hs);              // repère du pivot à l'échelle du bloc, autour de la face de sa bride (t = 20)
    grp(hs, 'delta_prise_puissance', null, null).add(usine('delta-mp', M.gaineG, u => { u.repere([xm0, tC, zc]); if (!machineForte()) return u.plaque(pxRR(24, 38, 2.5), 20, { arr: 1.5, poches: [{ P: pxRR(16.8, 28.8, 1.7), h: 6.6, bas: true }] });
          // de près : capot en deux demi-coques, joint en creux, nervures de prise aux deux bouts, collerette du manchon (DÉDUIT)
          u.plaque(pxRR(24, 38, 2.5), 13, { arr: 0.7, poches: [{ P: pxRR(16.8, 28.8, 1.7), h: 6.6, bas: true }] }).plaque(pxRR(23, 37, 2), 1.4, { z: 12.8, c: 0 }).plaque(pxRR(24, 38, 2.5), 6.2, { z: 13.8, arr: 1.5 }).plaque(cercle(0, 0, 10.4, 48), 1.6, { z: 19.6, arr: 0.6 }); [-1, 1].forEach(s => { for (let k = 0; k < 5; k++) u.repere([xm0 - 6.4 + 3.2 * k, tC + s * 18.8, zc + 14.8]).plaque(pxRR(1.3, 1.5, 0.5), 3.8, { arr: 0.4 }); }); }),
      usine('delta-mp-levier', M.metal, u => { if (machineForte()) [-1, 1].forEach(s => u.repere([xm0, tC + s * 14.6, zc + 19.8]).vis(3)); [-1, 1].forEach(s => u.repere([xm0, tC + s * 19.1, zc + 9], [0, s, 0], [1, 0, 0]).plaque(coinsRonds([[-4, -3.5], [14.5, -3.5], [14.5, 3.5], [-4, 3.5]], 3), 1.4, { c: 0.3 })); u.repere([xm0 + 12.9, tC, zc + 9], [1, 0, 0], [0, 1, 0]).plaque(pxRR(41, 7, 1), 1.6, { c: 0.3 }); }),
      usine('delta-mp-manchon', M.cable, u => u.repere([xm0, tC, zc + 20]).tour([[0, 0], [9, 0], [8.4, 2, 0.6], ...deltaGorges(8.3, 2.6, 6.2, 11.4, 5), [5.6, 13.8, 0.4], [0, 13.8]], { n: 20 })));
    grp(hs, 'delta_prise_codeur', null, null).add(usine('delta-fb', M.gaineG, u => { u.repere([xf, tC, zc]).plaque(pxRR(16, 30, 1.5), 14, { arr: 1.2, poches: [{ P: pxRR(8.8, 17.8, 1.7), h: 7.4, bas: true }] }); if (machineForte()) [-1, 1].forEach(s => { for (let k = 0; k < 4; k++) u.repere([xf + s * 8, tC, zc + 3 + 2.4 * k], [s, 0, 0], [0, 1, 0]).plaque(pxRR(18, 1.1, 0.5), 0.6, { arr: 0.25 }); }); }),
      usine('delta-fb-vis', M.metal, u => [-1, 1].forEach(s => u.repere([xf, tC + s * 11.4, zc + 14]).tour([[0, 0], [2.6, 0], [2.6, 4.5, 0.5], [0, 4.5]], { n: 14 }))),
      usine('delta-fb-manchon', M.cable, u => u.repere([xf, tC, zc + 14]).tour([[0, 0], [4.8, 0], [4.4, 1.5, 0.4], ...deltaGorges(4.3, 2, 3, 8.6, 5), [2.6, 10.6, 0.3], [0, 10.6]], { n: 16 })));
    // câbles : montent au-dessus du moteur (z ≈ 248 à k = 1), passent vers l'intérieur, redescendent droit dans leur presse-étoupe
    // (courbes de Bézier : rayon 16 pour la puissance φ 10 et pour le codeur φ 4, en sortant de la prise penchées de 9° ; à peu près ce que laisse le dessous du capot)
    const descend = (a, [fx, fy], r, l1, l2) => { const h = r > 3 ? 26 : 20, b = [fx, fy, fz + h + 2], q = [b[0] - a[0], b[1] - a[1]], o = 0.15 / Math.hypot(...q); root.add(tube([...courbeCable(a, [q[0] * o * l1, q[1] * o * l1, l1], b, [-q[0] * o * l2, -q[1] * o * l2, l2], 14), [fx, fy, fz + h - 8], [fx, fy, fz + 2]], r, M.cable, machineForte() ? 90 : 44, SERRE)); };
    descend(W(xm0, tC, zc + 33), fins[i], 5, 55, 60);
    descend(W(xf, tC, zc + 24), finc[i], 2, 65, 60);
  });
}
// Carte de mesure des codeurs, de près (machine forte) : circuit 72 × 58 × 1,6 vissé sur quatre entretoises, z = 0 au dos du circuit. Deux microcontrôleurs à pattes, trois circuits de ligne, quartz, condensateurs,
// composants de surface, deux connecteurs à broches et la pile dans ses colliers. Implantation et tracés DÉDUITS : ABB ne publie que la fonction et la pile de sa carte (DSQC 633A, [ABB-MAN] § 3.4.1).
function deltaCarte(M, pcb) {
  const g = new THREE.Group(), zt = 1.6, vis4 = [[-32, -25], [32, -25], [-32, 25], [32, 25]]; let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
  const QFP = [[-14, -10, 10, 16], [4, -14, 7, 12]], SO = [[17, -20, 9.9, 8], [17, -11, 9.9, 8], [17, -2, 9.9, 8], [-28, -19, 4.9, 4], [-28, -8, 4.9, 4]], CO = [[14, 20, 26, 9], [30.5, -8, 8, 24]], AL = [[-1, 4], [7, 4]];      // [x, y, côté, pattes par côté]…
  const pris = [...QFP.map(([x, y, c]) => [x, y, c + 4.5, c + 4.5]), ...SO.map(([x, y, l]) => [x, y, l + 1.5, 8]), ...CO.map(([x, y, w, h]) => [x, y, w + 2, h + 2]), ...AL.map(([x, y]) => [x, y, 8, 8]), [-14, 3, 13, 6.5], [-20, 18, 29, 15.5], [-2.5, 20, 6.5, 10], [-1, -26, 22, 4], ...vis4.map(([x, y]) => [x, y, 8, 8])], CMS = [];      // le reste : zones déjà prises (centre, largeur, hauteur)
  for (let k = 0; k < 900 && CMS.length < 46; k++) { const x = Math.round((r() - 0.5) * 66), y = Math.round((r() - 0.5) * 52), a = r() < 0.5 ? 1 : 0; if (pris.some(([X, Y, w, h]) => Math.abs(x - X) < w / 2 + 1.4 && Math.abs(y - Y) < h / 2 + 1.4)) continue; pris.push([x, y, 2.6, 2.6]); CMS.push([x, y, a, r() < 0.55]); }
  const pav = (u, x, y, z, w, h, t, c = 0) => u.repere([x, y, z]).plaque([[w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]], t, { c });
  const pattes = []; QFP.forEach(([x, y, c, n]) => { for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 0.55, e = c / 2 + 0.6; pattes.push([x + t, y + e, 0.24, 1.2, 0], [x + t, y - e, 0.24, 1.2, 0], [x + e, y + t, 1.2, 0.24, 1], [x - e, y + t, 1.2, 0.24, 1]); } });
  SO.forEach(([x, y, l, n]) => { for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 1.27; [-1, 1].forEach(s => pattes.push([x + t, y + s * 2.55, 0.42, 1.2, 0])); } });
  const dessin = c => {
    c.scale(20, 20); c.translate(36, 29); c.scale(1, -1); c.fillStyle = '#0F4A33'; c.fillRect(-36, -29, 72, 58); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#17603F';
    const via = (x, y, R) => { c.fillStyle = '#B9BDB4'; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.fillStyle = '#12201A'; c.beginPath(); c.arc(x, y, R * 0.45, 0, 7); c.fill(); };
    const bouts = []; pattes.forEach(([x, y, w, h], i) => { if (i % 3 === 2) return; const o = w > h ? [Math.sign(x + 14 * (x < -8 ? 1 : 0) - (x >= -8 && x < 12 ? 4 : x >= 12 ? 17 : 0)) || 1, 0] : [0, Math.sign(r() - 0.5) || 1], l = 1.5 + 3 * r(), d = 1 + 6 * r(), s = r() < 0.5 ? 1 : -1; c.lineWidth = w > 0.3 && h > 0.3 ? 0.26 : 0.17; c.beginPath(); c.moveTo(x, y);
      const X = x + o[0] * l, Y = y + o[1] * l, X2 = X + (o[0] ? o[0] * d : s * d), Y2 = Y + (o[1] ? o[1] * d : s * d); c.lineTo(X, Y); c.lineTo(X2, Y2); c.stroke(); bouts.push([X2, Y2]); });
    for (let k = 0; k < 26; k++) { const x = -34 + 68 * r(), y = -27 + 54 * r(), l = 5 + 22 * r(), h = r() < 0.5; for (let j = 0; j < 4; j++) { c.lineWidth = 0.2; c.beginPath(); c.moveTo(x + (h ? 0 : j * 0.5), y + (h ? j * 0.5 : 0)); c.lineTo(x + (h ? l : j * 0.5), y + (h ? j * 0.5 : l)); c.stroke(); } }
    bouts.forEach(([x, y], i) => { if (i % 2 && (y > -24 || Math.abs(x) > 13)) via(x, y, 0.32); }); vis4.forEach(([x, y]) => via(x, y, 3.4));
    c.fillStyle = '#C6CAC4'; pattes.forEach(([x, y, w, h]) => c.fillRect(x - w / 2 - 0.05, y - h / 2 - 0.12, w + 0.1, h + 0.24)); CMS.forEach(([x, y, a]) => [-1, 1].forEach(s => a ? c.fillRect(x - 0.75, y + s * 1.05 - 0.55, 1.5, 1.1) : c.fillRect(x + s * 1.05 - 0.55, y - 0.75, 1.1, 1.5)));
    c.strokeStyle = c.fillStyle = '#E3E7E2'; c.lineWidth = 0.14; [...QFP.map(([x, y, w]) => [x, y, w + 3.6, w + 3.6]), ...SO.map(([x, y, l]) => [x, y, l + 0.8, 7]), ...CO, [-20, 18, 28, 15], [-14, 3, 12.6, 5.8]].forEach(([x, y, w, h]) => c.strokeRect(x - w / 2 - 0.3, y - h / 2 - 0.3, w + 0.6, h + 0.6)); AL.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 3.9, 0, 7); c.stroke(); });
    const mot = (t, x, y, h) => { c.save(); c.translate(x, y); c.scale(1, -1); c.font = h + 'px sans-serif'; c.fillText(t, 0, 0); c.restore(); };
    CMS.forEach(([x, y, a, cap], i) => mot((cap ? 'C' : 'R') + (i + 1), x + (a ? 0.95 : -0.9), y + (a ? -0.3 : 0.95), 0.95)); QFP.forEach(([x, y, w], i) => mot('U' + (i + 1), x - w / 2 - 1.6, y + w / 2 + 2.4, 1.3)); SO.forEach(([x, y, l], i) => mot('U' + (i + 3), x - l / 2, y + 4, 1.2)); mot('J1', 2, 26, 1.4); mot('J2', 25, 5.2, 1.4); mot('BT1', -34, 9, 1.4); mot('AC-SMB3  REV C', -10, -26.6, 1.9);
  };
  const boite = (u, x, y, w, h, t, z = zt) => pav(u, x, y, z, w, h, t, 0.18);
  g.add(usine('delta-carte', pcb, u => u.plaque(pxRR(72, 58, 0.4), zt, { c: 0.08, trous: vis4.map(([x, y]) => ({ x, y, r: 1.6, c: 0.05 })) })), pxPlan(71.7, 57.7, pxTexMat('delta-carte', 1440, 1160, dessin, { roughness: 0.42, metalness: 0 }), 0, 0, zt + 0.03),
    usine('delta-carte-noir', pxm('abs'), u => { QFP.forEach(([x, y, c]) => boite(u, x, y, c, c, 1.4, zt + 0.12)); SO.forEach(([x, y, l]) => boite(u, x, y, l, 3.9, 1.5, zt + 0.12)); CMS.forEach(([x, y, a, cap]) => { if (!cap) boite(u, x, y, a ? 1.2 : 1.3, a ? 1.3 : 1.2, 0.5); });
      CO.forEach(([x, y, w, h]) => u.repere([x, y, zt]).plaque(pxRR(w, h, 0.6), 8, { c: 0.3, poches: [{ P: pxRR(w - 2.2, h - 2.2, 0.4), h: 6.6 }] })); AL.forEach(([x, y]) => boite(u, x, y, 6.6, 6.6, 1)); [-29, -11].forEach(x => u.repere([x, 18, zt + 7.3], [1, 0, 0]).tour([[7.05, 0], [7.9, 0, 0.3], [7.9, 2.4, 0.3], [7.05, 2.4]], { n: 40 })); }),
    usine('delta-carte-etain', pxm('tin'), u => { pattes.forEach(([x, y, w, h, s]) => { const e = 0.5, X = QFP.concat(SO).reduce((b, p) => Math.hypot(p[0] - x, p[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? p : b), sx = s ? Math.sign(x - X[0]) : 0, sy = s ? 0 : Math.sign(y - X[1]); pav(u, x + sx * 0.25, y + sy * 0.25, zt + 0.04, s ? w - e : w, s ? h : h - e, 0.15); pav(u, x - sx * 0.35, y - sy * 0.35, zt + 0.04, s ? 0.2 : w, s ? h : 0.2, 0.85); pav(u, x - sx * 0.55, y - sy * 0.55, zt + 0.75, s ? 0.5 : w, s ? h : 0.5, 0.15); });
      CMS.forEach(([x, y, a]) => [-1, 1].forEach(s => boite(u, x + (a ? 0 : s * 0.8), y + (a ? s * 0.8 : 0), a ? 1.26 : 0.42, a ? 0.42 : 1.26, 0.58))); u.repere([-14, 3, zt]).plaque(pxRR(11.4, 4.7, 2.3), 3.6, { arr: 0.5 }); AL.forEach(([x, y]) => u.repere([x, y, zt + 1]).tour([[0, 0], [3.15, 0], [3.15, 5.2, 0.5], [0, 5.2]], { n: 32 }));
      vis4.forEach(([x, y]) => u.repere([x, y, -7]).plaque(cercle(0, 0, 3.1, 6), 7, { c: 0.2 })); }),
    usine('delta-carte-clair', pxm('pom'), u => { CMS.forEach(([x, y, a, cap]) => { if (cap) boite(u, x, y, a ? 1.2 : 1.3, a ? 1.3 : 1.2, 0.7); }); u.repere([-2.5, 20, zt]).plaque(pxRR(5, 7.4, 0.5), 5.6, { c: 0.3 }); }),
    usine('delta-carte-broches', M.laiton || M.metal, u => CO.forEach(([x, y, w, h]) => { const n = Math.floor((Math.max(w, h) - 4) / 2.54); for (let i = 0; i < n; i++) [-1, 1].forEach(s => { const t = (i - (n - 1) / 2) * 2.54; pav(u, w > h ? x + t : x + s * 1.27, w > h ? y + s * 1.27 : y + t, zt + 1, 0.64, 0.64, 5.4, 0.12); }); })),
    usine('delta-carte-pile', M.pile || M.accent, u => u.repere([-33, 18, zt + 7.3], [1, 0, 0]).tour([[0, 0], [5.4, 0], [7, 0.4, 0.9], [7, 25.6, 0.9], [5.4, 26], [0, 26]], { n: 44 })),
    tube([[-7.2, 19.4, zt + 9], [-5.4, 19.6, zt + 9.4], [-3.6, 19.2, zt + 8], [-3.2, 19, zt + 5]], 0.55, pxm('silR'), 24), tube([[-7.2, 17, zt + 7.4], [-5, 17.6, zt + 8.2], [-3, 20, zt + 8.6], [-2, 21.2, zt + 5]], 0.55, pxm('rubber'), 24), ...lotVis(M, 3, 0, vis4.map(p => [...p, zt])));
  return g;
}
// Moletage droit d'un écrou de connecteur, de près seulement : n côtes à sommet plat sur un anneau de rayon r et de longueur L, à partir de z
const deltaMol = (u, r, z, L, n = 48) => machineForte() ? u.plaque(contourMolete(r + 0.05, r + 0.5, n), L, { z, c: 0.35 }) : u;
// Gorges d'un manchon souple, de près seulement : n bourrelets de (r0, z0) à (r1, z1), sur une machine forte ; ailleurs, le cône lisse (r1, z1)
const deltaGorges = (r0, z0, r1, z1, n) => machineForte() ? Array.from({ length: n }, (_, k) => [[0.08, 0], [0.52, 0], [0.6, 0.55], [0.94, 0.55]].map(([q, e]) => { const f = (k + q) / n; return [r0 + (r1 - r0) * f - e, z0 + (z1 - z0) * f, 0.15]; })).flat() : [[r1, z1]];
// Tissu de carbone sergé 2×2 des bras supérieurs du Delta ([ABB-MAN] p. 254 : « Upper arms, tube bars : carbon fiber »). Dessiné à l'exécution, sans fichier embarqué : une tuile de 16 × 16
// mèches (16 px chacune). Une mèche mesure 2,8 mm (tissu 3K courant, DÉDUIT) : la tuile fait 44,8 mm, et le sergé (période de quatre mèches) se raccorde exactement d'une tuile à l'autre,
// donc sans couture ; les UV d'un longeron extrudé sont en mm, d'où repeat = 1 / 44,8. Contraste faible : la chaîne (le long de u) passe dessus deux mèches sur quatre et brille un peu
// plus que la trame, ce qui dessine la diagonale du sergé ; chaque mèche est ombrée en travers (dos arrondi) et s'assombrit là où elle plonge sous sa voisine.
function carbonTissuTex() {
  const N = 16, C = 16, mm = 2.8, c = document.createElement('canvas'); c.width = c.height = N * C; const x = c.getContext('2d');
  x.fillStyle = '#0A0B0D'; x.fillRect(0, 0, N * C, N * C);                                                    // résine entre les mèches
  let r = 13; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const dessus = (i, j) => (((i - j) % 4) + 4) % 4 < 2;                                                           // sergé 2/2 : vrai si la chaîne passe dessus dans la case (i, j)
  const gris = l => `rgb(${l | 0},${(l + 1) | 0},${(l + 4) | 0})`;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ch = dessus(i, j), x0 = i * C, y0 = j * C, g = 0.6, base = (ch ? 40 : 30) + (rnd() - 0.5) * 5;
    const gr = ch ? x.createLinearGradient(0, y0, 0, y0 + C) : x.createLinearGradient(x0, 0, x0 + C, 0);      // ombre en travers de la mèche
    gr.addColorStop(0, gris(base * 0.62)); gr.addColorStop(0.5, gris(base * 1.08)); gr.addColorStop(1, gris(base * 0.66));
    x.fillStyle = gr; x.fillRect(x0 + (ch ? 0 : g), y0 + (ch ? g : 0), C - (ch ? 0 : 2 * g), C - (ch ? 2 * g : 0));
    // là où la mèche passe sous sa voisine (bout de case suivi d'une case où l'autre sens passe dessus) : ombre portée sur quatre pixels
    const fin = (ch ? dessus((i + 1) % N, j) : !dessus(i, (j + 1) % N)) ? 0 : 1, deb = (ch ? dessus((i + N - 1) % N, j) : !dessus(i, (j + N - 1) % N)) ? 0 : 1;
    [[fin, 1], [deb, 0]].forEach(([on, bout]) => { if (!on) return;
      const a = ch ? (bout ? x0 + C : x0) : (bout ? y0 + C : y0), d = bout ? -4 : 4, o = x.createLinearGradient(ch ? a : 0, ch ? 0 : a, ch ? a + d : 0, ch ? 0 : a + d);
      o.addColorStop(0, 'rgba(6,7,9,0.5)'); o.addColorStop(1, 'rgba(6,7,9,0)'); x.fillStyle = o;
      if (ch) x.fillRect(bout ? x0 + C - 4 : x0, y0, 4, C); else x.fillRect(x0, bout ? y0 + C - 4 : y0, C, 4); });
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (N * mm), 1 / (N * mm)); t.encoding = THREE.sRGBEncoding; t.anisotropy = T.qs ? T.qs.screwAniso : 8; return t;
}
// Section ovale d'un bras : demi-hauteur h (z), demi-épaisseur w (y), coins de rayon r ; x : abscisse, ou fonction de z
const deltaOvale = (x, h, w, r) => coinsRonds([[w, -h], [w, h], [-w, h], [-w, -h]], r, machineForte() ? 14 : 5).map(([y, z]) => [typeof x === 'function' ? x(z) : x, y, z]);
// Bras supérieur ([ABB-MAN] p. 254 : « Upper arms : carbon fiber » ; fig. p. 110 et 176 : tube de carbone fuselé, tête de coude, axe à deux billes ; assemblage collé et cotes DÉDUITS).
// Trois pièces dans l'enveloppe contrôlée par DELTA.poseContacts (S.hub, S.arm, S.bar) : le moyeu et la tête de coude en aluminium, et le tube de carbone (paroi de 2,6) collé sur
// leurs tenons creux. Sous le coude, la tête est dégagée : quand l'avant-bras se replie contre le bras (14° au moins entre eux à θ = −40°), le ressort de ses rotules passe dessous.
function deltaBras(M, L) {
  const S = DELTA_SITE, H = x => S.arm.r0 + (S.arm.r1 - S.arm.r0) * x / L, x0 = 56, x1 = L - 53, lt = Math.min(26, (L - 109) / 2 - 1), vis = polaire(24, [30, 90, 150, 210, 270, 330]), n = 'delta-bras|' + L;
  const sec = (x, dh, w, r) => deltaOvale(x, H(x) - dh, w, r), tenon = (u, x, s, col) => { const o = X => sec(X, 3.45, 11.55, 9.3), i = X => sec(X, 7.5, 7.5, 5.2), a = col ? x : x + s * 0.02; (col ? u.couronne(col, o(x), [s, 0, 0]) : u.disque(o(a), [-s, 0, 0])).peau([o(a), o(x + s * lt)]).couronne(o(x + s * lt), i(x + s * lt), [s, 0, 0]).peau([i(x + s * lt), i(x + s * 0.3)], { dedans: true }).disque(i(x + s * 0.3), [s, 0, 0]); };
  // moyeu : Ø 64 × 40, six vis M6 sur Ø 48 au fond d'un lamage fermé par le cache, puis la patte qui reçoit le tube
  const moyeu = fi(usine(n + 'm', M.usin, u => {
    u.repere([0, 20, 0], [0, -1, 0], [1, 0, 0]).plaque(rond(0, 0, S.hub.r, 72), S.hub.h, { arr: 1.2, poches: [{ P: rond(0, 0, 30, 72), h: 11, f: 0.8, c: 0.3, dans: [rond(0, 0, 11, 32), ...vis.map(([x, y]) => rond(x, y, 3.3, 16))] }] }).repere();
    const fin = A => A.flatMap((p, i) => { const q = A[(i + 1) % A.length], n = Math.abs(q[2] - p[2]) > 12 ? machineForte() ? 16 : 8 : 1; return Array.from({ length: n }, (_, j) => p.map((c, k) => c + (q[k] - c) * j / n)); });      // côtés droits redivisés : le dos suit le rond du moyeu
    const b0 = sec(x0 - 0.8, 0, 15, 11), b = fin(b0), a = fin(sec(24, 0.2, 15, 11)).map(p => [Math.sqrt(32.02 ** 2 - p[2] * p[2]), p[1], p[2]]); const e = sec(x0, 0.8, 14.2, 10.2), m = a.length;
    for (let k = 0; k < m / 2 - 1; k++) { const L = [a[k], a[k + 1], a[m - 2 - k], a[m - 1 - k]], v = [-1, 0, 0]; u.tri(L[0], L[1], L[2], v, v, v); u.tri(L[0], L[2], L[3], v, v, v); }      // dos du raccord, contre le moyeu : deux solides posés l'un sur l'autre, sans se recouvrir, et l'écorché les coupe net
    u.peau([a, b]).peau([b0, e]); tenon(u, x0, 1, e);
  }), 'delta_moyeu');
  // tube : tissu posé en mm, le tour ajusté à un nombre entier de tuiles (44,8 mm) : pas de couture
  const tube = fi(usine(n + 't', M.carbonTissu, u => {
    const e = x => sec(x, 0.7, 14.3, 12), i = x => sec(x, 3.3, 11.7, 9.4), A = [e(x0 + 0.02), e(x1 - 0.02)], B = [i(x0 + 0.02), i(x1 - 0.02)], m = sec(L / 2, 0.7, 14.3, 12), v = [0]; m.forEach((p, k) => { const q = m[(k + 1) % m.length]; v.push(v[k] + Math.hypot(q[1] - p[1], q[2] - p[2])); });
    const kv = Math.max(1, Math.round(v[m.length] / 44.8)) * 44.8 / v[m.length]; u.peau(A, { uv: (j, k) => [A[j][0][0], v[k] * kv] }).peau(B, { dedans: true }); [0, 1].forEach(j => u.couronne(A[j], B[j], [j ? 1 : -1, 0, 0]));
  }), 'delta_bras');
  const coude = fi(usine(n + 'c', M.usin, u => {
    const h = H(x1), nt = Math.max(27, pasArc(S.arm.r1, 264.6 * DEG, 27)), P = [[x1, -h], [L - 44.5, -H(L - 44.5)], [L - 44.5, -0.8], ...Array.from({ length: nt + 1 }, (_, k) => { const a = (183 + k / nt * 264.6) * DEG; return [L + S.arm.r1 * Math.cos(a), S.arm.r1 * Math.sin(a)]; }), [x1, h]];
    u.repere([0, 15, 0], [0, -1, 0], [1, 0, 0]).plaque(coinsRonds(P, P.map((_, i) => [3.4, 4, 4][i] || (i === P.length - 1 ? 3.4 : 0))), S.arm.t, { arr: 3.2, trous: [{ x: L, y: 0, r: 8.56, n: 36, c: 0.6 }] }).repere();
    tenon(u, x1, -1);
  }), 'delta_coude');
  return { moyeu, tube, coude, vis };
}
// Axe à deux billes d'un parallélogramme, le long de y ([ABB-MAN] fig. p. 110 et 185 : barre d'acier à deux collets, une bille à chaque bout) : demi, le contour [r, y] d'une moitié (y < 0) sans la bille
const DELTA_AXE = { coude: [[4.2, -27.5, 1], [6.4, -24.6], [6.4, -18.4], [9, -18], [9, -15.1, 0.3], [8.5, -15.1]], plateau: [[4.2, -27.6, 0.6], [6.7, -27.1], [6.7, -24.1, 0.3], [5, -24.1]] };
const deltaAxe = (u, demi) => { const y = DELTA_W / 2 - 7.42, D = [[0, -y], [4.2, -y], ...demi]; return u.tour([...D, ...D.slice().reverse().map(([r, z, a]) => [r, -z, a])], { n: 36 }); };
// Barre d'avant-bras ([ABB-MAN] § 4.3.3, fig. p. 108 à 110 ; p. 254 : « tube bars : carbon fiber ») : tube de carbone Ø 11, à chaque bout une chape d'aluminium collée, aplatie sur le côté, où une bague
// blanche (« bearing ring », 3HAC028087-001) reçoit la bille par l'intérieur du parallélogramme ; deux ergots portent le crochet du ressort. Repère : y le long de la barre (0 au milieu, centres des
// billes en ± L / 2), x vers l'extérieur du parallélogramme. La chape reste dans la sphère de contact (S.ballR = 11) ; la bille fait Ø 17, le reste est DÉDUIT.
const DELTA_BILLE = 8.5, DELTA_RESSORT = 36;              // rayon des billes ; distance du ressort au centre des billes
function deltaTige(M, L) {
  const S = DELTA_SITE, g = new THREE.Group(), n = '|' + L, bouts = f => u => [-1, 1].forEach(s => f(u, p => [p[0], s * (L / 2 - p[1]), p[2]], -s)), arcR = (R, a0, a1, m) => Array.from({ length: m + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / m) * DEG; return [R * Math.cos(a), R * Math.sin(a)]; });
  g.add(new THREE.Mesh(geo('delta-tube' + n, () => new THREE.CylinderGeometry(S.rodR, S.rodR, L - 43, pans(20), 1, true)), M.carbon),
    fi(usine('delta-chape' + n, M.usin, bouts((u, p, d) => {
      u.repere(p([-1, 0, 0]), [1, 0, 0], [0, d, 0]).plaque(enveloppe([[0, 0, S.ballR - 0.1], [18, 0, 6.2]], pansR(S.ballR, 40)), 4.4, { arr: 0.8, trous: [{ x: 0, y: 0, r: 9.75, n: 32, c: 0.2 }] });
      u.repere(p([0, 0, 0]), [1, 0, 0]).tour([...arcR(S.ballR - 0.1, 18, 90, pasArc(S.ballR, 1.26, 7)), ...arcR(9.7, 90, 20, pasArc(9.7, 1.23, 5))], { n: 32 });                              // calotte
      u.repere(p([0, 0, 0]), [0, d, 0]).tour([[0, 20.05], [6.2, 20.05], [6.2, 45.4, 0.4], [5.8, 46.2], [5.62, 46.2], [5.62, 21.2], [0, 21.2]], { n: 20 });         // fût, percé pour le tube
      const nk = pansR(6.2, 20), nm = machineForte() ? 14 : 4, col = [];
      for (let m = 0; m <= nm; m++) { const f = m / nm, g = f * f * (3 - 2 * f), y = 10.45 + 9.6 * f, w = 5.4 + 0.8 * g, x0 = -0.95 - 5.25 * g, x1 = 3.3 + 2.9 * g, e = 2 + 6 * (1 - g) ** 1.5;       // section : superellipse, de presque rectangulaire (contre la bague) à ronde (le fût)
        col.push(Array.from({ length: nk }, (_, k) => { const a = k / nk * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), h = (Math.abs(c) ** e + Math.abs(q) ** e) ** (-1 / e); return p([(x0 + x1) / 2 + (x1 - x0) / 2 * h * c, y, w * h * q]); })); }
      u.repere().peau(col).disque(col[0], [0, -d, 0]);
      [-1, 1].forEach(z => u.repere(p([0, DELTA_RESSORT, 0]), [0, 0, z]).tour([[0, 6.05], [3, 6.05], [3, 6.9], [1.9, 6.9], [1.9, 10.6, 0.4], [0, 10.6]], { n: 14 }));                 // ergots
    })), 'delta_chape'),
    fi(usine('delta-bague' + n, pxm('pom'), bouts((u, p) => u.repere(p([0, 0, 0]), [1, 0, 0]).tour([[8.53, -1.7], [10.3, -1.7, 0.3], [10.3, -1.02], [9.6, -1.02], [9.42, 1.9], [8.5, 4.4], ...arcR(8.53, 31.06, 0, pasArc(8.53, 0.54, 3))], { n: 32 }))), 'delta_bague'));
  return g;
}
// Ressort d'un parallélogramme ([ABB-MAN] § 3.3.9, fig. p. 117 : crochets, ressort, soufflet de caoutchouc) : deux chapes à crochets pris sur les ergots des barres, un ressort de traction sous un
// soufflet. Il tire les deux barres l'une vers l'autre et tient les bagues sur les billes. Repère : x le long du ressort, z le long des ergots, y vers le milieu des barres. Cotes DÉDUITES.
function deltaRessort(K, M) {
  const g = new THREE.Group(), w = DELTA_W / 2, a = (r, d0, d1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (d0 + (d1 - d0) * i / n) * DEG; return [w + r * Math.cos(t), r * Math.sin(t)]; });
  const crochet = [[23, -3.4], [w - 4, -4.2], [w - 1.95, -4], ...a(1.95, 180, 0, pasArc(1.95, Math.PI, 6)), [w + 1.95, -2.8], ...a(4.4, -33, 100, pasArc(4.4, 2.32, 7)), [w - 5, 4.2], [23, 3.4]];
  g.add(usine('delta-crochets', M.metal, u => [-1, 1].forEach(s => { [7.15, -9.35].forEach(z => u.repere([0, 0, z]).plaque(crochet.map(([x, y]) => [s * x, y]), 2.2, { c: 0.35 })); u.repere([s * 20, 0, 0], [s, 0, 0], [0, 1, 0]).plaque(pxRR(7, 18.7, 1.4), 4.5, { c: 0.4 }).tour([[0, -3], [3.4, -3], [3.4, 0], [0, 0]], { n: 14 }); })));
  const nf = machineForte() ? 3 : 1, f = usine('delta-soufflet', M.rubber, u => u.repere([0, 0, 0], [1, 0, 0]).tour([[0, -17.8], [4.6, -17.8], [5, -17], ...Array.from({ length: 36 * nf + 1 }, (_, i) => [5.65 - 0.75 * Math.cos(i / nf / 3 * Math.PI), -16 + i * 32 / 36 / nf]), [5, 17], [4.6, 17.8], [0, 17.8]], { n: 18 })); f.userData.coupe = 'verre'; g.add(f);
  const h = helix(3.3, 32, 11, 0.7, M.metal); h.rotation.y = Math.PI / 2; h.position.x = -16; ecorcheSeul(K, 0, g).add(h);
  return g;
}
// Plateau mobile ([ABB-MAN] § 4.3.6, fig. p. 185 : pièce moulée, moyeu central, trois barres à deux billes, ajours entre moyeu et barres ; cotes DÉDUITES). Dans l'enveloppe contrôlée (S.plate) : moyeu Ø 40,
// voile de 11 creusé entre les barres (les barres d'avant-bras y passent), trois bossages Ø 15 où passent les axes. Dessous, un centrage Ø 17,6 et trois taraudages M4 reçoivent l'outil.
const deltaVisPlateau = () => polaire(14, [30, 150, 270]);
function deltaPlateau(M, Rp) {
  const S = DELTA_SITE.plate, xb = Rp - 5.6, zt = S.hubZ + S.hubH, tourne = (i, x, y) => { const [c, s] = DELTA_U[i]; return [x * c - y * s, x * s + y * c]; }, m4 = polaire(14, [90, 210, 330]), nv = machineForte() ? 30 : 12;
  return usine('delta-plateau|' + Rp, M.usin, u => {
    const P = [0, 1, 2].flatMap(i => { const a = tourne(i, xb, 23), b = tourne((i + 1) % 3, xb, -23), l = Math.hypot(a[0] + b[0], a[1] + b[1]), c = [(a[0] + b[0]) / l, (a[1] + b[1]) / l].map(v => v * Math.max(8, 60 - l / 2)); return Array.from({ length: nv + 1 }, (_, k) => { const t = k / nv, q = 1 - t; return [0, 1].map(m => q * q * a[m] + 2 * q * t * c[m] + t * t * b[m]); }); });
    const jour = i => coinsRonds([[25.5, -5], [xb - 4.5, -14], [xb - 4.5, 14], [25.5, 5]].map(p => tourne(i, ...p)), 3, machineForte() ? 0 : 4);
    u.plaque(P, 11, { z: -5.5, arr: 1.8, trous: [{ x: 0, y: 0, r: 18, c: 0, n: 48 }], poches: [0, 1, 2].map(i => ({ P: jour(i), c: 1 })) });
    u.plaque(rond(0, 0, S.hubR, 64), zt + 5.5, { z: -5.5, arr: 1.6, trous: [{ x: 0, y: 0, r: 8.8, prof: 2.9, bas: true, n: 36, c: 0.4 }, ...m4.map(([x, y]) => ({ x, y, r: 1.7, prof: 8, bas: true, n: 12, c: 0.3 })), ...deltaVisPlateau().map(([x, y]) => ({ x, y, r: 3.9, prof: 4.4, c: 0.3 }))] });
    for (let i = 0; i < 3; i++) u.repere([...tourne(i, Rp, 0), 0], [-DELTA_U[i][1], DELTA_U[i][0], 0]).tour([[5.06, -24], [S.barR, -24, 0.8], [S.barR, 24, 0.8], [5.06, 24]], { n: 36 });
  });
}
// Delta : trois bras identiques à 120°, un carter fixe suspendu à un portique, une seule plateforme mobile.
// Chaque avant-bras est un parallélogramme : deux tiges de longueur Lb, écartées de DELTA_W le long de tᵢ, entre une barre au coude et une barre sur la plateforme.
// Les extrémités des tiges sont calculées à partir des positions mathématiques (Eᵢ, P), jamais déduites d'une chaîne de groupes : le dessin montre donc
// exactement |Pᵢ − Eᵢ| = Lb, et les deux tiges d'un bras restent parallèles. La plateforme ne tourne jamais : son groupe n'a pas de rotation.
// Repère de chaque bras (le « pivot ») : x = uᵢ vers l'extérieur, y = tᵢ (axe du moteur), z = Z monde. Une rotation positive autour de y envoie x vers −z :
// θ > 0 fait donc descendre le bras, comme dans DELTA.fk. Les longueurs (Rb, Rp, La, Lb) sont lues dans DELTA À LA CONSTRUCTION : quand l'étudiant change un paramètre, le modèle est reconstruit (rebuildBody).
function buildDelta(M, K) {
  const R = DELTA, S = DELTA_SITE, root = new THREE.Group(), hw = DELTA_W / 2; root.userData.seg = 0; Usinage.filets = !!K.insp && machineForte();
  const up = V3(0, 0, 1), yAx = V3(0, 1, 0), bas = new THREE.Matrix4(), acierB = K.live && machineForte() ? pxm('chrome') : M.metal;      // billes polies
  const ball = geo('delta-ball', () => new THREE.SphereGeometry(DELTA_BILLE, pans(24), pans(16))), rodG = geo('delta-rod', () => new THREE.CylinderGeometry(S.rodR, S.rodR, 1, pans(14)));
  const ears = deltaEars(R.Rb), earsP = [], pivs = [], swings = [], elbows = [], ballsE = [], ballsP = [], rods = [];      // oreilles du carter : mêmes cercles que ceux que DELTA.paramErrors vérifie
  const D = deltaBatiVu(R.Rb, R.joints[0].min), kB = D.k;                                                         // bâti, capot et échelle des blocs (DELTA_BLOC)
  const BX = S.boxes[3], yM = (12 + Math.max(...S.carter.tab.map(c => c[1] + c[2]))) / 2, m12 = [[BX[1] + 50, -yM], [BX[1] + 50, yM]];      // vis M12 du portique : au milieu de leurs platines
  const plat = new THREE.Group(); plat.userData.seg = 0; root.add(plat);        // plateforme : jamais tournée, seulement placée en P
  for (let i = 0; i < 3; i++) {
    const ux = DELTA_U[i][0], uy = DELTA_U[i][1], tx = -uy, ty = ux, bx = R.Rb * ux, by = R.Rb * uy;
    const piv = at(new THREE.Group(), bx, by, 0); piv.userData.seg = i + 1;
    piv.quaternion.setFromRotationMatrix(bas.makeBasis(V3(ux, uy, 0), V3(tx, ty, 0), up)); root.add(piv); pivs.push(piv);
    // Bloc moteur + réducteur ABB (DELTA_BLOC) : son axe de sortie est l'axe du bras, la face de sa bride contre le moyeu (t = 20), le carter côté +tᵢ ; roulis de 90° :
    // le moteur (x du bloc) monte vers +z, couché au-dessus du bras. Dans l'écorché, carter et couvercle sont coupés et le train d'engrenages tourne (ecoOrgane).
    organ(K, M, 'bloc_abb', piv, { s: kB, pos: [0, 20 + 140 * kB, 0], dir: [0, -1, 0], roll: 90, eco: i, i, k: 8 }).userData.blocDelta = i + 1;      // repère lu par test_scene_delta.py
    ringAt(K, M, i, piv, 'y', 36.5 * kB, [0, 20 + 12 * kB, 0], 5); K.badge(i, piv, [0, 20 - 35.5 * kB, 145.25 * kB], 62 * kB, 40);
    // Bras : moyeu, tube de carbone, tête de coude (deltaBras) ; axe à deux billes le long de tᵢ. L'écorché le coupe par un plan à lui, qui contient son axe (coupeAxe)
    const sw = new THREE.Group(); sw.userData.seg = i + 1; sw.userData.coupeAxe = [[0, 0, 0], [1, 0, 0]]; piv.add(sw); swings.push(sw);
    const bras = deltaBras(M, R.La); bras.tube.userData.coupe = 'carbone'; [bras.moyeu, bras.coude].forEach(o => o.userData.coupe = 'alu');
    sw.add(bras.moyeu, bras.tube, bras.coude, fi(at(usine('delta-axe-coude', M.metal, u => deltaAxe(u.repere([0, 0, 0], [0, 1, 0]), DELTA_AXE.coude)), R.La, 0, 0), 'delta_barre'));
    // Fixation du bras [ABB-MAN] § 3.5.2 p. 134, § 4.3.4 p. 176-178 : six vis M6 × 40 (12.9, 11 N·m) et rondelles 6,4 × 12 × 1,6, sous un cache (« VK-cover »). Elles traversent le fond du moyeu (29) et
    // entrent de 9,4 dans les taraudages de la bride de sortie du bloc (Ø 48). Le cache, un disque embouti serti dans le lamage de Ø 60, affleure (DÉDUIT : la figure n'est pas cotée) ; on le dégage au tournevis.
    if (K.live) {
      const g = groupePose(sw, 'delta_vis_bras', [[0, -1, 0], 95, 0]), cv = fi(usine('delta-cache', M.usin, u => u.repere([0, -17, 0], [0, -1, 0]).tour([[0, 0], [29.9, 0], [29.9, 2.2, 0.7], [27, 2.2, 0.4], [26, 1.2], [9, 1.2], [8, 0.6], [0, 0.6]], { n: 72 })), 'delta_cache_vk');
      cv.userData.ex = [[0, -1, 0], 150, 0]; cv.userData.coupe = 'pose'; sw.add(cv);
      g.add(usine('delta-rondelles', M.metal, u => bras.vis.forEach(([x, z]) => u.repere([x, -9, z], [0, -1, 0]).tour([[3.2, 0], [6, 0], [6, 1.6, 0.2], [3.2, 1.6]], { n: 20 }))), ...lotVis(M, 6, 40, bras.vis.map(([x, z]) => [x, -10.6, z]), [0, -1, 0]));
    }
    const el = at(new THREE.Object3D(), R.La, 0, 0); sw.add(el); elbows.push(el);                // le coude Eᵢ lui-même
    [-1, 1].forEach(s => { const b = at(new THREE.Mesh(ball, acierB), R.La, s * hw, 0); sw.add(fi(b, 'rotule')); ballsE.push(b); });
    // Plateforme : barre d'attache selon tᵢ à Rp de l'axe, une rotule à chaque bout (les attaches Pᵢ ± (w/2)·tᵢ)
    const att = new THREE.Group(); att.rotation.z = Math.atan2(uy, ux); plat.add(att);          // son axe y local est tᵢ
    att.add(fi(at(usine('delta-axe-plateau', M.metal, u => deltaAxe(u.repere([0, 0, 0], [0, 1, 0]), DELTA_AXE.plateau)), R.Rp, 0, 0), 'delta_barre'));
    [-1, 1].forEach(s => { const b = at(new THREE.Mesh(ball, acierB), R.Rp, s * hw, 0); att.add(fi(b, 'rotule')); ballsP.push(b); earsP.push([R.Rp * ux + s * hw * tx, R.Rp * uy + s * hw * ty, S.platR]); });
    // Repères d'articulation : arc de θᵢ, étiquette de valeur, trièdre du bras (niveau « Approfondi »)
    K.joint(i, root, { pos: [bx - 46 * tx, by - 46 * ty, 0], axis: [tx, ty, 0], d0: [ux, uy, 0], r: 150, lab: [bx - 46 * tx + 170 * ux, by - 46 * ty + 170 * uy, 55] });
    K.triad(sw, 70);
    // Schéma : rayon de la base, axe du moteur, bras (vert), rayon de la plateforme
    K.bone(root, [0, 0, 0], [bx, by, 0]); K.sym(piv, [0, 0, 0], [0, 1, 0]); K.bone(sw, [0, 0, 0], [R.La, 0, 0], T.skC1); K.bone(plat, [0, 0, 0], [R.Rp * ux, R.Rp * uy, 0]);
    [-hw, hw].forEach(y => { K.bone(sw, [R.La, 0, 0], [R.La, y, 0], T.skC1); K.bone(att, [R.Rp, 0, 0], [R.Rp, y, 0], T.skC2); });      // barres du coude et de la plateforme
  }
  // Bâti : plancher de fonte (z de 40 à 80) qui contient les oreilles et la patte contrôlées par DELTA.paramErrors, élargi sous le capot, fendu au droit de chaque bras
  // et percé là où passe le carter d'un bloc (deltaBati). La patte vers −X (porte-à-faux) rejoint la poutre basse du portique.
  const tab = S.carter.tab, bati = fi(deltaFonte(D, m12, M.shell), 'delta_carter'); bati.userData.coupe = 'alu'; root.add(bati);
  // Capot (étape 7, 2026-12-11) : comme sur l'IRB 360, un capot haut coiffe les trois moteurs ; c'est le couvercle de la base, qui se dépose ([ABB-MAN] § 4.3.1) :
  // paroi de 6 mm, collerette percée de douze trous, posée sur le bâti et son joint torique creux (piecesDelta). Au-dessus de chaque bras, la paroi s'ouvre en arcade.
  // Il abrite aussi le boîtier de jonction et la carte de mesure des codeurs ; les connecteurs sont sur un panneau, à l'arrière. Regard vissé, anneaux de levage.
  // G part vers le haut dans la vue éclatée de l'inspecteur.
  const zH = DELTA_BLOC.zHaut, G = fi(new THREE.Group(), 'delta_capot'); G.userData.ex = [[0, 0, 1], 260, 1]; root.add(G);
  const oeils = ears.map(e => [e[0] * 0.616, e[1] * 0.616]), pan = { p: [-200, 0], n: [-1, 0], z: 122 };                // pan : milieu de la paroi arrière (y = 0), où sont les connecteurs
  D.C.forEach((p, j) => { const q = D.C[(j + 1) % D.C.length]; if (p[0] < 0 && (p[1] <= 0) !== (q[1] <= 0)) { const f = p[1] / (p[1] - q[1]); pan.p = [p[0] + f * (q[0] - p[0]), 0]; } });
  const capot = deltaCapot(D, oeils, pan, M.shell); capot.userData.coupe = 'alu'; if (machineForte()) capot.userData.sansLot = true; G.add(capot);      // déjà une seule maille : un lot n'y gagne rien, et sa simplification abîmerait le bourrelet
  if (K.live) piecesDelta(M, { root, G, D, pivs, m12, pan, oeils, seul: K.insp });
  // Plateau : rien ne dépasse dessous, le point piloté est le centre P de la plaque
  plat.add(fi(deltaPlateau(M, R.Rp), 'plateforme'));
  const tcp = new THREE.Object3D(); tcp.name = 'tcp'; plat.add(tcp);
  // Ventouse des ateliers : 40 mm sous le centre de la plateforme (le point piloté reste le centre P de la plaque)
  const ventouse = pxVentouseDelta(K.live, M, 40), cupG = new THREE.Group(); cupG.add(ventouse); cupG.visible = false; plat.add(fi(cupG, 'ventouse'));
  // Les six barres : un repère étiré à la longueur de la barre et posé entre ses deux extrémités (y de −0,5 à 0,5), qui porte la barre dessinée en mm (deltaTige), y vers le plateau et x vers
  // l'extérieur du parallélogramme ; en fantôme, un simple cylindre. Entre les deux barres d'un avant-bras, à 36 mm de chaque bout, un ressort sous soufflet (deltaRessort).
  const ressorts = [];
  for (let k = 0; k < 6; k++) { const r = K.live ? new THREE.Group() : new THREE.Mesh(rodG, M.carbon || M.dark); if (K.live) { const g = deltaTige(M, R.Lb); g.scale.y = 1 / R.Lb; r.add(g); } root.add(fi(r, 'tige_carbone')); rods.push(r); }
  if (K.live) for (let k = 0; k < 6; k++) { const g = fi(deltaRessort(K, M), 'ressort_traction'); root.add(g); ressorts.push(g); }
  // Schéma, avant-bras : les deux tiges de chaque parallélogramme en rose, recalculées à chaque pose comme les tiges réelles
  const fb = K.live ? rods.map(() => { const m = new THREE.Mesh(geo('delta-sk', () => new THREE.CylinderGeometry(3.5, 3.5, 1, 10)), T.skC2); m.renderOrder = 15; m.visible = false; root.add(m); K.sk.push(m); return m; }) : [];
  K.dim(root, [R.Rb / 2, 0, 0], `R<sub>b</sub> · ${R.Rb} mm`); K.dim(swings[0], [R.La / 2, 0, 0], `L<sub>a</sub> · ${R.La} mm`, 'c1'); K.dim(plat, [R.Rp / 2 * DELTA_U[1][0], R.Rp / 2 * DELTA_U[1][1], 0], `R<sub>p</sub> · ${R.Rp} mm`);
  if (K.live) K.dim(fb[0], [0, 0, 0], `L<sub>b</sub> · ${R.Lb} mm`, 'c2');
  if (K.live) {
    // Plaque constructeur sur la paroi du capot tournée vers les vues (direction −60°, entre deux bras), bandes de danger le long de la patte, hors du plancher ; triangles sur les bras
    const jp = D.C.reduce((b, p, j) => Math.abs(Math.atan2(p[1], p[0]) + Math.PI / 3) < Math.abs(Math.atan2(D.C[b][1], D.C[b][0]) + Math.PI / 3) ? j : b, 0), np = D.N[jp];
    const pose = o => { o.userData.coupe = 'pose'; return o; };                                    // coupés avec la pièce qui les porte dans l'écorché
    const pl = decalV(44, 22, M.plateD, null, np[0], np[1]), ga = new THREE.PlaneGeometry(44, 22, 12, 1), pa = ga.attributes.position;      // tôle mince rivée : elle épouse la paroi courbe (R ≈ 368, 0,7 mm de flèche sur 44)
    for (let i = 0; i < pa.count; i++) pa.setZ(i, -(pa.getX(i) ** 2) / 736);
    ga.rotateX(Math.PI / 2).rotateZ(Math.atan2(np[1], np[0]) + Math.PI / 2); ga.computeVertexNormals(); pl.geometry = ga; G.add(pose(at(pl, D.C[jp][0] + np[0] * 0.4, D.C[jp][1] + np[1] * 0.4, 175)));
    const yb = Math.max(...tab.map(c => c[1] + c[2])), xbord = Math.min(-200, ...D.plancher.filter(p => Math.abs(p[1] - yb) < 1e-3 && p[0] > -600).map(p => p[0])), xs0 = -640, xs1 = xbord - 12;
    if (xs1 - xs0 > 60) [1, -1].forEach(s => root.add(pose(at(decalV(xs1 - xs0, 20, M.stripe, [0, 0, (xs1 - xs0) / 44, 20 / 44], 0, s), (xs0 + xs1) / 2, s * (yb + 0.4), 60))));
    swings.forEach(sw => [1, -1].forEach(s => sw.add(pose(at(decalV(20, 20, M.warn, null, 0, s), R.La * 0.42, s * 14.5, 0)))));
    // Sous le capot, à côté du boîtier de jonction : carte de mesure des codeurs avec sa pile (visible dans l'écorché, quand le capot est coupé)
    const sous = ecorcheSeul(K, 0, root), pcb = T.pcbM || (T.pcbM = new THREE.MeshStandardMaterial({ color: col('#2E7D4F'), roughness: 0.55, metalness: 0.05 }));
    if (machineForte()) addFi(sous, 'carte_mesure', at(deltaCarte(M, pcb), 52, 0, 87));
    else addFi(sous, 'carte_mesure', box(72, 58, 2, pcb, 52, 0, 88), box(18, 18, 3, M.dark, 40, -12, 90.5), box(26, 9, 8, M.dark, 66, 20, 93), box(10, 14, 2.4, M.dark, 62, -14, 90.2),
      at(cyl('x', 7, 26, M.accent, { f: 1.5 }), 28, 18, 96), ...[[20, -25], [84, -25], [20, 25], [84, 25]].map(([x, y]) => at(cyl('z', 2.2, 8, M.metal, { f: 0.5 }), x, y, 80)));
  }
  // Kit de vide ([ABB-MAN] § 4.3.15, p. 215 : le tuyau de vide va de la base au raccord tournant du plateau) : bloc éjecteur vissé sous le bâti (corps, silencieux en bronze fritté, deux
  // électrovannes, vacuostat, arrivée d'air comprimé par un passe-fil ; formes DÉDUITES) et tuyau qui descend au centre jusqu'au raccord du moyeu du plateau. Le tuyau est une courbe de Bézier
  // à tangentes verticales aux deux bouts, réécrite par set() : il suit le plateau partout. Dans l'inspecteur, où les pièces s'écartent, il n'est pas dessiné.
  let tv = null, majVide = null; const V0 = [-34, 0, 4], zr = S.plate.hubZ + S.plate.hubH, vz = zr + 7, rac = (u, p, d) => u.repere(p, d).tour([[0, 0], [8, 0], [8, 2.6, 0.6], [6.2, 3.2], [6.2, 10, 0.8], [3.5, 10], [3.5, 7], [0, 7]], { n: 24 });
  // raccord du moyeu et ses trois vis M4 noyées (DÉDUITES), dans deltaPlateau
  if (K.live) { const g = fi(new THREE.Group(), 'delta_vide'); g.add(usine('delta-raccord|' + zr, M.usin, u => rac(u, [0, 0, zr], [0, 0, 1])), ...lotVis(M, 4, 0, deltaVisPlateau().map(p => [...p, zr - 4.4]))); plat.add(g); }
  if (K.live && !K.insp) {
    const vide = fi(new THREE.Group(), 'delta_vide'); root.add(vide);
    vide.add(usine('delta-ejecteur', M.usin, u => { u.repere([-52, 0, 16]).plaque(pxRR(66, 34, 3), 24, { c: 0.8 }); rac(u, [V0[0], V0[1], V0[2] + 7], [0, 0, -1]); u.repere([V0[0], V0[1], 16], [0, 0, -1]).tour([[0, 0], [9, 0], [9, 5], [0, 5]], { n: 24 }); u.repere([-72, -17, 28], [0, -1, 0]).tour([[0, 0], [5, 0], [5, 7, 0.6], [0, 7]], { n: 20 }); }),
      usine('delta-silencieux', M.laiton, u => u.repere([-85, 0, 28], [-1, 0, 0]).tour([[0, 0], [9, 0], [9, 4], [7.5, 4.6], [7.5, 26, 3], [0, 26]], { n: 28 })),
      usine('delta-electrovannes', M.dark, u => { [-66, -38].forEach(x => u.repere([x, 17, 28], [0, 1, 0]).plaque(pxRR(24, 20, 1.6), 13, { c: 0.6 }).plaque(pxRR(9, 9, 1), 4, { z: 13, c: 0.4 })); u.repere([-46, -17, 28], [0, -1, 0]).plaque(pxRR(22, 18, 1.6), 10, { c: 0.6 }); }),
      usine('delta-passefil', M.rubber, u => u.repere([-78, -50, 40], [0, 0, -1]).tour([[3.3, 0], [7, 0], [7, 2.4, 0.8], [4.6, 5, 0.8], [3.3, 5]], { n: 20 })),
      tube([[-72, -24, 28], [-72, -40, 27], [-77, -49.5, 30], [-78, -50, 35], [-78, -50, 40]], 3.2, M.gaine, 18));
    tv = tuyauVif(troncons(36), pans(8), 3.2, M.gaine); vide.add(fi(tv.mesh, 'delta_tuyau_vide'));
    majVide = P => {
      const dx = P[0] - V0[0], dy = P[1] - V0[1], dz = P[2] + vz - V0[2], L = 0.38 * Math.hypot(dx, dy, dz);                      // points de contrôle : V0, V0 − L·z, bout + L·z, bout
      for (let i = 0; i <= tv.n; i++) {
        const t = i / tv.n, u = 1 - t, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t, k = b2 + b3, dk = 6 * u * t;
        let tx = dk * dx, ty = dk * dy, tz = -3 * u * (u - 2 * t) * L + 3 * t * (2 * u - t) * (dz + L) + 3 * t * t * dz; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
        const nl = Math.hypot(tx, tz), ax = tz / nl, az = -tx / nl;                                                                // N1 = y × T (le tuyau n'est jamais horizontal le long de y)
        tv.anneau(i, V0[0] + k * dx, V0[1] + k * dy, V0[2] - b1 * L + b2 * (dz + L) + b3 * dz, ax, 0, az, ty * az, tz * ax - tx * az, -ty * ax);   // N2 = T × N1
      }
      tv.fin();
    };
  }
  Usinage.filets = false;
  // Vecteurs de travail, créés une fois : set() tourne à chaque image
  const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _m = V3();
  const place = (m, a, b) => { _d.subVectors(b, a); const len = _d.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(yAx, _d.divideScalar(len)); m.scale.set(1, len, 1); };
  let lq0 = NaN, lq1 = NaN, lq2 = NaN;
  // Repère (y, vers d ; x, la direction o rendue perpendiculaire à y) : barres et ressorts
  const _x = V3(), _z = V3(), tourne = (m, o, d) => { _x.copy(o).addScaledVector(d, -o.dot(d)).normalize(); _z.crossVectors(_x, d); m.quaternion.setFromRotationMatrix(bas.makeBasis(_x, d, _z)); };
  return {
    root, tcp, rods, plat, pivs, swings, ears, tab, souffle: ventouse.userData.ecrase, tool: k => { cupG.visible = k === 'cup'; },                         // exposés pour les tests de la scène : tiges, plateforme, pivots des moteurs, bras (qu'on peut tourner sans passer par le MGD), cercles du carter et de la patte
    // Place tout à partir de q. Si le MGD échoue (pose impossible, ce qui n'arrive pas dans les butées livrées), on garde la dernière pose valide.
    set(q) {
      if (q[0] === lq0 && q[1] === lq1 && q[2] === lq2) return;
      const F = R.fk(q); if (F.err) return;
      lq0 = q[0]; lq1 = q[1]; lq2 = q[2];
      const P = F.tip;
      for (let i = 0; i < 3; i++) {
        const th = q[i] * DEG, rr = R.Rb + R.La * Math.cos(th), ux = DELTA_U[i][0], uy = DELTA_U[i][1], tx = -uy, ty = ux;
        swings[i].rotation.y = th;
        const ex = rr * ux, ey = rr * uy, ez = -R.La * Math.sin(th), px = P[0] + R.Rp * ux, py = P[1] + R.Rp * uy;
        for (let k = 0; k < 2; k++) {
          const s = (2 * k - 1) * hw; _a.set(ex + s * tx, ey + s * ty, ez); _b.set(px + s * tx, py + s * ty, P[2]);
          place(rods[2 * i + k], _a, _b); if (fb.length) place(fb[2 * i + k], _a, _b);
          _d.subVectors(_b, _a).normalize(); if (K.live) tourne(rods[2 * i + k], _m.set(tx, ty, 0).multiplyScalar(2 * k - 1), _d);
        }
        if (ressorts.length) {                                       // au milieu des deux barres, à DELTA_RESSORT de chaque bout ; x le long de tᵢ, y vers le milieu des barres
          _a.set(ex, ey, ez); _b.set(px, py, P[2]); _m.set(tx, ty, 0);
          [[_a, 1], [_b, -1]].forEach(([o, s], e) => { const g = ressorts[2 * i + e]; g.position.copy(o).addScaledVector(_d, s * DELTA_RESSORT); _c.copy(_d).multiplyScalar(s).addScaledVector(_m, -s * _d.dot(_m)).normalize(); tourne(g, _m, _c); });
        }
      }
      plat.position.set(P[0], P[1], P[2]);
      if (tv) majVide(P);
    },
    // Contrôle ?debug : lit la scène (matrices monde, à jour) et la compare à des positions recalculées d'après les formules. Rend des écarts nommés.
    check(q) {
      const P = R.fk(q).tip, A = V3(), B = V3(), C = V3(), D = V3(), mx = { tiges: 0, longueur: 0, parallelisme: 0, coudes: 0, rotules: 0, plateforme: 0 };
      const add = (k, v) => { mx[k] = Number.isFinite(v) ? Math.max(mx[k], v) : Infinity; };
      for (let i = 0; i < 3; i++) {
        const th = q[i] * DEG, rr = R.Rb + R.La * Math.cos(th), ux = DELTA_U[i][0], uy = DELTA_U[i][1], tx = -uy, ty = ux, ez = -R.La * Math.sin(th), dir = [];
        add('coudes', elbows[i].getWorldPosition(C).distanceTo(D.set(rr * ux, rr * uy, ez)));
        for (let k = 0; k < 2; k++) {
          const s = (2 * k - 1) * hw, rod = rods[2 * i + k];
          rod.localToWorld(A.set(0, -0.5, 0)); rod.localToWorld(B.set(0, 0.5, 0));
          add('tiges', A.distanceTo(D.set(rr * ux + s * tx, rr * uy + s * ty, ez))); add('tiges', B.distanceTo(D.set(P[0] + R.Rp * ux + s * tx, P[1] + R.Rp * uy + s * ty, P[2])));
          add('longueur', Math.abs(A.distanceTo(B) - R.Lb));
          dir.push(B.clone().sub(A).normalize());
          add('rotules', ballsE[2 * i + k].getWorldPosition(C).distanceTo(A)); add('rotules', ballsP[2 * i + k].getWorldPosition(C).distanceTo(B));
        }
        add('parallelisme', dir[0].cross(dir[1]).length());
      }
      const e = plat.matrixWorld.elements; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) add('plateforme', Math.abs(e[4 * c + r] - (r === c ? 1 : 0)));
      return [
        { id: 'tiges', label: 'extrémités des 6 tiges ↔ Eᵢ ± (w/2)·tᵢ et Pᵢ ± (w/2)·tᵢ', v: mx.tiges, unit: 'mm' },
        { id: 'longueur', label: 'longueur de chaque tige ↔ Lb', v: mx.longueur, unit: 'mm' },
        { id: 'parallelisme', label: 'parallélisme des deux tiges d’un bras (|d₁ × d₂|)', v: mx.parallelisme, unit: '' },
        { id: 'coudes', label: 'coudes (nœuds du bras) ↔ Eᵢ', v: mx.coudes, unit: 'mm' },
        { id: 'rotules', label: 'rotules (nœuds) ↔ bouts des tiges', v: mx.rotules, unit: 'mm' },
        { id: 'plateforme', label: 'plateforme horizontale (rotation monde ↔ identité)', v: mx.plateforme, unit: '' },
      ];
    },
  };
}
// Axe 3 du Plan 3R, refait (2026-12-21) comme un montage de laboratoire ; construction proposée (docs/NOMENCLATURES.md § 5.3), DÉDUITE sauf les cotes des composants :
//   - moteur : actionneur à 52 mm de l'axe 3. Micromoteur FAULHABER 2232 S 024 BX4 (codeur IE3-1024), son arbre φ 3 dans l'alésage φ 3 H7 du générateur d'onde d'un réducteur harmonique
//     CSF-5-30-2XH-F (Harmonic Drive, CSF mini à bride carrée : □22, φS 17 h6, quatre trous sur φW 25, tab. 184-1), sortie vers le bas (face en zs). La bride est vissée sous une
//     platine d'aluminium de 6 mm (ep) sur laquelle le moteur l'est aussi (centrage φ 10, 6 × M2 sur φ 17 : fiche FAULHABER) ; le générateur d'onde, en saillie de 4,8, la traverse ;
//   - la platine repose sur quatre colonnettes à six pans vissées dans les bossages du bras 2 (faire_atelier_glb.py, BRAS2_3R) ; ses lumières de 9 mm règlent la tension de la courroie ;
//   - courroie 1:1 au pas de 3 mm, poulies de 25 dents (r 11,94) à flasques, largeur 6 ;
//   - broche : l'arbre de l'axe 3 (modèle r3, seg3 : φ 18 puis φ 15) tourne dans deux roulements 61902 (15 × 28 × 7, ISO 15), séparés par deux entretoises, retenus par un flasque vissé (quatre M3)
//     et serrés, avec la poulie, par un écrou à encoches KM2 (M15 × 1, φ 25 × 5, ISO 2982-2). Joint à lèvre sous le roulement du bas.
const C3R = { zs: 187, rp: 11.94, n: 25, w: 6, ep: 6, col: [19, 22], z0: 173 };
function courroie3R(K, M, j2, L2) {
  const h = ecorcheSeul(K, 2, j2), x0 = L2 - 52, C = 52, { zs, rp, n, w, ep, col, z0 } = C3R, zp = zs - 1 - w, zb = zs + 15.7;      // zb : face de la bride carrée du réducteur, côté moteur (C = 15,7)
  const angle = q => q[2] * DEG;                                       // sortie du réducteur, poulie de l'arbre : au rythme de l'axe 3
  const dents = Math.round(2 * C / 3 + 2 * Math.PI * rp / 3), ph = courroiePhases([x0, 0], rp, [L2, 0], rp, dents);      // creux des poulies en face des dents de la courroie
  const poulie = (x, rb, f, moyeu) => { const g = at(new THREE.Group(), x, 0, zp), jante = z => pxRev([[rb, z], [rp + 1.6, z], [rp + 1.6, z + 0.8], [rb, z + 0.8], [rb, z]], M.alu, { f: 0.2, open: true, seg: 40 });
    g.add(new THREE.Mesh(geo('r3-poulie|' + rb, () => poulieAlesee(rp, w, n, 0.9, rb, f + Math.PI / 2, false).clone().rotateX(Math.PI / 2).translate(0, 0, w / 2)), M.alu), jante(-0.8), jante(w));
    moyeu(g); h.add(fi(g, 'r3_poulie')); return fondre(K, g); };
  // poulie du réducteur : moyeu contre la bride de sortie, trois M2 par-dessous (taraudages X sur φV 9,8, tab. 184-1) ; poulie de l'arbre : trois trous d'extraction
  const p0 = poulie(x0, 2.5, ph[0], g => { g.add(at(pxRev([[2.5, 0.8], [6.5, 0.8], [6.5, 1], [2.5, 1], [2.5, 0.8]], M.alu, { f: 0.05, open: true, seg: 32 }), 0, 0, w)); [0, 1, 2].forEach(k => { const a = (90 + 120 * k) * DEG; g.add(pxVis(1.9, [4.9 * Math.cos(a), 4.9 * Math.sin(a), 0], [0, 0, -1], M.metal)); }); });
  const p1 = poulie(L2, 7.5, ph[1], g => [0, 1, 2].forEach(k => { const a = (30 + 120 * k) * DEG; g.add(at(new THREE.Mesh(pxCirc(1.3, 14), pxm('hole')), 9.6 * Math.cos(a), 9.6 * Math.sin(a), w + 0.03)); }));
  [p0, p1].forEach((o, j) => K.spin.push({ nom: 'courroie3R.' + j, o, f: angle }));
  // platine, ses quatre vis M4 sur rondelles et ses colonnettes
  const [dx, dy] = col, coins = [[-dx, -dy], [dx, -dy], [dx, dy], [-dx, dy]], lum = (x, y) => { const P = []; for (let k = 0; k <= 16; k++) { const a = -Math.PI / 2 + k / 16 * Math.PI; P.push([x + 2.2 + 2.3 * Math.cos(a), y + 2.3 * Math.sin(a)]); } for (let k = 0; k <= 16; k++) { const a = Math.PI / 2 + k / 16 * Math.PI; P.push([x - 2.2 + 2.3 * Math.cos(a), y + 2.3 * Math.sin(a)]); } return P; };
  const pl = groupePose(h, 'equerre_moteur');
  pl.add(at(pxExt(pxRR(58, 54, 6), ep, M.alu, { b: 0.5, seg: 32, holes: [[0, 0, 9], [8.84, 8.84, 1], [-8.84, -8.84, 1]], cuts: coins.map(c => lum(...c)) }), x0, 0, zb + ep / 2),       // centrages : φ 17 du réducteur (saillie 1,3) dessous, φ 10 du moteur dessus
    at(pxRev([[5.05, 1.35], [8.52, 1.35], [8.52, 0], [9.6, 0.02], [9.6, ep - 0.02], [5.05, ep - 0.02], [5.05, 1.35]], M.alu, { f: 0.05, open: true, seg: 44 }), x0, 0, zb));
  coins.forEach(([x, y]) => { const c = at(pxExt(pxDisc(8 / Math.sqrt(3), 6), zb - z0, M.alu, { b: 0.4, holes: [[0, 0, 2]] }), x0 + x, y, (zb + z0) / 2); c.rotation.z = 0.5; pl.add(c); });
  fondre(K, pl);
  const vs = groupePose(h, 'r3_vis_platine');
  coins.forEach(([x, y]) => vs.add(at(pxRev([[2.15, 0], [4.5, 0], [4.5, 0.8], [2.15, 0.8], [2.15, 0]], M.metal, { open: true, f: 0.1, seg: 28 }), x0 + x, y, zb + ep), ...visTige(K, M, 4, 14, [x0 + x, y, zb + ep + 0.8])));
  fondre(K, vs);
  // bride carrée du réducteur (φW 25) : deux M2 par-dessous, dans ses trous lisses (c-d, tab. 184-1), taraudées dans la platine
  const vr = groupePose(h, 'r3_vis_reducteur');
  [1, -1].forEach(k => vr.add(pxVis(1.9, [x0 + 8.84 * k, 8.84 * k, zb - 3], [0, 0, -1], M.metal), at(cyl('z', 1, 7, M.metal, { f: 0.1 }), x0 + 8.84 * k, 8.84 * k, zb - 3)));
  fondre(K, vr);
  const mat = M.gaine || M.dark, band = new THREE.Mesh(geo('r3-courroie', () => courroieG(rp, rp, C, w)), mat);
  band.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0))); band.position.set(x0, 0, zp + w / 2); h.add(fi(band, 'r3_courroie'));
  if (!K.insp) courroieVive(K, h, [x0, 0], rp, [L2, 0], rp, { n: dents, ...cranGT(3), large: w - 0.04, mat, axe: [0, 0, 1], origine: V3(0, 0, zp + w / 2), plan: (u, v) => V3(u, v, 0) }, q => rp * angle(q));
  // broche : roulements, joint, entretoises, flasque et écrou
  const bague = (r0, r1, a, b, m, f = 0.3) => at(pxRev([[r0, a], [r1, a], [r1, b], [r0, b], [r0, a]], m, { open: true, f, seg: 44 }), L2, 0, 0), un = (k, ...o) => { const g = groupePose(h, k); g.add(...o); return fondre(K, g); };
  const roul = z => { const L = [bague(12.3, 14, z, z + 7, M.metal), bague(7.5, 9.2, z, z + 7, M.metal), bague(9.4, 12.1, z + 0.7, z + 1.1, M.rubber, 0.05), bague(9.4, 12.1, z + 5.9, z + 6.3, M.rubber, 0.05)];
    for (let k = 0; k < 11; k++) { const a = k / 11 * 2 * Math.PI; L.push(at(new THREE.Mesh(geo('r3-bille', () => new THREE.SphereGeometry(1.95, 12, 8)), M.metal), L2 + 10.75 * Math.cos(a), 10.75 * Math.sin(a), z + 3.5)); } return L; };
  un('roulement_billes', ...roul(147.5), ...roul(165.5));
  un('r3_entretoises', bague(12.2, 14, 154.5, 165.5, M.alu), bague(7.5, 9.2, 154.5, 165.5, M.alu), bague(7.5, 10, 172.5, zp - 0.8, M.alu));
  un('r3_joint_levre', bague(9.05, 9.5, 144.2, 147.3, M.rubber, 0.1));
  un('r3_flasque', bague(10.8, 20, 173, 175.5, M.alu, 0.4), bague(12, 13.95, 172.5, 173.2, M.alu, 0.1), ...[45, 135, 225, 315].flatMap(a => { const x = L2 + 17.3 * Math.cos(a * DEG), y = 17.3 * Math.sin(a * DEG); return visTige(K, M, 3, 6, [x, y, 175.4]); }));
  const ec = pxDisc(12.5, 48).filter((_, i) => ![0, 1, 47, 11, 12, 13, 23, 24, 25, 35, 36, 37].includes(i)), en = [];
  ec.forEach((p, i) => { en.push(p); const q = ec[(i + 1) % ec.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 4) { const f = 10.6 / 12.5; en.push([p[0] * f, p[1] * f], [q[0] * f, q[1] * f]); } });      // quatre encoches de 4 × 2
  un('r3_ecrou_broche', at(pxExt(en, 5, M.metal, { b: 0.4, seg: 36, holes: [[0, 0, 7.5]] }), L2, 0, zp + w + 0.8 + 2.5));
}
// Câbles du 3R (construction proposée, docs/NOMENCLATURES.md § 5.3). Axe 3 : par l'arbre creux des actionneurs FHA (φ 8 au FHA-11C, φ 6,2 au FHA-8C, [HD-FHA]), du serre-câble du dos au
// micromoteur : deux câbles de φ 2,8 (puissance et capteurs à effet Hall, codeur), côte à côte 5,6 mm, passent dans φ 6,2 ; ils changent de segment sur les axes, où les deux tronçons
// restent bout à bout quel que soit l'angle. Axe 1 : les câbles du FHA-11C vont droit au serre-câble. Axe 2 : ceux du FHA-8C (φ 4) montent au presse-étoupe du capot et reviennent au
// coffret par la gaine extérieure. Tracés DÉDUITS.
function cables3R(K, M, P) {
  const mats = [M.gaine || M.cable, M.gaineG || M.cable], noir = M.rubber, A = new THREE.Matrix4(), L1 = R3.L1, d = k => 1.5 * k - 0.75, creux = ORG.fha11 && ORG.fha8, zp = C3R.zs + 15.7 + C3R.ep;      // zp : dessus de la platine du moteur 3
  const fil = (p, pts, k, r = 1.4, s = 4) => p.add(fi(cableRond(adoucir(pts, s), r, mats[k % 2], 56, SERRE), 'cable'));
  const m = (K.mot || []).find(o => o.i === 2), b0 = ecorcheSeul(K, 0, P.root), b1 = ecorcheSeul(K, 1, P.j1), b2 = ecorcheSeul(K, 2, P.j2);
  // bout des nappes du micromoteur : elles longent le corps côté +y et sortent à l'arrière, dans l'axe (fiche FAULHABER, z = fin de ORG.z) ; mx : axe du moteur
  let cn = null; const mx = R3.L2 - 52;
  if (m) { P.j2.updateWorldMatrix(true, false); m.g.updateWorldMatrix(true, false); A.copy(P.j2.matrixWorld).invert().multiply(m.g.matrixWorld); cn = V3(0, 7.15, ORG[m.mod].z[1]).applyMatrix4(A); }
  const sc = [-98.6, 27, 90];                                            // serre-câble de la plaque arrière (dosSocleSR) : les faisceaux y entrent en couronne, le bout dans son embase
  [0, 1].forEach(k => {
    const y = d(k), s = k ? 1 : -1, e = 1.5 * s;                          // y : sur les axes 1 et 2 ; e : ailleurs, côte à côte
    fil(b0, [[sc[0], sc[1] - 2.2, sc[2] + 1.6 * s], [-84, 23, 84 + s], [-64, 10 + s, 64], [-34, 3 * y, 47], [-10, y, 45 + s], [y, 0, 58], [y, 0, 80], [y, 0, 128]], k);
    fil(b1, [[y, 0, 128], [y, 0, 133], [5, e * 0.8, 138.6], [16, e, 140.4], [L1 - 30, e, 138.6], [L1 - 12, e, 138.6], [L1 - 3, e * 0.7, 140], [L1 + y, 0, 144.5], [L1 + y, 0, 150]], k);
    // bras 2 : de l'arbre creux du FHA-8C, droit vers la platine, à plat sous un cavalier vissé, puis le long du micromoteur sous deux liens, et une boucle au-dessus de lui jusqu'au connecteur
    // des nappes. [centre des deux câbles, direction de l'un à l'autre]
    const Y = [0, 1, 0], duo3 = [[[0.3, 0, 201], Y], [[2.5, 0, 206.5], Y], [[7, 0, 210.6], Y], [[14, 0, 212], Y], [[30, 0, 211.2], Y], [[mx - 32, 0, zp + 1.7], Y], [[mx - 25, 0, zp + 1.5], Y], [[mx - 20, 0, zp + 2.4], Y], [[mx - 15.5, 0, zp + 6.3], Y],
      [[mx - 12.9, 0, zp + 12.3], Y], [[mx - 12.5, 0, zp + 19], Y]];
    if (cn) { duo3.push([[mx - 12.5, 0, cn.z - 17], Y], [[mx - 12.5, 0, cn.z - 5], Y]);
      for (let i = 0; i <= 6; i++) { const a = i * 30 * DEG, u = (1 - Math.cos(a)) / 2, w = (90 + 15 * i) * DEG; duo3.push([[mx - 12.5 + (cn.x - mx + 12.5) * u, cn.y * u, cn.z + 7 + 8 * Math.sin(a)], [Math.cos(w), Math.sin(w), 0]]); }
      duo3.push([[cn.x, cn.y, cn.z + 2], [-1, 0, 0]]); }
    fil(b2, [[y, 0, 150], [y, 0, 170], [e * 0.7, e * 0.7, 184], [0, e, 196], ...duo3.map(([c, o]) => c.map((v, i) => v + e * o[i]))], k, 1.4, 2);
  });
  if (cn) {
    const xc = mx - 25, lien = z => { const de = r => hull2([[mx, 0, 11.05], [mx - 12.5, -1.5, 1.42], [mx - 12.5, 1.5, 1.42]].flatMap(([x, y, q]) => pxDisc(q + r, 36).map(p => [x + p[0], y + p[1]]))), t = at(pxBox(3, 4.6, 4, noir, 0, 0, 0, 0.5), mx - 7.4, 10.6, z);
      t.rotation.z = 125 * DEG; b2.add(fi(at(pxExt(de(0.9), 2.5, noir, { b: 0.25, cuts: [de(0)] }), 0, 0, z), 'cable'), fi(t, 'cable')); };
    lien(zp + 23); lien(cn.z - 18);
    b2.add(fi(pxBox(11.4, 4.8, 7.5, noir, cn.x, cn.y, cn.z + 0.4, 0.6), 'cable'));                                // connecteur des nappes
    const de = r => hull2([-1.5, 1.5].flatMap(y => pxDisc(1.42 + r, 24).map(p => [y + p[0], 1.45 + p[1]]))), cav = groupePose(b2, 'cable');
    cav.add(at(pxExt(de(1), 6, noir, { plane: 'yz', b: 0.25, cuts: [de(0)] }), xc, 0, zp), pxBox(6, 7.4, 1.3, noir, xc, 6.9, zp + 0.65, 0.4), ...visTige(K, M, 3, 6, [xc, 7.4, zp + 1.3])); fondre(K, cav);
  }
  if (!creux) return;                                                    // fichier autonome : organes types, sans câbles propres
  // câbles des actionneurs, depuis leurs presse-étoupes (fiches : x 17 ; y 37,5 au FHA-11C, 32,5 au FHA-8C). L'inspecteur montre les amorces de l'organe (gaine jusqu'à x 42, conducteurs
  // dénudés jusqu'à 54) : un manchon thermorétractable couvre l'épissure, le câble en sort (x 56)
  const dep = p => K.insp ? [] : [p], manchon = (p, a, u) => { if (K.insp) { const c = pxRev([[2.05, 0], [2.9, 0], [3.05, 1.5], [3.05, 15.5], [2.9, 17], [2.05, 17]], noir, { f: 0.4, seg: 28 }); pxDir(c, u); p.add(fi(at(c, ...a), 'cable')); } };
  [[81.9, 1.6], [94.5, -1.6]].forEach(([z, dz], k) => { manchon(b0, [-51.98, 15.02, z], [-0.5, 0.866, 0]);
    fil(b0, [...dep([-40.98, -4.03, z]), [-57.5, 24.6, z], [-60.3, 29.3, z], [-64, 32, z + 0.2 * (90 - z)], [-74, 31.5, 90 + 1.6 * dz], [sc[0], sc[1] + 1.8, sc[2] - dz * 1.3]], k, 2); });
  // ceux du FHA-8C montent côte à côte devant la platine (y −27), puis vont droit au presse-étoupe du capot, serrés par deux liens
  const duo = [[175.7, 1], [186.3, -1]].map(([z, s]) => { manchon(b2, [39, -32.5, z], [1, 0, 0]); return [...dep([17, -32.5, z]), [50, -32.5, z], [56, -32.5, z], ...(s > 0 ? [[62, -32.4, z + 2.5], [66, -32, z + 9]] : [[59, -32.4, z + 1.5], [61.6, -32, z + 6]]),
    [64 + 2.3 * s, -31.2, 204], [61 + 2.3 * s, -29.6, 219], [54 + 2.1 * s, -26.5 + 0.7 * s, 234], [40 + 1.2 * s, -19 + 1.8 * s, 251], [24 + 0.9 * s, -10.5 + 2 * s, 266.5], [10.5 + 0.4 * s, -3.5 + 2.1 * s, 278], [4.5, 2.1 * s, 284], [-1.5, 2.1 * s, 291.4]]; });
  duo.forEach((pts, k) => fil(b2, pts, k, 2)); (K.insp ? [0.44, 0.74] : [0.55, 0.79]).forEach(u => b2.add(fi(lienCables(duo, 2, u, noir), 'cable')));
  // de la gaine (toit du coffret) au serre-câble : la suite des câbles du FHA-8C
  [0, 1].forEach(k => fil(b0, [[-78.4, 2.1 - 4.2 * k, 128.5], [-78.4, 2.6 - 4.2 * k, 118], [-81, 10 - 3 * k, 104 - 3 * k], [-86, 22, 96 - 5 * k], [sc[0], sc[1] - 1.5 + 3 * k, sc[2] + 3.4 - 6.8 * k]], k, 2));
}
// Fixation d'un SR-3iA sur son support, et du 3R (× 0,75) : étape 7, 2026-12-10. FANUC B-84024EN : § 1.2 et fig. 1.2 (a) (p. 4 : quatre trous φ 9 débouchants, 120 × 120 mm, soit à
// 60 mm de l'axe 1) ; § 1.2.1 et fig. 1.2.1 (a) (p. 10) : « quatre vis M8 × 30 (résistance à la traction 1200 N/mm² ou plus) et rondelles livrées avec le robot, serrées à 28 N·m ».
// La CAO ne dessine que quatre têtes (φ 14 × 6, décalées de 2 à 4 mm des places du manuel, sans rondelle ni tige) : elles sont retirées du segment 0 (leurs triangles, dans la matière
// « acier »), et remplacées par de vraies vis à six pans creux ISO 4762 (tête φ 13 × 8 pour la M8, φ 10 × 6 pour la M6) sur une rondelle, la tige plantée dans le support. DÉDUIT : les
// dimensions de la rondelle (le manuel ne les donne pas ; ISO 7089, 8,4 / 16 × 1,6 pour la M8, 6,4 / 12 × 1,6 pour la M6). La semelle de la CAO est pleine (pas de trou) : la tige y est
// noyée, la coupe de l'écorché la montre au centre de la section. o : mod (modèle), d (taille), L (longueur sous tête), z (dessus de la semelle), pts (axes des vis), cao (centres des têtes de
// la CAO), rc et hc (leur rayon et leur hauteur), fi (préfixe des fiches), up (course des vis dans la vue éclatée ; les rondelles font la moitié). Le fantôme n'a que les têtes de la CAO retirées.
// Le LR Mate (build6R) s'en sert aussi, avec cao: [] : son pied est déjà percé des quatre trous φ 11 et ne porte aucune tête, la tige le traverse (taille M10 : [FANUC-LR] fig. 1.2 (a), DÉDUITE).
function visSemelle(K, M, seg0, root, o) {
  const aciers = new Set(glbGroupe(o.mod, 'seg0').filter(e => e.m.name.replace(/#\d+$/, '') === 'acier').map(e => e.g));
  seg0.traverse(m => {
    if (!m.isMesh || !aciers.has(m.geometry)) return;
    const g = m.geometry; let c = g.userData.sansTetes;
    if (!c) {                                                                  // une seule fois par géométrie : index sans les triangles des têtes (mêmes sommets)
      const P = g.attributes.position, I = g.index.array, keep = [], v = new THREE.Vector3();
      for (let i = 0; i < I.length; i += 3) {
        let x = 0, y = 0, tete = true;
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, I[i + k]); x += v.x / 3; y += v.y / 3; tete = tete && v.z > o.z - 0.05 && v.z < o.z + o.hc + 0.05; }
        if (!(tete && o.cao.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < o.rc + 0.5))) keep.push(I[i], I[i + 1], I[i + 2]);
      }
      c = g.userData.sansTetes = { g };
      if (keep.length < I.length) {
        const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
        n.setIndex(new THREE.BufferAttribute(new I.constructor(keep), 1)); n.computeBoundingSphere(); c.g = n;
      }
    }
    m.geometry = c.g;
  });
  if (!K.live) return;
  const { dk, k, w } = { 10: { dk: 16, k: 10, w: [10.5, 20, 2] }, 8: { dk: 13, k: 8, w: [8.4, 16, 1.6] }, 6: { dk: 10, k: 6, w: [6.4, 12, 1.6] } }[o.d], zt = o.z + w[2];      // zt : dessous de la tête
  const vis = groupePose(root, o.fi + 'vis_semelle', [[0, 0, 1], o.up, 0]), rondelles = groupePose(root, o.fi + 'rondelle_semelle', [[0, 0, 1], o.up / 2, 0]);
  o.pts.forEach(([x, y]) => {
    rondelles.add(at(pxRev([[w[0] / 2, 0], [w[1] / 2, 0], [w[1] / 2, w[2]], [w[0] / 2, w[2]], [w[0] / 2, 0]], M.metal, { open: true, f: 0.15, seg: 40 }), x, y, o.z));
    const t = pxVis(dk / 2, [x, y, zt], [0, 0, 1], M.metal); t.scale.z = k / (1.1 * dk / 2);       // pxVis a une tête de 1,1 r : mise à la hauteur de la norme
    vis.add(t, tigeVis(K, o.d, o.L, M.metal, [x, y, zt]));
  });
}
// Petites pièces du 3R sur ses carters (étape 7, 2026-12-10), dans l'atelier et l'inspecteur. Le 3R n'a pas de fabricant : son carénage est celui du SR-3iA à l'échelle
// 0,75 (modèle r3), donc ses détails sont ceux du SR-3iA (FANUC B-84024EN, voir buildScara) × 0,75 ; tout est DÉDUIT pour le 3R (docs/INTERIEURS.md, « 3R : visserie… »).
// Ne sont posées que les pièces qui ont un sens avec ce qu'il y a dedans. Les FHA-C mini des axes 1 et 2 sont des blocs fermés (protection IP44, bague d'étanchéité sur
// la sortie, ni orifice ni consigne de regraissage : [HD-FHA] p. 7 note 6 et p. 37) et le CSF-5-30-2XH-F de l'axe 3 part d'usine graissé ([HD-MINI] p. 173) : AUCUN bouchon
// de graissage, à la différence du SR-3iA. Pas de raccords d'air sur la plaque arrière : l'arbre creux du FHA-8C (φ 6,2) ne passe que les deux câbles (cables3R). Pas de
// butée de l'axe 1 : le bras 1 repose sur le socle sans jour (z 132) et, à ±170°, le dos est pris par le coffret et la gaine.
// Les positions sont celles du SR-3iA × 0,75, vérifiées sur le modèle r3 par sondes de surface ; le bras 2 est raccourci de 20 mm au-delà de x = 102 (J2_link,
// faire_atelier_glb.py) : x 123 → 103. Chaque groupe est « posé » : l'écorché en coupe (09_coupe.js) le coupe avec son carter ; userData.ex : la vue éclatée de l'inspecteur le sort.
function pieces3R(K, M, P) {
  const { root, j1, j2, j3 } = P, L1 = R3.L1, L2 = R3.L2;
  // Vis à six pans creux M3 : ISO 4762, tête φ 5,5 × 3, soit la M4 du SR-3iA × 0,75 ramenée à la taille normalisée voisine. Tête posée en p sur la face, sortant le long de d
  // (unitaire), enfoncée de 0,2 mm dans la face pour qu'aucun jour ne se voie sur les arrondis
  const vis = (g, p, d) => g.add(...visTige(K, M, 3, 10, [p[0] - 0.2 * d[0], p[1] - 0.2 * d[1], p[2] - 0.2 * d[2]], d));
  // Repère de calage (« scribe mark », FANUC fig. 8.3 (a)) : trait gravé de 0,7 mm de large (0,9 × 0,75), le long de z (ou de la génératrice d'un cône, pente en rad), à la
  // distance r de l'axe de centre (x0, 0), à l'azimut az (90° : côté +y, comme le SR-3iA) ; il est aligné avec son vis-à-vis quand l'axe est à zéro. mat : sombre, clair sur le collier noir.
  const rep = (parent, r, z0, z1, x0 = 0, pente = 0, mat = M.dark, az = 90) => {
    const m = box(0.7, 0.3, (z1 - z0) / Math.cos(pente), mat), pivot = at(new THREE.Group(), x0, 0, 0);
    m.position.set(0, r, (z0 + z1) / 2); m.rotation.x = -pente; m.userData.coupe = 'pose'; pivot.rotation.z = (az - 90) * DEG; pivot.add(fi(m, 'r3_repere_calage')); parent.add(pivot);
  };
  // Vis du capot du bras 2 (SR-3iA : quatre vis A290-7116-X409 par-dessous, fig. 7.3.2 (a) vue A) : SR-3iA [43,9 ; ±52] et [164 ; ±47,8] × 0,75, sous le dessus plat du bras (z 168)
  const vc = groupePose(j2, 'r3_vis_capot', [[0, 0, -1], 40, 0]);                    // le capot (site) monte de 172,5 : les vis descendent
  [[32.9, 39], [32.9, -39], [103, 35.85], [103, -35.85]].forEach(([x, y]) => vis(vc, [x, y, 168], [0, 0, -1]));
  // Vis du couvercle du réducteur J2, sous le bras 1 (SR-3iA : quatre vis sur r 40, à −19°, 70°, 161° et −109° autour de l'axe J2) : r 30, sous le disque de fonderie (z 122,25)
  const v2 = groupePose(j1, 'r3_vis_couvercle_j2', [[0, 0, -1], glbGroupe('r3', 'couvercle_j2').length ? 127.5 : 60, 0]);     // site : plus loin que le couvercle (82,5), qui descend après elles
  [-19, 70, 161, -109].forEach(a => vis(v2, [L1 + 30 * Math.cos(a * DEG), 30 * Math.sin(a * DEG), 122.25], [0, 0, -1]));
  // Vis de la plaque arrière du coffret (SR-3iA : quatre vis M4 × 12 à 50,3 mm de l'axe, z 237 et 372 du repère de la rehausse, déduites) : y ±37,7 ; z 15,75 et 117, sur la face plane (x −99)
  // Site : la plaque est une pièce à part, qui porte ses vis (têtes et tiges M3 × 10, faites avec elle : socle_bras1_sr3ia) et part avec elles ; seul le fichier autonome les dessine ici
  if (!glbGroupe('r3', 'plaque_ar').length) {
    const vp = groupePose(root, 'r3_vis_plaque_ar', [[-1, 0, 0], 60, 0]);
    [[37.7, 15.75], [-37.7, 15.75], [37.7, 117], [-37.7, 117]].forEach(([y, z]) => vis(vp, [-99, y, z], [-1, 0, 0]));
  }
  // Repères de calage, côté +y comme le SR-3iA : J1 (socle r 49,5 / bras 1 r 48), J2 (bras 1 r 43,5 / moyeu du bras 2 r 46,1), J3 (boîtier de broche r 18 du site, ou nez conique de la CAO,
  // de r 12 à 13,9 / arbre r 9). Rayons et hauteurs lus sur le modèle
  const site = glbGroupe('r3', 'bras2').length > 0;
  rep(root, 49.5, 127, 131.2); rep(j1, 48, 134.6, 138.4);
  rep(j1, 43.5, 145.1, 148.9, L1); rep(j2, 46.12, 156, 160);
  if (site) { rep(j2, 18, 145.4, 150.4, L2); rep(j3, 9, 137.6, 142.6); } else { rep(j2, 12.93, 144, 148.5, L2, Math.atan2(14, 34)); rep(j3, 9, 127, 132); }
  // Vis des actionneurs creux, site seul (la coque et les actionneurs réels y sont) ; places : perçages de catalogue des FHA-C mini ([HD-FHA] p. 9), tailles et longueurs DÉDUITES, têtes ISO 4762.
  //   J1 : la bride carrée du FHA-11C est vissée sous la portée du fût (faire_atelier_glb.py, PORTEE_3R) par quatre M4 × 20 posées par-dessous ; le moyeu du bras 1, sur sa bride de sortie, par six M4 × 12 ;
  //   J2 : le FHA-8C est porté par le bras 2 (quatre M3 × 16 dans le fond de son moyeu), sa bride de sortie, vers le bas, est vissée au toit du bras 1 par six M3 × 10, par-dessous.
  if (!site) return;
  const visser = (parent, fiche, ex, x0, r, a0, n, z, sens, d, L) => { const g = groupePose(parent, fiche, ex);
    for (let k = 0; k < n; k++) { const a = (a0 + 360 / n * k) * DEG; g.add(...visTige(K, M, d, L, [x0 + r * Math.cos(a), r * Math.sin(a), z], [0, 0, sens])); } };
  visser(root, 'r3_vis_actionneur_j1', [[0, 0, -1], 60, 0], 0, 35, 75, 4, 102, -1, 4, 20); visser(j1, 'r3_vis_sortie_j1', [[0, 0, 1], 45, 0], 0, 16.5, 30, 6, 136.5, 1, 4, 12);
  visser(j2, 'r3_vis_actionneur_j2', [[0, 0, 1], 60, 0], 0, 29, 45, 4, 171.5, 1, 3, 16); visser(j1, 'r3_vis_sortie_j2', [[0, 0, -1], 30, 0], L1, 12.75, 30, 6, 143, -1, 3, 10);
}
// Porte-outil du 3R (DÉDUIT) : équerre d'aluminium usinée de 8 mm, vissée sous la bride de l'arbre (quatre M4 sur φ 28), déportée de L3 et fendue au bout ; une vis de pincement M4 y serre le
// porte-outil φ 16, commun au stylo, aux buses et à la ventouse. Le stylo coulisse dans une douille à ressort : pousse verticale de quelques newtons, la pointe suit la feuille. z : dessus de la
// bride de l'arbre zf ; pointe en z = 0. Rend le groupe du stylo (planarTools l'éteint quand un autre outil est pris).
function porteOutil3R(K, M, j3, L3, zf) {
  const m = k => K.live ? M[k] : M.shell, rb = 8, e = 0.8, eq = fi(new THREE.Group(), 'equerre'), po = fi(new THREE.Group(), 'porte_stylo'), pen = at(new THREE.Group(), L3, 0, 0);
  const H = hull2(pxDisc(20, 72).concat(pxDisc(14, 56).map(p => [p[0] + L3, p[1]]))), bout = p => p[0] > L3 + 10.8, i0 = H.findIndex((p, i) => bout(p) && !bout(H[(i + H.length - 1) % H.length])), C = [];
  for (let k = 0; k < H.length; k++) { const p = H[(i0 + k) % H.length]; if (!bout(p)) C.push(p); }
  const t0 = Math.asin(e / rb), fente = []; for (let k = 0; k <= 40; k++) { const t = -t0 - k / 40 * (2 * Math.PI - 2 * t0); fente.push([L3 + rb * Math.cos(t), rb * Math.sin(t)]); }
  C.push([L3 + 12, -9], [L3 + 21, -9], [L3 + 22, -8], [L3 + 22, -e], ...fente, [L3 + 22, e], [L3 + 22, 8], [L3 + 21, 9], [L3 + 12, 9]);
  const poche = hull2(pxDisc(7, 28).map(p => [p[0] + 31, p[1]]).concat(pxDisc(5.2, 28).map(p => [p[0] + L3 - 21, p[1]])));
  eq.add(at(usine('r3-equerre', m('alu'), u => u.plaque(C, 8, { trous: [45, 135, 225, 315].map(a => ({ x: 14 * Math.cos(a * DEG), y: 14 * Math.sin(a * DEG), r: 2 })), poches: [{ P: poche }] })), 0, 0, zf - 8)); j3.add(eq);
  // porte-outil commun aux outils : queue φ 16 serrée dans l'équerre, collerette contre elle ; le nez φ 12 est au stylo (il part avec lui)
  po.add(at(pxRev([[13, zf - 24, 1], [13, zf - 20.5], [12.2, zf - 20], [12.2, zf - 18.6], [13, zf - 18.1], [13, zf - 8, 0.8], [rb - 0.02, zf - 8], [rb - 0.02, zf + 2.4, 0.8]], m('metal'), { f: 0.4, seg: 44 }), L3, 0, 0)); j3.add(po);
  if (K.live) {
    const v = fi(new THREE.Group(), 'r3_vis_bride'); j3.add(v);
    [45, 135, 225, 315].forEach(a => { const x = 14 * Math.cos(a * DEG), y = 14 * Math.sin(a * DEG), t = visTige(K, M, 4, 14, [x, y, zf + 8]); v.add(...t); });
    v.add(pxVis(3.5, [L3 + 16.5, 9, zf - 4], [0, 1, 0], M.metal), at(cyl('y', 2, 2 * e + 0.4, M.metal, { c: 1, f: 0.1 }), L3 + 16.5, 0, zf - 4)); fondre(K, v);
  }
  // stylo : pointe à bille, corps, bague ; douille à ressort ; corps et bouton au-dessus de l'équerre
  const st = fi(new THREE.Group(), 'stylo'), rev = (P, mt, f, seg = 32) => pxRev(P, m(mt), { f, seg });
  st.add(rev([[0.35, 0], [0.8, 1], [1.15, 4], [2.1, 9.4], [2.1, 10.4]], 'metal', 0.12, 20), rev([[2.3, 10.2], [4.5, 18.6], [4.9, 20], [4.9, 26]], 'dark', 0.4), rev([[5.15, 20.8], [5.15, 22.4]], 'tool', 0.2),
    rev([[5.6, zf + 2.2], [5.6, zf + 28], [4.4, zf + 31]], 'dark', 0.6), rev([[5.8, zf + 6], [5.8, zf + 7.6]], 'tool', 0.2), rev([[2.6, zf + 30.6], [2.6, zf + 35.4, 0.8]], 'metal', 0.3, 20));
  pen.add(st);
  const dou = fi(new THREE.Group(), 'porte_stylo'); dou.add(pxRev([[5.3, 30.2], [8.6, 30.2], [8.6, zf - 25], [7.8, zf - 24], [5.3, zf - 24]], m('alu'), { f: 0.5, seg: 36, open: true }), pxRev([[5, 24.6], [7.4, 24.6], [7.4, 26], [5, 26]], m('metal'), { f: 0.2, seg: 28, open: true }));
  dou.add(pxRev([[6, 30], [6, zf - 23.8]], m('metal'), { f: 0.4, seg: 32 })); if (K.live) dou.add(at(helix(6.3, 4.4, 3.5, 0.55, M.metal), 0, 0, 25.9)); pen.add(dou);
  if (K.live) { fondre(K, st); fondre(K, dou); }
  j3.add(pen); return pen;
}
// 3R : FANUC SR-3iA à l'échelle 0,75, bras ramenés à L1 = 170 et L2 = 130 (outils/modeles/faire_atelier_glb.py). θ3 fait tourner, dans le bout du bras 2, un arbre de broche qui ne
// coulisse pas (la tige du SCARA n'existe pas ici) ; sous sa bride, une équerre de L3 = 80 mm déporte le stylo de l'axe : c'est ce décalage qui fait du SCARA un 3R plan.
function build3R(M, K) {
  const R = R3, root = new THREE.Group(), zf = 70; root.userData.seg = 0; K.mot = [];
  const P = (k, g) => glbPiece(K, M, 'r3', 'seg' + k, g);
  // Semelle : quatre vis M6 × 25 et leurs rondelles, aux places du SR-3iA × 0,75 (déduites) ; têtes de la CAO retirées (visSemelle)
  visSemelle(K, M, P(0, root), root, { mod: 'r3', d: 6, L: 25, z: 9, pts: [[-45, -45], [-45, 45], [45, -45], [45, 45]], cao: [[-48, -43.5], [-48, 43.5], [45, -43.5], [45, 43.5]], rc: 5.25, hc: 4.5, fi: 'r3_', up: 60 });
  // Carénage creux du site (étape 7, 2026-12-10) : le socle, son coffret arrière et la plaque arrière, le bras 1, le capot de l'axe 1, le couvercle de l'axe 2 et le capot du bras 2
  // sont de vraies coques de fonderie de 2,4 mm (outils/modeles/faire_atelier_glb.py : socle_bras1_sr3ia et capot_sr3ia, avec les cotes de socle_3r et capot_3r : celles du SR-3iA
  // × 0,75, déduites). Le fichier autonome garde les carters pleins de la CAO, dans les segments. Les pièces démontables partent comme celles du SR-3iA (buildScara), aux distances × 0,75.
  const fonte3 = glbGroupe('r3', 'socle').length > 0;
  let plaqueAr = null;
  if (fonte3) {
    ['socle', 'coffret'].forEach(n => piecePosee(K, M, 'r3', n, root, 'fonte'));
    plaqueAr = piecePosee(K, M, 'r3', 'plaque_ar', root, 'fonte', [[-1, 0, 0], 127.5, 0]);
  }
  dosSocleSR(K, M, plaqueAr || root, root, { s: 0.75, x: -99, y: 27, z: 90, terre: [33.5, 44], recul: 62 });       // câble de la baie et borne de terre : ceux du SR-3iA × 0,75, sans air ; recul : le câble passe derrière la réglette des ateliers (x −170 à −146)
  if (K.live) { const vt = groupePose(plaqueAr || root, 'r3_vis_trappe'); [[-27, 19], [10.4, 19], [-27, 59], [10.4, 59]].forEach(([y, z]) => vt.add(pxVis(2.1, [-108.7, y, z], [-1, 0, 0], M.metal))); fondre(K, vt); }
  // Site : actionneurs creux Harmonic Drive FHA-11C-50 (axe 1) et FHA-8C-50 (axe 2), les câbles de l'axe 3 passent par leur arbre creux ; axe 3 : courroie3R. pos : face de la bride de sortie, contre
  // le moyeu du bras 1 (z 127,5) et sur le toit du bras 1 (z 148,5). Le FHA-11C est tourné de 120° sur son axe : la boîte de ses câbles, qui dépasse du carré de 60 jusqu'à r 57,7,
  // loge alors dans le bossage arrière du socle, ses câbles vers la fenêtre du coffret, et ses quatre trous de bride tombent entre les nervures de la portée
  axe(K, M, 0, root, { pos: [0, 0, 127.5], dir: [0, 0, -1], rg: 34, lg: 13, rm: 26, lm: 56, rad: 75, bs: 34, fha: 'fha11', roll: 120 });
  K.joint(0, root, { pos: [0, 0, 300], axis: [0, 0, 1], d0: [1, 0, 0], r: 96, lab: [-30, -80, 320] });
  const j1 = new THREE.Group(); j1.userData.seg = 1; root.add(j1); P(1, j1);
  if (glbGroupe('r3', 'bras1').length > 0) {                               // bras 1 (coque de fonderie), capot de l'axe 1 (se lève de 97,5) et couvercle de l'axe 2 (descend de 82,5, après ses vis)
    piecePosee(K, M, 'r3', 'bras1', j1, 'fonte');
    visCarterSR(K, M, piecePosee(K, M, 'r3', 'capot_j1', j1, 'coque', [[0, 0, 1], 97.5, 0]), 'r3_vis_capot_j1', 3, 10, 3, [[-11.59, 26.04, 175.5], [-26.04, -11.59, 175.5], [11.59, -26.04, 175.5], [26.04, 11.59, 175.5]]);
    piecePosee(K, M, 'r3', 'couvercle_j2', j1, 'fonte', [[0, 0, -1], 82.5, 0]);
  }
  ringAt(K, M, 0, j1, 'z', 50, [0, 0, 126]);
  // Axe 2 : l'actionneur est porté par le bras 2 et tourne avec lui ; sa bride de sortie, vers le bas, est vissée au bras 1 (inv : vue du bras 2, elle tourne de −q2)
  const j2 = at(new THREE.Group(), R.L1, 0, 0); j2.userData.seg = 2; j1.add(j2); P(2, j2);
  axe(K, M, 1, j2, { pos: [0, 0, 148.5], dir: [0, 0, 1], rg: 30, lg: 12, rm: 22, lm: 44, rad: 60, bs: 30, fha: 'fha8', inv: true });
  // Corps du bras 2. Site : cuve de fonderie de 2,4 mm (groupe « bras2 »), avec le siège de l'actionneur, le boîtier de broche et les bossages de la platine du moteur 3
  if (glbGroupe('r3', 'bras2').length > 0) glbPiece(K, M, 'r3', 'bras2', j2).userData.coupe = 'fonte';
  const capot = glbGroupe('r3', 'capot2').length > 0;                      // capot du bras 2 (coque) et ce qu'il emporte : se lève de 172,5 après ses quatre vis
  const porteCapot = capot ? piecePosee(K, M, 'r3', 'capot2_dessus', piecePosee(K, M, 'r3', 'capot2', j2, 'coque', [[0, 0, 1], 172.5, 0]), 'pose') : j2;
  if (K.live) { const pr = groupePose(porteCapot, 'r3_connectique'); pr.add(priseRonde(M, [50.5, 0, 300.6 + (capot ? 1.2 : 0)], 6.2)); fondre(K, pr); }
  if (capot) visCarterSR(K, M, porteCapot, 'r3_vis_panneau', 3, 6, 2.2, [[36.5, -14, 301.44, -0.079], [36.5, 14, 301.44, -0.079], [64.5, -14, 301.12, 0.118], [64.5, 14, 301.12, 0.118]]);
  const gaine = gaineSR(K, M, { root, j1, j2, porte: porteCapot }, { s: 0.75, x: -78.4, z: 127.5, zc: 290.25, h0: 190 });
  gaine(0, 0); K.spin.push({ maj: q => gaine(q[0], q[1]) });
  ringAt(K, M, 1, j2, 'z', 48, [0, 0, 146]);
  axe(K, M, 2, j2, { pos: [R.L2 - 52, 0, 175], dir: [0, 0, 1], rg: 16, lg: 7, rm: 13, lm: 32, rad: 72, bs: 26, red: 'hd5xh', mot: 'servo22', yr: C3R.zs - 175, ym: C3R.zs - 175 + 15.7 + C3R.ep });
  if (K.live) { courroie3R(K, M, j2, R.L2); cables3R(K, M, { root, j1, j2 }); }
  K.joint(1, j1, { pos: [R.L1, 0, 330], axis: [0, 0, 1], d0: [1, 0, 0], r: 82, lab: [R.L1, -70, 350] });
  const j3 = at(new THREE.Group(), R.L2, 0, 0); j3.userData.seg = 3; j2.add(j3); P(3, j3);
  ringAt(K, M, 2, j3, 'z', 19.3, [0, 0, zf + 4]);
  if (K.live) pieces3R(K, M, { root, j1, j2, j3 });                          // visserie, repères de calage (étape 7)
  K.joint(2, j2, { pos: [R.L2, 0, zf + 6], axis: [0, 0, 1], d0: [1, 0, 0], r: 60, lab: [R.L2 + 10, -58, zf + 30] });
  const pen = porteOutil3R(K, M, j3, R.L3, zf);
  const tools = planarTools(M, R.L3, pen, j3, K.live, zf - 24);
  const tcp = at(new THREE.Object3D(), R.L3, 0, 0); tcp.name = 'tcp'; j3.add(tcp);
  K.triad(j1, 80); K.triad(j2, 64); K.triad(j3, 50);
  const zA = 140, zB = 160;
  K.bone(root, [0, 0, 0], [0, 0, zA]); K.sym(root, [0, 0, zA - 20], [0, 0, 1]);
  K.bone(j1, [0, 0, zA], [R.L1, 0, zA], T.skC1); K.sym(j1, [R.L1, 0, zB], [0, 0, 1]); K.dim(j1, [R.L1 / 2, 0, zA], `L<sub>1</sub> · ${R.L1} mm`, 'c1');
  K.bone(j2, [0, 0, zA], [0, 0, zB]); K.bone(j2, [0, 0, zB], [R.L2, 0, zB], T.skC2); K.sym(j2, [R.L2, 0, zf + 50], [0, 0, 1]); K.dim(j2, [R.L2 / 2, 0, zB], `L<sub>2</sub> · ${R.L2} mm`, 'c2');
  K.bone(j3, [0, 0, zB], [0, 0, zf - 4]); K.bone(j3, [0, 0, zf - 4], [R.L3, 0, zf - 4]); K.bone(j3, [R.L3, 0, zf - 4], [R.L3, 0, 0]); K.dim(j3, [R.L3 / 2, 0, zf - 4], `L<sub>3</sub> · ${R.L3} mm`);
  return { root, tcp, tool: tools.set, cupZ: tools.cupZ, souffle: tools.souffle, set(q) { j1.rotation.z = q[0] * DEG; j2.rotation.z = q[1] * DEG; j3.rotation.z = q[2] * DEG; gaine(q[0], q[1]); } };
}
const BUILD = { r2: build2R, r3: build3R, scara: buildScara, r6: build6R, delta: buildDelta };

// Repères base et outil (ISO 9787), communs à tous les robots. Longueur des flèches (mm) et rayon, par robot ; défaut pour un robot sans entrée.
// Base : à l'origine du modèle géométrique, c'est-à-dire là où fk mesure X, Y, Z (surface de fixation, Z vers le robot, X vers l'avant).
// Outil : attaché au nœud « tcp » du modèle, il suit donc le point piloté ET son orientation sans aucun calcul par image.
const FRAME_SIZE = { r2: { base: 120, tool: 60, r: 2.4 }, r3: { base: 120, tool: 50, r: 2.4 }, scara: { base: 140, tool: 75, r: 3 }, r6: { base: 160, tool: 85, r: 3 }, delta: { base: 180, tool: 80, r: 3 } }, FRAME_DEFAULT = { base: 140, tool: 75, r: 3 };
function addFrames(R) {
  const sz = FRAME_SIZE[R.id] || FRAME_DEFAULT, tcp = R.body.root.getObjectByName('tcp');
  if (!tcp) throw new Error(`Robot « ${R.id} » : le modèle 3D n'a pas de nœud « tcp » (repère outil impossible).`);
  // xray : les flèches restent visibles à travers les carters (l'origine de la base est enfouie dans le socle, la pointe du 2R sous la feuille)
  // Étiquette « Base » / « Outil » : premier choix au bout de l'axe X (base) ou Y (outil), car sous la pointe de l'outil se trouvent déjà les repères « Z 210 » des traits de rappel.
  // Si une autre étiquette occupe la place, placeFrameLabels essaie le bout des deux autres axes puis des décalages en pixels, et masque l'étiquette s'il n'y a aucune place libre.
  const mk = (len, nom, premier) => {
    const t = triad(len, sz.r, true);
    const bouts = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(ax => { const a = at(new THREE.Object3D(), ...ax.map(v => v * len * 1.1)); t.add(a); return a; });
    const L = label('frm', nom, bouts[premier], R.id);
    L.org = t; L.ends = bouts; L.ord = [premier, ...[0, 1, 2].filter(i => i !== premier)];
    L.sx = new Float64Array(3); L.sy = new Float64Array(3); L.ok = [false, false, false]; L.ox = 0; L.oy = 0; L.ci = 0; L.lx = NaN; L.ly = NaN;
    return t;
  };
  R.frameBase = mk(sz.base, 'Base', 0); R.g3.add(R.frameBase);
  // Orientation locale du repère outil dans le nœud tcp : le nœud est rigide avec l'outil, cette rotation est donc constante.
  // On la déduit une fois, à la posture de départ, de toolR ; le contrôle ?debug la vérifie ensuite sur 500 postures.
  const wq = new THREE.Quaternion(), tq = new THREE.Quaternion(), m4 = new THREE.Matrix4(), r = R.toolR(R.q0);
  R.body.set(R.q0); R.g3.updateMatrixWorld(true); tcp.getWorldQuaternion(wq);
  m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1); tq.setFromRotationMatrix(m4);
  R.frameTool = mk(sz.tool, 'Outil', 1); R.frameTool.quaternion.copy(wq.invert().multiply(tq)); tcp.add(R.frameTool);
}

// Quadrillage de 100 mm et axes X / Y gradués, pour lire la position de l'outil d'un coup d'œil.
// 2R : imprimé sur la feuille de la table à dessin. SCARA : sur le plateau de l'établi. 6 axes : sur le sol, avec le marquage de portée.
// Delta : sur la table de travail, 1 000 mm sous le plan des moteurs. z : hauteur du quadrillage dans le repère base (0 si absente) ; blob : null = pas d'ombre de contact (robot suspendu).
const CELL = { r2: { S: 840, ax: 372, tk: 300, paper: true, blob: [0, 330] }, r3: { S: 840, ax: 372, tk: 300, paper: true, blob: [0, 330] }, scara: { S: 1100, ax: 488, tk: 400, fade: 0.88, blob: [-40, 560] }, r6: { S: 2400, ax: 880, tk: 800, fade: 0.72, ring: 690, blob: [0, 520] },
  delta: { S: 1200, ax: 520, tk: 500, fade: 0.92, z: DELTA_SITE.tableZ, blob: null } };
function gridTexture(o) {
  const N = 2048, S = o.S, k = N / S, h = S / 2, lim = Math.floor(h / 100) * 100, u = Math.max(0.36, S / 2400), w = o.paper ? 2 : 1, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), P = (wx, wy) => [N / 2 + wx * k, N / 2 - wy * k];
  if (o.paper) { x.fillStyle = '#F1F0EA'; x.fillRect(0, 0, N, N); }
  x.strokeStyle = o.paper ? '#5E6873' : decorInk();
  for (let v = -lim; v <= lim; v += 100) {
    x.globalAlpha = o.paper ? 0.8 : v % 500 === 0 ? 0.9 : 0.4; x.lineWidth = 1.5 * w; x.beginPath();
    x.moveTo(...P(v, -lim)); x.lineTo(...P(v, lim)); x.moveTo(...P(-lim, v)); x.lineTo(...P(lim, v)); x.stroke();
  }
  x.globalAlpha = 1;
  if (o.ring) {                                               // bande jaune / noire au rayon de portée maximale
    const n = 96, rm = (o.ring + 20) * k; x.lineWidth = 40 * k;
    for (let i = 0; i < n; i++) { x.strokeStyle = i % 2 ? '#1B1E22' : '#F2C230'; x.beginPath(); x.arc(N / 2, N / 2, rm, i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2 + 0.002); x.stroke(); }
  }
  x.textBaseline = 'middle';
  [['X', '#E5484D', 1, 0], ['Y', '#2EA866', 0, 1]].forEach(([t, col, ux, uy]) => {
    x.strokeStyle = x.fillStyle = col; x.lineWidth = 4 * w; x.lineCap = 'round';
    x.beginPath(); x.moveTo(...P(0, 0)); x.lineTo(...P(ux * o.ax, uy * o.ax)); x.stroke();
    const [hx, hy] = P(ux * (o.ax + 25 * u), uy * (o.ax + 25 * u)); x.beginPath();
    if (ux) { x.moveTo(hx, hy); x.lineTo(hx - 24 * w, hy - 12 * w); x.lineTo(hx - 24 * w, hy + 12 * w); } else { x.moveTo(hx, hy); x.lineTo(hx - 12 * w, hy + 24 * w); x.lineTo(hx + 12 * w, hy + 24 * w); }
    x.fill();
    x.textAlign = 'center'; x.font = `700 ${34 * w}px Inter, system-ui, sans-serif`;
    if (ux) x.fillText(t, P(o.ax + 25 * u, 0)[0] + 26 * w, P(0, 0)[1]); else x.fillText(t, P(0, 0)[0] + 30 * w, P(0, o.ax + 25 * u)[1] + 4);
    x.font = `600 ${22 * w}px Inter, system-ui, sans-serif`;
    for (let v = 100; v <= o.tk; v += 100) {
      const [px, py] = P(ux * v, uy * v), tk = 8 * w; x.lineWidth = 3 * w; x.beginPath();
      if (ux) { x.moveTo(px, py - tk); x.lineTo(px, py + tk); x.stroke(); x.textAlign = 'center'; x.fillText(String(v), px, py + 26 * w); }
      else { x.moveTo(px - tk, py); x.lineTo(px + tk, py); x.stroke(); x.textAlign = 'right'; x.fillText(String(v), px - 16 * w, py); }
    }
  });
  if (o.fade) {
    x.globalCompositeOperation = 'destination-in';
    const g = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); g.addColorStop(0, '#000'); g.addColorStop(o.fade, '#000'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = T.qs ? T.qs.aniso : 16; if (o.paper) t.encoding = THREE.sRGBEncoding; return t;
}
// Ombre de contact : une tache douce sous le pied du robot
function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(20,23,26,.5)'); g.addColorStop(0.45, 'rgba(20,23,26,.28)'); g.addColorStop(1, 'rgba(20,23,26,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
// ---------- Cellules : une situation de travail autour de chaque robot ----------
const TRAY = [300, 200], PAD = [300, -200], BELT = { x0: 60, x1: 700, y: -400, w: 92, z: 60 }, PIECE_H = 60, GRASP = 40;   // GRASP : hauteur de prise au-dessus du pied de la pièce
// Hauteur de la surface de l'établi du SCARA sous un point : porte-pièces, plaque de dépose, convoyeur ou plateau
function restZ(x, y) {
  if (Math.abs(x - TRAY[0]) < 105 && Math.abs(y - TRAY[1]) < 55) return 40;
  if (Math.abs(x - PAD[0]) < 60 && Math.abs(y - PAD[1]) < 60) return 10;
  if (x > BELT.x0 && x < BELT.x1 && Math.abs(y - BELT.y) < BELT.w / 2) return BELT.z;
  return 0;
}
// Décor propre à chaque robot, appelé par buildEnv : ENV[id](ctx). Un robot sans entrée est refusé, jamais remplacé par le décor d’un autre.
const ENV = {
  r3(ctx) { ENV.r2(ctx); },                                          // le 3R écrit sur la même table à dessin que le 2R
  r2({ R, dm, grp, put, surf, legs, rect }) {
    // Table à dessin : la feuille porte le quadrillage, le trait d'encre se dessine dessus
    const wood = photoUp(surf(dm('#B9AF9C', false, 0.72), '#5C554A'), 'usure', { nomap: true }), dark = photoUp(dm('#3B4047', false, 0.6, 0.3), 'usure', { nomap: true });
    put(grp(at(slab(rect(-500, -470, 620, 470, 46), 36, wood, 5), 0, 0, -18), ...legs([[-440, -410], [560, -410], [-440, 410], [560, 410]], 52, 700, -36, dark)));
    put(grp(...[[-405, -405], [405, -405], [-405, 405], [405, 405]].map(([x, y]) => at(cyl('z', 11, 4, dark, { f: 1.5 }), x, y, 0.4))));
    R.floorZ = -736;
  },
  scara({ R, dm, grp, put, surf, legs, rect }) {
    // Établi : porte-pièces, plaque de dépose, petit convoyeur
    const top = photoUp(surf(dm('#AEB4BA', false, 0.62), '#4B515A'), 'usure', { nomap: true }), frame = photoUp(dm('#2C3036', false, 0.6, 0.3), 'usure', { nomap: true });
    put(grp(at(slab(rect(-570, -640, 790, 640, 44), 40, top, 5), 0, 0, -20), ...legs([[-510, -580], [730, -580], [-510, 580], [730, 580]], 60, 760, -40, frame)));
    // Porte-pièces, plaque de dépose et convoyeur (src/postes/cellule.js) : dessus aux hauteurs de restZ ; fondus par matière, et bas : ils ne cachent jamais le robot
    const pose = faire => { const g = new THREE.Group(); faire(g, pxAdd(g)); const f = pxOmbres(put(pxFondre(g))); f.userData.prop = true; };
    pose((g, A) => pxPortePieces(A, TRAY[0], TRAY[1], 40)); pose((g, A) => pxDepose(A, PAD[0], PAD[1], 10));
    pose(g => pxConvoyeur(g, BELT.x0, BELT.x1, BELT.y - BELT.w / 2, BELT.y + BELT.w / 2, BELT.z, false, 0, true));
    R.floorZ = -800;
  },
  r6({ R, dm, grp, put, surf, rect }) {
    // Cellule : sol, palette, barrière basse sur l'arrière et sur un côté (jamais devant les vues prédéfinies)
    put(grp(at(slab(rect(-1310, -1310, 1310, 1310, 60), 24, surf(photoUp(dm('#E2E4E7', false, 0.92), 'beton', { r: 1 }), '#3B4048'), 4), 0, 0, -12)));
    // Demi-palette en bois (semelles, 9 dés, traverses, 5 planches clouées) et trois cartons fermés au ruban adhésif, avec leur étiquette d'expédition
    const wood = photoUp(dm('#DDD3C0', true, 0.9), 'bois', { grain: true }), woodD = photoUp(dm('#BDB29E', true, 0.92), 'bois', { grain: true }), carton = photoUp(dm('#DDD6C8', true, 0.9), 'carton');
    const tape = dm('#C3A374', true, 0.34), tapeB = dm('#E9E6DC', true, 0.3), nail = dm('#8E949B', true, 0.45, 0.9), cartonB = photoUp(dm('#C9BCA6', true, 0.92), 'carton');
    // Étiquettes d'expédition : une par colis (numéro, adresse et code à barres différents) ; quatre fois plus de points sur une machine forte, lue de près en 4K
    const etiqs = T.etiqM || (T.etiqM = [0, 1, 2].map(n => { const m = new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true, map: (() => {
      const k = machineForte() ? 4 : 1, c = document.createElement('canvas'); c.width = 192 * k; c.height = 128 * k; const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#F4F2EC'; x.fillRect(0, 0, 192, 128); x.fillStyle = '#1D2024';
      x.fillRect(10, 10, 172, 3); x.fillRect(10, 70, 172, 2); [[12, 22, 84 - 9 * n, 7], [12, 36, 60 + 14 * n, 5], [12, 47, 72 - 16 * n, 5], [12, 58, 44 + 8 * n, 5], [118, 20, 64, 42]].forEach((r, i) => { x.globalAlpha = i < 4 ? 0.75 : 1; x.fillRect(...r); });
      x.fillStyle = '#F4F2EC'; x.fillRect(122, 24, 56, 34); x.fillStyle = '#1D2024'; x.font = '700 22px Inter, sans-serif'; x.textAlign = 'center'; x.fillText(['A 07', 'C 12', 'B 31'][n], 150, 49);
      for (let i = 0, u = 12; u < 180; i++) { const w = 1 + ((i * 7 + 5 * n) % 4); x.fillRect(u, 80, w, 36); u += w + 1 + ((i * 5 + n) % 3); }                    // code à barres
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; })() }); m.userData.o0 = 1; return m; }));
    // Un carton : caisse à arêtes douces, ruban sur la fente du dessus qui retombe sur les deux petits côtés, étiquette collée sur une face, jamais tout à fait droite. o : n (étiquette), r (son angle), dx (son écart), c et t (carton, ruban)
    const colis = (lx, ly, lz, x, y, z, rz, face, o) => { const t = o.t || tape, g = at(grp(rbox(lx, ly, lz, o.c || carton, 0, 0, lz / 2, 2.5), box(lx + 0.8, 48, 0.8, t, 0, 0, lz), box(0.8, 48, 46, t, -lx / 2, 0, lz - 23), box(0.8, 48, 46, t, lx / 2, 0, lz - 23)), x, y, z);
      const e = at(new THREE.Mesh(new THREE.PlaneGeometry(74, 49), etiqs[o.n]), lx * o.dx, -face * (ly / 2 + 0.35), lz * 0.56); e.rotation.set(Math.PI / 2, face > 0 ? 0 : Math.PI, o.r); g.add(e); g.rotation.z = rz; return g; };
    const pal = grp(...[-152, 0, 152].map(y => rbox(480, 56, 10, wood, 0, y, 5, 1.2)), ...[-212, 0, 212].flatMap(x => [-152, 0, 152].map(y => rbox(56, 56, 26, woodD, x, y, 23, 1.2))),
      ...[-212, 0, 212].map(x => rbox(56, 360, 9, wood, x, 0, 40.5, 1.2)), ...[[-152, 56], [-80, 44], [0, 56], [80, 44], [152, 56]].map(([y, w]) => rbox(480, w, 10, wood, 0, y, 50, 1.2)),
      ...[-212, 0, 212].flatMap(x => [-152, -80, 0, 80, 152].flatMap(y => [-9, 9].map(d => at(cyl('z', 1.6, 0.5, nail, { f: 0.1 }), x + d, y + d * 0.6, 55)))),
      colis(210, 170, 150, -112, -62, 55, 0.04, 1, { n: 0, dx: 0.14, r: 0.02 }), colis(180, 160, 110, 124, 72, 55, -0.06, 1, { n: 1, dx: -0.17, r: -0.035, c: cartonB, t: tapeB }), colis(150, 120, 78, -108, -58, 205, 0.3, -1, { n: 2, dx: 0.05, r: 0.05 }));
    pal.position.set(430, 390, 0); pal.rotation.z = 0.35; put(pal, true).userData.prop = true;
    const panel = (x0, y0, x1, y1) => {
      const post = dm('#2C3036', true, 0.6, 0.3), rail = dm('#C9CFD6', true, 0.4, 0.8), mesh = dm('#9AA3AE', true, 0.6, 0.2, 0.3), L = Math.hypot(x1 - x0, y1 - y0);
      const g = grp(at(cyl('z', 14, 460, post, { f: 4 }), -L / 2, 0, 0), at(cyl('z', 14, 460, post, { f: 4 }), L / 2, 0, 0), box(L, 16, 16, rail, 0, 0, 432), box(L, 16, 16, rail, 0, 0, 110), box(L - 28, 3, 306, mesh, 0, 0, 271));
      g.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); g.rotation.z = Math.atan2(y1 - y0, x1 - x0); put(g, true).userData.prop = true;      // pendant un atelier, le grillage de la cellule la remplace
    };
    for (let k = 0; k < 3; k++) { panel(-950, -550 + k * 500, -950, -50 + k * 500); panel(-950 + k * 500, 950, -450 + k * 500, 950); }
    // Goulotte de sol jaune et noire : les câbles du robot vers l'armoire, le long de la cellule
    const sd = decorStripe(), duct = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), g = grp(box(L, 150, 20, dm('#3A3F46', false, 0.7, 0.2), 0, 0, 10), at(new THREE.Mesh(uvScale(new THREE.PlaneGeometry(L, 150), L / 90, 150 / 90), sd), 0, 0, 20.3)); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); g.rotation.z = Math.atan2(y1 - y0, x1 - x0); put(g); };
    duct(-140, 140, -695, 140); duct(-620, 215, -620, 1255); duct(-695, 1180, -1080, 1180);
    R.floorZ = null;
  },
  delta({ R, dm, grp, put, surf, legs, rect, items }) {
    // Cellule du Delta : il travaille suspendu, à un bâti OUVERT SUR L'AVANT (comme le décor du 6 axes, rien devant les vues prédéfinies).
    // Deux montants à l'arrière (x = −700), une poutre en haut et une poutre basse entre eux ; la poutre basse reçoit la patte du carter (porte-à-faux de 550 mm).
    // Face (caméra à +X), Côté (−Y), Dessus et Iso (+X, −Y) ne voient donc jamais le bâti entre elles et le robot.
    // Sous le robot, une table dont le plateau est à z = −1000 : la plateforme descend au plus à −937 (butées), moins 6 mm d'épaisseur.
    // Les montants sont à 700 mm de l'axe, plus loin que tout ce que la plateforme atteint dans les butées (|x| ≤ 566, |y| ≤ 534, rayon de plaque 63).
    const top = photoUp(surf(dm('#E4E7EA', false, 1, 1), '#4B515A'), 'alu', { grain: true }), frame = photoUp(dm('#2C3036', false, 0.6, 0.3), 'usure', { nomap: true }), ZT = CELL.delta.z, FLOOR = DELTA_SITE.floorZ;
    put(grp(at(slab(rect(-620, -620, 620, 620, 46), 40, top, 5), 0, 0, ZT - 20), ...legs([[-560, -560], [560, -560], [-560, 560], [560, 560]], 60, ZT - 40 - FLOOR, ZT - 40, frame)));
    // Un matériau par pièce : chacune passe en transparence seule si elle se trouve entre la caméra et le robot (vue libre à la souris)
    const alu = () => photoUp(dm('#8B939E', true, 0.5, 0.6), 'alu', { grain: true, c: '#C3C8CE', r: 1, m: 1 });
    // Chaque pièce est un objet de décor distinct (sa boîte englobante est donc exacte)
    // Les quatre pièces du portique viennent de DELTA_SITE.boxes (montant, montant, poutre haute, poutre basse : z de 40 à 100, comme la patte du carter) : ce sont les mêmes boîtes
    // que celles dont DELTA.paramErrors garde ses distances
    put(grp(...[-640, 640].map(y => box(150, 150, 14, frame, -700, y, FLOOR + 7))));
    DELTA_SITE.boxes.forEach(b => put(box(b[1] - b[0], b[3] - b[2], b[5] - b[4], alu(), (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2), true));
    [-640, 640].forEach(y => put(at(new THREE.Mesh(uvScale(new THREE.BoxGeometry(76, 76, 300), 76 / 70, 300 / 70), decorStripe()), -700, y, FLOOR + 164)));   // pieds du portique : protections jaunes et noires
    let ferrures = null; pxPortique(g => ferrures = put(g), grp, FLOOR); items.filter(it => it.box.max.y - it.box.min.y < 100).forEach(it => decorAttache(it, ferrures));
    R.floorZ = FLOOR;
  },
};
// Ce qui est vissé à un montant du portique (équerres, vis, bouchon, colliers, câble qui le longe, boîtier) s'efface avec lui : ces triangles reçoivent leur propre matière, rangée avec celle du
// montant. Une maille qui sert aux deux côtés (vis fondues ensemble, câble) est partagée par ses indices ; ses sommets restent communs. Le pied, protégé et boulonné au sol, reste.
function decorAttache(it, g) {
  const b = it.box, s = Math.sign(b.min.y), y0 = Math.min(Math.abs(b.min.y), Math.abs(b.max.y)), y1 = Math.max(Math.abs(b.min.y), Math.abs(b.max.y));      // y0 : face tournée vers l'autre montant, où sont les équerres (ailes de 44, sous z = 245)
  const sur = p => p.x > b.min.x - 5 && p.x < b.max.x + 45 && p.z > b.min.z + 320 && s * p.y > y0 - 46 && s * p.y < y1 + 5 && p.z < (s * p.y < y0 ? 260 : b.max.z + 5);
  g.updateMatrixWorld(true); const v = V3(), w = V3(), mats = new Map(), L = []; g.traverse(o => { if (o.isMesh) L.push(o); });
  L.forEach(o => {
    const P = o.geometry.attributes.position, I = o.geometry.index, d = o.geometry.drawRange, a = d.start, n = Math.min(d.count, (I ? I.count : P.count) - a), dans = [], dehors = [];
    for (let k = a; k < a + n; k += 3) { const t = [0, 1, 2].map(j => I ? I.getX(k + j) : k + j); v.set(0, 0, 0); t.forEach(i => v.add(w.fromBufferAttribute(P, i))); v.divideScalar(3).applyMatrix4(o.matrixWorld); (sur(v) ? dans : dehors).push(...t); }
    if (!dans.length) return;
    let m = mats.get(o.material); if (!m) { mats.set(o.material, m = o.material.clone()); m.userData.o0 = o.material.opacity; it.mats.push(m); }
    if (!dehors.length) { o.material = m; return; }
    const part = L => { const q = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) q.setAttribute(k, o.geometry.attributes[k]); q.setIndex(L); return q; };
    const p = new THREE.Mesh(part(dans), m); p.position.copy(o.position); p.quaternion.copy(o.quaternion); p.scale.copy(o.scale); p.castShadow = o.castShadow; p.receiveShadow = o.receiveShadow; o.parent.add(p); p.updateMatrixWorld(true); o.geometry = part(dehors);
  });
}
function buildEnv(R) {
  const env = new THREE.Group(), items = [], c = CELL[R.id], fn = ENV[R.id];
  if (!fn) throw new Error(`Pas de décor pour le robot « ${R.id} » : ajoute ENV.${R.id}.`);
  // Matériau de décor. fade : l'objet peut passer en transparence quand il se trouve entre la caméra et le robot.
  const dm = (hex, fade, r = 0.85, m = 0, o = 1) => { const mt = new THREE.MeshStandardMaterial({ color: col(hex), roughness: r, metalness: m, transparent: !!fade, opacity: o }); mt.userData.o0 = o; return mt; };
  const grp = (...ch) => { const g = new THREE.Group(); g.add(...ch); return g; };
  const put = (g, fade) => {
    env.add(g); g.updateMatrixWorld(true);
    const mats = []; g.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.material.userData.o0 === 1; if (!mats.includes(o.material)) mats.push(o.material); } });
    if (fade) items.push({ box: new THREE.Box3().setFromObject(g), mats, o: 1, last: 0 });      // last : pas encore appliqué (syncScene)
    return g;
  };
  // Grandes surfaces (sol, plateaux) : une teinte de jour et une teinte de nuit, appliquées par applyTheme
  const surf = (m, night) => { (T.surf = T.surf || []).push({ m, day: m.color.clone(), night: col(night) }); return m; };
  const legs = (pts, s, hgt, z0, mat) => [pxPiedsTable(pts, s, z0, z0 - hgt, mat)];
  const rect = (x0, y0, x1, y1, r) => [[x0 + r, y0 + r, r], [x1 - r, y0 + r, r], [x0 + r, y1 - r, r], [x1 - r, y1 - r, r]];
  R.gridMat = c.paper ? new THREE.MeshStandardMaterial({ color: col('#CDCDC9'), roughness: 1, metalness: 0, envMapIntensity: 0.4 }) : new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  R.gridZ = c.z || 0;                                         // hauteur du quadrillage dans le repère base (0 pour les robots posés sur leur plan)
  const sheet = at(new THREE.Mesh(new THREE.PlaneGeometry(c.S, c.S), R.gridMat), 0, 0, R.gridZ + 0.4); sheet.receiveShadow = !!c.paper; env.add(sheet);
  if (c.blob) env.add(at(new THREE.Mesh(new THREE.PlaneGeometry(c.blob[1], c.blob[1]), T.blobMat), c.blob[0], 0, R.gridZ + 0.7));
  fn({ R, dm, grp, put, surf, legs, rect, items });
  return { group: env, items };
}
// Le segment caméra → point passe-t-il dans la boîte ? (sans allocation : appelé à chaque image)
function segBox(C, px, py, pz, b) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const c = i ? i === 1 ? C.y : C.z : C.x, d = (i ? i === 1 ? py : pz : px) - c, lo = i ? i === 1 ? b.min.y : b.min.z : b.min.x, hi = i ? i === 1 ? b.max.y : b.max.z : b.max.x;
    if (Math.abs(d) < 1e-9) { if (c < lo || c > hi) return false; continue; }
    const a = (lo - c) / d, e = (hi - c) / d; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e));
    if (t0 > t1) return false;
  }
  return true;
}
// ---------- Vues prédéfinies : Face, Côté, Dessus, Iso ----------
const VIEW_KEYS = ['face', 'cote', 'dessus', 'iso'], VIEW_DIR = { face: [1, 0, 0.16], cote: [0, -1, 0.16] };
const VIEW_PRES = { r2: 0.74, r3: 0.74, scara: 0.62, r6: 0.68, delta: 0.88 };      // vue de départ rapprochée hors atelier : le robot remplit la place entre les panneaux
function viewPose(R, name) {
  const t = R.view.target, d = Math.hypot(...R.view.pos.map((v, i) => v - t[i]));
  // Vue de dessus : le cercle que l'outil peut atteindre remplit la place libre entre les panneaux (T.offL… ; le champ de la caméra couvre cette zone, resize3D)
  if (name === 'dessus' && !R.view.dessus && !R.wk && T.camera && T.w) {
    const r = R.L1 + R.L2 + (R.L3 || 0) || 690, fw = T.w - (T.offL || 0) - (T.offR || 0), fh = T.h - (T.inT || 0) - (T.inB || 0), ty = Math.tan(T.camera.fov * DEG / 2) * 0.9, z = R.id === 'scara' ? 300 : R.id === 'r6' ? 500 : 60;
    const D = clamp(z + r / (ty * Math.min(1, fw > 240 && fh > 140 ? fw / fh : 1)), 400, d * 1.5); return { pos: [0, -D * 0.002, D], target: [0, 0, 0] };
  }
  if (name === 'dessus') return R.view.dessus || { pos: [t[0], t[1] - d * 0.002, d * 1.5], target: [t[0], t[1], 0] };      // vue de dessus propre au robot si elle existe (Delta : 1,5 d dépasserait la distance maximale de la caméra)
  const v = VIEW_DIR[name]; if (!v) { const k = R.wk ? 1 : VIEW_PRES[R.id] || 1; return { pos: R.view.pos.map((p, i) => t[i] + (p - t[i]) * k), target: t }; }
  const n = Math.hypot(...v); return { pos: t.map((c, i) => c + v[i] / n * d), target: t };
}
// Transition d'environ 600 ms (instantanée si l'utilisateur a demandé moins d'animations)
function goView(name, instant) {
  if (!T.ok) return;
  if (name === 'operateur') return opEnter();
  if (T.op) opExit();
  const P = typeof name === 'string' ? viewPose(cur, name) : name, A = T.cam;
  A.p1.set(...P.pos); A.t1.set(...P.target); A.p0.copy(T.camera.position); A.t0.copy(T.controls.target);
  if (instant || CALM.matches) { T.camera.position.copy(A.p1); T.controls.target.copy(A.t1); T.controls.update(); A.on = false; return; }
  A.on = true; A.start = performance.now();
}
function stepView(now) {
  const A = T.cam, p = Math.min(1, (now - A.start) / 600), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  T.controls.target.lerpVectors(A.t0, A.t1, e);
  A.a.subVectors(A.p0, A.t0); A.b.subVectors(A.p1, A.t1);
  const len = lerp(A.a.length(), A.b.length(), e);
  A.a.normalize().lerp(A.b.normalize(), e); if (A.a.lengthSq() < 1e-6) A.a.copy(A.b); A.a.normalize().multiplyScalar(len);
  T.camera.position.copy(T.controls.target).add(A.a);
  if (p >= 1) A.on = false;
}
function ringSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 20, 0, Math.PI * 2); x.fill();
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false }); const s = new THREE.Sprite(m); s.renderOrder = 20; return s;
}
// Netteté et fluidité. Le rendu d'origine (« haute ») calcule la scène en 2 pixels par pixel d'écran (suréchantillonnage), même sur un écran ordinaire.
// Qualité : cinq choix explicites (« mini », « basse », « moyenne », « haute », « ultra » : <select> mémorisé, ou ?qualite=… pour la session seulement) et le mode Auto.
// En Auto, le rendu se règle seul sur l'échelle QUALITY_PALIERS (01_cinematique.js), dont le dernier palier est « haute » à l'identique :
//   1. avant la première image, la machine est classée (machineClass : carte graphique annoncée par le navigateur, cœurs, mémoire) et le palier de départ est pris
//      d'après le nombre de pixels à calculer (qualityDepart) : rendu logiciel → plancher tout de suite, puce intégrée ou carte inconnue → départ prudent,
//      carte dédiée → rendu d'origine ;
//   2. ensuite le régulateur (qualityPas, nourri à chaque image par qualityTic) suit le temps d'image réel : descente rapide, remontée lente, pas d'aller-retour répété.
// Un choix explicite désactive le régulateur. L'inspecteur et les labos rendent avec le même moteur : ils héritent du palier courant, et le régulateur y tourne aussi.
// Mise au point (paramètres d'URL) :
//   ?machine=logiciel|faible|integree|forte   simule une classe de machine (palier de départ et réglages pris à la création du rendu) ;
//   ?charge=<ms par mégapixel>[,<ms fixes>]   charge artificielle à chaque image (une carte lente ; un processeur lent) ; à la console : T.reg.charge = [4, 0], ou null ;
//   ?debug                                     affiche le palier, le temps d'image lissé et la raison du dernier changement ; T.reg.E.hist garde la trace des changements.
const QUALITY_KEYS = QUALITY_LEVELS.map(q => q.key);
T.quality = 'auto'; T.qForced = false;
{ const u = new URLSearchParams(location.search).get('qualite');
  if (QUALITY_KEYS.includes(u) && u !== 'auto') { T.quality = u; T.qForced = true; }
  else { try { const s = localStorage.getItem('atelier2-quality'); if (QUALITY_KEYS.includes(s)) T.quality = s; } catch (e) {} } }
const qualityLevel = () => T.quality !== 'auto' ? T.quality : T.reg ? T.reg.E.i : QUALITY_PALIERS.length - 1;
function qualityNow() {
  const l = qualityLevel(), top = QUALITY_PALIERS.length - 1, s = qualitySettings(l, window.devicePixelRatio || 1, $('stage').clientWidth || window.innerWidth, T.caps, $('stage').clientHeight);
  s.palier = typeof l === 'number' ? l : -1; s.level = typeof l !== 'number' ? l : l === top ? 'haute' : 'palier ' + l + ' / ' + top;
  s.screwAniso = l === 'ultra' ? s.aniso : Math.min(s.aniso, 8);   // la vis a toujours eu la moitié de l'anisotropie du quadrillage
  return s;
}
// Sans carte graphique (decorLeger, decor.js), le temps d'image suit le nombre de pixels : résolution × 0,8 tant que le robot ou la caméra bougent (un quart de temps en
// moins), pleine un quart de seconde après l'arrêt, et toujours pleine dans les labos (plein). Appelé juste avant un rendu : changer de résolution efface l'image.
const QMOUV = { on: false, k: 0.8 };
const pxRatio = () => T.qs ? T.qs.pixelRatio * (QMOUV.on ? QMOUV.k : 1) : 2;
function qualityMouvement(now, plein) { const m = !plein && T.qs.leger && decorLeger() && now - REPOS.tm < 250; if (m !== QMOUV.on) { QMOUV.on = m; T.renderer.setPixelRatio(pxRatio()); } }
// ----- Régulateur du mode Auto : fonctions pures sur un état E (ni DOM ni THREE), testées par selfTestRun -----
// qualityPas reçoit la durée réelle de chaque image mesurée (dt, en ms : aucune n'est écartée parce qu'elle est lente) et le temps que le fil principal y
// a passé (cpu), et rend le palier à prendre, ou −1. Il juge par fenêtres de 0,7 s d'images (3 au moins, 48 au plus) : moyenne sans le dixième le plus lent
// (une image au moins : un à-coup isolé ne compte pas), comparée à E.per, la durée d'une image quand la machine suit : la boucle rend au plus une image toutes les 12 ms, donc
// le premier multiple de la période de l'écran qui les atteint (16,7 ms à 60 Hz, 13,9 ms à 144 Hz, 20 ms à 50 Hz). La période de l'écran E.aff est mesurée
// par qualityEcran ; tant qu'elle ne l'est pas, E.per est la plus courte durée d'image typique vue, 16,7 ms au plus.
//   descente  moyenne au-dessus de max(1,3 E.per, 20 ms) (moins de 50 images/s) sur deux fenêtres de suite, ou une seule si elle est franche ; d'un cran,
//             ou de plusieurs d'un coup au prorata du retard (le coût suit à peu près le nombre de pixels ; une image affichée à la k-ième période en coûte
//             au moins k − 1 : on divise les pixels par k − 1, pas plus). Urgence : toutes les images au-dessus de 60 ms dès la troisième, descente immédiate ;
//   remontée  moyenne sous 1,12 période pendant 4 s d'images, d'un seul cran, à un instant où rien ne bouge (au plus tard après 10 s d'attente), et jamais
//             dans les 8 s qui suivent une descente ;
//   retenue   une descente dans la minute qui suit une remontée désigne le plafond de la machine : retour au palier d'avant, qui n'est retenté qu'après 30 s,
//             puis 1, 2, 4… 10 min, avec 8, 16… 128 s d'images bonnes ; la retenue s'efface d'un cran toutes les 10 min sans changement ;
//   processeur  si le fil principal occupe à lui seul plus de 70 % de l'image, alléger le rendu n'y changerait rien : on ne descend pas ;
//   garde     arrivé au plancher, l'image n'est pas 10 % plus rapide qu'à un palier vu dans la minute avec 2,2 fois plus de pixels : ce n'est pas le nombre
//             de pixels qui limite (géométrie, pilote), on retourne à ce palier et on y reste 2 min, puis 8, 32 min, 1 h ;
//   départ    tant que E.cal est vrai (15 s au plus), un cran toutes les 0,7 s d'images bonnes : une machine partie prudemment trouve vite son palier.
const QREG = { URG: 60, FEN: 700, BAS: 1.3, BAS_MIN: 20, BON: 1.12, MONTE: 4000, MONTE_CAL: 700, ATTENTE: 10000, GEL: 8000, RETENUE: 30000, CAL: 15000, GARDE: 120000, CPU: 0.7 };
function qualityRegInit(i, top = QUALITY_PALIERS.length - 1) {
  return { i, top, bas: 0, tBas: 0, gardes: 0, per: 0, aff: 0, d: new Float32Array(48), n: 0, tv: 0, cpu: 0, ema: 0, moy: 0, mauvais: 0, bon: 0, plaf: top, tPlaf: 0, echecs: 0, iMonte: -1, tMonte: -1e9, tChg: 0, tGel: 0,
    cal: true, t0: -1, vu: new Float32Array(top + 1), tVu: new Float64Array(top + 1), note: '', hist: [] };
}
// Autre scène (robot, poste, écorché, inspecteur, labo) : les durées mesurées sur la précédente ne disent rien de celle-ci. Sans cet oubli, la garde du plancher
// comparait l'écorché au robot fermé et remontait la résolution à tort pour deux minutes (26 images/s au lieu de 43 sur une puce intégrée).
function qualityOubli(E) { E.vu.fill(0); E.bas = 0; E.tBas = 0; E.n = 0; E.tv = 0; }
function qualityPas(E, dt, t, calme, cpu) {
  const P = QUALITY_PALIERS, K = QREG, px = j => P[j].ratio * P[j].ratio;
  const va = (j, raison) => { E.hist.push({ t: Math.round(t), de: E.i, a: j, ms: Math.round(E.moy * 10) / 10, raison }); if (E.hist.length > 80) E.hist.shift(); E.i = j; E.tChg = t; E.n = 0; E.tv = 0; E.bon = 0; E.mauvais = 0; E.note = ''; return j; };
  // Image trop lente au palier courant (ms) : on descend, à moins que descendre ne serve à rien
  const descendre = (ms, raison) => {
    E.bon = 0;
    if (E.cpu / E.n > K.CPU * ms) { E.mauvais = 0; E.cal = false; E.note = 'processeur limitant : le rendu n’est pas allégé'; return -1; }
    E.vu[E.i] = ms; E.tVu[E.i] = t;
    if (E.i <= E.bas) {
      let h = E.top; while (h > E.i && !(E.vu[h] > 0 && t - E.tVu[h] < 60000 && px(E.i) <= 0.45 * px(h) && ms > 0.9 * E.vu[h])) h--;      // plus haut palier récent qui n'était pas plus lent
      E.mauvais = 0; E.cal = false; if (h <= E.i) return -1;
      E.bas = h; E.gardes++; E.tBas = t + Math.min(3600000, K.GARDE * Math.pow(4, E.gardes - 1)); return va(h, 'le nombre de pixels n’est pas ce qui limite');
    }
    const f = ms / Math.max(12, E.per || 16.7) - 1; let j = E.i - 1;
    if (E.i === E.iMonte && t - E.tMonte < 60000) { E.plaf = j; E.echecs = Math.min(6, E.echecs + 1); E.tPlaf = t + Math.min(600000, K.RETENUE * Math.pow(2, E.echecs - 1)); E.cal = false; }
    else if (f > 1.6) while (j > E.bas && px(j) > px(E.i) / f) j--;
    E.tGel = t + K.GEL;
    return va(Math.max(j, E.bas), raison);
  };
  if (E.t0 < 0) E.t0 = E.tChg = t;
  if (E.cal && t - E.t0 > K.CAL) E.cal = false;
  if (E.tBas && t > E.tBas) { E.bas = 0; E.tBas = 0; }
  E.ema = E.ema ? E.ema + (Math.min(dt, 400) - E.ema) * 0.12 : dt;
  if (!E.n) E.cpu = 0;
  if (E.n < E.d.length) { E.d[E.n++] = dt; E.cpu += cpu > 0 ? cpu : 0; } E.tv += dt;
  if (E.n < 3) return -1;
  if (E.n < 8) { let m = Infinity; for (let k = 0; k < E.n; k++) m = Math.min(m, E.d[k]); if (m > K.URG) { E.moy = m; return descendre(m, 'urgence : images de plus de ' + K.URG + ' ms'); } }
  if (E.tv < K.FEN && E.n < E.d.length) return -1;
  const d = E.d.subarray(0, E.n).sort(), garde = E.n - Math.max(1, Math.floor(E.n / 10)), duree = E.tv; let moy = 0;      // la plus lente n'est jamais comptée : un à-coup isolé, même de 3 s
  for (let k = 0; k < garde; k++) moy += d[k]; moy /= garde;
  if (E.aff > 0) { const k = 12 / E.aff, r = Math.round(k); E.per = (r >= 1 && Math.abs(k - r) < 0.05 * k ? r + 0.5 : Math.ceil(k)) * E.aff; }      // à la limite des 12 ms, un rappel sur deux passe
  else E.per = Math.min(E.per || 16.7, Math.max(12, d[Math.min(2, E.n - 1)]));
  E.moy = moy;
  if (moy > Math.max(E.per * K.BAS, K.BAS_MIN)) {
    const v = ++E.mauvais < 2 && moy < 1.9 * E.per && E.i > E.bas ? -1 : descendre(moy, 'trop lent');
    E.bon = 0; E.n = 0; E.tv = 0; return v;
  }
  E.n = 0; E.tv = 0; E.mauvais = 0; E.note = '';
  if (moy > E.per * K.BON) { E.bon = 0; E.cal = false; return -1; }          // ni trop lent, ni assez d'avance pour monter : on est au bon palier
  E.bon += duree;
  if (E.echecs && t - E.tChg > 600000) { E.echecs--; E.tChg = t; }
  if (E.i >= (t < E.tPlaf ? E.plaf : E.top)) { E.cal = false; return -1; }
  if (t < E.tGel || E.bon < (E.cal ? K.MONTE_CAL : K.MONTE * Math.pow(2, E.echecs))) return -1;
  if (!E.cal && !calme && E.bon < K.MONTE * Math.pow(2, E.echecs) + K.ATTENTE) return -1;
  E.iMonte = E.i + 1; E.tMonte = t; return va(E.i + 1, 'la machine suit');
}
// Période de l'écran : durée entre deux rappels d'animation dont le premier n'a rien rendu (cadence plafonnée, repos). Ni le processeur ni la carte graphique
// n'y sont pour rien : c'est l'écran, même quand la machine ne tient jamais sa cadence. Médiane des 9 dernières : suit un changement d'écran. Appelé par frame.
function qualityEcran(now, rendu) {
  const G = T.reg; if (!G) return;
  const d = now - G.saut; G.saut = rendu ? 0 : now;
  if (!(d > 2.5 && d < 45) || document.hidden) return;
  G.ecr[G.ne++ % 9] = d; if (G.ne < 9) return;
  G.tri.set(G.ecr); G.tri.sort(); G.E.aff = G.tri[4];
}
// Création du rendu. La machine est classée ici, avant la première image (T.machine), et le régulateur créé à son palier de départ (T.reg).
// powerPreference : sur un portable à deux cartes, la carte dédiée. Pas de failIfMajorPerformanceCaveat : on tourne partout, même lentement.
// Rendu logiciel : le moteur est recréé sans anticrénelage (3,5 fois plus rapide sous SwiftShader, mesuré) et le filtrage anisotrope est plafonné à 2.
function qualityRenderer() {
  const mk = aa => new THREE.WebGLRenderer({ antialias: aa, alpha: true, powerPreference: 'high-performance' });
  let r = mk(true), gpu = '';
  try { const gl = r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String((e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ''); } catch (e) {}
  const nav = navigator, U = new URLSearchParams(location.search), sim = U.get('machine');
  const M = machineClass({ gpu, coeurs: nav.hardwareConcurrency, memoire: nav.deviceMemory, maxTex: r.capabilities.maxTextureSize, mobile: /Android|iPhone|iPad|Mobile/i.test(nav.userAgent) });
  if (MACHINE_CLASSES.includes(sim)) Object.assign(M, { classe: sim, budget: MACHINE_BUDGET[sim], pourquoi: 'classe simulée par ?machine=' + sim });
  M.gpu = gpu; M.mobile = /Android|iPhone|iPad|Mobile/i.test(nav.userAgent);
  // le premier moteur est rendu après la première image (chauffeVue) : le libérer ici ferait attendre le pilote, page figée
  if (M.classe === 'logiciel') { try { const r2 = mk(false), r1 = r; CHAUFFE.rendre = () => { r1.dispose(); r1.forceContextLoss(); }; r = r2; } catch (e) {} }
  const aniso = r.capabilities.getMaxAnisotropy(), st = $('stage'), c = (U.get('charge') || '').split(',').map(Number);
  T.machine = M; DON.classer(); T.caps = { maxTex: r.capabilities.maxTextureSize, maxAniso: M.classe === 'logiciel' ? Math.min(aniso, 2) : aniso };
  const G = T.reg = { saut: 0, ne: 0, ecr: new Float32Array(9), tri: new Float32Array(9), E: qualityRegInit(qualityDepart(M, st.clientWidth || window.innerWidth, st.clientHeight || window.innerHeight)), t: 0, c0: 0, cpu: 0, ema: 0, ign: 0, np: 0, nc: 0, cf: null, tc: 0, props: false,
    charge: c[0] > 0 || c[1] > 0 ? [c[0] || 0, c[1] || 0] : null, v2: new THREE.Vector2(), fin: () => { G.cpu = performance.now() - G.c0; } };
  qualityContexte(r);
  return r;
}
// Perte du contexte graphique (pilote relancé, veille, trop d'onglets 3D) : three.js suspend le rendu, puis le reprend seul quand le navigateur rend le contexte.
// Pas d'écran noir muet : un message sobre propose de recharger. À la reprise, les reflets (cartes d'environnement calculées une fois par la carte graphique)
// sont perdus : le message le dit et laisse le choix de continuer ainsi.
function qualityContexte(r) {
  const cv = r.domElement; let el = null;
  const dire = (titre, texte, continuer) => {
    if (el) el.remove();
    el = document.createElement('div'); el.className = 'glperdu'; el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="card"><b>${titre}</b><p>${texte}</p><div><button type="button" class="ghostbtn" data-a="r">Recharger la page</button>${continuer ? '<button type="button" class="ghostbtn" data-a="c">Continuer ainsi</button>' : ''}</div></div>`;
    el.addEventListener('click', e => { const a = e.target.dataset && e.target.dataset.a; if (a === 'r') location.reload(); else if (a === 'c') { el.remove(); el = null; } });
    document.body.appendChild(el);
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); T.perdu = true; dire('L’affichage 3D s’est interrompu', 'Le navigateur a repris la carte graphique (pilote relancé, mise en veille, trop d’onglets 3D ouverts). L’affichage reprend seul dès qu’il la rend ; sinon, recharge la page.', false); });
  cv.addEventListener('webglcontextrestored', () => { T.perdu = false; r.shadowMap.needsUpdate = true; if (T.reg) T.reg.ign = 30;
    texRelire();
    if (CHAUFFE.ext) CHAUFFE.ext = r.getContext().getExtension('KHR_parallel_shader_compile');      // celle du contexte perdu ne répond plus : sans elle, le premier écorché attendait le pilote (6 s au lieu de 0,2)
    dire('L’affichage 3D a repris', 'Les reflets de la scène ont été perdus avec la carte graphique : recharge la page pour retrouver le rendu complet (ta progression est gardée).', true); });
}
// Carte d'ombres d'une lampe au palier courant : sa taille (plafonnée à max) et son type. shadow.radius = 0 demande les ombres simples (softShadows) : un
// uniforme, donc aucune recompilation. Sert à la lampe de l'atelier et à celle des labos (labos3d.js).
function qualityOmbre(l, max) {
  const sh = l.shadow, n = Math.min(max, T.qs.shadowSize), r = T.qs.douces ? SOFT_K : 0;
  if (sh.mapSize.x !== n) { sh.mapSize.set(n, n); if (sh.map) { sh.map.dispose(); sh.map = null; } T.renderer.shadowMap.needsUpdate = true; }   // r128 recrée la carte au prochain rendu
  if (sh.radius !== r) sh.radius = r;
}
// Écart permis (en pixels calculés) aux niveaux de détail des lots (09_lots.js) : 0 au rendu « haute » et sur une carte dédiée, où le modèle est dessiné tel quel
const qualityLod = s => s.leger ? 0.7 : s.level === 'haute' || s.level === 'ultra' || T.machine.classe === 'forte' ? 0 : 0.5;
// Applique le niveau courant : résolution, carte d'ombres, anisotropie, allègement de la scène et de l'interface. Appelé aussi par le régulateur.
function applyQuality() {
  if (!T.ok) return;
  const s = qualityNow(), old = T.qs, G = T.reg; T.qs = s;
  qualityOmbre(T.key, Infinity);
  if (!old || old.aniso !== s.aniso) ROBOTS.forEach(R => { if (R.gridMat && R.gridMat.map) { R.gridMat.map.anisotropy = s.aniso; R.gridMat.map.needsUpdate = true; } });
  if (T.screwTex && (!old || old.screwAniso !== s.screwAniso)) { T.screwTex.anisotropy = s.screwAniso; T.screwTex.needsUpdate = true; }
  LOTS.lod = qualityLod(s); LOTS.mini = s.leger ? 1.2 : 0; OMBRES.pas = !s.leger ? 1 : T.machine.classe === 'logiciel' ? 3 : 2;      // niveaux de détail, ombres en mouvement (09_lots.js)
  resize3D();
  // Rendu allégé : panneaux sans flou d'arrière-plan (classe « leger », 15_verre.css), accessoires du décor masqués, image refaite seulement quand quelque chose change (REPOS, aRendre)
  document.body.classList.toggle('leger', s.leger); REPOS.leger = s.leger; REPOS.img = s.leger ? 500 : 0; REPOS.duree = s.leger ? 700 : 2000;
  if (typeof DECOR !== 'undefined' && DECOR.propsG && (s.leger ? DECOR.propsG.visible : G.props)) { DECOR.propsG.visible = !s.leger; G.props = s.leger; }
  if (old && old.leger && !s.leger && decorNet()) donneesFond();      // le rendu n'est plus allégé : les images nettes du décor peuvent venir
  G.ign = Math.max(G.ign, 3);
  const sel = $('quality');
  if (sel) {
    const a = T.quality === 'auto' && s.palier < G.E.top;
    if (G.titre === undefined) G.titre = sel.title;
    sel.value = T.quality; sel.options[0].textContent = !a ? 'Auto' : s.leger ? 'Auto (minimal)' : 'Auto (allégé)';
    sel.title = G.titre + ` Maintenant : résolution × ${fr(s.pixelRatio, 2)}, ombres ${s.shadowSize}² ${s.douces ? 'douces' : 'simples'}${s.leger ? ', interface et décor allégés' : ''}${a ? ' (ta machine ne tient pas le rendu complet à 50 images par seconde)' : ''}.`;
  }
}
function setQuality(level) {
  if (!QUALITY_KEYS.includes(level)) return;
  T.quality = level; T.qForced = false;
  memoriser('atelier2-quality', level);
  if (level === 'auto' && T.reg) { const E = T.reg.E; E.cal = true; E.t0 = -1; E.tGel = 0; T.qDone = false; }      // retour en Auto : le régulateur repart de son palier et se recale vite
  applyQuality(); glbTexPleines(); if (decorNet()) donneesFond();
}
// Régulateur, côté atelier : appelé par frame au début de chaque image rendue (atelier, inspecteur, labos), il juge l'image précédente. Ne lui sont pas données
// les images qui ne disent rien de la machine : onglet caché, repos (cadence réduite exprès), programmes d'ombrage en cours de compilation, changement de palier.
function qualityTic(now) {
  const G = T.reg; if (!G || !T.ok) return;
  const dt = now - G.t, E = G.E; G.t = now; qualityEcran(now, true);
  const cpu = G.cpu;                                       // temps passé par le fil principal dans l'image précédente (relevé juste après elle, par une microtâche)
  if (G.charge) { const b = T.renderer.getDrawingBufferSize(G.v2), fin = performance.now() + G.charge[0] * b.x * b.y / 1e6; while (performance.now() < fin); }      // carte lente simulée
  G.c0 = performance.now(); queueMicrotask(G.fin);
  if (G.charge && G.charge[1]) { const fin = G.c0 + G.charge[1]; while (performance.now() < fin); }      // processeur lent simulé
  if (T.qs.leger && typeof DECOR !== 'undefined' && DECOR.propsG && DECOR.propsG.visible) { DECOR.propsG.visible = false; G.props = true; }   // décor arrivé (ou remontré) après coup
  const np = T.renderer.info.programs ? T.renderer.info.programs.length : 0;
  if (np !== G.np) { G.np = np; G.ign = Math.max(G.ign, 3); }
  if (typeof CHAUFFE !== 'undefined' && CHAUFFE.file !== G.cf) { G.cf = CHAUFFE.file; G.nc++; G.tc = now; const fin = () => { G.nc--; G.ign = Math.max(G.ign, 3); }; CHAUFFE.file.then(fin, fin); }
  if (DON.batis !== G.nb) { G.nb = DON.batis; G.ign = Math.max(G.ign, 3); }      // un robot vient d'être construit ou reconstruit en tâche de fond (09_donnees.js) : cette image-là ne dit rien de la machine
  if (REPOS.r || document.hidden || T.perdu || (G.nc > 0 && now - G.tc < 8000)) G.ign = Math.max(G.ign, 2);
  if (G.ign > 0 || !(dt > 0)) { G.ign--; E.n = 0; E.tv = 0; return; }
  G.ema = G.ema ? G.ema + (Math.min(dt, 400) - G.ema) * 0.12 : dt;
  if (T.quality !== 'auto') return;
  if (T.qDone) E.cal = false;
  const sc = (typeof PHYS !== 'undefined' && PHYS.on ? 'labo' : typeof INSP !== 'undefined' && INSP.on ? 'insp' : cur.wk ? cur.wk.def.id : '') + '|' + cur.id + '|' + T.look;
  if (G.sc !== sc) { G.sc = sc; qualityOubli(E); }
  const v = qualityPas(E, dt, now, now - REPOS.tm > 350, cpu);
  if (!E.cal) T.qDone = true;
  if (v >= 0) applyQuality();
}
// Assemble le modèle 3D d'un robot (corps, repères base et outil, pièces du projecteur, fantôme) et le range dans R.
// scoped = vrai pour une reconstruction (rebuildBody) : les géométries nouvelles (hors cache GEO) et les étiquettes créées pendant la construction sont notées dans R.own,
// pour être libérées avec ce modèle. Au démarrage, scoped est faux : les géométries entrent dans le cache comme toujours.
// Site : R.incomplet (des pièces promises par un fichier pas encore lu : le robot sera reconstruit), R.vus (groupes des pièces visibles hors
// de l'écorché, pour le contrôle de DON_VISIBLES), R.manque (fichiers pas encore lus de ces pièces), R.caches (fichiers du niveau
// « atelier » pas encore lus des organes que seul l'écorché montre), R.organes (les mêmes, des deux niveaux : ce qu'il reste à lire pour
// son écorché) et R.dem (tous les groupes demandés : la couche de données en déduit les fichiers de ses organes, 09_donnees.js). Tant qu'il
// manque une pièce visible, le robot est voilé (corps, repère de base, pastilles et étiquettes des axes cachés) : on ne montre pas un robot
// sans ses carters. rebuildBody le dévoile.
function assembleBody(R, scoped) {
  const M = T.M, MD = T.MD, G = T.G, keyOf = new Map(Object.keys(M).map(k => [M[k], k]));
  labelSink = []; geoScope = scoped ? new Map() : null; GLB.manque = false; GLB.vus = new Set(); GLB.attendus = new Set(); GLB.caches = new Set(); GLB.dem = new Set(); GLB.tard = new Set();
  try {
    R.kit = kit(R, true); R.body = BUILD[R.id](M, R.kit); R.g3.add(R.body.root); addFrames(R);
    R.incomplet = GLB.manque;                               // site : des organes internes pas encore lus (donneesInterieur reconstruira)
    R.parts = [];                                           // pièces du robot, avec leur segment : sert au projecteur des leçons
    R.body.root.traverse(o => {
      if (!o.isMesh) return;
      const k = keyOf.get(o.material);
      const m1 = k ? MD[k] : GLB.dim.get(o.material);           // pièces des modèles réalistes : leur double atténué
      if (m1) { let p = o; while (p && p.userData.seg === undefined) p = p.parent; R.parts.push({ o, m0: o.material, m1, seg: p ? p.userData.seg : 0 }); }
      if (!o.material.isMeshBasicMaterial && k !== 'glass') { o.castShadow = !o.userData.decal; o.receiveShadow = true; }
    });
    R.ghost = null;                                          // construit à la première autre posture à montrer (robotFantome)
  } finally { R.own = { labels: labelSink, geos: geoScope }; labelSink = geoScope = null; R.vus = [...GLB.vus]; R.manque = [...GLB.attendus]; R.caches = [...GLB.caches].filter(k => !GLB.attendus.has(k));
    R.dem = [...GLB.dem]; R.organes = [...GLB.tard].filter(k => !GLB.attendus.has(k)); GLB.vus = GLB.attendus = GLB.caches = GLB.dem = GLB.tard = null; }
  if (R.manque.length) robotVoile(R, true);                // site : modèles pas encore lus, le robot reste caché jusqu'à leur arrivée (robotPret, 09_donnees.js)
}
// Voile d'un robot construit sans ses modèles (les constructeurs ont mis leurs formes de repli) : corps, repère de base, pastilles et étiquettes
function robotVoile(R, v) { R.body.root.visible = R.frameBase.visible = !v; R.kit.badges.forEach(b => { b.sp.visible = !v; }); R.own.labels.forEach(L => { if (!L.frm) L.off = v; }); }
// Matériaux partagés entre robots (ou avec les contrôles) : une reconstruction n'y touche jamais
function sharedMaterials() {
  return new Set([...Object.values(T.M), ...Object.values(T.MD), T.ghostMat, T.skBone, T.skJoint, T.skC1, T.skC2, T.skAxis, T.rangeMat, T.stopMat, T.wMat, T.inner.motor, T.inner.gear, ...(T.triM[0] || []), ...(T.triM[1] || []), ...GLB.mats, ...GLB.dim.values(), ...COUPE_OPAQUE.values(), ...SCHEMA_MAT.values(), ...(typeof PX !== 'undefined' ? Object.values(PX.mats) : []), ...(typeof FB !== 'undefined' && FB.tMat ? [FB.tMat] : [])]);
}
// Libère l'ancien modèle d'un robot : le retire de la scène, retire ses étiquettes (DOM, T.labels, T.frm) et fait dispose() de tout ce qui lui appartient.
// Ne touche jamais aux géométries du cache GEO (partagées) ni aux matériaux partagés (sharedMaterials).
function releaseBody(R, old) {
  R.frmTool = null; R.hitMats = null;
  if (typeof FB !== 'undefined' && FB.body === old.body) { FB.body = null; FB.skin = []; }
  const racines = [old.body.root, old.frameBase].concat(old.ghost ? old.ghost.root : []); R.g3.remove(...racines);
  const jet = [];                                                                        // matières à libérer : pas avant la fin de leur compilation (chauffeJeter, 09_chauffe.js)
  old.kit.badges.forEach(b => { R.g3.remove(b.sp); jet.push(b.sp.material); });          // pastilles de numéro d'axe : sprites posés hors du modèle
  for (const L of old.own.labels) {
    L.el.remove();
    const i = T.labels.indexOf(L); if (i >= 0) T.labels.splice(i, 1);
    const j = T.frm.indexOf(L); if (j >= 0) T.frm.splice(j, 1);
  }
  const cache = new Set(GEO.values()), shared = sharedMaterials(), done = new Set();
  const free = (x, cond) => { if (x && !done.has(x) && cond(x)) { done.add(x); if (x.isMaterial) jet.push(x); else x.dispose(); } };
  const freeObj = o => {
    free(o.geometry, g => !cache.has(g));
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) free(m, m => !shared.has(m));
  };
  racines.forEach(r => r.traverse(freeObj));
  old.kit.rings.forEach(m => free(m, m => !shared.has(m)));
  if (old.kit.coupe) old.kit.coupe.mats.forEach(m => free(m, () => true));                     // matières coupées de l'écorché (09_coupe.js)
  if (old.own.geos) old.own.geos.forEach(g => free(g, () => true));
  chauffeJeter(jet);
}
// Fantôme d'un robot (l'autre posture qui atteint la même cible) : un second corps d'une seule matière, construit quand il doit se montrer. Mêmes
// géométries que le corps (cache GEO, ou celles de cette construction : R.own.geos).
function robotFantome(R) {
  if (R.ghost) return R.ghost;
  const g0 = geoScope; geoScope = R.own.geos;
  try { R.ghost = BUILD[R.id](T.G, kit(R, false)); } finally { geoScope = g0; }
  // Ses pièces par segment, pour ne montrer que ce qui change de place (fantomeSync) ; le stylo du 2R (userData.outil), rond et toujours sur la cible, ne se montre jamais
  const segs = new Map(); R.ghost.segs = segs;
  R.ghost.root.traverse(o => {
    if (!o.isMesh) return; let p = o, outil = false; while (p && p.userData.seg === undefined) { outil = outil || !!p.userData.outil; p = p.parent; }
    if (outil || !p) o.layers.disableAll(); else if (segs.has(p)) segs.get(p).push(o); else segs.set(p, [o]);
  });
  if (R.ghost.tool && R.body.toolK !== undefined) R.ghost.tool(R.body.toolK);
  if (R.ghost.grip) R.ghost.grip(R.gripV);
  R.g3.add(R.ghost.root); return R.ghost;
}
// À chaque image : le fantôme à sa posture (R.ghostQ). Un segment à la même place dans les deux postures (le socle ; la tige et la pince du SCARA ; le bras du 6 axes quand seul le poignet
// se retourne) ne se montre pas : exactement sur le vrai, il le teinterait en bleu. Comparé à la posture commandée (R.q), une fois par posture.
function fantomeSync(R) {
  if (R.ghost) R.ghost.root.visible = !!R.ghostQ; if (!R.ghostQ) return;
  const F = robotFantome(R);
  if (F.vu !== R.ghostQ) {
    F.vu = R.ghostQ; const places = q => { F.set(q); F.root.updateMatrixWorld(true); return [...F.segs.keys()].map(g => g.matrixWorld.elements.slice()); }, A = places(R.q), B = places(R.ghostQ);
    [...F.segs.values()].forEach((L, i) => { const pareil = A[i].every((v, k) => Math.abs(v - B[i][k]) < (k < 12 ? 1e-3 : 0.2)); L.forEach(o => { if (pareil) o.layers.disableAll(); else o.layers.set(0); }); });
  }
  F.set(R.ghostQ);
}
// Reconstruit le modèle 3D du robot avec ses dimensions actuelles (R.Rb…) : appelé quand l'étudiant change un paramètre (applyParams).
// Le nouveau modèle est construit AVANT de libérer l'ancien : si la construction échouait, la scène ne serait pas laissée vide.
function rebuildBody(R) {
  if (!T.ok) return;
  const old = { body: R.body, ghost: R.ghost, kit: R.kit, frameBase: R.frameBase, own: R.own };
  assembleBody(R, true);
  releaseBody(R, old);
  themeKit(R); T.look = -1; R.spot = undefined; R.partsK = undefined;             // couleurs du thème sur le nouveau kit, aspect (Schéma, Écorché) et projecteur réappliqués à la prochaine image
  R.body.set(R.q); R.g3.updateMatrixWorld(true);
  if (R === cur) updateLabels(R);                          // les étiquettes d'axe viennent d'être recréées, vides
}
// Reflets des robots : la même halle que scene.environment, mais avec ses sources en HDR (rampes LED du plafond, fenêtres hautes, tache de soleil)
// et des murs plus sombres. Ce sont les reflets nets de ces sources sur la peinture vernie et sur l'acier qui donnent le rendu « photo ».
// Le décor garde l'environnement de la halle ; seules les matières des robots (GLB.mats et leurs doubles, T.M, T.MD) prennent celui-ci.
function robotEnv(o = {}) {
  if (!T.renderer) return;
  try {
    const pm = new THREE.PMREMGenerator(T.renderer), es = new THREE.Scene(), bm = (k, c = [1, 1, 1]) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide });
    es.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), bm(o.murs ?? 0.14, [0.95, 0.97, 1])));
    es.add(at(new THREE.Mesh(new THREE.BoxGeometry(19.6, 19.6, 0.2), bm(o.sol ?? 0.07, [1, 0.97, 0.92])), 0, 0, -9.7));                     // sol : renvoie un peu de lumière chaude vers le dessous
    es.add(at(new THREE.Mesh(new THREE.BoxGeometry(19.6, 19.6, 0.2), bm(o.plafond ?? 0.2)), 0, 0, 9.8));
    [-5.5, 0, 5.5].forEach(y => es.add(at(new THREE.Mesh(new THREE.BoxGeometry(15, 1.1, 0.2), bm(o.rampes ?? 10, [1, 0.98, 0.95])), 0, y, 9.6)));   // rampes LED
    es.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 15, 2.6), bm(o.fenetres ?? 2.4, [0.86, 0.92, 1])), -9.7, 0, 4.6));                   // fenêtres hautes (jour froid)
    es.add(at(new THREE.Mesh(new THREE.BoxGeometry(15, 0.2, 2.6), bm(o.fenetres ?? 2.4, [0.86, 0.92, 1])), 0, 9.7, 4.6));
    es.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 7, 6), bm(o.soleil ?? 1.2, [1, 0.95, 0.86])), 9.6, -3, 1.5));                           // tache de soleil sur un mur
    es.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 3), bm(o.boite ?? 3.5, [1, 0.97, 0.93])), 9.6, 4, 4));                               // grand panneau lumineux côté vues
    const t = pm.fromScene(es, o.flou ?? 0.02).texture; pm.dispose();
    es.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
    if (T.envR) T.envR.dispose(); T.envR = t;
  } catch (e) { return; }
  const k = T.envRK = o.intensite ?? 0.85, mats = [...GLB.mats, ...GLB.mats.map(m => GLB.dim.get(m)), ...Object.values(T.M || {}), ...Object.values(T.MD || {})];
  mats.forEach(m => robotEnvMat(m, k));
}
function robotEnvMat(m, k = T.envRK) { if (!m || !('envMap' in m)) return; m.envMap = T.envR; if (m.userData.envK === undefined) m.userData.envK = m.envMapIntensity ?? 1; m.envMapIntensity = m.userData.envK * k; m.needsUpdate = true; }
function themeKit(R) { R.kit.arcs.forEach(a => { a.mat.color.copy(T.colQ); a.lm.color.copy(T.colQ); }); R.kit.arrows.forEach(a => { if (a) a.mat.color.copy(T.colQ); }); }
// Construction différée (2026-12-18) : init3D ne construit que le robot de départ ; les autres le sont en tâche de fond (donneesFond,
// 09_donnees.js), ou dans l'instant si on les choisit (selectRobot → robotMontrer). Un robot pas encore construit a de quoi traverser
// toutes les boucles sur ROBOTS : son groupe R.g3 (vide), un kit vide, aucune pièce (R.parts), une matière de quadrillage provisoire
// (applyTheme y dessine déjà le quadrillage, buildEnv pose la vraie), R.incomplet. Les champs que seule la construction pose sont
// paresseux : y toucher construit le robot (filet : aucun chemin ne trouve un robot à moitié là).
const ROBOT_TARD = ['body', 'ghost', 'own', 'frameBase', 'frameTool', 'env', 'decor', 'station'];
function robotAttente(R) {
  Object.assign(R, { construit: false, incomplet: true, manque: [], caches: [], organes: [], dem: [], vus: [], parts: [], kit: kit(R, true), gridMat: new THREE.MeshBasicMaterial() });
  ROBOT_TARD.forEach(k => Object.defineProperty(R, k, { configurable: true, enumerable: true, get() { robotConstruire(R); return R.construit ? R[k] : undefined; },
    set(v) { Object.defineProperty(R, k, { configurable: true, enumerable: true, writable: true, value: v }); } }));
}
// Corps, décor de cellule et poste opérateur d'un robot, s'il ne les a pas encore. Dans init3D, avant les postes (T.postes), la halle, le
// poste et le thème viennent après, dans l'ordre d'avant ; plus tard, tout est fait ici, comme init3D et applyTheme l'ont fait pour les autres.
function robotConstruire(R) { for (const _ of robotEtapes(R)); if (T.ok && R === cur) updateLabels(R); }
// Les formes d'un robot, calculées d'avance par tranches de « ms » : une construction à blanc (kit sans étiquettes ni repères), jetée, qui s'interrompt
// quand le temps est écoulé (GEO_PAUSE) ; reprise du début après avoir rendu la main, elle retrouve ses formes dans le cache GEO. La vraie
// construction n'a plus alors qu'à assembler : la page n'est pas figée. Six reprises au plus : chacune refait aussi ce qui n'est pas en cache.
async function robotAvance(R, ms = 80) {
  for (let n = 0; n < 6; n++) {
    const tard = GLB.tard; Object.assign(GEO_PAUSE, { ms, t: 0 }); GLB.tard = new Set();
    try { BUILD[R.id](T.M, Object.assign(kit(R, false), { live: true })); return; } catch (e) { if (e !== GEO_PAUSE) return; }       // une vraie erreur : la construction la redira
    finally { GEO_PAUSE.ms = 0; GLB.tard = tard; }
    await souffle(0);
  }
}
// Robot de départ, sous l'écran de chargement : ses étapes, la main rendue entre deux
async function robotDoux(R) { for (const _ of robotEtapes(R)) await souffle(); }
function* robotEtapes(R) {
  if (R.construit || !T.ok) return;
  R.construit = true; ROBOT_TARD.forEach(k => { delete R[k]; });
  const nl = T.labels.length, ns = (T.surf || []).length, g0 = R.gridMat;
  assembleBody(R, false); yield;
  const env = buildEnv(R); R.g3.add(env.group); R.decor = env.items; R.env = env.group;
  R.gridMat.map = g0.map; g0.dispose();                     // le quadrillage déjà dessiné passe à la vraie matière
  { const e = robotContractErrors(R, true); if (e.length) throw new Error(e.join('\n')); }      // le décor a fixé floorZ : contrat complet
  if (!T.postes) return;
  yield;
  R.station = buildStation(R);
  if (T.colQ) { T.surf.slice(ns).forEach(s => s.m.color.copy(theme === 'dark' ? s.night : s.day)); themeKit(R); } T.look = -1;
  if (T.toolLab) T.labels.slice(nl).forEach(L => { if (!L.frm) T.toolLab.el.parentNode.insertBefore(L.el, T.toolLab.el); });      // ses étiquettes avant celles de la scène, comme au départ
  decorUpgrade();
}
// Asynchrone : la construction rend la main entre ses étapes (souffle, 09_chauffe.js), pour que l'écran de chargement reste animé et que la page ne soit
// jamais figée longtemps. pret : promesse des données du niveau « atelier » ; le moteur de rendu, la lumière et les matières sont faits sans l'attendre.
async function init3D(pret) {
  const host = $('stage'), fail = t => host.insertAdjacentHTML('beforeend', `<div class="nogl">${t}</div>`);
  if (!window.THREE) return fail('La bibliothèque 3D n’a pas pu démarrer. Recharge la page.');
  let renderer; try { renderer = qualityRenderer(); } catch (e) { return fail('WebGL n’est pas disponible sur ce navigateur.'); }      // classe la machine : T.machine, T.caps, T.reg
  T.qs = qualityNow();
  renderer.setPixelRatio(pxRatio()); renderer.setClearColor(0, 0);
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; softShadows(renderer.capabilities.isWebGL2); if (decorLeger()) refletsSimples();
  renderer.localClippingEnabled = true;                                    // plans de coupe : écorché en coupe (09_coupe.js), inspecteur
  host.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 20, 40000); camera.up.set(0, 0, 1);
  scene.matrixAutoUpdate = false;                          // elle ne bouge jamais ; sinon three.js recalcule à chaque image toutes ses descendantes, robots cachés compris (parcoursVisible, 10_halle.js)
  bindHandle(renderer.domElement);                         // avant OrbitControls : la poignée a la priorité sur la rotation de la vue
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 400, maxDistance: 6000, maxPolarAngle: Math.PI * 0.495 });
  jalon('contexte'); await souffle(0);
  // Reflets : une halle simplifiée (murs gris, sol plus sombre, rampes lumineuses au plafond, bandeaux vitrés), rendue une fois en carte d'environnement (Z vers le haut)
  // Ses programmes d'ombrage partent d'abord en compilation parallèle (chauffeReflets, 09_chauffe.js : à froid, 0,4 s avec le démarrage du processus
  // graphique, pendant lesquelles la page continue à lire ses données) ; la carte est rendue dès qu'ils sont prêts, puis les reflets des robots (« reflets », plus bas).
  // Sans compilation parallèle : rendue ici, comme avant.
  let envPret = null;
  try {
    const es = new THREE.Scene(), bm = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    es.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), bm(0x8c939c)));
    [[0, 0, -9.7, 19.6, 19.6, 0.2, 0x5f646b], [0, 0, 9.8, 19.6, 19.6, 0.2, 0xc3c8ce], ...[-5.5, 0, 5.5].map(y => [0, y, 9.6, 15, 1.1, 0.2, 0xffffff]), [-9.7, 0, 4.6, 0.2, 15, 2.6, 0xe4edf8], [0, 9.7, 4.6, 15, 0.2, 2.6, 0xe4edf8], [9.6, -3, 1.5, 0.2, 7, 6, 0xf4efe8]]
      .forEach(([x, y, z, a, b, c, k]) => es.add(at(new THREE.Mesh(new THREE.BoxGeometry(a, b, c), bm(k)), x, y, z)));
    const rendre = () => {
      const pm = chauffeGenerateur(renderer); scene.environment = pm.fromScene(es, 0.04).texture; pm.dispose();
      es.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
    };
    try { if (chauffeOk(renderer)) { await souffle(); envPret = chauffeReflets(pm => pm.fromScene(es, 0.04), renderer).then(rendre).catch(() => {}).then(chauffeRefletsFin); } }
    catch (e) { envPret = null; }
    if (!envPret) rendre();
  } catch (e) {}
  T.renderer = renderer; jalon('rendu'); await souffle();
  // Lumière de plafond : les rampes LED de la halle. La clé, presque verticale, porte des ombres douces (softShadows) ; ciel diffus, jour froid des fenêtres hautes, débouchage.
  // Sa position et sa caméra d'ombre suivent la cellule du robot affiché (hallPlace).
  T.hemi = new THREE.HemisphereLight(0xfbf6ee, 0x7a6f60, 0.55); scene.add(T.hemi);
  const key = new THREE.DirectionalLight(0xfff8ef, 1.2); key.castShadow = true; T.key = key; key.shadow.mapSize.set(T.qs.shadowSize, T.qs.shadowSize);
  key.shadow.bias = -0.00025; key.shadow.normalBias = 0.8; key.shadow.radius = SOFT_K; scene.add(key, key.target); ombresSuivies(scene, key);      // carte refaite seulement si ce qui projette a changé (09_lots.js)
  const rim = new THREE.DirectionalLight(0xdbe7ff, 0.34); rim.position.set(-1600, 1400, 1300); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xfff4e6, 0.22); fill.position.set(-500, -1200, 600); scene.add(fill); T.rim = rim; T.fill = fill;
  T.arc = new THREE.PointLight(0xcfe0ff, 0, 1100, 2); scene.add(T.arc);                    // arc de soudage : allumé seulement quand la torche soude
  T.blobMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false });
  T.cam = { on: false, start: 0, p0: V3(), p1: V3(), t0: V3(), t1: V3(), a: V3(), b: V3() };
  ['pointerdown', 'wheel'].forEach(ev => renderer.domElement.addEventListener(ev, () => { T.cam.on = false; }, { passive: true }));
  // Vue opérateur : glisser tourne la tête (l'opérateur reste à sa place), la molette règle le champ de vision
  { const cv = renderer.domElement;
    cv.addEventListener('pointerdown', e => { if (!T.op || e.button !== 0) return; T.op.drag = { x: e.clientX, y: e.clientY, yaw: T.op.yaw, pitch: T.op.pitch }; T.op.t0 = -1e9; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { const O = T.op, d = O && O.drag; if (!d) return; const k = T.camera.fov * DEG / Math.max(1, T.vh || T.h); O.yaw = clamp(d.yaw + (e.clientX - d.x) * k, O.yaw0 - 1.2, O.yaw0 + 1.2); O.pitch = clamp(d.pitch + (e.clientY - d.y) * k, -1.3, 0.45); });
    ['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, () => { if (T.op) T.op.drag = null; }));
    cv.addEventListener('wheel', e => { if (!T.op) return; e.preventDefault(); T.op.fov = clamp(T.op.fov + Math.sign(e.deltaY) * 3, 20, 64); }, { passive: false }); }
  // Tablette : pincer pour zoomer en vue opérateur. Un clic bref sur l'arrêt d'urgence du pupitre l'enclenche (ou le réarme).
  { const cv = renderer.domElement, pts = new Map(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let pinch = null, down = null;
    cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); down = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (T.op && pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, fov: T.op.fov }; T.op.drag = null; } });
    cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && T.op && pts.size === 2) { const [a, b] = [...pts.values()]; T.op.fov = clamp(pinch.fov * pinch.d / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1), 20, 64); T.op.drag = null; } });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (!down || e.type !== 'pointerup' || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 500 || !T.ok || !cur.station) return;
      const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, T.camera);
      if (ray.intersectObject(cur.station.estop, false).length) estopToggle(cur); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); }
  const phys = (c, r, m, cc) => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: r, metalness: m, clearcoat: cc, clearcoatRoughness: 0.25 });
  // Matériaux du robot : carter satiné, graphite, acier poli, outil orange, réducteur gris, caoutchouc mat, aluminium brossé, verre, vis rainurée
  const M = { shell: phys('#CFD1D3', 0.42, 0, 0.5), dark: phys('#1E2125', 0.52, 0.1, 0.2), metal: phys('#C9CFD6', 0.3, 1, 0), tool: phys('#F0641E', 0.38, 0.05, 0.6),
    accent: phys('#A4ABB5', 0.5, 0.4, 0.2), rubber: phys('#252628', 0.88, 0, 0), alu: phys('#D3D8DE', 0.5, 0.92, 0), glass: phys('#DDE8F0', 0.08, 0, 1), screw: phys('#DCE0E5', 0.34, 0.9, 0),
    usin: phys('#C3C8CE', 0.44, 0.88, 0), anod: phys('#24272B', 0.46, 0.6, 0) };           // aluminium usiné anodisé, naturel et noir (bras 2R)
  // Carbone pultrudé (tiges du Delta) : noir très vernis, fibres dans le sens de la tige (texture : stries le long de v, donc sans étirement)
  M.carbon = new THREE.MeshPhysicalMaterial({ color: col('#FFFFFF'), map: carbonTex(), roughness: 0.34, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06 });
  // Carbone tissé des bras supérieurs du Delta : sergé 2×2 sombre sous un vernis brillant (carbonTissuTex)
  M.carbonTissu = new THREE.MeshPhysicalMaterial({ color: col('#FFFFFF'), map: carbonTissuTex(), roughness: 0.42, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.glass.userData.o0 = 0.28; M.screw.map = T.screwTex = screwTexture();
  // Autocollants (bandes de danger, triangle « attention »), plaques constructeur, câbles : mêmes clés que les autres matériaux (fantôme, projecteur, Schéma, Écorché)
  const po = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  Object.assign(M, { stripe: new THREE.MeshStandardMaterial(Object.assign({ map: stripeTex(), roughness: 0.5, metalness: 0 }, po)), warn: new THREE.MeshStandardMaterial(Object.assign({ map: signTex('warn'), roughness: 0.45, metalness: 0, alphaTest: 0.5 }, po)),
    plate: new THREE.MeshStandardMaterial(Object.assign({ map: plateTex('scara'), roughness: 0.32, metalness: 0.55 }, po)), plateD: new THREE.MeshStandardMaterial(Object.assign({ map: plateTex('delta'), roughness: 0.32, metalness: 0.55 }, po)), cable: phys('#24272B', 0.62, 0, 0.15) });
  // Intérieur du 6 axes dans l'écorché (ecorche6R) : gaine des câbles, tuyau d'air, pile, laiton. Hors de SOFT (applyLook), donc opaques derrière les carters en verre
  Object.assign(M, { gaine: phys('#2B2F35', 0.6, 0, 0.15), gaineG: phys('#6A727C', 0.55, 0, 0.1), tuyau: phys('#2E6FD6', 0.32, 0, 0.6), pile: phys('#24324D', 0.42, 0.1, 0.5), laiton: phys('#C9A452', 0.32, 1, 0),
    jaune: phys('#F2B400', 0.4, 0, 0.45) });                      // jaune FANUC des pièces codées posées sur les carters (plaque ronde de l'axe 2 du LR Mate)
  // Habillage des SR-3iA : acier peint du pied (rehausseScara), fil de terre vert et jaune, étiquettes des prises (reperesSRTex)
  Object.assign(M, { pied: phys('#3D444B', 0.5, 0.15, 0.3), terre: new THREE.MeshStandardMaterial({ map: pxTex('fil-terre', 8, 64, (x, w, h) => { x.fillStyle = '#E8C21A'; x.fillRect(0, 0, w, h); x.fillStyle = '#1E8A3C'; [0.05, 0.55].forEach(v => x.fillRect(0, v * h, w, h * 0.21)); }), roughness: 0.5 }),
    reperes: new THREE.MeshStandardMaterial(Object.assign({ map: reperesSRTex(), roughness: 0.5, alphaTest: 0.35 }, po)) });
  // Doubles atténués (projecteur des leçons) : mêmes clés que M
  const MD = Object.fromEntries(Object.keys(M).map(k => [k, M[k].clone()])); Object.keys(M).forEach(k => { MD[k].userData.o0 = M[k].userData.o0; });
  // Micro-défauts des carters et des pièces usinées dessinés en code (2R, Delta, rehausse du SCARA, équerre du 3R)
  [['shell', 'peinture'], ['dark', 'peinture'], ['jaune', 'peinture'], ['accent', 'fonte'], ['alu', 'brosse'], ['usin', 'anodise'], ['anod', 'anodise'], ['pied', 'peinture']].forEach(([k, t]) => { grainer(M[k], t); grainer(MD[k], t); });
  T.inner = { motor: new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.2 }), gear: new THREE.MeshStandardMaterial({ color: col('#E6EAEF'), roughness: 0.35, metalness: 0.75 }) };
  T.rangeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  T.stopMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false });
  T.wMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthTest: false, toneMapped: false });
  const xr = () => new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false });
  T.skBone = xr(); T.skJoint = xr(); T.skC1 = xr(); T.skC2 = xr();
  // Termes des équations dessinés au sol (vert = segment 1, rose = segment 2) et ellipse de manipulabilité
  T.cMat = [new THREE.MeshBasicMaterial({ toneMapped: false }), new THREE.MeshBasicMaterial({ toneMapped: false })];
  T.cz = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), T.cMat[i % 2]); m.visible = false; scene.add(m); return m; });
  T.ellMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  T.ell = new THREE.Mesh(new THREE.CircleGeometry(1, 64), T.ellMat); T.ell.visible = false; scene.add(T.ell); T.skAxis = new THREE.LineDashedMaterial({ dashSize: 10, gapSize: 8, depthTest: false, transparent: true, toneMapped: false });
  const gm = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.6, metalness: 0 }), G = Object.fromEntries(Object.keys(M).map(k => [k, gm]));   // fantôme : exactement les clés de M
  jalon('matières'); await souffle();
  // Tout ce qui ne dépend d'aucun modèle est construit pendant leur lecture (site : téléchargement ; fichier autonome : dépliage dans le worker). Le
  // robot de départ vient en dernier (« modèles », plus bas).
  Object.assign(T, { renderer, scene, camera, controls, M, MD, G, ghostMat: gm }); _cam = new THREE.Vector3();
  const depart = robotDepart();                             // seul ce robot est construit avant la première image (tous pour les tests : DON.tout)
  ROBOTS.forEach(R => {
    R.g3 = new THREE.Group(); R.g3.visible = false; parcoursVisible(R.g3); scene.add(R.g3);
    robotAttente(R);
    R.trGroup = new THREE.Group(); R.g3.add(R.trGroup);
    R.mks = []; poseMark(R, 0); poseMark(R, 1);
  });
  for (const f of HALLE_TEX) { halleTex(f); await souffle(); }      // textures dessinées de la halle, une à une, pendant que les programmes des reflets compilent
  // Dès que la carte d'environnement est rendue (sans carte graphique : une seconde ou deux de compilation), dans une tâche à eux : les reflets du robot, puis
  // les programmes de la halle, qui les lisent. La construction continue pendant ce temps. Une matière lue plus tard prend ces reflets à son arrivée (glbLire).
  let halleFaite = null; const halle = new Promise(f => { halleFaite = f; });
  const reflets = Promise.resolve(envPret).then(() => souffle(0)).then(() => { jalon('reflets'); robotEnv(); return halle; }).then(() => souffle(0)).then(chauffeHalle);
  // Halle commune (posée sous le robot affiché), poste opérateur de chaque robot : pupitre, écran, arrêt d'urgence, barrière
  T.hallG = buildHall(); T.hall = T.hallG.g; scene.add(T.hall); hmiInit();
  { const gm = new THREE.MeshStandardMaterial({ color: col('#E6DCC9'), roughness: 1, metalness: 0 }), gd = at(new THREE.Mesh(new THREE.CircleGeometry(40000, 72), gm), 0, 0, -3); gd.receiveShadow = true; T.hall.add(gd); T.horizon = gd; (T.surf = T.surf || []).push({ m: gm, day: gm.color.clone(), night: col('#2B2F35') }); }   // sol prolongé jusqu'à l'horizon
  jalon('halle'); halleFaite(); await souffle();
  // Pièce à saisir du SCARA : posée dans le centreur du milieu, elle suit la pince quand celle-ci se referme dessus
  {
    const m = new THREE.Group(), body = pxAxe(PIECE_H), tag = at(new THREE.Object3D(), 0, 0, PIECE_H + 6);
    body.castShadow = true; T.pieceBand = new THREE.MeshBasicMaterial({ toneMapped: false });
    m.add(body, at(cyl('z', 11.7, 8, T.pieceBand, { c: 1, f: 1 }), 0, 0, 14), tag); SCARA.g3.add(m);
    T.piece = { mesh: m, x: TRAY[0], y: TRAY[1], z: 40, held: false, prev: 0 }; label('goal', 'pièce', tag, 'scara').dy = 16;
  }
  // Poignée de l'outil (orange), cible des leçons (violette), trait d'encre du 2R, lien vers une cible hors de portée
  T.hMat = new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false });
  T.handle = new THREE.Group(); const hs = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 14), T.hMat); hs.renderOrder = 21; T.hRing = ringSprite(); T.hRing.scale.set(70, 70, 1); T.handle.add(hs, T.hRing); scene.add(T.handle);
  T.toolLab = label('x', 'outil', T.handle, null);
  T.goalMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, toneMapped: false });
  T.goal = new THREE.Group(); T.goalBall = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), T.goalMat); T.goalRing = at(new THREE.Mesh(new THREE.TorusGeometry(34, 2.5, 8, 48), T.goalMat), 0, 0, 1);
  T.goalLine = new THREE.Mesh(orient(new THREE.CylinderGeometry(1.5, 1.5, 1, 8), 'z', 1, false), T.goalMat); T.goal.add(T.goalBall, T.goalRing, T.goalLine); scene.add(T.goal);
  T.goalLab = label('goal', 'cible', T.goalBall, null);
  T.missMat = new THREE.LineDashedMaterial({ dashSize: 14, gapSize: 10, toneMapped: false });
  T.miss = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(1, 0, 0)]), T.missMat); T.miss.frustumCulled = false; scene.add(T.miss);
  // Traits de rappel : de l'outil au sol, puis vers les axes X et Y, avec les valeurs lues au pied
  T.pjMat = new THREE.LineDashedMaterial({ dashSize: 8, gapSize: 7, transparent: true, opacity: 0.9, toneMapped: false });
  T.pj = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 6 }, () => V3())), T.pjMat); T.pj.frustumCulled = false; scene.add(T.pj);
  T.pjL = [0, 1, 2].map(() => { const o = new THREE.Object3D(); scene.add(o); const L = label('pj', '', o, null); L.sk = true; return L; });   // cotes : seulement en mode Schéma
  T.inkPos = new Float32Array(3 * 3000); T.inkN = 0;
  T.inkGeo = new THREE.BufferGeometry(); T.inkGeo.setAttribute('position', new THREE.BufferAttribute(T.inkPos, 3)); T.inkGeo.setDrawRange(0, 0);
  T.inkMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75, toneMapped: false }); T.ink = new THREE.Line(T.inkGeo, T.inkMat); T.ink.frustumCulled = false; scene.add(T.ink);
  // Frontière de l’espace de travail : un arc qui pulse là où l'outil s'en approche
  T.pulseMat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false });
  T.pulse = new THREE.Group(); T.pulseArc = new THREE.Mesh(new THREE.TorusGeometry(1, 0.013, 6, 28, 0.5), T.pulseMat); T.pulseArc.renderOrder = 12; T.pulse.add(T.pulseArc); T.pulse.visible = false; scene.add(T.pulse);
  T.pm = new THREE.Matrix4(); T.pa = V3(); T.pb = V3(); T.pc = V3();
  // Pilotage en vitesse : vitesse commandée de l'outil (orange) et vitesse obtenue (encre), au bout de l'outil
  T.jogA = [0, 1].map(() => { const a = new THREE.ArrowHelper(V3(1, 0, 0), V3(), 100, 0xffffff, 22, 13); a.traverse(o => { if (o.material) Object.assign(o.material, { depthTest: false, transparent: true, toneMapped: false }); o.renderOrder = 22; }); a.visible = false; scene.add(a); return a; });
  T.trMat = { J: new THREE.MeshBasicMaterial({ toneMapped: false }), L: new THREE.MeshBasicMaterial({ toneMapped: false }), C: new THREE.MeshBasicMaterial({ toneMapped: false }), P: new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.75 }), bad: new THREE.MeshBasicMaterial({ toneMapped: false }) };
  // Programme : billes des points et pointillé qui les relie ; ateliers : marques violettes des places à remplir ; cordon de colle
  T.prgMat = new THREE.MeshBasicMaterial({ toneMapped: false }); T.prgLine = new THREE.LineDashedMaterial({ dashSize: 10, gapSize: 7, transparent: true, opacity: 0.8, toneMapped: false });
  T.wkLine = new THREE.LineBasicMaterial({ toneMapped: false }); T.wkLineD = new THREE.LineDashedMaterial({ dashSize: 9, gapSize: 6, toneMapped: false });
  T.beadMax = 5000; T.bead = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshStandardMaterial({ color: col('#E8A93A'), roughness: 0.3, metalness: 0 }), T.beadMax); T.bead.count = 0; T.bead.frustumCulled = false; T.bead.visible = false; scene.add(T.bead);
  jalon('scène commune'); await souffle(); await Promise.race([SUITE.lue, pageLue()]);
  await robotAvance(depart); jalon('formes');      // ses formes dessinées en code ne dépendent d'aucun fichier
  await reflets; await pret; jalon('données'); decorAvance(); await souffle();      // modèles lus et dépliés ; le décor réel est lu pendant la construction du robot (machine lente : après la première image, decorTard)
  T.ok = true; T.postes = true;
  try { while (DON.tampons.length) { glbInit(1); await souffle(); } } catch (e) { console.error('Modèles réalistes illisibles', e); }
  jalon('modèles'); await souffle();
  for (const R of DON.tout ? ROBOTS : [depart]) {
    const n = T.labels.length, frm = T.frm.length; if (R === depart) await robotDoux(R); else robotConstruire(R);
    if (R === depart) { T.labels.unshift(...T.labels.splice(n)); T.frm.unshift(...T.frm.splice(frm)); }      // étiquettes : celles du robot de départ gardent la priorité de placement
    await souffle();
  }
  jalon('robots'); chauffeTot(); await souffle();
  donneesFond();
  scene.fog = new THREE.Fog(0xefe9df, 7000, 26000);
  applyTheme(); new ResizeObserver(resize3D).observe(host); resize3D();
  decorStart();                                             // usine réelle : lumière HDRI, fond photo, matières photo (asynchrone)
}
function applyTheme() {
  if (!T.ok) return;
  const q = col(tok('--q')), x = col(tok('--x')), bad = col(tok('--bad'));
  T.colQ = q; T.colX = x; T.colBad = bad;
  ROBOTS.forEach(R => { if (R.gridMat.map) R.gridMat.map.dispose(); R.gridMat.map = gridTexture(CELL[R.id]); R.gridMat.needsUpdate = true; });
  (T.surf || []).forEach(s => s.m.color.copy(theme === 'dark' ? s.night : s.day));
  T.pieceBand.color.copy(col(tok('--goal')));
  T.goalMat.color.copy(col(tok('--goal'))); T.inkMat.color.copy(x); T.missMat.color.copy(bad); T.pjMat.color.copy(x);
  T.skBone.color.copy(col(tok('--ink'))); T.skJoint.color.copy(q); T.skAxis.color.copy(q);
  const c1 = col(tok('--c1')), c2 = col(tok('--c2')); T.skC1.color.copy(c1); T.skC2.color.copy(c2); T.cMat[0].color.copy(c1); T.cMat[1].color.copy(c2); T.ellMat.color.copy(x);
  T.trMat.J.color.copy(q); T.trMat.L.color.copy(x); T.trMat.C.color.copy(x); T.trMat.P.color.copy(col(tok('--mute'))); T.trMat.bad.color.copy(bad); T.ghostMat.color.copy(q);
  T.prgMat.color.copy(col(tok('--ink'))); T.prgLine.color.copy(col(tok('--ink'))); T.wkLine.color.copy(col(tok('--goal'))); T.wkLineD.color.copy(col(tok('--goal')));
  T.inner.motor.color.copy(q); T.pulseMat.color.copy(x); T.wMat.color.copy(col(tok('--goal'))); T.rangeMat.color.copy(col(tok('--mute'))); T.stopMat.color.copy(col(tok('--mute')));
  ROBOTS.forEach(R => { themeKit(R); if (R.ws) R.ws.userData.recolor(); });
  T.jogA[0].setColor(x); T.jogA[1].setColor(col(tok('--ink')));
  if (T.scene && T.scene.fog) T.scene.fog.color.copy(col(tok('--bg')));
  if (T.decorL0 && T.decorL0.fog) T.decorL0.fog.color.copy(col(tok('--bg'))); decorTheme(); fbTheme();
}
function resize3D() {
  if (!T.ok) return;
  const host = $('stage'), w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  T.qs.pixelRatio = qualityNow().pixelRatio;   // « ultra » dépend de la largeur de la scène
  if (T.renderer.getPixelRatio() !== pxRatio()) T.renderer.setPixelRatio(pxRatio());
  T.renderer.setSize(w, h, false); T.camera.aspect = w / h;
  // La scène remplit la fenêtre, sous la barre du haut (inT), au-dessus de la barre du bas (inB), entre les deux colonnes (offL, offR). La caméra cadre la zone
  // libre : son champ couvre fw × fh, et la fenêtre de rendu déborde autour (décalage négatif). T.vh : hauteur que couvre l'angle de champ.
  const iT = T.inT || 0, iB = T.inB || 0, iL = T.offL || 0, iR = T.offR || 0, fw = w - iL - iR, fh = h - iT - iB;
  if ((iT || iB || iL || iR) && fw > 240 && fh > 140) { T.camera.setViewOffset(fw, fh, -iL, -iT, w, h); T.vh = fh; } else { T.camera.clearViewOffset(); T.vh = h; }
  if (T.controls) T.controls.panSpeed = h / T.vh;       // OrbitControls compte en hauteur de canevas : le glisser reste sous le pointeur
  T.camera.updateProjectionMatrix(); T.w = w; T.h = h; BADGE_PX = Math.round(26 * echelle());
}
function rebuildTraces(R) {
  if (!T.ok) return;
  R.trGroup.children.forEach(c => c.geometry.dispose()); R.trGroup.clear();
  for (const t of R.traces) {
    t.mesh = t.failMesh = null;
    if (t.len > 1 && t.pts.length > 1) { t.segs = t.pts.length - 1; t.mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t.pts.map(p => V3(p[0], p[1], p[2] + (R.floorTool ? 2 : 0))), false, 'centripetal'), t.segs, t.kind === 'P' ? 2 : 3.5, 8, false), T.trMat[t.kind]); R.trGroup.add(t.mesh); }
    if (t.fail) { t.failMesh = at(new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), T.trMat.bad), ...t.pts[t.pts.length - 1]); R.trGroup.add(t.failMesh); }
  }
}
function clearInk() { if (T.ok) { T.inkN = 0; T.inkGeo.setDrawRange(0, 0); } }
// ---------- Espace de travail ----------
// 2R : feuille colorée par |det J|. SCARA : volume extrudé sur la course de d₃.
// 6 axes et Delta : nuages de points, lignes de niveau, coupes nettes et cotées.
const WS_NOTE = {
  r2: 'Trait plein : bras tendu. Pointillé : limite d’un bras replié à fond, que la butée de θ₂ empêche d’atteindre.',
  r3: 'Couleur : part des orientations φ du dernier segment possibles en ce point, butées comprises. Pointillé : zone de dextérité, où le stylo peut arriver sous tous les angles.',
  scara: 'Le volume est l’espace de travail du plan (q₁, q₂), étiré sur la course de d₃. Trait plein : bras tendu ; pointillé : bras replié sans butée. Le trou central et la part manquante à l’arrière viennent des butées.',
  r6: 'Chaque point est une pose tirée au hasard, les 6 angles dans leurs butées, placée par le MGD. Pointillé : l’espace de travail à hauteur d’épaule. Curseur Z : coupe horizontale.',
  delta: 'Un point tous les 15 mm, testé un par un : MGI des trois bras, butées, puis contacts entre pièces (tous les 30 mm). Le haut est limité par la butée basse et les collisions, le bas s’arrondit quand les avant-bras se tendent.',
};
function gridContours(grid, nx, ny, thr = 0.5) {
  const val = (i, j) => (i >= 0 && j >= 0 && i < nx && j < ny) ? grid[j * nx + i] : 0, segs = [];
  const tt = (u, v) => Math.min(1, Math.max(0, (thr - u) / ((v - u) || 1e-9)));
  const tbl = { 1: [['L', 'T']], 2: [['T', 'R']], 3: [['L', 'R']], 4: [['R', 'B']], 5: [['L', 'T'], ['R', 'B']], 6: [['T', 'B']], 7: [['L', 'B']], 8: [['B', 'L']], 9: [['B', 'T']], 10: [['T', 'R'], ['B', 'L']], 11: [['B', 'R']], 12: [['R', 'L']], 13: [['R', 'T']], 14: [['T', 'L']] };
  for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    const A = val(i, j), B = val(i + 1, j), C = val(i + 1, j + 1), D = val(i, j + 1), k = (A > thr) | (B > thr) << 1 | (C > thr) << 2 | (D > thr) << 3;
    if (k === 0 || k === 15) continue;
    const P = { T: [i + tt(A, B), j], R: [i + 1, j + tt(B, C)], B: [i + tt(D, C), j + 1], L: [i, j + tt(A, D)] };
    tbl[k].forEach(([u, v]) => segs.push([P[u], P[v]]));
  }
  const key = p => p[0].toFixed(4) + ',' + p[1].toFixed(4), adj = new Map();
  segs.forEach((sg, n) => sg.forEach(p => { const k = key(p); if (!adj.has(k)) adj.set(k, []); adj.get(k).push(n); }));
  const used = new Uint8Array(segs.length), loops = [];
  for (let n0 = 0; n0 < segs.length; n0++) {
    if (used[n0]) continue;
    used[n0] = 1; const loop = [segs[n0][0], segs[n0][1]]; let cp = segs[n0][1];
    for (;;) { const nxt = (adj.get(key(cp)) || []).find(m => !used[m]); if (nxt === undefined) break; used[nxt] = 1; const sg = segs[nxt]; cp = key(sg[0]) === key(cp) ? sg[1] : sg[0]; loop.push(cp); }
    loop.pop(); if (loop.length > 8) loops.push(loop);
  }
  return loops;
}
function blurGrid(g, nx, ny, passes = 2) {
  let srcG = Float32Array.from(g);
  for (let p = 0; p < passes; p++) {
    const dstG = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let sm = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, y = j + dj; if (x >= 0 && y >= 0 && x < nx && y < ny) sm += srcG[y * nx + x]; } dstG[j * nx + i] = sm / 9; }
    srcG = dstG;
  }
  return srcG;
}
function chaikin(pts, it = 2) { for (let k = 0; k < it; k++) { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; out.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } pts = out; } return pts; }
// Valeurs d'une grille prolongées hors du masque M (moyenne des voisins déjà connus, passes successives) : une ligne de niveau ne longe alors plus le bord de la zone
function wsExtend(K, M, nx, ny, passes = 6) {
  let v = Float32Array.from(K), m = Uint8Array.from(M);
  for (let p = 0; p < passes; p++) {
    const v2 = Float32Array.from(v), m2 = Uint8Array.from(m);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const n = i + nx * j; if (m[n]) continue; let s = 0, w = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, y = j + dj; if (x >= 0 && y >= 0 && x < nx && y < ny && m[x + nx * y]) { s += v[x + nx * y]; w++; } }
      if (w) { v2[n] = s / w; m2[n] = 1; }
    }
    v = v2; m = m2;
  }
  return v;
}
// Point rond (bord adouci) pour les nuages de points de l'espace de travail : une seule texture, partagée
let _wsDot = null;
function wsDot() {
  if (_wsDot) return _wsDot;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 31);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return _wsDot = new THREE.CanvasTexture(c);
}
const wsPts = (tint, o, size, key) => tint(new THREE.PointsMaterial({ size, map: wsDot(), alphaTest: 0.35, transparent: true, opacity: o, depthWrite: false, toneMapped: false }), key);
// Couleur d'un matériau de la zone, lue dans le thème : 'x' (orange, l'outil), 'bad' (rouge), 'ink' (encre)
function wsPaint(m, key) { const c = key === 'bad' ? T.colBad : key === 'ink' ? col(tok('--ink')) : T.colX; (m.uniforms ? m.uniforms.color.value : m.color).copy(c); }
// Traits regroupés en un seul objet : add(a, b) ajoute le segment [a, b], poly(points, fermé) une ligne brisée ; mesh(ordre) rend l'objet à poser dans la scène
function wsSegs(mat) {
  const p = [];
  return { mat, add(a, b) { p.push(a[0], a[1], a[2], b[0], b[1], b[2]); },
    poly(pts, closed) { for (let i = 0; i + 1 < pts.length + (closed ? 1 : 0); i++) this.add(pts[i], pts[(i + 1) % pts.length]); },
    mesh(ro = 5) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.LineSegments(g, mat); if (mat.isLineDashedMaterial) m.computeLineDistances(); m.renderOrder = ro; m.frustumCulled = false; return m; } };
}
// Arc de cercle d'axe Z, de rayon r à la hauteur z, de a0 à a1 (degrés), un point tous les 3° au plus
function wsArc(r, z, a0, a1) { const n = Math.max(2, Math.ceil((a1 - a0) / 3)), pts = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * DEG; pts.push([r * Math.cos(a), r * Math.sin(a), z]); } return pts; }
// Rayons où des contours (r, z) coupent l'horizontale z, triés : entre le 1er et le 2e, le 3e et le 4e…, on est dans la zone
function wsCross(loops, z) { const rs = []; for (const l of loops) for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; if ((p[1] <= z) !== (q[1] <= z)) rs.push(p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1])); } return rs.sort((a, b) => a - b); }
// Fondu d'un groupe de matériaux : opacité de départ × c
function wsFade(mats, c) { mats.forEach(m => { if (m.userData.o0 === undefined) m.userData.o0 = m.opacity; m.opacity = m.userData.o0 * c; }); }
// Cercles limites d'un bras plan, tracés et cotés à la hauteur z : r = L1 + L2 (bras tendu) et r = |L1 − L2| (bras replié, limite théorique sans butée)
function wsRings(R, z, tint, tag) {
  const rings = new THREE.Group(), rOut = R.L1 + R.L2, rIn = Math.abs(R.L1 - R.L2);
  const circle = (r, dashed) => {
    const pts = []; for (let k = 0; k <= 128; k++) pts.push(V3(r * Math.cos(k / 64 * Math.PI), r * Math.sin(k / 64 * Math.PI), z));
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), tint(dashed ? new THREE.LineDashedMaterial({ dashSize: 9, gapSize: 7, toneMapped: false }) : new THREE.LineBasicMaterial({ toneMapped: false })));
    if (dashed) l.computeLineDistances(); rings.add(l);
  };
  const lab = (r, ang, html) => { const o = at(new THREE.Object3D(), r * Math.cos(ang), r * Math.sin(ang), z); rings.add(o); tag(html, o); };
  circle(rOut); circle(rIn, true);
  lab(rOut, 2.15, `r = L<sub>1</sub> + L<sub>2</sub> = ${rOut} mm`); lab(rIn, -0.6, `r = |L<sub>1</sub> − L<sub>2</sub>| = ${rIn} mm`);
  return rings;
}
// Bras plan (2R) : feuille colorée par |det J| = L1·L2·|sin q2|, pâle près des singularités.
// Elle est construite dans l'espace des angles (q1 en colonnes, q2 en lignes) : pendant le balayage, on voit l'arc décrit
// par q2 (le second segment tourne seul), puis cet arc entraîné autour de la base par q1. La forme vient de là.
function wsSheet(R, tint, tag) {
  const J1 = R.joints[0], J2 = R.joints[1], n1 = 136, n2 = 100, nv = (n1 + 1) * (n2 + 1), pos = new Float32Array(nv * 3), colr = new Float32Array(nv * 3), idx = [], gen = [];
  const lo = col('#FBEADF'), cc = new THREE.Color();
  for (let i = 0; i <= n1; i++) for (let j = 0; j <= n2; j++) {
    const a = (J1.min + (J1.max - J1.min) * i / n1) * DEG, q2 = (J2.min + (J2.max - J2.min) * j / n2) * DEG, k = (i * (n2 + 1) + j) * 3;
    const x = R.L1 * Math.cos(a) + R.L2 * Math.cos(a + q2), y = R.L1 * Math.sin(a) + R.L2 * Math.sin(a + q2);
    pos[k] = x; pos[k + 1] = y; cc.copy(lo).lerp(T.colX, Math.abs(Math.sin(q2))); colr[k] = cc.r; colr[k + 1] = cc.g; colr[k + 2] = cc.b;
    if (i === 0) gen.push(V3(x, y, 0.8));
  }
  for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) { const a = i * (n2 + 1) + j, b = a + n2 + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3)); g.setIndex(idx);
  // Pochoir : un pixel n'est peint qu'une fois, même là où les postures « coude droit » et « coude gauche » se recouvrent
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.68, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  const grp = new THREE.Group(), sheet = new THREE.Mesh(g, mat), line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(gen), tint(new THREE.LineBasicMaterial({ toneMapped: false })));
  sheet.renderOrder = 4; line.renderOrder = 5;
  const rings = wsRings(R, 1, tint, tag);
  grp.add(sheet, line, rings);
  return { grp, sweep(a, b, done) {
    line.visible = !done; line.geometry.setDrawRange(0, 1 + Math.floor(a * n2)); line.rotation.z = b * (J1.max - J1.min) * DEG;
    g.setDrawRange(0, Math.floor(b * n1) * n2 * 6); rings.visible = done;
  } };
}
// Frontière d'un bras plan (2R, SCARA) : rayon (bras tendu, ou replié au maximum des butées) dont l'outil approche à moins de 20 mm, et placement de l'arc ; 0 sinon
function wsNearPlanar(R, F) {
  const tip = F.tip, r = Math.hypot(tip[0], tip[1]), fold = Math.max(Math.abs(R.joints[1].min), Math.abs(R.joints[1].max)) * DEG, rOut = R.L1 + R.L2, rIn = Math.sqrt(R.L1 * R.L1 + R.L2 * R.L2 + 2 * R.L1 * R.L2 * Math.cos(fold));
  const rb = rOut - r < 20 ? rOut : r - rIn < 20 ? rIn : 0;
  if (rb) { T.pulse.quaternion.identity(); T.pulse.position.set(0, 0, R.floorTool ? 1.6 : tip[2]); T.pulseArc.rotation.z = Math.atan2(tip[1], tip[0]) - 0.25; }
  return rb;
}
// Espace de travail de chaque robot, appelée par buildWS : WS[id](R, g, outils). Elle remplit le groupe g et fixe g.userData.sweep (balayage),
// et facultativement section / inCut / zone (plan de coupe), near(F) (frontière qui pulse : renvoie le rayon, ou 0),
// work(ms) (calcul découpé en tranches, appelé à chaque image jusqu'à done), repaint (après un changement de thème) et dispose (textures).
// Outils : ph (phase du balayage), tint (matériau → couleur du thème), vol, edge, flat, line (matériaux), tag (cote HTML). Un robot sans entrée n'a pas de zone.
const WS = {
  r2(R, g, { ph, tint, tag }) {
    const U = g.userData;
    const S = wsSheet(R, tint, tag); S.grp.position.z = 0.9; g.add(S.grp);
    U.sweep = p => S.sweep(ph(p, 0, 0.3), ph(p, 0.3, 1), p >= 1);
    U.near = F => wsNearPlanar(R, F);
  },
  // 3R : en chaque point de la feuille, quelle part des orientations φ du dernier segment est possible (butées comprises) ?
  // Pâle : le stylo n'y arrive que sous quelques angles. Orange vif : sous tous les angles (zone de dextérité). Calcul : 72 valeurs de φ × 2 coudes, MGI fermé.
  r3(R, g, { ph, line, tag }) {
    const U = g.userData, cell = 6, h = R.L1 + R.L2 + R.L3 + 12, nx = Math.ceil(2 * h / cell) + 1, NPHI = 72, F = new Float32Array(nx * nx), X = i => -h + i * cell;
    for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) {
      const x = X(i), y = X(j); if (Math.hypot(x, y) > R.L1 + R.L2 + R.L3 + 1) continue;
      let c = 0; for (let k = 0; k < NPHI; k++) if (R.ikPhi(x, y, k * 360 / NPHI - 180, 1) || R.ikPhi(x, y, k * 360 / NPHI - 180, -1)) c++;
      F[i + nx * j] = c / NPHI;
    }
    const data = new Uint8Array(nx * nx * 4), tex = new THREE.DataTexture(data, nx, nx, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.encoding = THREE.sRGBEncoding;
    const rgb = v => { const c = new THREE.Color(tok(v)); return [c.r * 255, c.g * 255, c.b * 255]; };
    const paint = () => {
      const hi = rgb('--x'), card = rgb('--card'), lo = card.map((v, k) => v + (hi[k] - v) * 0.12);
      for (let p = 0; p < nx * nx; p++) { const f = F[p], o = 4 * p, t = Math.pow(f, 0.8); for (let k = 0; k < 3; k++) data[o + k] = lo[k] + (hi[k] - lo[k]) * t; data[o + 3] = f > 0 ? 175 : 0; }
      tex.needsUpdate = true;
    };
    paint();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(nx * cell, nx * cell), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    sheet.position.z = 0.8; sheet.renderOrder = 4; g.add(sheet);
    const toW = ([gi, gj]) => [X(0) + gi * cell, X(0) + gj * cell, 1.2], eR = wsSegs(line(0.9)), eD = wsSegs(line(0.9, 'ink', [9, 7]));
    gridContours(blurGrid(F.map(v => v > 0 ? 1 : 0), nx, nx, 1), nx, nx).forEach(l => eR.poly(chaikin(l, 2).map(toW), true));
    gridContours(blurGrid(F.map(v => v > 0.999 ? 1 : 0), nx, nx, 1), nx, nx).forEach(l => eD.poly(chaikin(l, 2).map(toW), true));
    const lines = new THREE.Group(); lines.add(eR.mesh(5), eD.mesh(5)); g.add(lines);
    const rOut = R.L1 + R.L2 + R.L3, o1 = at(new THREE.Object3D(), rOut * Math.cos(2.2), rOut * Math.sin(2.2), 1.2); lines.add(o1);
    tag(`r = L<sub>1</sub> + L<sub>2</sub> + L<sub>3</sub> = ${rOut} mm`, o1);
    U.repaint = paint; U.dispose = () => tex.dispose();
    U.sweep = p => { const c = ph(p, 0, 1); sheet.material.opacity = c; sheet.visible = c > 0; wsFade([eR.mat, eD.mat], c); lines.visible = p >= 0.3; };
  },
  scara(R, g, { ph, vol, edge, tint, tag }) {
    const U = g.userData;
    // Le volume : l’espace de travail du plan (q1, q2), étirée sur la course de d3. Les cercles limites et leurs cotes sont posés sur sa face du haut.
    const zLo = R.Z0 - R.joints[2].max, zHi = R.Z0 - R.joints[2].min, volG = at(new THREE.Group(), 0, 0, zLo); g.add(volG);
    const cell = 6, x0 = -480, nx = 161, ny = 161, grid = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const X = x0 + i * cell, Y = x0 + j * cell; if (Math.hypot(X, Y) > R.L1 + R.L2 + 1) continue;
      if (solveIK(R, [X, Y, 200, 0], { arm: 1 }, [0, 0, 100, 0]).q || solveIK(R, [X, Y, 200, 0], { arm: -1 }, [0, 0, 100, 0]).q) grid[j * nx + i] = 1;
    }
    const loops = gridContours(blurGrid(grid, nx, ny, 1), nx, ny).map(l => chaikin(l, 1).map(([gx, gy]) => [x0 + gx * cell, x0 + gy * cell]));
    if (loops.length) {
      loops.sort((p, q) => Math.abs(polyAire(q)) - Math.abs(polyAire(p)));
      const shape = new THREE.Shape(loops[0].map(p => new THREE.Vector2(p[0], p[1])));
      loops.slice(1).forEach(l => shape.holes.push(new THREE.Path(l.map(p => new THREE.Vector2(p[0], p[1])))));
      volG.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: zHi - zLo, bevelEnabled: false, curveSegments: 1 }), vol(0.09)));
      loops.forEach(l => [0, zHi - zLo].forEach(z => volG.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(l.map(p => V3(p[0], p[1], z))), edge(0.6)))));
    }
    const rings = wsRings(R, zHi - zLo + 1, tint, tag); volG.add(rings);
    U.sweep = p => { const c = ph(p, 0, 1); volG.visible = c > 0; volG.scale.z = Math.max(0.001, c); rings.visible = p >= 1; };
    U.near = F => wsNearPlanar(R, F);
  },
  r6(R, g, { ph, tint, flat, line, tag }) {
    const U = g.userData;
    // 1) Centre du poignet dans le plan vertical du bras, devant (F) et derrière (B) l'axe 1
    const cell = 10, nr = 80, nz = 120, rc = Math.round(R.D6 / cell), Fw = new Uint8Array(nr * nz), Bw = new Uint8Array(nr * nz), J1 = R.joints[0], J2 = R.joints[1], J3 = R.joints[2];
    for (let a2 = J2.min; a2 <= J2.max; a2 += 0.5) for (let a3 = J3.min; a3 <= J3.max; a3 += 0.5) {
      const q2 = a2 * DEG, q3 = a3 * DEG, r = R.A2 * Math.sin(q2) + R.A3 * Math.cos(q2 + q3), z = R.D1 + R.A2 * Math.cos(q2) - R.A3 * Math.sin(q2 + q3), i = Math.round(Math.abs(r) / cell), j = Math.round(z / cell);
      if (i < nr && j >= 0 && j < nz) (r >= 0 ? Fw : Bw)[j * nr + i] = 1;
    }
    // 2) Outil = poignet + D6 dans une direction quelconque. Atteignable : un poignet à moins de D6. Dextérité : tous.
    const disk = []; for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) if (di * di + dj * dj <= rc * rc) disk.push([di, dj]);
    const body = (i, j) => i * cell < 105 && j * cell < R.D1 + 60;
    const side = (own, other) => {
      const reach = new Uint8Array(nr * nz), dext = new Uint8Array(nr * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nr; i++) {
        if (body(i, j)) continue;
        let any = false, all = true;
        for (const [di, dj] of disk) { const ii = i + di, jj = j + dj, sg = ii >= 0 ? own : other, k = Math.abs(ii), w = k < nr && jj >= 0 && jj < nz ? sg[jj * nr + k] : 0; if (w) any = true; else all = false; if (any && !all) break; }
        if (any) reach[j * nr + i] = 1; if (all) dext[j * nr + i] = 1;
      }
      return { reach, dext };
    };
    const SF = side(Fw, Bw), SB = side(Bw, Fw), or = (p, q) => p.map((v, k) => v | q[k]), rU = or(SF.reach, SB.reach), dU = or(SF.dext, SB.dext);
    // Contours lissés (8 passes d'une moyenne 1-2-1, les points posés sur l'axe y restent) : sans cela, les marches de la grille de 10 mm font onduler le verre
    const smooth = l => { for (let k = 0; k < 8; k++) l = l.map((p, i) => { if (p[0] <= 0) return p; const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return [Math.max(0, (a[0] + 2 * p[0] + b[0]) / 4), (a[1] + 2 * p[1] + b[1]) / 4]; }); return l; };
    const toLoops = (grid, blur) => gridContours(blurGrid(grid, nr, nz, blur), nr, nz).map(l => smooth(chaikin(l, 1).map(([gi, gj]) => [Math.max(0, gi * cell), Math.max(0, gj * cell)])));
    const Ul = toLoops(rU, 2), LF = toLoops(SF.reach, 2), LB = toLoops(SB.reach, 2), DU = toLoops(dU, 1), DF = toLoops(SF.dext, 1), DB = toLoops(SB.dext, 1);
    // 3) Secteurs d'azimut [contours atteignables, contours de dextérité, début, fin (°)] : devant seulement, derrière seulement, ou les deux, selon les butées de l'axe 1
    const lim = 180 - J1.max, sectors = [[Ul, DU, lim, J1.max], [Ul, DU, J1.min, -lim], [LF, DF, -lim, lim], [LB, DB, J1.max, 360 + J1.min]].filter(s => s[3] - s[2] > 0.01);
    // 4) Nuage de points (méthode de Monte-Carlo) : des poses tirées au hasard, les 6 angles dans leurs butées ; le MGD place l'outil.
    //    Le nuage dessine le volume sans aucune surface calculée. Points clairs : atteignable ; points denses : zone de dextérité.
    const zoneOf = (x, y, z) => { const i = Math.round(Math.hypot(x, y) / cell), j = Math.round(z / cell); return i < nr && j >= 0 && j < nz ? (dU[j * nr + i] ? 2 : rU[j * nr + i] ? 1 : 0) : 0; };
    const pa = [], pd = [], q = R.joints.map(() => 0);
    for (let n = 0; n < 40000; n++) {
      R.joints.forEach((J, k) => { q[k] = J.min + Math.random() * (J.max - J.min); });
      const F = R.fk(q); if (!F || F.err) continue; const t = F.tip, z = zoneOf(t[0], t[1], t[2]); if (z) (z === 2 ? pd : pa).push(t[0], t[1], t[2]);
    }
    const cloud = (arr, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const p = new THREE.Points(geo, mat); p.frustumCulled = false; p.renderOrder = 4; g.add(p); return p; };
    const cA = cloud(pa, wsPts(tint, 0.5, 10)), cD = cloud(pd, wsPts(tint, 1, 11)), nA = pa.length / 3, nD = pd.length / 3;
    const cutG = new THREE.Group();
    // Cotes : portée à hauteur d'épaule (A2 + A3 + D6), hauteur maximale (D1 + A2 + A3 + D6)
    const pts = LF.flat(), dim = wsSegs(line(0.7, 'ink', [8, 6])), rev = wsSegs(line(0.55, 'x', [10, 8]));
    if (pts.length) {
      const zMax = Math.max(...pts.map(p => p[1])), near = pts.filter(p => Math.abs(p[1] - R.D1) < 40), rMax = near.length ? Math.max(...near.map(p => p[0])) : 0;
      dim.add([0, 0, R.D1], [rMax, 0, R.D1]); [0, rMax].forEach(r => dim.add([r, 0, R.D1 - 18], [r, 0, R.D1 + 18]));
      const o1 = at(new THREE.Object3D(), rMax * 0.55, 0, R.D1), o2 = at(new THREE.Object3D(), 0, 0, zMax); cutG.add(o1, o2);
      sectors.forEach(([, , a0, a1]) => rev.poly(wsArc(rMax, R.D1, a0, a1)));   // cercle de portée à hauteur d'épaule : la coupe tourne sur lui
      tag(`rayon A<sub>2</sub> + A<sub>3</sub> + D<sub>6</sub> = ${R.A2 + R.A3 + R.D6} mm`, o1); tag(`Z max = D<sub>1</sub> + A<sub>2</sub> + A<sub>3</sub> + D<sub>6</sub> = ${frInt(R.D1 + R.A2 + R.A3 + R.D6)} mm`, o2);
    }
    cutG.add(dim.mesh(7)); g.add(cutG); U.cut = cutG; const revM = rev.mesh(5); g.add(revM);
    // 7) Coupe horizontale réglable : à la hauteur Z, une couronne par secteur et par intervalle de rayon (clair = atteignable, dense = dextérité), contours nets
    const secG = new THREE.Group(), secDyn = new THREE.Group(), sR = flat(0.06), sD = flat(0.14), oR = line(0.85), oD = line(1);
    const plate = new THREE.Mesh(new THREE.CircleGeometry(780, 96), flat(0.025)), rim = wsSegs(line(0.3)); rim.poly(wsArc(780, 0, 0, 360)); plate.renderOrder = 5;
    secG.add(plate, rim.mesh(5), secDyn); g.add(secG);
    U.section = z => {
      secDyn.children.forEach(o => o.geometry.dispose()); secDyn.clear();
      const SR = wsSegs(oR), SD = wsSegs(oD); let n = 0;
      sectors.forEach(([Rl, Dl, a0, a1]) => [[Rl, sR, SR, 0.3], [Dl, sD, SD, 0.9]].forEach(([L, fm, S, dz]) => {
        const rs = wsCross(L, z);
        for (let k = 0; k + 1 < rs.length; k += 2) {
          const r0 = rs[k], r1 = rs[k + 1], m = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.5, r0), r1, Math.max(4, Math.ceil((a1 - a0) / 3)), 1, a0 * DEG, (a1 - a0) * DEG), fm);
          m.position.z = dz; m.renderOrder = 6; secDyn.add(m); n++;
          S.poly(wsArc(r1, dz, a0, a1)); if (r0 > 2) S.poly(wsArc(r0, dz, a0, a1));
        }
      }));
      secDyn.add(SR.mesh(7), SD.mesh(7)); secG.position.z = z; U.secN = n;
    };
    U.inCut = () => U.secN > 0;
    // 8) Apparition : les poses s'ajoutent une à une (le nuage se densifie), puis les cotes ; la coupe horizontale à la fin
    const late = [dim.mat, rev.mat];
    U.sweep = p => { const c = ph(p, 0, 0.8); cA.geometry.setDrawRange(0, Math.floor(c * nA)); cD.geometry.setDrawRange(0, Math.floor(c * nD)); cutG.visible = revM.visible = p > 0.5; wsFade(late, ph(p, 0.5, 1)); secG.visible = p >= 1; };
    // Où est ce point ? 0 = hors d'atteinte, 1 = atteignable seulement, 2 = zone de dextérité
    U.zone = zoneOf;
    // La limite touchée est celle du centre du poignet, à A2 + A3 de l'épaule (bras tendu)
    U.near = F => {
      const w = F.wr, rr = Math.hypot(w[0], w[1]), dz = w[2] - R.D1;
      if (R.A2 + R.A3 - Math.hypot(rr, dz) < 20 && rr > 1) {
        T.pa.set(w[0] / rr, w[1] / rr, 0); T.pb.set(0, 0, 1); T.pc.crossVectors(T.pa, T.pb);
        T.pulse.quaternion.setFromRotationMatrix(T.pm.makeBasis(T.pa, T.pb, T.pc)); T.pulse.position.set(0, 0, R.D1); T.pulseArc.rotation.z = Math.atan2(dz, rr) - 0.25;
        return R.A2 + R.A3;
      }
      return 0;
    };
  },
  // Delta : pas de forme fermée simple, on teste chaque point d'une grille de 15 mm. Le calcul est découpé en tranches (work) et se voit :
  // un plan de balayage descend couche par couche, et chaque couche de 60 mm laisse sa ligne de niveau. À la fin, le volume en verre (surface nets),
  // la part rognée par les collisions (rouge), le cylindre utile, et la coupe horizontale colorée par l'indice de conditionnement.
  delta(R, g, { ph, tint, flat, line, tag }) {
    const U = g.userData, Rb = R.Rb, Rp = R.Rp, La = R.La, Lb = R.Lb, qMin = R.joints[0].min, qMax = R.joints[0].max, cell = 15, pad = 2;
    // Grille : la boîte des curseurs X, Y, Z (opsBox), élargie de deux mailles pour que la surface se referme. Nœud (i, j, k) en (X(i), Y(j), Z(k)).
    const b0 = R.ops.map(o => o.min - pad * cell), [nx, ny, nz] = R.ops.map((o, a) => Math.ceil((o.max + pad * cell - b0[a]) / cell) + 1), N = nx * ny * nz;
    const X = i => b0[0] + i * cell, Y = j => b0[1] + j * cell, Z = k => b0[2] + k * cell, id = (i, j, k) => i + nx * (j + ny * k), qq = [0, 0, 0];
    // Le point (x, y, z) est-il atteignable ? MGI de chaque bras (forme fermée, comme ikSteps), butées, puis MGD de contrôle (bonne branche) :
    // la règle de solveIK, sans les contacts. Range les angles dans qq.
    const reach = (x, y, z) => {
      if (z >= 0) return false;
      for (let i = 0; i < 3; i++) {
        const u = DELTA_U[i], e = x * u[0] + y * u[1] + Rp - Rb, tau = -x * u[1] + y * u[0], a = -2 * La * e, b = 2 * La * z, c = Lb * Lb - La * La - (e * e + tau * tau + z * z), rr = Math.hypot(a, b);
        if (!(rr > 0) || c < -rr || c > rr) return false;
        const th = wrap180((Math.atan2(b, a) + Math.acos(c / rr)) / DEG); if (th < qMin - 1e-6 || th > qMax + 1e-6) return false; qq[i] = th;
      }
      const F = R.fk(qq); return !F.err && Math.abs(F.op[0] - x) + Math.abs(F.op[1] - y) + Math.abs(F.op[2] - z) < 1e-3;
    };
    // ok : MGI + butées ; hit : contacts, un nœud sur deux dans chaque direction (0 = pas calculé, 1 = posture saine, 2 = deux pièces se touchent)
    const ok = new Uint8Array(N), cnx = (nx >> 1) + 1, cny = (ny >> 1) + 1, hit = new Uint8Array(cnx * cny * ((nz >> 1) + 1)), cid = (i, j, k) => (i >> 1) + cnx * ((j >> 1) + cny * (k >> 1));
    // Contact au nœud (i, j, k) : vote des nœuds pairs voisins où il a été calculé
    const contact = (i, j, k) => {
      let s = 0, w = 0;
      for (let c = k - (k & 1); c <= k + (k & 1); c += 2) for (let b = j - (j & 1); b <= j + (j & 1); b += 2) for (let a = i - (i & 1); a <= i + (i & 1); a += 2) {
        if (a >= nx || b >= ny || c >= nz) continue; const h = hit[cid(a, b, c)]; if (h) { w++; if (h === 2) s++; }
      }
      return s * 2 > w;
    };
    const cylM = line(0.8, 'ink', [14, 10]), fCyl = flat(0.07, 'ink');
    // Nuage : un point par nœud testé (décalé au hasard dans sa maille, pour ne pas dessiner une grille), orange s'il est accessible, rouge s'il y a collision
    const cloud = mat => { const a = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); geo.setDrawRange(0, 0); const p = new THREE.Points(geo, mat); p.frustumCulled = false; p.renderOrder = 4; g.add(p); return { a, geo, n: 0 }; };
    const cA = cloud(wsPts(tint, 0.75, 10)), cC = cloud(wsPts(tint, 0.9, 10, 'bad')), jit = () => (Math.random() - 0.5) * cell;
    const pushPt = (C, x, y, z) => { const o = 3 * C.n++; C.a[o] = x + jit(); C.a[o + 1] = y + jit(); C.a[o + 2] = z + jit(); };
    const flush = () => [cA, cC].forEach(C => { C.geo.attributes.position.needsUpdate = true; C.geo.setDrawRange(0, C.n); });
    // Plan de balayage (le cadre de la grille) : il descend, et chaque couche calculée laisse ses points
    const scan = wsSegs(line(0.9));
    scan.poly([[X(0), Y(0), 0], [X(nx - 1), Y(0), 0], [X(nx - 1), Y(ny - 1), 0], [X(0), Y(ny - 1), 0]], true); const scanM = scan.mesh(8); g.add(scanM);
    const toW = z => ([gi, gj]) => [X(0) + gi * cell, Y(0) + gj * cell, z];
    const layer = k => { if (k < 0 || k >= nz) return; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (ok[id(i, j, k)]) pushPt(contact(i, j, k) ? cC : cA, X(i), Y(j), Z(k)); };
    const cylG = new THREE.Group(); cylG.visible = false; g.add(cylG);
    U.progress = 0; U.done = false;
    function* job() {
      for (let k = nz - 1; k >= 0; k--) {                                    // du haut (près des moteurs) vers le bas
        const z = Z(k); scanM.position.z = z; U.progress = (nz - 1 - k) / nz;
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (reach(X(i), Y(j), z)) ok[id(i, j, k)] = 1;
        if (!(k & 1)) for (let j = 0; j < ny; j += 2) for (let i = 0; i < nx; i += 2) if (ok[id(i, j, k)]) { reach(X(i), Y(j), z); hit[cid(i, j, k)] = R.poseErr(qq.slice()) ? 2 : 1; yield; }
        if (!(k & 1)) { layer(k + 1); layer(k); flush(); }               // couche impaire : ses contacts se votent avec la couche paire du dessous
        yield;
      }
      scanM.visible = false; U.progress = 1;
      // Volume accessible (MGI + butées, sans collision), pour le cylindre utile
      const fa = new Float32Array(N);
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = id(i, j, k); if (ok[n] && !contact(i, j, k)) fa[n] = 1; }
      yield;
      // Cylindre utile : le plus grand cylindre d'axe Z (volume π·r²·h) tout entier dans la zone accessible. rIn[k] = rayon du plus grand disque centré, couche k.
      const rIn = new Float32Array(nz);
      for (let k = 0; k < nz; k++) { let m = Infinity; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!fa[id(i, j, k)]) { const r = Math.hypot(X(i), Y(j)); if (r < m) m = r; } rIn[k] = Math.max(0, m - cell / 2); }
      let best = null;
      for (let h = 3; h <= nz; h++) for (let k0 = 0; k0 + h <= nz; k0++) { let r = Infinity; for (let k = k0; k < k0 + h; k++) r = Math.min(r, rIn[k]); const H = (h - 1) * cell, v = r * r * H; if (r > 0 && (!best || v > best.v)) best = { v, r: Math.floor(r / 5) * 5, z0: Z(k0), z1: Z(k0 + h - 1) }; }
      if (best && best.r > 0) {
        const { r, z0, z1 } = best, S = wsSegs(cylM); [z0, z1].forEach(z => S.poly(wsArc(r, z, 0, 360)));
        for (let a = 0; a < 360; a += 45) { const c = r * Math.cos(a * DEG), s = r * Math.sin(a * DEG); S.add([c, s, z0], [c, s, z1]); }
        const o = at(new THREE.Object3D(), r * Math.cos(60 * DEG), r * Math.sin(60 * DEG), z1); cylG.add(S.mesh(6), o);       // cote à droite de l'écran dans les vues Face et Iso
        const cy = new THREE.Mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 72, 1, true).rotateX(Math.PI / 2), fCyl); cy.position.z = (z0 + z1) / 2; cy.renderOrder = 4; cylG.add(cy);
        U.cyl = { d: 2 * r, h: z1 - z0 }; tag(`cylindre utile Ø ${frInt(2 * r)} × ${frInt(z1 - z0)} mm`, o, 'ink').dy = 16;
      }
      U.done = true; U.t0 = null; U.cutZ = null;                              // le balayage repart (fondu du verre) et la coupe se calcule
    }
    const it = job();
    U.work = ms => { const t0 = performance.now(); while (performance.now() - t0 < ms) if (it.next().done) { U.work = null; return; } };
    // Coupe horizontale réglable : indice de conditionnement (voir DELTA.condSteps) dans la zone accessible, collisions en rouge, lignes d'indice 0,2 · 0,4 · 0,6
    const data = new Uint8Array(nx * ny * 4), tex = new THREE.DataTexture(data, nx, ny, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.encoding = THREE.sRGBEncoding;
    const secG = new THREE.Group(), secDyn = new THREE.Group(), heat = new THREE.Mesh(new THREE.PlaneGeometry(nx * cell, ny * cell), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    heat.position.set(X(0) + (nx - 1) * cell / 2, Y(0) + (ny - 1) * cell / 2, 0); heat.renderOrder = 6; secG.add(heat, secDyn); secG.visible = false; g.add(secG);
    const oA = line(1), oC = line(0.9, 'bad'), oK = line(0.4, 'ink'), rgb = v => { const c = new THREE.Color(tok(v)); return [c.r * 255, c.g * 255, c.b * 255]; };
    U.section = z => {
      secDyn.children.forEach(o => o.geometry.dispose()); secDyn.clear(); U.secN = 0;
      if (!U.done) { secG.visible = false; return; }
      const k = clamp(Math.round((z - b0[2]) / cell), 0, nz - 1), hi = rgb('--x'), card = rgb('--card'), bad = rgb('--bad'), lo = card.map((v, c) => v + (hi[c] - v) * 0.14);
      const K = new Float32Array(nx * ny), A = new Float32Array(nx * ny), C = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const p = i + nx * j, o = 4 * p; let c = lo, a = 0;
        if (reach(X(i), Y(j), z)) {
          if (contact(i, j, k)) { c = bad; a = 110; C[p] = 1; }
          else { const v = R.condIndex(qq), t = clamp(v, 0, 1); K[p] = v; A[p] = 1; U.secN++; c = lo.map((c0, m) => c0 + (hi[m] - c0) * t); a = 150; }
        }
        data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = a;
      }
      tex.needsUpdate = true;
      const SA = wsSegs(oA), SC = wsSegs(oC), SK = wsSegs(oK), w = toW(0.8), Kx = wsExtend(K, A, nx, ny);
      gridContours(blurGrid(A, nx, ny, 1), nx, ny).forEach(l => SA.poly(chaikin(l, 1).map(w), true));
      gridContours(blurGrid(C, nx, ny, 1), nx, ny).forEach(l => SC.poly(chaikin(l, 1).map(w), true));
      [0.2, 0.4, 0.6].forEach(th => gridContours(Kx, nx, ny, th).forEach(l => {
        const pl = chaikin(l, 1);
        for (let m = 0; m < pl.length; m++) { const a = pl[m], b = pl[(m + 1) % pl.length], mi = clamp(Math.round((a[0] + b[0]) / 2), 0, nx - 1), mj = clamp(Math.round((a[1] + b[1]) / 2), 0, ny - 1); if (A[mi + nx * mj]) SK.add(w(a), w(b)); }
      }));
      secDyn.add(SA.mesh(8), SC.mesh(8), SK.mesh(7)); secG.position.z = z; secG.visible = U.p >= 1;
    };
    U.inCut = () => !U.done || U.secN > 0;
    U.repaint = () => { U.cutZ = null; };
    U.dispose = () => tex.dispose();
    U.sweep = p => { const c = U.done ? ph(p, 0, 1) : 0; wsFade([cylM, fCyl], c); cylG.visible = c > 0; secG.visible = U.done && p >= 1 && U.secN > 0; };
  },
};
function buildWS(R) {
  const g = new THREE.Group(), U = g.userData, reg = U.reg = [], labels = U.labels = [];
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, ph = (p, a, b) => ease(clamp((p - a) / (b - a), 0, 1));
  const tint = (m, key = 'x') => { reg.push([m, key]); wsPaint(m, key); return m; };
  const vol = (o = 0.11) => tint(new THREE.MeshStandardMaterial({ transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 }));
  const edge = (o = 0.85) => tint(new THREE.LineBasicMaterial({ transparent: true, opacity: o, toneMapped: false }));
  const flat = (o, key) => tint(new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), key);
  const line = (o, key, dash) => tint(dash ? new THREE.LineDashedMaterial({ transparent: true, opacity: o, dashSize: dash[0], gapSize: dash[1], depthWrite: false, toneMapped: false }) : new THREE.LineBasicMaterial({ transparent: true, opacity: o, depthWrite: false, toneMapped: false }), key);
  const tag = (html, obj, cls) => { const L = label('ws' + (cls ? ' ' + cls : ''), html, obj, R.id); L.ws = true; labels.push(L); return L; };
  U.recolor = () => { reg.forEach(([m, k]) => wsPaint(m, k)); if (U.repaint) U.repaint(); };
  const zone = WS[R.id];
  if (zone) zone(R, g, { ph, tint, vol, edge, flat, line, tag });
  else { console.error(`Pas de espace de travail pour le robot « ${R.id} » : ajoute WS.${R.id}.`); U.sweep = () => {}; }
  R.ws = g; R.g3.add(g);
}
// Libère la zone d'un robot (ses dimensions ont changé) : elle sera recalculée au prochain affichage
function releaseWS(R) {
  const g = R.ws; if (!g) return;
  R.g3.remove(g); R.ws = null;
  g.userData.labels.forEach(L => { L.el.remove(); const i = T.labels.indexOf(L); if (i >= 0) T.labels.splice(i, 1); });
  const done = new Set(); g.traverse(o => [o.geometry].concat(o.material || []).forEach(x => { if (x && !done.has(x)) { done.add(x); x.dispose(); } }));
  if (g.userData.dispose) g.userData.dispose();
}
// Espace de travail, image par image : calcul en tranches (Delta), balayage d'environ 1,5 s à l'affichage, plan de coupe, frontière qui pulse à moins de 20 mm
function syncWS(R, F) {
  if (showWS && !R.ws && WS[R.id]) buildWS(R);
  ROBOTS.forEach(o => { if (o.ws) o.ws.visible = showWS && o === R; });
  T.pulse.visible = false;
  if (!showWS || !R.ws) { if (R.ws) R.ws.userData.t0 = null; return; }
  const U = R.ws.userData;
  if (U.work) { const before = Math.floor(U.progress * 10); U.work(clamp(T.dt * 0.6, 12, 40));      // une tranche de calcul par image, plus grosse si l'image est lente
    if (!U.work || Math.floor(U.progress * 10) !== before) refresh(); }
  if (U.t0 == null) { U.t0 = T.last; U.p = -1; }
  const p = CALM.matches ? 1 : Math.min(1, (T.last - U.t0) / 1500);
  if (p !== U.p) { U.p = p; U.sweep(p); }
  if (U.section && U.cutZ !== R.cut) { U.cutZ = R.cut; U.section(R.cut); U.sweep(p); refresh(); }
  if (U.cut) U.cut.rotation.z = R.qv[0] * DEG;
  if (p < 1) return;
  const rb = U.near ? U.near(F) : 0;
  if (rb) { T.pulse.visible = true; T.pulse.scale.setScalar(rb); T.pulseMat.opacity = CALM.matches ? 0.85 : 0.6 + 0.35 * Math.sin(T.last / 150); }
}
// Légende de l’espace de travail, affichée dans un coin de la scène
// WS_LEGEND[id](R, cut) : texte de la légende propre à chaque robot ; cut = ligne du plan de coupe (vide si le robot n'en a pas)
const wsLegendPlanar = (R, cut) => `<b>Espace de travail</b><div class="grad" role="img" aria-label="Dégradé du pâle à l’orange"></div><div class="gl"><span>difficile à bouger</span><span>facile à bouger</span></div>`
  + `<p>${level === 'decouverte' ? 'Pâle : près d’une singularité, l’outil avance mal dans certaines directions.' : 'Couleur = |det J| = L₁·L₂·|sin θ₂| : pâle près des singularités (bras tendu ou replié).'}</p><p>${WS_NOTE[R.id]}</p>${cut}`;
const WS_LEGEND = {
  r2: wsLegendPlanar,
  r3: () => `<b>Espace de travail</b><div class="grad kap" role="img" aria-label="Dégradé du pâle à l’orange"></div><div class="gl"><span>une seule orientation</span><span>toutes</span></div><p>${WS_NOTE.r3}</p>`,
  scara: (R, cut) => `<b>Espace de travail</b><div class="sw"><i></i><span><b>Volume</b> : tout ce que la pince peut toucher</span></div><p>${WS_NOTE.scara}</p>${cut}`,
  r6: (R, cut) => `<b>Espace de travail</b><div class="sw pt"><i></i><span><b>Atteignable</b> : l’outil peut y aller, mais pas dans toutes les orientations</span></div><div class="sw pt dx"><i></i><span><b>Dextérité</b> : le bras permet toutes les orientations ; seules les butées du poignet en interdisent quelques-unes</span></div>`
    + `<p>${WS_NOTE.r6}</p>${cut}`,
  delta: (R, cut) => {
    const U = R.ws && R.ws.userData, simple = level === 'decouverte';
    if (!U || !U.done) { const pc = U ? Math.round(U.progress * 100) : 0; return `<b>Espace de travail</b><p>Calcul couche par couche : en chaque point, le MGI des trois bras, puis les contacts entre pièces.</p><div class="prog" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pc}%"></i></div><p class="cutline">${pc} %</p>`; }
    return `<b>Espace de travail</b><div class="sw pt"><i></i><span><b>Accessible</b> : ${simple ? 'la plateforme peut y aller' : 'le MGI a une solution dans les butées, sans collision'}</span></div>`
      + `<div class="sw pt bad"><i></i><span><b>Collision</b> (points rouges) : ${simple ? 'le calcul dit oui, mais deux pièces se toucheraient' : 'le MGI répond, mais deux pièces se touchent (souvent une tige contre un bras)'}</span></div>`
      + (U.cyl ? `<div class="sw cyl"><i></i><span><b>Cylindre utile</b> Ø ${frInt(U.cyl.d)} × ${frInt(U.cyl.h)} mm : la forme simple qu’annoncent les fiches des constructeurs</span></div>` : '')
      + `<div class="grad kap" role="img" aria-label="Dégradé du pâle à l’orange"></div><div class="gl"><span>${simple ? 'difficile à bouger' : 'indice 0 : singulier'}</span><span>${simple ? 'facile à bouger' : '1 : isotrope'}</span></div>`
      + `<p>${simple ? 'Sur la coupe : plus c’est orange, plus la plateforme bouge facilement dans toutes les directions.' : 'Sur la coupe : indice de conditionnement de J (celui de « Le calcul »), lignes à 0,2 · 0,4 · 0,6. Pâle : près d’une singularité.'}</p><p>${WS_NOTE.delta}</p>${cut}`;
  },
};
function wsLegend(R) {
  const cut = R.cut === undefined ? '' : `<p class="cutline">Coupe horizontale à <b>Z = ${frInt(R.cut)} mm</b>${R.ws && R.ws.userData.inCut && !R.ws.userData.inCut(R.cut) ? ' : aucun point atteignable à cette hauteur' : ''}</p>`;
  const lg = WS_LEGEND[R.id], plus = $('wsleg').classList.contains('plus');
  // Repliée, la légende ne garde que les couleurs et leur nom ; les explications (.d et paragraphes, 04_ecorche_pince.css) viennent avec « Détails »
  return (lg ? lg(R, cut).replace('</b>', `</b><button type="button" class="link" data-wsd="" aria-expanded="${plus}">${plus ? 'Réduire' : 'Détails'}</button>`).replace(/(<i><\/i><span><b>[^<]*<\/b>[^<:]*) : ([^<]+)<\/span>/g, '$1<span class="d"> : $2</span></span>')
    : '<b>Espace de travail</b><p class="cutline">Pas d’espace de travail calculé pour ce robot.</p>') + (R.wk ? wkReachHTML(R) : '');
}
// ---------- Ateliers industriels : décor, pièces, cordon de colle, points du programme ----------
// Le décor d'un atelier est construit à sa première ouverture, dans un groupe du robot ; les accessoires du décor ordinaire (table du SCARA, palette du 6 axes) sont masqués pendant l'atelier.
// Textures des ateliers, dessinées sur un canvas une seule fois : bois, carton kraft, métal brossé, circuit imprimé, biscuits, étiquette de colis
const WK_TEX = {};
function wkTex(kind) {
  if (WK_TEX[kind]) return WK_TEX[kind];
  const c = document.createElement('canvas'), x = c.getContext('2d'), r = Math.random, S = kind === 'pcb' ? 512 : 256; c.width = S; c.height = kind === 'label' ? 160 : S; const W = c.width, H = c.height;
  const speck = (n, a, dark) => { for (let i = 0; i < n; i++) { x.fillStyle = dark ? `rgba(60,40,20,${a * (0.5 + r())})` : `rgba(255,250,240,${a * (0.5 + r())})`; x.fillRect(r() * W, r() * H, 1 + r() * 1.5, 1); } };
  if (kind === 'wood') {
    x.fillStyle = '#D8C49C'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const y0 = r() * H, a = 2 + r() * 5, f = 0.01 + r() * 0.02, ph = r() * 6; x.strokeStyle = `rgba(${110 + r() * 30 | 0},${76 + r() * 20 | 0},44,${0.08 + r() * 0.22})`; x.lineWidth = 0.6 + r() * 1.8; x.beginPath(); for (let u = 0; u <= W; u += 8) { const y = y0 + a * Math.sin(u * f + ph); u ? x.lineTo(u, y) : x.moveTo(u, y); } x.stroke(); }
    for (let k = 0; k < 2; k++) { const cx = r() * W, cy = r() * H, g = x.createRadialGradient(cx, cy, 0, cx, cy, 9); g.addColorStop(0, 'rgba(90,60,30,0.8)'); g.addColorStop(1, 'rgba(90,60,30,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, 14, 6, 0, 0, Math.PI * 2); x.fill(); }
    speck(1500, 0.06, true);
  } else if (kind === 'kraft') { x.fillStyle = '#C9A473'; x.fillRect(0, 0, W, H); speck(6000, 0.1, true); speck(3000, 0.08, false); for (let i = 0; i < 300; i++) { x.strokeStyle = 'rgba(110,80,45,0.12)'; x.lineWidth = 0.7; const a = r() * W, b = r() * H; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 12, b + (r() - 0.5) * 4); x.stroke(); } }
  else if (kind === 'brushed') { x.fillStyle = '#C3CAD2'; x.fillRect(0, 0, W, H); for (let i = 0; i < 600; i++) { const v = 150 + r() * 90 | 0; x.strokeStyle = `rgba(${v},${v + 4},${v + 10},${0.08 + r() * 0.12})`; x.lineWidth = 0.5 + r() * 1.2; const y = r() * H; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + (r() - 0.5) * 2); x.stroke(); } }
  else if (kind === 'pcb') {
    x.fillStyle = '#1D6843'; x.fillRect(0, 0, W, H); speck(4000, 0.05, true);
    x.lineCap = 'round'; for (let i = 0; i < 46; i++) { x.strokeStyle = r() < 0.5 ? '#2B8656' : '#26794D'; x.lineWidth = 2 + r() * 3; let px = r() * W, py = r() * H; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { const L = 20 + r() * 90, d = (r() * 4 | 0) * Math.PI / 4; px += L * Math.cos(d); py += L * Math.sin(d); x.lineTo(px, py); } x.stroke(); x.fillStyle = '#C9A04A'; x.beginPath(); x.arc(px, py, 4, 0, Math.PI * 2); x.fill(); x.fillStyle = '#123B27'; x.beginPath(); x.arc(px, py, 1.6, 0, Math.PI * 2); x.fill(); }
    x.strokeStyle = '#E6ECE8'; x.fillStyle = '#E6ECE8'; x.lineWidth = 1.5; x.font = '11px monospace';
    ['R12', 'C4', 'U1', 'R7', 'C11', 'D2', 'J1', 'Q3', 'R3', 'C8'].forEach(t => { const a = 20 + r() * (W - 80), b = 20 + r() * (H - 50); x.strokeRect(a, b, 26 + r() * 30, 14 + r() * 10); x.fillText(t, a, b - 3); });
  } else if (kind === 'biscuit' || kind === 'burnt') {
    const b = kind === 'burnt', g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.7); g.addColorStop(0, b ? '#6E4526' : '#E6C383'); g.addColorStop(1, b ? '#2E1B0E' : '#C08B47'); x.fillStyle = g; x.fillRect(0, 0, W, H); speck(2500, 0.08, true);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const px = W * (0.2 + 0.2 * i), py = H * (0.2 + 0.2 * j); x.fillStyle = b ? '#1A0F08' : '#9C6A33'; x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill(); }
    if (b) for (let k = 0; k < 5; k++) { const px = r() * W, py = r() * H, gg = x.createRadialGradient(px, py, 0, px, py, 40); gg.addColorStop(0, 'rgba(10,6,3,0.75)'); gg.addColorStop(1, 'rgba(10,6,3,0)'); x.fillStyle = gg; x.fillRect(0, 0, W, H); }
  } else if (kind === 'label') {
    x.fillStyle = '#FBFAF6'; x.fillRect(0, 0, W, H); x.fillStyle = '#1E2126'; x.fillRect(0, 0, W, 34); x.fillStyle = '#FBFAF6'; x.font = 'bold 20px sans-serif'; x.fillText('LOT 24-118', 12, 24);
    x.fillStyle = '#4A5058'; for (let k = 0; k < 3; k++) x.fillRect(12, 46 + k * 14, 120 + r() * 90, 6);
    x.fillStyle = '#111'; for (let u = 14; u < W - 14;) { const w = 1 + (r() * 4 | 0); if (r() > 0.35) x.fillRect(u, 96, w, 50); u += w + 1; }
  }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.wkKind = kind; return WK_TEX[kind] = t;
}
// ATELIERS-REALISME : grain de surface (rugosité qui varie un peu : peinture, tôle, plastique), arêtes arrondies des boîtes
function wkGrain() {
  if (T.wkGrain) return T.wkGrain;
  const [c, x] = mkCanvas(256, 256), im = x.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 212 + Math.random() * 43 | 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return T.wkGrain = t;
}
const wkMat = (hex, o = {}) => o.map && PHOTO_OF[o.map.wkKind] && !o.op ? photoMat(PHOTO_OF[o.map.wkKind], { c: hex, map: o.map, grain: o.map.wkKind !== 'kraft', m: o.map.wkKind === 'brushed' ? 1 : 0 }) : new THREE.MeshStandardMaterial({ color: col(hex), map: o.map || null, roughness: o.r ?? 0.7, metalness: o.m ?? 0.1, transparent: !!o.op, opacity: o.op ?? 1, depthWrite: !o.op, roughnessMap: o.op ? null : wkGrain() });
// Boîte aux arêtes arrondies de rayon r : boîte subdivisée (k pas dans chaque arrondi) dont chaque sommet est ramené sur la surface arrondie ; groupes et UV de BoxGeometry gardés
function rboxGeo(lx, ly, lz, r) {
  return geo(`rb|${lx}|${ly}|${lz}|${r}`, () => {
    if (r < 0.4) return new THREE.BoxGeometry(lx, ly, lz);
    const k = machineForte() || r > 3 ? 2 : 1, n = 2 * k + 1, g = new THREE.BoxGeometry(lx, ly, lz, n, n, n), p = g.attributes.position, nm = g.attributes.normal, P = p.array, N = nm.array, H = [lx / 2, ly / 2, lz / 2], t = [0, 0, 0], c = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      let L = 0;
      for (let a = 0; a < 3; a++) {
        const h = H[a], v = P[i * 3 + a], j = Math.round((v / (2 * h) + 0.5) * n);
        t[a] = j <= k ? -h + r * j / k : h - r * (n - j) / k; c[a] = Math.min(h - r, Math.max(-h + r, t[a])); L += (t[a] - c[a]) ** 2;
      }
      L = Math.sqrt(L) || 1;
      for (let a = 0; a < 3; a++) { const d = (t[a] - c[a]) / L; P[i * 3 + a] = c[a] + d * r; N[i * 3 + a] = d; }
    }
    return g;
  });
}
const rbox = (lx, ly, lz, mat, x = 0, y = 0, z = 0, rmax = 4) => {
  let g = rboxGeo(lx, ly, lz, Math.min(rmax, 0.18 * Math.min(lx, ly, lz)));
  if (mat && mat.userData && mat.userData.tile) g = uvWorld(g.clone(), mat.userData.tile, mat.userData.grain, x + 0.37 * y + 0.61 * z);   // matière photo : texture à sa vraie taille
  return at(new THREE.Mesh(g, mat), x, y, z);
};
function wkCtx(R, g) {
  const add = (m, sh = true) => { m.castShadow = sh; m.receiveShadow = true; g.add(m); return m; };
  const bx = (x0, x1, y0, y1, z0, z1, mat, sh) => add(rbox(x1 - x0, y1 - y0, z1 - z0, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), sh);
  const dark = wkMat('#23262B', { r: 0.95 }), goalL = T.wkLine;
  const loop = (pts, z, dashed) => { const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(p => V3(p[0], p[1], z))), dashed ? T.wkLineD : goalL); l.computeLineDistances(); l.renderOrder = 3; g.add(l); return l; };
  return {
    pocket(cx, cy, z, hl, hw, yaw) {
      const sh = new THREE.Shape([[-hl - 3, -hw - 3], [hl + 3, -hw - 3], [hl + 3, hw + 3], [-hl - 3, hw + 3]].map(p => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path([[-hl, -hw], [-hl, hw], [hl, hw], [hl, -hw]].map(p => new THREE.Vector2(...p))));
      const m = at(new THREE.Mesh(new THREE.ShapeGeometry(sh), dark), cx, cy, z + 1.2); m.rotation.z = yaw * DEG; m.receiveShadow = true; g.add(m);
    },
    mark(x, y, z, hx, hy, dashed) { loop([[x - hx, y - hy], [x + hx, y - hy], [x + hx, y + hy], [x - hx, y + hy]], z + 2.5, dashed); },
    outline(pts, z) { loop(pts, z + 2, true); },
    tag(x, y, z, html) { const o = at(new THREE.Object3D(), x, y, z); g.add(o); label('wk', html, o, R.id).deep = true; },
    // Table et convoyeur : src/postes/cellule.js
    table(x0, x1, y0, y1, zt) { pxTable(pxAdd(g), x0, x1, y0, y1, zt); },
    seg(a, b) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(...a), V3(...b)]), T.wkLineD); l.computeLineDistances(); l.renderOrder = 3; g.add(l); },
    belt(x0, x1, y0, y1, zt, rouleaux, z0 = 0) { pxConvoyeur(g, x0, x1, y0, y1, zt, rouleaux, z0); },
  };
}
function wkObjMesh(o) {
  const g = new THREE.Group(), mat = wkMat(o.color, { r: o.metal ? 0.32 : 0.62, m: o.metal ? 0.85 : 0.05 });
  if (o.shape === 'box') {
    const top = o.tex ? wkMat('#FFFFFF', { map: wkTex(o.tex), r: 0.8 }) : null;
    g.add(rbox(o.sx, o.sy, o.h, top ? [mat, mat, mat, mat, top, mat] : mat, 0, 0, o.h / 2, 2.5));
    if (o.band) g.add(box(o.sx + 0.6, o.sy + 0.6, o.h * 0.2, wkMat(o.band, { r: 0.4 }), 0, 0, o.h * 0.62));
  }
  else if (o.dome) { const b = o.h * 0.55; g.add(cyl('z', o.r, b, mat, { f: 1 })); const d = new THREE.Mesh(geo('dome', () => new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)), mat); d.scale.set(o.r, o.r, o.h - b); d.position.z = b; g.add(d); }
  else { g.add(cyl('z', o.r, o.h, mat, { f: Math.min(2, o.h / 4) })); if (o.metal) g.add(at(cyl('z', o.r * 0.55, 1, wkMat('#7D858F', { r: 0.3, m: 0.9 }), { f: 0.3 }), 0, 0, o.h)); }
  if (o.leads) [-1, 1].forEach(k => g.add(box(3.2, o.sy + 0.4, o.h + 0.4, wkMat('#D5DAE0', { r: 0.3, m: 0.9 }), k * (o.sx / 2 - 1.4), 0, o.h / 2)));   // composant CMS : deux électrodes
  if (o.cap) g.add(at(cyl('z', o.r + 0.8, 9, wkMat(o.cap, { r: 0.5 }), { f: 1.5 }), 0, 0, o.h - 9));                                                   // tube : bouchon de couleur
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  g.matrixAutoUpdate = false; return g;
}
const setPose = (g, P) => { const r = P.R, p = P.p; g.matrix.set(r[0], r[1], r[2], p[0], r[3], r[4], r[5], p[1], r[6], r[7], r[8], p[2], 0, 0, 0, 1); g.matrixWorldNeedsUpdate = true; };
// Cellule de chaque robot pendant un atelier (pxCellule, src/postes/cellule.js) : emprise, hauteur, sol ; poly : écrans de polycarbonate au lieu du grillage
const WK_CELL = { scara: { x0: -480, x1: 760, y0: -560, y1: 600, h: 760, z: 0, poly: true }, r6: { x0: -800, x1: 1150, y0: -820, y1: 960, h: 1500, z: 0 }, delta: { x0: -520, x1: 560, y0: -560, y1: 520, h: 1500, z: -1000, poly: true } };
function fenceTex() {
  if (T.fenceTex) return T.fenceTex;
  // Grillage soudé des cellules (type X-Guard) : fils verticaux tous les 20 mm, horizontaux tous les 100 mm, 3 à 4 mm ; un carreau = 200 × 200 mm (carte d'opacité)
  const S = 512, k = S / 200, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#fff';
  for (let u = 0; u < 200; u += 20) x.fillRect(u * k, 0, 3.2 * k, S);
  for (let v = 0; v < 200; v += 100) x.fillRect(0, v * k, S, 4 * k);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return T.fenceTex = t;
}
// Montre le décor de l'atelier ouvert (et lui seul), masque les accessoires du décor ordinaire
function wkScene(R) {
  if (!T.ok) return;
  const W = R.wk;
  R.env.children.forEach(c => { if (c.userData.prop) c.visible = !W; });
  Object.values(R.wkState).forEach(S => { if (S.g) S.g.visible = S === W; });
  if (W && !W.g) {
    W.g = new THREE.Group(); R.g3.add(W.g);
    POSTES[W.def.id].call(W.def, wkCtx(R, W.g), W.g, R);
    W.meshes = W.objs.map(o => { const m = posteObj(o) || wkObjMesh(o); W.g.add(m); return m; });
    pxCellule(R, W);
    if (W.def.screws) { const sm = wkMat(COL.steel, { r: 0.3, m: 0.85 }), hg = geo('screwHead', () => hexGeo(5.5, 4).translate(0, 0, 2)); W.scrM = W.def.screws.map(p => { const g = new THREE.Group(); g.add(new THREE.Mesh(hg, sm), at(cyl('z', 2.4, 8, sm, { f: 0.5 }), 0, 0, -8)); g.position.set(p[0], p[1], W.def.screwZ - 4); W.g.add(g); return g; }); }
    if (W.def.tool === 'torch') { W.spark = arcLueur(); W.g.add(W.spark); }
  }
  decorUpgrade(); beadReload(R);
}
// Lueur de l'arc de soudage : un cœur blanc bleuté de 2 mm et un halo additif très doux (pas d'aplat)
function arcLueur() {
  if (!T.arcTex) { const [c, x] = mkCanvas(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(215,232,255,0.75)'); g.addColorStop(0.4, 'rgba(130,170,255,0.18)'); g.addColorStop(1, 'rgba(90,130,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); T.arcTex = new THREE.CanvasTexture(c); }
  const L = new THREE.Group(), coeur = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8), new THREE.MeshBasicMaterial({ color: col('#F2F7FF'), toneMapped: false })),
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.arcTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  coeur.renderOrder = halo.renderOrder = 8; L.add(coeur, halo); L.visible = false; L.userData.halo = halo; return L;
}
// Outil actif : visseuse (montée et descente en vitesse), arc de la torche. L'outil ne tourne et ne scintille que pendant un programme ou juste
// après une commande ; laissé en marche au pupitre, l'arc reste allumé, fixe, et l'atelier peut se mettre au repos.
function syncOutil(R, W, tip, dt) {
  const tk = toolOf(R), calme = CALM.matches, marche = !!R.grip && !R.estop, actif = marche && ((!!playing && playing.R === R) || R.cmdT < OUTIL_S);
  R.broche = calme ? 0 : rampe(R.broche, +(tk === 'screw' && actif), dt, BROCHE.monte, BROCHE.desc);
  if (R.body.broche && R.broche > 0) { R.body.broche.rotation.z -= R.broche * BROCHE.w * dt; T.busy = true; }       // sens de vissage (pas à droite)
  const but = +(tk === 'torch' && marche), a0 = R.arc;
  R.arc = calme ? but : rampe(R.arc, but, dt, ARC.monte, ARC.desc);
  const vibre = actif && !calme && R.arc > 0;
  if (vibre) R.arcT += dt;
  if (vibre || R.arc !== a0) T.busy = true;
  if (!W.spark) return;
  const f = vibre ? 0.86 + 0.14 * Math.sin(R.arcT * 53) * Math.sin(R.arcT * 31) : 0.9, k = R.arc * f;
  W.spark.visible = k > 0.01; if (!W.spark.visible) return;
  W.spark.position.set(tip[0], tip[1], tip[2]);
  // le halo est avancé vers la caméra : centré dans l'angle des deux tôles, elles le couperaient presque entièrement
  const oeil = T.oeilArc || (T.oeilArc = new THREE.Vector3()); W.spark.updateWorldMatrix(true, false); W.spark.worldToLocal(oeil.copy(T.camera.position));
  W.spark.userData.halo.position.copy(oeil.setLength(30)); W.spark.userData.halo.scale.setScalar(40 * k); W.spark.userData.halo.material.opacity = 0.7 * k;
  T.arc.position.set(tip[0], tip[1] - 30, tip[2] + 30); T.arc.intensity = 1.8 * k;
}
// Vis serrées (elles descendent en tournant, et l'embout à ressort de la visseuse les suit) et colonne lumineuse : vert en cycle, orange en attente, rouge à l'arrêt d'urgence ou sur collision
function syncCellule(R, W, dt) {
  const calme = CALM.matches, br = R.body.broche, bout = br && W.scrM && toolOf(R) === 'screw' ? fkSafe(R, R.qv || R.q).tip : null; let sort = 0;
  if (W.scrM) W.scrM.forEach((g, i) => {
    let u = 0, t = W.scrT[i];
    if (W.scr.includes(i)) {
      if (t !== undefined && t < VIS_S && !calme && !R.estop) { t = W.scrT[i] = t < 0 ? 0 : Math.min(VIS_S, t + dt); T.busy = true; }
      u = calme || t === undefined ? 1 : clamp(t / VIS_S, 0, 1);
    }
    g.position.z = W.def.screwZ - 4 - 8 * u; g.rotation.z = -u * Math.PI * 6;
    if (bout && u > 0 && Math.hypot(bout[0] - g.position.x, bout[1] - g.position.y) < 3) sort = Math.max(sort, 8 * u - Math.max(0, bout[2] - W.def.screwZ));      // il rentre quand la visseuse remonte
  });
  if (br && br.position.z !== -sort) br.position.z = -sort;
  if (!W.tower) return;
  const st = R.hitStop || R.hit || R.estop ? 0 : playing && playing.R === R ? 2 : 1;
  if (W.towerSt !== st) { W.towerSt = st; W.towerT = 0; } else W.towerT += dt;
  const clignote = st === 0 && !calme && W.towerT < ALERTE_S;      // l'alarme clignote puis reste fixe
  if (clignote) T.busy = true;
  W.tower.forEach((m, i) => { m.emissiveIntensity = i !== st ? 0.04 : clignote ? 1.1 + 0.7 * Math.sin(W.towerT * 9) : 1.3; });
}
// Cordon de colle : une perle (sphère aplatie) tous les 2 mm, dans un seul InstancedMesh
const _bm = { m: null };
function beadSet(i, p) { const m = _bm.m || (_bm.m = new THREE.Matrix4()), k = T.beadSc || [4.2, 4.2, 2]; m.makeScale(k[0], k[1], k[2]).setPosition(p[0], p[1], p.length > 2 ? p[2] : (T.beadZ ?? 3.2)); T.bead.setMatrixAt(i, m); }
function beadReload(R) { if (!T.ok) return; const W = R.wk, B = W ? W.bead : [], D = W ? W.def : {}; T.beadOwner = W; T.beadSc = D.beadSc || [4.2, 4.2, 2]; T.beadZ = D.beadZ ?? 3.2; T.bead.material.color.copy(col(D.beadCol || '#E8A93A')); for (let i = 0; i < Math.min(B.length, T.beadMax); i++) beadSet(i, B[i]); T.bead.count = Math.min(B.length, T.beadMax); T.bead.instanceMatrix.needsUpdate = true; }
function beadAdd(R, tip, q) {
  const W = R.wk; if (!W) return; const B = W.bead, l = B[B.length - 1], d3 = !!W.def.bead3;
  if (l && Math.hypot(tip[0] - l[0], tip[1] - l[1], d3 ? tip[2] - l[2] : 0) < 2) return;
  const e = [tip[0], tip[1]]; if (d3) { const Rt = R.toolR(q || R.qv || R.q); e.push(tip[2], Rt[2], Rt[5], Rt[8]); }   // soudure : position 3D et axe Z de la torche
  B.push(e);
  if (T.ok && T.beadOwner === W && B.length <= T.beadMax) { beadSet(B.length - 1, e); T.bead.count = B.length; T.bead.instanceMatrix.needsUpdate = true; }
}
// Espace de travail dans un atelier : chaque poste (pose de l'outil qu'il demande) est-il atteignable, butées comprises, dans au moins une configuration ?
function reachOK(R, op) {
  for (const c of [R.detectCfg(R.q), ...allCfgs(R)]) { let r = null; try { r = solveIK(R, op, op.length > R.ops.length ? { ...c, strict: true } : c, R.q); } catch (e) { r = null; } if (r && r.q && !r.err) return true; }
  return false;
}
function wkReach(R) {
  const W = R.wk, D = W && W.def; if (!D || !D.reach) return null;
  const key = R.getParams ? JSON.stringify(R.getParams()) : '-';
  if (W.reachA && W.reachA.key === key) return W.reachA;
  return W.reachA = { key, groups: D.reach.map(([name, ops]) => ({ name, pts: ops.map(op => ({ op, ok: reachOK(R, op) })) })) };
}
function wkReachHTML(R) {
  const A = wkReach(R); if (!A) return '';
  const all = A.groups.every(g => g.pts.every(p => p.ok));
  return `<div class="rch-box"><b>Postes de l’atelier</b>${A.groups.map(g => { const n = g.pts.filter(p => p.ok).length, ok = n === g.pts.length; return `<div class="rch ${ok ? 'ok' : 'bad'}"><i>${ok ? '✓' : '✗'}</i><span>${g.name}</span><b>${n}/${g.pts.length}</b></div>`; }).join('')}<p>${all ? 'Anneaux verts : tous les postes sont dans l’espace de travail, avec l’orientation d’outil qu’ils demandent.' : 'Anneau rouge : ce poste est hors de l’espace de travail, aucun programme ne l’atteindra.'}</p></div>`;
}
// Anneaux posés sur chaque poste de l'atelier, verts s'il est atteignable, rouges sinon (visibles avec l’espace de travail)
function reachRings(R, W, A) {
  if (!T.ok) return;
  if (W.rg) { W.g.remove(W.rg); } W.rg = new THREE.Group(); W.g.add(W.rg); W.rgKey = A.key;
  const mk = ok => new THREE.MeshBasicMaterial({ color: ok ? col(tok('--ok')) : T.colBad, toneMapped: false, depthTest: false, transparent: true, opacity: 0.95 });
  T.rchM = T.rchM || [mk(false), mk(true)];
  const g = geo('rch', () => new THREE.TorusGeometry(11, 1.8, 8, 32));
  A.groups.forEach(G => G.pts.forEach(p => { const o = p.op, z = R.floorTool ? 3 : R.id === 'delta' ? o[2] - HAND.delta.len : o[2]; const m = at(new THREE.Mesh(g, T.rchM[p.ok ? 1 : 0]), o[0], o[1], z); m.renderOrder = 7; W.rg.add(m); }));
}
// Points du programme : une bille et une étiquette par point, reliées dans l'ordre par un pointillé (la « chaîne » que le robot suit)
function syncPrgMarks(R) {
  const P = progOf(R), key = pkey(R) + '|' + R.prgVer; if (R.pmkKey === key) return; R.pmkKey = key;
  if (!R.pmk) { R.pmk = { g: new THREE.Group(), pool: [], line: new THREE.Line(new THREE.BufferGeometry(), T.prgLine) }; R.pmk.line.frustumCulled = false; R.pmk.g.add(R.pmk.line); R.g3.add(R.pmk.g); }
  const pts = P.filter(L => L.p), lift = R.floorTool ? 4 : 0, K = R.pmk;
  while (K.pool.length < pts.length) { const m = new THREE.Mesh(geo('pmk', () => new THREE.SphereGeometry(6.5, 14, 10)), T.prgMat); m.renderOrder = 6; K.g.add(m); const L = label('pmk', '', m, R.id); L.dy = 16; K.pool.push({ m, L }); }
  K.pool.forEach((k, i) => { const L = pts[i]; k.m.visible = !!L; if (!L) return; k.m.position.set(L.p.tip[0], L.p.tip[1], L.p.tip[2] + lift); const h = L.p.name; if (k.L.html !== h) { k.L.html = h; k.L.el.textContent = h; } });
  K.line.geometry.dispose(); K.line.geometry = new THREE.BufferGeometry().setFromPoints(pts.map(L => V3(L.p.tip[0], L.p.tip[1], L.p.tip[2] + lift))); K.line.computeLineDistances(); K.line.visible = pts.length > 1;
  K.n = pts.length; K.pts = pts;
}
// Plus de 12 points : seule l'étiquette du point visé par la ligne en cours (ou du dernier point ajouté) reste, sinon elles se recouvrent
function prgLabels(R) {
  const K = R.pmk; if (!K || !K.pts) return;
  const P = progOf(R), cl = R.prgCur >= 0 ? P.slice(R.prgCur).find(L => L.p) : K.pts[K.pts.length - 1], few = K.n <= 12;
  K.pool.forEach((k, i) => { k.L.off = !few && K.pts[i] !== cl; });
}
// Lois d'animation des ateliers, réglées sur l'horloge (T.dt). (Bloc testé seul : outils/test_anim_ateliers.py.)
// @anim-ateliers
const SOUFFLET = { h: 13, course: 3, t: 0.12 };      // ventouse : hauteur du soufflet, écrasement à la saisie (mm), durée (s)
const BROCHE = { w: 22, monte: 0.15, desc: 0.35 };   // visseuse : 3,5 tr/s (plus vite, l'embout six pans semblerait tourner à l'envers)
const ARC = { monte: 0.06, desc: 0.14 };             // torche : amorçage et extinction de l'arc (s)
const OUTIL_S = 1.5;                                 // commande au pupitre : durée pendant laquelle l'outil tourne ou scintille (s)
const VIS_S = 0.8, ALERTE_S = 3;                     // serrage d'une vis ; clignotement d'une alarme avant de rester fixe (s)
// Valeur de 0 à 1 qui rejoint but à pente constante : montée en `monte` secondes, descente en `desc`
const rampe = (v, but, dt, monte, desc) => { const pas = dt / (but > v ? monte : desc); return Math.abs(but - v) <= pas ? but : v + Math.sign(but - v) * pas; };
const lisse = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u);
// Durée pour qu'une pièce lâchée rejoigne son appui, distant de d mm
const poseDuree = d => Math.min(0.6, Math.max(0.12, 3 * Math.sqrt(d / 9810)));
// Vérin de la ventouse des bras plans : lèvre à LIFT au repos, à `bas` à mi-course (u de 0 à 1)
const verinZ = (u, bas) => LIFT - (LIFT - bas) * (u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0);
// Hauteur d'une pièce (appui z, hauteur h) pendant la course : prise, elle attend le contact puis suit ; dépose, elle descend puis reste
const pieceVerin = (u, prise, z, h) => (u < 0.5) === prise ? z : verinZ(u, z + h) - h;
// @fin-anim-ateliers
// Pièces d'un atelier, posées à l'écran. L'état (o.held, o.x…) change d'un coup à la prise et à la dépose ; l'image, elle, repart de la dernière
// pose affichée (o.vu) et rejoint la nouvelle : aucun saut. Ventouse des bras plans : la pièce suit la course du vérin (R.dip).
const _posePiece = { m: null, q: null };
function syncPieces(R, W, q, gl, dt) {
  const calme = CALM.matches, tk = toolOf(R), plan = !!R.floorTool && tk === 'cup', u = R.dip === null ? 1 : Math.max(0, R.dip) / R.dipD;
  const M = _posePiece.m || (_posePiece.m = new THREE.Matrix4()), Q = _posePiece.q || (_posePiece.q = new THREE.Quaternion());
  const contact = tk === 'cup' && W.objs.some(o => o.held) && !(plan && u < 0.5), v0 = R.vide;
  R.vide = calme ? +contact : rampe(R.vide, +contact, dt, SOUFFLET.t, SOUFFLET.t);
  if (R.vide !== v0) T.busy = true;
  const ecrase = SOUFFLET.course * lisse(R.vide); let bas = 10;
  W.objs.forEach((o, i) => {
    const g = W.meshes[i];
    let P = o.held ? heldPose(R, o, q) : objPose(o);
    const dx = gl && !o.held && gl.set.has(i) ? gl.dx : 0, dy = dx || !gl || o.held || !gl.set.has(i) ? 0 : gl.dy;
    P = { R: P.R, p: [P.p[0] + dx, P.p[1] + dy, P.p[2] + (o.held ? ecrase : 0)] };
    if (o.vu && o.vu.held !== !!o.held) {                       // prise ou dépose depuis l'image précédente
      if (calme) o.fx = null;
      else if (plan && R.dip !== null) o.fx = { verin: true, t: -1, z: o.held ? o.vu.p[2] : o.z, de: o.held ? 0 : o.vu.p[2] - (LIFT - o.h), d: [o.vu.p[0] - P.p[0], o.vu.p[1] - P.p[1]] };
      else { const d = o.vu.p.map((v, k) => v - P.p[k]); o.fx = { t: -1, d, q: o.vu.q.clone(), dur: o.held ? SOUFFLET.t : poseDuree(Math.hypot(...d)) }; }
    }
    const f = o.fx;
    if (f) {
      f.t = f.t < 0 ? 0 : f.t + dt; T.busy = true;
      if (f.verin) {
        if (R.dip === null) o.fx = null;
        else {                                                   // à plat : l'écart restant (bras arrivé dans cette même image) se résorbe ; en hauteur : la course
          const k = 1 - lisse(f.t / Math.min(SOUFFLET.t, R.dipD / 2));
          P.p[0] += f.d[0] * k; P.p[1] += f.d[1] * k;
          P.p[2] = pieceVerin(u, !!o.held, f.z, o.h) + (o.held ? ecrase : u < 0.5 ? f.de * k : 0); bas = f.z + o.h;
        }
      } else {
        const k = 1 - lisse(f.t / f.dur); P.p = P.p.map((v, j) => v + f.d[j] * k);
        if (k <= 0) o.fx = null;
      }
    }
    setPose(g, P);
    if (f && !f.verin && o.fx) {                                // rotation : de l'orientation affichée à celle visée (une pièce tenue de travers se redresse)
      M.copy(g.matrix); Q.setFromRotationMatrix(M).slerp(f.q, 1 - lisse(f.t / f.dur)); g.matrix.makeRotationFromQuaternion(Q).setPosition(P.p[0], P.p[1], P.p[2]);
    }
    const V = o.vu || (o.vu = { p: [0, 0, 0], q: new THREE.Quaternion(), held: false });
    V.p[0] = P.p[0]; V.p[1] = P.p[1]; V.p[2] = P.p[2]; V.q.setFromRotationMatrix(g.matrix); V.held = !!o.held;
  });
  if (R.body.souffle) R.body.souffle(ecrase);
  if (R.body.cupZ) R.body.cupZ(calme ? LIFT : verinZ(u, bas));
}
// À chaque image : outil monté, vérin de la ventouse, pièces (tenues : elles suivent l'outil ; lâchées : elles tombent sur leur appui), cordon de colle au pupitre
// Collision : le robot rougit (pulsation), un marqueur rouge au point de contact
function hitFx(R, H, dt) {
  const on = !!H;
  if (on !== !!R.hitOn) {
    R.hitOn = on;
    if (!R.hitMats) { const S = new Set(); R.body.root.traverse(o => { if (o.isMesh && o.material && o.material.emissive && !o.material.userData.px) S.add(o.material); }); R.hitMats = [...S]; }
    R.hitMats.forEach(m => { if (on) { m.userData.e0 = m.emissive.clone(); m.userData.i0 = m.emissiveIntensity; } else if (m.userData.e0) { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } });
  }
  const pulse = on && !CALM.matches && R.hitT < ALERTE_S, onde = pulse ? Math.sin(R.hitT * 9) : 0;
  R.hitT = on ? R.hitT + dt : 0; if (pulse) T.busy = true;
  if (on) { const k = 0.5 + 0.3 * onde; R.hitMats.forEach(m => { m.emissive.copy(T.colBad); m.emissiveIntensity = k; }); }
  if (on && H.p && !R.hitM) {
    const mb = new THREE.MeshBasicMaterial({ color: T.colBad, toneMapped: false, depthTest: false, transparent: true, opacity: 0.9 });
    R.hitM = new THREE.Group(); R.hitM.add(new THREE.Mesh(new THREE.SphereGeometry(8, 16, 12), mb), new THREE.Mesh(new THREE.TorusGeometry(20, 2.4, 8, 40), mb)); R.hitM.children.forEach(c => { c.renderOrder = 9; }); R.g3.add(R.hitM);
  }
  if (R.hitM) { R.hitM.visible = on && !!H.p; if (R.hitM.visible) { R.hitM.position.set(H.p[0], H.p[1], H.p[2]); const k = 1 + 0.3 * onde; R.hitM.scale.set(k, k, k); R.hitM.children[1].lookAt(T.camera.position); } }
}
function syncWk(R, F) {
  const W = R.wk, tk = toolOf(R);
  if (R.body.tool && R.body.toolK !== tk) { R.body.tool(tk); if (R.ghost && R.ghost.tool) R.ghost.tool(tk); R.body.toolK = tk; }
  const dt = Math.min(0.1, T.dt / 1000) || 0;                  // horloge des animations (s)
  R.cmdT += dt;
  hitFx(R, W ? R.hitStop || R.hit : null, dt);
  if (R.dip !== null) { R.dip = R.dip < 0 ? 0 : R.dip + dt; if (R.dip >= R.dipD || CALM.matches) R.dip = null; else T.busy = true; }
  T.bead.visible = !!W && !!TRACE[tk];
  syncPrgMarks(R); prgLabels(R);
  if (!W) { R.gripW = 0; R.vide = 0; if (R.body.souffle) R.body.souffle(0); if (R.body.cupZ) R.body.cupZ(verinZ(R.dip === null ? 1 : R.dip / R.dipD, 10)); return; }
  const q = R.qv || R.q, hi = W.objs.findIndex(o => o.held), G = playing && playing.R === R && playing.pince;
  const prise = hi >= 0 ? W.objs[hi] : G && G.e.rel ? { ...W.objs[G.e.obj], held: true, rel: G.e.rel } : !G && R.gripFx && R.gripFx.rel ? { ...W.objs[R.gripFx.i], held: true, rel: R.gripFx.rel } : null;     // pièce tenue, ou sur laquelle les doigts se ferment (programme ou pupitre)
  if (prise && tk === 'grip') { const o = prise, H = HAND[R.id], Tp = toolPose(R, q), P = heldPose(R, o, q); if (Tp) { const cl = M3.v(M3.tr(P.R), [Tp.R[H.axis], Tp.R[3 + H.axis], Tp.R[6 + H.axis]]); R.gripW = o.shape === 'box' ? Math.abs(cl[0]) * o.sx + Math.abs(cl[1]) * o.sy : 2 * o.r; } } else if (tk !== 'grip' || !(R.gripV > 0)) R.gripW = 0;      // en s'ouvrant, les doigts repartent de la largeur de la pièce
  const gl = wkAnim(R, W, q);                              // convoyeurs, presse, tour : ce qui bouge pendant le cycle (gl : produits qui arrivent sur la bande)
  syncPieces(R, W, q, gl, dt);
  if (TRACE[tk] && R.grip && !playing) beadAdd(R, F.tip, q);
  syncCellule(R, W, dt); syncOutil(R, W, F.tip, dt);
  if (W.def.reach) { const A = showWS ? wkReach(R) : null; if (A && W.rgKey !== A.key) reachRings(R, W, A); if (W.rg) W.rg.visible = !!A; }
}
// Outils interchangeables des bras plans : stylo (d'origine), buse de colle, ventouse au bout d'un vérin. Rend set(k) et cupZ(z) (hauteur du vérin).
function planarTools(M, x, pen, parent, live = true, zh = 200, yh = 10) {
  const g = at(new THREE.Group(), x, 0, 0); parent.add(g); g.userData.outil = pen.userData.outil = true;      // sur l'axe de la pointe (robotFantome)
  const PT = pxOutilsPlans(live, M, zh, yh), cup = PT.cup, noz = { glue: PT.glue, paste: PT.paste, spray: PT.spray };
  Object.values(noz).forEach(n => { g.add(fi(n, 'buse_colle')); n.visible = false; }); g.add(fi(cup, 'ventouse')); cup.visible = false;
  return { set(k) { pen.visible = !k || k === 'pen'; Object.keys(noz).forEach(n => { noz[n].visible = n === k; }); cup.visible = k === 'cup'; }, cupZ(z) { cup.position.z = z; }, souffle: cup.userData.ecrase };
}
// Crochets de scène propres à un robot, appelés à chaque image par syncScene : SYNC[id](R, F, kf) ; F = fk de la posture affichée, kf = lissage de l'image.
const SYNC = {
  r2(R, F) {
    if (toolOf(R) !== 'pen') return;                           // buse de colle ou ventouse : pas d'encre (la colle a son propre cordon)
    // Le stylo du 2R laisse une trace sur la table (le 3R aussi : chacun son dessin, la feuille est effacée quand on passe de l'un à l'autre)
    if (T.inkOwner !== R.id) { clearInk(); T.inkOwner = R.id; }
    const tip = F.tip; T.ink.visible = true;
    const n = T.inkN, P = T.inkPos; if (!n || Math.hypot(P[n*3-3] - tip[0], P[n*3-2] - tip[1]) > 1.5) { if (n === 3000) { P.copyWithin(0, 3); T.inkN--; } P.set([tip[0], tip[1], 1.2], T.inkN * 3); T.inkN++; T.inkGeo.attributes.position.needsUpdate = true; T.inkGeo.setDrawRange(0, T.inkN); }
  },
  r3(R, F) { SYNC.r2(R, F); },
  scara(R, F, kf) {
    // Pièce du SCARA : la pince qui se ferme dessus la soulève, la pince qui s'ouvre la repose (pas pendant un atelier : il a ses propres pièces)
    T.piece.mesh.visible = !R.wk; if (R.wk) return;
    const tip = F.tip;
    const pc = T.piece, g = R.gripV;
    if (!pc.held && g >= 1 && pc.prev < 1 && Math.hypot(tip[0] - pc.x, tip[1] - pc.y) < 13 && Math.abs(tip[2] - pc.z - GRASP) < 15) pc.held = true;
    if (pc.held && g <= 0) pc.held = false;                    // prise et dépose : seulement en fin de course
    pc.prev = g;
    if (pc.held) { pc.x = tip[0]; pc.y = tip[1]; pc.z = tip[2] - GRASP; }
    else { const rz = restZ(pc.x, pc.y); pc.z = Math.abs(rz - pc.z) < 0.5 ? rz : pc.z + (rz - pc.z) * Math.min(1, kf * 2); }
    pc.mesh.position.set(pc.x, pc.y, pc.z);
    // Prise, transport et dépose se font ici, pendant l'animation : la leçon ouverte l'apprend (pièce tenue, à combien de mm de la zone de dépose ; lâchée ; posée)
    const et = pc.held ? 'tenue' + (lecOuverte(R) ? Math.round(Math.hypot(pc.x - PAD[0], pc.y - PAD[1])) : '') : pc.z === restZ(pc.x, pc.y) ? 'posée' : 'lâchée'; if (pc.et !== et) { pc.et = et; requestAnimationFrame(refresh); }
  },
  r6(R) {
    // Repère W du poignet : visible en Schéma et pendant les leçons qui le demandent (centre, 07_lecons.js)
    const K = R.kit; if (K.wrist) K.wrist.visible = schema || lecCentre(R);
  },
};
function syncScene() {
  const R = cur, K = R.kit, op = R.mode === 'op';
  // Le robot rejoint sa consigne en douceur : un changement de posture se voit comme un mouvement, pas comme un saut
  // Trajectoire en cours, mouvement réduit, Delta (poseErr) : R.q tel quel. Sinon départ et arrivée doux, vitesse et accélération bornées (suivre, 02_etat.js)
  const dt = T.dt > 0 ? T.dt / 1000 : 0; T.busy = suivre(R, dt, CALM.matches || !!playing);
  const F = fkSafe(R, R.qv), tip = F.tip;                      // si le MGD échoue, on garde la dernière pose valide (jamais le cas pour les trois premiers robots)
  ROBOTS.forEach(o => o.g3.visible = o === R);
  lotsPreparer(R);                                               // pièces fixes fondues par matière (09_lots.js)
  R.body.set(R.qv);
  R.g3.updateMatrixWorld();
  // Projecteur : quand la leçon en cours vise des segments précis, le reste du robot s'atténue
  const ms = MISSIONS[R.id][MS[R.id].i], spot = ms && ms.focus && !MS[R.id].done && !schema && R.tab !== 'wk' ? ms.focus : null;
  const look = (schema ? 1 : 0) + (ecorche ? 2 : 0) + (level === 'sup' ? 4 : 0);
  if (T.look !== look) { T.look = look; T.orgVu = null; applyLook(); }
  if (ecorche && R.incomplet && T.orgVu !== R.own) { T.orgVu = R.own; donneesInterieur(R); }      // site : les organes internes de ce robot sont lus à la première ouverture de son écorché (une demande par construction ; rouvrir l'écorché réessaie)
  const coupe = coupeOn(R), pk = (spot ? spot.join() : '') + (coupe ? '|coupe' : '') + (schema ? '|schema' : '');
  if (R.spot !== spot || R.partsK !== pk) { R.spot = spot; R.partsK = pk; partsMat(R); }      // projecteur des leçons, écorché en coupe, pièces du Schéma (09_coupe.js)
  if (coupe) coupeSync(R);                                                                      // plans de coupe face à la caméra
  T.pj.visible = schema;
  if (schema) {
    const gz = R.gridZ, pjK = `${R.id}|${tip[0].toFixed(2)}|${tip[1].toFixed(2)}|${tip[2].toFixed(2)}|${gz}`;
    if (T._pjK !== pjK) {
      T._pjK = pjK;
      const P = T.pj.geometry.attributes.position, z0 = 1.6 + gz;      // gz : hauteur du quadrillage (0 sauf Delta)
      P.setXYZ(0, tip[0], tip[1], tip[2]); P.setXYZ(1, tip[0], tip[1], z0);
      P.setXYZ(2, tip[0], tip[1], z0); P.setXYZ(3, tip[0], 0, z0);
      P.setXYZ(4, tip[0], tip[1], z0); P.setXYZ(5, 0, tip[1], z0);
      P.needsUpdate = true; T.pj.computeLineDistances();
      T.pjL[0].obj.position.set(tip[0], 0, gz); T.pjL[1].obj.position.set(0, tip[1], gz); T.pjL[2].obj.position.set(tip[0], tip[1], (tip[2] + gz) / 2); T.pjL[2].obj.visible = !R.floorTool && tip[2] - gz > 70;
      T.pjL.forEach((L, i) => { if (i === 2 && R.floorTool) return; const h = `${R.ops[i].label} ${fr(tip[i], 0)}`; if (L.html !== h) { L.html = h; L.el.textContent = h; } });
    }
  }
  const lit = !op && !playing ? hot : null;
  K.rings.forEach((m, i) => { m.color.copy(T.colQ); m.emissive.copy(T.colQ); m.emissiveIntensity = i === lit ? 2.2 : 0.7; });
  K.arcs.forEach((a, i) => {
    if (!a) return;
    const J = R.joints[i], f = (R.qv[i] - J.min) / (J.max - J.min), near = f < 0.05 || f > 0.95;      // à moins de 5 % d'une butée : rouge
    a.g.visible = !op; a.mat.opacity = i === lit || near ? 0.5 : 0.24; a.mat.color.copy(near ? T.colBad : T.colQ);
    const d = Math.round(R.qv[i] * 2) / 2;
    if (d !== a.last) {
      a.last = d;
      const rad = (d || 0.01) * DEG, P = a.mesh.geometry.attributes.position, arr = P.array, r = a.r;
      for (let k = 0; k <= 48; k++) { const ang = k / 48 * rad, o = (k + 1) * 3; arr[o] = r * Math.cos(ang); arr[o + 1] = r * Math.sin(ang); }
      P.needsUpdate = true;
    }
  });
  const kf = CALM.matches ? 1 : 1 - Math.exp(-T.dt / 110);
  K.arrows.forEach((a, i) => { if (!a) return; a.o += ((i === lit ? 1 : 0) - a.o) * kf; a.g.visible = a.o > 0.02; a.mat.opacity = a.o * 0.95; if (a.rot) a.g.rotation.z = (R.qv[i] + 5) * DEG; });
  if (ecorche) ecorcheAnime(K, R.qv, 10);        // rotors, réducteurs, courroies et renvoi conique : rien n'est calculé hors écorché
  badgesPose(K);
  if (R.body.grip) {                                           // pendant un programme, la course de la pince suit l'horloge du cycle (prgTick) ; sinon elle avance ici
    if (!(playing && playing.prog && playing.R === R)) { if (pinceSuivre(R, dt, CALM.matches)) T.busy = true; gripFin(R); }
    R.body.grip(R.gripV); if (R.ghost) R.ghost.grip(R.gripV);
  }
  // Décor placé entre la caméra et le robot : il passe en transparence
  const C = T.camera.position, zc = R.view.target[2];
  R.decor.forEach(it => {
    const hide = !T.op && (segBox(C, 0, 0, zc, it.box) || segBox(C, tip[0], tip[1], tip[2], it.box) || segBox(C, tip[0] / 2, tip[1] / 2, (tip[2] + zc) / 2, it.box));   // vue opérateur : la barrière reste opaque
    it.o += ((hide ? 0.14 : 1) - it.o) * kf; if (!hide && it.o > 0.995) it.o = 1;
    // pleine, une matière quitte la file des matières translucides (triées, mélangées, jamais fondues dans un lot) : même image, sans recompilation
    if (it.o !== it.last && (it.o === 1 || Math.abs(it.o - it.last) > 0.004)) { it.last = it.o; it.mats.forEach(m => { m.opacity = it.o * m.userData.o0; m.transparent = m.opacity < 1; m.depthWrite = it.o > 0.9; }); }
  });
  if (T.hallFor !== R) hallPlace(R);
  hallVis(); hmiSync(R); T.arc.intensity = 0;
  if (R.station && R.station.guard) R.station.guard.visible = !(R.wk && STATION[R.id].wkHide);
  if (R.station) R.station.estop.position.z = R.estop ? 31 : 38;          // champignon enfoncé tant que l'arrêt d'urgence est enclenché
  fantomeSync(R);
  syncWS(R, F);
  // Bras plans : chaque terme L·cos, L·sin de l'équation est un trait de couleur sur les axes du sol (quand « Le calcul » est ouvert)
  const planar = !!R.planar, terms = planar && calcOpen && !op && level !== 'decouverte';
  T.cz.forEach(m => { m.visible = terms; });
  if (planar) {
    const a = R.qv[0] * DEG, b = (R.qv[0] + R.qv[1]) * DEG, ex = R.L1 * Math.cos(a), ey = R.L1 * Math.sin(a);
    if (terms) [[0, 0, ex, 0], [ex, 0, tip[0], 0], [0, 0, 0, ey], [0, ey, 0, tip[1]]].forEach(([x0, y0, x1, y1], i) => { const m = T.cz[i]; m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 3 + (i % 2)); m.scale.set(Math.max(Math.abs(x1 - x0), 9), Math.max(Math.abs(y1 - y0), 9), 2); });
    T.ell.visible = calcOpen && level === 'sup';
    if (T.ell.visible) {
      const { L1, L2 } = R, J = [[-L1 * Math.sin(a) - L2 * Math.sin(b), -L2 * Math.sin(b)], [L1 * Math.cos(a) + L2 * Math.cos(b), L2 * Math.cos(b)]];
      const M00 = J[0][0] ** 2 + J[0][1] ** 2, M01 = J[0][0] * J[1][0] + J[0][1] * J[1][1], M11 = J[1][0] ** 2 + J[1][1] ** 2, tr = M00 + M11, disc = Math.sqrt(Math.max(0, tr * tr / 4 - (M00 * M11 - M01 * M01)));
      const l1 = tr / 2 + disc, l2 = Math.max(0, tr / 2 - disc);
      T.ell.position.set(tip[0], tip[1], tip[2] + 4); T.ell.rotation.z = Math.atan2(l1 - M00, M01 || 1e-9); T.ell.scale.set(Math.max(2, Math.sqrt(l1) * 0.25), Math.max(2, Math.sqrt(l2) * 0.25), 1);
    }
  } else T.ell.visible = false;
  const hp = op ? [R.target[0], R.target[1], R.floorTool ? 0 : R.target[2]] : tip, bad = op && !!R.err;
  T.handle.position.set(...hp); T.hMat.color.copy(bad ? T.colBad : T.colX); T.hRing.material.color.copy(bad ? T.colBad : T.colX); T.hRing.material.opacity = op ? 0.95 : 0.55;
  T.miss.visible = bad;
  if (bad) {
    const mk = `${tip[0].toFixed(2)}|${tip[1].toFixed(2)}|${tip[2].toFixed(2)}|${hp[0].toFixed(2)}|${hp[1].toFixed(2)}|${hp[2].toFixed(2)}`;
    if (T._missK !== mk) {
      T._missK = mk;
      const mp = T.miss.geometry.attributes.position;
      mp.setXYZ(0, tip[0], tip[1], tip[2]); mp.setXYZ(1, hp[0], hp[1], hp[2]); mp.needsUpdate = true; T.miss.computeLineDistances();
    }
  }
  const JI = R.jog && JOG.dir && JOG.info && performance.now() - JOG.info.t < 250 ? JOG.info : null;
  T.jogA.forEach((a, k) => { const v = JI && (k ? JI.xr : JI.xd), len = v ? Math.hypot(v[0], v[1]) : 0; a.visible = len > 1; if (a.visible) { a.position.set(tip[0], tip[1], (R.floorTool ? 0 : tip[2]) + 8 + 2 * k); a.setDirection(V3(v[0] / len, v[1] / len, 0)); a.setLength(Math.max(30, len * 0.9), 22, 13); } });
  const goal = msTarget(R); T.goal.visible = !!goal;
  if (goal) {
    const real = R.goalRing;                                  // SCARA : la cible est un objet réel (pièce ou zone de dépose), un anneau suffit
    T.goalBall.position.set(...goal); T.goalBall.visible = T.goalLine.visible = !real; T.goalRing.position.set(goal[0], goal[1], (real ? restZ(goal[0], goal[1]) : 0) + 1.5);
    T.goalLine.position.set(goal[0], goal[1], 0); T.goalLine.scale.z = Math.max(1, goal[2]);
  }
  for (let i = 0, n = Math.max(R.poses.length, R.mks.length); i < n; i++) { const P = R.poses[i], m = P ? poseMark(R, i) : R.mks[i]; m.visible = !!P && abVu(R); if (P) m.position.set(...P.tip); }
  for (const t of R.traces) { if (t.mesh) { const i = Math.min(t.cum.length - 1, Math.floor(t.progress)); t.mesh.geometry.setDrawRange(0, Math.floor(t.cum[i] / (t.len || 1) * t.segs) * 8 * 6); } if (t.failMesh) t.failMesh.visible = !(playing && playing.trace === t); }
  // Ce qui est propre à un robot (trace du stylo, pièce, repère du poignet) : son crochet SYNC, s'il en a un
  T.ink.visible = false;
  const sy = SYNC[R.id]; if (sy) sy(R, F, kf);
  syncWk(R, F);                                                // atelier : outil, pièces, cordon de colle, points du programme
  fbSync(R, F);                                                // écran principal : teinte du bras, Ẋ, ellipse de vitesse, traces des gestes (13_ecran_3d.js)
  lotsSync(R);                                                 // en dernier : tout ce qui pouvait bouger ou changer de matière l'a fait
}
// Pastilles des moteurs : BADGE_PX pixels à l'écran quel que soit le recul, tournées vers la caméra. Deux moteurs l'un derrière l'autre (axes 3 et 4 du
// SCARA) : leurs pastilles s'écartent sur la ligne qui les joint, à l'écran, jusqu'à se toucher sans se couvrir.
// Grand écran : elles grandissent avec l'interface (resize3D).
let BADGE_PX = 26; const _bd = { x: new THREE.Vector3(), y: new THREE.Vector3(), L: [] };
function badgesPose(K) {
  const n = K.badges.length; if (!n || !K.badges[0].sp.visible) return;
  const C = T.camera, k = 2 * Math.tan(C.fov * DEG / 2) / (T.vh || T.h || 1), L = _bd.L; _bd.x.setFromMatrixColumn(C.matrixWorld, 0); _bd.y.setFromMatrixColumn(C.matrixWorld, 1);
  for (let i = 0; i < n; i++) {
    const b = K.badges[i], p = b.sp.position, o = L[i] || (L[i] = { x: 0, y: 0, x0: 0, y0: 0, m: 1 }); b.anchor.getWorldPosition(p); o.m = k * Math.max(1, -_cam.copy(p).applyMatrix4(C.matrixWorldInverse).z);
    _cam.copy(p).project(C); o.x = o.x0 = _cam.x * (T.w || 1) / 2; o.y = o.y0 = _cam.y * (T.h || 1) / 2; b.sp.scale.set(BADGE_PX * o.m, BADGE_PX * o.m, 1);
  }
  for (let t = 0; t < 4; t++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = L[i], b = L[j]; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= BADGE_PX + 2) continue;
    if (d < 4) { dx = 1; dy = 0; d = d || 1; const s = (BADGE_PX + 2 - d) / 2; a.x -= s; b.x += s; } else { const s = (BADGE_PX + 2 - d) / 2 / d; a.x -= dx * s; a.y -= dy * s; b.x += dx * s; b.y += dy * s; }
  }
  for (let i = 0; i < n; i++) { const o = L[i], p = K.badges[i].sp.position; if (o.x !== o.x0 || o.y !== o.y0) p.addScaledVector(_bd.x, (o.x - o.x0) * o.m).addScaledVector(_bd.y, (o.y - o.y0) * o.m); }
}
// Aspect du robot : normal, Schéma (tout en transparence, squelette visible) ou Écorché (carters en transparence, moteurs visibles)
// Matières de T.M qui passent en verre dans l'écorché (avec les carters des modèles réalistes, m.userData.carter)
const LOOK_VERRE = new Set(['shell', 'dark', 'accent', 'rubber', 'glass', 'stripe', 'warn', 'plate', 'cable']);
const ECO_APPOINT = 0.5;                                                      // lumière d'appoint de l'écorché : luminance vue par les organes et les peaux intérieures
function applyLook() {
  GLB.apK.value = ecorche && !schema ? ECO_APPOINT : 0;
  const set = (m, o, dw) => {
    // translucide : un cheveu derrière, pour les pièces emboîtées (pas de stries) ; décalques et plaques gardent leur avance (po0)
    const p = m.userData.po0 || (m.userData.po0 = [m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits]), v = !p[0] && o < 1;
    m.transparent = o < 1; m.opacity = o; m.depthWrite = dw; m.polygonOffset = p[0] || v; m.polygonOffsetFactor = v ? 4 : p[1]; m.polygonOffsetUnits = v ? 200 : p[2]; m.needsUpdate = true;
  };
  for (const k in T.M) { const o = (T.M[k].userData.o0 || 1) * (schema ? SCHEMA_O : ecorche && LOOK_VERRE.has(k) ? 0.3 : 1); set(T.M[k], o, o >= 1); set(T.MD[k], Math.min(o, 0.5), !schema && !ecorche); }
  GLB.mats.forEach(m => { const o = (m.userData.o0 || 1) * (schema ? SCHEMA_O : ecorche && m.userData.carter ? 0.3 : 1); set(m, o, o >= 1); set(GLB.dim.get(m), Math.min(o, 0.5), !schema && !ecorche); });
  ROBOTS.forEach(o => {
    o.kit.sk.forEach(n => { n.visible = schema; }); o.kit.rings.forEach(m => set(m, schema ? 0.22 : 1, !schema));
    o.kit.motors.forEach(m => { m.grp.visible = ecorche && !schema; }); o.kit.triads.forEach(t => { t.visible = level === 'sup'; });
  });
}
let _cam = null;
function updateLabels(R) {
  if (!T.ok) return;
  R.kit.labs.forEach((L, i) => { const J = R.joints[i], v = J.unit === '°' ? fr(R.q[i], 0) + '°' : fr(R.q[i], 0) + ' mm', on = (hot === i && R.mode === 'joint') || padHot(i), full = LBL !== 'essentielles' || on, h = full ? `<i>${sub(J.label)}</i>${v}` : v; L.qi = i; if (L.html !== h) { L.html = h; L.el.innerHTML = h; } L.el.classList.toggle('hot', on); L.el.classList.toggle('cmp', !full); });
  if (FB.ok) fbToolLab(R);                                     // étiquette de l'outil : 13_ecran_3d.js
}
const _v = { p: null };
function _labDisp(L, vis) { if (L._disp !== vis) { L._disp = vis; L.el.style.display = vis ? '' : 'none'; } }
function _labPos(L, x, y) { const t = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (L._tr !== t) { L._tr = t; L.el.style.transform = t; } }
function placeLabels() {
  const v = _v.p || (_v.p = new THREE.Vector3());
  // 1. visibilité et projection de toutes les étiquettes (écritures display d'abord)
  for (const L of T.labels) {
    if (L.frm) continue;                                    // les étiquettes de repère sont placées après toutes les autres (placeFrameLabels)
    let vis = !L.off && labShow(L) && (!L.rid || L.rid === cur.id) && (!L.sk || schema) && L.obj.visible !== false && (L.obj.parent ? L.obj.parent.visible !== false : true);
    if (vis && L.ws) { vis = showWS; for (let o = L.obj.parent; vis && o; o = o.parent) vis = o.visible; }
    else if (vis && L.deep) for (let o = L.obj.parent; vis && o; o = o.parent) vis = o.visible;           // étiquettes d'un atelier : visibles seulement si son décor l'est      // cotes de l’espace de travail
    if (vis) { L.obj.getWorldPosition(v).project(T.camera); vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !labCovered((v.x + 1) / 2 * T.w, (1 - v.y) / 2 * T.h); }
    L.vis = vis; _labDisp(L, vis);
    if (vis) {
      const dy = L === T.toolLab || L === T.goalLab ? -34 : -(L.dy || 0);
      L.cx = (v.x + 1) / 2 * T.w + (L.dx || 0); L.cy = (1 - v.y) / 2 * T.h + dy;
    }
  }
  for (const L of T.frm) {
    let vis = L.rid === cur.id && LBL !== 'aucune' && !L.off;
    for (let o = L.obj; vis && o; o = o.parent) vis = o.visible !== false;
    if (vis) {
      L.org.getWorldPosition(v).project(T.camera); L.ox = (v.x + 1) / 2 * T.w; L.oy = (1 - v.y) / 2 * T.h;
      let any = false;
      for (let a = 0; a < 3; a++) { L.ends[a].getWorldPosition(v).project(T.camera); L.ok[a] = v.z < 1; L.sx[a] = (v.x + 1) / 2 * T.w; L.sy[a] = (1 - v.y) / 2 * T.h; any = any || L.ok[a]; }
      vis = any;
    }
    L.vis = vis; _labDisp(L, vis);
  }
  // 2. mesure unique des tailles périmées (aucune écriture de style pendant les lectures : au plus une mise en page)
  for (const L of T.labels) if (L.vis && L.mk !== L.html.length) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; L.mk = L.html.length; }
  // 3. décalage vertical de l'étiquette de l'outil (et de la cible) pour ne pas recouvrir un angle, puis écriture des transforms
  const box = L => [L.cx - L.w / 2, L.cy - L.h / 2, L.cx + L.w / 2, L.cy + L.h / 2];
  const num = cur.kit && cur.kit.badges.length && cur.kit.badges[0].sp.visible ? _bd.L.slice(0, cur.kit.badges.length).map(b => [T.w / 2 + b.x - BADGE_PX / 2, T.h / 2 - b.y - BADGE_PX / 2, T.w / 2 + b.x + BADGE_PX / 2, T.h / 2 - b.y + BADGE_PX / 2]) : [];
  [T.toolLab, T.goalLab].forEach(M => {
    if (!M || !M.vis) return;
    const px = M.cx, py = M.cy + 34, others = T.labels.filter(L => L !== M && L.vis && !L.frm).map(box).concat(num, [[px - 14, py - 14, px + 14, py + 14]]), b0 = box(M), y0 = M.cy;      // et les numéros des moteurs (le 6 du 6 axes est juste derrière l'outil), et le point qu'elle désigne
    const hit = d => others.some(o => b0[0] < o[2] + 4 && b0[2] > o[0] - 4 && b0[1] + d < o[3] + 3 && b0[3] + d > o[1] - 3);
    // Au-dessus, puis juste à côté du point (à droite, à gauche, hors des panneaux), puis plus loin ou dessous
    const libre = s => { const a = px + s * (M.w / 2 + 20) - M.w / 2, b = [a, py - M.h / 2, a + M.w, py + M.h / 2]; return b[0] > 4 && b[2] < T.w - 4 && !others.concat(T.covers || []).some(o => b[0] < o[2] + 4 && b[2] > o[0] - 4 && b[1] < o[3] + 3 && b[3] > o[1] - 3); };
    const d = [0, -16, -32, -48].find(x => !hit(x)), s = d === undefined && [1, -1].find(libre);
    if (d !== undefined) M.cy = y0 + d; else if (s) { M.cx = px + s * (M.w / 2 + 20); M.cy = py; } else M.cy = y0 + ([-64, 64, 80].find(x => !hit(x)) || 0);
  });
  // Valeur d'angle posée sur la pastille d'un moteur : elle se range au-dessus ou au-dessous, le numéro reste lisible
  if (cur.kit && cur.kit.badges.length && cur.kit.badges[0].sp.visible) for (const L of T.labels) {
    if (!L.vis || L.frm || L === T.toolLab || L === T.goalLab) continue; const hw = L.w / 2 + BADGE_PX / 2 + 2, hh = L.h / 2 + BADGE_PX / 2 + 2;
    for (let i = 0; i < cur.kit.badges.length; i++) { const b = _bd.L[i]; if (!b) break; const dx = L.cx - (T.w / 2 + b.x), dy = L.cy - (T.h / 2 - b.y); if (Math.abs(dx) < hw && Math.abs(dy) < hh) L.cy += dy < 0 ? -hh - dy : hh - dy; }
  }
  for (const L of T.labels) if (L.vis && !L.frm) _labPos(L, L.cx, L.cy);
  if (T.frm.length) placeFrameLabels();
  labFade();
}
// Étiquettes de repère (« Base », « Outil ») : elles ne doivent jamais en recouvrir une autre, même partiellement.
// On ne déplace donc que celles-là. Candidats, dans l'ordre : le bout de l'axe préféré, puis ceux des deux autres axes, chacun
// avec des décalages en pixels qui s'éloignent de l'origine du trièdre à l'écran (éventail de 5 directions, à 16 puis 34 px).
// Le premier candidat sans intersection l'emporte ; on garde le candidat courant tant qu'il reste libre (pas de saut d'une image à l'autre).
// Sans place libre, l'étiquette est masquée pour cette image : le trièdre, lui, reste.
// Coût par image : 2 étiquettes de repère × 33 candidats × ~20 étiquettes visibles ≈ 1 300 tests de rectangles au pire, quelques dizaines en général.
const FAN_C = [1, 0.7071, 0.7071, 0, 0], FAN_S = [0, 0.7071, -0.7071, 1, -1];     // directions 0°, +45°, −45°, +90°, −90° autour de la direction « vers l'extérieur »
const FRM_OFF = 11, FRM_CAND = 33, FRM_R1 = 16, FRM_R2 = 34, FRM_PAD = 3, _fc = { x: 0, y: 0 };
// Position écran du candidat ci de L dans _fc ; faux si le bout d'axe est derrière la caméra ou si le rectangle sortirait de la scène.
function frmCand(L, ci) {
  const a = L.ord[(ci / FRM_OFF) | 0], oi = ci % FRM_OFF;
  if (!L.ok[a]) return false;
  let x = L.sx[a], y = L.sy[a];
  if (oi > 0) {
    const k = (oi - 1) % 5, r = oi <= 5 ? FRM_R1 : FRM_R2; let ux = x - L.ox, uy = y - L.oy; const n = Math.hypot(ux, uy);
    if (n < 1) { ux = 0; uy = -1; } else { ux /= n; uy /= n; }
    x += r * (ux * FAN_C[k] - uy * FAN_S[k]); y += r * (ux * FAN_S[k] + uy * FAN_C[k]);
  }
  _fc.x = x; _fc.y = y;
  const hw = L.w / 2 + FRM_PAD, hh = L.h / 2 + FRM_PAD;
  return x - hw >= 0 && x + hw <= T.w && y - hh >= 0 && y + hh <= T.h;
}
function frmFree(L, n) {
  const o = T.occ, hw = L.w / 2 + FRM_PAD, hh = L.h / 2 + FRM_PAD, x = _fc.x, y = _fc.y;
  for (let i = 0; i < n; i++) if (x + hw > o[4*i] && x - hw < o[4*i + 2] && y + hh > o[4*i + 1] && y - hh < o[4*i + 3]) return false;
  return true;
}
function placeFrameLabels() {
  // rectangles occupés par les étiquettes ordinaires (tampon réutilisé, agrandi seulement si de nouvelles étiquettes sont apparues)
  if (!T.occ || T.occ.length < 4 * T.labels.length) T.occ = new Float64Array(4 * T.labels.length);
  const o = T.occ; let n = 0;
  for (const L of T.labels) if (L.vis && !L.frm) { o[4*n] = L.cx - L.w / 2; o[4*n + 1] = L.cy - L.h / 2; o[4*n + 2] = L.cx + L.w / 2; o[4*n + 3] = L.cy + L.h / 2; n++; }
  // placement des étiquettes de repère, l'une après l'autre (la première posée devient un obstacle pour la suivante)
  for (const L of T.frm) {
    if (!L.vis) continue;
    let ci = L.ci;
    if (!(frmCand(L, ci) && frmFree(L, n))) {
      ci = -1;
      for (let c = 0; c < FRM_CAND; c++) if (frmCand(L, c) && frmFree(L, n)) { ci = c; break; }
      L.ci = ci < 0 ? 0 : ci;                               // sans place, on repart du premier choix à l'image suivante
    }
    if (ci < 0) { L.vis = false; _labDisp(L, false); continue; }
    frmCand(L, ci);                                         // remet _fc sur le candidat retenu
    _labPos(L, _fc.x, _fc.y);
    L.cx = _fc.x; L.cy = _fc.y;
    o[4*n] = L.cx - L.w / 2; o[4*n + 1] = L.cy - L.h / 2; o[4*n + 2] = L.cx + L.w / 2; o[4*n + 3] = L.cy + L.h / 2; n++;
  }
}
// Poignée : on attrape l'outil et on le déplace. Sur la table pour le 2R, dans le plan face à la caméra pour les autres.
function bindHandle(cv) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3(), tmp = new THREE.Vector3();
  let drag = false;
  const nearD = e => { const r = cv.getBoundingClientRect(); tmp.copy(T.handle.position).project(T.camera); return Math.hypot((tmp.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - tmp.y) / 2 * r.height - (e.clientY - r.top)); };
  const near = e => nearD(e) < 30;
  const move = e => {
    const R = cur, r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, T.camera);
    if (!ray.ray.intersectPlane(plane, hit)) return;
    if (FB.ab >= 0) { abMove(R, FB.ab, [hit.x, hit.y, hit.z]); refresh(); return; }         // point A ou B
    [hit.x, hit.y, hit.z].slice(0, R.floorTool ? 2 : 3).forEach((v, i) => { R.target[i] = Math.round(clamp(v, R.ops[i].min, R.ops[i].max)); });
    fbHand('x'); solveCurrent(R); R.msg = null; refresh();
  };
  const planeAt = p => { if (cur.floorTool) plane.set(new THREE.Vector3(0, 0, 1), 0); else plane.setFromNormalAndCoplanarPoint(T.camera.getWorldDirection(tmp).clone(), p); };
  cv.addEventListener('pointerdown', e => {
    if (!T.ok || playing || cur.estop || e.button !== 0) return;
    const ab = abNear(cv, e), dt = nearD(e);
    if (ab.k >= 0 && ab.d <= dt) {                                // A ou B, s'il est plus près que l'outil
      e.stopImmediatePropagation(); e.preventDefault(); drag = true; FB.ab = ab.k; FB.abBad = false; T.controls.enabled = false; cv.setPointerCapture(e.pointerId);
      bdGeste(); const p = cur.poses[ab.k].tip; planeAt(V3(p[0], p[1], p[2])); refresh(); return;
    }
    if (dt >= 30) return;
    e.stopImmediatePropagation(); e.preventDefault(); drag = true; T.dragged = true; T.drag = true; padMark(cur); T.controls.enabled = false; cv.setPointerCapture(e.pointerId);
    bdGeste(); setMode(cur, 'op');
    planeAt(T.handle.position);
    refresh();
  });
  cv.addEventListener('pointermove', e => { if (!T.ok) return; if (drag) move(e); else cv.style.cursor = !playing && (near(e) || abNear(cv, e).k >= 0) ? 'grab' : ''; });
  const stop = () => { if (drag) { drag = false; T.drag = false; FB.ab = -1; FB.abBad = false; T.controls.enabled = !T.op; refresh(); } };
  cv.addEventListener('pointerup', stop); cv.addEventListener('pointercancel', stop);
}

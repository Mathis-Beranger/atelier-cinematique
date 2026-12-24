// Postes et outils réalistes (2026-12-07) : outils des robots (pinces pneumatiques, visseuse, torche MIG, ventouses à soufflet, vannes de dépose),
// pièces manipulées (tubes de prélèvement, chocolats, biscuits, composants CMS, pièces usinées…) et équipements des 15 ateliers
// (centrifugeuse de paillasse, portoir, presse, tour CN, gabarits…), modélisés finement : profils tournés aux arêtes cassées, tôles extrudées
// percées pour de vrai, matières PBR (aluminium anodisé, acier poli, verre, silicone, peintures RAL), visserie, raccords et tuyaux.
// Les COTES des ateliers ne changent pas : chaque modèle reprend exactement l'enveloppe, les logements et le point piloté d'avant
// (surf, obst, HAND, LIFT, TCP) ; seuls les dessins changent. Sources : src/postes/ (assemblées par outils/construire.py).
// POSTES[id](c, g, R) remplace WORKS[…].build(c) quand il existe ; posteObj(o) remplace wkObjMesh(o) quand il rend un modèle.

// ---------- Matières ----------
const PX = { mats: {}, tex: {} };
const PXM = {
  alu: ['#C9CED4', 0.36, 0.92], aluS: ['#9EA6AF', 0.3, 0.95], aluD: ['#1E2024', 0.4, 0.85], aluB: ['#2A62B0', 0.36, 0.85], aluY: ['#D8A31C', 0.36, 0.85], aluG: ['#2E9A62', 0.36, 0.85], aluR: ['#B5302E', 0.36, 0.85],
  steel: ['#DADEE3', 0.17, 1], steelS: ['#B6BCC3', 0.36, 1], oxide: ['#27292C', 0.48, 0.85], chrome: ['#F0F2F5', 0.05, 1], inox: ['#C9CDD2', 0.28, 1],
  brass: ['#C9A24B', 0.27, 1], copper: ['#C27A45', 0.3, 1], bronze: ['#8E6B45', 0.5, 0.9], tin: ['#D9DDE1', 0.3, 0.9],
  rubber: ['#17191B', 0.92, 0], nbr: ['#1F2123', 0.75, 0], sil: ['#2E74D4', 0.5, 0, { clearcoat: 0.25, clearcoatRoughness: 0.4 }], silR: ['#C8402C', 0.5, 0, { clearcoat: 0.25, clearcoatRoughness: 0.4 }],
  pom: ['#EFEEE9', 0.42, 0], pp: ['#3D8BD3', 0.45, 0, { clearcoat: 0.3, clearcoatRoughness: 0.35 }], abs: ['#2A2D31', 0.55, 0], absG: ['#8E959D', 0.5, 0], absW: ['#E9EAEC', 0.4, 0, { clearcoat: 0.4, clearcoatRoughness: 0.3 }],
  paint: ['#E2E4E1', 0.44, 0, { clearcoat: 0.5, clearcoatRoughness: 0.32, grain: 1 }], paintD: ['#353A3F', 0.5, 0.1, { clearcoat: 0.35, clearcoatRoughness: 0.4, grain: 1 }],
  paintB: ['#2468A8', 0.42, 0.05, { clearcoat: 0.5, clearcoatRoughness: 0.3, grain: 1 }], paintO: ['#E0601A', 0.42, 0.05, { clearcoat: 0.5, clearcoatRoughness: 0.3, grain: 1 }],
  paintY: ['#EDB200', 0.45, 0.05, { clearcoat: 0.4, clearcoatRoughness: 0.35, grain: 1 }], paintR: ['#B8262C', 0.42, 0.05, { clearcoat: 0.5, clearcoatRoughness: 0.3, grain: 1 }],
  paintG: ['#3E7A5A', 0.45, 0.05, { clearcoat: 0.4, clearcoatRoughness: 0.35, grain: 1 }], cast: ['#4A5057', 0.62, 0.35, { grain: 1 }],
  glass: ['#DCEBF2', 0.03, 0, { transparent: true, opacity: 0.34, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7 }],
  pc: ['#AFC2D2', 0.06, 0, { transparent: true, opacity: 0.3, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5, side: 2 }],
  pcF: ['#5E7280', 0.05, 0, { transparent: true, opacity: 0.42, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6, side: 2 }],
  film: ['#EAF2F6', 0.12, 0, { transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.2, envMapIntensity: 1.3 }],
  pu: ['#2F7FE0', 0.3, 0, { transparent: true, opacity: 0.88 }], puN: ['#18191B', 0.35, 0], amber: ['#B8782A', 0.2, 0, { transparent: true, opacity: 0.72, depthWrite: false }],
  blood: ['#6A0D13', 0.25, 0], serum: ['#D8B45A', 0.2, 0, { transparent: true, opacity: 0.85 }], paste: ['#9BA2AA', 0.5, 0.4], hole: ['#0C0D0E', 0.9, 0],
  choc: ['#4E2E1C', 0.3, 0, { clearcoat: 0.55, clearcoatRoughness: 0.25 }], chocN: ['#2A1710', 0.28, 0, { clearcoat: 0.6, clearcoatRoughness: 0.2 }], chocB: ['#EADFC8', 0.35, 0, { clearcoat: 0.45, clearcoatRoughness: 0.3 }],
  epoxy: ['#1C1E21', 0.55, 0], carton: ['#F4F2EC', 0.6, 0, { clearcoat: 0.25, clearcoatRoughness: 0.5 }], gold: ['#D4A84A', 0.3, 1], hasl: ['#D3D7DB', 0.24, 1],
};
const PX_SOBRE = { nbr: 'abs', rubber: 'abs', puN: 'abs', aluS: 'alu', hasl: 'tin' };      // hors machine forte, matières presque pareilles confondues : autant d'appels de dessin en moins
function pxm(k) {
  if (PX_SOBRE[k] && !machineForte()) k = PX_SOBRE[k];
  if (PX.mats[k]) return PX.mats[k];
  const d = PXM[k] || PXM.alu, o = Object.assign({}, d[3] || {}), grain = o.grain; delete o.grain;
  const C = o.clearcoat !== undefined ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new C(Object.assign({ color: col(d[0]), roughness: d[1], metalness: d[2] }, o));
  if (grain) m.roughnessMap = wkGrain();
  m.userData.px = k; return PX.mats[k] = m;
}
// Matière d'une couleur donnée sur le modèle d'une matière de la table (pièces de couleur : bouchons, étuis)
function pxc(k, hex) { const key = k + hex; if (PX.mats[key]) return PX.mats[key]; const m = pxm(k).clone(); m.color.copy(col(hex)); m.userData.px = key; return PX.mats[key] = m; }
function pxLed(hex, k = 1, unique = false) {
  const key = 'led|' + hex + '|' + k;
  if (!unique && PX.mats[key]) return PX.mats[key];
  const m = new THREE.MeshStandardMaterial({ color: col(hex), emissive: col(hex), emissiveIntensity: k, roughness: 0.35 });
  if (!unique) { m.userData.px = key; PX.mats[key] = m; }
  return m;
}
// mat(k) : la matière k sur le robot vivant ; sur le fantôme, sa matière de fantôme
const pxLive = (live, M) => k => live ? pxm(k) : M.shell;

// ---------- Géométrie ----------
// Profil aux angles cassés : chaque sommet [r, z, (rayon)] est remplacé par un petit arc
function pxRound(P, f, n = 0) {      // n : pas par arrondi ; 0 : trois, un seul pour les petits arrondis hors machine forte
  const out = [[P[0][0], P[0][1]]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(b[2] ?? f, la * 0.45, lc * 0.45);
    if (!(r > 0.04)) { out.push([b[0], b[1]]); continue; }
    const p = [b[0] + (a[0] - b[0]) * r / la, b[1] + (a[1] - b[1]) * r / la], q = [b[0] + (c[0] - b[0]) * r / lc, b[1] + (c[1] - b[1]) * r / lc];
    const u0 = (a[0] - b[0]) / la * (c[0] - b[0]) / lc + (a[1] - b[1]) / la * (c[1] - b[1]) / lc, tourne = Math.PI - Math.acos(clamp(u0, -1, 1));                 // de combien le profil tourne
    const j = n || (machineForte() ? pasArc(0.75 * r / Math.tan(tourne / 2), tourne, 3) : r >= 1 ? 3 : 1);      // machine forte : flèche de ECART au plus
    for (let k = 0; k <= j; k++) { const t = k / j, u = 1 - t; out.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]); }
  }
  out.push([P[P.length - 1][0], P[P.length - 1][1]]); return out;
}
// Solide de révolution : profil [[rayon, cote, (arrondi)], …] de bas en haut, autour de Z (ou o.ax). Fermé sur l'axe sauf o.open (tubes, coupelles).
function pxRev(prof, mat, o = {}) {
  return new THREE.Mesh(geo(`px|${prof}|${o.f}|${o.open ? 1 : 0}|${o.seg || 0}|${o.ax || 'z'}`, () => {
    let P = prof.map(p => p.slice());
    if (!o.open) { if (P[0][0] > 1e-6) P.unshift([0, P[0][1]]); if (P[P.length - 1][0] > 1e-6) P.push([0, P[P.length - 1][1]]); }
    P = pxRound(P, o.f ?? 0.6);
    const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(Math.max(p[0], 0), p[1])), o.seg < 10 ? o.seg : pans(o.seg || 40)).rotateX(Math.PI / 2);      // moins de 10 pans : un écrou, pas un rond
    if (o.ax === 'x') g.rotateY(Math.PI / 2); else if (o.ax === 'y') g.rotateX(-Math.PI / 2);
    if (!(o.seg < 10)) return g;
    const h = g.toNonIndexed(); h.computeVertexNormals(); return h;                              // facettes planes : sinon un six pans serait éclairé comme un rond
  }), mat);
}
// Tôle ou plaque extrudée : contour [[x, y], …] (sens trigonométrique), épaisseur d centrée, biseau o.b, trous ronds o.holes [[x, y, r], …], découpes polygonales o.cuts [[[x, y], …], …].
// o.seg : nombre de pans des trous (14 par défaut ; 48 pour un alésage de centrage). o.plane : 'xy' (défaut, épaisseur le long de z), 'xz' (contour dans le plan vertical XZ, épaisseur le long de y), 'yz' (épaisseur le long de x).
function pxExt(pts, d, mat, o = {}) {
  return new THREE.Mesh(geo(`pe|${pts}|${d}|${o.b}|${o.holes || ''}|${o.plane || ''}|${o.seg || ''}|${o.cuts || ''}`, () => {
    const b = Math.max(0, Math.min(o.b ?? 0.8, d / 2 - 0.01)), sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    (o.holes || []).forEach(h => { const pa = new THREE.Path(); pa.absarc(h[0], h[1], h[2], 0, Math.PI * 2, true); sh.holes.push(pa); });
    (o.cuts || []).forEach(P => sh.holes.push(new THREE.Path(P.slice().reverse().map(p => new THREE.Vector2(p[0], p[1])))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: machineForte() ? 4 : 2, curveSegments: pans(o.seg || 14) });
    g.translate(0, 0, -(d - 2 * b) / 2);
    if (o.plane === 'xz') g.rotateX(Math.PI / 2); else if (o.plane === 'yz') { g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); }
    return g;
  }), mat);
}
// Contour d'un rectangle aux coins arrondis (centré), d'un disque
function pxRR(w, h, r, n = machineForte() ? 14 : 5) {
  const P = []; r = Math.min(r, w / 2, h / 2);
  [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]].forEach(([cx, cy, q]) => { for (let k = 0; k <= n; k++) { const a = (q + k / n) * Math.PI / 2; P.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } });
  return P;
}
const pxDisc = (r, n = pans(48)) => { const P = []; for (let k = 0; k < n; k++) P.push([r * Math.cos(k / n * Math.PI * 2), r * Math.sin(k / n * Math.PI * 2)]); return P; };
const pxBox = (lx, ly, lz, mat, x = 0, y = 0, z = 0, r = 1.2) => at(new THREE.Mesh(rboxGeo(lx, ly, lz, Math.min(r, 0.3 * Math.min(lx, ly, lz))), mat), x, y, z);
// Oriente un objet construit le long de +Z vers la direction d
const pxDir = (o, d) => { o.quaternion.setFromUnitVectors(V3(0, 0, 1), V3(d[0], d[1], d[2]).normalize()); return o; };
// Vis à tête cylindrique six pans creux (diamètre de tête 2 r), tête posée en p, sortant le long de d
function pxVis(r, p, d = [0, 0, 1], mat, holeMat) {
  const g = new THREE.Group(); g.add(...mailleVis(r, r * 1.1, mat || pxm('oxide'), holeMat || pxm('hole'), angleVis(...p)));
  return at(pxDir(g, d), p[0], p[1], p[2]);
}
// Raccord instantané (laiton nickelé, bague de couleur) en p, sortant le long de d, puis tuyau passant par pts
function pxRaccord(p, d, mat, o = {}) {
  const g = new THREE.Group(), r = o.r || 3;
  g.add(pxRev([[r * 0.8, 0], [r * 0.8, r * 0.7], [r * 1.25, r * 0.7], [r * 1.25, r * 1.6], [r, r * 1.6], [r, r * 2.6]], mat('tin'), { f: 0.15, seg: 6 }), pxRev([[r * 1.05, r * 2.6], [r * 1.05, r * 3.1]], mat(o.ring || 'pp'), { f: 0.1, seg: 20 }));
  return at(pxDir(g, d), p[0], p[1], p[2]);
}
const pxTuyau = (pts, r, mat) => tube(pts, r, mat, Math.max(16, pts.length * 8));
// Ombres portées et reçues sur tout un modèle (les matières transparentes n'en portent pas)
function pxOmbres(g) { g.traverse(m => { if (m.isMesh) { m.castShadow = !(m.material.transparent && m.material.opacity < 0.6) && !m.userData.plat && !/^tm\|lab-/.test(m.material.userData.px); m.receiveShadow = true; } }); return g; }
// Étiquette imprimée (canvas) : dessin fait une fois par clé
function pxTex(key, w, h, draw) {
  if (PX.tex[key]) return PX.tex[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.dessin = [w, h, draw]; return PX.tex[key] = t;
}
function pxTexMat(key, w, h, draw, o = {}) {
  const mk = 'tm|' + key; if (PX.mats[mk]) return PX.mats[mk];
  const m = new THREE.MeshStandardMaterial(Object.assign({ map: pxTex(key, w, h, draw), roughness: 0.5 }, o));
  m.userData.px = mk; return PX.mats[mk] = m;
}
const pxPlan = (w, h, mat, x, y, z) => at(new THREE.Mesh(geo(`pxpl|${w}|${h}`, () => new THREE.PlaneGeometry(w, h)), mat), x, y, z);
const pxCirc = (r, seg = 28) => geo(`pxc|${r}|${seg}`, () => new THREE.CircleGeometry(r, seg));

// ---------- Outils des robots ----------
// Repère de construction d'un outil : point piloté à l'origine, +Z vers la bride du robot, les doigts se ferment le long de X.
// Pince pneumatique parallèle du SCARA : corps extrudé d'aluminium anodisé, rainures φ 4 des capteurs, mors d'acier sur un rail à billes sous le corps, comme la série MHF2 de SMC ([SMC-MHF2]).
// DÉDUIT : cotes du corps (70 × 30 × 22), doigts et patins rapportés, passage de l'air et des fils par la bride puis par l'arbre creux du robot.
// H : face d'appui sur la bride. Rend { g, fingers } ; les doigts (groupes) se déplacent le long de X.
function pxGripper(live, M, H) {
  const mat = pxLive(live, M), g = new THREE.Group(), zt = H - 4, zb = zt - 22, D = 15, L = 35, zg = zb + 15.5, corps = new THREE.Group(), vis = (r, p, d) => pxVis(r, p, d, mat('oxide'), mat('hole'));
  const mir = R => R.concat(R.slice().reverse().filter(p => p[0] > 1e-6).map(p => [-p[0], p[1]])), sec = (pts, x, lx, m = 'alu', b = 0) => at(pxExt(pts, lx, mat(m), { plane: 'yz', b }), x, 0, 0);
  const flanc = r => { const R = [[0, zb], [D - 1.2, zb], [D - 0.35, zb + 0.35], [D, zb + 1.2]], a0 = Math.asin(0.72); if (r) for (let k = 0; k <= 12; k++) { const a = -a0 - k * (2 * Math.PI - 2 * a0) / 12; R.push([D - 1.4 + 2 * Math.cos(a), zg + 2 * Math.sin(a)]); }
    return mir(R.concat([[D, zt - 1.2], [D - 0.35, zt - 0.35], [D - 1.2, zt], [0, zt]])); };
  corps.add(at(pxRev([[22, 0], [22, 4]], mat('alu'), { f: 0.4, seg: 72 }), 0, 0, zt), sec(flanc(true), 0, 2 * L - 4));
  [[7, 18], [-7, 18], [7, -18], [-7, -18]].forEach(p => corps.add(vis(2.75, [...p, zt], [0, 0, -1])));                         // plaque d'adaptation : quatre vis M3 sous la bride
  [-1, 1].forEach(s => {                                                                                               // flasques des bouts, bouchons des cylindres tenus par un anneau d'arrêt
    corps.add(sec(flanc(false), s * (L - 1), 2, 'alu', 0.35), at(pxDir(pxRev([[8.4, 0], [8.4, 0.5], [7.5, 0.5], [7.5, 0.1], [6.9, 0.1], [6.9, 0.35]], mat('steelS'), { f: 0.08, seg: 48 }), [s, 0, 0]), s * L, 0, zb + 11));
    [[11.6, 4.2], [-11.6, 4.2], [11.6, 17.8], [-11.6, 17.8]].forEach(([y, z]) => corps.add(vis(1.9, [s * L, y, zb + z], [s, 0, 0])));
  });
  const xr = [[6, zb - 4], [6, zb - 2.9], [5.2, zb - 2.2], [5.2, zb - 1.6], [6, zb - 0.9], [6, zb]]; corps.add(sec(mir([[0, zb - 4], ...xr, [0, zb]]), 0, 2 * L, 'steelS', 0.25));          // rail à billes, ses vis
  [-28, 0, 28].forEach(x => corps.add(at(pxDir(new THREE.Mesh(pxCirc(2.6, 24), mat('hole')), [0, 0, -1]), x, 0, zb - 4.02)));
  if (live) {
    const lab = pxTexMat('lab-pince', 512, 80, (x, w, h) => { x.fillStyle = '#E4E6E8'; x.fillRect(0, 0, w, h); x.fillStyle = '#15171A'; x.textBaseline = 'middle'; x.font = 'bold 38px Arial, sans-serif'; x.fillText('ø16', 18, 42); x.font = '32px Arial, sans-serif'; x.fillText('0,15 – 0,7 MPa', 118, 42); x.fillText('S/N 1187', 368, 42); }, { roughness: 0.45 });
    const p = pxPlan(32, 5, lab, 0, -D - 0.04, zb + 7); p.rotation.x = Math.PI / 2; corps.add(p);
    [-1, 1].forEach(s => {
      const x = 14 * s, m = mat(s > 0 ? 'pu' : 'puN'), c = [[8.6, 0, 0], [5, 0.2, 0], [3, 2.6, 1.2], [2.6, 5.2, 4], [2.5, 5.2, 7], [2.4, 2.6, 9.6], [2.2, 0, 10.6]];
      corps.add(pxCoude([x, D, zb + 5], [0, 1, 0], [0, 0, 1], mat), pxTuyau([[x, 22.6, zb + 14], [x, 22.6, zb + 18], [0.97 * x, 21.8, zb + 21.6], [0.9 * x, 19.2, zb + 24.6], [0.82 * x, 15, zb + 25.6]], 2, m));      // ouverture et fermeture : coudes M5, tuyau φ 4
      corps.add(at(pxDir(pxRev([[2, -1], [3.1, -1], [3.1, 0.6], [2.7, 1.1], [2, 1.1]], mat('nbr'), { open: true, f: 0.2, seg: 24 }), [0.55 * s, 0.8, -0.3]), 0.87 * x, 17, zb + 25.2));                        // passe-fil de la bride
      corps.add(pxBox(22, 3, 2.7, mat('abs'), s * 19.6, D - 1.1, zg, 0.5), at(pxDir(new THREE.Mesh(pxCirc(0.7, 12), mat('steelS')), [0, 1, 0]), s * 28, D + 0.42, zg), pxTuyau(c.map(([u, v, w]) => [u * s, D - 1 + v, zg + w]), 1.3, mat('nbr')));      // capteurs de position (type D-M9) et leurs fils
    });
  }
  g.add(fi(pxFondre(corps), 'pince_corps'));
  const patte = [[-13, zb - 6.5], [13, zb - 6.5], [13, zb - 0.8], [6.4, zb - 0.8], [6.4, zb - 4.4], [-6.4, zb - 4.4], [-6.4, zb - 0.8], [-13, zb - 0.8]];                                                            // chariot du mors, à cheval sur le rail
  const fingers = [1, -1].map(s => {
    const f = new THREE.Group(), d = new THREE.Group(), sens = P => s > 0 ? P : P.map(p => [-p[0], p[1]]).reverse(), dent = [[-4.4, 26], [-4.4, 2]];
    d.add(sec(patte, s, 15, 'steelS', 0.35), at(pxExt(pxRR(16, 12, 1.5), 4, mat('steelS'), { plane: 'yz', b: 0.35, holes: [] }), s * 2.5, 0, zb - 12));                                                        // patte du mors, à l'extérieur du doigt
    d.add(at(pxExt(sens([[-4.4, 0], [-2.2, 0], [0.5, 5], [0.5, zb - 7], [-4.4, zb - 7]]), 20, mat('aluD'), { plane: 'xz', b: 0.45 }), 0, 0, 0));                                                                // doigt rapporté
    [-4.4, 4.4].forEach(y => d.add(vis(2.75, [s * 4.5, y, zb - 12], [s, 0, 0]))); [-6.4, 6.4].forEach(y => d.add(vis(1.7, [s * 0.45, y, 9], [s, 0, 0])));                                                         // deux vis M3 de la patte, deux du patin
    for (let z = 2; z < 26; z += 3) dent.push([-6.5, z + 0.35], [-6.5, z + 2.3], [-5.9, z + 2.65]);                       // patin rainuré tous les 3 mm
    f.add(fi(pxFondre(d), 'doigt'), fi(pxExt(sens(dent), 18, mat('nbr'), { plane: 'xz', b: 0 }), 'patin')); g.add(f); return f;
  });
  return { g, fingers };
}
// Pince parallèle extra-plate du 6 axes. Architecture de la série MHF2 de SMC (catalogue, p. 465 à 484 : [SMC-MHF2]) : deux pistons opposés de part et d'autre d'un rail,
// synchronisés par un pignon et deux crémaillères, orifices M5 sur un bout, rainures φ 4 des capteurs sur les flancs ; la MHF2-12D2 a la même course (48) et la même longueur
// de corps à 16 mm près (104). DÉDUIT : l'épaisseur du corps (11,3 au lieu de 19), imposée par les ateliers, où la pièce tenue monte à 30 mm au-dessus du point piloté ; les mors sont
// donc noyés dans une glissière en T au lieu de saillir, et les pistons (φ 8) écartés pour laisser passer les quatre vis M5 de la bride (ISO 9409-1, cercle de 31,5).
// P : { H : face d'appui sur la bride, bas : dessous du corps, ouv : ouverture }. Même repère et même rendu que pxGripper ; e : du centre d'un doigt à la face de son patin.
function pxPincePlate(live, M, P) {
  const mat = pxLive(live, M), g = new THREE.Group(), zt = P.H, zb = P.bas, W = 25, L = 60, xc = 18, zp = (zt + zb) / 2, e = 3.6;
  const mir = R => R.concat(R.slice().reverse().filter(p => p[0] > 1e-6).map(p => [-p[0], p[1]]));
  // demi-section du corps, du milieu du dessous au milieu du dessus : dedans (glissière en T, logement de la platine centrale ou rien), angles cassés, rainure de capteur
  const flanc = dedans => {
    const R = dedans.concat([[W - 1.2, zb], [W - 0.35, zb + 0.35], [W, zb + 1.2]]), zg = zt - 3.5, a0 = Math.asin(0.76);
    for (let k = 0; k <= 8; k++) { const a = -a0 - k * (2 * Math.PI - 2 * a0) / 8; R.push([W - 1.3 + 2 * Math.cos(a), zg + 2 * Math.sin(a)]); }
    return mir(R.concat([[W, zt - 0.8], [W - 0.8, zt], [0, zt]]));
  };
  const sec = (pts, x, lx, m = 'alu', b = 0) => at(pxExt(pts, lx, mat(m), { plane: 'yz', b }), x, 0, 0), vis = (r, p, d) => pxVis(r, p, d, mat('oxide'), mat('hole'));
  const corps = new THREE.Group(), glis = flanc([[0, zb + 7.3], [12.5, zb + 7.3], [12.5, zb + 2.2], [10, zb + 2.2], [10, zb]]);
  corps.add(sec(glis, (xc + L - 2) / 2, L - 2 - xc), sec(glis, -(xc + L - 2) / 2, L - 2 - xc), sec(flanc([[0, zb + 5], [20, zb + 5], [20, zb]]), 0, 2 * xc));
  const vb = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [i * 11.14, j * 11.14]);                          // vis de la bride, sur φ 31,5 à 45°
  corps.add(at(pxExt([[-xc, -20], [xc, -20], [xc, 20], [-xc, 20]], 5, mat('alu'), { b: 0, holes: vb.map(p => [...p, 4.75]), seg: 20 }), 0, 0, zb + 2.5));
  vb.forEach(p => corps.add(vis(4.2, [...p, zb + 4.98], [0, 0, -1])));
  corps.add(at(pxDir(pxRev([[6.6, 0], [6.6, 0.5]], mat('steelS'), { f: 0.25, seg: 32 }), [0, 0, -1]), 0, 0, zb));        // couvercle du pignon, deux trous d'ergot
  [-1, 1].forEach(s => corps.add(at(pxDir(new THREE.Mesh(pxCirc(0.8, 10), mat('hole')), [0, 0, -1]), 4.2 * s, 0, zb - 0.52)));
  [-1, 1].forEach(s => {                                                                                               // flasques des bouts, couvercles des pistons
    corps.add(sec(flanc([[0, zb]]), s * (L - 1), 2, 'alu', 0.3));
    [-19.5, 19.5].forEach(y => {
      corps.add(at(pxDir(pxRev([[4.3, 0], [4.3, 0.35]], mat('steelS'), { f: 0.1, seg: 28 }), [s, 0, 0]), s * L, y, zp), at(pxDir(new THREE.Mesh(pxCirc(1.9, 16), mat('hole')), [s, 0, 0]), s * (L + 0.37), y, zp));
      if (s < 0) corps.add(at(pxDir(pxRev([[2.6, 0], [2.6, 1.4]], mat('tin'), { f: 0.2, seg: 6 }), [s, 0, 0]), s * L, y, zp));                              // orifices inutilisés : bouchons
    });
    [-8, 8].forEach(y => corps.add(vis(1.9, [s * L, y, zp + 1.5], [s, 0, 0])));
  });
  if (live) {
    const lab = pxTexMat('lab-pince-plate', 384, 64, (x, w, h) => { x.fillStyle = '#E8EAEC'; x.fillRect(0, 0, w, h); x.fillStyle = '#15171A'; x.font = 'bold 30px Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText('ø8 × 44', 14, 34); x.font = '26px Arial, sans-serif'; x.fillText('0,15 – 0,7 MPa', 176, 34); }, { roughness: 0.45 });
    const p = pxPlan(27, 4.5, lab, 0, -W - 0.04, zb + 3.3); p.rotation.x = Math.PI / 2; corps.add(p);
    [-19.5, 19.5].forEach(y => corps.add(pxCoude([L, y, zp], [1, 0, 0], [0, 0, 1], mat)));                              // ouverture et fermeture : coudes instantanés M5, tuyau φ 4
  }
  g.add(fi(pxFondre(corps), 'pince_corps'));
  const T = mir([[0, zb + 0.35], [9.8, zb + 0.35], [9.8, zb + 2.4], [12.3, zb + 2.4], [12.3, zb + 7.1], [0, zb + 7.1]]);                                     // mors en T, dans sa glissière
  const lame = mir([[0, 0], ...Array.from({ length: 7 }, (_, k) => [9 + 3 * Math.sin(k * Math.PI / 12), 3 - 3 * Math.cos(k * Math.PI / 12)]), [12, zb - 4.2], [9.4, zb - 1.2], [9.4, zb + 5.6], [0, zb + 5.6]]);                         // doigt : lame de 4 mm, tenon dans le mors
  const fingers = [1, -1].map(s => {
    const f = new THREE.Group(), d = new THREE.Group(), dent = [[-2, 20], [-2, 2]];
    d.add(sec(T, s * 8.8, 13.6, 'steelS', 0.25), sec(lame, 0, 4, 'steelS', 0.45));
    [-5, 5].forEach(y => d.add(at(pxDir(new THREE.Mesh(pxCirc(1.9, 18), mat('oxide')), [0, 0, -1]), s * 9, y, zb + 0.33), at(pxDir(new THREE.Mesh(pxCirc(1, 6), mat('hole')), [0, 0, -1]), s * 9, y, zb + 0.31)));
    [-6.5, 6.5].forEach(y => d.add(vis(1.7, [s * 2, y, 11], [s, 0, 0])));                                                // vis du patin, par le dos
    for (let z = 2; z < 20; z += 3) dent.push([-e, z + 0.35], [-e, z + 2.3], [-e + 0.6, z + 2.65]);                          // patin rainuré tous les 3 mm
    const pat = pxExt(s > 0 ? dent : dent.map(p => [-p[0], p[1]]).reverse(), 21, mat('nbr'), { plane: 'xz', b: 0 });
    f.add(fi(pxFondre(d), 'doigt'), fi(pat, 'patin')); g.add(f); return f;
  });
  return { g, fingers, e, ports: [-19.5, 19.5].map(y => [L + 7.6, y, zp + 9.5]) };
}
// Coude instantané M5 (type KQ2L04-M5) en p, vissé le long de −d, sortie le long de u : embase six pans en laiton nickelé, corps en résine, bague de déverrouillage. Sortie du tuyau : 7,6 le long de d, 9,5 le long de u.
function pxCoude(p, d, u, mat) {
  const g = new THREE.Group(), c = d.map(v => v * 7.6), b = [[4.1, -4.1], [4.1, 7.2]];
  g.add(pxDir(pxRev([[4, 0], [4, 2.8], [3, 2.8], [3, 4]], mat('tin'), { f: 0.2, seg: 6 }), d), at(pxDir(pxRev([[3.7, 0], [3.7, 4]], mat('abs'), { f: 0.2, seg: 20 }), d), ...d.map(v => v * 3.6)));
  g.add(at(pxDir(pxRev(b, mat('abs'), { f: 0.7, seg: 22 }), u), ...c), at(pxDir(pxRev([[3.4, 7.2], [3.4, 8.6], [2.6, 9.2]], mat('absG'), { f: 0.2, seg: 20 }), u), ...c));
  return at(g, ...p);
}
// Réunit les maillages d'un groupe, un par matière : une pince passe de cinquante appels de dessin à une dizaine. Rend un groupe.
function pxFondre(g) {
  const parMat = new Map(), r = new THREE.Group(), inv = new THREE.Matrix4(); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
  g.traverse(m => {
    if (!m.isMesh) return;
    const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (!parMat.has(m.material)) parMat.set(m.material, []); parMat.get(m.material).push(q);
  });
  parMat.forEach((Q, mat) => {
    const o = new THREE.BufferGeometry();
    [['position', 3], ['normal', 3], ['uv', 2]].forEach(([k, d]) => {
      const A = new Float32Array(d * Q.reduce((n, q) => n + q.attributes.position.count, 0)); let i = 0;
      Q.forEach(q => { if (q.attributes[k]) A.set(q.attributes[k].array, i); i += d * q.attributes.position.count; });
      o.setAttribute(k, new THREE.BufferAttribute(A, d));
    });
    Q.forEach(q => q.dispose()); r.add(new THREE.Mesh(o, mat));
  });
  return r;
}
// Tuyau souple qu'on redessine quand le robot bouge : maj(points) replace ses n + 1 anneaux de s côtés le long des points donnés (n + 1 points, à intervalles égaux ou non)
function pxTuyauVif(n, r, mat, s = pans(16)) {
  const N = (n + 1) * (s + 1), pos = new Float32Array(3 * N), nor = new Float32Array(3 * N), ix = [], o = new THREE.BufferGeometry(), C = Array.from({ length: s + 1 }, (_, k) => [Math.cos(k / s * 2 * Math.PI), Math.sin(k / s * 2 * Math.PI)]);
  for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) { const a = i * (s + 1) + k, b = a + s + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); o.setIndex(ix);
  const m = new THREE.Mesh(o, mat), t = V3(), d = V3(), u = V3(1, 0, 0), v = V3(); m.frustumCulled = false;
  m.userData.maj = P => {
    for (let i = 0, j = 0; i <= n; i++) {
      // tangente au cercle qui passe par trois points voisins : juste aussi quand les points sont plus serrés d'un côté que de l'autre
      const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, n)], la = P[i].distanceTo(a), lb = P[i].distanceTo(b); t.set(0, 0, 0);
      if (la > 1e-6) t.addScaledVector(d.subVectors(P[i], a), 1 / (la * la)); if (lb > 1e-6) t.addScaledVector(d.subVectors(b, P[i]), 1 / (lb * lb)); t.normalize();
      if (!i && Math.abs(t.x) > 0.8) u.set(0, 1, 0); else if (!i) u.set(1, 0, 0);
      u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(t, u);                                                 // repère transporté le long du tuyau : il ne vrille pas
      for (let k = 0; k <= s; k++, j += 3) {
        const c = C[k][0], q = C[k][1], x = c * u.x + q * v.x, y = c * u.y + q * v.y, z = c * u.z + q * v.z;
        nor[j] = x; nor[j + 1] = y; nor[j + 2] = z; pos[j] = P[i].x + r * x; pos[j + 1] = P[i].y + r * y; pos[j + 2] = P[i].z + r * z;
      }
    }
    o.attributes.position.needsUpdate = o.attributes.normal.needsUpdate = true;
  };
  return m;
}
// Points d'un tracé (polyligne fine L) serrés dans les coudes et larges sur les droites, rangés dans P (déjà alloués) : l'écart entre deux points suit 1 / √courbure, ce qui
// donne partout la même flèche entre la corde et la courbe
function pxResserre(L, P) {
  const m = L.length - 1, S = pxResserre.S || (pxResserre.S = new Float64Array(4096)), K = pxResserre.K || (pxResserre.K = new Float64Array(4096)), n = P.length - 1;
  for (let i = 0; i <= m; i++) {                                                                                         // courbure au point i : angle entre deux segments, par millimètre
    const a = L[Math.max(i - 1, 0)], b = L[i], c = L[Math.min(i + 1, m)], la = b.distanceTo(a), lb = c.distanceTo(b); if (la < 1e-6 || lb < 1e-6) { K[i] = 0; continue; }
    const cs = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.z - a.z) * (c.z - b.z)) / (la * lb); K[i] = 2 * Math.acos(clamp(cs, -1, 1)) / (la + lb);
  }
  S[0] = 0; for (let i = 1; i <= m; i++) S[i] = S[i - 1] + L[i].distanceTo(L[i - 1]) * (0.03 + Math.sqrt(Math.max(K[i], K[i - 1])));
  for (let k = 0, i = 0; k <= n; k++) { const s = S[m] * k / n; while (i < m - 1 && S[i + 1] < s) i++; const w = S[i + 1] > S[i] ? clamp((s - S[i]) / (S[i + 1] - S[i]), 0, 1) : 0; P[k].lerpVectors(L[i], L[i + 1], w); }
  return P;
}
// Visseuse électrique en ligne (type Atlas Copco / Desoutter) : platine, moteur à ailettes, bague de couple, nez, porte-embout à ressort, embout six pans
function pxVisseuse(live, M, H) {
  const mat = pxLive(live, M), g = new THREE.Group();
  g.add(pxRev([[21, H - 4], [21, H]], mat('alu'), { f: 0.6 }));
  g.add(pxRev([[13.2, 24], [14, 25], [14, 29], [13, 29.4], [13, 30.6], [14, 31], [14, 34], [13, 34.4], [13, 35.6], [14, 36], [14, 39], [13, 39.4], [13, 40.6], [14, 41], [14, 52], [12, H - 4]], mat('aluD'), { f: 0.25 }));
  g.add(pxRev([[14.6, 21.2], [14.6, 24]], mat('paintO'), { f: 0.3 }));
  g.add(pxRev([[6.2, 9.5], [7, 11], [10, 15], [10.6, 21.2]], mat('steelS'), { f: 0.4 }));
  const rotor = new THREE.Group(); g.add(rotor); g.userData.rotor = rotor;                                   // ce qui tourne : porte-embout et embout
  rotor.add(pxRev([[3.4, 5.5], [4.6, 6.2], [4.6, 9.5]], mat('steel'), { f: 0.2, seg: 24 }), pxBox(1.4, 2.6, 2.8, mat('oxide'), 4.4, 0, 7.8, 0.3));   // plat d'entraînement : la rotation se voit
  rotor.add(at(new THREE.Mesh(geo('pxbit', () => { const p = [new THREE.Vector2(0, 0), new THREE.Vector2(0.9, 0), new THREE.Vector2(1.9, 1.6), new THREE.Vector2(1.9, 6), new THREE.Vector2(0, 6)]; const g = new THREE.LatheGeometry(p, 6).rotateX(Math.PI / 2).toNonIndexed(); g.computeVertexNormals(); return g; }), mat('oxide')), 0, 0, 0));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.add(pxVis(1.9, [15.5 * Math.cos(a), 15.5 * Math.sin(a), H - 4.2], [0, 0, -1], mat('oxide'), mat('hole'))); }
  if (live) {   // presse-étoupe et câble moteur, voyant d'état
    g.add(at(pxDir(pxRev([[4.2, 0], [4.2, 4], [3.2, 5], [3.2, 8]], mat('abs'), { f: 0.3, seg: 16 }), [0, 1, 0]), 0, 13.4, 47), pxTuyau([[0, 21, 47], [0, 27, 49], [0, 29, 58], [0, 24, H + 14]], 2.4, mat('puN')));
    g.add(at(pxRev([[14.3, 0], [14.3, 1.6]], pxLed('#3BE37A', 0.8), { f: 0.2, open: true }), 0, 0, 44));
  }
  return g;
}
// Torche MIG / MAG de robot, droite (le fil sort sur l'axe 6) : boîtier anti-collision, corps, col, isolant, buse cuivre, tube contact, fil, faisceau
function pxTorche(live, M, H) {
  const mat = pxLive(live, M), g = new THREE.Group();
  g.add(pxRev([[20.5, H - 7], [21.5, H - 6], [21.5, H]], mat('aluD'), { f: 0.5 }), pxRev([[19, H - 9], [19, H - 7]], mat('paintO'), { f: 0.3 }));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.add(pxVis(1.8, [16.5 * Math.cos(a), 16.5 * Math.sin(a), H - 7.2], [0, 0, -1], mat('oxide'), mat('hole'))); }
  g.add(pxRev([[10, H - 16], [13, H - 15], [13, H - 9]], mat('aluD'), { f: 0.6 }));
  g.add(pxRev([[6.4, 13], [6.4, H - 16]], mat('inox'), { f: 0.2, seg: 24 }));
  g.add(pxRev([[8.6, 11.5], [9, 12.2], [9, 15], [7, 16]], mat('abs'), { f: 0.3, seg: 28 }));
  g.add(pxRev([[4.3, 2.2], [5.5, 2.2], [8.5, 10], [8.5, 12], [7.6, 12], [7.6, 10], [4.3, 2.4]], mat('copper'), { f: 0.12, open: true, seg: 32 }));       // buse de gaz (creuse)
  g.add(pxRev([[1.2, 1.2], [2.1, 2.2], [2.1, 9]], mat('copper'), { f: 0.15, seg: 16 }), pxRev([[0.55, 0], [0.55, 1.4]], mat('steel'), { f: 0.05, seg: 8 }));  // tube contact, fil
  if (live) g.add(pxRev([[6.6, 0], [7.4, 1], [7.4, 9], [6.6, 10]], mat('abs'), { f: 0.3, seg: 20, ax: 'y' }).translateY(-22).translateZ(H - 12),
    pxTuyau([[0, -20, H - 12], [0, -36, H - 11], [0, -54, H - 2], [0, -68, H + 18], [0, -76, H + 44]], 5.2, mat('rubber')),                             // faisceau (gaz, fil, courant), raccord tournant ; la suite souple est dans l'atelier (pxFaisceau)
    at(pxDir(pxRev([[6.4, 0], [9.6, 3, 1], [9.6, 18, 1], [8.6, 20], [8.6, 26, 1]], mat('abs'), { f: 0.4, seg: 28 }), [0, -8, 26]), 0, -72, H + 31));
  return g;
}
// Soufflet de ventouse (1,5 pli) : lèvre en z0, hauteur 13 mm, rayon de lèvre r
// Soufflet écrasé de c mm : le haut reste fixe, la lèvre remonte
const pxEcrase = (m, z0) => c => { const k = 1 - c / SOUFFLET.h; m.scale.z = k; m.position.z = (z0 + SOUFFLET.h) * (1 - k); };
const pxSoufflet = (r, z0, mat) => pxRev([[r, z0], [r, z0 + 0.8], [r * 0.7, z0 + 2.6, 0.5], [r * 0.88, z0 + 5.2, 0.9], [r * 0.54, z0 + 7.6, 0.6], [r * 0.74, z0 + 9.8, 0.9], [r * 0.46, z0 + 11.8, 0.5], [r * 0.46, z0 + 13]], mat, { f: 0.3, seg: 36 });
// Bague et écrou six pans au-dessus du soufflet d'une ventouse (bas du soufflet à z0)
const pxEcrouVentouse = (r, z0, m) => [pxRev([[r, z0 + 13], [r, z0 + 15]], m, { f: 0.2, seg: 16 }), at(new THREE.Mesh(geo('pxnut6', () => hexGeo(5.6, 3)), m), 0, 0, z0 + 16.5)];
// Ventouse du Delta : soufflet silicone alimentaire (bleu, détectable), écrou, compensateur de niveau à ressort, bloc sous la plateforme ; lèvre à z = −len
function pxVentouseDelta(live, M, len) {
  const mat = pxLive(live, M), g = new THREE.Group(), z = -len;
  const sf = pxSoufflet(12.5, z, mat('sil')); g.add(sf); g.userData.ecrase = pxEcrase(sf, z);
  g.add(...pxEcrouVentouse(3.6, z, mat('tin')));
  g.add(pxRev([[2.8, z + 18], [2.8, -7]], mat('chrome'), { f: 0.1, seg: 16 }), at(ressort(4.3, len - 27, 5, 0.7, mat('steelS')), 0, 0, z + 18));
  g.add(pxRev([[7.5, -9], [8.5, -8], [8.5, -3.2], [6, -2.6]], mat('alu'), { f: 0.4, seg: 28 }));
  return g;
}
// Outils des bras plans : vanne de dépose de colle, seringue de pâte à braser, pistolet automatique de peinture, ventouse au bout de la tige du vérin
function pxOutilsPlans(live, M, zh, yh = 10) {
  const mat = pxLive(live, M), mk = () => new THREE.Group();
  // tuyau d'un raccord de côté au dessous du bras ; bras bas (3R) : une boucle en tire-bouchon, qui ne se croise pas (la place manque pour un coude simple au rayon du tuyau)
  const boucle = (y, z, yb) => { const [a, b, c, d] = y === 7 ? [25, 65, 30, 70] : [5, 55, 35, 74]; return courbeCable([0, y, z], [a, Math.sign(y) * b, 0], [0, yb, zh + 2], [c, 0, -d], 20); };
  const hose = (g, y, z, m) => { if (live) g.add(pxTuyau(zh < 100 ? boucle(y, z, yh) : [[0, y, z], [0, y + 6, z + 3], [0, y + 9, z + 22], [0, yh + 2, zh - 40], [0, yh, zh + 2]], 1.6, mat(m))); };
  const glue = mk();     // vanne à pointeau : aiguille inox, embase Luer, corps en aluminium, arrivée de colle
  glue.add(pxRev([[0.5, 0], [0.9, 0.6], [0.9, 9]], mat('steel'), { f: 0.05, seg: 10 }), pxRev([[2, 9], [3.3, 10.5], [3.3, 13.5], [2.6, 15]], mat('amber'), { f: 0.3, seg: 16 }),
    pxRev([[4.6, 15], [8, 17.5], [8, 31], [7, 32]], mat('alu'), { f: 0.5, seg: 32 }), pxRev([[8.3, 20], [8.3, 22]], mat('aluB'), { f: 0.2, seg: 32 }));
  if (live) glue.add(pxRaccord([0, 8, 26], [0, 1, 0], mat, { r: 2, ring: 'absG' })); hose(glue, 14, 26, 'puN');
  const paste = mk();    // seringue : aiguille conique, embase rose, corps ambré (protège la pâte des UV), piston, bride et adaptateur d'air
  paste.add(pxRev([[0.4, 0], [1.1, 7]], mat('steel'), { f: 0.05, seg: 10 }), pxRev([[1.8, 7], [3, 8.4], [3, 11], [2.2, 12.5]], mat('silR'), { f: 0.3, seg: 16 }),
    pxRev([[2.6, 12.5], [7, 15], [7, 33], [9.2, 33.4], [9.2, 34.6], [7, 35]], mat('amber'), { f: 0.3, seg: 32 }), pxRev([[2, 13.4], [6.2, 15.8], [6.2, 21.5]], mat('paste'), { f: 0.2, seg: 24 }),
    pxRev([[7.6, 35], [7.6, 39], [6.4, 40]], mat('pp'), { f: 0.4, seg: 28 }));
  hose(paste, 7, 38, 'pu');
  const spray = mk();    // pistolet automatique : buse de fluide, chapeau d'air à deux cornes, corps, raccords d'air et de peinture
  spray.add(pxRev([[0.8, 0], [1.6, 1.2], [1.6, 4]], mat('steel'), { f: 0.1, seg: 12 }), pxRev([[4.4, 2.5], [7.4, 4], [7.4, 9.5], [6.6, 10.4]], mat('brass'), { f: 0.3, seg: 32 }),
    pxBox(3, 2.6, 4.6, mat('brass'), 6, 0, 2.8, 0.5), pxBox(3, 2.6, 4.6, mat('brass'), -6, 0, 2.8, 0.5),
    pxRev([[6.2, 10.4], [8.6, 12], [8.6, 30], [7.4, 31.4]], mat('alu'), { f: 0.5, seg: 32 }), pxRev([[8.9, 14], [8.9, 16.4]], mat('aluR'), { f: 0.2, seg: 32 }));
  if (live) spray.add(pxRaccord([0, 8.6, 20], [0, 1, 0], mat, { r: 2, ring: 'pp' }), pxRaccord([0, -8.6, 24], [0, -1, 0], mat, { r: 2, ring: 'absG' }), pxTuyau(zh < 100 ? boucle(-14.6, 24, -10) : [[0, -14.6, 24], [0, -20, 27], [0, -21, 50], [0, -13, zh - 30], [0, -10, zh + 2]], 1.6, mat('puN')));
  hose(spray, 14.6, 20, 'pu');
  if (zh < 100) [[glue, 31.8], [paste, 39.8], [spray, 31.2]].forEach(([g, z]) => g.add(pxRev([[4, z], [4, zh + 2]], mat('steelS'), { f: 0.2, seg: 24 })));      // 3R : queue φ 8 serrée dans le porte-outil (DÉDUIT), sans quoi l'outil flottait sous le bras
  const cup = mk();      // ventouse à soufflet (nitrile noir) au bout de la tige chromée du vérin
  const sf = pxSoufflet(13, 0, mat('nbr')); cup.userData.ecrase = pxEcrase(sf, 0);
  cup.add(sf, ...pxEcrouVentouse(3.8, 0, mat('tin')),
    pxRev([[3.2, 18], [3.2, 46]], mat('chrome'), { f: 0.1, seg: 16 }));
  return { glue, paste, spray, cup };
}

// ---------- Pièces manipulées ----------
function pxLabelTube() {
  return pxTex('lab-tube', 256, 160, (x, w, h) => {
    x.fillStyle = '#FBFBF8'; x.fillRect(0, 0, w, h); x.fillStyle = '#2B6CB0'; x.fillRect(0, 0, w, 16);
    x.fillStyle = '#20242A'; x.font = 'bold 20px sans-serif'; x.fillText('LAB 24-0118', 10, 42); x.font = '14px sans-serif'; x.fillText('EDTA K2 · 4 mL', 10, 62);
    let u = 12, s = 7; while (u < w - 14) { s = (s * 37 + 11) % 97; const b = 1 + s % 4; if (s % 3) x.fillRect(u, 78, b, 62); u += b + 1 + s % 2; }
  });
}
// Tube de prélèvement sous vide : verre, sang et sérum, étiquette à code-barres, bouchon de sécurité de couleur avec son opercule
function pxTubeSang(o) {
  const g = new THREE.Group(), r = o.r, h = o.h, hc = 12, n = 8, arc = [];
  for (let k = 0; k <= n; k++) { const a = k / n * Math.PI / 2; arc.push([r * Math.sin(a), r - r * Math.cos(a), 0]); }
  const inner = (f, z0, z1, m) => { const P = []; if (z0 < r * f) for (let k = 0; k <= n; k++) { const a = k / n * Math.PI / 2; P.push([r * f * Math.sin(a), r - r * f * Math.cos(a) + (1 - f) * 0.2, 0]); } else P.push([r * f, z0, 0]); P.push([r * f, z1, 0]); return pxRev(P, m, { f: 0, seg: 24 }); };
  g.add(inner(0.86, 0, h * 0.42, pxm('blood')), inner(0.86, h * 0.42 + 0.2, h * 0.6, pxm('serum')));
  const lab = new THREE.Mesh(geo(`pxlab|${r}|${h}`, () => new THREE.CylinderGeometry(r + 0.12, r + 0.12, h * 0.42, 28, 1, true, 0.5, 4.3).rotateX(Math.PI / 2)), PX.mats['tm|lab-tube'] || (PX.mats['tm|lab-tube'] = Object.assign(new THREE.MeshStandardMaterial({ map: pxLabelTube(), roughness: 0.75, side: THREE.DoubleSide }), { userData: { px: 'tm|lab-tube' } })));
  g.add(at(lab, 0, 0, h * 0.2 + h * 0.21));
  const gl = pxRev(arc.concat([[r, h - hc + 3, 0]]), pxm('glass'), { f: 0, seg: 32 }); gl.renderOrder = 4; g.add(gl);
  const cm = pxc('absW', o.cap || '#D6409F');
  g.add(pxRev([[r + 0.5, h - hc], [r + 1.7, h - hc + 0.8], [r + 1.7, h - hc + 3.2], [r + 1.2, h - hc + 3.6], [r + 1.2, h - hc + 4.4], [r + 1.7, h - hc + 4.8], [r + 1.7, h - 4.5], [r + 0.9, h - 3.6], [r + 0.9, h], [r - 2.6, h], [r - 2.6, h - 1.6]], cm, { f: 0.3, seg: 32 }),
    pxRev([[r - 2.6, h - 1.9], [0.01, h - 2.4]], pxm('rubber'), { f: 0, seg: 20, open: true }));
  return g;
}
// Chocolat : bonbon moulé brillant, pied légèrement rentré, filets de décor
function pxChocolat(o) {
  const g = new THREE.Group(), r = o.r, h = o.h, c = (o.color || '').toUpperCase(), k = c === '#E9DCC4' ? 'chocB' : c === '#4A2418' ? 'chocN' : 'choc';
  const P = [[r * 0.9, 0], [r, 1.4, 1], [r, h * 0.42, 2.5], [r * 0.84, h * 0.8, 3], [r * 0.45, h * 0.975, 3], [0, h]];
  g.add(pxRev(P, pxm(k), { f: 1, seg: 40 }));
  const zAt = q => { for (let i = 2; i < P.length; i++) if (q >= P[i][0]) { const a = P[i - 1], b = P[i]; return b[1] + (a[1] - b[1]) * (q - b[0]) / Math.max(1e-6, a[0] - b[0]); } return h; };
  const dm = pxm(k === 'chocB' ? 'choc' : 'chocB');
  [-0.36, 0, 0.36].forEach((v, i) => { const pts = []; for (let t = -1; t <= 1.001; t += 0.125) { const x = t * r * 0.7, y = v * r + (i % 2 ? 1 : -1) * 0.9 * Math.sin(t * 5), q = Math.hypot(x, y); pts.push([x, y, Math.min(h, zAt(q)) - 0.15]); } g.add(tube(pts, 0.55, dm, 24)); });
  return g;
}
// Biscuit sec : contour festonné, bords biseautés, dessus imprimé (texture de l'atelier)
function pxBiscuit(o) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo(`pxbis|${o.sx}|${o.sy}|${o.h}`, () => {
    const pts = [], n = 6, a = o.sx / 2 - 1.2, b = o.sy / 2 - 1.2;
    const side = (x0, y0, x1, y1) => { for (let k = 0; k < n * 8; k++) { const t = k / (n * 8), s = 1.1 * Math.abs(Math.sin(t * n * Math.PI)), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); pts.push([x0 + dx * t + dy / L * s, y0 + dy * t - dx / L * s]); } };
    side(-a, -b, a, -b); side(a, -b, a, b); side(a, b, -a, b); side(-a, b, -a, -b);
    const e = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: o.h - 2.4, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelOffset: -1.2, bevelSegments: 3, curveSegments: 4 });
    e.translate(0, 0, 1.2); const p = e.attributes.position.array, uv = e.attributes.uv.array;
    for (let i = 0; i < uv.length / 2; i++) { uv[2 * i] = p[3 * i] / o.sx + 0.5; uv[2 * i + 1] = p[3 * i + 1] / o.sy + 0.5; }
    return e;
  }), wkMat('#FFFFFF', { map: wkTex(o.tex), r: 0.86 }));
  g.add(m); return g;
}
// Composant CMS (boîtier 2 bornes) : corps époxy, terminaisons étamées, marquage laser
function pxCMS(o) {
  const g = new THREE.Group(), tw = 3.6;
  g.add(pxBox(o.sx - 2 * tw + 0.6, o.sy - 0.6, o.h - 0.3, pxm('epoxy'), 0, 0, o.h / 2 - 0.15, 0.8));
  [-1, 1].forEach(s => g.add(pxBox(tw, o.sy, o.h, pxm('tin'), s * (o.sx / 2 - tw / 2), 0, o.h / 2, 0.7)));
  const mt = pxTexMat('lab-cms', 128, 64, (x, w, h) => { x.fillStyle = '#1C1E21'; x.fillRect(0, 0, w, h); x.fillStyle = '#C9CED4'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillText('4R7', w / 2, 44); x.fillRect(8, 8, 10, 48); }, { roughness: 0.6 });
  g.add(pxPlan(o.sx - 2 * tw - 2, o.sy - 3, mt, 0, 0, o.h - 0.25));
  return g;
}
// Barrette usinée (anodisée) : deux alésages, chanfreins
function pxBarrette(o) { const g = new THREE.Group(); g.add(at(pxExt(pxRR(o.sx, o.sy, 2.5), o.h, pxm('aluY'), { b: 1, holes: [[-o.sx * 0.33, 0, 3.6], [o.sx * 0.33, 0, 3.6]] }), 0, 0, o.h / 2)); return g; }
// Pastille tournée : alésage central, chanfreins, gorge
function pxPastille(o) { const g = new THREE.Group(), r = o.r, h = o.h; g.add(pxRev([[4, 0], [r, 0, 0.9], [r, h * 0.38, 0.2], [r - 0.7, h * 0.5, 0.2], [r, h * 0.62, 0.2], [r, h, 0.9], [4, h, 0.5], [4, 0, 0.5]], pxm('aluG'), { f: 0.5, open: true, seg: 48 })); return g; }
// Pièces du tour : lopin brut scié (bronze), pièce finie tournée (portées, gorge, chanfreins, centre)
function pxPieceTour(o) {
  const g = new THREE.Group(), r = o.r, h = o.h;
  if (o.kind === 'fini') {
    g.add(pxRev([[r - 1.2, 0], [r, 1.2, 0.2], [r, h * 0.52, 0.3], [r - 2.2, h * 0.52, 0.3], [r - 2.2, h * 0.58, 0.3], [r - 0.6, h * 0.58, 0.3], [r - 0.6, h * 0.76, 0.3], [r - 5, h * 0.8, 0.6], [r - 5, h - 1, 0.2], [r - 6, h]], pxm('steel'), { f: 0.4, seg: 48 }));
    g.add(at(new THREE.Mesh(pxCirc(2.2, 20), pxm('hole')), 0, 0, h + 0.03));
  } else g.add(pxRev([[r - 0.4, 0], [r, 0.4, 0.1], [r, h - 0.4, 0.1], [r - 0.4, h]], pxm('bronze'), { f: 0.2, seg: 48 }));
  return g;
}
// Presse : flan (tôle plane) et pièce emboutie (collerette plate, cuvette retournée au fond marqué), rondes comme l'empreinte
function pxTole(o) {
  const g = new THREE.Group(), r = o.r, h = o.h;
  if (o.kind === 'blank') g.add(pxRev([[r, 0], [r, h]], pxm('steelS'), { f: 0.3, seg: 64 }));
  else g.add(pxRev([[r, 0, 0.3], [r, 1.6, 0.4], [r - 6, 1.6, 1.4], [r - 7, h, 2.2]], pxm('steelS'), { f: 0.3, seg: 64 }), at(pxRev([[r - 12, 0], [r - 12, 0.3]], pxm('steel'), { f: 0.1, seg: 48 }), 0, 0, h - 0.05));
  return g;
}
// Étui (cosmétique, pharmacie) : carton couché, bandeau de couleur, étiquette
function pxEtui(o) {
  const g = new THREE.Group(), mt = pxTexMat('lab-etui', 128, 96, (x, w, h) => { x.fillStyle = '#F4F2EC'; x.fillRect(0, 0, w, h); x.fillStyle = '#1F4FB8'; x.fillRect(0, 0, w, 30); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.fillText('SÉRUM', 10, 22); x.fillStyle = '#3A3F46'; x.font = '13px sans-serif'; x.fillText('30 mL', 10, 52); for (let k = 0; k < 3; k++) x.fillRect(10, 62 + k * 9, 80 - k * 16, 3); }, { roughness: 0.55 });
  g.add(pxBox(o.sx, o.sy, o.h, pxc('carton', o.color), 0, 0, o.h / 2, 1), pxBox(o.sx + 0.3, o.sy + 0.3, o.h * 0.22, pxm('carton'), 0, 0, o.h * 0.6, 0.3));
  const p = pxPlan(o.sx * 0.72, o.h * 0.5, mt, 0, -o.sy / 2 - 0.2, o.h * 0.46); p.rotation.x = Math.PI / 2; g.add(p);
  const q = p.clone(); q.rotation.set(Math.PI / 2, Math.PI, 0); q.position.y = o.sy / 2 + 0.2; g.add(q);
  g.add(pxBox(o.sx - 3, 0.4, 0.3, pxm('hole'), 0, 0, o.h + 0.05, 0.1));
  return g;
}
// Modèle d'une pièce d'atelier, ou null (wkObjMesh garde alors son dessin)
function posteObj(o) {
  let g = null;
  if (o.cap) g = pxTubeSang(o); else if (o.dome) g = pxChocolat(o); else if (o.tex === 'biscuit' || o.tex === 'burnt') g = pxBiscuit(o); else if (o.leads) g = pxCMS(o);
  else if (o.label === 'une barrette') g = pxBarrette(o); else if (o.label === 'la pastille') g = pxPastille(o); else if (o.kind === 'fini' || o.kind === 'brut') g = pxPieceTour(o);
  else if (o.kind === 'part' || o.kind === 'blank') g = pxTole(o); else if (o.label === 'un bloc') g = pxEtui(o); else if (o.color === COL.carton) g = pxCarton(o.sx, o.sy, o.h);
  if (!g) return null;
  pxOmbres(g); g.matrixAutoUpdate = false; return g;
}

// ---------- Équipements des ateliers ----------
const POSTES = {};
const pxAdd = g => (m, sh) => { g.add(m); if (sh !== false) pxOmbres(m); else m.traverse(x => { if (x.isMesh) x.receiveShadow = true; }); return m; };

// Centrifugeuse de paillasse et portoir de tubes
POSTES.centri = function (c, g) {
  const A = pxAdd(g), [cx, cy] = ROTOR.c;
  // Portoir : deux joues, plaque de fond à cuvettes, plaque guide percée (polypropylène autoclavable)
  { const x0 = 195, x1 = 365, y0 = 175, y1 = 225, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, holes = TUBES_X.map(x => [x - xm, 0, 9.4]);
    A(at(pxExt(pxRR(x1 - x0 - 8, y1 - y0, 4), 5, pxm('pp'), { b: 0.8, holes }), xm, ym, 57.5));
    A(at(pxExt(pxRR(x1 - x0 - 8, y1 - y0, 4), 5, pxm('pp'), { b: 0.8, holes: TUBES_X.map(x => [x - xm, 0, 8.8]) }), xm, ym, 32.5));
    A(at(pxExt(pxRR(x1 - x0 - 8, y1 - y0, 4), 6, pxm('pp'), { b: 0.8 }), xm, ym, 27 - 0.02));
    [x0 + 3, x1 - 3].forEach(x => A(at(pxExt([[-25, 0], [25, 0], [25, 52], [19, 60], [-19, 60], [-25, 52]], 6, pxm('pom'), { plane: 'yz', b: 1, holes: [[0, 40, 6]] }), x, ym, 0)));
    TUBES_X.forEach((x, k) => A(at(pxRev([[8.4, 0], [8.4, 2.6]], pxm('hole'), { f: 0, open: true, seg: 24 }), x, ym, 30), false));
    c.tag(280, 240, 62, 'portoir'); }
  // Carrosserie : capot percé de la cuve (vrai trou), jupe, pieds, façade avec afficheur et touches, ouïes
  const x0 = 190, x1 = 410, y0 = -280, y1 = -60, W = x1 - x0, D = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, rc = 92;
  A(at(pxExt(pxRR(W, D, 14), 12, pxm('paint'), { b: 2.5, holes: [[cx - mx, cy - my, rc]] }), mx, my, 44));
  A(at(pxExt(pxRR(W - 3, D - 3, 13), 34, pxm('paint'), { b: 1 }), mx, my, 21));
  A(at(pxExt(pxRR(W - 10, D - 10, 10), 4, pxm('abs'), { b: 0.5 }), mx, my, 2.5));
  [[x0 + 22, y0 + 22], [x1 - 22, y0 + 22], [x0 + 22, y1 - 22], [x1 - 22, y1 - 22]].forEach(([x, y]) => A(at(pxRev([[9, 0], [10, 1], [10, 4]], pxm('rubber'), { f: 0.5 }), x, y, 0)));
  // Cuve en inox et joint de couvercle
  A(at(pxRev([[rc, 50], [rc, 12, 3], [24, 12]], pxm('inox'), { f: 1, open: true, seg: 64 }), cx, cy, 0), false);
  A(at(pxRev([[rc + 5, 49.6], [rc + 5, 51], [rc - 0.5, 51], [rc - 0.5, 49.6]], pxm('rubber'), { f: 0.4, open: true, seg: 64 }), cx, cy, 0));
  // Rotor à angle fixe : corps conique en aluminium, dessus percé de six alésages (vrais trous), fourreaux, moyeu et écrou moleté
  const holes = ROTOR.holes.map(h => [h[0] - cx, h[1] - cy, 11]);
  A(at(pxRev([[22, 14], [60, 17, 4], [78, 38, 6], [78, 63.5, 0.5]], pxm('aluS'), { f: 1, seg: 72 }), cx, cy, 0));
  A(at(pxExt(pxDisc(78, 72), 7, pxm('aluS'), { b: 1.2, holes }), cx, cy, 66.5));
  ROTOR.holes.forEach((h, k) => {
    A(at(pxRev([[11, 63.4], [11, 40]], pxm('steelS'), { f: 0, open: true, seg: 28 }), h[0], h[1], 0), false); A(at(new THREE.Mesh(pxCirc(11, 28), pxm('hole')), h[0], h[1], 40.05), false);
    A(at(pxRev([[11, 70.02], [11.2, 70.4], [12.6, 70.4], [12.8, 70.02]], pxm('steel'), { f: 0.1, open: true, seg: 28 }), h[0], h[1], 0), false);
    c.tag(cx + 64 * Math.cos(k * Math.PI / 3), cy + 64 * Math.sin(k * Math.PI / 3), 72, String(k + 1));
  });
  A(at(pxRev([[15, 70], [15, 73, 0.6], [12.5, 74.5], [12.5, 76, 0.8], [5, 76.6]], pxm('oxide'), { f: 0.4, seg: 24 }), cx, cy, 0));
  A(at(new THREE.Mesh(pxCirc(3.2, 6), pxm('hole')), cx, cy, 76.7), false);
  // Façade (côté −y, vers le pupitre) : bandeau sombre, afficheur, touches, voyant ; ouïes sur le flanc +x
  const fy = y0 - 0.2, disp = pxEcran('lab-centri', 256, 96, (x, w, h) => {
    x.fillStyle = '#06131A'; x.fillRect(0, 0, w, h); x.fillStyle = '#7FE3FF'; x.font = 'bold 44px monospace'; x.fillText('4000', 12, 50); x.font = '18px monospace'; x.fillText('rpm', 130, 50);
    x.fillText('05:00', 178, 34); x.fillText('20 °C', 178, 60); x.fillStyle = '#2B6F86'; x.fillRect(12, 70, 232, 3); x.fillStyle = '#7FE3FF'; x.fillRect(12, 70, 96, 3); x.font = '14px monospace'; x.fillText('ROTOR 6×15 mL · PRÊT', 12, 90);
  });
  A(pxBox(150, 2.4, 30, pxm('abs'), mx - 20, fy - 0.8, 24, 1.2));
  { const p = pxPlan(62, 23, disp, mx - 58, fy - 2.1, 24); p.rotation.x = Math.PI / 2; A(p, false); }
  [0, 1, 2, 3].forEach(k => A(at(pxDir(pxRev([[5, 0], [5, 1.6, 0.6], [4, 2.2]], pxm(k === 3 ? 'paintG' : 'absG'), { f: 0.3, seg: 24 }), [0, -1, 0]), mx - 10 + k * 15, fy - 2, 24)));
  A(at(pxDir(pxRev([[2.2, 0], [2.2, 1.2]], pxLed('#3BE37A', 1.2), { f: 0.3, seg: 16 }), [0, -1, 0]), mx + 44, fy - 2, 33));
  for (let k = 0; k < 9; k++) A(pxBox(1.6, 70, 1.6, pxm('hole'), x1 + 0.1, my, 10 + k * 3.4, 0.4), false);
  // Couvercle ouvert (charnières côté +x, loin du robot) : cadre peint, hublot en polycarbonate, vérin à gaz
  { const L = new THREE.Group(), lw = D - 8, lh = W - 18, cadre = pxRR(lw, lh, 14);
    const fr = pxExt(cadre, 9, pxm('paint'), { b: 2, holes: [[0, 0, Math.min(lw, lh) / 2 - 11]] }); L.add(fr);
    L.add(at(new THREE.Mesh(pxCirc(Math.min(lw, lh) / 2 - 10, 64), pxm('pcF')), 0, 0, 0));
    L.add(pxBox(60, 7, 10, pxm('abs'), 0, lh / 2 - 5, 7, 2));                                              // poignée
    // repère du couvercle : x le long de la charnière (y monde), y du bas vers le haut du couvercle, z la normale
    const inc = 24 * DEG; L.matrixAutoUpdate = false; L.matrix.makeBasis(V3(0, 1, 0), V3(Math.sin(inc), 0, Math.cos(inc)), V3(Math.cos(inc), 0, -Math.sin(inc))).setPosition(x1 - 10 + Math.sin(inc) * lh / 2, my, 56 + Math.cos(inc) * lh / 2);
    A(L);
    [-1, 1].forEach(s => A(pxBox(14, 22, 12, pxm('abs'), x1 - 9, my + s * (lw / 2 - 34), 53, 2)));
    A(pxTuyau([[x1 - 30, y1 - 9, 52], [x1 + 4, y1 - 9, 100]], 2.6, pxm('oxide'))); A(pxTuyau([[x1 + 4, y1 - 9, 100], [x1 + 22, y1 - 9, 126]], 1.5, pxm('chrome'))); }
  c.tag(mx, y0 - 14, 58, 'centrifugeuse');
};

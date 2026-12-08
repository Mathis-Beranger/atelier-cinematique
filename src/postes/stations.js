// ---------- Briques communes des postes (src/postes/stations.js) ----------
// pxExt avec découpes polygonales (o.cuts) en plus des trous ronds ; o.plane comme pxExt
function pxExtC(pts, d, mat, o = {}) {
  if (!o.cuts || !o.cuts.length) return pxExt(pts, d, mat, o);
  return new THREE.Mesh(geo(`pc|${pts}|${d}|${o.b}|${o.holes || ''}|${o.cuts}|${o.plane || ''}`, () => {
    const b = Math.max(0, Math.min(o.b ?? 0.8, d / 2 - 0.01)), sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    (o.holes || []).forEach(h => { const pa = new THREE.Path(); pa.absarc(h[0], h[1], h[2], 0, Math.PI * 2, true); sh.holes.push(pa); });
    o.cuts.forEach(P => sh.holes.push(new THREE.Path(P.slice().reverse().map(p => new THREE.Vector2(p[0], p[1])))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 14 });
    g.translate(0, 0, -(d - 2 * b) / 2);
    if (o.plane === 'xz') g.rotateX(Math.PI / 2);
    return g;
  }), mat);
}
// Plaque (coins arrondis) entre x0..x1, y0..y1, z0..z1 ; o.holes [[x, y, r]] et o.cuts [polygone] en coordonnées de l'atelier (vrais perçages)
function pxPl(b, mat, o = {}) {
  const [x0, x1, y0, y1, z0, z1] = b, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return at(pxExtC(pxRR(x1 - x0, y1 - y0, o.r ?? 3), z1 - z0, mat, { b: o.b ?? 0.8, holes: (o.holes || []).map(h => [h[0] - cx, h[1] - cy, h[2]]), cuts: (o.cuts || []).map(P => P.map(p => [p[0] - cx, p[1] - cy])) }), cx, cy, (z0 + z1) / 2);
}
// Rectangle tourné (centre, demi-longueur, demi-largeur, angle en degrés), coins arrondis
function pxRect(cx, cy, hl, hw, yaw = 0, r = 2) { const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG); return pxRR(2 * hl, 2 * hw, r, 3).map(p => [cx + c * p[0] - s * p[1], cy + s * p[0] + c * p[1]]); }
// Coordonnées de texture d'une plaque extrudée : la texture couvre sx × sy (une fois)
function pxUV(m, sx, sy) { const g = m.geometry; if (g.userData.uvm) return m; g.userData.uvm = true; const p = g.attributes.position.array, uv = g.attributes.uv.array; for (let i = 0; i < uv.length / 2; i++) { uv[2 * i] = p[3 * i] / sx + 0.5; uv[2 * i + 1] = p[3 * i + 1] / sy + 0.5; } g.attributes.uv.needsUpdate = true; return m; }
// Profilé d'aluminium à rainures entre deux points alignés sur un axe
function pxProfil(A, p, q, s = 30) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], ax = Math.abs(d[0]) > 1 ? 0 : Math.abs(d[1]) > 1 ? 1 : 2, L = Math.abs(d[ax]), dim = [s, s, s]; dim[ax] = L;
  const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  A(pxBox(dim[0], dim[1], dim[2], pxm('alu'), c[0], c[1], c[2], 1.5));
  [0, 1, 2].filter(a => a !== ax).forEach(a => [-1, 1].forEach(k => { const e = [s * 0.27, s * 0.27, s * 0.27]; e[ax] = L - 2; e[a] = 1; const o = c.slice(); o[a] += k * (s / 2 - 0.3); A(pxBox(e[0], e[1], e[2], pxm('hole'), o[0], o[1], o[2], 0.2), false); }));
}
// Pied réglable (patin, tige filetée, écrou)
function pxPied(A, x, y, z0, h = 26) { A(at(pxRev([[22, 0], [23, 1.5], [23, 6], [9, 9]], pxm('rubber'), { f: 0.8 }), x, y, z0)); A(at(pxRev([[6, 8], [6, h]], pxm('steelS'), { f: 0.2, seg: 16 }), x, y, z0)); A(at(new THREE.Mesh(geo('pxnutP', () => new THREE.CylinderGeometry(11, 11, 6, 6).rotateX(Math.PI / 2)), pxm('tin')), x, y, z0 + h - 5)); }
// Bac de manutention gerbable (type KLT) : parois nervurées, rebord, fond ; bord de 10 mm comme les surfaces de l'atelier
function pxBac(A, x0, x1, y0, y1, zTop, zFloor, k, z0 = 0) {
  const m = pxm(k), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, W = x1 - x0, D = y1 - y0;
  A(at(pxExtC(pxRR(W, D, 7), zTop - z0 - 3, m, { b: 0.8, cuts: [pxRR(W - 20, D - 20, 5, 3)] }), cx, cy, (z0 + zTop - 3) / 2));
  A(at(pxExtC(pxRR(W + 3, D + 3, 8), 3.6, m, { b: 1.2, cuts: [pxRR(W - 17, D - 17, 5, 3)] }), cx, cy, zTop - 1.8));
  A(at(pxExt(pxRR(W - 19, D - 19, 5, 3), Math.max(2, zFloor - z0), m, { b: 0.5 }), cx, cy, (z0 + zFloor) / 2), false);
  const zr0 = z0 + 3, zr1 = zTop - 6; if (zr1 - zr0 > 10) {
    for (let x = x0 + 14; x < x1 - 8; x += 22) [y0 - 0.6, y1 + 0.6].forEach(y => A(pxBox(2.4, 1.6, zr1 - zr0, m, x, y, (zr0 + zr1) / 2, 0.5), false));
    for (let y = y0 + 14; y < y1 - 8; y += 22) [x0 - 0.6, x1 + 0.6].forEach(x => A(pxBox(1.6, 2.4, zr1 - zr0, m, x, y, (zr0 + zr1) / 2, 0.5), false));
  }
}
// Modèle réel du pack de décor (outils/modeles/faire_decor.py), posé en (x, y, z) ; o.attente : dessin provisoire, masqué à l'arrivée du modèle
const PX_WAIT = [];
function pxModele(parent, nom, o = {}) {
  const g = new THREE.Group(); parent.add(g); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.z = (o.rz || 0) * DEG; if (o.s) g.scale.setScalar(o.s);
  const fill = () => { const M = typeof DECOR !== 'undefined' && DECOR.ok && DECOR.models && DECOR.models[nom]; if (!M) return false; M.parts.forEach(p => { const me = new THREE.Mesh(p.g, p.m); me.castShadow = me.receiveShadow = true; g.add(me); }); if (o.attente) o.attente.visible = false; return true; };
  if (!fill()) PX_WAIT.push(fill);
  return g;
}
function postesReady() { const L = PX_WAIT.splice(0); L.forEach(f => { if (!f()) PX_WAIT.push(f); }); }
// Groupe de dosage : cartouche sous pression dans son support, régulateur et manomètre, tuyau d'air
function pxDoseur(A, x, y, o = {}) {
  const r = o.r || 24, h = o.h || 130, body = o.body || 'pom';
  A(at(pxExt(pxRR(90, 70, 6), 8, pxm('aluD'), { b: 1 }), x + 10, y, 4)); A(at(pxRev([[7, 8], [7, h + 24]], pxm('inox'), { f: 0.3, seg: 16 }), x + 40, y, 0));
  A(at(pxExt(pxRR(62, 22, 4), 10, pxm('alu'), { b: 1, holes: [[-19, 0, r * 0.52]] }), x + 19, y, 26)); A(at(pxExt(pxRR(62, 22, 4), 10, pxm('alu'), { b: 1, holes: [[-19, 0, Math.min(r + 0.5, 10.5)]] }), x + 19, y + (r > 10 ? 0 : 0), h * 0.72));
  A(at(pxRev([[2.2, 12], [3.5, 16], [r * 0.5, 22], [r, 34, 3], [r, h, 0.6], [r + 1.5, h + 0.5], [r + 1.5, h + 3]], pxm(body), { f: 0.6, seg: 40 }), x, y, 0));
  A(at(pxRev([[r + 2.5, h + 3], [r + 2.5, h + 14], [8, h + 18], [8, h + 26]], pxm('aluB'), { f: 1, seg: 40 }), x, y, 0));
  A(pxRaccord([x, y, h + 26], [0, 0, 1], pxm, { r: 2.6, ring: 'absG' })); A(pxTuyau([[x, y, h + 32], [x + 4, y, h + 52], [x + 34, y + 4, h + 50], [x + 40, y + 12, h + 22]], 2, pxm('pu')));
  A(pxBox(26, 22, 30, pxm('abs'), x + 40, y + 22, h + 6, 3)); A(at(pxDir(pxRev([[11, 0], [11, 5], [9.5, 6]], pxm('tin'), { f: 0.4, seg: 28 }), [0, -1, 0]), x + 40, y + 11, h + 8));
  const gt = pxTex('lab-mano', 96, 96, (c) => { c.fillStyle = '#F6F6F2'; c.beginPath(); c.arc(48, 48, 46, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 2; for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.75 + 1.5 * k / 10); c.beginPath(); c.moveTo(48 + 36 * Math.cos(a), 48 + 36 * Math.sin(a)); c.lineTo(48 + 43 * Math.cos(a), 48 + 43 * Math.sin(a)); c.stroke(); } c.strokeStyle = '#C8262C'; c.lineWidth = 3; c.beginPath(); c.moveTo(48, 48); c.lineTo(70, 30); c.stroke(); c.fillStyle = '#222'; c.font = '12px sans-serif'; c.fillText('bar', 38, 76); });
  const gp = new THREE.Mesh(new THREE.CircleGeometry(9.4, 28), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.3 })); gp.rotation.x = Math.PI / 2; A(at(gp, x + 40, y + 4.9, h + 8), false);
}
// Barrière immatérielle : deux colonnes jaunes (émetteur, récepteur) face à face, fenêtre optique, voyants
function pxBarriere(A, pa, pb, h) {
  const leds = ['#F5A524', '#3BE37A'].map(c => pxLed(c, 1.1));                      // émetteur, récepteur
  [pa, pb].forEach((p, k) => { const s = k ? -1 : 1;
    A(pxBox(12, 14, h, pxm('paintY'), p[0], p[1], h / 2, 2.5)); A(pxBox(5, 1.2, h - 30, pxm('hole'), p[0], p[1] + s * 6.6, h / 2, 0.3), false);
    A(pxBox(16, 18, 6, pxm('abs'), p[0], p[1], 3, 1.5)); A(pxBox(13, 15, 5, pxm('abs'), p[0], p[1], h + 1, 1.5));
    A(pxBox(0.8, 3, 3, leds[k], p[0] - 6.2, p[1], h - 10, 0.3), false); });
  return leds[1];
}
// Écran d'un pupitre de machine (texture émissive)
function pxEcran(key, w, h, draw) { const t = pxTex(key, w, h, draw), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 }); m.emissive = col('#FFFFFF'); m.emissiveMap = t; m.emissiveIntensity = 0.6; return m; }
// Plan vertical tourné vers −y (façade) ou −x
function pxFace(w, h, mat, x, y, z, vers = 'y') { const p = pxPlan(w, h, mat, x, y, z); if (vers === 'y') p.rotation.x = Math.PI / 2; else p.rotation.set(Math.PI / 2, -Math.PI / 2, 0); return p; }

// ---------- Bras plan 2R ----------
POSTES.colle = function (c, g) {
  const A = pxAdd(g);
  // Coque arrière en ABS dans son posage (plaque, quatre pions de centrage), plan de joint au niveau de la feuille
  A(pxPl([132, 318, -78, 98, 0, 1.2], pxm('aluD'), { r: 8, b: 0.3 }));
  A(pxPl([140, 310, -70, 90, 1.2, 1.9], pxm('abs'), { r: 12, b: 0.3 })); A(pxPl([160, 290, -50, 70, 1.9, 2.2], pxm('absG'), { r: 8, b: 0.1, holes: [[178, -32, 5], [272, -32, 5], [178, 52, 5], [272, 52, 5], [225, 10, 16]] }), false);
  [[136, -74], [314, -74], [136, 94], [314, 94]].forEach(([x, y]) => A(at(pxRev([[3.6, 1.2], [3.6, 5.2, 1], [2.4, 6.4]], pxm('steel'), { f: 0.3, seg: 16 }), x, y, 0)));
  pxDoseur(A, -130, -340); c.tag(-130, -300, 140, 'cartouche de colle');
  c.outline(GLUE_C, 0.8); GLUE_C.forEach((p, k) => c.tag(p[0] + (k === 1 || k === 2 ? 18 : -18), p[1] + (k >= 2 ? 16 : -16), 2, `coin ${k + 1}`));
};
POSTES.presse = function (c, g) {
  const A = pxAdd(g), col4 = PRESS.c.concat(PRESS.r).map(r => [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2]);
  // Table de presse, matrice et ses pions, quatre colonnes rectifiées, sommier, vérin hydraulique
  A(pxPl([240, 420, -60, 170, 0, 8], pxm('cast'), { r: 6, b: 1 }));
  A(pxPl([250, 330, -10, 90, 8, 12], pxm('steelS'), { r: 2, b: 0.5 })); A(pxPl([258, 322, 18, 62, 12, 12.2], pxm('steel'), { r: 3, b: 0.05 }), false);
  [[256, -4], [324, 84]].forEach(([x, y]) => A(at(pxRev([[3, 12], [3, 20, 1]], pxm('chrome'), { f: 0.3, seg: 16 }), x, y, 0)));
  col4.forEach(([x, y]) => { A(at(pxRev([[16, 8], [16, 372]], pxm('chrome'), { f: 0.2, seg: 32 }), x, y, 0));
    A(at(pxRev([[20, 8], [20, 22, 1.5], [17, 24]], pxm('oxide'), { f: 0.6, seg: 6 }), x, y, 0)); A(at(pxRev([[17, 354], [20, 356, 1.5], [20, 372]], pxm('oxide'), { f: 0.6, seg: 6 }), x, y, 0));
    A(at(pxRev([[20, 410], [20, 422, 1.5], [10, 424], [10, 430]], pxm('oxide'), { f: 0.6, seg: 6 }), x, y, 0)); });
  A(pxPl([240, 420, -60, 170, 372, 410], pxm('paintB'), { r: 8, b: 2.5 }));
  { const pl = new THREE.MeshStandardMaterial({ map: pxTex('lab-presse', 256, 64, (x, w, h) => { x.fillStyle = '#E9EBEE'; x.fillRect(0, 0, w, h); x.fillStyle = '#1E2126'; x.font = 'bold 30px sans-serif'; x.fillText('PH 40', 10, 40); x.font = '14px sans-serif'; x.fillText('400 kN · course 220 mm', 106, 28); x.fillText('n° 24-0731', 106, 48); }), roughness: 0.45, metalness: 0.3 });
    A(pxFace(70, 17, pl, 239.6, 55, 391, 'x'), false); }
  A(at(pxRev([[40, 410], [40, 414, 1], [34, 416], [34, 462, 2], [26, 468], [26, 474]], pxm('paintD'), { f: 1, seg: 40 }), 330, 52, 0));
  A(pxRaccord([330, 86, 430], [0, 1, 0], pxm, { r: 3.4, ring: 'tin' })); A(pxRaccord([330, 86, 452], [0, 1, 0], pxm, { r: 3.4, ring: 'tin' }));
  A(pxTuyau([[330, 97, 430], [334, 112, 426], [350, 150, 410], [392, 178, 380], [398, 186, 200], [398, 190, 20]], 3.4, pxm('rubber'))); A(pxTuyau([[330, 97, 452], [326, 116, 452], [316, 160, 430], [272, 180, 390], [266, 186, 200], [266, 190, 20]], 3.4, pxm('rubber')));
  // Coulisseau (mobile) : plateau, poinçon ; tige du vérin
  const ram = new THREE.Group(); g.add(ram);
  ram.add(pxBox(164, 128, 26, pxm('cast'), 330, 52.5, 259, 3), pxBox(72, 92, 14, pxm('steel'), 290, 40, 239, 2));
  [[262, 0], [398, 0], [262, 105], [398, 105]].forEach(([x, y]) => ram.add(pxVis(4, [x, y, 272], [0, 0, 1])));
  pxOmbres(ram);
  const rod = at(cyl('z', 13, 1, pxm('chrome'), { f: 0.3 }), 330, 52, 272); rod.scale.z = 138; rod.castShadow = true; g.add(rod);
  g.userData.press = { ram, rod, top: 272, travel: 218, u: 0, ph: 0, t: 0, key: null };
  g.userData.rideau = pxBarriere(A, [231, -73], [231, 183], 200); c.seg([231, -68, 150], [231, 178, 150]);
  // Magasin de flans : semelle, quatre guides ; bac de sortie
  A(pxPl([80, 160, 230, 290, 0, 20], pxm('aluD'), { r: 4, b: 1 })); [[84, 234], [156, 234], [84, 286], [156, 286]].forEach(([x, y]) => A(at(pxRev([[2.4, 20], [2.4, 40, 1]], pxm('chrome'), { f: 0.3, seg: 12 }), x, y, 0)));
  c.tag(120, 302, 22, 'flans'); pxBac(A, 0, 120, -310, -190, 14, 3, 'paintG'); c.tag(60, -322, 16, 'sortie'); c.tag(330, 178, 424, 'presse');
};
POSTES.pate = function (c, g) {
  const A = pxAdd(g);
  // Carte : époxy percé aux quatre coins, plots dorés, composants déjà en place hors des trajets, sur deux rails de posage
  A(pxUV(pxPl([140, 320, -90, 90, 0, 1.6], wkMat('#FFFFFF', { map: wkTex('pcb'), r: 0.5 }), { r: 4, b: 0.15, holes: [[150, -80, 3.2], [310, -80, 3.2], [150, 80, 3.2], [310, 80, 3.2]] }), 180, 180));
  PADS.forEach(p => A(pxBox(14, 14, 0.7, pxm('gold'), p[0], p[1], 1.85, 0.3), false));
  [[150, -80], [310, -80], [150, 80], [310, 80]].forEach(([x, y]) => A(at(pxRev([[5.2, 1.6], [5.2, 1.75], [3.2, 1.75], [3.2, 1.6]], pxm('tin'), { f: 0, open: true, seg: 20 }), x, y, 0), false));
  A(pxBox(16, 16, 2.2, pxm('epoxy'), 305, 0, 2.7, 0.5)); for (let k = 0; k < 6; k++) [-1, 1].forEach(s => { A(pxBox(1, 2.4, 0.6, pxm('tin'), 299 + k * 2.4, s * 9, 1.9, 0.1), false); A(pxBox(2.4, 1, 0.6, pxm('tin'), 305 + s * 9, -6 + k * 2.4, 1.9, 0.1), false); });
  [[150, -30], [150, 30], [305, -40], [305, 40]].forEach(([x, y], k) => A(pxBox(k < 2 ? 5 : 3, k < 2 ? 3 : 5, 2, pxm(k % 2 ? 'tin' : 'bronze'), x, y, 2.6, 0.5)));
  A(pxBox(70, 8, 5, pxm('absW'), 230, 82, 4.1, 0.8)); for (let k = 0; k < 12; k++) A(pxBox(1.2, 1.2, 4, pxm('gold'), 199 + k * 5.6, 82, 6, 0.2), false);
  [-96, 96].forEach(y => { A(pxBox(196, 8, 5, pxm('alu'), 230, y, 2.5, 1)); [150, 310].forEach(x => A(pxVis(2.2, [x, y, 5], [0, 0, 1]))); });
  pxDoseur(A, -130, -340, { r: 14, h: 96, body: 'amber' }); c.tag(-130, -300, 130, 'seringue de pâte'); c.tag(230, 0, 3, 'circuit imprimé');
};

// ---------- Bras plan 3R ----------
POSTES.montage = function (c, g) {
  const A = pxAdd(g), S = this.slots;
  // Râtelier : plaque en POM ; montage : semelle, plaque d'aluminium aux trois logements fraisés (vraies poches), pions et vis
  A(pxPl([-130, 150, 215, 295, 0, 2], pxm('aluD'), { r: 5, b: 0.4 })); A(pxPl([-130, 150, 215, 295, 2, 5], pxm('pom'), { r: 5, b: 0.6 }));
  [[-122, 223], [142, 223], [-122, 287], [142, 287]].forEach(([x, y]) => A(pxVis(2.6, [x, y, 5], [0, 0, 1])));
  A(pxPl([140, 350, -260, 130, 0, 4], pxm('aluD'), { r: 6, b: 0.5 }));
  A(pxPl([140, 350, -260, 130, 4, 10], pxm('alu'), { r: 6, b: 0.8, cuts: S.map(s => pxRect(s[0], s[1], 39, 15, s[2], 3)), holes: [[152, -248, 3.4], [338, -248, 3.4], [152, 118, 3.4], [338, 118, 3.4]] }));
  [[152, -248], [338, -248], [152, 118], [338, 118]].forEach(([x, y]) => A(pxVis(3.2, [x, y, 6.6], [0, 0, 1])));
  S.forEach(s => { const cs = Math.cos(s[2] * DEG), sn = Math.sin(s[2] * DEG);
    [[-1, 1], [1, -1]].forEach(([a, b]) => A(at(pxRev([[2.6, 10], [2.6, 13.5, 0.8]], pxm('steel'), { f: 0.3, seg: 14 }), s[0] + cs * a * 47 - sn * b * 12, s[1] + sn * a * 47 + cs * b * 12, 0)));
    c.tag(s[0], s[1], 12, `${s[3]} · ${frInt(s[2])}°`); });
};
POSTES.poteau = function (c, g) {
  const A = pxAdd(g);
  // Poteau de charpente (profilé en H galvanisé) sur sa platine, protection d'angle jaune et noire ; bac de sortie
  const H = [[-20, -20], [20, -20], [20, -14], [3, -14], [3, 14], [20, 14], [20, 20], [-20, 20], [-20, 14], [-3, 14], [-3, -14], [-20, -14]];
  A(at(pxExt(H, 236, pxm('steelS'), { b: 0.8 }), 250, 20, 122)); A(pxPl([218, 282, -12, 52, 0, 4], pxm('steelS'), { r: 3, b: 0.6 }));
  [[225, -5], [275, -5], [225, 45], [275, 45]].forEach(([x, y]) => { A(at(new THREE.Mesh(geo('pxnutA', () => new THREE.CylinderGeometry(4.6, 4.6, 4, 6).rotateX(Math.PI / 2)), pxm('tin')), x, y, 6)); A(at(pxRev([[2.2, 4], [2.2, 11]], pxm('tin'), { f: 0.3, seg: 10 }), x, y, 0)); });
  const tx = pxTex('lab-chevron', 128, 128, (x, w, h) => { x.fillStyle = '#EDB200'; x.fillRect(0, 0, w, h); x.fillStyle = '#1B1D20'; for (let k = -4; k < 8; k++) { x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32 + 16, 0); x.lineTo(k * 32 + 16 + h, h); x.lineTo(k * 32 + h, h); x.fill(); } });
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(0.03, 0.03);
  A(at(pxExtC(pxRR(48, 48, 5), 70, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.6 }), { b: 1, cuts: [pxRR(41, 41, 3, 2)] }), 250, 20, 40)); c.tag(250, 20, 250, 'poteau');
  pxBac(A, 0, 120, -310, -190, 14, 3, 'paintG');
};
POSTES.peinture = function (c, g) {
  const A = pxAdd(g), [x0, x1, y0, y1] = PAINT;
  // Capot en apprêt sur son support : tôle aux bords arrondis, deux tubes porteurs sur patins, quatre plots magnétiques
  A(pxPl([x0, x1, y0, y1, 0.6, 4], pxc('paint', '#8FA3B8'), { r: 10, b: 1.4 }));
  [y0 - 14, y1 + 14].forEach(y => { A(at(pxRev([[4, 0], [4, x1 - x0 + 30]], pxm('inox'), { f: 0.8, seg: 16, ax: 'x' }), x0 - 15, y, 4)); [x0 - 8, x1 + 8].forEach(x => A(at(pxRev([[7, 0], [8, 1], [8, 2.4]], pxm('rubber'), { f: 0.4, seg: 20 }), x, y, 0))); });
  [[x0 + 14, y0 - 6], [x1 - 14, y0 - 6], [x0 + 14, y1 + 6], [x1 - 14, y1 + 6]].forEach(([x, y]) => A(at(pxRev([[5, 0], [5, 4.6, 0.8], [3, 5.2]], pxm('paintR'), { f: 0.4, seg: 20 }), x, y, 0)));
  c.outline([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 4); c.tag(270, y1 + 26, 6, 'capot');
};

// ---------- SCARA ----------
POSTES.vissage = function (c, g) {
  const A = pxAdd(g);
  // Gabarit (plaque anodisée, pions), carter en fonte d'aluminium nervuré, couvercle usiné à quatre bossages, palier central, quatre vis engagées
  A(pxPl([210, 390, -290, -110, 0, 20], pxm('aluD'), { r: 6, b: 1.5 }));
  A(pxPl([240, 360, -260, -140, 20, 38], pxm('aluS'), { r: 10, b: 1.5 }));
  for (let k = 0; k < 7; k++) { [239.2, 360.8].forEach(x => A(pxBox(2.4, 5, 15, pxm('aluS'), x, -250 + k * 16.6, 29, 0.6), false)); [-260.8, -139.2].forEach(y => A(pxBox(5, 2.4, 15, pxm('aluS'), 250 + k * 16.6, y, 29, 0.6), false)); }
  A(pxPl([240, 360, -260, -140, 38, 44], pxm('alu'), { r: 10, b: 1, holes: SCREWS.map(p => [p[0], p[1], 3]) }));
  SCREWS.forEach(p => { A(at(pxRev([[8.5, 44], [8.5, 44.3, 0.2], [3.1, 44.3], [3.1, 44]], pxm('alu'), { f: 0.1, open: true, seg: 24 }), p[0], p[1], 0), false);
    A(at(pxRev([[2.6, 40], [2.6, 50], [5.4, 50], [5.4, 55.98, 0.8]], pxm('oxide'), { f: 0.15, seg: 20 }), p[0], p[1], 0)); A(at(new THREE.Mesh(geo('pxhexS', () => new THREE.CircleGeometry(2.8, 6)), pxm('hole')), p[0], p[1], 56.12), false); });
  A(at(pxRev([[30, 44], [30, 52, 1.5], [24, 54], [24, 96, 1], [27, 97], [27, 106, 1.5], [9, 107.5], [9, 110, 0.8]], pxm('aluS'), { f: 0.6, seg: 48 }), 300, -200, 0));
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.5; A(pxVis(2.2, [300 + 27 * Math.cos(a), -200 + 27 * Math.sin(a), 52.6], [0, 0, 1])); }
  [[222, -272], [378, -272], [222, -128], [378, -128]].forEach(([x, y]) => A(at(pxRev([[6, 20], [6, 31, 1], [4.4, 34]], pxm('steel'), { f: 0.4, seg: 20 }), x, y, 0)));
  SCREWS.forEach((p, k) => c.tag(p[0] + (k === 1 || k === 2 ? 24 : -24), p[1] + (k < 2 ? 20 : -20), 46, String(k + 1)));
  // Distributeur de vis : carter, rail vibrant et ses vis, voyant, étiquette
  A(pxPl([420, 480, -60, 20, 0, 84], pxm('paintB'), { r: 5, b: 1.5 })); A(pxPl([424, 476, -56, 16, 84, 90], pxm('abs'), { r: 4, b: 1 }));
  A(pxPl([430, 470, -50, 10, 90, 96], pxm('steelS'), { r: 2, b: 0.5, cuts: [pxRect(450, -20, 3, 26, 0, 1)] })); A(pxBox(5, 50, 1, pxm('hole'), 450, -20, 92, 0.2), false);
  for (let k = 0; k < 6; k++) A(at(pxRev([[2.8, 0], [2.8, 2.4, 0.5]], pxm('oxide'), { f: 0.3, seg: 12 }), 450, -42 + k * 8.5, 95.4));
  A(at(pxDir(pxRev([[4, 0], [4, 1.6]], pxLed('#3BE37A', 1.1), { f: 0.4, seg: 16 }), [-1, 0, 0]), 419.8, -40, 66)); A(pxBox(1, 26, 12, pxm('absW'), 419.6, -8, 62, 0.4), false);
  c.tag(450, -20, 104, 'distributeur de vis');
};
POSTES.etui = function (c, g) {
  const A = pxAdd(g);
  c.belt(-60, 420, -345, -255, 60);
  // Plateau thermoformé (trois alvéoles : vraies poches) sur un petit châssis en profilés
  [[288, 103], [412, 103], [288, 157], [412, 157]].forEach(([x, y]) => pxProfil(A, [x, y, 0], [x, y, 37], 14));
  A(pxPl([280, 420, 95, 165, 37, 43], pxm('alu'), { r: 3, b: 0.8 }));
  A(pxPl([280, 420, 95, 165, 43, 45], pxm('absW'), { r: 5, b: 0.3 }));
  A(pxPl([280, 420, 95, 165, 45, 49], pxm('absW'), { r: 5, b: 0.9, cuts: this.cells.map(x => pxRect(x, 130, 24, 14, 90, 3)) }));
  c.tag(350, 180, 52, 'plateau');
};

// ---------- 6 axes ----------
// Tour CN à banc incliné : bâti, tôlerie (les boîtes de collision), vitres, porte coulissante, broche et mandrin à trois mors, tourelle, pupitre
POSTES.tour = function (c, g) {
  const A = pxAdd(g), G = pxm('pc'), S = pxm('paint'), F = pxm('paintD');
  c.table(130, 470, -380, -220, 250, COL.plate); c.mark(240, -300, 250, 24, 24, true); c.tag(240, -300, 252, 'sortie');
  // Bâti : socle, bac à copeaux et son tiroir, pieds de mise à niveau
  A(pxPl([-170, 170, 320, 640, 14, 150], F, { r: 8, b: 2 })); [[-150, 340], [150, 340], [-150, 620], [150, 620]].forEach(([x, y]) => pxPied(A, x, y, 0, 18));
  A(pxBox(180, 3, 60, pxm('cast'), 0, 319, 60, 2)); A(pxBox(70, 6, 8, pxm('alu'), 0, 316, 78, 2));
  A(pxPl([-130, 130, 350, 570, 150, 156], pxm('inox'), { r: 2, b: 0.5 }));
  // Tôlerie : fond, flanc gauche, façade ; flanc droit et toit vitrés dans leur cadre
  const pan = (b, m, sh) => A(pxBox(b[1] - b[0], b[3] - b[2], b[5] - b[4], m, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, 2), sh);
  pan([-150, 150, 570, 600, 150, 540], S); pan([-150, -130, 330, 600, 150, 540], S); pan([-150, -90, 330, 350, 150, 540], S); pan([90, 150, 330, 350, 150, 540], S);
  pan([-90, 90, 330, 350, 500, 540], S); pan([-90, 90, 330, 350, 150, 200], S);
  pan([132, 148, 366, 568, 192, 506], G, false).renderOrder = 2; pan([-128, 128, 352, 568, 524, 536], G, false).renderOrder = 2;
  pan([130, 150, 350, 366, 150, 540], S); pan([130, 150, 568, 600, 150, 540], S); pan([130, 150, 350, 600, 150, 192], S); pan([130, 150, 350, 600, 506, 540], S);
  pan([-150, 150, 330, 352, 520, 540], S); pan([-150, 150, 568, 600, 520, 540], S); pan([-150, -128, 330, 600, 520, 540], S); pan([128, 150, 330, 600, 520, 540], S);
  A(pxBox(340, 40, 460, S, 0, 620, 380, 4)); A(pxBox(300, 8, 34, pxm('paintB'), 0, 327, 520, 2));
  { const lg = new THREE.MeshStandardMaterial({ map: pxTex('lab-tour', 256, 48, (x, w, h) => { x.fillStyle = '#2468A8'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText('TC 200', 10, 34); x.font = '14px sans-serif'; x.fillText('tour CN · banc incliné', 116, 30); }), roughness: 0.45 });
    A(pxFace(150, 28, lg, -60, 322.8, 520), false); }
  A(pxBox(500, 6, 8, pxm('steelS'), -95, 322, 517, 1)); A(pxBox(500, 6, 6, pxm('steelS'), -95, 322, 183, 1));                   // rails de la porte
  // Porte coulissante (ouverte à gauche au départ) : cadre de tôle, vitre, poignée
  const door = new THREE.Group(), spin = at(new THREE.Group(), 0, 0, 330); g.add(door, spin);
  door.add(at(pxExtC(pxRR(188, 326, 6), 12, S, { plane: 'xz', b: 1.5, cuts: [pxRR(132, 200, 8, 3).map(p => [p[0], p[1] + 22])] }), -246, 311, 350));
  { const v = pxBox(134, 3, 202, G, -246, 311, 372, 1); v.renderOrder = 2; door.add(v); }
  door.add(pxBox(10, 12, 70, pxm('aluD'), -166, 299, 372, 3));
  pxOmbres(door);
  // Poupée et broche (axe Y), mandrin à trois mors étagés (tourne)
  A(pxBox(180, 50, 220, pxm('cast'), 0, 575, 330, 4)); A(at(pxRev([[70, 0], [70, 34, 2], [58, 40]], pxm('steelS'), { f: 1, seg: 48, ax: 'y' }), 0, 610, 330).rotateZ(Math.PI));
  spin.add(at(pxRev([[21, 0], [50, 0, 2.5], [52, 4], [52, 40, 1], [46, 45]], pxm('steelS'), { f: 0.6, open: true, seg: 56, ax: 'y' }), 0, 524.5, 0));
  spin.add(at(pxRev([[21, 6], [21, 0]], pxm('hole'), { f: 0, open: true, seg: 32, ax: 'y' }), 0, 524.5, 0));
  [0, 120, 240].forEach(a => { const j = new THREE.Group(); j.rotation.y = a * DEG;
    j.add(pxBox(16, 10, 28, pxm('oxide'), 0, 520, 36, 1), pxBox(16, 9, 12, pxm('oxide'), 0, 511, 28, 1), pxVis(3, [0, 515, 42], [0, -1, 0], pxm('steelS')));
    spin.add(j); });
  pxOmbres(spin);
  // Banc incliné et ses protections télescopiques, chariot, tourelle à douze pans avec ses porte-outils, lance d'arrosage
  A(at(pxExt([[-128, 0], [128, 0], [128, 26], [60, 60], [-128, 60]], 150, pxm('cast'), { plane: 'xz', b: 1 }), 0, 470, 156));
  for (let k = 0; k < 5; k++) A(pxBox(64, 24, 2.2, pxm('inox'), 94, 398 + k * 26, 187 + (k % 2) * 1.4, 0.6), false);
  A(pxBox(58, 78, 34, pxm('cast'), 97, 470, 203, 3));
  A(at(pxRev([[27, 0], [30, 2, 1], [30, 26, 1], [24, 30]], pxm('steelS'), { f: 0.6, seg: 12, ax: 'y' }), 96, 432, 250));
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; A(pxBox(9, 14, 13, pxm('oxide'), 96 + 31 * Math.cos(a), 437, 250 + 31 * Math.sin(a), 1)); }
  A(pxBox(4, 22, 4, pxm('gold'), 62, 426, 250, 0.4));
  A(pxTuyau([[60, 560, 470], [50, 520, 462], [36, 490, 420], [24, 476, 372]], 3, pxm('pp')));
  // Pupitre : boîtier, écran, clavier, arrêt d'urgence, départ cycle (s'allume pendant l'usinage), manivelle
  A(pxBox(72, 34, 232, F, 196, 313, 365, 5));
  { const e = pxEcran('lab-cn', 256, 192, (x, w, h) => { x.fillStyle = '#0B1E2C'; x.fillRect(0, 0, w, h); x.fillStyle = '#1F6FB5'; x.fillRect(0, 0, w, 24); x.fillStyle = '#fff'; x.font = 'bold 15px monospace'; x.fillText('AUTO   O0118  N0240', 8, 17);
      x.fillStyle = '#9FE2FF'; x.font = 'bold 26px monospace'; x.fillText('X   42.000', 12, 62); x.fillText('Z -118.350', 12, 94); x.font = '15px monospace'; x.fillStyle = '#D5E9F5'; ['G01 X42. Z-118.35 F0.2', 'G00 X80. Z5.', 'M05 M09', 'M30'].forEach((t, k) => x.fillText(t, 12, 122 + k * 18)); x.fillStyle = '#3BE37A'; x.fillText('S1800', 190, 60); });
    A(pxBox(64, 1.6, 50, pxm('abs'), 196, 296.6, 432, 1), false); A(pxFace(58, 44, e, 196, 295.7, 432), false);
    const kb = new THREE.MeshStandardMaterial({ map: pxTex('lab-clav', 192, 160, (x, w, h) => { x.fillStyle = '#2C3035'; x.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { x.fillStyle = (i + j) % 5 ? '#C9CED4' : '#E9A23B'; x.fillRect(8 + i * 26, 8 + j * 25, 20, 19); } }), roughness: 0.6 });
    A(pxFace(58, 48, kb, 196, 295.9, 376), false); }
  A(at(pxDir(pxRev([[13, 0], [13, 1]], pxm('paintY'), { f: 0.2, seg: 28 }), [0, -1, 0]), 214, 296, 328), false);
  A(at(pxDir(pxRev([[5, 1], [5, 7], [9, 8, 1], [9, 11, 2], [3, 13]], pxm('paintR'), { f: 0.5, seg: 28 }), [0, -1, 0]), 214, 296, 328));
  const lamp = new THREE.MeshStandardMaterial({ color: col('#12A06A'), roughness: 0.3 }); lamp.emissive = col('#12A06A'); lamp.emissiveIntensity = 0.05;
  A(at(pxDir(pxRev([[8.5, 0], [8.5, 1.2]], pxm('tin'), { f: 0.3, seg: 24 }), [0, -1, 0]), 180, 296, 328), false); A(at(pxDir(pxRev([[7, 1], [7, 3, 1], [5, 4.5]], lamp, { f: 0.5, seg: 24 }), [0, -1, 0]), 180, 296, 328));
  A(at(pxDir(pxRev([[12, 0], [12, 4, 1], [4, 5], [4, 9]], pxm('abs'), { f: 0.6, seg: 28 }), [0, -1, 0]), 196, 296, 276));
  g.userData.lathe = { door, spin, lamp, s: 0, t: 0, done: false, w: 0 }; c.tag(0, 330, 560, 'tour');
};
POSTES.soudure = function (c, g) {
  const A = pxAdd(g);
  // Table de soudage perforée (trame de 25 mm) sur piètement en tube, assemblage pointé, quatre brides à visser
  const holes = []; for (let x = 315; x < 560; x += 25) for (let y = -137.5; y < 150; y += 25) if (!(x > 336 && x < 524 && Math.abs(y) < 94)) holes.push([x, y, 4]);
  A(pxPl([300, 560, -150, 150, 176, 200], pxm('oxide'), { r: 3, b: 1.2, holes }));
  [[318, -132], [542, -132], [318, 132], [542, 132]].forEach(([x, y]) => { A(pxBox(30, 30, 152, pxm('paintD'), x, y, 100, 3)); pxPied(A, x, y, 0, 26); });
  [-132, 132].forEach(y => A(pxBox(196, 24, 24, pxm('paintD'), 430, y, 60, 3))); [318, 542].forEach(x => A(pxBox(24, 236, 24, pxm('paintD'), x, 0, 60, 3)));
  A(pxPl([340, 520, -90, 90, 200, 208], pxm('steelS'), { r: 1.5, b: 0.6 })); A(pxBox(140, 8, 80, pxm('steelS'), 430, 0, 248, 0.8));
  [[365, -5.2], [495, -5.2], [365, 5.2], [495, 5.2]].forEach(([x, y]) => A(pxBox(7, 3.4, 3.4, pxm('cast'), x, y, 209.6, 1.4), false));     // points de pointage
  [[350, -82], [350, 62], [490, -82], [490, 62]].forEach(([x, y]) => {
    A(pxBox(20, 20, 6, pxm('oxide'), x + 10, y + 10, 211, 1.5)); A(at(pxRev([[4.5, 214], [4.5, 246]], pxm('steelS'), { f: 0.3, seg: 14 }), x + 10, y + 10, 0));
    A(pxBox(18, 8, 6, pxm('oxide'), x + 10, y + 10, 247, 1.5)); A(at(pxRev([[5.5, 250], [5.5, 252], [2, 252], [2, 258]], pxm('paintR'), { f: 0.4, seg: 6 }), x + 10, y + 10, 0)); });
  SEAMS.forEach(s => c.seg(s.a, s.b)); c.tag(430, -50, 300, 'joint Y−'); c.tag(430, 50, 300, 'joint Y+');
  // Bouteille de gaz de protection (argon / CO₂) : corps, ogive verte, robinet, détendeur à deux manomètres, tuyau ; râtelier et chaîne
  { const x = -570, y = 440; A(at(pxRev([[90, 0], [95, 6, 4], [95, 900, 40], [40, 1010, 30], [34, 1040], [34, 1052]], pxc('paint', '#7C8388'), { f: 3, seg: 48 }), x, y, 0));
    A(at(pxRev([[95.4, 880], [95.4, 900, 40], [40.4, 1010, 30], [34.4, 1040]], pxc('paint', '#2F6B45'), { f: 2, open: true, seg: 48 }), x, y, 0), false);
    A(at(pxRev([[16, 1052], [16, 1090, 3], [10, 1096], [10, 1110]], pxm('brass'), { f: 1.5, seg: 20 }), x, y, 0)); A(at(pxDir(pxRev([[10, 0], [10, 40, 2], [14, 44], [14, 70, 3]], pxm('brass'), { f: 1.5, seg: 20 }), [0, -1, 0]), x, y - 12, 1082));
    [-1, 1].forEach(s => A(at(pxDir(pxRev([[22, 0], [22, 12, 2], [18, 14]], pxm('tin'), { f: 1, seg: 28 }), [0, -1, 0]), x + s * 26, y - 70, 1100 + s * 6)));
    A(pxTuyau([[x, y - 84, 1082], [x + 10, y - 110, 1060], [x + 60, y - 120, 700], [x + 110, y - 60, 300], [x + 150, y, 120]], 5, pxm('rubber')));
    A(pxBox(30, 30, 1100, pxm('paintD'), x, y + 112, 550, 4)); A(pxBox(240, 30, 30, pxm('paintD'), x, y + 112, 500, 4)); A(pxBox(240, 30, 30, pxm('paintD'), x, y + 112, 1000, 4)); A(pxBox(240, 4, 16, pxm('tin'), x, y - 96, 760, 2)); }
  // Source de courant et dévidoir de fil : modèles réels (DAIHEN Welbee P352L, CM-7403) ; en attendant le pack, un volume simple
  { const at0 = new THREE.Group(); at0.add(pxBox(180, 240, 520, pxm('paintB'), 0, 0, 260, 10), pxBox(140, 2, 170, pxm('abs'), 0, -121, 385, 2)); pxOmbres(at0); at0.position.set(-250, 500, 0); g.add(at0);
    pxModele(g, 'soudage_source', { x: -250, y: 610, z: 0, attente: at0 }); pxModele(g, 'soudage_devidoir', { x: -250, y: 610, z: 646 }); c.tag(-250, 240, 700, 'source de soudage'); }
};

// ---------- Delta ----------
// Petit piétement inox (agroalimentaire) : quatre tubes, plateau
function pxSellette(A, b, zTop, z0 = -1000) {
  const [x0, x1, y0, y1] = b; A(pxPl([x0, x1, y0, y1, zTop - 5, zTop], pxm('inox'), { r: 5, b: 1 }));
  [[x0 + 10, y0 + 10], [x1 - 10, y0 + 10], [x0 + 10, y1 - 10], [x1 - 10, y1 - 10]].forEach(([x, y]) => { A(at(pxRev([[6, z0 + 6], [6, zTop - 5]], pxm('inox'), { f: 0.5, seg: 16 }), x, y, 0)); A(at(pxRev([[10, z0], [10, z0 + 4, 1], [6, z0 + 7]], pxm('rubber'), { f: 0.5, seg: 16 }), x, y, 0)); });
  A(pxBox(x1 - x0 - 26, 6, 6, pxm('inox'), (x0 + x1) / 2, y0 + 10, z0 + 40, 2)); A(pxBox(x1 - x0 - 26, 6, 6, pxm('inox'), (x0 + x1) / 2, y1 - 10, z0 + 40, 2));
}
POSTES.chocolats = function (c, g) {
  const A = pxAdd(g), cells = this.cells;
  c.belt(-260, -140, -300, 300, -840, false, -1000);
  pxSellette(A, [96, 284, -104, 116], -862);
  // Boîte : fond en carton rouge, calage doré à quatre alvéoles (vrais trous), caissettes, couvercle debout derrière avec son ruban
  A(pxPl([120, 260, -80, 80, -862, -852], pxm('paintR'), { r: 6, b: 1 }));
  A(pxPl([120, 260, -80, 80, -852, -838], pxm('paintR'), { r: 6, b: 0.8, cuts: [pxRR(132, 152, 3, 2).map(p => [p[0] + 190, p[1]])] }));
  A(pxPl([124, 256, -76, 76, -852, -840.2], pxm('gold'), { r: 3, b: 0.4, holes: cells.map(p => [p[0], p[1], 17]) }));
  cells.forEach(p => { A(at(pxRev([[14.5, -851.9], [16.8, -841.5], [17.6, -840]], pxc('carton', '#5A3A24'), { f: 0, open: true, seg: 22 }), p[0], p[1], 0), false); A(at(new THREE.Mesh(new THREE.CircleGeometry(16.9, 28), pxc('carton', '#4A2C1A')), p[0], p[1], -851.95), false); });
  { const lid = new THREE.Group(); lid.add(pxBox(140, 5, 146, pxm('paintR'), 0, 0, 73, 2), pxBox(141, 5.6, 12, pxm('gold'), 0, 0, 78, 0.5), pxBox(12, 5.6, 147, pxm('gold'), -30, 0, 73, 0.5));
    const tx = new THREE.MeshStandardMaterial({ map: pxTex('lab-choc', 256, 128, (x, w, h) => { x.fillStyle = '#B8262C'; x.fillRect(0, 0, w, h); x.fillStyle = '#E8C56A'; x.font = 'italic bold 40px serif'; x.textAlign = 'center'; x.fillText('Chocolats', w / 2, 62); x.font = '18px serif'; x.fillText('assortiment · 4 pièces', w / 2, 96); }), roughness: 0.5 });
    lid.add(pxFace(80, 40, tx, 22, -2.9, 112)); lid.position.set(190, 87, -862); lid.rotation.x = -7 * DEG; pxOmbres(lid); g.add(lid); }
  c.tag(190, 0, -836, 'boîte');
};
// Caméra industrielle : boîtier à ailettes, objectif, éclairage annulaire à LED (allumé), câble
function pxCamera(A, x, y, z) {
  A(pxBox(44, 44, 58, pxm('aluB'), x, y, z + 45, 4)); for (let k = 0; k < 6; k++) A(pxBox(45, 45, 1.4, pxm('aluD'), x, y, z + 28 + k * 6.5, 0.5), false);
  A(at(pxRev([[14, z - 4], [15, z - 2], [15, z + 14], [17, z + 16]], pxm('aluD'), { f: 0.6, seg: 32 }), x, y, 0)); A(at(new THREE.Mesh(new THREE.CircleGeometry(11, 28), pxm('glass')), x, y, z - 4.1).rotateX(Math.PI), false);
  A(at(pxRev([[20, z - 12], [34, z - 12, 1.5], [34, z - 3, 1.5], [20, z - 3], [20, z - 12]], pxm('aluD'), { f: 0.8, open: true, seg: 40 }), x, y, 0));
  const led = pxLed('#F4F8FF', 1.6); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; A(at(new THREE.Mesh(geo('pxled', () => new THREE.CircleGeometry(2.4, 10).rotateX(Math.PI)), led), x + 27 * Math.cos(a), y + 27 * Math.sin(a), z - 12.1), false); }
  A(pxRaccord([x, y + 10, z + 74], [0, 0, 1], pxm, { r: 3, ring: 'abs' })); A(pxTuyau([[x, y + 10, z + 82], [x - 6, y + 12, z + 104], [x - 60, y + 10, z + 112], [x - 105, y, z + 100]], 2.4, pxm('puN')));
}
POSTES.qualite = function (c, g) {
  const A = pxAdd(g);
  c.belt(-260, -140, -300, 300, -840, false, -1000);
  pxBac(A, 130, 250, -230, -110, -880, -960, 'paintR', -1000);
  // Potence de vision en profilés, caméra et son éclairage annulaire au-dessus du convoyeur
  pxProfil(A, [-320, 260, -1000], [-320, 260, -640], 22); pxProfil(A, [-331, 260, -629], [-176, 260, -629], 22); A(pxPl([-345, -295, 235, 285, -1000, -994], pxm('aluD'), { r: 3, b: 1 }));
  A(pxBox(50, 30, 6, pxm('aluD'), -200, 260, -643, 1.5)); pxCamera(A, -200, 260, -716);
  c.tag(-200, 300, -650, 'caméra de vision'); c.tag(190, -170, -876, 'rebut');
};
POSTES.cms = function (c, g) {
  const A = pxAdd(g);
  // Carte dans son posage, empreintes étamées ; plateau alvéolé antistatique (type JEDEC) pour les composants
  pxSellette(A, [110, 290, -90, 90], -852); A(pxPl([112, 288, -88, 88, -852, -850], pxm('aluD'), { r: 3, b: 0.4 }));
  A(pxUV(pxPl([120, 280, -80, 80, -850, -846], wkMat('#FFFFFF', { map: wkTex('pcb'), r: 0.5 }), { r: 3, b: 0.3, holes: [[128, -72, 2.6], [272, -72, 2.6], [128, 72, 2.6], [272, 72, 2.6]] }), 160, 160));
  SMD.forEach(p => { [-1, 1].forEach(k => A(pxBox(5.2, 15, 0.5, pxm('tin'), p[0] + k * 10.4, p[1], -845.8, 0.2), false)); c.mark(p[0], p[1], -848, 15, 10); });
  [[190, -70], [190, 70], [262, 0], [136, 0]].forEach(([x, y], k) => A(pxBox(k < 2 ? 12 : 8, k < 2 ? 5 : 12, 3, pxm(k === 2 ? 'epoxy' : 'bronze'), x, y, -844.5, 0.6)));
  pxSellette(A, [-250, -150, -130, 130], -856);
  const tr = new THREE.MeshStandardMaterial({ map: pxTex('lab-jedec', 256, 512, (x, w, h) => { x.fillStyle = '#17191C'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2E3237'; x.lineWidth = 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) x.strokeRect(22 + i * 74, 26 + j * 59, 62, 46); x.fillStyle = '#3A3F45'; x.font = '14px sans-serif'; x.fillText('ESD · JEDEC', 8, 16); }), roughness: 0.7 });
  A(pxUV(pxPl([-250, -150, -130, 130, -856, -850], tr, { r: 3, b: 0.6 }), 100, 260)); [-90, -30, 30, 90].forEach(y => c.pocket(-200, y, -850, 13, 8, 0));
  c.tag(200, -98, -842, 'carte'); c.tag(-200, -146, -846, 'plateau');
};

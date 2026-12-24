// ---------- Briques communes des postes (src/postes/stations.js) ----------
// Plaque (coins arrondis) entre x0..x1, y0..y1, z0..z1 ; o.holes [[x, y, r]] et o.cuts [polygone] en coordonnées de l'atelier (vrais perçages)
function pxPl(b, mat, o = {}) {
  const [x0, x1, y0, y1, z0, z1] = b, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return at(pxExt(pxRR(x1 - x0, y1 - y0, o.r ?? 3), z1 - z0, mat, { b: o.b ?? 0.8, holes: (o.holes || []).map(h => [h[0] - cx, h[1] - cy, h[2]]), cuts: (o.cuts || []).map(P => P.map(p => [p[0] - cx, p[1] - cy])) }), cx, cy, (z0 + z1) / 2);
}
// Rectangle tourné (centre, demi-longueur, demi-largeur, angle en degrés), coins arrondis
function pxRect(cx, cy, hl, hw, yaw = 0, r = 2) { const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG); return pxRR(2 * hl, 2 * hw, r, 3).map(p => [cx + c * p[0] - s * p[1], cy + s * p[0] + c * p[1]]); }
// Coordonnées de texture d'une plaque extrudée : la texture couvre sx × sy (une fois)
function pxUV(m, sx, sy) {
  const key = sx + '|' + sy; if (m.geometry.userData.uvm === key) return m;
  const g = m.geometry.clone(), p = g.attributes.position.array, uv = g.attributes.uv.array;
  for (let i = 0; i < uv.length / 2; i++) { uv[2 * i] = p[3 * i] / sx + 0.5; uv[2 * i + 1] = p[3 * i + 1] / sy + 0.5; }
  g.attributes.uv.needsUpdate = true; g.userData.uvm = key; m.geometry = g; return m;
}
// Section d'un profilé d'aluminium à quatre rainures en T, de côté s, sens trigonométrique. Proportions d'un profilé de 30 à rainure de 8 : lèvre 2,2, chambre de 16,5 sur 9 (DÉDUIT aux autres tailles)
function pxSection(s) {
  const h = s / 2, o = 0.135 * s, l = 0.075 * s, c = 0.275 * s, k = 0.14 * s, d = 0.3 * s, r = 0.05 * s, P = [];
  for (let q = 0; q < 4; q++) { const C = Math.round(Math.cos(q * Math.PI / 2)), S = Math.round(Math.sin(q * Math.PI / 2)), L = [];
    for (let i = 0; i <= 3; i++) { const a = (i / 3 - 1) * Math.PI / 2; L.push([h - r + r * Math.cos(a), r - h + r * Math.sin(a)]); }
    L.push([h, -o], [h - l, -o], [h - l, -c], [h - l - 0.06 * s, -c], [h - d, -k], [h - d, k], [h - l - 0.06 * s, c], [h - l, c], [h - l, o], [h, o]);
    L.forEach(([x, y]) => P.push([+(C * x - S * y).toFixed(3), +(S * x + C * y).toFixed(3)])); }
  return P;
}
// Profilé d'aluminium à rainures entre deux points alignés sur un axe ; bouts : bouchons noirs aux bouts nommés (0 : p, 1 : q)
function pxProfil(A, p, q, s = 30, bouts = []) {
  const ax = Math.abs(q[0] - p[0]) > 1 ? 0 : Math.abs(q[1] - p[1]) > 1 ? 1 : 2, L = Math.abs(q[ax] - p[ax]), m = pxExt(pxSection(s), L, pxm('alu'), { plane: ['yz', 'xz', 'xy'][ax], b: 0, holes: [[0, 0, 0.1 * s]] });
  A(at(m, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2));
  bouts.forEach(k => { const e = k ? q : p, f = k ? p : q, c = e.slice(), d = [s + 0.4, s + 0.4, s + 0.4]; d[ax] = 3; c[ax] += Math.sign(e[ax] - f[ax]) * 1.5; A(pxBox(...d, pxm('abs'), ...c, 1)); });
}
// Équerre de fonderie dans un angle rentrant : sommet p, ailes le long de u et de v (axes du repère), longueur a, largeur w ; deux vis à tête cylindrique dans les rainures
function pxEquerre(A, p, u, v, a = 26, w = 22) {
  const m = usine(`px-equerre|${a}|${w}`, pxm('aluS'), U => { const t = 3.4, j = 2.6, V = [[0, 0], [a, 0], [a, t], [t + 0.4 * a, 0.36 * a], [0.36 * a, t + 0.4 * a], [t, a], [0, a]];
    [-w / 2, w / 2 - j].forEach(z => U.plaque(V, j, { z, c: 0.5 })); U.plaque([[0, 0], [a, 0], [a, t], [0, t]], w - 0.6, { z: 0.3 - w / 2, c: 0.4 }); U.plaque([[0, 0], [t, 0], [t, a], [0, a]], w - 0.6, { z: 0.3 - w / 2, c: 0.4 }); });
  const X = V3(...u), Y = V3(...v); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y))); m.position.set(...p); A(m);
  [[u, v], [v, u]].forEach(([i, n]) => A(pxVis(Math.min(4.6, 0.2 * w), p.map((c, k) => c + i[k] * 0.66 * a + n[k] * 3.4), n, pxm('tin'))));
}
// Platine de pied d'un montant de côté s en (x, y), posée en z : tôle percée, quatre goujons, écrous et rondelles
function pxPlatine(A, x, y, z, s, mat = pxm('alu')) {
  const e = s / 2 + 26, d = e - 11, C = [[-d, -d], [d, -d], [-d, d], [d, d]];
  A(at(pxExt(pxRR(2 * e, 2 * e, 5), 8, mat, { b: 1 }), x, y, z + 4));
  C.forEach(([i, j]) => { A(at(pxRev([[8, 0], [8, 1.4, 0.3]], pxm('tin'), { f: 0.2, seg: 24 }), x + i, y + j, z + 8)); const n = at(new THREE.Mesh(geo('pxnutG', () => hexGeo(6.6, 6)), pxm('tin')), x + i, y + j, z + 12.4); n.rotation.z = angleVis(x + i, y + j, z); A(n); A(at(pxRev([[3.4, 0], [3.4, 11, 0.8]], pxm('tin'), { f: 0.4, seg: 14 }), x + i, y + j, z + 8)); });
}
// Passe-câble de caoutchouc : là où un câble ou un tuyau quitte la table ou le sol. Rayon du câble rc, axe z
function pxPasse(A, x, y, z, rc) {
  A(at(pxRev([[rc, 0], [rc + 5.5, 0], [rc + 5.5, 1.6, 0.8], [rc + 2.4, 3.6, 1], [rc, 3.6, 0.6], [rc, 0]], pxm('rubber'), { f: 0.4, open: true, seg: 28 }), x, y, z)); A(at(new THREE.Mesh(pxCirc(rc + 1, 20), pxm('hole')), x, y, z + 0.5), false);
}
// Presse-étoupe en p, sortant le long de d : écrou de laiton nickelé, corps, chapeau ; o.r : rayon du câble
function pxPresseEtoupe(A, p, d, r = 3) {
  const g = new THREE.Group(); g.add(pxRev([[2.5 * r, 0], [2.5 * r, 1.3 * r]], pxm('tin'), { f: 0.3, seg: 6 }), pxRev([[2.05 * r, 1.3 * r], [2.05 * r, 2.5 * r, 0.6], [1.15 * r, 3.5 * r, 0.5]], pxm('tin'), { f: 0.3, seg: 24 }), pxRev([[1.12 * r, 3.3 * r], [1.12 * r, 3.9 * r]], pxm('rubber'), { f: 0.2, seg: 16 })); A(at(pxDir(g, d), ...p));
}
// Circuit imprimé : dessin déterministe d'une face (vernis, plan de masse, pistes à 45°, trous métallisés, sérigraphie), rejoué trois fois plus grand sur une machine forte (phmNettes).
// Carré de côté L dont le coin est en (x0, y0), en mm. boites : composants [x, y, largeur, hauteur, repère] ; pistes : lignes brisées [largeur, [x, y]…] ; titre : nom de la carte
function pxCarteMat(cle, x0, y0, L, { boites, pistes, titre }) {
  return pxTexMat('pcb-' + cle, 768, 768, (x, w) => {
    const k = w / L, X = a => (a - x0) * k, Y = b => w - (b - y0) * k, r = seeded(7), trait = (P, l, c) => { x.strokeStyle = c; x.lineWidth = l * k; x.lineCap = x.lineJoin = 'round'; x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))); x.stroke(); };
    const rond = (a, b, d, c) => { x.fillStyle = c; x.beginPath(); x.arc(X(a), Y(b), d / 2 * k, 0, 7); x.fill(); }, via = (a, b) => { rond(a, b, 1.5, '#0F4A31'); rond(a, b, 1.15, '#B9975A'); rond(a, b, 0.5, '#0B1712'); };
    x.fillStyle = '#0F4A31'; x.fillRect(0, 0, w, w); x.fillStyle = '#165C3D'; x.fillRect(1.4 * k, 1.4 * k, w - 2.8 * k, w - 2.8 * k);                                   // vernis sur l'époxy nu, puis sur le plan de masse
    pistes.forEach(([l, ...P]) => trait(P, l + 0.9, '#0F4A31')); pistes.forEach(([l, ...P]) => trait(P, l, '#1B6B48')); pistes.forEach(([, ...P]) => [P[0], P[P.length - 1]].forEach(p => via(...p)));   // piste : isolement gravé, puis cuivre sous vernis
    for (let q = 3; q < L - 2; q += 7.25) [[q, 2.6], [q, L - 2.6], [2.6, q], [L - 2.6, q]].forEach(([a, b]) => via(x0 + a, y0 + b));
    for (let i = 0; i < 46; i++) { const a = x0 + 8 + r() * (L - 16), b = y0 + 8 + r() * (L - 16); if (!boites.some(q => Math.abs(q[0] - a) < q[2] / 2 + 2 && Math.abs(q[1] - b) < q[3] / 2 + 2)) via(a, b); }
    x.strokeStyle = x.fillStyle = '#E4E9E4'; x.lineWidth = 0.22 * k; boites.forEach(([a, b, lx, ly, nom]) => { x.strokeRect(X(a - lx / 2), Y(b + ly / 2), lx * k, ly * k); x.beginPath(); x.arc(X(a - lx / 2 - 1), Y(b + ly / 2 + 0.4), 0.45 * k, 0, 7); x.fill(); x.font = `${2.3 * k}px monospace`; x.fillText(nom, X(a - lx / 2 + 0.6), Y(b + ly / 2 + 0.8)); });
    x.font = `bold ${3.4 * k}px sans-serif`; x.fillText(titre, X(x0 + 12), Y(y0 + 8)); x.font = `${2.1 * k}px monospace`; x.fillText('ind. B   2624   94V-0', X(x0 + 12), Y(y0 + 5));
    [[x0 + 16, y0 + L - 9], [x0 + L - 16, y0 + 9], [x0 + L - 16, y0 + L - 9]].forEach(([a, b]) => { rond(a, b, 3.4, '#0F4A31'); rond(a, b, 1.2, '#C9B48A'); });                              // mires de vision
  }, { roughness: 0.36, metalness: 0 });
}
// Pied réglable (patin, tige filetée, écrou)
function pxPied(A, x, y, z0, h = 26) { A(at(pxRev([[22, 0], [23, 1.5], [23, 6], [9, 9]], pxm('rubber'), { f: 0.8 }), x, y, z0)); A(at(pxRev([[6, 8], [6, h]], pxm('steelS'), { f: 0.2, seg: 16 }), x, y, z0)); A(at(new THREE.Mesh(geo('pxnutP', () => hexGeo(11, 6)), pxm('tin')), x, y, z0 + h - 5)); }
// Bac de manutention gerbable (type KLT) : parois nervurées, rebord, fond ; bord de 10 mm comme les surfaces de l'atelier
function pxBac(A, x0, x1, y0, y1, zTop, zFloor, k, z0 = 0) {
  const m = pxm(k), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, W = x1 - x0, D = y1 - y0;
  A(at(pxExt(pxRR(W, D, 7), zTop - z0 - 3, m, { b: 0.8, cuts: [pxRR(W - 20, D - 20, 5, 3)] }), cx, cy, (z0 + zTop - 3) / 2));
  A(at(pxExt(pxRR(W + 3, D + 3, 8), 3.6, m, { b: 1.2, cuts: [pxRR(W - 17, D - 17, 5, 3)] }), cx, cy, zTop - 1.8));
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
  const gm = pxTexMat('lab-mano', 96, 96, (c) => { c.fillStyle = '#F6F6F2'; c.beginPath(); c.arc(48, 48, 46, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 2; for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.75 + 1.5 * k / 10); c.beginPath(); c.moveTo(48 + 36 * Math.cos(a), 48 + 36 * Math.sin(a)); c.lineTo(48 + 43 * Math.cos(a), 48 + 43 * Math.sin(a)); c.stroke(); } c.strokeStyle = '#C8262C'; c.lineWidth = 3; c.beginPath(); c.moveTo(48, 48); c.lineTo(70, 30); c.stroke(); c.fillStyle = '#222'; c.font = '12px sans-serif'; c.fillText('bar', 38, 76); }, { roughness: 0.3 });
  const gp = new THREE.Mesh(pxCirc(9.4, 28), gm); gp.rotation.x = Math.PI / 2; A(at(gp, x + 40, y + 4.9, h + 8), false);
}
// Barrière immatérielle : deux colonnes jaunes (émetteur, récepteur) face à face, fenêtre optique, voyants
function pxBarriere(A, pa, pb, h) {
  const leds = [pxLed('#F5A524', 1.1), pxLed('#3BE37A', 1.1, true)];                      // émetteur, récepteur (muté par wkAnim)
  [pa, pb].forEach((p, k) => { const s = k ? -1 : 1;
    A(pxBox(12, 14, h, pxm('paintY'), p[0], p[1], h / 2, 2.5)); A(pxBox(5, 1.2, h - 30, pxm('hole'), p[0], p[1] + s * 6.6, h / 2, 0.3), false);
    A(pxBox(16, 18, 6, pxm('abs'), p[0], p[1], 3, 1.5)); A(pxBox(13, 15, 5, pxm('abs'), p[0], p[1], h + 1, 1.5));
    A(pxBox(0.8, 3, 3, leds[k], p[0] - 6.2, p[1], h - 10, 0.3), false); });
  return leds[1];
}
// Écran d'un pupitre de machine (texture émissive)
function pxEcran(key, w, h, draw) {
  const mk = 'ec|' + key; if (PX.mats[mk]) return PX.mats[mk];
  const t = pxTex(key, w, h, draw), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 });
  m.emissive = col('#FFFFFF'); m.emissiveMap = t; m.emissiveIntensity = 0.6;
  m.userData.px = mk; return PX.mats[mk] = m;
}
// Plan vertical tourné vers −y (façade) ou −x
function pxFace(w, h, mat, x, y, z, vers = 'y') { const p = pxPlan(w, h, mat, x, y, z); if (vers === 'y') p.rotation.x = Math.PI / 2; else p.rotation.set(Math.PI / 2, -Math.PI / 2, 0); return p; }

// ---------- Bras plan 2R ----------
POSTES.colle = function (c, g) {
  const A = pxAdd(g);
  // Coque arrière en ABS dans son posage, plan de joint au niveau de la feuille : fond, portée de collage et sa gorge, nervures, bossages à inserts de laiton, ouïes. Relief bas (1,4 mm) : la buse passe à z = 3.
  // Mise en position : trois pions fixes, deux poussoirs à ressort en face (principe isostatique 3-2-1)
  A(pxPl([124, 326, -86, 106, 0, 1.2], pxm('aluD'), { r: 6, b: 0.3, holes: [[132, -78, 2.6], [318, -78, 2.6], [132, 98, 2.6], [318, 98, 2.6]] })); [[132, -78], [318, -78], [132, 98], [318, 98]].forEach(([x, y]) => A(pxVis(2.3, [x, y, 0.9], [0, 0, 1])));
  const bos = [[164, -46], [286, -46], [164, 66], [286, 66], [225, 66], [225, -46]];
  A(at(usine('px-coque', pxm('absG'), u => {
    u.plaque(pxRR(170, 160, 12, 8), 1.4, { c: 0.35, poches: [{ P: pxRR(137, 127, 6, 6), h: 0.95, dans: [] }] });
    [-41, -14, 14, 41].forEach(x => u.plaque([[x - 0.7, -62], [x + 0.7, -62], [x + 0.7, 62], [x - 0.7, 62]], 0.75, { z: 0.4, c: 0.12 })); [-34, 0, 34].forEach(y => u.plaque([[-67, y - 0.7], [67, y - 0.7], [67, y + 0.7], [-67, y + 0.7]], 0.7, { z: 0.4, c: 0.12 }));
    bos.forEach(([x, y]) => u.plaque(cercle(x - 225, y - 10, 5.2, 28), 1, { z: 0.4, c: 0.25, trous: [{ x: x - 225, y: y - 10, r: 2.4, n: 20, prof: 0.9 }] }));
    [-1, 1].forEach(s => { for (let k = -2; k <= 2; k++) u.plaque(coinsRonds([[s * 78 - 1.4, k * 26 - 6], [s * 78 + 1.4, k * 26 - 6], [s * 78 + 1.4, k * 26 + 6], [s * 78 - 1.4, k * 26 + 6]], 1.2), 0.5, { z: 1.4, c: 0.15 }); });      // crochets de fermeture, hors du cordon
  }), 225, 10, 1.2));
  bos.forEach(([x, y]) => A(at(pxRev([[1.5, 1.6], [2.4, 1.6], [2.4, 2.72], [1.5, 2.72], [1.5, 1.6]], pxm(machineForte() ? 'brass' : 'tin'), { f: 0.12, open: true, seg: 20 }), x, y, 0), false));
  for (let k = 0; k < 7; k++) A(pxBox(18, 1.5, 0.3, pxm('hole'), 252, 19 + k * 3.2, 1.75, 0.1), false);                              // ouïes du haut-parleur
  A(pxPlan(34, 13, pxTexMat('lab-coque', 272, 104, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(40,44,50,0.62)'; x.font = 'bold 30px sans-serif'; x.fillText('>ABS<', 12, 42); x.font = '22px sans-serif'; x.fillText('CQ-15 AR  ind. C', 12, 80); }, { roughness: 0.6, transparent: true }), 184, 27.5, 1.68), false);      // marquage matière moulé
  [[136.4, -30], [136.4, 52], [186, -73.6]].forEach(([x, y]) => A(at(pxRev([[3.6, 1.2], [3.6, 5.2, 1], [2.4, 6.4]], pxm('steel'), { f: 0.3, seg: 24 }), x, y, 0)));
  [[318, 10, 0], [225, 98, 1]].forEach(([x, y, k]) => { const d = k ? [0, -1, 0] : [-1, 0, 0]; A(pxBox(k ? 16 : 9, k ? 9 : 16, 5, pxm('oxide'), x + (k ? 0 : 1), y + (k ? 1 : 0), 3.7, 0.8)); A(at(pxDir(pxRev([[1.8, 0], [1.8, 4], [0.9, 4.9]], pxm('steel'), { f: 0.2, seg: 16 }), d), x - (k ? 0 : 3.2), y - (k ? 3.2 : 0), 2.9)); [-5, 5].forEach(e => A(pxVis(1.6, [x + (k ? e : 1), y + (k ? 1 : e), 6.2], [0, 0, 1]))); });
  pxDoseur(A, -98, -338); c.tag(-98, -298, 140, 'cartouche de colle');
  c.outline(GLUE_C, 0.8); GLUE_C.forEach((p, k) => c.tag(p[0] + (k === 1 || k === 2 ? 18 : -18), p[1] + (k >= 2 ? 16 : -16), 2, `coin ${k + 1}`));
};
POSTES.presse = function (c, g) {
  const A = pxAdd(g), col4 = PRESS.c.concat(PRESS.r).map(r => [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2]);
  // Table de presse, matrice et ses pions, quatre colonnes rectifiées, sommier, vérin hydraulique
  A(pxPl([240, 420, -60, 170, 0, 8], pxm('cast'), { r: 6, b: 1 }));
  A(pxPl([250, 330, -10, 90, 8, 12], pxm('steelS'), { r: 2, b: 0.5 })); A(at(pxRev([[27, 12], [27, 12.2]], pxm('steel'), { f: 0.05, seg: 48 }), 290, 40, 0), false);      // empreinte ronde : un 2R ne choisit pas l'orientation du flan
  [[256, -4], [324, 84]].forEach(([x, y]) => A(at(pxRev([[3, 12], [3, 20, 1]], pxm('chrome'), { f: 0.3, seg: 16 }), x, y, 0)));
  col4.forEach(([x, y]) => { A(at(pxRev([[16, 8], [16, 372]], pxm('chrome'), { f: 0.2, seg: 32 }), x, y, 0));
    A(at(pxRev([[20, 8], [20, 22, 1.5], [17, 24]], pxm('oxide'), { f: 0.6, seg: 6 }), x, y, 0)); A(at(pxRev([[17, 354], [20, 356, 1.5], [20, 372]], pxm('oxide'), { f: 0.6, seg: 6 }), x, y, 0));
    A(at(pxRev([[20, 410], [20, 422, 1.5], [10, 424], [10, 430]], pxm('oxide'), { f: 0.6, seg: 6 }), x, y, 0)); });
  A(pxPl([240, 420, -60, 170, 372, 410], pxm('paintB'), { r: 8, b: 2.5 }));
  { const pl = pxTexMat('lab-presse', 256, 64, (x, w, h) => { x.fillStyle = '#E9EBEE'; x.fillRect(0, 0, w, h); x.fillStyle = '#1E2126'; x.font = 'bold 30px sans-serif'; x.fillText('PH 40', 10, 40); x.font = '14px sans-serif'; x.fillText('400 kN · course 220 mm', 106, 28); x.fillText('n° 24-0731', 106, 48); }, { roughness: 0.45, metalness: 0.3 });
    A(pxFace(70, 17, pl, 239.6, 55, 391, 'x'), false); }
  A(at(pxRev([[40, 410], [40, 414, 1], [34, 416], [34, 462, 2], [26, 468], [26, 474]], pxm('paintD'), { f: 1, seg: 40 }), 330, 52, 0));
  A(pxRaccord([330, 86, 430], [0, 1, 0], pxm, { r: 3.4, ring: 'tin' })); A(pxRaccord([330, 86, 452], [0, 1, 0], pxm, { r: 3.4, ring: 'tin' }));
  A(pxTuyau([[330, 97, 430], [334, 112, 426], [350, 150, 410], [392, 178, 380], [398, 186, 200], [398, 190, 34]], 3.4, pxm('rubber'))); A(pxTuyau([[330, 97, 452], [326, 116, 452], [316, 160, 430], [272, 180, 390], [266, 186, 200], [266, 190, 34]], 3.4, pxm('rubber')));
  // Bloc foré du groupe hydraulique, vissé sur la table : il reçoit les deux flexibles (l'alimentation vient par-dessous)
  A(pxPl([248, 416, 177, 203, 0, 24], pxm('steelS'), { r: 2, b: 1 })); [266, 398].forEach(x => A(pxRaccord([x, 190, 24], [0, 0, 1], pxm, { r: 3.4, ring: 'tin' }))); [[256, 183], [332, 183], [408, 183], [332, 197]].forEach(([x, y]) => A(pxVis(3, [x, y, 23.6], [0, 0, 1])));
  A(at(pxRev([[8, 24], [8, 26], [6.4, 28, 1]], pxm('tin'), { f: 0.4, seg: 6 }), 300, 190, 0)); A(at(pxRev([[9, 0], [9, 5], [16, 6, 1], [16, 13, 1.5], [14, 14]], pxm('tin'), { f: 0.4, seg: 32 }).rotateX(Math.PI / 2), 366, 177, 12));
  // Coulisseau (mobile) : plateau, poinçon ; tige du vérin
  const ram = new THREE.Group(); g.add(ram);
  ram.add(pxBox(164, 128, 26, pxm('cast'), 330, 52.5, 259, 3), at(pxRev([[30, 232], [30, 246]], pxm('steel'), { f: 1.5, seg: 48 }), 290, 40, 0));
  [[262, 0], [398, 0], [262, 105], [398, 105]].forEach(([x, y]) => ram.add(pxVis(4, [x, y, 272], [0, 0, 1])));
  pxOmbres(ram);
  const rod = at(cyl('z', 13, 1, pxm('chrome'), { f: 0.3 }), 330, 52, 272); rod.scale.z = 138; rod.castShadow = true; g.add(rod);
  g.userData.press = { ram, rod, top: 272, travel: 218, u: 0, ph: 0, t: 0, key: null };
  g.userData.rideau = pxBarriere(A, [231, -73], [231, 183], 200); c.seg([231, -68, 150], [231, 178, 150]);
  [[-83, -1], [193, 1]].forEach(([y, s]) => { A(at(pxDir(pxRev([[4.6, 0], [4.6, 3], [4, 3.4], [4, 13], [3, 15]], pxm('abs'), { f: 0.3, seg: 20 }), [0, s, 0]), 231, y - s * 1, 6)); A(pxTuyau([[231, y + s * 12, 6], [231, y + s * 20, 5.6], [230, y + s * 27, 3], [229, y + s * 30, -1]], 2, pxm('puN'))); pxPasse(A, 229, y + s * 30, 0, 2.2); });      // connecteurs M12 et câbles
  // Magasin de flans : semelle, quatre guides autour du disque (r 25 + 0,6 de jeu) ; bac de sortie
  A(pxPl([80, 160, 230, 290, 0, 20], pxm('aluD'), { r: 4, b: 1 })); [[100.2, 240.2], [139.8, 240.2], [100.2, 279.8], [139.8, 279.8]].forEach(([x, y]) => A(at(pxRev([[2.4, 20], [2.4, 40, 1]], pxm('chrome'), { f: 0.3, seg: 12 }), x, y, 0)));
  c.tag(120, 302, 22, 'flans'); pxBac(A, 0, 120, -310, -190, 14, 3, 'paintG'); c.tag(60, -322, 16, 'sortie'); c.tag(330, 178, 424, 'presse');
};
POSTES.pate = function (c, g) {
  const A = pxAdd(g);
  // Carte : époxy percé aux quatre coins, plots dorés, composants déjà en place hors des trajets, sur deux rails de posage
  A(pxUV(pxPl([140, 320, -90, 90, 0, 1.6], pxCarteMat('puissance', 140, -90, 180, { titre: 'AC-24P  ÉTAGE DE PUISSANCE',
    boites: [...PADS.map((p, k) => [p[0], p[1], 18, 18, 'Q' + (k + 1)]), [305, 0, 23, 23, 'U1'], [150, -30, 9, 6, 'R1'], [150, 30, 9, 6, 'R2'], [305, -40, 6, 9, 'C1'], [305, 40, 6, 9, 'C2'], [230, 82, 74, 11, 'J1']],
    pistes: [...Array.from({ length: 12 }, (_, k) => [0.5, [199 + k * 5.6, 76], [199 + k * 5.6, 71 - Math.abs(k - 5.5) * 0.4], [262 + k * 1.5, 62 - k * 1.5 - (k > 7 ? 0 : 1)], [284 + (k % 4), 8 - k * 1.45], [292, 8 - k * 1.45]]),
      ...[[170, -50], [230, -50], [290, -50]].map(([a, b], k) => [3.2, [a, b + 8], [a, b + 18 + 4 * k], [a + 8, b + 26 + 4 * k], [a + 8, 12], [a, 20 + 2 * k], [a, 42]]), [2.4, [152, -30], [160, -38], [162, -50]], [2.4, [152, 30], [160, 38], [162, 50]],
      ...[0, 1, 2, 3].map(k => [0.5, [305 - 4 + k * 2.4, -10], [305 - 4 + k * 2.4, -22 - k], [298 + k * 3, -34]]), [1.2, [178, -62], [178, -70], [290, -70], [290, -58]], [1.2, [178, 62], [184, 68], [284, 68], [290, 60]]] }), { r: 4, b: 0.15, holes: [[150, -80, 3.2], [310, -80, 3.2], [150, 80, 3.2], [310, 80, 3.2]] }), 180, 180));
  PADS.forEach(p => A(pxBox(14, 14, 0.7, pxm('hasl'), p[0], p[1], 1.85, 0.3), false));
  [[150, -80], [310, -80], [150, 80], [310, 80]].forEach(([x, y]) => A(at(pxRev([[5.2, 1.6], [5.2, 1.75], [3.2, 1.75], [3.2, 1.6]], pxm('tin'), { f: 0, open: true, seg: 20 }), x, y, 0), false));
  A(pxBox(16, 16, 2.2, pxm('epoxy'), 305, 0, 2.7, 0.5)); for (let k = 0; k < 6; k++) [-1, 1].forEach(s => { A(pxBox(1, 2.4, 0.6, pxm('tin'), 299 + k * 2.4, s * 9, 1.9, 0.1), false); A(pxBox(2.4, 1, 0.6, pxm('tin'), 305 + s * 9, -6 + k * 2.4, 1.9, 0.1), false); });
  [[150, -30], [150, 30], [305, -40], [305, 40]].forEach(([x, y], k) => A(pxBox(k < 2 ? 5 : 3, k < 2 ? 3 : 5, 2, pxm(k % 2 ? 'tin' : 'bronze'), x, y, 2.6, 0.5)));
  A(pxBox(70, 8, 5, pxm('absW'), 230, 82, 4.1, 0.8)); for (let k = 0; k < 12; k++) A(pxBox(1.2, 1.2, 4, pxm('gold'), 199 + k * 5.6, 82, 6, 0.2), false);
  [-96, 96].forEach(y => { A(pxBox(196, 8, 5, pxm('alu'), 230, y, 2.5, 1)); [150, 310].forEach(x => A(pxVis(2.2, [x, y, 5], [0, 0, 1]))); });
  pxDoseur(A, -98, -338, { r: 14, h: 96, body: 'amber' }); c.tag(-98, -298, 130, 'seringue de pâte'); c.tag(230, 0, 3, 'circuit imprimé');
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
  [[225, -5], [275, -5], [225, 45], [275, 45]].forEach(([x, y]) => { A(at(new THREE.Mesh(geo('pxnutA', () => hexGeo(4.6, 4)), pxm('tin')), x, y, 6)); A(at(pxRev([[2.2, 4], [2.2, 11]], pxm('tin'), { f: 0.3, seg: 10 }), x, y, 0)); });
  const ch = pxTexMat('lab-chevron', 128, 128, (x, w, h) => { x.fillStyle = '#EDB200'; x.fillRect(0, 0, w, h); x.fillStyle = '#1B1D20'; for (let k = -4; k < 8; k++) { x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32 + 16, 0); x.lineTo(k * 32 + 16 + h, h); x.lineTo(k * 32 + h, h); x.fill(); } }, { roughness: 0.6 });
  ch.map.wrapS = ch.map.wrapT = THREE.RepeatWrapping; ch.map.repeat.set(0.03, 0.03);
  A(at(pxExt(pxRR(48, 48, 5), 70, ch, { b: 1, cuts: [pxRR(41, 41, 3, 2)] }), 250, 20, 40)); c.tag(250, 20, 250, 'poteau');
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
  // Distributeur de vis : carter en tôle, trémie vitrée et ses vis en vrac, rail vibrant et ses vis rangées, voyant, étiquette, câble
  A(pxPl([420, 480, -60, 20, 5, 9], pxm('aluD'), { r: 4, b: 0.6 })); [[428, -52], [472, -52], [428, 12], [472, 12]].forEach(([x, y]) => A(at(pxRev([[5, 0], [6, 1], [6, 5]], pxm('rubber'), { f: 0.4, seg: 20 }), x, y, 0)));
  A(pxPl([422, 478, -57, 18, 9, 44], pxm('paint'), { r: 4, b: 1 })); [[422, 424.5, -57, 18], [475.5, 478, -57, 18], [424.5, 475.5, 15.5, 18]].forEach(([a, b, d, e]) => A(pxBox(b - a, e - d, 40, pxm('paint'), (a + b) / 2, (d + e) / 2, 64, 0.8)));
  A(pxBox(51, 71, 1.5, pxm('steelS'), 450, -21, 45, 0.3), false); { const v = pxBox(51, 2.4, 38, pxm('pcF'), 450, -55.6, 64, 0.8); v.renderOrder = 2; A(v, false); [[426, 47], [474, 47], [426, 81], [474, 81]].forEach(([x, z]) => A(pxVis(1.6, [x, -56.8, z], [0, -1, 0], pxm('tin')))); }
  { const r = seeded(17), v = pxRev([[2.6, -9], [2.6, 0], [5, 0], [5, 5, 0.7]], pxm('oxide'), { f: 0.15, seg: 12 }); for (let k = 0; k < 46; k++) { const n = k / 46, m = new THREE.Mesh(v.geometry, v.material); m.rotation.set(1.2 + r() * 0.9, r() * 0.8 - 0.4, r() * 6.3); m.position.set(434 + r() * 32, -44 + 8 * n + r() * 40 * (1 - 0.5 * n), 51 + 22 * n * n + r() * 3); A(m); } }
  A(pxPl([420, 480, -60, 20, 84, 90], pxm('abs'), { r: 4, b: 1 })); [[426, -54], [474, -54], [426, 14], [474, 14]].forEach(([x, y]) => A(pxVis(1.8, [x, y, 90], [0, 0, 1], pxm('tin'))));
  A(pxPl([430, 470, -50, 10, 90, 96], pxm('steelS'), { r: 2, b: 0.5, cuts: [pxRect(450, -20, 3, 26, 0, 1)] })); A(pxBox(5, 50, 1, pxm('hole'), 450, -20, 92, 0.2), false);
  for (let k = 0; k < 6; k++) A(at(pxRev([[2.8, 0], [2.8, 2.4, 0.5]], pxm('oxide'), { f: 0.3, seg: 16 }), 450, -42 + k * 8.5, 95.4));
  A(at(pxDir(pxRev([[4, 0], [4, 1.6]], pxLed('#3BE37A', 1.1), { f: 0.4, seg: 16 }), [0, -1, 0]), 432, -57, 27)); A(at(pxDir(pxRev([[5.4, 0], [5.4, 1.4], [4.4, 1.6], [4.4, 4, 0.8]], pxm('absG'), { f: 0.3, seg: 24 }), [0, -1, 0]), 445, -57, 27));
  A(pxFace(22, 15, pxTexMat('lab-dv', 176, 120, (x, w, h) => { x.fillStyle = '#E4E7EA'; x.fillRect(0, 0, w, h); x.fillStyle = '#2468A8'; x.fillRect(0, 0, w, 34); x.fillStyle = '#fff'; x.font = 'bold 24px sans-serif'; x.fillText('DV-6', 10, 25); x.fillStyle = '#1E2126'; x.font = '17px sans-serif'; x.fillText('M6 × 16', 10, 62); x.fillText('24 V  0,8 A', 10, 88); }, { roughness: 0.45 }), 464, -57.3, 27), false);
  pxPresseEtoupe(A, [478, 6, 24], [1, 0, 0], 2.2); A(pxTuyau([[486, 6, 24], [496, 7, 22], [503, 9, 12], [505, 10, -1]], 2.2, pxm('puN'))); pxPasse(A, 505, 10, 0, 2.2);
  c.tag(450, -20, 104, 'distributeur de vis');
};
POSTES.etui = function (c, g) {
  const A = pxAdd(g);
  c.belt(-60, 420, -345, -255, 60);
  // Plateau thermoformé (trois alvéoles : vraies poches) sur un petit châssis en profilés
  [[288, 103], [412, 103], [288, 157], [412, 157]].forEach(([x, y]) => { pxProfil(A, [x, y, 5], [x, y, 37], 14); A(at(pxRev([[8, 0], [9, 1], [9, 4], [7.4, 5]], pxm('rubber'), { f: 0.5, seg: 24 }), x, y, 0)); });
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
  { const lg = pxTexMat('lab-tour', 256, 48, (x, w, h) => { x.fillStyle = '#2468A8'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText('TC 200', 10, 34); x.font = '14px sans-serif'; x.fillText('tour CN · banc incliné', 116, 30); }, { roughness: 0.45 });
    A(pxFace(150, 28, lg, -60, 322.8, 520), false); }
  A(pxBox(500, 6, 8, pxm('steelS'), -95, 322, 517, 1)); A(pxBox(500, 6, 6, pxm('steelS'), -95, 322, 183, 1));                   // rails de la porte
  // Porte coulissante (ouverte à gauche au départ) : cadre de tôle, vitre, poignée
  const door = new THREE.Group(), spin = at(new THREE.Group(), 0, 0, 330); g.add(door, spin);
  door.add(at(pxExt(pxRR(188, 326, 6), 12, S, { plane: 'xz', b: 1.5, cuts: [pxRR(132, 200, 8, 3).map(p => [p[0], p[1] + 22])] }), -246, 311, 350));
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
  A(pxBox(72, 34, 232, F, 196, 313, 365, 5)); [278, 452].forEach(z => { A(pxBox(14, 18, 26, F, 155, 336, z, 2)); A(at(pxRev([[6, -17], [6, 17]], pxm('tin'), { f: 0.6, seg: 20 }), 155, 324, z)); });      // charnières du pupitre sur le flanc
  A(pxTuyau([[196, 326, 248], [196, 334, 236], [186, 346, 226], [160, 352, 222], [149, 352, 222]], 7, pxm('rubber'))); pxPresseEtoupe(A, [150, 352, 222], [1, 0, 0], 6.4);
  // Tôlerie : vis des panneaux, ouïes et trappe du socle, interrupteur général, pictogramme de danger
  [[-142, 170], [-142, 350], [-98, 170], [142, 170], [142, 350], [98, 170], [-98, 480], [98, 480]].forEach(([x, z]) => A(pxVis(3, [x, 330, z], [0, -1, 0], pxm('tin'))));
  for (let k = 0; k < 7; k++) A(pxBox(1.2, 90, 4, pxm('hole'), 170.1, 420, 50 + k * 10, 0.4), false); A(pxBox(2, 96, 104, F, 170.6, 560, 82, 1)); [[518, 36], [602, 36], [518, 128], [602, 128]].forEach(([y, z]) => A(pxVis(2.6, [171.6, y, z], [1, 0, 0], pxm('tin'))));
  A(pxBox(2.4, 34, 34, pxm('paintY'), 151.2, 584, 480, 1.5)); A(at(pxDir(pxRev([[12, 0], [12, 6, 1.4], [6, 7], [6, 14, 2]], pxm('paintR'), { f: 0.6, seg: 28 }), [1, 0, 0]), 152.4, 584, 480)); A(pxBox(6, 6, 28, pxm('paintR'), 166, 584, 480, 2));
  A(pxFace(30, 27, pxTexMat('lab-main', 160, 144, (x, w, h) => { x.fillStyle = '#F2C200'; x.strokeStyle = '#111'; x.lineWidth = 9; x.lineJoin = 'round'; x.clearRect(0, 0, w, h); x.beginPath(); x.moveTo(80, 10); x.lineTo(152, 134); x.lineTo(8, 134); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#111'; x.fillRect(42, 112, 76, 9); x.fillRect(60, 60, 40, 9); [0, 1, 2, 3].forEach(k => x.fillRect(62 + k * 10, 78, 7, 26)); x.fillRect(60, 72, 40, 10); }, { roughness: 0.45, transparent: true }), 120, 329.6, 400), false);
  { const e = pxEcran('lab-cn', 256, 192, (x, w, h) => { x.fillStyle = '#0B1E2C'; x.fillRect(0, 0, w, h); x.fillStyle = '#1F6FB5'; x.fillRect(0, 0, w, 24); x.fillStyle = '#fff'; x.font = 'bold 15px monospace'; x.fillText('AUTO   O0118  N0240', 8, 17);
      x.fillStyle = '#9FE2FF'; x.font = 'bold 26px monospace'; x.fillText('X   42.000', 12, 62); x.fillText('Z -118.350', 12, 94); x.font = '15px monospace'; x.fillStyle = '#D5E9F5'; ['G01 X42. Z-118.35 F0.2', 'G00 X80. Z5.', 'M05 M09', 'M30'].forEach((t, k) => x.fillText(t, 12, 122 + k * 18)); x.fillStyle = '#3BE37A'; x.fillText('S1800', 190, 60); });
    A(pxBox(64, 1.6, 50, pxm('abs'), 196, 296.6, 432, 1), false); A(pxFace(58, 44, e, 196, 295.7, 432), false);
    const kb = pxTexMat('lab-clav', 192, 160, (x, w, h) => { x.fillStyle = '#2C3035'; x.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { x.fillStyle = (i + j) % 5 ? '#C9CED4' : '#E9A23B'; x.fillRect(8 + i * 26, 8 + j * 25, 20, 19); } }, { roughness: 0.6 });
    A(pxFace(58, 48, kb, 196, 295.9, 376), false); }
  A(at(pxDir(pxRev([[13, 0], [13, 1]], pxm('paintY'), { f: 0.2, seg: 28 }), [0, -1, 0]), 214, 296, 328), false);
  A(at(pxDir(pxRev([[5, 1], [5, 7], [9, 8, 1], [9, 11, 2], [3, 13]], pxm('paintR'), { f: 0.5, seg: 28 }), [0, -1, 0]), 214, 296, 328));
  const lamp = new THREE.MeshStandardMaterial({ color: col('#12A06A'), roughness: 0.3 }); lamp.emissive = col('#12A06A'); lamp.emissiveIntensity = 0.05;
  A(at(pxDir(pxRev([[8.5, 0], [8.5, 1.2]], pxm('tin'), { f: 0.3, seg: 24 }), [0, -1, 0]), 180, 296, 328), false); A(at(pxDir(pxRev([[7, 1], [7, 3, 1], [5, 4.5]], lamp, { f: 0.5, seg: 24 }), [0, -1, 0]), 180, 296, 328));
  A(at(pxDir(pxRev([[12, 0], [12, 4, 1], [4, 5], [4, 9]], pxm('abs'), { f: 0.6, seg: 28 }), [0, -1, 0]), 196, 296, 276));
  g.userData.lathe = { door, spin, lamp, s: 0, t: 0, done: false, w: 0 }; c.tag(0, 330, 560, 'tour');
};
// ---------- Faisceau de la torche de soudage ----------
// Gaz, fil, courant et commande dans une gaine de φ 16. Il part de la queue de la torche, passe dans une bride tenue par le carter de l'axe 3, puis va au dévidoir avec du mou.
//   - Support : vissé dans les deux trous M6 que FANUC réserve à l'équipement sur le carter de l'axe 3 (B-83494EN/06, § 4.2 et fig. 4.2 : 2 × M6, 9 de profondeur, à 76,5 devant
//     l'axe 3, à 39 et 45 du plan du bras ; § 3.5 : 1 kg au plus). Sa tôle déborde du côté du dévidoir : le câble longe le coude par l'extérieur, sans entrer dans la fourche du bras.
//   - Queue de la torche : elle tourne autour de l'axe 6 (raccord de puissance tournant, comme chez Bernard-Tregaskiss : le câble ne se tord pas) et porte un manchon anti-pli
//     (Abicor Binzel, LIT.9075 : ressorts de soutien aux deux bouts du faisceau). Elle se place d'après les axes 4 et 5, jamais du côté où le poignet se ferme.
//   - Longueur : 1,37 m, une longueur de catalogue des ABIROB A (4,5 pieds). Elle est constante : le câble coulisse dans la bride, le mou est entre la bride et le dévidoir.
//   - Rayon de courbure : 6 fois le diamètre (4 à 8 fois selon l'EN 50565-1, 6 chez Nexans pour les câbles de soudage H01N2-D).
//   - Tracé : devant la bride, un arc, une droite, un arc ; derrière, une tige de longueur donnée, tenue hors du robot et du poste.
// Il ne dépend que de la posture. Quand le bras passe sous le câble, celui-ci change de côté : l'image glisse alors de l'ancien tracé au nouveau (pxFaisceau).
const FAISCEAU = {
  R: 100, L: 1370, nb: 24, na: 40,                                          // rayon de courbure devant la bride, longueur, points devant et derrière elle
  bride: [78, 128, 76], lacet: 10 * DEG, demi: 12,                          // bride : centre (repère du carter de l'axe 3), lacet vers l'avant-bras, demi-longueur
  queue: [36, 69.3, 45 * DEG],                                              // bout de la queue : le long de l'axe 6, à côté de lui, inclinaison vers l'arrière
  autour: 86,                                                               // rayon où le câble tourne autour de l'avant-bras (il tient dans un rayon de 71)
  force: [0.65, 1.35], vise: 120, passes: 32,                               // tige : tangentes de départ côté bride et côté dévidoir, rayon de courbure visé (100 au moins sur le cycle), passes
  marge: 20, glisse: 0.3,                                                   // écart de l'axe du câble aux obstacles, durée d'un glissement (s)
  // obstacles, boîtes arrondies [repère, centre, demi-cotes du noyau, arrondi, faces par où sortir du noyau : −x 1, +x 2, −y 4, +y 8, −z 16, +z 32]
  corps: [['j2', [0, 0, 145], [16, 64, 155], 50, 1], ['j1', [-5, 0, 282], [30, 60, 52], 60, 63], ['j3', [7, -2, 12], [52, 42, 43], 30, 33], ['j3', [195, 0, 0], [105, 30, 30], 42, 32], ['g', [0, 0, 80], [60, 60, 70], 40, 63],      // bras, tourelle, carter de l'axe 3, avant-bras, socle
    ['g', [-250, 610, 520], [180, 340, 510], 15, 7], ['g', [-555, 440, 520], [60, 60, 500], 40, 4], ['g', [430, 0, 100], [125, 145, 96], 5, 32]],                                                                                 // source et dévidoir, bouteille, table
};
// Azimut de la queue autour de l'avant-bras (0 : dessus, 90° : côté bride). Le poignet se ferme du côté 180° − q4 si q5 > 0, −q4 sinon : la queue en reste à 60° au moins quand il est très fermé, quel que soit q4
const ftAzimut = (q4, q5) => { const x = clamp((30 - q5) / 75, 0, 1); return lerp(-0.35 * q4, 90 - 0.86 * q4, x * x * (3 - 2 * x)) * DEG; };
// Point à l'angle a (par défaut : au bout) de l'arc de rayon r parti de p le long de t et qui tourne vers w ; rend l'angle de tout l'arc
function ftArc(p, t, w, r, out, a) {
  const c = clamp(t.dot(w), -1, 1), s = Math.sqrt(1 - c * c), th = Math.acos(c); if (a === undefined) a = th;
  out.copy(p).addScaledVector(t, r * Math.sin(a)); if (s > 1e-9) { const k = r * (1 - Math.cos(a)) / s; out.addScaledVector(w, k).addScaledVector(t, -c * k); } return th;
}
// Arc, droite, arc : de p (départ le long de t) à q (départ le long de s). Rayon FAISCEAU.R, ou le plus grand qui tient quand la place manque. Range les points dans P[0…n], serrés dans les arcs
function ftArcs(u, p, t, q, s, P, n) {
  const w = u.w, m = u.m, A = u.A, B = u.B; let a = 0, b = 0, D = 0, r = FAISCEAU.R;
  const essai = r => {
    w.subVectors(q, p).normalize();
    for (let k = 0; k < 14; k++) { ftArc(p, t, w, r, A); ftArc(q, s, m.copy(w).negate(), r, B); B.sub(A); D = B.dot(w); if (D < 1) return false; w.add(B.normalize()).normalize(); }      // la droite touche les deux arcs : point fixe
    a = ftArc(p, t, w, r, A); b = ftArc(q, s, m.copy(w).negate(), r, B); D = B.sub(A).dot(w); return D >= 0 && B.lengthSq() - D * D < 1;
  };
  if (!essai(r)) { let lo = 5, hi = r; for (let k = 0; k < 7; k++) { r = (lo + hi) / 2; if (essai(r)) lo = r; else hi = r; } essai(r = lo); }
  const W1 = r * a / 60 + 6 * a, W2 = D / 60, W3 = r * b / 60 + 6 * b, W = W1 + W2 + W3;
  for (let i = 0; i <= n; i++) { const x = W * i / n; if (x < W1) ftArc(p, t, w, r, P[i], a * x / W1); else if (x < W1 + W2) P[i].copy(A).addScaledVector(w, D * (x - W1) / W2); else ftArc(q, s, m, r, P[i], W3 ? b * (W - x) / W3 : 0); }
}
// Les points P[i0…i1] remis à intervalles égaux dans X (3 nombres par point) ; rend l'intervalle
function ftRegulier(u, P, i0, i1, X) {
  const S = u.S, n = i1 - i0; S[0] = 0; for (let i = 1; i <= n; i++) S[i] = S[i - 1] + P[i0 + i].distanceTo(P[i0 + i - 1]);
  for (let i = 0, j = 0; i <= n; i++) { const x = S[n] * i / n; while (j < n - 1 && S[j + 1] < x) j++; const a = P[i0 + j], b = P[i0 + j + 1], k = S[j + 1] > S[j] ? clamp((x - S[j]) / (S[j + 1] - S[j]), 0, 1) : 0, o = 3 * (i0 + i); X[o] = lerp(a.x, b.x, k); X[o + 1] = lerp(a.y, b.y, k); X[o + 2] = lerp(a.z, b.z, k); }
  return S[n] / n;
}
// Deux points de la tige ramenés à la distance d (min : seulement s'ils sont plus près). Les deux premiers et les deux derniers points de la tige ne bougent pas : elle est tenue droite à ses bouts
function ftLien(X, i, j, i0, i1, d, min) {
  const a = 3 * i, b = 3 * j, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l2 = x * x + y * y + z * z; if (min && l2 >= d * d) return;
  const l = Math.sqrt(l2) || 1e-6, u = i > i0 + 1 && i < i1 - 1 ? 1 : 0, v = j > i0 + 1 && j < i1 - 1 ? 1 : 0; if (!(u + v)) return;
  const f = (l - d) / l / (u + v); X[a] += u * f * x; X[a + 1] += u * f * y; X[a + 2] += u * f * z; X[b] -= v * f * x; X[b + 1] -= v * f * y; X[b + 2] -= v * f * z;
}
// Tige souple X[i0…i1], par passes de projections : hors des obstacles ; rayon de courbure r au moins (deux points distants de s le long du câble sont à 2 r sin(s / 2r) au moins) ;
// raideur de flexion (différence quatrième : elle ôte les ondulations sans raccourcir le câble) ; intervalle h. libre : la longueur s'adapte (partie avant)
function ftTige(X, i0, i1, h, r, passes, corps, libre) {
  const d = k => 2 * r * Math.sin(Math.min(k * h / r, Math.PI / 2));
  for (let n = 0; ; n++) {
    if (corps && (n % 3 === 0 || n === passes)) { for (const o of corps) ftDehors(X, i0, i1, o); for (let i = i0; i <= i1; i++) X[3 * i + 2] = Math.max(X[3 * i + 2], FAISCEAU.marge); }
    if (n === passes) return;
    if (libre && n) { let l = 0; for (let i = 3 * i0; i < 3 * i1; i += 3) l += Math.hypot(X[i + 3] - X[i], X[i + 4] - X[i + 1], X[i + 5] - X[i + 2]); h = l / (i1 - i0); }
    for (let k = libre || n < passes - 8 ? 8 : 2; k >= 1; k /= 2) { const c = d(k); for (let i = i0; i + 2 * k <= i1; i++) ftLien(X, i, i + 2 * k, i0, i1, c, true); }      // les grandes boucles d'abord ; à la fin, la longueur l'emporte
    if (!libre) for (let i = 3 * i0 + 6; i < 3 * i1 - 3; i++) X[i] -= 0.13 * (X[i - 6] - 4 * X[i - 3] + 6 * X[i] - 4 * X[i + 3] + X[i + 6]);
    for (let i = i0; i < i1; i++) ftLien(X, i, i + 1, i0, i1, h, false); for (let i = i1 - 1; i >= i0; i--) ftLien(X, i, i + 1, i0, i1, h, false);
  }
}
// Sort les points de la tige d'une boîte arrondie o = { M, I : sa matrice et l'inverse, b : ligne de FAISCEAU.corps, loin : passages où la sauter }
function ftDehors(X, i0, i1, o) {
  if (o.loin > 0) { o.loin--; return; }      // rien à moins de 150 : on ne la regarde plus avant quatre passages
  const e = o.I.elements, M = o.M.elements, [, c, d, r0, faces] = o.b, r = r0 + FAISCEAU.marge; let pres = false;
  for (let i = i0 + 2; i < i1 - 1; i++) {
    const a = 3 * i, x = X[a], y = X[a + 1], z = X[a + 2], px = e[0] * x + e[4] * y + e[8] * z + e[12] - c[0], py = e[1] * x + e[5] * y + e[9] * z + e[13] - c[1], pz = e[2] * x + e[6] * y + e[10] * z + e[14] - c[2];
    const qx = Math.abs(px) - d[0], qy = Math.abs(py) - d[1], qz = Math.abs(pz) - d[2], q = Math.max(qx, qy, qz); if (q < r + 150) pres = true; if (q > r) continue;
    let gx = Math.max(qx, 0), gy = Math.max(qy, 0), gz = Math.max(qz, 0), l = Math.sqrt(gx * gx + gy * gy + gz * gz), k;
    if (l > 1e-6) { if (l >= r) continue; k = (r - l) / l; gx *= px < 0 ? -k : k; gy *= py < 0 ? -k : k; gz *= pz < 0 ? -k : k; }
    else {      // dans le noyau : par la plus proche des faces permises, toujours les mêmes, pour que le câble ne change pas de côté
      let g = -1e9; for (let j = 0; j < 6; j++) { const v = (j & 1 ? 1 : -1) * (j < 2 ? px : j < 4 ? py : pz) - d[j >> 1]; if (faces >> j & 1 && v > g) { g = v; k = j; } }
      const v = Math.min(r - g, 40) * (k & 1 ? 1 : -1); gx = k < 2 ? v : 0; gy = k > 1 && k < 4 ? v : 0; gz = k > 3 ? v : 0;
    }
    X[a] += M[0] * gx + M[4] * gy + M[8] * gz; X[a + 1] += M[1] * gx + M[5] * gy + M[9] * gz; X[a + 2] += M[2] * gx + M[6] * gy + M[10] * gz;
  }
  if (!pres) o.loin = 4;
}
// Partie avant, dans le repère du carter de l'axe 3 : si la droite coupe l'avant-bras (queue passée de l'autre côté), le câble tourne autour de lui, du côté où la queue a tourné
function ftEnroule(u, P, n, X, al) {
  let fE = Math.atan2(P[0].y, P[0].z), touche = false; fE += 2 * Math.PI * Math.round((al - fE) / (2 * Math.PI)); const fS = Math.atan2(P[n].y, P[n].z), S = u.S; if (Math.abs(fE - fS) < Math.PI / 3) return;
  for (let k = 0; k < 4; k++) {
    S[0] = 0; for (let i = 1; i <= n; i++) S[i] = S[i - 1] + P[i].distanceTo(P[i - 1]);
    for (let i = 2; i < n - 1; i++) {
      const p = P[i], r2 = p.y * p.y + p.z * p.z, r = FAISCEAU.autour * clamp((p.x - 85) / 20, 0, 1) * clamp((318 - p.x) / 25, 0, 1); if (r2 >= r * r) continue;
      const f = lerp(fE, fS, S[i] / S[n]), y = Math.sin(f), z = Math.cos(f), b = p.y * y + p.z * z, l = Math.sqrt(b * b + r * r - r2) - b; p.y += l * y; p.z += l * z; touche = true;
    }
    if (!touche) return;
    if (k < 3) for (let i = 2, a = u.A.copy(P[1]), c = u.B; i < n - 1; i++) { c.copy(P[i]); P[i].multiplyScalar(0.35).addScaledVector(a, 0.325).addScaledVector(P[i + 1], 0.325); a.copy(c); }
  }
  u.A.subVectors(P[1], P[0]).normalize(); u.B.subVectors(P[n - 1], P[n]).normalize(); const h = ftRegulier(u, P, 0, n, X);
  P[1].copy(P[0]).addScaledVector(u.A, h).toArray(X, 3); P[n - 1].copy(P[n]).addScaledVector(u.B, h).toArray(X, 3 * (n - 1)); ftTige(X, 0, n, h, 60, 30, null, true); for (let i = 0; i <= n; i++) P[i].fromArray(X, 3 * i);
}
// Faisceau redessiné pour la posture q (appelé à chaque image par wkAnim). F.P : tracé de la posture ; F.V : tracé affiché, qui s'en écarte pendant un glissement ; F.C : F.V deux fois plus fin
function pxFaisceau(R, F, q) {
  let dq = 0; if (F.q) for (let i = 0; i < q.length; i++) dq = Math.max(dq, Math.abs(q[i] - F.q[i])); if (F.q && !dq && !F.g) return;
  const P = F.P, V = F.V, C = F.C, N = P.length; let e = 0;
  if (dq || !F.q) {
    for (let i = 0; i < N; i++) F.O[i].copy(P[i]); ftTrace(R, F, q); for (let i = 0; i < N; i++) e = Math.max(e, P[i].distanceTo(F.O[i]));
    // le câble a changé de côté d'un coup : on part de l'image d'avant et on glisse. Un robot posé ailleurs (plus de 20° d'un coup) emmène son câble avec lui
    if (!F.q || dq > 20 || CALM.matches) F.g = 0; else if (e > 30 + 14 * dq) { F.g = 1; for (let i = 0; i < N; i++) F.D[i].subVectors(V[i], P[i]); }
    F.q = q.slice();
  }
  if (F.g) F.g = Math.max(0, F.g - Math.min(0.1, T.dt / 1000 || 0) / FAISCEAU.glisse); const s = F.g * F.g * (3 - 2 * F.g);
  for (let i = 0; i < N; i++) { V[i].copy(P[i]); if (s) V[i].addScaledVector(F.D[i], s); C[2 * i].copy(V[i]); } if (F.g) T.busy = true;
  for (let i = 0; i < N - 1; i++) C[2 * i + 1].addVectors(V[i], V[i + 1]).multiplyScalar(0.5625).addScaledVector(V[Math.max(i - 1, 0)], -0.0625).addScaledVector(V[Math.min(i + 2, N - 1)], -0.0625);      // milieux sur la courbe (cubique par quatre points)
  F.m.userData.maj(C);
}
// Tracé du câble (F.P), support et queue de la torche pour la posture q, dans le repère de l'atelier
function ftTrace(R, F, q) {
  const u = F.u, P = F.P, X = F.X, nb = FAISCEAU.nb, i0 = nb + 1, i1 = nb + FAISCEAU.na, n = i1 - i0, j5 = R.body.tcp.parent.parent, j3 = j5.parent.parent, J = u.J; J.j3 = j3; J.j2 = j3.parent; J.j1 = J.j2.parent; J.g = R.g3;
  j5.updateWorldMatrix(true, false); u.I.copy(R.g3.matrixWorld).invert(); for (const o of u.corps) { o.M.multiplyMatrices(u.I, J[o.b[0]].matrixWorld); o.I.copy(o.M).invert(); o.loin = 0; }
  const M = F.support.matrix.multiplyMatrices(u.I, j3.matrixWorld), al = ftAzimut(q[3], q[4]), Q = F.queue.matrix.multiplyMatrices(u.I, j5.matrixWorld).multiply(u.T.makeRotationX(-q[3] * DEG - al)); F.support.matrixWorldNeedsUpdate = F.queue.matrixWorldNeedsUpdate = true;
  // devant la bride, dans le repère du carter de l'axe 3
  u.T.copy(M).invert().multiply(Q); u.p.set(FAISCEAU.queue[0], 0, FAISCEAU.queue[1]).applyMatrix4(u.T); u.t.set(-Math.cos(FAISCEAU.queue[2]), 0, Math.sin(FAISCEAU.queue[2])).transformDirection(u.T); u.c.set(Math.cos(FAISCEAU.lacet), -Math.sin(FAISCEAU.lacet), 0); u.b.fromArray(FAISCEAU.bride); u.q.copy(u.b).addScaledVector(u.c, FAISCEAU.demi);
  ftArcs(u, u.p, u.t, u.q, u.c, P, nb); ftEnroule(u, P, nb, X, al); let L = FAISCEAU.L - 2 * FAISCEAU.demi; for (let i = 1; i <= nb; i++) L -= P[i].distanceTo(P[i - 1]); for (let i = 0; i <= nb; i++) P[i].applyMatrix4(M);
  // derrière : courbe d'Hermite dont la force des tangentes donne la longueur qui reste, puis tige
  u.q.copy(u.b).addScaledVector(u.c, -FAISCEAU.demi).applyMatrix4(M); u.c.negate().transformDirection(M);
  const pose = k => { let l = 0; for (let i = 0; i <= n; i++) { const s = i / n, a = s * s, b = a * s, p = P[i0 + i]; p.set(0, 0, 0).addScaledVector(u.q, 2 * b - 3 * a + 1).addScaledVector(u.c, (b - 2 * a + s) * k * FAISCEAU.force[0]).addScaledVector(F.but, 3 * a - 2 * b).addScaledVector(F.vers, (a - b) * k * FAISCEAU.force[1]); if (i) l += p.distanceTo(P[i0 + i - 1]); } return l; };
  let a = 100, b = 4000; for (let i = 0; i < 14; i++) { const k = (a + b) / 2; if (pose(k) < L) a = k; else b = k; }
  ftRegulier(u, P, i0, i1, X); const h = L / n; P[i0 + 1].copy(u.q).addScaledVector(u.c, h).toArray(X, 3 * (i0 + 1)); P[i1 - 1].copy(F.but).addScaledVector(F.vers, h).toArray(X, 3 * (i1 - 1));
  ftTige(X, i0, i1, h, FAISCEAU.vise, FAISCEAU.passes, u.corps, false); for (let i = i0; i <= i1; i++) P[i].fromArray(X, 3 * i);
}
// Ce que garde le faisceau d'une image à l'autre : points, tampons de calcul. but, vers : bout côté dévidoir et direction où il en sort
function ftCreer(but, vers) {
  const N = FAISCEAU.nb + FAISCEAU.na + 1, pts = (n = N) => Array.from({ length: n }, () => V3()), u = { S: new Float64Array(N), corps: FAISCEAU.corps.map(b => ({ b, loin: 0, M: new THREE.Matrix4(), I: new THREE.Matrix4() })), J: {}, I: new THREE.Matrix4(), T: new THREE.Matrix4() }; for (const k of 'ABbcmpqtw') u[k] = V3();
  return { but, vers, q: null, g: 0, P: pts(), O: pts(), V: pts(), D: pts(), C: pts(2 * N - 1), X: new Float64Array(3 * N), u, support: null, queue: null, m: null };
}
// Support vissé sur le carter de l'axe 3 (repère du carter) : deux entretoises sur les trous M6, tôle de 4 pliée devant, bride en deux demi-coques de polyamide
function ftSupport() {
  const g = new THREE.Group(), b = new THREE.Group(), [cx, cy, cz] = FAISCEAU.bride, z = 60;
  g.add(at(pxExt([[71, -52], [86, -52], [89.5, -48.5], [89.5, 104], [94, 139], [91.6, 142.6], [71.4, 146.2], [68, 143.8], [63, 118], [64.6, 113.6], [67.5, 106], [67.5, -48.5]], 4, pxm('paintD'), { b: 0.6, holes: [[76.5, -39, 3.3], [76.5, 45, 3.3]] }), 0, 0, z + 2), pxBox(3, 128, 15, pxm('paintD'), 88, 24, z + 7.5, 1));
  [-39, 45].forEach(y => g.add(at(pxRev([[6, 50.6], [6, z]], pxm('tin'), { f: 0.4, seg: 24 }), 76.5, y, 0), at(pxRev([[6, z + 4], [6, z + 5.4]], pxm('tin'), { f: 0.3, seg: 24 }), 76.5, y, 0), pxVis(5, [76.5, y, z + 5.4], [0, 0, 1], pxm('tin'))));
  const h = cz - z - 4; b.add(pxBox(2 * FAISCEAU.demi, 32, h - 0.4, pxm('abs'), 0, 0, -h / 2 - 0.2, 1.6), pxBox(2 * FAISCEAU.demi, 32, h - 0.4, pxm('abs'), 0, 0, h / 2 + 0.2, 1.6), pxBox(2 * FAISCEAU.demi - 3, 30, 2, pxm('tin'), 0, 0, h + 1, 0.6));
  [-1, 1].forEach(s => b.add(pxVis(3.4, [0, s * 11.7, h + 2], [0, 0, 1], pxm('tin')), pxRev([[8.1, s * 11], [10.4, s * 11], [10.4, s * 13.6], [8.6, s * 14.4]].sort((p, q) => p[1] - q[1]), pxm('abs'), { f: 0.5, seg: 28, ax: 'x', open: true })));
  b.rotation.z = -FAISCEAU.lacet; b.position.set(cx, cy, cz); g.add(b); return pxFondre(g);
}
// Queue de la torche (x : axe 6, z : côté du câble) : bague tournante sur le corps, coude et manchon anti-pli
function ftQueue() {
  const g = new THREE.Group(), [ex, ez] = FAISCEAU.queue, B = [[6.4, 0], [10.6, 1.4]]; for (let k = 0; k < 5; k++) B.push([10.6 - 0.35 * k, 7.6 + 4.4 * k], [9.3 - 0.35 * k, 8.2 + 4.4 * k], [9.3 - 0.35 * k, 9.8 + 4.4 * k], [10.4 - 0.35 * k, 10.4 + 4.4 * k]); B.push([8.9, 31]);
  g.add(at(pxRev([[13.1, -3.4], [17, -3.4], [17, 3.4], [13.1, 3.4], [13.1, -3.4]], pxm('aluD'), { f: 0.5, open: true, seg: 48, ax: 'x' }), 65.5, 0, 0), at(pxRev([[8.6, 15.6], [8.6, 24]], pxm('tin'), { f: 0.5, seg: 6 }), 65.5, 0, 0), pxTuyau([[65.5, 0, 22], [65.5, 0, 33], [61.4, 0, 43.9], [54, 0, 51.3], [50, 0, 55.3]], 6, pxm('aluD')),
    at(pxDir(pxRev(B, pxm('rubber'), { f: 0.3, seg: 32 }), [-1, 0, 1]), ex + 28 * Math.SQRT1_2, 0, ez - 28 * Math.SQRT1_2));
  return pxFondre(g);
}
POSTES.soudure = function (c, g) {
  const A = pxAdd(g);
  // Table de soudage perforée (trame de 25 mm) sur piètement en tube, assemblage pointé, quatre brides à visser
  const holes = []; for (let x = 315; x < 560; x += 25) for (let y = -137.5; y < 150; y += 25) if (!(x > 336 && x < 524 && Math.abs(y) < 94)) holes.push([x, y, 4]);
  A(pxPl([300, 560, -150, 150, 176, 200], pxm('oxide'), { r: 3, b: 1.2, holes }));
  [[318, -132], [542, -132], [318, 132], [542, 132]].forEach(([x, y]) => { A(pxBox(30, 30, 152, pxm('paintD'), x, y, 100, 3)); pxPied(A, x, y, 0, 26); });
  [-132, 132].forEach(y => A(pxBox(196, 24, 24, pxm('paintD'), 430, y, 60, 3))); [318, 542].forEach(x => A(pxBox(24, 236, 24, pxm('paintD'), x, 0, 60, 3)));
  A(pxPl([340, 520, -90, 90, 200, 208], pxm('steel'), { r: 1.5, b: 0.6 })); A(pxBox(140, 8, 80, pxm('steel'), 430, 0, 248, 0.8));      // tôles meulées, prêtes à souder
  [[365, -5.2], [495, -5.2], [365, 5.2], [495, 5.2]].forEach(([x, y]) => A(pxBox(7, 3.4, 3.4, pxm('cast'), x, y, 209.6, 1.4), false));     // points de pointage
  // Quatre brides plates dans la trame de la table : cale au dos, tôle de base pincée au bout, vis noyée. L'avant-bras et le poignet passent à 215 au-dessus des tôles : rien ne monte plus haut que 218
  [[315, 1], [540, -1]].forEach(([x, s]) => [-87.5, 87.5].forEach(y => {
    A(at(pxExt([[-10, -11], [31, -11], [35, -6], [35, 6], [31, 11], [-10, 11]].map(p => [s * p[0], s * p[1]]), 9, pxm('oxide'), { b: 1, holes: [[0, 0, 8.6]] }), x, y, 212.6)); A(pxBox(8, 20, 8, pxm('steel'), x - 6 * s, y, 204, 0.8)); A(pxVis(7.6, [x, y, 208.6], [0, 0, 1], pxm('tin'))); }));
  SEAMS.forEach(s => c.seg(s.a, s.b)); c.tag(430, -50, 300, 'joint Y−'); c.tag(430, 50, 300, 'joint Y+');
  // Bouteille de gaz de protection (argon / CO₂) : corps, ogive verte, robinet, détendeur à deux manomètres, tuyau ; râtelier et chaîne
  { const x = -570, y = 440; A(at(pxRev([[90, 0], [95, 6, 4], [95, 900, 40], [40, 1010, 30], [34, 1040], [34, 1052]], pxc('paint', '#7C8388'), { f: 3, seg: 48 }), x, y, 0));
    A(at(pxRev([[95.4, 880], [95.4, 900, 40], [40.4, 1010, 30], [34.4, 1040]], pxc('paint', '#2F6B45'), { f: 2, open: true, seg: 48 }), x, y, 0), false);
    A(at(pxRev([[16, 1052], [16, 1090, 3], [10, 1096], [10, 1110]], pxm('brass'), { f: 1.5, seg: 20 }), x, y, 0)); A(at(pxDir(pxRev([[10, 0], [10, 40, 2], [14, 44], [14, 70, 3]], pxm('brass'), { f: 1.5, seg: 20 }), [0, -1, 0]), x, y - 12, 1082));
    [-1, 1].forEach(s => A(at(pxDir(pxRev([[22, 0], [22, 12, 2], [18, 14]], pxm('tin'), { f: 1, seg: 28 }), [0, -1, 0]), x + s * 26, y - 70, 1100 + s * 6)));
    A(pxTuyau([[x, y - 84, 1082], [x + 10, y - 110, 1062], [x + 70, y - 110, 960], [x + 126, y - 60, 800], [x + 142, y + 10, 712], [x + 160, y + 56, 686], [x + 186, y + 60, 684]], 5, pxm('rubber'))); pxPresseEtoupe(A, [x + 201, y + 60, 684], [-1, 0, 0], 5);      // jusqu'au flanc du dévidoir
    pxPlatine(A, x, y + 113, 0, 30, pxm('paintD')); A(pxBox(30, 30, 1092, pxm('paintD'), x, y + 113, 554, 4)); [420, 840].forEach(z => A(pxBox(240, 30, 30, pxm('paintD'), x, y + 113, z, 4)));
    const mail = geo('px-maillon', () => { const k = new THREE.TorusGeometry(4.6, 1.5, 6, 14); k.scale(1.45, 1, 1); return k; }), ch = [], rc = 97.6, zc = 840;      // chaîne d'arrimage : du râtelier au râtelier, plaquée sur la moitié avant de la bouteille
    for (let k = 0; k <= 8; k++) ch.push([rc + 6 * (1 - k / 8), 94 * (1 - k / 8)]); for (let k = 1; k < 36; k++) ch.push([rc * Math.cos(k / 36 * Math.PI), -rc * Math.sin(k / 36 * Math.PI)]); for (let k = 0; k <= 8; k++) ch.push([-rc - 6 * k / 8, 94 * k / 8]);
    ch.slice(0, -1).forEach(([a, b], k) => { const [e, f] = ch[k + 1], m = at(new THREE.Mesh(mail, pxm('tin')), x + (a + e) / 2, y + (b + f) / 2, zc); m.rotation.set(k % 2 ? 0 : Math.PI / 2, 0, 0); m.rotation.order = 'ZYX'; m.rotation.z = Math.atan2(f - b, e - a); A(m); });
    [-1, 1].forEach(s => A(at(pxDir(pxRev([[4, 0], [7, 0], [7, 5], [3, 5], [3, 9]], pxm('tin'), { f: 0.4, seg: 6 }), [0, -1, 0]), x + s * 104, y + 98, zc))); }
  // Source de courant et dévidoir de fil : modèles réels (DAIHEN Welbee P352L, CM-7403) ; en attendant le pack, un volume simple
  { const at0 = new THREE.Group(); at0.add(pxBox(180, 240, 520, pxm('paintB'), 0, 0, 260, 10), pxBox(140, 2, 170, pxm('abs'), 0, -121, 385, 2)); pxOmbres(at0); at0.position.set(-250, 500, 0); g.add(at0);
    pxModele(g, 'soudage_source', { x: -250, y: 610, z: 0, attente: at0 }); pxModele(g, 'soudage_devidoir', { x: -250, y: 610, z: 646, rz: 180 });      // prise de la torche (φ 38 en x = 52, z = 115 du modèle) vers le robot, bobine derrière
    c.tag(-250, 240, 700, 'source de soudage'); }
  // Câble de masse : de la source à la pince serrée sur la table
  A(pxTuyau([[-130, 256, 190], [-130, 222, 176], [-128, 205, 90], [-112, 208, 12], [0, 236, 7], [170, 222, 7], [300, 196, 9], [346, 186, 60], [350, 184, 150], [350, 178, 186]], 5.5, pxm('rubber'))); A(at(pxDir(pxRev([[9, 0], [9, 18, 2], [6.5, 26]], pxm('abs'), { f: 0.6, seg: 24 }), [0, -1, 0]), -130, 257, 190));
  A(pxBox(22, 34, 5, pxm('brass'), 350, 148, 202.5, 1)); A(pxBox(22, 34, 5, pxm('brass'), 350, 148, 173.5, 1)); A(pxBox(22, 6, 34, pxm('brass'), 350, 166, 188, 1)); A(at(pxRev([[4, -14], [4, 0], [8, 0.4], [8, 5, 0.8]], pxm('tin'), { f: 0.4, seg: 6 }).rotateX(Math.PI), 350, 146, 171)); A(at(pxDir(pxRev([[7.5, 0], [7.5, 16, 2]], pxm('tin'), { f: 0.6, seg: 24 }), [0, 0.35, -1]), 350, 172, 194));
  // Faisceau de la torche : longueur constante, il suit le robot (wkAnim, pxFaisceau) de la queue de la torche à la prise du dévidoir, par la bride du carter de l'axe 3
  { const vers = V3(0, -1, 0.25).normalize(), F = ftCreer(V3(-302, 306, 760).addScaledVector(vers, 46), vers), m = F.m = pxTuyauVif(F.C.length - 1, 8, pxm('rubber'), pans(12)); m.castShadow = m.receiveShadow = true;
    F.support = pxOmbres(ftSupport()); F.queue = pxOmbres(ftQueue()); F.support.matrixAutoUpdate = F.queue.matrixAutoUpdate = false; g.add(m, F.support, F.queue); g.userData.torche = F;
    A(at(pxDir(pxRev([[15, 0], [15, 12, 1.5], [12, 14], [12, 40, 3], [9, 52, 2]], pxm('abs'), { f: 0.8, seg: 32 }), [0, -1, 0.25]), -302, 306, 760)); }
};

// ---------- Delta ----------
// Petit piétement inox (agroalimentaire) : quatre tubes, plateau
function pxSellette(A, b, zTop, z0 = -1000) {
  const [x0, x1, y0, y1] = b; A(pxPl([x0, x1, y0, y1, zTop - 5, zTop], pxm('inox'), { r: 5, b: 1 }));
  [[x0 + 10, y0 + 10], [x1 - 10, y0 + 10], [x0 + 10, y1 - 10], [x1 - 10, y1 - 10]].forEach(([x, y]) => { A(at(pxRev([[6, z0 + 6], [6, zTop - 5]], pxm('inox'), { f: 0.5, seg: 16 }), x, y, 0)); A(at(pxRev([[10, z0], [10, z0 + 4, 1], [6, z0 + 7]], pxm('rubber'), { f: 0.5, seg: 16 }), x, y, 0)); });
  A(pxBox(x1 - x0 - 26, 6, 6, pxm('inox'), (x0 + x1) / 2, y0 + 10, z0 + 40, 2)); A(pxBox(x1 - x0 - 26, 6, 6, pxm('inox'), (x0 + x1) / 2, y1 - 10, z0 + 40, 2));
}
POSTES.chocolats = function (c, g) {
  const A = pxAdd(g), cells = this.cells, OR = pxTexMat('dore', 8, 8, x => { x.fillStyle = '#C99B45'; x.fillRect(0, 0, 8, 8); }, { roughness: 0.38, metalness: 1 }), RG = pxc('carton', '#A81D25');      // carton doré à chaud, carton pelliculé
  c.belt(-260, -140, -300, 300, -840, false, -1000);
  pxSellette(A, [96, 284, -104, 116], -862);
  // Boîte : fond en carton rouge, calage doré à quatre alvéoles (vrais trous), caissettes, couvercle debout derrière avec son ruban
  A(pxPl([120, 260, -80, 80, -862, -852], RG, { r: 6, b: 1 }));
  A(pxPl([120, 260, -80, 80, -852, -838], RG, { r: 6, b: 0.8, cuts: [pxRR(132, 152, 3, 2).map(p => [p[0] + 190, p[1]])] }));
  A(pxPl([124, 256, -76, 76, -852, -840.2], OR, { r: 3, b: 0.4, holes: cells.map(p => [p[0], p[1], 17]) }));
  cells.forEach(p => { A(at(pxRev([[14.5, -851.9], [16.8, -841.5], [17.6, -840]], pxc('carton', '#5A3A24'), { f: 0, open: true, seg: 22 }), p[0], p[1], 0), false); A(at(new THREE.Mesh(pxCirc(16.9, 28), pxc('carton', '#4A2C1A')), p[0], p[1], -851.95), false); });
  { const lid = new THREE.Group(); lid.add(pxBox(140, 5, 146, RG, 0, 0, 73, 2), pxBox(141, 5.6, 12, OR, 0, 0, 78, 0.5), pxBox(12, 5.6, 147, OR, -30, 0, 73, 0.5));
    const tx = pxTexMat('lab-choc', 256, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#E8C56A'; x.font = 'italic bold 40px serif'; x.textAlign = 'center'; x.fillText('Chocolats', w / 2, 62); x.font = '18px serif'; x.fillText('assortiment · 4 pièces', w / 2, 96); }, { roughness: 0.4, transparent: true });
    lid.add(pxFace(80, 40, tx, 22, -2.9, 112)); lid.position.set(190, 87, -862); lid.rotation.x = -7 * DEG; pxOmbres(lid); g.add(lid); }
  c.tag(190, 0, -836, 'boîte');
};
// Caméra industrielle : boîtier à ailettes, objectif, éclairage annulaire à LED (allumé), câble
function pxCamera(A, x, y, z) {
  A(pxBox(44, 44, 58, pxm('aluB'), x, y, z + 45, 4)); for (let k = 0; k < 6; k++) A(pxBox(45, 45, 1.4, pxm('aluD'), x, y, z + 28 + k * 6.5, 0.5), false);
  A(at(pxRev([[14, z - 4], [15, z - 2], [15, z + 14], [17, z + 16]], pxm('aluD'), { f: 0.6, seg: 32 }), x, y, 0)); A(at(new THREE.Mesh(pxCirc(11, 28), pxm('glass')), x, y, z - 4.1).rotateX(Math.PI), false);
  A(at(pxRev([[20, z - 12], [34, z - 12, 1.5], [34, z - 3, 1.5], [20, z - 3], [20, z - 12]], pxm('aluD'), { f: 0.8, open: true, seg: 40 }), x, y, 0));
  const led = pxLed('#F4F8FF', 1.6); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; A(at(new THREE.Mesh(geo('pxled', () => new THREE.CircleGeometry(2.4, 10).rotateX(Math.PI)), led), x + 27 * Math.cos(a), y + 27 * Math.sin(a), z - 12.1), false); }
  A(pxRaccord([x, y + 10, z + 74], [0, 0, 1], pxm, { r: 3, ring: 'abs' })); A(pxTuyau([[x, y + 10, z + 82], [x - 6, y + 12, z + 104], [x - 60, y + 10, z + 112], [x - 105, y, z + 100]], 2.4, pxm('puN')));
}
POSTES.qualite = function (c, g) {
  const A = pxAdd(g);
  c.belt(-260, -140, -300, 300, -840, false, -1000);
  pxBac(A, 130, 250, -230, -110, -880, -960, 'paintR', -1000);
  // Potence de vision en profilés, caméra et son éclairage annulaire au-dessus du convoyeur
  pxPlatine(A, -320, 260, -1000, 22); pxProfil(A, [-320, 260, -992], [-320, 260, -640], 22); pxProfil(A, [-331, 260, -629], [-176, 260, -629], 22, [0, 1]); pxEquerre(A, [-309, 260, -640], [1, 0, 0], [0, 0, -1], 22, 16);
  A(pxTuyau([[-303, 260, -616], [-318, 262, -615], [-333.5, 262, -622], [-335, 261, -650], [-335, 260, -960], [-336, 262, -980], [-352, 270, -992], [-362, 276, -1000]], 2.4, pxm('puN'))); pxPasse(A, -362, 276, -1000, 2.4); [-700, -800, -900].forEach(z => A(pxBox(4, 7, 3, pxm('abs'), -334.5, 260, z, 0.8)));      // câble le long du montant, colliers
  A(pxBox(50, 30, 6, pxm('aluD'), -200, 260, -643, 1.5)); pxCamera(A, -200, 260, -716);
  c.tag(-200, 300, -650, 'caméra de vision'); c.tag(190, -170, -876, 'rebut');
};
POSTES.cms = function (c, g) {
  const A = pxAdd(g);
  // Carte dans son posage, empreintes étamées ; plateau alvéolé antistatique (type JEDEC) pour les composants
  pxSellette(A, [110, 290, -90, 90], -852); A(pxPl([112, 288, -88, 88, -852, -850], pxm('aluD'), { r: 3, b: 0.4 }));
  A(pxUV(pxPl([120, 280, -80, 80, -850, -846], pxCarteMat('commande', 120, -80, 160, { titre: 'AC-08C  COMMANDE',
    boites: [...SMD.map((p, k) => [p[0], p[1], 32, 20, 'L' + (k + 1)]), [190, -70, 15, 8, 'D1'], [190, 70, 15, 8, 'D2'], [262, 0, 12, 16, 'U1'], [136, 0, 11, 15, 'C1']],
    pistes: [...SMD.flatMap((p, k) => [[1.6, [p[0] + 10.4, p[1]], [p[0] + 18, p[1] - Math.sign(p[1]) * 8], [p[0] + 18, Math.sign(p[1]) * 12], [p[0] + 26, Math.sign(p[1]) * 4], [Math.max(p[0] + 30, 252), Math.sign(p[1]) * (2 + k % 2 * 3)]], [1.6, [p[0] - 10.4, p[1]], [p[0] - 18, p[1] - Math.sign(p[1]) * 8], [p[0] - 18, Math.sign(p[1]) * 10], [142, Math.sign(p[1]) * 5]]]),
      ...[0, 1, 2, 3, 4, 5].map(k => [0.5, [262 + 5, -6 + k * 2.4], [272, -6 + k * 2.4], [274, -4 + k * 2.4], [274, 22 + k * 2], [262 - k * 2, 58]]), [0.8, [190, 66], [190, 60], [240, 60], [252, 48], [252, 8]], [0.8, [190, -66], [190, -60], [240, -60], [252, -48], [252, -8]]] }), { r: 3, b: 0.3, holes: [[128, -72, 2.6], [272, -72, 2.6], [128, 72, 2.6], [272, 72, 2.6]] }), 160, 160));
  SMD.forEach(p => { [-1, 1].forEach(k => A(pxBox(5.2, 15, 0.5, pxm('tin'), p[0] + k * 10.4, p[1], -845.8, 0.2), false)); c.mark(p[0], p[1], -848, 15, 10); });
  [[190, -70], [190, 70], [262, 0], [136, 0]].forEach(([x, y], k) => A(pxBox(k < 2 ? 12 : 8, k < 2 ? 5 : 12, 3, pxm(k === 2 ? 'epoxy' : 'bronze'), x, y, -844.5, 0.6)));
  pxSellette(A, [-250, -150, -130, 130], -856);
  const tr = pxTexMat('lab-jedec', 256, 512, (x, w, h) => { x.fillStyle = '#17191C'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2E3237'; x.lineWidth = 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) x.strokeRect(22 + i * 74, 26 + j * 59, 62, 46); x.fillStyle = '#3A3F45'; x.font = '14px sans-serif'; x.fillText('ESD · JEDEC', 8, 16); }, { roughness: 0.7 });
  A(pxUV(pxPl([-250, -150, -130, 130, -856, -850], tr, { r: 3, b: 0.6 }), 100, 260)); [-90, -30, 30, 90].forEach(y => c.pocket(-200, y, -850, 13, 8, 0));
  c.tag(200, -98, -842, 'carte'); c.tag(-200, -146, -846, 'plateau');
};

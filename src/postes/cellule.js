// ---------- Équipements de cellule (src/postes/cellule.js) : colonne lumineuse, armoire, pupitre, écran de protection, portique du Delta, palettes ----------
// Colonne lumineuse : embase, mât, trois modules à diffuseur strié (matières tw : rouge, orange, vert, allumées par l'atelier), avertisseur sonore
function pxColonne(g, tw, x, y, z, sc) {
  const c = at(new THREE.Group(), x, y, z), lens = []; c.scale.setScalar(sc);
  for (let k = 0; k < 9; k++) lens.push([k % 2 ? 25 : 26, 1 + k * 5.5]);
  c.add(pxRev([[30, 0], [32, 2], [32, 8, 2], [14, 12], [14, 20]], pxm('abs'), { f: 1, seg: 32 }), pxRev([[8, 20], [8, 150]], pxm('alu'), { f: 0.3, seg: 20 }), pxRev([[14, 148], [26.8, 152, 2], [26.8, 160]], pxm('abs'), { f: 1, seg: 36 }));
  tw.forEach((m, i) => { const z0 = 160 + (2 - i) * 48; c.add(at(pxRev([[24, 0.5], ...lens, [24, 45.5]], m, { f: 0.4, seg: 40 }), 0, 0, z0), at(pxRev([[26.8, 45.5], [26.8, 48.5]], pxm('abs'), { f: 0.3, seg: 36 }), 0, 0, z0)); });
  c.add(pxRev([[26.8, 304], [26.8, 316, 2], [19, 322, 2], [19, 324]], pxm('abs'), { f: 1, seg: 36 }));
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.add(pxBox(2, 2, 8, pxm('hole'), 27 * Math.cos(a), 27 * Math.sin(a), 310, 0.4)); }
  pxOmbres(c); g.add(c); return c;
}
// Armoire de commande : socle, corps, toit débordant, deux portes sur charnières, poignée à clé, sectionneur, écran et voyants, ouïes filtrées, étiquettes, gaines
function pxArmoire(g, a0, b0, zb, z, ch) {
  const A = pxAdd(g), W = 420, D = 300, zt = z + ch, cx = a0 + W / 2, cy = b0 + D / 2, P = pxm('paint'), z1 = zb + 100, hd = zt - z1 - 16, zm = z1 + 8 + hd / 2, yf = b0 - 4.6;
  const face = (w, h, mat, x, zc, y = yf) => A(pxFace(w, h, mat, x, y, zc), false);
  A(pxBox(W - 16, D - 16, 100, pxm('paintD'), cx, cy, zb + 50, 3)); A(pxBox(W, D, zt - z1, P, cx, cy, (z1 + zt) / 2, 5)); A(pxBox(W + 14, D + 14, 10, P, cx, cy, zt + 3, 3));
  [-150, 150].forEach(dx => A(at(new THREE.Mesh(geo('pxeye', () => new THREE.TorusGeometry(9, 3, 8, 20).rotateX(Math.PI / 2)), pxm('tin')), cx + dx, cy, zt + 16)));
  A(pxBox(6, 1, hd, pxm('hole'), cx, b0 - 0.3, zm, 0.2), false);
  [a0 + 105, a0 + 315].forEach(x => A(pxBox(204, 5, hd, P, x, b0 - 2, zm, 2.5)));
  [a0 + 3, a0 + W - 3].forEach(x => [0.12, 0.5, 0.88].forEach(f => A(at(pxRev([[4.5, 0], [4.5, 40]], pxm('tin'), { f: 0.6, seg: 14 }), x, b0 - 5, z1 + 8 + hd * f - 20))));
  { const x = a0 + 228; A(pxBox(24, 6, 130, pxm('abs'), x, b0 - 7, zm, 3)); A(pxBox(15, 12, 76, pxm('abs'), x, b0 - 13, zm + 14, 4)); A(at(pxDir(pxRev([[5.5, 0], [5.5, 3, 0.8]], pxm('tin'), { f: 0.4, seg: 16 }), [0, -1, 0]), x, b0 - 10, zm - 48)); }
  { const x = a0 + 70, zc = zt - 200;                                                                           // sectionneur général cadenassable
    A(pxBox(70, 2.4, 70, pxm('paintY'), x, b0 - 5.6, zc, 2)); A(at(pxDir(pxRev([[22, 0], [22, 9, 2], [10, 11], [10, 24, 3]], pxm('paintR'), { f: 0.8, seg: 32 }), [0, -1, 0]), x, b0 - 6.6, zc)); A(pxBox(11, 9, 52, pxm('paintR'), x, b0 - 33, zc, 3)); }
  { const x = a0 + 315, zc = zt - 230;                                                                          // terminal d'exploitation et voyants
    A(pxBox(156, 6, 116, pxm('abs'), x, b0 - 6, zc, 4));
    face(136, 96, pxEcran('lab-hmi', 272, 192, (c, w, h) => { c.fillStyle = '#0E1A24'; c.fillRect(0, 0, w, h); c.fillStyle = '#1F6FB5'; c.fillRect(0, 0, w, 26); c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.fillText('CELLULE · AUTO', 8, 18);
      [['Variateurs', '#3BE37A'], ['Sécurité', '#3BE37A'], ['Air 6,1 bar', '#3BE37A'], ['Porte', '#F5A524']].forEach(([t, k], i) => { c.fillStyle = '#1A2A38'; c.fillRect(8 + (i % 2) * 132, 38 + (i >> 1) * 48, 124, 40); c.fillStyle = k; c.beginPath(); c.arc(24 + (i % 2) * 132, 58 + (i >> 1) * 48, 7, 0, 7); c.fill(); c.fillStyle = '#D5E9F5'; c.font = '14px sans-serif'; c.fillText(t, 38 + (i % 2) * 132, 63 + (i >> 1) * 48); });
      c.fillStyle = '#9FE2FF'; c.font = '13px monospace'; c.fillText('Cycle 00412   TRS 87 %', 8, 160); c.fillText('24 V  OK      400 V  OK', 8, 180); }), x, zc, b0 - 9.2);
    [['#3BE37A', 1], ['#F4F4F4', 0], ['#F5A524', 0], ['#2A62B0', 0]].forEach(([k, on], i) => { const xi = x - 51 + i * 34;
      A(at(pxDir(pxRev([[10, 0], [10, 2.4, 0.6]], pxm('tin'), { f: 0.3, seg: 20 }), [0, -1, 0]), xi, yf, zc - 84)); A(at(pxDir(pxRev([[7.5, 2], [7.5, 7, 1.5], [5, 8]], on ? pxLed(k, 0.9) : pxc('absW', k), { f: 0.5, seg: 20 }), [0, -1, 0]), xi, yf, zc - 84)); }); }
  { const x = a0 + 105, zc = z1 + 120;                                                                          // ouïe de ventilation filtrée
    A(pxBox(130, 5, 130, pxm('absG'), x, b0 - 6, zc, 4)); for (let k = 0; k < 8; k++) A(pxBox(112, 3, 6, pxm('abs'), x, b0 - 9, zc - 49 + k * 14, 1), false); }
  face(64, 56, new THREE.MeshStandardMaterial({ map: pxTex('lab-elec', 128, 112, (c, w, h) => { c.fillStyle = '#F2F2EE'; c.fillRect(0, 0, w, h); c.fillStyle = '#F2C200'; c.strokeStyle = '#111'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(64, 10); c.lineTo(118, 100); c.lineTo(10, 100); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.moveTo(70, 34); c.lineTo(52, 66); c.lineTo(64, 66); c.lineTo(56, 92); c.lineTo(80, 56); c.lineTo(67, 56); c.closePath(); c.fill(); }), roughness: 0.5 }), a0 + 70, zt - 90);
  face(120, 44, new THREE.MeshStandardMaterial({ map: pxTex('lab-arm', 240, 88, (c, w, h) => { c.fillStyle = '#D9DCDF'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E2126'; c.font = 'bold 17px sans-serif'; c.fillText('ARMOIRE DE COMMANDE', 8, 26); c.font = '15px sans-serif'; c.fillText('3 × 400 V  50 Hz  16 A  ·  IP 54', 8, 50); c.fillText('n° AC-24-0312', 8, 72); }), roughness: 0.4, metalness: 0.4 }), a0 + 105, zm + 40);
  [-40, 20].forEach(dy => A(pxTuyau([[a0 + W - 2, cy + dy, z1 + 70], [a0 + W + 46, cy + dy, z1 + 60], [a0 + W + 70, cy + dy, zb + 60], [a0 + W + 120, cy + dy - 30, zb + 15], [a0 + W + 260, cy + dy - 60, zb + 15]], 13, pxm('rubber'))));
}
// Pupitre de l'opérateur (face opérateur : +y) : socle, corps aux arêtes arrondies, porte en retrait et sa poignée, ouïes, plaque, commutateur à clé
function pxPupitre(add, m) {
  add(pxBox(560, 410, 80, m.dark, 0, 0, 40, 4)); add(pxBox(580, 430, 762, m.body, 0, 0, 461, 8));
  add(pxBox(510, 2, 650, m.dark, 0, 214.4, 470, 1), false); add(pxBox(500, 5, 640, m.body, 0, 215.5, 470, 3), false);
  add(pxBox(16, 14, 120, m.black, 222, 224, 520, 5)); [300, 470, 640].forEach(zc => add(pxBox(8, 6, 44, m.alu, -252, 219, zc, 2), false));
  for (let k = 0; k < 7; k++) add(pxBox(300, 3, 6, m.dark, -60, 218.4, 190 + k * 14, 1), false);
  [-1, 1].forEach(s => { for (let k = 0; k < 6; k++) add(pxBox(3, 220, 6, m.dark, s * 290.4, -20, 620 + k * 14, 1), false); });
  const pl = new THREE.MeshStandardMaterial({ map: pxTex('lab-rc5', 300, 80, (c, w, h) => { c.fillStyle = '#23272C'; c.fillRect(0, 0, w, h); c.fillStyle = '#E9EDF0'; c.font = 'bold 26px sans-serif'; c.fillText('AC ROBOTIQUE', 12, 34); c.fillStyle = '#F5A524'; c.font = 'bold 22px sans-serif'; c.fillText('RC-5', 12, 64); c.fillStyle = '#93A0AD'; c.font = '15px sans-serif'; c.fillText('baie de commande', 82, 63); }), roughness: 0.45, metalness: 0.3 });
  add(at(new THREE.Mesh(planeY(150, 40), pl), -150, 218.2, 745), false);
  add(at(pxDir(pxRev([[12, 0], [12, 3, 0.8], [8, 4], [8, 9, 1.5]], pxm('tin'), { f: 0.4, seg: 24 }), [0, 1, 0]), 170, 218, 745)); add(pxBox(3, 12, 14, m.black, 170, 232, 745, 1));
}
// Écran de protection : profilés rainurés, bouchons, platines vissées, équerres d'angle (les vitres en polycarbonate sont posées par buildGuard)
function pxGarde(add, m, x0, x1, y, z0, z1, n, st) {
  const sl = pxm('hole'), zc = (z0 + z1) / 2;
  for (let k = 0; k <= n; k++) { const x = x0 + k * st;
    add(pxBox(40, 40, z1 - z0, m.alu, x, y, zc, 2.5)); [-1, 1].forEach(s => add(pxBox(9, 1, z1 - z0 - 60, sl, x, y + s * 20.1, zc, 0.3), false));
    add(pxBox(42, 42, 3, pxm('abs'), x, y, z1 + 1, 1), false); add(pxBox(120, 84, 8, m.alu, x, y, z0 + 4, 2));
    [[-48, -30], [48, -30], [-48, 30], [48, 30]].forEach(([i, j]) => add(pxVis(4.5, [x + i, y + j, z0 + 8], [0, 0, 1], pxm('tin')))); }
  [[z1 - 20, 40], [z0 + 23, 30]].forEach(([z, t]) => { add(pxBox(x1 - x0 - 40, 40, t, m.alu, (x0 + x1) / 2, y, z, 2.5)); [-1, 1].forEach(s => add(pxBox(x1 - x0 - 60, 1, 9, sl, (x0 + x1) / 2, y + s * 20.1, z, 0.3), false)); });
  for (let k = 0; k < n; k++) [0, 1].forEach(e => [[z0 + 38, 1], [z1 - 40, -1]].forEach(([z, s]) => add(pxBox(34, 36, 34, pxm('aluS'), x0 + (k + e) * st + (e ? -37 : 37), y, z + s * 17, 3), false)));
}
// Portique du Delta : rainures, bouchons, équerres aux quatre nœuds (les boîtes de DELTA_SITE.boxes restent les volumes de référence)
function pxPortique(put, grp, FLOOR) {
  const B = DELTA_SITE.boxes, sl = pxm('hole'), L = [];
  [B[0], B[1]].forEach(b => { const y = (b[2] + b[3]) / 2, s = Math.sign(y), za = FLOOR + 330, zb = 235;
    L.push(pxBox(1, 10, zb - za, sl, -664.6, y, (za + zb) / 2, 0.3), pxBox(10, 1, zb - za, sl, -700, y + s * 35.4, (za + zb) / 2, 0.3), pxBox(72, 72, 4, pxm('abs'), -700, y, 307, 1));
    [[245, -1], [100, 1], [40, -1]].forEach(([z, d]) => L.push(pxBox(56, 44, 44, pxm('aluS'), -700, y - s * 57, z + d * 22, 4), pxVis(5, [-664, y - s * 57, z + d * 22], [1, 0, 0], pxm('tin')))); });
  [B[2], B[3]].forEach(b => L.push(pxBox(1, 1180, 10, sl, -664.6, 0, (b[4] + b[5]) / 2, 0.3)));
  [-640, 640].forEach(y => [[-55, -55], [55, -55], [-55, 55], [55, 55]].forEach(([i, j]) => L.push(pxVis(7, [-700 + i, y + j, FLOOR + 14], [0, 0, 1], pxm('tin')))));
  pxOmbres(put(grp(...L)));
}
// Palette en bois (dessus à zt) : trois semelles, neuf dés marqués, trois traverses, cinq planches clouées
function pxPalette(A, x0, x1, y0, y1, zt, z0 = 0) {
  const w = wkMat('#C9C2B5', { map: wkTex('wood'), r: 0.85 }), d = wkMat('#ADA392', { map: wkTex('wood'), r: 0.9 }), h = zt - z0, Z = f => z0 + h * f, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  const bx = (a0, a1, b0, b1, c0, c1, m) => A(pxBox(a1 - a0, b1 - b0, c1 - c0, m, (a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2, 1.6));
  const st = new THREE.MeshStandardMaterial({ map: pxTex('lab-epal', 96, 64, (c, W, H) => { c.fillStyle = '#B9A98C'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3B2A1C'; c.lineWidth = 4; c.beginPath(); c.ellipse(48, 32, 40, 24, 0, 0, 7); c.stroke(); c.fillStyle = '#3B2A1C'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('EPAL', 48, 40); }), roughness: 0.9 });
  [y0 + 15, ym, y1 - 15].forEach(y => bx(x0, x1, y - 15, y + 15, z0, Z(0.14), w));
  [x0 + 15, xm, x1 - 15].forEach(x => [y0 + 15, ym, y1 - 15].forEach(y => { bx(x - 15, x + 15, y - 15, y + 15, Z(0.14), Z(0.72), d); if (y < ym - 1) A(pxFace(22, 15, st, x, y0 - 0.25, Z(0.43)), false); }));
  [x0 + 15, xm, x1 - 15].forEach(x => bx(x - 15, x + 15, y0, y1, Z(0.72), Z(0.86), w));
  const D = y1 - y0, nail = geo('pxnail', () => new THREE.CircleGeometry(1.3, 8));
  [[0.122, 0.111], [0.311, 0.067], [0.5, 0.1], [0.689, 0.067], [0.878, 0.111]].forEach(([f, hw]) => { const y = y0 + D * f; bx(x0, x1, y - D * hw, y + D * hw, Z(0.86), zt, w);
    [x0 + 15, xm, x1 - 15].forEach(x => [-1, 1].forEach(s => A(at(new THREE.Mesh(nail, pxm('steelS')), x + s * 5, y + s * D * hw * 0.5, zt + 0.06), false))); });
}
POSTES.palette = function (c, g) {
  const A = pxAdd(g);
  c.belt(40, 380, -430, -330, 300, true);
  pxPalette(A, 290, 470, 170, 350, 140); [140, 280, 420].forEach((zt, k) => pxPalette(A, 540, 720, 380, 560, zt, zt - 140)); pxPalette(A, 540, 720, -240, -60, 140);
  // Palette prête à partir : huit cartons, cornières en carton, film étirable, étiquette d'expédition
  [[585, -195], [675, -195], [585, -105], [675, -105]].forEach(([x, y]) => [140, 220].forEach(z => { c.tslab(x - 40, x + 40, y - 40, y + 40, z, z + 78, 'kraft', { r: 0.85 }); A(pxBox(81, 14, 0.6, pxc('carton', '#B4925E'), x, y, z + 78.2, 0.2), false); }));
  [[541, -239], [719, -239], [541, -61], [719, -61]].forEach(([x, y]) => A(pxBox(9, 9, 158, pxc('carton', '#A58C62'), x, y, 219, 1)));
  const film = pxm('film'), f = pxBox(186, 186, 164, film, 630, -150, 221, 7); f.renderOrder = 2; A(f, false);
  [176, 221, 262].forEach(z => { const b = pxBox(187, 187, 5, film, 630, -150, z, 2); b.renderOrder = 2; A(b, false); });
  A(pxFace(64, 46, new THREE.MeshStandardMaterial({ map: pxTex('lab-exp', 256, 184, (x, w, h) => { x.fillStyle = '#FAFAF7'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; x.font = 'bold 26px sans-serif'; x.fillText('EXPÉDITION', 12, 34); x.font = '17px sans-serif'; x.fillText('Lot 24-0731 · 8 colis', 12, 62); x.fillText('Quai 3', 12, 86);
    for (let k = 0; k < 44; k++) { const wd = 1 + (k * 7 % 4); x.fillRect(12 + k * 5.2, 104, wd, 62); } }), roughness: 0.6 }), 536.4, -150, 230, 'x'), false);
  c.tag(630, -150, 320, 'palette filmée'); this.spots.forEach(s => c.mark(s[0], s[1], 140, 35, 35));
};

// Socle du bras plan 2R : semelle et platine usinées (coins arrondis, chanfreins), colonnettes épaulées à méplats, plaque constructeur (matières du robot : fantôme et écorché suivent)
function pxSocle2R(root, M, Hp, corners) {
  root.add(fi(at(pxExt(pxRR(200, 200, 14), 12, M.dark, { b: 1.6 }), 0, 0, 6), 'semelle'), fi(at(pxExt(pxRR(170, 170, 12), 10, M.dark, { b: 1.4, holes: [[0, 62, 4], [0, -62, 4], [62, 0, 4], [-62, 0, 4]] }), 0, 0, Hp + 5), 'platine'));
  corners.forEach(([x, y]) => root.add(fi(at(pxRev([[10, 12], [10, 24, 1], [7, 26], [7, Hp - 14], [10, Hp - 12], [10, Hp - 0.2]], M.alu, { f: 0.5, seg: 24 }), x, y, 0), 'colonnette')));
  const pl = new THREE.MeshStandardMaterial({ map: pxTex('lab-2r', 256, 96, (c, w, h) => { c.fillStyle = '#C9CED4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E2126'; c.font = 'bold 26px sans-serif'; c.fillText('AC-2R/350', 10, 34); c.font = '16px sans-serif'; c.fillText('bras plan 2 axes · 1 kg', 10, 60); c.fillText('n° 24-0107', 10, 82); }), roughness: 0.4, metalness: 0.5 });
  if (M.dark.opacity === 1 && !M.dark.transparent) root.add(fi(at(pxPlan(64, 24, pl, 0, 0, 0), 62, -62, 12.15), 'semelle'));
}

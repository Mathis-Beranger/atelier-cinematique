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
// La platine est alésée φ 26 au centre : le centrage du carter du CSF-8-50-2XH-F (φ 26 × 1,5, mesuré sur le modèle hd8xh) s'y emboîte, le moyeu d'entrée et l'accouplement
// la traversent. Chanfrein de 1 mm : le joint torique de la bride (φ 28,2 à 30,2) porte sur la face, au-delà du chanfrein.
function pxSocle2R(root, M, Hp, corners) {
  root.add(fi(at(pxExt(pxRR(200, 200, 14), 12, M.dark, { b: 1.6 }), 0, 0, 6), 'semelle'),
    fi(at(pxExt(pxRR(170, 170, 12), 10, M.dark, { b: 1, seg: 48, holes: [[0, 62, 4], [0, -62, 4], [62, 0, 4], [-62, 0, 5.2], [0, 0, 13]] }), 0, 0, Hp + 5), 'platine'));
  corners.forEach(([x, y]) => root.add(fi(at(pxRev([[10, 12], [10, 24, 1], [7, 26], [7, Hp - 14], [10, Hp - 12], [10, Hp - 0.2]], M.alu, { f: 0.5, seg: 24 }), x, y, 0), 'colonnette')));
  const pl = new THREE.MeshStandardMaterial({ map: pxTex('lab-2r', 256, 96, (c, w, h) => { c.fillStyle = '#C9CED4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E2126'; c.font = 'bold 26px sans-serif'; c.fillText('AC-2R/350', 10, 34); c.font = '16px sans-serif'; c.fillText('bras plan 2 axes · 1 kg', 10, 60); c.fillText('n° 24-0107', 10, 82); }), roughness: 0.4, metalness: 0.5 });
  if (M.dark.opacity === 1 && !M.dark.transparent) root.add(fi(at(pxPlan(64, 24, pl, 0, 0, 0), 62, -62, 12.15), 'semelle'));
}

// ---------- Plan 2R, étape 7 : butées, visserie des brides, repères de zéro, fiches et colliers de câble (2026-12-10) ----------
// Sources : Harmonic Drive, CSF mini (tab. 184-1 : bride carrée, sortie ; tab. 192-1 et 193-1 : vis M3 de la bride et de la sortie) et FANUC B-65302EN/01 (fig. 3 (a) :
// câbles et fiches AMP des βiS). Ce que ces documents n'impriment pas est DÉDUIT : docs/INTERIEURS.md, « Plan 2R : connecteurs, câbles, butées, visserie, repères ».

// Place un objet : origine p, axe z local le long de d, axe y local vers u (ramené perpendiculaire à d)
function r2Rep(o, p, d, u) {
  const Z = V3(d[0], d[1], d[2]).normalize(), X = V3(u[0], u[1], u[2]).cross(Z).normalize(), Y = Z.clone().cross(X);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); o.position.set(p[0], p[1], p[2]); return o;
}
// Fiche (côté moteur) et prise (côté câble) d'une liaison de moteur βiS. Repère : origine au bout du câble de la fiche, z vers la prise, y vers le détrompeur.
// Fiches relevées sur la fig. 3 (a) de B-65302EN/01 (± 1 mm) : puissance AMP D-3200M 3-179554-3 (corps 22 × 20 × 25, collerette 26 × 22 × 4,3, nez 21 × 19 × 4,7) ;
// codeur AMP D-2100D 1-1318115-6 (18 × 12,6 × 30,6). Prises : boîtiers 3-178129-6 (K240) et 1-1318118-6 (K241) ; leurs cotes (19 × 17 × 14 et 16 × 11 × 14), le
// manchon de 10 mm sur le câble et le nez de la prise (6 mm de plus) sont déduits. Rend le groupe et la longueur utile (bout de la prise).
function r2Prise(M, puiss) {
  const g = new THREE.Group(), N = M.gaine || M.cable, G = M.gaineG || N, b = (lx, ly, lz, mat, y, z) => g.add(pxBox(lx, ly, lz, mat, 0, y, z, 0.8));
  g.add(at(cyl('z', 4, 10, N, { f: 1.2 }), 0, 0, -10));                                       // manchon thermorétractable : le câble φ 6,4 entre dans la fiche
  if (puiss) {
    b(22, 20, 25, N, 0, 12.5); b(26, 22, 4.3, N, 0, 27.15); b(21, 19, 4.7, N, 0, 31.65); b(8, 2, 14, N, 10.6, 12);        // corps, collerette, nez, verrou
    b(19, 17, 14, G, 0, 40); b(7, 1.6, 8, G, 8.9, 40);                                          // prise du câble, son verrou
    g.add(at(pxRev([[4.2, 0], [2.9, 4]], G, { seg: 16 }), 0, 0, 47));
    return { g, L: 51, h: 20, w: 22 };
  }
  b(18, 12.6, 24, N, 0, 12); b(16.4, 11.4, 6.6, N, 0, 27.3); b(6, 2.2, 12, N, 7.2, 14);          // corps, nez, verrou
  b(16, 11, 14, G, 0, 36.6); b(6, 1.6, 8, G, 6.2, 36.6);
  g.add(at(pxRev([[3.8, 0], [2.6, 4]], G, { seg: 16 }), 0, 0, 43.6));
  return { g, L: 47.6, h: 12.6, w: 18 };
}
// Collier à agrafe (« P-clip ») pour un câble de rayon rc : bande d'acier autour du câble, patte à plat sur l'appui, une vis M3 (tête φ 5,5).
// Repère : z le long du câble, y vers l'appui (qui touche la bande en y = ro), x le long de la patte.
function r2Agrafe(M, rc) {
  const g = new THREE.Group(), ri = rc + 0.1, ro = ri + 0.8;
  g.add(pxRev([[ri, -3], [ro, -3], [ro, 3], [ri, 3]], M.metal, { open: true, f: 0.05, seg: 28 }), pxBox(ro + 9.6, 1.2, 6, M.metal, (ro + 9.6) / 2, ro - 0.6, 0, 0.3), pxVis(2.75, [ro + 5, ro - 1.2, 0], [0, -1, 0], M.metal));
  return g;
}
// Bride en oméga (bande pliée, deux pieds, deux vis M3) autour d'un corps de largeur w et de hauteur h posé sur l'appui. Repère : origine sur l'appui, y s'en éloigne, z le long du corps.
function r2Bride(M, w, h, l = 8) {
  const g = new THREE.Group(), t = 1.2, m = M.metal, pied = 8;
  g.add(pxBox(w + 2 * t, t, l, m, 0, h + t / 2 + 0.2, 0, 0.3));
  [-1, 1].forEach(s => g.add(pxBox(t, h + t + 0.2, l, m, s * (w / 2 + t / 2), (h + t + 0.2) / 2, 0, 0.3), pxBox(pied, t, l, m, s * (w / 2 + t + pied / 2), t / 2, 0, 0.3), pxVis(2.75, [s * (w / 2 + t + pied / 2 + 0.3), t, 0], [0, 1, 0], m)));
  return g;
}
// Lanterne du servomoteur d'un axe du 2R, sous le plat porteur (axe vertical en x, bride du moteur en fl, plat en fl + hL). Le moteur tient par les trous de sa bride, comme sur la machine
// de FANUC (B-65302EN/01, fig. 3 (a)) : β0.2iS, 2 trous φ 4,5 sur φ 46, à 45° dans le repère du moteur (le moteur est retourné : 135° et 315° dans la scène). Deux vis M4 à six pans creux
// traversent le moteur de part en part (site : M4 × 45, têtes dans les poches du flasque arrière) et se vissent dans une plaque ronde φ 58 × 8 (aluminium ; alésage φ 30 : le centrage du moteur). Quatre colonnes φ 7 (acier, goujons M4 vissés dans le plat) la relient
// au plat, sur les axes x et y (ρ = 24,5), loin des vis du moteur (135° et 315°) et des taraudages a-b de la bride du réducteur (45° et 225°, vis M3 par-dessous). Vis des colonnes : par-dessous,
// hors de l'emprise □ 40 du moteur. Tout est déduit (le 2R n'a pas de fabricant) sauf les trous de la bride du moteur. Fichier autonome : le moteur de remplacement (β0.4iS × 2/3, `Mo.s`)
// a quatre trous φ 3,7 sur φ 46,7 (bride de 4, centrage φ 33,3) : quatre vis M3, alésage φ 33,3. Les vis ne se dessinent qu'en modèle vivant (live).
function r2Lanterne(M, live, parent, x, fl, hL, Mo, mo) {
  const sc = Mo.s || 1, m = M.metal, ep = 8, rc = 24.5, col = [0, 90, 180, 270].map(a => [x + rc * Math.cos(a * DEG), rc * Math.sin(a * DEG)]);
  const mot = sc === 1 ? { ang: [135, 315], rt: 23, r: 3.5, eb: 7.4, dc: 30 } : { ang: [45, 135, 225, 315], rt: 35 * sc, r: 2.75, eb: 6 * sc, dc: 50 * sc };     // r : rayon de la tête de vis (M4 : φ 7 ; M3 : φ 5,5)
  // site : la plaque est taraudée M4 sous les deux trous du moteur (vis longues, visBrideB02)
  const tar = sc === 1 ? mot.ang.map(a => [mot.rt * Math.cos(a * DEG), mot.rt * Math.sin(a * DEG), 2]) : [];
  parent.add(fi(at(pxExt(pxDisc(29, 96), ep, M.alu, { b: 0.8, holes: [[0, 0, mot.dc / 2], ...tar] }), x, 0, fl + ep / 2), 'r2_plaque_moteur'));
  col.forEach(c => parent.add(fi(at(cyl('z', 3.5, hL - ep, m, { f: 0.4 }), c[0], c[1], fl + ep), 'r2_colonne_lanterne')));
  if (!live) return;
  const vm = fi(new THREE.Group(), 'r2_vis_moteur'), vc = fi(new THREE.Group(), 'r2_vis_colonne');
  // site : deux M4 × 45 passées par l'arrière du β0.2iS, têtes dans les poches du flasque arrière, 5,3 mm dans la plaque (visBrideB02, comme sur le SR-3iA) ;
  // fichier autonome : têtes sur la face arrière de la bride du moteur de remplacement
  if (sc === 1 && mo) visBrideB02(M, mo, 'r2_vis_moteur');
  else mot.ang.forEach(a => vm.add(pxVis(mot.r, [x + mot.rt * Math.cos(a * DEG), mot.rt * Math.sin(a * DEG), fl - mot.eb], [0, 0, -1], m)));
  col.forEach(c => vc.add(pxVis(3.5, [c[0], c[1], fl], [0, 0, -1], m)));                                                                       // têtes sous la plaque, à côté de la bride
  parent.add(vc); if (vm.children.length) parent.add(vm);
}
// Butées, visserie des deux Harmonic Drive CSF-8-50-2XH-F et repères de zéro du 2R. Platine : dessus en Hp + 10 ; plat 1 : de z1 à z1 + 12 ; plat 2 : de z2 à z2 + 10 ; L1 : entraxe.
function r2Pieces(M, root, j1, j2, Hp, z1, z2, L1) {
  const J = R2.joints, m = M.metal, vis = (g, pts, z) => pts.forEach(p => g.add(pxVis(2.75, [p[0], p[1], z], [0, 0, 1], m)));
  const grp = (parent, k) => { const g = fi(new THREE.Group(), k); parent.add(g); return g; };
  // Butées : une goupille d'acier fixe et un plot d'acier tournant, à l'opposé du zéro. Le plot touche la goupille à 3° au-delà de la limite logicielle (déduit : la
  // marge garde la limite de l'atelier, ± 170° et ± 150°, hors de portée du choc). Face plane contre goupille ronde : la demi-largeur du plot est rho·sin(180° − contact) − rayon.
  const a1 = 180 - (J[0].max + 3), a2 = 180 - (J[1].max + 3), rho1 = 42, rp1 = 2, w1 = rho1 * Math.sin(a1 * DEG) - rp1, rho2 = 32, rp2 = 4, w2 = rho2 * Math.sin(a2 * DEG) - rp2;
  grp(root, 'r2_goupille_butee').add(at(cyl('z', rp1, 22, m, { f: 0.4 }), -rho1, 0, Hp + 10));                          // φ 4 × 28, enfoncée de 6 dans la platine
  grp(j1, 'r2_plot_butee').add(pxBox(10, 2 * w1, 12, m, rho1, 0, z1 - 6, 0.5));                                           // sous le plat 1, radialement de 37 à 47
  vis(grp(j1, 'r2_vis_plot_butee'), [[rho1 - 3.3, 0], [rho1 + 3.3, 0]], z1 + 12);
  const hp2 = z2 - 4.5 - (z1 + 12);
  grp(j1, 'r2_goupille_butee').add(at(cyl('z', rp2, hp2, m, { f: 0.6 }), L1 - rho2, 0, z1 + 12));                        // φ 8, enfoncée de 6 dans le plat 1
  grp(j2, 'r2_plot_butee').add(pxBox(11, 2 * w2, 14, m, rho2, 0, z2 - 7, 0.8));
  vis(grp(j2, 'r2_vis_plot_butee'), [[rho2, -6], [rho2, 6]], z2 + 10);
  // Visserie des deux CSF-8 [HD-MINI] : bride de sortie, 4 × M3 sur φ 15,5 (tab. 193-1, 2,0 N·m), têtes sur le dessus du plat mené, qui traversent le plat (et la cale de l'axe 1)
  // jusque dans les taraudages de la sortie ; bride carrée, 2 × M3 sur φ 37,5 (tab. 192-1, 0,85 N·m) dans les taraudages a-b (45° et 225°), par-dessous : c'est le montage du catalogue
  // (« Part A », fig. 193-1), les vis traversent le plat porteur depuis la lanterne, tête sur son dessous. Deux vis de plus (déduit) dans les trous lisses c-d (135° et 315°), par-dessus.
  // Face supérieure de la bride : face côté moteur + 5,5 (tab. 184-1, F) ; l'axe 2 y est lamé de 1,32. Dessous des plats porteurs : Hp (platine) et z1 (plat 1).
  const sortie = [0, 90, 180, 270].map(a => [7.75 * Math.cos(a * DEG), 7.75 * Math.sin(a * DEG)]), bride = (x, an) => an.map(a => [x + 18.75 * Math.cos(a * DEG), 18.75 * Math.sin(a * DEG)]);
  const zb2 = z1 + 12 - Math.max(0, 24.5 - (z2 - (z1 + 12))), dessous = (g, pts, z) => pts.forEach(p => g.add(pxVis(2.75, [p[0], p[1], z], [0, 0, -1], m)));
  vis(grp(j1, 'r2_vis_sortie_hd'), sortie, z1 + 12);
  vis(grp(j2, 'r2_vis_sortie_hd'), sortie, z2 + 10);
  dessous(grp(root, 'r2_vis_bride_hd'), bride(0, [45, 225]), Hp);
  dessous(grp(j1, 'r2_vis_bride_hd'), bride(L1, [45, 225]), z1);
  vis(grp(root, 'r2_vis_bride_hd_cd'), bride(0, [135, 315]), Hp + 10 + 5.5);
  vis(grp(j1, 'r2_vis_bride_hd_cd'), bride(L1, [135, 315]), zb2 + 5.5);
  // Repères de zéro : un trait de chaque côté de l'articulation, sur +y ; alignés, l'angle est nul (pratique FANUC B-83494EN § 8.3, « scribe marks » ; place et longueur déduites)
  const trait = (g, l, x, y, z, mat) => g.add(box(0.9, l, 0.3, mat, x, y, z + 0.15));
  trait(grp(root, 'r2_repere_zero'), 9, 0, 36.5, Hp + 10, m);                                                             // platine sombre : trait clair
  const zj1 = grp(j1, 'r2_repere_zero');                                                                                  // plats clairs : trait sombre, sur la partie plane du dessus
  trait(zj1, 7, 0, 24.5, z1 + 12, M.gaine); trait(zj1, 5, L1, 25.5, z1 + 12, M.gaine);
  trait(grp(j2, 'r2_repere_zero'), 5, 0, 19.5, z2 + 10, M.gaine);
}

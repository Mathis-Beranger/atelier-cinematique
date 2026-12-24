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
function pxArmoire(g, a0, b0, zb, z, ch, zs = zb) {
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
  pxOuie(A, a0 + 105, b0 - 3.5, z1 + 120);
  face(64, 56, pxDanger(), a0 + 70, zt - 90);
  face(120, 44, pxTexMat('lab-arm', 240, 88, (c, w, h) => { c.fillStyle = '#D9DCDF'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E2126'; c.font = 'bold 17px sans-serif'; c.fillText('ARMOIRE DE COMMANDE', 8, 26); c.font = '15px sans-serif'; c.fillText('3 × 400 V  50 Hz  16 A  ·  IP 54', 8, 50); c.fillText('n° AC-24-0312', 8, 72); }, { roughness: 0.4, metalness: 0.4 }), a0 + 105, zm + 40);
  [-40, 20].forEach(dy => A(pxTuyau([[a0 + W - 2, cy + dy, z1 + 70], [a0 + W + 40, cy + dy, z1 + 62], [a0 + W + 70, cy + dy, z1 + 10], [a0 + W + 74, cy + dy, zb + 60], [a0 + W + 74, cy + dy, zs]], 13, pxm('rubber'))));
  [-40, 20].forEach(dy => { pxPresseEtoupe(A, [a0 + W, cy + dy, z1 + 70], [1, 0, 0], 11.5); pxPasse(A, a0 + W + 74, cy + dy, zs, 13); });      // les gaines plongent dans la goulotte ou le sol (cote zs)
}
// Ouïe de ventilation filtrée sur une face tournée vers −y (cote y de la face) ; pictogramme « danger électrique »
function pxOuie(A, x, y, z) { A(pxBox(130, 5, 130, pxm('absG'), x, y - 2.5, z, 4)); for (let k = 0; k < 8; k++) A(pxBox(112, 3, 6, pxm('abs'), x, y - 5.5, z - 49 + k * 14, 1), false); }
// La même, vue de loin (pupitre) : cadre et grille dessinés sur une plaque ; des lames plus fines qu'un pixel scintilleraient
const pxGrille = () => pxTexMat('lab-ouie', 512, 512, (c, w, h) => { c.fillStyle = '#5E656D'; c.fillRect(0, 0, w, h); c.fillStyle = '#A3AAB1'; c.fillRect(0, 0, w - 4, h - 5); c.fillStyle = '#8E959D'; c.fillRect(4, 5, w - 8, h - 10); for (let k = 0; k < 8; k++) { const y = 42 + k * 56, g = c.createLinearGradient(0, y, 0, y + 34); g.addColorStop(0, '#0D0F11'); g.addColorStop(0.55, '#1B1E22'); g.addColorStop(1, '#30353B'); c.fillStyle = g; c.fillRect(30, y, w - 60, 34);
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(30, y + 34, w - 60, 3); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(30, y - 3, w - 60, 3); } }, { roughness: 0.5 });
// Joint sombre de e mm autour d'une porte de l sur h : un cadre dessiné, collé sur la tôle
const pxJoint = (l, h, e = 4) => pxPlan(l + 2 * e, h + 2 * e, pxTexMat('lab-joint' + l, l + 2 * e, h + 2 * e, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#2A2E33'; c.fillRect(0, 0, W, H); c.clearRect(e + 1, e + 1, W - 2 * e - 2, H - 2 * e - 2); }, { roughness: 0.7, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 0, 0, 0);
const pxDanger = () => pxTexMat('lab-elec', 128, 112, (c, w, h) => { c.fillStyle = '#F2F2EE'; c.fillRect(0, 0, w, h); c.fillStyle = '#F2C200'; c.strokeStyle = '#111'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(64, 10); c.lineTo(118, 100); c.lineTo(10, 100); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#111'; c.beginPath(); c.moveTo(70, 34); c.lineTo(52, 66); c.lineTo(64, 66); c.lineTo(56, 92); c.lineTo(80, 56); c.lineTo(67, 56); c.closePath(); c.fill(); }, { roughness: 0.5 });
// Pupitre de l'opérateur (face opérateur : +y) : socle, caisse en tôle dont le dessus suit le plan de travail (incliné de 14°, buildStation), porte de devant et sa poignée, ouïes, plaque, commutateur à
// clé. Au dos, tourné vers le robot : porte à charnières, poignée à clé, deux ouïes filtrées, pictogramme et plaque ; sur les côtés, panneaux démontables ; au pied, l'entrée de la goulotte.
function pxPupitre(add, m) {
  const zt = y => 842 - Math.tan(14 * DEG) * y, C = [[0, 80], [215, 80], [215, zt(215)], [-215, zt(-215)], [-215, 80], [0, 80]], yb = -215, tin = pxm('tin');
  add(pxBox(560, 410, 80, m.dark, 0, 0, 40, 4)); add(pxExt(pxRound(C, 4).slice(0, -1), 580, m.body, { plane: 'yz', b: 3 }));
  add(pxBox(510, 2, 626, m.dark, 0, 214.4, 460, 1), false); add(pxBox(500, 5, 616, m.body, 0, 215.5, 460, 3), false);
  // Dos : une porte à fleur, dessinée par son joint
  [180, 480, 780].forEach(z => { add(at(pxRev([[6.5, 0], [6.5, 27], [5.6, 27.4], [5.6, 28.6], [6.5, 29], [6.5, 56]], pxm('steelS'), { f: 0.8, seg: 20 }), 263, yb - 3, z - 28)); });
  const pl = (l, h, mat, x, z) => { const p = pxPlan(l, h, mat, x, yb - 0.5, z); p.rotation.x = Math.PI / 2; add(p, false); }, jd = at(pxJoint(516, 748), 0, yb - 0.3, 487); jd.rotation.x = Math.PI / 2; add(jd, false);
  pl(30, 170, m.dark, -222, 500); add(pxBox(22, 13, 118, m.black, -222, yb - 8, 484, 5)); add(at(pxDir(pxRev([[9, 0], [9, 5, 1], [6.5, 5.6]], tin, { f: 0.4, seg: 28 }), [0, -1, 0]), -222, yb - 1, 566)); add(pxBox(1.6, 1, 7, m.black, -222, yb - 6.8, 566, 0.2), false);
  [215, 755].forEach(z => pl(136, 136, pxGrille(), 130, z));
  pl(64, 56, pxDanger(), -40, 770); pl(150, 62, pxTexMat('lab-dos', 600, 248, (c, w, h) => { c.fillStyle = '#23272C'; c.fillRect(0, 0, w, h); c.fillStyle = '#E9EDF0'; c.font = 'bold 44px sans-serif'; c.fillText('AC ROBOTIQUE  RC-5', 26, 66); c.fillStyle = '#B9C1C9'; c.font = '30px sans-serif';
    c.fillText('Baie de commande  ·  IP 54', 26, 118); c.fillText('3 × 400 V  50 Hz  16 A', 26, 162); c.fillStyle = '#F5C24A'; c.fillText('Couper l’alimentation avant d’ouvrir', 26, 212); }, { roughness: 0.45 }), -40, 690);
  // Côtés : panneaux tenus par quatre vis quart de tour ; pied : sortie des câbles vers la goulotte
  [-1, 1].forEach(s => { const j = at(pxJoint(376, 632), s * 290.3, 0, 440); j.rotation.set(Math.PI / 2, s * Math.PI / 2, 0); add(j, false); [[-172, 140], [172, 140], [-172, 740], [172, 740]].forEach(([y, z]) => add(pxVis(4.6, [s * 290, y, z], [s, 0, 0], tin))); });
  add(pxBox(196, 26, 46, m.dark, 40, yb - 4, 28, 5));
  add(pxBox(16, 14, 120, m.black, 222, 224, 520, 5)); [300, 470, 640].forEach(zc => add(pxBox(8, 6, 44, m.alu, -252, 219, zc, 2), false));
  for (let k = 0; k < 7; k++) add(pxBox(300, 3, 6, m.dark, -60, 218.4, 190 + k * 14, 1), false);
  const fe = pxTexMat('lab-fentes', 512, 192, (c, w, h) => { c.clearRect(0, 0, w, h); for (let k = 0; k < 6; k++) { const y = 8 + k * 32.5; c.fillStyle = '#17191C'; c.beginPath(); c.arc(16, y + 7, 7, Math.PI / 2, Math.PI * 1.5); c.arc(w - 16, y + 7, 7, -Math.PI / 2, Math.PI / 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(16, y + 14, w - 32, 2.5); } },
    { roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  [-1, 1].forEach(s => { const p = pxPlan(222, 83, fe, s * 290.3, -20, 655); p.rotation.set(Math.PI / 2, s * Math.PI / 2, 0); add(p, false); });
  const rc = pxTexMat('lab-rc5', 300, 80, (c, w, h) => { c.fillStyle = '#23272C'; c.fillRect(0, 0, w, h); c.fillStyle = '#E9EDF0'; c.font = 'bold 26px sans-serif'; c.fillText('AC ROBOTIQUE', 12, 34); c.fillStyle = '#F5A524'; c.font = 'bold 22px sans-serif'; c.fillText('RC-5', 12, 64); c.fillStyle = '#93A0AD'; c.font = '15px sans-serif'; c.fillText('baie de commande', 82, 63); }, { roughness: 0.45, metalness: 0.3 });
  add(at(new THREE.Mesh(planeY(150, 40), rc), -150, 218.2, 742), false);
  add(at(pxDir(pxRev([[12, 0], [12, 3, 0.8], [8, 4], [8, 9, 1.5]], pxm('tin'), { f: 0.4, seg: 24 }), [0, 1, 0]), 170, 218, 745)); add(pxBox(3, 12, 14, m.black, 170, 232, 745, 1));
}
// Écran de protection le long de x, à y : profilés rainurés, bouchons, platines boulonnées, équerres d'angle, joint noir autour de chaque vitre (les vitres sont posées par buildGuard et pxCellule).
// s : côté des profilés ; sans : montant à ne pas poser (angle commun à deux écrans)
function pxGarde(add, m, x0, x1, y, z0, z1, n, st, s = 40, sans = -1) {
  const zb = z0 + 8 + s / 2, zh = z1 - s / 2, k3 = pxm('nbr');
  for (let k = 0; k <= n; k++) { if (k === sans) continue; const x = x0 + k * st; pxProfil(add, [x, y, z0 + 8], [x, y, z1], s, [1]); pxPlatine(add, x, y, z0, s); }
  for (let k = 0; k < n; k++) { const a = x0 + k * st + s / 2, b = a + st - s, xm = (a + b) / 2, zm = (zb + zh) / 2, H = zh - zb - s;
    [zb, zh].forEach((z, i) => { pxProfil(add, [a, y, z], [b, y, z], s); const zi = z + (i ? -1 : 1) * s / 2, w = [0, 0, i ? -1 : 1];
      pxEquerre(add, [a, y, zi], [1, 0, 0], w, 0.85 * s, 0.72 * s); pxEquerre(add, [b, y, zi], [-1, 0, 0], w, 0.85 * s, 0.72 * s); add(pxBox(b - a, 8, 4, k3, xm, y, zi + (i ? -1.2 : 1.2), 1), false); });
    [a + 1.2, b - 1.2].forEach(x => add(pxBox(4, 8, H, k3, x, y, zm, 1), false)); }
}
// Grillage de protection le long de x, à y (type X-Guard d'Axelent, docs/ATELIERS.md : poteaux de 50 sur platine, panneaux de fils soudés dans un cadre de tube de 30 × 20) ; panneaux de z + 150 à z + h − 30
function pxGrillage(g, x0, x1, y, z, h, sans = -1) {
  const A = pxAdd(g), n = Math.max(1, Math.ceil((x1 - x0) / 1200)), st = (x1 - x0) / n, J = pxm('paintY'), N = pxm('paintD'), za = z + 150, zb = z + h - 30;
  for (let k = 0; k <= n; k++) { if (k === sans) continue; const x = x0 + k * st; A(pxBox(50, 50, h - 8, J, x, y, z + 8 + (h - 8) / 2, 4)); A(pxBox(51, 51, 5, pxm('abs'), x, y, z + h + 1, 1.5)); pxPlatine(A, x, y, z, 50, J); }
  for (let k = 0; k < n; k++) { const a = x0 + k * st + 33, b = a + st - 66, L = b - a, H = zb - za, xm = (a + b) / 2;
    [za + 15, zb - 15].forEach(zt => A(pxBox(L, 20, 30, N, xm, y, zt, 3))); [a + 15, b - 15].forEach(x => A(pxBox(30, 20, H, N, x, y, (za + zb) / 2, 3)));
    [za + 90, zb - 90].forEach(zt => [[a, -1], [b, 1]].forEach(([x, s]) => { A(pxBox(18, 30, 34, pxm('oxide'), x + s * 3, y, zt, 3)); A(pxVis(4.5, [x + s * 3, y - 15, zt], [0, -1, 0], pxm('tin'))); }));      // pattes de fixation au poteau
    if (machineForte()) { const f = new THREE.Mesh(geo(`px-fils|${L}|${H}`, () => pxFils(L - 58, H - 58)), N); at(f, xm, y, (za + zb) / 2); f.castShadow = false; f.receiveShadow = true; g.add(f); continue; }
    const t = fenceTex().clone(); t.needsUpdate = true; t.repeat.set((L - 58) / 200, (H - 58) / 200);
    const me = at(new THREE.Mesh(new THREE.PlaneGeometry(L - 58, H - 58).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: col('#24272C'), alphaMap: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.6 })), xm, y, (za + zb) / 2); g.add(me); }
}
// Fils soudés d'un panneau de L sur H (plan xz, centré) : verticaux φ 3 tous les 30 mm, horizontaux φ 2,5 tous les 50 mm derrière eux
function pxFils(L, H) {
  const P = [], N = [], I = [], m = 7, fil = (c, l, r, vert) => { const i0 = P.length / 3; for (let k = 0; k <= m; k++) { const a = k / m * 2 * Math.PI, u = Math.cos(a), v = Math.sin(a); [-l / 2, l / 2].forEach(t => { if (vert) { P.push(c + r * u, r * v, t); N.push(u, v, 0); } else { P.push(t, 2.7 + r * u, c + r * v); N.push(0, u, v); } }); }
    for (let k = 0; k < m; k++) { const a = i0 + 2 * k; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
  const nv = Math.round(L / 30), nh = Math.round(H / 50); for (let k = 0; k <= nv; k++) fil((k / nv - 0.5) * L, H, 1.5, true); for (let k = 0; k <= nh; k++) fil((k / nh - 0.5) * H, L, 1.25, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
// Portique du Delta, comme il se monte en profilés d'aluminium filé : montants et poutres à une rainure de 10 par face, équerres de fonderie nervurées et leurs vis M8 dans les rainures, bouchons,
// pieds. Il porte aussi le câble de la baie : une équerre de tôle tient l'embase où le robot se branche, le câble court sur la poutre haute puis descend le long du montant jusqu'à son boîtier.
// Section, visserie et câblage DÉDUITS (pratique des châssis en profilés). Les boîtes de DELTA_SITE.boxes restent les volumes de référence : posées avant lui par l'appelant, elles prennent
// ici la forme du profilé qu'elles contiennent (les poutres s'arrêtent entre les montants).
const PORTIQUE_PRISE = [-624, 0, 262];                                     // prise du câble de la baie : axe vertical, joint entre l'écrou de la fiche (dessous) et l'embase
function portiqueSection(w, h) {
  const P = [], r = [];
  [[0, -1, h], [1, 0, w], [0, 1, h], [-1, 0, w]].forEach(([nx, ny, D], k) => {
    const add = (t, d, q) => { P.push([nx * (D / 2 - d) - ny * t, ny * (D / 2 - d) + nx * t]); r.push(q); };
    [[-5, 0, 0.5], [-5, 4.5, 0.4], [-10, 4.5, 0.6], [-10, 9, 0], [-6, 13, 0.8], [6, 13, 0.8], [10, 9, 0], [10, 4.5, 0.6], [5, 4.5, 0.4], [5, 0, 0.5]].forEach(q => add(...q));
    add((k % 2 ? h : w) / 2, 0, 2.5);
  });
  return coinsRonds(P, r, 4);
}
function pxPortique(put, grp, FLOOR) {
  const B = DELTA_SITE.boxes, mil = b => [0, 1, 2].map(k => (b[2 * k] + b[2 * k + 1]) / 2), g = put(new THREE.Group()), freres = g.parent ? g.parent.children : [], seul = freres.length <= B.length + 1;      // seul : photo de l'inspecteur, sans cellule autour ; il est alors boulonné sur la table
  const pied = seul ? DELTA_SITE.tableZ : FLOOR, L = [], alu = pxm('aluS'), vis = pxm('tin'), noir = pxm('abs');
  freres.forEach(m => { const b = m.isMesh && B.find(q => mil(q).every((c, k) => Math.abs(c - m.position.getComponent(k)) < 0.01)); if (!b) return;
    if (b[3] - b[2] > 100) m.geometry = geo('portique-poutre|' + (b[5] - b[4]), () => { const u = new Usinage(); u.repere([0, -605, 0], [0, 1, 0], [1, 0, 0]).plaque(portiqueSection(70, b[5] - b[4]), 1210, { c: 0.3 }); return usineGeo(u); });
    else { const z0 = pied + (seul ? 12 : 0), H = b[5] - z0; m.geometry = geo('portique-montant|' + H, () => { const u = new Usinage(); u.repere([0, 0, -H / 2]).plaque(portiqueSection(70, 70), H, { c: 0.3 }); return usineGeo(u); }); m.position.z = z0 + H / 2; } });
  const lots = new Map(), m8 = (p, d) => { const k = d.join(); if (!lots.has(k)) lots.set(k, [d, []]); lots.get(k)[1].push(p); };            // vis M8, fondues par direction
  // Équerre de fonderie 56 × 44 × 44 : deux ailes de 7, deux joues en triangle ; origine à l'angle des deux faces d'appui, ailes le long de +y et de +z local
  const equerre = (y, z, sy, sz, x = -700) => { const o = at(usine('portique-equerre|' + sy + sz, alu, u => {
      const joue = coinsRonds([[0, 0], [44, 0], [44, 9], [9, 44], [0, 44]], [0, 2, 3, 3, 2]).map(([a, b]) => [a * sy, b * sz]);
      [-28, 22].forEach(x0 => u.repere([x0, 0, 0], [1, 0, 0], [0, 1, 0]).plaque(joue, 6, { arr: 1.2 }));
      u.repere([0, 0, 0], [0, 0, sz], [1, 0, 0]).plaque([[-22.4, 0], [22.4, 0], [22.4, 43], [-22.4, 43]].map(([a, b]) => [a, b * sy * sz]), 7, { c: 0.6, trous: [{ x: 0, y: 25 * sy * sz, r: 4.5 }] });
      u.repere([0, 0, 0], [0, sy, 0], [1, 0, 0]).plaque([[-22.4, 0], [22.4, 0], [22.4, 43], [-22.4, 43]].map(([a, b]) => [a, -b * sy * sz]), 7, { c: 0.6, trous: [{ x: 0, y: -25 * sy * sz, r: 4.5 }] });
    }), x, y, z);
    L.push(o); m8([x, y + 25 * sy, z + 7 * sz], [0, 0, sz]); m8([x, y + 7 * sy, z + 25 * sz], [0, sy, 0]); };
  [B[0], B[1]].forEach(b => { const y = (b[2] + b[3]) / 2, s = Math.sign(y), yi = y - s * 35;                                                   // yi : face du montant tournée vers l'intérieur
    [[245, -1], [100, 1], [40, -1]].forEach(([z, d]) => equerre(yi, z, -s, d));
    L.push(at(usine('portique-bouchon', noir, u => u.plaque(pxRR(70, 70, 3), 4, { arr: 1.4 })), -700, y, 305));
    if (seul) L.push(at(usine('portique-platine', alu, u => u.plaque(pxRR(180, 180, 12), 12, { c: 1.2, trous: [[-74, -74], [74, -74], [-74, 74], [74, 74]].map(([i, j]) => ({ x: i, y: j, r: 4.6 })) })), -700, y, pied));
    if (seul) { [[-74, -74], [74, -74], [-74, 74], [74, 74]].forEach(([i, j]) => m8([-700 + i, y + j, pied + 12], [0, 0, 1])); equerre(yi, pied + 12, -s, 1); equerre(y + s * 35, pied + 12, s, 1); } });
  if (!seul) [-640, 640].forEach(y => [[-55, -55], [55, -55], [-55, 55], [55, 55]].forEach(([i, j]) => L.push(pxVis(7, [-700 + i, y + j, FLOOR + 14], [0, 0, 1], vis))));
  // Câble de la baie (φ 18, comme celui du robot) : équerre de tôle vissée à la poutre haute, embase, presse-étoupe, chemin sur la poutre et le montant, colliers, boîtier
  const [px, py, pz] = PORTIQUE_PRISE, xf = -665, zt = pz + 23, xc = xf + 9.9, xb = xf + 20, yc = -654.9, xh = -714.9, zb = (seul ? pied + 12 : FLOOR + 314) + 104;      // la vis d'un collier est à 14,9 de l'axe du câble : dans la rainure
  L.push(usine('portique-tole', alu, u => { u.repere([xf, py, zt], [0, 0, 1], [1, 0, 0]).plaque(coinsRonds([[0, -36], [72, -36], [72, 36], [0, 36]], [0, 8, 8, 0]), 4, { c: 0.4, trous: [{ x: px - xf, y: 0, r: 12 }] });
      u.repere([xf, py, 245], [1, 0, 0], [0, 1, 0]).plaque(coinsRonds([[-36, 2], [36, 2], [36, 44], [-36, 44]], [6, 6, 0, 0]), 4, { c: 0.4, trous: [[-24, 30], [24, 30]].map(([x, y]) => ({ x, y, r: 3.3 })) }); }),
    ...lotVis(null, 6, 0, [[xf + 4, py - 24, 275], [xf + 4, py + 24, 275]], [1, 0, 0], vis),
    usine('portique-embase', pxm('aluD'), u => u.repere([px, py, zt], [0, 0, -1]).plaque(pxRR(42, 42, 3), 3.5, { c: 0.4 }).tour([[0, 3.5], [18.5, 3.5], [18.5, 9, 1], [16.6, 9.6], [16.6, 22.9], [0, 22.9]], { n: 40 })),
    ...lotVis(null, 3, 0, [[-16, -16], [16, -16], [-16, 16], [16, 16]].map(([i, j]) => [px + i, py + j, zt - 3.5]), [0, 0, -1], vis),
    usine('portique-pe', vis, u => u.repere([px, py, zt + 4]).plaque(cercle(0, 0, 15.6, 6), 5, { c: 0.7 }).tour([[0, 5], [12.6, 5], [12.6, 7], [0, 7]], { n: 32 }).plaque(cercle(0, 0, 15.6, 6), 9, { z: 7, c: 0.7 }).tour([[0, 16], [12.8, 16], [12.8, 20, 3], [10.4, 25, 1.4], [9.1, 25], [0, 25]], { n: 32 })),
    tube([[px, py, zt + 20], [px, py, zt + 34], [px - 4, py - 14, zt + 56], [px - 26, py - 54, zt + 64], [px - 60, py - 108, zt + 50], [xh + 4, py - 176, 319], [xh, py - 240, 314.9], [xh, -420, 314.9], ...courbeCable([xh, -490, 314.9], [0, -60, 60], [xc, yc, 210], [30, 0, 150], 16), [xc, yc, 100], [xc, yc, -200], [xc, yc, -600], [xc, yc, zb + 170], [xc + 5, yc, zb + 110], [xb, yc, zb + 60], [xb, yc, zb + 36], [xb, yc, zb + 10]], 9, pxm('rubber'), machineForte() ? 260 : 90));
  [-300, -480].forEach(y => L.push(r2Rep(r2Agrafe({ metal: vis }, 9), [xh, y, 314.9], [0, 1, 0], [0, 0, -1])));
  for (let k = 0, n = Math.ceil(-zb / 330); k <= n; k++) L.push(r2Rep(r2Agrafe({ metal: vis }, 9), [xc, yc, 190 + (zb - 10) * k / n], [0, 0, 1], [-1, 0, 0]));
  L.push(usine('portique-boitier', pxm('aluS'), u => { u.repere([xf, -640, zb - 34], [1, 0, 0], [0, 1, 0]).plaque(pxRR(58, 80, 5), 34, { arr: 1.6 }).plaque(pxRR(58, 80, 5), 6, { z: 34.4, arr: 1.6, trous: [[-23, -34], [23, -34], [-23, 34], [23, 34]].map(([x, y]) => ({ x, y, r: 2.2, R: 3.9, h: 4 })) }); }),
    ...lotVis(null, 4, 0, [[-23, -34], [23, -34], [-23, 34], [23, 34]].map(([y, z]) => [xf + 36.4, -640 + y, zb - 34 + z]), [1, 0, 0], vis),
    usine('portique-pe2', vis, u => u.repere([xb, yc, zb + 6]).plaque(cercle(0, 0, 14.6, 6), 5, { c: 0.7 }).tour([[0, 5], [11.8, 5], [11.8, 7], [0, 7]], { n: 32 }).plaque(cercle(0, 0, 14.6, 6), 8, { z: 7, c: 0.7 }).tour([[0, 15], [12, 15], [12, 19, 3], [10.2, 23, 1.2], [9.1, 23], [0, 23]], { n: 32 })));
  lots.forEach(([d, P]) => L.push(...lotVis(null, 8, 0, P, d, vis))); g.add(...L); if (g.parent) g.updateMatrixWorld(true); pxOmbres(g);
}
// Cellule d'un atelier. Bras plans : cadre de table en profilé, équerres d'angle, colonne lumineuse sur sa platine. SCARA et Delta : écrans de polycarbonate ; 6 axes : grillage. Puis marquage au sol,
// armoire de commande derrière le robot, colonne lumineuse (vert : programme en cours ; orange : à l'arrêt ; rouge : collision)
function pxCellule(R, W) {
  const g = W.g, A = pxAdd(g), C = WK_CELL[R.id], tw = W.tower = ['#E5484D', '#F5A524', '#12A06A'].map(h => new THREE.MeshStandardMaterial({ color: col(h), emissive: col(h), emissiveIntensity: 0.04, roughness: 0.4 }));
  if (!C) {
    const [a0, a1, b0, b1] = [-170, 470, -410, 410], s = 24, z = s / 2;
    [b0 + z, b1 - z].forEach(y => pxProfil(A, [a0, y, z], [a1, y, z], s, [0, 1])); [a0 + z, a1 - z].forEach(x => pxProfil(A, [x, b0 + s, z], [x, b1 - s, z], s));
    [[a0 + s, 1], [a1 - s, -1]].forEach(([x, i]) => [[b0 + s, 1], [b1 - s, -1]].forEach(([y, j]) => pxEquerre(A, [x, y, z], [i, 0, 0], [0, j, 0], 24, 17)));
    A(pxPl([a0, a0 + 58, b1 - 58, b1, s, s + 4], pxm('aluD'), { r: 4, b: 0.6 })); [[a0 + 9, b1 - 49], [a0 + 49, b1 - 9], [a0 + 9, b1 - 9]].forEach(([x, y]) => A(pxVis(3.4, [x, y, s + 4], [0, 0, 1], pxm('tin'))));
    pxColonne(g, tw, a0 + 33, b1 - 33, s + 4, 0.45); return;
  }
  const { x0, x1, y0, y1, h, z, poly } = C, m = stationMats(), Y = new THREE.Group(), B = pxAdd(Y); Y.rotation.z = Math.PI / 2; g.add(Y);      // Y : le long de y, à x = x0 (repère tourné d'un quart de tour)
  if (poly) [[A, g, x0, x1, y1, -1], [B, Y, y0, y1, -x0, 1]].forEach(([add, G, a0, a1, w, coin]) => {
    const n = Math.max(1, Math.ceil((a1 - a0) / 1200)), st = (a1 - a0) / n; pxGarde(add, m, a0, a1, w, z, z + h, n, st, 30, coin > 0 ? n : -1);
    for (let k = 0; k < n; k++) { const v = at(new THREE.Mesh(new THREE.PlaneGeometry(st - 30, h - 68).rotateX(Math.PI / 2), m.poly), a0 + (k + 0.5) * st, w, z + h / 2 + 4); v.renderOrder = 2; v.receiveShadow = true; G.add(v); }
  });
  else { pxGrillage(g, x0, x1, y1, z, h); pxGrillage(Y, y0, y1, -x0, z, h, Math.max(1, Math.ceil((y1 - y0) / 1200))); }
  [[x0 + 60, x0 + 110, y0, y1 - 60], [x0 + 60, x1, y1 - 110, y1 - 60]].forEach(b => A(pxBox(b[1] - b[0], b[3] - b[2], 0.6, m.line, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, z + 0.5, 0.2), false));      // marquage au sol
  const a0 = x0 - 700, b0 = y1 + 70, ch = Math.min(1250, h * 0.85);   // armoire au-delà du bout de la cellule : elle ne masque pas le robot depuis le pupitre
  pxArmoire(g, a0, b0, Math.min(z, hallZ(R)), z, ch, R.id === 'r6' ? 20 : undefined); pxColonne(g, tw, a0 + 360, b0 + 150, z + ch, 1);
}
// Bande sans fin d'un convoyeur autour de deux tambours : longueur L entre axes (le long de x, départ en 0), largeur w, rayon extérieur r, épaisseur t ; dessus à z = 0. u : millimètres le long de la bande / 160
function pxBande(L, w, r, t) {
  return geo(`px-bande|${L}|${w}|${r}`, () => {
    const C = [[0, 0, 0, 1, 0]], n = pans(10), P = [], N = [], T = [], I = []; let s = L;
    for (let k = 0; k <= n; k++) { const a = Math.PI / 2 - k / n * Math.PI; C.push([L + r * Math.cos(a), r * Math.sin(a) - r, Math.cos(a), Math.sin(a), s + k / n * Math.PI * r]); } s += Math.PI * r;
    for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 - k / n * Math.PI; C.push([r * Math.cos(a), r * Math.sin(a) - r, Math.cos(a), Math.sin(a), s + L + k / n * Math.PI * r]); }
    const nap = (e, d0, d1, nor) => { const i0 = P.length / 3; C.forEach(([x, z, nx, nz, u]) => [[-w / 2, d0], [w / 2, d1]].forEach(([y, d]) => { const Y = e ? e * w / 2 : y; P.push(x - nx * d, Y, z - nz * d); N.push(...nor(nx, nz)); T.push(u / 160, (e ? d : y) / 160); }));
      for (let k = 0; k + 1 < C.length; k++) { const a = i0 + 2 * k; I.push(...(e < 0 || (!e && d0) ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } };
    nap(0, 0, 0, (a, b) => [a, 0, b]); nap(0, t, t, (a, b) => [-a, 0, -b]); nap(1, 0, t, () => [0, 1, 0]); nap(-1, 0, t, () => [0, -1, 0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
  });
}
// Motoréducteur d'un convoyeur : carter de réducteur, moteur à ailettes, boîte à bornes et son câble jusqu'au sol (cote zs) ; origine sur l'axe du tambour, y vers l'extérieur
function pxMotoreducteur(A, zs, xm, teinte = 'paintB') {
  const P = pxm(teinte), n = 30, F = []; for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI, e = 0.32 * 2 * Math.PI / n; [[-1, 20.8], [-0.62, 24.6], [0.62, 24.6], [1, 20.8]].forEach(([i, r]) => F.push([+(r * Math.cos(a + i * e)).toFixed(3), +(r * Math.sin(a + i * e)).toFixed(3)])); }
  A(at(pxExt(pxRR(60, 60, 9), 6, P, { plane: 'xz', b: 1, holes: [[0, 0, 11]] }), 0, 3, 0)); [[-23, -23], [23, -23], [-23, 23], [23, 23]].forEach(([x, z]) => A(pxVis(3.6, [x, 6, z], [0, 1, 0], pxm('tin'))));
  A(pxBox(50, 32, 58, P, 0, 22, 0, 7)); [-1, 1].forEach(s => { A(at(pxDir(pxRev([[20, 0], [20, 2.4, 0.8], [15, 3.2], [15, 4.4, 0.6]], P, { f: 0.5, seg: 40 }), [s, 0, 0]), s * 24.5, 22, 0)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; A(pxVis(1.7, [s * 27, 22 + 17.4 * Math.cos(a), 17.4 * Math.sin(a)], [s, 0, 0], pxm('tin'))); } });
  A(at(pxRev([[25, 0], [27.5, 1.5], [27.5, 8], [24, 9.5]], P, { f: 0.8, seg: 48, ax: 'y' }), 0, 38, 0)); A(at(pxExt(F, 60, P, { plane: 'xz', b: 0.4 }), 0, 76, 0));
  A(at(pxRev([[25, 0], [27, 1.2], [27, 6], [26.4, 7], [26.4, 24, 5], [17, 26]], pxm('paintD'), { f: 0.8, seg: 48, ax: 'y' }), 0, 106, 0));
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; A(at(pxBox(2.4, 0.6, 8, pxm('hole'), 0, 0, 0, 0.2), 11 * Math.sin(a), 132, 11 * Math.cos(a)), false).rotation.y = a; }
  A(pxBox(38, 40, 8, P, 0, 76, 26, 2)); A(pxBox(40, 42, 20, P, 0, 76, 39, 4)); [[-15, 60], [15, 60], [-15, 92], [15, 92]].forEach(([x, y]) => A(pxVis(1.8, [x, y, 49], [0, 0, 1], pxm('tin'))));
  A(at(pxPlan(30, 17, pxTexMat('lab-mot', 240, 136, (c, w, h) => { c.fillStyle = '#D3D7DB'; c.fillRect(0, 0, w, h); c.fillStyle = '#1E2126'; c.font = 'bold 24px sans-serif'; c.fillText('3~ MOT  0,12 kW', 10, 30); c.font = '18px sans-serif'; c.fillText('230/400 V  0,72/0,42 A', 10, 58); c.fillText('n₂ 48 min⁻¹   i = 28,3', 10, 84); c.fillText('IP 55   Isol. F   S1', 10, 110); }, { roughness: 0.4, metalness: 0.4 }), 0, 0, 0), 0, 76, 49.15), false);
  const s = Math.sign(xm), zf = zs + 1; pxPresseEtoupe(A, [s * 20, 76, 38], [s, 0, 0], 2.8);
  if (zs < -90) { A(pxTuyau([[s * 30, 76, 38], [s * 44, 76, 36], [s * 56, 72, 18], [s * 62, 60, -26], [xm - s * 22, 50, -62], [xm - s * 2, 46, -84], [xm, 45, -110], [xm, 45, lerp(zf, -110, 0.5)], [xm, 45, zf]], 2.8, pxm('puN'))); pxPasse(A, xm, 45, zs, 2.8);
    [0.12, 0.5, 0.85].forEach(f => A(pxBox(9, 8, 4, pxm('abs'), xm, 43.5, lerp(-110, zf + 24, f), 1))); return; }      // le long du montant, sous colliers
  A(pxTuyau([[s * 30, 76, 38], [s * 44, 76, 36], [s * 52, 78, 20], [s * 53, 80, -14], [s * 54, 82, lerp(zf, -14, 0.55)], [s * 58, 86, lerp(zf, -14, 0.2)], [s * 60, 88, zf]], 2.8, pxm('puN'))); pxPasse(A, s * 60, 88, zs, 2.8);
}
// Convoyeur (remplace c.belt) : bande sans fin sur deux tambours, ou rouleaux libres (rouleaux), entre deux longerons ; paliers, tendeurs, guides réglables, motoréducteur, cellule photoélectrique et son câble,
// piètement en profilés. z0 : sol ou table. Le long de l'axe a ; pour un convoyeur le long de y, tout est construit dans un repère tourné d'un quart de tour (b = −x). B : ce que wkAnim fait bouger.
// sobre (établi d'accueil) : sans guides, pour que la pièce se pose sur toute la bande, et sans couleur vive à côté du robot
function pxConvoyeur(g, x0, x1, y0, y1, zt, rouleaux, z0 = 0, sobre = false) {
  const along = x1 - x0 > y1 - y0, G = new THREE.Group(), A = pxAdd(G), a0 = along ? x0 : y0, a1 = along ? x1 : y1, b0 = along ? y0 : -x1, b1 = along ? y1 : -x0, sm = along ? 1 : -1, L = a1 - a0, w = b1 - b0, bm = (b0 + b1) / 2, hz = zt - 40 - z0;
  if (!along) G.rotation.z = Math.PI / 2; g.add(G);
  const B = { tex: { offset: { x: 0 } }, along, x0, x1, y0, y1, zt, rolls: [], v: 0, s: 0, ge: 0 }; (g.userData.belts = g.userData.belts || []).push(B);
  const roll = pxm('tin').clone(), rl = (a, r, z) => { const m = along ? cyl('y', r, w - 2, roll, { c: 1, f: 0.8 }) : cyl('x', r, w - 2, roll, { c: 1, f: 0.8 }); m.position.set(...(along ? [a, bm] : [-bm, a]), z); m.userData.r = r; m.receiveShadow = true; m.castShadow = true; g.add(m); B.rolls.push(m); };
  roll.map = T.rollTex || (T.rollTex = rollTex()); roll.userData.px = undefined;
  // Longerons : profilé fin à rainure extérieure (bande), ou tôle pliée en C peinte (rouleaux)
  const ep = rouleaux ? 16 : 8, V = rouleaux ? [[0, -42], [16, -42], [16, -39.5], [2.5, -39.5], [2.5, 3.5], [16, 3.5], [16, 6], [0, 6]] : [[0, -40], [8, -40], [8, -24.5], [5, -24.5], [5, -27], [2.6, -27], [2.6, -11], [5, -11], [5, -13.5], [8, -13.5], [8, 6], [0, 6]], Lr = L + 48;
  [[b1, 1], [b0, -1]].forEach(([b, s]) => { const lg = pxExt(s > 0 ? V : V.map(p => [-p[0], p[1]]).reverse(), Lr, pxm(rouleaux ? 'paintD' : 'alu'), { plane: 'yz', b: 0 }); A(at(lg, (a0 + a1) / 2, b, zt));
    [a0 - 24, a1 + 24].forEach((a, i) => A(pxBox(2.4, ep + 0.8, 48.6, pxm('abs'), a + (i ? 1 : -1) * 1.2, b + s * ep / 2, zt - 17.5, 1), false)); });
  if (rouleaux) { const n = Math.round(L / 34); for (let k = 0; k <= n; k++) { const a = a0 + k / n * L; rl(a, 14, zt - 14); [[b1, 1], [b0, -1]].forEach(([b, s]) => { const e = at(new THREE.Mesh(geo('pxnutR', () => hexGeo(6, 5)), pxm('tin')), a, b + s * 5, zt - 14); e.rotation.x = Math.PI / 2; A(e); A(at(pxDir(pxRev([[3, 0], [3, 10, 0.6]], pxm('tin'), { f: 0.3, seg: 14 }), [0, s, 0]), a, b, zt - 14)); }); } }
  else {
    const bt = (T.beltTex || (T.beltTex = beltTex())).clone(); bt.needsUpdate = true; bt.dessin = T.beltTex.dessin; B.tex = bt; const bd = at(new THREE.Mesh(pxBande(L, w - 3, 16, 2.4), wkMat('#FFFFFF', { map: bt, r: 0.86 })), a0, bm, zt); A(bd); A(pxBox(L - 44, w - 1, 4, pxm('steelS'), (a0 + a1) / 2, bm, zt - 5, 0.6));
    [a0, a1].forEach(a => { rl(a, 13.6, zt - 16); [[b1, 1], [b0, -1]].forEach(([b, s]) => { if (a === a1 && s === sm) return;                                      // paliers à collerette, vis de tension
      const y = b + s * 8; A(at(pxExt([[-17, -12], [17, -12], [22, 0], [17, 12], [-17, 12], [-22, 0]], 7, pxm('cast'), { plane: 'xz', b: 1.2 }), a, y + s * 3.5, zt - 17)); A(at(pxDir(pxRev([[11, 0], [11, 5, 1], [7, 6], [7, 9, 0.6]], pxm('tin'), { f: 0.5, seg: 28 }), [0, s, 0]), a, y + s * 6, zt - 17)); [-16.5, 16.5].forEach(d => A(pxVis(2.6, [a + d, y + s * 7, zt - 17], [0, s, 0], pxm('tin')))); }); });
  }
  // Guides latéraux : lisse en polyéthylène sur plat d'aluminium, portée par des potences à noix de serrage
  if (!sobre) [[b1, 1], [b0, -1]].forEach(([b, s]) => { A(pxBox(L - 8, 3.4, 13, pxm('pom'), (a0 + a1) / 2, b - s * 3.7, zt + 13, 1)); A(pxBox(L - 8, 2, 8, pxm('alu'), (a0 + a1) / 2, b - s * 1, zt + 13, 0.4));
    const n = Math.max(1, Math.round(L / 240)), ye = b + s * (ep + 7); for (let k = 0; k <= n; k++) { const a = a0 + 26 + (L - 100) * k / n; A(at(pxRev([[3, 0], [3, 48, 0.6]], pxm('inox'), { f: 0.3, seg: 16 }), a, ye, zt - 26)); A(at(pxDir(pxRev([[3, 0], [3, ep + 11, 0.5]], pxm('inox'), { f: 0.3, seg: 16 }), [0, -s, 0]), a, ye + s * 4, zt + 13));
      A(pxBox(13, 13, 14, pxm('abs'), a, ye, zt + 13, 2)); A(at(pxDir(pxRev([[2.4, 0], [2.4, 4], [6.5, 4.6, 1.4], [6.5, 9, 1.6]], pxm('abs'), { f: 0.6, seg: 18 }), [1, 0, 0]), a + 6, ye, zt + 13)); A(pxBox(18, 12, 20, pxm('aluS'), a, b + s * (ep + 5.4), zt - 17, 1.6)); A(pxVis(2.6, [a + 0, b + s * (ep + 11.4), zt - 22], [0, s, 0], pxm('tin'))); } });
  // Motoréducteur au bout aval, cellule photoélectrique en face, câble dans la rainure du longeron
  const M = new THREE.Group(), bM = sm > 0 ? b1 + ep : b0 - ep; M.position.set(a1, bM, zt - 16); if (sm < 0) M.rotation.z = Math.PI; G.add(M); pxMotoreducteur(pxAdd(M), z0 - (zt - 16), hz > 90 ? -112 * sm : 60, sobre ? 'paintD' : undefined);
  { const a = a1 - 70, b = sm > 0 ? b0 - ep : b1 + ep, s = -sm, y = b + s * 9, o = sm > 0 ? b1 + ep : b0 - ep;
    A(pxBox(24, 3, 58, pxm('steelS'), a, b + s * 1.6, zt + 2, 0.8)); [-6, 6].forEach(d => A(pxVis(2.6, [a + d, b + s * 3.1, zt - 18], [0, s, 0], pxm('tin'))));
    A(pxBox(20, 12, 34, pxm(sobre ? 'absG' : 'paintY'), a, y, zt + 24, 2.4)); A(pxBox(20.4, 12.4, 5, pxm('abs'), a, y, zt + 39, 1.6)); A(at(pxDir(pxRev([[5.5, 0], [5.5, 1.6]], pxm('abs'), { f: 0.4, seg: 24 }), [0, -s, 0]), a, y - s * 6, zt + 29)); A(at(pxDir(new THREE.Mesh(pxCirc(4.4, 24), pxm('glass')), [0, -s, 0]), a, y - s * 7.7, zt + 29), false);
    A(at(pxRev([[1.7, 0], [1.7, 0.8]], pxLed('#3BE37A', 0.9), { f: 0.2, seg: 14 }), a + 6, y, zt + 41.4), false);
    A(at(pxRev([[4, 0], [5.6, -2], [5.6, -12], [3, -14]].reverse(), pxm('abs'), { f: 0.4, seg: 20 }), a, y, zt + 7)); const zf = z0 + 1, yb = b + s * (hz > 90 ? 38 : 26);
    A(pxTuyau([[a, y, zt - 6], [a, y + s, zt - 16], [a - 14, b + s * 5, zt - 30], [a - 60, b + s * 3, zt - 34], [a - 90, b + s * 8, Math.max(zf + 8, zt - 46)], [a - 100, yb, zf + Math.min(30, 0.4 * (zt - zf - 40))], [a - 100, yb + s * 2, zf]], 2, pxm('puN'))); pxPasse(A, a - 100, yb + s * 2, z0, 2);
    A(pxBox(26, 3, 50, pxm('steelS'), a, o - s * 1.6, zt + 6, 0.8)); A(pxBox(24, 4, 24, pxm(sobre ? 'absW' : 'silR'), a, o + s * 0.6 - s * 0.6, zt + 28, 1.2)); [-6, 6].forEach(d => A(pxVis(2.6, [a + d, o - s * 3.1, zt - 14], [0, -s, 0], pxm('tin')))); }
  // Piètement : montants contre les longerons, traverses et équerres ; posé bas, simples traverses sur la table
  if (hz > 90) { const n = Math.max(1, Math.round(L / 650)), zb = z0 + 26, zr = zb + hz * 0.22, d = ep + 15; for (let k = 0; k <= n; k++) { const a = lerp(a0 + 45, a1 - 112, k / n);
    [[b0, -1], [b1, 1]].forEach(([b, s]) => { const y = b + s * d; pxProfil(A, [a, y, zb], [a, y, zt - 28], 30, [1]); pxPied(A, a, y, z0, 26); A(pxBox(26, 4, 34, pxm('steelS'), a, b + s * (ep - (rouleaux ? 7 : -0.2)), zt - 46, 1));
      A(pxVis(3.6, [a, y + s * 15, zt - 38], [0, s, 0], pxm('tin'))); pxEquerre(A, [a, b + s * ep, zr + 15], [0, -s, 0], [0, 0, 1], 25, 21); });
    pxProfil(A, [a, b0 - ep, zr], [a, b1 + ep, zr], 30); } }
  else { const n = Math.max(1, Math.round(L / 240)); for (let k = 0; k <= n; k++) { const a = lerp(a0 + 30, a1 - 30, k / n); pxProfil(A, [a, b0 - 30, z0 + hz / 2], [a, b1 + 30, z0 + hz / 2], hz, [0, 1]); [b0 - 22, b1 + 22].forEach(y => A(pxVis(3, [a, y, z0 + hz - 1.4], [0, 0, 1], pxm('tin')))); } }
}
// ---------- Établi d'accueil du SCARA ----------
// Pièce à manipuler : axe tourné de Ø 22, chanfreiné, gorge de circlips et centre d'usinage en bout ; la pince le serre sous la gorge
const pxAxe = h => pxRev([[10, 0], [11, 1], [11, h - 9], [9.6, h - 8.6], [9.6, h - 6.4], [11, h - 6], [11, h - 1], [10, h], [3, h], [0, h - 2.8]], pxm('steelS'), { f: 0.15, seg: 48 });
// Inscription gravée au laser sur l'aluminium : texte sombre, fond transparent
const pxGrave = (cle, w, h, textes) => pxTexMat('lab-' + cle, w * 6, h * 6, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#2A2E33'; c.textBaseline = 'middle'; textes.forEach(([t, x, k, al]) => { c.font = `600 ${k * 6}px sans-serif`; c.textAlign = al || 'center'; c.fillText(t, x * W, H / 2); }); },
  { roughness: 0.55, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
// Porte-pièces en (x, y), dessus à zt : semelle et platine d'aluminium sur quatre entretoises, trois centreurs noirs en polyacétal (jeu de 0,6 au rayon) ; un axe attend dans les deux centreurs des bouts
function pxPortePieces(A, x, y, zt) {
  A(pxPl([x - 105, x + 105, y - 55, y + 55, 0, 8], pxm('aluS'), { r: 6, b: 1 })); A(pxPl([x - 105, x + 105, y - 55, y + 55, zt - 12, zt], pxm('aluS'), { r: 6, b: 1 }));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => { A(at(pxRev([[8, 8], [8, zt - 12]], pxm('alu'), { f: 0.8, seg: 28 }), x + i * 86, y + j * 34, 0)); A(pxVis(4.2, [x + i * 86, y + j * 34, zt])); A(pxVis(4.2, [x + i * 96, y + j * 46, 8])); });
  [-58, 0, 58].forEach(d => { A(at(pxRev([[11.6, 0], [18, 0], [18, 6, 0.8], [13.4, 6, 0.3], [11.6, 3.6], [11.6, 0]], pxm('abs'), { f: 0.3, open: true, seg: 48 }), x + d, y, zt)); if (d) A(at(pxAxe(60), x + d, y, zt)); });
  A(pxPlan(180, 10, pxGrave('porte', 180, 10, [['1', 0.178, 8], ['2', 0.5, 8], ['3', 0.822, 8]]), x, y - 30, zt + 0.1), false); A(pxPlan(90, 7, pxGrave('porte2', 90, 7, [['AXES Ø 22 h9', 0.5, 5]]), x, y + 40, zt + 0.1), false);
}
// Plaque de dépose de 120 en (x, y), dessus à zt : aluminium usiné, quatre vis à tête fraisée, cible gravée (cercle de 28 à 34)
function pxDepose(A, x, y, zt) {
  A(pxPl([x - 60, x + 60, y - 60, y + 60, 0, zt], pxm('aluS'), { r: 6, b: 1.2 }));
  [[-49, -49], [49, -49], [-49, 49], [49, 49]].forEach(([i, j]) => { A(at(new THREE.Mesh(pxCirc(5.4), pxm('oxide')), x + i, y + j, zt + 0.06), false); const h = at(new THREE.Mesh(pxCirc(2.6, 6), pxm('hole')), x + i, y + j, zt + 0.1); h.rotation.z = angleVis(x + i, y + j, zt); A(h, false); });
  const r = (a, b) => A(at(new THREE.Mesh(geo(`px-cible|${a}|${b}`, () => new THREE.RingGeometry(a, b, 72)), pxm('abs')), x, y, zt + 0.08), false); r(28, 34); r(11.4, 12);
  [0, 1, 2, 3].forEach(k => { const a = k * Math.PI / 2, t = at(new THREE.Mesh(geo('px-trait', () => new THREE.PlaneGeometry(12, 0.8)), pxm('abs')), x + 42 * Math.cos(a), y + 42 * Math.sin(a), zt + 0.08); t.rotation.z = a; A(t, false); });
}
// Table de chargement (remplace c.table) : plateau d'acier percé d'une trame, châssis en tube carré soudé, pieds réglables
function pxTable(A, x0, x1, y0, y1, zt, z0 = 0) {
  const F = pxm('paintD'), t = 16, H = []; for (let x = x0 + 40; x <= x1 - 39; x += 50) for (let y = y0 + 30; y <= y1 - 29; y += 50) H.push([x, y, 4.2]);
  A(pxPl([x0, x1, y0, y1, zt - t, zt], pxm('steelS'), { r: 5, b: 1.2, holes: H })); const X = [x0 + 28, x1 - 28], Y = [y0 + 28, y1 - 28], zc = zt - t - 17, zb = z0 + 26, zr = z0 + 70;
  X.forEach(x => Y.forEach(y => { A(pxBox(34, 34, zt - t - zb, F, x, y, (zt - t + zb) / 2, 3)); pxPied(A, x, y, z0, 26); }));
  Y.forEach(y => { [zc, zr].forEach(z => A(pxBox(X[1] - X[0] - 34, 30, 30, F, (x0 + x1) / 2, y, z, 3))); }); X.forEach(x => [zc, zr].forEach(z => A(pxBox(30, Y[1] - Y[0] - 34, 30, F, x, (y0 + y1) / 2, z, 3))));
  [[x0 + 14, y0 + 14], [x1 - 14, y0 + 14], [x0 + 14, y1 - 14], [x1 - 14, y1 - 14]].forEach(([x, y]) => A(pxVis(4.4, [x, y, zt - 0.6], [0, 0, 1])));
}
// Carton d'expédition (caisse américaine) posé en z = 0 : arêtes pliées, refente des rabats, ruban qui retombe sur les petits côtés, pictogrammes de manutention (ISO 780) et étiquette. n : numéro de colis (étiquette posée un peu de travers)
function pxCarton(lx, ly, lz, n = 0) {
  const g = new THREE.Group(), mk = 'kraft', K = PX.mats[mk] || (PX.mats[mk] = Object.assign(wkMat('#FFFFFF', { map: wkTex('kraft'), r: 0.85 }), {})), R = pxc('carton', '#B99763'), N = pxc('carton', '#6B5231'), t = 0.45, w = Math.min(16, 0.2 * ly), hr = Math.min(26, 0.32 * lz);
  K.userData.px = mk; g.add(rbox(lx, ly, lz, K, 0, 0, lz / 2, 2.2));
  g.add(pxBox(lx - 2, 0.5, 0.3, N, 0, 0, lz, 0.05)); [-1, 1].forEach(s => g.add(pxBox(0.3, ly - 3, 0.5, N, s * lx / 2, 0, lz - 3.4, 0.05)));
  g.add(pxBox(lx + 2 * t, w, t, R, 0, 0, lz + t / 2, 0.1)); [-1, 1].forEach(s => g.add(pxBox(t, w, hr, R, s * (lx / 2 + t / 2), 0, lz - hr / 2 + t, 0.1)));
  const M = pxTexMat('lab-colis', 512, 256, (x, W, H) => {
    x.clearRect(0, 0, W, H); x.fillStyle = '#FBFAF6'; x.fillRect(0, 0, 256, 176); x.fillStyle = '#16181B'; x.font = 'bold 21px sans-serif'; x.fillText('LOT 24-118', 12, 28); x.font = '13px sans-serif'; ['Bac 40 × 30 — réf. 7731', 'Quai 3 · ligne B', 'Poids brut 1,8 kg'].forEach((s, k) => x.fillText(s, 12, 52 + k * 17)); x.fillRect(0, 98, 256, 2);
    for (let u = 14, k = 0; u < 236; k++) { const e = 1 + (k * 7 % 4); if (k % 2 === 0) x.fillRect(u, 108, e, 48); u += e + 1; } x.font = '12px monospace'; x.fillText('3 760123 451187', 60, 170);
    x.strokeStyle = x.fillStyle = 'rgba(58,40,22,0.86)'; x.lineWidth = 5; [[300, 0], [390, 0]].forEach(([a]) => { x.beginPath(); x.moveTo(a, 110); x.lineTo(a, 46); x.moveTo(a - 16, 66); x.lineTo(a, 40); x.lineTo(a + 16, 66); x.stroke(); }); x.fillRect(276, 116, 138, 6);      // haut
    x.beginPath(); x.moveTo(446, 40); x.lineTo(490, 40); x.quadraticCurveTo(490, 80, 468, 84); x.quadraticCurveTo(446, 80, 446, 40); x.fill(); x.fillRect(465, 82, 6, 30); x.fillRect(450, 112, 36, 7);                                                                           // fragile
    x.font = 'bold 24px sans-serif'; x.fillText('FRAGILE', 330, 160); x.font = '15px sans-serif'; x.fillText('300 × 200 · 1.40 BC', 322, 184);
  }, { roughness: 0.75, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 });
  const h = Math.min(0.46 * lz, 34), q = (u0, u1, v0, v1, l, x, s, rz) => { const p = new THREE.Mesh(geo(`px-colis|${[u0, u1, v0, v1, l]}`, () => { const k = new THREE.PlaneGeometry(l, l * (v1 - v0) / (u1 - u0) / 2), U = k.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, lerp(u0, u1, U.getX(i)), lerp(v0, v1, U.getY(i))); return k; }), M);
    p.rotation.set(Math.PI / 2, s > 0 ? Math.PI : 0, rz); p.position.set(s > 0 ? -x : x, s * (ly / 2 + 0.25), lz * 0.45); g.add(p); };
  [-1, 1].forEach(s => { q(0, 0.5, 0.3125, 1, h * 1.45, -0.2 * lx, s, (n * 37 % 7 - 3) * 0.008); q(0.52, 0.98, 0.25, 0.88, h * 1.45, 0.24 * lx, s, 0); });
  g.children.forEach((m, i) => { m.userData.plat = i > 0; });      // refente, ruban, étiquettes : plaqués sur la caisse, sans ombre propre
  return g;
}
// Piètement d'une table (établi, table à dessin, table du Delta) : montants en tube carré, ceinture sous le plateau, traverses basses, pieds réglables ; de zh (sous le plateau) à zb (sol). pts : coins [x0 y0, x1 y0, x0 y1, x1 y1]
function pxPiedsTable(pts, s, zh, zb, mat) {
  const g = new THREE.Group(), [x0, y0] = pts[0], [x1, y1] = pts[3], r = 0.62 * s, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  pts.forEach(([x, y]) => g.add(rbox(s, s, zh - zb - 30, mat, x, y, (zh + zb + 30) / 2, 4), at(pxRev([[0.62 * s, 0], [0.66 * s, 2], [0.66 * s, 8], [0.24 * s, 13], [0.17 * s, 14], [0.17 * s, 22], [0.32 * s, 22.4], [0.32 * s, 31]], mat, { f: 0.8, seg: 24 }), x, y, zb)));
  [zh - r / 2, zb + 150].forEach((z, k) => { [y0, y1].forEach(y => g.add(rbox(x1 - x0 - s, r, r, mat, xm, y, z, 3))); (k ? [x0] : [x0, x1]).forEach(x => g.add(rbox(r, y1 - y0 - s, r, mat, x, ym, z, 3))); });
  return pxFondre(g);
}
// Palette en bois (dessus à zt) : trois semelles, neuf dés marqués, trois traverses, cinq planches clouées
function pxPalette(A, x0, x1, y0, y1, zt, z0 = 0) {
  const w = wkMat('#C9C2B5', { map: wkTex('wood'), r: 0.85 }), d = wkMat('#ADA392', { map: wkTex('wood'), r: 0.9 }), h = zt - z0, Z = f => z0 + h * f, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
  const bx = (a0, a1, b0, b1, c0, c1, m) => A(pxBox(a1 - a0, b1 - b0, c1 - c0, m, (a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2, 1.6));
  const st = pxTexMat('lab-epal', 96, 64, (c, W, H) => { c.fillStyle = '#B9A98C'; c.fillRect(0, 0, W, H); c.strokeStyle = '#3B2A1C'; c.lineWidth = 4; c.beginPath(); c.ellipse(48, 32, 40, 24, 0, 0, 7); c.stroke(); c.fillStyle = '#3B2A1C'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('EPAL', 48, 40); }, { roughness: 0.9 });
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
  const pile = (a, b, zt) => [zt - 70, zt].forEach(z => pxPalette(A, a, a + 180, b, b + 180, z, z - 70)); pile(290, 170, 140); [140, 280, 420].forEach(zt => pile(540, 380, zt)); pile(540, -240, 140);      // palettes de 70, par deux : le dessus reste à 140
  // Palette prête à partir : huit cartons, cornières en carton, film étirable, étiquette d'expédition
  [[585, -195], [675, -195], [585, -105], [675, -105]].forEach(([x, y]) => [140, 220].forEach(z => A(at(pxCarton(80, 80, 78, Math.round(x + y + z)), x, y, z))));
  [[541, -239], [719, -239], [541, -61], [719, -61]].forEach(([x, y]) => A(pxBox(9, 9, 158, pxc('carton', '#A58C62'), x, y, 219, 1)));
  const film = pxm('film'), f = pxBox(186, 186, 164, film, 630, -150, 221, 7); f.renderOrder = 2; A(f, false);
  [176, 221, 262].forEach(z => { const b = pxBox(187, 187, 5, film, 630, -150, z, 2); b.renderOrder = 2; A(b, false); });
  A(pxFace(64, 46, pxTexMat('lab-exp', 256, 184, (x, w, h) => { x.fillStyle = '#FAFAF7'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; x.font = 'bold 26px sans-serif'; x.fillText('EXPÉDITION', 12, 34); x.font = '17px sans-serif'; x.fillText('Lot 24-0731 · 8 colis', 12, 62); x.fillText('Quai 3', 12, 86);
    for (let k = 0; k < 44; k++) { const wd = 1 + (k * 7 % 4); x.fillRect(12 + k * 5.2, 104, wd, 62); } }, { roughness: 0.6 }), 536.4, -150, 230, 'x'), false);
  c.tag(630, -150, 320, 'palette filmée'); this.spots.forEach(s => c.mark(s[0], s[1], 140, 35, 35));
};

// Socle du bras plan 2R (déduit : le 2R n'a pas de fabricant ; pratique des bancs de laboratoire) : semelle et platine anodisées noires, deux flasques usinés dans l'épaisseur (cadre de 12,
// voile de 8 autour d'une grande fenêtre par où l'on voit le moteur), vis ISO 4762 noyées dans leurs lamages. Les vis des flasques dans la semelle sont par-dessous : invisibles.
// La platine est alésée φ 26 au centre : le centrage du carter du CSF-8-50-2XH-F (φ 26 × 1,5, mesuré sur le modèle hd8xh) s'y emboîte, le moyeu d'entrée et l'accouplement
// la traversent. Chanfrein de 1 mm : le joint torique de la bride (φ 28,2 à 30,2) porte sur la face, au-delà du chanfrein.
const R2_YF = 74, R2_BUTEE = { rho: 79, ang: 165, r: 3 };                    // flasques : plan milieu ; goupille de butée de l'axe 1 : rayon, angle dans le repère de la platine, rayon de la goupille
function pxSocle2R(root, M, Hp) {
  const alu = (o, k, ex) => { o.userData.coupe = 'alu'; if (ex) o.userData.ex = ex; root.add(fi(o, k)); return o; }, coins = [[-88, -88], [88, -88], [-88, 88], [88, 88]], vf = [-64, 0, 64].flatMap(x => [[x, -R2_YF], [x, R2_YF]]), b = R2_BUTEE;
  alu(usine('2r-semelle', M.anod, u => u.plaque(pxRR(200, 200, 12, machineForte() ? 24 : 7), 12, { c: 1.2, trous: coins.map(([x, y]) => ({ x, y, r: 3.3, R: 5.5, h: 6.8 })) })), 'semelle', [[0, 0, -1], 40, 0]);
  alu(at(usine('2r-platine', M.anod, u => u.plaque(pxRR(170, 170, 12, machineForte() ? 24 : 7), 10, { c: 1, trous: [{ x: 0, y: 0, r: 13, c: 1, n: 48 }, { x: -62, y: 0, r: 5.2, c: 0.5, n: 24 }, ...vf.map(([x, y]) => ({ x, y, r: 2.75, R: 5, h: 5.7 })),
    ...polaire(18.75, [45, 225]).map(([x, y]) => ({ x, y, r: 1.7 })), ...polaire(18.75, [135, 315]).map(([x, y]) => ({ x, y, r: 1.6, prof: 6 })), ...polaire(25, [0, 90, 180, 270]).map(([x, y]) => ({ x, y, r: 2.05, prof: 8, bas: true })), ...polaire(b.rho, [b.ang]).map(([x, y]) => ({ x, y, r: b.r + 0.05, prof: 6.2, n: 20 }))] })), 0, 0, Hp), 'platine');
  // Flasque : contour en I (pieds et semelle haute larges, taille cintrée), poche de 4 sur la face extérieure, fenêtre
  const H = Hp - 12, I = coinsRonds([[-78, 0], [78, 0], [78, 15], [66, 36], [66, H - 36], [78, H - 15], [78, H], [-78, H], [-78, H - 15], [-66, H - 36], [-66, 36], [-78, 15]], [3, 3, 8, 18, 18, 8, 3, 3, 8, 18, 18, 8]);
  const V = coinsRonds([[-71, 7], [71, 7], [71, 13], [59, 34], [59, H - 38], [66, H - 22], [66, H - 14], [-66, H - 14], [-66, H - 22], [-59, H - 38], [-59, 34], [-71, 13]], [3, 3, 6, 18, 18, 6, 3, 3, 6, 18, 18, 6]);   // poche : la semelle haute reste pleine, les vis de la platine s'y vissent
  [-1, 1].forEach(s => alu(r2Rep(usine('2r-flasque', M.usin, u => u.plaque(I, 12, { c: 0.8, chant: { n: [0, 1], trous: [-64, 0, 64].map(x => ({ x, r: 2.55, prof: 12 })) }, poches: [{ P: V, h: 4, f: 1.5, arr: true, dans: [coinsRonds([[-49, 34], [49, 34], [49, H - 24], [-49, H - 24]], 16)] }] })), [0, s * (R2_YF - 6), 12], [0, s, 0], [0, 0, 1]), 'flasque', [[0, s, 0], 45, 0]));
  if (M === T.M) {      // pas sur le fantôme (T.G) ; ne pas lire l’opacité de M.dark : elle change en écorché et en schéma
    const k = machineForte() ? 5 : 1, pl = pxTexMat('lab-2r', 256 * k, 80 * k, c => { c.scale(k, k); c.fillStyle = '#C9CED4'; c.fillRect(0, 0, 256, 80); c.fillStyle = c.strokeStyle = '#14161A'; c.font = 'bold 25px sans-serif'; c.fillText('AC-2R/350', 22, 29); c.font = '15px sans-serif'; c.fillText('bras plan 2 axes · 1 kg', 22, 50); c.fillText('n° 24-0107', 22, 70); c.lineWidth = 1.2; c.strokeRect(3, 3, 250, 74); }, { roughness: 0.4, metalness: 0.5 });      // machine forte : cinq points par point, le texte reste net en gros plan
    groupePose(root, 'marquage', [[0, -1, 0], 45, 0]).add(r2Rep(pxPlan(51.4, 15.4, pl, 0, 0, 0), [0, -R2_YF - 2.62, 12 + 20.5], [0, -1, 0], [0, 0, 1]),      // plaque constructeur : tôle de 0,6 au fond de la poche du flasque avant, deux rivets
      usine('2r-plaque', M.usin, u => { u.repere([0, -R2_YF - 2, 12 + 20.5], [0, -1, 0], [1, 0, 0]).plaque(pxRR(52, 16, 1), 0.6, { c: 0.15 }); [-23.6, 23.6].forEach(x => u.repere([x, -R2_YF - 2.6, 12 + 20.5], [0, -1, 0]).tour([[0, 0], [1.3, 0], [1.3, 0.2, 0.1], [0.9, 0.7, 0.3], [0, 0.8]], { n: 14 })); }));
    groupePose(root, 'vis_fixation', [[0, 0, 1], 30, 0]).add(...lotVis(M, 6, 12, coins.map(p => [...p, 12 - 6.8])));
    groupePose(root, 'r2_vis_flasque', [[0, 0, 1], 60, 0]).add(...lotVis(M, 5, 14, vf.map(p => [...p, Hp + 10 - 5.7])));
  }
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
// manchon de 10 mm sur le câble et le nez de la prise (6 mm de plus) sont déduits. Rend le groupe et la longueur utile (bout de la prise). Deux mailles : la fiche, la prise.
function r2Prise(M, puiss) {
  const g = new THREE.Group(), N = M.gaine || M.cable, G = M.gaineG || N, fin = machineForte(), bloc = (u, lx, ly, z0, z1, y = 0, c = 0.6, x = 0) => { u.repere([x, y, 0]).plaque(pxRR(lx, ly, Math.min(0.9, lx / 3, ly / 3), fin ? 4 : 2), z1 - z0, { z: z0, c }); u.repere(); };
  // Machine forte, de près (DÉDUIT, pratique des boîtiers moulés) : nervures des flancs, rainures du verrou où l'on appuie, glissières du verrou de la prise, manchons à gorges
  const cotes = (u, x, z0, z1, ys) => { if (fin) [-1, 1].forEach(s => ys.forEach(y => bloc(u, 1.2, 1.3, z0, z1, y, 0.3, s * x))); }, stries = (u, l, y, z) => { if (fin) for (let k = 0; k < 4; k++) bloc(u, l, 0.7, z + 1.5 * k, z + 1.5 * k + 0.8, y, 0.2); };
  const gorges = (r0, z0, r1, z1, n) => fin ? Array.from({ length: n }, (_, k) => { const f = q => (k + q) / n, r = q => r0 + (r1 - r0) * f(q), z = q => z0 + (z1 - z0) * f(q); return [[r(0.1), z(0.1), 0.15], [r(0.55), z(0.55), 0.15], [r(0.6) - 0.45, z(0.6), 0.1], [r(0.95) - 0.45, z(0.95), 0.1]]; }).flat() : [];
  const manchon = (u, r) => u.tour([[0, -10], [r, -10, 1], ...gorges(r, -8.6, r, -1, 4), [r, 0], [0, 0]], { n: 18 }), nez = (u, a, b, z) => u.tour([[0, z], [a, z], [b, z + 4, 0.6], [0, z + 4]], { n: 18 });
  if (puiss) {
    g.add(usine('2r-fiche-p', N, u => { manchon(u, 4); bloc(u, 22, 20, 0, 25); bloc(u, 26, 22, 25, 29.3); bloc(u, 21, 19, 29.3, 34); bloc(u, 8, 2, 5, 19, 10.8, 0.4); cotes(u, 11, 2.5, 17, [-6, -2, 2, 6]); stries(u, 6.4, 11.9, 6); if (fin) bloc(u, 13, 1.4, 20.4, 22.4, 10.2, 0.3); }),      // corps, collerette, nez, verrou
      usine('2r-prise-p', G, u => { bloc(u, 19, 17, 34, 47); bloc(u, 7, 1.6, 36, 44, 9.1, 0.3); nez(u, 4.2, 2.9, 47); cotes(u, 9.5, 36, 45.4, [-5, 0, 5]); stries(u, 5.6, 10, 37); if (fin) [-1, 1].forEach(s => bloc(u, 1.3, 2.4, 35, 46, 9, 0.3, s * 5.4)); }));                                                    // prise du câble, son verrou
    return { g, L: 51, h: 20, w: 22 };
  }
  g.add(usine('2r-fiche-c', N, u => { manchon(u, 4); bloc(u, 18, 12.6, 0, 24); bloc(u, 16.4, 11.4, 24, 30.6); bloc(u, 6, 2.2, 8, 20, 7.2, 0.4); cotes(u, 9, 8.5, 18.5, [-3.4, 0, 3.4]); stries(u, 4.6, 8.4, 9); }),                              // corps, nez, verrou
    usine('2r-prise-c', G, u => { bloc(u, 16, 11, 30.6, 43.6); bloc(u, 6, 1.6, 32.6, 40.6, 6.2, 0.3); nez(u, 3.8, 2.6, 43.6); cotes(u, 8, 32.4, 42, [-2.6, 2.6]); stries(u, 4.6, 7.1, 33.4); if (fin) [-1, 1].forEach(s => bloc(u, 1.2, 2.2, 31.6, 42.6, 6, 0.3, s * 4.6)); }));
  return { g, L: 47.6, h: 12.6, w: 18 };
}
// Presse-étoupe métallique creux (laiton nickelé) pour un câble de rayon rc, filetage M12 ou M16 × 1,5, vissé dans une paroi en z = 0, câble vers +z. Cotes [LAPP], SKINTOP MS-M : M12, clé 16,
// longueur 26,5 dont 6,5 de filet, câbles φ 3,5 à 7 ; M16, clé 20, 33 dont 7, φ 4,5 à 10. Partage entre corps, écrou et dôme : déduit de la photo.
function presseEtoupe2R(M, m, rc) {
  const [cle, H] = m === 12 ? [16, 20] : [20, 26], rb = rc + 0.25, hexa = cercle(0, 0, cle / Math.sqrt(3) - 0.3, 6), e = cle / 2;
  return usine('2r-pe|' + m + '|' + rc, M.metal, u => u.plaque(hexa, 0.24 * H, { c: 0.5, trous: [{ x: 0, y: 0, r: rb, n: 20 }] })
    .tour([[rb, 0.24 * H], [e - 1.2, 0.24 * H], [e - 1.2, 0.3 * H], [rb, 0.3 * H]], { n: 20 }).plaque(hexa, 0.34 * H, { z: 0.3 * H, c: 0.5, trous: [{ x: 0, y: 0, r: rb, n: 20 }] })
    .tour([[rb, 0.64 * H], [e - 0.9, 0.64 * H], [e - 0.9, 0.78 * H, 2.5], [rb + 1.6, H, 1.2], [rc + 0.07, H], [rc + 0.07, H - 1.5], [rb, H - 1.5]], { n: 20 }));      // au bout, la garniture serre le câble
}
// Boîtier de raccordement en aluminium moulé, posé en p (lx × ly × lz) : corps, couvercle à quatre vis M3 noyées. Déduit. Entier dans l'écorché, comme les câbles qu'il réunit.
function r2Boitier(M, p, lx, ly, lz) {
  const v = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * (lx / 2 - 4), b * (ly / 2 - 4)]), hc = 3.6;
  const b = fi(at(new THREE.Group(), ...p), 'r2_boitier');
  b.add(usine('2r-boitier', M.accent, u => u.plaque(pxRR(lx, ly, 3), lz - hc - 0.4, { c: 0.6 }).plaque(pxRR(lx, ly, 3), hc, { z: lz - hc, c: 0.7, trous: v.map(([x, y]) => ({ x, y, r: 1.7, R: 3, h: 2.7 })) })));
  b.add(...lotVis(M, 3, 0, v.map(q => [...q, lz - 2.7]))); return b;
}
// Renvoi d'angle de la gaine φ 9 (bloc moulé en polyamide, déduit), sur son appui en p, vers le haut (s = 1) ou pendu dessous (s = −1) : la gaine y entre par +y, dans un vrai trou ; seul : une
// seule patte (du côté −x), l'autre bout de la gaine sort par la face +x
function r2Renvoi(M, parent, p, s, seul) {
  const h = s > 0 ? 6 : 5.4, r = s > 0 ? 5.3 : 4.9, H = h + 5.8, P = coinsRonds(seul ? [[-14.5, 0], [9, 0], [9, H], [-9, H], [-9, 3], [-14.5, 3]] : [[-14.5, 0], [14.5, 0], [14.5, 3], [9, 3], [9, H], [-9, H], [-9, 3], [-14.5, 3]], seul ? [0, 0, 2.5, 2.5, 1, 1] : [0, 0, 1, 1, 2.5, 2.5, 1, 1], machineForte() ? 0 : 4);
  const o = r2Rep(usine('2r-renvoi|' + s + '|' + (seul ? 1 : 0), M.gaine || M.cable, u => u.plaque(P, 15.5, { c: 0.3, trous: [{ x: 0, y: h, r, prof: 13, c: 0.1, n: 20 }] })), [p[0], p[1] - 7, p[2]], [0, 1, 0], [0, 0, s]);
  const g = fi(new THREE.Group(), 'r2_collier_cable'); parent.add(g); g.add(o, ...lotVis(M, 3, 0, (seul ? [-11.8] : [-11.8, 11.8]).map(x => [p[0] + x, p[1] + 0.8, p[2] + s * 3]), [0, 0, s]));
}
// Équerre des fiches du moteur 2 (tôle d'aluminium de 3, déduite), vissée sous le plat 1 : une aile verticale (face en y = yq) porte les deux fiches, tenues par des colliers de serrage en polyamide
// passés dans ses lumières. xs : place des colliers ; zs : hauteurs des deux fiches ; dims : [épaisseur, largeur] de chacune.
function r2Equerre(M, j1, z1, yq, xs, zs, dims) {
  const bas = zs[1] - dims[1][1] / 2 - 5, H = z1 - 3 - bas, g = fi(new THREE.Group(), 'r2_equerre'); g.userData.coupe = 'alu'; j1.add(g);
  const lum = zs.flatMap((z, k) => [-1, 1].map(s => { const y = z - bas + s * (dims[k][1] / 2 + 0.65); return { P: [[-2.4, y - 1.1], [2.4, y - 1.1], [2.4, y + 1.1], [-2.4, y + 1.1]], c: 0.2 }; }));
  g.add(r2Rep(usine('2r-equerre', M.usin, u => { u.plaque(coinsRonds([[-15, 0], [15, 0], [15, H], [-15, H]], [5, 5, 0, 0]), 3, { c: 0.35, poches: lum }); }), [xs, yq - 3, bas], [0, 1, 0], [0, 0, 1]),
    at(usine('2r-equerre-aile', M.usin, u => u.plaque(coinsRonds([[-15, 14], [15, 14], [15, yq], [-15, yq]], [4, 4, 0, 0]), 3, { c: 0.35 })), xs, 0, z1 - 3));
  groupePose(j1, 'r2_equerre').add(...lotVis(M, 3, 0, [[xs - 8, 22, z1 - 3], [xs + 8, 22, z1 - 3]], [0, 0, -1]));
  zs.forEach((z, k) => { const [h, w] = dims[k], y0 = yq - 3.03, y1 = yq + h + 0.03, ly = y1 - y0, lz = w + 0.06;
    j1.add(fi(r2Rep(usine('2r-sangle|' + w, M.gaine || M.cable, u => { u.plaque(pxRR(lz + 2.4, ly + 2.4, 1.6, machineForte() ? 8 : 3), 3.4, { c: 0.25, poches: [{ P: pxRR(lz, ly, 0.6, 1), c: 0.1 }] }); u.repere([0, ly / 2 + 2.5, 1.7], [0, 1, 0]).plaque(pxRR(5, 4.4, 0.8, 2), 2.6, { z: -1.3, c: 0.4 }); }),
      [xs - 1.7, (y0 + y1) / 2, z], [1, 0, 0], [0, 1, 0]), 'r2_collier_cable')); });
}
// Collier à agrafe (« P-clip ») pour un câble de rayon rc : bande d'acier autour du câble, patte à plat sur l'appui, une vis M3 (tête φ 5,5).
// Repère : z le long du câble, y vers l'appui (qui touche la bande en y = ro), x le long de la patte.
function r2Agrafe(M, rc) {
  const g = new THREE.Group(), ri = rc + 0.3, ro = rc + 0.9; g.userData.coupe = 'pose';
  g.add(usine('2r-agrafe|' + rc, M.metal, u => { u.tour([[ri, -3], [ro, -3], [ro, 3], [ri, 3]], { n: 24 }); u.repere([(ro + 9.6) / 2, ro, 0], [0, -1, 0]).plaque(pxRR(ro + 9.6, 6, 2, machineForte() ? 8 : 3), 1.2, { c: 0.25 }); }), ...lotVis(M, 3, 0, [[ro + 5, ro - 1.2, 0]], [0, -1, 0]));
  return g;
}
// Bride en oméga (bande pliée, deux pieds, deux vis M3) autour d'un corps de largeur w et de hauteur h posé sur l'appui. Repère : origine sur l'appui, y s'en éloigne, z le long du corps.
function r2Bride(M, w, h, l = 6) {
  const g = new THREE.Group(), t = 1.2, a = w / 2 + 0.2, b = a + t, f = b + 8, H = h + 0.25; g.userData.coupe = 'pose';
  g.add(usine('2r-bride|' + [w, h, l], M.metal, u => u.plaque(coinsRonds([[-f, 0], [-a, 0], [-a, H], [a, H], [a, 0], [f, 0], [f, t], [b, t], [b, H + t], [-b, H + t], [-b, t], [-f, t]], [0, 0, 0.4, 0.4, 0, 0, 0, 0.6, 1.5, 1.5, 0.6, 0], machineForte() ? 0 : 3), l, { z: -l / 2, c: 0.2 })),
    ...lotVis(M, 3, 0, [[-b - 4.4, t, 0], [b + 4.4, t, 0]], [0, 1, 0]));
  return g;
}
// Lanterne du servomoteur d'un axe du 2R, sous le plat porteur (axe vertical en x, bride du moteur en fl, plat en fl + hL). Le moteur tient par les trous de sa bride, comme sur la machine
// de FANUC (B-65302EN/01, fig. 3 (a)) : β0.2iS, 2 trous φ 4,5 sur φ 46, à 45° dans le repère du moteur (le moteur est retourné : 135° et 315° dans la scène). Deux vis M4 à six pans creux
// serrent la bride (site : M4 × 10, têtes au fond des encoches des coins, à 5 mm de la face d'appui ; B-65302EN/08, p. 50) et se vissent dans le fond de la lanterne (alésage φ 30 : le centrage du moteur). La lanterne est
// une seule pièce tournée puis fraisée (aluminium, φ 60 × 32) : fond de 8, quatre piliers sur les axes x et y, loin des vis du moteur (135° et 315°) et des taraudages a-b de la bride du
// réducteur (45° et 225°, vis M3 par-dessous), couronne de 4 contre le plat ; par ses fenêtres on voit et on serre l'accouplement. Quatre vis M4 × 35, lamées par-dessous hors de l'emprise □ 40 du
// moteur, la traversent jusque dans le plat. Tout est déduit (le 2R n'a pas de fabricant) sauf les trous de la bride du moteur. Fichier autonome : le moteur de remplacement (β0.4iS × 2/3, Mo.s)
// a quatre trous φ 3,7 sur φ 46,7 (bride de 4, centrage φ 33,3) : quatre vis M3, alésage φ 33,3. Les vis ne se dessinent qu'en modèle vivant (live).
function r2Lanterne(M, live, parent, x, fl, hL, Mo, mo) {
  const sc = Mo.s || 1, ep = 8, ro = 30, ri = 22, rc = 25, axes = [0, 90, 180, 270], pol = (r, a) => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  const mot = sc === 1 ? { ang: [135, 315], rt: 23, dc: 30 } : { ang: [45, 135, 225, 315], rt: 35 * sc, eb: 6 * sc, dc: 50 * sc };
  const lant = fi(at(usine('2r-lanterne|' + sc, M.usin, u => {
    const tar = sc === 1 ? mot.ang.map(a => { const [px, py] = pol(mot.rt, a); return { x: px, y: py, r: 2 }; }) : [], vis = axes.map(a => { const [px, py] = pol(rc, a); return { x: px, y: py, r: 2.2, R: 3.7, h: 4.4 }; });
    u.plaque(cercle(0, 0, ro, 64), ep, { c: 0.8, trous: [{ x: 0, y: 0, r: mot.dc / 2, n: 48 }, ...tar, ...vis.map(({ x: px, y: py, r, R, h }) => ({ x: px, y: py, r, c: 0, R2: R, h2: h }))] });
    axes.forEach(a => u.secteur(ri, ro, a - 20, a + 20, ep, hL - 4, pasArc(ro, 40 * DEG, 6)));
    vis.forEach(v => { const T = cercle(v.x, v.y, v.r, 12); u.bande(T, ep, T, hL - 4, contourN(T), 0, -1); });
    u.plaque(cercle(0, 0, ro, 64), 4, { z: hL - 4, c: 0.5, trous: [{ x: 0, y: 0, r: ri, n: 48 }, ...vis.map(({ x: px, y: py, r }) => ({ x: px, y: py, r, c: 0 }))] });
  }), x, 0, fl), 'r2_lanterne'); lant.userData.coupe = 'alu'; lant.userData.ex = [[0, 0, -1], 18, 1]; parent.add(lant);
  if (!live) return;
  // site : deux M4 × 10 dans les encoches des coins du β0.2iS, 5 mm dans la lanterne (visBrideB02, comme sur le SR-3iA) ;
  // fichier autonome : têtes sur la face arrière de la bride du moteur de remplacement
  if (sc === 1 && mo) visBrideB02(M, mo, 'r2_vis_moteur');
  else groupePose(parent, 'r2_vis_moteur').add(...lotVis(M, 3, 10, mot.ang.map(a => { const [px, py] = pol(mot.rt, a); return [x + px, py, fl - mot.eb]; }), [0, 0, -1]));
  groupePose(parent, 'r2_vis_lanterne', [[0, 0, -1], 62, 1]).add(...lotVis(M, 4, 35, axes.map(a => { const [px, py] = pol(rc, a); return [x + px, py, fl + 4.4]; }), [0, 0, -1]));
}
// Butées, visserie des deux Harmonic Drive CSF-8-50-2XH-F et repères de zéro du 2R. Platine : dessus en Hp + 10 ; plat 1 : de z1 à z1 + 12 ; plat 2 : de z2 à z2 + 10 ; L1 : entraxe.
function r2Pieces(M, root, j1, j2, Hp, z1, z2, L1) {
  const J = R2.joints, m = M.metal, vis = (parent, k, d, L, pts, z, s = 1) => groupePose(parent, k).add(...lotVis(M, d, L, pts.map(p => [p[0], p[1], z]), [0, 0, s]));
  // Butées : une goupille d'acier fixe et un plot tournant, à l'opposé du zéro. Le plot porte deux vis sans tête opposées, freinées par un contre-écrou (ISO 4035) : on règle au dixième
  // l'angle où elles touchent la goupille, ici 3° au-delà de la limite logicielle (déduit : la marge garde la limite de l'atelier, ± 170° et ± 150°, hors de portée du choc). Bout plat contre
  // goupille ronde : du bout de la vis au plan médian du plot, rho·sin(180° − contact) − rayon. Axe 1 : à 79 de l'axe, sous les câbles (la goupille s'arrête 1,5 mm sous la gaine du plat).
  const contact = (i, rho, r) => rho * Math.sin((180 - (J[i].max + 3)) * DEG) - r, B = R2_BUTEE, a = B.ang * DEG, rho2 = 32, r2 = 4;
  const plot = (parent, rho, ang, z, t, w, o) => {
    const pose = g => { g.position.set(rho * Math.cos(ang), rho * Math.sin(ang), z); g.rotation.z = ang; return g; };
    pose(groupePose(parent, 'r2_plot_butee')).add(usine('2r-plot|' + w, m, u => {
      u.plaque(pxRR(o.lr, 2 * o.c, 1.5, machineForte() ? 8 : 3), t, { c: 0.6, trous: [-1, 1].map(s => ({ x: s * o.xv, y: 0, r: 1.7, R2: 3, h2: 3.2 })) });
      [-1, 1].forEach(s => u.repere([0, s * o.c, o.h], [0, s, 0]).plaque(cercle(0, 0, o.cle / Math.sqrt(3), 6), o.m, { c: 0.4 }).tour([[0, o.m], [o.d / 2, o.m], [o.d / 2, w - o.c - 0.4], [o.d / 2 - 0.4, w - o.c], [0, w - o.c]], { n: 16 }));
    }));
    pose(groupePose(parent, 'r2_vis_plot_butee')).add(...lotVis(M, 3, o.L, [[-o.xv, 0, 3.2], [o.xv, 0, 3.2]], [0, 0, -1]));
  };
  groupePose(root, 'r2_goupille_butee').add(at(cyl('z', B.r, 21.5, m, { f: 0.6 }), B.rho * Math.cos(a), B.rho * Math.sin(a), Hp + 4));                              // φ 6 × 21,5, enfoncée de 6 dans la platine
  plot(j1, B.rho, a - Math.PI, z1 - 20, 20, contact(0, B.rho, B.r), { lr: 14, c: 3.4, xv: 4, h: 4.6, d: 4, cle: 7, m: 2.2, L: 20 });                              // M4 × 0,7 ; contre-écrou bas, clé 7
  groupePose(j1, 'r2_goupille_butee').add(at(cyl('z', r2, z2 - 4.5 - (z1 + 6), m, { f: 0.6 }), L1 - rho2, 0, z1 + 6));                                         // φ 8, enfoncée de 6 dans le plat 1
  plot(j2, rho2, 0, z2 - 14, 14, contact(1, rho2, r2), { lr: 16, c: 5.5, xv: 4.6, h: 7, d: 5, cle: 8, m: 2.7, L: 14 });                                         // M5 × 0,8 ; clé 8
  // Visserie des deux CSF-8 [HD-MINI] : bride de sortie, 4 × M3 sur φ 15,5 (tab. 193-1, 2,0 N·m), têtes noyées dans le dessus du plat mené, qui traversent le plat (et la cale de l'axe 1)
  // jusque dans les taraudages de la sortie ; bride carrée, 2 × M3 sur φ 37,5 (tab. 192-1, 0,85 N·m) dans les taraudages a-b (45° et 225°), par-dessous : c'est le montage du catalogue
  // (« Part A », fig. 193-1), les vis traversent le plat porteur depuis la lanterne, tête sur son dessous. Deux vis de plus (déduit) dans les trous lisses c-d (135° et 315°), par-dessus.
  // Face supérieure de la bride : face côté moteur + 5,5 (tab. 184-1, F). Dessous des plats porteurs : Hp (platine) et z1 (plat 1).
  const bride = (x, an) => polaire(18.75, an).map(([px, py]) => [x + px, py]), sortie = polaire(7.75, [0, 90, 180, 270]), zb2 = z1 + 12 - Math.max(0, 24.5 - (z2 - (z1 + 12)));
  vis(j1, 'r2_vis_sortie_hd', 3, 11.4, sortie, z1 + 12 - 3.4); vis(j2, 'r2_vis_sortie_hd', 3, 6.5, sortie, z2 + 10 - 3.4);
  vis(root, 'r2_vis_bride_hd', 3, 9.9, bride(0, [45, 225]), Hp, -1); vis(j1, 'r2_vis_bride_hd', 3, 11.9, bride(L1, [45, 225]), z1, -1);      // tiges arrêtées à la face du réducteur : le modèle de l'organe n'a pas de taraudage
  vis(root, 'r2_vis_bride_hd_cd', 3, 10, bride(0, [135, 315]), Hp + 10 + 5.5); vis(j1, 'r2_vis_bride_hd_cd', 3, 10, bride(L1, [135, 315]), zb2 + 5.5);
  // Repères de zéro : un trait de chaque côté de l'articulation, sur +y ; alignés, l'angle est nul (pratique FANUC B-83494EN § 8.3, « scribe marks » ; place et longueur déduites)
  const trait = (parent, l, x, y, z, mat) => groupePose(parent, 'r2_repere_zero').add(box(0.9, l, 0.3, mat, x, y, z + 0.15));
  trait(root, 9, 0, 39.5, Hp + 10, m);                                                                                     // platine noire : trait clair
  trait(j1, 7, 0, 28.5, z1 + 12, M.gaine); trait(j1, 5, L1, 25.5, z1 + 12, M.gaine); trait(j2, 5, 0, 21.5, z2 + 10, M.gaine);   // plats clairs : trait sombre, sur la partie plane du dessus
}
// Points d'un cercle de perçage de rayon r, aux angles donnés (degrés)
const polaire = (r, angles) => angles.map(a => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)]);

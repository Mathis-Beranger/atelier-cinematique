// ----- Capteur de couple et collision : modèle 3D de l'articulation (axe z vers l'observateur, le bras balaie le plan x-y) -----
// De l'arrière vers l'avant : carter de l'articulation (moteur, frein, réducteur), bride de sortie du réducteur vissée au moyeu du capteur, capteur de couple
// (moyeu, quatre rayons taillés dans la masse, couronne, jauges collées sur les flancs, carte d'amplification), bras vissé sur la couronne, ouvert au centre.
// Le couple n'a qu'un chemin : moyeu → rayons → couronne. Les rayons fléchissent en S (très grossi, écrit à l'écran) ; chaque flanc rougit où il est
// étiré, bleuit où il est comprimé, d'après le moment de flexion d'une poutre encastrée aux deux bouts : M(t) ∝ 1 − 2t, nul au milieu.
// « Éclaté » écarte les pièces le long de l'axe. La partie du corps est un mannequin (main, avant-bras, dos, tête) ; coincée, elle s'appuie contre un mur.
const CT3 = { r1: 0.3, r2: 0.76, w: 0.05, z0: -0.29, z1: -0.09, n: 18, g: 0.2, T: { main: 0.26, bras: 0.36, dos: 0.4, visage: 0.5 } };
// Rayon : largeur (congés aux deux bouts), déviation angulaire et direction de la fibre au point t (0 : moyeu, 1 : couronne) pour un décalage g du moyeu
function ct3Ray(t, g, o) {
  const r = lerp(CT3.r1, CT3.r2, t), f = g * (1 - t * t * (3 - 2 * t)), df = -g * 6 * t * (1 - t) / (CT3.r2 - CT3.r1), b = f + Math.atan(r * df);
  o.x = r * Math.cos(f); o.y = r * Math.sin(f); o.nx = -Math.sin(b); o.ny = Math.cos(b); o.w = CT3.w * (1 + 0.9 * Math.pow(Math.abs(1 - 2 * t), 7)); o.b = b; return o;
}
function ct3Mannequin(z) {      // la face touchée est en x = 0, le corps du côté des x négatifs
  const cap = (r, x0, y0, z0, x1, y1, z1) => { const d = V3(x1 - x0, y1 - y0, z1 - z0), L = d.length(), P = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 16; P.push([r * Math.cos(a), r * Math.sin(a)]); } for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 16; P.push([r * Math.cos(a), L + r * Math.sin(a)]); }
    const g = l3Lathe(P, 24, 0); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d.normalize()))); g.translate(x0, y0, z0); return g; };
  if (z === 'main') return l3Fond([l3Extr(pmRR(new THREE.Shape(), -0.17, -0.22, 0.17, 0.42, 0.07), -0.21, 0.21, 8, 1, 0.05), ...[-0.155, -0.052, 0.052, 0.155].map((q, i) => cap(0.05, -0.075, 0.17, q, -0.055, 0.17 + [0.27, 0.36, 0.38, 0.3][i], q * 1.12)),
    cap(0.056, -0.09, -0.1, 0.19, -0.05, 0.12, 0.33), cap(0.115, -0.1, -0.2, 0, -0.16, -0.5, 0)]);
  if (z === 'bras') return cap(0.18, -0.18, -0.12, -0.55, -0.18, 0.1, 0.55);
  if (z === 'dos') return l3Extr(pmRR(new THREE.Shape(), -0.4, -0.55, 0.4, 1.05, 0.16), -0.42, 0.42, 12, 1, 0.12);
  const tete = new THREE.SphereGeometry(1, 40, 28); tete.scale(0.25, 0.33, 0.26); tete.translate(-0.25, 0.04, 0); const nez = new THREE.ConeGeometry(0.045, 0.13, 16); nez.rotateZ(0.35); nez.translate(-0.0, 0.0, 0);
  return l3Fond([tete, nez, cap(0.13, -0.28, -0.24, 0, -0.32, -0.55, 0)]);
}
PHYS_LABS.couple.m3 = {
  R: 1.86, tgt: [-0.25, 0.6, -0.4], view: '2', dir: { non: [1.35, 0.62, 2.7] },
  build(G) {
    const sc = G.sc, mm = 60, grp = z => { const g = new THREE.Group(); g.userData.z = z; sc.add(g); return g; }, V = (nom, o) => l3Vrai(nom, Object.assign({ mm }, o)), lis = (r, z, col, par) => l3Mesh(l3Ring(r - 0.012, r + 0.012, z, z + 0.004, 96, 0.001), l3Plain(col, { metalness: 0.1, roughness: 0.45 }), par);
    const vis = V('acier_brunit'), acier = V('acier'), alu = V('anodise');
    // Carter de l'articulation : fonte d'aluminium peinte, capot arrière, pied
    const car = G.car = grp(0), pe = V('peinture', { c: '#AEB5BC' });
    l3Mesh(l3Lathe([[0.5, -1.85], [0.86, -1.85], [0.95, -1.76], [0.95, -0.62], [0.99, -0.58], [0.99, -0.42], [0.82, -0.42], [0.82, -0.52], [0.5, -0.52]], 96, 0.02), pe, car); l3Mesh(l3Lathe([[0, -2.0], [0.62, -2.0], [0.74, -1.9], [0.74, -1.85], [0, -1.85]], 80, 0.02), V('plastique'), car);
    l3Semis(l3Vis(0.032), vis, car, l3Cercle(12, 0.905, -0.42, 0.13)); lis(0.955, -0.418, LB.vio, car);                // double codeur : entre carter et bride
    { const s = new THREE.Shape(); s.moveTo(-0.95, -1.22); s.lineTo(0.95, -1.22); s.lineTo(0.95, -1.08); s.lineTo(0.62, -1.02); s.lineTo(0.56, -0.7); s.lineTo(-0.56, -0.7); s.lineTo(-0.62, -1.02); s.lineTo(-0.95, -1.08); s.closePath(); l3Mesh(l3Extr(s, -1.6, -0.78, 6, 1, 0.03), pe, car); }
    // Bride de sortie du réducteur (orange : elle reçoit le couple du moteur), vissée au moyeu du capteur
    const fl = G.fl = grp(1); l3Mesh(l3Ring(0.12, 0.8, -0.5, -0.42, 96, 0.012), acier, fl); l3Mesh(l3Ring(0.12, 0.3, -0.42, -0.31, 64, 0.01), acier, fl); lis(0.26, -0.309, LB.in, fl);
    // Capteur : moyeu, couronne, rayons (déformés à chaque image), jauges, carte
    const cp = G.cp = grp(2), hub = G.hub = new THREE.Group(); cp.add(hub);
    l3Mesh(l3Extr(l3Disc(0.32, [[0, 0, 0.13]]), CT3.z0, CT3.z1, 40, 1, 0.012), alu, hub); l3Semis(l3Vis(0.03), vis, hub, l3Cercle(8, 0.225, CT3.z1, 0.2)); lis(0.293, CT3.z1, LB.in, hub);
    l3Mesh(l3Extr(l3Disc(0.94, [[0, 0, 0.74]]), CT3.z0, CT3.z1, 64, 1, 0.012), alu, cp);
    const rm = G.rm = V('anodise'); rm.vertexColors = true; G.ray = []; G.o = {};
    for (let k = 0; k < 4; k++) { const g = new THREE.BufferGeometry(), nv = (CT3.n + 1) * 6; ['position', 'normal', 'color'].forEach(a => g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(nv * 3).fill(1), 3))); const ix = [];
      for (let i = 0; i < CT3.n; i++) for (let f = 0; f < 3; f++) { const a = i * 6 + 2 * f, b = a + 6; ix.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(ix); const m = l3Mesh(g, rm, cp); m.rotation.z = k * Math.PI / 2 + Math.PI / 4; m.frustumCulled = false; G.ray.push(m); if (k) m.geometry = G.ray[0].geometry; }
    // Jauges : trame de métal en serpentin sur un film ambré, deux par rayon, près du moyeu ; fils jusqu'à la carte
    { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#D9902F'; x.fillRect(0, 0, 128, 96); x.strokeStyle = '#4B3A22'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 8; i++) { const y = 14 + i * 9.6; i % 2 ? (x.lineTo(100, y), x.lineTo(24, y)) : (x.lineTo(24, y), x.lineTo(100, y)); } x.stroke(); x.fillStyle = '#E8D9B0'; x.fillRect(104, 12, 16, 26); x.fillRect(104, 58, 16, 26);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; G.jg = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.13), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide }), 8); G.jg.frustumCulled = false; cp.add(G.jg); }
    { const s = new THREE.Shape(), a0 = Math.PI / 4 + 0.2, a1 = 3 * Math.PI / 4 - 0.2; s.absarc(0, 0, 0.71, a0, a1, false); s.absarc(0, 0, 0.45, a1, a0, true); s.closePath(); l3Mesh(l3Extr(s, -0.23, -0.2, 20, 1, 0.004), V('pcb'), cp);
      const puce = V('puce'); [[0, 0.58, 0.15, 0.1], [-0.17, 0.57, 0.07, 0.07], [0.17, 0.57, 0.07, 0.07]].forEach(([a, b, w, h]) => l3Mesh(l3Bloc(w, h, 0.03, 0.004), puce, cp, a, b, -0.185)); l3Mesh(l3Bloc(0.14, 0.05, 0.06, 0.005), V('plastique', { c: '#E4E1D8' }), cp, 0, 0.68, -0.17);
      const fil = ['#C22B2B', '#2A2D31', '#E8E4DA', '#2B8A3E']; [[1, -1], [0, 1]].forEach(([k, sd], q) => fil.forEach((col, i) => { const a = k * Math.PI / 2 + Math.PI / 4, u = 0.47, e = sd * (0.05 + 0.01 * i), p0 = V3(u * Math.cos(a) + e * -Math.sin(a), u * Math.sin(a) + e * Math.cos(a), -0.16 - 0.022 * i), p1 = V3((q ? 0.2 : -0.2) + (q ? 1 : -1) * 0.0, 0.5 + 0.02 * i, -0.19);
        l3Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, V3(lerp(p0.x, p1.x, 0.5), lerp(p0.y, p1.y, 0.45), -0.13), p1]), 14, 0.0065, 6), l3Plain(col, { metalness: 0, roughness: 0.5 }), cp); })); }
    lis(0.77, CT3.z1, LB.ok, cp);
    // Bras : plat d'aluminium vissé sur la couronne, ouvert sur le capteur, allégé ; tampon au bout
    const ar = G.arm = grp(3), s = new THREE.Shape(), b0 = Math.asin(0.3 / 0.94); s.absarc(0, 0, 0.94, Math.PI / 2 + b0, Math.PI / 2 - b0 + 2 * Math.PI, false); s.lineTo(0.15, 1.35); s.lineTo(0.13, 2.02); s.absarc(0, 2.02, 0.13, 0, Math.PI, false); s.lineTo(-0.15, 1.35); s.closePath();
    s.holes.push(new THREE.Path().absarc(0, 0, 0.73, 0, 2 * Math.PI, true)); { const t = new THREE.Path(); t.moveTo(-0.11, 1.12); t.lineTo(-0.075, 1.75); t.lineTo(0.075, 1.75); t.lineTo(0.11, 1.12); t.closePath(); s.holes.push(t); }
    l3Mesh(l3Extr(s, -0.08, 0.06, 48, 1, 0.012), alu, ar); l3Semis(l3Vis(0.036), vis, ar, l3Cercle(12, 0.84, 0.058, 0.13)); lis(0.745, 0.058, LB.out, ar);
    // Partie du corps, mur, forces
    G.peau = V('silicone'); G.body = l3Mesh(new THREE.BufferGeometry(), G.peau, sc); G.corps = {}; G.wall = l3Mesh(l3Bloc(0.12, 1.3, 0.9, 0.015), V('fonte', { c: '#8A919A' }), sc);
    G.fc = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.03); G.tq = pm3Curl(l3Glow(LB.f, 0.45), 0.4, 0.02); G.tq.rotation.z = Math.PI / 2; sc.add(G.fc, G.tq);
  },
  update(G, S, K, dt) {
    const L = CT.Lb, a0 = -0.05, al = a0 + S.xR / L, ah = a0 + S.xH / L, ec = S.show.ecl ? 0.5 : 0, r = 1.95, P = (rr, a, o = 0) => [-rr * Math.sin(a) - o * Math.cos(a), rr * Math.cos(a) - o * Math.sin(a)];
    [G.car, G.fl, G.cp, G.arm].forEach(g => { const z = (g.userData.z - 3) * ec; g.position.z += (z - g.position.z) * Math.min(1, dt * 8 + (dt ? 0 : 1)); });
    G.cp.rotation.z = G.arm.rotation.z = al;
    // Capteur : le moyeu, poussé par le moteur, tourne un peu plus que la couronne (très grossi) ; les rayons se plient, leurs flancs se colorent
    const t = clamp((S.tJ || 0) / CT.Tfs, -1.2, 1.2), g = t * CT3.g, on = Math.min(1, Math.abs(t) * 2.2); G.hub.rotation.z = g; G.fl.rotation.z = al + g;
    if (G._g === undefined || Math.abs(G._g - g) > 2e-4) { G._g = g;
      const A = G.ray[0].geometry.attributes, p = A.position.array, n = A.normal.array, c = A.color.array, o = G.o, teinte = (i, v) => { const q = clamp(Math.abs(v), 0, 1); c[i] = v > 0 ? 1 + 0.5 * q : 1 - 0.85 * q; c[i + 1] = 1 - (v > 0 ? 0.88 : 0.45) * q; c[i + 2] = v > 0 ? 1 - 0.9 * q : 1 + 0.5 * q; };
      for (let i = 0; i <= CT3.n; i++) { const u = i / CT3.n; ct3Ray(u, g, o); const m = (1 - 2 * u) * on * Math.sign(g), x0 = o.x + o.nx * o.w, y0 = o.y + o.ny * o.w, x1 = o.x - o.nx * o.w, y1 = o.y - o.ny * o.w;
        [[x1, y1, CT3.z1, 0, 0, 1, -m], [x0, y0, CT3.z1, 0, 0, 1, m], [x0, y0, CT3.z1, o.nx, o.ny, 0, m], [x0, y0, CT3.z0, o.nx, o.ny, 0, m], [x1, y1, CT3.z0, -o.nx, -o.ny, 0, -m], [x1, y1, CT3.z1, -o.nx, -o.ny, 0, -m]].forEach((v, j) => { const k = (i * 6 + j) * 3; for (let q = 0; q < 3; q++) { p[k + q] = v[q]; n[k + q] = v[3 + q]; } teinte(k, v[6]); }); }
      A.position.needsUpdate = A.normal.needsUpdate = A.color.needsUpdate = true;
      const { m: M4, q: Q, p: V0, s: Sc } = _pm, E = G.eu || (G.eu = new THREE.Euler()); ct3Ray(0.3, g, o); Sc.set(1, 1, 1);
      for (let k = 0; k < 4; k++) [1, -1].forEach((sd, j) => { const a = k * Math.PI / 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), x = o.x + sd * o.nx * (o.w + 0.004), y = o.y + sd * o.ny * (o.w + 0.004); Q.setFromEuler(E.set(-sd * Math.PI / 2, 0, a + o.b, 'ZXY')); M4.compose(V0.set(x * ca - y * sa, x * sa + y * ca, -0.19), Q, Sc); G.jg.setMatrixAt(2 * k + j, M4); });
      G.jg.instanceMatrix.needsUpdate = true; }
    // Partie du corps : devant le bras, écrasée (grossi) au contact ; mur derrière si elle est coincée
    if (G.zone !== S.zone) { G.zone = S.zone; G.body.geometry = G.corps[S.zone] || (G.corps[S.zone] = ct3Mannequin(S.zone)); }
    const T = CT3.T[S.zone], pen = clamp((S.xR - S.xH) * 4, 0, 0.05), q = P(r, ah, 0.132 + pen); G.body.scale.x = 1 - clamp(pen * 5 / T, 0, 0.35); G.body.position.set(q[0], q[1], 0); G.body.rotation.z = ah;
    const a1 = a0 + CT.D / L, qw = P(r, a1, 0.132 + T + 0.06); G.wall.visible = S.ct === 'c'; G.wall.position.set(qw[0], qw[1], 0); G.wall.rotation.z = a1;
    if (S.F > 1) { const p0 = P(r + 0.02, al, 0.1), p1 = P(r + 0.02, al, 0.1 + 0.25 + 0.5 * clamp(S.F / K.lim, 0, 2)); l3Aim(G.fc, p0[0], p0[1], 0.48, p1[0], p1[1], 0.48); } else G.fc.visible = false;
    G.tq.position.z = G.cp.position.z + (ec ? 0 : 0.1); G.tq.visible = Math.abs(t) > 0.03; if (G.tq.visible) { G.tq.userData.set(0.4 + 2.2 * Math.min(1, Math.abs(t))); G.tq.scale.y = t < 0 ? -1 : 1; }
  },
  noms(S, K, G) {
    const a = G.arm.rotation.z, P = (r, b, z) => V3(r * Math.cos(a + b), r * Math.sin(a + b), z), zc = G.cp.position.z;
    return [['Moteur et réducteur', V3(0.95, 0.1, G.car.position.z - 1.0)], ['Moyeu : le couple du moteur entre ici', P(0.2, -0.9, zc - 0.08)], ['Rayon : il plie (très grossi)', P(0.55, Math.PI / 4, zc - 0.09)], ['Jauge collée sur le flanc', P(0.44, 3 * Math.PI / 4 - 0.13, zc - 0.12)],
      ['Couronne, vissée au bras : il en sort', P(0.86, Math.PI + 0.35, G.arm.position.z + 0.06)], ['Bras', P(1.5, Math.PI / 2 + 0.07, G.arm.position.z + 0.06)], [K.Z[0][0].toUpperCase() + K.Z[0].slice(1), V3(G.body.position.x - 0.12, G.body.position.y + 0.1, 0.15)]];
  },
};

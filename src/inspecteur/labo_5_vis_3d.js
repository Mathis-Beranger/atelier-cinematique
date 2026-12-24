// ----- Vis à billes cannelée : modèle 3D (1 unité = 100 mm ; pièces construites axe z vers le haut, puis redressées : z local = y de la vue) -----
// Tige (gorge au pas choisi, trois cannelures), écrou de vis et sa poulie (moteur 3), écrou de cannelure et sa poulie (moteur 4), courroies
// 16 → 40 dents, platine du bras, bride d'outil et charge. La coupe enlève le quart avant droit des pièces fixes et des écrous : la tige reste entière, on
// voit les billes logées dans ses gorges. Matières (docs/INTERIEURS.md, organe vis2020, THK BNS 2020) : tige, écrous et billes en acier rectifié, tige creuse
// (Ø 14), poulies d'aluminium (Gates) à flasques d'acier. Rôles : liseré, repère et section orange (vis, moteur 3) ou violets (cannelure, moteur 4).
// VB3 : rayon de la tige ; gorge : rayon et cercle des billes (Ø 3,175 sur Ø 20,75, conformité 0,52) ; les cannelures ont le même creux ; a0 : angle de la première ; z0 : départ de l'hélice ; lo, hi : longueur taillée
const VB3 = { R: 0.1, g: 0.0165, c: 0.10375, b: 0.0159, a0: 0.5, z0: -1.45, lo: -1.5, hi: 1.5 };
// Tige : la surface est tissée le long de l'hélice (gorge ou portée) et le long des cannelures (creux ou portée) ; en chaque point, le creux le plus profond gagne
function vb3Gorge(p) {
  const { R, g, c, a0, z0, lo, hi } = VB3, lam = Math.atan(p / (2 * Math.PI * c)), cl = Math.cos(lam), sl = Math.sin(lam), fm = Math.acos((c * c + g * g - R * R) / (2 * c * g)), fh = Math.acos((c - R) / g), hw = g * Math.sin(fh) / cl;
  const N = 6, L = 8, T3 = 2 * Math.PI / 3, U = [], W = [], pos = [], nor = [], ix = [];      // U : bandes d'un tour { a angle, r rayon, f place dans le creux, m son axe } ; W : bandes d'un pas { t décalage, r, f }
  for (let k = 0; k < 3; k++) { const m = a0 + k * T3, S = f => { const x = c - g * Math.cos(f), y = g * Math.sin(f); return { a: m + Math.atan2(y, x), r: Math.hypot(x, y), f, m }; };
    for (let j = 0; j < N; j++) U.push([S(lerp(-fm, fm, j / N)), S(lerp(-fm, fm, (j + 1) / N))]); const e = S(fm).a, d = S(-fm).a + T3; for (let j = 0; j < L; j++) U.push([{ a: lerp(e, d, j / L), r: R }, { a: lerp(e, d, (j + 1) / L), r: R }]); }
  for (let j = 0; j < N; j++) { const H = q => { const f = lerp(-fh, fh, q / N); return { t: g * Math.sin(f) / cl, r: c - g * Math.cos(f), f }; }; W.push([H(j), H(j + 1)]); } W.push([{ t: hw, r: R }, { t: p - hw, r: R }]);
  const pt = (u, w, n) => { const a = u.a + 2 * Math.PI * n, z = z0 + p * a / (2 * Math.PI) + w.t, vis = w.f !== undefined && w.r <= u.r, can = !vis && u.f !== undefined, r = vis ? w.r : can ? u.r : R, ca = Math.cos(a), sa = Math.sin(a); pos.push(r * ca, r * sa, clamp(z, lo, hi));
    if (vis) { const k = Math.sin(w.f), h = Math.cos(w.f); nor.push(h * ca - k * sl * sa, h * sa + k * sl * ca, -k * cl); } else { const f = can ? u.m - u.f : a; nor.push(Math.cos(f), Math.sin(f), 0); } return z; };
  for (let n = Math.floor((lo - z0) / p) - 2; n <= (hi - z0) / p + 1; n++) for (const [u0, u1] of U) for (const [w0, w1] of W) {
    const i = pos.length / 3, z = [pt(u0, w0, n), pt(u1, w0, n), pt(u1, w1, n), pt(u0, w1, n)]; if (Math.max(...z) <= lo || Math.min(...z) >= hi) { pos.length = nor.length = 3 * i; continue; } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const e = l3Lathe([[0, 0.98], [0.08, 0.98], [0.08, 1.5], [0.1, 1.5], [0.1, 1.55], [0.07, 1.55], [0.07, 1], [0, 1]], 48, 0.006), i0 = pos.length / 3; for (const v of e.attributes.position.array) pos.push(v); for (const v of e.attributes.normal.array) nor.push(v); for (const v of e.index.array) ix.push(i0 + v);      // bout creux
  const G = new THREE.BufferGeometry(), tours = (hi - z0) / p; G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setIndex(ix);
  G.parameters = { path: { getPointAt: u => V3(R * Math.cos(2 * Math.PI * tours * u), R * Math.sin(2 * Math.PI * tours * u), z0 + (hi - z0) * u) } }; return G;      // hélice du fond de gorge, lue par le test du sens du filet
}
PHYS_LABS.vis.m3 = {
  R: 2.3, tgt: [0, -0.2, 0], view: '3d', cut: 'quart', cuts: [['quart', 'Quart enlevé'], ['non', 'Entier']], dir: { quart: [1.7, 0.75, 3.0], non: [1.2, 0.7, 3.2] },
  planes: { quart: [[1, 0, 0, 0], [0, 0, 1, 0]], non: [[1, 0, 0, 1e6], [0, 0, 1, 1e6]] },
  build(G) {
    const sc = G.sc, root = G.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; sc.add(root);
    const dx = 1.3, V = (nom, sec, c) => l3Vrai(nom, { mm: 100, sec, c }), peint = (hex, coupe) => (coupe ? l3Mat : l3Plain)(hex, { metalness: 0.1, roughness: 0.45 }), rect = V('acier_rectifie'), vm = V('acier_brunit'), gris = '#A3ABB4';
    const dessous = () => new THREE.Matrix4().makeRotationX(Math.PI), carre = (h, r) => pmRR(new THREE.Shape(), -h, -h, 2 * h, 2 * h, r);
    // Tige (refaite quand le pas change), bride d'outil vissée, charge de fonte
    const sh = G.sh = new THREE.Group(); root.add(sh); G.thread = l3Mesh(new THREE.BufferGeometry(), rect, sh); G.p = 0;
    l3Mesh(l3Lathe([[0, -1.58], [0.24, -1.58], [0.24, -1.5], [0.15, -1.5], [0.14, -1.43], [0, -1.43]], 64, 0.008), V('acier'), sh); l3Semis(l3Vis(0.024), vm, sh, l3Cercle(4, 0.195, -1.501, Math.PI / 4)); l3Mesh(l3Bloc(0.08, 0.03, 0.03, 0.003), peint(LB.bad), sh, 0.21, 0, -1.585);
    G.load = l3Mesh(l3Bloc(1, 1, 1, 0.02), l3Vrai('fonte', { mm: 60, c: '#4A5058' }), sh, 0, 0, -1.8);
    l3Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.02), l3Plain('#FFFFFF'), G.load, 0.25, 0, 0.5);
    // Écrous et leurs poulies de 40 dents, vissées, têtes noyées (bas : du côté libre) ; joints racleurs contre la tige, billes dans les gorges
    const bg = new THREE.SphereGeometry(VB3.b, 12, 9), alu = c => V('alu', c), joint = V('caoutchouc', '#2B2F34'), nut = (col, z0, z1, zp0, zp1, nv) => {
      const g = new THREE.Group(), bas = zp0 < z0, zm = (zp0 + zp1) / 2, tete = l3Cercle(nv, 0.18, zm, 0.4), dent = t => l3Gear(40, 0.36, 0.39, 0, [[0, 0, 0.14], ...t]); root.add(g);
      l3Mesh(l3Lathe([[0.104, z0], [0.22, z0], [0.22, z1], [0.104, z1]], 72, 0.012), V('acier_rectifie', col), g);
      l3Mesh(l3Fond([l3Usine(dent(tete.map(q => [q[0], q[1], 0.04])), bas ? zp0 : zm, bas ? zm : zp1, 12, 1, 0.005), l3Usine(dent([]), bas ? zm : zp0, bas ? zp1 : zm, 12, 1, 0)]), alu(col), g);
      l3Semis(l3Vis(0.034), V('acier_brunit', '#3A414A'), g, tete, bas ? dessous : null); l3Mesh(l3Ring(0.1015, 0.1405, bas ? zp0 + 0.004 : zp1 - 0.03, bas ? zp0 + 0.03 : zp1 - 0.004, 48, 0.004), joint, g);
      const f = bas ? [zp0 - 0.004, zp1] : [zp1], zb = bas ? zp1 + 0.06 : zp0 - 0.06; l3Mesh(l3Fond([...f.map(z => l3Ring(0.29, 0.312, z, z + 0.004, 80, 0.001)), l3Ring(0.2203, 0.2228, zb - 0.011, zb + 0.011, 72, 0.001)]), peint(col, true), g); l3Mesh(l3Bloc(0.2, 0.03, 0.012, 0.002), peint(col, true), g, 0.27, 0, zp1 + 0.006); return g; };
    G.n3 = nut(LB.in, 0.52, 0.8, 0.8, 0.9, 4); G.n4 = nut(LB.vio, 0.1, 0.38, 0, 0.1, 6);
    // Billes : dessinées dans le quart enlevé seulement ; celles qui sont derrière la coupe, dans l'acier des écrous, se verraient à travers la section
    const bille = V('acier_rectifie'); bille.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)];
    G.bv = l3Semis(bg, bille, G.n3, Array(130).fill([0, 0, 0])); l3Semis(bg, bille, G.n4, [0, 1, 2].flatMap(k => [...Array(6)].map((_, i) => { const a = VB3.a0 + k * 2 * Math.PI / 3; return [VB3.c * Math.cos(a), VB3.c * Math.sin(a), 0.15 + 0.034 * i]; })));
    // Platine du bras (fixe), entre les deux écrous ; bride du roulement de chaque écrou, vissée dessus et dessous
    const pl = pmRR(new THREE.Shape(), -1.75, -0.5, 3.5, 1, 0.3); l3Holes(pl, [[0, 0, 0.24], [-dx, 0, 0.1], [dx, 0, 0.1]]);
    l3Mesh(l3Usine(pl, 0.41, 0.49, 24, 1, 0.01), V('anodise', '#B4BBC4'), root); l3Mesh(l3Fond([l3Ring(0.226, 0.33, 0.49, 0.535, 72, 0.006), l3Ring(0.226, 0.33, 0.365, 0.41, 72, 0.006)]), V('acier_rectifie', gris), root);
    l3Semis(l3Vis(0.022), V('acier_brunit', '#3A414A'), root, [...l3Cercle(6, 0.288, 0.535, 0.2), ...l3Cercle(6, 0.288, 0.365, 0.2)], i => i > 5 ? dessous() : new THREE.Matrix4());
    // Moteurs bridés sur la platine (3 : dessous, 4 : dessus), palier d'arbre de l'autre côté ; petites poulies de 16 dents entre leurs flasques, courroies
    const acier = V('acier'), aluM = V('alu'), cour = [], h = 0.2, corps = []; for (let i = 0; i < 4; i++) corps.push(l3Extr(carre(0.192, 0.045), -0.29 + 0.064 * i, -0.226 + 0.064 * i, 10, 1, 0.005));
    const gb = l3Fond([l3Extr(l3Holes(carre(h, 0.03), l3Cercle(4, 0.235, 0, Math.PI / 4).map(q => [q[0], q[1], 0.018])), -0.034, 0, 10, 1, 0.005), l3Bloc(0.12, 0.05, 0.12, 0.008).translate(0, 0.2, -0.1), l3Bloc(0.1, 0.05, 0.08, 0.008).translate(0, 0.2, -0.24)]), gc = l3Fond(corps), gd = l3Extr(carre(0.172, 0.06), -0.41, -0.32, 12, 1, 0.012), gl = l3Extr(carre(0.196, 0.046), -0.32, -0.29, 10, 1, 0.004);
    const gp = l3Lathe([[0.056, 0.08], [0.2, 0.08], [0.2, 0.115], [0.125, 0.125], [0.11, 0.33], [0.056, 0.33]], 56, 0.008);
    // Pièces fixes des deux moteurs : une géométrie par matière (moteur 4 : retourné)
    const pose = haut => new THREE.Matrix4().makeRotationY(haut ? Math.PI : 0).setPosition(haut ? dx : -dx, 0, haut ? 0.49 : 0.41), deux = g => l3Fond([false, true].map(h4 => (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(pose(h4))));
    [[gb, 'alu_brut'], [gc, 'peinture_noire'], [gd, 'plastique'], [gp, 'anodise']].forEach(([g, nom]) => l3Mesh(deux(g), V(nom), root));
    { const L = l3Cercle(4, 0.165, 0.114, Math.PI / 4).map(q => new THREE.Matrix4().makeTranslation(...q)), M = [false, true].flatMap(h4 => L.map(m => pose(h4).multiply(m))); l3Semis(l3Vis(0.024), vm, root, M.map(() => [0, 0, 0]), i => M[i]); }
    const mot = (col, x, zp0, zp1, haut) => { const g = new THREE.Group(); g.position.x = x; root.add(g); l3Mesh(gl.clone().applyMatrix4(pose(haut)), peint(col), root);
      l3Mesh(l3Fond([l3Cyl(0.05, haut ? -0.03 : 0.3, haut ? 0.6 : 0.935, 32, 0.006), ...[[zp0 - 0.012, zp0], [zp1, zp1 + 0.012]].map(([a, b]) => l3Ring(0.05, 0.19, a, b, 48, 0.003))]), acier, g); l3Mesh(l3Usine(l3Gear(16, 0.14, 0.165, 0, [[0, 0, 0.05]]), zp0, zp1, 12, 1, 0), aluM, g);
      l3Mesh(l3Fond([l3Ring(0.15, 0.17, zp1 + 0.012, zp1 + 0.015, 48, 0.001), l3Ring(0.15, 0.17, zp0 - 0.015, zp0 - 0.012, 48, 0.001), l3Bloc(0.12, 0.025, 0.012, 0.002).translate(0.09, 0, zp1 + 0.018)]), peint(col), g);
      const d = Math.abs(x), ph = Math.acos((0.395 - 0.17) / d), sg = Math.sign(x);
      const loop = (o, r1, r2) => { for (let i = 0; i <= 32; i++) { const a = ph + (2 * Math.PI - 2 * ph) * i / 32, X = r1 * Math.cos(a) * sg, Y = r1 * Math.sin(a); i ? o.lineTo(X, Y) : o.moveTo(X, Y); }
        for (let i = 0; i <= 16; i++) { const a = -ph + 2 * ph * i / 16; o.lineTo((d + r2 * Math.cos(a)) * sg, r2 * Math.sin(a)); } o.closePath(); return o; };
      const B = loop(new THREE.Shape(), 0.395, 0.17); B.holes.push(loop(new THREE.Path(), 0.37, 0.145));
      cour.push(l3Extr(B, zp0 + 0.01, zp1 - 0.01, 4)); return g; };
    G.m3 = mot(LB.in, -dx, 0.8, 0.9, false); G.m4 = mot(LB.vio, dx, 0, 0.1, true); l3Mesh(l3Fond(cour), V('courroie'), root);
    // Forces : poids (vers le bas), effort de la vis (vers le haut) ; sens de rotation des écrous
    const fm = l3Glow(LB.f, 0.5); G.fw = pm3Arrow(fm, G, 0.028); G.fv = pm3Arrow(fm, G, 0.028); root.add(G.fw, G.fv);
    G.c3 = pm3Curl(l3Glow(LB.in, 0.4), 0.5, 0.018); G.c3.position.z = 0.97; G.c3.userData.set(1.3); root.add(G.c3);
    G.c4 = pm3Curl(l3Glow(LB.vio, 0.4), 0.5, 0.018); G.c4.position.z = -0.07; G.c4.userData.set(1.3); root.add(G.c4);
  },
  update(G, S, K) {
    if (G.p !== S.p) {   // gorge au pas du curseur ; billes de l'écrou : fixes dans son repère, elles y restent sur l'hélice de la tige quand il tourne
      G.p = S.p; const p = S.p / 100, r = VB3.c, pas = 0.034 / Math.hypot(r, p / (2 * Math.PI)), n = Math.min(130, Math.floor(0.23 / p * 2 * Math.PI / pas)), a0 = (0.55 - VB3.z0 + 1) / p * 2 * Math.PI;
      G.thread.geometry.dispose(); G.thread.geometry = vb3Gorge(p);
      for (let i = 0; i < n; i++) { const a = a0 + i * pas; G.bv.setMatrixAt(i, _pm.m.makeTranslation(r * Math.cos(a), r * Math.sin(a), VB3.z0 - 1 + p * a / (2 * Math.PI))); } G.bv.count = n; G.bv.instanceMatrix.needsUpdate = true;
    }
    // sens : filet à droite, angles du labo positifs dans le sens horaire vu de dessus → rotations négatives autour de l'axe montant ; courroies ouvertes : même sens
    const zs = (K.z - 0.1) * 10, q = -K.q, a3 = q - 2 * Math.PI * K.z / (S.p / 1000);
    G.sh.position.z = zs; G.sh.rotation.z = q; G.n3.rotation.z = a3; G.n4.rotation.z = q; G.m3.rotation.z = a3 * VB.belt + 0.2; G.m4.rotation.z = q * VB.belt;
    const s = 0.34 + 0.07 * S.m; G.load.scale.set(s * 1.5, s * 1.5, s); G.load.position.z = -1.58 - s / 2; G.load.visible = S.m > 0.05;
    const f = S.show.f, P = clamp((S.m + VB.m0) * 9.81 / 80, 0.12, 1.1), L = Math.sign(K.F || 1) * clamp(Math.abs(K.F) / 80, 0.12, 1.1),      // poids : constant ; effort de la vis : inertie comprise, vers le bas quand la tige freine en haut plus fort que g
      zb = zs - 1.58 - s, xb = -0.75 * s - 0.14, yb = -0.75 * s;      // poids : au coin avant gauche de la charge, qui ne le cache pas
    if (f) { l3Aim(G.fw, xb, yb, zb + s / 2, xb, yb, zb + s / 2 - P); l3Aim(G.fv, 0.34, -0.3, zs + 1.0, 0.34, -0.3, zs + 1.0 + L); } else G.fw.visible = G.fv.visible = false;
    G.c3.visible = Math.abs(K.wv) > 0.5; G.c3.scale.y = K.wv > 0 ? -1 : 1; G.c4.visible = Math.abs(K.wq) > 0.05; G.c4.scale.y = K.wq > 0 ? -1 : 1;
    G.c3.rotation.z = -1.05 - 0.65 * G.c3.scale.y; G.c4.rotation.z = -1.05 - 0.65 * G.c4.scale.y;      // l'arc reste devant, dans les deux sens
  },
  noms(S, K) {
    const zs = (K.z - 0.1) * 10, W = (x, y, z) => V3(x, z, -y);
    return [['Écrou de vis (à billes)', W(0.22, 0, 0.66)], ['Écrou de cannelure', W(0.22, 0, 0.24)], ['Moteur 3', W(-1.3, -0.24, 0.35)], ['Moteur 4', W(1.3, -0.24, 0.6)], ['Courroie · 16 → 40 dents', W(-0.7, -0.3, 0.85)],
      ['Platine du bras 2 (fixe)', W(-1.0, -0.5, 0.45)], ['Tige : filet et cannelures', W(-0.05, -0.086, zs + 1.3)], ['Bride d’outil et charge', W(0.24, 0, zs - 1.54)]];
  },
};

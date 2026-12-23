// ----- Vis à billes cannelée : modèle 3D (1 unité = 100 mm ; pièces construites axe z vers le haut, puis redressées : z local = y de la vue) -----
// Tige (filet au pas choisi, trois cannelures), écrou de vis et sa poulie (moteur 3), écrou de cannelure et sa poulie (moteur 4), courroies
// 16 → 40 dents, platine du bras, bride d'outil et charge. La coupe enlève le quart avant droit : on voit la tige passer dans les écrous.
PHYS_LABS.vis.m3 = {
  R: 2.3, tgt: [0, -0.2, 0], view: '3d', cut: 'quart', cuts: [['quart', 'Quart enlevé'], ['non', 'Entier']], dir: { quart: [1.7, 0.75, 3.0], non: [1.2, 0.7, 3.2] },
  planes: { quart: [[1, 0, 0, 0], [0, 0, 1, 0]], non: [[1, 0, 0, 1e6], [0, 0, 1, 1e6]] },
  build(G) {
    const sc = G.sc, root = G.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; sc.add(root);
    const steel = { metalness: 0.8, roughness: 0.3 }, dx = 1.3;
    // Tige : cylindre, filet (refait quand le pas change), cannelures, bride d'outil, charge
    const sh = G.sh = new THREE.Group(); root.add(sh);
    l3Mesh(l3Cyl(0.1, -1.5, 1.55, 40), l3Mat('#C9CED4', { metalness: 0.9, roughness: 0.22 }), sh);
    G.thread = l3Mesh(new THREE.BufferGeometry(), l3Plain('#4A515A', { metalness: 0.6, roughness: 0.4 }), sh); G.p = 0;
    for (let k = 0; k < 3; k++) { const m = l3Mesh(new THREE.BoxGeometry(0.03, 0.014, 3.0), l3Plain('#2B3036'), sh, 0.1 * Math.cos(k * 2.094 + 0.5), 0.1 * Math.sin(k * 2.094 + 0.5), 0.02); m.rotation.z = k * 2.094 + 0.5 + Math.PI / 2; }
    l3Mesh(l3Cyl(0.24, -1.58, -1.5, 40), l3Mat('#7D8794', steel), sh); l3Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.03), l3Plain(LB.bad), sh, 0.21, 0, -1.585);
    G.load = l3Mesh(new THREE.BoxGeometry(1, 1, 1), l3Plain('#8C7B62', { roughness: 0.7 }), sh, 0, 0, -1.8);
    l3Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.02), l3Plain('#FFFFFF'), G.load, 0.25, 0, 0.5);
    // Écrous et leurs poulies de 40 dents
    const nut = (col, z0, z1, zp0, zp1) => { const g = new THREE.Group(); root.add(g); const m = l3Mat(col, { metalness: 0.4, roughness: 0.42 });
      l3Mesh(l3Extr(l3Disc(0.22, [[0, 0, 0.104]]), z0, z1, 40), m, g); l3Mesh(l3Extr(l3Gear(40, 0.36, 0.39, 0, [[0, 0, 0.104]]), zp0, zp1, 12), m, g);
      l3Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.012), l3Plain('#FFFFFF'), g, 0.27, 0, zp1 + 0.006); return g; };
    G.n3 = nut(LB.in, 0.52, 0.8, 0.8, 0.9); G.n4 = nut(LB.vio, 0.1, 0.38, 0, 0.1);
    // Platine du bras (fixe), entre les deux écrous
    const pl = pmRR(new THREE.Shape(), -1.75, -0.5, 3.5, 1, 0.3); l3Holes(pl, [[0, 0, 0.24], [-dx, 0, 0.1], [dx, 0, 0.1]]);
    l3Mesh(l3Extr(pl, 0.41, 0.49, 24), l3Mat('#B4BBC4', { metalness: 0.6, roughness: 0.45 }), root);
    // Moteurs, petites poulies de 16 dents, courroies
    const mot = (col, x, zp0, zp1, zb0, zb1) => { const g = new THREE.Group(); g.position.x = x; root.add(g);
      l3Mesh(l3Cyl(0.24, zb0, zb1, 40), l3Plain('#3A414A', { metalness: 0.5, roughness: 0.5 }), root, x, 0, 0); l3Mesh(l3Cyl(0.245, zb0 < 0.4 ? zb0 : zb1 - 0.1, zb0 < 0.4 ? zb0 + 0.1 : zb1, 40), l3Plain(col), root, x, 0, 0);
      l3Mesh(l3Extr(l3Gear(16, 0.14, 0.165, 0), zp0, zp1, 12), l3Plain(col, { metalness: 0.4, roughness: 0.42 }), g); l3Mesh(l3Cyl(0.05, Math.min(zp0, zb0), Math.max(zp1, zb1), 16), l3Plain('#C9CED4', steel), g);
      l3Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.012), l3Plain('#FFFFFF'), g, 0.09, 0, zp1 + 0.006);
      const d = Math.abs(x), ph = Math.acos((0.395 - 0.17) / d), sg = Math.sign(x);
      const loop = (o, r1, r2) => { for (let i = 0; i <= 32; i++) { const a = ph + (2 * Math.PI - 2 * ph) * i / 32, X = r1 * Math.cos(a) * sg, Y = r1 * Math.sin(a); i ? o.lineTo(X, Y) : o.moveTo(X, Y); }
        for (let i = 0; i <= 16; i++) { const a = -ph + 2 * ph * i / 16; o.lineTo((d + r2 * Math.cos(a)) * sg, r2 * Math.sin(a)); } o.closePath(); return o; };
      const B = loop(new THREE.Shape(), 0.395, 0.17); B.holes.push(loop(new THREE.Path(), 0.37, 0.145));
      l3Mesh(l3Extr(B, zp0 + 0.01, zp1 - 0.01, 4), l3Plain('#17191C', { roughness: 0.8 }), root); return g; };
    G.m3 = mot(LB.in, -dx, 0.8, 0.9, 0.0, 0.74); G.m4 = mot(LB.vio, dx, 0, 0.1, 0.16, 0.9);
    // Forces : poids (vers le bas), effort de la vis (vers le haut) ; sens de rotation des écrous
    const fm = l3Glow(LB.f, 0.5); G.fw = pm3Arrow(fm, G, 0.028); G.fv = pm3Arrow(fm, G, 0.028); root.add(G.fw, G.fv);
    G.c3 = pm3Curl(l3Glow(LB.in, 0.4), 0.5, 0.018); G.c3.position.z = 0.97; G.c3.userData.set(1.3); root.add(G.c3);
    G.c4 = pm3Curl(l3Glow(LB.vio, 0.4), 0.5, 0.018); G.c4.position.z = -0.07; G.c4.userData.set(1.3); root.add(G.c4);
  },
  update(G, S, K) {
    if (G.p !== S.p) {   // filet au pas du curseur
      G.p = S.p; const p = S.p / 100, n = 2.95 / p, pts = [], N = Math.ceil(n * 20);
      for (let i = 0; i <= N; i++) { const a = i / N * n * 2 * Math.PI; pts.push(V3(0.1 * Math.cos(a), 0.1 * Math.sin(a), -1.45 + i / N * 2.95)); }
      G.thread.geometry.dispose(); G.thread.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, 0.016, 5, false);
    }
    // sens : filet à droite, angles du labo positifs dans le sens horaire vu de dessus → rotations négatives autour de l'axe montant ; courroies ouvertes : même sens
    const zs = (K.z - 0.1) * 10, q = -K.q, a3 = q - 2 * Math.PI * K.z / (S.p / 1000);
    G.sh.position.z = zs; G.sh.rotation.z = q; G.n3.rotation.z = a3; G.n4.rotation.z = q; G.m3.rotation.z = a3 * VB.belt + 0.2; G.m4.rotation.z = q * VB.belt;
    const s = 0.34 + 0.07 * S.m; G.load.scale.set(s * 1.5, s * 1.5, s); G.load.position.z = -1.58 - s / 2; G.load.visible = S.m > 0.05;
    const f = S.show.f, P = clamp((S.m + VB.m0) * 9.81 / 80, 0.12, 1.1), L = Math.sign(K.F || 1) * clamp(Math.abs(K.F) / 80, 0.12, 1.1),      // poids : constant ; effort de la vis : inertie comprise, vers le bas quand la tige freine en haut plus fort que g
      zb = zs - 1.58 - s;
    if (f) { l3Aim(G.fw, -0.55, 0, zb + s / 2, -0.55, 0, zb + s / 2 - P); l3Aim(G.fv, 0.34, -0.3, zs + 1.0, 0.34, -0.3, zs + 1.0 + L); } else G.fw.visible = G.fv.visible = false;
    G.c3.visible = Math.abs(K.wv) > 0.5; G.c3.scale.y = K.wv > 0 ? -1 : 1; G.c4.visible = Math.abs(K.wq) > 0.05; G.c4.scale.y = K.wq > 0 ? -1 : 1;
  },
  noms(S, K) {
    const zs = (K.z - 0.1) * 10, W = (x, y, z) => V3(x, z, -y);
    return [['Écrou de vis (à billes)', W(0.22, 0, 0.66)], ['Écrou de cannelure', W(0.22, 0, 0.24)], ['Moteur 3', W(-1.3, -0.24, 0.35)], ['Moteur 4', W(1.3, -0.24, 0.6)], ['Courroie · 16 → 40 dents', W(-0.7, -0.3, 0.85)],
      ['Platine du bras 2 (fixe)', W(-1.0, -0.5, 0.45)], ['Tige : filet et cannelures', W(-0.1, 0, zs + 1.3)], ['Bride d’outil et charge', W(0.24, 0, zs - 1.54)]];
  },
};

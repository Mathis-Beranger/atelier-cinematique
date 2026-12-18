// ----- Frottement et défaut d'inversion : modèle 3D (repère du groupe G.root : x, y dans le plan de la table, z vers le haut ; 1 unité = 100 mm) -----
// Le bras 2R (l3Arm) sur sa table, le cercle voulu tracé en noir, et par-dessus la trace rouge de la pointe, écart grossi comme dans le schéma.
// Un anneau rouge s'allume sur l'articulation dont l'axe est collé ; de petits plots marquent sur le cercle les points d'inversion des deux axes.
PHYS_LABS.frottement.m3 = {
  R: 2.75, tgt: [1.5, -0.3, -0.9], view: '2', dir: { non: [0.2, 1.0, 1.0] },
  build(G) {
    const root = G.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; G.sc.add(root);
    const A = G.arm = l3Arm([R2.L1 / 100, R2.L2 / 100]), zt = G.zt = A.zt, cx = FT.c[0] / 100, cy = FT.c[1] / 100, R = FT.R / 100; root.add(A.g);
    l3Mesh(new THREE.BoxGeometry(4.7, 3.6, 0.3), l3Plain('#A3AAB3', { metalness: 0.1, roughness: 0.6 }), root, 1.55, 0.95, zt - 0.15);                  // table
    l3Mesh(new THREE.BoxGeometry(2.4, 2.4, 0.012), l3Plain('#F6F4F0', { metalness: 0, roughness: 0.9 }), root, cx, cy, zt + 0.006);                 // feuille
    l3Mesh(new THREE.TorusGeometry(R, 0.006, 6, 96), l3Plain('#14171A', { roughness: 0.6 }), root, cx, cy, zt + 0.014);                            // cercle voulu
    ftRev().forEach(([ph, i]) => l3Mesh(l3Cyl(0.035, 0, 0.03, 16), l3Plain(i ? LB.out : LB.in, { roughness: 0.5 }), root, cx + R * 1.42 * Math.cos(ph), cy + R * 1.42 * Math.sin(ph), zt + 0.012));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(361 * 3), 3)); G.tr = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xE03131 })); G.tr.frustumCulled = false; root.add(G.tr);
    G.dot = l3Mesh(new THREE.SphereGeometry(0.035, 16, 10), l3Glow(LB.bad, 0.6), root);
    G.col = [0.4, 0.27].map(r => l3Mesh(new THREE.TorusGeometry(r, 0.02, 8, 40), l3Glow(LB.bad, 0.8), root));
  },
  update(G, S, K) {
    const zt = G.zt, cx = FT.c[0] / 100, cy = FT.c[1] / 100, R = FT.R / 100, g = 0.3 * R / K.full, A = G.tr.geometry.attributes.position.array, b0 = Math.floor(S.ph / (2 * Math.PI) * 360) % 360; let n = 0;
    G.arm.set(S.q);
    // Trace : le dernier tour, de la plus ancienne mesure à la plus récente (les cases vides sont sautées)
    if (G._ph !== S.ph || G._er !== S.er || G._full !== K.full) {
      G._ph = S.ph; G._er = S.er; G._full = K.full;
      for (let k = 6; k <= 360; k++) { const b = (b0 + k) % 360, e = S.bins[b]; if (e !== e) continue; const r = R + clamp(e, -1.45 * K.full, 1.45 * K.full) * g, ph = (b + 0.5) * Math.PI / 180; A[3 * n] = cx + r * Math.cos(ph); A[3 * n + 1] = cy + r * Math.sin(ph); A[3 * n + 2] = zt + 0.02; n++; }
      G.tr.geometry.setDrawRange(0, n); G.tr.geometry.attributes.position.needsUpdate = true;
    }
    const rn = R + clamp(S.er, -1.45 * K.full, 1.45 * K.full) * g; G.dot.position.set(cx + rn * Math.cos(S.ph), cy + rn * Math.sin(S.ph), zt + 0.03);
    G.col.forEach((m, i) => { m.visible = S.col[i]; m.position.set(K.P[i][0] / 100, K.P[i][1] / 100, 0.24 + 0.09 * i); });
  },
  noms(S, K, G) {
    const W = (x, y, z) => V3(x / 100, z, -y / 100), zt = G.zt;
    return [['Axe 1' + (S.col[0] ? ' : collé' : ''), W(0, 0, 0.2)], ['Axe 2' + (S.col[1] ? ' : collé' : ''), W(K.P[1][0], K.P[1][1], 0.3)], ['Cercle voulu', W(FT.c[0] - FT.R, FT.c[1], zt)],
      ['Trace de la pointe, écart grossi', W(FT.c[0] + FT.R * 0.7, FT.c[1] - FT.R * 0.75, zt)], ['Points d’inversion', W(FT.c[0] + FT.R * 1.42 * Math.cos(K.rev[0][0]), FT.c[1] + FT.R * 1.42 * Math.sin(K.rev[0][0]), zt)]];
  },
};

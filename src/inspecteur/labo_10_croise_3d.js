// ----- Roulement à rouleaux croisés : modèle 3D (Ø primitif = 1, axe du roulement = y, vertical) -----
// Mêmes profils que le schéma (xrProf). Fixe : socle et bague extérieure en deux moitiés. Mobile : bague intérieure, bride, bras et charge ; ils tournent
// autour de l'axe et basculent sous la charge (grossi comme sur le schéma). Les 28 rouleaux, un sur deux croisé, roulent à mi-vitesse.
// Montage de comparaison : un arbre sur deux roulements à billes écartés de e, dans un fourreau. Le quart enlevé montre la section.
PHYS_LABS.croise.m3 = {
  R: 1.85, tgt: [0, 0.12, 0], view: '3d', cut: 'quart', cuts: [['quart', 'Quart enlevé'], ['non', 'Entier']], planes: { quart: [[1, 0, 0, 0], [0, 0, 1, 0]] }, dir: { quart: [1.5, 1.25, 2.3], non: [1.5, 1.25, 2.3] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.75, roughness: 0.34 }, P = xrProf(), lat = (Q, seg = 96) => new THREE.LatheGeometry(Q.concat([Q[0]]).map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z)), seg);
    const box = (r0, z0, r1, z1) => [[r0, z0], [r1, z0], [r1, z1], [r0, z1]], fixe = l3Mat('#8E97A1', steel), acier = l3Mat('#C3C9D0', steel), bleu = l3Mat(LB.out, { metalness: 0.5, roughness: 0.42 });
    const A = G.A = new THREE.Group(), B = G.B = new THREE.Group(), rot = G.rot = new THREE.Group(), tilt = G.tilt = new THREE.Group(), half = G.half = new THREE.Group(); sc.add(A, B, rot); rot.add(tilt, half);
    const mA = G.mA = new THREE.Group(), mB = G.mB = new THREE.Group(); tilt.add(mA, mB);
    // Rouleaux croisés : socle, bague extérieure en deux moitiés (deux teintes), bague intérieure et bride, 28 rouleaux
    l3Mesh(lat(box(0.2, -0.4, 0.86, -0.3)), fixe, A); l3Mesh(lat(box(0.56, -0.3, 0.8, -0.14)), fixe, A);
    l3Mesh(lat(P.ext.slice().reverse()), acier, A); l3Mesh(lat(P.ext.map(([r, z]) => [r, -z])), l3Mat('#A9B1BA', steel), A);
    l3Mesh(lat(P.int), bleu, mA); l3Mesh(lat(box(0.1, 0.14, 0.488, 0.2)), bleu, mA);
    const rg = new THREE.CylinderGeometry(XR.s / 2, XR.s / 2, XR.s * 0.92, 20), ra = l3Mat('#E6E9ED', { metalness: 0.9, roughness: 0.22 }), rb = l3Mat('#B7BEC6', { metalness: 0.9, roughness: 0.22 });
    G.rol = [...Array(XR.N)].map((_, k) => l3Mesh(rg, k % 2 ? rb : ra, half));
    // Deux roulements à billes : fourreau, arbre, bagues, billes, bride
    G.sleeve = l3Mesh(lat(box(0.34, -0.5, 0.52, 0.5)), fixe, B); G.baseB = l3Mesh(lat(box(0.2, -0.05, 0.7, 0.05)), fixe, B);
    G.shaft = l3Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 40), bleu, mB); G.flB = l3Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 64), bleu, mB);
    const bg = new THREE.SphereGeometry(0.042, 18, 12), bm = l3Mat('#E6E9ED', { metalness: 0.9, roughness: 0.2 });
    G.bb = [1, -1].map(sz => { const f = new THREE.Group(), m = new THREE.Group(); B.add(f); mB.add(m); l3Mesh(lat(box(0.27, -0.06, 0.34, 0.06)), acier, f); l3Mesh(lat(box(0.12, -0.06, 0.19, 0.06)), acier, m);
      for (let k = 0; k < 10; k++) l3Mesh(bg, bm, f, 0.23 * Math.cos(k * Math.PI / 5), 0, 0.23 * Math.sin(k * Math.PI / 5)); return { f, m, sz }; });
    // Bras (raccourci), charge, poids, repère de la bride
    const arm = G.arm = new THREE.Group(); tilt.add(arm);
    l3Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.24), l3Plain('#5C9BD8', { metalness: 0.45, roughness: 0.45 }), arm, 0.625, 0.06, 0);
    G.load = l3Mesh(new THREE.BoxGeometry(1, 1, 1), l3Plain('#6C7783', steel), arm, 1.42, -0.1, 0); G.fw = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.022); arm.add(G.fw);
    // Bras sans charge : silhouette fine, pour voir le basculement
    G.ref = l3Mesh(new THREE.BoxGeometry(1.85, 0.004, 0.26), new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.35, depthWrite: false }), rot, 0.625, 0, 0);
  },
  update(G, S, K, dt, C) {
    const bil = K.bil, en = S.e / K.dp, a = clamp(K.th * XR.gx, 0, 0.09), zf = bil ? en / 2 + 0.2 : 0.2, th = S.th, Q = _pm.q, d = _pm.d, s2 = Math.SQRT1_2;
    G.A.visible = G.mA.visible = G.half.visible = !bil; G.B.visible = G.mB.visible = bil;
    G.rot.rotation.y = th; G.tilt.rotation.z = -a; G.half.rotation.z = -a / 2;
    G.arm.position.y = zf; G.ref.position.y = zf + 0.125; G.ref.material.color.set(C.dark ? '#FFFFFF' : '#14171A');
    const sm = 0.1 + 0.016 * S.m; G.load.visible = S.m > 0; G.load.scale.set(sm * 1.3, sm, sm * 1.3); G.load.position.y = -sm / 2;
    if (S.m > 0) l3Aim(G.fw, 1.42, -sm - 0.02, 0, 1.42, -sm - 0.08 - 0.022 * S.m, 0); else G.fw.visible = false;
    if (!bil) G.rol.forEach((m, k) => { const p = -th / 2 + k * 2 * Math.PI / XR.N, c = Math.cos(p), s = Math.sin(p); m.position.set(0.5 * c, 0, -0.5 * s); d.set(c * s2, k % 2 ? -s2 : s2, -s * s2); m.quaternion.setFromUnitVectors(_pm.Y, d); });
    else { G.sleeve.scale.y = en + 0.3; G.sleeve.position.y = -0.05; G.baseB.position.y = -en / 2 - 0.25; G.shaft.scale.y = en + 0.24; G.shaft.position.y = 0.02; G.flB.position.y = en / 2 + 0.17;
      G.bb.forEach(b => { b.f.position.y = b.m.position.y = b.sz * en / 2; b.f.rotation.y = th / 2; }); }
  },
  noms(S, K, G) {
    const th = S.th, bil = K.bil, en = S.e / K.dp, zf = bil ? en / 2 + 0.2 : 0.2, T = (r, y) => V3(r * Math.cos(th), y, -r * Math.sin(th));
    return (bil ? [['Fourreau (fixe)', V3(-0.52, 0, 0.1)], ['Roulement à billes du haut', V3(0, en / 2, 0.3)], ['Roulement à billes du bas', V3(0.3, -en / 2, 0)], ['Arbre', V3(0, 0, 0.12)]]
      : [['Bague extérieure : deux moitiés, fixe', V3(-0.7, 0.1, 0.1)], ['Rouleau : axe à 45°, le suivant est croisé', V3(0.5, 0, 0)], ['Gorge en V', V3(0, -0.03, 0.57)], ['Bague intérieure : c’est la bride de sortie', V3(0, 0.1, 0.36)]])
      .concat([['Bras (raccourci)', T(0.9, zf + 0.12)], ['Charge', T(1.42, zf - 0.1)]]);
  },
};

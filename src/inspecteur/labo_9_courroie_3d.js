// ----- Courroie crantée : modèle 3D (1 unité = 10 mm, axes des poulies = z, vers l'observateur) -----
// Platine à lumières, moteur vissé derrière (il coulisse pour tendre), petite poulie à flasques sur son arbre, grande poulie sur l'axe entraîné.
// La courroie est faite de tronçons et de dents posés à chaque image sur la ligne primitive (crPos) : les dents avancent avec la poulie motrice,
// le brin mou flotte quand il est détendu, le brin du haut vibre quand on le pince. Mêmes repères que le schéma : trait blanc réel, aiguille sombre idéale.
PHYS_LABS.courroie.m3 = {
  R: 7.3, tgt: [0.5, 0, -1.2], view: '3d', dir: { non: [1.5, 1.05, 2.5] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.75, roughness: 0.34 }, alu = { metalness: 0.6, roughness: 0.42 }, P1 = G.p1 = new THREE.Group(), P2 = G.p2 = new THREE.Group(); sc.add(P1, P2);
    G.Z = V3(0, 0, 1); G.o = [0, 0, 0, 0, 0];
    // Platine : lumière centrale et quatre lumières de vis côté moteur, alésage côté axe entraîné
    const pl = pmRR(new THREE.Shape(), -7.6, -3.6, 15.4, 7.2, 0.7);
    pl.holes.push(pmRR(new THREE.Path(), -5.9, -1.15, 3.6, 2.3, 1.1)); [[-1.5, 1.5], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5]].forEach(([a, b]) => pl.holes.push(pmRR(new THREE.Path(), -4.1 + a - 0.75, b - 0.2, 1.5, 0.4, 0.19)));
    { const h = new THREE.Path(); h.absarc(4, 0, 1.0, 0, 2 * Math.PI, true); pl.holes.push(h); }
    l3Mesh(l3Extr(pl, -1.1, -0.8, 16), l3Plain('#98A1AB', steel), sc);
    // Moteur (derrière la platine), bossage, arbre, vis dans les lumières
    const noir = l3Plain('#2E343B', { metalness: 0.45, roughness: 0.5 });
    l3Mesh(new THREE.BoxGeometry(3.9, 3.9, 0.35), l3Plain('#59606A', steel), P1, 0, 0, -1.28); l3Mesh(l3Cyl(1.75, -5.4, -1.45, 48), noir, P1); l3Mesh(l3Cyl(1.5, -6.1, -5.4, 40), l3Plain(LB.ok, { metalness: 0.3, roughness: 0.5 }), P1);
    l3Mesh(l3Cyl(1.05, -1.1, -0.7, 40), l3Plain('#7D8794', steel), P1); l3Mesh(l3Cyl(0.4, -0.7, 1.3, 28), l3Plain('#C9CED4', { metalness: 0.9, roughness: 0.25 }), P1);
    [[-1.5, 1.5], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5]].forEach(([a, b]) => { l3Mesh(l3Cyl(0.3, -0.8, -0.74, 20), l3Plain('#C9CED4', steel), P1, a, b, 0); l3Mesh(l3Cyl(0.2, -0.74, -0.56, 6), l3Plain('#3A414A', steel), P1, a, b, 0); });
    // Petite poulie : 20 dents entre deux flasques
    const r1 = crGeo(40).r1 / 10, g1 = G.g1 = new THREE.Group(); P1.add(g1); const m1 = l3Plain(LB.in, { metalness: 0.55, roughness: 0.4 });
    l3Mesh(l3Extr(l3Gear(CR.Z1, r1 - 0.155, r1 - 0.03, 0, [[0, 0, 0.4]]), 0, 1.0, 8), m1, g1);
    [[-0.08, 0], [1.0, 1.08]].forEach(([a, b]) => l3Mesh(l3Ring(0.4, r1 + 0.22, a, b, 48), m1, g1)); l3Mesh(l3Ring(0.4, 0.62, 1.08, 1.4, 32), m1, g1);
    l3Mesh(new THREE.BoxGeometry(r1 - 0.3, 0.07, 0.02), l3Plain('#FFFFFF'), g1, (r1 + 0.5) / 2, 0, 1.09);
    // Grande poulie : refaite quand le nombre de dents change ; axe entraîné et son palier
    G.g2 = new THREE.Group(); P2.add(G.g2); G.m2 = l3Plain(LB.out, { metalness: 0.5, roughness: 0.42 }); G.z2 = 0;
    l3Mesh(l3Ring(0.62, 1.25, -0.8, -0.45, 40), l3Plain('#7D8794', steel), P2); l3Mesh(l3Ring(0.3, 0.62, -2.4, 1.5, 32), l3Plain('#C9CED4', { metalness: 0.9, roughness: 0.25 }), P2);
    G.nd = l3Mesh(new THREE.BoxGeometry(1, 0.05, 0.02), l3Plain('#14171A'), P2, 0, 0, 1.2); G.wh = l3Mesh(new THREE.BoxGeometry(1, 0.09, 0.02), l3Plain('#FFFFFF'), G.g2, 0, 0, 1.02);
    // Courroie : tronçons du dos et dents
    const caout = l3Plain('#23272C', { metalness: 0.05, roughness: 0.85 }), bx = new THREE.BoxGeometry(1, 1, 1), im = n => { const m = new THREE.InstancedMesh(bx, caout, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; sc.add(m); return m; };
    G.NB = 220; G.band = im(G.NB); G.teeth = im(140);
    // Tensions des deux brins, sens de rotation
    const mT = l3Glow(LB.f, 0.45); G.aH = pm3Arrow(mT, G, 0.1); G.aB = pm3Arrow(mT, G, 0.1); G.mT = mT; G.mM = l3Glow(LB.vio, 0.45); sc.add(G.aH, G.aB);
    G.c1 = pm3Curl(l3Glow(LB.in, 0.35), r1 + 0.75, 0.05); G.c1.position.z = 1.2; G.c1.rotation.z = 2.4; G.c1.userData.set(1.3); P1.add(G.c1);
    G.c2 = pm3Curl(l3Glow(LB.out, 0.35), 1, 0.02); G.c2.position.z = 1.2; G.c2.rotation.z = -0.5; G.c2.userData.set(0.7); P2.add(G.c2);
  },
  update(G, S, K) {
    const g = K.g, c = g.C / 20, r2 = g.r2 / 10, pz = 2 * Math.PI / S.Z2, th2 = S.th * CR.Z1 / S.Z2 + S.sj * pz, o = G.o, M4 = _pm.m, P = _pm.p, Q = _pm.q, Sc = _pm.s;
    if (G.z2 !== S.Z2) {   // nouvelle grande poulie
      G.z2 = S.Z2; G.g2.children.filter(m => m !== G.wh).forEach(m => { G.g2.remove(m); m.geometry.dispose(); });
      const holes = [[0, 0, 0.62]]; if (r2 > 1.4) for (let k = 0; k < 6; k++) holes.push([r2 * 0.58 * Math.cos(k * Math.PI / 3), r2 * 0.58 * Math.sin(k * Math.PI / 3), r2 * 0.17]);
      const p2a = l3Mesh(l3Extr(l3Gear(S.Z2, r2 - 0.155, r2 - 0.03, 0, holes), 0, 1.0, 10), G.m2, G.g2), p2b = l3Mesh(l3Ring(0.62, 0.9, 1.0, 1.35, 32), G.m2, G.g2);
      p2a.castShadow = p2a.receiveShadow = p2b.castShadow = p2b.receiveShadow = true;
      G.wh.scale.x = r2 - 1.15; G.wh.position.x = (r2 + 0.75) / 2; G.nd.scale.x = r2 + 0.3;
    }
    G.p1.position.x = -c; G.p2.position.x = c;
    G.g1.rotation.z = S.th + Math.PI / 2 + g.al - g.Ls / g.r1 - 0.84 * 2 * Math.PI / CR.Z1;
    G.g2.rotation.z = th2 - Math.PI / 2 - g.al - (2 * g.Ls + g.r1 * (Math.PI - 2 * g.al)) / g.r2 - 0.84 * pz;
    // Repères : aiguille sombre = position idéale ; trait blanc = position réelle (retard grossi 20 fois si demandé)
    const ai = S.th * CR.Z1 / S.Z2; G.nd.rotation.z = ai; G.nd.position.set((r2 + 0.3) / 2 * Math.cos(ai), (r2 + 0.3) / 2 * Math.sin(ai), 1.2);
    { const a = th2 + K.dth * (S.show.x20 ? 20 : 1) - G.g2.rotation.z; G.wh.rotation.z = a; G.wh.position.set((r2 + 0.75) / 2 * Math.cos(a), (r2 + 0.75) / 2 * Math.sin(a), 1.02); }
    // Courroie
    const bk = [S.Z2, S.th, S.Cm, S.T0, S.sj, K.slack ? S.tr : 0, S.tpk >= 0 ? S.tpk : -1].join(',');
    if (G._bk !== bk) {
      G._bk = bk;
      const put = (im, i, s, off, lx, ly) => { crPos(g, s, o); const d = off + (o[3] & 1 ? crBow(S, K, o[3], o[4]) : 0), a = o[2] - Math.PI / 2;
        P.set((o[0] + d * Math.cos(a)) / 10, (o[1] + d * Math.sin(a)) / 10, 0.5); Q.setFromAxisAngle(G.Z, o[2]); Sc.set(lx, ly, 0.9); M4.compose(P, Q, Sc); im.setMatrixAt(i, M4); };
      for (let i = 0; i < G.NB; i++) put(G.band, i, i * g.L / G.NB, 0.55, g.L / G.NB / 10 * 1.25, 0.09); G.band.instanceMatrix.needsUpdate = true;
      G.teeth.count = Math.min(140, g.n); for (let i = 0; i < G.teeth.count; i++) put(G.teeth, i, g.r1 * S.th + i * CR.p, -0.45, 0.15, 0.125); G.teeth.instanceMatrix.needsUpdate = true;
    }
    // Flèches de tension : du milieu de chaque brin vers la poulie motrice, longueur selon la tension
    const sa = Math.sin(g.al), ca = Math.cos(g.al), f = !!S.show.f;
    [[G.aH, K.Th, 1, K.Te >= 0], [G.aB, K.Tb, -1, K.Te < 0]].forEach(([A, T, sg, tendu]) => {
      const L = 0.35 + 3.2 * clamp(T / CR.Tadm, 0, 1.2), y0 = sg * ((g.r1 + g.r2) / 20 + 0.75), x0 = 0.3; A.children.forEach(m => { m.material = tendu ? G.mT : G.mM; });
      if (f && T > 0.5) l3Aim(A, x0, y0, 0.5, x0 - L * ca, y0 - sg * L * sa, 0.5); else A.visible = false; });
    G.c1.visible = G.c2.visible = !!S.n; G.c1.scale.y = S.n < 0 ? -1 : 1; G.c2.scale.set(r2 + 0.75, (S.n < 0 ? -1 : 1) * (r2 + 0.75), 1);
  },
  noms(S, K) {
    const c = K.g.C / 20, r1 = K.g.r1 / 10, r2 = K.g.r2 / 10, up = K.Te >= 0;
    return [['Poulie motrice · ' + CR.Z1 + ' dents, deux flasques', V3(-c - r1 * 0.7, r1 * 0.75, 1.1)], ['Poulie menée · ' + S.Z2 + ' dents', V3(c + r2 * 0.5, -r2 * 0.6, 1.0)], [up ? 'Brin tendu' : 'Brin mou', V3(0.5, (r1 + r2) / 2 + 0.1, 0.95)],
      [up ? 'Brin mou' : 'Brin tendu', V3(-0.5, -(r1 + r2) / 2 - 0.1, 0.95)], ['Moteur : il coulisse sur ses lumières pour tendre', V3(-c + 1.2, -1.6, -2.6)], ['Lumière de réglage', V3(-c - 1.5, 1.5, -0.8)], ['Axe entraîné', V3(c, 0, 1.5)]];
  },
};

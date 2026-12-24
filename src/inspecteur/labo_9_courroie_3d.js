// ----- Courroie crantée : modèle 3D (1 unité = 10 mm, axes des poulies = z, vers l'observateur) -----
// Platine à lumières, moteur vissé derrière (il coulisse pour tendre), petite poulie à flasques sur son arbre, grande poulie sur l'axe entraîné.
// La courroie est faite de tronçons et de dents posés à chaque image sur la ligne primitive (crPos) : les dents avancent avec la poulie motrice,
// le brin mou flotte quand il est détendu, le brin du haut vibre quand on le pince. Mêmes repères que le schéma : trait blanc réel, aiguille sombre idéale.
// Matières (docs/INTERIEURS.md, courroies et poulies Gates PowerGrip) : poulies d'aluminium, flasques d'acier évasés à 16°, courroie de caoutchouc à dents rondes,
// platine d'aluminium anodisé, arbres et roulement en acier rectifié. Rôles : liseré et fond du repère orange (motrice) ou bleus (menée).
PHYS_LABS.courroie.m3 = {
  R: 7.3, tgt: [0.5, 0, -1.2], view: '3d', dir: { non: [1.5, 1.05, 2.5] },
  build(G) {
    const sc = G.sc, P1 = G.p1 = new THREE.Group(), P2 = G.p2 = new THREE.Group(), V = (nom, c) => l3Vrai(nom, { mm: 10, c }), peint = hex => l3Plain(hex, { metalness: 0.1, roughness: 0.45 }); sc.add(P1, P2);
    const rect = V('acier_rectifie'), alu = G.alu = V('alu', '#BEC2C7'), vis = V('acier_brunit'), noir = V('caoutchouc'), zinc = V('zingue', '#B6BABF'), carre = (h, r) => pmRR(new THREE.Shape(), -h, -h, 2 * h, 2 * h, r);
    G.Z = V3(0, 0, 1); G.o = [0, 0, 0, 0, 0];
    // Platine : lumière centrale et quatre lumières de vis côté moteur, alésage côté axe entraîné, une vis à chaque coin
    const pl = pmRR(new THREE.Shape(), -7.6, -3.6, 15.4, 7.2, 0.7);
    pl.holes.push(pmRR(new THREE.Path(), -5.9, -1.15, 3.6, 2.3, 1.1)); [[-1.5, 1.5], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5]].forEach(([a, b]) => pl.holes.push(pmRR(new THREE.Path(), -4.1 + a - 0.75, b - 0.2, 1.5, 0.4, 0.19)));
    l3Holes(pl, [[4, 0, 1.0]]); l3Mesh(l3Usine(pl, -1.1, -0.8, 16, 1, 0.035), V('anodise', '#868B91'), sc); l3Semis(l3Vis(0.34), vis, sc, [[-6.95, -2.95], [-6.95, 2.95], [7.15, -2.95], [7.15, 2.95]].map(q => [...q, -0.8]));
    // Moteur (derrière la platine) : bride, corps à ailettes, capot du codeur et deux embases ; bossage et son joint, arbre, vis et rondelles dans les lumières
    { const c = []; for (let i = 0; i < 5; i++) c.push(l3Extr(carre(1.86, 0.42), -5.15 + 0.74 * i, -4.41 + 0.74 * i, 10, 1, 0.04)); l3Mesh(l3Fond(c), V('peinture_noire'), P1); }
    l3Mesh(l3Fond([l3Extr(carre(1.95, 0.32), -1.455, -1.105, 12, 1, 0.04), l3Bloc(1.2, 0.5, 1.2, 0.07).translate(0, 1.95, -2.4), l3Bloc(1.0, 0.5, 0.8, 0.07).translate(0, 1.95, -4)]), V('alu_brut'), P1); l3Mesh(l3Extr(carre(1.9, 0.43), -5.4, -5.15, 12, 1, 0.03), peint(LB.in), P1); l3Mesh(l3Usine(carre(1.7, 0.55), -6.1, -5.4, 12, 1, 0.1), V('plastique'), P1);
    l3Mesh(l3Lathe([[0.66, -1.1], [1.05, -1.1], [1.05, -0.7], [0.66, -0.7]], 56, 0.03), alu, P1); l3Mesh(l3Ring(0.4, 0.66, -1.1, -0.74, 48, 0.03), noir, P1);
    l3Mesh(l3Lathe([[0, -0.9], [0.4, -0.9], [0.4, 1.3], [0.12, 1.3], [0.05, 1.2], [0, 1.18]], 40, 0.035), rect, P1);
    { const L = [[-1.5, 1.5], [1.5, 1.5], [-1.5, -1.5], [1.5, -1.5]]; l3Semis(l3Ring(0.12, 0.3, -0.8, -0.74, 32, 0.012), zinc, P1, L.map(q => [...q, 0])); l3Semis(l3Vis(0.2), vis, P1, L.map(q => [...q, -0.74])); }
    // Petite poulie : 20 dents entre deux flasques, moyeu et sa vis de pression ; liseré et fond du repère orange
    const r1 = crGeo(40).r1 / 10, g1 = G.g1 = new THREE.Group(); P1.add(g1);
    l3Mesh(l3Fond([l3Usine(l3Gear(CR.Z1, r1 - 0.155, r1 - 0.03, 0, [[0, 0, 0.4]]), 0, 1.0, 14, 1, 0), l3Ring(0.4, 0.62, 1.08, 1.4, 48, 0.03)]), alu, g1);
    { const f = [[0.4, 1], [r1 + 0.02, 1], [r1 + 0.22, 1.057], [r1 + 0.22, 1.125], [r1, 1.08], [0.4, 1.08]]; l3Mesh(l3Fond([l3Lathe(f, 72, 0.012), l3Lathe(f.map(([r, z]) => [r, 1 - z]), 72, 0.012)]), zinc, g1); }
    l3Mesh(l3Cyl(0.11, -0.63, -0.5, 6).rotateY(Math.PI / 2).translate(0, 0, 1.24), vis, g1); l3Mesh(l3Fond([l3Ring(0.8, 0.92, 1.08, 1.09, 64, 0.002), l3Ring(0.46, 0.56, 1.4, 1.408, 48, 0.002), l3Bloc(r1 - 0.32, 0.19, 0.012, 0.002).translate((r1 + 0.42) / 2, 0, 1.084)]), peint(LB.in), g1);
    l3Mesh(new THREE.BoxGeometry(r1 - 0.38, 0.07, 0.02), l3Plain('#FFFFFF'), g1, (r1 + 0.42) / 2, 0, 1.09);
    // Grande poulie : refaite quand le nombre de dents change ; axe entraîné et son roulement (deux bagues, joint)
    G.g2 = new THREE.Group(); P2.add(G.g2); G.m2 = peint(LB.out); G.z2 = 0;
    l3Mesh(l3Fond([l3Ring(1.04, 1.25, -0.8, -0.45, 64, 0.03), l3Ring(0.62, 0.78, -0.8, -0.45, 48, 0.03), l3Ring(0.3, 0.6195, -2.4, 1.5, 48, 0.035)]), rect, P2); l3Mesh(l3Ring(0.78, 1.04, -0.8, -0.48, 56, 0.01), noir, P2);
    G.nd = l3Mesh(new THREE.BoxGeometry(1, 0.05, 0.02), l3Plain('#14171A'), P2, 0, 0, 1.2); G.wh = l3Mesh(new THREE.BoxGeometry(1, 0.09, 0.02), l3Plain('#FFFFFF'), G.g2, 0, 0, 1.02); l3Mesh(new THREE.BoxGeometry(1.03, 0.22, 0.012), G.m2, G.wh, 0, 0, -0.01);
    // Courroie : tronçons du dos et dents arrondies (profil GT), un pas de la même matière
    const caout = V('courroie'), im = (g, n) => { const m = new THREE.InstancedMesh(g, caout, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; sc.add(m); return m; }, dt = new THREE.Shape();
    dt.moveTo(-0.5, -0.5); dt.lineTo(0.5, -0.5); dt.lineTo(0.5, -0.05); dt.absellipse(0, -0.05, 0.5, 0.55, 0, Math.PI, false); dt.closePath();
    G.NB = 220; G.band = im(new THREE.BoxGeometry(1, 1, 1), G.NB); G.teeth = im(l3Extr(dt, -0.5, 0.5, 3), 140);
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
      [[l3Usine(l3Gear(S.Z2, r2 - 0.155, r2 - 0.03, 0, holes), 0, 1.0, 14, 1, 0.022), G.alu], [l3Ring(0.62, 0.9, 1.0, 1.35, 56, 0.03), G.alu], [l3Fond([l3Ring(r2 - 0.35, r2 - 0.23, 1, 1.008, 96, 0.002), l3Ring(0.7, 0.8, 1.35, 1.358, 56, 0.002)]), G.m2]]
        .forEach(([geo, mat]) => { const m = l3Mesh(geo, mat, G.g2); m.castShadow = m.receiveShadow = true; });
      G.wh.scale.x = r2 - 1.15; G.wh.position.x = (r2 + 0.75) / 2; G.nd.scale.x = r2 - 0.65;
    }
    G.p1.position.x = -c; G.p2.position.x = c;
    G.g1.rotation.z = S.th + Math.PI / 2 + g.al - g.Ls / g.r1 - 0.84 * 2 * Math.PI / CR.Z1;
    G.g2.rotation.z = th2 - Math.PI / 2 - g.al - (2 * g.Ls + g.r1 * (Math.PI - 2 * g.al)) / g.r2 - 0.84 * pz;
    // Repères : aiguille sombre = position idéale ; trait blanc = position réelle (retard grossi 20 fois si demandé)
    const ai = S.th * CR.Z1 / S.Z2; G.nd.rotation.z = ai; G.nd.position.set((r2 + 1.25) / 2 * Math.cos(ai), (r2 + 1.25) / 2 * Math.sin(ai), 1.2);      // du moyeu à la courroie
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
  noms(S, K, G) {
    const c = K.g.C / 20, r1 = K.g.r1 / 10, r2 = K.g.r2 / 10, up = K.Te >= 0, dos = G.cam.position.z < -1;
    return [['Poulie motrice : ' + CR.Z1 + ' dents, deux flasques', V3(-c - r1 * 0.7, r1 * 0.75, 1.1)], ['Poulie menée : ' + S.Z2 + ' dents', V3(c + r2 * 0.5, -r2 * 0.6, 1.0)], [up ? 'Brin tendu' : 'Brin mou', V3(0.5, (r1 + r2) / 2 + 0.1, 0.95)],
      [up ? 'Brin mou' : 'Brin tendu', V3(-0.5, -(r1 + r2) / 2 + (r2 - r1) / (4 * c) - 0.06, 0.95)], ['Moteur : il coulisse sur ses lumières pour tendre', dos ? V3(-c + 1.2, -1.6, -2.6) : V3(-c + 0.88, 0, -0.7)], ['Lumière de réglage', V3(-c - 1.5, 1.5, -0.8)], ['Axe entraîné', V3(c + 0.45, 0, 1.5)]];
  },
};

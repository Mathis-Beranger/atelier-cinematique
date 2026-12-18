// ----- Capteur de couple et collision : modèle 3D de l'articulation (axe z vers l'observateur, le bras balaie le plan x-y) -----
// De l'arrière vers l'avant : moteur et réducteur (carter fixe), bride de sortie du réducteur, capteur de couple (moyeu, quatre rayons, couronne,
// jauges sur les flancs des rayons, carte d'amplification), bras. « Éclaté » écarte les pièces le long de l'axe. La partie du corps est un bloc près
// du bout du bras ; coincée, elle s'appuie contre un mur. Les jauges s'allument selon le couple transmis.
PHYS_LABS.couple.m3 = {
  R: 1.9, tgt: [-0.25, 0.95, -0.5], view: '2', dir: { non: [1.7, 0.5, 2.6] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.7, roughness: 0.38 }, grp = z => { const g = new THREE.Group(); g.userData.z = z; sc.add(g); return g; };
    // Carter fixe : moteur, réducteur, codeur
    const car = G.car = grp(0); l3Mesh(l3Cyl(0.5, -1.75, -0.95, 48), l3Plain('#3A414A', { metalness: 0.5, roughness: 0.5 }), car); l3Mesh(l3Cyl(0.62, -0.95, -0.5, 56), l3Plain('#7D8794', steel), car);
    l3Mesh(l3Cyl(0.3, -1.98, -1.75, 40), l3Plain(LB.in, { metalness: 0.3, roughness: 0.5 }), car); l3Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.2), l3Plain('#7D8794', steel), car, 0, -0.68, -1.2); l3Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.9), l3Plain('#7D8794', steel), car, 0, -0.42, -1.25);
    // Bride de sortie du réducteur
    const fl = G.fl = grp(1); l3Mesh(l3Ring(0.12, 0.44, -0.46, -0.34, 56), l3Plain('#C3C9D0', { metalness: 0.85, roughness: 0.28 }), fl);
    for (let k = 0; k < 6; k++) l3Mesh(l3Cyl(0.035, -0.34, -0.31, 6), l3Plain('#3A414A', steel), fl, 0.22 * Math.cos(k * Math.PI / 3), 0.22 * Math.sin(k * Math.PI / 3), 0);
    // Capteur : moyeu, rayons, couronne, jauges, carte
    const cp = G.cp = grp(2), ma = l3Plain('#AEB6BF', { metalness: 0.7, roughness: 0.36 });
    l3Mesh(l3Ring(0.1, 0.2, -0.28, -0.12, 40), ma, cp); l3Mesh(l3Ring(0.48, 0.6, -0.28, -0.12, 64), ma, cp);
    G.jm = [l3Glow(LB.bad, 0), l3Glow(LB.out, 0)];
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, s = new THREE.Group(); s.rotation.z = a; cp.add(s); l3Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.13), ma, s, 0.34, 0, -0.2);
      [1, -1].forEach(sd => l3Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.07), G.jm[sd > 0 ? 0 : 1], s, 0.3, sd * 0.039, -0.2)); }
    { const g = new THREE.RingGeometry(0.5, 0.58, 24, 1, 2.0, 1.2); l3Mesh(g, l3Plain('#2B8A3E', { roughness: 0.6, side: THREE.DoubleSide }), cp, 0, 0, -0.115); }
    for (let k = 0; k < 8; k++) l3Mesh(l3Cyl(0.022, -0.12, -0.1, 6), l3Plain('#3A414A', steel), cp, 0.54 * Math.cos(k * Math.PI / 4 + 0.2), 0.54 * Math.sin(k * Math.PI / 4 + 0.2), 0);
    // Bras : moyeu, poutre, tampon de contact
    const ar = G.arm = grp(3), bm = l3Plain(LB.out, { metalness: 0.35, roughness: 0.45 });
    l3Mesh(l3Ring(0.47, 0.62, -0.08, 0.1, 56), bm, ar); l3Mesh(l3Extr(pmRR(new THREE.Shape(), -0.13, 0.45, 0.26, 1.85, 0.12), -0.06, 0.08, 12), bm, ar); l3Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.14), bm, ar, 0, 0.56, 0.01);
    // Consigne de départ (silhouette), partie du corps, mur
    G.body = l3Mesh(new THREE.BoxGeometry(1, 1, 1), l3Plain('#D8C3AE', { metalness: 0, roughness: 0.85 }), sc); G.wall = l3Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.7), l3Plain('#8A919A', { metalness: 0.3, roughness: 0.7 }), sc);
    G.cBodyD = pmLin('#B59C85'); G.cBodyL = pmLin('#D8C3AE'); G.cBad = pmLin(LB.bad); G.cOut = pmLin(LB.out);
    G.fc = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.03); G.tq = pm3Curl(l3Glow(LB.f, 0.45), 0.36, 0.018); G.tq.rotation.z = Math.PI / 2; sc.add(G.fc, G.tq);
  },
  update(G, S, K, dt, C) {
    const L = CT.Lb, a0 = -0.05, al = a0 + S.xR / L, ah = a0 + S.xH / L, ec = S.show.ecl ? 0.42 : 0, r = 2.0, P = (rr, a, o = 0) => [-rr * Math.sin(a) - o * Math.cos(a), rr * Math.cos(a) - o * Math.sin(a)];
    [G.car, G.fl, G.cp, G.arm].forEach(g => { const z = (g.userData.z - 3) * ec; g.position.z += (z - g.position.z) * Math.min(1, dt * 8 + (dt ? 0 : 1)); });
    G.fl.rotation.z = G.cp.rotation.z = G.arm.rotation.z = al;
    // Partie du corps : devant le bras, écrasée (grossi 6 fois) au contact ; mur derrière si elle est coincée
    const cmp = clamp((S.xR - S.xH) * 4 * 6, 0, 0.12), th = 0.3 - cmp, q = P(r, ah, 0.13 + 0.3 - th / 2 + clamp((S.xR - S.xH) * 4, 0, 0.03));
    G.body.scale.set(th, 0.6, 0.34); G.body.position.set(q[0], q[1], 0.01); G.body.rotation.z = ah; G.body.material.color.copy(C.dark ? G.cBodyD : G.cBodyL);
    const qw = P(r, a0 + CT.D / L, 0.13 + 0.3 + 0.045); G.wall.visible = S.ct === 'c'; G.wall.position.set(qw[0], qw[1], 0.01); G.wall.rotation.z = a0 + CT.D / L;
    if (S.F > 1) { const p0 = P(r, al, 0.13), p1 = P(r, al, 0.13 + 0.25 + 0.5 * clamp(S.F / K.lim, 0, 2)); l3Aim(G.fc, p0[0], p0[1], 0.2, p1[0], p1[1], 0.2); } else G.fc.visible = false;
    // Jauges et couple transmis
    const t = clamp(S.tJ / CT.Tfs, -1, 1), on = Math.min(1, Math.abs(t) * 3); G.jm[t >= 0 ? 0 : 1].emissiveIntensity = 0.15 + 0.85 * on; G.jm[t >= 0 ? 1 : 0].emissiveIntensity = 0.15 + 0.85 * on;
    G.jm[0].color.copy(t >= 0 ? G.cBad : G.cOut); G.jm[0].emissive.copy(G.jm[0].color); G.jm[1].color.copy(t >= 0 ? G.cOut : G.cBad); G.jm[1].emissive.copy(G.jm[1].color);
    G.tq.position.z = G.cp.position.z - 0.1; G.tq.visible = Math.abs(t) > 0.03; if (G.tq.visible) { G.tq.userData.set(0.4 + 2.2 * Math.abs(t)); G.tq.scale.y = t < 0 ? -1 : 1; }
  },
  noms(S, K, G) {
    const a = G.arm.rotation.z, P = (r, z, o = 0) => V3(-r * Math.sin(a) - o * Math.cos(a), r * Math.cos(a) - o * Math.sin(a), z);
    return [['Moteur et codeur', V3(0.45, 0.2, G.car.position.z - 1.4)], ['Réducteur harmonique', V3(0.6, 0.1, G.car.position.z - 0.7)], ['Bride de sortie du réducteur', V3(0.4, -0.15, G.fl.position.z - 0.4)],
      ['Capteur : couronne vissée au bras', V3(-0.58, 0.1, G.cp.position.z - 0.2)], ['Rayon et ses jauges', P(0.32, G.cp.position.z - 0.14, 0.2)], ['Bras', P(1.2, 0.08)], [K.Z[0][0].toUpperCase() + K.Z[0].slice(1), V3(G.body.position.x, G.body.position.y + 0.25, 0.18)]];
  },
};

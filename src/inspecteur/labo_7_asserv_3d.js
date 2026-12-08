// ----- Asservissement d'un axe : modèle 3D de l'articulation (axe z vers l'observateur, le bras balaie le plan x-y) -----
// De l'arrière vers l'avant : codeur, moteur (carter fixe), rotor et son aiguille orange (ce que mesure le codeur), réducteur montré comme un
// arbre de torsion en tranches (la rayure blanche se vrille quand le ressort travaille), bras bleu et sa charge, consigne en silhouette.
// Avec « Écarts grossis × 20 », moteur et bras s'écartent de la consigne vingt fois plus qu'en vrai, comme sur le schéma.
PHYS_LABS.asserv.m3 = {
  R: 1.75, tgt: [0, 0.8, -0.35], view: '2', dir: { non: [1.5, 0.55, 3.0] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.7, roughness: 0.38 };
    l3Mesh(l3Cyl(0.5, -1.45, -0.72, 48), l3Plain('#3A414A', { metalness: 0.5, roughness: 0.5 }), sc); l3Mesh(l3Cyl(0.6, -0.72, -0.64, 48), l3Plain('#7D8794', steel), sc);
    l3Mesh(l3Cyl(0.3, -1.68, -1.45, 40), l3Plain(LB.ok, { metalness: 0.3, roughness: 0.5 }), sc);
    l3Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.1), l3Plain('#7D8794', steel), sc, 0, -0.62, -1.05); l3Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.9), l3Plain('#7D8794', steel), sc, 0, -0.36, -1.08);
    // Cadran fixe : graduations tous les 5°, de −15° à +15° autour de la verticale
    for (let k = -4; k <= 4; k++) { const a = Math.PI / 2 + k * 5 * DEG * 1.0, m = l3Mesh(new THREE.BoxGeometry(k % 2 ? 0.05 : 0.09, 0.012, 0.012), l3Plain('#6B7280'), sc, 2.28 * Math.cos(a), 2.28 * Math.sin(a), -0.6); m.rotation.z = a; }
    // Rotor du moteur et son aiguille
    const mo = G.mot = new THREE.Group(); sc.add(mo); const om = l3Plain(LB.in, { metalness: 0.4, roughness: 0.42 });
    l3Mesh(l3Cyl(0.42, -0.62, -0.54, 48), om, mo); l3Mesh(new THREE.BoxGeometry(0.035, 2.2, 0.03), om, mo, 0, 1.1, -0.56);
    // Réducteur : arbre de torsion en 12 tranches
    G.seg = [...Array(12)].map((_, i) => { const g = new THREE.Group(); sc.add(g); l3Mesh(l3Cyl(0.13, -0.53 + i * 0.044, -0.53 + (i + 1) * 0.044 - 0.004, 28), l3Plain('#B9C0C8', steel), g);
      l3Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.04), l3Plain('#FFFFFF'), g, 0, 0.13, -0.51 + i * 0.044); return g; });
    // Bras, moyeu, charge
    const ar = G.arm = new THREE.Group(); sc.add(ar); const bm = l3Plain(LB.out, { metalness: 0.35, roughness: 0.45 });
    l3Mesh(l3Cyl(0.26, 0, 0.14, 40), bm, ar); const sh = new THREE.Shape(); pmRR(sh, -0.12, 0, 0.24, 2.0, 0.1); l3Mesh(l3Extr(sh, 0.02, 0.12, 12), bm, ar);
    G.load = l3Mesh(l3Cyl(1, 0.0, 1, 32), l3Plain('#59606A', steel), ar, 0, 2.0, 0.12);
    // Consigne : silhouette fine, derrière le bras
    G.ref = new THREE.Group(); sc.add(G.ref); const sr = new THREE.Shape(); pmRR(sr, -0.14, 0, 0.28, 2.06, 0.12);
    l3Mesh(l3Extr(sr, -0.03, -0.01, 12), new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.3, depthWrite: false }), G.ref);
    // Couple du moteur, poussée sur le bras
    G.tq = pm3Curl(l3Glow(LB.f, 0.45), 0.62, 0.022); G.tq.position.z = -0.58; G.tq.rotation.z = Math.PI / 2; sc.add(G.tq);
    G.kick = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.03); sc.add(G.kick);
  },
  update(G, S, K, dt, C) {
    const g = S.show.x20 ? 20 : 1, a0 = -AS.A / 2, r = K.R.th, am = a0 + r + g * (S.tm - r), al = a0 + r + g * (S.tl - r);
    G.ref.rotation.z = a0 + r; G.mot.rotation.z = am; G.arm.rotation.z = al; G.seg.forEach((s, i) => { s.rotation.z = am + (al - am) * i / 11; });
    const sl = 0.1 + 0.035 * S.m; G.load.scale.set(sl + 0.08, sl + 0.08, 0.1 + 0.05 * S.m); G.load.visible = S.m > 0.05;
    G.ref.children[0].material.color.set(C.dark ? '#FFFFFF' : '#14171A');
    const t = clamp(Math.abs(S.T) / AS.Tmax, 0, 1); G.tq.visible = t > 0.02; if (G.tq.visible) { G.tq.userData.set(0.3 + 2.4 * t); G.tq.scale.y = S.T < 0 ? -1 : 1; }
    if (S.kick > 0) { const x = -2.0 * Math.sin(al), y = 2.0 * Math.cos(al); l3Aim(G.kick, x + 0.75 * Math.cos(al), y + 0.75 * Math.sin(al), 0.2, x + 0.16 * Math.cos(al), y + 0.16 * Math.sin(al), 0.2); } else G.kick.visible = false;
  },
  noms(S, K, G) {
    const a = G.arm.rotation.z, m = G.mot.rotation.z, P = (r, t, z) => V3(-r * Math.sin(t), r * Math.cos(t), z);
    return [['Codeur : il mesure le moteur, pas le bras', V3(0, 0.3, -1.6)], ['Moteur', V3(0.45, 0.2, -1.1)], ['Aiguille : angle du moteur (ramené au bras)', P(1.5, m, -0.56)], ['Réducteur : un ressort de torsion', V3(0.13, 0, -0.3)],
      ['Bras', P(1.1, a, 0.12)], ['Charge', P(2.0, a, 0.2)], ['Consigne', P(1.75, G.ref.rotation.z, -0.02)]];
  },
};

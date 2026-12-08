// ----- Ellipses de vitesse et de force : modèle 3D (repère du groupe G.root : x, y dans le plan de la table, z vers le haut ; 1 unité = 100 mm) -----
// Les deux bras de l'atelier (l3Arm : 2R et plan 3R, un seul visible), posés sur une table. Au-dessus de la pointe, à plat : le disque bleu des
// vitesses et le disque violet des forces (cercles unité mis à l'échelle et tournés comme dans le schéma), la flèche rouge de la force appliquée,
// et aux articulations les flèches courbes orange des couples.
PHYS_LABS.ellipses.m3 = {
  R: 3.6, tgt: [0.6, -0.3, -1.4], view: '2', dir: { non: [0.15, 1.0, 0.95] },
  build(G) {
    const root = G.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; G.sc.add(root);
    G.arms = { 2: l3Arm(EL.L[2].map(v => v / 100)), 3: l3Arm(EL.L[3].map(v => v / 100)) }; root.add(G.arms[2].g, G.arms[3].g); const zt = G.arms[2].zt;
    l3Mesh(new THREE.BoxGeometry(7.6, 6.2, 0.3), l3Plain('#A3AAB3', { metalness: 0.1, roughness: 0.6 }), root, 0.6, 1.4, zt - 0.15);          // table
    const disc = (hex, z) => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
      const P = []; for (let i = 0; i < 96; i++) P.push(new THREE.Vector3(Math.cos(i * Math.PI / 48), Math.sin(i * Math.PI / 48), 0)); g.add(c, new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: hex }))); g.position.z = z; root.add(g); return g; };
    G.ev = disc(0x1971C2, 0.36); G.ef = disc(0x7048E8, 0.34);
    G.aF = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.035); root.add(G.aF);
    G.tq = [0.5, 0.36, 0.3].map(r => { const c = pm3Curl(l3Glow(LB.in, 0.5), r, 0.022); root.add(c); return c; });
  },
  update(G, S, K) {
    const A = G.arms[S.rob], kf = EL.kv * EL.c * EL.c, T = K.T, reach = K.L.reduce((s, v) => s + v, 0);
    G.arms[2].g.visible = S.rob === '2'; G.arms[3].g.visible = S.rob === '3'; A.set(K.q);
    [[G.ev, S.show.vit, EL.kv * K.s1, EL.kv * K.s2], [G.ef, S.show.for, kf / K.s1, Math.min(EL.fmax, kf / Math.max(K.s2, 1e-6))]].forEach(([d, on, a, b]) => { d.visible = !!on; d.position.x = T[0] / 100; d.position.y = T[1] / 100; d.rotation.z = K.th; d.scale.set(Math.max(0.01, a / 100), Math.max(0.01, b / 100), 1); });
    if (S.F > 0) l3Aim(G.aF, T[0] / 100, T[1] / 100, 0.38, (T[0] + K.Fx * EL.kF) / 100, (T[1] + K.Fy * EL.kF) / 100, 0.38); else G.aF.visible = false;
    let a0 = 0; const tref = Math.max(1e-6, S.F * reach / 1000);
    G.tq.forEach((c, i) => { const tq = K.tau[i]; if (tq === undefined) { c.visible = false; return; } a0 += K.q[i]; const d = 2.2 * tq / tref; c.visible = Math.abs(d) > 0.08; if (!c.visible) return;
      c.position.set(K.P[i][0] / 100, K.P[i][1] / 100, 0.32 + 0.09 * i); c.scale.y = d < 0 ? -1 : 1; c.rotation.z = a0 + 0.3 * Math.sign(d); c.userData.set(Math.abs(d)); });
  },
  noms(S, K, G) {
    const W = (x, y, z) => V3(x / 100, z, -y / 100), T = K.T, a = K.th, b = a + Math.PI / 2, fb = Math.min(EL.fmax, EL.kv * EL.c * EL.c / Math.max(K.s2, 1e-6));
    return [['Axe 1', W(0, 0, 0.2)], ['Axe 2 (coude)', W(K.P[1][0], K.P[1][1], 0.3)], ...(K.n > 2 ? [['Axe 3', W(K.P[2][0], K.P[2][1], 0.4)]] : []),
      ...(S.show.vit ? [['Vitesses possibles', W(T[0] + EL.kv * K.s1 * Math.cos(a), T[1] + EL.kv * K.s1 * Math.sin(a), 0.36)]] : []), ...(S.show.for ? [['Forces tenues', W(T[0] - fb * Math.cos(b), T[1] - fb * Math.sin(b), 0.34)]] : []),
      ...(S.F > 0 ? [['Force appliquée', W(T[0] + K.Fx * EL.kF, T[1] + K.Fy * EL.kF, 0.38)]] : [])];
  },
};

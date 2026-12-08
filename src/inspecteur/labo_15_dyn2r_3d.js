// ----- Dynamique du bras 2R : modèle 3D (repère du groupe G.root : le bras travaille dans le plan x-y, ses axes sont selon z ; 1 unité = 100 mm) -----
// Le même bras (l3Arm) et le même bâti servent aux deux montages : plan vertical (le bâti est un mur, le poids tire dans le plan) ou plan horizontal
// (G.root couché : le bâti devient une table, le poids est repris par les roulements). Charge en bout, silhouette de la posture d'arrivée,
// flèches courbes des deux couples (à l'échelle de la plus grande pointe du cycle), flèches du poids de la charge et de l'actionneur du coude.
PHYS_LABS.dyn2r.m3 = {
  R: 3.0, tgt: [1.0, 0.8, 0], view: '2', dir: { non: [0.55, 0.3, 1.6] },
  build(G) {
    const root = G.root = new THREE.Group(); G.sc.add(root);
    const L = DY.L.map(v => v * 10), A = G.arm = l3Arm(L, { pen: false }), steel = { metalness: 0.75, roughness: 0.34 };
    root.add(A.g); G.gh = l3Arm(L, { ghost: true }); root.add(G.gh.g);
    l3Mesh(new THREE.BoxGeometry(5.4, 4.2, 0.25), l3Plain('#8E959E', { metalness: 0.1, roughness: 0.6 }), root, 1.0, 0.8, A.zt - 0.125);          // bâti : mur ou table
    G.ch = l3Mesh(l3Cyl(1, 0.09, 0.39, 32), l3Plain('#4A5058', steel), A.tip);                                                                  // charge (rayon mis à l'échelle)
    G.tq = [0.5, 0.36].map(r => { const c = pm3Curl(l3Glow(LB.in, 0.5), r, 0.022); root.add(c); return c; });
    G.w = [0, 1].map(() => { const a = pm3Arrow(l3Plain('#2B3036', { roughness: 0.6 }), G, 0.03); G.sc.add(a); return a; });
  },
  update(G, S, K) {
    const [L1, L2] = DY.L.map(v => v * 10), q = K.q, vert = S.plan === 'v', pk = Math.max(K.cy.pk[0], K.cy.pk[1], 1e-6);
    if (G.plan !== S.plan) { G.plan = S.plan; this.tgt = vert ? [1.0, 0.8, 0] : [1.0, -0.3, -0.8]; this.dir.non = vert ? [0.55, 0.3, 1.6] : [0.3, 1.0, 1.3]; l3Fit(); }          // la caméra suit le montage
    G.root.rotation.x = vert ? 0 : -Math.PI / 2; G.arm.set(q); G.gh.set(DY.M[S.mvt][K.back ? 0 : 1].map(v => v * DEG));
    const rc = S.mc > 0 ? 0.05 + 0.13 * Math.cbrt(S.mc) : 0; G.ch.visible = rc > 0; G.ch.scale.set(rc, rc, 1);
    const ex = L1 * Math.cos(q[0]), ey = L1 * Math.sin(q[0]), tx = ex + L2 * Math.cos(q[0] + q[1]), ty = ey + L2 * Math.sin(q[0] + q[1]);
    [[0, 0, 0.3, K.t1.tot, q[0]], [ex, ey, 0.4, K.t2.tot, q[0] + q[1]]].forEach(([x, y, z, tq, a0], i) => {
      const c = G.tq[i], d = 2.2 * tq / pk; c.visible = Math.abs(d) > 0.08; if (!c.visible) return;
      c.position.set(x, y, z); c.scale.y = d < 0 ? -1 : 1; c.rotation.z = a0 + 0.3 * Math.sign(d); c.userData.set(Math.abs(d));
    });
    // Poids : flèches vers le bas du monde, depuis l'actionneur du coude et depuis la charge
    const W = (x, y, z) => vert ? [x, y, z] : [x, z, -y];
    [[ex, ey, 0.25, DY.ma], [tx, ty, 0.3, S.mc]].forEach(([x, y, z, m], i) => { const p = W(x, y, z), a = G.w[i]; if (m > 0) l3Aim(a, p[0], p[1], p[2], p[0], p[1] - 0.12 * m * DY.g, p[2]); else a.visible = false; });
  },
  noms(S, K, G) {
    const [L1, L2] = DY.L.map(v => v * 10), q = K.q, vert = S.plan === 'v', W = (x, y, z) => vert ? V3(x, y, z) : V3(x, z, -y), ex = L1 * Math.cos(q[0]), ey = L1 * Math.sin(q[0]);
    return [['Moteur et réducteur de l’axe 1', W(0, 0, 0.2)], ['Segment 1', W(ex / 2, ey / 2, 0.07)], ['Moteur et réducteur du coude', W(ex, ey, 0.28)], ['Segment 2', W(ex + L2 / 2 * Math.cos(q[0] + q[1]), ey + L2 / 2 * Math.sin(q[0] + q[1]), 0.16)],
      ...(S.mc > 0 ? [['Charge : ' + fr(S.mc, 1) + ' kg', W(ex + L2 * Math.cos(q[0] + q[1]), ey + L2 * Math.sin(q[0] + q[1]), 0.5)]] : []), [vert ? 'Bâti vertical' : 'Table', W(-1.2, 2.5, G.arm.zt)]];
  },
};

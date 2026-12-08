// ----- Répétabilité et exactitude : modèle 3D (repère du groupe G.root : x, y dans le plan du marbre, z vers le haut ; 1 unité = 100 mm) -----
// Le bras 2R (l3Arm) posé sur un marbre de métrologie, les silhouettes des reculs, la pose visée, un laser de poursuite qui suit le réflecteur
// de la pointe, et une loupe posée sur le marbre : le nuage des poses atteintes, grossi comme dans le schéma (disque de rayon 1 pour la demi-largeur K.H).
// rpRod : tige fine entre deux points, à poser par l3Aim (faisceau du laser, pieds du trépied, traits de la loupe)
function rpRod(mat, r, par) { const g = new THREE.CylinderGeometry(1, 1, 1, 8); g.rotateZ(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.userData.set = L => m.scale.set(L, r, r); if (par) par.add(m); return m; }
PHYS_LABS.repet.m3 = {
  R: 3.75, tgt: [1.95, -0.45, 0.6], view: '2', dir: { non: [0.22, 1.0, 1.15] },
  build(G) {
    const root = G.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; G.sc.add(root);
    const L = [R2.L1 / 100, R2.L2 / 100], A = G.arm = l3Arm(L), zt = A.zt, steel = { metalness: 0.75, roughness: 0.34 }, noir = l3Plain('#3A414A', steel), ink = l3Plain('#14171A', { roughness: 0.6 });
    root.add(A.g); G.gh = [1, -1].map(() => { const a = l3Arm(L, { ghost: true }); root.add(a.g); return a; });
    l3Mesh(new THREE.BoxGeometry(6.4, 6.3, 0.3), l3Plain('#A3AAB3', { metalness: 0.1, roughness: 0.6 }), root, 2.0, -0.55, zt - 0.15);          // marbre
    G.refl = l3Mesh(new THREE.SphereGeometry(0.075, 24, 16), l3Plain('#F1F3F5', { metalness: 0.95, roughness: 0.12 }), A.tip, 0, 0, 0.34);   // réflecteur du laser
    G.tg = l3Mesh(l3Ring(0.1, 0.125, 0, 0.012, 40), ink, root, 0, 0, zt + 0.001);                                                              // pose visée
    // Laser de poursuite : trépied, colonne, fourche, tête qui s'oriente, faisceau
    const T = G.tr = new THREE.Group(); T.position.set(4.55, -1.75, zt); root.add(T);
    for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.4; l3Aim(rpRod(noir, 0.028, T), 0, 0, 0.72, 0.42 * Math.cos(a), 0.42 * Math.sin(a), 0); }
    l3Mesh(l3Cyl(0.05, 0.66, 1.0, 20), noir, T); l3Mesh(l3Cyl(0.15, 1.0, 1.06, 32), l3Plain('#C9CED4', steel), T);
    const H = G.th = new THREE.Group(); H.position.z = 1.06; T.add(H);
    l3Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.3), l3Plain('#E9ECEF', { metalness: 0.3, roughness: 0.45 }), H, 0, 0.13, 0.15); l3Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.3), l3Plain('#E9ECEF', { metalness: 0.3, roughness: 0.45 }), H, 0, -0.13, 0.15);
    const O = G.opt = new THREE.Group(); O.position.z = 0.2; H.add(O); { const g = new THREE.CylinderGeometry(0.1, 0.1, 0.2, 28); g.rotateZ(-Math.PI / 2); l3Mesh(g, l3Plain('#2F353C', steel), O); const f = new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24); f.rotateZ(-Math.PI / 2); l3Mesh(f, l3Glow(LB.bad, 0.7), O, 0.1, 0, 0); }
    G.beam = rpRod(l3Glow(LB.bad, 0.9), 0.009, root);
    // Loupe : disque clair, bord, réticule, 30 points, barycentre, cercle RP, flèche AP ; deux traits la relient à la pose visée
    const Lp = G.lp = new THREE.Group(); Lp.position.set(1.75, -2.45, zt); root.add(Lp);
    l3Mesh(l3Cyl(1.0, 0, 0.02, 64), l3Plain('#F6F4F0', { metalness: 0, roughness: 0.9 }), Lp); l3Mesh(l3Ring(1.0, 1.05, 0, 0.035, 64), noir, Lp);
    l3Mesh(new THREE.BoxGeometry(1.9, 0.012, 0.004), ink, Lp, 0, 0, 0.022); l3Mesh(new THREE.BoxGeometry(0.012, 1.9, 0.004), ink, Lp, 0, 0, 0.022); l3Mesh(l3Cyl(0.035, 0.02, 0.03, 16), ink, Lp);
    const sg = new THREE.SphereGeometry(0.036, 12, 8), mb = l3Plain(LB.out, { roughness: 0.5 }), mo = l3Plain(LB.in, { roughness: 0.5 }); G.mb = mb; G.mo = mo;
    G.pt = []; for (let i = 0; i < RP.n; i++) G.pt.push(l3Mesh(sg, mb, Lp, 0, 0, 0.04));
    G.bar = l3Mesh(new THREE.SphereGeometry(0.052, 16, 10), l3Glow(LB.bad, 0.5), Lp, 0, 0, 0.05); G.ap = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.016); Lp.add(G.ap);
    G.ring = l3Mesh(new THREE.BufferGeometry(), l3Glow(LB.vio, 0.5), Lp, 0, 0, 0.03); G.rr = -1;
    const tm = l3Plain('#4A5058', { metalness: 0.2, roughness: 0.6 }); G.tl = [rpRod(tm, 0.008, root), rpRod(tm, 0.008, root)];
  },
  update(G, S, K) {
    const zt = G.arm.zt, q = K.q, da = RP.da * DEG, x = K.xc / 100, y = K.yc / 100, k = 0.9 / K.H, L1 = R2.L1 / 100, L2 = R2.L2 / 100;
    G.arm.set(q); G.gh[0].set([K.qc[0] - da, K.qc[1] - da]); G.gh[1].set([K.qc[0] + da, K.qc[1] + da]); G.gh[1].g.visible = S.app === 'deux'; G.tg.position.set(x, y, zt + 0.001);
    // Le faisceau va de la tête du laser au réflecteur
    const px = L1 * Math.cos(q[0]) + L2 * Math.cos(q[0] + q[1]), py = L1 * Math.sin(q[0]) + L2 * Math.sin(q[0] + q[1]), pz = 0.09 + 0.34, T = G.tr.position, hz = zt + 1.26, dx = px - T.x, dy = py - T.y;
    G.th.rotation.z = Math.atan2(dy, dx); G.opt.rotation.y = -Math.atan2(pz - hz, Math.hypot(dx, dy)); l3Aim(G.beam, T.x, T.y, hz, px, py, pz);
    // La loupe
    G.pt.forEach((m, i) => { const p = S.pts[i]; m.visible = !!p; if (p) { m.position.set(p[0] * k, p[1] * k, 0.04); m.material = p[2] > 0 ? G.mb : G.mo; } });
    const iso = S.show.iso && K.n > 1; G.bar.visible = G.ring.visible = iso; G.ap.visible = false;
    if (iso) { G.bar.position.set(K.bx * k, K.by * k, 0.05); G.ring.position.set(K.bx * k, K.by * k, 0.03); const r = Math.max(0.02, K.RP * k);
      if (Math.abs(r - G.rr) > 0.003) { G.rr = r; G.ring.geometry.dispose(); G.ring.geometry = new THREE.TorusGeometry(r, 0.011, 6, 64); }
      if (K.AP * k > 0.12) l3Aim(G.ap, 0, 0, 0.05, K.bx * k, K.by * k, 0.05); }
    const P = G.lp.position, ux = x - P.x, uy = y - P.y, n = Math.hypot(ux, uy), nx = -uy / n, ny = ux / n;
    G.tl.forEach((m, i) => { const s = i ? 1 : -1; l3Aim(m, x + s * nx * 0.11, y + s * ny * 0.11, zt + 0.006, P.x + s * nx * 1.02, P.y + s * ny * 1.02, zt + 0.006); });
  },
  noms(S, K, G) {
    const W = (x, y, z) => V3(x, z, -y), zt = G.arm.zt, q = K.q, L1 = R2.L1 / 100, L2 = R2.L2 / 100, ex = L1 * Math.cos(q[0]), ey = L1 * Math.sin(q[0]), T = G.tr.position, P = G.lp.position;
    return [['Axe 1', W(0, 0, 0.2)], ['Axe 2', W(ex, ey, 0.3)], ['Réflecteur', W(ex + L2 * Math.cos(q[0] + q[1]), ey + L2 * Math.sin(q[0] + q[1]), 0.5)], ['Pose visée', W(K.xc / 100 + 0.12, K.yc / 100, zt)],
      ['Laser de poursuite', W(T.x, T.y, zt + 1.3)], ['Marbre', W(-1.2, 1.9, zt)], ['Loupe : le nuage, très grossi', W(P.x + 0.75, P.y - 0.6, zt + 0.03)]];
  },
};

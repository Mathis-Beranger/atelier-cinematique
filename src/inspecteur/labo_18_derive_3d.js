// ----- Dérive de la pseudo-inverse : modèle 3D (repère du groupe G.root : x, y dans le plan de la table, z vers le haut ; 1 unité = 100 mm) -----
// Le plan 3R (l3Arm) sur sa table, sa silhouette de départ en ombre, le trajet de la pointe tracé en noir sur une feuille, le point de départ en rouge,
// et sur la table les traces du coude (axe 2) et du poignet (axe 3) : elles se referment si la posture est répétable, elles glissent si elle dérive.
PHYS_LABS.derive.m3 = {
  R: 2.6, tgt: [0.95, -0.3, -0.55], view: '2', dir: { non: [0.15, 1.0, 0.95] },
  build(G) {
    const root = G.root = new THREE.Group(); root.rotation.x = -Math.PI / 2; G.sc.add(root);
    const L = DR.L.map(v => v / 100), A = G.arm = l3Arm(L), zt = G.zt = A.zt; G.gh = l3Arm(L, { ghost: true }); root.add(G.gh.g, A.g);
    l3Mesh(new THREE.BoxGeometry(4.8, 3.8, 0.3), l3Plain('#A3AAB3', { metalness: 0.1, roughness: 0.6 }), root, 0.95, 0.55, zt - 0.15);                // table
    l3Mesh(new THREE.BoxGeometry(2.0, 2.0, 0.012), l3Plain('#F6F4F0', { metalness: 0, roughness: 0.9 }), root, DR.c[0] / 100, DR.c[1] / 100, zt + 0.006);          // feuille
    const line = (n, hex, loop) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const l = new (loop ? THREE.LineLoop : THREE.Line)(g, new THREE.LineBasicMaterial({ color: hex })); l.frustumCulled = false; root.add(l); return l; };
    G.path = line(120, 0x14171A, true); G.t2 = line(2400, LB.f); G.t3 = line(2400, LB.ok); G.key = '';
    G.st = l3Mesh(new THREE.SphereGeometry(0.04, 16, 10), l3Glow(LB.bad, 0.6), root);
  },
  update(G, S, K) {
    const zt = G.zt, key = S.traj + S.cote;
    G.arm.set(S.q); G.gh.set(S.qr); G.gh.g.visible = !!S.show.gh;
    if (key !== G.key) { G.key = key; const A = G.path.geometry.attributes.position.array; for (let i = 0; i < 120; i++) { const p = drPath(S, i / 120); A[3 * i] = p[0] / 100; A[3 * i + 1] = p[1] / 100; A[3 * i + 2] = zt + 0.016; } G.path.geometry.attributes.position.needsUpdate = true;
      const s = drPath(S, 0); G.st.position.set(s[0] / 100, s[1] / 100, zt + 0.03); }
    // Traces du coude et du poignet, projetées sur la table
    const showTr = !!S.show.tr, n = Math.min(S.tr.length, 2400), lastTr = n ? S.tr[n - 1] : null;
    G.t2.visible = G.t3.visible = showTr;
    if (showTr && (G._trN !== n || G._trLast !== lastTr)) {
      G._trN = n; G._trLast = lastTr;
      const A2 = G.t2.geometry.attributes.position.array, A3 = G.t3.geometry.attributes.position.array;
      for (let i = 0; i < n; i++) { const r = S.tr[i]; A2[3 * i] = r[0] / 100; A2[3 * i + 1] = r[1] / 100; A2[3 * i + 2] = zt + 0.012; A3[3 * i] = r[2] / 100; A3[3 * i + 1] = r[3] / 100; A3[3 * i + 2] = zt + 0.012; }
      G.t2.geometry.setDrawRange(0, n); G.t2.geometry.attributes.position.needsUpdate = true;
      G.t3.geometry.setDrawRange(0, n); G.t3.geometry.attributes.position.needsUpdate = true;
    }
  },
  noms(S, K, G) {
    const W = (x, y, z) => V3(x / 100, z, -y / 100), zt = G.zt, s = drPath(S, 0), h = S.cote / 2;
    return [['Axe 1', W(0, 0, 0.2)], ['Axe 2', W(K.P[1][0], K.P[1][1], 0.3)], ['Axe 3', W(K.P[2][0], K.P[2][1], 0.4)], ['Trajet de la pointe', W(DR.c[0], DR.c[1] + h, zt)], ['Départ', W(s[0], s[1], zt + 0.03)],
      ...(S.show.gh && S.lap ? [['Posture de départ', W(...drKin(S.qr).P[2], 0.2)]] : [])];
  },
};

// ----- Variateur : modèle 3D de l'étage de puissance (y vers le haut) -----
// Radiateur, condensateurs du bus, barre + (au fond) et barre − (devant), trois bras de deux transistors (celui qui conduit s'allume dans la
// couleur de sa phase ; la pastille du point milieu passe au rouge quand la phase est reliée au +, au bleu quand elle l'est au −), trois fils
// vers le moteur avec le courant qui y circule, moteur ramené à une paire de pôles (son rotor suit le champ des trois bobines).
PHYS_LABS.variateur.m3 = {
  R: 2.7, tgt: [0.4, 0.5, 0], view: '2', dir: { non: [0.35, 1.0, 2.6] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.7, roughness: 0.4 }, box = (w, h, d, m, x, y, z) => l3Mesh(new THREE.BoxGeometry(w, h, d), m, sc, x, y, z), XS = [-0.9, 0, 0.9], cols = PM_PH.map(n => PM_COL[n]);
    const alu = l3Plain('#AEB5BD', steel); box(3.1, 0.14, 2.1, alu, 0, 0.21, 0); for (let k = 0; k < 14; k++) box(0.05, 0.3, 2.1, alu, -1.43 + k * 0.22, 0, 0);
    const blue = l3Plain('#1971C2', { metalness: 0.6, roughness: 0.35 });
    box(3.7, 0.07, 0.12, l3Plain(LB.bad, { metalness: 0.6, roughness: 0.35 }), -0.3, 0.42, -0.86); box(3.7, 0.07, 0.12, blue, -0.3, 0.42, 0.86);
    [-0.33, 0.33].forEach(z => { const c = l3Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.8, 40), l3Plain('#23405C', { metalness: 0.3, roughness: 0.4 }), sc, -1.95, 0.6, z); l3Mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.06, 40), l3Plain('#C9CED4', steel), c, 0, 0.4, 0); });
    box(0.1, 0.07, 1.72, l3Plain('#8A919A', steel), -1.95, 1.02, 0);
    [-0.86, 0.86].forEach(z => box(0.07, 0.62, 0.07, z < 0 ? l3Plain(LB.bad) : blue, -1.95, 0.72, z));
    // Trois bras : transistor du haut (vers la barre +), transistor du bas (vers la barre −), point milieu
    G.tr = []; G.node = []; G.paths = [];
    const wire = (a, b, m, r = 0.028) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 10), w = l3Mesh(g, m, sc); w.position.copy(a).addScaledVector(d, 0.5); w.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return w; };
    const mx = 2.4, my = 0.85;
    XS.forEach((x, k) => {
      const mk = () => new THREE.MeshStandardMaterial({ color: pmLin('#3A414A'), emissive: pmLin(cols[k]), emissiveIntensity: 0, metalness: 0.2, roughness: 0.5 });
      const hi = box(0.5, 0.2, 0.42, mk(), x, 0.38, -0.43), lo = box(0.5, 0.2, 0.42, mk(), x, 0.38, 0.43); G.tr.push([hi, lo]);
      box(0.12, 0.05, 0.3, l3Plain('#C9CED4', steel), x, 0.46, -0.72); box(0.12, 0.05, 0.3, l3Plain('#C9CED4', steel), x, 0.46, 0.72);
      box(0.12, 0.05, 0.5, l3Plain(cols[k], { metalness: 0.5, roughness: 0.4 }), x, 0.5, 0);
      G.node.push(l3Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.4 }), sc, x, 0.56, 0));
      const yk = 1.0 + 0.16 * (2 - k), a = Math.PI / 2 + k * 2 * Math.PI / 3, P = [V3(x, 0.56, 0), V3(x, yk, 0), V3(mx - 0.75 + 0.1 * k, yk, 0), V3(mx + 0.5 * Math.cos(a), my + 0.5 * Math.sin(a), 0.32)], wm = l3Plain(cols[k], { metalness: 0.3, roughness: 0.45 });
      for (let i = 0; i < 3; i++) wire(P[i], P[i + 1], wm); P.slice(1, 3).forEach(p => l3Mesh(new THREE.SphereGeometry(0.028, 10, 8), wm, sc, p.x, p.y, p.z));
      const L = [0]; for (let i = 0; i < 3; i++) L.push(L[i] + P[i].distanceTo(P[i + 1])); G.paths.push({ P, L, f: 0 });
      const t = l3Tag(PM_PH[k], cols[k], 0.2); t.position.set(x, yk + 0.16, 0); sc.add(t);
      // Bobine du moteur
      const c = box(0.2, 0.26, 0.5, l3Plain(cols[k], { metalness: 0.4, roughness: 0.4 }), mx + 0.4 * Math.cos(a), my + 0.4 * Math.sin(a), 0); c.rotation.z = a - Math.PI / 2;
    });
    const tp = l3Tag('+', LB.bad, 0.26); tp.position.set(1.75, 0.5, -0.86); sc.add(tp); const tm = l3Tag('−', '#1971C2', 0.26); tm.position.set(1.75, 0.5, 0.86); sc.add(tm);
    // Courant : flèches le long des fils (vers le moteur si le courant est positif)
    G.NC = 9; G.cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.14, 12), l3Glow('#FFFFFF', 0.45), 3 * G.NC); G.cones.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.cones.frustumCulled = false; sc.add(G.cones);
    // Moteur : culasse, rotor à une paire de pôles
    l3Mesh(l3Ring(0.52, 0.66, -0.25, 0.25, 64), l3Plain('#98A1AB', steel), sc, mx, my, 0); box(0.9, 0.08, 0.5, alu, mx, my - 0.7, 0);
    const ro = G.rotor = new THREE.Group(); ro.position.set(mx, my, 0); sc.add(ro);
    [[PM_COL.N, 0], [PM_COL.S, Math.PI]].forEach(([c, a]) => { const g = new THREE.CylinderGeometry(0.24, 0.24, 0.54, 32, 1, false, a - Math.PI / 2 + Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); l3Mesh(g, l3Plain(c, { metalness: 0.3, roughness: 0.4, side: THREE.DoubleSide }), ro); });
    l3Mesh(l3Cyl(0.07, -0.3, 0.55, 20), l3Plain('#C9CED4', { metalness: 0.85, roughness: 0.28 }), ro);
    const ar = pm3Arrow(l3Glow('#FFFFFF', 0.4), G, 0.02); ar.userData.set(0.4); ar.rotation.z = Math.PI / 2; ar.position.z = 0.285; ro.add(ar);
    G.fld = pm3Arrow(l3Glow(LB.f, 0.5), G, 0.022); sc.add(G.fld); G.mc = [mx, my];
  },
  update(G, S, K, dt) {
    const th = S.n ? Math.sign(K.W.we) * 2 * Math.PI * K.j / VA.M : 0.6, M4 = _pm.m, Q = _pm.q, P = _pm.p, D = _pm.d, Sc = _pm.s, Y = _pm.Y;
    G.tr.forEach(([hi, lo], k) => { const g = K.g[k]; hi.material.emissiveIntensity = g ? 0.95 : 0; lo.material.emissiveIntensity = g ? 0 : 0.95; hi.position.y = g ? 0.38 : 0.38; G.node[k].material.color.set(g ? '#E03131' : '#1971C2'); G.node[k].material.emissive.set(g ? '#E03131' : '#1971C2'); });
    G.cones.visible = !!S.show.cour;
    if (G.cones.visible && (dt > 0 || !G._cInit || G._cJ !== K.j)) {
      G._cInit = true; G._cJ = K.j;
      G.paths.forEach((pa, k) => {
        const i = K.i[k] / PM.Imax, on = Math.abs(i) > 0.03, Lt = pa.L[3], sc = on ? 0.6 + 0.6 * Math.abs(i) : 0; pa.f = ((pa.f + dt * 0.9 * i / Lt) % 1 + 1) % 1;
        for (let c = 0; c < G.NC; c++) { const s = ((c / G.NC + pa.f) % 1) * Lt; let j = 0; while (j < 2 && s > pa.L[j + 1]) j++;
          D.copy(pa.P[j + 1]).sub(pa.P[j]).normalize(); P.copy(pa.P[j]).addScaledVector(D, s - pa.L[j]); if (i < 0) D.negate(); Q.setFromUnitVectors(Y, D); Sc.set(sc, sc, sc); M4.compose(P, Q, Sc); G.cones.setMatrixAt(k * G.NC + c, M4); }
      });
      G.cones.instanceMatrix.needsUpdate = true;
    }
    G.rotor.rotation.z = th + Math.PI / 2;
    let bx = 0, by = 0; K.i.forEach((i, k) => { const a = Math.PI / 2 + k * 2 * Math.PI / 3; bx += i * Math.cos(a); by += i * Math.sin(a); });
    const L = Math.hypot(bx, by) / (1.5 * PM.Imax) * 0.5; if (S.show.vec && L > 0.02) l3Aim(G.fld, G.mc[0], G.mc[1], 0.36, G.mc[0] + bx / Math.hypot(bx, by) * L, G.mc[1] + by / Math.hypot(bx, by) * L, 0.36); else G.fld.visible = false;
  },
  noms() {
    return [['Condensateurs du bus (310 V)', V3(-1.95, 1.0, 0.33)], ['Barre +', V3(-1.5, 0.46, -0.86)], ['Barre −', V3(-1.5, 0.46, 0.86)], ['Transistors du haut', V3(-0.9, 0.48, -0.43)],
      ['Transistors du bas', V3(-0.9, 0.48, 0.5)], ['Radiateur', V3(1.3, 0.1, 1.05)], ['Moteur', V3(2.4, 0.2, 0.25)]];
  },
};

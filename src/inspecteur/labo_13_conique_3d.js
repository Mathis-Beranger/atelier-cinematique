// ----- Renvoi conique du poignet : modèle 3D de principe (x : axe de l'avant-bras et de l'arbre 6 ; y : axe 5, vertical ici ; W à l'origine) -----
// Fixe : bout de l'avant-bras (bloc et joue du bas), arbre de l'axe 6 et son pignon (orange), réducteur s'il est placé avant le renvoi.
// Sur l'axe 5 : la roue libre (grise, ajourée pour voir dessous, refaite quand son nombre de dents change). Mobile autour de l'axe 5 : le corps du
// poignet (bleu), le pignon de sortie, le réducteur s'il est après le renvoi, la bride et son repère blanc ; l'index sombre montre l'angle voulu.
// Rayon primitif des pignons : 0,5 ; de la roue : Z2 / 26. Les cônes primitifs (translucides) ont leur sommet en W.
// bvGear : couronne conique dentée sans fonds (bande de dents seule), le long de +y, de y = 0 (rayon ra) à y = h (rayon rb).
function bvGear(ra, rb, h, n, depth) {
  const g = new THREE.CylinderGeometry(rb, ra, h, n * 2, 1, true).translate(0, h / 2, 0), p = g.attributes.position, A = p.array;
  for (let i = 0; i < p.count; i++) { const x = A[3 * i], z = A[3 * i + 2], rr = Math.hypot(x, z), k = Math.round(Math.atan2(z, x) / (Math.PI / n)), f = ((k % 2) + 2) % 2 ? 1 - depth / rr : 1; A[3 * i] = x * f; A[3 * i + 2] = z * f; }
  const ng = g.toNonIndexed(); g.dispose(); ng.computeVertexNormals(); return ng;
}
PHYS_LABS.conique.m3 = {
  R: 3.5, tgt: [-0.55, -0.1, 0], view: '2', dir: { non: [0.25, 0.85, 2.3] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.75, roughness: 0.34 }, rp = 0.5, gris = l3Plain('#C9CED4', { metalness: 0.5, roughness: 0.45 }), noir = l3Plain('#3A414A', steel), blanc = l3Plain('#FFFFFF');
    const cx = (r, x0, x1, n = 32) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, n); g.rotateZ(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, 0); return g; }, cy = (r, y0, y1, n = 40) => new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(0, (y0 + y1) / 2, 0);
    const pig = (par, sens, mat) => { const h = new THREE.Group(); h.rotation.z = -sens * Math.PI / 2; par.add(h); const m = l3Mesh(inspGearG(rp + 0.03, 0.66 * rp + 0.02, 0.34, BV.Z1, 0.07), mat, h); return { h, m }; };
    // Avant-bras : bloc (le moteur de l'axe 6 est dedans), joue du bas, pivot de l'axe 5
    l3Mesh(new THREE.BoxGeometry(1.3, 1.9, 1.8), gris, sc, -3.0, -0.12, 0); l3Mesh(new THREE.BoxGeometry(2.4, 0.14, 1.8), gris, sc, -1.2, -1.0, 0); l3Mesh(cy(0.9, -1.07, -0.93, 48), gris, sc);
    l3Mesh(cy(0.08, -0.93, 0.78, 20), l3Plain('#C9CED4', { metalness: 0.9, roughness: 0.25 }), sc); l3Mesh(cy(0.15, 0.72, 0.8, 20), noir, sc);
    G.rav = l3Mesh(cx(0.55, -2.35, -1.95, 40), l3Plain('#7D8794', steel), sc);
    // Arbre de l'axe 6 et son pignon
    const om = l3Plain(LB.in, { metalness: 0.5, roughness: 0.4 }), I = G.in = new THREE.Group(); sc.add(I);
    l3Mesh(cx(0.075, -2.4, -0.55, 20), om, I); l3Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.03), blanc, I, -1.9, 0.075, 0); G.p1 = pig(I, 1, om);
    // Roue libre sur l'axe 5 (refaite dans update)
    G.wh = new THREE.Group(); sc.add(G.wh); G.wm = l3Plain('#98A1AB', Object.assign({ side: THREE.DoubleSide }, steel)); G.z2 = 0; G.mk = l3Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.06), blanc, G.wh);
    // Poignet : semelle et moyeu sur le pivot, palier, pignon de sortie et son arbre, réducteur, bride
    const W = G.w = new THREE.Group(); sc.add(W); const bm = l3Plain(LB.out, { metalness: 0.4, roughness: 0.45 }), bc = l3Plain('#1864AB', { metalness: 0.4, roughness: 0.45 });
    l3Mesh(cy(0.5, -0.9, -0.76, 40), bm, W); G.arm = l3Mesh(new THREE.BoxGeometry(1, 0.14, 0.9), bm, W); G.pal = new THREE.Group(); W.add(G.pal);
    l3Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.7), bm, G.pal, 0, -0.53, 0); { const g = new THREE.TorusGeometry(0.19, 0.085, 10, 28); g.rotateY(Math.PI / 2); l3Mesh(g, bc, G.pal, 0, 0, 0); }
    const O = G.out = new THREE.Group(); G.pal.add(O); G.p3 = pig(O, -1, bm); G.p3.m.rotation.y = Math.PI / BV.Z3; G.so = l3Mesh(cx(0.075, -1, 0, 20), bm, O); l3Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), blanc, O, 0.2, 0.075, 0);
    G.rap = l3Mesh(cx(0.5, 0.36, 0.9, 40), bc, G.pal);
    const F = G.fl = new THREE.Group(); G.pal.add(F); l3Mesh(cx(0.5, 0, 0.13, 48), l3Plain('#D0D5DB', { metalness: 0.8, roughness: 0.3 }), F); l3Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.06), blanc, F, 0.135, 0.28, 0); l3Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.06), blanc, F, 0.07, 0.5, 0);
    for (let k = 0; k < 4; k++) l3Mesh(cx(0.045, 0.125, 0.14, 10), noir, F, 0, 0.33 * Math.cos(k * Math.PI / 2 + Math.PI / 4), 0.33 * Math.sin(k * Math.PI / 2 + Math.PI / 4));
    G.ix = new THREE.Group(); G.pal.add(G.ix); l3Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.06), l3Plain('#14171A'), G.ix, -0.06, 0.64, 0);
    // Cônes primitifs
    const cm = hex => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }), cg = new THREE.ConeGeometry(1, 1, 48, 1, true).translate(0, -0.5, 0);
    G.c1 = l3Mesh(cg, cm(0xE8590C), sc); G.c1.rotation.z = -Math.PI / 2; G.c2 = l3Mesh(cg, cm(0x59606A), sc); G.c2.rotation.z = Math.PI; G.c3 = l3Mesh(cg, cm(0x1971C2), W); G.c3.rotation.z = Math.PI / 2;
  },
  update(G, S, K) {
    const r2 = K.r2, rp = 0.5, ap = K.ap;
    if (G.z2 !== S.Z2) {   // nouvelle roue libre : bande de dents, jante, trois bras, moyeu
      G.z2 = S.Z2; G.wh.children.filter(m => m !== G.mk).forEach(m => { G.wh.remove(m); m.geometry.dispose(); });
      const g = bvGear(0.66 * r2 + 0.02, r2 + 0.03, 0.34 * rp, S.Z2, 0.07); if (S.Z2 % 2) g.rotateY(Math.PI / S.Z2); l3Mesh(g, G.wm, G.wh, 0, 0.66 * rp, 0);
      const jante = new THREE.Shape(); jante.absarc(0, 0, r2 + 0.03, 0, 2 * Math.PI, false); { const t = new THREE.Path(); t.absarc(0, 0, 0.7 * r2, 0, 2 * Math.PI, true); jante.holes.push(t); }
      const gj = new THREE.ExtrudeGeometry(jante, { depth: 0.07, bevelEnabled: false, curveSegments: 40 }); gj.rotateX(-Math.PI / 2); l3Mesh(gj, G.wm, G.wh, 0, rp, 0);
      for (let k = 0; k < 3; k++) { const m = l3Mesh(new THREE.BoxGeometry(0.72 * r2, 0.07, 0.13), G.wm, G.wh, 0.36 * r2 * Math.cos(k * 2.0944 + 0.5), rp + 0.035, -0.36 * r2 * Math.sin(k * 2.0944 + 0.5)); m.rotation.y = k * 2.0944 + 0.5; }
      l3Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 24), G.wm, G.wh, 0, rp - 0.08, 0); G.mk.position.set(-(0.85 * r2), rp + 0.08, 0);
      G.wh.children.forEach(m => { if (m !== G.mk) m.castShadow = m.receiveShadow = true; });
    }
    G.in.rotation.x = K.a * DEG; G.p1.h.position.x = -r2; G.p1.m.scale.y = G.p3.m.scale.y = r2; G.wh.rotation.y = K.wr * DEG; G.rav.visible = !ap;
    G.w.rotation.y = K.q5 * DEG; G.arm.scale.x = r2 + 0.6; G.arm.position.set((r2 + 0.6) / 2, -0.83, 0); G.pal.position.x = r2 + 0.35;
    const b = (ap ? K.q6 * S.N6 : K.q6) * DEG, xf = ap ? 0.94 : 0.4;
    G.out.rotation.x = b; G.p3.h.position.x = -0.35; G.so.scale.x = xf + 0.6; G.so.position.x = xf;
    G.rap.visible = ap; G.fl.position.x = xf; G.fl.rotation.x = (K.q6d + (K.q6 - K.q6d) * (S.show.x10 ? 10 : 1)) * DEG; G.ix.position.x = xf; G.ix.rotation.x = K.q6d * DEG;
    const on = !!S.show.cones; G.c1.visible = G.c2.visible = G.c3.visible = on; if (on) { G.c1.scale.set(rp, r2, rp); G.c2.scale.set(r2, rp, r2); G.c3.scale.set(rp, r2, rp); }
  },
  noms(S, K, G) {
    const r2 = K.r2, a = K.q5 * DEG, P = (r, y, o = 0) => V3(r * Math.cos(a) + o * Math.sin(a), y, -r * Math.sin(a) + o * Math.cos(a));
    return [['Avant-bras', V3(-3.0, 0.83, 0.9)], ['Arbre de l’axe 6', V3(-1.9, 0.08, 0)], ['Pignon · ' + BV.Z1 + ' dents', V3(-r2 + 0.1, -0.35, 0.3)], ['Roue libre · ' + S.Z2 + ' dents', V3(-0.3 * r2, 0.56, 0.8 * r2)],
      ['Axe 5', V3(0, 0.8, 0)], ['Pignon de sortie', P(r2 - 0.12, -0.35, 0.3)], ['Corps du poignet', P(r2 * 0.5, -0.83, 0.45)], ['Réducteur', K.ap ? P(r2 + 0.98, 0.3, 0.42) : V3(-2.15, 0.4, 0.4)],
      ['Bride de l’axe 6', P(r2 + 0.35 + G.fl.position.x + 0.13, -0.3, 0.4)]];
  },
};

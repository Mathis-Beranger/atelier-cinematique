// ----- Réducteur harmonique : modèle 3D (mêmes cotes que le schéma, rayon de la couronne = 1, axe z, dentures vers l'observateur) -----
// La flexspline est une cloche : jante dentée déformée par la came, paroi mince dont l'ovalisation s'éteint vers le fond, fond rigide = bride de sortie.
// Ses sommets sont recalculés à chaque image (même loi que le schéma : rayon + w·cos 2(φ − θ), angle − w / 2r0 · sin 2(φ − θ)).
// Matières : couronne, came et flexspline sont des aciers usinés, roulement souple et arbre des aciers rectifiés, cage en polyamide (docs/INTERIEURS.md, organe
// CSF-20-30 du catalogue Harmonic Drive). Rôles : liseré et section orange (came, entrée), bleus (flexspline, sortie). mm : un CSF-17, couronne de Ø 60.
// Pièce extrudée usinée (l3Extr, mêmes paramètres), à grandes faces : chanfreins francs, faces dressées vraiment planes. THREE triangule la face avant de la
// rétrécir du chanfrein : quelques triangles presque plats se retournent et laisseraient un fil de la couleur de la section. Ils sont remis à l'endroit.
function hdExtr(sh, z0, z1, cs, steps, ch) {
  const g = l3Extr(sh, z0, z1, cs, steps, ch), p = g.attributes.position.array, m = (z0 + z1) / 2;
  for (let i = 0; ch && i < p.length; i += 9) { if (Math.abs(p[i + 2] - p[i + 5]) + Math.abs(p[i + 2] - p[i + 8]) > 1e-6) continue;
    if (((p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i])) * (p[i + 2] - m) < 0) for (let k = 3; k < 6; k++) { const t = p[i + k]; p[i + k] = p[i + k + 3]; p[i + k + 3] = t; } }
  return l3Lisse(g, 30);
}
PHYS_LABS.hd.m3 = {
  R: 1.12, tgt: [0, 0, -0.12], view: '2', cut: 'quart', zc: 0.13, cuts: [['quart', 'Quart enlevé'], ['mid', 'Coupé dans les dents'], ['non', 'Entier']],
  dir: { quart: [2.3, 1.7, 3.0], mid: [0.5, 0.45, 3.8], non: [1.5, 1.1, 3.4] },
  build(G) {
    const sc = G.sc, w0 = 0.022, r0 = 0.752, ht = 0.024, zt = 0.26, zb = -0.62, V = (nom, sec, c) => l3Vrai(nom, { mm: 30, sec, c }), peint = hex => l3Mat(hex, { metalness: 0.1, roughness: 0.45 });
    const gear = (n, r1, r2, a0) => { const P = [], p = 2 * Math.PI / n; for (let i = 0; i < n; i++) [[0, r1], [0.18, r2], [0.5, r2], [0.68, r1]].forEach(([f, r]) => P.push(new THREE.Vector2(r * Math.cos(a0 + (i + f) * p), r * Math.sin(a0 + (i + f) * p)))); return P; };
    const circ = (r, n = 120, w = 0) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, q = r + w * Math.cos(2 * a); P.push(new THREE.Vector2(q * Math.cos(a), q * Math.sin(a))); } return P; };
    const anneau = (ext, int) => { const f = new THREE.Shape(ext); f.holes.push(new THREE.Path(int)); return f; };
    // Couronne fixe : 62 dents intérieures (même départ que la flexspline : aux deux bouts du grand axe, dent de l'une dans le creux de l'autre), 8 vis de fixation, un repère
    const cs = l3Disc(1), tr = l3Cercle(8, 0.91, zt, 0.39); cs.holes.push(new THREE.Path(gear(HD.Zc, 0.803, 0.777, Math.PI / 2)));
    l3Holes(cs, tr.map(([x, y]) => [x, y, 0.027])); l3Mesh(hdExtr(cs, 0, zt, 48, 1, 0.004), V('acier', '#B4BBC4'), sc);
    l3Semis(l3Fond([l3Vis(0.052), l3Cyl(0.025, -0.23, 0, 20, 0.004)]), V('acier_brunit', '#3A414A'), sc, tr);
    l3Mesh(l3Bloc(0.03, 0.13, 0.012, 0.002), l3Plain('#14171A'), sc, 0, 0.9, zt + 0.006);
    // Flexspline : jante dentée (60 dents) et son liseré, paroi mince, fond rigide et bride de sortie
    const fx = G.flex = new THREE.Group(); sc.add(fx); const mf = V('acier_rectifie', LB.out), bleu = peint(LB.out); G.def = [];
    [[hdExtr(anneau(gear(HD.Zf, r0, r0 + ht, Math.PI / 2), circ(r0 - 0.03)), 0, zt - 0.004, 12, 1, 0.003), mf], [l3Extr(anneau(circ(r0), circ(r0 - 0.03)), zb, 0, 12, 4), mf],
      [l3Extr(anneau(circ(r0 - 0.003, 96), circ(r0 - 0.023, 96)), zt - 0.004, zt - 0.001, 12), bleu]].forEach(([g, m]) => {
      const p = g.attributes.position.array, n = p.length / 3, B = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2]; B[3 * i] = Math.hypot(x, y); B[3 * i + 1] = Math.atan2(y, x); B[3 * i + 2] = clamp((z - zb) / -zb, 0, 1); }
      G.def.push({ g, B }); l3Mesh(g, m, fx);
    });
    const fo = G.fond = new THREE.Group(); fx.add(fo);      // fond et bride de sortie : seuls à prendre toute la torsion (grossie 40 fois) ; la denture, elle, reste en prise
    const arc = (r, z, q, a0, a1) => [0, 1, 2, 3, 4].map(k => { const a = lerp(a0, a1, k / 4); return [r + q * Math.cos(a), z + q * Math.sin(a)]; }), H = Math.PI / 2;      // congés
    l3Mesh(l3Lathe([[0.38, zb - 0.045], ...arc(r0 - 0.03, zb - 0.015, 0.03, -H, 0), [r0, zb], ...arc(r0 - 0.08, zb + 0.05, 0.05, 0, -H), [0.38, zb]], 96, 0), mf, fo);
    l3Mesh(hdExtr(l3Disc(0.38, [[0, 0, 0.2], ...l3Cercle(8, 0.29, 0, 0.39).map(q => [q[0], q[1], 0.034])]), zb - 0.05, zb + 0.07, 48, 1, 0.006), mf, fo);      // moyeu et ses huit trous de vis
    l3Mesh(l3Ring(0.5, 0.525, zb, zb + 0.004, 96, 0.001), bleu, fo); l3Mesh(l3Ring(0.655, 0.68, zb - 0.049, zb - 0.045, 96, 0.001), bleu, fo);
    l3Mesh(l3Bloc(0.035, 0.2, 0.014, 0.002), l3Plain('#FFFFFF'), fo, 0, 0.54, zb - 0.052);          // repère de la sortie, au dos
    G.dent = l3Mesh(new THREE.BoxGeometry(0.05, 0.036, zt + 0.012), l3Glow(LB.f, 0.5), sc, 0, 0, zt / 2);  // dent suivie
    // Générateur d'onde : came elliptique (voile à peine en retrait de la jante et du moyeu), bague mince, 22 billes dans leur cage, arbre d'entrée claveté
    const wg = G.wg = new THREE.Group(); sc.add(wg); const mc = V('acier', LB.in), rect = V('acier_rectifie', '#C9CED4'), n = 160, rc = 0.642;
    l3Mesh(l3Fond([hdExtr(anneau(circ(rc - 0.02, n, w0), circ(0.17, 64)), 0.03, 0.216, 8), hdExtr(anneau(circ(rc - 0.02, n, w0), circ(0.52, 96)), 0.216, 0.23, 8, 1, 0.004), l3Lathe([[0.17, 0.216], [0.27, 0.216], [0.262, 0.23], [0.17, 0.23]], 64, 0)]), mc, wg);
    l3Mesh(hdExtr(anneau(circ(rc, n, w0), circ(rc - 0.02, n, w0)), 0.05, 0.215, 8, 1, 0.003), rect, wg); l3Mesh(hdExtr(anneau(circ(rc - 0.045, n, w0), circ(rc - 0.068, n, w0)), 0.23, 0.233, 8), peint(LB.in), wg);
    l3Mesh(l3Lathe([[0, -0.1], [0.172, -0.1], [0.172, 0.62], [0.045, 0.62], [0.018, 0.585], [0, 0.575]], 64, 0.012), rect, wg);
    l3Mesh(hdExtr(pmRR(new THREE.Shape(), -0.11, -0.025, 0.22, 0.05, 0.0245), 0, 0.035, 10, 1, 0.003).applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)), V('acier_sombre', '#59606A'), wg, 0, 0.1625, 0.48);      // clavette à bouts ronds
    l3Mesh(new THREE.BoxGeometry(1.18, 0.012, 0.004), l3Plain(LB.in, { transparent: true, opacity: 0.9 }), wg, 0, 0, 0.235);   // grand axe de la came
    const N = 22, zero = l3Cercle(N, 0, 0.13), poly = V('plastique', '#D8CDB4', '#D8CDB4'); G.balls = l3Semis(new THREE.SphereGeometry(0.036, 20, 14), V('acier_rectifie', '#E3E6EA'), sc, zero);
    l3Mesh(hdExtr(anneau(circ(0.7, 96, w0), circ(0.664, 96, w0)), 0.058, 0.084, 8), poly, wg); G.cage = l3Semis(l3Bloc(0.034, 0.085, 0.09, 0.006), poly, sc, zero);      // cage : la couronne prend l'ellipse, une cloison entre deux billes
    // Zones d'engrènement, aux deux bouts du grand axe ; sens de rotation de l'entrée et de la sortie
    G.zone = new THREE.Group(); wg.add(G.zone); const zm = new THREE.MeshBasicMaterial({ color: LB.f, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    [0, Math.PI].forEach(o => { const m = l3Mesh(new THREE.RingGeometry(0.745, 0.83, 24, 1, -0.3, 0.6), zm, G.zone, 0, 0, zt + 0.004); m.rotation.z = o; });
    G.aIn = pm3Curl(l3Glow(LB.in, 0.35), 0.4, 0.02); G.aIn.position.z = 0.3; G.aIn.rotation.z = 0.5; G.aIn.userData.set(1.5); sc.add(G.aIn);
    G.aOut = pm3Curl(l3Glow(LB.out, 0.3), 1.09, 0.02); G.aOut.position.z = zt; G.aOut.rotation.z = 2.2; G.aOut.userData.set(0.32); sc.add(G.aOut);
  },
  update(G, S, K) {
    const w0 = 0.022, r0 = 0.752, thw = S.th, thf = -S.th / HD.N, tor = (K.tw + K.ek) * AMIN * 40, be = thw - thf;
    G.wg.rotation.z = thw; G.flex.rotation.z = thf; G.fond.rotation.z = tor;
    // anneau inextensible (fibre neutre de rayon r0) : même loi que l'inspecteur (meca.js, mecaOnde), dents inclinées de β
    if (G._be !== be || G._tor !== tor) {
      G._be = be; G._tor = tor;
      for (let d = 0; d < G.def.length; d++) {
        const { g, B } = G.def[d], p = g.attributes.position.array;
        for (let i = 0, n = B.length; i < n; i += 3) {
          const ri = B[i], ai = B[i + 1], a = w0 * B[i + 2], ph = ai - be, s2 = Math.sin(2 * ph);
          const b = 1.5 * a / r0 * s2, w = a * Math.cos(2 * ph), s = -0.5 * a * s2 + (ri - r0) * b, r = ri + w, ang = ai + s / r + tor * (1 - B[i + 2]);
          p[i] = r * Math.cos(ang); p[i + 1] = r * Math.sin(ang);
        }
        g.attributes.position.needsUpdate = true;
      }
    }
    if (G._thw !== thw || G._thf !== thf) {
      G._thw = thw; G._thf = thf;
      // billes : vitesse de cage (moyenne des vitesses des bagues pondérée par les diamètres de contact, billes φ0,072 sur φ1,364 ; meca.js, mecaCage)
      const g = 0.072 / 1.364, cage = 0.5 * ((1 - g) * thw + (1 + g) * thf), step = 2 * Math.PI / 22, M4 = _pm.m;
      for (let i = 0; i < 44; i++) {      // cloisons de la cage : à mi-chemin entre deux billes, même loi
        const a = cage + (i < 22 ? i : i + 0.5) * step, ph = a - thw, r = 0.682 + w0 * Math.cos(2 * ph), q = a - 0.5 * w0 * Math.sin(2 * ph) / r;
        M4.makeRotationZ(q).setPosition(r * Math.cos(q), r * Math.sin(q), 0.13); (i < 22 ? G.balls : G.cage).setMatrixAt(i % 22, M4);
      }
      G.balls.instanceMatrix.needsUpdate = G.cage.instanceMatrix.needsUpdate = true;
      const ad = thf + 0.35 * 2 * Math.PI / HD.Zf + Math.PI / 2, ph = ad - thw, s2 = Math.sin(2 * ph);
      const b = 1.5 * w0 / r0 * s2, w = w0 * Math.cos(2 * ph), s = -0.5 * w0 * s2 + 0.012 * b, rr = r0 + 0.012 + w, q = ad + s / rr;
      G.dent.position.x = rr * Math.cos(q); G.dent.position.y = rr * Math.sin(q); G.dent.rotation.z = q + b + Math.PI / 2;
    }
    G.dent.visible = !!S.show.dent;
    G.zone.visible = !!S.show.zone;
    G.aIn.visible = G.aOut.visible = !!S.n; G.aIn.scale.y = S.n < 0 ? -1 : 1; G.aOut.scale.y = S.n < 0 ? 1 : -1;
  },
  noms(S) {
    const q = S.cut === 'quart';
    return [['Couronne fixe · 62 dents', V3(-0.93, 0.25, 0.26)], ['Flexspline · 60 dents', V3(q ? 0.01 : -0.6, q ? 0.765 : -0.46, q ? 0.13 : 0.26)], ['Paroi mince de la cloche', V3(q ? 0.74 : -0.74, 0, -0.33)],
      ['Came elliptique (entrée)', V3(-0.3, -0.42, 0.23)], ['Billes du roulement souple', V3(0.682 * Math.cos(4.1), 0.682 * Math.sin(4.1), 0.16)], ['Arbre d’entrée (moteur)', V3(0, -0.17, 0.5)],
      ['Sortie ÷ 30 (torsion grossie 40 fois)', V3(q ? 0.45 : -0.4, q ? 0.0 : -0.62, -0.64)]];
  },
};

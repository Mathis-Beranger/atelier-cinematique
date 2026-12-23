// ----- Réducteur harmonique : modèle 3D (mêmes cotes que le schéma, rayon de la couronne = 1, axe z, dentures vers l'observateur) -----
// La flexspline est une cloche : jante dentée déformée par la came, paroi mince dont l'ovalisation s'éteint vers le fond, fond rigide = bride de sortie.
// Ses sommets sont recalculés à chaque image (même loi que le schéma : rayon + w·cos 2(φ − θ), angle − w / 2r0 · sin 2(φ − θ)).
PHYS_LABS.hd.m3 = {
  R: 1.12, tgt: [0, 0, -0.12], view: '2', cut: 'quart', zc: 0.13, cuts: [['quart', 'Quart enlevé'], ['mid', 'Coupé dans les dents'], ['non', 'Entier']],
  dir: { quart: [2.3, 1.7, 3.0], mid: [0.5, 0.45, 3.8], non: [1.5, 1.1, 3.4] },
  build(G) {
    const sc = G.sc, w0 = 0.022, r0 = 0.752, ht = 0.024, zt = 0.26, zb = -0.62, steel = { metalness: 0.75, roughness: 0.34 };
    const gear = (n, r1, r2, a0) => { const P = [], p = 2 * Math.PI / n; for (let i = 0; i < n; i++) [[0, r1], [0.18, r2], [0.5, r2], [0.68, r1]].forEach(([f, r]) => P.push(new THREE.Vector2(r * Math.cos(a0 + (i + f) * p), r * Math.sin(a0 + (i + f) * p)))); return P; };
    const circ = (r, n = 120) => { const P = []; for (let i = 0; i < n; i++) P.push(new THREE.Vector2(r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI))); return P; };
    // Couronne fixe : 62 dents intérieures (même départ que la flexspline : aux deux bouts du grand axe, dent de l'une dans le creux de l'autre), 8 trous de fixation, un repère
    const cs = l3Disc(1); cs.holes.push(new THREE.Path(gear(HD.Zc, 0.803, 0.777, Math.PI / 2)));
    for (let k = 0; k < 8; k++) l3Holes(cs, [[0.91 * Math.cos(k * Math.PI / 4 + 0.39), 0.91 * Math.sin(k * Math.PI / 4 + 0.39), 0.024]]);
    l3Mesh(l3Extr(cs, 0, zt, 48), l3Mat('#B4BBC4', steel), sc);
    l3Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.012), l3Plain('#14171A'), sc, 0, 0.9, zt + 0.006);
    // Flexspline : jante dentée (60 dents), paroi mince, fond rigide et bride de sortie
    const fx = G.flex = new THREE.Group(); sc.add(fx); const mf = l3Mat(LB.out, { metalness: 0.45, roughness: 0.42 }); G.def = [];
    const jante = new THREE.Shape(gear(HD.Zf, r0, r0 + ht, Math.PI / 2)); jante.holes.push(new THREE.Path(circ(r0 - 0.03)));
    const paroi = new THREE.Shape(circ(r0)); paroi.holes.push(new THREE.Path(circ(r0 - 0.03)));
    [[jante, 0, zt - 0.004, 1], [paroi, zb, 0, 10]].forEach(([sh, z0, z1, st]) => {
      const g = l3Extr(sh, z0, z1, 12, st), p = g.attributes.position.array, n = p.length / 3, B = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2]; B[3 * i] = Math.hypot(x, y); B[3 * i + 1] = Math.atan2(y, x); B[3 * i + 2] = clamp((z - zb) / -zb, 0, 1); }
      G.def.push({ g, B }); l3Mesh(g, mf, fx);
    });
    const fo = G.fond = new THREE.Group(); fx.add(fo);      // fond et bride de sortie : seuls à prendre toute la torsion (grossie 40 fois) ; la denture, elle, reste en prise
    l3Mesh(l3Lathe([[0.2, zb - 0.045], [r0, zb - 0.045], [r0, zb], [0.36, zb], [0.36, zb + 0.07], [0.2, zb + 0.07]], 96), mf, fo);
    l3Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.014), l3Plain('#FFFFFF'), fo, 0, 0.56, zb - 0.052);          // repère de la sortie, au dos
    G.dent = l3Mesh(new THREE.BoxGeometry(0.05, 0.036, zt + 0.012), l3Glow(LB.f, 0.5), sc, 0, 0, zt / 2);  // dent suivie
    // Générateur d'onde : came elliptique, 22 billes, moyeu et arbre d'entrée
    const wg = G.wg = new THREE.Group(); sc.add(wg);
    const cam = new THREE.Shape(); for (let i = 0; i < 160; i++) { const a = i / 160 * 2 * Math.PI, r = 0.642 + w0 * Math.cos(2 * a); i ? cam.lineTo(r * Math.cos(a), r * Math.sin(a)) : cam.moveTo(r * Math.cos(a), r * Math.sin(a)); }
    cam.closePath(); l3Holes(cam, [[0, 0, 0.17]]);
    l3Mesh(l3Extr(cam, 0.03, 0.23, 8), l3Mat(LB.in, { metalness: 0.4, roughness: 0.45 }), wg);
    l3Mesh(l3Cyl(0.172, -0.1, 0.62, 48), l3Mat('#C9CED4', { metalness: 0.85, roughness: 0.28 }), wg);
    l3Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.22), l3Mat('#7E8690', steel), wg, 0, 0.18, 0.48);
    l3Mesh(new THREE.BoxGeometry(1.18, 0.012, 0.006), l3Plain('#FFFFFF', { transparent: true, opacity: 0.8 }), wg, 0, 0, 0.234);   // grand axe de la came
    const bm = l3Mat('#E3E6EA', { metalness: 0.9, roughness: 0.2 }), bg = new THREE.SphereGeometry(0.036, 20, 14);
    G.balls = []; for (let i = 0; i < 22; i++) G.balls.push(l3Mesh(bg, bm, sc, 0, 0, 0.13));
    // Zones d'engrènement, aux deux bouts du grand axe ; sens de rotation de l'entrée et de la sortie
    G.zone = new THREE.Group(); wg.add(G.zone); const zm = new THREE.MeshBasicMaterial({ color: LB.f, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    [0, Math.PI].forEach(o => { const m = l3Mesh(new THREE.RingGeometry(0.745, 0.83, 24, 1, -0.3, 0.6), zm, G.zone, 0, 0, zt + 0.004); m.rotation.z = o; });
    G.aIn = pm3Curl(l3Glow('#FFFFFF', 0.35), 0.4, 0.02); G.aIn.position.z = 0.3; G.aIn.rotation.z = 0.5; G.aIn.userData.set(1.5); sc.add(G.aIn);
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
      const g = 0.072 / 1.364, cage = 0.5 * ((1 - g) * thw + (1 + g) * thf), step = 2 * Math.PI / 22;
      for (let i = 0; i < 22; i++) {
        const a = cage + i * step, ph = a - thw, r = 0.682 + w0 * Math.cos(2 * ph), q = a - 0.5 * w0 * Math.sin(2 * ph) / r;
        G.balls[i].position.x = r * Math.cos(q); G.balls[i].position.y = r * Math.sin(q);
      }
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

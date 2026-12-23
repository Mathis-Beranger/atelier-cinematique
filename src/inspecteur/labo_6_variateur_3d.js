// ----- Variateur : modèle 3D de l'étage de puissance (y vers le haut) -----
// Radiateur d'aluminium filé, condensateurs du bus, barres de cuivre + (au fond, bouts gainés de rouge) et − (devant, bleu), trois bras de deux transistors en
// boîtier plat vissés sur le radiateur. Celui qui conduit allume sa plaque dans la couleur de sa phase, et le courant y passe : les flèches blanches partent de
// la barre à laquelle la phase est reliée en ce moment, traversent le transistor et suivent le câble jusqu'au moteur (ou en reviennent). La pastille du point
// milieu est rouge quand la phase est reliée au +, bleue quand elle l'est au −. Moteur ramené à une paire de pôles : stator en tôles, trois bobines, rotor à aimants.
PHYS_LABS.variateur.m3 = {
  R: 2.1, L: 3.5, tgt: [0.36, 0.5, 0], view: '2', dir: { non: [0.35, 1.15, 2.4] },
  build(G) {
    const sc = G.sc, mm = 40, V = (nom, o) => l3Vrai(nom, Object.assign({ mm }, o)), XS = [-0.9, 0, 0.9], cols = PM_PH.map(n => PM_COL[n]), M = l3Mesh, cu = V('cuivre'), alu = V('anodise'), vis = V('acier_brunit'), noir = V('puce'), gaine = hex => l3Plain(hex, { metalness: 0, roughness: 0.48 }), ry = g => g.rotateX(-Math.PI / 2);
    // Radiateur : profil filé, semelle et ailettes d'une seule pièce
    { const s = new THREE.Shape(), n = 17, x0 = -1.55, l = 3.1, p = l / n; s.moveTo(x0, 0.28); s.lineTo(x0, -0.2); for (let k = 0; k < n; k++) { const a = x0 + k * p; s.lineTo(a + 0.055, -0.2); s.lineTo(a + 0.07, 0.12); if (k < n - 1) { s.lineTo(a + p - 0.015, 0.12); s.lineTo(a + p, -0.2); } } s.lineTo(x0 + l, 0.12); s.lineTo(x0 + l, 0.28); s.closePath(); M(l3Extr(s, -1.08, 1.08, 4, 1, 0.008), alu, sc); }
    // Barres du bus : cuivre plat, sur isolateurs ; bouts gainés
    const barre = (z, col) => { M(l3Bloc(3.7, 0.05, 0.17, 0.008), cu, sc, -0.35, 0.56, z); M(l3Bloc(0.5, 0.062, 0.182, 0.012), gaine(col), sc, 1.28, 0.56, z); M(l3Bloc(0.26, 0.062, 0.182, 0.012), gaine(col), sc, -1.55, 0.56, z); [-1.25, 0.45].forEach(x => M(ry(l3Lathe([[0, 0.28], [0.08, 0.28], [0.08, 0.36], [0.055, 0.38], [0.08, 0.41], [0.055, 0.44], [0.08, 0.47], [0.08, 0.535], [0, 0.535]], 32)), V('plastique', { c: '#7A2E22' }), sc, x, 0, z)); };
    barre(-0.98, LB.bad); barre(0.98, '#1971C2');
    // Condensateurs : manchon bleu nuit à bande claire, capot serti, bornes à vis, étriers vers les barres
    { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#1D3A56'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#B9C6D2'; x.fillRect(60, 0, 44, 128); x.fillStyle = '#1D3A56'; for (let i = 0; i < 4; i++) x.fillRect(72, 12 + i * 32, 20, 5); x.fillStyle = '#DDE5EC'; x.font = '700 40px Inter, system-ui, sans-serif'; x.fillText('400 V', 210, 56); x.font = '600 28px Inter, system-ui, sans-serif'; x.fillText('105 °C', 210, 94);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.36, metalness: 0.05 });
      [-0.42, 0.42].forEach(z => { M(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 64, 1, true), m, sc, -2.05, 0.275, z).rotation.y = 1.9; M(ry(l3Lathe([[0, 0.7], [0.336, 0.7], [0.336, 0.78], [0.29, 0.79], [0.28, 0.75], [0, 0.75]], 64, 0.012)), V('alu_brut'), sc, -2.05, 0.02, z);
        [-0.12, 0.12].forEach(x => { M(ry(l3Cyl(0.05, 0.76, 0.84, 24)), cu, sc, -2.05 + x, 0, z); }); }); }
    [[-0.98, LB.bad], [0.98, '#1971C2']].forEach(([z, col], i) => { const s = i ? 1 : -1; M(l3Bloc(0.2, 0.035, 1.0, 0.006), cu, sc, -2.05 + s * 0.12, 0.86, s * 0.48); M(l3Bloc(0.17, 0.33, 0.035, 0.006), cu, sc, -2.05 + s * 0.12, 0.7, z); M(l3Bloc(0.3 - s * 0.12, 0.035, 0.17, 0.006), cu, sc, -2.0 + s * 0.08, 0.56, z); l3Semis(ry(l3Vis(0.045)), vis, sc, [[-2.05 + s * 0.12, 0.875, -0.42], [-2.05 + s * 0.12, 0.875, 0.42]]); });
    // Trois bras : transistors, pattes, point milieu, câble de phase
    G.tr = []; G.node = []; G.paths = []; const mx = 2.45, my = 0.72, corps = l3Bloc(0.56, 0.1, 0.5, 0.014), patte = [];
    [-0.17, 0, 0.17].forEach(a => { patte.push(l3Bloc(0.05, 0.022, 0.13, 0.004).translate(a, 0.0, 0.3), l3Bloc(0.05, 0.2, 0.022, 0.004).translate(a, 0.09, 0.36)); }); const pg = l3Fond(patte);
    XS.forEach((x, k) => {
      const mk = () => new THREE.MeshStandardMaterial({ color: pmLin('#2B3036'), emissive: pmLin(cols[k]), emissiveIntensity: 0, metalness: 0.1, roughness: 0.45 }), tr = [-1, 1].map(s => { M(l3Bloc(0.52, 0.03, 0.66, 0.006), V('etain', {}), sc, x, 0.295, s * 0.46); M(corps, noir, sc, x, 0.36, s * 0.5); const m = M(l3Bloc(0.38, 0.012, 0.28, 0.004), mk(), sc, x, 0.413, s * 0.55); M(ry(l3Vis(0.055)), vis, sc, x, 0.308, s * 0.2); const q = M(pg, V('etain', {}), sc, x, 0.35, s * 0.5); if (s < 0) q.rotation.y = Math.PI; return m; });
      G.tr.push(tr); M(l3Bloc(0.2, 0.04, 0.6, 0.008), cu, sc, x + 0.33, 0.47, 0); [-1, 1].forEach(s => M(l3Bloc(0.2, 0.04, 0.14, 0.006), cu, sc, x + 0.2, 0.43, s * 0.27));
      M(l3Lathe([[0, 0], [0.085, 0], [0.085, 0.045], [0, 0.045]], 40).rotateX(-Math.PI / 2), G.node[k] = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.4 }), sc, x + 0.33, 0.49, 0);
      const a = Math.PI / 2 + k * 2 * Math.PI / 3, n = V3(x + 0.33, 0.5, 0), yk = 1.12 + 0.17 * (2 - k), bout = V3(mx + 0.62 * Math.cos(a), my + 0.62 * Math.sin(a), -0.44), cab = [n, V3(n.x, 0.72, 0), V3(n.x + 0.06, yk - 0.08, 0), V3(n.x + 0.24, yk, 0), V3(1.4, yk, -0.06), V3(1.72, lerp(yk, bout.y, 0.3), -0.42), bout];
      M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cab.slice(1), false, 'centripetal'), 90, 0.042, 14), gaine(cols[k]), sc); M(ry(l3Cyl(0.03, 0.5, 0.76, 20)), cu, sc, n.x, 0, 0);
      G.paths.push([-1, 1].map(s => new THREE.CatmullRomCurve3([V3(x, 0.62, s * 0.98), V3(x, 0.56, s * 0.82), V3(x, 0.47, s * 0.6), V3(x + 0.12, 0.5, s * 0.24), ...cab], false, 'centripetal'))); G.paths[k].f = 0; G.paths[k].forEach(c => { c.arcLengthDivisions = 400; });
      const t = l3Tag(PM_PH[k], cols[k], 0.2); t.position.set(n.x - 0.16, yk + 0.05, 0); sc.add(t);
    });
    const tp = l3Tag('+', LB.bad, 0.28); tp.position.set(1.68, 0.58, -0.98); sc.add(tp); const tm = l3Tag('−', '#1971C2', 0.28); tm.position.set(1.68, 0.58, 0.98); sc.add(tm);
    // Courant : flèches de la barre au moteur (vers le moteur si le courant est positif)
    G.NC = 13; G.cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.055, 0.15, 14), l3Glow('#FFFFFF', 0.45), 3 * G.NC); G.cones.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.cones.frustumCulled = false; sc.add(G.cones);
    // Moteur : stator en tôles à trois dents bobinées, rotor à une paire de pôles
    const mo = new THREE.Group(); mo.position.set(mx, my, 0); sc.add(mo); { const s = new THREE.Shape(); s.absarc(0, 0, 0.78, 0, 2 * Math.PI, false); const h = new THREE.Path(), P = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
      for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k * 2.0944, b = 0.17; for (let i = 0; i <= 10; i++) { const u = a - 0.62 + 1.24 * i / 10, q = P(0.32, u); k || i ? h.lineTo(...q) : h.moveTo(...q); } h.lineTo(...P(0.37, a + 0.6)); const c = P(1, a), t = [-c[1], c[0]]; h.lineTo(0.39 * c[0] + b * t[0], 0.39 * c[1] + b * t[1]); h.lineTo(0.6 * c[0] + b * t[0], 0.6 * c[1] + b * t[1]);
        const u0 = a + Math.asin(b / 0.62), u1 = a + 2.0944 - Math.asin(b / 0.62); for (let i = 0; i <= 10; i++) h.lineTo(...P(0.62, lerp(u0, u1, i / 10))); const c2 = P(1, a + 2.0944), t2 = [-c2[1], c2[0]]; h.lineTo(0.39 * c2[0] - b * t2[0], 0.39 * c2[1] - b * t2[1]); h.lineTo(...P(0.37, a + 2.0944 - 0.6)); }
      h.closePath(); s.holes.push(h); M(l3Extr(s, -0.3, 0.3, 64), V('toles', { mm: 40 }), mo); }
    { const o = pmRR(new THREE.Shape(), -0.27, -0.4, 0.54, 0.8, 0.09); o.holes.push(pmRR(new THREE.Path(), -0.175, -0.31, 0.35, 0.62, 0.03)); const g = l3Extr(o, 0, 0.17, 8, 1, 0.02).applyMatrix4(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0))); for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k * 2.0944, B = new THREE.Group(); B.rotation.z = a; mo.add(B); M(g, V('cuivre_emaille', { mm: 90 }), B, 0.42, 0, 0); [1, -1].forEach(s => M(l3Bloc(0.055, 0.5, 0.02, 0.004), gaine(cols[k]), B, 0.505, 0, s * 0.402)); } }
    M(l3Bloc(1.0, 0.1, 0.62, 0.012), alu, sc, mx, my - 0.83, 0);
    const ro = G.rotor = new THREE.Group(); mo.add(ro); [[PM_COL.N, 0], [PM_COL.S, Math.PI]].forEach(([c, a]) => { const s = new THREE.Shape(); s.absarc(0, 0, 0.285, a + 0.04, a + Math.PI - 0.04, false); s.absarc(0, 0, 0.1, a + Math.PI - 0.1, a + 0.1, true); s.closePath(); M(l3Extr(s, -0.31, 0.31, 36, 1, 0.008), l3Vrai('peinture', { mm, c }), ro); });
    M(l3Cyl(0.1, -0.4, 0.6, 40, 0.01), V('acier_rectifie'), ro); const ar = pm3Arrow(l3Glow('#FFFFFF', 0.4), G, 0.02); ar.userData.set(0.42); ar.rotation.z = Math.PI / 2; ar.position.z = 0.64; ro.add(ar);
    G.fld = pm3Arrow(l3Glow(LB.f, 0.5), G, 0.024); sc.add(G.fld); G.mc = [mx, my]; G.sig = [pmLin('#D92626'), pmLin('#1565C0')];
  },
  update(G, S, K, dt) {
    const th = S.n ? Math.sign(K.W.we) * 2 * Math.PI * K.j / VA.M : 0.6, { m: M4, q: Q, p: P, d: D, s: Sc, Y } = _pm;
    G.tr.forEach(([hi, lo], k) => { const g = K.g[k], c = G.sig[g ? 0 : 1]; hi.material.emissiveIntensity = g ? 0.75 : 0; lo.material.emissiveIntensity = g ? 0 : 0.75; G.node[k].color.copy(c); G.node[k].emissive.copy(c); });
    G.cones.visible = !!S.show.cour;
    if (G.cones.visible && (dt > 0 || !G._cInit || G._cJ !== K.j)) {
      G._cInit = true; G._cJ = K.j;
      G.paths.forEach((pa, k) => {
        const i = K.i[k] / PM.Imax, on = Math.abs(i) > 0.03, C = pa[K.g[k] ? 0 : 1], sc = on ? 0.6 + 0.6 * Math.abs(i) : 0; pa.f = ((pa.f + dt * 0.9 * i / C.getLength()) % 1 + 1) % 1;
        for (let c = 0; c < G.NC; c++) { const u = (c / G.NC + pa.f / G.NC * 1) % 1, e = Math.min(1, u / 0.03, (1 - u) / 0.03); C.getPointAt(u, P); C.getTangentAt(u, D); P.y += 0.06; P.z += 0.065; if (i < 0) D.negate(); Q.setFromUnitVectors(Y, D); Sc.setScalar(sc * e); M4.compose(P, Q, Sc); G.cones.setMatrixAt(k * G.NC + c, M4); }
      });
      G.cones.instanceMatrix.needsUpdate = true;
    }
    G.rotor.rotation.z = th + Math.PI / 2;
    let bx = 0, by = 0; K.i.forEach((i, k) => { const a = Math.PI / 2 + k * 2 * Math.PI / 3; bx += i * Math.cos(a); by += i * Math.sin(a); });
    const B = Math.hypot(bx, by), L = B / (1.5 * PM.Imax) * 0.62; if (S.show.vec && L > 0.02) l3Aim(G.fld, G.mc[0], G.mc[1], 0.72, G.mc[0] + bx / B * L, G.mc[1] + by / B * L, 0.72); else G.fld.visible = false;
  },
  noms(S, K) {
    return [['Condensateurs du bus : 310 V', V3(-2.05, 0.78, 0.55)], ['Barre + (rouge)', V3(-1.0, 0.6, -0.98)], ['Barre − (bleue)', V3(-1.0, 0.6, 0.98)], ['Transistor du haut : vers le +', V3(-0.9, 0.42, -0.55)],
      ['Transistor du bas : vers le −', V3(-0.9, 0.42, 0.55)], ['Radiateur', V3(1.3, 0.05, 1.08)], ['Stator : une bobine par phase', V3(2.45, 1.45, 0.3)], ['Rotor à aimants', V3(2.55, 0.6, 0.4)], ...(S.show.vec ? [['Champ des trois bobines', V3(2.45, 0.72, 0.74)]] : [])];
  },
};

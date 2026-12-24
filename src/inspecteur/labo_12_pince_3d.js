// ----- Pince : modèle 3D (1 unité = 10 mm, y vertical, la pince descend sur la pièce posée sur sa cale) -----
// Corps en aluminium (coupé par « Coupe » : on voit dedans), bride du robot, deux mors dans leur glissière, doigts rapportés et patins en caoutchouc,
// épaulements pour la prise par forme. Dedans, selon le type : piston ovale, coin et ressort de maintien (pneumatique), ou moteur, pignons, vis à deux
// pas et écrous (électrique). Mêmes cotes de principe et mêmes flèches que le schéma : effort des mors, frottement, poids et inertie.
// Matières : catalogue Schunk PGN-plus-P 64, texte p. 6 (corps en aluminium, mors en acier) et vue en coupe p. 3 (corps et piston ovale à la teinte bronze d'une
// anodisation dure, joint noir) ; déduit : coin en acier, doigts en aluminium, pince électrique. Le coin et le moteur, qui donnent le mouvement, portent un liseré orange.
PHYS_LABS.pince.m3 = {
  R: 6.6, tgt: [0, 4.9, 0], view: '2', cut: 'non', cuts: [['non', 'Entière'], ['mid', 'Coupe']], zc: 0.02, dir: { non: [1.5, 0.75, 3], mid: [0.9, 0.5, 3] },
  build(G) {
    const sc = G.sc, mm = 10, V = (nom, sec, o) => l3Vrai(nom, Object.assign({ mm, sec }, o)), Y = g => g.rotateX(-Math.PI / 2), X = g => g.rotateY(Math.PI / 2), M = l3Mesh;      // Y, X : axe z d'une forme → y, x
    // Acier rectifié à plat : raies fines selon x (ou y, z : ax) ; aluminium anodisé dur : corps et piston
    const plat = (F, ax) => { const m = V('cuivre', undefined, { ax }); m.color.setRGB(F, F, F * 0.99); m.roughness = 0.34; return m; }, dur = '#8A8375', acier = plat(0.46), vis = V('acier_brunit'), or = l3Plain(LB.in, { metalness: 0.05, roughness: 0.45 });
    const gr = G.gr = new THREE.Group(); sc.add(gr);
    // Table et cale de posage
    M(l3Bloc(9.5, 0.3, 6, 0.04), V('granit'), sc, 0, -0.75, 0); M(l3Bloc(0.8, 0.6, 1.6, 0.03), acier, sc, 0, -0.3, 0);
    // Corps : tube rectangulaire fermé par deux flasques (celui de devant disparaît à la coupe), deux rainures de capteur ; semelle de guidage, bride et poignet du robot
    const sh = pmRR(new THREE.Shape(), -3.3, 0.9, 6.6, 3.1, 0.25); sh.holes.push(pmRR(new THREE.Path(), -2.95, 1.2, 5.9, 2.5, 0.1));
    const ma = V('anodise', '#B4BBC4', { c: dur }), fl = pmRR(new THREE.Shape(), -2.94, 1.21, 5.88, 2.48, 0.09); [1.55, 3.35].forEach(y => fl.holes.push(pmRR(new THREE.Path(), -2.3, y - 0.055, 4.6, 0.11, 0.05)));
    M(l3Lisse(l3Extr(sh, -1.7, 1.7, 8, 1, 0.04), 14), ma, gr); M(l3Extr(fl, 1.6, 1.695, 8), ma, gr); M(l3Bloc(5.94, 2.54, 0.1, 0.01), ma, gr, 0, 2.45, 1.545); M(l3Extr(pmRR(new THREE.Shape(), -2.94, 1.21, 5.88, 2.48, 0.11), -1.7, -1.5, 8), ma, gr);
    l3Semis(l3Vis(0.16), V('acier_brunit', '#3A414A'), gr, [[-2.68, 1.5, 1.695], [2.68, 1.5, 1.695], [-2.68, 3.4, 1.695], [2.68, 3.4, 1.695]]);
    M(l3Bloc(6.6, 0.25, 2.5, 0.03), plat(0.4), gr, 0, 0.77, 0);
    M(Y(l3Lathe([[0, 4.0], [1.7, 4.0], [1.7, 4.5], [0, 4.5]], 64, 0.04)), V('alu_noir', undefined, { ax: 'y' }), gr); M(Y(l3Lathe([[0, 4.5], [1.92, 4.5], [2, 4.58], [2, 5.9], [0, 5.9]], 80, 0.04)), V('peinture', undefined, { c: '#C4C9CE' }), gr);
    M(Y(l3Ring(1.9, 2.006, 5.4, 5.45, 80, 0.004)), V('caoutchouc'), gr);                                   // joint à lèvre du poignet
    // Mors (rainures du guidage sur les flancs), doigts et leur semelle vissée, patins, épaulements (un groupe par côté, le second en miroir)
    const mors = new THREE.Shape(); { const P = []; [[1, 0], [-1, 1]].forEach(([d]) => { [[1.05, -0.45], [1.05, -0.2], [0.97, -0.16], [0.97, -0.08], [1.05, -0.04], [1.05, 0.1], [0.97, 0.14], [0.97, 0.22], [1.05, 0.26], [1.05, 0.45]].forEach(([x, y]) => P.push([d * x, d * y])); }); P.forEach(([x, y], i) => i ? mors.lineTo(x, y) : mors.moveTo(x, y)); mors.closePath(); }
    const mg = X(l3Extr(mors, -0.85, 0.85, 4, 1, 0.025)), dm = V('anodise'), pm = V('caoutchouc', undefined, { c: '#30353B' }), fg = Y(l3Extr(pmRR(new THREE.Shape(), -0.31, -0.8, 0.62, 1.6, 0.05), -0.5, 0.5, 5)), vb = l3Vis(0.15).rotateX(Math.PI / 2);
    G.jaw = [1, -1].map(sd => { const j = new THREE.Group(); j.scale.x = sd; gr.add(j);
      M(mg, acier, j, 0.85, 0.3, 0); const f = M(fg, dm, j, 0.48, 0, 0), p = M(l3Bloc(0.17, 0.9, 1.4, 0.02), pm, j, 0.085, 0, 0), e = M(l3Bloc(1.25, 0.25, 1.4, 0.025), dm, j, 0.165, 0, 0);
      M(l3Bloc(1.3, 0.26, 1.6, 0.03), dm, j, 0.83, -0.28, 0); l3Semis(vb, vis, j, [[1.14, -0.405, 0.48], [1.14, -0.405, -0.48]]); return { j, f, p, e }; });
    // Pneumatique : piston ovale à joint, coin à crochet (flancs actifs soulignés), air sous pression, ressort de maintien, raccords d'air
    const pi = G.pi = new THREE.Group(); gr.add(pi); G.pist = new THREE.Group(); pi.add(G.pist);
    { const ov = (r, y0, y1, ch) => Y(l3Cyl(r, y0, y1, 80, ch)).scale(2.15, 1, 1); M(l3Fond([ov(1.3, -0.16, -0.05, 0.02), ov(1.25, -0.05, 0.05, 0), ov(1.3, 0.05, 0.16, 0.02)]), V('anodise', undefined, { c: dur }), G.pist); M(ov(1.312, -0.045, 0.045, 0.03), pm, G.pist);
      const w = new THREE.Shape(); w.moveTo(-1, -0.16); w.lineTo(1, -0.16); w.lineTo(0.3, -1.25); w.lineTo(-0.3, -1.25); w.closePath(); M(l3Extr(w, -0.5, 0.5, 4, 1, 0.02), plat(0.42, 'x'), G.pist);
      const li = d => { const s = new THREE.Shape(); [[0.95, -0.19], [0.86, -0.19], [0.215, -1.2], [0.302, -1.2]].forEach(([x, y], i) => i ? s.lineTo(d * x, y) : s.moveTo(d * x, y)); s.closePath(); return l3Extr(s, 0.5, 0.508, 2); }; M(l3Fond([li(1), li(-1)]), or, G.pist); }
    { const g = Y(l3Cyl(1.28, -1, 0, 64, 0)).scale(2.15, 1, 1); G.air = M(g, new THREE.MeshBasicMaterial({ color: 0x1971C2, transparent: true, opacity: 0.3, depthWrite: false }), pi, 0, 3.68, 0); }
    { const P = []; for (let k = 0; k <= 120; k++) { const a = k / 120 * 2 * Math.PI * 5; P.push(V3(0.42 * Math.cos(a), -k / 120, 0.42 * Math.sin(a))); }
      G.spr = M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 160, 0.05, 8), V('acier_rectifie'), pi, 2.0, 3.68, 0); }
    const six = r => { const s = new THREE.Shape(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; k ? s.lineTo(r * Math.cos(a), r * Math.sin(a)) : s.moveTo(r, 0); } return s; };
    const br = V('laiton', undefined, { ax: 'x' }); br.color.setRGB(0.62, 0.46, 0.19);
    { const noir = V('plastique'), g1 = X(l3Fond([l3Extr(l3Holes(six(0.23), [[0, 0, 0.11]]), -0.16, 0, 14, 1, 0.015), l3Ring(0.11, 0.2, -0.4, -0.16, 36, 0.015)])), g2 = X(l3Ring(0.085, 0.15, -0.475, -0.36, 32, 0.012));
      [0.5, -0.5].forEach(z => { M(g1, br, pi, -3.31, 3.4, z); M(g2, noir, pi, -3.31, 3.4, z); }); }
    // Électrique : moteur, pignons, vis à deux pas, écrous ; presse-étoupe du câble
    const el = G.el = new THREE.Group(); gr.add(el); const zn = V('zingue', undefined, { ax: 'x' }), tourne = V('acier', undefined, { ax: 'x' });
    { const mo = new THREE.Group(); mo.position.set(-1.45, 3.0, 0); el.add(mo); M(X(l3Lathe([[0, -0.86], [0.62, -0.86], [0.62, 1.05], [0.3, 1.05], [0.3, 1.15], [0, 1.15]], 56, 0.03)), zn, mo); M(X(l3Lathe([[0, -1.15], [0.52, -1.15], [0.6, -1.07], [0.6, -0.86], [0, -0.86]], 48, 0.03)), V('plastique'), mo); M(X(l3Ring(0.6, 0.632, 0.82, 0.92, 56, 0.008)), or, mo); }
    M(X(l3Lathe([[0, -0.24], [0.36, -0.24], [0.36, 0.04], [0, 0.04]], 48, 0.03)), br, el, 0, 3.0, 0);
    // Vis : filet à trois entrées, à droite d'un côté, à gauche de l'autre ; son pas est celui qui déplace les écrous (1,4 pour 14 rad)
    G.scr = new THREE.Group(); G.scr.position.set(0, 1.85, 0); el.add(G.scr); M(X(l3Cyl(0.2, -2.85, 2.85, 32, 0.03)), tourne, G.scr); M(X(l3Lathe([[0.2, -0.29], [0.36, -0.29], [0.36, -0.24], [0.78, -0.24], [0.78, 0.04], [0.36, 0.04], [0.36, 0.09], [0.2, 0.09]], 64, 0.02)), tourne, G.scr);
    { const L = [], pas = 1.4 / 14; [1, -1].forEach(d => { for (let e = 0; e < 3; e++) { const P = []; for (let k = 0; k <= 72; k++) { const x = d * (0.22 + 2.55 * k / 72), a = d * x / pas + e * 2 * Math.PI / 3; P.push(V3(x, 0.205 * Math.cos(a), 0.205 * Math.sin(a))); } L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 144, 0.036, 6)); } }); M(l3Fond(L), tourne, G.scr); }
    { const eb = l3Bloc(0.8, 1.3, 1.0, 0.04), bg = X(l3Ring(0.24, 0.38, -0.47, 0.47, 40, 0.02)); G.nut = [1, -1].map(() => { const n = new THREE.Group(); n.position.y = 1.7; el.add(n); M(eb, acier, n); M(bg, br, n, 0, 0.15, 0); return n; }); }
    M(Y(l3Fond([l3Extr(six(0.27), 3.99, 4.14, 2, 1, 0.02), l3Lathe([[0, 4.14], [0.22, 4.14], [0.22, 4.28], [0.13, 4.4], [0, 4.4]], 32, 0.02), l3Cyl(0.1, 4.4, 4.55, 24, 0.01)])), V('plastique'), el, 2.4, 0, 0);
    // Pièce : bloc d'acier rectifié
    G.pc = M(Y(l3Extr(pmRR(new THREE.Shape(), -1, -1.2, 2, 2.4, 0.05), -0.5, 0.5, 5)), plat(0.4), sc);
    // Flèches : effort des mors (vert), frottement (jaune), poids et inertie (rouge)
    G.aF = [0, 1].map(() => pm3Arrow(l3Glow(LB.ok, 0.45), G, 0.085)); G.aM = [0, 1].map(() => pm3Arrow(l3Glow(LB.f, 0.45), G, 0.075)); G.aW = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.085); sc.add(...G.aF, ...G.aM, G.aW);
  },
  update(G, S, K) {
    const pn = S.type === 'p', mh = 1.1 + 0.39 * S.m, lf = 1.1 + 0.027 * S.l, HL = 2.8, xj = 1 + (pn ? 0.6 : 1.4) * (1 - S.cl), yg = mh / 2 + lf + S.zg * HL;
    const yp = mh / 2 + (S.st === 'chute' ? S.zf * HL : S.st === 'move' ? (S.ph - S.s / PN.Z) * HL : 0), ext = K.forme ? mh / 2 + 0.3 : 0.45;
    G.gr.position.y = yg; G.pc.scale.y = mh; G.pc.position.y = yp;
    G.jaw.forEach(o => { o.j.position.x = o.j.scale.x * xj; o.f.scale.y = lf + ext + 0.15; o.f.position.y = 0.15 - (lf + ext + 0.15) / 2; o.p.position.y = -lf; o.e.visible = K.forme; o.e.position.y = -lf - mh / 2 - 0.15; });
    G.pi.visible = pn; G.el.visible = !pn;
    if (pn) { const yq = 3.1 - 0.55 * S.cl; G.pist.position.y = yq; G.air.visible = S.sig > 0.05; G.air.scale.y = 3.68 - yq - 0.16; G.air.material.opacity = 0.12 + 0.3 * Math.min(1, S.sig); G.spr.visible = !!S.show.res; G.spr.scale.y = 3.68 - yq - 0.16; }
    else { G.scr.rotation.x = S.cl * 14; G.nut.forEach((m, i) => { m.position.x = (i ? -1 : 1) * (xj + 0.05); }); }      // écrou au-dessus du bout du mors : grand ouvert, il reste dans le corps
    // Forces ; poids et frottement à la même échelle : celle où la flèche du poids s'arrête au-dessus de la table
    const on = S.show.f && K.held && S.F > 1, sf = Math.min(2, mh / 2 + 0.45) / Math.max(K.pk, 5), fr2 = K.forme && S.need > 0 ? S.need : Math.min(S.mu * S.F, Math.abs(S.need)) * Math.sign(S.need), yc = yg - lf, L = 0.5 + 1.9 * clamp(S.F / 470, 0, 1.2);
    G.aF.forEach((A, i) => { const sd = i ? -1 : 1; if (on) l3Aim(A, sd * (xj + 0.95 + L), yc, 0, sd * (xj + 0.95), yc, 0); else A.visible = false; });
    G.aM.forEach((A, i) => { const sd = i ? -1 : 1; if (on && Math.abs(fr2) > 0.5) l3Aim(A, sd * 0.7, yp, 1.3, sd * 0.7, yp + fr2 / 2 * sf, 1.3); else A.visible = false; });
    if (on && S.st === 'move') l3Aim(G.aW, 0, yp - 0.1, 1.3, 0, yp - 0.1 - Math.sign(S.need || 1) * Math.max(0.3, Math.abs(S.need) * sf), 1.3); else G.aW.visible = false;
  },
  noms(S, K, G) {
    const y = G.gr.position.y, xj = G.jaw[0].j.position.x, lf = 1.1 + 0.027 * S.l, pn = S.type === 'p';
    return [['Poignet du robot', V3(1.6, y + 5.3, 1.2)], ['Corps de la pince', S.cut === 'mid' ? V3(-3.12, y + 2.6, 0) : V3(-3.0, y + 2.6, 1.7)], ['Mors (il coulisse dans le corps)', V3(xj + 1.3, y + 0.3, 1.05)], ['Doigt rapporté', V3(-xj - 0.6, y - lf * 0.5, 0.8)],
      ['Patin', V3(xj + 0.1, y - lf, 0.7)], ['Pièce', V3(-0.6, G.pc.position.y, 1.2)], ...(!pn ? [['Câble : puissance et commande', V3(2.4, y + 4.5, 0)]] : S.cut === 'mid' || G.cam.position.x < -3.7 ? [['Arrivées d’air', V3(-3.7, y + 3.4, 0.5)]] : []),      // entière, vue de droite : le corps cache les raccords
      ...(S.cut === 'mid' ? (pn ? [['Piston ovale', V3(1.8, G.gr.position.y + G.pist.position.y, 1.0)], ['Coin : il tire les mors', V3(0.3, G.gr.position.y + G.pist.position.y - 0.9, 0.5)]] : [['Moteur', V3(-1.6, y + 3.0, 0.6)], ['Vis à deux pas et écrous', V3(0.9, y + 1.85, 0.2)]]) : []),
      ...(K.forme ? [['Épaulement', V3(xj + 0.5, y - lf - S.m * 0.195 - 0.7, 0.7)]] : [])];
  },
};

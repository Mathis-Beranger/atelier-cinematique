// ----- Pince : modèle 3D (1 unité = 10 mm, y vertical, la pince descend sur la pièce posée sur sa cale) -----
// Corps en aluminium (coupé par « Coupe » : on voit dedans), bride du robot, deux mors dans leur glissière, doigts rapportés et patins en caoutchouc,
// épaulements pour la prise par forme. Dedans, selon le type : piston ovale, coin et ressort de maintien (pneumatique), ou moteur, pignons, vis à deux
// pas et écrous (électrique). Mêmes cotes de principe et mêmes flèches que le schéma : effort des mors, frottement, poids et inertie.
PHYS_LABS.pince.m3 = {
  R: 6.6, tgt: [0, 4.9, 0], view: '2', cut: 'non', cuts: [['non', 'Entière'], ['mid', 'Coupe']], zc: 0.02, dir: { non: [1.5, 0.75, 3], mid: [0.9, 0.5, 3] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.75, roughness: 0.34 }, alu = { metalness: 0.6, roughness: 0.4 }, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cylY = (r, h, n = 40) => new THREE.CylinderGeometry(r, r, h, n);
    const gr = G.gr = new THREE.Group(); sc.add(gr);
    // Table et cale de posage
    l3Mesh(box(9.5, 0.3, 6), l3Plain('#D9DDE2', { metalness: 0.1, roughness: 0.8 }), sc, 0, -0.75, 0); l3Mesh(box(0.8, 0.6, 1.6), l3Plain('#7D8794', steel), sc, 0, -0.3, 0);
    // Corps : tube rectangulaire fermé par deux flasques (celui de devant disparaît à la coupe) ; bride et poignet du robot
    const sh = pmRR(new THREE.Shape(), -3.3, 0.9, 6.6, 3.1, 0.25); sh.holes.push(pmRR(new THREE.Path(), -2.95, 1.2, 5.9, 2.5, 0.1));
    const ma = l3Mat('#B4BBC4', alu), md = l3Mat('#4A515A', steel);
    [1.55, 3.35].forEach(y => l3Mesh(box(5.2, 0.11, 0.05), md, gr, 0, y, 1.7)); [[-2.95, 1.2], [2.95, 1.2], [-2.95, 3.7], [2.95, 3.7]].forEach(([a, b]) => l3Mesh(l3Cyl(0.13, 1.68, 1.75, 6), md, gr, a, b, 0)); l3Mesh(l3Extr(sh, -1.7, 1.7, 8), ma, gr); [[-1.7, -1.5], [1.5, 1.7]].forEach(([a, b]) => l3Mesh(box(5.9, 2.5, b - a), ma, gr, 0, 2.45, (a + b) / 2));
    l3Mesh(box(6.6, 0.25, 2.5), l3Plain('#98A1AB', steel), gr, 0, 0.78, 0);
    l3Mesh(cylY(1.7, 0.5), l3Plain('#3A414A', { metalness: 0.5, roughness: 0.5 }), gr, 0, 4.25, 0); l3Mesh(cylY(2.0, 1.4, 48), l3Plain('#E3E6EA', { metalness: 0.4, roughness: 0.45 }), gr, 0, 5.2, 0);
    // Mors, doigts, patins, épaulements (un groupe par côté, le second en miroir)
    const mm = l3Plain('#8E97A1', steel), fm = l3Plain('#B9C0C8', steel), pm = l3Plain('#2B3036', { metalness: 0.05, roughness: 0.9 });
    G.jaw = [1, -1].map(sd => { const j = new THREE.Group(); j.scale.x = sd; gr.add(j);
      l3Mesh(box(1.7, 0.9, 2.1), mm, j, 0.85, 0.3, 0); const f = l3Mesh(box(0.62, 1, 1.6), fm, j, 0.48, 0, 0), p = l3Mesh(box(0.17, 0.9, 1.4), pm, j, 0.085, 0, 0), e = l3Mesh(box(1.25, 0.25, 1.4), fm, j, 0.165, 0, 0);
      [0.45, 1.25].forEach(q => l3Mesh(cylY(0.13, 0.08, 6), l3Plain('#3A414A', steel), j, q, -0.16, 0.7)); return { j, f, p, e }; });
    // Pneumatique : piston ovale, coin à crochet, air sous pression, ressort de maintien, raccords d'air
    const pi = G.pi = new THREE.Group(); gr.add(pi); G.pist = new THREE.Group(); pi.add(G.pist);
    { const g = cylY(1.3, 0.32, 48); g.scale(2.15, 1, 1); l3Mesh(g, l3Plain('#98A1AB', steel), G.pist, 0, 0, 0); const w = new THREE.Shape(); w.moveTo(-1, -0.16); w.lineTo(1, -0.16); w.lineTo(0.3, -1.25); w.lineTo(-0.3, -1.25); w.closePath();
      l3Mesh(l3Extr(w, -0.5, 0.5, 4), l3Plain(LB.in, { metalness: 0.4, roughness: 0.45 }), G.pist); }
    { const g = cylY(1.28, 1, 48); g.scale(2.15, 1, 1); g.translate(0, -0.5, 0); G.air = l3Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1971C2, transparent: true, opacity: 0.3, depthWrite: false }), pi, 0, 3.68, 0); }
    { const P = []; for (let k = 0; k <= 120; k++) { const a = k / 120 * 2 * Math.PI * 5; P.push(V3(0.42 * Math.cos(a), -k / 120, 0.42 * Math.sin(a))); }
      G.spr = l3Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 160, 0.05, 6), l3Plain('#59606A', steel), pi, 2.0, 3.68, 0); }
    [0.5, -0.5].forEach(z => { const m = l3Mesh(cylY(0.2, 0.55, 16), l3Plain('#C9A227', { metalness: 0.8, roughness: 0.35 }), pi, -3.5, 3.4, z); m.rotation.z = Math.PI / 2; });
    // Électrique : moteur, pignons, vis à deux pas, écrous ; presse-étoupe du câble
    const el = G.el = new THREE.Group(), rx = m => { m.rotation.z = Math.PI / 2; return m; }; gr.add(el);
    rx(l3Mesh(cylY(0.62, 2.3), l3Plain(LB.in, { metalness: 0.35, roughness: 0.45 }), el, -1.45, 3.0, 0)); rx(l3Mesh(cylY(0.36, 0.28, 16), l3Plain('#3A414A', steel), el, -0.1, 3.0, 0));
    G.scr = new THREE.Group(); G.scr.position.set(0, 1.85, 0); el.add(G.scr); rx(l3Mesh(cylY(0.2, 5.7, 20), l3Plain('#C9CED4', { metalness: 0.9, roughness: 0.25 }), G.scr)); rx(l3Mesh(cylY(0.78, 0.28, 20), l3Plain('#3A414A', steel), G.scr, -0.1, 0, 0));
    const tg = new THREE.TorusGeometry(0.21, 0.035, 5, 14), tm = l3Plain('#7D8794', steel);
    for (let k = -13; k <= 13; k++) { if (!k) continue; const m = rx(l3Mesh(tg, tm, G.scr, k * 0.2, 0, 0)); m.rotation.set(0, Math.PI / 2 + (k > 0 ? 0.2 : -0.2), 0); }
    G.nut = [1, -1].map(() => l3Mesh(box(0.8, 1.3, 1.0), mm, el, 0, 1.7, 0)); l3Mesh(cylY(0.22, 0.6, 16), l3Plain('#23272C', { roughness: 0.8 }), el, 2.4, 4.25, 0);
    // Pièce
    G.pc = l3Mesh(box(2, 1, 2.4), l3Plain('#8A95A1', { metalness: 0.55, roughness: 0.42 }), sc);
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
    else { G.scr.rotation.x = S.cl * 14; G.nut.forEach((m, i) => { m.position.x = (i ? -1 : 1) * (xj + 0.75); }); }
    // Forces
    const on = S.show.f && K.held && S.F > 1, sf = 2.0 / Math.max(K.pk, 5), fr2 = K.forme && S.need > 0 ? S.need : Math.min(S.mu * S.F, Math.abs(S.need)) * Math.sign(S.need), yc = yg - lf, L = 0.5 + 1.9 * clamp(S.F / 470, 0, 1.2);
    G.aF.forEach((A, i) => { const sd = i ? -1 : 1; if (on) l3Aim(A, sd * (xj + 0.95 + L), yc, 0, sd * (xj + 0.95), yc, 0); else A.visible = false; });
    G.aM.forEach((A, i) => { const sd = i ? -1 : 1; if (on && Math.abs(fr2) > 0.5) l3Aim(A, sd * 0.7, yp, 1.3, sd * 0.7, yp + fr2 / 2 * sf, 1.3); else A.visible = false; });
    if (on && S.st === 'move') l3Aim(G.aW, 0, yp - 0.1, 1.3, 0, yp - 0.1 - Math.sign(S.need || 1) * Math.max(0.3, Math.abs(S.need) * sf), 1.3); else G.aW.visible = false;
  },
  noms(S, K, G) {
    const y = G.gr.position.y, xj = G.jaw[0].j.position.x, lf = 1.1 + 0.027 * S.l, pn = S.type === 'p';
    return [['Poignet du robot', V3(1.6, y + 5.3, 1.2)], ['Corps de la pince', V3(-3.0, y + 2.6, 1.7)], ['Mors (il coulisse dans le corps)', V3(xj + 1.3, y + 0.3, 1.05)], ['Doigt rapporté', V3(-xj - 0.6, y - lf * 0.5, 0.8)],
      ['Patin', V3(xj + 0.1, y - lf, 0.7)], ['Pièce', V3(-0.6, G.pc.position.y, 1.2)], pn ? ['Arrivées d’air', V3(-3.7, y + 3.4, 0.5)] : ['Câble : puissance et commande', V3(2.4, y + 4.5, 0)],
      ...(S.cut === 'mid' ? (pn ? [['Piston ovale', V3(1.8, G.gr.position.y + G.pist.position.y, 0.3)], ['Coin : il tire les mors', V3(0.3, G.gr.position.y + G.pist.position.y - 0.9, 0.5)]] : [['Moteur', V3(-1.6, y + 3.0, 0.6)], ['Vis à deux pas et écrous', V3(0.9, y + 1.85, 0.2)]]) : []),
      ...(K.forme ? [['Épaulement', V3(xj + 0.5, y - lf - S.m * 0.195 - 0.7, 0.7)]] : [])];
  },
};

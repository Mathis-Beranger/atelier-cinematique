// ----- Ventouse et éjecteur Venturi : modèle 3D (1 unité ≈ 50 mm, y vers le haut) -----
// Éjecteur en bloc : arrivée d'air comprimé, buse, chambre, tube de mélange, diffuseur, silencieux ; la prise de vide descend vers la ventouse.
// La coupe (moitié avant enlevée) montre le canal : l'air comprimé y file (billes bleues), l'air aspiré remonte de la ventouse (billes claires).
// La pièce suit la ventouse tant que la force de tenue dépasse ce qu'il faut retenir, sinon elle tombe.
PHYS_LABS.ventouse.m3 = {
  R: 1.95, tgt: [0.1, 1.15, 0], view: '3d', cut: 'mid', zc: 0, cuts: [['mid', 'Coupé'], ['non', 'Entier']], dir: { mid: [0.45, 0.3, 3.2], non: [1.3, 0.7, 2.9] },
  build(G) {
    const sc = G.sc, alu = { metalness: 0.65, roughness: 0.4 }, gr = G.grip = new THREE.Group(); sc.add(gr); const E = G.E = 2.15, px = G.px = -0.15;
    const poly = P => { const s = new THREE.Shape(); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, mb = l3Mat('#B4BBC4', alu);
    [[[-0.8, 0.3], [0.8, 0.3], [0.8, 0.15], [0.2, 0.06], [-0.05, 0.06], [-0.05, 0.14], [-0.25, 0.14], [-0.25, 0.025], [-0.45, 0.1], [-0.8, 0.1]],
      [[-0.8, -0.3], [-0.8, -0.1], [-0.45, -0.1], [-0.25, -0.025], [-0.25, -0.14], [-0.21, -0.14], [-0.21, -0.3]],
      [[-0.09, -0.3], [-0.09, -0.14], [-0.05, -0.14], [-0.05, -0.06], [0.2, -0.06], [0.8, -0.15], [0.8, -0.3]]].forEach(P => l3Mesh(l3Extr(poly(P), -0.2, 0.2, 4), mb, gr, 0, E, 0));
    [-0.225, 0.225].forEach(z => l3Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.05), mb, gr, 0, E, z));
    const cx = (r1, r2, x0, x1, m) => { const g = l3Ring(r1, r2, x0, x1, 40); g.rotateY(Math.PI / 2); return l3Mesh(g, m, gr, 0, E, 0); };
    cx(0.1, 0.15, -1.0, -0.8, l3Mat('#C9A227', { metalness: 0.8, roughness: 0.3 })); cx(0.07, 0.098, -1.75, -0.95, l3Mat(LB.out, { metalness: 0.1, roughness: 0.6 }));     // raccord, tuyau d'air comprimé
    cx(0.15, 0.24, 0.8, 1.3, l3Mat('#6B7280', { metalness: 0.1, roughness: 0.95 }));                                                                                // silencieux
    const vy = (r1, r2, y0, y1, m) => { const g = l3Ring(r1, r2, y0, y1, 32); g.rotateX(-Math.PI / 2); return l3Mesh(g, m, gr, px, 0, 0); };
    G.hose = vy(0.06, 0.09, 0, 1, l3Mat('#7FB7E6', { metalness: 0.1, roughness: 0.6 }));
    G.cupM = l3Mat('#2F3A45', { metalness: 0.05, roughness: 0.85 }); G.cup = l3Mesh(new THREE.BufferGeometry(), G.cupM, gr, px, 0, 0); G.d = 0;
    // Pièce, table
    G.piece = l3Mesh(new THREE.BoxGeometry(1, 1, 1), l3Plain('#B08D57', { roughness: 0.7 }), sc);
    l3Mesh(new THREE.BoxGeometry(4.2, 0.08, 1.6), l3Plain('#8A919A', { metalness: 0.4, roughness: 0.6 }), sc, 0, -0.04, 0);
    // Air : comprimé (bleu) le long de l'éjecteur, aspiré (clair) de la ventouse à la chambre puis vers la sortie
    const sg = new THREE.SphereGeometry(0.028, 10, 8), im = (col, n) => { const m = new THREE.InstancedMesh(sg, l3Glow(col, 0.5), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; gr.add(m); return m; };
    G.NA = 26; G.NB = 18; G.airA = im(LB.out, G.NA); G.airB = im('#BFE0FA', G.NB); G.fa = 0; G.fb = 0;
    G.rnd = [...Array(64)].map((_, i) => ((i * 0.618034) % 1) * 2 - 1);
    // Forces : tenue (vert, vers le haut), poids et inertie (rouge)
    G.fT = pm3Arrow(l3Glow(LB.ok, 0.5), G, 0.035); G.fN = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.035); sc.add(G.fT, G.fN);
  },
  update(G, S, K, dt) {
    const E = G.E, px = G.px, rc = clamp(S.d / 100, 0.1, 0.6), hp = 0.3 + 0.09 * S.m, wp = 0.75 + 0.16 * S.m, M4 = _pm.m, P = _pm.p, Q = _pm.q, Sc = _pm.s;
    if (G.d !== S.d) {   // ventouse à la taille du curseur : cloche mince, lèvre de rayon rc, plan de la lèvre en y = 0
      G.d = S.d; const ri = Math.max(0.05, rc - 0.035), pr = [[rc, 0], [rc, 0.035], [Math.max(0.12, rc * 0.7), 0.16], [0.11, 0.26], [0.11, 0.36], [0.06, 0.36], [0.06, 0.24], [Math.max(0.07, rc * 0.7 - 0.04), 0.13], [ri, 0.03], [ri, 0], [rc, 0]];
      G.cup.geometry.dispose(); G.cup.geometry = new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 48);
    }
    const mv = S.st === 'move', ph = mv ? S.ph : 0, v = S.mv === 'v', gy = v ? ph * 1.1 : 0, gx = !v && mv ? (ph - 0.5) * 1.5 : 0, sq = 1 - 0.22 * clamp(S.pv / 90, 0, 1);
    G.grip.position.set(gx, gy, 0); G.cup.position.y = hp; G.cup.scale.y = sq;
    const y0 = hp + 0.36 * sq, y1 = E - 0.3; G.hose.position.y = y0; G.hose.scale.y = y1 - y0;
    const held = K.held, py = held ? gy : S.st === 'chute' && v ? S.zf * 1.1 : 0, ppx = held ? gx : S.st === 'chute' && !v ? (S.zf - 0.5) * 1.5 : 0;
    G.piece.scale.set(wp, hp, 0.9); G.piece.position.set(px + ppx, py + hp / 2, 0);
    // Air comprimé : vitesse selon la pression ; il se resserre dans la buse puis s'élargit dans le diffuseur
    const air = !!S.show.air, on = S.vac === 'on' && S.ps > 0.05, half = x => x < -0.45 ? 0.07 : x < -0.25 ? 0.07 - 0.055 * (x + 0.45) / 0.2 : x < 0.2 ? 0.035 : 0.035 + 0.08 * (x - 0.2) / 0.6;
    G.airA.visible = air && on;
    if (G.airA.visible && (dt > 0 || !G._aInit)) {
      G._aInit = true; G.fa = (G.fa + dt * (0.25 + 0.12 * S.ps)) % 1;
      for (let i = 0; i < G.NA; i++) { const s = (i / G.NA + G.fa) % 1, x = -1.7 + 3.0 * s; P.set(x, E + G.rnd[i] * half(x), -0.02 + 0.03 * G.rnd[i + 30]); Sc.setScalar(1); M4.compose(P, Q.identity(), Sc); G.airA.setMatrixAt(i, M4); }
      G.airA.instanceMatrix.needsUpdate = true;
    }
    const q = on ? clamp((S.Qs || 0) / Math.max(vtQ0(S.ps), 1e-6), 0, 1) : 0; G.airB.visible = air && q > 0.02;
    if (G.airB.visible && (dt > 0 || !G._bInit || G._bHp !== hp)) {
      G._bInit = true; G._bHp = hp; G.fb = (G.fb + dt * 0.5 * q) % 1;
      const Lh = y1 - hp, Lt = Lh + 0.16 + 0.9;
      for (let i = 0; i < G.NB; i++) { const s = ((i / G.NB + G.fb) % 1) * Lt; let x, y;
        if (s < Lh) { x = px + 0.03 * G.rnd[i + 7]; y = hp + s; } else if (s < Lh + 0.16) { x = px + 0.03 * G.rnd[i + 7] + (s - Lh) * 0.6; y = y1 + (s - Lh) * 1.6; } else { x = px + 0.1 + (s - Lh - 0.16); y = E + G.rnd[i + 7] * half(x) * 0.9; }
        P.set(x, y, 0.0); Sc.setScalar(0.9); M4.compose(P, Q.identity(), Sc); G.airB.setMatrixAt(i, M4); }
      G.airB.instanceMatrix.needsUpdate = true;
    }
    // Forces, à la même échelle
    const f = S.show.f, ref = Math.max(S.F || 0, S.need || 0, 15), LT = 0.95 * (S.F || 0) / ref, LN = 0.95 * (S.need || 0) / ref, X = px + ppx, Y = py + hp;
    if (f && held && LT > 0.03) l3Aim(G.fT, X + wp / 2 + 0.12, Y, 0, X + wp / 2 + 0.12, Y + LT, 0); else G.fT.visible = false;
    if (f && LN > 0.03 && S.st !== 'pose') { const sx = !v && mv ? -Math.sign(S.acc || 0) * 0.35 : 0; l3Aim(G.fN, X + wp / 2 + 0.3, Y, 0, X + wp / 2 + 0.3 + sx * LN, Y - LN * (sx ? 0.94 : 1), 0); } else G.fN.visible = false;
  },
  noms(S, K, G) {
    const g = G.grip.position, E = G.E, P = (x, y, z) => V3(x + g.x, y + g.y, z), hp = 0.3 + 0.09 * S.m, c = S.cut === 'mid';
    return [['Air comprimé', P(-1.5, E, 0.1)], [c ? 'Buse : l’air accélère, sa pression chute' : 'Éjecteur Venturi', P(-0.3, E + (c ? 0.03 : 0.3), c ? 0 : 0.25)], ['Diffuseur et silencieux', P(0.9, E + 0.2, 0.1)],
      ['Prise de vide', P(-0.15, E - 0.45, 0.09)], ['Ventouse', P(-0.15 - clamp(S.d / 100, 0.1, 0.6) * 0.8, hp + 0.12, 0.1)], ['Pièce', V3(G.piece.position.x + 0.3, G.piece.position.y, 0.45)]];
  },
};

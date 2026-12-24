// ----- Ventouse et éjecteur Venturi : modèle 3D (1 unité ≈ 50 mm, y vers le haut) -----
// Éjecteur en bloc : arrivée d'air comprimé, buse, chambre, tube de mélange, diffuseur, silencieux ; la prise de vide descend vers la ventouse.
// La coupe (moitié avant enlevée) montre le canal : l'air comprimé y file (billes bleues), l'air aspiré remonte de la ventouse (billes claires).
// La pièce suit la ventouse tant que la force de tenue dépasse ce qu'il faut retenir, sinon elle tombe.
// Matières (fiche de l'éjecteur de base Schmalz SEG, p. 1) : corps en aluminium anodisé, buse et diffuseur en laiton, silencieux en plastique ; déduit : tuyaux en polyuréthane
// (bleu : air comprimé), raccords instantanés en laiton, ventouse en caoutchouc sur son insert d'aluminium, carton pour la pièce (l'essai « carton poreux »).
PHYS_LABS.ventouse.m3 = {
  R: 1.95, tgt: [0.1, 1.15, 0], view: '3d', cut: 'mid', zc: 0, cuts: [['mid', 'Coupé'], ['non', 'Entier']], dir: { mid: [0.45, 0.3, 3.2], non: [1.3, 0.7, 2.9] },
  build(G) {
    const sc = G.sc, gr = G.grip = new THREE.Group(); sc.add(gr); const E = G.E = 2.15, px = G.px = -0.15;
    const mm = 50, V = (nom, sec, o) => l3Vrai(nom, Object.assign({ mm, sec }, o)), alu = V('anodise', '#B4BBC4'), laiton = ax => { const m = V('laiton', '#D3AE52', { ax }); m.color.setRGB(0.62, 0.46, 0.19); return m; }, lai = laiton('x'), noir = V('plastique', '#4A515A');
    // Corps : profil d'aluminium (hauteur 0,6, largeur 0,5) percé le long de x ; chaque tronçon a son alésage, et celui de la chambre s'ouvre en bas sur la prise de vide.
    // Les tronçons sont des parois sans fonds (sinon un trait paraît à chaque raccord) ; un épaulement ferme chaque changement d'alésage
    const prof = (r, fente) => { const s = new THREE.Shape(), a = 0.25, b = 0.3, c = 0.02;      // z ← abscisse de la forme (changée de signe), y ← ordonnée
      if (!fente) return l3Holes(pmRR(s, -a, -b, 2 * a, 2 * b, c), [[0, 0, r]]);
      s.moveTo(fente, -b); s.lineTo(a - c, -b); s.quadraticCurveTo(a, -b, a, -b + c); s.lineTo(a, b - c); s.quadraticCurveTo(a, b, a - c, b); s.lineTo(-a + c, b); s.quadraticCurveTo(-a, b, -a, b - c); s.lineTo(-a, -b + c); s.quadraticCurveTo(-a, -b, -a + c, -b); s.lineTo(-fente, -b);
      const t = Math.asin(fente / r); for (let i = 0; i <= 28; i++) { const u = -Math.PI / 2 - t - (2 * Math.PI - 2 * t) * i / 28; s.lineTo(r * Math.cos(u), r * Math.sin(u)); } s.closePath(); return s; };
    const parois = (g, L) => { const p = g.attributes.position.array, n = g.attributes.normal.array, P = [], N = []; for (let f = 0; f < p.length; f += 9) if (!L.some(z => [2, 5, 8].every(k => Math.abs(p[f + k] - z) < 1e-5))) for (let k = f; k < f + 9; k++) { P.push(p[k]); N.push(n[k]); }
      const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return h.rotateY(Math.PI / 2); };
    const ep = (x, r1, r2, d) => new THREE.ShapeGeometry(l3Disc(r2, [[0, 0, r1]]), 20).rotateY(d * Math.PI / 2).translate(x, 0, 0), fond = (x, d) => new THREE.PlaneGeometry(0.12, 0.17).rotateY(d * Math.PI / 2).translate(x, -0.215, 0);
    const tr = (r, x0, x1, fente) => parois(l3Extr(prof(r, fente), x0, x1, 20), [x0, x1]), bout = (r, x0, x1) => { const g = new THREE.ExtrudeGeometry(prof(r), { depth: x1 - x0, bevelEnabled: false, curveSegments: 20 }), p = g.attributes.position, z1 = x0 < 0 ? 0 : x1 - x0;
      for (let i = 0; i < p.count; i++) { const x = p.array[3 * i], y = p.array[3 * i + 1]; if (Math.abs(p.array[3 * i + 2] - z1) < 1e-6 && Math.hypot(x, y) > r + 0.02) { p.array[3 * i] = x * 0.94; p.array[3 * i + 1] = y * 0.95; } }      // chanfrein du bout
      return parois(l3Lisse(g.translate(0, 0, x0)), [x0 < 0 ? x1 : x0]); };
    l3Mesh(l3Fond([bout(0.1, -0.8, -0.785), tr(0.1, -0.785, -0.52), tr(0.15, -0.52, -0.25), tr(0.14, -0.25, -0.21), tr(0.14, -0.21, -0.09, 0.06), tr(0.14, -0.09, -0.05), tr(0.2, -0.05, 0.785), bout(0.2, 0.785, 0.8), ep(-0.52, 0.1, 0.15, 1), ep(-0.25, 0.14, 0.15, -1), ep(-0.05, 0.14, 0.2, 1), fond(-0.21, 1), fond(-0.09, -1)]), alu, gr, 0, E, 0);
    const lots = new Map(), pose = (g, m) => { if (!lots.has(m)) lots.set(m, []); lots.get(m).push(g); }, rx = (P, m, seg = 48, ch = 0.006) => pose(l3Lathe(P, seg, ch).rotateY(Math.PI / 2), m);      // pièces fixes de même matière : un seul maillage
    // Buse et diffuseur : deux pièces de laiton tournées, logées dans le corps (mêmes profils que le schéma)
    rx([[0.1, -0.52], [0.1, -0.45], [0.025, -0.25], [0.1465, -0.25], [0.1465, -0.52]], lai, 48, 0.002); rx([[0.06, -0.05], [0.06, 0.2], [0.15, 0.8], [0.1965, 0.8], [0.1965, -0.05]], lai, 48, 0.002);
    // Vis de fixation du corps
    l3Semis(l3Vis(0.045), V('acier_brunit', '#3A414A'), gr, [[-0.66, E + 0.21, 0.235], [0.66, E - 0.225, 0.235]]);
    // Arrivée d'air comprimé : raccord instantané (six pans, collet noir), tuyau bleu ; silencieux : manchon poreux dans une cage de plastique cannelée
    { const hx = new THREE.Shape(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; k ? hx.lineTo(0.165 * Math.cos(a), 0.165 * Math.sin(a)) : hx.moveTo(0.165, 0); } pose(l3Extr(l3Holes(hx, [[0, 0, 0.1]]), -0.87, -0.8, 20, 1, 0.008).rotateY(Math.PI / 2), lai); }
    rx([[0.1, -0.985], [0.145, -0.985], [0.15, -0.97], [0.15, -0.94], [0.143, -0.93], [0.15, -0.92], [0.15, -0.87], [0.1, -0.87]], lai); rx([[0.1, -1.02], [0.125, -1.02], [0.125, -0.985], [0.1, -0.985]], noir);
    rx([[0.07, -1.75], [0.098, -1.75], [0.098, -0.8], [0.07, -0.8]], Object.assign(V('silicone', LB.out, { c: '#1D5FA6' }), { roughness: 0.36 }));
    { const P = [[0.175, 0.8]]; for (let k = 0; k < 9; k++) { const x = 0.83 + k * 0.05; P.push([0.24, x], [0.24, x + 0.028], [0.226, x + 0.032], [0.226, x + 0.046]); } P.push([0.24, 1.285], [0.232, 1.3], [0.175, 1.3]); P.splice(1, 0, [0.24, 0.8]); rx(P, noir, 56, 0.003); }
    rx([[0.15, 0.8], [0.174, 0.8], [0.174, 1.292], [0.15, 1.292]], Object.assign(V('fonte', '#CFCAB8', { c: '#C9C4B2' }), { metalness: 0, roughness: 0.95 }));
    // Prise de vide : raccord sous le corps, tuyau, raccord de la ventouse (il la suit)
    const vy = (P, m, seg = 40, ch = 0.005) => l3Mesh(l3Lathe(P, seg, ch).rotateX(-Math.PI / 2), m, gr, px, 0, 0), laiy = laiton('y');
    vy([[0.0605, E - 0.375], [0.125, E - 0.375], [0.13, E - 0.36], [0.13, E - 0.3], [0.0605, E - 0.3]], laiy); pose(l3Ring(0.0905, 0.112, -0.41, -0.375, 40, 0.005).rotateX(-Math.PI / 2).translate(px, 0, 0), noir);
    lots.forEach((L, m) => l3Mesh(l3Fond(L), m, gr, 0, E, 0));
    G.hose = l3Mesh(l3Ring(0.06, 0.09, 0, 1, 40, 0).rotateX(-Math.PI / 2), Object.assign(V('silicone', '#7FB7E6', { c: '#8DBAD8' }), { roughness: 0.32 }), gr, px, 0, 0);
    G.nip = vy([[0.0905, 0.1], [0.112, 0.1], [0.112, 0.07], [0.128, 0.065], [0.128, 0.004], [0.06, 0.004], [0.06, 0.012], [0.0905, 0.012]], V('anodise', '#B4BBC4'));
    G.cupM = V('caoutchouc', '#2F3A45', { c: '#30363D', ax: 'y' }); G.cup = l3Mesh(new THREE.BufferGeometry(), G.cupM, gr, px, 0, 0); G.d = 0;
    // Pièce : carton d'emballage fermé par un ruban, marqué « haut » (deux flèches sur un trait, ISO 780) ; table
    G.piece = l3Mesh(l3Extr(pmRR(new THREE.Shape(), -0.5, -0.5, 1, 1, 0.012), -0.5, 0.5, 3), l3Vrai('papier', { c: '#B08D57' }), sc);
    l3Mesh(l3Fond([new THREE.BoxGeometry(1.004, 0.004, 0.13).translate(0, 0.5, 0), new THREE.BoxGeometry(0.004, 0.3, 0.13).translate(0.5, 0.352, 0), new THREE.BoxGeometry(0.004, 0.3, 0.13).translate(-0.5, 0.352, 0)]), l3Plain('#8F6433', { metalness: 0, roughness: 0.3 }), G.piece);
    { const fl = (x, w, h) => { const s = new THREE.Shape(); [[-w, 0], [w, 0], [w, 0.55 * h], [2.4 * w, 0.55 * h], [0, h], [-2.4 * w, 0.55 * h], [-w, 0.55 * h]].forEach(([a, b], i) => i ? s.lineTo(x + a, b) : s.moveTo(x + a, b)); s.closePath(); return new THREE.ShapeGeometry(s); };
      l3Mesh(l3Fond([fl(-0.036, 0.011, 0.36), fl(0.036, 0.011, 0.36), new THREE.PlaneGeometry(0.15, 0.03).translate(0, -0.05, 0)]), l3Plain('#4A3216', { metalness: 0, roughness: 0.9 }), G.piece, -0.34, -0.12, 0.502).castShadow = false; }
    l3Mesh(l3Bloc(4.2, 0.08, 1.6, 0.012), l3Vrai('granit', { mm }), sc, 0, -0.04, 0);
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
      G.d = S.d; const ri = Math.max(0.05, rc - 0.035), pr = [[rc, 0], [rc, 0.035], [Math.max(0.12, rc * 0.7), 0.16], [0.11, 0.26], [0.11, 0.36], [0.06, 0.36], [0.06, 0.24], [Math.max(0.07, rc * 0.7 - 0.04), 0.13], [ri, 0.03], [ri, 0]];
      G.cup.geometry.dispose(); G.cup.geometry = l3Lathe(pr, 56, 0.008).rotateX(-Math.PI / 2);
    }
    const mv = S.st === 'move', ph = mv ? S.ph : 0, v = S.mv === 'v', gy = v ? ph * 1.1 : 0, gx = !v && mv ? (ph - 0.5) * 1.5 : 0, sq = 1 - 0.22 * clamp(S.pv / 90, 0, 1);
    G.grip.position.set(gx, gy, 0); G.cup.position.y = hp; G.cup.scale.y = sq;
    const y0 = hp + 0.36 * sq, y1 = E - 0.3; G.hose.position.y = G.nip.position.y = y0; G.hose.scale.y = y1 - y0;
    const held = K.held, py = held ? gy : S.st === 'chute' && v ? S.zf * 1.1 : 0, ppx = held ? gx : S.st === 'chute' && !v ? (S.zf - 0.5) * 1.5 : 0;
    G.piece.scale.set(wp, hp, 0.9); G.piece.position.set(px + ppx, py + hp / 2, 0);
    // Air comprimé : vitesse selon la pression ; il se resserre dans la buse (billes plus petites, elles passent le col) puis s'élargit dans le diffuseur
    const air = !!S.show.air, on = S.vac === 'on' && S.ps > 0.05, half = x => x < -0.45 ? 0.07 : x < -0.25 ? 0.07 - 0.068 * (x + 0.45) / 0.2 : x < -0.05 ? 0.002 + 0.033 * (x + 0.25) / 0.2 : x < 0.2 ? 0.035 : 0.035 + 0.08 * (x - 0.2) / 0.6;
    G.airA.visible = air && on;
    if (G.airA.visible && (dt > 0 || !G._aInit)) {
      G._aInit = true; G.fa = (G.fa + dt * (0.25 + 0.12 * S.ps)) % 1;
      for (let i = 0; i < G.NA; i++) { const s = (i / G.NA + G.fa) % 1, x = -1.7 + 3.0 * s; P.set(x, E + G.rnd[i] * half(x), -0.02 + 0.03 * G.rnd[i + 30]); Sc.setScalar(x > -0.4 && x < 0 ? 0.75 : 1); M4.compose(P, Q.identity(), Sc); G.airA.setMatrixAt(i, M4); }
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
    // Forces, à la même échelle : celle où la flèche rouge s'arrête au-dessus de la table (sinon sa pointe y disparaît)
    const f = S.show.f, need = S.need || 0, k = Math.min(0.95 / Math.max(S.F || 0, need, 15), (hp - 0.04) / Math.max(need, 1)), LT = k * (S.F || 0), LN = k * need, X = px + ppx, Y = py + hp;
    if (f && held && LT > 0.03) l3Aim(G.fT, X + wp / 2 + 0.12, Y, 0, X + wp / 2 + 0.12, Y + LT, 0); else G.fT.visible = false;
    if (f && LN > 0.03 && S.st !== 'pose') { const sx = !v && mv ? -Math.sign(S.acc || 0) * 0.35 : 0; l3Aim(G.fN, X + wp / 2 + 0.3, Y, 0, X + wp / 2 + 0.3 + sx * LN, Y - LN * (sx ? 0.94 : 1), 0); } else G.fN.visible = false;
  },
  noms(S, K, G) {
    const g = G.grip.position, E = G.E, P = (x, y, z) => V3(x + g.x, y + g.y, z), hp = 0.3 + 0.09 * S.m, c = S.cut === 'mid';
    return [['Air comprimé', P(-1.5, E, 0.1)], [c ? 'Buse : l’air accélère, sa pression chute' : 'Éjecteur Venturi', P(-0.3, E + (c ? 0.03 : 0.3), c ? 0 : 0.25)], ['Diffuseur et silencieux', P(0.9, E + 0.2, 0.1)],
      ['Prise de vide', P(-0.15, E - 0.45, 0.09)], ['Ventouse', P(-0.15 - clamp(S.d / 100, 0.1, 0.6) * 0.8, hp + 0.12, 0.1)], ['Pièce', V3(G.piece.position.x + 0.3, G.piece.position.y, 0.45)]];
  },
};

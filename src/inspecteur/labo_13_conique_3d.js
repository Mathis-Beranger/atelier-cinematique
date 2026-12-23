// ----- Renvoi conique du poignet : modèle 3D de principe (x : axe de l'avant-bras et de l'arbre 6 ; y : axe 5, vertical ici ; W à l'origine) -----
// Fixe : bout de l'avant-bras (cloison de fonte et joue du bas), roulements, arbre de l'axe 6 et son pignon, réducteur s'il est placé avant le renvoi.
// Sur l'axe 5 : la roue libre, sur son roulement (refaite quand son nombre de dents change). Mobile autour de l'axe 5 : la chape du poignet, le pignon de
// sortie, le réducteur s'il est après le renvoi, la bride et son repère blanc ; l'index sombre montre l'angle voulu.
// Rôle des pièces d'acier : un liseré et une dent peinte (orange : arbre de l'axe 6, gris : roue libre, bleu : poignet) ; on suit la dent peinte d'une roue à l'autre.
// Rayon primitif des pignons : 0,5 ; de la roue : Z2 / 26. Les trois cônes primitifs (translucides) ont leur sommet en W.
// bvRoue : roue conique à denture spirale, axe +y, sommet du cône en 0. Toutes les dents vont vers le sommet : la section au gros bout (rayon primitif r, à la
// distance h du sommet) est réduite de 1 à 0,64 en tournant de l'angle de spirale. Les dents de deux roues conjuguées ont leurs spirales opposées (sg).
const BV3 = { s1: 0.64, ns: 6, sp: 0.55, m: 1 / 13 };                          // petit bout, tranches, avance de la spirale (pas de denture), module (Z = 13 pour r = 0,5)
function bvRoue(n, r, h, sg, demi) {
  const R = Math.hypot(r, h), nr = h / R, ny = -r / R, m = BV3.m, pas = 2 * Math.PI / n, prof = [[-0.5, -1.2], [-0.33, -1.2], [-0.25, 0], [-0.13, 0.92], [0.13, 0.92], [0.25, 0], [0.33, -1.2]], P = [], pos = [], S = [];
  for (let k = 0; k < n; k++) prof.forEach(([a, e]) => P.push([(k + a + (demi ? 0.5 : 0)) * pas, r + e * m * nr * 0.9, h + e * m * ny * 0.9]));      // creux et tête mesurés le long du cône complémentaire
  for (let j = 0; j <= BV3.ns; j++) { const s = lerp(1, BV3.s1, j / BV3.ns), t = sg * BV3.sp * pas * j / BV3.ns; S.push(P.map(([a, q, y]) => [s * q * Math.cos(a + t), s * y, -s * q * Math.sin(a + t)])); }
  const N = P.length, quad = (a, b, c, d) => pos.push(...a, ...c, ...b, ...a, ...d, ...c), rm = r - 1.75 * m;
  for (let j = 0; j < BV3.ns; j++) for (let i = 0; i < N; i++) quad(S[j][i], S[j][(i + 1) % N], S[j + 1][(i + 1) % N], S[j + 1][i]);
  [[0, 1], [BV3.ns, BV3.s1]].forEach(([j, s]) => { for (let i = 0; i < N; i++) { const a = S[j][i], b = S[j][(i + 1) % N], c = q => { const L = Math.hypot(q[0], q[2]); return [q[0] / L * rm * s, h * s + (j ? 0.02 : 0.05), q[2] / L * rm * s]; }; j ? quad(a, b, c(b), c(a)) : quad(b, a, c(a), c(b)); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); return l3Lisse(g, 38);
}
PHYS_LABS.conique.m3 = {
  R: 2.1, L: 3.1, tgt: [-0.1, -0.1, 0], view: '2', dir: { non: [0.2, 0.72, 2.2] },
  build(G) {
    const sc = G.sc, mm = 26, V = (nom, o) => l3Vrai(nom, Object.assign({ mm }, o)), rx = g => g.rotateY(Math.PI / 2), ry = g => g.rotateX(-Math.PI / 2), M = l3Mesh;       // rx : axe z → x ; ry : axe z → y
    const A = { x: V('acier', { ax: 'x' }), y: V('acier', { ax: 'y' }), rx: V('acier_rectifie', { ax: 'x' }), ry: V('acier_rectifie', { ax: 'y' }), d: V('acier_sombre'), vis: V('acier_brunit'), alu: V('anodise'), f: V('fonte', { c: '#9AA2AA' }) };
    const lis = (r, x, col, par, ax) => M((ax === 'y' ? ry : rx)(l3Ring(r - 0.022, r + 0.022, 0, 0.006, 80, 0.001)), l3Plain(col, { metalness: 0.1, roughness: 0.45 }), par, ax === 'y' ? 0 : x, ax === 'y' ? x : 0, 0), peint = hex => l3Plain(hex, { metalness: 0.15, roughness: 0.42 });
    G.A = A;
    // Roulement à billes, axe x ou y : deux bagues, onze billes
    const roul = (r0, r1, e, ax, par, p) => { const g = new THREE.Group(), t = ax === 'x' ? rx : ry, rm = (r0 + r1) / 2, d = (r1 - r0) * 0.29; g.position.set(...p); par.add(g); M(l3Fond([t(l3Ring(rm + 0.55 * d, r1, -e / 2, e / 2, 64, 0.01)), t(l3Ring(r0, rm - 0.55 * d, -e / 2, e / 2, 56, 0.01))]), ax === 'x' ? A.rx : A.ry, g);
      l3Semis(new THREE.SphereGeometry(d, 18, 12), A.rx, g, l3Cercle(11, rm, 0).map(([a, b]) => ax === 'x' ? [0, a, b] : [a, 0, b])); return g; };
    // Avant-bras : cloison percée, nervures, joue du bas, axe de l'axe 5
    { const c = pmRR(new THREE.Shape(), -0.95, -1.12, 1.9, 1.95, 0.22); l3Holes(c, [[0, 0, 0.36]]); M(rx(l3Extr(c, -2.55, -2.2, 40, 1, 0.03)), A.f, sc); M(rx(l3Ring(0.36, 0.5, -2.2, -2.1, 64, 0.02)), A.f, sc); }
    { const s = new THREE.Shape(); s.moveTo(-2.3, -0.72); s.lineTo(0, -0.72); s.absarc(0, 0, 0.72, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-2.3, 0.72); s.closePath(); const t = pmRR(new THREE.Path(), -1.9, -0.4, 0.8, 0.8, 0.12); s.holes.push(t); M(ry(l3Extr(s, -1.12, -0.96, 40, 1, 0.025)), A.f, sc); }
    M(ry(l3Lathe([[0, -1.12], [0.16, -1.12], [0.16, -0.9], [0.1, -0.9], [0.1, 0.92], [0, 0.92]], 40)), A.ry, sc); M(ry(l3Cyl(0.19, 0.84, 0.92, 6)), A.vis, sc); roul(0.105, 0.24, 0.12, 'y', sc, [0, -0.88, 0]);
    roul(0.105, 0.36, 0.2, 'x', sc, [-2.32, 0, 0]); [[-0.72, 0.62], [0.72, 0.62], [-0.72, -0.9], [0.72, -0.9]].forEach(([z, y]) => { const v = M(rx(l3Vis(0.07)), A.vis, sc, -2.2, y, z); v.name = 'vis'; });
    // Réducteur placé avant le renvoi : boîtier harmonique bridé derrière la cloison
    const red = (par) => { const g = new THREE.Group(); par.add(g); M(rx(l3Lathe([[0.12, -0.3], [0.52, -0.3], [0.52, 0.12], [0.62, 0.12], [0.62, 0.24], [0.12, 0.24]], 88, 0.018)), A.alu, g); l3Semis(rx(l3Vis(0.04)), A.vis, g, l3Cercle(10, 0.57, 0).map(([a, b]) => [0.24, a, b])); l3Semis(rx(l3Vis(0.03)), A.vis, g, l3Cercle(8, 0.3, 0).map(([a, b]) => [0.24, a, b])); return g; };
    G.rav = red(sc); G.rav.position.x = -2.98;
    // Arbre de l'axe 6 et son pignon (liseré et dent orange)
    const I = G.in = new THREE.Group(); sc.add(I); M(rx(l3Cyl(0.1, -3.35, -0.5, 40, 0.012)), A.rx, I); M(rx(l3Cyl(0.106, -1.95, -1.62, 40, 0.004)), peint(LB.in), I); M(new THREE.BoxGeometry(0.33, 0.012, 0.035), l3Plain('#FFFFFF', { roughness: 0.5 }), I, -1.785, 0.105, 0);
    // Roue libre sur l'axe 5 : refaite dans update
    G.wh = new THREE.Group(); sc.add(G.wh); G.z2 = 0;
    // Poignet : chape d'aluminium sur le pivot, palier, pignon de sortie et son arbre, réducteur, bride
    const W = G.w = new THREE.Group(); sc.add(W); G.sem = M(new THREE.BufferGeometry(), A.alu, W); lis(0.44, -0.695, LB.out, W, 'y'); l3Semis(ry(l3Vis(0.05)), A.vis, W, l3Cercle(6, 0.33, 0).map(([a, b]) => [a, -0.7, b]));
    G.pal = new THREE.Group(); W.add(G.pal); { const c = new THREE.Shape(); c.moveTo(-0.6, -0.84); c.lineTo(0.6, -0.84); c.lineTo(0.6, -0.5); c.lineTo(0.42, 0.12); c.absarc(0, 0.02, 0.43, 0.24, Math.PI - 0.24, false); c.lineTo(-0.6, -0.5); c.closePath(); l3Holes(c, [[0, 0, 0.3]]); M(rx(l3Extr(c, -0.12, 0.12, 40, 1, 0.025)), A.alu, G.pal); }
    roul(0.105, 0.3, 0.2, 'x', G.pal, [0, 0, 0]);
    const O = G.out = new THREE.Group(); G.pal.add(O); G.so = M(rx(l3Cyl(0.1, -1, 0, 40, 0.01)), A.rx, O); G.ban = new THREE.Group(); O.add(G.ban); M(rx(l3Cyl(0.106, 0.15, 0.29, 40, 0.004)), peint(LB.out), G.ban); M(new THREE.BoxGeometry(0.14, 0.012, 0.035), l3Plain('#FFFFFF', { roughness: 0.5 }), G.ban, 0.22, 0.105, 0);
    G.rap = red(G.pal); G.rap.position.x = 0.62;
    const F = G.fl = new THREE.Group(); G.pal.add(F); M(rx(l3Lathe([[0, 0], [0.5, 0], [0.5, 0.13], [0.24, 0.13], [0.24, 0.1], [0, 0.1]], 88, 0.014)), A.x, F); lis(0.465, 0.128, LB.out, F); M(new THREE.BoxGeometry(0.012, 0.18, 0.045), l3Plain('#FFFFFF', { roughness: 0.5 }), F, 0.133, 0.36, 0); { const c = M(new THREE.ConeGeometry(0.05, 0.12, 20), l3Plain('#FFFFFF', { roughness: 0.5 }), F, 0.07, 0.55, 0); c.scale.x = 0.7; }
    l3Semis(rx(l3Cyl(0.05, 0.128, 0.134, 24, 0.002)), l3Plain('#15181C', { roughness: 0.7 }), F, l3Cercle(4, 0.36, 0, Math.PI / 4).map(([a, b]) => [0, a, b]));
    G.ix = new THREE.Group(); G.pal.add(G.ix); M(l3Bloc(0.06, 0.2, 0.07, 0.01), l3Plain('#14171A'), G.ix, 0.0, 0.73, 0); G.ixp = M(l3Bloc(0.5, 0.035, 0.07, 0.008), l3Plain('#14171A'), G.ix, -0.24, 0.82, 0);
    G.pi = peint(LB.in); G.pg = peint('#3D444C'); G.pb = peint(LB.out);
    // Cônes primitifs
    const cm = hex => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), cg = new THREE.ConeGeometry(1, 1, 64, 1, true).translate(0, -0.5, 0);
    G.c1 = M(cg, cm(0xE8590C), sc); G.c1.rotation.z = -Math.PI / 2; G.c2 = M(cg, cm(0x59606A), sc); G.c2.rotation.z = Math.PI; G.c3 = M(cg, cm(0x1971C2), W); G.c3.rotation.z = Math.PI / 2;
  },
  // Nouveau nombre de dents : les trois roues, la chape à la bonne longueur ; une dent peinte par roue
  refaire(G, S, r2) {
    const A = G.A, rp = 0.5, m = BV3.m, M = l3Mesh, ry = g => g.rotateX(-Math.PI / 2), vide = (g, f) => g.children.filter(f || (() => true)).forEach(o => { g.remove(o); if (o.geometry) o.geometry.dispose(); }); G.z2 = S.Z2;
    const dent = (par, n, r, h, sg, mat, demi) => { const g = bvRoue(n, r, h, sg, demi), D = new THREE.Group(); par.add(D); M(g, A.d, D);      // dent peinte : la même dent, à peine plus grosse
        const pos = []; for (let j = 0; j < BV3.ns; j++) for (let i = 0; i < 6; i++) { const o = (j * n * 7 + i) * 18; for (let q = 0; q < 18; q++) pos.push(g.attributes.position.array[o + q]); } const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); const no = l3Lisse(t, 38), P = no.attributes.position.array, Q = no.attributes.normal.array; for (let i = 0; i < P.length; i++) P[i] += 0.004 * Q[i]; M(no, mat, D); return D; };
    vide(G.wh); vide(G.in, o => o.name === 'pig'); vide(G.out, o => o.name === 'pig');
    // Pignons : axe +y de bvRoue ramené sur l'axe x, gros bout loin de W ; moyeu
    const D1 = dent(G.in, BV.Z1, rp, r2, 1, G.pi, S.Z2 % 2 === 0), D3 = dent(G.out, BV.Z3, rp, r2, 1, G.pb, false); D1.name = D3.name = 'pig'; D1.rotation.z = Math.PI / 2; D3.rotation.z = -Math.PI / 2; D3.position.x = -(r2 + 0.35);
    const moy = () => ry(l3Lathe([[0.1, r2 * BV3.s1 + 0.01], [rp * BV3.s1 - 1.2 * m, r2 * BV3.s1 + 0.01], [rp - 1.7 * m, r2 + 0.04], [0.2, r2 + 0.04], [0.2, r2 + 0.2], [0.1, r2 + 0.2]], 48)); [D1, D3].forEach(D => M(moy(), A.y, D));
    // Roue libre : denture, voile ajouré, moyeu sur roulement
    const W2 = dent(G.wh, S.Z2, r2, rp, -1, G.pg, false), ri = r2 - 2.6 * m; M(ry(l3Lathe([[ri * 0.86, rp + 0.015], [r2 - 1.7 * m, rp + 0.015], [r2 - 1.7 * m, rp + 0.07], [ri * 0.86, rp + 0.07]], 96)), A.y, W2);
    { const v = l3Disc(Math.max(0.33, ri * 0.9)), k = r2 > 0.72 ? Math.max(5, Math.round(r2 * 5)) : 0; l3Holes(v, [[0, 0, 0.27], ...l3Cercle(k, (ri * 0.9 + 0.3) / 2, 0, 0.3).map(q => [q[0], q[1], Math.min((ri * 0.9 - 0.3) * 0.36, Math.PI * (ri * 0.9 + 0.3) / 2 / k * 0.8)])]); M(ry(l3Extr(v, rp - 0.01, rp + 0.05, 48, 1, 0.01)), A.y, W2); }
    M(ry(l3Ring(0.24, 0.32, rp - 0.09, rp + 0.13, 56)), A.y, W2); M(ry(l3Ring(0.115, 0.24, rp - 0.05, rp + 0.09, 48)), A.ry, G.wh); 
    // Semelle de la chape : du pivot au palier
    { const L = r2 + 0.35, s = new THREE.Shape(); s.absarc(0, 0, 0.5, Math.PI / 2, -Math.PI / 2, false); s.lineTo(L + 0.12, -0.6); s.lineTo(L + 0.12, 0.6); s.lineTo(0, 0.5); s.closePath(); l3Holes(s, [[0, 0, 0.24]]); G.sem.geometry.dispose(); G.sem.geometry = ry(l3Extr(s, -0.84, -0.7, 40, 1, 0.02)); }
    l3Shadows(G);
  },
  update(G, S, K) {
    const r2 = K.r2, rp = 0.5, ap = K.ap; if (G.z2 !== S.Z2) this.refaire(G, S, r2);
    G.in.rotation.x = K.a * DEG; G.wh.rotation.y = K.wr * DEG; G.rav.visible = !ap; G.w.rotation.y = K.q5 * DEG; G.pal.position.x = r2 + 0.35;
    const b = (ap ? K.q6 * S.N6 : K.q6) * DEG, xf = ap ? 0.88 : 0.3;
    G.out.rotation.x = b; G.so.scale.x = xf + 0.35; G.so.position.x = xf;
    G.rap.visible = ap; G.fl.position.x = xf; G.fl.rotation.x = (K.q6d + (K.q6 - K.q6d) * (S.show.x10 ? 10 : 1)) * DEG; G.ix.position.x = xf + 0.07; G.ix.rotation.x = K.q6d * DEG;
    const on = !!S.show.cones; G.c1.visible = G.c2.visible = G.c3.visible = on; if (on) { G.c1.scale.set(rp, r2, rp); G.c2.scale.set(r2, rp, r2); G.c3.scale.set(rp, r2, rp); }
  },
  noms(S, K, G) {
    const r2 = K.r2, a = K.q5 * DEG, P = (r, y, o = 0) => V3(r * Math.cos(a) + o * Math.sin(a), y, -r * Math.sin(a) + o * Math.cos(a)), xf = r2 + 0.35 + G.fl.position.x;
    return [['Avant-bras (fixe)', V3(-2.2, -0.5, 0.8)], ['Arbre de l’axe 6', V3(-1.7, 0.1, 0)], ['Pignon · ' + BV.Z1 + ' dents', V3(-r2 + 0.08, -0.2, 0.42)], ['Roue libre · ' + S.Z2 + ' dents', V3(-0.3 * r2, 0.56, 0.85 * r2)],
      ['Axe 5', V3(0, 0.92, 0)], ['Pignon de sortie', P(r2 - 0.1, -0.2, 0.42)], ['Poignet : il tourne autour de l’axe 5', P(r2 * 0.5, -0.72, 0.5)], ['Réducteur ÷ ' + S.N6, K.ap ? P(r2 + 0.8, 0.25, 0.5) : V3(-3.0, 0.4, 0.4)],
      ['Bride de l’axe 6 : la sortie', P(xf + 0.13, -0.3, 0.36)]];
  },
};

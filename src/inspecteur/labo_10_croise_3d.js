// ----- Roulement à rouleaux croisés : modèle 3D (Ø primitif = 1, axe du roulement = y, vertical ; pièces de révolution construites autour de z puis redressées) -----
// Mêmes profils que le schéma (xrProf). Fixe : carter, bague extérieure en deux moitiés vissées. Mobile : bague intérieure, bride, bras et charge ; ils tournent
// autour de l'axe et basculent sous la charge (grossi comme sur le schéma). Les 28 rouleaux, un sur deux croisé, roulent à mi-vitesse, séparés par des entretoises.
// Trois vues : « bague ouverte » (un quart du carter et de la bague extérieure enlevé : les rouleaux restent en place sur la bague intérieure), « coupe
// complète » (tout est coupé : la gorge en V) et « entier ». Rouleau doré : il porte ; un sur deux retient la bride d'un côté, les autres de l'autre.
// Un rouleau d'axe (dehors, haut) touche la bague intérieure par le haut de sa gorge : il porte quand elle descend ; son voisin, croisé, quand elle monte.
// Montage de comparaison : un arbre sur deux roulements à billes écartés de e, dans un fourreau.
const xrY = g => g.rotateX(-Math.PI / 2);                                       // axe z → axe y
PHYS_LABS.croise.m3 = {
  R: 1.0, L: 1.3, tgt: [0.1, 0.0, 0], view: '3d', cut: 'quart', cuts: [['quart', 'Bague ouverte'], ['mid', 'Coupe complète'], ['non', 'Entier']],
  planes: { quart: [[1, 0, 0, 0], [0, 0, 1, 0]], mid: [[1, 0, 0, 0], [0, 0, 1, 0]] }, dir: { quart: [1.35, 1.2, 2.3], mid: [1.35, 1.0, 2.3], non: [1.35, 1.2, 2.3] },
  build(G) {
    const sc = G.sc, P = xrProf(), mm = 42.5, lat = (Q, ch) => xrY(l3Lathe(Q, 96, ch)), box = (r0, z0, r1, z1) => [[r0, z0], [r1, z0], [r1, z1], [r0, z1]];
    const pi = G.pi = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6), new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6)];       // pièces tournantes : coupées dans « coupe complète » seulement
    const V = (nom, sec, plans) => l3Vrai(nom, { mm, ax: 'y', sec, plans }), fixe = V('fonte', '#7D8794'), acier = V('acier_rectifie', '#C9CFD6'), acier2 = V('acier_rectifie', '#A3ABB4'), bleu = V('acier_rectifie', LB.out, pi), vis = V('acier_brunit', '#3A414A');
    const A = G.A = new THREE.Group(), B = G.B = new THREE.Group(), rot = G.rot = new THREE.Group(), tilt = G.tilt = new THREE.Group(), half = G.half = new THREE.Group(); sc.add(A, B, rot); rot.add(tilt, half);
    const mA = G.mA = new THREE.Group(), mB = G.mB = new THREE.Group(); tilt.add(mA, mB);
    // Fixe : carter, bague extérieure en deux moitiés serrées par huit vis
    l3Mesh(lat([[0.34, -0.36], [0.98, -0.36], [0.98, -0.25], [0.88, -0.25], [0.88, 0.02], [0.725, 0.02], [0.725, -0.144], [0.56, -0.144], [0.56, -0.25], [0.34, -0.25]], 0.012), fixe, A);
    l3Mesh(lat(P.ext, 0.007), acier, A); l3Mesh(lat(P.ext.map(([r, z]) => [r, -z]), 0.007), acier2, A);
    const vg = xrY(l3Vis(0.034)); l3Semis(vg, vis, A, l3Cercle(12, 0.66, 0.135, 0.13).map(([x, y, z]) => [x, z, y])); l3Semis(vg, vis, A, l3Cercle(8, 0.935, -0.255, 0.39).map(([x, y, z]) => [x, z, y]));
    // Tournant : bague intérieure, bride de sortie et ses vis, liseré bleu
    l3Mesh(lat(P.int, 0.007), bleu, mA); l3Mesh(lat([[0.13, 0.141], [0.484, 0.141], [0.484, 0.2], [0.13, 0.2]], 0.01), bleu, mA);
    l3Mesh(lat(box(0.452, 0.199, 0.476, 0.2025), 0.001), l3Plain(LB.out, { metalness: 0.1, roughness: 0.45 }), mA); l3Semis(vg, l3Vrai('acier_brunit', { mm, ax: 'y' }), mA, l3Cercle(10, 0.385, 0.198, 0.31).map(([x, y, z]) => [x, z, y]));
    // Rouleaux (un sur deux croisé) et entretoises
    const rl = l3Cyl(XR.s / 2, -XR.s * 0.46, XR.s * 0.46, 28, 0.008); G.rol = l3Semis(xrY(rl), l3Vrai('acier_rectifie', { mm, ax: 'y' }), half, [...Array(XR.N)].map(() => [0, 0, 0])); G.ent = l3Semis(new THREE.SphereGeometry(0.034, 12, 8).scale(1, 1.2, 0.42), l3Vrai('plastique', { mm, c: '#D8CDB4' }), half, [...Array(XR.N)].map(() => [0, 0, 0]));
    G.col = [new THREE.Color(1, 1, 1), new THREE.Color(1.5, 0.92, 0.1)]; for (let k = 0; k < XR.N; k++) G.rol.setColorAt(k, G.col[0]);
    // Deux roulements à billes : fourreau, arbre, bagues à gorge, billes, bride
    G.sleeve = l3Mesh(lat(box(0.345, -0.5, 0.52, 0.5), 0.01), fixe, B); G.baseB = l3Mesh(lat(box(0.2, -0.05, 0.7, 0.05), 0.012), fixe, B);
    const arbre = V('acier', LB.out, G.pb = [L3.planes[0], L3.planes[1]]);
    G.shaft = l3Mesh(xrY(l3Cyl(0.12, -0.5, 0.5, 48, 0.008)), arbre, mB); G.flB = l3Mesh(xrY(l3Cyl(0.45, -0.03, 0.03, 80, 0.01)), arbre, mB);
    const gorge = (r0, r1, rc) => { const L = [[r0, -0.06], [r1, -0.06]], s = rc > r1 ? 1 : -1, bord = s > 0 ? r1 : r0; if (s < 0) L.reverse(); for (let i = 0; i <= 8; i++) { const a = -0.9 + 1.8 * i / 8; L.push([rc - s * 0.044 * Math.cos(a), 0.044 * Math.sin(a)]); } L.push([bord, 0.06], [s > 0 ? r0 : r1, 0.06]); return L; };
    const bg = new THREE.SphereGeometry(0.042, 24, 16), bm = l3Vrai('acier_rectifie', { mm }); 
    G.bb = [1, -1].map(sz => { const f = new THREE.Group(), m = new THREE.Group(); B.add(f); mB.add(m); l3Mesh(lat(gorge(0.27, 0.345, 0.23), 0.006), acier, f); l3Mesh(lat(gorge(0.12, 0.19, 0.23), 0.006), acier2, m); l3Semis(bg, bm, f, l3Cercle(10, 0.23, 0).map(([x, y]) => [x, 0, y])); return { f, m, sz }; });
    // Bras (raccourci) vissé sur la bride, masse de fonte, poids
    const arm = G.arm = new THREE.Group(), bs = pmRR(new THREE.Shape(), -0.3, -0.13, 1.5, 0.26, 0.12); tilt.add(arm); { const t = pmRR(new THREE.Path(), 0.42, -0.06, 0.5, 0.12, 0.055); bs.holes.push(t); }
    l3Mesh(xrY(l3Extr(bs, 0, 0.085, 16, 1, 0.008)), l3Vrai('anodise', { mm }), arm); l3Semis(vg, l3Vrai('acier_brunit', { mm, ax: 'y' }), arm, [[-0.17, 0.083, 0], [0.17, 0.083, 0.06], [0.17, 0.083, -0.06]]);
    G.load = new THREE.Group(); G.load.position.x = 1.06; arm.add(G.load); l3Mesh(xrY(l3Lathe([[0, -1], [0.62, -1], [0.62, -0.08], [0.2, 0], [0, 0]], 56, 0.03)), l3Vrai('fonte', { mm, ax: 'y', c: '#4A5058' }), G.load);
    G.fw = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.02); arm.add(G.fw);
    // Bras sans charge : silhouette fine, pour voir le basculement
    G.ref = l3Mesh(new THREE.BoxGeometry(1.5, 0.004, 0.26), new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.35, depthWrite: false }), rot, 0.45, 0, 0);
  },
  update(G, S, K, dt, C) {
    const bil = K.bil, en = S.e / K.dp, a = clamp(K.th * XR.gx, 0, 0.09), zf = bil ? en / 2 + 0.2 : 0.2, th = S.th, d = _pm.d, s2 = Math.SQRT1_2, plein = S.cut === 'mid' ? 0 : 1e6;
    G.pi[0].constant = G.pi[1].constant = plein;
    G.A.visible = G.mA.visible = G.half.visible = !bil; G.B.visible = G.mB.visible = bil;
    G.rot.rotation.y = th; G.tilt.rotation.z = -a; G.half.rotation.z = -a / 2;
    G.arm.position.y = zf; G.ref.position.y = zf + 0.089; G.ref.material.color.set(C.dark ? '#FFFFFF' : '#14171A');
    const sm = 0.13 + 0.013 * S.m; G.load.visible = S.m > 0; G.load.scale.set(sm * 1.3, sm * 1.1, sm * 1.3);
    if (S.m > 0) l3Aim(G.fw, 1.06, -1.1 * sm - 0.02, 0, 1.06, -1.1 * sm - 0.1 - 0.02 * S.m, 0); else G.fw.visible = false;
    if (!bil) {      // rouleaux : repère du groupe « half » (il tourne de th avec le bras, les rouleaux de th / 2) ; dorés selon la charge reçue du moment
      const { m: M4, q: Q, p, s: Sc } = _pm, on = S.show.ct !== false && K.M > 0.05, c0 = _pm.cT; Sc.set(1, 1, 1);
      for (let k = 0; k < XR.N; k++) { const f = -th / 2 + k * 2 * Math.PI / XR.N, c = Math.cos(f), s = Math.sin(f); d.set(c * s2, k % 2 ? -s2 : s2, -s * s2); M4.compose(p.set(0.5 * c, 0, -0.5 * s), Q.setFromUnitVectors(_pm.Y, d), Sc); G.rol.setMatrixAt(k, M4);
        const q = on ? Math.max(0, k % 2 ? -c : c) : 0; G.rol.setColorAt(k, c0.copy(G.col[0]).lerp(G.col[1], q > 0.12 ? 0.3 + 0.7 * q : 0));
        const e = f + Math.PI / XR.N; Q.setFromAxisAngle(_pm.Y, e + Math.PI / 2); M4.compose(p.set(0.5 * Math.cos(e), 0, -0.5 * Math.sin(e)), Q, Sc); G.ent.setMatrixAt(k, M4); }
      G.rol.instanceMatrix.needsUpdate = G.rol.instanceColor.needsUpdate = G.ent.instanceMatrix.needsUpdate = true;
    } else { G.sleeve.scale.y = en + 0.3; G.sleeve.position.y = -0.05; G.baseB.position.y = -en / 2 - 0.25; G.shaft.scale.y = en + 0.24; G.shaft.position.y = 0.02; G.flB.position.y = en / 2 + 0.17;
      G.bb.forEach(b => { b.f.position.y = b.m.position.y = b.sz * en / 2; b.f.rotation.y = th / 2; }); }
  },
  noms(S, K) {
    const th = S.th, bil = K.bil, en = S.e / K.dp, zf = bil ? en / 2 + 0.2 : 0.2, T = (r, y) => V3(r * Math.cos(th), y, -r * Math.sin(th)), co = S.cut !== 'non';
    return (bil ? [['Fourreau (fixe)', V3(-0.52, 0, 0.1)], ['Roulement à billes du haut', V3(0, en / 2, 0.3)], ['Roulement à billes du bas', V3(0.3, -en / 2, 0)], ['Arbre', V3(0, 0, 0.12)]]
      : [['Bague extérieure : deux moitiés, fixe', V3(-0.7, 0.1, 0.1)], ...(co ? [['Rouleaux : un sur deux est croisé', V3(0.53 * Math.cos(-0.75), 0, 0.53 * Math.sin(0.75))], ['Gorge en V', V3(0, -0.03, 0.565)]] : []), ['Bague intérieure et bride : la sortie', V3(-0.2, 0.2, 0.34)], ['Carter', V3(-0.6, -0.3, 0.76)]])
      .concat([['Bras (raccourci)', T(0.75, zf + 0.085)], ['Charge', T(1.06, zf - 0.12)]]);
  },
};

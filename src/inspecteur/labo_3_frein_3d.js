// ----- Frein de maintien : modèle 3D (rayon extérieur = 1, axe z, électroaimant au fond, contre-plaque vers l'observateur) -----
// Corps en fer avec sa gorge et sa bobine, ressorts dans le pôle intérieur, armature qui coulisse sur trois colonnettes, disque de friction
// cannelé sur l'arbre, contre-plaque fixe. L'entrefer (0,15 à 0,7 mm en vrai) est grossi pour se voir. Flux tracé sur les deux faces de la coupe.
// Matières : un frein de servomoteur de Ø 62 (1 unité = 31 mm), d'après le catalogue Mayr ROBA-servostop (P.898000 V06) : garnitures organiques contre une face d'acier (p. 2),
// disque métallique denté (p. 5), corps d'acier tourné clair, vis noires à six pans creux et deux brins vers la bobine (vues p. 1 et 3).
// Coupe : arbre, clavette, vis et colonnettes, pleins et coupés en long, sans hachures ; deux pièces qui se touchent n'ont pas la même (règles et source : inspHach, insp.js).
const FREIN_H = { nue: [0, 1], corps: [7, 1], arm: [7, -1], plaque: [7, -1], disque: [11, -1], garn: [4.6, 1], moyeu: [11, 1] };
PHYS_LABS.frein.m3 = {
  R: 1.2, tgt: [0, 0, -0.05], view: '3d', cut: 'quart', cuts: [['quart', 'Quart enlevé'], ['non', 'Entier']], dir: { quart: [2.2, 1.7, 3.0], non: [2.6, 1.5, 2.6] },
  build(G) {
    const sc = G.sc, mm = 31, V = (nom, sec, o) => l3Vrai(nom, Object.assign({ mm, sec }, o)), H = FREIN_H, mat = (m, k, r = m.roughness) => { m.color.multiplyScalar(k); m.roughness = r; return m; };
    // Corps : la coupe passe par deux des puits où logent les ressorts (le fond du puits, dans l'ombre)
    l3Mesh(l3Lathe([[0.3, -0.55], [1, -0.55], [1, 0], [0.82, 0], [0.82, -0.45], [0.5, -0.45], [0.5, 0], [0.3, 0]], 96, 0.012), pmPlus(mat(V('acier', '#98A1AB', { h: H.corps }), 1.1, 0.46), { k: '|frc', d: PM3_HIT,
      c: `{ vec3 h = pmHit( 0.0 ); float e = ( max( h.x, h.y ) - 0.4 ) / 0.064; if ( h.z > - 0.372 && abs( e ) < 1.0 ) { b = capCol * ( 0.22 + 0.33 * sqrt( 1.0 - e * e ) ); ${PM3_NET} } }` }), sc);
    // Bobine : la section montre les fils (dessinés trois fois trop gros), le courant les échauffe
    G.coil = pmPlus(mat(V('cuivre_emaille', '#C77B30'), 0.7), { k: '|frb', d: PM3_HIT, c: `{ vec3 h = pmHit( 0.0 ); vec2 q = vec2( max( h.x, h.y ) - 0.52, h.z + 0.43 ), e = min( q, vec2( 0.28, 0.4 ) - q );
      b = min( e.x, e.y ) < 0.013 ? vec3( 0.36, 0.22, 0.12 ) : pmFils( vec3( 0.42, 0.22, 0.10 ), vec3( 0.50, 0.24, 0.10 ), q - 0.013, 0.0302 ); b = min( b + emissive * vec3( 0.5, 0.9, 0.9 ), 1.0 ); ${PM3_NET} }` });
    G.coil.emissive = pmLin('#FF7A1A'); G.coil.emissiveIntensity = 0; l3Mesh(l3Ring(0.52, 0.8, -0.43, -0.03, 96), G.coil, sc);
    // Colonnettes, vis à tête noire, contre-plaque fixe, armature mobile (faces rectifiées)
    const col3 = z => l3Cercle(3, 0.91, z, 0.6); l3Mesh(l3Fond(col3(0).map(([x, y]) => l3Cyl(0.035, -0.5, 0.399, 20, 0.003).translate(x, y, 0))), V('acier', '#59606A', { h: H.nue }), sc); l3Semis(l3Vis(0.058), V('acier_brunit', '#3A414A', { h: H.nue }), sc, col3(0.399));
    l3Mesh(l3Ring(0.42, 1, 0.3, 0.4, 96, 0.012), mat(V('acier', '#7D8794', { h: H.plaque }), 0.58, 0.36), sc);
    G.arm = l3Mesh(l3Ring(0.338, 1, 0, 0.1, 96, 0.01), V('acier_rectifie', '#C4CAD1', { h: H.arm }), sc);
    // Brins de la bobine, qui sortent du corps par un passe-fil
    { const a = -0.34, P = (r, t, z) => V3(r * Math.cos(a) - t * Math.sin(a), r * Math.sin(a) + t * Math.cos(a), z); l3Mesh(new THREE.SphereGeometry(0.055, 20, 12).scale(1, 1, 0.75), V('caoutchouc'), sc).position.copy(P(0.995, 0, -0.36));
      [['#2E3338', -1], ['#D8D5CC', 1]].forEach(([c, d]) => l3Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(0.98, 0.018 * d, -0.36), P(1.07, 0.02 * d, -0.37), P(1.13, 0.028 * d, -0.45), P(1.15, 0.05 * d, -0.62)]), 24, 0.015, 10), V('plastique', undefined, { c }), sc)); }
    // Ressorts : deux sur les faces de la coupe (visibles), dans leurs logements ; fil d'acier, le siège peint en vert. Des quatre autres, noyés dans le corps, on ne
    // garde que ce qui dépasse dans l'entrefer (z > 0) : le reste se verrait à travers la section
    const hp = []; for (let i = 0; i <= 160; i++) { const t = i / 160; hp.push(V3(0.05 * Math.cos(t * 10 * Math.PI), 0.05 * Math.sin(t * 10 * Math.PI), t)); }
    const sg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 200, 0.013, 8, false), sm = l3Vrai('acier_rectifie', { mm }), sn = l3Vrai('acier_rectifie', { mm }), pr = [[0.4, 0], [0, 0.4], [-0.4, 0], [0, -0.4], [0.283, -0.283], [-0.283, 0.283]];
    sn.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)]; G.spr = pr.map(([x, y], i) => l3Mesh(sg, i < 2 ? sm : sn, sc, x, y, -0.36)); l3Semis(l3Ring(0.022, 0.062, -0.372, -0.352, 28, 0.004), l3Plain(LB.ok, { metalness: 0.05, roughness: 0.5 }), sc, pr.slice(0, 2).map(([x, y]) => [x, y, 0]));
    // Arbre, moyeu cannelé, disque de friction et ses deux garnitures
    const sh = G.shaft = new THREE.Group(); sc.add(sh);
    l3Mesh(l3Lathe([[0, -0.91], [0.04, -0.95], [0.2, -0.95], [0.2, 0.95], [0.04, 0.95], [0, 0.91]], 64, 0.014), V('acier_rectifie', '#C9CED4', { h: H.nue }), sh); l3Mesh(l3Extr(pmRR(new THREE.Shape(), -0.025, -0.15, 0.05, 0.3, 0.0245), 0, 0.035, 10, 1, 0.004).rotateX(-Math.PI / 2), V('acier', '#7E8690', { h: H.nue }), sh, 0, 0.1875, 0.75);
    l3Mesh(l3Extr(l3Gear(18, 0.3, 0.334, 0, [[0, 0, 0.202]]), 0.08, 0.42, 24, 1, 0.006), mat(V('acier', '#59606A', { h: H.moyeu }), 0.6), sh);
    G.disc = new THREE.Group(); sh.add(G.disc);
    l3Mesh(l3Ring(0.336, 0.84, -0.022, 0.022, 96, 0.004), V('acier', '#AEB5BD', { h: H.disque }), G.disc);
    G.lin = pmPlus(V('fonte', '#8A5A2B', { c: '#6E4520', h: H.garn }), { k: '|frg', d: '', c: 'b = min( b + emissive, 1.0 );' }); Object.assign(G.lin, { metalness: 0.03, roughness: 0.92, emissive: pmLin('#FF5A1F'), emissiveIntensity: 0 });      // composite organique : mat, moucheté ; il rougeoie quand le frein glisse, section comprise
    l3Mesh(l3Fond([l3Ring(0.5, 0.838, 0.0225, 0.05, 96, 0.004), l3Ring(0.5, 0.838, -0.05, -0.0225, 96, 0.004)]), G.lin, G.disc);
    l3Mesh(l3Fond([...Array(6)].map((_, k) => l3Bloc(0.3, 0.02, 0.004, 0.0005).translate(0.67, 0, 0.0515).rotateZ(k * Math.PI / 3))), V('caoutchouc', '#3A2A18', { c: '#3A2A18' }), G.disc);      // rainures
    // Flux magnétique : deux boucles autour de la bobine, sur chaque face de la coupe (dans le fer, par l'entrefer et l'armature)
    G.fluxM = new THREE.MeshBasicMaterial({ color: LB.bad, transparent: true, opacity: 0, depthTest: false }); G.flux = new THREE.Group(); sc.add(G.flux);
    [[0.4, 0.91, -0.5], [0.46, 0.86, -0.485]].forEach(([r1, r2, zb]) => [0, 1].forEach(f => {
      const pts = [[r1, zb], [r2, zb], [r2, 0.06], [r1, 0.06]].map(([r, z]) => f ? V3(0.003, r, z) : V3(r, 0.003, z));
      const m = l3Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.25), 80, 0.009, 6, true), G.fluxM, G.flux); m.renderOrder = 3; }));
    // Forces sur l'armature : électroaimant (rouge, vers le fond), ressorts (vert, vers le disque) ; sens de rotation de l'arbre.
    // Du côté du quart enlevé : ailleurs, la contre-plaque les cache
    const fr = l3Glow(LB.bad, 0.5), fg = l3Glow(LB.ok, 0.5); G.fm = []; G.fs = [];
    [5.3, 5.74].forEach(a => { const A = pm3Arrow(fr, G, 0.022), B = pm3Arrow(fg, G, 0.022); sc.add(A, B); G.fm.push([A, 1.1 * Math.cos(a), 1.1 * Math.sin(a)]); G.fs.push([B, 1.1 * Math.cos(a + 0.22), 1.1 * Math.sin(a + 0.22)]); });
    G.rot = pm3Curl(l3Glow(LB.f, 0.4), 0.3, 0.02); G.rot.position.z = 0.7; G.rot.userData.set(1.6); sc.add(G.rot);
  },
  update(G, S, K) {
    const g = S.g * 1e-3, u = clamp(S.x / g, 0, 1), jeu = 0.085 * (0.6 + S.g), za = jeu * u, ep = 0.2 - jeu;          // entrefer grossi : plus large quand la garniture est usée, dont l'épaisseur ep (disque compris) comble le reste
    G.arm.position.z = za; G.spr.forEach(m => { m.scale.z = 0.36 + za; });
    G.disc.scale.z = ep / 0.1; G.disc.position.z = 0.3 - ep / 2 - (1 - u) * jeu / 2;      // serré : pincé entre l'armature et la contre-plaque ; desserré : un jeu de chaque côté
    G.shaft.rotation.z = S.ang || 0;
    const lam = clamp((S.lam || 0) / 1.2, 0, 1); G.fluxM.opacity = S.show.flux ? 0.9 * Math.sqrt(lam) : 0; G.flux.visible = S.show.flux && lam > 0.003; G.coil.emissiveIntensity = 0.5 * clamp((S.i || 0) / 0.5, 0, 1);
    G.lin.emissiveIntensity = K.slip ? clamp((S.cap || 0) * Math.abs(S.om) / 120, 0.15, 1) : 0;
    const f = S.show.f, Lm = clamp((S.Fm || 0) / 600, 0, 1) * 0.6, Ls = clamp((S.Fsv || 0) / 600, 0, 1) * 0.6;
    G.fm.forEach(([A, x, y]) => { if (f && Lm > 0.02) l3Aim(A, x, y, za + 0.05, x, y, za + 0.05 - Lm); else A.visible = false; });
    G.fs.forEach(([A, x, y]) => { if (f && Ls > 0.02) l3Aim(A, x, y, za + 0.05, x, y, za + 0.05 + Ls); else A.visible = false; });
    G.rot.visible = Math.abs(S.om) > 0.5; G.rot.scale.y = S.om < 0 ? -1 : 1;
  },
  noms(S, K, G) {
    const q = S.cut === 'quart';
    return q ? [['Corps de l’électroaimant (fer)', V3(0, 0.93, -0.5)], ['Bobine', V3(0.66, 0, -0.23)], ['Ressort', V3(0, 0.4, -0.2)], [K.rel ? 'Entrefer fermé : armature collée' : 'Entrefer (grossi)', V3(0.91, 0, 0.02)],
      ['Armature mobile', V3(0, 0.75, 0.09)], ['Disque de friction et garnitures', V3(0.7, 0, 0.25)], ['Contre-plaque fixe', V3(0, 0.8, 0.36)], ['Moyeu cannelé', V3(0.33, 0, 0.42)], ['Arbre du moteur', V3(0, 0.2, 0.8)]]
      : [['Corps de l’électroaimant (fer)', V3(0.985, 0.17, -0.3)], ['Armature mobile', V3(0.96, -0.28, G.arm.position.z + 0.05)], ['Contre-plaque fixe', V3(-0.6, 0.6, 0.4)], ['Disque de friction', V3(0.19, -0.33, G.disc.position.z + 0.02)], ['Arbre du moteur', V3(0, 0.2, 0.8)]];
  },
};

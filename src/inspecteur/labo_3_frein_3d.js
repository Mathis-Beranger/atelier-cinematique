// ----- Frein de maintien : modèle 3D (rayon extérieur = 1, axe z, électroaimant au fond, contre-plaque vers l'observateur) -----
// Corps en fer avec sa gorge et sa bobine, ressorts dans le pôle intérieur, armature qui coulisse sur trois colonnettes, disque de friction
// cannelé sur l'arbre, contre-plaque fixe. L'entrefer (0,15 à 0,7 mm en vrai) est grossi pour se voir. Flux tracé sur les deux faces de la coupe.
PHYS_LABS.frein.m3 = {
  R: 1.2, tgt: [0, 0, -0.05], view: '3d', cut: 'quart', cuts: [['quart', 'Quart enlevé'], ['non', 'Entier']], dir: { quart: [2.2, 1.7, 3.0], non: [2.6, 1.5, 2.6] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.7, roughness: 0.38 };
    l3Mesh(l3Lathe([[0.3, -0.55], [1, -0.55], [1, 0], [0.82, 0], [0.82, -0.45], [0.5, -0.45], [0.5, 0], [0.3, 0]], 96), l3Mat('#98A1AB', steel), sc);
    G.coil = l3Mat('#C77B30', { metalness: 0.5, roughness: 0.4, emissive: pmLin('#FF7A1A'), emissiveIntensity: 0 }); l3Mesh(l3Ring(0.52, 0.8, -0.43, -0.03, 96), G.coil, sc);
    for (let k = 0; k < 3; k++) l3Mesh(l3Cyl(0.035, -0.5, 0.408, 16), l3Mat('#59606A', steel), sc, 0.91 * Math.cos(k * 2.094 + 0.6), 0.91 * Math.sin(k * 2.094 + 0.6), 0);
    l3Mesh(l3Ring(0.42, 1, 0.3, 0.4, 96), l3Mat('#7D8794', steel), sc);                                               // contre-plaque fixe
    G.arm = l3Mesh(l3Ring(0.3, 1, 0, 0.1, 96), l3Mat('#C4CAD1', { metalness: 0.8, roughness: 0.3 }), sc);              // armature mobile
    // Ressorts : deux sur les faces de la coupe (visibles), dans leurs logements
    const hp = []; for (let i = 0; i <= 160; i++) { const t = i / 160; hp.push(V3(0.05 * Math.cos(t * 10 * Math.PI), 0.05 * Math.sin(t * 10 * Math.PI), t)); }
    const sg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 200, 0.014, 6, false), sm = l3Plain(LB.ok, { metalness: 0.5, roughness: 0.35 });
    G.spr = [[0.4, 0], [0, 0.4], [-0.4, 0], [0, -0.4], [0.283, -0.283], [-0.283, 0.283]].map(([x, y]) => l3Mesh(sg, sm, sc, x, y, -0.36));
    // Arbre, moyeu cannelé, disque de friction et ses deux garnitures
    const sh = G.shaft = new THREE.Group(); sc.add(sh);
    l3Mesh(l3Cyl(0.2, -0.95, 0.95, 40), l3Mat('#C9CED4', { metalness: 0.85, roughness: 0.28 }), sh); l3Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.3), l3Mat('#7E8690', steel), sh, 0, 0.205, 0.75);
    l3Mesh(l3Extr(l3Gear(18, 0.3, 0.335, 0, [[0, 0, 0.2]]), 0.08, 0.42, 8), l3Mat('#59606A', steel), sh);
    G.disc = new THREE.Group(); sh.add(G.disc);
    l3Mesh(l3Ring(0.335, 0.84, -0.022, 0.022, 96), l3Mat('#AEB5BD', steel), G.disc);
    G.lin = l3Mat('#8A5A2B', { metalness: 0.05, roughness: 0.9, emissive: pmLin('#FF5A1F'), emissiveIntensity: 0 });
    l3Mesh(l3Ring(0.5, 0.84, 0.022, 0.05, 96), G.lin, G.disc); l3Mesh(l3Ring(0.5, 0.84, -0.05, -0.022, 96), G.lin, G.disc);
    for (let k = 0; k < 6; k++) { const m = l3Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.004), l3Plain('#3A2A18'), G.disc, 0.67 * Math.cos(k * Math.PI / 3), 0.67 * Math.sin(k * Math.PI / 3), 0.052); m.rotation.z = k * Math.PI / 3; }
    // Flux magnétique : deux boucles autour de la bobine, sur chaque face de la coupe (dans le fer, par l'entrefer et l'armature)
    G.fluxM = new THREE.MeshBasicMaterial({ color: LB.bad, transparent: true, opacity: 0, depthTest: false }); G.flux = new THREE.Group(); sc.add(G.flux);
    [[0.4, 0.91, -0.5], [0.46, 0.86, -0.485]].forEach(([r1, r2, zb]) => [0, 1].forEach(f => {
      const pts = [[r1, zb], [r2, zb], [r2, 0.06], [r1, 0.06]].map(([r, z]) => f ? V3(0.003, r, z) : V3(r, 0.003, z));
      const m = l3Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.25), 80, 0.009, 6, true), G.fluxM, G.flux); m.renderOrder = 3; }));
    // Forces sur l'armature : électroaimant (rouge, vers le fond), ressorts (vert, vers le disque) ; sens de rotation de l'arbre
    const fr = l3Glow(LB.bad, 0.5), fg = l3Glow(LB.ok, 0.5); G.fm = []; G.fs = [];
    [3.6, 5.3].forEach(a => { const A = pm3Arrow(fr, G, 0.022), B = pm3Arrow(fg, G, 0.022); sc.add(A, B); G.fm.push([A, 1.1 * Math.cos(a), 1.1 * Math.sin(a)]); G.fs.push([B, 1.1 * Math.cos(a + 0.22), 1.1 * Math.sin(a + 0.22)]); });
    G.rot = pm3Curl(l3Glow(LB.f, 0.4), 0.3, 0.02); G.rot.position.z = 0.7; G.rot.userData.set(1.6); sc.add(G.rot);
  },
  update(G, S, K) {
    const g = S.g * 1e-3, u = clamp(S.x / g, 0, 1), za = 0.085 * u * (0.6 + S.g);          // entrefer grossi : plus large quand la garniture est usée
    G.arm.position.z = za; G.spr.forEach(m => { m.scale.z = 0.36 + za; });
    G.disc.position.z = 0.25 - (1 - u) * 0.05; G.shaft.rotation.z = S.ang || 0;
    const lam = clamp((S.lam || 0) / 1.2, 0, 1); G.fluxM.opacity = S.show.flux ? 0.9 * Math.sqrt(lam) : 0; G.flux.visible = S.show.flux && lam > 0.003; G.coil.emissiveIntensity = 0.5 * clamp((S.i || 0) / 0.5, 0, 1);
    G.lin.emissiveIntensity = K.slip ? clamp((S.cap || 0) * Math.abs(S.om) / 120, 0.15, 1) : 0;
    const f = S.show.f, Lm = clamp((S.Fm || 0) / 600, 0, 1) * 0.6, Ls = clamp((S.Fsv || 0) / 600, 0, 1) * 0.6;
    G.fm.forEach(([A, x, y]) => { if (f && Lm > 0.02) l3Aim(A, x, y, za + 0.05, x, y, za + 0.05 - Lm); else A.visible = false; });
    G.fs.forEach(([A, x, y]) => { if (f && Ls > 0.02) l3Aim(A, x, y, za + 0.05, x, y, za + 0.05 + Ls); else A.visible = false; });
    G.rot.visible = Math.abs(S.om) > 0.5; G.rot.scale.y = S.om < 0 ? -1 : 1;
  },
  noms(S, K) {
    const q = S.cut === 'quart', za = G => G.arm.position.z;
    return q ? [['Corps de l’électroaimant (fer)', V3(0, 0.93, -0.5)], ['Bobine', V3(0.66, 0, -0.23)], ['Ressort', V3(0, 0.4, -0.2)], [K.rel ? 'Entrefer fermé : armature collée' : 'Entrefer (grossi)', V3(0.91, 0, 0.02)],
      ['Armature mobile', V3(0, 0.75, 0.09)], ['Disque de friction et garnitures', V3(0.7, 0, 0.25)], ['Contre-plaque fixe', V3(0, 0.8, 0.36)], ['Moyeu cannelé', V3(0.33, 0, 0.42)], ['Arbre du moteur', V3(0, 0.2, 0.8)]]
      : [['Corps de l’électroaimant (fer)', V3(-0.7, 0.7, -0.3)], ['Armature mobile', V3(-0.71, 0.71, 0.08)], ['Contre-plaque fixe', V3(-0.6, 0.6, 0.4)], ['Disque de friction', V3(-0.3, -0.25, 0.3)], ['Arbre du moteur', V3(0, 0.2, 0.8)]];
  },
};

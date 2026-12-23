// ----- Codeur optique : modèle 3D (rayon du disque = 1, axe z) -----
// La lampe est du côté de l'observateur, les cellules derrière le disque de verre : on voit la lumière arriver sur la piste, passer entre deux traits de
// chrome et allumer (ou non) la cellule. Fourche d'aluminium fixe : plaque arrière avec le roulement de l'arbre et la carte des cellules, potence, lampe.
// Pistes : les mêmes que le schéma, redessinées quand N ou le code change. Les cellules A et B sont écartées d'un pas et quart (même signal qu'un quart de pas,
// et chacune a sa place, comme sur un vrai réticule) ; d'un quart de pas seulement quand les traits sont trop peu nombreux.
PHYS_LABS.codeur.m3 = {
  R: 1.5, tgt: [0.03, 0.14, -0.15], view: '2', dir: { non: [2.35, 0.6, 2.3] },
  build(G) {
    const sc = G.sc, mm = 20, V = (nom, o) => l3Vrai(nom, Object.assign({ mm }, o)), acier = V('acier_rectifie'), alu = V('anodise'), vis = V('acier_brunit'), noir = V('plastique');
    // Plaque arrière, pied, roulement
    const pl = pmRR(new THREE.Shape(), -0.42, -1.2, 0.84, 2.62, 0.1); l3Holes(pl, [[0, 0, 0.3]]); l3Mesh(l3Extr(pl, -0.8, -0.68, 40, 1, 0.012), alu, sc); l3Mesh(l3Bloc(1.3, 0.12, 0.9, 0.014), alu, sc, 0, -1.2, -0.5); l3Semis(l3Vis(0.045).rotateX(-Math.PI / 2), vis, sc, [[-0.53, -1.14, -0.2], [0.53, -1.14, -0.2]]);
    l3Mesh(l3Ring(0.3, 0.42, -0.8, -0.46, 64, 0.012), alu, sc); l3Mesh(l3Ring(0.24, 0.3, -0.7, -0.47, 56, 0.006), acier, sc); l3Mesh(l3Ring(0.21, 0.243, -0.69, -0.485, 56, 0.004), noir, sc);
    // Disque : verre, tranche plus verte, chrome ; moyeu, bague vissée, arbre et son repère
    const rot = G.rot = new THREE.Group(); sc.add(rot);
    l3Mesh(l3Cyl(1, -0.018, 0.018, 128, 0.004), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0, reflectivity: 0.6, depthWrite: false }), rot).renderOrder = 2;
    l3Mesh(l3Ring(0.994, 1.004, -0.018, 0.018, 128, 0.002), new THREE.MeshStandardMaterial({ color: pmLin('#6FA79B'), transparent: true, opacity: 0.6, roughness: 0.15 }), rot).renderOrder = 3;
    const cv = G.cv = document.createElement('canvas'); cv.width = cv.height = 2048; G.tex = new THREE.CanvasTexture(cv); G.tex.encoding = THREE.sRGBEncoding; G.tex.anisotropy = 8;
    { const m = new THREE.MeshStandardMaterial({ map: G.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.85, roughness: 0.22 }); m.userData.envL = 1; l3Mesh(new THREE.CircleGeometry(1, 128), m, rot, 0, 0, 0.0195); }
    l3Mesh(l3Lathe([[0.1, -0.46], [0.18, -0.46], [0.18, -0.12], [0.25, -0.12], [0.25, -0.02], [0.1, -0.02]], 64, 0.008), alu, rot); l3Mesh(l3Ring(0.1, 0.23, 0.02, 0.075, 64, 0.008), alu, rot); l3Semis(l3Vis(0.026), vis, rot, l3Cercle(4, 0.17, 0.073, 0.6));
    l3Mesh(l3Cyl(0.1, -1.25, 0.2, 48, 0.01), acier, rot); l3Mesh(new THREE.BoxGeometry(0.02, 0.085, 0.006), l3Plain('#14171A'), rot, 0, 0.05, 0.2);
    // Carte des cellules, devant la plaque ; circuits, connecteur, résistances
    l3Mesh(l3Bloc(0.66, 0.98, 0.04, 0.006), V('pcb'), sc, 0, 0.88, -0.56); [[-0.27, 0.45], [0.27, 0.45], [-0.27, 1.31], [0.27, 1.31]].forEach(([x, y]) => { l3Mesh(l3Vis(0.03), vis, sc, x, y, -0.54); l3Mesh(l3Cyl(0.035, -0.68, -0.58, 20), V('laiton'), sc, x, y, 0); });
    { const L = [], q = [[-0.24, 0.6], [-0.24, 0.66], [0.24, 0.95], [0.24, 1.01], [0.24, 1.07]]; q.forEach(([x, y]) => L.push(l3Bloc(0.055, 0.026, 0.02, 0.003).translate(x, y, -0.53))); l3Mesh(l3Fond(L), V('puce', { c: '#C9BFA8' }), sc); } l3Mesh(l3Bloc(0.13, 0.13, 0.03, 0.005), V('puce'), sc, 0.21, 0.72, -0.525); l3Mesh(l3Bloc(0.24, 0.07, 0.09, 0.008), V('plastique', { c: '#E6E3DA' }), sc, 0, 1.31, -0.5);
    // Potence et lampe : capot noir, lentille
    l3Mesh(l3Bloc(0.42, 0.09, 1.32, 0.012), alu, sc, 0, 1.46, -0.14); l3Semis(l3Vis(0.036).rotateX(-Math.PI / 2), vis, sc, [[-0.12, 1.5, -0.7], [0.12, 1.5, -0.7], [-0.12, 1.5, 0.42], [0.12, 1.5, 0.42]]);
    G.lampe = l3Mesh(l3Bloc(0.3, 1, 0.13, 0.016), noir, sc, 0, 0.9, 0.43); G.lent = l3Mesh(l3Bloc(0.2, 1, 0.03, 0.01), new THREE.MeshStandardMaterial({ color: pmLin('#FFE7A8'), emissive: pmLin('#F2B807'), emissiveIntensity: 0.9, roughness: 0.2 }), sc, 0, 0.9, 0.352);
    G.sheet = l3Mesh(new THREE.BoxGeometry(1, 1, 0.31), new THREE.MeshBasicMaterial({ color: 0xffbf1f, transparent: true, opacity: 0.36, depthWrite: false }), sc, 0, 0.9, 0.18); G.sheet.renderOrder = 4;
    // Cellules : puce de silicium dans son cadre doré ; faisceau du disque à la cellule
    const cg = l3Bloc(1, 1, 0.022, 0.004), fg = l3Bloc(1.28, 1.2, 0.02, 0.004), bg = new THREE.BoxGeometry(1, 1, 0.49), cadre = [PM_COL.U, PM_COL.V, '#B79243'].map(c => l3Plain(c, { metalness: 0.4, roughness: 0.4 }));
    G.cells = [...Array(8)].map((_, i) => { const m = new THREE.MeshStandardMaterial({ color: pmLin('#1B2A3D'), emissive: pmLin('#FFC933'), emissiveIntensity: 0, roughness: 0.25, metalness: 0.2 });
      const g = new THREE.Group(); sc.add(g); l3Mesh(fg, cadre[Math.min(i, 2)], g, 0, 0, -0.53); l3Mesh(cg, m, g, 0, 0, -0.518);
      const b = l3Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffbf1f, transparent: true, opacity: 0, depthWrite: false }), g, 0, 0, -0.262); b.renderOrder = 1; return { g, b, m }; });
    G.key = '';
  },
  update(G, S, K) {
    const key = S.N + S.mode, abs = S.mode !== 'inc', p = 2 * Math.PI / S.N, ex = S.N >= 16 ? 1 : 0;
    if (key !== G.key) {   // pistes : chrome opaque sur verre, comme le schéma (angle 0 du disque)
      G.key = key; const x = G.cv.getContext('2d'), c = 1024, R = 1019; x.clearRect(0, 0, 2048, 2048); x.fillStyle = '#5A626B';
      const ring = (r1, r2, a1, a2) => { x.beginPath(); x.arc(c, c, r2 * R, -a1, -a2, true); x.arc(c, c, r1 * R, -a2, -a1, false); x.closePath(); x.fill(); };
      for (let k = 0; k < S.N; k++) ring(0.86, 0.975, (k + 0.25) * p, (k + 0.75) * p);
      if (!abs) ring(0.74, 0.82, -0.05, 0.05);
      else { const n = 1 << CD.nb, q = 2 * Math.PI / n;
        for (let j = 0; j < CD.nb; j++) { const r2 = 0.82 - (CD.nb - 1 - j) * 0.085, r1 = r2 - 0.07; let s0 = -1;
          for (let s = 0; s <= n; s++) { const co = S.mode === 'gray' ? s ^ (s >> 1) : s, on = s < n && !(co >> j & 1); if (on && s0 < 0) s0 = s; if (!on && s0 >= 0) { ring(r1, r2, s0 * q, s * q); s0 = -1; } } } }
      G.tex.needsUpdate = true;
      const y0 = abs ? 0.33 : 0.84, y1 = 1.0; G.lampe.scale.y = 1.4 - y0 + 0.03; G.lampe.position.y = (1.4 + y0 - 0.03) / 2; G.lent.scale.y = G.sheet.scale.y = y1 - y0; G.lent.position.y = G.sheet.position.y = (y0 + y1) / 2;
      G.larg = clamp((ex + 0.75) * p * 0.918, 0.14, 0.5); G.sheet.scale.x = G.larg; G.lampe.scale.x = Math.max(1, (G.larg + 0.08) / 0.3); G.lent.scale.x = Math.max(0.7, G.larg / 0.2); G.lampe.position.x = G.lent.position.x = G.sheet.position.x = ex * p * 0.459;      // au milieu de A et B
    }
    G.rot.rotation.z = S.th; G.sheet.visible = !!S.show.lum;
    G.cells.forEach((o, i) => {
      let r, a, v, on = true, w = clamp(p * 0.36, 0.03, 0.16);
      if (i < 2) { r = 0.918; a = CD.aA + (i ? -1 : 1) * p / 8; v = (1 + Math.cos(K.ph + (i ? -1 : 1) * S.N * p / 8)) / 2; a -= i ? ex * p : 0; }      // un pas entier de plus : même signal
      else { const j = i - 2; on = abs; r = 0.82 - (CD.nb - 1 - j) * 0.085 - 0.035; a = CD.aA + (j - 2.5) * 0.5 * DEG; v = K.ab.w >> j & 1; w = 0.07; }
      o.g.visible = on; if (!on) return;
      const px = r * Math.cos(a), py = r * Math.sin(a), h = i < 2 ? 0.1 : 0.05;
      o.g.position.set(px, py, 0); o.g.rotation.z = a - Math.PI / 2; o.g.scale.set(w, h, 1); o.b.visible = !!S.show.lum && v > 0.03; o.m.emissiveIntensity = S.show.lum ? 1.5 * v : 0; o.b.material.opacity = 0.6 * v;
    });
  },
  noms(S, K, G) {
    const abs = S.mode !== 'inc', c = G.cells, N = [['Lampe et sa lentille', V3(0.12, abs ? 0.6 : 0.98, 0.5)], ['Disque de verre gravé', V3(-0.72, -0.6, 0.02)], ['Trait de chrome : il cache la lumière', V3(-0.918 * Math.cos(0.5), 0.918 * Math.sin(0.5), 0.02)],
      ['Cellules A et B', V3(c[1].g.position.x, c[1].g.position.y, -0.5)], ['Carte de lecture', V3(0.3, 0.55, -0.54)], ['Arbre du moteur', V3(0.05, -0.05, 0.2)]];
    if (abs) N.push(['Six pistes du code : un mot de 6 bits', V3(-0.4, 0.45, 0.02)]);
    return N;
  },
};

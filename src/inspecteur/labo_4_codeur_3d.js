// ----- Codeur optique : modèle 3D (rayon du disque = 1, axe z) -----
// Diode derrière le disque, disque de verre gradué (les mêmes pistes que le schéma, redessinées quand N ou le code change), tête de lecture
// devant : un faisceau par cellule, visible quand la piste laisse passer la lumière.
PHYS_LABS.codeur.m3 = {
  R: 1.25, tgt: [0, 0.12, 0], view: '2', dir: { non: [2.5, 0.8, 2.3] },
  build(G) {
    const sc = G.sc, steel = { metalness: 0.75, roughness: 0.32 };
    const rot = G.rot = new THREE.Group(); sc.add(rot);
    l3Mesh(l3Cyl(1, -0.015, 0.015, 96), new THREE.MeshPhysicalMaterial({ color: 0xbfdcf2, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, depthWrite: false }), rot).renderOrder = 2;
    const cv = G.cv = document.createElement('canvas'); cv.width = cv.height = 1024; G.tex = new THREE.CanvasTexture(cv); G.tex.encoding = THREE.sRGBEncoding; G.tex.anisotropy = 8;
    l3Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshStandardMaterial({ map: G.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.35 }), rot, 0, 0, 0.017);
    l3Mesh(l3Cyl(0.2, -0.12, 0.1, 40), l3Plain('#98A1AB', steel), rot); l3Mesh(l3Cyl(0.09, -1.0, 0.22, 28), l3Plain('#C9CED4', { metalness: 0.85, roughness: 0.28 }), rot);
    l3Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.012), l3Plain('#14171A'), rot, 0, 0.1, 0.105);
    // Diode et sa lentille, derrière ; nappe de lumière jusqu'au disque
    l3Mesh(new THREE.BoxGeometry(0.5, 1.05, 0.04), l3Plain('#1F5A3A', { roughness: 0.7 }), sc, 0, 0.6, -0.62);
    l3Mesh(new THREE.BoxGeometry(0.2, 0.86, 0.12), l3Plain('#E9EBEE', { roughness: 0.35 }), sc, 0, 0.61, -0.54);
    G.sheet = l3Mesh(new THREE.BoxGeometry(0.16, 0.84, 0.46), new THREE.MeshBasicMaterial({ color: 0xf2b807, transparent: true, opacity: 0.16, depthWrite: false }), sc, 0, 0.61, -0.25); G.sheet.renderOrder = 3;
    // Tête de lecture : carte et cellules ; faisceaux du disque aux cellules
    l3Mesh(new THREE.BoxGeometry(0.5, 1.05, 0.04), l3Plain('#1F5A3A', { roughness: 0.7 }), sc, 0, 0.6, 0.52);
    l3Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.06), l3Plain('#23272D', { roughness: 0.5 }), sc, 0, 0.25, 0.56);
    const cg = new THREE.BoxGeometry(0.06, 0.06, 0.035), bg = new THREE.CylinderGeometry(0.022, 0.022, 0.46, 10); bg.rotateX(Math.PI / 2);
    G.cells = [...Array(8)].map((_, i) => {
      const col = i === 0 ? PM_COL.U : i === 1 ? PM_COL.V : '#F2B807', m = new THREE.MeshStandardMaterial({ color: pmLin('#3A414A'), emissive: pmLin('#F2B807'), emissiveIntensity: 0, roughness: 0.4 });
      const c = l3Mesh(cg, m, sc, 0, 0, 0.485), ring = l3Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 20), l3Glow(col, 0.5), sc, 0, 0, 0.545);
      const b = l3Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xf2b807, transparent: true, opacity: 0, depthWrite: false }), sc, 0, 0, 0.25); b.renderOrder = 4;
      return { c, ring, b, m };
    });
    G.key = '';
  },
  update(G, S, K) {
    const key = S.N + S.mode, abs = S.mode !== 'inc', p = 2 * Math.PI / S.N;
    if (key !== G.key) {   // pistes : chrome opaque sur verre, comme le schéma (angle 0 du disque)
      G.key = key; const x = G.cv.getContext('2d'), c = 512, R = 508; x.clearRect(0, 0, 1024, 1024); x.fillStyle = '#3A414A';
      const ring = (r1, r2, a1, a2) => { x.beginPath(); x.arc(c, c, r2 * R, -a1, -a2, true); x.arc(c, c, r1 * R, -a2, -a1, false); x.closePath(); x.fill(); };
      for (let k = 0; k < S.N; k++) ring(0.86, 0.975, (k + 0.25) * p, (k + 0.75) * p);
      if (!abs) ring(0.74, 0.82, -0.05, 0.05);
      else { const n = 1 << CD.nb, q = 2 * Math.PI / n;
        for (let j = 0; j < CD.nb; j++) { const r2 = 0.82 - (CD.nb - 1 - j) * 0.085, r1 = r2 - 0.07; let s0 = -1;
          for (let s = 0; s <= n; s++) { const co = S.mode === 'gray' ? s ^ (s >> 1) : s, on = s < n && !(co >> j & 1); if (on && s0 < 0) s0 = s; if (!on && s0 >= 0) { ring(r1, r2, s0 * q, s * q); s0 = -1; } } } }
      G.tex.needsUpdate = true;
    }
    G.rot.rotation.z = S.th; G.sheet.visible = !!S.show.lum;
    G.sheet.scale.y = abs ? 1 : 0.2; G.sheet.position.y = abs ? 0.61 : 0.92;
    G.cells.forEach((o, i) => {
      let r, a, v, on = true;
      if (i < 2) { r = 0.918; a = CD.aA + (i ? -1 : 1) * p / 8; v = (1 + Math.cos(K.ph + (i ? -1 : 1) * S.N * p / 8)) / 2; }
      else { const j = i - 2; on = abs; r = 0.82 - (CD.nb - 1 - j) * 0.085 - 0.035; a = CD.aA + (j - 2.5) * 0.5 * DEG; v = K.ab.w >> j & 1; }
      o.c.visible = o.ring.visible = on; o.b.visible = on && !!S.show.lum && v > 0.03; if (!on) return;
      const px = r * Math.cos(a) * (i < 2 ? 1 : 1) + (i < 2 ? 0 : 0), py = r * Math.sin(a);
      o.c.position.x = o.ring.position.x = o.b.position.x = i < 2 ? (i ? 0.07 : -0.07) : px; o.c.position.y = o.ring.position.y = o.b.position.y = py;
      o.m.emissiveIntensity = 1.4 * v; o.b.material.opacity = 0.6 * v;
    });
  },
  noms(S) {
    const abs = S.mode !== 'inc', N = [['Disque de verre gradué', V3(-0.75, -0.5, 0.02)], ['Diode : la lumière vient de derrière', V3(0.1, 0.3, -0.55)], ['Tête de lecture : une cellule par piste', V3(0.25, 0.95, 0.54)],
      ['Voies A et B (piste incrémentale)', V3(0.07, 0.918, 0.55)], ['Arbre du moteur', V3(0, -0.09, -0.7)]];
    if (abs) N.push(['Pistes du code absolu (6 bits)', V3(-0.4, 0.45, 0.02)]);
    return N;
  },
};

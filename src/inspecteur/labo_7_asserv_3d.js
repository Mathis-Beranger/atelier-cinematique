// ----- Asservissement d'un axe : modèle 3D de l'articulation (axe z vers l'observateur, le bras balaie le plan x-y) -----
// De l'arrière vers l'avant : codeur et servomoteur (fixes, sur leur équerre), plateau du moteur (liseré orange : ce que mesure le codeur), réducteur montré par sa
// seule pièce souple, une cloche d'acier mince à génératrices gravées qui se tord comme un ressort, bride du bras (liseré bleu), bras et sa charge.
// Une tige rigide orange, vissée au plateau du moteur, court le long de la cloche jusqu'à la bride du bras : l'écart entre sa pointe et l'index bleu, lu sur une
// petite graduation, c'est ce que le codeur ne voit pas. Avec « Écarts grossis × 20 », moteur et bras s'écartent de la consigne vingt fois plus qu'en vrai, comme
// sur le schéma, et la torsion de la cloche est grossie 400 fois (les deux sont écrits à l'écran).
const AS3 = { r: 0.4, z0: -0.72, z1: -0.12, ng: 24, nz: 14, ref: -0.62 };
PHYS_LABS.asserv.m3 = {
  R: 1.82, tgt: [0.05, 0.84, -0.45], view: '2', dir: { non: [2.0, 0.72, 2.5] },
  build(G) {
    const sc = G.sc, mm = 70, V = (nom, o) => l3Vrai(nom, Object.assign({ mm }, o)), acier = V('acier'), alu = V('anodise'), vis = V('acier_brunit');
    // Moteur sur son équerre
    l3Servo(sc, -0.98, 0.52, 1.15, mm); const eq = pmRR(new THREE.Shape(), -0.72, -0.95, 1.44, 1.62, 0.1); l3Holes(eq, [[0, 0, 0.43]]);
    const pe = V('peinture', { c: '#9AA2AA' }); l3Mesh(l3Extr(eq, -0.98, -0.88, 24, 1, 0.012), pe, sc); l3Mesh(l3Bloc(1.44, 0.1, 1.1, 0.012), pe, sc, 0, -0.9, -1.42); l3Semis(l3Vis(0.045), vis, sc, l3Cercle(4, 0.624, -0.88, Math.PI / 4));
    { const n = new THREE.Shape(); n.moveTo(0, 0); n.lineTo(0.62, 0); n.lineTo(0, 0.62); n.closePath(); [-0.66, 0.58].forEach(x => { const m = l3Mesh(l3Extr(n, 0, 0.08, 4, 1, 0.01), pe, sc, x + 0.08, -0.86, -0.97); m.rotation.y = -Math.PI / 2; m.rotation.order = 'YXZ'; m.rotation.y = Math.PI / 2; m.position.x = x; }); }
    // Plateau du moteur et tige témoin rigide
    const mo = G.mot = new THREE.Group(); sc.add(mo); l3Mesh(l3Ring(0.1, 0.62, -0.84, AS3.z0 - 0.03, 96, 0.012), acier, mo); l3Lisere(0.585, AS3.z0 - 0.031, LB.in, mo, 0.02); l3Mesh(l3Cyl(0.44, AS3.z0 - 0.04, AS3.z0, 64), acier, mo); l3Semis(l3Vis(0.03), vis, mo, l3Cercle(12, 0.51, AS3.z0 - 0.032, 0.1));
    { const c = Math.cos(AS3.ref), s = Math.sin(AS3.ref), o = l3Plain(LB.in, { metalness: 0.15, roughness: 0.42 }); l3Mesh(l3Cyl(0.02, AS3.z0 - 0.03, 0.1, 16), acier, mo, 0.565 * c, 0.565 * s, 0); const t = l3Mesh(new THREE.ConeGeometry(0.03, 0.09, 20).rotateZ(Math.PI / 2), o, mo, 0.525 * c, 0.525 * s, 0.112); t.rotation.z = AS3.ref; l3Mesh(l3Cyl(0.036, 0.07, 0.135, 20), o, mo, 0.565 * c, 0.565 * s, 0); }
    // Cloche souple : paroi mince, génératrices gravées ; ses sommets sont tournés à chaque image de la torsion au point z
    G.cl = l3Mesh(l3Lathe([[AS3.r - 0.02, AS3.z0], [AS3.r, AS3.z0], [AS3.r, AS3.z1], [AS3.r - 0.02, AS3.z1]], 72, 0.002), V('acier_rectifie'), sc);
    { const n = AS3.ng, m = AS3.nz, g = new THREE.BufferGeometry(), ix = [], cl = new Float32Array(n * (m + 1) * 6), a = pmLin('#23272C'), i0 = pmLin(LB.in), i1 = pmLin(LB.out), c = new THREE.Color(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (m + 1) * 6), 3));
      for (let k = 0; k < n; k++) for (let j = 0; j <= m; j++) { const o = (k * (m + 1) + j) * 2; if (j < m) ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); c.copy(k % 6 ? a : i0); if (!(k % 6)) c.lerp(i1, j / m); for (let q = 0; q < 2; q++) c.toArray(cl, (o + q) * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setIndex(ix); G.gen = l3Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), sc); G.gen.frustumCulled = false; }
    // Bride du bras, graduation et index bleu ; bras allégé, charge de fonte
    const ar = G.arm = new THREE.Group(); sc.add(ar); l3Mesh(l3Ring(0.1, 0.52, AS3.z1, -0.02, 96, 0.012), acier, ar);
    const s = new THREE.Shape(), b0 = Math.asin(0.24 / 0.52); s.absarc(0, 0, 0.52, Math.PI / 2 + b0, Math.PI / 2 - b0 + 2 * Math.PI, false); s.lineTo(0.13, 1.9); s.absarc(0, 1.95, 0.13, 0, Math.PI, false); s.closePath(); { const t = new THREE.Path(); t.moveTo(-0.15, 0.72); t.lineTo(-0.075, 1.62); t.lineTo(0.075, 1.62); t.lineTo(0.15, 0.72); t.closePath(); s.holes.push(t); } l3Holes(s, [[0, 0, 0.12]]);
    l3Mesh(l3Extr(s, -0.02, 0.1, 80, 1, 0.012), alu, ar); l3Semis(l3Vis(0.036), vis, ar, l3Cercle(8, 0.36, 0.098, 0.2)); l3Lisere(0.25, 0.099, LB.out, ar, 0.014);
    { const q = [], bl = l3Plain('#1B1F24', { roughness: 0.6 }); for (let k = -6; k <= 6; k++) { const a = AS3.ref + k * 2 * DEG, g = new THREE.BoxGeometry(k % 3 ? 0.035 : 0.055, 0.004, 0.004); g.translate(k % 3 ? 0.485 : 0.475, 0, 0.1005); g.rotateZ(a); q.push(g); } l3Mesh(l3Fond(q), bl, ar); const g = l3Mesh(new THREE.ConeGeometry(0.03, 0.12, 20).rotateZ(-Math.PI / 2), l3Plain(LB.out, { metalness: 0.15, roughness: 0.42 }), ar, 0.44 * Math.cos(AS3.ref), 0.44 * Math.sin(AS3.ref), 0.108); g.rotation.z = AS3.ref; g.scale.z = 0.5; }
    G.load = new THREE.Group(); G.load.position.set(0, 1.95, 0.1); ar.add(G.load); l3Mesh(l3Lathe([[0, 0], [1, 0], [1, 0.8], [0.86, 0.8], [0.8, 0.62], [0.42, 0.62], [0.36, 1], [0, 1]], 64, 0.03), V('fonte', { c: '#4A5058' }), G.load);
    // Secteur gradué fixe (tous les 5°), consigne : silhouette fine derrière le bras
    { const p = new THREE.Shape(); p.absarc(0, 0, 2.42, Math.PI / 2 - 0.36, Math.PI / 2 + 0.36, false); p.absarc(0, 0, 2.27, Math.PI / 2 + 0.36, Math.PI / 2 - 0.36, true); p.closePath(); l3Mesh(l3Extr(p, -0.1, -0.06, 32, 1, 0.006), alu, sc); const q = []; for (let k = -4; k <= 4; k++) { const g = new THREE.BoxGeometry(k % 3 ? 0.06 : 0.1, 0.008, 0.004); g.translate(2.33, 0, -0.058); g.rotateZ(Math.PI / 2 + k * 5 * DEG); q.push(g); } l3Mesh(l3Fond(q), l3Plain('#1B1F24', { roughness: 0.6 }), sc); }
    G.ref = new THREE.Group(); sc.add(G.ref); l3Mesh(l3Extr(pmRR(new THREE.Shape(), -0.16, 0.3, 0.32, 1.98, 0.14), -0.05, -0.04, 12), new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: 0.3, depthWrite: false }), G.ref);
    // Couple du moteur, poussée sur le bras
    G.tq = pm3Curl(l3Glow(LB.f, 0.45), 0.72, 0.024); G.tq.position.z = -0.78; G.tq.rotation.z = Math.PI / 2; sc.add(G.tq);
    G.kick = pm3Arrow(l3Glow(LB.bad, 0.5), G, 0.03); sc.add(G.kick);
  },
  update(G, S, K, dt, C) {
    const g = S.show.x20 ? 20 : 1, a0 = -AS.A / 2, r = K.R.th, am = a0 + r + g * (S.tm - r), al = a0 + r + g * (S.tl - r), tw = clamp((S.tl - S.tm) * (g > 1 ? 400 : 1), -0.9, 0.9);
    G.ref.rotation.z = a0 + r; G.mot.rotation.z = am; G.arm.rotation.z = al;
    { const p = G.gen.geometry.attributes.position, A = p.array, R = AS3.r + 0.003, e = 0.007 / R; let i = 0;
      for (let k = 0; k < AS3.ng; k++) for (let j = 0; j <= AS3.nz; j++) { const u = j / AS3.nz, a = am + k * 2 * Math.PI / AS3.ng + tw * u, z = lerp(AS3.z0, AS3.z1, u); for (let q = -1; q < 2; q += 2) { A[i++] = R * Math.cos(a + q * e); A[i++] = R * Math.sin(a + q * e); A[i++] = z; } } p.needsUpdate = true; }
    const sl = 0.18 + 0.028 * S.m; G.load.scale.set(sl, sl, 0.12 + 0.03 * S.m); G.load.visible = S.m > 0.05; G.ref.children[0].material.color.set(C.dark ? '#FFFFFF' : '#14171A');
    const t = clamp(Math.abs(S.T) / AS.Tmax, 0, 1); G.tq.visible = t > 0.02; if (G.tq.visible) { G.tq.userData.set(0.3 + 2.4 * t); G.tq.scale.y = S.T < 0 ? -1 : 1; }
    if (S.kick > 0) { const x = -1.95 * Math.sin(al), y = 1.95 * Math.cos(al); l3Aim(G.kick, x + 0.8 * Math.cos(al), y + 0.8 * Math.sin(al), 0.15, x + 0.18 * Math.cos(al), y + 0.18 * Math.sin(al), 0.15); } else G.kick.visible = false;
  },
  noms(S, K, G) {
    const a = G.arm.rotation.z, m = G.mot.rotation.z, P = (r, t, z) => V3(-r * Math.sin(t), r * Math.cos(t), z), R = (r, t, z) => V3(r * Math.cos(t), r * Math.sin(t), z), x = S.show.x20;
    return [['Codeur : il mesure le moteur, pas le bras', V3(0.4, 0.2, -2.05)], ['Servomoteur', V3(0.5, 0.25, -1.5)], ['Tige rigide : l’angle du moteur', R(0.565, m + AS3.ref, -0.45)], [x ? 'Réducteur : il se tord (grossi 400 fois)' : 'Réducteur : il se tord comme un ressort', R(0.4, 0.15, -0.42)],
      ['Index bleu : l’angle du bras', R(0.46, a + AS3.ref, 0.12)], ['Bras', P(1.25, a - 0.09, 0.1)], ['Charge : ' + fr(S.m, 1) + ' kg', P(1.95, a, 0.2)], ['Consigne', P(2.24, G.ref.rotation.z, -0.04)]];
  },
};

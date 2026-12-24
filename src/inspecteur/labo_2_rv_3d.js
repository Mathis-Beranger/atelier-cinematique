// ----- Réducteur RV : modèle 3D (cotes en mm, celles du schéma et du modèle de l'écorché ; axe z, premier étage vers l'observateur) -----
// Boîtier et 40 broches fixes, deux disques cycloïdaux décalés d'un demi-tour (profil exact RV_PROF), trois vilebrequins portés par le
// porte-satellites (sortie), pignon d'entrée et trois roues du premier étage, forces des broches sur le disque avant.
// Matières (docs/INTERIEURS.md, organe reducteur_rv) : boîtier de fonte, broches, vilebrequins et aiguilles en acier rectifié, disques, roues et porte-satellites
// en acier usiné. Rôles : liseré et section orange (entrée et premier étage), bleus (disques et sortie).
PHYS_LABS.rv.m3 = {
  R: 84, tgt: [0, 0, 2], view: '3d', cut: 'non', cuts: [['non', 'Entier'], ['quart', 'Quart enlevé']], dir: { non: [1.3, 1.0, 3.4], quart: [2.3, 1.7, 3.0] },
  build(G) {
    const sc = G.sc, { Np, R, rp, e, rc } = RV, V = (nom, sec, c) => l3Vrai(nom, { mm: 1, sec, c }), peint = hex => l3Mat(hex, { metalness: 0.1, roughness: 0.45 }), or = peint(LB.in), bleu = peint(LB.out), rect = V('acier_rectifie', '#C9CED4');
    // Cercles et trous à nombre de côtés choisi (l3Disc et l3Holes prennent celui de toute la pièce) ; plein : contour percé ; lis : liseré peint posé sur z
    const tour = (x, y, r, n) => [...Array(n)].map((_, i) => new THREE.Vector2(x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI))), plein = (P, trous) => { const f = new THREE.Shape(P); f.holes = trous.map(q => new THREE.Path(q)); return f; };
    const lis = (r1, r2, z) => l3Ring(r1, r2, z, z + 0.08, 72, 0.02);
    // Boîtier : une gorge demi-ronde par broche, huit vis noyées dans leur lamage ; broches
    const al = [], c0 = Math.acos(((R + 1.2) ** 2 - R * R - 9.3) / (2 * R * 3.05)); for (let i = 0; i < Np; i++) for (let j = 0; j <= 6; j++) { const u = i * 2 * Math.PI / Np, f = u + lerp(-c0, c0, j / 6); al.push(new THREE.Vector2(R * Math.cos(u) + 3.05 * Math.cos(f), R * Math.sin(u) + 3.05 * Math.sin(f))); }
    const bv = l3Cercle(8, R + 11, 10.5, 0.39), corps = r => plein(tour(0, 0, R + 17, 160), [al, ...bv.map(q => tour(q[0], q[1], r, 24))]);
    l3Mesh(l3Fond([l3Usine(corps(2.2), -15, 10.5, 1), l3Usine(corps(3.9), 10.5, 15, 1, 1, 0.35)]), V('fonte', '#A3ABB4'), sc); l3Semis(l3Fond([l3Vis(3.4), l3Cyl(2.1, -24, 0, 16, 0.3)]), V('acier_brunit', '#3A414A'), sc, bv);
    const pg = l3Cyl(rp, -13, 13, 24, 0.35), broches = l3Cercle(Np, R, 0); l3Semis(pg, V('acier_rectifie', '#E9EBEE'), sc, broches.filter((_, i) => i !== RV.pin));
    l3Mesh(pg, l3Mat(LB.f, { metalness: 0.3, roughness: 0.4, emissive: pmLin(LB.f), emissiveIntensity: 0.35 }), sc, ...broches[RV.pin]);
    // Disques cycloïdaux ; liseré bleu qui suit les lobes du disque avant
    const P = RV_PROF.filter((_, i) => i % 2 === 0), bord = d => P.map(([x, y]) => { const k = 1 - d / Math.hypot(x, y); return new THREE.Vector2(k * x, k * y); });
    const dg = l3Usine(plein(bord(0), [tour(0, 0, 13, 48), ...l3Cercle(3, rc, 0).map(q => tour(q[0], q[1], 9.5, 40)), ...l3Cercle(3, 36, 0, Math.PI / 3).map(q => tour(q[0], q[1], 8.5, 40))]), -4.5, 4.5, 1, 1, 0.25);
    G.d1 = l3Mesh(dg, V('acier', LB.out, '#A6A9AC'), sc, 0, 0, 5.5); G.d2 = l3Mesh(dg, V('acier', '#8FB0D2', '#A6A9AC'), sc, 0, 0, -5.5); l3Mesh(l3Extr(plein(bord(0.9), [bord(2.5)]), 4.5, 4.58, 1), bleu, G.d1);
    // Porte-satellites (sortie) : flasque arrière et ses trois roulements, trois colonnes taraudées, repère ; il porte les trois vilebrequins
    const car = G.car = new THREE.Group(); sc.add(car); const mc = V('acier', '#98A1AB'), cr = l3Cercle(3, rc, 0), cols = l3Cercle(3, 36, 0, Math.PI / 3);
    l3Mesh(l3Usine(plein(tour(0, 0, 58, 128), [tour(0, 0, 9, 40), ...cr.map(q => tour(q[0], q[1], 9.5, 40))]), -24, -12.5, 1, 1, 0.5), mc, car); l3Mesh(lis(50, 51.6, -24.08), bleu, car);
    l3Mesh(l3Cyl(6.3, -12.5, 13, 40, 0.5), mc, car, cols[0][0], cols[0][1], 0); l3Semis(l3Lathe([[0, -12.5], [6.3, -12.5], [6.3, 13], [2.1, 13], [2.1, 5], [0, 3.8]], 40, 0.5), mc, car, cols.slice(1)); l3Semis(lis(4.4, 5.4, 13), bleu, car, cols);
    G.mark = l3Mesh(l3Bloc(2.4, 5, 1, 0.12), peint('#FFFFFF'), car, 36 * Math.cos(Math.PI / 3), 36 * Math.sin(Math.PI / 3), 13.4);
    l3Semis(l3Ring(8.2, 9.5, -23.6, -13, 40, 0.3), rect, car, cr);
    // Vilebrequins : arbre, deux excentriques opposés et leurs aiguilles, rouleaux du roulement arrière, roue du premier étage arrêtée par un anneau élastique
    const exc = s => { const f = new THREE.Shape(tour(s * e, 0, 8, 40)); f.holes.push(new THREE.Path(tour(0, 0, 4.2, 40))); return l3Usine(f, s > 0 ? 1 : -10, s > 0 ? 10 : -1, 1, 1, 0.3); };
    const ga = l3Lathe([[0, -23.4], [5.8, -23.4], [5.8, -13], [4.2, -12.6], [4.2, 24], [1.3, 24], [0.5, 23], [0, 22.7]], 40, 0.35), ge = l3Fond([exc(1), exc(-1)]), aig = l3Cyl(0.72, -4, 4, 8), rol = l3Cyl(1.15, -23, -13.6, 12, 0.2);
    const roue = l3Fond([l3Usine(l3Gear(RV.Zp, 13.8, 16, 0, [[0, 0, 4.2]]), 16, 22, 16, 1, 0.22), l3Ring(4.2, 7.4, 22, 23, 40, 0.25)]), mv = V('acier_rectifie', '#59606A'), mx = V('acier_rectifie', LB.in), mr = V('acier', '#F29A60'), mb = V('acier_brunit', '#3A414A');
    G.cr = []; G.pl = []; G.aig = [];
    cr.forEach(q => {
      const c = new THREE.Group(); c.position.set(q[0], q[1], 0); car.add(c); G.cr.push(c);
      l3Mesh(ga, mv, c); l3Mesh(ge, mx, c); l3Mesh(lis(5.4, 7.5, 10), or, c, e, 0, 0); l3Mesh(l3Bloc(4.2, 1.4, 0.8, 0.1), peint('#FFFFFF'), c, 5.45 + e, 0, 10.4); l3Semis(rol, rect, c, l3Cercle(13, 7, 0));
      [1, -1].forEach(s => { const n = new THREE.Group(); n.position.set(s * e, 0, s * 5.5); c.add(n); l3Semis(aig, rect, n, l3Cercle(28, 8.75, 0)); G.aig.push(n); });
      const w = l3Mesh(roue, mr, c); G.pl.push(w); l3Mesh(lis(10.4, 11.8, 22), or, w); l3Mesh(l3Ring(4.1, 5.5, 23, 23.7, 32, 0.15), mb, w);
    });
    // Entrée : pignon de 34 dents et son moyeu, sur l'arbre claveté du moteur
    G.pin = new THREE.Group(); sc.add(G.pin);
    l3Mesh(l3Fond([l3Usine(l3Gear(RV.Zs, 15.8, 18, 0, [[0, 0, 5]]), 16, 22, 20, 1, 0.22), l3Ring(5, 8.6, 22, 25.5, 48, 0.4)]), V('acier', LB.in), G.pin); l3Mesh(lis(11.6, 13.4, 22), or, G.pin);
    l3Mesh(l3Lathe([[0, 12], [5, 12], [5, 44], [1.4, 44], [0.55, 42.8], [0, 42.5]], 48, 0.4), rect, G.pin); l3Mesh(l3Extr(pmRR(new THREE.Shape(), -4.5, -1.2, 9, 2.4, 1.19), 0, 2.9, 8, 1, 0.15).applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1)), V('acier_sombre', '#59606A'), G.pin, 0, 3.6, 37);
    // Forces des broches sur le disque avant, lignes vers le point de roulement
    const fm = l3Glow(LB.f, 0.5); G.fa = []; for (let i = 0; i < Np; i++) { const a = pm3Arrow(fm, G, 0.75); sc.add(a); G.fa.push(a); }
    G.roll = l3Mesh(new THREE.SphereGeometry(2.2, 16, 12), fm, sc);
    G.ln = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(Np * 6), 3)), new THREE.LineBasicMaterial({ color: '#A87400', transparent: true, opacity: 0.8 })); G.ln.frustumCulled = false; sc.add(G.ln);
    G.aOut = pm3Curl(l3Glow(LB.out, 0.3), R + 22, 1.4); G.aOut.position.z = 15; G.aOut.rotation.z = 2.2; G.aOut.userData.set(0.32); sc.add(G.aOut);
    G.aIn = pm3Curl(l3Glow(LB.in, 0.35), 9, 0.9); G.aIn.position.z = 30; G.aIn.rotation.z = 0.5; G.aIn.userData.set(1.6); sc.add(G.aIn);
  },
  update(G, S, K) {
    const { Np, e } = RV, { al, tho, Fo } = K, k3 = 2 * Math.PI / 3, zf = 14.6;
    G.d1.position.x = e * Math.cos(al); G.d1.position.y = e * Math.sin(al); G.d1.rotation.z = tho;
    G.d2.position.x = -e * Math.cos(al); G.d2.position.y = -e * Math.sin(al); G.d2.rotation.z = tho - Math.PI / (Np - 1); G.d2.visible = !!S.show.d2;
    G.car.rotation.z = tho; G.pin.rotation.z = S.th; G.pin.visible = !!S.show.et1;
    G.cr.forEach((c, k) => { c.rotation.z = al - tho; const u = tho + k * k3; G.pl[k].rotation.z = u + Math.PI + (RV.Zs * (u - S.th) - Math.PI) / RV.Zp - 0.68 * 2 * Math.PI / RV.Zp - al; G.pl[k].visible = !!S.show.et1; });
    G.aig.forEach((n, k) => { n.rotation.z = 0.543 * (tho - al); n.visible = !(k % 2) || G.d2.visible; });      // aiguilles, dans le repère du vilebrequin : elles roulent entre l'excentrique (Ø 16) et le disque (Ø 19), 19 / 35 de leur écart d'angle
    const on = !!(S.show.f && Math.abs(S.T) > 1);
    if (on) {
      if (G._fAl !== al || G._fT !== S.T || !G._fOn) {
        G._fAl = al; G._fT = S.T;
        const Fref = RV.Ta / 2 / 0.6, P = G.ln.geometry.attributes.position.array; let n = 0;
        for (let i = 0; i < Np; i++) {
          const A = G.fa[i], F = Fo.F[i]; A.visible = F >= Fo.Fm * 0.05; if (!A.visible) continue;
          const bx = RV_BX[i], by = RV_BY[i], L = 30 * F / Fref + 4, U = Fo.U[i];
          l3Aim(A, bx - U[0] * L, by - U[1] * L, zf, bx + U[0] * 2.5, by + U[1] * 2.5, zf);
          P[n++] = bx; P[n++] = by; P[n++] = zf; P[n++] = Fo.P[0]; P[n++] = Fo.P[1]; P[n++] = zf;
        }
        G.ln.geometry.setDrawRange(0, n / 3); G.ln.geometry.attributes.position.needsUpdate = true; G.roll.position.set(Fo.P[0], Fo.P[1], zf);
      }
      G.ln.visible = G.roll.visible = true;
    } else if (G._fOn !== false) {
      for (let i = 0; i < Np; i++) G.fa[i].visible = false;
      G.ln.visible = G.roll.visible = false;
    }
    G._fOn = on;
    G.aIn.visible = !!S.n && !!S.show.et1; G.aOut.visible = !!S.n; G.aIn.scale.y = G.aOut.scale.y = S.n < 0 ? -1 : 1;
  },
  noms(S, K) {
    const t = K.tho, k3 = 2 * Math.PI / 3, ou = a0 => [0, 1, 2].map(k => t + a0 + k * k3).find(a => S.cut !== 'quart' || Math.min(Math.cos(a), Math.sin(a)) < -0.1) || t, P = (r, a, z, dx = 0) => V3(r * Math.cos(a) + dx, r * Math.sin(a), z);      // ou : des trois pièces semblables, une que la coupe a laissée
    const N = [['Boîtier fixe · 40 broches', V3(-74, -18, 15)], ['Disque cycloïdal · 39 lobes', P(50, 3.5, 10)],
      ['Vilebrequin et son excentrique', S.show.et1 ? P(RV.rc, ou(k3), 24) : P(RV.rc, ou(k3), 10, -8)], ['Colonne du porte-satellites (sortie ÷ 36,3)', P(36, ou(k3 / 2), 13)]];
    if (S.show.et1) N.push(['Pignon d’entrée · 34 dents', V3(0, -17, 22)], ['Roue de vilebrequin · 30 dents', P(RV.rc, ou(2 * k3), 22, 14)]);
    if (S.show.f && Math.abs(S.T) > 1) N.push(['Point de roulement', V3(K.Fo.P[0], K.Fo.P[1], 15)]);
    return N;
  },
};

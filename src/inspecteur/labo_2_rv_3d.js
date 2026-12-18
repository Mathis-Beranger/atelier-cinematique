// ----- Réducteur RV : modèle 3D (cotes en mm, celles du schéma et du modèle de l'écorché ; axe z, premier étage vers l'observateur) -----
// Boîtier et 40 broches fixes, deux disques cycloïdaux décalés d'un demi-tour (profil exact RV_PROF), trois vilebrequins portés par le
// porte-satellites (sortie), pignon d'entrée et trois roues du premier étage, forces des broches sur le disque avant.
PHYS_LABS.rv.m3 = {
  R: 84, tgt: [0, 0, 2], view: '3d', cut: 'non', cuts: [['non', 'Entier'], ['quart', 'Quart enlevé']], dir: { non: [1.3, 1.0, 3.4], quart: [2.3, 1.7, 3.0] },
  build(G) {
    const sc = G.sc, { Np, R, rp, e, rc } = RV, steel = { metalness: 0.75, roughness: 0.34 }, k3 = 2 * Math.PI / 3;
    // Boîtier et broches
    l3Mesh(l3Extr(l3Disc(R + 17, [[0, 0, R + 1.2]].concat([...Array(8)].map((_, k) => [(R + 11) * Math.cos(k * Math.PI / 4 + 0.39), (R + 11) * Math.sin(k * Math.PI / 4 + 0.39), 2.2]))), -15, 15, 96), l3Mat('#B4BBC4', steel), sc);
    const pg = l3Cyl(rp, -13, 13, 20), pm = l3Mat('#E9EBEE', { metalness: 0.9, roughness: 0.22 }), py = l3Mat(LB.f, { metalness: 0.3, roughness: 0.4, emissive: pmLin(LB.f), emissiveIntensity: 0.35 });
    for (let i = 0; i < Np; i++) l3Mesh(pg, i === RV.pin ? py : pm, sc, R * Math.cos(i * 2 * Math.PI / Np), R * Math.sin(i * 2 * Math.PI / Np), 0);
    // Disques cycloïdaux
    const prof = new THREE.Shape(RV_PROF.filter((_, i) => i % 2 === 0).map(q => new THREE.Vector2(q[0], q[1])));
    const hole = (x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, 2 * Math.PI, true); prof.holes.push(h); };
    hole(0, 0, 13); for (let k = 0; k < 3; k++) { hole(rc * Math.cos(k * k3), rc * Math.sin(k * k3), 9.5); hole(36 * Math.cos(k * k3 + Math.PI / 3), 36 * Math.sin(k * k3 + Math.PI / 3), 8.5); }
    const dg = l3Extr(prof, -4.5, 4.5, 20);
    G.d1 = l3Mesh(dg, l3Mat(LB.out, { metalness: 0.45, roughness: 0.4 }), sc, 0, 0, 5.5); G.d2 = l3Mesh(dg, l3Mat('#8FB0D2', { metalness: 0.45, roughness: 0.4 }), sc, 0, 0, -5.5);
    // Porte-satellites (sortie) : flasque arrière, trois colonnes, repère ; il porte les trois vilebrequins
    const car = G.car = new THREE.Group(); sc.add(car); const mc = l3Mat('#98A1AB', steel);
    l3Mesh(l3Extr(l3Disc(58, [[0, 0, 9]]), -24, -12.5, 64), mc, car);
    for (let k = 0; k < 3; k++) l3Mesh(l3Cyl(6.3, -12.5, 13, 28), mc, car, 36 * Math.cos(k * k3 + Math.PI / 3), 36 * Math.sin(k * k3 + Math.PI / 3), 0);
    G.mark = l3Mesh(new THREE.BoxGeometry(2.4, 5, 1), l3Plain('#FFFFFF'), car, 36 * Math.cos(Math.PI / 3), 36 * Math.sin(Math.PI / 3), 13.4);
    const mi = l3Mat(LB.in, { metalness: 0.4, roughness: 0.45 }), mp = l3Mat('#F29A60', { metalness: 0.4, roughness: 0.45 }), ms = l3Mat('#59606A', steel);
    G.cr = []; G.pl = [];
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Group(); c.position.set(rc * Math.cos(k * k3), rc * Math.sin(k * k3), 0); car.add(c); G.cr.push(c);
      l3Mesh(l3Cyl(4.2, -24, 24, 24), ms, c); l3Mesh(l3Cyl(8, 1, 10, 32), mi, c, e, 0, 0); l3Mesh(l3Cyl(8, -10, -1, 32), mi, c, -e, 0, 0);
      l3Mesh(new THREE.BoxGeometry(7, 1.4, 0.8), l3Plain('#FFFFFF'), c, 4.4 + e, 0, 10.4);
      G.pl.push(l3Mesh(l3Extr(l3Gear(RV.Zp, 13.8, 16, 0, [[0, 0, 4.2]]), 16, 22, 12), mp, c));
    }
    // Entrée : pignon de 34 dents sur l'arbre du moteur
    G.pin = new THREE.Group(); sc.add(G.pin);
    l3Mesh(l3Extr(l3Gear(RV.Zs, 15.8, 18, 0), 16, 22, 12), mi, G.pin); l3Mesh(l3Cyl(5, 12, 44, 28), l3Mat('#C9CED4', { metalness: 0.85, roughness: 0.28 }), G.pin);
    l3Mesh(new THREE.BoxGeometry(1.6, 4.5, 6), ms, G.pin, 0, 5.4, 38);
    // Forces des broches sur le disque avant, lignes vers le point de roulement
    const fm = l3Glow(LB.f, 0.5); G.fa = []; for (let i = 0; i < Np; i++) { const a = pm3Arrow(fm, G, 0.75); sc.add(a); G.fa.push(a); }
    G.roll = l3Mesh(new THREE.SphereGeometry(2.2, 16, 12), fm, sc);
    G.ln = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(Np * 6), 3)), new THREE.LineBasicMaterial({ color: LB.f, transparent: true, opacity: 0.55 })); G.ln.frustumCulled = false; sc.add(G.ln);
    G.aOut = pm3Curl(l3Glow(LB.out, 0.3), R + 22, 1.4); G.aOut.position.z = 15; G.aOut.rotation.z = 2.2; G.aOut.userData.set(0.32); sc.add(G.aOut);
    G.aIn = pm3Curl(l3Glow('#FFFFFF', 0.35), 9, 0.9); G.aIn.position.z = 30; G.aIn.rotation.z = 0.5; G.aIn.userData.set(1.6); sc.add(G.aIn);
  },
  update(G, S, K) {
    const { Np, R, e, rc } = RV, { al, tho, Fo } = K, k3 = 2 * Math.PI / 3, zf = 14.6;
    G.d1.position.x = e * Math.cos(al); G.d1.position.y = e * Math.sin(al); G.d1.rotation.z = tho;
    G.d2.position.x = -e * Math.cos(al); G.d2.position.y = -e * Math.sin(al); G.d2.rotation.z = tho - Math.PI / (Np - 1); G.d2.visible = !!S.show.d2;
    G.car.rotation.z = tho; G.pin.rotation.z = S.th; G.pin.visible = !!S.show.et1;
    G.cr.forEach((c, k) => { c.rotation.z = al - tho; const u = tho + k * k3; G.pl[k].rotation.z = u + Math.PI + (RV.Zs * (u - S.th) - Math.PI) / RV.Zp - 0.68 * 2 * Math.PI / RV.Zp - al; G.pl[k].visible = !!S.show.et1; });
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
    const t = K.tho, N = [['Boîtier fixe · 40 broches', V3(-74, -18, 15)], ['Disque cycloïdal · 39 lobes', V3(50 * Math.cos(3.5), 50 * Math.sin(3.5), 10)],
      ['Vilebrequin et son excentrique', V3(RV.rc * Math.cos(t + 2.094) - 8, RV.rc * Math.sin(t + 2.094), 10)], ['Colonne du porte-satellites (sortie ÷ 36,3)', V3(36 * Math.cos(t + 1.047), 36 * Math.sin(t + 1.047), 13)]];
    if (S.show.et1) N.push(['Pignon d’entrée · 34 dents', V3(0, -17, 22)], ['Roue de vilebrequin · 30 dents', V3(RV.rc * Math.cos(t + 4.189) + 14, RV.rc * Math.sin(t + 4.189), 22)]);
    if (S.show.f && Math.abs(S.T) > 1) N.push(['Point de roulement', V3(K.Fo.P[0], K.Fo.P[1], 15)]);
    return N;
  },
};

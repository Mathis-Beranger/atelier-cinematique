"""Delta à blocs moteur + réducteur ABB (étape 7, 2026-12-11) dans Chromium : bâti, capot, visserie, connecteurs (src/app/09_scene.js : deltaBati, buildDelta, piecesDelta).

Reconstruit le HTML, puis évalue des contrôles dans la page (outils/pilote_chromium.py).
Les tests sont sautés s'il n'y a pas de Playwright.

Ce qu'on vérifie :
  - le nombre de pièces de chaque fiche, au rayon de base par défaut (200) et aux deux bouts du curseur (120 et 300) : le modèle se reconstruit sans erreur ;
  - la pose des blocs : leur axe de sortie est l'axe du bras, la face de leur bride contre le moyeu (t = 20), leur moteur au-dessus du bras ; échelle min(1, Rb / 200) ;
  - les places : les douze vis du capot sont à 8 mm de sa paroi, à égale distance les unes des autres et à trois fois la même place quand on tourne de 120° ;
    six vis par bras, sur le cercle des taraudages de la bride de sortie ;
    les vis M12 sont dans la patte, à travers les platines ;
  - les connecteurs R3.MPi / R3.FBi : chaque prise est posée sur la platine de son embase, au dos du bloc ; le câble de puissance part du manchon de sa prise et finit
    dans le boîtier de jonction, celui du codeur le rejoint ;
  - les bras sont en tissu de carbone (matière « carbonTissu », texture dessinée à l'exécution, sans couture : sa période de quatre mèches divise la tuile) ;
  - le balayage, au pas de 5° sur tout l'intervalle des articulations (θ de −40° à 95°, postures que DELTA.poseErr accepte) : les surfaces des pièces fixes (bloc, capot,
    plancher et sièges, visserie, connecteurs, câbles) sont échantillonnées tous les 4 mm, et chaque point des tiges, rotules, ressorts, bras et barres reste à 10 mm au moins
    de chacune (5 mm à la bride de sortie du bloc, qui tourne avec le bras : jeu de construction) ;
  - le portique (DELTA_SITE.boxes) reste à 10 mm au moins du capot, des blocs, des connecteurs et des câbles des moteurs ;
  - sous le capot, les blocs, les prises, les câbles et le boîtier de jonction ne touchent pas sa paroi ; dans l'épaisseur du plancher, les blocs passent dans ses trous.
"""
import json, math, os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))          # outils/ : pilote_chromium
from pilote_chromium import ScenePage  # noqa: E402

DELTA_MARGE_CARTER = -2
FICHES = ['delta_vis_capot', 'delta_joint_vis_capot', 'delta_joint_creux', 'delta_vis_bras', 'delta_cache_vk', 'delta_platine_cadre', 'delta_vis_m12',
          'delta_prise_puissance', 'delta_prise_codeur', 'delta_trappe', 'delta_anneau', 'delta_panneau', 'delta_moyeu', 'delta_bras', 'delta_coude',
          'tige_carbone', 'delta_chape', 'delta_bague', 'rotule', 'ressort_traction']

# Outils communs : nuage de points des surfaces fixes (repère du robot), rangé dans une grille de cases de 32 mm
OUTILS = """
  const R = ROBOTS.find(r => r.id === 'delta'), body = R.body, root = body.root, V = (x, y, z) => new THREE.Vector3(x, y, z);
  root.updateMatrixWorld(true);
  const D = deltaBati(DELTA.Rb, DELTA.joints[0].min);
  const ancetre = (o, f) => { for (let a = o; a; a = a.parent) if (f(a)) return a; return null; };
  const mobile = o => !!ancetre(o, a => body.swings.includes(a) || a === body.plat) || !!ancetre(o, a => body.rods.includes(a) || ['tige_carbone', 'ressort_traction', 'rotule', 'ventouse', 'delta_tuyau_vide'].includes(a.userData.fi));
  const visible = o => { for (let a = o; a && a !== root; a = a.parent) if (!a.visible && !a.userData.blocDelta) return !!ancetre(o, b => b.userData.blocDelta); return true; };
  // aides de lecture (rapporteur, axes et segments du mode Schéma, voiles) : matière de base (non éclairée) ; pas des pièces de la machine
  const aide = o => o.material.type === 'MeshBasicMaterial';
  const famille = o => {
    if (ancetre(o, a => a.userData.blocDelta)) return 'bloc';
    if (o.material === T.M.cable) return o.geometry.parameters && o.geometry.parameters.radius === 9 ? 'cable_baie' : 'cables';
    const f = (ancetre(o, a => a.userData.fi) || { userData: {} }).userData.fi;
    if (/^delta_(capot|trappe|anneau|panneau)$/.test(f)) return 'capot';
    if (f === 'delta_carter') return 'plancher';
    if (/^delta_(vis_capot|joint_vis_capot|joint_creux)$/.test(f)) return 'visserie_capot';
    if (/^delta_prise/.test(f)) return 'connecteurs';
    if (/^delta_(platine_cadre|vis_m12)$/.test(f)) return 'fixation';
    if (f === 'boitier_jonction' || f === 'carte_mesure' || f === 'presse_etoupe') return 'interieur';      // presse-étoupe : ceux du boîtier, sous le capot
    return 'autre';
  };
  const FAMS = ['bloc', 'bride', 'cables', 'cable_baie', 'capot', 'plancher', 'oreilles', 'visserie_capot', 'connecteurs', 'fixation', 'interieur', 'autre'];
  const ep = deltaEars(DELTA.Rb), epf = ep.flatMap(e => [e[0], e[1]]), er = ep[0][2];
  // famille d'un point : la bride de sortie d'un bloc (à moins de 45 mm de l'axe du bras, t < 20 + 30 k) tourne avec le bras ; la plaque d'origine (oreilles, DELTA_SITE.carter)
  // garde la marge de DELTA.paramErrors (margeCarter = −2 mm), le reste du plancher est nouveau
  const famPoint = o => { const fam = famille(o), F = FAMS.indexOf(fam);
    if (fam === 'plancher') { const Fo = FAMS.indexOf('oreilles'); return p => (p.z > 39 && p.z < 81 && polyDist(p.x, p.y, epf) - er < 1) ? Fo : F; }
    if (fam !== 'bloc') return () => F;
    const pv = body.pivs[ancetre(o, a => a.userData.blocDelta).userData.blocDelta - 1], Mi = new THREE.Matrix4().copy(pv.matrixWorld).invert(), l = V(0, 0, 0), Fb = FAMS.indexOf('bride');
    return p => { l.copy(p).applyMatrix4(Mi); return Math.hypot(l.x, l.z) < 45 && l.y < 20 + 30 * D.k ? Fb : F; }; };
  // sommets des triangles (dans la plage de dessin) et points de surface tous les pas mm : [x, y, z, famille]
  function nuage(pas, garder) {
    const P = [], a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), p = V(0, 0, 0);
    root.traverse(o => {
      if (!o.isMesh || o.isSprite || mobile(o) || !visible(o) || !o.geometry.attributes.position || aide(o)) return;
      const fam = famille(o); if (garder && !garder(fam, o)) return;
      const g = o.geometry, X = g.attributes.position.array, I = g.index ? g.index.array : null, m = o.matrixWorld, fp = famPoint(o);
      const n0 = g.drawRange.start, n1 = Math.min(g.drawRange.start + g.drawRange.count, I ? I.length : X.length / 3);
      for (let t = n0; t + 2 < n1; t += 3) {
        const ia = I ? I[t] : t, ib = I ? I[t + 1] : t + 1, ic = I ? I[t + 2] : t + 2;
        a.fromArray(X, 3 * ia).applyMatrix4(m); b.fromArray(X, 3 * ib).applyMatrix4(m); c.fromArray(X, 3 * ic).applyMatrix4(m);
        const n = pas ? Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / pas)) : 1;
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n; p.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v); P.push(p.x, p.y, p.z, fp(p)); }
      }
    });
    return P;
  }
  function grille(P, h) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < P.length; i += 4) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
    const nx = Math.floor((x1 - x0) / h) + 1, ny = Math.floor((y1 - y0) / h) + 1, nz = Math.floor((z1 - z0) / h) + 1, N = P.length / 4;
    const cle = i => Math.floor((P[4 * i] - x0) / h) + nx * (Math.floor((P[4 * i + 1] - y0) / h) + ny * Math.floor((P[4 * i + 2] - z0) / h));
    const deb = new Int32Array(nx * ny * nz + 1); for (let i = 0; i < N; i++) deb[cle(i) + 1]++;
    for (let k = 0; k < nx * ny * nz; k++) deb[k + 1] += deb[k];
    const pos = deb.slice(0, -1), Q = new Float32Array(P.length); for (let i = 0; i < N; i++) { const k = pos[cle(i)]++; for (let e = 0; e < 4; e++) Q[4 * k + e] = P[4 * i + e]; }
    // distance minimale de (x, y, z) aux points de chaque famille, dans un rayon de portee (au-delà : Infinity)
    const proche = (x, y, z, portee, out) => {
      const r = Math.ceil(portee / h), cx = Math.floor((x - x0) / h), cy = Math.floor((y - y0) / h), cz = Math.floor((z - z0) / h);
      if (cx < -r || cy < -r || cz < -r || cx >= nx + r || cy >= ny + r || cz >= nz + r) return false;
      let vu = false;
      for (let k = Math.max(0, cz - r); k <= Math.min(nz - 1, cz + r); k++) for (let j = Math.max(0, cy - r); j <= Math.min(ny - 1, cy + r); j++) for (let i = Math.max(0, cx - r); i <= Math.min(nx - 1, cx + r); i++) {
        const c = i + nx * (j + ny * k);
        for (let q = deb[c]; q < deb[c + 1]; q++) { const dx = Q[4 * q] - x, dy = Q[4 * q + 1] - y, dz = Q[4 * q + 2] - z, d = dx * dx + dy * dy + dz * dz, f = Q[4 * q + 3]; if (d < out[f]) { out[f] = d; vu = true; } }
      }
      return vu;
    };
    return { proche, boite: [x0, x1, y0, y1, z0, z1] };
  }
"""

CONTROLES = {
    # [nombre de groupes, nombre d'enfants, nombre de maillages] de chaque fiche, au rayon de base 200 puis 120 et 300 (modèle reconstruit), puis retour à 200 (200b) ; blocs posés
    'comptes': """(() => { selectRobot('delta');
        const R = ROBOTS.find(r => r.id === 'delta'), FI = %s, out = {}, rb0 = DELTA.Rb;
        const lire = () => { const c = {}; FI.forEach(f => c[f] = [0, 0, 0]);
          R.body.root.traverse(o => { const f = o.userData.fi; if (!FI.includes(f)) return;
            if (o.isMesh) { if (!(o.parent && o.parent.userData.fi === f)) c[f][0]++; c[f][1]++; c[f][2]++; return; }
            c[f][0]++; c[f][1] += o.children.length; o.traverse(m => { if (m.isMesh) c[f][2]++; }); });
          R.body.root.updateMatrixWorld(true); c.blocs = [];
          R.body.root.traverse(o => { if (!o.userData.blocDelta) return; const i = o.userData.blocDelta - 1, pv = R.body.pivs[i], M = new THREE.Matrix4().copy(pv.matrixWorld).invert().multiply(o.matrixWorld);
            const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); M.decompose(p, q, s);
            const ax = v => new THREE.Vector3(...v).applyQuaternion(q).toArray();
            let n = 0; o.traverse(m => { if (m.isMesh) n++; });
            c.blocs.push({ i, pos: p.toArray(), echelle: o.children[0].scale.x, z: ax([0, 0, 1]), x: ax([1, 0, 0]), maillages: n }); });
          return c; };
        for (const rb of [200, 120, 300, 200]) { DELTA.Rb = rb; rebuildBody(R); out[rb + (out[rb] ? 'b' : '')] = lire(); }
        DELTA.Rb = rb0; rebuildBody(R); return out; })()""" % json.dumps(FICHES),
    # places : repère du robot, au rayon de base 200
    'places': """(() => { selectRobot('delta');""" + OUTILS + """
        const S = DELTA_SITE, Cp = D.C.flatMap(p => p);
        const grp = f => { const L = []; root.traverse(o => { if (o.userData.fi === f && !o.isMesh) L.push(o); }); return L; };
        // Vis d'un lot fondu en un maillage : ses sommets, regroupés à moins de r les uns des autres dans le plan ; [x, y, z] au milieu de chacune (bras : [x, z, y] dans le repère du bras)
        const lots = (g, r, bras) => { const A = []; g.children[0].updateMatrixWorld(true); const X = g.children[0].geometry.attributes.position.array, m = bras ? g.children[0].matrix : g.children[0].matrixWorld, p = V(0, 0, 0);
          for (let i = 0; i < X.length; i += 3) { p.fromArray(X, i).applyMatrix4(m); if (bras) p.set(p.x, p.z, p.y); let a = A.find(b => Math.hypot(b[0] - p.x, b[1] - p.y) < r); if (!a) A.push(a = [p.x, p.y, 1e9, -1e9, 1e9, -1e9, 1e9, -1e9]);
            [p.x, p.y, p.z].forEach((c, e) => { a[2 + 2 * e] = Math.min(a[2 + 2 * e], c); a[3 + 2 * e] = Math.max(a[3 + 2 * e], c); }); }
          return A.map(a => [(a[2] + a[3]) / 2, (a[4] + a[5]) / 2, (a[6] + a[7]) / 2]); };
        const vc = lots(grp('delta_vis_capot')[0], 16);
        const d8 = vc.map(p => polyDist(p[0], p[1], Cp));
        const rot = vc.map(p => { const c = Math.cos(2 * Math.PI / 3), s = Math.sin(2 * Math.PI / 3), x = c * p[0] - s * p[1], y = s * p[0] + c * p[1];
          return Math.min(...vc.map(q => Math.hypot(q[0] - x, q[1] - y))); });
        const ppv = vc.map(p => Math.min(...vc.filter(q => q !== p).map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))));
        const m12 = lots(grp('delta_vis_m12')[0], 28), vb = grp('delta_vis_bras').map(g => lots(g, 10, true));
        const plat = []; root.traverse(o => { if (o.userData.fi === 'delta_platine_cadre' && o.isMesh) plat.push(new THREE.Box3().setFromObject(o)); });
        const tab = S.carter.tab, pat = [Math.min(...tab.map(c => c[0] - c[2])), Math.max(...tab.map(c => c[0] + c[2])), Math.min(...tab.map(c => c[1] - c[2])), Math.max(...tab.map(c => c[1] + c[2]))];
        return { vc, vb, d8, rot, ppv, tron: D.tron.length, za: D.za, m12, plat: plat.map(b => [b.min.toArray(), b.max.toArray()]), pat, poutre: S.boxes[3], carter: [S.carter.z0, S.carter.z1] };
    })()""",
    # connecteurs : prises dans le repère du pivot de leur bloc ; sommets du bloc sous chaque prise ; bouts des câbles ; matière des bras et tuile du tissu
    'connecteurs': """(() => { selectRobot('delta');""" + OUTILS + """
        const loc = (w, i) => body.pivs[i].worldToLocal(w.clone()).toArray();
        const proche = w => { let k = 0, d = 1e9; body.pivs.forEach((p, i) => { const e = p.getWorldPosition(V(0, 0, 0)).distanceTo(w); if (e < d) { d = e; k = i; } }); return k; };
        const boite = (o, i) => { const bx = new THREE.Box3(), M = new THREE.Matrix4().copy(body.pivs[i].matrixWorld).invert();
          o.traverse(m => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bx.union(new THREE.Box3().copy(m.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld))); });
          return [bx.min.toArray(), bx.max.toArray()]; };
        const out = { prise_p: [], prise_c: [], sous: [], cables: [], boitier: null, bras: [], tissu: null, k: D.k };
        root.traverse(g => { const k = { delta_prise_puissance: 'prise_p', delta_prise_codeur: 'prise_c' }[g.userData.fi]; if (!k || g.isMesh) return;
          const i = proche(new THREE.Box3().setFromObject(g).getCenter(V(0, 0, 0))); out[k][i] = boite(g.children[0], i); });                       // la prise elle-même, sans son levier ni son manchon
        // sommets des blocs, dans le repère de leur pivot, sous l'emprise de chaque prise : la cote la plus haute et celle de la platine
        const P = nuage(0, f => f === 'bloc'), w = V(0, 0, 0);
        for (let i = 0; i < 3; i++) out.sous[i] = { p: [], c: [] };
        for (let n = 0; n < P.length; n += 4) { w.set(P[n], P[n + 1], P[n + 2]); const i = proche(w), l = body.pivs[i].worldToLocal(w);
          [['p', out.prise_p[i]], ['c', out.prise_c[i]]].forEach(([c, b]) => { if (b && l.x > b[0][0] + 0.5 && l.x < b[1][0] - 0.5 && l.y > b[0][1] + 0.5 && l.y < b[1][1] - 0.5 && l.z > b[0][2] - 30) out.sous[i][c].push(Math.round(l.z * 100) / 100); }); }
        out.sous = out.sous.map(s => ({ p: [...new Set(s.p)].sort((a, b) => b - a).slice(0, 400), c: [...new Set(s.c)].sort((a, b) => b - a).slice(0, 400) }));
        root.children.forEach(o => { if (o.isMesh && o.material === T.M.cable && o.geometry.parameters.radius !== 9) { const pa = o.geometry.parameters.path, a = o.localToWorld(pa.getPoint(0)), b = o.localToWorld(pa.getPoint(1)), i = proche(a);
          out.cables.push({ r: o.geometry.parameters.radius, i, debut: loc(a, i), fin: b.toArray() }); } });
        root.traverse(o => { if (o.userData.fi === 'boitier_jonction') { const b = new THREE.Box3().setFromObject(o); out.boitier = [b.min.toArray(), b.max.toArray()]; } });
        body.swings.forEach(sw => sw.traverse(m => { if (m.isMesh && m.userData && m.parent === sw && m.userData.fi === 'delta_bras') out.bras.push(m.material === T.M.carbonTissu); }));
        const t = T.M.carbonTissu.map; out.tissu = { repeat: t.repeat.toArray(), w: t.image.width, h: t.image.height, wrap: [t.wrapS, t.wrapT], coat: T.M.carbonTissu.clearcoat };
        return out; })()""",
    # pièces fixes entre elles : portique, paroi du capot, épaisseur du plancher
    # (à trois rayons de base : la géométrie du bâti et l'échelle des blocs en dépendent ; le modèle est reconstruit, puis remis à 200)
    **{nom: """(() => { selectRobot('delta'); const rb0 = DELTA.Rb; DELTA.Rb = %d; rebuildBody(ROBOTS.find(r => r.id === 'delta'));""" % rb + OUTILS + """
        const S = DELTA_SITE, P = nuage(4), out = { portique: 1e9, capot_dedans: {}, plancher: { dedans: 0, jeu: 1e9 }, points: P.length / 4 };
        const Cn = D.C.length, B = DELTA_BLOC, zH = B.zHaut, e = B.paroi, Rf = B.conge;
        const segDist = (x, y, p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - p[0] - t * dx, y - p[1] - t * dy); };
        const dedans = (x, y, L) => { let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
        const bordDist = (x, y, L) => { let d = 1e9; for (let i = 0; i < L.length; i++) d = Math.min(d, segDist(x, y, L[i], L[(i + 1) % L.length])); return d; };
        const Cp = D.C.flatMap(p => p);
        for (let n = 0; n < P.length; n += 4) {
          const x = P[n], y = P[n + 1], z = P[n + 2], fam = FAMS[P[n + 3]];
          if (['capot', 'cables', 'bloc', 'connecteurs', 'interieur'].includes(fam)) for (const b of S.boxes) out.portique = Math.min(out.portique, Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - y, 0, y - b[3]), Math.max(b[4] - z, 0, z - b[5])));
          if (['bloc', 'connecteurs', 'cables', 'interieur'].includes(fam) && z > 80 && polyDist(x, y, Cp) === 0) {
            let dw = 1e9, jw = 0; for (let j = 0; j < Cn; j++) { const d = segDist(x, y, D.C[j], D.C[(j + 1) % Cn]); if (d < dw) { dw = d; jw = j; } }
            let d = zH - e - z;
            if (z >= D.zb[jw] - 2) d = Math.min(d, dw - e);
            if (dw < Rf && z > zH - Rf) d = Math.min(d, (Rf - e) - Math.hypot(Rf - dw, z - (zH - Rf)));
            out.capot_dedans[fam] = Math.min(out.capot_dedans[fam] ?? 1e9, d);
          }
          // les vis M10 d'un bloc, seules au-delà de la face du pied (t > 20 + 140 k), entrent dans le siège (à petite échelle, dans le plancher) : pas une gêne
          const vis = fam === 'bloc' && [0, 1, 2].some(i => { const [xl, tl] = D.loc(i, [x, y]); return Math.abs(xl) < 130 && tl > 20 + 140 * D.k + 0.5 && tl < 20 + 175 * D.k; });
          if (fam === 'bloc' && !vis && z > 40 && z < 80) {
            if (dedans(x, y, D.plancher) && !D.trous.some(h => dedans(x, y, h))) { out.plancher.dedans++;                 // place (repère du pivot) : boîte des points fautifs
              const w = V(x, y, z); let k = 0; body.pivs.forEach((pv, j) => { if (pv.getWorldPosition(V(0, 0, 0)).distanceTo(w) < body.pivs[k].getWorldPosition(V(0, 0, 0)).distanceTo(w)) k = j; });
              const l = body.pivs[k].worldToLocal(w).toArray(), o = out.plancher.ou || (out.plancher.ou = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]); l.forEach((c, m) => { o[0][m] = Math.min(o[0][m], Math.round(c)); o[1][m] = Math.max(o[1][m], Math.round(c)); });
              const hb = out.plancher.par_t || (out.plancher.par_t = {}), kb = 5 * Math.floor(l[1] / 5), e = hb[kb] || (hb[kb] = [0, 1e9, -1e9, 1e9, -1e9]); e[0]++; e[1] = Math.min(e[1], Math.round(l[0])); e[2] = Math.max(e[2], Math.round(l[0])); e[3] = Math.min(e[3], Math.round(l[2])); e[4] = Math.max(e[4], Math.round(l[2])); }
            else out.plancher.jeu = Math.min(out.plancher.jeu, bordDist(x, y, D.plancher), ...D.trous.map(h => bordDist(x, y, h)));
          }
        }
        DELTA.Rb = rb0; rebuildBody(R); return out; })()""" for nom, rb in (('fixes', 200), ('fixes120', 120), ('fixes300', 300))},
    # balayage : jeu minimal entre les volumes mobiles (tiges, rotules, bras, barres, plateforme) et chaque famille de pièces fixes, sur la grille de 5° des postures acceptées
    'balayage': """(() => { selectRobot('delta');""" + OUTILS + """
        const S = DELTA_SITE, G = grille(nuage(4), 16), q0 = (R.qv || R.q).slice(), a = V(0, 0, 0), b = V(0, 0, 0), w = V(0, 0, 0), out = FAMS.map(() => Infinity);
        const ici = p => { let k = 0, d = 1e9; body.pivs.forEach((pv, i) => { const e = pv.getWorldPosition(V(0, 0, 0)).distanceTo(p); if (e < d) { d = e; k = i; } });
          const l = body.pivs[k].worldToLocal(p.clone()); return { monde: [p.x, p.y, p.z].map(Math.round), pivot: k, local: [l.x, l.y, l.z].map(Math.round) }; };
        const mini = {}, pire = {}, note = (p, rad, quoi) => {
          out.fill(Infinity); if (!G.proche(p.x, p.y, p.z, rad + 14, out)) return;
          out.forEach((d2, f) => { if (d2 === Infinity) return; const d = Math.sqrt(d2) - rad, fam = FAMS[f]; if (d < (mini[fam] ?? 1e9)) { mini[fam] = d; pire[fam] = quoi.concat([ici(p)]); } }); };
        const gr = []; for (let v = DELTA.joints[0].min; v <= DELTA.joints[0].max + 1e-9; v += 5) gr.push(v);
        // 1. les bras : chacun ne dépend que de son angle. Contour du longeron (enveloppe des cercles r0 et r1, pas de 8 mm) sur cinq tranches, axe de la barre du coude
        const pb = [], arm = S.arm, L = DELTA.La;
        for (const y of [-15, -8, 0, 8, 15]) {
          for (let x = 0; x <= L; x += 8) { const r = arm.r0 + (arm.r1 - arm.r0) * x / L; pb.push([x, y, r, 0], [x, y, -r, 0]); }
          for (let k = 0; k <= 12; k++) { const f = Math.PI / 2 + k * Math.PI / 12; pb.push([arm.r0 * Math.cos(f), y, arm.r0 * Math.sin(f), 0], [L - arm.r1 * Math.cos(f), y, arm.r1 * Math.sin(f), 0]); }
        }
        for (let y = -S.bar.len / 2; y <= S.bar.len / 2; y += 8) pb.push([L, y, 0, S.bar.r]);
        body.swings.forEach((sw, i) => { const r0 = sw.rotation.y; for (const th of gr) { sw.rotation.y = th * DEG; sw.updateMatrixWorld(false);
          pb.forEach(([x, y, z, r]) => note(w.set(x, y, z).applyMatrix4(sw.matrixWorld), r, ['bras', i + 1, th])); } sw.rotation.y = r0; });
        // 2. les tiges et leurs rotules : toute la posture (θ1, θ2, θ3) au pas de 5°, celles que DELTA.poseErr accepte. Rotules (bille + chape) : r 13 ; fûts des chapes près des bouts : r 8,1 ;
        //    les ressorts sous soufflet entre les deux barres, à 36 mm de chaque bout : un cylindre de r 10,6 d'un axe à l'autre
        let n = 0;
        for (const q1 of gr) for (const q2 of gr) for (const q3 of gr) {
          const q = [q1, q2, q3]; if (DELTA.poseErr(q)) continue; n++;
          body.set(q);
          body.rods.forEach(r => { r.updateMatrixWorld(false); r.localToWorld(a.set(0, -0.5, 0)); r.localToWorld(b.set(0, 0.5, 0)); const Lr = a.distanceTo(b), k = Math.ceil(Lr / 10);
            for (let i = 0; i <= k; i++) { const s = Lr * i / k; note(w.copy(a).lerp(b, i / k), i === 0 || i === k ? S.ballR + 2 : Math.min(s, Lr - s) < 45 ? S.rodR + 2.6 : S.rodR, ['tige', q]); } });
          for (let k = 0; k < 6; k += 2) for (const e of [-1, 1]) { [a, b].forEach((p, m) => { const r = body.rods[k + m]; r.localToWorld(p.set(0, e * (0.5 - 36 / DELTA.Lb), 0)); });
            for (let i = 0; i <= 6; i++) note(w.copy(a).lerp(b, i / 6), 10.6, ['ressort', q]); }
          body.plat.updateMatrixWorld(false); note(body.plat.getWorldPosition(w), 80, ['plateforme', q]);
        }
        body.set(q0); root.updateMatrixWorld(true);
        return { postures: n, mini, pire };
    })()""",
}


class SceneDelta(ScenePage, unittest.TestCase):
    CONTROLES, DELAI = CONTROLES, 1500

    def test_nombre_de_pieces_a_tous_les_rayons_de_base(self):
        c = self.val('comptes')
        # fiche : [groupes, enfants, maillages] à Rb = 200 (complet)
        # Les vis d'un lot sont fondues : un maillage pour l'acier, un pour les empreintes à six pans (places : elles y sont comptées une à une)
        attendu = {
            'delta_vis_capot': [1, 1, 1], 'delta_joint_vis_capot': [1, 2, 2], 'delta_joint_creux': [3, 3, 3], 'delta_vis_bras': [3, 9, 9], 'delta_cache_vk': [3, 3, 3],
            'delta_platine_cadre': [2, 2, 2], 'delta_vis_m12': [1, 2, 2], 'delta_prise_puissance': [3, 9, 9], 'delta_prise_codeur': [3, 9, 9],
            'delta_trappe': [1, 4, 4], 'delta_anneau': [1, 3, 3], 'delta_panneau': [1, 5, 5], 'delta_moyeu': [3, 3, 3], 'delta_bras': [3, 3, 3], 'delta_coude': [3, 3, 3],
            'tige_carbone': [6, 6, 18], 'delta_chape': [6, 6, 6], 'delta_bague': [6, 6, 6], 'rotule': [12, 12, 12], 'ressort_traction': [6, 18, 18]}
        for f, attendus in attendu.items():
            for rb in ('200', '200b', '120', '300'):                         # 200b : modèle reconstruit ; 120 et 300 : bouts du curseur
                self.assertEqual(c[rb][f], attendus, f'{f} à Rb = {rb}')

    def test_six_vis_par_bras_sur_leur_cercle(self):
        p = self.val('places')
        self.assertEqual([len(v) for v in p['vb']], [6, 6, 6])
        for v in p['vb']:
            for x, z, _ in v:
                self.assertAlmostEqual(math.hypot(x, z), 24, delta=0.1)      # Ø 48 : les taraudages de la bride de sortie du bloc

    def test_blocs_poses_sur_l_axe_des_bras(self):
        c = self.val('comptes')
        for rb, k in (('200', 1.0), ('120', 0.6), ('300', 1.0)):
            B = c[rb]['blocs']
            self.assertEqual(sorted(b['i'] for b in B), [0, 1, 2], rb)
            for b in B:
                nom = (rb, b['i'])
                self.assertAlmostEqual(b['echelle'], k, 6, nom)                                   # échelle min(1, Rb / 200)
                for u, v in zip(b['pos'], [0, 20 + 140 * k, 0]):
                    self.assertAlmostEqual(u, v, 3, nom)                                          # pied du bloc (z du bloc = 0) : face de la bride à t = 20
                for u, v in zip(b['z'], [0, -1, 0]):
                    self.assertAlmostEqual(u, v, 6, nom)                                          # axe de sortie = axe du bras, bride vers le moyeu
                for u, v in zip(b['x'], [0, 0, 1]):
                    self.assertAlmostEqual(u, v, 6, nom)                                          # le moteur au-dessus du bras
                self.assertGreater(b['maillages'], 10, nom)

    def test_vis_du_capot_regulieres_pres_de_la_paroi(self):
        p = self.val('places')
        self.assertEqual(p['tron'], 3)                                                            # une arcade au-dessus de chaque bras
        self.assertEqual(len(p['vc']), 12)
        for d in p['d8']:
            self.assertAlmostEqual(d, 8, delta=0.3)                                               # à 8 mm de la paroi, sur la collerette (22)
        for e in p['rot']:
            self.assertLess(e, 0.05)                                                              # la même répartition tournée de 120°
        self.assertGreater(min(p['ppv']), 30)                                                     # pas d'amas
        for z in p['za']:
            self.assertTrue(100 < z < 210, z)                                                     # arcades : au-dessus du bras levé, à 58 mm au moins sous le dessus du capot (268)

    def test_vis_m12_dans_la_patte_a_travers_les_platines(self):
        p = self.val('places')
        z1 = p['carter'][1]
        self.assertEqual(len(p['m12']), 2)
        pat, B = p['pat'], p['poutre']
        self.assertEqual(len(p['plat']), 2)
        for (x, y, z) in p['m12']:
            self.assertTrue(pat[0] + 20 < x < pat[1] and pat[2] < y < pat[3])          # au moins 20 de prise en bout de patte
            self.assertTrue(any(mn[0] <= x <= mx[0] and mn[1] <= y <= mx[1] for mn, mx in p['plat']))
        for mn, mx in p['plat']:
            self.assertAlmostEqual(mn[2], z1, delta=0.01)                   # posées sur la patte (dessus du bâti)
            self.assertAlmostEqual(mx[2], B[5], delta=0.01)                 # et au niveau du dessus de la poutre
            self.assertAlmostEqual(mn[0], B[1], delta=0.01)                 # contre la poutre

    def test_prises_sur_les_embases_cables_jusqu_au_boitier(self):
        c = self.val('connecteurs')
        k = c['k']
        for key in ('prise_p', 'prise_c'):
            self.assertEqual(len([e for e in c[key] if e]), 3, key)
        for i in range(3):
            for key, s, x0 in (('prise_p', 'p', -16), ('prise_c', 'c', 16)):
                mn, mx = c[key][i]
                self.assertAlmostEqual((mn[0] + mx[0]) / 2, x0 * k, delta=0.1, msg=(key, i))   # sur son embase (y du bloc = ±16, roulis de 90°)
                self.assertAlmostEqual((mn[1] + mx[1]) / 2, 20 - 166 * k, delta=0.1, msg=(key, i))
                sous = c['sous'][i][s]
                self.assertTrue(sous, (key, i, 'aucun sommet du bloc sous la prise'))
                self.assertTrue(any(abs(z - mn[2]) < 0.3 for z in sous), (key, i, mn[2], sous[:8]))   # la platine de l'embase porte la prise
                self.assertLess(max(sous), mn[2] + 12, (key, i))                                      # le corps de l'embase entre dans la prise, rien d'autre
        r5 = [e for e in c['cables'] if e['r'] == 5]
        r2 = [e for e in c['cables'] if e['r'] == 2]
        self.assertEqual((len(r5), len(r2)), (3, 3))
        (bx0, by0, bz0), (bx1, by1, bz1) = c['boitier']
        for e in r5:
            x, y, z = e['debut']
            self.assertAlmostEqual(x, -16 * k, delta=0.1); self.assertAlmostEqual(y, 20 - 166 * k, delta=0.1); self.assertAlmostEqual(z, 235.25 * k, delta=0.1)   # bout du manchon de la prise
            fx, fy, fz = e['fin']
            self.assertTrue(bx0 < fx < bx1 and by0 < fy < by1 and bz0 < fz < bz1, (e, c['boitier']))                                     # dans le boîtier de jonction
        for e in r2:
            x, y, z = e['debut']
            self.assertAlmostEqual(x, 16 * k, delta=0.1); self.assertAlmostEqual(z, 226.25 * k, delta=0.1)

    def test_bras_en_tissu_de_carbone_sans_couture(self):
        c = self.val('connecteurs')
        self.assertEqual(c['bras'], [True, True, True])                                          # les trois bras
        t = c['tissu']
        self.assertEqual(t['w'], t['h'])
        self.assertEqual(t['wrap'], [1000, 1000])                                                # THREE.RepeatWrapping
        self.assertAlmostEqual(t['repeat'][0], 1 / 44.8, places=6)                               # 16 mèches de 2,8 mm par tuile ; le sergé a une période de 4 mèches : 44,8 / 4 = 11,2 mm
        self.assertEqual(t['coat'], 1)                                                           # vernis brillant

    def test_pieces_fixes_portique_capot_plancher(self):
        for nom in ('fixes', 'fixes120', 'fixes300'):
            f = self.val(nom)
            print('\n  pièces fixes', nom, ':', {k: (round(v, 1) if isinstance(v, (int, float)) else v) for k, v in f.items()})
            self.assertGreater(f['portique'], 10, nom)                                           # le portique reste loin du capot, des blocs, des câbles des moteurs
            for fam, d in f['capot_dedans'].items():
                self.assertGreater(d, 2, f'{nom} : {fam} touche la paroi du capot ({d:.1f} mm)')
            self.assertEqual(f['plancher']['dedans'], 0, nom)                                    # aucun point d'un bloc dans l'épaisseur du plancher
            self.assertGreater(f['plancher']['jeu'], 0.5, nom)                                   # le pied du bloc (t = 20 + 140 k) appuie sur le siège ; le trou s'arrête 1 mm au-delà

    def test_aucune_piece_fixe_ne_gene_un_volume_mobile(self):
        b = self.val('balayage')
        print('\n  jeu le plus faible sur', b['postures'], 'postures :', {k: round(v, 1) for k, v in b['mini'].items()})
        self.assertGreater(b['postures'], 15000)                                                 # grille de 5° (28³ postures, celles que DELTA.poseErr accepte)
        # 10 mm, moins 2 mm d'échantillonnage (points tous les 4 mm) ; bride de sortie (tourne avec le bras) : jeu de construction de 5 mm ; plaque d'origine : la marge
        # de DELTA.paramErrors (margeCarter = −2 mm : le robot d'origine s'y enfonce de 1,8 mm à la butée basse)
        seuil = {'bride': 5, 'oreilles': DELTA_MARGE_CARTER}
        for k, d in b['mini'].items():
            self.assertGreater(d, seuil.get(k, 10) - 2, f'{k} : jeu {d:.2f} mm ({b["pire"].get(k)})')

if __name__ == '__main__':
    unittest.main()

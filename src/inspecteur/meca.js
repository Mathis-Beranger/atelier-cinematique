// ----- Mécanismes vivants : ce qui tourne dans chaque organe quand l'axe bouge (inspecteur) -----
// Rapports des modèles (outils/modeles/interieurs_proceduraux.py ; Harmonic Drive : outils/modeles/blender/reducteur_harmonique.py) :
//   Harmonic Drive : couronne Zc = 62 dents, flexspline Zf = 60 → N = Zf / (Zc − Zf) = 30, la sortie tourne en sens inverse du générateur d'onde ;
//   RV : soleil Zs = 34, roues Zp = 30, Np = 40 broches → i = 1 + Zp/Zs · Np ≈ 36,3, sortie dans le sens de l'entrée.
// La sortie d'un réducteur est vissée au segment qu'il entraîne : son sens est mesuré sur le modèle (on tourne l'axe de 1° et on regarde
// quel segment tourne par rapport à l'organe). Le rotor du servomoteur est accouplé à l'entrée du réducteur du même axe.
// Jupe de la flexspline (cone) : flexion entière au bord denté (z = 3 mm), nulle au fond vissé à la bride (z = 18 mm), linéaire entre les deux.
const MECA = { hd: { N: 30, d: 0.8, cone: [3, 18] }, rv: { Np: 40, Zs: 34, Zp: 30, e: 1.3, rc: 32 } };
MECA.rv.N = 1 + MECA.rv.Zp / MECA.rv.Zs * MECA.rv.Np;
const MECA_KIND = {
  hd: { flexspline_dents: 'flex', flexspline_jupe: 'cone', bride_sortie: 'out', vis_bride: 'out', joint_torique_sortie: 'out', rouleaux_croises_bague_int: 'out', rouleaux_croises_rouleaux: 'half' },
  rv: { arbre_entree: 'in', pignon_entree: 'in', plateau_avant: 'out', plateau_sortie: 'out', colonne: 'out', roulement_principal_avant_bague_int: 'out', roulement_principal_arriere_bague_int: 'out',
    roulement_principal_avant_billes: 'half', roulement_principal_arriere_billes: 'half', roulement_principal_avant_cage: 'half', roulement_principal_arriere_cage: 'half', vilebrequin_arbre: 'crank', came_excentrique: 'crank', aiguilles: 'crank', roue_1er_etage: 'crank', disque_cycloidal: 'disc' },
};
// Roulements : la bague intérieure suit l'arbre (ou l'écrou), les billes et leur cage tournent à la moitié de sa vitesse
const mecaRoul = b => !/^roulement_(avant|arriere|ecrou_vis|ecrou_cannelure)_/.test(b) ? 0 : /_bague_int$/.test(b) ? 1 : /_(billes|cage)$/.test(b) ? 0.5 : 0;
const mecaPrism = J => J.R === false || J.unit === 'mm';

function mecaSetup() {
  (MECA.geo || []).forEach(g => g.dispose()); MECA.geo = [];                // flexsplines déformées du robot d'avant
  const B = INSP.body, root = B.root, q0 = INSP.q0, R = INSP.R, L = INSP.meca = [];
  const SG = []; root.traverse(o => { if (o.userData.seg !== undefined) SG.push(o); });     // tous les repères de segment (Delta : le bras tourne dans son support)
  const orgs = []; root.traverse(o => { if (o.userData.orgInst) orgs.push(o); });
  const byOrg = new Map(); INSP.units.forEach(u => { if (u.org && u.base) { if (!byOrg.has(u.org)) byOrg.set(u.org, []); byOrg.get(u.org).push(u); } });
  const rel = (g, S) => new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(S.matrixWorld), qt = new THREE.Quaternion();
  root.updateMatrixWorld(true);
  orgs.forEach(g => {
    const oi = g.userData.orgInst, inner = g.children[0];
    let rot = null; inner.traverse(o => { if (!rot && o.isMesh && o.userData.ip && o.userData.ip.grp === 'tourne') rot = o.parent; });
    L.push({ g, key: oi.key, oi, i: oi.i, rot, items: [], s: 0, on: false, tin: 0, z: V3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())), c: g.getWorldPosition(V3()) });
  });
  // Sens de la sortie : rotation, autour de l'axe de l'organe, du segment qui bouge par rapport à lui quand l'axe tourne de 1°
  const red = L.filter(O => (O.key === 'hd' || O.key === 'rv') && O.i !== undefined && R.joints[O.i] && !mecaPrism(R.joints[O.i]));
  if (red.length) {
    const A = red.map(O => SG.map(S => S && rel(O.g, S)));
    red.forEach((O, n) => {
      const q1 = q0.slice(); q1[O.i] += 1; B.set(q1); root.updateMatrixWorld(true);
      let best = 0, other = 0;
      SG.forEach((S, k) => {
        if (!S) return; const D = rel(O.g, S).multiply(A[n][k].clone().invert()); qt.setFromRotationMatrix(D); if (qt.w < 0) qt.set(-qt.x, -qt.y, -qt.z, -qt.w);
        const a = 2 * Math.atan2(qt.z, qt.w) / DEG, c = [qt.x, qt.y].reduce((m, v) => Math.abs(v) > Math.abs(m) ? v : m, 0), b = 2 * Math.atan2(c, qt.w) / DEG;
        if (Math.abs(a) > Math.abs(best)) best = a; if (Math.abs(b) > Math.abs(other)) other = b;
      });
      // Organe couché le long du segment (axe 5 du LR Mate : moteur et réducteur dans l'avant-bras) : il entraîne l'axe par un renvoi d'angle
      O.s = Math.abs(best) > 0.5 ? Math.sign(best) : Math.abs(other) > 0.5 ? Math.sign(other) : 0; O.renvoi = Math.abs(best) <= 0.5 && !!O.s;
    });
    B.set(q0); root.updateMatrixWorld(true);
  }
  // Pièces qui bougent dans chaque réducteur
  red.forEach(O => {
    if (!O.s) return; O.on = true;
    const K = MECA_KIND[O.key];
    (byOrg.get(O.oi) || []).forEach(u => {
      const k = K[u.base]; if (!k) return;
      const m = u.meshes[0], bb = m.geometry.boundingBox, c = bb.getCenter(V3()), it = { m, k, e: INSP.exE.find(e => e.obj === m) || null, p0: m.position.clone() };
      if (k === 'crank') {                                                            // vilebrequin le plus proche (3 à 120°, rayon rc)
        const a = Math.round(Math.atan2(c.y, c.x) / (2 * Math.PI / 3)) * (2 * Math.PI / 3); it.c = [MECA.rv.rc * Math.cos(a), MECA.rv.rc * Math.sin(a)];
      }
      if (k === 'disc') it.sd = c.z < 17 ? 1 : -1;                                     // disque 1 décalé de +e, disque 2 de −e
      if (k === 'flex' || k === 'cone') it.f = mecaFlex(m, MECA.geo, k);
      O.items.push(it);
    });
  });
  // Roulements des servomoteurs et de la vis : l'arbre qui les entraîne (rotor, ou écrou du même nom)
  const arbre = nom => (INSP.K.spin.find(s => s.nom === nom) || {}).o;
  L.filter(O => O.key === 'servo' || O.key === 'vis').forEach(O => (byOrg.get(O.oi) || []).forEach(u => {
    const k = mecaRoul(u.base), a = O.key === 'servo' ? O.rot : arbre(/ecrou_vis/.test(u.base) ? 'vis.ecrou' : 'vis.cannelure');
    if (k && a) O.items.push({ m: u.meshes[0], k, a });
  }));
  // Moteur de l'axe 6 du 6 axes : courroie et renvoi conique le relient au réducteur (extras.js l'anime), l'accouplement ne sert qu'à sa fiche
  L.filter(O => O.key === 'servo' && O.oi.train).forEach(O => { O.pair = red.find(P => P.on && P.i === O.i); });
  // Servomoteurs : accouplés au réducteur du même axe, sur le même arbre (axes parallèles, le plus proche)
  L.filter(O => O.key === 'servo' && !O.oi.train).forEach(O => {
    let best = null, bd = Infinity;
    red.forEach(P => { if (!P.on || P.i !== O.i) return; const dz = O.z.dot(P.z); if (Math.abs(dz) < 0.95) return; const d = O.c.distanceTo(P.c); if (d < bd) { bd = d; best = P; O.dz = Math.sign(dz); } });
    if (best) { O.pair = best; O.on = true; }
  });
  // Les rotors et générateurs d'onde pris en charge ici ne suivent plus la règle simple de inspSpin (× 30)
  INSP.K.spin.forEach(s => { s.meca = L.some(O => O.on && O.rot === s.o); });
}
// Flexspline : sa denture est une ellipse (grand axe porté par le générateur d'onde) dont la matière avance lentement (sortie).
// Géométrie propre (positions et normales en flottants) ; on garde, pour chaque sommet, le rayon « au repos », l'angle de départ et la part w
// de la flexion qu'il reçoit (1 sur la denture ; sur la jupe, de 1 au bord denté à 0 au fond : elle se déforme en cône).
function mecaFlex(m, liste = MECA.geo, k = 'flex') {              // liste : géométries à libérer au prochain robot inspecté
  const s = m.geometry, a0 = s.drawRange.start, n = s.drawRange.count, I = s.index.array, P = s.attributes.position, N = s.attributes.normal;
  const g = new THREE.BufferGeometry(); g.setIndex(s.index); for (const k in s.attributes) g.setAttribute(k, s.attributes[k]);
  const pa = new Float32Array(P.array.length); pa.set(P.array); g.setAttribute('position', new THREE.BufferAttribute(pa, 3));
  const na = new Float32Array(P.count * 3), D = N.isInterleavedBufferAttribute ? N.data : null, st = D ? D.stride : 3, of = D ? N.offset : 0, src = D ? D.array : N.array, ns = src instanceof Int8Array ? 127 : 1;
  for (let i = 0; i < P.count; i++) for (let c = 0; c < 3; c++) na[i * 3 + c] = src[i * st + of + c] / ns;
  g.setAttribute('normal', new THREE.BufferAttribute(na, 3));
  g.setDrawRange(a0, n); g.boundingBox = s.boundingBox.clone(); g.boundingSphere = s.boundingSphere.clone();
  const seen = new Set(); for (let k = a0; k < a0 + n; k++) seen.add(I[k]);
  const ix = Int32Array.from(seen), M = ix.length, ru = new Float32Array(M), t0 = new Float32Array(M), nr = new Float32Array(M), nt = new Float32Array(M), w = new Float32Array(M), d = MECA.hd.d;
  const [zt, zd] = MECA.hd.cone;
  for (let j = 0; j < M; j++) {
    const v = ix[j] * 3, x = pa[v], y = pa[v + 1], t = Math.atan2(y, x);
    w[j] = k === 'cone' ? Math.min(1, Math.max(0, (zd - pa[v + 2]) / (zd - zt))) : 1;
    t0[j] = t; ru[j] = Math.hypot(x, y) - d * w[j] * Math.cos(2 * t); nr[j] = Math.hypot(na[v], na[v + 1]); nt[j] = Math.atan2(na[v + 1], na[v]) - t;
  }
  m.geometry = g; liste.push(g); return { ix, ru, t0, nr, nt, w, last: null };
}
function mecaDeform(F, g, out, inn) {
  if (F.last && F.last[0] === out && F.last[1] === inn) return; F.last = [out, inn];
  const pa = g.attributes.position.array, na = g.attributes.normal.array, d = MECA.hd.d;
  for (let j = 0; j < F.ix.length; j++) {
    const v = F.ix[j] * 3, t = F.t0[j] + out, r = F.ru[j] + d * F.w[j] * Math.cos(2 * (t - inn)), tn = t + F.nt[j];
    pa[v] = r * Math.cos(t); pa[v + 1] = r * Math.sin(t); na[v] = F.nr[j] * Math.cos(tn); na[v + 1] = F.nr[j] * Math.sin(tn);
  }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}
// Position d'une pièce avant le mouvement du mécanisme : sa place, plus l'écart de la vue éclatée du moment
function mecaBase(it, out) {
  const e = it.e; if (!e) return out.copy(it.p0);
  return out.copy(e.base).addScaledVector(e.dir, e.dist * inspExW(e, inspW()));
}
const _mb = new THREE.Vector3();
// q : angles des axes (degrés ou mm) ; Δq par rapport à la pose de repos INSP.q0
function mecaApply(q) {
  if (!INSP.meca) return; const q0 = INSP.q0, RV = MECA.rv;
  INSP.meca.forEach(O => {
    if (!O.on || O.key === 'servo' || O.key === 'vis') return;
    const out = O.s * (q[O.i] - q0[O.i]) * DEG, inn = O.key === 'hd' ? -MECA.hd.N * out : RV.N * out, phi = -RV.Np * out;
    O.tin = inn; O.tout = out; if (O.rot) O.rot.rotation.z = inn;
    O.items.forEach(it => {
      const m = it.m;
      if (it.k === 'out') m.rotation.z = out;
      else if (it.k === 'half') m.rotation.z = out / 2;
      else if (it.k === 'in') m.rotation.z = inn;
      else if (it.k === 'flex' || it.k === 'cone') mecaDeform(it.f, m.geometry, out, inn);
      else if (it.k === 'crank') {                                                     // tourne de φ sur son axe, et orbite avec le porte-satellites
        const a = out + phi, [cx, cy] = it.c, co = Math.cos(out), so = Math.sin(out), ca = Math.cos(a), sa = Math.sin(a);
        m.rotation.z = a; mecaBase(it, _mb); m.position.set(_mb.x + co * cx - so * cy - (ca * cx - sa * cy), _mb.y + so * cx + co * cy - (sa * cx + ca * cy), _mb.z);
      } else if (it.k === 'disc') {                                                    // orbite d'excentricité e (angle des vilebrequins), tourne avec la sortie
        const tx = it.sd * RV.e * (Math.cos(phi) - 1), ty = it.sd * RV.e * Math.sin(phi), co = Math.cos(out), so = Math.sin(out);
        m.rotation.z = out; mecaBase(it, _mb); m.position.set(_mb.x + co * tx - so * ty, _mb.y + so * tx + co * ty, _mb.z);
      }
    });
  });
  INSP.meca.forEach(O => { if (O.key === 'servo' && O.on && O.rot) O.rot.rotation.z = O.pair.tin * O.dz; });
  INSP.meca.forEach(O => { if (O.key === 'servo' || O.key === 'vis') O.items.forEach(it => { it.m.rotation.z = it.k * it.a.rotation.z; }); });
}
// Vitesses lisibles à l'écran pour la fiche d'un organe : rapport du modèle et sens
function mecaInfo(org) {
  const O = INSP.meca && INSP.meca.find(o => o.oi === org); if (!O) return null;
  if (O.key === 'hd') return { N: MECA.hd.N, txt: `Rapport du modèle : ${MECA.hd.N} (couronne 62 dents, flexspline 60). La sortie tourne en sens inverse du générateur d’onde.` };
  if (O.key === 'rv') return { N: MECA.rv.N, txt: `Rapport du modèle : ${fr(MECA.rv.N, 1)} (1 + 30/34 × 40). Les vilebrequins tournent ${MECA.rv.Np} fois plus vite que la sortie, les disques orbitent de ${fr(MECA.rv.e, 1)} mm.` };
  if (O.key === 'servo' && O.oi.train) { const N = MECA.hd.N / ECO.poulies; return { N, txt: `Relié au réducteur harmonique de l’axe 6 par une courroie crantée 16/24 et un renvoi conique : il tourne ${fr(N, 0)} fois plus vite que l’articulation, et tourne aussi quand l’axe 5 bouge.` }; }
  if (O.key === 'servo' && O.pair) return { N: O.pair.key === 'hd' ? MECA.hd.N : MECA.rv.N, txt: `Accouplé au ${O.pair.key === 'hd' ? 'réducteur harmonique' : 'réducteur RV'} de l’axe ${O.i + 1} : il tourne ${O.pair.key === 'hd' ? MECA.hd.N : fr(MECA.rv.N, 1)} fois plus vite que l’articulation.` };
  return null;
}
// ----- Pièces de détail ajoutées aux organes le 2026-12-07 (outils/modeles/interieurs_proceduraux.py) : leur fiche et leur place dans la vue éclatée -----
// Frein : culasse à gorge, colonnettes, moyeu cannelé, garnitures. Codeur : moyeu, DEL sous le disque, réticule et photodiodes au-dessus.
// Harmonic Drive : accouplement d'Oldham, cage du roulement souple. Vis à billes cannelée : joints racleurs, tube de recirculation, billes de cannelure.
Object.assign(INSP_PIECE, { frein_colonnette: 'frein_colonnette', frein_moyeu: 'frein_moyeu', frein_garniture: 'frein_garniture', codeur_moyeu: 'codeur_disque', codeur_del: 'codeur_del',
  codeur_reticule: 'codeur_reticule', codeur_photodiodes: 'codeur_photodiodes', oldham: 'hd_oldham', roulement_souple_cage: 'hd_cage',
  ecrou_vis_joint: 'joint_racleur', ecrou_cannelure_joint: 'joint_racleur', ecrou_vis_recirculation: 'vis_recirculation', ecrou_cannelure_billes: 'cannelure_billes' });
Object.assign(INSP_EXP.servo, { frein_colonnette: [1.12], frein_moyeu: [1.5], frein_garniture: [1.65], codeur_tete: [2.48], codeur_del: [2.6], codeur_moyeu: [2.8], codeur_reticule: [3.05], codeur_photodiodes: [3.3] });
// Cages des roulements (2026-12-08) : elles suivent leurs billes dans la vue éclatée
Object.entries(INSP_EXP).forEach(([, X]) => Object.keys(X).forEach(k => { if (/^roulement_.*_billes$/.test(k) && !/souple/.test(k)) X[k.replace(/billes$/, 'cage')] = X[k]; }));
Object.assign(INSP_EXP.vis, { ecrou_vis_joint: [-1.7], ecrou_vis_recirculation: [-1.7, 0.2], ecrou_cannelure_joint: [1.7], ecrou_cannelure_billes: [1.7, 0.15] });

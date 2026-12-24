// ----- Mécanismes vivants : ce qui tourne dans chaque organe quand l'axe bouge (inspecteur) -----
// Rapports des modèles (outils/modeles/interieurs_proceduraux.py ; Harmonic Drive : outils/modeles/blender/reducteur_harmonique.py) :
//   Harmonic Drive : couronne Zc = 62 dents, flexspline Zf = 60 → N = Zf / (Zc − Zf) = 30, la sortie tourne en sens inverse du générateur d'onde ;
//   RV : soleil Zs = 34, roues Zp = 30, Np = 40 broches → i = 1 + Zp/Zs · Np ≈ 36,3, sortie dans le sens de l'entrée.
// La sortie d'un réducteur est vissée au segment qu'il entraîne : son sens est mesuré sur le modèle (on tourne l'axe de 1° et on regarde
// quel segment tourne par rapport à l'organe). Le rotor du servomoteur est accouplé à l'entrée du réducteur du même axe.
// Jupe de la flexspline (cone) : flexion entière au bord denté (z = 3 mm), nulle au fond vissé à la bride (z = 18 mm), linéaire entre les deux ;
// le moyeu du fond (rayon < 16,5 mm), rigide, ne la reçoit pas (pleine à partir de 19,5 mm).
// Anneaux souples (flexspline, bague extérieure du roulement souple, peigne) : fibre neutre inextensible de rayon rn (mecaOnde), mêmes rayons que
// RN dans reducteur_harmonique.py. Roulement souple : 24 billes de Dw = 4 mm sur le rayon rb ; leur peigne tourne à la vitesse de cage (mecaCage).
// Une entrée par famille (le modèle type) ; un modèle de taille réelle (clé de ORG, 09_scene.js) a la sienne s'il diffère : mecaP la choisit.
const MECA = { hd: { N: 30, d: 0.8, zc: 62, zf: 60, cone: [3, 18, 16.5, 19.5], rn: { flexspline_dents: 22.772, flexspline_graisse: 22.772, flexspline_jupe: 22.75, roulement_souple_bague_ext: 21.89, roulement_souple_cage: 19.85, roulement_souple_cage_graisse: 19.85 },
  rb: 19.84, Dw: 4, nb: 24 }, rv: { Np: 40, Zs: 34, Zp: 30, e: 1.3, rc: 32 } };
MECA.rv.N = 1 + MECA.rv.Zp / MECA.rv.Zs * MECA.rv.Np;
// Actionneurs creux FHA-C mini du 3R : le réducteur du CSF de même taille (hd11, hd8), rangé autrement : la denture de la flexspline est dans le groupe du rotor, sa jupe dans
// celui de la bride, alors que c'est une seule pièce. rond : la jupe est modélisée ronde (celle des CSF l'est déjà ovalisée) ; cone et rn de la jupe : mesurés sur le modèle.
MECA.fha = { N: 50, zc: 102, zf: 100, nb: 24, rond: true };
MECA.fha11 = { d: 0.264, cone: [-3.897, 5.7, 9.45, 11], rb: 11.11132, Dw: 2.2, rn: { flexspline_jupe: 12.77 } };
MECA.fha8 = { d: 0.192, cone: [-3.221, 5.9, 6.55, 8], rb: 8.08096, Dw: 1.6, rn: { flexspline_jupe: 9.28 } };
// Bloc moteur + réducteur ABB des axes 1 à 3 de l'IRB 360 (outils/modeles/specs/bloc_moteur_reducteur_abb_irb360_axes13.json) : deux étages d'engrenages droits,
// Z1 = 16 → Z2 = 90 (ABB, § 4.3.12), puis Z3 = 13 → Z4 = 66 (DÉDUITS : rapport total 28,558). Trois axes parallèles : moteur, arbre intermédiaire, sortie ; piv : leur place
// [x, y] dans le repère de l'organe (entraxes a1 = 66,25 et a2 = 79 mm). Chaque engrènement inverse le sens : l'arbre intermédiaire tourne de −Z1/Z2 × l'entrée, la sortie de l'entrée / N.
MECA.bloc = { Z1: 16, Z2: 90, Z3: 13, Z4: 66, piv: { in: [145.25, 0], inter: [79, 0], out: [0, 0] } };
MECA.bloc.N = MECA.bloc.Z2 / MECA.bloc.Z1 * MECA.bloc.Z4 / MECA.bloc.Z3;
// Paramètres d'un modèle : ceux de sa famille, complétés par ce que sa fiche donne (ORG[k].meca : rapport, rayons des anneaux souples…)
const MECA_MOD = new Map();
const mecaP = k => {
  if (MECA_MOD.has(k)) return MECA_MOD.get(k);
  const o = ORG[k], F = MECA[orgFam(k)], T = MECA[k] || F, P = o && o.meca ? Object.assign({}, F, T, o.meca, { rn: Object.assign({}, F && F.rn, T && T.rn, o.meca.rn) }) : T;
  MECA_MOD.set(k, P); return P;
};
// Rapports réels des réducteurs, par robot et par axe (déduits : docs/NOMENCLATURES.md § 2.2 et 3.2 ; vitesse maxi des βiS / vitesse de l'axe, rapport
// du catalogue juste en dessous). Le modèle anime ses propres dents (MECA[…].N) ; la fiche affiche les deux s'ils diffèrent.
const MECA_RAPPORT = { r6: [50, 50, 50, 50, 50, 30], scara: [30, 30] };
// Vitesse de cage d'un roulement en roulement pur : moyenne des vitesses des bagues pondérée par les diamètres de contact,
// ωc = ½ [ωi (1 − γ) + ωe (1 + γ)], γ = Dw cos α / dm (α = 0 : roulement radial à billes ; Harris & Kotzalas, docs/PHYSIQUE.md § 3.4).
// Ici la bague intérieure tourne avec la came (entrée), l'extérieure avec la flexspline (sortie) : ≈ 0,43 × la came.
const mecaCage = (inn, out, P = MECA.hd) => { const g = P.Dw / (2 * P.rb); return 0.5 * ((1 - g) * inn + (1 + g) * out); };
const MECA_KIND = {
  hd: { flexspline_dents: 'flex', flexspline_graisse: 'flex', roulement_souple_cage_graisse: 'cage', flexspline_jupe: 'cone', bride_sortie: 'out', vis_bride: 'out', joint_torique_sortie: 'out', rouleaux_croises_bague_int: 'out', rouleaux_croises_rouleaux: 'half',
    roulement_souple_bague_ext: 'ring', roulement_souple_cage: 'cage', roulement_souple_billes: 'balls' },
  rv: { arbre_entree: 'in', pignon_entree: 'in', plateau_avant: 'out', plateau_sortie: 'out', colonne: 'out', roulement_principal_avant_bague_int: 'out', roulement_principal_arriere_bague_int: 'out',
    roulement_principal_avant_billes: 'half', roulement_principal_arriere_billes: 'half', roulement_principal_avant_cage: 'half', roulement_principal_arriere_cage: 'half', vilebrequin_arbre: 'crank', came_excentrique: 'crank', aiguilles: 'crank', roue_1er_etage: 'crank', disque_cycloidal: 'disc' },
  // inter : arbre intermédiaire (−Z1/Z2 de l'entrée) ; interhalf : billes de ses roulements, à la moitié de sa vitesse
  bloc: { arbre_moteur: 'in', moteur_culasse: 'in', moteur_aimants: 'in', moteur_aimants_s: 'in', moteur_roulement_bague_int: 'in', frein_disque: 'in', frein_moyeu: 'in', capteur_rotor: 'in', roue_z2: 'inter', arbre_intermediaire: 'inter', roulement_inter_bague_int: 'inter', roulement_inter_billes: 'interhalf',
    roue_z4: 'out', arbre_sortie: 'out', roulement_sortie_bague_int: 'out', roulement_sortie_billes: 'half' },
};
// Actionneur creux : même mécanisme que le réducteur harmonique, sous les noms de pièces de sa fiche
MECA_KIND.fha = { flexspline_dents: 'flex', flexspline_jupe: 'cone', roulement_souple_bague_ext: 'ring', roulement_souple_billes: 'balls', sortie: 'out', tube_central: 'out', vis_flexspline: 'out', roulement_rouleaux: 'half' };
const mecaKind = k => (ORG[k] && ORG[k].kind) || MECA_KIND[k] || MECA_KIND[orgFam(k)] || {};
// Roulements : la bague intérieure suit l'arbre (ou l'écrou), les billes et leur cage tournent à la moitié de sa vitesse
const mecaRoul = b => !/^roulement_(avant|arriere|ecrou_vis|ecrou_cannelure)_/.test(b) ? 0 : /_bague_int$/.test(b) ? 1 : /_(billes|cage)$/.test(b) ? 0.5 : 0;
const mecaPrism = J => J.R === false || J.unit === 'mm';

function mecaSetup() {
  (MECA.geo || []).forEach(g => g.dispose()); MECA.geo = [];                // flexsplines déformées du robot d'avant
  const B = INSP.body, root = B.root, q0 = INSP.q0, R = INSP.R, L = INSP.meca = [];
  const SG = []; root.traverse(o => { if (o.userData.seg !== undefined) SG.push(o); });     // tous les repères de segment (Delta : le bras tourne dans son support)
  const orgs = []; root.traverse(o => { if (o.userData.orgInst) orgs.push(o); });
  const byOrg = inspGroupe(INSP.units.filter(u => u.org && u.base), u => u.org);
  const rel = (g, S) => new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(S.matrixWorld), qt = new THREE.Quaternion();
  // Pièce souple : sa géométrie déformable (copie propre, place au repos de chaque sommet : 10 à 30 ms par pièce sur le site, 270 ms pour les six
  // réducteurs du 6 axes) n'est préparée qu'à sa première lecture (it.f), ou d'avance, une par tâche, juste après l'ouverture (mecaSuite) : elle
  // ne fige plus l'ouverture de l'inspecteur. D'ici là (it.tard), la pièce garde la géométrie du modèle, qui est sa forme au repos.
  const geo = MECA.geo, souple = (it, faire) => { it.tard = true; Object.defineProperty(it, 'f', { configurable: true, enumerable: true, get() { const f = faire(geo); it.tard = false; Object.defineProperty(it, 'f', { value: f, enumerable: true }); return f; } }); };
  root.updateMatrixWorld(true);
  orgs.forEach(g => {
    const oi = g.userData.orgInst, inner = g.children[0];
    let rot = null; inner.traverse(o => { if (!rot && o.isMesh && o.userData.ip && o.userData.ip.grp === (oi.key === 'fha' ? 'rotor' : 'tourne')) rot = o.parent; });      // actionneur creux : « tourne » est sa bride de sortie
    L.push({ g, key: oi.key, P: mecaP(oi.mod || oi.key), oi, i: oi.i, etage: oi.etage || 1, rot, items: [], s: 0, on: false, tin: 0, z: V3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())), c: g.getWorldPosition(V3()) });
  });
  // Sens de la sortie : rotation, autour de l'axe de l'organe, du segment qui bouge par rapport à lui quand l'axe tourne de 1°
  const red = L.filter(O => (O.key === 'hd' || O.key === 'rv' || O.key === 'bloc' || O.key === 'fha') && O.i !== undefined && R.joints[O.i] && !mecaPrism(R.joints[O.i]));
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
    const K = mecaKind(O.oi.mod || O.key), P = O.P;
    (byOrg.get(O.oi) || []).forEach(u => {
      const k = K[u.base]; if (!k) return;
      const m = u.meshes[0], bb = m.geometry.boundingBox, c = bb.getCenter(V3()), it = { m, k, e: INSP.exE.find(e => e.obj === m) || null, p0: m.position.clone() };
      if (k === 'crank') {                                                            // vilebrequin le plus proche (3 à 120°, rayon rc)
        const a = Math.round(Math.atan2(c.y, c.x) / (2 * Math.PI / 3)) * (2 * Math.PI / 3); it.c = [P.rc * Math.cos(a), P.rc * Math.sin(a)];
      }
      if (P.piv) it.c = P.piv[k === 'inter' || k === 'interhalf' ? 'inter' : k === 'in' ? 'in' : 'out'];            // bloc : chaque arbre tourne sur son axe, hors de celui de l'organe
      if (k === 'disc') it.sd = c.z < 17 ? 1 : -1;                                     // disque 1 décalé de +e, disque 2 de −e
      if (k === 'cone' && P.rond) it.rond = true;                                      // à ovaliser dès le repos
      if (['flex', 'cone', 'ring', 'cage'].includes(k)) souple(it, liste => mecaFlex(m, liste, k, P.rn[u.base], P));
      if (k === 'balls') souple(it, liste => mecaBilles(m, liste, P));
      // pièce portée par le générateur d'onde (bague extérieure, billes, peigne) : ses angles sont comptés dans son repère, qui tourne déjà de l'entrée
      for (let p = m.parent; p; p = p.parent) if (p === O.rot) it.wg = true;
      O.items.push(it);
    });
  });
  // Roulements des servomoteurs et de la vis : l'arbre qui les entraîne (rotor, ou écrou du même nom)
  const arbre = nom => (INSP.K.spin.find(s => s.nom === nom) || {}).o;
  L.filter(O => O.key === 'servo' || O.key === 'vis' || O.key === 'fha').forEach(O => (byOrg.get(O.oi) || []).forEach(u => {
    const k = mecaRoul(u.base), a = O.key === 'vis' ? arbre(/ecrou_vis/.test(u.base) ? 'vis.ecrou' : 'vis.cannelure') : O.rot, m = u.meshes[0];
    if (k && a && m.parent !== a) O.items.push({ m, k, a });                       // bague intérieure de l'actionneur creux : déjà dans le groupe de son rotor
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
  mecaSuite(L);
}
// Prépare d'avance les pièces souples du robot inspecté, une par tâche, la main rendue entre deux ; atelierCalme attend la fin (captures, tests)
async function mecaSuite(L) {
  const reste = L.flatMap(O => O.items).filter(it => it.tard); if (!reste.length) return;
  donTravail(1);
  try { for (const it of reste) { await souffle(0); if (INSP.meca !== L) return; if (it.tard) void it.f; } } finally { donTravail(-1); }
}
// Anneau souple à fibre neutre inextensible (rayon rn), ovalisé d'une amplitude radiale a au grand axe. Un point de la fibre à l'angle φ du grand axe
// se déplace de w = a cos 2φ vers l'extérieur et de v = −(a/2) sin 2φ le long de l'anneau (dv/dφ = −w : la fibre garde sa longueur) ; la section
// (une dent) reste normale à la fibre et tourne de β = (v − dw/dφ) / rn = (3a / 2rn) sin 2φ. Un sommet à la distance ρ − rn de la fibre :
// radial ρ + w, tangentiel s = v + (ρ − rn) β. En crémaillère, c'est la trajectoire des dents du brevet Harmonic Drive Systems US 7 694 607
// (x = ½mn(η − κ sin η), y = κmn(1 − cos η), η = 2φ, κ = 1) ; même loi dans Blender (meca_blender.anneau_souple). Rend [w, s, β].
function mecaOnde(a, rn, rho, phi) { const s2 = Math.sin(2 * phi), b = 1.5 * a / rn * s2; return [a * Math.cos(2 * phi), -0.5 * a * s2 + (rho - rn) * b, b]; }
// Place au repos [rayon, angle] du point (x, y) d'un anneau ovalisé d'amplitude a : mecaOnde inversée par itérations
function mecaRepos(x, y, a, rn) {
  let t = Math.atan2(y, x), r = Math.hypot(x, y);
  for (let it = 0; it < 5; it++) { const o = mecaOnde(a, rn, r, t), c = Math.cos(t), s = Math.sin(t), ex = x - ((r + o[0]) * c - o[1] * s), ey = y - ((r + o[0]) * s + o[1] * c); r += ex * c + ey * s; t += (ey * c - ex * s) / (r + o[0]); }
  return [r, t];
}
// Géométrie propre et compacte d'une pièce d'organe : seuls les sommets utilisés par son drawRange sont copiés (positions, et normales si nrm, en flottants)
function mecaCopie(m, nrm) {
  const s = m.geometry, P = s.attributes.position, N = s.attributes.normal, I = s.index.array;
  const start = s.drawRange.start, count = Math.min(s.drawRange.count, I.length - start);
  const map = new Int32Array(P.count).fill(-1), orig = [], tmp = new Uint32Array(count);
  let M = 0;
  for (let k = 0; k < count; k++) {
    const oi = I[start + k]; let ni = map[oi];
    if (ni < 0) { ni = M++; map[oi] = ni; orig.push(oi); }
    tmp[k] = ni;
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(M > 65535 ? tmp : new Uint16Array(tmp), 1));
  const copyAttr = (A, toFloat, div) => {
    const D = A.isInterleavedBufferAttribute ? A.data : null, src = D ? D.array : A.array, st = D ? D.stride : A.itemSize, of = D ? A.offset : 0, sz = A.itemSize;
    const dst = toFloat ? new Float32Array(M * sz) : new src.constructor(M * sz);
    for (let j = 0; j < M; j++) { const o = orig[j] * st + of, d = j * sz; for (let c = 0; c < sz; c++) dst[d + c] = src[o + c] / div; }
    return new THREE.BufferAttribute(dst, sz, toFloat ? false : A.normalized);
  };
  for (const k in s.attributes) {
    if (k === 'position') g.setAttribute('position', copyAttr(P, true, 1));
    else if (k === 'normal' && nrm) {
      const D = N.isInterleavedBufferAttribute ? N.data : null, src = D ? D.array : N.array;
      g.setAttribute('normal', copyAttr(N, true, src instanceof Int8Array ? 127 : src instanceof Int16Array ? 32767 : 1));
    } else g.setAttribute(k, copyAttr(s.attributes[k], false, 1));
  }
  g.setDrawRange(0, count);
  if (s.boundingBox) g.boundingBox = s.boundingBox.clone();
  if (s.boundingSphere) g.boundingSphere = s.boundingSphere.clone();
  return { g, pa: g.attributes.position.array, na: g.attributes.normal ? g.attributes.normal.array : null, M };
}
// Anneau souple (flexspline, bague extérieure du roulement souple, peigne) : le modèle est posé déformé, grand axe sur x. On retrouve, pour chaque sommet,
// sa place au repos (rayon ρ, angle θ) en inversant mecaOnde par itérations, et la part w de la flexion qu'il reçoit (1 ; sur la jupe de la flexspline, de 1
// au bord denté à 0 au fond : elle se déforme en cône). liste : géométries à libérer au prochain robot inspecté.
function mecaFlex(m, liste = MECA.geo, k = 'flex', rn = MECA.hd.rn.flexspline_dents, P = MECA.hd) {
  const rond = k === 'cone' && P.rond;      // jupe modélisée ronde : sa place au repos est celle du modèle
  const { g, pa, na, M } = mecaCopie(m, true), ru = new Float32Array(M), c0 = new Float32Array(M), s0 = new Float32Array(M), nx = new Float32Array(M), ny = new Float32Array(M), w = new Float32Array(M), d = P.d;
  const [zt, zd, rf, rp] = P.cone;
  for (let j = 0; j < M; j++) {
    const v = j * 3, x = pa[v], y = pa[v + 1];
    w[j] = k !== 'cone' ? 1 : Math.min(1, Math.max(0, (zd - pa[v + 2]) / (zd - zt))) * Math.min(1, Math.max(0, (Math.hypot(x, y) - rf) / (rp - rf)));
    const [r, t] = rond ? [Math.hypot(x, y), Math.atan2(y, x)] : mecaRepos(x, y, d * w[j], rn), o = rond ? [0, 0, 0] : mecaOnde(d * w[j], rn, r, t);
    const cb = Math.cos(o[2]), sb = Math.sin(o[2]);
    ru[j] = r; c0[j] = Math.cos(t); s0[j] = Math.sin(t); nx[j] = na[v] * cb + na[v + 1] * sb; ny[j] = na[v + 1] * cb - na[v] * sb;      // direction du sommet et normale au repos (la section a tourné de β)
  }
  m.geometry = g; liste.push(g); return { M, ru, c0, s0, nx, ny, w, rn, d, last: null };
}
// mat : rotation de la matière de l'anneau ; ell : angle du grand axe (tous deux dans le repère du parent de la pièce).
// Refait à chaque image où le robot bouge, sur tous les sommets des anneaux souples (190 000 dans l'inspecteur du 6 axes) : aucun appel trigonométrique par sommet. Les angles θ + mat et
// φ = θ + mat − ell viennent des sinus et cosinus au repos par les formules d'addition ; β, quelques centièmes de radian, par développement limité (reste < 1e-11).
function mecaDeform(F, g, mat, ell) {
  if (F.last && F.last[0] === mat && F.last[1] === ell) return; F.last = [mat, ell];
  const pa = g.attributes.position.array, na = g.attributes.normal.array, d = F.d, rn = F.rn, M = F.M, { ru, c0, s0, nx, ny, w } = F;
  const cm = Math.cos(mat), sm = Math.sin(mat), ce = Math.cos(mat - ell), se = Math.sin(mat - ell);
  for (let j = 0, v = 0; j < M; j++, v += 3) {
    const x = c0[j], y = s0[j], r = ru[j], a = d * w[j], c = x * cm - y * sm, sn = y * cm + x * sm, cp = x * ce - y * se, sp = y * ce + x * se;
    const s2 = 2 * sp * cp, b = 1.5 * a / rn * s2, R = r + a * (1 - 2 * sp * sp), s = -0.5 * a * s2 + (r - rn) * b;
    pa[v] = R * c - s * sn; pa[v + 1] = R * sn + s * c;
    const b2 = b * b, sb = b * (1 - b2 / 6 * (1 - b2 / 20)), cb = 1 - b2 / 2 * (1 - b2 / 12), ux = nx[j], uy = ny[j], px = ux * cm - uy * sm, py = uy * cm + ux * sm;
    na[v] = px * cb - py * sb; na[v + 1] = py * cb + px * sb;
  }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}
// Billes du roulement souple : chacune reste ronde (simple translation) ; son centre est le point du peigne au rayon des billes, sur l'ellipse
function mecaBilles(m, liste = MECA.geo, P = MECA.hd) {
  const { g, pa, M } = mecaCopie(m, false), n = P.nb, pas = 2 * Math.PI / n, d = P.d, rb = P.rb;
  const kb = new Int16Array(M), lo = Array.from({ length: n }, () => [Infinity, Infinity]), hi = Array.from({ length: n }, () => [-Infinity, -Infinity]);
  for (let j = 0; j < M; j++) {
    const x = pa[j * 3], y = pa[j * 3 + 1], k = ((Math.round(Math.atan2(y, x) / pas) % n) + n) % n; kb[j] = k;
    lo[k][0] = Math.min(lo[k][0], x); lo[k][1] = Math.min(lo[k][1], y); hi[k][0] = Math.max(hi[k][0], x); hi[k][1] = Math.max(hi[k][1], y);
  }
  const cx = lo.map((l, k) => (l[0] + hi[k][0]) / 2), cy = lo.map((l, k) => (l[1] + hi[k][1]) / 2), rho = new Float32Array(n), th = new Float32Array(n);
  for (let k = 0; k < n; k++) [rho[k], th[k]] = mecaRepos(cx[k], cy[k], d, rb);
  const ox = new Float32Array(M), oy = new Float32Array(M);
  for (let j = 0; j < M; j++) { ox[j] = pa[j * 3] - cx[kb[j]]; oy[j] = pa[j * 3 + 1] - cy[kb[j]]; }
  m.geometry = g; liste.push(g); return { M, kb, ox, oy, rho, th, d, rb, X: new Float32Array(n), Y: new Float32Array(n), last: null };
}
function mecaBillesMaj(F, g, mat, ell) {
  if (F.last && F.last[0] === mat && F.last[1] === ell) return; F.last = [mat, ell];
  const pa = g.attributes.position.array, d = F.d, rb = F.rb, n = F.rho.length, X = F.X, Y = F.Y, M = F.M;
  for (let k = 0; k < n; k++) {
    const t = F.th[k] + mat, r = F.rho[k], ph = t - ell, s2 = Math.sin(2 * ph), b = 1.5 * d / rb * s2;
    const R = r + d * Math.cos(2 * ph), s = -0.5 * d * s2 + (r - rb) * b, c = Math.cos(t), sn = Math.sin(t);
    X[k] = R * c - s * sn; Y[k] = R * sn + s * c;
  }
  for (let j = 0; j < M; j++) { const v = j * 3, k = F.kb[j]; pa[v] = X[k] + F.ox[j]; pa[v + 1] = Y[k] + F.oy[j]; }
  g.attributes.position.needsUpdate = true;
}
// Position d'une pièce avant le mouvement du mécanisme : sa place, plus l'écart de la vue éclatée du moment
function mecaBase(it, out) {
  const e = it.e; if (!e) return out.copy(it.p0);
  return out.copy(e.base).addScaledVector(e.dir, e.dist * inspExW(e, inspW()));
}
const _mb = new THREE.Vector3();
// Pièce qui tourne de a sur un axe parallèle à celui de l'organe, passant par it.c : rotation de la pièce, puis translation qui garde l'axe en place
function mecaPivote(it, a) {
  const [cx, cy] = it.c, ca = Math.cos(a), sa = Math.sin(a);
  it.m.rotation.z = a; mecaBase(it, _mb); it.m.position.set(_mb.x + cx - (ca * cx - sa * cy), _mb.y + cy - (sa * cx + ca * cy), _mb.z);
}
// q : angles des axes (degrés ou mm) ; Δq par rapport à la pose de repos INSP.q0. Bloc du Delta : angle vrai de l'axe, comme dans l'atelier (les taraudages de sa bride de
// sortie sont en face des vis du bras)
function mecaApply(q) {
  if (!INSP.meca) return; const q0 = INSP.q0;
  const repos = (it, mat, ell) => it.tard && !mat && !ell && !it.rond;      // pièce souple pas encore préparée et mécanisme au repos : la géométrie du modèle est déjà la bonne
  INSP.meca.forEach(O => {
    if (!O.on || O.key === 'servo' || O.key === 'vis') return;
    const RV = O.P, out = O.s * O.etage * (O.key === 'bloc' ? q[O.i] : q[O.i] - q0[O.i]) * DEG, inn = O.key === 'hd' || O.key === 'fha' ? -RV.N * out : RV.N * out, phi = -RV.Np * out, cg = RV.rb ? mecaCage(inn, out, RV) : 0;
    O.tin = inn; O.tout = out; if (O.rot) O.rot.rotation.z = inn;
    O.items.forEach(it => {
      if (it.a) return;                                                                // roulement d'arbre : plus bas
      const m = it.m, f = it.wg ? inn : 0;                                            // f : rotation du repère de la pièce (générateur d'onde), retirée à toute pièce qui tourne à une autre vitesse
      if (O.key === 'bloc' && it.c) mecaPivote(it, { out, half: out / 2, in: inn, inter: -inn * RV.Z1 / RV.Z2, interhalf: -inn * RV.Z1 / RV.Z2 / 2 }[it.k] || 0);
      else if (it.k === 'out') m.rotation.z = out - f;
      else if (it.k === 'half') m.rotation.z = out / 2 - f;
      else if (it.k === 'in') m.rotation.z = inn;
      else if (it.k === 'flex' || it.k === 'cone' || it.k === 'ring') { if (m.visible && !repos(it, out - f, inn - f)) mecaDeform(it.f, m.geometry, out - f, inn - f); }    // la bague extérieure suit la flexspline
      else if (it.k === 'cage') { if (m.visible && !repos(it, cg - f, inn - f)) mecaDeform(it.f, m.geometry, cg - f, inn - f); }
      else if (it.k === 'balls') { if (m.visible && !repos(it, cg - f, inn - f)) mecaBillesMaj(it.f, m.geometry, cg - f, inn - f); }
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
  INSP.meca.forEach(O => O.items.forEach(it => { if (it.a) it.m.rotation.z = it.k * it.a.rotation.z; }));
}
// Vitesses lisibles à l'écran pour la fiche d'un organe : rapport du modèle et sens
function mecaInfo(org) {
  const O = INSP.meca && INSP.meca.find(o => o.oi === org); if (!O) return null;
  const P = O.P, reel = (MECA_RAPPORT[INSP.R.id] || [])[O.i], ecart = N => reel && reel !== Math.round(N) ? ` Rapport réel de cet axe (déduit) : ${reel}.` : '';
  const E = O.pair ? O.pair.etage : O.etage, ek = Math.abs(E), Z = `${LR_J4.z1}/${LR_J4.z2} (déduit)`;      // axe 4 du LR Mate : étage d'engrenages après le réducteur
  if (O.key === 'hd') return { N: P.N, txt: `Rapport du modèle : ${P.N} (couronne ${P.zc} dents, flexspline ${P.zf}). La sortie tourne en sens inverse du générateur d’onde. Les billes du roulement souple et leur peigne tournent à ${fr(mecaCage(1, -1 / P.N, P), 2)} fois la vitesse de la came, dans son sens ; sa bague extérieure, frettée dans la flexspline, prend l’ellipse mais tourne avec la flexspline.${ek !== 1 ? ` Un étage d’engrenages ${Z} suit : cette sortie tourne ${fr(ek, 2)} fois plus vite que l’avant-bras, en sens inverse.` : ''}${ecart(P.N)}` };
  if (O.key === 'fha') return { N: P.N, txt: `Rapport du modèle : ${P.N} (couronne ${P.zc} dents, flexspline ${P.zf}). Le rotor et la came font ${P.N} tours pendant que la bride de sortie en fait un, en sens inverse. À l’écran, la bride paraît donc lente : c’est le vrai rapport.` };
  if (O.key === 'bloc') return { N: P.N, txt: `Rapport du modèle : ${fr(P.N, 2)} (${P.Z2}/${P.Z1} × ${P.Z4}/${P.Z3}, deux étages d’engrenages droits : Z1 = ${P.Z1} et Z2 = ${P.Z2} relevés dans le manuel d’ABB, Z3 et Z4 déduits). L’arbre intermédiaire tourne ${fr(P.Z2 / P.Z1, 2)} fois moins vite que le moteur et en sens inverse ; la sortie tourne dans le sens du moteur.` };
  if (O.key === 'rv') return { N: P.N, txt: `Rapport du modèle : ${fr(P.N, 1)} (1 + ${P.Zp}/${P.Zs} × ${P.Np}). Les vilebrequins tournent ${P.Np} fois plus vite que la sortie, les disques orbitent de ${fr(P.e, 1)} mm.` };
  if (O.key === 'servo' && O.oi.train && O.i === 4) { const N = O.pair ? O.pair.P.N : MECA.hd.N; return { N, txt: `Relié au réducteur harmonique de l’axe 5 par un renvoi conique 1:1 et une courroie crantée 16/16 dans la joue −y de la chape (schéma déduit) : il tourne ${fr(N, 0)} fois plus vite que l’articulation.` }; }
  if (O.key === 'servo' && O.oi.train) { const N = (O.pair ? O.pair.P.N : MECA.hd.N) / ecoPoignetR; return { N, txt: `Relié au réducteur harmonique de l’axe 6 par un renvoi conique 1:1, une courroie crantée 16/35 dans la joue +y de la chape et le couple conique 28/13 du poignet (schéma déduit) : il tourne ${fr(N, 0)} fois plus vite que l’articulation, et tourne aussi quand l’axe 5 bouge.` }; }
  if (O.key === 'servo' && O.pair) return { N: O.pair.P.N * ek, txt: `Accouplé au ${O.pair.key === 'hd' ? 'réducteur harmonique' : 'réducteur RV'} de l’axe ${O.i + 1}${ek !== 1 ? `, suivi d’un étage d’engrenages ${Z}` : ''} : il tourne ${fr(O.pair.P.N * ek, O.pair.key === 'hd' ? 0 : 1)} fois plus vite que l’articulation.${ecart(O.pair.P.N * ek)}` };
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
// ----- Contrôle des transmissions : ce qui est monté ensemble tourne ensemble, au rapport des dents et dans le bon sens -----
// Rotation (vecteur en degrés, repère du monde) de chaque pièce du robot inspecté par rapport au segment qui la porte, quand l'axe i tourne de 1° (ou avance de 1 mm) : lue sur les matrices, et sur
// les sommets des pièces souples, dont la géométrie est refaite. Rien n'est demandé aux lois de mecaApply. segs : rotation de chaque segment dans le monde.
function mecaTours(i) {
  const q0 = INSP.q0, q1 = q0.slice(); q1[i] += 1; const SG = []; INSP.root.traverse(o => { if (o.userData.seg !== undefined) SG.push(o); });
  const M = []; INSP.units.forEach(u => u.meshes.forEach(m => { if (m.isInstancedMesh) return; let s = m; while (s && s.userData.seg === undefined) s = s.parent; M.push({ u, m, s: s || INSP.root }); }));
  INSP.meca.forEach(O => O.items.forEach(it => { if ('f' in it) void it.f; }));                            // géométries propres prêtes : les mêmes sommets avant et après
  const Q = o => o.getWorldQuaternion(new THREE.Quaternion()), rel = e => Q(e.s).invert().multiply(Q(e.m)), souples = new Set(INSP.meca.flatMap(O => O.items.filter(it => 'f' in it).map(it => it.m)));
  const pose = q => { inspPose(0, q); inspSpin(q); INSP.root.updateMatrixWorld(true); }, xy = m => m.geometry.attributes.position.array.slice();
  const vec = (a, b) => { const d = b.clone().multiply(a.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const s = Math.hypot(d.x, d.y, d.z), k = s > 1e-12 ? 2 * Math.atan2(s, d.w) / s / DEG : 0; return V3(d.x, d.y, d.z).multiplyScalar(k); };
  pose(q0); const a = M.map(rel), sa = SG.map(Q); M.forEach(e => { if (souples.has(e.m)) e.p = xy(e.m); });
  pose(q1); const segs = SG.map((o, k) => ({ o, v: vec(sa[k], Q(o)) }));
  const L = M.map((e, k) => {
    const v = vec(a[k], rel(e));
    if (e.p) { let c = 0, s = 0; const p = e.p, r = e.m.geometry.attributes.position.array; for (let j = 0; j < p.length; j += 3) { c += p[j] * r[j] + p[j + 1] * r[j + 1]; s += p[j] * r[j + 1] - p[j + 1] * r[j]; } v.add(V3(0, 0, Math.atan2(s, c) / DEG).applyQuaternion(rel(e))); }
    return { u: e.u, v: v.applyQuaternion(Q(e.s)) };
  });
  pose(q0); return { L, segs };
}
// Attendu, écrit ici à part : N = Zf / (Zc − Zf) d'après les dents de la fiche ; sortie = segment mené (axe 4 du 6 axes : × −48/22, le pignon de 22 dents vissé sur la sortie mène la roue de 48 de l'avant-bras) ; entrée = −N × sortie ; moteurs, poulies, pignons et arbres d'une même chaîne à la même vitesse
const MECA_ESSAI = {
  sortie: /^(sortie|vis_sortie|bride_sortie|vis_bride|joint_torique_sortie|rouleaux_croises_bague_int|tube_central|vis_flexspline|flexspline_(dents|jupe|graisse)|roulement_souple_bague_ext|arbre_sortie|roue_z4|clavette_z4|roulement_sortie_bague_int)$/,
  entree: /^(came_elliptique|moyeu_entree|oldham|rondelle_frottement|circlip|ecrou_came|roulement_souple_bague_int|arbre|arbre_moteur|aimant|culasse_rotor|rotor_bague|moteur_(culasse|aimants|aimants_s|roulement_bague_int)|capteur_rotor|codeur_(disque|moyeu|piste|aimant)|frein_(disque|moyeu|garniture)|roulement_(avant|arriere)_bague_int|douille_arbre|piece)$/,      // piece : l'arbre prolongé du moteur 4
  demi: /^roulement_(avant|arriere)_(billes|cage)$/, sortieDemi: /^(rouleaux_croises_rouleaux|roulement_rouleaux|roulement_sortie_(billes|cage))$/, inter: /^(arbre_intermediaire|roue_z2|clavette_z2|roulement_inter_bague_int)$/, interDemi: /^roulement_inter_(billes|cage)$/, onde: /^roulement_souple_(billes|cage|cage_graisse)$/ };
TESTS_ECRAN.push(add => {
  if (!T.ok) return; const e0 = UI.ecran, r0 = cur.id, E = MECA_ESSAI;
  try {
    ROBOTS.forEach(R => {
      if (INSP.on) inspClose(); INSP.R = null; inspOpen(R); INSP.peelTo = null; let n = 0; const faux = [], fiches = [];
      if (!INSP.on) return add(`Intérieur, ${R.name} : pièces en prise`, false, 'l’inspecteur ne s’ouvre pas');
      const voir = (nom, axe, v, k, w, tol = 0.02) => { n++; if (v.distanceTo(w) > tol * Math.max(1, w.length())) faux.push(`axe ${axe + 1}, ${nom} : ${fr(v.dot(k), 2)} au lieu de ${fr(w.dot(k), 2)}`); };
      R.joints.forEach((J, i) => {
        const { L, segs } = mecaTours(i), nul = V3(), org = o => L.filter(e => e.u.org === o), de = k => L.filter(e => !e.u.org && e.u.key === k), bon = new Set();
        const suit = (nom, P, k, w, tol) => { P.forEach(e => { bon.add(e); voir(nom, i, e.v, k, w, tol); }); return P.length; };
        INSP.meca.filter(O => O.i === i && ['hd', 'fha', 'bloc'].includes(O.key)).forEach(O => {
          const P = O.P, N = O.key === 'bloc' ? P.Z2 / P.Z1 * P.Z4 / P.Z3 : P.zf / (P.zc - P.zf), z = V3(0, 0, 1).applyQuaternion(O.g.getWorldQuaternion(new THREE.Quaternion()));
          let porte = O.g; while (porte && porte.userData.seg === undefined) porte = porte.parent; const vp = (segs.find(s => s.o === porte) || { v: nul }).v;
          const etage = R.id === 'r6' && i === 3 ? -48 / 22 : 1, mene = segs.map(s => s.v.clone().sub(vp)).reduce((m, v) => Math.abs(v.dot(z)) > Math.abs(m.dot(z)) + 1e-6 ? v : m, nul.clone()), out = mene.clone().multiplyScalar(etage), entree = out.clone().multiplyScalar(O.key === 'bloc' ? N : -N);
          const F = org(O.oi), M = L.filter(e => e.u.org && e.u.org.key === 'servo' && e.u.org.i === i), poignet = R.id === 'r6' && i > 3, role = (re, w, tol) => suit(O.oi.mod, F.filter(e => re.test(e.u.base || e.u.key)), z, w, tol);
          if (Math.abs(mene.length() - 1) > 1e-3) faux.push(`axe ${i + 1} : segment mené introuvable`);
          role(E.sortie, out, 0.07); role(E.entree, entree); role(E.sortieDemi, out.clone().multiplyScalar(0.5)); role(E.demi, entree.clone().multiplyScalar(0.5));
          if (O.key === 'bloc') { const m = out.clone().multiplyScalar(-P.Z4 / P.Z3); role(E.inter, m); role(E.interDemi, m.clone().multiplyScalar(0.5)); }
          else { const c = entree.clone().multiplyScalar((1 - P.Dw / (2 * P.rb)) / 2).addScaledVector(out, (1 + P.Dw / (2 * P.rb)) / 2); role(E.onde, c, 0.03); }
          if (!poignet) { suit('moteur', M.filter(e => E.entree.test(e.u.base || e.u.key)), z, entree); suit('roulements du moteur', M.filter(e => E.demi.test(e.u.base)), z, entree.clone().multiplyScalar(0.5)); }
          if (etage !== 1 && !suit('pignon de 22 dents', de('lr_engrenage_j4').filter(e => e.u.seg === 3), z, out)) faux.push('axe 4 : pignon de 22 dents introuvable');
          if (R.id === 'r3' && i === 2) suit('poulie', de('r3_poulie'), z, out);
          if (R.id === 'r6' && i === 2) suit('poulies et arbre de la courroie', [...de('lr_poulie_j3'), ...de('lr_arbre_poulie_j3')], z, entree);
          if (poignet) {      // renvois coniques 16 / 16, courroies 16 / 16 et 16 / 35, couple conique 28 / 13 ; axes de rotation : x pour les moteurs, y pour les arbres des joues
            const X = V3(1, 0, 0).applyQuaternion(porte.getWorldQuaternion(new THREE.Quaternion())), G = segs.find(s => s.o.userData.seg === 4).o, x4 = V3(1, 0, 0).applyQuaternion(G.getWorldQuaternion(new THREE.Quaternion())), y4 = V3(0, 1, 0).applyQuaternion(G.getWorldQuaternion(new THREE.Quaternion()));
            const w = i === 4 ? N : N * 13 / 28 * 35 / 16, tous = [...de('lr_renvoi_moteur'), ...de('lr_arbre_renvoi'), ...de('poulie_crantee'), ...de('lr_arbre_j5'), ...de('arbre_j6'), ...de('renvoi_conique')], sur = (P, a, v) => P.filter(e => Math.abs(e.v.dot(a) - v) < 0.02 * Math.abs(v));
            suit('moteur', M.filter(e => E.entree.test(e.u.base || e.u.key)), x4, x4.clone().multiplyScalar(w)); suit('roulements du moteur', M.filter(e => E.demi.test(e.u.base)), x4, x4.clone().multiplyScalar(w / 2));
            const vu = [sur(de('lr_renvoi_moteur'), x4, w).length, sur(de('lr_renvoi_moteur'), y4, i === 4 ? -w : w).length, sur(de('lr_arbre_renvoi'), y4, i === 4 ? -w : w).length, sur(de('poulie_crantee'), y4, i === 4 ? -w : w).length, i === 4 ? sur(de('lr_arbre_j5'), y4, -w).length : sur(de('arbre_j6'), y4, w * 16 / 35).length, i === 4 ? 1 : sur(de('renvoi_conique'), X, -N).length, i === 4 ? 1 : sur(de('renvoi_conique'), y4, w * 16 / 35).length], but = i === 4 ? [1, 1, 1, 2, 1, 1, 1] : [1, 1, 1, 1, 1, 1, 1];
            n += vu.length; if (vu.join() !== but.join()) faux.push(`axe ${i + 1}, renvois et poulies : ${vu.join('-')} au lieu de ${but.join('-')}`); tous.forEach(e => bon.add(e));
          }
          // la fiche dit le rapport de l'image
          const S = INSP.meca.find(S => S.key === 'servo' && S.i === i), mi = [mecaInfo(O.oi), S && mecaInfo(S.oi)], att = [N, i === 5 && R.id === 'r6' ? N * 13 / 28 * 35 / 16 : N * Math.abs(etage)];
          mi.forEach((m, k) => { if (S || !k) { n++; if (!m || Math.abs(m.N - att[k]) > 0.01 * att[k] || !m.txt.includes(fr(att[k], O.key === 'bloc' ? 2 : 0))) fiches.push(`axe ${i + 1}, ${k ? 'moteur' : 'réducteur'} : ${m ? fr(m.N, 1) : 'rien'} au lieu de ${fr(att[k], 1)}`); } });
        });
        if (R.id === 'scara' && i > 1) {      // vis à billes cannelée : pas de 20 mm, poulies 16 / 40 ; tourner l'outil fait tourner les deux écrous
          const z = V3(0, 0, 1), w = i === 2 ? 360 / 20 : 1, V = L.filter(e => e.u.org && e.u.org.key === 'vis'), M = k => L.filter(e => e.u.org && e.u.org.key === 'servo' && e.u.org.i === k);
          suit('écrou de vis', V.filter(e => /^(ecrou_vis|poulie_vis|billes_vis)$/.test(e.u.base)), z, z.clone().multiplyScalar(w)); suit('écrou de cannelure', V.filter(e => /^(ecrou_cannelure|poulie_cannelure)$/.test(e.u.base)), z, z.clone().multiplyScalar(i === 2 ? 0 : 1));
          suit('moteur de la vis', M(2).filter(e => E.entree.test(e.u.base || e.u.key)), z, z.clone().multiplyScalar(2.5 * w)); suit('moteur de la cannelure', M(3).filter(e => E.entree.test(e.u.base || e.u.key)), z, z.clone().multiplyScalar(i === 2 ? 0 : 2.5));
          suit('roulements du moteur de la vis', M(2).filter(e => E.demi.test(e.u.base)), z, z.clone().multiplyScalar(1.25 * w)); suit('roulements du moteur de la cannelure', M(3).filter(e => E.demi.test(e.u.base)), z, z.clone().multiplyScalar(i === 2 ? 0 : 1.25));
          suit('frein', L.filter(e => e.u.org && e.u.org.key === 'frein' && E.entree.test(e.u.base || e.u.key)), z, z.clone().multiplyScalar(2.5 * w));
        }
        // aucun organe ne tourne sans être contrôlé (la vis du SCARA : ses écrous seulement)
        const oublis = L.filter(e => e.u.org && e.u.org.i === i && e.v.length() > 0.05 && !bon.has(e) && e.u.org.key !== 'vis'); if (oublis.length) faux.push(`axe ${i + 1}, sans contrôle : ${[...new Set(oublis.map(e => e.u.base || e.u.key))].join(', ')}`);
      });
      add(`Intérieur, ${R.name} : pièces en prise au bon rapport et dans le bon sens`, n > 20 && !faux.length, faux.length ? [...new Set(faux)].slice(0, 4).join(' ; ') + (faux.length > 4 ? ` ; … (${faux.length} écarts)` : '') : n + ' mesures');
      add(`Intérieur, ${R.name} : les fiches disent le rapport de l’image`, !fiches.length, fiches.join(' ; '));
    });
  } finally { if (INSP.on) inspClose(); if (cur.id !== r0) selectRobot(r0); inspOpen(cur); inspClose(); ecranSet(e0); }
});

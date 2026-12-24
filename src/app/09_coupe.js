// ---------- Écorché en coupe : les carters sont coupés au lieu de passer en verre (robots FANUC le 2026-12-10, bras 2R et Delta le 2026-12-21) ----------
// Chaque segment (groupe userData.seg) est coupé par le plan qui contient son axe principal (COUPE : un point et une direction dans le
// repère du segment) et qui fait face à la caméra : la moitié du côté de la caméra disparaît, et le plan suit la caméra à chaque image.
// Un groupe qui a son propre plan le donne dans userData.coupeAxe (les bras du Delta : chacun est coupé par son axe).
// Ne sont coupées que les pièces des modèles des robots (glbPiece : userData.coupe), celles des robots dessinés en code (« alu », « carbone ») et
// les petites pièces posées sur les carters (vis, bouchons, repères : « pose »). Les organes, la gaine annelée des câbles et le reste demeurent entiers, et opaques : rien n'est en verre.
// Section : face arrière vue à travers la coupe.
//   - carter de fonderie dessiné plein par la CAO (« cao ») : bande de paroi de COUPE[id].paroi mm (déduite, la même que dans l'inspecteur,
//     docs/INTERIEURS.md § 6) en aluminium brut, puis l'intérieur de fonderie brut (déduit), mat : éclairé par la normale géométrique (ni la
//     carte des arêtes, ni le grain de la peinture), plus sombre à mesure qu'on s'éloigne de la coupe ;
//   - coque réelle (capot du bras 2 du SR-3iA sur le site, « coque ») et pièces pleines : toute la section, de la couleur de la matière ;
//   - coque de fonderie réelle (socle, coffret, plaque arrière, bras 1 et couvercle J2 du SR-3iA sur le site, « fonte ») : comme « coque », mais la section
//     est en aluminium brut, comme la bande de paroi des carters de la CAO ; son intérieur (fonte_brute) est la peau intérieure de la coque.
// La CAO assemble des solides qui se touchent : deux faces confondues, l'une vue de face (l'autre solide), l'autre de dos (la paroi). La
// face de dos est avancée d'un cheveu (gl_FragDepth, comme polygonOffset) : la paroi l'emporte, sans moirage.
// Le Schéma garde la main (tout translucide) ; le projecteur des leçons garde ses doubles atténués, entiers.
const COUPE = {
  r2: { paroi: 0, segs: { 0: [[0, 0, 90], [0, 0, 1]], 1: [[100, 0, 213.4], [1, 0, 0]], 2: [[75, 0, 248.9], [1, 0, 0]] } },         // bras 2R : pièces usinées pleines (« alu »)
  delta: { paroi: 0, segs: { 0: [[0, 0, 60], [0, 0, 1]], 1: [[0, 0, 0], [0, 1, 0]], 2: [[0, 0, 0], [0, 1, 0]], 3: [[0, 0, 0], [0, 1, 0]] } },   // bâti et capot ; blocs, par l'axe des bras (chaque bras a son plan : coupeAxe)
  scara: { paroi: 3.2, segs: { 0: [[0, 0, 300], [0, 0, 1]], 1: [[125, 0, 27], [1, 0, 0]], 2: [[100, 0, 106], [1, 0, 0]] } },
  r3: { paroi: 2.4, segs: { 0: [[0, 0, 66], [0, 0, 1]], 1: [[90, 0, 152], [1, 0, 0]], 2: [[75, 0, 234], [1, 0, 0]] } },           // SR-3iA à 0,75
  r6: { paroi: 3.2, segs: { 0: [[0, 0, 85], [0, 0, 1]], 1: [[0, 0, 280], [0, 0, 1]], 2: [[0, 0, 142], [0, 0, 1]], 3: [[7, 0, 12], [1, 0, 0]],
    4: [[74, 0, 7], [1, 0, 0]], 5: [[0, 0, 0], [1, 0, 0]] } },
};
const COUPE_FONTE = new Set(['jaune_fanuc', 'gris_fonte', 'noir_mat', 'noir_moteur']);  // carters de fonderie peints : paroi et intérieur brut
const COUPE_ENTIER = new Set(['caoutchouc']);       // dans la CAO d'un segment (« cao »), c'est la gaine annelée des câbles : jamais coupée (joints, bouchons : coupés)
const COUPE_ALU = [0.71, 0.72, 0.74], COUPE_CARBONE = [0.2, 0.21, 0.23], COUPE_RESINE = [0.58, 0.59, 0.61], COUPE_DEDANS = [0.7, 0.71, 0.72];  // à l'écran (sRGB) : section en aluminium brut, en carbone, en résine ; intérieur de fonderie
const COUPE_OPAQUE = new Map();                                                         // matière d'origine → double opaque (partagé entre robots)
const coupeOn = R => ecorche && !schema && !!COUPE[R.id];

// Matières des pièces d'un robot : double atténué du projecteur des leçons, matière coupée ou opaque de l'écorché en coupe, sinon d'origine
function partsMat(R) {
  const cut = coupeOn(R); if (cut) coupePrep(R);
  R.parts.forEach(p => { p.o.material = R.spot && !R.spot.includes(p.seg) ? p.m1 : cut && p.c0 ? p.c0 : p.m0; });
  const C = R.kit.coupe; if (C) C.extra.forEach(e => { e.o.material = cut ? e.c0 : e.m0; });     // hors de R.parts (six pans des vis)
  const X = R.kit.schema || (schema ? schemaPrep(R) : null); if (X) X.forEach(e => { if (schema) e.o.material = e.s; else if (e.o.material === e.s) e.o.material = e.m0; });
  if (!R.hitOn) R.hitMats = null;                                           // le choc (hitFx) relira les matières en place
}
// Schéma : applyLook rend translucides les matières de l'atelier et des modèles réalistes ; les pièces du robot faites d'une autre matière (postes : pince, tuyaux d'air, creux des vis, plaque
// imprimée) prennent un double aussi transparent. La matière d'origine, partagée avec les ateliers, ne change pas. Les tracés du schéma (squelette, axes, repères) gardent la leur.
const SCHEMA_O = 0.16, SCHEMA_MAT = new Map();
function schemaPrep(R) {
  const K = R.kit, dans = new Set(R.parts.map(p => p.o)), aides = new Set([...K.sk, ...K.triads, ...K.arcs.map(a => a && a.g), ...K.arrows.map(a => a && a.g), ...K.motors.map(m => m.grp)]), L = K.schema = [];
  const voir = o => {
    if (aides.has(o) || o.userData.fbSkin) return;
    const m = o.material; if (o.isMesh && !dans.has(o) && !Array.isArray(m) && !m.isMeshBasicMaterial && !K.rings.includes(m)) L.push({ o, m0: m, s: schemaMat(m) });
    o.children.forEach(voir);
  };
  voir(R.body.root); return L;
}
function schemaMat(m) {
  let s = SCHEMA_MAT.get(m); if (s) return s;
  s = m.clone(); s.transparent = true; s.opacity = (m.userData.o0 || (m.transparent ? m.opacity : 1)) * SCHEMA_O; s.depthWrite = false;
  if (!m.polygonOffset) { s.polygonOffset = true; s.polygonOffsetFactor = 4; s.polygonOffsetUnits = 200; }      // comme applyLook : un cheveu derrière, pour les pièces emboîtées
  SCHEMA_MAT.set(m, s); return s;
}
// Une fois par modèle : plans des segments, matière de chaque pièce dans l'écorché en coupe (p.c0 ; null : la matière d'origine). Les mailles
// posées sur un carter coupé mais absentes de R.parts (six pans creux des vis pxVis, en matière des postes) sont coupées aussi, sans section (C.extra).
function coupePrep(R) {
  const K = R.kit; if (K.coupe) return;
  const D = COUPE[R.id], segs = new Map(), axes = new Map(), orgs = new Set(K.motors.map(m => m.grp)), C = K.coupe = { segs: [], mats: [], extra: [] }, faits = new Map();
  R.body.root.traverse(o => {
    const s = o.userData.seg, x = o.userData.coupeAxe, a = x || (s !== undefined && !segs.has(s) && D.segs[s]);      // coupeAxe : plan propre à un groupe, à la place de celui de son segment
    if (a) { const c = { g: o, o: V3(...a[0]), d: V3(...a[1]).normalize(), n: V3(0, -1, 0), plane: new THREE.Plane(), U: { value: new THREE.Vector4(0, 0, 1, 1e7) } }; if (x) axes.set(o, c); else segs.set(s, c); C.segs.push(c); }
  });
  // Pour une maille : sa nature de pièce coupée (userData.coupe du plus proche parent, null dans un organe : jamais coupé) et le plan de son segment
  const ou = o => {
    let piece = null;
    for (let x = o; x; x = x.parent) {
      if (orgs.has(x)) return [null, null];
      if (!piece && x.userData.coupe) piece = x.userData.coupe;
      if (axes.has(x)) return [piece, axes.get(x)];
      if (x.userData.seg !== undefined) return [piece, segs.get(x.userData.seg) || null];
    }
    return [piece, null];
  };
  const verre = new Set([...LOOK_VERRE].map(k => T.M[k]).filter(Boolean));
  R.parts.forEach(p => {
    const [piece, c] = ou(p.o), m = p.m0, nom = (m.name || '').replace(/\|carter$/, '');
    if (piece === 'verre') p.c0 = null;                                       // reste en verre : le soufflet des ressorts du Delta, qui cache son ressort
    else if (piece === 'entier') p.c0 = (m.userData.glb && m.userData.carter) || verre.has(m) ? coupeOpaque(m) : null;      // posée sur une pièce coupée, mais jamais coupée : la prise du câble de la baie du Delta, au bout de son câble
    else if (piece && c && !(piece === 'cao' && COUPE_ENTIER.has(nom))) {
      const fonte = COUPE_FONTE.has(nom), eclaire = m.isMeshStandardMaterial || m.isMeshPhongMaterial;      // section : il faut la normale (vNormal)
      const mode = !eclaire || /^decal\||^noir_marquage/.test(nom) ? 'surface' : piece === 'cao' && fonte ? 'creux' : 'plein';
      const sec = piece === 'alu' ? COUPE_ALU : piece === 'carbone' ? COUPE_CARBONE : piece === 'coque' && (fonte || nom === 'resine_brute') ? COUPE_RESINE : piece === 'cao' && fonte || piece === 'fonte' && (fonte || nom === 'fonte_brute') ? COUPE_ALU : null;
      const k = m.uuid + '|' + C.segs.indexOf(c) + '|' + mode + '|' + sec;
      if (!faits.has(k)) { const cm = coupeMat(m, c, mode, sec, D.paroi); faits.set(k, cm); C.mats.push(cm); }
      p.c0 = faits.get(k);
    } else p.c0 = (m.userData.glb && m.userData.carter) || verre.has(m) ? coupeOpaque(m) : null;
  });
  const dans = new Set(R.parts.map(p => p.o));
  R.body.root.traverse(o => {
    if (!o.isMesh || dans.has(o) || Array.isArray(o.material)) return;
    const [piece, c] = ou(o); if (!piece || piece === 'entier' || !c) return;
    const m = o.material, k = m.uuid + '|' + C.segs.indexOf(c) + '|surface|null';
    if (!faits.has(k)) { const cm = coupeMat(m, c, 'surface', null, D.paroi); faits.set(k, cm); C.mats.push(cm); }
    C.extra.push({ o, m0: m, c0: faits.get(k) });
  });
}
// Matière d'origine telle qu'avant l'écorché : opaque (ou son opacité propre), décalage de profondeur d'origine
function coupeEtat(m, base) {
  const o0 = base.userData.o0 ?? 1, po = base.userData.po0;
  m.transparent = o0 < 1; m.opacity = o0; m.depthWrite = o0 >= 1;
  if (po) { m.polygonOffset = po[0]; m.polygonOffsetFactor = po[1]; m.polygonOffsetUnits = po[2]; }
}
function coupeCle(base) { return base.userData.cle || (base.onBeforeCompile ? String(base.onBeforeCompile) : ''); }
// Double opaque d'une matière que l'écorché rendrait translucide (même chaîne de shaders)
function coupeOpaque(base) {
  let m = COUPE_OPAQUE.get(base); if (m) return m;
  m = base.clone(); m.userData = Object.assign({}, base.userData); coupeEtat(m, base);
  m.onBeforeCompile = base.onBeforeCompile; const k = coupeCle(base); m.customProgramCacheKey = () => k;
  COUPE_OPAQUE.set(base, m); return m;
}
// Matière coupée par le plan d'un segment. mode : « creux » (carter de fonderie dessiné plein), « plein », « surface » (marquage : coupé, sans section)
function coupeMat(base, c, mode, sec, paroi) {
  const m = base.clone(); m.userData = Object.assign({}, base.userData);
  // « surface » : la copie garde l'état de la matière, sauf pour un marquage de carter (userData.carter : applyLook le rend translucide dans
  // l'écorché), remis dans son état d'origine. Sinon la copie dépendait du moment où elle était faite : opaque si la coupe était préparée d'avance
  // (chauffeAtelier), à 30 % d'opacité si elle l'était l'écorché déjà affiché (site, organes pas encore lus).
  if (mode === 'surface' && !base.userData.carter) { const po = base.userData.po0; if (po) { m.polygonOffset = po[0]; m.polygonOffsetFactor = po[1]; m.polygonOffsetUnits = po[2]; } }
  else { coupeEtat(m, base); if (mode !== 'surface') m.side = THREE.DoubleSide; }
  m.clippingPlanes = [c.plane]; m.clipShadows = true;                       // la lumière entre aussi par la coupe
  if (mode !== 'surface') m.extensions = { derivatives: true, fragDepth: true };
  const k0 = (base.color || new THREE.Color(1, 1, 1)).clone().convertLinearToSRGB();
  const col = sec ? new THREE.Vector3(...sec) : new THREE.Vector3(k0.r, k0.g, k0.b).lerp(new THREE.Vector3(1, 1, 1), 0.18);
  const avant = base.onBeforeCompile, U = { coupeP: c.U, coupeC: { value: col }, coupeI: { value: new THREE.Vector3(...COUPE_DEDANS) } };
  const k = coupeCle(base) + '|coupe-' + mode + (mode === 'creux' ? paroi : '');
  m.onBeforeCompile = (sh, r) => {
    if (avant) avant.call(base, sh, r);
    if (mode === 'surface') return;
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCoupe;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvCoupe = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 coupeP;\nuniform vec3 coupeC;\nuniform vec3 coupeI;\nvarying vec3 vCoupe;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if ( !gl_FrontFacing ) {${mode === 'creux' ? `
        float cD = dot( coupeP.xyz, vCoupe ) + coupeP.w;
        #ifdef FLAT_SHADED
        vec3 cN = normal;
        #else
        vec3 cN = - normalize( vNormal );
        #endif
        // deux sources douces dans le repère de la vue (l'une en haut à gauche, l'autre à droite) : les fonds et les parois se distinguent
        float cL = 0.48 + 0.42 * max( dot( cN, vec3( - 0.352, 0.553, 0.755 ) ), 0.0 ) + 0.2 * max( dot( cN, vec3( 0.72, - 0.206, 0.663 ) ), 0.0 );
        gl_FragColor.rgb = cD < ${paroi.toFixed(2)} ? coupeC : coupeI * cL * mix( 1.0, 0.74, smoothstep( 0.0, 110.0, cD ) );` : `
        gl_FragColor.rgb = coupeC;`} }
      gl_FragDepthEXT = gl_FragCoord.z - ( gl_FrontFacing ? 0.0 : fwidth( gl_FragCoord.z ) + 5e-7 );`);
  };
  m.customProgramCacheKey = () => k;
  return m;
}
// À chaque image : plan de chaque segment, par son axe, face à la caméra (la moitié côté caméra est retirée)
const _cp = { o: V3(), d: V3(), v: V3() };
function coupeSync(R) {
  const C = R.kit.coupe; if (!C) return;
  const cam = T.camera.position;
  C.segs.forEach(c => {
    const o = _cp.o.copy(c.o).applyMatrix4(c.g.matrixWorld), d = _cp.d.copy(c.d).transformDirection(c.g.matrixWorld), v = _cp.v.copy(cam).sub(o);
    v.addScaledVector(d, -v.dot(d));
    if (v.lengthSq() < 1e-6) v.copy(c.n); else v.normalize();               // caméra dans l'axe : le dernier plan reste
    c.n.copy(v); c.plane.normal.copy(v).negate(); c.plane.constant = v.dot(o);
    c.U.value.set(c.plane.normal.x, c.plane.normal.y, c.plane.normal.z, c.plane.constant);
  });
}

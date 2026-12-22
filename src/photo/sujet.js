// ---------- Image photographique, 3 / 5 : du modèle affiché aux tables du lanceur de rayons ----------
// Rien n'est refait à la main : les pièces, leurs places, leurs matières et leurs cartes sont lues dans la scène three.js telle qu'elle est à l'écran
// (inspecteur : robot entier, ensemble ouvert, éclaté, coupe, carters voilés ; atelier : robot, poste, décor, écorché en coupe).

// ----- Métaux : réflectance à incidence normale (f) et teinte à 82° (g), en sRGB linéaire, calculées des indices optiques mesurés par outils/modeles/reflectances_metaux.py -----
// (Fe, Cr, Ni, Cu, Au : Johnson et Christy ; Al : Rakić et al. ; laiton : Querry ; références complètes dans docs/RENDU_PHOTO.md)
const PH_METAUX = {
  fer: { f: [0.529, 0.513, 0.494], g: [0.765, 0.767, 0.802] }, alu: { f: [0.908, 0.916, 0.924], g: [0.879, 0.906, 0.937] }, cuivre: { f: [0.929, 0.624, 0.522], g: [0.982, 0.947, 0.945] },
  laiton: { f: [0.907, 0.780, 0.422], g: [0.952, 0.979, 1] }, chrome: { f: [0.550, 0.556, 0.554], g: [0.741, 0.749, 0.814] }, nickel: { f: [0.696, 0.641, 0.563], g: [0.815, 0.834, 0.871] }, or: { f: [1, 0.730, 0.364], g: [0.971, 1, 0.981] },
};
// Matières de l'atelier → matière photographiée. m : métal nu ; k : part de la réflectance du métal poli (oxyde, revenu, film d'huile : DÉDUIT) ; r : rugosité ; v, vr : vernis ;
// c : couleur (sRGB) ; i : 2,37 pour l'acier bruni (magnétite Fe3O4 : F0 = 0,165, Querry 1985) ; i : indice de réfraction ; s : matière à cœur, vue dans une section de coupe ('alu', 'fer', 'cuivre', ou null : la matière elle-même)
const PH_MATIERES = {
  acier_rectifie: { m: 'fer', k: 1.12, r: 0.17, s: 'fer' }, acier: { m: 'fer', k: 1.02, r: 0.27, s: 'fer' }, acier_sombre: { m: 'fer', k: 0.5, r: 0.36, s: 'fer' }, acier_brunit: { c: '#1B1C1F', i: 2.37, r: 0.34, s: 'fer' }, vis_acier: { c: '#232326', i: 2.37, r: 0.36, s: 'fer' },
  ressort: { m: 'fer', k: 0.85, r: 0.26, s: 'fer' }, toles: { m: 'fer', k: 0.42, r: 0.44, s: 'fer' }, laiton: { m: 'laiton', k: 0.95, r: 0.25, s: 'laiton' }, cuivre: { m: 'cuivre', k: 0.95, r: 0.25, s: 'cuivre' },
  alu: { m: 'alu', k: 0.86, r: 0.32, s: 'alu' }, alu_brut: { m: 'alu', k: 0.66, r: 0.56, s: 'alu' }, alu_noir: { c: '#1A1B1E', i: 1.7, r: 0.36, s: 'alu' }, fonte: { m: 'fer', k: 0.55, r: 0.55, s: 'fer' }, fonte_brute: { m: 'alu', k: 0.55, r: 0.62, s: 'alu' },
  cuivre_emaille: { c: '#C4692F', me: 0.85, r: 0.36, v: 1, vr: 0.14, s: 'cuivre' },      // fil de cuivre sous émail polyimide : métal cuivré sous un vernis ambré
  jaune_fanuc: { r: 0.42, v: 0.85, vr: 0.1, s: 'alu' }, noir_moteur: { r: 0.5, v: 0.25, vr: 0.3, s: 'alu' }, noir_mat: { r: 0.62, s: 'alu' }, gris_fonte: { s: 'alu' }, noir_marquage: { r: 0.42, v: 0.6, vr: 0.12 },
  peinture_noire: { r: 0.5, s: 'alu' }, metal: { m: 'fer', k: 1.05, r: 0.27, s: 'fer' }, shell: { r: 0.42, v: 0.7, vr: 0.16, s: 'alu' }, dark: { r: 0.48, v: 0.3, vr: 0.28, s: 'alu' }, screw: { m: 'fer', k: 1.0, r: 0.3, s: 'fer' },
  pcb: { r: 0.42, v: 0.9, vr: 0.12 }, aimant_n: { r: 0.4, me: 0, v: 0.5, vr: 0.22 }, aimant_s: { r: 0.4, me: 0, v: 0.5, vr: 0.22 }, graisse: { r: 0.32, v: 1, vr: 0.1 },
};
const PHOTO_HD = new Map();      // retouches par nom de matière : nom → { champs de PH_MATIERES }
function photoMatiere(nom, def) { PHOTO_HD.set(nom, def); PHOTO.signe = 0; }
// Matières haute définition (états de surface calculés, 09_matieres_photo.js : objet PHM), quand elles sont dans la page et prêtes : elles remplacent PH_MATIERES et le grain
const photoPhm = () => typeof PHM !== 'undefined' && !!PHM.pret && !!PHM.GLSL;

// Graisse : un film translucide de un à deux millimètres. De face, la moitié des rayons la traversent et montrent la pièce graissée ; en biais, presque aucun (DÉDUIT)
const photoGras = m => /^graisse/.test(m.name || '') ? 0.985 : 1;

// ----- Pièces affichées : une entrée par maille (et par exemplaire d'une maille instanciée) -----
// { o maille, g géométrie, m matière d'origine, M matrice monde, voile : opacité, unite : numéro pour le contour, plan : rang du plan de coupe ou −1, creux : épaisseur de paroi }
function photoPieces(lieu) {
  const L = [];
  if (lieu === 'insp') {
    const cut = !!INSP.cut;
    INSP.units.forEach(u => u.meshes.forEach(o => {
      if (!o.visible) return; let m = o.material; if (!m) return; const base = (m.userData && m.userData.ibase) || o.userData.m0 || m, d = m.userData || {};
      // pièce choisie ou survolée : photographiée dans sa vraie matière, son contour est dessiné par-dessus (passe VUE)
      const op = d.kind === 'S' || d.kind === 'H' ? (d.o0 ?? 1) * inspLayerOp(u.layer) : m.opacity;
      if (op < 0.02 || op < 0.5 && (/^decal/.test(base.name || '') || base.map && base.transparent)) return;      // inscriptions d'un carter transparent : à demi effacées, elles salissent la paroi sans se lire
      L.push({ o, m: base, voile: base.name === 'verre' || op < 0.999 ? op : photoGras(base), unite: u.id, plan: cut ? 0 : -1, creux: /h$/.test(d.kind || '') || u.hollow ? 3.2 : 0, plans: null });
    }));
    if (INSP.R && INSP.R.id === 'delta' && !INSP.foc && !(INSP.ex > 0)) photoPortique().traverse(o => { if (o.isMesh && o.visible && photoPhysique(o.material, o)) L.push({ o, m: o.material, voile: 1, unite: 0, plan: -1, creux: 0, plans: null, decor: true }); });      // robot pendu : ce qui le porte
    return L;
  }
  const lots = typeof LOTS !== 'undefined' ? LOTS.g : null, plans = [];
  const visite = o => {
    if (!o.visible || o === lots) return;
    if (o.isMesh && o.geometry && !Array.isArray(o.material) && photoPhysique(o.material, o)) {
      const m = o.material, c = m.clippingPlanes && m.clippingPlanes[0]; let k = -1; if (c) { k = plans.indexOf(c); if (k < 0 && plans.length < 10) { k = plans.length; plans.push(c); } }
      if (!(m.transparent && m.opacity < 0.03)) L.push({ o, m, voile: m.transparent && m.opacity < 0.999 ? m.opacity : photoGras(m), unite: 0, plan: k, creux: k >= 0 && /creux/.test((m.customProgramCacheKey && m.customProgramCacheKey()) || '') ? COUPE[cur.id].paroi : 0 });
    }
    o.children.forEach(visite);
  };
  visite(T.scene); L.plans = plans; return L;
}
// Matière éclairée (à photographier), par opposition aux repères, traits et pastilles, qui sont redessinés par-dessus
const photoPhysique = (m, o) => !!m && (m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial) && !(o.renderOrder >= 10) && m.depthTest !== false && !(typeof T !== 'undefined' && (m === T.ghostMat));

// ----- Géométrie → entrée du calcul de l'arbre (la partie des tampons que la pièce utilise, recopiée) -----
function photoCle(g) { const p = g.attributes.position, v = p.isInterleavedBufferAttribute ? p.data.version : p.version, d = g.drawRange; return g.uuid + '|' + v + '|' + d.start + '|' + (d.count === Infinity ? '' : d.count) + '|' + (g.index ? g.index.version : '') + (g.attributes.phR ? '|r' : ''); }
function photoEntree(g) {
  const A = g.attributes, ix = g.index, d = g.drawRange, tot = ix ? ix.count : A.position.count, a = Math.min(d.start, tot), b = Math.min(tot, d.start + d.count); let lo = a, hi = b - 1, idx = null;
  if (ix) { idx = ix.array.slice(a, b); lo = Infinity; hi = -1; for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (v < lo) lo = v; if (v > hi) hi = v; } }
  const n = Math.max(0, hi - lo + 1), J = { n, idx, i0: ix ? lo : 0 }, copies = idx ? [idx.buffer] : [], K = { Int8Array: 1 / 127, Uint8Array: 1 / 255, Int16Array: 1 / 32767, Uint16Array: 1 / 65535 };
  if (n) [['pos', A.position], ['nor', A.normal], ['uv', A.uv], ['ao', A.ao], ['phR', A.phR]].forEach(([k, x]) => {
    if (!x) return; const D = x.isInterleavedBufferAttribute, arr = D ? x.data.array : x.array, st = D ? x.data.stride : x.itemSize, s = arr.slice(lo * st, (hi + 1) * st);
    J[k] = { a: s, s: st, o: D ? x.offset : 0, k: x.normalized ? K[arr.constructor.name] || 1 : 1 }; copies.push(s.buffer); });
  return { J, copies, gros: (b - a) / 3 };
}

// ----- Matières → lignes de la table (12 cases de 4 flottants, voir PH_MATIERE) -----
const PH_CASES = 16, _pc = [0, 0, 0];
const photoSrgb = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
function photoLigne(m, R, o, cartes) {
  const nom = (m.name || Object.keys(T.M || {}).find(k => T.M[k] === m) || '').replace(/\|carter$/, '').split('#')[0], D = PHOTO_HD.get(nom) || PH_MATIERES[nom] || {}, us = GLB_US.get(m), P = m.isMeshPhysicalMaterial;
  let c = m.color ? [m.color.r, m.color.g, m.color.b] : [0.5, 0.5, 0.5], r = m.roughness ?? (m.shininess ? Math.sqrt(Math.sqrt(2 / (m.shininess + 2))) : 0.7), me = m.metalness ?? 0, g = [1, 1, 1], F0 = 0.04;
  if (D.m) { const x = PH_METAUX[D.m]; c = x.f.map(v => Math.min(0.98, v * (D.k ?? 1))); g = x.g; me = 1; } else { if (D.c) c = photoSrgb(D.c); if (D.me !== undefined) me = D.me; if (D.i) F0 = ((D.i - 1) / (D.i + 1)) ** 2; }
  if (!D.m && !D.c && me > 0.6 && !m.map) { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; if (l > 0.12) g = [0.9, 0.9, 0.91]; }      // métal sans fiche : teinte rasante moyenne d'un acier
  if (D.r !== undefined) r = D.r;
  const v = D.v ?? (P ? m.clearcoat : 0), vr = D.vr ?? (P ? m.clearcoatRoughness : 0), C = cartes(m, us), gt = m.userData && m.userData.grain && GRAIN[m.userData.grain], S = D.s ? PH_METAUX[D.s] : null;
  const em = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0 ? m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1) : null;
  R.set([...c, 1, r, me, v || 0, vr || 0, ...g, F0, C.n, C.mode, C.c, m.alphaTest || 0,
    m.normalScale ? m.normalScale.x : 1, m.normalScale ? m.normalScale.y : 1, (m.map ? m.map.repeat.x : 1) * (m.map && m.map.wrapS === THREE.ClampToEdgeWrapping ? -1 : 1), m.map ? m.map.repeat.y : 1,
    ...(us ? [us.a.x, us.a.y, us.a.z, us.a.w, us.b.x, us.b.y, us.b.z, us.b.w] : [0, 0, 0, 0, 0, 0, 0, 0]),
    ...(gt ? [gt.c, gt.r, gt.h, gt.p, gt.e[0], gt.e[1], gt.e[2], gt.tour ? 2 : gt.raie ? 3 : 1] : [0, 0, 0, 1, 1, 1, 1, 0]), ...(gt && gt.raie ? [] : []),
    em ? em.r : 0, em ? em.g : 0, em ? em.b : 0, 0, ...(S ? [...S.f.map(x => x * 0.8), 1] : [...c.map(x => Math.min(1, x * 1.15 + 0.01)), me > 0.5 ? 1 : 0]), photoPhm() ? PHM.id(m) : 0, 0, 0, typeof DECOR !== 'undefined' && DECOR.sol && DECOR.sol.material === m ? 1 : m.userData && m.userData.photo === 'beton' ? 0.5 : 0], o);
}

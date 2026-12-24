// ----- Pièce → fiche -----
// Pièces des organes (nom de la pièce sans son numéro), puis segments des robots (modèle, segment, matériau), puis pièces étiquetées des montages (userData.fi)
const INSP_PIECE = {
  carter: 'servo_carter', bride: 'servo_bride', bride_epaulement: 'servo_bride', centrage: 'servo_bride', flasque_arriere: 'servo_flasque', capot_codeur: 'servo_capot', capot_codeur_dessus: 'servo_capot',
  plaque: 'servo_plaque', stator: 'stator', bobinage: 'bobinage', tete_bobines: 'bobinage', arbre: 'arbre_moteur', culasse_rotor: 'culasse_rotor', aimant: 'aimant',
  frein_electroaimant: 'frein_electroaimant', frein_bobine: 'frein_electroaimant', frein_armature: 'frein_armature', frein_disque: 'frein_disque', frein_ressort: 'frein_ressort',
  codeur_disque: 'codeur_disque', codeur_piste: 'codeur_disque', codeur_tete: 'codeur_tete', codeur_carte: 'codeur_carte', codeur_puce: 'codeur_carte', pile_multitour: 'pile_multitour',
  bornier: 'bornier', connecteur: 'connecteur',
  couronne_dentee: 'hd_couronne', couronne_marquage: 'hd_couronne', flexspline_dents: 'hd_flexspline', flexspline_jupe: 'hd_flexspline', came_elliptique: 'hd_came', roulement_souple_bague: 'hd_roulement_souple', roulement_souple_bague_ext: 'hd_roulement_souple', roulement_souple_bague_int: 'hd_roulement_souple',
  roulement_souple_billes: 'hd_roulement_souple', graisse_couronne: 'hd_graisse', flexspline_graisse: 'hd_graisse', roulement_souple_cage_graisse: 'hd_graisse',
  moyeu_entree: 'hd_moyeu_entree', bride_sortie: 'hd_sortie', joint_levre: 'joint_levre', vis_bride: 'vis_bride', joint_torique_entree: 'joint_torique',
  joint_torique_sortie: 'joint_torique', vis_bague_ext: 'hd_vis_bague', rondelle_frottement: 'hd_rondelle', circlip: 'hd_circlip',
  boitier: 'rv_boitier', bride_boitier: 'rv_boitier', broche: 'rv_broche', disque_cycloidal: 'rv_disque', vilebrequin_arbre: 'rv_vilebrequin', came_excentrique: 'rv_came', aiguilles: 'rv_aiguilles',
  roue_1er_etage: 'rv_roue', pignon_entree: 'rv_pignon', arbre_entree: 'rv_pignon', plateau_avant: 'rv_porte_satellites', plateau_sortie: 'rv_porte_satellites', colonne: 'rv_porte_satellites',
  ecrou_vis: 'vis_ecrou', billes_vis: 'vis_billes', ecrou_cannelure: 'cannelure_ecrou', poulie_vis: 'poulie_crantee', poulie_cannelure: 'poulie_crantee', poulie_moteur: 'poulie_crantee', poulie_moteur_flasques: 'poulie_crantee',
  courroie_crantee: 'courroie', courroie_marquage: 'courroie', moteur_corps: 'vis_moteur', moteur_bride: 'vis_moteur',
};
const inspPieceKey = (b, mod) => (ORG[mod] && ORG[mod].fi && ORG[mod].fi[b]) || INSP_PIECE[b] || (/^roulement_principal/.test(b) ? 'rv_roulement_principal' : /^roulement_ecrou/.test(b) ? 'roulement_ecrou' : /^rouleaux_croises/.test(b) ? 'rouleaux_croises' : /^roulement_/.test(b) ? 'roulement_billes' : 'piece');
const INSP_SEG = {
  r6: ['r6_embase', 'r6_tourelle', 'r6_bras', { _: 'r6_coude', caoutchouc: 'lr_joint_couvercle_j3' }, { _: 'r6_avant_bras', acier: 'r6_prises' }, { _: 'r6_poignet', acier: 'r6_bride' }, 'r6_bride'],
  scara: [{ _: 'scara_embase', acier: 'scara_socle', noir_mat: 'scara_panneau', gris_fonte: 'scara_panneau' },
          { _: 'scara_bras1', acier: 'scara_capot_j1', noir_mat: 'scara_capot_j1', gris_fonte: 'scara_carter_j2' },
          { _: 'scara_bras2', noir_mat: 'joint_capot' }, null, { _: 'scara_tige', noir_moteur: 'scara_bride_outil', vis_acier: 'vis_butee' }],
};
INSP_SEG.r3 = [{ _: 'scara_embase', acier: 'scara_socle', noir_mat: 'r3_trappe_ar', gris_fonte: 'r3_coffret' }, { _: 'r3_bras1', acier: 'r3_vis_capot_j1', noir_mat: 'r3_capot_j1', gris_fonte: 'r3_carter_j2' },
               { _: 'r3_bras2', noir_mat: 'joint_capot' }, 'r3_broche'];
// Groupes d'un robot autres que ses segments (site : les coques et les capots démontables du SCARA, et ce qu'ils emportent) : fiche par matière, comme INSP_SEG
const INSP_GRP = { scara: { capot2: { _: 'scara_capot_bras2' }, capot2_dessus: { _: 'scara_connectique', noir_mat: 'scara_panneau_bras2', vis_acier: 'vis_panneau' },
  socle: { _: 'scara_fut' }, coffret: { _: 'scara_coffret' },
  plaque_ar: { _: 'scara_plaque_ar', vis_acier: 'vis_plaque' },
  bras1: { _: 'scara_bras1', caoutchouc: 'joint_capot_j1' }, capot_j1: { _: 'scara_capot_j1', acier: 'vis_capot_j1', vis_acier: 'vis_capot_j1' }, couvercle_j2: { _: 'scara_carter_j2' }, bras2: { _: 'scara_bras2', noir_mat: 'joint_capot' } },
  // Plan 3R (site) : le carénage du SR-3iA × 0,75, mêmes groupes ; fiches propres (parois, ouvertures et vis de taille 3R)
  r3: { capot2: { _: 'r3_capot_bras2' }, capot2_dessus: { _: 'r3_connectique', noir_mat: 'r3_panneau_bras2', vis_acier: 'r3_vis_panneau' },
        socle: { _: 'r3_fut' }, coffret: { _: 'r3_coffret' },
        plaque_ar: { _: 'r3_plaque_ar', noir_mat: 'r3_trappe_ar', vis_acier: 'r3_vis_plaque_ar' },
        bras1: { _: 'r3_bras1', caoutchouc: 'joint_capot_j1' }, capot_j1: { _: 'r3_capot_j1', acier: 'r3_vis_capot_j1', vis_acier: 'r3_vis_capot_j1' }, couvercle_j2: { _: 'r3_carter_j2' }, bras2: { _: 'r3_bras2', noir_mat: 'joint_capot' } },
  // LR Mate (site) : coques de fonderie et pièces que FANUC démonte
  r6: { embase: { _: 'r6_embase' }, tourelle: { _: 'lr_tourelle' }, bras1: { _: 'lr_bras1' }, couv_piles: { _: 'lr_couvercle_piles' }, panneau_conn: { _: 'lr_panneau_connecteurs', acier: 'lr_connecteur_embase', vis_acier: 'lr_vis_connecteur' },
         carter_j3: { _: 'lr_carter_j3' }, couvercle_j3: { _: 'lr_couvercle_j3' }, avant_bras: { _: 'r6_avant_bras', acier: 'lr_prise_ee', caoutchouc: 'lr_joint_ee' }, poignet: { _: 'r6_poignet' } } };
const INSP_ORG = { servo: 'servomoteur', hd: 'réducteur harmonique', rv: 'réducteur RV', bloc: 'bloc moteur et réducteur', vis: 'vis à billes cannelée', fha: 'actionneur creux', piles: 'boîtier à piles', plaque: 'plaque du moteur', frein: 'frein' };
const INSP_SKIP = new Set(['vis|tige', 'vis|gorge_helicoidale', 'vis|cannelure']);       // la tige du SCARA est déjà celle du modèle du robot
// Couche de la pelure : 0 carénage du robot, 1 carters des actionneurs, 2 mécanismes
const INSP_L1 = new Set(['servo_carter', 'servo_bride', 'servo_flasque', 'servo_capot', 'servo_plaque', 'bornier', 'connecteur', 'rv_boitier', 'hd_couronne']);
const INSP_NUES = new Set(['equerre', 'r2_equerre', 'equerre_moteur', 'r3_vis_bride',        // équerres et platines nues : elles ne cachent rien, la pelure ne les efface pas
  'rehausse', 'rehausse_vis', 'scara_vis_semelle', 'scara_rondelle_semelle', 'r3_vis_semelle', 'r3_rondelle_semelle',      // ni le pied du SCARA, vide, ni les vis d'embase : le robot ouvert reste posé et vissé
  'vis_moyeu_j1', 'scara_vis_bride_j1', 'scara_vis_portee_j1', 'scara_vis_moteur_j2', 'scara_vis_moteur_j3', 'scara_vis_moteur_j4', 'scara_vis_vannes',      // ni les vis du dedans, qui tiennent les mécanismes
  'r3_vis_platine', 'r3_vis_actionneur_j1', 'r3_vis_sortie_j1', 'r3_vis_actionneur_j2', 'r3_vis_sortie_j2',
  'lr_vis_semelle', 'lr_rondelle_semelle', 'lr_connecteur_embase', 'lr_prise_ee', 'lr_joint_ee']);      // ni les fixations et prises du 6 axes
// Robots sans carénage : seules ces pièces en cachent d'autres et se vitrent. Le reste (bâti, bras, barres, vis, plateau) est la structure, pas une enveloppe : il reste opaque
const INSP_VITREES = { r2: new Set(['r2_lanterne']), delta: new Set(['delta_capot', 'delta_trappe']) };
Object.values(ORG).forEach(o => { (o.l1 || []).forEach(k => INSP_L1.add(k)); Object.assign(FICHES, o.fiches); });   // composants réels : carters, fiches de leur fiche
// Sous-ensembles d'un organe : ceux de sa fiche de composant s'il en a, sinon ceux de sa famille
const INSP_SUBS_MOD = new Map();
function inspSubs(org) {
  const o = ORG[org.mod]; if (!o || !o.subs) return INSP_SUBS[org.key] || [];
  if (!INSP_SUBS_MOD.has(org.mod)) INSP_SUBS_MOD.set(org.mod, o.subs.map(s => Object.assign({}, s, { re: new RegExp(s.re) })));
  return INSP_SUBS_MOD.get(org.mod);
}
const inspOrgFi = org => FICHES['org_' + org.mod] ? 'org_' + org.mod : 'org_' + org.key;     // fiche d'ensemble : celle du modèle, sinon de la famille
// Vue éclatée, 3e temps : déplacement de chaque pièce dans son organe, [axial, radial] en unités u de l'organe (axe z local de l'organe)
const INSP_EXP = {
  bloc: { u: 20 },                    // bloc ABB du Delta : son éclaté et son unité viennent de sa fiche (ORG.bloc_abb.ex, eu)
  servo: { u: 42, centrage: [-3.3], bride: [-3], bride_epaulement: [-3], roulement_avant_bague_ext: [-2.25], roulement_avant_bague_int: [-2.35], roulement_avant_billes: [-2.3],
    arbre: [-1.75], culasse_rotor: [-1.75], aimant: [-1.75, 0.38], plaque: [0, 0.3], frein_electroaimant: [0.6], frein_bobine: [0.6], frein_ressort: [0.95], frein_armature: [1.3], frein_disque: [1.65],
    flasque_arriere: [2], roulement_arriere_bague_ext: [2.35], roulement_arriere_bague_int: [2.45], roulement_arriere_billes: [2.4], codeur_disque: [2.8], codeur_piste: [2.8], codeur_tete: [3.15],
    codeur_carte: [3.5], codeur_puce: [3.58], pile_multitour: [3.95], capot_codeur: [4.4], capot_codeur_dessus: [4.6], bornier: [0, 1.2], connecteur: [0, 1.7] },
  // Harmonic Drive : le générateur d'onde sort par l'entrée (moyeu, circlip, rondelle, came, roulement, peigne, croisillon), la flexspline par la sortie
  // (hors du carter), puis la bride et le roulement à rouleaux croisés au-dessus d'elle
  hd: { u: 12, moyeu_entree: [-4.4], circlip: [-3.3], rondelle_frottement: [-3], came_elliptique: [-2.6], roulement_souple_bague_ext: [-2.2], roulement_souple_bague_int: [-2.2], roulement_souple_billes: [-2.2],
    roulement_souple_cage: [-1.9], roulement_souple_cage_graisse: [-2.2], oldham: [-1.5], joint_torique_entree: [-0.5], rouleaux_croises_bague_ext: [0.5], vis_bague_ext: [1.4], joint_levre: [2],
    flexspline_dents: [3.4], flexspline_graisse: [3.4], flexspline_jupe: [3.4], vis_bride: [3.4], bride_sortie: [5.2], rouleaux_croises_bague_int: [5.2], rouleaux_croises_rouleaux: [5.2, 0.2],
    joint_torique_sortie: [5.9] },
  rv: { u: 20, arbre_entree: [-3.2], pignon_entree: [-3.2], roue_1er_etage: [-2.4, 0.15], vilebrequin_arbre: [-1.7, 0.1], plateau_avant: [-1.3], roulement_principal_avant_bague_ext: [-0.9],
    roulement_principal_avant_bague_int: [-0.9], roulement_principal_avant_billes: [-0.9], disque_cycloidal: 'z', came_excentrique: 'z', aiguilles: 'z',
    roulement_principal_arriere_bague_ext: [1], roulement_principal_arriere_bague_int: [1], roulement_principal_arriere_billes: [1], plateau_sortie: [1.45], broche: [0, 0.2] },
  fha: { u: 8 },                                                                      // actionneur creux : éclaté de sa fiche (ORG.ex)
  piles: { u: 10 },                                                                   // boîtier à piles : éclaté de sa fiche
  plaque: { u: 8 },                                                                   // plaque de moteur : éclaté de sa fiche
  frein: { u: 8 },                                                                    // frein séparé : éclaté de sa fiche
  vis: { u: 22, ecrou_vis: [-1.7], billes_vis: [-1.7, 0.15], roulement_ecrou_vis_bague_ext: [-0.95], roulement_ecrou_vis_bague_int: [-1.05], roulement_ecrou_vis_billes: [-1],
    poulie_vis: [-0.35], poulie_cannelure: [0.35], roulement_ecrou_cannelure_bague_ext: [0.95], roulement_ecrou_cannelure_bague_int: [1.05], roulement_ecrou_cannelure_billes: [1],
    ecrou_cannelure: [1.7], moteur_corps: [0, 1.3], moteur_bride: [0, 1.3], poulie_moteur: [0, 1.3], poulie_moteur_flasques: [0, 1.3], courroie_crantee: [0, 0.6] },
};
// Vue éclatée, 1er temps : chaque segment glisse le long de son axe, hors de l'actionneur qui le porte (direction dans le repère du parent, distance en mm)
const INSP_SEGX = {
  r2: { 1: [[0, 0, 1], 120], 2: [[0, 0, 1], 110] },
  r3: { 1: [[0, 0, 1], 110], 2: [[0, 0, 1], 120], 3: [[0, 0, -1], 130] },
  scara: { 1: [[0, 0, 1], 150], 2: [[0, 0, 1], 150], 3: [[0, 0, -1], 170] },
  r6: { 1: [[0, 0, 1], 160], 2: [[0, 1, 0], 190], 3: [[0, 1, 0], 150], 4: [[1, 0, 0], 130], 5: [[1, 0, 0], 95], 6: [[1, 0, 0], 70] },
};
const INSP_NAME = { r2: 'Bras plan 2R de labo', r3: 'Plan 3R', scara: 'FANUC SR-3iA', r6: 'FANUC LR Mate 200iD', delta: 'Delta de labo' };
const INSP_SEGNAME = {
  r6: ['embase', 'tourelle (axe 1)', 'bras (axe 2)', 'coude (axe 3)', 'avant-bras (axe 4)', 'poignet (axe 5)', 'bride (axe 6)'],
  scara: ['socle et colonne', 'bras 1 (axe 1)', 'bras 2 (axe 2)', 'tige (axe 3)', 'tige (axe 4)'], r3: ['socle', 'bras 1', 'bras 2', 'arbre et équerre'], r2: ['bâti', 'segment 1', 'segment 2'],
  delta: ['bâti et plateforme', 'bras 1', 'bras 2', 'bras 3'],
};
const INSP_RING = new THREE.MeshBasicMaterial({ visible: false });
// Studio de l'inspecteur (inspStudio) : directions (unitaires), tailles (radians), luminances (linéaires) des sources des aperçus Cycles
// Un objet noir ne se voit que par ce qu'il reflète (4 % de la lumière) : chaque face visible de la vue 3/4 (dessus, avant, droite) a donc sa grande
// surface claire, de luminance différente, pour que les trois se détachent l'une de l'autre et du fond.
const INSP_STUDIO = {
  ciel: [[-1, 0.36], [-0.35, 0.36], [-0.08, 0.2], [0.04, 0.1], [0.3, 0.42], [0.9, 0.74], [1, 0.74]],   // [sin(élévation), luminance] : sol clair, bande sombre de l'horizon, zénith
  boite: [[-0.12, -0.62, 0.78], [0.7, 0.5], 6],
  debouchage: [[0.9, -0.36, 0.25], [0.42, 0.7], 1.8],
  contre: [[-0.52, 0.72, 0.46], [0.16, 1], 5],
  fond: [[-0.6, 0.66, 0.42], [1.1, 0.5], 1.2],                                // grand panneau derrière, sous le contre-jour : dessus des carters
  reflecteur: [[-0.52, -0.66, -0.5], [1.2, 0.6], 2.4],                       // carton blanc devant, en bas à gauche : faces avant
  carton: [[0.6, 0.62, -0.5], [0.8, 0.5], 0.9],                              // carton gris, en bas à droite : faces droites, plus sombres
};
// Lampes directes et exposition propres à l'inspecteur (l'atelier garde les siennes, rendues autour de chaque image)
const INSP_LUM = { hemi: 0.16, boite: 0.95, contre: 0.5, debouchage: 0.18, expo: 1.08, env: 1 };
// Pièces vitrées (pelure, fantômes) : la face tournée vers l'objectif s'efface presque, le bord se teinte, comme un verre teinté vu par la tranche.
// face, bord : part de l'opacité gardée au centre, opacité du bord ; p : finesse du bord ; teinte : part de la teinte du bord sur les faces, pour
// qu'un carter blanc se lise encore sur un fond clair ; clair, sombre : teinte du bord selon le thème (à l'écran), puis part de la couleur du carter
const INSP_VERRE = { face: 0.5, bord: 0.95, p: 2.2, teinte: 0.24, clair: [0.24, 0.27, 0.31, 0.55], sombre: [0.7, 0.75, 0.82, 1.2] };

const INSP = { on: false, sub: new Map(), vars: new Map(), U: { cutP: { value: new THREE.Vector4(0, 0, 1, 1e7) }, bord: { value: new THREE.Vector4(...INSP_VERRE.clair) } }, ex: 0, exTo: null, peel: 0, peelTo: null, cut: '', cutP: 0.5, cutFlip: false, hidden: new Set(), ghost: new Set(),
  sel: null, hov: null, labs: null, anim: false, t0: 0, open: new Set(['act']), foc: null, gopen: new Set(), jog: false,
  tab: 'r', tabOf: '', nomen: false, physSeen: false };                       // labs null : repères A, B… à l'étape 1 seulement, tant qu'on n'a pas touché « Noms »
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Regroupe une liste par clé : Map clé → éléments, dans l'ordre où ils viennent
const inspGroupe = (L, cle) => { const M = new Map(); L.forEach(v => { const k = cle(v); if (!M.has(k)) M.set(k, []); M.get(k).push(v); }); return M; };

// Pièces d'un organe : une maille par pièce, qui partage les sommets de la primitive et n'en dessine que les triangles de la pièce (drawRange).
function inspPieces(e, mod, grp, parent) {
  if (!e.pieces) { const m = new THREE.Mesh(e.g, e.m); m.userData.ip = { mod, grp }; parent.add(m); return; }
  e.pieces.forEach(([nom, a, n]) => {
    if (INSP_SKIP.has(mod + '|' + nom.replace(/_\d+$/, ''))) return;
    const m = new THREE.Mesh(inspSub(e.g, a, n), e.m); m.userData.ip = { mod, grp, piece: nom }; parent.add(m);
  });
}
function inspSub(g, a, n) {
  const key = g.uuid + '|' + a; let s = INSP.sub.get(key); if (s) return s;
  s = new THREE.BufferGeometry(); s.setIndex(g.index); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setDrawRange(a, n);
  const P = g.attributes.position, I = g.index.array, b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = a; i < a + n; i++) { v.fromBufferAttribute(P, I[i]); b.expandByPoint(v); }
  s.boundingBox = b; s.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); INSP.sub.set(key, s); return s;
}
// Kit d'inspection : modèle « vivant » (organes, rotors) sans aucun repère, étiquette ni anneau lumineux
function inspKit(R) {
  const K = kit(R, true), no = () => {};
  Object.assign(K, { insp: true, joint: no, bone: no, sym: no, dim: no, badge: no, triad: no, wristMark: no, ring: () => INSP_RING });
  return K;
}

// ----- Matériaux de l'inspecteur : un jeu de variantes par matériau d'origine -----
// L0, L1, L2 : couches de la pelure (opacité réglée par le curseur) ; S : pièce choisie ; H : pièce survolée ; G : fantôme.
// Tous coupés par le plan de coupe ; côté intérieur d'une pièce coupée (face arrière), une section hachurée de la couleur de la pièce. hach : hachure de la pièce (inspHach), pendant une coupe.
function inspVar(base, kind, hach = 0) {
  let V = INSP.vars.get(base); if (!V) INSP.vars.set(base, V = {});
  const cv = hach ? kind + '#' + hach : kind; if (V[cv]) return V[cv];
  // Opacité d'origine, pas celle du moment : « Schéma » et « Écorché » (applyLook) rendent translucides les matériaux de l'atelier
  const atelier = !!base.userData.glb || Object.values(T.M).includes(base);
  const m = base.clone(), glb = !!base.userData.glb, o0 = base.userData.o0 ?? (!atelier && base.transparent ? base.opacity : 1), decal = !!(base.map && base.transparent) || /^decal\|/.test(base.name || '');
  const hollow = kind.endsWith('h');                                       // carter de robot : creux dans la réalité (le modèle CAO est plein)
  const po0 = base.userData.po0 || [base.polygonOffset, base.polygonOffsetFactor, base.polygonOffsetUnits];
  m.userData = { ibase: base, kind, o0, glb, decal, po0, encre: /^encre/.test(base.name || '') }; m.side = THREE.DoubleSide; m.clippingPlanes = [INSP.plane]; m.clipShadows = false;
  if ('emissive' in m) {
    if (kind === 'S') { m.emissive = new THREE.Color(0xff6a10); m.emissiveIntensity = 0.5; }
    if (kind === 'H') { m.emissive = new THREE.Color(0x3b8bff); m.emissiveIntensity = 0.45; }
  }
  if (kind === 'G') { m.transparent = true; m.opacity = 0.1; m.depthWrite = false; }
  const c = (base.color || new THREE.Color(1, 1, 1)).clone().convertLinearToSRGB();
  // Reflets du studio pour toute la vie de la variante (la matière d'origine, elle, peut porter ceux de la halle ou de la photo du décor)
  if (m.envMap && inspStudio()) { m.envMap = INSP.env; m.envMapIntensity = (base.userData.envK ?? 1) * INSP_LUM.env; }
  m.userData.verre = { value: 0 }; m.userData.cap = { value: 0 }; m.userData.capCol = { value: new THREE.Vector3(c.r, c.g, c.b) }; m.userData.hach = { value: new THREE.Vector2(...INSP_HACH[hach]) };
  const us = glb && GLB_US.get(base);                                        // usure cuite (masques) : la même que dans l'atelier
  m.onBeforeCompile = sh => {
    if (glb) { glbAOInject(sh, us, base); sh.uniforms.apK = GLB.ap0; }          // le studio a ses propres panneaux : pas la lumière d'appoint de l'écorché
    sh.uniforms.verre = m.userData.verre; sh.uniforms.bordC = INSP.U.bord;
    sh.uniforms.capOn = m.userData.cap; sh.uniforms.capCol = m.userData.capCol; sh.uniforms.cutP = INSP.U.cutP; sh.uniforms.capH = m.userData.hach;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    const fs = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float capOn;\nuniform vec2 capH;\nuniform vec3 capCol;\nuniform vec4 cutP;\nuniform float verre;\nuniform vec4 bordC;\nvarying vec3 vWP;')
      // pièce vitrée entière : ses faces arrière ne sont pas dessinées (une seule épaisseur de verre, pas de voile laiteux) ; coupée, elles restent
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( verre > 0.5 && verre < 1.5 && ! gl_FrontFacing ) discard;');
    // Section : face arrière vue à travers la coupe → aplat clair de la couleur de la pièce, hachures (capH : pas en pixels, 0 sans hachure ; sens +1 ou −1) comme sur un plan de coupe
    sh.fragmentShader = fs.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      #ifdef STANDARD
      if ( verre > 0.5 ) { float vB = pow( 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ), ${INSP_VERRE.p.toFixed(1)} ), vO = gl_FragColor.a;
        gl_FragColor.a = vO * mix( mix( ${INSP_VERRE.face.toFixed(2)}, 1.0, smoothstep( 0.5, 1.0, vO ) ), 1.0, vB ) + ( sqrt( vO ) * ${INSP_VERRE.bord.toFixed(2)} - vO ) * vB * ( 1.0 - vO );
        gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( capCol * bordC.w, bordC.rgb, 0.55 ), mix( ${INSP_VERRE.teinte.toFixed(2)}, 0.75, vB ) * ( 1.0 - vO * vO ) ); }
      #endif
      if ( capOn > 0.5 && !gl_FrontFacing ) { float h = capH.x > 0.5 ? step( 1.0 - 2.66 / capH.x, fract( ( gl_FragCoord.x + capH.y * gl_FragCoord.y ) / capH.x ) ) : 0.0;
        vec3 b = mix( capCol, vec3( 1.0 ), 0.18 ), sec = mix( b, b * 0.5, h );
        ${hollow ? `float d = dot( cutP.xyz, vWP ) + cutP.w, g = dot( gl_FragColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
        vec3 inside = mix( vec3( g ) * vec3( 0.97, 0.985, 1.0 ), gl_FragColor.rgb, 0.1 ) * 0.92 + 0.05;
        gl_FragColor = vec4( d < 3.2 ? sec : inside, 1.0 ); }` : 'gl_FragColor = vec4( sec, 1.0 ); }'}
      #if defined( INSP_SEC ) && __VERSION__ >= 300
      gl_FragDepth = gl_FragCoord.z - ( capOn > 0.5 && !gl_FrontFacing${hollow ? ' && dot( cutP.xyz, vWP ) + cutP.w < 3.2' : ''} ? 2e-6 : 0.0 );   // la section devant la pièce collée derrière elle
      #endif`);
  };
  const cle = 'insp' + (glb ? '-ao' : '') + (us ? '-us' : '') + (hollow ? '-h' : '');
  m.userData.cle = cle; m.customProgramCacheKey = () => cle;
  if (base.userData.grain) grainer(m, base.userData.grain);               // grain et peau d'orange, comme dans l'atelier
  if (PHM.on) phmPoser(m);                                                 // état de surface photo, sur une machine forte (09_matieres_photo.js)
  V[cv] = m; return m;
}
// ----- Hachures de la coupe : règles du dessin technique -----
// Deux pièces voisines ont des hachures d'orientation ou d'écartement différents, une même pièce a partout la même (ISO 128:1982, § 4.1, p. 7, extrait public) ; arbres pleins, vis, goupilles,
// clavettes et billes coupés dans leur longueur ne se hachurent pas, coupés en travers si (travail-industrie.com, « Lecture de plans industriels », module 2, chapitre 4 ; les rouleaux sont traités
// comme les billes). La couleur de la section reste celle de la pièce. INSP_HACH : [pas en pixels, sens] ; 0 : celle d'avant, 7 : aucune.
const INSP_HACH = [[7, 1], [7, 1], [7, -1], [11, 1], [11, -1], [4.6, 1], [4.6, -1], [0, 1]], HACH_NUE = 7;
const HACH_BILLE = /billes|rouleaux$|^aiguilles$/, HACH_VIS = /(^|_)(vis|visserie|goupille|clavette)(_|$)/, HACH_PAS_VIS = /^(ecrou|billes|poulie|roulement)_|^vis_(ecrou|poulie|recirculation)|cache_vk|ecrou_/,
  HACH_ARBRE = /^(arbre|arbre_moteur|arbre_intermediaire|arbre_sortie|arbre_entree|vilebrequin_arbre|frein_arbre|arbre_j6|lr_arbre_j5|lr_arbre_renvoi|lr_arbre_poulie_j3|r3_broche|scara_tige|frein_colonnette)$/;
// Pièce pleine qu'on ne hachure pas en long. L'arbre de l'actionneur creux et l'arbre creux de l'axe 4 sont des tubes : hachurés
function hachPleine(u) {
  const b = u.base || u.key; if (HACH_BILLE.test(b)) return 'bille'; if (u.org && u.org.key === 'fha' && b === 'arbre') return '';
  return HACH_ARBRE.test(b) || u.org && u.org.key === 'servo' && b === 'piece' ? 'arbre' : HACH_VIS.test(b) && !HACH_PAS_VIS.test(b) ? 'vis' : '';
}
// Axe (monde) d'un arbre ou d'une vis : z de son organe, y des arbres de la courroie et du poignet, sinon la direction où la vue éclatée retire la vis
function hachAxe(u) {
  const m = u.meshes[0], q = new THREE.Quaternion(); let o = m;
  if (/^(arbre_j6|lr_arbre_j5|lr_arbre_renvoi|lr_arbre_poulie_j3)$/.test(u.key)) return V3(0, 1, 0).applyQuaternion(m.getWorldQuaternion(q));
  while (o && !o.userData.orgInst && !o.userData.ex) o = o.parent;
  if (!o) return /broche|tige/.test(u.key) ? V3(0, 0, 1).applyQuaternion(m.getWorldQuaternion(q)) : null;
  return o.userData.orgInst ? V3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(q)) : V3(...o.userData.ex[0]).applyQuaternion(o.parent.getWorldQuaternion(q)).normalize();
}
function inspHach(u) {
  const p = hachPleine(u); if (p === 'bille') return HACH_NUE;
  if (p) { const a = hachAxe(u); if (!a || Math.abs(a.getComponent({ x: 0, y: 1, z: 2 }[INSP.cut])) < 0.75) return HACH_NUE; }      // plan de coupe qui contient l'axe, ou presque
  return (INSP.hach || inspHachures()).get(u) || 1;
}
// Hachure de chaque pièce, une fois par robot inspecté, à la première coupe. Voisines : pièces qui passent dans une même case de 2,5 mm (points pris sur leurs triangles, robot remonté). Puis, de la
// pièce qui touche le plus les autres à celle qui les touche le moins, l'hachure la moins portée autour d'elle ; à égalité, celle des pièces du même nom. Le calcul (0,1 à 0,4 s) est fait d'avance, par
// tranches de quelques millisecondes, après l'ouverture (hachSuite) ; une coupe demandée plus tôt le finit tout de suite.
function* hachCalcul() {
  const flex = new Map(), pareil = u => { if (!/^flexspline_(dents|jupe)$/.test(u.base)) return u; if (!flex.has(u.org)) flex.set(u.org, u); return flex.get(u.org); };      // denture et jupe : une seule pièce
  const ex = INSP.exNow ?? INSP.ex, C = 2.5, U = INSP.units.filter(u => hachPleine(u) !== 'bille' && pareil(u) === u), cases = new Map(), V = U.map(() => new Map()), inv = new THREE.Matrix4(), L0 = [];
  inspPose(0); inv.copy(INSP.root.matrixWorld).invert(); U.forEach((u, n) => (flex.get(u.org) === u ? INSP.units.filter(e => pareil(e) === u).flatMap(e => e.meshes) : u.plein || u.meshes).forEach(m => L0.push([n, m.geometry, inv.clone().multiply(m.matrixWorld).elements]))); inspPose(ex);
  let t0 = performance.now();
  for (const [n, g, e] of L0) {
    if (performance.now() - t0 > 4) { yield; t0 = performance.now(); }
    const P = hachPoints(g, C); let av = NaN;
    for (let k = 0; k < P.length; k += 3) {
      const x = P[k], y = P[k + 1], z = P[k + 2], c = Math.round((e[0] * x + e[4] * y + e[8] * z + e[12]) / C + 1024) * 4194304 + Math.round((e[1] * x + e[5] * y + e[9] * z + e[13]) / C + 1024) * 2048 + Math.round((e[2] * x + e[6] * y + e[10] * z + e[14]) / C + 1024);
      if (c === av) continue; av = c; const L = cases.get(c); if (!L) { cases.set(c, [n]); continue; } if (L.includes(n)) continue;
      L.forEach(j => { V[n].set(j, (V[n].get(j) || 0) + 1); V[j].set(n, (V[j].get(n) || 0) + 1); }); L.push(n);
    }
  }
  yield; const H = new Array(U.length).fill(0), nom = u => (u.org ? u.org.mod + '|' : '') + (u.base || u.key), vus = new Map();
  U.map((u, n) => [n, [...V[n].values()].reduce((a, b) => a + b, 0)]).sort((a, b) => b[1] - a[1]).forEach(([n]) => {
    const cout = INSP_HACH.map((h, s) => s && s < HACH_NUE ? s * 1e-3 : Infinity);
    V[n].forEach((w, j) => { if (!H[j]) return; for (let s = 1; s < HACH_NUE; s++) cout[s] += s === H[j] ? w : INSP_HACH[s][1] === INSP_HACH[H[j]][1] ? 0.15 * w : 0; });
    const deja = vus.get(nom(U[n])); if (deja && cout[deja] < 1) cout[deja] = -1;
    H[n] = cout.indexOf(Math.min(...cout)); if (!deja) vus.set(nom(U[n]), H[n]);
  });
  INSP.voisins = { U, V, H }; INSP.hach = new Map(U.map((u, n) => [u, H[n]])); INSP.units.forEach(u => { const p = pareil(u); if (p !== u) INSP.hach.set(u, INSP.hach.get(p)); });
}
function inspHachures() { const it = INSP.hachCours || (INSP.hachCours = hachCalcul()); while (!INSP.hach) it.next(); return INSP.hach; }
async function hachSuite() {
  const root = INSP.root; await souffle(600); if (INSP.root !== root || INSP.hach) return;
  const it = INSP.hachCours || (INSP.hachCours = hachCalcul()); while (INSP.root === root && !INSP.hach) { it.next(); await souffle(16); }
}
// Points répartis sur une géométrie (repère de la pièce), à peu près un par case de c mm : gardés avec elle
const HACH_PTS = new WeakMap();
function hachPoints(g, c) {
  let R = HACH_PTS.get(g); if (R) return R; const P = g.attributes.position, I = g.index, d = g.drawRange, a = d.start, n = Math.min(d.count, (I ? I.count : P.count) - a) / 3 | 0, pas = Math.max(1, Math.floor(n / 900)), L = [], A = V3(), B = V3(), D = V3();
  for (let t = 0; t < n; t += pas) {
    const k = a + 3 * t; [A, B, D].forEach((v, j) => v.fromBufferAttribute(P, I ? I.getX(k + j) : k + j));
    const m = Math.min(40, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(D), D.distanceTo(A)) / c));
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const x = i / m, y = j / m, z = 1 - x - y; L.push(A.x * x + B.x * y + D.x * z, A.y * x + B.y * y + D.y * z, A.z * x + B.z * y + D.z * z); }
  }
  HACH_PTS.set(g, R = new Float32Array(L)); return R;
}

// ----- Construction du robot inspecté -----
function inspBuild(R) {
  if (INSP.root) {
    const keep = new Set(GEO.values());
    INSP.sub.forEach(g => keep.add(g));
    Object.values(GLB.nodes || {}).forEach(mod => Object.values(mod || {}).forEach(L => Array.isArray(L) && L.forEach(e => { if (e && e.g) keep.add(e.g); })));
    Object.values(DECOR.models || {}).forEach(M => M && M.parts && M.parts.forEach(p => { if (p && p.g) keep.add(p.g); }));
    (MECA.geo || []).forEach(g => keep.add(g));
    const done = new Set();
    INSP.root.traverse(o => { const g = o.geometry; if (g && !keep.has(g) && !done.has(g)) { done.add(g); g.dispose(); } });
    INSP.scene.remove(INSP.root); INSP.root = null;
  }
  // glbSuivi (09_scene.js) note ce que cette construction demande aux modèles : INSP.dem (groupes), INSP.tard (fichiers du site pas encore lus : inspOpen les rattrape)
  const K = inspKit(R), SG = []; let body;
  Object.assign(INSP, glbSuivi(() => {
    body = BUILD[R.id](T.M, K);
    K.motors.forEach(m => { m.grp.visible = true; });
    // Organes ajoutés (faisceau, piles, panneau, poignet…) : dans le repère de chaque segment
    body.root.traverse(o => { const k = o.userData.seg; if (k !== undefined && !SG[k]) SG[k] = o; });
    INSP.lier = R.id !== 'r6' ? K.lier || null : inspExtras6R(K, T.M, { root: SG[0], j1: SG[1], j2: SG[2], j3: SG[3], j4: SG[4], j5: SG[5], a: 0.45 * R.A3, b: 0.55 * R.A3, D1: R.D1, A2: R.A2 });
  }));
  const rings = []; body.root.traverse(o => { if (o.isMesh && o.material === INSP_RING) rings.push(o); }); rings.forEach(o => o.parent.remove(o));
  if (body.tool) body.tool(R.id === 'delta' ? 'cup' : undefined);
  INSP.q0 = (R.q0 || R.joints.map(() => 0)).slice(); body.set(INSP.q0);
  INSP.scene.add(body.root); body.root.updateMatrixWorld(true);
  Object.assign(INSP, { R, K, body, root: body.root, root0: { p: body.root.position.clone(), q: body.root.quaternion.clone() }, fen: 0, units: [], meshes: [], sel: null, hov: null, hidden: new Set(), ghost: new Set(), exE: [], foc: null, focBack: null, meca: null, hach: null, hachCours: null, hachK: '',
    qc: INSP.q0.slice(), qj: INSP.q0.slice(), qm: INSP.q0.slice(), qd: INSP.q0.map(() => 0), off: INSP.q0.map(() => 0), an: null });
  // u.seul : montrée seulement quand son ensemble est ouvert (bout de câble coupé, fiche droite) ; sur le robot entier, le câblage de la scène prend sa place
  // Une « unité » = ce qu'on choisit d'un clic : une pièce d'organe (un aimant), une pièce étiquetée d'un montage (une pince), ou un matériau d'un segment de robot
  const U = new Map(), vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  body.root.traverse(o => {
    if (!o.isMesh || !vis(o) || !o.material || o.material.isMeshBasicMaterial || o.material.isLineBasicMaterial) return;
    let seg = 0, org = null, fi = null, fiObj = null;
    for (let p = o; p; p = p.parent) {
      if (fi === null && p.userData.fi) { fi = p.userData.fi; fiObj = p; }
      if (!org && p.userData.orgInst) { org = p.userData.orgInst; org.uid = org.uid || p.uuid; }
      if (p.userData.seg !== undefined) { seg = p.userData.seg; break; }
    }
    const ip = o.userData.ip || {}, mn = (o.material.name || '').split('#')[0];
    let key, uid, base = null, l0 = false;                                  // l0 : pièce du carénage, quelle que soit sa fiche
    if (org && ip.piece) { base = ip.piece.replace(/_\d+$/, ''); key = inspPieceKey(base, org.mod); uid = o.uuid; }
    else if (ip.mod && /^seg\d$/.test(ip.grp || '')) {
      const k = +ip.grp.slice(3), S = (INSP_SEG[ip.mod] || [])[k];
      key = /^decal\||^noir_marquage/.test(mn) ? 'marquage' : !S ? 'piece' : typeof S === 'string' ? S : S[mn] || S._;
      uid = ip.mod + '|' + k + '|' + key;
    } else if (ip.mod && (INSP_GRP[ip.mod] || {})[ip.grp]) {
      const S = INSP_GRP[ip.mod][ip.grp]; key = /^decal\||^noir_marquage/.test(mn) ? 'marquage' : S[mn] || S._; uid = ip.mod + '|' + ip.grp + '|' + key; l0 = true;
    } else if (fi) { key = fi; uid = fiObj.uuid; }
    else if (o.userData.decal) { key = 'marquage'; uid = 'decal|' + seg; }
    else if (o.material === T.M.cable) { key = 'cable'; uid = 'cable|' + seg; }
    else { key = 'piece'; uid = o.uuid; }
    if (!FICHES[key]) key = 'piece';
    let u = U.get(uid);
    if (!u) {
      // vitré : les carters de cet organe-ci (le frein d'un moteur reste opaque ; l'électroaimant de l'axe 3, vitré, laisse voir sa bobine)
      const F = FICHES[key], l1 = org && (ORG[org.mod] || {}).l1, layer = org ? ((l1 ? l1.includes(key) : INSP_L1.has(key)) && base !== 'frein_bobine' ? 1 : 2) : F.cat === 'struct' || l0 ? 0 : 2;     // le capot pèle avec ce qu'il emporte
      u = { id: U.size, key, base, piece: ip.piece || null, seg, org, cat: F.cat, layer, meshes: [], seul: !!org && (/^cable_(gaine|ame|cuivre)/.test(base) || !!o.userData.seul), box: new THREE.Box3(), hollow: layer === 0 && !!ip.mod && /^seg/.test(ip.grp || '') }; U.set(uid, u);
    }
    if (org && org.i === undefined && seg) org.i = seg - 1;                 // Delta : le réducteur RV n'a pas de numéro d'axe, son bras le donne
    u.meshes.push(o); o.userData.unit = u; o.userData.m0 = o.material; if (!org && (INSP_NUES.has(key) || INSP_VITREES[R.id] && !INSP_VITREES[R.id].has(key))) u.layer = 2;
    o.castShadow = o.receiveShadow = false;
  });
  INSP.units = [...U.values()]; inspOuvrables(); INSP.meshes = INSP.units.flatMap(u => u.plein ? u.plein.concat(u.ouvert) : u.meshes);
  // Noms des pièces répétées dans un même organe (aimant 3 / 8)
  inspGroupe(INSP.units.filter(u => u.org && u.base), u => u.org.uid + '|' + u.base).forEach(L => { if (L.length > 1) L.forEach((u, i) => { u.nth = [i + 1, L.length]; }); });
  inspExplodeSetup(R, body);
  mecaSetup();                                                              // engrenages, cames, disques : ce qui tourne quand l'axe bouge (meca.js)
  inspSpin(INSP.q0);
  INSP.box0 = inspBox(inspVues()); inspPose(1); INSP.box1 = inspBox(inspVues()); inspPose(INSP.ex);
  inspOmbreSemis(); INSP.sol = inspSol();
  inspMats(); inspTree(); inspFiche(); inspCount(); inspJogUi(); hachSuite();
}
// « carter_ecorche » (et sa « _tranche » de métal nu) : le même carter, ouvert d'une fenêtre fraisée comme sur un moteur de démonstration. Ce n'est pas une pièce de plus :
// c'est l'autre géométrie de l'unité « carter », que inspMats met à la place de la première dans l'ensemble ouvert (un modèle sans ces pièces garde ses carters vitrés).
function inspOuvrables() {
  const E = INSP.units.filter(u => u.org && /_ecorche/.test(u.base || '')); INSP.units.forEach(u => { u.layer0 = u.layer; }); if (!E.length) return;
  INSP.units = INSP.units.filter(u => !E.includes(u)); INSP.units.forEach((u, i) => { u.id = i; });
  E.forEach(e => { const b = e.base.replace(/_ecorche(_tranche)?/, ''), u = INSP.units.find(v => v.org === e.org && v.base === b);
    e.meshes.forEach(m => { m.visible = false; if (u) m.userData.unit = u; }); if (u) { u.plein = u.plein || u.meshes; u.ouvert = (u.ouvert || []).concat(e.meshes); } });
}
// Carters de l'ensemble ouvert : 0, comme ailleurs (opaques, puis vitrés selon la pelure) ; 1, ouverts d'une fenêtre ; 2, entiers et opaques, sous le plan de coupe
const inspFenetre = () => !INSP.foc || !INSP.foc.fen || INSP.peel < 0.5 || INSP.peel > 0.9 ? 0 : INSP.cut ? 2 : 1;
// ----- Ombre au sol : celle du robot (ou de l'ensemble ouvert) sous un ciel de studio -----
// Un point du sol perd la part de ciel que le robot lui cache : une matière à la hauteur h y compte sur un disque de rayon ≈ h (noyau h² / π (r² + h²)²).
// L'ombre est donc nette et dense au contact, large et pâle sous un bras en l'air. Calcul sur une grille, sans rendu de plus ni lampe à ombre : des
// points semés une fois sur les pièces (inspOmbreSemis) suivent leur maille, tombent dans la couche de leur hauteur, et chaque couche est floutée de son
// rayon. n : côté de la grille ; h : hauteurs des couches et flou : écart type du flou, en parts de h ; force : ombre la plus dense ; vitre : part d'une pièce vitrée
const INSP_OMBRE = { n: 144, h: [0, 0.06, 0.18, 0.42, 0.9], flou: 0.8, force: 0.52, vitre: 0.5, points: 14000,
  nuit: 0.44, encre: { clair: [2, 2, 3], sombre: [24, 27, 33] } };                                         // sombre : une ombre ne se voit pas sur un fond noir. Le sol reçoit un rond de lumière (nuit : sa force), et l'ombre y est découpée. encre : couleur linéaire
// Hauteur du sol : les pieds du robot (ses vis de fixation entrent dans le sol) ; sinon le plus bas de la boîte
const inspSol = () => { const z = (INSP.foc ? INSP.foc.b0 : INSP.box0).min.z; return !INSP.foc && z > -40 ? 0 : z; };
// Semis : un point tous les « pas » mm² de surface, dans le repère de la maille ; les triangles d'une grosse maille sont pris de k en k
function inspOmbreSemis() {
  const b = INSP.box0.getSize(V3()), pas = b.lengthSq() / INSP_OMBRE.points * 1.6, S = INSP.semis = [];
  INSP.meshes.forEach(m => {
    if (m.isInstancedMesh || m.userData.m0.name && m.userData.m0.name.startsWith('decal|')) return;
    const g = m.geometry, P = g.attributes.position, I = g.index && g.index.array, a0 = g.drawRange.start, n = Math.min(I ? I.length : P.count, a0 + g.drawRange.count) - a0, k = 3 * Math.max(1, Math.ceil(n / 3 / 1200)), L = [];
    const A = P.isInterleavedBufferAttribute ? null : P.array, s = P.itemSize; if (!A) return;
    let acc = pas / 2, t = 0;
    for (let i = a0; i + 2 < a0 + n; i += k) {
      const a = (I ? I[i] : i) * s, c = (I ? I[i + 1] : i + 1) * s, d = (I ? I[i + 2] : i + 2) * s;
      const ux = A[c] - A[a], uy = A[c + 1] - A[a + 1], uz = A[c + 2] - A[a + 2], vx = A[d] - A[a], vy = A[d + 1] - A[a + 1], vz = A[d + 2] - A[a + 2];
      for (acc += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 * k / 3; acc >= pas; acc -= pas) {
        t++; let p = (t * 0.754877666) % 1, q = (t * 0.569840291) % 1; if (p + q > 1) { p = 1 - p; q = 1 - q; }      // suite à faible discrépance : points bien répartis
        L.push(A[a] + p * ux + q * vx, A[a + 1] + p * uy + q * vy, A[a + 2] + p * uz + q * vz);
      }
    }
    if (L.length) S.push({ m, p: new Float32Array(L) });
  });
  INSP.semisPas = pas; INSP.semisN = S.reduce((v, e) => v + e.p.length / 3, 0); INSP.ombre0 = true;
  if (INSP.blob) return;                                                    // le sol, une fois : ici, pour que son programme soit compilé avec les autres (chauffePrete)
  const n = INSP_OMBRE.n, t = new THREE.DataTexture(new Uint8Array(4 * n * n), n, n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter;
  INSP.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); INSP.blob.renderOrder = -1; INSP.scene.add(INSP.blob);
  INSP.omb = { W: new Float32Array(0), C: INSP_OMBRE.h.map(() => new Float32Array(n * n)), T: new Float32Array(n * n) };
}
function inspOmbre() {
  const O = INSP_OMBRE, n = O.n, K = O.h.length, B = INSP.blob; INSP.ombre0 = false;
  const D = INSP.omb, C = D.C; if (D.W.length < 4 * INSP.semisN) D.W = new Float32Array(4 * INSP.semisN);
  const W = D.W, pc = INSP.plane.normal, pd = INSP.plane.constant; let N = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zb = INSP.sol, z1 = -1e9;
  INSP.semis.forEach(({ m, p }) => {
    if (!m.visible) return;
    const e = m.matrixWorld.elements, w = m.material.transparent ? O.vitre : 1;
    for (let i = 0; i < p.length; i += 3) {
      const x = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12], y = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13], z = e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2] + e[14];
      if (pc.x * x + pc.y * y + pc.z * z + pd < 0) continue;                 // moitié enlevée par la coupe
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < zb - 40) zb = z; if (z > z1) z1 = z;
      W[N++] = x; W[N++] = y; W[N++] = z; W[N++] = w;
    }
  });
  B.visible = N > 0; if (!N) return;
  // Grille carrée : l'emprise des pièces, plus la place des flous (l'ombre s'éteint avant le bord)
  const H = Math.max(z1 - zb, 0.1 * (x1 - x0), 0.1 * (y1 - y0), 1), cote = Math.max(x1 - x0, y1 - y0) + 1.7 * H, c = cote / n, gx = (x0 + x1 - cote) / 2, gy = (y0 + y1 - cote) / 2, pas = INSP.semisPas / (c * c);
  C.forEach(G => G.fill(0));
  for (let i = 0; i < N; i += 4) {
    const h = clamp((W[i + 2] - zb) / H, 0, O.h[K - 1]); let k = 0; while (k < K - 2 && h > O.h[k + 1]) k++;
    const f = (h - O.h[k]) / (O.h[k + 1] - O.h[k]), u = (W[i] - gx) / c - 0.5, v = (W[i + 1] - gy) / c - 0.5, a = u | 0, b = v | 0, s = u - a, r = v - b, j = b * n + a, w = W[i + 3] * pas;
    for (let q = 0; q < 2; q++) { const G = C[k + q], x = w * (q ? f : 1 - f); G[j] += x * (1 - s) * (1 - r); G[j + 1] += x * s * (1 - r); G[j + n] += x * (1 - s) * r; G[j + n + 1] += x * s * r; }
  }
  // Matière → part cachée (deux feuilles superposées ne cachent pas deux fois), puis flou de chaque couche (trois moyennes glissantes ≈ une gaussienne)
  C.forEach((G, k) => {
    for (let i = 0; i < G.length; i++) if (G[i] > 0) G[i] = 1 - Math.exp(-1.6 * G[i]);
    const r = Math.max(1, Math.round(O.flou * O.h[k] * H / c)); for (let q = 0; q < 3; q++) { inspFlou(G, D.T, n, r); inspFlou(D.T, G, n, r); }
  });
  const A = B.material.map.image.data, nuit = theme === 'dark', E = O.encre[nuit ? 'sombre' : 'clair'];
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    let v = 1; for (let k = 0; k < K; k++) v *= 1 - C[k][i];
    const g = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, bo = Math.min(x, y, n - 1 - x, n - 1 - y) / (0.12 * n);      // grain d'un demi-niveau : pas de paliers dans le dégradé
    const a = nuit ? O.nuit * (1 - ss(0.05, 1, Math.hypot(x / n - 0.5, y / n - 0.5) * 2)) * Math.max(0, 1 - 1.25 * (1 - v)) : O.force * (1 - v) * ss(0, 1, bo);
    A[4 * i] = E[0]; A[4 * i + 1] = E[1]; A[4 * i + 2] = E[2]; A[4 * i + 3] = clamp(255 * a + (a > 0.002 ? g - Math.floor(g) - 0.5 : 0), 0, 255);
  }
  B.material.map.needsUpdate = true;
  B.position.set(gx + cote / 2, gy + cote / 2, zb - 0.5); B.scale.set(cote, cote, 1);
}
// Moyenne glissante de rayon r (en cellules) le long des lignes de A, rangée en colonnes dans Z : deux appels floutent dans les deux sens
function inspFlou(A, Z, n, r) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < n; y++) {
    const l = y * n; let s = 0; for (let x = 0; x <= Math.min(r, n - 1); x++) s += A[l + x];
    for (let x = 0; x < n; x++) { Z[x * n + y] = s * k; if (x + r + 1 < n) s += A[l + x + r + 1]; if (x - r >= 0) s -= A[l + x - r]; }
  }
}
// Unités du robot entier : sans celles qui ne se montrent que dans leur ensemble ouvert (u.seul)
const inspVues = () => INSP.units.filter(u => !u.seul);
// Repère et taille d'une unité, dans le monde (pose et éclatement du moment)
function inspBox(units, out = new THREE.Box3()) {
  out.makeEmpty(); const b = new THREE.Box3();
  const mi = new THREE.Matrix4();
  units.forEach(u => u.meshes.forEach(m => { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
    if (!m.isInstancedMesh) { out.union(b.copy(g.boundingBox).applyMatrix4(m.matrixWorld)); return; }              // crans de courroie : un volume par instance
    for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mi); out.union(b.copy(g.boundingBox).applyMatrix4(mi.premultiply(m.matrixWorld))); } }));
  return out;
}
// Vue éclatée : trois temps qui se chevauchent. A : les segments glissent le long de leur axe ; B : moteurs et réducteurs sortent de leur logement ;
// C : chaque organe s'ouvre, ses pièces s'écartent le long de son axe (et les pièces satellites vers l'extérieur).
function inspExplodeSetup(R, body) {
  const E = INSP.exE, add = (obj, dir, dist, st) => { if (dist) E.push({ obj, dir: dir.clone().normalize(), dist, st, base: obj.position.clone() }); };
  if (R.id === 'delta') {
    body.pivs.forEach((p, i) => add(p, V3(DELTA_U[i][0], DELTA_U[i][1], 0), 150, 0));
    body.swings.forEach(s => add(s, V3(0, -1, 0), 55, 0));
    add(body.plat, V3(0, 0, -1), 230, 0);
    body.root.children.forEach(o => { const f = o.userData.fi; if (f === 'tige_carbone' || f === 'ressort_traction') add(o, V3(0, 0, -1), 115, 0); });
  } else {
    const T6 = INSP_SEGX[R.id] || {};
    body.root.traverse(o => { const s = o.userData.seg; if (o !== body.root && o.isGroup && s && T6[s] && o.parent && o.parent.userData.seg !== s) add(o, V3(...T6[s][0]), T6[s][1], 0); });
  }
  body.root.traverse(o => { const x = o.userData.ex; if (x) add(o, V3(...x[0]), x[1], x[2]); });     // pièces qui partent seules : capot du bras 2 du SCARA, ses vis
  body.root.traverse(o => {
    const oi = o.userData.orgInst; if (!oi) return;
    const inner = o.children[0], sz = inner ? inner.scale.z : 1, L = { servo: 150 * 0.72, hd: 44 * 1.15, rv: 97 * 0.55 }[oi.key] * sz, Lm = (ORG[oi.mod] || {}).L || L;   // taille réelle : sa course (ORG)
    if (Lm) add(o, V3(0, 0, 1).applyQuaternion(o.quaternion), Lm * (R.id === 'r2' ? 0.6 : 1), 1);
  });
  INSP.units.forEach(u => {
    if (!u.org || !u.base) return; const X = INSP_EXP[u.org.key]; if (!X) return;
    const Om = ORG[u.org.mod] || {}; let v = (Om.ex || {})[u.base] ?? X[u.base];
    const m = u.meshes[0], b = m.geometry.boundingBox, c = b.getCenter(V3()), xu = Om.eu || X.u;       // composant réel : son éclaté et son unité (fiche)
    const piv = m.parent.parent && m.parent.parent.userData.pivot; if (piv) c.add(piv);       // maille centrée sur son propre axe (poulies motrices)
    if (/^cable_/.test(u.base)) c.set(0, Math.abs(c.y), c.z);                  // bouts de câble (sortie du côté y) : ils partent droit avec leur fiche, gaine et conducteurs ensemble
    if (v === 'z') v = [c.z < 17 ? -0.95 : 0.95, 0.12];
    if (!v) return;
    const dir = V3(0, 0, v[0] * xu), rr = Math.hypot(c.x, c.y);
    if (v[1] && rr > 2) dir.add(V3(c.x / rr * v[1] * xu, c.y / rr * v[1] * xu, 0));
    const d = dir.length(); if (d > 0.01) [m, ...(u.ouvert || [])].forEach(o => add(o, dir, d, 2));
  });
  E.forEach(e => { e.o0 = e.obj.position.clone(); });
}
function inspW() { const x = INSP.exNow ?? INSP.ex; return [ss(0, 0.42, x), ss(0.28, 0.72, x), ss(0.55, 1, x)]; }
// Part de l'éclaté pour un objet : les trois temps du robot ; dans un ensemble ouvert, seules ses pièces s'écartent, sur toute la course du curseur
function inspExW(e, w) { return INSP.foc ? (e.foc ? 1.6 * ss(0, 1, INSP.exNow ?? INSP.ex) : 0) : w[e.st]; }      // seul, l'ensemble s'écarte plus
// Pose : on remet chaque objet à sa place, on rejoue la pose des articulations (le Delta replace tiges et plateforme), puis on ajoute les écarts de l'éclaté
// et le mouvement des mécanismes (meca.js : leurs pièces partent de la place que leur donne l'éclaté)
function inspPose(x, q) {
  INSP.exNow = x; const w = inspW();
  INSP.exE.forEach(e => e.obj.position.copy(e.base));
  if (q) { INSP.body.set(q); INSP.exE.forEach(e => e.base.copy(e.obj.position)); }
  INSP.exE.forEach(e => e.obj.position.addScaledVector(e.dir, e.dist * inspExW(e, w)));
  mecaApply(INSP.qm || INSP.q0);
  if (INSP.lier) INSP.lier();                                               // faisceau du 6 axes, gaine du SCARA et du 3R : suivent les axes et l'éclaté
  INSP.root.updateMatrixWorld(true); INSP.exNow = null; INSP.ombre0 = true;
}
// Boîtes de référence (coupe, vues) : le robot, ou l'ensemble ouvert
const inspB0 = () => INSP.foc ? INSP.foc.b0 : INSP.box0, inspB1 = () => INSP.foc ? INSP.foc.b1 : INSP.box1;

// ----- État des matériaux (pelure, fantôme, choix, survol, coupe) -----
function inspLayerOp(l) { const p = INSP.peel * 2; return l === 0 ? 1 - 0.9 * ss(0, 1, p) : l === 1 ? 1 - 0.9 * ss(1, 2, p) : 1; }
function inspMats() {
  const S = INSP.sel, sel = S ? new Set(S.units) : null, foc = S && S.focus, po = S && !foc && S.unit && S.unit.org, F = INSP.foc, fen = INSP.fen = inspFenetre();
  INSP.units.forEach(u => {
    u.layer = fen && u.org === F.org ? 2 : u.layer0;
    if (u.plein) { u.meshes = fen === 1 ? u.ouvert : u.plein; (fen === 1 ? u.plein : u.ouvert).forEach(m => { m.visible = false; }); }
    const L = 'L' + u.layer + (u.hollow ? 'h' : ''), hid = INSP.hidden.has(u) || (F ? !F.set.has(u) || !!F.seul && !F.seul.has(u) : u.seul);
    const kind = sel && sel.has(u) ? (foc ? L : 'S') : INSP.hov === u ? 'H' : INSP.ghost.has(u) || foc || po && (u.org !== po || u.layer === 1) ? 'G' : L;
    const hach = INSP.cut && !hid ? inspHach(u) : 0;
    u.meshes.forEach(m => { m.visible = !hid; m.material = inspVar(m.userData.m0, kind, hach); m.renderOrder = 2 - u.layer; });      // verre : l'organe d'abord, puis son carter, puis le carénage
  });
  inspMatParams();
  if (INSP.meca) mecaApply(INSP.qm || INSP.q0);
}
function inspMatParams() {
  if (inspFenetre() !== (INSP.fen || 0)) return inspMats();                  // la pelure ou la coupe vient d'ouvrir ou de fermer la fenêtre des carters
  const ops = [0, 1, 2].map(inspLayerOp), cut = !!INSP.cut; INSP.ombre0 = true;      // pièces cachées, vitrées ou coupées : l'ombre change
  INSP.vars.forEach(V => Object.values(V).forEach(m => {
    const u = m.userData, k = u.kind;
    let op = k === 'G' ? 0.1 : k[0] === 'L' ? u.o0 * ops[+k[1]] : u.o0;
    if (k === 'S' || k === 'H') op = Math.max(op, 0.92);
    const tr = op < 0.999;
    if (m.transparent !== tr || m.depthWrite === tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; }
    // Pièces emboîtées (stator dans le carter, roulement dans la bride) : surfaces confondues. La surface translucide passe un cheveu derrière,
    // sinon elle scintille en stries sur la pièce qu'elle recouvre.
    // Deux pièces opaques aux faces confondues (organes emboîtés, faces d'une coupe) se départagent toujours de la même façon :
    // les matières colorées (aimants, cuivre, carte, isolants) et l'encre des plaques devant, puis le métal clair (arbre, pièces usinées) devant le sombre (carters).
    // Seulement pour un ensemble ouvert (vu de près) : sur le robot entier, ces décalages valent des millimètres et créeraient d'autres conflits.
    const p = u.po0, c = u.capCol.value, vif = Math.max(c.x, c.y, c.z) - Math.min(c.x, c.y, c.z) > 0.18, v = INSP.foc ? 1.5 : 1;
    const r = INSP.foc && !tr && !vif && !u.encre ? 1 + Math.round(20 * (1 - (c.x + c.y + c.z) / 3)) : 0;
    m.polygonOffset = p[0] || tr || r > 0; m.polygonOffsetFactor = p[0] ? p[1] : tr ? 4 * v : r * 0.2; m.polygonOffsetUnits = p[0] ? p[2] : tr ? 200 * v : r * 8;      // p[0] : décalque, il garde son avance
    m.opacity = op; u.verre.value = tr && !u.decal ? (cut ? 2 : 1) : 0; u.cap.value = cut && !tr && !u.decal ? 1 : 0;
    // Ensemble ouvert et coupé : le shader écrit la profondeur pour avancer la section (variante INSP_SEC) ; polygonOffset reste actif.
    const sec = !!cut && !!INSP.foc && k !== 'G';
    if (sec !== ('INSP_SEC' in m.defines)) { if (sec) m.defines.INSP_SEC = ''; else delete m.defines.INSP_SEC; m.needsUpdate = true; }
  }));
  // Plaque signalétique : une tôle nue. Sur un carter vitré elle ferait un carré gris qui flotte : on l'efface avec lui.
  INSP.units.forEach(u => { if (!/^plaque(_texte)?$/.test(u.base)) return; const off = INSP.hidden.has(u) || !!INSP.foc && (!INSP.foc.set.has(u) || !!INSP.foc.seul && !INSP.foc.seul.has(u)); u.meshes.forEach(m => { m.visible = !off && !(m.material.transparent && m.material.opacity < 0.5); }); });
}
// Plan de coupe : X, Y ou Z ; la moitié tournée vers la caméra disparaît (⇄ garde l'autre)
function inspCutSync() {
  const P = INSP.plane, b = inspB0();
  if (!INSP.cut) { P.set(V3(0, 0, 1), 1e7); }
  else {
    const ax = { x: 0, y: 1, z: 2 }[INSP.cut], n = V3(0, 0, 0), lo = b.min.getComponent(ax) - 2, hi = b.max.getComponent(ax) + 2, x = lo + (hi - lo) * INSP.cutP;
    n.setComponent(ax, INSP.cutFlip ? 1 : -1); P.set(n, INSP.cutFlip ? -x : x);
  }
  INSP.U.cutP.value.set(P.normal.x, P.normal.y, P.normal.z, P.constant);
  if (INSP.hachK !== INSP.cut) { INSP.hachK = INSP.cut; return inspMats(); }      // coupe ouverte, fermée ou d'un autre axe : chaque pièce prend sa hachure (inspHach)
  inspMatParams();
  if (INSP.meca) mecaApply(INSP.qm || INSP.q0);
}

// ----- Interface -----
const INSP_ICON = {
  eye: '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M1.5 10S4.8 4 10 4s8.5 6 8.5 6-3.3 6-8.5 6-8.5-6-8.5-6Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2.6" fill="currentColor"/></svg>',
  ghost: '<svg viewBox="0 0 20 20" width="16" height="16"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" opacity=".55"/></svg>',
};
function inspDom() {
  if (INSP.el) return;
  // Écran « Intérieur » de l'interface v3 : la scène sur tout l'écran, sous la barre du haut de l'atelier (qui reste utilisable, interieur.css) ;
  // à gauche les réglages (éclater, pelure, coupe), les axes à la main et la liste des ensembles et des pièces ; à droite la fiche ; en bas les vues.
  // Icônes : celles de la barre du bas de l'atelier (même dessin, une seule source).
  const el = document.createElement('div'); el.id = 'insp'; el.className = 'insp'; el.hidden = true; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Intérieur du robot'); el.dataset.volet = 'liste';
  const ic = sel => { const e = document.querySelector(sel + ' svg'); return e ? e.outerHTML : ''; };
  const svg = d => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const rg = (id, nom, lu, val) => `<div class="rg insp-rg nu"><i class="rg-p"></i><i class="rg-h"></i><span class="nom" aria-hidden="true">${nom}</span><input type="range" class="regle2" id="${id}" min="0" max="100" value="${val}" aria-label="${lu}"><div class="prise" title="Glisse pour régler ; au clavier : les flèches"></div><output id="${id}V" for="${id}"></output></div>`;
  const vue = (v, lu, sel) => `<button type="button" class="ico" data-v="${v}" aria-label="${lu}" title="${lu}">${ic(sel)}</button>`;
  el.innerHTML = `<div class="insp-gl" id="inspGl"></div><div class="insp-labs" id="inspLabs"></div><div class="insp-tip" id="inspTip" hidden></div>
  <nav class="verre insp-top" aria-label="Où tu es dans le robot"><button type="button" class="ico petit" id="inspBack">${svg('M9.5 6L4.5 11l5 5M4.5 11h13')}</button><span class="insp-steps" id="inspSteps"></span></nav>
  <div class="insp-robots" id="inspRobots" role="tablist" aria-label="Robot ouvert" hidden></div>
  <div class="insp-feuille">
    <div class="insp-volets" id="inspVolets" role="group" aria-label="Panneau affiché"><button type="button" data-iv="liste" aria-pressed="true">Pièces</button><button type="button" data-iv="fiche" aria-pressed="false">Fiche</button><button type="button" data-iv="regl" aria-pressed="false">Réglages</button></div>
    <div class="insp-col insp-g">
      <section class="verre pan insp-regl" aria-label="Regarder dedans">
        <div class="tete"><div><h2>Regarder dedans</h2><p>Éclater, effacer, couper</p></div><button type="button" class="ico petit" id="inspReset" aria-label="Tout remonter et tout réafficher" title="Tout remonter et tout réafficher">${svg('M5 9a7 7 0 1 1-.6 4.5M4 4.5V9h4.5')}</button></div>
        <div class="rgs">${rg('inspEx', 'Éclater', 'Éclater : écarter les pièces', 0)}${rg('inspPeel', 'Pelure', 'Pelure : effacer le carénage, puis les carters', 0)}</div>
        <div class="insp-coupe"><span id="inspCutL">Coupe</span><div class="qui" id="inspCut" role="group" aria-labelledby="inspCutL"><button type="button" data-cut="" aria-pressed="true">Non</button><button type="button" data-cut="x" aria-label="Couper selon X">X</button><button type="button" data-cut="y" aria-label="Couper selon Y">Y</button><button type="button" data-cut="z" aria-label="Couper selon Z">Z</button></div></div>
        <div class="insp-cutrow" id="inspCutRow" hidden><div class="rgs">${rg('inspCutP', 'Plan', 'Position du plan de coupe', 50)}</div><button type="button" class="ico petit" id="inspCutF" aria-label="Garder l’autre moitié" title="Garder l’autre moitié">${svg('M4 8h13M13.5 4.5L17 8l-3.5 3.5M18 14H5M8.5 10.5L5 14l3.5 3.5')}</button></div>
      </section>
      <section class="verre pan insp-jog" id="inspJog" hidden aria-label="Bouger les axes"></section>
      <section class="verre pan insp-liste" aria-label="Ensembles et pièces"><div id="inspNextH"></div><input type="search" id="inspQ" placeholder="Chercher : aimant, frein, codeur…" aria-label="Chercher une pièce" autocomplete="off"><div class="ip-next" id="inspNext"><div id="inspTree"></div></div><div id="inspLien"></div></section>
      <section class="verre pan insp-labos" id="inspLabos" aria-label="Labos de physique"><button type="button" class="insp-plier" id="inspLabosB" aria-expanded="false" aria-controls="inspLabosL"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3v5.5L4 16.4A1.8 1.8 0 0 0 5.6 19h10.8a1.8 1.8 0 0 0 1.6-2.6L13.5 8.5V3M7 3h8M6.4 13h9.2"/></svg><span><b id="inspLabosN"></b><small>courbes, essais, réglages</small></span><svg aria-hidden="true" class="insp-chev" width="8" height="12" viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 2l6 6-6 6"/></svg></button></section>
    </div>
    <div class="insp-col insp-d">
      <aside class="verre pan insp-pan" aria-label="Fiche">
        <div class="ip-top"><span class="ip-cat" id="inspCat"></span><button type="button" class="ico petit ip-x" id="inspClose" aria-label="Fermer : revenir à l’atelier" title="Revenir à l’atelier (Échap)">${svg('M6 6l10 10M16 6L6 16')}</button></div>
        <div class="ip-fiche" id="inspFiche" aria-live="polite"></div>
        <div class="ip-foot" id="inspFoot"></div>
        <div id="inspHold" hidden><span class="if-meta"><span id="inspName"></span><span id="inspCount"></span></span></div>
      </aside>
    </div>
  </div>
  <div class="rm-pop rm-labos" id="inspLabosL" role="group" aria-labelledby="inspLabosT" hidden></div>
  <div class="verre insp-ctl" role="group" aria-label="Vues, noms, mouvement">
    <div class="insp-vues" id="inspViews" role="group" aria-label="Vues">${vue('iso', 'Vue de trois quarts', '#dock [data-view="iso"]')}${vue('face', 'Vue de face', '#dock [data-view="face"]')}${vue('cote', 'Vue de côté', '#dock [data-view="cote"]')}${vue('dessus', 'Vue de dessus', '#dock [data-view="dessus"]')}</div>
    <i class="sep" aria-hidden="true"></i>
    <button type="button" class="insp-b" id="inspLab" aria-pressed="false" title="Nommer les pièces">Noms</button><button type="button" class="insp-b" id="inspJogB" aria-pressed="false" title="Un curseur par axe : rotors, engrenages et cames tournent au rapport des réducteurs">Axes</button>
    <i class="sep" aria-hidden="true"></i>
    <button type="button" class="insp-b" id="inspExPlay" title="Écarter toutes les pièces, ou les remettre en place">Démonter</button><button type="button" class="insp-b fort" id="inspAnim" aria-pressed="false" title="Rotors, engrenages et cames tournent au rapport des réducteurs">▶ Animer le robot</button>
    <i class="sep insp-z" aria-hidden="true"></i>
    <button type="button" class="ico insp-z" id="inspZm" aria-label="S’éloigner" title="S’éloigner">${ic('#zmoins')}</button><button type="button" class="ico insp-z" id="inspZp" aria-label="S’approcher" title="S’approcher">${ic('#zplus')}</button>
    <i class="sep" aria-hidden="true"></i>
    <button type="button" class="ico" id="inspTheme" aria-pressed="false" aria-label="Mode sombre" title="Basculer entre le mode clair et le mode sombre">${ic('#themebtn')}</button>
  </div>
  <div class="ici insp-ici" id="inspIci" aria-hidden="true" hidden><b>Commence ici</b><span>ouvre un moteur</span></div>`;
  document.body.appendChild(el); INSP.el = el; INSP.meta = el.querySelector('.if-meta');
  $('inspRobots').innerHTML = ROBOTS.map(R => `<button type="button" role="tab" data-r="${R.id}">${INSP_NAME[R.id] || R.name}</button>`).join('');
  $('inspRobots').addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (b) inspRobotVa(b.dataset.r); });
  // Fil des étapes : revenir en arrière, changer de robot (étape 1), ouvrir le labo (étape 4)
  $('inspSteps').addEventListener('click', e => {
    const b = e.target.closest('button[data-step]'); if (!b || b.disabled) return;
    const n = +b.dataset.step, now = inspStep();
    if (n === 1) { if (now === 1) inspMenu($('inspRobots').hidden); else if (INSP.foc) inspFocus(null); else inspSelect(null); }
    else if (n === 2) { if (INSP.foc) inspSelect(null); else if (INSP.sel) { const o = inspFicheOrg(); if (o) inspFocus(o); } }
    else if (n === 4) { const l = inspFicheLab(); if (l) physOpen(l.id, inspPhysCtx(inspFicheOrg())); }
  });
  el.addEventListener('pointerdown', e => { if (!$('inspRobots').hidden && !e.target.closest('#inspRobots,[data-step="1"]')) inspMenu(false); }, true);
  document.addEventListener('pointerdown', e => { if (!PHYS.on && !$('inspLabosL').hidden && !$('inspLabosL').contains(e.target) && !$('inspLabosB').contains(e.target)) inspLabos(false); }, true);
  $('inspClose').addEventListener('click', () => inspClose());
  $('inspBack').addEventListener('click', inspRetour);
  $('inspVolets').addEventListener('click', e => { const b = e.target.closest('[data-iv]'); if (b) inspVolet(b.dataset.iv); });
  $('inspZm').addEventListener('click', () => inspZoom(1.2)); $('inspZp').addEventListener('click', () => inspZoom(1 / 1.2));
  $('inspTheme').addEventListener('click', () => { $('themebtn').click(); $('inspTheme').setAttribute('aria-pressed', theme === 'dark'); });
  // Lignes de réglage : toute la rangée se glisse, la valeur suit le pointeur (le geste de l'écran Piloter) ; le curseur caché dessous garde le clavier
  let tenu = null;
  const viser = e => { const r = tenu.r, b = tenu.row.getBoundingClientRect(), st = +r.step || 1, a = +r.min, v = a + clamp((e.clientX - b.left - 8) / Math.max(1, b.width - 16), 0, 1) * (r.max - a), w = String(Math.round(v / st) * st);
    if (r.value !== w) { r.value = w; r.dispatchEvent(new Event('input', { bubbles: true })); } };
  const lacher = () => { if (tenu) { tenu.row.classList.remove('tient'); tenu = null; } };
  el.addEventListener('pointerdown', e => { const p = e.target.closest('.insp-rg .prise'); if (!p || e.button) return; const row = p.parentElement; tenu = { row, r: row.querySelector('.regle2') };
    p.setPointerCapture(e.pointerId); row.classList.add('tient'); tenu.r.focus({ preventScroll: true }); viser(e); e.preventDefault(); });
  el.addEventListener('pointermove', e => { if (tenu) viser(e); }); el.addEventListener('pointerup', lacher); el.addEventListener('pointercancel', lacher);
  const ex = $('inspEx'); ex.addEventListener('input', () => { INSP.exTo = null; inspSetEx(ex.value / 100); });
  $('inspExPlay').addEventListener('click', () => { const to = INSP.ex < 0.5 ? 1 : 0; INSP.exTo = { from: INSP.ex, to, t0: performance.now(), dur: INSP.foc ? 2000 : 2600 }; inspFrameTo(to ? inspB1() : inspB0(), INSP.foc ? 1 : 0.86); });
  $('inspPeel').addEventListener('input', e => { INSP.peelTo = null; INSP.peel = e.target.value / 100; inspPeelSync(); });
  $('inspCut').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; INSP.cut = b.dataset.cut;
    if (INSP.cut) { const ax = { x: 0, y: 1, z: 2 }[INSP.cut], c = inspB0().getCenter(V3()); INSP.cutFlip = INSP.camera.position.getComponent(ax) < c.getComponent(ax); INSP.cutP = 0.5; $('inspCutP').value = 50; }
    inspCutUi(); inspCutSync(); });
  $('inspCutP').addEventListener('input', e => { INSP.cutP = e.target.value / 100; inspCutUi(); inspCutSync(); });
  $('inspCutF').addEventListener('click', () => { INSP.cutFlip = !INSP.cutFlip; inspCutSync(); });
  $('inspViews').addEventListener('click', e => { const b = e.target.closest('button'); if (b) inspView(b.dataset.v, true); });
  $('inspLab').addEventListener('click', () => { INSP.labs = $('inspLab').getAttribute('aria-pressed') !== 'true'; inspLabels(); });
  $('inspAnim').addEventListener('click', () => inspAnimSet(!INSP.anim));
  $('inspLabosB').addEventListener('click', () => inspLabos($('inspLabosL').hidden)); inspLabos();
  $('inspJogB').addEventListener('click', () => { INSP.jog = !INSP.jog; inspJogUi(); if (INSP.jog) inspVolet('regl'); });
  $('inspJog').addEventListener('input', e => { const r = e.target.closest('input[data-i]'); if (!r) return; const v = +r.value; inspJogCurseur(+r.dataset.i, v); inspJogOut(); });
  $('inspJog').addEventListener('click', e => { if (e.target.closest('[data-j="repos"]')) { inspJogCurseur(null); inspJogUi(); } });
  $('inspReset').addEventListener('click', inspReset);
  $('inspQ').addEventListener('input', inspTree);
  // Arbre : clic sur une ligne (choisir), sur l'œil (masquer), sur le demi-disque (fantôme), sur le chevron (déplier)
  $('inspTree').addEventListener('click', e => {
    const row = e.target.closest('[data-k]'); if (!row) return;
    if (row.dataset.k === 'back') { inspFocus(null); return; }
    if (row.dataset.k === 'f:') { inspSelect(null); return; }
    const k = row.dataset.k, units = inspRowUnits(k), act = e.target.closest('button'), a = act && act.dataset.a, vue = a === 'eye' || a === 'gh';
    if (k.startsWith('g:') && !vue) {
      const kg = INSP.foc.org.key + '|' + k;
      if (a === 'tw') { INSP.gopen.has(kg) ? INSP.gopen.delete(kg) : INSP.gopen.add(kg); inspTree(); return; }
      inspSelect(units, null, true, null, INSP.foc.subs[+k.slice(2)]); return;
    }
    if (vue) {
      const S = a === 'eye' ? INSP.hidden : INSP.ghost, all = units.every(u => S.has(u)); units.forEach(u => all ? S.delete(u) : S.add(u));
      if (S === INSP.hidden && !all && INSP.sel) INSP.sel.units = INSP.sel.units.filter(u => !S.has(u));
      inspMats(); inspTree(); inspFiche(); return;
    }
    if (a === 'tw' || k.startsWith('c:')) { INSP.open.has(k) ? INSP.open.delete(k) : INSP.open.add(k); inspTree(); return; }
    inspSelect(units, k.startsWith('u:') ? units[0] : null, true);
  });
  // Panneaux (fiche, cartes d'ensembles, pieds) : tout ce qui porte data-do
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b) return; const S = INSP.sel, d = b.dataset.do;
    if (d === 'close') inspSelect(null);
    else if (d === 'unfoc') inspFocus(null);
    else if (d.startsWith('foc:')) { const u = INSP.units.find(v => v.org && v.org.uid === d.slice(4)); if (u) inspFocus(u.org); }
    else if (d.startsWith('phys:')) physOpen(d.slice(5), inspPhysCtx(inspFicheOrg()));
    else if (d.startsWith('lab:')) physOpen(d.slice(4), Object.assign(inspPhysCtx(null), { retour: ['aux labos', () => inspLabos(true, PHYS.lab.id)] }));
    else if (d === 'labos') { inspLabos(false); $('inspLabosB').focus({ preventScroll: true }); }
    else if (d.startsWith('tab:')) { INSP.tab = d.slice(4); inspFiche(); }
    else if (d === 'nomen') { INSP.nomen = !INSP.nomen; $('inspQ').value = ''; inspTree(); inspFiche(); $('inspNext').scrollTop = 0; }
    else if (d === 'iso' && S) { const keep = new Set(S.units); INSP.units.forEach(u => keep.has(u) ? INSP.ghost.delete(u) : INSP.ghost.add(u)); inspMats(); inspTree(); inspFiche(); }
    else if (d === 'hide' && S) { S.units.forEach(u => INSP.hidden.add(u)); inspSelect(null); inspMats(); inspTree(); }
    else if (d === 'all') { INSP.ghost.clear(); INSP.hidden.clear(); inspMats(); inspTree(); inspFiche(); }
    else if (d === 'zoom' && S) inspFrameTo(inspBox(S.units), 1.9);
  });
  // Choix à la souris : un clic bref (pas un glisser de la vue) ; survol : nom de la pièce sous le pointeur
  const gl = $('inspGl'); let down = null;
  gl.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; INSP.drag = true; INSP.cam = null; });
  window.addEventListener('pointerup', () => { INSP.drag = false; }); window.addEventListener('pointercancel', () => { INSP.drag = false; });
  gl.addEventListener('pointerup', e => { if (!down || e.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5 || performance.now() - down.t > 450) return; down = null;
    const u = inspPick(e); if (!u) inspSelect(null); else if (INSP.sel && INSP.sel.units.length === 1 && INSP.sel.units[0] === u) inspFrameTo(inspBox([u]), 2.2); else inspSelect([u], u, false); });
  gl.addEventListener('pointermove', e => { INSP.ptr = { x: e.clientX, y: e.clientY }; });
  gl.addEventListener('pointerleave', () => { INSP.ptr = null; });
  gl.addEventListener('dblclick', e => { const u = inspPick(e); if (u) inspFrameTo(inspBox([u]), 2.2); });
  $('inspLabs').addEventListener('click', e => { const l = e.target.closest('[data-u]'); if (!l) return; const u = INSP.units[+l.dataset.u];
    if (l.dataset.foc) inspFocus(u.org); else inspSelect([u], u, true); });      // pastille numérotée : comme sa ligne, elle ouvre le moteur
  // Clavier : l'atelier, dessous, ne le reçoit plus. Exceptions : une fenêtre ouverte par-dessus (recherche, « À retenir ») garde le sien,
  // Ctrl + K ouvre la recherche, et Échap referme d'abord le menu « Plus » de la barre du haut (11_navigation.js).
  window.addEventListener('keydown', e => {
    if (!INSP.on || document.querySelector('dialog[open]')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') return;
    if (e.key === 'Escape') { if ($('settings').open) return; e.preventDefault(); inspRetour(); }
    e.stopImmediatePropagation();
  }, true);
  window.addEventListener('resize', () => { if (INSP.on && !PHYS.on) inspResize(); });
  // Scène propre : lumière de studio et reflets de studio (inspStudio), échangés avec ceux de l'atelier à l'ouverture (inspEnv)
  // Les reflets portent l'essentiel (ciel en dégradé, boîte à lumière) ; les lampes directes, dans l'axe des mêmes sources, ne font que
  // poser un reflet net sur les métaux et un ombré franc sur les peintures. Plus de lumière d'ambiance uniforme : c'est elle qui aplatissait.
  const sc = INSP.scene = new THREE.Scene(); sc.environment = inspStudio() || T.scene.environment;
  sc.add(new THREE.HemisphereLight(0xf4f6fa, 0x3a3936, INSP_LUM.hemi));
  const lampe = (c, k, d) => { const l = new THREE.DirectionalLight(c, k); l.position.set(...d).multiplyScalar(2600); sc.add(l); return l; };
  lampe(0xfff4e8, INSP_LUM.boite, INSP_STUDIO.boite[0]); lampe(0xeaf2ff, INSP_LUM.contre, INSP_STUDIO.contre[0]); lampe(0xf2f6ff, INSP_LUM.debouchage, INSP_STUDIO.debouchage[0]);
  INSP.camera = new THREE.PerspectiveCamera(30, 1, 5, 40000); INSP.camera.up.set(0, 0, 1);
  INSP.controls = new THREE.OrbitControls(INSP.camera, gl);
  Object.assign(INSP.controls, { enableDamping: true, dampingFactor: 0.09, screenSpacePanning: true, minDistance: 60, maxDistance: 9000, rotateSpeed: 0.8 });
  INSP.plane = new THREE.Plane(V3(0, 0, 1), 1e7); T.renderer.localClippingEnabled = true;
  INSP.ray = new THREE.Raycaster(); INSP.ray.layers.enable(LOTS.calque);      // les pièces dessinées par un lot (09_lots.js) se visent toujours
}
// Reflets de studio (Z vers le haut), ceux des aperçus Cycles des organes (outils/modeles/blender/apercu.py : _monde, _lumiere) :
// la luminance ne dépend que de la hauteur de la direction regardée, presque noire sous l'horizon (sol sombre), grise à l'horizon,
// blanche au zénith ; le métal y prend un reflet clair en haut et sombre en bas, qui dessine chaque cylindre. S'y ajoutent les trois
// sources des aperçus, placées pour la vue 3/4 (qui regarde depuis +x, −y) : grande boîte à lumière devant, en haut ; débouchage froid
// à droite ; bande de contre-jour derrière, qui détoure les arêtes. Réglages : INSP_STUDIO et INSP_LUM, en tête du fichier.
function inspStudio() {
  if (INSP.env || !T.renderer) return INSP.env;
  try {
    const pm = new THREE.PMREMGenerator(T.renderer), es = new THREE.Scene(), S = INSP_STUDIO;
    const ciel = new THREE.SphereGeometry(10, 96, 48); ciel.rotateX(Math.PI / 2);                     // pôles sur z
    const P = ciel.attributes.position.array, C = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 3) {
      const h = P[i + 2] / 10, k = S.ciel.findIndex(c => c[0] >= h), [h1, l1] = S.ciel[Math.max(k, 1)], [h0, l0] = S.ciel[Math.max(k, 1) - 1];
      const l = l0 + (l1 - l0) * clamp((h - h0) / (h1 - h0), 0, 1); C[i] = l * 0.97; C[i + 1] = l * 0.985; C[i + 2] = l;     // à peine froid, comme le monde des aperçus
    }
    ciel.setAttribute('color', new THREE.BufferAttribute(C, 3));
    es.add(new THREE.Mesh(ciel, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const plan = ([d, [w, h], k], c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 9, h * 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide }));
      m.position.set(...d).multiplyScalar(9); m.up.set(0, 0, 1); m.lookAt(0, 0, 0); es.add(m); };
    plan(S.boite, [1, 0.97, 0.94]); plan(S.debouchage, [0.92, 0.96, 1]); plan(S.contre, [1, 1, 1]); plan(S.fond, [0.96, 0.98, 1]); plan(S.reflecteur, [1, 0.98, 0.95]); plan(S.carton, [0.97, 0.98, 1]);
    INSP.env = pm.fromScene(es, 0.015).texture; pm.dispose();
    es.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });
  } catch (e) { INSP.env = null; }
  return INSP.env;
}
// À l'ouverture, les matières qui portent leurs propres reflets (robots, organes : halle ou photo du décor) prennent ceux du studio ;
// à la fermeture, chacune retrouve les siens.
function inspEnv(on) {
  const e = inspStudio(); if (!e) return;
  if (on) {
    if (INSP.envWas) return;
    INSP.envWas = new Map();
    const mats = new Set([...GLB.mats, ...GLB.mats.map(m => GLB.dim.get(m)), ...Object.values(T.M || {}), ...Object.values(T.MD || {})]);
    mats.forEach(m => { if (m && m.envMap && m.envMap !== e) { INSP.envWas.set(m, [m.envMap, m.envMapIntensity]); m.envMap = e; m.envMapIntensity = (m.userData.envK ?? m.envMapIntensity) * INSP_LUM.env; } });
  } else if (INSP.envWas) { INSP.envWas.forEach(([w, k], m) => { m.envMap = w; m.envMapIntensity = k; }); INSP.envWas = null; }
}
function inspRobotsSync() { $('inspRobots').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.r === INSP.R.id)); $('inspName').textContent = INSP_NAME[INSP.R.id] || INSP.R.name; $('robotsel').value = INSP.R.id; }
function inspCount() { const L = inspVues(), n = L.length, nc = new Set(L.map(u => u.key)).size; $('inspCount').textContent = `${n} pièces, ${nc} sortes`; }
function inspCutUi() {
  $('inspCut').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cut === INSP.cut));
  const row = $('inspCutRow'), off = !INSP.cut, p = $('inspCutP');
  if (row.hidden !== off) { row.hidden = off; if (INSP.on && !PHYS.on) inspResize(); }      // téléphone : la feuille du bas change de hauteur
  $('inspCutPV').textContent = Math.round(INSP.cutP * 100) + ' %'; inspRgSync(p);
}
// Ligne de réglage : le remplissage part de zéro (ou du début de la course) et la poignée suit la valeur du curseur caché dessous
function inspRgSync(r) {
  const row = r.parentElement, a = +r.min, b = +r.max, pc = (r.value - a) / ((b - a) || 1) * 100, z = a < 0 && b > 0 ? -a / (b - a) * 100 : 0, o = row.querySelector('output'), k = pc.toFixed(1) + '|' + (o ? o.textContent : '') + '|' + row.clientWidth;
  if (row._pc === k) return; row._pc = k;
  const p = row.children[0].style, H = row.children[1], h = H.style; p.left = Math.min(z, pc).toFixed(1) + '%'; p.width = Math.abs(pc - z).toFixed(1) + '%'; h.left = pc.toFixed(1) + '%';
  // comme les lignes de Piloter : la poignée s'efface quand elle passerait sur le nom ou sur la valeur
  const n = row.querySelector('.nom'), w = row.clientWidth, x = pc / 100 * w;
  if (w) H.classList.toggle('sous', !!n && x > n.offsetLeft - 5 && x < n.offsetLeft + n.offsetWidth + 5 || !!o && o.offsetWidth > 0 && x > o.offsetLeft - 5);
}
// Revenir d'un niveau (flèche du fil d'Ariane, Échap) : menu des robots, labo, pièce choisie, ensemble ouvert, puis l'atelier
// La ligne « 19 labos de physique » : elle ouvre à côté d'elle les labos en images, rangés par thème (mêmes cartes que le menu des labos, 22_menu_robot.css).
// Un labo ouvert d'ici rend cette liste à sa fermeture. inspLabos() : la remplir ; inspLabos(true ou false, carte visée) : la montrer ou la cacher
function inspLabos(ouvrir, vise) {
  const L = $('inspLabosL'), B = $('inspLabosB');
  if (ouvrir === undefined) {
    const G = physThemes(); $('inspLabosN').textContent = Object.keys(PHYS_LABS).length + ' labos de physique';
    L.innerHTML = `<p id="inspLabosT">Choisis un labo</p><button type="button" class="ico petit ip-x" data-do="labos" aria-label="Fermer la liste des labos" title="Fermer (Échap)"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l10 10M16 6L6 16"/></svg></button>`
      + G.map(([t, cles]) => `<div class="rm-groupe" role="group" aria-label="${t}"><h3>${t}</h3>${cles.map(k => `<button type="button" class="rm-opt" data-do="lab:${k}">${rmCarte(PHYS_LABS[k].nav || PHYS_LABS[k].t, { img: PHYS_VIGNETTES[k], txt: PHYS_LABS[k].t })}</button>`).join('')}</div>`).join('');
    return;
  }
  if (!ouvrir && L.hidden) return;
  B.setAttribute('aria-expanded', ouvrir); L.hidden = !ouvrir; INSP.el.classList.toggle('labos', ouvrir); inspIci();
  if (!ouvrir) { if (MENU_OUVERT === inspLabosTouche) MENU_OUVERT = null; return; }
  MENU_OUVERT = inspLabosTouche;
  L.style.left = INSP_TEL.matches ? '' : INSP.el.querySelector('.insp-g').getBoundingClientRect().right / echelle() + 'px';
  (L.querySelector(`[data-do="lab:${vise}"]`) || L.querySelector('.rm-opt')).focus({ preventScroll: !vise });
}
// Clavier de cette liste : flèches d'une carte à l'autre, Échap la referme. Entrée et Tab : ceux du navigateur (les cartes sont des boutons)
function inspLabosTouche(e) {
  const C = [...$('inspLabosL').querySelectorAll('.rm-opt')], i = C.indexOf(document.activeElement);
  if (PHYS.on || !INSP.on) { MENU_OUVERT = null; return; } if (document.querySelector('dialog[open]')) return;      // recherche ouverte par-dessus
  const va = i < 0 ? -1 : rmVoisine(C, i, e.key);
  if (va >= 0) C[va].focus(); else if (e.key === 'Escape') { inspLabos(false); $('inspLabosB').focus({ preventScroll: true }); } else return;
  e.preventDefault(); e.stopImmediatePropagation();
}
function inspRetour() { if (!$('inspRobots').hidden) inspMenu(false); else if (PHYS.on) physClose(); else if (INSP.sel) inspSelect(null); else if (INSP.foc) inspFocus(null); else inspClose(); }
// S'approcher, s'éloigner : le long du regard, dans les limites de la caméra
function inspZoom(k) { const c = INSP.controls, v = INSP.camera.position.clone().sub(c.target), d = clamp(v.length() * k, c.minDistance, c.maxDistance); INSP.cam = null; INSP.camera.position.copy(c.target).addScaledVector(v.normalize(), d); c.update(); }
// Téléphone : un panneau à la fois dans la feuille du bas (pièces, fiche, réglages)
function inspVolet(v) { if (INSP.el.dataset.volet === v) return; INSP.el.dataset.volet = v; $('inspVolets').querySelectorAll('[data-iv]').forEach(b => b.setAttribute('aria-pressed', b.dataset.iv === v)); if (INSP.on && !PHYS.on) inspResize(); }
// Fermer le labo sans rendre l'endroit d'où on l'avait ouvert (leçon, liste des labos) : on part ailleurs
function inspLaboFerme() { PHYS.ctx = null; physClose(); inspLabos(false); }
// Autre robot, par la liste de la barre du haut ou le menu du fil d'Ariane : l'atelier le suivra à la fermeture (INSP.suivre)
function inspRobotVa(id) { if (!byId[id] || !INSP.R) return; inspMenu(false); inspLaboFerme(); INSP.vers = id; INSP.suivre = true; if (id !== INSP.R.id) inspChanger(byId[id]); }
// Onglet allumé dans la barre du haut : Intérieur tant que l'inspecteur est ouvert (ou attend ses modèles), sinon l'écran de l'atelier
function inspOnglet(on) { const e = on ? 'interieur' : UI.ecran; document.querySelectorAll('#ecrans [data-ecran]').forEach(b => { if (b.dataset.ecran === e) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
// L'atelier, caché dessous, sort du parcours du clavier et des lecteurs d'écran ; la barre du haut, les fenêtres et la pastille de chargement restent
function inspInerte(on) {
  [...document.body.children].forEach(e => {
    if (e === INSP.el || e.matches('header.top, dialog, script, style, #charge, #voile, #inspAtt')) return;
    if (on) { if (!e.inert) { e.inert = true; e.dataset.inspInerte = '1'; } } else if (e.dataset.inspInerte) { e.inert = false; delete e.dataset.inspInerte; }
  });
}
// « Commence ici » : une seule étiquette jaune, sur la première carte d'ensemble, tant qu'on n'a rien ouvert ni choisi
function inspIci() {
  const e = $('inspIci'), c = !INSP.agi && !INSP.foc && !INSP.sel && !INSP.nomen && !PHYS.on && $('inspLabosL').hidden && $('inspTree').querySelector('.it-mot, .it-autre'), b = c && c.getBoundingClientRect();
  const on = !!b && b.width > 0 && b.right + 250 < innerWidth;
  $('inspTree').querySelectorAll('.cible').forEach(x => { if (x !== c || !on) x.classList.remove('cible'); });
  if (e.hidden === on) e.hidden = !on; if (!on) return;
  c.classList.add('cible'); e.style.left = b.right + 18 + 'px'; e.style.top = b.top + b.height / 2 - 19 + 'px';
}
// Menu des robots, sous l'étape 1
function inspMenu(open) {
  const M = $('inspRobots'), b = $('inspSteps').querySelector('[data-step="1"]');
  M.hidden = !open; if (b) b.setAttribute('aria-expanded', open);
  if (open && b) { const r = b.getBoundingClientRect(); M.style.left = Math.max(12, Math.min(r.left, innerWidth - M.offsetWidth - 12)) + 'px'; M.style.top = (r.bottom + 10) + 'px'; }
}
// ----- Le parcours en 4 étapes : robot → ensemble → pièce → physique. L'étape se déduit de l'état, elle n'est pas mémorisée -----
const inspCap = s => s[0].toUpperCase() + s.slice(1);
// Une pièce : une unité choisie, ou dans un ensemble ouvert toutes les pièces d'une même sorte (les 8 aimants)
function inspStep() {
  const S = INSP.sel;
  if (PHYS.on) return 4;
  if (S && !S.sub && (S.unit || INSP.foc && S.fiche && !S.fiche.startsWith('org_'))) return 3;
  return INSP.foc ? 2 : 1;
}
// Le labo de physique qui va avec la fiche affichée
function inspFicheLab() {
  const S = INSP.sel, Fo = INSP.foc, org = inspFicheOrg();
  const key = S ? S.fiche || S.units[0].key : Fo ? 'org_' + Fo.org.key : null;
  const L = S && S.sub ? (S.sub.phys ? PHYS_LABS[S.sub.phys === true ? org.key : S.sub.phys] : null) : key ? physLab(org && org.key, key) : null;
  return L ? { L, id: L.id || org.key } : null;
}
function inspSteps() {
  const nav = $('inspSteps'), R = INSP.R; if (!nav || !R) return;
  const now = inspStep(), S = INSP.sel, Fo = INSP.foc, lab = inspFicheLab();
  const steps = [
    { t: INSP_NAME[R.id] || R.name, done: now > 1, go: true },
    { t: Fo ? inspCap(INSP_ORG[Fo.org.key]) + (Fo.org.i !== undefined ? ' · axe ' + (Fo.org.i + 1) : '') : 'Un ensemble', done: now > 2 && !!Fo, go: Fo ? !!S : now === 3 && !!inspFicheOrg() },
    { t: now >= 3 && S ? (FICHES[S.fiche || S.units[0].key] || FICHES.piece).t : 'Une pièce', done: now > 3 && !!S, go: false },
    { t: 'Sa physique', done: false, go: !!lab, lab: !!lab },
  ];
  // Fil d'Ariane : robot › ensemble › pièce › physique ; ce qui n'est pas encore atteint reste écrit, en gris (le chemin à suivre)
  const h = steps.map((s, i) => {
    const st = i + 1 === now ? 'cur' : s.done ? 'done' : s.lab ? 'lab' : 'next';
    return (i ? `<svg${st === 'next' ? ' class="suite"' : ''} aria-hidden="true" width="7" height="11" viewBox="0 0 8 12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5L6 6l-4.5 4.5"/></svg>` : '') +
      `<button type="button" class="ist ist-${st}" data-step="${i + 1}" title="${i ? s.t : 'Changer de robot'}"${s.go ? '' : ' disabled'}${st === 'cur' ? ' aria-current="step"' : ''}${i ? '' : ' aria-haspopup="true" aria-expanded="' + !$('inspRobots').hidden + '"'}><span>${s.t}</span>${i ? '' : '<svg aria-hidden="true" width="10" height="7" viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 2l6 6 6-6"/></svg>'}</button>`;
  }).join('');
  if (nav._h !== h) { nav._h = h; nav.innerHTML = h; }
  const back = $('inspBack'), lu = PHYS.on ? 'Revenir à la vue 3D' : S ? (Fo ? 'Revenir ' + inspA(Fo.org.key) : 'Revenir au robot entier') : Fo ? 'Revenir au robot entier' : 'Revenir à l’atelier';
  if (back.title !== lu) { back.title = lu; back.setAttribute('aria-label', lu); }
  inspAnimLabel(); inspIci();
}
// Les ensembles ouvrables du robot : un par sorte d'organe, le servomoteur d'abord (celui de l'axe 2, le mieux visible), chacun sa lettre
function inspStarts() {
  const by = inspGroupe([...new Set(INSP.units.map(u => u.org).filter(Boolean))].sort((a, b) => (a.i ?? 99) - (b.i ?? 99)), o => o.key);
  return [...by.entries()].sort((a, b) => (b[0] === 'servo') - (a[0] === 'servo') || (a[1][0].i ?? 99) - (b[1][0].i ?? 99))
    .map(([key, L], n) => ({ key, org: key === 'servo' && L.find(o => o.i === 1) || L[0], l: String.fromCharCode(65 + n) }));
}
// Robot entier : un moteur par articulation (le servomoteur de l'axe, l'actionneur creux ou le bloc moteur et réducteur qui en tient lieu),
// au nom de l'articulation dans l'atelier (NOMS_Q, 13_ecran.js). Un axe sans moteur dans ce modèle n'a pas de ligne.
const INSP_MOTEUR = ['servo', 'fha', 'bloc'], INSP_REDUC = ['hd', 'rv', 'fha', 'bloc'];
const INSP_FAIT = { r2: ['tourne le bras', 'plie le bras'], r3: ['tourne le bras', 'plie le bras', 'oriente la pointe'], scara: ['tourne le bras', 'plie le bras', 'monte et descend', 'tourne l’outil'],
  r6: ['tourne tout', 'penche le bras', 'plie le bras', 'tourne sur lui', 'incline l’outil', 'tourne au bout'], delta: ['lève son bras', 'lève son bras', 'lève son bras'] };
const inspOrgs = () => [...new Set(INSP.units.map(u => u.org).filter(Boolean))];
function inspMoteurs() {
  const R = INSP.R, N = NOMS_Q[R.id] || [], F = INSP_FAIT[R.id] || [], par = new Map();
  inspOrgs().forEach(o => { const k = INSP_MOTEUR.indexOf(o.key); if (k < 0 || o.i === undefined || !R.joints[o.i]) return; const a = par.get(o.i); if (!a || k < INSP_MOTEUR.indexOf(a.key)) par.set(o.i, o); });
  // SCARA : les moteurs des axes 3 et 4 sont dans l'ensemble de la vis à billes cannelée (ils entraînent ses deux écrous par courroie)
  const vis = inspOrgs().find(o => o.key === 'vis' && o.i !== undefined); if (vis) [vis.i, vis.i + 1].forEach(i => { if (R.joints[i] && !par.has(i)) par.set(i, vis); });
  return [...par.entries()].sort((a, b) => a[0] - b[0]).map(([i, org]) => ({ i, org, t: N[i] || 'Axe ' + (i + 1), r: F[i] || '' }));
}
// Le corps d'un moteur, pour y poser sa pastille : son stator ou son carter (le moteur du bloc à engrenages, les moteurs de la vis à billes), jamais ses câbles ni ses connecteurs
function inspCorps(org) {
  const U = INSP.units.filter(u => u.org === org), de = re => U.filter(u => re.test(u.base || u.key));
  for (const re of [/^moteur_(corps|stator)$/, /^(stator|carter)$/]) { const L = de(re); if (L.length) return L; }
  const L = U.filter(u => !/cable|fil|connecteur|fiche|broche|presse|gaine/.test(u.base || u.key)); return L.length ? L : U;
}
const INSP_NB = ['Aucun', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit'];
// Ce qui entoure l'arbre : la carte « Ouvrir … », le titre de la suite, la recherche, puis le pied (physique, retour, nomenclature)
const inspDe = k => INSP_ORG_DE[k].replace(/^le /, 'du ').replace(/^la /, 'de la ').replace(/^l’/, 'de l’'), inspA = k => INSP_ORG_DE[k].replace(/^le /, 'au ').replace(/^la /, 'à la ').replace(/^l’/, 'à l’');
function inspNext() {
  const S = INSP.sel, Fo = INSP.foc, step = inspStep(), org = inspFicheOrg(), lab = inspFicheLab();
  const head = (t, d) => `<div class="tete"><div><h2>${t}</h2>${d ? `<p>${d}</p>` : ''}</div></div>`;
  let h = '';
  if (Fo && step === 3) h += head('Autres pièces ' + inspDe(Fo.org.key), Fo.units.length + ' pièces');
  else if (Fo) h += head('Choisis une pièce', Fo.units.length + ' pièces · déplie un bloc');
  else if (INSP.nomen) h += head('Toute la nomenclature', inspVues().length + ' pièces, par famille');
  else { const n = inspMoteurs().length; h += n ? head((INSP_NB[n] || n) + (n > 1 ? ' moteurs' : ' moteur'), 'Un par articulation · clique pour l’ouvrir') : head('Ouvre un ensemble', 'ou clique-le sur le robot'); }
  if (!Fo && S && org) h += `<button type="button" class="it-start it-open" data-do="foc:${org.uid}"><span><b>Ouvrir ${INSP_ORG_DE[org.key]}</b><small>Le voir seul, le démonter, le faire tourner</small></span><em>→</em></button>`;
  $('inspNextH').innerHTML = h;
  $('inspQ').hidden = !(Fo ? step !== 3 : INSP.nomen);
  $('inspLien').innerHTML = Fo ? '' : `<button type="button" class="ip-link" data-do="nomen">${INSP.nomen ? '‹ Les ensembles' : 'Toute la nomenclature par famille ›'}</button>`;
  $('inspLabos').hidden = !!Fo || !!S;
  let f = '';
  if (lab) f += `<button type="button" class="ip-phys" data-do="phys:${lab.id}" title="${lab.L.btn}"><span><b>Comprendre sa physique</b><small>${lab.L.btn}</small></span><em>→</em></button>`;
  if (Fo && step === 3) f += `<button type="button" class="ip-back" data-do="close">← Revenir ${inspA(Fo.org.key)}</button>`;
  else if (Fo) f += '<button type="button" class="ip-back" data-do="unfoc">← Revenir au robot entier</button>';
  else if (S) f += '<button type="button" class="ip-back" data-do="close">← Revenir au robot entier</button>';
  $('inspFoot').innerHTML = f;
}
function inspSetEx(x) {
  INSP.ex = clamp(x, 0, 1); $('inspEx').value = Math.round(INSP.ex * 100); $('inspExV').textContent = Math.round(INSP.ex * 100) + ' %'; inspRgSync($('inspEx'));
  $('inspExPlay').textContent = INSP.ex < 0.5 ? 'Démonter' : 'Remonter';
  inspPose(INSP.ex);
}
function inspPeelSync() {
  $('inspPeel').value = Math.round(INSP.peel * 100);
  $('inspPeelV').textContent = INSP.peel < 0.12 ? 'complet' : INSP.peel < 0.62 ? 'sans carénage' : 'mécanismes seuls'; inspRgSync($('inspPeel'));
  inspMatParams();
  if (INSP.meca) mecaApply(INSP.qm || INSP.q0);
}
function inspReset() {
  INSP.hidden.clear(); INSP.ghost.clear(); INSP.cut = ''; inspCutUi(); inspCutSync(); INSP.peelTo = { from: INSP.peel, to: INSP.foc ? inspFocPeel(INSP.foc.org) : 0, t0: performance.now(), dur: 700 };
  INSP.exTo = { from: INSP.ex, to: 0, t0: performance.now(), dur: 1400 }; inspSelect(null); inspMats(); inspTree(); inspView('iso', true);
}
// Arbre : 5 catégories → sortes de pièces → exemplaires
function inspUnitName(u) {
  const F = FICHES[u.key], ax = u.org && u.org.i !== undefined ? u.org.i : u.seg ? u.seg - 1 : null, R = INSP.R;
  const parts = [];
  if (u.org) parts.push((ax !== null ? 'axe ' + (ax + 1) + ' · ' : '') + INSP_ORG[u.org.key]);
  else if (INSP_SEGNAME[R.id]) parts.push(INSP_SEGNAME[R.id][u.seg] || '');
  if (u.nth) parts.push(u.nth[0] + ' / ' + u.nth[1]);
  return { t: F.t, ctx: parts.filter(Boolean).join(' · ') };
}
function inspRowUnits(k) {
  const pool = INSP.foc ? INSP.foc.units : INSP.units;
  if (k.startsWith('c:')) return pool.filter(u => u.cat === k.slice(2));
  if (k.startsWith('t:')) { const [key, g] = k.slice(2).split('@'); return (g !== undefined && INSP.foc ? INSP.foc.subs[+g].units : pool).filter(u => u.key === key); }
  if (k.startsWith('g:')) return INSP.foc ? INSP.foc.subs[+k.slice(2)].units : [];
  if (k.startsWith('u:')) return [INSP.units[+k.slice(2)]];
  return [];
}
function inspTree() { inspTreeDom(); const T = $('inspTree'); T.closest('.insp-liste').classList.toggle('mots', !!T.querySelector('.it-mots')); inspIci(); }
function inspTreeDom() {
  const compact = !!INSP.foc && inspStep() === 3, search = INSP.foc ? !compact : INSP.nomen;
  const q = search ? fold($('inspQ').value.trim()) : '', sel = INSP.sel ? new Set(INSP.sel.units) : new Set(), H = INSP.hidden, G = INSP.ghost;
  const st = L => L.every(u => H.has(u)) ? ' off' : L.some(u => H.has(u)) ? ' mid' : '', sg = L => L.every(u => G.has(u)) ? ' on' : L.some(u => G.has(u)) ? ' mid' : '';
  const btns = L => `<button type="button" data-a="eye" class="it-b${st(L)}" title="Masquer / afficher">${INSP_ICON.eye}</button><button type="button" data-a="gh" class="it-b${sg(L)}" title="Fantôme (transparent)">${INSP_ICON.ghost}</button>`;
  const tw = (n, open) => n > 1 ? `<button type="button" data-a="tw" class="it-tw" aria-expanded="${!!open}" aria-label="Déplier">›</button>` : '<b class="it-tw"></b>';
  let h = '';
  // Ensemble ouvert : ses sous-ensembles (stator, rotor, frein…) en blocs, repliés ; un bloc déplié montre ses pièces. Pièce choisie : liste compacte.
  if (INSP.foc) {
    const F = INSP.foc, o = F.org, cur = INSP.sel && INSP.sel.sub;
    F.subs.forEach((G, gi) => {
      const tl = [...inspGroupe(G.units, u => u.key).entries()].filter(([k]) => !q || fold(G.t + ' ' + FICHES[k].t + ' ' + k).includes(q)); if (q && !tl.length) return;
      const open = !!q || INSP.gopen.has(o.key + '|g:' + gi), C = INSP_CAT[G.cat] || INSP_CAT.struct;
      let kids = '';
      if (open) tl.forEach(([k, TL]) => {
        const on = TL.some(u => sel.has(u)) && !cur, op = INSP.open.has('t:' + k + '@' + gi);
        kids += `<div class="it-row it-typ${on ? ' sel' : ''}" data-k="t:${k}@${gi}"><span>${FICHES[k].t}</span>${btns(TL)}<em>${TL.length > 1 ? '× ' + TL.length : ''}</em>${tw(TL.length, op)}</div>`;
        if (op && TL.length > 1) TL.slice(0, 80).forEach(u => { const n = inspUnitName(u); kids += `<div class="it-row it-ins${sel.has(u) && !cur ? ' sel' : ''}" data-k="u:${u.id}"><span>${u.nth ? u.nth[0] + ' / ' + u.nth[1] : n.t}</span>${btns([u])}<em></em><b class="it-tw"></b></div>`; });
      });
      h += `<div class="it-bloc${open ? ' open' : ''}" style="--c:${C.c}"><div class="it-row it-sub${cur === G ? ' sel' : ''}" data-k="g:${gi}"><i></i><span>${G.t}</span>${btns(G.units)}<em>${G.units.length}</em><button type="button" data-a="tw" class="it-tw" aria-expanded="${open}" aria-label="Déplier">›</button></div>${open ? `<div class="it-kids">${kids}</div>` : ''}</div>`;
    });
    $('inspTree').innerHTML = h ? `<div class="it-blocs${compact ? ' list' : ''}">${h}</div>` : '<p class="it-none">Aucune pièce ne correspond.</p>'; return;
  }
  // Robot entier : une carte par ensemble ouvrable ; la nomenclature par famille à la demande
  if (!INSP.nomen) {
    const M = inspMoteurs(), pris = new Set(M.map(m => m.org.key)), A = inspStarts().filter(s => !pris.has(s.key));
    $('inspTree').innerHTML = (M.length ? `<div class="it-mots">${M.map(m => `<button type="button" class="it-mot" data-do="foc:${m.org.uid}" title="Ouvrir ${INSP_ORG_DE[m.org.key]}${m.org.key === 'vis' ? ', avec le moteur' : ''} de l’axe ${m.i + 1}"><i>${m.i + 1}</i><b>${m.t}</b><small>${m.r}</small></button>`).join('')}</div>` : '')
      + (A.length ? `${M.length ? '<p class="it-aussi">Aussi dans ce robot</p>' : ''}<div class="it-autres">${A.map(s => { const F = FICHES['org_' + s.key] || FICHES[inspOrgFi(s.org)] || FICHES.piece;
        return `<button type="button" class="it-autre" data-do="foc:${s.org.uid}" style="--c:${INSP_CAT[F.cat].c}" title="${F.r}"><i></i><span>${F.t}</span><em>→</em></button>`; }).join('')}</div>` : '');
    return;
  }
  Object.entries(INSP_CAT).forEach(([c, C]) => {
    const L = inspVues().filter(u => u.cat === c); if (!L.length) return;
    const tl = [...inspGroupe(L, u => u.key).entries()].filter(([k]) => !q || fold(FICHES[k].t + ' ' + (FICHES[k].s || '') + ' ' + k).includes(q));
    if (q && !tl.length) return;
    const open = q || INSP.open.has('c:' + c);
    h += `<div class="it-row it-cat" data-k="c:${c}" style="--c:${C.c}"><button type="button" data-a="tw" class="it-tw" aria-expanded="${!!open}">›</button><i></i><span>${C.t}</span><em>${L.length}</em>${btns(L)}</div>`;
    if (!open) return;
    tl.sort((a, b) => FICHES[a[0]].t.localeCompare(FICHES[b[0]].t, 'fr')).forEach(([k, TL]) => {
      const on = TL.some(u => sel.has(u)), op = INSP.open.has('t:' + k);
      h += `<div class="it-row it-typ${on ? ' sel' : ''}" data-k="t:${k}">${TL.length > 1 ? `<button type="button" data-a="tw" class="it-tw" aria-expanded="${op}">›</button>` : '<b class="it-tw"></b>'}<span>${FICHES[k].t}</span><em>${TL.length > 1 ? '× ' + TL.length : ''}</em>${btns(TL)}</div>`;
      if (op && TL.length > 1) TL.slice(0, 80).forEach(u => { const n = inspUnitName(u); h += `<div class="it-row it-ins${sel.has(u) ? ' sel' : ''}" data-k="u:${u.id}"><b class="it-tw"></b><span>${n.ctx || n.t}</span><em></em>${btns([u])}</div>`; });
    });
  });
  $('inspTree').innerHTML = h || '<p class="it-none">Aucune pièce ne correspond.</p>';
}
// Fiche : la pièce choisie (ou le robot entier), son chemin dans l'assemblage, à quoi elle sert, comment elle marche, ses chiffres
// L'organe dont parle la fiche : l'ensemble ouvert, sinon celui de la sélection (une pièce d'organe, ou tout un organe)
function inspFicheOrg() {
  if (INSP.foc) return INSP.foc.org; const S = INSP.sel; if (!S) return null;
  const u = S.unit || S.units[0]; return u && u.org && S.units.every(v => v.org === u.org) ? u.org : null;
}
// Ce que le labo de physique doit savoir du robot : l'axe, le réducteur accouplé et son rapport
function inspPhysCtx(org) {
  const R = INSP.R, n = INSP_NAME[R.id] || R.name, x = { robot: 'le ' + (/^[A-Z]{2}/.test(n) ? n : n[0].toLowerCase() + n.slice(1)) };      // « le FANUC… », « le bras plan 2R… »
  if (!org) return x;
  if (org.i !== undefined) x.axe = org.i + 1;
  const O = INSP.meca && INSP.meca.find(o => o.oi === org), P = O && (O.pair || (O.on ? O : null));
  if (P) { x.N = P.P.N * (org.key === 'servo' ? Math.abs(P.etage) : 1); x.red = P.key === 'hd' || P.key === 'fha' ? 'réducteur harmonique' : 'réducteur RV'; }
  return x;
}
const INSP_FOC_PEEL = 0.8;                                                   // ensemble ouvert : son carter devient translucide
// Réducteur harmonique : sa couronne dentée est une des trois pièces du mécanisme, pas un carter ; elle reste opaque à l'ouverture (le curseur la rend translucide)
const inspFocPeel = org => org.key === 'hd' ? 0.5 : INSP_FOC_PEEL;
const INSP_ORG_DE = { servo: 'le servomoteur', hd: 'le réducteur harmonique', rv: 'le réducteur RV', bloc: 'le bloc moteur et réducteur', vis: 'la vis à billes cannelée', fha: 'l’actionneur creux', piles: 'le boîtier à piles', plaque: 'la plaque du moteur', frein: 'le frein' };
const INSP_TABS = [['r', 'Rôle'], ['c', 'Fonctionnement'], ['m', 'Matériaux'], ['n', 'Chiffres'], ['k', 'Cinématique'], ['e', 'Entretien']];
const INSP_TYPE = { r2: 'Robot plan 2 axes', r3: 'Robot plan 3 axes', scara: 'SCARA 4 axes', r6: 'Robot 6 axes', delta: 'Robot parallèle' };
function inspFiche() {
  const S = INSP.sel, R = INSP.R, box = $('inspFiche'), Fo = INSP.foc, step = inspStep();
  const key = S ? S.fiche || S.units[0].key : Fo ? inspOrgFi(Fo.org) : 'robot_' + R.id;
  const F = S && S.sub ? { t: S.sub.t, cat: S.sub.cat, s: S.sub.units.length + ' pièces', r: S.sub.r, c: S.sub.c } : FICHES[key] || FICHES.piece, C = INSP_CAT[F.cat] || INSP_CAT.struct;
  const u = S && (S.unit || S.units[0]), axe = o => o && o.i !== undefined ? ' · axe ' + (o.i + 1) : '';
  let sub = F.s || '';
  if (S) {
    if (S.sub) sub = S.units.length + ' pièces';
    else if (S.unit) {
      const n = inspUnitName(u), role = u.org && u.piece && GLB.roles && GLB.roles[orgNoeud(u.org.mod || u.org.key)] && GLB.roles[orgNoeud(u.org.mod || u.org.key)].pieces[u.base], r = role && fold(role) !== fold(F.t) ? role : '';
      // Ensemble ouvert : l'en-tête dit déjà où l'on est, le sous-titre dit ce qu'est la pièce
      sub = Fo ? [F.s || r, u.nth ? u.nth[0] + ' / ' + u.nth[1] : ''].filter(Boolean).join(' · ') : [n.ctx, r].filter(Boolean).join(' — ') || sub;
    } else sub = [S.units.length > 1 ? S.units.length + ' pièces' : '', F.s].filter(Boolean).join(' · ');
  } else if (!Fo) { sub = sub.replace(/^Robot 6 axes · /, ''); sub = sub && sub !== INSP_TYPE[R.id] ? inspCap(sub) : ''; }
  // En-tête du panneau : l'étape, et où l'on se trouve
  let where = S ? 'Sélection' : INSP_TYPE[R.id] || R.name;
  if (step === 3) {
    const G = u.org && (Fo ? Fo.subs.find(g => g.units.includes(u)) : inspSubs(u.org).find(g => g.re.test(u.base || '')));
    where = 'Pièce · ' + (G ? G.t : u.org ? INSP_ORG[u.org.key] : (INSP_SEGNAME[R.id] || [])[u.seg] || C.t);
  } else if (Fo) where = 'Ensemble' + axe(Fo.org);
  $('inspCat').innerHTML = `<i style="background:${C.c}"></i><span>Étape ${Math.min(step, 3)} · ${where}</span>`;
  // Un seul texte à la fois, par onglet
  const val = { r: F.r, c: F.c, m: F.m, n: F.n && F.n.length > 3 ? F.n : null, k: F.k, e: F.e };
  if (!S && Fo) { const mi = mecaInfo(Fo.org); if (mi) val.c = (val.c ? val.c + '</p><h4>En mouvement</h4><p>' : '') + mi.txt; }
  const tabs = INSP_TABS.filter(([k]) => val[k]), of = [R.id, Fo && Fo.org.uid, S && (S.sub ? 'g' + S.sub.id : S.unit ? 'u' + S.unit.id : key)].join('|');
  if (INSP.tabOf !== of) { INSP.tabOf = of; INSP.tab = 'r'; }
  const tab = tabs.some(t => t[0] === INSP.tab) ? INSP.tab : tabs.length ? tabs[0][0] : '';
  const body = tab === 'n' ? `<table>${F.n.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>` : tab ? `<p>${val[tab]}</p>` : '';
  const tiles = !tabs.length || tab === tabs[0][0] ? (F.n || []).slice(0, 3) : [];
  const chips = (step === 3 ? '<button type="button" class="chip" data-do="zoom">Voir de près</button><button type="button" class="chip" data-do="iso">Isoler</button><button type="button" class="chip" data-do="hide">Masquer</button>' : '')
    + (INSP.ghost.size || INSP.hidden.size ? '<button type="button" class="chip" data-do="all">Tout réafficher</button>' : '');
  $('inspHold').appendChild(INSP.meta);                                      // le compte des pièces survit à la réécriture de la fiche
  let cache = '';
  if (!S && !Fo) {      // robot entier : ce qu'il cache, compté dans le modèle ouvert
    const O = inspOrgs(), nm = inspMoteurs().length, nr = O.filter(o => INSP_REDUC.includes(o.key)).length, na = R.joints.length, li = (n, t, d, c) => n ? `<li style="--c:${c}"><b>${n} ${t}${n > 1 ? 's' : ''}</b><span>${d}</span></li>` : '';
    cache = `<ul class="if-cache" aria-label="Ce qu’il cache">${li(nm, 'moteur', 'vite, peu de couple', 'var(--bt)')}${li(nr, 'réducteur', 'lent, beaucoup de couple', 'var(--vt)')}${li(na, 'articulation', 'le bras bouge', 'var(--n)')}</ul>`;
  }
  box.innerHTML = `<h3>${F.t}</h3><p class="if-sub">${sub}</p>${cache}
    ${tabs.length ? `<div class="if-tabs${tabs.length > 5 ? ' tight six' : tabs.length > 4 ? ' tight' : ''}" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-do="tab:${k}" aria-selected="${k === tab}">${t}</button>`).join('')}</div>` : ''}
    ${body ? `<div class="if-body">${body}</div>` : ''}
    ${tiles.length ? `<div class="if-tiles">${tiles.map(([a, b]) => `<div><span>${a}</span><b${String(b).length > 22 ? ' class="long"' : ''}>${b}</b></div>`).join('')}</div>` : ''}
    ${chips ? `<div class="if-act">${chips}</div>` : ''}`;
  if (!S && !Fo) { const p = box.querySelector('.if-sub'); if (sub) p.append(' · '); p.appendChild(INSP.meta); }
  inspNext(); inspSteps();
}
function inspSelect(units, unit, fly, fiche, subG) {
  if (!units || !units.length) INSP.sel = null;
  else {
    INSP.agi = true; inspVolet('fiche');
    const ks = new Set(units.map(u => u.key));
    INSP.sel = { units, unit: unit || (units.length === 1 ? units[0] : null), fiche: subG ? null : fiche || (ks.size === 1 ? units[0].key : null), sub: subG || null };
    if (subG) INSP.sel.unit = null;
    INSP.sel.focus = ks.size > 1 || !!subG;                                   // un ensemble (organe, segment, sous-ensemble) : on ne montre que lui
    units.forEach(u => INSP.hidden.delete(u));
  }
  const pose = INSP.foc && inspPoserSous(subG);
  // Un organe choisi : ses carters s'effacent aussi (pelure au maximum) ; on retrouve la pelure d'avant en le quittant (pas en mode ensemble : sa pelure est à lui)
  const org = !INSP.foc && INSP.sel && INSP.sel.focus && (INSP.sel.fiche || '').startsWith('org_');
  if (org && INSP.peelBack === undefined) { INSP.peelBack = INSP.peel; INSP.peelTo = { from: INSP.peel, to: 1, t0: performance.now(), dur: 600 }; }
  else if (!org && !INSP.foc && INSP.peelBack !== undefined) { INSP.peelTo = { from: INSP.peel, to: INSP.peelBack, t0: performance.now(), dur: 600 }; INSP.peelBack = undefined; }
  // Pièce d'un ensemble ouvert : son bloc se déplie
  if (INSP.foc && inspStep() === 3) { const gi = INSP.foc.subs.findIndex(G => G.units.includes(INSP.sel.units[0])); if (gi >= 0) INSP.gopen.add(INSP.foc.org.key + '|g:' + gi); }
  inspMats(); inspTree(); inspFiche(); inspLabels();
  if (INSP.sel && fly) { const b = inspBox(INSP.sel.units), r = b.getSize(V3()).length() / 2; inspFrameTo(b, INSP.sel.units.length > 1 ? INSP.foc && INSP.foc.seul ? 1.15 : 1.45 : INSP.foc && INSP.foc.seul ? Math.max(1.3, 26 / Math.max(r, 1)) : Math.max(2.2, 60 / Math.max(r, 1)), pose ? INSP.foc.dir : undefined); }
  else if (pose) inspView('iso', true);
  // La ligne choisie reste en vue : on ne fait défiler que la liste du panneau (scrollIntoView ferait aussi glisser la page)
  const row = $('inspTree').querySelector('.sel'), sc = $('inspNext');
  if (row) { const a = row.getBoundingClientRect(), c = sc.getBoundingClientRect(); if (a.top < c.top) sc.scrollTop -= c.top - a.top; else if (a.bottom > c.bottom) sc.scrollTop += a.bottom - c.bottom; }
}
// Pièce sous le pointeur : on ignore les pièces masquées, fantômes ou retirées par la coupe
function inspPick(e) {
  const r = $('inspGl').getBoundingClientRect(), n = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  INSP.ray.setFromCamera(n, INSP.camera);
  const hits = INSP.ray.intersectObjects(INSP.meshes.filter(m => m.visible && m.material.opacity > 0.35), false);
  for (const h of hits) { if (INSP.cut && INSP.plane.distanceToPoint(h.point) < 0) continue; return h.object.userData.unit; }
  return null;
}
// Caméra : vol doux vers une boîte (centre et distance), en gardant la direction de vue
function inspFrameTo(box, k = 1.35, dir) {
  if (box.isEmpty()) return;
  const c = box.getCenter(V3()), r = Math.max(box.getSize(V3()).length() / 2, 25), cam = INSP.camera, d = inspDist(r * k);
  const v = dir ? dir.clone().normalize() : cam.position.clone().sub(INSP.controls.target).normalize();
  INSP.cam = { t0: performance.now(), dur: 750, p0: cam.position.clone(), p1: c.clone().addScaledVector(v, d), c0: INSP.controls.target.clone(), c1: c };
}
const INSP_VIEW = { iso: [1, -1.15, 0.75], face: [0.02, -1, 0.16], cote: [1, 0.02, 0.16], dessus: [0.01, -0.02, 1] };
function inspView(v, fly) {
  const b = INSP.ex > 0.3 ? inspB1() : inspB0(), dir = INSP.foc && v === 'iso' ? INSP.foc.dir.clone() : V3(...INSP_VIEW[v]), k = INSP.foc ? 1 : 0.86;
  if (fly) return inspFrameTo(b, k, dir);
  const c = b.getCenter(V3()), r = b.getSize(V3()).length() / 2, d = inspDist(r * k);
  INSP.controls.target.copy(c); INSP.camera.position.copy(c).addScaledVector(dir.normalize(), d); INSP.cam = null; INSP.controls.update();
}
// Noms des pièces : pastilles posées sur les pièces (celles de l'organe choisi, sinon les organes et les segments), sans chevauchement
function inspLabels() {
  const box = $('inspLabs'); box.innerHTML = ''; INSP.lab = [];
  const step1 = !INSP.foc && !INSP.sel, auto = INSP.labs === null, on = auto ? step1 : INSP.labs;
  $('inspLab').setAttribute('aria-pressed', on);
  if (!on) return;
  const S = INSP.sel, pick = [];            // étape 1 : chaque moteur porte le numéro de sa ligne
  const O = S && S.unit && S.unit.org || !S && INSP.foc && INSP.foc.org;
  if (auto) inspMoteurs().forEach(m => { const d = pick.find(p => p.org === m.org); if (d) { d.num += ' · ' + (m.i + 1); d.t += ', ' + m.t; } else pick.push({ org: m.org, units: inspCorps(m.org), num: String(m.i + 1), t: m.t }); });
  else if (O) INSP.units.filter(u => u.org === O).forEach(u => { if (!pick.some(p => p.key === u.key)) pick.push(u); });
  else if (S && S.units.length > 1 && S.units[0].org && S.units.every(u => u.org === S.units[0].org)) S.units.forEach(u => { if (!pick.some(p => p.key === u.key)) pick.push(u); });
  else {
    const seen = new Set();
    INSP.units.forEach(u => { const k = u.org ? 'o' + u.org.uid : 's' + u.seg + u.key; if (seen.has(k) || u.key === 'marquage' || u.key === 'vis_fixation') return; seen.add(k); pick.push(u.org ? { org: u.org, units: INSP.units.filter(v => v.org === u.org) } : u); });
  }
  pick.slice(0, 48).forEach(p => {
    const el = document.createElement('div'), isO = !!p.units && !p.key;
    el.className = 'insp-lab'; el.style.visibility = 'hidden'; el.dataset.u = isO ? p.units[0].id : p.id;
    el.textContent = isO ? INSP_ORG[p.org.key] + (p.org.i !== undefined ? ' ' + (p.org.i + 1) : '') : FICHES[p.key].t;
    el.style.setProperty('--c', INSP_CAT[isO ? 'act' : p.cat].c);
    if (p.num) { el.classList.add('num'); el.dataset.foc = p.org.uid; el.textContent = p.num; el.title = (p.num.length > 1 ? 'Moteurs ' : 'Moteur ') + p.num + ' : ' + p.t; }
    box.appendChild(el); INSP.lab.push({ el, units: isO ? p.units : [p], w: 0, num: !!p.num, pri: p.num ? 0 : 2 });
  });
}
const _ilV = new THREE.Vector3(), _ilB = new THREE.Box3();
function inspLabelsPlace() {
  if (!INSP.lab || !INSP.lab.length) return;
  const c = INSP.camera, p = c.position, u = c.quaternion;
  const k = `${INSP.w}|${INSP.h}|${INSP.ex}|${INSP.hidden.size}|${INSP.lab.length}|${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}|${u.x.toFixed(4)},${u.y.toFixed(4)},${u.z.toFixed(4)},${u.w.toFixed(4)}|${INSP.qm ? INSP.qm.join(',') : ''}`;
  if (INSP._labK === k && INSP._labRef === INSP.lab) return;
  INSP._labK = k; INSP._labRef = INSP.lab;
  const w = INSP.w, h = INSP.h, rects = [], v = _ilV, b = _ilB;
  INSP.lab.forEach(L => { if (!L.w) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; } });
  INSP.lab.map(L => { inspBox(L.units, b); b.getCenter(v); const d = v.distanceTo(p); v.project(c); return { L, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, z: v.z, d }; })
    .sort((a, q) => a.L.pri - q.L.pri || a.d - q.d).forEach(o => {
      const L = o.L, el = L.el;
      const r = L.num ? { x0: o.x - L.w / 2, x1: o.x + L.w / 2, y0: o.y - L.h / 2, y1: o.y + L.h / 2 } : { x0: o.x - L.w / 2, x1: o.x + L.w / 2, y0: o.y - L.h - 10, y1: o.y - 6 };
      const pris = () => rects.some(q => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0);
      // deux moteurs l'un derrière l'autre : la pastille se range à côté de celle qui est déjà posée
      if (L.num && pris()) { const q = rects.find(q => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0), dx = o.x >= (q.x0 + q.x1) / 2 ? q.x1 + 2 - r.x0 : q.x0 - 2 - r.x1; r.x0 += dx; r.x1 += dx; }      // juste de quoi ne plus la recouvrir
      const ok = o.z < 1 && L.units.some(u0 => !INSP.hidden.has(u0)) && !pris();
      if (L._disp !== ok) { L._disp = ok; el.style.display = ok ? '' : 'none'; }
      if (!ok) return; rects.push(r);
      const tr = `translate(${Math.round(r.x0)}px,${Math.round(r.y0)}px)`;
      if (L._tr !== tr) { L._tr = tr; el.style.transform = tr; }
      if (!L._vu) { L._vu = true; el.style.visibility = ''; }
    });
}
// La zone libre est entre les deux colonnes de panneaux, sous le fil d'Ariane et au-dessus de la barre du bas : le centre de la vue y est décalé
// (setViewOffset), le fil d'Ariane et la barre s'y centrent (--icx). Téléphone : les panneaux sont une feuille en bas, la zone libre est au-dessus.
const INSP_TEL = window.matchMedia('(max-width:760px)');
function inspResize() {
  const gl = $('inspGl'), w = gl.clientWidth, h = gl.clientHeight; if (!w || !h) return;
  T.renderer.setSize(w, h, false); INSP.camera.aspect = w / h; INSP.w = w; INSP.h = h;
  const q = s => INSP.el.querySelector(s), r = e => e.getBoundingClientRect(), tel = INSP_TEL.matches, top = q('.insp-top'), haut = document.querySelector('header.top');
  const x0 = tel ? 0 : r(q('.insp-g')).right - 8, x1 = tel ? w : r(q('.insp-d')).left + 8, y0 = Math.max(r(top).bottom, haut ? r(haut).bottom : 0) + 6;
  const y1 = Math.min(h, r(q('.insp-ctl')).top, ...(tel ? [...INSP.el.querySelectorAll('.insp-volets, .insp-feuille .pan')].filter(e => e.offsetWidth).map(e => r(e).top) : [])) - 6;
  INSP.free = { w: Math.max(160, x1 - x0), h: Math.max(160, y1 - y0) };
  INSP.camera.setViewOffset(w, h, -((x0 + x1) / 2 - w / 2), -((y0 + y1) / 2 - h / 2), w, h); INSP.camera.updateProjectionMatrix();
  INSP.el.style.setProperty('--icx', (x0 + x1) / 2 + 'px'); INSP.el.style.setProperty('--ilibre', x1 - x0 + 'px'); INSP.el.classList.toggle('serre', !tel && x1 - x0 < 800 * echelle());
  if (INSP.lab) INSP.lab.forEach(L => { L.w = 0; }); INSP._labK = '';      // étiquettes remesurées : leur taille change sur grand écran
  inspIci();
}
// Distance de caméra qui fait tenir une sphère de rayon r dans la zone libre (le plus étroit des deux champs de vision)
function inspDist(r) {
  const t = Math.tan(INSP.camera.fov * DEG / 2), f = INSP.free || { w: INSP.w, h: INSP.h }, k = Math.min(1, f.h / INSP.h, f.w / INSP.h);
  return r / Math.sin(Math.atan(t * k));
}
// Rotors et écrous : les mécanismes de meca.js (réducteurs et moteurs accouplés) ; les autres, angle moteur = angle de l'axe × 30, dans le sens du réducteur
function inspSpin(q, skipMeca) {
  INSP.qm = q;
  INSP.K.spin.forEach(s => { if (s.meca) return; if (s.maj) s.maj(q); else if (s.f) s.o.rotation[s.axe || 'z'] = s.f(q); else if (s.i !== undefined) s.o.rotation.z = (q[s.i] - INSP.q0[s.i]) * 30 * Math.sign(s.k || 1) * DEG; });
  if (!skipMeca) mecaApply(q);
}
// Mettre le robot dans la pose q (degrés ou mm) ; ensemble ouvert : le robot ne bouge pas, seuls les mécanismes de l'ensemble suivent q
function inspDrive(q) { INSP.qm = q; if (!INSP.foc) { inspPose(INSP.ex, q); inspSpin(q, true); } else inspSpin(q); }
function inspAnimLabel() { const b = $('inspAnim'), t = INSP.anim ? '❚❚ Arrêter' : INSP.foc ? (INSP_TEL.matches ? '▶ Tourner' : '▶ Faire tourner') : INSP_TEL.matches ? '▶ Animer' : '▶ Animer le robot'; if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-pressed', !!INSP.anim); }
// ----- Mouvement : « Animer » et curseurs partent et s'arrêtent en rampe (mouvement réduit : sans rampe) -----
// rampe : durée de mise en régime ou d'arrêt de l'animation (s) ; a, amm : amplitude du va-et-vient (°, mm) ; tour : ensemble ouvert (°/s) ;
// v, vmm : vitesse des curseurs (°/s, mm/s) ; montee : durée pour l'atteindre (s)
const ANIM = { rampe: 0.45, pulsation: 0.7, a: 16, amm: 22, tour: 9, v: 25, vmm: 60, montee: 0.25 };
// Régime de l'animation, de 0 (arrêtée) à 1 : il fait avancer son temps, qui ralentit donc jusqu'à l'arrêt sur la trajectoire en cours
const animRegime = (k, marche, dt, calme) => calme ? +marche : clamp(k + (marche ? dt : -dt) / ANIM.rampe, 0, 1);
// Va-et-vient de l'axe J parti de v : le centre glisse assez loin des butées pour que l'oscillation y tienne
function animOnde(v, J, tau, phase) {
  const a = Math.min(mecaPrism(J) ? ANIM.amm : ANIM.a, (J.max - J.min) / 2), s = ss(0, 1.5, tau), c = v + (clamp(v, J.min + a, J.max - a) - v) * s;
  return c + a * s * Math.sin(ANIM.pulsation * tau + phase);
}
// Posture au temps tau : robot entier, ou ensemble ouvert (son axe tourne sans fin, un axe linéaire va et vient ; la vis tourne aussi sa tige)
function animPosture(base, joints, tau, org) {
  if (!org) return base.map((v, i) => animOnde(v, joints[i], tau, 1.3 * i));
  const q = base.slice(), i = org.i;
  if (i !== undefined) q[i] = mecaPrism(joints[i]) ? animOnde(base[i], joints[i], tau, 0) : base[i] + ANIM.tour * tau;
  if (org.key === 'vis' && q.length > 3) q[3] = base[3] + ANIM.tour * tau;
  return q;
}
// Posture montrée : celle du robot ; ensemble ouvert, plus le tour que ses mécanismes ont fait seuls (INSP.off)
const inspPosture = () => INSP.qc.map((v, i) => v + (INSP.foc ? INSP.off[i] : 0));
// Fin de l'animation : la posture atteinte devient la posture courante. Ensemble ouvert : le robot n'a pas bougé, on garde le tour des mécanismes
// (sauf l'axe linéaire, resté entre ses butées). elan : un curseur l'interrompt en pleine course, la vitesse est reprise puis freinée.
function inspAnimFin(elan) {
  const A = INSP.an; INSP.an = null; if (!A || !A.q) return;
  A.q.forEach((v, i) => {
    if (!INSP.foc || mecaPrism(INSP.R.joints[i])) { INSP.qc[i] = INSP.qj[i] = v; INSP.off[i] = 0; } else INSP.off[i] = v - INSP.qc[i];
    INSP.qd[i] = elan && !INSP.foc ? A.vit[i] : 0;
  });
  inspJogOut();
}
// Une image de dt secondes : l'animation (ou son ralentissement), sinon les curseurs
function inspStepMouvement(dt) {
  if (INSP.anim && !INSP.an) { INSP.an = { k: 0, tau: 0, base: inspPosture(), q: null }; INSP.qj = INSP.qc.slice(); INSP.qd.fill(0); }
  const A = INSP.an, J = INSP.R.joints;
  if (A) {
    const k0 = A.k; A.k = animRegime(k0, INSP.anim, dt, CALM.matches); A.tau += dt * (k0 + A.k) / 2;
    const q = animPosture(A.base, J, A.tau, INSP.foc && INSP.foc.org), av = A.q || A.base;
    A.vit = q.map((v, i) => dt > 0 ? (v - av[i]) / dt : 0); A.q = q; inspDrive(q);
    if (!INSP.anim && A.k === 0) inspAnimFin();
    return;
  }
  if (INSP.qc.every((v, i) => v === INSP.qj[i] && INSP.qd[i] === 0)) return;
  // Curseurs : le suiveur borné de l'atelier (suivre, 02_etat.js), qui accélère, freine et arrive sans dépasser
  const vmax = J.map(j => (mecaPrism(j) ? ANIM.vmm : ANIM.v) / SUIVI.v), S = { joints: J, vmax, amax: vmax.map(v => v * SUIVI.v / SUIVI.a / ANIM.montee), q: INSP.qj, qv: INSP.qc, qvd: INSP.qd };
  const av = INSP.qc.join(); suivre(S, dt, CALM.matches); INSP.qc = S.qv; INSP.qd = S.qvd;
  if (INSP.qc.join() !== av) inspDrive(inspPosture());
}
function inspAnimSet(on) {
  if (INSP.anim === on) return; INSP.anim = on; $('inspAnim').setAttribute('aria-pressed', on); inspAnimLabel();      // l'arrêt se fait en rampe (inspStepMouvement)
}
// Curseur d'axe (v : consigne) : l'animation s'interrompt, le robot enchaîne sur sa lancée
function inspJogCurseur(i, v) { inspAnimSet(false); inspAnimFin(true); if (i === null) INSP.qj = INSP.q0.slice(); else INSP.qj[i] = v; }
// ----- Un ensemble ouvert seul est posé sur la table, comme on y poserait l'objet : il quitte la posture qu'il a dans le robot (tout le robot, caché, tourne avec lui) -----
// Par famille ou par modèle, puis par sous-ensemble (_ : l'ensemble entier) : directions, dans le monde, des axes z (arbre : de la bride vers l'arrière) et y (connecteurs) de l'organe, puis
// de l'appareil à l'ouverture. Un sous-ensemble cité ici s'ouvre seul lui aussi ; les autres gardent le reste de l'ensemble en fantôme autour d'eux.
const INSP_POSE = (() => {
  const plat = (s, v) => [[0, 0, s], [0, 1, 0], v], moteur = s => ({ _: [[-s, 0, 0], [0, 0, 1], [0.62 * s, -1, 0.55]], rotor: [[-s, 0, 0], [0, 0, 1], [0.5 * s, -1, 0.5]], stator: plat(1, [0.5, -1, 0.75]), frein: plat(-1, [0.5, -1, 0.75]), codeur: plat(1, [0.6, -1, 0.72]) });
  const nappe = moteur(1); nappe._ = [[-1, 0, 0], [0, 0, -1], [0.62, -1, 0.55]]; nappe.stator = nappe.codeur = undefined;      // micromoteur : ses nappes sortent au ras de la table
  return { servo: moteur(1), servo40: moteur(-1), servo40f: moteur(-1), servo22: nappe };      // s : côté de la fenêtre des carters, tourné vers l'appareil (βiS □40 : à l'opposé de sa plaque)
})();
const inspPoseDe = o => INSP_POSE[orgNoeud(o.mod)] || INSP_POSE[o.key];      // d'après le modèle montré : dans le fichier autonome, un β0.2iS est un □60 à l'échelle
function inspPoser(id) {
  const F = INSP.foc, r = INSP.root, O = F && INSP.meca && INSP.meca.find(o => o.oi === F.org), T0 = O && inspPoseDe(F.org), D = T0 && (T0[id] || T0._);
  r.position.copy(INSP.root0.p); r.quaternion.copy(INSP.root0.q); r.updateMatrixWorld(true);
  if (D) {
    const z = V3(...D[0]).normalize(), y = V3(...D[1]), x = y.clone().cross(z).normalize(), W = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
    const c = O.g.getWorldPosition(V3()), q = W.multiply(O.g.getWorldQuaternion(new THREE.Quaternion()).invert());
    r.quaternion.premultiply(q); r.position.sub(c).applyQuaternion(q).add(c); r.updateMatrixWorld(true); F.dir = V3(...D[2]).normalize();
  }
  (INSP.meca || []).forEach(o => { o.z.set(0, 0, 1).applyQuaternion(o.g.getWorldQuaternion(new THREE.Quaternion())); o.g.getWorldPosition(o.c); });
}
// Boîtes de référence de l'ensemble ouvert, ou du sous-ensemble seul ; les câbles posés sur la table sortent du cadre, comme sur une photo
function inspBoites() {
  const F = INSP.foc, L = F.units.filter(u => !/^cable_(gaine|ame|cuivre)/.test(u.base || '') && (!F.seul || F.seul.has(u)));
  const G = F.seul ? [] : F.units.filter(u => u.base === 'cable_gaine'), h = b => { if (G.length) b.max.z += 0.5 * Math.max(0, inspBox(G).max.z - b.max.z); return b; };      // leur crosse, à moitié
  inspPose(0); F.b0 = h(inspBox(L)); inspPose(1); F.b1 = h(inspBox(L)); INSP.sol = inspSol();
}
// Sous-ensemble choisi (ou une de ses pièces) : seul sur la table, dans sa pose à lui ; vrai si la pose change
function inspPoserSous(G) {
  const F = INSP.foc, T0 = inspPoseDe(F.org); if (!T0) return false;
  const S = INSP.sel, g = G && T0[G.id] ? G : !G && S && F.sous && S.units.every(u => F.sous.units.includes(u)) ? F.sous : null; if (g === (F.sous || null)) return false;
  F.sous = g; F.seul = g ? new Set(g.units) : null; inspPoser(g ? g.id : '_'); inspBoites(); inspPose(INSP.ex); inspCutSync(); return true;
}
// ----- Ouvrir un ensemble : l'organe seul, ses sous-ensembles, son éclaté à lui, son carter translucide -----
function inspFocus(org) {
  const now = performance.now();
  if (!org && !INSP.foc) return;
  inspAnimFin(); INSP.off.fill(0); INSP.qd.fill(0); INSP.qj = INSP.qc.slice(); inspVolet('liste');
  if (org) {
    INSP.agi = true;
    // La tige de la vis à billes est celle du modèle du robot (INSP_SKIP) : elle reste visible au milieu de ses écrous, rangée avec la vis ;
    // les câbles et les vis des moteurs voisins, posés par la scène (sans nom de pièce), n'en font pas partie ; les vis M10 du bloc ABB restent sur la base du robot
    const tige = org.key === 'vis' ? INSP.units.filter(u => u.key === 'scara_tige') : [];
    const units = INSP.units.filter(u => u.org === org && (org.key !== 'vis' || u.base) && !(org.key === 'bloc' && /^(vis|rondelles)_fixation/.test(u.base || ''))).concat(tige), set = new Set(units), rest = { id: 'autres', t: 'Autres pièces', cat: 'struct', units: [] };
    const G = inspSubs(org).map(s => Object.assign({}, s, { units: [] }));
    units.forEach(u => ((tige.includes(u) ? G[0] : G.find(s => s.re.test(u.base || ''))) || rest).units.push(u));
    // la vue d'avant est notée avec le reste (un vol en cours : son arrivée), pour être rendue telle quelle au retour au robot entier
    if (!INSP.foc) { const V = INSP.cam; INSP.focBack = { ex: INSP.ex, peel: INSP.peelBack ?? INSP.peel, cut: INSP.cut, cutP: INSP.cutP, cutFlip: INSP.cutFlip, p: (V ? V.p1 : INSP.camera.position).clone(), c: (V ? V.c1 : INSP.controls.target).clone() }; }
    INSP.peelBack = undefined; INSP.exTo = null; INSP.sel = null;
    INSP.exE.forEach(e => { e.foc = e.st === 2 && set.has(e.obj.userData.unit); });
    // Vue 3/4 de l'ensemble : un moteur (long) de biais, presque perpendiculaire à son axe, l'éclaté s'étale le long de l'axe ;
    // un réducteur (plat) à 50° de son axe, côté entrée (z négatif de l'organe) : on voit les dentures et l'empilement de l'éclaté
    const O = INSP.meca && INSP.meca.find(o => o.oi === org), iso = V3(...INSP_VIEW.iso).normalize(), dir = iso.clone();
    if (O && (org.key === 'hd' || org.key === 'rv')) { const p = iso.clone().addScaledVector(O.z, -iso.dot(O.z)).normalize(); dir.copy(p).multiplyScalar(0.85).addScaledVector(O.z, -1).normalize(); }
    else if (O) dir.addScaledVector(O.z, -0.8 * iso.dot(O.z)).normalize();
    INSP.foc = { org, units, set, subs: [...G, rest].filter(s => s.units.length), dir, fen: units.some(u => u.plein) };
    inspPoser('_'); inspBoites();
    inspSetEx(0); INSP.cut = ''; inspCutUi(); inspCutSync();
    INSP.peelTo = { from: INSP.peel, to: inspFocPeel(org), t0: now, dur: 700 };
  } else {
    const B = INSP.focBack || { ex: 0, peel: 0.5, cut: '', cutP: 0.5, cutFlip: false };
    INSP.foc = null; INSP.sel = null; INSP.exE.forEach(e => { e.foc = false; }); inspPoser(); INSP.sol = inspSol();
    inspDrive(INSP.qc); inspSetEx(B.ex);
    Object.assign(INSP, { cut: B.cut, cutP: B.cutP, cutFlip: B.cutFlip }); $('inspCutP').value = Math.round(B.cutP * 100); inspCutUi(); inspCutSync();
    INSP.peelTo = { from: INSP.peel, to: B.peel, t0: now, dur: 700 };
  }
  inspDrive(inspPosture());
  INSP.gopen.clear(); $('inspQ').value = '';                                  // blocs repliés à chaque ouverture
  inspMats(); inspTree(); inspFiche(); inspLabels(); inspJogUi();
  // Retour au robot entier : la caméra reprend la vue d'avant l'ouverture (elle gardait la direction de l'ensemble : robot vu de travers, parfois par-dessous)
  const B = !org && INSP.focBack;
  if (org) inspView('iso', true); else if (B && B.p) INSP.cam = { t0: performance.now(), dur: 750, p0: INSP.camera.position.clone(), p1: B.p.clone(), c0: INSP.controls.target.clone(), c1: B.c.clone() }; else inspView('iso', true);
  $('inspNext').scrollTop = 0; $('inspFiche').scrollTop = 0;
}
// ----- Bouger les axes à la main : un curseur par axe (ensemble ouvert : son axe seulement) ; le robot suit en rampe, à 25 °/s au plus -----
function inspJogUi() {
  const P = $('inspJog'); if (!P || !INSP.R) return;
  $('inspJogB').setAttribute('aria-pressed', !!INSP.jog); P.hidden = !INSP.jog; if (INSP.on && !PHYS.on) inspResize(); if (!INSP.jog) return;
  const F = INSP.foc, only = F && F.org.i !== undefined ? F.org.i : null, noms = NOMS_Q[INSP.R.id] || [];
  const rows = INSP.R.joints.map((J, i) => only !== null && i !== only && !(F.org.key === 'vis' && i === 3) ? '' :
    `<div class="rg insp-rg${mecaPrism(J) ? ' mm' : ''}"><i class="rg-p"></i><i class="rg-h"></i><span class="pas" aria-hidden="true">${i + 1}</span><span class="nom" aria-hidden="true">${noms[i] || 'Axe ' + (i + 1)}</span><input type="range" class="regle2" data-i="${i}" min="${J.min}" max="${J.max}" step="0.5" value="${INSP.qj[i]}" aria-label="Axe ${i + 1}${noms[i] ? ', ' + noms[i] : ''}"><div class="prise" title="Glisse pour régler ; au clavier : les flèches"></div><output data-o="${i}"></output></div>`).join('');
  P.innerHTML = `<div class="tete"><div><h2>${F ? 'Faire tourner ' + INSP_ORG_DE[F.org.key] : 'Bouger les axes'}</h2><p>${F ? 'Le robot reste immobile' : 'Les mécanismes suivent'}</p></div><button type="button" class="tous" data-j="repos" title="Revenir à la posture de repos">Repos</button></div><div class="rgs">${rows}</div>
    <p class="ij-n">${F ? 'Seul cet ensemble tourne, au rapport du modèle.' : 'Rotors, engrenages et cames tournent au rapport des réducteurs du modèle.'} Vitesse limitée à 25 °/s pour que l’œil suive.</p>`;
  inspJogOut();
}
function inspJogOut() {
  const P = $('inspJog'); if (!P || P.hidden) return;
  P.querySelectorAll('input[data-i]').forEach(r => { const v = INSP.qj[+r.dataset.i]; if (+r.value !== v) r.value = v; inspRgSync(r); });
  P.querySelectorAll('output[data-o]').forEach(o => { const i = +o.dataset.o, t = fr(INSP.qj[i], 0) + (mecaPrism(INSP.R.joints[i]) ? ' mm' : '°'); if (o.textContent !== t) o.textContent = t; });
}
// Autre robot, par les onglets de l'inspecteur. Site : ses organes internes ne sont lus qu'à ce moment-là (donneesInterieur, sous la pastille de
// chargement) ; l'inspecteur garde le robot d'avant jusqu'à leur arrivée, puis bascule, sauf si l'on a choisi un autre robot (INSP.vers) ou fermé
// entre-temps. Même filet que inspOpen pour un fichier que la couche de données n'aurait pas prévu.
function inspChanger(R) {
  if (!robotComplet(R, 2)) { donneesInterieur(R, () => { if (INSP.on && INSP.vers === R.id && INSP.R.id !== R.id) inspChanger(R); }, true); return; }
  // le robot suivant part d'un état neuf, et son carénage s'efface comme à l'ouverture
  const faire = () => { inspAttente(true); INSP.nomen = false; INSP.gopen.clear(); $('inspQ').value = ''; inspNeuf(); inspBuild(R); inspCutUi(); inspSetEx(0); inspPeelSync(); INSP.peelTo = { from: 0, to: 0.5, t0: performance.now() + 300, dur: 1000 }; inspRobotsSync(); inspCutSync(); inspLabels(); inspJogUi(); inspView('iso', false); };
  faire();
  if (INSP.tard.length) donOublis(R, INSP.tard.splice(0), () => { if (INSP.on && INSP.R && INSP.R.id === R.id) faire(); });
}
// Un robot qu'on ouvre part d'un état neuf : rien ne reste du robot d'avant (éclaté, pelure, coupe et son sens, vols de caméra, retours d'ensemble)
function inspNeuf() { Object.assign(INSP, { ex: 0, peel: 0, exTo: null, peelTo: null, peelBack: undefined, cut: '', cutP: 0.5, cutFlip: false, cam: null, focBack: null, jog: false }); const p = $('inspCutP'); if (p) p.value = 50; }
// « Ouverture du robot » : au milieu de la vue 3D, de l'ouverture (ou du changement de robot) à la première image où le robot est dessiné : construction,
// puis compilation des programmes d'ombrage, plusieurs secondes parfois la première fois. L'ancienne image de l'atelier est cachée pendant ce temps.
// Le message n'apparaît qu'au bout de 150 ms (interieur.css : opacité et transformation seules, animées même quand le script travaille).
const INSP_ATT = document.createElement('div');
INSP_ATT.id = 'inspAtt'; INSP_ATT.className = 'insp-att'; INSP_ATT.hidden = true; INSP_ATT.setAttribute('role', 'status');
INSP_ATT.innerHTML = '<span></span><i aria-hidden="true"></i>'; document.body.appendChild(INSP_ATT);
function inspAttente(on, texte = 'Ouverture du robot…') {
  if (on) INSP_ATT.firstChild.textContent = texte;
  if (INSP_ATT.hidden === !on) return;
  INSP_ATT.hidden = !on; if (INSP.el) INSP.el.classList.toggle('attend', on);
}
// Laisse le navigateur peindre le message avant un travail long : f à la deuxième image, ou au bout de 200 ms si la page n'en dessine pas (onglet caché)
function inspPeindre(f) { let fait = false; const g = () => { if (!fait) { fait = true; f(); } }; inspAttente(true); requestAnimationFrame(() => requestAnimationFrame(g)); setTimeout(g, 200); }
// L'onglet Intérieur de la barre du haut : ouvre l'inspecteur du robot affiché. Un vrai clic sur un robot pas encore construit ici : le message d'abord,
// la construction ensuite. Un clic donné par le code (recherche, tests) ouvre tout de suite, comme inspOpen.
function inspEntrer(e) {
  if (INSP.on) return; const R = cur;
  if (!e || !e.isTrusted || !T.ok || (INSP.root && INSP.R.id === R.id) || !robotComplet(R, 2)) { inspOpen(R); return; }
  INSP.attend = R.id; inspOnglet(true); inspPeindre(() => { if (INSP.attend === R.id && !INSP.on) inspOpen(R); });
}
$('inspbtn').addEventListener('click', inspEntrer);
// apres : rappelé une fois l'inspecteur ouvert (site : les organes internes de ce robot sont lus à sa première ouverture, l'ouverture attend).
// INSP.attend : le robot dont on attend les modèles ; un autre onglet choisi entre-temps (ou inspClose) annule l'ouverture.
function inspOpen(R = cur, apres) {
  if (!T.ok) return;
  INSP.attend = R.id; inspOnglet(true);
  if (!labosLire()) { pageLue().then(() => { if (INSP.attend === R.id) inspOpen(R, apres); }); return; }      // les labos s'ouvrent d'ici (09_donnees.js)
  INSP.vers = R.id;
  if (!robotComplet(R, 2)) { donneesInterieur(R, () => { if (INSP.attend !== R.id && !INSP.on) return; const f = () => { if (INSP.attend !== R.id && !INSP.on) return; if (!INSP.on) inspOpen(R); if (apres && INSP.on) apres(); }; if (INSP.on) f(); else inspPeindre(f); }, true); return; }
  INSP.attend = null;
  inspDom();
  const cv = T.renderer.domElement; if (!INSP.on) { INSP.home = cv.parentNode; INSP.suivre = false; } $('inspGl').appendChild(cv); cv.style.pointerEvents = 'none';
  INSP.el.hidden = false; INSP.on = true; inspAttente(true); INSP.el.classList.add('attend'); document.documentElement.classList.add('insp-on'); inspInerte(true); inspResize();
  if (!INSP.R || INSP.R.id !== R.id || !INSP.root) { inspNeuf(); inspBuild(R); }
  // Pièces fondues en lots (09_lots.js) : l'atelier cache les lots qui ne sont pas les siens à chaque image ; ceux de l'inspecteur sont remontrés ici,
  // sinon les pièces qu'ils dessinent (rehausse du SCARA, visserie) manquent à la réouverture
  [INSP.lots, INSP.lots2].forEach(E => { if (E) E.g.visible = true; });
  // filet : la construction a demandé des fichiers que la couche de données n'avait pas prévus pour ce robot ; ils sont lus, puis l'inspecteur est reconstruit
  if (INSP.tard.length) donOublis(R, INSP.tard.splice(0), () => { if (INSP.on && INSP.R && INSP.R.id === R.id) { INSP.R = null; inspOpen(R); } });
  inspEnv(true);
  $('inspTheme').setAttribute('aria-pressed', theme === 'dark');
  inspRobotsSync(); inspCutUi(); inspSetEx(INSP.ex); inspPeelSync(); inspCutSync(); inspSteps(); inspLabels(); inspJogUi(); inspResize(); inspView('iso', false);
  // Ouverture : le robot entier un instant, puis le carénage s'efface (on voit ses moteurs)
  if (INSP.peel < 0.05) INSP.peelTo = { from: 0, to: 0.5, t0: performance.now() + 700, dur: 1300 };
  // Le clavier reste où il est s'il vient de la barre du haut (l'onglet Intérieur, la liste des robots) ; sinon il entre dans l'inspecteur
  const a = document.activeElement; if (!a || !a.closest('header.top')) $('inspClose').focus({ preventScroll: true });
  if (apres) apres();
}
function inspClose() {
  INSP.attend = null; inspAttente(false);
  if (!INSP.on) { inspOnglet(false); return; }
  inspLaboFerme();
  // Rien ne reste en route : animation close, curseurs posés, éclaté et pelure à leur but, caméra libre
  inspAnimSet(false); inspAnimFin(); INSP.qj = INSP.qc.slice(); INSP.qd.fill(0); INSP.cam = null;
  if (INSP.exTo) { inspSetEx(INSP.exTo.to); INSP.exTo = null; }
  if (INSP.peelTo) { INSP.peel = INSP.peelTo.to; INSP.peelTo = null; inspPeelSync(); }
  const a = document.activeElement, dedans = !a || a === document.body || INSP.el.contains(a);
  inspMenu(false); INSP.on = false; INSP.el.hidden = true; document.documentElement.classList.remove('insp-on'); inspInerte(false); inspEnv(false);
  const cv = T.renderer.domElement; cv.style.pointerEvents = ''; INSP.home.prepend(cv); resize3D();
  // L'atelier retrouve son écran d'avant ; il suit le robot choisi dans l'inspecteur par la liste de la barre du haut
  inspOnglet(false);
  if (INSP.suivre && INSP.R && INSP.R.id !== cur.id) selectRobot(INSP.R.id);
  INSP.suivre = false; $('robotsel').value = cur.id;
  if (dedans) { const b = $('inspbtn'); if (b) b.focus({ preventScroll: true }); }
}
// Barre du haut pendant que l'inspecteur est ouvert (ou attend ses modèles) : un autre onglet le ferme et ouvre son écran (ecranSet, 13_ecran.js) ;
// la liste des robots change le robot ouvert ; une commande du menu « Plus » qui agit sur l'atelier le referme d'abord.
$('ecrans').addEventListener('click', e => { const b = e.target.closest('[data-ecran]'); if (b && b.dataset.ecran !== 'interieur' && (INSP.on || INSP.attend)) inspClose(); });
// Robot changé pendant l'attente : c'est le nouveau qu'on ouvre (l'atelier l'affiche d'abord, d'où l'appel différé)
document.addEventListener('change', e => { if (e.target.id === 'robotsel' && INSP.attend && !INSP.on) setTimeout(inspRevise, 0, byId[e.target.value]); }, true);
function inspRevise(R) { if (R && INSP.attend && INSP.attend !== R.id && !INSP.on) { inspAttente(false); inspOpen(R); } }
document.addEventListener('change', e => { if (e.target.id !== 'robotsel' || !INSP.on) return; e.stopImmediatePropagation(); inspRobotVa(e.target.value); }, true);
$('settings').addEventListener('click', e => { const b = INSP.on && e.target.closest('.mi'); if (b && b.id !== 'keepbtn') inspClose(); }, true);
// L'image temps réel de l'inspecteur, seule (départ du fondu vers la photo)
function inspRendu() { const R = T.renderer, x = R.toneMappingExposure; R.toneMappingExposure = INSP_LUM.expo; lotsInsp(); R.render(INSP.scene, INSP.camera); R.toneMappingExposure = x; }
function inspFrame(now) {
  if (!INSP.root) return;
  { const s = INSP.liste || (INSP.liste = $('robotsel')), id = INSP.vers || INSP.R.id; if (s.value !== id) s.value = id; }      // la liste de la barre du haut dit le robot ouvert (refresh y remet celui de l'atelier)
  if (PHYS.on !== INSP.physSeen) { INSP.physSeen = PHYS.on; inspSteps(); }  // labo ouvert ou fermé, d'où qu'on l'ait fait
  if (PHYS.on) { inspAttente(false); qualityMouvement(now, true); physFrame(now); INSP.tq = now; return; }                 // labo de physique ouvert : il couvre la vue 3D, qui attend
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  // Éclaté, pelure et caméra : loi cubique ; mouvement réduit : droit au but, au moment prévu
  const part = a => CALM.matches ? +(now >= a.t0) : clamp((now - a.t0) / a.dur, 0, 1);
  if (INSP.exTo) { const a = INSP.exTo, t = part(a); inspSetEx(a.from + (a.to - a.from) * ease(t)); if (t >= 1) INSP.exTo = null; }
  if (INSP.peelTo) { const a = INSP.peelTo, t = part(a); if (t > 0) { INSP.peel = a.from + (a.to - a.from) * ease(t); inspPeelSync(); } if (t >= 1) INSP.peelTo = null; }
  const dt = Math.min(0.05, (now - (INSP.tq || now)) / 1000); INSP.tq = now;
  inspStepMouvement(dt);
  if (INSP.cam) { const a = INSP.cam, t = part(a), k = ease(t); INSP.camera.position.lerpVectors(a.p0, a.p1, k); INSP.controls.target.lerpVectors(a.c0, a.c1, k); if (t >= 1) INSP.cam = null; }
  INSP.controls.update();
  // Pièce choisie : elle pulse doucement ; survol : nom au bout du pointeur
  if (INSP.sel) {
    const pulse = 0.3 + 0.14 * Math.sin(now / 260);
    INSP.vars.forEach(V => { for (const k in V) if (k[0] === 'S') V[k].emissiveIntensity = pulse; });
  }
  if (INSP.ptr && !INSP.cam && !INSP.drag && now - (INSP.tHov || 0) > 40) {
    const cp = INSP.camera.position, cq = INSP.camera.quaternion;
    const pk = `${INSP.ptr.x}|${INSP.ptr.y}|${cp.x.toFixed(1)},${cp.y.toFixed(1)},${cp.z.toFixed(1)}|${cq.x.toFixed(3)},${cq.y.toFixed(3)},${cq.z.toFixed(3)},${cq.w.toFixed(3)}|${INSP.ex}|${INSP.qm ? INSP.qm.join(',') : ''}`;
    if (INSP._pickK !== pk) {
      INSP._pickK = pk; INSP.tHov = now;
      const u = inspPick({ clientX: INSP.ptr.x, clientY: INSP.ptr.y }), tip = $('inspTip');
      if (u !== INSP.hov) { INSP.hov = u; inspMats(); }
      if (u) { const n = inspUnitName(u), h = `<b>${n.t}</b>${n.ctx ? `<span>${n.ctx}</span>` : ''}`; if (tip._h !== h) { tip._h = h; tip.innerHTML = h; } tip.hidden = false; tip.style.transform = `translate(${INSP.ptr.x + 16}px,${INSP.ptr.y + 14}px)`; $('inspGl').style.cursor = 'pointer'; }
      else { tip.hidden = true; $('inspGl').style.cursor = ''; }
    }
  } else if ((!INSP.ptr || INSP.drag) && INSP.hov) { INSP.hov = null; INSP._pickK = ''; $('inspTip').hidden = true; $('inspGl').style.cursor = ''; inspMats(); }
  if (!chauffePrete(INSP.scene, INSP.camera, INSP.root.uuid)) return;       // programmes d'ombrage en cours de compilation, en tâche de fond (09_chauffe.js)
  if (INSP.theme !== theme) { INSP.theme = theme; INSP.ombre0 = true; INSP.U.bord.value.set(...INSP_VERRE[theme === 'dark' ? 'sombre' : 'clair']); }
  const expo = T.renderer.toneMappingExposure; T.renderer.toneMappingExposure = INSP_LUM.expo;
  let peint = true;
  if (!photoTient('insp', now, inspRendu)) {      // image calculée au repos, seulement avec ?photo=1 (src/photo/photo.js)
    if (INSP.ombre0 && now - (INSP.ombreT || 0) >= 10 * (INSP.ombreMs || 0)) { INSP.ombreT = now; const t = performance.now(); inspOmbre(); INSP.ombreMs = performance.now() - t; }      // pendant un mouvement : un dixième du temps au plus
    if (peint = aRendre(now)) { qualityMouvement(now); lotsInsp(); T.renderer.render(INSP.scene, INSP.camera); }        // pièces fondues et niveaux de détail : 09_lots.js ; rendu allégé : au repos, deux images par seconde (14_demarrage.js)
  }
  T.renderer.toneMappingExposure = expo;
  inspLabelsPlace(); if (peint) inspAttente(false);
}

// Tests de l'écran Intérieur (joués par selfTestEcran, 11_navigation.js) : ouverture par l'onglet, réglages, liste des robots, autre onglet, retour
TESTS_ECRAN.push(add => {
  if (!T.ok) return add('Intérieur : ouverture par l’onglet', false, 'pas de WebGL');
  const e0 = UI.ecran, r0 = cur.id, allume = () => [...qsa('#ecrans [aria-current="page"]')].map(b => b.dataset.ecran).join();
  const saisir = (id, v) => { const el = $(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
  try {
    if (INSP.on) inspClose();
    ecranSet('lecons'); $('inspbtn').click();
    const z = +getComputedStyle(document.querySelector('header.top')).zIndex, zi = +getComputedStyle(INSP.el).zIndex;
    add('Intérieur : l’onglet ouvre l’inspecteur, la barre du haut reste dessus', INSP.on && !INSP.el.hidden && allume() === 'interieur' && UI.ecran === 'lecons' && z > zi && INSP.R.id === r0 && $('robotsel').value === r0, 'onglet allumé : ' + allume() + ' ; écran dessous : ' + UI.ecran);
    const lab = [...qsa('#inspLabs .insp-lab')];
    add('Intérieur : aucune étiquette montrée avant d’être posée', lab.length > 0 && lab.every(l => l.style.visibility === 'hidden' || /translate/.test(l.style.transform)), lab.length + ' étiquettes');
    INSP.exTo = INSP.peelTo = null;
    saisir('inspEx', 60); const ex = INSP.ex, exT = $('inspExV').textContent; saisir('inspEx', 0);
    saisir('inspPeel', 100); const pe = INSP.peel, peT = $('inspPeelV').textContent; saisir('inspPeel', 0);
    document.querySelector('#inspCut [data-cut="y"]').click(); const cu = INSP.cut, vu = !$('inspCutRow').hidden;
    saisir('inspCutP', 20); const w1 = INSP.U.cutP.value.w; saisir('inspCutP', 80); const w2 = INSP.U.cutP.value.w, cp = INSP.cutP;
    saisir('inspCutP', 50); document.querySelector('#inspCut [data-cut=""]').click();
    add('Intérieur : Éclater, Pelure et Coupe agissent', Math.abs(ex - 0.6) < 1e-9 && exT === '60 %' && INSP.ex === 0 && Math.abs(pe - 1) < 1e-9 && peT === 'mécanismes seuls' && INSP.peel === 0 && cu === 'y' && vu && Math.abs(cp - 0.8) < 1e-9 && Math.abs(w2 - w1) > 1 && INSP.cut === '' && $('inspCutRow').hidden,
      'éclaté ' + exT + ', pelure « ' + peT + ' », plan de coupe déplacé de ' + Math.abs(w2 - w1).toFixed(0) + ' mm');
    const M = inspMoteurs(), lig = [...qsa('#inspTree .it-mot')], pas = [...qsa('#inspLabs .insp-lab.num')]; lig[0].click(); const moteur = !!INSP.foc && INSP.foc.org === M[0].org; inspFocus(null);
    add('Intérieur : un moteur par articulation, en liste et en pastilles', M.length > 0 && M.length <= INSP.R.joints.length && lig.length === M.length && pas.length === new Set(M.map(m => m.org)).size && pas.map(p => p.textContent).join(' · ') === M.map(m => m.i + 1).join(' · ') && moteur, M.length + ' moteurs pour ' + INSP.R.joints.length + ' articulations');
    $('inspLabosB').click(); const bl = [...qsa('#inspLabosL [data-do^="lab:"]')], cles = Object.keys(PHYS_LABS); let nl = 0;
    bl.forEach((b, i) => { b.click(); if (PHYS.on && PHYS.lab === PHYS_LABS[cles[i]]) nl++; physClose(); }); $('inspLabosB').click();
    add('Intérieur : les labos de physique s’ouvrent tous depuis leur liste', bl.length === cles.length && nl === cles.length && $('inspLabosL').hidden, nl + ' / ' + cles.length + ' labos ouverts');
    // retour au robot entier : la vue d'avant, même après deux ouvertures rapprochées ; pastilles posées sur le corps des moteurs
    INSP.cam = null; inspView('iso', false); const p0 = INSP.camera.position.clone(), c0 = INSP.controls.target.clone(), St = inspStarts();
    inspFocus(St[0].org); inspFocus(null); inspFocus(St[St.length - 1].org); inspFocus(null);
    const V = INSP.cam, dp = V ? V.p1.distanceTo(p0) : INSP.camera.position.distanceTo(p0), dc = V ? V.c1.distanceTo(c0) : INSP.controls.target.distanceTo(c0); INSP.cam = null; inspView('iso', false);
    add('Intérieur : le retour au robot entier rend la vue d’avant', dp < 1e-6 && dc < 1e-6 && !INSP.foc, 'écart de caméra ' + dp.toFixed(3) + ' mm, de visée ' + dc.toFixed(3) + ' mm');
    const corps = INSP.lab.filter(l => l.num); add('Intérieur : pastilles sur le corps des moteurs, sans leurs câbles', corps.length > 0 && corps.every(l => l.units.length > 0 && l.units.every(u => !/cable|connecteur|fiche/.test(u.base || u.key))), corps.map(l => [...new Set(l.units.map(u => u.base || u.key))].join('+')).join(', '));
    // réouverture : rien ne reste de l'ouverture d'avant, les lots de l'inspecteur sont montrés (l'atelier les cache quand il dessine)
    lotsInsp(); INSP.cutFlip = true; INSP.cutP = 0.22; if (INSP.lots) INSP.lots.g.visible = false; const lots = !!INSP.lots; inspClose(); $('inspbtn').click();
    const montre = !INSP.lots || INSP.lots.g.visible; { const s = $('robotsel'); s.value = r0 === 'scara' ? 'r6' : 'scara'; s.dispatchEvent(new Event('change', { bubbles: true })); }
    add('Intérieur : un robot rouvert ou changé part d’un état neuf', INSP.on && montre && !INSP.cutFlip && INSP.cutP === 0.5 && INSP.cut === '' && INSP.ex === 0 && !INSP.focBack && !INSP.jog, (lots ? 'lots remontrés' : 'sans lots') + ', coupe remise à zéro');
    { const s = $('robotsel'); s.value = r0; s.dispatchEvent(new Event('change', { bubbles: true })); }
    const autre = r0 === 'scara' ? 'r6' : 'scara', sel = $('robotsel'); sel.value = autre; sel.dispatchEvent(new Event('change', { bubbles: true }));
    add('Intérieur : la liste des robots change le robot ouvert', INSP.on && INSP.R.id === autre && cur.id === r0 && sel.value === autre && INSP.root && INSP.root.parent === INSP.scene, INSP.R.id + ' ouvert, atelier sur ' + cur.id);
    document.querySelector('#ecrans [data-ecran="courbes"]').click();
    add('Intérieur : un autre onglet ferme l’inspecteur et ouvre son écran', !INSP.on && INSP.el.hidden && UI.ecran === 'courbes' && allume() === 'courbes' && cur.id === autre && T.renderer.domElement.parentNode === INSP.home && !document.documentElement.classList.contains('insp-on'), 'écran ' + UI.ecran + ', robot ' + cur.id);
    ecranSet('programme'); $('inspbtn').click(); const ouvert = INSP.on && allume() === 'interieur';
    inspFocus(inspStarts()[0].org); const foc = !!INSP.foc;
    const plus = $('settings').open; $('settings').open = false;       // menu « Plus » ouvert : Échap est pour lui
    const voile = $('voile'), sous = voile && !voile.classList.contains('fin');       // sous le voile de chargement (tests au démarrage), le clavier est retenu par la page : on appelle ce que fait Échap
    const echap = () => sous ? inspRetour() : INSP.el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    echap(); const remonte = INSP.on && !INSP.foc; let n = 1; while (INSP.on && n < 4) { echap(); n++; } $('settings').open = plus;       // pièce, ensemble, robot : un niveau par appui
    add('Intérieur : Échap remonte d’un niveau, puis rend l’écran d’avant', ouvert && foc && remonte && n === 2 && !INSP.on && UI.ecran === 'programme' && allume() === 'programme' && ![...document.body.children].some(n => n.inert), 'retour sur ' + UI.ecran + ' en ' + n + ' appuis');
    // message « Ouverture du robot… » : là dès le clic, parti à la première image dessinée, pas avant ; le rendu et la compilation sont simulés
    const G = { chauffePrete, photoTient, aRendre, inspPeindre }, rendre = T.renderer.render, la = () => !INSP_ATT.hidden && !!INSP.el && INSP.el.classList.contains('attend'); let n3 = 0, plusTard = null;
    try {
      T.renderer.render = () => { n3++; }; window.photoTient = () => false; window.aRendre = () => true; window.chauffePrete = () => false;
      $('inspbtn').click(); const m0 = la() && INSP.on; inspFrame(performance.now()); const m1 = la() && n3 === 0;
      window.chauffePrete = () => true; window.aRendre = () => false; inspFrame(performance.now()); const m2 = la() && n3 === 0;
      window.aRendre = () => true; inspFrame(performance.now()); const m3 = !la() && INSP_ATT.hidden && n3 === 1;
      add('Intérieur : le message d’ouverture part à la première image du robot', m0 && m1 && m2 && m3, [m0, m1, m2, m3].map(v => v ? 'oui' : 'non').join(', '));
      // un autre onglet choisi pendant l'attente : le message part et le robot ne s'ouvre pas plus tard, que l'on attende la construction, les fichiers ou la première image
      const quitter = () => { document.querySelector('#ecrans [data-ecran="courbes"]').click(); const v = INSP_ATT.hidden; if (plusTard) { plusTard(); plusTard = null; } return v && INSP_ATT.hidden && !INSP.on && !INSP.attend && allume() === 'courbes'; };
      window.chauffePrete = () => false; ecranSet('piloter'); inspOpen(cur); const q1 = la() && quitter();
      window.inspPeindre = f => { inspAttente(true); plusTard = f; };
      const R1 = INSP.R; INSP.R = byId[cur.id === 'scara' ? 'r6' : 'scara']; ecranSet('piloter'); inspEntrer({ isTrusted: true }); const q2 = !INSP_ATT.hidden && !INSP.on && quitter(); INSP.R = R1;
      const di = donneesInterieur, inc = cur.incomplet; let lus = null; window.donneesInterieur = (R, f) => { lus = f; }; cur.incomplet = true; ecranSet('piloter');
      try { inspOpen(cur); lus(); } finally { window.donneesInterieur = di; cur.incomplet = inc; } const q3 = !INSP_ATT.hidden && !INSP.on && quitter();
      INSP.attend = cur.id; const v1 = byId[cur.id === 'delta' ? 'r2' : 'delta']; window.donneesInterieur = () => {}; const inc1 = v1.incomplet; v1.incomplet = true;
      try { inspRevise(v1); } finally { window.donneesInterieur = di; v1.incomplet = inc1; }
      add('Intérieur : robot changé pendant l’attente, c’est le nouveau qui s’ouvrira', INSP.attend === v1.id && !INSP.on, 'attendu : ' + INSP.attend); inspClose();
      add('Intérieur : changer d’onglet pendant l’attente retire le message et annule l’ouverture', q1 && q2 && q3, [q1, q2, q3].map(v => v ? 'oui' : 'non').join(', '));
    } finally { Object.assign(window, G); T.renderer.render = rendre; }
  } finally { if (INSP.on) inspClose(); if (cur.id !== r0) selectRobot(r0); ecranSet(e0); }
});
// Coupe d'Intérieur et du labo Frein : hachures selon les règles du dessin technique (inspHach), couleurs de section inchangées
TESTS_ECRAN.push(add => {
  if (!T.ok) return; const e0 = UI.ecran, r0 = cur.id, S = (v, m = u => u.meshes[0].material) => v.map(u => m(u).userData.hach.value.x);
  try {
    if (INSP.on) inspClose(); INSP.R = null; inspOpen(byId.r6); INSP.peelTo = null; const L = f => INSP.units.filter(u => u.org && u.org.i === 0 && f(u)), arbre = L(u => u.org.key === 'servo' && u.base === 'arbre'), billes = L(u => /billes$/.test(u.base || '')), carters = L(u => /^(carter|bride|flasque_arriere|couronne_dentee)$/.test(u.base || ''));
    const coul = u => u.meshes[0].material.userData.capCol.value.toArray().join(), coupe = a => { INSP.cut = a; inspCutSync(); }, c0 = INSP.units.map(coul);
    coupe('y'); const long = S(arbre), rond = S(billes), pl = S(carters), c1 = INSP.units.map(coul); coupe('z'); const trav = S(arbre), rond2 = S(billes); coupe(''); const fin = INSP.units.every(u => u.meshes.every(m => m.material === inspVar(m.userData.m0, m.material.userData.kind)));      // axe 1 : arbre vertical
    add('Coupe : un arbre et une bille coupés en long ne sont pas hachurés, un arbre coupé en travers l’est', arbre.length === 1 && billes.length > 2 && carters.length > 2 && long[0] === 0 && trav[0] > 0 && rond.every(h => h === 0) && rond2.every(h => h === 0) && pl.every(h => h > 0) && fin, `arbre ${long[0]} puis ${trav[0]} px, ${billes.length} jeux de billes, ${carters.length} carters hachurés`);
    add('Coupe : les couleurs de section ne changent pas', c0.every((c, i) => c === c1[i]), c0.length + ' pièces');
    const { U, V, H } = INSP.voisins, forts = [], flex = L(u => /^flexspline_(dents|jupe)$/.test(u.base || '')).map(u => INSP.hach.get(u)); let tot = 0, memes = 0; V.forEach((v, n) => v.forEach((w, j) => { if (j < n || hachPleine(U[n]) || hachPleine(U[j])) return; tot += w; if (H[n] === H[j]) memes += w; if (w >= 60) forts.push(H[n] !== H[j]); }));
    add('Coupe : deux pièces voisines n’ont pas la même hachure', forts.length > 50 && forts.every(Boolean) && memes < 0.02 * tot && flex.length === 2 && flex[0] === flex[1], `${forts.length} paires de voisines, ${fr(100 * memes / Math.max(1, tot), 1)} % des contacts, tous petits, sous la même hachure`);
    physOpen('frein', inspPhysCtx(null)); for (let k = 0; k < 2; k++) PHYS_LABS.frein.frame(0.016, performance.now()); const G = PHYS_LABS.frein.m3.G, hm = o => o.material.userData.hach.value.toArray().join(' '), nus = G.shaft.children.filter(o => o.isMesh).slice(0, 2).map(hm), pile = [G.arm, G.disc.children[1], G.disc.children[0]].map(hm);
    add('Labo Frein : arbre et clavette sans hachures, pièces qui se touchent hachurées autrement', nus.length === 2 && nus.every(h => h[0] === '0') && pile.every(h => h[0] !== '0') && pile[0] !== pile[1] && pile[1] !== pile[2], `arbre ${nus[0]} ; armature ${pile[0]}, garnitures ${pile[1]}, disque ${pile[2]}`);
  } finally { physClose(); if (INSP.on) inspClose(); if (cur.id !== r0) selectRobot(r0); inspOpen(cur); inspClose(); ecranSet(e0); }
});

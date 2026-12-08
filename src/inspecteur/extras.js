// ----- Organes ajoutés à l'intérieur du LR Mate 200iD (inspecteur seulement) -----
// D'après le manuel FANUC B-83494EN/06 : panneau de raccordement à l'arrière du socle (câble robot, 2 entrées d'air Rc1/4), boîte à 4 piles de type C,
// faisceau de câbles et tuyaux d'air jusqu'aux prises du bras de l'axe 3, butée mécanique de l'axe 1. Poignet : moteur de l'axe 6 dans l'avant-bras,
// courroie crantée et renvoi d'angle conique (schéma type : FANUC ne publie pas le plan du poignet).
Object.assign(FICHES, {
  panneau_r6: { t: 'Panneau de raccordement', cat: 'energie', s: 'Arrière du socle', r: 'Le seul endroit où le robot se branche : câble de la baie (puissance, freins, codeurs), air comprimé de l’outil, câble des piles externes en option.', c: 'Tout ce qui entre par ce panneau monte ensuite à l’intérieur du robot, jusqu’aux prises du bras de l’axe 3.' },
  connecteur_robot: { t: 'Connecteurs du câble robot', cat: 'energie', r: 'Puissance et freins d’un côté, signaux des codeurs de l’autre : on débranche le robot de sa baie en deux gestes.', e: 'Câbles et connecteurs ne résistent pas à tous les produits de nettoyage (manuel FANUC).' },
  raccord_air: { t: 'Entrées d’air Rc1/4', cat: 'energie', r: 'Arrivée de l’air comprimé : AIR1 pour l’utilisateur, AIR2 pour l’électrovanne en option.', c: 'Livrées bouchées : on retire le bouchon et on visse un raccord pour s’en servir.' },
  boite_piles: { t: 'Boîte à piles', cat: 'energie', r: 'Loge les piles qui gardent la position des codeurs quand la baie est éteinte.', c: 'Couvercle à joint vissé sur le socle ; on tire la languette du milieu pour sortir les piles.', e: 'Changer les piles robot SOUS TENSION, et remplacer le joint du couvercle.' },
  pile_c: { t: 'Piles de type C', cat: 'energie', r: 'Quatre piles alcalines de 1,5 V en série : la mémoire des positions des six codeurs.', n: [['Nombre', '4'], ['Remplacement', 'tous les ans (3 840 h)']], e: 'Alarme de tension basse : on les change sans attendre, sinon il faut refaire le calibrage de tous les axes.' },
  faisceau: { t: 'Faisceau de câbles', cat: 'energie', r: 'Amène la puissance, les freins et les signaux des codeurs à chaque moteur, du socle jusqu’au poignet.', c: 'Il passe d’un segment à l’autre au plus près des axes, avec une boucle de mou à chaque articulation : c’est là qu’il se tord à chaque mouvement.', m: 'Conducteurs en cuivre multibrins très souples, gaines en polyuréthane.', e: 'Pièce d’usure : sa durée de vie se compte en millions de flexions ; une rupture de fil codeur donne une alarme de liaison.' },
  tuyau_air: { t: 'Tuyaux d’air', cat: 'energie', r: 'Mènent l’air des entrées du socle aux sorties AIR1 et AIR2 près du poignet, pour une pince ou une ventouse.' },
  butee: { t: 'Butée mécanique', cat: 'struct', s: 'Axes limités en rotation', r: 'Dernier rempart si le logiciel et les fins de course ont échoué : elle arrête physiquement l’axe.', c: 'Un doigt solidaire de la partie mobile vient taper la butée fixe. Elle se déforme pour absorber le choc.', e: 'Après un choc, elle est déformée et doit être remplacée (manuel FANUC).', k: 'Les butées de l’atelier (curseurs q min, q max) sont les butées logicielles, plus étroites que celles-ci.' },
  arbre_j6: { t: 'Arbre de l’axe 6', cat: 'act', r: 'Porte le mouvement du moteur 6 jusqu’au poignet, le long de l’avant-bras.' },
  renvoi_conique: { t: 'Renvoi d’angle conique', cat: 'act', s: 'Schéma type de poignet', r: 'Tourner le mouvement de 90° : le moteur est dans l’avant-bras, l’axe qu’il entraîne est perpendiculaire.', c: 'Deux roues dentées en forme de cônes dont les sommets se rejoignent. Pour l’axe 6, le pignon de l’arbre attaque une roue qui tourne librement sur l’axe 5 ; elle entraîne à son tour le pignon de sortie, dans l’axe de la bride : le mouvement traverse le poignet. Conséquence : quand l’axe 5 tourne, l’axe 6 tourne un peu aussi, et la commande le compense.', k: 'Ce couplage mécanique entre axes 5 et 6 se corrige dans le passage angle moteur → angle articulaire, avant le MGD.' },
});
function inspGearG(r1, r2, h, n, depth) {
  // Roue dentée (cylindre ou cône) le long de +y, de y = 0 (rayon r1) à y = h (rayon r2) : 2n côtés, un sommet sur deux rentré de « depth »
  const g = new THREE.CylinderGeometry(r2, r1, h, n * 2, 1, false).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z); if (rr < 1e-3) continue;
    const k = Math.round(Math.atan2(z, x) / (Math.PI / n)), f = ((k % 2) + 2) % 2 ? 1 - depth / rr : 1; p.setX(i, x * f); p.setZ(i, z * f);
  }
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng;
}
// Courroie crantée de l'axe 6 (repère de l'avant-bras, plan y-z) : poulie de 16 dents sur le moteur, de 24 dents sur l'arbre, courroie à
// crans de même pas. Les deux poulies tournent avec l'axe 6 : la motrice à la vitesse du rotor, l'autre à 16/24 de celle-ci.
function courroie6G(lisse) {
  const r1 = 9.6, r2 = 6.4, C = 28, g = Math.acos((r1 - r2) / C), a1 = r1 * (2 * Math.PI - 2 * g), brin = C * Math.sin(g), a2 = r2 * 2 * g;
  const L = a1 + a2 + 2 * brin, n = Math.round(L / (2 * Math.PI * r1 / 24)), pas = L / n;
  const u = t => [Math.cos(t), Math.sin(t)], arc = (cy, r, t) => [[cy + r * Math.cos(t), r * Math.sin(t)], u(t)];
  const droit = (cA, rA, cB, rB, t, f) => [[cA + rA * Math.cos(t) + f * (cB + rB * Math.cos(t) - cA - rA * Math.cos(t)), (rA + f * (rB - rA)) * Math.sin(t)], u(t)];
  const point = s => s < a1 ? arc(0, r1, g + s / r1) : s < a1 + brin ? droit(0, r1, C, r2, -g, (s - a1) / brin)
    : s < a1 + brin + a2 ? arc(C, r2, -g + (s - a1 - brin) / r2) : droit(C, r2, 0, r1, g, (s - a1 - brin - a2) / brin);
  const dos = [], crans = [];
  for (let i = 0; i < n * 8; i++) {
    const [[y, z], [ny, nz]] = point(i * pas / 8), c = lisse ? 0 : Math.min(1, Math.max(0, (0.3 - Math.abs((i / 8) % 1 - 0.5)) / 0.12)), h = 0.15 - 0.95 * c;
    dos.push(new THREE.Vector2(y + 1.3 * ny, z + 1.3 * nz)); crans.push(new THREE.Vector2(y + h * ny, z + h * nz));
  }
  const forme = new THREE.Shape(dos); forme.holes.push(new THREE.Path(crans));
  return new THREE.ExtrudeGeometry(forme, { depth: 5, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0))).translate(105.5, 0, 0);
}
function courroie6(K, M, J4, matiere) {
  // Inspecteur : rapport visuel 30, comme le rotor. Atelier : train du poignet (ecoPoignet, 09_scene.js), qui compense aussi l'axe 5
  const km = K.insp ? 30 : ecoPoignetK(DYN.r6.vmax[4], DYN.r6.vmax[5]), moteur = K.insp ? q => -km * q[5] : q => ecoPoignet(q[4], q[5], km).moteur;
  [['motrice', 16, 6.4, 28, 1], ['menee', 24, 9.6, 0, 16 / 24]].forEach(([nom, n, r, y, i]) => {
    const m = new THREE.Mesh(geo('courroie6-p' + n, () => inspGearG(r, r, 8, n, 1.2).rotateX(Math.PI / 2)), M.alu);      // axe de la poulie : z local
    m.rotation.y = Math.PI / 2; m.position.set(104, y, 0); J4.add(fi(m, 'poulie_crantee'));
    K.spin.push({ nom: 'courroie6.' + nom, o: m, f: q => i * moteur(q) * DEG });
  });
  J4.add(fi(new THREE.Mesh(geo(K.insp ? 'courroie6' : 'courroie6-lisse', () => courroie6G(!K.insp)), matiere), 'courroie'));
  if (K.insp) return;
  // primitif : 9,6 (24 dents, axe de l'arbre) puis 6,4 (16 dents, moteur à y = 28), plan y-z de l'avant-bras ; la courroie avance de r × angle de la motrice
  const avance = q => 6.4 * moteur(q) * DEG, o = { axe: [1, 0, 0], origine: V3(108, 0, 0), plan: (u, v) => V3(0, u, v) };
  courroieVive(K, J4, [0, 0], 9.6, [28, 0], 6.4, { ...o, n: 40, e: -0.3, lg: 1.2, ep: 1, large: 5, mat: matiere }, avance);       // crans (pas 2,5 mm)
  courroieVive(K, J4, [0, 0], 9.6, [28, 0], 6.4, { ...o, repere: true, e: 1.45, lg: 2, ep: 0.4, large: 4, mat: M.gaineG }, avance);     // repères du dos
}
function inspExtras6R(K, M, P) {
  const xm = INSP.xm || (INSP.xm = {}), mk = (k, c, r, m, cc = 0) => xm[k] || (xm[k] = new THREE.MeshPhysicalMaterial({ color: col(c), roughness: r, metalness: m, clearcoat: cc, envMap: T.envR, envMapIntensity: 0.85 }));
  const gris = mk('gris', '#5B626B', 0.55, 0, 0.1), bleu = mk('bleu', '#2E6FD6', 0.32, 0, 0.6), laiton = mk('laiton', '#C9A452', 0.32, 1), pile = mk('pile', '#24324D', 0.42, 0.1, 0.5), plast = mk('plast', '#3A3F46', 0.62, 0, 0.1);
  const C = (axis, r, h, mat, x, y, z, f = 1, n) => at(cyl(axis, r, h, mat, { f, ...(n ? { n } : {}) }), x, y, z);
  // Socle : panneau arrière, connecteurs, entrées d'air, boîte à piles, butée de l'axe 1
  const R0 = P.root;
  R0.add(fi(box(5, 96, 74, M.dark, -147.5, 0, 88), 'panneau_r6'));
  [-24, 24].forEach(y => { addFi(R0, 'connecteur_robot', C('x', 13, 20, M.dark, -160, y, 100, 2), C('x', 14.5, 3, M.metal, -151.5, y, 100, 0.6)); addFi(R0, 'raccord_air', C('x', 5, 13, laiton, -156.5, y, 64, 0.8), C('x', 7.5, 5, laiton, -152.5, y, 64, 0.4)); });
  addFi(R0, 'boite_piles', box(56, 116, 4, plast, -85, 0, 106), box(56, 4, 30, plast, -85, -58, 121), box(56, 4, 30, plast, -85, 58, 121), box(4, 116, 30, plast, -113, 0, 121));
  [-40.5, -13.5, 13.5, 40.5].forEach(y => addFi(R0, 'pile_c', C('x', 12.8, 48, pile, -85, y, 122, 1.5), C('x', 4, 2, M.metal, -60, y, 122, 0.5)));
  R0.add(fi(box(16, 12, 10, M.metal, 56, -60, 174), 'butee'));
  // Faisceau : câble de puissance (noir), câble des codeurs (gris), deux tuyaux d'air (bleus) ; un tronçon par segment, dans le repère de ce segment
  const run = (g, pts, lead) => {
    [[0, -6, 0, 5, M.cable, 'faisceau'], [0, 6, 0, 3.8, gris, 'faisceau'], [0, -3, 8, 2.6, bleu, 'tuyau_air'], [0, 4, 8, 2.6, bleu, 'tuyau_air']].forEach(([dx, dy, dz, r, mat, k], i) => {
      const q = pts.map(p => [p[0] + dx, p[1] + dy, p[2] + dz]); if (lead) q.unshift(lead[i]);
      g.add(fi(tube(q, r, mat, 40), k));
    });
  };
  run(R0, [[-128, 0, 98], [-95, -30, 80], [-60, -58, 112], [-45, -52, 160]], [[-150, -24, 100], [-150, 24, 100], [-150, -24, 64], [-150, 24, 64]]);
  run(P.j1, [[-45, -52, 172], [-60, -10, 230], [-50, 48, 290], [-25, 62, 340]]);
  run(P.j2, [[-25, 62, 10], [-40, 58, 100], [-40, 55, 200], [-18, 58, 280]]);
  run(P.j3, [[-18, 55, 0], [10, 42, 40], [60, 30, 46], [120, 26, 44]]);
  run(P.j4, [[-15, 26, 44], [10, 20, 46], [42, 10, 50]]);
  // Poignet : moteur de l'axe 6 à côté de celui de l'axe 5, courroie, arbre, renvoi conique jusqu'à la bride
  organ(K, M, 'servo', P.j4, { s: [0.27, 0.27, 0.22], pos: [92, 28, 0], dir: [-1, 0, 0], i: 5, bornier: false });
  courroie6(K, M, P.j4, M.rubber);
  P.j4.add(fi(C('x', 4, 44, M.metal, 120, 0, 0, 0.8), 'arbre_j6'));
  // Renvoi conique : les trois cônes primitifs ont leur sommet au centre du poignet W ; dents de 18 à 27 mm de W le long de la génératrice
  const cone = (k, ra, rb, h, n) => geo(k, () => inspGearG(ra, rb, h, n, 1.3));
  const pin = new THREE.Mesh(cone('insp-pin', 11.6, 7.7, 8.1, 13), M.metal); pin.rotation.z = -Math.PI / 2; pin.position.set(P.b - 24.3, 0, 0); P.j4.add(fi(pin, 'renvoi_conique'));   // pignon de l'arbre 6
  const roue = new THREE.Mesh(cone('insp-roue', 16.2, 24.3, 3.9, 28), M.metal); roue.position.set(P.b, 7.7, 0); P.j4.add(fi(roue, 'renvoi_conique'));                             // roue libre sur l'axe 5
  const po = new THREE.Mesh(cone('insp-pout', 7.7, 11.6, 8.1, 13), M.metal); po.rotation.z = -Math.PI / 2; po.position.set(16.2, 0, 0); P.j5.add(fi(po, 'renvoi_conique'));      // pignon de sortie, axe 6
}

// ----- Organes ajoutés à l'intérieur du LR Mate 200iD (inspecteur seulement) -----
// D'après le manuel FANUC B-83494EN/06 : panneau de raccordement à l'arrière du socle (câble robot, 2 entrées d'air Rc1/4), boîte à 4 piles de type C,
// faisceau de câbles et tuyaux d'air jusqu'aux prises du bras de l'axe 3, butée mécanique de l'axe 1. Poignet : moteur de l'axe 6 dans l'avant-bras,
// courroie crantée et renvoi d'angle conique (schéma type : FANUC ne publie pas le plan du poignet).
Object.assign(FICHES, {
  panneau_r6: { t: 'Panneau de raccordement', cat: 'energie', s: 'Arrière du socle', r: 'Le seul endroit où le robot se branche : câble de la baie (puissance, freins, codeurs), air comprimé de l’outil, câble des piles externes en option.', c: 'Tout ce qui entre par ce panneau monte ensuite à l’intérieur du robot, jusqu’aux prises du bras de l’axe 3.' },
  connecteur_robot: { t: 'Connecteurs du câble robot', cat: 'energie', r: 'Puissance et freins d’un côté, signaux des codeurs de l’autre : on débranche le robot de sa baie en deux gestes.', e: 'Câbles et connecteurs ne résistent pas à tous les produits de nettoyage (manuel FANUC).' },
  raccord_air: { t: 'Entrées d’air Rc1/4', cat: 'energie', r: 'Arrivée de l’air comprimé : AIR1 pour l’utilisateur, AIR2 pour l’électrovanne en option.', c: 'Livrées bouchées : on retire le bouchon et on visse un raccord pour s’en servir.' },
  boite_piles: { t: 'Boîte à piles', cat: 'energie', r: 'Loge les piles qui gardent la position des codeurs quand la baie est éteinte.', c: 'Couvercle à joint vissé sur le socle ; on tire la languette du milieu pour sortir les piles.', e: 'Changer les piles robot SOUS TENSION, et remplacer le joint du couvercle.' },
  pile_c: { t: 'Piles de type C', cat: 'energie', r: 'Quatre piles alcalines de 1,5 V en série : la mémoire des positions des codeurs de tous les axes.', n: [['Nombre', '4'], ['Remplacement', 'tous les ans (3 840 h)']], e: 'Alarme de tension basse : on les change sans attendre, sinon il faut refaire le calibrage de tous les axes.' },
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
// Courroie crantée de l'axe 6 (repère de l'avant-bras, plan y-z) : poulie de 16 dents sur le moteur, de 24 dents sur l'arbre, dos lisse et crans
// mobiles de même pas. Les deux poulies tournent avec l'axe 6 : la motrice à la vitesse du rotor, l'autre à 16/24 de celle-ci.
function courroie6G() {
  const r1 = 9.6, r2 = 6.4, C = 22, g = Math.acos((r1 - r2) / C), a1 = r1 * (2 * Math.PI - 2 * g), brin = C * Math.sin(g), a2 = r2 * 2 * g;
  const L = a1 + a2 + 2 * brin, n = Math.round(L / (2 * Math.PI * r1 / 24)), pas = L / n;
  const u = t => [Math.cos(t), Math.sin(t)], arc = (cy, r, t) => [[cy + r * Math.cos(t), r * Math.sin(t)], u(t)];
  const droit = (cA, rA, cB, rB, t, f) => [[cA + rA * Math.cos(t) + f * (cB + rB * Math.cos(t) - cA - rA * Math.cos(t)), (rA + f * (rB - rA)) * Math.sin(t)], u(t)];
  const point = s => s < a1 ? arc(0, r1, g + s / r1) : s < a1 + brin ? droit(0, r1, C, r2, -g, (s - a1) / brin)
    : s < a1 + brin + a2 ? arc(C, r2, -g + (s - a1 - brin) / r2) : droit(C, r2, 0, r1, g, (s - a1 - brin - a2) / brin);
  const dos = [], crans = [];
  for (let i = 0; i < n * 8; i++) {
    const [[y, z], [ny, nz]] = point(i * pas / 8);
    dos.push(new THREE.Vector2(y + 1.3 * ny, z + 1.3 * nz)); crans.push(new THREE.Vector2(y + 0.15 * ny, z + 0.15 * nz));
  }
  const forme = new THREE.Shape(dos); forme.holes.push(new THREE.Path(crans));
  return new THREE.ExtrudeGeometry(forme, { depth: 5, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().makeBasis(V3(0, 1, 0), V3(0, 0, 1), V3(1, 0, 0))).translate(105.5, 0, 0);
}
function courroie6(K, M, J4, matiere) {
  // Train du poignet (ecoPoignet, 09_scene.js), qui compense aussi l'axe 5. Inspecteur : générateur d'onde au rapport du réducteur (30), donc moteur à 45,
  // depuis la pose de repos. Atelier : rapport ralenti pour l'œil.
  const km = K.insp ? MECA.hd.N / ECO.poulies : ecoPoignetK(DYN.r6.vmax[4], DYN.r6.vmax[5]), [r5, r6] = K.insp ? [R6.q0[4], R6.q0[5]] : [0, 0];
  const train = q => ecoPoignet(q[4] - r5, q[5] - r6, km), moteur = q => train(q).moteur;
  [['motrice', 16, 6.4, 22, 1], ['menee', 24, 9.6, 0, 16 / 24]].forEach(([nom, n, r, y, i]) => {
    const m = new THREE.Mesh(geo('courroie6-p' + n, () => inspGearG(r, r, 8, n, 1.2).rotateX(Math.PI / 2)), M.alu);      // axe de la poulie : z local
    m.rotation.y = Math.PI / 2; m.position.set(104, y, 0); J4.add(fi(m, 'poulie_crantee'));
    K.spin.push({ nom: 'courroie6.' + nom, o: m, f: q => i * moteur(q) * DEG });
  });
  J4.add(fi(new THREE.Mesh(geo('courroie6-lisse', courroie6G), matiere), 'courroie'));
  // primitif : 9,6 (24 dents, axe de l'arbre) puis 6,4 (16 dents, moteur à y = 22), plan y-z de l'avant-bras ; la courroie avance de r × angle de la motrice
  const avance = q => 6.4 * moteur(q) * DEG, o = { axe: [1, 0, 0], origine: V3(108, 0, 0), plan: (u, v) => V3(0, u, v) };
  courroieVive(K, J4, [0, 0], 9.6, [22, 0], 6.4, { ...o, n: 36, e: -0.3, lg: 1.2, ep: 1, large: 5, mat: matiere }, avance);       // crans (pas 2,5 mm)
  courroieVive(K, J4, [0, 0], 9.6, [22, 0], 6.4, { ...o, repere: true, e: 1.1, lg: 2.4, ep: 0.8, large: 5.6, mat: M.alu }, avance);     // repères du dos
  return train;
}
// Faisceau et poignet : tracés partagés avec l'écorché de l'atelier (faisceau6R, poignet6R, 09_scene.js). Vue éclatée : les segments s'écartent, un tronçon
// de gaine (« pont ») s'étire entre les deux côtés de chaque passage d'axe. Rend la mise à jour du faisceau, à appeler après chaque pose.
function inspExtras6R(K, M, P) {
  const xm = INSP.xm || (INSP.xm = {}), mk = (k, c, r, m, cc = 0) => xm[k] || (xm[k] = new THREE.MeshPhysicalMaterial({ color: col(c), roughness: r, metalness: m, clearcoat: cc, envMap: T.envR, envMapIntensity: 0.85 }));
  const m = { panneau: M.dark, boite: mk('plast', '#3A3F46', 0.62, 0, 0.1), noir: M.cable, gris: mk('gris', '#5B626B', 0.55, 0, 0.1), air: mk('bleu', '#2E6FD6', 0.32, 0, 0.6),
    laiton: mk('laiton', '#C9A452', 0.32, 1), pile: mk('pile', '#24324D', 0.42, 0.1, 0.5) };
  const F = faisceau6R(M, P, m, (i, p) => p);
  const ponts = F.liens.map(([g, suivant, a, b]) => { const t = tuyauVif(6, 10, 8.5, M.cable); g.add(fi(t.mesh, 'faisceau')); return { t, suivant, a: V3(...a), b: V3(...b) }; });
  const B = V3(), D = V3(), N1 = V3(), N2 = V3();
  const lier = () => {
    F.helice(P.j1.rotation.z / DEG, P.j1.position.z);
    ponts.forEach(({ t, suivant, a, b }) => {
      B.copy(b).applyQuaternion(suivant.quaternion).add(suivant.position); D.subVectors(B, a);
      if (D.lengthSq() < 1e-6) D.set(0, 0, 1e-3);                              // assemblé : un anneau caché dans le serre-câble
      N1.set(Math.abs(D.x) < 0.9 * D.length() ? 1 : 0, Math.abs(D.x) < 0.9 * D.length() ? 0 : 1, 0).cross(D).normalize(); N2.copy(D).normalize().cross(N1);
      for (let i = 0; i <= t.n; i++) { const u = i / t.n; t.anneau(i, a.x + (B.x - a.x) * u, a.y + (B.y - a.y) * u, a.z + (B.z - a.z) * u, N1.x, N1.y, N1.z, N2.x, N2.y, N2.z); }
      t.fin();
    });
  };
  lier();
  // Poignet : le moteur 6 attaque le réducteur par la courroie et le renvoi conique, il n'est pas dans son axe : meca.js ne l'accouple pas directement (train)
  const { servo, train } = poignet6R(K, M, P.b, P.j4, P.j5, M.rubber);
  brancher6R(K, m, P, (i, p) => p);
  servo.userData.orgInst.train = true;
  const rotor = K.spin.find(s => s.i === 5 && servo.getObjectById(s.o.id));
  rotor.f = q => -train(q).moteur * DEG;                                       // l'axe du moteur pointe vers −x
  return lier;
}

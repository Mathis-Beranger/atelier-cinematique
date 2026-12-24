// ----- Organes ajoutés à l'intérieur du LR Mate 200iD (inspecteur seulement) -----
// D'après le manuel FANUC B-83494EN/06 : panneau de raccordement à l'arrière du socle (câble robot, 2 entrées d'air Rc1/4), boîte à 4 piles de type C,
// faisceau de câbles et tuyaux d'air jusqu'aux prises du bras de l'axe 3, butée mécanique de l'axe 1. Poignet : moteurs des axes 5 et 6 dans l'avant-bras,
// renvois coniques, courroies crantées dans les joues de la chape, couple conique du poignet (schéma déduit : FANUC ne publie pas le plan du poignet).
Object.assign(FICHES, {
  panneau_r6: { t: 'Panneau de raccordement', cat: 'energie', s: 'Arrière du socle', r: 'Le seul endroit où le robot se branche : câble de la baie (puissance, freins, codeurs), air comprimé de l’outil, câble des piles externes en option.', c: 'Tout ce qui entre par ce panneau monte ensuite à l’intérieur du robot, jusqu’aux prises du bras de l’axe 3.' },
  connecteur_robot: { t: 'Connecteurs du câble robot', cat: 'energie', r: 'Puissance et freins d’un côté, signaux des codeurs de l’autre : on débranche le robot de sa baie en deux gestes.', e: 'Câbles et connecteurs ne résistent pas à tous les produits de nettoyage (manuel FANUC).' },
  raccord_air: { t: 'Entrées d’air Rc1/4', cat: 'energie', r: 'Arrivée de l’air comprimé : AIR1 pour l’utilisateur, AIR2 pour l’électrovanne en option.', c: 'Livrées bouchées : on retire le bouchon et on visse un raccord pour s’en servir.' },
  boite_piles: { t: 'Boîte à piles', cat: 'energie', r: 'Loge les piles qui gardent la position des codeurs quand la baie est éteinte.', c: 'Couvercle à joint vissé sur le socle ; on tire la languette du milieu pour sortir les piles.', e: 'Changer les piles robot SOUS TENSION, et remplacer le joint du couvercle.' },
  pile_c: { t: 'Piles de type C', cat: 'energie', r: 'Quatre piles alcalines de 1,5 V en série : la mémoire des positions des codeurs de tous les axes.', n: [['Nombre', '4'], ['Remplacement', 'tous les ans (3 840 h)']], e: 'Alarme de tension basse : on les change sans attendre, sinon il faut refaire le calibrage de tous les axes.' },
  faisceau: { t: 'Faisceau de câbles', cat: 'energie', r: 'Amène la puissance, les freins et les signaux des codeurs à chaque moteur, du socle jusqu’au poignet.', c: 'Il passe d’un segment à l’autre au plus près des axes, avec une boucle de mou à chaque articulation : c’est là qu’il se tord à chaque mouvement.', m: 'Conducteurs en cuivre multibrins très souples, gaines en polyuréthane.', e: 'Pièce d’usure : sa durée de vie se compte en millions de flexions ; une rupture de fil codeur donne une alarme de liaison.' },
  tuyau_air: { t: 'Tuyaux d’air', cat: 'energie', r: 'Mènent l’air des entrées du socle aux sorties AIR1 et AIR2 près du poignet, pour une pince ou une ventouse.' },
  butee: { t: 'Butée mécanique', cat: 'struct', s: 'Axes limités en rotation', r: 'Dernier rempart si le logiciel et les fins de course ont échoué : elle arrête physiquement l’axe.', c: 'Un doigt solidaire de la partie mobile vient taper la butée fixe. Elle se déforme pour absorber le choc.', e: 'Après un choc, elle est déformée et doit être remplacée (manuel FANUC).', k: 'Les butées de l’atelier (curseurs q min, q max) sont les butées logicielles, plus étroites que celles-ci.' },
  arbre_j6: { t: 'Arbre de l’axe 6', cat: 'act', s: 'Sur l’axe 5', r: 'Porte le mouvement du moteur 6 dans le poignet : il suit l’axe 5, de la poulie de la joue +y jusqu’à la roue conique du poignet.', c: 'L’axe 5 est le seul passage qui ne bouge pas quand le poignet tourne : tout ce qui entre dans le poignet passe par lui.' },
  lr_arbre_j5: { t: 'Arbre de l’axe 5', cat: 'act', s: 'Sur l’axe 5, joue −y', r: 'Relie la poulie de la joue −y au générateur d’onde du réducteur de l’axe 5 (φ 5, déduit).' },
  lr_arbre_renvoi: { t: 'Arbre de renvoi', cat: 'act', s: 'Moteurs 5 et 6', r: 'Arbre transversal (φ 6, déduit) : il porte la roue du renvoi conique du moteur et la petite poulie de la courroie de sa joue.' },
  lr_renvoi_moteur: { t: 'Renvoi conique du moteur', cat: 'act', s: 'Schéma déduit', r: 'Tourne de 90° le mouvement du moteur, couché dans l’avant-bras, vers un arbre parallèle à l’axe 5.', n: [['Dents', '16 / 16 (rapport 1)'], ['Module', '0,8 (déduit)']], c: 'Le pignon est sur l’arbre φ 8 du moteur, à 1,5 mm de l’épaulement de sa bride.' },
  lr_roulement_poignet: { t: 'Roulement du poignet, côté +y', cat: 'struct', s: '61803 (17 × 26 × 5), déduit', r: 'Porte le moyeu +y du poignet dans la paroi de la joue ; côté −y, c’est le roulement à rouleaux croisés du réducteur de l’axe 5 qui le tient.', c: 'L’arbre de l’axe 6 passe au milieu du moyeu.' },
  renvoi_conique: { t: 'Renvoi d’angle conique', cat: 'act', s: 'Schéma type de poignet', r: 'Tourner le mouvement de 90° : l’arbre de l’axe 6 suit l’axe 5, la bride tourne autour de l’axe 6, perpendiculaire.', c: 'Deux roues dentées en forme de cônes dont les sommets se rejoignent au centre du poignet. La roue de 28 dents est sur l’arbre de l’axe 6 (avant-bras) ; elle entraîne le pignon de sortie de 13 dents, porté par le poignet, dans l’axe de la bride. Conséquence : quand l’axe 5 tourne, le pignon roule autour de la roue, l’axe 6 tourne un peu aussi, et la commande le compense.', k: 'Ce couplage mécanique entre axes 5 et 6 se corrige dans le passage angle moteur → angle articulaire, avant le MGD.' },
});
function inspGearG(r1, r2, h, n, depth) {
  // Roue dentée (cylindre ou cône) le long de +y, de y = 0 (rayon r1) à y = h (rayon r2) : 2n côtés, un sommet sur deux rentré de « depth »
  const g = new THREE.CylinderGeometry(r2, r1, h, n * 2, 1, false).translate(0, h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z); if (rr < 1e-3) continue;
    const k = Math.round(Math.atan2(z, x) / (Math.PI / n)), f = ((k % 2) + 2) % 2 ? 1 - depth / rr : 1; p.setX(i, x * f); p.setZ(i, z * f);
  }
  const ng = g.toNonIndexed(); g.dispose(); ng.computeVertexNormals(); return ng;
}
// Courroie crantée de l'axe 6 du LR Mate (poignet6R, 09_scene.js) : dans la joue +y de la chape (plan y = 43), poulie de 16 dents sur l'arbre du renvoi du moteur,
// de 35 dents sur l'arbre de l'axe 5. Train du poignet (ecoPoignet), qui compense aussi l'axe 5. Inspecteur : générateur d'onde au rapport du réducteur (CSF-8 : 50),
// depuis la pose de repos. Atelier : rapport ralenti pour l'œil.
function courroie6(K, M, J4, matiere) {
  const W = LR_POIGNET, km = K.insp ? mecaP('hd8').N / ecoPoignetR : ecoPoignetK(DYN.r6.vmax[4], DYN.r6.vmax[5]), [r5, r6] = K.insp ? [R6.q0[4], R6.q0[5]] : [0, 0];
  const train = q => ecoPoignet(q[4] - r5, q[5] - r6, km);
  courroieJoue(K, M, J4, matiere, 'courroie6', W.y6, [W.xa, W.z16, 3, q => train(q).arbre * DEG], [0.55 * R6.A3, W.z35, 3, q => train(q).roue * DEG], true);
  return train;
}
// Faisceau et poignet : tracés partagés avec l'écorché de l'atelier (faisceau6R, poignet6R, 09_scene.js). Vue éclatée : les segments s'écartent, un tronçon
// de gaine (« pont ») s'étire entre les deux côtés de chaque passage d'axe. Rend la mise à jour du faisceau, à appeler après chaque pose.
function inspExtras6R(K, M, P) {
  const xm = INSP.xm || (INSP.xm = {}), mk = (k, c, r, m, cc = 0) => xm[k] || (xm[k] = new THREE.MeshPhysicalMaterial({ color: col(c), roughness: r, metalness: m, clearcoat: cc, envMap: INSP.env || T.envR, envMapIntensity: 0.85 }));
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
  // Poignet : les moteurs 5 et 6 attaquent leur réducteur par un renvoi conique et une courroie, ils ne sont pas dans son axe : meca.js ne les accouple pas directement (train),
  // chacun suit le pignon monté sur son arbre
  const { servo, train, m5 } = poignet6R(K, M, P.b, P.j4, P.j5, M.rubber);
  brancher6R(K, m, P, (i, p) => p);
  servo.userData.orgInst.train = true;
  const rotor = i => { const r = K.mot.find(m => m.i === i).g.userData.rot; return K.spin.find(s => s.o === r); };
  rotor(4).f = q => -m5(q); rotor(5).f = q => -train(q).moteur * DEG;          // l'axe des moteurs pointe vers −x
  return lier;
}

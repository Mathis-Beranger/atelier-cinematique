// ---------- Matières « photo » (2026-12-21) : la surface de vrais objets, vue de près en 4K ----------
// Sur une machine forte (classe « forte » en Auto) ou en qualité « ultra », chaque matière des robots, des organes et des outils reçoit l'état de surface de
// son procédé de fabrication : tournage, rectification, fraisage, microbillage, fonderie, peinture, plastique injecté, fil émaillé, tôles, circuit imprimé…
// Ailleurs, rien n'est lu, compilé ni calculé. Trois pièces :
//   1. des cartes calculées (outils/modeles/matieres_photo.py) : pentes physiques, hauteur, rugosité ; lues par famille, à la demande, rangées dans une seule
//      texture à couches (PHM.U.phCartes) ;
//   2. une fiche par matière (PHM_FICHES) : réflectance mesurée, rugosité, quelles cartes sur quelles faces, défauts ; sources : docs/MATIERES_PHOTO.md ;
//   3. un repère par pièce, trouvé dans sa géométrie (phmAxes, dans un fil à part) : l'axe de révolution d'une pièce tournée, même excentrée (vis, galet,
//      connecteur), ou les directions principales d'une pièce prismatique. Les stries d'un arbre tournent donc autour de cet arbre-là.
// Toutes les matières partagent les mêmes lignes de nuanceur (PHM_GLSL) : la fiche est une ligne de table (PHM.U.phTab), pas un programme de plus.
// PHM_GLSL ne dépend pas de three.js : le moteur de lumière photo s'en sert tel quel (phSurface).
// La variance de pente qu'une texture perd en se réduisant est rendue à la rugosité, avec son sens (reflet étiré d'un métal tourné) : LEAN mapping (Olano et Baker,
// I3D 2010) pour une surface stationnaire. Les cartes portent cette perte, niveau par niveau.
// PHM.K : 1 = matières photo, 0 = rendu de référence (« haute » et en dessous choisis à la main) ; un uniforme, donc aucun programme recompilé.
const PHM = { etat: 0, on: false, table: new WeakMap(), ids: new Map(), faits: new WeakMap(), doubles: [], bilan: [], nettes: new WeakSet(), fil: undefined, geos: new WeakMap(), attente: new WeakMap(), travail: 0, n: 0, lu: new Map(), tScan: 0, larg: 1024, haut: 256,
  U: { phCartes: { value: null }, phTab: { value: null }, phK: { value: 0 } } };

// ----- Fiches -----
// F : réflectance d'un métal à incidence normale (linéaire), ou 0 : la couleur de la matière de l'atelier ; f : la même pour un isolant (0,04 : indice 1,5)
// d : couleur diffuse (linéaire), absente : la couleur de la matière de l'atelier (et son image) ; a : rugosité alpha (GGX) de ce que les cartes ne montrent pas
// rv, pl, au : [carte, force des pentes, échelle] sur les faces de révolution (cartes qui ont un sens : tour, rectif), les faces planes d'une pièce prismatique, les autres.
// Une pièce taillée dans la masse prend la même carte en pl et en au : le chant d'une plaque et ses coins arrondis sont une seule passe de fraise
// ra, do, po, hu : micro-rayures, traces de doigts, poussière, film d'huile ; b : part de la teinte que la carte B assombrit ; va : variation de rugosité
// v : [force, alpha, peau d'orange] d'un vernis ; ar : [effet, alpha] des arêtes (> 0 : éclaircies, < 0 : métal mis à nu) ; cr : [force, r, g, b] de la crasse des creux
// mode : 1 circuit imprimé, 2 bobine, 3 tôles empilées, 4 carbone tissé, 5 piste de codeur
const PHM_FER = [0.525, 0.514, 0.5], PHM_ALU = [0.8, 0.803, 0.81], PHM_ZINC = [0.63, 0.65, 0.68], PHM_NICKEL = [0.68, 0.64, 0.58];
const PHM_FICHES = {
  acier: { F: PHM_FER, a: 0.05, rv: ['tour', 1], pl: ['fraise', 0.8], au: ['fraise', 0.6], ra: 0.7, do: 0.3, po: 0.22, hu: 0.3, va: 0.5, ar: [0.3, 0.03], cr: [0.35, 0.02, 0.018, 0.016] },
  acier_rectifie: { F: [0.55, 0.54, 0.53], a: 0.022, rv: ['rectif', 0.45], pl: ['rectif', 0.45], au: ['rectif', 0.25], ra: 0.35, do: 0.25, po: 0.16, hu: 0.35, va: 0.35, cr: [0.3, 0.02, 0.018, 0.016] },
  acier_sombre: { F: [0.27, 0.262, 0.258], a: 0.1, rv: ['tour', 0.9], pl: ['conversion', 0.7], au: ['conversion', 0.7], ra: 0.5, do: 0.2, po: 0.3, hu: 0.2, va: 0.5, b: 0.12, cr: [0.35, 0.02, 0.018, 0.016] },
  acier_brunit: { F: [0.095, 0.095, 0.1], a: 0.11, rv: ['tour', 0.6], pl: ['conversion', 0.8], au: ['conversion', 0.8], ra: 0.5, do: 0.1, po: 0.45, hu: 0.45, va: 0.5, b: 0.15, ar: [-0.55, 0.12], cr: [0.3, 0.05, 0.045, 0.04] },
  acier_phosphate: { f: 0.05, d: [0.062, 0.064, 0.067], a: 0.3, pl: ['conversion', 1.8], au: ['conversion', 1.8], ra: 0.7, po: 0.3, hu: 0.3, va: 0.4, b: 0.12, ar: [-0.4, 0.2] },
  alu: { F: PHM_ALU, a: 0.055, rv: ['tour', 1.15], pl: ['fraise', 1.15], au: ['fraise', 1.15], ra: 0.9, do: 0.4, po: 0.25, hu: 0.15, va: 0.5, ar: [0.3, 0.035], cr: [0.35, 0.03, 0.028, 0.026] },
  alu_brut: { F: [0.62, 0.625, 0.635], a: 0.14, pl: ['fonderie', 0.7], au: ['fonderie', 0.7], ra: 0.5, do: 0.2, po: 0.35, va: 0.5, b: 0.2, ar: [0.3, 0.07], cr: [0.4, 0.05, 0.047, 0.043] },
  alu_noir: { f: 0.075, d: [0.0195, 0.019, 0.0215], a: 0.11, rv: ['tour', 0.8], pl: ['bille', 0.5], au: ['bille', 0.5], ra: 0.6, do: 0.45, po: 0.5, va: 0.4, ar: [-0.35, 0.08] },
  fonte: { F: [0.3, 0.3, 0.305], a: 0.28, pl: ['fonderie', 0.75], au: ['fonderie', 0.75], ra: 0.3, po: 0.5, hu: 0.3, va: 0.5, b: 0.35, ar: [0.3, 0.13], cr: [0.45, 0.03, 0.027, 0.024] },
  fonte_brute: { F: [0.5, 0.505, 0.51], a: 0.26, pl: ['fonderie', 1.1], au: ['fonderie', 1.1], po: 0.35, va: 0.5, b: 0.3 },
  gris_fonte: { f: 0.04, a: 0.2, pl: ['fonderie', 0.42], au: ['fonderie', 0.42], ra: 0.5, do: 0.15, po: 0.45, va: 0.4, ar: [0.5, 0.05], cr: [0.3, 0.12, 0.11, 0.1] },
  peinture_noire: { f: 0.04, d: [0.017, 0.018, 0.0195], a: 0.17, pl: ['poudre', 0.5], au: ['poudre', 0.5], ra: 0.4, do: 0.2, po: 0.55, va: 0.4, ar: [0.35, 0.05], cr: [0.25, 0.12, 0.11, 0.1] },
  jaune_fanuc: { f: 0.042, a: 0.045, pl: ['orange', 1.35], au: ['orange', 1.35], ra: 0.4, do: 0.22, po: 0.4, va: 0.3, ar: [0.3, 0.05], cr: [0.3, 0.12, 0.1, 0.075] },
  noir_marquage: { f: 0.042, d: [0.014, 0.0145, 0.015], a: 0.09, pl: ['orange', 1.5], au: ['orange', 1.5], ra: 0.6, po: 0.45, va: 0.3 },
  noir_mat: { f: 0.045, d: [0.0215, 0.022, 0.023], a: 0.42, pl: ['plastique', 1.1], au: ['plastique', 1.1], ra: 0.5, do: 0.3, po: 0.3, va: 0.2, cr: [0.2, 0.12, 0.11, 0.1] },
  noir_moteur: { f: 0.05, d: [0.0105, 0.011, 0.0125], a: 0.12, rv: ['tour', 0.8], pl: ['bille', 0.45], au: ['bille', 0.45], ra: 0.6, do: 0.35, po: 0.45, va: 0.4, ar: [-0.3, 0.08] },
  resine_brute: { f: 0.045, a: 0.3, pl: ['plastique', 1.2], au: ['plastique', 1.2], po: 0.4, va: 0.5 },
  vis_acier: { F: [0.13, 0.13, 0.136], a: 0.12, rv: ['tour', 0.6], pl: ['conversion', 0.8], au: ['conversion', 0.8], ra: 0.5, po: 0.45, hu: 0.3, va: 0.5, b: 0.15, ar: [-0.5, 0.12] },
  caoutchouc: { f: 0.042, d: [0.027, 0.0265, 0.026], a: 0.3, pl: ['elastomere', 1], au: ['elastomere', 1], ra: 0.2, do: 0.15, po: 0.5, va: 0.3, voile: 0.012 },
  courroie: { f: 0.042, d: [0.023, 0.023, 0.0235], a: 0.34, pl: ['elastomere', 0.8], au: ['elastomere', 0.8], po: 0.45, va: 0.25, voile: 0.012 },
  polyamide: { f: 0.045, a: 0.17, pl: ['plastique', 0.8], au: ['plastique', 0.8], ra: 0.4, do: 0.15, po: 0.3, hu: 0.35, va: 0.4 },
  plastique: { f: 0.045, a: 0.16, pl: ['plastique', 0.9], au: ['plastique', 0.9], ra: 0.4, do: 0.2, po: 0.35, va: 0.4 },
  puce: { f: 0.047, d: [0.0135, 0.014, 0.0148], a: 0.15, pl: ['plastique', 1], au: ['plastique', 1], ra: 0.5, do: 0.35, po: 0.6, va: 0.45 },
  pcb: { f: 0.042, d: [0.004, 0.032, 0.0105], a: 0.075, pl: ['pcb', 1], au: ['pcb', 1], ra: 0.2, do: 0.25, po: 0.35, mode: 1 },
  cuivre_emaille: { F: [0.78, 0.36, 0.17], a: 0.1, rv: ['fil', 1], pl: ['fil', 1], au: ['fil', 1], po: 0.15, b: 0.9, v: [0.9, 0.06, 0], mode: 2 },
  toles: { F: [0.43, 0.425, 0.42], a: 0.12, rv: ['toles', 1], pl: ['toles', 1], au: ['toles', 1], po: 0.15, b: 0.95, va: 0.8, hu: 0.15, mode: 3 },
  aimant_n: { f: 0.045, a: 0.17, pl: ['conversion', 1.1], au: ['conversion', 1.1], ra: 0.6, do: 0.15, po: 0.35, va: 0.5, b: 0.12, ar: [-0.35, 0.1] },
  friction: { f: 0.04, a: 0.5, pl: ['friction', 1], au: ['friction', 1], po: 0.3, va: 0.4, fib: 0.8 },
  graisse: { f: 0.045, a: 0.05, pl: ['elastomere', 0.9, 5], au: ['elastomere', 0.9, 5], po: 0.25, va: 0.2 },
  ressort: { F: PHM_FER, a: 0.075, au: ['conversion', 0.2], ra: 0.4, po: 0.15, hu: 0.4, va: 0.4 },
  laiton: { F: [0.864, 0.78, 0.5], a: 0.05, rv: ['tour', 1], pl: ['fraise', 0.9], au: ['fraise', 0.6], ra: 0.6, do: 0.35, po: 0.2, va: 0.5 },
  cuivre: { F: [0.89, 0.62, 0.53], a: 0.06, rv: ['tour', 1], pl: ['fraise', 0.9], au: ['fraise', 0.6], ra: 0.7, do: 0.5, po: 0.2, va: 0.5 },
  zingue: { F: PHM_ZINC, a: 0.075, rv: ['tour', 0.55], pl: ['conversion', 0.5], au: ['conversion', 0.5], ra: 0.5, do: 0.25, po: 0.25, va: 0.5, b: 0.05, cr: [0.35, 0.03, 0.028, 0.026] },
  chrome: { F: [0.55, 0.555, 0.555], a: 0.012, rv: ['rectif', 0.12], ra: 0.3, do: 0.5, po: 0.2 },
  inox: { F: [0.56, 0.55, 0.53], a: 0.06, rv: ['tour', 0.8], pl: ['rectif', 1.1], au: ['rectif', 0.9], ra: 0.7, do: 0.45, po: 0.2, va: 0.5 },
  etain: { F: PHM_NICKEL, a: 0.09, rv: ['tour', 0.5], pl: ['bille', 0.3], au: ['bille', 0.25], ra: 0.5, do: 0.25, po: 0.2, va: 0.5 },
  bronze: { F: 0, a: 0.25, au: ['bille', 0.8], pl: ['bille', 0.8], po: 0.2, hu: 0.4, va: 0.5 },
  oxyde: 'acier_brunit', aimant_s: 'aimant_n', nitrile: 'caoutchouc', gaine_rouge: 'gaine_pvc', gaine_blanche: 'gaine_pvc', gaine_verte: 'gaine_pvc', gaine_bleue: 'gaine_pvc',
  // cartes électroniques (outils/modeles/blender/circuit.py) : la géométrie porte les pistes et les composants, la couleur reste celle de la matière
  epargne: { f: 0.043, a: 0.085, pl: ['orange', 0.45], au: ['orange', 0.45], ra: 0.25, do: 0.25, po: 0.3 }, epargne_cuivre: 'epargne', serigraphie: { f: 0.045, a: 0.3, po: 0.25 }, encre: 'serigraphie', encre_mate: { f: 0.008, d: [0.006, 0.006, 0.0065], a: 0.9 }, etiquette: { f: 0.045, a: 0.28, pl: ['orange', 0.25], au: ['orange', 0.25], po: 0.3 }, graisse_sk2: 'graisse',
  fr4: { f: 0.045, a: 0.3, pl: ['toles', 0.3], au: ['toles', 0.3], po: 0.3 }, ceramique: { f: 0.05, a: 0.22, pl: ['plastique', 0.5], au: ['plastique', 0.5], po: 0.3 },
  resine: { f: 0.045, a: 0.07, pl: ['orange', 1.2], au: ['orange', 1.2], po: 0.35, do: 0.15 },
  // peintures et plastiques de couleur : la couleur reste celle de la matière de l'atelier
  peinture: { f: 0.042, a: 0.05, pl: ['orange', 1.35], au: ['orange', 1.35], ra: 0.5, do: 0.25, po: 0.4, va: 0.35, ar: [0.3, 0.05], cr: [0.3, 0.12, 0.11, 0.1] },
  peinture_blanche: { f: 0.042, d: [0.54, 0.55, 0.545], a: 0.06, pl: ['orange', 1.35], au: ['orange', 1.35], ra: 0.5, do: 0.25, po: 0.35, va: 0.35, cr: [0.3, 0.2, 0.19, 0.175] },
  peinture_fonte: { f: 0.042, a: 0.13, pl: ['fonderie', 0.2], au: ['fonderie', 0.2], ra: 0.5, do: 0.2, po: 0.45, va: 0.35, ar: [0.3, 0.05], cr: [0.3, 0.12, 0.11, 0.1] },
  // aluminium taillé dans la masse, anodisé naturel mince : la couche garde les traces de l'outil ; fraise sur les plats et les chants, tour dans les alésages et sur les moyeux
  alu_usine: { F: 0, a: 0.16, rv: ['tour', 0.55], pl: ['fraise', 1], au: ['fraise', 1], ra: 0.5, do: 0.35, po: 0.25, va: 0.18, ar: [0.3, 0.045] },
  alu_usine_noir: { f: 0.075, d: [0.0195, 0.019, 0.0215], a: 0.1, rv: ['tour', 0.8], pl: ['fraise', 0.9], au: ['fraise', 0.9], ra: 0.6, do: 0.45, po: 0.45, va: 0.4, ar: [-0.35, 0.08] },
  anodise: { F: 0, a: 0.09, rv: ['tour', 0.9], pl: ['bille', 0.5], au: ['bille', 0.5], ra: 0.7, do: 0.4, po: 0.3, va: 0.4, ar: [0.3, 0.05] },
  plastique_c: { f: 0.045, a: 0.13, pl: ['plastique', 0.7], au: ['plastique', 0.7], ra: 0.5, do: 0.25, po: 0.35, va: 0.4 },
  silicone: { f: 0.035, a: 0.2, pl: ['elastomere', 0.6], au: ['elastomere', 0.6], do: 0.2, po: 0.9, va: 0.3 },
  gaine_pvc: { f: 0.045, a: 0.12, pl: ['elastomere', 0.45], au: ['elastomere', 0.45], ra: 0.4, do: 0.2, po: 0.6, va: 0.4 },
  tuyau_pu: { f: 0.045, a: 0.045, pl: ['elastomere', 0.12], au: ['elastomere', 0.12], ra: 0.4, do: 0.25, po: 0.4 },
  imprime: { f: 0.045, a: 0.12, pl: ['orange', 0.8], au: ['orange', 0.8], ra: 0.5, do: 0.25, po: 0.3 },
  plaque_alu: { f: 0.05, a: 0.1, rv: ['rectif', 0.5], pl: ['rectif', 0.5], au: ['rectif', 0.5], ra: 0.7, do: 0.3, po: 0.3 },
  carbone_tige: { f: 0.045, a: 0.09, au: ['orange', 1], ra: 0.5, do: 0.2, po: 0.35 },
  carbone_tissu: { f: 0.05, d: [0.0035, 0.0036, 0.0038], a: 0.14, pl: ['carbone', 0.35], au: ['carbone', 0.35], ra: 0.5, do: 0.3, po: 0.35, v: [1, 0.02, 1], mode: 4 },
  verre_poli: { f: 0.043, a: 0.012, ra: 0.12, do: 0.5, po: 0.4 },
  del: { f: 0.05, a: 0.03, do: 0.1, po: 0.2 },
};
// Matière de l'atelier (nom GLB, « M. » : table T.M, « PX. » : table PXM des postes, « X. » : compléments du 6 axes) → fiche, quand les noms diffèrent
const PHM_NOMS = {
  'M.plateD': 'plaque_alu', 'M.shell': 'peinture_blanche', 'M.dark': 'noir_moteur', 'M.metal': 'zingue', 'M.tool': 'plastique_c', 'M.accent': 'peinture_fonte', 'M.rubber': 'caoutchouc', 'M.alu': 'alu', 'M.screw': 'acier_rectifie', 'M.carbon': 'carbone_tige', 'M.carbonTissu': 'carbone_tissu',
  'M.stripe': 'imprime', 'M.warn': 'imprime', 'M.plate': 'plaque_alu', 'M.cable': 'gaine_pvc', 'M.gaine': 'gaine_pvc', 'M.gaineG': 'gaine_pvc', 'M.tuyau': 'tuyau_pu', 'M.pile': 'imprime', 'M.laiton': 'laiton', 'M.jaune': 'jaune_fanuc',
  'M.usin': 'alu_usine', 'M.anod': 'alu_usine_noir', 'M.pied': 'peinture_fonte', 'M.terre': 'gaine_pvc', 'M.reperes': 'imprime', gaine_rouge: 'gaine_pvc', etiquette: 'imprime', encre: 'imprime', graisse_sk2: 'graisse',
  'X.pile': 'imprime', 'X.bleu': 'tuyau_pu', 'X.laiton': 'laiton', 'X.gris': 'gaine_pvc', 'X.plast': 'plastique_c', verre: 'verre_poli', decal: 'imprime',
  'PX.alu': 'anodise', 'PX.aluS': 'anodise', 'PX.aluD': 'alu_noir', 'PX.aluB': 'anodise', 'PX.aluY': 'anodise', 'PX.aluG': 'anodise', 'PX.aluR': 'anodise', 'PX.steel': 'acier_rectifie', 'PX.steelS': 'acier', 'PX.oxide': 'acier_brunit', 'PX.chrome': 'chrome',
  'PX.inox': 'inox', 'PX.brass': 'laiton', 'PX.copper': 'cuivre', 'PX.bronze': 'bronze', 'PX.tin': 'etain', 'PX.rubber': 'caoutchouc', 'PX.nbr': 'caoutchouc', 'PX.sil': 'silicone', 'PX.silR': 'silicone', 'PX.pom': 'plastique_c', 'PX.pp': 'plastique_c',
  'PX.abs': 'plastique_c', 'PX.absG': 'plastique_c', 'PX.absW': 'plastique_c', 'PX.paint': 'peinture', 'PX.paintD': 'peinture', 'PX.paintB': 'peinture', 'PX.paintO': 'peinture', 'PX.paintY': 'peinture', 'PX.paintR': 'peinture', 'PX.paintG': 'peinture',
  'PX.cast': 'fonte', 'PX.puN': 'tuyau_pu', 'PX.pu': 'tuyau_pu', 'PX.epoxy': 'plastique_c', 'PX.gold': 'laiton', 'PX.tm': 'imprime', 'PX.carton': 'imprime', 'PX.hole': 'noir_mat',
};
// Pièces dont la matière du modèle ne dit pas tout : [nœud de pièce, fiche]. La surcharge est portée par le repère de la pièce.
const PHM_PIECES = [[/^codeur_piste/, 'codeur_piste'], [/billes$|^bille/, 'bille_acier'], [/^circlip/, 'circlip'], [/_cage$|_cage_/, 'cage_tole'], [/^codeur_(puce|photodiodes)/, 'puce_circuit']];
Object.assign(PHM_FICHES, {
  codeur_piste: { F: PHM_NICKEL, a: 0.03, po: 0.15, do: 0.1, mode: 5 },
  circlip: { F: [0.095, 0.095, 0.1], a: 0.16, pl: ['conversion', 0.18], au: ['conversion', 0.18], ra: 0.4, po: 0.2, hu: 0.45, va: 0.15, ar: [-0.45, 0.12] },      // anneau élastique découpé dans une bande d'acier à ressort, puis bruni : rien n'y est tourné
  bille_acier: { F: [0.56, 0.55, 0.54], a: 0.012, ra: 0.12, do: 0.15, po: 0.12, hu: 0.5 },
  cage_tole: { a: 0.09, F: PHM_FER, rv: ['rectif', 0.8], pl: ['rectif', 0.8], au: ['bille', 0.3], ra: 0.5, po: 0.15, hu: 0.4, va: 0.5 },
  puce_circuit: { f: 0.047, d: [0.0125, 0.013, 0.0137], a: 0.22, pl: ['plastique', 1.2, 0.5], au: ['plastique', 1.2, 0.5], ra: 0.3, po: 0.5, va: 0.3 },
});

// ----- Nuanceur (GLSL ES 3.00), indépendant de three.js -----
// phTab (RGBA32F, 1024 de large) : lignes 0 à 3, fiches (16 cases chacune, 64 par ligne) ; ligne 4, cartes (16 cases chacune) ; à partir de la ligne 8, repères des
// pièces (4 cases chacun : centre et genre, quaternion, demi-dimensions et graine, surcharge de fiche). Pièce de révolution (genre 1) : la troisième demi-dimension est le rayon
// jusqu'où elle est tournée (0 : partout) ; au-delà, une bride carrée ou une plaque percée est fraisée.
const PHM_TAB = `
  uniform highp sampler2D phTab;
  #define PH_M(id, k) texelFetch(phTab, ivec2(((id) & 63) * 16 + (k), (id) >> 6), 0)
  #define PH_C(c, k) texelFetch(phTab, ivec2((c) * 16 + (k), 4), 0)
  #define PH_R(i, k) texelFetch(phTab, ivec2(((i) & 255) * 4 + (k), 8 + ((i) >> 8)), 0)
  vec3 phTourne(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
const PHM_GLSL = PHM_TAB + `
  uniform mediump sampler2DArray phCartes;
  struct PhSurf { vec3 diffus; vec3 F0; float ax, ay; vec3 N, T; float vernis, vernisA; vec3 Nv; float creux; };
  // Accumulateur : gradient de la surface g ; variance de pente que les cartes ne montrent plus (c : xx, xy, yy) dans le repère tangent (t0, b0) ; cartes B et A
  struct PhAcc { vec3 g; vec3 c; vec3 t0, b0; float b, r, p; };
  float phH(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
  vec4 phPerte(int c, float l) { l = clamp(l, 0.0, 11.0); float i = floor(l); int a = int(i), b = min(a + 1, 11); vec4 A = PH_C(c, 2 + a / 2), B = PH_C(c, 2 + b / 2);
    return vec4(mix((a & 1) == 0 ? A.xy : A.zw, (b & 1) == 0 ? B.xy : B.zw, l - i), 0.0, 0.0); }
  // Une carte : uv en tuiles, dx et dy leurs dérivées ; e1, e2 : directions de u et v sur la surface ; k : force des pentes ; w : poids
  void phCarte(inout PhAcc A, int c, vec2 uv, vec2 dx, vec2 dy, vec3 e1, vec3 e2, float k, float w) {
    vec4 h = PH_C(c, 0), t = textureGrad(phCartes, vec3(uv, float(c)), dx, dy); vec2 s = (t.xy * 2.0 - 1.0) * h.xy * k;
    vec2 e = vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))) * float(textureSize(phCartes, 0).x); float L = log2(max(PH_C(c, 1).z > 0.5 ? e.x : max(e.x, e.y), 1.0));
    vec2 v = phPerte(c, L).xy * k * k; A.g += w * (s.x * e1 + s.y * e2);
    vec2 a = vec2(dot(e1, A.t0), dot(e1, A.b0)), b = vec2(dot(e2, A.t0), dot(e2, A.b0));
    A.c += w * (v.x * vec3(a.x * a.x, a.x * a.y, a.y * a.y) + v.y * vec3(b.x * b.x, b.x * b.y, b.y * b.y));
    A.b += w * t.z; A.r += w * t.w; A.p += w;
  }
  // Projection sur les trois plans du repère de la pièce ; le long du plus grand côté, l'axe y de la carte (sens de l'usinage, du laminage)
  void phTri(inout PhAcc A, int c, float ech, float k, vec3 p, vec3 n, vec3 px, vec3 py, vec3 dec, float w, float net) {
    vec3 q = pow(abs(n), vec3(net)); q /= q.x + q.y + q.z; vec2 L = PH_C(c, 1).xy * ech; vec3 X = vec3(1, 0, 0), Y = vec3(0, 1, 0), Z = vec3(0, 0, 1);
    vec3 s = vec3(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? 1.0 : -1.0, n.z < 0.0 ? -1.0 : 1.0);      // une inscription se lit à l'endroit des deux côtés
    vec2 m = vec2(s.z, 1.0); if (q.z > 0.02) phCarte(A, c, (p.yx * m + dec.xy) / L, px.yx * m / L, py.yx * m / L, Y * s.z, X, k, w * q.z);
    m.x = s.y; if (q.y > 0.02) phCarte(A, c, (p.zx * m + dec.yz) / L, px.zx * m / L, py.zx * m / L, Z * s.y, X, k, w * q.y);
    m.x = s.x; if (q.x > 0.02) phCarte(A, c, (p.zy * m + dec.zx) / L, px.zy * m / L, py.zy * m / L, Z * s.x, Y, k, w * q.x);
  }
  // Autour de l'axe z : u le long du profil (mm), v autour ; le nombre de motifs par tour est entier, et double d'un octave à l'autre
  void phTour(inout PhAcc A, int c, float ech, float k, float u, float r, float th, vec3 eU, vec3 eV, vec3 px, vec3 py, vec2 dec, float w) {
    vec2 L = PH_C(c, 1).xy * ech; float m = max(log2(max(6.2831853 * r / L.y, 1.0)), 0.0), i = floor(m), f = smoothstep(0.2, 0.8, m - i), n = exp2(i);
    vec2 a = vec2(dot(eU, px), dot(eU, py)) / L.x, b = vec2(dot(eV, px), dot(eV, py)) / (6.2831853 * r); float x = u / L.x + dec.x, y = th / 6.2831853 + dec.y;
    if (f < 0.98) phCarte(A, c, vec2(x, y * n), vec2(a.x, b.x * n), vec2(a.y, b.y * n), eU, eV, k, w * (1.0 - f));
    if (f > 0.02) phCarte(A, c, vec2(x, y * n * 2.0), vec2(a.x, b.x * n * 2.0), vec2(a.y, b.y * n * 2.0), eU, eV, k, w * f);
  }
  vec4 phTri4(int c, float ech, vec3 p, vec3 n, vec3 px, vec3 py, vec3 dec) {      // masques : pas de pente
    vec3 q = pow(abs(n), vec3(6.0)); q /= q.x + q.y + q.z; vec2 L = PH_C(c, 1).xy * ech; vec4 t = vec4(0.0);
    if (q.z > 0.05) t += q.z * textureGrad(phCartes, vec3((p.yx + dec.xy) / L, float(c)), px.yx / L, py.yx / L);
    if (q.y > 0.05) t += q.y * textureGrad(phCartes, vec3((p.zx + dec.yz) / L, float(c)), px.zx / L, py.zx / L);
    if (q.x > 0.05) t += q.x * textureGrad(phCartes, vec3((p.zy + dec.zx) / L, float(c)), px.zy / L, py.zy / L);
    return t;
  }
  // id : fiche ; p, n : position (mm) et normale dans le repère de l'objet ; dpdx, dpdy : empreinte du pixel (mm) ; rC, rQ, rE : repère de la pièce (PH_R 0, 1, 2)
  // creux (0 : dégagé, 1 : fond d'un recoin), arete (0 à 1) ; teinte : couleur de la matière de l'atelier (linéaire)
  PhSurf phSurface(int id, vec3 p0, vec3 n0, vec3 dpdx, vec3 dpdy, vec4 rC, vec4 rQ, vec4 rE, float creux, float arete, vec3 teinte) {
    vec4 qi = vec4(-rQ.xyz, rQ.w); vec3 p = phTourne(qi, p0 - rC.xyz), n = normalize(phTourne(qi, n0)), px = phTourne(qi, dpdx), py = phTourne(qi, dpdy);
    px -= n * dot(n, px); py -= n * dot(n, py);
    vec4 m0 = PH_M(id, 0), m1 = PH_M(id, 1), m2 = PH_M(id, 2), m6 = PH_M(id, 6), m7 = PH_M(id, 7), m8 = PH_M(id, 8), m9 = PH_M(id, 9), m10 = PH_M(id, 10); int mode = int(m2.w + 0.5);
    float g = rE.w, r = max(length(p.xy), 1e-3), genre = rC.w; vec3 dec = vec3(phH(g + 0.13), phH(g + 1.7), phH(g + 3.1)) * 97.0;
    vec2 er = p.xy / r; vec3 eV = vec3(-er.y, er.x, 0.0); float nr = dot(n.xy, er), nt = dot(n, eV);
    bool mixte = genre > 0.5 && genre < 1.5 && rE.z > 0.0; float tourne = genre > 0.5 && genre < 1.5 && (!mixte || r < rE.z) ? 1.0 : 0.0;      // plaque percée : seul son alésage est tourné
    // pièce de révolution : la normale passe par l'axe. Celle du modèle est codée sur 8 bits et coupée en facettes : son écart, visible dans un reflet net, est retiré
    if (tourne > 0.5) { float k = 1.0 - smoothstep(0.06, 0.16, abs(nt)); n = normalize(n - eV * nt * k); nt *= 1.0 - k; } vec2 me = normalize(vec2(nr, n.z) + 1e-6); vec3 eU = vec3(er * me.y, -me.x);
    float rev = tourne > 0.5 ? 1.0 - smoothstep(0.18, 0.42, abs(nt)) : 0.0;
    PhAcc A; A.g = vec3(0.0); A.c = vec3(0.0); A.b = A.r = A.p = 0.0;
    A.t0 = rev > 0.5 ? normalize(eU - n * dot(n, eU)) : normalize(abs(n.x) < 0.8 ? vec3(1.0, 0.0, 0.0) - n * n.x : vec3(0.0, 1.0, 0.0) - n * n.y); A.b0 = cross(n, A.t0);
    float th = atan(p.y, p.x), u = r * me.y - p.z * me.x, tf = 1.0; vec4 R3 = PH_M(id, 3), R4 = PH_M(id, 4), R5 = PH_M(id, 5);
    if (mode == 3) {                                                        // tôles empilées le long de z ; leurs grandes faces : laminées
      float fl = 1.0 - smoothstep(0.55, 0.85, abs(n.z)); vec3 t = normalize(vec3(-n.y, n.x, 0.0) + vec3(1e-5, 0.0, 0.0)), z = vec3(0.0, 0.0, 1.0); tf = fl; vec2 L = PH_C(int(R5.x), 1).xy;
      if (fl > 0.01) { if (rev > 0.5) phTour(A, int(R5.x), 1.0, R5.y, p.z, r, th, z, eV, px, py, vec2(0.0), fl); else phCarte(A, int(R5.x), vec2(p.z, dot(p, t) + dec.x) / L, vec2(px.z, dot(px, t)) / L, vec2(py.z, dot(py, t)) / L, z, t, R5.y, fl); }
    } else if (mode == 2 && rev < 0.5) {                                    // bobine autour d'une dent (axe z) : spires empilées le long de z, boucles sur les faces
      vec2 L = PH_C(int(R5.x), 1).xy, c = abs(p.xy) - (rE.xy - min(rE.x, rE.y)), cp = max(c, vec2(0.0)), d = cp.x + cp.y > 1e-3 ? normalize(cp) * sign(p.xy) : (c.x > c.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)));
      vec3 t = vec3(-d.y, d.x, 0.0), o = vec3(d, 0.0), z = vec3(0.0, 0.0, 1.0); float face = step(0.7, abs(n.z)), l = length(cp) + min(max(c.x, c.y), 0.0);
      vec3 e = mix(z, o, face); float a = mix(p.z, l, face); phCarte(A, int(R5.x), vec2(a + dec.y, dot(p, t) + dec.x) / L, vec2(dot(e, px), dot(t, px)) / L, vec2(dot(e, py), dot(t, py)) / L, e, t, R5.y, 1.0);
    } else {
      if (rev > 0.01 && R3.x >= 0.0) phTour(A, int(R3.x), R3.z, R3.y, u, r, th, eU, eV, px, py, vec2(dec.x, 0.0), rev); else rev = R3.x >= 0.0 ? rev : 0.0;
      float re = 1.0 - rev, pl = (mixte || genre > 1.5) && R4.x >= 0.0 ? smoothstep(0.985, 0.998, max(abs(n.x), max(abs(n.y), abs(n.z)))) : 0.0; if (genre < 2.5) {
        if (re * pl > 0.01) phTri(A, int(R4.x), R4.z, R4.y, p, n, px, py, dec, re * pl, 32.0);
        if (re * (1.0 - pl) > 0.01 && R5.x >= 0.0) phTri(A, int(R5.x), R5.z, R5.y, p, n, px, py, dec, re * (1.0 - pl), 8.0); }
    }
    float B = A.p > 0.0 ? A.b / A.p : 0.5, Q = A.p > 0.0 ? A.r / A.p * 2.0 - 1.0 : 0.0; B = mix(0.5, B, tf); Q *= tf;
    bool metal = m0.w > 0.5; vec3 F0 = m0.rgb, D = m1.rgb; if (m1.w > 0.5) { if (metal) F0 = teinte; else D = teinte; } if (metal) D = vec3(0.0);
    float a0 = m2.x * exp2(Q * m2.y), vern = m7.x, vA = m7.y; float occ = mix(1.0, clamp(B * 1.15, 0.0, 1.0), m2.z * tf); F0 *= occ; D *= occ;
    // défauts : rayures à deux échelles, traces de doigts, film d'huile, poussière
    vec4 dep = phTri4(15, 1.0, p, n, px, py, dec); float gras = m6.y * dep.x, huile = m6.w * dep.z * (0.35 + 0.65 * creux);
    if (m6.x > 0.0) { PhAcc S = A; S.g = vec3(0.0); S.b = S.r = S.p = 0.0; phTri(S, 14, 1.0, m6.x, p, n, px, py, dec.zxy, 1.0, 8.0); phTri(S, 14, 0.37, m6.x * 0.6, p, n, px, py, dec.yzx, 1.0, 8.0);
      A.g += S.g; A.c = S.c; a0 *= exp2(0.35 * m6.x * (S.r - 1.0)); A.c += vec3(1.0, 0.0, 1.0) * 0.0025 * m6.x * S.b * (metal ? 1.0 : 0.6); }
    if (mode == 1) {                                                        // circuit : cuivre sous vernis plus clair, plages étamées, sérigraphie
      float plage = smoothstep(0.72, 0.9, B), cu = smoothstep(0.15, 0.45, B) * (1.0 - plage), se = smoothstep(0.35, 0.65, (Q + 1.0) * 0.5) * (1.0 - plage), tr = abs(n.z) > 0.7 || genre < 0.5 ? 1.0 : 0.0;
      D = mix(mix(D, vec3(0.007, 0.078, 0.02), cu), vec3(0.62, 0.62, 0.58), se); D = mix(vec3(0.16, 0.14, 0.075), D, tr); D *= 1.0 - plage * tr; F0 = mix(F0, vec3(0.72, 0.7, 0.66), plage * tr); a0 = mix(mix(a0, 0.3, se), 0.16, plage * tr); a0 = mix(0.4, a0, tr); A.g *= tr;
    } else if (mode == 2) { float nappe = smoothstep(0.35, 0.8, (Q + 1.0) * 0.5); F0 *= mix(vec3(1.0), vec3(0.62, 0.42, 0.25), nappe); vA = mix(0.09, 0.035, nappe); }
    else if (mode == 3) { F0 = mix(vec3(0.17, 0.172, 0.18), F0, tf); a0 = mix(0.24, a0, tf); }
    else if (mode == 5) {                                                   // piste de codeur : traits de chrome sur verre, piste incrémentale et piste absolue ; gris moyen quand ils sont plus fins que le pixel
      float N = r > 0.86 * max(rE.x, rE.y) ? 1024.0 : 256.0, x = th / 6.2831853 * N, w = max(length(vec2(dot(eV, px), dot(eV, py))) / (6.2831853 * r) * N, 1e-4), s = abs(fract(x) - 0.5) * 2.0, t = clamp((s - 0.5) / (2.0 * w) + 0.5, 0.0, 1.0); t = mix(t, 0.5, smoothstep(0.3, 0.7, w));
      F0 = mix(vec3(0.05), F0, t); D = vec3(0.02) * (1.0 - t); a0 += 0.05 * smoothstep(0.02, 0.4, w); A.c += vec3(0.0, 0.0, 0.002) * smoothstep(0.05, 0.6, w); }
    float voile = m10.y * B; D += voile * vec3(0.9, 0.92, 0.95); D *= mix(1.0, 0.35 + 1.3 * B, m10.z);
    // arêtes : peinture amincie (plus claire) ou couche usée jusqu'au métal ; creux : crasse
    if (m8.x > 0.0) D = mix(D, D * 1.35 + 0.02, arete * m8.x); else { float nu = arete * -m8.x * (0.12 + 0.88 * smoothstep(0.42, 0.78, dep.w));      // par endroits, là où l'on a frotté
      F0 = mix(F0, vec3(0.5, 0.49, 0.48), nu); D *= 1.0 - nu; } a0 = mix(a0, max(m8.y, 0.05), arete * step(1e-3, abs(m8.x)));
    float cr = clamp(m8.z * creux * (0.6 + 0.8 * dep.w), 0.0, 0.9); D = mix(D, m9.rgb, cr); if (metal) F0 = mix(F0, vec3(0.05), cr); a0 = mix(a0, 0.45, cr);
    a0 = sqrt(a0 * a0 + gras * gras * 0.045); if (metal) F0 *= 1.0 - 0.18 * gras; else D += 0.004 * gras;
    a0 = mix(a0, max(0.07, a0 * 0.5), huile); D *= 1.0 - 0.35 * huile; A.g *= 1.0 - 0.45 * huile;
    float pou = clamp(m6.z * (dep.y * 0.1 + 0.02 * dep.w * dep.w + 0.2 * creux * creux * dep.w), 0.0, 0.92); D = mix(D, vec3(0.36, 0.335, 0.295), pou); F0 = mix(F0, vec3(0.035), pou); a0 = mix(a0, 0.75, pou); vern *= 1.0 - pou;
    // orientation : la plus grande variance donne la direction étirée du reflet
    vec3 C = A.c * 2.0 + vec3(a0 * a0, 0.0, a0 * a0); if (mode == 4) { bool ch = B > 0.5; C = vec3(ch ? 0.16 : 0.012, 0.0, ch ? 0.012 : 0.16); }
    float dm = 0.5 * (C.x - C.z), s = sqrt(dm * dm + C.y * C.y), me2 = 0.5 * (C.x + C.z), an = 0.5 * atan(C.y, dm + 1e-9); vec3 T = cos(an) * A.t0 + sin(an) * A.b0;
    PhSurf o; o.diffus = D; o.F0 = F0; o.ax = min(sqrt(me2 + s), 1.0); o.ay = min(sqrt(max(me2 - s, 0.0)), 1.0); vec3 g3 = A.g - n * dot(n, A.g);
    o.N = phTourne(rQ, normalize(n - g3)); o.T = phTourne(rQ, T); o.vernis = vern; o.vernisA = vA; o.creux = occ; o.Nv = mode == 2 ? o.N : n0;
    if (vern > 0.0 && m7.z > 0.0) { PhAcc V = A; V.g = vec3(0.0); V.c = vec3(0.0); phTri(V, 5, 1.0, m7.z, p, n, px, py, dec, 1.0, 8.0); o.Nv = phTourne(rQ, normalize(n - V.g + n * dot(n, V.g))); }
    return o;
  }`;

// ----- Branchement dans les nuanceurs de three.js r128 (MeshStandard, MeshPhysical) -----
// La surface remplace couleur, réflectance, rugosité et normale juste après leur calcul ; les lampes et la carte d'environnement les lisent ensuite. Reflet étiré :
// loi GGX anisotrope pour les lampes (Burley 2012 ; Heitz 2014), et, pour l'environnement, plusieurs lectures réparties le long de la direction étirée, aux
// quantiles de la loi des pentes (P(x) = ½ (1 + x / √(α² + x²))).
const PHM_VERT0 = `
  #ifndef USE_PHM
  #define USE_PHM
  attribute float phR; uniform highp int phId; uniform float phK; varying highp vec3 phP; varying vec3 phNo; flat varying highp vec4 phFC; flat varying vec4 phFQ; flat varying highp vec4 phFE; flat varying highp int phFi; flat varying vec3 phBx; flat varying vec3 phBy; flat varying vec3 phBz;
  ${PHM_TAB}
  #endif`.replace('${PHM_TAB}', PHM_TAB);
const PHM_VERT1 = `
  { mat4 phO = mat4(1.0);
    #ifdef USE_INSTANCING
      phO = instanceMatrix;
    #endif
    mat4 phW = modelMatrix * phO; vec3 phE = vec3(length(phW[0].xyz), length(phW[1].xyz), length(phW[2].xyz)); int phI = int(phR);
    phP = position * phE; phNo = normal / max(phE, vec3(1e-6)); phFC = vec4(0.0); phFQ = vec4(0.0, 0.0, 0.0, 1.0); phFE = vec4(1.0, 1.0, 1.0, 7.0); phFi = phId;
    if (phI > 0) { phFC = PH_R(phI, 0); phFC.xyz *= phE; phFQ = PH_R(phI, 1); phFE = PH_R(phI, 2); phFE.xyz *= phE; int s = int(PH_R(phI, 3).x + 0.5); if (s > 0) phFi = s; }
    #ifdef USE_INSTANCING
      phFE.w += 13.7 * float(gl_InstanceID);
    #endif
    #ifdef PH_AO
      if (phK > 0.5 && phI > 0) vAO = min((phR - float(phI)) * 1.25, 1.0);
    #endif
    mat4 phV = modelViewMatrix * phO; phBx = normalize(phV[0].xyz); phBy = normalize(phV[1].xyz); phBz = normalize(phV[2].xyz); }`;
const PHM_FRAG0 = `
  uniform float phK; uniform float phVitre; varying highp vec3 phP; varying vec3 phNo; flat varying highp vec4 phFC; flat varying vec4 phFQ; flat varying highp vec4 phFE; flat varying highp int phFi; flat varying vec3 phBx; flat varying vec3 phBy; flat varying vec3 phBz;
  vec3 phVT; float phAx = 0.0, phAy = 0.0, phOcc = 1.0;
  // Carte de normales cuite, agrandie : filtre B-spline (quatre lectures, un niveau plus haut). Un chanfrein large de deux texels, en biais dans l'atlas, montrerait sinon l'escalier de ses texels
  vec4 phNormale(sampler2D t, vec2 uv) {
    vec4 brut = texture2D(t, uv); vec2 n = vec2(textureSize(t, 0)), e = fwidth(uv) * n; float k = phK * (1.0 - smoothstep(0.6, 1.3, max(e.x, e.y))); if (k < 0.01) return brut;
    n = vec2(textureSize(t, 1)); vec2 x = uv * n - 0.5, f = fract(x), g = 1.0 - f; x -= f;
    vec2 w0 = g * g * g / 6.0, w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), w2 = 2.0 / 3.0 - 0.5 * g * g * (2.0 - g), a = w0 + w1, b = 1.0 - a, u = (x - 0.5 + w1 / a) / n, v = (x + 1.5 + (b - w2) / b) / n;
    return mix(brut, a.y * (a.x * textureLod(t, vec2(u.x, u.y), 1.0) + b.x * textureLod(t, vec2(v.x, u.y), 1.0)) + b.y * (a.x * textureLod(t, vec2(u.x, v.y), 1.0) + b.x * textureLod(t, vec2(v.x, v.y), 1.0)), k); }`;
const PHM_FRAG1 = `
  vec3 phDx = dFdx(phP), phDy = dFdy(phP), phNx = dFdx(phNo), phNy = dFdy(phNo);
  bool phOn = phK > 0.5 && opacity > phVitre;      // une pièce que la pelure ou l'écorché rend translucide garde le rendu simple : son grain ne se verrait pas
  if (phOn) {
    float phCr = 0.0, phAr = 0.0;
    #ifdef PH_AO
      phCr = 1.0 - clamp(vAO, 0.0, 1.0); phCr = smoothstep(0.35, 0.95, phCr);
    #endif
    #ifdef PH_US
      phCr = max(phCr, smoothstep(0.9, 0.4, usO)); phAr = clamp(usAr, 0.0, 1.0);
    #endif
    vec3 phN0 = normalize(phNo); mat3 phB = mat3(phBx, phBy, phBz);
    float phCuit = 0.0;                                                                                 // arête arrondie par la carte cuite : ses texels se verraient dans un reflet net
    #ifdef USE_NORMALMAP
      { float c = clamp(dot(normal, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0)), 0.3, 1.0); phCuit = (metalnessFactor > 0.5 ? 0.22 : 0.03) * (1.0 / (c * c) - 1.0); }
    #endif
    PhSurf S = phSurface(phFi, phP, phN0, phDx, phDy, phFC, phFQ, phFE, phCr, phAr, phTeinte);
    vec3 dN = S.N / max(dot(S.N, phN0), 0.2) - phN0; normal = normalize(normal + phB * dN);
    vec3 phVv = normalize(vViewPosition); float phNV = dot(normal, phVv); if (phNV < 0.04) normal = normalize(normal + phVv * (0.04 - phNV));      // une pente ne se voit jamais de dos
    phVT = normalize(phB * S.T - normal * dot(normal, phB * S.T));
    float phGe = min(0.5 * (dot(phNx, phNx) + dot(phNy, phNy)) + phCuit, 0.18);                                   // courbure de la pièce sous un pixel (Tokuyoshi et Kaplanyan 2019)
    phAx = clamp(sqrt(S.ax * S.ax + phGe), 0.0045, 1.0); phAy = clamp(sqrt(S.ay * S.ay + phGe), 0.0045, 1.0); phOcc = S.creux;
    material.diffuseColor = S.diffus; material.specularColor = S.F0; material.specularRoughness = sqrt(sqrt(phAx * phAy));
    #ifdef CLEARCOAT
      material.clearcoat = S.vernis; material.clearcoatRoughness = sqrt(clamp(sqrt(S.vernisA * S.vernisA + phGe), 0.0045, 1.0));
      vec3 dC = S.Nv / max(dot(S.Nv, phN0), 0.2) - phN0; clearcoatNormal = normalize(clearcoatNormal + phB * dC); phNV = dot(clearcoatNormal, phVv); if (phNV < 0.04) clearcoatNormal = normalize(clearcoatNormal + phVv * (0.04 - phNV));
    #endif
  }`;
// Lampes : reflet anisotrope. Remplace RE_Direct_Physical quand la matière est étirée
const PHM_LAMPE = `
  float phD(vec3 h, vec3 n, vec3 t, vec3 b) { float x = dot(h, t) / phAx, y = dot(h, b) / phAy, z = dot(h, n), d = x * x + y * y + z * z; return 0.318309886 / max(phAx * phAy * d * d, 1e-7); }
  void phDirect(const in IncidentLight L, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight R) {
    if (phAx == 0.0) { RE_Direct_Physical(L, geometry, material, R); return; }
    vec3 s0 = R.directSpecular; RE_Direct_Physical(L, geometry, material, R);
    vec3 n = geometry.normal, v = geometry.viewDir, l = L.direction, h = normalize(l + v), t = phVT, b = cross(n, t); float nl = saturate(dot(n, l)), nv = max(dot(n, v), 1e-3);
    float gv = nl * length(vec3(phAx * dot(t, v), phAy * dot(b, v), nv)), gl = nv * length(vec3(phAx * dot(t, l), phAy * dot(b, l), nl)); vec3 F = F_Schlick(material.specularColor, saturate(dot(l, h)));
    vec3 E = nl * L.color;
    #ifndef PHYSICALLY_CORRECT_LIGHTS
      E *= PI;
    #endif
    vec3 iso = E * BRDF_Specular_GGX(L, v, n, material.specularColor, material.specularRoughness), an = E * F * min(phD(h, n, t, b) * 0.5 / max(gv + gl, 1e-4), 1e3);
    R.directSpecular = max(R.directSpecular + an - iso, s0);
  }
  #undef RE_Direct
  #define RE_Direct phDirect`;
const PHM_REFLETS = `
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  if (phAx > 1.35 * phAy) {
    vec3 phS = vec3(0.0); float phE2 = sqrt(max(phAx * phAx - phAy * phAy, 0.0)), phWs = 0.0;
    for (int i = 0; i < 11; i++) { float q = (float(i) + 0.5) / 5.5 - 1.0, c = 1.0 - q * q, x = phE2 * q / sqrt(c), l = phE2 * 0.1 / (c * sqrt(c)); vec3 m = normalize(geometry.normal + phVT * x);      // l : demi-écart entre deux lectures, que chacune couvre
      float w = max(dot(m, geometry.viewDir), 0.02); phS += w * getLightProbeIndirectRadiance(geometry.viewDir, m, sqrt(min(sqrt(phAy * phAy + l * l), 1.0)), maxMipLevel); phWs += w; }
    radiance += phS / phWs;
  } else radiance += getLightProbeIndirectRadiance(geometry.viewDir, geometry.normal, material.specularRoughness, maxMipLevel);
  #ifdef CLEARCOAT
    clearcoatRadiance += getLightProbeIndirectRadiance(geometry.viewDir, geometry.clearcoatNormal, material.clearcoatRoughness, maxMipLevel);
  #endif
  #endif`;
function phmInjecter(sh, id, vitre) {
  const G = sh.uniforms; Object.assign(G, PHM.U); G.phId = id; G.phVitre = vitre; if (sh.fragmentShader.includes('PhSurf')) return;      // écorché en coupe : la chaîne de la matière d'origine l'a déjà posée
  let f = sh.fragmentShader; const ao = f.includes('varying float vAO'), us = f.includes('usAr');
  sh.vertexShader = sh.vertexShader.replace('#include <common>', () => (ao ? '#define PH_AO\n' : '') + '#include <common>\n' + PHM_VERT0).replace('#include <project_vertex>', () => PHM_VERT1 + '\n#include <project_vertex>');
  f = f.replace('#include <common>', () => (ao ? '#define PH_AO\n' : '') + (us ? '#define PH_US\n' : '') + '#include <common>\n' + PHM_FRAG0 + PHM_GLSL)
    .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 phTeinte = diffuseColor.rgb;')
    .replace('#include <normal_fragment_maps>', () => THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\(\s*normalMap,/g, 'phNormale(normalMap,'))
    .replace('#include <lights_physical_pars_fragment>', () => '#include <lights_physical_pars_fragment>\n' + PHM_LAMPE)
    .replace('#include <lights_physical_fragment>', () => '#include <lights_physical_fragment>\n' + PHM_FRAG1)
    .replace('#include <lights_fragment_maps>', () => THREE.ShaderChunk.lights_fragment_maps.replace(/#if defined\( USE_ENVMAP \) && defined\( RE_IndirectSpecular \)[\s\S]*$/, () => PHM_REFLETS));
  sh.fragmentShader = f;
}

// ----- Fiches → table -----
function phmFiche(nom) { let f = PHM_FICHES[nom]; while (typeof f === 'string') f = PHM_FICHES[f]; return f; }
// Nom de matière d'un THREE.Material : variantes de l'inspecteur (userData.ibase), clés posées à la création (userData.mat, userData.px), nom du GLB
function phmNom(m) {
  const b = (m.userData && m.userData.ibase) || m, u = b.userData || {};
  let n = PHM.table.get(b) || (u.px !== undefined ? 'PX.' + String(u.px).split(/[|#]/)[0] : (b.name || '').startsWith('decal|') ? (b.name.includes('@plaque') ? 'M.plate' : 'decal') : (b.name || '').replace(/\|carter$/, ''));
  n = PHM_NOMS[n] || n; return phmFiche(n) ? n : null;
}
// Ligne d'une fiche dans la table (créée à la première demande) ; 0 : aucune
function phmId(nom) {
  if (PHM.ids.has(nom)) return PHM.ids.get(nom);
  const f = phmFiche(nom), C = PHM.info; if (!f || !C) return 0;
  const i = PHM.ids.size + 1, o = 4 * ((i & 63) * 16 + (i >> 6) * PHM.larg), D = PHM.data, met = f.F !== undefined, k = c => c ? [C.ordre.indexOf(c[0]), c[1], c[2] || 1, 0] : [-1, 0, 1, 0];
  const orig = met ? !f.F : !f.d, cr = f.cr || [0, 0, 0, 0], ar = f.ar || [0, 0], v = f.v || [0, 0.1, 0];
  D.set([...(met ? f.F || [0, 0, 0] : [f.f, f.f, f.f]), met ? 1 : 0, ...(f.d || [0, 0, 0]), orig ? 1 : 0, f.a, f.va || 0, f.b || 0, f.mode || 0, ...k(f.rv), ...k(f.pl), ...k(f.au), f.ra || 0, f.do || 0, f.po || 0, f.hu || 0, ...v, 0, ar[0], ar[1], cr[0], 0, cr[1], cr[2], cr[3], 0, 0, f.voile || 0, f.fib || 0, 0], o);
  PHM.ids.set(nom, i); PHM.U.phTab.value.needsUpdate = true;
  [f.rv, f.pl, f.au].forEach(c => { if (c) phmLire(c[0]); }); if (f.v && f.v[2]) phmLire('orange'); phmLire('rayures'); phmLire('depots');
  return i;
}

// ----- Cartes -----
// Une image grise à quatre quadrants → une couche RVBA, recomposée dans le fil à part (OffscreenCanvas) ; en attendant sa carte, une couche est neutre.
function phmAutonome() { return PHM.bloc || (PHM.bloc = donnee('matieres')); }
async function phmOctets(nom) {
  const c = PHM.info.cartes[nom]; if (DONNEES.livraison === 'site') { const r = await fetch(new URL('modeles/matieres/' + nom + '.webp', location.href)); if (!r.ok) throw new Error(nom + ' : HTTP ' + r.status); return r.arrayBuffer(); }
  const b = await phmAutonome(); return b.slice(c.debut, c.debut + c.octets);
}
function phmLire(nom) {
  if (PHM.lu.has(nom)) return PHM.lu.get(nom);
  const p = (async () => {
    const o = await phmOctets(nom), r = await phmFil({ k: 'carte', o, n: PHM.n }, [o]); await phmCalme();
    const R = T.renderer, gl = R.getContext(), t = R.properties.get(PHM.U.phCartes.value).__webglTexture, i = PHM.info.ordre.indexOf(nom);
    R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, PHM.n, PHM.n, 1, gl.RGBA, gl.UNSIGNED_BYTE, r.a); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); R.state.unbindTexture();
    if (window.REPOS) REPOS.t = performance.now();
  })();
  PHM.travail++; donTravail(1); p.catch(e => console.warn('Carte de matière illisible :', nom, e)).finally(() => { PHM.travail--; donTravail(-1); });
  PHM.lu.set(nom, p); return p;
}
const phmCalme = () => new Promise(f => (window.requestIdleCallback || (g => setTimeout(g, 1)))(f, { timeout: 200 }));
// Texture à couches allouée une fois ; three.js ne fait que la lier (sa version est déjà notée « envoyée » : il ne l'envoie jamais lui-même)
function phmTextures() {
  const R = T.renderer, gl = R.getContext(), I = PHM.info, n = PHM.n, nb = I.ordre.length, t = new THREE.DataTexture2DArray(null, n, n, nb), g = gl.createTexture();
  R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D_ARRAY, g); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(n) + 1, gl.RGBA8, n, n, nb);
  [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v));
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(T.caps.maxAniso, 12));
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);                                   // couches neutres : pente nulle, milieu d'échelle
  I.ordre.forEach((nom, i) => { for (let l = 0; l <= Math.log2(n); l++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, g, l, i); gl.clearBufferfv(gl.COLOR, 0, nom === 'depots' ? [0, 0, 0, 0.5] : [0.5, 0.5, 0.6, 0.5]); } });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); R.state.unbindTexture(); if (R.resetState) R.resetState();
  Object.assign(R.properties.get(t), { __webglTexture: g, __webglInit: true, __version: t.version }); PHM.U.phCartes.value = t;
  const D = PHM.data = new Float32Array(4 * PHM.larg * PHM.haut), tab = new THREE.DataTexture(D, PHM.larg, PHM.haut, THREE.RGBAFormat, THREE.FloatType); tab.minFilter = tab.magFilter = THREE.NearestFilter; tab.generateMipmaps = false; tab.needsUpdate = true; PHM.U.phTab.value = tab;
  I.ordre.forEach((nom, i) => { const c = I.cartes[nom], o = 4 * (i * 16 + 4 * PHM.larg), dl = Math.max(0, Math.log2(c.n / n)); D.set([c.max[0], c.max[1], c.moyB, c.moyA, c.mm[0], c.mm[1], ['tour', 'rectif', 'fil', 'toles'].includes(nom) ? 1 : 0, 0], o);
    if (c.perte.length) for (let l = 0; l < 12; l++) { const p = c.perte[Math.min(l + dl, c.perte.length - 1)]; D[o + 8 + 2 * l] = p[0]; D[o + 9 + 2 * l] = p[1]; } });
}

// ----- Fil à part : recomposition des cartes, repères des pièces -----
// Fonction pure envoyée au Worker. J.pos : positions, J.idx : indices (ou null), J.org : 1 si l'axe z de l'objet est celui d'un organe (essayé d'abord),
// J.bob : bobines (l'axe est la dent, radiale). Rend { r : numéro de composante de chaque sommet, C : 12 nombres par composante }.
function phmAxes(J) {
  const P = J.pos, N = P.length / 3, I = J.idx || Uint32Array.from({ length: N }, (_, i) => i), nt = I.length / 3 | 0;
  // Composantes connexes : sommets confondus soudés (table de hachage), puis réunis par les triangles
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < 3 * N; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
  const pas = Math.max(2e-3, Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 1e6), pere = new Int32Array(N); for (let i = 0; i < N; i++) pere[i] = i;
  const rac = i => { while (pere[i] !== i) { pere[i] = pere[pere[i]]; i = pere[i]; } return i; }; let H = 1; while (H < 2 * N) H *= 2; const tab = new Int32Array(H).fill(-1), q = new Int32Array(3 * N);
  for (let i = 0; i < 3 * N; i++) q[i] = Math.round((P[i] - lo[i % 3]) / pas);
  for (let i = 0; i < N; i++) { const a = 3 * i; let h = (Math.imul(q[a], 73856093) ^ Math.imul(q[a + 1], 19349663) ^ Math.imul(q[a + 2], 83492791)) >>> 0; h = (h ^ h >>> 13) & H - 1;
    for (;;) { const j = tab[h]; if (j < 0) { tab[h] = i; break; } if (q[3 * j] === q[a] && q[3 * j + 1] === q[a + 1] && q[3 * j + 2] === q[a + 2]) { pere[rac(i)] = rac(j); break; } h = h + 1 & H - 1; } }
  for (let t = 0; t < 3 * nt; t += 3) { const a = rac(I[t]), b = rac(I[t + 1]); if (a !== b) pere[a] = b; const c = rac(I[t + 2]), d = rac(I[t + 1]); if (c !== d) pere[c] = d; }
  const num = new Int32Array(N).fill(-1), r = new Float32Array(N); let nc = 0; for (let i = 0; i < N; i++) { const a = rac(i); if (num[a] < 0) num[a] = nc++; r[i] = num[a]; }
  // Triangles de chaque composante
  const nb = new Int32Array(nc + 1); for (let t = 0; t < nt; t++) nb[r[I[3 * t]] + 1]++; for (let i = 0; i < nc; i++) nb[i + 1] += nb[i]; const pl = nb.slice(), L = new Int32Array(nt); for (let t = 0; t < nt; t++) L[pl[r[I[3 * t]]]++] = t;
  // Occlusion par sommet : un long triangle étale sur toute sa longueur l'ombre d'un seul sommet (rais sombres autour des trous des carters) ; le bout d'une longue
  // arête prend l'occlusion de l'autre bout quand elle est plus claire. L'ombre fine du contact, elle, est dans la carte cuite.
  let ao = null;
  if (J.ao) { const O = J.ao, F = new Float64Array(4 * N); ao = Float32Array.from(O);
    for (let t = 0; t < 3 * nt; t += 3) { const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], n = [0, 1, 2].map(i => { const j = (i + 1) % 3, k = (i + 2) % 3; return (P[b + j] - P[a + j]) * (P[c + k] - P[a + k]) - (P[b + k] - P[a + k]) * (P[c + j] - P[a + j]); }), l = Math.hypot(...n); for (const v of [a, b, c]) { const o = 4 * v / 3; for (let i = 0; i < 3; i++) F[o + i] += n[i]; F[o + 3] += l; } }
    const plan = i => Math.hypot(F[4 * i], F[4 * i + 1], F[4 * i + 2]) > 0.9995 * F[4 * i + 3], G = new Map(), HG = [], gt = new Int32Array(nt).fill(-1), lt = new Float32Array(nt);
    const long = (a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]);
    // Face plane (triangles d'un même plan) : son occlusion est celle de sa partie claire, là où ses triangles sont longs
    for (let t = 0; t < nt; t++) { const a = I[3 * t], b = I[3 * t + 1], c = I[3 * t + 2]; lt[t] = Math.max(long(a, b), long(b, c), long(c, a)); if (!plan(a) || !plan(b) || !plan(c) || !(F[4 * a + 3] > 0)) continue;
      const u = [0, 1, 2].map(i => F[4 * a + i] / F[4 * a + 3]), d = u[0] * (P[3 * a] - lo[0]) + u[1] * (P[3 * a + 1] - lo[1]) + u[2] * (P[3 * a + 2] - lo[2]), cle = (((r[a] * 401 + Math.round(u[0] * 200) + 200) * 401 + Math.round(u[1] * 200) + 200) * 401 + Math.round(u[2] * 200) + 200) * 10007 + (Math.round(d * 5) % 5000 + 5000);
      let g = G.get(cle); if (g === undefined) { G.set(cle, g = G.size); for (let i = 0; i < 17; i++) HG.push(0); } gt[t] = g; const p = (P[3 * b] - P[3 * a]), h = [p, P[3 * b + 1] - P[3 * a + 1], P[3 * b + 2] - P[3 * a + 2]], w = [P[3 * c] - P[3 * a], P[3 * c + 1] - P[3 * a + 1], P[3 * c + 2] - P[3 * a + 2]], s = Math.hypot(h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]);
      HG[17 * g + Math.min(15, Math.max(0, Math.floor(Math.max(O[a], O[b], O[c]) * 16)))] += s; HG[17 * g + 16] += s; }
    const clair = Array.from({ length: G.size }, (_, g) => { let s = 0; for (let k = 15; k >= 0; k--) { s += HG[17 * g + k]; if (s > 0.3 * HG[17 * g + 16]) return (k + 0.5) / 16; } return 0; });
    for (let t = 0; t < nt; t++) { if (gt[t] < 0) continue; const c = clair[gt[t]], s = Math.min(1, Math.max(0, (lt[t] - 1.5) / 3.5)), f = s * s * (3 - 2 * s); for (let k = 0; k < 3; k++) { const i = I[3 * t + k]; if (O[i] < c) ao[i] = Math.max(ao[i], O[i] + (c - O[i]) * f); } }
    for (let t = 0; t < 3 * nt; t += 3) { if (gt[t / 3] >= 0) continue; for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], d = O[a] - O[b]; if (Math.abs(d) < 0.02) continue;
      const s = Math.min(1, Math.max(0, (long(a, b) - 3) / 11)); if (!s) continue; const f = s * s * (3 - 2 * s), i = d < 0 ? a : b; ao[i] = Math.max(ao[i], O[i] + Math.abs(d) * f); } } }
  const C = new Float32Array(12 * nc), croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.sqrt(sc(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // Valeurs et vecteurs propres d'une matrice symétrique 3 × 3 (Jacobi), du plus petit au plus grand
  const propre = A => { const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; A = A.map(l => l.slice());
    for (let n = 0; n < 24; n++) { let p = 0, s = 1; if (Math.abs(A[0][2]) > Math.abs(A[p][s])) s = 2; if (Math.abs(A[1][2]) > Math.abs(A[p][s])) { p = 1; s = 2; } if (Math.abs(A[p][s]) < 1e-14) break;
      const th = (A[s][s] - A[p][p]) / (2 * A[p][s]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), d = t * c;
      for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][s]; A[k][p] = c * a - d * b; A[k][s] = d * a + c * b; } for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[s][k]; A[p][k] = c * a - d * b; A[s][k] = d * a + c * b; } for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][s]; V[k][p] = c * a - d * b; V[k][s] = d * a + c * b; } }
    return [0, 1, 2].sort((a, b) => A[a][a] - A[b][b]).map(i => ({ l: A[i][i], v: [V[0][i], V[1][i], V[2][i]] })); };
  const quat = (x, y, z) => { const m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]], t = m[0][0] + m[1][1] + m[2][2]; let s, o;
    if (t > 0) { s = 2 * Math.sqrt(t + 1); o = [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
    else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { s = 2 * Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]); o = [s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s, (m[2][1] - m[1][2]) / s]; }
    else if (m[1][1] > m[2][2]) { s = 2 * Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]); o = [(m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s, (m[0][2] - m[2][0]) / s]; }
    else { s = 2 * Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]); o = [(m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4, (m[1][0] - m[0][1]) / s]; } const l = Math.hypot(...o); return o.map(v => v / l); };
  for (let c = 0; c < nc; c++) {
    const n0 = nb[c], n1 = nb[c + 1], pasT = Math.max(1, Math.floor((n1 - n0) / 6000)), X = [], Nn = [], W = [], Q = []; let S = 0, g = [0, 0, 0];
    for (let k = n0; k < n1; k += pasT) { const t = 3 * L[k], a = 3 * I[t], b = 3 * I[t + 1], d = 3 * I[t + 2], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]], n = croix(u, v), l = Math.sqrt(sc(n, n)); if (!(l > 1e-9)) continue;
      const x = [(P[a] + P[b] + P[d]) / 3, (P[a + 1] + P[b + 1] + P[d + 1]) / 3, (P[a + 2] + P[b + 2] + P[d + 2]) / 3]; X.push(x); Q.push(t); Nn.push([n[0] / l, n[1] / l, n[2] / l]); W.push(l / 2); S += l / 2; for (let i = 0; i < 3; i++) g[i] += x[i] * l / 2; }
    let genre = 0, z = [0, 0, 1], cen = [0, 0, 0], x = null, rayon = 0; const m = X.length;
    if (m && S > 0) {
      g = g.map(v => v / S); let taille = 0; for (let i = 0; i < m; i++) taille = Math.max(taille, Math.hypot(X[i][0] - g[0], X[i][1] - g[1], X[i][2] - g[2])); taille = taille || 1;
      // Part de l'aire dont la normale passe par l'axe (z, cen) : 1 pour une pièce de révolution
      const part = (z, cen) => { let s = 0; for (let i = 0; i < m; i++) { const d = [X[i][0] - cen[0], X[i][1] - cen[1], X[i][2] - cen[2]], h = sc(d, z), e = [d[0] - h * z[0], d[1] - h * z[1], d[2] - h * z[2]], l = Math.sqrt(sc(e, e)) || 1e-6, t = croix(z, e); if (Math.abs(sc(Nn[i], t)) / l < 0.12) s += W[i]; } return s / S; };
      const lat = (z) => { let s = 0; for (let i = 0; i < m; i++) if (Math.abs(sc(Nn[i], z)) < 0.95) s += W[i]; return s / S; };      // il faut un flanc : une plaque seule n'a pas d'axe
      // Rayon jusqu'où la pièce est tournée autour de l'axe (z, cen) : le plus grand rayon dont les flancs font au moins 200° de tour. Les flancs d'une plaque, eux, ne passent par
      // l'axe que près de leur milieu, et un coin arrondi que sur quelques degrés. Rend 0 (rien de tourné), Infinity (tout), ou ce rayon quand d'autres flancs dépassent.
      const tourne = (z, cen) => {
        const a = nrm(Math.abs(z[0]) < 0.9 ? [1 - z[0] * z[0], -z[0] * z[1], -z[0] * z[2]] : [-z[1] * z[0], 1 - z[1] * z[1], -z[1] * z[2]]), b = croix(z, a), B = new Map(); let hors = 0;
        const pol = q => { const d = [P[q] - cen[0], P[q + 1] - cen[1], P[q + 2] - cen[2]], x = sc(d, a), y = sc(d, b); return [Math.hypot(x, y), Math.atan2(y, x)]; };
        for (let i = 0; i < m; i++) { if (Math.abs(sc(Nn[i], z)) > 0.95) continue; const d = [X[i][0] - cen[0], X[i][1] - cen[1], X[i][2] - cen[2]], x = sc(d, a), y = sc(d, b), l = Math.hypot(x, y) || 1e-6;
          if (Math.abs(-y * sc(Nn[i], a) + x * sc(Nn[i], b)) / l > 0.2) { hors = Math.max(hors, l); continue; }
          const S3 = [0, 1, 2].map(k => pol(3 * I[Q[i] + k])), t = Math.atan2(y, x); let u0 = 0, u1 = 0; for (const s of S3) { const u = Math.atan2(Math.sin(s[1] - t), Math.cos(s[1] - t)); u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
          if (u1 - u0 > 0.8) u0 = u1 = 0;      // une grande face plane (six pans, chant) ne compte que pour son milieu
          const kr = Math.round(Math.log(l) / 0.02), k0 = Math.floor((t + u0) * 18 / Math.PI + 1e-6), k1 = Math.max(k0, Math.floor((t + u1) * 18 / Math.PI - 1e-6)), rm = u1 > u0 ? Math.max(l, S3[0][0], S3[1][0], S3[2][0]) : l;
          for (const q of [kr, kr + 1]) { let e = B.get(q); if (!e) B.set(q, e = { v: new Uint8Array(36), n: 0, l: 0 }); e.l = Math.max(e.l, rm); for (let k = k0; k <= k1; k++) { const h = ((k % 36) + 36) % 36; if (!e.v[h]) { e.v[h] = 1; e.n++; } } } }
        let R = 0, Rx = hors; B.forEach(e => { if (e.n >= 20) R = Math.max(R, e.l); else Rx = Math.max(Rx, e.l); }); return !R ? 0 : Rx > 1.03 * R ? R : Infinity; };
      let rT = 0;
      if (J.org) { const s = part([0, 0, 1], [0, 0, 0]); if (s > 0.15 && lat([0, 0, 1]) > 0.02 && (rT = tourne([0, 0, 1], [0, 0, 0]))) genre = 1; }
      // Axe d'une surface de révolution quelconque : complexe linéaire de ses normales (Pottmann et Randrup, Computing 60, 1998), moindres carrés repondérés
      if (!genre) { let w = W.slice(), a = null, o = null;
        for (let it = 0; it < 6; it++) {
          const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], D = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
          for (let i = 0; i < m; i++) { const d = [(X[i][0] - g[0]) / taille, (X[i][1] - g[1]) / taille, (X[i][2] - g[2]) / taille], n = Nn[i], h = croix(d, n); for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) { A[p][q] += w[i] * h[p] * h[q]; B[p][q] += w[i] * h[p] * n[q]; D[p][q] += w[i] * n[p] * n[q]; } }
          const E = propre(D), inv = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], sm = E[2].l || 1; E.forEach(e => { if (e.l > 1e-4 * sm) for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) inv[p][q] += e.v[p] * e.v[q] / e.l; });
          const BI = B.map(l => [0, 1, 2].map(q => l[0] * inv[0][q] + l[1] * inv[1][q] + l[2] * inv[2][q])), M = A.map((l, p) => l.map((v, q) => v - (BI[p][0] * B[q][0] + BI[p][1] * B[q][1] + BI[p][2] * B[q][2]))), Z = propre(M)[0].v;
          const cb = [0, 1, 2].map(q => -(BI[0][q] * Z[0] + BI[1][q] * Z[1] + BI[2][q] * Z[2])), pt = croix(Z, cb); a = nrm(Z); o = [0, 1, 2].map(i => g[i] + pt[i] * taille);
          for (let i = 0; i < m; i++) { const d = [X[i][0] - o[0], X[i][1] - o[1], X[i][2] - o[2]], h = sc(d, a), e = [d[0] - h * a[0], d[1] - h * a[1], d[2] - h * a[2]], l = Math.sqrt(sc(e, e)) || 1e-6, t = Math.abs(sc(Nn[i], croix(a, e))) / l; w[i] = W[i] / (1 + (t / 0.08) ** 2); }
        }
        const s = part(a, o); if (s > 0.5 && lat(a) > 0.02 && (rT = tourne(a, o))) { genre = 1; z = a; cen = o; }
        // Sphère : toutes les normales passent par un même point ; polie, sans strie
        if (genre) { let e = 0; const R = []; for (let i = 0; i < m; i++) R.push(Math.hypot(X[i][0] - g[0], X[i][1] - g[1], X[i][2] - g[2])); const rm = R.reduce((a, b) => a + b, 0) / m; for (let i = 0; i < m; i++) e += Math.abs(R[i] - rm); if (e / m < 0.02 * rm && m > 40) genre = 3; }
      }
      if (J.bob && !(genre === 1 && Math.abs(z[2]) > 0.9 && Math.hypot(g[0], g[1]) < 0.2 * taille)) { genre = 2; z = nrm([g[0], g[1], 0]); cen = g; x = [0, 0, 1]; }
      else if (!genre) {      // pièce prismatique : ses deux orientations de faces les plus étendues
        genre = 2; cen = g; const D = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let b1 = null, s1 = -1; const vus = [];
        for (let i = 0; i < m; i++) { let k = vus.find(v => Math.abs(sc(v.n, Nn[i])) > 0.995); if (!k && vus.length < 40) vus.push(k = { n: Nn[i], s: 0 }); if (k) k.s += W[i]; }
        vus.sort((a, b) => b.s - a.s); z = vus[0].n; const v2 = vus.find(v => Math.abs(sc(v.n, z)) < 0.05); x = v2 ? v2.n : null;
      }
      if (genre === 3) cen = g;
      if (genre === 1 && rT < Infinity) {      // plaque percée, bride carrée : x le long de sa plus grande face, pour la passe de fraise
        const vus = []; for (let i = 0; i < m; i++) { if (Math.abs(sc(Nn[i], z)) > 0.05) continue; let k = vus.find(v => Math.abs(sc(v.n, Nn[i])) > 0.995); if (!k && vus.length < 60) vus.push(k = { n: Nn[i], s: 0 }); if (k) k.s += W[i]; }
        vus.sort((a, b) => b.s - a.s); if (vus.length) x = croix(z, vus[0].n); rayon = 1.01 * rT; }
    }
    if (!x || Math.abs(sc(x, z)) > 0.99) x = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const dz = sc(x, z); x = nrm([x[0] - dz * z[0], x[1] - dz * z[1], x[2] - dz * z[2]]); let y = croix(z, x);
    const e = [0, 0, 0]; for (let i = 0; i < m; i++) { const d = [X[i][0] - cen[0], X[i][1] - cen[1], X[i][2] - cen[2]]; e[0] = Math.max(e[0], Math.abs(sc(d, x))); e[1] = Math.max(e[1], Math.abs(sc(d, y))); e[2] = Math.max(e[2], Math.abs(sc(d, z))); }
    if (genre === 2 && !J.bob) {      // le plus grand côté devient x : sens de l'usinage
      const o = [0, 1, 2].sort((a, b) => e[b] - e[a]), v = [x, y, z], w = o.map(i => v[i]), f = o.map(i => e[i]); x = w[0]; y = w[1]; z = croix(x, y); e[0] = f[0]; e[1] = f[1]; e[2] = f[2]; }
    if (genre === 1) e[2] = rayon;
    C.set([...cen, genre, ...quat(x, y, z), ...e, 0], 12 * c);
  }
  return { r, C, nc, ao };
}
async function phmCarteFil(o, n) {
  const b = await createImageBitmap(new Blob([o], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(2 * n, 2 * n), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, 2 * n, 2 * n); b.close();
  const a = new Uint8Array(4 * n * n); [[0, 0], [n, 0], [0, n], [n, n]].forEach(([u, v], k) => { const d = x.getImageData(u, v, n, n).data; for (let i = 0, j = k; i < d.length; i += 4, j += 4) a[j] = d[i]; });
  return { a };
}
function phmFil(J, tr = []) {
  if (PHM.fil === undefined) {
    PHM.rep = new Map(); PHM.nm = 0;
    try {
      const src = phmAxes + '\n' + phmCarteFil + '\nonmessage = async e => { const J = e.data; let r = null, x = ""; try { r = J.k === "carte" ? await phmCarteFil(J.o, J.n) : phmAxes(J); } catch (y) { x = String(y); } postMessage({ id: J.id, r, x }, r ? [r.a, r.r, r.C, r.ao].filter(Boolean).map(a => a.buffer) : []); };';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); PHM.fil = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 5000);
      PHM.fil.onmessage = e => { const f = PHM.rep.get(e.data.id); PHM.rep.delete(e.data.id); if (f) e.data.r ? f[0](e.data.r) : f[1](new Error(e.data.x)); };
      PHM.fil.onerror = e => { PHM.rep.forEach(f => f[1](e)); PHM.rep.clear(); };
    } catch (e) { PHM.fil = null; }
  }
  if (!PHM.fil) return J.k === 'carte' ? phmCarteFil(J.o, J.n) : Promise.resolve(phmAxes(J));
  J.id = ++PHM.nm; return new Promise((ok, ko) => { PHM.rep.set(J.id, [ok, ko]); PHM.fil.postMessage(J, tr); });
}
// Repères des pièces d'une géométrie : attribut de sommet phR (partie entière : numéro du repère dans la table ; décimales : occlusion corrigée / 1,25). Les géométries qui partagent leurs sommets (pièces de l'inspecteur)
// partagent aussi l'attribut. o : { org : pièce d'un organe, bob : bobine, pieces : [[nom, début, nombre d'indices]] }
function phmReperes(g, o) {
  const A = g.attributes.position; if (!A || g.attributes.phR || PHM.attente.has(g)) return;
  let E = PHM.geos.get(A);
  if (!E) {
    PHM.geos.set(A, E = { a: null, L: [] });
    const lire = (X, d) => { const D = X.isInterleavedBufferAttribute, s = D ? X.data.array : X.array, t = D ? X.data.stride : X.itemSize, o = D ? X.offset : 0, k = X.normalized ? 1 / ({ Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[s.constructor.name] || 1) : 1, r = new Float32Array(d * X.count);
      for (let i = 0; i < X.count; i++) for (let c = 0; c < d; c++) r[d * i + c] = s[i * t + o + c] * k; return r; };
    const pos = lire(A, 3), ao = g.attributes.ao ? lire(g.attributes.ao, 1) : null, idx = g.index ? Uint32Array.from(g.index.array) : null; PHM.travail++; donTravail(1);
    phmFil({ k: 'axes', pos, idx, ao, org: !!o.org, bob: !!o.bob }, [pos, idx, ao].filter(Boolean).map(a => a.buffer)).then(r => {
      const b = PHM.n0 || (PHM.n0 = 1), max = (PHM.haut - 8) * 256; if (b + r.nc >= max) { console.warn('Matières photo : table des repères pleine'); return; }
      PHM.n0 += r.nc; const T0 = PHM.data, base = 4 * 8 * PHM.larg;
      for (let c = 0; c < r.nc; c++) { const d = base + 16 * (b + c); T0.set(r.C.subarray(12 * c, 12 * c + 12), d); T0[d + 11] = 1 + (b + c) % 977; }
      if (o.pieces && g.index) o.pieces.forEach(([nom, a, nb]) => { const s = PHM_PIECES.find(([re]) => re.test(nom.replace(/_\d+$/, ''))); if (!s) return; const id = phmId(s[1]), I = g.index.array, vus = new Set(); for (let i = a; i < a + nb; i++) vus.add(r.r[I[i]]); vus.forEach(c => { T0[base + 16 * (b + c) + 12] = id; }); });
      for (let i = 0; i < r.r.length; i++) r.r[i] += b + (r.ao ? 0.8 * Math.min(1, Math.max(0, r.ao[i])) : 0.8); PHM.U.phTab.value.needsUpdate = true;
      E.a = new THREE.BufferAttribute(r.r, 1); E.L.forEach(x => x.setAttribute('phR', E.a)); E.L.length = 0; if (window.REPOS) REPOS.t = performance.now();
    }).catch(e => console.warn('Repères des pièces :', e)).finally(() => { PHM.travail--; donTravail(-1); });
  }
  if (E.a) g.setAttribute('phR', E.a); else { E.L.push(g); PHM.attente.set(g, 1); }
}

// ----- Pose sur les matières, mise en route -----
// Équipe une matière : sa chaîne de nuanceurs d'avant, plus la surface photo. Rend faux si elle n'a pas de fiche.
function phmPoser(m, nom = phmNom(m)) {
  if (!m || !m.isMeshStandardMaterial || PHM.faits.has(m)) return false;
  const id = nom && phmId(nom); if (!id) return false;
  const f = phmFiche(nom), avant = m.onBeforeCompile, k0 = m.customProgramCacheKey(), cle = k0.includes('|phm') ? k0 : k0 + '|phm', U = { value: id }, V = { value: 0.6 * (m.userData.o0 ?? 1) };
  if (f.v && m.isMeshPhysicalMaterial && !(m.clearcoat > 0)) m.clearcoat = 1e-4;      // le programme doit calculer un vernis ; invisible au rendu de référence
  m.onBeforeCompile = (sh, r) => { avant.call(m, sh, r); phmInjecter(sh, U, V); };
  m.customProgramCacheKey = () => cle; m.userData.cle = cle; m.userData.phm = nom; PHM.faits.set(m, U); return true;
}
const phmVeut = () => !!T.ok && T.renderer.capabilities.isWebGL2 && !!DONNEES.matieres && (T.quality === 'ultra' || (T.quality === 'auto' && T.machine.classe === 'forte')) && new URLSearchParams(location.search).get('matieres') !== '0';
// Une maille : ses repères (nature de la pièce lue sur ses parents)
function phmMaille(o) {
  const g = o.geometry; if (!g || g.attributes.phR || PHM.attente.has(g)) return;
  let org = false; for (let p = o; p && !org; p = p.parent) org = !!p.userData.orgInst;
  const m = Array.isArray(o.material) ? o.material[0] : o.material, e = PHM.pieces.get(g.attributes.position); phmReperes(g, { org, bob: !o.userData.lot && /cuivre_emaille/.test((m.userData.ibase || m).name || ''), pieces: e });
}
// ----- Étiquettes, plaques et marquages : redessinés plus grands -----
// Ils sont dessinés par le code (texte vectoriel) dans des images de 160 à 256 points de haut, floues de près en 4K. Même dessin, rejoué dans une image k fois plus
// grande, puis échangé dans la même texture. Pendant ce dessin, tout canevas demandé est agrandi et son repère mis à l'échelle.
function phmGrand(k, dessiner) {
  const cree = document.createElement; document.createElement = function (n, ...a) {
    const c = cree.call(document, n, ...a); if (n !== 'canvas') return c;
    let x = null; c.getContext = function (t, o) { if (t !== '2d') return HTMLCanvasElement.prototype.getContext.call(c, t, o); if (x) return x;
      const l = c.width, h = c.height; c.width = l * k; c.height = h * k; c.phK = k; x = HTMLCanvasElement.prototype.getContext.call(c, '2d', o); x.scale(k, k);
      x.drawImage = (im, ...b) => { const q = im.phK || 1; if (b.length === 8) for (let i = 0; i < 4; i++) b[i] *= q; else if (b.length === 2 && q > 1) b.push(im.width / q, im.height / q); CanvasRenderingContext2D.prototype.drawImage.call(x, im, ...b); }; return x; }; return c; };
  try { return dessiner(); } finally { delete document.createElement; if (document.createElement !== cree) document.createElement = cree; }
}
async function phmNettes(L) {
  const faire = async (t, k, dessiner) => { if (!t || !t.image || PHM.nettes.has(t)) return; PHM.nettes.add(t); await phmCalme();
    try { const n = phmGrand(k, dessiner); if (n && n !== t && n.image) { t.image = n.image; t.needsUpdate = true; n.dispose(); REPOS.t = performance.now(); } } catch (e) { console.warn('Étiquette :', e); } };
  for (const m of L) { const b = (m.userData && m.userData.ibase) || m, t = b.map; if (!t || PHM.nettes.has(t)) continue;
    if ((b.name || '').startsWith('decal|')) { if (b.name.includes('@danger')) await faire(SIGN_TEX.warn, 3, () => phmSigne('warn'));
      await faire(t, 4, () => { const f = { color: new THREE.Color(), userData: {} }; glbDecal(f, b.name); return f.map; }); }
    else if (t === (SIGN_TEX.warn || 0)) await faire(t, 3, () => phmSigne('warn')); else if (T.M.stripe && t === T.M.stripe.map) await faire(t, 4, stripeTex);
    else if (t.dessin) await faire(t, 3, () => { const [l, h, d] = t.dessin, c = document.createElement('canvas'); c.width = l; c.height = h; d(c.getContext('2d'), l, h); return new THREE.CanvasTexture(c); }); }
}
function phmSigne(k) { const v = SIGN_TEX[k]; delete SIGN_TEX[k]; try { return signTex(k); } finally { SIGN_TEX[k] = v; } }
// Démarrage, au calme après la première image : cartes et table, puis, lot par lot, un double équipé de chaque matière, compilé en tâche de fond ; les vraies matières
// du lot prennent ensuite le même programme, déjà compilé.
async function phmDemarrer() {
  PHM.etat = 1; donTravail(1);
  try {
    const D = DONNEES.matieres; PHM.info = { ordre: D.ordre, cartes: D.cartes }; const nat = D.cartes[D.ordre[0]].n; PHM.n = Math.min(nat, T.quality === 'ultra' || T.machine.budget >= 34 ? 4096 : 1024);
    phmTextures(); PHM.pieces = new WeakMap(); phmPieces();
    ['M', 'MD'].forEach(t => Object.keys(T[t]).forEach(k => PHM.table.set(T[t][k], 'M.' + k)));
    PHM.equipe = PHM.on = true; await phmEquiper(); PHM.equipe = false; PHM.etat = 2;
  } catch (e) { console.error('Matières photo abandonnées', e); PHM.etat = -1; } finally { donTravail(-1); }
}
function phmPieces() { Object.values(GLB.nodes || {}).forEach(M => Object.values(M).forEach(L => Array.isArray(L) && L.forEach(e => { if (e.pieces) PHM.pieces.set(e.g.attributes.position, e.pieces); }))); }
function phmNeuves(racine, visibles) { const V = new Map(); racine[visibles ? 'traverseVisible' : 'traverse'](o => { if (o.isMesh && o.material && !o.isSprite) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.isMeshStandardMaterial && !PHM.faits.has(m) && !V.has(m) && phmNom(m)) V.set(m, o); }); }); return V; }
function phmCompl() { if (INSP.xm) Object.keys(INSP.xm).forEach(k => { const m = INSP.xm[k]; if (m && m.isMaterial && !PHM.table.has(m)) PHM.table.set(m, 'X.' + k); }); }      // faisceau du 6 axes (extras.js)
async function phmEquiper() {
  phmCompl();
  const neuve = m => m && m.isMeshStandardMaterial && !PHM.faits.has(m) && phmNom(m), lots = [], reste = new Map();
  // Par ordre d'utilité : l'inspecteur s'il est ouvert, le robot affiché (ce qu'on en voit d'abord), l'inspecteur fermé, les autres robots, puis leurs matières de l'écorché en coupe
  // et du projecteur des leçons
  ROBOTS.filter(R => R.construit !== false && R.g3).sort((a, b) => (b === cur) - (a === cur)).forEach(R => { if (R === cur) lots.push([phmNeuves(R.g3, true), T.scene, T.camera]); lots.push([phmNeuves(R.g3), T.scene, T.camera]);
    (R.parts || []).forEach(p => [p.m1, p.c0].forEach(m => { if (neuve(m)) reste.set(m, p.o); })); if (R.kit && R.kit.coupe) R.kit.coupe.extra.forEach(e => { if (neuve(e.c0)) reste.set(e.c0, e.o); }); });
  if (INSP.root) { const I = phmNeuves(INSP.root); INSP.vars.forEach(L => Object.values(L).forEach(m => { if (!I.has(m) && neuve(m)) I.set(m, PHM_TEMOIN); })); lots.splice(INSP.on ? 0 : 1, 0, [I, INSP.scene, INSP.camera]); }
  lots.push([reste, T.scene, T.camera]); for (const l of lots) await phmLot(...l);
}
// Un lot de matières : doubles équipés, compilés pendant que l'ancien rendu reste affiché, puis l'échange
async function phmLot(L, scene, camera) {
  const D = []; L.forEach((o, m) => { if (PHM.faits.has(m)) return; const u = m.userData; m.userData = {}; const d = m.clone(); m.userData = u; d.userData = Object.assign({}, u); d.onBeforeCompile = m.onBeforeCompile; const k = m.customProgramCacheKey(); d.customProgramCacheKey = () => k; if (m.clippingPlanes) d.clippingPlanes = m.clippingPlanes; if (phmPoser(d, phmNom(m))) D.push([m, d, o]); });
  if (!D.length) return; await Promise.all([...PHM.lu.values()].map(p => p.catch(() => {})));
  await chauffeTextures(D.map(d => d[1]));      // une par une : la passe à blanc enverrait d'un coup celles des robots pas encore affichés
  // Huit matières à la fois, deux paquets en route au plus : lancés tous ensemble, ces longs nuanceurs occupent le pilote et l'atelier affiché se fige
  const t0 = performance.now(), passe = (P, k) => chauffeMats(new THREE.Group(), P.map(d => [d[k], d[2]]));
  for (let i = 0, av; i < D.length; i += 8) { const p = chauffer(scene, camera, () => passe(D.slice(i, i + 8), 1), undefined, true); await av; av = p; if (i + 8 >= D.length) await p; }
  if (chauffeOk()) await chauffeFin(new Set(CHAUFFE.volP), 60000); PHM.bilan.push({ mats: D.length, ms: Math.round(performance.now() - t0) });
  // L'échange, huit à la fois aussi : une passe à blanc refait aussitôt chacune (son programme existe déjà) ; toutes d'un coup, l'image suivante se figerait
  for (let i = 0; i < D.length; i += 8) { const P = D.slice(i, i + 8); P.forEach(([m, d]) => { PHM.doubles.push(d); if (phmPoser(m, d.userData.phm)) m.needsUpdate = true; });
    if (chauffeOk()) chauffePasse(scene, camera, passe(P, 0)); await new Promise(f => setTimeout(f, 16)); }
  await phmNettes(D.map(d => d[0]));
}
const PHM_TEMOIN = { geometry: null, castShadow: false, receiveShadow: false };
// À chaque image (frame, 14_demarrage.js) : mise en route quand la page est au calme, matières et pièces nouvelles, réglage de la qualité
function phmTic(now) {
  if (!PHM.on) { if (!PHM.etat && CHAUFFE.vue && window.atelierCalme && phmVeut()) phmDemarrer(); return; }
  const k = phmVeut() ? 1 : 0; if (PHM.U.phK.value !== k) { PHM.U.phK.value = k; GRAIN_K.value = 1 - k; REPOS.t = now; }
  if (!k || now - PHM.tScan < 400) return; PHM.tScan = now;
  if (DON.batis !== PHM.nb) { PHM.nb = DON.batis; phmPieces(); }
  const rac = INSP.on ? INSP.root : cur.g3; if (!rac) return;
  if (INSP.on) phmPieces();
  if (!PHM.equipe) { phmCompl(); const V = phmNeuves(rac); if (V.size) { PHM.equipe = true; phmEquiper().catch(e => console.warn('Matières photo :', e)).finally(() => { PHM.equipe = false; }); } }
  const t1 = performance.now(); let suite = false;      // copier les sommets d'un robot entier prend plus d'une image : six millisecondes, puis la suite à l'image suivante
  const voir = o => { if (suite || !o.isMesh || !o.material || o.isSprite || !PHM.faits.has(Array.isArray(o.material) ? o.material[0] : o.material)) return; if (performance.now() - t1 > 6) suite = true; else phmMaille(o); }; rac.traverse(voir);
  if (typeof LOTS !== 'undefined') { LOT_ATT.add('phR'); LOTS.ens.forEach(E => { if (E.g.visible) E.g.children.forEach(voir); }); }      // pièces fondues en lots (09_lots.js) : le lot est rangé à part et a ses propres repères
  if (suite) PHM.tScan = 0; if (suite !== !!PHM.suite) { PHM.suite = suite; PHM.travail += suite ? 1 : -1; }
}
// Interface du moteur de lumière photo (src/photo/) : fiches, cartes, repères et nuanceur, hors de three.js
Object.assign(PHM, { veut: phmVeut, GLSL: PHM_GLSL, uniforms: { phCartes: PHM.U.phCartes, phTab: PHM.U.phTab },
  id: m => { const n = phmNom(m); return n ? phmId(n) : 0; }, reperes: (g, o = {}) => phmReperes(g, o),
  charger: () => PHM.p || (PHM.etat ? Promise.resolve() : PHM.p = phmDemarrer()).then(() => Promise.all(PHM.lu.values())) });
Object.defineProperty(PHM, 'pret', { get: () => PHM.etat === 2 && !PHM.travail });

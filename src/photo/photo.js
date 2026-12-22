// ---------- Image photographique, 5 / 5 : la prise de vue ----------
// Dès que la caméra et le robot s'arrêtent, l'image temps réel est remplacée en fondu par une image calculée rayon par rayon (sources étendues, ombres douces, reflets d'une
// pièce dans l'autre), affinée jusqu'à être nette ; au premier mouvement, l'image temps réel revient dans la même image. Rien à régler : ni bouton, ni panneau.
// Réservé aux machines fortes (classe « forte » en mode Auto, ou qualité « ultra ») : ailleurs, aucun programme n'est compilé, aucune mémoire prise, aucun calcul fait.
// ?photo=0 : jamais ; ?photo=1 : toujours (tests) ; window.photoPret : vrai quand l'image affichée est terminée (captures) ; PHOTO.bilan : temps et mémoire de la dernière.
const PHOTO = { u: new URLSearchParams(location.search).get('photo'), ok: null, attente: 280, lieu: null, signe: 0, cam: null, t0: 0, marche: false, muet: 0, vue: false, fige: false, gen: null, arbres: new Map(), bandes: null, cartes: null, mats: null, tailles: null, fences: [], fenceT: [], req: [], f: null, ms: 0, bilan: {}, fondu: 0,
  budget: 15, seuil: 0.05, rebonds: 6, tw: 640, th: 360, tours: [4, 16, 32, 64, 112, 160], detail: 1, force: 2.5, fin: 0.5, nu: false, erreur: null };
window.photoPret = false;
const PHOTO_F = 24;                                                         // hauteur du capteur (mm) : plein format 24 × 36
// Plateau : sources rectangulaires, placées par rapport au sujet (rayon 1) et à l'appareil (azimut 0 : derrière lui), comme un photographe tourne autour d'un plateau tournant.
// d : direction, k : distance, t : demi-côtés, L : luminance, c : teinte
const PHOTO_PLATEAU = {
  sources: [
    { nom: 'boite', d: [-0.82, -0.24, 0.6], k: 3.0, t: [0.72, 0.52], L: 44, c: [1, 0.98, 0.955], grille: 26 },          // principale : boîte à lumière à gauche, en haut ; de côté, elle modèle les volumes et les flancs tournés vers l'appareil restent colorés. Grille : ni la table au loin ni le fond ne la reçoivent
    { nom: 'plafond', d: [0.12, 0.45, 0.9], k: 3.1, t: [1.3, 0.4], L: 1.9, c: [0.97, 0.985, 1] },            // rampe au-dessus, un peu en arrière : dessine les dessus
    { nom: 'contre', d: [0.9, 0.5, 0.42], k: 3.2, t: [0.25, 0.9], L: 11, c: [0.95, 0.975, 1], grille: 15 },              // contre-jour : bande verticale à droite, un peu en arrière ; liseré des arêtes. Sa grille en coupe le reflet sur la table
    { nom: 'fond', d: [0, 0.80, 0.62], k: 3.9, t: [1.6, 0.3], L: 15, c: [1, 0.99, 0.97], vise: [0, 7.2, 0.6] },      // rampe tournée vers le fond : un halo derrière le sujet
    { nom: 'debouchage', d: [0.93, -0.3, 0.32], k: 3.6, t: [0.7, 0.9], L: 0.9, c: [0.95, 0.975, 1] },        // débouchage : panneau blanc à droite : relève les ombres
    { nom: 'reflecteur', d: [0.22, -1, 0.42], k: 3.6, t: [1.5, 0.9], L: 2.0, c: [1, 0.99, 0.975] },          // carton blanc derrière l'appareil : ce que voient les faces de métal tournées vers lui (tôles, sections de coupe)
  ],
  ciel: [[-1, 0.02], [-0.2, 0.025], [0, 0.03], [0.25, 0.05], [0.7, 0.085], [1, 0.1]], cielC: [0.975, 0.99, 1.0],   // [sin(hauteur), luminance] : murs clairs du studio, dans la pénombre
  // table : granit (réflectance moyenne, rugosité du rodage) ; mur : papier du fond ; fond : sans plateau (robot entier vu par-dessous)
  clair: { table: [0.06, 0.061, 0.063], r: 0.35, mur: [0.5, 0.495, 0.485], fond: [0.33, 0.33, 0.325], expo: 1.16 }, sombre: { table: [0.034, 0.035, 0.038], r: 0.36, mur: [0.05, 0.052, 0.058], fond: [0.03, 0.031, 0.035], expo: 1.25 },
  ouverture: 22, flou: 1.1, vign: 0.22, paroi: 3,
  // Marbres de contrôle, en mm : longueur, largeur, épaisseur. Formats voisins de ceux de Mitutoyo (série 517, granit noir), épaisseurs DÉDUIT. Le plus petit qui dépasse assez du sujet est sorti de l'armoire
  dalles: [[300, 200, 65], [450, 300, 75], [750, 600, 100], [1500, 1000, 150], [2400, 1200, 200]],
};

// Photo permise ? Une seule fois par réglage de qualité (le cas général, « non », ne coûte qu'une comparaison)
function photoVeut() {
  const q = T.quality; if (PHOTO.q === q) return PHOTO.ok; PHOTO.q = q; if (PHOTO.u === '0' || PHOTO.erreur || !T.ok || !T.machine) return PHOTO.ok = false;
  if (PHOTO.u !== '1' && !(q === 'ultra' || q === 'auto' && T.machine.classe === 'forte')) { photoArret(); photoLiberer(); return PHOTO.ok = false; }      // une séance en cours lirait des textures déjà rendues
  const gl = T.renderer.getContext(); if (!(typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) || !gl.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend') || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 16 || typeof Worker === 'undefined' || typeof T.renderer.resetState !== 'function') return PHOTO.ok = false;
  gl.getExtension('OES_texture_float_linear'); PHG.gl = gl; PHG.para = gl.getExtension('KHR_parallel_shader_compile'); PHG.chrono = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!PHOTO.ecoute) { PHOTO.ecoute = true; T.renderer.domElement.addEventListener('webglcontextlost', () => { PHG.tex.clear(); PHC.clear(); PHG.prog = {}; PHG.vao = PHG.fbo = null; PHOTO.gen = null; photoOublier(); PHOTO.erreur = 'contexte perdu'; PHOTO.q = null; photoArret(); }); }
  return PHOTO.ok = true;
}

// ----- Appelée à chaque image par la boucle de l'atelier et de l'inspecteur : vrai si l'image temps réel n'est pas à redessiner -----
// rendre : dessine l'image temps réel (elle sert de départ au fondu)
const _phF = new Float32Array(16), _phI = new Int32Array(_phF.buffer), _phV = new THREE.Vector2();
// Définition de la photo : celle de l'écran, quel que soit le palier du régulateur de qualité ; sur un petit écran, jusqu'à deux pixels calculés par pixel (8,3 millions en tout)
function photoRatio() { T.renderer.getSize(_phV); const d = window.devicePixelRatio || 1; return Math.min(Math.max(d, Math.min(2, Math.sqrt(8.3e6 / Math.max(1, _phV.x * _phV.y)))), T.caps.maxTex / Math.max(_phV.x, _phV.y)); }
function photoTient(lieu, now, rendre) {
  if (!photoVeut()) return false;
  PHOTO.muet = 0;
  const P = PHOTO, cam = lieu === 'insp' ? INSP.camera : T.camera, occupe = lieu === 'insp' ? !!(PHYS.on || INSP.anim || INSP.an || INSP.exTo || INSP.peelTo || INSP.cam) : !!(playing || T.busy || (T.cam && T.cam.on) || T.op || schema || T.fovTo !== undefined && Math.abs(cam.fov - T.fovTo) > 0.02);
  let bouge = occupe || P.lieu !== lieu || !P.cam;
  if (!bouge) { const c = P.cam, p = cam.position, q = cam.quaternion, e = c.eps; bouge = Math.abs(p.x - c.p.x) + Math.abs(p.y - c.p.y) + Math.abs(p.z - c.p.z) > e || Math.abs(q.x - c.q.x) + Math.abs(q.y - c.q.y) + Math.abs(q.z - c.q.z) + Math.abs(q.w - c.q.w) > 3e-5 || Math.abs(cam.fov - c.f) > 1e-3; }
  if (!occupe) { const s = photoSigne(lieu); if (s !== P.signe) { P.signe = s; bouge = true; } }
  if (bouge) { const doux = P.lieu === lieu && !(lieu === 'insp' && PHYS.on); P.lieu = lieu; const c = lieu === 'insp' ? INSP.controls.target : T.controls.target; P.cam = { p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov, eps: 2e-5 * cam.position.distanceTo(c) }; P.t0 = now; photoArret(doux); if (P.sortie) photoSortie(); return false; }
  if (P.sortie) photoSortie(); if (now - P.t0 < P.attente || document.hidden || T.perdu) return false;
  if (!P.marche && now - P.t0 < 15000 && (window.atelierCalme === false || typeof PHM !== 'undefined' && PHM.veut && PHM.veut() && !PHM.pret)) return false;      // modèles ou états de surface encore en chemin : la photo les attend
  if (T.reg) T.reg.ign = Math.max(T.reg.ign, 4);                            // le calcul occupe la carte graphique : le régulateur de qualité ne juge pas ces images
  if (!P.marche) { P.marche = true; P.rendre = rendre; P.fige = false; P.bilan = { debut: now }; try { P.gen = photoSeance(lieu, cam); } catch (e) { photoEchec(e); return false; } requestAnimationFrame(photoTic); }
  P.rendre = rendre; if (!P.fige) { P.fige = true; return false; }          // une dernière image temps réel, puis elle reste à l'écran : toute la carte graphique au calcul
  if (P.vue && !P.enFondu) { const r = photoRepereSigne(lieu); if (r !== P.repS) { P.repS = r; photoRetouche(); } }      // pièce survolée, repère affiché : redessinés par-dessus la photo
  return true;
}
// Empreinte de la scène : places, visibilité, opacité, coupe, taille de l'image, thème. Tout changement relance la photo.
function photoSigne(lieu) {
  let h = 17; const mel = x => { _phF[0] = x; h = Math.imul(h ^ _phI[0], 16777619); }, pm = (lieu === 'insp' ? INSP.camera : T.camera).projectionMatrix.elements; T.renderer.getSize(_phV); mel(_phV.x); mel(_phV.y); mel(window.devicePixelRatio); for (const i of [0, 5, 8, 9]) mel(pm[i]); mel(theme === 'dark' ? 1 : 2);
  const mat = o => { const e = o.matrixWorld.elements; for (let i = 0; i < 15; i++) _phF[i] = e[i]; for (let i = 0; i < 15; i++) h = Math.imul(h ^ _phI[i], 16777619); };
  (lieu === 'insp' ? INSP.scene : T.scene).updateMatrixWorld();             // l'image temps réel étant suspendue, three.js ne le fait plus
  if (lieu === 'insp') {
    const c = INSP.U.cutP.value; if (INSP.cut) { mel(c.x); mel(c.y); mel(c.z); mel(c.w); }
    INSP.units.forEach((u, i) => { const op = inspLayerOp(u.layer); u.meshes.forEach(m => { if (!m.visible) return; mel(i); const k = m.material.userData.kind; mel(k === 'S' || k === 'H' ? op : m.material.opacity); mat(m); }); });
    return h;
  }
  const lots = typeof LOTS !== 'undefined' ? LOTS.g : null, v = o => { if (!o.visible || o === lots) return; if (o.isMesh && o.material && !Array.isArray(o.material) && photoPhysique(o.material, o)) { mel(o.id); mel(o.material.opacity); mat(o); } const L = o.children; for (let i = 0; i < L.length; i++) v(L[i]); };
  v(T.scene); return h;
}
// Retour au temps réel : l'image temps réel est redessinée tout de suite ; la photo s'efface par-dessus en un dixième de seconde (doux), pour que le décor ne saute pas
function photoSortie() {
  REPOS.tr = 0; queueMicrotask(() => {                                      // juste après le dessin de l'image temps réel, avant l'affichage
    const P = PHOTO, S = P.sortie, Z = P.tailles, gl = PHG.gl, k = S ? 0.72 * (1 - (performance.now() - S.t0) / 130) : 0; if (!S || P.marche) return;
    if (k <= 0 || !Z || T.perdu || document.hidden || gl.drawingBufferWidth !== Z.W || gl.drawingBufferHeight !== Z.H) { const r = T.renderer.getPixelRatio(); photoArret(); if (T.renderer.getPixelRatio() !== r) P.rendre(); return; }      // changer de définition efface l'image : elle est refaite
    phEtat(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, Z.R.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, Z.W, Z.H);
    phPasse('VUE', { ...P.uv, uFondu: k }, null, [0, 0, Z.W, Z.H]); phRendre();
  });
}
function photoArret(doux) { const P = PHOTO; if (doux && P.vue && P.uv && P.tailles && !CALM.matches) P.sortie = { t0: performance.now() }; else if (!doux) P.sortie = null;
  if (P.ratio && !P.sortie) { P.ratio = 0; if (T.renderer.getPixelRatio() !== pxRatio()) T.renderer.setPixelRatio(pxRatio()); REPOS.tr = 0; }      // l'image temps réel revient à sa définition, et se redessine tout de suite
  if (P.marche || P.vue) { P.marche = false; P.gen = null; P.vue = false; P.fige = false; P.f = null; P.enFondu = false; P.tt = 0; } if (window.photoPret) window.photoPret = false; }
function photoEchec(e) { console.warn('Image photographique abandonnée :', e && e.message || e); PHOTO.erreur = String(e && e.message || e); PHOTO.q = null; photoArret(); try { phRendre(); photoLiberer(); } catch (x) {} }
// Mémoire rendue : à la fermeture, au changement de qualité, ou quand la photo n'a plus servi depuis une minute
function photoOublier() { const P = PHOTO; P.arbres.clear(); P.bandes = P.cartes = P.mats = P.tailles = P.tuile = P.matsT = P.cielT = null; }
function photoLiberer() { if (!PHG.gl || !PHG.tex.size) { photoOublier(); return; } photoFilsFin(); [...PHG.tex].forEach(phLiberer); PHC.forEach(f => PHG.gl.deleteFramebuffer(f)); PHC.clear(); photoOublier(); }

// ----- Un pas de calcul par image de l'écran : autant de passes que le budget de temps le permet, jamais plus d'un pas en attente sur la carte graphique -----
function photoTic(now) {
  const P = PHOTO, gl = PHG.gl; if (!P.marche || !P.gen) return; requestAnimationFrame(photoTic);
  if (++P.muet > 45) { photoArret(); return; }                              // 45 images sans que la scène soit affichée (labo ouvert par-dessus) : le calcul s'arrête. En images, pas en temps : un accroc de la machine ne le relance pas
  if (document.hidden) return; const dt = now - (P.tt || now); P.tt = now; if (dt > 0) { if (dt < 60) P.ecran = P.ecran ? P.ecran + (dt - P.ecran) * 0.1 : dt; if (P.bilan.image && dt > (P.bilan.pire || 0)) P.bilan.pire = +dt.toFixed(1); P.bilan.image = (P.bilan.image || 0) + 1; if (dt > 30) P.bilan.lentes = (P.bilan.lentes || 0) + 1; }
  // mesures arrivées : coût d'une unité de travail
  while (P.req.length) { const r = P.req[0]; if (!gl.getQueryParameter(r.q, gl.QUERY_RESULT_AVAILABLE)) break; P.req.shift(); if (!gl.getParameter(PHG.chrono.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(r.q, gl.QUERY_RESULT) / 1e6; if (r.u > 0) { P.ms = P.ms ? P.ms + (ms / r.u - P.ms) * (ms / r.u > P.ms ? 0.6 : 0.25) : ms / r.u; } P.bilan.gpu = (P.bilan.gpu || 0) + ms; if (ms > (P.bilan.gpuMax || 0)) P.bilan.gpuMax = ms; } gl.deleteQuery(r.q); }
  while (P.fences.length) { const s = gl.clientWaitSync(P.fences[0], 0, 0); if (s === gl.TIMEOUT_EXPIRED) break; gl.deleteSync(P.fences.shift()); const a = performance.now() - P.fenceT.shift(); if (a > (P.bilan.attente || 0)) P.bilan.attente = Math.round(a); }
  if (P.fences.length > 1) return;                                          // la carte graphique n'a pas fini le pas d'avant-dernier : on la laisse souffler
  const t0 = performance.now(), but = Math.max(4.5, Math.min(P.budget, 0.88 * (P.ecran || 16.7)) - (P.f ? 1.5 : 0)); const tireFondu = !P.f; let u = 0, q = null, tire = false;
  try {
    if (PHG.chrono && P.req.length < 6) { q = gl.createQuery(); gl.beginQuery(PHG.chrono.TIME_ELAPSED_EXT, q); }
    for (;;) {
      const r = P.gen.next(); if (r.done) { P.gen = null; break; }
      const v = r.value; if (v === 0) break;                                // rien à faire avant l'image suivante (attente d'un fil, d'un programme)
      if (v > 0) { u += v; tire = true; } if (performance.now() - t0 > 7) break; if (v > 0 && u * (P.ms || 6) >= but * 0.92) break;
    }
    if (q) { gl.endQuery(PHG.chrono.TIME_ELAPSED_EXT); P.req.push({ q, u }); q = null; }
    if (P.f && !tireFondu) photoFonduPas();
    if (tire) { P.fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); P.fenceT.push(performance.now()); } phRendre(); gl.flush();
  } catch (e) { if (q) { try { gl.endQuery(PHG.chrono.TIME_ELAPSED_EXT); } catch (x) {} } photoEchec(e); }
}
const PHOTO_MAT = ['ECLAT', 'SUITE', 'POIDS', 'SOURCE', 'GUIDE'];      // la passe MATIERE, en cinq programmes (src/photo/nuanceurs.js)
const photoProgs = phm => ({ GEN1: PH_GEN(1), GEN2: PH_GEN(2), VERRE: PH_VERRE, TRACE: PH_TRACE, ...Object.fromEntries(PHOTO_MAT.map((k, i) => [k, PH_MATIERE(i, phm)])), OMBRE: PH_OMBRE, CUMUL: PH_CUMUL, MOYENNE: PH_MOYENNE, BILAN: PH_BILAN, LISSAGE: PH_LISSAGE, VUE: PH_VUE, COPIE: PH_COPIE });

// ----- La séance : préparation (étalée sur plusieurs images), puis calcul par tuiles. Chaque yield rend la main ; sa valeur est le travail demandé à la carte graphique -----
function* photoSeance(lieu, cam) {
  const P = PHOTO, gl = PHG.gl; P.cam3 = cam; P.lieuS = lieu; const t0 = performance.now(), etape = k => { P.bilan[k] = Math.round(performance.now() - t0); };
  if (!PHG.vao) { PHG.vao = gl.createVertexArray(); PHG.fbo = gl.createFramebuffer(); }
  const phm = photoPhm(), neuf = !PHG.prog.GEN1; if (neuf || PHG.phm !== phm) { const L = photoProgs(phm ? PHM.GLSL : null); for (const k in L) if (neuf || PHOTO_MAT.includes(k)) phProgramme(k, L[k]); PHG.phm = phm; yield -1; }      // d'un bloc (1 ms : le pilote compile à part) : une séance interrompue ici ne laisse pas de programmes dépareillés
  // --- modèle : les géométries qui n'ont pas encore leur arbre partent dans les fils de calcul
  if (!P.bandes) P.bandes = { N: new PhBande('u32', 64, 'N'), T: new PhBande('f32', 128, 'T'), A: new PhBande('u32', 96, 'A'), I: new PhBande('f32', 8, 'I') }, P.bandes.N.n = 3 * 8192;
  if (!P.cartes) P.cartes = new PhCartes();
  const L = photoPieces(lieu), B = P.bandes; if (!L.length) { return; }
  const besoin = new Map(); L.forEach(e => { e.g = e.o.geometry; e.k = photoCle(e.g); if (!P.arbres.has(e.k)) besoin.set(e.k, e.g); });
  if (B.T.n > 3 * 3.6e6 && besoin.size) { P.arbres.clear(); Object.values(B).forEach(b => { b.n = 0; }); B.N.n = 3 * 8192; L.forEach(e => besoin.set(e.k, e.g)); }      // plein : on repart de ce qui est à l'écran
  let recus = []; const enCours = new Set(); let t = performance.now();
  for (const [k, g] of besoin) {
    const x = photoEntree(g); enCours.add(k); if (!x.J.n) { P.arbres.set(k, { vide: true }); enCours.delete(k); continue; }
    photoArbreDemande(x.J, x.gros, x.copies).then(r => recus.push([k, r]), e => { P.arbres.set(k, { vide: true }); enCours.delete(k); });
    if (performance.now() - t > 6) { yield 0; t = performance.now(); }
  }
  phEnvoi();
  while (enCours.size || recus.length) {
    if (!recus.length) { yield 0; phEnvoi(); continue; }
    let o = 0; t = performance.now();
    while (recus.length && o < 9e6 && performance.now() - t < 7) { const [k, r] = recus.shift(); enCours.delete(k); if (!r.nt) { P.arbres.set(k, { vide: true }); continue; } P.arbres.set(k, { n: B.N.ajouter(r.N) / 3, t: B.T.ajouter(r.T) / 3, a: B.A.ajouter(r.A), uv: r.uv, b: r.boite, nt: r.nt }); o += r.N.byteLength + r.T.byteLength + r.A.byteLength; }
    yield 0; phEnvoi();
  }
  etape('arbres');
  // --- programmes prêts ?
  for (;;) { let n = 0; for (const k in PHG.prog) if (!phPret(PHG.prog[k])) n++; if (!n) break; yield 0; }
  etape('programmes');
  // --- matières, cartes
  const mats = new Map(), lignes = [], C = P.cartes; L.forEach(e => { if (!mats.has(e.m)) { mats.set(e.m, mats.size); lignes.push(e.m); } });
  lignes.forEach(m => C.rang(m, GLB_US.get(m))); C.classer();
  const TM = new Float32Array(4 * 64 * (32 + lignes.length)); if (!P.dfg) P.dfg = photoDfg(); for (let j = 0; j < 32; j++) TM.set(P.dfg.subarray(4 * 32 * j, 4 * 32 * (j + 1)), 4 * 64 * j);
  lignes.forEach((m, i) => photoLigne(m, TM, 4 * 64 * (32 + i), (a, b) => C.rang(a, b)));
  if (!P.matsT || P.matsT.h < 32 + lignes.length) { phLiberer(P.matsT); P.matsT = phTexture('f32', 64, 32 + Math.ceil(lignes.length * 1.3)); } phEnvoi(); phEcrire(P.matsT, 0, 0, 64, 32 + lignes.length, TM);
  C.allouer(); phRendre(); while (C.copier()) yield 0.4;
  etape('cartes');
  // --- pièces : une boîte et une matrice par exemplaire, et leur arbre
  const X = [], mw = new THREE.Matrix4(), mi = new THREE.Matrix4(); const sujet = new THREE.Box3();
  L.forEach(e => { const a = P.arbres.get(e.k); if (!a || a.vide) return; const n = e.o.isInstancedMesh ? e.o.count : 1; for (let k = 0; k < n; k++) { mw.copy(e.o.matrixWorld); if (e.o.isInstancedMesh) { e.o.getMatrixAt(k, mi); mw.multiply(mi); } X.push({ e, a, M: mw.elements.slice() }); } });
  const nX = Math.min(X.length, 8000), bo = new Float32Array(6 * nX);
  for (let i = 0; i < nX; i++) { const { a, M } = X[i], b = a.b; for (let r = 0; r < 3; r++) { let l = M[12 + r], h = l; for (let c = 0; c < 3; c++) { const k = M[4 * c + r], u = k * b[c], v = k * b[c + 3]; l += Math.min(u, v); h += Math.max(u, v); } const m = 1e-5 + 5e-7 * Math.max(Math.abs(l), Math.abs(h)); bo[6 * i + r] = l - m; bo[6 * i + 3 + r] = h + m; } }
  const ar = photoArbre(bo, nX, 1), TI = new Float32Array(32 * nX), v0 = new THREE.Vector3();
  for (let j = 0; j < nX; j++) {
    const i = ar.ordre[j], { e, a, M } = X[i], I = mi.fromArray(M).invert().elements, w = 32 * j, decal = /^decal\|/.test(e.m.name || '') || !!(e.m.map && e.m.transparent), ajoure = !!e.m.map && (e.m.transparent || e.m.alphaTest > 0), dm = mw.fromArray(M).determinant() < 0;
    if (e.voile > 0.5 && !e.decor) { sujet.expandByPoint(v0.set(bo[6 * i], bo[6 * i + 1], bo[6 * i + 2])); sujet.expandByPoint(v0.set(bo[6 * i + 3], bo[6 * i + 4], bo[6 * i + 5])); }
    TI.set([I[0], I[4], I[8], I[12], I[1], I[5], I[9], I[13], I[2], I[6], I[10], I[14], a.n, a.t, mats.get(e.m), (dm ? 1 : 0) | (decal ? 32 : 0) | (ajoure ? 64 : 0), a.uv[0], a.uv[1], a.uv[2], a.uv[3],
      e.voile, e.plan, decal ? 0.06 : 0.0008 * (1 + (photoHache(e.o.id) & 15)), e.creux, e.unite, 0, 0, 0, 0, 0, 0, 0], w);
  }
  if (sujet.isEmpty()) for (let i = 0; i < nX; i++) { sujet.expandByPoint(v0.set(bo[6 * i], bo[6 * i + 1], bo[6 * i + 2])); sujet.expandByPoint(v0.set(bo[6 * i + 3], bo[6 * i + 4], bo[6 * i + 5])); }
  phEnvoi(); B.N.poser(0, ar.N); B.I.n = 0; B.I.poser(0, TI); P.pieces = nX; P.sujet = sujet;
  yield -1;
  // --- lumière, plan de travail, optique
  const S = lieu === 'insp' ? photoPlateau(cam, sujet, X.slice(0, nX), bo) : photoAtelier(cam, sujet), verre = X.some(x => x.e.voile < 0.999); if (S.attente) { while (!S.attente.fait) yield 0; S.pret(); }
  if (S.ciel !== P.cielSrc) { phLiberer(P.cielT); P.cielT = phTexture('f32', S.ciel.w, S.ciel.h); phEnvoi(); phEcrire(P.cielT, 0, 0, S.ciel.w, S.ciel.h, S.ciel.D); P.cielSrc = S.ciel; }
  photoViser(cam, L, S, lieu === 'insp' ? sujet : new THREE.Box3().setFromObject(cur.body && cur.body.root || T.scene));
  etape('scene'); yield -1;
  // --- textures de l'image et de la tuile
  const def = photoRatio(), W = Math.floor(_phV.x * def), H = Math.floor(_phV.y * def), tw = Math.min(P.tw, W), th = Math.min(P.th, H);
  if (!P.tailles || P.tailles.W !== W || P.tailles.H !== H) {
    if (P.tailles) Object.values(P.tailles).forEach(x => x && x.t && phLiberer(x)); PHC.forEach(f => gl.deleteFramebuffer(f)); PHC.clear(); const Z = P.tailles = { W, H };
    ['S', 'Sb', 'G', 'N'].forEach(k => { Z[k] = phTexture('f32', W, H); }); ['A', 'A2', 'M', 'M2', 'V1', 'V2'].forEach(k => { Z[k] = phTexture('f16', W, H); }); Z.R = phTexture('u8', W, H);
    Z.cS = [Z.S, Z.G, Z.A]; Z.cSb = [Z.Sb]; Z.cM = [Z.M, Z.N, Z.A2]; Z.cM2 = [Z.M2]; Z.cMs = [Z.M]; Z.cV1 = [Z.V1]; Z.cV2 = [Z.V2]; yield 0;      // rendre la main une fois la liste complète : une séance interrompue ici en laissait une à trous, et la suivante échouait
  }
  if (!P.tuile) { const Z = P.tuile = {}; ['P0', 'P1', 'PV', 'Q0', 'Q1', 'H', 'S', 'E', 'G', 'A', 'O', 'L'].forEach(k => { Z[k] = phTexture(k === 'L' ? 'f32' : 'u32', P.tw, P.th); Z['c' + k] = [Z[k]]; }); }      // P, Q : chemins (avant, après), PV : après la première paroi transparente ; H : surface touchée ; S : source visée ; E, G : lumière reçue (G : premier rebond, avec les guides du lissage), A : guides de la matière ; O : toujours vide ; L : somme
  const Z = P.tailles, Q = P.tuile; phEtat(); gl.clearColor(0, 0, 0, 0); [Z.cS, Z.cSb].forEach(c => { gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(c)); gl.clear(gl.COLOR_BUFFER_BIT); });
  // --- uniformes communs
  cam.updateMatrixWorld(); const plans = new Float32Array(40); (L.plans || [INSP.plane]).forEach((p, i) => plans.set([p.normal.x, p.normal.y, p.normal.z, p.constant], 4 * i));
  const nL = S.sources.length, Lc = new Float32Array(32), Lu = new Float32Array(24), Lv = new Float32Array(24), Le = new Float32Array(24);
  S.sources.forEach((s, i) => { Lc.set([...s.c, s.grille || 0], 4 * i); Lu.set(s.u, 3 * i); Lv.set(s.v, 3 * i); Le.set(s.L, 3 * i); });
  const com = { uNoeuds: B.N.T, uTris: B.T.T, uAttrs: B.A.T, uInst: B.I.T, uMats: P.matsT, uCiel: P.cielT, uCartes: C.T, uTeintes: C.Tt, uTeintesG: C.Tg || C.Tt, uCartesT: C.T.w, uTeintesT: C.Tt.w, uPlans: plans, uSol: S.sol, uSolC: S.solC || [0, 0, 0, 1], uSolR: S.solR, uMurC: S.murC || [0, 0, 0, 1], uDalle: S.dalle || [0, 0, 1, 1], uDalleZ: S.dalleZ || [0, 1, 0, 0], uRep: S.rep || [1, 0, 0, 0, 1, 0, 0, 0, 1], uOeil: cam.position.toArray(), uParoi: P.nu ? 0 : PHOTO_PLATEAU.paroi, uFond: S.fond, uFondMode: S.photo ? 1 : 0, uDome: S.dome || [0, 0, 0, 1], uPhoto: S.photo ? photoTexture(S.photo) : P.matsT, uPhotoK: S.photoK || [0, 1, 0, 0], uPlafI: S.plafI, uVerre: verre ? 1 : 0, uSolE: S.solE || [0, 0, 0],
    uCielT: [S.ciel.w, S.ciel.hc], uCielP: S.cielP, uNbL: nL, uLc: Lc, uLu: Lu, uLv: Lv, uLe: Le, uPix: S.pix / H, uDetail: P.nu ? 0 : P.detail, uFin: P.fin, uRegul: P.nu ? 0 : 0.35 };
  if (phm) for (const k of ['phCartes', 'phTab']) { const x = PHM.uniforms[k].value; if (k === 'phTab') T.renderer.initTexture(x); com[k] = { t: T.renderer.properties.get(x).__webglTexture, cible: k === 'phTab' ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY }; }
  const inv = cam.projectionMatrixInverse.elements, mc = cam.matrixWorld.elements, tuiles = []; for (let y = 0; y < H; y += P.th) for (let x = 0; x < W; x += P.tw) tuiles.push({ x, y, w: Math.min(P.tw, W - x), h: Math.min(P.th, H - y), n: 0 });
  { const cx = W / 2, cy = H / 2, d = t => Math.hypot(t.x + t.w / 2 - cx, t.y + t.h / 2 - cy); tuiles.sort((a, b) => d(a) - d(b)); }      // le centre d'abord
  etape('pret'); P.bilan.calcul = performance.now(); P.S = S; P.com = com;
  // --- calcul : des tours de plus en plus longs, une image lissée affichée à la fin de chacun
  const R = P.rebonds; let faits = 0;
  for (let tour = 0; tour < P.tours.length; tour++) {
    const but = P.tours[tour], pas = tour === 0 ? 1 : 2; let actives = tuiles.filter(t => !t.net); if (!actives.length) break;
    while ((actives = actives.filter(t => t.n < but)).length) for (const t of actives) for (let i = 0; i < pas; i++) {
      const e = t.n, r = [0, 0, t.w, t.h], px = t.w * t.h / 518400, dec = [t.x, t.y]; phEtat();
      const ug = { uInvP: inv, uCam: mc, uTaille: [W, H], uDec: dec, uEch: e, uLent: S.lent, uCone: 0 }; phPasse('GEN1', ug, Q.cP0, r); phPasse('GEN2', ug, Q.cQ0, r); gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(Q.cL)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (let b = 0; b < R; b++) {
        const k = b & 1; com.uGraine = e * 32 + b; com.uEch = e; com.uRebond = b; com.uRebonds = R; com.uDec = dec; const guide = !b && e % 3 === 0;
        const E = b === 0 ? 'G' : 'E', fin = b + 1 === R; com.uP = Q['P' + k]; com.uQ = Q['Q' + k]; com.uH = null; if (!b && verre) { phPasse('VERRE', com, Q.cPV, r); com.uP = Q.PV; } phPasse('TRACE', com, Q.cH, r); yield px * (b === 0 ? 1 : b < 3 ? 1.2 : 0.6); phEtat();
        com.uH = Q.H; phPasse('ECLAT', com, Q['c' + E], r); if (guide) phPasse('GUIDE', com, Q.cA, r); if (!fin) { phPasse('SUITE', com, Q['cP' + (1 - k)], r); yield px * 0.35; phEtat(); phPasse('POIDS', com, Q['cQ' + (1 - k)], r); phPasse('SOURCE', com, Q.cS, r); yield px * 0.35; phEtat(); }
        com.uP = Q['P' + (1 - k)]; com.uQ = com.uH = null; com.uS = fin ? Q.O : Q.S; com.uE = Q[E]; phPasse('OMBRE', com, Q.cL, r, true); com.uS = com.uE = null; yield px * (b < 2 ? 0.8 : fin ? 0.1 : 0.4); phEtat();
      }
      const R2 = [t.x, t.y, t.w, t.h], pl = S.plafond * (e < 16 ? 1 : 2); const uc = { uL: Q.L, uG: Q.G, uA: Q.A, uDec: dec, uPlafond: pl, uGuide: e % 3 === 0 ? 1 : 0 }; phPasse('CUMUL', uc, Z.cS, R2, true); if (e & 1) phPasse('CUMUL', uc, Z.cSb, R2, true);
      t.n++; faits += px; yield px * 0.1;
    }
    P.bilan.echant = but; const fait = but;
    // image de ce tour : moyenne et variance, lissage de moins en moins fort, puis fondu
    while (P.f) yield 0;                                                    // fondu précédent encore en cours : il lit les images qu'on va remplacer
    const cible = P.vue && P.avant === 'V1' ? 'V2' : 'V1', bandes = []; for (let y = 0; y < H; y += 540) bandes.push([0, y, W, Math.min(540, H - y)]);
    for (const b of bandes) { phEtat(); phPasse('MOYENNE', { uS: Z.S, uSb: Z.Sb, uGm: Z.G, uAm: Z.A }, Z.cM, b); yield 0.6; }
    if (tour > 0 && !P.nu) {      // tuiles déjà nettes : lecture différée, sans attendre la carte graphique
      const nx = Math.ceil(W / P.tw) * 4, ny = Math.ceil(H / P.th) * 4; if (!Z.B) { Z.B = phTexture('f32', nx, ny); Z.cB = [Z.B]; } phEtat(); phPasse('BILAN', { uM: Z.M, uTuile: [P.tw, P.th], uExpo: S.expo }, Z.cB, [0, 0, nx, ny]);
      const tampon = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16 * nx * ny, gl.STREAM_READ); gl.readPixels(0, 0, nx, ny, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      yield 0; while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) yield 0; gl.deleteSync(f); const d = new Float32Array(4 * nx * ny); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(tampon);
      let mx = 0; tuiles.forEach(t => { let m = 0; const i = t.x / P.tw * 4, j = t.y / P.th * 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) m = Math.max(m, d[4 * ((j + y) * nx + i + x)]); t.err = m; t.net = m < P.seuil; mx = Math.max(mx, m); });
      (P.bilan.tours = P.bilan.tours || []).push([fait, Math.round(performance.now() - t0), tuiles.filter(t => t.net).length, +mx.toFixed(4)]);
    }
    let A = 'M', D = 'M2'; if (!P.nu && P.force) for (const [s, n] of fait < 112 ? [[1, 3], [3, 2], [8, 2]] : [[1, 4], [3, 3], [8, 3]]) { for (const b of bandes) { phEtat(); phPasse('LISSAGE', { uM: Z[A], uN: Z.N, uA: Z.A2, uPas: s, uRayon: n, uForce: P.force, uFlou: 1 / fait }, D === 'M' ? Z.cMs : Z.cM2, b); yield 2.5; } [A, D] = [D, A]; }      // pas entre deux lectures, rayon en lectures
    for (const b of bandes) { phEtat(); phPasse('COPIE', { uT: Z[A], uT2: Z[A], uK: [1 / W, 1 / H, 0, 0] }, Z['c' + cible], b); yield 0.3; }
    yield* photoFondu(cible, S, tour === 0 ? 420 : 260); if (tour === 0) etape('premiere');      // le tour suivant commence pendant le fondu
  }
  while (P.f) yield 0;
  etape('fini'); P.bilan.moyen = Math.round(faits / tuiles.reduce((a, t) => a + t.w * t.h / 518400, 0)); P.bilan.memoire = Math.round(phOctets() / 1e6); P.bilan.pieces = nX; P.bilan.triangles = Math.round(B.T.n / 3); P.bilan.ms = P.ms;
  window.photoPret = true;
}
const photoTexture = x => { T.renderer.initTexture(x); return T.renderer.properties.get(x).__webglTexture; };
const photoHache = x => { x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return x >>> 7; };
// Fondu de l'image à l'écran (temps réel la première fois, tour précédent ensuite) vers la nouvelle : un pas par image de l'écran (photoTic), pendant que le calcul continue
function* photoFondu(cle, S, duree) {
  const P = PHOTO, gl = PHG.gl, Z = P.tailles, plein = [0, 0, Z.W, Z.H];
  if (!P.vue) { phRendre(); const d = photoRatio(); if (T.renderer.getPixelRatio() !== d) T.renderer.setPixelRatio(d); P.ratio = d; P.rendre(); }      // l'écran passe à la définition de la photo dans la même image
  else { phEtat(); phPasse('VUE', P.uv, null, plein); photoReperes(); }                                  // le navigateur a rendu l'image précédente : elle est reposée avant d'être recopiée
  P.enFondu = true; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, Z.R.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, Z.W, Z.H);
  P.vue = true; P.avant = cle; P.uv = { uM: Z[cle], uAv: Z.R, uTaille: [Z.W, Z.H], uExpo: S.expo, uFondu: 0, uVign: S.vign, uN: Z.N, uInvP: P.cam3.projectionMatrixInverse.elements, uProj: P.cam3.projectionMatrix.elements }; P.f = { t0: performance.now(), duree }; photoFonduPas(); yield 0.5;
}
function photoFonduPas() { const P = PHOTO, Z = P.tailles, k = CALM.matches ? 1 : Math.min(1, (performance.now() - P.f.t0) / P.f.duree); phEtat(); P.uv.uFondu = k * k * (3 - 2 * k); phPasse('VUE', P.uv, null, [0, 0, Z.W, Z.H]); photoReperes(); P.enFondu = k < 1; if (k >= 1) P.f = null; }

function photoStudio() {      // ciel du plateau : dégradé vertical
  const D = PHOTO_PLATEAU; if (!PHOTO.cielStudio) { const w = 64, h = 64, r = new Float32Array(3 * w * h), S = D.ciel; for (let y = 0; y < h; y++) { const s = Math.cos(Math.PI * (y + 0.5) / h), k = Math.max(1, S.findIndex(e => e[0] >= s)), [a, la] = S[k - 1], [b, lb] = S[k], l = la + (lb - la) * (s - a) / (b - a); for (let x = 0; x < w; x++) for (let q = 0; q < 3; q++) r[3 * (y * w + x) + q] = l * D.cielC[q]; } PHOTO.cielStudio = photoCiel(w, h, r); }
  return PHOTO.cielStudio;
}
// Point d'appui : cote la plus basse du sujet le long de U, au sommet près (une boîte englobante de pièce inclinée descend trop bas : l'objet flotterait). X : exemplaires affichés, bo : leurs boîtes
function photoAppui(X, bo, U) {
  const L = X.map((x, i) => { let d = 0; for (let r = 0; r < 3; r++) d += U[r] * (U[r] > 0 ? bo[6 * i + r] : bo[6 * i + 3 + r]); return [d, x]; }).filter(e => e[1].e.voile > 0.02 && !e[1].e.decor).sort((a, b) => a[0] - b[0]); let bas = Infinity;
  for (const [d, x] of L) { if (d >= bas - 1e-3) break; const g = x.e.g, p = g.attributes.position, D = p.isInterleavedBufferAttribute, a = D ? p.data.array : p.array, s = D ? p.data.stride : p.itemSize, o = D ? p.offset : 0, M = x.M, ix = g.index && g.index.array, n = ix ? ix.length : p.count, e0 = Math.max(0, g.drawRange.start), e1 = Math.min(n, e0 + g.drawRange.count);
    const q = p.normalized ? { Int8Array: 1 / 127, Uint8Array: 1 / 255, Int16Array: 1 / 32767, Uint16Array: 1 / 65535 }[a.constructor.name] || 1 : 1, u = [0, 1, 2].map(c => q * (U[0] * M[4 * c] + U[1] * M[4 * c + 1] + U[2] * M[4 * c + 2])), w = U[0] * M[12] + U[1] * M[13] + U[2] * M[14];
    for (let i = e0; i < e1; i++) { const k = (ix ? ix[i] : i) * s + o, h = u[0] * a[k] + u[1] * a[k + 1] + u[2] * a[k + 2] + w; if (h < bas) bas = h; } }
  return bas;
}
// ----- Le plateau de l'inspecteur : sources, ciel, plan de travail, optique. L'objet est toujours posé. Composant vu par-dessous : on l'a couché sur la table, sur le côté opposé à
// l'appareil (ou retourné, vu d'aplomb), et tout le plateau tourne avec lui. Robot entier vu par-dessous : la table le cacherait, elle est retirée. Delta : suspendu, la table sous sa nacelle -----
function photoPlateau(cam, boite, X = [], bo = []) {
  const D = PHOTO_PLATEAU, th = theme === 'dark' ? D.sombre : D.clair, c = boite.getCenter(V3()), t3 = boite.getSize(V3()), R = Math.max(12, t3.length() / 2), v = cam.position.clone().sub(c), entier = !INSP.foc && !(INSP.ex > 0), pend = entier && INSP.R && INSP.R.id === 'delta';
  const bas = boite.isEmpty() ? 0 : X.length ? photoAppui(X, bo, [0, 0, 1]) : boite.min.z, dessous = cam.position.z < (pend ? DELTA_SITE.tableZ : bas) + 0.02 * R; let U = V3(0, 0, 1), ex = V3(1, 0, 0);
  if (dessous && INSP.foc) {
    const O = INSP.meca && INSP.meca.find(o => o.oi === INSP.foc.org), x = O && Math.hypot(O.z.x, O.z.y) > 0.3 ? V3(O.z.x, O.z.y, 0).normalize() : V3(1, 0, 0), y = V3(-x.y, x.x, 0), w = v.clone().normalize(), rond = /^(hd|rv|fha)/.test(INSP.foc.org.key) && !(O && Math.hypot(O.z.x, O.z.y) > 0.3);      // rond : posé sur sa tranche, face à l'appareil
    U = w.z < -0.9 ? V3(0, 0, -1) : rond ? V3(w.x, w.y, 0).normalize() : [x, y, x.clone().negate(), y.clone().negate()].sort((a, b) => b.dot(w) - a.dot(w))[0]; ex = V3(0, 0, 1); if (Math.abs(U.z) > 0.5) ex = V3(1, 0, 0);
  }
  // La table fait face à l'appareil, comme sur un plateau de prise de vue : on n'en voit qu'un bord, droit, derrière le sujet. Delta : la sienne, liée à son portique
  if (!pend) { const d = V3().setFromMatrixColumn(cam.matrixWorld, 0); d.addScaledVector(U, -d.dot(U)); if (d.length() > 0.3) ex = d.normalize(); }
  const ey = U.clone().cross(ex), B = [ex, ey, U], loc = p => B.map(e => e.dot(p)), mond = p => V3(0, 0, 0).addScaledVector(ex, p[0]).addScaledVector(ey, p[1]).addScaledVector(U, p[2]);
  const vl = loc(v), cl = loc(c), dm = B.map(e => (Math.abs(e.x) * t3.x + Math.abs(e.y) * t3.y + Math.abs(e.z) * t3.z) / 2), az = Math.atan2(vl[1], vl[0]) + Math.PI / 2, ca = Math.cos(az), sa = Math.sin(az), tourne = d => mond([d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca, d[2]]);
  const sources = D.sources.map(s => { const w = tourne(V3(...s.d).normalize().toArray()), p = c.clone().addScaledVector(w, s.k * R), n = s.vise ? c.clone().addScaledVector(tourne(s.vise), R).sub(p).normalize() : w.clone().negate(), u = U.clone().cross(n).normalize(), q = n.clone().cross(u);
    u.multiplyScalar(s.t[0] * R); q.multiplyScalar(s.t[1] * R); if (u.clone().cross(q).dot(n) < 0) u.negate(); const L = s.c.map(x => x * s.L), P = (0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2]) * s.t[0] * s.t[1] * 4 / (s.k * s.k); return { c: p.toArray(), u: u.toArray(), v: q.toArray(), L, P, grille: s.grille && !PHOTO.nu ? Math.cos(s.grille * Math.PI / 180) : 0 }; });
  const ciel = photoStudio(), pt = sources.reduce((a, s) => a + s.P, 0), cp = 0.3; sources.forEach(s => { s.p = (1 - cp) * s.P / pt; });
  // dessus de la table : robot entier, l'embase (z = 0) y est vissée, ses vis dedans ; Delta : sa table de travail ; sinon l'appui de l'objet
  const zt = pend ? DELTA_SITE.tableZ : (entier && !dessous && bas < 0 && bas > -40 ? 0 : U.z > 0.5 ? bas : X.length ? photoAppui(X, bo, U.toArray()) : cl[2] - dm[2]) - 0.02, long = dm[0] >= dm[1] ? 0 : 1, marge = (INSP.foc ? 0.9 : 0.45) * R;
  const G = D.dalles.find(g => g[0] / 2 >= dm[long] + marge && g[1] / 2 >= dm[1 - long] + marge) || (g => [g[0] * Math.ceil((dm[0] + dm[1] + 2 * marge) / g[0]), g[1] * Math.ceil((dm[0] + dm[1] + 2 * marge) / g[1]), g[2]])(D.dalles[D.dalles.length - 1]), sol = pend ? DELTA_SITE.floorZ : zt - 1.15 * G[2], k = Math.hypot(vl[0], vl[1]) || 1;
  // étendue de la table (hors Delta) : derrière le sujet, une fois son rayon ; devant et sur les côtés, au-delà du cadre
  const dist = cam.position.distanceTo(c), arriere = dm[1] + (INSP.foc ? 1.15 : 0.8) * R, avant = Math.max(k, dm[1]) + R, large = Math.max(dm[0] + R, 2.2 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * (dist + arriere));
  const plan = pend ? [0, 0, G[long] / 2, G[1 - long] / 2] : [cl[0], cl[1] + (arriere - avant) / 2, large, (arriere + avant) / 2];
  const pix = 2 * Math.tan(cam.fov * Math.PI / 360), f = PHOTO_F / pix, mp = Math.max(dist * 0.4, dist - 0.4 * R);      // mise au point sur l'avant du sujet
  // diaphragme : le plus ouvert qui garde le sujet net (flou de D.flou millièmes de la hauteur de l'image à 0,8 rayon derrière le plan de netteté), entre f/5,6 et f/22 ; le bord de la table, lui, s'adoucit
  const pupille = Math.min(f / 5.6, Math.max(f / D.ouverture, D.flou * 1e-3 * pix / (1 / mp - 1 / (mp + 0.8 * R)))) / 2;
  return { sources, ciel, cielP: cp, rep: [ex.x, ey.x, U.x, ex.y, ey.y, U.y, ex.z, ey.z, U.z], sol: [sol, dessous && !INSP.foc ? 0 : 1, 2.6 * R, Math.max(7.2 * R, pend ? G[0] / 2 + 3 * R : arriere + 5 * R)], solR: [cl[0], cl[1], -vl[0] / k, -vl[1] / k],
    dalle: plan, dalleZ: [zt, G[2], Math.max(1.5, 0.02 * G[2]), 4], solC: [...th.table, th.r], murC: [...th.mur, 0.9],
    fond: th.fond, expo: th.expo, vign: D.vign, lent: PHOTO.nu ? [0, mp] : [pupille, mp], ferme: f / D.ouverture / 2, pix, plafond: 60, plafI: 12 };
}
// Le Delta est pendu à son portique, sur le bord de la table : les quatre barres de DELTA_SITE.boxes et leur quincaillerie (src/postes/cellule.js), comme dans l'atelier
function photoPortique() {
  if (!PHOTO.portique) { const g = PHOTO.portique = new THREE.Group(); DELTA_SITE.boxes.forEach(b => g.add(pxBox(b[1] - b[0], b[3] - b[2], b[5] - b[4], pxm('alu'), (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2, 3))); pxPortique(o => { g.add(o); return o; }, (...L) => new THREE.Group().add(...L), DELTA_SITE.floorZ); }
  PHOTO.portique.updateMatrixWorld(true); return PHOTO.portique;
}
// Gros plan : la mise au point se fait sur la surface au centre de l'image, comme avec un appareil (une plaque visée de près sortait floue) ; un sujet vu en entier garde la sienne
function photoViser(cam, L, S, boite) {
  if (boite.isEmpty() || cam.position.distanceTo(boite.getCenter(V3())) * S.pix / 2 > 0.3 * boite.getSize(V3()).length()) return;
  const ray = new THREE.Raycaster(), P = L.plans || [INSP.plane];
  for (const [x, y] of [[0, 0], [0.06, 0], [-0.06, 0], [0, 0.1], [0, -0.1]]) {
    const H = []; ray.setFromCamera(new THREE.Vector2(x, y), cam); L.forEach(e => { if (e.voile <= 0.5) return; const n = H.length; e.o.raycast(ray, H); if (e.plan >= 0) for (let i = H.length; i-- > n;) if (P[e.plan].distanceToPoint(H[i].point) < 0) H.splice(i, 1); });
    if (H.length) { S.lent[1] = H.reduce((a, h) => Math.min(a, h.distance), Infinity); if (S.ferme && !PHOTO.nu) S.lent[0] = S.ferme; return; }
  }
}
// ----- L'atelier : la lumière de l'entrepôt (carte HDR du décor), une verrière large à la place du soleil ponctuel du temps réel, la photo au fond -----
function photoCielDecor() {
  const P = PHOTO; if (P.cielDecor) return P.cielDecor; const A = P.cielDecor = { fait: false }, J = decorHead(), E = J.env;
  (async () => {
    const raw = new Uint8Array(await new Response(new Blob([DECOR.ciel]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), n = E.w * E.h, w = Math.min(1024, E.w), h = w / 2, r = new Float32Array(3 * w * h);
    const lis = (x, y, q) => { const i = Math.min(E.h - 1, Math.max(0, y)) * E.w + ((x % E.w) + E.w) % E.w; return raw[q * n + i] * Math.pow(2, raw[3 * n + i] - 136); };      // RGBE (G. Ward)
    for (let y = 0; y < h; y++) { const t = Math.PI * (y + 0.5) / h, st = Math.sin(t), dz = Math.cos(t); for (let x = 0; x < w; x++) { const p = 2 * Math.PI * ((x + 0.5) / w - 0.5), dx = st * Math.cos(p), dy = st * Math.sin(p), X = (Math.atan2(dz, dx) / (2 * Math.PI) + 0.5) * E.w - 0.5, Y = (Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI + 0.5) * E.h - 0.5, i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j;
      for (let q = 0; q < 3; q++) r[3 * (y * w + x) + q] = (lis(i, j, q) * (1 - f) + lis(i + 1, j, q) * f) * (1 - g) + (lis(i, j + 1, q) * (1 - f) + lis(i + 1, j + 1, q) * f) * g; } }
    for (let i = 0; i < r.length; i++) r[i] *= PHOTO_ATELIER.ciel; A.ciel = photoCiel(w, h, r);
    A.solE = [0, 0, 0]; for (let y = 0; y < h / 2; y++) { const t = Math.PI * (y + 0.5) / h, k = Math.cos(t) * Math.sin(t) * 2 * Math.PI / (w * h); for (let x = 0; x < w; x++) for (let q = 0; q < 3; q++) A.solE[q] += k * r[3 * (y * w + x) + q]; }      // ce que renverrait un sol blanc sous ce ciel dégagé (éclairement / π)
  })().catch(e => { A.erreur = e; console.warn('Image photographique : ciel de l’entrepôt illisible, ciel de studio à la place', e); }).then(() => { A.fait = true; });
  return A;
}
function photoAtelier(cam, boite) {
  const D = PHOTO_ATELIER, nuit = theme === 'dark', reel = DECOR.ok && DECOR.photo && DECOR.fondTex, B = new THREE.Box3().setFromObject(cur.body && cur.body.root || T.scene), c = B.isEmpty() ? boite.getCenter(V3()) : B.getCenter(V3()), R = B.isEmpty() ? 500 : Math.max(200, B.getSize(V3()).length() / 2);
  const dl = T.key.position.clone().sub(T.key.target.position).normalize(), n = dl.clone().negate(), u = V3(0, 0, 1).cross(n).normalize(), v = n.clone().cross(u), k = D.dist, E = Math.PI * T.key.intensity * D.cle, A = 4 * D.taille[0] * D.taille[1], L = E * k * k / A;
  u.multiplyScalar(D.taille[0]); v.multiplyScalar(D.taille[1]); if (u.clone().cross(v).dot(n) < 0) u.negate();
  const src = { c: c.clone().addScaledVector(dl, k).toArray(), u: u.toArray(), v: v.toArray(), L: [L * T.key.color.r, L * T.key.color.g, L * T.key.color.b], p: 0.45 };
  const f = PHOTO_F / 2 / Math.tan(cam.fov * Math.PI / 360), dist = cam.position.distanceTo(c), mp = Math.max(dist * 0.4, dist - 0.4 * R), z = T.hall.position.z, bg = T.scene.background && T.scene.background.isColor ? T.scene.background : new THREE.Color(0.6, 0.6, 0.6);
  const S = { sources: [src], cielP: 0.55, sol: [z - 0.6, 0, 0, 0], solR: [0, 0, 3200, 7500], fond: [bg.r, bg.g, bg.b], expo: D.expo, vign: 0.25, lent: PHOTO.nu ? [0, mp] : [f / D.ouverture / 2, mp], pix: 2 * Math.tan(cam.fov * Math.PI / 360), plafond: 250, plafI: 16, ciel: null };
  if (reel) { const C = photoCielDecor(); S.attente = C; S.pret = () => { S.ciel = C.ciel || photoStudio(); S.solE = C.solE; }; const u = DECOR.uC.value; S.photo = DECOR.fondTex; S.dome = [u.x, u.y, u.z, DECOR.fond.rayon]; S.photoK = [DECOR.fond.lacet, DECOR.uK.value, D.expo, 0]; } else S.ciel = photoStudio();
  return S;
}
const PHOTO_ATELIER = { dist: 3600, taille: [620, 420], cle: 4.3, ciel: 0.52, expo: 0.72, ouverture: 11 };      // source principale : verrière de 1,24 × 0,84 m à 3,6 m, dans la direction du soleil du temps réel (ombres de 20° : douces au loin, nettes au contact)

// ----- Repères par-dessus la photo : traits, flèches, pastilles, trajectoires, pièce survolée ou choisie, dessinés par three.js avec la profondeur de la photo -----
const PHREP = { sc: null, sur: null, choix: null };
function photoReperesListe(lieu) {
  const L = [], ajout = (o, m) => { const p = Object.create(o); p.children = []; if (m) p.material = m; L.push(p); };
  if (lieu === 'insp') {
    INSP.units.forEach(u => u.meshes.forEach(o => { if (!o.visible || !o.material) return; const k = o.material.userData.kind; if (k === 'S' || k === 'H') ajout(o, k === 'S' ? PHREP.choix : PHREP.sur); }));
    INSP.scene.traverseVisible(o => { if ((o.isLine || o.isSprite) && o.material.visible !== false) ajout(o); });
    return L;
  }
  const v = o => { if (!o.visible) return; const m = o.material; if (m && !Array.isArray(m) && m.visible !== false && m !== T.blobMat && o !== DECOR.dome && !(DECOR.ctex && m.map === DECOR.ctex) && (o.isLine || o.isSprite || o.isMesh && !photoPhysique(m, o)) && !(m.transparent && m.opacity < 0.01)) ajout(o); for (const c of o.children) v(c); };
  v(T.scene); return L;
}
function photoReperes() {
  const P = PHOTO, R = T.renderer;
  if (!PHREP.sc) { const m = (c, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: o, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -400, clippingPlanes: [INSP.plane] }); PHREP.sc = new THREE.Scene(); PHREP.sc.autoUpdate = false; PHREP.choix = m(0xff6a10, 0.3); PHREP.sur = m(0xff8a3c, 0.16); }
  const L = photoReperesListe(P.lieuS); if (!L.length) return; PHREP.sc.children = L; PHREP.sc.fog = P.lieuS === 'insp' ? null : T.scene.fog;
  phRendre(); const a = R.autoClear; R.autoClear = false; try { R.render(PHREP.sc, P.cam3); } finally { R.autoClear = a; PHREP.sc.children = []; } phEtat();
}
// Empreinte de ces repères : visibles, places, teintes ; quand elle change, la photo est reposée et ils sont redessinés (rien n'est recalculé)
function photoRepereSigne(lieu) { let h = 7; const mel = x => { _phF[0] = x; h = Math.imul(h ^ _phI[0], 16777619); }; photoReperesListe(lieu).forEach(o => { mel(o.id); const m = o.material, e = o.matrixWorld.elements; if (m.opacity !== undefined) mel(m.opacity); if (m.color) mel(m.color.getHex()); for (const i of [0, 5, 10, 12, 13, 14]) mel(e[i]); if (o.geometry && o.geometry.drawRange.count < 1e9) mel(o.geometry.drawRange.count); }); return h; }
function photoRetouche() { const P = PHOTO, Z = P.tailles; if (!P.uv || !Z) return; phEtat(); phPasse('VUE', { ...P.uv, uFondu: 1 }, null, [0, 0, Z.W, Z.H]); photoReperes(); phRendre(); }

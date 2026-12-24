// Au repos, 30 images/s au lieu de 60 : la carte graphique (et les ventilateurs d'un portable) soufflent. « Au repos » = aucune action depuis 2 s,
// aucune trajectoire, aucun mouvement lissé ni course de pince (T.busy), aucun labo, et ni le robot ni la caméra n'ont bougé. Les animations d'ambiance sont réglées sur l'horloge : même vitesse.
// Rendu allégé (machine sans carte graphique : REPOS.leger, posé par applyQuality) : le repos vient après 0,7 s et l'image n'y est refaite que deux fois par seconde
// (REPOS.img, aRendre), autant dire seulement quand quelque chose change ; la boucle, elle, garde ses 30 passages par seconde (manette, mouvements enchaînés).
// Le pointeur qui survole l'interface sans bouton enfoncé ne réveille pas la scène.
// REPOS.r : au repos à cette image ; REPOS.tm : dernier instant où le robot ou la caméra ont bougé (le régulateur de qualité remonte d'un palier quand rien ne bouge).
const REPOS = { t: 0, i: false, id: '', n: 0, q: new Float64Array(8), c: new Float64Array(8), r: false, tm: 0, tr: 0, leger: false, img: 0, duree: 2000 };
['pointerdown', 'pointermove', 'wheel', 'keydown', 'input', 'click'].forEach(ev => window.addEventListener(ev, e => {
  if (REPOS.leger && ev === 'pointermove' && !e.buttons && !(e.target && e.target.tagName === 'CANVAS')) return;
  REPOS.t = performance.now(); }, { capture: true, passive: true }));
function auRepos(now) {
  const I = INSP.on, c = I ? INSP.camera : T.camera;
  const occupe = I ? PHYS.on || INSP.anim || INSP.an || INSP.exTo || INSP.peelTo || INSP.cam : playing || T.busy || (T.cam && T.cam.on) || T.op || (!T.qDone && T.quality === 'auto');
  const q = I ? INSP.qc : cur.q, id = I ? '' : cur.id, n = q ? q.length : 0;
  let chg = REPOS.i !== I || REPOS.id !== id || REPOS.n !== n, mvt = I ? !!occupe : !!(playing || T.busy || (T.cam && T.cam.on) || T.op);
  if (!chg) {
    for (let k = 0; k < n; k++) if (Math.abs(q[k] - REPOS.q[k]) > 5e-4) { chg = true; break; }
  }
  if (!chg && c) {
    const p = c.position, u = c.quaternion, C = REPOS.c;
    if (Math.abs(p.x - C[0]) > 0.05 || Math.abs(p.y - C[1]) > 0.05 || Math.abs(p.z - C[2]) > 0.05 ||
        Math.abs(u.x - C[3]) > 5e-5 || Math.abs(u.y - C[4]) > 5e-5 || Math.abs(u.z - C[5]) > 5e-5 || Math.abs(u.w - C[6]) > 5e-5 ||
        Math.abs(c.fov - C[7]) > 0.05) chg = true;
  }
  if (chg) {
    REPOS.i = I; REPOS.id = id; REPOS.n = n;
    for (let k = 0; k < n; k++) REPOS.q[k] = q[k];
    if (c) { const p = c.position, u = c.quaternion, C = REPOS.c; C[0] = p.x; C[1] = p.y; C[2] = p.z; C[3] = u.x; C[4] = u.y; C[5] = u.z; C[6] = u.w; C[7] = c.fov; }
    REPOS.tm = now;
  }
  if (chg || occupe) REPOS.t = now;
  if (mvt) REPOS.tm = now;
  return REPOS.r = now - REPOS.t > REPOS.duree;
}
// Faut-il refaire l'image ? Toujours, sauf au repos en rendu allégé : deux fois par seconde suffisent (un modèle arrivé entre-temps finit par s'afficher).
function aRendre(now) { if (REPOS.r && now - REPOS.tr < REPOS.img) return false; REPOS.tr = now; return true; }
const atelierRendu = () => T.renderer.render(T.scene, T.camera);
function frame(now) {
  requestAnimationFrame(frame);
  if (now - (T.fcap || 0) < (auRepos(now) ? 29 : 12)) return qualityEcran(now); T.fcap = now;      // rappel sans rendu : il donne la période de l'écran
  qualityTic(now);                                        // mode Auto : régulateur de qualité, sur le temps réel de chaque image (09_scene.js)
  adrTic();                                               // l'adresse de la page suit l'écran affiché (13_adresse.js)
  phmTic(now);                                            // matières photo, machine forte seulement (09_matieres_photo.js)
  if (INSP.on) { inspFrame(now); return; }                // inspecteur ouvert : l'atelier est en pause dessous
  if (playing) stepPlay(now);
  if (now - (T.lastRec || 0) > 33) {
    T.lastRec = now; const R = cur, pr = R.rec[R.rec.length - 1], q = R.q.slice(), ver = R._pver || 0;
    const same = pr && pr.ver === ver && q.length === pr.q.length && q.every((v, i) => v === pr.q[i]);
    const qd = !same && pr && now > pr.t ? q.map((v, i) => (v - pr.q[i]) * 1000 / (now - pr.t)) : q.map(() => 0);
    const x = same && pr.x ? pr.x : fkSafe(R, R.q).op.slice();
    R.rec.push({ t: now, q, qd, x, ver });
    while (R.rec.length && now - R.rec[0].t > 10200) R.rec.shift();
    if (curvesOpen && chartMode === 'live') drawCharts();
  }
  if (!T.ok) return;
  const raw = now - (T.last || now);
  T.dt = Math.min(100, raw); T.last = now;
  stepMotion(Math.min(50, raw) / 1000);                    // pilotage en vitesse, mouvement interne
  padStep(Math.min(50, raw) / 1000);                       // télécommande : pavé, clavier, manette
  bdTick(now);                                             // cartes du bandeau : mouvements enchaînés (essais, MoveJ puis MoveL)
  if (T.dbgQ) dbgQuality(now);
  if (T.op) opStep(now); else { if (T.cam.on) stepView(now); T.controls.update(); }
  if (T.fovTo !== undefined && Math.abs(T.camera.fov - T.fovTo) > 0.02) { T.camera.fov += (T.fovTo - T.camera.fov) * (CALM.matches ? 1 : Math.min(1, T.dt / 90)); T.camera.updateProjectionMatrix(); }
  syncScene(); gizmoSync();
  if (!chauffeRobot(cur)) return;                          // robot affiché pour la première fois : ses programmes compilent en parallèle, l'image d'avant reste (09_chauffe.js)
  if (!photoTient('atelier', now, atelierRendu) && aRendre(now)) { qualityMouvement(now); atelierRendu(); } placeLabels();      // photoTient : image calculée au repos, seulement avec ?photo=1 (src/photo/photo.js)
}
// Démarrage, sous l'écran de chargement (#voile, en tête de la page : peint avant que les scripts ne soient analysés). La couche de données
// (09_donnees.js) lit le niveau « atelier » des modèles (fichier autonome : blocs à la fin de la page ; site : téléchargés) pendant que le moteur de
// rendu, la lumière et les matières sont créés ; puis la scène est construite, par étapes (init3D rend la main entre deux). La première image est
// préparée sans figer la page (chauffeDepart, 09_chauffe.js : décor réel, programmes d'ombrage compilés en parallèle, textures une à une).
// atelierPret : la première image complète peut être dessinée sans gel, et va l'être (tests, captures, mesures).
function voileOter() {
  const v = $('voile'); if (!v || v.classList.contains('fin')) return;
  v.classList.add('fin'); setTimeout(() => v.remove(), CALM.matches ? 0 : 260);      // fondu court (16_chargement.css)
  // l'interface n'était pas peinte jusque-là, donc pas focalisable : l'inspecteur ou le labo ouvert par l'adresse retrouve son bouton de fermeture
  if (typeof INSP !== 'undefined' && INSP.on) { const b = $(PHYS.on ? 'physX' : 'inspClose'); if (b) b.focus({ preventScroll: true }); }
}
async function demarrer(pret) {
  jalon('script'); await souffle(0);
  const p = new URLSearchParams(location.search);
  // Polices des textures dessinées (plaques constructeur, pastilles d'axe, écran du pupitre) : lues avant de dessiner, pas « quand la page les aura affichées »
  try { if (document.fonts) await Promise.race([Promise.all(['600', '700', '800'].map(w => document.fonts.load(w + ' 16px Inter', 'Aéœθ'))), new Promise(f => setTimeout(f, 1500))]); } catch (e) {}
  await init3D(pret); jalon('scène');
  await souffle(0);
  if (T.ok) applyQuality(); else $("quality").disabled = true;   // sans WebGL le choix est sans effet . Synchronise le <select> (et le libellé « Auto (allégé) »)
  bandBuild(robotDepart()); await souffle(0); void $('band').offsetWidth; await souffle(0);      // première mise en page de l'interface (cartes du bandeau comprises) : une tâche à elle
  selectRobot(robotDepart().id);                           // l'ancre de l'URL, sinon le dernier affiché, sinon le 2R (09_donnees.js)
  if (p.has('debug')) debugTCP();
  if (p.has('test')) { await pageLue(); labosLire(); selfTest(); }
  // ?inspecter=r6 : ouvre l'inspecteur ; &ensemble=servo : sur le premier ensemble de cette famille ; &ferme : carters opaques ;
  // &miroir : la caméra de l'inspecteur est envoyée à la page qui contient celle-ci (postMessage) et suit celle qu'elle reçoit :
  // deux ateliers côte à côte dans une page de comparaison tournent ensemble.
  // L'adresse complète passe devant (#r6/courbes : pas d'inspecteur ; #r3/interieur : celui du 3R)
  const ad = adrComprend(location.hash);
  if (p.has('inspecter') && (!ad.e || adrDedans('/' + ad.e))) inspOpen(ad.e && byId[ad.r] || byId[p.get('inspecter')] || cur, () => {
      const u = p.has('ensemble') && INSP.units.find(u => u.org && orgFam(u.org.key) === p.get('ensemble')); if (u) inspFocus(u.org);
      if (p.has('ferme')) INSP.peelTo = { from: INSP.peel, to: 0, t0: performance.now(), dur: 1 };
      if (!p.has('miroir') || window.parent === window) return;
      // celle que la souris survole mène (elle seule envoie) ; celle qui reçoit suit, vol de caméra en cours compris
      let mene = false; const cam = INSP.camera, ctl = INSP.controls;
      ['pointermove', 'pointerdown', 'wheel'].forEach(t => window.addEventListener(t, () => { mene = true; }, { passive: true, capture: true }));
      ctl.addEventListener('change', () => { if (mene) window.parent.postMessage({ inspCam: [...cam.position.toArray(), ...ctl.target.toArray()] }, '*'); });
      window.addEventListener('message', e => { const c = e.data && e.data.inspCam; if (!Array.isArray(c) || c.length !== 6 || !c.every(Number.isFinite)) return;
        mene = false; INSP.cam = null; cam.position.fromArray(c); ctl.target.fromArray(c, 3); ctl.update(); });
    });
  // #inspbtn (onglet Intérieur) est branché dans src/inspecteur/insp.js, avec le reste de la barre du haut (inspEntrer)
  await souffle(0);
  // Mode Projection (gardé au rechargement) et mise en page : hauteur du bandeau (--bandm), largeur de la colonne de droite (la caméra se décale d'autant),
  // rectangles des pastilles posées sur la scène (T.covers : les étiquettes 3D dont l'ancre est dessous ne s'affichent pas)
  (() => {
    let C = {}; try { C = JSON.parse(localStorage.getItem('atelier2-cards') || '{}') || {}; } catch (e) {}
    const save = () => memoriser('atelier2-cards', JSON.stringify(C));
    const apply = () => { document.documentElement.classList.toggle('proj', !!C.proj); resize3D(); $('projbtn').setAttribute('aria-pressed', !!C.proj); if (window.layoutSync) layoutSync(); };
    $('projbtn').addEventListener('click', () => { C.proj = !C.proj; apply(); save(); updateLabels(cur); window.dispatchEvent(new Event('resize')); });      // les étiquettes « Commence ici » suivent, comme à un changement de fenêtre
    // Zone libre pour le robot : sous la phrase, au-dessus de la barre du bas, entre les deux colonnes (téléphone : au-dessus de la feuille du bas, qui défile : une carte passée au-dessus de son bord ne compte plus)
    const stage = $('stage'), band = $('band'), dock = $('dock'), colG = band.querySelector('.col.col-g'), colD = band.querySelector('.col.col-d'), TEL = window.matchMedia('(max-width:760px)');
    const vis = e => e && !e.hidden && e.offsetWidth > 0, blocs = [...band.querySelectorAll('.pan'), $('volets')], poses = [$('phrase'), dock, $('guide'), $('hud'), $('pad'), $('side'), drawer, panel];
    const hs = () => {
      const top = document.querySelector('header.top'), W = window.innerWidth, H = window.innerHeight, tel = TEL.matches, seul = document.body.classList.contains('seul');
      const rect = e => e.getBoundingClientRect(), pans = seul ? [] : [...blocs, $('side'), panel, $('pad')].filter(vis).map(rect);
      const offL = tel ? 0 : Math.round(Math.max(0, ...pans.filter(b => b.left < W / 4).map(b => b.right))), offR = tel ? 0 : Math.round(Math.max(0, ...pans.filter(b => b.left > W / 2).map(b => W - b.left)));
      const inT = Math.round(rect(vis($('phrase')) ? $('phrase') : top).bottom) + 6, inB = Math.round(H - Math.min(rect(dock).top, ...(seul ? [] : [...band.querySelectorAll('.pan-bas')]).filter(e => vis(e) && !e.closest('.col')).map(e => rect(e).top), ...(tel ? pans.map(b => Math.max(b.top, Math.min(rect(band).top, H))) : []), ...(!seul && vis(drawer) ? [rect(drawer).top] : []))) + 8;
      if (T.offL !== offL || T.offR !== offR || T.inT !== inT || T.inB !== inB) { T.offL = offL; T.offR = offR; T.inT = inT; T.inB = inB; resize3D(); }
      // La barre du bas et la phrase se centrent dans la place libre ; la barre se resserre si elle n'y tient pas
      const st = document.body.style, libre = W - offL - offR; st.setProperty('--cx', offL + libre / 2 + 'px'); st.setProperty('--libre', libre + 'px'); document.body.classList.toggle('serre', !tel && libre < 740 * echelle());
      st.setProperty('--bandm', Math.round(H - rect(dock).top) - 20 + 'px');
      const sb = rect(stage), bt = tel ? rect(band).top : -1e9;
      T.covers = [...poses, ...(seul ? [] : blocs), ...top.children].filter(vis).map(e => { const b = rect(e), y = band.contains(e) ? Math.max(b.top, bt) : b.top; return [b.left - sb.left, y - sb.top, b.right - sb.left, Math.max(y, b.bottom) - sb.top]; }).filter(c => c[3] > c[1]);
      Object.values(BD.rows).forEach(d => { d.w = undefined; }); iciPlace();
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { hs(); resize3D(); }); [stage, dock, colG, colD, ...blocs, ...poses].forEach(e => ro.observe(e)); }
    [colG, colD].forEach(c => c.addEventListener('scroll', iciPlace, { passive: true }));
    window.addEventListener('resize', hs); window.layoutSync = hs;
    apply(); hs();
  })();
  adrOuvre(p);                                             // l'écran, la leçon, le poste ou le labo de l'adresse (13_adresse.js)
  jalon('interface'); { const v = $('voile'); if (v) v.classList.add('pose'); }      // l'interface a sa forme : elle est peinte sous l'écran de chargement (16_chargement.css)
  await souffle();
  await chauffeDepart();
  requestAnimationFrame(frame);
  window.atelierPret = true;
  requestAnimationFrame(() => { jalon('image'); voileOter(); chauffeVue(); });      // après la première image (frame est servie d'abord)
}
demarrer(donneesDemarrer().catch(e => { console.error('Données illisibles', e); })).catch(e => { console.error('Démarrage interrompu', e); voileOter(); });

// Au repos, 30 images/s au lieu de 60 : la carte graphique (et les ventilateurs d'un portable) soufflent. « Au repos » = aucune action depuis 2 s,
// aucune trajectoire, aucun mouvement lissé ni course de pince (T.busy), aucun labo, et ni le robot ni la caméra n'ont bougé. Les animations d'ambiance sont réglées sur l'horloge : même vitesse.
// Rendu allégé (machine sans carte graphique : REPOS.leger, posé par applyQuality) : le repos vient après 0,7 s et l'image n'y est refaite que deux fois par seconde
// (REPOS.img, aRendre), autant dire seulement quand quelque chose change ; la boucle, elle, garde ses 30 passages par seconde (manette, mouvements enchaînés).
// Le pointeur qui survole l'interface sans bouton enfoncé ne réveille pas la scène.
// REPOS.r : au repos à cette image ; REPOS.tm : dernier instant où le robot ou la caméra ont bougé (le régulateur de qualité remonte d'un palier quand rien ne bouge) ;
// REPOS.ts : dernier instant où la scène elle-même a pu changer (robot, programme, clic, touche : tout sauf la caméra), pour ne refaire les ombres qu'alors.
const REPOS = { t: 0, i: false, id: '', n: 0, q: new Float64Array(8), c: new Float64Array(8), r: false, tm: 0, ts: 0, tr: 0, leger: false, img: 0, duree: 2000 };
['pointerdown', 'pointermove', 'wheel', 'keydown', 'input', 'click'].forEach(ev => window.addEventListener(ev, e => {
  if (REPOS.leger && ev === 'pointermove' && !e.buttons && !(e.target && e.target.tagName === 'CANVAS')) return;
  REPOS.t = performance.now(); if (ev !== 'pointermove' && ev !== 'wheel') REPOS.ts = REPOS.t; }, { capture: true, passive: true }));
function auRepos(now) {
  const I = INSP.on, c = I ? INSP.camera : T.camera;
  const occupe = I ? PHYS.on || INSP.anim || INSP.an || INSP.exTo || INSP.peelTo || INSP.cam : playing || T.busy || (T.cam && T.cam.on) || T.op || (!T.qDone && T.quality === 'auto');
  const q = I ? INSP.qc : cur.q, id = I ? '' : cur.id, n = q ? q.length : 0;
  let chg = REPOS.i !== I || REPOS.id !== id || REPOS.n !== n, mvt = I ? !!occupe : !!(playing || T.busy || (T.cam && T.cam.on) || T.op);
  if (!chg) {
    for (let k = 0; k < n; k++) if (Math.abs(q[k] - REPOS.q[k]) > 5e-4) { chg = true; break; }
  }
  if (chg || I || playing || T.busy || T.op) REPOS.ts = now;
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
  if (!photoTient('atelier', now, atelierRendu) && aRendre(now)) atelierRendu(); placeLabels();      // photoTient : image calculée au repos, machines fortes (src/photo/photo.js)
}
// Démarrage, sous l'écran de chargement (#voile, en tête de la page : peint avant que les scripts ne soient analysés). La couche de données
// (09_donnees.js) lit le niveau « atelier » des modèles (fichier autonome : blocs à la fin de la page ; site : téléchargés) pendant que le moteur de
// rendu, la lumière et les matières sont créés ; puis la scène est construite, par étapes (init3D rend la main entre deux). La première image est
// préparée sans figer la page (chauffeDepart, 09_chauffe.js : décor réel, programmes d'ombrage compilés en parallèle, textures une à une).
// atelierPret : la première image complète peut être dessinée sans gel, et va l'être (tests, captures, mesures).
function voileOter() {
  const v = $('voile'); if (!v || v.classList.contains('fin')) return;
  v.classList.add('fin'); setTimeout(() => v.remove(), CALM.matches ? 0 : 260);      // fondu court (16_chargement.css)
  // l'interface n'était pas peinte jusque-là, donc pas focalisable : l'inspecteur ouvert par l'adresse (?inspecter=) retrouve son bouton de fermeture
  if (typeof INSP !== 'undefined' && INSP.on) { const b = $('inspClose'); if (b) b.focus({ preventScroll: true }); }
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
  if (p.has('inspecter')) inspOpen(byId[p.get('inspecter')] || cur, () => {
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
  { const b = $('inspbtn'); if (b) b.addEventListener('click', () => inspOpen(cur)); }
  // Guide en quatre étapes à la première ouverture (13_ecran.js) ; « Passer » ou la dernière étape le ferme pour de bon (mémorisé dans le navigateur)
  { let seen = false; try { seen = !!localStorage.getItem('atelier2-guide') || !!localStorage.getItem('atelier2-tour'); } catch (e) {} if (!seen) guideStart(); }
  await souffle(0);
  // Mode Projection (gardé au rechargement) et mise en page : hauteur du bandeau (--bandm), largeur de la colonne de droite (la caméra se décale d'autant),
  // rectangles des pastilles posées sur la scène (T.covers : les étiquettes 3D dont l'ancre est dessous ne s'affichent pas)
  (() => {
    let C = {}; try { C = JSON.parse(localStorage.getItem('atelier2-cards') || '{}') || {}; } catch (e) {}
    const save = () => memoriser('atelier2-cards', JSON.stringify(C));
    const apply = () => { document.body.classList.toggle('proj', !!C.proj); $('projbtn').setAttribute('aria-pressed', !!C.proj); if (window.layoutSync) layoutSync(); };
    $('projbtn').addEventListener('click', () => { C.proj = !C.proj; apply(); save(); updateLabels(cur); });
    const stage = $('stage'), band = $('band'), scol = $('scol');
    const hs = () => {
      document.body.style.setProperty('--bandm', band.offsetHeight + 'px');
      const offR = scol.offsetWidth && panel.hidden ? scol.offsetWidth + 16 : 0, top = document.querySelector('header.top');
      const inT = top.offsetHeight ? Math.round(top.getBoundingClientRect().bottom) + 12 : 0, inB = band.offsetHeight ? band.offsetHeight + 28 : 0;
      if (T.offR !== offR || T.inT !== inT || T.inB !== inB) { T.offR = offR; T.inT = inT; T.inB = inB; resize3D(); }
      const sb = stage.getBoundingClientRect();
      T.covers = [stage.querySelector('.views'), $('guide'), $('sleg'), $('hud'), $('pad'), $('side'), drawer, panel, ...scol.children, ...band.children, ...top.children].filter(e => e && !e.hidden && e.offsetWidth).map(e => { const b = e.getBoundingClientRect(); return [b.left - sb.left, b.top - sb.top, b.right - sb.left, b.bottom - sb.top]; });
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { hs(); resize3D(); }); [stage, band, scol, $('pad'), $('hud'), $('side'), drawer, panel, $('guide')].forEach(e => ro.observe(e)); }
    window.addEventListener('resize', hs); window.layoutSync = hs;
    apply(); hs();
  })();
  jalon('interface'); { const v = $('voile'); if (v) v.classList.add('pose'); }      // l'interface a sa forme : elle est peinte sous l'écran de chargement (16_chargement.css)
  await souffle();
  await chauffeDepart();
  requestAnimationFrame(frame);
  window.atelierPret = true;
  requestAnimationFrame(() => { jalon('image'); voileOter(); chauffeVue(); });      // après la première image (frame est servie d'abord)
}
demarrer(donneesDemarrer().catch(e => { console.error('Données illisibles', e); })).catch(e => { console.error('Démarrage interrompu', e); voileOter(); });

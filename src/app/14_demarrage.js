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
function frame(now) {
  requestAnimationFrame(frame);
  if (now - (T.fcap || 0) < (auRepos(now) ? 29 : 12)) return qualityEcran(now); T.fcap = now;      // rappel sans rendu : il donne la période de l'écran
  qualityTic(now);                                        // mode Auto : régulateur de qualité, sur le temps réel de chaque image (09_scene.js)
  if (INSP.on) { inspFrame(now); return; }                // inspecteur ouvert : l'atelier est en pause dessous
  if (playing) stepPlay(now);
  if (now - (T.lastRec || 0) > 33) {
    T.lastRec = now; const R = cur, pr = R.rec[R.rec.length - 1], q = R.q.slice(), ver = R._pver || 0;
    const same = pr && pr.ver === ver && q.length === pr.q.length && q.every((v, i) => v === pr.q[i]);
    const qd = same ? q.map(() => 0) : (pr && now > pr.t ? q.map((v, i) => (v - pr.q[i]) * 1000 / (now - pr.t)) : q.map(() => 0));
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
  if (T.dbgQ) dbgQuality(now, raw);
  if (T.op) opStep(now); else { if (T.cam.on) stepView(now); T.controls.update(); }
  if (T.fovTo !== undefined && Math.abs(T.camera.fov - T.fovTo) > 0.02) { T.camera.fov += (T.fovTo - T.camera.fov) * (CALM.matches ? 1 : Math.min(1, T.dt / 90)); T.camera.updateProjectionMatrix(); }
  syncScene(); gizmoSync(); if (aRendre(now)) T.renderer.render(T.scene, T.camera); placeLabels();
}
// Démarrage : la couche de données (09_donnees.js) lit d'abord le niveau « atelier » des modèles (fichier autonome : embarqué, quelques
// millisecondes ; site : téléchargé, sous un écran de chargement), puis la scène est construite. atelierPret : page prête (tests, captures).
function demarrer() {
  init3D();
  if (T.ok) applyQuality(); else $("quality").disabled = true;   // sans WebGL le choix est sans effet . Synchronise le <select> (et le libellé « Auto (allégé) »)
  { let start = 'r2'; const h = location.hash.slice(1); if (byId[h]) start = h; else { try { const s = localStorage.getItem('atelier2-tab'); if (byId[s]) start = s; } catch (e) {} } selectRobot(start); }
  if (new URLSearchParams(location.search).has('debug')) debugTCP();
  if (new URLSearchParams(location.search).has('test')) selfTest();
  // ?inspecter=r6 : ouvre l'inspecteur ; &ensemble=servo : sur le premier ensemble de cette famille ; &ferme : carters opaques ;
  // &miroir : la caméra de l'inspecteur est envoyée à la page qui contient celle-ci (postMessage) et suit celle qu'elle reçoit :
  // deux ateliers côte à côte dans une page de comparaison tournent ensemble.
  { const p = new URLSearchParams(location.search); if (p.has('inspecter')) inspOpen(byId[p.get('inspecter')] || cur, () => {
      const u = p.has('ensemble') && INSP.units.find(u => u.org && orgFam(u.org.key) === p.get('ensemble')); if (u) inspFocus(u.org);
      if (p.has('ferme')) INSP.peelTo = { from: INSP.peel, to: 0, t0: performance.now(), dur: 1 };
      if (!p.has('miroir') || window.parent === window) return;
      // celle que la souris survole mène (elle seule envoie) ; celle qui reçoit suit, vol de caméra en cours compris
      let mene = false; const cam = INSP.camera, ctl = INSP.controls;
      ['pointermove', 'pointerdown', 'wheel'].forEach(t => window.addEventListener(t, () => { mene = true; }, { passive: true, capture: true }));
      ctl.addEventListener('change', () => { if (mene) window.parent.postMessage({ inspCam: [...cam.position.toArray(), ...ctl.target.toArray()] }, '*'); });
      window.addEventListener('message', e => { const c = e.data && e.data.inspCam; if (!Array.isArray(c) || c.length !== 6 || !c.every(Number.isFinite)) return;
        mene = false; INSP.cam = null; cam.position.fromArray(c); ctl.target.fromArray(c, 3); ctl.update(); });
    }); }
  { const b = $('inspbtn'); if (b) b.addEventListener('click', () => inspOpen(cur)); }
  // Guide en quatre étapes à la première ouverture (13_ecran.js) ; « Passer » ou la dernière étape le ferme pour de bon (mémorisé dans le navigateur)
  { let seen = false; try { seen = !!localStorage.getItem('atelier2-guide') || !!localStorage.getItem('atelier2-tour'); } catch (e) {} if (!seen) guideStart(); }
  // Mode Projection (gardé au rechargement) et mise en page : hauteur du bandeau (--bandm), largeur de la colonne de droite (la caméra se décale d'autant),
  // rectangles des pastilles posées sur la scène (T.covers : les étiquettes 3D dont l'ancre est dessous ne s'affichent pas)
  (() => {
    let C = {}; try { C = JSON.parse(localStorage.getItem('atelier2-cards') || '{}') || {}; } catch (e) {}
    const save = () => { try { localStorage.setItem('atelier2-cards', JSON.stringify(C)); } catch (e) {} };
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
  requestAnimationFrame(frame);
  window.atelierPret = true;
}
donneesDemarrer().then(demarrer, e => { console.error('Données illisibles', e); demarrer(); });

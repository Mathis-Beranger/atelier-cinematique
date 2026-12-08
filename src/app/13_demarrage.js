// Au repos, 30 images/s au lieu de 60 : la carte graphique (et les ventilateurs d'un portable) soufflent. « Au repos » = aucune action depuis 2 s,
// aucune trajectoire, aucun mouvement lissé ni course de pince (T.busy), aucun labo, et ni le robot ni la caméra n'ont bougé. Les animations d'ambiance sont réglées sur l'horloge : même vitesse.
const REPOS = { t: 0, sig: '' };
['pointerdown', 'pointermove', 'wheel', 'keydown', 'input', 'click'].forEach(ev => window.addEventListener(ev, () => { REPOS.t = performance.now(); }, { capture: true, passive: true }));
function auRepos(now) {
  const I = INSP.on, c = I ? INSP.camera : T.camera;
  const occupe = I ? PHYS.on || INSP.anim || INSP.an || INSP.exTo || INSP.peelTo || INSP.cam : playing || T.busy || (T.cam && T.cam.on) || T.op || (!T.qDone && T.quality === 'auto');
  let sig = I ? 'i' : cur.id + cur.q.map(v => v.toFixed(3));
  if (I && INSP.qc) sig += INSP.qc.map(v => v.toFixed(3));
  if (c) sig += c.position.x.toFixed(1) + ',' + c.position.y.toFixed(1) + ',' + c.position.z.toFixed(1) + ',' + c.quaternion.x.toFixed(4) + ',' + c.quaternion.w.toFixed(4) + ',' + c.fov.toFixed(1);
  if (occupe || sig !== REPOS.sig) { REPOS.sig = sig; REPOS.t = now; }
  return now - REPOS.t > 2000;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (now - (T.fcap || 0) < (auRepos(now) ? 29 : 12)) return; T.fcap = now;
  if (INSP.on) { inspFrame(now); return; }                // inspecteur ouvert : l'atelier est en pause dessous
  if (playing) stepPlay(now);
  if (now - (T.lastRec || 0) > 33) {
    T.lastRec = now; const R = cur, pr = R.rec[R.rec.length - 1], q = R.q.slice();
    R.rec.push({ t: now, q, qd: pr && now > pr.t ? q.map((v, i) => (v - pr.q[i]) * 1000 / (now - pr.t)) : q.map(() => 0), x: fkSafe(R, R.q).op.slice() });
    while (R.rec.length && now - R.rec[0].t > 10200) R.rec.shift();
    if (curvesOpen && chartMode === 'live') drawCharts();
  }
  if (!T.ok) return;
  const raw = now - (T.last || now);
  T.dt = Math.min(100, raw); T.last = now;
  stepMotion(Math.min(50, raw) / 1000);                    // pilotage en vitesse, mouvement interne
  padStep(Math.min(50, raw) / 1000);                       // télécommande : pavé, clavier, manette
  // Mesure de fluidité, une seule fois : 90 images après 2 s. Sous 25 images/s, on allège le rendu.
  // Uniquement en mode Auto : un choix explicite de qualité désactive ce repli.
  if (!T.qDone && T.quality === 'auto' && now > 2000 && raw > 0 && raw < 250) { T.qSum = (T.qSum || 0) + raw; T.qN = (T.qN || 0) + 1; if (T.qN >= 90) { T.qDone = true; if (T.qSum / T.qN > 40) { T.lowQ = true; applyQuality(); } } }
  if (T.dbgQ) dbgQuality(now, raw);
  if (T.op) opStep(now); else { if (T.cam.on) stepView(now); T.controls.update(); }
  if (T.fovTo !== undefined && Math.abs(T.camera.fov - T.fovTo) > 0.02) { T.camera.fov += (T.fovTo - T.camera.fov) * (CALM.matches ? 1 : Math.min(1, T.dt / 90)); T.camera.updateProjectionMatrix(); }
  syncScene(); gizmoSync(); T.renderer.render(T.scene, T.camera); placeLabels();
}
init3D();
if (T.ok) applyQuality(); else $("quality").disabled = true;   // sans WebGL le choix est sans effet . Synchronise le <select> (et le libellé « Auto (allégé) »)
{ let start = 'r2'; const h = location.hash.slice(1); if (byId[h]) start = h; else { try { const s = localStorage.getItem('atelier2-tab'); if (byId[s]) start = s; } catch (e) {} } selectRobot(start); }
if (new URLSearchParams(location.search).has('debug')) debugTCP();
if (new URLSearchParams(location.search).has('test')) selfTest();
{ const p = new URLSearchParams(location.search); if (p.has('inspecter')) inspOpen(byId[p.get('inspecter')] || cur); }     // ?inspecter=r6 : ouvre l'inspecteur
{ const b = $('inspbtn'); if (b) b.addEventListener('click', () => inspOpen(cur)); }
// Visite guidée : cinq bulles à la première ouverture ; on peut la fermer, et elle ne revient pas (mémorisé dans le navigateur)
const TOUR = [
  ['#side', 'right', '<b>Les ateliers.</b> Choisis un robot en haut, puis un de ses trois postes industriels : des pièces, un outil, un objectif. Tu le programmes point par point et tu mesures ton temps de cycle.'],
  ['#panel', 'left', '<b>Le pupitre.</b> En bleu, tu règles les angles des moteurs ; en orange, la pose de l’outil. Le robot calcule toujours l’autre. Trois onglets : <b>Piloter</b>, <b>Vitesse</b> (V<sub>max</sub>, A et la charge de chaque moteur), <b>Analyser</b> (le calcul en direct, les courbes), plus <b>Robot</b> pour ceux dont on peut changer les dimensions.'],
  ['.views', 'bottom', '<b>La scène.</b> Fais tourner la vue à la souris et attrape la poignée orange pour déplacer l’outil. Quatre vues toutes prêtes et la vue de l’opérateur au pupitre : ces boutons, ou les touches 1 à 5.'],
  ['#dispmenu', 'bottom', '<b>Affichage.</b> « Schéma » montre le squelette et les axes, « Écorché » les moteurs dans leurs carters, « Espace de travail » tout ce que l’outil peut toucher. Le bouton <b>Projection</b> replie tous les panneaux pour le vidéoprojecteur.'],
  ['#drawer', 'top', '<b>Le programme.</b> Trajectoire A → B et programme de points. Chaque carte se replie avec –. Ouvre celle-ci avec ▲ pour voir les lignes du programme et le chronogramme du cycle.'],
];
let tourI = -1;
function tourShow(i) {
  document.querySelectorAll('.tour-on').forEach(e => e.classList.remove('tour-on'));
  const bx = $('tour'); tourI = i >= 0 && i < TOUR.length ? i : -1;
  if (tourI < 0) { bx.hidden = true; try { localStorage.setItem('atelier2-tour', '1'); } catch (e) {} return; }
  const [sel, side, html] = TOUR[i], el = document.querySelector(sel), mobile = innerWidth <= 1100;
  bx.hidden = false;
  bx.innerHTML = `<p>${html}</p><div class="tour-f"><span>${i + 1} / ${TOUR.length}</span><button type="button" class="link" id="tour-skip">Fermer</button><button type="button" class="ms-next" id="tour-next">${i + 1 < TOUR.length ? 'Suivant' : 'C’est parti'}</button></div>`;
  el.classList.add('tour-on'); if (mobile) el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect(), w = bx.offsetWidth, h = bx.offsetHeight;
  const x = mobile ? 12 : side === 'left' ? r.left - w - 16 : side === 'right' ? r.right + 16 : r.left, y = mobile ? innerHeight - h - 12 : side === 'left' || side === 'right' ? r.top + 24 : side === 'bottom' ? r.bottom + 14 : r.top - h - 14;
  bx.style.left = clamp(x, 12, Math.max(12, innerWidth - w - 12)) + 'px'; bx.style.top = clamp(y, 12, Math.max(12, innerHeight - h - 12)) + 'px';
  $('tour-next').focus({ preventScroll: true });
}
$('tour').addEventListener('click', e => { const b = e.target.closest('button'); if (b) tourShow(b.id === 'tour-next' ? tourI + 1 : -1); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && tourI >= 0) tourShow(-1); });
{ let seen = false; try { seen = !!localStorage.getItem('atelier2-tour'); } catch (e) {} if (!seen) tourShow(0); }
// Cartes repliables (atelier, pupitre), mode Projection, menu Affichage. Hauteurs du cadran et de la télécommande en variables CSS : les cartes s'arrêtent au-dessus.
(() => {
  let C = {}; try { C = JSON.parse(localStorage.getItem('atelier2-cards') || '{}') || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem('atelier2-cards', JSON.stringify(C)); } catch (e) {} };
  const apply = () => { $('side').classList.toggle('min', !!C.side); panel.classList.toggle('min', !!C.panel); document.body.classList.toggle('proj', !!C.proj); $('projbtn').setAttribute('aria-pressed', !!C.proj); if (window.layoutSync) layoutSync(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cmin]'); if (b) { const k = b.dataset.cmin; C[k] = !C[k]; apply(); save(); return; }
    if (C.panel && e.target.closest('#panel [data-ptab]')) { C.panel = false; apply(); save(); }
    const d = $('dispmenu'); if (d.open && !d.contains(e.target)) d.open = false;
  });
  new MutationObserver(apply).observe(panel, { childList: true });
  $('projbtn').addEventListener('click', () => {
    C.proj = !C.proj;
    if (C.proj) { C.pre = { side: !!C.side, panel: !!C.panel, pad: PD.open, prg: prgOpen }; C.side = C.panel = true; PD.open = false; if (prgOpen) $('prgtog').click(); }
    else if (C.pre) { C.side = C.pre.side; C.panel = C.pre.panel; PD.open = C.pre.pad !== false; }
    apply(); save(); padSave(); refresh();
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && $('dispmenu').open) $('dispmenu').open = false; });
  const top = document.querySelector('.top'), W = e => e && !e.hidden ? e.offsetWidth : 0;
  const hs = () => {
    const s = document.body.style, hud = $('hud');
    s.setProperty('--toph', top.offsetHeight + 'px'); s.setProperty('--padh', $('pad').offsetHeight + 'px'); s.setProperty('--hudh', (hud.hidden ? 0 : hud.offsetHeight + 12) + 'px');
    const dl = 28 + Math.max(W($('side')), W(hud)), dr = 28 + Math.max(W(panel), W($('pad'))); s.setProperty('--dl', dl + 'px'); s.setProperty('--dr', dr + 'px'); s.setProperty('--drh', drawer.offsetHeight + 'px');
    document.body.classList.toggle('narrow', innerWidth - dl - dr < 460);          // zone libre trop étroite : le programme passe pleine largeur
    const sb = $('stage').getBoundingClientRect(); T.covers = [top, $('side'), panel, drawer, hud, $('pad')].filter(e => e && !e.hidden && e.offsetWidth).map(e => { const b = e.getBoundingClientRect(); return [b.left - sb.left, b.top - sb.top, b.right - sb.left, b.bottom - sb.top]; });
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(hs); [$('pad'), $('hud'), $('side'), panel, drawer, top].forEach(e => ro.observe(e)); }
  window.addEventListener('resize', hs); window.layoutSync = hs;          // appelé aussi quand la télécommande change de taille (onglet en arrière-plan : pas de ResizeObserver)
  new MutationObserver(hs).observe($('hud'), { attributes: true, attributeFilter: ['hidden'] });
  apply(); hs();
})();
requestAnimationFrame(frame);

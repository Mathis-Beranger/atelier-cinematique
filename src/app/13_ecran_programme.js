// =====================================================================
// 6 quinquies d. Écran Programme : les 15 postes (WORKS, 05_programme.js), trois par robot
// =====================================================================
// À gauche la fiche (#side : les postes du robot, ou le poste ouvert avec sa mission, son idée clé et ses objectifs), à droite le programme (#drawer,
// dans le panneau #pg-prog : exécuter, chronogramme, lignes, ajout). Le contenu est écrit par 08_pupitre.js (wkHTML, drawerHTML, syncPrgUI) ;
// ce fichier tient la phrase du haut (le poste, puis la ligne en cours pendant l'exécution), l'étiquette « Commence ici » et les tests de l'écran.
const PG = { ph: '', agi: false, ici: null, vue: '', cam: null };
const PG_PHRASE = PHRASES.programme.slice();
function pgPhrase(R) {
  const W = R.wk, P = playing && playing.R === R && playing.prog ? progOf(R) : null, i = R.prgCur;
  if (P && i >= 0 && P[i]) return ['<span class="' + (P[i].k === 'J' ? 'cq' : P[i].k === 'L' ? 'cx' : '') + '">Ligne ' + (i + 1) + ' sur ' + P.length + '</span>', lineText(R, P[i])];
  if (W) return [W.def.title, W.done ? wkEx(R, W.def.id) ? 'Réussi avec l’exemple. Essaie maintenant avec ton propre programme.' : 'Poste réussi. Change un point ou la vitesse pour gagner du temps de cycle.' : W.def.short];
  return prgShow ? ['Programme sans poste', 'Place le robot, puis ajoute un point : MoveJ ou MoveL.'] : PG_PHRASE.slice();
}
// « Commence ici » : à côté du premier poste, tant qu'aucun n'a été ouvert
function pgIci() {
  if (!PG.ici) { const e = PG.ici = document.createElement('div'); e.className = 'ici pg-ici'; e.setAttribute('aria-hidden', 'true'); e.hidden = true; e.innerHTML = '<b>Commence ici</b><span>choisis un poste</span>'; document.body.appendChild(e); }
  const e = PG.ici, c = UI.ecran === 'programme' && !PG.agi && !cur.wk && !prgShow && !GUIDE.on ? document.querySelector('#side .pg-poste') : null;
  if (!c || !c.offsetWidth) { e.hidden = true; return; }
  const b = c.getBoundingClientRect(); e.hidden = false; e.style.left = Math.round(b.right + 22) + 'px'; e.style.top = Math.round(b.top + b.height / 2 - 19) + 'px';
  e.style.visibility = b.right + 260 < innerWidth ? '' : 'hidden';
}
// ---------- Cadrage : le robot entier et les pièces dans la place libre, entre la fiche et le programme ----------
// Les vues des postes (WORKS[…].view) visent la pièce de près : entre les panneaux, le haut du robot sortait du cadre. On garde leur direction
// de regard, et on recule ou on recentre juste assez pour que tiennent le robot (ses pièces visibles), les pièces du poste, ses surfaces de pose et le
// point visé d'origine. Calcul exact : pour chaque point, sa place sur l'écran ne dépend que de la distance et du centre visé.
function pgCadre(R) {
  const W = R.wk; if (!W || !T.ok || T.op || !R.body) return null;
  const V = W.def.view && typeof W.def.view === 'object' ? W.def.view : viewPose(R, W.def.view || 'iso');
  const d = V3(...V.pos).sub(V3(...V.target)).normalize(), r = V3(0, 0, 1).cross(d).normalize(), u = d.clone().cross(r);
  const pts = [V3(...V.target)];
  const boite = root => { root.updateWorldMatrix(true, true); (function va(o) { if (!o.visible) return; const m = o.material;      // les huit coins de la boîte de chaque pièce visible, dans le repère de l'atelier
    if (o.isMesh && o.geometry && m && m.visible !== false && !(m.transparent && m.opacity < 0.5)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const B = o.geometry.boundingBox;
      if (!B.isEmpty()) for (let k = 0; k < 8; k++) pts.push(V3(k & 1 ? B.max.x : B.min.x, k & 2 ? B.max.y : B.min.y, k & 4 ? B.max.z : B.min.z).applyMatrix4(o.matrixWorld)); }
    o.children.forEach(va); })(root); };
  boite(R.body.root); (W.meshes || []).forEach(boite);
  (W.def.surf || []).forEach(s => { if (s.r && (s.r[1] - s.r[0]) * (s.r[3] - s.r[2]) < 4e4) [0, 1].forEach(i => [2, 3].forEach(j => pts.push(V3(s.r[i], s.r[j], s.z)))); else if (s.o) pts.push(V3(s.o[0], s.o[1], s.z)); });      // les petites surfaces de pose, pas la table
  (W.def.screws || []).forEach(p => pts.push(V3(p[0], p[1], W.def.screwZ || 0)));
  const iT = T.inT || 0, iB = T.inB || 0, iL = T.offL || 0, iR = T.offR || 0, fw = T.w - iL - iR, fh = T.h - iT - iB; if (!(fw > 240 && fh > 140)) return null;
  const ty = Math.tan(T.camera.fov * DEG / 2) * 0.92, tx = ty * fw / fh;
  let Mx = -1e9, mx = 1e9, My = -1e9, my = 1e9, c0 = 1e9, c1 = -1e9;
  pts.forEach(p => { const a = p.dot(r), h = p.dot(u), c = p.dot(d); Mx = Math.max(Mx, a + c * tx); mx = Math.min(mx, a - c * tx); My = Math.max(My, h + c * ty); my = Math.min(my, h - c * ty); c0 = Math.min(c0, c); c1 = Math.max(c1, c); });
  const D = Math.max((Mx - mx) / (2 * tx), (My - my) / (2 * ty)), ct = (c0 + c1) / 2, L = clamp(D - ct, T.controls.minDistance, T.controls.maxDistance);
  const t = r.clone().multiplyScalar((Mx + mx) / 2).addScaledVector(u, (My + my) / 2).addScaledVector(d, ct);
  return { pos: t.clone().addScaledVector(d, L).toArray(), target: t.toArray() };
}
// Appliqué à l'ouverture d'un poste, puis quand la place libre change (programme affiché ou caché, fenêtre) tant que la caméra est restée où on l'a mise
function pgCadrer(force) {
  const R = cur; if (UI.ecran !== 'programme' || !R.wk || !T.ok || T.op) return;
  const C = PG.cam, la = C && (T.cam.on ? T.cam.p1.distanceTo(C) < 1 : T.camera.position.distanceTo(C) < 1);
  if (!force && !la) return;
  const P = pgCadre(R); if (!P) return;
  PG.cam = V3(...P.pos); goView(P);
}
ECRANS.programme = {
  entrer() { PG.ph = ''; PG.vue = ''; PG.mp = ''; requestAnimationFrame(pgIci); },
  sortir() { PHRASES.programme = PG_PHRASE.slice(); if (PG.ici) PG.ici.hidden = true; },
  sync(R) {
    const p = pgPhrase(R), h = `<b>${p[0]}</b><span>${p[1]}</span>`;      // même forme que phraseSync (13_ecran.js), qui la réécrit telle quelle
    if (PG.ph !== h) { PG.ph = h; PHRASES.programme = p; PG.mes = true; }
    if (UI.ph !== h) { UI.ph = h; $('phrase').innerHTML = h; }
    if (PG.mes) { PG.mes = false; if (window.layoutSync) layoutSync(); }      // la phrase peut tenir sur deux lignes : la place libre est remesurée
    if (PG.ici && !PG.ici.hidden && (R.wk || prgShow)) { PG.agi = true; PG.ici.hidden = true; }
    // poste ouvert, ou place libre changée : on recadre une fois la mise en page faite (deux images plus tard)
    const vue = R.wk ? R.id + '|' + R.wk.def.id : '', mp = playing ? PG.mp : vue + '|' + prgShow + document.body.classList.contains('padon') + (T.inT | 0);      // pas de recadrage pendant l'exécution
    if (PG.mp !== mp) { const neuf = PG.vue !== vue; PG.vue = vue; PG.mp = mp; if (vue) requestAnimationFrame(() => requestAnimationFrame(() => pgCadrer(neuf))); }
  },
};
{
  $('pg-prog').addEventListener('click', e => { if (e.target.closest('#pg-pad')) padShow(!document.body.classList.contains('padon')); else { const b = $('prgtog'); if (b && !b.firstElementChild) prgPli(); } });      // après le repli fait par 03_panneau.js : l'icône et le nom du bouton
  // « Programmer sans poste » : le programme s'ouvre déplié, prêt à recevoir un point
  $('side').addEventListener('click', e => { if (!e.target.closest('#wk-prg')) return; prgOpen = true; drawer.classList.add('open'); prgPli(); });
  window.addEventListener('resize', () => { if (UI.ecran === 'programme') { pgIci(); requestAnimationFrame(() => requestAnimationFrame(() => pgCadrer(false))); } });
}
// ---------- Tests des écrans Leçons et Programme (?test) : par les boutons de l'écran, comme un élève ----------
TESTS_ECRAN.push(add => {
  const S = { ms: JSON.stringify(MS), fait: ROBOTS.map(R => [...MSF[R.id]]), plie: LC.plie, lagi: LC.agi, pagi: PG.agi, carte: UI.carte, prg: prgShow, mode: ROBOTS.map(R => R.mode), cle: ['atelier2-ms', 'atelier2-ms-fait'].map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } }) };
  const clic = s => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, vu = id => { const e = $(id); return !!e && getComputedStyle(e).display !== 'none'; };
  try {
    // 1. Chaque robot affiche ses leçons
    ecranSet('lecons'); LC.plie = false;
    const nb = ROBOTS.map(R => { selectRobot(R.id); refresh(); const L = [...qsa('#lc-liste .lc-lec')], st = MS[R.id], m = MISSIONS[R.id][st.i], h = $('lc-fiche').querySelector('h2');
      return { n: L.length, ok: R.tab === 'ms' && L.length === MISSIONS[R.id].length && L.every((b, k) => b.textContent.includes(lcTexte(MISSIONS[R.id][k].t))) && !!h && h.textContent === (m ? lcTexte(m.t) : 'Parcours terminé') && vu('lc-liste') && vu('lc-fiche') }; });
    add('Leçons : chaque robot affiche les siennes', nb.every(x => x.ok), nb.map((x, i) => ROBOTS[i].name + ' ' + x.n).join(', '));
    // 2. Une leçon se valide par le geste demandé : 2R, leçon 1 (pronostic, puis θ₁ = 90° et θ₂ = −90° aux curseurs de Moteurs)
    selectRobot('r2'); const R = cur; MSF.r2.clear(); poserQ(R, R.q0); setMode(R, 'joint'); msGoto(R, 0); refresh();
    const e0 = msStepNow(MISSIONS.r2[0], MS.r2) === 'predis' && !vu('bc-q') && qsa('#lc-fiche .lc-opt').length === 3;
    clic('#lc-fiche .lc-opt[data-opt="0"]'); const e1 = !!$('lc-fiche').querySelector('.lc-avis.ok') && clic('#lc-essai');
    const e2 = document.body.dataset.lc === 'q' && vu('bc-q') && !!$('lc-live') && !MS.r2.done;
    [90, -90].forEach((v, i) => { const c = qsa('#bc-q .regle2')[i]; c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); }); refresh();
    const e3 = MS.r2.done && MSF.r2.has(0) && !!$('lc-fiche').querySelector('.lc-appris') && !!$('lc-liste').querySelector('.lc-lec.ok[data-lec="0"]');
    let mem = ''; try { mem = localStorage.getItem('atelier2-ms-fait') || ''; } catch (e) {}
    clic('#lc-suiv'); const e4 = MS.r2.i === 1 && !!$('lc-fiche').querySelector('#lc-num') && (!mem || JSON.parse(mem).r2.join() === '0');
    add('Leçons : une leçon se valide par le geste demandé', e0 && e1 && e2 && e3 && e4, ['question', 'réponse', 'Moteurs montré', 'geste vérifié', 'leçon suivante'].filter((t, i) => [e0, e1, e2, e3, e4][i]).join(', '));
  } finally {
    const ms = JSON.parse(S.ms); ROBOTS.forEach((R, i) => { Object.assign(MS[R.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null }, ms[R.id]); MSF[R.id] = new Set(S.fait[i]); R.mode = S.mode[i]; });
    ['atelier2-ms', 'atelier2-ms-fait'].forEach((k, i) => { try { if (S.cle[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.cle[i]); } catch (e) {} });
    LC.plie = S.plie; LC.agi = S.lagi; UI.carte = S.carte;
  }
  try {
    // 3. Les 15 postes s'ouvrent dans l'écran Programme, par leur carte
    ecranSet('programme'); let n = 0; const ko = [];
    ROBOTS.forEach(R => { selectRobot(R.id); if (R.wk) wkClose(R); prgSet(false); refresh();
      const cartes = qsa('#side .pg-poste').length;
      WORKS[R.id].forEach((d, i) => {
        clic(`#side .pg-poste[data-wk="${i}"]`); refresh();
        const h = $('side').querySelector('.pg-titre h2'), ok = cartes === WORKS[R.id].length && R.wk && R.wk.def === d && !!h && h.textContent === d.title && vu('side') && qsa('#wk-goals .pg-buts li').length === d.goals(R, R.wk).length
          && !!$('wk-demo') && !!$('wk-reset') && !drawer.hidden && vu('pg-prog') && !!$('prgrun') && $('phrase').textContent.startsWith(d.title);
        if (ok) n++; else ko.push(d.title);
        clic('#wk-back'); refresh(); if (R.wk) { ko.push('retour : ' + d.title); wkClose(R); }
      }); });
    add('Programme : les 15 postes s’ouvrent', n === 15 && !ko.length, ko.length ? ko.join(' ; ') : n + ' postes');
    // 4. Un programme exemple s'exécute par les boutons de l'écran et atteint ses objectifs (SCARA, vissage en croix)
    selectRobot('scara'); const R = cur; R.progs = JSON.parse(JSON.stringify(R.progs || {})); R.ptN = { ...(R.ptN || {}) }; refresh();
    clic('#side .pg-poste[data-wk="0"]'); refresh(); clic('#wk-demo'); refresh();
    const P = progOf(R), lignes = qsa('#prglist li').length, pret = lignes === P.length && lignes > 0 && !$('prgrun').disabled;
    R.hitStop = null; clic('#prgrun'); const parti = !!playing && playing.R === R;
    let k = 0, c = playing ? playing.t0 : 0, vues = 0, cachees = 0, phr = 0;
    while (playing && playing.R === R && k < 20000) { c += 20; stepPlay(c); k++;
      if (k % 40 === 0 && playing) { refresh(); const L = $('prglist'), li = L.querySelector('li.cur'); if (li) { const a = li.getBoundingClientRect(), b = L.getBoundingClientRect(); if (a.top >= b.top - 1 && a.bottom <= b.bottom + 1) vues++; else cachees++; } if (/^Ligne \d+ sur \d+/.test($('phrase').textContent)) phr++; } }
    playing = null; refresh();
    const W = R.wk, g = W ? W.def.goals(R, W) : [], faits = qsa('#wk-goals .pg-buts li.ok').length;
    add('Programme : l’exemple s’exécute depuis l’écran et atteint ses objectifs', pret && parti && !R.hitStop && g.length > 0 && g.every(x => x.ok) && faits === g.length && vues > 0 && !cachees && phr > 0 && !!$('side').querySelector('.pg-reussi'),
      `${lignes} lignes, ${faits} / ${g.length} objectifs, ligne en cours visible ${vues} fois sur ${vues + cachees}`);
    wkClose(R);
  } finally { playing = null; PG.agi = S.pagi; prgSet(S.prg); }
});
// Audit du 2026-12-23 : posture d'arrivée du MoveL, lois près du bras tendu, arrêt d'urgence, vitesse de soudage, critère des butées, leçons
TESTS_ECRAN.push(add => {
  const r0 = cur.id, e0 = UI.ecran, R2 = byId.r2, S0 = ROBOTS.map(R => ({ R, q: R.q.slice(), mode: R.mode, poses: R.poses.slice(), traces: R.traces, grip: R.grip, ms: { ...MS[R.id] }, msg: R.prgMsg })), P = (R, q) => { const f = R.fk(q); return { q, op: f.op, cfg: R.detectCfg(q), tip: f.tip, name: 'P' }; };
  try {
    selectRobot('r2'); R2.poses = [P(R2, [-10, 100]), P(R2, [80, -50])]; CB.key = ''; cbCalc(R2); const autre = CB.L.autre && !/<em class="[qx]">− [\d,]+ s/.test(cbBars(R2)) && /pas dans la posture B/.test(cbBars(R2));
    R2.poses = [P(R2, [-10, 100]), P(R2, [80, 50])]; CB.key = ''; cbCalc(R2); const meme = !CB.L.autre && /<em class="[qx]">− [\d,]+ s/.test(cbBars(R2));
    add('Courbes : MoveL arrivé dans une autre posture, annoncé et non comparé', autre && meme, [autre, meme].join(', '));
    { const L = [[R2, a => [a, 0]], [SCARA, a => [a, 0, 100, 0]], [R3, a => [a, 0, 0]], [R6, a => [a, 20, -90, 10, 30, 0]]], ko = []; let e = 0;
      for (const [R, f] of L) for (let a = -140; a <= 140; a += 0.5) { const q = f(a), F = R.fk(q), r = solveIK(R, F.op, R.detectCfg(q), q); if (r.err) ko.push(R.id + ' à ' + a + '°'); else e = Math.max(e, dist(R.fk(r.q).tip, F.tip)); }
      const loin = [solveIK(R2, [350.001, 0], { elbow: 1 }, [0, 0]), solveIK(R3, [380.001, 0, 0], { elbow: 1 }, [0, 0, 0]), solveIK(SCARA, [450.001, 0, 200, 0], { arm: 1 }, [0, 0, 100, 0])].every(r => r.err);
      let but = 0; for (let a = -140; a <= 140; a += 0.5) for (const s of [-1, 1]) for (const [R, q] of [[R3, [a, 0, 150 * s]], [R6, [a, 0, -90, 20, 125 * s, 0]]]) { const r = solveIK(R, R.fk(q).op, R.detectCfg(q), q); if (r.err || Math.max(...r.q.map((v, i) => Math.abs(v - q[i]))) > 0.01) but++; }
      add('MGI : bras exactement tendu et un axe en butée, la posture ne saute pas', !but, but + ' écarts sur 2 244 poses');
      add('MGI : bras exactement tendu, la pose du MGD est retrouvée ; un millième de mm plus loin, elle est refusée', !ko.length && e < 1e-9 && loin, (ko.length ? ko.length + ' refus, ' + ko.slice(0, 3).join(', ') : 'écart ' + e.toExponential(1) + ' mm')); }
    { const po = (x, y, f) => { const q = solveIK(R3, [x, y, f], { elbow: 1 }, [0, 0, 0]).q; return P(R3, q); }, A = po(60, 100, 100), B = po(-60, 90, 40), p = planL(R3, A, B); let droite = 0, saut = 0;
      p.qs.forEach((q, i) => { const o = R3.fk(q).op, t = i / N_PATH; droite = Math.max(droite, Math.hypot(o[0] - lerp(60, -60, t), o[1] - lerp(100, 90, t))); if (i > 1) { const s = k => p.qs[k][0] + p.qs[k][1] + p.qs[k][2]; saut = Math.max(saut, Math.abs(s(i) - 2 * s(i - 1) + s(i - 2))); } });
      const fin = Math.max(...p.qs[p.qs.length - 1].map((v, k) => Math.abs(v - B.q[k])));
      add('3R en MoveL : l’orientation contourne la butée de θ₃ sans saut, pointe sur la droite, arrivée à la posture de B', !p.fail && droite < 1e-6 && saut < 0.5 && fin < 1e-3, p.fail ? p.fail.msg : `écart ${droite.toExponential(1)} mm, saut ${saut.toFixed(2)}°, fin à ${fin.toFixed(4)}°`);
      { const p = planL(R3, P(R3, [35, 90, -55]), P(R3, [-55, 70, -130])), pas = p.qs.reduce((m, q, i) => i ? Math.max(m, ...q.map((v, k) => Math.abs(v - p.qs[i - 1][k]))) : 0, 0); add('3R en MoveL : un chemin loin de la ligne droite des orientations est trouvé', !p.fail && pas < 9, p.fail ? p.fail.msg : `${p.qs.length} postures, ${fr(pas, 1)}° au plus d’une à l’autre`); }
      const A2 = P(R3, [150, 60, 20]), B2 = P(R3, [-150, 60, 20]), f2 = planL(R3, A2, B2).fail;
      add('3R en MoveL arrêté par une butée : le message nomme l’axe, il ne parle pas de singularité', !!f2 && /θ.* arrive en butée/.test(f2.msg) && !/singularité/.test(f2.msg), f2 ? f2.msg : 'pas arrêté'); }
    { const A = P(R2, [-10, 100]), B = P(R2, [80, -50]), C = P(R2, [60, -80]), q1 = planL(R2, A, B).qs.pop(), l = planL(R2, { ...B, q: q1, cfg: R2.detectCfg(q1) }, C); R2.poses = [A, B, C]; playing = null; runChain(R2, 'L'); const ok = !!playing && !playing.trace.fail; playing = null; add('MoveL à trois points : la vraie posture de chaque départ', ok && !l.fail, ok ? 'mouvement complet' : 'arrêté'); }
    { const W = timeLaw(R2, planL(R2, P(R2, [0, 90]), P(R2, [60, 1])).qs, 'trap', 'L'), f = W.samples[W.samples.length - 2], m = Math.max(...W.samples.map(s => Math.max(...s.qdd.map((v, k) => Math.abs(v) / R2.amax[k])))); add('MoveL près du bras tendu : accélération comptée jusqu’au bout, sous la limite', m < 1.01 && Math.abs(f.qdd[1]) > 100, 'au plus ' + fr(m * 100, 0) + ' %'); }
    { const R = byId.r3, H = q => limitsInfo(R, q).H, faux = []; [[-160, 0, 120], [-120, 60, 100], [100, -80, -60], [30, 120, -140]].forEach(q => { R.q = q.slice(); const h0 = H(q); let hm = h0; NULLRUN = { R, xy: R.fk(q).op.slice(0, 2), t: 0, H0: h0, m0: 0 }; for (let i = 0; NULLRUN && i < 600; i++) nullStep(R, 1 / 60); NULLRUN = null; if (H(R.q) > hm + 1e-3) faux.push(q.join('/')); }); add('3R : « Éloigner des butées » ne fait jamais monter H', !faux.length, faux.join(' ; ') || 'quatre départs'); }
    { const R = byId.r6, k = WORKS.r6.findIndex(w => w.id === 'soudure'); selectRobot('r6'); wkOpen(R, k); const D = WORKS.r6[k].demo(R, R.wk), c = compileProg(R, D.lines), L = progLaw(R, c.steps, 'trap'), on = []; let m = false, ev = 0;
      L.samples.forEach((s, j) => { while (ev < L.events.length && L.events[ev].t <= s.t + 1e-9) m = L.events[ev++].k === 'G'; if (m && j) { const a = R.fk(L.samples[j - 1].q).tip, b = R.fk(s.q).tip, dt = s.t - L.samples[j - 1].t; if (dt > 1e-6) on.push(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / dt); } });
      const vm = Math.max(...on), pal = on.filter(v => v > 0.97 * vm).length / on.length; add('Soudure : 60 mm/s au plus, avec un vrai palier', vm < 61 && vm > 55 && pal > 0.5, fr(vm, 0) + ' mm/s, palier ' + Math.round(pal * 100) + ' %');
      R.grip = 1; R.estop = false; estopToggle(R); const coupe = !R.grip; estopToggle(R); add('Arrêt d’urgence : l’arc reste éteint au réarmement', coupe && !R.grip && !R.estop, 'commande de la torche : ' + R.grip); wkClose(R); }
    { let av = 0; ROBOTS.forEach(R => WORKS[R.id].forEach((w, k) => { selectRobot(R.id); wkOpen(R, k); const D = w.demo(R, R.wk); av += compileProg(R, D.lines).avis.length; wkClose(R); })); add('Programmes exemples : chaque MoveL arrive dans la posture apprise', !av, av + ' écart(s)'); }
    { const R = byId.r6, i = MISSIONS.r6.findIndex(m => /Compte les postures/.test(m.t)); setMode(R, 'joint'); poserQ(R, [0, 40, -10, 0, 30, 0]); MISSIONS.r6[i].enter(R); let n = 0; for (let c = 0; c < 8; c++) if (!solveIK(R, R.target, { shoulder: c & 1 ? 1 : -1, elbow: c & 2 ? 1 : -1, wrist: c & 4 ? 1 : -1 }, R.q).err) n++;
      const j = MISSIONS.r6.findIndex(m => /singularité du poignet/.test(m.t)), M = MISSIONS.r6[j]; poserQ(R, [10, 15, 5, 0, 1, 0]); const st = { seen: [], ref: M.enter(R) }, a = M.check(R, st); poserQ(R, [10, 15, 5, 20, 1, 0]); const b = M.check(R, st); poserQ(R, [10, 15, 5, 20, 1, -20]); const d = M.check(R, st);
      add('Leçons du 6 axes : trois postures possibles, et q₄ et q₆ vraiment tournés', n >= 3 && !a && !b && d, n + ' postures ; ' + [a, b, d].join(', ')); }
  } finally { playing = null; NULLRUN = null; S0.forEach(o => { Object.assign(o.R, { q: o.q, mode: o.mode, poses: o.poses, traces: o.traces, grip: o.grip, estop: false, prgMsg: o.msg, err: null, qv: null }); cibleSuit(o.R); Object.assign(MS[o.R.id], o.ms); }); CB.key = ''; selectRobot(r0); ecranSet(e0); refresh(); }
});
// Audit du 2026-12-24 : leçon qui s'ouvre sur une scène propre, durées réelles, programme gardé et annulable, fichier manquant annoncé
TESTS_ECRAN.push(add => {
  const e0 = UI.ecran, remettre = selfTestEtat(), S = { ms: JSON.stringify(MS), poses: ROBOTS.map(R => R.poses.slice()), traces: ROBOTS.map(R => R.traces), hist: ROBOTS.map(R => R.prgHist), cle: ['atelier2-ms', 'atelier2-ms-fait'].map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } }) };
  try {
    // 1. Tout ce qu'une leçon peut laisser derrière elle, puis la suivante, sur les cinq robots
    ecranSet('lecons'); const sale = [];
    ROBOTS.forEach(R => {
      selectRobot(R.id); const n = MISSIONS[R.id].length; msGoto(R, n - 2 < 0 ? 0 : n - 2); refresh();
      showWS = true; ellSet(true); setMode(R, 'op'); R.target = R.target.map((v, i) => i < 2 ? 5000 : v); solveCurrent(R); R.msg = { bad: true, text: 'x' }; R.poses = []; if (T.piece && R === SCARA) { T.piece.held = true; R.grip = 1; }
      const avant = !!R.err; msGoto(R, n - 1); refresh();
      const ok = avant && !R.err && !R.msg && !showWS && !ellOn && R.mode === 'joint' && R.q.every((v, i) => v === R.q0[i]) && R.poses.length === 2 && !R.traces.length && !(R === SCARA && T.piece && (T.piece.held || R.grip));
      const vu = $('wsleg').hidden && !/inatteignable|Trop/.test($('alerts').textContent) && $('wsbtn').getAttribute('aria-pressed') === 'false';      // ce que l'élève voit, dès la première image de la leçon
      if (!ok || !vu) sale.push(R.name + (ok ? ' (à l’écran)' : ''));
    });
    add('Leçons : chacune s’ouvre sur la scène de départ', !sale.length, sale.length ? 'reste d’avant : ' + sale.join(', ') : 'erreur, zone, ellipse, message et posture remis sur les cinq robots');
    // 2. Au pupitre, une leçon ouvre le volet qu'elle demande, même après une autre leçon au pupitre
    { const R = byId.r3; selectRobot('r3'); msGoto(R, 2); Object.assign(MS.r3, { pick: 1, vu: true, done: true }); refresh(); const a = LC.pup; $('jogbox').open = false; msGoto(R, 3); refresh();
      add('Leçons au pupitre : le bon volet s’ouvre d’une leçon à l’autre', a && LC.pup && $('jogbox').open, 'pilotage en vitesse ' + ($('jogbox').open ? 'ouvert' : 'fermé')); }
    { const R = byId.delta; selectRobot('delta'); msGoto(R, 1); Object.assign(MS.delta, { pick: 1, vu: true }); refresh(); const vu = id => getComputedStyle($(id)).display !== 'none'; add('Delta : la leçon du cycle ne montre que le cycle', vu('trCy') && !vu('trJ') && !vu('trL') && !vu('trC') && UI.carte !== 'post', ''); }
    // 3. Vue de dessus : l'espace de travail remplit la place libre sans en sortir
    { const L = ['r2', 'r3', 'scara'].map(id => { const R = byId[id]; selectRobot(id); const P = viewPose(R, 'dessus'), r = R.L1 + R.L2 + (R.L3 || 0), ty = Math.tan(T.camera.fov * DEG / 2), fw = T.w - (T.offL || 0) - (T.offR || 0), fh = T.h - (T.inT || 0) - (T.inB || 0); return r / ((P.pos[2] - (id === 'scara' ? 300 : 60)) * ty * Math.min(1, fw / fh)); });
      add('Vue de dessus : l’espace de travail remplit la place libre', L.every(k => k > 0.6 && k < 0.95), L.map(k => Math.round(100 * k) + ' %').join(', ')); }
    // 4. Durée des mouvements quand le système réduit les animations : la même
    { const R = byId.r2; selectRobot('r2'); poserQ(R, R.q0); abDefaut(R, true); const d = []; [false, true].forEach(v => { Object.defineProperty(CALM, 'matches', { value: v, configurable: true }); ['J', 'L'].forEach(k => { runChain(R, k); d.push(playing ? Math.round(playing.dur) : 0); playing = null; }); }); delete CALM.matches;
      add('Animations réduites : MoveJ et MoveL gardent leur durée', d[0] === d[2] && d[1] === d[3] && d[0] > 400 && d[1] > 400, d.join(', ') + ' ms'); }
    // 5. Programme gardé au rechargement, abîmé sans dégât, et annulable
    { ecranSet('programme'); const R = byId.r6; selectRobot('r6'); if (R.wk) wkClose(R); R.progs = {}; R.ptN = {}; R.prgHist = {}; delete PRG_MEM.r6; poserQ(R, R.q0); refresh();
      prgAdd(R, 'J'); poserQ(R, R.q0.map((v, i) => v + 3 * i)); prgAdd(R, 'L'); prgAdd(R, 'G'); const txt = P => JSON.stringify(P.map(L => [L.k, L.p && L.p.name, L.p && L.p.op.map(v => +v.toFixed(6))])), a = txt(progOf(R));
      const relit = JSON.parse(JSON.stringify(PRG_MEM)); R.progs = {}; R.ptN = {}; const b = txt(progOf(R)), n = R.ptN.libre;
      PRG_MEM.r6.libre.l.push({ k: 'J', q: [1, 2] }, { k: '<b>' }, null, { k: 'L', q: R.q0.map(() => 1e9) }); R.progs = {}; const c = txt(progOf(R));
      PRG_MEM.r6 = relit.r6; prgOpen = true; prgSet(true); refresh(); $('prgclr').click(); const vide = !progOf(R).length, bouton = $('prgmsg').querySelector('[data-prgundo]'); if (bouton) bouton.click(); const d = txt(progOf(R));
      $('prgundo').click(); const e = progOf(R).length;
      add('Programme : gardé au rechargement, « Annuler » le rend', a.length > 40 && a === b && n === 2 && c === b && vide && !!bouton && d === a && e === 2, `relu ${a === b ? 'à l’identique' : 'différent'}, effacé puis annulé ${d === a ? 'à l’identique' : 'différent'}, encore annulé : ${e} lignes`); }
    // 6. Fichier illisible : un message, et « Réessayer » relance la lecture
    { let n = 0; donPanne('Essai', () => { n++; }); const el = $('panne'), vu = !el.hidden && /Essai/.test(el.textContent); el.querySelector('button').click(); add('Modèle illisible : message et « Réessayer »', vu && n === 1 && el.hidden && !DON.panne, n + ' relance'); }
  } finally {
    delete CALM.matches; playing = null; showWS = false; ellSet(false); ROBOTS.forEach((R, i) => { R.poses = S.poses[i]; R.traces = S.traces[i]; R.prgHist = S.hist[i]; R.msg = null; });
    const ms = JSON.parse(S.ms); ROBOTS.forEach(R => Object.assign(MS[R.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null }, ms[R.id]));
    ['atelier2-ms', 'atelier2-ms-fait'].forEach((k, i) => { try { if (S.cle[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.cle[i]); } catch (e) {} });
    prgSet(false); remettre(); ecranSet(e0); refresh();
  }
});
// Dessin des quinze postes : décor, pièces et cellule, tous finis (un poste joué sans être dessiné cache une pièce invisible)
TESTS_ECRAN.push(add => {
  const faux = [], fini = (g, nom) => g.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { faux.push(nom); return; } if (!a.length) faux.push(nom + ' (vide)'); }); let n = 0;
  for (const R of ROBOTS) for (const def of WORKS[R.id] || []) {
    n++; const g = new THREE.Group(), c = wkCtx(R, g); c.tag = () => {};      // sans étiquettes : elles resteraient dans la page
    try { POSTES[def.id].call(def, c, g, R); fini(g, def.title + ', décor'); def.objs.forEach(o => { const h = new THREE.Group(); h.add(posteObj(o) || wkObjMesh(o)); fini(h, def.title + ', ' + o.label); }); } catch (e) { faux.push(def.title + ' : ' + e.message); }
  }
  add('Postes : les quinze se dessinent, chaque pièce a une forme', n === 15 && !faux.length, faux.length ? [...new Set(faux)].slice(0, 4).join(' ; ') : n + ' postes');
});
// Arrêt d'urgence enclenché : aucun geste ne bouge le robot ni l'outil ; « Réarmer » rend la main (?test)
TESTS_ECRAN.push(add => {
  const e0 = UI.ecran, r0 = cur.id, J0 = [PD.frame, PD.hold], ko = [];
  try {
    ROBOTS.forEach(R => {
      selectRobot(R.id); ecranSet('piloter'); if (R.wk) wkClose(R); playing = null; R.estop = false; poserQ(R, R.q0); setMode(R, 'joint'); refresh();
      const q0 = R.q.slice(), g0 = R.grip, geste = {
        'télécommande, axes': () => padJoint(R, 0, 5), 'télécommande, base': () => padMove(R, [5, 0, 0], null, 0), 'bouton tenu': () => { PD.frame = 'axes'; PD.hold = { j: 0, s: 1 }; padStep(0.2); PD.hold = null; }, 'départ': () => padHome(),
        curseur: () => bdAxis(R, 'q', 0, R.q[0] + 5), 'placer l’outil': () => bdAxis(R, 'x', 0, 10), essai: () => essaiGo(0), 'jog en vitesse': () => { JOG.dir = [1, 0]; stepMotion(0.1); JOG.dir = null; }, pince: () => { const b = $('gripbtn'); if (b) b.click(); },
      };
      poserQ(R, R.q0.map((v, i) => i ? v : v + 3)); const q = R.q.slice(); estopToggle(R);
      Object.entries(geste).forEach(([n, f]) => { f(); playing = null; if (R.q.some((v, i) => Math.abs(v - q[i]) > 1e-9) || R.grip !== g0) { ko.push(R.name + ' : ' + n); poserQ(R, q); R.grip = g0; } });
      refresh(); const b = $('alerts').querySelector('[data-rearme]'), bloque = qsa('#bc-q .regle2').every(c => c.disabled); if (!b || !bloque) ko.push(R.name + ' : sans alerte, ou curseurs libres'); if (b) b.click();
      bdAxis(R, 'q', 0, q0[0] + 4); if (R.estop || Math.abs(R.q[0] - q0[0] - 4) > 1e-6) ko.push(R.name + ' : « Réarmer » ne rend pas la main'); poserQ(R, q0);
    });
    add('Arrêt d’urgence : aucun geste à la main ne bouge le robot ni l’outil', !ko.length, ko.slice(0, 4).join(' ; ') || '9 gestes sur cinq robots');
  } finally { playing = null; [PD.frame, PD.hold] = J0; ROBOTS.forEach(R => { R.estop = false; R.prgMsg = null; }); PD.msg = null; selectRobot(r0); ecranSet(e0); refresh(); }
});
// Comme en atelier (?test) : vitesse manuelle bornée, mode affiché au pupitre, presse qui attend le robot sorti, embout qui suit la vis
TESTS_ECRAN.push(add => {
  const e0 = UI.ecran, r0 = cur.id, J0 = [PD.frame, PD.speed, PD.hold, PD.moving], q0 = ROBOTS.map(R => R.q.slice()), m0 = ROBOTS.map(R => R.mode);
  try {
    // 1. Télécommande, moteur par moteur, à fond : l'outil ne dépasse pas 250 mm/s
    const V = ROBOTS.map(R => { selectRobot(R.id); let m = 0; Object.assign(PD, { frame: 'axes', speed: 1 }); [0.3, 0.5, 0.7].forEach(k => R.joints.forEach((J, i) => { R.q = R.joints.map(J => J.min + (J.max - J.min) * k); if (fkOK(R, R.q).err) return; const a = tipOf(R).slice(); PD.hold = { j: i, s: 1 }; PD.moving = false; padStep(0.01); m = Math.max(m, Math.hypot(...a.map((x, n) => x - tipOf(R)[n])) / 0.01); })); PD.hold = null; poserQ(R, R.q0); return m; });
    add('Télécommande : l’outil ne dépasse pas la vitesse du mode manuel', V.every(v => v <= JOG_VMAX * 1.01) && Math.max(...V) > 200, V.map(v => Math.round(v)).join(', ') + ' mm/s');
    if (!T.ok) return;
    // 2. Presse : bras entré, puis sorti pendant la même ligne ; le coup part à la ligne suivante, et le rideau coupé l'arrête
    selectRobot('r2'); const R = cur; ecranSet('programme'); wkOpen(R, WORKS.r2.findIndex(d => d.id === 'presse')); const W = R.wk, P = W.g.userData.press, b = W.objs.find(o => o.kind === 'blank'), dt0 = T.dt, dans = solveIK(R, PRESS.die, { elbow: -1 }, R.q).q, hors = [90, 60];
    Object.assign(b, { x: PRESS.die[0], y: PRESS.die[1], z: 12, held: false }); T.dt = 16; const pas = q => { wkAnim(R, W, q); return P.ph; }, faux = { R, prog: true };
    if (!CALM.matches) { playing = faux; R.prgCur = 5; const a = pas(dans), c = pas(hors), d = pas(hors); R.prgCur = 6; const e = pas(hors); for (let i = 0; i < 6; i++) pas(hors); const u = P.u, f = pas(dans); playing = null; R.prgCur = -1; for (let i = 0; i < 90; i++) pas(dans);
      add('Presse : elle attend le signal « sorti », et le rideau l’arrête', !a && !c && !d && e === 1 && u > 0 && f === 3 && !P.u, [a, c, d, e, u.toFixed(2), f].join(', ')); }
    T.dt = dt0; wkReset(R); wkClose(R);
    // 3. Visseuse : l'embout à ressort descend avec la vis, puis rentre quand la visseuse remonte
    selectRobot('scara'); const S = cur, i = WORKS.scara.findIndex(d => d.id === 'vissage'), v = WORKS.scara[i].screws[0]; wkOpen(S, i); refresh(); const X = S.wk, va = z => { S.q = solveIK(S, [v[0], v[1], z, 0], S.cfg, S.q).q; S.qv = null; syncCellule(S, X, 0.02); return tipOf(S)[2] + S.body.broche.position.z; };
    if (X.scrM && !CALM.matches) { const z0 = X.def.screwZ, libre = va(z0) - z0; screwDo(X, 0); let e = 0; X.scrT[0] = 0; for (let k = 0; k < 60; k++) { const t = va(z0); e = Math.max(e, Math.abs(t - (X.scrM[0].position.z + 4))); } const bas = X.scrM[0].position.z + 4; const haut = va(z0 + 40) - z0 - 40; wkReset(S);
      add('Visseuse : l’embout suit la vis et rentre en remontant', Math.abs(libre) < 1e-6 && e < 0.01 && Math.abs(bas - z0 + 8) < 1e-6 && Math.abs(haut) < 1e-6, `écart ${e.toFixed(3)} mm, vis descendue de ${(z0 - bas).toFixed(1)} mm`); }
    wkClose(S);
  } finally { playing = null; [PD.frame, PD.speed, PD.hold, PD.moving] = J0; ROBOTS.forEach((R, i) => { if (R.wk) wkClose(R); R.prgCur = -1; R.mode = m0[i]; poserQ(R, q0[i]); }); PD.msg = null; selectRobot(r0); ecranSet(e0); refresh(); }
});
// Programme quitté en plein cycle (autre robot, autre poste) : il s'arrête où il en est, et le poste n'est pas « réussi » (?test)
TESTS_ECRAN.push(add => {
  const e0 = UI.ecran, remettre = selfTestEtat(), ko = [];
  try {
    [['autre robot', () => selectRobot('scara')], ['poste quitté', () => wkClose(byId.r6)]].forEach(([nom, partir]) => {
      selectRobot('r6'); ecranSet('programme'); const R = cur; wkOpen(R, 0); wkReset(R); const W = R.wk; wkDemo(R); runProg(R); const joue = !!playing;
      playing.t0 -= 400; stepPlay(performance.now()); partir(); if (!joue || playing || W.ran && W.ran.ok || W.def.goals(R, W).every(g => g.ok)) ko.push(nom); if (R.wk) wkClose(R);
    });
    add('Programme quitté en plein cycle : arrêté, pas réussi', !ko.length, ko.join(', ') || 'autre robot, poste quitté');
  } finally { playing = null; remettre(); ecranSet(e0); refresh(); }
});
// MGI du 6 axes, outil dans l'axe de l'avant-bras (?test) : chaque posture rendue ramène à la pose demandée, position et orientation ; s'il faudrait q5 = 180°, elle est refusée (butée ± 125°)
TESTS_ECRAN.push(add => {
  const R = byId.r6, ko = [], bras = c => ({ shoulder: 1, elbow: c & 1 ? 1 : -1, wrist: c & 2 ? 1 : -1 }); let n = 0;
  const ecart = (q, X) => { const f = R.fk(q).op, a = abcToR(...f.slice(3)), b = abcToR(...X.slice(3)); return Math.max(Math.hypot(f[0] - X[0], f[1] - X[1], f[2] - X[2]), ...a.map((v, i) => Math.abs(v - b[i]))); };
  const juste = (X, nom) => { let vu = 0; for (let c = 0; c < 4; c++) { const s = solveIK(R, X, bras(c), R.q0), r = R.ikRaw(X, bras(c), R.q0); if (r.q && ecart(r.q, X) > 1e-6) ko.push('calcul faux : ' + nom); if (s.q) { n++; vu++; if (ecart(s.q, X) > 1e-6) ko.push('posture fausse : ' + nom); } } return vu; };
  // sens opposé : coude bas refusé par la butée de l'axe 5, jamais une autre pose rendue sans rien dire
  [[300, 0, 540, 0, 0, 180], [180, 0, 780, 0, 0, 180], [240, 0, 720, 0, 0, 180]].forEach(X => { const nom = X.slice(0, 3).join(' '); juste(X, nom); const s = solveIK(R, X, bras(2), R.q0); if (s.q || !/axe 5/.test(s.err) || !/180/.test(s.err)) ko.push('pas refusée : ' + nom); });
  // même sens : q5 = 0, la posture existe et reste rendue
  [[0, 20, -10, 0, 0, 0], [25, -15, 20, 40, 0, -30], [-60, 40, -35, -20, 0, 75]].forEach(q => { const nom = 'q = ' + q.join(' '); if (!juste(R.fk(q).op, nom)) ko.push('aucune posture : ' + nom); });
  add('MGI du 6 axes : outil dans l’axe de l’avant-bras, posture juste ou refusée', !ko.length, ko.slice(0, 3).join(' ; ') || n + ' postures justes, 3 refusées (q₅ = 180°)');
});

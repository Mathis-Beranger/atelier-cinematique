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
  if (W) return [W.def.title, W.done ? 'Poste réussi. Change un point ou la vitesse pour gagner du temps de cycle.' : W.def.short];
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

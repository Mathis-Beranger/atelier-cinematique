// =====================================================================
// 7. Navigation et boucle
// =====================================================================
function setView() { if (T.op) opEnter(); else goView('iso', true); }
function resetPiece() { if (!T.piece) return; Object.assign(T.piece, { x: TRAY[0], y: TRAY[1], z: 40, held: false }); SCARA.grip = 0; }
function selectRobot(id) {
  if (cur && cur.hitOn) hitFx(cur, null);
  if (playing) { playing.t0 = -1e9; stepPlay(performance.now()); }
  cur = byId[id]; hot = null; hoverCfg = null; JOG.dir = null; JOG.info = null; NULLRUN = null;
  robotMontrer(cur);                                         // pas encore construit : il l'est ici ; site : ses modèles passent devant les autres (09_donnees.js)
  cur.qv = null; cur.gripV = cur.grip;                       // on arrive sur la posture actuelle : pas de reste d'un mouvement quitté en route
  document.querySelectorAll('[data-robot]').forEach(t => t.setAttribute('aria-selected', t.dataset.robot === id));
  setView(cur); buildPanel(cur); refresh();
  try { localStorage.setItem('atelier2-tab', id); } catch (e) {}
}
document.querySelectorAll('[data-robot]').forEach(t => t.addEventListener('click', () => selectRobot(t.dataset.robot)));
$('wsbtn').addEventListener('click', () => { showWS = !showWS; $('wsbtn').setAttribute('aria-pressed', showWS); refresh(); });
$('recenter').addEventListener('click', () => setView(cur));
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => goView(b.dataset.view)));
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return;
  const k = '12345'.indexOf(e.key); if (k >= 0 && e.key.length === 1) { goView(k === 4 ? 'operateur' : VIEW_KEYS[k]); e.preventDefault(); }
  if (e.key === 'Escape' && T.op && tourI < 0 && !$('settings').open) goView('iso');
});
function setTheme(t) { theme = t; document.documentElement.dataset.theme = t; tokClear(); $('themebtn').setAttribute('aria-pressed', t === 'dark'); applyTheme(); refresh(); }
$('themebtn').setAttribute('aria-pressed', theme === 'dark');
$('themebtn').addEventListener('click', () => { setTheme(theme === 'dark' ? 'light' : 'dark'); try { localStorage.setItem('atelier2-theme', theme); } catch (e) {} });
$('keepbtn').addEventListener('click', () => $('keep').showModal());
document.addEventListener('click', e => { const st = $('settings'); if (st.open && !st.contains(e.target)) st.open = false; });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && $('settings').open) $('settings').open = false; });
$('skbtn').addEventListener('click', () => { schema = !schema; $('skbtn').setAttribute('aria-pressed', schema); });
$('ecbtn').addEventListener('click', () => { ecorche = !ecorche; $('ecbtn').setAttribute('aria-pressed', ecorche); });
// ?test : tests intégrés, à lancer avant et après chaque modification. Graine fixe : les mêmes postures à chaque fois.
// MGD → MGI, configurations, hors de portée, repères outil, lois de mouvement, orientations, jacobienne. Résultats dans une carte et dans window.__test.
function selfTestRun() {
  const out = [], t0 = performance.now();
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const U = (a, b) => a + (b - a) * rnd();
  const add = (groupe, nom, ok, detail) => out.push({ groupe, nom, ok: !!ok, detail: detail || '' });
  const angErr = (a, b) => Math.abs(wrap180(a - b));
  const randQ = R => R.joints.map(j => U(j.min, j.max));
  const opErr = (R, a, b) => a.reduce((m, v, i) => Math.max(m, (R.ops[i] && R.ops[i].unit === 'mm') ? Math.abs(v - b[i]) : angErr(v, b[i])), 0);
  const N = 2000;
  ROBOTS.forEach(R => {
    const g = R.name;
    try { const e = robotContractErrors(R, false); add(g, 'Contrat du robot', !e.length, e.length ? e.join(' ; ') : 'complet'); } catch (e) { add(g, 'Contrat du robot', false, e.message); }
    let ok = 0, fkKo = 0, ikKo = 0, mx = 0, same = 0, msg = '';
    for (let n = 0; n < N; n++) {
      const q = randQ(R), f = fkOK(R, q); if (f.err) { fkKo++; continue; }
      const r = solveIK(R, f.op, R.detectCfg ? R.detectCfg(q) : {}, q);
      if (r.err) { ikKo++; msg = msg || String(r.err); continue; }
      const e = opErr(R, f.op, R.fk(r.q).op); if (e > mx) mx = e;
      if (r.q.every((v, k) => (R.joints[k].R ? angErr(v, q[k]) : Math.abs(v - q[k])) < 1e-6)) same++;
      ok++;
    }
    add(g, 'MGD puis MGI : même pose de l’outil', ok > 0 && !ikKo && mx < 1e-6, ok + ' postures, écart max ' + mx.toExponential(1) + (ikKo ? ' · ' + ikKo + ' échecs du MGI : ' + msg : '') + (fkKo ? ' · ' + fkKo + ' postures sans MGD ignorées' : ''));
    add(g, 'MGI avec la configuration d’origine : même posture', ok > 0 && same === ok, same + ' / ' + ok);
    let far = 0, tried = 0;
    for (let n = 0; n < 50; n++) { const f = fkOK(R, randQ(R)); if (f.err) continue; tried++; const op = f.op.map((v, i) => R.ops[i] && R.ops[i].unit === 'mm' ? v * 10 + Math.sign(v || 1) * 5000 : v); if (solveIK(R, op, R.detectCfg ? R.detectCfg(R.q0) : {}, R.q0).err) far++; }
    add(g, 'Hors de portée : le MGI refuse', tried > 0 && far === tried, far + ' / ' + tried + ' refus');
    if (R.toolR) { let bad = 0, w = ''; for (let n = 0; n < 300; n++) { const q = randQ(R); if (fkOK(R, q).err) continue; const e = rotationError(R.toolR(q)); if (e) { bad++; w = w || e; } } add(g, 'Repère outil : vraie rotation', !bad, bad ? bad + ' échecs : ' + w : 'det = +1, orthonormé'); }
    if (R.vmax && R.amax) {
      let worst = 0, low = 1, longer = 0, cnt = 0, ends = 0;
      const pv = (R.law && R.law.vJ || 100) / 100, pa = (R.law && R.law.aJ || 100) / 100;
      for (let n = 0; n < 60; n++) {
        const a = randQ(R), b = randQ(R); if (fkOK(R, a).err || fkOK(R, b).err) continue; cnt++;
        const tp = timeLaw(R, [a, b], 'trap', 'J'), tt = timeLaw(R, [a, b], 'tri', 'J'); let pk = 0;
        tp.samples.forEach(s => s.qd.forEach((v, k) => { pk = Math.max(pk, Math.abs(v) / (R.vmax[k] * pv), Math.abs(s.qdd[k]) / (R.amax[k] * pa)); }));
        worst = Math.max(worst, pk); low = Math.min(low, pk);
        if (tt.T >= tp.T - 1e-9) longer++;
        const S = tp.samples, z = S[S.length - 1].q; if (z.every((v, k) => Math.abs(v - b[k]) < 1e-6) && S[0].q.every((v, k) => Math.abs(v - a[k]) < 1e-6)) ends++;
      }
      add(g, 'MoveJ trapèze : vitesses et accélérations sous les maximums', cnt > 0 && worst <= 1 + 1e-6, 'pic ' + (worst * 100).toFixed(2) + ' % du maximum, ' + cnt + ' mouvements');
      add(g, 'MoveJ trapèze : un maximum est atteint (temps minimal)', cnt > 0 && low > 0.97, 'pic le plus bas ' + (low * 100).toFixed(1) + ' %');
      add(g, 'MoveJ : départ en A, arrivée en B', cnt > 0 && ends === cnt, ends + ' / ' + cnt);
      add(g, 'Triangle jamais plus rapide que trapèze', cnt > 0 && longer === cnt, longer + ' / ' + cnt);
    } else add(g, 'Lois de mouvement du robot', false, 'vmax / amax absents');
  });
  { const v = 0.4, a = 1.3, T = 1 / v + v / a, s = sLaw('trap', T, v, a), h = 1e-5; let ec = 0, ev = 0;
    for (let k = 1; k < 400; k++) { const t = T * k / 400, d = (s(t + h)[0] - s(t - h)[0]) / (2 * h); ec = Math.max(ec, Math.abs(d - s(t)[1])); ev = Math.max(ev, s(t)[1]); }
    add('Lois de mouvement', 'Trapèze : s(0) = 0, s(T) = 1', Math.abs(s(0)[0]) < 1e-12 && Math.abs(s(T)[0] - 1) < 1e-9, 's(T) = ' + s(T)[0].toFixed(9));
    add('Lois de mouvement', 'Trapèze : ṡ est bien la dérivée de s', ec < 1e-4, 'écart max ' + ec.toExponential(1));
    add('Lois de mouvement', 'Trapèze : palier à Vmax', Math.abs(ev - v) < 1e-9, 'ṡ max = ' + ev.toFixed(6) + ' pour ' + v);
    const tv = 0.8, Tt = 2 / tv, st = sLaw('trap', Tt, tv, tv * tv);
    add('Lois de mouvement', 'Triangle : mi-course à mi-temps', Math.abs(st(Tt / 2)[0] - 0.5) < 1e-9, 's(T/2) = ' + st(Tt / 2)[0].toFixed(9)); }
  { let e1 = 0, e2 = 0;
    for (let n = 0; n < 500; n++) { const m = abcToR(U(-180, 180), U(-89, 89), U(-180, 180)), m2 = abcToR(...rToABC(m)), m3 = qToR(rToQ(m)); m.forEach((v, i) => { e1 = Math.max(e1, Math.abs(v - m2[i])); e2 = Math.max(e2, Math.abs(v - m3[i])); }); }
    add('Orientations', 'Rz, Ry, Rx → matrice → Rz, Ry, Rx', e1 < 1e-9, 'écart max ' + e1.toExponential(1));
    add('Orientations', 'Matrice → quaternion → matrice', e2 < 1e-9, 'écart max ' + e2.toExponential(1)); }
  { let e = 0; for (let n = 0; n < 300; n++) { const q = randQ(R2), J = jacXY(R2, q), d = J[0][0] * J[1][1] - J[0][1] * J[1][0], th = R2.L1 * R2.L2 * Math.sin(q[1] * DEG); e = Math.max(e, Math.abs(d - th) / (R2.L1 * R2.L2)); }
    add('Jacobienne', 'Plan 2R : det J = L₁·L₂·sin θ₂', e < 1e-5, 'écart relatif max ' + e.toExponential(1)); }
  return { out, ms: performance.now() - t0 };
}
// Ateliers : pour chacun, le programme exemple est joué sur une horloge simulée (pas de 20 ms, collisions vérifiées à chaque pas), puis les objectifs sont relus.
// L'état de l'élève (programmes, ateliers réussis, postures, atelier ouvert) est sauvegardé avant et remis après.
// Sauvegarde l'état de l'élève ; rend la fonction qui le remet en place
function selfTestEtat() {
  const S = { cur: cur.id, done: JSON.stringify(WK_DONE), prgOpen, R: ROBOTS.map(R => ({ R, q: R.q.slice(), mode: R.mode, target: R.target && R.target.slice(), cfg: R.cfg && { ...R.cfg }, wk: R.wk ? WORKS[R.id].indexOf(R.wk.def) : -1, progs: R.progs, ptN: R.ptN, prgMsg: R.prgMsg, hit: R.hitStop })) };
  let ls = null; try { ls = localStorage.getItem('atelier2-wk'); } catch (e) {}
  return () => {
    playing = null;
    S.R.forEach(s => { const R = s.R; R.progs = s.progs; R.ptN = s.ptN; R.prgMsg = s.prgMsg; R.hitStop = s.hit; if (R.wk) wkClose(R); if (s.wk >= 0) wkOpen(R, s.wk); R.q = s.q; R.mode = s.mode; R.target = s.target; R.cfg = s.cfg; R.err = null; R.prgVer = (R.prgVer || 0) + 1; });
    Object.keys(WK_DONE).forEach(k => delete WK_DONE[k]); Object.assign(WK_DONE, JSON.parse(S.done)); prgOpen = S.prgOpen;
    try { if (ls === null) localStorage.removeItem('atelier2-wk'); else localStorage.setItem('atelier2-wk', ls); } catch (e) {}
    selectRobot(S.cur); buildPanel(cur); refresh();
  };
}
function selfTestWorkshops(out) {
  const remettre = selfTestEtat();
  try {
    for (const R of ROBOTS) {
      selectRobot(R.id); R.progs = JSON.parse(JSON.stringify(R.progs || {})); R.ptN = { ...(R.ptN || {}) };
      WORKS[R.id].forEach((d, i) => {
        const nom = 'Programme exemple : ' + d.title;
        try {
          if (R.wk) wkClose(R); wkOpen(R, i); wkDemo(R);
          if (R.prgMsg && R.prgMsg.bad) return out.push({ groupe: 'Ateliers · ' + R.name, nom, ok: false, detail: R.prgMsg.text.replace(/<[^>]+>/g, '') });
          R.hitStop = null; runProg(R); let k = 0, c = playing ? playing.t0 : 0;
          while (playing && playing.R === R && k < 20000) { c += 20; stepPlay(c); k++; }
          playing = null; const W = R.wk, g = W.def.goals(R, W), ko = g.filter(x => !x.ok);
          const bad = R.hitStop ? 'collision : ' + R.hitStop.msg : R.prgMsg && R.prgMsg.bad ? R.prgMsg.text.replace(/<[^>]+>/g, '') : ko.map(x => x.t.replace(/<[^>]+>/g, '')).join(' ; ');
          out.push({ groupe: 'Ateliers · ' + R.name, nom, ok: !bad && g.length > 0, detail: bad || (g.length > 1 ? g.length + ' objectifs atteints' : 'objectif atteint') });
        } catch (e) { out.push({ groupe: 'Ateliers · ' + R.name, nom, ok: false, detail: e.message }); }
      });
      if (R.wk) wkClose(R);
    }
  } finally { remettre(); }
}
// Animations : sans attendre en temps réel, des images de T.dt millisecondes sont simulées par la vraie synchronisation de la scène (syncScene).
// En mouvement réduit (réglage du système), posture et pince sautent directement à la consigne : c'est alors ce qui est attendu.
function selfTestImage(ms) { T.dt = ms; syncScene(); }
// Robot affiché, hors atelier et hors trajectoire, posé sur sa posture d'origine
function selfTestPret(id) {
  selectRobot(id); const R = cur; if (R.wk) wkClose(R); playing = null; R.mode = 'joint'; R.err = null; R.q = R.q0.slice(); R.qv = null; R.grip = R.gripV = 0; R.gripFx = null;
  selfTestImage(16); return R;
}
// Joue le programme exemple de l'atelier ouvert, une image toutes les 20 ms simulées ; voir(k) est appelé après chaque image
function selfTestCycle(R, voir) {
  wkDemo(R); R.hitStop = null; selfTestImage(20); runProg(R); let c = playing ? playing.t0 : 0, k = 0;
  while (playing && playing.R === R && k < 20000) { c += 20; stepPlay(c); selfTestImage(20); voir(++k); }
  return k;
}
function selfTestAnim(out) {
  const essai = (groupe, nom, f) => {
    let r; try { r = f(); } catch (e) { r = [false, e.message]; }
    out.push({ groupe: 'Animations · ' + groupe, nom, ok: !!r[0], detail: r[1] || '' });
  };
  if (!T.ok) return essai('Scène', 'Tests d’animation', () => [false, 'pas de WebGL : scène absente']);
  const remettre = selfTestEtat(), dt0 = T.dt;
  try {
    ROBOTS.forEach(({ id, name }) => essai(name, 'Suivi de posture : arrivée exacte, sans saut ni dépassement', () => {
      const R = selfTestPret(id), de = R.q.slice(), direct = CALM.matches || !!R.poseErr;      // le Delta n'affiche que des postures contrôlées : R.q tel quel
      const but = R.q.map((v, i) => { const J = R.joints[i], d = (J.max - J.min) * (R.poseErr ? 0.03 : 0.25); return v + d <= J.max ? v + d : v - d; });
      R.q = but.slice();
      let n = 0, nan = 0, dehors = 0, vite = 0, exact = false;
      while (!exact && n < 800) {
        const avant = R.qv.slice(); selfTestImage(16); n++;
        R.qv.forEach((x, i) => {
          if (!Number.isFinite(x)) nan++;
          if (x < Math.min(de[i], but[i]) - 1e-9 || x > Math.max(de[i], but[i]) + 1e-9) dehors++;
          vite = Math.max(vite, Math.abs(x - avant[i]) / (R.vmax[i] * 0.016));
        });
        exact = R.qv.every((x, i) => x === but[i]);
      }
      const doux = direct ? n === 1 : n >= 10 && vite <= 1;
      return [exact && !nan && !dehors && doux, n + ' images' + (direct ? ' (affichage direct)' : ', pas max ' + (vite * 100).toFixed(0) + ' % de vmax') + (nan ? ', NaN' : '') + (dehors ? ', dépassement' : '') + (exact ? '' : ', consigne non atteinte')];
    }));
    ROBOTS.filter(R => R.body.grip).forEach(({ id, name }) => essai(name, 'Pince : course progressive, finie en 0,25 s', () => {
      const R = selfTestPret(id), mesures = [1, 0].map(but => {
        R.grip = but; let t = 0, milieu = 0;
        while (R.gripV !== but && t < 1000) { selfTestImage(10); t += 10; if (R.gripV > 0.05 && R.gripV < 0.95) milieu++; }
        return { t, milieu, fin: R.gripV === but };
      });
      return [mesures.every(m => m.fin && (CALM.matches ? m.t <= 10 : m.t >= 240 && m.t <= 270 && m.milieu >= 8)), 'fermeture ' + mesures[0].t + ' ms, ouverture ' + mesures[1].t + ' ms'];
    }));
    for (const { id } of ROBOTS) WORKS[id].forEach((def, i) => {
      if (!def.objs.length) return;
      essai('Pièces saisies', def.title, () => {
        const R = selfTestPret(id); wkOpen(R, i);
        const ou = m => { const e = m.matrix.elements; return [e[12], e[13], e[14]]; };
        let avant = null, tenu = null, prises = 0, deposes = 0, saut = 0, chute = 0;
        const depuis = [];                                          // images écoulées depuis la dépose de chaque pièce
        selfTestCycle(R, () => {
          const P = R.wk.meshes.map(ou), H = R.wk.objs.map(o => !!o.held);
          if (avant) H.forEach((h, n) => {
            const d = dist(P[n], avant[n]);
            if (h !== tenu[n]) { if (h) prises++; else deposes++; saut = Math.max(saut, d); depuis[n] = h ? 99 : 0; }
            else if (!h && depuis[n]++ < 8) chute = Math.max(chute, d);
          });
          avant = P; tenu = H;
        });
        return [prises > 0 && deposes > 0 && saut <= 1 && chute <= 25, prises + ' prises, ' + deposes + ' déposes, saut max ' + saut.toFixed(2) + ' mm, puis ' + chute.toFixed(1) + ' mm par image au plus'];
      });
    });
    [['r6', 'palette'], ['delta', 'chocolats']].forEach(([id, wk]) => essai(byId[id].name, 'Cycle d’atelier : nombre de géométries stable', () => {
      const R = selfTestPret(id); wkOpen(R, WORKS[id].findIndex(d => d.id === wk));
      const compte = () => { selfTestCycle(R, k => { if (k % 120 === 0) T.renderer.render(T.scene, T.camera); }); T.renderer.render(T.scene, T.camera); return T.renderer.info.memory.geometries; };
      compte();                                                     // premier cycle : tout ce qui se crée à la demande
      const a = compte(), b = compte();
      return [a > 0 && a === b, a + ' puis ' + b + ' géométries en mémoire'];
    }));
    // Écorché : deux roues en prise tournent dans le rapport inverse de leurs nombres de dents (couple conique 28 / 13 du poignet, bloc ABB du Delta 16 / 90 puis 13 / 66)
    const roues = (id, noms, bouge) => {
      ecorche = true; const R = selfTestPret(id), lire = () => noms.map(n => R.kit.spin.filter(s => s.nom === n).map(s => s.o.rotation[s.axe || 'z']));
      const a = lire(); bouge(R); R.qv = null; selfTestImage(16); const b = lire();
      return b.map((l, i) => l.map((v, j) => v - a[i][j]));
    };
    const ec0 = ecorche;
    try {
      essai('Écorché', 'Renvoi conique : rapport inverse des dents', () => {
        // axe 6 seul : renvoi 1:1 du moteur, courroie 16/35, roue de 28 dents de l'arbre de l'axe 6 contre le pignon de sortie de 13
        const [p, a, m, n, r, s] = roues('r6', ['conique6.pignon', 'conique6.roue', 'courroie6.motrice', 'courroie6.menee', 'conique.roue', 'conique.sortie'], R => { R.q = R.q.map((v, i) => i === 5 ? v + 10 : v); }).map(l => Math.abs(l[0]));
        const ok = p > 0.01 && Math.abs(p - a) < 1e-9 && Math.abs(a - m) < 1e-9 && Math.abs(16 * m - 35 * n) < 1e-9 && Math.abs(n - r) < 1e-9 && Math.abs(28 * r - 13 * s) < 1e-9;
        return [ok, 'moteur ' + (p / DEG).toFixed(2) + '°, poulie de 35 dents ' + (n / DEG).toFixed(2) + '°, roue ' + (r / DEG).toFixed(2) + '°, sortie ' + (s / DEG).toFixed(2) + '°'];
      });
      essai('Écorché', 'Bloc ABB du Delta : les deux étages d’engrenages droits en prise', () => {
        const [e, m, s] = roues('delta', ['bloc.in', 'bloc.inter', 'bloc.out'], R => { R.q = R.q.map(v => v + 4); });
        // trois blocs, plusieurs pièces par arbre ; les trois bras tournent de 4° : chaque arbre a le même angle dans les trois blocs.
        // Engrènements extérieurs : Z1·Δ(moteur) = −Z2·Δ(intermédiaire), Z3·Δ(intermédiaire) = −Z4·Δ(sortie)
        const B = MECA.bloc, un = l => l.length && l.length % 3 === 0 && l.every(v => Math.abs(v - l[0]) < 1e-9);
        const ok = un(e) && un(m) && un(s) && Math.abs(s[0]) > 0.01 && Math.abs(B.Z1 * e[0] + B.Z2 * m[0]) < 1e-9 && Math.abs(B.Z3 * m[0] + B.Z4 * s[0]) < 1e-9;
        return [ok, `${e.length} pièces du moteur, ${m.length} de l’arbre intermédiaire, ${s.length} de la sortie ; sortie ${(s[0] / DEG).toFixed(2)}°, moteur ${((e[0] || 0) / DEG).toFixed(1)}°`];
      });
    } finally { ecorche = ec0; selfTestImage(16); }
  } finally { T.dt = dt0; remettre(); }
}
// Labos de physique : chacun est ouvert depuis l'inspecteur, puis chacun de ses essais tout prêts, avec quelques images à chaque fois.
// Une exception dans un clic ne remonte pas à l'appelant : elle est relevée sur la fenêtre.
function selfTestLabos(out) {
  const add = (nom, ok, detail) => out.push({ groupe: 'Labos de physique', nom, ok: !!ok, detail: detail || '' });
  if (!T.ok) return add('Ouverture des labos', false, 'pas de WebGL');
  const cles = Object.keys(PHYS_LABS), erreurs = [], noter = e => erreurs.push(e.message);
  add('Les 19 labos sont enregistrés', cles.length === 19, cles.length + ' labos');
  window.addEventListener('error', noter);
  try {
    inspOpen(cur);
    for (const id of cles) {
      const L = PHYS_LABS[id], S0 = L.S; let essais = 0, ou = 'ouverture', faux = '';
      erreurs.length = 0;
      try {
        const images = () => { for (let k = 0; k < 2; k++) L.frame(0.016, performance.now()); const v = $('physB').querySelector('.pm-val'); if (!faux && /NaN|undefined|Infinity/.test(v ? v.textContent : '')) faux = ou + ' : valeur invalide affichée'; };
        physOpen(id, inspPhysCtx(null)); if (!PHYS.on || PHYS.lab !== L) throw new Error('le labo ne s’ouvre pas');
        images();
        const n = $('physB').querySelectorAll('.pm-pre button[data-p]').length;
        for (let i = 0; i < n && !erreurs.length; i++) {
          const b = $('physB').querySelector(`.pm-pre button[data-p="${i}"]`); ou = 'essai « ' + b.textContent + ' »';
          b.click(); images(); essais++;
        }
      } catch (e) { erreurs.push(e.message); }
      L.S = S0;
      add((L.nav || L.t) + ' : ouverture et essais sans exception', !erreurs.length && !faux && essais > 0, erreurs.length ? ou + ' : ' + erreurs[0] : faux || essais + ' essais');
    }
  } finally { window.removeEventListener('error', noter); physClose(); inspClose(); }
}
function selfTest() {
  let res; const t0 = performance.now(); try { res = selfTestRun(); } catch (e) { res = { out: [{ groupe: 'Tests', nom: 'Exécution des tests', ok: false, detail: e.message }], ms: 0 }; }
  try { selfTestWorkshops(res.out); } catch (e) { res.out.push({ groupe: 'Ateliers', nom: 'Exécution des tests d’ateliers', ok: false, detail: e.message }); }
  const rendu = T.ok && { px: T.renderer.getPixelRatio(), ombres: T.renderer.shadowMap.autoUpdate };      // on teste des états, pas des pixels : rendu allégé (utile sans GPU)
  if (rendu) { T.renderer.setPixelRatio(0.25); T.renderer.shadowMap.autoUpdate = false; }
  try { selfTestAnim(res.out); } catch (e) { res.out.push({ groupe: 'Animations', nom: 'Exécution des tests d’animation', ok: false, detail: e.message }); }
  try { selfTestLabos(res.out); } catch (e) { res.out.push({ groupe: 'Labos de physique', nom: 'Exécution des tests des labos', ok: false, detail: e.message }); }
  if (rendu) { T.renderer.setPixelRatio(rendu.px); T.renderer.shadowMap.autoUpdate = rendu.ombres; T.renderer.shadowMap.needsUpdate = true; }
  try { selfTestFind(res.out); } catch (e) { res.out.push({ groupe: 'Recherche', nom: 'Exécution du test de la recherche', ok: false, detail: e.message }); }
  res.ms = performance.now() - t0;
  const { out, ms } = res, ko = out.filter(o => !o.ok), nb = out.length - ko.length;
  window.__test = { reussis: nb, total: out.length, ms: Math.round(ms), echecs: ko, resultats: out };
  (ko.length ? console.error : console.log)('Tests intégrés : ' + nb + ' / ' + out.length + ' réussis en ' + Math.round(ms) + ' ms' + ko.map(o => '\n✗ ' + o.groupe + ' · ' + o.nom + ' : ' + o.detail).join(''));
  const el = document.createElement('section'); el.className = 'card'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Tests intégrés');
  el.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:60;width:min(720px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;padding:16px 18px;font-size:13px';
  el.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px"><b style="font-size:15px;color:var(${ko.length ? '--bad-ink' : '--ok-ink'})">${ko.length ? ko.length + (ko.length > 1 ? ' échecs' : ' échec') : 'Tout est vert'} · ${nb} / ${out.length} tests · ${fr(ms / 1000, 2)} s</b><button type="button" class="ghostbtn">Fermer</button></div>`
    + [...new Set(out.map(o => o.groupe))].map(g => { const l = out.filter(o => o.groupe === g), k = l.filter(o => !o.ok).length;
      return `<details ${k ? 'open' : ''} style="border-top:1px solid var(--line);padding:6px 0"><summary style="cursor:pointer;font-weight:600">${g} <span style="color:var(${k ? '--bad-ink' : '--mute'});font-weight:500">${l.length - k} / ${l.length}</span></summary>`
        + l.map(o => `<div style="display:grid;grid-template-columns:18px minmax(0,1fr);gap:2px 6px;padding:3px 0"><b style="color:var(${o.ok ? '--ok-ink' : '--bad-ink'})">${o.ok ? '✓' : '✗'}</b><span>${o.nom}<br><small style="color:var(--mute)">${o.detail}</small></span></div>`).join('') + '</details>'; }).join('');
  el.querySelector('button').addEventListener('click', () => el.remove());
  document.body.appendChild(el);
}
// ?debug : 500 postures aléatoires par robot, écart entre le nœud « tcp » du modèle 3D et fk(q).tip,
// puis pour le trièdre outil affiché : position ↔ tip et orientation monde ↔ toolR(q) (plus grand écart sur les 9 éléments de la matrice, sans unité ; seuil 1e-6)
function debugTCP() {
  if (!T.ok) return;
  const v = new THREE.Vector3(), out = {}, N = 500;
  ROBOTS.forEach(R => {
    const node = R.body.root.getObjectByName('tcp'); let mx = 0, sm = 0, px = 0, rx = 0, skip = 0; const ck = {};
    for (let n = 0; n < N; n++) {
      const q = R.joints.map(J => J.min + Math.random() * (J.max - J.min)), F = fkOK(R, q);
      if (F.err) { skip++; continue; }                             // posture impossible (le MGD échoue) : sautée, mais comptée
      const p = F.tip, Rt = R.toolR(q);
      R.body.set(q); R.g3.updateMatrixWorld(true); node.getWorldPosition(v);
      const d = Math.hypot(v.x - p[0], v.y - p[1], v.z - p[2]); mx = Math.max(mx, d); sm += d;
      const e = R.frameTool.matrixWorld.elements;                  // colonne-majeur : l'élément (ligne i, colonne j) est e[4j + i]
      px = Math.max(px, Math.hypot(e[12] - p[0], e[13] - p[1], e[14] - p[2]));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rx = Math.max(rx, Math.abs(e[4 * j + i] - Rt[3 * i + j]));
      // Contrôles propres au modèle (facultatif) : R.body.check(q) rend des écarts nommés { id, label, v, unit } ; on garde le plus grand de chaque
      if (R.body.check) for (const c of R.body.check(q)) { const k = ck[c.id] || (ck[c.id] = { label: c.label, unit: c.unit, max: 0 }); k.max = Number.isFinite(c.v) ? Math.max(k.max, c.v) : Infinity; }
    }
    const ok = N - skip, moy = ok > 0 ? sm / ok : 0;
    R.body.set(R.q); out[R.id] = { max: mx, moy, outilPos: px, outilRot: rx };
    if (skip) { out[R.id].ignorees = skip; console.log(`${R.name} : ${skip} postures impossibles sur ${N} ignorées (le MGD échoue).`); }
    if (R.body.check) { out[R.id].controles = ck; for (const id in ck) console.log(`${R.name} : ${ck[id].label} : écart max ${ck[id].max.toExponential(2)}${ck[id].unit ? ' ' + ck[id].unit : ''}`); }
    console.log(`TCP ${R.name} : écart max ${mx.toExponential(2)} mm, moyenne ${moy.toExponential(2)} mm sur ${ok} postures ; repère outil : position ${px.toExponential(2)} mm, orientation ${rx.toExponential(2)}`);
  });
  window.__debug = out;
  const el = $('dbg'); el.hidden = false;
  el.innerHTML = '<b>?debug</b> · écart nœud tcp ↔ fk(q) sur 500 postures<br>' + ROBOTS.map(R => `${R.name} : max <b class="${out[R.id].max < 1 ? '' : 'bad'}">${out[R.id].max.toExponential(1)} mm</b>, moy. ${out[R.id].moy.toExponential(1)} mm${out[R.id].ignorees ? ` (${out[R.id].ignorees} postures impossibles ignorées)` : ''}`).join('<br>')
    + '<br>repère outil ↔ fk(q).tip et toolR(q)<br>' + ROBOTS.map(R => `${R.name} : position <b class="${out[R.id].outilPos < 1 ? '' : 'bad'}">${out[R.id].outilPos.toExponential(1)} mm</b>, orientation <b class="${out[R.id].outilRot < 1e-6 ? '' : 'bad'}">${out[R.id].outilRot.toExponential(1)}</b>`).join('<br>')
    + ROBOTS.filter(R => out[R.id].controles).map(R => `<br>${R.name}, modèle 3D vs formules (500 postures)` + Object.values(out[R.id].controles).map(c => `<br>${c.label} : <b class="${c.max <= (c.unit === 'mm' ? 1e-6 : 1e-9) ? '' : 'bad'}">${c.max.toExponential(1)}${c.unit ? ' ' + c.unit : ''}</b>`).join('')).join('')
    + '<br><span id="dbgq"></span>';
  T.dbgQ = true;
}
// ?debug : une ligne de qualité, rafraîchie une fois par seconde (le calcul n'existe que si ?debug est présent)
function dbgQuality(now, raw) {
  T.dbgN = (T.dbgN || 0) + 1;
  if (now - (T.dbgT || now) < 1000) { if (!T.dbgT) T.dbgT = now; return; }
  const fps = T.dbgN * 1000 / (now - T.dbgT); T.dbgN = 0; T.dbgT = now;
  const b = T.renderer.getDrawingBufferSize(T.dbgV || (T.dbgV = new THREE.Vector2())), s = T.qs;
  $('dbgq').textContent = `qualité ${s.level}${T.quality === 'auto' ? ' (auto)' : T.qForced ? ' (URL)' : ''} · pixelRatio ${s.pixelRatio.toFixed(2)} · tampon ${b.x}×${b.y} px · ombres ${s.shadowSize}² · ${fps.toFixed(0)} img/s`;
}
$('quality').addEventListener('change', e => setQuality(e.target.value));
window.addEventListener('resize', resize3D);
// Les polices arrivent après le premier rendu (display=swap) : la largeur des étiquettes change alors sans que leur texte change.
// On oublie donc les tailles mises en cache, placeFrameLabels les relit à l'image suivante.
if (document.fonts) {
  const stale = () => { for (const L of T.labels) L.mk = -1; };
  document.fonts.ready.then(stale); document.fonts.addEventListener('loadingdone', stale);
}

// =====================================================================
// 7. Navigation et boucle
// =====================================================================
function setView() { if (T.op) opEnter(); else goView('iso', true); }
function resetPiece() { if (!T.piece) return; Object.assign(T.piece, { x: TRAY[0], y: TRAY[1], z: 40, held: false }); SCARA.grip = 0; }
function selectRobot(id) {
  if (cur && cur.hitOn) hitFx(cur, null);
  if (playing) { if (playing.prog) prgStop(playing.R); else { playing.t0 = -1e9; stepPlay(performance.now()); } }      // un programme quitté en route s'arrête où il en est : il n'a pas réussi
  cur = byId[id]; hot = null; hoverCfg = null; JOG.dir = null; JOG.info = null; NULLRUN = null;
  robotMontrer(cur);                                         // pas encore construit : il l'est ici ; site : ses modèles passent devant les autres (09_donnees.js)
  cur.qv = null; cur.gripV = cur.grip;                       // on arrive sur la posture actuelle : pas de reste d'un mouvement quitté en route
  $('robotsel').value = id;
  setView(cur); buildPanel(cur); refresh();
  memoriser('atelier2-tab', id);
}
$('robotsel').addEventListener('change', e => { selectRobot(e.target.value); e.target.blur(); });
$('wsbtn').addEventListener('click', () => { showWS = !showWS; $('wsbtn').setAttribute('aria-pressed', showWS); refresh(); });
$('wsleg').addEventListener('click', e => { if (!e.target.closest('[data-wsd]')) return; $('wsleg').classList.toggle('plus'); refresh(); const b = $('wsleg').querySelector('[data-wsd]'); if (b) b.focus({ preventScroll: true }); });      // légende de l'espace de travail : explications montrées ou repliées
$('recenter').addEventListener('click', () => setView(cur));
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => goView(b.dataset.view)));
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return;
  // 1 à 5. Rangée du haut : la touche elle-même (e.code), un clavier AZERTY y donne & é " ' ( ; pavé numérique, ou Maj en AZERTY : le chiffre
  const c = (!e.shiftKey && /^Digit[1-5]$/.test(e.code) ? e.code.slice(5) : e.key) || '', k = c.length === 1 ? '12345'.indexOf(c) : -1; if (k >= 0) { goView(k === 4 ? 'operateur' : VIEW_KEYS[k]); e.preventDefault(); }
  if (e.key !== 'Escape' || $('settings').open) return;
  if (T.op) goView('iso'); else if (UI.ecran === 'programme' && playing && playing.prog) prgStop(cur);      // Échap : quitter la vue de l'opérateur, sinon arrêter le cycle
});
// Raccourcis à une touche (1 à 5, /, lettres de la télécommande) : Plus › Raccourcis à une touche les coupe, pour la commande vocale et les appuis involontaires (WCAG 2.1.4). Ils sont tous écoutés
// par la fenêtre : la touche est arrêtée juste avant. Les lignes de réglage, où un chiffre sert à écrire la valeur, l'ont déjà reçue ; les flèches, Ctrl + K et Échap restent.
let TOUCHES = true; try { TOUCHES = localStorage.getItem('atelier2-touches') !== '0'; } catch (e) {}
const touchesSync = () => $('touchbtn').setAttribute('aria-pressed', TOUCHES);
$('touchbtn').addEventListener('click', () => { TOUCHES = !TOUCHES; memoriser('atelier2-touches', TOUCHES ? '1' : '0'); touchesSync(); }); touchesSync();
document.addEventListener('keydown', e => { if (!TOUCHES && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation(); });
function setTheme(t) { theme = t; document.documentElement.dataset.theme = t; tokClear(); $('themebtn').setAttribute('aria-pressed', t === 'dark'); applyTheme(); refresh(); }
$('themebtn').setAttribute('aria-pressed', theme === 'dark');
$('themebtn').addEventListener('click', () => { setTheme(theme === 'dark' ? 'light' : 'dark'); memoriser('atelier2-theme', theme); });
$('keepbtn').addEventListener('click', () => $('keep').showModal());
document.addEventListener('click', e => { const st = $('settings'); if (st.open && !st.contains(e.target)) st.open = false; });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && $('settings').open) $('settings').open = false; });
$('skbtn').addEventListener('click', () => aspectSet(schema ? 'robot' : 'schema'));
$('ecbtn').addEventListener('click', () => aspectSet(ecorche && !schema ? 'robot' : 'ecorche'));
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
  selfTestQualite(add);
  return { out, ms: performance.now() - t0 };
}
// Qualité du rendu : réglages par niveau, classe de machine, palier de départ, et le régulateur du mode Auto joué sur des machines simulées (fonctions pures).
function selfTestQualite(add0) {
  const add = (nom, ok, detail) => add0('Qualité du rendu', nom, ok, detail), P = QUALITY_PALIERS, top = P.length - 1, caps = { maxTex: 16384, maxAniso: 16 }, J = JSON.stringify;
  { const dprs = [1, 1.25, 1.5, 2, 3], egal = dprs.every(d => J(qualitySettings(top, d, 1920, caps, 1080)) === J(qualitySettings('haute', d, 1920, caps, 1080)));
    const h = qualitySettings('haute', 1, 1920, caps, 1080), b = qualitySettings('basse', 2, 1920, caps, 1080), m = qualitySettings('moyenne', 2, 1920, caps, 1080), u = qualitySettings('ultra', 1, 1920, caps, 1080);
    add('Dernier palier du mode Auto = « haute », à l’identique', egal && h.pixelRatio === 2 && h.shadowSize === 4096 && h.aniso === 16 && h.douces && !h.leger, J(h));
    add('Niveaux explicites inchangés', b.pixelRatio === 1 && b.shadowSize === 1024 && b.aniso === 2 && m.pixelRatio === 1.5 && m.shadowSize === 2048 && u.pixelRatio === 2 && u.shadowSize === 8192 && [b, m, u].every(x => x.douces && !x.leger), 'basse × ' + b.pixelRatio + ', moyenne × ' + m.pixelRatio + ', ultra × ' + u.pixelRatio);
    const mono = P.every((x, i) => !i || (x.ratio > P[i - 1].ratio && x.ombres >= P[i - 1].ombres && x.aniso >= P[i - 1].aniso && x.douces >= P[i - 1].douces && x.leger <= P[i - 1].leger));
    const fin = P.every((x, i) => !i || x.ratio * x.ratio / (P[i - 1].ratio * P[i - 1].ratio) < 1.6), mini = qualitySettings('mini', 2, 1920, caps, 1080);
    add('Paliers croissants, par crans fins, plancher allégé', mono && fin && P[0].leger && !P[0].douces && P[0].ratio <= 0.5 && J(mini) === J(qualitySettings(0, 1, 1920, caps, 1080)), P.map(x => x.ratio).join(' · ')); }
  { const cas = [['ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 SUPER (0x00002702) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'forte', 34], ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'forte', 9],
      ['ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'forte', 4.2], ['ANGLE (NVIDIA, NVIDIA GeForce GT 710 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integree'], ['ANGLE (NVIDIA, NVIDIA GeForce MX150 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integree'],
      ['ANGLE (AMD, AMD Radeon RX 7900 XT Direct3D11 vs_5_0 ps_5_0, D3D11)', 'forte', 34], ['ANGLE (AMD, Radeon RX 580 Series Direct3D11 vs_5_0 ps_5_0, D3D11)', 'forte', 4.2], ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164E) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integree'],
      ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00003EA0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integree'], ['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integree'], ['ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'integree'],
      ['ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'faible'], ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'forte', 9],
      ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'logiciel'], ['ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'logiciel'], ['llvmpipe (LLVM 15.0.7, 256 bits)', 'logiciel'],
      ['ANGLE (VMware, VMware SVGA 3D Direct3D11 vs_4_0 ps_4_0, D3D11)', 'faible'], ['ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)', 'forte', 9], ['Apple GPU', 'integree'], ['Mali-G72', 'integree'], ['Adreno (TM) 506', 'faible'], ['', 'integree'], ['Carte Inconnue 3000', 'integree']];
    const ko = cas.filter(([g, c, b]) => { const m = machineClass({ gpu: g, coeurs: 8, memoire: 8, maxTex: 16384 }); return m.classe !== c || (b && m.budget !== b) || !m.pourquoi; }).map(c => c[0].slice(0, 40));
    add('Classe de machine d’après la carte graphique annoncée', !ko.length, ko.length ? 'mal classées : ' + ko.join(' ; ') : cas.length + ' cartes');
    const r = (g, o) => machineClass(Object.assign({ gpu: g, coeurs: 8, memoire: 8, maxTex: 16384 }, o)).classe, rtx = cas[0][0], uhd = cas[8][0];
    add('Indices matériels : rétrogradent d’une classe, jamais le rendu logiciel', r(rtx, { coeurs: 2 }) === 'integree' && r(uhd, { memoire: 2 }) === 'faible' && r(uhd, { maxTex: 2048 }) === 'faible' && r(rtx, { mobile: true }) === 'integree' && r(cas[13][0], { coeurs: 2 }) === 'logiciel' && r('', { coeurs: 2 }) === 'faible' && r(rtx, {}) === 'forte' && machineClass(null).classe === 'integree');
    const dep = (c, b, w, h) => qualityDepart({ classe: c, budget: b || MACHINE_BUDGET[c] }, w, h), i1 = dep('integree', 0, 1920, 1080);
    add('Palier de départ : d’après le nombre de pixels à calculer', dep('logiciel', 0, 800, 600) === 0 && dep('logiciel', 0, 3840, 2160) === 0 && dep('forte', 34, 3840, 2160) === top && dep('forte', 0, 1920, 1080) === top && dep('forte', 0, 3840, 2160) < top
      && P[i1].ratio <= 1 && !P[i1].leger && dep('integree', 0, 3840, 2160) < i1 && dep('integree', 0, 1280, 720) > i1 && dep('faible', 0, 1920, 1080) < i1 && qualityDepart(null, 1920, 1080) === i1,
      'intégrée : × ' + P[i1].ratio + ' en 1920 × 1080, × ' + P[dep('integree', 0, 3840, 2160)].ratio + ' en 3840 × 2160 ; forte : × ' + P[dep('forte', 0, 3840, 2160)].ratio + ' en 3840 × 2160'); }
  // Machine simulée : une image coûte fixe + parMp × mégapixels du tampon (fenêtre de 1920 × 1080), affichée au rafraîchissement suivant (o.hz, 60 Hz par défaut ;
  // au plus une image toutes les 12 ms, comme frame). o.mesure : la période de l'écran est connue du régulateur (E.aff). Rend l'état et la suite des paliers.
  const jouer = (depart, duree, cout, o = {}) => {
    const E = qualityRegInit(depart), per = 1000 / (o.hz || 60), suite = [depart]; let t = 1000, k = 0, bas = 0, lent = 0;
    if (o.mesure) E.aff = per;
    while (t < 1000 + duree) {
      const c = cout(t - 1000, P[E.i].ratio * P[E.i].ratio * 2.0736) + (o.acoup && k++ % 120 === 60 ? o.acoup : 0), dt = Math.max(Math.ceil(12 / per - 1e-9), Math.ceil(c / per - 1e-9)) * per;
      t += dt; if (E.i < top) bas += dt; if (dt > 34 && t - 1000 > (o.apres || 0)) lent += dt;
      if (qualityPas(E, dt, t, true, o.cpu || 2) >= 0) suite.push(E.i);
    }
    return { E, suite, bas, lent, n: suite.length - 1 };
  };
  { const f = (t, mp) => 2 + 0.4 * mp, a = jouer(top, 120000, f), b = jouer(top, 120000, f, { acoup: 300 }), c = jouer(top, 240000, f, { acoup: 3000 }), d = jouer(3, 240000, (t, mp) => 9 + 0.4 * mp, { acoup: 3000, hz: 144, mesure: true });
    add('Régulateur : une machine forte reste au rendu d’origine', !a.n && !a.E.cal && !b.n && !c.n && d.suite.every((v, i) => !i || v > d.suite[i - 1]), 'aucun changement en 2 min, même avec un à-coup de 300 ms ou de 3 s toutes les 2 s'); }
  { const a = jouer(0, 60000, (t, mp) => 40 + 300 * mp);
    add('Régulateur : rendu logiciel, on reste au plancher', !a.n && !a.E.cal, 'aucun changement en 1 min'); }
  { const a = jouer(top, 600000, (t, mp) => 3 + 8 * mp, { apres: 5000 }), i = a.suite[1], tard = a.E.hist.filter(h => h.t > 61000).length;
    add('Régulateur : carte trop lente, descente rapide puis stable', a.E.hist[0] && a.E.hist[0].t < 2500 && 3 + 8 * P[a.E.i].ratio * P[a.E.i].ratio * 2.0736 <= 1000 / 60 && a.lent < 12000 && tard <= 10 && Math.max(...a.suite.slice(1)) <= a.E.i + 1,
      'paliers ' + a.suite.slice(0, 8).join(' → ') + (a.n > 7 ? ' …' : '') + ' ; première descente à ' + (a.E.hist[0] ? fr((a.E.hist[0].t - 1000) / 1000, 2) : '?') + ' s ; ' + a.n + ' changements en 10 min, dont ' + tard + ' après la première minute'); }
  { const d = qualityDepart({ classe: 'integree', budget: MACHINE_BUDGET.integree }, 1920, 1080), a = jouer(d, 60000, (t, mp) => 2 + 0.4 * mp), mono = a.suite.every((v, i) => !i || v === a.suite[i - 1] + 1);
    add('Régulateur : départ prudent sur une machine qui suit, montée jusqu’au rendu d’origine', a.E.i === top && mono && a.E.hist[a.E.hist.length - 1].t < 12000, 'paliers ' + a.suite.join(' → ') + ' en ' + fr((a.E.hist[a.E.hist.length - 1].t - 1000) / 1000, 1) + ' s'); }
  { const a = jouer(top, 400000, (t, mp) => 2 + (t > 30000 && t < 120000 ? 9 : 0.4) * mp), pendant = a.E.hist.filter(h => h.t > 31000 && h.t < 121000), apres = a.E.hist.filter(h => h.t >= 121000);
    add('Régulateur : charge passagère, descente puis retour au rendu d’origine sans oscillation', a.E.i === top && pendant.length <= 7 && apres.every(h => h.a === h.de + 1) && apres.length && apres[apres.length - 1].t < 121000 + 150000,
      'paliers ' + a.suite.join(' → ') + ' ; retour ' + (apres.length ? fr((apres[apres.length - 1].t - 121000) / 1000, 0) : '?') + ' s après la fin de la charge'); }
  { const a = jouer(top, 300000, () => 45, { cpu: 40 }), b = jouer(top, 300000, () => 45), c = jouer(top, 300000, (t, mp) => 10 + 2.4 * mp);
    add('Régulateur : processeur limitant, le rendu n’est pas allégé', !a.n && !!a.E.note, a.E.note);
    add('Régulateur : géométrie limitante, descendre ne sert à rien, on revient', b.E.i === top && b.bas < 10000 && b.n <= 12, 'paliers ' + b.suite.join(' → ') + ' ; ' + fr(b.bas / 1000, 1) + ' s sous le rendu d’origine en 5 min');
    const mono = c.suite.slice(0, top - c.E.i + 1).every((v, i) => !i || v === c.suite[i - 1] - 1);
    add('Régulateur : coût fixe et coût par pixel, palier trouvé sans détour', mono && 10 + 2.4 * P[c.E.i].ratio * P[c.E.i].ratio * 2.0736 <= 1000 / 60 && 10 + 2.4 * P[Math.min(top, c.E.i + 2)].ratio * P[Math.min(top, c.E.i + 2)].ratio * 2.0736 > 1000 / 60, 'paliers ' + c.suite.slice(0, 9).join(' → ') + (c.n > 8 ? ' …' : '') + ' ; ' + c.n + ' changements en 5 min'); }
  // Durées par palier relevées sur une vraie puce intégrée : 25 s de robot fermé, puis l'écorché
  { const A = [16, 18, 23, 36, 44, 60, 80, 110, 150], B = [23, 28, 38, 75, 95, 130, 165, 210, 253], E = qualityRegInit(3); E.aff = 1000 / 60; let t = 0, som = 0, n = 0, vu = false;
    while (t < 90000) { const b = t >= 25000; if (b && !vu) { vu = true; qualityOubli(E); } const dt = (b ? B : A)[Math.min(E.i, 8)]; t += dt; qualityPas(E, dt, t, false, 3); if (t > 35000) { som += dt; n++; } }
    add('Régulateur : les durées d’une scène ne sont pas comparées à celles de la suivante', 1000 * n / som > 38, 'écorché après le robot fermé : ' + fr(1000 * n / som, 0) + ' images/s'); }
  // Écrans : la cadence visée suit l'écran. 144 Hz : la boucle rend une image toutes les 13,9 ms ; une machine qui n'y arrive jamais ne doit pas rester à 36 images/s.
  // 50 Hz et 30 Hz : une image par rafraîchissement, c'est tout ce que l'écran permet : ne pas en accuser la machine.
  { const f = (t, mp) => 10 + 2.4 * mp, a = jouer(top, 300000, f, { hz: 144, mesure: true }), b = jouer(top, 300000, f, { hz: 144 }), img = E => Math.ceil(f(0, P[E.i].ratio * P[E.i].ratio * 2.0736) * 0.144 - 1e-9) / 0.144;
    add('Régulateur : écran à 144 Hz, la machine est ramenée au-dessus de 50 images/s', img(a.E) <= 20 && img(b.E) <= 21, 'période mesurée : palier ' + a.E.i + ', ' + fr(1000 / img(a.E), 0) + ' images/s ; avant la mesure (premier repos) : palier ' + b.E.i + ', ' + fr(1000 / img(b.E), 0) + ' images/s');
    const c = jouer(top, 120000, (t, mp) => 2 + 0.4 * mp, { hz: 50, mesure: true }), d = jouer(top, 120000, (t, mp) => 2 + 0.4 * mp, { hz: 30, mesure: true }), e = jouer(3, 60000, (t, mp) => 2 + 0.4 * mp, { hz: 50, mesure: true }), g = jouer(top, 120000, (t, mp) => 2 + 0.4 * mp, { hz: 279, mesure: true });
    add('Régulateur : écrans à 50, 30 et 279 Hz, la cadence de l’écran n’est pas prise pour une lenteur', !c.n && !d.n && !g.n && e.E.i === top, 'aucun changement ; départ prudent à 50 Hz : montée jusqu’au palier ' + e.E.i); }
}
// Ateliers : pour chacun, le programme exemple est joué sur une horloge simulée (pas de 20 ms, collisions vérifiées à chaque pas), puis les objectifs sont relus.
// L'état de l'élève (programmes, ateliers réussis, postures, atelier ouvert) est sauvegardé avant et remis après.
// Sauvegarde l'état de l'élève ; rend la fonction qui le remet en place
function selfTestEtat() {
  const comment = memCopie(WK_COMMENT); let lc = null; try { lc = localStorage.getItem('atelier2-wk-comment'); } catch (e) {}
  const S = { cur: cur.id, done: JSON.stringify(WK_DONE), prgOpen, R: ROBOTS.map(R => ({ R, q: R.q.slice(), mode: R.mode, target: R.target && R.target.slice(), cfg: R.cfg && { ...R.cfg }, wk: R.wk ? WORKS[R.id].indexOf(R.wk.def) : -1, progs: R.progs, ptN: R.ptN, prgMsg: R.prgMsg, hit: R.hitStop })) };
  let ls = null, lp = null; try { ls = localStorage.getItem('atelier2-wk'); lp = localStorage.getItem('atelier2-prog'); } catch (e) {}
  const pm = JSON.stringify(PRG_MEM);
  return () => {
    playing = null; Object.keys(PRG_MEM).forEach(k => delete PRG_MEM[k]); Object.assign(PRG_MEM, JSON.parse(pm));
    S.R.forEach(s => { const R = s.R; R.progs = s.progs; R.ptN = s.ptN; R.prgMsg = s.prgMsg; R.hitStop = s.hit; if (R.wk) wkClose(R); if (s.wk >= 0) wkOpen(R, s.wk); R.q = s.q; R.mode = s.mode; R.target = s.target; R.cfg = s.cfg; R.err = null; R.prgVer = (R.prgVer || 0) + 1; });
    Object.keys(WK_DONE).forEach(k => delete WK_DONE[k]); Object.assign(WK_DONE, JSON.parse(S.done)); MEM_COMMENT.pose(comment); prgOpen = S.prgOpen;
    try { [['atelier2-wk', ls], ['atelier2-prog', lp], ['atelier2-wk-comment', lc]].forEach(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }); } catch (e) {}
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
// Interface : les cinq onglets, l'aspect du robot, les lignes de chaque robot, les trois repères (placement et sens de +Z), Rx Ry Rz, clavier
function selfTestEcran(out) {
  const add = (nom, ok, detail) => out.push({ groupe: 'Interface', nom, ok: !!ok, detail: detail || '' });
  const remettre = selfTestEtat(), S = { ecran: UI.ecran, agi: UI.agi, frame: PD.frame, teach: PD.teach, tp: PD.tp, uf: ROBOTS.map(R => R.uframe), ec: ecorche, sk: schema };
  const ecart = (a, b, i) => i < 3 ? Math.abs(a - b) : Math.abs(wrap180(a - b));
  try {
    const tabs = [...qsa('#ecrans [data-ecran]')], vus = tabs.map(b => b.dataset.ecran), bon = [];
    vus.filter(e => e !== 'interieur').forEach(e => { document.querySelector(`#ecrans [data-ecran="${e}"]`).click(); const on = tabs.filter(b => b.getAttribute('aria-current') === 'page'); bon.push(on.length === 1 && on[0].dataset.ecran === e && document.body.dataset.ecran === e); });
    ecranSet('piloter');
    add('Cinq onglets, un seul allumé', vus.join() === 'piloter,lecons,courbes,programme,interieur' && $('inspbtn').dataset.ecran === 'interieur' && bon.length === 4 && bon.every(Boolean), vus.join(', '));
    const asp = [['ecbtn', () => ecorche && !schema], ['skbtn', () => schema && !ecorche], ['rbbtn', () => !schema && !ecorche]].map(([id, f]) => { $(id).click(); return f() && ['rbbtn', 'ecbtn', 'skbtn'].every(k => ($(k).getAttribute('aria-pressed') === 'true') === (k === id)); });
    add('Robot, Écorché, Schéma : un seul à la fois', asp.every(Boolean), asp.filter(Boolean).length + ' / 3');
    ROBOTS.forEach(R => {
      selectRobot(R.id); if (R.wk) wkClose(R); playing = null; PD.teach = null;
      poserQ(R, R.q0); setMode(R, 'joint'); PD.frame = 'base'; refresh();
      const L = [...qsa('#bc-q .regle2')], X = qsa('#bc-x .rg').length;
      add(R.name + ' : une ligne par moteur, à ses butées', L.length === R.joints.length && L.every((e, i) => +e.min === R.joints[i].min && +e.max === R.joints[i].max) && X === R.ops.length + (R.redundant ? 1 : 0), L.length + ' moteurs, ' + X + ' coordonnées');
      const v0 = R.q[0]; L[0].value = v0 + 4; L[0].dispatchEvent(new Event('input', { bubbles: true })); L[0].dispatchEvent(new Event('change', { bubbles: true }));
      const qOk = Math.abs(R.q[0] - v0 - 4) < 1e-9 && R.mode === 'joint' && $('role-q').textContent === 'Tu règles' && $('role-x').textContent === 'Calculé';
      // Dans chaque repère : on déplace chaque coordonnée, elle seule change, et la pose relue par le MGD est celle demandée
      let mx = 0, n = 0, refus = 0, sz = true; const phr = [];
      ['base', 'outil', 'util'].forEach(f => {
        poserQ(R, R.q0); setMode(R, 'op'); R.uframe = { o: poseBase(R).o.map((v, i) => i < 2 || !pdIs2D(R) ? v - 20 : 0), ax: mVersAx(R.id === 'r6' ? abcToR(25, 10, 160) : M3.rz(25 * DEG)) };
        PD.frame = f; refresh();
        const z = (f === 'base' ? 1 : f === 'util' ? R.uframe.ax[2][2] : R.toolR(R.q)[8]), mot = z > 0.7 ? 'monte' : z < -0.7 ? 'descend' : 'part de côté';
        phr.push($('sensz').textContent); if (!$('sensz').textContent.endsWith('+Z ' + mot)) sz = false;
        [...(pdIs2D(R) ? [0, 1] : [0, 1, 2]), ...repRots(R)].forEach(k => [6, -6].forEach(d => {
          poserQ(R, R.q0); setMode(R, 'op'); REP.fo = f === 'outil' ? poseBase(R) : null;
          const F = repere(R), c = poseDans(R); c[k] += d; placerDans(R, k, c[k]);
          if (R.err) { refus++; REP.fo = null; return; }
          const o = fkSafe(R, R.q).op, Mt = M3.tr(F.M), p = pdMv(Mt, pdSub(pdIs2D(R) ? [o[0], o[1], 0] : o.slice(0, 3), F.o)), A = rToABC(M3.mul(Mt, R.toolR(R.q))), g = [...p, A[2], A[1], A[0]];
          // les 2R et Delta ne choisissent pas leur orientation ; le 3R garde la sienne si elle reste possible
          g.forEach((v, i) => { if (i < 3 || R.id === 'r6' || R.id === 'scara' || R.redundant && k === 5 && i === 5) mx = Math.max(mx, ecart(v, c[i], i)); }); n++; REP.fo = null;
        }));
      });
      add(R.name + ' : placer l’outil en Base, Outil, Le mien' + (R.id === 'r6' ? ' (X Y Z Rx Ry Rz)' : ''), qOk && n > 0 && !refus && mx < 1e-3, `${n} gestes, écart ${mx.toExponential(1)}${refus ? ', ' + refus + ' refusés' : ''}`);
      add(R.name + ' : sens de +Z', sz, phr.join(' ; '));
    });
    selectRobot('r6'); PD.frame = 'util'; const R = cur, s = [0, 90, 180].map(a => { R.uframe = { o: [300, 0, 300], ax: mVersAx(abcToR(0, 0, a)) }; return sensZ(R).t.split('+Z ')[1]; });
    add('Le mien basculé : +Z monte, part de côté, descend', s.join() === 'monte,part de côté,descend', s.join(', '));
    TESTS_ECRAN.forEach(f => { try { f(add); } catch (e) { add('Test d’écran sans exception', false, e.message); } });
  } finally {
    REP.fo = null; ROBOTS.forEach((R, i) => { R.uframe = S.uf[i]; }); PD.frame = S.frame; PD.teach = S.teach; PD.tp = S.tp; UI.agi = S.agi; ecorche = S.ec; schema = S.sk; ufSave(); padSave(); ecranSet(S.ecran); remettre();
  }
}
function selfTest() {
  const rendre = memPhoto(); let res; const t0 = performance.now(); try { res = selfTestRun(); } catch (e) { res = { out: [{ groupe: 'Tests', nom: 'Exécution des tests', ok: false, detail: e.message }], ms: 0 }; }
  try { selfTestWorkshops(res.out); } catch (e) { res.out.push({ groupe: 'Ateliers', nom: 'Exécution des tests d’ateliers', ok: false, detail: e.message }); }
  const rendu = T.ok && { px: T.renderer.getPixelRatio(), ombres: T.renderer.shadowMap.autoUpdate };      // on teste des états, pas des pixels : rendu allégé (utile sans GPU)
  if (rendu) { T.renderer.setPixelRatio(0.25); T.renderer.shadowMap.autoUpdate = false; }
  try { selfTestAnim(res.out); } catch (e) { res.out.push({ groupe: 'Animations', nom: 'Exécution des tests d’animation', ok: false, detail: e.message }); }
  try { selfTestLabos(res.out); } catch (e) { res.out.push({ groupe: 'Labos de physique', nom: 'Exécution des tests des labos', ok: false, detail: e.message }); }
  if (rendu) { T.renderer.setPixelRatio(rendu.px); T.renderer.shadowMap.autoUpdate = rendu.ombres; T.renderer.shadowMap.needsUpdate = true; }
  try { selfTestFind(res.out); } catch (e) { res.out.push({ groupe: 'Recherche', nom: 'Exécution du test de la recherche', ok: false, detail: e.message }); }
  try { selfTestEcran(res.out); } catch (e) { res.out.push({ groupe: 'Interface', nom: 'Exécution des tests de l’interface', ok: false, detail: e.message }); }
  rendre(); Promise.resolve().then(rendre);                    // encore une fois après ce que les tests ont remis à plus tard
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
  const el = $('dbg'); el.hidden = false;
  el.innerHTML = '<b>?debug</b> · écart nœud tcp ↔ fk(q) sur 500 postures<br>' + ROBOTS.map(R => `${R.name} : max <b class="${out[R.id].max < 1 ? '' : 'bad'}">${out[R.id].max.toExponential(1)} mm</b>, moy. ${out[R.id].moy.toExponential(1)} mm${out[R.id].ignorees ? ` (${out[R.id].ignorees} postures impossibles ignorées)` : ''}`).join('<br>')
    + '<br>repère outil ↔ fk(q).tip et toolR(q)<br>' + ROBOTS.map(R => `${R.name} : position <b class="${out[R.id].outilPos < 1 ? '' : 'bad'}">${out[R.id].outilPos.toExponential(1)} mm</b>, orientation <b class="${out[R.id].outilRot < 1e-6 ? '' : 'bad'}">${out[R.id].outilRot.toExponential(1)}</b>`).join('<br>')
    + ROBOTS.filter(R => out[R.id].controles).map(R => `<br>${R.name}, modèle 3D vs formules (500 postures)` + Object.values(out[R.id].controles).map(c => `<br>${c.label} : <b class="${c.max <= (c.unit === 'mm' ? 1e-6 : 1e-9) ? '' : 'bad'}">${c.max.toExponential(1)}${c.unit ? ' ' + c.unit : ''}</b>`).join('')).join('')
    + '<br><span id="dbgq"></span>';
  T.dbgQ = true;
}
// ?debug : la qualité, rafraîchie une fois par seconde (le calcul n'existe que si ?debug est présent) : niveau ou palier du mode Auto, résolution, ombres,
// cadence et temps d'image lissé, classe de la machine, dernier changement de palier et sa raison
function dbgQuality(now) {
  T.dbgN = (T.dbgN || 0) + 1;
  if (now - (T.dbgT || now) < 1000) { if (!T.dbgT) T.dbgT = now; return; }
  const fps = T.dbgN * 1000 / (now - T.dbgT); T.dbgN = 0; T.dbgT = now;
  const b = T.renderer.getDrawingBufferSize(T.dbgV || (T.dbgV = new THREE.Vector2())), s = T.qs, G = T.reg, E = G.E, h = E.hist[E.hist.length - 1], auto = T.quality === 'auto';
  $('dbgq').innerHTML = `qualité ${auto ? 'auto, palier ' + E.i + ' / ' + E.top + (E.cal ? ' (réglage de départ)' : '') : s.level + (T.qForced ? ' (URL)' : ' (choisie)')} · résolution × ${s.pixelRatio.toFixed(2)} · tampon ${b.x}×${b.y} px · ombres ${s.shadowSize}² ${s.douces ? 'douces' : 'simples'}${s.leger ? ' · allégé' : ''}`
    + `<br>${fps.toFixed(0)} img/s · image lissée ${G.ema.toFixed(1)} ms${E.per ? ' (écran ' + E.per.toFixed(1) + ' ms)' : ''} · machine ${T.machine.classe} : ${T.machine.pourquoi}`
    + '<br>' + (h ? `dernier changement : palier ${h.de} → ${h.a}, ${h.raison} (${h.ms} ms), il y a ${Math.round((now - h.t) / 1000)} s` : auto ? 'aucun changement de palier' : 'régulateur arrêté (choix explicite)');
}
$('quality').addEventListener('change', e => setQuality(e.target.value));
window.addEventListener('resize', resize3D);
// Les polices arrivent après le premier rendu (display=swap) : la largeur des étiquettes change alors sans que leur texte change.
// On oublie donc les tailles mises en cache, placeFrameLabels les relit à l'image suivante.
if (document.fonts) {
  const stale = () => { for (const L of T.labels) L.mk = -1; };
  document.fonts.ready.then(stale); document.fonts.addEventListener('loadingdone', stale);
}

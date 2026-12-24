// =====================================================================
// 6 quinquies d. Ce que les leçons posent et dessinent sur la scène
// =====================================================================
// Propriétés d'une leçon (07_lecons.js), lues à chaque image tant que la leçon est ouverte :
//   plaque: v => ({ o: [x, y], a, l, h, t: [X, Y] })   une plaque l × h (mm) posée sur la table, son coin en o, tournée de a (°), percée d'un trou en t (dans son repère).
//     Le temps de la leçon, son repère est « Le mien » dans Placer l'outil. Celui de l'élève attend dans PD.lecon : il est rendu en sortant, et c'est toujours lui qui est mémorisé
//     (ufSave et padSave, 12_telecommande.js). Le mot « rep » dans pan cache la carte « Mon repère » : une plaque de leçon ne se règle pas.
//   levier: (R, st) => [{ i, col, r, m }]   pour chaque entrée, un trait bleu de l'axe i à la pointe (le bras de levier) ; col : la colonne i de J, flèche orange à angle droit
//     (pendant un mouvement, la vraie vitesse Ẋ de 13_ecran_3d.js la remplace) ; r : la longueur du trait, écrite ; m : une charge de m kg au bout.
//   parts: true   avec « À retenir », la part de chaque segment sur les axes X et Y (vert : bras, rose : avant-bras) : les traits que montre « Tout le calcul ».
//   centre: true   le centre du poignet W du 6 axes, montré dès que la question est répondue, et avec « À retenir ».
//   loi: true   la leçon part de la loi de vitesse d'origine (trapèze, vitesses et accélérations d'origine) ; celle de l'élève attend dans LCS.loi (lecLoi).
const LCS = { P: null, pk: '', g: null, S: null, k: NaN, loi: null, parts: false, w: null, wk: NaN };
const LCS_K = 0.45;                                              // longueur des flèches de colonne : mm dans la scène par mm/rad
const lecOuverte = R => UI.ecran === 'lecons' && R.tab === 'ms' && !R.wk && MISSIONS[R.id][MS[R.id].i] || null;
function lecPlaque(R) { const m = lecOuverte(R), r = !m && UI.ecran === 'lecons' && !R.wk && REV && REV.r === R.id && revM(); return m && m.plaque ? m.plaque(msTir(R)) : r && r.plaque ? r.plaque(REV.st.tir) : null; }      // leçon ouverte, ou question reposée au bilan
function lecNom(R, t) { const L = R.ufG.L; L.html = t; L.el.textContent = t; }      // nom du repère, écrit sur la scène
// Appelé au tout début de refresh() (msEntre) : pose le repère de la plaque, ou rend le sien à l'élève dès que la leçon n'est plus ouverte
function lecRepere(R) {
  const P = lecPlaque(R), S = PD.lecon;
  if (S && (!P || S.R !== R)) { if (S.R.ufG) lecNom(S.R, 'Le mien'); S.R.uframe = S.uf; PD.frame = S.frame; PD.teach = null; PD.lecon = null; }
  if (!P) return;
  if (!PD.lecon) { PD.lecon = { R, uf: R.uframe || null, frame: PD.frame }; PD.frame = 'base'; PD.tp = []; }
  PD.teach = null; R.uframe = { o: [P.o[0], P.o[1], 0], ax: mVersAx(M3.rz(P.a * DEG)) };
}
// Appelé au tout début de refresh() (msEntre), comme lecRepere : pose la loi de vitesse d'origine à l'ouverture de la leçon, et rend celle de l'élève dès que la leçon n'est plus ouverte.
// Réglée au pupitre pendant la leçon, elle ne vaut que pour la leçon : c'est toujours celle de l'élève qui est mémorisée.
function lecLoi(R) {
  const m = lecOuverte(R), S = LCS.loi, vide = () => Object.keys(LAWS).forEach(k => { delete LAWS[k]; }), cle = 'atelier2-law', lit = () => { try { return localStorage.getItem(cle); } catch (e) { return null; } };
  if (m && m.loi) {
    if (!S) LCS.loi = { prof: profile, txt: JSON.stringify(LAWS), mem: lit() };
    if (!S || !MS[R.id].entered) { vide(); applyLaw(); profile = 'trap'; }      // leçon ouverte, recommencée, ou retrouvée en revenant d'un autre écran
    const M = LCS.loi.mem; if (lit() !== M) { if (M === null) try { localStorage.removeItem(cle); } catch (e) {} else memoriser(cle, M); }
  } else if (S) { LCS.loi = null; vide(); Object.assign(LAWS, JSON.parse(S.txt)); applyLaw(); profile = S.prof; }
}
// Le centre du poignet se montre : leçon ouverte (ou son calcul reposé au bilan), question répondue
function lecCentre(R) { const m = lecOuverte(R); return m ? !!m.centre && msStepNow(m, MS[R.id]) !== 'predis' : UI.ecran === 'lecons' && !R.wk && !!REV && REV.r === R.id && !!(revM() || {}).centre; }
// Traits des parts sur les axes (T.cz, posés par syncScene quand « Tout le calcul » est ouvert) : dans une leçon, on ne les voit qu'avec la phrase qui les explique, par-dessus le socle et le bras
function lecParts(R, m, t) {
  const on = !!m && !!m.parts && msStepNow(m, MS[R.id]) === 'retiens';
  if (LCS.parts !== on) { LCS.parts = on; T.cMat.forEach(c => { c.depthTest = !on; }); T.cz.forEach(b => { b.renderOrder = on ? 16 : 0; }); }
  if (!on) { if (m && panel.hidden) T.cz.forEach(b => { b.visible = false; }); return; }
  const a = R.qv[0] * DEG, x = R.L1 * Math.cos(a), y = R.L1 * Math.sin(a); T.toolLab.off = true;
  [[0, 0, x, 0], [x, 0, t[0], 0], [0, 0, 0, y], [0, y, 0, t[1]]].forEach(([x0, y0, x1, y1], i) => { const b = T.cz[i]; b.visible = true; b.position.set((x0 + x1) / 2, (y0 + y1) / 2, 3 + i % 2); b.scale.set(Math.max(Math.abs(x1 - x0), 9), Math.max(Math.abs(y1 - y0), 9), 2); });
}
// Colonne i de la jacobienne de position d'un bras plan (mm/rad) : le bras de levier, de l'axe à la pointe, tourné d'un quart de tour
function colonneJ(R, q, i) { const o = vueAxes(R, q)[i].o, t = R.fk(q).tip; return [-(t[1] - o[1]), t[0] - o[0]]; }
// Axe 1 lancé à v.acc (rad/s²), coude bloqué, charge v.m (kg) au bout : couple et inertie du labo « Dynamique du bras 2R », au rapport 30, bras à plat ; charge : sa part m·r²·q̈
function coupleAxe1(q, v) {
  const D = dyTau({ iN: DY.N.indexOf(30), mc: v.m, plan: 'h' }, [[q[0] * DEG, 0, v.acc], [q[1] * DEG, 0, 0]]), t = R2.fk(q).tip;
  return { tau: D.t1.tot, M: D.Jr + D.Mb, charge: v.m * (t[0] * t[0] + t[1] * t[1]) / 1e6 * v.acc };
}
// ---------- Le centre du poignet : un anneau et son nom, autour de la boule de la scène que cache le numéro du moteur 6 ----------
function lecCentreSync(R) {
  const on = R.id === 'r6' && !!VUE.s && !T.op && R.body.root.visible !== false && lecCentre(R); if (!on) { if (LCS.w) vuShow(LCS.w, false); LCS.wk = NaN; return; }
  if (!LCS.w) { LCS.w = VUE.mk('g', 'lcs'); LCS.wh = VUE.mk('path', 'lcs-wh', LCS.w); LCS.wv = VUE.mk('path', 'lcs-wv', LCS.w); LCS.wt = VUE.mk('text', 'lcs-wt', LCS.w); vuTxt(LCS.wt, 'W, centre du poignet'); }
  const q = R.qv || R.q, k = vuCle(R, q); if (k === LCS.wk) return; LCS.wk = k;
  const a = vuP(R, R.frames(q).wr); vuShow(LCS.w, !!a); if (!a) return;
  const g = a[0] + 210 > T.w - (T.offR || 0) ? -1 : 1, d = vuRond(a, 18) + vuSeg([a[0] + g * 13, a[1] - 13], [a[0] + g * 27, a[1] - 27]); vuSet(LCS.wh, 'd', d); vuSet(LCS.wv, 'd', d);
  vuSet(LCS.wt, 'x', (a[0] + g * 31).toFixed(1)); vuSet(LCS.wt, 'y', (a[1] - 29).toFixed(1)); vuSet(LCS.wt, 'text-anchor', g > 0 ? 'start' : 'end');
}
// ---------- La plaque ----------
function lecPlaqueSync(R) {
  const P = lecPlaque(R), k = P ? JSON.stringify(P) : ''; if (P && R.ufG && R.ufG.L.html !== 'Plaque') lecNom(R, 'Plaque');
  if (LCS.pk === k) return; LCS.pk = k;
  if (LCS.P) { LCS.P.parent.remove(LCS.P); LCS.P.geometry.dispose(); LCS.P = null; } if (!P) return;
  const s = new THREE.Shape(), r = 6, { l, h, t } = P;
  s.moveTo(r, 0); s.lineTo(l - r, 0); s.absarc(l - r, r, r, -Math.PI / 2, 0); s.lineTo(l, h - r); s.absarc(l - r, h - r, r, 0, Math.PI / 2); s.lineTo(r, h); s.absarc(r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(0, r); s.absarc(r, r, r, Math.PI, Math.PI * 1.5);
  const c = new THREE.Path(); c.absarc(t[0], t[1], 7, 0, Math.PI * 2, true); s.holes.push(c);
  LCS.mat = LCS.mat || new THREE.MeshStandardMaterial({ color: col('#3E4A58'), roughness: 0.6, metalness: 0.1 });
  const m = LCS.P = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false, curveSegments: 20 }), LCS.mat);
  m.position.set(P.o[0], P.o[1], 0.4); m.rotation.z = P.a * DEG; m.castShadow = m.receiveShadow = true; m.raycast = () => {}; R.g3.add(m);
}
// ---------- Bras de levier, colonnes de J, charge : traits du calque de la scène (13_vue_3d.js) ----------
function lecScene(R, F) {
  lecPlaqueSync(R); lecCentreSync(R);
  const m = lecOuverte(R); lecParts(R, R.planar ? m : null, F.tip); if (m && m.plaque && !MS[R.id].numOk) T.toolLab.off = true;      // avant l'essai, l'outil ne sert pas : son étiquette laisse voir la plaque
  const L = m && m.levier && VUE.s && !T.op && R.body.root.visible !== false ? m.levier(R, MS[R.id]) : [];
  if (!L.length) { if (LCS.g) vuShow(LCS.g, false); LCS.k = NaN; return; }
  if (!LCS.g) {
    LCS.g = VUE.mk('g', 'lcs'); const e = (t, c) => VUE.mk(t, c, LCS.g), cp = e('clipPath', ''); cp.id = 'lcs-trous'; LCS.tr = VUE.mk('path', '', cp); LCS.tr.setAttribute('clip-rule', 'evenodd');
    LCS.S = [0, 1].map(() => ({ lh: e('path', 'lcs-lh'), lv: e('path', 'lcs-lv'), an: e('path', 'lcs-an'), fh: e('path', 'lcs-fh'), fl: e('path', 'lcs-fl'), ft: e('path', 'lcs-ft'), tx: e('text', 'lcs-tx') })); LCS.S.forEach(S => [S.lh, S.lv].forEach(p => p.setAttribute('clip-path', 'url(#lcs-trous)')));
    LCS.rt = e('text', 'lcs-r'); LCS.mg = e('g', 'cb-eg'); LCS.mr = VUE.mk('rect', '', LCS.mg); LCS.mt = VUE.mk('text', '', LCS.mg);
  }
  vuShow(LCS.g, true); if (L.some(e => e.col || e.m)) T.toolLab.off = true;      // « Outil · glisse-moi » laisse la place aux flèches et à la charge
  const q = R.qv || R.q, k = vuCle(R, q) + L.reduce((s, e, j) => s + (e.i + 1) * (j ? 131 : 17) + (e.col ? 7 : 0) + (e.m || 0) * 3, 0) * 1.7 + (FB.vShow ? 0.3 : 0); if (k === LCS.k) return; LCS.k = k;
  const z = 3, A = vueAxes(R, q), t = F.tip, P = (x, y) => vuP(R, [x, y, z]), a = P(t[0], t[1]);
  let tr = `M0 0H${T.w}V${T.h}H0Z`; const rb = BADGE_PX / 2 + 2;      // le trait s'arrête au bord des numéros des moteurs
  if (vueNum(R)) R.kit.badges.forEach(g => { const v = _vu.v.copy(g.sp.position).project(T.camera); if (v.z < 1) tr += vuRond([(v.x + 1) / 2 * T.w, (1 - v.y) / 2 * T.h], rb) + 'Z'; }); vuSet(LCS.tr, 'd', tr);
  LCS.S.forEach((S, j) => {
    const e = L[j], o = e && A[e.i].o, d = e && a ? vuSeg(P(o[0], o[1]), a) : ''; vuSet(S.lh, 'd', d); vuSet(S.lv, 'd', d);
    const c = e && e.col && !FB.vShow && a ? colonneJ(R, q, e.i) : null, n = c ? Math.hypot(c[0], c[1]) : 0, b = n > 20 ? P(t[0] + c[0] * LCS_K, t[1] + c[1] * LCS_K) : null;
    if (!b) { ['an', 'fh', 'fl', 'ft'].forEach(x => vuSet(S[x], 'd', '')); vuTxt(S.tx, ''); return; }
    const w = [c[0] / n, c[1] / n], v = [-w[1], w[0]], g = 26, D = (x, y) => P(t[0] + (v[0] * x + w[0] * y) * g, t[1] + (v[1] * x + w[1] * y) * g);      // v : de la pointe vers l'axe
    vuSet(S.an, 'd', L.length > 1 ? '' : vuLigne([D(1, 0), D(1, 1), D(0, 1)]));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, s = [b[0] - ux * 11, b[1] - uy * 11]; const corps = vuSeg(a, s);
    vuSet(S.fh, 'd', corps); vuSet(S.fl, 'd', corps); vuSet(S.ft, 'd', `M${b[0].toFixed(1)} ${b[1].toFixed(1)}L${(b[0] - ux * 14 - uy * 6).toFixed(1)} ${(b[1] - uy * 14 + ux * 6).toFixed(1)}L${(b[0] - ux * 14 + uy * 6).toFixed(1)} ${(b[1] - uy * 14 - ux * 6).toFixed(1)}Z`);
    const h = `colonne ${e.i + 1}`, dd = 9 + Math.abs(ux) * 34 + Math.abs(uy) * 8; vuTxt(S.tx, h); vuSet(S.tx, 'x', (b[0] + ux * dd).toFixed(1)); vuSet(S.tx, 'y', (b[1] + uy * dd + 5).toFixed(1));
  });
  const e = L[0], o = A[e.i].o, b = P(o[0], o[1]), r = e.r && a && b ? Math.hypot(t[0] - o[0], t[1] - o[1]) : 0, l = r ? Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 : 1, ux = r ? (a[0] - b[0]) / l : 0, uy = r ? (a[1] - b[1]) / l : 0;
  vuTxt(LCS.rt, r ? `r = ${fr(r / 1000, 2)} m` : '');
  if (r) { const s = (q[1] >= 0 ? 1 : -1) * (30 + Math.abs(uy) * 36 + Math.abs(ux) * 8), x = (a[0] + b[0]) / 2 + uy * s, y = (a[1] + b[1]) / 2 - ux * s;      // du côté opposé au coude
    vuSet(LCS.rt, 'x', x.toFixed(1)); vuSet(LCS.rt, 'y', (y + 5).toFixed(1)); }
  vuShow(LCS.mg, !!(r && e.m));
  if (r && e.m) { const h = fr(e.m, e.m % 1 ? 1 : 0) + ' kg', w = 20 + h.length * 7.4, dd = 24 + Math.abs(ux) * w / 2 + Math.abs(uy) * 12, x = a[0] + ux * dd, y = a[1] + uy * dd; vuTxt(LCS.mt, h);
    vuSet(LCS.mr, 'x', (x - w / 2).toFixed(1)); vuSet(LCS.mr, 'y', (y - 12).toFixed(1)); vuSet(LCS.mr, 'width', w.toFixed(0)); vuSet(LCS.mr, 'height', '24'); vuSet(LCS.mr, 'rx', '9'); vuSet(LCS.mt, 'x', x.toFixed(1)); vuSet(LCS.mt, 'y', (y + 4.5).toFixed(1)); }
}
// Les trois leçons à calcul puis essai, jouées par les boutons de l'écran, et leurs nombres revérifiés par un autre chemin que celui de la leçon (?test)
TESTS_ECRAN.push(add => {
  const R = byId.r2, e0 = UI.ecran, S = { ms: JSON.stringify(MS), fait: ROBOTS.map(r => new Set(MSF[r.id])), q: R.q.slice(), mode: R.mode, poses: R.poses.slice(), uf: R.uframe, frame: PD.frame, qi: UI.qi, carte: UI.carte, agi: LC.agi, cle: ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre', 'atelier2-uframe', 'atelier2-pad'].map(k => { try { return [k, localStorage.getItem(k)]; } catch (e) { return [k, null]; } }) };
  const clic = s => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, pas = () => msStepNow(MISSIONS.r2[MS.r2.i], MS.r2), regler = (k, v) => { const c = BD.rows[k].el; c.value = v; ['input', 'change'].forEach(t => c.dispatchEvent(new Event(t, { bubbles: true }))); refresh(); };
  const ouvre = id => { msGoto(R, MISSIONS.r2.findIndex(m => m.id === id)); refresh(); return MISSIONS.r2[MS.r2.i]; };
  // Pronostic, résultat faux refusé, résultat juste accepté : la leçon passe au geste, sans être finie
  const calcule = (m, W) => { const e = [pas() === 'predis' && clic(`#lc-fiche .lc-opt[data-opt="${m.ask.ok}"]`) && clic('#lc-essai') && pas() === 'calcul']; const F = V => { V.forEach((v, k) => { $('lc-num').elements['f' + k].value = String(v).replace('.', ','); }); clic('#lc-num button'); };
    F(W.map(v => v + 9)); e.push(pas() === 'calcul' && !!$('lc-fiche').querySelector('input.faux')); F(W); e.push(pas() === 'essai' && !MS.r2.done && $('lc-fiche').querySelectorAll('.lc-etapes li').length === 4 && !!$('lc-fiche').querySelector('.lc-etapes li.on')); return e; };
  const tirages = (m, f) => { let p = 0; for (let k = 0; k < 200; k++) p = Math.max(p, f(m.tire())); return p; };
  try {
    selectRobot('r2'); const eleve = { o: [12, 34, 0], ax: mVersAx(M3.rz(10 * DEG)) }; R.uframe = JSON.parse(JSON.stringify(eleve)); PD.frame = 'util'; ufSave(); padSave(); ecranSet('lecons');
    const memoire = () => { let u = null, f = ''; try { u = (JSON.parse(localStorage.getItem('atelier2-uframe')) || {}).r2; f = (JSON.parse(localStorage.getItem('atelier2-pad')) || {}).frame; } catch (e) { return true; } return JSON.stringify(u) === JSON.stringify(eleve) && f === 'util'; };
    { // Repères : le trou par les axes du repère posé ; écrire X puis Y, ou Y puis X, amène la pointe au trou sans jamais sortir de portée
      const m = ouvre('reperes'), v = MS.r2.tir, U = R.uframe, W = [0, 1].map(i => U.o[i] + v.u * U.ax[0][i] + v.v * U.ax[1][i]), base = repNom(R) === 'base', e = calcule(m, W);
      e.push(clic('#bc-x [data-rep="util"]') && repNom(R) === 'util'); refresh(); [v.u, v.v].forEach((x, i) => regler('f-' + i, x)); e.push(MS.r2.done && dist(tipOf(R), [...W, 0]) < 1e-6);
      ufSave(); padSave(); e.push(memoire()); let refus = 0;
      const pire = tirages(m, t => { MS.r2.tir = t; const g = [...trouBase(t), 0]; let d = 0; [[0, 1], [1, 0]].forEach(O => { setMode(R, 'joint'); poserQ(R, [-55, 100]); lecRepere(R); PD.frame = 'util'; O.forEach(i => { placerDans(R, i, i ? t.v : t.u); if (R.err) refus++; }); d = Math.max(d, dist(R.fk(R.q).tip, g)); }); return d; });
      ouvre('postures'); const rendu = JSON.stringify(R.uframe) === JSON.stringify(eleve) && PD.frame === 'util' && !PD.lecon && memoire();
      add('Leçon des repères : le trou de la plaque, à la main puis dans son repère ; le repère de l’élève est rendu', base && e.every(Boolean) && pire < 1e-6 && !refus && rendu, `étapes ${e.map(x => x ? '✓' : '✗').join('')}, 200 tirages : écart ${pire.toExponential(1)} mm, ${refus} refus ; repère rendu : ${rendu}`); }
    { // Jacobienne : la colonne 2 par différences finies du MGD, et les colonnes dessinées de même
      const m = ouvre('jacobienne'), v = MS.r2.tir, W = q => { const J = fbJac(R, q); return [J[0][1], J[1][1]]; }, e = calcule(m, W([v.q1, v.q2]));
      [0, 1].forEach(i => regler('q-' + i, R.q[i] + (i ? -25 : 25))); e.push(MS.r2.done);
      const pire = tirages(m, t => { const q = [t.q1, t.q2], J = fbJac(R, q), a = m.num.f.map(f => f.v(t)); return Math.max(...[0, 1].map(k => Math.abs(a[k] - J[k][1])), ...[0, 1].map(i => { const c = colonneJ(R, q, i); return Math.hypot(c[0] - J[0][i], c[1] - J[1][i]); })); });
      add('Leçon de la jacobienne : colonne calculée = vitesse mesurée sur le MGD', e.every(Boolean) && pire < 1e-3, `étapes ${e.map(x => x ? '✓' : '✗').join('')}, 200 tirages : écart ${pire.toExponential(1)} mm/s`); }
    { // Dynamique : couples par l'énergie cinétique, masse par masse (½·M·ω² = Σ ½·m·v²), rotor compris ; à comparer au modèle du labo
      const m = ouvre('dynamique'), v = MS.r2.tir, w = 1e-4, vit = (q, L1, L2) => { const P = a => [L1 * Math.cos(a) + L2 * Math.cos(a + q[1] * DEG), L1 * Math.sin(a) + L2 * Math.sin(a + q[1] * DEG)], a = P(q[0] * DEG - w), b = P(q[0] * DEG + w); return Math.hypot(b[0] - a[0], b[1] - a[1]) / (2 * w); };
      const charge = (q, t) => t.m * vit(q, 0.2, 0.15) ** 2 * t.acc, tout = (q, t) => { let M = 30 * 30 * DY.Jm + DY.ma * vit(q, 0.2, 0) ** 2 + t.m * vit(q, 0.2, 0.15) ** 2; const n = 400; for (let i = 0; i < n; i++) { const s = (i + 0.5) / n; M += (DY.mb[0] * vit(q, 0.2 * s, 0) ** 2 + DY.mb[1] * vit(q, 0.2, 0.15 * s) ** 2) / n; } return M; };
      const e = calcule(m, [charge([25, 0], v), charge([25, 90], v)]); e.push(/dont pour la charge/.test($('lc-live').textContent)); regler('q-1', 0); e.push(!MS.r2.done); regler('q-1', 130); e.push(MS.r2.done);
      const pire = tirages(m, t => { const q = [-60 + Math.random() * 120, -150 + Math.random() * 300], D = coupleAxe1(q, t), M = tout(q, t); return Math.max(Math.abs(D.M - M) / M, Math.abs(D.tau - M * t.acc) / D.tau, Math.abs(D.charge - charge(q, t)) / D.charge, ...m.num.f.map((f, k) => Math.abs(f.v(t) - charge([10, 90 * k], t)) / f.v(t))); });
      add('Leçon de dynamique : couples = énergie cinétique, masse par masse, et modèle du labo', e.every(Boolean) && pire < 1e-4, `étapes ${e.map(x => x ? '✓' : '✗').join('')}, 200 tirages : écart relatif ${pire.toExponential(1)}`); }
  } finally {
    ecranSet(e0 === 'lecons' ? 'piloter' : e0); R.uframe = S.uf; PD.frame = S.frame; PD.lecon = null; R.poses = S.poses; setMode(R, S.mode); poserQ(R, S.q); R.err = null; UI.qi = S.qi; UI.carte = S.carte; LC.agi = S.agi;
    const ms = JSON.parse(S.ms); ROBOTS.forEach((r, i) => { Object.assign(MS[r.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, ms[r.id]); MSF[r.id] = S.fait[i]; });
    S.cle.forEach(([k, v]) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }); ecranSet(e0); refresh();
  }
});

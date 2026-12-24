// ===== Labo : répétabilité contre exactitude (bras 2R de l'atelier, méthode de l'ISO 9283) =====
// La baie commande 30 fois la même pose. Le robot réel n'est pas celui du modèle de la baie :
//   erreurs qui se répètent à l'identique (zéro du codeur de l'axe 2, longueur L1, erreur de transmission des réducteurs) → elles déplacent tout le nuage : exactitude AP ;
//   erreurs qui changent d'une arrivée à l'autre (bruit sur chaque axe ; jeu, si on n'arrive pas toujours du même côté) → elles étalent le nuage : répétabilité RP.
// ISO 9283 (PHYSIQUE.md § 9.6, formules reprises de [NIST-4478] éq. (4.5) à (4.13)) : barycentre (x̄, ȳ) des n poses atteintes ; AP = distance pose commandée → barycentre ;
//   l_j = distance de la pose j au barycentre ; l̄ = moyenne des l_j ; S_l = √(Σ (l_j − l̄)² / (n − 1)) ; RP = l̄ + 3·S_l.
// Étalonnage : le labo le fait vraiment. Il « mesure » 12 postures (moyenne de 5 arrivées, toujours du même côté) et résout Δx = J_π·Δπ aux moindres
// carrés (Gauss-Newton, 3 passes) pour π = (zéro de l'axe 1, zéro de l'axe 2, L1) : PHYSIQUE.md § 5.5.
// Constantes. n : cycles par pose (ISO 9283) ; P : poses visées (mm), dans le domaine du 2R de l'atelier (L1 = 200, L2 = 150 : cotes lues dans R2) ;
// da : recul avant chaque arrivée (°, choix du labo) ; Nr : rapport des réducteurs (100 : celui des valeurs de catalogue du § 9.9) ;
// et : amplitude de l'erreur de transmission (″) : ordre de grandeur, 70″ au plus pour un Nabtesco RV-25N [NAB-N] p. 9, non sourcé pour le 2R ;
// Tc : durée d'un cycle à l'écran (s) ; cal : postures de l'étalonnage (°). Réglages de départ : jeu 1′ (lost motion d'un RV-25N [NAB-N] p. 9), bruit 5″ (ordre de grandeur).
// cat : valeurs de catalogue citées dans les textes (mm), § 9.6 : [FANUC-LR], [NUBIOLA] annexe I et résumé, [ABB-AA], [UR5E].
const RP = { n: 30, P: { a: [120, 130], b: [240, 140], c: [325, 70] }, da: 20, Nr: 100, et: 30, Tc: 0.7,
  cal: [0, 40, 80, 120].flatMap(a => [30, 75, 120].map(b => [a, b])),
  cat: { lr: 0.01, abb: 0.02, abbM: [0.017, 0.037], abbD: [0.043, 0.162], av: [0.979, 2.326], ap: [0.329, 0.916], cel: [8, 15], aa: 0.5, ur: 0.03 } };
const ASEC = AMIN / 60;                                               // une seconde d'angle, en radians
// Tirages reproductibles (même réglage, même nuage) : générateur mulberry32, loi normale par Box-Muller
function rpRng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rpGauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const rpPas = v => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1e-9))), m = v / p; return [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 5, 6, 8, 10].find(a => a >= m - 1e-6) * p; };   // échelle de la loupe, pas plus fins
// Angles (rad) que la baie demande aux codeurs pour viser (x, y), d'après son modèle M = [zéro 1, zéro 2 (rad), écart sur L1 (mm)] ; coude à gauche
function rpCmd(M, x, y) {
  const L1 = R2.L1 + M[2], L2 = R2.L2, q2 = Math.acos(clamp((x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
  return [Math.atan2(y, x) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2)) - M[0], q2 - M[1]];
}
// Pose réellement atteinte (mm) quand les codeurs lisent q et que les deux axes sont arrivés dans le sens s (± 1) : la sortie du réducteur traîne d'un demi-jeu
function rpReal(S, q, s, rnd) {
  const sig = S.br * ASEC, e = i => S.et * ASEC * Math.sin(2 * RP.Nr * q[i] + 1.3 * i), L1 = R2.L1 + S.dL;
  const q1 = q[0] - s * S.jeu * AMIN / 2 + sig * rpGauss(rnd) + e(0), q12 = q1 + q[1] - s * S.jeu * AMIN / 2 + sig * rpGauss(rnd) + e(1) + S.dz * DEG;
  return [L1 * Math.cos(q1) + R2.L2 * Math.cos(q12), L1 * Math.sin(q1) + R2.L2 * Math.sin(q12)];
}
// Étalonnage : moindres carrés sur les postures RP.cal, renvoie le modèle identifié [zéro 1, zéro 2, écart sur L1]
function rpEtal(S, rnd) {
  const M = [0, 0, 0], D = RP.cal.map(([a, b]) => { const q = [a * DEG, b * DEG]; let x = 0, y = 0; for (let k = 0; k < 5; k++) { const p = rpReal(S, q, 1, rnd); x += p[0] / 5; y += p[1] / 5; } return [q, x, y]; });
  for (let it = 0; it < 3; it++) {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0];
    D.forEach(([q, x, y]) => {
      const q1 = q[0] + M[0], q12 = q1 + q[1] + M[1], L1 = R2.L1 + M[2], px = L1 * Math.cos(q1) + R2.L2 * Math.cos(q12), py = L1 * Math.sin(q1) + R2.L2 * Math.sin(q12);
      const J = [[-py, -R2.L2 * Math.sin(q12), Math.cos(q1)], [px, R2.L2 * Math.cos(q12), Math.sin(q1)]], r = [x - px, y - py];
      for (let i = 0; i < 3; i++) { B[i] += J[0][i] * r[0] + J[1][i] * r[1]; for (let j = 0; j < 3; j++) A[i][j] += J[0][i] * J[0][j] + J[1][i] * J[1][j]; }
    });
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), d = det(A);
    if (Math.abs(d) < 1e-12) break;
    for (let i = 0; i < 3; i++) M[i] += det(A.map((row, a) => row.map((v, b) => b === i ? B[a] : v))) / d;          // règle de Cramer
  }
  return M;
}
// Grandeurs de l'ISO 9283 pour un nuage P = [[dx, dy]…] d'écarts à la pose commandée (mm)
function rpStat(P) {
  const n = P.length; if (!n) return { n, bx: 0, by: 0, AP: 0, l: [], lm: 0, Sl: 0, RP: 0 };
  const bx = P.reduce((a, p) => a + p[0], 0) / n, by = P.reduce((a, p) => a + p[1], 0) / n, l = P.map(p => Math.hypot(p[0] - bx, p[1] - by)), lm = l.reduce((a, v) => a + v, 0) / n;
  const Sl = n > 1 ? Math.sqrt(l.reduce((a, v) => a + (v - lm) ** 2, 0) / (n - 1)) : 0;
  return { n, bx, by, AP: Math.hypot(bx, by), l, lm, Sl, RP: lm + 3 * Sl };
}
const rpSide = S => S.app === 'deux' && S.pts.length % 2 ? -1 : 1;     // côté de la prochaine arrivée
function rpStart(S) { S.rnd = rpRng(S.seed * 7919 + 13); S.M = S.etal === 'oui' ? rpEtal(S, S.rnd) : [0, 0, 0]; S.pts = []; S.run = []; S.ph = 0; S.hit = false;
  const [xc, yc] = RP.P[S.pose], p = rpReal(Object.assign({}, S, { br: 0 }), rpCmd([0, 0, 0], xc, yc), 1, S.rnd); S.ap0 = Math.hypot(p[0] - xc, p[1] - yc); }          // écart qu'aurait le robot sans étalonnage
// Une arrivée : la baie vise la pose, on relève l'écart de la pose atteinte
function rpHit(S) {
  const [xc, yc] = RP.P[S.pose], s = rpSide(S), p = rpReal(S, rpCmd(S.M, xc, yc), s, S.rnd); S.pts.push([p[0] - xc, p[1] - yc, s]);
  const st = rpStat(S.pts); S.run.push([st.n, st.AP, st.RP]);
}
function rpFin(S) { while (S.pts.length < RP.n) rpHit(S); S.ph = 0; S.hit = false; }
physMake('repet', {
  nav: 'Répétabilité et exactitude', t: 'Répétable n’est pas exact', s: 'Bras 2R · 30 arrivées sur la même pose · ISO 9283',
  but: 'Clique <b>Le même, étalonné</b> : l’exactitude AP devient sept fois meilleure. La répétabilité RP, elle, ne change pas.',
  btn: 'Trente arrivées sur le même point, vues au micromètre : le nuage, son barycentre, l’exactitude AP et la répétabilité RP ; puis l’étalonnage',
  keys: ['r6_bride', 'scara_bride_outil', 'stylo'], slow: 1, slows: [1, 3],
  init: () => ({ dz: 0.1, dL: -0.2, jeu: 1, br: 5, pose: 'b', app: 'un', etal: 'non', et: RP.et, seed: 1, pts: [], run: [], M: [0, 0, 0], ph: 0, hit: false }),
  sliders: [
    { k: 'dz', t: 'Erreur de zéro, axe 2', min: 0, max: 0.3, step: 0.01, f: v => fr(v, 2) + '°' },
    { k: 'dL', t: 'Erreur sur <b>L₁</b>', min: -0.5, max: 0.5, step: 0.05, f: v => (v > 0 ? '+ ' : '') + fr(v, 2) + ' mm' },
    { k: 'jeu', t: 'Jeu des réducteurs', min: 0, max: 3, step: 0.1, f: v => fr(v, 1) + '′' },
    { k: 'br', t: 'Bruit d’un axe (écart type)', min: 0, max: 20, step: 1, f: v => v + '″' },
  ],
  modes: [{ k: 'pose', t: 'Pose visée', o: [['a', 'Près'], ['b', 'Au milieu'], ['c', 'Bras tendu']] }, { k: 'app', t: 'Arrivée', o: [['un', 'Du même côté'], ['deux', 'Des deux côtés']] },
    { k: 'etal', t: 'Étalonnage', o: [['non', 'Avant'], ['oui', 'Après']] }],
  acts: [['Refaire 30 cycles', S => { S.seed++; rpStart(S); S.play = true; }], ['Finir tout de suite', S => rpFin(S)]],
  tog: [['noms', 'Noms'], ['iso', 'AP et RP']],
  pre: [['Répétable, mais pas exact', { dz: 0.1, dL: -0.2, jeu: 1, br: 5, pose: 'b', app: 'un', etal: 'non', et: RP.et }], ['Le même, étalonné', { dz: 0.1, dL: -0.2, jeu: 1, br: 5, pose: 'b', app: 'un', etal: 'oui', et: RP.et }],
    ['Arrivée des deux côtés : deux nuages', { dz: 0, dL: 0, jeu: 1.5, br: 4, pose: 'b', app: 'deux', etal: 'non', et: RP.et }], ['Le bruit seul', { dz: 0, dL: 0, jeu: 0, br: 5, pose: 'b', app: 'un', etal: 'non', et: 0 }],
    ['Bras tendu : le nuage s’étire', { dz: 0, dL: 0, jeu: 0, br: 10, pose: 'c', app: 'un', etal: 'non', et: RP.et }], ['Robot fatigué', { dz: 0.2, dL: -0.4, jeu: 3, br: 15, pose: 'b', app: 'deux', etal: 'non', et: RP.et }]],
  leg: [[LB.out, 'poses atteintes'], [LB.in, 'arrivées par l’autre côté'], [LB.bad, 'barycentre et exactitude AP'], [LB.vio, 'répétabilité RP']],
  reset(S) { S.seed = 1; rpStart(S); },
  change(S, k) { if (k !== 'view' && k !== 'slow' && k !== 'cut') rpStart(S); },
  step(S, dt) {
    if (S.pts.length >= RP.n) { S.ph = 0; S.hit = false; return; }
    S.ph += dt / RP.Tc;
    if (!S.hit && S.ph >= 0.5) { rpHit(S); S.hit = true; }
    if (S.ph >= 1) { S.ph = 0; S.hit = false; }
  },
  calc(S) {
    const st = rpStat(S.pts), [xc, yc] = RP.P[S.pose], qc = rpCmd([0, 0, 0], xc, yc), fini = st.n >= RP.n, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
    // Posture montrée : recul, arrivée dans le sens s, pause de mesure, départ vers le recul suivant
    const s0 = S.hit ? S.pts[st.n - 1][2] : rpSide(S), s1 = rpSide(S), f = fini ? 0 : S.ph < 0.5 ? s0 * (1 - sm(S.ph / 0.42)) : s1 * sm((S.ph - 0.62) / 0.38), q = [qc[0] - f * RP.da * DEG, qc[1] - f * RP.da * DEG];
    const m = Math.max(0.004, st.AP + st.RP, ...S.pts.map(p => Math.hypot(p[0], p[1]))), H = rpPas(m * 1.12);
    return Object.assign(st, { xc, yc, qc, q, fini, H });
  },
  scene(x, w, h, S, K, C) {
    const ink = C.encre, wide = w > h * 1.15, zs = Math.max(60, Math.min(wide ? w * 0.48 : w - 60, (wide ? h : h * 0.56) - 64)), zx = wide ? w - zs / 2 - 26 : w / 2, zy = wide ? h / 2 + 8 : h - zs / 2 - 34;
    const rw = wide ? w - zs - 64 : w - 24, rh = wide ? h - 50 : h - zs - 92, u = Math.min(rw / 450, rh / 395), ox = 12 + 75 * u + (rw - 450 * u) / 2, oy = 34 + 295 * u + (rh - 395 * u) / 2, wa = Math.max(7, 26 * u), P = (a, b) => [ox + a * u, oy - b * u];
    const arm = q => [P(0, 0), P(R2.L1 * Math.cos(q[0]), R2.L1 * Math.sin(q[0])), P(R2.L1 * Math.cos(q[0]) + R2.L2 * Math.cos(q[0] + q[1]), R2.L1 * Math.sin(q[0]) + R2.L2 * Math.sin(q[0] + q[1]))];
    // Le robot vu de dessus : limite du domaine, reculs, bras, pose visée
    physTxt(x, 'Le robot, vu de dessus', 14, 16, C.mute, C, 11.5, 'left', 700);
    x.strokeStyle = C.line; x.lineWidth = 1; x.setLineDash([4, 5]); x.beginPath(); x.arc(ox, oy, (R2.L1 + R2.L2) * u, -Math.PI * 0.62, 0.12); x.stroke(); x.setLineDash([]);
    (S.app === 'deux' ? [1, -1] : [1]).forEach(s => { const qa = [K.qc[0] - s * RP.da * DEG, K.qc[1] - s * RP.da * DEG], A = arm(qa), col = s > 0 ? LB.out : LB.in; lbArm(x, A, C, { ghost: true });
      x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); let a, b; for (let i = 0; i <= 12; i++) { const t = i / 12 * 0.9, pt = arm([qa[0] + s * t * RP.da * DEG, qa[1] + s * t * RP.da * DEG])[2]; i ? x.lineTo(pt[0], pt[1]) : x.moveTo(pt[0], pt[1]); a = b; b = pt; } x.stroke();
      physArrow(x, a[0], a[1], b[0], b[1], col, 2, 7); });
    lbArm(x, arm(K.q), C, { w: wa });
    const T = P(K.xc, K.yc), bs = 9; x.strokeStyle = ink; x.lineWidth = 1.2; x.strokeRect(T[0] - bs, T[1] - bs, 2 * bs, 2 * bs);
    if (S.show.noms) { physTxt(x, 'pose visée', T[0] + bs + 6, T[1] - bs - 7, ink, C, 11, 'left', 700); const B = P(0, 0); physTxt(x, 'axe 1', B[0] - wa * 1.5 - 6, B[1] - wa * 1.5 - 4, C.mute, C, 11, 'right'); const E = arm(K.q)[1]; physTxt(x, 'axe 2', E[0] + wa * 0.5 + 8, E[1] + wa * 0.5 + 10, C.mute, C, 11, 'left'); }
    // La loupe : le carré autour de la pose visée, grossi
    const x0 = zx - zs / 2, y0 = zy - zs / 2, k = zs / 2 / K.H, Z = (a, b) => [zx + a * k, zy - b * k];
    x.strokeStyle = C.mute; x.globalAlpha = 0.5; x.lineWidth = 1; x.beginPath(); if (wide) { x.moveTo(T[0] + bs, T[1] - bs); x.lineTo(x0, y0); x.moveTo(T[0] + bs, T[1] + bs); x.lineTo(x0, y0 + zs); } else { x.moveTo(T[0] - bs, T[1] + bs); x.lineTo(x0, y0); x.moveTo(T[0] + bs, T[1] + bs); x.lineTo(x0 + zs, y0); } x.stroke(); x.globalAlpha = 1;
    x.fillStyle = C.dark ? '#1F2327' : '#FBFAF8'; x.strokeStyle = ink; x.lineWidth = 1.2; x.beginPath(); x.rect(x0, y0, zs, zs); x.fill(); x.stroke();
    const gros = k / u, gp = 10 ** (Math.floor(Math.log10(gros)) - 1), gt = frInt(Math.round(gros / gp) * gp); physTxt(x, 'Autour de la pose visée, grossi environ ' + gt + ' fois', zx, y0 - 13, C.mute, C, 11.5, 'center', 700);
    x.save(); x.beginPath(); x.rect(x0, y0, zs, zs); x.clip();
    x.strokeStyle = C.line; x.lineWidth = 1; for (let i = -3; i <= 3; i++) { if (!i) continue; x.beginPath(); x.moveTo(zx + i * zs / 8, y0); x.lineTo(zx + i * zs / 8, y0 + zs); x.moveTo(x0, zy + i * zs / 8); x.lineTo(x0 + zs, zy + i * zs / 8); x.stroke(); }
    x.strokeStyle = ink; x.globalAlpha = 0.55; x.beginPath(); x.moveTo(zx, y0); x.lineTo(zx, y0 + zs); x.moveTo(x0, zy); x.lineTo(x0 + zs, zy); x.stroke(); x.globalAlpha = 1;
    const B = Z(K.bx, K.by), iso = S.show.iso && K.n > 1;
    if (iso) { x.beginPath(); x.arc(B[0], B[1], K.RP * k, 0, 2 * Math.PI); x.fillStyle = LB.vio; x.globalAlpha = 0.1; x.fill(); x.globalAlpha = 1; x.strokeStyle = LB.vio; x.lineWidth = 2; x.stroke(); }
    S.pts.forEach((p, i) => { const q = Z(p[0], p[1]), last = i === K.n - 1 && !K.fini; x.beginPath(); x.arc(q[0], q[1], last ? 4.6 : 3.1, 0, 2 * Math.PI); x.fillStyle = p[2] > 0 ? LB.out : LB.in; x.globalAlpha = last ? 1 : 0.8; x.fill(); x.globalAlpha = 1; if (last) { x.strokeStyle = ink; x.lineWidth = 1.2; x.stroke(); } });
    if (iso) { if (K.AP * k > 14) physArrow(x, zx, zy, B[0], B[1], LB.bad, 2.5, 9); physDisc(x, B[0], B[1], 4.2, LB.bad); x.strokeStyle = C.dark ? '#14171A' : '#fff'; x.lineWidth = 1.5; x.stroke(); }
    physDisc(x, zx, zy, 3.2, ink);
    if (iso) {   // étiquettes : AP du côté opposé au nuage par rapport à la flèche, RP sur le bord du cercle le plus loin du centre de la loupe
      const a = Math.atan2(B[1] - zy, B[0] - zx), r = K.RP * k, Q = S.pts.map(p => Z(p[0], p[1])).concat([B, [zx, zy]]);
      const near = (px, py, hw) => Q.reduce((n, q) => n + (Math.abs(q[0] - px) < hw + 5 && Math.abs(q[1] - py) < 12 ? 1 : 0), 0);          // points sous une étiquette
      physTxt(x, 'RP = ' + lbMm(K.RP), clamp(B[0], x0 + 46, x0 + zs - 46), B[1] - r - 11 > y0 + 10 ? B[1] - r - 11 : B[1] + r + 11 < y0 + zs - 10 ? B[1] + r + 11 : y0 + 14, LB.vio, C, 12, 'center', 800);
      if (K.AP * k > 44) { const c = [1, -1].map(sg => [clamp((zx + B[0]) / 2 - sg * Math.sin(a) * 16 - sg * Math.sign(Math.sin(a) || 1) * 34, x0 + 50, x0 + zs - 50), clamp((zy + B[1]) / 2 + sg * Math.cos(a) * 16, y0 + 12, y0 + zs - 12)]), p = near(c[0][0], c[0][1], 40) <= near(c[1][0], c[1][1], 40) ? c[0] : c[1];
        physTxt(x, 'AP = ' + lbMm(K.AP), p[0], p[1], LB.bad, C, 12, 'center', 800); }
      if (S.show.noms) { const c = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sy]) => [zx + sx * 8, zy + sy * 12, sx]), p = c.reduce((m, q) => near(q[0] + q[2] * 46, q[1], 46) < near(m[0] + m[2] * 46, m[1], 46) ? q : m);
        physTxt(x, 'pose commandée', p[0], p[1], ink, C, 10.5, p[2] > 0 ? 'left' : 'right', 600); }
    }
    x.restore();
    // Échelle : un carreau du quadrillage
    x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(x0, y0 + zs + 10); x.lineTo(x0 + zs / 8, y0 + zs + 10); x.moveTo(x0, y0 + zs + 6); x.lineTo(x0, y0 + zs + 14); x.moveTo(x0 + zs / 8, y0 + zs + 6); x.lineTo(x0 + zs / 8, y0 + zs + 14); x.stroke();
    physTxt(x, lbMm(K.H / 4), x0 + zs / 8 + 8, y0 + zs + 11, ink, C, 11.5, 'left', 700);
    physTxt(x, K.fini ? '30 cycles : mesure finie' : 'cycle ' + Math.min(RP.n, K.n + (S.hit ? 0 : 1)) + ' / ' + RP.n, x0 + zs, y0 + zs + 11, K.fini ? LB.ok : C.mute, C, 11.5, 'right', 700);
    if (S.show.noms && !(S.show.iso && K.n > 1)) physTxt(x, 'pose commandée', zx + 7, zy + 12, ink, C, 10.5, 'left', 600);
  },
  graphs(S, K, C) {
    const d = S.pts.map(p => Math.hypot(p[0], p[1])), top = Math.max(1e-4, ...d, ...K.l, K.RP, ...S.run.map(r => Math.max(r[1], r[2]))), um = top < 0.2, c = um ? 1000 : 1, y1 = lbNice(top * c * 1.08), ax = { u: um ? 'µm' : 'mm', y0: 0, y1, x0: 0, x1: 32, xf: v => v ? frInt(v) : 'cycle', noCur: true };
    const M = (a, col) => a.map((v, i) => ({ x: i + 1, y: v * c, c: col, r: 3 }));
    return [
      Object.assign({ t: 'Écart à la pose commandée', s: [{ c: LB.out, n: 'chaque arrivée', thin: true, dot: false, pts: d.map((v, i) => [i + 1, v * c]) }, { c: LB.bad, n: 'AP', dash: [6, 4], dot: false, f: () => K.AP * c }], marks: M(d, LB.out) }, ax),
      Object.assign({ t: 'Distance au barycentre', s: [{ c: LB.out, n: 'l de chaque arrivée', thin: true, dot: false, pts: K.l.map((v, i) => [i + 1, v * c]) }, { c: C.mute, n: 'moyenne', dash: [3, 4], dot: false, f: () => K.lm * c }, { c: LB.vio, n: 'RP', dash: [6, 4], dot: false, f: () => K.RP * c }], marks: M(K.l, LB.out) }, ax),
      Object.assign({ t: 'AP et RP au fil des cycles', s: [{ c: LB.bad, n: 'AP', lw: 2.5, pts: S.run.map(r => [r[0], r[1] * c]) }, { c: LB.vio, n: 'RP', lw: 2.5, pts: S.run.filter(r => r[0] > 2).map(r => [r[0], r[2] * c]) }] }, ax),
    ];
  },
  vals: (S, K) => [['Cycles faits', K.n + ' / ' + RP.n], ['Exactitude AP', K.n ? lbMm(K.AP) : '…', K.AP > 0.1], ['Répétabilité RP', K.n > 2 ? lbMm(K.RP) : '…', K.RP > 0.1],
    ['Distance moyenne l̄ · écart type S', K.n > 2 ? lbMm(K.lm) + ' · ' + lbMm(K.Sl) : '…'], ['Barycentre : écart en x · en y', K.n ? lbMm(K.bx) + ' · ' + lbMm(K.by) : '…'], ['AP / RP', K.n > 2 && K.RP > 1e-6 ? fr(K.AP / K.RP, 1) : '…'],
    ...(S.etal === 'oui' ? [['Zéro de l’axe 2 identifié', fr(S.M[1] / DEG, 3) + '°'], ['Écart sur L₁ identifié', (S.M[2] > 0 ? '+ ' : '') + fr(S.M[2], 2) + ' mm']] : [['LR Mate 200iD, annoncé', '± ' + fr(RP.cat.lr, 2) + ' mm'], ['ABB IRB 1600, mesuré', frInt(RP.cat.abbM[0] * 1000) + ' à ' + frInt(RP.cat.abbM[1] * 1000) + ' µm']])],
  notes: (S, K) => !K.fini ? '<p class="pm-note">La norme demande 30 cycles avant de conclure. « Finir tout de suite » saute l’attente.</p>'
    : S.app === 'deux' && S.jeu > 0 && K.RP > 0.03 ? `<p class="pm-warn">Deux nuages : selon le côté d’arrivée, le jeu des réducteurs laisse le bras en avance ou en retard. La répétabilité passe à ${lbMm(K.RP)}. Un programme soigné arrive toujours du même côté.</p>`
    : S.etal === 'oui' ? `<p class="pm-note">Étalonné : l’écart au point demandé passe de ${lbMm(S.ap0)} à ${lbMm(K.AP)}. Le nuage, lui, garde sa taille : l’étalonnage ne change pas la répétabilité.${K.AP > 2 * K.RP ? ' Ce qui reste vient de ce que le modèle ne contient pas : ici, l’erreur de transmission des réducteurs.' : ''}</p>`
    : K.AP > 3 * K.RP ? `<p class="pm-warn">Répétable, mais pas exact : le robot revient à ${lbMm(K.RP)} près au même endroit, mais cet endroit est à ${lbMm(K.AP)} du point demandé.</p>`
    : K.AP > K.RP ? `<p class="pm-note">Mesure finie. Le nuage est un peu décalé : AP = ${lbMm(K.AP)}, plus que RP = ${lbMm(K.RP)}.${S.et ? ' Même sans erreur de zéro ni de longueur, il reste l’erreur de transmission des réducteurs (' + S.et + '″), la même à chaque arrivée.' : ''}</p>`
    : `<p class="pm-note">Mesure finie. Le nuage est centré sur le point demandé : AP = ${lbMm(K.AP)}, plus petit que RP = ${lbMm(K.RP)}.</p>`,
  text: {
    voir: (S, K) => `<p>Le bras 2R de l’atelier vise 30 fois le même point. À gauche, tu le vois de dessus : il recule, revient, s’arrête, et on relève où est sa pointe.</p>
      <p>À droite, la loupe : le petit carré autour du point visé, grossi des milliers de fois. Un carreau vaut <b>${lbMm(K.H / 4)}</b>.</p>
      <ul><li>Le point noir au centre : la <b>pose commandée</b>.</li><li>Chaque point bleu : une <b>pose atteinte</b>. Elles forment un nuage.</li>
      <li>Le point rouge : le <b>barycentre</b> du nuage. La flèche rouge mesure l’<b>exactitude AP</b>.</li><li>Le cercle violet a pour rayon la <b>répétabilité RP</b> : presque tout le nuage est dedans.</li></ul>
      <p>Joue avec les curseurs. L’erreur de zéro et l’erreur de longueur <b>déplacent</b> le nuage sans le grossir. Le bruit le <b>grossit</b> sans le déplacer. Le jeu <b>déplace</b> tout le nuage si tu arrives toujours du même côté, comme une erreur de zéro. Des deux côtés, il le <b>dédouble</b>.</p>
      <p>Puis passe l’étalonnage sur « Après » : le nuage revient près du centre, mais il garde sa taille.</p>`,
    lois: (S, K) => `<h4>Les deux mesures de l’ISO 9283</h4><p>On commande n = ${RP.n} fois la même pose, et on mesure les n poses atteintes (x<sub>j</sub>, y<sub>j</sub>).</p>
      <p>Barycentre : x̄ = Σ x<sub>j</sub> / n, ȳ = Σ y<sub>j</sub> / n.</p>
      <p><b>Exactitude</b> : AP = √((x̄ − x<sub>c</sub>)² + (ȳ − y<sub>c</sub>)²)${K.n ? ' = <b>' + lbMm(K.AP) + '</b>' : ''}. C’est la distance de la pose commandée au barycentre.</p>
      <p><b>Répétabilité</b> : l<sub>j</sub> est la distance de la pose j au barycentre, l̄ leur moyenne, S leur écart type. RP = l̄ + 3·S${K.n > 2 ? ' = ' + lbMm(K.lm) + ' + 3 × ' + lbMm(K.Sl) + ' = <b>' + lbMm(K.RP) + '</b>' : ''}.</p>
      <p class="pm-note">Ne confonds pas avec la norme américaine ANSI/RIA R15.05 : elle prend la moyenne des distances, sans le terme 3·S. Ses chiffres sont plus flatteurs.</p>
      <h4>Qui fait quoi</h4><p>Ce qui se répète à l’identique (zéro d’un codeur, longueur d’un segment, erreur de transmission d’un réducteur) déplace tout le nuage : c’est de l’exactitude. Ce qui change d’une fois à l’autre (bruit, frottement, jeu selon le sens d’arrivée) étale le nuage : c’est de la répétabilité.</p>
      <p>Bras tendu, une petite erreur d’angle déplace la pointe surtout en travers du bras : le nuage s’étire. Sa forme est celle de l’ellipse de vitesse du labo « Ellipses ».</p>
      <h4>L’étalonnage</h4><p>On mesure la pointe dans ${RP.cal.length} postures avec un laser de poursuite. Pour de petites erreurs Δπ des paramètres, l’écart mesuré vaut Δx = J<sub>π</sub>·Δπ. On résout aux moindres carrés, et la baie corrige son modèle. Ce labo fait vraiment ce calcul, sur trois paramètres : les deux zéros et L₁.${S.etal === 'oui' ? ` Il trouve ${fr(S.M[1] / DEG, 3)}° pour le zéro de l’axe 2 (vrai : ${fr(S.dz, 2)}°) et ${fr(S.M[2], 2)} mm pour L₁ (vrai : ${fr(S.dL, 2)} mm).` : ''}</p>
      <p>Ce qui reste après : ce que le modèle ne contient pas. Ici, l’erreur de transmission des réducteurs (${S.et}″, ordre de grandeur).</p>
      <p class="pm-note">Formules : ISO 9283, reprises du rapport NIST IR 4478. Jeu de départ : 1′, le <i>lost motion</i> d’un réducteur Nabtesco RV-25N. Bruit et erreur de transmission : ordres de grandeur, non sourcés pour ce bras.</p>`,
    robot: () => `<h4>Ce que disent les fiches techniques</h4><p>Les constructeurs annoncent la <b>répétabilité</b>, mesurée en arrivant toujours du même côté : ± ${fr(RP.cat.lr, 2)} mm pour un FANUC LR Mate 200iD, ± ${fr(RP.cat.ur, 2)} mm pour un UR5e. L’exactitude, elle, n’est presque jamais écrite.</p>
      <h4>Des mesures réelles</h4><p>Sur un ABB IRB 1600 mesuré au laser de poursuite (mémoire d’A. Nubiola, ÉTS Montréal) :</p>
      <ul><li>répétabilité annoncée ${frInt(RP.cat.abb * 1000)} µm, mesurée ${frInt(RP.cat.abbM[0] * 1000)} à ${frInt(RP.cat.abbM[1] * 1000)} µm selon la pose ;</li><li>sans temps de stabilisation et dans un ordre quelconque : ${frInt(RP.cat.abbD[0] * 1000)} à ${frInt(RP.cat.abbD[1] * 1000)} µm ;</li>
      <li>erreur de position avant étalonnage : ${fr(RP.cat.av[0], 2)} mm en moyenne, ${fr(RP.cat.av[1], 2)} mm au pire ;</li><li>après étalonnage (34 paramètres) : ${fr(RP.cat.ap[0], 2)} mm en moyenne, ${fr(RP.cat.ap[1], 2)} mm au pire.</li></ul>
      <p>Ce robot est donc 25 à 50 fois plus répétable qu’exact. En arrivant de n’importe quel côté, la répétabilité peut doubler, ou pire.</p>
      <h4>Pourquoi c’est important</h4><p>Un point <b>appris</b> au pupitre ne demande que de la répétabilité : le robot retourne où on l’a amené. Un point <b>calculé</b> (programmation hors ligne, caméra) demande de l’exactitude. Sans étalonnage du robot, ABB annonce ${RP.cat.cel[0]} à ${RP.cat.cel[1]} mm d’écart entre le robot simulé et le vrai ; avec son option d’étalonnage, environ ${fr(RP.cat.aa, 1)} mm. Pourquoi 8 à 15 mm ici, et ${fr(RP.cat.av[0], 2)} mm plus haut ? La brochure parle de toute une gamme, dont de grands robots ; le mémoire a mesuré un seul petit robot.</p>
      <h4>Dans l’atelier</h4><p>Les leçons supposent un robot parfait : le MGD donne la pose exacte. Ce labo montre l’écart entre ce modèle et une machine réelle.</p>`,
  },
});

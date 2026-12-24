// ===== Labo : dynamique du bras 2R (couples nécessaires pour suivre un mouvement) =====
// Modèle inverse : τ = M(q)·q̈ + c(q, q̇) + g(q) (Lynch & Park [MR] éq. (8.9), (8.10) ; formules générales : docs/PHYSIQUE.md § 5.1). Avec
//   A1 : inertie autour de l'axe 1 de tout ce qui est fixé au segment 1 (plat, actionneur du coude) et de la masse du segment 2 ramenée au coude,
//   A2 : inertie du segment 2 et de sa charge autour de l'axe 2, S2 = m2·ℓc2 son moment statique, Jr = N²·Jm l'inertie du rotor vue de l'articulation :
//   M11 = Jr + A1 + A2 + 2·L1·S2·cos q2 ; M12 = A2 + L1·S2·cos q2 ; M22 = Jr + A2 ; h = L1·S2·sin q2
//   τ1 = M11·q̈1 + M12·q̈2 − h·(2·q̇1·q̇2 + q̇2²) + g1 ; τ2 = M12·q̈1 + M22·q̈2 + h·q̇1² + g2
//   g1 = (S1·cos q1 + S2·cos(q1 + q2))·g ; g2 = S2·cos(q1 + q2)·g (plan vertical, angles depuis l'horizontale ; nuls dans un plan horizontal).
// Négligés : frottement et rendement des réducteurs (labo « Frottement »), couplage gyroscopique du rotor du coude (en N·Jm, petit devant N²·Jm).
// Mouvement : aller et retour entre deux postures, loi polynomiale de degré 5 (vitesse et accélération nulles aux deux bouts), pause tp entre les deux.
// Constantes. L : longueurs (m), lues dans R2. Moteur : Yaskawa SGM7J-04A (400 W), [YAS-M] p. 4-4, PHYSIQUE.md § 9.7 :
//   Jm inertie du rotor (kg·m²), Tn · Tm couple nominal · maximal (N·m), wn · wm vitesse nominale · maximale (tr/min).
// N : rapports proposés (30 : celui de la fiche du 2R de l'atelier ; 100 : l'exemple du § 9.7). M : postures de départ et d'arrivée (°) de chaque mouvement.
// Non sourcés (les masses des segments d'un robot ne sont presque jamais publiées, § 9.7) : mb, masses des deux plats, calculées pour de l'aluminium
//   de 40 × 8 mm (2 700 kg/m³, soit 0,864 kg/m, sur la longueur + 40 mm) ; ma, masse de l'actionneur du coude (moteur et réducteur) : ordre de grandeur.
// Références réelles citées dans les textes (§ 9.7) : PUMA 560 [ARMSTRONG], inertie des moteurs vue des axes 1 et 2 (tableau 6 : 1,14 et 4,71 kg·m²) et du bras seul, au
//   moins et au plus selon la posture (tableau A4, moteurs retranchés : 1,4 à 3,9 et 1,3 à 2,8 kg·m² ; le 0,539 du tableau 6 est pris au centre de gravité du segment) ; UR5e [UR-DH] (masses des segments 2 et 3 : 8,058 et 2,846 kg).
const DY = { L: [R2.L1 / 1000, R2.L2 / 1000], mb: [0.207, 0.164], ma: 1.5, Jm: 0.486e-4, Tn: 1.27, Tm: 4.46, wn: 3000, wm: 6000, N: [1, 3, 5, 10, 20, 30, 50, 80, 100, 160], g: 9.81, tp: 0.35,
  M: { 12: [[-10, 30], [80, 110]], 1: [[-10, 60], [80, 60]], 2: [[40, -100], [40, 100]] }, puma: [[1.14, 1.4, 3.9], [4.71, 1.3, 2.8]], ur: [8.058, 2.846] };
// Angles, vitesses, accélérations des deux axes à l'instant t du cycle : [[q, q̇, q̈], [q, q̇, q̈]] (rad, s)
function dyQ(S, t) {
  const [A, B] = DY.M[S.mvt], T = S.T, c = 2 * (T + DY.tp); t = ((t % c) + c) % c;
  const back = t >= T + DY.tp, u = clamp((back ? t - T - DY.tp : t) / T, 0, 1), s = u * u * u * (10 - 15 * u + 6 * u * u), ds = 30 * u * u * (1 - u) ** 2 / T, dds = 60 * u * (1 - u) * (1 - 2 * u) / (T * T), k = back ? -1 : 1;
  return [0, 1].map(i => { const d = (B[i] - A[i]) * DEG; return [(back ? B[i] : A[i]) * DEG + k * d * s, k * d * ds, k * d * dds]; });
}
// Couples aux deux articulations, terme par terme (N·m), et matrice d'inertie (kg·m²)
function dyTau(S, Q) {
  const [L1, L2] = DY.L, N = DY.N[S.iN], Jr = N * N * DY.Jm, [q1, w1, a1] = Q[0], [q2, w2, a2] = Q[1], gv = S.plan === 'v' ? DY.g : 0, m2 = DY.mb[1] + S.mc;
  const S2 = DY.mb[1] * L2 / 2 + S.mc * L2, A2 = DY.mb[1] * L2 * L2 / 3 + S.mc * L2 * L2, A1 = DY.mb[0] * L1 * L1 / 3 + (DY.ma + m2) * L1 * L1, S1 = DY.mb[0] * L1 / 2 + (DY.ma + m2) * L1;
  const h = L1 * S2 * Math.sin(q2), Mb = A1 + A2 + 2 * L1 * S2 * Math.cos(q2), M12 = A2 + L1 * S2 * Math.cos(q2);
  const t1 = { rot: Jr * a1, bras: Mb * a1, cpl: M12 * a2, vit: -h * (2 * w1 * w2 + w2 * w2), pes: gv * (S1 * Math.cos(q1) + S2 * Math.cos(q1 + q2)) };
  const t2 = { rot: Jr * a2, bras: A2 * a2, cpl: M12 * a1, vit: h * w1 * w1, pes: gv * S2 * Math.cos(q1 + q2) };
  t1.tot = t1.rot + t1.bras + t1.cpl + t1.vit + t1.pes; t2.tot = t2.rot + t2.bras + t2.cpl + t2.vit + t2.pes;
  return { t1, t2, Mb, M12, A1, A2, S2, Jr, N };
}
// Tout le cycle, échantillonné une fois par réglage : lignes [t, τ1 total, rotor, bras, couplage, vitesses, poids, τ2 …, q̇1, q̇2], pointes et valeurs efficaces
function dyCyc(S) {
  const key = [S.iN, S.mc, S.T, S.plan, S.mvt].join(); if (S.cy && S.cy.key === key) return S.cy;
  const c = 2 * (S.T + DY.tp), n = 320, R = [], pts = Array.from({ length: 12 }, () => []), yMax = [0.01, 0.01], pk = [0, 0], pw = [0, 0], ef = [0, 0], T = ['tot', 'rot', 'bras', 'cpl', 'vit', 'pes'];
  for (let i = 0; i <= n; i++) {
    const t = c * i / n, Q = dyQ(S, Math.min(t, c - 1e-9)), D = dyTau(S, Q), row = [t, ...T.map(k => D.t1[k]), ...T.map(k => D.t2[k]), Q[0][1], Q[1][1]];
    R.push(row);
    for (let j = 0; j < 12; j++) { const v = row[1 + j]; pts[j].push([t, v]); const ax = j < 6 ? 0 : 1; if (Math.abs(v) > yMax[ax]) yMax[ax] = Math.abs(v); }
    [D.t1.tot, D.t2.tot].forEach((v, j) => { pk[j] = Math.max(pk[j], Math.abs(v)); ef[j] += v * v / (n + 1); pw[j] = Math.max(pw[j], Math.abs(Q[j][1])); });
  }
  return S.cy = { key, c, R, pts, yMax, pk, pw, ef: ef.map(Math.sqrt) };
}
physMake('dyn2r', {
  nav: 'Dynamique du bras 2R', t: 'Quel couple pour ce mouvement ?', s: 'Bras 2R · inertie qui change avec la posture · couplage des axes · rapport de réduction',
  but: 'Clique <b>Axe 2 seul : l’axe 1 doit résister</b> : l’axe 1 ne bouge pas, et pourtant son moteur force plus que celui de l’axe 2.',
  btn: 'Les couples que les deux moteurs doivent fournir, terme par terme : inertie, couplage entre axes, vitesses, poids ; et ce que change le réducteur',
  keys: ['plat_alu'], slow: 2, slows: [1, 2, 5, 20],
  init: () => ({ iN: 5, mc: 0.5, T: 0.5, plan: 'v', mvt: '12', t: 0, cy: null }),
  sliders: [
    { k: 'iN', t: 'Rapport de réduction <b>N</b>', min: 0, max: DY.N.length - 1, step: 1, f: v => '1 : ' + DY.N[v] },
    { k: 'mc', t: 'Charge en bout de bras', min: 0, max: 2, step: 0.1, f: v => fr(v, 1) + ' kg' },
    { k: 'T', t: 'Durée du mouvement', min: 0.2, max: 2, step: 0.05, f: v => fr(v, 2) + ' s' },
  ],
  modes: [{ k: 'plan', t: 'Plan du bras', o: [['v', 'Vertical'], ['h', 'Horizontal']] }, { k: 'mvt', t: 'Mouvement', o: [['12', 'Deux axes'], ['1', 'Axe 1 seul'], ['2', 'Axe 2 seul']] }],
  tog: [['noms', 'Noms'], ['dec', 'Détail des couples']],
  pre: [['Bras de labo, rapport 30', { iN: 5, mc: 0.5, T: 0.5, plan: 'v', mvt: '12' }], ['Entraînement direct : tout se couple', { iN: 0, mc: 0.5, T: 1, plan: 'h', mvt: '2' }],
    ['Rapport 100 : le rotor domine', { iN: 8, mc: 0.5, T: 0.5, plan: 'h', mvt: '12' }], ['Trop vite pour les moteurs', { iN: 9, mc: 0.5, T: 0.25, plan: 'v', mvt: '12' }],
    ['Axe 2 seul : l’axe 1 doit résister', { iN: 3, mc: 1, T: 0.4, plan: 'h', mvt: '2' }], ['Charge de 2 kg, à la verticale', { iN: 5, mc: 2, T: 0.5, plan: 'v', mvt: '12' }]],
  leg: [[LB.f, 'rotor'], [LB.in, 'inertie du bras'], [LB.out, 'couplage avec l’autre axe'], [LB.vio, 'vitesses'], [LB.fix, 'poids']],
  reset(S) { S.t = 0; },
  venu(S, lecon) { if (lecon.id === 'dynamique' && S.plan !== 'h') { S.plan = 'h'; S.pi = null; } },      // cette leçon parle d'un bras posé à plat
  step(S, dt) { S.t += dt; },
  calc(S) {
    const cy = dyCyc(S), tc = ((S.t % cy.c) + cy.c) % cy.c, Q = dyQ(S, tc), D = dyTau(S, Q), N = D.N, rpm = 30 / Math.PI;
    return Object.assign(D, { cy, tc, Q, q: [Q[0][0], Q[1][0]], back: tc >= S.T + DY.tp, M11: D.Jr + D.Mb, M22: D.Jr + D.A2, tm: [D.t1.tot / N, D.t2.tot / N], wm: [Q[0][1] * N * rpm, Q[1][1] * N * rpm],
      pkm: cy.pk.map(v => v / N), efm: cy.ef.map(v => v / N), pwm: cy.pw.map(v => v * N * rpm), Nopt: Math.sqrt(D.Mb / DY.Jm) });
  },
  scene(x, w, h, S, K, C) {
    const ink = C.encre, wide = w > h * 1.15, aw = wide ? w * 0.6 : w, ah = wide ? h : h * 0.58, u = Math.min((aw - 30) / 0.66, (ah - 66) / 0.54), ox = 15 + 0.23 * u + (aw - 30 - 0.66 * u) / 2, oy = 52 + 0.38 * u + (ah - 66 - 0.54 * u) / 2;
    const [L1, L2] = DY.L, P = (a, b) => [ox + a * u, oy - b * u], arm = q => [P(0, 0), P(L1 * Math.cos(q[0]), L1 * Math.sin(q[0])), P(L1 * Math.cos(q[0]) + L2 * Math.cos(q[0] + q[1]), L1 * Math.sin(q[0]) + L2 * Math.sin(q[0] + q[1]))];
    const vert = S.plan === 'v', A = arm(K.q), wa = Math.max(7, 0.04 * u), pkMax = Math.max(K.cy.pk[0], K.cy.pk[1], 1e-6);
    physTxt(x, vert ? 'Le bras vu de côté : plan vertical, le poids compte' : 'Le bras vu de dessus : plan horizontal, pas de poids', 14, 16, C.mute, C, 11.5, 'left', 700);
    if (vert) { x.fillStyle = C.dark ? '#3D434B' : '#C9CED4'; x.fillRect(ox - wa * 1.2, oy, wa * 2.4, Math.min(0.15 * u, h - oy - 4)); }          // colonne qui porte le bras
    lbArm(x, arm(DY.M[S.mvt][K.back ? 0 : 1].map(v => v * DEG)), C, { ghost: true });
    lbArm(x, A, C, { w: wa, pen: false });
    const rc = 4 + 9 * Math.cbrt(S.mc); if (S.mc > 0) { physDisc(x, A[2][0], A[2][1], rc, C.dark ? '#8A929C' : '#59606A'); x.strokeStyle = ink; x.lineWidth = 1; x.stroke(); }
    if (vert) { const kN = 2.6; [[A[1], DY.ma], [A[2], S.mc]].forEach(([p, m]) => { if (m > 0) physArrow(x, p[0], p[1], p[0], p[1] + m * DY.g * kN, LB.fix, 3, 8); }); }
    // Couples : arcs aux deux articulations, à l'échelle de la plus grande pointe du cycle
    [[A[0], K.t1.tot, K.q[0], wa * 1.5 + 12, 'τ₁'], [A[1], K.t2.tot, K.q[0] + K.q[1], wa * 0.6 + 16, 'τ₂']].forEach(([p, tq, a0, r, nom]) => {
      const d = 1.9 * tq / pkMax; if (Math.abs(d) > 0.06) lbArc(x, p[0], p[1], r, a0 + 0.3 * Math.sign(d), a0 + 0.3 * Math.sign(d) + d, LB.in, 3.5, 9);
      const ae = a0 + 0.3 * Math.sign(d || 1) + d + 0.22 * Math.sign(d || 1); physTxt(x, nom, p[0] + (r + 4) * Math.cos(ae), p[1] - (r + 4) * Math.sin(ae), LB.in, C, 12.5, 'center', 800);
    });
    physTxt(x, 'τ₁ = ' + fr(K.t1.tot, Math.abs(K.t1.tot) < 10 ? 2 : 1) + ' N·m · τ₂ = ' + fr(K.t2.tot, Math.abs(K.t2.tot) < 10 ? 2 : 1) + ' N·m', 14, 35, LB.in, C, 12.5, 'left', 800);
    if (S.show.noms) { if (S.mc > 0) physTxt(x, 'charge ' + fr(S.mc, 1) + ' kg', Math.min(A[2][0], aw - 44), A[2][1] - rc - 9, C.mute, C, 11, 'center'); }
    // Côté moteurs : couple et vitesse de chaque moteur, face à ses limites
    const gx = wide ? aw + 8 : 24, gw = Math.min(wide ? w - aw - 26 : w - 48, 420), gy = wide ? Math.max(40, h * 0.5 - 124) : ah + 24;
    physTxt(x, 'Côté moteurs, derrière le réducteur 1 : ' + K.N, gx, gy, C.mute, C, 11.5, 'left', 700);
    [['Moteur 1 · couple', K.tm[0], K.pkm[0], DY.Tn, DY.Tm, 'N·m'], ['Moteur 1 · vitesse', K.wm[0], K.pwm[0], DY.wn, DY.wm, 'tr/min'], ['Moteur 2 · couple', K.tm[1], K.pkm[1], DY.Tn, DY.Tm, 'N·m'], ['Moteur 2 · vitesse', K.wm[1], K.pwm[1], DY.wn, DY.wm, 'tr/min']].forEach(([nom, v, pk, nomi, max, un], i) => {
      const y = gy + 30 + i * 50, full = max * 1.5, X = a => gx + gw * clamp(Math.abs(a) / full, 0, 1), bad = pk > max, f = a => un === 'N·m' ? fr(Math.abs(a), 2) : frInt(Math.abs(a));
      physTxt(x, nom, gx, y, ink, C, 11.5, 'left', 600); physTxt(x, (gw > 300 ? f(v) + ' ' + un + ' · ' : '') + 'pointe ' + f(pk) + (gw > 300 ? '' : ' ' + un), gx + gw, y, bad ? LB.bad : C.mute, C, 11.5, 'right', bad ? 800 : 600);
      [[0, nomi, LB.ok], [nomi, max, LB.f], [max, full, LB.bad]].forEach(([a, b, col]) => { x.fillStyle = col; x.globalAlpha = 0.3; x.fillRect(X(a), y + 11, X(b) - X(a), 9); }); x.globalAlpha = 1;
      x.fillStyle = ink; x.fillRect(gx, y + 13, X(v) - gx, 5); x.beginPath(); x.moveTo(X(pk), y + 21); x.lineTo(X(pk) - 5, y + 28); x.lineTo(X(pk) + 5, y + 28); x.closePath(); x.fillStyle = bad ? LB.bad : ink; x.fill();
    });
    (gw > 300 ? ['vert : en continu · jaune : en pointe · rouge : hors limite · triangle : pointe du cycle'] : ['vert : en continu · jaune : en pointe', 'rouge : hors limite · triangle : pointe du cycle']).forEach((s, i) => physTxt(x, s, gx, gy + 30 + 4 * 50 + i * 14, C.mute, C, 10, 'left', 500));
  },
  graphs(S, K, C) {
    const pts = K.cy.pts, dec = S.show.dec, ser = o => (dec ? [['rotor', LB.f, 1], ['bras', LB.in, 2], ['couplage', LB.out, 3], ['vitesses', LB.vio, 4], ['poids', LB.fix, 5]].map(([n, c, i]) => ({ c, n, thin: true, pts: pts[o + i] })) : []).concat([{ c: C.ink, n: 'total', lw: 3, pts: pts[o] }]);
    const ax = j => ({ u: 'N·m', y: lbNice(K.cy.yMax[j] * 1.05), x0: 0, x1: K.cy.c, xf: v => fr(v, 2) + ' s', cur: K.tc });
    const [L1] = DY.L, m11 = d => K.A1 + K.A2 + 2 * L1 * K.S2 * Math.cos(d * DEG), q2 = wrap180(K.q[1] / DEG);
    return [
      Object.assign({ t: 'Couple à l’axe 1', s: ser(0) }, ax(0)), Object.assign({ t: 'Couple à l’axe 2', s: ser(6) }, ax(1)),
      { t: 'Inertie vue par l’axe 1, selon l’angle du coude', u: 'kg·m²', y0: 0, y1: lbNice((K.Jr + m11(0)) * 1.1), x0: -180, x1: 180, xu: '°', cur: q2,
        s: [{ c: LB.f, n: 'rotor seul', dash: [5, 4], f: () => K.Jr }, { c: LB.in, n: 'bras seul', f: m11 }, { c: C.ink, n: 'total', lw: 3, f: d => K.Jr + m11(d) }] },
    ];
  },
  vals: (S, K) => [['Inertie vue par l’axe 1', fr(K.M11, 3) + ' kg·m²'], ['dont le rotor, N² · J<sub>m</sub>', fr(K.Jr, 3) + ' kg·m² (' + frInt(100 * K.Jr / K.M11) + ' %)'],
    ['Couples aux axes 1 · 2', fr(K.t1.tot, 2) + ' · ' + fr(K.t2.tot, 2) + ' N·m'], ['Pointes sur le cycle', fr(K.cy.pk[0], 2) + ' · ' + fr(K.cy.pk[1], 2) + ' N·m'],
    ['Moteur 1 : pointe · efficace', fr(K.pkm[0], 2) + ' · ' + fr(K.efm[0], 2) + ' N·m', K.pkm[0] > DY.Tm || K.efm[0] > DY.Tn], ['Moteur 2 : pointe · efficace', fr(K.pkm[1], 2) + ' · ' + fr(K.efm[1], 2) + ' N·m', K.pkm[1] > DY.Tm || K.efm[1] > DY.Tn],
    ['Vitesse des moteurs, au pire', frInt(Math.max(...K.pwm)) + ' tr/min', Math.max(...K.pwm) > DY.wm], ['Adaptation d’inertie √(J / J<sub>m</sub>)', '1 : ' + frInt(K.Nopt)]],
  notes(S, K) {
    const tq = Math.max(...K.pkm), ef = Math.max(...K.efm), sp = Math.max(...K.pwm), o = [];
    if (tq > DY.Tm) o.push(`<p class="pm-warn">Pas assez de couple : il faudrait ${fr(tq, 2)} N·m en pointe, le moteur en donne ${fr(DY.Tm, 2)} au plus. Augmente le rapport, allège la charge ou allonge la durée.</p>`);
    else if (ef > DY.Tn) o.push(`<p class="pm-warn">Le moteur chauffe : ${fr(ef, 2)} N·m efficaces sur le cycle, pour ${fr(DY.Tn, 2)} N·m en continu.</p>`);
    if (sp > DY.wm) o.push(`<p class="pm-warn">Trop vite : le moteur devrait tourner à ${frInt(sp)} tr/min, sa limite est ${frInt(DY.wm)}. Baisse le rapport ou allonge la durée.</p>`);
    if (!o.length) o.push(`<p class="pm-note">Les deux moteurs tiennent ce mouvement. ${K.N === 1 ? 'En entraînement direct, tout le couple de l’articulation arrive sur le moteur.' : 'Le rotor compte pour ' + frInt(100 * K.Jr / K.M11) + ' % de l’inertie vue par l’axe 1.'}</p>`);
    return o.join('');
  },
  text: {
    voir: () => `<p>Le bras 2R de l’atelier fait un aller et retour entre deux postures. La baie sait où il doit être à chaque instant. Ce labo calcule le <b>couple</b> que chaque articulation doit recevoir pour y arriver : les arcs orange.</p>
      <p>Les deux premiers graphes découpent ce couple, axe par axe :</p>
      <ul><li><b>rotor</b> (jaune) : accélérer le rotor du moteur, qui tourne N fois plus vite que le bras ;</li><li><b>inertie du bras</b> (orange) : accélérer les masses du bras ;</li>
      <li><b>couplage</b> (bleu) : quand l’autre axe accélère, il pousse sur celui-ci ;</li><li><b>vitesses</b> (violet) : effets centrifuge et de Coriolis ;</li><li><b>poids</b> (gris) : tenir le bras contre la pesanteur.</li></ul>
      <p>Le troisième graphe montre l’inertie que voit l’axe 1 : elle change quand le coude se plie. Bras tendu, les masses sont loin : l’inertie est maximale.</p>
      <p>À droite du schéma, les deux moteurs face à leurs limites. Change le <b>rapport de réduction</b> : petit, le moteur manque de couple ; grand, il manque de vitesse.</p>`,
    lois: (S, K) => `<h4>Le modèle</h4><p>τ = M(q)·q̈ + c(q, q̇) + g(q). M est la matrice d’inertie : elle dépend de la posture.</p>
      <p>M₁₁ = N²·J<sub>m</sub> + A₁ + A₂ + 2·L₁·S₂·cos q₂ = <b>${fr(K.M11, 3)}</b> kg·m²<br>M₁₂ = A₂ + L₁·S₂·cos q₂ = ${fr(K.M12, 4)} kg·m²<br>M₂₂ = N²·J<sub>m</sub> + A₂ = ${fr(K.M22, 3)} kg·m²</p>
      <p>A₁ = ${fr(K.A1, 4)} et A₂ = ${fr(K.A2, 4)} kg·m² sont les inerties des deux segments autour de leur axe ; S₂ = ${fr(K.S2, 4)} kg·m est le moment statique du segment 2 (masse × distance de son centre de masse).</p>
      <h4>Le couplage</h4><p>M₁₂ n’est pas nul : accélérer l’axe 2 demande un couple M₁₂·q̈₂ à l’axe 1, même s’il doit rester immobile. S’y ajoutent les termes de vitesse, avec h = L₁·S₂·sin q₂ : −h·(2·q̇₁·q̇₂ + q̇₂²) sur l’axe 1, + h·q̇₁² sur l’axe 2.</p>
      <h4>Le réducteur</h4><p>Un rotor d’inertie J<sub>m</sub> derrière un réducteur de rapport N pèse N²·J<sub>m</sub> sur l’articulation : ${frInt(K.N)}² × ${fr(DY.Jm * 1e4, 3)} × 10⁻⁴ = <b>${fr(K.Jr, 3)}</b> kg·m². Plus N est grand, plus ce terme constant domine : M devient presque diagonale et constante, les axes se découplent.</p>
      <p>Côté moteur : couple = τ / N, vitesse = N·q̇. À couple moteur donné, l’accélération du bras est maximale pour N = √(J / J<sub>m</sub>), ici ${frInt(K.Nopt)} : l’adaptation d’inertie.</p>
      <h4>Le poids</h4><p>${S.plan === 'v' ? `g₁ = (S₁·cos q₁ + S₂·cos(q₁ + q₂))·g = ${fr(K.t1.pes, 2)} N·m en ce moment. Il ne dépend pas de la vitesse : le moteur le fournit même à l’arrêt.` : 'Dans un plan horizontal, le poids est repris par les roulements : il ne demande aucun couple aux moteurs.'}</p>
      <p class="pm-note">Équations : Lynch et Park, <i>Modern Robotics</i>, éq. (8.9) et (8.10). Moteur : Yaskawa SGM7J-04A (400 W), rotor de ${fr(DY.Jm * 1e4, 3)} × 10⁻⁴ kg·m², ${fr(DY.Tn, 2)} N·m en continu, ${fr(DY.Tm, 2)} N·m en pointe, ${frInt(DY.wm)} tr/min au plus. Masses du bras : plats d’aluminium de 40 × 8 mm calculés (${frInt(DY.mb[0] * 1000)} et ${frInt(DY.mb[1] * 1000)} g) ; actionneur du coude ${fr(DY.ma, 1)} kg, ordre de grandeur non sourcé. Frottement et rendement des réducteurs négligés.</p>`,
    robot: () => `<h4>Pourquoi une baie peut régler chaque axe à part</h4><p>Avec des rapports de 50 à 160, l’inertie des rotors peut compter autant que celle des bras, ou plus. Un PUMA 560 a été démonté et mesuré pièce par pièce (Armstrong, 1986). Sur l’axe 2, ses moteurs pèsent ${fr(DY.puma[1][0], 2)} kg·m², le bras ${fr(DY.puma[1][1], 1)} à ${fr(DY.puma[1][2], 1)} selon la posture : environ deux fois moins. Sur l’axe 1, c’est l’inverse : ${fr(DY.puma[0][0], 2)} pour le moteur, ${fr(DY.puma[0][1], 1)} à ${fr(DY.puma[0][2], 1)} pour le bras.</p>
      <p>Un asservissement simple par axe marche, mais l’inertie qu’il voit change encore avec la posture : sur l’axe 1, elle double presque.</p>
      <h4>Ce que la baie calcule quand même</h4><p>Pour aller vite et suivre la trajectoire de près, la baie calcule ce modèle à chaque milliseconde (algorithme de Newton-Euler récursif) et envoie le couple prévu directement au variateur : l’asservissement n’a plus qu’à corriger les petites erreurs.</p>
      <p>C’est pour cela qu’il faut déclarer la <b>charge</b> de l’outil, sa masse et son centre de gravité : une charge fausse fausse le modèle, le robot vibre ou se met en défaut de collision.</p>
      <h4>Des masses réelles</h4><p>Les constructeurs ne publient presque jamais les masses de leurs segments. Exception : Universal Robots donne ${fr(DY.ur[0], 3)} kg pour le bras et ${fr(DY.ur[1], 3)} kg pour l’avant-bras de l’UR5e.</p>
      <h4>Entraînement direct</h4><p>Sans réducteur (essaie le rapport 1), pas de jeu ni de frottement, mais tout le couplage arrive sur les moteurs et il leur faut un couple énorme : on le réserve à des robots spéciaux.</p>`,
  },
});

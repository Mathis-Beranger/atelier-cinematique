// ===== Labo : frottement et défaut d'inversion (le bras 2R trace un cercle lent) =====
// Chaque axe est simulé seul (inertie constante : le rotor domine derrière un rapport 100, voir le labo « Dynamique du bras 2R ») :
//   J·q̈ = τ_moteur − τ_f, avec τ_f = [τc + (τs − τc)·exp(−|q̇ / vs|^α)]·sgn(q̇) + fv·q̇ (Coulomb, Stribeck, visqueux : PHYSIQUE.md § 5.2 ;
//   forme identifiée sur un axe de robot par [BITT] § 2). À l'arrêt, l'axe reste collé tant que le couple appliqué ne dépasse pas τs (modèle de Karnopp).
// Commande : boucle de position (gain Kp) autour d'une boucle de vitesse PI (Kv, Ki), avec anticipation de la vitesse, de l'accélération et du
//   frottement visqueux : sans frottement sec, le cercle serait suivi sans écart. Réglage par la bande passante f de la boucle de vitesse :
//   ωv = 2π·f ; Kv = J·ωv ; Ki = Kv·ωv / 4 ; Kp = ωv / 4 [choix classique, déduit].
// Compensation : la baie ajoute τ̂c·sgn(q̇ voulue) au couple (rien, la valeur exacte de τc, ou le double). Avec τs / τc = 1,45, 150 % tomberait juste sur le décollement : le meilleur réglage, pas un excès.
// À chaque inversion de sens d'un axe, le frottement sec change de signe : l'axe colle un instant, la pointe quitte le cercle (défaut d'inversion).
// Constantes. c, R : centre et rayon du cercle (mm), dans le domaine du 2R (longueurs lues dans R2). N : rapport des réducteurs.
// J (kg·m²) : inertie vue par chaque axe = N²·Jm (100² × 0,486 × 10⁻⁴ = 0,486, rotor du Yaskawa SGM7J-04A [YAS-M] p. 4-4) + bras (≈ 0,1 et 0,01) [déduit].
// fv (N·m·s) : arrondi du bas de la fourchette identifiée côté sortie sur un Harmonic Drive HFUS taille 25 (3,1 à 6,9) [ABBA] tableaux 2 et 3.
// vs (rad/s, côté bras) : 10,7 rad/s côté moteur sur un axe d'ABB IRB 6620 [BITT] tableau 1, divisé par N ; al : exposant 1,36 [BITT] § 3.
//   Ce robot a un réducteur RV, pas harmonique : vs et al sont des réglages, annoncés comme tels (§ 9.9 : pas de vitesse de Stribeck publiée pour un harmonique).
// Réglages de départ : τc = 2 N·m et τs / τc = 1,45, soit τs = 2,9 N·m : le couple de démarrage d'un CSF-17 de rapport 100 (0,029 N·m à l'entrée,
//   [HD] tableau 36) ramené à la sortie ; hd : couple de réversibilité en sortie du même réducteur (N·m) [HD] ; bitt : rapport (Fc + Fs) / Fc mesuré [BITT] ;
//   puma : couples de décollement des axes 1 et 2 du PUMA 560 et leurs couples maximaux (N·m) [ARMSTRONG] tableau 7.
// h : pas de calcul (s) ; W : fenêtre des courbes (s).
const FT = { c: [230, 110], R: 60, N: 100, J: [0.6, 0.5], fv: 3, vs: 0.107, al: 1.36, h: 0.00025, W: 10, hd: [2.5, 3.2], bitt: 2.35, puma: [6.3, 5.5, 97.6, 186.4], rev: null, wpk: 0 };
const ftIK = (x, y) => { const L1 = R2.L1, L2 = R2.L2, q2 = Math.acos(clamp((x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1)); return [Math.atan2(y, x) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2)), q2]; };
const ftFK = q => [R2.L1 * Math.cos(q[0]) + R2.L2 * Math.cos(q[0] + q[1]), R2.L1 * Math.sin(q[0]) + R2.L2 * Math.sin(q[0] + q[1])];
// Consigne à l'angle φ du cercle (parcouru en T secondes) : angles, vitesses et accélérations voulus des deux axes (différences finies sur le MGI)
function ftRef(ph, T) {
  const w = 2 * Math.PI / T, d = 1e-4, Q = [-d, 0, d].map(e => ftIK(FT.c[0] + FT.R * Math.cos(ph + e), FT.c[1] + FT.R * Math.sin(ph + e)));
  return { q: Q[1], w: [0, 1].map(i => (Q[2][i] - Q[0][i]) / (2 * d) * w), a: [0, 1].map(i => (Q[2][i] - 2 * Q[1][i] + Q[0][i]) / (d * d) * w * w) };
}
// Points d'inversion (angle du cercle où la vitesse voulue d'un axe s'annule) et plus grande vitesse d'axe pour un tour d'une seconde : calculés une fois
function ftRev() {
  if (FT.rev) return FT.rev; FT.rev = []; let p = ftRef(0, 1).w;
  for (let k = 1; k <= 720; k++) { const ph = k * Math.PI / 360, v = ftRef(ph, 1).w; [0, 1].forEach(i => { if (p[i] * v[i] < 0) FT.rev.push([ph - Math.PI / 720, i]); FT.wpk = Math.max(FT.wpk, Math.abs(v[i])); }); p = v; }
  return FT.rev;
}
// Frottement en glissement (N·m) à la vitesse w (rad/s)
const ftFr = (S, w) => { const ts = S.tc * S.rs; return (S.tc + (ts - S.tc) * Math.exp(-Math.pow(Math.abs(w) / FT.vs, FT.al))) * Math.sign(w) + FT.fv * w; };
// Un pas de calcul : commande puis mécanique de chaque axe
function ftSim(S, h) {
  S.t += h; S.ph = (S.ph + 2 * Math.PI * h / S.T) % (2 * Math.PI); const r = ftRef(S.ph, S.T), wv = 2 * Math.PI * S.f, kc = S.comp === 'oui' ? 1 : S.comp === 'trop' ? 2 : 0;
  for (let i = 0; i < 2; i++) {
    const J = FT.J[i], Kv = J * wv, ev = wv / 4 * (r.q[i] - S.q[i]) + r.w[i] - S.w[i]; S.I[i] = clamp(S.I[i] + Kv * wv / 4 * ev * h, -30, 30);
    const tm = Kv * ev + S.I[i] + J * r.a[i] + FT.fv * r.w[i] + kc * S.tc * Math.sign(r.w[i]), ts = S.tc * S.rs; let tf, w = S.w[i];
    if (Math.abs(w) < 1e-5) { tf = clamp(tm, -ts, ts); if (Math.abs(tm) > ts) w += (tm - tf) / J * h; else w = 0; }          // collé, sauf si le moteur dépasse le décollement
    else { tf = ftFr(S, w); const wn = w + (tm - tf) / J * h; w = wn * w < 0 ? 0 : wn; }                                     // la vitesse s'annule : l'axe peut recoller
    const col = w === 0; if (col) S.ts[i] += h; else if (S.ts[i] > 0) { S.tl = S.ts[i]; S.ts[i] = 0; }
    S.w[i] = w; S.q[i] += w * h; S.tm[i] = tm; S.tf[i] = tf; S.col[i] = col;
  }
  const p = ftFK(S.q); S.er = Math.hypot(p[0] - FT.c[0], p[1] - FT.c[1]) - FT.R; const d = Math.floor(S.ph / (2 * Math.PI) * 360) % 360;
  if (d !== S.bk || !(Math.abs(S.er) <= Math.abs(S.bins[d]))) { S.bk = d; S.bins[d] = S.er; }      // le plus grand écart de chaque degré : la pointe d'une bosse dure moins longtemps
}
physMake('frottement', {
  nav: 'Frottement et défaut d’inversion', t: 'Pourquoi le cercle a des bosses', s: 'Bras 2R · cercle lent · frottement sec, Stribeck, collage · compensation',
  but: 'La trace rouge a des bosses là où un axe change de sens. Clique <b>La baie compense</b> : elles deviennent trois fois plus petites.',
  btn: 'Le bras trace un cercle lent : à chaque inversion de sens d’un axe, le frottement sec le colle un instant et la pointe sort du cercle',
  keys: ['joint_levre'], slow: 1, slows: [1, 4, 16],
  init: () => ({ tc: 2, rs: 1.45, f: 30, T: 8, comp: 'non', t: 0, ph: 0, q: [0, 0], w: [0, 0], I: [0, 0], tm: [0, 0], tf: [0, 0], col: [false, false], ts: [0, 0], tl: 0, er: 0, tp: 0, bk: -1, bins: new Float32Array(360).fill(NaN), H: physHist(FT.W) }),
  sliders: [
    { k: 'tc', t: 'Frottement sec <b>τ<sub>c</sub></b>', min: 0, max: 5, step: 0.1, f: v => fr(v, 1) + ' N·m' },
    { k: 'rs', t: 'Décollement <b>τ<sub>s</sub> / τ<sub>c</sub></b>', min: 1, max: 2.5, step: 0.05, f: v => '× ' + fr(v, 2) },
    { k: 'f', t: 'Raideur de la commande', min: 10, max: 80, step: 5, f: v => v + ' Hz' },
    { k: 'T', t: 'Durée d’un tour', min: 3, max: 20, step: 1, f: v => v + ' s' },
  ],
  modes: [{ k: 'comp', t: 'Compensation', o: [['non', 'Sans'], ['oui', 'Exacte'], ['trop', '200 %']] }],
  tog: [['noms', 'Noms'], ['inv', 'Points d’inversion']],
  pre: [['Réducteur harmonique, sans compensation', { tc: 2, rs: 1.45, f: 30, T: 8, comp: 'non' }], ['La baie compense', { tc: 2, rs: 1.45, f: 30, T: 8, comp: 'oui' }], ['Trop compensé', { tc: 2, rs: 1.45, f: 30, T: 8, comp: 'trop' }],
    ['Asservissement mou', { tc: 2, rs: 1.45, f: 10, T: 8, comp: 'non' }], ['Fort décollement : à-coups', { tc: 3, rs: 2.35, f: 15, T: 16, comp: 'non' }], ['Sans frottement sec', { tc: 0, rs: 1, f: 30, T: 8, comp: 'non' }]],
  leg: [[LB.bad, 'écart au cercle, grossi'], [LB.in, 'axe 1'], [LB.out, 'axe 2']],
  reset(S) { const r = ftRef(0, S.T); Object.assign(S, { t: 0, ph: 0, q: r.q.slice(), w: r.w.slice(), I: [0, 0], ts: [0, 0], tl: 0, er: 0, tp: 0, bk: -1 }); S.bins.fill(NaN); S.H.clear(); },
  change(S, k) { if (k !== 'view' && k !== 'slow' && k !== 'cut') S.bins.fill(NaN); },
  step(S, dt) {
    const n = Math.max(1, Math.ceil(dt / FT.h)), h = dt / n;
    for (let i = 0; i < n; i++) { ftSim(S, h); if (S.t - S.tp >= 0.004) { S.tp = S.t; S.H.push(S.t, [S.er * 1000, S.tm[0], S.tf[0], S.tm[1], S.tf[1]]); } }
  },
  calc(S) {
    let em = 0; for (let i = 0; i < 360; i++) { const v = Math.abs(S.bins[i]); if (v > em) em = v; }
    return { em, full: lbNice(Math.max(em, 0.004)), ts: S.tc * S.rs, P: [[0, 0], [R2.L1 * Math.cos(S.q[0]), R2.L1 * Math.sin(S.q[0])], ftFK(S.q)], rev: ftRev(), wpk: FT.wpk / S.T };
  },
  scene(x, w, h, S, K, C) {
    const ink = C.encre, wide = w > h * 1.15, ps = Math.max(80, Math.min(wide ? w * 0.52 : w - 40, (wide ? h : h * 0.6) - 50)), px = wide ? w - ps / 2 - 16 : w / 2, py = wide ? h / 2 + 12 : h - ps / 2 - 14, Rp = ps * 0.28;
    const rw = wide ? w - ps - 40 : w - 24, rh = wide ? h - 50 : h - ps - 70, u = Math.min(rw / 400, rh / 330), ox = 12 + 50 * u + (rw - 400 * u) / 2, oy = 38 + 240 * u + (rh - 330 * u) / 2, P = p => [ox + p[0] * u, oy - p[1] * u];
    // Le robot vu de dessus et son cercle
    physTxt(x, 'Le robot, vu de dessus', 14, 16, C.mute, C, 11.5, 'left', 700);
    const cc = P(FT.c); x.strokeStyle = ink; x.lineWidth = 1.3; x.beginPath(); x.arc(cc[0], cc[1], FT.R * u, 0, 2 * Math.PI); x.stroke();
    lbArm(x, K.P.map(P), C, { w: Math.max(7, 26 * u) });
    [0, 1].forEach(i => { if (S.col[i]) { const p = P(K.P[i]); x.strokeStyle = LB.bad; x.lineWidth = 3; x.beginPath(); x.arc(p[0], p[1], Math.max(7, 26 * u) * (i ? 0.62 : 1.5) + 5, 0, 2 * Math.PI); x.stroke(); } });
    if (S.show.noms) { const a = P(K.P[0]), b = P(K.P[1]), wa = Math.max(7, 26 * u); physTxt(x, 'axe 1', a[0], a[1] + wa * 1.5 + 12, LB.in, C, 11, 'center', 700); physTxt(x, 'axe 2', b[0] + wa * 0.6 + 8, b[1] + 12, LB.out, C, 11, 'left', 700); }
    // Le cercle grossi : écart radial multiplié, points d'inversion des deux axes
    const g = 0.3 * Rp / K.full, A = (r, ph) => [px + r * Math.cos(ph), py - r * Math.sin(ph)], gros = 0.3 * FT.R / K.full, gp = 10 ** (Math.floor(Math.log10(gros)) - 1);
    physTxt(x, 'Écart au cercle, grossi environ ' + frInt(Math.round(gros / gp) * gp) + ' fois', px, py - ps / 2 - 2, C.mute, C, 11.5, 'center', 700);
    x.strokeStyle = C.line; x.lineWidth = 1; x.setLineDash([4, 4]); [0.7, 1.3].forEach(k => { x.beginPath(); x.arc(px, py, Rp * k, 0, 2 * Math.PI); x.stroke(); }); x.setLineDash([]);
    x.strokeStyle = ink; x.lineWidth = 1.3; x.beginPath(); x.arc(px, py, Rp, 0, 2 * Math.PI); x.stroke();
    physTxt(x, '+ ' + lbMm(K.full), px, py - Rp * 1.3 - 9, C.mute, C, 10.5); physTxt(x, '− ' + lbMm(K.full), px, py - Rp * 0.7 + 10, C.mute, C, 10.5);
    if (S.show.inv) K.rev.forEach(([ph, i]) => { const a = A(Rp * 1.38, ph), b = A(Rp * 1.48, ph), t = A(Rp * 1.48 + 15, ph), col = i ? LB.out : LB.in; x.strokeStyle = col; x.lineWidth = 3; physSeg(x, a[0], a[1], b[0], b[1]); physTxt(x, 'axe ' + (i + 1), t[0], t[1], col, C, 11, 'center', 700); });
    const b0 = Math.floor(S.ph / (2 * Math.PI) * 360) % 360; x.strokeStyle = LB.bad; x.lineWidth = 2.4; x.lineJoin = 'round'; x.beginPath(); let pen = false;
    for (let k = 6; k <= 360; k++) { const b = (b0 + k) % 360, e = S.bins[b]; if (e !== e) { pen = false; continue; } const p = A(Rp + clamp(e, -1.45 * K.full, 1.45 * K.full) * g, (b + 0.5) * Math.PI / 180); pen ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); pen = true; }
    x.stroke(); const now = A(Rp + clamp(S.er, -1.45 * K.full, 1.45 * K.full) * g, S.ph); physDisc(x, now[0], now[1], 4.5, LB.bad); x.strokeStyle = C.dark ? '#14171A' : '#fff'; x.lineWidth = 1.5; x.stroke();
    physTxt(x, 'écart : ' + (S.er > 0 ? '+ ' : '') + lbMm(S.er), px, py - 9, Math.abs(S.er) > 0.02 ? LB.bad : ink, C, 13, 'center', 800);
    const col = [0, 1].filter(i => S.col[i]); physTxt(x, col.length ? 'axe ' + col.map(i => i + 1).join(' et ') + ' collé' : 'les deux axes glissent', px, py + 11, col.length ? LB.bad : C.mute, C, 11.5, 'center', 700);
  },
  graphs(S, K, C) {
    const H = S.H, W = FT.W; let em = 4, tm = Math.max(4, K.ts * 1.5);
    for (let i = 0; i < H.v.length; i++) { const a = H.v[i], e0 = Math.abs(a[0]), t1 = Math.abs(a[1]), t2 = Math.abs(a[3]); if (e0 > em) em = e0; if (t1 > tm) tm = t1; if (t2 > tm) tm = t2; }
    const ty = lbNice(tm), vx = lbNice(Math.max(0.2, K.wpk * 1.15));
    return [
      { t: 'Écart au cercle', u: 'µm', y: lbNice(em * 1.05), x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.bad, n: 'vers l’extérieur : positif', lw: 2.5, pts: H.pts(0, S.t) }] },
      { t: 'Couple des moteurs et frottement', u: 'N·m', y: ty, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.in, n: 'moteur 1', lw: 2.5, pts: H.pts(1, S.t) }, { c: LB.in, n: 'frottement 1', thin: true, dash: [4, 3], pts: H.pts(2, S.t) }, { c: LB.out, n: 'moteur 2', lw: 2.5, pts: H.pts(3, S.t) }, { c: LB.out, n: 'frottement 2', thin: true, dash: [4, 3], pts: H.pts(4, S.t) }] },
      { t: 'Frottement selon la vitesse de l’axe', u: 'N·m', y: lbNice(Math.max(1, K.ts + FT.fv * vx) * 1.05), x0: -vx, x1: vx, xf: v => fr(v, 2) + ' rad/s', noCur: true, s: [{ c: C.ink, n: 'courbe de Stribeck', lw: 2.5, dot: false, f: v => Math.abs(v) < vx / 240 ? 0 : ftFr(S, v) }],
        marks: [{ x: clamp(S.w[0], -vx, vx), y: S.tf[0], c: LB.in }, { x: clamp(S.w[1], -vx, vx), y: S.tf[1], c: LB.out }] },
    ];
  },
  vals: (S, K) => [['Plus grand écart sur le tour', lbMm(K.em), K.em > 0.05], ['Écart en ce moment', lbMm(S.er), Math.abs(S.er) > 0.05], ['Couple de décollement τ<sub>s</sub>', fr(K.ts, 2) + ' N·m'],
    ['Frottement axe 1 · axe 2', fr(S.tf[0], 2) + ' · ' + fr(S.tf[1], 2) + ' N·m'], ['Vitesse axe 1 · axe 2', fr(S.w[0] / DEG, 1) + ' · ' + fr(S.w[1] / DEG, 1) + ' °/s'], ['Dernier arrêt collé', S.tl > 0 ? frInt(S.tl * 1000) + ' ms' : '…', S.tl > 0.1],
    ['Compensation envoyée', S.comp === 'non' ? 'aucune' : '± ' + fr(S.tc * (S.comp === 'trop' ? 2 : 1), 2) + ' N·m'], ['Vitesse de Stribeck (réglage)', fr(FT.vs / DEG, 1) + ' °/s']],
  notes: (S, K) => S.tc === 0 ? '<p class="pm-note">Sans frottement sec, l’anticipation suffit : le cercle est suivi presque sans écart.</p>'
    : S.comp === 'trop' ? '<p class="pm-warn">Trop compensé : à chaque inversion, la baie pousse plus fort que le frottement ne retient. La bosse change de côté.</p>'
    : S.comp === 'oui' ? `<p class="pm-note">La baie ajoute ± ${fr(S.tc, 1)} N·m dans le sens du mouvement voulu : la bosse d’inversion fond. Il reste le surcroît de décollement (τ<sub>s</sub> − τ<sub>c</sub> = ${fr(K.ts - S.tc, 2)} N·m), que cette compensation simple ne connaît pas.</p>`
    : `<p class="pm-warn">À chaque point d’inversion, un axe s’arrête, colle, puis repart quand le moteur a dépassé ${fr(K.ts, 1)} N·m : la pointe sort du cercle de ${lbMm(K.em)} au pire.</p>`,
  text: {
    voir: () => `<p>Le bras 2R trace un cercle de ${FT.R * 2} mm de diamètre, lentement. D’abord le robot, vu de dessus. À côté, le même cercle où l’<b>écart</b> est fortement grossi : la trace rouge devrait suivre le cercle noir.</p>
      <p>Elle fait des <b>bosses</b>, toujours aux mêmes endroits : les quatre points où un axe change de sens (traits orange pour l’axe 1, bleus pour l’axe 2).</p>
      <ul><li>En arrivant à un point d’inversion, l’axe ralentit, s’arrête, et <b>colle</b> (anneau rouge sur l’articulation).</li><li>Le moteur doit faire monter son couple jusqu’au décollement avant qu’il reparte. Pendant ce temps, l’autre axe continue : la pointe quitte le cercle.</li></ul>
      <p>« Raideur de la commande » règle la bande passante de l’asservissement : plus elle est haute, plus vite il rattrape un écart.</p>
      <p>Le graphe du bas montre le frottement en fonction de la vitesse : il saute d’un signe à l’autre en passant par zéro. C’est ce saut que l’asservissement doit rattraper.</p>
      <p>Essaie « Exacte » : la baie anticipe le saut. Puis « 200 % » : elle en fait trop.</p>`,
    lois: (S, K) => `<h4>Le frottement d’un axe</h4><p>τ<sub>f</sub> = [τ<sub>c</sub> + (τ<sub>s</sub> − τ<sub>c</sub>)·exp(−|q̇ / v<sub>s</sub>|<sup>α</sup>)]·sgn(q̇) + f<sub>v</sub>·q̇</p>
      <ul><li>τ<sub>c</sub> = ${fr(S.tc, 1)} N·m : frottement sec (Coulomb), constant, opposé au mouvement ;</li><li>τ<sub>s</sub> = ${fr(K.ts, 2)} N·m : couple de décollement, plus grand que τ<sub>c</sub> ;</li>
      <li>v<sub>s</sub> : vitesse de Stribeck, en dessous de laquelle le frottement remonte vers τ<sub>s</sub> ;</li><li>f<sub>v</sub> = ${fr(FT.fv, 1)} N·m·s : frottement visqueux, proportionnel à la vitesse.</li></ul>
      <p>À l’arrêt, le frottement prend la valeur qu’il faut pour tenir, jusqu’à τ<sub>s</sub> : l’axe est collé.</p>
      <h4>Pourquoi une bosse</h4><p>À l’inversion, le frottement sec passe de + τ<sub>c</sub> à − τ<sub>c</sub> : un échelon de ${fr(2 * S.tc, 1)} N·m. L’asservissement le rattrape en un temps de l’ordre de 1 / f. Plus il est raide (f grand), plus la bosse est petite et courte.</p>
      <h4>La compensation</h4><p>La baie connaît le sens voulu. Elle ajoute τ̂<sub>c</sub>·sgn(q̇ voulue) au couple, au bon instant. Si τ̂<sub>c</sub> est juste, il ne reste que l’effet du décollement. Viser un peu au-dessus de τ<sub>c</sub>, vers τ<sub>s</sub>, efface aussi le décollement. Trop grand, l’axe part trop tôt et la bosse change de côté.</p>
      <p>Le frottement change avec la température, la charge et l’usure : τ̂<sub>c</sub> doit être identifié, et il dérive.</p>
      <p class="pm-note">Modèle : Lynch et Park, § 8.9.4 ; forme identifiée par Bittencourt et Gunnarsson sur un axe d’ABB IRB 6620. Réglage de départ : τ<sub>s</sub> = 2,9 N·m, le couple de démarrage d’un Harmonic Drive CSF-17 de rapport 100 ramené à sa sortie (réversibilité annoncée : ${fr(FT.hd[0], 1)} à ${fr(FT.hd[1], 1)} N·m). Frottement visqueux : fourchette basse d’une identification sur un HFUS de taille 25. Vitesse de Stribeck et exposant : ceux de l’axe d’ABB (réducteur RV), ramenés côté bras ; aucune valeur n’est publiée pour un harmonique, ce sont des réglages.</p>`,
    robot: () => `<h4>Un défaut connu des machines</h4><p>Les machines-outils le mesurent avec un essai de circularité : la machine décrit un cercle, un capteur relève l’écart au rayon, et l’on voit une pointe à chaque changement de quadrant. Sur un robot, il se voit sur un cordon de colle, une soudure ou une découpe au laser.</p>
      <h4>Des ordres de grandeur réels</h4><ul><li>Harmonic Drive CSF-17 : il faut ${fr(FT.hd[0], 1)} à ${fr(FT.hd[1], 1)} N·m sur la sortie pour faire tourner le réducteur à l’envers.</li>
      <li>PUMA 560 : couples de décollement mesurés de ${fr(FT.puma[0], 1)} et ${fr(FT.puma[1], 1)} N·m sur les axes 1 et 2, soit ${fr(100 * FT.puma[0] / FT.puma[2], 0)} % et ${fr(100 * FT.puma[1] / FT.puma[3], 0)} % de leur couple maximal (Armstrong, 1986).</li>
      <li>ABB IRB 6620, axe 2 : frottement à l’arrêt environ ${fr(FT.bitt, 2)} fois le frottement de Coulomb ; il grandit avec la charge et change avec la température.</li><li>À froid, le frottement d’un réducteur harmonique est nettement plus grand qu’à chaud : + 80 % mesurés (Tuttle, 1992).</li></ul>
      <h4>Ce que font les baies</h4><p>Elles compensent le frottement par anticipation, avec un modèle identifié sur le robot. Avant un travail précis, on fait tourner le robot quelques minutes : réducteurs chauds, le frottement est plus faible et plus stable.</p>
      <h4>Le bon côté</h4><p>Ce même frottement aide un axe à tenir sa position à l’arrêt, et sa dérive dans le temps sert à surveiller l’usure du réducteur.</p>`,
  },
});

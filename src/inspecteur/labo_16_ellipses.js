// ===== Labo : ellipses de vitesse et de force (bras 2R et plan 3R de l'atelier) =====
// Jacobienne J (2 × n) de la pointe : ẋ = J(q)·q̇. Les vitesses de pointe atteintes avec ‖q̇‖ ≤ 1 forment l'ellipse vᵀ·(J·Jᵀ)⁻¹·v ≤ 1 : demi-axes
// σ1 ≥ σ2 (valeurs singulières de J, racines des valeurs propres de A = J·Jᵀ). Les forces exercées avec ‖τ‖ ≤ 1 forment l'ellipse fᵀ·(J·Jᵀ)·f ≤ 1 :
// mêmes axes, demi-longueurs 1/σ. Manipulabilité w = √det(J·Jᵀ) = σ1·σ2 (2R : L1·L2·|sin q2|). Statique : τ = Jᵀ·F, avec F la force que la pointe EXERCE
// (la poussée du robot) et τ les couples que les moteurs fournissent ; pour résister à une force extérieure F_ext, F = −F_ext, donc τ = −Jᵀ·F_ext ([MR] § 5.2).
// Sources (docs/PHYSIQUE.md § 9.8, § 5.6, § 5.7) : Lynch & Park [MR] § 5.4 p. 194-198 et éq. (5.26) p. 188 ; Yoshikawa 1984 [YOSHI84] éq. (3) et (4).
// « Limites par axe » : les vraies limites d'un robot sont axe par axe (|q̇i| ≤ 1, |τi| ≤ 1) : la zone des vitesses est alors un polygone (zonotope
// des colonnes de J) et celle des forces l'intersection des bandes |Jiᵀ·f| ≤ 1 ; les ellipses en sont l'approximation lisse [déduit].
// Mouvement interne du 3R : q̇ le long du noyau de J (produit vectoriel de ses deux lignes), puis un pas de Newton qui ramène la pointe sur son point.
// Constantes. L : longueurs (mm), lues dans R2 et R3. Échelles du dessin (choix du labo) : kv (s) : l'ellipse des vitesses est tracée pour
// kv secondes de mouvement à 1 rad/s ; c (mm) : l'ellipse des forces a le même demi-axe que celle des vitesses quand σ = c ; fmax (mm) : demi-axe
// tracé au plus (il part à l'infini en singularité) ; kF (mm par newton) : longueur de la flèche de force ; lim : butées des curseurs (°) ;
// W : fenêtre des courbes (s). Valeurs de catalogue citées dans les textes (§ 9.8) : poussée de l'axe 3 du FANUC SR-3iA [FANUC-SR] ;
// charge et moments admissibles au poignet du LR Mate 200iD [FANUC-LR].
const EL = { L: { 2: [R2.L1, R2.L2], 3: [R3.L1, R3.L2, R3.L3] }, kv: 0.4, c: 170, fmax: 300, kF: 3.5, lim: [[-20, 140], [-150, 150], [-150, 150]], W: 8, sr: 150, lr: [7, 16.6, 9.4] };
// Géométrie : angles (rad), points des articulations et de la pointe (mm), jacobienne (mm/rad)
function elKin(S) {
  const L = EL.L[S.rob], n = L.length, q = [S.q1, S.q2, S.q3].slice(0, n).map(v => v * DEG), P = [[0, 0]], J = [[], []]; let a = 0;
  for (let i = 0; i < n; i++) { a += q[i]; P.push([P[i][0] + L[i] * Math.cos(a), P[i][1] + L[i] * Math.sin(a)]); }
  const T = P[n]; for (let i = 0; i < n; i++) { J[0].push(P[i][1] - T[1]); J[1].push(T[0] - P[i][0]); }
  return { L, n, q, P, T, J };
}
// Zone des vitesses pour |q̇i| ≤ 1 : zonotope des colonnes de J (sommets dans l'ordre)
function elZono(J, n) {
  const g = []; for (let i = 0; i < n; i++) { const v = [J[0][i], J[1][i]]; g.push(v[1] < 0 || (v[1] === 0 && v[0] < 0) ? [-v[0], -v[1]] : v); }
  g.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])); let p = [-g.reduce((s, v) => s + v[0], 0), -g.reduce((s, v) => s + v[1], 0)]; const V = [p];
  [1, -1].forEach(s => g.forEach(v => { p = [p[0] + 2 * s * v[0], p[1] + 2 * s * v[1]]; V.push(p); })); return V;
}
// Zone des forces pour |τi| ≤ 1 : carré de côté 2·big rogné par les bandes |Jiᵀ·f| ≤ 1 (J en m/rad, f en newtons par newton-mètre)
function elForce(J, n, big) {
  let V = [[-big, -big], [big, -big], [big, big], [-big, big]];
  for (let i = 0; i < n; i++) [1, -1].forEach(s => { const a = s * J[0][i] / 1000, b = s * J[1][i] / 1000, O = [];
    V.forEach((p, k) => { const r = V[(k + 1) % V.length], dp = a * p[0] + b * p[1] - 1, dr = a * r[0] + b * r[1] - 1; if (dp <= 0) O.push(p); if (dp * dr < 0) { const t = dp / (dp - dr); O.push([p[0] + t * (r[0] - p[0]), p[1] + t * (r[1] - p[1])]); } }); V = O; });
  return V;
}
// Un pas de mouvement interne du 3R : glisse le long du noyau de J, puis ramène la pointe sur S.x0
function elInt(S, dt) {
  const J = elKin(S).J; let n = [J[0][1] * J[1][2] - J[0][2] * J[1][1], J[0][2] * J[1][0] - J[0][0] * J[1][2], J[0][0] * J[1][1] - J[0][1] * J[1][0]]; const nn = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(v => v / nn);
  if (S.nv && n[0] * S.nv[0] + n[1] * S.nv[1] + n[2] * S.nv[2] < 0) n = n.map(v => -v); S.nv = n;
  const q = [S.q1, S.q2, S.q3].map((v, i) => v + S.sens * 45 * dt * n[i]); if (q.some((v, i) => v < EL.lim[i][0] || v > EL.lim[i][1])) { S.sens = -S.sens; return; }          // butée : demi-tour
  Object.assign(S, { q1: q[0], q2: q[1], q3: q[2] }); const k = elKin(S), G = k.J, e = [S.x0[0] - k.T[0], S.x0[1] - k.T[1]];
  const a = G[0].reduce((s, v) => s + v * v, 0), b = G[0].reduce((s, v, i) => s + v * G[1][i], 0), d = G[1].reduce((s, v) => s + v * v, 0), det = a * d - b * b; if (det < 1e3) return;
  const y = [(d * e[0] - b * e[1]) / det, (a * e[1] - b * e[0]) / det]; ['q1', 'q2', 'q3'].forEach((key, i) => { S[key] += (G[0][i] * y[0] + G[1][i] * y[1]) / DEG; });
}
physMake('ellipses', {
  nav: 'Ellipses de vitesse et de force', t: 'Où le robot va vite, où il pousse fort', s: 'Bras 2R et plan 3R · jacobienne · manipulabilité · τ = Jᵀ·F',
  but: 'Clique <b>Le coude se plie</b> : chaque fois que le bras se tend, l’ellipse bleue des vitesses s’écrase. La pointe perd une direction.',
  btn: 'L’ellipse des vitesses et celle des forces au bout du bras, qui s’aplatissent près d’une singularité ; les couples qu’une force demande aux moteurs',
  keys: ['porte_stylo'], slow: 1, slows: [1, 3],
  init: () => ({ q1: 20, q2: 90, q3: -40, psi: 0, F: 20, rob: '2', mvt: 'psi', ph: 0, sens: 1, nv: null, x0: [0, 0], td: 0, t: 0, H: physHist(EL.W) }),
  sliders: [
    { k: 'q1', t: 'Axe 1', min: EL.lim[0][0], max: EL.lim[0][1], step: 1, f: v => frInt(v) + '°' },
    { k: 'q2', t: 'Axe 2 (coude)', min: EL.lim[1][0], max: EL.lim[1][1], step: 1, f: v => frInt(v) + '°' },
    { k: 'q3', t: 'Axe 3', min: EL.lim[2][0], max: EL.lim[2][1], step: 1, f: (v, S) => S.rob === '3' ? frInt(v) + '°' : '—' },
    { k: 'psi', t: 'Direction de la poussée', min: 0, max: 360, step: 1, f: v => frInt(v) + '°' },
    { k: 'F', t: 'Poussée de la pointe', min: 0, max: 50, step: 1, f: v => v + ' N' },
  ],
  modes: [{ k: 'rob', t: 'Robot', o: [['2', 'Bras 2R'], ['3', 'Plan 3R']] }, { k: 'mvt', t: 'Ce qui bouge', o: [['non', 'Rien'], ['psi', 'La poussée'], ['coude', 'Le coude'], ['int', 'Interne']] }],
  tog: [['noms', 'Noms'], ['vit', 'Vitesses'], ['for', 'Forces'], ['poly', 'Limites par axe', false]],
  pre: [['Coude à 90° : l’ellipse la plus grande', { rob: '2', q1: 20, q2: 90, psi: 0, F: 20, mvt: 'psi' }], ['Coude à 135° : la plus ronde', { rob: '2', q1: 20, q2: 135, psi: 0, F: 20, mvt: 'psi' }], ['Bras presque tendu : un trait', { rob: '2', q1: 30, q2: 10, psi: 0, F: 20, mvt: 'psi' }],
    ['Pousser dans l’axe du bras tendu', { rob: '2', q1: 30, q2: 0, psi: 210, F: 50, mvt: 'non' }], ['Le coude se plie', { rob: '2', q1: 20, q2: 90, psi: 120, F: 20, mvt: 'coude' }],
    ['Plan 3R : mouvement interne', { rob: '3', q1: 70, q2: -80, q3: -60, psi: 270, F: 20, mvt: 'int' }], ['Limites par axe : les polygones', { rob: '2', q1: 20, q2: 70, psi: 0, F: 20, mvt: 'psi', show: { noms: true, vit: true, for: true, poly: true } }]],
  leg: [[LB.out, 'vitesses possibles'], [LB.vio, 'poussées possibles'], [LB.bad, 'poussée du robot'], [LB.in, 'couples des moteurs']],
  reset(S) { S.t = 0; S.td = 0; S.sens = 1; S.nv = null; S.ph = Math.asin(clamp(S.q2 / 150, -1, 1)); S.x0 = elKin(S).T.slice(); S.H.clear(); },
  change(S, k) { if (k === 'view' || k === 'slow' || k === 'cut') return; if (k !== 'psi' && k !== 'F') { S.nv = null; S.ph = Math.asin(clamp(S.q2 / 150, -1, 1)); S.x0 = elKin(S).T.slice(); } },
  step(S, dt, dr) {
    S.t += dt;
    if (S.mvt === 'psi') S.psi = (S.psi + 40 * dt) % 360;
    else if (S.mvt === 'coude') { S.ph += 0.7 * dt; S.q2 = 150 * Math.sin(S.ph); }
    else if (S.mvt === 'int' && S.rob === '3') { const n = Math.max(1, Math.ceil(dt / 0.01)); for (let i = 0; i < n; i++) elInt(S, dt / n); }
    S.td += dr; if (S.td > 0.08 && S.mvt !== 'non') { S.td = 0; S.dirty = true; }          // les curseurs suivent le mouvement
    const K = this.calc(S); S.H.push(S.t, [K.s1, K.s2]);
  },
  calc(S) {
    const k = elKin(S), J = k.J, a = J[0].reduce((s, v) => s + v * v, 0), b = J[0].reduce((s, v, i) => s + v * J[1][i], 0), d = J[1].reduce((s, v) => s + v * v, 0);
    const m = (a + d) / 2, r = Math.hypot((a - d) / 2, b), s1 = Math.sqrt(m + r), s2 = Math.sqrt(Math.max(0, m - r)), th = 0.5 * Math.atan2(2 * b, a - d), ps = S.psi * DEG, Fx = S.F * Math.cos(ps), Fy = S.F * Math.sin(ps);
    return Object.assign(k, { s1, s2, th, w: s1 * s2 / 100, tau: J[0].map((v, i) => (v * Fx + J[1][i] * Fy) / 1000), Fx, Fy, sing: s2 < 12 });
  },
  scene(x, w, h, S, K, C) {
    const u = Math.min((w - 20) / 720, (h - 48) / 610), ox = 10 + 290 * u + (w - 20 - 720 * u) / 2, oy = 38 + 440 * u + (h - 48 - 610 * u) / 2, P = (a, b) => [ox + a * u, oy - b * u];
    const A = K.P.map(p => P(p[0], p[1])), T = A[K.n], reach = K.L.reduce((s, v) => s + v, 0), wa = Math.max(7, 28 * u);
    physTxt(x, (S.rob === '2' ? 'Le bras 2R' : 'Le plan 3R') + ', vu de dessus', 14, 16, C.mute, C, 11.5, 'left', 700);
    physTxt(x, K.tau.map((v, i) => 'τ' + '₁₂₃'[i] + ' = ' + fr(v, 2)).join(' · ') + ' N·m', 14, 35, LB.in, C, 12.5, 'left', 800);
    x.strokeStyle = C.line; x.lineWidth = 1; x.setLineDash([4, 5]); x.beginPath(); x.arc(ox, oy, reach * u, -Math.PI * 0.97, 0.3); x.stroke(); x.setLineDash([]);
    // Ellipses et polygones, centrés sur la pointe
    const ell = (a, b, col) => { x.save(); x.translate(T[0], T[1]); x.rotate(-K.th); x.beginPath(); x.ellipse(0, 0, Math.max(0.6, a * u), Math.max(0.6, b * u), 0, 0, 2 * Math.PI); x.fillStyle = col; x.globalAlpha = 0.12; x.fill(); x.globalAlpha = 1; x.strokeStyle = col; x.lineWidth = 2.2; x.stroke(); x.restore(); };
    const poly = (V, k, col) => { x.strokeStyle = col; x.lineWidth = 1.5; x.setLineDash([6, 4]); x.beginPath(); V.forEach((p, i) => { const px = T[0] + p[0] * k * u, py = T[1] - p[1] * k * u; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.closePath(); x.stroke(); x.setLineDash([]); };
    const kf = EL.kv * EL.c * EL.c, fb = Math.min(EL.fmax, kf / Math.max(K.s2, 1e-6));
    x.save(); x.beginPath(); x.rect(0, 44, w, h - 44); x.clip();
    if (S.show.for) { ell(kf / K.s1, fb, LB.vio); if (S.show.poly) poly(elForce(K.J, K.n, EL.fmax * 1000 / kf), kf / 1000, LB.vio); }
    if (S.show.vit) { ell(EL.kv * K.s1, EL.kv * K.s2, LB.out); if (S.show.poly) poly(elZono(K.J, K.n), EL.kv, LB.out); }
    x.restore();
    lbArm(x, A, C, { w: wa });
    // Couples aux articulations (arcs, à l'échelle du plus grand couple possible pour cette force) et poussée du robot
    const tref = Math.max(1e-6, S.F * reach / 1000); let a0 = 0;
    K.tau.forEach((tq, i) => { a0 += K.q[i]; const d = 1.9 * tq / tref, r = wa * (i ? 0.62 : 1.5) + 11, sg = Math.sign(d || 1); if (Math.abs(d) > 0.05) { lbArc(x, A[i][0], A[i][1], r, a0 + 0.3 * sg, a0 + 0.3 * sg + d, LB.in, 3.5, 9); const ae = a0 + 0.52 * sg + d; physTxt(x, 'τ' + '₁₂₃'[i], A[i][0] + (r + 4) * Math.cos(ae), A[i][1] - (r + 4) * Math.sin(ae), LB.in, C, 12.5, 'center', 800); } });
    if (S.F > 0) { const fx = T[0] + K.Fx * EL.kF * u, fy = T[1] - K.Fy * EL.kF * u; physArrow(x, T[0], T[1], fx, fy, LB.bad, 3.5, 10); physTxt(x, 'le robot pousse : ' + S.F + ' N', fx + 30 * Math.cos(S.psi * DEG), fy - 15 * Math.sin(S.psi * DEG), LB.bad, C, 12.5, 'center', 800); }
    // les deux ellipses sont nommées par la légende
    if (K.sing) physTxt(x, 'Singularité : une direction est perdue', w - 14, 16, LB.bad, C, 12, 'right', 800);
  },
  graphs(S, K, C) {
    const H = S.H, col = [LB.in, LB.f, LB.ok], F = S.F, tm = lbNice(Math.max(0.1, F * K.L.reduce((s, v) => s + v, 0) / 1000) * 0.9);
    const wk = S.rob + ',' + (S.rob === '3' ? S.q3 : 0);
    if (!S._wq || S._wq.k !== wk) {
      const pts = [], probe = { rob: S.rob, q1: 0, q2: 0, q3: S.q3 }; let wm = 0;
      for (let i = 0; i <= 240; i++) {
        const d = -150 + 300 * i / 240; probe.q2 = d;
        const J = elKin(probe).J; let a = 0, b = 0, e = 0;
        for (let j = 0; j < J[0].length; j++) { const j0 = J[0][j], j1 = J[1][j]; a += j0 * j0; b += j0 * j1; e += j1 * j1; }
        const w = Math.sqrt(Math.max(0, a * e - b * b)) / 100; pts.push([d, w]); if (w > wm) wm = w;
      }
      S._wq = { k: wk, pts, wm };
    }
    return [
      { t: 'Manipulabilité w, selon l’angle du coude', u: 'cm²', y0: 0, y1: lbNice(S._wq.wm * 1.05), x0: -150, x1: 150, xu: '°', cur: clamp(S.q2, -150, 150), s: [{ c: C.ink, n: 'w = σ₁ · σ₂', lw: 3, dot: false, pts: S._wq.pts }], marks: [{ x: clamp(S.q2, -150, 150), y: K.w, c: C.ink, r: 4 }] },
      { t: 'Couples pour pousser, selon la direction', u: 'N·m', y: tm, x0: 0, x1: 360, xu: '°', cur: S.psi, s: K.tau.map((v, i) => ({ c: col[i], n: 'axe ' + (i + 1), lw: 2.5, f: d => (K.J[0][i] * Math.cos(d * DEG) + K.J[1][i] * Math.sin(d * DEG)) * F / 1000 })) },
      { t: 'Demi-axes de l’ellipse des vitesses', u: 'mm/s pour 1 rad/s', y0: 0, y1: 500, x0: -EL.W, x1: 0, xf: physTime('s'), s: [{ c: LB.out, n: 'grand σ₁', lw: 3, pts: H.pts(0, S.t) }, { c: LB.out, n: 'petit σ₂', thin: true, pts: H.pts(1, S.t) }] },
    ];
  },
  vals: (S, K) => [['Manipulabilité w', frInt(K.w) + ' cm²', K.sing], ['Demi-axes σ₁ · σ₂', frInt(K.s1) + ' · ' + frInt(K.s2) + ' mm/s'], ['Rapport σ₁ / σ₂', K.s2 > 1 ? fr(K.s1 / K.s2, 1) : '∞', K.sing],
    ['Direction la plus rapide', frInt(wrap180(K.th / DEG)) + '°'], ['Poussée pour 1 N·m : au mieux', K.s2 > 1 ? fr(1000 / K.s2, 1) + ' N' : 'sans limite'], ['Poussée pour 1 N·m : au pire', fr(1000 / K.s1, 1) + ' N'],
    ['Couples pour pousser ' + S.F + ' N', K.tau.map(v => fr(v, 2)).join(' · ') + ' N·m'], ['Norme des couples', fr(Math.hypot(...K.tau), 2) + ' N·m']],
  notes: (S, K) => (K.sing ? '<p class="pm-warn">Singularité : l’ellipse des vitesses est devenue un trait. Dans la direction perdue, la pointe ne peut plus bouger, mais elle tient n’importe quelle force sans aucun couple : c’est la structure qui encaisse.</p>' : '')
    + (S.mvt === 'int' && S.rob === '2' ? '<p class="pm-warn">Le bras 2R n’a pas de mouvement interne : deux axes pour deux coordonnées, une seule posture par point (à coude donné). Passe au plan 3R.</p>' : '')
    + (S.mvt === 'int' && S.rob === '3' ? '<p class="pm-note">La pointe ne bouge pas, la posture change : les ellipses aussi. Avec un axe de plus, on choisit la posture qui va vite ou qui pousse fort dans la direction utile.</p>' : '')
    + (S.F > 0 && !K.sing && Math.hypot(...K.tau) < 0.04 * S.F * K.L.reduce((s, v) => s + v, 0) / 1000 ? '<p class="pm-note">Cette poussée passe presque par les axes : les moteurs ne fournissent presque rien.</p>' : ''),
  text: {
    voir: () => `<p>Le robot vu de dessus, immobile dans une posture. Au bout du bras, deux ellipses.</p>
      <ul><li>L’<b>ellipse bleue</b> : les vitesses que la pointe peut prendre si les vitesses des axes ont une norme de 1 rad/s. Elle est longue là où le robot va vite.</li>
      <li>L’<b>ellipse violette</b> : les poussées que la pointe peut exercer si les couples ont une norme de 1 N·m. Elle est longue là où le robot pousse fort.</li></ul>
      <p>Regarde : elles sont <b>croisées</b>. Là où le robot va vite, il pousse peu, et inversement. C’est un levier.</p>
      <p>La flèche rouge est la <b>poussée du robot</b> sur ce qu’il touche. Les arcs orange sont les couples que les moteurs fournissent pour pousser ainsi : τ = Jᵀ·F. Si c’est la pièce qui pousse le robot, la flèche s’inverse, et les couples pour résister changent de signe. Laisse-la tourner : certains sens ne coûtent presque rien, d’autres coûtent cher.</p>
      <p>Plie le coude vers 0° : le bras se tend, l’ellipse bleue s’écrase en un trait. C’est une <b>singularité</b>.</p>
      <p>Avec le plan 3R, essaie « Interne » : la pointe reste sur place, la posture glisse, et les ellipses changent.</p>`,
    lois: (S, K) => `<h4>La jacobienne</h4><p>ẋ = J(q)·q̇ relie les vitesses des axes à la vitesse de la pointe. Ici J a 2 lignes et ${K.n} colonnes. Chaque colonne est la vitesse que donne un axe seul : perpendiculaire au rayon qui va de cet axe à la pointe.</p>
      <h4>Ellipse des vitesses</h4><p>Les vitesses atteintes avec ‖q̇‖ ≤ 1 vérifient vᵀ·(J·Jᵀ)⁻¹·v ≤ 1. Ses demi-axes sont les valeurs singulières de J : σ₁ = <b>${frInt(K.s1)}</b> et σ₂ = <b>${frInt(K.s2)}</b> mm/s pour 1 rad/s.</p>
      <h4>Manipulabilité</h4><p>w = √det(J·Jᵀ) = σ₁·σ₂ = <b>${frInt(K.w)} cm²</b> (Yoshikawa). ${S.rob === '2' ? `Pour le 2R : w = L₁·L₂·|sin q₂| = ${frInt(K.L[0])} × ${frInt(K.L[1])} × ${fr(Math.abs(Math.sin(K.q[1])), 2)} mm². Elle est maximale coude à ± 90°, nulle bras tendu ou replié. L’ellipse la plus <b>ronde</b> est ailleurs : cos q₂ = −2·L₁·L₂ / (L₁² + 2·L₂²), soit ${frInt(Math.acos(-2 * K.L[0] * K.L[1] / (K.L[0] ** 2 + 2 * K.L[1] ** 2)) / DEG)}°.` : 'Pour le 3R elle dépend de q₂ et de q₃ : le mouvement interne permet de la choisir sans bouger la pointe.'}</p>
      <h4>Statique</h4><p>Travaux virtuels : τ = Jᵀ·F, F étant la force que la pointe exerce. Pour résister à une force extérieure : τ = −Jᵀ·F<sub>ext</sub>. Pour F = ${S.F} N à ${frInt(S.psi)}° : τ = ${K.tau.map(v => fr(v, 2)).join(' · ')} N·m.</p>
      <h4>Ellipse des forces</h4><p>Les forces exercées avec ‖τ‖ ≤ 1 vérifient fᵀ·(J·Jᵀ)·f ≤ 1 : mêmes axes, demi-longueurs 1/σ. D’où le croisement. En singularité, σ₂ = 0 : une force dans la direction perdue ne demande aucun couple.</p>
      <h4>Limites par axe</h4><p>Un vrai moteur a sa propre limite : |q̇ᵢ| ≤ q̇<sub>max</sub>, |τᵢ| ≤ τ<sub>max</sub>. Les zones exactes sont alors des polygones (bouton « Limites par axe »). Les ellipses en sont la version lisse, plus simple à calculer.</p>
      <p class="pm-note">Définitions : Lynch et Park, <i>Modern Robotics</i>, § 5.4 et éq. (5.26) ; Yoshikawa, 1984. Échelles du dessin choisies pour la lisibilité : l’ellipse bleue vaut ${fr(EL.kv, 1)} s de mouvement, les deux ellipses ont la même taille quand σ = ${EL.c} mm.</p>`,
    robot: () => `<h4>Choisir où travailler</h4><p>On place la pièce là où l’ellipse convient à la tâche : ronde pour suivre un contour à vitesse régulière, allongée dans le bon sens pour pousser (vissage, emmanchement) ou pour aller vite (prise et dépose).</p>
      <h4>Loin des singularités</h4><p>Près d’une singularité, une petite vitesse de pointe dans la mauvaise direction demande une vitesse d’axe énorme : la baie ralentit ou s’arrête en défaut. C’est ce que mesure la marge σ₂.</p>
      <h4>Vérifier une charge</h4><p>τ = Jᵀ·F sert aussi à l’envers : un FANUC SR-3iA pousse ${EL.sr} N avec son axe vertical ; un LR Mate 200iD porte ${EL.lr[0]} kg, mais son poignet n’admet que ${fr(EL.lr[1], 1)} et ${fr(EL.lr[2], 1)} N·m. Le centre de gravité de l’outil ne doit donc pas dépasser ${fr(EL.lr[1] / (EL.lr[0] * 9.81), 2)} m de l’axe 5.</p>
      <h4>Redondance</h4><p>Un cobot à 7 axes, ou le plan 3R de l’atelier, a un axe de trop pour la tâche : il s’en sert pour garder une bonne ellipse, s’éloigner des butées ou contourner un obstacle. Voir le labo « Dérive de la pseudo-inverse ».</p>`,
  },
});

// ===== Labo : asservissement d'un axe (boucles imbriquées, articulation souple) =====
// Modèle à deux masses, tout ramené côté articulation : moteur (inertie Jm·N²) — ressort du réducteur (raideur K, amortissement faible) — bras
// (inertie Jl, qui dépend de la charge). Commande en cascade comme dans une baie : position (gain Kp, anticipation de vitesse en option) →
// vitesse (PI réglé pour une inertie nominale de 1 kg·m²) → couple (boucle de courant : retard de 0,5 ms, saturation). Le codeur est sur le moteur.
// Consignes : loi polynomiale de degré 5 (la loi en S de l'atelier), accélération constante (triangle de vitesse, sans palier), ou échelon. Ordres de grandeur d'un axe de petit robot ;
// raideur de départ 30 kN·m/rad : celle d'un CSF-25 de rapport 80 et plus (K1 = 9,0 N·m par minute d'angle [HD]).
// r : la charge est au bout du bras, là où l'écart est mesuré (L, en mm).
const AS = { Jm: 0.5, Jl0: 0.2, r: 0.5, A: 30 * DEG, Tp: 1.2, Tmax: 60, ti: 5e-4, L: 500, W: 1.6, Jn: 1.0 };
function asRef(S, t) {
  const u = ((t % (2 * AS.Tp)) + 2 * AS.Tp) % (2 * AS.Tp), back = u >= AS.Tp, tau = clamp((back ? u - AS.Tp : u) / S.Tm, 0, 1); let s, v;
  if (S.law === 'ech') { s = 1; v = 0; } else if (S.law === 'trap') { s = tau < 0.5 ? 2 * tau * tau : 1 - 2 * (1 - tau) * (1 - tau); v = tau < 0.5 ? 4 * tau : 4 * (1 - tau); if (tau >= 1) v = 0; }
  else { s = tau * tau * tau * (10 - 15 * tau + 6 * tau * tau); v = 30 * tau * tau * (1 - tau) * (1 - tau); }
  return { th: AS.A * (back ? 1 - s : s), w: AS.A * v / S.Tm * (back ? -1 : 1) };
}
// Amortissement ζ et fréquence (Hz) de la vibration la moins amortie de la boucle fermée (sans saturation) : racines du polynôme caractéristique, degré 6,
//   (1 + ti·s)·Ti·s³·[Jm·Jl·s² + (Jm + Jl)·(D·s + K)] + Kv·(s + Kp)·(Ti·s + 1)·(Jl·s² + D·s + K) = 0      [déduit : deux masses, PI de vitesse, retard du courant]
// Ensuite, le même calcul avec un réducteur infiniment raide (moteur et bras ne font qu'un, inertie J = Jm + Jl) : (1 + ti·s)·Ti·s³·J + Kv·(s + Kp)·(Ti·s + 1) = 0. S'il oscille encore,
//   c'est le rapport entre Kp et la boucle de vitesse qui est en cause, pas le ressort. Renvoie [ζ, f, ζ rigide, f rigide] ; refait seulement quand un réglage change.
// asMode(P) : mode oscillant le moins amorti [ζ, f] d'un polynôme (coefficients par degré croissant), racines par la méthode de Durand-Kerner ; [1, 0] s'il n'y en a pas
function asMode(p0) {
  const u = 100, P = p0.map((v, i) => v * u ** i), n = P.length - 1, C = P.map(v => v / P[n]);      // u : s compté en centaines de rad/s
  const R = [...Array(n)].map((_, i) => [2 * Math.cos(0.4 + 2 * Math.PI * i / n), 2 * Math.sin(0.4 + 2 * Math.PI * i / n)]);
  for (let it = 0; it < 300; it++) { let e = 0; for (let i = 0; i < n; i++) { const [x, y] = R[i]; let p = 1, q = 0, r = 1, t = 0; for (let k = n - 1; k >= 0; k--) [p, q] = [p * x - q * y + C[k], p * y + q * x]; for (let k = 0; k < n; k++) if (k !== i) { const dx = x - R[k][0], dy = y - R[k][1]; [r, t] = [r * dx - t * dy, r * dy + t * dx]; }
    const m = r * r + t * t || 1e-30, dx = (p * r + q * t) / m, dy = (q * r - p * t) / m; R[i] = [x - dx, y - dy]; e += Math.abs(dx) + Math.abs(dy); } if (e < 1e-10) break; }
  return R.filter(q => q[1] > 1e-6).map(([x, y]) => [-x / Math.hypot(x, y), Math.hypot(x, y) * u / (2 * Math.PI)]).sort((p, q) => p[0] - q[0])[0] || [1, 0];
}
function asAmort(S) {
  const key = [S.Kp, S.fv, S.Ks, S.m].join(); if (S._am && S._am.k === key) return S._am.v;
  const K = S.Ks * 1000, Jm = AS.Jm, Jl = AS.Jl0 + S.m * AS.r * AS.r, D = 0.06 * Math.sqrt(K * Jm * Jl / (Jm + Jl)), Kv = 2 * Math.PI * S.fv * AS.Jn, Ti = 4 / (2 * Math.PI * S.fv);
  const mul = (a, b) => { const c = new Array(a.length + b.length - 1).fill(0); a.forEach((p, i) => b.forEach((q, j) => { c[i + j] += p * q; })); return c; };
  const add = (a, b) => a.map((v, i) => v + (b[i] || 0)), a = mul([1, AS.ti], [0, 0, 0, Ti]), b = mul([Kv * S.Kp, Kv], [1, Ti]);
  const v = [...asMode(add(mul(a, [(Jm + Jl) * K, (Jm + Jl) * D, Jm * Jl]), mul(b, [K, D, Jl]))), ...asMode(add(mul(a, [Jm + Jl]), b))]; S._am = { k: key, v }; return v;
}
physMake('asserv', {
  nav: 'Asservissement de l’axe', t: 'Comment un axe suit sa consigne', s: 'Boucles position, vitesse, courant · résonance du réducteur',
  but: 'Clique <b>Réducteur souple, charge lourde</b> : le bras (bleu) oscille après l’arrêt, plus que le moteur (orange). Or le codeur ne voit que le moteur.',
  btn: 'La consigne du MGI, le moteur qui la suit, le bras qui vibre au bout du réducteur, le couple qui sature : régler les gains',
  keys: ['codeur_carte', 'boitier_jonction'], slow: 2, slows: [1, 2, 5, 20],
  init: () => ({ Kp: 25, fv: 16, Ks: 30, m: 2, Tm: 0.5, law: 's5', ff: 'oui', H: physHist(AS.W) }),
  sliders: [
    { k: 'Kp', t: 'Gain de position <b>Kp</b>', min: 5, max: 200, step: 1, f: v => v + ' s⁻¹' },
    { k: 'fv', t: 'Boucle de vitesse', min: 5, max: 150, step: 1, f: v => v + ' Hz' },
    { k: 'Ks', t: 'Raideur du réducteur <b>K</b>', min: 2, max: 60, step: 1, f: v => v + ' kN·m/rad' },
    { k: 'm', t: 'Charge au bout du bras', min: 0, max: 10, step: 0.5, f: v => fr(v, 1) + ' kg' },
    { k: 'Tm', t: 'Durée du mouvement', min: 0.1, max: 1, step: 0.02, f: v => fr(v, 2) + ' s' },
  ],
  modes: [{ k: 'law', t: 'Consigne', o: [['s5', 'Loi en S'], ['trap', 'Triangle'], ['ech', 'Échelon']] }, { k: 'ff', t: 'Anticipation de vitesse', o: [['oui', 'Oui'], ['non', 'Non']] }],
  acts: [['Pousser le bras', S => { S.kick = 0.03; }]],
  tog: [['x20', 'Écarts grossis × 20'], ['sch', 'Schéma des boucles']],
  pre: [['Bien réglé', { Kp: 25, fv: 16, Ks: 30, m: 2, Tm: 0.5, law: 's5', ff: 'oui' }], ['Sans anticipation : il traîne', { Kp: 25, fv: 16, Ks: 30, m: 2, Tm: 0.5, law: 's5', ff: 'non' }], ['Boucle de vitesse trop nerveuse', { Kp: 25, fv: 120, Ks: 30, m: 2, Tm: 0.5, law: 's5', ff: 'oui' }],
    ['Gain de position trop fort', { Kp: 190, fv: 16, Ks: 30, m: 2, Tm: 0.5, law: 's5', ff: 'oui' }], ['Réducteur souple, charge lourde', { Kp: 25, fv: 16, Ks: 5, m: 6, Tm: 0.5, law: 's5', ff: 'oui' }], ['Consigne en échelon', { Kp: 25, fv: 16, Ks: 30, m: 2, Tm: 0.5, law: 'ech', ff: 'oui' }],
    ['Triangle : à-coups d’accélération', { Kp: 25, fv: 16, Ks: 30, m: 2, Tm: 0.3, law: 'trap', ff: 'oui' }], ['Trop vite : le couple sature', { Kp: 25, fv: 16, Ks: 30, m: 3, Tm: 0.2, law: 's5', ff: 'oui' }]],
  leg: [[null, '- - consigne'], [LB.in, 'moteur (ce que voit le codeur)'], [LB.out, 'bras (après le réducteur)']],
  reset(S) { S.t = 0; S.tm = 0; S.wm = 0; S.tl = 0; S.wl = 0; S.T = 0; S.xi = 0; S.tp = -1; S.kick = 0; S.H.clear(); },
  step(S, dt) {
    const h = 1e-4, n = Math.max(1, Math.round(dt / h)), K = S.Ks * 1000, Jl = AS.Jl0 + S.m * AS.r * AS.r, D = 0.06 * Math.sqrt(K * AS.Jm * Jl / (AS.Jm + Jl)), Kv = 2 * Math.PI * S.fv * AS.Jn, Ti = 4 / (2 * Math.PI * S.fv);
    for (let i = 0; i < n; i++) {
      const R = asRef(S, S.t), ev = S.Kp * (R.th - S.tm) + (S.ff === 'oui' ? R.w : 0) - S.wm, Tu = Kv * (ev + S.xi / Ti), Tc = clamp(Tu, -AS.Tmax, AS.Tmax);
      if (Tu === Tc) S.xi += ev * h;
      S.T += (Tc - S.T) * h / AS.ti;
      const Ts = K * (S.tm - S.tl) + D * (S.wm - S.wl), Td = S.kick > 0 ? 25 : 0; if (S.kick > 0) S.kick -= h;
      S.wm += (S.T - Ts) / AS.Jm * h; S.wl += (Ts - Td) / Jl * h; S.tm += S.wm * h; S.tl += S.wl * h; S.t += h;
      if (!(Math.abs(S.tl) < 50)) { this.reset(S); return; }
      if (S.t - S.tp >= 2e-3) { S.tp = S.t; S.H.push(S.t, [R.th / DEG, S.tm / DEG, S.tl / DEG, (R.th - S.tm) * AS.L, (R.th - S.tl) * AS.L, S.T]); }
    }
  },
  calc(S) {
    const K = S.Ks * 1000, Jl = AS.Jl0 + S.m * AS.r * AS.r, R = asRef(S, S.t || 0), H = S.H.v, n = H.length; let em = 0, tm = 0; const am = asAmort(S);
    for (let i = Math.max(0, n - 800); i < n; i++) { em = Math.max(em, Math.abs(H[i][4])); tm = Math.max(tm, Math.abs(H[i][5])); }
    return { Jl, R, fr: Math.sqrt(K * (1 / AS.Jm + 1 / Jl)) / (2 * Math.PI), fa: Math.sqrt(K / Jl) / (2 * Math.PI), em, tm, z: am[0], fz: am[1], osc: am[0] < 0.15, gain: am[2] < 0.3 && am[1] > am[3] / 1.5 && am[1] < am[3] * 1.5, part: Math.abs(1 - am[1] * am[1] * 4 * Math.PI * Math.PI * Jl / K), sat: tm >= AS.Tmax * 0.995, eb: (R.th - S.tl) * AS.L, ec: (R.th - S.tm) * AS.L };
  },
  scene(x, w, h, S, K, C) {
    const sch = S.show.sch, etr = sch && w < 640, seul = etr && h < 230, hh = etr ? h - 130 : sch ? h * 0.62 : h, La = etr ? Math.min(w * 0.55, hh * 0.95) : Math.min(w * 0.62, hh * 1.05), ox = w * 0.16, oy = hh * (etr ? 0.72 : 0.62), g = S.show.x20 ? 20 : 1, [st, ed, dk] = lbSteel(C), ink = C.encre, a0 = -AS.A / 2;
    const ar = K.R.th, am = ar + (S.tm - ar) * g, al = ar + (S.tl - ar) * g, tip = a => [ox + La * Math.cos(a + a0), oy - La * Math.sin(a + a0)];
    if (!seul) {      // dessin trop bas pour le bras et les boucles (téléphone, à côté de la 3D qui montre déjà le bras) : les boucles seules
    // Secteur balayé, consigne (pointillé), moteur (trait orange), bras (bleu)
    x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.arc(ox, oy, La, -(AS.A + a0), -a0); x.stroke();
    [[0, '0°'], [AS.A, '30°']].forEach(([a, t]) => { const q = tip(a); physTxt(x, t, q[0] + 16, q[1], C.mute, C, 11, 'left'); });
    { const q = tip(ar); x.setLineDash([6, 5]); x.strokeStyle = ink; x.globalAlpha = 0.6; x.lineWidth = 2; physSeg(x, ox, oy, q[0], q[1]); x.setLineDash([]); x.globalAlpha = 1; }
    { const q = tip(al), nx = -(q[1] - oy) / La, ny = (q[0] - ox) / La, wd = 13; x.beginPath(); x.moveTo(ox + nx * wd, oy + ny * wd); x.lineTo(q[0] + nx * wd * 0.6, q[1] + ny * wd * 0.6); x.lineTo(q[0] - nx * wd * 0.6, q[1] - ny * wd * 0.6); x.lineTo(ox - nx * wd, oy - ny * wd); x.closePath(); x.fillStyle = LB.out; x.globalAlpha = 0.9; x.fill(); x.globalAlpha = 1;
      if (S.m > 0) { physDisc(x, q[0], q[1], 8 + S.m * 2.2, C.dark ? '#6C7783' : '#8A95A1'); x.strokeStyle = ed; x.stroke(); physTxt(x, fr(S.m, 1) + ' kg', q[0], q[1] - 16 - S.m * 2.2, C.mute, C, 11); } }
    { const q = tip(am); x.strokeStyle = LB.in; x.lineWidth = 3; physSeg(x, ox, oy, ox + (q[0] - ox) * 0.55, oy + (q[1] - oy) * 0.55); }
    // Articulation : rotor du moteur (orange) et ressort spiral du réducteur
    physDisc(x, ox, oy, 30, st); x.strokeStyle = ed; x.lineWidth = 1; x.stroke();
    x.strokeStyle = dk; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 60; i++) { const f = i / 60, a = am + a0 + f * (4 * Math.PI + (al - am)), r = 8 + f * 18; i ? x.lineTo(ox + r * Math.cos(a), oy - r * Math.sin(a)) : x.moveTo(ox + r * Math.cos(a), oy - r * Math.sin(a)); } x.stroke();
    physDisc(x, ox, oy, 8, LB.in);
    if (K.sat) physTxt(x, 'couple au maximum', ox, oy + 48, LB.bad, C, 12, 'center', 800);
    physTxt(x, `écart en bout de bras : ${fr(K.eb, 2)} mm`, w - 14, 18, Math.abs(K.eb) > 1 ? LB.bad : ink, C, 13, 'right', 700);
    physTxt(x, `vu par le codeur : ${fr(K.ec, 2)} mm`, w - 14, 36, LB.in, C, 12, 'right', 600);
    if (g > 1) physTxt(x, 'écarts grossis 20 fois', w - 14, 53, C.mute, C, 11, 'right');
    }
    // Schéma des boucles
    const boite = (bx, y, bw, bh, t, s, col) => { x.fillStyle = C.card; x.strokeStyle = col || C.mute; x.lineWidth = 1.6; x.beginPath(); physRRect(x, bx, y - bh / 2, bw, bh, 8); x.fill(); x.stroke();
      const pt = bw < 64 ? 10 : 11.5, la = s.length * 6.2 < bw; physTxt(x, t, bx + bw / 2, la ? y - 6 : y, col || ink, C, pt, 'center', 700); if (la) physTxt(x, s, bx + bw / 2, y + 8, C.mute, C, 10); };
    const BL = [['consigne', 'MGI, loi en S'], ['position', 'Kp = ' + S.Kp], ['vitesse', S.fv + ' Hz'], ['courant', 'MLI'], ['moteur', 'couple', LB.in], ['réducteur', 'ressort K'], ['bras', fr(K.Jl, 2) + ' kg·m²', LB.out]];
    if (etr) {      // place étroite : deux rangées, la commande en haut, la mécanique dessous (de droite à gauche), le retour du codeur entre les deux
      const bh = 32, y2 = h - 32, y1 = y2 - 70, yb = y1 + bh / 2 + 15, ec = w < 340 ? 9 : 16, m = 4, pas = (w - 2 * m + ec) / 4, bw = pas - ec, X = c => m + c * pas;
      for (let i = 0; i < 4; i++) { boite(X(i), y1, bw, bh, ...BL[i]); if (i) physArrow(x, X(i) - ec + 1, y1, X(i) - 1, y1, C.mute, 1.6, 6); }
      [4, 5, 6].forEach((i, k) => { boite(X(3 - k), y2, bw, bh, ...BL[i]); if (k) physArrow(x, X(4 - k) - 1, y2, X(3 - k) + bw + 1, y2, C.mute, 1.6, 6); });
      const xm = X(3) + bw * 0.25, xd = X(3) + bw * 0.7; physArrow(x, xd, y1 + bh / 2, xd, y2 - bh / 2 - 1, C.mute, 1.6, 6);
      x.strokeStyle = LB.in; x.lineWidth = 1.6; x.beginPath(); x.moveTo(xm, y2 - bh / 2); x.lineTo(xm, yb); x.lineTo(X(1) + bw / 2, yb); x.stroke(); [1, 2].forEach(c => physArrow(x, X(c) + bw / 2, yb, X(c) + bw / 2, y1 + bh / 2 + 1, LB.in, 1.6, 6));
      physTxt(x, 'codeur : angle et vitesse du moteur', xm - 6, yb + 11, LB.in, C, 10.5, 'right');
      physTxt(x, 'rien ne mesure le bras', X(1), y2 + bh / 2 + 9, C.mute, C, 10.5, 'left');
    } else if (sch) {
      const y = h * 0.82, bw = w / 8.2, bh = 34, X = i => w * 0.035 + i * bw * 1.14, b1 = X(1), b2 = X(2), b4 = X(4);
      BL.forEach((b, i) => { boite(X(i), y, bw, bh, ...b); if (i) physArrow(x, X(i) - bw * 0.14, y, X(i) - 1, y, C.mute, 1.6, 6); });
      const yb = y + bh / 2 + 16; x.strokeStyle = LB.in; x.lineWidth = 1.6; x.beginPath(); x.moveTo(b4 + bw / 2, y + bh / 2); x.lineTo(b4 + bw / 2, yb); x.lineTo(b1 + bw / 2, yb); x.stroke(); physArrow(x, b1 + bw / 2, yb, b1 + bw / 2, y + bh / 2 + 1, LB.in, 1.6, 6); physArrow(x, b2 + bw / 2, yb, b2 + bw / 2, y + bh / 2 + 1, LB.in, 1.6, 6);
      physTxt(x, 'codeur : angle et vitesse du moteur', (b1 + b4 + bw) / 2, yb + 11, LB.in, C, 10.5);
      physTxt(x, 'rien ne mesure le bras', w - 10, yb - 4, C.mute, C, 10.5, 'right'); }
  },
  graphs(S, K, C) {
    const H = S.H, W = AS.W, ey = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].find(v => v >= K.em * 1.1) || 100;
    return [
      { t: 'Angle de l’axe', u: '°', y0: -5, y1: 35, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: C.mute, n: 'consigne', dash: [5, 4], pts: H.pts(0, S.t) }, { c: LB.in, n: 'moteur', thin: true, pts: H.pts(1, S.t) }, { c: LB.out, n: 'bras', lw: 2.5, pts: H.pts(2, S.t) }] },
      { t: 'Écart à la consigne, en bout de bras', u: 'mm', y: ey, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.in, n: 'vu par le codeur', thin: true, pts: H.pts(3, S.t) }, { c: LB.out, n: 'bras réel', lw: 2.5, pts: H.pts(4, S.t) }] },
      { t: 'Couple demandé au moteur (ramené à l’axe)', u: 'N·m', y: 80, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: C.ink, n: 'proportionnel au courant', lw: 2.5, pts: H.pts(5, S.t) }], lim: [AS.Tmax, -AS.Tmax], limT: 'couple maximal' },
    ];
  },
  vals: (S, K) => [['Résonance moteur-ressort-bras', fr(K.fr, 0) + ' Hz'], ['Antirésonance (bras seul sur le ressort)', fr(K.fa, 0) + ' Hz'], ['Inertie du bras / inertie du moteur', fr(K.Jl / AS.Jm, 1)], ['Écart maximal du bras (1,6 s)', fr(K.em, 2) + ' mm', K.em > 2],
    ['Amortissement le plus faible', fr(K.z, 2) + ' (à ' + fr(K.fz, 0) + ' Hz)', K.osc], ['Couple maximal (1,6 s)', frInt(K.tm) + ' N·m', K.sat]],
  notes: (S, K) => (K.osc ? `<p class="pm-warn">${K.z <= 0 ? 'Instable : la vibration grandit toute seule' : 'Vibration mal amortie (amortissement ' + fr(K.z, 2) + ')'}, à ${fr(K.fz, 0)} Hz : ${K.gain ? `Kp est trop fort pour une boucle de vitesse de ${S.fv} Hz, l’axe oscillerait même avec un réducteur rigide` : 'le bras sonne sur le ressort du réducteur'}. ${K.part < 0.25 ? `Le codeur n’en voit presque rien : environ ${frInt(K.part * 100)} %.` : K.part < 0.9 ? `Le codeur n’en voit qu’une partie : environ ${frInt(K.part * 100)} %.` : 'Le codeur la voit aussi.'} Sur un vrai robot, cela s’entend et use le réducteur. ${K.gain ? 'Baisse Kp.' : 'Baisse les gains, raidis le réducteur ou allège le bras.'}</p>` : '')
    + (K.sat ? '<p class="pm-warn">Le couple plafonne : le moteur ne peut pas suivre cette accélération. La consigne est trop rapide pour cette charge.</p>' : '')
    + (S.ff === 'non' && !K.osc ? `<p class="pm-note">Sans anticipation, l’axe ne se déplace que s’il a du retard : écart ≈ vitesse / Kp. À 60 °/s et Kp = ${S.Kp}, cela fait ${fr(60 / S.Kp, 1)}° de traînage.</p>` : ''),
  text: {
    voir: () => `<p><b>Modèle 3D</b> : la cloche d’acier est la pièce souple du réducteur. Ses traits se vrillent quand le couple passe. La <b>tige orange</b>, rigide, part du moteur ; l’<b>index bleu</b> est sur le bras. L’écart entre leurs pointes, le codeur ne le voit pas.</p>
      <p><b>Schéma</b> : un axe de robot vu de dessus, qui va et vient entre 0° et 30°. Trois choses sont superposées :</p>
      <ul><li>en <b>pointillé</b>, la consigne : l’angle que demande le MGI à chaque instant ;</li>
      <li>en <b>orange</b>, le moteur (ramené à l’angle de l’axe) : c’est lui que mesure le codeur, c’est lui que la baie asservit ;</li>
      <li>en <b>bleu</b>, le bras, relié au moteur par le réducteur, qui se comporte comme un <b>ressort</b> (la spirale).</li></ul>
      <p>Les écarts sont minuscules : coche « Écarts grossis » pour les voir. Le graphe du milieu les donne en millimètres au bout d’un bras de 500 mm.</p>
      <p>Le point important : la baie peut annuler presque parfaitement l’écart du <b>moteur</b> (courbe orange), sans rien savoir du <b>bras</b> (courbe bleue), qui oscille au bout de son ressort. Essaie « Réducteur souple, charge lourde », puis « Pousser le bras ».</p>
      <p>Compare aussi les trois consignes : la loi en S démarre et s’arrête en douceur ; le triangle de vitesse (accélérer, puis freiner aussitôt) change d’accélération d’un coup ; l’échelon demande l’impossible.</p>`,
    lois: (S, K) => `<h4>Trois boucles l’une dans l’autre</h4><p><b>Position</b> : vitesse voulue = Kp · (consigne − angle) + anticipation. <b>Vitesse</b> : couple voulu = correcteur proportionnel et intégral sur l’écart de vitesse. <b>Courant</b> : le variateur donne ce couple en moins d’une milliseconde. Chaque boucle est 4 à 10 fois plus rapide que celle qui l’entoure.</p>
      <h4>Erreur de traînage</h4><p>Sans anticipation, il faut un écart pour avancer : écart = vitesse / Kp. L’anticipation ajoute directement la vitesse de la consigne (que la baie connaît, puisqu’elle a calculé la trajectoire) : l’écart ne sert plus qu’à corriger les imprévus.</p>
      <h4>Deux masses et un ressort</h4><p>J<sub>m</sub> · N² = ${fr(AS.Jm, 1)} kg·m² (moteur vu de l’axe), J<sub>bras</sub> = ${fr(K.Jl, 2)} kg·m², K = ${S.Ks} 000 N·m/rad.</p>
      <p>Antirésonance : f<sub>a</sub> = (1/2π) · √(K / J<sub>bras</sub>) = <b>${fr(K.fa, 0)} Hz</b>. À cette fréquence, le bras oscille alors que le moteur ne bouge presque pas : le codeur ne voit rien. À une autre fréquence f, il en voit la part |1 − (f / f<sub>a</sub>)²|${K.part < 1 ? ` : ici ${frInt(K.part * 100)} % à ${fr(K.fz, 0)} Hz` : ''}.</p>
      <p>Résonance : f<sub>r</sub> = (1/2π) · √(K · (1/J<sub>m</sub>N² + 1/J<sub>bras</sub>)) = <b>${fr(K.fr, 0)} Hz</b>. </p>
      <p>Amortissement : une boucle de vitesse trop rapide tient le moteur si raide que le bras vibre seul, à l’antirésonance, sans que rien ne le freine. Un Kp trop fort pour la boucle de vitesse fait osciller tout l’axe, même si le réducteur est rigide. Avec tes réglages, la vibration la moins amortie a un amortissement de <b>${fr(K.z, 2)}</b> à ${fr(K.fz, 0)} Hz (0 : elle ne s’arrête jamais ; 0,2 à 0,7 : elle s’éteint vite).</p>
      <h4>La règle de réglage</h4><p>La bande passante de la boucle de vitesse doit rester nettement sous l’antirésonance, vers la moitié (ici ${S.fv} Hz pour ${fr(K.fa, 0)}) ; le gain de position, 4 à 5 fois plus bas encore. Un réducteur plus raide ou un bras plus léger repoussent la limite : c’est la mécanique qui fixe la rapidité du robot.</p>
      <h4>La consigne compte autant que les gains</h4><p>Une loi en S (polynôme de degré 5) a une accélération continue : elle contient peu de hautes fréquences et n’excite pas le ressort. Un triangle ou un trapèze de vitesse fait des sauts d’accélération, donc des sauts de couple : le bras sonne à chaque saut.</p>
      <p class="pm-note">Ordres de grandeur d’un axe de petit robot ; modèle à deux masses, sans gravité ni frottement sec.</p>`,
    robot: (S, K, c) => `<p>C’est ce que fait la baie ${c.robot ? 'de ' + c.robot.replace(/^le /, 'ce ') : ''} pour chaque axe, plusieurs milliers de fois par seconde. Dans l’atelier, les consignes viennent de MoveJ et MoveL : le MGI donne les angles, la loi de temps (la même loi en S qu’ici) les étale dans la durée.</p>
      <h4>Pourquoi la charge se déclare</h4><p>L’inertie du bras change avec la charge et avec la posture (bras tendu ou replié). Les baies demandent la masse et le centre de gravité de l’outil pour adapter gains et anticipations ; mal déclarés, le robot vibre ou déclenche un défaut de collision.</p>
      <h4>Anticipation de couple</h4><p>Les robots vont plus loin que ce labo : un modèle dynamique complet calcule à l’avance le couple de chaque axe (inertie, gravité, effets des autres axes). Les boucles n’ont plus qu’à corriger l’erreur du modèle.</p>
      <h4>Précision de trajectoire</h4><p>Répétabilité à l’arrêt : ± 0,01 à 0,05 mm. En mouvement rapide, l’écart à la trajectoire atteint plusieurs dixièmes de millimètre : c’est ce que montre le graphe du milieu. D’où les vitesses réduites pour le collage ou le soudage.</p>
      <h4>Détecter un choc</h4><p>« Pousser le bras » : l’axe revient, et le couple fait un pic que le modèle n’attendait pas. C’est ainsi qu’un robot sans capteur d’effort détecte une collision : couple mesuré (courant) moins couple prévu.</p>`,
  },
});

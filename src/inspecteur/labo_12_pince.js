// ===== Labo : pince à deux mors parallèles (pneumatique ou électrique) =====
// La pince serre une pièce, le robot la lève en accélérant. Prise par frottement : la pièce tient tant que μ·F ≥ m·(g + a), F étant la somme des efforts
// des deux mors ; les catalogues ajoutent un coefficient de sécurité S. Prise par forme (épaulement sous la pièce) : l'effort passe par l'obstacle.
// Si le frottement ne suffit plus, la pièce glisse dans les mors (sa position est perdue), puis tombe. Équations : docs/PHYSIQUE.md § 3.14.
// Constantes de catalogue (PHYSIQUE.md § 3.14 et § 9.4).
//   Pneumatique, Schunk PGN-plus-P 64-1 [SCHUNK-C] p. 6 et 10 : F6 force de fermeture (somme des deux mors) à p0 = 6 bar, pmin et pmax pressions limites,
//   c course par mors (mm), tf temps de fermeture (s), lmax longueur maximale des doigts (mm), mrec « masse de pièce recommandée » (kg), qui suppose
//   mu0 = 0,1 et la sécurité S = 2 sous la seule pesanteur (c'est écrit dans le catalogue).
//   Électrique, Robotiq 2F-85 [ROB-M] p. 78-80 : Fe force par doigt réglable (N), ce course (mm), ve vitesse de fermeture (mm/s), me charge maximale (kg),
//   ex exemple du manuel [μ, sécurité, force] : W = 2·F·μ / S_f = 32,5 N, soit 3,3 kg ; la pince est autobloquante (elle reste serrée sans courant).
//   Règle SMC [SMC-MHZ] p. 386 : force de serrage de 10 à 20 fois le poids de la pièce (marge de 4, μ de 0,2 à 0,1).
// ORDRES DE GRANDEUR non sourcés : kl (perte de force par mm de doigt au-delà de l0 : 32 % à 100 mm), kr (part de la force que garde un ressort de
// maintien), te (montée de la force de la pince électrique), tc (chute de la force à la coupure d'air), Z (course du mouvement du robot, m).
// W : fenêtre des graphes (s) ; smax : glissement avant la chute (m) ; HL : course du robot à l'écran.
const PN = { F6: 350, p0: 6, pmin: 2.5, pmax: 8, c: 6, tf: 0.02, lmax: 100, mrec: 1.75, mu0: 0.1, S: 2, Fe: [20, 235], ce: 85, ve: [20, 150], me: 5, ex: [0.3, 2.4, 130],
  kl: 0.004, l0: 20, kr: 0.3, te: 0.04, tc: 0.15, Z: 0.2, W: 1.5, smax: 0.03 };
// Réglage commun (curseur r, de 0 à 110) : pression de 2,5 à 8 bar, ou force par doigt de 20 à 235 N ; pnF0 : somme des efforts des deux mors (N)
const pnP = S => PN.pmin + S.r / 20, pnFe = S => Math.round((PN.Fe[0] + S.r * (PN.Fe[1] - PN.Fe[0]) / 110) / 5) * 5;
const pnF0 = S => S.type === 'p' ? PN.F6 * pnP(S) / PN.p0 * (1 - PN.kl * Math.max(0, S.l - PN.l0)) : 2 * pnFe(S);
const pnStart = S => Object.assign(S, { st: 'ferme', cl: 0, F: 0, sig: 0, s: 0, vs: 0, ph: 0, zg: 0, tq: 0, acc: 0, zf: 0, vf: 0, tc: 0, det: -1, coupe: false, need: S.m * 9.81 });
physMake('pince', {
  nav: 'Pince', t: 'Comment une pince tient la pièce', s: 'Frottement ou forme · pneumatique ou électrique · accélération limite',
  but: 'Clique <b>Robot trop brusque : elle glisse</b> : la courbe rouge (effort nécessaire) dépasse la verte (effort des mors) et la pièce glisse entre les doigts.',
  btn: 'La force des mors, le frottement qui retient la pièce, l’accélération qui la fait glisser, ce qui se passe quand l’air ou le courant est coupé',
  keys: ['pince_corps', 'doigt', 'patin'], slow: 5, slows: [1, 5, 20],
  init: () => ({ r: 70, m: 1, a: 10, mu: 0.3, l: 40, type: 'p', prise: 'f', en: 'on', t: 0, tp: -1, H: physHist(PN.W) }),
  sliders: [
    { k: 'r', t: 'Pression ou force', min: 0, max: 110, step: 1, f: (v, S) => S.type === 'p' ? fr(pnP(S), 1) + ' bar' : pnFe(S) + ' N / doigt' },
    { k: 'm', t: 'Masse de la pièce <b>m</b>', min: 0.1, max: 5, step: 0.05, f: v => fr(v, 2) + ' kg' },
    { k: 'a', t: 'Accélération du robot <b>a</b>', min: 0, max: 50, step: 1, f: v => v + ' m/s²' },
    { k: 'mu', t: 'Frottement <b>μ</b>', min: 0.05, max: 0.9, step: 0.05, f: v => fr(v, 2) },
    { k: 'l', t: 'Longueur des doigts', min: 20, max: 120, step: 5, f: v => v + ' mm' },
  ],
  modes: [{ k: 'type', t: 'Pince', o: [['p', 'Pneumatique'], ['e', 'Électrique']] }, { k: 'prise', t: 'Prise', o: [['f', 'Par frottement'], ['o', 'Par forme']] }, { k: 'en', t: 'Énergie', o: [['on', 'Alimentée'], ['off', 'Coupée en vol']] }],
  tog: [['noms', 'Noms'], ['f', 'Forces'], ['res', 'Ressort de maintien', false]],
  pre: [['Prise normale', { r: 70, m: 1, a: 10, mu: 0.3, l: 40, type: 'p', prise: 'f', en: 'on' }], ['Masse du catalogue : 1,75 kg', { r: 70, m: 1.75, a: 0, mu: 0.1, l: 20, type: 'p', prise: 'f', en: 'on' }],
    ['Robot trop brusque : elle glisse', { r: 70, m: 2, a: 45, mu: 0.3, l: 40, type: 'p', prise: 'f', en: 'on' }], ['Doigts longs, pression basse', { r: 10, m: 2, a: 15, mu: 0.3, l: 120, type: 'p', prise: 'f', en: 'on' }],
    ['Par forme : l’épaulement porte', { r: 70, m: 4, a: 12, mu: 0.05, l: 40, type: 'p', prise: 'o', en: 'on' }], ['Électrique : l’exemple du manuel', { r: 56, m: 3.3, a: 0, mu: 0.3, l: 40, type: 'e', prise: 'f', en: 'on' }],
    ['Coupure d’air en plein vol', { r: 70, m: 1, a: 10, mu: 0.3, l: 40, type: 'p', prise: 'f', en: 'off' }], ['Coupure de courant : elle tient', { r: 70, m: 1, a: 10, mu: 0.3, l: 40, type: 'e', prise: 'f', en: 'off' }]],
  leg: [[LB.ok, 'effort des mors'], [LB.f, 'frottement qui retient'], [LB.bad, 'poids et inertie']],
  reset(S) { pnStart(S); S.t = 0; S.tp = -1; S.H.clear(); },
  change(S, k) { if (k === 'type' || k === 'prise' || k === 'en') pnStart(S); },
  step(S, dt) {
    const h = 5e-4, n = Math.max(1, Math.round(dt / h)), F0 = pnF0(S), pn = S.type === 'p', forme = S.prise === 'o', w = Math.sqrt(2 * Math.max(S.a, 0.5) / PN.Z);
    for (let i = 0; i < n; i++) {
      // Effort des mors : il monte après la fermeture ; à la coupure, il chute (pneumatique sans ressort), garde une part (ressort) ou reste (vis irréversible)
      const serre = S.st === 'serre' || S.st === 'move' || (S.st === 'chute' && S.t - S.tc < 0.5), keep = !S.coupe ? 1 : pn ? (S.show.res ? PN.kr : 0) : 1;
      S.F += ((serre ? F0 * keep : 0) - S.F) * h / (S.coupe && pn ? PN.tc : pn ? PN.tf : PN.te);
      S.sig = S.st === 'ferme' ? (pn ? 0.3 : 0.15) : S.coupe ? (pn ? S.sig * (1 - h / PN.tc) : 0) : serre ? Math.max(pn ? 0.3 : 0.15, S.F / Math.max(F0, 1)) : S.sig * (1 - h / 0.05);
      S.acc = S.st === 'move' ? S.a * Math.cos(w * S.tq) : 0; S.need = S.m * (9.81 + S.acc);
      if (S.st === 'ferme') { S.cl += h * (pn ? 1 / PN.tf : PN.ve[1] / 14); if (S.cl >= 1) { S.cl = 1; S.st = 'serre'; S.tc = S.t; } }
      else if (S.st === 'serre') { if (S.F > 0.9 * F0) { if (S.det < 0) S.det = S.t - S.tc; if (S.t - S.tc > 0.12 && S.F > 0.998 * F0) { S.st = 'move'; S.tq = 0; } } }
      else if (S.st === 'move') {
        S.tq += h; S.ph = S.zg = (1 - Math.cos(w * S.tq)) / 2;
        if (S.en === 'off' && !S.coupe && S.ph > 0.6 && Math.sin(w * S.tq) > 0) S.coupe = true;
        // Glissement s, compté vers le bas : le frottement retient dans les deux sens, au plus μ·F ; l'épaulement, dessous, ne fait que pousser vers le haut
        const lim = S.mu * S.F, epa = forme && S.F > 3; let f = S.vs ? Math.sign(S.vs) * lim : clamp(S.need, -lim, lim); if (epa && S.s >= 0 && S.need > 0) f = S.need;
        const v1 = S.vs + (S.need - f) / S.m * h; S.vs = S.vs * v1 < 0 ? 0 : v1; S.s += S.vs * h; if (epa && S.s > 0) { S.s = 0; S.vs = 0; }
        if (Math.abs(S.s) > PN.smax) { S.st = 'chute'; S.zf = Math.max(0, S.ph - S.s / PN.Z); S.vf = 0; S.tc = S.t; }
      } else { S.vf += 9.81 * h; S.zf = Math.max(0, S.zf - S.vf * h / PN.Z); if (S.t - S.tc > 1.3) pnStart(S); }
      S.t += h;
      if (S.t - S.tp >= 4e-3) { S.tp = S.t; S.H.push(S.t, [S.F, (forme ? Math.max(0, -S.need) : Math.abs(S.need)) / S.mu, S.sig, S.s * 1000]); }
    }
  },
  calc(S) {
    const F0 = pnF0(S), forme = S.prise === 'o', cap = S.mu * F0, pk = S.m * (9.81 + S.a);
    return { F0, forme, cap, pk, sec: forme ? Infinity : cap / pk, amax: forme ? cap / S.m + 9.81 : cap / S.m - 9.81, amaxS: cap / (S.m * PN.S) - 9.81, mrec: cap / (9.81 * PN.S), held: S.st !== 'chute', der: 1 - PN.kl * Math.max(0, S.l - PN.l0) };
  },
  scene(x, w, h, S, K, C) {
    const u = Math.min(w / 310, h / 455), cx = w / 2, [st, ed, dk] = lbSteel(C), pn = S.type === 'p', yT = h / 2 + 172 * u, lf = (26 + S.l * 0.62) * u, mh = (26 + S.m * 9) * u, pw = 46 * u, HL = 84 * u;
    const lift = S.zg * HL, yb = yT - mh / 2 - lf - 96 * u - lift, op = (pn ? 9 : 20) * u * (1 - S.cl), xj = pw / 2 + op, yF = yb + 96 * u + lf;
    const py = S.st === 'chute' ? yT - mh - S.zf * HL : S.st === 'move' ? yT - mh - lift + S.s / PN.Z * HL : yT - mh;
    const R = (a, b, c, d, col, r = 0) => { x.fillStyle = col; x.strokeStyle = ed; x.lineWidth = 1; x.beginPath(); r ? physRRect(x, a, b, c, d, r) : x.rect(a, b, c, d); x.fill(); x.stroke(); };
    // Table et posage (la pièce repose sur une cale étroite : les épaulements passent de chaque côté)
    x.strokeStyle = C.line; x.lineWidth = 2; physSeg(x, cx - 140 * u, yT + 12 * u, cx + 140 * u, yT + 12 * u); R(cx - 9 * u, yT, 18 * u, 12 * u, C.dark ? '#3D434B' : '#DADEE3');
    // Bride du robot, corps
    R(cx - 16 * u, yb - 26 * u, 32 * u, 26 * u, st); R(cx - 74 * u, yb, 148 * u, 64 * u, st, 6 * u);
    // Dedans : piston et coin (pneumatique), ou moteur et vis (électrique)
    x.fillStyle = C.card; x.strokeStyle = ed; x.beginPath(); x.rect(cx - 60 * u, yb + 8 * u, 120 * u, 50 * u); x.fill(); x.stroke();
    if (pn) { const d = S.cl * 12 * u; if (S.sig > 0.05) { x.fillStyle = LB.out; x.globalAlpha = 0.2 + 0.5 * Math.min(1, S.sig); x.fillRect(cx - 60 * u, yb + 8 * u, 120 * u, 10 * u + d); x.globalAlpha = 1; }
      if (S.show.res) { x.strokeStyle = dk; x.lineWidth = 1.5; x.beginPath(); for (let k = 0; k <= 12; k++) { const q = [cx + 38 * u + (k % 2 ? 7 : -7) * u, yb + 9 * u + (9 * u + d) * k / 12]; k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke(); }
      R(cx - 58 * u, yb + 18 * u + d, 116 * u, 9 * u, C.dark ? '#727A84' : '#98A1AB'); x.beginPath(); x.moveTo(cx - 20 * u, yb + 27 * u + d); x.lineTo(cx + 20 * u, yb + 27 * u + d); x.lineTo(cx + 5 * u, yb + 46 * u + d); x.lineTo(cx - 5 * u, yb + 46 * u + d); x.closePath(); x.fillStyle = LB.in; x.fill(); x.stroke();
      physArrow(x, cx - 98 * u, yb + 13 * u, cx - 77 * u, yb + 13 * u, S.sig > 0.05 && !S.coupe ? LB.out : C.mute, 3, 8); }
    else { R(cx - 56 * u, yb + 13 * u, 40 * u, 20 * u, LB.in, 3 * u); R(cx - 14 * u, yb + 17 * u, 5 * u, 12 * u, dk); R(cx - 14 * u, yb + 34 * u, 5 * u, 20 * u, dk); x.strokeStyle = dk; x.lineWidth = 5 * u; physSeg(x, cx - 54 * u, yb + 46 * u, cx + 54 * u, yb + 46 * u);
      x.strokeStyle = C.card; x.lineWidth = 1; for (let i = -17; i <= 17; i++) { if (Math.abs(i) < 1) continue; const q = cx + i * 3 * u + ((S.cl * 6) % 1) * 3 * u * (i < 0 ? 1 : -1); physSeg(x, q - u, yb + 43.5 * u, q + u, yb + 48.5 * u); } }
    // Mors, doigts, patins (et épaulement pour la prise par forme)
    [1, -1].forEach(sd => { const X0 = cx + sd * xj, ext = K.forme ? mh / 2 + 9 * u : 9 * u;
      R(Math.min(X0, X0 + sd * 34 * u), yb + 60 * u, 34 * u, 24 * u, C.dark ? '#727A84' : '#98A1AB', 3 * u); if (!pn) R(Math.min(X0 + sd * 2 * u, X0 + sd * 18 * u), yb + 38 * u, 16 * u, 22 * u, C.dark ? '#727A84' : '#98A1AB');
      R(Math.min(X0 + sd * 4 * u, X0 + sd * 18 * u), yb + 84 * u, 14 * u, lf + 12 * u + ext, st); R(Math.min(X0, X0 + sd * 4 * u), yF - 16 * u, 4 * u, 32 * u, C.dark ? '#22262B' : '#3A4048');
      if (K.forme) R(Math.min(X0 - sd * 12 * u, X0 + sd * 4 * u), yF + mh / 2 + 1, 16 * u, 7 * u, st); });
    // Pièce
    R(cx - pw / 2, py, pw, mh, C.dark ? '#6C7783' : '#9AA5B1'); physTxt(x, fr(S.m, 2).replace(/0$/, '') + ' kg', cx, K.forme ? py + 9 * u : py + mh - 9 * u, '#fff', C, Math.max(9, Math.min(11.5, 9 * u)), 'center', 700);
    // Forces : effort des mors, frottement (ce qu'il fournit), poids et inertie (même échelle que le frottement)
    if (S.show.f && K.held && S.F > 1) { const sn = clamp(S.F / 470, 0.08, 1.2) * 44 * u, sf = 52 * u / Math.max(K.pk, 5), fr2 = K.forme && S.need > 0 ? S.need : Math.min(S.mu * S.F, Math.abs(S.need)) * Math.sign(S.need), xa = pw / 2 - 6 * u, ya = K.forme ? py + mh : py + mh / 2;
      [1, -1].forEach(sd => { physArrow(x, cx + sd * (xj + 22 * u + sn), yF - 14 * u, cx + sd * (xj + 22 * u), yF - 14 * u, LB.ok, 4, 10); if (Math.abs(fr2) > 0.5) physArrow(x, cx + sd * xa, ya, cx + sd * xa, ya - fr2 / 2 * sf, LB.f, 3.5, 9); });
      if (S.st === 'move') { const yr = S.need >= 0 ? py + mh + 3 : py - 3; physArrow(x, cx, yr, cx, yr + Math.sign(S.need || 1) * Math.max(4, Math.abs(S.need) * sf), LB.bad, 4, 10); } }
    const glisse = Math.abs(S.s) > 5e-4;
    physTxt(x, S.st === 'chute' ? 'LA PIÈCE EST TOMBÉE' : glisse ? (S.s < 0 ? 'la pièce se soulève de ' + fr(-S.s * 1000, 1) + ' mm' + (K.forme ? ' au-dessus de l’épaulement' : ' dans les mors') : 'la pièce a glissé de ' + fr(S.s * 1000, 1) + ' mm : sa position est perdue') : S.coupe ? (pn ? 'air coupé' + (S.show.res ? ' : le ressort tient encore' : '') : 'courant coupé : la vis reste bloquée') : S.st === 'ferme' ? 'les mors se ferment' : S.st === 'serre' ? 'la force monte' : '',
      cx, yT + 30 * u, S.st === 'chute' || glisse || S.coupe ? LB.bad : C.mute, C, 12.5, 'center', 800);
    physTxt(x, frInt(S.F) + ' N', cx + 82 * u, yb + 26 * u, S.F > 1 ? LB.ok : C.mute, C, 14, 'left', 800); physTxt(x, 'les deux mors', cx + 82 * u, yb + 42 * u, C.mute, C, 10.5, 'left');
    if (S.show.noms) { const T = (s, px, py2, al) => physTxt(x, s, cx + px * u, yb + py2 * u, C.mute, C, 11, al || 'center'); T('bride du robot', 22, -13, 'left'); T(pn ? 'piston et coin' : 'moteur et vis', -82, 36, 'right'); T('mors', -82, 72, 'right'); T('doigt', -xj / u - 24, 96 + (lf / u) * 0.4, 'right');
      if (pn) T('air', -98, 0, 'center'); if (K.forme) physTxt(x, 'épaulement', cx - xj - 22 * u, yF + mh / 2 + 5 * u, C.mute, C, 11, 'right'); physTxt(x, 'posage', cx + 20 * u, yT + 5 * u, C.mute, C, 10.5, 'left'); }
  },
  graphs(S, K, C) {
    const H = S.H, W = PN.W, fm = Math.max(K.F0 * 1.1, ...H.v.slice(-380).map(a => a[1])), fy = [50, 100, 200, 400, 800, 1600].find(v => v >= fm) || 1600, pn = S.type === 'p', hold = K.forme ? S.a <= K.amax : S.mu * K.F0 >= K.pk;
    return [
      { t: 'Effort des deux mors', u: 'N', y0: 0, y1: fy, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.bad, n: K.forme ? 'nécessaire, quand elle se soulève' : 'nécessaire : m·|g + a| / μ', thin: true, pts: H.pts(1, S.t) }, { c: LB.ok, n: 'effort des mors', lw: 3, pts: H.pts(0, S.t) }] },
      { t: 'Accélération tenable selon la masse', u: 'm/s²', y0: 0, y1: 60, x0: 0.1, x1: 5, xu: 'kg', noCur: true, s: K.forme ? [{ c: C.ink, n: 'la pièce se soulève au-dessus', lw: 2.5, dot: false, f: m => K.cap / m + 9.81 }]
        : [{ c: C.ink, n: 'la pièce glisse au-dessus', lw: 2.5, dot: false, f: m => K.cap / m - 9.81 }, { c: C.mute, n: 'avec la sécurité de 2', dash: [5, 4], dot: false, f: m => K.cap / (PN.S * m) - 9.81 }], marks: [{ x: S.m, y: Math.min(S.a, 60), c: hold ? LB.ok : LB.bad }] },
      pn ? { t: 'Pression dans le vérin', u: 'bar', y0: 0, y1: 8, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.out, n: 'pression', lw: 3, pts: H.pts(2, S.t).map(q => [q[0], q[1] * pnP(S)]) }] }
        : { t: 'Courant du moteur', u: '% du courant réglé', y0: 0, y1: 120, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.in, n: 'courant', lw: 3, pts: H.pts(2, S.t).map(q => [q[0], q[1] * 100]) }], lim: [90], limT: 'prise détectée' },
    ];
  },
  vals: (S, K) => [['Effort de serrage (les deux mors)', frInt(K.F0) + ' N'], ['Frottement disponible μ·F', frInt(K.cap) + ' N'], ['Force nécessaire : m·(g + a)', frInt(K.pk) + ' N', !K.forme && K.pk > K.cap],
    ['Sécurité μ·F / m·(g + a)', K.forme ? 'par forme' : fr(K.sec, 2), !K.forme && K.sec < 1], ['Accélération limite (sans sécurité)', K.amax > 0 ? fr(K.amax, 1) + ' m/s²' : 'ne tient pas', K.amax < S.a],
    ['Masse admise (arrêt, sécurité 2)', K.forme ? '—' : fr(K.mrec, 2) + ' kg'], ['Glissement dans les mors', fr(Math.abs(S.s) * 1000, 1) + ' mm', Math.abs(S.s) > 5e-4], [S.type === 'p' ? 'Force selon la longueur des doigts' : 'Prise détectée (courant)', S.type === 'p' ? frInt(K.der * 100) + ' %' : S.det > 0 ? frInt(S.det * 1000) + ' ms après le contact' : '—', S.type === 'p' && S.l > PN.lmax]],
  notes: (S, K) => (K.forme && S.a > K.amax ? `<p class="pm-warn">En haut du mouvement, le robot freine à ${frInt(S.a)} m/s² vers le bas : plus que la pesanteur. L’épaulement ne pousse que vers le haut, et le frottement (${frInt(K.cap)} N) ne suffit pas : la pièce se soulève. Limite : g + μ·F / m = ${fr(K.amax, 1)} m/s².</p>` : '') + (!K.forme && K.sec < 1 ? `<p class="pm-warn">μ·F = ${frInt(K.cap)} N ne suffit pas pour retenir m·(g + a) = ${frInt(K.pk)} N : la pièce glisse au plus fort de l’accélération. Plus de ${S.type === 'p' ? 'pression' : 'force'}, des patins qui accrochent mieux, une prise par forme, ou un robot moins brusque.</p>` : '')
    + (!K.forme && K.sec >= 1 && K.sec < PN.S ? `<p class="pm-note">Ça tient, mais la sécurité (${fr(K.sec, 2)}) est sous le coefficient ${PN.S} des catalogues : un peu d’huile sur la pièce suffirait à la faire glisser.</p>` : '')
    + (S.type === 'p' && S.l > PN.lmax ? `<p class="pm-warn">Doigts de ${S.l} mm : le catalogue de cette pince s’arrête à ${PN.lmax} mm. Au-delà, le guidage des mors travaille trop en porte-à-faux.</p>` : '')
    + (S.en === 'off' ? (S.type === 'p' ? (S.show.res ? `<p class="pm-note">Air coupé : le ressort de maintien garde environ ${frInt(PN.kr * 100)} % de la force (ordre de grandeur).</p>` : '<p class="pm-warn">Air coupé, pas de ressort de maintien : la force disparaît et la pièce tombe. Coche « Ressort de maintien ».</p>')
      : '<p class="pm-note">Courant coupé : la vis ne tourne pas à l’envers, les mors restent serrés. Le manuel de la pince le dit : elle est autobloquante.</p>') : ''),
  text: {
    voir: S => `<p>Une pince à deux mors parallèles, vue de face. Elle se ferme sur la pièce, puis le robot la lève et la repose, en accélérant et en freinant.</p>
      <ul><li><b>Flèches vertes</b> : l’effort des mors. Il ne porte rien : il est horizontal, le poids est vertical.</li>
      <li><b>Flèches jaunes</b> : le <b>frottement</b>. C’est lui qui retient la pièce. Il ne peut pas dépasser μ fois l’effort des mors.</li>
      <li><b>Flèche rouge</b> : ce qu’il faut retenir, le poids plus l’inertie m·a quand le robot accélère vers le haut.</li></ul>
      <p>Si le rouge dépasse ce que le frottement peut donner, la pièce <b>glisse</b> dans les mors. Elle ne tombe pas forcément, mais le robot ne sait plus où elle est. Essaie « Robot trop brusque ».</p>
      <p><b>Par forme</b> : un épaulement passe sous la pièce. Elle repose dessus : pour la lever, le frottement ne compte plus. Mais l’épaulement ne pousse que vers le haut. Si le robot freine en haut plus fort que la pesanteur, c’est encore le frottement qui empêche la pièce de se soulever.</p>
      <p><b>Graphes</b> : en haut, l’effort des mors et celui qu’il faudrait ; au milieu, l’accélération tenable selon la masse, avec le point où tu es ; en bas, ${S.type === 'p' ? 'la pression dans le vérin' : 'le courant du moteur : il monte au contact, c’est ainsi que la pince sait qu’elle tient quelque chose'}.</p>`,
    lois: (S, K) => `<h4>Prise par frottement</h4><p>La pièce tient si μ · F ≥ m · (g + a), F étant la somme des efforts des deux mors. Ici μ · F = ${fr(S.mu, 2)} × ${frInt(K.F0)} = <b>${frInt(K.cap)} N</b> pour ${frInt(K.pk)} N à retenir. Accélération limite : a = μ·F / m − g = <b>${K.cap / S.m > 9.81 ? fr(K.cap / S.m - 9.81, 1) + ' m/s²' : 'négative : elle ne tient même pas à l’arrêt'}</b>.</p>
      <h4>Le coefficient de sécurité caché</h4><p>Les catalogues écrivent m · (g + a) · S ≤ μ · F. La pince pneumatique de ce labo annonce ${PN.F6} N et une « masse de pièce recommandée » de ${fr(PN.mrec, 2)} kg : son catalogue précise que cela suppose μ = ${fr(PN.mu0, 1)} (acier sur acier, un peu gras), S = ${PN.S} et la seule pesanteur. Avec des patins en caoutchouc (μ ≈ 0,5 et plus), la même pince tient bien davantage.</p>
      <p>Autre façon de le dire, chez un autre fabricant : prendre une force de serrage de 10 à 20 fois le poids de la pièce.</p>
      <h4>Pneumatique</h4><p>F = pression × surface du piston × rapport du coin × rendement : elle est proportionnelle à la pression (${frInt(PN.F6)} N à ${PN.p0} bar, entre ${fr(PN.pmin, 1)} et ${PN.pmax} bar). Elle baisse quand les doigts s’allongent, car le guidage des mors travaille en porte-à-faux : ici ${frInt(K.der * 100)} % avec des doigts de ${S.l} mm. Fermeture en ${frInt(PN.tf * 1000)} ms.</p>
      <h4>Électrique</h4><p>Un moteur et une vis : la force se règle par le courant (${PN.Fe[0]} à ${PN.Fe[1]} N par doigt), la position des doigts se lit sur le codeur, et la montée du courant au contact signale la prise. Le manuel écrit la même loi : poids tenu = 2 · F · μ / S. Son exemple : μ = ${fr(PN.ex[0], 1)}, S = ${fr(PN.ex[1], 1)}, F = ${PN.ex[2]} N, soit ${fr(2 * PN.ex[2] * PN.ex[0] / PN.ex[1], 1)} N : une pièce de ${fr(2 * PN.ex[2] * PN.ex[0] / PN.ex[1] / 9.81, 1)} kg.</p>
      <h4>Par forme</h4><p>L’effort passe par un obstacle (épaulement, mors en V) : vers le bas, la limite devient la résistance des doigts, pas le frottement. Vers le haut, il ne reste que la pesanteur et le frottement : a ≤ g + μ·F / m${K.forme ? ' = <b>' + fr(K.amax, 1) + ' m/s²</b>' : ''}, sauf si les mors enveloppent la pièce des deux côtés. C’est la prise à préférer dès que la pièce le permet.</p>
      <p class="pm-note">Pneumatique : Schunk PGN-plus-P 64-1 (${PN.F6} N, ${PN.c} mm par mors, doigts de ${PN.lmax} mm au plus). Électrique : Robotiq 2F-85 (course de ${PN.ce} mm, ${PN.ve[0]} à ${PN.ve[1]} mm/s, ${PN.me} kg au plus ; ses vrais doigts sont à biellettes, pas à glissières comme ici). La perte de force avec la longueur des doigts, le ressort de maintien et la chute de la force à la coupure d’air sont des ordres de grandeur, pas la fiche d’une référence précise.</p>`,
    robot: (S, K, c) => `<p>C’est l’outil des ateliers de prise et de dépose${c.robot ? ' de ' + c.robot.replace(/^le /, 'ce ') : ''}. Dans le programme, « fermer la pince » est une sortie de la baie ; le robot attend ensuite le signal « pièce tenue » avant de repartir.</p>
      <h4>Ce que cela impose à la trajectoire</h4><p>L’accélération du robot fait partie du calcul de la pince. Une pièce de ${fr(S.m, 2).replace(/0$/, '')} kg tenue par frottement avec cette pince supporte ${K.forme ? 'ici ' + fr(K.amax, 1) + ' m/s² avant de se soulever de l’épaulement' : K.amaxS > 0 ? fr(K.amaxS, 1) + ' m/s² avec la sécurité de 2' : 'moins que son propre poids avec la sécurité de 2'}. Un arrêt d’urgence freine bien plus fort qu’un mouvement normal : c’est lui qui dimensionne.</p>
      <h4>Coupure d’énergie</h4><p>Une pince pneumatique sans ressort lâche la pièce quand l’air manque. Pour une pièce lourde ou dangereuse, on prend une version à ressort de maintien, ou une prise par forme. Une pince électrique à vis reste serrée.</p>
      <h4>Pneumatique ou électrique</h4><p>Pneumatique : simple, rapide, puissante pour sa taille, mais tout ou rien et il faut de l’air. Électrique : force et course réglables, retour de position, mais plus lente, plus lourde et plus chère. Les cobots prennent presque toujours l’électrique.</p>
      <h4>Voir aussi</h4><p>Le labo « Ventouse et Venturi » : même question (quelle accélération avant de lâcher ?), autre physique.</p>`,
  },
});

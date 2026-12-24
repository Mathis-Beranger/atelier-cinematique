// ===== Labo : roulement à rouleaux croisés (sortie des réducteurs harmoniques, articulations de cobots) =====
// Un axe vertical (comme l'axe 1 d'un robot) porte un bras horizontal et une charge : moment de basculement M = m·g·L, effort axial F_a = m·g.
// Une seule rangée de rouleaux croisés à 90° reprend les deux. Basculement θ = M / K_m ; déplacement en bout δ = θ·L. Équations : docs/PHYSIQUE.md § 3.8.
// Comparaison : deux roulements à billes écartés de e, de raideur radiale k_r chacun : K = k_r·e² / 2 (elle croît comme le carré de l'écartement).
// Constantes. T : tableau du § 3.8 (catalogue Harmonic Drive, roulement de sortie des unités), par taille : [Ø primitif mm, C kN, C0 kN, moment admissible N·m,
// raideur en basculement N·m/rad]. Formules relues dans le catalogue THK des roulements à rouleaux croisés (PHYSIQUE.md § 3.8 et § 9.2) :
//   charge équivalente dynamique P = X·(F_r + 2M/dp) + Y·F_a, X = 1 et Y = 0,45 si F_a / (F_r + 2M/dp) ≤ 1,5, sinon 0,67 et 0,67 [THK-C] p. A18-9 ;
//   charge équivalente statique P0 = F_r + 2M/dp + 0,44·F_a, sécurité f_s = C0/P0 [THK-C] p. A18-10 ; durée L = (C/P)^(10/3) millions de tours [THK-C] p. A18-8 ;
//   fs, fsc : sécurité statique minimale en service normal (1 à 2 : on garde 1,5) et avec chocs (2 à 3 : on garde 2,5) [THK-C] p. A18-10 ;
//   rap : un roulement à rouleaux croisés est 3 à 4 fois plus raide qu'une paire de roulements à billes à contact oblique de même encombrement [THK-C] p. A18-3 ;
//   Td : couple de démarrage d'un roulement de ce diamètre (THK RU42, Ø primitif 41,5 mm), 0,1 à 0,5 N·m [THK-C] p. A18-17.
// kr : raideur radiale d'un petit roulement à billes : ORDRE DE GRANDEUR (20 à 100 N/µm), pas une valeur de catalogue (introuvable au § 9.2).
// N : nombre de rouleaux du modèle ; gx : grossissement du basculement à l'écran ; s, g : côté du rouleau et jeu du dessin (Ø primitif = 1).
const XR = { T: { 14: [35, 4.74, 6.07, 41, 4.38e4], 17: [42.5, 5.29, 7.55, 64, 7.75e4], 20: [50, 5.78, 9.00, 91, 12.8e4], 25: [62, 9.60, 15.1, 156, 24.2e4], 32: [80, 15.0, 25.0, 313, 53.9e4], 40: [96, 21.3, 36.5, 450, 91.0e4] },
  kr: 5e7, fs: 1.5, fsc: 2.5, rap: [3, 4], Td: [0.1, 0.5], N: 28, gx: 300, s: 0.115, g: 0.012 };
// Profils (rayon, hauteur) en Ø primitif = 1 : bague intérieure (une pièce, gorge en V vers l'extérieur), demi-bague extérieure du haut (celle du bas : miroir)
const xrProf = () => { const hd = XR.s / Math.SQRT2 + 0.004, g = XR.g, t = hd - g;
  return { hd, t, int: [[0.3, -0.14], [0.5 - g, -0.14], [0.5 - g, -t], [0.5 - hd, 0], [0.5 - g, t], [0.5 - g, 0.14], [0.3, 0.14]], ext: [[0.5 + g, t], [0.5 + g, 0.14], [0.72, 0.14], [0.72, 0.003], [0.5 + hd, 0.003]] }; };
const XR_PROF = xrProf();
physMake('croise', {
  nav: 'Roulement à rouleaux croisés', t: 'Comment un seul roulement tient tout un bras', s: 'Rouleaux croisés à 90° · moment de basculement · raideur',
  but: 'Clique <b>Deux roulements à billes serrés</b> : le bras penche presque 8 fois plus. Un seul roulement à rouleaux croisés tient mieux que ces deux-là.',
  btn: 'Les rouleaux croisés un sur deux, le bras qui bascule sous la charge, le déplacement en bout, la comparaison avec deux roulements à billes',
  keys: ['rouleaux_croises'], slow: 1, slows: [1, 5, 20],
  init: () => ({ ta: '17', mont: 'x', m: 3, L: 0.3, e: 40, n: 10, th: 0 }),
  sliders: [
    { k: 'm', t: 'Charge au bout du bras <b>m</b>', min: 0, max: 20, step: 0.5, f: v => fr(v, 1) + ' kg' },
    { k: 'L', t: 'Porte-à-faux <b>L</b>', min: 0.05, max: 0.8, step: 0.01, f: v => fr(v, 2) + ' m' },
    { k: 'e', t: 'Écartement des deux roulements à billes <b>e</b>', min: 10, max: 100, step: 1, f: v => v + ' mm' },
    { k: 'n', t: 'Vitesse de l’axe', min: 0, max: 60, step: 1, f: v => v + ' tr/min' },
  ],
  modes: [{ k: 'ta', t: 'Taille', o: Object.keys(XR.T).map(k => [k, k]) }, { k: 'mont', t: 'Montage', o: [['x', 'Rouleaux croisés'], ['b', 'Deux roulements à billes']] }],
  tog: [['noms', 'Noms'], ['ct', 'Lignes de contact']],
  pre: [['3 kg à 0,3 m', { ta: '17', mont: 'x', m: 3, L: 0.3 }], ['Bras tendu, charge lourde', { ta: '17', mont: 'x', m: 10, L: 0.6 }], ['Au-delà du moment admissible', { ta: '14', mont: 'x', m: 12, L: 0.5 }],
    ['Plus gros : taille 32', { ta: '32', mont: 'x', m: 10, L: 0.6 }], ['Deux roulements à billes serrés', { ta: '17', mont: 'b', m: 3, L: 0.3, e: 20 }], ['Les mêmes, écartés', { ta: '17', mont: 'b', m: 3, L: 0.3, e: 80 }]],
  leg: [[LB.out, 'bague intérieure, bride et bras (tournent)'], [LB.fix, 'bague extérieure (fixe)'], [LB.f, 'rouleau ou contact chargé'], [LB.bad, 'poids']],
  step(S, dt) { S.th += S.n * Math.PI / 30 * dt; },
  calc(S) {
    const [dp, C, C0, Ma, Km] = XR.T[S.ta], M = S.m * 9.81 * S.L, Fa = S.m * 9.81, Fm = 2 * M / (dp / 1000), P = Fa <= 1.5 * Fm ? Fm + 0.45 * Fa : 0.67 * (Fm + Fa), P0 = Fm + 0.44 * Fa;
    const Kb = XR.kr * (S.e / 1000) ** 2 / 2, bil = S.mont === 'b', K = bil ? Kb : Km, th = M / K, L10 = P > 1 ? (C * 1000 / P) ** (10 / 3) : Infinity;
    return { dp, C, C0, Ma, Km, Kb, K, bil, M, Fa, P, P0, th, d: th * S.L, L10, hrs: S.n ? L10 * 1e6 / (60 * S.n) : Infinity, fs: P0 > 1 ? C0 * 1000 / P0 : Infinity, eq: Math.sqrt(2 * Km / XR.kr) * 1000, Fb: M / (S.e / 1000) };
  },
  scene(x, w, h, S, K, C) {
    const [st, ed, dk] = lbSteel(C), ink = C.encre, en = S.e / K.dp, bil = K.bil, zo = !bil && h > w * 0.95, hm = zo ? h * 0.47 : h, u0 = Math.min(w * 0.33, (hm - 150) / (bil ? Math.max(1.3, en + 1.0) : 1.3)), cx0 = Math.max(0.88 * u0 + 12, w * 0.3), cy0 = hm * 0.56 + (bil ? 0 : 0.14 * u0);
    const a = clamp(K.th * XR.gx, 0, 0.09), P = XR_PROF, zf = bil ? en / 2 + 0.2 : 0.14;
    const draw = (u, cx, cy, xe) => {
    const poly = (Q, sx, col, sz = 1) => { x.beginPath(); Q.forEach(([r, z], i) => i ? x.lineTo(sx * r * u, -sz * z * u) : x.moveTo(sx * r * u, -sz * z * u)); x.closePath(); x.fillStyle = col; x.fill(); x.strokeStyle = ed; x.lineWidth = 1; x.stroke(); };
    const rect = (r0, z0, r1, z1, col) => { x.fillStyle = col; x.strokeStyle = ed; x.lineWidth = 1; x.beginPath(); x.rect(r0 * u, -z1 * u, (r1 - r0) * u, (z1 - z0) * u); x.fill(); x.stroke(); };
    const bleu = C.dark ? '#2F7FCB' : '#4C92D6', fixe = C.dark ? '#59606A' : '#AEB6BF';
    x.save(); x.translate(cx, cy);
    // Axe du roulement, position du bras sans charge (pointillé)
    x.strokeStyle = C.mute; x.setLineDash([8, 4, 2, 4]); x.lineWidth = 1; physSeg(x, 0, -(zf + 0.5) * u, 0, (zf + 0.42) * u);
    x.setLineDash([5, 4]); physSeg(x, 0.3 * u, -(zf + 0.14) * u, xe, -(zf + 0.14) * u); x.setLineDash([]);
    // Partie fixe : socle, puis bague extérieure en deux moitiés (ou fourreau et bagues extérieures des deux roulements à billes)
    if (!bil) { rect(-0.86, -0.4, 0.86, -0.3, fixe); [1, -1].forEach(sx => { poly([[0.56, -0.3], [0.8, -0.3], [0.8, -0.14], [0.56, -0.14]], sx, fixe); poly(P.ext, sx, st); poly(P.ext, sx, C.dark ? '#727A84' : '#C7CDD4', -1); }); }
    else { rect(-0.7, -en / 2 - 0.3, 0.7, -en / 2 - 0.2, fixe); [1, -1].forEach(sx => { poly([[0.34, -en / 2 - 0.2], [0.52, -en / 2 - 0.2], [0.52, en / 2 + 0.1], [0.34, en / 2 + 0.1]], sx, fixe);
      [1, -1].forEach(sz => { poly([[0.27, sz * en / 2 - 0.06], [0.34, sz * en / 2 - 0.06], [0.34, sz * en / 2 + 0.06], [0.27, sz * en / 2 + 0.06]], sx, st); physDisc(x, sx * 0.23 * u, -sz * en / 2 * u, 0.042 * u, C.dark ? '#AEB5BD' : '#E3E6EA'); x.stroke(); }); }); }
    // Rouleaux : ils défilent dans le plan de coupe, un sur deux croisé. Celui dont la ligne de contact s'oppose au basculement est chargé.
    if (!bil) { const ph = S.th / 2 * XR.N / (2 * Math.PI), f = ((ph % 1) + 1) % 1, A = ((Math.floor(ph) % 2) + 2) % 2 === 0, t = (f - 0.5) / 0.43, cw = Math.abs(t) < 1 ? Math.sqrt(1 - t * t) : 0, s = XR.s * u;
      x.save(); x.rotate(a / 2);
      [1, -1].forEach(sx => { x.save(); x.translate(sx * 0.5 * u, 0); x.scale(sx, 1); const porte = (sx > 0) === A && K.M > 0.05;
        if (cw > 0.05) { x.save(); x.rotate(A ? -Math.PI / 4 : Math.PI / 4); x.fillStyle = C.dark ? '#AEB5BD' : '#E3E6EA'; x.strokeStyle = dk; x.lineWidth = 1; x.beginPath(); x.rect(-s / 2, -s * cw / 2, s, s * cw); x.fill(); x.stroke();
          x.setLineDash([6, 3, 1, 3]); physSeg(x, -s * 0.75, 0, s * 0.75, 0); x.setLineDash([]);
          if (S.show.ct && porte) { x.strokeStyle = LB.f; x.lineWidth = 3.5; physSeg(x, 0, -s * 0.72, 0, s * 0.72); } x.restore(); }
        if (S.show.ct && !(porte && cw > 0.05) && K.M > 0.05) { x.save(); x.rotate(sx > 0 ? -Math.PI / 4 : Math.PI / 4); x.strokeStyle = LB.f; x.globalAlpha = 0.5; x.lineWidth = 2; x.setLineDash([4, 4]); physSeg(x, 0, -s * 0.72, 0, s * 0.72); x.restore(); }
        x.restore(); });
      x.restore(); }
    // Partie mobile, basculée de θ (grossi) : bague intérieure (ou arbre et bagues intérieures), bride, bras, charge
    x.save(); x.rotate(a);
    if (!bil) { [1, -1].forEach(sx => poly(P.int, sx, bleu)); rect(-0.488, 0.14, 0.488, 0.2, bleu); }
    else { rect(-0.12, -en / 2 - 0.1, 0.12, en / 2 + 0.14, bleu); [1, -1].forEach(sx => [1, -1].forEach(sz => poly([[0.12, sz * en / 2 - 0.06], [0.19, sz * en / 2 - 0.06], [0.19, sz * en / 2 + 0.06], [0.12, sz * en / 2 + 0.06]], sx, st))); rect(-0.45, en / 2 + 0.14, 0.45, en / 2 + 0.2, bleu); }
    x.fillStyle = bleu; x.strokeStyle = ed; x.beginPath(); x.rect(-0.3 * u, -(zf + 0.2) * u, 0.3 * u + xe, 0.12 * u); x.fill(); x.stroke();
    { const bx = xe * 0.62, by = -(zf + 0.14) * u; x.strokeStyle = C.card; x.lineWidth = 7; physSeg(x, bx - 4, by + 0.1 * u, bx + 4, by - 0.1 * u); x.strokeStyle = ed; x.lineWidth = 1; [-4, 4].forEach(o => { physSeg(x, bx - 4 + o, by + 0.1 * u, bx + 4 + o, by - 0.1 * u); }); }
    if (S.m > 0) { const mw = 26 + S.m * 1.6, mh = 18 + S.m * 1.3, my = -(zf + 0.08) * u; x.fillStyle = C.dark ? '#6C7783' : '#8A95A1'; x.strokeStyle = ed; x.beginPath(); x.rect(xe - mw / 2, my, mw, mh); x.fill(); x.stroke(); physTxt(x, fr(S.m, 1) + ' kg', xe, my + mh / 2, '#fff', C, 11.5, 'center', 700);
      physArrow(x, xe, my + mh + 4, xe, my + mh + 14 + S.m * 2.2, LB.bad, 3.5, 10); }
    x.restore();
    // Réactions des deux roulements à billes
    if (bil && K.M > 0.05 && S.show.ct) [1, -1].forEach(sz => { const y = -sz * en / 2 * u, d = 18 + clamp(K.Fb / 30, 0, 46); physArrow(x, -sz * (0.36 * u + d), y, -sz * 0.36 * u, y, LB.ok, 3, 9); });
    x.restore();
    };
    draw(u0, cx0, cy0, w - cx0 - 40); const u = u0, cx = cx0, cy = cy0, xe = w - cx0 - 40;
    // Cotes et lectures
    const yl = cy - (zf + 0.34) * u - 6; x.strokeStyle = C.mute; x.lineWidth = 1; x.beginPath(); x.moveTo(cx, yl); x.lineTo(cx + xe, yl); [cx, cx + xe].forEach(q => { x.moveTo(q, yl - 5); x.lineTo(q, yl + 5); }); x.stroke();
    physTxt(x, 'L = ' + fr(S.L, 2) + ' m (bras raccourci sur le dessin)', cx + xe / 2, yl - 10, C.mute, C, 11.5);
    physTxt(x, 'en bout : ' + (K.d * 1e6 < 10 ? fr(K.d * 1e6, 1) : frInt(K.d * 1e6)) + ' µm', w - 14, 20, ink, C, 13.5, 'right', 800);
    physTxt(x, 'basculement ' + fr(K.th / AMIN, 2) + '′ · grossi ' + frInt(XR.gx) + ' fois', w - 14, 39, C.mute, C, 11.5, 'right');
    if (K.M > K.Ma && !bil) physTxt(x, 'MOMENT ADMISSIBLE DÉPASSÉ', w - 14, 57, LB.bad, C, 12, 'right', 800);
    if (S.show.noms) { const T = (s, px, py, al, col) => physTxt(x, s, cx + px * u, cy - py * u, col || C.mute, C, 11, al || 'center');
      if (!bil) { T('bague extérieure en deux moitiés (fixe)', -0.86, -0.5, 'left'); T('bride de sortie', 0, 0.26, 'center', ink); T('Ø ' + fr(K.dp, 1) + ' mm', 0, -0.04, 'center'); }
      else { T('deux roulements à billes', -0.7, -en / 2 - 0.4, 'left'); T('e = ' + S.e + ' mm', 0.62, 0, 'left', ink); T(frInt(K.Fb) + ' N sur chacun', -0.3, en / 2 + 0.2, 'right', LB.ok); } }
    if (zo) {   // zoom sur la section de droite : la gorge en V, le rouleau, son axe, sa ligne de contact
      const zy = hm + 24, zh = h - zy - 8, uz = Math.min((w - 24) / 0.66, zh / 0.46), zx = w / 2 - 0.5 * uz, zc = zy + zh / 2;
      physTxt(x, 'Zoom sur la section de droite : les rouleaux défilent dans le plan de coupe', 16, zy - 11, C.mute, C, 11.5, 'left', 700);
      x.save(); x.beginPath(); physRRect(x, 12, zy, w - 24, zh, 12); x.fillStyle = C.dark ? '#22262B' : '#F6F7F9'; x.fill(); x.strokeStyle = C.line; x.lineWidth = 1; x.stroke(); x.clip();
      draw(uz, zx, zc, 4 * w); x.restore();
      if (S.show.noms) { const Z = (s, r, z, al, col) => physTxt(x, s, zx + r * uz, zc - z * uz, col || C.mute, C, 11.5, al || 'center', 600);
        Z('bague extérieure : moitié du haut', 0.645, 0.105, 'center', ink); Z('moitié du bas', 0.645, -0.105, 'center', ink); Z('bague intérieure', 0.385, -0.1, 'center', '#fff'); Z('bride de sortie', 0.385, 0.17, 'center', '#fff');
        physTxt(x, 'trait mixte : axe du rouleau', 24, zy + zh - 32, ink, C, 11.5, 'left', 600); if (S.show.ct) physTxt(x, 'trait jaune : la direction dans laquelle il porte', 24, zy + zh - 15, C.dark ? LB.f : '#9A7400', C, 11.5, 'left', 600); }
    }
  },
  graphs(S, K) {
    const g = 9.81, Mx = [50, 100, 200, 400, 600].find(v => v >= 1.25 * K.Ma) || 600, ty = [0.5, 1, 2, 5, 10, 20, 50, 100].find(v => v >= Mx / Math.min(K.Km, K.Kb) / AMIN * 1.05) || 100;
    const dmax = S.m * g * 0.64 / Math.min(K.Km, K.Kb) * 1e6, dy = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find(v => v >= dmax * 1.05) || 10000, ky = [10, 20, 40, 80, 160].find(v => v >= Math.max(K.Km / 1e4 * 1.25, 25)) || 160;
    return [
      { t: 'Basculement selon le moment', u: 'min d’angle', y0: 0, y1: ty, x0: 0, x1: Mx, xu: 'N·m', cur: Math.min(K.M, Mx), s: [{ c: LB.in, n: 'deux roulements à billes', thin: K.bil ? false : true, lw: K.bil ? 3 : 0, f: M => M / K.Kb / AMIN }, { c: LB.out, n: 'rouleaux croisés', thin: K.bil, lw: K.bil ? 0 : 3, f: M => M / K.Km / AMIN }],
        marks: [{ x: K.Ma, y: K.Ma / K.Km / AMIN, c: LB.bad, r: 4 }] },
      { t: 'Déplacement en bout selon le porte-à-faux', u: 'µm', y0: 0, y1: dy, x0: 0, x1: 0.8, xu: 'm', cur: S.L, s: [{ c: LB.in, n: 'deux roulements à billes', thin: !K.bil, lw: K.bil ? 3 : 0, f: L => S.m * g * L * L / K.Kb * 1e6 }, { c: LB.out, n: 'rouleaux croisés', thin: K.bil, lw: K.bil ? 0 : 3, f: L => S.m * g * L * L / K.Km * 1e6 }] },
      { t: 'Raideur en basculement selon l’écartement', u: '10⁴ N·m/rad', y0: 0, y1: ky, x0: 0, x1: 100, xu: 'mm', cur: S.e, s: [{ c: LB.in, n: 'à billes : k·e² / 2', lw: 3, f: e => XR.kr * (e / 1000) ** 2 / 2e4 }, { c: LB.out, n: 'croisés, taille ' + S.ta, lw: 2, dot: false, f: () => K.Km / 1e4 }] },
    ];
  },
  vals: (S, K) => [['Moment de basculement M = m·g·L', fr(K.M, 1) + ' N·m', !K.bil && K.M > K.Ma], ['Raideur en basculement', fr(K.K / 1e4, 1) + ' × 10⁴ N·m/rad'], ['Basculement θ = M / K', fr(K.th / AMIN, 2) + ' min d’angle'],
    ['Déplacement en bout de bras', (K.d * 1e6 < 10 ? fr(K.d * 1e6, 1) : frInt(K.d * 1e6)) + ' µm'],
    ...(K.bil ? [['Effort radial sur chaque roulement', frInt(K.Fb) + ' N'], ['Écartement qui égale la taille ' + S.ta, frInt(K.eq) + ' mm']]
      : [['Sécurité statique C₀ / P₀', isFinite(K.fs) ? fr(Math.min(K.fs, 999), 1) : '—', K.fs < XR.fs], ['Durée de vie L10', !isFinite(K.L10) ? '—' : K.L10 > 1e4 ? '> 10 milliards de tours' : frInt(K.L10) + ' M tours' + (isFinite(K.hrs) ? ' · ' + (K.hrs > 1e6 ? '> 1 000 000' : frInt(K.hrs)) + ' h' : '')]])],
  notes: (S, K) => (!K.bil && K.M > K.Ma ? `<p class="pm-warn">Moment admissible de la taille ${S.ta} : ${K.Ma} N·m. Au-delà, les rouleaux marquent les pistes. Il faut une taille au-dessus, ou rapprocher la charge.</p>` : '')
    + (!K.bil && K.fs < XR.fs && K.M <= K.Ma ? `<p class="pm-warn">Sécurité statique inférieure à ${fr(XR.fs, 1)} : au moindre choc, les pistes se marquent.</p>` : '')
    + (!K.bil && K.fs >= XR.fs && K.fs < XR.fsc && K.M <= K.Ma ? `<p class="pm-note">Sécurité statique de ${fr(K.fs, 1)} : assez en service calme (1 à 2), trop peu s’il y a des chocs (2 à 3 conseillés).</p>` : '')
    + (K.bil ? `<p class="pm-note">Pour égaler le roulement à rouleaux croisés de taille ${S.ta} (${fr(K.Km / 1e4, 1)} × 10⁴ N·m/rad), il faudrait écarter les deux roulements à billes de ${frInt(K.eq)} mm : l’articulation serait bien plus longue.</p>` : ''),
  text: {
    voir: (S, K) => `${K.bil ? '' : '<p><b>Modèle 3D</b> : un quart de la bague extérieure est ouvert. Les rouleaux posés sur la bague intérieure sont croisés un sur deux. Les <b>dorés</b> portent : le bras fait descendre la bague de son côté, un rouleau sur deux la retient ; en face, elle remonte, et ce sont les autres.</p>'}<p><b>Schéma</b> : une coupe par l’axe (vertical) d’une articulation. Le bras part à droite, avec sa charge au bout : il fait levier et veut faire <b>basculer</b> la bride.</p>
      ${K.bil ? `<ul><li>Montage classique : <b>deux roulements à billes</b> sur un arbre, écartés de e. Le moment est repris par deux efforts opposés (flèches vertes) : M / e sur chacun.</li>
      <li>Rapproche-les : les efforts montent et la bride bascule beaucoup plus. La raideur varie comme le <b>carré</b> de l’écartement (graphe du bas).</li></ul>`
      : `<ul><li>Entre les deux bagues, des <b>rouleaux</b> logés dans une gorge en V. Leur axe est penché à 45°, et <b>un rouleau sur deux est croisé</b> : regarde-les défiler dans la coupe quand l’axe tourne.</li>
      <li>Un rouleau ne porte que perpendiculairement à son axe (trait jaune). Une moitié des rouleaux retient la bride vers le bas, l’autre vers le haut : à eux tous, ils tiennent dans toutes les directions.</li>
      <li>La bague extérieure est en deux moitiés : c’est ce qui permet de monter les rouleaux.</li></ul>`}
      <p>Le basculement réel est invisible : il est grossi ${frInt(XR.gx)} fois. Le chiffre qui compte est en haut à droite : le déplacement au bout du bras.</p>
      <p><b>Graphes</b> : en haut, le basculement selon le moment (le point rouge est le moment admissible) ; au milieu, le déplacement en bout selon la longueur du bras : il croît comme L² ; en bas, la raideur de deux roulements à billes selon leur écartement, comparée à celle du roulement à rouleaux croisés.</p>`,
    lois: (S, K) => `<h4>Moment et basculement</h4><p>M = m · g · L = ${fr(S.m, 1)} × 9,81 × ${fr(S.L, 2)} = <b>${fr(K.M, 1)} N·m</b>. Basculement θ = M / K<sub>m</sub> = <b>${fr(K.th / AMIN, 2)}′</b> ; en bout de bras δ = θ · L = <b>${K.d * 1e6 < 10 ? fr(K.d * 1e6, 1) : frInt(K.d * 1e6)} µm</b>. Comme M croît avec L, δ croît comme L².</p>
      <h4>Raideur</h4><p>Taille ${S.ta} : Ø primitif ${fr(K.dp, 1)} mm, K<sub>m</sub> = ${fr(K.Km / 1e4, 2)} × 10⁴ N·m/rad, soit ${fr(K.Km * AMIN, 1)} N·m par minute d’angle. Elle croît très vite avec le diamètre : 12 fois plus de la taille 14 à la taille 32.</p>
      <p>Deux roulements à billes de raideur radiale k<sub>r</sub>, écartés de e : K = k<sub>r</sub> · e² / 2 = ${fr(K.Kb / 1e4, 2)} × 10⁴ N·m/rad pour e = ${S.e} mm.</p>
      <h4>Limites</h4><p>Moment admissible : <b>${K.Ma} N·m</b>. Charge équivalente : P = F<sub>r</sub> + 2·M / d<sub>p</sub> + 0,45 · F<sub>a</sub> = ${frInt(K.P)} N (le moment compte comme un effort 2·M / d<sub>p</sub> : petit diamètre, gros effort).</p>
      <p>Sécurité statique f<sub>s</sub> = C₀ / P₀ = ${isFinite(K.fs) ? fr(Math.min(K.fs, 999), 1) : '—'} (C₀ = ${fr(K.C0, 2)} kN, P₀ = F<sub>r</sub> + 2·M / d<sub>p</sub> + 0,44 · F<sub>a</sub>). Le fabricant demande 1 à 2 en service normal, 2 à 3 avec des chocs, et conseille 7 ou plus pour une meilleure durée de vie. Durée de vie L10 = (C / P)<sup>10/3</sup> millions de tours (C = ${fr(K.C, 2)} kN) : doubler la charge la divise par 10.</p>
      <p class="pm-note">Diamètres, charges, moments et raideurs : catalogue Harmonic Drive (roulement de sortie des unités). Charge équivalente, durée de vie et sécurités : catalogue THK des roulements à rouleaux croisés. La raideur radiale des roulements à billes (${XR.kr / 1e6} N/µm) reste un ordre de grandeur, pas la fiche d’une référence précise ; THK annonce seulement qu’à encombrement égal un roulement à rouleaux croisés est ${XR.rap[0]} à ${XR.rap[1]} fois plus raide qu’une paire de roulements à billes à contact oblique.</p>`,
    robot: (S, K, c) => `<p>C’est le palier de sortie des réducteurs harmoniques en unité complète, et celui des articulations de cobots : sa bague intérieure <b>est</b> la bride sur laquelle on visse le bras suivant.${c.axe ? ' Dans ' + c.robot + ', il est sur l’axe ' + c.axe + '.' : ''}</p>
      <h4>Pourquoi un seul roulement</h4><p>Deux roulements écartés tiennent aussi bien, mais ils allongent l’articulation de plusieurs centimètres. Un robot en empile six : chaque centimètre gagné rapproche les masses des axes et allège tout le bras.</p>
      <h4>Ce qu’il coûte</h4><p>Il est monté avec une précharge (aucun jeu), donc il frotte plus qu’un roulement à billes : ${fr(XR.Td[0], 1)} à ${fr(XR.Td[1], 1)} N·m pour le décoller, sur un roulement de 42 mm de diamètre primitif. Il est sensible à la planéité des faces sur lesquelles on le visse. Et sa raideur est bornée par son diamètre.</p>
      <h4>Dans la précision du robot</h4><p>Ce basculement s’ajoute à la torsion du réducteur, mais dans une autre direction : la torsion déplace l’outil le long de sa trajectoire, le basculement le fait sortir du plan. Aucun codeur ne le voit. Ici : ${K.d * 1e6 < 10 ? fr(K.d * 1e6, 1) : frInt(K.d * 1e6)} µm, à comparer à une répétabilité de ± 10 à 20 µm.</p>
      <h4>Choisir la taille</h4><p>On calcule le moment dans le pire cas (bras tendu, charge maximale, arrêt d’urgence), on vérifie le moment admissible et la sécurité statique, puis la durée de vie sur le cycle moyen.</p>`,
  },
});

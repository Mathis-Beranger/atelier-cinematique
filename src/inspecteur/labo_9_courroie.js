// ===== Labo : courroie crantée (axes 3 et 4 du SCARA, poignet du 6 axes) =====
// Deux poulies et une courroie synchrone au pas de 3 mm : le rapport Z2 / Z1 est exact, mais la courroie est un ressort. Équations : docs/PHYSIQUE.md § 3.7.
//   effort utile T_e = 2·C / d1 ; brins à T0 ± T_e / 2 tant que le brin mou reste tendu ; à T_e = 2·T0 il tombe à zéro et la courroie saute une dent ;
//   raideur d'un brin k = E·A / L ; les deux brins travaillent ensemble (2k) tant que le brin mou est tendu, puis un seul (k) : la courbe d'écart se casse ;
//   fréquence du brin pincé f = (1 / 2L)·√(T / m) : c'est ainsi qu'on mesure la tension de pose.
// Constantes. p, Z1, C0, b : géométrie du modèle (pas de 3 mm, 20 dents, entraxe voisin de 80 mm ajusté pour un nombre entier de dents, largeur 9 mm).
// Valeurs de catalogue (PHYSIQUE.md § 3.7 et § 9.1), courroie Gates PowerGrip GT3 au pas de 3 mm (3MGT), âme en fibre de verre, largeur 9 mm :
//   EA   raideur de l'âme, 39,6 N pour 0,1 % d'allongement, soit 39 600 N [GATES-L] tableau 6 ;
//   ml   masse par mètre, 2,8 g/m par mm de largeur, soit 25,2 g/m [GATES-S] p. 10-11 ;
//   Tadm tension de travail admissible, 338 à 396 N selon la poulie (16 à 45 dents) : on garde 338 N [GATES-L] tableau 6 ; Trup : rupture, 1 535 N ;
//   Tst  tension statique de pose par brin, cas général, 107 N [GATES-L] tableau 8 ; Tmin : minimum, 16 N [GATES-L] tableau 7 ; Zmin : dents en prise, 6 au moins.
// ORDRES DE GRANDEUR, pas des valeurs de catalogue : Fr (charge radiale admise par l'arbre d'un servomoteur de 400 W), J (inertie menée).
// tau : amortissement du brin pincé (affichage) ; Tp : délai entre deux sauts de dent (affichage).
const CR = { p: 3, Z1: 20, C0: 80, b: 9, EA: 39600, ml: 0.0252, Tadm: 338, Trup: 1535, Tst: 107, Tmin: 16, Zmin: 6, Fr: 245, J: 1e-4, tau: 0.03, Tp: 0.6 };
// Géométrie : rayons primitifs, angle des brins, longueur d'un brin Ls, longueur L (n dents), raideur d'un brin k (N/m). Tout en mm.
function crGeo(Z2) {
  if (crGeo.z === Z2) return crGeo.g;
  const r1 = CR.p * CR.Z1 / (2 * Math.PI), r2 = CR.p * Z2 / (2 * Math.PI); let C = CR.C0, al, Ls, L, n;
  for (let i = 0; i < 5; i++) { al = Math.asin((r2 - r1) / C); Ls = C * Math.cos(al); L = 2 * Ls + r1 * (Math.PI - 2 * al) + r2 * (Math.PI + 2 * al); if (!i) n = Math.round(L / CR.p); if (i < 4) C += (n * CR.p - L) / 2; }
  crGeo.z = Z2; return (crGeo.g = { r1, r2, C, al, Ls, L, n, k: CR.EA / (Ls / 1000) });
}
// Point de la ligne primitive à l'abscisse s (mm), dans le sens de marche : brin du haut (zone 1), petite poulie (2), brin du bas (3), grande poulie (4).
// o = [x, y, angle de la tangente, zone, fraction du brin] ; poulies centrées en (∓C/2, 0).
function crPos(g, s, o) {
  const c = g.C / 2, a = g.al, sa = Math.sin(a), ca = Math.cos(a), a1 = g.r1 * (Math.PI - 2 * a); s = ((s % g.L) + g.L) % g.L;
  if (s < g.Ls) { const f = s / g.Ls; o[0] = lerp(c - g.r2 * sa, -c - g.r1 * sa, f); o[1] = lerp(g.r2 * ca, g.r1 * ca, f); o[2] = Math.PI + a; o[3] = 1; o[4] = f; return o; }
  s -= g.Ls; if (s < a1) { const ph = Math.PI / 2 + a + s / g.r1; o[0] = -c + g.r1 * Math.cos(ph); o[1] = g.r1 * Math.sin(ph); o[2] = ph + Math.PI / 2; o[3] = 2; o[4] = 0; return o; }
  s -= a1; if (s < g.Ls) { const f = s / g.Ls; o[0] = lerp(-c - g.r1 * sa, c - g.r2 * sa, f); o[1] = lerp(-g.r1 * ca, -g.r2 * ca, f); o[2] = -a; o[3] = 3; o[4] = f; return o; }
  s -= g.Ls; const ph = -Math.PI / 2 - a + s / g.r2; o[0] = c + g.r2 * Math.cos(ph); o[1] = g.r2 * Math.sin(ph); o[2] = ph + Math.PI / 2; o[3] = 4; o[4] = 0; return o;
}
// Flèche d'un brin vers l'extérieur (mm) : le brin mou flotte quand sa tension est nulle ; le brin du haut vibre quand on le pince
function crBow(S, K, z, f) {
  let d = 0; const up = z === 1;
  if (K.slack && (up ? K.Te < 0 : K.Te > 0)) d += (1.7 + 0.5 * Math.sin(9 * S.tr + 5 * f)) * Math.sin(Math.PI * f);
  if (up && S.tpk >= 0) d += 1.5 * Math.exp(-S.tpk / CR.tau) * Math.sin(2 * Math.PI * K.fh * S.tpk) * Math.sin(Math.PI * f);
  return d;
}
// Tensions et écart d'angle de la poulie menée (rad) pour un couple moteur C (N·m)
function crLoad(g, C, T0) {
  const Te = C * 1000 / g.r1, a = Math.abs(Te), slack = a >= 2 * T0;
  return { Te, slack, Tt: slack ? a : T0 + a / 2, Tm: slack ? 0 : T0 - a / 2, dth: -Math.sign(Te) * (slack ? a - T0 : a / 2) / g.k / (g.r2 / 1000) };
}
physMake('courroie', {
  nav: 'Courroie crantée', t: 'Comment une courroie crantée transmet', s: 'Rapport exact · tension de pose · saut de dent · souplesse',
  but: 'Clique <b>Trop lâche : elle saute</b> : le brin mou (violet) n’a plus de tension, la courroie saute des dents et la poulie menée se décale.',
  btn: 'Le rapport exact des dents, les deux brins qui se partagent l’effort, la tension de pose qu’on mesure en pinçant, la dent qui saute si elle manque',
  keys: ['courroie', 'poulie_crantee', 'lr_poulie_j3', 'r3_courroie', 'r3_poulie'], slow: 20, slows: [1, 5, 20, 100],
  init: () => ({ n: 600, Cm: 0.3, T0: 40, Z2: 40, th: 0, tr: 0, tpk: -1, saut: 0, sj: 0, tj: 0 }),
  sliders: [
    { k: 'n', t: 'Vitesse du moteur <b>n</b>', min: -3000, max: 3000, step: 50, f: v => frInt(v) + ' tr/min' },
    { k: 'Cm', t: 'Couple du moteur <b>C</b>', min: -1.5, max: 1.5, step: 0.05, f: v => fr(v, 2) + ' N·m' },
    { k: 'T0', t: 'Tension de pose <b>T₀</b>', min: 5, max: 150, step: 1, f: v => v + ' N' },
    { k: 'Z2', t: 'Dents de la poulie menée', min: 20, max: 60, step: 2, f: v => v + ' dents' },
  ],
  acts: [['Pincer le brin', S => { S.tpk = 0; }], ['Recaler l’axe', S => { S.saut = 0; }]],
  tog: [['noms', 'Noms'], ['x20', 'Écart grossi × 20'], ['f', 'Tensions']],
  pre: [['Bien tendue', { n: 600, Cm: 0.3, T0: 40, Z2: 40 }], ['Tension du catalogue', { n: 600, Cm: 1.25, T0: 107, Z2: 40 }], ['Trop lâche : elle saute', { n: 300, Cm: 0.6, T0: 22, Z2: 40 }], ['Trop tendue', { n: 600, Cm: 0.3, T0: 140, Z2: 40 }],
    ['Le couple s’inverse', { n: 600, Cm: -0.5, T0: 40, Z2: 40 }], ['Rapport 1 : 1', { n: 900, Cm: 0.3, T0: 40, Z2: 20 }], ['À l’arrêt : pince le brin', { n: 0, Cm: 0, T0: 40, Z2: 40, tpk: 0 }]],
  leg: [[LB.in, 'poulie motrice'], [LB.out, 'poulie menée'], [LB.f, 'brin tendu'], [LB.vio, 'brin mou']],
  reset(S) { S.saut = 0; S.sj = 0; S.tj = 0; if (S.tpk !== 0) S.tpk = -1; },
  step(S, dt, dr) {
    S.th += S.n * Math.PI / 30 * dt; S.tr += dr; if (S.tpk >= 0) { S.tpk += dt; if (S.tpk > 0.5) S.tpk = -1; }
    const Te = S.Cm * 1000 / crGeo(S.Z2).r1;
    if (Math.abs(Te) >= 2 * S.T0) { S.tj += dr; if (S.tj > CR.Tp) { S.tj = 0; S.saut -= Math.sign(Te); } } else S.tj = CR.Tp * 0.6;
    S.sj += (S.saut - S.sj) * Math.min(1, dr * 14);
  },
  calc(S) {
    const g = crGeo(S.Z2), q = crLoad(g, S.Cm, S.T0), Kt = (q.slack ? 1 : 2) * g.k * (g.r2 / 1000) ** 2, fb = T => Math.sqrt(Math.max(T, 0) / CR.ml) / (2 * g.Ls / 1000);
    return Object.assign(q, { g, Kt, fres: Math.sqrt(Kt / CR.J) / (2 * Math.PI), zm: CR.Z1 * (Math.PI - 2 * g.al) / (2 * Math.PI), Th: q.Te >= 0 ? q.Tt : q.Tm, Tb: q.Te >= 0 ? q.Tm : q.Tt, fh: fb(q.Te >= 0 ? q.Tt : q.Tm), f0: fb(S.T0), i: S.Z2 / CR.Z1, Fa: q.Tt + q.Tm });
  },
  scene(x, w, h, S, K, C) {
    const g = K.g, tall = h > w * 0.95, hm = tall ? h * 0.48 : h, u0 = Math.min((w - 30) / (g.C + g.r1 + g.r2 + 22), (hm - 96) / (2 * g.r2 + 26)), ink = C.encre, o = [0, 0, 0, 0, 0];
    const c = g.C / 2, pz = 2 * Math.PI / S.Z2, th2 = S.th * CR.Z1 / S.Z2 + S.sj * pz, gx = S.show.x20 ? 20 : 1;
    const draw = (u, cx, cy, main) => {
    const X = v => cx + v * u, Y = v => cy - v * u;
    const pt = (s, off) => { crPos(g, s, o); const d = off + (o[3] & 1 ? crBow(S, K, o[3], o[4]) : 0), a = o[2] - Math.PI / 2; return [X(o[0] + d * Math.cos(a)), Y(o[1] + d * Math.sin(a))]; };
    // Platine à lumières
    x.fillStyle = C.dark ? '#2A2F36' : '#EEF0F3'; x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); const px = X(-c - g.r1 - 12), py = Y(g.r2 + 9), pw = (g.C + g.r1 + g.r2 + 24) * u, phh = (2 * g.r2 + 18) * u;
    physRRect(x, px, py, pw, phh, 10); x.fill(); x.stroke();
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => { x.beginPath(); x.lineCap = 'round'; x.strokeStyle = C.dark ? '#14171A' : '#C9CED4'; x.lineWidth = 2.6 * u; x.moveTo(X(-c + a * (g.r1 + 4.5) - 2.5), Y(b * (g.r1 + 4.5))); x.lineTo(X(-c + a * (g.r1 + 4.5) + 2.5), Y(b * (g.r1 + 4.5))); x.stroke(); });
    // Courroie : dos, puis dents (elles avancent avec la poulie motrice)
    x.lineCap = 'butt'; x.lineJoin = 'round'; x.strokeStyle = C.dark ? '#6B737D' : '#2B3036'; x.lineWidth = Math.max(2.5, 1.5 * u); x.beginPath(); for (let i = 0; i <= 200; i++) { const q = pt(i * g.L / 200, 0.55); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke();
    x.lineWidth = Math.max(1.6, 1.25 * u); x.beginPath(); for (let i = 0; i < g.n; i++) { const s = g.r1 * S.th + i * CR.p, a = pt(s, 0.1), b = pt(s, -1.15); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); } x.stroke();
    if (S.show.f) [[1, K.Te >= 0], [3, K.Te < 0]].forEach(([z, tendu]) => { const s0 = z === 1 ? 0 : g.Ls + g.r1 * (Math.PI - 2 * g.al); x.strokeStyle = tendu ? LB.f : LB.vio; x.globalAlpha = 0.9; x.lineWidth = 3; x.beginPath();
      for (let i = 0; i <= 30; i++) { const q = pt(s0 + g.Ls * (0.04 + 0.92 * i / 30), 2.4); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke(); x.globalAlpha = 1; });
    // Poulies : motrice (20 dents, flasques), menée (Z2 dents)
    const P = (px0, r, n, a, col) => { lbGear(x, X(px0), cy, (r - 1.55) * u, (r - 0.3) * u, n, a - 0.84 * 2 * Math.PI / n); x.fillStyle = col; x.globalAlpha = 0.92; x.fill(); x.globalAlpha = 1; };
    x.beginPath(); x.arc(X(-c), cy, (g.r1 + 1.6) * u, 0, 2 * Math.PI); x.strokeStyle = LB.in; x.globalAlpha = 0.45; x.lineWidth = 1.5; x.stroke(); x.globalAlpha = 1;
    P(-c, g.r1, CR.Z1, S.th + Math.PI / 2 + g.al - g.Ls / g.r1, LB.in);
    P(c, g.r2, S.Z2, th2 - Math.PI / 2 - g.al - (2 * g.Ls + g.r1 * (Math.PI - 2 * g.al)) / g.r2, LB.out);
    for (let k = 0; k < 6 && g.r2 > 14; k++) { const a = th2 + k * Math.PI / 3; x.beginPath(); x.arc(X(c + g.r2 * 0.56 * Math.cos(a)), Y(g.r2 * 0.56 * Math.sin(a)), g.r2 * 0.17 * u, 0, 2 * Math.PI); x.fillStyle = C.card; x.globalAlpha = 0.55; x.fill(); x.globalAlpha = 1; }
    [[-c, 3.2], [c, 4.4]].forEach(([q, r]) => { physDisc(x, X(q), cy, r * u, C.dark ? '#AEB5BD' : '#CDD2D8'); x.strokeStyle = C.dark ? '#3D434B' : '#59606A'; x.lineWidth = 1; x.stroke(); });
    // Repères : trait blanc de la poulie motrice ; sur la menée, position idéale (pointillé) et position réelle (trait plein)
    const ray = (q, a, r0, r1, col, lw, dash) => { x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash || []); physSeg(x, X(q + r0 * Math.cos(a)), Y(r0 * Math.sin(a)), X(q + r1 * Math.cos(a)), Y(r1 * Math.sin(a))); x.setLineDash([]); };
    ray(-c, S.th, 3.4, g.r1 - 2.2, '#fff', 2.5);
    ray(c, S.th * CR.Z1 / S.Z2, 4.6, g.r2 + 5, ink, 1.5, [5, 4]); ray(c, th2 + K.dth * gx, 4.6, g.r2 - 2.4, '#fff', 3);
    if (S.n) { const s = Math.sign(S.n); lbArc(x, X(-c), cy, (g.r1 + 5) * u, 2.4, 2.4 + s * 1.3, LB.in, 3, 9); lbArc(x, X(c), cy, (g.r2 + 5) * u, -0.5, -0.5 + s * 0.7, LB.out, 3, 9); }
    if (!main) return;
    // Lectures sur le schéma
    const top = Y(g.r2) - 30, bot = Y(-g.r2) + 30, lab = (T, tendu, y) => physTxt(x, (tendu ? 'brin tendu : ' : 'brin mou : ') + frInt(T) + ' N', X(-c * 0.35), y, tendu ? (C.dark ? LB.f : '#9A7400') : LB.vio, C, 13, 'center', 700);
    if (S.show.f) { lab(K.Th, K.Te >= 0, top); lab(K.Tb, K.Te < 0, bot); }
    if (K.slack) physTxt(x, 'LE BRIN MOU EST DÉTENDU : LA COURROIE SAUTE', w / 2, 16, LB.bad, C, 12.5, 'center', 800);
    else if (S.tpk >= 0) physTxt(x, 'brin pincé : il vibre à ' + frInt(K.fh) + ' Hz', w / 2, 16, C.mute, C, 12.5, 'center', 700);
    if (S.saut) physTxt(x, `${Math.abs(S.saut)} dent${Math.abs(S.saut) > 1 ? 's' : ''} sautée${Math.abs(S.saut) > 1 ? 's' : ''} : axe décalé de ${fr(Math.abs(S.saut) * 360 / S.Z2, 1)}°`, w / 2, hm - 14, LB.bad, C, 12.5, 'center', 800);
    else if (gx > 1) physTxt(x, 'écart d’angle grossi 20 fois', w - 16, py + phh + 12, C.mute, C, 11, 'right');
    if (S.show.noms) { physTxt(x, 'motrice · ' + CR.Z1 + ' dents', X(-c), Y(-g.r1) + 26, LB.in, C, 11.5, 'center', 700); physTxt(x, 'menée · ' + S.Z2 + ' dents', X(c) + 6, Y(-g.r2) + 12, LB.out, C, 11.5, 'center', 700);
      physTxt(x, 'lumières : on recule le moteur pour tendre', px + 8, py + phh + 12, C.mute, C, 11, 'left'); }
    };
    draw(u0, w / 2 + (g.r1 - g.r2) / 2 * u0, hm / 2 + 4, true);
    if (tall) {   // zoom sur l'engrènement, en haut de la poulie motrice
      const zy = hm + 22, zh = h - zy - 8, uz = Math.min(w / 34, zh / 20); physTxt(x, 'Zoom sur la poulie motrice : pas de ' + CR.p + ' mm, ' + CR.Z1 + ' dents, Ø primitif ' + fr(2 * g.r1, 1) + ' mm', 16, zy - 10, C.mute, C, 11.5, 'left', 700);
      x.save(); x.beginPath(); physRRect(x, 12, zy, w - 24, zh, 12); x.fillStyle = C.dark ? '#22262B' : '#F6F7F9'; x.fill(); x.strokeStyle = C.line; x.lineWidth = 1; x.stroke(); x.clip();
      draw(uz, w / 2 - (-c - 3) * uz, zy + zh / 2 + g.r1 * 0.55 * uz, false); x.restore();    }
  },
  graphs(S, K, C) {
    const g = K.g, dy = [5, 10, 20, 40, 80, 160].find(v => v > Math.abs(crLoad(g, 1.5, S.T0).dth) / AMIN) || 160;
    return [
      { t: 'Tension des deux brins selon le couple', u: 'N', y0: 0, y1: 400, x0: -1.5, x1: 1.5, xu: 'N·m', cur: S.Cm, s: [{ c: C.dark ? LB.f : '#C99700', n: 'brin tendu', lw: 3, f: v => crLoad(g, v, S.T0).Tt }, { c: LB.vio, n: 'brin mou', lw: 3, f: v => crLoad(g, v, S.T0).Tm }],
        lim: [CR.Tadm], limT: 'tension admissible de la courroie' },
      { t: 'Retard de la poulie menée selon le couple', u: 'min d’angle', y: dy, x0: -1.5, x1: 1.5, xu: 'N·m', cur: S.Cm, s: [{ c: LB.out, n: 'retard (négatif : avance)', lw: 3, f: v => -crLoad(g, v, S.T0).dth / AMIN }] },
      { t: 'Brin du haut pincé : ' + frInt(K.fh) + ' Hz', u: 'mm', y: 1.6, x0: 0, x1: 40, xu: 'ms', cur: clamp(Math.max(S.tpk, 0) * 1000, 0, 40),
        s: [{ c: C.ink, n: 'déplacement du milieu du brin', lw: 2.5, f: t => 1.5 * Math.exp(-t / 1000 / CR.tau) * Math.sin(2 * Math.PI * K.fh * t / 1000) }] },
    ];
  },
  vals: (S, K) => [['Rapport Z₂ / Z₁', `${S.Z2} / ${CR.Z1} = ${fr(K.i, 2)}`], ['Poulie menée', frInt(S.n / K.i) + ' tr/min · ' + fr(S.Cm * K.i, 2) + ' N·m'], ['Effort utile T<sub>e</sub> = 2·C / d₁', frInt(K.Te) + ' N'],
    ['Brin tendu · brin mou', frInt(K.Tt) + ' · ' + frInt(K.Tm) + ' N', K.slack || K.Tt > CR.Tadm], [K.dth > 0 ? 'Avance de la poulie menée' : 'Retard de la poulie menée', fr(Math.abs(K.dth) / AMIN, 1) + ' min d’angle'], ['Effort sur les arbres', frInt(K.Fa) + ' N', K.Fa > CR.Fr],
    ['Fréquence du brin au repos', frInt(K.f0) + ' Hz'], ['Dents sautées', S.saut ? Math.abs(S.saut) + ' (' + fr(Math.abs(S.saut) * 360 / S.Z2, 1) + '°)' : 'aucune', !!S.saut]],
  notes: (S, K) => (K.slack ? `<p class="pm-warn">T<sub>e</sub> = ${frInt(Math.abs(K.Te))} N dépasse 2·T₀ = ${2 * S.T0} N : le brin mou n’a plus de tension, les dents montent sur celles de la poulie et sautent. Le rapport reste exact, mais l’axe est décalé pour toujours : il faut le recaler.</p>` : '')
    + (K.Tt > CR.Tadm ? `<p class="pm-warn">Le brin tendu dépasse la tension de travail admissible du catalogue (${CR.Tadm} N) : l’âme fatigue, les dents se cisaillent.</p>` : '')
    + (!K.slack && S.T0 < CR.Tmin ? `<p class="pm-note">Tension de pose sous le minimum du catalogue (${CR.Tmin} N par brin) : les dents ne restent pas au fond des gorges.</p>` : '')
    + (K.Fa > CR.Fr && !K.slack ? `<p class="pm-warn">Courroie trop tendue : les deux brins tirent ${frInt(K.Fa)} N sur l’arbre du moteur, plus que la charge radiale admise par ses roulements (ordre de grandeur : ${CR.Fr} N).</p>` : '')
    + (!K.slack && Math.abs(K.Te) > 5 && K.Tm < 0.1 * Math.abs(K.Te) ? '<p class="pm-note">Le brin mou est presque détendu. Règle de Gates : garder dans le brin mou 10 à 30 % de l’effort utile.</p>' : ''),
  text: {
    voir: () => `<p>Une petite poulie sur l’arbre du moteur (orange), une grande sur l’axe entraîné (bleu), et une courroie dont les dents s’emboîtent dans celles des poulies.</p>
      <ul><li>Les dents empêchent tout glissement : quand la petite poulie avance d’une dent, la grande aussi. Le rapport est <b>exact</b>.</li>
      <li>Le moteur tire sur un brin (jaune, <b>tendu</b>) et relâche l’autre (violet, <b>mou</b>). Inverse le couple : les rôles s’échangent.</li>
      <li>Le trait blanc de la poulie bleue (en 3D, l’aiguille sombre) est en retard sur le pointillé : la courroie s’est allongée. Coche « Écart grossi » pour le voir.</li></ul>
      <p><b>Baisse la tension de pose</b> ou monte le couple : dès que le brin mou tombe à zéro, il flotte, et la courroie saute une dent. Le trait blanc se décale d’un cran et ne revient pas.</p>
      <p><b>Pince le brin</b> (de préférence à l’arrêt) : il vibre comme une corde de guitare. Plus il est tendu, plus la note est aiguë : c’est ainsi qu’on règle la tension au montage. Graphe du bas.</p>`,
    lois: (S, K) => `<h4>Rapport</h4><p>Diamètre primitif d = p · Z / π : ${fr(2 * K.g.r1, 1)} mm et ${fr(2 * K.g.r2, 1)} mm au pas de ${CR.p} mm. Rapport Z₂ / Z₁ = <b>${fr(K.i, 2)}</b>, sans glissement. La courroie fait ${K.g.n} dents pour un entraxe de ${fr(K.g.C, 1)} mm.</p>
      <h4>Effort utile et tension de pose</h4><p>T<sub>e</sub> = 2 · C / d₁ = <b>${frInt(K.Te)} N</b>. Courroie élastique tendue à T₀ : brin tendu = T₀ + T<sub>e</sub>/2, brin mou = T₀ − T<sub>e</sub>/2. Le brin mou s’annule quand <b>T<sub>e</sub> = 2 · T₀</b> : ici à ${fr(2 * S.T0 * K.g.r1 / 1000, 2)} N·m. Règle de Gates : brin mou = 0,1 à 0,3 · T<sub>e</sub>, soit T₀ = 0,6 à 0,8 · T<sub>e</sub>. Pour cette courroie, le catalogue conseille ${CR.Tst} N par brin dans le cas général, jamais moins de ${CR.Tmin} N, et 1,5 à 2 fois plus pour un axe de positionnement. Une courroie rodée perd 20 à 30 % de sa tension de pose.</p>
      <p>Dents en prise sur la petite poulie : <b>${fr(K.zm, 1)}</b>. Il en faut au moins ${CR.Zmin} ; avec 5, le couple transmissible tombe à 80 %, avec 4 à 60 %.</p>
      <h4>Souplesse</h4><p>Un brin est un ressort : k = E·A / L = ${frInt(K.g.k / 1000)} N/mm pour ${fr(K.g.Ls, 0)} mm. Tant que les deux brins sont tendus, ils travaillent ensemble : retard Δθ = T<sub>e</sub> / (2·k·r₂). Brin mou détendu, il n’en reste qu’un : la courbe du milieu se casse et la pente double.</p>
      <p>Avec l’inertie entraînée (${fr(CR.J * 1e4, 1)} kg·cm²), cela résonne à (1/2π)·√(2·k·r₂² / J) = <b>${frInt(K.fres)} Hz</b>.</p>
      <h4>Mesurer la tension</h4><p>Corde vibrante : f = (1 / 2L) · √(T / m), avec m = ${frInt(CR.ml * 1000)} g/m. À ${S.T0} N : <b>${frInt(K.f0)} Hz</b>. Les tensiomètres de courroie écoutent cette note et affichent des newtons.</p>
      <h4>Ce que le modèle ignore</h4><p>L’effet de polygone (une petite poulie fait onduler la vitesse), le jeu entre dents et gorges, l’hystérésis de l’élastomère, le vieillissement.</p>
      <p class="pm-note">Raideur (${fr(CR.EA / 1000, 1)} kN), masse par mètre, tension admissible (${CR.Tadm} N ; rupture à ${frInt(CR.Trup)} N) et tensions de pose : catalogue Gates, courroie PowerGrip GT3 de 9 mm au pas de 3 mm, âme en fibre de verre. La charge radiale admise par le moteur (${CR.Fr} N) et l’inertie entraînée sont des ordres de grandeur, pas la fiche d’une référence précise. La courroie réelle du SCARA n’est pas publiée.</p>`,
    robot: (S, K, c) => `<p>${c.robot && /SCARA|SR-3/.test(c.robot) ? 'Dans ' + c.robot + ', deux courroies relient les moteurs des axes 3 et 4 aux écrous de la vis cannelée.' : 'Dans un SCARA, deux courroies relient les moteurs des axes 3 et 4 aux écrous de la vis cannelée ; dans le poignet d’un 6 axes, une courroie amène le mouvement du moteur à l’arbre de l’axe 6.'} Le moteur reste ainsi à côté de l’axe, et non au bout.</p>
      <h4>Pourquoi une courroie crantée</h4><p>Elle est légère, silencieuse, sans graisse, et son rapport est exact : le codeur du moteur suffit à connaître l’axe. Une courroie lisse glisserait.</p>
      <h4>Le prix : un ressort de plus</h4><p>Le retard de ${fr(Math.abs(K.dth) / AMIN, 1)}′ s’ajoute à la torsion du réducteur. Le codeur, côté moteur, ne le voit pas. Et la résonance (${frInt(K.fres)} Hz ici) borne les gains de l’asservissement.</p>
      <h4>Saut de dent = perte du calage</h4><p>Après un choc ou avec une courroie détendue, une dent saute : la baie croit toujours connaître la position, mais l’outil est décalé de ${fr(360 / S.Z2, 1)}° sur la poulie. Il faut refaire le calage de l’axe (mastering).</p>
      <h4>Entretien</h4><p>La tension se règle en reculant le moteur sur ses lumières, puis se contrôle à la fréquence. Trop lâche : sauts de dent. Trop tendue : roulements du moteur usés, bruit.</p>`,
  },
});

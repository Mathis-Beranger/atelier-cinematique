// ===== Labo : capteur de couple et détection de collision (articulation de cobot) =====
// Un bras de cobot avance vers une partie du corps. Modèle à deux masses et un ressort de l'ISO/TS 15066 (masse du robot ramenée au point de contact
// m_R = M/2 + charge, masse de la partie du corps m_H, raideur k de la zone), simulé le long de la trajectoire du point de contact.
// Trois estimations du couple extérieur : courant moteur (faussé par l'erreur du modèle de frottement), double codeur (faussé par l'hystérésis du
// réducteur, modèle de Dahl : la torsion, donc l'estimation, est en retard sur le couple), capteur de couple en sortie (propre). Résidu de moment généralisé : ṙ = K_I·(τ̂_ext − r) ; alerte si |r| > seuil.
// Vitesse admissible : v = F_max / √(μ·k). Équations et limites : docs/PHYSIQUE.md § 3.12, § 5.4.
// Constantes (PHYSIQUE.md § 3.12, § 5.4 et § 9.3). Z : zones du corps [nom, force limite quasi statique N, raideur N/mm, masse effective kg, facteur en
// contact transitoire] : forces, raideurs et facteurs de l'ISO/TS 15066 (reprise par [DGUV] tableau A.2) ; masses effectives de la main (0,6 kg) et du dos
// (40 kg), de l'avant-bras (2 kg) et du visage (4,4 kg) : ISO/TS 15066:2016, tableau A.3 (relu le 2026-12-23). Le contact avec le visage, le crâne ou le front
// n'est PAS PERMIS (même annexe, sous le tableau A.1, et § 5.5.5.3) : le labo l'écrit et n'affiche pas de vitesse admissible ; 65 N : donnée du tableau A.2, pour mémoire.
// DLR LWR III [DLR] : M masse du robot (14 kg), Tfs étendue du capteur de couple des axes 3 à 5 (± 70 N·m), Tmax couple maximal de ces articulations
// (100 N·m), wq vitesse articulaire maximale (1,9 rad/s). sd : seuil de détection de l'article, 10 % du couple maximal (3 à 5 % possibles) [HADD08] éq. (5).
// mc : charge. Fmax : effort maximal du moteur ramené au point de contact (Tmax / Lb).
// ORDRES DE GRANDEUR non sourcés : Lb (bras de levier du contact), eps (déformation des jauges à pleine échelle, 1 000 µm/m), Tf (frottement du réducteur
// ramené en sortie), Kh et hy (raideur du réducteur vue par le double codeur, largeur totale de sa boucle d'hystérésis en minutes d'angle, comme au catalogue : ± hy / 2), fv, tr (retard de réaction de la baie), acc (accélération de
// la consigne), et le gain K_I du résidu (introuvable dans l'article : c'est un réglage). kj : facteur de jauge 2,1 (constantan) [MM-TN505] ; jauges
// métalliques (aucune fiche). D : distance d'approche ; W : fenêtre des graphes (affichage).
const CT = { Z: { main: ['la main', 140, 75, 0.6, 2], bras: ['l’avant-bras', 160, 40, 2, 2], dos: ['le dos', 210, 35, 40, 2], visage: ['le visage', 65, 75, 4.4, 1] },
  Lb: 0.5, M: 14, mc: 3, Tfs: 70, Tmax: 100, wq: 1.9, sd: 0.1, eps: 1e-3, kj: 2.1, Tf: 6, Kh: 1.6e4, hy: 1, Fmax: 200, fv: 30, tr: 0.004, acc: 8, D: 0.2, W: 0.25 };
physMake('couple', {
  nav: 'Capteur de couple, collision', t: 'Comment un cobot sent qu’il te touche', s: 'Capteur à jauges · résidu · seuil · force de contact',
  but: 'Clique <b>Courant moteur : fausse alerte</b> : cette mesure se trompe de 3,6 N·m, le seuil est à 3, et le robot s’arrête sans rien toucher.',
  btn: 'Le moyeu à rayons et ses jauges, trois façons d’estimer le couple extérieur, le résidu et son seuil, la force au moment du contact',
  keys: ['hd_sortie'], slow: 10, slows: [1, 5, 10, 50],
  init: () => ({ v: 0.5, seuil: 3, KI: 300, ef: 30, est: 's', zone: 'main', ct: 'l', rea: 'a', H: physHist(CT.W) }),
  sliders: [
    { k: 'v', t: 'Vitesse du bras <b>v</b>', min: 0.05, max: 0.95, step: 0.05, f: v => fr(v, 2) + ' m/s' },
    { k: 'seuil', t: 'Seuil de détection', min: 1, max: 30, step: 0.5, f: v => fr(v, 1) + ' N·m' },
    { k: 'KI', t: 'Gain du résidu <b>K<sub>I</sub></b>', min: 10, max: 1000, step: 10, f: v => v + ' s⁻¹' },
    { k: 'ef', t: 'Erreur du modèle de frottement', min: 0, max: 60, step: 5, f: v => v + ' %' },
  ],
  modes: [{ k: 'est', t: 'Mesure', o: [['c', 'Courant moteur'], ['e', 'Double codeur'], ['s', 'Capteur de couple']] }, { k: 'zone', t: 'Zone touchée', o: [['main', 'Main'], ['bras', 'Avant-bras'], ['dos', 'Dos'], ['visage', 'Visage']] },
    { k: 'ct', t: 'Contact', o: [['l', 'Libre'], ['c', 'Coincé contre un mur']] }, { k: 'rea', t: 'Réaction', o: [['a', 'Arrêt'], ['r', 'Recul'], ['f', 'Couple nul']] }],
  tog: [['noms', 'Noms'], ['ecl', 'Éclaté', false]],
  pre: [['Capteur de couple : net', { v: 0.5, seuil: 3, KI: 300, ef: 30, est: 's', zone: 'main', ct: 'l', rea: 'a' }], ['Courant moteur : fausse alerte', { v: 0.5, seuil: 3, KI: 300, ef: 60, est: 'c', zone: 'main', ct: 'l', rea: 'a' }],
    ['Courant moteur, seuil relevé', { v: 0.5, seuil: 8, KI: 300, ef: 60, est: 'c', zone: 'main', ct: 'l', rea: 'a' }], ['Double codeur : l’hystérésis', { v: 0.5, seuil: 4, KI: 300, ef: 30, est: 'e', zone: 'main', ct: 'l', rea: 'a' }],
    ['Main coincée, trop vite', { v: 0.9, seuil: 3, KI: 300, ef: 30, est: 's', zone: 'main', ct: 'c', rea: 'a' }], ['Main coincée, vitesse réduite', { v: 0.15, seuil: 3, KI: 300, ef: 30, est: 's', zone: 'main', ct: 'c', rea: 'r' }],
    ['Seuil de l’article : 10 %', { v: 0.5, seuil: 10, KI: 300, ef: 30, est: 's', zone: 'main', ct: 'l', rea: 'a' }], ['Résidu trop lent', { v: 0.5, seuil: 3, KI: 20, ef: 30, est: 's', zone: 'dos', ct: 'c', rea: 'a' }], ['Visage : contact interdit', { v: 0.5, seuil: 3, KI: 300, ef: 30, est: 's', zone: 'visage', ct: 'l', rea: 'a' }]],
  leg: [[LB.in, 'courant moteur'], [LB.vio, 'double codeur'], [LB.ok, 'capteur de couple'], [LB.bad, 'force de contact']],
  reset(S) { Object.assign(S, { t: 0, ph: 'aller', xR: 0, vR: 0, xH: CT.D, vH: 0, vr: 0, I: 0, F: 0, tJ: 0, z: 0, r1: 0, r2: 0, r3: 0, td: -1, tc: -1, tq: 0, tp: -1, Fd: 0, Fpk: 0, faux: false, nd: false, res: null }); S.H.clear(); },
  step(S, dt) {
    const h = 1e-4, n = Math.max(1, Math.round(dt / h)), Z = CT.Z[S.zone], k = Z[2] * 1000, mR = CT.M / 2 + CT.mc, mH = Z[3], lib = S.ct === 'l', mu = lib ? mR * mH / (mR + mH) : mR, cd = 0.2 * Math.sqrt(k * mu);
    const Kv = mR * 2 * Math.PI * CT.fv, Ti = 4 / (2 * Math.PI * CT.fv), hK = CT.hy / 2 * AMIN * CT.Kh, L = CT.Lb;
    for (let i = 0; i < n; i++) {
      // Consigne de vitesse selon la phase : aller, réaction, retour, repos
      const flot = S.ph === 'reac' && S.rea === 'f';
      if (S.ph === 'aller') S.vr = Math.min(S.v, S.vr + CT.acc * h); else if (S.ph === 'reac') S.vr = S.rea === 'r' && S.t - S.tq < 0.15 ? -0.4 * S.v : 0; else if (S.ph === 'retour') S.vr = -0.3; else S.vr = 0;
      const ev = S.vr - S.vR, u = Kv * (ev + S.I / Ti), Fm = flot ? 0 : clamp(u, -CT.Fmax, CT.Fmax); if (flot) S.I = 0; else if (u === Fm) S.I += ev * h;
      const pen = S.xR - S.xH, F = pen > 0 ? Math.max(0, k * pen + cd * (S.vR - S.vH)) : 0, sg = Math.tanh(S.vR / 0.003), aR = (Fm - F - CT.Tf / L * sg) / mR;
      S.vR += aR * h; S.xR += S.vR * h;
      if (lib) { S.vH += (F - 60 * (S.xH - CT.D) - 6 * S.vH) / mH * h; S.xH += S.vH * h; } else { S.xH = CT.D; S.vH = 0; }
      // Estimations du couple extérieur, résidus
      const Tx = F * L, tJ = (mR * aR + F) * L, d = tJ - S.tJ, n1 = Math.sin(4587 * S.t) + 0.6 * Math.sin(7603 * S.t + 1), n2 = Math.sin(3911 * S.t + 2);
      S.z = clamp(S.z + d / hK * (1 - S.z * Math.sign(d)), -1, 1); S.tJ = tJ; S.F = F;
      const T1 = Tx + S.ef / 100 * CT.Tf * sg + 0.25 * n1, T2 = Tx - hK * S.z + 0.15 * n2, T3 = Tx + 0.08 * n1;
      S.r1 += S.KI * (T1 - S.r1) * h; S.r2 += S.KI * (T2 - S.r2) * h; S.r3 += S.KI * (T3 - S.r3) * h; S.t += h;
      const rs = S.est === 'c' ? S.r1 : S.est === 'e' ? S.r2 : S.r3;
      // Détection, réaction, enchaînement des phases
      if (F > 0 && S.tc < 0) S.tc = S.t; if (F > S.Fpk) S.Fpk = F;
      if (S.ph === 'aller') {
        if (S.td < 0 && Math.abs(rs) > S.seuil) { S.td = S.t; S.Fd = F; S.faux = S.tc < 0; }
        if (S.td >= 0 && S.t - S.td >= CT.tr) { S.ph = 'reac'; S.tq = S.t; }
        else if (S.tc >= 0 && S.td < 0 && S.t - S.tc > 0.3) { S.ph = 'retour'; S.nd = true; }
      } else if (S.ph === 'reac') { if (S.t - S.tq > 0.45) S.ph = 'retour'; }
      else if (S.ph === 'retour') { if (S.xR <= 0) { S.ph = 'repos'; S.tq = S.t; S.res = { Fd: S.Fd, Fpk: S.Fpk, dt: S.td >= 0 && S.tc >= 0 ? S.td - S.tc : null, faux: S.faux, nd: S.nd, v: S.v }; S.xH = CT.D; S.vH = 0; } }
      else if (S.t - S.tq > 0.1) Object.assign(S, { ph: 'aller', td: -1, tc: -1, Fpk: 0, Fd: 0, faux: false, nd: false });
      if (S.t - S.tp >= 1e-3) { S.tp = S.t; S.H.push(S.t, [Tx, T1, T2, T3, rs, F]); }
    }
  },
  calc(S) {
    const Z = CT.Z[S.zone], mR = CT.M / 2 + CT.mc, lib = S.ct === 'l', mu = lib ? mR * Z[3] / (mR + Z[3]) : mR, lim = Z[1] * (lib ? Z[4] : 1), k = Z[2] * 1000, hK = CT.hy / 2 * AMIN * CT.Kh;
    const live = S.td >= 0 || S.nd, R = live ? { Fd: S.Fd, Fpk: S.Fpk, dt: S.td >= 0 && S.tc >= 0 ? S.td - S.tc : null, faux: S.faux, nd: S.nd } : S.res || {};
    return { Z, nON: S.zone === 'visage', mR, mu, lim, k, hK, lib, R, err: S.est === 'c' ? S.ef / 100 * CT.Tf : S.est === 'e' ? hK : 0.1, vmax: lim / Math.sqrt(mu * k), Fth: S.v * Math.sqrt(mu * k), mV: CT.kj * CT.eps * 1000 * (S.tJ || 0) / CT.Tfs };
  },
  scene(x, w, h, S, K, C) {
    const tall = h > w * 0.95, [st, ed, dk] = lbSteel(C), ink = C.encre, A = tall ? [0, 0, w, h * 0.58] : [w * 0.38, 0, w * 0.62, h], B = tall ? [0, h * 0.58, w, h * 0.42] : [0, 0, w * 0.38, h], R = K.R, L = CT.Lb;
    // Bras vu de dessus : il tourne vers la partie du corps ; jauge de la force de contact à gauche
    { const [ax, ay, aw, ah] = A, La = Math.min(aw * 0.5, ah * 0.72), jx = ax + aw * 0.6, jy = ay + ah - 58, a0 = 1.95 - CT.D / L, al = a0 + S.xR / L, wd = 11, P = (r, a) => [jx + r * Math.cos(a), jy - r * Math.sin(a)], pm = La / L;
      x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.arc(jx, jy, La, -2.2, -(a0 - 0.08)); x.stroke();
      // Partie du corps : un bloc qui s'écrase (grossi 6 fois), libre ou appuyé contre un mur
      const bt = 30, cmp = clamp((S.xR - S.xH) * pm * 6, 0, bt * 0.45), ah2 = a0 + S.xH / L + (wd + 1) / (La * 0.9), q0 = P(La * 0.9, ah2);
      x.save(); x.translate(q0[0], q0[1]); x.rotate(-(ah2 + Math.PI / 2)); x.fillStyle = C.dark ? '#9C8672' : '#D8C3AE'; x.strokeStyle = C.dark ? '#5E5144' : '#A8927C'; x.lineWidth = 1.2; x.beginPath();
      { const pp = clamp((S.xR - S.xH) * pm, 0, 6); physRRect(x, pp, -26, bt - cmp, 52, 9); } x.fill(); x.stroke();
      if (S.ct === 'c') { x.strokeStyle = C.mute; x.lineWidth = 2; physSeg(x, bt + 2, -36, bt + 2, 36); x.lineWidth = 1; for (let i = -4; i <= 4; i++) { physSeg(x, bt + 2, i * 8, bt + 9, i * 8 - 7); } }
      x.restore(); { const q = P(La * 0.9 + 44, ah2 + 0.11); physTxt(x, K.Z[0].replace(/^(la |le |l’)/, ''), q[0], q[1], C.mute, C, 11.5, 'center', 700); }
      // Bras, articulation (moteur, réducteur, capteur en jaune)
      { const q = P(La, al), nx = Math.sin(al), ny = Math.cos(al); x.beginPath(); x.moveTo(jx + nx * wd * 1.3, jy + ny * wd * 1.3); x.lineTo(q[0] + nx * wd, q[1] + ny * wd); x.arc(q[0], q[1], wd, Math.PI / 2 - al, -Math.PI / 2 - al, true); x.lineTo(jx - nx * wd * 1.3, jy - ny * wd * 1.3); x.closePath(); x.fillStyle = LB.out; x.globalAlpha = 0.92; x.fill(); x.globalAlpha = 1; }
      physDisc(x, jx, jy, 27, st); x.strokeStyle = ed; x.lineWidth = 1; x.stroke(); x.beginPath(); x.arc(jx, jy, 18, 0, 2 * Math.PI); x.strokeStyle = S.est === 's' ? LB.ok : C.mute; x.lineWidth = 5; x.stroke(); physDisc(x, jx, jy, 8, LB.in);
      if (S.F > 1) { const q = P(La * 0.9, al + wd / (La * 0.9)), t = [-Math.sin(al), -Math.cos(al)], Lf = 16 + clamp(S.F / K.lim, 0, 2) * 34; physArrow(x, q[0], q[1], q[0] + t[0] * Lf, q[1] + t[1] * Lf, LB.bad, 4, 11); }
      // Jauge de force : force en ce moment, maximum du dernier contact, limite de la zone
      const gx = ax + 30, g0 = ay + ah - 34, g1 = ay + 64, sc = (g0 - g1) / (K.lim * 1.6), Y = v => g0 - clamp(v, 0, K.lim * 1.6) * sc;
      x.fillStyle = C.dark ? '#2A2F36' : '#EEF0F3'; x.fillRect(gx - 7, g1, 14, g0 - g1); x.fillStyle = S.F > K.lim ? LB.bad : C.dark ? '#AEB5BD' : '#59606A'; x.fillRect(gx - 7, Y(S.F), 14, g0 - Y(S.F));
      x.strokeStyle = LB.bad; x.lineWidth = 2; x.setLineDash([4, 3]); physSeg(x, gx - 12, Y(K.lim), gx + 46, Y(K.lim)); x.setLineDash([]); physTxt(x, K.nON ? 'interdit' : 'limite ' + frInt(K.lim) + ' N', gx + 14, Y(K.lim) - 9, LB.bad, C, 11, 'left', 700);
      if (R.Fpk > 0.5) { x.fillStyle = ink; x.beginPath(); x.moveTo(gx + 9, Y(R.Fpk)); x.lineTo(gx + 17, Y(R.Fpk) - 5); x.lineTo(gx + 17, Y(R.Fpk) + 5); x.closePath(); x.fill(); physTxt(x, 'max ' + frInt(R.Fpk) + ' N', gx + 21, Y(R.Fpk), R.Fpk > K.lim ? LB.bad : ink, C, 11.5, 'left', 700); }
      physTxt(x, 'force de contact', gx - 8, g1 - 12, C.mute, C, 11, 'left');
      const msg = R.faux ? ['FAUSSE ALERTE : le robot s’arrête sans avoir rien touché', LB.bad] : R.nd ? ['CONTACT NON DÉTECTÉ : le robot continue de pousser', LB.bad]
        : R.dt != null ? [`contact détecté en ${fr(R.dt * 1000, 1)} ms, à ${frInt(R.Fd)} N · maximum ${frInt(R.Fpk)} N`, R.Fpk > K.lim ? LB.bad : ink] : ['le bras avance à ' + fr(S.v, 2) + ' m/s', C.mute];
      physTxt(x, msg[0], ax + aw / 2, ay + 18, msg[1], C, 12.5, 'center', 700);
      if (S.show.noms) { physTxt(x, 'moteur, réducteur, capteur', jx, jy + 40, C.mute, C, 11); const q = P(La * 0.55, al); physTxt(x, 'bras', q[0] + 30 * Math.sin(al), q[1] + 30 * Math.cos(al), C.mute, C, 11); } }
    // Capteur vu de face : moyeu, quatre rayons qui fléchissent (grossi), jauges, pont
    { const [bx, by, bw, bh] = B, Rr = Math.min(bw * (tall ? 0.2 : 0.36), bh * (tall ? 0.36 : 0.29)), cx = bx + (tall ? bw * 0.27 : bw / 2), cy = by + (tall ? bh * 0.52 : bh * 0.36), t = clamp(S.tJ / CT.Tfs, -1.2, 1.2), g = t * 0.16, on = Math.min(1, Math.abs(t) * 2.5);
      x.beginPath(); x.arc(cx, cy, Rr, 0, 2 * Math.PI); x.arc(cx, cy, Rr * 0.8, 0, 2 * Math.PI, true); x.fillStyle = st; x.fill('evenodd'); x.strokeStyle = ed; x.lineWidth = 1; x.stroke();
      for (let k = 0; k < 8; k++) { physDisc(x, cx + Rr * 0.9 * Math.cos(k * Math.PI / 4 + 0.39), cy - Rr * 0.9 * Math.sin(k * Math.PI / 4 + 0.39), Rr * 0.03, dk); }
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, a2 = a + g, p0 = [cx + Rr * 0.3 * Math.cos(a2), cy - Rr * 0.3 * Math.sin(a2)], p1 = [cx + Rr * 0.82 * Math.cos(a), cy - Rr * 0.82 * Math.sin(a)];
        x.strokeStyle = st; x.lineWidth = Rr * 0.13; x.lineCap = 'butt'; x.beginPath(); x.moveTo(p0[0], p0[1]); x.bezierCurveTo(p0[0] + Rr * 0.2 * Math.cos(a2), p0[1] - Rr * 0.2 * Math.sin(a2), p1[0] - Rr * 0.2 * Math.cos(a), p1[1] + Rr * 0.2 * Math.sin(a), p1[0], p1[1]); x.stroke();
        [1, -1].forEach(sd => { const r = Rr * 0.46, aa = a2 * 0.75 + a * 0.25, ox = -Math.sin(aa) * sd * Rr * 0.085, oy = -Math.cos(aa) * sd * Rr * 0.085; x.save(); x.translate(cx + r * Math.cos(aa) + ox, cy - r * Math.sin(aa) + oy); x.rotate(-aa);
          x.fillStyle = C.dark ? '#59606A' : '#C9CED4'; x.fillRect(-Rr * 0.09, -Rr * 0.022, Rr * 0.18, Rr * 0.044); x.fillStyle = sd * t > 0 ? LB.bad : LB.out; x.globalAlpha = on; x.fillRect(-Rr * 0.09, -Rr * 0.022, Rr * 0.18, Rr * 0.044); x.restore(); }); }
      physDisc(x, cx, cy, Rr * 0.32, C.dark ? '#727A84' : '#C7CDD4'); x.strokeStyle = ed; x.lineWidth = 1; x.stroke(); physDisc(x, cx, cy, Rr * 0.12, C.card); x.stroke();
      if (Math.abs(t) > 0.02) lbArc(x, cx, cy, Rr * 0.22, 0.6, 0.6 + Math.sign(t) * (0.6 + 2.4 * Math.min(1, Math.abs(t))), LB.f, 3, 8);
      const tx = tall ? bx + bw * 0.52 : bx + 14, ty = tall ? cy - 44 : cy + Rr + 24, Lg = (s, i, col, wt) => physTxt(x, s, tx, ty + i * 19, col || ink, C, i ? 12 : 12.5, 'left', wt || 600);
      Lg('Capteur de couple, vu de face', 0, C.mute, 700); Lg('couple transmis au bras : ' + fr(S.tJ, 1) + ' N·m', 1); Lg('signal du pont : ' + fr(K.mV, 2) + ' mV/V', 2, LB.ok, 700); Lg('étendue : ± ' + CT.Tfs + ' N·m', 3, C.mute);
      if (tall) { Lg('jauges : rouge étirée, bleu comprimée', 4, C.mute); Lg('flexion des rayons grossie', 5, C.mute); } }
  },
  graphs(S, K, C) {
    const H = S.H, W = CT.W * 1000, P = i => H.pts(i, S.t, 1000), sel = { c: 1, e: 2, s: 3 }[S.est], Tm = Math.max(S.seuil * 1.6, ...H.v.slice(-250).map(a => Math.abs(a[sel]))), ty = [5, 10, 20, 50, 100, 200, 400].find(v => v >= Tm) || 400;
    const Fm = Math.max(K.lim * 1.25, ...H.v.slice(-250).map(a => a[5])), fy = [100, 200, 400, 800, 1600].find(v => v >= Fm) || 1600, ser = (i, c, n) => ({ c, n, pts: P(i), thin: i !== sel, lw: i === sel ? 3 : 0 });
    return [
      { t: 'Couple extérieur estimé', u: 'N·m', y: ty, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: C.mute, n: 'vrai', dash: [5, 4], pts: P(0) }, ser(1, LB.in, 'courant'), ser(2, LB.vio, 'double codeur'), ser(3, LB.ok, 'capteur')] },
      { t: 'Résidu r de la mesure choisie', u: 'N·m', y: ty, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: C.ink, n: 'r', lw: 2.5, pts: P(4) }], lim: [S.seuil, -S.seuil], limT: 'seuil de détection' },
      { t: 'Force de contact', u: 'N', y0: 0, y1: fy, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: LB.bad, n: 'force', lw: 3, pts: P(5) }], lim: [K.lim], limT: K.nON ? 'contact interdit (65 N : pour mémoire)' : 'limite pour ' + K.Z[0] + (K.lib ? ' (contact bref)' : ' (coincé)') },
    ];
  },
  vals: (S, K) => [['Erreur de l’estimation, hors contact', '± ' + fr(K.err, 1) + ' N·m', K.err >= S.seuil], ['Signal du pont de jauges', fr(K.mV, 2) + ' mV/V'],
    ['Détection après le contact', K.R.faux ? 'fausse alerte' : K.R.nd ? 'jamais' : K.R.dt != null ? fr(K.R.dt * 1000, 1) + ' ms' : '—', !!(K.R.faux || K.R.nd)], ['Force à la détection', K.R.dt != null ? frInt(K.R.Fd) + ' N' : '—'],
    ['Force maximale', K.R.Fpk > 0.5 ? frInt(K.R.Fpk) + ' N' : '—', K.R.Fpk > (K.nON ? 0.5 : K.lim)], K.nON ? ['Contact avec le visage', 'interdit', true] : ['Limite pour ' + K.Z[0], frInt(K.lim) + ' N'],
    ['Vitesse admissible F / √(μ·k)', K.nON ? 'aucune' : fr(K.vmax, 2) + ' m/s', K.nON || S.v > K.vmax], ['Masse réduite μ · raideur k', fr(K.mu, 2) + ' kg · ' + K.Z[2] + ' N/mm']],
  notes: (S, K) => (K.nON ? '<p class="pm-warn">Contact interdit. La norme des cobots (ISO/TS 15066) ne permet aucun contact avec le visage, le crâne ou le front. On l’empêche par la conception : trajectoires hors de portée de la tête, protections, arrêt à distance.</p>' : '') + (K.R.faux ? `<p class="pm-warn">Fausse alerte : hors de tout contact, cette mesure se trompe déjà de ${fr(K.err, 1)} N·m, plus que le seuil (${fr(S.seuil, 1)} N·m). Un robot qui s’arrête sans raison ne sert à rien : il faut relever le seuil, ou mieux mesurer.</p>` : '')
    + (K.R.nd ? '<p class="pm-warn">Le résidu n’a jamais dépassé le seuil : le robot ne sait pas qu’il pousse. Baisse le seuil ou augmente K<sub>I</sub>.</p>' : '')
    + (!K.nON && K.R.Fpk > K.lim ? `<p class="pm-warn">La force a dépassé la limite admise pour ${K.Z[0]} (${frInt(K.lim)} N). ${S.v > K.vmax ? 'À cette vitesse, c’est joué avant toute réaction : l’énergie du bras suffit. Vitesse admissible : ' + fr(K.vmax, 2) + ' m/s.' : 'La vitesse est admissible, mais la détection ou l’arrêt sont trop lents : le moteur a continué de pousser.'}</p>` : '')
    + (!K.R.faux && !K.R.nd && !K.nON && K.R.Fpk <= K.lim && S.v > K.vmax ? `<p class="pm-note">Vitesse au-dessus de la valeur admissible (${fr(K.vmax, 2)} m/s) : le modèle de la norme prévoit ${frInt(K.Fth)} N au choc.</p>` : ''),
  text: {
    voir: () => `<p><b>Modèle 3D</b> : le moteur pousse le moyeu (orange), le bras tient à la couronne (cercle bleu). Entre les deux, le couple n’a qu’un chemin : quatre rayons, qui plient. Flanc <b>rouge</b> : étiré ; flanc <b>bleu</b> : comprimé. Les jauges ambrées, collées là, mesurent cet allongement (pli très grossi).</p>
      <p><b>Schéma, en haut</b> : un bras de cobot vu de dessus. Il avance vers une partie du corps, la touche, s’en aperçoit (ou pas), puis réagit et repart. La barre de gauche donne la force de contact, à comparer au trait rouge : la limite admise pour cette zone.</p>
      <p><b>Schéma, en bas</b> : le capteur de couple vu de face : un moyeu, une couronne, et quatre rayons qui fléchissent quand le couple passe. Des jauges collées sur leurs flancs s’étirent d’un côté, se compriment de l’autre.</p>
      <p>Le robot ne voit pas la force : il l’<b>estime</b>. Trois façons, tracées sur le graphe du haut :</p>
      <ul><li><b>orange</b>, le courant du moteur moins ce que prévoit le modèle : le frottement du réducteur, mal connu, s’y ajoute ;</li>
      <li><b>violet</b>, l’écart entre deux codeurs (le réducteur sert de ressort) : son hystérésis décale la mesure ;</li>
      <li><b>vert</b>, le capteur de couple, placé après le réducteur : il ne voit pas le frottement.</li></ul>
      <p><b>Graphe du milieu</b> : le résidu r, version filtrée de l’estimation. Quand il passe le seuil (pointillé rouge), le robot réagit. <b>Graphe du bas</b> : la force sur la personne.</p>
      <p>Essaie « Courant moteur : fausse alerte », puis relève le seuil : la détection marche, mais plus tard, donc plus fort.</p>`,
    lois: (S, K) => `<h4>Le capteur</h4><p>Pont complet de quatre jauges : V<sub>s</sub> / V<sub>alim</sub> = k<sub>j</sub> · ε, avec k<sub>j</sub> = ${fr(CT.kj, 1)}. À pleine échelle (± ${CT.Tfs} N·m), les rayons se déforment de ${frInt(CT.eps * 1e6)} µm/m : ${fr(CT.kj * CT.eps * 1000, 1)} mV par volt. Le couple s’en déduit après étalonnage.</p>
      <h4>Le résidu</h4><p>Avec p = M(q)·q̇ : r = K<sub>I</sub> · [ p − ∫ (τ + Cᵀ·q̇ − g + r) dt ]. On montre que ṙ = K<sub>I</sub> · (τ<sub>ext</sub> − r) : r suit le couple extérieur avec un retard de 1 / K<sub>I</sub> = <b>${fr(1000 / S.KI, 1)} ms</b>. Il ne demande ni l’accélération ni l’inverse de M.</p>
      <h4>Le seuil</h4><p>Tout ce que le modèle ignore apparaît dans r comme un faux couple extérieur. Ici, hors contact : ± <b>${fr(K.err, 1)} N·m</b> (${S.est === 'c' ? 'erreur de ' + S.ef + ' % sur un frottement de ' + CT.Tf + ' N·m' : S.est === 'e' ? 'boucle d’hystérésis de ' + CT.hy + '′, soit ± ' + fr(CT.hy / 2, 1) + '′, sur un réducteur de ' + frInt(CT.Kh / 1000) + ' kN·m/rad' : 'bruit du capteur'}). Le seuil doit rester au-dessus, donc la détection attend que la force atteigne au moins seuil / bras de levier = ${frInt(S.seuil / CT.Lb)} N.</p>
      <p>Sur le DLR LWR III, le seuil vaut ${frInt(CT.sd * 100)} % du couple maximal de l’articulation (ici ${frInt(CT.sd * CT.Tmax)} N·m pour ${CT.Tmax} N·m) ; avec de bons capteurs, 3 à 5 % suffisent. Tu es à <b>${fr(S.seuil / CT.Tmax * 100, 1)} %</b>.</p>
      <h4>Limites pour la personne</h4><p>${K.nON ? '<b>Contact avec le visage : interdit.</b> Valeurs du tableau, pour mémoire : ' : ''}${K.Z[0][0].toUpperCase() + K.Z[0].slice(1)} : ${K.Z[1]} N en contact maintenu${K.Z[4] > 1 ? ', le double en contact bref' : ' ; pas de tolérance supplémentaire en contact bref'} ; raideur ${K.Z[2]} N/mm. La norme limite aussi la pression, que ce labo ne calcule pas.</p>
      <h4>Vitesse admissible</h4><p>L’énergie du choc se retrouve dans le ressort : ½·μ·v² = F² / (2·k), donc v = F<sub>max</sub> / √(μ·k). Masse réduite μ = (1/m<sub>H</sub> + 1/m<sub>R</sub>)⁻¹ = ${fr(K.mu, 2)} kg, avec m<sub>R</sub> = M/2 + charge = ${fr(K.mR, 0)} kg${K.lib ? ' et m<sub>H</sub> = ' + fr(K.Z[3], 1) + ' kg' : ' (personne coincée : m<sub>H</sub> infinie)'}. ${K.nON ? 'Ici, sans objet : <b>contact interdit</b>.' : 'Résultat : <b>' + fr(K.vmax, 2) + ' m/s</b>.'}</p>
      <p class="pm-note">Forces, raideurs, masses effectives et formule de la vitesse : ISO/TS 15066, annexe A. Masse, couple maximal et étendue du capteur : DLR LWR III. Frottement et hystérésis du réducteur, déformation des jauges, gain K<sub>I</sub> et retard de réaction (${CT.tr * 1000} ms) : ordres de grandeur, pas la fiche d’une référence précise. Modèle à un axe, sans gravité.</p>`,
    robot: (S, K, c) => `<p>Un cobot travaille sans barrière, en limitant la puissance et la force : il doit sentir un contact et réagir avant que la force ne dépasse ce que le corps supporte. ${c.robot ? 'Sur ' + c.robot.replace(/^le /, 'un robot industriel comme le ') + ', rien de tel : on l’enferme.' : ''}</p>
      <h4>Où est le capteur</h4><p>Entre la sortie du réducteur et le bras suivant. Le DLR LWR III en a un par axe (± 30 à ± 165 N·m selon l’axe) ; ses descendants aussi. D’autres cobots s’en passent : ils estiment le couple par le courant, avec des seuils plus larges, ou mesurent l’effort à la bride (UR5e : ± 50 N, à ± 4 N près). Ce robot tourne au plus à ${fr(CT.wq, 1)} rad/s : ${fr(CT.wq * CT.Lb, 2)} m/s à ${fr(CT.Lb, 1)} m de l’axe.</p>
      <h4>Ce que le capteur apporte en plus</h4><p>Avec le couple mesuré, la baie peut asservir le couple lui-même : le moteur paraît plus léger, on guide le bras à la main, le robot peut suivre une surface en appuyant d’un effort choisi.</p>
      <h4>Ses défauts</h4><p>Son zéro dérive avec la température ; il sent aussi un peu les efforts de flexion ; il ajoute une souplesse dans l’articulation ; il voit l’inertie du bras, qu’il faut retrancher par le modèle.</p>
      <h4>Les réactions</h4><p><b>Arrêt</b> : freinage par le moteur. <b>Recul</b> : le bras repart d’où il vient et libère la personne. <b>Couple nul</b> : le moteur ne compense plus que la gravité, le bras se laisse repousser. Si la personne est coincée, seul le recul la libère.</p>`,
  },
});

// ===== Labo : renvoi conique du poignet (6 axes) : SCHÉMA DE PRINCIPE =====
// Le moteur de l'axe 6 est dans l'avant-bras ; son mouvement traverse l'axe 5 par trois roues coniques : le pignon de l'arbre (Z1), une roue libre sur
// l'axe 5 (Z2), le pignon de sortie (Z3) porté par le corps du poignet. Quand l'axe 5 tourne, le pignon de sortie roule sur la roue libre :
//   angle du pignon de sortie b = θ·Z1/Z3 + q5·Z2/Z3 (θ : angle de l'arbre) ; bride q6 = b / N6 si le réducteur de l'axe 6 est après le renvoi (dans la
//   tête du poignet), q6 = b avec θ = θ_moteur / N6 s'il est avant (dans l'avant-bras). La baie compense : elle retire au moteur 6 ce que l'axe 5 apporte.
// Jeu des dentures : opérateur à zone morte sur b (deux engrènements). Équations : docs/PHYSIQUE.md § 3.9 (cinématique générale, [déduit]).
// Constantes. Z1, Z3 : dents des deux pignons, comme le modèle de l'inspecteur (src/inspecteur/extras.js) ; mod : module ; al : angle de pression.
// Aucune de ces cotes n'est celle du LR Mate 200iD : FANUC ne publie ni les nombres de dents, ni le rapport, ni le jeu (PHYSIQUE.md § 9.5, « introuvable »).
// Valeurs de catalogue (§ 9.5) : jeu j_t = j_n / (cos α_n · cos β_m), jeu angulaire j_θ = 360·j_t / (π·d) [KHK] tableau 6.3 ; jn0 : jeu normal de
// l'exemple KHK (0,150 mm au module 2, engrenage du commerce) ; eta : rendement d'un couple conique, 98 à 99 % [KHK] tableau 1.1 ;
// w5, w6, M5, M6 : vitesses (°/s) et moments admissibles (N·m) des axes 5 et 6 du FANUC LR Mate 200iD [FANUC-LR]. T : période du mouvement (s) ; W : fenêtre.
const BV = { Z1: 13, Z3: 13, mod: 2, al: 20, jn0: 0.15, eta: [0.98, 0.99], w5: 545, w6: 1000, M5: 16.6, M6: 9.4, T: 4, W: 8 };
// Angles en degrés. Consignes des deux axes, angle de l'arbre demandé par la baie, pignon de sortie sans jeu
function bvKin(S, t) {
  const k = S.Z2 / BV.Z3, i = BV.Z1 / BV.Z3, w = 2 * Math.PI / BV.T, q5 = S.mvt !== '6' ? S.A5 * Math.sin(w * t) : 0, q6d = S.mvt !== '5' ? 60 * Math.sin(w * t * 0.5) : 0, ap = S.red === 'ap';
  const bd = ap ? S.N6 * q6d : q6d, th = (bd - (S.comp === 'oui' ? q5 * k : 0)) / i;
  return { q5, q6d, th, b: th * i + q5 * k, k, i, ap };
}
physMake('conique', {
  nav: 'Renvoi conique du poignet', t: 'Comment le mouvement traverse le poignet', s: 'Schéma de principe · cônes primitifs · couplage des axes 5 et 6 · jeu',
  btn: 'Trois roues coniques pour passer l’axe 5, l’axe 6 qui tourne tout seul quand l’axe 5 bouge, la compensation par la baie, le jeu des dentures',
  keys: ['renvoi_conique', 'arbre_j6'], slow: 1, slows: [1, 4, 16],
  init: () => ({ A5: 60, Z2: 28, N6: 50, jn: 20, comp: 'non', red: 'ap', mvt: '5', t: 0, b: 0, tp: -1, emax: 0, H: physHist(BV.W) }),
  sliders: [
    { k: 'A5', t: 'Débattement de l’axe 5', min: 0, max: 120, step: 5, f: v => '± ' + v + '°' },
    { k: 'Z2', t: 'Roue libre <b>Z₂</b>', min: 20, max: 40, step: 1, f: v => v + ' dents' },
    { k: 'N6', t: 'Réducteur de l’axe 6 <b>N₆</b>', min: 30, max: 100, step: 5, f: v => '1 : ' + v },
    { k: 'jn', t: 'Jeu entre les dents', min: 0, max: 150, step: 5, f: v => v + ' µm' },
  ],
  modes: [{ k: 'mvt', t: 'Mouvement', o: [['5', 'Axe 5 seul'], ['6', 'Axe 6 seul'], ['56', 'Les deux']] }, { k: 'comp', t: 'Compensation', o: [['non', 'Sans'], ['oui', 'Avec']] },
    { k: 'red', t: 'Réducteur 6', o: [['ap', 'Après le renvoi'], ['av', 'Avant le renvoi']] }],
  tog: [['noms', 'Noms'], ['cones', 'Cônes primitifs'], ['x10', 'Erreur grossie × 10', false]],
  pre: [['Axe 5 seul : la bride tourne', { A5: 60, Z2: 28, N6: 50, jn: 20, comp: 'non', red: 'ap', mvt: '5' }], ['La baie compense', { A5: 60, Z2: 28, N6: 50, jn: 20, comp: 'oui', red: 'ap', mvt: '5' }],
    ['Réducteur avant : couplage énorme', { A5: 60, Z2: 28, N6: 50, jn: 20, comp: 'non', red: 'av', mvt: '5' }], ['Réducteur avant, compensé : reste le jeu', { A5: 60, Z2: 28, N6: 50, jn: 150, comp: 'oui', red: 'av', mvt: '56' }],
    ['Le même jeu, réducteur après', { A5: 60, Z2: 28, N6: 50, jn: 150, comp: 'oui', red: 'ap', mvt: '56' }], ['Rapport 1 : 1 (trois roues égales)', { A5: 60, Z2: 20, N6: 50, jn: 20, comp: 'non', red: 'ap', mvt: '5' }]],
  leg: [[LB.in, 'arbre et pignon de l’axe 6'], [LB.fix, 'roue libre sur l’axe 5'], [LB.out, 'poignet, pignon de sortie, bride']],
  reset(S) { S.t = 0; S.tp = -1; S.emax = 0; S.b = bvKin(S, 0).b; S.H.clear(); },
  change(S) { S.emax = 0; },
  step(S, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let i = 0; i < n; i++) {
      S.t += h; const q = bvKin(S, S.t), jb = bvJeu(S) / 2; S.b = clamp(S.b, q.b - jb, q.b + jb);          // jeu : le pignon de sortie suit dans une zone morte
      const q6 = q.ap ? S.b / S.N6 : S.b, e = q6 - q.q6d; if (Math.abs(e) > S.emax) S.emax = Math.abs(e);
      if (S.t - S.tp >= 0.02) { S.tp = S.t; S.H.push(S.t, [q.q5, q.q6d, q6, e, q.ap ? q.th / 360 : q.th * S.N6 / 360]); }
    }
  },
  calc(S) {
    const q = bvKin(S, S.t), d1 = Math.atan(BV.Z1 / S.Z2), q6 = q.ap ? S.b / S.N6 : S.b, jb = bvJeu(S);
    return Object.assign(q, { d1, d2: Math.PI / 2 - d1, q6, e: q6 - q.q6d, cpl: q.k / (q.ap ? S.N6 : 1), jb, j6: jb / (q.ap ? S.N6 : 1), a: -q.th, wr: -q.th * BV.Z1 / S.Z2, r2: S.Z2 / (2 * BV.Z1) });
  },
  scene(x, w, h, S, K, C) {
    const [st, ed, dk] = lbSteel(C), ink = C.dark ? '#fff' : '#14171A', tall = h > w * 0.95, r2 = K.r2, rp = 0.5, hm = tall ? h * 0.62 : h, wm = tall ? w : w * 0.62, u = Math.min((wm - 30) / (r2 + 4.5), (hm - 56) / (2 * r2 + 3.3)), cx = 16 + 2.75 * u + (wm - 30 - (r2 + 4.5) * u) / 2, cy = hm * 0.5 + 16, q5 = K.q5 * DEG, gx = S.show.x10 ? 10 : 1;
    physTxt(x, 'Schéma de principe, vu dans l’axe 5', 14, 16, C.mute, C, 11.5, 'left', 700);
    // Pignon conique vu de côté (grande base à gauche en −r2, sommet vers W) : les dents défilent selon l'angle a (rad)
    const pin = (a, col, n) => { x.beginPath(); x.moveTo(-r2 * u, -rp * u); x.lineTo(-0.66 * r2 * u, -0.66 * rp * u); x.lineTo(-0.66 * r2 * u, 0.66 * rp * u); x.lineTo(-r2 * u, rp * u); x.closePath(); x.fillStyle = col; x.fill(); x.strokeStyle = ed; x.lineWidth = 1; x.stroke();
      x.strokeStyle = C.dark ? '#14171A' : '#fff'; x.globalAlpha = 0.75; x.lineWidth = 1.2; for (let k = 0; k < n; k++) { const f = a + k * 2 * Math.PI / n; if (Math.cos(f) < 0.05) continue; const s = Math.sin(f); x.beginPath(); x.moveTo(-r2 * u, s * rp * u); x.lineTo(-0.66 * r2 * u, s * 0.66 * rp * u); x.stroke(); } x.globalAlpha = 1; };
    x.save(); x.translate(cx, cy);
    // Avant-bras (fixe) : carter, réducteur éventuel, arbre de l'axe 6, pignon
    x.fillStyle = C.dark ? '#2A2F36' : '#EEF0F3'; x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.rect(-2.75 * u, -0.8 * u, (2.75 - r2 - 0.28) * u, 1.6 * u); x.fill(); x.stroke();
    x.fillStyle = LB.in; x.fillRect(-2.75 * u, -0.07 * u, (2.75 - r2) * u, 0.14 * u);
    if (!K.ap) { x.fillStyle = C.dark ? '#727A84' : '#98A1AB'; x.strokeStyle = ed; x.beginPath(); x.rect(-2.45 * u, -0.42 * u, 0.6 * u, 0.84 * u); x.fill(); x.stroke(); physTxt(x, 'N₆', -2.15 * u, 0, '#fff', C, 11, 'center', 800); }
    pin(K.a * DEG, LB.in, BV.Z1);
    // Poignet (tourne de q5 autour de W) : corps, pignon de sortie, réducteur éventuel, bride, axe 6
    x.save(); x.rotate(-q5); x.scale(-1, 1);
    x.fillStyle = LB.out; x.globalAlpha = 0.16; x.strokeStyle = LB.out; x.beginPath(); x.rect(-(r2 + 1.35) * u, -0.72 * u, 1.1 * u, 1.44 * u); x.fill(); x.globalAlpha = 1; x.lineWidth = 1.2; x.stroke();
    x.fillStyle = LB.out; x.fillRect(-(r2 + 1.35) * u, -0.07 * u, 1.35 * u, 0.14 * u); pin((K.ap ? K.q6 * S.N6 : K.q6) * DEG, LB.out, BV.Z3);
    if (K.ap) { x.fillStyle = C.dark ? '#727A84' : '#98A1AB'; x.strokeStyle = ed; x.beginPath(); x.rect(-(r2 + 1.15) * u, -0.42 * u, 0.6 * u, 0.84 * u); x.fill(); x.stroke(); }
    x.fillStyle = LB.out; x.strokeStyle = ed; x.beginPath(); x.rect(-(r2 + 1.55) * u, -0.55 * u, 0.2 * u, 1.1 * u); x.fill(); x.stroke();
    x.strokeStyle = C.mute; x.lineWidth = 1; x.setLineDash([8, 4, 2, 4]); x.beginPath(); x.moveTo(-(r2 + 1.55) * u, 0); x.lineTo(-(r2 + 2.3) * u, 0); x.stroke(); x.setLineDash([]);
    if (S.show.cones) { x.strokeStyle = LB.out; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(-r2 * u, -rp * u); x.lineTo(0, 0); x.lineTo(-r2 * u, rp * u); x.stroke(); x.setLineDash([]); }
    x.restore();
    if (K.ap) { const a = -q5; physTxt(x, 'N₆', (r2 + 0.85) * u * Math.cos(a), (r2 + 0.85) * u * Math.sin(a), '#fff', C, 11, 'center', 800); }
    // Roue libre, au-dessus : couronne dentée translucide, graduée, qui tourne de wr
    x.beginPath(); x.arc(0, 0, r2 * u, 0, 2 * Math.PI); x.arc(0, 0, 0.66 * r2 * u, 0, 2 * Math.PI, true); x.fillStyle = st; x.globalAlpha = 0.5; x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = ed; x.lineWidth = 1; x.stroke();
    x.strokeStyle = dk; x.lineWidth = 1.2; x.beginPath(); for (let k = 0; k < S.Z2; k++) { const f = -K.wr * DEG + k * 2 * Math.PI / S.Z2; x.moveTo(0.7 * r2 * u * Math.cos(f), 0.7 * r2 * u * Math.sin(f)); x.lineTo(0.97 * r2 * u * Math.cos(f), 0.97 * r2 * u * Math.sin(f)); } x.stroke();
    { const f = -K.wr * DEG; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(0.68 * r2 * u * Math.cos(f), 0.68 * r2 * u * Math.sin(f)); x.lineTo(0.99 * r2 * u * Math.cos(f), 0.99 * r2 * u * Math.sin(f)); x.stroke(); }
    x.beginPath(); x.arc(0, 0, 0.16 * u, 0, 2 * Math.PI); x.fillStyle = st; x.fill(); x.strokeStyle = ed; x.lineWidth = 1; x.stroke(); x.beginPath(); x.arc(0, 0, 0.05 * u, 0, 2 * Math.PI); x.fillStyle = dk; x.fill();
    if (S.show.cones) { x.strokeStyle = LB.in; x.setLineDash([5, 4]); x.lineWidth = 1.2; x.beginPath(); x.moveTo(-r2 * u, -rp * u); x.lineTo(0, 0); x.lineTo(-r2 * u, rp * u); x.stroke(); x.setLineDash([]); physTxt(x, 'δ₁ = ' + fr(K.d1 / DEG, 1) + '°', -0.5 * r2 * u, -0.5 * rp * u - 15, LB.in, C, 11, 'center', 700); }
    // Angle de l'axe 5
    x.strokeStyle = C.mute; x.lineWidth = 1; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(0, 0); x.lineTo((r2 + 2.3) * u, 0); x.stroke(); x.setLineDash([]);
    if (Math.abs(q5) > 0.03) lbArc(x, 0, 0, (r2 + 1.85) * u, 0, q5, LB.out, 2.5, 8);
    if (S.show.noms) { const T = (s, px, py, al, col) => physTxt(x, s, px * u, py * u, col || C.mute, C, 11, al || 'center', 600); T('avant-bras', -2.2, -0.95); T('arbre de l’axe 6', -2.2, 0.62, 'center', LB.in); T('roue libre · ' + S.Z2 + ' dents', 0, -r2 - 0.16); T('W', 0.13, 0.2, 'left');
      T('pignons : ' + BV.Z1 + ' dents', -r2 - 0.32, 0.97, 'right'); const a = -q5, d = 0.72 * u + 12; physTxt(x, 'bride', (r2 + 1.45) * u * Math.cos(a) - d * Math.sin(a), (r2 + 1.45) * u * Math.sin(a) + d * Math.cos(a), LB.out, C, 11, 'center', 700); }
    x.restore();
    physTxt(x, 'axe 5 : ' + fr(K.q5, 1) + '°', 14, 35, LB.out, C, 12.5, 'left', 700);
    // Bride vue de face : aiguille pleine = angle réel de l'axe 6, pointillé = consigne ; matrice moteurs → articulations
    const bx = tall ? w * 0.27 : wm + (w - wm) * 0.5, by = tall ? hm + (h - hm) * 0.5 : h * 0.3, R = Math.min(tall ? (h - hm) * 0.36 : (w - wm) * 0.34, 92), ar = (90 + K.q6d + (K.q6 - K.q6d) * gx) * DEG, ad = (90 + K.q6d) * DEG;
    x.beginPath(); x.arc(bx, by, R, 0, 2 * Math.PI); x.fillStyle = LB.out; x.globalAlpha = 0.14; x.fill(); x.globalAlpha = 1; x.strokeStyle = LB.out; x.lineWidth = 2; x.stroke();
    x.strokeStyle = C.mute; x.lineWidth = 1; for (let k = 0; k < 36; k++) { const f = k * 10 * DEG, r0 = k % 9 ? 0.92 : 0.84; x.beginPath(); x.moveTo(bx + R * r0 * Math.cos(f), by - R * r0 * Math.sin(f)); x.lineTo(bx + R * Math.cos(f), by - R * Math.sin(f)); x.stroke(); }
    for (let k = 0; k < 4; k++) { const f = ar + k * Math.PI / 2 + Math.PI / 4; x.beginPath(); x.arc(bx + R * 0.55 * Math.cos(f), by - R * 0.55 * Math.sin(f), R * 0.06, 0, 2 * Math.PI); x.fillStyle = C.card; x.fill(); x.strokeStyle = LB.out; x.stroke(); }
    x.strokeStyle = C.mute; x.setLineDash([5, 4]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + R * 1.12 * Math.cos(ad), by - R * 1.12 * Math.sin(ad)); x.stroke(); x.setLineDash([]);
    x.strokeStyle = ink; x.lineWidth = 3.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + R * 0.95 * Math.cos(ar), by - R * 0.95 * Math.sin(ar)); x.stroke(); x.beginPath(); x.arc(bx, by, R * 0.09, 0, 2 * Math.PI); x.fillStyle = ink; x.fill();
    const bad = Math.abs(K.e) > 0.05; physTxt(x, 'Bride de l’axe 6, vue de face', bx, by - R - 16, C.mute, C, 11.5, 'center', 700);
    physTxt(x, 'écart : ' + fr(K.e, Math.abs(K.e) < 1 ? 2 : 1) + '°' + (gx > 1 ? ' (grossi 10 fois)' : ''), bx, by + R + 18, bad ? LB.bad : LB.ok, C, 13, 'center', 800);
    const mx = tall ? w * 0.56 : wm + 8, my = tall ? by - 34 : h * 0.3 + R + 62, L = (s, i, col, wt) => physTxt(x, s, mx, my + i * 20, col || ink, C, 12.5, 'left', wt || 600);
    L('De l’arbre à la bride', 0, C.mute, 700); L('q₅ = θ₅ / N₅', 1); L('q₆ = ' + fr(K.i / (K.ap ? S.N6 : 1), K.ap ? 4 : 2) + ' · θ₆ + ' + fr(K.cpl, K.cpl < 0.2 ? 3 : 2) + ' · q₅', 2);
    L(S.comp === 'oui' ? 'compensé : θ₆ retire sa part de q₅' : 'terme en q₅ : le couplage', 3, S.comp === 'oui' ? LB.ok : LB.bad, 700);
  },
  graphs(S, K, C) {
    const H = S.H, W = BV.W, P = i => H.pts(i, S.t), em = Math.max(0.02, ...H.v.map(a => Math.abs(a[3]))), ey = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 400].find(v => v >= em * 1.1) || 400;
    const mm = Math.max(0.1, ...H.v.map(a => Math.abs(a[4]))), my = [0.25, 0.5, 1, 2, 5, 10, 20, 50].find(v => v >= mm * 1.1) || 50, am = Math.max(30, ...H.v.map(a => Math.max(Math.abs(a[0]), Math.abs(a[2])))), ay = [30, 60, 90, 180, 360].find(v => v >= am * 1.05) || 360;
    return [
      { t: 'Angles des deux axes', u: '°', y: ay, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.out, n: 'axe 5', pts: P(0), thin: true }, { c: C.mute, n: 'axe 6 voulu', dash: [5, 4], pts: P(1) }, { c: C.ink, n: 'axe 6 réel', lw: 3, pts: P(2) }] },
      { t: 'Écart de l’axe 6', u: '°', y: ey, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.bad, n: 'réel − voulu', lw: 3, pts: P(3) }] },
      { t: 'Moteur de l’axe 6', u: 'tours', y: my, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.in, n: 'angle du moteur', lw: 3, pts: P(4) }] },
    ];
  },
  vals: (S, K) => [['Cônes primitifs δ₁ · δ₂', fr(K.d1 / DEG, 1) + '° · ' + fr(K.d2 / DEG, 1) + '°'], ['Pignon de sortie pour 1° d’axe 5', fr(K.k, 2) + '°'], ['Couplage : bride pour 1° d’axe 5', fr(K.cpl, K.cpl < 0.2 ? 3 : 2) + '°', S.comp !== 'oui' && K.cpl > 0.5],
    ['Écart de l’axe 6, en ce moment', fr(K.e, Math.abs(K.e) < 1 ? 3 : 1) + '°', Math.abs(K.e) > 0.05], ['Plus grand écart', fr(S.emax, S.emax < 1 ? 3 : 1) + '°', S.emax > 0.05], ['Jeu vu par le pignon de sortie', fr(K.jb, 2) + '°'],
    ['Jeu vu par la bride', K.j6 * 60 < 10 ? fr(K.j6 * 60, 2) + ' min d’angle' : fr(K.j6, 2) + '°', K.j6 * 60 > 3], ['Rendement des deux engrènements', frInt(BV.eta[0] ** 2 * 100) + ' à ' + frInt(BV.eta[1] ** 2 * 100) + ' %']],
  notes: (S, K) => '<p class="pm-note">Schéma de principe : les nombres de dents, le rapport et le jeu du vrai poignet ne sont pas publiés par le constructeur.</p>'
    + (S.comp !== 'oui' && S.mvt !== '6' && S.A5 > 0 ? `<p class="pm-warn">Sans compensation, la bride tourne de ${fr(K.cpl, K.cpl < 0.2 ? 3 : 2)}° par degré d’axe 5 alors qu’on ne lui demande rien : l’outil vrille.</p>` : '')
    + (S.comp === 'oui' && K.j6 * 60 > 3 ? `<p class="pm-warn">Le couplage est compensé, mais le jeu des dentures reste : ${fr(K.j6 * 60, 1)} min d’angle sur la bride à chaque changement de sens. ${K.ap ? '' : 'Mets le réducteur après le renvoi : il divise ce jeu par N₆.'}</p>` : ''),
  text: {
    voir: (S, K) => `<p>Le poignet vu de dessus, dans l’axe 5. À gauche, l’avant-bras et l’arbre de l’axe 6 (orange), qui vient du moteur. Au centre, le point W où se coupent les axes 4, 5 et 6. À droite, le corps du poignet (bleu) : il pivote autour de W quand l’axe 5 tourne.</p>
      <ul><li>Le pignon orange entraîne une <b>roue libre</b> (grise, au-dessus) qui tourne sur l’axe 5 sans y être liée. Elle entraîne à son tour le pignon bleu, dans l’axe de la bride. Le mouvement a tourné deux fois de 90° : il a traversé l’articulation.</li>
      <li>Fais bouger <b>l’axe 5 seul</b> : le pignon bleu roule sur la roue libre, donc il tourne, et la bride aussi. Personne n’a commandé l’axe 6, et pourtant il bouge : c’est le <b>couplage</b>.</li>
      <li><b>Avec compensation</b>, la baie fait tourner le moteur 6 en sens inverse, juste ce qu’il faut (graphe du bas) : la bride ne bouge plus.</li></ul>
      <p>Le cadran montre la bride de face : aiguille pleine pour l’angle réel, pointillé pour l’angle voulu.</p>
      <p>« Cônes primitifs » trace les cônes sur lesquels les roues roulent sans glisser : leurs sommets sont tous en W.</p>`,
    lois: (S, K) => `<h4>Cônes primitifs</h4><p>Arbres à 90° : tan δ₁ = Z₁ / Z₂ = ${BV.Z1} / ${S.Z2}, soit δ₁ = <b>${fr(K.d1 / DEG, 1)}°</b> pour le pignon et δ₂ = 90° − δ₁ = ${fr(K.d2 / DEG, 1)}° pour la roue. Les sommets des cônes doivent coïncider en W : c’est ce qu’on règle au montage, avec des cales.</p>
      <h4>Le couplage</h4><p>Pignon de sortie : b = θ · Z₁ / Z₃ + q₅ · Z₂ / Z₃. Le second terme vient du roulement du pignon sur la roue libre : ${fr(K.k, 2)}° par degré d’axe 5.</p>
      <p>${K.ap ? `Réducteur après le renvoi : q₆ = b / N₆. Le couplage est divisé par ${S.N6} : <b>${fr(K.cpl, 3)}°</b> par degré.` : `Réducteur avant le renvoi : q₆ = b, avec θ = θ<sub>moteur</sub> / N₆. Le couplage arrive entier sur la bride : <b>${fr(K.cpl, 2)}°</b> par degré.`}</p>
      <h4>La compensation</h4><p>La baie connaît q₅. Elle commande θ = (b voulu − q₅ · Z₂ / Z₃) · Z₃ / Z₁. Écrite pour tout le poignet, la relation entre moteurs et articulations est une matrice <b>triangulaire</b> : l’axe 4 agit sur les axes 5 et 6, l’axe 5 sur l’axe 6, jamais l’inverse.</p>
      <h4>Le jeu</h4><p>Jeu le long du cercle primitif : j<sub>t</sub> = j<sub>n</sub> / cos α = ${fr(S.jn / Math.cos(BV.al * DEG), 0)} µm. En angle : j<sub>θ</sub> = 360 · j<sub>t</sub> / (π · d). Deux engrènements à la suite : <b>${fr(K.jb, 2)}°</b> sur le pignon de sortie (module ${BV.mod}, ${BV.Z3} dents), soit ${K.j6 * 60 < 10 ? fr(K.j6 * 60, 2) + ' min d’angle' : fr(K.j6, 2) + '°'} sur la bride. La compensation n’y peut rien : le jeu change de côté à chaque inversion.</p>
      <p class="pm-note">Formules du jeu et rendement (98 à 99 % par engrènement) : KHK, <i>Gear Technical Reference</i>. Son exemple d’engrenage du commerce a ${frInt(BV.jn0 * 1000)} µm de jeu au module 2 ; un poignet de robot est réglé bien plus serré, valeur non publiée. Nombres de dents et module : ceux du modèle de l’atelier, pas ceux d’un robot réel.</p>`,
    robot: (S, K, c) => `<p>${c.robot && /LR Mate|6 axes/.test(c.robot) ? 'Dans ' + c.robot + ', les' : 'Dans un 6 axes, les'} moteurs des axes 5 et 6 sont dans l’avant-bras, loin du poignet : le poignet reste petit et léger, et il passe partout. Le prix : il faut amener le mouvement jusqu’à la bride en traversant l’axe 5.</p>
      <h4>Pourquoi des roues coniques</h4><p>Elles tournent le mouvement de 90° dans très peu de place. Sur les gros robots, trois arbres creux concentriques courent le long de l’avant-bras, un par axe du poignet ; sur les petits, des courroies amènent le mouvement aux renvois.</p>
      <h4>Où mettre le réducteur</h4><p>Presque toujours <b>après</b> le renvoi, dans la tête du poignet : l’arbre tourne vite et transmet peu de couple, les roues coniques sont petites, et leur jeu comme le couplage sont divisés par le rapport. Essaie « Réducteur avant » pour voir ce qu’on évite.</p>
      <h4>Dans la commande</h4><p>Le couplage se corrige une fois pour toutes, dans le passage des angles des moteurs aux angles des articulations, avant le MGD. Si le coefficient est mal identifié, l’axe 6 dérive quand l’axe 5 bouge : c’est un des défauts que l’étalonnage du robot corrige.</p>
      <h4>Ordres de grandeur</h4><p>Sur un LR Mate 200iD, les axes 5 et 6 tournent à ${BV.w5} et ${frInt(BV.w6)} °/s et tiennent ${fr(BV.M5, 1)} et ${fr(BV.M6, 1)} N·m. Sa transmission exacte n’est pas décrite dans le manuel : ce labo montre le principe, pas le plan.</p>`,
  },
});
// Jeu total vu par le pignon de sortie (degrés) : deux engrènements, j_θ = 360·j_t / (π·d), j_t = j_n / cos α (denture droite)
function bvJeu(S) { return 2 * 360 * (S.jn / 1000 / Math.cos(BV.al * DEG)) / (Math.PI * BV.mod * BV.Z3); }

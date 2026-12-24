// ===== Labo : frein de maintien à manque de courant =====
// Modèle : bobine R, inductance L(x) = L0·g0 / (g0 + x) (x : entrefer entre armature et électroaimant, g0 : entrefer équivalent du fer),
// flux λ = L·i, dλ/dt = u − R·i ; force de l'électroaimant F = ½·i²·|dL/dx| = λ² / (2·L0·g0) ; ressorts précontraints ; armature de masse m entre deux butées ;
// couple de friction = μ · (F ressorts − F aimant) · r moyen · 2 faces. Vitesse positive : le bras monte ; la charge tire toujours vers le bas (vitesse négative).
// wm : vitesse (tr/min) où l'essai s'arrête quand rien ne retient le bras, celle que ce moteur ne dépasse pas (PM.nmax). Valeurs : ordres de grandeur d'un frein 24 V de petit servomoteur (2,4 N·m).
const FR = { R: 48, L0: 2.4, g0: 1e-4, Fs: 150, k: 4e4, m: 0.04, rm: 0.02, J: 2e-4, Tmot: 3.8, W: 0.16, wm: PM.nmax };
const frL = x => FR.L0 * FR.g0 / (FR.g0 + x), frFs = (S, x) => FR.Fs + FR.k * (S.g * 1e-3 - x);
const frIrel = S => Math.sqrt(2 * FR.L0 * FR.g0 * FR.Fs) / frL(S.g * 1e-3);       // courant qui décolle l'armature
// Le bras tombe : moteur coupé, il descend, et le frein ne serre pas (bobine alimentée) ou pas assez. Pendant les quelques millisecondes où il va serrer, ce n'est pas une chute
const frFall = S => S.om < -0.5 && S.mot === 'non' && S.cap < S.TL && (S.sw === 'on' || S.deja || S.tm !== null);
// Nouvelle commande de la bobine : l'instant, l'angle et la chaleur de départ, et si l'armature est déjà où elle doit aller (alors il n'y a pas de temps de réponse à mesurer)
const frCmd = S => { S.tsw = S.t; S.a0 = S.ang || 0; S.E0 = S.E || 0; S.fin = false; S.tm = null; S.deja = S.sw === 'on' ? S.x <= 0 : S.x >= S.g * 1e-3; };
physMake('frein', {
  nav: 'Frein de maintien', t: 'Comment serre un frein à manque de courant', s: 'Électroaimant contre ressorts · temps de réponse · couple de maintien',
  but: 'Clique <b>Desserrer, puis tourner</b> : le courant attire l’armature, le disque se libère et l’arbre tourne. Sans courant, les ressorts serrent le frein.',
  btn: 'L’électroaimant qui décolle l’armature, les ressorts qui la plaquent, le courant de la bobine, le bras qui tombe si on se trompe',
  keys: ['org_frein', 'frein_electroaimant', 'frein_armature', 'frein_disque', 'frein_ressort', 'frein_colonnette', 'frein_moyeu', 'frein_garniture'], slow: 20, slows: [1, 5, 20, 100],
  init: () => ({ U: 24, g: 0.25, TL: 1, n0: 0, mu: 0.4, sw: 'off', mot: 'oui', ext: 'var', _st: 'clamp', H: physHist(FR.W) }),
  sliders: [
    { k: 'U', t: 'Tension de la bobine <b>U</b>', min: 0, max: 30, step: 0.5, f: v => fr(v, 1) + ' V' },
    { k: 'g', t: 'Entrefer <b>g</b> (usure)', min: 0.15, max: 0.7, step: 0.01, f: v => fr(v, 2) + ' mm' },
    { k: 'TL', t: 'Couple de la charge', min: 0, max: 3.5, step: 0.1, f: v => fr(v, 1) + ' N·m' },
    { k: 'n0', t: 'Vitesse voulue <small>(− : il descend)</small>', min: -3000, max: 3000, step: 100, f: v => frInt(v) + ' tr/min' },
    { k: 'mu', t: 'Frottement <b>μ</b> de la garniture', min: 0.08, max: 0.5, step: 0.01, f: v => fr(v, 2) },
  ],
  modes: [{ k: 'sw', t: 'Bobine', o: [['off', 'Coupée'], ['on', 'Sous tension']] }, { k: 'mot', t: 'Moteur', o: [['oui', 'Il tient l’axe'], ['non', 'Coupé']] }, { k: 'ext', t: 'À la coupure', o: [['var', 'Varistance (rapide)'], ['diode', 'Diode seule (lent)']] }],
  acts: [['Arrêt d’urgence', S => { S.sw = 'off'; S.mot = 'non'; frCmd(S); }]],
  tog: [['flux', 'Flux magnétique'], ['f', 'Forces'], ['noms', 'Noms']],
  pre: [['Desserrer, puis tourner', { U: 24, g: 0.25, TL: 1, n0: 1500, mu: 0.4, sw: 'on', mot: 'oui', _st: 'clamp' }], ['Couper : il serre', { U: 24, g: 0.25, TL: 1, n0: 0, mu: 0.4, sw: 'off', mot: 'oui', ext: 'var', _st: 'rel' }],
    ['Arrêt d’urgence en montée', { U: 24, g: 0.25, TL: 1, n0: 3000, mu: 0.4, sw: 'off', mot: 'non', ext: 'var', _st: 'rel' }], ['Arrêt d’urgence en descente', { U: 24, g: 0.25, TL: 1, n0: -3000, mu: 0.4, sw: 'off', mot: 'non', ext: 'var', _st: 'rel' }],
    ['Garniture usée : il ne desserre plus', { U: 24, g: 0.6, TL: 1, n0: 0, mu: 0.4, sw: 'on', mot: 'oui', _st: 'clamp' }], ['Garniture grasse : il glisse', { U: 24, g: 0.25, TL: 1.5, n0: 0, mu: 0.12, sw: 'off', mot: 'non', _st: 'clamp' }],
    ['Tension trop faible (17 V)', { U: 17, g: 0.25, TL: 1, n0: 0, mu: 0.4, sw: 'on', mot: 'oui', _st: 'clamp' }], ['Desserré, moteur coupé : le bras tombe', { U: 24, g: 0.25, TL: 1, n0: 0, mu: 0.4, sw: 'on', mot: 'non', _st: 'clamp' }],
    ['Coupure lente (diode)', { U: 24, g: 0.25, TL: 1, n0: 0, mu: 0.4, sw: 'off', mot: 'oui', ext: 'diode', _st: 'rel' }]],
  leg: [[LB.bad, 'force de l’électroaimant'], [LB.ok, 'force des ressorts'], ['#C77B30', 'bobine (cuivre)'], ['#8A5A2B', 'garnitures de friction']],
  reset(S) {
    const rel = S._st === 'rel'; S.x = rel ? 0 : S.g * 1e-3; S.v = 0; S.lam = rel ? FR.L0 * S.U / FR.R : 0; S.om = rel ? S.n0 * Math.PI / 30 : 0;
    S.ang = 0; S.t = 0; S.E = 0; S.tsw = 0; S.tm = null; S.tp = -1; S.Tb = 0; S.H.clear();
    frCmd(S); S.i = S.lam / frL(S.x); S.Fm = S.lam * S.lam / (2 * FR.L0 * FR.g0); S.Fsv = frFs(S, S.x); S.cap = 0; S.Tmv = 0;
  },
  change(S, k) { if (!['view', 'slow', 'cut'].includes(k)) S.fin = false; if (k === 'sw') frCmd(S); if (k === 'g' && S.x > 0) S.x = S.g * 1e-3; },
  step(S, dt) {
    if (S.fin) return;
    const h = 2e-5, n = Math.max(1, Math.round(dt / h)), g = S.g * 1e-3;
    for (let k = 0; k < n; k++) {
      const L = frL(S.x), i = S.lam / L, u = S.sw === 'on' ? S.U : i > 1e-4 ? (S.ext === 'var' ? -60 : -0.7) : 0;
      S.lam = Math.max(0, S.lam + (u - FR.R * i) * h);
      const Fm = S.lam * S.lam / (2 * FR.L0 * FR.g0), Fs = frFs(S, S.x), a = (Fs - Fm) / FR.m;
      S.v += a * h; S.x += S.v * h;
      if (S.x <= 0) { S.x = 0; if (S.v < 0) S.v = 0; } if (S.x >= g) { S.x = g; if (S.v > 0) S.v = 0; }
      if (S.tm === null && !S.deja && (S.sw === 'on' ? S.x === 0 : S.x === g) && S.t > S.tsw) S.tm = S.t - S.tsw;
      const Nn = S.x >= g ? Math.max(0, Fs - Fm) : 0, cap = S.mu * Nn * FR.rm * 2, Tm = S.mot === 'oui' ? clamp(S.TL - 0.05 * (S.om - S.n0 * Math.PI / 30), -FR.Tmot, FR.Tmot) : 0, Td = Tm - S.TL;
      if (Math.abs(S.om) < 0.05 && Math.abs(Td) <= cap) { S.om = 0; S.Tb = Math.abs(Td); }
      else { const sg = Math.abs(S.om) < 0.05 ? Math.sign(Td) : Math.sign(S.om), o1 = S.om + (Td - sg * cap) / FR.J * h; S.om = o1 * S.om < 0 ? 0 : o1; S.Tb = cap; S.E += cap * Math.abs(S.om) * h; }
      S.ang += S.om * h; S.t += h; S.cap = cap; S.Fm = Fm; S.Fsv = Fs; S.i = S.lam / frL(S.x); S.Tmv = Tm;
      if (S.t - S.tp >= 4e-4) { S.tp = S.t; S.H.push(S.t, [S.i, Math.min(Fm, 600), Fs, S.om * 30 / Math.PI]); }
      if (S.om * 30 / Math.PI <= -FR.wm && frFall(S)) { S.fin = true; return; }
    }
  },
  calc(S) { const g = S.g * 1e-3; return { clamp: S.x >= g, rel: S.x <= 0, slip: S.x >= g && Math.abs(S.om) > 0.5, irel: frIrel(S), cap0: S.mu * FR.Fs * FR.rm * 2, fall: frFall(S), fight: S.x >= g && S.mot === 'oui' && Math.abs(S.Tmv) > 3.5 }; },
  scene(x, w, h, S, K, C) {
    const u = Math.min(w / 310, h / 250), ox = w / 2 + 6 * u, cy = h / 2, [st, ed, dk] = lbSteel(C), v = 40 * S.g, d = S.x / (S.g * 1e-3) * v, xm = -40;
    const R = (xl, xr, r1, r2, col, str) => [1, -1].forEach(sg => { const y = sg > 0 ? cy - r2 * u : cy + r1 * u; x.fillStyle = col; x.fillRect(ox + xl * u, y, (xr - xl) * u, (r2 - r1) * u); if (str) { x.strokeStyle = str; x.lineWidth = 1; x.strokeRect(ox + xl * u, y, (xr - xl) * u, (r2 - r1) * u); } });
    const aR = xm - d, aL = aR - 14, th = 46 - v, dL = -100 + (v - d) / 2, dR = dL + th, lin = Math.max(2, (th - 12) / 2), hot = K.slip ? Math.min(1, S.cap * Math.abs(S.om) / 300) : 0;
    // Arbre (rayures qui défilent quand il tourne), moyeu cannelé
    x.fillStyle = C.dark ? '#AEB5BD' : '#CDD2D8'; x.fillRect(ox - 150 * u, cy - 14 * u, 285 * u, 28 * u); x.strokeStyle = dk; x.lineWidth = 1; x.strokeRect(ox - 150 * u, cy - 14 * u, 285 * u, 28 * u);
    x.save(); x.beginPath(); x.rect(ox - 150 * u, cy - 14 * u, 285 * u, 28 * u); x.clip(); x.strokeStyle = dk; x.globalAlpha = 0.35; x.lineWidth = 2;
    for (let k = 0; k < 9; k++) { const ph = ((S.ang / (2 * Math.PI) + k / 9) % 1 + 1) % 1, yy = cy - 14 * u + ph * 28 * u; physSeg(x, ox - 150 * u, yy, ox + 135 * u, yy); } x.restore();
    R(-108, -52, 14, 24, st, ed);
    // Flasque fixe (face de friction), disque et garnitures, armature, corps de l'électroaimant, bobine, ressorts
    R(-122, -100, 26, 100, st, ed);
    R(dL + lin, dR - lin, 24, 84, dk); const lc = hot ? `rgb(${Math.round(138 + 110 * hot)},${Math.round(90 + 40 * hot)},43)` : '#8A5A2B'; R(dL, dL + lin, 40, 84, lc); R(dR - lin, dR, 40, 84, lc);
    R(aL, aR, 30, 96, C.dark ? '#8F98A3' : '#8A939E', ed);
    R(xm, xm + 92, 28, 100, st, ed); R(xm + 10, xm + 62, 48, 76, '#C77B30'); R(xm, xm + 46, 82, 94, C.card);
    [1, -1].forEach(sg => { const y0 = cy - sg * 88 * u, x0 = ox + aR * u, x1 = ox + (xm + 46) * u, n = 9; x.strokeStyle = LB.ok; x.lineWidth = 2; x.beginPath(); x.moveTo(x0, y0); for (let k = 1; k < n; k++) x.lineTo(x0 + (x1 - x0) * k / n, y0 + (k % 2 ? -5 : 5) * u); x.lineTo(x1, y0); x.stroke(); });
    for (let k = 0; k < 5; k++) for (let j = 0; j < 9; j++) { [1, -1].forEach(sg => { physDisc(x, ox + (xm + 14 + j * 5.5) * u, cy - sg * (52 + k * 5) * u, 1.6 * u, 'rgba(255,255,255,.35)'); }); }
    // Flux : boucle autour de la bobine, à travers l'armature
    if (S.show.flux && S.i > 0.01) { x.save(); x.strokeStyle = C.encre; x.globalAlpha = Math.min(0.9, S.i / 0.5); x.lineWidth = 1.6; x.setLineDash([5, 6]); x.lineDashOffset = -performance.now() / 40; x.lineJoin = 'round';
      [1, -1].forEach(sg => [[38, 80, 77], [42, 78.5, 71]].forEach(([r1, r2, xb]) => { x.beginPath(); [[xm + xb, r1], [aR - 7, r1], [aR - 7, r2], [xm + xb, r2]].forEach(([px, pr], k) => { const X = ox + px * u, Y = cy - sg * pr * u; k ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); x.stroke(); })); x.restore(); }
    // Forces sur l'armature : l'aimant tire vers la droite (en haut), les ressorts poussent vers la gauche (en bas)
    if (S.show.f) { const y1 = cy - 62 * u, y2 = cy + 62 * u, Lm = Math.min(S.Fm, 420) / 420 * 60 * u, Ls = S.Fsv / 420 * 60 * u;
      if (Lm > 3) physArrow(x, ox + (aL - 4) * u, y1, ox + (aL - 4) * u + Lm, y1, LB.bad, 4, 11); physArrow(x, ox + (aR + 4) * u, y2, ox + (aR + 4) * u - Ls, y2, LB.ok, 4, 11); }
    // Couple de friction et sens de rotation, sur le bout d'arbre
    if (Math.abs(S.om) > 0.5) { const s = Math.sign(S.om); physArrow(x, ox + 118 * u, cy + s * 24 * u, ox + 118 * u, cy - s * 24 * u, C.mute, 3, 10); physTxt(x, frInt(S.om * 30 / Math.PI) + ' tr/min', ox + 118 * u, cy + 40 * u, C.mute, C, 12); }
    const ink = C.encre;
    physTxt(x, K.rel ? 'DESSERRÉ' : K.clamp ? (K.slip ? 'SERRÉ · il glisse' : 'SERRÉ') : 'armature en mouvement', ox - 20 * u, cy - 116 * u, K.rel ? LB.ok : K.slip ? LB.bad : ink, C, 14, 'center', 800);
    physTxt(x, S.sw === 'on' ? `bobine sous ${fr(S.U, 0)} V` : 'bobine coupée', ox + 80 * u, cy - 116 * u, S.sw === 'on' ? '#C77B30' : C.mute, C, 12, 'center', 700);
    if (S.show.noms) { const t = (s, px, pr, al) => physTxt(x, s, ox + px * u, cy + pr * u, ink, C, 11.5, al || 'center');
      t('flasque fixe', -128, 112, 'center'); t('disque', (dL + dR) / 2, 96); t('armature', (aL + aR) / 2 + 2, 110); t('électroaimant', xm + 50, 112); t('bobine', xm + 36, 62); t('arbre du moteur', 80, 0);
      if (d < v - 0.5) physTxt(x, 'jeu', (ox + (dR + aL) / 2 * u), cy - 90 * u, C.mute, C, 10.5); else physTxt(x, 'entrefer', ox + (aR + xm) / 2 * u, cy - 104 * u, C.mute, C, 10.5); }
  },
  graphs(S, K, C) {
    const H = S.H, W = FR.W * 1000, nm = Math.max(200, ...H.v.map(a => Math.abs(a[3]))), ny = [200, 500, 1000, 2000, 4000, 8000].find(v => v >= nm) || 8000;
    return [
      { t: 'Courant de la bobine', u: 'A', y0: 0, y1: 0.8, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: '#C77B30', n: 'i', lw: 3, pts: H.pts(0, S.t, 1000) }], lim: [K.irel], limT: 'courant qui décolle l’armature' },
      { t: 'Forces sur l’armature', u: 'N', hr: S.Fm > 600 ? ['électroaimant : ' + frInt(S.Fm) + ' N', LB.bad] : null, y0: 0, y1: 600, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: LB.ok, n: 'ressorts', pts: H.pts(2, S.t, 1000) }, { c: LB.bad, n: 'électroaimant', lw: 3, pts: H.pts(1, S.t, 1000) }] },
      { t: 'Vitesse de l’arbre', u: 'tr/min', y: ny, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: C.ink, n: 'n', lw: 3, pts: H.pts(3, S.t, 1000) }] },
    ];
  },
  vals: (S, K) => [['Courant de la bobine', fr(S.i, 2) + ' A'], ['Puissance dans la bobine', fr(FR.R * S.i * S.i, 1) + ' W'], ['Force de l’électroaimant', frInt(S.Fm) + ' N'], ['Force des ressorts', frInt(S.Fsv) + ' N'],
    ['Couple de maintien possible', fr(S.cap, 2) + ' N·m', K.clamp && S.cap < S.TL && S.mot === 'non'], [S.sw === 'on' ? 'Temps de desserrage' : 'Temps de serrage', S.deja ? '— (déjà ' + (S.sw === 'on' ? 'desserré)' : 'serré)') : S.tm === null ? '…' : frInt(S.tm * 1000) + ' ms'],
    ['Vitesse de l’arbre', frInt(S.om * 30 / Math.PI) + ' tr/min', K.fall], ['Chaleur dans les garnitures', fr(S.E, 1) + ' J']],
  notes: (S, K) => (S.fin ? `<p class="pm-warn">Essai arrêté à ${frInt(FR.wm)} tr/min, la limite d’un moteur de cette taille. Sur un robot, le bras aurait déjà heurté sa butée ou la table.</p>` : K.fall ? '<p class="pm-warn">L’axe part dans le sens de la charge : rien ne le retient. Sur un robot, le bras tombe.</p>' : '')
    + (S.sw === 'off' && S.mot === 'non' && K.clamp && !S.om && S.E - S.E0 > 0.05 ? `<p class="pm-note">Arrêté : l’arbre a encore fait ${fr(Math.abs(S.ang - S.a0) / (2 * Math.PI), 1)} tour${Math.abs(S.ang - S.a0) >= 4 * Math.PI ? 's' : ''} après la coupure, et les garnitures ont absorbé ${fr(S.E - S.E0, 1)} J.${S.n0 > 0 ? ' Le bras montait : la charge aidait à freiner.' : S.n0 < 0 ? ' Le bras descendait : la charge poussait, et il a pris de la vitesse avant que le frein serre.' : ''}</p>` : '')
    + (S.sw === 'on' && !K.rel && S.t - S.tsw > 0.1 ? `<p class="pm-warn">Le frein ne desserre pas : il faudrait ${fr(K.irel, 2)} A pour décoller l’armature, la bobine n’en reçoit que ${fr(S.U / FR.R, 2)} A. ${S.g > 0.4 ? 'Entrefer trop grand : garnitures usées.' : 'Tension trop faible.'}</p>` : '')
    + (K.fight ? '<p class="pm-warn">Le moteur force contre le frein serré : les garnitures chauffent et s’usent, le variateur finit en défaut de surcharge.</p>' : '')
    + (K.clamp && !K.slip && S.sw === 'off' && S.mot === 'non' ? '<p class="pm-note">Aucune énergie n’est consommée : ce sont les ressorts qui tiennent l’axe. C’est une sécurité « positive ».</p>' : ''),
  text: {
    voir: () => `<p>Coupe du frein le long de l’arbre du moteur (tout est de révolution : le haut et le bas montrent les mêmes pièces). Les jeux sont grossis 40 fois.</p>
      <ul><li>Le <b>disque</b> et ses garnitures tournent avec l’arbre (moyeu cannelé) mais peuvent glisser le long de lui.</li>
      <li>L’<b>armature</b>, un disque d’acier qui ne tourne pas, est poussée vers la gauche par les <b>ressorts</b> (vert) : elle pince le disque contre le flasque. Le frein est serré <b>sans courant</b>.</li>
      <li>Quand la <b>bobine</b> est alimentée, le flux (pointillés) traverse l’entrefer et attire l’armature (rouge). Dès que cette force dépasse celle des ressorts, l’armature claque contre l’électroaimant : le disque est libre.</li></ul>
      <p><b>Graphe du haut</b> : le courant ne monte pas d’un coup, la bobine est une inductance. Regarde le petit <b>creux</b> au moment où l’armature bouge : en se fermant, l’entrefer augmente l’inductance. Les techniciens lisent ce creux pour vérifier qu’un frein a bien décollé.</p>
      <p><b>Graphe du milieu</b> : une fois l’armature collée, l’entrefer est nul et la force devient énorme : il suffirait de beaucoup moins de courant pour la tenir.</p>
      <p>Compare « Arrêt d’urgence en montée » et « en descente ». Essaie ensuite « Garniture usée » et « Desserré, moteur coupé ».</p>`,
    lois: (S, K) => `<h4>La bobine</h4><p>u = R · i + dλ/dt, avec λ = L(x) · i. R = ${FR.R} Ω : à 24 V, le courant final est de 0,5 A (12 W). L’inductance dépend de l’entrefer x : L = L₀ · g₀ / (g₀ + x). Plus l’entrefer est petit, plus elle est grande.</p>
      <h4>Force d’un électroaimant</h4><p>F = ½ · i² · |dL/dx| = λ² / (2 · L₀ · g₀). À courant donné, elle varie comme 1 / (g₀ + x)² : elle s’effondre quand l’entrefer grandit. C’est pourquoi un frein usé ne desserre plus : ici il faut <b>${fr(K.irel, 2)} A</b> pour vaincre les ${FR.Fs} N des ressorts avec ${fr(S.g, 2)} mm d’entrefer, et la bobine donne au mieux ${fr(S.U / FR.R, 2)} A.</p>
      <h4>Temps de desserrage</h4><p>Le courant monte comme 1 − e<sup>−t/τ</sup>, avec τ = L / R ≈ ${frInt(frL(S.g * 1e-3) / FR.R * 1000)} ms armature décollée. Le frein desserre quand i atteint le seuil : quelques dizaines de millisecondes. La baie attend ce délai avant de lancer le mouvement.</p>
      <h4>Temps de serrage</h4><p>À la coupure, le flux doit disparaître avant que les ressorts gagnent. Avec une simple diode de roue libre, le courant met longtemps à s’éteindre (τ = L / R, et L est grande armature collée). Une varistance laisse monter une tension inverse d’environ 60 V : le flux tombe plusieurs fois plus vite.</p>
      <h4>Couple de maintien</h4><p>T = μ · F · r<sub>moyen</sub> · 2 faces = ${fr(S.mu, 2)} × ${FR.Fs} N × ${FR.rm * 1000} mm × 2 = <b>${fr(K.cap0, 2)} N·m</b>. Il doit dépasser le couple de la charge ramené au moteur, avec une marge.</p>
      <h4>Énergie d’un arrêt d’urgence</h4><p>À 3 000 tr/min, l’arbre emporte ½ · J · ω² = ${fr(0.5 * FR.J * (100 * Math.PI) ** 2, 1)} J. Si le bras monte, la charge aide à freiner : son travail se retranche. S’il descend, elle pousse : son travail s’ajoute, c’est le pire cas. Avec 1 N·m de charge, les garnitures absorbent environ 4 J en montée et 25 J en descente. Un frein de maintien n’en supporte qu’un nombre limité : ce n’est pas un frein de service.</p>
      <p class="pm-note">Valeurs : ordres de grandeur d’un frein 24 V de petit servomoteur, pas la fiche d’une référence précise.</p>`,
    robot: () => `<p>Chaque axe d’un robot qui peut tomber sous son poids a un frein comme celui-ci, à l’arrière de son moteur, entre le rotor et le codeur.</p>
      <h4>La séquence normale</h4><p>Mise en puissance : le variateur prend l’axe en couple, <b>puis</b> le frein est alimenté, <b>puis</b> le mouvement part. À l’arrêt prolongé : le frein retombe, puis le moteur est relâché. Le frein ne freine jamais un mouvement normal : c’est le moteur qui ralentit le bras.</p>
      <h4>Arrêt d’urgence et coupure de courant</h4><p>Tout est coupé : les ressorts serrent seuls. La norme des robots (ISO 10218) impose que le robot s’arrête et tienne sans énergie. Le ralenti du labo montre la distance parcourue pendant le serrage, puis pendant le freinage. C’est la « distance d’arrêt » que l’on mesure pour placer les barrières, dans le cas le plus long : ici, 0,9 tour de moteur en montée, 2,5 en descente, à 3 000 tr/min.</p>
      <h4>Desserrer à la main</h4><p>Pour dégager quelqu’un ou sortir d’une butée, on peut alimenter un frein seul (boîtier de déblocage). Le bras tombe alors sous son poids : on le soutient d’abord. C’est l’essai « Desserré, moteur coupé ».</p>
      <h4>Contrôle</h4><p>Les baies récentes testent chaque frein : le moteur pousse contre le frein serré avec un couple connu et vérifie que l’axe ne bouge pas.</p>`,
  },
});

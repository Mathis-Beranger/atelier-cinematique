// ===== Labo : vis à billes cannelée (axes 3 et 4 du SCARA) =====
// Cinématique du modèle 3D : angle de l'écrou de vis = q4 + 2π·z / p, angle de l'écrou de cannelure = q4, courroies 16 → 40 dents (× 2,5).
// Sens : filet à droite ; pour que la tige monte (z > 0), l'écrou tourne dans le sens horaire vu de dessus. Les angles sont donc comptés positifs dans ce sens
// (autour de l'axe descendant, comme d3 et la formule de l'atelier : 09_scene.js) ; le schéma et la 3D, dessinés dans un repère à axe montant, tournent de −θ.
// Vis : couple pour monter T = F·(d/2)·tan(λ + ρ), pour retenir T = F·(d/2)·tan(λ − ρ), tan λ = p / (π·d), tan ρ = μ ; rendement direct
// tan λ / tan(λ + ρ), inverse tan(λ − ρ) / tan λ (irréversible si λ < ρ). La cannelure reprend le couple de réaction de la vis.
// Mouvement : loi polynomiale de degré 5 (la « loi en S » de l'atelier). Vis THK BNS 2020 : tige Ø 20, pas 20, diamètre primitif d 20,75 mm
// (catalogue THK) ; moteurs de 0,2 N·m/A : ordre de grandeur.
const VB = { d: 0.02075, belt: 2.5, Kt: 0.2, m0: 0.4, Jn: 4e-5, Jm: 1e-5, z0: 40, A: 120, eb: 0.97 };
const vbS = v => { const t = clamp(v, 0, 1); return [t * t * t * (10 - 15 * t + 6 * t * t), 30 * t * t * (1 - t) * (1 - t), 60 * t * (1 - t) * (1 - 2 * t)]; };
function vbKin(S, t) {
  const u = ((t / S.Tc) % 1 + 1) % 1, D = 0.4 * S.Tc, [s, s1, s2] = u < 0.4 ? vbS(u / 0.4) : u < 0.5 ? [1, 0, 0] : u < 0.9 ? vbS((u - 0.5) / 0.4).map((v, i) => i ? -v : 1 - v) : [0, 0, 0];
  const Z = S.mv !== 'r', Q = S.mv !== 'z', A = VB.A / 1000;
  return { z: Z ? VB.z0 / 1000 + A * s : 0.1, vz: Z ? A * s1 / D : 0, az: Z ? A * s2 / D / D : 0, q: Q ? Math.PI * s : 0, wq: Q ? Math.PI * s1 / D : 0, aq: Q ? Math.PI * s2 / D / D : 0 };
}
function vbDyn(S, t) {
  const k = vbKin(S, t), p = S.p / 1000, lam = Math.atan(p / (Math.PI * VB.d)), rho = Math.atan(S.mu), F = (S.m + VB.m0) * (9.81 + k.az), sg = F * k.vz > 1e-9 ? 1 : -1;
  const wv = k.wq + 2 * Math.PI * k.vz / p, av = k.aq + 2 * Math.PI * k.az / p, Tr = F * VB.d / 2 * Math.tan(lam + sg * rho);
  const Tv = Tr + VB.Jn * av, Tc = -Tr + (2e-4 + S.m * 9e-4 + VB.Jn) * k.aq;      // la cannelure retient la tige : elle rend à la vis son couple de réaction (rotation pure à vitesse constante : les deux puissances s'annulent)
  const Tm3 = Tv / VB.belt / VB.eb + VB.Jm * VB.belt * av, Tm4 = Tc / VB.belt / VB.eb + VB.Jm * VB.belt * k.aq;
  return Object.assign(k, { F, wv, Tv, Tc, Tm3, Tm4, I3: Tm3 / VB.Kt, I4: Tm4 / VB.Kt, lam, rho, P: Tm3 * wv * VB.belt + Tm4 * k.wq * VB.belt });
}
const vbEta = (p, mu) => { const l = Math.atan(p / 1000 / (Math.PI * VB.d)), r = Math.atan(mu); return [Math.tan(l) / Math.tan(l + r), Math.max(0, Math.tan(l - r) / Math.tan(l))]; };
physMake('vis', {
  org: 'vis', nav: 'Vis à billes cannelée', t: 'Comment la tige du SCARA monte et tourne', s: 'Vis à billes et cannelure · couplage des axes 3 et 4 · rendement',
  but: 'L’écrou orange tourne seul : la tige monte et descend. Clique <b>Tourner sans monter : les deux écrous tournent</b> : elle tourne sur place.',
  btn: 'Les deux écrous et leurs courroies, le couplage entre monter et tourner, le rendement de la vis, les courants des deux moteurs',
  keys: ['org_vis', 'vis_ecrou', 'vis_billes', 'cannelure_ecrou', 'roulement_ecrou', 'vis_moteur', 'scara_tige'], slow: 2, slows: [1, 2, 5, 20],
  init: () => ({ m: 2, p: 20, mu: 0.005, Tc: 1.6, mv: 'z', t: 0 }),
  sliders: [
    { k: 'm', t: 'Masse portée <b>m</b>', min: 0, max: 6, step: 0.1, f: v => fr(v, 1) + ' kg' },
    { k: 'Tc', t: 'Durée du cycle', min: 0.5, max: 4, step: 0.1, f: v => fr(v, 1) + ' s' },
    { k: 'p', t: 'Pas de la vis <b>p</b>', min: 4, max: 25, step: 1, f: v => v + ' mm' },
    { k: 'mu', t: 'Frottement <b>μ</b>', min: 0.002, max: 0.2, step: 0.001, f: v => fr(v, 3) },
  ],
  modes: [{ k: 'mv', t: 'Mouvement', o: [['z', 'Monter, descendre'], ['r', 'Tourner l’outil'], ['zr', 'Les deux']] }],
  tog: [['f', 'Forces'], ['noms', 'Noms']],
  pre: [['Monter et descendre', { m: 2, p: 20, mu: 0.005, Tc: 1.6, mv: 'z' }], ['Tourner sans monter : les deux écrous tournent', { m: 2, p: 20, mu: 0.005, Tc: 1.6, mv: 'r' }], ['Prise et dépose', { m: 2, p: 20, mu: 0.005, Tc: 1.2, mv: 'zr' }],
    ['Cadence élevée', { m: 2, p: 20, mu: 0.005, Tc: 0.5, mv: 'z' }], ['Charge de 6 kg', { m: 6, p: 20, mu: 0.005, Tc: 1.6, mv: 'z' }], ['Vis à frottement (μ = 0,15)', { m: 2, p: 20, mu: 0.15, Tc: 1.6, mv: 'z' }], ['Petit pas : autobloquante', { m: 2, p: 5, mu: 0.15, Tc: 2.5, mv: 'z' }]],
  leg: [[LB.in, 'écrou de vis · moteur 3'], [LB.vio, 'écrou de cannelure · moteur 4'], [LB.f, 'forces'], [null, 'rayures : ce qui tourne']],
  step(S, dt) { S.t += dt; },
  calc(S) { const K = vbDyn(S, S.t), [e1, e2] = vbEta(S.p, S.mu); return Object.assign(K, { e1, e2, rev: e2 > 0 }); },
  scene(x, w, h, S, K, C) {
    const u = Math.min(w / 330, h / 440), cx = w / 2, Y0 = h / 2 - 95 * u, [st, ed, dk] = lbSteel(C), ink = C.encre, k = 0.85 * u, yF = Y0 + 290 * u, yT = yF - 14 * u - K.z * 1000 * k, r = 9 * u;
    const sg = -1, qd = sg * K.q, thv = qd + sg * 2 * Math.PI * K.z * 1000 / S.p, thc = qd, P = S.p * k * 1.6;
    // Table, échelle des hauteurs
    x.strokeStyle = C.line; x.lineWidth = 2; physSeg(x, cx - 150 * u, yF, cx + 150 * u, yF);
    x.fillStyle = C.mute; x.font = `600 12px ${C.font}`; x.textAlign = 'left'; x.textBaseline = 'middle';
    for (let z = 0; z <= 200; z += 50) { const y = yF - 14 * u - z * k; x.fillRect(cx + 128 * u, y, 8 * u, 1); x.fillText(z + ' mm', cx + 139 * u, y); }
    physArrow(x, cx + 122 * u, yT + 0.01, cx + 127 * u, yT, C.ink, 2, 6);
    // Tige : gorge hélicoïdale (traits obliques) et cannelures (traits droits) ; elle monte de z et tourne de q4
    const top = yT - 300 * u; x.fillStyle = C.dark ? '#AEB5BD' : '#D5D9DE'; x.fillRect(cx - r, top, 2 * r, yT - top); x.strokeStyle = dk; x.lineWidth = 1; x.strokeRect(cx - r, top, 2 * r, yT - top);
    x.save(); x.beginPath(); x.rect(cx - r, top, 2 * r, yT - top); x.clip(); x.strokeStyle = dk; x.lineWidth = 1.6; x.globalAlpha = 0.75;
    const off = (qd / (2 * Math.PI) % 1) * P; for (let y = yT + off; y > top - P; y -= P) { physSeg(x, cx - r, y, cx + r, y - P / 2); }
    x.globalAlpha = 0.5; for (let j = 0; j < 3; j++) { const a = qd + j * 2 * Math.PI / 3; if (Math.cos(a) > 0) { physSeg(x, cx + r * Math.sin(a), top, cx + r * Math.sin(a), yT); } } x.restore();
    // Bras 2 (fixe) : il porte les deux écrous sur roulements et les deux moteurs
    x.fillStyle = C.dark ? 'rgba(255,255,255,.07)' : 'rgba(20,23,26,.06)'; x.strokeStyle = ed; x.lineWidth = 1; x.beginPath(); x.rect(cx - 150 * u, Y0 - 62 * u, 270 * u, 124 * u); x.fill(); x.stroke();
    const drum = (yc, hh, ww, col, th, n) => { x.fillStyle = col; x.fillRect(cx - ww, yc - hh, 2 * ww, 2 * hh); x.save(); x.beginPath(); x.rect(cx - ww, yc - hh, 2 * ww, 2 * hh); x.clip(); x.strokeStyle = '#fff'; x.globalAlpha = 0.55; x.lineWidth = 2;
      for (let j = 0; j < n; j++) { const a = th + j * 2 * Math.PI / n; if (Math.cos(a) > 0) { physSeg(x, cx + ww * Math.sin(a), yc - hh, cx + ww * Math.sin(a), yc + hh); } } x.restore(); };
    const motor = (sx, yc, col, th, lab, I) => { const mx = cx + sx * 112 * u, pw = 13 * u, nw = 34 * u;
      x.strokeStyle = C.dark ? '#D0D4D9' : '#30353B'; x.lineWidth = 3 * u; x.setLineDash([4 * u, 3 * u]); x.lineDashOffset = -th * VB.belt * 6 * u; physSeg(x, cx + sx * nw, yc, mx, yc); x.setLineDash([]);
      x.fillStyle = col; x.fillRect(mx - pw, yc - 6 * u, 2 * pw, 12 * u); x.fillStyle = st; x.strokeStyle = ed; x.lineWidth = 1; const my = yc - 6 * u - 56 * u; x.fillRect(mx - 20 * u, my, 40 * u, 56 * u); x.strokeRect(mx - 20 * u, my, 40 * u, 56 * u);
      const L = clamp(Math.abs(I) / 6, 0, 1) * 40 * u; x.fillStyle = col; x.globalAlpha = 0.85; x.fillRect(mx - 14 * u, my + 50 * u - L, 28 * u, L); x.globalAlpha = 1;
      if (S.show.noms) { physTxt(x, lab, mx, my - 18 * u, col, C, 12, 'center', 700); physTxt(x, fr(I, 1) + ' A', mx, my - 6 * u, ink, C, 11.5); } };
    motor(-1, Y0 - 30 * u, LB.in, thv, 'moteur 3', K.I3); motor(1, Y0 + 30 * u, LB.vio, thc, 'moteur 4', K.I4);
    drum(Y0 - 30 * u, 6 * u, 34 * u, LB.in, thv, 10); drum(Y0 - 8 * u, 16 * u, 22 * u, LB.in, thv, 6);
    drum(Y0 + 30 * u, 6 * u, 34 * u, LB.vio, thc, 10); drum(Y0 + 8 * u + 0.01, 16 * u, 22 * u, LB.vio, thc, 6); x.clearRect(0, 0, 0, 0);
    // Outil : bride, barre de la pince (vue tourner : sa largeur est sa projection), pièce
    x.fillStyle = st; x.strokeStyle = ed; x.fillRect(cx - 16 * u, yT, 32 * u, 7 * u); const bw = 34 * u * Math.cos(K.q), mh = (8 + S.m * 4) * u;
    x.fillStyle = dk; x.fillRect(cx - Math.abs(bw), yT + 7 * u, 2 * Math.abs(bw), 6 * u); physDisc(x, cx + bw, yT + 10 * u, 3 * u, LB.bad);
    if (S.m > 0) { x.fillStyle = C.dark ? '#6C7783' : '#9AA5B1'; x.fillRect(cx - (10 + S.m * 3) * u, yT + 13 * u, (20 + S.m * 6) * u, mh); x.strokeStyle = ed; x.strokeRect(cx - (10 + S.m * 3) * u, yT + 13 * u, (20 + S.m * 6) * u, mh); }
    if (S.show.f) { const L = K.F / 40 * 46 * u, W = (S.m + VB.m0) * 9.81 / 40 * 46 * u;
      physArrow(x, cx - 44 * u, yT + 12 * u, cx - 44 * u, yT + 12 * u + W, LB.f, 4, 10); physTxt(x, 'poids', cx - 50 * u, yT + 14 * u + W / 2, ink, C, 11, 'right');
      physArrow(x, cx + 44 * u, Y0 - 8 * u, cx + 44 * u, Y0 - 8 * u - Math.sign(L) * Math.max(4, Math.abs(L)), LB.f, 4, 10); physTxt(x, 'effort de la vis ' + frInt(K.F) + ' N', cx + 52 * u, Y0 - 76 * u, ink, C, 11, 'left'); }
    if (S.show.noms) { physTxt(x, 'écrou de vis', cx - 40 * u, Y0 - 46 * u, LB.in, C, 11.5, 'right', 700); physTxt(x, 'écrou de cannelure', cx + 40 * u, Y0 + 48 * u, LB.vio, C, 11.5, 'left', 700); physTxt(x, 'bras 2 (fixe)', cx - 146 * u, Y0 + 53 * u, C.mute, C, 11, 'left'); physTxt(x, 'tige', cx + 14 * u, Y0 + 90 * u, C.mute, C, 11, 'left'); }
  },
  graphs(S, K) {
    const W = 2 * S.Tc, at = tau => vbDyn(S, S.t + tau), pk = VB.A / 1000 / (0.4 * S.Tc) * 1.875 * 2 * Math.PI / (S.p / 1000) * 30 / Math.PI + (S.mv !== 'z' ? 60 / (0.4 * S.Tc) : 0);
    const ik = [S.Tc, S.p, S.m, S.mu, S.mv].join();
    if (!S._im || S._im.k !== ik) { let v = 0.2; for (let i = 0; i < 60; i++) { const d = vbDyn(S, i / 60 * S.Tc); v = Math.max(v, Math.abs(d.I3), Math.abs(d.I4)); } S._im = { k: ik, v }; }
    const im = S._im.v;
    return [
      { t: 'Vitesse des écrous', u: 'tr/min', y: [100, 200, 500, 1000, 2000, 5000, 10000].find(v => v >= pk * 1.05) || 10000, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.in, n: 'écrou de vis', lw: 2.5, f: tau => at(tau).wv * 30 / Math.PI }, { c: LB.vio, n: 'écrou de cannelure', f: tau => at(tau).wq * 30 / Math.PI }] },
      { t: 'Rendement de la vis selon son pas', u: '%', y0: 0, y1: 100, x0: 4, x1: 25, xu: 'mm', noCur: true, s: [{ c: LB.out, n: 'pour monter', lw: 2.5, dot: false, f: p => vbEta(p, S.mu)[0] * 100 }, { c: LB.bad, n: 'quand la charge entraîne', dash: [5, 4], dot: false, f: p => vbEta(p, S.mu)[1] * 100 }], marks: [{ x: S.p, y: K.e1 * 100, c: LB.out }, { x: S.p, y: K.e2 * 100, c: LB.bad }] },
      { t: 'Courant des deux moteurs', u: 'A', y: [0.5, 1, 2, 5, 10, 20, 50].find(v => v >= im * 1.1) || 50, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.in, n: 'moteur 3', lw: 2.5, f: tau => at(tau).I3 }, { c: LB.vio, n: 'moteur 4', f: tau => at(tau).I4 }] },
    ];
  },
  vals: (S, K) => [['Hauteur de l’outil', frInt(K.z * 1000) + ' mm'], ['Angle de l’outil', frInt(K.q / DEG) + '°'], ['Effort dans la vis', frInt(K.F) + ' N'], ['Couple sur l’écrou de vis', fr(K.Tv, 2) + ' N·m'],
    ['Rendement pour monter', frInt(K.e1 * 100) + ' %', K.e1 < 0.5], ['Si on coupe le moteur', K.rev ? 'la tige tombe' : 'la tige reste (autobloquante)'], ['Courant du moteur 3', fr(K.I3, 1) + ' A'], ['Courant du moteur 4', fr(K.I4, 1) + ' A']],
  notes: (S, K) => (S.mv === 'r' ? '<p class="pm-note">L’outil tourne sans monter, et pourtant le moteur 3 tourne : si l’écrou de vis restait immobile, la tige se visserait dedans : elle monterait ou descendrait, selon le sens. La commande fait tourner les deux écrous du même angle.</p>' : '')
    + (!K.rev ? '<p class="pm-warn">Angle d’hélice plus petit que l’angle de frottement : la charge ne peut plus faire tourner l’écrou. La tige tient sans frein, mais plus de la moitié de l’énergie part en chaleur à chaque montée.</p>' : K.e1 < 0.8 ? '<p class="pm-note">Avec un tel frottement (vis à filet trapézoïdal, sans billes), le moteur 3 chauffe et la vis s’use : c’est pourquoi les robots utilisent des vis à billes.</p>' : ''),
  text: {
    voir: () => `<p>Vue de côté du bout du bras 2 d’un SCARA. Une seule <b>tige</b> porte l’outil. Elle est taillée de deux façons à la fois : une gorge en hélice (traits obliques) et des rainures droites (traits verticaux).</p>
      <ul><li><b>Écrou de vis</b> (orange) : des billes roulent dans l’hélice. Il tourne sur place, mené par le moteur 3 et sa courroie. S’il tourne par rapport à la tige, la tige monte ou descend d’un pas par tour.</li>
      <li><b>Écrou de cannelure</b> (violet) : ses billes roulent dans les rainures droites. Il laisse la tige coulisser librement, mais l’oblige à tourner avec lui. C’est le moteur 4.</li></ul>
      <p>Les rayures blanches montrent ce qui tourne. Essaie « Tourner sans monter » : les <b>deux</b> écrous tournent. Les barres de couleur dans les moteurs montrent leur courant.</p>
      <p><b>Graphes</b> : en haut les vitesses des deux écrous, en bas les courants. À l’arrêt, les deux moteurs consomment autant, en sens inverse : le moteur 3 porte le poids, le moteur 4 empêche la tige de tourner. Au milieu, le rendement de la vis selon son pas : glisse « Frottement » de 0,005 (billes) à 0,15 (filet qui frotte).</p>`,
    lois: (S, K) => `<h4>Couplage des deux axes</h4><p>Angle de l’écrou de cannelure = q₄. Angle de l’écrou de vis = q₄ + 2π · z / p. La montée ne dépend que de la <b>différence</b> des deux écrous : z = p · (θ<sub>vis</sub> − θ<sub>cannelure</sub>) / 2π. Filet à droite : les angles sont comptés positifs dans le sens horaire vu de dessus, le sens qui fait monter la tige. Les moteurs tournent 2,5 fois plus vite que les écrous (poulies de 16 et 40 dents).</p>
      <h4>La vis est un plan incliné enroulé</h4><p>Angle d’hélice : tan λ = p / (π · d), d étant le diamètre primitif (centre des billes) : ${S.p} / (π × 20,75), soit λ = ${fr(K.lam / DEG, 1)}°. Frottement : tan ρ = μ, soit ρ = ${fr(K.rho / DEG, 2)}°.</p>
      <p>Couple pour monter : T = F · (d/2) · tan(λ + ρ). Sans frottement, T = F · p / 2π : un pas plus grand demande plus de couple, mais donne plus de vitesse.</p>
      <h4>Rendement</h4><p>Pour monter : η = tan λ / tan(λ + ρ) = <b>${frInt(K.e1 * 100)} %</b>. Quand c’est la charge qui entraîne : η′ = tan(λ − ρ) / tan λ = <b>${frInt(K.e2 * 100)} %</b>. Si λ &lt; ρ, η′ tombe à zéro : la vis est autobloquante, et η est alors inférieur à 50 %.</p>
      <h4>Pourquoi des billes</h4><p>Le roulement remplace le glissement : μ passe d’environ 0,1 à 0,2 (acier sur bronze) à moins de 0,01. Rendement supérieur à 90 %, presque pas d’usure, et pas de jeu si l’écrou est précontraint. Le revers : la vis est réversible, il faut un frein sur le moteur 3.</p>
      <h4>Effort dans la vis</h4><p>F = (m + m<sub>tige</sub>) · (g + a) = <b>${frInt(K.F)} N</b> en ce moment. En portant la tige, l’écrou de vis la pousse aussi à tourner. La cannelure doit retenir tout ce couple. À l’arrêt, le moteur 4 fournit donc autant que le moteur 3, en sens inverse : sans lui, la tige tournerait sur elle-même et descendrait.</p>
      <p class="pm-note">Vis THK BNS 2020 (tige de 20 mm, pas de 20 mm, diamètre primitif 20,75 mm, catalogue THK) ; moteurs de 0,2 N·m par ampère : ordre de grandeur d’un petit SCARA.</p>`,
    robot: (S, K, c) => `<p>C’est le montage des axes 3 et 4 de presque tous les SCARA${c.robot && /SR-3/.test(c.robot) ? ', dont ' + c.robot : ''} : il met les deux moteurs dans le bras, pas au bout de la tige. La masse en mouvement vertical se réduit à la tige et à l’outil.</p>
      <h4>Dans l’atelier</h4><p>La baie fait le découplage à ta place : tu commandes d₃ et q₄ séparément, elle calcule les deux angles d’écrou. Le MGD du SCARA (z = Z₀ − d₃, φ = θ₁ + θ₂ + θ₄) ne voit jamais ce couplage.</p>
      <h4>Cadence</h4><p>Un cycle de prise et dépose type (25 mm de montée, 300 mm de trajet, 25 mm de descente, et retour) se fait en moins d’une demi-seconde. L’accélération verticale dépasse alors g : regarde le courant du moteur 3 avec « Cadence élevée ».</p>
      <h4>Insertion</h4><p>Raide en vertical, la tige permet d’enfoncer une pièce avec un effort contrôlé : le courant du moteur 3 est une mesure de cet effort (à condition que le rendement soit bon et stable, ce que donnent les billes).</p>
      <h4>Entretien</h4><p>Graisser la tige ; contrôler la tension des courroies (une dent sautée décale z et q₄) ; au moindre jeu vertical, l’écrou à billes est usé.</p>`,
  },
});

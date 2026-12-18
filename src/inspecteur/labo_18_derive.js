// ===== Labo : dérive de la pseudo-inverse (plan 3R de l'atelier, trajet fermé répété) =====
// Trois axes pour deux coordonnées de pointe : ẋ = J·q̇ a une infinité de solutions. Solution générale (PHYSIQUE.md § 5.12 et § 9.10) :
//   q̇ = J⁺·(ẋ voulue + K·e) + (I − J⁺·J)·z, avec J⁺ = Jᵀ·(J·Jᵀ)⁻¹ (Lynch & Park [MR] éq. (6.7)) ; e : écart de la pointe à sa consigne.
//   z = 0 : pseudo-inverse seule, vitesses d'axes de norme minimale à chaque instant. Elle n'est pas répétable : un trajet fermé de la pointe ne ramène
//     pas les axes à leur départ (Klein & Huang 1983, repris par [NASA-RED] p. 2) ;
//   z = −k·(q − q_départ) : rappel projeté dans le noyau (gradient de H = ½·‖q − q_départ‖², Liégeois 1977, repris par [BUSS] § 4) ;
//   troisième voie : ajouter une troisième consigne, l'angle de l'outil φ = θ1 + θ2 + θ3, et résoudre le MGI exact (R3.ikPhi) : répétable par construction.
// Constantes. L : longueurs (mm), lues dans R3. c : centre du trajet (mm) ; q0 : posture de départ (°), recalée sur le premier point du trajet ; choisis pour
//   que les trois méthodes restent dans le domaine et les butées de R3 (essais numériques du 2026-12-08 : carré de 120 mm, dérive de 6° par tour sur l'axe 3, butée de l'axe 2 au 23ᵉ tour).
// K (s⁻¹) : gain qui ramène la pointe sur sa consigne ; h : pas de calcul (s) ; W : fenêtre des courbes (s) ; nl : tours montrés sur le graphe de dérive.
// Non sourcés (§ 9.10 : « aucune valeur publiée relue ; à présenter comme des réglages ») : K, le gain k du rappel (curseur), la dérive par tour (calculée ici).
const DR = { L: [R3.L1, R3.L2, R3.L3], c: [180, 20], q0: [60, -70, -60], K: 20, h: 0.002, W: 16, nl: 12 };
function drKin(q) { const L = DR.L, P = [[0, 0]], J = [[], []]; let a = 0; for (let i = 0; i < 3; i++) { a += q[i]; P.push([P[i][0] + L[i] * Math.cos(a), P[i][1] + L[i] * Math.sin(a)]); } const T = P[3]; for (let i = 0; i < 3; i++) { J[0].push(P[i][1] - T[1]); J[1].push(T[0] - P[i][0]); } return { P, T, J }; }
// q̇ = J⁺·v + (I − J⁺·J)·z ; rend aussi la part de noyau (rad/s)
function drRate(J, v, z) {
  const a = J[0].reduce((s, t) => s + t * t, 0), b = J[0].reduce((s, t, i) => s + t * J[1][i], 0), d = J[1].reduce((s, t) => s + t * t, 0), det = Math.max(a * d - b * b, 1e-3);
  const pin = u => { const y = [(d * u[0] - b * u[1]) / det, (a * u[1] - b * u[0]) / det]; return [0, 1, 2].map(i => J[0][i] * y[0] + J[1][i] * y[1]); };
  const pv = pin(v), pz = pin([J[0].reduce((s, t, i) => s + t * z[i], 0), J[1].reduce((s, t, i) => s + t * z[i], 0)]), zn = z.map((x, i) => x - pz[i]);
  return { dq: pv.map((x, i) => x + zn[i]), zn };
}
// Point du trajet pour u dans [0, 1[ : carré ou cercle de taille S.cote, parcouru dans le sens trigonométrique
function drPath(S, u) {
  const h = S.cote / 2, c = DR.c; u -= Math.floor(u); if (S.traj === 'cercle') return [c[0] + h * Math.cos(2 * Math.PI * u), c[1] + h * Math.sin(2 * Math.PI * u)];
  const k = Math.floor(u * 4) % 4, f = u * 4 - Math.floor(u * 4), C = [[h, -h], [h, h], [-h, h], [-h, -h]], A = C[k], B = C[(k + 1) % 4]; return [c[0] + A[0] + (B[0] - A[0]) * f, c[1] + A[1] + (B[1] - A[1]) * f];
}
function drStart(S) {
  let q = DR.q0.map(v => v * DEG); const g = drPath(S, 0); for (let i = 0; i < 60; i++) { const k = drKin(q), d = drRate(k.J, [g[0] - k.T[0], g[1] - k.T[1]], [0, 0, 0]).dq; q = q.map((v, j) => v + d[j]); }          // recale la posture sur le départ
  Object.assign(S, { q, qr: q.slice(), phi: (q[0] + q[1] + q[2]) / DEG, u: 0, lap: 0, t: 0, tp: -1, laps: [[0, 0, 0]], tr: [], wn: 0, zn: 0, err: 0, but: -1 }); S.H.clear();
}
function drStep(S, h) {
  if (S.but >= 0) return; const u1 = S.u + h / S.T, g0 = drPath(S, S.u), g1 = drPath(S, u1), k = drKin(S.q); let dq, zn = [0, 0, 0];
  if (S.meth === 'phi') { const r = [1, -1].map(e => R3.ikPhi(g1[0], g1[1], S.phi, e)).filter(Boolean).map(a => a.map(v => v * DEG)).sort((a, b) => Math.hypot(a[0] - S.q[0], a[1] - S.q[1]) - Math.hypot(b[0] - S.q[0], b[1] - S.q[1]))[0]; dq = r ? r.map((v, i) => (v - S.q[i]) / h) : [0, 0, 0]; }
  else { const r = drRate(k.J, [(g1[0] - g0[0]) / h + DR.K * (g0[0] - k.T[0]), (g1[1] - g0[1]) / h + DR.K * (g0[1] - k.T[1])], S.meth === 'noy' ? S.q.map((v, i) => -S.k * (v - S.qr[i])) : [0, 0, 0]); dq = r.dq; zn = r.zn; }
  S.q = S.q.map((v, i) => v + dq[i] * h); S.wn = Math.hypot(dq[0], dq[1], dq[2]) / DEG; S.zn = Math.hypot(zn[0], zn[1], zn[2]) / DEG; S.err = Math.hypot(g0[0] - k.T[0], g0[1] - k.T[1]); S.t += h; S.u = u1;
  if (S.u >= 1 - 1e-9) { S.u = Math.max(0, S.u - 1); S.lap++; S.laps.push(S.q.map((v, i) => (v - S.qr[i]) / DEG)); }
  S.but = S.q.findIndex((v, i) => v / DEG < R3.joints[i].min || v / DEG > R3.joints[i].max);
  if (S.t - S.tp >= 0.02) { S.tp = S.t; const P = drKin(S.q).P; S.H.push(S.t, [S.q[0] / DEG, S.q[1] / DEG, S.q[2] / DEG, S.wn]); S.tr.push([P[1][0], P[1][1], P[2][0], P[2][1], S.q[1] / DEG, S.q[2] / DEG]); if (S.tr.length > 2400) S.tr.splice(0, 400); }
}
function drRun(S, tours) { const n = Math.round(tours * S.T / DR.h); for (let i = 0; i < n && S.but < 0; i++) drStep(S, DR.h); }
physMake('derive', {
  nav: 'Dérive de la pseudo-inverse', t: 'Même trajet, posture qui change', s: 'Plan 3R redondant · pseudo-inverse · noyau de la jacobienne · répétabilité de la posture',
  btn: 'Le plan 3R refait le même carré : avec la pseudo-inverse sa posture dérive à chaque tour ; un rappel dans le noyau ou un angle d’outil imposé l’en empêche',
  keys: ['equerre'], slow: 1, slows: [1, 4],
  init: () => ({ k: 2, cote: 120, T: 4, meth: 'pinv', traj: 'carre', q: [0, 0, 0], qr: [0, 0, 0], laps: [[0, 0, 0]], tr: [], but: -1, H: physHist(DR.W) }),
  sliders: [
    { k: 'k', t: 'Gain du rappel <b>k</b>', min: 0, max: 10, step: 0.5, f: (v, S) => S.meth === 'noy' ? fr(v, 1) + ' s⁻¹' : '—' },
    { k: 'cote', t: 'Taille du trajet', min: 60, max: 140, step: 10, f: v => v + ' mm' },
    { k: 'T', t: 'Durée d’un tour', min: 2, max: 10, step: 0.5, f: v => fr(v, 1) + ' s' },
  ],
  modes: [{ k: 'meth', t: 'Méthode', o: [['pinv', 'Pseudo-inverse'], ['noy', 'Avec rappel'], ['phi', 'Outil imposé']] }, { k: 'traj', t: 'Trajet', o: [['carre', 'Carré'], ['cercle', 'Cercle']] }],
  acts: [['+ 5 tours', S => drRun(S, 5)], ['Revenir au départ', S => drStart(S)]],
  tog: [['noms', 'Noms'], ['gh', 'Posture de départ'], ['tr', 'Traces des axes']],
  pre: [['Pseudo-inverse : la posture dérive', { meth: 'pinv', traj: 'carre', cote: 120, T: 4, k: 2 }], ['Rappel dans le noyau', { meth: 'noy', traj: 'carre', cote: 120, T: 4, k: 2 }], ['Angle d’outil imposé', { meth: 'phi', traj: 'carre', cote: 120, T: 4, k: 2 }],
    ['Grand carré : dérive plus rapide', { meth: 'pinv', traj: 'carre', cote: 140, T: 4, k: 2 }], ['Cercle', { meth: 'pinv', traj: 'cercle', cote: 140, T: 4, k: 2 }], ['Petit trajet : dérive lente', { meth: 'pinv', traj: 'carre', cote: 60, T: 3, k: 2 }]],
  leg: [[LB.in, 'axe 1'], [LB.f, 'axe 2'], [LB.ok, 'axe 3'], [LB.bad, 'retours au point de départ']],
  reset(S) { drStart(S); },
  change(S, k) { if (k === 'meth' || k === 'traj' || k === 'cote') drStart(S); },
  step(S, dt) { if (!(dt > 0)) return; const n = Math.max(1, Math.ceil(dt / DR.h)); for (let i = 0; i < n; i++) drStep(S, dt / n); },
  calc(S) {
    const k = drKin(S.q), n = S.laps.length, last = S.laps[n - 1], prev = S.laps[Math.max(0, n - 2)], d = last.map((v, i) => v - prev[i]);
    return Object.assign(k, { last, d, dm: Math.hypot(d[0], d[1], d[2]), mar: Math.min(...S.q.map((v, i) => Math.min(v / DEG - R3.joints[i].min, R3.joints[i].max - v / DEG))) });
  },
  scene(x, w, h, S, K, C) {
    const ink = C.dark ? '#fff' : '#14171A', wide = w > h * 1.15, js = Math.max(80, Math.min(wide ? w * 0.4 : w - 90, (wide ? h : h * 0.5) - 76)), jx = wide ? w - js / 2 - 22 : w / 2 + 14, jy = wide ? h / 2 + 4 : h - js / 2 - 40;
    const rw = wide ? w - js - 70 : w - 24, rh = wide ? h - 46 : h - js - 112, u = Math.min(rw / 400, rh / 290), ox = 12 + 110 * u + (rw - 400 * u) / 2, oy = 36 + 205 * u + (rh - 290 * u) / 2, P = p => [ox + p[0] * u, oy - p[1] * u], wa = Math.max(7, 26 * u);
    physTxt(x, 'Le plan 3R, vu de dessus', 14, 16, C.mute, C, 11.5, 'left', 700);
    // Trajet de la pointe, traces du coude et du poignet, posture de départ, bras
    x.strokeStyle = ink; x.lineWidth = 1.4; x.beginPath(); for (let i = 0; i <= 120; i++) { const p = P(drPath(S, i / 120 - 1e-9)); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.closePath(); x.stroke();
    if (S.show.tr) [[0, LB.f], [2, LB.ok]].forEach(([o, col]) => { x.strokeStyle = col; x.globalAlpha = 0.7; x.lineWidth = 1.2; x.beginPath(); S.tr.forEach((r, i) => { const p = P([r[o], r[o + 1]]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke(); x.globalAlpha = 1; });
    if (S.show.gh) lbArm(x, drKin(S.qr).P.map(P), C, { ghost: true });
    lbArm(x, K.P.map(P), C, { w: wa });
    const st = P(drPath(S, 0)); x.beginPath(); x.arc(st[0], st[1], 4, 0, 2 * Math.PI); x.fillStyle = LB.bad; x.fill();
    if (S.show.noms) { physTxt(x, 'départ', st[0] + 9, st[1] + 12, LB.bad, C, 11, 'left', 700); // noms des axes : du côté extérieur du pli du bras
      [['axe 1', 0, LB.in], ['axe 2', 1, LB.f], ['axe 3', 2, LB.ok]].forEach(([s, i, col]) => { const p = P(K.P[i]), a = i ? P(K.P[i - 1]) : null, b = P(K.P[i + 1]), ub = [b[0] - p[0], b[1] - p[1]], nb = Math.hypot(ub[0], ub[1]) || 1; let dx = -ub[0] / nb, dy = -ub[1] / nb;
        if (a) { const na = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1; dx -= (a[0] - p[0]) / na; dy -= (a[1] - p[1]) / na; } const n = Math.hypot(dx, dy); if (n < 0.2) { dx = ub[1] / nb; dy = -ub[0] / nb; } else { dx /= n; dy /= n; }
        const r = wa * (i ? 0.62 : 1.5) + 14, tx = p[0] + dx * r * 1.3, ty = p[1] + dy * r; x.font = `700 11px ${C.font}`; const tw = x.measureText(s).width;
        x.fillStyle = C.dark ? 'rgba(20,23,26,.78)' : 'rgba(255,255,255,.82)'; x.fillRect(tx - tw / 2 - 4, ty - 8, tw + 8, 16); physTxt(x, s, tx, ty, col, C, 11, 'center', 700); }); }
    physTxt(x, 'tour ' + (S.lap + 1), 14, 35, ink, C, 12.5, 'left', 800);
    // Espace des axes : θ3 selon θ2 ; une boucle fermée si la posture est répétable, une spirale qui glisse sinon
    let a2 = S.qr[1] / DEG, b2 = a2, a3 = S.qr[2] / DEG, b3 = a3; S.tr.forEach(r => { if (r[4] < a2) a2 = r[4]; if (r[4] > b2) b2 = r[4]; if (r[5] < a3) a3 = r[5]; if (r[5] > b3) b3 = r[5]; });          // cadre centré sur ce qui a été parcouru
    const R = lbNice(Math.max(20, (b2 - a2) * 0.55 + 5, (b3 - a3) * 0.55 + 5)), c2 = Math.round((a2 + b2) / 20) * 10, c3 = Math.round((a3 + b3) / 20) * 10, g = js / 2 / R, Q = (a, b) => [jx + (a - c2) * g, jy - (b - c3) * g], x0 = jx - js / 2, y0 = jy - js / 2;
    x.fillStyle = C.dark ? '#1F2327' : '#FBFAF8'; x.strokeStyle = ink; x.lineWidth = 1.2; x.beginPath(); x.rect(x0, y0, js, js); x.fill(); x.stroke();
    physTxt(x, 'Dans l’espace des axes', jx, y0 - 13, C.mute, C, 11.5, 'center', 700);
    x.strokeStyle = C.line; x.lineWidth = 1; for (let i = -1; i <= 1; i++) { x.beginPath(); x.moveTo(jx + i * js / 4, y0); x.lineTo(jx + i * js / 4, y0 + js); x.moveTo(x0, jy + i * js / 4); x.lineTo(x0 + js, jy + i * js / 4); x.stroke(); }
    [-1, 0, 1].forEach(i => { physTxt(x, frInt(c2 + i * R) + '°', jx + i * js / 2 * 0.96, y0 + js + 11, C.mute, C, 10.5, i < 0 ? 'left' : i > 0 ? 'right' : 'center'); physTxt(x, frInt(c3 + i * R) + '°', x0 - 5, jy - i * js / 2 * 0.94, C.mute, C, 10.5, 'right'); });
    physTxt(x, 'θ₂', jx + js * 0.25, y0 + js + 11, LB.f, C, 11.5, 'center', 800); physTxt(x, 'θ₃', x0 - 5, jy - js * 0.25, LB.ok, C, 11.5, 'right', 800);
    x.save(); x.beginPath(); x.rect(x0, y0, js, js); x.clip();
    x.strokeStyle = LB.vio; x.lineWidth = 1.5; x.globalAlpha = 0.85; x.beginPath(); S.tr.forEach((r, i) => { const p = Q(r[4], r[5]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke(); x.globalAlpha = 1;
    S.laps.forEach((d, i) => { const p = Q(S.qr[1] / DEG + d[1], S.qr[2] / DEG + d[2]); x.beginPath(); x.arc(p[0], p[1], i ? 3.4 : 4.6, 0, 2 * Math.PI); x.fillStyle = i ? LB.bad : ink; x.fill(); });
    const now = Q(S.q[1] / DEG, S.q[2] / DEG); x.beginPath(); x.arc(now[0], now[1], 4, 0, 2 * Math.PI); x.fillStyle = LB.vio; x.fill(); x.strokeStyle = C.dark ? '#14171A' : '#fff'; x.lineWidth = 1.5; x.stroke();
    x.restore();
    physTxt(x, 'point noir : départ · points rouges : retours', jx, y0 + js + 28, C.mute, C, 10.5, 'center', 500);
    if (S.but >= 0) physTxt(x, 'Axe ' + (S.but + 1) + ' en butée : arrêt', w - 14, 16, LB.bad, C, 12, 'right', 800);
  },
  graphs(S, K, C) {
    const H = S.H, W = DR.W, col = [LB.in, LB.f, LB.ok], n = S.laps.length - 1, a0 = Math.max(0, n - DR.nl), L = S.laps.slice(a0), dm = Math.max(2, ...L.map(d => Math.max(...d.map(Math.abs)))), wm = Math.max(20, ...H.v.map(a => a[3]));
    return [
      { t: 'Angles des trois axes', u: '°', y: 180, x0: -W, x1: 0, xf: physTime('s'), s: col.map((c, i) => ({ c, n: 'axe ' + (i + 1), lw: 2.5, pts: H.pts(i, S.t) })) },
      { t: 'Écart de posture à chaque retour au départ', u: '°', y: lbNice(dm * 1.1), x0: a0, x1: a0 + DR.nl, xf: v => v === a0 ? 'tour ' + frInt(v) : frInt(v), noCur: true, s: col.map((c, i) => ({ c, n: 'axe ' + (i + 1), lw: 2.5, pts: L.map((d, j) => [a0 + j, d[i]]) })),
        marks: L.flatMap((d, j) => d.map((v, i) => ({ x: a0 + j, y: v, c: col[i], r: 3.2 }))) },
      { t: 'Norme des vitesses des axes', u: '°/s', y0: 0, y1: lbNice(wm * 1.05), x0: -W, x1: 0, xf: physTime('s'), s: [{ c: C.ink, n: '‖q̇‖', lw: 2.5, pts: H.pts(3, S.t) }] },
    ];
  },
  vals: (S, K) => [['Tours faits', frInt(S.lap)], ['Écart de posture au dernier retour', K.last.map(v => fr(v, 1)).join(' · ') + '°', Math.hypot(...K.last) > 2], ['Dérive pendant le dernier tour', S.lap ? fr(K.dm, 2) + '°' : '…', S.lap > 0 && K.dm > 0.2],
    ['Angle de l’outil φ', fr(wrap180((S.q[0] + S.q[1] + S.q[2]) / DEG), 1) + '°'], ['Écart de la pointe au trajet', lbMm(S.err)], ['Norme des vitesses ‖q̇‖', fr(S.wn, 1) + ' °/s'],
    ['Part de noyau dans la vitesse', fr(S.zn, 1) + ' °/s'], ['Marge à la butée la plus proche', fr(K.mar, 1) + '°', K.mar < 5]],
  notes: (S, K) => S.but >= 0 ? `<p class="pm-warn">L’axe ${S.but + 1} est arrivé en butée au tour ${S.lap + 1} : le robot s’arrête. Appuie sur « Revenir au départ ».${S.meth === 'pinv' ? ' C’est là que mène une dérive qu’on ne surveille pas.' : ''}</p>`
    : S.meth === 'pinv' ? (S.lap ? `<p class="pm-warn">La pointe refait exactement le même trajet, mais la posture a glissé de ${fr(K.dm, 1)}° pendant le dernier tour. Après ${frInt(S.lap)} tour${S.lap > 1 ? 's' : ''} : ${K.last.map(v => fr(v, 1)).join(' · ')}°.</p>` : '<p class="pm-note">Laisse tourner, ou appuie sur « + 5 tours » : compare la posture à la silhouette de départ.</p>')
    : S.meth === 'noy' ? `<p class="pm-note">Le rappel tire la posture vers celle du départ, sans déranger la pointe : après un tour ou deux, chaque retour se fait au même endroit.${S.k === 0 ? ' Avec k = 0, il n’y a plus de rappel : c’est la pseudo-inverse seule.' : ''}</p>`
    : '<p class="pm-note">L’angle de l’outil est imposé : il y a autant de consignes que d’axes, une seule posture par point. Plus de dérive, mais plus de liberté non plus : regarde la norme des vitesses, elle monte plus haut qu’avec la pseudo-inverse.</p>',
  text: {
    voir: (S, K) => `<p>Le plan 3R trace le même trajet, tour après tour. Il a trois axes pour placer un point : un de trop. La baie doit donc choisir, à chaque instant, comment répartir le mouvement.</p>
      <ul><li><b>Pseudo-inverse</b> : elle prend les vitesses d’axes les plus petites possible. Regarde la silhouette en pointillé (la posture de départ) : à chaque retour au point rouge, le bras n’est plus tout à fait dessus. La posture <b>dérive</b>.</li>
      <li><b>Avec rappel</b> : un ressort virtuel ramène la posture vers celle du départ, dans la seule direction qui ne bouge pas la pointe.</li><li><b>Outil imposé</b> : on fixe aussi l’angle de l’outil. Plus de choix à faire.</li></ul>
      <p>Le carré de droite montre les axes 2 et 3 l’un contre l’autre. Posture répétable : une boucle fermée. Posture qui dérive : une boucle qui glisse, et des points rouges qui s’alignent.</p>
      <p>« + 5 tours » fait avancer d’un coup.</p>`,
    lois: (S, K) => `<h4>Trop d’axes</h4><p>ẋ = J·q̇, avec J de 2 lignes et 3 colonnes. Il existe une direction de vitesses d’axes qui ne bouge pas la pointe : le <b>noyau</b> de J (le mouvement interne).</p>
      <h4>Solution générale</h4><p>q̇ = J⁺·ẋ + (I − J⁺·J)·z, avec J⁺ = Jᵀ·(J·Jᵀ)⁻¹. Le premier terme est la solution de norme minimale. Le second ajoute n’importe quel z, projeté dans le noyau : il ne change pas ẋ.</p>
      <h4>Pourquoi ça dérive</h4><p>La pseudo-inverse choisit le meilleur q̇ <b>instant par instant</b>, sans mémoire. Ce choix dépend de la posture, et la somme de ces petits choix le long d’une boucle ne fait pas zéro : la loi n’est pas intégrable. Ici : ${S.lap && S.meth === 'pinv' ? '<b>' + fr(K.dm, 2) + '°</b> par tour.' : 'quelques degrés par tour sur l’axe 3.'}</p>
      <h4>Le rappel dans le noyau</h4><p>z = −k·(q − q<sub>départ</sub>) : c’est le gradient du critère H = ½·‖q − q<sub>départ</sub>‖². Projeté, il ramène la posture sans toucher à la pointe. On peut mettre un autre critère à la place : distance aux butées, manipulabilité, distance à un obstacle.</p>
      <h4>Une consigne de plus</h4><p>Imposer φ = θ₁ + θ₂ + θ₃ donne trois équations pour trois inconnues : le MGI redevient exact, la posture ne dépend plus du chemin parcouru.</p>
      <p class="pm-note">Formules : Lynch et Park, <i>Modern Robotics</i>, éq. (6.7) ; projecteur du noyau et gradient projeté : Liégeois (1977), repris par Buss. La non-répétabilité de la pseudo-inverse a été montrée par Klein et Huang (1983). Le gain k, le gain K = ${DR.K} s⁻¹ qui tient la pointe sur son trajet et la dérive par tour ne viennent d’aucune publication : ce sont les réglages et les résultats de ce labo.</p>`,
    robot: (S, K) => `<h4>Où l’on rencontre la redondance</h4><p>Les cobots à 7 axes, les robots sur rail ou sur portique, les bras montés sur une base mobile : tous ont plus d’axes que la tâche n’en demande. Même un 6 axes est redondant quand l’outil est de révolution (soudure, fraisage, perçage) : la rotation autour de l’outil est libre.</p>
      <h4>Pourquoi la dérive gêne</h4><p>Une cellule est réglée pour un cycle : câbles, encombrement, distance aux butées. Si la posture change de cycle en cycle, le robot finit par toucher une butée, tendre un câble ou heurter un montage. Laisse tourner la pseudo-inverse assez longtemps : la marge aux butées fond.</p>
      <h4>Ce que font les baies</h4><p>Elles ajoutent une consigne (l’angle du coude sur un 7 axes, appelé angle de bras) ou un critère dans le noyau, pour que la même pose de l’outil redonne toujours la même posture.</p>
      <h4>Dans l’atelier</h4><p>Les leçons du plan 3R montrent le mouvement interne et l’éloignement des butées. Ce labo montre ce qui se passe si l’on ne s’en occupe pas.</p>`,
  },
});

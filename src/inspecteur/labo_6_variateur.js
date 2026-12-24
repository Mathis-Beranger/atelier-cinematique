// ===== Labo : variateur (onduleur triphasé à modulation de largeur d'impulsion) =====
// Même moteur que le labo 1 (PM : R, L, ψ, p, bus de 310 V), commandé à δ = 90° : courant en phase avec la fcem.
// Tension voulue par phase (fondamental) : v = e + R·i + L·di/dt. Chaque bras compare sa consigne (rapport à Udc/2) à une porteuse triangulaire :
// au-dessus, le transistor du haut conduit ; en dessous, celui du bas. Tension d'une phase par rapport au neutre : Udc·(S_k − moyenne des S).
// Le courant est intégré dans R-L contre la fcem, d'un instant de commutation au suivant : ces instants sont calculés (consigne = porteuse), pas cherchés sur une
// grille ; l'ondulation est donc juste à toute fréquence de découpage : Δi = Δu·Δt / L, deux fois plus petite quand la fréquence double.
// zp : périodes de découpage montrées dans les deux premiers graphes quand le tour électrique en compte trop (np > zt) pour qu'on voie les créneaux.
const VA = { k3: 2 * Math.PI / 3, Esw: 2e-4, zp: 24, zt: 60, ns: 200, pre: 0.012 };
function vaWave(S) {
  const key = [S.n, S.I, S.fs, S.inj].join(); if (S.W && S.W.key === key) return S.W;
  const we = PM.p * S.n * Math.PI / 30, Te = S.n ? 2 * Math.PI / Math.abs(we) : 0.02, E = we * PM.psi, th0 = S.n ? 0 : 0.6, fp = S.fs * 1000, H = PM.Udc / 2, cv = we * PM.L * S.I, ru = E + PM.R * S.I;
  const uf = (t, k) => { const a = th0 + we * t - k * VA.k3; return -ru * Math.sin(a) - cv * Math.cos(a); }, fi = (t, k) => -S.I * Math.sin(th0 + we * t - k * VA.k3), fe = (t, k) => -E * Math.sin(th0 + we * t - k * VA.k3);
  // consigne du bras k à l'instant t (s), rapportée à Udc / 2 ; l'harmonique 3 recentre les trois consignes
  const dem = (t, k) => { const v = uf(t, k) / H; if (S.inj !== 'oui') return v; const a = uf(t, 0) / H, b = uf(t, 1) / H, c = uf(t, 2) / H; return v - (Math.max(a, b, c) + Math.min(a, b, c)) / 2; };
  // Tension vraiment reçue par la phase U, moyenne des créneaux sur une période de découpage : la consigne écrêtée à ± 1, moins le neutre. Égale à uf tant que rien ne plafonne
  const ur = t => { const [a, b, c] = [0, 1, 2].map(k => clamp(dem(t, k), -1, 1)); return H * (a - (a + b + c) / 3); };
  const W = { key, Te, we, E, dem, uf, ur, fp, np: Te * fp, t: [], i: [[], [], []], g: [], rip: 0, Vm: Math.hypot(ru, cv) };      // t (s) : instants ; i : courants à ces instants ; g : états des bras (3 bits) de cet instant au suivant
  { let c = 0, s = 0; for (let q = 0; q < 240; q++) { const t = (q + 0.5) * Te / 240, u = ur(t); c += u * Math.cos(we * t); s += u * Math.sin(we * t); } W.Vr = we ? Math.hypot(c, s) / 120 : W.Vm; }      // sa crête (fondamental)
  W.m = W.Vm / H; W.mmax = S.inj === 'oui' ? 2 / Math.sqrt(3) : 1;
  const P0 = -Math.ceil(VA.pre * fp), P1 = Math.ceil(W.np - 1e-9), hm = Te / VA.ns, ic = [0, 1, 2].map(k => fi(P0 / fp, k)), ev = [];
  for (let p = P0; p < P1; p++) {
    ev.length = 0;      // porteuse : +1 aux bouts de la période, −1 au milieu ; le bras k est en haut entre x1 et x2
    for (let k = 0; k < 3; k++) [-1, 1].forEach(sg => { let x = 0.5; for (let q = 0; q < 4; q++) x = 0.5 + sg * (clamp(dem((p + x) / fp, k), -1, 1) + 1) / 4; ev.push([x, sg < 0 ? 1 << k : -(1 << k)]); });
    ev.sort((a, b) => a[0] - b[0]); ev.push([1, 0]); let x0 = 0, g = 0, lo = Infinity, hi = -Infinity;
    for (const [x1, dg] of ev) {
      const dt = (x1 - x0) / fp; if (dt > 1e-12) { const n = Math.ceil(dt / hm), h = dt / n, q = Math.exp(-PM.R * h / PM.L), gm = ((g & 1) + (g >> 1 & 1) + (g >> 2 & 1)) / 3;
        for (let m = 0; m < n; m++) { const t = (p + x0) / fp + m * h; if (t >= -1e-12 && t < Te) { W.t.push(Math.max(t, 0)); W.g.push(g); for (let k = 0; k < 3; k++) W.i[k].push(ic[k]); }
          for (let k = 0; k < 3; k++) ic[k] = ic[k] * q + (PM.Udc * ((g >> k & 1) - gm) - fe(t + h / 2, k)) / PM.R * (1 - q);
          const e = ic[0] - fi(t + h, 0); if (e < lo) lo = e; if (e > hi) hi = e; } }
      g += dg; x0 = x1;
    }
    if (p >= 0 && hi - lo > W.rip) W.rip = hi - lo;                             // crête à crête sur une période de découpage, la plus grande du tour
  }
  // Courbes : consignes et tension moyenne (lisses), courants (au plus deux points par pixel : creux et bosse de chaque tranche)
  const N = 240, L = f => [...Array(N + 1)].map((_, q) => [q * Te / N * 1000, f(q * Te / N)]); W.ptD = [0, 1, 2].map(k => L(t => clamp(dem(t, k), -1.3, 1.3)));
  W.ptI = W.i.map(a => { const n = a.length, b = Math.ceil(n / 700), P = []; if (b < 3) return a.map((v, q) => [W.t[q] * 1000, v]); for (let q = 0; q < n; q += b) { let lo = q, hi = q; for (let r = q; r < Math.min(n, q + b); r++) { if (a[r] < a[lo]) lo = r; if (a[r] > a[hi]) hi = r; } [Math.min(lo, hi), Math.max(lo, hi)].forEach(r => P.push([W.t[r] * 1000, a[r]])); } return P; });
  return S.W = W;
}
const vaU = g => PM.Udc * ((g & 1) - ((g & 1) + (g >> 1 & 1) + (g >> 2 & 1)) / 3);      // tension de la phase U pour l'état g des trois bras
const vaRang = (t, v) => { let a = 0, b = t.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (t[m] <= v) a = m; else b = m - 1; } return a; };
// Porteuse et créneaux entre les instants a et b (s)
function vaVue(W, a, b) {
  const T = [], U = []; for (let q = Math.floor(2 * a * W.fp); q <= Math.ceil(2 * b * W.fp); q++) T.push([q / (2 * W.fp) * 1000, q % 2 ? -1 : 1]);
  let r = vaRang(W.t, a), u = vaU(W.g[r]); U.push([a * 1000, u]); for (r++; r < W.t.length && W.t[r] < b; r++) { const v = vaU(W.g[r]); if (v !== u) { U.push([W.t[r] * 1000, u], [W.t[r] * 1000, v]); u = v; } } U.push([b * 1000, u]);
  return { T, U };
}
physMake('variateur', {
  nav: 'Variateur (MLI)', t: 'Comment le variateur fabrique les courants', s: 'Onduleur à six transistors · modulation de largeur d’impulsion',
  but: 'Clique <b>Découpage rapide : 16 kHz</b> : les dents de scie des courants disparaissent presque. L’ondulation passe de 1,07 A à 0,14 A.',
  btn: 'Les six transistors qui hachent le bus continu, la porteuse et les consignes, la tension en créneaux, le courant lissé par le bobinage',
  keys: ['bornier', 'connecteur', 'cable', 'servo_plaque'], slow: 1000, slows: [100, 1000, 10000],
  init: () => ({ n: 600, I: 6, fs: 2, inj: 'non', tc: 0 }),
  sliders: [
    { k: 'n', t: 'Vitesse du moteur <b>n</b>', min: 0, max: 6000, step: 50, f: v => frInt(v) + ' tr/min' },
    { k: 'I', t: 'Courant voulu <b>I</b> (crête)', min: 0, max: 12, step: 0.1, f: v => fr(v, 1) + ' A' },
    { k: 'fs', t: 'Fréquence de découpage', min: 1, max: 16, step: 1, f: v => v + ' kHz' },
  ],
  modes: [{ k: 'inj', t: 'Harmonique 3 ajouté', o: [['non', 'Non (sinus pur)'], ['oui', 'Oui (+ 15 % de tension)']] }],
  tog: [['cour', 'Courants'], ['vec', 'Vecteur tension'], ['noms', 'Noms']],
  pre: [['Petite vitesse', { n: 300, I: 6, fs: 2, inj: 'non' }], ['Vitesse nominale', { n: 3000, I: 4, fs: 4, inj: 'non' }], ['Découpage lent : 1 kHz', { n: 600, I: 6, fs: 1, inj: 'non' }], ['Découpage rapide : 16 kHz', { n: 600, I: 6, fs: 16, inj: 'non' }],
    ['À l’arrêt, il tient la charge', { n: 0, I: 6, fs: 2, inj: 'non' }], ['Tension au plafond', { n: 5500, I: 8, fs: 8, inj: 'non' }], ['Même point, avec l’harmonique 3', { n: 5500, I: 8, fs: 8, inj: 'oui' }]],
  leg: [[PM_COL.U, 'phase U'], [PM_COL.V, 'phase V'], [PM_COL.W, 'phase W'], [null, 'transistor coloré : il est allumé']],
  step(S, dt) { S.tc += dt; },
  calc(S) {
    const W = vaWave(S), tc = (S.tc % W.Te + W.Te) % W.Te, r = vaRang(W.t, tc), t0 = W.t[r], t1 = r + 1 < W.t.length ? W.t[r + 1] : W.Te, f = t1 > t0 ? (tc - t0) / (t1 - t0) : 0, q = r + 1 < W.t.length ? r + 1 : r;
    // fenêtre des deux premiers graphes : tout le tour électrique, ou zp périodes de découpage autour du curseur
    const zoom = W.np > VA.zt, wz = zoom ? VA.zp / W.fp : W.Te, a = zoom ? Math.min(Math.floor(tc / wz) * wz, W.Te - wz) : 0;
    return { W, tc: tc * 1000, u: tc / W.Te, g: [0, 1, 2].map(k => W.g[r] >> k & 1), i: W.i.map(v => v[r] + f * (v[q] - v[r])), d: [0, 1, 2].map(k => clamp(W.dem(tc, k), -1.3, 1.3)), zoom, a, b: a + wz, sat: W.m > W.mmax + 0.005, Psw: 3 * S.fs * 1000 * VA.Esw * S.I * 2 / Math.PI, fe: Math.abs(W.we) / (2 * Math.PI) };
  },
  scene(x, w, h, S, K, C) {
    const u = Math.min(w / 392, h / 330), cx = w / 2 - 30 * u, cy = h / 2 + 6 * u, ink = C.encre, [, ed] = lbSteel(C), off = C.dark ? '#4A5059' : '#C9CED4', ph = [PM_COL.U, PM_COL.V, PM_COL.W];
    const X = v => cx + v * u, Y = v => cy + v * u, ln = (pts, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))); x.stroke(); };
    // Bus continu : rail +, rail −, condensateur
    ln([[-135, -100], [70, -100]], LB.bad, 3); ln([[-135, 100], [70, 100]], LB.out, 3); ln([[-120, -100], [-120, -8]], C.mute, 2); ln([[-120, 8], [-120, 100]], C.mute, 2); ln([[-134, -8], [-106, -8]], ink, 3); ln([[-134, 8], [-106, 8]], ink, 3);
    physTxt(x, '+', X(-146), Y(-100), LB.bad, C, 16, 'center', 800); physTxt(x, '−', X(-146), Y(100), LB.out, C, 16, 'center', 800);
    if (S.show.noms) { physTxt(x, `bus continu ${PM.Udc} V`, X(-102), Y(0), C.mute, C, 11, 'left'); physTxt(x, 'onduleur', X(-15), Y(-116), C.mute, C, 11.5, 'center', 700); physTxt(x, 'moteur', X(160), Y(-66), C.mute, C, 11.5, 'center', 700); }
    // Trois bras : transistor du haut, transistor du bas, point milieu relié à une phase
    [0, 1, 2].forEach(k => { const lx = -70 + k * 55, on = K.g[k], yo = (k - 1) * 20, c = ph[k];
      ln([[lx, -100], [lx, -72]], on ? c : off, on ? 4 : 2); ln([[lx, -28], [lx, 28]], C.mute, 2); ln([[lx, 72], [lx, 100]], !on ? c : off, !on ? 4 : 2);
      [[-50, on], [50, !on]].forEach(([yc, cond]) => { x.fillStyle = cond ? c : off; x.strokeStyle = cond ? c : ed; x.lineWidth = 1.5; x.beginPath(); x.rect(X(lx - 13), Y(yc - 22), 26 * u, 44 * u); x.fill(); x.stroke();
        physTxt(x, cond ? 'ON' : 'off', X(lx), Y(yc), cond ? '#fff' : C.mute, C, 11, 'center', 800); });
      ln([[lx, yo], [112, yo]], c, 2.5); physDisc(x, X(lx), Y(yo), 3.5 * u, c);
      // Bobine de la phase et point neutre
      x.strokeStyle = c; x.lineWidth = 2.5; x.beginPath(); for (let j = 0; j <= 40; j++) { const px = 112 + j * 1.6, py = yo - Math.abs(Math.sin(j / 40 * Math.PI * 5)) * 7; j ? x.lineTo(X(px), Y(py)) : x.moveTo(X(px), Y(py)); } x.stroke(); ln([[176, yo], [196, yo], [196, 0]], c, 2.5);
      physTxt(x, PM_PH[k], X(144), Y(yo + 9), c, C, 11, 'center', 800);
      // Rapport cyclique du bras, sous lui
      const d = (K.d[k] + 1) / 2; x.fillStyle = off; x.fillRect(X(lx - 13), Y(112), 26 * u, 5 * u); x.fillStyle = c; x.fillRect(X(lx - 13), Y(112), 26 * u * clamp(d, 0, 1), 5 * u); physTxt(x, frInt(clamp(d, 0, 1) * 100) + ' %', X(lx), Y(126), C.mute, C, 10.5);
      if (S.show.cour && Math.abs(K.i[k]) > 0.15) { const L = clamp(Math.abs(K.i[k]) / PM.Imax, 0.12, 1) * 34, s = Math.sign(K.i[k]), mx = 78 + k * 4; physArrow(x, X(mx - s * L / 2), Y(yo - 5), X(mx + s * L / 2), Y(yo - 5), ink, 2.5, 8); }
    });
    physDisc(x, X(196), Y(0), 4 * u, ink);
    if (S.show.noms) { physTxt(x, 'rapport cyclique', X(-98), Y(126), C.mute, C, 10.5, 'right'); physTxt(x, 'neutre', X(204), Y(0), C.mute, C, 10.5, 'left'); }
    // Vecteur tension : les 8 états de l'onduleur (6 sommets + 2 nuls), celui du moment, et la consigne qui tourne
    if (S.show.vec) { const R = 40 * u, ox = X(160), oy = Y(92), V = k => [ox + R * Math.cos(k * Math.PI / 3), oy - R * Math.sin(k * Math.PI / 3)];
      x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); for (let k = 0; k <= 6; k++) { const q = V(k); k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke();
      const vx = (2 * K.g[0] - K.g[1] - K.g[2]) / 2, vy = (K.g[1] - K.g[2]) * Math.sqrt(3) / 2;
      if (vx || vy) physArrow(x, ox, oy, ox + R * vx, oy - R * vy, LB.bad, 3, 9); else { physDisc(x, ox, oy, 4, LB.bad); }
      const D = K.d; physArrow(x, ox, oy, ox + R * (2 * D[0] - D[1] - D[2]) / 4, oy - R * Math.sqrt(3) / 4 * (D[1] - D[2]), ink, 2, 7);
      if (S.show.noms) physTxt(x, 'vecteur tension', ox, oy + R + 12 * u, C.mute, C, 10.5); }
  },
  graphs(S, K, C) {
    const W = K.W, T = W.Te * 1000, xf = Object.assign(v => fr(v, Math.abs(v * 10 % 1) > 1e-6 ? 2 : v % 1 ? 1 : 0) + ' ms', { rond: true }), iy = [1, 2, 5, 10, 15, 20].find(v => v >= S.I * 1.1 + W.rip / 2) || 20, V = vaVue(W, K.a, K.b), x0 = K.a * 1000, x1 = K.b * 1000, z = K.zoom ? ' (zoom : ' + VA.zp + ' périodes)' : '';
    const D = K.zoom ? [0, 1, 2].map(k => ({ f: t => clamp(W.dem(t / 1000, k), -1.3, 1.3) })) : W.ptD.map(pts => ({ pts }));
    return [
      { t: 'Porteuse et consignes' + z, y: 1.3, x0, x1, xf, cur: K.tc, s: [{ c: C.mute, n: 'porteuse', thin: true, dot: false, pts: V.T }, ...D.map((d, k) => Object.assign({ c: PM_COL[PM_PH[k]], n: PM_PH[k], lw: 2.2, dot: false }, d))], marks: [0, 1, 2].map(k => ({ x: K.tc, y: K.d[k], c: PM_COL[PM_PH[k]], r: 4 })), lim: [1, -1], limT: 'au-delà : saturation' },
      { t: 'Tension de la phase U' + z, u: 'V', y: 260, x0, x1, xf, cur: K.tc, s: [{ c: PM_COL.U, n: K.sat ? 'créneaux' : 'créneaux réels', thin: true, dot: false, pts: V.U }, { c: C.ink, n: 'ce que « voit » le moteur', lw: 3, dot: false, f: t => W.ur(t / 1000) }, ...(K.sat ? [{ c: LB.bad, n: 'demandée', dash: [5, 4], dot: false, f: t => W.uf(t / 1000, 0) }] : [])], marks: [{ x: K.tc, y: W.ur(K.tc / 1000), c: C.ink, r: 4 }] },
      { t: 'Courants des trois phases', u: 'A', y: iy, x0: 0, x1: T, xf, cur: K.tc, zones: K.zoom ? [[x0, x1, C.dark ? 'rgba(255,255,255,.08)' : 'rgba(20,23,26,.07)']] : [], s: [0, 1, 2].map(k => ({ c: PM_COL[PM_PH[k]], n: PM_PH[k], dot: false, pts: W.ptI[k] })), marks: [0, 1, 2].map(k => ({ x: K.tc, y: K.i[k], c: PM_COL[PM_PH[k]], r: 4 })) },
    ];
  },
  vals: (S, K) => [['Fréquence des courants', fr(K.fe, 0) + ' Hz'], ['Fréquence de découpage', S.fs + ' kHz'], ['Tension demandée (crête)', frInt(K.W.Vm) + ' V', K.sat], ['Taux de modulation', frInt(K.W.m * 100) + ' % (plafond ' + frInt(K.W.mmax * 100) + ' %)', K.sat],
    ['Ondulation du courant', fr(K.W.rip, 2) + ' A crête à crête'], ['Pertes de commutation', '≈ ' + frInt(K.Psw) + ' W'], ['Bras en ce moment', K.g.map((g, k) => PM_PH[k] + (g ? '+' : '−')).join(' ')], ['Couple voulu', fr(PM_KT * S.I, 2) + ' N·m']],
  notes: (S, K) => (K.sat ? `<p class="pm-warn">La consigne dépasse la porteuse : le bras reste bloqué en haut ou en bas. Il faudrait ${frInt(K.W.Vm)} V, le moteur n’en reçoit que ${frInt(K.W.Vr)}, et le courant se déforme. Il faut ralentir${S.inj === 'oui' ? ' ou défluxer' : ', défluxer, ou gagner 15 % avec l’harmonique 3'}.</p>` : '')
    + (S.fs <= 2 ? '<p class="pm-note">À ' + S.fs + ' kHz, l’ondulation est forte et le moteur siffle (on l’entend : c’est dans la bande audible). Les variateurs de robots découpent plutôt entre 4 et 16 kHz.</p>' : ''),
  text: {
    voir: () => `<p><b>Modèle 3D</b> : suis les flèches blanches. Le courant part de la barre à laquelle la phase est reliée, passe par le transistor <b>allumé</b> et va au moteur, ou en revient. Ce type de transistor (IGBT) ne conduit que dans un sens : dans l’autre, le courant prend la <b>diode</b> montée à côté de lui.</p>
      <p>Le variateur redresse le secteur en une tension continue (le <b>bus</b>, ici 310 V), puis la découpe avec <b>six transistors</b>, deux par phase.</p>
      <ul><li>Dans chaque bras, un seul transistor est allumé à la fois : celui du haut relie la phase au +, celui du bas au −. La phase ne voit donc que <b>tout ou rien</b>.</li>
      <li><b>Graphe du haut</b> : la règle du jeu. Une porteuse en triangle (grise) monte et descend des milliers de fois par seconde. Tant que la consigne d’une phase est au-dessus, son transistor du haut conduit. Une consigne haute donne des créneaux larges : c’est la <b>modulation de largeur d’impulsion</b> (MLI).</li>
      <li><b>Graphe du milieu</b> : la tension réelle de la phase U, en créneaux, et sa moyenne glissante : une sinusoïde, tant que la tension ne plafonne pas.</li>
      <li><b>Graphe du bas</b> : le courant. L’inductance du bobinage ne laisse pas le courant suivre les créneaux : il en garde la moyenne, avec une petite ondulation en dents de scie.</li></ul>
      <p>Le trait vertical est l’instant affiché dans le schéma (très ralenti). Change la fréquence de découpage : l’ondulation du courant change, pas sa forme d’ensemble. Quand les créneaux sont trop serrés, les deux premiers graphes zooment sur la partie grisée du troisième.</p>`,
    lois: (S, K) => `<h4>Tension moyenne d’un bras</h4><p>Si le transistor du haut conduit pendant la fraction α de la période, la tension moyenne du bras vaut α · U<sub>dc</sub>. Avec α = (1 + m · cos θ) / 2, la moyenne est une sinusoïde d’amplitude m · U<sub>dc</sub> / 2.</p>
      <h4>Tension d’une phase</h4><p>Le neutre du moteur flotte à la moyenne des trois bras : u<sub>U</sub> = U<sub>dc</sub> · (S<sub>U</sub> − (S<sub>U</sub> + S<sub>V</sub> + S<sub>W</sub>) / 3). D’où les cinq paliers du graphe : 0, ± U<sub>dc</sub>/3, ± 2U<sub>dc</sub>/3.</p>
      <h4>Ce qu’il faut de tension</h4><p>u = e + R · i + L · di/dt (voir le labo du servomoteur). Ici ${frInt(K.W.Vm)} V crête, soit un taux de modulation de <b>${frInt(K.W.m * 100)} %</b>. Plafond : U<sub>dc</sub>/2 = 155 V en sinus pur ; U<sub>dc</sub>/√3 = 179 V si on ajoute aux trois consignes un même signal de fréquence triple, qui s’annule entre phases.</p>
      <h4>Ondulation du courant</h4><p>Pendant un créneau, le courant varie de Δi ≈ Δu · Δt / L. Elle est donc proportionnelle à U<sub>dc</sub> / (L · f<sub>découpage</sub>) : ici <b>${fr(K.W.rip, 2)} A</b> crête à crête. Doubler la fréquence la divise par deux.</p>
      <h4>Le prix à payer</h4><p>Chaque commutation dissipe un peu d’énergie dans le transistor : pertes ≈ f<sub>découpage</sub> × énergie par commutation × courant, soit environ ${frInt(K.Psw)} W ici. Plus on découpe vite, plus le variateur chauffe. S’y ajoute le <b>temps mort</b> : pour ne jamais court-circuiter le bus, on attend une à deux microsecondes entre l’ouverture d’un transistor et la fermeture de l’autre, ce qui déforme un peu la tension aux passages par zéro du courant.</p>
      <h4>Huit états</h4><p>Trois bras, deux positions : 8 combinaisons, dont 2 nulles (tous en haut, tous en bas). Les 6 autres sont les sommets de l’hexagone. Le variateur fabrique n’importe quel vecteur tension à l’intérieur en alternant très vite entre deux sommets voisins et les états nuls.</p>`,
    robot: (S, K, c) => `<p>Dans la baie ${c.robot ? 'de ' + c.robot.replace(/^le /, 'ce ') : 'du robot'}, il y a un onduleur comme celui-ci <b>par axe</b>, tous alimentés par le même bus continu.</p>
      <h4>La boucle de courant</h4><p>À chaque période de découpage (62 à 250 µs), le variateur mesure deux courants de phase, lit le codeur, calcule les trois consignes et recharge ses compteurs. C’est la boucle la plus rapide du robot : quelques kilohertz de bande passante. Elle fait du moteur une <b>source de couple</b> : T = ${fr(PM_KT, 2)} N·m par ampère.</p>
      <h4>Quand le bras freine</h4><p>Le moteur renvoie de l’énergie : le courant remonte vers le bus par les diodes des transistors et la tension du bus grimpe. Une résistance de freinage la dissipe, ou un autre axe qui accélère la consomme.</p>
      <h4>Arrêt sûr</h4><p>Couper les six commandes de grille suffit à supprimer tout couple (fonction STO, « Safe Torque Off »). STO ne freine pas : le moteur part en roue libre jusqu’à ce que le frein serre. Pour un arrêt d’urgence plus court, le variateur freine d’abord, puis coupe (fonction SS1).</p>
      <h4>Les câbles</h4><p>Des fronts de 300 V en moins d’une microseconde rayonnent : câbles moteur blindés, séparés des câbles de codeur. C’est aussi ce qui fatigue l’isolant des bobinages.</p>`,
  },
});

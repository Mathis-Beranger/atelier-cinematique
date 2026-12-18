// ===== Labo : réducteur cycloïdal RV =====
// Géométrie du modèle 3D (interieurs_proceduraux.py) : 40 broches de rayon 3 mm sur un cercle de 60 mm, disques à 39 lobes, excentricité 1,3 mm,
// 1er étage 34 → 30 dents, vilebrequins à 32 mm du centre ; rapport 1 + 30/34 × 40 = 36,3, sortie dans le sens de l'entrée.
// Efforts : toutes les normales de contact passent par le point de roulement (à e × 40 = 52 mm du centre) ; la charge d'une broche est proportionnelle
// à son bras de levier (hypothèse classique des dentures rigides sans jeu). Raideur, couples : ordres de grandeur d'un RV d'environ 150 mm de diamètre.
const RV = { Np: 40, R: 60, rp: 3, e: 1.3, rc: 32, Zs: 34, Zp: 30, N: 1 + 30 / 34 * 40, K: 49, lm: 0.5, Tn: 167, Ta: 412, eta: 0.85, T0: 0.05, pin: 10 };
const RV_PROF = (() => { const P = [], n = 1560, { Np, R, rp, e } = RV; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, psi = Math.atan2(Math.sin((1 - Np) * t), R / (e * Np) - Math.cos((1 - Np) * t));
  P.push([R * Math.cos(t) - rp * Math.cos(t + psi) - e * Math.cos(Np * t), -R * Math.sin(t) + rp * Math.sin(t + psi) + e * Math.sin(Np * t)]); } return P; })();
const RV_BX = new Float64Array(RV.Np), RV_BY = new Float64Array(RV.Np);
for (let i = 0; i < RV.Np; i++) { const a = i * 2 * Math.PI / RV.Np; RV_BX[i] = RV.R * Math.cos(a); RV_BY[i] = RV.R * Math.sin(a); }
// Forces des 40 broches sur un disque (N) pour l'angle d'excentrique al et le couple de sortie T (N·m) : la moitié du couple par disque
function rvForces(al, T) {
  const { Np, e } = RV, cx = e * Math.cos(al), cy = e * Math.sin(al), px = Np * cx, py = Np * cy, sg = Math.sign(T), L = new Array(Np), U = new Array(Np); let sum = 0, lmax = 1e-9;
  for (let i = 0; i < Np; i++) { const bx = RV_BX[i], by = RV_BY[i], dx = px - bx, dy = py - by, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, m = ((bx - cx) * uy - (by - cy) * ux) / 1000;
    const l = m * sg > 0 ? Math.abs(m) : 0; L[i] = l; U[i] = [ux, uy]; sum += l * l; if (l > lmax) lmax = l; }
  const Fm = sum ? Math.abs(T) / 2 / (sum / lmax) : 0, F = new Array(Np); let n = 0;
  for (let i = 0; i < Np; i++) { F[i] = Fm * L[i] / lmax; if (L[i] > lmax * 0.05) n++; }
  return { F, U, Fm, P: [px, py], n };
}
function rvPinForce(al, T, pin) {
  if (!T) return 0;
  const { Np, e } = RV, cx = e * Math.cos(al), cy = e * Math.sin(al), px = Np * cx, py = Np * cy, sg = Math.sign(T); let sum = 0, lp = 0;
  for (let i = 0; i < Np; i++) { const bx = RV_BX[i], by = RV_BY[i], dx = px - bx, dy = py - by, d = Math.hypot(dx, dy), m = ((bx - cx) * dy - (by - cy) * dx) / (d * 1000);
    if (m * sg > 0) { const l = Math.abs(m); sum += l * l; if (i === pin) lp = l; } }
  return sum ? Math.abs(T) * 0.5 * lp / sum : 0;
}
const rvTw = T => T / RV.K + RV.lm * Math.tanh(T / 5);                 // torsion en minutes d'angle : raideur + jeu perdu (lost motion)
physMake('rv', {
  org: 'rv', nav: 'Réducteur RV (cycloïdal)', t: 'Comment réduit un réducteur RV', s: 'Disques cycloïdaux · partage de la charge entre les broches',
  btn: 'Les disques qui roulent dans les broches, le premier étage, les forces de contact, la raideur comparée à celle d’un harmonique',
  keys: ['org_rv', 'rv_boitier', 'rv_broche', 'rv_disque', 'rv_vilebrequin', 'rv_came', 'rv_aiguilles', 'rv_roue', 'rv_pignon', 'rv_porte_satellites'], slow: 100, slows: [1, 10, 100, 1000],
  init: () => ({ n: 600, T: 167, th: 0 }),
  sliders: [
    { k: 'n', t: 'Vitesse d’entrée <b>n</b>', min: -3000, max: 3000, step: 50, f: v => frInt(v) + ' tr/min' },
    { k: 'T', t: 'Couple de sortie <b>T</b>', min: -420, max: 420, step: 5, f: v => frInt(v) + ' N·m' },
  ],
  tog: [['et1', '1er étage'], ['f', 'Forces'], ['d2', 'Second disque'], ['noms', 'Noms']],
  pre: [['À vide', { n: 600, T: 0 }], ['Charge nominale', { n: 1500, T: 167 }], ['Forte accélération', { n: 600, T: 410 }], ['Il retient la charge', { n: 600, T: -167 }], ['À l’arrêt', { n: 0, T: 167 }]],
  leg: [[LB.in, 'entrée et 1er étage (rapide)'], [LB.out, 'disque cycloïdal'], [LB.fix, 'boîtier et broches (fixes)'], [LB.f, 'forces des broches sur le disque']],
  step(S, dt) { S.th += S.n * 2 * Math.PI / 60 * dt; },
  calc(S) {
    const tho = S.th / RV.N, al = -(RV.Np - 1) * tho, Fo = rvForces(al, S.T), drive = S.T * S.n > 0, f0 = S.n ? RV.T0 * (0.5 + Math.abs(S.n) / 3000) : 0;
    const Tm = S.n === 0 ? Math.abs(S.T) / RV.N : drive ? Math.abs(S.T) / RV.N / RV.eta + f0 : Math.abs(Math.abs(S.T) * RV.eta / RV.N - f0);
    return { tho, al, Fo, Tm, I: Tm / PM_KT, drive, tw: rvTw(S.T), nc: S.n * RV.Np / RV.N };
  },
  scene(x, w, h, S, K, C) {
    const Ro = RV.R + 17, s = Math.min(w, h) * 0.46 / Ro, cx = w / 2, cy = h / 2 + 4, [st, ed, dk] = lbSteel(C), { al, tho } = K, e = RV.e;
    const X = (mx, my) => [cx + s * mx, cy - s * my], circ = (mx, my, r) => { const q = X(mx, my); x.moveTo(q[0] + r * s, q[1]); x.arc(q[0], q[1], r * s, 0, 2 * Math.PI); };
    // Boîtier et ses 40 broches
    x.beginPath(); x.arc(cx, cy, Ro * s, 0, 2 * Math.PI); x.arc(cx, cy, (RV.R + 1.2) * s, 0, 2 * Math.PI, true); x.fillStyle = st; x.fill(); x.strokeStyle = ed; x.lineWidth = 1; x.stroke();
    for (let k = 0; k < 8; k++) { x.beginPath(); circ((RV.R + 11) * Math.cos(k * Math.PI / 4 + 0.39), (RV.R + 11) * Math.sin(k * Math.PI / 4 + 0.39), 2.2); x.fillStyle = dk; x.fill(); }
    // Disques : profil exact, tourné de l'angle de sortie, décalé de e dans la direction de l'excentrique (le second : à l'opposé, d'un demi-lobe)
    const disc = (a, b, col, alpha) => {
      x.save(); x.translate(cx + s * e * Math.cos(a), cy - s * e * Math.sin(a)); x.rotate(-b); x.scale(s, -s); x.beginPath(); RV_PROF.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath();
      x.moveTo(13, 0); x.arc(0, 0, 13, 0, 2 * Math.PI);
      for (let k = 0; k < 3; k++) { const u = k * 2 * Math.PI / 3, v = u + Math.PI / 3; x.moveTo(RV.rc * Math.cos(u) + 9.5, RV.rc * Math.sin(u)); x.arc(RV.rc * Math.cos(u), RV.rc * Math.sin(u), 9.5, 0, 2 * Math.PI); x.moveTo(36 * Math.cos(v) + 8.5, 36 * Math.sin(v)); x.arc(36 * Math.cos(v), 36 * Math.sin(v), 8.5, 0, 2 * Math.PI); }
      x.globalAlpha = alpha; x.fillStyle = col; x.fill('evenodd'); x.restore(); x.globalAlpha = 1;
    };
    if (S.show.d2) disc(al + Math.PI, tho - Math.PI / (RV.Np - 1), C.dark ? '#27405C' : '#9DB9D6', 1);
    disc(al, tho, LB.out, S.show.d2 ? 0.88 : 1);
    for (let i = 0; i < RV.Np; i++) { const a = i * 2 * Math.PI / RV.Np; x.beginPath(); circ(RV.R * Math.cos(a), RV.R * Math.sin(a), RV.rp); x.fillStyle = i === RV.pin ? LB.f : C.dark ? '#C9CED4' : '#E9EBEE'; x.fill(); x.strokeStyle = dk; x.lineWidth = 1; x.stroke(); }
    // Porte-satellites (sortie) : trois colonnes qui traversent les disques, et un repère
    for (let k = 0; k < 3; k++) { const v = tho + k * 2 * Math.PI / 3 + Math.PI / 3; x.beginPath(); circ(36 * Math.cos(v), 36 * Math.sin(v), 6.3); x.fillStyle = st; x.fill(); x.strokeStyle = dk; x.stroke(); }
    // Vilebrequins : arbre (centre fixe sur le porte-satellites) et excentrique (décalé de e, tourne vite)
    for (let k = 0; k < 3; k++) { const u = tho + k * 2 * Math.PI / 3, mx = RV.rc * Math.cos(u), my = RV.rc * Math.sin(u);
      x.beginPath(); circ(mx + e * Math.cos(al), my + e * Math.sin(al), 8); x.fillStyle = LB.in; x.fill();
      x.beginPath(); circ(mx, my, 4.2); x.fillStyle = dk; x.fill();
      const q0 = X(mx, my), q1 = X(mx + 7.2 * Math.cos(al), my + 7.2 * Math.sin(al)); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(q0[0], q0[1]); x.lineTo(q1[0], q1[1]); x.stroke(); }
    // 1er étage : pignon d'entrée (34 dents) et trois roues (30 dents), en transparence
    if (S.show.et1) {
      x.globalAlpha = 0.72; lbGear(x, cx, cy, 15.8 * s, 18 * s, RV.Zs, S.th, 5 * s); x.fillStyle = LB.in; x.fill('evenodd');
      for (let k = 0; k < 3; k++) { const u = tho + k * 2 * Math.PI / 3, ap = u + Math.PI + (RV.Zs * (u - S.th) - Math.PI) / RV.Zp - 0.68 * 2 * Math.PI / RV.Zp, q = X(RV.rc * Math.cos(u), RV.rc * Math.sin(u));
        lbGear(x, q[0], q[1], 13.8 * s, 16 * s, RV.Zp, ap, 4.2 * s); x.fillStyle = C.dark ? '#F6B48A' : '#F29A60'; x.fill('evenodd'); }
      x.globalAlpha = 1;
    }
    { const q = X(0, 0), q1 = X(4.6 * Math.cos(S.th), 4.6 * Math.sin(S.th)); x.beginPath(); x.arc(q[0], q[1], 5 * s, 0, 2 * Math.PI); x.fillStyle = C.dark ? '#AEB5BD' : '#CDD2D8'; x.fill(); x.strokeStyle = dk; x.lineWidth = 3; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q1[0], q1[1]); x.stroke(); }
    { const q0 = X(40 * Math.cos(tho + Math.PI / 2), 40 * Math.sin(tho + Math.PI / 2)), q1 = X(52 * Math.cos(tho + Math.PI / 2), 52 * Math.sin(tho + Math.PI / 2)); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(q0[0], q0[1]); x.lineTo(q1[0], q1[1]); x.stroke(); }
    // Forces : chaque broche chargée pousse le disque vers le point de roulement
    if (S.show.f && Math.abs(S.T) > 1) {
      const Fo = K.Fo, P = X(Fo.P[0], Fo.P[1]), Fref = RV.Ta / 2 / 0.6;
      x.setLineDash([3, 5]); x.strokeStyle = LB.f; x.globalAlpha = 0.55; x.lineWidth = 1;
      Fo.F.forEach((F, i) => { if (F < Fo.Fm * 0.05) return; const a = i * 2 * Math.PI / RV.Np, q = X(RV.R * Math.cos(a), RV.R * Math.sin(a)); x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(P[0], P[1]); x.stroke(); });
      x.setLineDash([]); x.globalAlpha = 1;
      Fo.F.forEach((F, i) => { if (F < Fo.Fm * 0.05) return; const a = i * 2 * Math.PI / RV.Np, L = 30 * F / Fref + 4, bx = RV.R * Math.cos(a), by = RV.R * Math.sin(a), q0 = X(bx - Fo.U[i][0] * L, by - Fo.U[i][1] * L), q1 = X(bx + Fo.U[i][0] * 2.5, by + Fo.U[i][1] * 2.5); physArrow(x, q0[0], q0[1], q1[0], q1[1], LB.f, 2.6, 8); });
      x.beginPath(); x.arc(P[0], P[1], 5, 0, 2 * Math.PI); x.fillStyle = LB.f; x.fill(); x.strokeStyle = C.ink; x.lineWidth = 1.5; x.stroke();
      if (S.show.noms) physTxt(x, 'point de roulement', P[0], P[1] + (P[1] > cy ? 15 : -15), C.dark ? '#fff' : '#14171A', C, 11.5, 'center', 700);
    }
    if (S.n) { const sg = Math.sign(S.n); lbArc(x, cx, cy, (Ro + 5) * s, 2.2, 2.2 + sg * 0.3, LB.out, 3, 10); }
    if (S.show.noms) { physTxt(x, 'sortie ÷ 36,3', cx - (Ro + 6) * s * 0.62, cy - (Ro + 8) * s * 0.84, LB.out, C, 12, 'right', 700); physTxt(x, 'boîtier fixe · 40 broches', cx, cy + (Ro - 7) * s, C.dark ? '#fff' : '#14171A', C, 12); }
  },
  graphs(S, K, C) {
    const w = S.n * 2 * Math.PI / 60, W = S.n ? clamp(2.2 * 60000 / Math.abs(S.n) * RV.N / (RV.Np - 1), 5, 2000) : 1000, Fy = [100, 200, 400, 800, 1600].find(v => v > K.Fo.Fm * 1.1) || 1600;
    const steps = []; K.Fo.F.forEach((F, i) => steps.push([i - 0.5, F], [i + 0.5, F]));
    return [
      { t: 'Force sur la broche jaune', u: 'N', y0: 0, y1: Fy, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: LB.f, n: 'un contact par orbite du disque', lw: 3, f: tau => rvPinForce(-(RV.Np - 1) * (S.th + w * tau / 1000) / RV.N, S.T, RV.pin) }] },
      { t: 'Partage de la charge entre les 40 broches', u: 'N', y0: 0, y1: Fy, x0: -0.5, x1: 39.5, xf: v => 'broche ' + Math.round(v + 0.5 > 39 ? 40 : v + 1.5), noCur: true, s: [{ c: LB.out, n: K.Fo.n + ' broches en charge', lw: 2.5, pts: steps, dot: false }], marks: [{ x: RV.pin, y: K.Fo.F[RV.pin], c: LB.f }] },
      { t: 'Torsion de la sortie selon le couple', u: 'min d’angle', y: 30, x0: -420, x1: 420, xu: 'N·m', noCur: true, s: [{ c: C.mute, n: 'harmonique de même couple', dash: [5, 4], dot: false, f: T => { const a = Math.abs(T); return Math.sign(T) * (a <= 29 ? a / 19.5 : a <= 108 ? 1.49 + (a - 29) / 32 : 3.96 + (a - 108) / 34.9) + 0.5 * Math.tanh(T / 8); } }, { c: LB.out, n: 'RV', lw: 3, dot: false, f: rvTw }], marks: [{ x: S.T, y: K.tw, c: LB.out }] },
    ];
  },
  vals: (S, K) => [['Rapport', '36,3 · même sens'], ['Vitesse de sortie', fr(S.n / RV.N * 6, 1) + ' °/s'], ['Vilebrequins', frInt(K.nc) + ' tr/min'], ['Broches en charge', K.Fo.n + ' sur 40'],
    ['Force maximale sur une broche', frInt(K.Fo.Fm) + ' N'], ['Torsion', fr(K.tw, 1) + ' min d’angle'], ['Couple du moteur', fr(K.Tm, 2) + ' N·m', K.I > PM.Imax], ['Courant du moteur', fr(K.I, 1) + ' A crête', K.I > PM.Imax]],
  notes: (S, K) => (K.I > PM.Imax ? `<p class="pm-warn">Il faudrait ${fr(K.I, 0)} A : le petit servomoteur du labo voisin plafonne à ${PM.Imax} A. Avec ce rapport de 36, il faut un moteur plus gros ; les RV à arbre plein ont plutôt des rapports de 57 à 161.</p>` : '')
    + (Math.abs(S.T) > RV.Tn * 1.05 ? `<p class="pm-note">Au-dessus du couple nominal (${RV.Tn} N·m) : admis seulement pendant les accélérations et les freinages (jusqu’à ${RV.Ta} N·m), et environ le double en arrêt d’urgence.</p>` : ''),
  text: {
    voir: () => `<p>Vue de face, boîtier ouvert. Le mouvement passe par <b>deux étages</b>.</p>
      <ul><li><b>1er étage</b> (orange, en transparence) : le pignon de l’arbre moteur, 34 dents, entraîne trois roues de 30 dents. Chaque roue est calée sur un <b>vilebrequin</b>.</li>
      <li><b>2e étage</b> : chaque vilebrequin porte un excentrique (disque orange, décalé de 1,3 mm). Les trois excentriques tournent ensemble et font <b>orbiter</b> le disque bleu sans le laisser tourner librement.</li>
      <li>Le disque a <b>39 lobes</b> et roule dans <b>40 broches</b> fixes. À chaque orbite, il se retrouve décalé d’un lobe : il a tourné de 1/39 de tour. Il emmène les vilebrequins, donc le porte-satellites : c’est la sortie (trait blanc).</li>
      <li>Le second disque, derrière, orbite à l’opposé : les forces radiales des deux disques s’annulent presque : il reste un petit couple de basculement, repris par les roulements.</li></ul>
      <p><b>Flèches jaunes</b> : la force de chaque broche sur le disque. Elles visent toutes le même point, le <b>point de roulement</b>, qui fait le tour avec l’excentrique. Change le signe du couple : c’est l’autre moitié des broches qui travaille.</p>
      <p><b>Graphes</b> : en haut, la broche jaune est chargée puis déchargée une fois par orbite ; au milieu, la charge répartie sur les broches à cet instant ; en bas, la torsion de la sortie, comparée à celle d’un réducteur harmonique de même couple.</p>`,
    lois: (S, K) => `<h4>Rapport</h4><p>Étage cycloïdal seul : 40 (le vilebrequin fait 40 tours par rapport au porte-satellites quand la sortie en fait un). Avec le premier étage : N = 1 + (Z<sub>roue</sub> / Z<sub>pignon</sub>) × Z<sub>broches</sub> = 1 + (30/34) × 40 = <b>36,3</b>, dans le sens de l’entrée.</p>
      <h4>Le profil du disque</h4><p>C’est la courbe que décrit une broche vue du disque : une épitrochoïde, décalée du rayon de la broche. Tous les lobes touchent donc une broche en même temps, sans jeu (en théorie).</p>
      <h4>Point de roulement</h4><p>Le disque roule sans glisser sur un cercle de rayon e × 40 = 52 mm : le point de contact de ce roulement est le centre instantané de rotation. Sans frottement, la force d’une broche est normale au profil, et cette normale passe par ce point.</p>
      <h4>Partage de la charge</h4><p>Chaque disque transmet la moitié du couple. Une broche ne peut que pousser : la moitié seulement est chargée. Si les pièces sont rigides, la force de la broche i est proportionnelle à son bras de levier ℓ<sub>i</sub> : F<sub>i</sub> = F<sub>max</sub> · ℓ<sub>i</sub> / ℓ<sub>max</sub>, avec Σ F<sub>i</sub> · ℓ<sub>i</sub> = T/2. Ici <b>${K.Fo.n} broches</b> en charge, au plus <b>${frInt(K.Fo.Fm)} N</b>. C’est ce partage qui rend le RV si résistant aux chocs : un engrenage ordinaire ne travaille que sur une ou deux dents.</p>
      <h4>Raideur et jeu perdu</h4><p>Torsion ≈ T / K, avec K ≈ ${RV.K} N·m par minute d’angle, plus un « jeu perdu » d’environ 1′ autour de zéro (les fabricants le mesurent à ± 3 % du couple nominal). À ${frInt(S.T)} N·m : <b>${fr(K.tw, 1)}′</b>. Un harmonique de même couple (taille 32, courbe pointillée) se tordrait une fois et demie à deux fois plus.</p>
      <p class="pm-note">Géométrie : celle du modèle 3D. Couples et raideur : ceux d’un Nabtesco RV-20E (nominal ${RV.Tn} N·m, ${RV.Ta} N·m en accélération, 49 N·m par minute d’angle). Le rapport et le premier étage du modèle (34 → 30 dents) ressemblent à ceux d’un RV à arbre creux (série RV-C, rapports de 27 à 37) ; un RV-20E, à arbre plein, a un premier étage qui réduit et des rapports de 57 à 161. Les vrais disques sont légèrement retouchés (jeu de fonctionnement) : un peu moins de broches portent.</p>`,
    robot: (S, K, c) => `<p>${c.axe ? `Dans ${c.robot}, ce réducteur est sur l’axe ${c.axe}.` : 'C’est le réducteur des axes qui portent (base, épaule, coude) sur les robots 6 axes moyens et gros. Les petits, comme le LR Mate 200iD, ont six réducteurs harmoniques.'} Il a ses propres gros roulements : il sert à la fois de réducteur et d’articulation.</p>
      <h4>Pourquoi lui, en bas du robot</h4><p>Un arrêt d’urgence bras tendu fait subir à l’axe 2 plusieurs fois son couple nominal. Avec la moitié des broches en prise, le RV l’encaisse. Sa raideur garde l’outil en place : ${fr(K.tw, 1)}′ de torsion, c’est <b>${frInt(Math.abs(K.tw) * AMIN * 700000)} µm</b> au bout d’un bras de 700 mm.</p>
      <h4>Pourquoi l’harmonique, au poignet</h4><p>Le RV est lourd : 4,7 kg pour celui-ci, contre moins d’un kilo pour un harmonique de même couple. Au poignet, chaque gramme coûte du couple à tous les axes d’avant : on y met des harmoniques, légers et creux.</p>
      <h4>Ce que voit le moteur</h4><p>Couple moteur = T / (N · η) + frottement = <b>${fr(K.Tm, 2)} N·m</b> (η ≈ ${frInt(RV.eta * 100)} %). L’inertie du bras, vue du moteur, est divisée par N² ≈ 1 300.</p>
      <h4>Entretien</h4><p>Graisse à renouveler (tous les 3 à 4 ans sur un robot) ; on surveille le jeu en sortie et la teneur en fer de la graisse, qui révèle l’usure des broches.</p>`,
  },
});

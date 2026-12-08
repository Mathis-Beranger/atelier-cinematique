// ===== Labo : réducteur harmonique (onde de déformation) =====
// Géométrie du modèle 3D : flexspline 60 dents, couronne 62, rapport 30, sortie en sens inverse. Raideur, hystérésis et couples : catalogue Harmonic Drive,
// CSF-17 de rapport 30 (raideur en trois pentes K1, K2, K3 en N·m par minute d'angle ; perte par hystérésis 3′ ; nominal Tn, crête répétée Tr, crête momentanée Tm,
// cliquet Trat ; voir docs/PHYSIQUE.md § 1.2). Modèle d'hystérésis de type Dahl ; erreur cinématique à 2 périodes par tour d'entrée, cf. Tuttle & Seering.
const HD = { Zf: 60, Zc: 62, N: 30, K: [0.99, 1.28, 1.95], T1: 3.9, T2: 12, h: 1.5, Th: 1.5, Tn: 8.8, Tr: 16, Tm: 30, Trat: 100, w0: 0.7, eta: 0.8, T0: 0.03 };
const hdTw = T => { const a = Math.abs(T), s = Math.sign(T), t1 = HD.T1 / HD.K[0], t2 = t1 + (HD.T2 - HD.T1) / HD.K[1]; return s * (a <= HD.T1 ? a / HD.K[0] : a <= HD.T2 ? t1 + (a - HD.T1) / HD.K[1] : t2 + (a - HD.T2) / HD.K[2]); };
const hdEk = th => 0.5 * Math.sin(2 * th) + 0.12 * Math.sin(4 * th + 1);        // erreur cinématique, minutes d'angle
physMake('hd', {
  org: 'hd', nav: 'Réducteur harmonique', t: 'Comment réduit un réducteur harmonique', s: 'Onde de déformation · 2 dents d’écart · raideur et hystérésis',
  btn: 'La flexspline qui s’ovalise et recule de 2 dents par tour, sa raideur de ressort, son hystérésis, le courant moteur qu’il faut',
  keys: ['org_hd', 'hd_couronne', 'hd_flexspline', 'hd_came', 'hd_roulement_souple', 'hd_moyeu_entree'], slow: 100, slows: [1, 10, 100, 1000],
  init: () => ({ n: 600, T: 8, alt: 'non', th: 0, td: 0, z: 0, Tc: 8, tr: [] }),
  sliders: [
    { k: 'n', t: 'Vitesse d’entrée <b>n</b>', min: -3000, max: 3000, step: 50, f: v => frInt(v) + ' tr/min' },
    { k: 'T', t: 'Couple de charge <b>T</b>', min: -40, max: 40, step: 0.5, f: v => fr(v, 1) + ' N·m' },
  ],
  modes: [{ k: 'alt', t: 'Charge', o: [['non', 'Constante'], ['oui', 'Alternée (± T)']] }],
  tog: [['noms', 'Noms'], ['dent', 'Dent suivie'], ['zone', 'Zones d’engrènement']],
  pre: [['À vide', { n: 600, T: 0, alt: 'non' }], ['Charge nominale', { n: 2000, T: 9, alt: 'non' }], ['Trace la boucle d’hystérésis', { n: 600, T: 14, alt: 'oui' }],
    ['Petits couples : le ressort mou', { n: 300, T: 3, alt: 'oui' }], ['À l’arrêt, il tient la charge', { n: 0, T: 9, alt: 'non' }], ['Surcharge', { n: 600, T: 24, alt: 'non' }]],
  leg: [[LB.in, 'générateur d’onde (entrée, rapide)'], [LB.out, 'flexspline (sortie, lente)'], [LB.fix, 'couronne (fixe)'], [LB.f, 'dent suivie']],
  step(S, dt, dr) {
    S.th += S.n * 2 * Math.PI / 60 * dt; S.td += dr;
    const Tn = S.alt === 'oui' ? S.T * Math.sin(2 * Math.PI * 0.35 * S.td) : S.Tc + (S.T - S.Tc) * Math.min(1, dr * 5), d = Tn - S.Tc;
    S.z = clamp(S.z + d / HD.Th * (1 - S.z * Math.sign(d)), -1, 1); S.Tc = Tn;
    S.tr.push([S.Tc, hdTw(S.Tc) + HD.h * S.z]); if (S.tr.length > 260) S.tr.shift();
  },
  calc(S) {
    const tw = hdTw(S.Tc) + HD.h * S.z, wo = -S.n / HD.N, drive = S.Tc * S.n > 0, f0 = S.n ? HD.T0 * (0.5 + Math.abs(S.n) / 3000) : 0;
    const Tm = S.n === 0 ? Math.abs(S.Tc) / HD.N : drive ? Math.abs(S.Tc) / HD.N / HD.eta + f0 : Math.abs(Math.abs(S.Tc) * HD.eta / HD.N - f0);
    return { tw, wo, drive, Tm, I: Tm / PM_KT, eta: drive && Math.abs(S.Tc) > 0.2 ? Math.abs(S.Tc) / HD.N / Tm : null, ek: hdEk(S.th), fw: Math.abs(S.n) / 30 };
  },
  scene(x, w, h, S, K, C) {
    const Rs = Math.min(w * 0.46, h * 0.46), cx = w / 2, cy = h / 2 + 4, [st, ed, dk] = lbSteel(C), thw = S.th, thf = -S.th / HD.N + (K.tw + K.ek) * AMIN * 40;   // écart de sortie grossi 40 fois
    const r0 = 0.752, ht = 0.024, w0 = 0.022, P = (r, a) => [cx + r * Rs * Math.cos(a), cy - r * Rs * Math.sin(a)];
    const def = (r, phi) => P(r + w0 * Math.cos(2 * (phi - thw)), phi - w0 / (2 * r0) * Math.sin(2 * (phi - thw)));
    // Couronne fixe : 62 dents intérieures
    lbGear(x, cx, cy, 0.803 * Rs, 0.777 * Rs, HD.Zc, Math.PI / 2 - 0.34 * 2 * Math.PI / HD.Zc); x.moveTo(cx + Rs, cy); x.arc(cx, cy, Rs, 0, 2 * Math.PI);
    x.fillStyle = st; x.fill('evenodd'); x.strokeStyle = ed; x.lineWidth = 1; x.stroke();
    for (let k = 0; k < 8; k++) { const [bx, by] = P(0.91, k * Math.PI / 4 + 0.39); x.beginPath(); x.arc(bx, by, Rs * 0.022, 0, 2 * Math.PI); x.fillStyle = dk; x.fill(); }
    // Zones d'engrènement : aux deux bouts du grand axe
    if (S.show.zone) [0, Math.PI].forEach(o => { x.beginPath(); x.arc(cx, cy, 0.79 * Rs, -(thw + o) - 0.3, -(thw + o) + 0.3); x.strokeStyle = LB.f; x.globalAlpha = 0.5; x.lineWidth = Rs * 0.075; x.stroke(); x.globalAlpha = 1; });
    // Flexspline : anneau mince déformé, 60 dents extérieures
    const p = 2 * Math.PI / HD.Zf; x.beginPath();
    for (let i = 0; i < HD.Zf; i++) [[0, 0], [0.2, ht], [0.5, ht], [0.7, 0]].forEach(([f, d], j) => { const q = def(r0 + d, thf + (i + f) * p + Math.PI / 2); i || j ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); });
    x.closePath(); for (let i = 0; i <= 120; i++) { const q = def(r0 - 0.03, -i * Math.PI / 60); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
    x.fillStyle = LB.out; x.fill('evenodd');
    if (S.show.dent) { x.beginPath(); [[0, 0], [0.2, ht], [0.5, ht], [0.7, 0]].forEach(([f, d], j) => { const q = def(r0 + d, thf + f * p + Math.PI / 2); j ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); x.fillStyle = LB.f; x.fill(); x.strokeStyle = LB.f; x.lineWidth = 2; x.stroke();
      const q = def(r0 - 0.015, thf + 0.35 * p + Math.PI / 2); x.beginPath(); x.arc(q[0], q[1], Rs * 0.012, 0, 2 * Math.PI); x.fill(); }
    // Roulement souple : billes entre la came et la flexspline
    for (let i = 0; i < 22; i++) { const a = thw * 0.46 + i * 2 * Math.PI / 22, q = def(0.682, a); x.beginPath(); x.arc(q[0], q[1], Rs * 0.036, 0, 2 * Math.PI); x.fillStyle = C.dark ? '#AEB5BD' : '#E3E6EA'; x.fill(); x.strokeStyle = dk; x.lineWidth = 1; x.stroke(); }
    // Came elliptique (générateur d'onde) et son arbre
    x.beginPath(); for (let i = 0; i <= 120; i++) { const q = def(0.642, i * Math.PI / 60); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.closePath(); x.fillStyle = LB.in; x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1;
    { const [ax, ay] = P(0.6, thw), [bx, by] = P(-0.6, thw); x.strokeStyle = '#fff'; x.globalAlpha = 0.7; x.setLineDash([6, 6]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
    x.beginPath(); x.arc(cx, cy, 0.17 * Rs, 0, 2 * Math.PI); x.fillStyle = C.dark ? '#AEB5BD' : '#CDD2D8'; x.fill(); x.strokeStyle = dk; x.stroke();
    { const [ax, ay] = P(0.03, thw), [bx, by] = P(0.16, thw); x.strokeStyle = dk; x.lineWidth = 3; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); }
    // Repère de la couronne (fixe) pour voir reculer la flexspline
    { const [ax, ay] = P(0.83, Math.PI / 2), [bx, by] = P(0.97, Math.PI / 2); x.strokeStyle = C.ink; x.lineWidth = 2; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); }
    // Sens de rotation : entrée (rapide) et sortie (lente, inverse) ; couple de charge
    if (S.n) { const s = Math.sign(S.n); lbArc(x, cx, cy, 0.4 * Rs, 0.5, 0.5 + s * 1.5, '#fff', 3, 10); lbArc(x, cx, cy, 1.05 * Rs, 2.2, 2.2 - s * 0.3, LB.out, 3, 10); }
    if (S.show.noms) {
      physTxt(x, 'couronne fixe · 62 dents', cx, cy - 0.9 * Rs + (h < 420 ? 10 : 0), C.dark ? '#fff' : '#14171A', C, 12);
      physTxt(x, 'entrée', cx, cy + 0.27 * Rs, '#fff', C, 12, 'center', 700);
      physTxt(x, 'flexspline · 60 dents', cx, cy + 0.9 * Rs, C.dark ? '#fff' : '#14171A', C, 12);
      physTxt(x, 'sortie ÷ 30', cx - 1.02 * Rs * Math.cos(0.9), cy - 1.1 * Rs * Math.sin(0.9) + 2, LB.out, C, 12, 'right', 700);
    }
  },
  graphs(S, K, C) {
    const w = S.n * 2 * Math.PI / 60, W = S.n ? clamp(1.25 * 60000 / Math.abs(S.n), 5, 2000) : 1000, phi = -S.th / HD.N + Math.PI / 2 + 0.35 * 2 * Math.PI / HD.Zf;
    return [
      { t: 'Dent suivie : déplacement radial', u: 'mm', y: 1, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: LB.f, n: 'vers la couronne (+)', lw: 3, f: tau => HD.w0 * Math.cos(2 * (phi - S.th - w * tau / 1000)) }], lim: [HD.w0 * 0.75], limT: 'en prise avec la couronne' },
      { t: 'Torsion de la sortie selon le couple', u: 'min d’angle', y: 32, x0: -40, x1: 40, xu: 'N·m', noCur: true, s: [{ c: C.mute, n: 'montée', thin: true, dot: false, f: T => hdTw(T) + HD.h }, { c: C.mute, n: 'descente', thin: true, dash: [4, 3], dot: false, f: T => hdTw(T) - HD.h },
        { c: LB.out, n: 'parcours', lw: 3, pts: S.tr, dot: false }], marks: [{ x: S.Tc, y: K.tw, c: LB.out }] },
      { t: 'Écart d’angle en sortie', u: 'min d’angle', y: [2, 4, 8, 16, 32].find(v => v > Math.abs(K.tw) + 0.7) || 32, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: LB.vio, n: 'erreur cinématique', thin: true, f: tau => hdEk(S.th + w * tau / 1000) }, { c: LB.out, n: 'torsion', thin: true, f: () => K.tw },
        { c: C.ink, n: 'total', lw: 3, f: tau => K.tw + hdEk(S.th + w * tau / 1000) }] },
    ];
  },
  vals: (S, K) => [['Rapport', '30 · sens inversé'], ['Vitesse de sortie', fr(K.wo * 6, 1) + ' °/s'], ['Couple en sortie', fr(S.Tc, 1) + ' N·m', Math.abs(S.Tc) > HD.Tr], ['Couple du moteur', fr(K.Tm, 2) + ' N·m'],
    ['Courant du moteur', fr(K.I, 1) + ' A crête'], ['Rendement', K.eta === null ? '—' : frInt(K.eta * 100) + ' %'], ['Torsion', fr(K.tw, 1) + ' min d’angle'], ['Soit, à 300 mm de l’axe', frInt(Math.abs(K.tw) * AMIN * 300000) + ' µm']],
  notes: (S, K) => (Math.abs(S.Tc) > HD.Tr ? `<p class="pm-warn">Au-delà du couple de crête répété (${HD.Tr} N·m) : la flexspline fatigue vite. ${HD.Tm} N·m est la limite tolérée en collision ou en arrêt d’urgence, un nombre limité de fois. Vers ${HD.Trat} N·m, les dents sautent (« cliquet ») : le réducteur est à changer.</p>` : '')
    + (!K.drive && S.n && Math.abs(S.Tc) > 0.5 ? '<p class="pm-note">Couple et vitesse de sortie de signes opposés : c’est la charge qui entraîne, le moteur retient. Le réducteur est réversible.</p>' : ''),
  text: {
    voir: () => `<p>Vue de face, comme si on regardait dans le réducteur depuis le moteur. Trois pièces seulement.</p>
      <ul><li><b>Orange</b> : le générateur d’onde, une came <b>elliptique</b> calée sur l’arbre du moteur. Le trait pointillé est son grand axe.</li>
      <li><b>Bleu</b> : la flexspline, un anneau d’acier mince à 60 dents. Les billes la poussent : elle prend la forme de la came et touche la couronne aux deux bouts du grand axe (zones jaunes). Sa déformation est grossie pour être visible : en vrai, moins d’un millimètre.</li>
      <li><b>Gris</b> : la couronne, rigide et fixe, 62 dents.</li></ul>
      <p>Quand la came fait un tour, les deux zones d’engrènement font un tour aussi. Comme la flexspline a 2 dents de moins, elle se retrouve décalée de 2 dents : elle a tourné de 2/60 = 1/30 de tour, <b>dans l’autre sens</b>. Suis la dent jaune et le trait noir en haut.</p>
      <p><b>Graphe du haut</b> : la dent jaune monte vers la couronne deux fois par tour d’entrée : c’est « l’onde » qui donne son nom au réducteur. <b>Graphe du milieu</b> : sous le couple, la sortie se tord comme un ressort ; choisis « Alternée » pour voir la boucle d’hystérésis se tracer. <b>Graphe du bas</b> : l’écart d’angle que voit le bras.</p>`,
    lois: (S, K) => `<h4>Rapport</h4><p>N = Z<sub>f</sub> / (Z<sub>c</sub> − Z<sub>f</sub>) = 60 / (62 − 60) = <b>30</b>, sortie inversée. Pour un rapport 100, il faudrait 200 et 202 dents : c’est pour cela que les dents réelles sont minuscules.</p>
      <h4>Déformation</h4><p>Un point de la flexspline à l’angle φ se déplace de w = w₀ · cos 2(φ − θ) vers l’extérieur, θ étant l’angle de la came : deux bosses, donc deux cycles de flexion par tour d’entrée, soit <b>${frInt(K.fw)} Hz</b> à ${frInt(Math.abs(S.n))} tr/min. Cette fatigue fixe les couples à ne pas dépasser ; la durée de vie, elle, est celle du roulement souple : environ 7 000 h au couple nominal, et elle varie comme l’inverse du cube du couple moyen.</p>
      <h4>Raideur en trois pentes</h4><p>La torsion n’est pas proportionnelle au couple : le ressort est mou aux petits couples (peu de dents en prise), puis se raidit. Ici K₁ = ${fr(HD.K[0], 2)}, K₂ = ${fr(HD.K[1], 2)}, K₃ = ${fr(HD.K[2], 2)} N·m par minute d’angle, avec des cassures à ${fr(HD.T1, 1)} et ${HD.T2} N·m. À ${fr(S.Tc, 1)} N·m : <b>${fr(K.tw, 1)}′</b>.</p>
      <h4>Hystérésis</h4><p>Le frottement entre les dents retient une partie de la torsion : à couple nul, la sortie ne revient pas exactement à zéro. La largeur de la boucle (ici ${fr(2 * HD.h, 0)}′) est la « perte par hystérésis » des catalogues. Il n’y a en revanche pas de jeu : les dents restent toujours en contact.</p>
      <h4>Erreur cinématique</h4><p>Même à vide, la sortie n’est pas exactement à θ/30 : les défauts de forme donnent une petite ondulation, surtout à 2 périodes par tour d’entrée (courbe violette, environ ± 0,5′).</p>
      <h4>Rendement</h4><p>Couple moteur = T / (N · η) + frottement à vide. Le frottement à vide ne dépend pas de la charge : le rendement, ${K.eta === null ? 'de 70 à 80 % en charge' : '<b>' + frInt(K.eta * 100) + ' %</b> ici'}, s’effondre aux petits couples.</p>
      <p class="pm-note">Valeurs du catalogue Harmonic Drive pour un CSF-17 de rapport 30 : nominal ${fr(HD.Tn, 1)} N·m, crête répétée ${HD.Tr}, crête momentanée ${HD.Tm}, cliquet ${HD.Trat}. Le même en rapport 50 est 2,4 fois plus raide et deux fois plus fort.</p>`,
    robot: (S, K, c) => `<p>${c.axe ? `Dans ${c.robot}, ce réducteur est sur l’axe ${c.axe}.` : 'C’est le réducteur des poignets, des SCARA et des cobots.'} Il est compact, creux au centre (les câbles y passent) et sans jeu.</p>
      <h4>Ce que voit le moteur</h4><p>Pour ${fr(Math.abs(S.Tc), 1)} N·m à l’articulation, le moteur fournit <b>${fr(K.Tm, 2)} N·m</b>, soit <b>${fr(K.I, 1)} A</b> crête (0,32 N·m par ampère, le moteur du labo voisin). L’inertie du bras, vue du moteur, est divisée par N² = 900.</p>
      <h4>Ce que voit le bras</h4><p>La torsion de ${fr(K.tw, 1)}′ déplace l’outil de <b>${frInt(Math.abs(K.tw) * AMIN * 300000)} µm</b> à 300 mm. Le codeur est sur le moteur : il ne la voit pas. C’est pourquoi les cobots ajoutent un second codeur en sortie, et pourquoi la répétabilité d’un robot (± 0,01 à 0,02 mm) est bien meilleure que sa précision absolue.</p>
      <h4>Un ressort dans la boucle</h4><p>Moteur, ressort, bras : l’ensemble résonne (voir le labo « Asservissement »). C’est cette résonance, pas la puissance du moteur, qui limite les gains du variateur.</p>
      <h4>Mesurer le couple sans capteur</h4><p>Puisque la torsion suit le couple, deux codeurs (moteur et sortie) donnent une estimation du couple à l’articulation, à quelques N·m près à cause de l’hystérésis : certains cobots détectent ainsi un contact.</p>`,
  },
});

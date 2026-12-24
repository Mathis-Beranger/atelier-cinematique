// ===== Labo : réducteur harmonique (onde de déformation) =====
// Géométrie du modèle 3D : flexspline 60 dents, couronne 62, rapport 30, sortie en sens inverse. Raideur, hystérésis et couples : catalogue Harmonic Drive,
// CSF-17 de rapport 30 (raideur en trois pentes K1, K2, K3 en N·m par minute d'angle ; perte par hystérésis 3′ ; nominal Tn, crête répétée Tr, crête momentanée Tm,
// cliquet Trat ; voir docs/PHYSIQUE.md § 1.2). Hystérésis : frottement sec entre les dents, en série avec le ressort (opérateur « jeu ») : la partie élastique
// du couple, Te, suit le couple T avec un retard de ± Tf = h·K1. Torsion = φ(Te) : plus petite quand le couple monte, plus grande quand il descend, h à couple nul.
// La boucle dissipe donc de l'énergie (∮ T·dφ > 0), comme sur la courbe du catalogue [HD] ; erreur cinématique à 2 périodes par tour d'entrée, cf. Tuttle & Seering.
const HD = { Zf: 60, Zc: 62, N: 30, K: [0.99, 1.28, 1.95], T1: 3.9, T2: 12, h: 1.5, Tf: 1.485, Tn: 8.8, Tr: 16, Tm: 30, Trat: 100, w0: 0.7, eta: 0.8, T0: 0.03 };
const hdTw = T => { const a = Math.abs(T), s = Math.sign(T), t1 = HD.T1 / HD.K[0], t2 = t1 + (HD.T2 - HD.T1) / HD.K[1]; return s * (a <= HD.T1 ? a / HD.K[0] : a <= HD.T2 ? t1 + (a - HD.T1) / HD.K[1] : t2 + (a - HD.T2) / HD.K[2]); };
// Couleurs et proportions du schéma de face (rayon extérieur de la couronne = 1) : flexspline 137 × 121, came 106 × 90 pour une couronne de 160
const HD_SCH = { ring: '#D5D9DE', dent: '#8B929B', zone: 'rgba(232,180,16,.45)', suivie: '#E8B410', fa: 137 / 160, fb: 121 / 160, ca: 106 / 160, cb: 90 / 160 };
const hdEk = th => 0.5 * Math.sin(2 * th) + 0.12 * Math.sin(4 * th + 1);        // erreur cinématique, minutes d'angle
physMake('hd', {
  org: 'hd', nav: 'Réducteur harmonique', t: 'Comment réduit un réducteur harmonique', s: 'Onde de déformation · 2 dents d’écart · raideur et hystérésis',
  but: 'Clique <b>Schéma animé</b> : la came orange tourne vite, le point jaune recule lentement. Un tour de came ne le décale que de deux dents.',
  btn: 'La flexspline qui s’ovalise et recule de 2 dents par tour, sa raideur de ressort, son hystérésis, le courant moteur qu’il faut',
  keys: ['org_hd', 'hd_couronne', 'hd_flexspline', 'hd_came', 'hd_roulement_souple', 'hd_moyeu_entree', 'hd_oldham', 'hd_cage'], slow: 10, slows: [1, 10, 100],
  init: () => ({ n: 600, T: 8, alt: 'non', th: 0, td: 0, Te: 6.515, Tc: 8, tr: [] }),
  sliders: [
    { k: 'n', t: 'Vitesse d’entrée <b>n</b>', min: -3000, max: 3000, step: 50, f: v => frInt(v) + ' tr/min' },
    { k: 'T', t: 'Couple de charge <b>T</b>', min: -40, max: 40, step: 0.5, f: v => fr(v, 1) + ' N·m',
      zones: [[HD.Tn, 'ok'], [HD.Tr, 'x'], [Infinity, 'bad']], zn: S => S.alt === 'oui' ? 'couple alterné ± T' : '',
      zleg: `<b style="--c:var(--ok)">nominal ${fr(HD.Tn, 1)}</b><b style="--c:var(--x)">crête répétée ${HD.Tr}</b><b style="--c:var(--bad)">au-delà</b>` },
  ],
  modes: [{ k: 'alt', t: 'Charge', o: [['non', 'Constante'], ['oui', 'Alternée (± T)']] }],
  tog: [['dent', 'Dent suivie'], ['zone', 'Zones d’engrènement'], ['noms', 'Noms']],
  pre: [['À vide', { n: 600, T: 0, alt: 'non' }], ['Charge nominale', { n: 2000, T: 8.5, alt: 'non' }], ['Trace la boucle d’hystérésis', { n: 600, T: 14, alt: 'oui' }],
    ['Petits couples : le ressort mou', { n: 300, T: 3, alt: 'oui' }], ['À l’arrêt, il tient la charge', { n: 0, T: 9, alt: 'non' }], ['Surcharge', { n: 600, T: 24, alt: 'non' }]],
  leg: [['var(--x)', 'came · entrée rapide'], ['var(--q)', 'flexspline · sortie lente'], [HD_SCH.dent, 'couronne · fixe'], [HD_SCH.suivie, 'dent suivie']],
  pills: S => [['var(--x)', frInt(S.n) + ' tr/min'], ['var(--q)', fr(-S.n / HD.N, 1) + ' tr/min']],
  reset(S) { S.th = 0; S.tr = []; },
  step(S, dt, dr) {
    S.th += S.n * 2 * Math.PI / 60 * dt; S.td += dr;
    const Tn = S.alt === 'oui' ? S.T * Math.sin(2 * Math.PI * 0.35 * S.td) : S.Tc + (S.T - S.Tc) * Math.min(1, dr * 5);
    S.Tc = Tn; S.Te = clamp(S.Te, Tn - HD.Tf, Tn + HD.Tf);
    S.tr.push([S.Tc, hdTw(S.Te)]); if (S.tr.length > 260) S.tr.shift();
  },
  calc(S) {
    const tw = hdTw(S.Te), wo = -S.n / HD.N, drive = S.Tc * S.n > 0, f0 = S.n ? HD.T0 * (0.5 + Math.abs(S.n) / 3000) : 0;
    const Tm = S.n === 0 ? Math.abs(S.Tc) / HD.N : drive ? Math.abs(S.Tc) / HD.N / HD.eta + f0 : Math.abs(Math.abs(S.Tc) * HD.eta / HD.N - f0);
    return { tw, wo, drive, Tm, I: Tm / PM_KT, eta: drive && Math.abs(S.Tc) > 0.2 ? Math.abs(S.Tc) / HD.N / Tm : null, ek: hdEk(S.th), fw: Math.abs(S.n) / 30 };
  },
  // Schéma de face : couronne fixe (62 dents), flexspline (ellipse bleue, 60 dents) poussée par la came (ellipse orange) ; la dent suivie
  // tourne à −θ/30 pendant que la came tourne à θ. Le compteur dessous rend le rapport visible : 1 tour de came, 1/30 de tour de dent, en sens inverse.
  scene(x, w, h, S, K, C) {
    const R = Math.min(w * 0.42, (h - 70) * 0.45), cx = w / 2, cy = Math.max(R + 12, (h - 64) / 2), th = S.th, k = R / 160, dk = C.dark;
    const ell = (a, b, rot) => { x.beginPath(); x.ellipse(cx, cy, a * R, b * R, -rot, 0, 2 * Math.PI); };
    // Couronne fixe : anneau, dents en tirets, repère noir en haut
    x.beginPath(); x.arc(cx, cy, R, 0, 2 * Math.PI); x.arc(cx, cy, 0.86 * R, 0, 2 * Math.PI, true); x.fillStyle = dk ? '#3F464F' : HD_SCH.ring; x.fill('evenodd');
    x.strokeStyle = HD_SCH.dent; x.lineWidth = Math.max(1, 1.6 * k); x.beginPath();
    for (let i = 0; i < HD.Zc; i++) { const a = i * 2 * Math.PI / HD.Zc; x.moveTo(cx + 0.875 * R * Math.cos(a), cy - 0.875 * R * Math.sin(a)); x.lineTo(cx + 0.935 * R * Math.cos(a), cy - 0.935 * R * Math.sin(a)); }
    x.stroke();
    x.strokeStyle = C.ink; x.lineWidth = Math.max(2, 3.5 * k); x.lineCap = 'round'; physSeg(x, cx, cy - 0.9 * R, cx, cy - 1.09 * R); x.lineCap = 'butt';
    // Flexspline : ellipse qui tourne avec la came, zones d'engrènement aux deux bouts du grand axe
    ell(HD_SCH.fa, HD_SCH.fb, th); x.fillStyle = dk ? 'rgba(90,150,255,.14)' : 'rgba(22,104,245,.08)'; x.fill(); x.strokeStyle = C.q; x.lineWidth = 8 * k; x.stroke();
    if (S.show.zone !== false) [0, Math.PI].forEach(o => { x.beginPath(); x.arc(cx, cy, 0.86 * R, -(th + o) - 0.17, -(th + o) + 0.17); x.strokeStyle = HD_SCH.zone; x.lineWidth = 0.13 * R; x.lineCap = 'round'; x.stroke(); x.lineCap = 'butt'; });
    // Came elliptique : grand axe en pointillés blancs, moyeu
    ell(HD_SCH.ca, HD_SCH.cb, th); x.fillStyle = C.x; x.fill();
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = Math.max(1.5, 2 * k); x.setLineDash([6 * k + 2, 6 * k + 2]); x.beginPath();
    x.moveTo(cx + HD_SCH.ca * R * Math.cos(th), cy - HD_SCH.ca * R * Math.sin(th)); x.lineTo(cx - HD_SCH.ca * R * Math.cos(th), cy + HD_SCH.ca * R * Math.sin(th)); x.stroke(); x.setLineDash([]);
    physDisc(x, cx, cy, 0.11 * R, dk ? '#1E2226' : '#3A4047');
    // Dent suivie : sur la flexspline, à l'angle −θ/30 (part du repère fixe), reliée au centre
    if (S.show.dent !== false) {
      const ph = Math.PI / 2 - th / HD.N, u = ph - th, rr = HD_SCH.fa * HD_SCH.fb / Math.hypot(HD_SCH.fb * Math.cos(u), HD_SCH.fa * Math.sin(u)) * R, px = cx + rr * Math.cos(ph), py = cy - rr * Math.sin(ph);
      x.strokeStyle = HD_SCH.suivie; x.lineWidth = Math.max(1.5, 2 * k); x.setLineDash([3, 4]); physSeg(x, cx, cy, px, py); x.setLineDash([]);
      physDisc(x, px, py, Math.max(5, 8 * k), HD_SCH.suivie); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.stroke();
    }
    // Compteur
    const tc = th / (2 * Math.PI), y0 = Math.min(h - 34, cy + R + 30);
    const cpt = `came : ${fr(tc, 2)} tr · dent suivie : ${fr(-tc / HD.N, 2)} tr`; x.font = `700 15px ${C.font}`; const cw = x.measureText(cpt).width;
    physTxt(x, cpt, cx, y0, C.ink, C, cw > w - 16 ? Math.max(10, 15 * (w - 16) / cw) : 15, 'center', 700);
    physTxt(x, 'trait noir en haut : repère fixe de la couronne', cx, y0 + 20, C.mute, C, 12, 'center', 500);
  },
  graphs(S, K, C) {
    const w = S.n * 2 * Math.PI / 60, W = S.n ? clamp(1.25 * 60000 / Math.abs(S.n), 5, 2000) : 1000, phi = -S.th / HD.N + Math.PI / 2 + 0.35 * 2 * Math.PI / HD.Zf;
    return [
      { t: 'Dent suivie : déplacement radial', u: 'mm', y: 1, x0: -W, x1: 0, xf: physTime('ms'), hr: [frInt(K.fw) + ' flexions par seconde', C.dark ? HD_SCH.suivie : '#A07C00'], s: [{ c: HD_SCH.suivie, lw: 3, f: tau => HD.w0 * Math.cos(2 * (phi - S.th - w * tau / 1000)) }], lim: [HD.w0 * 0.75], limT: 'en prise avec la couronne' },
      { t: 'Torsion de la sortie selon le couple', u: 'min d’angle', y: 32, x0: -40, x1: 40, xu: 'N·m', noCur: true, zones: [[-40, -HD.Tn, 'rgba(229,72,77,.07)'], [HD.Tn, 40, 'rgba(229,72,77,.07)']], s: [{ c: C.mute, n: 'montée', thin: true, dot: false, f: T => hdTw(T - HD.Tf) }, { c: C.mute, n: 'descente', thin: true, dash: [4, 3], dot: false, f: T => hdTw(T + HD.Tf) },
        { c: C.q, n: 'parcours', lw: 3, pts: S.tr, dot: false }], marks: [{ x: S.Tc, y: K.tw, c: C.q, vl: true }] },
      { t: 'Écart d’angle en sortie', u: 'min d’angle', y: [2, 4, 8, 16, 32].find(v => v > Math.abs(K.tw) + 0.7) || 32, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: LB.vio, n: 'erreur cinématique', thin: true, f: tau => hdEk(S.th + w * tau / 1000) }, { c: LB.out, n: 'torsion', thin: true, f: () => K.tw },
        { c: C.ink, n: 'total', lw: 3, f: tau => K.tw + hdEk(S.th + w * tau / 1000) }] },
    ];
  },
  vals: (S, K) => [['Rapport', '30 · sens inversé'], ['Vitesse de sortie', fr(K.wo * 6, 1) + ' °/s', 'q'], ['Couple de la charge', fr(S.Tc, 1) + ' N·m', Math.abs(S.Tc) > HD.Tr ? 'bad' : Math.abs(S.Tc) > HD.Tn ? 'x' : ''], ['Couple du moteur', fr(K.Tm, 2) + ' N·m'],
    ['Rendement', K.eta === null ? '—' : frInt(K.eta * 100) + ' %'], ['Flexions de la flexspline', frInt(K.fw) + ' Hz'], ['Torsion', fr(K.tw, 1) + ' min d’angle'], ['Soit, à 300 mm de l’axe', frInt(Math.abs(K.tw) * AMIN * 300000) + ' µm']],
  notes: (S, K) => (Math.abs(S.Tc) <= HD.Tn ? `<p class="pm-note">Sous le couple nominal du CSF-17 (${fr(HD.Tn, 1)} N·m).</p>` : Math.abs(S.Tc) <= HD.Tr ? `<p class="pm-xnote">Entre le nominal (${fr(HD.Tn, 1)} N·m) et la crête répétée (${HD.Tr} N·m) : admis pendant les accélérations, pas en continu.</p>` : '')
    + (Math.abs(S.Tc) > HD.Tr ? `<p class="pm-warn">Au-delà du couple de crête répété (${HD.Tr} N·m) : la flexspline fatigue vite. ${HD.Tm} N·m est la limite tolérée en collision ou en arrêt d’urgence, un nombre limité de fois. Vers ${HD.Trat} N·m, les dents sautent (« cliquet ») : le réducteur est à changer.</p>` : '')
    + (!K.drive && S.n && Math.abs(S.Tc) > 0.5 ? '<p class="pm-note">Couple de la charge et vitesse de sortie de même signe : c’est la charge qui entraîne, le moteur retient. Le réducteur est réversible.</p>' : ''),
  text: {
    voir: () => `<p>Vue de face, comme si on regardait dans le réducteur depuis le moteur. Trois pièces seulement.</p>
      <ul><li><b>Orange</b> (en 3D, un liseré sur l’acier) : le générateur d’onde, une came <b>elliptique</b> calée sur l’arbre du moteur. Le trait pointillé est son grand axe.</li>
      <li><b>Bleu</b> (en 3D, un liseré aussi) : la flexspline, un anneau d’acier mince à 60 dents. Les billes la poussent : elle prend la forme de la came et touche la couronne aux deux bouts du grand axe (zones jaunes). Sa déformation est grossie pour être visible : en vrai, moins d’un millimètre.</li>
      <li><b>Gris</b> : la couronne, rigide et fixe, 62 dents.</li></ul>
      <p>Quand la came fait un tour, les deux zones d’engrènement font un tour aussi. Comme la flexspline a 2 dents de moins, elle se retrouve décalée de 2 dents : elle a tourné de 2/60 = 1/30 de tour, <b>dans l’autre sens</b>. Suis le point jaune : pendant que la came fait un tour, il n’avance que de 1/30 de tour, dans l’autre sens. Le compteur sous le schéma le montre.</p>
      <p><b>Graphe du haut</b> : la dent jaune monte vers la couronne deux fois par tour d’entrée : c’est « l’onde » qui donne son nom au réducteur. <b>Graphe du milieu</b> : sous le couple, la sortie se tord comme un ressort ; lance l’essai « Trace la boucle d’hystérésis » (ou la charge « Alternée ») pour voir la boucle se tracer ; la zone rosée est au-delà du couple nominal. <b>Graphe du bas</b> : l’écart d’angle que voit le bras.</p>`,
    lois: (S, K) => `<h4>Rapport</h4><p>N = Z<sub>f</sub> / (Z<sub>c</sub> − Z<sub>f</sub>) = 60 / (62 − 60) = <b>30</b>, sortie inversée. Pour un rapport 100, il faudrait 200 et 202 dents : c’est pour cela que les dents réelles sont minuscules.</p>
      <h4>Déformation</h4><p>Un point de la flexspline à l’angle φ se déplace de w = w₀ · cos 2(φ − θ) vers l’extérieur, θ étant l’angle de la came : deux bosses, donc deux cycles de flexion par tour d’entrée, soit <b>${frInt(K.fw)} Hz</b> à ${frInt(Math.abs(S.n))} tr/min. Cette fatigue fixe les couples à ne pas dépasser ; la durée de vie, elle, est celle du roulement souple : environ 7 000 h au couple nominal, et elle varie comme l’inverse du cube du couple moyen.</p>
      <h4>Raideur en trois pentes</h4><p>La torsion n’est pas proportionnelle au couple : le ressort est mou aux petits couples (peu de dents en prise), puis se raidit. Ici K₁ = ${fr(HD.K[0], 2)}, K₂ = ${fr(HD.K[1], 2)}, K₃ = ${fr(HD.K[2], 2)} N·m par minute d’angle, avec des cassures à ${fr(HD.T1, 1)} et ${HD.T2} N·m. À ${fr(S.Tc, 1)} N·m : <b>${fr(K.tw, 1)}′</b>.</p>
      <h4>Hystérésis</h4><p>Le frottement entre les dents freine la torsion : elle est en retard quand le couple monte, et il en reste quand il redescend. À couple nul, la sortie ne revient pas à zéro. La largeur de la boucle (ici ${fr(2 * HD.h, 0)}′) est la « perte par hystérésis » des catalogues. Il n’y a en revanche pas de jeu : les dents restent toujours en contact.</p>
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

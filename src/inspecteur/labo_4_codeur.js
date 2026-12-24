// ===== Labo : codeur optique (incrémental et absolu) =====
// Piste incrémentale de N traits : deux photodiodes décalées d'un quart de période donnent A = cos φ et B = sin φ, φ = N·(θ − π/2) + π/4 (quadrature).
// Lumière en a : cos N·(a − θ) ; la cellule A est en π/2 − p/8, la cellule B en π/2 + p/8 (p : pas) : quand le disque tourne dans le sens + (θ croît), A est devant B.
// Comptage × 4 sur les fronts, puis interpolation : φ = atan2(B, A), découpé en 2^b pas. Défauts de signal (décalage, gain, phase) : la figure
// de Lissajous n'est plus un cercle centré et l'angle interpolé porte une erreur périodique. Pistes absolues : 6 bits, code Gray ou binaire pur,
// lues par des cellules légèrement désalignées (0,5° par piste) : le binaire donne de faux codes aux transitions, pas le Gray.
const CD = { nb: 6, Te: 125e-6, aA: Math.PI / 2 };
const cdDef = S => ({ oa: 0.16 * S.d, ob: -0.11 * S.d, ga: 0.14 * S.d, pe: 14 * DEG * S.d });
const cdAB = (S, th) => { const D = cdDef(S), ph = S.N * (th - CD.aA) + Math.PI / 4; return { ph, A: D.oa + (1 + D.ga) * Math.cos(ph), B: D.ob + Math.sin(ph + D.pe) }; };
const cdWrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// Angle mesuré par la voie incrémentale : phase interpolée, quantifiée, ramenée en angle mécanique ; renvoie l'erreur en degrés
function cdErrInc(S, th) { const { ph, A, B } = cdAB(S, th), q = 2 * Math.PI / (4 * 2 ** S.b), pm = ph + cdWrap(Math.atan2(B, A) - ph), pq = (Math.floor(pm / q) + 0.5) * q; return (pq - ph) / S.N / DEG; }
// Mot lu sur les pistes absolues (cellule j décalée de (j − 2,5) × 0,5°), position décodée et erreur en degrés
function cdAbs(S, th) {
  const n = 1 << CD.nb, gray = S.mode === 'gray'; let w = 0;
  for (let j = 0; j < CD.nb; j++) { const a = ((CD.aA - th + (j - 2.5) * 0.5 * DEG) / (2 * Math.PI) % 1 + 1) % 1, s = Math.floor(a * n), c = gray ? s ^ (s >> 1) : s; w |= (c >> j & 1) << j; }
  let p = w; if (gray) { p = 0; for (let g = w; g; g >>= 1) p ^= g; }
  const tru = ((CD.aA - th) / (2 * Math.PI) % 1 + 1) % 1 * 360, err = ((p + 0.5) * 360 / n - tru + 540) % 360 - 180;
  return { w, p, err };
}
physMake('codeur', {
  org: 'servo', nav: 'Codeur', t: 'Comment un codeur mesure l’angle', s: 'Pistes optiques · quadrature · interpolation · code absolu',
  but: 'Clique <b>Autre sens : B passe devant A</b> : le disque tourne à l’envers et la courbe verte passe avant l’orange. Le codeur lit ainsi le sens.',
  btn: 'Le disque gradué qui défile, les signaux A et B en quadrature, l’interpolation, le code Gray, la résolution et ses limites',
  keys: ['codeur_disque', 'codeur_tete', 'codeur_carte', 'codeur_del', 'codeur_reticule', 'codeur_photodiodes', 'pile_multitour'], slow: 100, slows: [1, 10, 100, 1000],
  init: () => ({ n: 600, N: 32, b: 0, d: 0, mode: 'inc', th: 0 }),
  sliders: [
    { k: 'n', t: 'Vitesse <b>n</b>', min: -3000, max: 3000, step: 50, f: v => frInt(v) + ' tr/min' },
    { k: 'N', t: 'Traits par tour <b>N</b>', min: 8, max: 64, step: 4, f: v => v + ' traits' },
    { k: 'b', t: 'Interpolation', min: 0, max: 8, step: 1, f: v => '× ' + 4 * 2 ** v },
    { k: 'd', t: 'Défauts du signal', min: 0, max: 1, step: 0.05, f: v => frInt(v * 100) + ' %' },
  ],
  modes: [{ k: 'mode', t: 'Lecture', o: [['inc', 'Incrémentale'], ['gray', 'Absolue (Gray)'], ['bin', 'Absolue (binaire)']] }],
  tog: [['lum', 'Lumière'], ['noms', 'Noms']],
  pre: [['Comptage simple × 4', { n: 600, N: 32, b: 0, d: 0, mode: 'inc' }], ['Interpolation × 256', { n: 600, N: 32, b: 6, d: 0, mode: 'inc' }], ['Signal déréglé : erreur périodique', { n: 600, N: 32, b: 6, d: 0.8, mode: 'inc' }],
    ['Autre sens : B passe devant A', { n: -600, N: 32, b: 0, d: 0, mode: 'inc' }], ['Absolu : code Gray', { n: 300, N: 32, b: 0, d: 0, mode: 'gray' }], ['Binaire pur : faux codes', { n: 300, N: 32, b: 0, d: 0, mode: 'bin' }]],
  leg: [[PM_COL.U, 'voie A'], [PM_COL.V, 'voie B (quart de période plus loin)'], ['#F2B807', 'cellule éclairée'], [null, 'sombre : chrome opaque · clair : verre']],
  step(S, dt) { S.th += S.n * 2 * Math.PI / 60 * dt; },
  calc(S) {
    const s = cdAB(S, S.th), k = 4 * 2 ** S.b, res = S.mode === 'inc' ? S.N * k : 1 << CD.nb, ab = cdAbs(S, S.th);
    return Object.assign(s, { k, res, pas: 360 / res, f: S.N * Math.abs(S.n) / 60, ab, err: S.mode === 'inc' ? cdErrInc(S, S.th) : ab.err, cnt: Math.floor(s.ph * k / (2 * Math.PI)) - Math.floor((Math.PI / 4 - S.N * CD.aA) * k / (2 * Math.PI)), dn: 60 / (res * CD.Te) });
  },
  scene(x, w, h, S, K, C) {
    const Rd = Math.min(w * 0.44, h * 0.4), cx = w / 2, cy = h * 0.56, [st, ed, dk] = lbSteel(C), abs = S.mode !== 'inc', th = S.th, chrome = C.dark ? '#1D2228' : '#3A414A';
    const ring = (r1, r2, a1, a2) => { x.beginPath(); x.arc(cx, cy, r2 * Rd, -a1, -a2, true); x.arc(cx, cy, r1 * Rd, -a2, -a1, false); x.closePath(); };
    // Disque de verre, moyeu
    physDisc(x, cx, cy, Rd, C.dark ? 'rgba(160,200,235,.16)' : 'rgba(120,170,215,.22)'); x.strokeStyle = ed; x.lineWidth = 1.5; x.stroke();
    // Piste incrémentale : N traits opaques
    const p = 2 * Math.PI / S.N; x.fillStyle = chrome;
    for (let k = 0; k < S.N; k++) { ring(0.86, 0.975, th + (k + 0.25) * p, th + (k + 0.75) * p); x.fill(); }
    if (!abs) { ring(0.74, 0.82, th - 0.05, th + 0.05); x.fill(); }                                    // repère d'origine (top zéro), une fois par tour
    // Pistes absolues : bit de poids fort au centre
    if (abs) { const n = 1 << CD.nb, q = 2 * Math.PI / n;
      for (let j = 0; j < CD.nb; j++) { const r2 = 0.82 - (CD.nb - 1 - j) * 0.085, r1 = r2 - 0.07; let s0 = -1;
        for (let s = 0; s <= n; s++) { const c = S.mode === 'gray' ? s ^ (s >> 1) : s, on = s < n && !(c >> j & 1);               // bit 0 : opaque
          if (on && s0 < 0) s0 = s; if (!on && s0 >= 0) { ring(r1, r2, th + s0 * q, th + s * q); x.fill(); s0 = -1; } } } }
    physDisc(x, cx, cy, (abs ? 0.2 : 0.3) * Rd, st); x.strokeStyle = ed; x.stroke();
    { const a = th + Math.PI / 2; x.strokeStyle = dk; x.lineWidth = 3; physSeg(x, cx, cy, cx + 0.18 * Rd * Math.cos(a), cy - 0.18 * Rd * Math.sin(a)); }
    // Tête de lecture : une barrette au-dessus du disque, une cellule par piste
    const cell = (r, a, v, col) => { const px = cx + r * Rd * Math.cos(a), py = cy - r * Rd * Math.sin(a), rr = Math.max(4, Rd * 0.028);
      if (S.show.lum && v > 0.02) { const g = x.createRadialGradient(px, py, 0, px, py, rr * 3.2); g.addColorStop(0, `rgba(242,184,7,${0.75 * v})`); g.addColorStop(1, 'rgba(242,184,7,0)'); physDisc(x, px, py, rr * 3.2, g); }
      x.beginPath(); x.arc(px, py, rr, 0, 2 * Math.PI); if (v > 0.5) { x.fillStyle = '#F2B807'; x.fill(); } x.strokeStyle = col; x.lineWidth = 2.5; x.stroke(); return [px, py]; };
    x.strokeStyle = C.ink; x.globalAlpha = 0.5; x.lineWidth = 1; x.strokeRect(cx - Rd * 0.13, cy - Rd * 1.04, Rd * 0.26, Rd * (abs ? 0.78 : 0.24)); x.globalAlpha = 1;
    const qA = cell(0.918, CD.aA - p / 8, (1 + Math.cos(K.ph)) / 2, PM_COL.U), qB = cell(0.918, CD.aA + p / 8, (1 + Math.sin(K.ph)) / 2, PM_COL.V);
    if (S.show.noms) { physTxt(x, 'A', qA[0] + 16, qA[1] - 16, PM_COL.U, C, 13, 'center', 800); physTxt(x, 'B', qB[0] - 16, qB[1] - 16, PM_COL.V, C, 13, 'center', 800); }
    const ink = C.encre;
    if (abs) for (let j = 0; j < CD.nb; j++) cell(0.785 - (CD.nb - 1 - j) * 0.085, CD.aA + (j - 2.5) * 0.5 * DEG, K.ab.w >> j & 1, C.ink);
    // Ce que lit l'électronique
    const y0 = Math.max(18, cy - Rd * 1.04 - 44);
    if (abs) { const bits = K.ab.w.toString(2).padStart(CD.nb, '0'), bw = 26, x0 = cx - bw * CD.nb / 2 - 70;
      [...bits].forEach((c, i) => { x.fillStyle = c === '1' ? '#F2B807' : C.card; x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); x.rect(x0 + i * bw, y0 - 13, bw - 4, 26); x.fill(); x.stroke(); physTxt(x, c, x0 + i * bw + bw / 2 - 2, y0 + 1, c === '1' ? '#14171A' : C.mute, C, 14, 'center', 800); });
      physTxt(x, `→ secteur ${K.ab.p} sur 64`, x0 + bw * CD.nb + 8, y0 + 1, Math.abs(K.ab.err) > 6 ? LB.bad : ink, C, 14, 'left', 700);
    } else { physTxt(x, `compteur : ${K.cnt}`, cx - 10, y0 + 1, ink, C, 15, 'right', 800); physTxt(x, `  ${S.n > 0 ? '▲ sens +' : S.n < 0 ? '▼ sens −' : 'arrêt'}`, cx - 6, y0 + 1, C.mute, C, 13, 'left', 700); }
    if (S.show.noms) { physTxt(x, 'tête de lecture', cx + Rd * 0.17, cy - Rd * 1.0, C.mute, C, 11.5, 'left'); physTxt(x, abs ? 'piste incrémentale + 6 pistes de code' : 'piste incrémentale · repère d’origine', cx, cy + Rd * 1.08, C.mute, C, 11.5); }
  },
  graphs(S, K, C) {
    const w = S.n * 2 * Math.PI / 60, W = K.f ? clamp(3000 / K.f, 0.5, 2000) : 1000, at = tau => S.th + w * tau / 1000, D = cdDef(S), L = [];
    for (let i = 0; i <= 90; i++) { const a = i * Math.PI / 45; L.push([D.oa + (1 + D.ga) * Math.cos(a), D.ob + Math.sin(a + D.pe)]); }
    const inc = S.mode === 'inc', Wa = S.n ? clamp(60000 / Math.abs(S.n) * 0.2, 1, 4000) : 1000;
    return [
      { t: 'Signaux des deux cellules', y: 1.4, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: PM_COL.U, n: 'A', f: tau => cdAB(S, at(tau)).A }, { c: PM_COL.V, n: 'B', f: tau => cdAB(S, at(tau)).B },
        { c: PM_COL.U, n: 'A numérique', thin: true, dash: [3, 3], dot: false, f: tau => cdAB(S, at(tau)).A > 0 ? 1.25 : -1.25 }] },
      { t: 'B en fonction de A (Lissajous)', y: 1.4, x0: -2.6, x1: 2.6, noCur: true, s: [{ c: C.mute, n: 'idéal : cercle centré', thin: true, dash: [4, 3], dot: false, pts: L.map((q, i) => [Math.cos(i * Math.PI / 45), Math.sin(i * Math.PI / 45)]) }, { c: LB.vio, n: 'réel', lw: 2.5, dot: false, pts: L }],
        marks: [{ x: K.A, y: K.B, c: LB.vio }] },
      inc ? { t: 'Erreur de l’angle mesuré', u: '°', y: [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 4].find(v => v >= 0.55 * 360 / (S.N * K.k) + S.d * 30 / S.N) || 4, x0: -W, x1: 0, xf: physTime('ms'), s: [{ c: C.ink, n: 'mesuré − vrai', lw: 2, f: tau => cdErrInc(S, at(tau)) }] }
        : { t: 'Erreur de la position décodée', u: '°', y: S.mode === 'bin' ? 180 : 12, x0: -Wa, x1: 0, xf: physTime('ms'), s: [{ c: S.mode === 'bin' ? LB.bad : C.ink, n: 'décodé − vrai', lw: 2, f: tau => cdAbs(S, at(tau)).err }], lim: [2.8125, -2.8125], limT: '± un demi-secteur' },
    ];
  },
  vals: (S, K) => [['Résolution', frInt(K.res) + ' points par tour'], ['Soit', fr(Math.log2(K.res), 1) + ' bits · pas de ' + fr(K.pas, K.pas < 0.1 ? 4 : 2) + '°'], ['Fréquence des signaux', K.f >= 1000 ? fr(K.f / 1000, 1) + ' kHz' : frInt(K.f) + ' Hz'],
    ['Erreur à cet instant', fr(K.err, Math.abs(K.err) < 1 ? 3 : 1) + '°', Math.abs(K.err) > 6], ['Bruit de vitesse (1 pas en 125 µs)', frInt(K.dn) + ' tr/min'], ['Un vrai codeur de robot', '2²⁰ à 2²⁴ points par tour']],
  notes: S => (S.mode === 'bin' ? '<p class="pm-warn">En binaire pur, plusieurs pistes changent au même endroit (de 31 à 32 : les six). Les cellules ne basculent jamais exactement ensemble : pendant un instant, le mot lu est faux, parfois d’un demi-tour.</p>' : '')
    + (S.mode === 'inc' && S.d > 0.3 && S.b > 2 ? '<p class="pm-note">L’interpolation suppose un cercle parfait. Avec un signal décalé ou déformé, la mesure ondule à chaque trait : interpoler davantage ajoute des chiffres, pas de la précision.</p>' : ''),
  text: {
    voir: (S) => `<p><b>Modèle 3D</b> : la lumière traverse le verre, un trait de chrome l’arrête. Cellule allumée ou éteinte : c’est tout ce que lit le codeur.</p>
      <p>Le disque de verre est collé sur l’arbre du moteur. Une lampe l’éclaire d’un côté ; de l’autre, des cellules reçoivent la lumière quand un trait de chrome ne la cache pas.</p>
      <ul><li><b>Piste extérieure</b> : ${S.N} traits réguliers. Deux cellules <b>A</b> et <b>B</b>, écartées d’un quart de trait, donnent deux signaux décalés d’un quart de période (graphe du haut). Lequel est en avance ? Cela donne le <b>sens</b> : A devant B dans le sens +, B devant A dans l’autre.</li>
      <li><b>Lissajous</b> (graphe du milieu) : B tracé en fonction de A. Le point fait un tour de cercle à chaque trait. Son angle sur le cercle, c’est la position <b>à l’intérieur</b> d’un trait.</li>
      <li><b>Lecture absolue</b> : six pistes de plus, lues ensemble, forment un mot de 6 bits qui désigne un secteur parmi 64, dès la mise sous tension, sans avoir à tourner.</li></ul>
      <p>Monte « Interpolation » : l’erreur en dents de scie (graphe du bas) rétrécit. Monte « Défauts du signal » : le cercle se décentre et s’écrase, et une ondulation apparaît que l’interpolation ne peut pas enlever.</p>
      <p class="pm-note">Pour qu’on voie les traits, ce disque n’en a que ${S.N}. Un vrai en a de 1 000 à plus de 10 000, et l’électronique en tire plus d’un million de points par tour.</p>`,
    lois: (S, K) => `<h4>Quadrature</h4><p>A = cos φ, B = sin φ, avec φ = N · θ. Compter tous les fronts de A et de B donne 4 points par trait : ${S.N} × 4 = ${S.N * 4} points par tour. Le sens se lit sur l’ordre des fronts.</p>
      <h4>Interpolation</h4><p>φ = atan2(B, A) : on mesure la position dans le trait, découpée ici en ${K.k} pas. Résolution : N × ${K.k} = <b>${frInt(K.res)} points par tour</b> (${fr(Math.log2(K.res), 1)} bits), soit ${fr(K.pas, K.pas < 0.1 ? 4 : 2)}°.</p>
      <h4>Résolution n’est pas précision</h4><p>Un décalage, un gain inégal ou un déphasage différent de 90° déforment le cercle : l’erreur revient à chaque trait, quelle que soit l’interpolation. Les codeurs sérieux corrigent ces trois défauts en continu. S’y ajoute l’excentricité du disque (une erreur par tour) : un centrage à 1 µm près sur un disque de 40 mm de diamètre donne déjà 10 secondes d’angle.</p>
      <h4>Code Gray</h4><p>g = b XOR (b décalé d’un bit) : deux secteurs voisins ne diffèrent que d’<b>un seul bit</b>. Une lecture faite pile sur une frontière donne l’un ou l’autre secteur, jamais n’importe quoi. Les codeurs actuels lisent plutôt une seule piste à code pseudo-aléatoire avec une barrette de cellules, mais l’idée reste la même.</p>
      <h4>Vitesse</h4><p>Le variateur calcule la vitesse par différence : ω ≈ Δθ / T<sub>e</sub>. Un seul pas d’erreur en 125 µs fait ici <b>${frInt(K.dn)} tr/min</b> de bruit ; avec 2²⁰ points par tour, 0,5 tr/min. C’est pour cela qu’il faut tant de résolution : pour le gain de la boucle de vitesse, pas pour la position.</p>
      <h4>Multitour</h4><p>Un compteur de tours, tenu par une pile ou par un train d’engrenages, complète la position dans le tour : le robot sait où il est à l’allumage.</p>`,
    robot: (S, K, c) => `<p>Le codeur est à l’arrière ${c.axe ? `du moteur de l’axe ${c.axe}` : 'de chaque moteur'}, derrière le frein. Il sert deux fois.</p>
      <h4>Commuter le moteur</h4><p>Le variateur doit connaître l’angle du rotor pour placer le courant à 90° des aimants (voir le labo du servomoteur). Une erreur de codeur de 1° mécanique fait 4° électriques : un peu de couple perdu, et une ondulation de couple.</p>
      <h4>Asservir l’axe</h4><p>L’angle de l’articulation est l’angle du moteur divisé par le rapport du réducteur. Avec 2²⁰ points par tour et un rapport 100, cela fait 0,012 seconde d’angle par point : bien plus fin que ce que la mécanique tient. La limite de précision du robot n’est pas le codeur, c’est le réducteur (torsion, erreur cinématique) et la flexion des bras.</p>
      <h4>Ce que le codeur ne voit pas</h4><p>Tout ce qui est après lui : la torsion du réducteur, les jeux, la flèche du bras. D’où le second codeur en sortie des cobots, et l’étalonnage des robots par un laser de poursuite.</p>
      <h4>Calibrage (mastering)</h4><p>Le zéro du codeur n’est pas le zéro de l’articulation : on enregistre leur écart une fois, bras posé sur des repères. Si la pile du compteur de tours lâche, il faut recommencer.</p>`,
  },
});

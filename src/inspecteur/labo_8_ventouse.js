// ===== Labo : préhension par le vide (éjecteur Venturi et ventouse) =====
// Éjecteur : vide maximal selon la pression d'alimentation (sature vers 4 à 5 bar), débit aspiré qui décroît linéairement avec le vide atteint.
// Ventouse et tuyau : volume V à vider, d(vide)/dt = (P atm / V) · (débit aspiré − fuite) ; la fuite croît comme la racine du vide.
// Tenue : F = Δp · A. Besoin : lever m·(g + a) ; déplacer à l'horizontale m·g + m·a / μ (le frottement retient la pièce), μ = 0,5.
// Les fabricants demandent un coefficient de sécurité de 1,5 à 2 (jusqu'à 4 ventouse verticale). Ordres de grandeur d'un petit éjecteur à buse de 0,7 mm.
const VT = { Pa: 101.3, V0: 0.02, mu: 0.5, Z: 0.2, W: 1.5 };
const vtMax = ps => 90 * (1 - Math.exp(-((ps / 2.2) ** 2))), vtQc = ps => 5 * (ps + 1) * (ps > 0.05 ? 1 : 0), vtQ0 = ps => 0.05 * (ps + 1) * vtMax(ps) / 90;
const vtA = S => Math.PI * (S.d / 1000) ** 2 / 4, vtNeed = (S, a) => S.mv === 'h' ? S.m * (9.81 + Math.abs(a) / VT.mu) : S.m * Math.max(0, 9.81 + a);
physMake('ventouse', {
  nav: 'Ventouse et Venturi', t: 'Comment une ventouse tient la pièce', s: 'Éjecteur à effet Venturi · niveau de vide · force de tenue',
  but: 'Clique <b>Robot trop brusque : elle lâche</b> : la ventouse tient 63 N au mieux, il en faudrait 164. La pièce retombe aussitôt.',
  btn: 'Le jet d’air qui crée le vide, la ventouse qui se vide, la force qui tient la pièce, l’accélération qui la fait lâcher',
  keys: ['ventouse'], slow: 2, slows: [1, 2, 5, 20],
  init: () => ({ ps: 4.5, d: 30, m: 1, a: 10, lk: 0, vac: 'on', mv: 'v', H: physHist(VT.W) }),
  sliders: [
    { k: 'ps', t: 'Pression d’alimentation', min: 0, max: 6, step: 0.1, f: v => fr(v, 1) + ' bar' },
    { k: 'd', t: 'Diamètre de la ventouse', min: 10, max: 60, step: 1, f: v => v + ' mm' },
    { k: 'm', t: 'Masse de la pièce <b>m</b>', min: 0.1, max: 6, step: 0.1, f: v => fr(v, 1) + ' kg' },
    { k: 'a', t: 'Accélération du robot <b>a</b>', min: 0, max: 50, step: 1, f: v => v + ' m/s² (' + fr(v / 9.81, 1) + ' g)' },
    { k: 'lk', t: 'Fuite (pièce poreuse)', min: 0, max: 1, step: 0.02, f: v => frInt(v * 100) + ' %' },
  ],
  modes: [{ k: 'vac', t: 'Vide', o: [['on', 'Aspirer'], ['off', 'Lâcher']] }, { k: 'mv', t: 'Mouvement', o: [['v', 'Lever'], ['h', 'Déplacer de côté']] }],
  tog: [['air', 'Air'], ['f', 'Forces'], ['noms', 'Noms']],
  pre: [['Prise normale', { ps: 4.5, d: 30, m: 1, a: 10, lk: 0, vac: 'on', mv: 'v' }], ['Pression trop basse', { ps: 1.5, d: 30, m: 2, a: 10, lk: 0, vac: 'on', mv: 'v' }], ['Robot trop brusque : elle lâche', { ps: 4.5, d: 30, m: 3, a: 45, lk: 0, vac: 'on', mv: 'v' }],
    ['De côté : le frottement seul retient', { ps: 4.5, d: 30, m: 2, a: 12, lk: 0, vac: 'on', mv: 'h' }], ['Carton poreux', { ps: 4.5, d: 30, m: 1, a: 10, lk: 0.6, vac: 'on', mv: 'v' }], ['Ventouse plus grande', { ps: 4.5, d: 55, m: 5, a: 20, lk: 0, vac: 'on', mv: 'v' }], ['Plus de pression ne sert à rien', { ps: 6, d: 30, m: 1, a: 10, lk: 0, vac: 'on', mv: 'v' }]],
  leg: [[LB.out, 'air comprimé'], ['#7FB7E6', 'air aspiré'], [LB.ok, 'force de tenue'], [LB.bad, 'poids et inertie']],
  reset(S) { S.t = 0; S.pv = 0; S.st = 'prise'; S.tq = 0; S.ts = 0; S.tg = null; S.zf = 0; S.vf = 0; S.acc = 0; S.tp = -1; S.H.clear(); },
  change(S, k) { if (k === 'vac' && S.vac === 'on') { S.st = 'prise'; S.ts = S.t; S.tg = null; } },
  step(S, dt) {
    const h = 5e-4, n = Math.max(1, Math.round(dt / h)), A = vtA(S), V = VT.V0 + A * S.d / 2000 * 1000, pm = vtMax(S.ps), w = S.a > 0.5 ? Math.sqrt(2 * S.a / VT.Z) : 0;
    for (let i = 0; i < n; i++) {
      const sealed = S.st === 'prise' || S.st === 'move', on = S.vac === 'on' && S.ps > 0.05;
      if (on && sealed) { const Qs = vtQ0(S.ps) * Math.max(0, 1 - S.pv / Math.max(pm, 1e-6)), Ql = S.lk * 0.5 * Math.sqrt(Math.max(S.pv, 0) / 50); S.pv = Math.max(0, S.pv + VT.Pa / V * (Qs - Ql) * h); S.Qs = Qs; }
      else { S.pv -= S.pv * h / (on ? 0.01 : 0.03); S.Qs = on ? vtQ0(S.ps) : 0; }
      S.acc = S.st === 'move' && w ? S.a * Math.cos(w * S.tq) : 0;
      const F = S.pv * 1000 * A, need = vtNeed(S, S.acc);
      if (S.vac === 'off' && sealed) { S.st = S.st === 'move' && S.ph > 0.08 ? 'chute' : 'pose'; S.zf = S.ph || 0; S.vf = 0; S.tc = S.t; }
      else if (S.st === 'prise') { S.ph = 0; if (F >= 1.25 * S.m * 9.81 && S.Qs <= vtQ0(S.ps) * 0.12 + S.lk * 0.5) { S.st = 'move'; S.tq = 0; if (S.tg === null) S.tg = S.t - S.ts; } }
      else if (S.st === 'move') { S.tq += h; S.ph = w ? (1 - Math.cos(w * S.tq)) / 2 : 0; if (F < need) { S.st = 'chute'; S.zf = S.ph; S.vf = 0; S.tc = S.t; } }
      else if (S.st === 'chute') { S.vf += 9.81 * h; S.zf = Math.max(0, S.zf - S.vf * h / VT.Z); if (S.t - S.tc > 1.3 && S.vac === 'on') { S.st = 'prise'; S.pv = 0; S.ts = S.t; S.tg = null; } }
      S.t += h; S.F = F; S.need = need;
      if (S.t - S.tp >= 4e-3) { S.tp = S.t; S.H.push(S.t, [S.pv, F, need]); }
    }
  },
  calc(S) { const A = vtA(S), pk = vtNeed(S, S.a), pm = vtMax(S.ps); return { A, pk, pm, Fss: S.pv * 1000 * A, k: pk > 0 ? S.pv * 1000 * A / pk : 0, pmin: pk / A / 1000, Qc: vtQc(S.ps), held: S.st === 'move' || S.st === 'prise' }; },
  scene(x, w, h, S, K, C) {
    const u = Math.min(w / 330, h / 420), cx = w / 2, ey = h / 2 - 140 * u, [st, ed] = lbSteel(C), now = performance.now() / 1000, on = S.vac === 'on' && S.ps > 0.05;
    const yT = ey + 300 * u, ph = S.st === 'move' ? S.ph : 0, zo = S.mv === 'v' ? -ph * 110 * u : 0, xo = S.mv === 'h' ? (ph - 0.5) * 150 * u * (S.st === 'move' ? 1 : 0) : 0, cxp = cx + xo, cyc = yT - (18 + S.m * 5) * u + zo, rc = clamp(S.d * 0.9, 10, 54) * u;
    // Éjecteur : corps, buse convergente, chambre, diffuseur
    x.fillStyle = st; x.strokeStyle = ed; x.lineWidth = 1; x.beginPath(); x.rect(cx - 120 * u, ey - 30 * u, 240 * u, 60 * u); x.fill(); x.stroke();
    x.fillStyle = C.card; x.beginPath(); x.moveTo(cx - 120 * u, ey - 12 * u); x.lineTo(cx - 70 * u, ey - 12 * u); x.lineTo(cx - 38 * u, ey - 3 * u); x.lineTo(cx - 30 * u, ey - 3 * u); x.lineTo(cx - 30 * u, ey - 16 * u); x.lineTo(cx + 2 * u, ey - 16 * u); x.lineTo(cx + 14 * u, ey - 7 * u); x.lineTo(cx + 40 * u, ey - 7 * u); x.lineTo(cx + 120 * u, ey - 18 * u);
    x.lineTo(cx + 120 * u, ey + 18 * u); x.lineTo(cx + 40 * u, ey + 7 * u); x.lineTo(cx + 14 * u, ey + 7 * u); x.lineTo(cx + 2 * u, ey + 16 * u); x.lineTo(cx - 8 * u, ey + 16 * u); x.lineTo(cx - 8 * u, ey + 30 * u); x.lineTo(cx - 22 * u, ey + 30 * u); x.lineTo(cx - 22 * u, ey + 16 * u); x.lineTo(cx - 30 * u, ey + 16 * u); x.lineTo(cx - 30 * u, ey + 3 * u); x.lineTo(cx - 38 * u, ey + 3 * u); x.lineTo(cx - 70 * u, ey + 12 * u); x.lineTo(cx - 120 * u, ey + 12 * u); x.closePath(); x.fill(); x.stroke();
    // Tuyau vers la ventouse
    const tx = cx - 15 * u, ty = ey + 30 * u; x.strokeStyle = C.dark ? '#8F98A3' : '#59606A'; x.lineWidth = 9 * u; x.lineCap = 'round'; x.beginPath(); x.moveTo(tx, ty); x.bezierCurveTo(tx, ty + 70 * u, cxp, cyc - 110 * u, cxp, cyc - 26 * u); x.stroke();
    x.strokeStyle = C.card; x.lineWidth = 5 * u; x.beginPath(); x.moveTo(tx, ty); x.bezierCurveTo(tx, ty + 70 * u, cxp, cyc - 110 * u, cxp, cyc - 26 * u); x.stroke(); x.lineCap = 'butt';
    // Air : jet moteur (bleu), air aspiré (bleu clair) qui remonte de la ventouse tant qu'elle n'est pas vide
    if (S.show.air && on) { const sp = 0.25 + S.ps * 0.22;
      for (let i = 0; i < 16; i++) { const p = ((now * sp + i / 16) % 1), px = cx - 118 * u + p * 236 * u, hw = p < 0.21 ? 9 : p < 0.34 ? 9 - (p - 0.21) / 0.13 * 7 : p < 0.56 ? 4 : 4 + (p - 0.56) / 0.44 * 9; x.fillStyle = LB.out; x.globalAlpha = 0.85; x.beginPath(); x.arc(px, ey + Math.sin(i * 2.4) * hw * 0.6 * u, (p > 0.3 && p < 0.56 ? 1.8 : 2.6) * u, 0, 2 * Math.PI); x.fill(); }
      const q = S.Qs / Math.max(vtQ0(S.ps), 1e-6); if (q > 0.02) for (let i = 0; i < 7; i++) { const p = ((now * (0.3 + q * 1.4) + i / 7) % 1), b = 1 - p, t = 1 - b;
        const bx = b * b * b * tx + 3 * b * b * t * tx + 3 * b * t * t * cxp + t * t * t * cxp, by = b * b * b * ty + 3 * b * b * t * (ty + 70 * u) + 3 * b * t * t * (cyc - 110 * u) + t * t * t * (cyc - 26 * u); x.fillStyle = '#7FB7E6'; x.globalAlpha = 0.4 + 0.6 * q; x.beginPath(); x.arc(bx, by, 2.2 * u, 0, 2 * Math.PI); x.fill(); }
      x.globalAlpha = 1; }
    // Table, ventouse (soufflet), pièce
    x.strokeStyle = C.line; x.lineWidth = 2; physSeg(x, cx - 150 * u, yT, cx + 150 * u, yT);
    const ph0 = (18 + S.m * 5) * u, pw = (40 + S.m * 9) * u, held = K.held, py = held ? cyc : S.st === 'chute' ? Math.min(yT - ph0, yT - ph0 - S.zf * 110 * u * (S.mv === 'v' ? 1 : 0)) : yT - ph0, pxc = held ? cxp : S.st === 'chute' && S.mv === 'h' ? cx + (S.zf - 0.5) * 150 * u : cx;
    x.fillStyle = C.dark ? '#33383F' : '#3A4048'; x.beginPath(); x.moveTo(cxp - 7 * u, cyc - 28 * u); x.lineTo(cxp + 7 * u, cyc - 28 * u); x.lineTo(cxp + rc * 0.55, cyc - 14 * u); x.lineTo(cxp + rc * 0.4, cyc - 8 * u); x.lineTo(cxp + rc, cyc); x.lineTo(cxp - rc, cyc); x.lineTo(cxp - rc * 0.4, cyc - 8 * u); x.lineTo(cxp - rc * 0.55, cyc - 14 * u); x.closePath(); x.fill();
    x.fillStyle = C.dark ? '#6C7783' : '#9AA5B1'; x.strokeStyle = ed; x.lineWidth = 1; x.beginPath(); x.rect(pxc - pw / 2, py, pw, ph0); x.fill(); x.stroke(); physTxt(x, fr(S.m, 1) + ' kg', pxc, py + ph0 / 2, '#fff', C, 11.5, 'center', 700);
    physTxt(x, on ? '− ' + frInt(S.pv) + ' kPa' : 'pression ambiante', cxp + rc + 10 * u, cyc - 14 * u, S.pv > K.pmin * 1.5 ? LB.ok : S.pv > K.pmin ? '#B7791F' : C.mute, C, 13, 'left', 800);
    if (S.show.f && held && S.F > 0.5) { const sc = 60 * u / Math.max(40, K.pk * 2, S.F); physArrow(x, pxc - pw / 2 - 14 * u, py + ph0 / 2, pxc - pw / 2 - 14 * u, py + ph0 / 2 - S.F * sc, LB.ok, 4, 10); physArrow(x, pxc + pw / 2 + 14 * u, py + ph0 / 2, pxc + pw / 2 + 14 * u, py + ph0 / 2 + Math.max(2, S.need * sc), LB.bad, 4, 10); }
    physTxt(x, S.st === 'chute' ? 'LA PIÈCE EST TOMBÉE' : S.st === 'prise' ? (on ? 'la ventouse se vide…' : '') : S.st === 'pose' ? 'pièce posée' : '', cx, yT + 20 * u, S.st === 'chute' ? LB.bad : C.mute, C, 13, 'center', 800);
    if (S.show.noms) { const t = (s, px, py2, al) => physTxt(x, s, cx + px * u, ey + py2 * u, C.mute, C, 11, al || 'center'); t('air comprimé', -118, -40, 'left'); t('buse', -52, -40); t('chambre', -14, -40); t('diffuseur', 70, -40); t('échappement', 118, 40, 'right'); t('aspiration', -30, 44, 'right'); }
    if (on) physArrow(x, cx - 150 * u, ey, cx - 124 * u, ey, LB.out, 3, 8);
  },
  graphs(S, K) {
    const H = S.H, W = VT.W, fy = [20, 50, 100, 200, 400].find(v => v >= Math.max(K.pk, S.F || 0) * 1.15) || 400;
    return [
      { t: 'Vide dans la ventouse', u: 'kPa sous l’atmosphère', y0: 0, y1: 100, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.out, n: 'vide', lw: 3, pts: H.pts(0, S.t) }], lim: K.pmin <= 100 ? [K.pmin] : [], limT: 'minimum pour tenir à cette accélération' },
      { t: 'Éjecteur selon la pression d’alimentation', y0: 0, y1: 100, x0: 0, x1: 6, xu: 'bar', noCur: true, s: [{ c: LB.out, n: 'vide atteint (kPa)', lw: 2.5, dot: false, f: vtMax }, { c: LB.bad, n: 'air consommé (L/min)', dash: [5, 4], dot: false, f: vtQc }], marks: [{ x: S.ps, y: K.pm, c: LB.out }, { x: S.ps, y: K.Qc, c: LB.bad }] },
      { t: 'Force de tenue et force à retenir', u: 'N', y0: 0, y1: fy, x0: -W, x1: 0, xf: physTime('s'), s: [{ c: LB.bad, n: 'poids et inertie', pts: H.pts(2, S.t) }, { c: LB.ok, n: 'tenue', lw: 3, pts: H.pts(1, S.t) }] },
    ];
  },
  vals: (S, K) => [['Vide atteint', frInt(S.pv) + ' kPa (' + frInt(S.pv / VT.Pa * 100) + ' % de vide)'], ['Force de tenue', frInt(S.F || 0) + ' N'], ['À retenir, au pire', frInt(K.pk) + ' N'], ['Coefficient de sécurité', K.held ? fr(K.k, 1) : '—', K.held && K.k < 1.5],
    ['Temps de prise', S.tg === null ? '…' : frInt(S.tg * 1000) + ' ms'], ['Air comprimé consommé', frInt(K.Qc) + ' L/min'], ['Soit, au compresseur', '≈ ' + frInt(K.Qc * 6) + ' W'], ['Surface de la ventouse', fr(K.A * 1e4, 1) + ' cm²']],
  notes: (S, K) => (S.st === 'chute' ? '<p class="pm-warn">La force à retenir a dépassé la force de tenue : la pièce a lâché. Réduis l’accélération, prends une ventouse plus grande, ou plusieurs.</p>' : '')
    + (S.st === 'prise' && S.vac === 'on' && S.t - S.ts > 0.6 ? '<p class="pm-warn">Le vide n’atteint pas de quoi soulever la pièce : pression trop basse, fuite trop forte ou ventouse trop petite. Le robot attend (un vacuostat lui interdit de partir).</p>' : '')
    + (K.held && S.st === 'move' && K.k < 2 && K.k >= 1 ? '<p class="pm-note">Ça tient, mais avec une marge inférieure à 2 : une pièce un peu grasse, un joint usé ou une baisse de pression du réseau, et elle tombe.</p>' : ''),
  text: {
    voir: () => `<p>En haut, l’<b>éjecteur</b>, en coupe. En bas, la <b>ventouse</b> et la pièce.</p>
      <ul><li>L’air comprimé entre à gauche et passe par une <b>buse</b> étroite : il y prend une très grande vitesse. Ce jet traverse une petite chambre et <b>entraîne</b> l’air qui s’y trouve vers le diffuseur et l’échappement.</li>
      <li>La chambre se vide donc de son air, et avec elle le tuyau et la ventouse (points bleu clair qui remontent). Quand la ventouse est vide, plus rien ne remonte : il ne reste que le jet.</li>
      <li>Ce n’est pas la ventouse qui « tire » la pièce : c’est l’<b>air ambiant</b>, dessous et autour, qui la pousse contre la ventouse, parce qu’il n’y a presque plus de pression de l’autre côté.</li></ul>
      <p><b>Graphe du haut</b> : le vide monte en quelques dizaines de millisecondes, puis plafonne. Le trait rouge est le minimum nécessaire. <b>Graphe du bas</b> : la force de tenue (verte) doit rester au-dessus de ce qu’il faut retenir (rouge), qui grimpe à chaque accélération.</p>
      <p>Essaie « Robot trop brusque », puis « De côté » : en translation, seule l’adhérence retient la pièce, il faut bien plus de force.</p>`,
    lois: (S, K) => `<h4>Effet Venturi</h4><p>Dans la buse, la section diminue, donc la vitesse augmente (conservation du débit) et la pression baisse (Bernoulli : p + ½ ρ v² constant, pour un fluide lent). Ici le jet est supersonique à la sortie de la buse et c’est surtout par frottement qu’il entraîne l’air de la chambre, mais l’idée reste la même : de la vitesse contre de la pression.</p>
      <h4>Niveau de vide</h4><p>Il plafonne vers 85 à 90 kPa sous l’atmosphère (jamais 101 : le vide parfait). Au-delà de 4 à 5 bar d’alimentation, on ne gagne plus rien, on consomme juste plus d’air (graphe du milieu).</p>
      <h4>Force de tenue</h4><p>F = Δp · A = ${frInt(S.pv)} kPa × ${fr(K.A * 1e4, 1)} cm² = <b>${frInt(S.F || 0)} N</b>. Elle croît avec le <b>carré</b> du diamètre.</p>
      <h4>Ce qu’il faut retenir</h4><p>Pour lever : m · (g + a). Pour déplacer de côté, ventouse au-dessus : m · g + m · a / μ, parce que seul le frottement (μ ≈ 0,5, bien moins sur une pièce huileuse) s’oppose au glissement. Ici, au pire : <b>${frInt(K.pk)} N</b>.</p>
      <h4>Coefficient de sécurité</h4><p>Force de tenue / force à retenir = ${K.held ? '<b>' + fr(K.k, 1) + '</b>' : '—'}. Les fabricants demandent au moins 1,5 pour une pièce lisse et sèche, 2 si elle est poreuse ou grasse, et jusqu’à 4 quand la ventouse travaille à la verticale.</p>
      <h4>Temps de prise</h4><p>Il faut vider le volume V de la ventouse et du tuyau : d(vide)/dt = (P<sub>atm</sub> / V) · (débit aspiré − fuites). D’où des tuyaux courts, des éjecteurs placés près des ventouses, et un <b>vacuostat</b> qui dit au robot quand partir.</p>
      <p class="pm-note">Ordres de grandeur d’un petit éjecteur (buse de 0,7 mm), pas la fiche d’une référence précise.</p>`,
    robot: () => `<p>Dans l’atelier, la ventouse équipe le Delta et le SCARA pour la prise et dépose. Elle prend par une seule face, sans serrer, et s’accommode d’un écart de hauteur grâce à son soufflet.</p>
      <h4>Le cycle</h4><p>Descendre, ouvrir l’électrovanne, attendre le vacuostat (c’est le « temps de prise » du labo), monter, se déplacer, couper l’air, <b>souffler</b> un court instant pour décoller la pièce, repartir. Sur un Delta qui fait deux prises par seconde, ces dizaines de millisecondes comptent autant que le mouvement.</p>
      <h4>L’accélération limite la cadence</h4><p>Un Delta accélère à plus de 10 g. La pièce doit suivre : c’est souvent la ventouse, et non le robot, qui fixe l’accélération permise. Le programme de l’atelier règle la vitesse ; un vrai intégrateur règle aussi l’accélération selon la pièce.</p>
      <h4>Coût</h4><p>Un éjecteur consomme de l’air comprimé tant qu’il tient la pièce : ${frInt(vtQc(4.5))} L/min, soit une centaine de watts au compresseur pour une seule ventouse. Les éjecteurs récents coupent le jet dès que le vide est atteint et le relancent s’il baisse.</p>
      <h4>Sécurité</h4><p>Coupure d’air : la pièce tombe. Pour les charges lourdes, on ajoute un clapet qui garde le vide, ou on préfère une pince mécanique.</p>`,
  },
});

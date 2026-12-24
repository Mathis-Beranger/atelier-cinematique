// =====================================================================
// 6 sexies a. Panneau Montrer et traits de l'écran Piloter
// =====================================================================
// Montrer : Position (cotes X Y Z de l'outil, de la base à l'outil), Angle (éventail du moteur qu'on règle, butées pendant le réglage), Numéros (pastilles
// d'axe du robot), Tracé, Espace de travail, Ellipse de vitesse, puis Repères (Base, Axes, Outil) avec la matrice du repère choisi, à la place de la carte Calcul.
// Les traits sont un calque SVG posé sur la scène (#vu-svg, dans #labels) : traits fins et unis, à l'épaisseur voulue en pixels, par-dessus le robot.
// Ils sont redessinés par vueDessin, appelé à chaque image par fbSync (13_ecran_3d.js), seulement si la caméra, la posture ou un réglage a changé.
// Repères des axes : vueAxes les calcule avec les cotes et les matrices de l'atelier (M3, R.frames, DELTA_U) ; l'outil : R.toolR et le MGD.
// Sur l'écran Piloter, ce calque remplace les trièdres « Base » et « Outil » de la scène et les étiquettes d'angle abrégées (Plus › Étiquettes : toutes les remet).
const VUE = { pos: true, ang: true, num: true, base: false, axes: false, outil: false, rep: 'T', el: null, s: null, k: NaN, n: 0, mat: '', pl: {}, b: null, c: null };
const VUE_K = ['pos', 'ang', 'num', 'base', 'axes', 'outil'];
try { const s = JSON.parse(localStorage.getItem('atelier2-montrer') || '{}') || {}; VUE_K.forEach(k => { if (typeof s[k] === 'boolean') VUE[k] = s[k]; }); if (typeof s.trace === 'boolean') UI.trace = s.trace; } catch (e) {}
function vueSave() { const o = { trace: UI.trace }; VUE_K.forEach(k => { o[k] = VUE[k]; }); memoriser('atelier2-montrer', JSON.stringify(o)); }
// ---------- Repères : la base, un par moteur, l'outil ----------
// Un repère = origine o (mm, dans la base) et matrice M (lignes, comme M3 : ses colonnes sont x, y, z écrits dans la base).
// Pour un moteur : ax, l'axe du repère autour duquel il tourne (ou le long duquel il glisse : pr = sens) ; ref, l'axe du repère qui suit le segment mené.
const vuCol = (M, k) => [M[k], M[3 + k], M[6 + k]], VU_ROT = [M3.rx, M3.ry, M3.rz], VU_E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function vueAxes(R, q) {
  const r = q.map(v => v * DEG), P = (o, M, ax, ref, pr) => ({ o, M, ax, ref, pr: pr || 0 });
  if (R.id === 'r2' || R.id === 'r3') {
    const L = [R.L1, R.L2, R.L3], A = []; let a = 0, o = [0, 0, 0];
    for (let i = 0; i < q.length; i++) { a += r[i]; A.push(P(o, M3.rz(a), 2, 0)); o = [o[0] + L[i] * Math.cos(a), o[1] + L[i] * Math.sin(a), 0]; }
    return A;
  }
  if (R.id === 'scara') {
    const a = r[0], b = a + r[1], e = [R.L1 * Math.cos(a), R.L1 * Math.sin(a), R.Z0], p = [e[0] + R.L2 * Math.cos(b), e[1] + R.L2 * Math.sin(b), R.Z0];
    return [P([0, 0, R.Z0], M3.rz(a), 2, 0), P(e, M3.rz(b), 2, 0), P(p, M3.rz(b), 2, 0, -1), P([p[0], p[1], R.Z0 - q[2]], M3.rz(b + r[3]), 2, 0)];
  }
  if (R.id === 'r6') {
    const F = R.frames(q), R1 = M3.rz(r[0]), Ra = M3.mul(R1, M3.ry(r[1])), Rb = M3.mul(R1, M3.ry(r[1] + r[2])), R4 = M3.mul(Rb, M3.rx(r[3])), R5 = M3.mul(R4, M3.ry(r[4]));
    return [P([0, 0, 0], R1, 2, 0), P(F.sh, Ra, 1, 2), P(F.el, Rb, 1, 0), P(F.el.map((v, i) => (v + F.wr[i]) / 2), R4, 0, 2), P(F.wr, R5, 1, 0), P(F.tip, F.R6, 0, 2)];
  }
  // Delta : le bras i tourne autour de t = (−u_y, u_x, 0), à la distance Rb de l'axe ; x suit le bras, vers le coude
  return DELTA_U.map((u, i) => {
    const c = Math.cos(r[i]), s = Math.sin(r[i]), a = [c * u[0], c * u[1], -s], t = [-u[1], u[0], 0], y = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
    return P([R.Rb * u[0], R.Rb * u[1], 0], [a[0], y[0], t[0], a[1], y[1], t[1], a[2], y[2], t[2]], 2, 0);
  });
}
// Tous les repères d'une posture : k = '0' (base), '1' … 'n' (moteurs), 'T' (outil : toolR et la pointe du MGD)
function vueReperes(R, q) {
  return [{ k: '0', o: [0, 0, 0], M: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, ...vueAxes(R, q).map((A, i) => ({ ...A, k: String(i + 1) })), { k: 'T', o: fkSafe(R, q).tip.slice(), M: R.toolR(q).slice() }];
}
// Direction du segment mené par un moteur s'il valait a (°), les autres ne bougeant pas : a = 0 donne la référence de l'angle
const vuDir = (A, qi, a) => M3.v(M3.mul(A.M, VU_ROT[A.ax]((a - qi) * DEG)), VU_E[A.ref]);
const vueRepK = R => VUE.rep === 'T' || +VUE.rep >= 1 && +VUE.rep <= R.joints.length ? VUE.rep : 'T';
const vueMat = () => VUE.base || VUE.axes || VUE.outil;
// ---------- Calque SVG ----------
const _vu = { v: null };
const vuSet = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.setAttribute(k, v); } };
const vuTxt = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
const vuShow = (el, on) => { if (el._on !== on) { el._on = on; el.style.display = on ? '' : 'none'; } };
const vuSeg = (a, b) => a && b ? 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) : '';
const vuLigne = P => P.length > 1 && P.every(Boolean) ? 'M' + P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') : '';
const vuRond = (p, r) => p ? 'M' + (p[0] - r).toFixed(1) + ' ' + p[1].toFixed(1) + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0' : '';
function vueInit() {
  if (VUE.el) return;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), mk = (t, c, p) => { const e = document.createElementNS(NS, t); if (c) e.setAttribute('class', c); (p || svg).appendChild(e); return e; };
  svg.setAttribute('id', 'vu-svg'); svg.setAttribute('aria-hidden', 'true');
  const S = VUE.s = { g: mk('g', 'vu-g') };
  ['b0x', 'b0y', 'fh', 'fx', 'fy', 'fz', 'sx', 'sy', 'sz', 'ch', 'co', 'fan', 'ah', 'bu', 'rf', 'ar'].forEach(k => { S[k] = mk('path', 'vu-' + k, S.g); });
  // L'éventail s'arrête au bord des numéros des moteurs (dessinés dans la scène, donc dessous) : il ne raye plus le chiffre
  { const c = mk('clipPath', '', S.g); c.id = 'vu-trous'; S.tr = mk('path', '', c); S.tr.setAttribute('clip-rule', 'evenodd'); ['fan', 'ah', 'rf', 'ar'].forEach(k => S[k].setAttribute('clip-path', 'url(#vu-trous)')); }
  S.let = ['x', 'y', 'z'].map(c => mk('text', 'vu-let ' + c, S.g)); S.cot = [0, 1, 2].map(() => mk('text', 'vu-cot', S.g));
  S.ag = mk('g', 'vu-ag', S.g); S.agr = mk('rect', '', S.ag); S.agt = mk('text', '', S.ag);
  S.cb = mk('g', 'cb-s');                                         // chemins de l'écran Courbes (13_ecran_courbes.js)
  VUE.mk = mk; VUE.el = svg; $('labels').appendChild(svg);
}
// Point de la base → pixels de la scène (null derrière la caméra) ; mm de la scène par pixel d'écran, à cet endroit
function vuP(R, p) { const v = _vu.v || (_vu.v = new THREE.Vector3()); v.set(p[0], p[1], p[2]).applyMatrix4(R.g3.matrixWorld).project(T.camera); return v.z < 1 ? [(v.x + 1) / 2 * T.w, (1 - v.y) / 2 * T.h] : null; }
function vuMm(R, p) { const v = _vu.v || (_vu.v = new THREE.Vector3()); v.set(p[0], p[1], p[2]).applyMatrix4(R.g3.matrixWorld); return 2 * v.distanceTo(T.camera.position) * Math.tan(T.camera.fov * DEG / 2) / (T.vh || T.h || 1); }
// Empreinte de ce qui décide du dessin : caméra, taille de la scène, posture. Inchangée : rien à refaire.
function vuCle(R, q) {
  const e = T.camera.matrixWorld.elements, p = T.camera.projectionMatrix.elements; let k = T.w * 3.1 + T.h * 7.3 + (T.offL || 0) * 0.37 + (T.inB || 0) * 0.53;
  for (let i = 0; i < 16; i++) k += e[i] * (i + 1.37) + p[i] * (i + 17.11) * 101;
  for (let i = 0; i < q.length; i++) k += q[i] * (i + 3.7) * 5.3;
  return k;
}
// Pose un rectangle l × h près de (x, y) : le premier décalage de C qui ne touche rien de déjà posé et reste dans la scène.
// Le dernier choisi est essayé d'abord : l'étiquette ne saute pas d'une image à l'autre.
function vuLibre(B, id, x, y, l, h, C) {
  const m = VUE.pl, k0 = m[id] || 0, n = C.length;
  for (let j = 0; j < n; j++) {
    const k = (k0 + j) % n, cx = x + C[k][0], cy = y + C[k][1], a = [cx - l / 2 - 3, cy - h / 2 - 2, cx + l / 2 + 3, cy + h / 2 + 2];
    if (a[0] < 2 || a[1] < 2 || a[2] > T.w - 2 || a[3] > T.h - 2) continue;
    if (!B.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])) { m[id] = k; B.push(a); return [cx, cy]; }
  }
  // Tout est pris (téléphone) : la place la moins couverte, dans la scène
  let kb = 0, pire = 1e12; for (let k = 0; k < n; k++) { const x0 = x + C[k][0] - l / 2, y0 = y + C[k][1] - h / 2, x1 = x0 + l, y1 = y0 + h; let s = x0 < 2 || y0 < 2 || x1 > T.w - 2 || y1 > T.h - 2 ? 1e6 : 0;
    for (const b of B) s += Math.max(0, Math.min(x1, b[2]) - Math.max(x0, b[0])) * Math.max(0, Math.min(y1, b[3]) - Math.max(y0, b[1])); if (s < pire) { pire = s; kb = k; } }
  m[id] = kb; const cx = x + C[kb][0], cy = y + C[kb][1]; B.push([cx - l / 2, cy - h / 2, cx + l / 2, cy + h / 2]); return [cx, cy];
}
const vuNom = J => { const m = /^(\D+)(\d+)$/.exec(J.label); return m ? '<tspan class="vu-m">' + m[1] + '</tspan><tspan class="vu-i" dy="4">' + m[2] + '</tspan><tspan dy="-4"> </tspan>' : J.label + ' '; };
// Moteur dont on montre l'angle : celui qu'on survole, sinon le dernier réglé
const vueQi = R => Math.min(R.joints.length - 1, PD.hov != null ? PD.hov : UI.qi);
// Numéros des moteurs : le choix de Montrer. Dans une leçon qui n'affiche pas le panneau Montrer et qui parle des moteurs (panneau Moteurs
// montré, ou moteur, axe, θ₂, q₃ cités dans son texte), ils sont montrés quand même : le choix mémorisé ne change pas.
const VUE_LC = new Map();
function vueNum(R) {
  if (VUE.num || UI.ecran !== 'lecons') return VUE.num;
  const st = MS[R.id], m = st && MISSIONS[R.id][st.i]; if (!m) return false;
  if (!VUE_LC.has(m)) { const p = (m.pan || '').split(' '); VUE_LC.set(m, !p.includes('m') && (p.includes('q') || /moteur|axe [1-6]|[θq][₁-₆]/i.test([m.task, m.hint, m.learn, m.ask && m.ask.q].join(' ')))); }
  return VUE_LC.get(m);
}
function vueDessin(R, F) {
  if (!T.ok || !R.body || !R.kit) return; vueInit();
  const S = VUE.s, pil = UI.ecran === 'piloter', net = pil || UI.ecran === 'courbes', vu = R.body.root.visible !== false;      // net : écrans dont le calque remplace les aides de la scène
  if (R.frameBase) R.frameBase.visible = !net && vu; if (R.frameTool) R.frameTool.visible = !net;
  const num = vueNum(R); R.kit.badges.forEach(b => { b.sp.visible = num && vu; });
  if (net) { R.kit.arcs.forEach(a => { if (a) a.g.visible = false; }); R.kit.arrows.forEach(a => { if (a) a.g.visible = false; }); }      // l'éventail du calque remplace les secteurs de la scène
  const sansL = net && LBL === 'essentielles'; R.kit.labs.forEach(L => { if (sansL) { if (!L.off) { L.off = true; L._vu = true; } } else if (L._vu) { L.off = false; L._vu = false; } });
  const on = pil && vu && !T.op; vuShow(S.g, on); if (!on) { VUE.k = NaN; return; }
  const q = R.qv || R.q, n = R.joints.length, now = performance.now(), qi = vueQi(R);
  const tient = VUE.ang && !playing && (!!(UI.gl && UI.gl.va && UI.gl.sp === 'q') || FB.handK === 'q' && now - FB.handT < 900);
  if (tient) T.busy = true;                                       // les butées s'effacent un instant après le geste : il faut des images jusque-là
  const k = vuCle(R, q) + VUE.n * 0.71 + qi * 2.3 + (tient ? 0.5 : 0) + R.joints.length * 11;
  if (k === VUE.k && VUE.rid === R.id) return; VUE.k = k; VUE.rid = R.id;
  const P = p => vuP(R, p), f = F && F.tip ? F : fkSafe(R, q), tip = f.tip, st = P(tip), B = (T.covers || []).slice(), Fs = vueReperes(R, q), sz = FRAME_SIZE[R.id] || FRAME_DEFAULT;
  if (st) B.push([st[0] - 24, st[1] - 24, st[0] + 24, st[1] + 24]);                       // l'outil et sa poignée restent dégagés
  for (const L of T.labels) if (L.vis && !L.frm && L.w) B.push([L.cx - L.w / 2, L.cy - L.h / 2, L.cx + L.w / 2, L.cy + L.h / 2]);      // et les étiquettes de la scène (outil, A, B)
  // Robots plans et SCARA : le modèle géométrique ne dit pas à quelle hauteur est le bras ; les repères de ses moteurs sont dessinés à la hauteur de leur pastille
  if ((pdIs2D(R) || R.id === 'scara') && R.kit.badges.length === n) for (let j = 1; j <= (R.id === 'scara' ? 2 : n); j++) { R.kit.badges[j - 1].anchor.getWorldPosition(_vu.v); Fs[j].o = [Fs[j].o[0], Fs[j].o[1], _vu.v.z]; }
  let tr = `M0 0H${T.w}V${T.h}H0Z`; const rb = BADGE_PX / 2 + 1;
  if (num) R.kit.badges.forEach(b => { const v = _vu.v.copy(b.sp.position).project(T.camera); if (v.z < 1) { const x = (v.x + 1) / 2 * T.w, y = (1 - v.y) / 2 * T.h; B.push([x - rb - 1, y - rb - 1, x + rb + 1, y + rb + 1]); tr += `M${(x - rb).toFixed(1)} ${y.toFixed(1)}a${rb} ${rb} 0 1 0 ${2 * rb} 0a${rb} ${rb} 0 1 0 ${-2 * rb} 0Z`; } });
  vuSet(S.tr, 'd', tr);
  const plus = (o, d, l) => [o[0] + d[0] * l, o[1] + d[1] * l, o[2] + d[2] * l];
  // Angle du moteur réglé : éventail de la référence (angle nul) à la position actuelle ; butées pendant le réglage ; axe qui glisse : un trait
  let fan = '', ar = '', rf = '', bu = '', al = null, am = null;      // am : point de l'éventail auquel l'étiquette se rattache
  if (VUE.ang) {
    const A = Fs[qi + 1], J = R.joints[qi], v = q[qi], o = P(A.o);
    if (A.pr) {
      const z = vuCol(A.M, A.ax), e = P(plus(A.o, z, A.pr * v)); ar = vuSeg(o, e);
      if (tient) bu = vuSeg(P(plus(A.o, z, A.pr * J.min)), P(plus(A.o, z, A.pr * J.max)));
      if (o && e) { al = [(o[0] + e[0]) / 2, (o[1] + e[1]) / 2, 1, 0]; am = [al[0], al[1]]; }
    } else if (o) {
      const r = 46 * vuMm(R, A.o), pt = a => P(plus(A.o, vuDir(A, v, a), r)), m = Math.max(2, Math.ceil(Math.abs(v) / 5)), arc = [];
      for (let s = 0; s <= m; s++) arc.push(pt(v * s / m));
      const d = vuLigne(arc);
      if (d) {
        ar = d + vuSeg(o, arc[m]); rf = vuSeg(o, arc[0]); if (Math.abs(v) > 0.05) fan = 'M' + o[0].toFixed(1) + ' ' + o[1].toFixed(1) + 'L' + d.slice(1) + 'Z';
        const mi = arc[m >> 1], ux = mi[0] - o[0], uy = mi[1] - o[1], l = Math.hypot(ux, uy) || 1; al = [o[0], o[1], ux / l, uy / l]; am = mi;
      }
      if (tient) {
        const lo = Math.max(J.min, v - 359), hi = Math.min(J.max, v + 359), nb = Math.max(2, Math.ceil((hi - lo) / 6)), bt = [];
        for (let s = 0; s <= nb; s++) bt.push(P(plus(A.o, vuDir(A, v, lo + (hi - lo) * s / nb), r * 1.22)));
        bu = vuLigne(bt); if (bu) bu += vuSeg(o, bt[0]) + vuSeg(o, bt[nb]);
      }
    }
    vuShow(S.ag, !!al);
    if (al) {
      const val = J.unit === '°' ? fr(v, 1) + '°' : frInt(v) + ' mm', w = 44 + val.length * 8.6, d = 62 + Math.abs(al[2]) * w / 2 + Math.abs(al[3]) * 15;
      // Places essayées : contre l'éventail, d'abord dans son axe, puis en tournant autour du moteur ; plus loin seulement si tout est pris
      const rp = am ? Math.hypot(am[0] - al[0], am[1] - al[1]) : 0, tour = (g, plus) => { const cs = Math.cos(g * DEG), sn = Math.sin(g * DEG), ux = al[2] * cs - al[3] * sn, uy = al[2] * sn + al[3] * cs, l = rp + 12 + plus + Math.abs(ux) * w / 2 + Math.abs(uy) * 15; return [ux * l, uy * l]; };
      const c = vuLibre(B, 'a', al[0], al[1], w, 30, [...[0, 40, -40, 80, -80, 125, -125, 180].map(g => tour(g, 0)), ...[0, 60, -60, 120, -120, 180].map(g => tour(g, 30)), [al[2] * (d + 54), al[3] * (d + 54)]]);
      // Un trait fin relie l'étiquette à son éventail dès qu'elle en est écartée : on sait toujours de quel moteur elle parle
      if (am) { const px = clamp(am[0], c[0] - w / 2, c[0] + w / 2), py = clamp(am[1], c[1] - 15, c[1] + 15); if (Math.hypot(px - am[0], py - am[1]) > 5) ar += vuSeg(am, [px, py]); }
      vuSet(S.agr, 'x', (c[0] - w / 2).toFixed(1)); vuSet(S.agr, 'y', (c[1] - 15).toFixed(1)); vuSet(S.agr, 'width', w.toFixed(0)); vuSet(S.agr, 'height', '30'); vuSet(S.agr, 'rx', '10');
      vuSet(S.agt, 'x', c[0].toFixed(1)); vuSet(S.agt, 'y', (c[1] + 5.5).toFixed(1)); vuTxt(S.agt, vuNom(J) + '= ' + val); S.agt.setAttribute('data-v', val);
    }
  } else vuShow(S.ag, false);
  vuSet(S.fan, 'd', fan); vuSet(S.ar, 'd', ar); vuSet(S.ah, 'd', ar); vuSet(S.rf, 'd', rf); vuSet(S.bu, 'd', bu);
  // Repères : fins pour ceux qu'on montre, appuyé et lettré pour celui dont on lit la matrice
  const sel = vueMat() ? vueRepK(R) : null, d = ['', '', ''], ds = ['', '', '']; let dh = '', so = null; const bouts = [null, null, null];
  Fs.forEach((Fr, j) => {
    const s = Fr.k === sel, vis = j === 0 ? VUE.base : j <= n ? VUE.axes : VUE.outil; if (!vis && !s) return;
    const o = P(Fr.o), len = j === 0 ? sz.base : sz.tool; if (!o) return;
    for (let a = 0; a < 3; a++) { const e = P(plus(Fr.o, vuCol(Fr.M, a), len)), t = vuSeg(o, e); dh += t; if (s) { ds[a] += t; bouts[a] = e; so = o; } else d[a] += t; }
  });
  ['x', 'y', 'z'].forEach((c, a) => {
    vuSet(S['f' + c], 'd', d[a]); vuSet(S['s' + c], 'd', ds[a]);
    const e = bouts[a], L = S.let[a]; vuShow(L, !!e); if (!e) return;
    const ux = e[0] - so[0], uy = e[1] - so[1], l = Math.hypot(ux, uy) || 1; vuSet(L, 'x', (e[0] + ux / l * 13).toFixed(1)); vuSet(L, 'y', (e[1] + uy / l * 13 + 6).toFixed(1)); vuTxt(L, c + '<tspan class="vu-i" dy="4">' + (sel === 'T' ? 'T' : sel) + '</tspan>');
    B.push([e[0] + ux / l * 13 - 12, e[1] + uy / l * 13 - 11, e[0] + ux / l * 13 + 12, e[1] + uy / l * 13 + 11]);
  });
  vuSet(S.fh, 'd', dh);
  // Cotes de l'outil : X le long de x de la base, Y jusqu'à l'aplomb de l'outil, Z jusqu'à l'outil ; les axes de la base en rappel
  const o0 = P([0, 0, 0]), b0 = VUE.pos && !VUE.base;
  vuSet(S.b0x, 'd', b0 ? vuSeg(o0, P([sz.base, 0, 0])) : ''); vuSet(S.b0y, 'd', b0 ? vuSeg(o0, P([0, sz.base, 0])) : '');
  const nb = pdIs2D(R) ? 2 : 3, C = [[0, 0, 0], [tip[0], 0, 0], [tip[0], tip[1], 0], [tip[0], tip[1], tip[2]]].map(P); let co = '';
  for (let i = 0; i < 3; i++) {
    const a = C[i], b = C[i + 1], L = S.cot[i], vis = VUE.pos && i < nb && !!a && !!b && Math.abs(tip[i]) >= 0.5; vuShow(L, vis); if (!vis) { vuSet(L, 'data-v', frInt(tip[i])); continue; }      // cote nulle : aucun trait à coter, le panneau dit déjà 0
    co += vuSeg(a, b) + (i < nb - 1 ? vuRond(b, 3) : '');
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let nx = l > 1 ? -dy / l : 0, ny = l > 1 ? dx / l : 1; if (i < 2 ? ny < 0 : nx < 0) { nx = -nx; ny = -ny; }
    const val = frInt(tip[i]), w = 52 + val.length * 10, r = 9 + Math.abs(nx) * w / 2 + Math.abs(ny) * 11;
    const c = vuLibre(B, 'c' + i, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, w, 22, [[nx * r, ny * r], [-nx * r, -ny * r], [nx * r + dx * 0.3, ny * r + dy * 0.3], [nx * r - dx * 0.3, ny * r - dy * 0.3], [nx * (r + 24), ny * (r + 24)], [-nx * (r + 24), -ny * (r + 24)], [-nx * r + dx * 0.3, -ny * r + dy * 0.3], [-nx * r - dx * 0.3, -ny * r - dy * 0.3]]);
    vuSet(L, 'x', c[0].toFixed(1)); vuSet(L, 'y', (c[1] + 6).toFixed(1)); vuSet(L, 'data-v', val);
    vuTxt(L, '<tspan class="vu-k">' + 'XYZ'[i] + '</tspan><tspan dx="6">' + val + '</tspan><tspan class="vu-u" dx="4">mm</tspan>');
  }
  vuSet(S.co, 'd', co); vuSet(S.ch, 'd', co);
}
// ---------- Panneau Montrer, carte Matrice ----------
{
  const m = document.createElement('section'); m.className = 'verre pan'; m.id = 'bc-mat'; m.setAttribute('aria-label', 'Matrice du repère choisi'); m.hidden = true;
  document.querySelector('#band .col.col-d').appendChild(m);
  VUE.b = Object.fromEntries(VUE_K.map(k => [k, document.querySelector('#bc-m [data-vu="' + k + '"]')]));
  $('bc-m').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset.vu;
    if (k) { VUE[k] = !VUE[k]; if (VUE[k] && k === 'outil') VUE.rep = 'T'; if (VUE[k] && k === 'axes') VUE.rep = String(vueQi(cur) + 1); }
    else if (b.id === 'vu-tous') { const on = !(VUE.base && VUE.axes && VUE.outil); VUE.base = VUE.axes = VUE.outil = on; }
    else if (b.id !== 'trbtn') return;
    VUE.n++; vueSave(); refresh();
  });
  m.addEventListener('click', e => { const b = e.target.closest('[data-vrep]'); if (!b) return; VUE.rep = b.dataset.vrep; VUE.n++; refresh(); const f = m.querySelector('[data-vrep="' + VUE.rep + '"]'); if (f) f.focus({ preventScroll: true }); });
}
function vuePanneau(R) {
  VUE_K.forEach(k => { const b = VUE.b[k]; if (b && b._p !== VUE[k]) { b._p = VUE[k]; b.setAttribute('aria-pressed', VUE[k]); } });
  const mat = vueMat(), tout = VUE.base && VUE.axes && VUE.outil, tb = $('vu-tous'), tt = tout ? 'Cacher' : 'Tout voir';
  if (tb.textContent !== tt) { tb.textContent = tt; tb.setAttribute('aria-pressed', tout); }
  const lg = $('vu-xyz'), c = $('bc-mat'); if (lg.hidden === mat) lg.hidden = !mat;
  if (c.hidden === mat) { c.hidden = !mat; document.body.classList.toggle('vmat', mat); if (window.layoutSync) layoutSync(); }
  if (!mat) return;
  const n = R.joints.length, sel = vueRepK(R), key = R.id + '|' + n;
  if (VUE.mat !== key) {
    VUE.mat = key; VUE.msel = '';
    c.innerHTML = '<div class="tete"><h2>Matrice <span class="m" id="vu-mt"></span></h2>' + MOT('Où est un repère, vu depuis la base. Colonnes x, y, z : ses trois axes. Colonne O : son origine, en mm. 1 à ' + n + ' : les repères des moteurs. T : celui de l’outil.' + (R.id === 'r6' ? ' Tous les angles à zéro, les repères des moteurs ont la même orientation que la base : l’axe qui tourne n’est donc pas toujours z, comme il l’est dans un tableau de Denavit-Hartenberg.' : '')) + '</div>'
      + '<div class="qui" role="group" aria-label="Repère dont on lit la matrice" style="grid-template-columns:repeat(' + (n + 1) + ',1fr)">' + [...R.joints.map((J, i) => String(i + 1)), 'T'].map(k => '<button type="button" data-vrep="' + k + '" aria-pressed="false" title="' + (k === 'T' ? 'Repère de l’outil' : 'Repère du moteur ' + k + ', ' + NOMS_Q[R.id][k - 1]) + '">' + k + '</button>').join('') + '</div>'
      + '<div class="vu-mat">' + [['x', 'var(--ax)'], ['y', 'var(--ay)'], ['z', 'var(--az)'], ['O', 'var(--o)']].map(([l, k]) => '<div style="--k:' + k + '"><b class="m">' + l + '</b><span></span><span></span><span></span></div>').join('') + '</div><p class="vu-tour" id="vu-tour"></p>';
    VUE.c = [...c.querySelectorAll('.vu-mat span')]; VUE.q = [...c.querySelectorAll('[data-vrep]')];
  }
  if (VUE.msel !== sel) { VUE.msel = sel; VUE.q.forEach(b => b.setAttribute('aria-pressed', b.dataset.vrep === sel)); $('vu-mt').innerHTML = '<sup>0</sup>T<sub>' + (sel === 'T' ? 'outil' : sel) + '</sub>'; }
  const Fr = vueReperes(R, R.q).find(f => f.k === sel), a = '<span class="m">' + 'xyz'[Fr.ax] + '<sub>' + sel + '</sub></span>', tour = sel === 'T' ? '' : 'Ce moteur ' + (Fr.pr ? 'glisse le long de ' : 'tourne autour de ') + a + '.';
  { const e = $('vu-tour'); if (e._h !== tour) { e._h = tour; e.innerHTML = tour; e.hidden = !tour; } }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const t = j < 3 ? fr(Fr.M[3 * i + j], 2) : frInt(Fr.o[i]), e = VUE.c[3 * j + i]; if (e.textContent !== t) e.textContent = t; }
}
ECRANS.piloter = { sync: vuePanneau };
// ---------- Tests intégrés ----------
TESTS_ECRAN.push(add => {
  if (!T.ok) { add('Traits 3D de l’écran Piloter', true, 'pas de scène 3D'); return; }
  const S0 = { rep: VUE.rep, hov: PD.hov, qi: UI.qi }, ls = (() => { try { return localStorage.getItem('atelier2-montrer'); } catch (e) { return null; } })(); VUE_K.forEach(k => { S0[k] = VUE[k]; });
  const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  try {
    ROBOTS.forEach(R => {
      selectRobot(R.id); if (R.wk) wkClose(R); playing = null; ecranSet('piloter'); PD.hov = null;
      const n = R.joints.length, nb = pdIs2D(R) ? 2 : 3; let eC = true, eT = 0, eM = true, eA = 0, eO = 0, vus = 0; const lu = [];
      [R.q0, R.q0.map((v, i) => clamp(v + [7, -9, 11, 13, -6, 8][i], R.joints[i].min, R.joints[i].max))].forEach((q, np) => {
        poserQ(R, q); setMode(R, 'joint'); R.qv = null; Object.assign(VUE, { pos: true, ang: true, base: true, axes: true, outil: true, rep: 'T' }); UI.qi = np % n; VUE.n++; refresh(); vueDessin(R, null);
        const f = R.fk(q), S = VUE.s, tR = R.toolR(q), Fs = vueReperes(R, q), Ft = Fs[n + 1];
        for (let i = 0; i < nb; i++) { const v = S.cot[i].getAttribute('data-v'), nulle = Math.abs(f.tip[i]) < 0.5; if ((S.cot[i].style.display === 'none') !== nulle || v !== frInt(f.tip[i]) || !nulle && !/mm$/.test(S.cot[i].textContent)) eC = false; if (!np) lu.push('XYZ'[i] + ' ' + v); vus++; }      // une cote nulle est cachée
        if (nb === 2 && S.cot[2].style.display !== 'none') eC = false;
        const J = R.joints[UI.qi], va = J.unit === '°' ? fr(q[UI.qi], 1) + '°' : frInt(q[UI.qi]) + ' mm'; if (S.agt.getAttribute('data-v') !== va || S.ag.style.display === 'none') eC = false;
        eT = Math.max(eT, ...Ft.M.map((v, i) => Math.abs(v - tR[i])), ...Ft.o.map((v, i) => Math.abs(v - f.tip[i])));
        VUE.c.forEach((e, c) => { const j = (c / 3) | 0, i = c % 3; if (e.textContent !== (j < 3 ? fr(tR[3 * i + j], 2) : frInt(f.tip[i]))) eM = false; });
        Fs.forEach(Fr => { const I = M3.mul(M3.tr(Fr.M), Fr.M), x = vuCol(Fr.M, 0), y = vuCol(Fr.M, 1), z = vuCol(Fr.M, 2), w = X(x, y); eO = Math.max(eO, ...I.map((v, i) => Math.abs(v - (i % 4 ? 0 : 1))), ...w.map((v, i) => Math.abs(v - z[i]))); });
        if (R.id === 'delta') DELTA_U.forEach((u, i) => { const A = Fs[i + 1], x = vuCol(A.M, 0); eA = Math.max(eA, Math.abs(Math.hypot(f.tip[0] + R.Rp * u[0] - A.o[0] - R.La * x[0], f.tip[1] + R.Rp * u[1] - A.o[1] - R.La * x[1], f.tip[2] - A.o[2] - R.La * x[2]) - R.Lb)); });
        else R.joints.forEach((J, i) => {
          // la pointe tourne autour de l'axe du repère i (ou glisse le long) : vitesse du MGD par différence centrée contre ω × (P − O)
          const h = 1e-3, a = q.slice(), b = q.slice(); a[i] += h; b[i] -= h; const pa = R.fk(a).tip, pb = R.fk(b).tip, d = pa.map((v, k) => (v - pb[k]) / (2 * h * (J.unit === '°' ? DEG : 1)));
          const A = Fs[i + 1], z = vuCol(A.M, A.ax), e = A.pr ? z.map(v => v * A.pr) : X(z, f.tip.map((v, k) => v - A.o[k])); eA = Math.max(eA, Math.hypot(d[0] - e[0], d[1] - e[1], d[2] - e[2]));
        });
      });
      add(R.name + ' : cotes et angle affichés égaux au MGD, cote nulle cachée', eC && vus === 2 * nb, lu.join(', ') + ' mm');
      add(R.name + ' : repère de l’outil égal à toolR, matrice exacte', eT < 1e-12 && eM && eO < 1e-12, 'écart ' + eT.toExponential(1) + ', orthonormalité ' + eO.toExponential(1));
      add(R.name + ' : repères des moteurs cohérents avec le MGD', eA < 1e-3, 'écart ' + eA.toExponential(1) + (R.id === 'delta' ? ' mm sur la longueur des avant-bras' : ' mm/rad sur la vitesse de la pointe'));
    });
    selectRobot('r6'); Object.assign(VUE, { pos: true, base: false, axes: false, outil: false }); $('vu-pos').click(); const a = !VUE.pos && $('vu-pos').getAttribute('aria-pressed') === 'false' && VUE.s.cot[0].style.display !== 'none';
    vueDessin(cur, null); let mem = ''; try { mem = localStorage.getItem('atelier2-montrer') || ''; } catch (e) {}
    const b = VUE.s.cot[0].style.display === 'none' && /"pos":false/.test(mem); $('vu-tous').click(); const c = VUE.base && VUE.axes && VUE.outil && !$('bc-mat').hidden && $('vu-tous').textContent === 'Cacher';
    add('Montrer : un clic cache les cotes, le choix est mémorisé, Tout voir ouvre la matrice', a && b && c, [a, b, c].map(v => v ? 'oui' : 'non').join(', '));
    // Numéros des moteurs, sous huit directions et trois reculs : tous là, devant le robot, de la même taille à l'écran, jamais l'un sur l'autre
    const C = T.camera, p0 = C.position.clone(), q0 = C.quaternion.clone(), but = T.controls.target.clone(), pas = [];
    ROBOTS.forEach(R => {
      selectRobot(R.id); ecranSet('piloter'); VUE.num = true; refresh(); vueDessin(R, null); const B = R.kit.badges; let nP = 0, eT = 0, serre = 1e9;
      if (B.length !== R.joints.length || !B.every(b => b.sp.visible && !b.sp.material.depthTest)) pas.push(R.id + ' : ' + B.filter(b => b.sp.visible).length + ' sur ' + R.joints.length);
      for (let k = 0; k < 24; k++) {
        const a = (k % 8) * Math.PI / 4 + 0.2, d = [700, 1500, 3200][(k / 8) | 0]; C.position.set(but.x + d * Math.cos(a), but.y + d * Math.sin(a), but.z + d * 0.45); C.lookAt(but); C.updateMatrixWorld(); badgesPose(R.kit);
        const x = V3().setFromMatrixColumn(C.matrixWorld, 0), E = B.map(b => { const e = b.sp.position.clone().project(C), g = b.sp.position.clone().addScaledVector(x, b.sp.scale.x).project(C); return [e.x * T.w / 2, e.y * T.h / 2, (g.x - e.x) * T.w / 2]; });
        E.forEach((e, i) => { eT = Math.max(eT, Math.abs(e[2] - BADGE_PX)); for (let j = 0; j < i; j++) { serre = Math.min(serre, Math.hypot(e[0] - E[j][0], e[1] - E[j][1])); } }); nP++;
      }
      if (eT > 1.5 || serre < BADGE_PX) pas.push(`${R.id} : taille à ${eT.toFixed(1)} px près, écart mini ${serre.toFixed(1)} px`);
    });
    C.position.copy(p0); C.quaternion.copy(q0); C.updateMatrixWorld();
    add('Numéros des moteurs : tous visibles, ' + BADGE_PX + ' px à l’écran, jamais l’un sur l’autre', !pas.length, pas.join(' ; ') || 'cinq robots, 24 vues chacun');
    // Numéros coupés dans Piloter : une leçon qui parle des moteurs sans montrer le panneau Montrer les affiche quand même
    const E0 = UI.ecran, R2 = byId.r2, i0 = MS.r2.i, vusN = () => { vueDessin(cur, null); return cur.kit.badges.length > 0 && cur.kit.badges.every(x => x.sp.visible); };
    selectRobot('r2'); VUE.num = false; ecranSet('piloter'); refresh(); const n0 = vusN();
    MS.r2.i = MISSIONS.r2.findIndex(x => (x.pan || '').split(' ').includes('q') && !(x.pan || '').split(' ').includes('m')); ecranSet('lecons'); refresh(); const n1 = vusN(), n2 = VUE.num;
    MS.r2.i = i0; ecranSet(E0); refresh();
    add('Leçons : numéros des moteurs montrés quand la leçon en parle, choix de Montrer inchangé', !n0 && n1 && n2 === false, [n0, n1, n2].join(', '));
  } finally {
    VUE_K.forEach(k => { VUE[k] = S0[k]; }); VUE.rep = S0.rep; PD.hov = S0.hov; UI.qi = S0.qi; VUE.n++;
    try { if (ls === null) localStorage.removeItem('atelier2-montrer'); else localStorage.setItem('atelier2-montrer', ls); } catch (e) {}
  }
});
// Deux repères, deux noms : celui du calcul plan du 2R est l'avant-bras ; celui de l'outil a un demi-tour de plus. 6 axes : l'axe annoncé sous la matrice est celui qui tourne
TESTS_ECRAN.push(add => {
  const S0 = { r: cur.id, e: UI.ecran, axes: VUE.axes, base: VUE.base, outil: VUE.outil, rep: VUE.rep, niv: level, co: calcOpen, pt: ptab }, ls = (() => { try { return localStorage.getItem('atelier2-montrer'); } catch (e) { return null; } })();
  try {
    selectRobot('r2'); const R = cur; if (R.wk) wkClose(R); ecranSet('piloter'); poserQ(R, [25, 70]); setMode(R, 'joint'); level = 'sup'; calcOpen = true; panelShow(true); setPane('ana'); const t = $('calc').textContent, a = 95 * DEG, M = R.toolR(R.q), D = M3.mul(M3.rz(a), M3.rx(Math.PI)), e = Math.max(...M.map((v, i) => Math.abs(v - D[i]))); panelShow(false);
    add('2R : la matrice du calcul plan est celle de l’avant-bras, l’outil a un demi-tour de plus', /Tavant-bras/.test(t) && !/0Toutil/.test(t) && /demi-tour autour de x/.test(t) && e < 1e-12, 'écart ' + e.toExponential(1));
    const lu = id => { selectRobot(id); if (cur.wk) wkClose(cur); ecranSet('piloter'); VUE.axes = true; return cur.joints.map((J, i) => { VUE.rep = String(i + 1); refresh(); return $('vu-tour').textContent; }); }, X = lu('r6'), s = lu('scara'); VUE.rep = 'T'; refresh(); const T0 = $('vu-tour').hidden;
    // Contrôle à part : la colonne annoncée ne change pas quand le moteur tourne, les deux autres si
    selectRobot('r6'); const q = [20, 30, -20, 40, 50, 60], P = cur, fixe = X.map((x, i) => { const p = q.slice(); p[i] += 10; const A = vueAxes(P, q)[i].M, B = vueAxes(P, p)[i].M; return ['x', 'y', 'z'].filter((c, k) => Math.hypot(...vuCol(A, k).map((v, n) => v - vuCol(B, k)[n])) < 1e-9).join(''); });
    add('Montrer, Axes : la carte dit autour de quel axe tourne chaque moteur', X.every((x, i) => x === `Ce moteur tourne autour de ${fixe[i]}${i + 1}.`) && fixe.join('') === 'zyyxyx' && /glisse le long de z3/.test(s[2]) && T0, fixe.join(', ') + ' ; SCARA, axe 3 : ' + s[2]);
  } finally { level = S0.niv; calcOpen = S0.co; Object.assign(VUE, { axes: S0.axes, base: S0.base, outil: S0.outil, rep: S0.rep }); VUE.n++; try { if (ls === null) localStorage.removeItem('atelier2-montrer'); else localStorage.setItem('atelier2-montrer', ls); } catch (e) {} panelShow(false); setPane(S0.pt, true); selectRobot(S0.r); ecranSet(S0.e); refresh(); }
});

// =====================================================================
// 4 ter. Programme de points, outils, pièces à saisir (ateliers industriels)
// =====================================================================
// Un programme est une liste de lignes, comme sur le pupitre d'un vrai robot :
//   { k: 'J', p } MoveJ vers le point p, { k: 'L', p } MoveL vers p, { k: 'G' } action « marche » de l'outil (fermer la pince, aspirer, colle ON),
//   { k: 'O' } action « arrêt » (ouvrir, relâcher, colle OFF). p = { q, op, cfg, tip, name } : la posture apprise, comme un point « teach » réel.
// compileProg simule TOUT le programme avant de le jouer : trajectoires (planJ / planL), loi horaire (profil choisi, arrêt à chaque point),
// prises et déposes (quelle pièce, où elle retombe), collisions des pièces tenues, de l'outil et du bras. La lecture ne fait ensuite que rejouer.
// Poses rigides { R, p } : R rotation 3 × 3 (par lignes, comme M3), p position (mm), dans le repère base du robot.
const PZ = {
  mul(a, b) { return { R: M3.mul(a.R, b.R), p: M3.v(a.R, b.p).map((v, i) => v + a.p[i]) }; },
  inv(a) { const Rt = M3.tr(a.R); return { R: Rt, p: M3.v(Rt, a.p).map(v => -v) }; },
  at(a, x) { return M3.v(a.R, x).map((v, i) => v + a.p[i]); },                     // point local → repère base
  up(x, y, z, yaw) { return { R: M3.rz(yaw * DEG), p: [x, y, z] }; },               // pièce posée debout, tournée de yaw autour de Z
};
// Outils. acts : libellés des deux actions ; st : état affiché (arrêt, marche) ; dwell : durée de l'action (s), pendant laquelle le robot est immobile.
const TOOLS = {
  pen: { name: 'Stylo' },
  glue: { name: 'Buse de colle', on: 'Colle ON', off: 'Colle OFF', st: ['fermée', 'ouverte'], dwell: 0.1 },
  cup: { name: 'Ventouse', on: 'Aspirer', off: 'Relâcher', st: ['au repos', 'aspire'], dwell: 0.25 },
  grip: { name: 'Pince', on: 'Fermer', off: 'Ouvrir', st: ['ouverte', 'fermée'], dwell: 0.3 },
  paste: { name: 'Seringue de pâte', on: 'Pâte ON', off: 'Pâte OFF', st: ['fermée', 'ouverte'], dwell: 0.15 },
  spray: { name: 'Pistolet', on: 'Peinture ON', off: 'Peinture OFF', st: ['fermé', 'ouvert'], dwell: 0.1 },
  screw: { name: 'Visseuse', on: 'Visser', off: 'Arrêt', st: ['arrêtée', 'en rotation'], dwell: 0.8 },
  torch: { name: 'Torche MIG', on: 'Soudure ON', off: 'Soudure OFF', st: ['éteinte', 'arc allumé'], dwell: 0.2 },
};
// Outils « à trace » : ils ne saisissent rien, ils laissent une trace tant qu'ils sont ouverts (colle, pâte, peinture, cordon de soudure)
const TRACE = { glue: 1, paste: 1, spray: 1, torch: 1 };
// Géométrie de la main de chaque robot. Pince : axis = axe du repère outil le long duquel les doigts se ferment, open = ouverture (mm),
// depth = distance du bout des doigts (le point piloté) au milieu des patins. Ventouse : len = longueur sous le point piloté.
// Bras plans (2R, 3R) : la ventouse est au bout d'un vérin pneumatique vertical ; au repos (haut), sa lèvre est à LIFT au-dessus de la feuille, et la pièce tenue pend dessous.
const HAND = { scara: { axis: 0, open: 39, depth: 14 }, r6: { axis: 1, open: 77, depth: 11 }, delta: { len: 40 } }, LIFT = 40;
const toolOf = R => R.wk ? R.wk.def.tool : R.tool0;
const actsOf = R => { const t = TOOLS[toolOf(R)]; return t && t.on ? t : null; };
function toolPose(R, q) { const f = R.fk(q); return f.err ? null : { R: R.toolR(q), p: f.tip.slice() }; }
const objPose = o => o.Rm ? { R: o.Rm, p: [o.x, o.y, o.z] } : PZ.up(o.x, o.y, o.z, o.yaw || 0);
function heldPose(R, o, q) { const T = toolPose(R, q); if (!T) return objPose(o); const P = PZ.mul(T, o.rel); if (R.floorTool) P.p[2] = LIFT - o.h; return P; }
const poseOf = (R, o, q) => o.held ? heldPose(R, o, q) : objPose(o);
// Points du dessous d'une pièce, dans son repère (origine au centre du dessous, z vers le haut)
const footPts = o => o.shape === 'box' ? [[0, 0, 0], [o.sx / 2, o.sy / 2, 0], [-o.sx / 2, o.sy / 2, 0], [o.sx / 2, -o.sy / 2, 0], [-o.sx / 2, -o.sy / 2, 0]]
  : [[0, 0, 0], [o.r, 0, 0], [-o.r, 0, 0], [0, o.r, 0], [0, -o.r, 0]];
const topPts = o => footPts(o).map(p => [p[0], p[1], o.h]);
// Le point (x, y) est-il sur l'empreinte de la pièce posée o ?
function inFoot(o, x, y, m = 0) {
  const c = Math.cos((o.yaw || 0) * DEG), s = Math.sin((o.yaw || 0) * DEG), dx = x - o.x, dy = y - o.y, lx = c * dx + s * dy, ly = -s * dx + c * dy;
  return o.shape === 'box' ? Math.abs(lx) <= o.sx / 2 + m && Math.abs(ly) <= o.sy / 2 + m : Math.hypot(lx, ly) <= o.r + m;
}
// Surfaces d'un poste : { r: [x0, x1, y0, y1] } ou { c: [cx, cy, rayon] }, z (dessus), name. La PREMIÈRE qui contient le point l'emporte :
// les logements (trous, alvéoles) sont donc listés avant la plaque qui les porte.
// { o: [cx, cy, demi-longueur, demi-largeur, angle] } : logement rectangulaire tourné (angle en degrés)
function inSurf(s, x, y) {
  if (s.r) return x >= s.r[0] && x <= s.r[1] && y >= s.r[2] && y <= s.r[3];
  if (s.c) return Math.hypot(x - s.c[0], y - s.c[1]) <= s.c[2];
  const c = Math.cos(s.o[4] * DEG), n = Math.sin(s.o[4] * DEG), dx = x - s.o[0], dy = y - s.o[1];
  return Math.abs(c * dx + n * dy) <= s.o[2] && Math.abs(-n * dx + c * dy) <= s.o[3];
}
function pointSupport(W, objs, x, y, skip) {
  let z = W.def.floor || 0, what = W.def.floorName || 'la table';
  for (const s of W.def.surf) if (inSurf(s, x, y)) { z = s.z; what = s.name; break; }
  objs.forEach((o, j) => { if (j !== skip && !o.held && !o.holder && inFoot(o, x, y) && o.z + o.h > z) { z = o.z + o.h; what = o.label ? `${o.label}` : 'une autre pièce'; } });
  return { z, what };
}
// Où retombe une pièce lâchée : debout, à la verticale du point où on l'a lâchée, sur l'appui le plus haut sous l'un de ses points d'appui.
// Un support qui tient la pièce (mandrin, étau : W.def.holders) la garde exactement à sa place si elle y arrive assez juste.
function restOf(R, W, objs, i, P) {
  const o = objs[i], x = P.p[0], y = P.p[1], yaw = wrap180(Math.atan2(P.R[3], P.R[0]) / DEG), az = [P.R[2], P.R[5], P.R[8]];
  for (const h of W.def.holders || []) if (Math.hypot(x - h.p[0], y - h.p[1], P.p[2] - h.p[2]) <= h.tol && az[0] * h.ax[0] + az[1] * h.ax[1] + az[2] * h.ax[2] >= h.tolA)
    return { x: h.p[0], y: h.p[1], z: h.p[2], yaw, Rm: frameZ(h.ax, [P.R[0], P.R[3], P.R[6]]), holder: h.name };
  const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG); let z = -Infinity, what = '';
  for (const p of footPts(o)) { const S = pointSupport(W, objs, x + c * p[0] - s * p[1], y + s * p[0] + c * p[1], i); if (S.z > z) { z = S.z; what = S.what; } }
  return { x, y, z, yaw, Rm: null, holder: null, on: what };
}
// Prise : quelle pièce l'outil saisit-il dans la posture q ? Sinon, pourquoi (pour la plus proche) : c'est le message montré à l'élève.
function graspFind(R, W, objs, q) {
  const tk = toolOf(R), H = HAND[R.id] || {}, T = toolPose(R, q);
  if (!T || !W) return { i: -1, why: 'Il n’y a aucune pièce à saisir ici.' };
  const zt = [T.R[2], T.R[5], T.R[8]];
  let best = null;
  objs.forEach((o, i) => {
    if (o.held) return;
    const P = objPose(o), Pi = PZ.inv(P), zl = M3.v(Pi.R, zt);           // axe d'approche de l'outil, vu dans le repère de la pièce
    let why = null, d;
    if (tk === 'cup') {
      const pt = R.floorTool ? [T.p[0], T.p[1], o.z + o.h] : T.p.map((v, k) => v + H.len * zt[k]), l = PZ.at(Pi, pt);
      d = Math.hypot(l[0], l[1]) + Math.abs(l[2] - o.h);
      if (Math.hypot(l[0], l[1]) > 8) why = `La ventouse est à ${frInt(Math.hypot(l[0], l[1]))} mm du centre de la pièce (vue de dessus) : il faut moins de 8 mm.`;
      else if (l[2] - o.h > 6) why = `La ventouse est ${frInt(l[2] - o.h)} mm au-dessus de la pièce : elle aspire de l’air. Il faut la poser dessus (à 6 mm près).`;
      else if (l[2] - o.h < -6) why = 'La ventouse est enfoncée dans la pièce.';
      else if (zl[2] > -0.96) why = 'La ventouse n’est pas perpendiculaire au dessus de la pièce : elle ne plaque pas.';
    } else if (tk === 'grip') {
      const pt = T.p.map((v, k) => v - H.depth * zt[k]), l = PZ.at(Pi, pt), cl = M3.v(Pi.R, [T.R[H.axis], T.R[3 + H.axis], T.R[6 + H.axis]]), r = Math.hypot(l[0], l[1]);
      d = r + Math.max(0, 6 - l[2]) + Math.max(0, l[2] - (o.h - 4));
      const ang = wrap180(Math.atan2(cl[1], cl[0]) / DEG), off = Math.abs(((ang % 90) + 135) % 90 - 45), wid = o.shape === 'box' ? (Math.abs(wrap180(ang)) < 45 || Math.abs(wrap180(ang)) > 135 ? o.sx : o.sy) : 2 * o.r;
      if (r > 7) why = `Le centre de la pince est à ${frInt(r)} mm de l’axe de la pièce : il faut moins de 7 mm.`;
      else if (l[2] < 6) why = `Les doigts sont trop bas de ${frInt(6 - l[2])} mm : remonte la pince.`;
      else if (l[2] > o.h - 4) why = `Les doigts passent au-dessus de la pièce (${frInt(l[2] - o.h + 4)} mm trop haut) : ils se ferment dans le vide.`;
      else if (Math.abs(cl[2]) > 0.26) why = 'Les doigts ne serrent pas perpendiculairement à l’axe de la pièce : ils glisseraient dessus.';
      else if (o.shape === 'box' && off > 12) why = `Les doigts ne sont pas parallèles aux faces (écart ${frInt(off)}°) : tourne l’outil.`;
      else if (wid > H.open - 2) why = `La pièce fait ${frInt(wid)} mm de large de ce côté : la pince ne s’ouvre qu’à ${H.open} mm.`;
      else if (o.shape === 'box' && zl[2] > -0.96) why = 'Un bloc se prend par le dessus : l’outil doit être perpendiculaire à sa face.';
    } else return;
    if (!best || d < best.d) best = { i, d, why, P };
  });
  if (!best) return { i: -1, why: 'Il n’y a plus de pièce libre.' };
  if (best.why) return { i: -1, why: best.why };
  const T0 = { R: T.R, p: T.p.slice() };
  return { i: best.i, rel: PZ.mul(PZ.inv(T0), best.P) };
}
// Distance d'un segment 2D à un rectangle [x0, x1, y0, y1] (0 s'ils se coupent)
const _srPs = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? clamp(((px - x0) * dx + (py - y0) * dy) / l, 0, 1) : 0; return Math.hypot(px - x0 - t * dx, py - y0 - t * dy); };
const _srCr = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-12) return false; const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return u >= 0 && u <= 1 && v >= 0 && v <= 1; };
function segRect(ax, ay, bx, by, r) {
  const x0 = r[0], x1 = r[1], y0 = r[2], y1 = r[3];
  if ((ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1) || (bx >= x0 && bx <= x1 && by >= y0 && by <= y1)) return 0;
  if (_srCr(ax, ay, bx, by, x0, y0, x1, y0) || _srCr(ax, ay, bx, by, x1, y0, x1, y1) || _srCr(ax, ay, bx, by, x1, y1, x0, y1) || _srCr(ax, ay, bx, by, x0, y1, x0, y0)) return 0;
  return Math.min(_srPs(x0, y0, ax, ay, bx, by), _srPs(x1, y0, ax, ay, bx, by), _srPs(x1, y1, ax, ay, bx, by), _srPs(x0, y1, ax, ay, bx, by),
    _srPs(ax, ay, x0, y0, x1, y0), _srPs(ax, ay, x1, y0, x1, y1), _srPs(ax, ay, x1, y1, x0, y1), _srPs(ax, ay, x0, y1, x0, y0),
    _srPs(bx, by, x0, y0, x1, y0), _srPs(bx, by, x1, y0, x1, y1), _srPs(bx, by, x1, y1, x0, y1), _srPs(bx, by, x0, y1, x0, y0));
}
// Segments du bras d'un robot plan (vue de dessus) et leur demi-largeur, pour les obstacles verticaux (poteaux)
function armSegs(R, q) {
  const L = R.id === 'r3' ? [R.L1, R.L2, R.L3] : [R.L1, R.L2], W = R.id === 'r3' ? [40, 30, 22] : [40, 30], out = []; let x = 0, y = 0, a = 0;
  L.forEach((l, k) => { a += q[k] * DEG; const nx = x + l * Math.cos(a), ny = y + l * Math.sin(a); out.push({ a: [x, y], b: [nx, ny], r: W[k], k }); x = nx; y = ny; });
  out.push({ a: [x, y], b: [x, y], r: 17, k: L.length });          // porte-outil au bout du bras
  return out;
}
const inBox = (b, p, m = 0) => p[0] >= b[0] - m && p[0] <= b[1] + m && p[1] >= b[2] - m && p[1] <= b[3] + m && p[2] >= b[4] - m && p[2] <= b[5] + m;
const SEG_NAME = ['le segment 1', 'le segment 2', 'le segment 3', 'le porte-outil'];
let HIT_P = null;   // point du dernier contact trouvé par collideAt (repère du monde), pour le marqueur rouge
const segNear = (s, r) => { const c = [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2], u = [s.b[0] - s.a[0], s.b[1] - s.a[1]], l = u[0] * u[0] + u[1] * u[1], t = l ? clamp(((c[0] - s.a[0]) * u[0] + (c[1] - s.a[1]) * u[1]) / l, 0, 1) : 0; return [s.a[0] + t * u[0], s.a[1] + t * u[1], 40]; };
// Collision dans la posture q : message, ou null. held : indice de la pièce tenue (−1 sinon). Tolérance : 2 mm d'enfoncement.
function collideAt(R, W, objs, q, held) {
  const D = W.def, tk = toolOf(R), T = toolPose(R, q); if (!T) return null;
  const obst = D.obst || [];
  if (held >= 0) {
    const o = objs[held], P = PZ.mul(T, o.rel); if (R.floorTool) P.p[2] = LIFT - o.h;
    const fp = footPts(o), fw = fp.map(p => PZ.at(P, p));
    for (let i = 0; i < fw.length; i++) { const w = fw[i], S = pointSupport(W, objs, w[0], w[1], held); if (w[2] < S.z - 2) return (HIT_P = w, `La pièce tenue heurte ${S.what} (elle passe ${frInt(S.z - w[2])} mm dessous).`); }
    if (obst.length) {
      const tw = fp.map(p => PZ.at(P, [p[0], p[1], o.h]));
      for (const ob of obst) if (ob.b) {
        for (let i = 0; i < fw.length; i++) if (inBox(ob.b, fw[i])) return (HIT_P = fw[i], `La pièce tenue heurte ${ob.name}.`);
        for (let i = 0; i < tw.length; i++) if (inBox(ob.b, tw[i])) return (HIT_P = tw[i], `La pièce tenue heurte ${ob.name}.`);
      }
    }
  }
  const zt = [T.R[2], T.R[5], T.R[8]];
  if (!R.floorTool) {
    const pts = [];
    if (tk === 'cup') pts.push(T.p.map((v, k) => v + HAND[R.id].len * zt[k]));
    else if (tk === 'grip') { const H = HAND[R.id], cl = [T.R[H.axis], T.R[3 + H.axis], T.R[6 + H.axis]], w = held >= 0 ? (objs[held].shape === 'box' ? Math.min(objs[held].sx, objs[held].sy) : 2 * objs[held].r) / 2 + 2 : H.open / 2 + 2; pts.push(T.p.map((v, k) => v + w * cl[k]), T.p.map((v, k) => v - w * cl[k])); }
    else if (tk === 'screw') pts.push(T.p.slice());
    for (const p of pts) { const S = pointSupport(W, objs, p[0], p[1], held); if (p[2] < S.z - 2) return (HIT_P = p, `${tk === 'cup' ? 'La ventouse' : tk === 'screw' ? 'La visseuse' : 'Un doigt de la pince'} heurte ${S.what} (${frInt(S.z - p[2])} mm dedans).`); }
    const F = obst.length && R.id === 'r6' ? R.frames(q) : null;
    for (const ob of obst) if (ob.b) {
      for (const p of pts) if (inBox(ob.b, p)) return (HIT_P = p, `L’outil heurte ${ob.name}.`);
      if (inBox(ob.b, T.p)) return (HIT_P = T.p, `L’outil heurte ${ob.name}.`);
      if (F) { if (inBox(ob.b, F.wr, 45)) return (HIT_P = F.wr, `Le poignet heurte ${ob.name}.`); const m = [(F.wr[0] + F.el[0]) / 2, (F.wr[1] + F.el[1]) / 2, (F.wr[2] + F.el[2]) / 2]; if (inBox(ob.b, m, 40) || inBox(ob.b, F.el, 45)) return (HIT_P = m, `L’avant-bras heurte ${ob.name}.`); }
    }
  } else if (obst.length) {
    const segs = armSegs(R, q);
    for (const ob of obst) if (ob.r2) for (const s of segs) if (segRect(s.a[0], s.a[1], s.b[0], s.b[1], ob.r2) < s.r) return (HIT_P = segNear(s, ob.r2), `${SEG_NAME[s.k][0].toUpperCase() + SEG_NAME[s.k].slice(1)} heurte ${ob.name}.`);
  }
  return null;
}
// Texte d'une ligne de programme (liste du pupitre, messages)
function lineText(R, L) {
  if (L.k === 'J' || L.k === 'L') return `Move${L.k} ${L.p.name}`;
  const t = actsOf(R); return t ? `${t.name} : ${(L.k === 'G' ? t.on : t.off).toLowerCase()}` : (L.k === 'G' ? 'Marche' : 'Arrêt');
}
const qMoved = qs => qs.some(q => q.some((v, k) => Math.abs(v - qs[0][k]) > 1e-6));
// Simulation complète du programme, depuis la posture actuelle et l'état actuel des pièces. Rend :
// steps (mouvements et actions, dans l'ordre), events (actions avec leur effet calculé), objs (état final des pièces), fail ({ li, msg } : arrêt avant la fin).
function compileProg(R, lines) {
  const W = R.wk, objs = W ? W.objs.map(o => ({ ...o })) : [], tk = toolOf(R), tool = TOOLS[tk] || {};
  let q = R.q.slice(), held = objs.findIndex(o => o.held), fail = null; const scr = W && W.scr ? W.scr.slice() : [];
  const steps = [];
  for (let li = 0; li < lines.length && !fail; li++) {
    const L = lines[li];
    if (L.k === 'J' || L.k === 'L') {
      const f0 = fkOK(R, q); if (f0.err) { fail = { li, msg: f0.err }; break; }
      const A = { q, op: f0.op, cfg: R.detectCfg(q) }, plan = L.k === 'J' ? planJ(R, A, L.p) : planL(R, A, { op: L.p.op });
      let qs = plan.qs.length ? plan.qs : [q.slice()];
      if (W) for (let k = 1; k < qs.length; k++) { const m = collideAt(R, W, objs, qs[k], held); if (m) { qs = qs.slice(0, k); fail = { li, msg: m, hit: true, p: HIT_P && HIT_P.slice() }; break; } }
      if (!fail && plan.fail) fail = { li, msg: plan.fail.msg };
      if (qs.length > 1 && qMoved(qs)) steps.push({ li, qs, k: L.k });
      q = qs[qs.length - 1].slice();
    } else {
      const e = { li, k: L.k, q: q.slice() };
      if (TRACE[tk]) e.glue = L.k === 'G';
      else if (tk === 'screw') { if (L.k === 'G') { const f = screwFind(R, W, q, scr); if (f.i >= 0) { e.screw = f.i; scr.push(f.i); } else e.why = f.why; } }
      else if (!tool.on) e.why = 'Ce robot n’a pas d’outil à commander.';
      else if (L.k === 'G') {
        if (held >= 0) e.why = 'Il y a déjà une pièce en main.';
        else { const g = graspFind(R, W, objs, q); if (g.i >= 0) { held = g.i; Object.assign(objs[held], { held: true, rel: g.rel, holder: null }); e.obj = held; e.rel = g.rel; } else e.why = g.why; }
      } else if (held >= 0) { const rest = restOf(R, W, objs, held, heldPose(R, objs[held], q)); Object.assign(objs[held], rest, { held: false, rel: null }); e.obj = held; e.rest = rest; held = -1; }
      e.grip = L.k === 'G' ? 1 : 0;
      steps.push({ li, act: e, dwell: tool.dwell || 0.2 });
    }
  }
  return { steps, objs, fail };
}
// Loi horaire du programme : chaque mouvement avec son profil et arrêt au point d'arrivée (comme un « fine » réel), chaque action immobile pendant sa durée.
function progLaw(R, steps, prof) {
  const samples = [], events = [], z = R.joints.map(() => 0); let t0 = 0, g0 = 0, q = R.q.slice(), tAct = 0;
  const push = (s, li) => samples.push({ ...s, li });
  for (const st of steps) {
    if (st.qs) {
      const L = timeLaw(R, st.qs, prof, st.k);
      L.samples.forEach((s, j) => { if (samples.length && !j) return; push({ ...s, t: s.t + t0, gi: s.gi + g0 }, st.li); });
      t0 += L.T; g0 += st.qs.length - 1; q = st.qs[st.qs.length - 1];
    } else {
      if (!samples.length) push({ t: 0, gi: 0, q: q.slice(), qd: z, qdd: z }, st.li);
      events.push({ ...st.act, t: t0 }); t0 += st.dwell; tAct += st.dwell;
      push({ t: t0, gi: g0, q: q.slice(), qd: z, qdd: z }, st.li);
    }
  }
  if (!samples.length) push({ t: 0, gi: 0, q: q.slice(), qd: z, qdd: z }, 0);
  return { T: t0, prof, samples, lim: null, events, tAct };
}
// Cordon de colle déposé pendant un programme : points de l'outil (tous les 2 mm au plus) aux instants où la colle est ouverte
function progBead(R, law, from = 0, to = law.samples.length - 1, on0 = false, last = null) {
  const out = []; let e = 0, on = on0;
  const ev = law.events.filter(x => x.glue !== undefined);
  for (let j = from; j <= to; j++) {
    const s = law.samples[j]; while (e < ev.length && ev[e].t <= s.t + 1e-9) on = ev[e++].glue;
    if (!on) { last = null; continue; }
    const p = R.fk(s.q).tip; if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) { out.push([p[0], p[1]]); last = p; }
  }
  return out;
}
// ---------------------------------------------------------------------
// Ateliers industriels : trois postes réels par robot. Chaque atelier est une description (données) :
//   tool : l'outil monté ('glue', 'cup', 'grip') ; surf : surfaces d'appui (logements d'abord) ; objs : pièces { shape 'cyl' | 'box', r | sx, sy, h, x, y, z, yaw, Rm?, color, label } ;
//   obst : obstacles { b: [x0, x1, y0, y1, z0, z1] } (6 axes) ou { r2: [x0, x1, y0, y1] } (bras plans, vue de dessus) ; holders : supports qui tiennent la pièce (mandrin) ;
//   build(c) : le décor 3D (c : petites fonctions de construction, section 6) ; goals(R, W) : [{ ok, t }] ; live(R, W) : état en une ligne ; demo(R, W) : programme exemple.
// Les programmes exemples sont calculés (MGI) : demoKit ajoute une ligne par point, avec la posture trouvée depuis la précédente.
// ---------------------------------------------------------------------
function demoKit(R) {
  const lines = []; let q = R.q.slice(), n = 0, err = null;
  const add = (k, op, cfg) => {
    if (err) return;
    const res = solveIK(R, op, cfg || R.detectCfg(q), q);
    if (res.err) { err = `(${op.map(v => frInt(v)).join(' ; ')}) : ${res.err}`; return; }
    q = res.q; const f = R.fk(q);
    lines.push({ k, p: { q: q.slice(), op: f.op.slice(), cfg: R.detectCfg(q), tip: f.tip.slice(), name: 'P' + (++n) } });
  };
  return { J: (op, cfg) => add('J', op, cfg), L: (op, cfg) => add('L', op, cfg), G: () => { lines.push({ k: 'G' }); }, O: () => { lines.push({ k: 'O' }); }, lines, get err() { return err; } };
}
const COL = { steel: '#C9CFD6', alu: '#A9B1BB', dark: '#3A3F46', frame: '#2C3036', belt: '#23272C', wood: '#CDBF9F', carton: '#C9A574', blue: '#2258C9', orange: '#D9621A', choco: '#5A3A24', biscuit: '#D9B26F', burnt: '#6B4A2A', yellow: '#C98A1E', plate: '#B6BCC5', green: '#2EA866', tray: '#E7E2D6' };
const inRect = (o, r) => o.x >= r[0] && o.x <= r[1] && o.y >= r[2] && o.y <= r[3];
const near = (o, x, y, d) => Math.hypot(o.x - x, o.y - y) <= d;
const yawOk = (a, b, tol, per = 180) => { const d = Math.abs(((a - b) % per + per * 1.5) % per - per / 2); return d <= tol; };
const cnt = (arr, f) => arr.filter(f).length;
// Rotation dont l'axe z local va selon ax (vecteur unitaire), x local le plus proche de hint
function frameZ(ax, hint = [1, 0, 0]) {
  let d = hint[0] * ax[0] + hint[1] * ax[1] + hint[2] * ax[2], x = hint.map((v, i) => v - d * ax[i]), lx = Math.hypot(...x);
  if (lx < 1e-9) { const h = Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; d = h[0] * ax[0] + h[1] * ax[1] + h[2] * ax[2]; x = h.map((v, i) => v - d * ax[i]); lx = Math.hypot(...x) || 1; }
  x = x.map(v => v / lx);
  const y = [ax[1] * x[2] - ax[2] * x[1], ax[2] * x[0] - ax[0] * x[2], ax[0] * x[1] - ax[1] * x[0]];
  return [x[0], y[0], ax[0], x[1], y[1], ax[1], x[2], y[2], ax[2]];
}
// Contour de colle du 2R (sens trigonométrique), échantillonné tous les 5 mm
const GLUE_C = [[150, -60], [300, -60], [300, 80], [150, 80]];
const GLUE_S = (() => { const s = []; for (let k = 0; k < 4; k++) { const a = GLUE_C[k], b = GLUE_C[(k + 1) % 4], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5); for (let i = 0; i < n; i++) s.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); } return s; })();
const distC = (x, y) => Math.min(...GLUE_C.map((a, k) => { const b = GLUE_C[(k + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }));
function glueStats(W) {
  const B = W.bead || [], c = W._st; if (c && c.b === B && c.n === B.length) return c.v;
  const cov = GLUE_S.filter(s => B.some(b => Math.abs(b[0] - s[0]) < 4 && Math.abs(b[1] - s[1]) < 4 && Math.hypot(b[0] - s[0], b[1] - s[1]) < 4)).length / GLUE_S.length;
  const off = B.filter(b => distC(b[0], b[1]) > 6).length, v = { cov, off, n: B.length };
  W._st = { b: B, n: B.length, v }; return v;
}
// Programme exemple des bras plans : la ventouse prend chaque pièce et la pose à sa place (le vérin fait la descente)
function planarPick(R, W, pairs, opts = {}) {
  const D = demoKit(R);
  for (const [i, x, y, phiG, phiP, via] of pairs) {
    const o = W.objs[i], el = opts.elbow;
    if (R.id === 'r3') { (via && via.a || []).forEach(v => D.J([v[0], v[1], v[2]], { elbow: v[3], strict: true })); D.J([o.x, o.y, phiG], { elbow: el, strict: true }); }
    else D.J([o.x, o.y]);
    D.G();
    if (R.id === 'r3') { (via && via.b || []).forEach(v => D.J([v[0], v[1], v[2]], { elbow: v[3], strict: true })); D.J([x, y, phiP], { elbow: opts.elbowP || el, strict: true }); }
    else D.J([x, y]);
    D.O();
  }
  if (opts.home) D.J(opts.home, opts.homeCfg);
  return D;
}
// Plots de cuivre (2R), capot à peindre (3R), rotor de centrifugeuse (SCARA), joints de soudure (6 axes), empreintes CMS (Delta)
const PADS = [[170, -50], [230, -50], [290, -50], [170, 50], [230, 50], [290, 50]];
const PAINT = [190, 350, -70, 70];
const TUBES_X = [220, 260, 300, 340];
const ROTOR = { c: [300, -170], holes: [0, 1, 2, 3, 4, 5].map(k => [300 + 45 * Math.cos(k * Math.PI / 3), -170 + 45 * Math.sin(k * Math.PI / 3)]) };
const SEAMS = [{ a: [370, -6, 210], b: [490, -6, 210], d: [0, Math.SQRT1_2, -Math.SQRT1_2] }, { a: [370, 6, 210], b: [490, 6, 210], d: [0, -Math.SQRT1_2, -Math.SQRT1_2] }];
const SMD = [[160, -40], [220, -40], [160, 40], [220, 40]];
// Presse (2R) : montants avant (obstacles) et arrière (décor) ; vis du couvercle (SCARA), numérotées en tournant : 1 et 3, 2 et 4 sont opposées
const PRESS = { c: [[250, 290, 120, 160], [250, 290, -50, -15]], r: [[370, 410, 120, 160], [370, 410, -50, -15]], die: [290, 40] };
const SCREWS = [[255, -155], [345, -155], [345, -245], [255, -245]];
function pasteStats(W) {
  const B = W.bead || [], c = W._st; if (c && c.b === B && c.n === B.length) return c.v;
  const d = b => Math.min(...PADS.map(p => Math.hypot(b[0] - p[0], b[1] - p[1])));
  const v = { n: PADS.filter(p => B.some(b => Math.hypot(b[0] - p[0], b[1] - p[1]) <= 5)).length, off: B.filter(b => d(b) > 8).length, k: B.length };
  W._st = { b: B, n: B.length, v }; return v;
}
function paintStats(W) {
  const B = W.bead || [], cc = W._st; if (cc && cc.b === B && cc.n === B.length) return cc.v;
  const [x0, x1, y0, y1] = PAINT; let n = 0, c = 0;
  for (let x = x0 + 5; x < x1; x += 10) for (let y = y0 + 5; y < y1; y += 10) { n++; if (B.some(b => Math.abs(b[0] - x) <= 15 && Math.abs(b[1] - y) <= 15 && Math.hypot(b[0] - x, b[1] - y) <= 15)) c++; }
  const v = { cov: c / n, off: B.filter(b => b[0] < x0 - 20 || b[0] > x1 + 20 || b[1] < y0 - 20 || b[1] > y1 + 20).length, n: B.length };
  W._st = { b: B, n: B.length, v }; return v;
}
function segDist3(p, a, b) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], t = clamp(((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] + (p[2] - a[2]) * u[2]) / l, 0, 1); return Math.hypot(p[0] - a[0] - t * u[0], p[1] - a[1] - t * u[1], p[2] - a[2] - t * u[2]); }
const seamAng = (z, s) => Math.acos(clamp(z[0] * s.d[0] + z[1] * s.d[1] + z[2] * s.d[2], -1, 1)) / DEG;
function weldStats(W) {
  const B0 = W.bead || [], cc = W._st; if (cc && cc.b === B0 && cc.n === B0.length) return cc.v;
  const B = B0.filter(b => b.length >= 6);
  const cov = SEAMS.map(s => { let n = 0, c = 0; for (let k = 0; k <= 24; k++) { n++; const p = s.a.map((v, i) => lerp(v, s.b[i], k / 24)); if (B.some(b => Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]) <= 4)) c++; } return c / n; });
  let on = 0, good = 0, off = 0;
  B.forEach(b => { const d = SEAMS.map(s => segDist3(b, s.a, s.b)), k = d[0] <= d[1] ? 0 : 1; if (d[k] > 6) { off++; return; } on++; if (seamAng([b[3], b[4], b[5]], SEAMS[k]) <= 10) good++; });
  const v = { cov, on, ang: on ? good / on : 0, off, n: B.length };
  W._st = { b: B0, n: B0.length, v }; return v;
}
const WORKS = {
  r2: [
    { id: 'colle', ideaK: 'L', idea: 'Un suivi de contour se programme en MoveL : l’outil va tout droit d’un coin au suivant.',
      tool: 'glue', title: 'Dépose d’un cordon de colle', sector: 'Emballage · électronique · automobile', view: 'dessus',
      short: 'La buse suit un contour : colle ouverte du début à la fin, et nulle part ailleurs.',
      real: 'Coller un capot de téléphone, poser un joint de mastic sur une portière, sceller une barquette : la buse suit un contour pendant que la colle coule. On programme le contour point par point en <b>MoveL</b>, parce que c’est le chemin de la buse qui compte, pas celui des moteurs. La colle s’ouvre et se coupe par une sortie de l’automate (« Colle ON / OFF »). La quantité déposée dépend de la vitesse de la buse : là où elle ralentit, le cordon s’épaissit.',
      task: 'Dépose un cordon de colle sur tout le contour violet, sans en mettre ailleurs : quatre coins, quatre MoveL, la colle ouverte seulement sur le contour.',
      hint: 'Programme : MoveJ jusqu’à un coin, Colle ON, puis MoveL vers chacun des trois autres coins et de nouveau vers le premier, Colle OFF. Un MoveJ entre deux coins ferait une courbe, hors du contour.',
      learn: 'Une tâche de <b>suivi de contour</b> se programme en MoveL : l’outil va tout droit d’un point au suivant. Ici le robot s’arrête à chaque coin ; un vrai robot de dépose arrondit les coins (zone de passage) ou règle le débit sur la vitesse de l’outil, sinon le cordon est plus épais aux coins.',
      surf: [], objs: [],
      build(c) { c.slab(140, 310, -70, 90, 0, 1.6, '#2A2E34'); c.slab(150, 300, -60, 80, 1.6, 1.8, '#3A3F46'); c.disc(-130, -340, 0, 130, 24, '#ECE6D6'); c.disc(-130, -340, 130, 140, 15, '#5B636D', true); c.disc(-130, -340, 140, 190, 4, '#23272C'); c.tag(-130, -300, 140, 'cartouche de colle'); c.outline(GLUE_C, 0.8); GLUE_C.forEach((p, k) => c.tag(p[0] + (k === 1 || k === 2 ? 18 : -18), p[1] + (k >= 2 ? 16 : -16), 2, `coin ${k + 1}`)); },
      goals(R, W) { const s = glueStats(W); return [{ ok: s.cov >= 0.97, t: `Contour couvert : <b>${Math.round(s.cov * 100)} %</b> (97 % au moins)` }, { ok: s.n > 0 && s.off <= Math.max(2, 0.02 * s.n), t: `Colle hors du contour : <b>${s.off}</b> point${s.off > 1 ? 's' : ''}` }, { ok: !R.grip, t: 'Colle coupée à la fin' }]; },
      live(R, W) { return R.grip ? 'La colle coule : chaque déplacement de la buse laisse un cordon.' : 'Colle coupée : la buse se déplace sans rien déposer.'; },
      demo(R) { const D = demoKit(R); D.J(GLUE_C[0]); D.G(); GLUE_C.slice(1).concat([GLUE_C[0]]).forEach(p => D.L(p)); D.O(); D.J([200, 180]); return D; } },
    { id: 'presse', ideaK: 'both', idea: 'Entre les montants, l’outil doit aller droit (MoveL) ; dans le vide, le MoveJ suffit. Compare les deux chemins.',
      tool: 'cup', title: 'Chargement d’une presse', sector: 'Automobile · emboutissage', view: 'dessus', q0: [25, 70],
      short: 'Sortir la pièce emboutie, poser un flan neuf : le bras passe entre les montants de la presse.',
      real: 'Dans une ligne d’emboutissage, des robots chargent et déchargent les presses qui donnent leur forme aux tôles de carrosserie. Pendant que le coulisseau est en haut, le robot entre entre les montants, retire la pièce emboutie, pose un flan neuf bien centré sur la matrice, puis ressort avant que la presse redescende. Un rideau lumineux arrête la presse si quelque chose reste dans la zone.',
      task: 'Mets la pièce emboutie dans le bac de sortie, puis pose le flan neuf sur la matrice, à 3 mm près, sans toucher les montants de la presse.',
      hint: 'Avec le coude « Droit », le segment 2 heurte le montant du bas : choisis le coude « Gauche » (configuration, au pupitre). Sors d’abord la pièce : un flan posé dessus ne serait pas sur la matrice. Pour changer de coude, passe loin de la presse, vers (60, 250) ; puis entre et sors toujours par un point de passage devant la presse, vers (200, 40).',
      learn: 'Un bras 2R a <b>deux postures</b> pour chaque point : coude droit ou coude gauche. Le MGI donne les deux, c’est l’environnement qui choisit. Le programme fixe la configuration de chaque point, et les <b>points de passage</b> empêchent la trajectoire articulaire de balayer un obstacle entre deux points.',
      floorName: 'la table',
      surf: [{ r: [250, 330, -10, 90], z: 12, name: 'la matrice' }, { r: [80, 160, 230, 290], z: 20, name: 'le magasin de flans' }, { r: [10, 110, -300, -200], z: 3, name: 'le fond du bac' }, { r: [0, 120, -310, -190], z: 14, name: 'le bord du bac' }],
      obst: PRESS.c.map(r2 => ({ r2, name: 'le montant de la presse' })),
      objs: [{ shape: 'box', sx: 60, sy: 40, h: 6, x: 290, y: 40, z: 12, yaw: 0, color: '#6E7781', metal: true, kind: 'part', label: 'la pièce emboutie' }, { shape: 'box', sx: 60, sy: 40, h: 2, x: 120, y: 260, z: 20, yaw: 0, color: COL.steel, metal: true, kind: 'blank', label: 'le flan' }],
      build(c) {
        c.slab(240, 420, -60, 170, 0, 8, '#4A5058'); c.slab(250, 330, -10, 90, 8, 12, '#8C949E');
        PRESS.c.concat(PRESS.r).forEach(r => c.slab(r[0], r[1], r[2], r[3], 0, 372, '#D9621A')); c.press();
        c.slab(226, 236, -78, -68, 0, 200, '#F2C200'); c.slab(226, 236, 178, 188, 0, 200, '#F2C200'); c.seg([231, -68, 150], [231, 178, 150]);
        c.slab(80, 160, 230, 290, 0, 20, COL.plate); c.tag(120, 302, 22, 'flans'); c.bin(0, 120, -310, -190, 14, 3, COL.green); c.tag(60, -322, 16, 'sortie'); c.tag(330, 178, 424, 'presse');
      },
      goals(R, W) {
        const p = W.objs.find(o => o.kind === 'part'), b = W.objs.find(o => o.kind === 'blank'), d = Math.hypot(b.x - PRESS.die[0], b.y - PRESS.die[1]), onDie = !b.held && b.z === 12 && d < 30;
        return [{ ok: !p.held && inRect(p, [10, 110, -300, -200]), t: 'Pièce emboutie dans le bac de sortie' }, { ok: onDie && d <= 3, t: onDie ? `Flan sur la matrice, décalé de <b>${fr(d, 1)} mm</b> (3 au plus)` : 'Flan centré sur la matrice' }, { ok: !!(R.wkRan && R.wkRan.ok), t: 'Programme exécuté sans toucher la presse' }];
      },
      live(R, W) { const H = R.hitStop || R.hit, m = H ? H.msg : playing ? null : collideAt(R, W, W.objs, R.q, W.objs.findIndex(o => o.held)); return m ? `<b class="bad">${m}</b>` : `Coude <b>${R.q[1] >= 0 ? 'droit' : 'gauche'}</b> · le bras ne touche pas la presse.`; },
      demo(R) { const D = demoKit(R), G = { elbow: -1 }; D.J([60, 250], G); D.J([200, 40], G); D.J(PRESS.die, G); D.G(); D.J([200, 40], G); D.J([60, -250], G); D.O(); D.J([200, 40], G); D.J([120, 260], G); D.G(); D.J([200, 40], G); D.J(PRESS.die, G); D.O(); D.J([200, 40], G); D.J([200, 180], G); return D; } },
    { id: 'pate', ideaK: 'J', idea: 'Tâche point à point : le chemin entre deux plots n’a pas d’importance, le MoveJ suffit.',
      tool: 'paste', title: 'Pâte à braser sur un circuit imprimé', sector: 'Électronique · cartes et composants', view: 'dessus', beadCol: '#A3ABB5', beadSc: [5, 5, 1.6],
      short: 'Une goutte de pâte sur chacun des six plots de cuivre, et nulle part ailleurs.',
      real: 'Avant de poser les composants d’une carte électronique, on dépose de la <b>pâte à braser</b> (étain et flux) sur chaque plot de cuivre. Sur les petites séries et les retouches, un robot distributeur (<i>dispensing</i>) le fait goutte par goutte. Seule l’arrivée sur le plot compte, pas le chemin entre deux plots : c’est une tâche <b>point à point</b>. L’ordre des plots fixe alors le temps de cycle.',
      task: 'Dépose une goutte de pâte sur chacun des six plots de cuivre, sans en mettre ailleurs.',
      hint: 'Pour chaque plot : MoveJ sur son centre, Pâte ON, Pâte OFF. La pâte est coupée entre deux plots : un MoveJ suffit, le chemin ne compte pas. Parcours les plots en « S » (une rangée à l’aller, l’autre au retour) pour gagner du temps.',
      learn: 'Une tâche <b>point à point</b> ne regarde que les arrivées : MoveJ, plus rapide que MoveL, convient. Le temps de cycle dépend alors surtout de l’<b>ordre</b> des points (c’est le problème du voyageur de commerce) et du nombre d’arrêts.',
      surf: [], objs: [],
      build(c) { c.tslab(140, 320, -90, 90, 0, 1.6, 'pcb'); c.disc(-130, -340, 0, 40, 30, '#5B636D', true); c.disc(-130, -340, 40, 170, 12, '#E8ECEF'); c.disc(-130, -340, 170, 180, 16, '#2F5D9A'); c.tag(-130, -300, 160, 'seringue de pâte'); PADS.forEach(p => c.slab(p[0] - 7, p[0] + 7, p[1] - 7, p[1] + 7, 1.6, 2.2, '#C58B3C')); [[150, -80], [310, -80], [150, 80], [310, 80]].forEach(p => c.hole(p[0], p[1], 1.6, 4, '#D5DAE0')); c.tag(230, 0, 3, 'circuit imprimé'); },
      goals(R, W) { const s = pasteStats(W); return [{ ok: s.n === 6, t: `Plots servis : <b>${s.n}/6</b>` }, { ok: s.off === 0, t: `Pâte hors des plots : <b>${s.off}</b> goutte${s.off > 1 ? 's' : ''}` }, { ok: !R.grip && s.k > 0, t: 'Pâte coupée à la fin' }]; },
      live(R, W) { const s = pasteStats(W); return R.grip ? 'Pâte ouverte : la seringue dépose tant qu’elle reste ouverte.' : `Pâte coupée · plots servis : <b>${s.n}/6</b>.`; },
      demo(R) { const D = demoKit(R); [0, 1, 2, 5, 4, 3].forEach(i => { D.J(PADS[i]); D.G(); D.O(); }); D.J([200, 180]); return D; } },
  ],
  r3: [
    { id: 'montage', ideaK: 'L', idea: 'Trois axes pour trois coordonnées (x, y et l’angle φ) : le 3R règle la pose complète de l’outil, pas seulement sa pointe.',
      tool: 'cup', title: 'Mise en montage orientée', sector: 'Usinage · soudage · assemblage', view: 'dessus',
      short: 'Chaque barrette entre dans un logement incliné : il faut x, y ET l’angle φ.',
      real: 'Poser une pièce dans un montage d’usinage ou de soudage, insérer un composant dans un logement orienté : il faut la position <b>et</b> l’orientation dans le plan (x, y, φ). Trois coordonnées pour trois axes : pour cette tâche, le 3R n’est plus redondant. Les robots d’assemblage SCARA ont justement trois axes dans le plan, deux pour la position et un pour l’orientation de la pince.',
      task: 'Pose les trois barrettes dans les trois logements du montage, chacune à son angle (90°, 45°, −30°).',
      hint: 'La barrette tourne avec le dernier segment : son angle final = φ à la dépose − φ à la prise (elle est à 0° au départ). Règle φ avec « Mouvement interne » avant d’enregistrer chaque point. Une barrette est symétrique : 90° et −90° reviennent au même.',
      learn: 'La redondance dépend de la <b>tâche</b>, pas seulement du robot : 3 axes sont redondants pour placer un point (2 coordonnées), plus pour placer ET orienter une pièce (3 coordonnées). Il ne reste alors qu’un nombre fini de solutions, comme pour le 2R.',
      surf: [{ o: [270, 60, 39, 15, 90], z: 4, name: 'le logement A' }, { o: [280, -70, 39, 15, 45], z: 4, name: 'le logement B' }, { o: [190, -190, 39, 15, -30], z: 4, name: 'le logement C' },
             { r: [140, 350, -260, 130], z: 10, name: 'le montage' }, { r: [-130, 150, 215, 295], z: 5, name: 'le râtelier' }],
      objs: [-70, 15, 100].map(x => ({ shape: 'box', sx: 70, sy: 22, h: 16, x, y: 255, z: 5, yaw: 0, color: COL.yellow, label: 'une barrette' })),
      slots: [[270, 60, 90, 'A'], [280, -70, 45, 'B'], [190, -190, -30, 'C']],
      build(c) { c.slab(-130, 150, 215, 295, 0, 5, COL.plate); c.tslab(140, 350, -260, 130, 0, 10, 'brushed', { r: 0.38, m: 0.7 }); [[152, -248], [338, -248], [152, 118], [338, 118]].forEach(([x, y]) => c.disc(x, y, 10, 13, 6, '#3A3F46', true)); this.slots.forEach(s => { c.pocket(s[0], s[1], 10, 39, 15, s[2]); c.tag(s[0], s[1], 12, `${s[3]} · ${frInt(s[2])}°`); }); },
      goals(R, W) { const n = cnt(this.slots, s => W.objs.some(o => !o.held && o.z === 4 && near(o, s[0], s[1], 4) && yawOk(o.yaw, s[2], 5))); return [{ ok: n === 3, t: `Barrettes en place : <b>${n}/3</b> (à 4 mm et 5° près)` }]; },
      live(R, W) { const h = W.objs.find(o => o.held); if (!h) return 'Ventouse au repos.'; const P = heldPose(R, h, R.q); return `En main : une barrette, à <b>${frInt(wrap180(Math.atan2(P.R[3], P.R[0]) / DEG))}°</b> (φ = ${frInt(R.fk(R.q).op[2])}°).`; },
      demo(R, W) {
        const pick = (o, s) => { for (let g = -180; g < 180; g += 5) for (const el of [1, -1]) { if (!R.ikPhi(o.x, o.y, g, el)) continue; for (const k of [0, 180, -180]) { const p = wrap180(s[2] + g - o.yaw + k); for (const e2 of [el, -el]) if (R.ikPhi(s[0], s[1], p, e2)) return [g, el, p, e2]; } } return null; };
        const D = demoKit(R);
        W.objs.forEach((o, i) => { const s = this.slots[i], c = pick(o, s); if (!c) return; D.J([o.x, o.y, c[0]], { elbow: c[1], strict: true }); D.G(); D.J([s[0], s[1], c[2]], { elbow: c[3], strict: true }); D.O(); });
        D.J([120, 200, 60], { elbow: 1, strict: true }); return D;
      } },
    { id: 'poteau', ideaK: 'J', idea: 'Redondance : pour une même pointe, le 3R a une infinité de postures. On choisit celle dont le bras passe à côté du poteau.',
      tool: 'cup', title: 'Prendre derrière un poteau', sector: 'Chargement de machine · cellule encombrée', view: 'dessus', q0: [120, -60, -40],
      short: 'La posture choisie par défaut heurte le poteau : la redondance permet de le contourner.',
      real: 'Charger une machine dont la porte est étroite, travailler entre des montants ou à côté d’un opérateur : le bras doit contourner des obstacles. Un bras <b>redondant</b> a une infinité de postures pour une même position de l’outil : on choisit celle qui évite l’obstacle. En recherche, c’est l’évitement d’obstacles dans l’espace nul de la jacobienne (Maciejewski et Klein, 1985) ; c’est aussi pour cela que les bras collaboratifs à 7 axes existent.',
      task: 'Prends la pastille derrière le poteau et pose-la dans le bac de sortie, sans que le bras touche le poteau.',
      hint: 'Au-dessus de la pastille, joue sur « Mouvement interne » (φ) jusqu’à ce que le bras ne touche plus le poteau, puis enregistre le point. Pour l’aller et le retour, ajoute un point de passage loin du poteau : un MoveJ direct peut balayer le poteau.',
      learn: 'Pour une position de l’outil, le 3R a toute une famille de postures (le <b>mouvement interne</b>). Le programme choisit dans cette famille, point par point, celle qui respecte une contrainte de plus : ici l’obstacle. Les <b>points de passage</b> servent à contourner ce que la trajectoire directe traverserait.',
      surf: [{ r: [10, 110, -300, -200], z: 3, name: 'le fond du bac' }, { r: [0, 120, -310, -190], z: 14, name: 'le bord du bac' }],
      obst: [{ r2: [230, 270, 0, 40], name: 'le poteau' }],
      objs: [{ shape: 'cyl', r: 18, h: 8, x: 330, y: 60, z: 0, yaw: 0, color: COL.green, label: 'la pastille' }],
      build(c) { c.slab(230, 270, 0, 6, 0, 240, '#7D858F'); c.slab(230, 270, 34, 40, 0, 240, '#7D858F'); c.slab(247, 253, 6, 34, 0, 240, '#6E7680'); for (let k = 0; k < 4; k++) c.slab(226, 274, -4, 44, k * 18, k * 18 + 18, k % 2 ? '#23272C' : '#F2C200'); c.bin(0, 120, -310, -190, 14, 3, COL.green); c.tag(250, 20, 250, 'poteau'); },
      goals(R, W) { const o = W.objs[0]; return [{ ok: !o.held && inRect(o, [10, 110, -300, -200]), t: 'Pastille dans le bac de sortie' }, { ok: !!(R.wkRan && R.wkRan.ok), t: 'Programme exécuté sans toucher le poteau' }]; },
      live(R, W) { const H = R.hitStop || R.hit, m = H ? H.msg : playing ? null : collideAt(R, W, W.objs, R.q, W.objs.findIndex(o => o.held)); return m ? `<b class="bad">${m}</b>` : 'Le bras ne touche pas le poteau.'; },
      demo(R, W) { return planarPick(R, W, [[0, 60, -250, -40, -120, { b: [[185, 53, -5, 1]] }]], { elbow: 1 }); } },
    { id: 'peinture', ideaK: 'L', idea: 'Des passes parallèles en MoveL, à vitesse constante : l’épaisseur de peinture dépend de la vitesse du pistolet.',
      tool: 'spray', title: 'Peinture d’un capot', sector: 'Automobile · peinture', view: 'dessus', beadCol: '#C8343C', beadSc: [15, 15, 0.5], beadZ: 4.6,
      short: 'Des passes parallèles qui se recouvrent, pistolet ouvert seulement au-dessus de la pièce.',
      real: 'En carrosserie, les robots de peinture balaient chaque panneau par <b>passes parallèles</b>, avec un recouvrement d’environ la moitié de la largeur du jet. Le pistolet s’ouvre juste avant le bord et se ferme juste après : la peinture coûte cher et l’excédent salit la cabine. La vitesse doit rester <b>constante</b>, sinon l’épaisseur varie. Beaucoup de robots de peinture ont 7 axes : la redondance leur permet de passer par les ouvertures de la caisse.',
      task: 'Peins tout le capot (le rectangle bleu-gris, en apprêt) en passes parallèles, sans peindre à côté. Le jet fait 30 mm de large.',
      hint: 'Cinq passes horizontales espacées de 28 mm (y = −56, −28, 0, 28, 56), de x = 180 à x = 360 : MoveJ au début de la première passe, Peinture ON, puis des MoveL en zigzag, Peinture OFF. Garde φ constant (0° par exemple). Choisis le profil « Trapèze » avant d’exécuter : son palier est à vitesse constante.',
      learn: 'Une trajectoire de peinture est un <b>balayage</b> : passes parallèles, recouvrement, entrée et sortie juste hors de la pièce. Le profil de vitesse compte autant que le chemin : sur le <b>palier</b> du trapèze, la vitesse est constante et chaque point reçoit la même quantité de peinture ; seuls les débuts et fins de passe, plus lents, reçoivent un peu plus. En triangle, la vitesse varie tout le long de la passe.',
      surf: [], objs: [],
      build(c) { c.slab(PAINT[0], PAINT[1], PAINT[2], PAINT[3], 0, 4, '#8FA3B8'); c.outline([[PAINT[0], PAINT[2]], [PAINT[1], PAINT[2]], [PAINT[1], PAINT[3]], [PAINT[0], PAINT[3]]], 4); [PAINT[2] - 14, PAINT[3] + 14].forEach(y => c.slab(PAINT[0] + 10, PAINT[1] - 10, y - 4, y + 4, 0, 6, '#5B636D')); c.tag(270, PAINT[3] + 26, 6, 'capot'); },
      goals(R, W) {
        const s = paintStats(W), run = R.wkRan;
        return [{ ok: s.cov >= 0.95, t: `Capot peint : <b>${Math.round(s.cov * 100)} %</b> (95 % au moins)` }, { ok: s.n > 0 && s.off <= 0.04 * s.n, t: `Peinture à côté : <b>${s.n ? Math.round(s.off / s.n * 100) : 0} %</b> du jet (4 % au plus)` },
          { ok: !!(run && run.ok && run.prof === 'trap'), t: run ? `Programme joué en ${PROFILES[run.prof] || '?'}${run.prof === 'trap' ? ' : palier à vitesse constante, couche régulière' : ' : choisis « Trapèze » pour une couche régulière'}` : 'Couche régulière : programme joué en trapèze (palier à vitesse constante)' }, { ok: !R.grip && s.n > 0, t: 'Pistolet fermé à la fin' }];
      },
      live(R, W) { return `Pistolet ${R.grip ? '<b>ouvert</b>' : 'fermé'} · profil choisi : <b>${PROFILES[profile]}</b> · φ = ${frInt(R.fk(R.q).op[2])}°.`; },
      demo(R) { const D = demoKit(R), c = { elbow: 1, strict: true }; D.J([180, -56, 0], c); D.G(); [-56, -28, 0, 28, 56].forEach((y, k) => { const a = k % 2 ? 360 : 180, b = k % 2 ? 180 : 360; if (k) D.L([a, y, 0], c); D.L([b, y, 0], c); }); D.O(); D.J([120, 200, 60], c); return D; } },
  ],
  scara: [
    { id: 'vissage', ideaK: 'both', idea: 'Le SCARA est raide à la verticale : la visseuse descend en ligne droite (MoveL), les sauts d’une vis à l’autre se font en MoveJ.',
      tool: 'screw', title: 'Vissage d’un couvercle en croix', sector: 'Automobile · électronique · assemblage', view: { pos: [1015, -790, 935], target: [300, -200, 80] }, screws: SCREWS, screwZ: 56,
      short: 'Quatre vis, une visseuse : on serre en croix et on passe au-dessus du bossage.',
      real: 'Le vissage automatique est l’un des premiers métiers du SCARA : un distributeur présente les vis, la visseuse descend dans l’axe, serre au couple, puis remonte. Pour qu’un couvercle se plaque à plat sur son joint, on serre <b>en croix</b> : deux vis opposées d’abord, puis les deux autres. Serrer d’abord deux vis voisines soulève le coin opposé et pince le joint.',
      task: 'Serre les quatre vis du couvercle, en croix, sans heurter le bossage du milieu.',
      hint: 'Les vis sont numérotées en tournant : 1 et 3 sont opposées, 2 et 4 aussi. Pour chaque vis : MoveJ à Z = 130 au-dessus, MoveL jusqu’à Z = 56 (la tête de la vis), Visser, Arrêt, MoveL à Z = 130. Ordre en croix : 1, 3, 2, 4. Le bossage monte à Z = 110 : à Z = 130, on passe au-dessus.',
      learn: 'L’ordre des points fait partie de la tâche : l’ordre <b>en croix</b> répartit le serrage. La descente sur la vis se fait en MoveL, dans l’axe ; les déplacements d’une vis à l’autre se font à une <b>hauteur de dégagement</b>, au-dessus de tout obstacle. C’est le schéma de presque tous les programmes d’assemblage.',
      surf: [...SCREWS.map(p => ({ c: [p[0], p[1], 6], z: 56, name: 'la tête de vis' })), { c: [300, -200, 34], z: 110, name: 'le bossage du couvercle' }, { r: [240, 360, -260, -140], z: 44, name: 'le couvercle' }, { r: [210, 390, -290, -110], z: 20, name: 'le gabarit' }],
      objs: [],
      build(c) {
        c.slab(210, 390, -290, -110, 0, 20, '#3A3F46'); c.slab(240, 360, -260, -140, 20, 44, '#B7BCC3'); c.disc(300, -200, 44, 110, 30, '#9AA2AB', true); c.disc(300, -200, 110, 112, 22, '#23272C');
        [[222, -272], [378, -272], [222, -128], [378, -128]].forEach(([x, y]) => c.disc(x, y, 20, 34, 7, '#D9621A'));
        SCREWS.forEach((p, k) => c.tag(p[0] + (k === 1 || k === 2 ? 24 : -24), p[1] + (k < 2 ? 20 : -20), 46, String(k + 1)));
        c.slab(420, 480, -60, 20, 0, 90, '#2F5D9A'); c.slab(430, 470, -50, 10, 90, 96, '#23272C'); c.tag(450, -20, 104, 'distributeur de vis');
      },
      goals(R, W) {
        const S = W.scr, n = S.length, opp = (a, b) => Math.abs(a - b) === 2, cross = n >= 2 && opp(S[0], S[1]) && (n < 4 || opp(S[2], S[3]));
        return [{ ok: n === 4, t: `Vis serrées : <b>${n}/4</b>${n ? ` (ordre ${S.map(i => i + 1).join(', ')})` : ''}` }, { ok: n === 4 && cross, t: n >= 2 && !cross ? '<b>Pas en croix</b> : les deux premières vis serrées doivent être opposées, les deux dernières aussi' : 'Serrage en croix : vis opposées deux par deux' },
          { ok: !R.grip && n > 0, t: 'Visseuse arrêtée à la fin' }, { ok: !!(R.wkRan && R.wkRan.ok), t: 'Programme exécuté sans heurter le couvercle' }];
      },
      live(R) { return `Visseuse ${R.grip ? '<b>en rotation</b>' : 'arrêtée'} · Z = <b>${frInt(R.fk(R.q).op[2])} mm</b> (Z = 56 : sur la tête de vis).`; },
      demo(R) { const D = demoKit(R), cfg = { arm: 1 }; [0, 2, 1, 3].forEach(i => { const p = SCREWS[i]; D.J([p[0], p[1], 130, 0], cfg); D.L([p[0], p[1], 56, 0], cfg); D.G(); D.O(); D.L([p[0], p[1], 130, 0], cfg); }); D.J([200, 0, 200, 0], cfg); return D; } },
    { id: 'etui', ideaK: 'J', idea: 'Le quatrième axe tourne l’outil autour de la verticale : on règle x, y, z et l’angle du bloc pour le poser dans le bon sens.',
      tool: 'grip', title: 'Mise en plateau depuis le convoyeur', sector: 'Cosmétique · pharmacie · agroalimentaire', view: { pos: [945, -880, 935], target: [230, -100, 180] },
      short: 'Les blocs arrivent en long sur le convoyeur : il faut les tourner de 90° pour les ranger.',
      real: 'Mise en étui, encaissage, chargement de plateaux : les produits arrivent sur un convoyeur, souvent repérés par une caméra, et le SCARA les dépose rangés et orientés dans leur emballage. Le quatrième axe, q₄, tourne la pince : c’est lui qui donne l’orientation φ de l’outil, sans changer sa position.',
      task: 'Range les trois blocs du convoyeur dans les trois alvéoles du plateau. Les alvéoles sont en travers : chaque bloc doit tourner de 90°.',
      hint: 'La pince serre selon son axe X (angle φ). Un bloc fait 44 × 20 mm et la pince ne s’ouvre qu’à 39 mm : prends-le par les petits côtés, φ = 90° sur le convoyeur. Dans l’alvéole, le bloc doit être en travers : φ = 0° ou 180°. Prise à Z = 68, dépose à Z = 53.',
      learn: 'L’orientation de la pièce tenue suit celle de l’outil : tourner φ de 90° entre la prise et la dépose tourne le bloc de 90°. Sur un SCARA, φ = q₁ + q₂ + q₄ : q₄ compense ce que les deux premiers axes ont déjà tourné.',
      surf: [{ o: [310, 130, 24, 14, 90], z: 45, name: 'le fond de l’alvéole' }, { o: [350, 130, 24, 14, 90], z: 45, name: 'le fond de l’alvéole' }, { o: [390, 130, 24, 14, 90], z: 45, name: 'le fond de l’alvéole' },
             { r: [280, 420, 95, 165], z: 49, name: 'le plateau' }, { r: [-60, 420, -345, -255], z: 60, name: 'le convoyeur' }],
      objs: [120, 190, 260].map(x => ({ shape: 'box', sx: 44, sy: 20, h: 30, x, y: -300, z: 60, yaw: 0, color: COL.blue, band: '#F4F1EA', label: 'un bloc' })),
      cells: [310, 350, 390],
      build(c) { c.belt(-60, 420, -345, -255, 60); c.slab(280, 420, 95, 165, 0, 49, COL.tray); [12, 24, 36].forEach(z => c.slab(278, 422, 93, 167, z, z + 2, '#D3CCBC')); c.slab(278, 422, 93, 167, 47, 49, '#EFEBE1'); this.cells.forEach(x => c.pocket(x, 130, 49, 24, 14, 90)); c.tag(350, 180, 52, 'plateau'); },
      goals(R, W) { const n = cnt(this.cells, x => W.objs.some(o => !o.held && o.z === 45 && near(o, x, 130, 5) && yawOk(o.yaw, 90, 6))); return [{ ok: n === 3, t: `Blocs rangés : <b>${n}/3</b>` }]; },
      live(R, W) { const op = R.fk(R.q).op, h = W.objs.find(o => o.held), P = h && heldPose(R, h, R.q); return `φ = <b>${frInt(op[3])}°</b> · Z = ${frInt(op[2])} mm${P ? ` · bloc en main, à ${frInt(wrap180(Math.atan2(P.R[3], P.R[0]) / DEG))}°` : ''}.`; },
      demo(R, W) {
        const D = demoKit(R), cfg = { arm: 1 };
        W.objs.forEach((o, i) => { const x = this.cells[i]; D.J([o.x, o.y, 150, 90], cfg); D.L([o.x, o.y, 68, 90], cfg); D.G(); D.L([o.x, o.y, 150, 90], cfg); D.J([x, 130, 150, 180], cfg); D.L([x, 130, 53, 180], cfg); D.O(); D.L([x, 130, 150, 180], cfg); });
        D.J([200, 0, 200, 0], cfg); return D;
      } },
    { id: 'centri', ideaK: 'L', idea: 'Les tubes se posent face à face pour équilibrer le rotor, et chaque prise ou dépose se fait à la verticale, en MoveL.',
      tool: 'grip', title: 'Chargement d’une centrifugeuse', sector: 'Laboratoire · analyses médicales', view: { pos: [1015, -790, 935], target: [290, 0, 110] },
      short: 'Quatre tubes du portoir au rotor : un rotor mal équilibré ne démarre pas.',
      real: 'Dans un laboratoire d’analyses, des robots (souvent des SCARA) passent les tubes de prélèvement d’un portoir à l’autre : décapsulage, centrifugation, rangement. Une centrifugeuse tourne à plusieurs milliers de tours par minute : si les tubes ne sont pas répartis symétriquement, le rotor vibre et la machine refuse de démarrer. Le robot doit donc choisir les bons godets, pas seulement les atteindre.',
      task: 'Mets les quatre tubes du portoir dans le rotor de la centrifugeuse, en le laissant équilibré.',
      hint: 'Le rotor a six godets à 60° les uns des autres. Quatre tubes équilibrés : deux paires de godets opposés (1 et 4, puis 2 et 5 par exemple). Prise : MoveJ à Z = 150, MoveL jusqu’à Z = 62, Fermer, MoveL à Z = 150. Dépose : MoveJ au-dessus du godet à Z = 150, MoveL jusqu’à Z = 74, Ouvrir, MoveL à Z = 150.',
      learn: 'Atteindre un point ne suffit pas : la <b>tâche</b> impose ses règles. Ici, l’équilibre du rotor : la somme des positions des tubes, depuis l’axe, doit être nulle. Le programme traduit cette règle en choix de points ; dans un vrai laboratoire, c’est le logiciel de supervision qui attribue les godets.',
      surf: [...ROTOR.holes.map(h => ({ c: [h[0], h[1], 11], z: 40, name: 'le fond du godet' })), ...TUBES_X.map(x => ({ c: [x, 200, 11], z: 30, name: 'le fond du logement' })),
             { c: [300, -170, 78], z: 70, name: 'le rotor' }, { r: [190, 410, -280, -60], z: 50, name: 'la centrifugeuse' }, { r: [195, 365, 175, 225], z: 60, name: 'le portoir' }],
      objs: TUBES_X.map((x, k) => ({ shape: 'cyl', r: 8, h: 60, x, y: 200, z: 30, yaw: 0, color: '#DCE3EA', cap: ['#D6409F', '#1668F5', '#E8A93A', '#12A06A'][k], label: 'un tube' })),
      build(c) {
        c.slab(195, 365, 175, 225, 0, 60, '#E9ECEF'); TUBES_X.forEach(x => c.hole(x, 200, 60, 11)); c.tag(280, 240, 62, 'portoir');
        c.slab(190, 410, -280, -60, 0, 50, '#F1F2F4'); c.disc(300, -170, 50, 70, 78, COL.steel, true); c.disc(300, -170, 70, 76, 14, COL.dark, true);
        ROTOR.holes.forEach((h, k) => { c.hole(h[0], h[1], 70, 11); c.tag(300 + 64 * Math.cos(k * Math.PI / 3), -170 + 64 * Math.sin(k * Math.PI / 3), 72, String(k + 1)); });
        c.slab(380, 404, -110, -76, 50, 56, '#23272C'); c.slab(384, 400, -104, -82, 56, 57, '#3FA9F5'); c.disc(392, -130, 50, 54, 5, '#12A06A'); c.disc(392, -146, 50, 54, 5, '#E5484D');
        [-250, -220, -190, -160, -130, -100].forEach(y => c.slab(408, 411, y, y + 18, 12, 40, '#9AA2AB')); [[200, -270], [400, -270], [200, -70], [400, -70]].forEach(([x, y]) => c.disc(x, y, 0, 4, 9, '#23272C'));
        c.disc(300, -170, 49, 51, 92, '#C9CED4', true);
      },
      goals(R, W) {
        const In = W.objs.filter(o => !o.held && o.z === 40 && ROTOR.holes.some(h => near(o, h[0], h[1], 3))), sx = In.reduce((a, o) => a + o.x - ROTOR.c[0], 0), sy = In.reduce((a, o) => a + o.y - ROTOR.c[1], 0), bal = Math.hypot(sx, sy);
        return [{ ok: In.length === 4, t: `Tubes dans le rotor : <b>${In.length}/4</b>` }, { ok: In.length === 4 && bal <= 12, t: In.length ? `Déséquilibre : <b>${frInt(bal)} mm</b> (12 au plus)` : 'Rotor équilibré' }];
      },
      live(R, W) { const h = W.objs.find(o => o.held), z = R.fk(R.q).op[2]; return h ? `Tube en main · pince à Z = <b>${frInt(z)} mm</b> (Z = 74 : dépose dans un godet).` : `Pince ${R.grip ? 'fermée' : 'ouverte'} · Z = <b>${frInt(z)} mm</b> (Z = 62 : prise d’un tube).`; },
      demo(R, W) {
        const D = demoKit(R), cfg = { arm: 1 }, order = [0, 3, 1, 4];
        W.objs.forEach((o, i) => { const h = ROTOR.holes[order[i]]; D.J([o.x, o.y, 150, 0], cfg); D.L([o.x, o.y, 62, 0], cfg); D.G(); D.L([o.x, o.y, 150, 0], cfg); D.J([h[0], h[1], 150, 0], cfg); D.L([h[0], h[1], 74, 0], cfg); D.O(); D.L([h[0], h[1], 150, 0], cfg); });
        D.J([200, 0, 200, 0], cfg); return D;
      } },
  ],
  r6: [
    { id: 'palette', ideaK: 'both', idea: 'Un plan de palettisation est une grille de points : MoveJ pour s’en approcher, MoveL pour descendre poser le carton à plat.',
      tool: 'grip', title: 'Palettisation de cartons', sector: 'Logistique · agroalimentaire · boissons', view: { pos: [1750, -1650, 1350], target: [260, -40, 280] },
      short: 'Quatre cartons du convoyeur, rangés à plat sur la palette selon un plan de palettisation.',
      real: 'En fin de ligne, un robot empile les colis sur une palette selon un <b>plan de palettisation</b>. Les robots palettiseurs ont souvent 4 axes, la pince restant horizontale ; un 6 axes sert quand il faut aussi incliner ou retourner la charge. Ici, à l’échelle de ce petit robot : des cartons de 70 mm et une palette de 180 mm.',
      task: 'Range les quatre cartons du convoyeur sur la palette, en carré 2 × 2, sur les quatre marques.',
      hint: 'Outil vertical : B = 0°, C = 180°. Pour chaque carton : MoveJ 100 mm au-dessus, MoveL jusqu’à Z = 330 (le milieu du carton), Fermer, MoveL vers le haut, MoveJ au-dessus de sa marque, MoveL jusqu’à Z = 170, Ouvrir, MoveL vers le haut. Les doigts serrent selon Y : garde A = 0°.',
      learn: 'Un plan de palettisation se programme avec <b>une seule prise</b> (le convoyeur amène toujours les cartons au même endroit) et des déposes décalées d’un pas régulier. Sur un vrai robot, on écrit la prise une fois et on calcule les déposes par décalage (Offs) dans une boucle.',
      surf: [{ r: [290, 470, 170, 350], z: 140, name: 'la palette' }, { r: [40, 380, -430, -330], z: 300, name: 'le convoyeur' }],
      objs: [100, 180, 260, 340].map(x => ({ shape: 'box', sx: 70, sy: 70, h: 60, x, y: -380, z: 300, yaw: 0, color: COL.carton, label: 'un carton' })),
      spots: [[342, 222], [418, 222], [342, 298], [418, 298]],
      build(c) { c.belt(40, 380, -430, -330, 300, true); c.pallet(290, 470, 170, 350, 140); c.pallet(540, 720, 380, 560, 140); c.pallet(540, 720, 380, 560, 280, 140); c.pallet(540, 720, 380, 560, 420, 280);
        c.pallet(540, 720, -240, -60, 140); [[585, -195], [675, -195], [585, -105], [675, -105]].forEach(([x, y]) => [140, 220].forEach(z => c.tslab(x - 40, x + 40, y - 40, y + 40, z, z + 78, 'kraft', { r: 0.85 }))); c.screen(538, 722, -242, -58, 140, 300, '#DCE6EE'); c.tag(630, -150, 320, 'palette filmée'); this.spots.forEach(s => c.mark(s[0], s[1], 140, 35, 35)); },
      goals(R, W) { const n = cnt(this.spots, s => W.objs.some(o => !o.held && o.z === 140 && near(o, s[0], s[1], 10) && yawOk(o.yaw, 0, 8, 90))); return [{ ok: n === 4, t: `Cartons sur leur marque : <b>${n}/4</b> (à 10 mm près)` }]; },
      live(R, W) { const op = R.fk(R.q).op; return `Outil : Z = <b>${frInt(op[2])} mm</b>, A = ${frInt(op[3])}°, B = ${frInt(op[4])}°, C = ${frInt(op[5])}°${W.objs.some(o => o.held) ? ' · carton en main' : ''}.`; },
      demo(R, W) {
        const D = demoKit(R), up = (x, y, z) => [x, y, z, 0, 0, 180];
        W.objs.forEach((o, i) => { const s = this.spots[i]; D.J(up(o.x, o.y, 430)); D.L(up(o.x, o.y, 330)); D.G(); D.L(up(o.x, o.y, 450)); D.J(up(s[0], s[1], 300)); D.L(up(s[0], s[1], 170)); D.O(); D.L(up(s[0], s[1], 300)); });
        D.J(up(300, 0, 450)); return D;
      } },
    { id: 'tour', ideaK: 'L', idea: 'L’orientation compte autant que la position : le 6 axes couche la pièce dans l’axe du mandrin, puis l’y engage en ligne droite.',
      tool: 'grip', title: 'Chargement d’un tour', sector: 'Usinage · machine-outil', view: { pos: [1900, -700, 1400], target: [150, 100, 300] },
      short: 'Sortir la pièce usinée, coucher la pièce brute pour l’engager dans le mandrin horizontal.',
      real: 'Le chargement de machines-outils (<i>machine tending</i>) est l’un des premiers emplois des robots : le robot sort la pièce usinée, met une pièce brute dans le mandrin, puis s’écarte pour que la porte se ferme. Sur un tour, la broche est horizontale : la pièce, debout sur la table, doit être <b>couchée</b> pour entrer dans le mandrin. Seul le poignet (axes 4, 5, 6) permet ce changement d’orientation. Beaucoup de cellules ont une pince double, pour décharger et charger sans aller-retour.',
      task: 'Sors la pièce usinée du mandrin et pose-la sur la marque de la table. Puis engage la pièce brute dans le mandrin, et ressors le bras de la machine.',
      hint: 'Dans la machine, l’outil pointe vers le fond (A = 90°, B = 90°, C = 0°) et entre en MoveL par la porte. Sur la table, il est vertical (B = 0°, C = 180°). La pièce brute se prend par le haut, comme la pièce usinée par son bout : en tournant l’outil de vertical à horizontal, tu couches la pièce.',
      learn: 'L’<b>orientation de la pièce</b> est imposée par la machine : ici son axe doit être horizontal, le long de la broche. Un robot à 4 axes (SCARA, palettiseur) ne sait pas coucher une pièce ; le poignet d’un 6 axes, si. On prépare aussi des points d’<b>approche</b> et de <b>dégagement</b> devant la porte : on n’entre et on ne sort qu’en MoveL.',
      surf: [{ r: [130, 470, -380, -220], z: 250, name: 'la table' }, { r: [-130, 130, 350, 570], z: 150, name: 'le bâti du tour' }],
      obst: [{ b: [-150, 150, 570, 600, 0, 540], name: 'le fond du tour' }, { b: [-150, -130, 330, 600, 0, 540], name: 'la paroi du tour' }, { b: [130, 150, 330, 600, 0, 540], name: 'la paroi du tour' },
             { b: [-150, 150, 330, 600, 520, 540], name: 'le toit du tour' }, { b: [-150, -90, 330, 350, 0, 540], name: 'la façade du tour' }, { b: [90, 150, 330, 350, 0, 540], name: 'la façade du tour' },
             { b: [-90, 90, 330, 350, 500, 540], name: 'le haut de la porte' }, { b: [-90, 90, 330, 350, 0, 200], name: 'le bas de la porte' }, { b: [-50, 50, 525, 570, 280, 380], name: 'le mandrin' }],
      holders: [{ p: [0, 520, 330], ax: [0, -1, 0], tol: 5, tolA: 0.97, name: 'le mandrin' }],
      objs: [{ shape: 'cyl', r: 20, h: 60, x: 0, y: 520, z: 330, Rm: frameZ([0, -1, 0]), holder: 'le mandrin', color: COL.steel, metal: true, kind: 'fini', label: 'la pièce usinée' },
             { shape: 'cyl', r: 20, h: 60, x: 360, y: -300, z: 250, yaw: 0, color: '#8A6A4A', kind: 'brut', label: 'la pièce brute' }],
      build(c) { c.table(130, 470, -380, -220, 250, COL.plate); c.mark(240, -300, 250, 24, 24, true); c.tag(240, -300, 252, 'sortie'); c.lathe(this.obst); c.tag(0, 330, 560, 'tour'); },
      goals(R, W) {
        const f = W.objs[0], b = W.objs[1], T = toolPose(R, R.q), F = R.frames(R.q), out = T && T.p[1] < 320 && F.wr[1] < 300 && F.el[1] < 300;
        return [{ ok: !f.held && !f.holder && near(f, 240, -300, 15) && f.z === 250, t: 'Pièce usinée sur la marque de sortie' }, { ok: !b.held && b.holder === 'le mandrin', t: 'Pièce brute engagée dans le mandrin' }, { ok: !!out && !W.objs.some(o => o.held), t: 'Bras sorti de la machine (porte fermable)' }];
      },
      live(R, W) { const op = R.fk(R.q).op, h = W.objs.find(o => o.held); return `Outil : X ${frInt(op[0])}, Y ${frInt(op[1])}, Z ${frInt(op[2])} · A ${frInt(op[3])}°, B ${frInt(op[4])}°, C ${frInt(op[5])}°${h ? ` · en main : ${h.label}` : ''}.`; },
      demo(R, W) {
        const D = demoKit(R), H = (x, y, z) => [x, y, z, 90, 90, 0], V = (x, y, z) => [x, y, z, 0, 0, 180];
        D.J(H(0, 250, 330)); D.L(H(0, 490, 330)); D.G(); D.L(H(0, 250, 330)); D.J(V(240, -300, 420)); D.L(V(240, -300, 280)); D.O(); D.L(V(240, -300, 420));
        D.J(V(360, -300, 420)); D.L(V(360, -300, 280)); D.G(); D.L(V(360, -300, 420)); D.J(H(0, 250, 330)); D.L(H(0, 490, 330)); D.O(); D.L(H(0, 250, 330)); D.J(V(300, -100, 450));
        return D;
      } },
    { id: 'soudure', ideaK: 'L', idea: 'Une soudure se fait en MoveL : la torche garde son angle de 45° et avance droit, à vitesse régulière.',
      tool: 'torch', title: 'Soudure d’angle d’une équerre', sector: 'Automobile · construction métallique', view: { pos: [1550, -1200, 1050], target: [430, 0, 240] }, bead3: true, beadCol: '#7C858F', beadSc: [4.2, 4.2, 4.2],
      short: 'Deux cordons de part et d’autre d’une tôle : torche à 45°, en ligne droite, d’un bout à l’autre.',
      real: 'La soudure à l’arc (MIG / MAG) est l’un des premiers métiers des robots 6 axes, dans l’automobile et la construction métallique. La torche suit le joint en ligne droite, à vitesse constante, avec un <b>angle de travail</b> imposé : 45° entre les deux tôles pour une soudure d’angle. La position ET l’orientation sont fixées tout le long du chemin : il faut 6 axes. Les cellules réelles ajoutent souvent un positionneur qui tourne la pièce pour souder à plat.',
      task: 'Soude les deux cordons d’angle, de chaque côté de la tôle verticale, sur toute leur longueur, la torche à 45° entre les deux tôles.',
      hint: 'Côté Y− : la pointe du fil suit Y = −6, Z = 210, de X = 370 à X = 490, avec A = 0°, B = 0°, C = 225°. Côté Y+ : Y = 6 et C = 135°. Approche et dégagement en MoveL dans l’axe de la torche ; Soudure ON au début du joint, un seul MoveL jusqu’au bout, Soudure OFF. Pour changer de côté, passe par un point au-dessus de la tôle.',
      learn: 'Une tâche de <b>suivi de trajectoire avec orientation</b> : la pointe suit le joint (MoveL) et l’axe de la torche reste à 45°. Les deux cordons ne diffèrent que par C : changer de côté, c’est tourner l’outil autour de X. Un robot à 4 axes ne peut pas tenir cet angle.',
      surf: [], objs: [],
      obst: [{ b: [300, 560, -150, 150, 0, 200], name: 'la table de soudage' }, { b: [340, 520, -90, 90, 200, 208], name: 'la tôle de base' }, { b: [360, 500, -4, 4, 208, 288], name: 'la tôle verticale' }],
      build(c) {
        c.table(300, 560, -150, 150, 200, '#59616B'); c.slab(340, 520, -90, 90, 200, 208, '#8C949E'); c.slab(360, 500, -4, 4, 208, 288, '#9AA2AB');
        [[350, -82], [350, 62], [490, -82], [490, 62]].forEach(([x, y]) => { c.slab(x, x + 20, y, y + 20, 208, 222, '#D9621A'); c.slab(x + 6, x + 14, y + 6, y + 14, 222, 250, '#3A3F46'); });
        SEAMS.forEach(s => c.seg(s.a, s.b));
        c.disc(-330, 430, 0, 1050, 95, '#3E6B55', true); c.disc(-330, 430, 1050, 1110, 40, '#9AA2AB', true); c.disc(-330, 430, 1110, 1150, 14, '#5B636D', true);   // bouteille de gaz de protection (argon / CO₂)
        c.slab(-240, -60, 320, 560, 0, 520, '#2F5D9A'); c.slab(-230, -70, 318, 320, 300, 470, '#23272C'); c.disc(-150, 440, 520, 620, 70, '#5B636D', true);   // poste de soudage et dévidoir de fil c.screen(240, 640, 200, 206, 0, 620, '#E06A1E'); c.tag(430, -50, 300, 'joint Y−'); c.tag(430, 50, 300, 'joint Y+');
      },
      goals(R, W) {
        const s = weldStats(W);
        return [{ ok: s.cov[0] >= 0.95, t: `Cordon côté Y− : <b>${Math.round(s.cov[0] * 100)} %</b>` }, { ok: s.cov[1] >= 0.95, t: `Cordon côté Y+ : <b>${Math.round(s.cov[1] * 100)} %</b>` },
          { ok: s.on > 0 && s.ang >= 0.9, t: s.on ? `Torche à 45° (± 10°) sur <b>${Math.round(s.ang * 100)} %</b> du cordon` : 'Torche à 45° entre les deux tôles' },
          { ok: s.n > 0 && s.off <= Math.max(2, 0.03 * s.n), t: `Soudure hors du joint : <b>${s.off}</b> point${s.off > 1 ? 's' : ''}` }, { ok: !R.grip && s.n > 0, t: 'Arc éteint à la fin' }];
      },
      live(R, W) { const op = R.fk(R.q).op, Rt = R.toolR(R.q), z = [Rt[2], Rt[5], Rt[8]], a = Math.min(...SEAMS.map(s => seamAng(z, s))); return `Arc ${R.grip ? '<b>allumé</b>' : 'éteint'} · pointe X ${frInt(op[0])}, Y ${frInt(op[1])}, Z ${frInt(op[2])} · écart à l’angle de 45° : <b>${frInt(a)}°</b>.`; },
      demo(R) {
        const D = demoKit(R), P = (x, y, z, C) => [x, y, z, 0, 0, C];
        D.J(P(370, -84, 288, 225)); D.L(P(370, -6, 210, 225)); D.G(); D.L(P(490, -6, 210, 225)); D.O(); D.L(P(490, -84, 288, 225));
        D.J(P(430, 0, 430, 180)); D.J(P(490, 84, 288, 135)); D.L(P(490, 6, 210, 135)); D.G(); D.L(P(370, 6, 210, 135)); D.O(); D.L(P(370, 84, 288, 135));
        D.J(P(300, 0, 450, 180)); return D;
      } },
  ],
  delta: [
    { id: 'chocolats', ideaK: 'L', idea: 'Le Delta est fait pour la cadence : des allers-retours courts, en ligne droite, avec une plateforme qui reste toujours horizontale.',
      tool: 'cup', title: 'Mise en boîte de chocolats', sector: 'Agroalimentaire · confiserie', view: { pos: [1250, -1350, -250], target: [0, 0, -840] },
      short: 'Du convoyeur aux alvéoles de la boîte : quatre prises, quatre déposes, le plus vite possible.',
      real: 'Les robots Delta, inventés par Reymond Clavel à l’EPFL dans les années 1980, font le <i>picking</i> rapide : chocolats, biscuits, médicaments sous blister. Les trois moteurs sont fixes, en haut : les bras sont très légers, d’où des accélérations de plusieurs g et des cadences de plus de cent prises par minute. En vrai, une caméra repère les produits sur un convoyeur qui ne s’arrête pas.',
      task: 'Mets les quatre chocolats du convoyeur dans les quatre alvéoles de la boîte. Puis regarde ton temps de cycle.',
      hint: 'La ventouse dépasse de 40 mm sous la plateforme : pour aspirer un chocolat (dessus à Z = −828), la plateforme va à Z = −788. Dans une alvéole, le dessus du chocolat est à −840 : dépose à Z = −800. Approche et dégagement 40 mm au-dessus, en MoveL.',
      learn: 'Le temps d’un cycle de prise et dépose vient surtout des <b>arrêts</b> : chaque point « fin » impose vitesse nulle. Les Delta tiennent leurs cadences en enchaînant montée, traversée et descente sans s’arrêter (zones de passage), en suivant le convoyeur, et grâce à leurs accélérations très élevées.',
      surf: [{ c: [160, -30, 17], z: -852, name: 'le fond de l’alvéole' }, { c: [220, -30, 17], z: -852, name: 'le fond de l’alvéole' }, { c: [160, 30, 17], z: -852, name: 'le fond de l’alvéole' }, { c: [220, 30, 17], z: -852, name: 'le fond de l’alvéole' },
             { r: [120, 260, -80, 80], z: -840, name: 'la boîte' }, { r: [-260, -140, -300, 300], z: -840, name: 'le convoyeur' }],
      floor: -1000,
      objs: [-120, -40, 40, 120].map((y, k) => ({ shape: 'cyl', r: 14, h: 12, x: -200, y, z: -840, yaw: 0, dome: true, color: [COL.choco, '#4A2418', '#E9DCC4', COL.choco][k], label: 'un chocolat' })),
      cells: [[160, -30], [220, -30], [160, 30], [220, 30]],
      build(c) { c.belt(-260, -140, -300, 300, -840, false, -1000); c.slab(130, 250, -70, 70, -1000, -862, COL.plate); c.slab(120, 260, -80, 80, -862, -840, '#B8323A'); [[120, 260, -80, -75], [120, 260, 75, 80], [120, 125, -75, 75], [255, 260, -75, 75]].forEach(r => c.slab(r[0], r[1], r[2], r[3], -840, -837, '#D4A84A')); c.slab(120, 260, 84, 90, -862, -716, '#B8323A'); c.slab(120, 260, 83, 84, -800, -790, '#D4A84A'); this.cells.forEach(p => c.hole(p[0], p[1], -840, 17, '#4A2C1A')); c.tag(190, 0, -836, 'boîte'); },
      goals(R, W) { const n = cnt(this.cells, p => W.objs.some(o => !o.held && o.z === -852 && near(o, p[0], p[1], 3))); return [{ ok: n === 4, t: `Chocolats dans la boîte : <b>${n}/4</b>` }, { ok: n === 4 && !!(R.wkRan && R.wkRan.ok), t: R.wkRan ? `Temps de cycle du programme : <b>${fr(R.wkRan.T, 2)} s</b>, soit ${fr(R.wkRan.T / 4, 2)} s par chocolat` : 'Fais-le avec un programme, pour mesurer le temps de cycle' }]; },
      live(R, W) { const z = R.fk(R.q).op[2]; return `Plateforme à Z = <b>${frInt(z)} mm</b> · bout de la ventouse à ${frInt(z - HAND.delta.len)} mm${W.objs.some(o => o.held) ? ' · chocolat en main' : ''}.`; },
      demo(R, W) {
        const D = demoKit(R);
        W.objs.forEach((o, i) => { const p = this.cells[i]; D.J([o.x, o.y, -748]); D.L([o.x, o.y, -788]); D.G(); D.L([o.x, o.y, -748]); D.J([p[0], p[1], -760]); D.L([p[0], p[1], -800]); D.O(); D.L([p[0], p[1], -760]); });
        return D;
      } },
    { id: 'qualite', ideaK: 'J', idea: 'Chaque biscuit brûlé est un point isolé : seule l’arrivée compte, alors le chemin le plus rapide (MoveJ) suffit entre deux cibles.',
      tool: 'cup', title: 'Tri qualité : retirer les biscuits brûlés', sector: 'Agroalimentaire · contrôle qualité', view: { pos: [1250, -1350, -250], target: [0, -40, -850] },
      short: 'Tu joues la caméra : repère les biscuits brûlés et retire-les sans toucher aux autres.',
      real: 'Contrôle qualité en ligne : une caméra juge chaque produit et le robot retire ceux qui sont défectueux (brûlés, cassés, mal formés), sans toucher aux bons. La caméra donne au robot la position de chaque produit à retirer, dans le repère du robot : c’est l’<b>étalonnage caméra-robot</b> qui rend cela possible. Ici, c’est toi la caméra.',
      task: 'Retire les deux biscuits brûlés (foncés) et jette-les dans le bac de rebut. Les quatre bons doivent rester à leur place.',
      hint: 'Les biscuits font 10 mm d’épaisseur sur un convoyeur à Z = −840 : aspiration avec la plateforme à Z = −790. Relâche au-dessus du bac (Z = −760 par exemple) : le biscuit tombe au fond. Attention à ne pas poser la ventouse sur un bon biscuit.',
      learn: 'Ici les positions viennent de tes yeux ; dans une usine, d’une caméra. Les deux doivent parler le même repère : la position vue par la caméra doit être convertie en X, Y, Z du robot. Une erreur d’étalonnage de quelques millimètres suffit à rater la prise.',
      surf: [{ r: [140, 240, -220, -120], z: -960, name: 'le fond du bac de rebut' }, { r: [130, 250, -230, -110], z: -880, name: 'le bord du bac de rebut' }, { r: [-260, -140, -300, 300], z: -840, name: 'le convoyeur' }],
      floor: -1000,
      objs: [[-225, -110], [-175, -110], [-225, 0], [-175, 0], [-225, 110], [-175, 110]].map(([x, y], k) => ({ shape: 'box', sx: 36, sy: 36, h: 10, x, y, z: -840, yaw: 0, x0: x, y0: y, color: k === 1 || k === 4 ? COL.burnt : COL.biscuit, tex: k === 1 || k === 4 ? 'burnt' : 'biscuit', kind: k === 1 || k === 4 ? 'brûlé' : 'bon', label: k === 1 || k === 4 ? 'un biscuit brûlé' : 'un bon biscuit' })),
      build(c) { c.belt(-260, -140, -300, 300, -840, false, -1000); c.bin(130, 250, -230, -110, -880, -960, '#7C8794', -1000);
        c.slab(-330, -310, 250, 270, -1000, -640, '#5B636D'); c.slab(-330, -200, 250, 270, -660, -640, '#5B636D'); c.slab(-232, -168, 236, 284, -700, -660, '#23272C'); c.disc(-200, 260, -716, -700, 14, '#3A3F46', true); c.disc(-200, 260, -722, -716, 26, '#E8F4FF'); c.tag(-200, 300, -650, 'caméra de vision'); c.tag(190, -170, -876, 'rebut'); },
      goals(R, W) { const bad = cnt(W.objs, o => o.kind === 'brûlé' && !o.held && inRect(o, [140, 240, -220, -120])), good = cnt(W.objs, o => o.kind === 'bon' && !o.held && near(o, o.x0, o.y0, 3) && o.z === -840); return [{ ok: bad === 2, t: `Biscuits brûlés au rebut : <b>${bad}/2</b>` }, { ok: good === 4, t: `Bons biscuits restés en place : <b>${good}/4</b>` }]; },
      live(R, W) { const z = R.fk(R.q).op[2]; return `Plateforme à Z = <b>${frInt(z)} mm</b> · bout de la ventouse à ${frInt(z - HAND.delta.len)} mm.`; },
      demo(R, W) {
        const D = demoKit(R);
        W.objs.forEach(o => { if (o.kind !== 'brûlé') return; D.J([o.x, o.y, -750]); D.L([o.x, o.y, -790]); D.G(); D.L([o.x, o.y, -750]); D.J([190, -170, -760]); D.O(); });
        D.J([0, 0, -700]); return D;
      } },
    { id: 'cms', ideaK: 'L', idea: 'La précision se joue à l’arrivée : on approche au-dessus de l’empreinte, puis on descend en ligne droite pour poser le composant à plat.',
      tool: 'cup', title: 'Report de composants sur une carte', sector: 'Électronique · composants montés en surface', view: { pos: [1250, -1350, -250], target: [20, 0, -850] },
      short: 'Quatre composants du plateau vers leurs empreintes, à 1,5 mm près.',
      real: 'Pour monter des composants en surface (CMS), des machines de <i>pick and place</i> prennent chaque composant par une buse à vide et le posent sur sa pâte à braser, à quelques centièmes de millimètre près. Les Delta font ce travail quand il faut aller très vite sur de petites pièces. Ce Delta n’a que 3 axes : il ne tourne pas les pièces. Les composants doivent donc arriver déjà orientés, ou il faut un 4ᵉ axe de rotation, comme sur les Delta de conditionnement.',
      task: 'Pose les quatre composants du plateau sur les quatre empreintes de la carte, à 1,5 mm près.',
      hint: 'Un composant fait 6 mm d’épaisseur ; son dessus est à Z = −844 dans le plateau. Aspiration : plateforme à Z = −804. Sur la carte (dessus à −846), dépose à Z = −798. Vise bien le centre : un décalage à la prise se retrouve tel quel à la dépose.',
      learn: 'La <b>précision</b> de la pose dépend de toute la chaîne : prise, dépose, étalonnage. Le robot ne corrige pas un décalage à la prise ; les vraies machines photographient chaque composant sur la buse pour le corriger. Et un robot à 3 axes ne règle que <b>X, Y, Z</b> : la pièce garde l’orientation qu’elle avait au départ.',
      surf: [{ r: [120, 280, -80, 80], z: -846, name: 'la carte' }, { r: [-250, -150, -130, 130], z: -850, name: 'le plateau' }],
      floor: -1000,
      objs: [-90, -30, 30, 90].map(y => ({ shape: 'box', sx: 24, sy: 14, h: 6, x: -200, y, z: -850, yaw: 0, color: '#2A2E34', leads: true, label: 'un composant' })),
      build(c) {
        c.slab(110, 290, -90, 90, -1000, -850, '#8E969F'); c.tslab(120, 280, -80, 80, -850, -846, 'pcb');
        SMD.forEach(p => { [-1, 1].forEach(k => c.slab(p[0] + k * 10.4 - 2.6, p[0] + k * 10.4 + 2.6, p[1] - 7.5, p[1] + 7.5, -846, -845.6, '#C58B3C')); c.mark(p[0], p[1], -848, 15, 10); });
        c.slab(-250, -150, -130, 130, -1000, -850, '#3A3F46'); [-90, -30, 30, 90].forEach(y => c.pocket(-200, y, -850, 13, 8, 0)); c.tag(200, -98, -842, 'carte'); c.tag(-200, -146, -846, 'plateau');
      },
      goals(R, W) {
        const on = p => W.objs.find(o => !o.held && o.z === -846 && near(o, p[0], p[1], 8)), n = cnt(SMD, p => { const o = on(p); return !!o && near(o, p[0], p[1], 1.5); }), off = cnt(SMD, p => { const o = on(p); return !!o && !near(o, p[0], p[1], 1.5); });
        return [{ ok: n === 4, t: `Composants bien posés : <b>${n}/4</b> (à 1,5 mm près)${off ? ` · ${off} décalé${off > 1 ? 's' : ''}` : ''}` }, { ok: n === 4 && !!(R.wkRan && R.wkRan.ok), t: R.wkRan ? `Temps de cycle : <b>${fr(R.wkRan.T, 2)} s</b>, soit ${fr(R.wkRan.T / 4, 2)} s par composant` : 'Fais-le avec un programme, pour mesurer le temps de cycle' }];
      },
      live(R, W) { const F = R.fk(R.q), z = F.op[2], h = W.objs.find(o => o.held); if (h) { const P = heldPose(R, h, R.q); return `Composant en main · décalé de <b>${fr(Math.hypot(P.p[0] - F.tip[0], P.p[1] - F.tip[1]), 1)} mm</b> sur la ventouse · Z = ${frInt(z)} mm.`; } return `Plateforme à Z = <b>${frInt(z)} mm</b> · bout de la ventouse à ${frInt(z - HAND.delta.len)} mm.`; },
      demo(R, W) { const D = demoKit(R); W.objs.forEach((o, i) => { const p = SMD[i]; D.J([o.x, o.y, -764]); D.L([o.x, o.y, -804]); D.G(); D.L([o.x, o.y, -764]); D.J([p[0], p[1], -758]); D.L([p[0], p[1], -798]); D.O(); D.L([p[0], p[1], -758]); }); return D; } },
  ],
};
// Postes de chaque atelier (poses de l'outil qu'ils demandent), contrôlés dans l’espace de travail : [nom du groupe, [op, …]]
const REACH = {
  colle: [['Coins du contour', GLUE_C]],
  presse: [['Matrice de la presse', [PRESS.die]], ['Magasin et bac de sortie', [[120, 260], [60, -250]]]],
  pate: [['Plots de cuivre', PADS]],
  montage: [['Barrettes (prises)', [[-70, 255], [15, 255], [100, 255]]], ['Logements (déposes)', [[270, 60], [280, -70], [190, -190]]]],
  poteau: [['Pastille derrière le poteau', [[330, 60]]], ['Bac de sortie', [[60, -250]]]],
  peinture: [['Coins des passes', [[180, -56], [360, -56], [180, 56], [360, 56]]]],
  vissage: [['Têtes de vis', SCREWS.map(p => [p[0], p[1], 56, 0])]],
  etui: [['Convoyeur (prises, φ = 90°)', [120, 190, 260].map(x => [x, -300, 68, 90])], ['Alvéoles (déposes, φ = 180°)', [310, 350, 390].map(x => [x, 130, 53, 180])]],
  centri: [['Logements du portoir', TUBES_X.map(x => [x, 200, 62, 0])], ['Godets du rotor', ROTOR.holes.map(h => [h[0], h[1], 74, 0])]],
  palette: [['Convoyeur (prises)', [100, 180, 260, 340].map(x => [x, -380, 330, 0, 0, 180])], ['Marques de la palette', [[342, 222], [418, 222], [342, 298], [418, 298]].map(p => [p[0], p[1], 170, 0, 0, 180])]],
  tour: [['Mandrin (outil couché)', [[0, 490, 330, 90, 90, 0]]], ['Table (outil vertical)', [[240, -300, 280, 0, 0, 180], [360, -300, 280, 0, 0, 180]]]],
  soudure: [['Joint côté Y− (C = 225°)', [[370, -6, 210, 0, 0, 225], [490, -6, 210, 0, 0, 225]]], ['Joint côté Y+ (C = 135°)', [[370, 6, 210, 0, 0, 135], [490, 6, 210, 0, 0, 135]]]],
  chocolats: [['Convoyeur (prises)', [-120, -40, 40, 120].map(y => [-200, y, -788])], ['Alvéoles de la boîte', [[160, -30], [220, -30], [160, 30], [220, 30]].map(p => [p[0], p[1], -800])]],
  qualite: [['Biscuits brûlés', [[-175, -110, -790], [-225, 110, -790]]], ['Bac de rebut', [[190, -170, -760]]]],
  cms: [['Plateau (prises)', [-90, -30, 30, 90].map(y => [-200, y, -804])], ['Empreintes (déposes)', SMD.map(p => [p[0], p[1], -798])]],
};
Object.values(WORKS).forEach(l => l.forEach(d => { if (!d.reach) d.reach = REACH[d.id] || null; }));

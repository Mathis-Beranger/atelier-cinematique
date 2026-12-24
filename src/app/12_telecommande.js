// =====================================================================
// 6 quater. Télécommande, étiquettes, cadran des valeurs, repère utilisateur
// =====================================================================
// Pavé (croix X/Y, Z, molette) ou poignées 3D sur l'outil ; clavier et manette dans les deux cas. Repères : Axes (articulaire), Base, Outil, Le mien (R.uframe).
// Le mien : posé et réglé dans le panneau Placer l'outil (13_reperes.js), ou appris en 3 points avec l'outil (origine, un point sur X, un point du plan XY côté Y+), comme sur un vrai robot ; on peut ensuite le tirer dans la scène, le robot suit.
// Les déplacements cartésiens passent par le MGI (solveIK) avec la configuration courante : un pas refusé (butée, hors de portée) arrête le mouvement, avec la raison.
var PD = (() => {
  let s = {}; try { s = JSON.parse(localStorage.getItem('atelier2-pad') || '{}') || {}; } catch (e) {}
  return { variant: s.variant === 'gizmo' ? 'gizmo' : 'pave', frame: ['axes', 'base', 'outil', 'util'].includes(s.frame) ? s.frame : 'base', speed: [0.1, 0.35, 1].includes(s.speed) ? s.speed : 0.35, open: s.open !== false,
    rax: 2, hotJ: 0, hov: null, hudHov: false, hold: null, holdEl: null, keys: new Set(), moving: false, msg: null, teach: null, tp: [], key: '', hudKey: '', hxs: '', rid: null, gp: false, gpPrev: [], whRot: 0, wh: null, init: false };
})();
var LBL = (() => { try { const v = localStorage.getItem('atelier2-labels'); if (['essentielles', 'toutes', 'aucune'].includes(v)) return v; } catch (e) {} return 'essentielles'; })();
var GZ = null, GZD = null;
(() => {
  const okF = u => u && Array.isArray(u.o) && u.o.length === 3 && u.o.every(Number.isFinite) && Array.isArray(u.ax) && u.ax.length === 3 && u.ax.every(a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite));
  try { const u = JSON.parse(localStorage.getItem('atelier2-uframe') || '{}') || {}; ROBOTS.forEach(R => { if (okF(u[R.id])) R.uframe = u[R.id]; }); } catch (e) {}
})();
// PD.lecon : une leçon a mis le repère de sa plaque à la place du mien (lecRepere, 13_lecons_scene.js) ; ce sont toujours le repère et le choix de l'élève qui sont mémorisés
function padSave() { memoriser('atelier2-pad', JSON.stringify({ variant: PD.variant, frame: PD.lecon ? PD.lecon.frame : PD.frame, speed: PD.speed, open: PD.open })); }
function ufSave() { const o = {}; ROBOTS.forEach(R => { const u = PD.lecon && PD.lecon.R === R ? PD.lecon.uf : R.uframe; if (u) o[R.id] = u; }); memoriser('atelier2-uframe', JSON.stringify(o)); }
const pdIs2D = R => R.ops.length === 2;
const pdRots = R => R.id === 'r6' ? [1, 1, 1] : (R.id === 'scara' || R.redundant) ? [0, 0, 1] : [0, 0, 0];
const pdSub = (a, b) => a.map((v, i) => v - b[i]), pdDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], pdLen = a => Math.hypot(a[0], a[1], a[2]);
const pdNorm = a => { const l = pdLen(a) || 1; return a.map(v => v / l); };
const pdCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pdMv = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const pdMm = (A, B) => { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[3 * i + j] = A[3 * i] * B[j] + A[3 * i + 1] * B[3 + j] + A[3 * i + 2] * B[6 + j]; return C; };
function pdRot(k, deg) { const [x, y, z] = pdNorm(k), a = deg * DEG, c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; }
const pdWrap = (v, min) => ((v - min) % 360 + 360) % 360 + min;
const pdSame = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
function padHot(i) { return !!PD && (PD.hov === i || (PD.open && PD.frame === 'axes' && PD.hotJ === i)); }
function padSay(text, kind, mv) { PD.msg = text ? { text, kind: kind || '', mv: !!mv } : null; }
// Axes du repère de déplacement, exprimés dans la base : [X, Y, Z]
function padF(R) {
  if (PD.frame === 'outil') { try { const r = R.toolR(R.q); return [[r[0], r[3], r[6]], [r[1], r[4], r[7]], [r[2], r[5], r[8]]]; } catch (e) {} }
  if (PD.frame === 'util' && R.uframe && PD.teach == null) return R.uframe.ax;
  return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
}
// Un pas cartésien : translation dp (base, mm) puis rotation de ang (°) autour de l'axe ax (base), centrée sur l'outil ou sur pivot. Rend null, ou la raison du refus.
function padMove(R, dp, ax, ang, pivot) {
  if (R.estop) return AU_TXT;
  fbHand('x');
  if (playing) return 'Programme en cours.';
  if (R.mode !== 'op') { setMode(R, 'op'); if (R.mode !== 'op') return R.err || 'Posture impossible.'; }
  const f = fkSafe(R, R.q).op, two = pdIs2D(R), tg = R.target.slice();
  let p = two ? [tg[0], tg[1], 0] : tg.slice(0, 3), phi = R.redundant ? f[2] : 0;
  if (ax && ang) {
    const M = pdRot(ax, ang);
    if (pivot) p = pdSub(pdMv(M, pdSub(p, pivot)), pivot.map(v => -v));
    if (R.id === 'r6') { const a = rToABC(pdMm(M, abcToR(tg[3], tg[4], tg[5]))); [3, 4, 5].forEach((k, j) => { tg[k] = pdWrap(a[j], R.ops[k].min); }); }
    else if (R.id === 'scara') tg[3] = pdWrap(tg[3] + ang * pdNorm(ax)[2], R.ops[3].min);
    else if (R.redundant) phi = wrap180(phi + ang * pdNorm(ax)[2]);
  }
  if (dp) p = p.map((v, i) => v + dp[i]);
  tg[0] = p[0]; tg[1] = p[1]; if (!two) tg[2] = p[2];
  for (let i = 0; i < (two ? 2 : 3); i++) if (tg[i] < R.ops[i].min - 1e-6 || tg[i] > R.ops[i].max + 1e-6) return `Bord de la zone de travail : ${R.ops[i].label} entre ${frInt(R.ops[i].min)} et ${frInt(R.ops[i].max)} mm.`;
  if (R.redundant) tg[2] = phi;
  const res = R.redundant ? solveIK(R, [tg[0], tg[1], phi], { ...R.cfg, strict: true }, R.q) : solveIK(R, tg, R.cfg, R.q);
  if (!res.q) return res.err || 'Pose inatteignable.';
  R.q = res.q; R.target = tg; R.err = null; R.msg = null; return null;
}
// Vitesse de l'outil en pilotage manuel : 250 mm/s au plus, comme un vrai robot en mode manuel à vitesse réduite (ABB, IRB 6400R Product Manual, § 5.4 ; INRS, guidage manuel). Pour l'axe i : la vitesse d'axe (°/s ou mm/s) qui la donne.
const JOG_VMAX = 250;
function padVaxe(R, i) {
  const q = R.q.slice(), h = 0.05, a = fkSafe(R, q).tip; q[i] += q[i] + h > R.joints[i].max ? -h : h; const b = fkSafe(R, q).tip, v = a && b ? Math.hypot(...a.map((x, k) => x - b[k])) / h : 0;      // mm d'outil par degré (ou mm) d'axe
  return v > 1e-6 ? JOG_VMAX / v : Infinity;
}
function padJoint(R, i, dv) {
  if (R.estop) return AU_TXT;
  fbHand('q');
  const J = R.joints[i], v0 = R.q[i], v1 = clamp(v0 + dv, J.min, J.max), u = J.unit === '°' ? '°' : ' mm';
  if (Math.abs(v1 - v0) < 1e-9) return `${J.label} en butée (${fr(dv > 0 ? J.max : J.min, 0)}${u}).`;
  if (!tryQ(R, q => { q[i] = v1; })) { const e = R.err; R.err = null; return e; }
  cibleSuit(R);
  R.msg = null; return Math.abs(v1 - (v0 + dv)) > 1e-9 ? `${J.label} en butée (${fr(v1, 0)}${u}).` : null;
}
const auRefus = R => !!R.estop && (padSay(AU_TXT, 'bad', true), refresh(), true);      // arrêt d'urgence (10_halle.js)
function padMark(R) { if (!R.undo) { R.undo = []; R.redo = []; } const top = R.undo[R.undo.length - 1]; if (!top || !pdSame(top, R.q)) { R.undo.push(R.q.slice()); if (R.undo.length > 80) R.undo.shift(); } R.redo.length = 0; }
const padCanUndo = R => !!(R.undo && R.undo.some(s => !pdSame(s, R.q)));
function padSetQ(R, q) { tryQ(R, Q => { q.forEach((v, i) => { Q[i] = v; }); }); cibleSuit(R); R.err = null; R.msg = null; }
function padUndo() { const R = cur; if (playing || auRefus(R)) return; if (!R.undo) { R.undo = []; R.redo = []; } let s; while ((s = R.undo.pop()) && pdSame(s, R.q)); if (!s) padSay('Rien à annuler.'); else { R.redo.push(R.q.slice()); padSetQ(R, s); padSay('Déplacement annulé.'); } refresh(); }
function padRedo() { const R = cur; if (playing || !R.redo || !R.redo.length || auRefus(R)) return; const s = R.redo.pop(); R.undo.push(R.q.slice()); padSetQ(R, s); padSay('Déplacement refait.'); refresh(); }
function padHome() { const R = cur; if (playing || auRefus(R)) return; padMark(R); padSetQ(R, R.q0); padSay('Retour à la posture de départ.'); refresh(); }
function padRec(R) {
  if (playing) return; const P = progOf(R), n = P.length; prgAdd(R, 'J');
  if (P.length > n) padSay(`<b>${P[P.length - 1].p.name}</b> ajouté au programme (MoveJ).`, 'ok'); else padSay(R.prgMsg ? R.prgMsg.text : 'Point non enregistré.', 'bad');
  refresh();
}
function padCycleFrame() { const l = ['axes', 'base', 'outil', 'util'], i = l.indexOf(PD.frame); PD.frame = l[(i + 1) % l.length]; PD.teach = PD.frame === 'util' && !cur.uframe ? 0 : null; PD.tp = []; padSave(); refresh(); }
// Repère utilisateur : 3 points mesurés par l'outil, dans la base
function padTeach(R, i) {
  const f = fkOK(R, R.q); if (f.err) return padSay(f.err, 'bad');
  const p = pdIs2D(R) ? [f.op[0], f.op[1], 0] : f.op.slice(0, 3);
  if (i === 1 && pdLen(pdSub(p, PD.tp[0])) < 30) return padSay('Trop près de l’origine : éloigne l’outil d’au moins 30 mm.', 'bad');
  if (i === 2 && pdLen(pdCross(pdNorm(pdSub(PD.tp[1], PD.tp[0])), pdSub(p, PD.tp[0]))) < 30) return padSay('Ce point est presque sur l’axe X : écarte-le d’au moins 30 mm.', 'bad');
  PD.tp[i] = p;
  if (i < 2) { PD.teach = i + 1; return padSay(i ? 'Axe X enregistré.' : 'Origine enregistrée.', 'ok'); }
  const O = PD.tp[0], X = pdNorm(pdSub(PD.tp[1], O)), Z = pdNorm(pdCross(X, pdSub(p, O))), Y = pdCross(Z, X);
  R.uframe = { o: O.slice(), ax: [X, Y, Z] }; PD.teach = null; PD.tp = []; ufSave();
  padSay('Repère <b>Le mien</b> appris : les commandes déplacent maintenant l’outil le long de ses axes.', 'ok');
}
// Une image de mouvement continu : boutons tenus, touches, manette
function padGamepad() {
  const gs = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null;
  for (const g of gs || []) if (g && g.connected) { gp = g; break; }
  PD.gp = !!gp; if (!gp) return null;
  const dz = v => Math.abs(v || 0) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82, ax = gp.axes, bt = i => !!(gp.buttons[i] && gp.buttons[i].pressed), bv = i => (gp.buttons[i] && gp.buttons[i].value) || 0;
  const E = {}; [0, 1, 3, 9, 12, 13].forEach(i => { const p = bt(i); E[i] = p && !PD.gpPrev[i]; PD.gpPrev[i] = p; });
  if (!playing) { if (E[0]) padRec(cur); if (E[1]) padUndo(); if (E[3]) padCycleFrame(); if (E[9]) padHome(); }
  if (PD.frame === 'axes') { const n = cur.joints.length; if (E[12]) PD.hotJ = (PD.hotJ + n - 1) % n; if (E[13]) PD.hotJ = (PD.hotJ + 1) % n; return { j: dz(ax[0]) }; }
  return { t: [dz(ax[0]), -dz(ax[1]), -dz(ax[3])], r: [(bt(5) ? 1 : 0) - (bt(4) ? 1 : 0), bv(7) - bv(6), -dz(ax[2])] };
}
function padStep(dt) {
  if (!PD || !T.ok) return;
  const R = cur, g = padGamepad();
  if (playing || GZD) { PD.moving = false; return; }
  if (!(dt > 0)) return;                                   // deux images au même instant : on ne coupe pas le geste (un seul « annuler » par geste)
  let vt = [0, 0, 0], vr = [0, 0, 0], jv = 0; const h = PD.hold;
  if (h) { if (h.j !== undefined) jv += h.s; if (h.t) vt[h.t[0]] += h.t[1]; if (h.r) vr[h.r[0]] += h.r[1]; }
  for (const key of PD.keys) {
    const sh = key.startsWith('S+'), k = sh ? key.slice(2) : key;
    if (PD.frame === 'axes') { if (k === 'ArrowRight' || k === 'd') jv += 1; else if (k === 'ArrowLeft' || k === 'q') jv -= 1; continue; }
    if (sh && R.id === 'r6') { if (k === 'ArrowUp' || k === 'z') vr[0] += 1; else if (k === 'ArrowDown' || k === 's') vr[0] -= 1; else if (k === 'ArrowRight' || k === 'd') vr[1] += 1; else if (k === 'ArrowLeft' || k === 'q') vr[1] -= 1; continue; }
    const m = { ArrowRight: [0, 1], d: [0, 1], ArrowLeft: [0, -1], q: [0, -1], ArrowUp: [1, 1], z: [1, 1], ArrowDown: [1, -1], s: [1, -1], PageUp: [2, 1], PageDown: [2, -1] }[k];
    if (m) vt[m[0]] += m[1]; else if (k === 'a') vr[2] += 1; else if (k === 'e') vr[2] -= 1;
  }
  if (g) { if (g.j !== undefined) jv += g.j; else { g.t.forEach((v, i) => { vt[i] += v; }); g.r.forEach((v, i) => { vr[i] += v; }); } }
  const mask = pdRots(R); vr = vr.map((v, i) => v * mask[i]); if (pdIs2D(R)) vt[2] = 0;
  const any = PD.frame === 'axes' ? Math.abs(jv) > 1e-3 : vt.some(v => Math.abs(v) > 1e-3) || vr.some(v => Math.abs(v) > 1e-3);
  if (!any) { PD.moving = false; return; }
  if (!PD.moving) { PD.moving = true; if (!R.estop) padMark(R); }
  let err;
  if (PD.frame === 'axes') {
    const i = h && h.j !== undefined ? h.j : PD.hotJ, J = R.joints[i], vm = Math.min(R.vmax ? R.vmax[i] : 90, J.unit === '°' ? 60 : 150, padVaxe(R, i)) * PD.speed;
    if (R.mode !== 'joint') setMode(R, 'joint');
    err = padJoint(R, i, clamp(jv, -1, 1) * vm * dt);
  } else {
    const F = padF(R); let dp = [0, 0, 0], w = [0, 0, 0];
    for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { dp[c] += F[k][c] * vt[k]; w[c] += F[k][c] * vr[k]; }
    if (pdIs2D(R)) dp[2] = 0;
    const nt = pdLen(dp), nr = pdLen(w), vT = 160 * PD.speed, vR = 50 * PD.speed;
    dp = dp.map(v => v / Math.max(1, nt) * vT * dt);
    err = padMove(R, nt > 1e-3 ? dp : null, nr > 1e-3 ? w : null, nr > 1e-3 ? Math.min(1, nr) * vR * dt : 0);
  }
  if (err) padSay(err, 'bad', true); else if (PD.msg && PD.msg.mv) PD.msg = null;
  refresh();
}
function padWheel(d) {
  const R = cur, ax = R.id === 'r6' ? PD.rax : 2, F = padF(R);
  PD.whRot += d; const k = $('pd-wk'); if (k) k.style.transform = `rotate(${(-PD.whRot).toFixed(1)}deg)`;
  const err = padMove(R, null, F[ax], d); if (err) padSay(err, 'bad', true); else if (PD.msg && PD.msg.mv) PD.msg = null;
  refresh();
}
// Interface : pavé et cadran
function padHTML(R) {
  if (!PD.open) return `<button type="button" class="pb pd-open" data-pact="open" aria-expanded="false"><span aria-hidden="true">✥</span> Télécommande</button>`;
  const two = pdIs2D(R), rots = pdRots(R), cart = PD.frame !== 'axes', teach = PD.frame === 'util' && PD.teach != null, an = R.id === 'r6' ? ['Rx', 'Ry', 'Rz'][PD.rax] : 'φ', rax = R.id === 'r6' ? PD.rax : 2;
  const B = (k, html, lab, area) => `<button type="button" class="pj" data-pj="${k}" aria-label="${lab}"${area ? ` style="grid-area:${area}"` : ''}>${html}</button>`;
  const FR = [['axes', 'Axes', 'Chaque moteur séparément (articulaire)'], ['base', 'Base', 'Repère fixe, au pied du robot'], ['outil', 'Outil', 'Repère attaché à l’outil : il tourne avec lui'], ['util', 'Le mien', 'Ton repère, appris en 3 points avec l’outil']];
  let h = `<div class="pd-h"><b>Télécommande</b><div class="seg pd-var" role="group" aria-label="Type de télécommande"><button type="button" data-pvar="pave" aria-pressed="${PD.variant === 'pave'}">Pavé</button><button type="button" data-pvar="gizmo" aria-pressed="${PD.variant === 'gizmo'}" title="Flèches et anneaux à tirer directement sur l’outil">Poignées</button></div><button type="button" class="pd-x" data-pact="min" aria-label="Réduire la télécommande" title="Réduire">–</button></div>`;
  h += `<div class="seg pd-frm" role="group" aria-label="Repère du déplacement">${FR.map(([k, l, ti]) => `<button type="button" data-pfrm="${k}" aria-pressed="${PD.frame === k}" title="${ti}">${l}</button>`).join('')}</div>`;
  if (teach) {
    const S = [['Origine O', 'l’outil sur l’origine voulue'], ['Point sur X', 'l’outil plus loin, sur l’axe X voulu'], ['Point du plan XY', 'l’outil dans le plan voulu, du côté Y+']], k = PD.teach;
    h += `<div class="pd-teach"><b>Apprendre le repère utilisateur</b><p>Amène ${S[k][1]} avec les commandes ci-dessous (repère Base), puis enregistre.</p><ol>${S.map(([l], i) => `<li class="${i < k ? 'done' : i === k ? 'cur' : ''}"><i>${i < k ? '✓' : i + 1}</i><span>${l}${i < k && PD.tp[i] ? `<small class="num">${PD.tp[i].slice(0, two ? 2 : 3).map(frInt).join(' · ')} mm</small>` : ''}</span>${i === k ? `<button type="button" class="pb sm rec" data-pteach="${i}">Enregistrer</button>` : ''}</li>`).join('')}</ol>${R.uframe ? '<span class="pd-ufb"><button type="button" class="pb sm" data-pact="teachcancel">Garder l’ancien repère</button></span>' : ''}</div>`;
  } else if (PD.frame === 'util') h += `<div class="pd-uf"><span>Tire le point ou l’anneau <b>violet</b> de ton repère dans la scène : le repère bouge et le robot suit.</span><span class="pd-ufb"><button type="button" class="pb sm" data-pact="reteach">Réapprendre</button><button type="button" class="pb sm" data-pact="udel">Supprimer</button></span></div>`;
  if (!cart) h += `<div class="pd-js" role="group" aria-label="Axes du robot">${R.joints.map((J, i) => { const l = J.label; return `<div class="pd-jr" id="pji-${i}">${B(`j${i}-`, '−', l + ' moins')}<span class="pd-jv"><span><i class="bn">${i + 1}</i><em>${sub(l)}</em></span><b class="num" id="pjv-${i}"></b><i class="pd-g" aria-hidden="true"><u id="pjg-${i}"></u></i></span>${B(`j${i}+`, '+', l + ' plus')}</div>`; }).join('')}</div>`;
  else if (PD.variant === 'gizmo') h += `<p class="pd-tip">Tire une <b>flèche</b> de l’outil pour le déplacer le long d’un axe${rots.some(Boolean) ? ', un <b>anneau</b> pour le tourner' : ''} : <b class="a0">X</b>, <b class="a1">Y</b>${two ? '' : ', <b class="a2">Z</b>'}. La boule au centre se déplace librement.</p>`;
  else {
    h += `<div class="pd-body"><div class="pd-cross" role="group" aria-label="Translation X et Y">${B('t1+', '<span class="a1">Y</span>+', 'Y plus', 'u')}${B('t0-', '<span class="a0">X</span>−', 'X moins', 'l')}<i class="pd-hub" style="grid-area:c" aria-hidden="true"></i>${B('t0+', '<span class="a0">X</span>+', 'X plus', 'r')}${B('t1-', '<span class="a1">Y</span>−', 'Y moins', 'd')}</div>`
      + (two ? '' : `<div class="pd-z" role="group" aria-label="Translation Z">${B('t2+', '<span class="a2">Z</span>+', 'Z plus')}${B('t2-', '<span class="a2">Z</span>−', 'Z moins')}</div>`)
      + (rots.some(Boolean) ? `<div class="pd-rot"><div class="pd-wheel" id="pd-wheel" role="slider" tabindex="0" aria-label="Molette : rotation ${an}" aria-valuetext="Tourne la molette ou utilise les flèches gauche et droite"><u id="pd-wk" style="transform:rotate(${(-PD.whRot).toFixed(1)}deg)"><i></i></u><b class="a${rax}">${an}</b></div>${R.id === 'r6' ? `<div class="pd-rax" role="group" aria-label="Axe de la molette">${['Rx', 'Ry', 'Rz'].map((l, i) => `<button type="button" data-prax="${i}" aria-pressed="${PD.rax === i}" title="La molette tourne l’outil autour de ${l.slice(1).toUpperCase()}">${l}</button>`).join('')}</div>` : `<div class="pd-rb">${B(`r${rax}+`, '↺', 'Tourner ' + an + ' dans le sens direct')}${B(`r${rax}-`, '↻', 'Tourner ' + an + ' dans le sens horaire')}</div>`}</div>` : '')
      + '</div>';
  }
  h += `<div class="pd-act"><button type="button" class="pb" data-pact="undo" id="pd-undo" aria-label="Annuler le dernier déplacement" title="Annuler (Ctrl+Z)">↶</button><button type="button" class="pb" data-pact="redo" id="pd-redo" aria-label="Refaire le déplacement" title="Refaire (Ctrl+Y)">↷</button><button type="button" class="pb" data-pact="home" aria-label="Retour à la posture de départ" title="Retour à la posture de départ">⌂</button><div class="seg pd-spd" role="group" aria-label="Vitesse">${[[0.1, 'Lent'], [0.35, 'Moyen'], [1, 'Rapide']].map(([v, l]) => `<button type="button" data-pspd="${v}" aria-pressed="${PD.speed === v}">${l}</button>`).join('')}</div><button type="button" class="pb rec" data-pact="rec" title="Ajoute la pose actuelle au programme (MoveJ)">● Enregistrer ce point</button></div>`;
  h += `<p class="pd-msg" id="pd-msg" aria-live="polite"></p>`;
  const K = s => s.split(' ').map(x => `<kbd>${x}</kbd>`).join('');
  h += `<details class="pd-kb"><summary>Clavier et manette</summary><p class="pd-keys">${cart ? `${K('← →')} X · ${K('↑ ↓')} Y${two ? '' : ` · ${K('Pg↑ Pg↓')} Z`}${rots.some(Boolean) ? ` · ${K('A E')} ${R.id === 'r6' ? 'Rz' : 'φ'}` : ''}${R.id === 'r6' ? ` · ${K('Maj')}+flèches Rx, Ry` : ''} · ou ${K('Z Q S D')}` : `${K('↑ ↓')} choisir l’axe · ${K('← →')} le bouger`} · ${K('Ctrl')}+${K('Z')} annuler · manette : sticks, A enregistre, B annule, Y change de repère</p></details>`;
  return h;
}
function hudHTML(R) {
  return `<div class="hud-q" style="grid-template-columns:repeat(${R.joints.length > 3 ? 2 : 1},auto)">${R.joints.map((J, i) => `<div class="hud-r" data-hq="${i}"><i class="bn">${i + 1}</i><span>${sub(J.label)}</span><b class="num" id="hq-${i}"></b></div>`).join('')}</div><div class="hud-x" id="hx"></div>`;
}
function hudSync(R) {
  const el = $('hud'); el.hidden = !!(T.op || showWS || (PD.open && T.w && T.w < 680));
  if (PD.hudKey !== R.id) { PD.hudKey = R.id; PD.hxs = ''; el.innerHTML = hudHTML(R); }
  R.joints.forEach((J, i) => {
    const b = $('hq-' + i); if (!b) return; const t = J.unit === '°' ? fr(R.q[i], 1) + '°' : fr(R.q[i], 0) + ' mm', p = (R.q[i] - J.min) / (J.max - J.min);
    if (b.textContent !== t) b.textContent = t; b.classList.toggle('lim', p < 0.06 || p > 0.94); b.parentNode.classList.toggle('on', padHot(i));
  });
  const f = fkSafe(R, R.q).op, two = pdIs2D(R), p3 = two ? [f[0], f[1], 0] : f.slice(0, 3); let lab, vals;
  if (PD.frame === 'util' && R.uframe && PD.teach == null) { const U = R.uframe, d = pdSub(p3, U.o), c = U.ax.map(a => pdDot(a, d)); lab = 'Outil dans Le mien'; vals = (two ? ['X', 'Y'] : ['X', 'Y', 'Z']).map((n, i) => [n, frInt(c[i]) + ' mm']); }
  else { lab = 'Outil dans Base'; vals = (R.opOrder || R.ops.map((J, i) => i)).map(i => { const J = R.ops[i]; return [J.label, J.unit === '°' ? fr(f[i], 1) + '°' : frInt(f[i]) + ' mm']; }); if (R.redundant) vals.push(['φ', fr(f[2], 1) + '°']); }
  const h = `<span class="hud-h">${lab}</span>` + vals.map(([n, v]) => `<span><i>${n}</i> <b class="num">${v}</b></span>`).join('');
  if (PD.hxs !== h) { PD.hxs = h; const x = $('hx'); if (x) x.innerHTML = h; }
}
function padSync(R) {
  if (!PD) return; padInit();
  if (PD.rid !== R.id) { PD.rid = R.id; PD.teach = PD.frame === 'util' && !R.uframe ? 0 : null; PD.tp = []; PD.msg = null; PD.hotJ = 0; PD.hov = null; PD.whRot = 0; }
  if (PD.frame === 'util' && !R.uframe && PD.teach == null) PD.teach = 0;
  if (!document.body.classList.contains('padon')) return;
  const el = $('pad'), key = [R.id, PD.frame, PD.variant, PD.open, PD.teach, !!R.uframe, PD.rax, PD.speed].join('|');
  if (PD.key !== key) { PD.key = key; el.innerHTML = padHTML(R); el.classList.toggle('min', !PD.open); PD.hold = null; PD.holdEl = null; if (window.layoutSync) layoutSync(); }
  el.classList.toggle('busy', !!playing);
  if (PD.open) {
    if (PD.frame === 'axes') R.joints.forEach((J, i) => {
      const v = $('pjv-' + i), g = $('pjg-' + i); if (!v || !g) return;
      const t = J.unit === '°' ? fr(R.q[i], 1) + '°' : fr(R.q[i], 0) + ' mm', p = clamp((R.q[i] - J.min) / (J.max - J.min), 0, 1), lim = p < 0.06 || p > 0.94;
      if (v.textContent !== t) v.textContent = t; g.style.left = (p * 100).toFixed(1) + '%'; g.parentNode.classList.toggle('lim', lim); v.classList.toggle('lim', lim);
      $('pji-' + i).classList.toggle('on', PD.hotJ === i);
    });
    const u = $('pd-undo'), r = $('pd-redo'); if (u) { u.disabled = !padCanUndo(R); r.disabled = !(R.redo && R.redo.length); }
    const m = $('pd-msg'), M = PD.msg || (PD.gp ? { text: 'Manette : stick gauche X, Y · stick droit Z' + (pdRots(R).some(Boolean) ? ' et rotation' : '') + ' · A enregistre · B annule · Y change de repère', kind: '' } : null);
    if (m) { const tx = M ? M.text : '', cl = 'pd-msg' + (M && M.kind ? ' ' + M.kind : ''); if (m.innerHTML !== tx) m.innerHTML = tx; if (m.className !== cl) m.className = cl; }
  }
  hudSync(R);
}
// Étiquettes : mode (essentielles, toutes, aucune) et estompage de celles qui en recouvrent une plus importante
function labShow(L) {
  if (LBL === 'toutes' || !LBL) return true;
  const c = L.el.classList;
  if (c.contains('q')) return LBL !== 'aucune' || padHot(L.qi);
  if (LBL === 'aucune') return false;
  if (c.contains('mk') || c.contains('pmk')) return true;
  if (L === T.toolLab) return LBL !== 'aucune' || c.contains('bad');
  if (c.contains('vx')) return true;
  return c.contains('dim') || c.contains('pj') || c.contains('ws');     // cotes du mode Schéma, de l'espace de travail : affichées quand on les demande
}
// Une étiquette dont le point d'ancrage est sous la barre du haut ou sous une carte n'est pas affichée (rectangles relus à chaque changement de mise en page)
function labCovered(x, y) {
  const C = T.covers; if (!C) return false;
  for (let i = 0; i < C.length; i++) { const c = C[i]; if (x > c[0] - 6 && x < c[2] + 6 && y > c[1] - 10 && y < c[3] + 10) return true; }
  return false;
}
function labFade() {
  const pri = L => L.el.classList.contains('hot') ? 0 : L.el.classList.contains('q') ? 1 : L.el.classList.contains('vx') ? 1.5 : (L.el.classList.contains('mk') || L.el.classList.contains('pmk')) ? 2 : L === T.toolLab ? 3 : 4;
  const vis = T.labels.filter(L => L.vis && !L.frm).sort((a, b) => pri(a) - pri(b)), A = [];
  for (const L of vis) {
    if (L.mk !== L.html.length) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; L.mk = L.html.length; }
    const b = [L.cx - L.w / 2, L.cy - L.h / 2, L.cx + L.w / 2, L.cy + L.h / 2], hit = A.some(o => b[0] < o[2] - 2 && b[2] > o[0] + 2 && b[1] < o[3] - 1 && b[3] > o[1] + 1);
    if (L.fd !== hit) { L.fd = hit; L.el.classList.toggle('fd', hit); }
    if (!hit) A.push(b);
  }
}
function lblSync() { $('lblbtn').textContent = 'Étiquettes : ' + LBL; }
// Poignées 3D et repère utilisateur dans la scène
function tcpNode(R) { if (R._tcpB !== R.body) { R._tcpB = R.body; R._tcp = R.body.root.getObjectByName('tcp'); } return R._tcp; }
function gzBuild() {
  const g = new THREE.Group(), inv = new THREE.MeshBasicMaterial({ visible: false }), mats = ['#E5484D', '#2EA866', '#3B7BF0'].map(c => new THREE.MeshBasicMaterial({ color: col(c), depthTest: false, transparent: true, opacity: 0.95, toneMapped: false }));
  const shaftG = new THREE.CylinderGeometry(1.7, 1.7, 62, 10).translate(0, 49, 0), headG = new THREE.ConeGeometry(6.5, 18, 18).translate(0, 89, 0), apG = new THREE.CylinderGeometry(10, 10, 84, 8).translate(0, 57, 0);
  const ringG = new THREE.TorusGeometry(54, 1.5, 8, 72), rpG = new THREE.TorusGeometry(54, 8, 6, 48), arrows = [], rings = [];
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, i) => {
    const a = new THREE.Group(), s = new THREE.Mesh(shaftG, mats[i]), hd = new THREE.Mesh(headG, mats[i]), p = new THREE.Mesh(apG, inv);
    s.renderOrder = hd.renderOrder = 40; p.userData.gz = { kind: 't', ax: i }; a.add(s, hd, p); a.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...d)); g.add(a); arrows.push(a);
    const rg = new THREE.Group(), rm = new THREE.Mesh(ringG, mats[i]), rp = new THREE.Mesh(rpG, inv);
    rm.renderOrder = 40; rp.userData.gz = { kind: 'r', ax: i }; rg.add(rm, rp); rg.quaternion.setFromUnitVectors(V3(0, 0, 1), V3(...d)); g.add(rg); rings.push(rg);
  });
  return { g, arrows, rings, m4: new THREE.Matrix4() };
}
function ufMake(R) {
  const sz = FRAME_SIZE[R.id] || FRAME_DEFAULT, len = Math.round(sz.base * 0.8), g = new THREE.Group(), t = triad(len, sz.r, true); g.add(t);
  const bouts = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(ax => { const a = at(new THREE.Object3D(), ...ax.map(v => v * len * 1.1)); t.add(a); return a; });
  const L = label('frm', 'Le mien', bouts[0], R.id);
  L.org = t; L.ends = bouts; L.ord = [0, 1, 2]; L.sx = new Float64Array(3); L.sy = new Float64Array(3); L.ok = [false, false, false]; L.ox = 0; L.oy = 0; L.ci = 0; L.lx = NaN; L.ly = NaN;
  const pm = new THREE.MeshBasicMaterial({ color: col('#7A5AF8'), depthTest: false, transparent: true, toneMapped: false }), inv = new THREE.MeshBasicMaterial({ visible: false });
  const geos = [new THREE.SphereGeometry(len * 0.08, 18, 12), new THREE.SphereGeometry(len * 0.2, 10, 8), new THREE.TorusGeometry(len * 0.6, Math.max(1.4, sz.r * 0.7), 8, 72), new THREE.TorusGeometry(len * 0.6, len * 0.07, 6, 48)];
  const hs = new THREE.Mesh(geos[0], pm), hsP = new THREE.Mesh(geos[1], inv), hr = new THREE.Mesh(geos[2], pm), hrP = new THREE.Mesh(geos[3], inv);
  hs.renderOrder = hr.renderOrder = 19; hsP.userData.gz = { kind: 'ut' }; hrP.userData.gz = { kind: 'ur' }; hs.add(hsP); hr.add(hrP); g.add(hs, hr);
  R.g3.add(g); R.ufG = { g, L, hs, hr, picks: [hsP, hrP], geos, mats: [pm, inv] };
}
function ufDrop(R) {
  const G = R.ufG; R.ufG = null; R.g3.remove(G.g); G.geos.forEach(x => x.dispose()); G.mats.forEach(x => x.dispose());
  G.L.el.remove(); const i = T.labels.indexOf(G.L); if (i >= 0) T.labels.splice(i, 1); const j = T.frm.indexOf(G.L); if (j >= 0) T.frm.splice(j, 1);
}
function gizmoSync() {
  if (!PD || !T.ok) return;
  const R = cur;
  ROBOTS.forEach(o => { if (o.ufG && !o.uframe) ufDrop(o); });
  if (R.uframe) {
    if (!R.ufG) ufMake(R);
    const U = R.uframe, G = R.ufG, m = (GZ && GZ.m4) || (T._ufm || (T._ufm = new THREE.Matrix4()));
    G.g.position.set(...U.o); m.makeBasis(V3(...U.ax[0]), V3(...U.ax[1]), V3(...U.ax[2])); G.g.quaternion.setFromRotationMatrix(m);
    G.hs.visible = G.hr.visible = PD.open && PD.frame === 'util' && PD.teach == null && !playing && !PD.lecon;      // la plaque d'une leçon ne se tire pas
  }
  const show = PD.open && PD.variant === 'gizmo' && PD.frame !== 'axes' && !playing;
  if (!GZ) { if (!show) return; GZ = gzBuild(); T.scene.add(GZ.g); }
  GZ.g.visible = show; if (!show) return;
  const tcp = tcpNode(R); if (!tcp) { GZ.g.visible = false; return; }
  tcp.getWorldPosition(GZ.g.position);
  const F = padF(R); GZ.m4.makeBasis(V3(...F[0]), V3(...F[1]), V3(...F[2])); GZ.g.quaternion.setFromRotationMatrix(GZ.m4);
  const d = T.camera.position.distanceTo(GZ.g.position); GZ.g.scale.setScalar(2 * d * Math.tan(T.camera.fov * DEG / 2) / Math.max(200, T.vh || T.h) * 0.95);
  const two = pdIs2D(R), rots = pdRots(R);
  GZ.arrows.forEach((a, i) => { a.visible = !(two && i === 2); });
  GZ.rings.forEach((r, i) => { r.visible = !!rots[i]; });
}
const _gzRay = { r: null, n: null };
function gzRay(e) {
  if (!_gzRay.r) { _gzRay.r = new THREE.Raycaster(); _gzRay.n = new THREE.Vector2(); }
  const cv = T.renderer.domElement, b = cv.getBoundingClientRect(); _gzRay.n.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); _gzRay.r.setFromCamera(_gzRay.n, T.camera); return _gzRay.r;
}
function gzPicks() {
  const l = [], R = cur;
  if (GZ && GZ.g.visible) { GZ.arrows.forEach(a => { if (a.visible) l.push(a.children[2]); }); GZ.rings.forEach(r => { if (r.visible) l.push(r.children[1]); }); }
  if (R.ufG && R.ufG.hs.visible) l.push(...R.ufG.picks);
  return l;
}
function gzMeasure(D, h) {
  if (D.kind === 't') return h.clone().sub(D.p0).dot(D.a);
  if (D.kind === 'ut') return h.clone();
  const w = h.clone().sub(D.p0); return Math.atan2(w.dot(D.v), w.dot(D.u)) / DEG;
}
function gzDown(e) {
  if (!T.ok || playing || cur.estop || e.button !== 0) return;
  const picks = gzPicks(); if (!picks.length) return;
  const ray = gzRay(e), hit = ray.intersectObjects(picks, false)[0]; if (!hit) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const R = cur, info = hit.object.userData.gz, D = { kind: info.kind };
  if (info.kind === 't' || info.kind === 'r') { const F = padF(R); D.a = V3(...F[info.ax]).normalize(); D.p0 = tcpNode(R).getWorldPosition(new THREE.Vector3()); }
  else { D.a = V3(...R.uframe.ax[2]).normalize(); D.p0 = V3(...R.uframe.o); }
  if (info.kind === 't') { const vd = D.p0.clone().sub(T.camera.position).normalize(); let n = D.a.clone().cross(vd.clone().cross(D.a)); if (n.lengthSq() < 1e-8) n = vd.clone().negate(); D.pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), D.p0); }
  else D.pl = new THREE.Plane().setFromNormalAndCoplanarPoint(D.a, D.p0);
  if (info.kind === 'r' || info.kind === 'ur') { const t = Math.abs(D.a.x) < 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); D.u = t.sub(D.a.clone().multiplyScalar(t.dot(D.a))).normalize(); D.v = D.a.clone().cross(D.u); }
  const h = ray.ray.intersectPlane(D.pl, new THREE.Vector3()); if (!h) return;
  D.prev = gzMeasure(D, h); padMark(R); if (R.mode !== 'op') setMode(R, 'op');
  GZD = D; T.controls.enabled = false; const cv = T.renderer.domElement; try { cv.setPointerCapture(e.pointerId); } catch (x) {} cv.style.cursor = 'grabbing';
}
function gzMove(e) {
  const cv = T.renderer.domElement;
  if (!GZD) { if (playing || e.buttons) return; const picks = gzPicks(); if (picks.length && gzRay(e).intersectObjects(picks, false).length) cv.style.cursor = 'grab'; return; }
  const D = GZD, R = cur, h = gzRay(e).ray.intersectPlane(D.pl, new THREE.Vector3()); if (!h) return;
  const m = gzMeasure(D, h); let err = null;
  if (D.kind === 't') { const ds = m - D.prev; if (Math.abs(ds) < 0.05) return; err = padMove(R, [D.a.x * ds, D.a.y * ds, D.a.z * ds]); if (!err) D.prev = m; }
  else if (D.kind === 'r') { const da = wrap180(m - D.prev); if (Math.abs(da) < 0.05) return; err = padMove(R, null, [D.a.x, D.a.y, D.a.z], da); if (!err) D.prev = m; }
  else if (D.kind === 'ut') { const d = m.clone().sub(D.prev), dv = [d.x, d.y, d.z]; if (pdLen(dv) < 0.05) return; err = padMove(R, dv); if (!err) { R.uframe.o = R.uframe.o.map((v, i) => v + dv[i]); D.prev = m; } }
  else { const da = wrap180(m - D.prev), U = R.uframe; if (Math.abs(da) < 0.05) return; err = padMove(R, null, U.ax[2], da, U.o); if (!err) { const M = pdRot(U.ax[2], da); U.ax = [pdMv(M, U.ax[0]), pdMv(M, U.ax[1]), U.ax[2]]; D.prev = m; } }
  if (err) padSay((D.kind === 'ut' || D.kind === 'ur' ? 'Le robot ne peut pas suivre : ' : '') + err, 'bad', true); else if (PD.msg && PD.msg.mv) PD.msg = null;
  refresh();
}
function gzUp() { if (!GZD) return; const k = GZD.kind; GZD = null; T.controls.enabled = !T.op; T.renderer.domElement.style.cursor = ''; if (k === 'ut' || k === 'ur') ufSave(); }
function padInit() {
  if (PD.init || !T.ok || !T.renderer) return; PD.init = true;
  const cv = T.renderer.domElement;
  cv.addEventListener('pointerdown', gzDown, true);                 // capture : avant la poignée de l'outil et la rotation de la vue
  cv.addEventListener('pointermove', gzMove); cv.addEventListener('pointerup', gzUp); cv.addEventListener('pointercancel', gzUp);
  cv.addEventListener('pointermove', e => {                         // survol d'une étiquette d'angle : elle s'affiche en entier
    if (GZD || e.buttons || PD.hudHov) return;
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 1e9;
    (cur.kit.labs || []).forEach((L, i) => { if (!L.vis) return; const d = Math.hypot(L.cx - x, L.cy - y); if (d < Math.max(22, (L.w || 30) / 2 + 8) && d < bd) { bd = d; best = i; } });
    if (PD.hov !== best) { PD.hov = best; updateLabels(cur); hudSync(cur); }
  });
  cv.addEventListener('pointerleave', () => { if (PD.hov !== null && !PD.hudHov) { PD.hov = null; updateLabels(cur); hudSync(cur); } });
}
(() => {
  const pad = $('pad'), hud = $('hud');
  const holdStart = b => { const m = b.dataset.pj.match(/^([tjr])(\d)([+-])$/); if (!m) return; const s = m[3] === '+' ? 1 : -1, i = +m[2]; PD.hold = m[1] === 'j' ? { j: i, s } : m[1] === 't' ? { t: [i, s] } : { r: [i, s] }; if (m[1] === 'j') PD.hotJ = i; PD.holdEl = b; b.classList.add('on'); };
  const release = () => { if (PD.hold) { PD.hold = null; if (PD.holdEl) PD.holdEl.classList.remove('on'); PD.holdEl = null; } if (PD.wh) { PD.wh = null; const w = $('pd-wheel'); if (w) w.classList.remove('on'); } };
  pad.addEventListener('contextmenu', e => e.preventDefault());
  pad.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-pj]');
    if (b) { if (playing) return; e.preventDefault(); holdStart(b); try { b.setPointerCapture(e.pointerId); } catch (x) {} return; }
    const w = e.target.closest('#pd-wheel');
    if (w && !playing) { e.preventDefault(); const r = w.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; PD.wh = { cx, cy, a: Math.atan2(-(e.clientY - cy), e.clientX - cx) / DEG }; padMark(cur); w.classList.add('on'); try { w.setPointerCapture(e.pointerId); } catch (x) {} }
  });
  window.addEventListener('pointermove', e => { if (!PD.wh) return; const W = PD.wh, a = Math.atan2(-(e.clientY - W.cy), e.clientX - W.cx) / DEG, d = wrap180(a - W.a); if (Math.abs(d) < 0.3) return; W.a = a; padWheel(d); });
  ['pointerup', 'pointercancel', 'blur'].forEach(ev => window.addEventListener(ev, release));
  window.addEventListener('blur', () => PD.keys.clear());
  pad.addEventListener('keydown', e => {
    const b = e.target.closest('[data-pj]');
    if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat && !playing) holdStart(b); }
    else if (e.target.id === 'pd-wheel' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !playing) { e.preventDefault(); padMark(cur); padWheel(e.key === 'ArrowLeft' ? 3 : -3); }
  });
  pad.addEventListener('keyup', e => { if (e.target.closest('[data-pj]') && (e.key === 'Enter' || e.key === ' ')) release(); });
  pad.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled || b.dataset.pj) return; const R = cur, d = b.dataset;
    if (d.pvar) { PD.variant = d.pvar; padSave(); }
    else if (d.pfrm) { PD.frame = d.pfrm; PD.teach = d.pfrm === 'util' && !R.uframe ? 0 : null; PD.tp = []; PD.msg = null; padSave(); }
    else if (d.pspd) { PD.speed = +d.pspd; padSave(); }
    else if (d.prax) { PD.rax = +d.prax; PD.whRot = 0; }
    else if (d.pteach !== undefined) padTeach(R, +d.pteach);
    else if (d.pact === 'min' || d.pact === 'open') { PD.open = d.pact === 'open'; padSave(); }
    else if (d.pact === 'undo') return padUndo();
    else if (d.pact === 'redo') return padRedo();
    else if (d.pact === 'home') return padHome();
    else if (d.pact === 'rec') return padRec(R);
    else if (d.pact === 'reteach') { PD.teach = 0; PD.tp = []; PD.msg = null; }
    else if (d.pact === 'teachcancel') { PD.teach = null; PD.tp = []; PD.msg = null; }
    else if (d.pact === 'udel') { R.uframe = null; ufSave(); PD.teach = 0; PD.tp = []; padSay('Repère utilisateur supprimé.'); }
    refresh();
    if (d.pact === 'open' || d.pact === 'min') { const f = pad.querySelector(d.pact === 'open' ? '[data-pact="min"]' : '[data-pact="open"]'); if (f) f.focus(); }
  });
  hud.addEventListener('pointerover', e => { const r = e.target.closest('[data-hq]'), v = r ? +r.dataset.hq : null; PD.hudHov = v !== null; if (PD.hov !== v) { PD.hov = v; updateLabels(cur); hudSync(cur); } });
  hud.addEventListener('pointerleave', () => { PD.hudHov = false; if (PD.hov !== null) { PD.hov = null; updateLabels(cur); hudSync(cur); } });
  hud.addEventListener('click', e => { const r = e.target.closest('[data-hq]'); if (r && PD.frame === 'axes') { PD.hotJ = +r.dataset.hq; refresh(); } });
  const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'q', 'd', 'z', 's', 'PageUp', 'PageDown', 'a', 'e']);
  window.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    const tg = e.target; if (tg && tg.closest && tg.closest('input,select,textarea,[contenteditable="true"],[role="tab"],[role="slider"],[role="tablist"]')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ((e.ctrlKey || e.metaKey) && !e.altKey) { if (k === 'z' && !e.shiftKey) { e.preventDefault(); if (UI.ecran !== 'programme' || document.body.classList.contains('padon') || !prgUndo(cur)) padUndo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); padRedo(); } return; }
    if (e.altKey || !KEYS.has(k) || playing) return;
    e.preventDefault();
    if (PD.frame === 'axes' && (k === 'ArrowUp' || k === 'z' || k === 'ArrowDown' || k === 's')) { if (!e.repeat) { const n = cur.joints.length; PD.hotJ = (PD.hotJ + (k === 'ArrowUp' || k === 'z' ? n - 1 : 1)) % n; refresh(); } return; }
    PD.keys.add((e.shiftKey ? 'S+' : '') + k);
  });
  window.addEventListener('keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; PD.keys.delete(k); PD.keys.delete('S+' + k); if (e.key === 'Shift') [...PD.keys].forEach(x => { if (x.startsWith('S+')) PD.keys.delete(x); }); });
  $('lblbtn').addEventListener('click', () => { LBL = { essentielles: 'toutes', toutes: 'aucune', aucune: 'essentielles' }[LBL]; lblSync(); memoriser('atelier2-labels', LBL); updateLabels(cur); });
  lblSync();
})();

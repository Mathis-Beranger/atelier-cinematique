'use strict';
// =====================================================================
// 1. Modèles géométriques (MGD / MGI). Longueurs en mm, angles en degrés.
// =====================================================================
const DEG = Math.PI / 180;
const wrap180 = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return a === -180 ? 180 : a; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAng = (a, b, t) => wrap180(a + wrap180(b - a) * t);
const M3 = {
  mul(a, b) { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i*3+j] = a[i*3]*b[j] + a[i*3+1]*b[3+j] + a[i*3+2]*b[6+j]; return r; },
  tr(a) { return [a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]]; },
  v(a, x) { return [a[0]*x[0]+a[1]*x[1]+a[2]*x[2], a[3]*x[0]+a[4]*x[1]+a[5]*x[2], a[6]*x[0]+a[7]*x[1]+a[8]*x[2]]; },
  rx(t) { const c = Math.cos(t), s = Math.sin(t); return [1,0,0, 0,c,-s, 0,s,c]; },
  ry(t) { const c = Math.cos(t), s = Math.sin(t); return [c,0,s, 0,1,0, -s,0,c]; },
  rz(t) { const c = Math.cos(t), s = Math.sin(t); return [c,-s,0, s,c,0, 0,0,1]; },
};
// Orientation de l'outil : angles A, B, C (Z-Y-X), en degrés
function abcToR(A, B, C) { return M3.mul(M3.rz(A*DEG), M3.mul(M3.ry(B*DEG), M3.rx(C*DEG))); }
function rToABC(R) {
  const B = Math.asin(clamp(-R[6], -1, 1));
  if (Math.abs(Math.cos(B)) < 1e-6) return [Math.atan2(-R[1], R[4]) / DEG, B / DEG, 0];
  let C = Math.atan2(R[7], R[8]) / DEG; if (C < 0) C += 360;      // outil vers le bas : C ≈ 180°, sans saut de signe
  return [Math.atan2(R[3], R[0]) / DEG, B / DEG, C];
}
function rToQ(m) {
  const t = m[0] + m[4] + m[8]; let w, x, y, z;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s/4; x = (m[7]-m[5])/s; y = (m[2]-m[6])/s; z = (m[3]-m[1])/s; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; w = (m[7]-m[5])/s; x = s/4; y = (m[1]+m[3])/s; z = (m[2]+m[6])/s; }
  else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; w = (m[2]-m[6])/s; x = (m[1]+m[3])/s; y = s/4; z = (m[5]+m[7])/s; }
  else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; w = (m[3]-m[1])/s; x = (m[2]+m[6])/s; y = (m[5]+m[7])/s; z = s/4; }
  return [w, x, y, z];
}
function qToR([w, x, y, z]) { return [1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y), 2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x), 2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]; }
function slerp(a, b, t) {
  let d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
  if (d < 0) { b = b.map(v => -v); d = -d; }
  if (d > 0.9995) { const r = a.map((v, i) => v + (b[i]-v)*t), n = Math.hypot(...r); return r.map(v => v/n); }
  const th = Math.acos(d), s = Math.sin(th), ka = Math.sin((1-t)*th)/s, kb = Math.sin(t*th)/s;
  return a.map((v, i) => v*ka + b[i]*kb);
}
// Bras exactement tendu (ou replié) : le cosinus de l'angle du coude vaut ±1, mais l'arrondi peut donner 1,0000000000000002. On accepte 1e-9 de trop
// (moins de 0,000 001 mm sur la portée), puis on borne : la pose que le MGD vient de donner reste atteignable, un point vraiment trop loin est refusé.
// BUTEE_TOL : au bras tendu, un arrondi de 1e-15 sur le cosinus fait déjà 1e-6 degré sur l'angle ; une butée se compare donc à 1e-5 degré près (0,000 05 mm en bout de bras).
const COS_TOL = 1e-9, BUTEE_TOL = 1e-5, acosB = c => Math.acos(Math.max(-1, Math.min(1, c)));
// Bras plan à deux segments : commun au 2R et au SCARA
function planarIK(L1, L2, x, y, sign) {
  const c2 = (x*x + y*y - L1*L1 - L2*L2) / (2*L1*L2);
  if (c2 > 1 + COS_TOL) return { err: `Trop loin : au-delà de la distance maximale (${L1 + L2} mm).` };
  if (c2 < -1 - COS_TOL) return { err: 'Trop près de la base : le bras ne peut pas se replier autant.' };
  const q2 = sign * acosB(c2) + 0, q1 = Math.atan2(y, x) - Math.atan2(L2*Math.sin(q2), L1 + L2*Math.cos(q2));
  return { q1: q1/DEG, q2: q2/DEG };
}
// Repère outil des bras plans (2R, SCARA), en ISO 9787 : +Z sort de l'outil, donc pointe vers le bas (stylo, pince) ;
// +X est à l'angle phi (degrés) dans le plan XY du repère base ; +Y = Z × X complète le trièdre direct.
// R = Rz(phi) · Rx(180°), matrice 3×3 rangée par lignes comme M3. out : tableau réutilisable (évite d'allouer à chaque image).
function toolRDown(phi, out = new Array(9)) {
  const c = Math.cos(phi * DEG), s = Math.sin(phi * DEG);
  out[0] = c; out[1] = s; out[2] = 0; out[3] = s; out[4] = -c; out[5] = 0; out[6] = 0; out[7] = 0; out[8] = -1;
  return out;
}
const R2 = {
  id: 'r2', name: 'Plan 2R', L1: 200, L2: 150,
  joints: [{ label: 'θ1', unit: '°', min: -170, max: 170, step: 0.5, R: true }, { label: 'θ2', unit: '°', min: -150, max: 150, step: 0.5, R: true }],
  ops: [{ label: 'x', unit: 'mm', min: -360, max: 360, step: 1 }, { label: 'y', unit: 'mm', min: -360, max: 360, step: 1 }],
  cfgDefs: [{ key: 'elbow', label: 'Coude', options: [{ v: 1, label: 'Droit' }, { v: -1, label: 'Gauche' }] }],
  q0: [25, 70], view: { pos: [780, -1050, 880], target: [90, 10, 50] },
  planar: true, floorTool: true, chartX: [0, 1],   // bras plan ; l’outil vit sur le plan z = 0 ; coordonnées tracées dans « Courbes »
  fk(q) { const a = q[0]*DEG, b = (q[0]+q[1])*DEG, x = this.L1*Math.cos(a) + this.L2*Math.cos(b), y = this.L1*Math.sin(a) + this.L2*Math.sin(b); return { op: [x, y], tip: [x, y, 0] }; },
  ikRaw(op, cfg) { const r = planarIK(this.L1, this.L2, op[0], op[1], cfg.elbow); return r.err ? r : { q: [r.q1, r.q2] }; },
  toolR(q, out) { return toolRDown(q[0] + q[1], out); },     // X outil dans l'axe de l'avant-bras (θ1 + θ2), Z vers la feuille
  detectCfg(q) { return { elbow: q[1] >= 0 ? 1 : -1 }; },
  sing(q) { return Math.abs(q[1]) < 3 ? ['Bras tendu (θ₂ ≈ 0) : singularité, l’outil ne peut plus s’éloigner de la base.'] : []; },
  lerpOp(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; },
};
// Bras plan à trois segments (3R) : REDONDANT pour la pointe du stylo (3 axes, 2 coordonnées x, y : n = 3 > m = 2).
// Le paramètre de redondance est φ = θ1 + θ2 + θ3, l'orientation du dernier segment : à (x, y) fixés, faire varier φ déplace le bras sans bouger la pointe
// (mouvement interne, dans l'espace nul de la jacobienne). fk rend op = [x, y, φ] ; le pupitre ne montre que x et y (R.ops), φ a son propre curseur.
// MGI : on fixe φ, le poignet W = (x − L3·cos φ, y − L3·sin φ) est alors un 2R (planarIK). Si ce φ est impossible (hors de portée, butée),
// le MGI garde le φ le plus proche qui marche (sauf cfg.strict : le curseur φ, qui veut exactement ce φ).
const R3 = {
  id: 'r3', name: 'Plan 3R', L1: 170, L2: 130, L3: 80,
  joints: [{ label: 'θ1', unit: '°', min: -170, max: 170, step: 0.5, R: true }, { label: 'θ2', unit: '°', min: -150, max: 150, step: 0.5, R: true }, { label: 'θ3', unit: '°', min: -150, max: 150, step: 0.5, R: true }],
  ops: [{ label: 'x', unit: 'mm', min: -380, max: 380, step: 1 }, { label: 'y', unit: 'mm', min: -380, max: 380, step: 1 }],
  cfgDefs: [{ key: 'elbow', label: 'Coude', options: [{ v: 1, label: 'Droit' }, { v: -1, label: 'Gauche' }] }],
  q0: [10, 60, 50], view: { pos: [1150, -1500, 1250], target: [110, 20, 140] },
  floorTool: true, chartX: [0, 1], redundant: true, jog: true,
  opNote: 'Trois moteurs pour deux coordonnées : chaque point s’atteint d’une infinité de façons. Choisis la tienne avec « Mouvement interne », plus bas.',
  fk(q) {
    const a = q[0] * DEG, b = (q[0] + q[1]) * DEG, c = (q[0] + q[1] + q[2]) * DEG;
    const x = this.L1 * Math.cos(a) + this.L2 * Math.cos(b) + this.L3 * Math.cos(c), y = this.L1 * Math.sin(a) + this.L2 * Math.sin(b) + this.L3 * Math.sin(c);
    return { op: [x, y, wrap180(q[0] + q[1] + q[2])], tip: [x, y, 0] };
  },
  // Posture pour (x, y, φ) et un coude donnés, sans aucun choix : null si hors de portée ou hors butées
  ikPhi(x, y, phi, elbow) {
    const { L1, L2, L3 } = this, r = planarIK(L1, L2, x - L3 * Math.cos(phi * DEG), y - L3 * Math.sin(phi * DEG), elbow); if (r.err) return null;
    const q = [wrap180(r.q1), wrap180(r.q2), wrap180(phi - r.q1 - r.q2)];
    return q.every((v, i) => v >= this.joints[i].min - BUTEE_TOL && v <= this.joints[i].max + BUTEE_TOL) ? q : null;
  },
  ikRaw(op, cfg) {
    const { L1, L2, L3 } = this, x = op[0], y = op[1], phi = op[2] === undefined ? Math.atan2(y, x) / DEG : op[2], d = Math.hypot(x, y);
    if (d > L1 + L2 + L3 + 1e-9) return { err: `Trop loin : au-delà de la distance maximale (L₁ + L₂ + L₃ = ${L1 + L2 + L3} mm).` };
    for (let k = 0; k <= (cfg.strict ? 0 : 180); k++) for (const s of k ? [1, -1] : [1]) {            // φ demandé, puis de plus en plus loin de chaque côté
      const q = this.ikPhi(x, y, phi + s * k, cfg.elbow); if (q) return { q };
    }
    return { err: cfg.strict ? `Avec φ = ${fr(phi, 0)}°, ce point demande une posture hors des butées ou trop loin pour le coude : la pointe ne peut pas y rester.` : 'Hors d’atteinte avec ce coude : aucune orientation du dernier segment ne respecte les butées.' };
  },
  toolR(q, out) { return toolRDown(q[0] + q[1] + q[2], out); },     // X outil le long du dernier segment, Z vers la feuille
  detectCfg(q) { return { elbow: q[1] >= 0 ? 1 : -1 }; },
  sing(q) {
    const s = sv2(jacXY(this, q));
    return s[1] < 0.02 * s[0] ? ['Les trois segments sont alignés : singularité. La pointe ne peut plus s’éloigner de la base (ni s’en approcher en ligne droite).'] : [];
  },
  lerpOp(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerpAng(a[2], b[2], t)]; },
};
// ---------------------------------------------------------------------
// Cinématique différentielle de la pointe (x, y) : jacobienne, pseudo-inverse amortie, espace nul, distance aux butées.
// Sert au pilotage en vitesse (2R, 3R), au mouvement interne du 3R et à son « calcul ». J : 2 lignes (x, y) × n colonnes (axes), en mm/rad.
// ---------------------------------------------------------------------
const dotN = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
function jacXY(R, q) {
  const h = 1e-4, J = [[], []];
  for (let c = 0; c < q.length; c++) { const a = q.slice(), b = q.slice(); a[c] += h; b[c] -= h; const fa = R.fk(a).op, fb = R.fk(b).op; J[0].push((fa[0] - fb[0]) / (2 * h * DEG)); J[1].push((fa[1] - fb[1]) / (2 * h * DEG)); }
  return J;
}
// Valeurs singulières σ1 ≥ σ2 d'une matrice 2 × n : racines des valeurs propres de J·Jᵀ
function sv2(J) { const a = dotN(J[0], J[0]), b = dotN(J[0], J[1]), d = dotN(J[1], J[1]), m = (a + d) / 2, r = Math.sqrt(Math.max(0, m * m - (a * d - b * b))); return [Math.sqrt(m + r), Math.sqrt(Math.max(0, m - r))]; }
// Moindres carrés amortis (Nakamura et Hanafusa 1986, Wampler 1986) : J♯ = Jᵀ·(J·Jᵀ + λ²·I)⁻¹, une ligne [k_x, k_y] par axe, en rad/mm.
// λ = 0 : J⁻¹ pour le 2R (carré), pseudo-inverse de Moore-Penrose J⁺ pour le 3R. null si J·Jᵀ + λ²I n'est pas inversible (singularité, λ = 0).
function dlsInv(J, lam) {
  const l2 = lam * lam, a = dotN(J[0], J[0]) + l2, b = dotN(J[0], J[1]), d = dotN(J[1], J[1]) + l2, det = a * d - b * b;
  if (!(det > 1e-9 * (a * d + 1))) return null;
  return J[0].map((_, c) => [(J[0][c] * d - J[1][c] * b) / det, (J[1][c] * a - J[0][c] * b) / det]);
}
const mulJs = (Js, v) => Js.map(r => r[0] * v[0] + r[1] * v[1]);                       // J♯·v (v en mm, rend des rad)
const mulJ = (J, w) => [dotN(J[0], w), dotN(J[1], w)];                                  // J·w (w en rad, rend des mm)
// Projection sur l'espace nul : (I − J⁺·J)·w. Ce qu'il reste de w ne bouge pas la pointe (J·(I − J⁺J)·w = 0).
function nullProj(J, w) { const Jp = dlsInv(J, 0); if (!Jp) return w.map(() => 0); const t = mulJ(J, w), c = mulJs(Jp, t); return w.map((v, i) => v - c[i]); }
// Distance aux butées. u_i = (q_i − milieu_i) / (demi-course_i) ∈ [−1, 1] ; H = moyenne des u_i² (critère de Liégeois, 1977) : 0 au milieu de toutes les courses, 1 en butée partout.
// marge = plus petit écart à une butée (°), axe = l'axe concerné. pull : vitesse (°/s) opposée au gradient de H, dont la composante i vaut u_i / demi-course_i (au facteur près) ;
// multipliée par la moyenne des demi-courses au carré, elle garde l'ordre de grandeur d'un retour vers le milieu.
function limitsInfo(R, q) {
  let H = 0, marge = Infinity, axe = 0; const pull = [], h2 = R.joints.reduce((s, J) => s + ((J.max - J.min) / 2) ** 2, 0) / R.joints.length;
  R.joints.forEach((J, i) => {
    const mid = (J.min + J.max) / 2, half = (J.max - J.min) / 2, u = (q[i] - mid) / half; H += u * u / R.joints.length; pull.push(-u / half * h2);
    const m = Math.min(q[i] - J.min, J.max - q[i]); if (m < marge) { marge = m; axe = i; }
  });
  return { H, marge, axe, pull };
}
// ---------------------------------------------------------------------
// Profils de vitesse (lois horaires). Un chemin q(s), s ∈ [0, 1], échantillonné en qs (planJ / planL), est parcouru en un temps T
// sans dépasser, sur aucun axe, sa vitesse vmax ni son accélération amax (R.vmax, R.amax : ° ou mm, par seconde).
// q̇ = q′·ṡ et q̈ = q″·ṡ² + q′·s̈ (′ : dérivée par rapport à s). Tous les axes suivent le même s(t) : ils partent et arrivent ensemble (synchronisation).
//   trapèze  : ṡ monte à accélération constante, palier, redescend (accélération en créneau : à-coup à chaque changement) ;
//   degré 5  : s = 10τ³ − 15τ⁴ + 6τ⁵ (τ = t/T) : vitesse et accélération nulles aux deux bouts, accélération continue ;
//   constant : ṡ = 1/T d'un bout à l'autre : accélération infinie au départ et à l'arrivée (on la montre hors d'échelle).
// La durée vient d'abord de ṡmax = min vmax/|q′| et s̈max = min amax/|q′| ; puis on mesure les vrais pics (terme q″·ṡ² compris) et on allonge T
// d'autant (mise à l'échelle du temps : q̇ varie en 1/T, q̈ en 1/T²) jusqu'à ce qu'aucun axe ne dépasse.
// ---------------------------------------------------------------------
//   triangle : accélération puis freinage sans palier ; si √(D·A) dépasse Vmax, l'accélération est réduite à Vmax²/D pour rester sous Vmax.
const PROFILES = { trap: 'trapèze', tri: 'triangle' };
function sLaw(prof, T, v, a) {               // s(t), ṡ(t), s̈(t) pour une durée T ; trapèze : palier de vitesse v, accélération a (T = 1/v + v/a)
  if (prof === 'quint') return t => { const u = clamp(t / T, 0, 1); return [u * u * u * (10 - 15 * u + 6 * u * u), 30 * u * u * (1 - u) * (1 - u) / T, 60 * u * (1 - u) * (1 - 2 * u) / (T * T)]; };
  if (prof === 'const') return t => [clamp(t / T, 0, 1), 1 / T, 0];
  const ta = v / a;                                                                  // durée de la rampe (palier nul : triangle)
  return t => t <= 0 ? [0, 0, a] : t >= T ? [1, 0, -a] : t < ta ? [a * t * t / 2, a * t, a] : t > T - ta ? [1 - a * (T - t) * (T - t) / 2, a * (T - t), -a] : [a * ta * ta / 2 + v * (t - ta), v, 0];
}
// kind 'J' (MoveJ, lignes MoveJ du programme) : chaque moteur est limité à R.law.vJ et aJ % de ses maximums. kind 'L' (MoveL, cycle, lignes MoveL) : moteurs à 100 %,
// et l'outil limité à R.law.vL (mm/s) et aL (mm/s²). planL interpole la position de l'outil linéairement en s : sa vitesse vaut exactement D·ṡ et son
// accélération D·s̈ (D : longueur du segment). Rend aussi les bornes finales de ṡ et s̈ (sd, sdd) et ce qui les impose (limV, limA : { axe } ou { tool }).
const posDist = (R, a, b) => Math.hypot(...R.ops.map((J, i) => J.unit === 'mm' ? b[i] - a[i] : 0));
function timeLaw(R, qs, prof, kind = 'J') {
  const n = qs.length - 1, m = R.joints.length, S = R.law || {}, pv = kind === 'J' ? (S.vJ || 100) / 100 : 1, pa = kind === 'J' ? (S.aJ || 100) / 100 : 1;
  const vmax = R.vmax.map(v => v * pv), amax = R.amax.map(v => v * pa);
  if (n < 1) return { T: 0, prof, kind, samples: [{ t: 0, gi: 0, q: qs[0].slice(), qd: qs[0].map(() => 0), qdd: qs[0].map(() => 0) }], lim: null, D: 0 };
  const qp = qs.map((q, i) => q.map((v, k) => (qs[Math.min(n, i + 1)][k] - qs[Math.max(0, i - 1)][k]) * n / (i === 0 || i === n ? 1 : 2)));
  const qpp = qs.map((q, i) => q.map((v, k) => { const c = clamp(i, 1, n - 1); return n < 2 ? 0 : (qs[c + 1][k] - 2 * qs[c][k] + qs[c - 1][k]) * n * n; }));      // aux deux bouts : la courbure du point voisin (0 la sous-estimait près du bras tendu)
  let sd = Infinity, sdd = Infinity, limV = null, limA = null;
  qp.forEach(p => p.forEach((v, k) => { const a = Math.abs(v); if (a < 1e-9) return; if (vmax[k] / a < sd) { sd = vmax[k] / a; limV = { axe: k }; } if (amax[k] / a < sdd) { sdd = amax[k] / a; limA = { axe: k }; } }));
  if (!isFinite(sd)) return { T: 0, prof, kind, samples: [{ t: 0, gi: 0, q: qs[0].slice(), qd: qs[0].map(() => 0), qdd: qs[0].map(() => 0) }], lim: null, D: 0 };
  const D = kind === 'L' ? posDist(R, fkSafe(R, qs[0]).op, fkSafe(R, qs[n]).op) : 0;
  if (D > 0.5 && S.vL > 0 && S.aL > 0) { if (S.vL / D < sd) { sd = S.vL / D; limV = { tool: true }; } if (S.aL / D < sdd) { sdd = S.aL / D; limA = { tool: true }; } }
  let T = prof === 'quint' ? Math.max(1.875 / sd, Math.sqrt(5.7735 / sdd)) : prof === 'const' ? 1 / sd : 1 / sd + sd / sdd, tv = sd, tacc = sdd, lim = { ...limV, kind: 'vitesse' };
  if (prof === 'trap' && sd * sd / sdd >= 1) { tv = Math.sqrt(sdd); T = 2 / tv; lim = { ...limA, kind: 'accélération' }; }      // pas de palier : triangle
  if (prof === 'quint' && Math.sqrt(5.7735 / sdd) > 1.875 / sd) lim = { ...limA, kind: 'accélération' };
  if (prof === 'tri') { tv = Math.min(sd, Math.sqrt(sdd)); T = 2 / tv; tacc = tv * tv; lim = sd < Math.sqrt(sdd) ? { ...limV, kind: 'vitesse' } : { ...limA, kind: 'accélération' }; }   // triangle imposé : pas de palier
  const M = 400, build = () => {
    const law = sLaw(prof, T, tv, tacc), out = [];
    for (let j = 0; j <= M; j++) {
      const t = T * j / M, [s, s1, s2] = law(t), x = s * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
      const q = qs[i].map((v, k) => v + (qs[i + 1][k] - v) * f), p1 = qp[i].map((v, k) => v + (qp[i + 1][k] - v) * f), p2 = qpp[i].map((v, k) => v + (qpp[i + 1][k] - v) * f);
      out.push({ t, gi: x, q, qd: p1.map(v => v * s1), qdd: p1.map((v, k) => (prof === 'const' ? 0 : v * s2) + p2[k] * s1 * s1) });
    }
    return out;
  };
  let samples = build();
  for (let it = 0; it < 4; it++) {                                                     // les vrais pics : on allonge T s'il le faut (rare : MoveL près d'une singularité)
    let rv = 0, ra = 0, kv = 0, ka = 0;
    samples.forEach(s => { for (let k = 0; k < m; k++) { const a = Math.abs(s.qd[k]) / vmax[k], b = Math.abs(s.qdd[k]) / amax[k]; if (a > rv) { rv = a; kv = k; } if (b > ra) { ra = b; ka = k; } } });
    const c = Math.max(rv, prof === 'const' ? 0 : Math.sqrt(ra));
    if (c <= 1.002) break;
    T *= c; tv /= c; tacc /= c * c; sd /= c; sdd /= c * c; lim = rv >= Math.sqrt(ra) || prof === 'const' ? { axe: kv, kind: 'vitesse' } : { axe: ka, kind: 'accélération' }; limV = limA = { axe: lim.axe }; samples = build();
  }
  if (prof === 'const') { samples[0].qdd = samples[0].qd.map(v => v * 1e6); samples[M].qdd = samples[M].qd.map(v => -v * 1e6); }   // à-coup : infini aux deux bouts
  return { T, prof, kind, samples, lim, D, sd, sdd, tv, tacc, limV, limA };
}
// Vitesses et accélérations maximales des axes (° ou mm par seconde, par seconde²) : des ordres de grandeur de robots réels de cette taille
const DYN = {
  r2: { vmax: [180, 180], amax: [900, 900] }, r3: { vmax: [180, 180, 240], amax: [900, 900, 1200] },
  scara: { vmax: [300, 450, 800, 600], amax: [1500, 2200, 4000, 3000] },
  r6: { vmax: [150, 150, 180, 300, 300, 400], amax: [600, 600, 700, 1200, 1200, 1600] },
  delta: { vmax: [500, 500, 500], amax: [8000, 8000, 8000] },
};
// Base de l'espace nul d'une jacobienne 2 × 3 : produit vectoriel de ses deux lignes, normé (null si J n'est pas de rang 2)
function nullVec(J) { if (J[0].length !== 3) return null; const c = [J[0][1] * J[1][2] - J[0][2] * J[1][1], J[0][2] * J[1][0] - J[0][0] * J[1][2], J[0][0] * J[1][1] - J[0][1] * J[1][0]], l = Math.hypot(...c); return l > 1e-9 ? c.map(v => v / l) : null; }
// Course de q1 : ±142°, celle du FANUC SR-3iA ([FANUC-SR] tab. 3.1, fig. 3.2 (a)) ; la goupille de butée du modèle 3D la touche à cet angle (buildScara).
const SCARA = {
  id: 'scara', name: 'SCARA', H: 420, L1: 250, L2: 200, Z0: 300,
  joints: [{ label: 'q1', unit: '°', min: -142, max: 142, step: 0.5, R: true }, { label: 'q2', unit: '°', min: -145, max: 145, step: 0.5, R: true },
           { label: 'd3', unit: 'mm', min: 0, max: 250, step: 1, R: false }, { label: 'q4', unit: '°', min: -360, max: 360, step: 0.5, R: true }],
  ops: [{ label: 'X', unit: 'mm', min: -460, max: 460, step: 1 }, { label: 'Y', unit: 'mm', min: -460, max: 460, step: 1 },
        { label: 'Z', unit: 'mm', min: 50, max: 300, step: 1 }, { label: 'φ', unit: '°', min: -180, max: 180, step: 0.5 }],
  cfgDefs: [{ key: 'arm', label: 'Bras', options: [{ v: 1, label: 'Droit' }, { v: -1, label: 'Gauche' }] }],
  q0: [-20, 75, 90, 0], view: { pos: [2150, -2250, 1700], target: [100, 0, 400] },
  planar: true, chartX: [0, 1, 2], goalRing: true,   // goalRing : la cible d’une leçon est un objet réel de l’établi, un anneau suffit
  qpNote: ' d₃ et q₄ n’y figurent pas : ils ne changent ni X ni Y.',
  fk(q) { const a = q[0]*DEG, b = (q[0]+q[1])*DEG, x = this.L1*Math.cos(a) + this.L2*Math.cos(b), y = this.L1*Math.sin(a) + this.L2*Math.sin(b), z = this.Z0 - q[2]; return { op: [x, y, z, wrap180(q[0] + q[1] + q[3])], tip: [x, y, z] }; },
  ikRaw(op, cfg) { const r = planarIK(this.L1, this.L2, op[0], op[1], cfg.arm); return r.err ? r : { q: [r.q1, r.q2, this.Z0 - op[2], op[3] - r.q1 - r.q2] }; },
  toolR(q, out) { return toolRDown(q[0] + q[1] + q[3], out); },     // X outil à l'angle φ = q1 + q2 + q4, Z vers l'établi
  detectCfg(q) { return { arm: q[1] >= 0 ? 1 : -1 }; },
  sing(q) { return Math.abs(q[1]) < 3 ? ['Bras tendu (q₂ ≈ 0) : singularité, l’outil ne peut plus s’éloigner de la colonne.'] : []; },
  lerpOp(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerpAng(a[3], b[3], t)]; },
};
// 6 axes à poignet rotulé. Repère outil : z sort de la pince (direction d'approche), x vers l'avant.
const TOOL_M = M3.mul(M3.ry(Math.PI / 2), M3.rz(Math.PI)), TOOL_MT = M3.tr(TOOL_M);
const R6 = {
  id: 'r6', name: '6 axes', D1: 330, A2: 300, A3: 300, D6: 90,
  joints: [{ label: 'q1', unit: '°', min: -170, max: 170, step: 0.5, R: true }, { label: 'q2', unit: '°', min: -110, max: 110, step: 0.5, R: true },
           { label: 'q3', unit: '°', min: -230, max: 80, step: 0.5, R: true }, { label: 'q4', unit: '°', min: -185, max: 185, step: 0.5, R: true },
           { label: 'q5', unit: '°', min: -125, max: 125, step: 0.5, R: true }, { label: 'q6', unit: '°', min: -360, max: 360, step: 0.5, R: true }],
  ops: [{ label: 'X', unit: 'mm', min: -760, max: 760, step: 1 }, { label: 'Y', unit: 'mm', min: -760, max: 760, step: 1 }, { label: 'Z', unit: 'mm', min: 40, max: 1050, step: 1 },
        { label: 'Rz', unit: '°', min: -180, max: 180, step: 0.5 }, { label: 'Ry', unit: '°', min: -90, max: 90, step: 0.5 }, { label: 'Rx', unit: '°', min: 0, max: 360, step: 0.5 }],
  opOrder: [0, 1, 2, 5, 4, 3],                     // au pupitre : X, Y, Z puis Rx, Ry, Rz (le calcul garde l'ordre Z-Y-X des rotations)
  cfgDefs: [{ key: 'shoulder', label: 'Épaule', options: [{ v: 1, label: 'Avant' }, { v: -1, label: 'Arrière' }] },
            { key: 'elbow', label: 'Coude', options: [{ v: 1, label: 'Haut' }, { v: -1, label: 'Bas' }] },
            { key: 'wrist', label: 'Poignet', options: [{ v: 1, label: 'Normal' }, { v: -1, label: 'Retourné' }] }],
  q0: [10, 15, 5, 0, 55, 0], view: { pos: [1900, -1850, 1250], target: [150, 0, 400] },
  chartX: [0, 1, 2], cutMax: 1050,
  opNote: 'Rx, Ry, Rz : orientation de l’outil, angles d’Euler Z-Y-X : rotation Rz autour de Z, puis Ry autour du nouvel Y, puis Rx autour du nouvel X.',
  frames(q) {
    const [q1, q2, q3, q4, q5, q6] = q.map(v => v*DEG);
    const R1 = M3.rz(q1), Ra = M3.mul(R1, M3.ry(q2)), Rb = M3.mul(R1, M3.ry(q2 + q3));
    const R6m = M3.mul(Rb, M3.mul(M3.rx(q4), M3.mul(M3.ry(q5), M3.rx(q6))));
    const sh = [0, 0, this.D1], u = M3.v(Ra, [0, 0, this.A2]), el = sh.map((v, i) => v + u[i]);
    const f = M3.v(Rb, [this.A3, 0, 0]), wr = el.map((v, i) => v + f[i]);
    const t = M3.v(R6m, [this.D6, 0, 0]), tip = wr.map((v, i) => v + t[i]);
    return { R6: R6m, sh, el, wr, tip };
  },
  fk(q) { const F = this.frames(q), Rt = M3.mul(F.R6, TOOL_M); return { op: [...F.tip, ...rToABC(Rt)], tip: F.tip, R: Rt, wr: F.wr }; },
  ikRaw(op, cfg, prev) {
    const { D1, A2, A3, D6 } = this;
    const R = M3.mul(abcToR(op[3], op[4], op[5]), TOOL_MT), ax = M3.v(R, [1, 0, 0]);
    const w = [op[0] - D6*ax[0], op[1] - D6*ax[1], op[2] - D6*ax[2]];                    // centre du poignet
    const q1 = Math.hypot(w[0], w[1]) < 1e-6 ? prev[0]*DEG : Math.atan2(w[1], w[0]) + (cfg.shoulder < 0 ? Math.PI : 0);
    const r = Math.cos(q1)*w[0] + Math.sin(q1)*w[1], s = w[2] - D1;
    const D = (r*r + s*s - A2*A2 - A3*A3) / (2*A2*A3);
    if (D > 1 + COS_TOL) return { err: 'Trop loin : le poignet est hors de l’espace de travail (600 mm depuis l’épaule).' };
    if (D < -1 - COS_TOL) return { err: 'Trop près : le poignet est trop proche de l’épaule.' };
    const phi2 = -cfg.shoulder * cfg.elbow * acosB(D);
    const phi1 = Math.atan2(s, r) - Math.atan2(A3*Math.sin(phi2), A2 + A3*Math.cos(phi2));
    const q2 = Math.PI/2 - phi1, q3 = -phi2 - Math.PI/2;
    const M = M3.mul(M3.tr(M3.mul(M3.rz(q1), M3.ry(q2 + q3))), R), sb = Math.hypot(M[3], M[6]);
    let q4, q5, q6;
    // Outil dans l'axe de l'avant-bras : q4 garde sa valeur. Même sens (M[0] = 1) : q5 = 0. Sens opposé (M[0] = −1) : il faudrait q5 = 180°, hors butée, et solveIK refuse la posture.
    if (sb < 1e-5) { q4 = prev[3]*DEG; const a = Math.atan2(M[7], M[4]); if (M[0] > 0) { q5 = 0; q6 = a - q4; } else { q5 = Math.PI; q6 = q4 - a; } }
    else if (cfg.wrist > 0) { q5 = Math.atan2(sb, M[0]); q4 = Math.atan2(M[3], -M[6]); q6 = Math.atan2(M[1], M[2]); }
    else { q5 = -Math.atan2(sb, M[0]); q4 = Math.atan2(-M[3], M[6]); q6 = Math.atan2(-M[1], -M[2]); }
    return { q: [q1, q2, q3, q4, q5, q6].map(v => v/DEG) };
  },
  toolR(q, out) { const R = this.fk(q).R; if (!out) return R; for (let i = 0; i < 9; i++) out[i] = R[i]; return out; },   // exactement fk(q).R : Z outil = direction d'approche de la pince
  detectCfg(q) {
    const F = this.frames(q), q1 = q[0]*DEG, shoulder = Math.cos(q1)*F.wr[0] + Math.sin(q1)*F.wr[1] >= 0 ? 1 : -1;
    return { shoulder, elbow: wrap180(-q[2] - 90) * shoulder <= 0 ? 1 : -1, wrist: wrap180(q[4]) >= 0 ? 1 : -1 };
  },
  sing(q) {
    const out = [], F = this.frames(q);
    if (Math.abs(wrap180(q[4])) < 4) out.push('Singularité du poignet (q₅ ≈ 0) : les axes 4 et 6 sont alignés.');
    if (Math.abs(wrap180(-q[2] - 90)) < 4) out.push('Singularité du coude : bras complètement tendu.');
    if (Math.hypot(F.wr[0], F.wr[1]) < 40) out.push('Singularité de l’épaule : le poignet est sur l’axe 1.');
    return out;
  },
  lerpOp(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), ...rToABC(qToR(slerp(rToQ(abcToR(a[3], a[4], a[5])), rToQ(abcToR(b[3], b[4], b[5])), t)))]; },
};
// ---------------------------------------------------------------------
// Robot Delta à 3 bras rotatifs (Clavel, type ABB FlexPicker). La plateforme reste toujours parallèle à la base.
// Repère base : origine au centre du triangle des trois moteurs, Z vers le haut : la plateforme travaille donc à z < 0.
// Bras i = 1, 2, 3 aux azimuts 0°, 120°, 240° ; uᵢ = (cos αᵢ, sin αᵢ, 0).
//   moteur Bᵢ = Rb·uᵢ ; θᵢ depuis l'horizontale (0 : bras à plat vers l'extérieur, θ > 0 : le bras descend)
//   coude Eᵢ = (Rb + La·cos θᵢ)·uᵢ + (0, 0, −La·sin θᵢ) ; attache Pᵢ = P + Rp·uᵢ ; contrainte |Pᵢ − Eᵢ| = Lb.
// Source : Clavel (1988) ; R. L. Williams II, « The Delta Parallel Robot: Kinematics Solutions ».
// Les paramètres Rb, Rp, La, Lb et les butées sont lus dans l'objet à chaque appel : rien n'est figé ici.
// ---------------------------------------------------------------------
const DELTA_U = [0, 120, 240].map(a => [Math.cos(a * DEG), Math.sin(a * DEG)]);
const dv = {                                                          // petits outils vectoriels 3D
  sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  dot: (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
};
// Valeurs singulières d'une matrice 3×3 (rangée par lignes), par la méthode de Jacobi à un côté (Hestenes) :
// on fait tourner les colonnes deux à deux jusqu'à ce qu'elles soient orthogonales ; leurs normes sont les valeurs singulières.
// Plus précis que passer par les valeurs propres de MᵀM, qui élève le conditionnement au carré. Rend les valeurs triées par ordre décroissant.
function svdValues3(m) {
  const c = [[m[0], m[3], m[6]], [m[1], m[4], m[7]], [m[2], m[5], m[8]]];     // colonnes
  for (let sweep = 0; sweep < 30; sweep++) {
    let rot = false;
    for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
      const a = dv.dot(c[p], c[p]), b = dv.dot(c[q], c[q]), g = dv.dot(c[p], c[q]);
      if (Math.abs(g) <= 1e-15 * Math.sqrt(a * b) || g === 0) continue;
      rot = true;
      const z = (b - a) / (2 * g), t = Math.sign(z || 1) / (Math.abs(z) + Math.sqrt(1 + z*z)), cs = 1 / Math.sqrt(1 + t*t), sn = cs * t;
      for (let k = 0; k < 3; k++) { const x = c[p][k], y = c[q][k]; c[p][k] = cs*x - sn*y; c[q][k] = sn*x + cs*y; }
    }
    if (!rot) break;
  }
  return c.map(v => Math.sqrt(dv.dot(v, v))).sort((x, y) => y - x);
}
// ---------------------------------------------------------------------
// Delta : ce que la validation des paramètres doit connaître du site (tout en mm). Source UNIQUE : le décor (ENV.delta) et le modèle 3D (buildDelta)
// lisent ces nombres ici, donc ce que le calcul vérifie est exactement ce que la scène dessine.
// ---------------------------------------------------------------------
const DELTA_W = 76;                                                   // écartement des deux tiges d'un même avant-bras, constant
const DELTA_SITE = {
  tableZ: -1000, floorZ: -1300,                                        // dessus de la table de travail, sol de l'atelier
  ballR: 11, rodR: 5.5, platR: 14,                                     // rotule, tige, lobe de la plaque de la plateforme
  // Dimensions des pièces du robot (mm). buildDelta les lit ici : les volumes que la validation contrôle sont exactement ceux du modèle 3D.
  // Repère d'un bras : x = uᵢ (vers l'extérieur), y = tᵢ (axe du moteur), z = Z monde ; l'axe du moteur passe par le moteur Bᵢ = Rb·uᵢ.
  hub: { r: 32, h: 40, f: 4 },                                               // moyeu du bras : cylindre d'axe y, centré (y de −20 à 20)
  motor: { y0: 20, rg: 38, lg: 16, rm: 21, lm: 74, fR: 3, fB: 1, fA: 1, ailettes: false },   // réducteur RV (rayon rg, y de y0 à y0 + lg) puis servomoteur AC (rayon rm, longueur lm) : l'enveloppe des organes réels dessinés par buildDelta (glb_atelier), à arêtes adoucies fR, bague fB ; ailettes : seulement pour l'ancien moteur dessiné
  arm: { r0: 28, r1: 20, t: 30, bev: 7 },                              // longeron : plaque de t, rayon r0 au moyeu puis r1 au coude, arête adoucie de bev
  bar: { r: 9, len: DELTA_W + 4 },                                     // barre du coude (cylindre d'axe y, centré, longueur len)
  plate: { half: 6, barR: 7.5, hubR: 20, hubH: 10, hubZ: 6, bev: 4, hubF: 2 },          // plaque de la plateforme (épaisseur 2·half, lobes de rayon platR), barres d'attache (rayon barR), moyeu (rayon hubR, hauteur hubH à partir de hubZ)
  carter: { z0: 40, z1: 80, earT: 64, earR: 44, tab: [[-130, -35, 20], [-130, 35, 20], [-650, -35, 20], [-650, 35, 20]] },   // carter : plaque z0..z1 ; oreille au-dessus de chaque moteur (décalée de earT selon tᵢ) ; patte vers −X
  // Portique, boîtes [x0, x1, y0, y1, z0, z1] : deux montants à l'arrière, poutre haute, poutre basse (celle qui porte la patte du carter)
  boxes: [[-735, -665, -675, -605, -1300, 305], [-735, -665, 605, 675, -1300, 305], [-735, -665, -675, 675, 245, 305], [-735, -665, -675, 675, 40, 100]],
  // Marges exigées par DELTA.paramErrors (mm). margeCarter est NÉGATIVE parce que le robot d'ORIGINE lui-même s'enfonce de 1,8 mm dans le carter quand les bras sont à la butée
  // basse (θ = −40° : la tranche du longeron entre dans l'arrondi d'une oreille ; mesuré sur les triangles du maillage). C'est invisible (c'est caché dans le carter)
  // et le jeu d'origine doit rester valide : aucun réglage ne peut s'enfoncer de plus de 2 mm. Les autres marges sont de vraies distances libres.
  margeTable: 20, margePortique: 20, margeCarter: -2, travailMin: 100,
  // Les pièces mobiles entre elles (bras contre bras, tige contre moteur ou longeron ou plaque…) n'ont pas de marge ici : elles sont contrôlées à CHAQUE posture, exactement, par DELTA.poseContacts / poseErr (marge 0).
};
// Coupes du longeron du bras le long de tᵢ : [|y|, écart de rayon]. Les couches de l'arête adoucie de slab() (épaisseur 30, arête 7, 4 segments :
// y = 8 + 7·cos(kπ/8), rayon − 7 + 7·sin(kπ/8)) ; au milieu (|y| ≤ 8) le rayon est complet. ARM_Y_FIN : le milieu et les cinq couches (passe fine) ; ARM_Y : le milieu et trois couches (passe grossière).
const ARM_Y_FIN = [[0, 0], [8, 0], [10.679, -0.533], [12.95, -2.05], [14.467, -4.321], [15, -7]], ARM_Y = [[0, 0], [8, 0], [12.95, -2.05], [15, -7]];
// Oreilles du carter [cx, cy, r] pour un rayon de base Rb : au-dessus de chaque moteur, décalées de earT selon tᵢ = (−sin α, cos α)
const deltaEars = Rb => [0, 1, 2].map(i => { const u = DELTA_U[i]; return [Rb * u[0] - DELTA_SITE.carter.earT * u[1], Rb * u[1] + DELTA_SITE.carter.earT * u[0], DELTA_SITE.carter.earR]; });
// Distance d'un point à un polygone convexe orienté dans le sens trigonométrique (0 à l'intérieur). poly = [x0, y0, x1, y1, …] à plat :
// cette fonction tourne des centaines de milliers de fois (carrés comparés, une seule racine, pas d'allocation).
function polyDist(x, y, poly) {
  const n = poly.length; let dedans = true, d = Infinity;
  for (let i = 0; i < n; i += 2) {
    const ax = poly[i], ay = poly[i + 1], j = i + 2 < n ? i + 2 : 0, ex = poly[j] - ax, ey = poly[j + 1] - ay, px = x - ax, py = y - ay;
    if (ex * py - ey * px < 0) dedans = false;
    let s = (px * ex + py * ey) / (ex * ex + ey * ey); s = s < 0 ? 0 : s > 1 ? 1 : s;
    const dx = px - s * ex, dy = py - s * ey, q = dx * dx + dy * dy; if (q < d) d = q;
  }
  return dedans ? 0 : Math.sqrt(d);
}
// Les deux pièces du carter sont des enveloppes convexes de cercles : un polygone de centres élargi du rayon des cercles.
// Rend [{ poly (centres, à plat), r }] : les oreilles (triangle) puis la patte (rectangle).
function deltaCarterShapes(Rb) {
  const e = deltaEars(Rb), t = DELTA_SITE.carter.tab, xs = t.map(c => c[0]), ys = t.map(c => c[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return [{ poly: e.flatMap(c => [c[0], c[1]]), r: e[0][2] }, { poly: [x0, y0, x1, y0, x1, y1, x0, y1], r: t[0][2] }];
}
// Écart signé (mm, négatif = ça rentre dedans) entre une sphère (x, y, z, rr) et la plaque du carter
function deltaCarterGap(shapes, x, y, z, rr) {
  const C = DELTA_SITE.carter, c = Math.max(C.z0 - z, z - C.z1), c0 = c > 0 ? c : 0; let m = Infinity;
  for (let k = 0; k < shapes.length; k++) {
    const sh = shapes[k], a = polyDist(x, y, sh.poly) - sh.r, a0 = a > 0 ? a : 0, g = Math.sqrt(a0 * a0 + c0 * c0) + Math.min(Math.max(a, c), 0) - rr;
    if (g < m) m = g;
  }
  return m;
}
// Gèle un objet en profondeur (le résultat mémorisé de clearances ne doit pas pouvoir être modifié par l'appelant)
function deltaGele(o) { if (o && typeof o === 'object') { Object.values(o).forEach(deltaGele); Object.freeze(o); } return o; }
// Distance entre deux segments [a, b] et [c, d] (Ericson, « Real-Time Collision Detection », §5.1.9), sans allocation
function segSegDist(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = dx - cx, vy = dy - cy, vz = dz - cz, wx = ax - cx, wy = ay - cy, wz = az - cz;
  const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * wx + vy * wy + vz * wz, EPS = 1e-12;
  let s, t;
  if (a <= EPS && e <= EPS) { s = 0; t = 0; }
  else if (a <= EPS) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = ux * wx + uy * wy + uz * wz;
    if (e <= EPS) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = ux * vx + uy * vy + uz * vz, den = a * e - b * b;
      s = den > EPS ? clamp((b * f - c * e) / den, 0, 1) : 0; t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const px = wx + ux * s - vx * t, py = wy + uy * s - vy * t, pz = wz + uz * s - vz * t;
  return Math.sqrt(px * px + py * py + pz * pz);
}
// ---------------------------------------------------------------------
// MATRICE DES PAIRES de pièces du Delta (tâche 2.4b, deuxième relecture). Dix pièces ; pour chaque paire, deux colonnes : [dans un même bras, entre deux bras différents].
// « C:… » = paire contrôlée par la règle indiquée ; « X:… » = paire exclue, avec la raison.
//   règles : bras, volumes = deltaContacts, à chaque posture. Volumes : capsules (distance segment ↔ segment à formule fermée) pour les tiges, barres et rotules ; longeron et plaque en prismes à arêtes
//            adoucies comme buildDelta les dessine (distance signée à « intérieur ⊕ boule de rayon bev ») ; moteur, réducteur, bague, ailettes et moyeu en cylindres à arêtes adoucies ;
//            une tige contre un volume sans formule fermée : échantillons de la tige puis recherche ternaire. ;
//            carter, portique, table = DELTA.clearances.
// ---------------------------------------------------------------------
const DELTA_MATRICE = [
  ['longeron', 'longeron', 'X:une seule pièce par bras', 'C:bras'],
  ['longeron', 'barre', 'X:liées (la barre est dans le longeron, au coude)', 'C:bras'],
  ['longeron', 'tige', 'C:volumes (longeron plat contre la tige, sans exclusion : la tige part à 38 mm du plan du longeron, qui fait ±15)', 'C:bras'],
  ['longeron', 'plateforme', 'C:volumes', 'C:volumes'],
  ['longeron', 'moyeu', 'X:liaison (le moyeu est celui du longeron)', 'C:volumes'],
  ['longeron', 'reducteur', 'X:liaison + prouvé : longeron y ∈ [−15 ; 15], réducteur y ≥ 22 (jamais en contact)', 'C:volumes'],
  ['longeron', 'moteur', 'X:liaison + prouvé : longeron y ≤ 15, moteur y ≥ 41', 'C:volumes'],
  ['longeron', 'carter', 'C:carter', 'C:carter'],
  ['longeron', 'portique', 'C:portique', 'C:portique'],
  ['longeron', 'table', 'X:prouvé : le longeron reste au-dessus de z = −La − 28 ≥ −478, la table est à −1000', 'X:prouvé (idem)'],
  ['barre', 'barre', 'X:une seule barre par bras', 'C:bras'],
  ['barre', 'tige', 'C:volumes (la tige ne peut toucher que sa propre rotule : pas de contrôle à moins de 22 mm de son centre, rotule 11 + 2 × tige 5,5 ; au-delà, arbre et autre rotule contrôlés)', 'C:bras'],
  ['barre', 'plateforme', 'C:volumes', 'C:volumes'],
  ['barre', 'moyeu', 'C:volumes', 'C:volumes'],
  ['barre', 'reducteur', 'C:volumes', 'C:volumes'],
  ['barre', 'moteur', 'C:volumes', 'C:volumes'],
  ['barre', 'carter', 'C:carter', 'C:carter'],
  ['barre', 'portique', 'C:portique', 'C:portique'],
  ['barre', 'table', 'X:prouvé : la barre reste au-dessus de z = −La − 11', 'X:prouvé (idem)'],
  ['tige', 'tige', 'X:prouvé : les deux tiges d\'un avant-bras sont parallèles, à DELTA_W = 76 mm l\'une de l\'autre, rayon 5,5', 'C:bras'],
  ['tige', 'plateforme', 'C:volumes (la tige ne peut toucher que le lobe qui porte sa rotule : tant qu\'elle le touche, la plaque est privée de ce lobe et de la barre d\'attache de son bras ; ailleurs, plaque entière)', 'C:volumes'],
  ['tige', 'moyeu', 'C:volumes', 'C:volumes'],
  ['tige', 'reducteur', 'C:volumes', 'C:volumes'],
  ['tige', 'moteur', 'C:volumes', 'C:volumes'],
  ['tige', 'carter', 'C:carter', 'C:carter'],
  ['tige', 'portique', 'C:portique', 'C:portique'],
  ['tige', 'table', 'C:table (la tige finit à la rotule, qui est le point le plus bas)', 'C:table'],
  ['plateforme', 'plateforme', 'X:une seule plateforme', 'X:une seule plateforme'],
  ['plateforme', 'moyeu', 'C:volumes', 'C:volumes'],
  ['plateforme', 'reducteur', 'C:volumes', 'C:volumes'],
  ['plateforme', 'moteur', 'C:volumes', 'C:volumes'],
  ['plateforme', 'carter', 'X:prouvé : le MGD refuse z ≥ 0, le dessus de la plateforme est à z + 16 < 16, la plaque du carter commence à 40', 'X:prouvé (idem)'],
  ['plateforme', 'portique', 'C:portique (six rotules de lobe ; la plaque est dans leur enveloppe convexe, le portique dans le demi-espace x ≤ −665)', 'C:portique (idem)'],
  ['plateforme', 'table', 'C:table (la rotule est plus basse que la plaque : 11 contre 6)', 'C:table'],
  ['moyeu', 'moyeu', 'X:fixes', 'X:fixes'], ['moyeu', 'reducteur', 'X:fixes', 'X:fixes'], ['moyeu', 'moteur', 'X:fixes', 'X:fixes'],
  ['moyeu', 'carter', 'X:fixes', 'X:fixes'], ['moyeu', 'portique', 'X:fixes', 'X:fixes'], ['moyeu', 'table', 'X:fixes', 'X:fixes'],
  ['reducteur', 'reducteur', 'X:fixes', 'X:fixes'], ['reducteur', 'moteur', 'X:fixes', 'X:fixes'], ['reducteur', 'carter', 'X:fixes (le réducteur est vissé sous le carter)', 'X:fixes'],
  ['reducteur', 'portique', 'X:fixes', 'X:fixes'], ['reducteur', 'table', 'X:fixes', 'X:fixes'],
  ['moteur', 'moteur', 'X:fixes', 'X:fixes'], ['moteur', 'carter', 'X:fixes', 'X:fixes'], ['moteur', 'portique', 'X:fixes', 'X:fixes'], ['moteur', 'table', 'X:fixes', 'X:fixes'],
  ['carter', 'carter', 'X:fixes', 'X:fixes'], ['carter', 'portique', 'X:fixes (la patte du carter est vissée à la poutre basse)', 'X:fixes'], ['carter', 'table', 'X:fixes', 'X:fixes'],
  ['portique', 'portique', 'X:fixes', 'X:fixes'], ['portique', 'table', 'X:fixes', 'X:fixes'], ['table', 'table', 'X:fixes', 'X:fixes'],
];
// Contexte géométrique d'un jeu (Rb, Rp, La) pour deltaContacts : volumes des moteurs en cylindres d'axe y (rayon, y0, y1, nature), enveloppe convexe de la plaque de la plateforme
const DELTA_K = { longeron: 0, barre: 1, tige: 2, plateforme: 3, moyeu: 4, reducteur: 5, moteur: 6 };
function deltaPiecesCtx(p) {
  const S = DELTA_SITE, m = S.motor, hw = DELTA_W / 2, yc = m.y0 + m.lg;
  // Cylindres d'axe y du moteur d'un bras, tels que buildDelta les dessine (réducteur RV, puis servomoteur) : [rayon, y0, y1, nature, arrondi des arêtes]
  const cyls = [
    [S.hub.r, -S.hub.h / 2, S.hub.h / 2, 4, S.hub.f],                                                     // moyeu (arête adoucie de hub.f)
    [m.rg, m.y0, m.y0 + m.lg, 5, m.fR], [m.rg + 1.5, m.y0 + m.lg / 2 - 2.5, m.y0 + m.lg / 2 + 2.5, 5, m.fB],       // réducteur et sa bague
    [m.rm, yc - 1, yc - 1 + m.lm, 6, Math.min(6, m.rm * 0.3)]];                                          // moteur (arête adoucie de min(6, 0,3·rayon))
  if (m.ailettes !== false) for (let k = 0; k < 3; k++) cyls.push([m.rm + 2.5, yc + m.lm * (0.3 + k * 0.17) - 1.5, yc + m.lm * (0.3 + k * 0.17) + 1.5, 6, m.fA]);   // trois ailettes minces, une par une
  // six lobes dans l'ordre des tiges (bras i, côté −hw puis +hw : indice 2i + k)
  const raw = []; for (let i = 0; i < 3; i++) for (const sg of [-hw, hw]) raw.push([p.Rp * DELTA_U[i][0] - sg * DELTA_U[i][1], p.Rp * DELTA_U[i][1] + sg * DELTA_U[i][0]]);
  const hullDe = (liste) => {
    const pts = liste.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const q of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of pts.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1)).flatMap(v => v);
  };
  // enveloppe convexe des six centres de lobe ; et, pour chaque lobe k, celle des CINQ autres (la plaque privée de son lobe : sert à une tige près de sa propre rotule)
  const hull = hullDe(raw), sans = raw.map((_, k) => hullDe(raw.filter((__, j) => j !== k)));
  return { cyls, hull, sans, raw, centres: raw, rp: p.Rp, bound: Math.hypot(p.Rp, hw) + S.platR + 5 };
}
// Écart signé au moteur du bras j (cylindres à arêtes adoucies) : renvoie la distance et range la nature (4 moyeu, 5 réducteur, 6 moteur) dans deltaVolGap.k
function deltaVolGap(ctx, p, j, x, y, z) {
  const u = DELTA_U[j], dx = x - p.Rb * u[0], dy = y - p.Rb * u[1], xl = dx * u[0] + dy * u[1], yl = -dx * u[1] + dy * u[0], rad = Math.sqrt(xl * xl + z * z);
  let best = Infinity;
  for (const c of ctx.cyls) {
    const f = c[4], dr = rad - (c[0] - f), da = Math.max(c[1] + f - yl, yl - (c[2] - f)), a = dr > 0 ? dr : 0, b = da > 0 ? da : 0, d = Math.sqrt(a * a + b * b) + Math.min(Math.max(dr, da), 0) - f;
    if (d < best) { best = d; deltaVolGap.k = c[3]; }
  }
  return best;
}
// Prisme à arêtes adoucies : demi-épaisseur half, bord de rayon bev ; a = distance planaire (déjà moins le rayon intérieur), dz = |z − z0|. Distance signée exacte à « intérieur ⊕ boule de rayon bev »
function deltaPrisme(a, dz, half, bev) {
  const c = dz - (half - bev), a0 = a > 0 ? a : 0, c0 = c > 0 ? c : 0;
  return Math.sqrt(a0 * a0 + c0 * c0) + Math.min(Math.max(a, c), 0) - bev;
}
// Écart signé au lobe k de la plaque (disque de rayon platR, épaisseur 2·half, arête bev) : les tiges n'ont le droit de toucher QUE le lobe qui porte leur rotule
function deltaLobeGap(ctx, P, k, x, y, z) {
  const S = DELTA_SITE, pl = S.plate, c = ctx.raw[k], dx = x - P[0] - c[0], dy = y - P[1] - c[1];
  return deltaPrisme(Math.sqrt(dx * dx + dy * dy) - (S.platR - pl.bev), Math.abs(z - P[2]), pl.half, pl.bev);
}
// Écart signé à la plaque de la plateforme en P, comme buildDelta la dessine : prisme de 12 mm d'épaisseur (arête adoucie de 4 mm) sur l'enveloppe convexe des six lobes, plus les trois barres
// d'attache (cylindres de rayon 7,5 qui dépassent de 1,5 mm) et le moyeu de la plaque. own ≥ 0 : la plaque privée du lobe own (enveloppe des cinq autres) et de la barre de son bras.
function deltaPlateGap(ctx, P, x, y, z, own = -1) {
  const S = DELTA_SITE, pl = S.plate, poly = own < 0 ? ctx.hull : ctx.sans[own];
  let d = deltaPrisme(polyDist(x - P[0], y - P[1], poly) - (S.platR - pl.bev), Math.abs(z - P[2]), pl.half, pl.bev);
  for (let i = 0; i < 3; i++) {
    if (own >= 0 && i === (own >> 1)) continue;                                // barre d'attache du bras qui porte la tige : elle tient la rotule, comme le lobe
    const u = DELTA_U[i], hl = S.bar.len / 2, cx = P[0] + ctx.rp * u[0], cy = P[1] + ctx.rp * u[1], e = deltaPtSeg(x, y, z, cx + hl * u[1], cy - hl * u[0], P[2], cx - hl * u[1], cy + hl * u[0], P[2]) - pl.barR; if (e < d) d = e;
  }
  const f = pl.hubF, dr = Math.sqrt((x - P[0]) * (x - P[0]) + (y - P[1]) * (y - P[1])) - (pl.hubR - f), da = Math.abs(z - (P[2] + pl.hubZ + pl.hubH / 2)) - (pl.hubH / 2 - f), r0 = dr > 0 ? dr : 0, b0 = da > 0 ? da : 0;
  const h = Math.sqrt(r0 * r0 + b0 * b0) + Math.min(Math.max(dr, da), 0) - f;
  return h < d ? h : d;
}
// Écart signé au longeron du bras i, comme slab(…, 30, …, 7) le dessine : plaque de 30 mm dont les arêtes sont adoucies de 7 mm = (fuseau de rayon r0 − 7 à r1 − 7, épaisseur 16) ⊕ boule de rayon 7
function deltaSlabGap(p, i, th, x, y, z) {
  const S = DELTA_SITE, u = DELTA_U[i], dx = x - p.Rb * u[0], dy = y - p.Rb * u[1], xr = dx * u[0] + dy * u[1], yl = -dx * u[1] + dy * u[0], c = Math.cos(th), s = Math.sin(th), bev = S.arm.bev;
  const xl = xr * c - z * s, zl = xr * s + z * c, rho = xl < 0 ? 0 : xl > p.La ? p.La : xl;
  return deltaPrisme(Math.hypot(xl - rho, zl) - (S.arm.r0 - (S.arm.r0 - S.arm.r1) * rho / p.La - bev), Math.abs(yl), S.arm.t / 2, bev);
}
// Distance d'un point à un segment, moins deux rayons
function deltaPtSeg(x, y, z, ax, ay, az, bx, by, bz) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, l2 = ux * ux + uy * uy + uz * uz;
  let s = l2 > 0 ? ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / l2 : 0; s = s < 0 ? 0 : s > 1 ? 1 : s;
  const px = ax + ux * s - x, py = ay + uy * s - y, pz = az + uz * s - z; return Math.sqrt(px * px + py * py + pz * pz);
}
// ---------------------------------------------------------------------
// CONTRÔLE EXACT D'UNE POSTURE : à q donné, y a-t-il deux pièces du Delta qui se traversent ?
// C'est un calcul de distances à q donné, pas un échantillonnage de l'espace des angles : capsules contre capsules (formule d'Ericson), longeron (deltaSlabGap) et plaque (deltaPlateGap) en prismes à arêtes adoucies,
// cylindres des moteurs à arêtes adoucies (deltaVolGap), et, quand une distance n'a pas de formule fermée (tige contre cylindre ou plaque), un échantillonnage de la TIGE tous les 10 mm
// suivi d'un affinage par recherche ternaire autour du minimum (erreur de l'ordre de 0,01 mm). Marge 0 : une pénétration réelle est refusée, un contact tangent ne l'est pas.
// Paires : voir DELTA_MATRICE. Ne sont pas faites ici (elles le sont une fois pour tout le jeu, par DELTA.clearances) : carter (tolérance −2 mm), portique, table.
// ---------------------------------------------------------------------
// Pièces d'un bras à la posture q, en segments [x1, y1, z1, x2, y2, z2, rayon, nature] (nature : voir DELTA_K) :
// longeron en deux tronçons de rayon 28 puis 24 (enveloppe conservative du fuseau, affinée par deltaSlabGap), arbre de la barre de coude (rayon 9), deux rotules de coude (rayon 11),
// deux tiges (rayon 5,5). La plaque de la plateforme n'est PAS une capsule : c'est un volume exact (deltaPlateGap).
function deltaParts(p, q, P) {
  const S = DELTA_SITE, hw = DELTA_W / 2, arms = [];
  for (let i = 0; i < 3; i++) {
    const u = DELTA_U[i], tx = -u[1], ty = u[0], th = q[i] * DEG, c = Math.cos(th), s = Math.sin(th), rr = p.Rb + p.La * c, ez = -p.La * s;
    const bx = p.Rb * u[0], by = p.Rb * u[1], ex = rr * u[0], ey = rr * u[1], A = { i, u, tx, ty, th, c, s, ex, ey, ez, bx, by, el: [], rods: [], shaft: null, balls: [] };
    for (let k = 0; k < 2; k++) A.el.push([bx + (ex - bx) * k / 2, by + (ey - by) * k / 2, ez * k / 2, bx + (ex - bx) * (k + 1) / 2, by + (ey - by) * (k + 1) / 2, ez * (k + 1) / 2, S.arm.r0 - (S.arm.r0 - S.arm.r1) * k / 2, 0]);
    A.shaft = [ex - hw * tx, ey - hw * ty, ez, ex + hw * tx, ey + hw * ty, ez, S.bar.r, 1]; A.el.push(A.shaft);
    for (const sg of [-hw, hw]) {
      const ax = ex + sg * tx, ay = ey + sg * ty, cx = P[0] + p.Rp * u[0] + sg * tx, cy = P[1] + p.Rp * u[1] + sg * ty, ball = [ax, ay, ez, ax, ay, ez, S.ballR, 1], rod = [ax, ay, ez, cx, cy, P[2], S.rodR, 2];
      A.balls.push(ball); A.rods.push(rod); A.el.push(ball, rod);
    }
    arms.push(A);
  }
  return arms;
}
// Plus petit écart signé (distance au volume − r) le long d'un segment [a, c] (point → volume par f(x, y, z)) : échantillons tous les 10 mm puis recherche ternaire autour du meilleur
function deltaMinAlong(ax, ay, az, cx, cy, cz, f, r) {
  const L = Math.hypot(cx - ax, cy - ay, cz - az), n = Math.max(1, Math.ceil(L / 10)), at = (t) => f(ax + (cx - ax) * t, ay + (cy - ay) * t, az + (cz - az) * t) - r;
  let bm = 0, bv = Infinity;
  for (let m = 0; m <= n; m++) { const v = at(m / n); if (v < bv) { bv = v; bm = m; } }
  if (bv > 5.5) return bv;                          // les distances varient d'au plus 1 mm par mm : entre deux échantillons à 10 mm le minimum ne peut descendre de plus de 5 mm, donc sous 0 si bv ≤ 5
  let lo = Math.max(0, (bm - 1) / n), hi = Math.min(1, (bm + 1) / n);
  for (let k = 0; k < 14; k++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (at(m1) < at(m2)) hi = m2; else lo = m1; }
  return Math.min(bv, at((lo + hi) / 2));
}
// Partie du segment [a, c] qui est dans la sphère (centre o, rayon R), en fractions [t0, t1] de a vers c ; null si le segment ne l'atteint pas
function deltaSpan(ax, ay, az, cx, cy, cz, ox, oy, oz, R) {
  const dx = cx - ax, dy = cy - ay, dz = cz - az, fx = ax - ox, fy = ay - oy, fz = az - oz, a = dx * dx + dy * dy + dz * dz, b = 2 * (fx * dx + fy * dy + fz * dz), c = fx * fx + fy * fy + fz * fz - R * R, disc = b * b - 4 * a * c;
  if (disc < 0 || a === 0) return null;
  const r = Math.sqrt(disc), t0 = Math.max(0, (-b - r) / (2 * a)), t1 = Math.min(1, (-b + r) / (2 * a)); return t0 <= t1 ? [t0, t1] : null;
}
// Contacts à la posture q (P = plateforme) : liste de { a: [nature, bras], b: [nature, bras], profondeur (mm, > 0) } ; stop = vrai : s'arrête au premier trouvé. Vide = posture saine.
function deltaContacts(p, q, P, ctx, stop) {
  const S = DELTA_SITE, hw = DELTA_W / 2, out = [], arms = deltaParts(p, q, P);
  const add = (ka, ia, kb, ib, pen) => { if (pen > 0) out.push({ a: [ka, ia], b: [kb, ib], profondeur: pen }); };
  const slabPen = (A, e, r) => { const f = (x, y, z) => deltaSlabGap(p, A.i, A.th, x, y, z); return -deltaMinAlong(e[0], e[1], e[2], e[3], e[4], e[5], f, r); };       // pénétration d'un segment (rayon r) dans le longeron plat du bras A
  // 1. bras contre bras (capsules : distance segment ↔ segment ; le longeron, d'abord deux capsules conservatives, est affiné par son vrai volume à arêtes adoucies)
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) for (const a of arms[i].el) for (const b of arms[j].el) {
    const m = a[6] + b[6];
    if (Math.min(a[0], a[3]) - m > Math.max(b[0], b[3]) || Math.min(b[0], b[3]) - m > Math.max(a[0], a[3]) || Math.min(a[1], a[4]) - m > Math.max(b[1], b[4]) || Math.min(b[1], b[4]) - m > Math.max(a[1], a[4]) || Math.min(a[2], a[5]) - m > Math.max(b[2], b[5]) || Math.min(b[2], b[5]) - m > Math.max(a[2], a[5])) continue;
    let pen = m - segSegDist(a[0], a[1], a[2], a[3], a[4], a[5], b[0], b[1], b[2], b[3], b[4], b[5]);
    if (pen <= 0) continue;
    if (a[7] === 0) pen = slabPen(arms[i], b, b[6]); else if (b[7] === 0) pen = slabPen(arms[j], a, a[6]);
    add(a[7], i, b[7], j, pen);
    if (stop && out.length) return out;
  }
  // 2. dans un même bras : tige contre son longeron (volume à arêtes adoucies, sans exclusion) et contre sa barre (arbre et rotules ; seule sa propre rotule est exclue, voir plus bas)
  for (const A of arms) for (const rod of A.rods) {
    for (const tr of A.el) if (tr[7] === 0) {
      const m = tr[6] + rod[6]; if (segSegDist(tr[0], tr[1], tr[2], tr[3], tr[4], tr[5], rod[0], rod[1], rod[2], rod[3], rod[4], rod[5]) < m) add(2, A.i, 0, A.i, slabPen(A, rod, rod[6]));
    }
    // tige contre la barre de son bras (arbre de rayon 9 et deux rotules de rayon 11) : la tige sort de SA rotule, elle ne peut toucher que celle-ci : on ne regarde pas les échantillons de l'axe à moins de rotule 11 + 2 × rayon de tige 5,5 = 22 mm du centre de la rotule (l'échantillon est une sphère de 5,5 qui représente 5,5 mm de tige de chaque côté) ;
    // la rotule de l'autre bout et l'arbre, au-delà, sont contrôlés.
    { const own = A.balls[A.rods.indexOf(rod)], sh = A.shaft, rb = S.ballR + 2 * S.rodR, sp = deltaSpan(rod[0], rod[1], rod[2], rod[3], rod[4], rod[5], A.ex, A.ey, A.ez, hw + rb + 5);
      if (sp) add(2, A.i, 1, A.i, -deltaMinAlong(rod[0] + (rod[3] - rod[0]) * sp[0], rod[1] + (rod[4] - rod[1]) * sp[0], rod[2] + (rod[5] - rod[2]) * sp[0], rod[0] + (rod[3] - rod[0]) * sp[1], rod[1] + (rod[4] - rod[1]) * sp[1], rod[2] + (rod[5] - rod[2]) * sp[1],
        (x, y, z) => Math.hypot(x - own[0], y - own[1], z - own[2]) < rb ? 1e9 : Math.min(deltaPtSeg(x, y, z, sh[0], sh[1], sh[2], sh[3], sh[4], sh[5]) - S.bar.r, Math.hypot(x - A.balls[0][0], y - A.balls[0][1], z - A.balls[0][2]) - S.ballR, Math.hypot(x - A.balls[1][0], y - A.balls[1][1], z - A.balls[1][2]) - S.ballR), S.rodR)); }
  }
  if (stop && out.length) return out;
  // 3. contre les volumes : moteurs (cylindres) de chacun des trois bras, plaque de la plateforme
  for (const A of arms) {
    // longeron contre moteurs des autres bras ; barre de coude contre tous les moteurs
    for (let m = 0; m <= Math.ceil(p.La / 20); m++) { const rho = p.La * m / Math.ceil(p.La / 20), x = A.bx + rho * A.c * A.u[0], y = A.by + rho * A.c * A.u[1], z = -rho * A.s;
      for (let j = 0; j < 3; j++) if (j !== A.i && Math.abs(x - arms[j].bx) < 120 && Math.abs(y - arms[j].by) < 120 && Math.abs(z) < 120) { const d = deltaVolGap(ctx, p, j, x, y, z) - (S.arm.r0 - (S.arm.r0 - S.arm.r1) * rho / p.La); add(0, A.i, deltaVolGap.k, j, -d); } }
    for (let m = -2; m <= 2; m++) { const f = m / 2 * hw, x = A.ex + f * A.tx, y = A.ey + f * A.ty, r = Math.abs(m) === 2 ? S.ballR : S.bar.r;
      for (let j = 0; j < 3; j++) { const B = arms[j]; if (Math.abs(x - B.bx) > 110 || Math.abs(y - B.by) > 110 || Math.abs(A.ez) > 110) continue; const d = deltaVolGap(ctx, p, j, x, y, A.ez) - r; add(1, A.i, deltaVolGap.k, j, -d); }
      if (Math.abs(x - P[0]) < ctx.bound + 25 && Math.abs(y - P[1]) < ctx.bound + 25 && Math.abs(A.ez - P[2]) < 40) add(1, A.i, 3, 0, -(deltaPlateGap(ctx, P, x, y, A.ez) - r)); }
    for (let m = 0; m <= Math.ceil(p.La / 30); m++) { const rho = p.La * m / Math.ceil(p.La / 30), x = A.bx + rho * A.c * A.u[0], y = A.by + rho * A.c * A.u[1], z = -rho * A.s; if (Math.abs(x - P[0]) < ctx.bound + 40 && Math.abs(y - P[1]) < ctx.bound + 40 && Math.abs(z - P[2]) < 60) add(0, A.i, 3, 0, -(deltaPlateGap(ctx, P, x, y, z) - (S.arm.r0 - (S.arm.r0 - S.arm.r1) * rho / p.La))); }
    // tiges : contre chaque moteur (bornée par une sphère englobante de rayon 80 autour du centre du moteur) et contre la plaque, sauf les 25 derniers mm (leur propre lobe : rayon 14 + rotule 11)
    for (const rod of A.rods) {
      for (let j = 0; j < 3; j++) { const B = arms[j], sp = deltaSpan(rod[0], rod[1], rod[2], rod[3], rod[4], rod[5], B.bx + B.tx * 38, B.by + B.ty * 38, 0, 80 + S.rodR + 1); if (!sp) continue;
        const d = deltaMinAlong(rod[0] + (rod[3] - rod[0]) * sp[0], rod[1] + (rod[4] - rod[1]) * sp[0], rod[2] + (rod[5] - rod[2]) * sp[0], rod[0] + (rod[3] - rod[0]) * sp[1], rod[1] + (rod[4] - rod[1]) * sp[1], rod[2] + (rod[5] - rod[2]) * sp[1], (x, y, z) => deltaVolGap(ctx, p, j, x, y, z), S.rodR); add(2, A.i, deltaVolGap.k, j, -d); }
      // tige contre la plaque : toute la tige, mais tant qu'elle touche encore son propre lobe (celui de sa rotule, seul volume qu'elle a le droit de toucher, avec la barre d'attache qui le traverse et dépasse de 1,5 mm : d'où le seuil 2 × rayon de tige + 1,5 = 12,5 mm du lobe, la sphère d'échantillon représentant 5,5 mm de tige de chaque côté), la plaque est « privée de ce lobe »
      // (enveloppe convexe des cinq autres lobes, sans la barre d'attache de ce bras) ; au-delà, la plaque entière. Pas de longueur d'exclusion en millimètres.
      const lobe = 2 * A.i + A.rods.indexOf(rod), ex = rod[3], ey = rod[4], ez = rod[5], sp = deltaSpan(rod[0], rod[1], rod[2], ex, ey, ez, P[0], P[1], P[2], ctx.bound + 25);
      if (sp) { const dz = ez - rod[2]; if (Math.abs(dz) < 1e-9) { if (Math.abs(rod[2] - P[2]) > 30) sp[1] = -1; } else { const za = (P[2] - 30 - rod[2]) / dz, zb = (P[2] + 30 - rod[2]) / dz; sp[0] = Math.max(sp[0], Math.min(za, zb)); sp[1] = Math.min(sp[1], Math.max(za, zb)); } }
      if (sp && sp[0] <= sp[1]) add(2, A.i, 3, 0, -deltaMinAlong(rod[0] + (ex - rod[0]) * sp[0], rod[1] + (ey - rod[1]) * sp[0], rod[2] + (ez - rod[2]) * sp[0], rod[0] + (ex - rod[0]) * sp[1], rod[1] + (ey - rod[1]) * sp[1], rod[2] + (ez - rod[2]) * sp[1],
        (x, y, z) => deltaPlateGap(ctx, P, x, y, z, deltaLobeGap(ctx, P, lobe, x, y, z) < 2 * S.rodR + (S.plate.barR - S.plate.half) ? lobe : -1), S.rodR));
    }
    if (stop && out.length) return out;
  }
  // plaque (sondes : centres des lobes, centre du moyeu) contre les moteurs, les longerons et les barres de tous les bras
  // sondes de la plaque (épaisseur 12) : par lobe, le centre et six points d'un anneau de rayon 8, chacun de rayon 6 ; au centre, une sphère de rayon 11 pour le moyeu
  const sondes = []; for (const v of ctx.centres) { sondes.push([P[0] + v[0], P[1] + v[1], P[2], S.plate.half]); for (let a = 0; a < 6; a++) sondes.push([P[0] + v[0] + 8 * Math.cos(a * Math.PI / 3), P[1] + v[1] + 8 * Math.sin(a * Math.PI / 3), P[2], S.plate.half]); }
  sondes.push([P[0], P[1], P[2] + S.plate.hubZ + S.plate.hubH / 2, S.plate.hubH / 2 + 6]);
  for (const sd of sondes) {
    for (let j = 0; j < 3; j++) { const d = deltaVolGap(ctx, p, j, sd[0], sd[1], sd[2]) - sd[3]; add(3, 0, deltaVolGap.k, j, -d); }
    for (const A of arms) {
      add(3, 0, 0, A.i, -(deltaSlabGap(p, A.i, A.th, sd[0], sd[1], sd[2]) - sd[3]));
      const sh = A.shaft; add(3, 0, 1, A.i, Math.max(S.bar.r + sd[3] - deltaPtSeg(sd[0], sd[1], sd[2], sh[0], sh[1], sh[2], sh[3], sh[4], sh[5]), ...A.balls.map(b => S.ballR + sd[3] - Math.hypot(sd[0] - b[0], sd[1] - b[1], sd[2] - b[2]))));
    }
  }
  return out;
}
// Maximum local d'obj(P) (P = position de la plateforme) quand les trois angles varient dans [qMin, qMax], par recherche par motifs : à partir de la posture q0, on essaie les
// 26 directions (±1 ou 0 sur chaque angle) au pas st, on garde toute amélioration, et on divise le pas par deux quand plus rien ne s'améliore (de (qMax − qMin)/8 jusqu'à 0,02°).
// Sert à trouver les extrémités de l'espace de travail, qui sont des postures de bord (avant-bras presque tendus) que la grille ne tombe pas exactement dessus. r = robot (fk).
const DELTA_DIRS = (() => { const d = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (a || b || c) d.push([a, b, c]); return d; })();
function deltaClimb(r, qMin, qMax, q0, obj) { return deltaClimbQ(r, qMin, qMax, q0, (q, P) => obj(P)); }
// Même recherche pour une fonction de la posture entière : fq(q, P) est maximisée (utile quand l'objectif dépend des angles, pas seulement de la position de la plateforme)
function deltaClimbQ(r, qMin, qMax, q0, fq, pasMin = 0.02, sortie = null) {
  const F0 = r.fk(q0); if (F0.err) return -Infinity;
  let q = q0.slice(), f = fq(q, F0.op), st = (qMax - qMin) / 8;
  while (st > pasMin) {
    let mieux = false;
    for (const d of DELTA_DIRS) {
      const n = [Math.min(qMax, Math.max(qMin, q[0] + d[0] * st)), Math.min(qMax, Math.max(qMin, q[1] + d[1] * st)), Math.min(qMax, Math.max(qMin, q[2] + d[2] * st))], F = r.fk(n);
      if (F.err) continue;
      const g = fq(n, F.op); if (g > f + 1e-9) { f = g; q = n; mieux = true; }
    }
    if (!mieux) st /= 2;
  }
  if (sortie) sortie.q = q;
  return f;
}
// Garde, dans best (trié, au plus 3 éléments), les meilleures postures de départ pour l'objectif obj
function deltaTop3(best, q, P, obj, k = 3) {
  const v = obj(P); if (best.length === k && v <= best[k - 1].v) return;
  best.push({ v, q }); best.sort((a, b) => b.v - a.v); if (best.length > k) best.pop();
}
// Écart signé entre une sphère et la plus proche des boîtes du portique
function deltaBoxGap(x, y, z, rr) {
  let m = Infinity;
  for (const b of DELTA_SITE.boxes) {
    const qx = Math.max(b[0] - x, x - b[1]), qy = Math.max(b[2] - y, y - b[3]), qz = Math.max(b[4] - z, z - b[5]);
    const x0 = Math.max(qx, 0), y0 = Math.max(qy, 0), z0 = Math.max(qz, 0); m = Math.min(m, Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0) + Math.min(Math.max(qx, qy, qz), 0) - rr);
  }
  return m;
}
const DELTA = {
  id: 'delta', name: 'Delta', Rb: 200, Rp: 50, La: 300, Lb: 650,
  // Seuils de singularité (voir sing) : série en degrés, parallèle sans dimension.
  singSerieDeg: 5, singParaMin: 0.1,
  joints: [1, 2, 3].map(i => ({ label: 'θ' + i, unit: '°', min: -40, max: 95, step: 0.5, R: true })),
  ops: [{ label: 'X', unit: 'mm', min: -540, max: 580, step: 1 }, { label: 'Y', unit: 'mm', min: -550, max: 550, step: 1 },        // = opsBox(origin) : même règle pour tous les jeux
        { label: 'Z', unit: 'mm', min: -950, max: -240, step: 1 }],
  cfgDefs: [],                                                        // une seule configuration : coudes vers l'extérieur
  get cutMin() { return this.ops[2].min; }, get cutMax() { return this.ops[2].max; },   // plage du plan de coupe de l’espace de travail : celle du curseur Z (elle suit les paramètres)
  // Caméra : cadrée sur le ROBOT (du haut du repère base à la plateforme la plus basse, avec le quadrillage dessous), entre la barre d'outils et le bas de la scène ; le haut du bâti peut sortir du cadre
  q0: [30, 30, 30], chartX: [0, 1, 2], view: { pos: [2000, -2000, 560], target: [0, 0, -190], dessus: { pos: [-200, -5, 3300], target: [-200, 0, 0] } },
  // Centres des trois sphères Cᵢ = Eᵢ − Rp·uᵢ (rayon Lb) : la plateforme P est à Lb de chacun. Cᵢ = ((Rb − Rp) + La·cos θᵢ)·uᵢ + (0, 0, −La·sin θᵢ).
  centres(q) {
    const d = this.Rb - this.Rp;
    return [0, 1, 2].map(i => { const t = q[i] * DEG, r = d + this.La * Math.cos(t); return [r * DELTA_U[i][0], r * DELTA_U[i][1], -this.La * Math.sin(t)]; });
  },
  // MGD : intersection de trois sphères de même rayon Lb, centrées en C1, C2, C3.
  // Avec a = C2 − C1, b = C3 − C1, n = a × b : le point équidistant des trois centres dans leur plan est le centre du cercle circonscrit
  // Q = C1 + ((|a|²·b − |b|²·a) × n) / (2·|n|²), de rayon ρ = |Q − C1|. Les deux solutions sont P = Q ± h·n/|n| avec h² = Lb² − ρ².
  // On garde celle sous la base (z le plus bas). Pas de division par une quantité qui s'annule pour θ1 = θ2 = θ3
  // (alors n ≠ 0 : les trois centres forment un triangle équilatéral horizontal). Cas dégénérés : voir les messages.
  // Le MGD accepte exactement les postures que le MGI sait produire : plateforme sous les moteurs (z < 0) et coudes vers l'extérieur.
  // Coude dehors ⇔ bᵢ > 0 (voir jacobians), avec bᵢ/La = −(wᵢ·uᵢ)·sin θᵢ − wᵢz·cos θᵢ et wᵢ = P − Cᵢ : bᵢ s'annule quand le bras et son avant-bras
  // sont alignés (singularité série) et change de signe quand le coude passe à l'intérieur. Sans ce contrôle, une posture « coude rentré »
  // serait acceptée ici alors que le MGI rend l'autre solution : l'aller-retour q → X → q échouerait dès qu'on élargit les butées ou raccourcit Lb.
  // fk et fkSteps sont le même calcul : fk n'en garde que le résultat, fkSteps rend aussi toutes les étapes (pour « Le calcul » et pour les tests),
  // afin qu'il n'existe pas de deuxième version des formules à garder d'accord avec la première.
  fk(q) { const S = this.fkSteps(q); return S.err ? { err: S.err } : { op: S.P.slice(), tip: S.P.slice() }; },
  // Étapes du MGD. Rend { C, a, b, n, a2, b2, n2 } toujours ; puis, tant que le calcul va jusque-là :
  //   m, Q = C1 + m (centre du cercle circonscrit), rho = |m|, h2 = Lb² − ρ², nn = |n|, hAbs = √h2, nhat = n/|n| orienté vers le haut (z > 0),
  //   h (réel signé : P = Q + h·n, c'est-à-dire P = Q − hAbs·nhat), P ;
  // et, en cas de refus, err (le message) et etape ('degenere' | 'impossible' | 'plan-vertical' | 'dessus' | 'coude') ; bras = numéro (1 à 3) du coude rentré.
  fkSteps(q) {
    const C = this.centres(q), a = dv.sub(C[1], C[0]), b = dv.sub(C[2], C[0]), n = dv.cross(a, b), n2 = dv.dot(n, n);
    const a2 = dv.dot(a, a), b2 = dv.dot(b, b), S = { C, a, b, n, a2, b2, n2 };
    if (!(a2 > 1e-9 && b2 > 1e-9 && n2 > 1e-12 * a2 * b2)) { S.etape = 'degenere'; S.err = 'Posture dégénérée : les trois centres des sphères sont confondus ou alignés, la plateforme n’est pas déterminée.'; return S; }
    const k = dv.cross([a2*b[0] - b2*a[0], a2*b[1] - b2*a[1], a2*b[2] - b2*a[2]], n), s = 1 / (2 * n2), m = [k[0]*s, k[1]*s, k[2]*s];
    const mm = dv.dot(m, m), h2 = this.Lb * this.Lb - mm;
    S.m = m; S.Q = [C[0][0] + m[0], C[0][1] + m[1], C[0][2] + m[2]]; S.rho = Math.sqrt(mm); S.h2 = h2;
    if (h2 < 0) { S.etape = 'impossible'; S.err = `Posture impossible : avec ces trois angles, les avant-bras (${this.Lb} mm) ne peuvent pas se rejoindre, ils sont trop écartés.`; return S; }
    const nn = Math.sqrt(n2); S.nn = nn;
    if (Math.abs(n[2]) < 1e-9 * nn) { S.etape = 'plan-vertical'; S.err = 'Posture dégénérée : le plan des trois coudes est vertical, impossible de choisir la solution sous la base.'; return S; }
    const up = n[2] > 0 ? 1 : -1, h = Math.sqrt(h2) * (n[2] > 0 ? -1 : 1) / nn;           // vers le bas : la solution physique, sous la base
    S.hAbs = Math.sqrt(h2); S.nhat = [up * n[0] / nn, up * n[1] / nn, up * n[2] / nn]; S.h = h;
    const x = C[0][0] + m[0] + h*n[0], y = C[0][1] + m[1] + h*n[1], z = C[0][2] + m[2] + h*n[2];
    S.P = [x, y, z];
    if (z >= 0) { S.etape = 'dessus'; S.err = 'Posture impossible : la plateforme passerait au-dessus de la base (z ≥ 0), alors qu’elle travaille sous les moteurs.'; return S; }
    for (let i = 0; i < 3; i++) {
      const t = q[i] * DEG, wr = (x - C[i][0]) * DELTA_U[i][0] + (y - C[i][1]) * DELTA_U[i][1], wz = z - C[i][2];
      if (-Math.sin(t) * wr - Math.cos(t) * wz < -1e-9 * this.Lb) { S.etape = 'coude'; S.bras = i + 1; S.err = `Posture impossible : le coude du bras ${i + 1} est rentré vers l’intérieur (le bras a dépassé l’alignement avec son avant-bras). Le Delta travaille toujours coudes vers l’extérieur.`; return S; }
    }
    return S;
  },
  // MGI en forme fermée, une équation par bras, indépendante des deux autres. On se place dans le plan vertical du bras i :
  // ρ = P·uᵢ (radial), τ = P·(−sin αᵢ, cos αᵢ) (tangentiel), z. Avec e = ρ + Rp − Rb (écart radial entre l'attache et le moteur),
  // la contrainte (e − La·cos θ)² + τ² + (z + La·sin θ)² = Lb² devient  a·cos θ + b·sin θ = c  avec
  //   a = −2·La·e,   b = 2·La·z,   c = Lb² − La² − (e² + τ² + z²).
  // Posant R = √(a² + b²) et φ = atan2(b, a) : cos(θ − φ) = c / R, soit θ = φ ± acos(c / R) (deux solutions : coude dehors / coude dedans).
  // On retient θ = φ + acos(c / R), le coude vers l'extérieur : c'est le côté du segment moteur→attache où sin(θ − φ) > 0, c'est-à-dire
  // le côté « loin de l'axe » quand l'attache est sous le moteur ; l'autre solution replie le bras sous la base.
  // |c| > R : pas de solution. c < −R : bras et avant-bras tendus (trop loin) ; c > R : repliés l'un sur l'autre (trop près).
  // ikRaw et ikSteps sont le même calcul (voir fk). ikSteps(op) rend { bras, q } avec, pour chaque bras calculé :
  //   { i (0 à 2), alpha (°), e, tau, a, b, c, R, ratio = c/R, phi (rad), arccos (rad), theta (°) } ;
  // le calcul s'arrête au premier bras sans solution : ce bras est le dernier de la liste (son arccos et son theta valent NaN, son phi existe toujours) et les suivants ne sont pas calculés.
  // En cas de refus : err (le message), etape ('dessus' | 'loin' | 'pres' | 'branche'), brasErr = numéro (1 à 3) du bras fautif pour 'loin' et 'pres'.
  // Une fois les trois bras résolus : C (les trois centres) et branche = { dist, seuil } (refus si dist > seuil).
  ikSteps(op) {
    const { Rb, Rp, La, Lb } = this, x = op[0], y = op[1], z = op[2], q = [], bras = [], S = { bras, q };
    if (z >= 0) { S.etape = 'dessus'; S.err = 'Au-dessus de la base : la plateforme travaille sous les moteurs (z < 0).'; return S; }
    for (let i = 0; i < 3; i++) {
      const u = DELTA_U[i], e = x*u[0] + y*u[1] + Rp - Rb, tau = -x*u[1] + y*u[0];
      const a = -2*La*e, b = 2*La*z, c = Lb*Lb - La*La - (e*e + tau*tau + z*z), R = Math.hypot(a, b);
      const B = { i, alpha: i * 120, e, tau, a, b, c, R, ratio: R > 0 ? c / R : NaN, phi: Math.atan2(b, a), arccos: NaN, theta: NaN };
      bras.push(B);
      if (R === 0 || c < -R) { S.etape = 'loin'; S.brasErr = i + 1; S.err = `Trop loin : le bras ${i + 1} et son avant-bras sont déjà tendus, la plateforme est hors de l’espace de travail.`; return S; }
      if (c > R) { S.etape = 'pres'; S.brasErr = i + 1; S.err = `Trop près : le bras ${i + 1} ne peut pas se replier assez pour amener la plateforme là.`; return S; }
      B.arccos = Math.acos(c / R); B.theta = (B.phi + B.arccos) / DEG;
      q.push(B.theta);
    }
    // Bonne branche : la plateforme doit être sous le plan des trois centres (c'est la solution que le MGD retient).
    const C = this.centres(q), n = dv.cross(dv.sub(C[1], C[0]), dv.sub(C[2], C[0])), sg = n[2] < 0 ? -1 : 1;
    const dist = sg * dv.dot(dv.sub([x, y, z], C[0]), n), seuil = 1e-9 * Math.hypot(n[0], n[1], n[2]);
    S.C = C; S.branche = { dist, seuil };
    if (dist > seuil) { S.etape = 'branche'; S.err = 'Mauvaise branche : cette pose demande les avant-bras « par-dessus » les bras, ce n’est pas une posture du robot.'; }
    return S;
  },
  ikRaw(op) { const S = this.ikSteps(op); return S.err ? { err: S.err } : { q: S.q }; },
  // Jacobiennes. On dérive |Pᵢ − Eᵢ|² = Lb² : wᵢ·Ẋ = wᵢ·(dEᵢ/dθᵢ)·θ̇ᵢ avec wᵢ = Pᵢ − Eᵢ (l'avant-bras) et dEᵢ/dθᵢ = La·(−sin θᵢ·uᵢ − cos θᵢ·ẑ).
  // D'où A·Ẋ = B·θ̇ : ligne i de A = wᵢᵀ, B = diag(bᵢ) avec bᵢ = wᵢ·dEᵢ/dθᵢ. J = A⁻¹·B (θ̇ en rad/s → Ẋ en mm/s) si det A ≠ 0.
  // Rend aussi les grandeurs sans dimension utilisées par sing : bn[i] = bᵢ/(La·Lb) = cos de l'angle entre l'avant-bras et la vitesse du coude
  // (0 : singularité série), et detAn = det(A)/Lb³ = volume du parallélépipède des trois avant-bras unitaires (1 : orthogonaux, 0 : coplanaires).
  jacobians(q) {
    const F = this.fk(q); if (F.err) return F;
    const { La, Lb } = this, P = F.op, C = this.centres(q), A = new Array(9), B = [0, 0, 0, 0, 0, 0, 0, 0, 0], bn = [];
    for (let i = 0; i < 3; i++) {
      const u = DELTA_U[i], t = q[i] * DEG, s = Math.sin(t), co = Math.cos(t);
      const w = [P[0] - C[i][0], P[1] - C[i][1], P[2] - C[i][2]];                 // Pᵢ − Eᵢ = P − Cᵢ
      A[3*i] = w[0]; A[3*i + 1] = w[1]; A[3*i + 2] = w[2];
      const b = La * (-s * (w[0]*u[0] + w[1]*u[1]) - co * w[2]);
      B[4*i] = b; bn.push(b / (La * Lb));
    }
    const co = (r, c) => { const r1 = (r + 1) % 3, r2 = (r + 2) % 3, c1 = (c + 1) % 3, c2 = (c + 2) % 3; return A[3*r1 + c1]*A[3*r2 + c2] - A[3*r1 + c2]*A[3*r2 + c1]; };
    const detA = A[0]*co(0, 0) + A[1]*co(0, 1) + A[2]*co(0, 2), detAn = detA / (Lb * Lb * Lb);
    let J = null;
    if (Math.abs(detAn) > 1e-12) {                                      // A⁻¹ = adj(A)/det A, adj(A)ᵢⱼ = cofacteur(j, i)
      const inv = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) inv[3*i + j] = co(j, i) / detA;
      J = M3.mul(inv, B);
    }
    return { A, B, J, detA, detAn, bn };
  },
  // Indice de conditionnement, entre 0 et 1 : min( σmin(J) / σmax(J) ; min|bnᵢ| ), avec J = A⁻¹·B et bnᵢ = cos de l'angle entre l'avant-bras i
  // et la vitesse du coude i (voir jacobians).
  //  - σmin/σmax = 1/κ₂(J) (inverse du conditionnement) : 1 si J est isotrope (l'outil va aussi bien et aussi vite dans toutes les directions),
  //    0 si J est singulière (série ou parallèle). J relie des rad/s à des mm/s de la même façon pour les trois axes : aucune longueur de référence à choisir.
  //  - min|bnᵢ| rattrape le cas où les trois bras sont tendus à la fois : B est alors ≈ 0 mais J = A⁻¹·B reste bien proportionnée, et 1/κ ne le verrait pas.
  // Rend 0 si la posture est impossible ou si A n'est pas inversible.
  // condSteps(q) rend les termes du calcul : { jc (les jacobiennes), sv (valeurs singulières de J), ratio = σmin/σmax, bnMin = min|bnᵢ|, index } ; condIndex n'en garde que index.
  condSteps(q) {
    const jc = this.jacobians(q); if (jc.err || !jc.J) return { jc, index: 0 };
    const sv = svdValues3(jc.J); if (!(sv[0] > 0) || !Number.isFinite(sv[0])) return { jc, index: 0 };
    const ratio = sv[2] / sv[0], bnMin = Math.min(Math.abs(jc.bn[0]), Math.abs(jc.bn[1]), Math.abs(jc.bn[2]));
    return { jc, sv, ratio, bnMin, index: clamp(Math.min(ratio, bnMin), 0, 1) };
  },
  condIndex(q) { return this.condSteps(q).index; },
  toolR(q, out) { return toolRDown(0, out); },                          // la plateforme ne tourne pas : repère outil constant, Z vers le bas
  detectCfg() { return {}; },
  // Série : bn[i] = cos(angle avant-bras / vitesse du coude) ; |bn| < sin(5°) = l'avant-bras est à moins de 5° de l'alignement avec le bras
  // (tendu ou replié, vu dans le plan vertical du bras), c'est-à-dire la limite de l'espace de travail. Parallèle : |detAn| < 0.1, soit des avant-bras presque
  // parallèles entre eux (à moins d'environ 11,4° de la verticale pour un robot symétrique) ou presque dans un même plan horizontal (moins de 2,2°).
  // Sur une posture que le MGD accepte, bn[i] > 0 (coudes dehors) : |bn| = bn.
  sing(q) {
    const jc = this.jacobians(q);
    if (jc.err) return ['Posture impossible : ' + jc.err.replace(/^Posture (impossible|dégénérée) : /, '')];
    const out = [], lim = Math.sin(this.singSerieDeg * DEG);
    for (let i = 0; i < 3; i++) if (Math.abs(jc.bn[i]) < lim) out.push(`Singularité série (bras ${i + 1}) : vu dans le plan du bras, le bras et son avant-bras sont presque alignés. Tu es à la limite de l’espace de travail, le moteur ${i + 1} ne peut plus pousser la plateforme dans cette direction.`);
    if (Math.abs(jc.detAn) < this.singParaMin) out.push('Singularité parallèle : les trois avant-bras sont presque parallèles ou dans un même plan. La plateforme perd de la raideur : elle peut bouger même moteurs bloqués.');
    return out;
  },
  lerpOp(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; },
  // ---------------------------------------------------------------------
  // Paramètres réglables par l'étudiant (section « Paramètres du robot » du pupitre). Description déclarative : l'interface n'a rien d'autre à savoir.
  // Plages choisies pour que tout le dessin reste cohérent, pas pour limiter l'exploration :
  //  - Rb 120 à 300 : en dessous, les moteurs (rayon 30 à 40, décalés de 22 à 98 le long de tᵢ) se toucheraient ; au-delà, le carter dépasse de la table (±620).
  //  - Rp 45 à 130 : en dessous de 45, les rotules de deux bras voisins se toucheraient (écart 1,5·Rp − 33 mm contre un diamètre de 22 mm) ; le maximum dépasse le plus petit Rb (120) pour que la règle Rp < Rb se rencontre.
  //  - La 150 à 450 : un bras plus court ne dégage plus le carter quand il monte ; au-delà, base + bras (750) dépasse de la table.
  //  - Lb 350 à 900 : plus court, les avant-bras ne se rejoignent presque nulle part ; plus long, la plateforme descend sous la table (z = −1000) dès les butées d'origine.
  //  - Butée basse −90° à 60°, butée haute −20° à 130° : de quoi les croiser pour voir le refus, et aller bien au-delà de l'horizontale (90°) comme au-dessus.
  // ---------------------------------------------------------------------
  params: [
    { key: 'Rb', label: 'Rb', html: 'R<sub>b</sub>', name: 'Rayon de la base', unit: 'mm', min: 120, max: 300, step: 5 },
    { key: 'Rp', label: 'Rp', html: 'R<sub>p</sub>', name: 'Rayon de la plateforme', unit: 'mm', min: 45, max: 130, step: 5 },
    { key: 'La', label: 'La', html: 'L<sub>a</sub>', name: 'Longueur du bras', unit: 'mm', min: 150, max: 450, step: 5 },
    { key: 'Lb', label: 'Lb', html: 'L<sub>b</sub>', name: 'Longueur de l’avant-bras', unit: 'mm', min: 350, max: 900, step: 5 },
    { key: 'qMin', label: 'θmin', html: 'θ<sub>min</sub>', name: 'Butée basse', unit: '°', min: -90, max: 60, step: 1 },
    { key: 'qMax', label: 'θmax', html: 'θ<sub>max</sub>', name: 'Butée haute', unit: '°', min: -20, max: 130, step: 1 },
  ],
  origin: { Rb: 200, Rp: 50, La: 300, Lb: 650, qMin: -40, qMax: 95 },    // jeu d'origine : celui du bouton « Valeurs d'origine »
  paramNote: 'À observer : raccourcis l’avant-bras (L<sub>b</sub>) de 650 à 450 mm, puis passe en mode <b>Opérationnel</b> : la plage du curseur Z remonte, l’espace de travail s’élève.',
  getParams() { return { Rb: this.Rb, Rp: this.Rp, La: this.La, Lb: this.Lb, qMin: this.joints[0].min, qMax: this.joints[0].max }; },
  sameParams(a, b) { return this.params.every(d => a[d.key] === b[d.key]); },
  // Applique un jeu DÉJÀ validé (paramErrors vide) : dimensions, butées communes aux trois moteurs, bornes des curseurs X, Y, Z. N'ajuste ni la posture ni le dessin.
  setParams(p) {
    this.Rb = p.Rb; this.Rp = p.Rp; this.La = p.La; this.Lb = p.Lb;
    this.joints.forEach(J => { J.min = p.qMin; J.max = p.qMax; });
    const box = this.opsFor(p); if (box) this.ops.forEach((o, i) => { o.min = box[i].min; o.max = box[i].max; });       // (null seulement si aucune posture : un jeu validé en a toujours une)
  },
  // Même robot avec d'autres dimensions, sans toucher au robot lui-même (les méthodes lisent this.Rb, this.La…)
  withParams(p) { return Object.assign(Object.create(this), { Rb: p.Rb, Rp: p.Rp, La: p.La, Lb: p.Lb }); },
  // Postures (θ1, θ2, θ3) de la grille n×n×n dans [qMin, qMax] (bornes comprises) puis de l'axe θ1 = θ2 = θ3 au pas de 0,5° : f(q, P) pour chacune dont le MGD réussit.
  // La grille voit les postures asymétriques ; l'axe, où se trouvent les points les plus bas et les plus hauts, est parcouru finement.
  eachPosture(p, n, f, pasAxe = 0.5) {
    const r = this.withParams(p), g = Array.from({ length: n }, (_, k) => p.qMin + (p.qMax - p.qMin) * k / (n - 1));
    const go = q => { const F = r.fk(q); if (!F.err) f(q, F.op); };
    for (const a of g) for (const b of g) for (const c of g) go([a, b, c]);
    for (let t = p.qMin; t <= p.qMax + 1e-9; t += pasAxe) go([t, t, t]);
  },
  // Dégagements du robot dans ses butées (mm ; négatif = ça traverse), par échantillonnage de la grille de postures (n par axe) :
  //  - table : plus basse rotule de la plateforme (z − rotule) moins le dessus de la table ;
  //  - portique : plus petit écart entre une sphère enveloppant un bras, une tige ou une rotule et les boîtes du portique ;
  //  - carter : même chose avec la plaque du carter (oreilles + patte), z de 40 à 80.
  // Les bras ne dépendent que de leur propre angle : leur surface (silhouette du longeron conique, barre du coude, rotules) est parcourue de qMin à qMax tous les 3° au plus.
  // Les tiges dépendent des trois angles : elles sont parcourues sur la grille. Ce qui est à plus de 30 mm sous la plaque du carter, ou à plus de 60 mm du portique, n'est pas mesuré (pour aller vite).
  // Rend { n (postures valides), zLow, table, portique, carter, qui: { portique, carter } } (qui = le bras ou la tige en cause).
  // Le résultat ne dépend que des six paramètres (fonction pure) : mémorisé (douze derniers jeux), car l'interface et les tests re-valident souvent le même jeu
  clearances(p, n = 9) {
    const cle = this.params.map(d => p[d.key]).join('|') + '|' + n, M = this._memo || (this._memo = new Map());
    if (M.has(cle)) return M.get(cle);
    const out = deltaGele(this.clearancesCalc(p, n)); M.set(cle, out); if (M.size > 12) M.delete(M.keys().next().value);
    return out;
  },
  clearancesCalc(p, n) {
    const S = DELTA_SITE, C = S.carter, hw = DELTA_W / 2, { Rb, Rp, La } = p, shapes = deltaCarterShapes(Rb), xp = Math.max(...S.boxes.map(b => b[1])) + 60;
    const out = { n: 0, zLow: Infinity, table: Infinity, portique: Infinity, carter: Infinity, qui: { portique: '', carter: '' } };
    const pt = (x, y, z, rr, qui) => {
      if (z > C.z0 - rr - 30) { const g = deltaCarterGap(shapes, x, y, z, rr); if (g < out.carter) { out.carter = g; out.qui.carter = qui; } }
      if (x - rr < xp) { const g = deltaBoxGap(x, y, z, rr); if (g < out.portique) { out.portique = g; out.qui.portique = qui; } }
    };
    // Un bras à l'angle q (°) : nuage de points de sa surface, station par station le long du longeron (cercle de rayon 28 au moyeu, 20 au coude), na angles par cercle.
    // Passe grossière sur toute la course (pas de 3°), puis passe fine à la butée basse seulement : c'est là que le bras est le plus haut, donc au plus près du carter
    // (mesuré sur le maillage : −1,8 mm à −40°, −1,1 mm à −38°, −0,1 mm à −35°, +2,3 mm à −30°, et la valeur ne fait que remonter ensuite).
    // La passe fine ne se contente pas d'un nuage plus dense : le point le plus proche est un point de bord, qu'un nuage manque de 1 à 3 mm (stations espacées de 20 mm le long de
    // l'arête du longeron). Pour chaque couche de l'arête, on part des trois meilleurs points d'une grille (une station tous les 6 mm jusqu'à 120 mm du moyeu, 24 angles) et on descend par recherche par motifs sur (position le long du bras, angle autour).
    const arm = (i, q, ns, na, ys) => {
      const u = DELTA_U[i], tx = -u[1], ty = u[0], th = q * DEG, c = Math.cos(th), s = Math.sin(th), qui = 'le bras ' + (i + 1);
      const put = (xl, yl, zl, rr) => { const xr = xl * c + zl * s, zr = -xl * s + zl * c; pt(Rb * u[0] + xr * u[0] + yl * tx, Rb * u[1] + xr * u[1] + yl * ty, zr, rr, qui); };
      if (ns) for (let m = 0; m <= ns; m++) {
        const rho = La * m / ns, rad = S.arm.r0 - (S.arm.r0 - S.arm.r1) * m / ns;
        for (const [yl, d] of ys) for (const sg of yl ? [-1, 1] : [1]) for (let a = 0; a < na; a++) { const re = rad + d, an = a * 2 * Math.PI / na; put(rho + re * Math.cos(an), sg * yl, re * Math.sin(an), 0); }
      }
      for (const yl of [-40, -20, 0, 20, 40]) put(La, yl, 0, S.bar.r);    // barre du coude
      for (const yl of [-hw, hw]) put(La, yl, 0, S.ballR);                // rotules du coude
    };
    const armFin = (i, q) => {
      const u = DELTA_U[i], tx = -u[1], ty = u[0], th = q * DEG, c = Math.cos(th), s = Math.sin(th), qui = 'le bras ' + (i + 1), pos = [0, 0, 0];
      const stations = []; for (let r = 0; r < Math.min(La, 120); r += 6) stations.push(r); stations.push(La / 2, La);            // le contact se fait près du moyeu (rho de 30 à 40 mm) : stations tous les 6 mm jusqu'à 120 mm
      const gap = (rho, an, yl, d) => {                                   // écart au carter du point (rho le long du bras, angle an sur le cercle de la station, couche yl / d)
        const re = S.arm.r0 - (S.arm.r0 - S.arm.r1) * rho / La + d, xl = rho + re * Math.cos(an), zl = re * Math.sin(an), xr = xl * c + zl * s;
        pos[0] = Rb * u[0] + xr * u[0] + yl * tx; pos[1] = Rb * u[1] + xr * u[1] + yl * ty; pos[2] = -xl * s + zl * c;
        return pos[2] > C.z0 - 30 ? deltaCarterGap(shapes, pos[0], pos[1], pos[2], 0) : Infinity;
      };
      for (const [yl0, d] of ARM_Y_FIN) for (const sg of yl0 ? [-1, 1] : [1]) {
        const yl = sg * yl0, cand = [];
        for (const r of stations) for (let a = 0; a < 24; a++) { const g = gap(r, a * Math.PI / 12, yl, d); if (g < 60) cand.push({ g, r, a: a * Math.PI / 12 }); }
        cand.sort((x, y) => x.g - y.g);
        for (const k of cand.slice(0, 3)) {
          let { g, r, a } = k, sr = La / 16, sa = 0.26;
          while (sr > 0.05 || sa > 0.0005) {
            let mieux = false;
            for (const [dr, da] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
              const r2 = Math.min(La, Math.max(0, r + dr * sr)), a2 = a + da * sa, g2 = gap(r2, a2, yl, d);
              if (g2 < g - 1e-9) { g = g2; r = r2; a = a2; mieux = true; }
            }
            if (!mieux) { sr /= 2; sa /= 2; }
          }
          if (g < out.carter) { gap(r, a, yl, d); pt(pos[0], pos[1], pos[2], 0, qui); }
        }
      }
    };
    const nth = Math.max(2, Math.ceil((p.qMax - p.qMin) / 3));
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k <= nth; k++) arm(i, p.qMin + (p.qMax - p.qMin) * k / nth, 6, 16, ARM_Y);
      armFin(i, p.qMin);
    }
    const bas = [], haut = P => -P[2];
    this.eachPosture(p, n, (q, P) => {
      out.n++; out.zLow = Math.min(out.zLow, P[2]); deltaTop3(bas, q, P, haut);
      for (let i = 0; i < 3; i++) {
        const u = DELTA_U[i], tx = -u[1], ty = u[0], th = q[i] * DEG, rr = Rb + La * Math.cos(th), qui = 'une tige du bras ' + (i + 1);
        for (const sg of [-hw, hw]) {
          const ax = rr * u[0] + sg * tx, ay = rr * u[1] + sg * ty, az = -La * Math.sin(th), bx = P[0] + Rp * u[0] + sg * tx, by = P[1] + Rp * u[1] + sg * ty, bz = P[2];
          const ns = Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 25);
          for (let m = 0; m <= ns; m++) { const f = m / ns; pt(ax + (bx - ax) * f, ay + (by - ay) * f, az + (bz - az) * f, m === 0 ? S.ballR : m === ns ? S.platR : S.rodR, qui); }
        }
      }
    });
    // Le point le plus bas est souvent un point de bord (avant-bras presque tendus) : on le raffine à partir des trois meilleures postures de la grille
    const r = this.withParams(p); for (const s of bas) out.zLow = Math.min(out.zLow, -deltaClimb(r, p.qMin, p.qMax, s.q, haut));
    out.table = out.zLow - S.ballR - S.tableZ;
    return out;
  },
  // Liste des problèmes d'un jeu de paramètres p = { Rb, Rp, La, Lb, qMin, qMax } (vide = jeu acceptable). Code pur : ne touche pas au robot.
  // Règles, dans l'ordre (la première famille qui échoue arrête l'examen, car les suivantes n'auraient plus de sens) :
  //  1. chaque valeur est un nombre, strictement positif pour une longueur, dans la plage de l'interface (voir params) ;
  //  2. Rp < Rb ; 3. butée basse < butée haute ;
  //  4. il existe au moins une posture dont le MGD réussit dans les butées ;
  //  5. la rotule la plus basse de la plateforme reste à au moins margeTable (20 mm) au-dessus de la table ;
  //  6. aucun bras, tige ni rotule ne s'approche du portique à moins de margePortique (20 mm) ; aucun ne s'enfonce de plus de 2 mm dans la plaque du carter (margeCarter = −2, voir DELTA_SITE) ;
  //  7. il existe au moins une posture SAINE (MGD réussi et aucun contact entre pièces : restPose) ; l'espace de travail utile fait au moins travailMin (règle 8, plus bas).
  // Les contacts entre pièces mobiles ne sont PAS une règle de jeu : ils sont refusés posture par posture (poseErr), comme un MGD qui échoue. Cela évite d'interdire tout un jeu pour un contact
  // qui n'existe qu'à une posture extrême, et coûte moins cher (pas de recherche de contact sur tout l'espace des angles : ~2,5 s avec, ~0,2 s sans).
  // Garantie des règles 4 à 6 : échantillonnage dense avec marge (voir clearances), pas un calcul exact : grille 9×9×9 de postures, axe fin, puis raffinement par recherche locale à partir des pires
  // postures de la grille (la table et le bras-contre-bras sont des extrêmes de bord, atteints hors grille). Ce que ni la grille ni la recherche locale ne voient (un contact qui n'existerait que
  // dans une poche étroite de l'espace des angles) n'est pas garanti.
  paramErrors(p) {
    const err = [], S = DELTA_SITE;
    for (const d of this.params) {
      const v = p ? p[d.key] : undefined;
      if (typeof v !== 'number' || !Number.isFinite(v)) err.push(`${d.name} (${d.label}) : saisis un nombre.`);
      else if (d.unit === 'mm' && v <= 0) err.push(`${d.name} (${d.label}) doit être strictement positif : mets plus de 0 mm.`);
      else if (v < d.min || v > d.max) err.push(`${d.name} (${d.label}) = ${v} ${d.unit} : choisis une valeur entre ${d.min} et ${d.max} ${d.unit}.`);
    }
    if (err.length) return err;
    if (p.Rp >= p.Rb) err.push(`Le rayon de la plateforme (Rp = ${p.Rp} mm) doit être inférieur à celui de la base (Rb = ${p.Rb} mm) : diminue Rp ou augmente Rb.`);
    if (p.qMin >= p.qMax) err.push(`La butée basse (θmin = ${p.qMin}°) doit être inférieure à la butée haute (θmax = ${p.qMax}°) : baisse θmin ou monte θmax.`);
    if (err.length) return err;
    const c = this.clearances(p), maj = t => t[0].toUpperCase() + t.slice(1), n = v => String(Math.round(v)).replace('-', '−');      // n : entier avec le vrai signe moins de la page
    if (!c.n) return ['Aucune posture possible : avec ces dimensions et ces butées, les trois avant-bras ne peuvent jamais rejoindre la plateforme. Allonge l’avant-bras (Lb), raccourcis le bras (La) ou élargis les butées.'];
    if (!this.restPose(p)) return ['Aucune posture saine : avec ces dimensions et ces butées, toutes les postures possibles ont deux pièces qui se touchent. Raccourcis le bras (La), agrandis la base (Rb) ou resserre les butées.'];
    // g < 0 : ça traverse ; sinon l'écart est trop petit. Dans les deux cas le message dit quoi changer.
    if (c.table < S.margeTable) err.push(`La plateforme descendrait jusqu’à Z = ${n(c.zLow)} mm : ${c.table < 0 ? `elle traverserait la table (Z = ${n(S.tableZ)} mm) de ${n(-c.table)} mm` : `elle passerait à ${n(c.table)} mm seulement de la table (Z = ${n(S.tableZ)} mm), il faut au moins ${S.margeTable} mm`}. Raccourcis l’avant-bras (Lb) ou le bras (La), ou baisse la butée haute (θmax = ${n(p.qMax)}°).`);
    if (c.portique < S.margePortique) err.push(`${maj(c.qui.portique)} ${c.portique < 0 ? `traverserait le portique de ${n(-c.portique)} mm` : `passerait à ${n(c.portique)} mm seulement du portique, il faut au moins ${S.margePortique} mm`}. Raccourcis le bras (La) ou l’avant-bras (Lb), ou réduis la base (Rb).`);
    if (c.carter < S.margeCarter) err.push(`${maj(c.qui.carter)} traverserait le carter de ${n(-c.carter)} mm. Remonte la butée basse (θmin = ${n(p.qMin)}°) ou allonge le bras (La = ${n(p.La)} mm).`);
    // 8. Espace de travail utile : la boîte des positions atteignables (opsBox, sans les 20 mm de garde) fait au moins S.travailMin (100 mm) dans les trois directions.
    //    Seuil : un peu moins que le diamètre de la plaque d'origine (2·(Rp + platR) = 128 mm) : en dessous, la plateforme ne se déplace pas de plus que sa propre taille. L'origine fait 1100 × 1080 × 690 mm.
    if (!err.length) {
      const b = this.opsBox(p), sp = b ? b.map(o => o.max - o.min - 20) : [0, 0, 0];
      if (Math.min(...sp) < S.travailMin) err.push(`L’espace de travail serait trop petit (${n(sp[0])} × ${n(sp[1])} × ${n(sp[2])} mm en X, Y, Z, il faut au moins ${S.travailMin} mm dans chaque direction). Élargis les butées (θmin = ${n(p.qMin)}°, θmax = ${n(p.qMax)}°).`);
    }
    return err;
  },
  // Bornes des curseurs X, Y, Z : boîte englobante des positions atteignables dans les butées (grille n×n×n + axe fin, puis raffinement des six extrémités), arrondie vers l'extérieur à 10 mm puis élargie de 10 mm (grille 21³ ; huit départs par extrémité).
  // Rend [{ min, max } × 3], ou null si aucune posture n'existe. Une boîte n'est pas l'espace de travail : certains coins restent « hors de portée », le MGI le dit.
  opsBox(p, n = 21) {
    const objs = [0, 1, 2].flatMap(k => [P => -P[k], P => P[k]]), best = objs.map(() => []);      // minimum puis maximum de chaque coordonnée, vus comme des maximisations
    this.eachPosture(p, n, (q, P) => { for (let j = 0; j < 6; j++) deltaTop3(best[j], q, P, objs[j], 8); });
    if (!best[0].length) return null;
    const r = this.withParams(p), ext = objs.map((o, j) => Math.max(...best[j].map(s => deltaClimb(r, p.qMin, p.qMax, s.q, o))));      // grille puis raffinement : les extrémités sont des postures de bord
    return [0, 1, 2].map(k => ({ min: Math.floor(-ext[2 * k] / 10) * 10 - 10, max: Math.min(Math.ceil(ext[2 * k + 1] / 10) * 10 + 10, k === 2 ? -10 : Infinity) }));      // + 10 mm de garde : la recherche locale peut rater de quelques mm un extrême de bord, et une boîte trop étroite est le seul défaut grave
  },
  // Bornes à utiliser pour un jeu valide : la boîte calculée, pour tous les jeux sans exception (origine comprise : les bornes de départ de ops sont celles d'opsBox(origin), un test le vérifie)
  opsFor(p) { return this.opsBox(p); },
  // Posture de repli, choisie de façon déterministe : sur l'axe θ1 = θ2 = θ3 (entiers dans les butées), la plus proche de 30° (posture de départ) dont le MGD réussit,
  // hors singularité si possible. À égalité, la plus petite. Rend null si aucune.
  restPose(p) {
    const r = this.withParams(p), sain = q => !r.fk(q).err && !(r.poseErr && r.poseErr(q));
    const cand = []; for (let t = Math.ceil(p.qMin); t <= p.qMax; t++) cand.push(t);
    cand.sort((a, b) => Math.abs(a - 30) - Math.abs(b - 30) || a - b);
    for (let pass = 0; pass < 2; pass++) for (const t of cand) { const q = [t, t, t]; if (sain(q) && (pass === 1 || !r.sing(q).length)) return q; }
    let best = null; this.eachPosture(p, 9, q => { if (!best && sain(q)) best = q.slice(); });         // aucune posture saine sur l'axe à pas entier : première de la grille (ordre fixe)
    return best;
  },
  // ---- Contrôle exact d'une posture (voir deltaContacts) ----
  _ctx() { if (!this._cx || this._cx.rp !== this.Rp) { this._cx = deltaPiecesCtx(this); this._cx.rp = this.Rp; } return this._cx; },
  // Contacts à la posture q : liste de { a: [nature, bras], b: [nature, bras], profondeur (mm) }, du plus profond au moins profond, un seul par paire ; vide si saine (ou si le MGD échoue : voir fk)
  poseContacts(q, F) {
    const f = F || this.fk(q); if (f.err) return [];
    const m = new Map(); for (const c of deltaContacts(this, q, f.op, this._ctx(), false)) { const k = c.a + '|' + c.b; if (!m.has(k) || m.get(k).profondeur < c.profondeur) m.set(k, c); }
    return [...m.values()].sort((x, y) => y.profondeur - x.profondeur);
  },
  // Message d'un contact : « une tige du bras 2 toucherait son propre bras »
  contactMessage(c) {
    const own = c.a[1] === c.b[1] && c.a[0] !== 3 && c.b[0] !== 3, n1 = c.a[1] + 1, n2 = c.b[1] + 1;
    const sujet = [`le bras ${n1}`, `le coude du bras ${n1}`, `une tige du bras ${n1}`, 'la plateforme', `le moyeu du bras ${n1}`, `le réducteur du bras ${n1}`, `le moteur du bras ${n1}`][c.a[0]];
    const cible = own ? ['son propre bras', 'sa propre barre de coude', '', '', 'son propre moyeu', 'son propre réducteur', 'son propre moteur'][c.b[0]] : [`le bras ${n2}`, `le coude du bras ${n2}`, `une tige du bras ${n2}`, 'la plateforme', `le moyeu du bras ${n2}`, `le réducteur du bras ${n2}`, `le moteur du bras ${n2}`][c.b[0]];
    return `Posture impossible : ${sujet} toucherait ${cible} (${c.profondeur < 0.1 ? 'de moins de 0,1 mm' : 'de ' + c.profondeur.toFixed(1).replace('.', ',') + ' mm'}). Un vrai Delta a aussi ces limites, en plus de ses butées.`;
  },
  // Message d'erreur d'une posture (MGD qui échoue OU deux pièces qui se touchent), null si saine : c'est ce que les curseurs, le MGI et les trajectoires utilisent à la place de fk(q).err
  poseErr(q, F) {
    const f = F || this.fk(q); if (f.err) return f.err;
    if (!deltaContacts(this, q, f.op, this._ctx(), true).length) return null;
    return this.contactMessage(this.poseContacts(q, f)[0]);
  },
};
// Posture affichable ? MGD, puis (pour un robot qui a R.poseErr : le Delta) contrôle exact des contacts entre pièces. Rend { op, tip… } comme R.fk, ou { err } avec le message.
// R2, SCARA et R6 n'ont pas de poseErr : fkOK(R, q) est alors exactement R.fk(q).
function fkOK(R, q) {
  const f = R.fk(q); if (f.err || !R.poseErr) return f;
  const e = R.poseErr(q, f); return e ? { err: e } : f;
}
// MGI générique : représentant angulaire le plus proche de la posture précédente, puis contrôle des butées
function solveIK(R, op, cfg, prev) {
  const res = R.ikRaw(op, cfg, prev); if (res.err) return res;
  const q = [];
  for (let i = 0; i < R.joints.length; i++) {
    const J = R.joints[i];
    if (J.R) {
      let best = null; const v = wrap180(res.q[i]);
      for (let k = -2; k <= 2; k++) { const c = v + 360*k; if (c >= J.min - BUTEE_TOL && c <= J.max + BUTEE_TOL && (best === null || Math.abs(c - prev[i]) < Math.abs(best - prev[i]))) best = c; }
      if (best === null) return { err: `Butée de l’axe ${i + 1} : il faudrait ${v.toFixed(0)}°, hors de [${J.min} ; ${J.max}]°.` };
      q.push(best);
    } else {
      if (res.q[i] < J.min - 1e-6 || res.q[i] > J.max + 1e-6) return { err: `Butée de l’axe ${i + 1} : course limitée à [${J.min} ; ${J.max}] mm.` };
      q.push(res.q[i]);
    }
  }
  // Le MGD doit réussir sur la posture trouvée : sinon elle n'est pas atteignable (jamais le cas pour R2, SCARA et R6, dont fk ne rend pas d'erreur)
  const F = fkOK(R, q); if (F.err) return { err: F.err };
  return { q };
}
const N_PATH = 200;
// MoveJ : les angles vont en ligne droite. Si le MGD échoue en un point intermédiaire (Delta aux paramètres extrêmes), le trajet s'arrête avant, comme planL
// Robot avec contrôle de posture (R.poseErr, le Delta) : la lecture interpole en ligne droite entre deux points consécutifs de qs ; on contrôle donc aussi SUB − 1 postures entre deux points
// (pas de 0,17° au plus, soit moins de 1 mm de déplacement des pièces) : une pénétration de plus de 1 mm ne peut pas passer entre deux contrôles. Les autres robots : SUB = 1, comme avant.
const SUB_CONTROLE = 4;
function planJ(R, A, B) {
  const qs = [], SUB = R.poseErr ? SUB_CONTROLE : 1, at = u => A.q.map((v, k) => lerp(v, B.q[k], u));
  for (let i = 0; i <= N_PATH; i++) {
    for (let s = 1; i > 0 && s < SUB; s++) { const t = (i - 1 + s / SUB) / N_PATH, F = fkOK(R, at(t)); if (F.err) return { qs, fail: { t, msg: F.err } }; }
    const q = at(i / N_PATH), F = fkOK(R, q);
    if (F.err) return { qs, fail: { t: i / N_PATH, msg: F.err } };
    qs.push(q);
  }
  return { qs };
}
// MoveL d'un bras redondant (3R) : la pointe suit la droite, l'orientation φ du dernier segment reste libre. On essaie d'abord φ en ligne droite de A à B.
// Si une butée ou la portée l'interdit, φ s'en écarte juste ce qu'il faut, sans jamais sauter (planLPhi).
function planL(R, A, B) {
  if (!R.redundant) return planLDroit(R, A, B);
  const p = planLDroit(R, A, B, true); return p.fail ? planLPhi(R, A, B) : p;
}
// Le couloir : à chaque pas de la droite, l'intervalle des φ permis (butées, portée) d'un seul tenant avec celui du pas d'avant. Suivi depuis A ; s'il se ferme ou
// n'arrive pas à la posture de B, suivi depuis B ; en dernier recours, recherche sur toutes les orientations (phiGrille). φ est ensuite tendu comme un fil dans ce couloir (moyenne des voisins, ramenée dans l'intervalle).
function planLPhi(R, A, B) {
  const N = N_PATH, el = A.cfg.elbow, P = i => [lerp(A.op[0], B.op[0], i / N), lerp(A.op[1], B.op[1], i / N)], ok = (i, f) => phiPermis(R, A.op[0] + (B.op[0] - A.op[0]) * i / N, A.op[1] + (B.op[1] - A.op[1]) * i / N, f, el);
  const bord = (i, f, s) => { let k = 0; while (k < 360 && ok(i, f + s * (k + 1))) k++; let a = k, b = k + 1; if (k < 360) for (let n = 0; n < 24; n++) { const m = (a + b) / 2; ok(i, f + s * m) ? a = m : b = m; } return f + s * a; };
  // Suit le couloir depuis l'indice i0 (posture φ0) dans le sens s ; but(i) : le φ souhaité. Rend les intervalles, les φ suivis et l'indice où il se ferme
  const suivre = (i0, f0, s, but) => {
    const I = [], F = []; let f = f0;
    for (let i = i0; i >= 0 && i <= N; i += s) {
      if (!ok(i, f)) { let g = null; for (let k = 1; k <= 80 && g === null; k++) for (const d of [k / 8, -k / 8]) if (ok(i, f + d)) { g = f + d; break; } if (g === null) return { I, F, stop: i }; f = g; }      // 10° au plus d'un pas au suivant
      I[i] = [bord(i, f, -1), bord(i, f, 1)]; f = F[i] = clamp(but(i), I[i][0], I[i][1]);
    }
    return { I, F, stop: -1 };
  };
  const a = A.op[2], b = lerpAng(a, B.op[2], 1), but = i => lerp(a, b, i / N), dans = (f, J) => { for (const k of [0, 360, -360]) if (f + k >= J[0] - 1e-6 && f + k <= J[1] + 1e-6) return f + k; return null; };
  let T = suivre(0, a, 1, but), fin = T.stop < 0 ? dans(b, T.I[N]) : null, dec = 0;
  if (fin === null && ok(N, b)) { const U = suivre(N, b, -1, but), dep = U.stop < 0 ? dans(a, U.I[0]) : null; if (dep !== null) { T = U; dec = a - dep; fin = b + dec; T.I = T.I.map(J => [J[0] + dec, J[1] + dec]); T.F = T.F.map(f => f + dec); } }
  // Autre chemin de φ, cherché sur toutes les orientations ; son couloir est l'intervalle permis autour de lui
  const large = () => { const S = phiGrille(R, A, B, a, b), m = S.F.length; return { F: S.F, I: S.F.map((f, i) => i && ok(i, f) ? [bord(i, f, -1), bord(i, f, 1)] : [f, f]), stop: m > N ? -1 : m, fin: S.fin }; };
  // Tend φ (tours : nombre de passes) puis calcule les postures ; rend aussi l'échec éventuel : axe trop rapide, ou couloir fermé
  const jouer = (T, fin, tours) => {
    const n = T.stop < 0 ? N : T.stop - 1, F = T.F.slice(); if (n < 1) return { qs: [A.q.slice()], fail: { t: 1 / N, msg: phiBloque(R, P(1), a, el) } };
    F[0] = a; if (fin !== null) F[N] = fin;
    const G = F.map((f, i) => { const J = T.I[i], m = Math.min(2, (J[1] - J[0]) / 4, i / 4, (n - i) / 4); return [J[0] + m, J[1] - m]; });      // 2° de garde aux bords du couloir, rien aux deux bouts
    for (let k = 0; k < tours; k++) for (let j = 1; j < (fin !== null ? n : n + 1); j++) { const i = k & 1 ? n - j + (fin !== null ? 0 : 1) : j; F[i] = clamp(i < n ? (F[i - 1] + F[i + 1]) / 2 : F[i - 1], G[i][0], G[i][1]); }
    const qs = [A.q.slice()];
    for (let i = 1; i <= n; i++) {
      const r = solveIK(R, [...P(i), F[i]], { ...A.cfg, strict: true }, qs[i - 1]); if (r.err) return { qs, vite: true, fail: { t: i / N, msg: r.err } };
      if (Math.max(...r.q.map((v, k) => Math.abs(v - qs[i - 1][k]))) > 9) return { qs, vite: true, fail: { t: i / N, msg: R.sing(qs[i - 1]).length ? MSG_VITE : 'À cet endroit, un axe devrait tourner beaucoup trop vite pour garder la pointe sur la droite.' } };
      qs.push(r.q);
    }
    return T.stop < 0 ? { qs } : { qs, fail: { t: T.stop / N, msg: phiBloque(R, P(T.stop), F[n], el) } };
  };
  let S = null; if (T.stop >= 0) { S = large(); if (S.stop < 0 || S.stop > T.stop) { T = S; fin = S.fin; } }      // le couloir s'est fermé : un autre chemin existe peut-être, plus loin de la ligne droite
  let p = jouer(T, fin, 1500);
  if (p.vite) { S = S || large(); if (S.stop < 0) for (const tours of [1500, 200, 30, 4, 0]) { const p2 = jouer(S, S.fin, tours); if (!p2.fail) { p = p2; break; } } }      // φ trop tendu près d'un bout : on le laisse suivre de plus près le chemin trouvé
  return p.fail ? { qs: p.qs, fail: p.fail } : { qs: p.qs };
}
// Recherche complète : à chaque pas de la droite, les orientations d'une grille au demi-degré ; on passe d'un pas au suivant si aucun axe ne tourne de plus de 8°. Parmi tous les chemins,
// le moins agité (somme des carrés des variations de φ), qui finit si possible à l'orientation de B. Rend les φ jusqu'au dernier pas atteint. a, b : φ de A et de B, sans saut de 360°.
function phiGrille(R, A, B, a, b) {
  const N = N_PATH, M = 720, D = 18, el = A.cfg.elbow, J = R.joints.map(j => [j.min - BUTEE_TOL, j.max + BUTEE_TOL]), { L1, L2, L3 } = R, dep = [], jb = Math.round((b - a) * 2);
  // colonne i : angles (q) et coût (c) de chaque orientation a + j/2 ; j se lit modulo 720
  const colonne = i => {
    const x = lerp(A.op[0], B.op[0], i / N), y = lerp(A.op[1], B.op[1], i / N), q = new Float64Array(3 * M), c = new Float64Array(M).fill(Infinity), v = new Uint8Array(M);
    for (let j = 0; j < M; j++) {
      const phi = a + j / 2, wx = x - L3 * Math.cos(phi * DEG), wy = y - L3 * Math.sin(phi * DEG), k = (wx * wx + wy * wy - L1 * L1 - L2 * L2) / (2 * L1 * L2); if (k > 1 + COS_TOL || k < -1 - COS_TOL) continue;
      const r2 = el * acosB(k), q2 = r2 / DEG, q1 = wrap180((Math.atan2(wy, wx) - Math.atan2(L2 * Math.sin(r2), L1 + L2 * Math.cos(r2))) / DEG), q3 = wrap180(phi - q1 - q2);
      if (q1 < J[0][0] || q1 > J[0][1] || q2 < J[1][0] || q2 > J[1][1] || q3 < J[2][0] || q3 > J[2][1]) continue;
      v[j] = 1; q[3 * j] = q1; q[3 * j + 1] = q2; q[3 * j + 2] = q3;
    }
    return { q, c, v };
  };
  let P = { q: new Float64Array(3 * M), c: new Float64Array(M).fill(Infinity), v: new Uint8Array(M) }, haut = 0; P.v[0] = 1; P.c[0] = 0; P.q.set(A.q.slice(0, 3), 0);
  const mod = j => ((j % M) + M) % M;
  for (let i = 1; i <= N; i++) {
    const C = colonne(i), de = new Int16Array(M).fill(-99); let vu = false;
    for (let j = 0; j < M; j++) if (C.v[j]) for (let d = -D; d <= D; d++) {
      const k = mod(j - d); if (!(P.c[k] + d * d < C.c[j])) continue;
      if (Math.abs(C.q[3 * j] - P.q[3 * k]) > 8 || Math.abs(C.q[3 * j + 1] - P.q[3 * k + 1]) > 8 || Math.abs(C.q[3 * j + 2] - P.q[3 * k + 2]) > 8) continue;
      C.c[j] = P.c[k] + d * d; de[j] = d; vu = true;
    }
    if (!vu) break; dep[i] = de; P = C; haut = i;
  }
  let j = 0; if (haut) { const jf = mod(jb); if (haut === N && P.c[jf] < Infinity) j = jf; else for (let k = 1; k < M; k++) if (P.c[k] < P.c[j]) j = k; }
  const pas = []; let k = j; for (let i = haut; i > 0; i--) { pas[i] = dep[i][k]; k = mod(k - pas[i]); }
  const F = [a]; for (let i = 1; i <= haut; i++) F[i] = F[i - 1] + pas[i] / 2;
  const fin = haut === N && j === mod(jb) ? b + 360 * Math.round((F[N] - b) / 360) : null; if (fin !== null) F[N] = fin;      // orientation exacte de B, à un tour près
  return { F, fin };
}
// Même réponse que R3.ikPhi (posture possible ou non), sans rien allouer : le couloir la demande des dizaines de milliers de fois
function phiPermis(R, x, y, phi, el) {
  const wx = x - R.L3 * Math.cos(phi * DEG), wy = y - R.L3 * Math.sin(phi * DEG), c = (wx * wx + wy * wy - R.L1 * R.L1 - R.L2 * R.L2) / (2 * R.L1 * R.L2), J = R.joints; if (c > 1 + COS_TOL || c < -1 - COS_TOL) return false;
  const q2 = el * acosB(c) / DEG; if (q2 > J[1].max + BUTEE_TOL || q2 < J[1].min - BUTEE_TOL) return false;
  const q1 = wrap180((Math.atan2(wy, wx) - Math.atan2(R.L2 * Math.sin(q2 * DEG), R.L1 + R.L2 * Math.cos(q2 * DEG))) / DEG); if (q1 > J[0].max + BUTEE_TOL || q1 < J[0].min - BUTEE_TOL) return false;
  const q3 = wrap180(phi - q1 - q2); return q3 <= J[2].max + BUTEE_TOL && q3 >= J[2].min - BUTEE_TOL;
}
// Ce qui arrête un MoveL du 3R quand plus aucun φ ne convient : la butée d'un axe, ou la portée
function phiBloque(R, p, phi, el) {
  const r = planarIK(R.L1, R.L2, p[0] - R.L3 * Math.cos(phi * DEG), p[1] - R.L3 * Math.sin(phi * DEG), el), q = r.err ? null : [wrap180(r.q1), wrap180(r.q2), wrap180(phi - r.q1 - r.q2)];
  const k = q ? q.findIndex((v, i) => v < R.joints[i].min || v > R.joints[i].max) : -1;
  return (k < 0 ? 'Le bras arrive au bout de sa portée' : `θ${'₁₂₃'[k]} arrive en butée (${q[k] < 0 ? '−' : ''}${R.joints[k].max}°)`) + ' : même en tournant le dernier segment, la pointe ne peut pas continuer tout droit avec ce coude.';
}
const MSG_VITE = 'La ligne droite passe trop près d’une singularité : un axe devrait tourner beaucoup trop vite.';
function planLDroit(R, A, B, strict) {
  const qs = [A.q.slice()], SUB = R.poseErr ? SUB_CONTROLE : 1, cfg = strict ? { ...A.cfg, strict } : A.cfg; let prev = A.q;
  for (let i = 1; i <= N_PATH; i++) {
    for (let s = 1; s < SUB; s++) { const ts = (i - 1 + s / SUB) / N_PATH, rs = solveIK(R, R.lerpOp(A.op, B.op, ts), cfg, prev); if (rs.err) return { qs, fail: { t: ts, msg: rs.err } }; }
    const t = i / N_PATH, res = solveIK(R, R.lerpOp(A.op, B.op, t), cfg, prev);
    if (res.err) return { qs, fail: { t, msg: res.err } };
    if (Math.max(...res.q.map((v, k) => R.joints[k].R ? Math.abs(v - prev[k]) : 0)) > 9) return { qs, fail: { t, msg: R.id === 'r6' && Math.abs(prev[4]) < 10 ? 'Le poignet passe par q₅ = 0 (axes 4 et 6 alignés). MoveL garde la même posture du poignet : q₄ et q₆ devraient faire un demi-tour d’un coup.' : MSG_VITE } };
    qs.push(res.q); prev = res.q;
  }
  return { qs };
}

// Qualité du rendu 3D : fonctions pures (ni DOM ni THREE) pour pouvoir les tester sous Node.
// dpr = devicePixelRatio, cssWidth = largeur de la scène en pixels CSS, caps = { maxTex, maxAniso } du GPU, cssHeight (facultative) = hauteur de la scène.
// « haute » reproduit exactement le rendu d'origine ; un niveau inconnu est traité comme « haute ». Un niveau numérique est un palier du mode Auto.
const QUALITY_LEVELS = [['auto', 'Auto'], ['mini', 'Minimale'], ['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute'], ['ultra', 'Ultra 4K']].map(([key, label]) => ({ key, label }));
// Paliers du mode Auto, du plancher (0) au rendu d'origine (le dernier : « haute », à l'identique). Deux voisins ne diffèrent que d'un cran fin de résolution, et
// aucun passage ne recompile un programme d'ombrage (résolution, taille de la carte d'ombres et type d'ombres sont des uniformes : voir softShadows).
//   ratio  : pixels calculés par pixel d'écran (pixel CSS), dans chaque direction ;   ombres : côté de la carte d'ombres ;
//   douces : ombres à pénombre (PCSS, 28 lectures par pixel) ou simples (4 lectures) ;   aniso : filtrage anisotrope du quadrillage ;
//   leger  : scène et interface allégées (panneaux sans flou d'arrière-plan, accessoires du décor masqués, image refaite seulement quand quelque chose change).
// Le plancher ne calcule jamais plus de PLANCHER_PX pixels (960 × 540, soit × 0,5 d'une fenêtre de 1920 × 1080), quelle que soit la taille de la fenêtre.
const PLANCHER_PX = 520000;
const QUALITY_PALIERS = [[0.5, 1024, 0, 2, 1], [0.625, 2048, 0, 2, 1], [0.75, 2048, 0, 2, 1], [0.875, 2048, 0, 8, 0], [1, 2048, 1, 8, 0], [1.25, 2048, 1, 8, 0], [1.5, 2048, 1, 8, 0], [1.75, 4096, 1, 16, 0], [2, 4096, 1, 16, 0]]
  .map(([ratio, ombres, douces, aniso, leger]) => ({ ratio, ombres, douces: !!douces, aniso, leger: !!leger }));
function qualitySettings(level, dpr, cssWidth, caps, cssHeight) {
  const maxTex = caps && caps.maxTex > 0 ? caps.maxTex : 4096, maxAniso = caps && caps.maxAniso >= 1 ? caps.maxAniso : 1;
  const d = dpr > 0 ? dpr : 1, w = cssWidth > 0 ? cssWidth : 1, hMax = cssHeight > 0 ? maxTex / cssHeight : Infinity;
  let pixelRatio, shadow, aniso, douces = true, leger = false;
  if (typeof level === 'number' || level === 'mini') {         // « mini » : le plancher du mode Auto, choisi à la main
    const P = QUALITY_PALIERS[level > 0 ? Math.min(QUALITY_PALIERS.length - 1, Math.round(level)) : 0];
    pixelRatio = P.ratio; shadow = P.ombres; aniso = P.aniso; douces = P.douces; leger = P.leger;
    if (!(level > 0) && cssHeight > 0) pixelRatio = Math.min(pixelRatio, Math.sqrt(PLANCHER_PX / (w * cssHeight)));       // grande fenêtre : le plancher descend sous × 0,5
  }
  else if (level === 'basse') { pixelRatio = Math.min(d, 1); shadow = 1024; aniso = 2; }
  else if (level === 'moyenne') { pixelRatio = Math.min(d, 1.5); shadow = 2048; aniso = 8; }
  else if (level === 'ultra') {
    // Au moins 3840 pixels de large, sans dépasser 4 pixels par pixel d'écran ni la taille maximale de texture du GPU (largeur et hauteur)
    pixelRatio = Math.min(Math.max(2, 3840 / w), 4, maxTex / w, hMax); shadow = 8192; aniso = maxAniso;
  } else { pixelRatio = 2; shadow = 4096; aniso = 16; }
  return { pixelRatio: Math.max(pixelRatio, 0.25), shadowSize: Math.min(shadow, maxTex), aniso: Math.max(1, Math.min(aniso, maxAniso)), douces, leger };
}
// Classe de la machine, connue avant la première image d'après ce que le navigateur en dit (fonction pure).
// m = { gpu : chaîne de WEBGL_debug_renderer_info ('' si le navigateur la masque), coeurs : navigator.hardwareConcurrency, memoire : navigator.deviceMemory
//       (Go, Chromium seulement), maxTex : taille maximale de texture, mobile : téléphone ou tablette }. Rend { classe, budget, pourquoi } :
//   logiciel  rendu calculé par le processeur (SwiftShader, llvmpipe, « Microsoft Basic Render Driver ») : plancher dès la première image ;
//   faible    carte de machine virtuelle ou puce intégrée très ancienne, ou puce intégrée sur une machine à 2 cœurs ou 2 Go ;
//   integree  puce intégrée (Intel HD / UHD / Iris, AMD Radeon Graphics, téléphone), carte ancienne ou d'entrée de gamme, carte inconnue : départ prudent ;
//   forte     carte dédiée récente (GeForce GTX 950 et plus, RTX, Radeon RX 460 et plus, Arc A / B, Apple M) : le rendu d'origine tout de suite si l'écran
//             n'est pas trop grand pour elle (budget de 4,2 Mpx en entrée de gamme, 9 en milieu de gamme, 34 en haut de gamme).
// budget : mégapixels que le mode Auto s'autorise à la première image (qualityDepart). Ce n'est qu'un point de départ : le régulateur corrige ensuite.
const MACHINE_BUDGET = { logiciel: 0.5, faible: 0.9, integree: 1.6, forte: 9 }, MACHINE_CLASSES = Object.keys(MACHINE_BUDGET);
function machineClass(m) {
  const g = String((m && m.gpu) || '').toLowerCase(), num = re => { const x = re.exec(g); return x ? +x[1] : -1; };
  let c = 'integree', b = 0, p = g ? 'carte graphique inconnue' : 'carte graphique masquée par le navigateur', n, x;
  if (/swiftshader|llvmpipe|softpipe|lavapipe|swrast|software|basic render|\bwarp\b/.test(g)) return { classe: 'logiciel', budget: MACHINE_BUDGET.logiciel, pourquoi: 'rendu logiciel, sans carte graphique' };
  const forte = (budget, quoi) => { c = 'forte'; b = budget; p = 'carte dédiée (' + quoi + ')'; };
  if (/vmware|virtualbox|svga|parallels|virgl|qxl|citrix|remote/.test(g)) { c = 'faible'; p = 'carte de machine virtuelle'; }
  else if ((n = num(/rtx\s*a?\s*(\d{4})/)) >= 0) forte((/rtx\s*a/.test(g) ? n >= 4000 : n % 100 >= 70) ? 34 : 9, 'RTX');
  else if ((n = num(/gtx\s*(\d{3,4})/)) >= 0) { if (n >= 950) forte(n === 1070 || n === 1080 || n === 1660 ? 9 : 4.2, 'GTX'); else p = 'carte dédiée ancienne'; }
  else if (/titan/.test(g)) forte(9, 'Titan');
  else if (/geforce|nvidia|quadro/.test(g)) p = 'carte NVIDIA ancienne ou d’entrée de gamme';
  else if ((n = num(/\brx\s*(\d{3,4})/)) >= 0) { if (n >= 460) forte(n < 5000 ? 4.2 : n % 1000 >= 800 || (n >= 9000 && n % 100 >= 70) ? 34 : n % 1000 >= 600 || n >= 9000 ? 9 : 4.2, 'Radeon RX'); else p = 'carte dédiée ancienne'; }
  else if (/rx vega|radeon pro/.test(g)) forte(9, 'Radeon');
  else if (/radeon|amd|\bati\b/.test(g)) p = /\bhd\b|\br[579]\b/.test(g) ? 'carte Radeon ancienne' : 'puce graphique intégrée (Radeon)';
  else if ((x = /arc(?:\(tm\))?\s*([ab])(\d{3})/.exec(g))) forte(x[1] === 'b' || +x[2] >= 700 ? 9 : 4.2, 'Arc');
  else if (/intel/.test(g)) {
    x = /(?:^|[^u])hd graphics\s*p?\s*(\d{3,4})?/.exec(g); n = x && x[1] ? +x[1] : -1;       // HD Graphics sans numéro, 400 ou 2000 à 4000 : avant 2014, ou Atom
    c = /gma|\bg4[15]\b|\bq45\b|\b9[46]5\b/.test(g) || (x && (n < 500 || (n >= 2000 && n < 4400))) ? 'faible' : 'integree'; p = 'puce graphique intégrée' + (c === 'faible' ? ' ancienne' : '') + ' (Intel)';
  }
  else if (/apple m\d/.test(g)) forte(/max|ultra/.test(g) ? 34 : 9, 'Apple M');
  else if (/apple/.test(g)) p = 'puce Apple (modèle masqué)';
  else if (/adreno|mali|powervr|videocore|tegra/.test(g)) { n = num(/adreno[^0-9]*(\d{3})/); c = /mali-?(4|t)|videocore/.test(g) || (n >= 0 && n < 600) ? 'faible' : 'integree'; p = 'puce graphique de téléphone ou de tablette'; }
  // Indices matériels : ils ne font que rétrograder d'une classe (une carte dédiée dans une machine à 2 cœurs, un téléphone qui annonce une carte de bureau)
  const co = m && m.coeurs > 0 ? m.coeurs : 0, me = m && m.memoire > 0 ? m.memoire : 0, mt = m && m.maxTex > 0 ? m.maxTex : 0;
  const petit = (co && co <= 2) ? co + ' cœurs' : (me && me <= 2) ? me + ' Go de mémoire' : (mt && mt < 4096) ? 'textures limitées à ' + mt + ' px' : (m && m.mobile && c === 'forte') ? 'appareil mobile' : '';
  if (petit) { c = MACHINE_CLASSES[Math.max(1, MACHINE_CLASSES.indexOf(c) - 1)]; b = 0; p += ', ' + petit; }
  return { classe: c, budget: b || MACHINE_BUDGET[c], pourquoi: p };
}
// Palier de départ du mode Auto : le plus haut dont le tampon (largeur × hauteur de la scène en pixels CSS, × ratio²) tient dans le budget de la classe.
// Un écran 4K à × 2 n'est pas un écran 1080p à × 2 : c'est le nombre de pixels à calculer qui compte. Rendu logiciel : toujours le plancher.
function qualityDepart(machine, cssWidth, cssHeight) {
  const mp = Math.max(1, cssWidth) * Math.max(1, cssHeight) / 1e6, b = machine && machine.budget > 0 ? machine.budget : MACHINE_BUDGET.integree;
  let i = 0;
  if (!machine || machine.classe !== 'logiciel') QUALITY_PALIERS.forEach((P, k) => { if (P.ratio * P.ratio * mp <= b) i = k; });
  return i;
}
// Contrat des propriétés facultatives d'un robot : rend la liste des messages d'erreur (vide = conforme).
// Le reste du code lit ces propriétés sans les vérifier ; on échoue donc une fois au démarrage, avec un message clair,
// plutôt qu'à chaque image avec « undefined ». avecDecor : vrai une fois ENV[id] appelé (qui doit fixer floorZ).
// Vérifie qu'une matrice 3×3 rangée par lignes est une rotation (orthonormale, déterminant +1, tolérance 1e-9) ; rend un message, ou null si c'est bon.
function rotationError(m) {
  const TOL = 1e-9;
  for (let i = 0; i < 3; i++) for (let j = i; j < 3; j++) {
    const d = m[3*i]*m[3*j] + m[3*i + 1]*m[3*j + 1] + m[3*i + 2]*m[3*j + 2] - (i === j ? 1 : 0);      // (M·Mᵀ − I)ᵢⱼ
    if (Math.abs(d) > TOL) return 'la matrice n’est pas orthonormale (M·Mᵀ ≠ I, écart ' + Math.abs(d).toExponential(1) + ').';
  }
  const det = m[0]*(m[4]*m[8] - m[5]*m[7]) - m[1]*(m[3]*m[8] - m[5]*m[6]) + m[2]*(m[3]*m[7] - m[4]*m[6]);
  return Math.abs(det - 1) > TOL ? 'le déterminant vaut ' + det.toPrecision(6) + ' au lieu de +1 (symétrie, pas une rotation).' : null;
}
function robotContractErrors(R, avecDecor) {
  const err = [], bad = p => err.push(`Robot « ${R.id} » : propriété ${p}`);
  if (!Array.isArray(R.chartX) || !R.chartX.length) bad('chartX manquante (tableau d’indices de R.ops tracés dans « Courbes »).');
  else if (!R.chartX.every(i => Number.isInteger(i) && R.ops && i >= 0 && i < R.ops.length)) bad('chartX invalide (indices hors de R.ops).');
  if (!Array.isArray(R.vmax) || !Array.isArray(R.amax) || R.vmax.length !== R.joints.length || R.amax.length !== R.joints.length || ![...R.vmax, ...R.amax].every(v => v > 0)) bad('vmax / amax manquantes ou invalides (une vitesse et une accélération maximales > 0 par axe : voir DYN).');
  if (R.cut !== undefined && !(Number.isFinite(R.cutMax) && R.cutMax > (R.cutMin || 0))) bad('cutMax manquante ou invalide alors que cut est défini (elle doit dépasser cutMin, 0 par défaut).');
  if (R.cut !== undefined && !Number.isFinite(R.cut)) bad('cut invalide (nombre attendu).');
  if (R.params !== undefined) {
    const P = R.params;
    if (!Array.isArray(P) || !P.length || !P.every(d => d && typeof d.key === 'string' && typeof d.html === 'string' && typeof d.name === 'string' && typeof d.unit === 'string' && Number.isFinite(d.min) && Number.isFinite(d.max) && d.min < d.max && d.step > 0)) bad('params invalide (tableau de { key, label, html, name, unit, min, max, step }).');
    else if (['getParams', 'setParams', 'paramErrors', 'restPose', 'sameParams'].some(f => typeof R[f] !== 'function') || !R.origin) bad('params déclarés sans getParams, setParams, paramErrors, restPose, sameParams ou origin.');
  }
  if (typeof R.toolR !== 'function') bad('toolR manquante (fonction (q, out?) → matrice 3×3 par lignes : orientation du repère outil dans le repère base, +Z sortant de l’outil, ISO 9787).');
  else if (Array.isArray(R.q0)) { const m = R.toolR(R.q0); if (!Array.isArray(m) || m.length !== 9 || !m.every(Number.isFinite)) bad('toolR invalide (9 nombres finis attendus pour la posture q0).'); else { const e = rotationError(m); if (e) bad('toolR invalide pour la posture q0 : ' + e); } }
  if (typeof R.fk === 'function' && Array.isArray(R.q0)) { const f = fkOK(R, R.q0); if (!f || f.err || !Array.isArray(f.op)) bad('q0 invalide : le MGD échoue sur la posture de départ' + (f && f.err ? ' (' + f.err + ')' : '') + '.'); }
  if (avecDecor && R.floorZ !== null && !Number.isFinite(R.floorZ)) bad('floorZ non fixée par ENV[' + R.id + '] (nombre, ou null pour pas de sol).');
  return err;
}

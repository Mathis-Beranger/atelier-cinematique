// =====================================================================
// 6 quinquies a. Placer l'outil dans un repère : Base, Outil, Le mien
// =====================================================================
// Le repère choisi est celui de la télécommande (PD.frame) et « Le mien » est le repère utilisateur existant (R.uframe : origine o et axes ax dans la base,
// gardé par ufSave). Ce fichier lit la pose de l'outil dans ce repère (poseDans), la règle (placerDans : la cible repasse en base, puis MGI), et règle
// « Le mien » (mienSet). Orientation : convention de l'atelier, Rz puis Ry puis Rx (abcToR / rToABC).
// Repère outil : figé au début du geste (REP.fo) ; les valeurs sont le déplacement depuis ce départ, puis elles reviennent à zéro.
// Accroches des écrans (un fichier par écran, 13_vue_3d.js, 13_ecran_*.js) : ECRANS[nom] = { entrer(R), sortir(R), sync(R) }, toutes facultatives.
// entrer / sortir : changement d'onglet (ecranSet) ; sync : à chaque refresh() quand l'écran est affiché. TESTS_ECRAN : fonctions (add) => …, add(nom, ok, détail), jouées par selfTestEcran.
const ECRANS = {}, TESTS_ECRAN = [];
const REP = { fo: null };
const REP_K = ['X', 'Y', 'Z', 'Rx', 'Ry', 'Rz'];
const repNom = R => PD.frame === 'outil' ? 'outil' : PD.frame === 'util' && R.uframe && PD.teach == null ? 'util' : 'base';
const axVersM = a => [a[0][0], a[1][0], a[2][0], a[0][1], a[1][1], a[2][1], a[0][2], a[1][2], a[2][2]];      // axes (colonnes) → matrice par lignes
const mVersAx = M => [[M[0], M[3], M[6]], [M[1], M[4], M[7]], [M[2], M[5], M[8]]];
// Pose de l'outil dans la base : la cible quand on place l'outil, sinon le MGD
function poseBase(R) {
  const op = R.mode === 'op' ? R.target : fkSafe(R, R.q).op;
  return { o: pdIs2D(R) ? [op[0], op[1], 0] : op.slice(0, 3), M: R.id === 'r6' ? abcToR(op[3], op[4], op[5]) : R.id === 'scara' ? toolRDown(op[3]) : R.toolR(R.q).slice() };
}
function repere(R) {
  const n = repNom(R);
  if (n === 'outil') return REP.fo || poseBase(R);
  if (n === 'util') return { o: R.uframe.o, M: axVersM(R.uframe.ax) };
  return { o: [0, 0, 0], M: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
}
// Les rotations réglables dans ce repère : toutes pour le 6 axes ; autour de z seulement pour le SCARA et le 3R, et si ce z est vertical (leur outil ne s'incline pas)
function repRots(R) {
  if (R.id === 'r6') return [3, 4, 5];
  if (R.id !== 'scara' && !R.redundant) return [];
  return Math.abs(repere(R).M[8]) > 0.9999 ? [5] : [];
}
// [X, Y, Z, Rx, Ry, Rz] de l'outil dans le repère choisi
function poseDans(R) {
  const F = repere(R), P = poseBase(R), Mt = M3.tr(F.M), p = pdMv(Mt, pdSub(P.o, F.o)), A = rToABC(M3.mul(Mt, P.M));
  return [p[0], p[1], p[2], repNom(R) === 'outil' ? wrap180(A[2]) : pdWrap(A[2], 0), A[1], wrap180(A[0])].map(v => Math.abs(v) < 1e-9 ? 0 : v);
}
// Bornes d'une ligne : course du geste en repère outil, sinon tout ce que la pose peut valoir
function repBornes(R, k) {
  const outil = repNom(R) === 'outil', J = { label: REP_K[k], unit: k < 3 ? 'mm' : '°', step: k < 3 ? 1 : 0.5 };
  if (k < 3) { const m = outil ? 200 : Math.ceil(Math.hypot(...R.ops.slice(0, 3).filter(o => o.unit === 'mm').map(o => Math.max(Math.abs(o.min), Math.abs(o.max)))) / 100) * 100; return { ...J, min: -m, max: m }; }
  if (k === 4) return { ...J, min: -89, max: 89 };
  if (outil) return { ...J, min: -90, max: 90 };
  return k === 3 ? { ...J, min: 0, max: 360 } : { ...J, min: -180, max: 180 };
}
// Donne la valeur v à la coordonnée k (0 à 5) dans le repère choisi. Une translation ne touche pas à l'orientation, une rotation ne touche pas à la position.
function placerDans(R, k, v) {
  const F = repere(R), c = poseDans(R);
  if (R.mode !== 'op') setMode(R, 'op'); if (R.mode !== 'op') return;
  c[k] = v;
  const tg = R.target.slice();
  if (k < 3) {
    const p = pdMv(F.M, c.slice(0, 3)).map((x, i) => x + F.o[i]);
    tg[0] = p[0]; tg[1] = p[1]; if (!pdIs2D(R)) tg[2] = p[2];
  } else {
    const M = M3.mul(F.M, abcToR(c[5], c[4], c[3]));
    if (R.id === 'r6') { const a = rToABC(M); [3, 4, 5].forEach((i, j) => { tg[i] = pdWrap(a[j], R.ops[i].min); }); }
    else {
      const phi = Math.atan2(M[3], M[0]) / DEG;
      if (R.redundant) { NULLRUN = null; setPhi(R, phi); return; }
      tg[3] = pdWrap(phi, R.ops[3].min);
    }
  }
  R.target = tg; solveBord(R);
}
// Sens de +Z du repère choisi, en ce moment : la phrase, et l'angle de la flèche (0 = vers le haut)
function sensZ(R) {
  const n = repNom(R), z = repere(R).M[8], ou = z > 0.7 ? 'monte' : z < -0.7 ? 'descend' : 'part de côté';
  return { t: (n === 'outil' ? 'Repère outil' : n === 'util' ? 'Mon repère' : 'Repère base') + ' : +Z ' + ou, a: Math.round(Math.acos(clamp(z, -1, 1)) / DEG) };
}
// ---------- « Le mien » : le poser, le régler ----------
function mienPoser(R) {
  const o = poseBase(R).o; if (R.uframe) R.uframe.o = o.slice(); else R.uframe = { o: o.slice(), ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] };
  PD.teach = null; PD.tp = []; ufSave();
}
const mienABC = R => rToABC(axVersM(R.uframe.ax));       // [Rz, Ry, Rx]
const MIEN = [['X', 'Origine'], ['Y', 'Origine'], ['Z', 'Origine'], ['Rz', 'Tourné'], ['Rx', 'Basculé'], ['Ry', 'Penché']];
const mienLignes = R => pdIs2D(R) ? [0, 1, 3] : Math.abs(mienABC(R)[1]) > 0.05 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4];     // Ry : seulement s'il vient d'un repère appris en 3 points
const mienVal = (R, i) => i < 3 ? R.uframe.o[i] : mienABC(R)[[0, 2, 1][i - 3]];
function mienJ(R, i) { const J = R.ops[i]; return i < 3 ? { label: MIEN[i][0], unit: 'mm', step: 1, min: J ? Math.min(J.min, 0) : 0, max: J ? Math.max(J.max, 0) : 0 } : { label: MIEN[i][0], unit: '°', step: 0.5, min: i === 5 ? -89 : -180, max: i === 5 ? 89 : 180 }; }
function mienSet(R, i, v) {
  const U = R.uframe;
  if (i < 3) U.o = U.o.map((x, j) => j === i ? v : x);
  else { const a = mienABC(R); a[[0, 2, 1][i - 3]] = v; U.ax = mVersAx(abcToR(...a)); }
}
// Choix du repère : « Le mien » est posé sur la pointe de l'outil la première fois
function repChoisir(R, n) {
  REP.fo = null; PD.frame = n; PD.teach = null; PD.tp = []; PD.msg = null;
  if (n === 'util' && !R.uframe) mienPoser(R);
  padSave();
}

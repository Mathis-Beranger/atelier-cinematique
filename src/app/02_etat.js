// =====================================================================
// 2. État de l'atelier
// =====================================================================
const $ = id => document.getElementById(id);
const _tokC = Object.create(null);
const tok = n => _tokC[n] ?? (_tokC[n] = getComputedStyle(document.documentElement).getPropertyValue(n).trim());
function tokClear() { for (const k in _tokC) delete _tokC[k]; }
// Réglage gardé dans le navigateur (rien ne se passe si le stockage est refusé)
function memoriser(cle, v) { try { localStorage.setItem(cle, v); } catch (e) {} }
const ROBOTS = [R2, R3, SCARA, R6, DELTA], byId = Object.fromEntries(ROBOTS.map(R => [R.id, R]));
// Contrôle des contacts du Delta (poseErr, 01_cinematique.js) : bien plus long que le MGD, et un programme redemande souvent les mêmes postures (plan, lois, trace).
// Le message ne dépend que des quatre cotes et des trois angles : il est gardé par posture exacte. Le calcul lui-même ne change pas.
{
  const exact = DELTA.poseErr, vues = new Map();
  DELTA.poseErr = function (q, F) {
    const k = [this.Rb, this.Rp, this.La, this.Lb, ...q].join(); let e = vues.get(k);
    if (e === undefined) { e = exact.call(this, q, F); if (vues.size > 20000) vues.clear(); vues.set(k, e); }
    return e;
  };
}
ROBOTS.forEach(R => Object.assign(R, DYN[R.id])); DELTA.cycle = true; R2.jog = true;          // vitesses et accélérations maximales des axes (profils de vitesse) ; cycle 25-305-25 du Delta
ROBOTS.forEach(R => Object.assign(R, { q: R.q0.slice(), mode: 'joint', cfg: R.detectCfg(R.q0), target: (R.fk(R.q0).op || []).slice(), err: null, A: null, B: null, traces: [], msg: null, ghostQ: null, rec: [] }));
// Loi de vitesse réglable (section « Loi de vitesse » du pupitre). MoveJ : % du maximum de chaque moteur (100 % d'origine).
// MoveL : vitesse (mm/s) et accélération (mm/s²) de l'outil, [min, max, pas, valeur d'origine] : des ordres de grandeur d'usage courant pour ces robots.
const LAWB = {
  r2: { v: [10, 1000, 10, 250], a: [50, 10000, 50, 1000] }, r3: { v: [10, 1000, 10, 250], a: [50, 10000, 50, 1000] },
  scara: { v: [50, 4000, 50, 1000], a: [250, 40000, 250, 5000] }, r6: { v: [20, 2000, 20, 500], a: [100, 20000, 100, 2500] },
  delta: { v: [100, 8000, 100, 2000], a: [1000, 100000, 1000, 20000] },
};
const lawBound = (R, k) => k === 'vJ' || k === 'aJ' ? [5, 100, 5, 100] : LAWB[R.id][k === 'vL' ? 'v' : 'a'];
// Un seul réglage pour les cinq robots, gardé au rechargement (localStorage). Une valeur jamais touchée reste celle d'origine de chaque robot ;
// une valeur réglée vaut pour tous, ramenée dans les bornes de chacun (500 mm/s réglés sur le Delta donnent 500 mm/s au 6 axes, 1 000 au 2R au plus).
const LAWS = (() => { try { const s = JSON.parse(localStorage.getItem('atelier2-law')); return s && typeof s === 'object' ? s : {}; } catch (e) { return {}; } })();
function applyLaw() { ROBOTS.forEach(R => { R.law = R.law || {}; ['vJ', 'aJ', 'vL', 'aL'].forEach(k => { const [lo, hi, , d] = lawBound(R, k), v = LAWS[k]; R.law[k] = Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : d; }); }); }
function lawSave() { applyLaw(); memoriser('atelier2-law', JSON.stringify(LAWS)); }
applyLaw();
// Points de trajectoire : autant qu'on veut, nommés A, B, C… dans l'ordre (renommés si on en supprime un). R.A et R.B désignent le segment
// affiché dans l'onglet Vitesse (R.seg) : le calcul et les courbes de la loi restent ceux d'un mouvement d'un point à l'autre.
const posName = i => i < 26 ? String.fromCharCode(65 + i) : 'P' + (i + 1);
const posNames = R => R.poses.forEach((p, i) => { p.name = posName(i); });
const segOf = R => clamp(R.seg || 0, 0, Math.max(0, R.poses.length - 2));
ROBOTS.forEach(R => {
  R.poses = []; R.seg = 0;
  const clr = function (v) { if (!v) { this.poses = []; this.seg = 0; } };
  Object.defineProperty(R, 'A', { configurable: true, get() { return this.poses[segOf(this)] || null; }, set: clr });
  Object.defineProperty(R, 'B', { configurable: true, get() { return this.poses.length > 1 ? this.poses[segOf(this) + 1] : null; }, set: clr });
});
let cur = R2, playing = null, hot = null, hoverCfg = null, showWS = false, calcOpen = false, schema = false, ecorche = false, curvesOpen = false, qpOpen = false, chartMode = 'live', qpDrag = false;
R6.cut = 400; DELTA.cut = -650;                                      // hauteur du plan de coupe horizontal de l’espace de travail (mm)
SCARA.grip = 0; SCARA.gripV = 0;                                   // pince du SCARA : 0 = ouverte, 1 = fermée (consigne et valeur animée)
checkRobots(false);                                                 // contrat des robots, une seule fois (jamais dans la boucle de rendu)
function checkRobots(avecDecor) {
  const err = ROBOTS.flatMap(R => robotContractErrors(R, avecDecor));
  if (err.length) throw new Error(err.join('\n'));
}
// Thème : le choix enregistré, sinon la préférence du système
let theme = 'light'; try { const t = localStorage.getItem('atelier2-theme'); theme = t === 'dark' || t === 'light' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) {}
document.documentElement.dataset.theme = theme;
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
// Mouvement AFFICHÉ hors trajectoire : R.qv (et sa vitesse R.qvd) rejoint la consigne R.q ; R.q, le MGD et les tests ne sont jamais touchés.
// Par axe : second ordre à amortissement critique, vitesse bornée à SUIVI.v × vmax et accélération à SUIVI.a × amax. Loin du but, la vitesse
// visée suit la parabole de freinage √(2·aFrein·e) : arrivée sans dépassement, puis accrochage exact. (Bloc testé seul : outils/test_mouvement.py.)
// @mouvement
const SUIVI = { v: 0.8, a: 0.8, frein: 0.5, w: 18, h: 0.004 };     // fractions de vmax / amax ; part de l'accélération au freinage ; pulsation (1/s) ; sous-pas (s)
const GRIP_T = 0.25;                                              // course de la pince, ouverte ↔ fermée (s) : ordre de grandeur d'une pince pneumatique
// Une image de dt secondes. Rend vrai tant que l'affichage n'a pas rejoint la consigne. Saut direct : mouvement réduit (calme), posture
// effacée (R.qv = null), robot qui contrôle ses contacts (R.poseErr, le Delta : seules les postures contrôlées sont affichées).
function suivre(R, dt, calme) {
  if (calme || R.poseErr || !R.qv || !R.qvd || !R.qv.every(Number.isFinite)) { R.qv = R.q.slice(); R.qvd = R.q.map(() => 0); return false; }
  const n = dt > 0 ? Math.ceil(Math.min(dt, 0.1) / SUIVI.h) : 0, h = n ? Math.min(dt, 0.1) / n : 0; let bouge = false;
  R.q.forEach((but, i) => {
    const vm = R.vmax[i] * SUIVI.v, am = R.amax[i] * SUIVI.a, J = R.joints[i]; let x = R.qv[i], v = R.qvd[i];
    for (let k = 0; k < n && (x !== but || v); k++) {
      const e = but - x, d = Math.abs(e), vise = Math.sign(e) * Math.min(vm, SUIVI.w * d / 2, Math.sqrt(2 * SUIVI.frein * am * d));
      v = clamp(v + clamp(2 * SUIVI.w * (vise - v), -am, am) * h, -vm, vm); x += v * h;
      const reste = but - x;
      if (Math.abs(v) <= am * h / 4 && (Math.abs(reste) <= am * h * h / 4 || reste * e < 0)) { x = but; v = 0; }      // accrochage assez fin pour ne pas être un à-coup
      const c = clamp(x, Math.min(J.min, but), Math.max(J.max, but)); if (c !== x) { x = c; v = 0; }      // consigne inversée en plein élan : jamais au-delà d'une butée
    }
    R.qv[i] = x; R.qvd[i] = v; if (x !== but || v) bouge = true;
  });
  return bouge;
}
// Loi de la course : degré 5 (vitesse et accélération nulles aux deux bouts), u de 0 à 1
const pinceLoi = (de, a, u) => u >= 1 - 1e-9 ? a : u <= 0 ? de : de + (a - de) * u * u * u * (10 - 15 * u + 6 * u * u);
// Pince hors programme : R.gripV va vers R.grip en GRIP_T. Une valeur imposée ailleurs (atelier ouvert, remis) relance la course depuis elle.
function pinceSuivre(R, dt, calme) {
  if (calme || R.gripV === R.grip) { R.gripV = R.grip; R.gripA = null; return false; }
  let A = R.gripA; if (!A || A.a !== R.grip || A.v !== R.gripV) A = R.gripA = { de: R.gripV, a: R.grip, t: 0, v: R.gripV };
  if (dt > 0) A.t += Math.min(dt, 0.1);
  R.gripV = A.v = pinceLoi(A.de, A.a, A.t / GRIP_T);
  return R.gripV !== R.grip;
}
// @fin-mouvement
const LEVELS = [['decouverte', 'Sans formules'], ['lycee', 'Avec formules'], ['sup', 'Approfondi']];
let level = 'lycee'; try { const l = localStorage.getItem('atelier2-level'); if (LEVELS.some(x => x[0] === l)) level = l; } catch (e) {}
function fr(v, d = 1) { if (Math.abs(v) < Math.pow(10, -d) / 2) v = 0; return v.toFixed(d).replace('.', ',').replace('-', '−'); }
const frInt = v => (v < -0.5 ? '−' : '') + Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const sub = l => l.replace(/^(\D+)(\d+)$/, '$1<sub>$2</sub>');
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// MGD qui ne lève jamais d'exception et ne rend jamais undefined : si fk échoue (Delta aux paramètres extrêmes), on rend la dernière pose valide
// (R.lastF). Pour R2, SCARA et R6, fk ne rend jamais d'erreur : c'est exactement R.fk(q).
function fkSafe(R, q) {
  const f = fkOK(R, q);
  if (!f.err) { R.lastF = f; return f; }
  return R.lastF || { op: R.ops.map(() => 0), tip: [0, 0, 0] };
}
// Déplace un ou plusieurs angles (edit modifie R.q) : refusé si le MGD échoue sur la nouvelle posture. Dans ce cas q retrouve sa dernière valeur valide
// et le message du MGD va dans R.err, affiché comme un refus du MGI en mode opérationnel. Rend vrai si le déplacement est accepté.
function tryQ(R, edit) {
  const keep = R.q.slice(); edit(R.q);
  const f = fkOK(R, R.q); if (!f.err) { R.err = null; return true; }
  for (let k = 0; k < keep.length; k++) R.q[k] = keep[k];
  R.err = f.err; return false;
}
// Posture changée directement : en mode opérationnel, la cible et la configuration la suivent
function cibleSuit(R) { if (R.mode === 'op') { R.target = fkSafe(R, R.q).op.slice(); R.cfg = R.detectCfg(R.q); } }
// Place le robot sur la posture q (copiée)
function poserQ(R, q) { R.q = q.slice(); R.err = null; cibleSuit(R); }
const tipOf = R => fkSafe(R, R.q).tip;
const allCfgs = R => R.cfgDefs.reduce((l, d) => l.flatMap(c => d.options.map(o => ({ ...c, [d.key]: o.v }))), [{}]);
const sameCfg = (a, b) => Object.keys(a).every(k => a[k] === b[k]);
const validCfgs = (R, target) => allCfgs(R).filter(c => solveIK(R, target, c, R.q).q);
function solveCurrent(R) { const res = solveIK(R, R.target, R.cfg, R.q); if (res.q) { R.q = res.q; R.err = null; } else R.err = res.err; }
function setMode(R, m) {
  if (R.mode === m) return;
  if (m === 'op') { const f = fkOK(R, R.q); if (f.err) { R.err = f.err; return; } }   // posture impossible : on reste en articulaire, avec le message
  R.mode = m; R.err = null; R.msg = null; hot = null; hoverCfg = null;
  cibleSuit(R);
  if (R === cur) buildPanel(R);
}

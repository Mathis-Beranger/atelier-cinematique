// =====================================================================
// 4. Trajectoires MoveJ / MoveL
// =====================================================================
// Trace d'une trajectoire : postures qs, poses, longueur, et sa loi horaire law (timeLaw, ou cycleLaw pour le cycle du Delta).
// others : durée du même chemin avec les deux autres profils, pour comparer sans relancer.
function makeTrace(R, qs, kind, label, law, others, fail) {
  const fks = qs.map(q => fkOK(R, q)), pts = fks.map(f => f.tip), xs = fks.map(f => f.op), cum = [0]; let len = 0;
  for (let i = 1; i < pts.length; i++) { len += dist(pts[i], pts[i - 1]); cum.push(len); }
  law.xs = law.samples.map(s => { const f = R.fk(s.q); return (f.err ? fkSafe(R, s.q) : f).op; });      // poses de l'outil aux instants de la loi horaire (courbes) : les contacts du chemin sont déjà contrôlés (fks)
  return { kind, label, qs, pts, xs, cum, len, fail, progress: 0, law, others, tNow: 0 };
}
// Durée du même chemin avec les deux autres profils : loi(p) rend la loi horaire du profil p
const autresProfils = loi => Object.keys(PROFILES).filter(p => p !== profile).map(p => [p, loi(p).T]);
// Postures des morceaux mises bout à bout (chaque morceau commence là où finit le précédent)
const boutABout = legs => legs[0].concat(...legs.slice(1).map(l => l.slice(1)));
function startPlay(R, plan, kind) {
  const qs = plan.qs, bad = qs.map(q => fkOK(R, q)).find(f => f.err);
  // Aucune pose, ou un point impossible : trajectoire refusée avec un message, sans rien lancer (les plans en tiennent compte déjà ; ceci est la garde)
  if (!qs.length || bad) { R.msg = { bad: true, text: `<b>Trajectoire impossible.</b> ${bad ? bad.err : plan.fail ? plan.fail.msg : 'Le point de départ n’est pas atteignable.'}` }; refresh(); return; }
  const others = autresProfils(p => timeLaw(R, qs, p, kind));
  lawKind = kind;
  play(R, makeTrace(R, qs, kind, kind === 'J' ? 'MoveJ' : 'MoveL', timeLaw(R, qs, profile, kind), others, plan.fail));
}
// Lecture en temps réel, au ralenti si le mouvement dure moins de 1,2 s (pour qu'on le voie) ; le ralenti est annoncé.
// Même durée quand le système réduit les animations (CALM) : comparer les durées est le sujet des leçons, ce n'est pas une décoration.
function play(R, trace) {
  if (R.estop) { R.msg = { bad: true, text: '<b>Arrêt d’urgence enclenché</b> : réarme-le avec le bouton rouge du pupitre avant de lancer un mouvement.' }; refresh(); return; }
  if (R.mode === 'joint') R.err = null;
  JOG.dir = null; NULLRUN = null;
  R.traces = R.traces.filter(t => t.kind !== trace.kind); R.traces.push(trace); R.msg = null; rebuildTraces(R); chartMode = 'compare';
  const T = trace.law.T; trace.slow = Math.max(1, 1.2 / Math.max(T, 1e-3));
  playing = { R, trace, t0: performance.now(), dur: Math.max(1, T * trace.slow * 1000) };
  refresh();
}
function stepPlay(now) {
  const P = playing, R = P.R, tr = P.trace, S = tr.law.samples, p = Math.min(1, (now - P.t0) / P.dur), t = p * tr.law.T, nn = tr.qs.length - 1;
  let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (S[mid].t <= t) lo = mid; else hi = mid; }      // instant t dans la loi horaire
  const a = S[lo], b = S[hi], f = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  R.q = a.q.map((v, k) => v + (b.q[k] - v) * f); tr.progress = Math.min(nn, a.gi + (b.gi - a.gi) * f); tr.tNow = t;
  if (tr.via && tr.law.starts) { let i = 0; while (i + 1 < tr.law.starts.length && tr.law.starts[i + 1] <= t) i++; R.seg = i; }     // l'onglet Vitesse suit le segment en cours
  if (P.prog) prgTick(R, P, lo);
  if (p >= 1) {
    R.q = tr.qs[nn].slice(); R.qv = null; tr.progress = nn; tr.tNow = tr.law.T; playing = null;      // qv = null : la fin d'une trajectoire n'est pas lissée
    if (P.prog) prgTick(R, P, S.length - 1);
    if (R.mode === 'op') { cibleSuit(R); R.err = null; }
    const key = tr.kind + ':' + tr.law.prof; R.played = R.played || {}; R.played[key] = (R.played[key] || 0) + 1;     // pour les leçons
    const L = tr.law, lim = L.lim ? ` (limité par ${L.lim.kind === 'vitesse' ? 'la vitesse' : 'l’accélération'} ${L.lim.tool ? 'de l’outil' : 'de ' + sub(R.joints[L.lim.axe].label)})` : '';
    const time = `${PROFILES[L.prof]} : <b>${fr(L.T, 2)} s</b>${lim}${tr.others && tr.others.length ? ' · ' + tr.others.map(([pr, T]) => `${PROFILES[pr]} : ${fr(T, 2)} s`).join(' · ') : ''}${tr.slow > 1.05 ? ` · vu au ralenti ×${fr(tr.slow, 1)}` : ''}.`;
    if (tr.kind === 'P') prgDone(R, tr);
    else if (tr.fail) R.msg = { bad: true, text: `<b>${tr.label} interrompu${tr.fail.seg ? ' entre ' + tr.fail.seg : ''} à ${Math.round(tr.fail.t * 100)} %${tr.fail.seg ? ' du segment' : ''}.</b> ${tr.fail.msg}` };
    else if (tr.kind === 'C') R.msg = { text: `<b>${tr.label}</b>, aller et retour avec arrêt à chaque coin, ${time}` };
    else if (tr.via) { const d = R.poses.slice(1, tr.via.length).reduce((s, p, i) => s + dist(R.poses[i].tip, p.tip), 0); R.msg = { text: `<b>${tr.label} ${tr.via.join(' → ')}</b>, arrêt à chaque point, ${time} L’outil a parcouru ${frInt(tr.len)} mm pour ${frInt(d)} mm en ligne droite d’un point à l’autre.` }; }
    else { const dAB = R.A && R.B ? dist(R.A.tip, R.B.tip) : 0, other = R.traces.find(t => t !== tr && !t.fail && t.kind !== 'C'); R.msg = { text: `<b>${tr.label}</b>, ${time} L’outil a parcouru ${frInt(tr.len)} mm pour ${frInt(dAB)} mm à vol d’oiseau.${other ? ` ${other.label} : ${frInt(other.len)} mm.` : ''}` }; }
  }
  if (R === cur) refresh();
}
// Cycle de référence des robots de prise et dépose (Delta) : monter de 25 mm, traverser 305 mm, descendre de 25 mm, puis revenir.
// Six MoveL avec arrêt à chaque coin (un contrôleur réel arrondit les coins et va plus vite). Le cycle est centré sur l'axe, à la hauteur actuelle
// de la plateforme ramenée entre −850 et −500 mm (cœur de l'espace de travail).
function planCycle(R) {
  const P0 = fkSafe(R, R.q).op, z = clamp(Math.round(P0[2] / 10) * 10, -850, -500), A = [-152.5, 0, z], B = [152.5, 0, z], up = p => [p[0], p[1], p[2] + 25];
  const wp = [A, up(A), up(B), B, up(B), up(A), A], s0 = solveIK(R, A, {}, R.q);
  if (s0.err) return { err: `Le départ du cycle (X = −152, Z = ${frInt(z)} mm) n’est pas atteignable : ${s0.err}` };
  const legs = []; let q = s0.q;
  for (let k = 0; k + 1 < wp.length; k++) {
    const pl = planL(R, { q, op: wp[k], cfg: {} }, { op: wp[k + 1] }); if (pl.fail) return { err: pl.fail.msg };
    legs.push(pl.qs); q = pl.qs[pl.qs.length - 1];
  }
  return { legs, z };
}
// Loi horaire d'un chemin en plusieurs morceaux, chacun parcouru avec arrêt (vitesse nulle à chaque coin) ; gi = indice dans les postures mises bout à bout
// starts : instant de départ de chaque morceau ; lim : ce qui limite le morceau limLeg (par défaut le plus long)
function cycleLaw(R, legs, prof, kind = 'L', limLeg) {
  const samples = [], starts = []; let t0 = 0, g0 = 0, lim = null, tm = -1;
  legs.forEach((qs, k) => { const L = timeLaw(R, qs, prof, kind); starts.push(t0); L.samples.forEach((s, j) => { if (k && !j) return; samples.push({ ...s, t: s.t + t0, gi: s.gi + g0 }); }); t0 += L.T; g0 += qs.length - 1; if (limLeg === undefined ? L.T > tm : k === limLeg) { lim = L.lim; tm = L.T; } });
  return { T: t0, prof, samples, lim, starts };
}
// MoveJ ou MoveL à travers tous les points posés, dans l'ordre, avec arrêt à chacun. Deux points : le mouvement simple, comme avant.
function runChain(R, k) {
  const P = R.poses, nm = k === 'J' ? 'MoveJ' : 'MoveL';
  if (P.length < 2) { R.msg = { bad: true, text: P.length ? 'Pose au moins un deuxième point : déplace le robot, puis « + Poser B ».' : 'Pose d’abord au moins deux points : « + Poser A », déplace le robot, puis « + Poser B ».' }; refresh(); return; }
  if (P.length === 2) { R.seg = 0; startPlay(R, k === 'J' ? planJ(R, P[0], P[1]) : planL(R, P[0], P[1]), k); return; }
  const legs = [], via = [P[0].name]; let q = P[0].q, fail = null;
  for (let i = 0; i + 1 < P.length; i++) {
    const pl = k === 'J' ? planJ(R, { ...P[i], q }, P[i + 1]) : planL(R, { ...P[i], q, cfg: R.detectCfg(q) }, P[i + 1])      // posture réelle à l'arrivée du segment d'avant, pas celle apprise avec le point
     , seg = `${P[i].name} et ${P[i + 1].name}`;
    if (pl.qs.length < 2) { fail = { t: 0, seg, msg: pl.fail ? pl.fail.msg : '' }; break; }
    legs.push(pl.qs); q = pl.qs[pl.qs.length - 1];
    if (pl.fail) { fail = { t: pl.fail.t, seg, msg: pl.fail.msg }; break; }
    via.push(P[i + 1].name);
  }
  if (!legs.length) { R.msg = { bad: true, text: `<b>${nm} impossible entre ${P[0].name} et ${P[1].name}.</b> ${fail && fail.msg ? fail.msg : ''}` }; refresh(); return; }
  const qs = boutABout(legs), bad = qs.map(x => fkOK(R, x)).find(f => f.err);
  if (bad) { R.msg = { bad: true, text: `<b>Trajectoire impossible.</b> ${bad.err}` }; refresh(); return; }
  lawKind = k; R.seg = 0;
  const tr = makeTrace(R, qs, k, nm, cycleLaw(R, legs, profile, k), autresProfils(p => cycleLaw(R, legs, p, k)), fail);
  tr.via = via; play(R, tr);
}
function runCycle(R) {
  const c = planCycle(R);
  if (c.err) { R.msg = { bad: true, text: `<b>Cycle impossible.</b> ${c.err}` }; refresh(); return; }
  play(R, makeTrace(R, boutABout(c.legs), 'C', 'Cycle 25-305-25', cycleLaw(R, c.legs, profile, 'L', 1), autresProfils(p => cycleLaw(R, c.legs, p, 'L', 1))));
}

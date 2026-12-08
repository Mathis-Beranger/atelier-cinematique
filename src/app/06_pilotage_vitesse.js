// =====================================================================
// 4 bis. Pilotage en vitesse (2R, 3R) et mouvement interne (3R)
// =====================================================================
// Comme au pupitre d'un vrai robot : tant qu'une flèche est enfoncée, l'outil est commandé à la vitesse Ẋ (mm/s) et le robot en déduit les vitesses
// des moteurs, q̇ = J♯·Ẋ : J♯ = J⁻¹ (J⁺ pour le 3R) en mode « exact », pseudo-inverse amortie de paramètre λ (mm) en mode « moindres carrés amortis ».
// Chaque moteur a une vitesse maximale (R.vmax) : si l'un la dépasserait, toutes les vitesses sont réduites dans la même proportion
// (la direction dans l'espace articulaire est gardée, l'outil ralentit). 3R, « espace nul » coché : q̇ += (I − J⁺J)·q̇₀, q̇₀ ramenant chaque axe vers le milieu de sa course.
// dir : direction commandée [dx, dy], ou 'out' / 'in' (s'éloigner de la base ou s'en rapprocher, recalculé à chaque image). seen : ce que les leçons attendent.
const JOG = { dir: null, v: 100, meth: 'exact', lam: 40, nul: false, info: null, seen: {} };
let jogOpen = false, profile = 'trap', NULLRUN = null;
function jogStep(R, dt) {
  // Sous-pas : au plus 0,5° par axe à la fois, jacobienne recalculée à chaque sous-pas (sinon, près du bras tendu, un pas trop grand franchirait la singularité)
  const tip = R.fk(R.q).op; let I = null, n = 1;
  for (let k = 0; k < n; k++) {
    const x = R.fk(R.q).op, r = Math.hypot(x[0], x[1]) || 1, d = JOG.dir === 'out' ? [x[0] / r, x[1] / r] : JOG.dir === 'in' ? [-x[0] / r, -x[1] / r] : JOG.dir;
    const J = jacXY(R, R.q), s = sv2(J), lam = JOG.meth === 'dls' ? JOG.lam : 0, Js = dlsInv(J, lam), xd = [d[0] * JOG.v, d[1] * JOG.v];
    let qd = Js ? mulJs(Js, xd).map(v => v / DEG) : R.q.map(() => 0);                                   // °/s
    if (JOG.nul && R.redundant) { const w = nullProj(J, limitsInfo(R, R.q).pull.map(v => v * DEG)); qd = qd.map((v, i) => v + w[i] / DEG * 1.5); }
    const raw = Math.max(...qd.map((v, i) => Math.abs(v) / R.vmax[i])), want = qd.slice();
    if (raw > 1) qd = qd.map(v => v / raw);
    if (k === 0) n = clamp(Math.ceil(Math.max(...qd.map(Math.abs)) * dt / 0.5), 1, 40);
    const step = dt / n, q1 = R.q.map((v, i) => clamp(v + qd[i] * step, R.joints[i].min, R.joints[i].max)), stop = q1.findIndex((v, i) => Math.abs(v - (R.q[i] + qd[i] * step)) > 1e-9);
    R.q = q1; I = { xd, want, raw, s, lam, stop, sing: !Js };
  }
  const x1 = R.fk(R.q).op, xr = [(x1[0] - tip[0]) / dt, (x1[1] - tip[1]) / dt], vr = Math.hypot(xr[0], xr[1]);
  const dev = vr > 1e-6 ? Math.acos(clamp((xr[0] * I.xd[0] + xr[1] * I.xd[1]) / (vr * JOG.v), -1, 1)) / DEG : 0;
  JOG.info = { ...I, xr, dev, ratio: vr / JOG.v, t: performance.now() };
  if (I.raw > 1 && JOG.meth === 'exact') JOG.seen.sat = true;
  if (JOG.meth === 'dls' && I.s[1] < 0.15 * I.s[0] && I.raw <= 1) JOG.seen.dls = true;
  if (JOG.nul && R.redundant) JOG.seen.nul = (JOG.seen.nul || 0) + dt;
}
// « Éloigner des butées » (3R) : descente du critère H projetée sur l'espace nul, q̇ = (I − J⁺J)·q̇₀, plus une petite correction J⁺·(x visé − x)
// qui empêche la pointe de dériver (erreurs d'intégration). S'arrête quand plus rien ne bouge : H est minimal le long du mouvement interne (minimum local, pas forcément global).
function nullStep(R, dt) {
  const N = NULLRUN, J = jacXY(R, R.q), w = nullProj(J, limitsInfo(R, R.q).pull.map(v => v * DEG)).map(v => v / DEG * 1.5), f = R.fk(R.q).op, Jp = dlsInv(J, 0);
  const e = Jp ? mulJs(Jp, [(N.xy[0] - f[0]) * 5, (N.xy[1] - f[1]) * 5]).map(v => v / DEG) : w.map(() => 0);
  let qd = w.map((v, i) => v + e[i]); const raw = Math.max(...qd.map((v, i) => Math.abs(v) / R.vmax[i])); if (raw > 0.5) qd = qd.map(v => v * 0.5 / raw);   // à mi-vitesse au plus : on voit le bras glisser
  R.q = R.q.map((v, i) => clamp(v + qd[i] * dt, R.joints[i].min, R.joints[i].max)); N.t += dt;
  if (Math.max(...w.map(Math.abs)) < 0.3 || N.t > 8) { NULLRUN = null; R.optimDone = true; const L = limitsInfo(R, R.q); R.msg = { text: `<b>Mouvement interne terminé.</b> H est passé de ${fr(N.H0, 2)} à ${fr(L.H, 2)}, la marge la plus faible de ${fr(N.m0, 0)}° à ${fr(L.marge, 0)}°. La pointe a bougé de ${fr(dist(R.fk(R.q).op.slice(0, 2), N.xy), 1)} mm.` }; }
}
// Une image de mouvement commandé (pilotage en vitesse ou mouvement interne) : rend vrai s'il y en a eu un
function stepMotion(dt) {
  const R = cur, jog = JOG.dir && R.jog, nul = NULLRUN && NULLRUN.R === R;
  if (playing || !(jog || nul) || !(dt > 0)) return false;
  if (jog) jogStep(R, dt); else nullStep(R, dt);
  R.err = null; if (R.mode === 'op') { R.target = R.fk(R.q).op.slice(); R.cfg = R.detectCfg(R.q); }
  refresh(); return true;
}
// Curseur φ du 3R : même pointe, autre orientation du dernier segment (coude gardé). Refusé, avec la raison, si une butée l'interdit.
function setPhi(R, phi) {
  const f = R.fk(R.q).op, res = solveIK(R, [f[0], f[1], phi], { ...R.detectCfg(R.q), strict: true }, R.q);
  if (res.err) { R.redMsg = res.err; return; }
  R.redMsg = null; R.q = res.q; R.err = null; if (R.mode === 'op') { R.target = [f[0], f[1], phi]; R.cfg = R.detectCfg(R.q); }
}
const redHTML = R => !R.redundant ? '' : `<section class="blk x red" id="redbox"><div class="redh"><b>Mouvement interne</b><small>l’espace nul de J</small></div>
    <div class="row"><label for="phi">φ</label><input type="range" id="phi" min="-180" max="180" step="1" aria-label="Orientation du dernier segment, φ = θ₁ + θ₂ + θ₃"><output class="num" id="phi-o"></output></div>
    <div class="redbar"><button type="button" class="btn" id="optbtn">Éloigner des butées</button><span id="marge"></span></div>
    <p class="foldnote" id="redmsg"></p></section>`;
const jogHTML = R => !R.jog ? '' : `<details class="fold" id="jogbox" ${jogOpen ? 'open' : ''}><summary>Pilotage en vitesse <small>Ẋ → q̇, près des singularités</small></summary>
    <div class="jog"><div class="jogpad" role="group" aria-label="Direction de la vitesse de l’outil : maintenir enfoncé">
      <button type="button" class="jk" data-jd="0,1" style="grid-area:1/2" aria-label="Vers +y">↑</button><button type="button" class="jk" data-jd="-1,0" style="grid-area:2/1" aria-label="Vers −x">←</button>
      <span class="jc" style="grid-area:2/2">Ẋ</span><button type="button" class="jk" data-jd="1,0" style="grid-area:2/3" aria-label="Vers +x">→</button><button type="button" class="jk" data-jd="0,-1" style="grid-area:3/2" aria-label="Vers −y">↓</button></div>
      <div class="jogbars" id="jogbars" aria-live="off"></div></div>
    <div class="jograd"><button type="button" class="jk wide" data-jd="out">Éloigner de la base</button><button type="button" class="jk wide" data-jd="in">Rapprocher de la base</button></div>
    <div class="row" style="--c:var(--x)"><label for="jogv">v</label><input type="range" id="jogv" min="10" max="300" step="10" aria-label="Vitesse commandée de l’outil"><output class="num" id="jogv-o"></output></div>
    <div class="seg mini" role="group" aria-label="Calcul des vitesses des moteurs"><button type="button" data-jm="exact">${R.redundant ? 'J⁺ exacte' : 'J⁻¹ exacte'}</button><button type="button" data-jm="dls">Moindres carrés amortis</button></div>
    <div class="row" id="lamrow" style="--c:var(--x)"><label for="jlam">λ</label><input type="range" id="jlam" min="0" max="120" step="1" aria-label="Amortissement λ"><output class="num" id="jlam-o"></output></div>
    ${R.redundant ? '<label class="chk"><input type="checkbox" id="jognul"> Espace nul : s’éloigner des butées en chemin</label>' : ''}
    <p class="foldnote" id="jognote"></p></details>`;
// Mise à jour du mouvement interne, du pilotage en vitesse et du profil (appelée par refresh)
function syncMotionUI(R) {
  const busy = !!playing;
  qa('[data-prof]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.prof === profile); b.disabled = busy; });
  if ($('runC')) $('runC').disabled = busy;
  const rng = (el, v, lo) => { const pc = x => clamp((x - el.min) / (el.max - el.min), 0, 1) * 100; el.style.setProperty('--lo', Math.min(pc(lo), pc(v)) + '%'); el.style.setProperty('--hi', Math.max(pc(lo), pc(v)) + '%'); el.style.setProperty('--z', pc(lo) + '%'); };
  if ($('phi')) {
    const phi = R.fk(R.q).op[2], el = $('phi'), L = limitsInfo(R, R.q);
    if (document.activeElement !== el && Math.abs(+el.value - phi) > 0.5) el.value = Math.round(phi); rng(el, +el.value, 0); el.disabled = busy;
    $('phi-o').textContent = fr(phi, 0) + '°'; $('optbtn').disabled = busy || !!NULLRUN;
    $('marge').innerHTML = `marge aux butées <b>${fr(L.marge, 0)}°</b> (${sub(R.joints[L.axe].label)}) · H = ${fr(L.H, 2)}`;
    const m = R.redMsg || 'φ = θ₁ + θ₂ + θ₃, l’orientation du dernier segment. Change-la : le bras bouge, la pointe reste sur place.';
    if ($('redmsg').innerHTML !== m) $('redmsg').innerHTML = m; $('redmsg').classList.toggle('bad', !!R.redMsg);
  }
  if (!$('jogbox')) return;
  $('jogv').value = JOG.v; $('jogv-o').textContent = JOG.v + ' mm/s'; rng($('jogv'), JOG.v, 10);
  qa('[data-jm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.jm === JOG.meth));
  $('lamrow').hidden = JOG.meth !== 'dls'; $('jlam').value = JOG.lam; $('jlam-o').textContent = JOG.lam + ' mm'; rng($('jlam'), JOG.lam, 0);
  if ($('jognul')) $('jognul').checked = JOG.nul;
  qa('[data-jd]').forEach(b => { b.disabled = busy; b.classList.toggle('on', String(JOG.dir) === b.dataset.jd); });
  const I = JOG.info && performance.now() - JOG.info.t < 400 ? JOG.info : null;
  // Jauges : vitesse que chaque moteur DEVRAIT prendre, en % de son maximum (au-delà de 100 % : saturation, le robot ralentit)
  const bars = R.joints.map((Jt, i) => {
    const pc = I ? Math.abs(I.want[i]) / R.vmax[i] * 100 : 0, w = Math.min(100, pc / 2);
    return `<div class="jb${pc > 100 ? ' over' : ''}"><span>${sub(Jt.label)}</span><i><b style="width:${w.toFixed(1)}%"></b><u></u></i><em class="num">${I ? (pc > 999 ? '> 999' : fr(pc, 0)) + ' %' : '–'}</em></div>`;
  }).join('');
  if ($('jogbars').innerHTML !== bars) $('jogbars').innerHTML = bars;
  const inv = R.redundant ? 'J⁺' : 'J⁻¹', note = !I ? `Maintiens une flèche : l’outil est commandé à ${JOG.v} mm/s dans cette direction, le robot calcule q̇ = ${JOG.meth === 'dls' ? 'J♯' : inv}·Ẋ. Jauges : vitesse demandée à chaque moteur, en % de son maximum.`
    : I.sing ? `<b>J n’est pas inversible</b> (σ₂ = 0) : ${inv} n’existe pas, le robot ne sait plus calculer q̇. Les moindres carrés amortis, eux, répondent toujours.`
    : `σ₂ / σ₁ = <b>${fr(I.s[1] / I.s[0], 2)}</b> (0 : singularité) · ${I.raw > 1 ? `moteurs à <b>${fr(I.raw * 100, 0)} %</b> de leur maximum : tout est ralenti, ` : ''}l’outil avance à <b>${fr(I.ratio * 100, 0)} %</b> de v${I.dev > 1 ? `, dévié de <b>${fr(I.dev, 0)}°</b>` : ''}.${I.stop >= 0 ? ` ${sub(R.joints[I.stop].label)} est en butée.` : ''}`;
  if ($('jognote').innerHTML !== note) $('jognote').innerHTML = note;
}

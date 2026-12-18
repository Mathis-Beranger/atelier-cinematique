// =====================================================================
// 6 quinquies. Écran principal : le bandeau de trois cartes (les moteurs, l'outil, la trajectoire A → B), les pastilles de la scène
// (vues, guide en quatre étapes, colonne de droite : affichage, jauge de singularité, essais en un clic), le menu Plus, le panneau des ateliers
// =====================================================================
// Les deux premières cartes sont actives ensemble : un curseur bleu passe en articulaire (MGD), un curseur orange en opérationnel (MGI).
// Le pupitre complet (#panel), la télécommande (#pad) et le programme (#drawer) restent construits comme avant : ils s'ouvrent depuis Plus ou les ateliers.
let ellOn = false, essaiCur = null, tourI = -1;
const BD = { key: '', jog: null, next: [], nextT: 0, sg: '', es: '', dragSeen: false, rows: {}, chips: [], trBtns: [], act: null, sgDom: null };
const PHI_J = { label: 'φ', unit: '°', min: -180, max: 180, step: 0.5 };     // 3R : orientation du dernier segment (mouvement interne)
const qsa = s => [...document.querySelectorAll(s)];
const bdUnit = J => J.unit === '°' ? '°' : 'mm';
function bdRow(sp, J, i) {
  const nm = J.label.replace(/(\d)$/, ' $1');
  return `<div class="dk row" data-sp="${sp}" data-i="${i}"><label for="bd-${sp}-${i}">${sp === 'q' ? `<i class="bn">${i + 1}</i>` : ''}<span>${sub(J.label)}</span></label>`
    + `<button type="button" class="jb" data-jog="-1" aria-label="${nm} : moins (maintenir pour avancer)" title="Maintenir pour avancer pas à pas">−</button>`
    + `<input type="range" id="bd-${sp}-${i}" min="${J.min}" max="${J.max}" step="${J.step}" aria-label="${nm}">`
    + `<button type="button" class="jb" data-jog="1" aria-label="${nm} : plus (maintenir pour avancer)" title="Maintenir pour avancer pas à pas">+</button>`
    + `<span class="vv"><input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" id="bd-${sp}-${i}-v" aria-label="${nm} : saisie au clavier"><u>${bdUnit(J)}</u><em></em></span></div>`;
}
const bdVal = (R, sp, i) => sp === 'q' ? R.q[i] : sp === 'x' ? (R.mode === 'op' ? R.target : fkSafe(R, R.q).op)[i] : wrap180(fkSafe(R, R.q).op[2]);
const bdJ = (R, sp, i) => sp === 'q' ? R.joints[i] : sp === 'x' ? R.ops[i] : PHI_J;
// Construit les cartes quand le robot change (pas à chaque changement de mode : on ne détruit pas un curseur qu'on tient)
function bandBuild(R) {
  const key = [R.id, R.joints.length, R.ops.length, R.cycle ? 1 : 0].join('|');
  if (BD.key === key) return; BD.key = key; bdJogStop(); BD.next = []; essaiCur = null; BD.es = ''; BD.sg = ''; BD.cmp = null;
  const n = Math.max(R.joints.length, R.ops.length + (R.redundant ? 1 : 0)), dense = n >= 4;
  document.body.dataset.rows = n;
  const cq = $('bc-q'), cx = $('bc-x'), ct = $('bc-tr'), cf = R.cfgDefs;
  cq.className = 'bcard q' + (dense ? ' dense' : ''); cx.className = 'bcard x' + (dense ? ' dense' : '');
  cq.innerHTML = `<div class="bc-h"><span class="k">q</span><span><b>Les moteurs</b><small>règle un angle, l’outil suit (MGD)</small></span></div>
    <div class="bc-rows">${R.joints.map((J, i) => bdRow('q', J, i)).join('')}</div>
    <p class="bc-f">Maintiens − ou + pour avancer pas à pas, comme avec la télécommande.</p>`;
  const chips = d => d.options.map(o => `<button type="button" class="chip" data-key="${d.key}" data-v="${o.v}">${o.label}</button>`).join('');
  cx.innerHTML = `<div class="bc-h"><span class="k">X</span><span><b>L’outil</b><small>règle la pose, le robot trouve ses angles (MGI)</small></span>${cf.length === 1 ? `<span class="bc-cfg" role="group" aria-label="${cf[0].label}">${cf[0].label}${chips(cf[0])}</span>` : ''}</div>
    ${cf.length > 1 ? `<div class="bc-cfg2">${cf.map(d => `<span role="group" aria-label="${d.label}">${d.label}${chips(d)}</span>`).join('')}</div>` : ''}
    <div class="bc-rows">${ordOf(R, R.ops).map(i => bdRow('x', R.ops[i], i)).join('')}${R.redundant ? bdRow('p', PHI_J, 0) : ''}</div>
    <p class="bc-f">Hors d’atteinte, l’outil s’arrête au bord ; un repère rouge montre la cible.</p>`;
  ct.innerHTML = `<div class="bc-h"><span class="k" aria-hidden="true"><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4.5 14.5C6 7.5 11 5.5 15.5 5.5"/><circle cx="4.5" cy="14.5" r="1.9" fill="currentColor" stroke="none"/><circle cx="15.5" cy="5.5" r="1.9" fill="currentColor" stroke="none"/></svg></span><span><b>Trajectoire A → B</b><small>deux points, deux façons d’y aller</small></span>${R.cycle ? '<button type="button" class="link" id="trCy" title="Cycle de référence des robots de prise et dépose : monter de 25 mm, traverser 305 mm, redescendre, puis revenir">Cycle 25-305-25</button>' : ''}</div>
    <div class="tr-ab">${['A', 'B'].map((nm, k) => `<div class="tr-p"><i>${nm}</i><span><b id="tr-${k}"></b><button type="button" class="link" data-take="${k}" title="Le point ${nm} prend la pose actuelle du robot">prendre la pose actuelle</button></span></div>`).join('')}</div>
    <div class="tr-go"><button type="button" id="trJ" title="Les moteurs vont tout droit de A à B, chacun à son rythme, et arrivent ensemble">▶ MoveJ</button><button type="button" id="trL" title="L’outil va en ligne droite de A à B">▶ MoveL</button><button type="button" id="trC" title="MoveJ, puis MoveL : les deux traces restent pour comparer">▶ Comparer les deux</button></div>
    <div class="tr-leg" id="tr-leg"><span class="q"><i></i><b>MoveJ</b> les angles vont tout droit, l’outil fait une courbe</span><span class="x"><i></i><b>MoveL</b> l’outil va tout droit, les angles font des courbes</span></div>
    <div class="tr-cmp" id="tr-cmp" hidden></div>
    <div class="tr-run" id="tr-run" hidden><div class="tr-bar"><i id="tr-bi"></i></div><div class="tr-st"><span id="tr-s1"></span><span id="tr-s2"></span></div></div>
    <p class="tr-msg" id="tr-msg" aria-live="polite"></p>`;
  const n2 = R.joints.length; $('sleg-q').textContent = n2 === 2 ? 'moteurs 1 et 2' : `moteurs 1 à ${n2}`;
  BD.rows = {};
  qsa('#band .dk').forEach(row => {
    const k = `${row.dataset.sp}-${row.dataset.i}`;
    BD.rows[k] = { row, el: $(`bd-${k}`), nb: $(`bd-${k}-v`), jbs: [...row.querySelectorAll('.jb')], em: row.querySelector('em'), lo: '', hi: '', z: '' };
  });
  BD.chips = [...cx.querySelectorAll('.chip')];
  BD.trBtns = [$('trJ'), $('trL'), $('trC'), ...ct.querySelectorAll('[data-take]'), $('trCy')].filter(Boolean);
  BD.tr0 = $('tr-0'); BD.tr1 = $('tr-1'); BD.trMsg = $('tr-msg');
  if (window.layoutSync) layoutSync();
}
// Une ligne : curseur, saisie, pastille « butée » ou « tendu »
function bdSet(sp, i, J, v, busy, tag) {
  const d = BD.rows[`${sp}-${i}`]; if (!d || !d.el) return;
  const { el, row, nb, jbs, em } = d;
  if (+el.min !== J.min) el.min = J.min; if (+el.max !== J.max) el.max = J.max;
  if (+el.value !== v) el.value = v; el.disabled = busy;
  const pc = x => clamp((x - J.min) / (J.max - J.min), 0, 1) * 100, z = sp === 'q' ? pc(0) : clamp(pc(0), 0, 100), a = pc(v);
  const lo = Math.min(z, a) + '%', hi = Math.max(z, a) + '%', zs = z + '%';
  if (d.lo !== lo) { d.lo = lo; el.style.setProperty('--lo', lo); }
  if (d.hi !== hi) { d.hi = hi; el.style.setProperty('--hi', hi); }
  if (d.z !== zs) { d.z = zs; el.style.setProperty('--z', zs); }
  nb.disabled = busy;
  if (document.activeElement !== nb) { const s = fr(v, J.unit === '°' ? 1 : 0); if (nb.value !== s) nb.value = s; }
  for (let k = 0; k < jbs.length; k++) jbs[k].disabled = busy;
  const t = tag || ''; if (em.textContent !== t) em.textContent = t;
  row.classList.toggle('lim', t === 'butée'); row.classList.toggle('sing', !!t && t !== 'butée');
  row.classList.toggle('hot', sp === 'q' && (hot === i || padHot(i)));
}
// ---------- Singularité : une mesure entre 0 (singulier) et 1, l'état, la formule ----------
function singInfo(R, q) {
  const S = Math.sin, D = DEG, tags = {};
  let v = 1, near = 'bras tendu', line = '';
  if (R.id === 'r2' || R.id === 'scara') {
    const s = S(q[1] * D), det = R.L1 * R.L2 * s, lb = R.id === 'r2' ? 'θ' : 'q'; v = Math.abs(s); near = Math.abs(wrap180(q[1])) < 90 ? 'bras tendu' : 'bras replié';
    line = `det J = L₁·L₂·sin ${lb}₂ = <b>${frInt(det)} mm²</b>`;
    if (v < 0.25) tags[1] = Math.abs(wrap180(q[1])) < 90 ? 'tendu' : 'replié';
  } else if (R.id === 'r3') {
    const s = sv2(jacXY(R, q)); v = s[0] > 1e-9 ? s[1] / s[0] : 0; near = 'bras aligné';
    line = `σ₂ / σ₁ = <b>${fr(v, 2)}</b> <small>(valeurs singulières de J)</small>`;
    [1, 2].forEach(i => { if (v < 0.25 && Math.abs(S(q[i] * D)) < 0.25) tags[i] = 'tendu'; });
  } else if (R.id === 'r6') {
    const F = R.frames(q), w = Math.abs(S(q[4] * D)), e = Math.abs(S(wrap180(-q[2] - 90) * D)), d = Math.hypot(F.wr[0], F.wr[1]), s = Math.min(1, d / 400);
    const m = Math.min(w, e, s); v = m;
    if (m === w) { near = 'poignet aligné'; line = `Poignet : |sin q₅| = <b>${fr(w, 2)}</b>`; }
    else if (m === e) { near = 'bras tendu'; line = `Coude : |cos q₃| = <b>${fr(e, 2)}</b>`; }
    else { near = 'sur l’axe 1'; line = `Épaule : poignet à <b>${frInt(d)} mm</b> de l’axe 1`; }
    if (w < 0.25) tags[4] = 'aligné'; if (e < 0.25) tags[2] = 'tendu';
  } else if (R.id === 'delta') {
    const jc = R.jacobians(q);
    if (jc.err) { v = 0; line = 'posture impossible'; near = 'impossible'; }
    else { const b = Math.min(...jc.bn.map(Math.abs)), p = Math.min(1, Math.abs(jc.detAn) / 0.6); v = Math.min(b / Math.sin(30 * D), p, 1); near = b / Math.sin(30 * D) < p ? 'bras tendu' : 'avant-bras parallèles';
      line = `Bras : sin = <b>${fr(b, 2)}</b> · avant-bras : |det| = <b>${fr(Math.abs(jc.detAn), 2)}</b>`; }
  }
  v = clamp(v, 0, 1);
  const st = v < 0.05 ? near : v < 0.25 ? 'tout près' : 'loin', cls = v < 0.05 ? 'bad' : v < 0.25 ? 'x' : 'ok';
  return { v, st, cls, line, tags, bar: v > 0.25 ? 'var(--ok)' : v > 0.05 ? 'var(--x)' : 'var(--bad)' };
}
// ---------- Points A et B d'origine, déplacements « au bord » ----------
const AB_DEF = { r2: [[-10, 100], [80, 50]], r3: [[-20, 95, 40], [75, 45, 25]], scara: [[-50, 80, 90, 0], [35, 70, 90, 0]], r6: [[-30, 20, 10, 0, 55, 0], [35, 10, 20, 0, 50, 0]], delta: [[-10, 40, 75], [75, 40, -10]] };
function mkPose(R, q) { const f = fkOK(R, q); return f.err ? null : { q: q.slice(), op: f.op.slice(), cfg: R.detectCfg(q), tip: f.tip.slice() }; }
function abDefaut(R, force) {
  if (!force && (R.poses.length || R.wk || playing)) return;
  R.poses = AB_DEF[R.id].map(q => mkPose(R, q)).filter(Boolean); posNames(R); R.seg = 0; R.traces = R.traces.filter(t => t.kind === 'P'); rebuildTraces(R);
}
// MGI vers R.target ; hors d'atteinte, l'outil va jusqu'au bord, sur le segment entre sa pose et la cible (dichotomie), et la cible reste affichée
function solveBord(R) {
  const res = solveIK(R, R.target, R.cfg, R.q); if (res.q) { R.q = res.q; R.err = null; return true; }
  const a = fkSafe(R, R.q).op, b = R.target; let lo = 0, hi = 1, best = null;
  for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2, r = solveIK(R, R.lerpOp(a, b, m), R.cfg, R.q); if (r.q) { lo = m; best = r.q; } else hi = m; }
  if (best) R.q = best; R.err = res.err; return false;
}
// Un geste manuel : l'essai en cours n'est plus « en cours », la file des mouvements enchaînés est vidée
function bdGeste() { essaiCur = null; BD.next = []; }
function bdAxis(R, sp, i, v) {
  if (playing) return;
  bdGeste(); fbHand(sp === 'q' ? 'q' : 'x');
  if (sp === 'q') { if (R.mode !== 'joint') setMode(R, 'joint'); tryQ(R, q => { q[i] = v; }); hot = i; guideMark('jog'); }
  else if (sp === 'p') { NULLRUN = null; setPhi(R, v); }
  else { if (R.mode !== 'op') setMode(R, 'op'); if (R.mode !== 'op') return; R.target[i] = v; solveBord(R); }
  R.msg = null;
}
// Maintien de − / + : un pas toutes les 40 ms ; 1° ou 4 mm à la vitesse « Moyen » de la télécommande (Lent : ÷ 3,5 ; Rapide : × 2,9)
function bdJogStep() {
  const G = BD.jog, R = cur; if (!G || playing) { bdJogStop(); return; }
  const J = bdJ(R, G.sp, G.i), k = PD.speed / 0.35, d = (J.unit === '°' ? 1 : 4) * k * G.s; fbHand(G.sp === 'q' ? 'q' : 'x');
  if (G.sp === 'q') { if (R.mode !== 'joint') setMode(R, 'joint'); const e = padJoint(R, G.i, J.unit === '°' ? d : d / 2); if (e) padSay(e, 'bad', true); hot = G.i; }
  else if (G.sp === 'p') { NULLRUN = null; setPhi(R, clamp(wrap180(fkSafe(R, R.q).op[2] + d), -180, 180)); }
  else { if (R.mode !== 'op') setMode(R, 'op'); if (R.mode === 'op') { R.target[G.i] = clamp(R.target[G.i] + d, J.min, J.max); solveBord(R); } }
  R.msg = null; refresh();
}
function bdJogStop() { const G = BD.jog; if (!G) return; clearInterval(G.t); if (G.b) G.b.classList.remove('on'); BD.jog = null; }
// ---------- Trajectoire A → B : on rejoint A en douceur, puis MoveJ, MoveL ou les deux ----------
function trRun(R, kinds) {
  if (playing) return;
  bdGeste(); guideMark('traj');
  if (R.poses.length < 2) abDefaut(R, true);
  const A = R.poses[0], steps = [];
  kinds.forEach(k => { steps.push(() => bdGoQ(R, A.q)); steps.push(() => runChain(R, k)); });
  BD.next = steps; BD.nextT = 0;
}
function bdGoQ(R, q) { if (R.mode !== 'joint') setMode(R, 'joint'); tryQ(R, Q => { q.forEach((v, i) => { Q[i] = v; }); }); R.msg = null; }
// Appelé à chaque image : enchaîne les mouvements de la file quand le précédent est fini (trajectoire jouée, robot arrivé)
function bdTick(now) {
  if (T.dragged && !BD.dragSeen) { BD.dragSeen = true; guideMark('drag'); }
  if (!BD.next.length || playing || T.busy) { if (playing) BD.nextT = now + 350; return; }
  if (now < BD.nextT) return;
  const f = BD.next.shift(); f(); BD.nextT = now + 120; refresh();
}
// ---------- Essais en un clic ----------
const esQ = (R, q) => bdGoQ(R, q);
function esCfg(R, pref) {
  setMode(R, 'op'); if (R.mode !== 'op') return;
  const keys = R.cfgDefs.map(d => d.key), first = pref || (keys.includes('elbow') ? 'elbow' : keys[0]);
  for (const k of [first, ...keys.filter(x => x !== first)]) { const c = { ...R.cfg, [k]: -R.cfg[k] }; if (solveIK(R, R.target, c, R.q).q) { R.cfg = c; break; } }
  solveCurrent(R);
}
function esOut(R, p) { setMode(R, 'op'); if (R.mode !== 'op') return; const tg = R.target.slice(); p.forEach((v, i) => { tg[i] = v; }); R.target = tg; solveBord(R); }
function esPose(R, k, op, cfg) { const r = solveIK(R, op, cfg || R.detectCfg(R.q), R.q); if (!r.q) return false; R.poses[k] = mkPose(R, r.q); posNames(R); return true; }
function esLine(R, a, b, cfg, msg) {
  abDefaut(R, true); if (!esPose(R, 0, a, cfg) || !esPose(R, 1, b, cfg)) return;
  R.traces = []; rebuildTraces(R);
  BD.next = [() => bdGoQ(R, R.poses[0].q), () => runChain(R, 'L'), () => { const t = R.traces.find(x => x.kind === 'L'); if (t && t.fail && msg) R.msg = { bad: true, text: msg }; }];
}
// 3R : φ parcourt 80 % de la plage possible de part et d'autre (la pointe reste où elle est), puis revient
function esInterne(R) {
  const f = fkSafe(R, R.q).op, p0 = f[2], cfg = { ...R.detectCfg(R.q), strict: true }, ok = phi => !!solveIK(R, [f[0], f[1], phi], cfg, R.q).q; NULLRUN = null;
  let hi = p0, lo = p0; while (hi < p0 + 150 && ok(hi + 2)) hi += 2; while (lo > p0 - 150 && ok(lo - 2)) lo -= 2;
  BD.next = [p0 + 0.8 * (hi - p0), p0 + 0.8 * (lo - p0), p0].map(v => () => { setPhi(R, wrap180(v)); if (R.redMsg) R.msg = { bad: true, text: R.redMsg }; });
}
const ES_JL = { n: 'MoveJ contre MoveL', s: 'deux chemins de A à B', go: R => { abDefaut(R, true); trRun(R, ['J', 'L']); } };      // le même pour les cinq robots
const ESSAIS = {
  r2: [
    { n: 'Position de départ', s: 'θ₁ = 25°, θ₂ = 70°', go: R => esQ(R, R.q0) },
    { n: 'Bras tendu', s: 'singularité : l’ellipse s’aplatit', go: R => { esQ(R, [40, 0]); ellSet(true); } },
    { n: 'Changer de coude', s: 'même pose, autres angles', go: esCfg },
    { n: 'Butée d’un axe', s: 'θ₁ bloqué à 170°', go: R => esQ(R, [170, -60]) },
    { n: 'Hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [-330, 250]) },
    ES_JL,
    { n: 'Ligne droite impossible', s: 'MoveL à travers le centre', go: R => esLine(R, [-170, 70], [170, 70], { elbow: 1 }, '<b>MoveL impossible</b> : la ligne droite de A à B traverse le trou central, que l’outil ne peut pas atteindre.') },
  ],
  r3: [
    { n: 'Position de départ', s: 'θ₁ = 10°, θ₂ = 60°, θ₃ = 50°', go: R => esQ(R, R.q0) },
    { n: 'Bras tendu', s: 'singularité : les trois segments alignés', go: R => { esQ(R, [30, 0, 0]); ellSet(true); } },
    { n: 'Changer de coude', s: 'même pointe, autres angles', go: esCfg },
    { n: 'Butée d’un axe', s: 'θ₁ bloqué à 170°', go: R => esQ(R, [170, -60, -40]) },
    { n: 'Hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [-330, 250]) },
    ES_JL,
    { n: 'Mouvement interne', s: 'le bras bouge, la pointe reste', go: esInterne },
  ],
  scara: [
    { n: 'Position de départ', s: 'q₁ = −20°, q₂ = 75°', go: R => esQ(R, R.q0) },
    { n: 'Bras tendu', s: 'singularité : l’ellipse s’aplatit', go: R => { esQ(R, [20, 0, 90, 0]); ellSet(true); } },
    { n: 'Changer de bras', s: 'même pose, autres angles', go: R => esCfg(R, 'arm') },
    { n: 'Butée d’un axe', s: 'q₁ bloqué à 142°', go: R => esQ(R, [142, -60, 90, 0]) },
    { n: 'Hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [-380, 300]) },
    ES_JL,
    { n: 'Ligne droite impossible', s: 'MoveL à travers le centre', go: R => { const z = fkSafe(R, R.q).op[2]; esLine(R, [-250, 80, z, 0], [250, 80, z, 0], { arm: 1 }, '<b>MoveL impossible</b> : la ligne droite de A à B passe trop près de la colonne, dans le trou central que l’outil ne peut pas atteindre.'); } },
  ],
  r6: [
    { n: 'Position de départ', s: 'q₁ … q₆ de départ', go: R => esQ(R, R.q0) },
    { n: 'Poignet aligné', s: 'singularité : q₅ = 0, axes 4 et 6 alignés', go: R => esQ(R, [10, 15, 5, 0, 0, 0]) },
    { n: 'Retourner le poignet', s: 'même pose, autres angles', go: R => esCfg(R, 'wrist') },
    { n: 'Butée d’un axe', s: 'q₁ bloqué à 170°', go: R => esQ(R, [170, 15, 5, 0, 55, 0]) },
    { n: 'Hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [760, 300, 400]) },
    ES_JL,
    { n: 'Ligne droite impossible', s: 'MoveL par l’axe 1', go: R => { const o = fkSafe(R, R.q0).op; esLine(R, [300, -300, 500, o[3], o[4], o[5]], [-300, 300, 500, o[3], o[4], o[5]], null, '<b>MoveL impossible</b> : la ligne droite passe par l’axe 1, où le poignet devrait tourner d’un demi-tour d’un coup (singularité de l’épaule).'); } },
  ],
  delta: [
    { n: 'Position de départ', s: 'θ₁ = θ₂ = θ₃ = 30°', go: R => esQ(R, R.q0) },
    { n: 'Plateforme au plus bas', s: 'bras presque tendus : singularité', go: R => esQ(R, [93, 93, 93]) },
    { n: 'Butée d’un axe', s: 'θ₁ bloqué à 95°', go: R => esQ(R, [95, 30, 30]) },
    { n: 'Hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [480, 420, -500]) },
    ES_JL,
    { n: 'Cycle 25-305-25', s: 'le cycle de référence du Delta', go: R => { bdGoQ(R, R.q0); BD.next = [() => runCycle(R)]; } },
  ],
};
function essaiGo(i) {
  const R = cur, E = ESSAIS[R.id][i]; if (!E || playing) return;
  bdJogStop(); BD.next = []; NULLRUN = null; JOG.dir = null; R.msg = null; R.err = null;
  E.go(R); essaiCur = i; guideMark('essai'); refresh();
}
// ---------- Ellipse de vitesse, pupitre complet, télécommande, ateliers ----------
function ellSet(on) { ellOn = !!on; $('ellbtn').setAttribute('aria-pressed', ellOn); }
function panelShow(on) { panel.hidden = !on; if (window.layoutSync) layoutSync(); refresh(); }
function padShow(on) { document.body.classList.toggle('padon', !!on); if (on && !PD.open) { PD.open = true; padSave(); } PD.key = ''; if (window.layoutSync) layoutSync(); refresh(); }
function sideShow(on) { $('side').hidden = !on; document.body.classList.toggle('wkon', !!on); $('wkbtn').setAttribute('aria-expanded', !!on); if (window.layoutSync) layoutSync(); refresh(); }
function prgSet(on) { prgShow = !!on; drawer.hidden = !prgShow; if (window.layoutSync) layoutSync(); }
function robotReset(R) {
  if (playing) return;
  bdJogStop(); BD.next = []; essaiCur = null; NULLRUN = null; JOG.dir = null;
  if (R.wk) wkReset(R);
  else { bdGoQ(R, R.q0); abDefaut(R, true); R.traces = []; rebuildTraces(R); clearInk(); bdTrClear(R); }
  R.err = null; R.msg = null; R.hitStop = null;
}
function bdTrClear(R) { R.traces = R.traces.filter(t => t.kind === 'P'); rebuildTraces(R); clearInk(); gestClear(R); }
// « Voir l'idée sur le robot » : deux points consécutifs du programme exemple de l'atelier, joués en MoveL, en MoveJ ou les deux
function ideaRun(R) {
  const W = R.wk; if (!W || playing || !W.def.idea) return;
  let D; try { D = W.def.demo(R, W); } catch (e) { D = null; }
  if (!D || D.err) return;
  const L = D.lines, k = W.def.ideaK || 'L', pts = L.map((l, i) => l.p ? i : -1).filter(i => i >= 0);
  let a = null;
  for (let j = 1; j < pts.length && !a; j++) if (L[pts[j]].k === (k === 'J' ? 'J' : 'L')) a = [pts[j - 1], pts[j]];
  if (!a) { if (pts.length < 2) return; a = [pts[0], pts[1]]; }
  R.poses = a.map(i => mkPose(R, L[i].p.q)).filter(Boolean); posNames(R); R.seg = 0;
  if (R.poses.length < 2) return;
  trRun(R, k === 'both' ? ['J', 'L'] : [k]);
}
// ---------- Guide en quatre étapes (remplace la visite guidée) ----------
const GUIDE_T = ['Glisse le point orange : le robot calcule ses angles', 'Bouge un moteur : curseur bleu ou − / + sous la scène', 'Clique un essai, à droite de la scène', 'Rejoue la trajectoire A → B, en bas à droite'];
const GUIDE = { on: false, ok: [false, false, false, false] };
function guideStart() { GUIDE.on = true; GUIDE.ok = [false, false, false, false]; BD.dragSeen = !!T.dragged; guideSync(); }
function guideClose() { GUIDE.on = false; try { localStorage.setItem('atelier2-guide', '1'); } catch (e) {} guideSync(); }
function guideMark(k) { const i = ['drag', 'jog', 'essai', 'traj'].indexOf(k); if (i < 0 || !GUIDE.on || GUIDE.ok[i]) return; GUIDE.ok[i] = true; guideSync(); }
function guideSync() {
  const el = $('guide'); el.hidden = !GUIDE.on; if (!GUIDE.on) return;
  const i = GUIDE.ok.indexOf(false), done = i < 0;
  const h = `<span class="gd" aria-hidden="true">${GUIDE.ok.map((o, k) => `<i class="${o ? 'ok' : k === i ? 'on' : ''}"></i>`).join('')}</span><span>${done ? 'Tu as fait le tour : ouvre un atelier pour programmer un vrai poste' : `Étape ${i + 1}/4 · ${GUIDE_T[i]}`}</span><button type="button" id="guide-x">${done ? 'Fermer' : 'Passer'}</button>`;
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
}
function tourShow(i) { if (i < 0) guideClose(); else guideStart(); }     // ancien nom (scripts de capture)
// ---------- Synchronisation, appelée par refresh() ----------
function poseTxt(R, p) {
  if (R.joints.length <= 3) return R.joints.map((J, i) => `${sub(J.label)} ${J.unit === '°' ? fr(p.q[i], 0) + '°' : frInt(p.q[i]) + ' mm'}`).join(' · ');
  return ['x', 'y', 'z'].map((n, i) => `${n} ${frInt(p.tip[i])}`).join(' · ') + ' mm';
}
// Comparatif de la carte Trajectoire : une ligne par mouvement déjà joué (barre = durée, à la même échelle), puis qui gagne sur quoi
function trCmp(R) {
  const ts = ['J', 'L'].map(k => R.traces.find(t => t.kind === k)).filter(Boolean); if (!ts.length) return '';
  const Tm = Math.max(...ts.map(t => t.law.T), 1e-6);
  let h = ts.map(t => { const f = t.fail, w = (f ? clamp(f.t, 0.04, 1) : 1) * t.law.T / Tm * 100; return `<div class="tr-c ${t.kind === 'J' ? 'q' : 'x'}${f ? ' bad' : ''}" title="${t.kind === 'J' ? 'MoveJ : les angles vont tout droit, l’outil fait une courbe' : 'MoveL : l’outil va tout droit, les angles font des courbes'}"><b>${t.label}</b><span class="bar"><i style="width:${w.toFixed(1)}%"></i></span><span class="v">${f ? `interrompu à ${Math.round(f.t * 100)} %` : `<b>${fr(t.law.T, 2)} s</b> · ${frInt(t.len)} mm`}</span></div>`; }).join('');
  if (ts.length === 2 && !ts[0].fail && !ts[1].fail) {
    const dT = ts[0].law.T - ts[1].law.T, dL = ts[0].len - ts[1].len;
    h += `<p class="tr-v">${Math.abs(dT) < 0.005 ? 'Même durée' : `<b>${dT < 0 ? 'MoveJ' : 'MoveL'}</b> arrive ${fr(Math.abs(dT), 2)} s plus tôt`} · ${Math.abs(dL) < 0.5 ? 'même longueur de chemin' : `<b>${dL < 0 ? 'MoveJ' : 'MoveL'}</b> fait ${frInt(Math.abs(dL))} mm de chemin en moins`}</p>`;
  }
  return h;
}
function bandSync(R) {
  bandBuild(R); abDefaut(R);
  const wk = R.id + (R.wk ? R.wk.def.id : ''); if (BD.wk !== wk) { BD.wk = wk; essaiCur = null; BD.next = []; BD.es = ''; }      // atelier ouvert ou fermé : plus d'essai en cours
  const f = fkSafe(R, R.q), op = R.mode === 'op', busy = !!playing, xv = op ? R.target : f.op, si = singInfo(R, R.q);
  R.joints.forEach((J, i) => { const p = (R.q[i] - J.min) / (J.max - J.min); bdSet('q', i, J, R.q[i], busy, p < 0.03 || p > 0.97 ? 'butée' : si.tags[i]); });
  R.ops.forEach((J, i) => bdSet('x', i, J, xv[i], busy, ''));
  if (R.redundant) bdSet('p', 0, PHI_J, wrap180(f.op[2]), busy, '');
  $('bc-x').classList.toggle('err', op && !!R.err);
  // Coude, bras, épaule, poignet : la configuration actuelle, et celles qui n'existent pas pour cette pose (barrées)
  const tg = op ? R.target : f.op, cfgNow = op ? R.cfg : R.detectCfg(R.q), ck = R.id + tg.map(v => v.toFixed(1)).join() + JSON.stringify(cfgNow);
  if (BD.ck !== ck) { BD.ck = ck; const ok = validCfgs(R, tg); BD.chips.forEach(c => { const k = c.dataset.key, v = +c.dataset.v, on = cfgNow[k] === v; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); c.classList.toggle('nope', !ok.some(o => sameCfg({ ...cfgNow, [k]: v }, o))); }); }
  BD.chips.forEach(c => { c.disabled = busy; });
  // Jauge de singularité (mise à jour sur place pour préserver la transition CSS de la barre)
  if (!BD.sgDom) {
    const g = $('sgauge'); g.innerHTML = '<div class="sg-h"><span>Singularité</span><em></em></div><div class="sg-bar"><i></i></div><span class="sg-f"></span>';
    BD.sgDom = { em: g.querySelector('em'), bar: g.querySelector('.sg-bar i'), f: g.querySelector('.sg-f') };
  }
  const sgW = (si.v * 100).toFixed(1) + '%', sgK = `${si.cls}|${si.st}|${sgW}|${si.bar}|${si.line}`;
  if (BD.sg !== sgK) {
    BD.sg = sgK; const D = BD.sgDom;
    if (D.em.className !== si.cls) D.em.className = si.cls;
    if (D.em.textContent !== si.st) D.em.textContent = si.st;
    D.bar.style.width = sgW; D.bar.style.background = si.bar;
    if (D.f._h !== si.line) { D.f._h = si.line; D.f.innerHTML = si.line; }
  }
  // Essais
  const es = R.id + '|' + essaiCur + '|' + busy;
  if (BD.es !== es) { BD.es = es; $('essais').innerHTML = ESSAIS[R.id].map((E, i) => `<button type="button" data-es="${i}" aria-pressed="${essaiCur === i}"${busy ? ' disabled' : ''}><b>${E.n}</b><span>${E.s}</span></button>`).join(''); }
  $('wsbtn').setAttribute('aria-pressed', showWS); $('ellbtn').setAttribute('aria-pressed', ellOn);
  // Carte trajectoire
  [BD.tr0, BD.tr1].forEach((b, k) => { if (!b) return; const p = R.poses[k], h = p ? poseTxt(R, p) : 'pas encore posé'; if (b._h !== h) { b._h = h; b.innerHTML = h; } b.classList.toggle('no', !p); });
  const P = playing && playing.R === R ? playing : null, tr = P && P.trace, run = !!tr && !P.prog;
  const cmp = run ? '' : trCmp(R), ce = $('tr-cmp');
  if (BD.cmp !== cmp) { BD.cmp = cmp; ce.innerHTML = cmp; ce.classList.toggle('deux', cmp.includes('tr-v')); }
  ce.hidden = !cmp; $('tr-run').hidden = !run; $('tr-leg').hidden = run || !!cmp;
  if (run) {
    const pr = clamp((performance.now() - P.t0) / P.dur, 0, 1), to = R.poses[Math.min(R.poses.length - 1, (R.seg || 0) + 1)], c = tr.kind === 'J' ? 'var(--q)' : 'var(--x)';
    const bi = $('tr-bi'); bi.style.width = (pr * 100).toFixed(1) + '%'; bi.style.background = c;
    $('tr-s1').textContent = tr.kind === 'C' ? tr.label : `${tr.label} · en route vers ${to ? to.name : 'B'}`;
    $('tr-s2').textContent = `${fr(tr.tNow || 0, 1)} s / ${fr(tr.law.T, 1)} s${tr.slow > 1.05 && !CALM.matches ? ` · ralenti ×${fr(tr.slow, 1)}` : ''}`;
  }
  for (let k = 0; k < BD.trBtns.length; k++) BD.trBtns[k].disabled = busy;
  const m = BD.trMsg, mt = !run && R.msg && !R.msg.bad ? R.msg.text : ''; if (m && m._h !== mt) { m._h = mt; m.innerHTML = mt; }
  // Menu Plus, panneaux posés sur la scène
  if (!BD.act) BD.act = { ws: qsa('#settings [data-act="ws"]'), ell: qsa('#settings [data-act="ell"]'), panel: qsa('#settings [data-act="panel"]'), pad: qsa('#settings [data-act="pad"]') };
  BD.act.ws.forEach(b => b.setAttribute('aria-pressed', showWS));
  BD.act.ell.forEach(b => b.setAttribute('aria-pressed', ellOn));
  BD.act.panel.forEach(b => b.setAttribute('aria-pressed', !panel.hidden));
  BD.act.pad.forEach(b => b.setAttribute('aria-pressed', document.body.classList.contains('padon')));
  const wp = $('wk-prgtog'); if (wp) wp.setAttribute('aria-pressed', prgShow);
  if (drawer.hidden === prgShow) drawer.hidden = !prgShow;
  guideSync();
}
// ---------- Écouteurs ----------
{
  const band = $('band');
  band.addEventListener('input', e => {
    const t = e.target, row = t.closest('.dk'); if (!row || t.type !== 'range' || playing) return;
    bdAxis(cur, row.dataset.sp, +row.dataset.i, +t.value); refresh();
  });
  band.addEventListener('change', e => {
    const t = e.target, row = t.closest('.dk'); if (!row || t.type !== 'text' || playing) return;
    const R = cur, sp = row.dataset.sp, i = +row.dataset.i, J = bdJ(R, sp, i), v = parseFloat(t.value.replace(',', '.').replace(/[−–]/, '-'));
    if (Number.isFinite(v)) bdAxis(R, sp, i, clamp(v, J.min, J.max));
    refresh(); t.value = fr(bdVal(R, sp, i), J.unit === '°' ? 1 : 0);
  });
  band.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type === 'text') e.target.blur(); });
  band.addEventListener('pointerdown', e => {
    const b = e.target.closest('.jb'); if (!b || b.disabled || playing || e.button > 0) return;
    e.preventDefault(); bdJogStop(); bdGeste();
    const row = b.closest('.dk'); BD.jog = { sp: row.dataset.sp, i: +row.dataset.i, s: +b.dataset.jog, b }; b.classList.add('on');
    if (row.dataset.sp === 'q') guideMark('jog');
    padMark(cur); bdJogStep(); BD.jog && (BD.jog.t = setInterval(bdJogStep, 40));
  });
  ['pointerup', 'pointercancel', 'blur'].forEach(ev => window.addEventListener(ev, bdJogStop));
  band.addEventListener('keydown', e => {
    const b = e.target.closest && e.target.closest('.jb'); if (!b || (e.key !== 'Enter' && e.key !== ' ') || e.repeat || playing) return;
    e.preventDefault(); const row = b.closest('.dk'); bdGeste(); BD.jog = { sp: row.dataset.sp, i: +row.dataset.i, s: +b.dataset.jog, b: null }; bdJogStep(); bdJogStop();
  });
  band.addEventListener('pointerover', e => {
    const r = e.target.closest('.dk'), h = r && r.dataset.sp === 'q' ? +r.dataset.i : null;
    if (PD.hov !== h && !PD.hudHov) { PD.hov = h; if (cur.mode === 'joint' && !playing) hot = h; updateLabels(cur); refresh(); }
    const c = e.target.closest('.chip'), hc = c && !c.classList.contains('nope') ? { ...(cur.mode === 'op' ? cur.cfg : cur.detectCfg(cur.q)), [c.dataset.key]: +c.dataset.v } : null;
    if (JSON.stringify(hc) !== JSON.stringify(hoverCfg)) { hoverCfg = hc; if (cur.mode === 'op') updateGhost(cur); }
  });
  band.addEventListener('pointerleave', () => { if (PD.hov !== null) { PD.hov = null; hot = null; updateLabels(cur); refresh(); } if (hoverCfg) { hoverCfg = null; updateGhost(cur); } });
  band.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || playing) return;
    const R = cur;
    if (b.classList.contains('chip')) { bdGeste(); setMode(R, 'op'); if (R.mode === 'op') { R.cfg = { ...R.cfg, [b.dataset.key]: +b.dataset.v }; solveCurrent(R); } R.msg = null; refresh(); return; }
    if (b.dataset.take !== undefined) {
      const k = +b.dataset.take, p = mkPose(R, R.q); if (!p) { R.msg = { bad: true, text: 'Cette posture n’a pas de pose d’outil valable.' }; refresh(); return; }
      if (R.poses.length < 2) abDefaut(R, true);
      R.poses[k] = p; posNames(R); R.seg = 0; R.traces = R.traces.filter(t => t.kind === 'P'); rebuildTraces(R); R.msg = null; refresh(); return;
    }
    if (b.id === 'trJ') { trRun(R, ['J']); refresh(); return; }
    if (b.id === 'trL') { trRun(R, ['L']); refresh(); return; }
    if (b.id === 'trC') { trRun(R, ['J', 'L']); refresh(); return; }
    if (b.id === 'trCy') { bdGeste(); runCycle(R); }
  });
  $('essais').addEventListener('click', e => { const b = e.target.closest('[data-es]'); if (b) essaiGo(+b.dataset.es); });
  $('ellbtn').addEventListener('click', () => { ellSet(!ellOn); refresh(); });
  $('trclear').addEventListener('click', () => { bdTrClear(cur); refresh(); });
  $('guide').addEventListener('click', e => { if (e.target.closest('#guide-x')) guideClose(); });
  $('wkbtn').addEventListener('click', () => sideShow($('side').hidden));
  $('side').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'wk-x') sideShow(false);
    else if (b.id === 'wk-prgtog' || b.id === 'wk-prg') { prgSet(b.id === 'wk-prg' ? true : !prgShow); refresh(); }
    else if (b.id === 'wk-see') { ideaRun(cur); refresh(); }
  });
  drawer.addEventListener('click', e => { if (e.target.closest('#prgx')) { prgSet(false); refresh(); } });
  panel.addEventListener('click', e => { if (e.target.closest('[data-cmin="panel"]')) panelShow(false); });
  $('settings').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, st = $('settings');
    if (a === 'ws') $('wsbtn').click();
    else if (a === 'ell') ellSet(!ellOn);
    else if (a === 'panel') { st.open = false; panelShow(panel.hidden); return; }
    else if (a === 'pad') { st.open = false; padShow(!document.body.classList.contains('padon')); return; }
    else if (a === 'guide') { st.open = false; guideStart(); }
    else if (a === 'reset') { st.open = false; robotReset(cur); }
    refresh();
  });
  $('keepbtn').addEventListener('click', () => { $('settings').open = false; });
  // Pastille des robots : elle glisse sous l'onglet choisi (posée sans animation la première fois)
  const nav = document.querySelector('.top .robots'), th = $('rthumb');
  const thumb = () => {
    const b = nav.querySelector('[aria-selected="true"]'); if (!b || !b.offsetWidth) return;
    th.style.width = b.offsetWidth + 'px'; th.style.height = b.offsetHeight + 'px'; th.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop}px)`;
    if (!nav.classList.contains('glisse')) { nav.classList.add('glisse'); requestAnimationFrame(() => th.classList.add('on')); }
  };
  new MutationObserver(thumb).observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });
  // Lignes d'une carte qui dépassent : la dernière visible s'estompe tant qu'il en reste dessous
  const more = () => qsa('#band .bc-rows').forEach(el => el.classList.toggle('more', el.scrollHeight - el.clientHeight - el.scrollTop > 4));
  band.addEventListener('scroll', more, true);
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { thumb(); more(); }); ro.observe(band); ro.observe($('bc-x')); qsa('.top .robots button').forEach(b => ro.observe(b)); }
  new MutationObserver(more).observe(band, { childList: true, subtree: true });
  window.addEventListener('resize', () => { thumb(); more(); }); thumb();
  // Chiffres : la police d'interface barre son zéro, qui se lit « Ø » devant « mm ». Les chiffres 0 à 9 passent en Inter, déjà embarquée :
  // sa règle @font-face est reprise telle quelle sous le nom « Chiffres », restreinte aux chiffres (14_design.css la met en tête de pile).
  try {
    let css = '';
    for (const sh of document.styleSheets) for (const r of sh.cssRules) {
      if (!(r instanceof CSSFontFaceRule) || !/Inter/.test(r.style.getPropertyValue('font-family')) || r.style.getPropertyValue('font-style') === 'italic') continue;
      const ur = r.style.getPropertyValue('unicode-range'); if (ur && !/U\+0{1,4}-/i.test(ur)) continue;      // seulement le jeu latin de base
      css += `@font-face{font-family:"Chiffres";src:${r.style.getPropertyValue('src')};font-weight:${r.style.getPropertyValue('font-weight') || '400 700'};font-style:normal;unicode-range:U+30-39}`;
    }
    if (css) { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }
  } catch (e) {}
}

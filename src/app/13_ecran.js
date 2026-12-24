// =====================================================================
// 6 quinquies. Écran principal : les cinq écrans (Piloter, Leçons, Courbes, Programme, Intérieur), les panneaux Moteurs et Placer l'outil, Montrer,
// la singularité, le calcul, la trajectoire A → B, les essais en un clic, le guide, la barre du bas et le menu Plus
// =====================================================================
// Moteurs et Placer l'outil sont actifs ensemble : régler un moteur passe en articulaire (MGD), placer l'outil en opérationnel (MGI).
// Une ligne se règle en glissant dessus, au clavier (flèches), ou en écrivant la valeur (clic, ou Entrée). Repères : 13_reperes.js.
// Le pupitre complet (#panel), la télécommande (#pad) et le programme (#drawer) s'ouvrent depuis Plus, Courbes ou Programme.
let ellOn = false, essaiCur = null;
const BD = { key: '', next: [], nextT: 0, sg: '', es: '', dragSeen: false, rows: {}, chips: [], trBtns: [], act: null, sgDom: null };
// Écran affiché, dernier réglage (côté, ligne), glissé en cours, carte Calcul ou Postures, trace visible
const UI = { ecran: 'piloter', agi: false, xk: 0, qi: 1, gl: null, carte: 'calc', trace: true, ph: '', calc: '', cx: '' };
// Noms des moteurs et des coordonnées, robot par robot
const NOMS_Q = { r2: ['Épaule', 'Coude'], r3: ['Épaule', 'Coude', 'Poignet'], scara: ['Épaule', 'Coude', 'Descente', 'Outil'], r6: ['Base', 'Épaule', 'Coude', 'Avant-bras', 'Poignet', 'Outil'], delta: ['Bras 1', 'Bras 2', 'Bras 3'] };
const NOMS_X = { X: 'Avant', Y: 'Côté', Z: 'Hauteur', Rx: 'Autour de x', Ry: 'Autour de y', Rz: 'Autour de z', 'φ': 'Autour de z' };
const NOMS_R = { outil: ['Selon x', 'Selon y', 'Approche', 'Autour de x', 'Autour de y', 'Autour de z'], util: ['Selon x', 'Selon y', 'Selon z', 'Autour de x', 'Autour de y', 'Autour de z'] };
const PHI_J = { label: 'φ', unit: '°', min: -180, max: 180, step: 0.5 };     // 3R : orientation du dernier segment (mouvement interne)
const qsa = s => [...document.querySelectorAll(s)];
// sp : q moteur, x coordonnée en base, p orientation du 3R, f coordonnée dans le repère outil ou le mien, u réglage du mien
const opNom = J => J.label.replace(/^[xyz]$/, c => c.toUpperCase());
const bdNom = (R, sp, i) => sp === 'q' ? NOMS_Q[R.id][i] : sp === 'x' ? NOMS_X[opNom(R.ops[i])] : sp === 'p' ? 'Autour de z' : sp === 'f' ? (NOMS_R[repNom(R)] || NOMS_R.util)[i] : MIEN[i][1];
const bdSig = (R, sp, i) => sp === 'q' ? String(i + 1) : sp === 'x' ? opNom(R.ops[i]) : sp === 'p' ? 'φ' : sp === 'f' ? REP_K[i] : MIEN[i][0];
function bdRow(R, sp, i) {
  const J = bdJ(R, sp, i), nm = bdNom(R, sp, i), sg = bdSig(R, sp, i), k = `${sp}-${i}`, lu = sp === 'q' ? `Moteur ${i + 1}, ${nm}` : `${sg}, ${nm}`;
  return `<div class="rg${J.unit === '°' ? '' : ' mm'}" data-sp="${sp}" data-i="${i}"><i class="rg-p"></i><i class="rg-z"></i><i class="rg-h"></i><span class="pas" aria-hidden="true">${sg}</span><span class="nom" aria-hidden="true">${nm}</span><em></em>`
    + `<input type="range" class="regle2" id="bd-${k}" min="${J.min}" max="${J.max}" step="${J.step}" aria-label="${lu}">`
    + `<div class="prise" title="Glisse pour régler (Maj : plus fin), clique pour écrire"></div><input type="text" class="champ" inputmode="${J.min < 0 ? 'text' : 'decimal'}" autocomplete="off" spellcheck="false" tabindex="-1" id="bd-${k}-v" aria-label="${lu} : valeur"><u>${J.unit === '°' ? '°' : 'mm'}</u></div>`;
}
const bdVal = (R, sp, i) => sp === 'q' ? R.q[i] : sp === 'x' ? (R.mode === 'op' ? R.target : fkSafe(R, R.q).op)[i] : sp === 'f' ? poseDans(R)[i] : sp === 'u' ? mienVal(R, i) : wrap180(fkSafe(R, R.q).op[2]);
const bdJ = (R, sp, i) => sp === 'q' ? R.joints[i] : sp === 'x' ? R.ops[i] : sp === 'f' ? repBornes(R, i) : sp === 'u' ? mienJ(R, i) : PHI_J;
function bdRegister(sel) {
  qsa(sel + ' .rg').forEach(row => {
    const q = s => row.querySelector(s);
    BD.rows[`${row.dataset.sp}-${row.dataset.i}`] = { row, el: q('.regle2'), nb: q('.champ'), em: q('em'), p: q('.rg-p'), z: q('.rg-z'), h: q('.rg-h'), s: '' };
  });
}
// Construit les panneaux quand le robot change (pas à chaque changement de mode : on ne détruit pas une ligne qu'on tient)
function bandBuild(R) {
  const key = [R.id, R.joints.length, R.ops.length, R.cycle ? 1 : 0].join('|');
  if (BD.key === key) return; BD.key = key; BD.next = []; essaiCur = null; BD.es = ''; BD.sg = ''; BD.cmp = null; REP.fo = null;
  Object.assign(UI, { gl: null, cx: '', calc: '', agi: false, xk: 0, qi: Math.min(1, R.joints.length - 1) });
  const ct = $('bc-tr');
  $('bc-q').innerHTML = `<div class="tete"><div><h2>Moteurs</h2><p>Espace articulaire</p></div><span class="role" id="role-q"></span></div><div class="rgs">${R.joints.map((J, i) => bdRow(R, 'q', i)).join('')}</div>`;
  courbesBuild(R);                                              // carte des deux mouvements : 13_ecran_courbes.js
  BD.rows = {}; bdRegister('#bc-q');
  outilBuild(R);
  if (window.layoutSync) layoutSync();
}
// Placer l'outil : reconstruit quand le repère change (Base, Outil, Le mien) ; la carte « Mon repère » vient avec le dernier
function outilBuild(R) {
  const n = repNom(R), rots = n === 'base' ? [] : repRots(R), key = [R.id, n, rots.join(), n === 'util' ? mienLignes(R).join() : ''].join('|');
  if (UI.cx === key) return; UI.cx = key;
  const L = n === 'base' ? [...ordOf(R, R.ops).map(i => ['x', i]), ...(R.redundant ? [['p', 0]] : [])] : [...(pdIs2D(R) ? [0, 1] : [0, 1, 2]), ...rots].map(i => ['f', i]);
  Object.keys(BD.rows).forEach(k => { if (k[0] !== 'q') delete BD.rows[k]; });
  $('bc-x').innerHTML = `<div class="tete"><div><h2>Placer l’outil</h2><p>Espace opérationnel</p></div><span class="role" id="role-x"></span></div>
    <div class="qui" role="group" aria-label="Repère dans lequel on place l’outil">${[['base', 'Base', 'Repère fixe, au pied du robot'], ['outil', 'Outil', 'Repère attaché à l’outil : il tourne avec lui'], ['util', 'Le mien', 'Un repère que tu poses où tu veux']].map(([k, l, t]) => `<button type="button" data-rep="${k}" aria-pressed="${k === n}" title="${t}">${l}</button>`).join('')}</div>
    <p class="sensz"><svg aria-hidden="true" width="13" height="16" viewBox="0 0 13 16" fill="none" stroke="var(--az)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 14.5V2M2 6.3L6.5 1.8 11 6.3"/></svg><span id="sensz"></span></p>
    <div class="rgs">${L.map(([sp, i]) => bdRow(R, sp, i)).join('')}</div>`;
  const u = $('bc-u'); u.hidden = n !== 'util'; u.parentElement.classList.toggle('mien', n === 'util');
  u.innerHTML = n !== 'util' ? '' : `<div class="tete"><div><h2>Mon repère</h2><p>Sa place dans le repère base</p></div></div>
    <button type="button" class="poser" id="mienici">Le poser sur la pointe de l’outil</button>
    <div class="rgs">${mienLignes(R).map(i => bdRow(R, 'u', i)).join('')}</div><button type="button" class="link" id="mien3">L’apprendre en 3 points</button>`;
  bdRegister('#bc-x'); bdRegister('#bc-u');
}
// Une ligne : remplissage depuis zéro, poignée, valeur, mot « butée » ou « tendu », ligne choisie
function bdSet(sp, i, J, v, busy, tag, on) {
  const d = BD.rows[`${sp}-${i}`]; if (!d) return;
  const { el, row, nb, em } = d;
  if (+el.min !== J.min) el.min = J.min; if (+el.max !== J.max) el.max = J.max;
  if (+el.value !== v) el.value = v; if (el.disabled !== busy) { el.disabled = busy; nb.disabled = busy; }
  const pc = x => clamp((x - J.min) / (J.max - J.min), 0, 1) * 100, z = pc(0), a = pc(v), s = z.toFixed(2) + '|' + a.toFixed(2);
  if (d.s !== s) { d.s = s; d.p.style.left = Math.min(z, a) + '%'; d.p.style.width = Math.abs(a - z) + '%'; d.z.style.left = z + '%'; d.h.style.left = `clamp(3px,${a}%,100% - 3px)`; }
  const t = fr(v, J.unit === '°' ? 1 : 0); if (document.activeElement !== nb && nb.value !== t) nb.value = t;
  // La poignée s'efface quand elle tombe sur le nom ou sur la valeur (elle revient à demi au survol)
  if (d.w === undefined) { d.w = row.offsetWidth; d.nw = row.querySelector('.nom').offsetWidth; }      // relu seulement après une nouvelle mise en page (layoutSync)
  const w = d.w, nw = d.nw, sk = s + t.length + w;
  if (w && d.sk !== sk) { d.sk = sk; const x = a / 100 * w; d.h.classList.toggle('sous', x > 33 && x < 40 + nw || x > w - (J.unit === '°' ? 28 : 38) - t.length * 8.6); }
  const vt = `${t} ${J.unit === '°' ? 'degrés' : 'millimètres'}`; if (el._vt !== vt) { el._vt = vt; el.setAttribute('aria-valuetext', vt); }
  const g = tag || ''; if (em.textContent !== g) em.textContent = g;
  row.classList.toggle('lim', g === 'butée'); row.classList.toggle('sing', !!g && g !== 'butée'); row.classList.toggle('on', !!on);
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
    else if (m === e) { near = q[2] > 0 ? 'bras replié' : 'bras tendu'; line = `Coude : |cos q₃| = <b>${fr(e, 2)}</b>`; }
    else { near = 'sur l’axe 1'; line = `Épaule : poignet à <b>${frInt(d)} mm</b> de l’axe 1`; }
    if (w < 0.25) tags[4] = 'aligné'; if (e < 0.25) tags[2] = q[2] > 0 ? 'replié' : 'tendu';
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
  if (playing || R.estop) return;
  bdGeste();
  if (sp === 'u') { mienSet(R, i, v); return; }
  UI.agi = true; fbHand(sp === 'q' ? 'q' : 'x');
  if (sp === 'q') { UI.qi = i; if (R.mode !== 'joint') setMode(R, 'joint'); tryQ(R, q => { q[i] = v; }); hot = i; guideMark('jog'); }
  else {
    UI.xk = i; guideMark('drag');
    if (sp === 'p') { NULLRUN = null; if (R.mode !== 'op') setMode(R, 'op'); setPhi(R, v); }
    else if (sp === 'f') placerDans(R, i, v);
    else { if (R.mode !== 'op') setMode(R, 'op'); if (R.mode !== 'op') return; R.target[i] = v; solveBord(R); }
  }
  R.msg = null;
}
// Début et fin d'un réglage : un seul « annuler » par geste, repère outil figé pendant qu'on tient la ligne
function bdPrend(R, sp) { padMark(R); if (sp === 'f' && repNom(R) === 'outil' && !REP.fo) REP.fo = poseBase(R); }
function bdPose(sp) { REP.fo = null; if (sp === 'u') ufSave(); }
function bdGoQ(R, q) { if (R.mode !== 'joint') setMode(R, 'joint'); tryQ(R, Q => { q.forEach((v, i) => { Q[i] = v; }); }); R.msg = null; }
// Appelé à chaque image : enchaîne les mouvements de la file quand le précédent est fini (trajectoire jouée, robot arrivé)
function bdTick(now) {
  if (T.dragged && !BD.dragSeen) { BD.dragSeen = true; guideMark('drag'); }
  if (!BD.next.length || playing || T.busy) { if (playing) BD.nextT = now + 350; return; }
  if (now < BD.nextT) return;
  const f = BD.next.shift(); f(); BD.nextT = now + 120; refresh();
}
// ---------- Essais en un clic ----------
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
    { n: 'Position de départ', s: 'θ₁ = 25°, θ₂ = 70°', go: R => bdGoQ(R, R.q0) },
    { n: 'Bras tendu', s: 'singularité : l’ellipse s’aplatit', go: R => { bdGoQ(R, [40, 0]); ellSet(true); } },
    { n: 'Changer de coude', s: 'même pose, autres angles', go: esCfg },
    { n: 'Butée d’un axe', s: 'θ₁ bloqué à 170°', go: R => bdGoQ(R, [170, -60]) },
    { n: 'Hors de l’espace de travail', k: 'hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [-330, 250]) },
    ES_JL,
    { n: 'Ligne droite impossible', s: 'MoveL à travers le centre', go: R => esLine(R, [-170, 70], [170, 70], { elbow: 1 }, '<b>MoveL impossible</b> : la ligne droite de A à B traverse le trou central, que l’outil ne peut pas atteindre.') },
  ],
  r3: [
    { n: 'Position de départ', s: 'θ₁ = 10°, θ₂ = 60°, θ₃ = 50°', go: R => bdGoQ(R, R.q0) },
    { n: 'Bras tendu', s: 'singularité : les trois segments alignés', go: R => { bdGoQ(R, [30, 0, 0]); ellSet(true); } },
    { n: 'Changer de coude', s: 'même pointe, autres angles', go: esCfg },
    { n: 'Butée d’un axe', s: 'θ₁ bloqué à 170°', go: R => bdGoQ(R, [170, -60, -40]) },
    { n: 'Hors de l’espace de travail', k: 'hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [-330, 250]) },
    ES_JL,
    { n: 'Mouvement interne', s: 'le bras bouge, la pointe reste', go: esInterne },
  ],
  scara: [
    { n: 'Position de départ', s: 'q₁ = −20°, q₂ = 75°', go: R => bdGoQ(R, R.q0) },
    { n: 'Bras tendu', s: 'singularité : l’ellipse s’aplatit', go: R => { bdGoQ(R, [20, 0, 90, 0]); ellSet(true); } },
    { n: 'Changer de bras', s: 'même pose, autres angles', go: R => esCfg(R, 'arm') },
    { n: 'Butée d’un axe', s: 'q₁ bloqué à 142°', go: R => bdGoQ(R, [142, -60, 90, 0]) },
    { n: 'Hors de l’espace de travail', k: 'hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [-380, 300]) },
    ES_JL,
    { n: 'Ligne droite impossible', s: 'MoveL à travers le centre', go: R => { const z = fkSafe(R, R.q).op[2]; esLine(R, [-250, 80, z, 0], [250, 80, z, 0], { arm: 1 }, '<b>MoveL impossible</b> : la ligne droite de A à B passe trop près de la colonne, dans le trou central que l’outil ne peut pas atteindre.'); } },
  ],
  r6: [
    { n: 'Position de départ', s: 'q₁ … q₆ de départ', go: R => bdGoQ(R, R.q0) },
    { n: 'Poignet aligné', s: 'singularité : q₅ = 0, axes 4 et 6 alignés', go: R => bdGoQ(R, [10, 15, 5, 0, 0, 0]) },
    { n: 'Retourner le poignet', s: 'même pose, autres angles', go: R => esCfg(R, 'wrist') },
    { n: 'Butée d’un axe', s: 'q₁ bloqué à 170°', go: R => bdGoQ(R, [170, 15, 5, 0, 55, 0]) },
    { n: 'Hors de l’espace de travail', k: 'hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [760, 300, 400]) },
    ES_JL,
    { n: 'Ligne droite impossible', s: 'MoveL par l’axe 1', go: R => { const o = fkSafe(R, R.q0).op; esLine(R, [300, -300, 500, o[3], o[4], o[5]], [-300, 300, 500, o[3], o[4], o[5]], null, '<b>MoveL impossible</b> : la ligne droite amène le poignet sur l’axe 1, où la base (q₁) devrait faire un demi-tour d’un coup (singularité de l’épaule).'); } },
  ],
  delta: [
    { n: 'Position de départ', s: 'θ₁ = θ₂ = θ₃ = 30°', go: R => bdGoQ(R, R.q0) },
    { n: 'Plateforme au plus bas', s: 'bras presque tendus : singularité', go: R => bdGoQ(R, [93, 93, 93]) },
    { n: 'Butée d’un axe', s: 'θ₁ bloqué à 95°', go: R => bdGoQ(R, [95, 30, 30]) },
    { n: 'Hors de l’espace de travail', k: 'hors de portée', s: 'le MGI n’a pas de solution', go: R => esOut(R, [480, 420, -500]) },
    ES_JL,
    { n: 'Cycle 25-305-25', s: 'le cycle de référence du Delta', go: R => { bdGoQ(R, R.q0); BD.next = [() => runCycle(R)]; } },
  ],
};
function essaiGo(i) {
  const R = cur, E = ESSAIS[R.id][i]; if (!E || playing || R.estop) return;
  BD.next = []; NULLRUN = null; JOG.dir = null; R.msg = null; R.err = null;
  E.go(R); essaiCur = i; guideMark('essai'); refresh();
}
// ---------- Ellipse de vitesse, pupitre complet, télécommande, ateliers ----------
function ellSet(on) { ellOn = !!on; $('ellbtn').setAttribute('aria-pressed', ellOn); }
function panelShow(on) { panel.hidden = !on; if (window.layoutSync) layoutSync(); refresh(); }
function padShow(on) { document.body.classList.toggle('padon', !!on); if (on && !PD.open) { PD.open = true; padSave(); } PD.key = ''; if (window.layoutSync) layoutSync(); refresh(); }
const drawerSync = () => { drawer.hidden = !prgShow; drawer.parentElement.classList.toggle('replie', !prgShow); };
function prgSet(on) { prgShow = !!on; drawerSync(); if (window.layoutSync) layoutSync(); }
// Les cinq écrans. Intérieur ouvre l'inspecteur (bouton #inspbtn, 14_demarrage.js) : l'atelier garde son écran dessous et le retrouve à la fermeture.
function ecranSet(e) {
  if (e === UI.ecran || e === 'interieur') return;
  const av = UI.ecran; UI.ecran = e; document.body.dataset.ecran = e;
  qsa('#ecrans [data-ecran]').forEach(b => { if (b.dataset.ecran === e) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('side').hidden = e !== 'programme'; document.body.classList.toggle('wkon', e === 'programme'); if (av === 'programme') prgSet(false);
  if (ECRANS[av] && ECRANS[av].sortir) ECRANS[av].sortir(cur);
  if (ECRANS[e] && ECRANS[e].entrer) ECRANS[e].entrer(cur);
  if (window.layoutSync) layoutSync(); refresh();
}
function sideShow(on) { ecranSet(on ? 'programme' : 'piloter'); }
// Aspect du robot : fermé, écorché ou schéma, un seul à la fois
function aspectSet(a) { ecorche = a === 'ecorche'; schema = a === 'schema'; aspectSync(); }
function aspectSync() { [['rbbtn', !ecorche && !schema], ['ecbtn', ecorche && !schema], ['skbtn', schema]].forEach(([id, on]) => $(id).setAttribute('aria-pressed', on)); }
// S'approcher, s'éloigner : le long du regard, dans les limites de la caméra
function zoomer(k) {
  if (!T.ok || T.op) return; const c = T.controls, t = c.target, d = T.camera.position.clone().sub(t), l = clamp(d.length() * k, c.minDistance || 0, c.maxDistance || Infinity);
  d.setLength(l).add(t); goView({ pos: d.toArray(), target: t.toArray() });
}
function robotReset(R) {
  if (playing) return;
  BD.next = []; essaiCur = null; NULLRUN = null; JOG.dir = null; R.estop = false;
  if (R.wk) wkReset(R);
  else { bdGoQ(R, R.q0); abDefaut(R, true); R.traces = []; bdTrClear(R); }
  R.err = null; R.msg = null; R.hitStop = null;
}
function bdTrClear(R) { R.traces = R.traces.filter(t => t.kind === 'P'); rebuildTraces(R); clearInk(); gestClear(R); }
// « Voir l'idée sur le robot » : deux points consécutifs du programme exemple de l'atelier, joués en MoveL, en MoveJ ou les deux
function ideaRun(R) {
  const W = R.wk; if (!W || playing || R.estop || !W.def.idea) return;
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
const GUIDE_T = ['Glisse le point orange, ou règle X : le robot calcule ses angles', 'Règle un moteur : dans Moteurs, glisse sur une ligne', 'Ouvre Leçons et clique un essai', 'Ouvre Courbes et rejoue la trajectoire de A à B'];
const GUIDE = { on: false, ok: [false, false, false, false] };
// Le guide parle du robot et du panneau Moteurs : il part de Piloter, d'où qu'on le lance (téléphone : l'onglet Moteurs)
function guideStart() {
  if (INSP.on) inspClose(); ecranSet('piloter'); const v = document.querySelector('#volets [data-volet="q"]'); if (v) v.click();
  GUIDE.on = true; GUIDE.ok = [false, false, false, false]; BD.dragSeen = !!T.dragged; guideSync();
}
function guideClose() { GUIDE.on = false; guideSync(); }
function guideMark(k) { const i = ['drag', 'jog', 'essai', 'traj'].indexOf(k); if (i < 0 || !GUIDE.on || GUIDE.ok[i]) return; GUIDE.ok[i] = true; guideSync(); }
function guideSync() {
  const el = $('guide'); if (el.hidden === GUIDE.on) { el.hidden = !GUIDE.on; document.body.classList.toggle('guidon', GUIDE.on); } if (!GUIDE.on) return;
  const i = GUIDE.ok.indexOf(false), done = i < 0;
  const h = `<span class="gd" aria-hidden="true">${GUIDE.ok.map((o, k) => `<i class="${o ? 'ok' : k === i ? 'on' : ''}"></i>`).join('')}</span><span>${done ? 'Tu as fait le tour : ouvre Programme et choisis un poste' : `Étape ${i + 1}/4 · ${GUIDE_T[i]}`}</span><button type="button" id="guide-x">${done ? 'Fermer' : 'Passer'}</button>`;
  if (el._h !== h) { const f = el.contains(document.activeElement); el._h = h; el.innerHTML = h; if (f) $('guide-x').focus({ preventScroll: true }); }
}
function tourShow(i) { if (i < 0) guideClose(); else guideStart(); }     // ancien nom (scripts de capture)
// ---------- Synchronisation, appelée par refresh() ----------
const MOT = t => `<button type="button" class="mot" aria-label="Définition : ${t.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '')}"><i>?</i><span>${t}</span></button>`;      // le nom lu à voix haute est sans balises
// Échap ferme la bulle, sans quitter le « ? » ni l'écran ; elle revient au passage suivant
window.addEventListener('keydown', e => { const m = e.key === 'Escape' && document.querySelector('.mot:is(:hover,:focus):not(.clos)'); if (m) { m.classList.add('clos'); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
['focusout', 'pointerout'].forEach(t => document.addEventListener(t, e => { const m = e.target.closest && e.target.closest('.mot.clos'); if (m && !m.contains(e.relatedTarget)) m.classList.remove('clos'); }));
// Ce qui vient d'arriver, dit au lecteur d'écran sans toucher au clavier. La zone est vidée d'abord : deux annonces pareilles sont dites deux fois. z : celle de la recherche, dont la fenêtre cache les autres
function annoncer(t, z = 'dit') { const e = $(z); e._dit = t; e.textContent = ''; clearTimeout(e._t); e._t = setTimeout(() => { e.textContent = String(t).replace(/<[^>]+>/g, ''); }, 150); }
function roleSync(id, toi, a, b) { const e = $(id), t = toi ? a : b; if (e.textContent !== t) { e.textContent = t; e.className = 'role ' + (toi ? 'toi' : 'lui'); } }
// Phrase du haut : quoi faire, puis ce qui vient d'être réglé et ce que le robot a calculé
const PHRASES = { piloter: ['Piloter', 'Tourne un moteur ou place l’outil, le robot calcule le reste.'], lecons: ['Leçons', 'Clique un essai et regarde ce que fait le robot.'], courbes: ['Courbes', 'Le robot va de A à B de deux façons. Compare le chemin et le temps.'], programme: ['Programme', 'Choisis un poste : le robot y travaille, ligne par ligne.'] };
const FLECHE = '<svg aria-hidden="true" width="26" height="12" viewBox="0 0 28 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h22M19 2l5 4-5 4"/></svg>';
// Le MGI n'a pas de solution : pourquoi, en deux ou trois mots, le début de son message (« Trop loin : … ») ; l'alerte du bas le dit en entier
const mgiNon = e => { const m = /^([^:]{3,32}): /.exec(e), t = m && !/branche/.test(m[1]) ? m[1].trim() : /posture|branche|φ/i.test(e) ? 'Posture impossible' : 'Hors d’atteinte'; return t[0].toLowerCase() + t.slice(1); };
function phraseSync(R, f, op) {
  const u = J => J.unit === '°' ? '°' : ' mm', nb = (v, J) => fr(v, J.unit === '°' ? 1 : 0) + u(J); let h;
  if (UI.ecran !== 'piloter' || !UI.agi) { const p = PHRASES[UI.ecran]; h = `<b>${p[0]}</b><span>${p[1]}</span>`; }
  else if (!op) h = `<b class="cq">${NOMS_Q[R.id][UI.qi]} à ${nb(R.q[UI.qi], R.joints[UI.qi])}</b><span class="sens">${FLECHE}MGD <span class="m">X = f(q)</span>${FLECHE}</span><b class="cx">${R.ops.map((J, i) => J.unit === 'mm' ? `<span>${opNom(J)} ${fr(f.op[i], 0)}</span>` : '').join('')}</b>`;
  else {
    const n = repNom(R), i = UI.xk, J = R.ops[i] || R.ops[0]; let t;
    if (n === 'base') t = `${opNom(J)} base à ${nb(R.target[R.ops[i] ? i : 0], J)}`;
    else if (n === 'outil' && !REP.fo) t = 'Repère outil';
    else t = `${REP_K[i]} ${n === 'util' ? '(le mien) à' : 'outil'} ${nb(poseDans(R)[i], repBornes(R, i))}`;
    h = `<b class="cx">${t}</b><span class="sens">${FLECHE}MGI <span class="m">q = f⁻¹(X)</span>${FLECHE}</span>${R.err ? `<b class="non">aucune solution, ${mgiNon(R.err)}</b>` : `<b class="cq">${R.joints.map((K, k) => `<span>${fr(R.q[k], 0)}${u(K)}</span>`).join('')}</b>`}`;
  }
  if (UI.ph !== h) { UI.ph = h; $('phrase').innerHTML = h; }
  const pre = UI.ecran === 'piloter' && !UI.agi && !GUIDE.on && !R.wk && !R.estop, ici = $('ici'); if (ici.hidden === pre) { ici.hidden = !pre; iciPlace(); }
  const c = BD.rows['q-1']; if (c) c.row.classList.toggle('cible', pre);
}
// L'étiquette « Commence ici » : à droite de la ligne du deuxième moteur
// Agrandissement de l'interface sur grand écran (--ech, 17_interface.css) : 1 ou 1,2
function echelle() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ech')) || 1; }
function iciPlace() {
  const e = $('ici'), c = BD.rows['q-1']; if (e.hidden || !c) return;
  const b = c.row.getBoundingClientRect(); e.style.left = b.right + 18 + 'px'; e.style.top = b.top + b.height / 2 - 19 + 'px'; e.style.visibility = b.width && b.right + 230 < innerWidth && !document.body.classList.contains('padon') ? '' : 'hidden';      // télécommande ouverte : ses valeurs sont à cette place
}
// Carte Calcul (le résultat en cours, avec ses nombres) ou Postures (les autres solutions du MGI)
const colV = (n, v, c) => `<div class="cv"><span class="m">${n}</span><span class="vec${c || ''}">${v.map(x => `<span>${frInt(x)}</span>`).join('')}</span></div>`;
const eta = (k, a, b) => `<p class="eta"><b>${k}</b><span>${a}<small>${b}</small></span></p>`;
function calcHTML(R, op) {
  const q = R.q, P = fkSafe(R, q).op, m = t => `<span class="m">${t}</span>`, deg = v => fr(v, 1) + '°';
  const som = (a, l) => `<div class="calc">${a}<span class="sg">=</span>${l.join('<span class="sg">+</span>')}</div>`;
  if (op && R.err) return '<p class="ctx">Aucune solution pour cette pose. Les moteurs gardent leur dernière posture possible.</p>';      // pas d'étapes : elles décriraient une autre pose
  if (R.id === 'r6') {
    const w = R.frames(q).wr, p = P.slice(0, 3);
    return !op ? som(colV('P', p, ' x'), [colV('W', w), colV('D<sub>6</sub> a', p.map((v, i) => v - w[i]))])
      : eta(1, m('W = P − D<sub>6</sub> a'), `(${w.map(frInt).join(' ; ')}) mm`) + eta(2, m('W') + ' donne ' + m('q<sub>1</sub> q<sub>2</sub> q<sub>3</sub>'), q.slice(0, 3).map(deg).join(' · ')) + eta(3, m('R') + ' donne ' + m('q<sub>4</sub> q<sub>5</sub> q<sub>6</sub>'), q.slice(3).map(deg).join(' · '));
  }
  if (R.id === 'delta') return !op ? `<div class="calc">${colV('P', P, ' x')}<p class="ctx">Trois sphères de rayon ${frInt(R.Lb)} mm, une par avant-bras : P est leur point commun sous la base.</p></div>`
    : [0, 1, 2].map(i => eta(i + 1, `${m('P')} donne ${m(`θ<sub>${i + 1}</sub>`)}`, `${deg(q[i])}, sans regarder les autres bras`)).join('');
  const L = [R.L1, R.L2, R.L3].filter(Boolean), th = []; L.forEach((_, i) => th.push((th[i - 1] || 0) + q[i]));
  const seg = L.map((l, i) => [l * Math.cos(th[i] * DEG), l * Math.sin(th[i] * DEG)]), s3 = R.id === 'scara', nq = s3 ? 'q' : 'θ';
  if (!op) return som(colV('P', P.slice(0, s3 ? 3 : 2), ' x'), seg.map((v, i) => colV(`L<sub>${i + 1}</sub>`, s3 ? [...v, i ? P[2] : 0] : v)));
  const W3 = R.redundant ? [P[0] - seg[2][0], P[1] - seg[2][1]] : P, k = R.redundant ? 1 : 0;
  return (k ? eta(1, m('W = P − L<sub>3</sub>'), `(${W3.map(frInt).join(' ; ')}) mm, φ étant choisi`) : '')
    + eta(k + 1, `La distance donne ${m(nq + '<sub>2</sub>')}`, `${frInt(Math.hypot(W3[0], W3[1]))} mm, donc ${deg(q[1])}`) + eta(k + 2, `La direction donne ${m(nq + '<sub>1</sub>')}`, deg(q[0]) + (k ? `, puis θ₃ = ${deg(q[2])}` : ''))
    + (s3 ? eta(3, `${m('Z')} et ${m('φ')} donnent ${m('d<sub>3</sub> q<sub>4</sub>')}`, `${frInt(q[2])} mm · ${deg(q[3])}`) : '');
}
function calcSync(R) {
  const c = $('bc-c'), op = R.mode === 'op', cf = R.cfgDefs, post = UI.carte === 'post' && cf.length > 0, k = [R.id, op, post].join('|');
  c.hidden = repNom(R) === 'util';
  if (UI.calc !== k) {
    UI.calc = k; BD.ck = '';
    c.innerHTML = `<div class="tete"><h2>${post ? 'Postures' : 'Calcul ' + (op ? 'MGI' : 'MGD')}</h2>${cf.length ? `<button type="button" class="tous" id="cartebtn" title="${post ? 'Le calcul en cours' : 'Les autres postures qui donnent la même pose'}">${post ? 'Calcul' : 'Postures'}</button>` : ''}${MOT(post ? 'Plusieurs jeux d’angles donnent la même pose de l’outil. Barré : cette posture n’existe pas ici.' : op ? 'Modèle géométrique inverse : on choisit où va l’outil, on calcule les angles.' : 'Modèle géométrique direct : on connaît les angles, on calcule où arrive l’outil.')}</div>
      ${post ? `<div class="posts">${cf.map(d => `<span role="group" aria-label="${d.label}"><i>${d.label}</i>${d.options.map(o => `<button type="button" class="chip" data-key="${d.key}" data-v="${o.v}">${o.label}</button>`).join('')}</span>`).join('')}</div>` : '<div id="calc-n"></div>'}
      <button type="button" class="link" id="calctout">Tout le calcul</button>`;
    BD.chips = [...c.querySelectorAll('.chip')];
  }
  const n = $('calc-n'); if (n) { const h = calcHTML(R, op); if (n._h !== h) { n._h = h; n.innerHTML = h; } }
}
// Définition d'une singularité, sous le « ? » : un robot série y perd un mouvement ; la plateforme du Delta peut aussi en gagner un (Chablat et Wenger, définitions 3 et 4 ; docs/PHYSIQUE.md)
const SG_DEF = R => R.id === 'delta' ? 'Posture où la plateforme perd un mouvement (bras tendu), ou en gagne un que les moteurs ne tiennent pas (avant-bras parallèles). 100 : loin ; 0 : dessus.'
  : 'Posture où le robot perd une direction de mouvement : bras tendu, ou deux axes alignés. Le calcul inverse s’emballe. 100 : loin ; 0 : dessus.';
function bandSync(R) {
  bandBuild(R); outilBuild(R); abDefaut(R);
  const wk = R.id + (R.wk ? R.wk.def.id : ''); if (BD.wk !== wk) { BD.wk = wk; essaiCur = null; BD.next = []; BD.es = ''; }      // atelier ouvert ou fermé : plus d'essai en cours
  const f = fkSafe(R, R.q), op = R.mode === 'op', busy = !!playing || !!R.estop, xv = op ? R.target : f.op, si = singInfo(R, R.q);
  R.joints.forEach((J, i) => { const p = (R.q[i] - J.min) / (J.max - J.min); bdSet('q', i, J, R.q[i], busy, p < 0.03 || p > 0.97 ? 'butée' : si.tags[i], PD.hov === i || !op && UI.qi === i); });
  const rn = repNom(R), xon = i => op && UI.agi && UI.xk === i;
  if (rn === 'base') { R.ops.forEach((J, i) => bdSet('x', i, J, xv[i], busy, '', xon(i))); if (R.redundant) bdSet('p', 0, PHI_J, wrap180(f.op[2]), busy, '', false); }
  else { poseDans(R).forEach((x, i) => bdSet('f', i, repBornes(R, i), x, busy, '', xon(i))); if (rn === 'util') mienLignes(R).forEach(i => bdSet('u', i, mienJ(R, i), mienVal(R, i), busy, '', false)); }
  $('bc-x').classList.toggle('err', op && !!R.err);
  roleSync('role-q', !op, 'Tu règles', 'Calculés'); roleSync('role-x', op, 'Tu places', 'Calculé');
  { const z = sensZ(R), s = $('sensz'), g = s.previousElementSibling; if (s.textContent !== z.t) s.textContent = z.t; if (g._a !== z.a) { g._a = z.a; g.style.transform = `rotate(${z.a}deg)`; } }
  calcSync(R); phraseSync(R, f, op);
  // Coude, bras, épaule, poignet : la configuration actuelle, et celles qui n'existent pas pour cette pose (barrées)
  const tg = op ? R.target : f.op, cfgNow = op ? R.cfg : R.detectCfg(R.q), ck = R.id + tg.map(v => v.toFixed(1)).join() + JSON.stringify(cfgNow);
  if (BD.ck !== ck) { BD.ck = ck; const ok = validCfgs(R, tg); BD.chips.forEach(c => { const k = c.dataset.key, v = +c.dataset.v, on = cfgNow[k] === v; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); c.classList.toggle('nope', !ok.some(o => sameCfg({ ...cfgNow, [k]: v }, o))); }); }
  BD.chips.forEach(c => { c.disabled = busy; });
  // Jauge de singularité (mise à jour sur place)
  if (!BD.sgDom) {
    const g = $('sgauge'); g.innerHTML = '<svg role="img" width="74" height="46" viewBox="0 0 74 46"><path class="sg-r" d="M7 40a30 30 0 0 1 60 0" pathLength="100"/><path class="sg-v" d="M7 40a30 30 0 0 1 60 0" pathLength="100"/><text x="37" y="41" text-anchor="middle"></text></svg><div><h2>Singularité</h2><em></em><span class="sg-f"></span></div>'
      + MOT(SG_DEF(R));
    BD.sgDom = { mot: g.querySelector('.mot'), def: SG_DEF(R), svg: g.querySelector('svg'), em: g.querySelector('em'), bar: g.querySelector('.sg-v'), n: g.querySelector('text'), f: g.querySelector('.sg-f') };
  }
  if (BD.sgDom.def !== SG_DEF(R)) { const t = BD.sgDom.def = SG_DEF(R), m = BD.sgDom.mot; m.setAttribute('aria-label', 'Définition : ' + t); m.lastElementChild.textContent = t; }
  const sgN = Math.round(si.v * 100), sgK = `${si.cls}|${si.st}|${sgN}|${si.bar}|${si.line}`;
  if (BD.sg !== sgK) {
    BD.sg = sgK; const D = BD.sgDom;
    D.em.className = si.cls; D.em.textContent = si.cls === 'ok' ? 'Tu en es loin' : si.cls === 'x' ? 'Tu en es tout près' : si.st[0].toUpperCase() + si.st.slice(1);
    D.bar.style.strokeDasharray = `${sgN} 200`; D.bar.style.stroke = si.bar; D.n.textContent = sgN; D.svg.setAttribute('aria-label', `Éloignement de la singularité : ${sgN} sur 100`);
    if (D.f._h !== si.line) { D.f._h = si.line; D.f.innerHTML = si.line; }
  }
  // Essais
  // Boutons gardés d'un essai à l'autre, et jamais désactivés : le clavier reste sur celui qu'on vient de lancer (essaiGo refuse de lui-même pendant un mouvement)
  const es = R.id + '|' + essaiCur + '|' + busy, ez = $('essais');
  if (ez._r !== R.id) { ez._r = R.id; BD.es = ''; ez.innerHTML = ESSAIS[R.id].map((E, i) => `<button type="button" data-es="${i}"><b>${E.n}</b><span>${E.s}</span></button>`).join(''); }
  if (BD.es !== es) { BD.es = es; [...ez.children].forEach((b, i) => { b.setAttribute('aria-pressed', essaiCur === i); b.setAttribute('aria-disabled', busy); }); }
  $('wsbtn').setAttribute('aria-pressed', showWS); $('ellbtn').setAttribute('aria-pressed', ellOn);
  // Menu Plus, panneaux posés sur la scène
  if (!BD.act) BD.act = { ws: qsa('#settings [data-act="ws"]'), ell: qsa('#settings [data-act="ell"]'), panel: qsa('#settings [data-act="panel"]'), pad: qsa('#settings [data-act="pad"]') };
  BD.act.ws.forEach(b => b.setAttribute('aria-pressed', showWS));
  BD.act.ell.forEach(b => b.setAttribute('aria-pressed', ellOn));
  BD.act.panel.forEach(b => b.setAttribute('aria-pressed', !panel.hidden));
  BD.act.pad.forEach(b => b.setAttribute('aria-pressed', document.body.classList.contains('padon')));
  const wp = $('wk-prgtog'); if (wp) wp.setAttribute('aria-pressed', prgShow);
  if (FB.ok) R.gestG.visible = UI.trace;
  $('trbtn').setAttribute('aria-pressed', UI.trace); if ($('robotsel').value !== R.id) $('robotsel').value = R.id; aspectSync();
  if (drawer.hidden === prgShow) drawerSync();
  guideSync();
  const X = ECRANS[UI.ecran]; if (X && X.sync) X.sync(R);
}
// ---------- Écouteurs ----------
// Contour de la ligne réglée au clavier (.fv). Une classe et non :has() dans la feuille : ces sélecteurs faisaient recalculer les styles de toute la page à chaque image
['focusin', 'focusout'].forEach(t => document.addEventListener(t, e => { if (e.target.classList && e.target.classList.contains('regle2')) { const r = e.target.closest('.rg'); if (r) r.classList.toggle('fv', t === 'focusin' && e.target.matches(':focus-visible')); } }));
{
  const band = $('band');
  const ligne = t => { const r = t.closest && t.closest('.rg'); return r && { row: r, sp: r.dataset.sp, i: +r.dataset.i }; };
  // Clavier : le curseur natif de la ligne (flèches, Page, Début, Fin)
  band.addEventListener('input', e => {
    const t = e.target, L = ligne(t); if (!L || t.type !== 'range' || playing) return;
    bdPrend(cur, L.sp); bdAxis(cur, L.sp, L.i, +t.value); refresh();
  });
  band.addEventListener('change', e => {
    const t = e.target, L = ligne(t); if (!L || playing) return; const R = cur;
    if (t.type === 'range') { bdPose(L.sp); refresh(); return; }
    const J = bdJ(R, L.sp, L.i), v = parseFloat(t.value.replace(',', '.').replace(/[−–]/, '-'));
    if (Number.isFinite(v)) { bdPrend(R, L.sp); bdAxis(R, L.sp, L.i, clamp(v, J.min, J.max)); bdPose(L.sp); }
    refresh(); t.value = fr(bdVal(R, L.sp, L.i), J.unit === '°' ? 1 : 0);
  });
  band.addEventListener('keydown', e => {
    const L = ligne(e.target); if (!L) return; const d = BD.rows[`${L.sp}-${L.i}`];
    if (e.target.type === 'text') {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      if (e.key === 'Escape') e.target.value = fr(bdVal(cur, L.sp, L.i), 1);
      d.el.focus(); e.preventDefault(); e.stopPropagation();
    } else if (e.key === 'Enter' || /^[0-9]$/.test(e.key) || e.key === '-') { d.nb.focus(); d.nb.select(); if (e.key === 'Enter') e.preventDefault(); e.stopPropagation(); }
  });
  // Glisser sur toute la ligne : la valeur part de là où elle est (pas de saut au premier contact) ; Maj : dix fois plus fin ; sans bouger : on écrit la valeur
  band.addEventListener('pointerdown', e => {
    if (!e.target.classList.contains('prise') || playing || e.button > 0) return;
    const L = ligne(e.target), R = cur; e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (x) {}
    UI.gl = { ...L, R, J: bdJ(R, L.sp, L.i), x: e.clientX, v: 0, w: L.row.getBoundingClientRect().width || 1, va: false };
  });
  band.addEventListener('pointermove', e => {
    const G = UI.gl; if (!G || playing || G.R !== cur) return; const dx = e.clientX - G.x; if (!G.va && Math.abs(dx) < 4) return;
    if (!G.va) { G.va = true; bdPrend(cur, G.sp); G.v = bdVal(cur, G.sp, G.i); G.row.classList.add('tient'); }
    G.v = clamp(G.v + dx / G.w * (G.J.max - G.J.min) * (e.shiftKey ? 0.1 : 1), G.J.min, G.J.max); G.x = e.clientX;
    bdAxis(cur, G.sp, G.i, Math.round(G.v / G.J.step) * G.J.step); refresh();
  });
  const lache = e => {
    const G = UI.gl; if (!G) return; UI.gl = null; G.row.classList.remove('tient');
    if (G.va) { bdPose(G.sp); refresh(); } else if (e.type === 'pointerup' && G.R === cur) { const d = BD.rows[`${G.sp}-${G.i}`]; if (d) { d.nb.focus(); d.nb.select(); } }
  };
  ['pointerup', 'pointercancel'].forEach(t => band.addEventListener(t, lache));
  band.addEventListener('pointerover', e => {
    const r = e.target.closest('.rg'), h = r && r.dataset.sp === 'q' ? +r.dataset.i : null;
    if (PD.hov !== h && !PD.hudHov) { PD.hov = h; if (cur.mode === 'joint' && !playing) hot = h; updateLabels(cur); refresh(); }
    const c = e.target.closest('.chip'), hc = c && !c.classList.contains('nope') ? { ...(cur.mode === 'op' ? cur.cfg : cur.detectCfg(cur.q)), [c.dataset.key]: +c.dataset.v } : null;
    if (JSON.stringify(hc) !== JSON.stringify(hoverCfg)) { hoverCfg = hc; if (cur.mode === 'op') updateGhost(cur); }
  });
  band.addEventListener('pointerleave', () => { if (PD.hov !== null) { PD.hov = null; hot = null; updateLabels(cur); refresh(); } if (hoverCfg) { hoverCfg = null; updateGhost(cur); } });
  band.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || playing) return;
    const R = cur;
    if (b.dataset.rep) {
      repChoisir(R, b.dataset.rep); if (R.mode !== 'op') setMode(R, 'op'); UI.agi = true; UI.xk = 0; refresh();
      const n = document.querySelector(`#bc-x [data-rep="${b.dataset.rep}"]`); if (n) n.focus({ preventScroll: true }); return;
    }
    if (b.id === 'mienici') { mienPoser(R); refresh(); return; }
    if (b.id === 'mien3') { PD.teach = 0; PD.tp = []; PD.msg = null; padShow(true); return; }
    if (b.id === 'cartebtn') { UI.carte = UI.carte === 'post' ? 'calc' : 'post'; refresh(); $('cartebtn').focus({ preventScroll: true }); return; }
    if (b.id === 'calctout') { calcOpen = true; const d = $('calcbox'); if (d) d.open = true; setPane('ana', true); panelShow(true); return; }
    if (b.classList.contains('chip')) { bdGeste(); setMode(R, 'op'); if (R.mode === 'op') { R.cfg = { ...R.cfg, [b.dataset.key]: +b.dataset.v }; solveCurrent(R); } R.msg = null; refresh(); return; }
  });
  $('essais').addEventListener('click', e => { const b = e.target.closest('[data-es]'); if (b) essaiGo(+b.dataset.es); });
  $('ellbtn').addEventListener('click', () => { ellSet(!ellOn); refresh(); });
  $('trclear').addEventListener('click', () => { bdTrClear(cur); refresh(); });
  $('guide').addEventListener('click', e => { if (!e.target.closest('#guide-x')) return; guideClose(); const b = document.querySelector('#ecrans [aria-current]'); if (b) b.focus({ preventScroll: true }); });
  $('ecrans').addEventListener('click', e => { const b = e.target.closest('[data-ecran]'); if (b) ecranSet(b.dataset.ecran); });
  $('rbbtn').addEventListener('click', () => aspectSet('robot'));
  $('zplus').addEventListener('click', () => zoomer(1 / 1.2)); $('zmoins').addEventListener('click', () => zoomer(1.2));
  $('seulbtn').addEventListener('click', () => { const on = document.body.classList.toggle('seul'); $('seulbtn').setAttribute('aria-pressed', on); if (window.layoutSync) layoutSync(); });
  $('departbtn').addEventListener('click', () => { robotReset(cur); refresh(); });
  $('trbtn').addEventListener('click', () => { UI.trace = !UI.trace; refresh(); });
  $('keep2').addEventListener('click', () => $('keep').showModal()); $('guide2').addEventListener('click', () => guideStart());
  document.body.dataset.volet = 'q';
  $('volets').addEventListener('click', e => { const b = e.target.closest('[data-volet]'); if (!b) return; document.body.dataset.volet = b.dataset.volet; qsa('#volets [data-volet]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (window.layoutSync) layoutSync(); });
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
// ---------- Tests intégrés : guide, phrase du haut, singularité, étiquette de l'outil, arrêt du programme, clavier, Projection ----------
TESTS_ECRAN.push(add => {
  const r0 = cur.id, e0 = UI.ecran, v = $('voile'), charge = v && !v.classList.contains('fin'), S = { frame: PD.frame, agi: UI.agi, vu: CB.vu, carte: UI.carte, touches: TOUCHES, plie: LC.plie, prg: [prgShow, prgOpen], hist: ROBOTS.map(R => R.prgHist), ls: ['atelier2-cards', 'atelier2-touches'].map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } }) };
  const remettre = selfTestEtat(), txt = s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ') : ''; }, touche = (e, k) => e.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), vu = id => getComputedStyle($(id)).display !== 'none', net = R => { selectRobot(R.id); if (R.wk) wkClose(R); playing = null; BD.next = []; R.estop = false; R.err = null; PD.frame = 'base'; poserQ(R, R.q0); setMode(R, 'joint'); refresh(); };
  if (charge) v.classList.add('fin');      // ?test joue sous l'écran de chargement, qui retient le clavier et le focus
  try {
    // 1. Le guide part de Piloter, d'où qu'on le lance, et ses premières étapes se valident au clavier
    net(byId.r2); ecranSet('lecons'); $('guide2').click(); const g0 = UI.ecran === 'piloter' && vu('bc-q') && GUIDE.on && !GUIDE.ok[0];
    const bouge = (id, d) => { const c = $(id); c.value = +c.value + d; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); };
    bouge('bd-x-0', 5); const g1 = GUIDE.ok[0]; bouge('bd-q-1', 5); const g2 = GUIDE.ok[1]; GUIDE.ok = [true, true, true, true]; guideSync(); const fin = txt('#guide'); guideClose();
    add('Guide : lancé depuis Leçons, il ouvre Piloter et se valide aussi au clavier', g0 && g1 && g2 && /choisis un poste/.test(fin), [g0, g1, g2].join(', ') + ' ; ' + fin);
    // 2. Hors de portée : la phrase et la carte disent qu'il n'y a pas de solution, et pourquoi, sans donner d'angles
    { const L = [[byId.r2, 360, /aucune solution, trop loin$/], [byId.r2, 5, /aucune solution, trop près/], [byId.r6, 760, /aucune solution, trop loin$/]].map(([R, x, re]) => { net(R); ecranSet('piloter'); setMode(R, 'op'); R.target = R.target.map((t, i) => i ? (R.id === 'r2' && x < 50 ? 5 : t) : x); UI.agi = true; UI.xk = 0; solveCurrent(R); UI.carte = 'calc'; refresh(); const p = txt('#phrase'); return R.err && re.test(p) && !p.includes('°') && !/\d/.test(txt('#calc-n')) ? '' : R.name + ' : ' + p + ' | ' + txt('#calc-n'); }).filter(Boolean);
      net(byId.r2); setMode(cur, 'op'); UI.agi = true; refresh(); const bon = /°/.test(txt('#phrase')) && !/aucune/.test(txt('#phrase'));
      add('Piloter : pose hors de portée, « aucune solution » et la raison, pas d’angles faux', !L.length && bon, L.join(' ; ') || 'trop loin, trop près, 6 axes'); }
    // 3. Singularité : la définition du Delta dit aussi le mouvement gagné ; elle change avec le robot
    { const d = () => document.querySelector('#sgauge .mot'), lit = id => { net(byId[id]); return [d().getAttribute('aria-label'), d().lastElementChild.textContent]; }, a = lit('delta'), b = lit('r2'); add('Singularité : sur le Delta, la définition dit aussi le mouvement gagné', a.every(t => /gagne/.test(t) && /avant-bras parallèles/.test(t)) && b.every(t => !/gagne/.test(t) && /perd une direction/.test(t)), a[1].slice(0, 90)); }
    // 4. Étiquette de l'outil : jamais sur le point orange, cinq robots, huit directions, trois reculs
    if (T.ok) { const C = T.camera, p0 = C.position.clone(), q0 = C.quaternion.clone(), but = T.controls.target.clone(), ko = []; let n = 0; const w = V3();
      ROBOTS.forEach(R => { net(R); ecranSet('piloter'); UI.agi = false; VUE.num = true; refresh(); syncScene(); for (let k = 0; k < 24; k++) { const a = (k % 8) * Math.PI / 4 + 0.35, d = [900, 1500, 2600][(k / 8) | 0]; C.position.set(but.x + d * Math.cos(a), but.y + d * Math.sin(a), but.z + d * 0.45); C.lookAt(but); C.updateMatrixWorld(); badgesPose(R.kit); placeLabels(); const L = T.toolLab; if (!L.vis) continue; n++;
        L.obj.getWorldPosition(w).project(C); const x = (w.x + 1) / 2 * T.w, y = (1 - w.y) / 2 * T.h; if (Math.abs(L.cx - x) < L.w / 2 + 9 && Math.abs(L.cy - y) < L.h / 2 + 9) ko.push(R.id + ' vue ' + k); } });
      C.position.copy(p0); C.quaternion.copy(q0); C.updateMatrixWorld(); add('« Outil · glisse-moi » ne couvre jamais le point à glisser', n > 40 && !ko.length, ko.slice(0, 5).join(', ') || n + ' vues'); }
    // 5. « Commence ici » n'invite pas à glisser quand l'arrêt d'urgence bloque tout
    { net(byId.r2); UI.agi = false; ecranSet('piloter'); refresh(); const a = !$('ici').hidden; estopToggle(cur); const b = $('ici').hidden; ecranSet('courbes'); CB.vu = false; refresh(); const c = $('cb-ici').hidden; estopToggle(cur); refresh(); const d = !$('cb-ici').hidden; add('Arrêt d’urgence : « Commence ici » s’efface, puis revient', a && b && c && d, [a, b, c, d].join(', ')); }
    // 6. Programme : « Exécuter » devient « Arrêter » ; le robot reste où il est, sans arrêt d'urgence ; torche coupée ; double-clic sans effet ; Échap ; bouton d'arrêt d'urgence
    { const R = byId.r6; net(R); ecranSet('programme'); wkOpen(R, WORKS.r6.findIndex(w => w.id === 'soudure')); refresh(); $('wk-demo').click(); const b = $('prgrun'), lance = () => { wkReset(R); poserQ(R, R.wk.def.q0 || R.q0); refresh(); b.focus(); b.click(); };
      lance(); const m0 = b.textContent; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 })); const dbl = !!playing; let c = playing ? playing.t0 : 0, k = 0; while (playing && !R.grip && k++ < 4000) { c += 20; stepPlay(c); } refresh();
      const li = R.prgCur, q = R.q.slice(), arc = R.grip, foc = document.activeElement === b; b.click(); stepPlay && stepMotion(0.05); const ok = arc === 1 && !playing && !R.grip && !R.estop && R.q.every((x, i) => x === q[i]) && R.prgCur === -1 && b.textContent === 'Exécuter' && !b.disabled && document.activeElement === b;
      add('Programme : « Arrêter » arrête le cycle sur place, sans arrêt d’urgence, et garde le clavier', m0 === 'Arrêter' && dbl && foc && ok && txt('#prgmsg').includes('à la ligne ' + (li + 1) + '.'), `${m0}, ${txt('#prgmsg').slice(0, 60)}`);
      bdAxis(R, 'q', 0, R.q[0] + 2); const libre = Math.abs(R.q[0] - q[0] - 2) < 1e-6; lance(); touche(document.body, 'Escape'); const ech = !playing && !R.estop && UI.ecran === 'programme';
      lance(); const u = $('prgau'); u.focus(); u.click(); const e1 = !playing && R.estop && u.getAttribute('aria-pressed') === 'true' && !!$('alerts').querySelector('[data-rearme]') && document.activeElement === u; u.click(); const e2 = !R.estop && u.getAttribute('aria-pressed') === 'false';
      add('Programme : la main revient après « Arrêter », Échap arrête aussi, arrêt d’urgence au clavier', libre && ech && e1 && e2, [libre, ech, e1, e2].join(', '));
      // 7. Le clavier garde sa place : supprimer, remplacer, tout effacer, essais
      R.progs = JSON.parse(JSON.stringify(R.progs)); R.prgHist = {}; const F = s => { const x = document.querySelector('#prglist ' + s); x.focus(); x.click(); return document.activeElement; }, f1 = F('[data-pdel="2"]'), f2 = F('[data-pmod="0"]'), n = progOf(R).length, f3 = F(`[data-pdel="${n - 1}"]`), z = $('prgclr'); z.focus(); z.click(); const f4 = document.activeElement;
      net(byId.r2); ecranSet('lecons'); lcEssais(true); refresh(); const es = document.querySelector('#essais [data-es="1"]'); es.focus(); es.click(); refresh(); const f5 = document.activeElement === es && es.isConnected && es.getAttribute('aria-pressed') === 'true'; lcEssais(false);
      add('Clavier : il reste en place après Supprimer, Remplacer, Tout effacer et un essai', f1.dataset.pdel === '2' && f2.dataset.pmod === '0' && f3.dataset.pdel === String(n - 2) && f4.id === 'prgundo' && f5, [f1.dataset.pdel, f2.dataset.pmod, f3.dataset.pdel, f4.id, f5].join(', ')); }
    // 8. Ce que disent les textes : la pince nommée, un seul mot par chose, le compte des labos
    { net(byId.r6); ecranSet('programme'); wkClose(cur); prgSet(true); refresh(); const g = ['G', 'O'].map(k => txt(`#drawer [data-add="${k}"]`)), nl = Object.keys(PHYS_LABS).length, i = txt('#inspbtn'), F = findItems().filter(x => x.c === 'action').map(x => x.t); add('Un mot par chose : la pince, les postes, l’intérieur et ses labos', g.join() === 'Fermer la pince,Ouvrir la pince' && i.includes(nl + ' labos') && $('inspbtn').title.includes(nl + ' labos') && !F.concat(FIND_CATS.map(c => c[1]), Object.values(FIND_H)).some(t => /ateliers|ouvrir le robot/i.test(t)) && F.includes('Intérieur'), g.join(', ') + ' ; ' + i); }
    // 9. Annonces : objectif atteint, résultats de la recherche ; pas de balise dans une définition, compteur de Courbes muet
    { const R = byId.r2; net(R); ecranSet('programme'); wkOpen(R, 0); const W = R.wk, vrai = W.def.goals; let k = 0; $('dit')._dit = ''; W.def.goals = () => [{ ok: k > 0, t: '<b>Un</b>' }, { ok: k > 1, t: 'Deux' }]; W.dits = null; try { refresh(); const a = $('dit')._dit; k = 1; refresh(); const b = $('dit')._dit; k = 2; refresh(); const c = $('dit')._dit; k = 0; refresh(); $('dit')._dit = ''; refresh(); const d = $('dit')._dit;
        findOpen('mgi'); const n = $('fd-dit')._dit; $('fd-q').value = 'zzzz'; findRender(); const z = $('fd-dit')._dit; $('find').close(); const M = [...document.querySelectorAll('.mot')].map(m => m.getAttribute('aria-label')).filter(t => /[<>]/.test(t));
        add('Annonces : objectif, poste réussi, nombre de résultats, sans balises ; le compteur de Courbes se tait', !a && /Un/.test(b) && /1 sur 2/.test(b) && /Poste réussi/.test(c) && !d && /^\d+ résultats$/.test(n) && /^Rien pour/.test(z) && !M.length && $('cb-tps').getAttribute('aria-live') === 'off', [b, c, n, z, M.length + ' avec balises'].join(' | ')); } finally { W.def.goals = vrai; W.done = false; W.dits = null; if ($('find').open) $('find').close(); } wkClose(R); }
    // 10. Bulle « ? » fermée par Échap ; touches seules coupées par Plus, sauf Ctrl + K et l'écriture d'une valeur
    { net(byId.r2); ecranSet('piloter'); refresh(); const m = document.querySelector('#sgauge .mot'); m.focus(); touche(m, 'Escape'); const a = m.classList.contains('clos') && document.activeElement === m; m.blur(); const b = !m.classList.contains('clos');
      const essai = () => { document.body.focus(); touche(document.body, '/'); const o = $('find').open; if (o) $('find').close(); return o; }; if (!TOUCHES) $('touchbtn').click(); const c = essai(); $('touchbtn').click(); const d = essai(), l = $('bd-q-1'); l.focus(); touche(l, '4'); const e = document.activeElement === $('bd-q-1-v'), f = $('touchbtn').getAttribute('aria-pressed'); $('touchbtn').click();
      add('Échap ferme la bulle « ? » ; les raccourcis à une touche se coupent, on écrit encore une valeur', a && b && c && !d && e && f === 'false' && TOUCHES, [a, b, c, !d, e, f].join(', ')); }
    // 11. Projection : les panneaux et les leçons grandissent vraiment, sans sortir de la fenêtre
    if (innerWidth >= 1180) { const P = document.documentElement.classList, on = P.contains('proj'), L = [['piloter', '#bc-q h2'], ['lecons', '#lc-fiche h2'], ['courbes', '#cb-voir'], ['programme', '#side h2']], taille = s => { const e = document.querySelector(s); return parseFloat(getComputedStyle(e).fontSize) * (e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 0); }; const bascule = () => { const p = P.contains('proj'); $('projbtn').click(); if (P.contains('proj') === p) P.toggle('proj'); };      // ?test joue avant que le bouton soit branché (14_demarrage.js)
      if (on) bascule(); net(byId.r6);
      const mes = L.map(([e, s]) => { ecranSet(e); refresh(); const a = taille(s); bascule(); const b = taille(s), sort = [...document.querySelectorAll('header.top > *, #dock, #band .pan, #side')].filter(x => x.offsetWidth && getComputedStyle(x).visibility !== 'hidden').some(x => { const r = x.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }); bascule(); return { e, k: b / a, sort }; }); if (on) bascule();
      add('Projection : tout grandit d’au moins 12 %, leçons comprises, rien ne sort de la fenêtre', mes.every(m => m.k > 1.12 && !m.sort), mes.map(m => m.e + ' × ' + m.k.toFixed(2) + (m.sort ? ' (sort)' : '')).join(', ')); }
  } finally {
    if ($('find').open) $('find').close(); guideClose(); playing = null; BD.next = []; ROBOTS.forEach((R, i) => { R.estop = false; R.err = null; R.prgHist = S.hist[i]; }); Object.assign(UI, { agi: S.agi, carte: S.carte }); CB.vu = S.vu; PD.frame = S.frame; TOUCHES = S.touches; touchesSync(); LC.plie = S.plie; ellSet(false);
    ['atelier2-cards', 'atelier2-touches'].forEach((k, i) => { try { if (S.ls[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.ls[i]); } catch (e) {} }); [prgShow, prgOpen] = S.prg; remettre(); if (cur.id !== r0) selectRobot(r0); ecranSet(e0); refresh(); if (charge) v.classList.remove('fin');
  }
});

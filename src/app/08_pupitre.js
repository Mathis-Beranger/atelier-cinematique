// =====================================================================
// 4 quater. Programme (pupitre) et ateliers industriels (carte de gauche)
// =====================================================================
// Un programme par contexte : le travail libre ('libre') et chaque atelier ont le leur. R.prgVer change à chaque modification (liste et repères 3D à refaire).
let prgOpen = false;
const PRG_MAX = 80;
ROBOTS.forEach(R => Object.assign(R, { progs: {}, ptN: {}, tab: 'wk', wk: null, wkState: {}, wkRan: null, gripMsg: null, gripFx: null, prgMsg: null, prgCur: -1, prgBad: -1, prgVer: 0, prgWhy: [], dip: null, dipD: 0.32, cmdT: 9, vide: 0, broche: 0, arc: 0, arcT: 0, hitT: 0, gripW: 0 }));
R2.tool0 = R3.tool0 = 'pen'; SCARA.tool0 = R6.tool0 = 'grip'; DELTA.tool0 = null;
[R2, R3, R6, DELTA].forEach(R => { R.grip = 0; R.gripV = 0; });
const WK_DONE = (() => { try { return JSON.parse(localStorage.getItem('atelier2-wk')) || {}; } catch (e) { return {}; } })();
const pkey = R => R.wk ? R.wk.def.id : 'libre';
const progOf = R => R.progs[pkey(R)] || (R.progs[pkey(R)] = []);
const prgPoint = (R, name) => { const f = fkOK(R, R.q); return f.err ? null : { q: R.q.slice(), op: f.op.slice(), cfg: R.detectCfg(R.q), tip: f.tip.slice(), name }; };
function prgAdd(R, k) {
  const P = progOf(R), key = pkey(R);
  if (P.length >= PRG_MAX) { R.prgMsg = { bad: true, text: `Programme plein (${PRG_MAX} lignes).` }; return; }
  if (k === 'J' || k === 'L') {
    const p = prgPoint(R, 'P' + ((R.ptN[key] || 0) + 1)); if (!p) { R.prgMsg = { bad: true, text: 'Posture impossible : pas de point enregistré.' }; return; }
    R.ptN[key] = (R.ptN[key] || 0) + 1; P.push({ k, p });
  } else P.push({ k });
  R.prgMsg = null; R.prgBad = -1; R.prgVer++;
}
// Coordonnées d'un point, telles que le pupitre les affiche
function prgCoords(R, p) {
  const o = p.op, u = R.ops.map((J, i) => `${J.label} ${J.unit === '°' ? frInt(o[i]) + '°' : frInt(o[i])}`);
  if (R.redundant) u.push(`φ ${frInt(o[2])}°`);
  return u.join(' · ');
}
const drawerHTML = R => {
  const t = actsOf(R);
  return `<div class="dw-row"><b class="dw-t">Trajectoire</b>
    <div class="dw-btns"><button type="button" class="btn" id="setP" title="Enregistre la pose actuelle comme point suivant. Autant de points que tu veux : MoveJ et MoveL les enchaînent dans l’ordre, avec arrêt à chacun.">+ Poser A</button><button type="button" class="btn q" id="runJ">▶ MoveJ</button><button type="button" class="btn x" id="runL">▶ MoveL</button>${R.cycle ? '<button type="button" class="btn x" id="runC">▶ Cycle 25-305-25</button>' : ''}<button type="button" class="link" id="clear">Effacer</button></div>
    <div class="prof"><span>Profil</span><div class="seg mini" role="group" aria-label="Profil de vitesse, pour la trajectoire et le programme"><button type="button" data-prof="trap" title="Accélération, palier à Vmax, freinage">Trapèze</button><button type="button" data-prof="tri" title="Accélération puis freinage, sans palier">Triangle</button></div><button type="button" class="link" id="lawgo" title="Régler la vitesse et l’accélération, voir la charge des moteurs et les courbes x(t), v(t), a(t)">Vitesse</button></div></div>
  <div class="dw-pts" id="dwpts" aria-label="Points posés"></div>
  <p id="trajmsg" aria-live="polite"></p>
  <div class="dw-row dw-prg"><b class="dw-t">Programme</b><span class="dw-sum" id="prgsum"></span><button type="button" class="btn x" id="prgrun">▶ Exécuter</button><button type="button" class="dw-tog" id="prgtog" aria-controls="prgbox" aria-expanded="${prgOpen}" title="Ouvrir ou fermer le programme">${prgOpen ? '▼' : '▲'}</button></div>
  <p id="prgmsg" aria-live="polite"></p>
  <div class="dw-body" id="prgbox">
    <div class="chrono" id="chrono" aria-label="Chronogramme du dernier cycle"></div>
    <ol class="prg" id="prglist" aria-label="Lignes du programme"></ol>
    <div class="prg-add" role="group" aria-label="Ajouter une ligne à la fin"><span>Ajouter</span><button type="button" class="btn q" data-add="J" title="Enregistre la pose actuelle comme un nouveau point, atteint par MoveJ">+ MoveJ</button><button type="button" class="btn x" data-add="L" title="Enregistre la pose actuelle comme un nouveau point, atteint par MoveL">+ MoveL</button>${t ? `<button type="button" class="btn" data-add="G">+ ${t.on}</button><button type="button" class="btn" data-add="O">+ ${t.off}</button>` : ''}<button type="button" class="link" id="prgclr">Tout effacer</button></div>
    <p class="foldnote">Place le robot, puis « + MoveJ » ou « + MoveL » : la pose actuelle devient un nouveau point, ajouté à la fin. Le robot les enchaîne dans l’ordre, en s’arrêtant à chacun. MoveJ pour les grands déplacements dans le vide, MoveL pour approcher et quitter une pièce en ligne droite. ⤳ place le robot sur un point, ↻ le remplace par la pose actuelle. Le profil de vitesse est celui choisi plus haut, le même que pour la trajectoire A → B. Le chronogramme montre le dernier cycle : une case par ligne, large comme sa durée.</p>
  </div>`;
};
// Chronogramme du dernier cycle exécuté (calculé au lancement, oublié dès que le programme change)
const chronoOf = R => R.prgChrono && R.prgChrono.key === pkey(R) + ':' + R.prgVer && R.prgChrono.T > 0 ? R.prgChrono : null;
function chronoHTML(R) {
  const C = chronoOf(R), P = progOf(R);
  if (!C) return `<p class="ch-empty">${P.length ? 'Lance ▶ Exécuter : le chronogramme du cycle s’affiche ici.' : 'Ajoute des lignes, puis lance ▶ Exécuter : le chronogramme du cycle s’affiche ici.'}</p>`;
  const cells = C.d.map((d, i) => {
    if (!(d > 0) && i !== C.bad) return '';
    const L = P[i], k = !L ? 'a' : L.k === 'J' ? 'q' : L.k === 'L' ? 'x' : 'a';
    return `<span class="${k}${i === R.prgCur ? ' cur' : ''}${i === C.bad ? ' bad' : ''}" style="flex:${Math.max(d, 1e-4).toFixed(4)} 1 0px" title="Ligne ${i + 1}${L ? ' · ' + lineText(R, L) : ''} · ${fr(d, 2)} s">${d >= C.T * 0.035 ? i + 1 : ''}</span>`;
  }).join('');
  const step = C.T > 40 ? 10 : C.T > 16 ? 5 : C.T > 6 ? 2 : C.T > 2.5 ? 1 : 0.5, ticks = [];
  for (let t = step; t < C.T - step * 0.45; t += step) ticks.push(`<span style="left:${(t / C.T * 100).toFixed(2)}%">${fr(t, step < 1 ? 1 : 0)} s</span>`);
  return `<div class="ch-bar">${cells}</div><div class="ch-ax" aria-hidden="true"><span style="left:0">0 s</span>${ticks.join('')}<span class="end" style="left:100%">${fr(C.T, 1)} s</span></div>`;
}
const toolHTML = R => { const t = actsOf(R); return t ? `<section class="grip"><b>${t.name}</b><span id="gripstate"></span><button type="button" class="btn" id="gripbtn" aria-pressed="false"></button></section><p class="gripmsg" id="gripmsg" aria-live="polite" hidden></p>` : ''; };
function syncPrgUI(R) {
  if (!$('prglist')) return;
  const P = progOf(R), busy = !!playing, key = [pkey(R), R.prgVer, R.prgCur, R.prgBad, busy].join('|');
  if (R.prgKey !== key || R.prgEl !== $('prglist')) {             // liste neuve (pupitre reconstruit) ou programme modifié
    R.prgKey = key; R.prgEl = $('prglist');
    $('prglist').innerHTML = P.length ? P.map((L, i) => {
      const mv = !!L.p, k = L.k === 'J' ? '<b class="q">MoveJ</b>' : L.k === 'L' ? '<b class="x">MoveL</b>' : `<b>${lineText(R, L)}</b>`;
      return `<li class="${i === R.prgCur ? 'cur' : ''} ${i === R.prgBad ? 'bad' : ''}"><span class="n">${i + 1}</span><span class="c">${k}${mv ? ` ${L.p.name}<small>${prgCoords(R, L.p)}</small>` : ''}</span><span class="pw">${mv ? `<button type="button" data-pgo="${i}" title="Placer le robot sur ${L.p.name} (sans trajectoire)" aria-label="Aller à ${L.p.name}" ${busy ? 'disabled' : ''}>⤳</button><button type="button" data-pmod="${i}" title="Remplacer ${L.p.name} par la pose actuelle" aria-label="Remplacer ${L.p.name}" ${busy ? 'disabled' : ''}>↻</button>` : ''}<button type="button" data-pdel="${i}" title="Supprimer la ligne ${i + 1}" aria-label="Supprimer la ligne ${i + 1}" ${busy ? 'disabled' : ''}>×</button></span></li>`;
    }).join('') : '<li class="empty">Aucune ligne. Place le robot, puis « + MoveJ ».</li>';
    const ol = $('prglist'), c = ol.querySelector('li.cur'); if (c && busy) ol.scrollLeft = c.offsetLeft - (ol.clientWidth - c.offsetWidth) / 2;
    $('chrono').innerHTML = chronoHTML(R);
  }
  qa('[data-add]').forEach(b => { b.disabled = busy; });
  $('prgrun').disabled = busy || !P.length; $('prgclr').disabled = busy || !P.length;
  const C = chronoOf(R), sum = P.length ? `${P.length} ligne${P.length > 1 ? 's' : ''}${C ? C.bad >= 0 ? ` · dernier essai arrêté ligne <b>${C.bad + 1}</b>` : ` · dernier cycle <b>${fr(C.T, 1)} s</b> en ${PROFILES[C.prof]}` : ''}` : 'vide';
  if ($('prgsum').innerHTML !== sum) $('prgsum').innerHTML = sum;
  const m = R.prgMsg, h = m ? m.text : '';
  if ($('prgmsg').innerHTML !== h) $('prgmsg').innerHTML = h; $('prgmsg').classList.toggle('bad', !!(m && m.bad));
}
function syncToolUI(R) {
  const t = actsOf(R); if (!t || !$('gripbtn')) return;
  $('gripbtn').textContent = R.grip ? t.off : t.on; $('gripbtn').setAttribute('aria-pressed', !!R.grip); $('gripbtn').disabled = !!playing;
  const held = R.wk && R.wk.objs.find(o => o.held);
  $('gripstate').textContent = t.st[R.grip ? 1 : 0] + (held ? ` · ${held.label}` : '');
  const g = $('gripmsg'); g.hidden = !R.gripMsg; if (R.gripMsg && g.textContent !== R.gripMsg) g.textContent = R.gripMsg;
}
// Commande de l'outil au pupitre (bouton) : même règle de prise et de dépose que dans un programme
// Visseuse : la vis sous la pointe (à 1,5 mm près, pointe sur la tête de vis), sinon la raison
function screwFind(R, W, q, done) {
  const D = W && W.def; if (!D || !D.screws) return { i: -1, why: 'il n’y a pas de vis ici.' };
  const t = R.fk(q).tip; let k = -1, dm = 1e9; D.screws.forEach((p, i) => { const d = Math.hypot(t[0] - p[0], t[1] - p[1]); if (d < dm) { dm = d; k = i; } });
  if (dm > 1.5) return { i: -1, why: `pas de vis sous la visseuse (la plus proche est à ${fr(dm, 1)} mm à côté).` };
  if (t[2] > D.screwZ + 3) return { i: -1, why: `la visseuse est ${frInt(t[2] - D.screwZ)} mm au-dessus de la tête de vis : descends d’abord en MoveL.` };
  if (done.includes(k)) return { i: -1, why: `la vis ${k + 1} est déjà serrée.` };
  return { i: k };
}
function screwDo(W, i) { W.scr.push(i); W.scrT[i] = -1; }         // scrT : temps de serrage écoulé (s), −1 : pas encore affiché
// Une commande d'outil vient de partir : course du vérin (duree, s) et marche de l'outil, comptées par syncWk (−1 : première image)
function outilCmd(R, duree = 0.32) { R.dip = -1; R.dipD = duree; R.cmdT = 0; }
function gripCmd(R, on) {
  R.grip = on ? 1 : 0; outilCmd(R); R.gripMsg = null; R.gripFx = null;
  const W = R.wk, tk = toolOf(R); if (!W || TRACE[tk]) return;
  if (tk === 'screw') { if (on) { const f = screwFind(R, W, R.q, W.scr); if (f.i >= 0) screwDo(W, f.i); else R.gripMsg = `Rien à visser : ${f.why}`; } return; }
  if (tk !== 'grip') { gripEffect(R, on); return; }
  // Pince : la pièce n'est prise ou lâchée qu'à la fin de la course (gripFin) ; « rien de saisi » se dit tout de suite
  const g = on ? graspFind(R, W, W.objs, R.q) : null;
  if (g && g.i < 0 && !W.objs.some(o => o.held)) R.gripMsg = `Rien de saisi : ${g.why}`;
  R.gripFx = { on: !!on, i: g ? g.i : -1, rel: g && g.i >= 0 ? g.rel : null };
}
// Prise ou dépose au pupitre, avec la posture de consigne au moment de l'effet
function gripEffect(R, on) {
  const W = R.wk; if (!W) return;
  if (on) { if (W.objs.some(o => o.held)) return; const g = graspFind(R, W, W.objs, R.q); if (g.i >= 0) Object.assign(W.objs[g.i], { held: true, rel: g.rel, holder: null }); else R.gripMsg = `Rien de saisi : ${g.why}`; }
  else { const i = W.objs.findIndex(o => o.held); if (i >= 0) wkDrop(R, W.objs[i], restOf(R, W, W.objs, i, heldPose(R, W.objs[i], R.q))); }
}
// Fin de la course de la pince commandée au pupitre (appelée à chaque image, hors programme) : l'effet en attente s'applique
function gripFin(R) {
  const F = R.gripFx; if (!F || R.gripV !== R.grip || F.on !== !!R.grip) return;
  R.gripFx = null; gripEffect(R, F.on); refresh();
}
// Pièce lâchée : l'état passe tout de suite à son appui ; l'affichage (syncPieces) la fait rejoindre depuis là où elle était tenue
function wkDrop(R, o, rest) { Object.assign(o, rest, { held: false, rel: null }); }
function runProg(R) {
  if (R.estop) { R.prgMsg = { bad: true, text: '<b>Arrêt d’urgence enclenché</b> : réarme-le en cliquant sur le bouton rouge du pupitre.' }; refresh(); return; }
  const P = progOf(R);
  if (!P.length) { R.prgMsg = { bad: true, text: 'Le programme est vide.' }; refresh(); return; }
  const c = compileProg(R, P), law = progLaw(R, c.steps, profile), qs = [R.q.slice()];
  const d = P.map(() => 0); for (let j = 1; j < law.samples.length; j++) { const sj = law.samples[j]; if (sj.li >= 0 && sj.li < d.length) d[sj.li] += sj.t - law.samples[j - 1].t; }
  R.prgChrono = { key: pkey(R) + ':' + R.prgVer, T: law.T, d, bad: c.fail ? c.fail.li : -1, prof: profile };
  c.steps.forEach(s => { if (s.qs) for (let j = 1; j < s.qs.length; j++) qs.push(s.qs[j]); });
  const others = Object.keys(PROFILES).filter(p => p !== profile).map(p => [p, progLaw(R, c.steps, p).T]);
  R.prgBad = -1; R.prgWhy = []; R.prgMsg = null; R.gripMsg = null; R.gripFx = null; R.hitStop = null;
  play(R, makeTrace(R, qs, 'P', 'Programme', law, others, c.fail ? { t: 1, msg: c.fail.msg, li: c.fail.li, hit: c.fail.hit, p: c.fail.p } : null));
  Object.assign(playing, { prog: true, ev: 0, si: -1, pince: null });      // si = −1 : une action en première ligne part à t = 0
}
// Pendant la lecture : actions de l'outil à leur instant, cordon de colle (dense : un point par échantillon de la loi horaire, quelle que soit la cadence d'affichage)
function prgTick(R, P, upto) {
  const L = P.trace.law, S = L.samples, E = L.events, glue = !!R.wk && !!TRACE[toolOf(R)];
  for (let j = P.si + 1; j <= upto; j++) {
    const s = S[j];
    prgPince(R, P, s.t);                                       // course finie à cet instant : prise ou dépose, avant l'action suivante
    while (P.ev < E.length && E[P.ev].t <= s.t + 1e-9) { const e = E[P.ev++]; if (glue && R.grip && !e.grip && e.q) beadAdd(R, R.fk(e.q).tip, e.q); prgEvent(R, e, P); }   // ouvert puis fermé sur place : une goutte
    if (glue && R.grip) beadAdd(R, R.fk(s.q).tip, s.q);
  }
  if (upto > P.si) P.si = upto;
  R.prgCur = S[P.si].li;
  prgPince(R, P, P.trace.tNow);
}
function prgEvent(R, e, P) {
  const de = R.gripV;
  R.grip = e.grip; outilCmd(R, Math.min(0.32, TOOLS.cup.dwell * P.dur / 1000 / P.trace.law.T));     // le vérin est remonté avant que le bras reparte
  if (e.why) R.prgWhy.push(`Ligne ${e.li + 1} (${lineText(R, progOf(R)[e.li] || { k: e.k })}) : ${e.why}`);
  if (toolOf(R) === 'grip') P.pince = { e, de }; else prgEffect(R, e);
}
// Pince : sa course (GRIP_T à l'écran, ralenti compris) se joue pendant l'action ; la pièce n'est prise ou lâchée qu'à la FIN de l'action
// (TOOLS.grip.dwell ≥ GRIP_T), robot encore immobile. t : instant du cycle (Infinity : terminer tout de suite, arrêt d'urgence).
function prgPince(R, P, t) {
  const G = P.pince; if (!G) return;
  if (t >= G.e.t + TOOLS.grip.dwell - 1e-9) { R.gripV = R.grip; P.pince = null; prgEffect(R, G.e); return; }
  R.gripV = CALM.matches ? R.grip : pinceLoi(G.de, R.grip, (t - G.e.t) * P.dur / 1000 / P.trace.law.T / GRIP_T);
}
// Effet d'une action sur l'atelier : vis serrée, pièce prise ou lâchée
function prgEffect(R, e) {
  const W = R.wk;
  if (W && e.screw !== undefined) screwDo(W, e.screw);
  if (W && e.obj !== undefined) { const o = W.objs[e.obj]; if (e.rel) Object.assign(o, { held: true, rel: e.rel, holder: null }); else if (e.rest) wkDrop(R, o, e.rest); }
}
function prgDone(R, tr) {
  const L = tr.law, P = progOf(R), f = tr.fail, n = P.length;
  const time = `<b>${fr(L.T, 2)} s</b> en ${PROFILES[L.prof]}${L.tAct > 0.01 ? `, dont ${fr(L.tAct, 2)} s d’actions de l’outil` : ''}${tr.others.length ? ' (' + tr.others.map(([p, T]) => `${PROFILES[p]} : ${fr(T, 2)} s`).join(' · ') + ')' : ''}${tr.slow > 1.05 && !CALM.matches ? `, vu au ralenti ×${fr(tr.slow, 1)}` : ''}`;
  if (f && f.hit) R.hitStop = { msg: f.msg, p: f.p, q: R.q.slice() };   // arrêt juste avant le choc : le robot reste rouge tant qu'on ne le bouge pas
  if (f) { R.prgBad = f.li; R.prgMsg = { bad: true, text: `<b>Arrêt à la ligne ${f.li + 1}</b> (${lineText(R, P[f.li])}) : ${f.msg}` }; }
  else R.prgMsg = { text: `<b>Programme terminé</b> : ${n} ligne${n > 1 ? 's' : ''}, temps de cycle ${time}.` };
  if (R.prgWhy.length) { R.prgMsg.bad = true; R.prgMsg.text += R.prgWhy.map(w => `<br>⚠ ${w}`).join(''); }
  if (R.wk) R.wkRan = R.wk.ran = { ok: !f && !R.prgWhy.length, T: L.T, prof: L.prof };
  R.prgCur = -1;
}

// ---------- Ateliers : ouvrir, fermer, remettre les pièces, programme exemple ----------
const wkFresh = def => ({ def, objs: def.objs.map(o => ({ ...o, held: false, rel: null })), bead: [], scr: [], scrT: [], ran: null, done: false, help: false, seenGoals: false });
function wkLeave(R) {
  if (playing && playing.R === R) { playing.t0 = -1e9; stepPlay(performance.now()); }
  JOG.dir = null; NULLRUN = null; R.traces = []; R.A = R.B = null; R.msg = null; R.prgMsg = null; R.gripMsg = null; R.gripFx = null; R.prgCur = -1; R.prgBad = -1;
  if (T.ok) { rebuildTraces(R); clearInk(); }
}
function wkOpen(R, i) {
  const def = WORKS[R.id][i]; if (!def) return;
  wkLeave(R);
  let W = R.wkState[def.id]; const fresh = !W; if (fresh) W = R.wkState[def.id] = wkFresh(def);
  R.wk = W; R.grip = W.objs.some(o => o.held) ? 1 : 0; R.gripV = R.grip; R.wkRan = W.ran;
  if (fresh) { R.q = (def.q0 || R.q0).slice(); R.err = null; if (R.mode === 'op') { R.target = fkSafe(R, R.q).op.slice(); R.cfg = R.detectCfg(R.q); } }
  prgOpen = true; R.prgVer++; wkScene(R); buildPanel(R); if (T.op) opEnter(); else if (def.view) goView(def.view);
}
function wkClose(R) {
  if (!R.wk) return;
  wkLeave(R); R.wk = null; R.grip = 0; R.gripV = 0; R.wkRan = null; R.prgVer++;
  if (R === SCARA) resetPiece();
  wkScene(R); buildPanel(R);
}
function wkReset(R) {
  const W = R.wk; if (!W) return; wkLeave(R);
  W.objs = W.def.objs.map(o => ({ ...o, held: false, rel: null })); W.bead = []; W.scr = []; W.scrT = []; R.hitStop = null; W.ran = null; R.wkRan = null; R.grip = 0; R.gripV = 0;
  R.q = (W.def.q0 || R.q0).slice(); R.err = null; if (R.mode === 'op') { R.target = fkSafe(R, R.q).op.slice(); R.cfg = R.detectCfg(R.q); }
  beadReload(R);
}
function wkDemo(R) {
  const W = R.wk; if (!W) return;
  wkReset(R);
  const D = W.def.demo(R, W);
  if (D.err) { R.prgMsg = { bad: true, text: `Programme exemple incomplet : ${D.err}` }; return; }
  R.progs[pkey(R)] = D.lines; R.ptN[pkey(R)] = D.lines.filter(L => L.p).length; R.prgVer++; prgOpen = true;
  R.prgMsg = { text: `<b>Programme exemple chargé</b> : ${D.lines.length} lignes. Lance-le avec ▶ Exécuter, puis modifie-le (vitesse, points, ordre) pour gagner du temps de cycle.` };
  buildPanel(R);
}
// Carte de gauche : onglets Leçons / Ateliers industriels
const wkCount = R => (WK_DONE[R.id] || []).filter(id => WORKS[R.id].some(d => d.id === id)).length;
const tabsHTML = R => '';
const tabsHTML_old = R => `<div class="ms-tabs seg mini" role="tablist" aria-label="Leçons ou ateliers"><button type="button" role="tab" data-tab="ms" aria-selected="${R.tab === 'ms'}">Leçons <small>${msCount(R)}/${MISSIONS[R.id].length}</small></button><button type="button" role="tab" data-tab="wk" aria-selected="${R.tab === 'wk'}">Ateliers industriels <small>${wkCount(R)}/${WORKS[R.id].length}</small></button></div>`;
function wkHTML(R, goals) {
  const W = R.wk, list = WORKS[R.id], done = WK_DONE[R.id] || [];
  if (!W) { const nd = list.filter(d => done.includes(d.id)).length;
    return `<div class="ms-head"><span>Ateliers · ${R.name}</span><span class="wk-cnt num">${nd} / ${list.length} réussis</span></div><h2>De vrais postes de travail</h2>
    <div class="wk-list">${list.map((d, i) => { const ok = done.includes(d.id); return `<button type="button" class="wk-card${ok ? ' done' : ''}" data-wk="${i}"><i class="wk-n" aria-hidden="true">${ok ? '✓' : i + 1}</i><span class="wk-c"><small>${d.sector}${ok ? ' · <em>réussi</em>' : ''}</small><b>${d.title}</b><span>${d.short}</span></span><i class="wk-go" aria-hidden="true">›</i></button>`; }).join('')}</div>`; }
  const d = W.def;
  W.goalsH = wkGoalsHTML(W, goals);
  let h = `<div class="ms-head wk-top"><button type="button" class="wk-back" id="wk-back"><span aria-hidden="true">‹</span> Tous les ateliers</button><button type="button" class="wk-reset" id="wk-reset" title="Remet les pièces et le robot à leur place de départ"><span aria-hidden="true">↺</span> Remettre les pièces</button></div>
    <div class="wk-tb"><small>${d.sector}${W.done ? ' <span class="wk-badge">✓ Réussi</span>' : ''}</small><h2>${d.title}</h2></div>
    <p class="ms-task">${d.task}</p><div class="wk-obj" id="wk-goals">${W.goalsH}</div>
    <p class="ms-live wk-live" id="ms-live" aria-live="off"></p>`;
  if (W.done) h += `<div class="ms-learn"><strong>À retenir</strong>${d.learn}</div>`;
  else if (W.help) h += `<p class="ms-hint"><b>Indice</b> · ${d.hint}</p>`;
  return h + `<div class="wk-foot">${W.help || W.done ? '' : '<button type="button" class="ms-help" id="wk-help">Indice</button>'}<button type="button" class="ms-help" id="wk-demo" title="Remet les pièces en place et charge un programme qui réussit l’atelier">Programme exemple</button></div>
    <details class="wk-real"${W.realOpen ? ' open' : ''}><summary>Dans l’industrie</summary><p>${d.real}</p></details>`;
}
// Objectifs de l'atelier : compteur, barre, liste, puis le dernier temps de cycle mesuré (programme exécuté)
function wkGoalsHTML(W, goals) {
  if (!goals.length) return '';
  const n = goals.filter(g => g.ok).length, r = W.ran;
  return `<div class="wk-obj-h"><span>Objectifs</span><span class="num">${n} / ${goals.length}</span></div><div class="wk-bar" aria-hidden="true"><i style="width:${n / goals.length * 100}%"></i></div><ul class="wk-goals">${goals.map(g => `<li class="${g.ok ? 'ok' : ''}"><span>${g.t}</span></li>`).join('')}</ul>`
    + (r && Number.isFinite(r.T) ? `<div class="wk-cycle"><span>Dernier cycle</span><b class="num">${fr(r.T, 1)} s</b><span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'sans erreur' : 'avec erreurs : voir Programme'}</span></div>` : '');
}
function updateWorkshop(R) {
  const W = R.wk, now = performance.now();
  let goals = R.wkGoals || [];
  if (W && (!playing || now - (R.wkGt || 0) > 250)) { R.wkGt = now; goals = R.wkGoals = W.def.goals(R, W); }
  if (W && !playing && goals.length && goals.every(g => g.ok) && !W.done) {
    W.done = true; const l = WK_DONE[R.id] = WK_DONE[R.id] || []; if (!l.includes(W.def.id)) l.push(W.def.id);
    try { localStorage.setItem('atelier2-wk', JSON.stringify(WK_DONE)); } catch (e) {}
  }
  const key = ['wk', R.id, W ? W.def.id : '-', W && W.done, W && W.help, msMin, msCount(R), wkCount(R)].join('|');
  if (key !== msKey) { msKey = key; $('mission').innerHTML = tabsHTML(R) + wkHTML(R, goals); $('mission').classList.toggle('min', msMin); }
  else if (W) { const g = wkGoalsHTML(W, goals); if (W.goalsH !== g) { W.goalsH = g; $('wk-goals').innerHTML = g; } }
  const live = $('ms-live'); if (live && W) { const h = W.def.live(R, W); if (live.innerHTML !== h) live.innerHTML = h; }
  progUI();
}
$('mission').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const R = cur;
  if (b.dataset.tab) { if (playing) return; const t = b.dataset.tab; if (t === R.tab) return; if (t === 'ms') wkClose(R); R.tab = t; msKey = ''; refresh(); return; }
  if (playing && (b.dataset.wk !== undefined || /^wk-/.test(b.id))) return;
  if (b.dataset.wk !== undefined) { wkOpen(R, +b.dataset.wk); refresh(); return; }
  if (b.id === 'wk-back') { wkClose(R); refresh(); return; }
  if (b.id === 'wk-help') { R.wk.help = true; refresh(); return; }
  if (b.id === 'wk-reset') { wkReset(R); refresh(); return; }
  if (b.id === 'wk-demo') { wkDemo(R); refresh(); }
});
$('mission').addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('wk-real') && cur.wk) cur.wk.realOpen = e.target.open; }, true);

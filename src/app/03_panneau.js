// =====================================================================
// 3. Panneau : « tu règles » en haut, « le robot calcule » en dessous
// =====================================================================
const panel = $('panel'), drawer = $('drawer');
// Le pupitre (à droite) et le tiroir (sous la scène) partagent les mêmes gestionnaires et les mêmes recherches
const desk = { addEventListener: (t, f, o) => { panel.addEventListener(t, f, o); drawer.addEventListener(t, f, o); } };
const qa = sel => [...panel.querySelectorAll(sel), ...drawer.querySelectorAll(sel)];
drawer.addEventListener('click', e => { const b = e.target.closest('#prgtog'); if (!b) return; prgOpen = !prgOpen; drawer.classList.toggle('open', prgOpen); b.setAttribute('aria-expanded', prgOpen); b.textContent = prgOpen ? '▼' : '▲'; });
// Onglets du pupitre : clic, ou flèches gauche / droite au clavier. Actifs même pendant un mouvement (on regarde les jauges en direct).
function setPane(p, quiet) {
  if (!panel.querySelector(`[data-pane="${p}"]`)) p = 'pilot';
  const ch = p !== ptab; ptab = p; lawOpen = p === 'vit';
  memoriser('atelier2-ptab', p);
  panel.querySelectorAll('[data-pane]').forEach(d => { d.hidden = d.dataset.pane !== p; });
  panel.querySelectorAll('[data-ptab]').forEach(b => b.setAttribute('aria-selected', b.dataset.ptab === p));
  if (p === 'rob') { const d = $('parbox'); if (d && !d.open) d.open = true; }
  if (p === 'ana' && ![...$('pane-ana').querySelectorAll('details.fold')].some(d => d.open)) $('calcbox').open = true;   // jamais un onglet tout replié
  if (ch && $('pbody')) $('pbody').scrollTop = 0;
  if (quiet) requestAnimationFrame(() => refresh()); else refresh();
}
panel.addEventListener('click', e => { const b = e.target.closest('[data-ptab]'); if (b) setPane(b.dataset.ptab); });
panel.addEventListener('keydown', e => {
  const b = e.target.closest && e.target.closest('[data-ptab]'); if (!b || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  const l = [...panel.querySelectorAll('[data-ptab]')], n = l[(l.indexOf(b) + (e.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length];
  e.preventDefault(); setPane(n.dataset.ptab); n.focus();
});
const hasQP = R => !!R.planar;
const ordOf = (R, list) => list === R.ops && R.opOrder ? R.opOrder : list.map((_, i) => i);   // ordre d'affichage des coordonnées au pupitre                                       // robots dont les deux premiers axes forment un bras plan
const qpLab = (R, i) => R.joints[i].label.replace('1', '₁').replace('2', '₂');
// Valeur d'une coordonnée pour un champ numérique (point décimal, sans zéros inutiles)
const numVal = (v, J) => String(+v.toFixed(J.unit === '°' ? 1 : 0));
// Les longues explications restent disponibles, mais repliées : un clic sur « Explication » les ouvre
function tuckNotes(root) { root.querySelectorAll('p.foldnote:not([id])').forEach(p => { if (p.closest('details.why')) return; const d = document.createElement('details'); d.className = 'why'; d.innerHTML = '<summary>Explication</summary>'; p.replaceWith(d); d.appendChild(p); }); }
function buildPanel(R) {
  const op = R.mode === 'op', set = op ? R.ops : R.joints, get = op ? R.joints : R.ops, sp = op ? 'x' : 'q', gp = op ? 'q' : 'x';
  if (ptab === 'rob' && !R.params) ptab = 'pilot';
  lawOpen = ptab === 'vit'; if (ptab === 'rob') parOpen = true;
  const tab = (k, t, s) => `<button type="button" role="tab" data-ptab="${k}" id="ptab-${k}" aria-selected="${ptab === k}" aria-controls="pane-${k}"><b>${t}</b><small>${s}</small>${k === 'vit' ? '<i class="pdot" id="pdot" title="Un moteur ne suit pas la consigne"></i>' : ''}</button>`;
  const pane = (k, html) => `<div class="pane" data-pane="${k}" id="pane-${k}" role="tabpanel" aria-labelledby="ptab-${k}" ${ptab === k ? '' : 'hidden'}>${html}</div>`;
  panel.innerHTML = `
  <div class="phead"><nav class="ptabs" role="tablist" aria-label="Sections du pupitre">${tab('pilot', 'Piloter', 'angles, outil')}${tab('vit', 'Vitesse', 'V<sub>max</sub>, A')}${tab('ana', 'Analyser', 'calcul, courbes')}${R.params ? tab('rob', 'Robot', 'dimensions') : ''}</nav><button type="button" class="cmin" data-cmin="panel" aria-label="Fermer le pupitre complet" title="Fermer">×</button></div>
  <div class="pbody" id="pbody">
  ${pane('pilot', `
  <div class="mode" role="group" aria-label="Espace piloté">
    <button type="button" id="mode-joint" data-mode="joint" aria-pressed="${!op}"><span class="k q">q</span><span><b>Articulaire</b><small>les moteurs</small></span></button>
    <button type="button" id="mode-op" data-mode="op" aria-pressed="${op}"><span class="k x">X</span><span><b>Opérationnel</b><small>l’outil</small></span></button>
  </div>
  <p class="say">${op ? 'Tu fixes la pose de l’outil. Le robot cherche les angles qui y mènent : plusieurs réponses possibles, parfois aucune.' : 'Tu fixes les angles des moteurs. La pose de l’outil en découle : le calcul en donne une seule.'}</p>
  <section class="blk ${sp}"><div class="bh"><span class="k">${op ? 'X' : 'q'}</span><div><b>Tu règles</b><small>${op ? 'la pose de l’outil' : 'les angles des moteurs'}</small></div></div>
    ${ordOf(R, set).map(i => [set[i], i]).map(([J, i]) => `<div class="row" data-i="${i}"><label for="${R.id}-${sp}-${i}">${sub(J.label)}</label><input type="range" id="${R.id}-${sp}-${i}" min="${J.min}" max="${J.max}" step="${J.step}"><span class="nb"><input type="number" class="num" id="${R.id}-${sp}-${i}-o" min="${J.min}" max="${J.max}" step="${J.step}" aria-label="${J.label} : saisie au clavier"><u>${J.unit}</u></span></div>`).join('')}
    ${op && R.opNote ? `<p class="foldnote">${R.opNote}</p>` : ''}
  </section>
  <div class="flow" style="--c:var(--${sp})"><i></i><span class="fpill" title="Modèle géométrique ${op ? 'inverse' : 'direct'}"><b>${op ? 'MGI' : 'MGD'}</b></span><i></i></div>
  <section class="blk ${gp}" id="getblk"><div class="bh"><span class="k">${op ? 'q' : 'X'}</span><div><b>Le robot calcule</b><small>${op ? 'les angles des moteurs' : 'la pose de l’outil'}</small></div></div>
    <div class="vals ${get.length === 2 ? 'two' : ''}">${ordOf(R, get).map(i => [get[i], i]).map(([J, i]) => `<div class="val"><i>${sub(J.label)}</i><b class="num" id="get-${i}"></b></div>`).join('')}</div>
  </section>
  ${redHTML(R)}
  ${op ? `<section class="post"><div class="post-h">Postures possibles <span id="count"></span></div>
    ${R.cfgDefs.map(d => `<div class="cfg"><span>${d.label}</span>${d.options.map(o => `<button type="button" class="chip" data-key="${d.key}" data-v="${o.v}">${o.label}</button>`).join('')}</div>`).join('')}</section>` : ''}
  ${toolHTML(R)}
  ${jogHTML(R)}
  ${R.cut !== undefined ? `<section class="blk x" id="cutbox" hidden><h3>Plan de coupe <span>espace de travail</span></h3><div class="row"><label for="cutz">Z</label><input type="range" id="cutz" min="${R.cutMin || 0}" max="${R.cutMax}" step="10" aria-label="Hauteur du plan de coupe horizontal"><output class="num" id="cutz-o"></output></div></section>` : ''}`)}
  ${pane('vit', lawHTML(R))}
  ${pane('ana', `
  ${hasQP(R) ? `<details class="fold" id="qpbox" ${qpOpen ? 'open' : ''}><summary>Plan des angles <small>l’espace articulaire</small></summary><canvas class="plot" id="cvC" aria-label="Plan des angles ${qpLab(R, 0)}, ${qpLab(R, 1)}"></canvas><p class="foldnote">Chaque point de ce plan est une posture (${qpLab(R, 0)} ; ${qpLab(R, 1)}). Glisse le point bleu : le robot suit. Le rectangle clair, entre les butées, est tout l’<b>espace articulaire</b> ; le MGD le transforme en espace de travail. Ligne rouge : bras tendu, singularité.${R.qpNote || ''}</p></details>` : ''}
  <details class="fold" id="calcbox" ${calcOpen ? 'open' : ''}><summary>Le calcul <small>les équations, en direct</small></summary>
    <div class="seg mini" role="group" aria-label="Niveau des explications">${LEVELS.map(([k, t]) => `<button type="button" data-level="${k}">${t}</button>`).join('')}</div><div class="eq" id="calc"></div></details>
  <details class="fold" id="cvbox" ${curvesOpen ? 'open' : ''}><summary>Courbes <small>angles et position dans le temps</small></summary>
    <div class="seg mini" role="group" aria-label="Type de courbes"><button type="button" id="cv-live">En direct</button><button type="button" id="cv-cmp">Trajectoires</button></div>
    <figure class="chart"><figcaption><i class="d q"></i>Angles des moteurs</figcaption><canvas id="chQ"></canvas></figure>
    <figure class="chart"><figcaption><i class="d x" style="margin:0"></i>Position de l’outil</figcaption><canvas id="chX"></canvas></figure>
    <figure class="chart" id="fig-qd"><figcaption><i class="d q"></i>Vitesses des moteurs <small>% de leur maximum</small></figcaption><canvas id="chQd"></canvas></figure>
    <figure class="chart" id="fig-qdd"><figcaption><i class="d q"></i>Accélérations des moteurs <small>% de leur maximum</small></figcaption><canvas id="chQdd"></canvas></figure>
    <p class="foldnote" id="curves-note"></p></details>`)}
  ${R.params ? pane('rob', paramBox(R)) : ''}
  </div>`;
  drawer.innerHTML = drawerHTML(R); drawer.classList.toggle('open', prgOpen);
  tuckNotes(panel); tuckNotes(drawer);
  [['calcbox', v => { calcOpen = v; }], ['cvbox', v => { curvesOpen = v; }], ['jogbox', v => { jogOpen = v; }], ['parbox', v => { parOpen = v; }], ['qpbox', v => { qpOpen = v; }]].forEach(([id, set]) => { const d = $(id); if (d) d.addEventListener('toggle', () => { set(d.open); refresh(); }); });
}
// ---------- Paramètres du robot (section repliable du pupitre) ----------
// Générique : un robot qui déclare R.params (liste { key, label, html, name, unit, min, max, step }) et les méthodes getParams / setParams / paramErrors / restPose / sameParams
// (section 1, testées) obtient la section et tout ce qui suit, sans qu'aucun code ici ne connaisse un robot précis. Les autres robots n'ont pas la section.
// R.pDraft : le jeu demandé tant qu'il est refusé (les champs le montrent, le robot garde le jeu précédent) ; R.pErr : les messages de refus.
let parOpen = false, parTimer = 0;
function paramBox(R) {
  const v = R.pDraft || R.getParams(), pc = (P, x) => ((clamp(x, P.min, P.max) - P.min) / (P.max - P.min) * 100).toFixed(1);
  return `<details class="fold par" id="parbox" ${parOpen ? 'open' : ''}><summary>Paramètres du robot <small>dimensions et butées</small></summary>
    ${R.params.map(P => `<div class="row prow" data-par="${P.key}"><label for="par-${P.key}" title="${P.name}">${P.html}</label><input type="range" id="par-${P.key}" data-par="${P.key}" min="${P.min}" max="${P.max}" step="${P.step}" value="${v[P.key]}" style="--lo:0%;--hi:${pc(P, v[P.key])}%;--z:0%" aria-label="${P.name} (${P.unit})"><span class="nb"><input type="number" class="num" id="par-${P.key}-o" data-par="${P.key}" min="${P.min}" max="${P.max}" step="${P.step}" value="${v[P.key]}" aria-label="${P.name} : saisie au clavier"><u>${P.unit}</u></span></div>`).join('')}
    <div class="parbar"><button type="button" class="btn" id="par-reset">Valeurs d’origine</button></div>
    <div class="foldnote parmsg" id="par-msg" aria-live="polite"></div>
    ${R.paramNote ? `<p class="foldnote">${R.paramNote}</p>` : ''}</details>`;
}
// Remet les champs de la section d'accord avec R (jeu demandé ou jeu appliqué), désactive pendant une trajectoire, affiche les refus
function syncParamUI(R) {
  if (!R.params || !$('parbox')) return;
  const v = R.pDraft || R.getParams(), busy = !!playing;
  R.params.forEach(P => {
    const el = $(`par-${P.key}`), nb = $(`par-${P.key}-o`);
    if (+el.value !== v[P.key]) el.value = v[P.key];
    el.disabled = nb.disabled = busy; el.style.setProperty('--hi', ((clamp(v[P.key], P.min, P.max) - P.min) / (P.max - P.min) * 100).toFixed(1) + '%');
    if (document.activeElement !== nb) { const s = String(v[P.key]); if (nb.value !== s) nb.value = s; }
  });
  $('par-reset').disabled = busy || (!R.pDraft && R.sameParams(R.getParams(), R.origin));
  const m = $('par-msg'), h = R.pErr ? `<b>Ce réglage n’est pas appliqué :</b> ${R.pErr.map(e => `<br>• ${e}`).join('')}<br>Le robot garde ses valeurs précédentes.` : '';
  if (m.innerHTML !== h) { m.innerHTML = h; if (h) m.scrollIntoView({ block: 'nearest' }); }       // le message de refus est sous les curseurs : on le ramène dans le pupitre
  m.classList.toggle('bad', !!R.pErr);
}
// Applique un jeu de paramètres DÉJÀ validé (R.paramErrors(p) vide) à tout l'atelier : bornes des curseurs, posture, points A et B, trajectoires, modèle 3D.
//  - La posture courante est gardée si elle reste dans les butées et si le MGD réussit ; sinon le robot va à R.restPose(p) (choix déterministe) et un message le dit.
//  - Les points A et B sont gardés (et leur pose recalculée avec les nouvelles dimensions) s'ils restent valides, effacés sinon. Les trajectoires déjà calculées sont toujours effacées :
//    elles dessinent des positions de l'ancien robot.
function applyParams(R, p) {
  if (R.sameParams(p, R.getParams())) return;
  R.setParams(p);
  const inside = q => q.every((v, i) => v >= R.joints[i].min && v <= R.joints[i].max) && !fkOK(R, q).err, notes = [];
  if (!inside(R.q)) {
    const rp = R.restPose(p); if (rp) R.q = rp;
    notes.push(`La posture précédente n’est plus possible avec ces paramètres : le robot est passé à ${R.joints.map((J, i) => `${J.label} = ${fr(R.q[i], 0)}°`).join(', ')}.`);
  }
  R.err = null; R.lastF = null; R.qv = null; R.ghostQ = null; R.cfg = R.detectCfg(R.q); R.rec.length = 0; R._pver = (R._pver || 0) + 1;
  const f = fkSafe(R, R.q); R.target = f.op.slice();
  const lost = [];
  R.poses = R.poses.filter(P => { const F = inside(P.q) ? fkOK(R, P.q) : null; if (F) { P.op = F.op.slice(); P.cfg = R.detectCfg(P.q); P.tip = F.tip; return true; } lost.push(P.name); return false; });
  if (lost.length) { notes.push(lost.length > 1 ? `Les points ${lost.join(', ')} ne sont plus atteignables avec ces paramètres : ils ont été effacés.` : `Le point ${lost[0]} n’est plus atteignable avec ces paramètres : il a été effacé.`); posNames(R); R.seg = segOf(R); }
  R.traces = []; rebuildTraces(R);
  rebuildBody(R);
  releaseWS(R); if (R.cut !== undefined) R.cut = clamp(R.cut, R.cutMin || 0, R.cutMax);      // l’espace de travail sera recalculée avec les nouvelles dimensions
  R.msg = notes.length ? { bad: false, text: notes.join(' ') } : null;
  syncBounds(R);
}
// Bornes des curseurs (butées des moteurs, étendue de X, Y, Z) relues dans R, sans reconstruire le pupitre : un curseur en cours de glissement n'est pas interrompu
function syncBounds(R) {
  if (R !== cur) return;
  [['q', R.joints], ['x', R.ops]].forEach(([sp, list]) => list.forEach((J, i) => ['', '-o'].forEach(s => { const el = $(`${R.id}-${sp}-${i}${s}`); if (el) { el.min = J.min; el.max = J.max; } })));
}
// Un champ de la section a changé : on met à jour le jeu demandé, et on l'applique si les règles l'acceptent. now = vrai pour un champ validé (Entrée, relâchement du curseur) ;
// pendant un glissement, l'application attend 120 ms de calme (valider les dégagements et reconstruire le modèle prend de l'ordre de 150 ms).
function onParam(key, raw, now) {
  const R = cur, P = R.params && R.params.find(x => x.key === key); if (!P || playing) return;
  const v = parseFloat(raw), d = { ...(R.pDraft || R.getParams()) };
  if (Number.isFinite(v)) d[key] = clamp(+(P.min + Math.round((v - P.min) / P.step) * P.step).toFixed(6), P.min, P.max);
  R.pDraft = d; R.pErr = null; syncParamUI(R);
  clearTimeout(parTimer); if (now) flushParams(R); else parTimer = setTimeout(() => flushParams(R), 120);
}
function flushParams(R) {
  clearTimeout(parTimer); if (!R.pDraft) return;
  const d = R.pDraft, e = R.paramErrors(d);
  if (e.length) R.pErr = e; else { R.pDraft = null; R.pErr = null; applyParams(R, d); }
  if (R === cur) refresh();
}
desk.addEventListener('input', e => {
  const t = e.target; if (t.dataset.par) { if (t.type === 'range') onParam(t.dataset.par, t.value, false); return; }
  if (t.dataset.law) { if (t.type === 'range') setLaw(t.dataset.law, +t.value, t); return; }
  if (t.id === 'law-D') { const v = parseFloat(t.value); if (Number.isFinite(v) && v > 0) { LAWS[lawKind === 'J' ? 'dJ' : 'dL'] = v; lawSave(); refresh(); } return; }
  if (t.id === 'cutz') { cur.cut = +t.value; refresh(); return; }
  if (t.id === 'phi') { if (!playing && !cur.estop) { NULLRUN = null; setPhi(cur, +t.value); refresh(); } return; }
  if (t.id === 'jogv') { JOG.v = +t.value; refresh(); return; }
  if (t.id === 'jlam') { JOG.lam = +t.value; refresh(); return; }
  if (t.type !== 'range' || playing) return;
  if (cur.estop) { refresh(); return; }                    // le curseur revient où est le robot
  const i = +t.closest('.row').dataset.i;
  fbHand(cur.mode === 'joint' ? 'q' : 'x');
  if (cur.mode === 'joint') { tryQ(cur, q => { q[i] = +t.value; }); hot = i; } else { cur.target[i] = +t.value; solveCurrent(cur); }
  cur.msg = null; refresh();
});
// Saisie au clavier d'une coordonnée : validée à la sortie du champ ou avec Entrée
desk.addEventListener('change', e => {
  const t = e.target; if (t.dataset.par) { onParam(t.dataset.par, t.value, true); return; }
  if (t.dataset.law) { setLaw(t.dataset.law, parseFloat(t.value), t); return; }
  if (t.id === 'law-D') { t.value = String(Math.round(lawDemoD(lawKind))); refresh(); return; }
  if (t.id === 'jognul') { JOG.nul = t.checked; refresh(); return; }
  if (t.type !== 'number' || playing) return;
  const R = cur, i = +t.closest('.row').dataset.i, J = (R.mode === 'op' ? R.ops : R.joints)[i], v = parseFloat(t.value);
  if (isFinite(v)) { fbHand(R.mode === 'joint' ? 'q' : 'x'); const c = clamp(v, J.min, J.max); if (R.mode === 'joint') tryQ(R, q => { q[i] = c; }); else { R.target[i] = c; solveCurrent(R); } R.msg = null; }
  t.value = numVal((R.mode === 'op' ? R.target : R.q)[i], J); refresh();
});
desk.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type === 'number') e.target.blur(); });
desk.addEventListener('pointerover', e => {
  const r = e.target.closest('.row'), h = r && r.dataset.i !== undefined && cur.mode === 'joint' ? +r.dataset.i : null; if (h !== hot) { hot = h; }
  const c = e.target.closest('.chip'), hc = c && !c.classList.contains('nope') ? { ...cur.cfg, [c.dataset.key]: +c.dataset.v } : null;
  if (JSON.stringify(hc) !== JSON.stringify(hoverCfg)) { hoverCfg = hc; updateGhost(cur); }
});
desk.addEventListener('pointerleave', () => { hot = null; if (hoverCfg) { hoverCfg = null; updateGhost(cur); } });
desk.addEventListener('focusin', e => { const r = e.target.closest('.row'); if (r && cur.mode === 'joint' && r.dataset.i !== undefined) hot = +r.dataset.i; });
desk.addEventListener('focusout', () => { hot = null; });
desk.addEventListener('click', e => {
  const b = e.target.closest('button'); if (b && b.id === 'prgrun' && playing && playing.prog) { if (e.detail < 2) prgStop(cur); return; }      // « Arrêter » ; le second clic d'un double-clic sur « Exécuter » n'arrête rien
  if (b && b.id === 'prgau') { estopToggle(cur); return; }
  if (!b || playing) return;
  const R = cur;
  if (b.id === 'par-reset') { R.pDraft = { ...R.origin }; flushParams(R); return; }
  if (b.dataset.jd) return;                                           // flèches du pilotage en vitesse : gérées à l'appui (pointerdown), pas au clic
  if (b.dataset.jm) { JOG.meth = b.dataset.jm; refresh(); return; }
  if (b.dataset.prof) { profile = b.dataset.prof; refresh(); return; }
  if (b.dataset.lk) { lawKind = b.dataset.lk; refresh(); return; }
  if (b.id === 'law-reset') { LAWK.forEach(([k]) => { delete LAWS[k]; }); lawSave(); refresh(); return; }
  if (R.estop && (b.id === 'optbtn' || b.id === 'gripbtn' || b.dataset.pgo !== undefined || b.classList.contains('chip') && b.dataset.key)) { auRefus(R); return; }
  if (b.id === 'optbtn') { const L = limitsInfo(R, R.q); JOG.dir = null; NULLRUN = { R, xy: R.fk(R.q).op.slice(0, 2), t: 0, H0: L.H, m0: L.marge }; R.redMsg = null; R.msg = null; refresh(); return; }
  if (b.dataset.level) { level = b.dataset.level; memoriser('atelier2-level', level); refresh(); return; }
  if (b.id === 'cv-live' || b.id === 'cv-cmp') { chartMode = b.id === 'cv-live' ? 'live' : 'compare'; refresh(); return; }
  if (b.dataset.mode) { setMode(R, b.dataset.mode); refresh(); return; }
  if (b.id === 'gripbtn') { gripCmd(R, !R.grip); refresh(); return; }
  if (b.dataset.add) { prgAdd(R, b.dataset.add); refresh(); return; }
  if (b.dataset.pgo !== undefined) { const L = progOf(R)[+b.dataset.pgo]; if (L && L.p) { poserQ(R, L.p.q); R.msg = null; } refresh(); return; }
  if (b.dataset.pmod !== undefined) { const L = progOf(R)[+b.dataset.pmod], p = L && L.p && prgPoint(R, L.p.name); if (p) { prgAvant(R); L.p = p; R.prgVer++; prgSave(R); R.prgMsg = { text: `${p.name} remplacé par la pose actuelle.` }; } refresh(); return; }
  if (b.dataset.pdel !== undefined) { prgAvant(R); progOf(R).splice(+b.dataset.pdel, 1); R.prgVer++; prgSave(R); R.prgBad = -1; R.prgMsg = null; refresh(); return; }
  if (b.id === 'prgrun') { runProg(R); return; }
  if (b.dataset.prgundo !== undefined) { prgUndo(R); return; }
  if (b.id === 'prgclr') { R.prgFoc = 'prgundo'; prgAvant(R); R.progs[pkey(R)] = []; R.ptN[pkey(R)] = 0; R.prgVer++; R.prgBad = -1; prgSave(R); R.prgMsg = { text: 'Programme effacé. <button type="button" class="link" data-prgundo="">Annuler</button>' }; R.traces = R.traces.filter(t => t.kind !== 'P'); rebuildTraces(R); refresh(); return; }
  if (b.classList.contains('chip')) { R.cfg = { ...R.cfg, [b.dataset.key]: +b.dataset.v }; solveCurrent(R); R.msg = null; refresh(); return; }
  if (b.dataset.seg !== undefined) { R.seg = +b.dataset.seg; refresh(); return; }
});
function qpApply(e) {
  const cv = $('cvC'); if (!cv) return;
  const R = cur, r = cv.getBoundingClientRect(), m = cMap(r.width, r.height), [a, b] = m.from(e.clientX - r.left, e.clientY - r.top), J = R.joints;
  fbHand('q'); tryQ(R, q => { q[0] = clamp(Math.round(a * 2) / 2, J[0].min, J[0].max); q[1] = clamp(Math.round(b * 2) / 2, J[1].min, J[1].max); }); R.msg = null; refresh();
}
desk.addEventListener('pointerdown', e => { if (e.target.id !== 'cvC' || playing || cur.estop || !hasQP(cur)) return; e.preventDefault(); qpDrag = true; setMode(cur, 'joint'); qpApply(e); });
window.addEventListener('pointermove', e => { if (qpDrag) qpApply(e); });
// Flèches du pilotage en vitesse : l'outil avance tant qu'on appuie (souris, doigt, ou Entrée / Espace au clavier)
const jogDirOf = b => /,/.test(b.dataset.jd) ? b.dataset.jd.split(',').map(Number) : b.dataset.jd;
desk.addEventListener('pointerdown', e => { const b = e.target.closest('[data-jd]'); if (!b || b.disabled || playing) return; e.preventDefault(); NULLRUN = null; JOG.dir = jogDirOf(b); JOG.info = null; refresh(); });
desk.addEventListener('keydown', e => { const b = e.target.closest && e.target.closest('[data-jd]'); if (b && !b.disabled && !playing && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) { NULLRUN = null; JOG.dir = jogDirOf(b); refresh(); } } });
$('alerts').addEventListener('click', e => { if (e.target.closest('[data-rearme]') && cur.estop) estopToggle(cur); });
const jogStop = () => { if (JOG.dir) { JOG.dir = null; refresh(); } };
['pointerup', 'pointercancel', 'blur'].forEach(ev => window.addEventListener(ev, jogStop)); desk.addEventListener('keyup', e => { if (e.target.closest && e.target.closest('[data-jd]')) jogStop(); });
window.addEventListener('pointerup', () => { qpDrag = false; });
window.addEventListener('pointercancel', () => { qpDrag = false; });
function updateGhost(R) {
  R.ghostQ = null;
  if (R.mode !== 'op' || R.err || playing) return;
  const c = hoverCfg || (R.cfgDefs.length === 1 ? { [R.cfgDefs[0].key]: -R.cfg[R.cfgDefs[0].key] } : null);
  if (!c || sameCfg(c, R.cfg)) return;
  const res = solveIK(R, R.target, c, R.q); if (res.q) R.ghostQ = res.q;
}
// Curseur rempli depuis zéro : on voit le signe et l'amplitude ; rouge près d'une butée articulaire
function fillRange(el, J, v, joint) {
  const pc = x => clamp((x - J.min) / (J.max - J.min), 0, 1) * 100, z = pc(0), a = pc(v);
  el.style.setProperty('--lo', Math.min(z, a) + '%'); el.style.setProperty('--hi', Math.max(z, a) + '%'); el.style.setProperty('--z', z + '%');
  el.closest('.row').classList.toggle('near', joint && (a < 5 || a > 95));
}
const val = (v, u) => u === '°' ? `${fr(v)}°` : `${fr(v, 0)}<u>mm</u>`;
function refresh() {
  msEntre(cur);                                                // leçon qu'on vient d'ouvrir : sa scène est posée avant que quoi que ce soit s'affiche (07_lecons.js)
  const R = cur, f = fkSafe(R, R.q), op = R.mode === 'op', busy = !!playing;
  if (!panel.hidden) {
    const sp = op ? 'x' : 'q', setV = op ? R.target : R.q, setJ = op ? R.ops : R.joints, getV = op ? R.q : f.op, getJ = op ? R.joints : R.ops;
    setJ.forEach((J, i) => { const el = $(`${R.id}-${sp}-${i}`); if (+el.value !== setV[i]) el.value = setV[i]; el.disabled = busy; fillRange(el, J, setV[i], !op); const nb = $(`${R.id}-${sp}-${i}-o`); nb.disabled = busy; if (document.activeElement !== nb) { const s = numVal(setV[i], J); if (nb.value !== s) nb.value = s; } });
    getJ.forEach((J, i) => { const g = $(`get-${i}`), h = val(getV[i], J.unit); if (g._h !== h) { g._h = h; g.innerHTML = h; } });
    $('getblk').classList.toggle('err', op && !!R.err);
    if (op) {
      const ok = validCfgs(R, R.target);
      qa('.chip').forEach(c => { const k = c.dataset.key, v = +c.dataset.v; c.classList.toggle('on', R.cfg[k] === v); c.setAttribute('aria-pressed', R.cfg[k] === v); c.classList.toggle('nope', !ok.some(o => sameCfg({ ...R.cfg, [k]: v }, o))); c.disabled = busy; });
      $('count').textContent = `${ok.length} sur ${allCfgs(R).length}`;
    }
    if (calcOpen && ptab === 'ana') { const ch = eqContent(R), ce = $('calc'); if (ce._h !== ch) { ce._h = ch; ce.innerHTML = ch; } qa('[data-level]').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === level)); }
    if (qpOpen && ptab === 'ana' && hasQP(R) && $('cvC')) drawC();
    if (curvesOpen && ptab === 'ana') { $('cv-live').setAttribute('aria-pressed', chartMode === 'live'); $('cv-cmp').setAttribute('aria-pressed', chartMode === 'compare'); drawCharts(); }
    syncToolUI(R);
    const cb = $('cutbox');
    if (cb) { cb.hidden = !showWS; const el = $('cutz'); if (+el.min !== (R.cutMin || 0)) el.min = R.cutMin || 0; if (+el.max !== R.cutMax) el.max = R.cutMax; if (+el.value !== R.cut) el.value = R.cut; $('cutz-o').textContent = frInt(R.cut) + ' mm'; el.style.setProperty('--lo', '0%'); el.style.setProperty('--hi', (R.cut - el.min) / (el.max - el.min) * 100 + '%'); el.style.setProperty('--z', '0%'); }
    syncMotionUI(R); syncParamUI(R); syncLawUI(R);
  }
  const pills = [], W0 = R.wk;
  if (R.estop) pills.push(`<div class="pill bad">${AU_TXT} <button type="button" class="link" data-rearme>Réarmer</button></div>`);
  if (R.hitStop && R.hitStop.q.some((v, k) => Math.abs(v - R.q[k]) > 1e-6)) R.hitStop = null;
  if (!playing) { R.hit = null; if (W0 && !R.hitStop) { const m = collideAt(R, W0, W0.objs, R.q, W0.objs.findIndex(o => o.held)); if (m) R.hit = { msg: m, p: HIT_P && HIT_P.slice() }; } }
  const HH = W0 ? R.hitStop || R.hit : null;
  if (HH) pills.push(`<div class="pill bad"><b>Collision.</b> ${HH.msg}${R.hitStop ? ' Le robot s’est arrêté juste avant le choc.' : ''}</div>`);
  if (op && R.err) pills.push(`<div class="pill bad"><b>Pose inatteignable.</b> ${R.err}</div>`);
  else if (R.err) pills.push(`<div class="pill bad"><b>Posture refusée :</b> ${R.err.replace(/^Posture (impossible|dégénérée) : /, '')} Les angles gardent leur dernière valeur possible.</div>`);   // MGD en échec (Delta) : refus d'un réglage d'angle
  if (!op && !R.err && !playing) { const k = R.joints.findIndex((J, i) => J.R && (R.q[i] <= J.min + 1e-6 || R.q[i] >= J.max - 1e-6)); if (k >= 0) pills.push(`<div class="pill bad"><b>Butée de ${sub(R.joints[k].label)}</b> : cet axe ne peut pas tourner plus loin.</div>`); }
  if (R.msg && R.msg.bad && !playing) pills.push(`<div class="pill bad">${R.msg.text}</div>`);
  if (!pills.length) R.sing(R.q).forEach(s => pills.push(`<div class="pill warn">${s}</div>`));      // une alerte rouge passe avant la singularité
  const lg = $('wsleg'); lg.hidden = !showWS;
  if (showWS) { const h = wsLegend(R); if (T.legend !== h) { T.legend = h; lg.innerHTML = h; } }
  const al = $('alerts'), ah = pills.join(''); if (al._h !== ah) { al._h = ah; al.innerHTML = ah; }
  syncPrgUI(R);
  updateGhost(R); updateMission(); updateLabels(R); padSync(R); bandSync(R);
}

// Le calcul détaillé, mis à jour à chaque mouvement. Trois niveaux : sans formules, avec formules, approfondi.
// EQ[id](R, { f, op, q, nsol }) : un calcul par robot ; un robot sans entrée n’emprunte jamais celui d’un autre.
const EQ = {};
const eqContent = (() => {
  const V = (t, sb = '') => `<i class="v">${t}</i>${sb !== '' ? `<sub>${sb}</sub>` : ''}`;
  const n = (v, d = 1) => `<span class="n">${fr(v, d)}</span>`;
  const np = (v, d = 1) => v < 0 ? `(${n(v, d)})` : n(v, d);
  const C1 = t => `<span class="c1">${t}</span>`, C2 = t => `<span class="c2">${t}</span>`;
  const row = (lhs, rhs, cls = '') => `<div class="eq-row ${cls}"><span class="lhs">${lhs}</span><span class="rel">=</span><span class="rhs">${rhs}</span></div>`;
  const cont = (rhs, cls = '') => row('', rhs, 'cont ' + cls);
  const note = (t, cls = '') => `<p class="eq-note ${cls}">${t}</p>`;
  const plain = t => `<p class="eq-plain">${t}</p>`;
  const frac = (a, b) => `<span class="frac"><span>${a}</span><span>${b}</span></span>`;
  const mat = rows => `<span class="mat">${rows.map(r => `<span class="mrow">${r.map(c => `<span>${c}</span>`).join('')}</span>`).join('')}</span>`;
  const vec = (v, d = 0) => mat(v.map(x => [n(x, d)]));
  const symTheta = k => V('θ', k), symQ = k => V('q', k);
  function planarMGD(R, a1, a2, sym, X, Y) {
    const { L1, L2 } = R, a = a1 * DEG, b = (a1 + a2) * DEG, tx1 = L1 * Math.cos(a), tx2 = L2 * Math.cos(b), ty1 = L1 * Math.sin(a), ty2 = L2 * Math.sin(b), sm = `${sym(1)}+${sym(2)}`;
    return row(V(X), `${C1(`${V('L', 1)}·cos ${sym(1)}`)} + ${C2(`${V('L', 2)}·cos(${sm})`)}`)
      + cont(`${C1(`${n(L1, 0)}·cos ${n(a1)}°`)} + ${C2(`${n(L2, 0)}·cos ${n(a1 + a2)}°`)}`)
      + cont(`${C1(np(tx1))} + ${C2(np(tx2))} = <b>${n(tx1 + tx2)} mm</b>`)
      + row(V(Y), `${C1(`${V('L', 1)}·sin ${sym(1)}`)} + ${C2(`${V('L', 2)}·sin(${sm})`)}`)
      + cont(`${C1(`${n(L1, 0)}·sin ${n(a1)}°`)} + ${C2(`${n(L2, 0)}·sin ${n(a1 + a2)}°`)}`)
      + cont(`${C1(np(ty1))} + ${C2(np(ty2))} = <b>${n(ty1 + ty2)} mm</b>`);
  }
  function planarMGI(R, x, y, sign, sym, cfgName, X, Y) {
    const { L1, L2 } = R, c = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2);
    let h = row(`cos ${sym(2)}`, frac(`${V(X)}² + ${V(Y)}² − ${V('L', 1)}² − ${V('L', 2)}²`, `2·${V('L', 1)}·${V('L', 2)}`));
    h += cont(frac(`${np(x)}² + ${np(y)}² − ${n(L1, 0)}² − ${n(L2, 0)}²`, frInt(2 * L1 * L2)) + ` = <b>${n(c, 3)}</b>`, Math.abs(c) > 1 ? 'bad' : '');
    if (Math.abs(c) > 1) return h + note(`|cos ${sym(2)}| &gt; 1 : aucun angle n’a ce cosinus. La cible est ${c > 1 ? 'trop loin' : 'trop près de la base'}, le MGI n’a <b>aucune solution</b>.`, 'bad');
    const t2 = sign * Math.acos(c), k = Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2)), t1 = Math.atan2(y, x) - k;
    h += row(sym(2), `± arccos(${n(c, 3)}) = ± ${n(Math.acos(c) / DEG)}° → on garde <b>${n(t2 / DEG)}°</b> <span class="muted">(${cfgName})</span>`);
    h += row(sym(1), `atan2(${V(Y)}, ${V(X)}) − atan2(${V('L', 2)} sin ${sym(2)}, ${V('L', 1)} + ${V('L', 2)} cos ${sym(2)})`);
    return h + cont(`${n(Math.atan2(y, x) / DEG)}° − ${np(k / DEG)}° = <b>${n(wrap180(t1 / DEG))}°</b>`);
  }
  function planarJac(R, a1, a2, sym) {
    const { L1, L2 } = R, a = a1 * DEG, b = (a1 + a2) * DEG;
    const J = [[-L1 * Math.sin(a) - L2 * Math.sin(b), -L2 * Math.sin(b)], [L1 * Math.cos(a) + L2 * Math.cos(b), L2 * Math.cos(b)]];
    const det = L1 * L2 * Math.sin(a2 * DEG), small = Math.abs(Math.sin(a2 * DEG)) < 0.08, sn = k => `s<sub>${k}</sub>`, cs = k => `c<sub>${k}</sub>`;
    return row(`${V('J')}(${V('q')})`, mat([[`−${V('L', 1)}${sn(1)} − ${V('L', 2)}${sn(12)}`, `−${V('L', 2)}${sn(12)}`], [`${V('L', 1)}${cs(1)} + ${V('L', 2)}${cs(12)}`, `${V('L', 2)}${cs(12)}`]]))
      + cont(mat(J.map(r => r.map(v => n(v, 0)))) + ' <span class="muted">mm/rad</span>')
      + row(`det ${V('J')}`, `${V('L', 1)}·${V('L', 2)}·sin ${sym(2)} = ${frInt(L1 * L2)}·sin ${n(a2)}° = <b>${frInt(det)} mm²</b>`, small ? 'warn' : '')
      + note(`${V('Ẋ')} = ${V('J')}·${V('q̇')} : la jacobienne relie les vitesses des moteurs à celle de l’outil. L’ellipse orange sous l’outil montre dans quelles directions il se déplace facilement ; quand det ${V('J')} → 0 elle s’écrase : singularité.`);
  }
  // Bras plan (2R, SCARA) : two = vrai pour le 2R (notation θ, x, y ; pas de Z ni de φ)
  function planarEq(R, c, two) {
    const { f, op, q, nsol } = c;
    const sym = two ? symTheta : symQ, X = two ? 'x' : 'X', Y = two ? 'y' : 'Y';
    const sign = R.cfg[R.cfgDefs[0].key], cfgName = `${R.cfgDefs[0].label.toLowerCase()} ${R.cfgDefs[0].options.find(o => o.v === sign).label.toLowerCase()}`;
    if (level === 'decouverte') {
      if (two) {
        if (!op) return plain(`Épaule à <b>θ₁ = ${fr(q[0], 0)}°</b> et coude à <b>θ₂ = ${fr(q[1], 0)}°</b><br>→ la pointe arrive en <b>x = ${fr(f.op[0], 0)} mm</b>, <b>y = ${fr(f.op[1], 0)} mm</b>.`) + note('Pour des angles donnés, la pointe ne peut être qu’à un seul endroit.');
        if (R.err) return plain(`Tu veux la pointe en <b>x = ${fr(R.target[0], 0)}</b>, <b>y = ${fr(R.target[1], 0)} mm</b>.`) + note('Impossible : ce point est hors de l’espace de travail (trop loin ou trop près de la base).', 'bad');
        return plain(`Tu places la pointe en <b>x = ${fr(R.target[0], 0)}</b>, <b>y = ${fr(R.target[1], 0)} mm</b><br>→ le robot calcule : épaule <b>θ₁ = ${fr(q[0], 0)}°</b>, coude <b>θ₂ = ${fr(q[1], 0)}°</b>.`) + note(nsol > 1 ? `Il existe ${nsol} façons d’y arriver : regarde le bras fantôme.` : 'Ici, une seule façon d’y arriver.');
      }
      if (!op) return plain(`Bras à <b>${fr(q[0], 0)}°</b> et <b>${fr(q[1], 0)}°</b>, tige descendue de <b>${fr(q[2], 0)} mm</b>, pince tournée de <b>${fr(q[3], 0)}°</b><br>→ la pince est en <b>X = ${fr(f.op[0], 0)}</b>, <b>Y = ${fr(f.op[1], 0)}</b>, <b>Z = ${fr(f.op[2], 0)} mm</b>.`);
      if (R.err) return plain('Tu demandes une position pour la pince.') + note('Impossible : ce point est hors de l’espace de travail du SCARA.', 'bad');
      return plain(`Tu places la pince en <b>X = ${fr(R.target[0], 0)}</b>, <b>Y = ${fr(R.target[1], 0)}</b>, <b>Z = ${fr(R.target[2], 0)} mm</b><br>→ le robot calcule ses 4 réglages : ${fr(q[0], 0)}°, ${fr(q[1], 0)}°, ${fr(q[2], 0)} mm, ${fr(q[3], 0)}°.`) + note(nsol > 1 ? `${nsol} façons d’y arriver : bras à droite ou à gauche.` : 'Une seule façon d’y arriver ici.');
    }
    let h = '';
    if (!op) {
      h += planarMGD(R, q[0], q[1], sym, X, Y);
      if (level === 'sup') {
        const t = (q[0] + q[1]) * DEG, c = Math.cos(t), s = Math.sin(t), T0 = (a, b) => `<sup>${a}</sup>${V('T')}<sub>${b}</sub>`;
        h += row(T0(0, two ? 'avant-bras' : 'bras'), mat([[n(c, 3), n(-s, 3), `<b>${n(f.op[0])}</b>`], [n(s, 3), n(c, 3), `<b>${n(f.op[1])}</b>`], ['0', '0', '1']]))
          + note(`Matrice homogène ${two ? 'de l’avant-bras, dans le plan' : 'du bras, vu de dessus'} : ${T0(0, two ? 'avant-bras' : 'bras')} = ${T0(0, 1)}(${sym(1)}) · ${T0(1, 2)}(${sym(2)}) · Trans(${V('L', 2)}). Le bloc 2×2 est la rotation d’angle ${sym(1)}+${sym(2)}, la dernière colonne est la position (mm). En Denavit-Hartenberg classique : a₁ = L₁, a₂ = L₂, α = 0, d = 0 ; Trans(L₂) est alors compris dans la deuxième matrice.${two ? ` Le repère de l’outil (panneau Montrer) a la même origine et le même x, tourné d’un demi-tour autour de x : son z descend vers la feuille.` : ''}`);
      }
      if (!two) h += row(V('Z'), `${V('Z', 0)} − ${V('d', 3)} = ${n(R.Z0, 0)} − ${np(q[2])} = <b>${n(f.op[2])} mm</b>`) + row(V('φ'), `${symQ(1)} + ${symQ(2)} + ${symQ(4)} = <b>${n(f.op[3])}°</b>`);
      h += note(`<span class="c1">Vert = premier segment</span>, <span class="c2">rose = second segment</span> : chaque terme est un trait de la même couleur sur les axes X et Y du sol.${two ? '' : ' Z et φ se calculent à part.'}`);
    } else {
      const [x, y] = R.target;
      h += planarMGI(R, x, y, sign, sym, cfgName, X, Y);
      if (!two && Math.abs((x * x + y * y - R.L1 ** 2 - R.L2 ** 2) / (2 * R.L1 * R.L2)) <= 1) h += row(V('d', 3), `${V('Z', 0)} − ${V('Z')} = ${n(R.Z0, 0)} − ${np(R.target[2])} = <b>${n(R.Z0 - R.target[2])} mm</b>`) + row(symQ(4), `${V('φ')} − ${symQ(1)} − ${symQ(2)} = <b>${n(q[3])}°</b>`);
      if (R.err && !/Trop/.test(R.err)) h += note(R.err, 'bad'); else if (!R.err) h += note('Théorème d’Al-Kashi dans le triangle épaule – coude – outil. Le ± donne les deux postures.');
    }
    if (level === 'sup') { h += planarJac(R, q[0], q[1], sym); if (!two) h += note('Z et φ sont découplés : |det J| = L₁L₂|sin q₂|.'); }
    return h;
  }
  // 6 axes : MGD par addition de vecteurs, MGI par découplage position / orientation
  EQ.r6 = function (R, c) {
    const { f, op, q, nsol } = c;
    const F = R.frames(q), D6 = R.D6, u = F.el.map((v, i) => v - F.sh[i]), fv = F.wr.map((v, i) => v - F.el[i]), av = F.tip.map((v, i) => v - F.wr[i]);
    if (level === 'decouverte') {
      if (!op) return plain(`6 moteurs → 6 angles. Ils fixent une seule pose de l’outil : position <b>(${f.op.slice(0, 3).map(v => fr(v, 0)).join(' ; ')}) mm</b>, orientation <b>(${f.op.slice(3).map(v => fr(v, 0)).join(' ; ')})°</b>.`);
      if (R.err) return plain('Tu fixes la position et l’orientation de l’outil.') + note('Impossible : cette pose est hors de l’espace de travail ou demande un angle au-delà des butées.', 'bad');
      return plain(`Tu fixes la position et l’orientation de l’outil → le robot trouve <b>${nsol} façon${nsol > 1 ? 's' : ''}</b> de régler ses 6 moteurs pour y arriver.`) + note('Survole les boutons de posture : l’outil ne bouge pas, mais le bras change complètement de forme.');
    }
    let h = '';
    if (!op) {
      h += row(V('W'), `${V('O')} + ${V('A', 2)}·<i class="v">u⃗</i> + ${V('A', 3)}·<i class="v">f⃗</i>`) + cont(`${vec(F.sh)} + ${vec(u)} + ${vec(fv)} = <b>${vec(F.wr)}</b>`);
      h += row(V('P'), `${V('W')} + ${V('D', 6)}·<i class="v">a⃗</i> = ${vec(F.wr)} + ${vec(av)} = <b>${vec(F.tip)}</b>`) + note('W = centre du poignet. On additionne les vecteurs bras, avant-bras, outil.');
      if (level === 'sup') { const M = f.R, r3 = i => [n(M[i * 3], 3), n(M[i * 3 + 1], 3), n(M[i * 3 + 2], 3), `<b>${n(f.tip[i])}</b>`]; h += row(`${V('T')}(${V('q')})`, mat([r3(0), r3(1), r3(2), ['0', '0', '0', '1']])) + note('R = Rz(q₁)·Ry(q₂+q₃)·Rx(q₄)·Ry(q₅)·Rx(q₆)·R<sub>outil</sub>, avec R<sub>outil</sub> = Ry(90°)·Rz(180°), fixe : il met Z dans l’axe de la pince. Dernière colonne = position (mm).'); }
    } else {
      const Rt = abcToR(R.target[3], R.target[4], R.target[5]), a = [Rt[2], Rt[5], Rt[8]], P = R.target.slice(0, 3), W = P.map((v, i) => v - D6 * a[i]);
      h += note('On sépare la position (q₁, q₂, q₃) de l’orientation (q₄, q₅, q₆).');
      h += row(V('W'), `${V('P')} − ${V('D', 6)}·<i class="v">a⃗</i> = ${vec(P)} − ${vec(a.map(v => D6 * v))} = <b>${vec(W)}</b>`);
      const back = R.cfg.shoulder < 0, q1 = Math.atan2(W[1], W[0]) / DEG + (back ? 180 : 0);
      h += row(symQ(1), `atan2(${V('W', 'y')}, ${V('W', 'x')})${back ? ' + 180°' : ''} = <b>${n(wrap180(q1))}°</b>`);
      const r = Math.cos(q1 * DEG) * W[0] + Math.sin(q1 * DEG) * W[1], sv = W[2] - R.D1, D = (r * r + sv * sv - R.A2 ** 2 - R.A3 ** 2) / (2 * R.A2 * R.A3);
      h += row(`cos(${symQ(3)}+90°)`, `${frac(`${V('r')}² + ${V('s')}² − ${V('A', 2)}² − ${V('A', 3)}²`, `2·${V('A', 2)}·${V('A', 3)}`)} = <b>${n(D, 3)}</b>`, Math.abs(D) > 1 ? 'bad' : '');
      if (Math.abs(D) > 1) h += note('|cos| &gt; 1 : le poignet est hors de l’espace de travail du bras, aucune solution.', 'bad');
      else if (R.err) h += note(R.err, 'bad');
      else h += row(`${symQ(2)}, ${symQ(3)}`, `<b>${n(q[1])}°</b>, <b>${n(q[2])}°</b> <span class="muted">(Al-Kashi, comme le 2R)</span>`) + row(`${symQ(4)}, ${symQ(5)}, ${symQ(6)}`, `<b>${n(q[3])}°</b>, <b>${n(q[4])}°</b>, <b>${n(q[5])}°</b> <span class="muted">(orientation restante)</span>`);
    }
    if (level === 'sup') h += note('Singularités : q₅ = 0, bras tendu, ou poignet sur l’axe 1.');
    return h;
  };
  // Delta : le MGD est une intersection de trois sphères (les trois bras se résolvent ENSEMBLE), le MGI une équation par bras (INDÉPENDANTES).
  // Tous les nombres viennent de DELTA.fkSteps, ikSteps, jacobians, condSteps et sing (section 1, testées) : ici on ne fait que mettre en forme.
  const ni = v => `<span class="n">${frInt(v).replace(/ /g, ' ')}</span>`;                  // entier, espaces insécables : un grand nombre ne se coupe pas en fin de ligne
  const tup = (v, d = 1) => `<span class="nw">(${v.map(x => d === 0 ? ni(x) : n(x, d)).join(' ; ')})</span>`;
  const sq = (s, v) => Math.abs(v) < 0.05 ? `${s}²` : `(${s} ${v < 0 ? '+' : '−'} ${n(Math.abs(v))})²`;   // (X − c)² écrit sans « − 0,0 »
  const dU = i => `<i class="v">u⃗</i><sub>${i}</sub>`, dC = i => V('C', i);
  const dLa = () => C1(V('L', 'a')), dLb = () => C2(V('L', 'b')), dRb = () => V('R', 'b'), dRp = () => V('R', 'p');
  const dIdee = () => level === 'decouverte'
    ? note('Le Delta fait l’inverse d’un robot série : le calcul inverse (de la pose aux angles) se fait bras par bras, alors que le calcul direct demande de résoudre les trois bras ensemble.')
    : note('Idée clé du robot parallèle : ici le MGI se fait bras par bras (une équation chacun), alors que le MGD demande de résoudre les trois ensemble (intersection de trois sphères) : c’est l’inverse d’un robot série.');
  // θ point (dérivée) : le point combinant U+0307 ne s'affiche pas sur θ dans STIX Two Text et se décale dans Inter ; on le dessine en CSS (.dt)
  const TD = '<span class="dt">θ</span>';
  // Vitesses : A·Ẋ = B·θ̇, J = A⁻¹B, indice de conditionnement, singularités (niveau Approfondi)
  function deltaVitesses(R, q) {
    const cs = R.condSteps(q), jc = cs.jc; if (jc.err) return note(jc.err, 'bad');
    const A = jc.A, B = jc.B, smallDet = Math.abs(jc.detAn) < R.singParaMin, sing = R.sing(q);
    let h = row(`${V('A')}·${V('Ẋ')}`, `${V('B')}·${V(TD)}`);
    h += row(V('A'), mat([[0, 1, 2], [3, 4, 5], [6, 7, 8]].map(r => r.map(k => n(A[k], 0)))) + ' <span class="muted">mm</span>');
    h += row(V('B'), mat([[0, 1, 2], [3, 4, 5], [6, 7, 8]].map(r => r.map(k => B[k] === 0 ? '0' : ni(B[k])))) + ' <span class="muted">mm²/rad</span>');
    h += note(`Ligne i de A = (P − C<sub>i</sub>)ᵀ : le vecteur de l’avant-bras i, de longueur ${n(R.Lb, 0)} mm. B est diagonale : b<sub>i</sub> = (P − C<sub>i</sub>)·∂C<sub>i</sub>/∂θ<sub>i</sub> ne dépend que du bras i.`);
    h += row(`|det ${V('A')}| / ${dLb()}³`, `<b>${n(Math.abs(jc.detAn), 3)}</b> <span class="muted">(1 : avant-bras orthogonaux, 0 : dans un même plan)</span>`, smallDet ? 'warn' : '');
    h += jc.J ? row(V('J'), `${V('A')}⁻¹·${V('B')} = ${mat([[0, 1, 2], [3, 4, 5], [6, 7, 8]].map(r => r.map(k => n(jc.J[k], 0))))} <span class="muted">mm/rad</span>`)
      : note('A n’est pas inversible : la jacobienne J = A⁻¹B n’existe pas (singularité parallèle).', 'bad');
    h += note(`Ẋ = J·${TD} : ${TD} en rad/s, Ẋ en mm/s, donc J en mm/rad. Dans l’autre sens, ${TD} = B⁻¹·A·Ẋ : B étant diagonale, on divise bras par bras.`);
    if (cs.sv) h += row('indice', `<b>${n(cs.index, 2)}</b> <span class="muted">= min(σ<sub>min</sub>/σ<sub>max</sub> ; min|b<sub>i</sub>|/(L<sub>a</sub>L<sub>b</sub>)) = min(${n(cs.ratio, 2)} ; ${n(cs.bnMin, 2)}). 1 : J isotrope, 0 : singulière.</span>`, cs.index < 0.1 ? 'warn' : '');
    else h += row('indice', '<b>0</b> <span class="muted">(J n’existe pas)</span>', 'warn');
    h += sing.length ? row('singularités', sing.map(s => s.replace(/ Tu es à la limite.*$/, '')).join('<br>'), 'warn')
      : row('singularités', `<b>aucune</b> <span class="muted">(|b<sub>i</sub>|/(L<sub>a</sub>L<sub>b</sub>) &gt; sin ${fr(R.singSerieDeg, 0)}° et |det A|/L<sub>b</sub>³ &gt; ${fr(R.singParaMin, 1)})</span>`);
    return h;
  }
  EQ.delta = function (R, c) {
    const { op, q, f } = c, [x, y, z] = R.target, joint = !op;
    const refus = joint && R.err ? note(`Dernier réglage refusé : ${R.err}`, 'bad') : '';          // un angle demandé que le MGD ne sait pas suivre : q est resté à sa dernière valeur
    if (level === 'decouverte') {
      if (joint) return refus + plain(`Moteurs à <b>θ₁ = ${fr(q[0], 0)}°</b>, <b>θ₂ = ${fr(q[1], 0)}°</b>, <b>θ₃ = ${fr(q[2], 0)}°</b><br>→ la plateforme arrive en <b>X = ${fr(f.op[0], 0)}</b>, <b>Y = ${fr(f.op[1], 0)}</b>, <b>Z = ${fr(f.op[2], 0)} mm</b>.`) + dIdee();
      const tgt = `<b>X = ${fr(x, 0)}</b>, <b>Y = ${fr(y, 0)}</b>, <b>Z = ${fr(z, 0)} mm</b>`;
      if (R.err) return plain(`Tu veux la plateforme en ${tgt}.`) + note(R.err, 'bad') + dIdee();
      return plain(`Tu places la plateforme en ${tgt}<br>→ chaque bras calcule seul son angle : <b>θ₁ = ${fr(q[0], 0)}°</b>, <b>θ₂ = ${fr(q[1], 0)}°</b>, <b>θ₃ = ${fr(q[2], 0)}°</b>.`) + dIdee();
    }
    const sup = level === 'sup', d = R.Rb - R.Rp;
    let h = refus;
    if (joint) {
      // MGD : trois centres de sphère, trois sphères de rayon Lb, leur intersection
      const S = R.fkSteps(q), th = V('θ', 'i');
      h += row(dC('i'), `((${dRb()} − ${dRp()}) + ${dLa()}·cos ${th})·${dU('i')} + (0 ; 0 ; −${dLa()}·sin ${th})`);
      h += note(`${V('u', 'i')} = (cos α<sub>i</sub> ; sin α<sub>i</sub> ; 0), avec α = 0°, 120°, 240° : la direction du bras i, vue de dessus. C<sub>i</sub> = E<sub>i</sub> − R<sub>p</sub>·u<sub>i</sub> est le coude, ramené au centre de la plateforme.`);
      for (let i = 0; i < 3; i++) {
        const t = `(${n(q[i])}°)`;
        h += row(dC(i + 1), `(${n(d, 0)} + ${C1(n(R.La, 0))}·cos ${t})·${dU(i + 1)} + (0 ; 0 ; −${C1(n(R.La, 0))}·sin ${t})`) + cont(`= <b>${tup(S.C[i])}</b> <span class="muted">mm</span>`);
      }
      h += row(`|${V('P')} − ${dC('i')}|`, `${dLb()} <span class="muted">(i = 1, 2, 3 : trois sphères de rayon L<sub>b</sub>, centrées en C<sub>i</sub>)</span>`);
      for (let i = 0; i < 3; i++) h += row(`|${V('P')} − ${dC(i + 1)}|²`, `${sq('X', S.C[i][0])} + ${sq('Y', S.C[i][1])} + ${sq('Z', S.C[i][2])} = ${C2(ni(R.Lb * R.Lb))}`);
      h += note('Trois sphères se coupent en <b>deux points</b>, symétriques par rapport au plan des trois centres : on garde celui <b>sous la base</b>, car le robot travaille sous ses moteurs.');
      if (sup && S.Q) {
        h += row(V('a'), `${dC(2)} − ${dC(1)} = ${tup(S.a)}`) + row(V('b'), `${dC(3)} − ${dC(1)} = ${tup(S.b)}`) + row(V('n'), `${V('a')} × ${V('b')} = ${tup(S.n, 0)}`);
        h += row(V('Q'), `${dC(1)} + ${frac(`(|${V('a')}|²·${V('b')} − |${V('b')}|²·${V('a')}) × ${V('n')}`, `2·|${V('n')}|²`)} = <b>${tup(S.Q)}</b>`);
        h += note('Q est le centre du cercle qui passe par C<sub>1</sub>, C<sub>2</sub>, C<sub>3</sub> : il est à égale distance des trois (ρ = |Q − C<sub>1</sub>|). La plateforme est sur la perpendiculaire à ce plan, passant par Q.');
        h += row(V('h'), `√(${dLb()}² − ρ²) = √(${ni(R.Lb * R.Lb)} − ${ni(S.rho * S.rho)}) ${S.h2 < 0 ? '= √(négatif)' : `= <b>${n(S.hAbs)} mm</b>`}`, S.h2 < 0 ? 'bad' : '');
        if (S.nhat) h += row(`<i class="v">n̂</i>`, `${V('n')} / |${V('n')}| = ${tup(S.nhat, 3)} <span class="muted">(vers le haut)</span>`);
      }
      if (S.err) h += note(`Pas de solution : ${S.err}`, 'bad');
      else if (sup) h += row(V('P'), `${V('Q')} − ${V('h')}·<i class="v">n̂</i> = <b>${tup(S.P)}</b> <span class="muted">mm</span>`);
      else h += row(V('P'), `(${V('X')} ; ${V('Y')} ; ${V('Z')}) = <b>${tup(S.P)}</b> <span class="muted">mm</span>`);
      if (sup && !S.err) h += deltaVitesses(R, q);
      h += note(`<span class="c1">Vert = bras L<sub>a</sub></span>, <span class="c2">rose = avant-bras L<sub>b</sub></span> : les mêmes couleurs qu’en mode Schéma.`);
      return h + dIdee();
    }
    // MGI : une équation par bras, dans le plan vertical du bras
    const S = R.ikSteps(R.target);
    h += row(V('e', 'i'), `${V('X')}·cos α<sub>i</sub> + ${V('Y')}·sin α<sub>i</sub> + ${dRp()} − ${dRb()}`);
    h += row(V('τ', 'i'), `−${V('X')}·sin α<sub>i</sub> + ${V('Y')}·cos α<sub>i</sub>`);
    h += row(`a·cos ${V('θ', 'i')} + b·sin ${V('θ', 'i')}`, 'c');
    h += note(`Dans le plan vertical du bras i, la contrainte |P<sub>i</sub> − E<sub>i</sub>| = ${dLb()} devient une équation à une seule inconnue θ<sub>i</sub> : les trois bras se résolvent <b>chacun de leur côté</b>.`);
    if (S.etape === 'dessus') return h + note(R.err, 'bad') + dIdee();
    S.bras.forEach((B, k) => {
      const i = B.i, u = DELTA_U[i], ratioOK = Math.abs(B.ratio) <= 1;
      h += `<p class="eq-sub">Bras ${i + 1} <span class="muted">(α = ${B.alpha}°)</span></p>`;
      h += row(V('e', i + 1), `${np(x)}·${np(u[0], 3)} + ${np(y)}·${np(u[1], 3)} + ${n(R.Rp, 0)} − ${n(R.Rb, 0)} = <b>${n(B.e)}</b>`);
      h += row(V('τ', i + 1), `−${np(x)}·${np(u[1], 3)} + ${np(y)}·${np(u[0], 3)} = <b>${n(B.tau)}</b>`);
      h += row('a', `−2·${dLa()}·${V('e')} = −2·${n(R.La, 0)}·${np(B.e)} = <b>${ni(B.a)}</b>`);
      h += row('b', `2·${dLa()}·${V('Z')} = 2·${n(R.La, 0)}·${np(z)} = <b>${ni(B.b)}</b>`);
      h += row('c', `${dLb()}² − ${dLa()}² − (${V('e')}² + ${V('τ')}² + ${V('Z')}²) = ${ni(R.Lb * R.Lb)} − ${ni(R.La * R.La)} − (${ni(B.e * B.e)} + ${ni(B.tau * B.tau)} + ${ni(z * z)}) = <b>${ni(B.c)}</b>`);
      h += row('R', `√(a² + b²) = <b>${ni(B.R)}</b>`);
      h += row('φ', `atan2(b, a) = <b>${n(B.phi / DEG)}°</b>`);
      h += row(`cos(${V('θ', i + 1)} − φ)`, B.R > 0 ? `${frac('c', 'R')} = ${frac(ni(B.c), ni(B.R))} = <b>${n(B.ratio, 3)}</b>` : 'R = 0', ratioOK ? '' : 'bad');
      if (!ratioOK) {
        h += note(`|c/R| &gt; 1 : aucun angle n’a ce cosinus. ${B.ratio < 0 ? 'Le bras et son avant-bras sont déjà tendus au maximum : la plateforme est <b>trop loin</b>.' : 'Le bras ne peut pas se replier assez : la plateforme est <b>trop près</b> de la base.'}${k < 2 ? ` Le calcul s’arrête ici : le${k === 0 ? 's bras 2 et 3 ne sont' : ' bras 3 n’est'} pas calculé${k === 0 ? 's' : ''}.` : ''}`, 'bad');
        return;
      }
      h += row(V('θ', i + 1), `φ + arccos(${n(B.ratio, 3)}) = ${np(B.phi / DEG)}° + ${n(B.arccos / DEG)}° = <b>${n(wrap180(B.theta))}°</b>`);
      if (k === 0) h += note('On garde le « + » : c’est la solution où le coude est <b>vers l’extérieur</b>. L’autre racine, φ − arccos(c/R), mettrait le coude vers l’intérieur ; le Delta ne travaille jamais ainsi.');
    });
    if (S.brasErr) return h + dIdee();                                                              // refus au milieu des bras : tout a été dit sur le bras fautif
    if (S.etape === 'branche') h += note(R.err, 'bad');
    else if (R.err) h += note(R.err, 'bad');                                                        // butée d'un moteur, ou posture que le MGD refuse
    else h += row(V('q'), `(${V('θ', 1)} ; ${V('θ', 2)} ; ${V('θ', 3)}) = <b>${tup(S.q.map(wrap180))}</b>`);
    if (sup) {
      const V0 = R.fkSteps(S.q);                                                                    // vérification : le MGD de ces angles redonne la cible
      if (V0.P) { const e = Math.hypot(V0.P[0] - x, V0.P[1] - y, V0.P[2] - z); h += row('vérification', `MGD(${V('θ', 1)}, ${V('θ', 2)}, ${V('θ', 3)}) = ${tup(V0.P)} <span class="muted">: écart avec la cible ${e < 1e-6 ? '&lt; 10⁻⁶ mm' : fr(e, 3) + ' mm'}</span>`, e < 1e-6 ? '' : 'bad'); }
      if (!R.err) h += deltaVitesses(R, q);
    }
    return h + dIdee();
  };
  // 3R redondant : MGD à trois termes, MGI « on fixe φ, puis un 2R », et en mode approfondi la jacobienne 2 × 3, la pseudo-inverse, l'espace nul, le critère H
  EQ.r3 = function (R, c) {
    const { f, op, q } = c, { L1, L2, L3 } = R, phi = f.op[2], sym = symTheta, s2 = `${sym(1)}+${sym(2)}`, s3 = `${sym(1)}+${sym(2)}+${sym(3)}`;
    if (level === 'decouverte') {
      const base = !op ? plain(`Moteurs à <b>${fr(q[0], 0)}°</b>, <b>${fr(q[1], 0)}°</b> et <b>${fr(q[2], 0)}°</b><br>→ la pointe arrive en <b>x = ${fr(f.op[0], 0)} mm</b>, <b>y = ${fr(f.op[1], 0)} mm</b>.`)
        : R.err ? plain(`Tu veux la pointe en <b>x = ${fr(R.target[0], 0)}</b>, <b>y = ${fr(R.target[1], 0)} mm</b>.`) + note(R.err, 'bad')
        : plain(`Tu places la pointe en <b>x = ${fr(R.target[0], 0)}</b>, <b>y = ${fr(R.target[1], 0)} mm</b><br>→ le robot garde l’orientation du dernier segment (φ = ${fr(phi, 0)}°) et calcule <b>${fr(q[0], 0)}°</b>, <b>${fr(q[1], 0)}°</b>, <b>${fr(q[2], 0)}°</b>.`);
      return base + note('Trois moteurs, mais seulement deux nombres à régler pour la pointe (x et y) : il reste une liberté. Le robot peut bouger son bras sans bouger la pointe : c’est la <b>redondance</b>.');
    }
    const a = q[0] * DEG, b = (q[0] + q[1]) * DEG, p = phi * DEG;
    let h = row(V('x'), `${C1(`${V('L', 1)}·cos ${sym(1)}`)} + ${C2(`${V('L', 2)}·cos(${s2})`)} + ${V('L', 3)}·cos(${s3})`)
      + cont(`${C1(np(L1 * Math.cos(a)))} + ${C2(np(L2 * Math.cos(b)))} + ${np(L3 * Math.cos(p))} = <b>${n(f.op[0])} mm</b>`)
      + row(V('y'), `${C1(`${V('L', 1)}·sin ${sym(1)}`)} + ${C2(`${V('L', 2)}·sin(${s2})`)} + ${V('L', 3)}·sin(${s3})`)
      + cont(`${C1(np(L1 * Math.sin(a)))} + ${C2(np(L2 * Math.sin(b)))} + ${np(L3 * Math.sin(p))} = <b>${n(f.op[1])} mm</b>`)
      + row(V('φ'), `${s3} = <b>${n(phi)}°</b>`)
      + note('Deux équations (x, y) pour trois inconnues : le MGI a une infinité de solutions, une par valeur de φ (et deux coudes pour chacune).');
    if (op && !R.err) h += row(V('W'), `(${V('x')} − ${V('L', 3)}·cos φ ; ${V('y')} − ${V('L', 3)}·sin φ) = (${n(f.op[0] - L3 * Math.cos(p))} ; ${n(f.op[1] - L3 * Math.sin(p))})`)
      + note('On fixe φ. Le poignet W est alors à atteindre par un 2R (L₁, L₂) : Al-Kashi donne θ₂, puis θ₁, et θ₃ = φ − θ₁ − θ₂.');
    if (level === 'sup') {
      const J = jacXY(R, q), s = sv2(J), Jp = dlsInv(J, 0), nv = nullVec(J), L = limitsInfo(R, q);
      h += row(V('J'), mat(J.map(r => r.map(x => n(x, 0))))) + note(`En mm/rad. Valeurs singulières σ₁ = ${fr(s[0], 0)}, σ₂ = ${fr(s[1], 0)} : la pointe avance mal dans la direction associée à σ₂ quand elle est petite.`);
      if (Jp) h += row(`${V('J')}<sup>+</sup>`, `${V('J')}ᵀ(${V('J')}${V('J')}ᵀ)⁻¹ = ${mat(Jp.map(r => [n(r[0] * 1000, 2), n(r[1] * 1000, 2)]))}`) + note('En mrad/mm. La pseudo-inverse donne, parmi toutes les vitesses de moteur qui produisent la vitesse voulue de la pointe, la plus petite.');
      if (nv) h += row(V('n'), `${mat(nv.map(x => [n(x, 2)]))} , ${V('J')}·${V('n')} = 0`) + note('Base de l’espace nul : tourner les moteurs dans les proportions de n ne bouge pas la pointe. q̇ = J⁺·Ẋ + (I − J⁺J)·q̇₀ ajoute une tâche secondaire q̇₀ sans gêner la première.');
      h += row(V('H'), `moyenne des ((θ<sub>i</sub> − milieu)/demi-course)² = <b>${n(L.H, 2)}</b>`) + note(`Marge la plus faible : ${fr(L.marge, 0)}° (${R.joints[L.axe].label}). « Éloigner des butées » fait descendre H le long du mouvement interne.`);
    }
    return h;
  };
  EQ.r2 = (R, c) => planarEq(R, c, true);
  EQ.scara = (R, c) => planarEq(R, c, false);
  return function (R) {
    const eq = EQ[R.id];
    if (!eq) return plain('Pas de calcul détaillé pour ce robot.');       // jamais le calcul d’un autre robot
    const op = R.mode === 'op';
    return eq(R, { f: fkSafe(R, R.q), op, q: R.q, nsol: op && !R.err ? validCfgs(R, R.target).length : 0 });
  };
})();

// ---------- Vues 2D : plan des angles du 2R, courbes ----------
function prep(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, w: r.width, h: r.height };
}
function ctext(ctx, t, x, y, color, align = 'left', size = 11) { ctx.font = `600 ${size}px Inter, system-ui, sans-serif`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function cmark(ctx, x, y, t, colr, bg) { ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fillStyle = colr; ctx.fill(); ctext(ctx, t, x, y + 0.5, bg, 'center', 11); }
function cMap(w, h) {
  const side = Math.max(40, Math.min(w - 48, h - 42)), ox = 38 + (w - 48 - side) / 2, oy = 8 + (h - 42 - side) / 2;
  return { side, ox, oy, to: (a, b) => [ox + (a + 180) / 360 * side, oy + (180 - b) / 360 * side], from: (px, py) => [(px - ox) / side * 360 - 180, 180 - (py - oy) / side * 360] };
}
function drawC() {
  const R = cur, la = qpLab(R, 0), lb = qpLab(R, 1), side = R.cfgDefs[0].label.toLowerCase(), { ctx, w, h } = prep($('cvC')); if (w < 40 || h < 40) return; const m = cMap(w, h);
  const C = { ink: tok('--ink'), muted: tok('--mute'), line: tok('--line2'), soft: tok('--line-soft'), q: tok('--q'), qs: tok('--qzone'), x: tok('--x'), bad: tok('--bad'), panel: tok('--card') };
  ctx.clearRect(0, 0, w, h);
  const [L, T0] = m.to(-180, 180), S = m.side, [a0, b0] = m.to(R.joints[0].min, R.joints[1].max), [a1, b1] = m.to(R.joints[0].max, R.joints[1].min);
  ctx.fillStyle = C.qs; ctx.fillRect(a0, b0, a1 - a0, b1 - b0);
  ctx.save(); ctx.beginPath(); ctx.rect(L, T0, S, S); ctx.rect(a0, b0, a1 - a0, b1 - b0); ctx.clip('evenodd');
  ctx.strokeStyle = C.line; ctx.lineWidth = 1; for (let k = -S; k < S; k += 7) { ctx.beginPath(); ctx.moveTo(L + k, T0 + S); ctx.lineTo(L + k + S, T0); ctx.stroke(); }
  ctx.restore();
  for (let v = -180; v <= 180; v += 45) {
    ctx.strokeStyle = v === 0 ? C.line : C.soft; ctx.lineWidth = 1;
    let [p, q] = m.to(v, -180), [r, s2] = m.to(v, 180); ctx.beginPath(); ctx.moveTo(p, q); ctx.lineTo(r, s2); ctx.stroke();
    [p, q] = m.to(-180, v); [r, s2] = m.to(180, v); ctx.beginPath(); ctx.moveTo(p, q); ctx.lineTo(r, s2); ctx.stroke();
    if (v % 90 === 0) { ctext(ctx, String(v), m.to(v, -180)[0], T0 + S + 10, C.muted, 'center', 10); ctext(ctx, String(v), L - 5, m.to(-180, v)[1], C.muted, 'right', 10); }
  }
  ctx.strokeStyle = C.line; ctx.strokeRect(L, T0, S, S);
  ctext(ctx, la + ' (°)', L + S / 2, T0 + S + 26, C.ink, 'center', 11.5);
  ctx.save(); ctx.translate(10, T0 + S / 2); ctx.rotate(-Math.PI / 2); ctext(ctx, lb + ' (°)', 0, 0, C.ink, 'center', 11.5); ctx.restore();
  ctext(ctx, `${side} droit · ${lb} > 0`, L + 7, m.to(0, 166)[1], C.muted, 'left', 10); ctext(ctx, `${side} gauche · ${lb} < 0`, L + 7, m.to(0, -166)[1], C.muted, 'left', 10);
  { const [sx0, sy0] = m.to(-180, 0), [sx1] = m.to(180, 0); ctx.setLineDash([6, 4]); ctx.strokeStyle = C.bad; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy0); ctx.stroke(); ctx.setLineDash([]); ctext(ctx, `singularité ${lb} = 0`, L + 7, sy0 - 9, C.bad, 'left', 10); }
  for (const t of R.traces) { const k = Math.floor(t.progress); ctx.strokeStyle = t.kind === 'J' ? C.q : C.x; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.beginPath(); t.qs.slice(0, k + 1).forEach((q, i) => { const [px, py] = m.to(q[0], q[1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.stroke(); }
  R.poses.forEach(P => cmark(ctx, ...m.to(P.q[0], P.q[1]), P.name, C.ink, C.panel));
  if (R.ghostQ) { const [px, py] = m.to(R.ghostQ[0], R.ghostQ[1]); ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = C.q; ctx.stroke(); ctext(ctx, 'autre posture', px + 11, py, C.muted, 'left', 10); }
  const [cx, cy] = m.to(R.q[0], R.q[1]);
  ctx.setLineDash([2, 4]); ctx.strokeStyle = C.q; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, T0 + S); ctx.moveTo(cx, cy); ctx.lineTo(L, cy); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fillStyle = C.q; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.panel; ctx.stroke();
  const right = cx < L + S - 110; ctext(ctx, `(${fr(R.q[0], 0)}° ; ${fr(R.q[1], 0)}°)`, cx + (right ? 14 : -14), cy - 15, C.q, right ? 'left' : 'right', 11.5);
}
const SER = ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6'];
const chartVars = R => ({ qi: R.joints.map((J, i) => J.unit === '°' ? i : -1).filter(i => i >= 0), xi: R.chartX });
function niceStep(range) { const r = range / 4, p = Math.pow(10, Math.floor(Math.log10(r))), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
function drawChart(cv, series, x0, x1, xlab, unit, opt = {}) {          // opt : { lo, hi } échelle fixe, refs : lignes de référence (pointillés rouges)
  const { ctx, w, h } = prep(cv); if (w < 60 || h < 60) return;
  const C = { muted: tok('--mute'), line: tok('--line2'), soft: tok('--line-soft') };
  ctx.clearRect(0, 0, w, h);
  const L = 36, Rr = 58, T0 = 8, B = 30, pw = w - L - Rr, ph = h - T0 - B;
  let lo = Infinity, hi = -Infinity; series.forEach(s2 => s2.pts.forEach(p => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }));
  if (!isFinite(lo)) { lo = -10; hi = 10; } if (hi - lo < 10) { const mid = (hi + lo) / 2; lo = mid - 5; hi = mid + 5; }
  if (opt.lo !== undefined) { lo = opt.lo; hi = opt.hi; }
  const st = niceStep(hi - lo); if (opt.lo === undefined) { lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st; }
  const X = v => L + (v - x0) / (x1 - x0) * pw, Y = v => T0 + (hi - v) / (hi - lo) * ph;
  ctx.lineWidth = 1;
  for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + 1e-9; v += st) { ctx.strokeStyle = Math.abs(v) < 1e-9 ? C.line : C.soft; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke(); ctext(ctx, fr(v, 0), L - 5, Y(v), C.muted, 'right', 10); }
  const xs = niceStep(x1 - x0), xd = xs < 0.1 ? 2 : xs < 1 ? 1 : 0; for (let v = Math.ceil(x0 / xs - 1e-9) * xs; v <= x1 + 1e-9; v += xs) ctext(ctx, fr(v, xd), X(v), h - 20, C.muted, 'center', 10);
  ctext(ctx, xlab, L + pw / 2, h - 6, C.muted, 'center', 10); ctext(ctx, unit, L + 5, T0 + 8, C.muted, 'left', 10);
  ctx.strokeStyle = C.line; ctx.strokeRect(L, T0, pw, ph);
  (opt.refs || []).forEach(v => { if (v < lo || v > hi) return; ctx.strokeStyle = tok('--bad'); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(L + pw, Y(v)); ctx.stroke(); ctx.setLineDash([]); });
  const ends = [];
  ctx.save(); ctx.beginPath(); ctx.rect(L, T0 - 2, pw + 2, ph + 4); ctx.clip();
  for (const s2 of series) {
    if (s2.pts.length < 2) continue;
    ctx.strokeStyle = s2.color; ctx.lineWidth = 2.2; ctx.setLineDash(s2.dash || []); ctx.lineJoin = 'round';
    ctx.beginPath(); s2.pts.forEach((p, i) => i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1]))); ctx.stroke();
    if (s2.label) { const lp = s2.pts[s2.pts.length - 1]; ends.push({ y: Y(lp[1]), x: X(lp[0]), t: s2.label, c: s2.color }); }
  }
  ctx.restore(); ctx.setLineDash([]);
  ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  ends.forEach(e => { ctx.beginPath(); ctx.arc(e.x, Math.min(Math.max(e.y, T0), T0 + ph), 2.5, 0, Math.PI * 2); ctx.fillStyle = e.c; ctx.fill(); ctext(ctx, e.t, L + pw + 6, e.y, e.c, 'left', 10.5); });
}
// Courbes. En direct : les 10 dernières secondes (angles, position, vitesses des moteurs). Trajectoires : en fonction du temps réel de la loi horaire,
// avec les vitesses et les accélérations de chaque moteur en % de son maximum (pointillés rouges : 100 %). Le profil « vitesse constante » a une
// accélération infinie aux deux bouts : elle sort de l'échelle.
function drawCharts() {
  if (!$('chQ')) return;
  const R = cur, { qi, xi } = chartVars(R), all = R.joints.map((J, i) => i), live = chartMode === 'live', short = l => l.replace('θ', 'θ'), pc = { lo: -150, hi: 150, refs: [100, -100] };
  $('fig-qdd').hidden = live;
  if (live) {
    const now = performance.now(), rec = R.rec, last = rec[rec.length - 1];
    drawChart($('chQ'), qi.map((i, k) => ({ color: tok(SER[k]), pts: rec.map(r => [(r.t - now) / 1000, r.q[i]]), label: last ? `${short(R.joints[i].label)} ${fr(last.q[i], 0)}°` : '' })), -10, 0, 'temps (s)', '°');
    drawChart($('chX'), xi.map((i, k) => ({ color: tok(SER[k]), pts: rec.map(r => [(r.t - now) / 1000, r.x[i]]), label: last ? `${R.ops[i].label} ${fr(last.x[i], 0)}` : '' })), -10, 0, 'temps (s)', 'mm');
    drawChart($('chQd'), all.map((i, k) => ({ color: tok(SER[k]), pts: rec.filter(r => r.qd).map(r => [(r.t - now) / 1000, clamp(r.qd[i] / R.vmax[i] * 100, -150, 150)]), label: short(R.joints[i].label) })), -10, 0, 'temps (s)', '%', pc);
  } else {
    const sq = [], sx = [], sv = [], sa = []; let tMax = 0;
    for (const t of R.traces) {
      const L = t.law, dash = t.kind === 'L' ? [6, 4] : t.kind === 'C' ? [2, 3] : t.kind === 'P' ? [9, 3, 2, 3] : [], until = playing && playing.trace === t ? t.tNow : Infinity, S = L.samples.filter(s => s.t <= until + 1e-9), tag = t.kind === 'C' ? 'cycle' : t.kind === 'P' ? 'prog.' : t.kind;
      tMax = Math.max(tMax, L.T);
      qi.forEach((i, k) => sq.push({ color: tok(SER[k]), dash, pts: S.map(s => [s.t, s.q[i]]), label: `${R.joints[i].label} ${tag}` }));
      xi.forEach((i, k) => sx.push({ color: tok(SER[k]), dash, pts: S.map((s, j) => [s.t, L.xs[j][i]]), label: `${R.ops[i].label} ${tag}` }));
      all.forEach((i, k) => {
        sv.push({ color: tok(SER[k]), dash, pts: S.map(s => [s.t, s.qd[i] / R.vmax[i] * 100]), label: `${R.joints[i].label} ${tag}` });
        sa.push({ color: tok(SER[k]), dash, pts: S.map(s => [s.t, clamp(s.qdd[i] / R.amax[i] * 100, -1e4, 1e4)]), label: `${R.joints[i].label} ${tag}` });
      });
    }
    const x1 = tMax > 0 ? tMax : 1;
    drawChart($('chQ'), sq, 0, x1, 'temps (s)', '°'); drawChart($('chX'), sx, 0, x1, 'temps (s)', 'mm');
    drawChart($('chQd'), sv, 0, x1, 'temps (s)', '%', pc); drawChart($('chQdd'), sa, 0, x1, 'temps (s)', '%', { lo: -160, hi: 160, refs: [100, -100] });
  }
  const prof = { trap: 'Trapèze : accélération A, palier à V<sub>max</sub>, freinage. L’accélération passe d’un coup de 0 au maximum (à-coups).', tri: 'Triangle : accélération jusqu’à mi-parcours, puis freinage, sans palier.', quint: 'Degré 5 : accélération continue, nulle aux deux bouts ; plus doux, un peu plus long.', const: 'Vitesse constante : accélération infinie au départ et à l’arrivée (hors d’échelle) : un choc.' };
  const lastT = R.traces[R.traces.length - 1];
  const h = live ? 'Bouge le robot : les 10 dernières secondes défilent. Vitesses des moteurs en % de leur maximum (pointillés rouges : 100 %).'
    : lastT ? `<b>Trait plein = MoveJ, tirets = MoveL${R.traces.some(t => t.kind === 'C') ? ', pointillés = cycle' : ''}${R.traces.some(t => t.kind === 'P') ? ', tirets-points = programme' : ''}.</b> En abscisse, le temps réel. Vitesses et accélérations en % du maximum de chaque moteur : tous partent et arrivent ensemble. En MoveJ, la durée est fixée par le moteur qui atteint sa limite ; en MoveL, par l’outil, ou par l’endroit du chemin le plus dur pour un moteur (section « Loi de vitesse »). ${prof[lastT.law.prof]}`
    : 'Pose A, déplace le robot, pose B, puis lance MoveJ et MoveL : leurs courbes en fonction du temps se superposent ici. Le profil de vitesse se choisit au-dessus des boutons.';
  if ($('curves-note').innerHTML !== h) $('curves-note').innerHTML = h;
}
// ---------- Loi de vitesse (section repliable du pupitre) ----------
// Les réglages R.law (MoveJ : % du maximum des moteurs ; MoveL : vitesse et accélération de l'outil), le calcul rédigé comme une copie (D, Dlim, profil,
// t₁, t₂, t₃) et les courbes x(t), v(t), a(t) du mouvement A → B, recalculés à chaque réglage, avant même de lancer le mouvement.
// MoveJ : on trace l'axe qui impose la loi (les autres suivent la même loi, à l'échelle). MoveL : la distance parcourue par l'outil sur la droite AB.
let lawOpen = false, lawKind = 'L', LAWP = null, LAWC = null, ptab = 'pilot';
try { const s = localStorage.getItem('atelier2-ptab'); if (['pilot', 'vit', 'ana', 'rob'].includes(s)) ptab = s; } catch (e) {}
const LAWK = [['vJ', 'V<sub>max</sub>', 'Vitesse des moteurs en MoveJ', '%', 'q'], ['aJ', 'A', 'Accélération des moteurs en MoveJ', '%', 'q'],
  ['vL', 'V<sub>max</sub>', 'Vitesse de l’outil en MoveL', 'mm/s', 'x'], ['aL', 'A', 'Accélération de l’outil en MoveL', 'mm/s²', 'x']];
const lawRow = (R, [k, lab, name, unit, c]) => { const [lo, hi, st] = lawBound(R, k); return `<div class="row lrow" style="--c:var(--${c})"><label for="law-${k}" title="${name}">${lab}</label><input type="range" id="law-${k}" data-law="${k}" min="${lo}" max="${hi}" step="${st}" aria-label="${name} (${unit})"><span class="nb"><input type="number" class="num" id="law-${k}-o" data-law="${k}" min="${lo}" max="${hi}" step="1" aria-label="${name} : saisie au clavier"><u>${unit}</u></span></div>`; };
const gbar = id => `<span class="mg-c" id="${id}"><span class="mg-bar"><i></i><s hidden></s><em hidden></em></span><u></u></span>`;
const lawHTML = R => `<section class="lawsec" id="lawbox" aria-label="Loi de vitesse">
    <div class="law-top"><span>Réglage commun aux 5 robots, gardé au rechargement</span><button type="button" class="link" id="law-reset">Valeurs d’origine</button></div>
    <div class="prof"><span>Profil</span><div class="seg mini" role="group" aria-label="Profil de vitesse"><button type="button" data-prof="trap" title="Accélération, palier à Vmax, freinage">Trapèze</button><button type="button" data-prof="tri" title="Accélération puis freinage, sans palier">Triangle</button></div></div>
    <div class="prof"><span>Mouvement</span><div class="seg mini" role="group" aria-label="Mouvement dont la loi est tracée"><button type="button" data-lk="J">MoveJ</button><button type="button" data-lk="L">MoveL</button></div></div>
    <div class="prof lawsegs" id="law-segs" hidden><span>Segment</span><div class="seg mini" id="law-segb" role="group" aria-label="Segment dont la loi est tracée"></div></div>
    <section class="blk q lawblk"><h3>MoveJ <span>% du maximum de chaque moteur</span></h3>${LAWK.slice(0, 2).map(d => lawRow(R, d)).join('')}</section>
    <section class="blk x lawblk"><h3>MoveL <span>vitesse et accélération de l’outil</span></h3>${LAWK.slice(2).map(d => lawRow(R, d)).join('')}</section>
    <div class="lawdemo" id="law-demo" hidden><label for="law-D">Exemple : D =<input type="number" id="law-D" min="1" step="1" aria-label="Distance du mouvement d’exemple"><span id="law-Du">mm</span></label><small>Aucun point posé : pose A et B sous la scène pour tracer le vrai mouvement.</small></div>
    <div class="lawchs" id="law-ch" hidden>
      <div class="lawT" id="law-T" aria-live="polite"></div>
      <figure class="chart lawch"><figcaption id="law-c0"></figcaption><canvas id="lawX" aria-label="Position en fonction du temps"></canvas></figure>
      <figure class="chart lawch"><figcaption id="law-c1"></figcaption><canvas id="lawV" aria-label="Vitesse en fonction du temps"></canvas></figure>
      <figure class="chart lawch"><figcaption id="law-c2"></figcaption><canvas id="lawA" aria-label="Accélération en fonction du temps"></canvas></figure></div>
    <section class="mg" id="mg" hidden aria-label="Charge des moteurs"><div class="mg-h"><span>Moteurs</span><small id="mg-sub"></small></div>
      <div class="mg-row cols" aria-hidden="true"><span></span><span>Vitesse</span><span>Accélération</span></div>
      ${R.joints.map((J, k) => `<div class="mg-row" id="mg-${k}"><b>${sub(J.label)}</b>${gbar('mgv-' + k)}${gbar('mga-' + k)}</div>`).join('')}
      <div class="mg-row tool" id="mg-t" hidden><b>Outil</b>${gbar('mgv-t')}${gbar('mga-t')}</div>
      <p class="mg-say" id="mg-say" aria-live="polite"></p><p class="mg-key" id="mg-key"></p></section>
    <div class="lawcalc" id="law-calc"></div>
    <p class="foldnote">Les réglages valent pour MoveJ, MoveL, le programme et le cycle. <b>MoveJ</b> : chaque moteur est limité à ce pourcentage de sa vitesse et de son accélération maximales. L’axe le plus long à faire son trajet impose la loi ; les autres la suivent, à l’échelle, et tous arrivent ensemble. <b>MoveL</b> : l’outil va en ligne droite de A à B sans dépasser V<sub>max</sub> ni A. Si un moteur ne peut pas suivre, le contrôleur ralentit tout le mouvement, et le calcul le signale. <b>Trapèze</b> : si D &gt; D<sub>lim</sub> = V<sub>max</sub>²/A, l’outil atteint V<sub>max</sub> ; sinon le profil est triangulaire. Pointillés rouges : les valeurs réglées.</p></section>`;
function setLaw(k, v, el) {
  const R = cur, [lo, hi] = lawBound(R, k);
  if (!playing && Number.isFinite(v)) { LAWS[k] = clamp(Math.round(v), lo, hi); lawSave(); }
  if (el && el.type === 'number') el.value = R.law[k];
  refresh();
}
function syncLawUI(R) {
  if (!$('lawbox')) return;
  const busy = !!playing;
  LAWK.forEach(([k]) => {
    const el = $('law-' + k), nb = $('law-' + k + '-o'), v = R.law[k], [lo, hi, , d] = lawBound(R, k), pc = x => clamp((x - lo) / (hi - lo), 0, 1) * 100;
    if (+el.value !== v) el.value = v; el.disabled = nb.disabled = busy;
    el.style.setProperty('--lo', '0%'); el.style.setProperty('--hi', pc(v) + '%'); el.style.setProperty('--z', pc(d) + '%');      // repère : la valeur d'origine
    if (document.activeElement !== nb && nb.value !== String(v)) nb.value = v;
  });
  qa('[data-lk]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.lk === lawKind); b.disabled = busy; });
  { const np = R.poses.length, sb = $('law-segb'), s = segOf(R); $('law-segs').hidden = np < 3;               // trois points ou plus : choix du segment tracé (suit le robot pendant l'enchaînement)
    const h = np < 3 ? '' : R.poses.slice(1).map((p, i) => `<button type="button" data-seg="${i}" aria-pressed="${i === s}">${R.poses[i].name} → ${p.name}</button>`).join('');
    if (sb._h !== h) { sb._h = h; sb.innerHTML = h; } sb.querySelectorAll('button').forEach(b => { b.disabled = busy; }); }
  $('law-reset').disabled = busy || !LAWK.some(([k]) => Number.isFinite(LAWS[k]));
  const c = lawCalc(R), dot = $('pdot'); if (dot) dot.classList.toggle('on', !!c.L && !c.demo && lawGauge(R, c).say.cls === 'bad');
  if (lawOpen) drawLaw(R);
}
// Ce qui limite vraiment un mouvement. timeLaw règle l'avance sur l'endroit du chemin le plus dur pour chaque moteur, même s'il est au départ ou à l'arrivée, là où l'outil va lentement :
// en MoveL, le moteur que la loi nomme (L.lim) peut donc rester loin de sa limite. On relit les vrais pics.
const nomQ = (R, k) => `${NOMS_Q[R.id][k]} ${subU(R.joints[k].label)}`;
// Pics de chaque moteur, en part de son maximum, et ceux qui touchent leur limite (réglée, en MoveJ). S : échantillons de la loi ; cst : profil constant, à-coup infini aux deux bouts
function loiPics(R, S, J, cst) {
  const m = R.joints.length, n = S.length - 1, pv = Array(m).fill(0), pa = Array(m).fill(0), capV = J ? R.law.vJ / 100 : 1, capA = J ? R.law.aJ / 100 : 1;
  S.forEach((s, j) => { for (let k = 0; k < m; k++) { pv[k] = Math.max(pv[k], Math.abs(s.qd[k]) / R.vmax[k]); if (!cst || (j > 0 && j < n)) pa[k] = Math.max(pa[k], Math.abs(s.qdd[k]) / R.amax[k]); } });
  return { pv, pa, capV, capA, satV: pv.map(v => v >= capV * 0.985), satA: pa.map(v => v >= capA * 0.985) };
}
// La même phrase dans Courbes, dans le message de fin de mouvement et au pupitre. L : loi d'un mouvement (timeLaw) ou d'un enchaînement (cycleLaw : le morceau dont elle donne la limite) ; '' : rien ne limite
function loiPhrase(R, L, kind = L.kind) {
  const l = L.lim; if (!l) return '';
  const J = kind === 'J', D = L.starts, fin = i => i + 1 < D.length ? D[i + 1] : L.T, k = D ? kind === 'C' ? 1 : D.reduce((b, t, i) => fin(i) - t > fin(b) - D[b] ? i : b, 0) : 0;
  const P = loiPics(R, D ? L.samples.filter(s => s.t > D[k] + 1e-9 && s.t <= fin(k) + 1e-9) : L.samples, J), vit = l.kind === 'vitesse', mot = v => v ? 'de vitesse' : 'd’accélération';
  const sa = (i, v) => `sa limite ${mot(v)}${(v ? P.capV : P.capA) < 1 ? `, réglée à ${v ? R.law.vJ : R.law.aJ} %` : ''}`, qui = v => (v ? P.satV : P.satA).findIndex(Boolean), autre = qui(true) >= 0 ? [qui(true), true] : qui(false) >= 0 ? [qui(false), false] : null;
  if (l.tool) { const c = vit ? `${frInt(R.law.vL)} mm/s` : `${frInt(R.law.aL)} mm/s²`; return autre ? `L’outil et ${nomQ(R, autre[0])} fixent la durée : l’un atteint ${c}, l’autre ${sa(...autre)}` : `C’est l’outil, limité à ${c}, qui fixe la durée : aucun moteur n’est à sa limite`; }
  if ((vit ? P.satV : P.satA)[l.axe]) return `${nomQ(R, l.axe)} atteint ${sa(l.axe, vit)} : c’est ce moteur qui fixe la durée`;
  const dur = i => `le mouvement est réglé sur l’endroit du chemin le plus dur pour ${i === l.axe ? 'lui' : nomQ(R, l.axe)}`;
  if (autre) return `${nomQ(R, autre[0])} atteint ${sa(...autre)} : ${dur(autre[0])}`;
  const p = vit ? P.pv : P.pa, haut = p.indexOf(Math.max(...p));
  return `Aucun moteur n’est à sa limite (${nomQ(R, haut)} monte à ${Math.round(p[haut] * 100)} % de sa vitesse maximale) : ${dur(haut)}`.replace('sa vitesse', vit ? 'sa vitesse' : 'son accélération');
}
// Jauges des moteurs : la part du maximum de chaque moteur que demande le mouvement A → B (le pic), puis, pendant le mouvement, la valeur du moment.
// MoveJ : l'axe directeur touche sa limite réglée (pointillé rouge) par construction, ce n'est pas une alerte. MoveL : un moteur à 100 % freine tout le mouvement.
function lawGauge(R, c) {
  if (c.gauge) return c.gauge;
  const L = c.L, S = L.samples, J = lawKind === 'J', cst = L.prof === 'const', qn = L.prof === 'quint', T = L.T;
  const { pv, pa, capV, capA, satV } = loiPics(R, S, J, cst);
  if (cst) pv.forEach((v, k) => { if (v > 1e-4) pa[k] = Infinity; });
  const tool = J ? null : [L.D * (qn ? 1.875 / T : cst ? 1 / T : L.tv), cst ? Infinity : L.D * (qn ? 5.7735 / (T * T) : L.tacc)];
  const satA = pa.map(v => v >= capA * 0.985), dit = loiPhrase(R, L);
  const top = pv.reduce((b, v, k) => v > pv[b] ? k : b, 0), lead = J ? (L.lim && L.lim.axe !== undefined ? L.lim.axe : top) : -1;
  let say;
  if (cst) say = { cls: 'bad', html: 'Profil constant : la vitesse saute d’un coup au départ et à l’arrivée, l’accélération demandée aux moteurs est <b>infinie</b> (∞). Choisis Trapèze ou Triangle.' };
  else if (J) say = { cls: '', html: `${dit}. Les autres axes suivent la même loi, à l’échelle : leurs barres restent plus courtes.` };
  else {      // MoveL : rouge si un moteur touche sa limite, vert si l'outil suit sa consigne, neutre entre les deux
    const sat = satV.some(Boolean) || satA.some(Boolean), diff = [tool[0] < R.law.vL * 0.995 && L.lim.kind === 'vitesse' ? `va à ${lawU(tool[0], 'mm/s')} au lieu de ${lawU(R.law.vL, 'mm/s')}` : '', tool[1] < R.law.aL * 0.995 ? `accélère à ${lawU(tool[1], 'mm/s²')} au lieu de ${lawU(R.law.aL, 'mm/s²')}` : ''].filter(Boolean).join(' et ');
    say = { cls: sat ? 'bad' : L.lim.tool ? 'ok' : '', html: `${sat ? '⚠ ' : L.lim.tool ? '✓ ' : ''}${dit}.${diff ? ` L’outil ${diff}.` : ''}` };
  }
  return c.gauge = { pv, pa, capV, capA, satV, satA, tool, lead, say };
}
function drawGauge(R, c, tc) {
  const g = lawGauge(R, c), L = c.L, S = L.samples, n = S.length - 1, live = tc !== null, J = lawKind === 'J', cst = L.prof === 'const';
  const s = live ? S[clamp(Math.round(tc / L.T * n), 0, n)] : null, inside = live && tc > 0 && tc < L.T;
  const pc = v => !Number.isFinite(v) || v > 50 ? '∞' : Math.round(v * 100) + ' %', w = v => (Math.min(Number.isFinite(v) ? v : 1, 1) * 100).toFixed(1) + '%';
  const put = (id, now, peak, cap, sat) => {
    const el = $(id); if (!el) return; const bar = el.firstElementChild, t = pc(now);
    bar.style.setProperty('--f', w(now)); bar.style.setProperty('--p', w(peak)); bar.style.setProperty('--cap', (cap * 100).toFixed(1) + '%');
    bar.children[1].hidden = cap > 0.999; bar.children[2].hidden = !live; el.classList.toggle('sat', sat);
    if (el.lastElementChild.textContent !== t) el.lastElementChild.textContent = t;
  };
  R.joints.forEach((_, k) => {
    const sv = !J && g.satV[k], sa = (!J || cst) && g.satA[k];
    put('mgv-' + k, live ? Math.abs(s.qd[k]) / R.vmax[k] : g.pv[k], g.pv[k], g.capV, sv);
    put('mga-' + k, live ? Math.abs(s.qdd[k]) / R.amax[k] : g.pa[k], g.pa[k], g.capA, sa);
    const row = $('mg-' + k); row.classList.toggle('sat', sv || sa); row.classList.toggle('lead', k === g.lead);
  });
  $('mg-t').hidden = J;
  if (!J) {
    const f = sLaw(L.prof, L.T, L.tv, L.tacc), nv = !live ? g.tool[0] : cst ? (inside ? L.D / L.T : 0) : Math.abs(L.D * f(tc)[1]), na = !live ? g.tool[1] : cst ? (inside ? 0 : Infinity) : Math.abs(L.D * f(tc)[2]);
    put('mgv-t', nv / R.law.vL, g.tool[0] / R.law.vL, 1, false); put('mga-t', na / R.law.aL, g.tool[1] / R.law.aL, 1, cst);
  }
  const sb = live ? 'en direct · trait noir : le pic' : `pic du mouvement ${c.na} → ${c.nb}`, sy = $('mg-say'), ky = $('mg-key');
  if ($('mg-sub').textContent !== sb) $('mg-sub').textContent = sb;
  if (sy.dataset.k !== c.key) { sy.dataset.k = c.key; sy.className = 'mg-say ' + g.say.cls; sy.innerHTML = g.say.html; }
  const kt = J ? `En % du maximum de chaque moteur. Pointillé rouge : la limite réglée (${R.law.vJ} % en vitesse, ${R.law.aJ} % en accélération).` : 'Moteurs : en % de leur maximum ; à 100 %, un moteur ne peut pas suivre et freine l’outil. Outil : en % de la consigne MoveL.';
  if (ky.textContent !== kt) ky.textContent = kt;
}
const lawNum = (v, d) => { const s = fr(v, d); return s.includes(',') ? s.replace(/,?0+$/, '') : s; };
const lawV = v => Math.abs(v) >= 1000 ? frInt(v) : lawNum(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
const lawT = t => lawNum(t, t < 1 ? 3 : 2);
const lawU = (v, u) => lawV(v) + (u === '°' ? '°' : ' ' + u);
// Le chemin A → B (en cache : il ne dépend pas des réglages), puis sa loi horaire avec les réglages et le profil du moment
function lawCalc(R) {
  if (!R.A || !R.B) return lawDemo(R);
  const k = lawKind, pk = [R.id, k, R.A.q, R.B.q, R.A.op, R.B.op, R.getParams ? JSON.stringify(R.getParams()) : ''].join('|');
  if (!LAWP || LAWP.key !== pk) { const p = k === 'J' ? planJ(R, R.A, R.B) : planL(R, R.A, R.B); LAWP = { key: pk, qs: p.qs, fail: p.fail }; }
  const na = R.A.name, nb = R.B.name, key = [pk, na, nb, profile, R.law.vJ, R.law.aJ, R.law.vL, R.law.aL].join('|'), P = LAWP;
  if (LAWC && LAWC.key === key) return LAWC;
  let c;
  if (P.fail || P.qs.length < 2) c = { bad: true, msg: `<b>${k === 'J' ? 'MoveJ' : 'MoveL'} impossible de ${na} à ${nb}.</b> ${P.fail ? P.fail.msg : ''}` };
  else {
    const L = timeLaw(R, P.qs, profile, k), q0 = P.qs[0], q1 = P.qs[P.qs.length - 1];
    if (!(L.T > 0)) c = { msg: `${na} et ${nb} sont confondus : il n’y a rien à parcourir.` };
    else if (k === 'L' && !(L.D > 0.5)) c = { msg: `De ${na} à ${nb}, l’outil tourne sur place sans se déplacer : pas de distance à parcourir en ligne droite. Regarde la loi du MoveJ.` };
    else if (k === 'L') c = { L, D: L.D, x0: 0, sg: 1, u: 'mm', set: [R.law.vL, R.law.aL] };
    else { const ax = L.lim.axe, d = q1[ax] - q0[ax]; c = { L, ax, D: Math.abs(d), x0: q0[ax], sg: d < 0 ? -1 : 1, u: R.joints[ax].unit, set: [R.vmax[ax] * R.law.vJ / 100, R.amax[ax] * R.law.aJ / 100] }; }
  }
  c.key = key; c.na = na; c.nb = nb; c.html = lawText(R, c);
  return LAWC = c;
}
// Sans A ni B : un mouvement d'exemple de longueur D (mm en MoveL, unité de l'axe 1 en MoveJ), pour voir tout de suite l'effet de V et A sur les courbes
const lawDemoD = k => k === 'J' ? clamp(Number.isFinite(LAWS.dJ) ? LAWS.dJ : 90, 1, 360) : clamp(Number.isFinite(LAWS.dL) ? LAWS.dL : 400, 1, 5000);
function lawDemo(R) {
  const k = lawKind, J = k === 'J', D = lawDemoD(k), key = ['demo', R.id, k, D, profile, R.law.vJ, R.law.aJ, R.law.vL, R.law.aL].join('|');
  if (LAWC && LAWC.key === key) return LAWC;
  const V = J ? R.vmax[0] * R.law.vJ / 100 : R.law.vL, A = J ? R.amax[0] * R.law.aJ / 100 : R.law.aL, sd = V / D, sdd = A / D, lim = J ? { axe: 0 } : { tool: true };
  let T = profile === 'quint' ? Math.max(1.875 / sd, Math.sqrt(5.7735 / sdd)) : profile === 'const' ? 1 / sd : 1 / sd + sd / sdd, tv = sd, tacc = sdd;
  if (profile === 'trap' && sd * sd / sdd >= 1) { tv = Math.sqrt(sdd); T = 2 / tv; }
  if (profile === 'tri') { tv = Math.min(sd, Math.sqrt(sdd)); T = 2 / tv; tacc = tv * tv; }
  const c = { demo: true, L: { T, prof: profile, kind: k, D: J ? 0 : D, sd, sdd, tv, tacc, lim, limV: lim, limA: lim }, D, x0: 0, sg: 1, u: J ? R.joints[0].unit : 'mm', ax: J ? 0 : undefined, set: [V, A], key };
  c.html = lawText(R, c);
  return LAWC = c;
}
const subU = s => s.replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
// Le calcul, dans l'ordre de la copie : réglages, distance, Dlim et profil, puis les instants. Avec les valeurs vraiment utilisées (un moteur peut les réduire).
function lawText(R, c) {
  if (c.msg) return `<p class="${c.bad ? 'bad' : 'hint'}">${c.msg}</p>`;
  const { L, D, u } = c, J = lawKind === 'J', vu = u + '/s', au = u + '/s²', [Vs, As] = c.set, Vb = D * L.sd, Ab = D * L.sdd, nm = J ? sub(R.joints[c.ax].label) : '', o = [];
  const who = l => l && !l.tool ? sub(R.joints[l.axe].label) : 'l’outil', lv = Vb < Vs * 0.995, la = Ab < As * 0.995, P = L.samples && loiPics(R, L.samples, J);
  const cause = (l, v) => P && l && !l.tool && !(v ? P.satV : P.satA)[l.axe] ? `, à cause de l’endroit du chemin le plus dur pour ${nomQ(R, l.axe)}` : ` : ${who(l)} ne peut pas ${v ? 'aller plus vite' : 'accélérer plus'}`;      // le moteur ne touche sa limite que si ses vrais pics le disent
  if (J && !c.demo) o.push(`Axe directeur : <b>${nm}</b>, le plus long à faire son trajet. Les autres axes suivent la même loi, à l’échelle : tous arrivent ensemble.`);
  o.push(`Réglé : V<sub>max</sub> = ${J ? `${R.law.vJ} % × ${lawV(R.vmax[c.ax])} = ` : ''}<b>${lawU(Vs, vu)}</b> · A = ${J ? `${R.law.aJ} % × ${lawV(R.amax[c.ax])} = ` : ''}<b>${lawU(As, au)}</b>`);
  if (lv || la) o.push(`<span class="warn">⚠ ${[lv ? `V<sub>max</sub> ramenée à <b>${lawU(Vb, vu)}</b>${cause(L.limV, true)}` : '', la ? `A ramenée à <b>${lawU(Ab, au)}</b>${cause(L.limA, false)}` : ''].filter(Boolean).join(' ; ')}${J ? ' (synchronisation des axes)' : ''}. Le calcul utilise ces valeurs.</span>`);
  o.push(c.demo ? `D = <b>${lawU(D, u)}</b>, la distance d’exemple${J ? ` sur ${nm}` : ''}` : J ? `D = |${nm}(${c.nb}) − ${nm}(${c.na})| = |${lawU(c.x0 + c.sg * D, u)} − ${lawU(c.x0, u)}| = <b>${lawU(D, u)}</b>` : `D = ${c.na}${c.nb} = <b>${lawU(D, u)}</b>, la longueur du segment`);
  if (L.prof === 'trap') {
    const Dl = Vb * Vb / Ab;
    o.push(`D<sub>lim</sub> = V<sub>max</sub>² / A = ${lawV(Vb)}² / ${lawV(Ab)} = <b>${lawU(Dl, u)}</b>`);
    if (L.sd * L.sd / L.sdd < 1) {
      const t1 = Vb / Ab, t2 = t1 + (D - Dl) / Vb;
      o.push(`<span class="vd">D &gt; D<sub>lim</sub> : V<sub>max</sub> est atteinte, profil trapézoïdal.</span>`, `t₁ = V<sub>max</sub> / A = <b>${lawT(t1)} s</b>`, `t₂ = t₁ + (D − D<sub>lim</sub>) / V<sub>max</sub> = <b>${lawT(t2)} s</b>`, `t₃ = t₂ + t₁ = <b>${lawT(t2 + t1)} s</b>`);
    } else {
      const t1 = Math.sqrt(D / Ab);
      o.push(`<span class="vd">D ${D < Dl * 0.999 ? '&lt;' : '='} D<sub>lim</sub> : V<sub>max</sub> n’est pas atteinte, profil triangulaire.</span>`, `t₁ = t₂ = √(D / A) = <b>${lawT(t1)} s</b> · t₃ = 2·t₁ = <b>${lawT(2 * t1)} s</b>`, `V<sub>atteinte</sub> = A·t₁ = <b>${lawU(Ab * t1, vu)}</b>`);
    }
  } else if (L.prof === 'tri') {
    const Dl = Vb * Vb / Ab;
    o.push(`D<sub>lim</sub> = V<sub>max</sub>² / A = ${lawV(Vb)}² / ${lawV(Ab)} = <b>${lawU(Dl, u)}</b>`, '<span class="vd">Profil triangulaire : on accélère jusqu’à mi-parcours, puis on freine, sans palier.</span>');
    if (D <= Dl * 1.001) { const t1 = Math.sqrt(D / Ab); o.push(`D ≤ D<sub>lim</sub> : A est gardée, le pic reste sous V<sub>max</sub>.`, `t₁ = t₂ = √(D / A) = <b>${lawT(t1)} s</b> · t₃ = 2·t₁ = <b>${lawT(2 * t1)} s</b>`, `V<sub>pic</sub> = A·t₁ = <b>${lawU(Ab * t1, vu)}</b>`); }
    else { const t1 = D / Vb; o.push(`<span class="warn">D &gt; D<sub>lim</sub> : sans palier, il faut accélérer moins fort pour ne pas dépasser V<sub>max</sub> : A′ = V<sub>max</sub>² / D = <b>${lawU(Vb * Vb / D, au)}</b>.</span>`, `t₁ = t₂ = D / V<sub>max</sub> = <b>${lawT(t1)} s</b> · t₃ = 2·t₁ = <b>${lawT(2 * t1)} s</b>`, `Un trapèze ferait le même trajet en <b>${lawT(Vb / Ab + D / Vb)} s</b>.`); }
  } else if (L.prof === 'quint') {
    o.push('Degré 5 : s = 10τ³ − 15τ⁴ + 6τ⁵ avec τ = t / T, une seule courbe, sans phases.', `Pic de vitesse 1,875·D / T ≤ V<sub>max</sub> : T ≥ <b>${lawT(1.875 * D / Vb)} s</b>`, `Pic d’accélération 5,77·D / T² ≤ A : T ≥ <b>${lawT(Math.sqrt(5.7735 * D / Ab))} s</b>`, `<span class="vd">T = <b>${lawT(L.T)} s</b>, la plus grande des deux.</span>`);
  } else o.push(`<span class="vd">T = D / V<sub>max</sub> = <b>${lawT(L.T)} s</b></span>`, 'La vitesse saute de 0 à V<sub>max</sub> au départ et retombe d’un coup à l’arrivée : accélération infinie, un choc pour la mécanique.');
  return o.map(s => `<p>${s}</p>`).join('');
}
function drawLaw(R) {
  const c = lawCalc(R), box = $('law-calc'), cv = $('lawX');
  if (box.dataset.k !== c.key) { box.dataset.k = c.key; box.innerHTML = c.html; }
  $('law-ch').hidden = !c.L; $('mg').hidden = !c.L || !!c.demo; $('law-demo').hidden = !c.demo;
  if (c.demo) { const di = $('law-D'), dv = String(Math.round(c.D)); if (document.activeElement !== di && di.value !== dv) di.value = dv; if ($('law-Du').textContent !== c.u) $('law-Du').textContent = c.u; }
  if (!c.L) return;
  const { L, D, x0, sg, u } = c, T = L.T, J = lawKind === 'J', [Vs, As] = c.set, f = sLaw(L.prof, T, L.tv, L.tacc), trap = L.prof === 'trap' || L.prof === 'tri', cst = L.prof === 'const', qn = L.prof === 'quint';
  const pl = playing && playing.R === R && !playing.prog && playing.trace.kind === lawKind ? playing.trace : null, tc = pl && !c.demo ? clamp(pl.tNow - (pl.via && pl.law.starts ? pl.law.starts[segOf(R)] || 0 : 0), 0, T) : null;
  if (!c.demo) drawGauge(R, c, tc);
  lawTime(R, c);
  const dk = [c.key, tc === null ? '' : tc.toFixed(4), cv.clientWidth, document.documentElement.dataset.theme || ''].join('|');
  if (cv._lawk === dk) return; cv._lawk = dk;
  const ta = trap ? L.tv / L.tacc : 0, vu = u + '/s', au = u + '/s²', nm = J ? sub(R.joints[c.ax].label) : 'x', xl = J ? subU(R.joints[c.ax].label) : 'x', deg = u === '°' ? '°' : '';
  const X = t => x0 + sg * D * f(t)[0], V = t => cst ? (t <= 0 || t >= T ? 0 : sg * D / T) : sg * D * f(t)[1], A = t => cst ? 0 : sg * D * f(t)[2];
  const ts = []; for (let i = 0; i <= 200; i++) ts.push(T * i / 200); if (trap) ts.push(ta, T - ta); ts.sort((a, b) => a - b);
  const vpk = D * (qn ? 1.875 / T : cst ? 1 / T : L.tv), apk = qn ? 5.7735 * D / (T * T) : D * L.tacc, a1 = sg * apk;
  const vr = Math.max(vpk, Math.min(Vs, vpk * 2.2)) * 1.2, ar = Math.max(cst ? As : apk, Math.min(As, apk * 2.2)) * 1.38, xa = x0, xb = x0 + sg * D;
  const flat = trap && T - 2 * ta > T * 1e-6, marks = trap ? (flat ? [[T, 't₃'], [ta, 't₁'], [T - ta, 't₂']] : [[T, 't₃'], [ta, 't₁ = t₂']]) : [[T, 'T']], base = { T, marks, cur: tc };
  const same = (a, b) => Math.abs(a - b) <= Math.abs(b) * 0.005, nA = J ? `${xl}(${c.na || 'A'})` : 'X_' + (c.na || 'A'), nB = J ? `${xl}(${c.nb || 'B'})` : 'X_' + (c.nb || 'B'), uu = u === '°' ? '°' : u;
  $('law-c0').innerHTML = `<span>Position ${nm}(t)</span>${tc === null ? '' : ` <small>${nm} = ${lawU(X(tc), u)}</small>`}`;
  $('law-c1').innerHTML = `<span>Vitesse v(t)</span>${tc === null ? '' : ` <small>v = ${lawU(V(tc), vu)}</small>`}`;
  $('law-c2').innerHTML = `<span>Accélération a(t)</span>${tc === null ? '' : ` <small>a = ${lawU(A(tc), au)}</small>`}`;
  const xt = [[xa, `${nA} = ${lawV(xa)}${deg}`], [xb, `${nB} = ${lawV(xb)}${deg}`]];
  if (trap) xt.push([X(ta), `${J ? `${xl}(t₁)` : 'x₁'} = ${lawV(X(ta))}${deg}`]);
  if (flat) xt.push([X(T - ta), `${J ? `${xl}(t₂)` : 'x₂'} = ${lawV(X(T - ta))}${deg}`]);
  lawChart(cv, { ...base, col: tok('--c2'), ytitle: `${xl} (${uu})`, pts: ts.map(t => [t, X(t)]), lo: Math.min(xa, xb) - D * 0.08, hi: Math.max(xa, xb) + D * 0.08, at: X, refs: [], ticks: xt });
  const vlab = same(vpk, Vs) ? 'Vmax' : trap && !flat ? 'V(t₁)' : qn ? 'V pic' : 'V';
  lawChart($('lawV'), { ...base, col: tok('--c1'), ytitle: `v (${uu}·s⁻¹)`, pts: cst ? [[0, 0], [0, sg * vpk], [T, sg * vpk], [T, 0]] : ts.map(t => [t, V(t)]), lo: sg > 0 ? -vr * 0.12 : -vr, hi: sg > 0 ? vr : vr * 0.12, at: V,
    ticks: [[sg * vpk, `${vlab} = ${lawV(sg * vpk)}`]], refs: same(vpk, Vs) ? [] : [[sg * Vs, `Vmax réglée = ${lawV(sg * Vs)}`]] });
  const an = qn ? 'a pic' : 'A';
  lawChart($('lawA'), { ...base, col: tok('--x'), ytitle: `a (${uu}·s⁻²)`, pts: trap ? [[0, 0], [0, a1], [ta, a1], [ta, 0], [T - ta, 0], [T - ta, -a1], [T, -a1], [T, 0]] : qn ? ts.map(t => [t, A(t)]) : [[0, 0], [T, 0]], lo: -ar, hi: ar, at: A,
    ticks: cst ? [] : [[apk, `+${an} = ${lawV(apk)}`], [-apk, `−${an} = ${lawV(-apk)}`]], refs: cst || same(apk, As) ? [] : [[As, `A réglée = ${lawV(As)}`], [-As, `−A réglée = ${lawV(-As)}`]], spikes: cst ? [[0, sg], [T, -sg]] : null });
}
// Durée du mouvement, en gros au-dessus des courbes. L'écart avec le réglage précédent, pour le même mouvement, montre tout de suite l'effet de V et A.
let LAWT = null;
function lawTime(R, c) {
  const box = $('law-T'); if (!box) return;
  const L = c.L, T = L.T, base = c.demo ? ['demo', R.id, lawKind, c.D].join('|') : LAWP && LAWP.key;
  if (!LAWT || LAWT.base !== base) LAWT = { base, key: c.key, T, d: null };
  else if (LAWT.key !== c.key) { if (Math.abs(T - LAWT.T) > 5e-4) LAWT.d = T - LAWT.T; LAWT.key = c.key; LAWT.T = T; }
  const trap = L.prof === 'trap' || L.prof === 'tri', ta = trap ? L.tv / L.tacc : 0, flat = trap && T - 2 * ta > T * 1e-6;
  const ph = trap ? (flat ? `t₁ = ${lawT(ta)} s · t₂ = ${lawT(T - ta)} s · t₃ = ${lawT(T)} s` : `t₁ = t₂ = ${lawT(ta)} s · t₃ = ${lawT(T)} s · profil triangulaire`) : L.prof === 'quint' ? 'Degré 5 : une seule courbe, sans phases' : 'Vitesse constante : départ et arrivée brutaux';
  const d = LAWT.d, dh = d === null ? '' : `<em class="${d < 0 ? 'good' : 'bad'}" title="Par rapport au réglage précédent, pour le même mouvement">${d < 0 ? '−' : '+'}${lawT(Math.abs(d))} s</em>`;
  const h = `<span class="lt-l">Durée du ${lawKind === 'J' ? 'MoveJ' : 'MoveL'}${c.demo ? ' d’exemple' : ` ${c.na} → ${c.nb}`}</span><b>T = ${lawT(T)} s</b>${dh}<small>${ph}</small>`;
  if (box._h !== h) { box._h = h; box.innerHTML = h; }
}
// Une courbe de la loi, dessinée comme sur la copie : axes avec leur unité, pointillés gris aux valeurs remarquables (X_A, x₁, x₂, X_B, Vmax, ±A)
// et aux instants t₁, t₂, t₃ ; pointillés rouges : la valeur réglée quand le mouvement ne l'atteint pas ; curseur pendant le mouvement.
function lawChart(cv, o) {
  const { ctx, w, h } = prep(cv); if (w < 80 || h < 60) return;
  const C = { muted: tok('--mute'), line: tok('--line2'), bad: tok('--bad'), ink: tok('--ink'), card: tok('--card') }, F = '600 10.5px Inter, system-ui, sans-serif';
  ctx.clearRect(0, 0, w, h); ctx.font = F;
  const tk = o.ticks.filter(([v]) => v >= o.lo && v <= o.hi), lw = Math.max(0, ...tk.map(([, s]) => ctx.measureText(s).width));
  const L = clamp(Math.ceil(lw) + 12, 34, Math.round(w * 0.45)), T0 = 20, ph = h - T0 - 32, pw = w - L - 14, x1 = o.T * 1.04, X = t => L + t / x1 * pw, Y = v => T0 + (o.hi - v) / (o.hi - o.lo) * ph;
  const seg = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }, y0 = o.lo < 0 && o.hi > 0 ? Y(0) : T0 + ph;
  ctx.lineWidth = 1; ctx.strokeStyle = C.line; ctx.setLineDash([3, 3]);
  tk.forEach(([v]) => { if (Math.abs(Y(v) - y0) > 0.5) seg(L, Y(v), L + pw, Y(v)); });
  o.marks.forEach(([t]) => seg(X(t), T0 - 6, X(t), T0 + ph));
  ctx.setLineDash([]); ctx.strokeStyle = C.muted; ctx.lineWidth = 1.2;
  seg(L, T0 - 12, L, T0 + ph + 3); seg(L - 3, y0, L + pw + 8, y0);
  ctext(ctx, o.ytitle, L + 5, T0 - 12, C.muted, 'left', 10.5); ctext(ctx, 't (s)', w - 4, h - 7, C.muted, 'right', 10.5);
  const lab = tk.map(([v, s]) => ({ y: Y(v), s })).sort((a, b) => a.y - b.y);                 // libellés des valeurs : écartés s'ils se chevauchent, le pointillé reste à sa place
  for (let i = 1; i < lab.length; i++) lab[i].y = Math.max(lab[i].y, lab[i - 1].y + 12);
  for (let i = lab.length - 1; i >= 0; i--) lab[i].y = Math.min(lab[i].y, i < lab.length - 1 ? lab[i + 1].y - 12 : T0 + ph + 4);
  lab.forEach(l => ctext(ctx, l.s, L - 6, l.y, C.ink, 'right', 10.5));
  const xs = []; ctx.font = F;
  o.marks.forEach(([t, nm]) => { for (const s of [`${nm}=${lawT(t)}`, nm]) { ctx.font = F; const hw = ctx.measureText(s).width / 2 + 3, cx = clamp(X(t), L + hw, w - hw); if (xs.some(([a, b]) => cx + hw > a && cx - hw < b)) continue; xs.push([cx - hw, cx + hw]); ctext(ctx, s, cx, T0 + ph + 13, C.ink, 'center', 10.5); break; } });
  o.refs.forEach(([v, s]) => {
    const inside = v >= o.lo && v <= o.hi, py = inside ? Y(v) : v > o.hi ? T0 : T0 + ph;
    if (inside) { ctx.strokeStyle = C.bad; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); seg(L, py, L + pw, py); ctx.setLineDash([]); }
    ctext(ctx, inside ? s : s + (v > o.hi ? ' ↑' : ' ↓'), L + pw - 2, inside ? py + (v >= 0 ? -7 : 8) : py + (v > o.hi ? 7 : -7), C.bad, 'right', 10);
  });
  ctx.save(); ctx.beginPath(); ctx.rect(L, T0 - 2, pw + 2, ph + 4); ctx.clip();
  ctx.strokeStyle = o.col; ctx.lineWidth = 2.8; ctx.lineJoin = 'round'; ctx.beginPath(); o.pts.forEach(([t, v], i) => i ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v))); ctx.stroke();
  (o.spikes || []).forEach(([t, d]) => { const px = X(t) + (t > 0 ? 0 : 1.5), y1 = d > 0 ? T0 + 2 : T0 + ph - 2; seg(px, Y(0), px, y1); ctx.beginPath(); ctx.moveTo(px - 4, y1 + d * 6); ctx.lineTo(px, y1); ctx.lineTo(px + 4, y1 + d * 6); ctx.stroke(); });
  ctx.restore();
  (o.spikes || []).forEach(([t, d]) => ctext(ctx, '∞', X(t) + (t > 0 ? -8 : 9), d > 0 ? T0 + 10 : T0 + ph - 10, o.col, t > 0 ? 'right' : 'left', 12));
  if (o.cur !== null) { const px = X(o.cur), py = Y(clamp(o.at(o.cur), o.lo, o.hi)); ctx.strokeStyle = C.ink; ctx.lineWidth = 1; seg(px, T0, px, T0 + ph); ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fillStyle = o.col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.card; ctx.stroke(); }
}

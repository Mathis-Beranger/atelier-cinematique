// =====================================================================
// 4 quater. Programme (pupitre) et postes industriels (écran Programme : fiche du poste à gauche, programme à droite)
// =====================================================================
// Un programme par contexte : le travail libre ('libre') et chaque atelier ont le leur. R.prgVer change à chaque modification (liste et repères 3D à refaire).
let prgOpen = false, prgShow = false;      // prgOpen : lignes du programme dépliées ; prgShow : programme affiché sur la scène
const PRG_MAX = 80;
ROBOTS.forEach(R => Object.assign(R, { progs: {}, ptN: {}, tab: 'wk', wk: null, wkState: {}, wkRan: null, gripMsg: null, gripFx: null, prgMsg: null, prgCur: -1, prgBad: -1, prgVer: 0, prgHist: {}, prgWhy: [], dip: null, dipD: 0.32, cmdT: 9, vide: 0, broche: 0, arc: 0, arcT: 0, hitT: 0, gripW: 0 }));
R2.tool0 = R3.tool0 = 'pen'; SCARA.tool0 = R6.tool0 = 'grip'; DELTA.tool0 = null;
[R2, R3, R6, DELTA].forEach(R => { R.grip = 0; R.gripV = 0; });
const WK_DONE = memTravail('atelier2-wk', MEM_POSTES);
// Comment chaque poste a été réussi, par robot et par poste ('atelier2-wk-comment') : e, 1 avec le programme exemple joué tel quel, 0 autrement ; T, la durée du meilleur cycle (s) ;
// l, le programme de l'élève ({ k, nom, x : pose de l'outil }) ; m, 1 si le poste a été fini à la main, sans programme. Sans rien ici, un poste réussi reste « Réussi ».
const WK_COMMENT = memTravail('atelier2-wk-comment', MEM_COMMENT);
const wkComment = (R, id) => (WK_COMMENT[R.id] || {})[id] || null, wkFait = (R, id) => (WK_DONE[R.id] || []).includes(id), wkEx = (R, id) => wkFait(R, id) && !!(wkComment(R, id) || {}).e;
const pkey = R => R.wk ? R.wk.def.id : 'libre';
const progOf = R => { const k = pkey(R); return R.progs[k] || (R.progs[k] = prgLire(R, k)); };
// Programmes de l'élève, gardés au rechargement ('atelier2-prog') : par robot et par contexte, le nombre de points déjà nommés (n) et les lignes (l : action, posture et nom du point).
// Un programme est relu quand on ouvre son contexte ; la pose de chaque point est recalculée par le MGD, et une ligne abîmée est laissée de côté.
const PRG_MEM = memTravail('atelier2-prog', MEM_PROGS);
function prgLire(R, k) {
  const M = PRG_MEM[R.id] && PRG_MEM[R.id][k]; if (!M || !Array.isArray(M.l)) return [];
  const P = M.l.slice(0, PRG_MAX).map((L, i) => {
    if (!L || !/^[JLGO]$/.test(L.k)) return null; if (L.k === 'G' || L.k === 'O') return { k: L.k };
    const q = Array.isArray(L.q) && L.q.length === R.joints.length && L.q.every((v, j) => Number.isFinite(v) && v >= R.joints[j].min - 1e-6 && v <= R.joints[j].max + 1e-6) ? L.q.slice() : null, f = q && R.fk(q);
    return f && !f.err ? { k: L.k, p: { q, op: f.op.slice(), cfg: R.detectCfg(q), tip: f.tip.slice(), name: /^P\d{1,4}$/.test(L.nom) ? L.nom : 'P' + (i + 1) } } : null;
  }).filter(Boolean);
  R.ptN[k] = Math.max(M.n | 0, ...P.map(L => L.p ? +L.p.name.slice(1) : 0)); return P;
}
function prgSave(R) {
  const k = pkey(R), P = progOf(R), M = PRG_MEM[R.id] = PRG_MEM[R.id] || {};
  if (P.length) M[k] = { n: R.ptN[k] || 0, l: P.map(L => L.p ? { k: L.k, q: L.p.q, nom: L.p.name } : { k: L.k }) }; else delete M[k];
  memSave('atelier2-prog');
}
// « Annuler » : les vingt derniers états du programme, contexte par contexte. prgAvant se met juste avant chaque modification, prgSave juste après.
function prgAvant(R) { const k = pkey(R), H = R.prgHist[k] = R.prgHist[k] || []; H.push({ l: progOf(R).map(L => ({ ...L })), n: R.ptN[k] || 0 }); if (H.length > 20) H.shift(); }
function prgUndo(R) {
  const k = pkey(R), H = R.prgHist[k], h = H && H.pop(); if (!h || playing) { if (h) H.push(h); return false; }
  R.progs[k] = h.l; R.ptN[k] = h.n; R.prgVer++; R.prgBad = -1; R.prgMsg = { text: `Annulé : le programme a de nouveau ${h.l.length} ligne${h.l.length > 1 ? 's' : ''}.` };
  R.traces = R.traces.filter(t => t.kind !== 'P'); rebuildTraces(R); prgSave(R); refresh(); return true;
}
const prgPoint = (R, name) => { const f = fkOK(R, R.q); return f.err ? null : { q: R.q.slice(), op: f.op.slice(), cfg: R.detectCfg(R.q), tip: f.tip.slice(), name }; };
function prgAdd(R, k) {
  const P = progOf(R), key = pkey(R);
  if (P.length >= PRG_MAX) { R.prgMsg = { bad: true, text: `Programme plein (${PRG_MAX} lignes).` }; return; }
  if (k === 'J' || k === 'L') {
    const p = prgPoint(R, 'P' + ((R.ptN[key] || 0) + 1)); if (!p) { R.prgMsg = { bad: true, text: 'Posture impossible : pas de point enregistré.' }; return; }
    prgAvant(R); R.ptN[key] = (R.ptN[key] || 0) + 1; P.push({ k, p });
  } else { prgAvant(R); P.push({ k }); }
  R.prgMsg = null; R.prgBad = -1; R.prgVer++; prgSave(R);
}
// Coordonnées d'un point, telles que le pupitre les affiche
function prgCoords(R, p) {
  const o = p.op, u = R.ops.map((J, i) => `${J.label} ${J.unit === '°' ? frInt(o[i]) + '°' : frInt(o[i])}`);
  if (R.redundant) u.push(`φ ${frInt(o[2])}°`);
  return u.join(' · ');
}
// Le programme (panneau de droite de l'écran Programme) : exécuter, chronogramme, lignes, ajout d'une ligne. Mise en forme : 21_programme.css.
const PG_X = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l10 10M16 6L6 16"/></svg>';
const PG_PLI = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 8.5l5.5 5.5 5.5-5.5"/></svg>';
// Bouton de repli des lignes : un chevron fin, qui se retourne (21_programme.css), et un nom qui dit ce que fera le clic
function prgPli() { const b = $('prgtog'); if (!b) return; const t = prgOpen ? 'Replier les lignes du programme' : 'Déplier les lignes du programme'; b.innerHTML = PG_PLI; b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-expanded', prgOpen); }
// Orientation de l'outil du 6 axes : affichée Rx, Ry, Rz comme dans Placer l'outil (A = Rz, B = Ry, C = Rx ; mêmes valeurs, seul le texte change)
function pgRxyz(R, h) {
  if (R.id !== 'r6' || !h) return h;
  return h.replace(/\bA = ([^,°]*°), B = ([^,°]*°), C = ([^,°]*°)/g, 'Rx = $3, Ry = $2, Rz = $1').replace(/\bB = ([^,°]*°), C = ([^,°]*°)/g, 'Rx = $2, Ry = $1')
    .replace(/\bA = (?=[^°]*°)/g, 'Rz = ').replace(/\bB = (?=[^°]*°)/g, 'Ry = ').replace(/\bC = (?=[^°]*°)/g, 'Rx = ');
}
// Bouton principal : « Exécuter », et « Arrêter » pendant le cycle (syncPrgUI)
const PG_LIRE = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.6v10.8L12 7z" fill="currentColor"/></svg>Exécuter', PG_STOP = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><rect x="2" y="2" width="10" height="10" rx="1.6" fill="currentColor"/></svg>Arrêter';
// Arrêt d'urgence, à côté : le même que le bouton rouge de la scène, mais au clavier aussi. Un second appui réarme, comme « Réarmer » dans l'alerte
const PG_AU = '<button type="button" class="pg-au" id="prgau" aria-pressed="false" aria-label="Arrêt d’urgence" title="Arrêt d’urgence : tout s’arrête, et rien ne bouge plus avant de réarmer"><svg aria-hidden="true" width="26" height="24" viewBox="0 0 26 24"><path d="M3 11.6C3 6.4 7.4 3.4 13 3.4s10 3 10 8.2c0 .9-.6 1.4-1.4 1.4H4.4C3.6 13 3 12.5 3 11.6z" fill="var(--bad)"/><path d="M9.6 14.6h6.8v3H9.6zM4.6 18.6h16.8v2.2H4.6z" fill="currentColor"/></svg></button>';
// Action de l'outil, lisible seule : « Fermer la pince » (« Fermer » pouvait se lire « fermer le panneau »)
const pgActe = (t, a) => t === TOOLS.grip ? a + ' la pince' : a;
const drawerHTML = R => {
  const t = actsOf(R);
  return `<div class="tete"><div><h2>Programme</h2><p>${R.wk ? 'du poste' : 'sans poste'}</p></div><button type="button" class="ico petit" id="prgtog" aria-controls="prgbox" aria-expanded="${prgOpen}" aria-label="${prgOpen ? 'Replier' : 'Déplier'} les lignes du programme" title="${prgOpen ? 'Replier' : 'Déplier'} les lignes du programme">${PG_PLI}</button><button type="button" class="ico petit" id="prgx" aria-label="Fermer le programme" title="Fermer le programme">${PG_X}</button></div>
  <div class="pg-cmd"><button type="button" class="pg-lire" id="prgrun">${PG_LIRE}</button>${PG_AU}</div>
  <p class="pg-sum" id="prgsum"></p>
  <p class="pg-msg" id="prgmsg" aria-live="polite"></p>
  <div class="dw-body" id="prgbox">
    <div class="pg-chrono" id="chrono" aria-label="Chronogramme du dernier cycle"></div>
    <ol class="pg-lignes" id="prglist" aria-label="Lignes du programme"></ol>
    <div class="pg-plus${t === TOOLS.grip ? ' deux' : ''}" role="group" aria-label="Ajouter une ligne à la fin"><span>Ajouter</span><button type="button" class="pg-b q" data-add="J" title="Enregistre la pose actuelle comme un nouveau point, atteint par MoveJ">MoveJ</button><button type="button" class="pg-b x" data-add="L" title="Enregistre la pose actuelle comme un nouveau point, atteint par MoveL">MoveL</button>${t ? `<button type="button" class="pg-b" data-add="G" title="Ajoute l’action de l’outil : ${pgActe(t, t.on)}">${pgActe(t, t.on)}</button><button type="button" class="pg-b" data-add="O" title="Ajoute l’action de l’outil : ${pgActe(t, t.off)}">${pgActe(t, t.off)}</button>` : ''}</div>
    <div class="pg-pied"><button type="button" class="pg-b" id="pg-pad" aria-pressed="false" title="La télécommande : pour placer le robot avant d’enregistrer un point">Télécommande</button><button type="button" class="link" id="prgundo" data-prgundo="" title="Revenir au programme d’avant la dernière modification (Ctrl + Z)">Annuler</button><button type="button" class="link" id="prgclr">Tout effacer</button></div>
    <p class="foldnote">Place le robot (glisse le point orange, ou ouvre la télécommande), puis « MoveJ » ou « MoveL » : la pose actuelle devient un nouveau point, ajouté à la fin. Le robot les enchaîne dans l’ordre, en s’arrêtant à chacun. MoveJ pour les grands déplacements dans le vide, MoveL pour approcher et quitter une pièce en ligne droite. ⤳ place le robot sur un point, ↻ le remplace par la pose actuelle. Le profil de vitesse (Trapèze ou Triangle) se règle dans Plus › Pupitre complet › Vitesse, le même que pour la trajectoire A → B. Le chronogramme montre le dernier cycle : une case par ligne, large comme sa durée.</p>
  </div>`;
};
// Chronogramme du dernier cycle exécuté (calculé au lancement, oublié dès que le programme change) : une case par ligne, large comme sa durée
const chronoOf = R => R.prgChrono && R.prgChrono.key === pkey(R) + ':' + R.prgVer && R.prgChrono.T > 0 ? R.prgChrono : null;
function chronoHTML(R) {
  const C = chronoOf(R), P = progOf(R);
  if (!C) return P.length ? '<p class="pg-vide">Lance Exécuter : le chronogramme du cycle s’affiche ici.</p>' : '';      // programme vide : une seule phrase, dans la liste
  const cells = C.d.map((d, i) => {
    if (!(d > 0) && i !== C.bad) return '';
    const L = P[i], k = !L ? 'a' : L.k === 'J' ? 'q' : L.k === 'L' ? 'x' : 'a';
    return `<span class="${k}${i === R.prgCur ? ' cur' : ''}${i === C.bad ? ' bad' : ''}" style="flex:${Math.max(d, 1e-4).toFixed(4)} 1 0px" title="Ligne ${i + 1}${L ? ' · ' + lineText(R, L) : ''} · ${fr(d, 2)} s"></span>`;
  }).join('');
  return `<div class="pg-ch">${cells}</div><div class="pg-cht" aria-hidden="true"><span>0 s</span><span>${fr(C.T, 1)} s</span></div>`;
}
const toolHTML = R => { const t = actsOf(R); return t ? `<section class="grip"><b>${t.name}</b><span id="gripstate"></span><button type="button" class="btn" id="gripbtn" aria-pressed="false"></button></section><p class="gripmsg" id="gripmsg" aria-live="polite" hidden></p>` : ''; };
function syncPrgUI(R) {
  if (!$('prglist')) return;
  const P = progOf(R), busy = !!playing, key = [pkey(R), R.prgVer, R.prgCur, R.prgBad, busy].join('|');
  if (R.prgKey !== key || R.prgEl !== $('prglist')) {             // liste neuve (pupitre reconstruit) ou programme modifié
    R.prgKey = key; R.prgEl = $('prglist');
    // Liste redessinée : le clavier reste sur le même bouton de la même ligne (ligne supprimée : sur la suivante, qui a pris sa place)
    const fa = document.activeElement, fk = $('prglist').contains(fa) && ['pgo', 'pmod', 'pdel'].find(k => fa.dataset[k] !== undefined), fi = fk ? +fa.dataset[fk] : -1;
    $('prglist').innerHTML = P.length ? P.map((L, i) => {
      const mv = !!L.p, kc = L.k === 'J' ? 'q' : L.k === 'L' ? 'x' : 'a', nm = mv ? (L.k === 'J' ? 'MoveJ' : 'MoveL') : lineText(R, L);
      return `<li class="${kc}${i === R.prgCur ? ' cur' : ''}${i === R.prgBad ? ' bad' : ''}"${i === R.prgCur ? ' aria-current="step"' : ''}><span class="n">${i + 1}</span><span class="c"><b>${nm}</b>${mv ? ` ${L.p.name}<small>${prgCoords(R, L.p)}</small>` : ''}</span><span class="pw">${mv ? `<button type="button" data-pgo="${i}" title="Placer le robot sur ${L.p.name} (sans trajectoire)" aria-label="Aller à ${L.p.name}" ${busy ? 'disabled' : ''}>⤳</button><button type="button" data-pmod="${i}" title="Remplacer ${L.p.name} par la pose actuelle" aria-label="Remplacer ${L.p.name}" ${busy ? 'disabled' : ''}>↻</button>` : ''}<button type="button" data-pdel="${i}" title="Supprimer la ligne ${i + 1}" aria-label="Supprimer la ligne ${i + 1}" ${busy ? 'disabled' : ''}>×</button></span></li>`;
    }).join('') : '<li class="vide">Programme vide. Place le robot, puis ajoute un point : MoveJ ou MoveL.</li>';
    if (fk) { const l = $('prglist').children[Math.min(fi, P.length - 1)], b = P.length && l ? l.querySelector(`[data-${fk}]`) || l.querySelector('[data-pdel]') : document.querySelector('#drawer [data-add]'); if (b) b.focus({ preventScroll: true }); if (b && l) l.scrollIntoView({ block: 'nearest' }); }
    // la ligne en cours reste visible : la liste défile toute seule pendant l'exécution
    const ol = $('prglist'), c = ol.querySelector('li.cur'); if (c && busy && ol.clientHeight) { const y = c.offsetTop - ol.offsetTop; if (y < ol.scrollTop || y + c.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = y - (ol.clientHeight - c.offsetHeight) / 2; }
    $('chrono').innerHTML = chronoHTML(R);
  }
  qa('[data-add]').forEach(b => { b.disabled = busy; });
  const run = $('prgrun'), cycle = busy && playing.prog && playing.R === R; if (!!run._arret !== cycle) { run._arret = cycle; run.innerHTML = cycle ? PG_STOP : PG_LIRE; run.title = cycle ? 'Arrête le cycle, le robot reste où il est (Échap)' : ''; }
  $('prgau').setAttribute('aria-pressed', !!R.estop);
  run.disabled = busy && !cycle || !P.length; $('prgclr').disabled = busy || !P.length; $('prgundo').disabled = busy || !(R.prgHist[pkey(R)] || []).length;
  if (R.prgFoc) { $(R.prgFoc).focus({ preventScroll: true }); R.prgFoc = null; }      // « Tout effacer » vient de se griser : le clavier passe à « Annuler »
  const pd = $('pg-pad'); if (pd) pd.setAttribute('aria-pressed', document.body.classList.contains('padon'));
  const C = chronoOf(R), sum = P.length ? `${P.length} ligne${P.length > 1 ? 's' : ''}${C ? C.bad >= 0 ? ` · dernier essai arrêté ligne <b>${C.bad + 1}</b>` : ` · dernier cycle <b>${fr(C.T, 1)} s</b> en ${PROFILES[C.prof]}` : ''}` : '';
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
  const W = R.wk, tk = toolOf(R); if (W) W.par |= 4; if (!W || TRACE[tk]) return;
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
  else { const i = W.objs.findIndex(o => o.held); if (i >= 0) wkDrop(W.objs[i], restOf(W, W.objs, i, heldPose(R, W.objs[i], R.q))); }
}
// Fin de la course de la pince commandée au pupitre (appelée à chaque image, hors programme) : l'effet en attente s'applique
function gripFin(R) {
  const F = R.gripFx; if (!F || R.gripV !== R.grip || F.on !== !!R.grip) return;
  R.gripFx = null; gripEffect(R, F.on); refresh();
}
// Pièce lâchée : l'état passe tout de suite à son appui ; l'affichage (syncPieces) la fait rejoindre depuis là où elle était tenue
function wkDrop(o, rest) { Object.assign(o, rest, { held: false, rel: null }); }
// Le programme P est-il l'exemple du poste ? Mêmes lignes dans le même ordre, et chaque point à moins de PRG_PAREIL de celui de l'exemple : 2 mm pour la pointe, 2° (ou 2 mm) sur chaque axe.
// Un point repris à l'œil sur celui de l'exemple tombe dans cet écart (un pixel vaut environ 1,5 mm en vue de dessus), et le geste reste le même. Un programme écrit seul n'y tombe pas par hasard :
// chaque exemple a au moins un point de passage que la mission n'impose pas (dégagement, approche, point de contour du poteau), et il faudrait toutes ses lignes.
const PRG_PAREIL = 2;
function prgExemple(R, def, P) {
  if (!P.length) return false; let D; try { const q = (def.q0 || R.q0).slice(), S = Object.create(R, { q: { value: q, writable: true }, wk: { value: null, writable: true } }); S.wk = wkFresh(def); D = def.demo(S, S.wk); } catch (e) { return false; }      // l'exemple tel que « Programme exemple » le chargerait, sans toucher au robot
  const pres = (a, b) => dist(a.tip, b.tip) < PRG_PAREIL && a.q.every((v, i) => Math.abs(R.joints[i].R ? wrap180(v - b.q[i]) : v - b.q[i]) < PRG_PAREIL);
  return !D.err && D.lines.length === P.length && P.every((L, i) => L.k === D.lines[i].k && (!L.p || pres(L.p, D.lines[i].p)));
}
// Poste réussi (objectifs tous atteints) : ce qui l'a fait. W.par, depuis que les pièces ont été remises : 1, l'exemple a tourné ; 2, un autre programme ; 4, un geste à la main depuis le dernier programme.
// Tant que l'exemple a laissé ses pièces ou sa colle, la réussite reste la sienne. Réussi une fois sans lui, le poste ne redevient jamais « avec l'exemple » ; le meilleur temps est gardé.
function wkNote(R, W) {
  const id = W.def.id, a = wkComment(R, id), e = W.par & 1; if (e && wkFait(R, id) && !(a && a.e)) return;
  const n = { e }, main = W.par & 4 || !(W.par & 3); if (main) n.m = 1; else if (W.ran && W.ran.ok) n.T = +W.ran.T.toFixed(2);
  if (!e && W.par & 2) n.l = progOf(R).map(L => L.p ? { k: L.k, nom: L.p.name, x: L.p.op.map(v => +v.toFixed(1)) } : { k: L.k });
  if (a && a.e === e && (a.T <= (n.T || Infinity) || memPareil(a, n))) return;
  (WK_COMMENT[R.id] = WK_COMMENT[R.id] || {})[id] = n; memSave('atelier2-wk-comment');
}
function runProg(R) {
  if (R.estop) { R.prgMsg = { bad: true, text: '<b>Arrêt d’urgence enclenché</b> : choisis « Réarmer » dans l’alerte, ou appuie de nouveau sur le bouton rouge.' }; refresh(); return; }
  const P = progOf(R);
  if (!P.length) { R.prgMsg = { bad: true, text: 'Le programme est vide.' }; refresh(); return; }
  if (R.wk) R.wk.par = R.wk.par & 3 | (prgExemple(R, R.wk.def, P) ? 1 : 2);
  const c = compileProg(R, P), law = progLaw(R, c.steps, profile), qs = [R.q.slice()];
  const d = P.map(() => 0); for (let j = 1; j < law.samples.length; j++) { const sj = law.samples[j]; if (sj.li >= 0 && sj.li < d.length) d[sj.li] += sj.t - law.samples[j - 1].t; }
  R.prgChrono = { key: pkey(R) + ':' + R.prgVer, T: law.T, d, bad: c.fail ? c.fail.li : -1, prof: profile };
  c.steps.forEach(s => { if (s.qs) for (let j = 1; j < s.qs.length; j++) qs.push(s.qs[j]); });
  const others = autresProfils(p => progLaw(R, c.steps, p));
  R.prgBad = -1; R.prgWhy = []; R.prgAvis = c.avis; R.prgMsg = null; R.gripMsg = null; R.gripFx = null; R.hitStop = null;
  play(R, makeTrace(R, qs, 'P', 'Programme', law, others, c.fail ? { t: 1, msg: c.fail.msg, li: c.fail.li, hit: c.fail.hit, p: c.fail.p } : null));
  Object.assign(playing, { prog: true, ev: 0, si: -1, pince: null });      // si = −1 : une action en première ligne part à t = 0
  refresh();                                                   // le bouton dit « Arrêter » tout de suite, et garde le clavier
}
// « Arrêter » : arrêt simple. Le cycle se termine là où il en est, le robot garde sa posture et la main revient tout de suite : rien à réarmer (l'arrêt d'urgence, lui, bloque tout).
// Comme lui, il coupe ce qui coule, chauffe ou tourne ; la pince et la ventouse gardent leur pièce.
function prgStop(R) {
  if (!playing || playing.R !== R || !playing.prog) return;
  const i = Math.max(0, R.prgCur); prgPince(R, playing, Infinity); if (TRACE[toolOf(R)] || toolOf(R) === 'screw') R.grip = 0;
  playing = null; R.prgCur = -1; R.prgChrono = null; R.qv = null; cibleSuit(R); R.err = null;      // pas de chronogramme : ce cycle n'a pas eu lieu en entier
  R.prgMsg = { text: `<b>Programme arrêté</b> à la ligne ${i + 1}. Le robot reste où il est. Pour recommencer : ${R.wk ? 'Remettre à zéro, puis Exécuter' : 'Exécuter, il repart de la ligne 1'}.` };
  refresh();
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
  if (W && e.obj !== undefined) { const o = W.objs[e.obj]; if (e.rel) Object.assign(o, { held: true, rel: e.rel, holder: null }); else if (e.rest) wkDrop(o, e.rest); }
}
function prgDone(R, tr) {
  const L = tr.law, P = progOf(R), f = tr.fail, n = P.length;
  const time = `<b>${fr(L.T, 2)} s</b> en ${PROFILES[L.prof]}${L.tAct > 0.01 ? `, dont ${fr(L.tAct, 2)} s d’actions de l’outil` : ''}${tr.others.length ? ' (' + tr.others.map(([p, T]) => `${PROFILES[p]} : ${fr(T, 2)} s`).join(' · ') + ')' : ''}${tr.slow > 1.05 ? `, vu au ralenti ×${fr(tr.slow, 1)}` : ''}`;
  if (f && f.hit) R.hitStop = { msg: f.msg, p: f.p, q: R.q.slice() };   // arrêt juste avant le choc : le robot reste rouge tant qu'on ne le bouge pas
  if (f) { R.prgBad = f.li; R.prgMsg = { bad: true, text: `<b>Arrêt à la ligne ${f.li + 1}</b> (${lineText(R, P[f.li])}) : ${f.msg}` }; }
  else R.prgMsg = { text: `<b>Programme terminé</b> : ${n} ligne${n > 1 ? 's' : ''}, temps de cycle ${time}.` };
  if (!f && (R.prgAvis || []).length) R.prgMsg.text += R.prgAvis.map(w => `<br>⚠ ${w}`).join('');
  if (R.prgWhy.length) { R.prgMsg.bad = true; R.prgMsg.text += R.prgWhy.map(w => `<br>⚠ ${w}`).join(''); }
  if (R.wk) R.wkRan = R.wk.ran = { ok: !f && !R.prgWhy.length, T: L.T, prof: L.prof };
  R.prgCur = -1;
}

// ---------- Ateliers : ouvrir, fermer, remettre les pièces, programme exemple ----------
const wkFresh = def => ({ def, objs: def.objs.map(o => ({ ...o, held: false, rel: null })), bead: [], scr: [], scrT: [], ran: null, done: false, help: false, seenGoals: false, par: 0, note: null });
function wkLeave(R) {
  if (playing && playing.R === R) { if (playing.prog) prgStop(R); else { playing.t0 = -1e9; stepPlay(performance.now()); } }      // poste quitté en plein cycle : le programme s'arrête, il ne compte pas comme joué
  JOG.dir = null; NULLRUN = null; R.traces = []; R.A = R.B = null; R.msg = null; R.prgMsg = null; R.gripMsg = null; R.gripFx = null; R.prgCur = -1; R.prgBad = -1;
  if (T.ok) { rebuildTraces(R); clearInk(); }
}
function wkOpen(R, i) {
  const def = WORKS[R.id][i]; if (!def) return;
  wkLeave(R);
  let W = R.wkState[def.id]; const fresh = !W || W.neuf; if (!W) W = R.wkState[def.id] = wkFresh(def); W.neuf = false;      // neuf : remis à zéro pour un nouvel élève (eleveScene, 13_compte_rendu.js)
  R.wk = W; R.grip = W.objs.some(o => o.held) ? 1 : 0; R.gripV = R.grip; R.wkRan = W.ran;
  if (fresh) poserQ(R, def.q0 || R.q0);
  prgOpen = true; prgShow = true; R.prgVer++; wkScene(R); buildPanel(R); if (T.op) opEnter(); else goView(def.view || 'iso');
}
function wkClose(R) {
  if (!R.wk) return;
  wkLeave(R); R.wk = null; R.grip = 0; R.gripV = 0; R.wkRan = null; R.prgVer++;
  if (R === SCARA) resetPiece();
  wkScene(R); buildPanel(R);
}
function wkReset(R) {
  const W = R.wk; if (!W) return; wkLeave(R);
  W.objs = W.def.objs.map(o => ({ ...o, held: false, rel: null })); W.bead = []; W.scr = []; W.scrT = []; W.par = 0; R.hitStop = null; W.ran = null; R.wkRan = null; R.grip = 0; R.gripV = 0;
  poserQ(R, W.def.q0 || R.q0);
  beadReload(R);
}
function wkDemo(R) {
  const W = R.wk; if (!W) return;
  wkReset(R);
  const D = W.def.demo(R, W);
  if (D.err) { R.prgMsg = { bad: true, text: `Programme exemple incomplet : ${D.err}` }; return; }
  const avant = progOf(R).length; if (avant) prgAvant(R);
  R.progs[pkey(R)] = D.lines; R.ptN[pkey(R)] = D.lines.filter(L => L.p).length; R.prgVer++; prgOpen = true; prgSave(R);
  R.prgMsg = { text: `<b>Programme exemple chargé</b> : ${D.lines.length} lignes. Exécuter le lance. Ensuite : ↻ remplace un point, × enlève une ligne, un ajout va à la fin. La vitesse est dans Plus › Pupitre complet.${avant ? ' <button type="button" class="link" data-prgundo="">Reprendre mon programme</button>' : ''}` };
  buildPanel(R);
}
// « Essayer seul », après l'exemple : pièces remises, programme vidé (« Annuler » le rend), et la fiche redevient celle d'un poste à faire, avec son indice
function wkSeul(R) {
  const W = R.wk; if (!W || playing) return; const P = progOf(R).length; if (P) prgAvant(R); wkReset(R); W.done = W.help = false;
  R.progs[pkey(R)] = []; R.ptN[pkey(R)] = 0; R.prgVer++; prgOpen = prgShow = true; prgSave(R);
  R.prgMsg = { text: `<b>À toi.</b> Place le robot, puis ajoute un point : MoveJ ou MoveL. Bloqué ? L’indice est dans la fiche.${P ? ' <button type="button" class="link" data-prgundo="">Reprendre l’exemple</button>' : ''}` };
  buildPanel(R);
}
// Nombre d'ateliers réussis du robot, et la phrase du compteur
const wkCount = R => (WK_DONE[R.id] || []).filter(id => WORKS[R.id].some(d => d.id === id)).length, wkCountEx = R => WORKS[R.id].filter(d => wkEx(R, d.id)).length;
const wkCompte = R => { const n = wkCount(R), x = wkCountEx(R); return `${n} sur ${WORKS[R.id].length} réussis${x ? `, dont ${x} avec l’exemple` : ''}`; };
// La fiche de gauche de l'écran Programme : les trois postes du robot, ou le poste ouvert (mission, idée clé, objectifs). Mise en forme : 21_programme.css.
const PG_COCHE = '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 9.6l3.7 3.7 7.2-8"/></svg>';
function wkHTML(R, goals) {
  const W = R.wk, list = WORKS[R.id];
  if (!W) return `<div class="tete"><div><h2>Postes</h2><p>${R.name} · ${wkCompte(R)}</p></div></div>
    <div class="pg-postes">${list.map((d, i) => { const ok = wkFait(R, d.id), ex = wkEx(R, d.id); return `<button type="button" class="pg-poste${ok ? ex ? ' ok ex' : ' ok' : ''}" data-wk="${i}" aria-label="Poste ${i + 1} : ${d.title}${ok ? ex ? ', réussi avec l’exemple' : ', réussi' : ''}"><i aria-hidden="true">${ok ? PG_COCHE : i + 1}</i><span>${ex ? '<em class="pg-reussi ex">Réussi avec l’exemple</em>' : `<small>${d.sector}</small>`}<b>${d.title}</b><span>${d.short}</span></span></button>`; }).join('')}</div>
    <button type="button" class="pg-b pg-libre" id="wk-prg" title="Le programme de points, sans poste : MoveJ, MoveL, actions de l’outil, chronogramme">Programmer sans poste</button>`;
  const d = W.def, ex = W.done && wkEx(R, d.id);
  W.goalsH = wkGoalsHTML(W, goals);
  let h = `<div class="tete"><button type="button" class="ico petit" id="wk-back" aria-label="Tous les postes" title="Tous les postes"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11H4.5M10 5.5L4.5 11l5.5 5.5"/></svg></button><div class="pg-titre"><h2>${d.title}</h2><p>${d.sector}</p></div>${W.done && !ex ? '<span class="pg-reussi">Réussi</span>' : ''}</div>
    ${ex ? `<div class="pg-seul"><p><span class="pg-reussi ex">Réussi avec l’exemple</span>${(W.par & 3) === 3 ? 'Ses pièces sont encore en place : remets à zéro, puis exécute ton programme.' : 'Tu as vu la méthode. À toi, avec ton programme.'}</p><button type="button" class="pg-b fort" id="wk-seul" title="Remet les pièces en place et vide le programme. « Annuler » le rend">Essayer seul</button></div>` : ''}
    <div class="pg-bloc"><b>Ta mission</b>${d.task}</div>
    <details class="pg-vrai"><summary>Dans une vraie usine</summary><p>${d.real}</p><p class="pg-secu"><b>Sécurité.</b> Ici, la cellule reste ouverte pour que tu voies le robot. En vrai, elle est fermée : ouvrir la porte arrête le robot.</p></details>
    ${d.idea ? `<div class="pg-bloc pg-idee"><b>L’idée clé</b>${d.idea}<button type="button" class="pg-b" id="wk-see" title="Deux points du programme exemple, joués sur le robot"><svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14"><path d="M3 1.6v10.8L12 7z" fill="currentColor"/></svg>Voir l’idée sur le robot</button></div>` : ''}
    <div class="pg-obj" id="wk-goals">${W.goalsH}</div>
    <p class="pg-live" id="ms-live" aria-live="off"></p>`;
  if (W.done) h += `<div class="lc-appris"><strong>À retenir</strong>${d.learn}</div>`;
  if (W.help && (!W.done || ex)) h += `<p class="lc-indice"><b>Indice</b> ${pgRxyz(R, d.hint)}</p>`;
  return h + `<div class="pg-actions"><button type="button" class="pg-b${wkEx(R, d.id) ? '' : ' fort'}" id="wk-demo" title="Remet les pièces en place et charge un programme qui réussit le poste">Programme exemple</button><button type="button" class="pg-b" id="wk-reset" title="Remet les pièces et le robot à leur place de départ">Remettre à zéro</button>${W.help || W.done && !ex ? '' : '<button type="button" class="pg-b" id="wk-help">Indice</button>'}<button type="button" class="pg-b" id="wk-prgtog" aria-pressed="${prgShow}" title="Afficher ou cacher le programme du poste, à droite">Programme</button></div>`;
}
// Objectifs du poste : compteur, barre, liste, puis le dernier temps de cycle mesuré (programme exécuté)
function wkGoalsHTML(W, goals) {
  if (!goals.length) return '';
  const n = goals.filter(g => g.ok).length, r = W.ran;
  return `<div class="pg-obj-h"><b>Objectifs</b><span>${n} sur ${goals.length}</span></div><div class="pg-barre" aria-hidden="true"><i style="width:${n / goals.length * 100}%"></i></div><ul class="pg-buts">${goals.map(g => `<li class="${g.ok ? 'ok' : ''}"><i aria-hidden="true">${g.ok ? PG_COCHE : ''}</i><span>${g.t}</span>${g.ok ? '<span class="vh">, atteint</span>' : ''}</li>`).join('')}</ul>`
    + (r && Number.isFinite(r.T) ? `<div class="pg-cycle"><span>Dernier cycle</span><b>${fr(r.T, 1)} s</b><span class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'sans erreur' : 'avec erreurs : voir le programme'}</span></div>` : '');
}
function updateWorkshop(R) {
  const W = R.wk, now = performance.now();
  let goals = R.wkGoals || [];
  if (W && (!playing || now - (R.wkGt || 0) > 250)) { R.wkGt = now; goals = R.wkGoals = W.def.goals(R, W); }
  if (W && !playing) {      // un objectif de plus : dit aussi à qui ne voit pas la coche (pas à l'ouverture du poste, ni quand les pièces sont remises ; après un cycle, une fois pour toutes)
    const n = goals.filter(g => g.ok).length, d = W.dits, neufs = d && n > d.filter(Boolean).length ? goals.filter((g, i) => g.ok && !d[i]) : []; W.dits = goals.map(g => g.ok);
    if (neufs.length) annoncer(n === goals.length ? `Poste réussi${W.par & 1 ? ' avec l’exemple' : ''} : ${n > 1 ? n + ' objectifs sur ' + n : 'objectif atteint'}.` : `Objectif atteint : ${neufs.map(g => g.t).join(' ; ')}. ${n} sur ${goals.length}.`);
  }
  if (W && !playing && goals.length && goals.every(g => g.ok) && (!W.done || W.note !== W.ran)) {      // une première fois, puis après chaque nouveau cycle réussi : avec son programme, ou plus vite
    W.note = W.ran; wkNote(R, W);
    W.done = true; const l = WK_DONE[R.id] = WK_DONE[R.id] || []; if (!l.includes(W.def.id)) l.push(W.def.id);
    memSave('atelier2-wk');
  }
  const key = ['wk', R.id, W ? W.def.id : '-', W && W.done, W && W.help, W && (W.par & 3) === 3, wkCount(R), WORKS[R.id].map(d => +wkEx(R, d.id)).join('')].join('|');
  if (key !== msKey) { msKey = key; if (W) W.liveH = null;
    // Fiche redessinée : le clavier retrouve le même bouton ; un poste qu'on ouvre : la flèche de retour ; un poste qu'on quitte : sa carte dans la liste
    const m = $('mission'), a = m.contains(document.activeElement) ? document.activeElement : null, id = a && a.id, i = a && W ? -1 : WORKS[R.id].findIndex(d => d.id === UI.wkVu); m.innerHTML = wkHTML(R, goals); UI.wkVu = W ? W.def.id : null;
    if (a) { const f = id && $(id) || (W ? id === 'wk-help' && $('wk-prgtog') || id === 'wk-seul' && $('wk-help') || $('wk-back') : m.querySelector(`[data-wk="${Math.max(0, i)}"]`)); if (f) f.focus({ preventScroll: true }); } }
  else if (W) { const g = wkGoalsHTML(W, goals); if (W.goalsH !== g) { W.goalsH = g; $('wk-goals').innerHTML = g; } }
  const live = $('ms-live'); if (live && W) { const h = pgRxyz(R, W.def.live(R, W)); if (W.liveH !== h) { W.liveH = h; live.innerHTML = h; } }
}
$('mission').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const R = cur;
  if (playing && (b.dataset.wk !== undefined || /^wk-/.test(b.id))) return;
  if (b.dataset.wk !== undefined) { wkOpen(R, +b.dataset.wk); refresh(); return; }
  if (b.id === 'wk-back') { wkClose(R); refresh(); return; }
  if (b.id === 'wk-help') { R.wk.help = true; refresh(); return; }
  if (b.id === 'wk-reset') { wkReset(R); refresh(); return; }
  if (b.id === 'wk-seul') { wkSeul(R); refresh(); return; }
  if (b.id === 'wk-demo') { wkDemo(R); prgShow = true; refresh(); }
});

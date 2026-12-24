// =====================================================================
// 13 ter. Liens entre les leçons et les labos de physique
// =====================================================================
// Une leçon porte labo: '<clé>' (07_lecons.js). C'est la seule donnée : « Retiens » y mène au labo, et le labo retrouve sa leçon en cherchant ce champ.
// Le labo s'ouvre par inspOpen et physOpen, et se ferme par physClose, comme de partout ailleurs ; ctx.retour (phys.js) ramène à la leçon.
// Nom affiché dans la leçon : les labos sont lus plus tard qu'elle (labosLire, 09_donnees.js), d'où cette table ; un test la compare à leurs vrais noms.
const LABO_NOM = {
  servo: 'Servomoteur', codeur: 'Codeur', variateur: 'Variateur (MLI)', frein: 'Frein de maintien', asserv: 'Asservissement de l’axe',
  hd: 'Réducteur harmonique', rv: 'Réducteur RV (cycloïdal)', courroie: 'Courroie crantée', vis: 'Vis à billes cannelée', conique: 'Renvoi conique du poignet', croise: 'Roulement à rouleaux croisés',
  pince: 'Pince', ventouse: 'Ventouse et Venturi', couple: 'Capteur de couple, collision',
  dyn2r: 'Dynamique du bras 2R', ellipses: 'Ellipses de vitesse et de force', frottement: 'Frottement et défaut d’inversion', repet: 'Répétabilité et exactitude', derive: 'Dérive de la pseudo-inverse',
};
// Le lien vers le labo, sous « À retenir » (lcFicheHTML, 13_ecran_lecons.js) ; rien si la leçon n'en a pas
const lcLabo = m => LABO_NOM[m.labo] ? `<button type="button" class="lc-labo" data-labo="${m.labo}"><span>Voir la même idée en labo<b>${LABO_NOM[m.labo]}</b></span><i aria-hidden="true">→</i></button>` : '';
// Les leçons liées à un labo : [{ R, i, m }…], d'abord celles du robot affiché, puis dans l'ordre des robots
const laboLecons = cle => [cur, ...ROBOTS.filter(r => r !== cur)].flatMap(R => MISSIONS[R.id].map((m, i) => ({ R, i, m }))).filter(l => l.m.labo === cle);
// Ce que le labo doit savoir quand on l'ouvre depuis la leçon m : le bouton du haut y ramène. À la fermeture, la leçon revient telle qu'elle était
// (inspClose rend l'écran d'avant), clavier sur le lien
const laboCtx = m => Object.assign(inspPhysCtx(null), { lecon: m, retour: ['à la leçon', () => { inspClose(); const b = $('lc-fiche').querySelector('.lc-labo'); if (b) b.focus({ preventScroll: true }); }] });
function laboOuvre(cle) {
  const R = cur, m = MISSIONS[R.id][MS[R.id].i], go = () => physOpen(cle, laboCtx(m));
  if (INSP.on) go(); else inspOpen(R, go);
}
// D'un labo à une leçon, sur le bon robot. Leçon déjà ouverte : on la retrouve où elle en était
function leconOuvre(R, i) {
  if (INSP.on) inspClose();
  if (cur !== R) selectRobot(R.id);
  if (MS[R.id].i !== i) msGoto(R, i);
  ecranSet('lecons'); refresh();
  const F = $('lc-fiche'), f = F.querySelector('#lc-essai, #lc-suiv, .lc-opt:not(:disabled), .lc-champs input') || F.querySelector('button'); if (f) f.focus({ preventScroll: true });
}
// Dans le labo, à droite de « Ce qu'il faut voir » (physLec, physLecL : phys.js). Une seule leçon : le bouton l'ouvre. Plusieurs : il en montre la liste, le
// choix est à l'élève. Venu d'une leçon liée à ce labo (vient) : rien, le bouton du haut y ramène déjà.
function liensLabo(cle, vient) {
  const L = vient && vient.labo === cle ? [] : laboLecons(cle), B = $('physLec'), ou = l => `${l.R.name}, leçon ${l.i + 1}`;
  liensVoir(false); B.parentNode.hidden = !L.length; if (!L.length) return;
  if (L.length > 1) { B.setAttribute('aria-expanded', 'false'); B.setAttribute('aria-controls', 'physLecL'); B.title = ''; } else { B.removeAttribute('aria-expanded'); B.removeAttribute('aria-controls'); B.title = ou(L[0]) + ' : ' + lcTexte(L[0].m.t); }
  B.innerHTML = L.length > 1 ? `Les ${L.length} leçons qui en parlent <span aria-hidden="true">▾</span>` : 'La leçon qui en parle <span aria-hidden="true">→</span>';
  $('physLecL').innerHTML = L.map(l => `<button type="button" data-r="${l.R.id}" data-i="${l.i}">${l.m.t}<small>${ou(l)}</small></button>`).join('');
}
function liensVoir(ouvrir) {
  const B = $('physLec'), P = $('physLecL'); if (P.hidden === !ouvrir) return;
  P.hidden = !ouvrir; B.setAttribute('aria-expanded', ouvrir);
  if (ouvrir) { MENU_OUVERT = liensTouche; P.firstChild.focus({ preventScroll: true }); } else if (MENU_OUVERT === liensTouche) MENU_OUVERT = null;
}
// Clavier de cette liste (MENU_OUVERT, 13_menu_robot.js) : flèches, Échap la referme sans fermer le labo ; Entrée et Tab : ceux du navigateur
function liensTouche(e) {
  const C = [...$('physLecL').children], i = C.indexOf(document.activeElement); if (!PHYS.on) { MENU_OUVERT = null; return; }
  if (document.querySelector('dialog[open]')) return;
  const va = i < 0 ? -1 : rmVoisine(C, i, e.key);
  if (va >= 0) C[va].focus(); else if (e.key === 'Escape') { liensVoir(false); $('physLec').focus({ preventScroll: true }); } else return;
  e.preventDefault(); e.stopImmediatePropagation();
}
// Une fois, à la création de la page des labos (physDom)
function liensDom() {
  const B = $('physLec'), P = $('physLecL');
  B.addEventListener('click', () => { if (P.children.length > 1) liensVoir(P.hidden); else P.firstChild.click(); });
  P.addEventListener('click', e => { const b = e.target.closest('button'); if (b) leconOuvre(byId[b.dataset.r], +b.dataset.i); });
  document.addEventListener('pointerdown', e => { if (!P.hidden && !P.parentNode.contains(e.target)) liensVoir(false); }, true);
}
$('lc-fiche').addEventListener('click', e => { const b = e.target.closest('.lc-labo'); if (b) laboOuvre(b.dataset.labo); });
// Tests (?test) : noms, lien dans les deux sens, retour à la leçon là où elle en était
TESTS_ECRAN.push(add => {
  const cles = Object.keys(PHYS_LABS), faux = cles.filter(k => LABO_NOM[k] !== PHYS_LABS[k].nav), liees = ROBOTS.flatMap(R => MISSIONS[R.id].filter(m => m.labo !== undefined).map(m => [R.id + ' ' + m.id, m.labo])), perdues = liees.filter(l => !PHYS_LABS[l[1]]).map(l => l[0]);
  add('Liens : les noms des labos sont les bons, chaque leçon liée l’est à un vrai labo', !faux.length && !perdues.length && liees.length > 0, [...faux, ...perdues].join(', ') || liees.length + ' leçons liées');
  if (!T.ok) return;
  const r0 = cur.id, e0 = UI.ecran, on = INSP.on, v = $('voile'), charge = v && !v.classList.contains('fin'), plus = $('settings').open, M0 = {}, F0 = {}, echap = () => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  ROBOTS.forEach(R => { M0[R.id] = { ...MS[R.id] }; F0[R.id] = new Set(MSF[R.id]); });
  $('settings').open = false; if (charge) v.classList.add('fin');      // Échap est d'abord au menu « Plus » ; ?test joue sous l'écran de chargement, qui retient le clavier
  try {
    if (on) inspClose(); selectRobot('r2');
    const i = MISSIONS.r2.findIndex(m => m.labo), m = MISSIONS.r2[i]; ecranSet('lecons'); msGoto(cur, i); Object.assign(MS.r2, { pick: m.ask ? m.ask.ok : null, vu: true, done: true, entered: true, numOk: true }); refresh();
    const lien = $('lc-fiche').querySelector('.lc-labo'), hors = () => $('physLec').parentNode.hidden; lien.click(); const ouvert = PHYS.on && PHYS.lab.id === m.labo, mot = $('physX').textContent, cache = hors(); echap();
    add('Liens : une leçon ouvre son labo, le fermer ramène à la leçon où elle en était', lien.textContent.includes(PHYS_LABS[m.labo].nav) && ouvert && /à la leçon/.test(mot) && cache && !PHYS.on && !INSP.on && UI.ecran === 'lecons' && cur.id === 'r2' && MS.r2.i === i && MS.r2.done && /lc-labo/.test(document.activeElement.className), m.id + ' vers ' + m.labo + ' ; ' + mot);
    // Du labo à sa leçon, sur le bon robot : tout de suite s'il n'y en a qu'une, par une liste sinon
    const une = cles.find(k => laboLecons(k).length === 1 && laboLecons(k)[0].R !== cur), l = une && laboLecons(une)[0]; ecranSet('piloter'); inspOpen(cur); physOpen(une, inspPhysCtx(null)); const montre = !hors(); $('physLec').click();
    add('Liens : un labo ouvre la leçon qui en parle, sur le bon robot', !!l && montre && cur === l.R && MS[l.R.id].i === l.i && UI.ecran === 'lecons' && !INSP.on && !PHYS.on, l ? une + ' vers ' + l.R.id + ' ' + l.m.id : 'aucune leçon');
    selectRobot('r2'); const pl = cles.find(k => new Set(laboLecons(k).map(x => x.R)).size > 1);
    if (pl) { inspOpen(cur); physOpen(pl, inspPhysCtx(null)); const P = $('physLecL'), Q = laboLecons(pl), d = Q[Q.length - 1]; $('physLec').click(); const vue = !P.hidden && P.children.length === Q.length && document.activeElement === P.firstChild; echap(); const ferme = P.hidden && PHYS.on; $('physLec').click(); P.lastChild.click();
      add('Liens : un labo cité par plusieurs robots propose la liste de ses leçons ; Échap ne ferme qu’elle', vue && ferme && cur === d.R && MS[d.R.id].i === d.i && UI.ecran === 'lecons' && !INSP.on, pl + ' : ' + Q.map(x => x.R.id + ' ' + x.m.id).join(', ')); selectRobot('r2'); }
    const seul = cles.find(k => !laboLecons(k).length); if (seul) { inspOpen(cur); physOpen(seul, inspPhysCtx(null)); add('Liens : pas de lien dans un labo sans leçon', hors(), seul); }
  } finally {
    if (INSP.on) inspClose(); ROBOTS.forEach(R => { Object.assign(MS[R.id], M0[R.id]); MSF[R.id] = F0[R.id]; }); msSave();
    if (cur.id !== r0) selectRobot(r0); ecranSet(e0); refresh(); if (on) inspOpen(cur); $('settings').open = plus; if (charge) v.classList.remove('fin');
  }
});

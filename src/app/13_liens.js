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
// La leçon liée à un labo : { R, i, m }. D'abord celles du robot affiché, puis dans l'ordre des robots ; null si aucune
function laboLecon(cle) {
  for (const R of [cur, ...ROBOTS.filter(r => r !== cur)]) { const i = MISSIONS[R.id].findIndex(m => m.labo === cle); if (i >= 0) return { R, i, m: MISSIONS[R.id][i] }; }
  return null;
}
// De la leçon ouverte à son labo ; à la fermeture du labo, la leçon revient telle qu'elle était (inspClose rend l'écran d'avant), clavier sur le lien
function laboOuvre(cle) {
  const R = cur, lecon = MISSIONS[R.id][MS[R.id].i], retour = ['à la leçon', () => { inspClose(); const b = $('lc-fiche').querySelector('.lc-labo'); if (b) b.focus({ preventScroll: true }); }];
  const go = () => physOpen(cle, Object.assign(inspPhysCtx(null), { retour, lecon }));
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
    const i = MISSIONS.r2.findIndex(m => m.labo), m = MISSIONS.r2[i]; ecranSet('lecons'); msGoto(cur, i); Object.assign(MS.r2, { pick: 0, vu: true, done: true, entered: true, numOk: true }); refresh();
    const lien = $('lc-fiche').querySelector('.lc-labo'); lien.click(); const ouvert = PHYS.on && PHYS.lab.id === m.labo, mot = $('physX').textContent, cache = $('physLec').hidden; echap();
    add('Liens : une leçon ouvre son labo, le fermer ramène à la leçon où elle en était', lien.textContent.includes(PHYS_LABS[m.labo].nav) && ouvert && /à la leçon/.test(mot) && cache && !PHYS.on && !INSP.on && UI.ecran === 'lecons' && cur.id === 'r2' && MS.r2.i === i && MS.r2.done && /lc-labo/.test(document.activeElement.className), m.id + ' vers ' + m.labo + ' ; ' + mot);
    const l = laboLecon('vis'); ecranSet('piloter'); inspOpen(cur); physOpen('vis', inspPhysCtx(null)); const montre = !$('physLec').hidden; $('physLec').click();
    add('Liens : un labo ouvre la leçon qui en parle, sur le bon robot', !!l && montre && cur === l.R && MS[l.R.id].i === l.i && UI.ecran === 'lecons' && !INSP.on && !PHYS.on, l ? l.R.id + ' ' + l.m.id : 'aucune leçon');
    const seul = cles.find(k => !laboLecon(k)); if (seul) { inspOpen(cur); physOpen(seul, inspPhysCtx(null)); add('Liens : pas de lien dans un labo sans leçon', $('physLec').hidden, seul); }
  } finally {
    if (INSP.on) inspClose(); ROBOTS.forEach(R => { Object.assign(MS[R.id], M0[R.id]); MSF[R.id] = F0[R.id]; }); msSave();
    if (cur.id !== r0) selectRobot(r0); ecranSet(e0); refresh(); if (on) inspOpen(cur); $('settings').open = plus; if (charge) v.classList.remove('fin');
  }
});

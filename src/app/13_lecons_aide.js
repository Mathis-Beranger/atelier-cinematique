// =====================================================================
// 13 quinquies. Aide au calcul des leçons : exemple résolu, indice en deux temps, erreurs reconnues
// =====================================================================
// Les textes et les nombres sont dans le champ num de chaque calcul (07_lecons.js : ex, piste, fautes). Ici : ce qui les affiche dans la fiche (13_ecran_lecons.js) et ce qui reconnaît une erreur.
// Dans l'état d'une leçon (MS, REV.st) : help, l'aide demandée (0 ou false aucune, 1 la démarche, 2 ou true la formule) ; ex, l'exemple ouvert ou fermé par l'élève (null : pas touché).

// Erreur reconnue dans les réponses de st, ou null. Une faute est retenue si elle explique toutes les valeurs fausses écrites, à la tolérance du champ près, et si elle est seule à le faire.
//   - Le doute profite au silence : une autre faute compte déjà à deux tolérances près, et une faute qui tombe à moins de trois tolérances de la bonne valeur passe pour un arrondi.
//   - Plusieurs fautes possibles : celles que contredisent les champs justes sont écartées (un seul signe perdu n'est pas une rotation à l'envers).
function msFaute(u, st) {
  if (!u.fautes || !st.numBad || st.numOk) return null;
  const n = st.numVals.map(parseNum), vrai = u.f.map(f => msV(f.v, st)), K = u.f.map((f, k) => k).filter(k => st.numBad[k] && st.numVals[k].trim()), J = u.f.map((f, k) => k).filter(k => !st.numBad[k]);
  if (!K.length) return null;
  const pres = (w, m) => K.every(k => w[k] !== null && Math.abs(n[k] - w[k]) <= m * u.f[k].tol), suit = w => J.every(k => w[k] === null || Math.abs(n[k] - w[k]) <= u.f[k].tol), loin = w => K.some(k => Math.abs(w[k] - vrai[k]) > 3 * u.f[k].tol);
  const C = u.fautes.map(x => ({ x, W: x.f(st.tir).filter(w => pres(w, 2) && (!x.partout || suit(w))) })).filter(c => c.W.length), D = C.length > 1 ? C.map(c => ({ x: c.x, W: c.W.filter(suit) })).filter(c => c.W.length) : C;
  return D.length === 1 && D[0].W.some(w => pres(w, 1) && loin(w)) ? D[0].x : null;
}
const aideTxt = t => t.replace(/ (?=[:;»])/g, '\u00a0');      // un deux-points ne passe pas seul à la ligne
const msFauteTxt = (u, st) => { const x = msFaute(u, st); return x ? aideTxt(msV(x.t, st)) : ''; };

// Exemple résolu, à l'étape « Calcule » : ouvert tant que l'élève n'a jamais écrit de réponse à ce calcul, replié ensuite ; son propre clic l'emporte
const exOuvert = (R, m, st) => st.ex !== null && st.ex !== undefined ? st.ex : !st.numTry && !MSN[R.id][m.id] && MSR[R.id][m.id] === undefined && !MSF[R.id].has(st.i);
// Une ligne se coupe à son premier « = » (ou à « | ») : les signes = d'une étape sont l'un sous l'autre, comme au tableau
function exLigne(t) {
  const i = t.indexOf('|'), j = /^[=/(]/.test(t) ? -1 : t.indexOf(' = '), [g, d] = i >= 0 ? [t.slice(0, i), t.slice(i + 1)] : j > 0 ? [t.slice(0, j), t.slice(j + 1)] : ['', t];      // ligne qui continue la précédente : rien à gauche
  return `<span class="g">${g.trim()}</span> <span>${d}</span>`;
}
function exHTML(R, m, st) {
  const e = m.num.ex; if (!e) return ''; const o = exOuvert(R, m, st);
  return `<div class="lc-exo"><button type="button" id="lc-ex" aria-expanded="${o}" aria-controls="lc-ex-c"><b>Exemple résolu</b> <span>${o ? 'Replier' : 'Voir'}</span></button><div id="lc-ex-c"${o ? '' : ' hidden'}><p>${e.q.replace(/ = /g, '\u00a0=\u00a0').replace(/(\d) (mm|kg|rad)/g, '$1\u00a0$2')}</p><ol>`
    + e.l.map(([t, ...L]) => `<li><p>${t}</p><div class="lc-eq">${L.map(exLigne).join(' ')}</div></li>`).join('') + '</ol></div></div>';
}
// Sur place, sans redessiner la fiche : ce qui est en train d'être écrit dans les cases y reste
function exBascule(st, b) {
  const o = st.ex = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', o); b.lastChild.textContent = o ? 'Replier' : 'Voir'; $('lc-ex-c').hidden = !o;
  if (o) b.parentElement.scrollIntoView({ block: 'nearest' }); if (LC.ici) LC.ici.hidden = true;
}

// Indice : la démarche au premier clic, la formule au second. Une leçon sans calcul (ou un calcul sans « piste ») n'a que le sien. calcul : l'étape affichée est le calcul
const aideDe = (m, st, calcul) => calcul && m.num && m.num.piste ? st.help === true ? 2 : st.help | 0 : st.help ? 2 : 0;
function aideHTML(m, st, calcul) {
  const n = aideDe(m, st, calcul), deux = calcul && m.num && m.num.piste; if (!n) return '';
  return `<p class="lc-indice" tabindex="-1"><b>${!deux ? 'Indice' : n === 1 ? 'Démarche' : 'Formule'}</b> ${aideTxt(n === 1 ? msV(m.num.piste, st) : msV(m.hint, st))}</p>`;
}
const aideBouton = (m, st, calcul) => { const n = aideDe(m, st, calcul); return n > 1 ? '' : `<button type="button" class="lc-autre" id="lc-indice">${n ? 'Voir la formule' : 'Indice'}</button>`; };
function aideDemande(m, st, calcul) { st.help = calcul && m.num && m.num.piste ? aideDe(m, st, calcul) + 1 : true; }

// Calcul faux : ce qu'il faut reprendre, puis l'erreur reconnue ; sinon, dès le deuxième essai, l'aide qui reste
function lcVerdict(u, st) {
  const t = msFauteTxt(u, st), n = st.help === true ? 2 : st.help | 0;
  return lcReprends(u, st) + (t || st.numTry < 2 || n > 1 ? '.' : !u.piste ? ' : l’indice donne la formule.' : n ? ' : le bouton « Voir la formule » est juste en dessous.' : ' : l’indice donne la démarche, puis la formule.') + (t ? ` <span class="lc-faute">${t}</span>` : '');
}
const lcVerdictDit = (u, st) => { const t = msFauteTxt(u, st); return lcTexte(lcReprends(u, st)) + '.' + (t ? ' ' + lcTexte(t) : ''); };

// ---------- Contrôles (?test) ----------
// Les huit calculs : ce que doit donner l'exemple, refait sans les formules de la leçon (e : ses valeurs ; r : son résultat annoncé). Rend l'écart à la condition que la bonne réponse vérifie, en unités de la case.
const AIDE_ESSAIS = [
  ['r2', 'mgd', (e, r) => { const A = [200 * Math.cos(e.a * DEG), 200 * Math.sin(e.a * DEG)], P = tournePt(A[0], A[1], e.b); return [A[0] + 0.75 * P[0] - r[0], A[1] + 0.75 * P[1] - r[1]]; }],      // avant-bras : le bras tourné de θ₂, à l'échelle 150 / 200
  ['r2', 'reperes', (e, r) => { const x = r[0] - e.ox, y = r[1] - e.oy; return [Math.hypot(x, y) - Math.hypot(e.u, e.v), Math.atan2(y, x) / DEG - Math.atan2(e.v, e.u) / DEG - e.a]; }],      // même distance à l'origine de la plaque, angle augmenté de la rotation
  ['r2', 'mgi', (e, r) => [[r[1], r[0]], [r[3], r[2]]].flatMap(q => R2.fk(q).op.slice(0, 2).map((x, i) => (x - [e.x, e.y][i]) / 4)).concat(r[0] > 0 && r[2] < 0 ? 0 : 9)],      // le MGD ramène au point (0,1° d'arrondi : jusqu'à 0,4 mm)
  ['r2', 'jacobienne', (e, r) => { const h = 1e-6, a = R2.fk([e.q1, e.q2]).op, b = R2.fk([e.q1, e.q2 + h / DEG]).op; return [0, 1].map(i => (b[i] - a[i]) / h - r[i]); }],      // déplacement de la pointe pour un tout petit angle du moteur 2
  ['r2', 'dynamique', (e, r) => [0, 90].map((t, i) => { const x = e.L1 + e.L2 * Math.cos(t * DEG), y = e.L2 * Math.sin(t * DEG); return 10 * (e.m * (x * x + y * y) * e.acc - r[i]); })],
  ['scara', 'mgi', (e, r) => { const p = SCARA.fk([e.q1, e.q2, r[0], r[1]]).op; return [p[2] - e.z, p[3] - e.phi]; }],
  ['r6', 'centre-poignet', (e, r) => e.p.map((x, i) => r[i] + 90 * e.a[i] - x).concat(Math.hypot(...e.p.map((x, i) => x - r[i])) - 90)],
  ['delta', 'mgi-bras', (e, r) => [Math.hypot(150, e.z) - r[0], ...[r[1], r[2]].map(t => (Math.hypot(150 + 300 * Math.cos(t * DEG), 300 * Math.sin(t * DEG) + e.z) - 650) / 5), r[1] < r[2] ? 0 : 9]],      // les deux coudes ferment le triangle : 650 mm jusqu'à l'attache
];
const aideCalc = ([r, id]) => MISSIONS[r].find(m => m.id === id);
// Tirages différents d'un calcul : tous quand il y en a peu, sinon n au hasard
const aideTirages = (m, n) => { const T = new Map(); for (let k = 0; k < n; k++) { const v = m.tire(); T.set(JSON.stringify(v), v); } return [...T.values()]; };
// Calculs seuls, sans l'écran : exemples et fautes
TESTS_ECRAN.push(add => {
  const sig = a => Math.round(a * 10) / 10, ecrit = (u, w) => w.map((x, k) => typeof x === 'string' ? x : fr(x, u.f[k].tol < 0.5 ? 2 : 1)), juge = (u, v, w) => { const st = { tir: v, numTry: 0 }; msJuge(u, st, ecrit(u, w)); return [st, msFaute(u, st)]; };
  { // Exemples : jamais un tirage, résultat jamais accepté à la place de celui de l'élève, juste par un autre chemin, et écrit tel quel dans la dernière ligne de sa grandeur
    const ko = [], n = [];
    AIDE_ESSAIS.forEach(E => { const m = aideCalc(E), u = m.num, e = u.ex, nom = E[0] + ' ' + E[1]; if (!e) { ko.push(nom + ' : pas d’exemple'); return; }
      const T = aideTirages(m, 400), forme = v => JSON.stringify(v.d === undefined ? v : { p: v.p, a: DIR_W[v.d].a }); n.push(T.length); if (T.some(v => forme(v) === JSON.stringify(e.v))) ko.push(nom + ' : valeurs tirées dans l’exercice'); if (T.some(v => juge(u, v, e.r)[0].numOk)) ko.push(nom + ' : son résultat est accepté');
      const x = Math.max(...E[2](e.v, e.r).map(Math.abs)); if (!(x < 0.11)) ko.push(`${nom} : écart ${fr(x, 2)}`);
      const gras = e.l.flatMap(L => L.slice(1).map(t => (t.match(/<b[^>]*>(−?[\d, ]+)/) || [])[1]).filter(Boolean)).map(t => parseNum(t)).sort((a, b) => a - b); if (gras.join() !== e.r.slice().sort((a, b) => a - b).join()) ko.push(`${nom} : ${gras.join(' ')} écrit`); if (e.l.length < 2 || e.l.length > 4) ko.push(nom + ' : ' + e.l.length + ' étapes'); });
    add('Aide au calcul : les huit exemples résolus sont justes, et aucun n’est un exercice possible', AIDE_ESSAIS.length === ROBOTS.reduce((s, R) => s + MISSIONS[R.id].filter(m => m.num).length, 0) && !ko.length, ko.join(' ; ') || 'tirages comparés : ' + n.join(', ')); }
  { // Fautes : la bonne réponse et l'arrondi passent, chaque faute est nommée par sa phrase, jamais par celle d'une autre ; si deux fautes donnent les mêmes valeurs, silence
    const ko = [], bilan = []; let nT = 0, nF = 0, nS = 0;
    AIDE_ESSAIS.forEach(E => { const m = aideCalc(E), u = m.num, nom = E[0] + ' ' + E[1], T = aideTirages(m, 300), vues = u.fautes.map(() => [0, 0]); nT += T.length; if (u.fautes.length < 3 || u.fautes.length > 5) ko.push(nom + ' : ' + u.fautes.length + ' fautes');
      T.forEach(v => { const vrai = u.f.map(f => f.v(v)), tol = u.f.map(f => f.tol), dit = V => ko.push(`${nom} ${JSON.stringify(v)} : ${V}`), P = u.fautes.map(x => lcTexte(msV(x.t, { tir: v }))); if (new Set(P).size !== P.length) dit('deux fautes, même phrase');
        const bon = juge(u, v, vrai); if (!bon[0].numOk || bon[1]) dit('bonne réponse prise pour une faute'); [-1.6, 1.6].forEach(e => { if (juge(u, v, vrai.map((x, k) => x + e * tol[k]))[1]) dit('arrondi pris pour une faute'); vrai.forEach((_, i) => { if (juge(u, v, vrai.map((x, k) => k === i ? x + e * tol[k] : x))[1]) dit('un arrondi pris pour une faute'); }); });
        P.forEach(p => (p.replace(/[₀-₉]|(axe|moteur) \d/g, '').match(/\d+(,\d+)?/g) || []).forEach(c => { if (vrai.some((x, k) => Math.abs(Math.abs(x) - parseNum(c)) <= tol[k])) dit('la phrase donne la réponse'); }));
        u.fautes.forEach((x, i) => x.f(v).forEach(w => { const V = w.map((a, k) => a === null ? vrai[k] : a), F = V.map((a, k) => Math.abs(a - vrai[k]) > tol[k] ? k : -1).filter(k => k >= 0); if (!F.length) return;      // avec ces valeurs, la faute ne se voit pas
          [0, -0.8, 0.8, -1.5, 1.5].forEach(e => { const [st, y] = juge(u, v, V.map((a, k) => F.includes(k) ? a + e * tol[k] : a)); if (st.numOk) return; if (y && y !== x) dit(`faute ${i} prise pour ${u.fautes.indexOf(y)}`); if (e) return; nF++; vues[i][1]++; if (y) { vues[i][0]++; return; }
            nS++; const autre = u.fautes.some(z => z !== x && z.f(v).some(q => F.every(k => q[k] !== null && Math.abs(q[k] - V[k]) <= 2 * tol[k] + 0.06))), collee = F.every(k => Math.abs(V[k] - vrai[k]) <= 3 * tol[k]); if (!autre && !collee) dit(`faute ${i} non reconnue, sans raison`); }); })); });
      vues.forEach(([a, b], i) => { if (b && a < 0.7 * b) ko.push(`${nom} : faute ${i} reconnue ${a} fois sur ${b}`); }); bilan.push(vues.length); });
    add('Aide au calcul : chaque faute classique est nommée, jamais prise pour une autre, et la bonne réponse passe', !ko.length, ko.slice(0, 3).join(' ; ') || `${bilan.reduce((a, b) => a + b)} fautes, ${nT} tirages : ${nF - nS} reconnues, ${nS} tues car une autre faute donne les mêmes valeurs`); }
  { // Valeurs écrites par un vrai débutant (contrôle du 2026-12-24), à moitié remplies, à moitié corrigées, illisibles
    const cas = [['r2', 'mgd', { a: 70, b: 30 }, ['198', '263'], /θ₂ seul/], ['r2', 'reperes', { ox: 160, oy: 90, a: 25, u: 70, v: 40 }, ['230', '130'], /sans les tourner/], ['r2', 'mgi', { x: 100, y: 150 }, ['60', '10,2', '−60', '102,4'], /à l’intérieur/], ['r2', 'jacobienne', { q1: 20, q2: 50 }, ['51', '141'], /à angle droit/],
      ['r2', 'mgd', { a: 70, b: 30 }, ['198', ''], /θ₂ seul/], ['r2', 'mgd', { a: 70, b: 30 }, [R2.fk([70, 30]).op[0], '263'], /θ₂ seul/], ['r2', 'reperes', { ox: 160, oy: 90, a: 25, u: 70, v: 40 }, ['240,3', trouBase({ ox: 160, oy: 90, a: 25, u: 70, v: 40 })[1]], /mauvais signe/], ['r2', 'dynamique', { m: 1, acc: 10 }, ['3,5', '2,5'], /r au lieu de r²/],
      ['r2', 'mgd', { a: 70, b: 30 }, ['198', '12'], null], ['r2', 'mgd', { a: 70, b: 30 }, ['198', 'abc'], null], ['r2', 'mgd', { a: 70, b: 30 }, ['', ''], null], ['scara', 'mgi', { q1: 30, q2: 60, phi: 45, z: 180 }, ['180', '45'], null]];
    const ko = cas.filter(([r, id, v, w, t]) => { const y = juge(aideCalc([r, id]).num, v, w)[1], p = y ? lcTexte(y.t) : null; return t ? !p || !t.test(p) : !!p; }).map(c => c[1] + ' ' + c[3].map(x => typeof x === 'string' ? x : sig(x)).join(' ; '));
    add('Aide au calcul : les fautes relevées chez un débutant sont reconnues ; une réponse mêlée ou illisible ne l’est pas', !ko.length, ko.join(', ') || cas.length + ' réponses'); }
});
// Par les boutons de l'écran : exemple, indice en deux temps, faute dite et annoncée, dans la leçon et au bilan
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), remettre = selfTestEtat(), fiche = $('lc-fiche'), S = { ms: ROBOTS.map(R => ({ ...MS[R.id] })), F: ROBOTS.map(R => new Set(MSF[R.id])), rep: JSON.stringify(MSR), n: JSON.stringify(MSN), e: UI.ecran, plie: LC.plie, agi: LC.agi };
  const voile = $('voile'), charge = voile && !voile.classList.contains('fin'); if (charge) voile.classList.add('fin');      // ?test joue sous l'écran de chargement, qui retient le clavier
  const el = s => fiche.querySelector(s), clic = s => { const b = el(s); if (b) b.click(); return !!b; }, cases = () => [...fiche.querySelectorAll('.lc-champs input')], met = L => cases().forEach((c, k) => { c.value = typeof L[k] === 'string' ? L[k] : fr(L[k], 2); }), ecrit = L => { met(L); clic('#lc-num .lc-suite'); };
  const ouvre = (r, id) => { if (cur.id !== r) selectRobot(r); const i = MISSIONS[r].findIndex(m => m.id === id), m = MISSIONS[r][i], st = MS[r]; msGoto(cur, i); if (m.ask) { st.pick = m.ask.ok; st.vu = true; } refresh(); return [m, st]; }, bilan = (r, id) => { MSR[r] = { [id]: 0 }; msGoto(cur, MISSIONS[r].length); refresh(); clic('#lc-revoir'); return REV.st; };
  const uni = t => t.replace(/\u00a0/g, ' '), ind = () => { const p = el('.lc-indice'); return p ? uni(p.textContent) : ''; }, bt = () => { const b = el('#lc-indice'); return b ? b.textContent : ''; }, net = t => { const d = document.createElement('p'); d.innerHTML = t; return uni(d.textContent); }, avis = () => { const p = el('.lc-avis.non'); return p ? uni(p.textContent) : ''; };
  const annonce = () => { LC.bouge = 0; lcDireTic(); const t = uni(LC.dit.textContent.replace(/\u00a0$/, '')); LC.dit.textContent = ''; return t; };
  try {
    ecranSet('lecons'); LC.plie = false; ROBOTS.forEach(R => { MSF[R.id] = new Set(); MSR[R.id] = {}; MSN[R.id] = {}; });
    { // Exemple : ouvert la première fois, avant le calcul ; un clic le replie ou le rouvre sans effacer la saisie ; replié de lui-même dès le premier essai, et aux visites suivantes ; absent hors du calcul
      const ko = [], vu = () => { const b = el('#lc-ex'); return b ? b.getAttribute('aria-expanded') === 'true' && !$('lc-ex-c').hidden : null; };
      AIDE_ESSAIS.forEach(([r, id]) => { const [m, st] = ouvre(r, id), nom = r + ' ' + id, V = [], n = m.num.f.length, e = el('.lc-exo'); V.push(vu() === true && !!(e.compareDocumentPosition(el('#lc-num')) & 4) && e.querySelectorAll('li').length === m.num.ex.l.length && /undefined|NaN|null/.test(e.textContent) === false);
        met(Array(n).fill('7')); el('#lc-ex').focus(); clic('#lc-ex'); V.push(vu() === false && cases().every(c => c.value === '7') && document.activeElement.id === 'lc-ex' && $('lc-ex').textContent === 'Exemple résolu Voir'); clic('#lc-ex'); V.push(vu() === true && cases().every(c => c.value === '7')); st.ex = null;
        ecrit(Array(n).fill('7')); V.push(vu() === false && msStepNow(m, st) === 'calcul'); clic('#lc-ex'); ecrit(Array(n).fill('8')); V.push(vu() === true); ouvre(r, id); V.push(vu() === false); ecrit(m.num.f.map(f => f.v(st.tir))); V.push(st.numOk && vu() === null); if (!V.every(Boolean)) ko.push(nom + ' ' + V.map(Number).join('')); });
      ouvre('r2', 'cible'); add('Aide au calcul : l’exemple s’ouvre la première fois, se replie et se rouvre sans effacer la saisie', !ko.length && vu() === null, ko.join(' ; ')); }
    { // Indice : la démarche sans nombre ni formule, puis la formule ; ce qui est écrit reste, le clavier va à l'indice, la trace garde 0, 1 puis 2 ; ensuite, le geste a son propre indice
      const ko = []; ROBOTS.forEach(R => { MSN[R.id] = {}; });
      AIDE_ESSAIS.forEach(([r, id]) => { const [m, st] = ouvre(r, id), V = [], n = m.num.f.length, a = () => MSN[r][id].a, p = lcTexte(m.num.piste), un = () => ind() === 'Démarche ' + net(m.num.piste) && bt() === 'Voir la formule' && document.activeElement.className === 'lc-indice', deux = v => ind() === 'Formule ' + net(msV(m.hint, v)) && !bt() && document.activeElement.className === 'lc-indice';
        V.push(!/\d|=/.test(p) && p.length < 210 && !ind() && bt() === 'Indice'); ecrit(Array(n).fill('7')); V.push(a() === 0); met(Array(n).fill('5')); clic('#lc-indice'); V.push(un() && st.help === 1 && cases().every(c => c.value === '5')); ecrit(Array(n).fill('6')); V.push(a() === 1 && ind().startsWith('Démarche'));
        clic('#lc-indice'); V.push(deux(st) && st.help === 2 && cases().every(c => c.value === '6')); ecrit(Array(n).fill('9')); V.push(a() === 2); const f = m.num.f.map(f => f.v(st.tir)); ecrit(f); V.push(st.numOk && MSN[r][id].ok && a() === 2 && MSN[r][id].n === 4);
        if (m.geste) { V.push(msStepNow(m, st) === 'essai' && !ind() && bt() === 'Indice'); clic('#lc-indice'); V.push(ind() === 'Indice ' + net(m.hint(st.tir)) && !bt()); }
        MSN[r] = {}; const s = bilan(r, id); V.push(bt() === 'Indice' && !el('#lc-ex')); clic('#lc-indice'); V.push(un() && s.help === 1); ecrit(Array(n).fill('7')); V.push(a() === 1); clic('#lc-indice'); V.push(deux(s) && s.help === 2); ecrit(m.num.f.map(f => f.v(s.tir))); V.push(s.numOk && a() === 2 && MSR[r][id] === 2); REV = null; if (!V.every(Boolean)) ko.push(r + ' ' + id + ' ' + V.map(Number).join('')); });
      ouvre('r2', 'cible'); clic('#lc-indice'); const seul = ind() === 'Indice ' + net(MISSIONS.r2[MS.r2.i].hint) && !bt() && MS.r2.help === true;
      add('Aide au calcul : l’indice donne la démarche, puis la formule, dans la leçon et au bilan', !ko.length && seul, ko.join(' ; ') || 'huit calculs ; une leçon sans calcul garde son indice unique'); }
    { // Faute reconnue : phrase dans la fiche, annoncée, dans la leçon et au bilan ; sinon le message d'avant, et l'aide qui reste est nommée telle qu'elle est
      const V = [], [m, st] = ouvre('r2', 'mgd'), u = m.num, faute = v => u.fautes[0].f(v)[0], p = lcTexte(FAUTE_SOMME), fixe = o => { o.tir = { a: 70, b: 30 }; refresh(); annonce(); };      // valeurs où la faute se voit sur x et sur y
      fixe(st); ecrit(faute(st.tir)); V.push(avis() === `0 sur 2. Reprends x et y. ${p}` && annonce() === avis() && document.activeElement.name === 'f0'); ecrit(['999', '999']); V.push(avis() === '0 sur 2. Reprends x et y : l’indice donne la démarche, puis la formule.' && annonce() === '0 sur 2. Reprends x et y.');
      clic('#lc-indice'); V.push(/est juste en dessous\.$/.test(avis())); clic('#lc-indice'); V.push(avis() === '0 sur 2. Reprends x et y.'); const s = bilan('r2', 'mgd'); fixe(s); ecrit(faute(s.tir)); V.push(avis() === `0 sur 2. Reprends x et y. ${p}` && annonce() === avis() && MSR.r2.mgd === 0); REV = null;
      add('Aide au calcul : la faute reconnue est dite dans la fiche et au lecteur d’écran, dans la leçon et au bilan', V.length === 5 && V.every(Boolean), V.map(b => b ? '✓' : '✗').join(' ')); }
  } finally {
    REV = null; clearTimeout(LC.diteur); LC.dire = LC.dit.textContent = ''; msRepLire(JSON.parse(S.rep)); const N = JSON.parse(S.n); ROBOTS.forEach((R, i) => { Object.assign(MS[R.id], { ex: null }, S.ms[i]); MSF[R.id] = S.F[i]; MSN[R.id] = N[R.id]; });
    LC.plie = S.plie; LC.agi = S.agi; remettre(); ecranSet(S.e); rendre(); refresh(); if (charge) voile.classList.remove('fin');
  }
});

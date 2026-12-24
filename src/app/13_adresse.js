// =====================================================================
// 13 ter. Adresses : une par robot, écran, leçon, poste et labo ; Retour et Avancer du navigateur ; titre de l'onglet
// =====================================================================
// #<robot>/<écran>[/<nom>] : #r2/lecons/mgd, #r6/programme/soudure, #scara/courbes, #r6/interieur, #r6/labo/hd ; #r6 seul : ce robot, écran Piloter ;
// #r2/lecons/bilan : fin du parcours. Les noms viennent des tables : robots (ROBOTS), onglets (#ecrans), id des leçons (MISSIONS) et des postes (WORKS), clés des labos (PHYS_LABS).
// L'adresse suit l'état, personne ne l'écrit : adrTic, appelé à chaque image (frame, 14_demarrage.js), lit ce qui est affiché (adrLit) et n'écrit que si cela a changé.
// Un curseur ou la caméra n'y sont pas : ils n'ajoutent rien à l'historique. Les tests intégrés tournent avant la première image : ils n'écrivent rien.
// Dans l'autre sens, une adresse (ouverture de la page, Retour, Avancer, adresse collée) passe par adrComprend puis adrVa, qui prend les mêmes chemins que les boutons.
// L'historique reste court (adrEcrit) :
//  - remonter d'un niveau (fermer un labo ou l'intérieur, quitter un poste) vers l'écran d'où l'on vient est un Retour, pas une page de plus ;
//  - une leçon traversée en moins de ADR.vite ms ne laisse pas d'entrée ; une ouverture annulée pendant le chargement non plus.
// a : adresse écrite ; pile : celles des entrées d'avant, gardées dans l'état de chaque entrée (survivent au rechargement) ; but : labo attendu { r, n } ;
// prov : entrée provisoire, que la prochaine adresse remplace (ajoutée pendant un chargement ; labo qui n'existe pas) ; lec : heure de la dernière leçon ajoutée ; recul : un history.go est en route.
// nav : la fenêtre (les tests y mettent une fausse) ; seul : la page est seule dans l'onglet et son historique répond (sinon, jamais d'history.go).
const ADR = { nav: window, pret: false, muet: false, seul: window.parent === window, a: null, pile: [], but: null, prov: false, lec: -1e9, vite: 2000, recul: 0, titre: document.title.split(' · ')[0] };
const adrEcrans = () => qsa('#ecrans [data-ecran]').map(b => b.dataset.ecran).concat('labo');
const adrDedans = a => /\/(interieur|labo)(\/|$)/.test(a);      // par-dessus l'atelier : le robot ouvert, ses labos
// Ce qui est affiché, en une adresse. Pendant un chargement : ce qui va s'ouvrir.
function adrLit() {
  if (ADR.but) return `${ADR.but.r}/labo/${ADR.but.n}`;
  if (INSP.on && PHYS.on) return `${INSP.vers || INSP.R.id}/labo/${Object.keys(PHYS_LABS).find(k => PHYS_LABS[k] === PHYS.lab)}`;
  if (INSP.on || INSP.attend) return `${INSP.on ? INSP.vers || INSP.R.id : INSP.attend}/interieur`;
  const R = cur, e = UI.ecran, m = MISSIONS[R.id][MS[R.id].i], n = e === 'lecons' ? m ? m.id : 'bilan' : e === 'programme' && R.wk ? R.wk.def.id : '';
  return `${R.id}/${e}${n ? '/' + n : ''}`;
}
// Une adresse, morceau par morceau : { r robot, e écran, n nom }, null pour ce qui manque ou n'existe pas. Majuscules, accents et ponctuation collée au bout ne gênent pas.
function adrComprend(h) {
  let s = String(h); try { s = decodeURIComponent(s); } catch (x) {}
  const E = adrEcrans(), P = findNorm(s.normalize()).replace(/^[#/\s]+|[^a-z0-9]+$/g, '').split('/').filter(Boolean), rob = x => ROBOTS.some(R => R.id === x);
  if (P.length > 1 && !rob(P[0]) && !E.includes(P[0])) P.shift();      // robot inconnu : l'écran reste bon
  const r = rob(P[0]) ? P.shift() : null, e = E.includes(P[0]) ? P[0] : null;
  return { r, e, n: e && P[1] || null };
}
// Va à une adresse comprise. Sans écran : Piloter ; nom inconnu de ce robot : l'écran sans le détail. pile : les adresses d'avant celle-là, pour remettre
// sous l'intérieur ou un labo l'écran d'où on l'avait ouvert (même après un rechargement : fermer le labo ramène à la leçon).
function adrVa(p, pile) {
  const R = ROBOTS.find(o => o.id === p.r) || (INSP.on ? byId[INSP.vers || INSP.R.id] : cur), e = p.e || 'piloter', n = p.n;
  qsa('dialog[open]').forEach(d => d.close()); $('settings').open = false; if (MENU_OUVERT) document.dispatchEvent(new Event('pointerdown'));      // rien d'ouvert par-dessus l'écran retrouvé
  ADR.but = null;
  if (e === 'interieur' || e === 'labo') {
    const labo = e === 'labo' && n, u = !INSP.on && !INSP.attend && pile && adrComprend(pile.slice().reverse().find(a => !adrDedans(a)) || ''); if (u && u.r === R.id) adrVa(u);
    if (!INSP.on) { if (cur !== R) selectRobot(R.id); if (INSP.attend !== R.id) { if (ADR.pret) inspEntrer({ isTrusted: true }); else inspOpen(R); } }      // comme un clic sur l'onglet : le message d'attente d'abord
    else if ((INSP.vers || INSP.R.id) !== R.id) inspRobotVa(R.id);
    else if (PHYS.on && !labo) physClose();
    if (labo) { ADR.but = { r: R.id, n }; adrLabo(); }
    return;
  }
  if (INSP.on || INSP.attend) { INSP.suivre = false; inspClose(); }
  if (e === 'lecons' && n) {
    const L = MISSIONS[R.id], i = L.findIndex(m => m.id === n), k = i < 0 && n === 'bilan' ? L.length : i;
    if (k >= 0 && k !== MS[R.id].i) msGoto(R, k);      // la leçon déjà ouverte garde ses réponses ; les leçons réussies (MSF) ne changent jamais ici
  }
  if (cur !== R) selectRobot(R.id);
  if (e === 'programme') { const i = WORKS[R.id].findIndex(d => d.id === n); if (i < 0) wkClose(R); else if (!R.wk || R.wk.def !== WORKS[R.id][i]) wkOpen(R, i); }
  ecranSet(e); refresh();
}
// Labo demandé par une adresse : ouvert dès que son robot l'est (site : ses pièces sont peut-être encore en route), oublié si l'on est parti ailleurs entre-temps
function adrLabo() {
  const b = ADR.but, la = INSP.on && INSP.vers === b.r;
  if (la && INSP.R.id === b.r) {
    ADR.but = null; const k = Object.keys(PHYS_LABS).find(x => x.toLowerCase() === b.n);
    if (!k) { physClose(); ADR.prov = true; } else if (!PHYS.on || PHYS.lab !== PHYS_LABS[k]) {      // ouvert depuis sa leçon (Avancer, rechargement) : il y ramène encore
      const m = MISSIONS[b.r][MS[b.r].i], de = m && m.labo === k && UI.ecran === 'lecons' && ADR.pile[ADR.pile.length - 1] === `${b.r}/lecons/${m.id}`;
      physOpen(k, de ? laboCtx(m) : inspPhysCtx(null));
    }
  } else if (la ? PHYS.on : INSP.attend !== b.r) ADR.but = null;
}
// Titre de l'onglet, repris dans l'historique du navigateur : « Leçon 3, Vise la cible · Plan 2R · Atelier cinématique »
function adrTitre(a) {
  const [r, e, n] = a.split('/'), i = MISSIONS[r].findIndex(m => m.id === n), d = WORKS[r].find(x => x.id === n), L = e === 'labo' && INSP.on && PHYS_LABS[n], b = qsa('#ecrans [data-ecran]').find(x => x.dataset.ecran === e);
  const t = e === 'lecons' ? i < 0 ? 'Leçons, parcours terminé' : `Leçon ${i + 1}, ${lcTexte(MISSIONS[r][i].t)}` : e === 'programme' && d ? 'Poste ' + d.title : e === 'labo' ? 'Labo ' + (L ? L.nav || L.t : 'de physique') : b.querySelector('b').textContent;
  document.title = `${t} · ${byId[r].name} · ${ADR.titre}`;
}
function adrPose(mot, a) {
  const N = ADR.nav, u = '#' + a;
  try { N.history[mot]({ adr: ADR.pile }, '', u); } catch (x) { ADR.seul = false; if (mot === 'pushState') N.location.hash = u; else N.location.replace(u); }      // navigateur qui refuse pushState (fichier local, cadre isolé) : l'ancre seule
}
// L'état a changé de av à a, par un geste. attend : ce qui s'ouvre se charge encore.
function adrEcrit(a, attend) {
  const av = ADR.a, P = ADR.pile, n = P.length - 1, now = performance.now(), Av = (av || '').split('/'), A = a.split('/');
  let k = -1;                                                  // entrée d'avant où l'on revient, s'il y en a une
  if (av !== null && adrDedans(av) && !adrDedans(a)) { k = n; while (k >= 0 && adrDedans(P[k])) k--; if (P[k] !== a) k = -1; }
  else if (av !== null && P[n] === a && (av.startsWith(a + '/') || Av[1] === 'labo' && A[1] === 'interieur')) k = n;
  const lec = av !== null && Av[1] === 'lecons' && A[1] === 'lecons' && Av[0] === A[0], rempl = av === null || ADR.prov || lec && now - ADR.lec < ADR.vite;
  if (rempl && av !== null && P[n] === a) k = n;
  ADR.a = a; ADR.lec = lec ? now : -1e9;
  if (k >= 0 && ADR.seul) { ADR.prov = false; ADR.recul = now + 1000; ADR.nav.history.go(k - P.length); return; }      // la suite dans adrVient
  if (rempl) { ADR.prov = ADR.prov && attend; adrPose('replaceState', a); } else { ADR.pile = [...P, av].slice(-60); ADR.prov = attend; adrPose('pushState', a); }
  adrTitre(a);
}
function adrTic() {
  if (!ADR.pret || ADR.muet) return;
  if (ADR.recul) { if (performance.now() < ADR.recul) return; ADR.recul = 0; adrPose('replaceState', ADR.a); }      // le navigateur n'a pas reculé : l'adresse au moins est juste
  if (ADR.but) { adrLabo(); if (!ADR.but && ADR.a) adrTitre(adrLit()); }      // le nom du labo n'est connu qu'une fois son code lu
  const a = adrLit(), attend = !!ADR.but || !INSP.on && !!INSP.attend;
  if (a !== ADR.a) adrEcrit(a, attend); else if (!attend) ADR.prov = false;
}
// Retour, Avancer, adresse collée dans la page ouverte (popstate et hashchange arrivent tous les deux : le second ne trouve plus rien à faire)
function adrVient() {
  if (!ADR.pret || ADR.muet) return;
  const N = ADR.nav, h = N.location.hash.slice(1), S = N.history.state, P = S && S.adr;
  if (ADR.recul) { ADR.recul = 0; ADR.pile = P || []; ADR.a = h; adrTitre(adrLit()); return; }      // notre propre Retour : l'écran est déjà le bon
  if (h === ADR.a) { if (P) ADR.pile = P; return; }
  const av = ADR.a, p = adrComprend(h);
  ADR.pile = P || [...ADR.pile, av].slice(-60); if (p.r || p.e) adrVa(p, ADR.pile);
  ADR.a = adrLit(); ADR.prov = false; ADR.lec = -1e9;
  if (!P || h !== ADR.a) adrPose('replaceState', ADR.a);      // forme complète, sans ce qui n'a pas été compris
  if (!P && ADR.a === av && ADR.seul) { ADR.recul = performance.now() + 1000; N.history.go(-1); return; }      // adresse collée qui ne change rien : pas d'entrée en double
  adrTitre(ADR.a);
}
window.addEventListener('popstate', adrVient); window.addEventListener('hashchange', adrVient);
// À l'ouverture, une fois l'interface en place : l'écran de l'adresse. ?inspecter= ouvre déjà le robot (14_demarrage.js) : une adresse sans écran le laisse faire.
function adrOuvre(p) {
  const h = adrComprend(location.hash), S = history.state; ADR.muet = p.has('miroir') && window.parent !== window;      // pages côte à côte (?miroir) : l'historique est à la page qui les contient
  ADR.pile = S && S.adr || [];
  if (h.e || h.r && h.r !== cur.id && !p.has('inspecter')) try { adrVa(h, ADR.pile); } catch (x) { console.error('Adresse impossible à ouvrir', x); }      // l'atelier démarre quand même
  ADR.pret = true; adrTic();
}
// ---------- Tests intégrés : l'aller-retour adresse → écran → adresse sur toutes les tables, puis l'historique, sur une fausse fenêtre ----------
TESTS_ECRAN.push(add => {
  const cles = ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre'], lit = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, fait = () => JSON.stringify(ROBOTS.map(R => [...MSF[R.id]]));
  const S = { r: cur.id, e: UI.ecran, adr: { ...ADR }, titre: document.title, ms: JSON.stringify(MS), fait: ROBOTS.map(R => new Set(MSF[R.id])), ls: cles.map(lit), wk: ROBOTS.map(R => R.wk && WORKS[R.id].indexOf(R.wk.def)), prg: [prgShow, prgOpen], ws: showWS, ell: ellOn };
  try {
    if (INSP.on) inspClose();
    // 1. Toutes les adresses que donnent les tables : on y va, l'écran est le bon, on relit la même
    const L = ROBOTS.flatMap(R => [`${R.id}/piloter`, ...MISSIONS[R.id].map(m => `${R.id}/lecons/${m.id}`), `${R.id}/lecons/bilan`, `${R.id}/courbes`, `${R.id}/programme`, ...WORKS[R.id].map(d => `${R.id}/programme/${d.id}`)]), f0 = fait();
    if (T.ok) L.push(`${S.r}/interieur`, ...Object.keys(PHYS_LABS).filter((k, i, K) => !i || i === K.length - 1).map(k => `${S.r}/labo/${k}`));
    if (T.ok) { inspOpen(byId[S.r]); inspClose(); }      // déjà construit : il se rouvre dans l'instant
    ADR.but = null; const faux = [], titres = new Set();
    L.forEach(a => { adrVa(adrComprend('#' + a)); if (adrLit() !== a) faux.push(a + ' → ' + adrLit()); adrTitre(a); titres.add(document.title); });
    if (INSP.on) inspClose();
    add('Adresses : chaque écran, leçon, poste et labo a la sienne, qui y ramène', !faux.length && titres.size === L.length && fait() === f0, faux.slice(0, 5).join(' ; ') || `${L.length} adresses, ${titres.size} titres d’onglet, leçons réussies intactes`);
    // 2. Adresses incomplètes, mal écrites ou fausses
    const d0 = WORKS.r6[0].id, C = [['#r6', 'r6', null, null], ['#R6/Leçons/AXES.', 'r6', 'lecons', 'axes'], [`r6//programme/${d0}/`, 'r6', 'programme', d0], ['#courbes', null, 'courbes', null], ['#r9/courbes', null, 'courbes', null], ['#r6/rien/axes', 'r6', null, null], ['#constructor', null, null, null], ['#%E0%A4%A', null, null, null], ['', null, null, null]];
    const ko = C.filter(([h, r, e, n]) => { const p = adrComprend(h); return p.r !== r || p.e !== e || p.n !== n; }).map(x => x[0]);
    adrVa(adrComprend('#scara/programme/' + d0)); const sans = adrLit(); adrVa(adrComprend('#r9/courbes')); const garde = adrLit();
    add('Adresses : incomplète ou fausse, ce qui est compris suffit', !ko.length && sans === 'scara/programme' && garde === 'scara/courbes', ko.join(' ; ') || C.length + ' écritures, ' + sans + ', ' + garde);
    // 3. Historique : une fausse fenêtre, mêmes règles que la vraie (une entrée ajoutée efface celles d'après)
    const H = [{ u: '', s: null }]; let i = 0; const note = (k, u, s) => { H.length = k; H.push({ u, s }); i = k; };
    const nav = { history: { get state() { return H[i].s; }, pushState: (s, t, u) => note(i + 1, u, s), replaceState: (s, t, u) => { H[i] = { u, s }; }, go: n => { i += n; adrVient(); } }, location: { get hash() { return H[i].u; }, set hash(u) { note(i + 1, u, null); adrVient(); } } };
    adrVa(adrComprend('#r2/piloter')); Object.assign(ADR, { nav, pret: true, muet: false, seul: true, a: null, pile: [], but: null, prov: false, lec: -1e9, vite: 1e6, recul: 0 });
    const R = cur, M = MISSIONS.r2, vu = [], pas = (nom, k, a) => { adrTic(); if (i !== k || H[i].u !== '#' + a || adrLit() !== a) vu.push(`${nom} : entrée ${i}, ${H[i].u}, écran ${adrLit()}`); };
    pas('ouverture', 0, 'r2/piloter'); bdAxis(R, 'q', 0, 40); goView('dessus'); pas('gestes', 0, 'r2/piloter');
    msGoto(R, 0); ecranSet('lecons'); pas('leçons', 1, 'r2/lecons/' + M[0].id);
    for (let k = 1; k < M.length; k++) { msGoto(R, k); refresh(); pas('leçon traversée', 2, 'r2/lecons/' + M[k].id); }
    nav.history.go(-1); pas('Retour', 1, 'r2/lecons/' + M[0].id); nav.history.go(1); pas('Avancer', 2, 'r2/lecons/' + M[M.length - 1].id);
    ADR.vite = 0; msGoto(R, 1); refresh(); pas('leçon suivie', 3, 'r2/lecons/' + M[1].id);
    ecranSet('programme'); pas('programme', 4, 'r2/programme'); wkOpen(R, 0); refresh(); pas('poste', 5, 'r2/programme/' + WORKS.r2[0].id); wkClose(R); refresh(); pas('poste quitté', 4, 'r2/programme');
    nav.location.hash = '#rien'; pas('adresse fausse', 4, 'r2/programme'); nav.location.hash = '#r2/lecons'; pas('adresse incomplète', 5, 'r2/lecons/' + M[1].id);
    if (T.ok) { inspOpen(R); pas('intérieur', 6, 'r2/interieur'); physOpen(Object.keys(PHYS_LABS)[0], inspPhysCtx(null)); pas('labo', 7, 'r2/labo/' + Object.keys(PHYS_LABS)[0]); inspClose(); pas('intérieur fermé depuis le labo', 5, 'r2/lecons/' + M[1].id); }
    nav.history.go(-5); pas('première entrée', 0, 'r2/piloter');
    add('Adresses : Retour et Avancer, sans entrée pour un geste, une leçon traversée ou un labo fermé', !vu.length, vu.slice(0, 4).join(' ; ') || H.length + ' entrées');
  } finally {
    if (INSP.on || INSP.attend) inspClose();
    ROBOTS.forEach((R, k) => { if (R.wk) wkClose(R); if (S.wk[k] !== null) wkOpen(R, S.wk[k]); });
    const ms = JSON.parse(S.ms); ROBOTS.forEach((R, k) => { Object.assign(MS[R.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, ms[R.id]); MSF[R.id] = S.fait[k]; });
    cles.forEach((k, n) => { try { if (S.ls[n] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.ls[n]); } catch (e) {} });
    if (cur.id !== S.r) selectRobot(S.r); ecranSet(S.e); [prgShow, prgOpen] = S.prg; showWS = S.ws; ellSet(S.ell); Object.assign(ADR, S.adr); document.title = S.titre;
  }
});

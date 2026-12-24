// =====================================================================
// 13 sexies. Compte rendu de l'élève, postes réussis avec l'exemple, « Nouvel élève »
// =====================================================================
// Réussi avec l'exemple, puis seul : le même poste, par les boutons de l'écran
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), remettre = selfTestEtat(), e0 = UI.ecran, R = byId.r2, hist = R.prgHist, W0 = R.wkState, vu = [], ko = [], bon = (nom, x) => { vu.push(nom); if (!x) ko.push(nom); };
  const clic = s => { const b = document.querySelector(s); if (b) b.click(); refresh(); return !!b; }, joue = () => { if (!clic('#prgrun') || !playing) return; let c = playing.t0, k = 0; while (playing && k++ < 20000) { c += 20; stepPlay(c); } playing = null; refresh(); };
  const fiche = s => $('side').querySelector(s), carte = () => $('side').querySelector('.pg-poste[data-wk="0"]'), pose = (q, nom) => { const f = R.fk(q); return { q, op: f.op.slice(), cfg: R.detectCfg(q), tip: f.tip.slice(), name: nom }; }, voile = $('voile'), couvert = !!voile && !voile.classList.contains('fin');
  try {
    if (couvert) voile.classList.add('fin');                  // sous l'écran de chargement (?test), rien ne prend le clavier
    selectRobot('r2'); if (R.wk) wkClose(R); ecranSet('programme'); R.progs = {}; R.ptN = {}; R.prgHist = {}; R.wkState = {}; [WK_DONE, WK_COMMENT].forEach(o => { delete o.r2; }); refresh();
    clic('.pg-poste[data-wk="0"]'); const def = R.wk.def, exemple = () => { const D = def.demo(Object.create(R, { q: { value: (def.q0 || R.q0).slice() } }), wkFresh(def)); return D.lines; }, bouge = (i, mm) => { const P = exemple(), p = P[i].p, r = solveIK(R, [p.op[0] + mm, p.op[1]], p.cfg, p.q); P[i].p = pose(r.q, p.name); return P; };
    bon('l’exemple est reconnu, même relu ou repris à 1 mm près', prgExemple(R, def, exemple()) && prgExemple(R, def, bouge(7, 1)));
    bon('un point à 5 mm, une ligne en moins, MoveJ pour MoveL, deux lignes échangées : ce n’est plus lui', !prgExemple(R, def, bouge(7, 5)) && !prgExemple(R, def, exemple().slice(0, -1)) && !prgExemple(R, def, exemple().map((L, i) => i === 3 ? { ...L, k: 'J' } : L)) && !prgExemple(R, def, exemple().map((L, i, A) => i === 3 ? A[4] : i === 4 ? A[3] : L)));
    { const autre = []; ROBOTS.forEach(o => WORKS[o.id].forEach(d => { const q = o.q.slice(), D = d.demo(Object.create(o, { q: { value: (d.q0 || o.q0).slice() }, wk: { value: wkFresh(d) } }), wkFresh(d)); if (!prgExemple(o, d, D.lines) || o.q.some((v, i) => v !== q[i])) autre.push(d.id); })); bon('les quinze exemples sont reconnus, sans bouger le robot' + (autre.length ? ' : ' + autre.join() : ''), !autre.length); }
    clic('#wk-demo'); joue(); const c1 = wkComment(R, 'colle'); bon('exemple joué : « Réussi avec l’exemple » dans la fiche', !!c1 && c1.e === 1 && c1.T > 1 && !c1.l && !!fiche('.pg-seul .pg-reussi.ex') && wkFait(R, 'colle'));
    bon('l’indice reste possible après l’exemple', !!$('wk-help')); clic('#wk-back');
    bon('dans la liste et le compteur', carte().classList.contains('ex') && /Réussi avec l’exemple/.test(carte().textContent) && /1 sur 3 réussis, dont 1 avec l’exemple/.test(fiche('.tete').textContent) && /avec l’exemple/.test(carte().getAttribute('aria-label')));
    clic('.pg-poste[data-wk="0"]'); $('wk-seul').focus(); clic('#wk-seul'); bon('« Essayer seul » : programme vidé, pièces remises, indice là, clavier sur l’indice', !progOf(R).length && !R.wk.bead.length && !R.wk.done && document.activeElement === $('wk-help') && wkEx(R, 'colle'));
    document.querySelector('#prgmsg [data-prgundo]').click(); refresh(); bon('« Reprendre l’exemple » le rend', prgExemple(R, def, progOf(R)));
    // Le programme de l'élève, joué sur la colle de l'exemple : ne compte pas ; pièces remises : « Réussi »
    clic('#wk-demo'); joue(); R.progs.colle = bouge(7, 20); R.prgVer++; refresh(); joue(); bon('colle de l’exemple encore là : toujours avec l’exemple, et la fiche dit quoi faire', wkEx(R, 'colle') && /remets à zéro/.test(fiche('.pg-seul').textContent));
    clic('#wk-reset'); joue(); const c2 = wkComment(R, 'colle'); bon('avec son programme : « Réussi », son temps et ses lignes', c2.e === 0 && c2.T > 1 && c2.l.length === 8 && c2.l[7].nom === 'P6' && !wkEx(R, 'colle') && !fiche('.pg-seul') && fiche('.pg-reussi').textContent === 'Réussi');
    clic('#wk-demo'); joue(); bon('l’exemple rejoué ne l’efface pas', memPareil(wkComment(R, 'colle'), c2) && fiche('.pg-reussi').textContent === 'Réussi');
    // Réussi avant ce relevé, sans détail : l'exemple rejoué n'y change rien
    delete WK_COMMENT.r2; R.wk.done = false; clic('#wk-demo'); joue(); bon('réussi avant ce relevé : reste « Réussi »', R.wk.done && !wkComment(R, 'colle') && !wkEx(R, 'colle'));
    // Deux onglets, mémoire abîmée
    { const K = MEM.K['atelier2-wk-comment'], base = { r2: { colle: { e: 1, T: 5 } } }, m = memFusion(base, { r2: { colle: { e: 0, T: 6 } } }, { r2: { colle: { e: 1, T: 5 }, pate: { e: 1 } }, r6: { tour: { e: 0, m: 1 } } }, K.n);
      bon('deux onglets : chacun garde ses postes', memPareil(m, { r2: { colle: { e: 0, T: 6 }, pate: { e: 1 } }, r6: { tour: { e: 0, m: 1 } } }));
      const L = [{ k: 'J', nom: 'P1', x: [1, 2] }, { k: 'G' }]; bon('mémoire abîmée : ce qui est bon reste', memPareil(K.net({ r2: { colle: { e: 1, T: 'x' }, presse: { e: 2 }, pate: { e: 0, T: 4, l: [...L, { k: 'J', nom: '<b>', x: [1] }] }, a: 5 }, r3: 'x', r6: { tour: { e: 0, m: 1, T: 9, l: L } } }), { r2: { colle: { e: 1 }, pate: { e: 0, T: 4 } }, r6: { tour: { e: 0, m: 1, T: 9, l: L } } })); }
    add('Postes : réussi avec l’exemple, puis seul', !ko.length, ko.join(' ; ') || vu.length + ' points');
  } finally { if (couvert) voile.classList.remove('fin'); playing = null; if (R.wk) wkClose(R); R.wkState = W0; rendre(); remettre(); R.prgHist = hist; ecranSet(e0); refresh(); }
});
// Trace des calculs à la main (MSN, 07_lecons.js) : ce que le compte rendu montre
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), R = byId.r2, k = MISSIONS.r2.findIndex(m => m.id === 'mgd'), S = { MS: { ...MS.r2 }, F: new Set(MSF.r2), REP: { ...MSR.r2 }, N: memCopie(MSN.r2), mode: R.mode, q: R.q.slice(), qv: R.qv }, vu = [];
  try {
    MSN.r2 = {}; msGoto(R, k); const v = memCopie(MS.r2.tir), juste = R2.fk([v.a, v.b]).op.slice(0, 2).map(x => fr(x, 1)), lit = () => JSON.stringify(MSN.r2.mgd);
    msCalcul(R, ['12', '']); vu.push(lit() === undefined); msCalcul(R, ['1', '2']); vu.push(MSN.r2.mgd.n === 2 && !MSN.r2.mgd.ok && MSN.r2.mgd.r.join() === '1,2');
    MS.r2.help = true; msCalcul(R, juste); const bon = lit(); vu.push(MSN.r2.mgd.ok && MSN.r2.mgd.a === 2 && MSN.r2.mgd.n === 3 && JSON.stringify(MSN.r2.mgd.v) === JSON.stringify(v) && MSN.r2.mgd.r.join() === juste.join());
    msGoto(R, k); msCalcul(R, ['1', '2']); vu.push(lit() === bon);
    vu.push(JSON.stringify(MEM_CALCULS.net({ r2: { mgd: { v: {}, r: ['1'], n: 1 }, cible: 5, limite: { r: 'x', n: 1 } }, r3: 'x' })) === '{"r2":{"mgd":{"v":{},"r":["1"],"n":1}}}');
  } finally { MSF.r2 = S.F; MSR.r2 = S.REP; MSN.r2 = S.N; Object.assign(MS.r2, { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, S.MS); R.mode = S.mode; R.q = S.q; R.qv = S.qv; rendre(); buildPanel(cur); refresh(); }
  add('Leçons : chaque calcul garde ses valeurs, les réponses, les essais et l’aide ; un calcul juste n’est pas remplacé par un faux', vu.length === 5 && vu.every(Boolean), vu.map(b => b ? '✓' : '✗').join(' '));
});
